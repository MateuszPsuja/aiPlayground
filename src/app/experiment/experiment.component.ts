import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StocksService } from '../stocks.service';

interface StockData {
  [date: string]: {
    '1. open': string;
    '2. high': string;
    '3. low': string;
    '4. close': string;
    '5. volume': string;
  };
}

@Component({
  selector: 'app-experiment',
  templateUrl: './experiment.component.html',
  styleUrls: ['./experiment.component.scss'],
  standalone: true,
  imports: [CommonModule]
})
export class ExperimentComponent implements OnInit {
  stocksData: StockData | null = null;

  constructor(private stocksService: StocksService) {}

  ngOnInit() {
    this.stocksService.getStocksData('AAPL').subscribe(data => {
      this.stocksData = data['Time Series (Daily)'];
    });
  }
}
