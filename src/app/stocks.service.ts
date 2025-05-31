import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class StocksService {
  private apiUrl = 'https://www.alphavantage.co/query';

  constructor(private http: HttpClient) {}

  getStocksData(symbol: string): Observable<any> {
    const params = {
      function: 'TIME_SERIES_DAILY',
      symbol: symbol,
     apikey: 'YOUR_API_KEY' // Replace with your Alpha Vantage API key
    };
    return this.http.get<any>(this.apiUrl, { params });
  }
}
