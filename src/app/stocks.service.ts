import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription, TimeoutError, of, throwError, timer } from 'rxjs';
import { catchError, map, mergeMap, timeout } from 'rxjs/operators';

export interface StockSeriesRow {
  '1. open': string;
  '2. high': string;
  '3. low': string;
  '4. close': string;
  '5. volume': string;
  timestamp: string;
}

export interface TransformedStockData {
  'Meta Data': Record<string, string>;
  'Time Series (Daily)': Record<string, StockSeriesRow>;
}

interface CacheEntry {
  data: TransformedStockData;
  timestamp: number;
}

interface YahooQuoteSeries {
  open: (number | null)[];
  high: (number | null)[];
  low: (number | null)[];
  close: (number | null)[];
  volume?: (number | null)[];
}

interface YahooChartResult {
  timestamp?: number[];
  indicators?: { quote?: YahooQuoteSeries[] };
  meta?: { currency?: string; regularMarketPrice?: number; currentPrice?: number };
}

interface YahooChartResponse {
  chart?: { result?: YahooChartResult[] };
}

interface NasdaqHistoryRow {
  date?: string | null;
  open?: string | null;
  high?: string | null;
  low?: string | null;
  close?: string | null;
  volume?: string | null;
}

class NasdaqMissingDataError extends Error {}

@Injectable({
  providedIn: 'root'
})
export class StocksService {
  private readonly apiPath = '/api/yahoo/v8/finance/chart/';
  private readonly nasdaqPath = '/api/nasdaq/api/quote/';

  private readonly cacheTtl = 15 * 60 * 1000;
  private readonly storagePrefix = 'stocks-cache:v2:';

  private readonly requestTimeout = 10_000;
  private readonly retryDelays = [1000, 2500, 5000];
  private readonly retryJitter = 300;

  private readonly maxConcurrent = 2;
  private readonly launchStagger = 200;

  private readonly yahooCooldownMs = 60_000;
  private yahooCooldownUntil = 0;

  private cache = new Map<string, CacheEntry>();
  private inFlight = 0;
  private lastLaunchAt = 0;
  private waiters: (() => void)[] = [];

  constructor(private http: HttpClient) {
    this.hydrateCache();
  }

  getStocksData(symbol: string, range = '3mo'): Observable<TransformedStockData | null> {
    const cacheKey = `${symbol}:${range}`;
    const cached = this.readCache(cacheKey);
    if (cached) {
      return of(cached);
    }

    return this.runWithSlot(() => {
      // Decided at slot-acquisition time so symbols queued behind a rate-limited
      // Yahoo probe skip Yahoo entirely while the circuit breaker is open.
      const primary = this.yahooCooldownUntil <= Date.now()
        ? this.fetchWithRetry(symbol, range)
        : this.fetchNasdaq(symbol, range);
      return primary.pipe(this.cacheAndReturn(cacheKey));
    }).pipe(
      catchError(() =>
        this.runWithSlot(() =>
          this.fetchNasdaq(symbol, range).pipe(this.cacheAndReturn(cacheKey))
        )
      ),
      catchError(() => of(null))
    );
  }

  private cacheAndReturn(cacheKey: string) {
    return map((data: TransformedStockData) => {
      this.writeCache(cacheKey, data);
      return data;
    });
  }

  private fetchNasdaq(symbol: string, range: string): Observable<TransformedStockData> {
    return this.requestNasdaqRows(symbol, range, 'stocks').pipe(
      catchError((err: unknown) => {
        if (err instanceof NasdaqMissingDataError) {
          return this.requestNasdaqRows(symbol, range, 'etf');
        }
        return throwError(() => err);
      }),
      map(rows => this.transformNasdaqRows(rows, symbol))
    );
  }

  private requestNasdaqRows(symbol: string, range: string, assetClass: string): Observable<NasdaqHistoryRow[]> {
    const { from, to, limit } = this.nasdaqWindow(range);
    const url = `${this.nasdaqPath}${encodeURIComponent(symbol.toUpperCase())}/historical?assetclass=${assetClass}&fromdate=${from}&todate=${to}&limit=${limit}`;

    return this.http.get(url).pipe(
      timeout(this.requestTimeout),
      map(response => {
        const rows = (response as { data?: { tradesTable?: { rows?: NasdaqHistoryRow[] } | null } | null })
          ?.data?.tradesTable?.rows;
        if (!Array.isArray(rows) || rows.length === 0) {
          throw new NasdaqMissingDataError(`No Nasdaq data for ${symbol} as ${assetClass}`);
        }
        return rows;
      })
    );
  }

  private nasdaqWindow(range: string): { from: string; to: string; limit: number } {
    const days = range === '1mo' ? 30 : range === '3mo' ? 90 : range === '6mo' ? 180 : range === '1y' ? 365 : 7300;
    const now = Date.now();
    const from = new Date(now - days * 86_400_000).toISOString().split('T')[0];
    const to = new Date(now + 86_400_000).toISOString().split('T')[0];
    return { from, to, limit: range === 'max' ? 5000 : days + 30 };
  }

  private transformNasdaqRows(rows: NasdaqHistoryRow[], symbol: string): TransformedStockData {
    const timeSeriesData: Record<string, StockSeriesRow> = {};

    for (const row of rows) {
      const open = this.parseNasdaqNumber(row.open);
      const high = this.parseNasdaqNumber(row.high);
      const low = this.parseNasdaqNumber(row.low);
      const close = this.parseNasdaqNumber(row.close);
      const date = this.parseNasdaqDate(row.date);

      if (open == null || high == null || low == null || close == null || !date) {
        continue;
      }

      timeSeriesData[date] = {
        '1. open': open.toFixed(4),
        '2. high': high.toFixed(4),
        '3. low': low.toFixed(4),
        '4. close': close.toFixed(4),
        '5. volume': String(this.parseNasdaqNumber(row.volume) ?? 0),
        timestamp: String(new Date(`${date}T00:00:00Z`).getTime())
      };
    }

    if (Object.keys(timeSeriesData).length === 0) {
      throw new Error('No usable rows in Nasdaq history response');
    }

    const sortedDates = Object.keys(timeSeriesData).sort();
    const lastDate = sortedDates[sortedDates.length - 1];
    const lastClose = parseFloat(timeSeriesData[lastDate]['4. close']);

    return {
      'Meta Data': {
        '1. Information': 'Daily Prices (open, high, low, close) - Live Data from Nasdaq (USD)',
        '2. Symbol': symbol.toUpperCase(),
        '3. Last Refreshed': lastDate,
        '4. Output Size': 'Compact',
        '5. Time Zone': 'US/Eastern',
        '6. Current Price': lastClose.toFixed(4)
      },
      'Time Series (Daily)': timeSeriesData
    };
  }

  private parseNasdaqNumber(value: string | null | undefined): number | null {
    if (!value) {
      return null;
    }
    const parsed = Number.parseFloat(value.replace(/[$,]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }

  private parseNasdaqDate(value: string | null | undefined): string | null {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value ?? '');
    if (!match) {
      return null;
    }
    const date = new Date(Date.UTC(Number(match[3]), Number(match[1]) - 1, Number(match[2])));
    return Number.isNaN(date.getTime()) ? null : date.toISOString().split('T')[0];
  }

  private fetchWithRetry(symbol: string, range: string, attempt = 0): Observable<TransformedStockData> {
    const url = `${this.apiPath}${encodeURIComponent(symbol)}?range=${range}&interval=1d&includePrePost=false`;

    return this.http.get(url).pipe(
      timeout(this.requestTimeout),
      map(response => {
        this.yahooCooldownUntil = 0;
        return this.transformYahooChartData(response as YahooChartResponse, symbol);
      }),
      catchError((err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 429) {
          // A 429 is an explicit rate-limit signal: stop hitting Yahoo and let
          // the caller fall back instead of retrying into the throttle.
          this.markYahooRateLimited();
          return throwError(() => err);
        }
        if (attempt < this.retryDelays.length && this.isRetryable(err)) {
          const delay = this.retryDelays[attempt] + this.jitter();
          return timer(delay).pipe(
            mergeMap(() => this.fetchWithRetry(symbol, range, attempt + 1))
          );
        }
        return throwError(() => err);
      })
    );
  }

  private isRetryable(err: unknown): boolean {
    if (err instanceof HttpErrorResponse) {
      return err.status === 0 || err.status >= 500;
    }
    return err instanceof TimeoutError;
  }

  private markYahooRateLimited(): void {
    this.yahooCooldownUntil = Date.now() + this.yahooCooldownMs;
  }

  private jitter(): number {
    return Math.round((Math.random() * 2 - 1) * this.retryJitter);
  }

  private runWithSlot<T>(work: () => Observable<T>): Observable<T> {
    return new Observable<T>(subscriber => {
      let cancelled = false;
      let slotHeld = false;
      let inner: Subscription | undefined;

      this.acquireSlot().then(() => {
        if (cancelled) {
          this.releaseSlot();
          return;
        }
        slotHeld = true;
        inner = work().subscribe({
          next: value => subscriber.next(value),
          error: err => subscriber.error(err),
          complete: () => subscriber.complete()
        });
      });

      return () => {
        cancelled = true;
        if (slotHeld) {
          this.releaseSlot();
        }
        inner?.unsubscribe();
      };
    });
  }

  private async acquireSlot(): Promise<void> {
    if (this.inFlight < this.maxConcurrent) {
      this.inFlight++;
    } else {
      await new Promise<void>(resolve => this.waiters.push(resolve));
    }

    const waitMs = Math.max(0, this.lastLaunchAt + this.launchStagger - Date.now());
    if (waitMs > 0) {
      await new Promise<void>(resolve => setTimeout(resolve, waitMs));
    }
    this.lastLaunchAt = Date.now();
  }

  private releaseSlot(): void {
    const next = this.waiters.shift();
    if (next) {
      next();
    } else {
      this.inFlight--;
    }
  }

  private transformYahooChartData(response: YahooChartResponse, symbol: string): TransformedStockData {
    const result = response?.chart?.result?.[0];
    if (!result) {
      throw new Error('Invalid Yahoo chart response');
    }

    const timestamps = result.timestamp;
    const quote = result.indicators?.quote?.[0];
    const meta = result.meta ?? {};

    if (!timestamps || !quote) {
      throw new Error('Missing required data in Yahoo chart response');
    }

    const timeSeriesData: Record<string, StockSeriesRow> = {};

    timestamps.forEach((timestamp: number, index: number) => {
      const open = quote.open[index];
      const high = quote.high[index];
      const low = quote.low[index];
      const close = quote.close[index];

      if (open == null || high == null || low == null || close == null) {
        return;
      }

      const date = new Date(timestamp * 1000).toISOString().split('T')[0];
      timeSeriesData[date] = {
        '1. open': open.toFixed(4),
        '2. high': high.toFixed(4),
        '3. low': low.toFixed(4),
        '4. close': close.toFixed(4),
        '5. volume': String(quote.volume?.[index] ?? 0),
        timestamp: String(timestamp * 1000)
      };
    });

    const currency = meta.currency || 'USD';
    const regularMarketPrice = meta.regularMarketPrice ?? meta.currentPrice ?? 0;

    return {
      'Meta Data': {
        '1. Information': `Daily Prices (open, high, low, close) - Live Data from Yahoo Finance (${currency})`,
        '2. Symbol': symbol.toUpperCase(),
        '3. Last Refreshed': new Date().toISOString().split('T')[0],
        '4. Output Size': 'Compact',
        '5. Time Zone': 'US/Eastern',
        '6. Current Price': regularMarketPrice.toFixed(4)
      },
      'Time Series (Daily)': timeSeriesData
    };
  }

  private readCache(cacheKey: string): TransformedStockData | null {
    const entry = this.cache.get(cacheKey);
    if (entry && Date.now() - entry.timestamp < this.cacheTtl) {
      return entry.data;
    }
    if (entry) {
      this.cache.delete(cacheKey);
    }

    const stored = this.readStored(cacheKey);
    if (stored && Date.now() - stored.timestamp < this.cacheTtl) {
      this.cache.set(cacheKey, stored);
      return stored.data;
    }
    if (stored) {
      this.removeStored(cacheKey);
    }
    return null;
  }

  private writeCache(cacheKey: string, data: TransformedStockData): void {
    const entry: CacheEntry = { data, timestamp: Date.now() };
    this.cache.set(cacheKey, entry);
    this.writeStored(cacheKey, entry);
  }

  private hydrateCache(): void {
    try {
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key || !key.startsWith(this.storagePrefix)) {
          continue;
        }
        const cacheKey = key.slice(this.storagePrefix.length);
        const entry = this.readStored(cacheKey);
        if (entry && Date.now() - entry.timestamp < this.cacheTtl) {
          this.cache.set(cacheKey, entry);
        } else {
          this.removeStored(cacheKey);
        }
      }
    } catch {
      // sessionStorage unavailable; in-memory cache still works
    }
  }

  private readStored(cacheKey: string): CacheEntry | null {
    try {
      const raw = sessionStorage.getItem(this.storagePrefix + cacheKey);
      return raw ? (JSON.parse(raw) as CacheEntry) : null;
    } catch {
      return null;
    }
  }

  private writeStored(cacheKey: string, entry: CacheEntry): void {
    try {
      sessionStorage.setItem(this.storagePrefix + cacheKey, JSON.stringify(entry));
    } catch {
      this.pruneStored();
    }
  }

  private removeStored(cacheKey: string): void {
    try {
      sessionStorage.removeItem(this.storagePrefix + cacheKey);
    } catch {
      // ignore
    }
  }

  private pruneStored(): void {
    try {
      let oldestKey: string | null = null;
      let oldestTime = Number.POSITIVE_INFINITY;
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key || !key.startsWith(this.storagePrefix)) {
          continue;
        }
        try {
          const entry = JSON.parse(sessionStorage.getItem(key) ?? 'null') as CacheEntry | null;
          if (!entry) {
            sessionStorage.removeItem(key);
            continue;
          }
          if (entry.timestamp < oldestTime) {
            oldestTime = entry.timestamp;
            oldestKey = key;
          }
        } catch {
          sessionStorage.removeItem(key);
        }
      }
      if (oldestKey) {
        sessionStorage.removeItem(oldestKey);
      }
    } catch {
      // ignore
    }
  }
}