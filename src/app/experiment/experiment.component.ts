import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartData, ChartOptions, ChartType, TooltipItem, registerables } from 'chart.js';
import { CandlestickController, CandlestickElement } from 'chartjs-chart-financial';
import 'chartjs-adapter-date-fns';
import { format } from 'date-fns';
import { StocksService, StockSeriesRow, TransformedStockData } from '../stocks.service';

Chart.register(...registerables);
Chart.register(CandlestickController, CandlestickElement);

type ExperimentTab = 'multiline' | 'candlestick';

interface CandlestickPoint {
  x: number;
  o: number;
  h: number;
  l: number;
  c: number;
}

@Component({
  selector: 'app-experiment',
  templateUrl: './experiment.component.html',
  styleUrls: ['./experiment.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, BaseChartDirective]
})
export class ExperimentComponent implements OnInit {
  activeTab: ExperimentTab = 'multiline';
  timeRange = '3mo';
  timeRangeOptions: { label: string; value: string }[] = [
    { label: '1M', value: '1mo' },
    { label: '3M', value: '3mo' },
    { label: '6M', value: '6mo' },
    { label: '1Y', value: '1y' },
    { label: 'ALL', value: 'max' }
  ];

  selectedStockSymbol = 'AAPL';
  stockSymbols: string[] = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'SPY', 'QQQ'];
  stockColors: string[] = [
    'rgb(255, 99, 132)',
    'rgb(54, 162, 235)',
    'rgb(255, 205, 86)',
    'rgb(75, 192, 192)',
    'rgb(153, 102, 255)',
    'rgb(255, 159, 64)',
    'rgb(199, 199, 199)',
    'rgb(83, 102, 147)',
    'rgb(255, 99, 255)',
    'rgb(99, 255, 132)'
  ];

  isLoading = false;
  errorMessage = '';
  dataSource = '';
  isLiveDataSource = false;
  lastRefreshed = '';

  allStocksData: Record<string, Record<string, StockSeriesRow>> = {};

  chartData: ChartData = { labels: [], datasets: [] };
  chartOptions: ChartOptions = {};
  ngChartType: ChartType = 'line';

  private readonly gridColor = 'rgba(255, 255, 255, 0.06)';
  private readonly tickColor = '#9aa7b4';
  private readonly legendColor = '#e6edf3';
  private readonly tooltipBackground = '#131a24';
  private readonly tooltipBorder = 'rgba(255, 255, 255, 0.08)';

  private readonly candleRiseColor = 'rgba(45, 212, 191, 1)';
  private readonly candleFallColor = 'rgba(248, 113, 113, 1)';
  private readonly candleFlatColor = '#9aa7b4';

  constructor(private stocksService: StocksService) {}

  ngOnInit(): void {
    this.chartOptions = this.getMultiLineChartOptions();
    this.fetchAllStocksData();
  }

  setTimeRange(range: string): void {
    if (this.timeRange === range) {
      return;
    }
    this.timeRange = range;
    this.refreshActiveTab();
  }

  setActiveTab(tab: ExperimentTab): void {
    if (this.activeTab === tab) {
      return;
    }
    this.activeTab = tab;
    this.errorMessage = '';

    if (tab === 'candlestick') {
      this.ngChartType = 'candlestick';
      this.chartOptions = this.getCandlestickChartOptions();
      this.chartData = { labels: [], datasets: [] };
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    } else {
      this.ngChartType = 'line';
      this.chartOptions = this.getMultiLineChartOptions();
      this.chartData = { labels: [], datasets: [] };
      if (Object.keys(this.allStocksData).length === 0) {
        this.fetchAllStocksData(this.timeRange);
      } else {
        this.prepareMultiLineChart();
      }
    }
  }

  onStockSymbolChange(): void {
    if (this.activeTab === 'candlestick') {
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    }
  }

  retryActiveTab(): void {
    this.refreshActiveTab();
  }

  fetchStockData(symbol: string, range: string = this.timeRange): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.chartData = { labels: [], datasets: [] };

    this.stocksService.getStocksData(symbol, range).subscribe({
      next: (data: TransformedStockData | null) => {
        this.isLoading = false;

        if (!data) {
          this.errorMessage = 'Unable to fetch stock data. Please check your connection and try again.';
          return;
        }

        const series = data['Time Series (Daily)'];
        if (!series || typeof series !== 'object' || Object.keys(series).length === 0) {
          this.errorMessage = 'No stock data available for this symbol.';
          return;
        }

        const meta = data['Meta Data'] ?? {};
        this.dataSource = '';
        this.isLiveDataSource = Boolean(meta['1. Information']?.includes('Live Data'));
        this.lastRefreshed = meta['3. Last Refreshed'] ?? '';
        this.prepareCandlestickChart(symbol, series);
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage = 'Unable to fetch stock data. Please check your connection and try again.';
      }
    });
  }

  fetchAllStocksData(range: string = this.timeRange): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.allStocksData = {};
    this.chartData = { labels: [], datasets: [] };
    this.isLiveDataSource = false;
    this.dataSource = '';

    forkJoin(
      this.stockSymbols.map(symbol =>
        this.stocksService.getStocksData(symbol, range).pipe(catchError(() => of(null)))
      )
    ).subscribe((results: (TransformedStockData | null)[]) => {
      let resolved = 0;

      results.forEach((data, index) => {
        if (!data) {
          return;
        }
        const series = data['Time Series (Daily)'];
        if (!series || typeof series !== 'object') {
          return;
        }
        this.allStocksData[this.stockSymbols[index]] = series;
        resolved++;
        if (data['Meta Data']?.['1. Information']?.includes('Live Data')) {
          this.isLiveDataSource = true;
        }
        if (!this.lastRefreshed) {
          this.lastRefreshed = data['Meta Data']?.['3. Last Refreshed'] ?? '';
        }
      });

      this.isLoading = false;

      if (resolved > 0) {
        this.dataSource = `${resolved}/${this.stockSymbols.length} symbols`;
        this.prepareMultiLineChart();
      } else {
        this.errorMessage = 'Unable to fetch stock data. Please check your connection and try again.';
      }
    });
  }

  private refreshActiveTab(): void {
    if (this.activeTab === 'candlestick') {
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    } else {
      this.fetchAllStocksData(this.timeRange);
    }
  }

  private prepareMultiLineChart(): void {
    const allDates = new Set<string>();
    Object.values(this.allStocksData).forEach(series => {
      Object.keys(series).forEach(date => allDates.add(date));
    });

    const dates = Array.from(allDates).sort();
    const labels = dates.map(date => new Date(date).toLocaleDateString());

    const datasets = this.stockSymbols
      .map((symbol, index) => {
        const series = this.allStocksData[symbol];
        const color = this.stockColors[index % this.stockColors.length];
        return {
          label: symbol,
          data: dates.map(date => (series?.[date] ? parseFloat(series[date]['4. close']) : null)),
          borderColor: color,
          backgroundColor: color,
          fill: false,
          tension: 0.1,
          pointRadius: 2,
          pointHoverRadius: 4
        };
      })
      .filter(dataset => dataset.data.some(value => value !== null));

    this.chartOptions = this.getMultiLineChartOptions();
    this.ngChartType = 'line';
    this.chartData = { labels, datasets };
  }

  private prepareCandlestickChart(symbol: string, series: Record<string, StockSeriesRow>): void {
    const points: CandlestickPoint[] = Object.keys(series)
      .sort()
      .map(date => {
        const row = series[date];
        return {
          x: parseInt(row['timestamp'], 10),
          o: parseFloat(row['1. open']),
          h: parseFloat(row['2. high']),
          l: parseFloat(row['3. low']),
          c: parseFloat(row['4. close'])
        };
      });

    this.chartOptions = this.getCandlestickChartOptions();
    this.ngChartType = 'candlestick';
    this.chartData = {
      labels: [],
      datasets: [
        {
          label: symbol,
          data: points,
          // chartjs-chart-financial maps close < open to the "up" key, so the
          // semantic rise/fall colors are swapped here to render correctly.
          backgroundColors: {
            up: this.candleFallColor,
            down: this.candleRiseColor,
            unchanged: this.candleFlatColor
          },
          borderColors: {
            up: this.candleFallColor,
            down: this.candleRiseColor,
            unchanged: this.candleFlatColor
          },
          borderWidth: 1
        }
      ]
    };
  }

  private getMultiLineChartOptions(): ChartOptions {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      scales: {
        x: {
          type: 'category',
          grid: { color: this.gridColor },
          ticks: { color: this.tickColor },
          title: { display: true, text: 'Date', color: this.tickColor }
        },
        y: {
          beginAtZero: false,
          grid: { color: this.gridColor },
          ticks: { color: this.tickColor },
          title: { display: true, text: 'Close Price ($)', color: this.tickColor }
        }
      },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: this.legendColor, usePointStyle: true }
        },
        tooltip: {
          backgroundColor: this.tooltipBackground,
          borderColor: this.tooltipBorder,
          borderWidth: 1,
          titleColor: this.legendColor,
          bodyColor: this.legendColor,
          callbacks: {
            label: (context: TooltipItem<ChartType>) => {
              const parsed = context.parsed as { y?: number | null };
              return `${context.dataset.label}: $${parsed.y?.toFixed(2) ?? 'N/A'}`;
            }
          }
        }
      }
    };
  }

  private getCandlestickChartOptions(): ChartOptions {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      scales: {
        x: {
          type: 'timeseries',
          grid: { color: this.gridColor },
          ticks: { color: this.tickColor, maxRotation: 0, autoSkip: true },
          title: { display: true, text: 'Date', color: this.tickColor }
        },
        y: {
          beginAtZero: false,
          grid: { color: this.gridColor },
          ticks: { color: this.tickColor },
          title: { display: true, text: 'Price ($)', color: this.tickColor }
        }
      },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: this.legendColor, usePointStyle: true }
        },
        tooltip: {
          backgroundColor: this.tooltipBackground,
          borderColor: this.tooltipBorder,
          borderWidth: 1,
          titleColor: this.legendColor,
          bodyColor: this.legendColor,
          callbacks: {
            title: (items: TooltipItem<ChartType>[]) => {
              const point = items[0]?.parsed as unknown as CandlestickPoint | undefined;
              return point && Number.isFinite(point.x) ? format(new Date(point.x), 'MMM d, yyyy') : '';
            },
            label: (context: TooltipItem<ChartType>) => {
              const point = context.parsed as unknown as CandlestickPoint;
              const change = point.c - point.o;
              const sign = change >= 0 ? '+' : '';
              return [
                `Open: $${point.o.toFixed(2)}`,
                `High: $${point.h.toFixed(2)}`,
                `Low: $${point.l.toFixed(2)}`,
                `Close: $${point.c.toFixed(2)}`,
                `Change: ${sign}${change.toFixed(2)}`
              ];
            }
          }
        }
      }
    };
  }
}