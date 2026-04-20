import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, timer, of } from 'rxjs';
import { map, catchError, mergeMap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class StocksService {
  // Yahoo Finance Chart API (free, no key required)
  private readonly yahooFinanceUrl = 'https://query1.finance.yahoo.com/v8/finance/chart/';
  
  // Use Angular dev proxy path when running on localhost (bypasses CORS entirely)
  private readonly devProxyUrl = '/api/yahoo/v8/finance/chart/';

  // CORS proxy fallback for browser requests in production
  private readonly corsProxies = [
    'https://api.allorigins.win/raw?',
    'https://corsproxy.io/?',
    'https://everythingproxy.com/scratch?'
  ];

  // Simple in-memory cache to avoid redundant requests
  private cache = new Map<string, { data: any; timestamp: number }>();
  private readonly cacheTtl = 60000; // 1 minute cache

  constructor(private http: HttpClient) {}

  getStocksData(symbol: string, range: string = '3mo'): Observable<any> {
    console.log(`Fetching live market data for ${symbol} (range: ${range})...`);
    
    // Check cache first — key includes both symbol and range
    const cacheKey = `${symbol}:${range}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) {
      console.log(`Cache hit for ${cacheKey}`);
      return of(cached.data);
    }

    return this.fetchFromYahoo(symbol, range).pipe(
      mergeMap((data) => {
        if (data) {
          this.cache.set(cacheKey, { data, timestamp: Date.now() });
          return of(data);
        }
        // Cache miss or null — try CORS proxy
        return this.fetchViaCorsProxy(symbol, range).pipe(
          mergeMap((data) => {
            if (data) {
              this.cache.set(cacheKey, { data, timestamp: Date.now() });
              return of(data);
            }
            // All live sources failed — return null, no hardcoded fallback
            console.warn(`All API sources failed for ${cacheKey}, returning null`);
            return of(null);
          }),
          catchError(() => {
            console.warn(`CORS proxy chain failed for ${cacheKey}, returning null`);
            return of(null);
          })
        );
      }),
      catchError(() => {
        console.warn(`Direct fetch failed for ${cacheKey}, returning null`);
        return of(null);
      })
    );
  }

  /**
   * Try direct Yahoo Finance API call (uses dev proxy in development, direct in production)
   */
  private fetchFromYahoo(symbol: string, range: string = '3mo'): Observable<any> {
    const isDevMode = typeof window !== 'undefined' && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    
    const baseUrl = isDevMode ? this.devProxyUrl : this.yahooFinanceUrl;
    const url = `${baseUrl}${encodeURIComponent(symbol)}?range=${range}&interval=1d&includePrePost=false`;
    
    console.log(`Fetching from: ${url}`);
    
    return this.http.get(url).pipe(
      map((response: any) => this.transformYahooChartData(response, symbol)),
      catchError((err) => {
        console.error('Direct fetch failed:', err);
        return of(null);
      })
    );
  }

  /**
   * Try Yahoo Finance via CORS proxy (production fallback)
   */
  private fetchViaCorsProxy(symbol: string, range: string = '3mo'): Observable<any> {
    let proxyIndex = 0;
    const fullYahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d&includePrePost=false`;

    const tryNextProxy = (): Observable<any> => {
      if (proxyIndex >= this.corsProxies.length) {
        return of(null);
      }

      const proxy = this.corsProxies[proxyIndex];
      proxyIndex++;
      const url = `${proxy}${encodeURIComponent(fullYahooUrl)}`;

      console.log(`Trying CORS proxy ${proxyIndex}: ${proxy}...`);

      return this.http.get(url).pipe(
        map((response: any) => {
          console.log(`CORS proxy ${proxyIndex} succeeded for ${symbol}`);
          return this.transformYahooChartData(response, symbol);
        }),
        catchError((err) => {
          console.warn(`CORS proxy ${proxyIndex} failed, trying next...`, err);
          return tryNextProxy();
        })
      );
    };

    return tryNextProxy();
  }

  /**
   * Transform Yahoo Finance chart API response to the format expected by the component
   */
  private transformYahooChartData(response: any, symbol: string): any {
    if (!response || !response.chart || !response.chart.result || !response.chart.result[0]) {
      throw new Error('Invalid Yahoo chart response');
    }

    const result = response.chart.result[0];
    const timestamps = result.timestamp;
    const indicators = result.indicators.quote[0];
    const meta = result.meta;

    if (!timestamps || !indicators) {
      throw new Error('Missing required data in Yahoo chart response');
    }

    const timeSeriesData: any = {};

    // Transform Yahoo chart data to Alpha Vantage-style format
    timestamps.forEach((timestamp: number, index: number) => {
      const date = new Date(timestamp * 1000).toISOString().split('T')[0];
      timeSeriesData[date] = {
        '1. open': (indicators.open[index] ?? 0).toFixed(4),
        '2. high': (indicators.high[index] ?? 0).toFixed(4),
        '3. low': (indicators.low[index] ?? 0).toFixed(4),
        '4. close': (indicators.close[index] ?? 0).toFixed(4),
        '5. volume': (indicators.volume[index] ?? 0).toString()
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

  /**
   * Generate demo data as a last resort fallback
   */
  private generateDemoData(symbol: string): any {
    console.log(`Using demo data for ${symbol}`);
    
    const stockInfo: Record<string, { price: number; volatility: number; trend: number }> = {
      'AAPL': { price: 215.50, volatility: 0.025, trend: 0.0008 },
      'MSFT': { price: 455.20, volatility: 0.020, trend: 0.0005 },
      'GOOGL': { price: 188.75, volatility: 0.030, trend: 0.0003 },
      'AMZN': { price: 210.40, volatility: 0.035, trend: -0.0002 },
      'TSLA': { price: 310.60, volatility: 0.055, trend: 0.0015 },
      'META': { price: 625.80, volatility: 0.040, trend: 0.0010 },
      'NVDA': { price: 140.30, volatility: 0.045, trend: 0.0020 },
      'NFLX': { price: 815.90, volatility: 0.035, trend: -0.0005 },
      'SPY': { price: 575.15, volatility: 0.015, trend: 0.0003 },
      'QQQ': { price: 515.25, volatility: 0.020, trend: 0.0005 }
    };
    
    const info = stockInfo[symbol.toUpperCase()] || { price: 150.00, volatility: 0.025, trend: 0 };
    
    const timeSeriesData: any = {};
    const today = new Date();
    let basePrice = info.price;
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      
      const randomWalk = (Math.random() - 0.5) * info.volatility;
      const trendComponent = info.trend;
      const marketNoise = (Math.random() - 0.5) * 0.005;
      const momentumFactor = (Math.random() - 0.5) * 0.01;
      
      const open = basePrice;
      const priceMovement = randomWalk + trendComponent + marketNoise + momentumFactor;
      const dailyRange = basePrice * (0.005 + Math.random() * 0.015);
      const highOffset = Math.random() * dailyRange * 0.7;
      const lowOffset = Math.random() * dailyRange * 0.7;
      
      const high = open + highOffset;
      const low = open - lowOffset;
      const close = open + (priceMovement * basePrice);
      
      const finalHigh = Math.max(open, close, high);
      const finalLow = Math.min(open, close, low);
      const finalClose = Math.max(finalLow, Math.min(finalHigh, close));
      
      timeSeriesData[dateStr] = {
        '1. open': open.toFixed(4),
        '2. high': finalHigh.toFixed(4),
        '3. low': finalLow.toFixed(4),
        '4. close': finalClose.toFixed(4),
        '5. volume': (Math.floor(Math.random() * 100000000) + 30000000).toString()
      };
      
      basePrice = finalClose + (finalClose - open) * 0.15;
    }

    return {
      'Meta Data': {
        '1. Information': `Daily Prices (open, high, low, close) - Demo Data for ${symbol.toUpperCase()} (Live source unavailable)`,
        '2. Symbol': symbol.toUpperCase(),
        '3. Last Refreshed': new Date().toISOString().split('T')[0],
        '4. Output Size': 'Compact',
        '5. Time Zone': 'US/Eastern'
      },
      'Time Series (Daily)': timeSeriesData
    };
  }

}
