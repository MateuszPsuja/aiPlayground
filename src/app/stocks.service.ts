import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { of } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class StocksService {

  constructor(private http: HttpClient) {}

  getStocksData(symbol: string): Observable<any> {
    // For demo purposes, we'll use realistic mock data
    // In a production environment, you would use a proper API with authentication
    console.log(`Generating realistic demo data for ${symbol}`);
    return of(this.generateFallbackData(symbol));
  }

  private generateFallbackData(symbol: string): any {
    const timeSeriesData: any = {};
    const today = new Date();
    
    // Base prices and volatility for different symbols to make it more realistic
    const stockInfo: { [key: string]: { price: number, volatility: number, trend: number } } = {
      'AAPL': { price: 175.50, volatility: 0.025, trend: 0.0008 },
      'MSFT': { price: 335.20, volatility: 0.020, trend: 0.0005 },
      'GOOGL': { price: 138.75, volatility: 0.030, trend: 0.0003 },
      'AMZN': { price: 145.40, volatility: 0.035, trend: -0.0002 },
      'TSLA': { price: 248.60, volatility: 0.055, trend: 0.0015 },
      'META': { price: 325.80, volatility: 0.040, trend: 0.0010 },
      'NVDA': { price: 450.30, volatility: 0.045, trend: 0.0020 },
      'NFLX': { price: 425.90, volatility: 0.035, trend: -0.0005 },
      'SPY': { price: 420.15, volatility: 0.015, trend: 0.0003 },
      'QQQ': { price: 375.25, volatility: 0.020, trend: 0.0005 }
    };
    
    const info = stockInfo[symbol.toUpperCase()] || { price: 100.00, volatility: 0.025, trend: 0 };
    let basePrice = info.price;
    
    // Generate 30 days of realistic stock data
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      
      // Simulate realistic price movements with stock-specific characteristics
      const randomWalk = (Math.random() - 0.5) * info.volatility;
      const trendComponent = info.trend;
      const marketNoise = (Math.random() - 0.5) * 0.005; // General market noise
      
      // Generate OHLC data
      const open = basePrice;
      const priceMovement = randomWalk + trendComponent + marketNoise;
      
      // Create intraday range
      const dailyRange = basePrice * (0.008 + Math.random() * 0.012); // 0.8% to 2% daily range
      const highOffset = Math.random() * dailyRange * 0.6;
      const lowOffset = Math.random() * dailyRange * 0.6;
      
      const high = open + highOffset;
      const low = open - lowOffset;
      const close = open + (priceMovement * basePrice);
      
      // Ensure OHLC relationships are correct
      const finalHigh = Math.max(open, close, high);
      const finalLow = Math.min(open, close, low);
      const finalClose = Math.max(finalLow, Math.min(finalHigh, close));
      
      timeSeriesData[dateStr] = {
        '1. open': open.toFixed(4),
        '2. high': finalHigh.toFixed(4),
        '3. low': finalLow.toFixed(4),
        '4. close': finalClose.toFixed(4),
        '5. volume': (Math.floor(Math.random() * 80000000) + 20000000).toString()
      };
      
      // Update base price for next day with some momentum
      basePrice = finalClose + (finalClose - open) * 0.1; // Slight momentum carry-over
    }

    return {
      'Meta Data': {
        '1. Information': 'Daily Prices (open, high, low, close) - Realistic Demo Data',
        '2. Symbol': symbol,
        '3. Last Refreshed': new Date().toISOString().split('T')[0],
        '4. Output Size': 'Compact',
        '5. Time Zone': 'US/Eastern'
      },
      'Time Series (Daily)': timeSeriesData
    };
  }
}
