import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { fakeAsync, tick } from '@angular/core/testing';
import { StocksService, TransformedStockData } from './stocks.service';

describe('StocksService', () => {
  let service: StocksService;
  let httpMock: HttpTestingController;

  const url = '/api/yahoo/v8/finance/chart/AAPL?range=1mo&interval=1d&includePrePost=false';

  interface PayloadRow {
    t: number;
    o: number | null;
    h: number | null;
    l: number | null;
    c: number | null;
  }

  function yahooResponse(rows: PayloadRow[]) {
    return {
      chart: {
        result: [
          {
            meta: { currency: 'USD', regularMarketPrice: rows[rows.length - 1]?.c ?? 0 },
            timestamp: rows.map(r => r.t),
            indicators: {
              quote: [
                {
                  open: rows.map(r => r.o),
                  high: rows.map(r => r.h),
                  low: rows.map(r => r.l),
                  close: rows.map(r => r.c),
                  volume: rows.map(() => 1000)
                }
              ]
            }
          }
        ]
      }
    };
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule]
    });
    service = TestBed.inject(StocksService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('skips rows with null OHLC values instead of zero-filling', fakeAsync(() => {
    const payload = yahooResponse([
      { t: 1733011200, o: 100, h: 105, l: 95, c: 104 },
      { t: 1733097600, o: 101, h: 106, l: 96, c: null },
      { t: 1733184000, o: 102, h: 107, l: 97, c: 106 },
      { t: 1733270400, o: null, h: null, l: null, c: null },
      { t: 1733356800, o: 104, h: 109, l: 99, c: 108 }
    ]);

    let result!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    const req = httpMock.expectOne(url);
    req.flush(payload);

    expect(result).toBeTruthy();
    const series = (result as TransformedStockData)['Time Series (Daily)'];
    expect(Object.keys(series)).toEqual(['2024-12-01', '2024-12-03', '2024-12-05']);
    expect(parseFloat(series['2024-12-01']['4. close'])).toBe(104);
    expect(series['2024-12-01'].timestamp).toBe('1733011200000');
    Object.values(series).forEach(row => {
      expect(parseFloat(row['4. close'])).toBeGreaterThan(0);
    });
  }));

  it('falls back to Nasdaq immediately on 429 without retrying Yahoo', fakeAsync(() => {
    const payload = {
      data: {
        tradesTable: {
          rows: [
            { date: '12/08/2026', open: '$350.63', high: '$354.70', low: '$348.16', close: '$354.05', volume: '38,083,150' }
          ]
        }
      }
    };

    let result!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    httpMock.expectOne(url).flush({}, { status: 429, statusText: 'Too Many Requests' });
    tick(300);

    httpMock.expectNone(url);
    const fallback = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/'));
    fallback.flush(payload);

    expect(result).toBeTruthy();
  }));

  it('does not retry on 404', fakeAsync(() => {
    let result!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    const req = httpMock.expectOne(url);
    req.flush({}, { status: 404, statusText: 'Not Found' });
    tick(300);

    const stocks = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/'));
    stocks.flush({ data: null });
    const etf = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/'));
    etf.flush({ data: null });

    expect(result).toBeNull();
  }));

  it('serves repeat requests from the in-memory cache', fakeAsync(() => {
    const payload = yahooResponse([{ t: 1733356800, o: 104, h: 109, l: 99, c: 108 }]);

    let first!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (first = data));
    tick();
    httpMock.expectOne(url).flush(payload);

    let second!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (second = data));
    tick();

    expect(second).toEqual(first);
  }));

  it('hydrates the cache from sessionStorage on cold start', fakeAsync(() => {
    const cached: TransformedStockData = {
      'Meta Data': { '1. Information': 'Live Data from Yahoo Finance (USD)' },
      'Time Series (Daily)': {
        '2024-12-05': {
          '1. open': '104.0000',
          '2. high': '109.0000',
          '3. low': '99.0000',
          '4. close': '108.0000',
          '5. volume': '1000',
          timestamp: '1733356800000'
        }
      }
    };
    sessionStorage.setItem('stocks-cache:v2:AAPL:1mo', JSON.stringify({ data: cached, timestamp: Date.now() }));

    const coldService = new StocksService(TestBed.inject(HttpClient));

    let result!: TransformedStockData | null;
    coldService.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    expect(result).toEqual(cached);
    httpMock.expectNone(url);
  }));

  it('emits null after all retry attempts time out', fakeAsync(() => {
    let result!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    const backoffTicks = [1500, 3000, 5500];
    for (let attempt = 0; attempt < 4; attempt++) {
      httpMock.expectOne(url);
      tick(10_000);
      if (attempt < 3) {
        tick(backoffTicks[attempt]);
      }
    }
    tick();

    const stocks = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/'));
    stocks.flush({ data: null });
    const etf = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/'));
    etf.flush({ data: null });
    tick();

    expect(result).toBeNull();
  }));

  it('skips Yahoo for later symbols while the circuit breaker is open', fakeAsync(() => {
    const nasdaqPayload = {
      data: {
        tradesTable: {
          rows: [
            { date: '12/08/2026', open: '$350.63', high: '$354.70', low: '$348.16', close: '$354.05', volume: '38,083,150' },
            { date: '12/05/2026', open: '$348.10', high: '$351.20', low: '$346.90', close: '$350.00', volume: '30,000,000' },
            { date: '12/04/2026', open: '$347.00', high: '$349.00', low: null, close: '$348.50', volume: '29,000,000' }
          ]
        }
      }
    };

    let first!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (first = data));
    tick();

    httpMock.expectOne(url).flush({}, { status: 429, statusText: 'Too Many Requests' });
    tick(300);
    httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/api/quote/AAPL/')).flush(nasdaqPayload);
    expect(first).toBeTruthy();
    const data = first as TransformedStockData;
    expect(data['Meta Data']['1. Information']).toContain('Nasdaq');
    expect(data['Meta Data']['6. Current Price']).toBe('354.0500');
    expect(data['Meta Data']['3. Last Refreshed']).toBe('2026-12-08');
    const series = data['Time Series (Daily)'];
    expect(Object.keys(series).sort()).toEqual(['2026-12-05', '2026-12-08']);
    expect(parseFloat(series['2026-12-08']['1. open'])).toBe(350.63);
    expect(series['2026-12-08']['5. volume']).toBe('38083150');
    expect(series['2026-12-08'].timestamp).toBe(String(Date.UTC(2026, 11, 8)));

    let second!: TransformedStockData | null;
    service.getStocksData('MSFT', '1mo').subscribe(data => (second = data));
    tick(400);

    const msftYahooUrl = '/api/yahoo/v8/finance/chart/MSFT?range=1mo&interval=1d&includePrePost=false';
    httpMock.expectNone(msftYahooUrl);
    const msftFallback = httpMock.expectOne(request => request.url.startsWith('/api/nasdaq/api/quote/MSFT/'));
    msftFallback.flush(nasdaqPayload);
    expect(second).toBeTruthy();
  }));

  it('probes Yahoo again after the cooldown expires', fakeAsync(() => {
    const payload = yahooResponse([{ t: 1733356800, o: 104, h: 109, l: 99, c: 108 }]);

    let first!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (first = data));
    tick();
    httpMock.expectOne(url).flush({}, { status: 429, statusText: 'Too Many Requests' });
    tick(300);
    httpMock
      .expectOne(request => request.url.startsWith('/api/nasdaq/api/quote/AAPL/'))
      .flush({ data: { tradesTable: { rows: [{ date: '12/08/2026', open: '1', high: '1', low: '1', close: '1', volume: '1' }] } } });
    expect(first).toBeTruthy();

    tick(61_000);

    let second!: TransformedStockData | null;
    service.getStocksData('MSFT', '1mo').subscribe(data => (second = data));
    tick(400);

    const msftYahooUrl = '/api/yahoo/v8/finance/chart/MSFT?range=1mo&interval=1d&includePrePost=false';
    httpMock.expectOne(msftYahooUrl).flush(payload);
    expect(second).toBeTruthy();
  }));

  it('retries Nasdaq with the etf asset class when stocks returns no data', fakeAsync(() => {
    const etfPayload = {
      data: {
        tradesTable: {
          rows: [
            { date: '12/08/2026', open: '$590.00', high: '$595.00', low: '$588.00', close: '$594.00', volume: '10,000,000' }
          ]
        }
      }
    };
    const spyYahooUrl = '/api/yahoo/v8/finance/chart/SPY?range=1mo&interval=1d&includePrePost=false';
    const isNasdaq = (assetClass: string) => (request: { url: string }) =>
      request.url.includes('/api/nasdaq/api/quote/SPY/historical') && request.url.includes(`assetclass=${assetClass}`);

    let result!: TransformedStockData | null;
    service.getStocksData('SPY', '1mo').subscribe(data => (result = data));
    tick();

    httpMock.expectOne(spyYahooUrl).flush({}, { status: 404, statusText: 'Not Found' });
    tick(300);

    httpMock.expectOne(isNasdaq('stocks')).flush({ data: null });
    httpMock.expectOne(isNasdaq('etf')).flush(etfPayload);

    expect(result).toBeTruthy();
    const data = result as TransformedStockData;
    expect(data['Meta Data']['6. Current Price']).toBe('594.0000');
    expect(data['Time Series (Daily)']['2026-12-08']['4. close']).toBe('594.0000');
  }));

  it('retries after a network error and then succeeds', fakeAsync(() => {
    const payload = yahooResponse([{ t: 1733356800, o: 104, h: 109, l: 99, c: 108 }]);

    let result!: TransformedStockData | null;
    service.getStocksData('AAPL', '1mo').subscribe(data => (result = data));
    tick();

    const first = httpMock.expectOne(url);
    first.error(new ProgressEvent('error'));
    tick(1500);

    const second = httpMock.expectOne(url);
    second.flush(payload);

    expect(result).toBeTruthy();
  }));
});