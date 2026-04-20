import { Component, OnInit, ChangeDetectorRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { StocksService } from '../stocks.service';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, registerables, ChartConfiguration, ChartType } from 'chart.js';

interface StockData {
  [date: string]: Record<string, string>;
}

@Component({
  selector: 'app-experiment',
  templateUrl: './experiment.component.html',
  styleUrls: ['./experiment.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, BaseChartDirective],
  providers: [StocksService]
})
export class ExperimentComponent implements OnInit {
  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  stocksData: StockData | null = null;
  selectedStockSymbol: string = 'AAPL';
  chartType: string = 'multiline'; // Default to multiline for tabs
  activeTab: string = 'multiline'; // Track active tab
  isLoading: boolean = false;
  errorMessage: string = '';
  dataSource: string = '';
  isLiveDataSource: boolean = false; // Track if data is from live API
  
  // Time range selector
  timeRange: string = '3mo';
  timeRangeOptions: { label: string; value: string }[] = [
    { label: '1M', value: '1mo' },
    { label: '3M', value: '3mo' },
    { label: '6M', value: '6mo' },
    { label: '1Y', value: '1y' },
    { label: 'ALL', value: 'max' }
  ];
  
  // Multi-stock data
  allStocksData: { [symbol: string]: any } = {};
  stockSymbols: string[] = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'SPY', 'QQQ'];
  stockColors: string[] = [
    'rgb(255, 99, 132)',   // Red
    'rgb(54, 162, 235)',   // Blue  
    'rgb(255, 205, 86)',   // Yellow
    'rgb(75, 192, 192)',   // Teal
    'rgb(153, 102, 255)',  // Purple
    'rgb(255, 159, 64)',   // Orange
    'rgb(199, 199, 199)',  // Grey
    'rgb(83, 102, 147)',   // Dark Blue
    'rgb(255, 99, 255)',   // Pink
    'rgb(99, 255, 132)'    // Green
  ];

  // Chart data
  chartLabels: string[] = [];
  chartData: any = { labels: [], datasets: [] };
  chartOptions: any = {};
  ngChartType: ChartType = 'line';

  // Candlestick chart options
  private getCandlestickChartOptions(): ChartConfiguration['options'] {
    return {
      responsive: true,
      interaction: {
        intersect: false,
        mode: 'index'
      },
      scales: {
        x: {
          type: 'category'
        },
        y: {
          beginAtZero: false,
          title: {
            display: true,
            text: 'Price ($)'
          }
        }
      },
      plugins: {
        legend: {
          display: true
        },
        tooltip: {
          callbacks: {
            title: function(context: any) {
              if (context && context[0]) {
                return context[0].label;
              }
              return '';
            },
            label: function(context: any) {
              const dataIndex = context.dataIndex;
              const stockData = (context.chart.config.options as any).stockData;
              if (stockData && stockData[dataIndex]) {
                const data = stockData[dataIndex];
                return [
                  `Open: $${data.open.toFixed(2)}`,
                  `High: $${data.high.toFixed(2)}`,
                  `Low: $${data.low.toFixed(2)}`,
                  `Close: $${data.close.toFixed(2)}`,
                  `Change: ${data.close >= data.open ? '+' : ''}${(data.close - data.open).toFixed(2)}`
                ];
              }
              return `${context.dataset.label}: $${context.parsed.y?.toFixed(2) || 'N/A'}`;
            }
          }
        }
      }
    };
  }

  // Multi-line chart options
  private getMultiLineChartOptions(): ChartConfiguration['options'] {
    return {
      responsive: true,
      interaction: {
        intersect: false,
        mode: 'index'
      },
      scales: {
        x: {
          type: 'category',
          title: {
            display: true,
            text: 'Date'
          }
        },
        y: {
          beginAtZero: false,
          title: {
            display: true,
            text: 'Close Price ($)'
          }
        }
      },
      plugins: {
        legend: {
          display: true,
          position: 'top'
        },
        tooltip: {
          callbacks: {
            label: function(context: any) {
              return `${context.dataset.label}: $${context.parsed.y?.toFixed(2) || 'N/A'}`;
            }
          }
        }
      }
    };
  }

  constructor(private stocksService: StocksService, private cdr: ChangeDetectorRef) {
    Chart.register(...registerables);
  }

  private getDaysFromRange(range: string): number {
    switch (range) {
      case '1mo': return 30;
      case '3mo': return 90;
      case '6mo': return 180;
      case '1y': return 365;
      case 'max': return 9999;
      default: return 90;
    }
  }

  ngOnInit() {
    this.ngChartType = 'line'; // Explicitly set for multi-line default
    this.chartOptions = this.getMultiLineChartOptions();
    this.chartData = { labels: [], datasets: [] }; // Ensure chartData is initialized
    this.fetchAllStocksData();
  }

  onTimeRangeChange() {
    if (this.activeTab === 'candlestick') {
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    } else if (this.activeTab === 'multiline') {
      this.fetchAllStocksData(this.timeRange);
    }
  }

  setActiveTab(tabType: string) {
    console.log('Setting active tab to:', tabType);
    this.activeTab = tabType;
    this.chartType = tabType;
    this.errorMessage = ''; // Clear any previous errors
    
    console.log('Active tab after setting:', this.activeTab);
    
    if (tabType === 'candlestick') {
      this.ngChartType = 'line';
      this.chartOptions = this.getCandlestickChartOptions();
      this.chartData = { labels: [], datasets: [] };
      this.chartLabels = [];
      console.log('Fetching stock data for candlestick:', this.selectedStockSymbol);
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    } else if (tabType === 'multiline') {
      this.ngChartType = 'line';
      this.chartOptions = this.getMultiLineChartOptions();
      this.chartData = { labels: [], datasets: [] };
      this.chartLabels = [];
      if (Object.keys(this.allStocksData).length === 0) {
        this.fetchAllStocksData(this.timeRange);
      } else {
        this.prepareMultiLineChart();
      }
    }
    
    // Force change detection
    this.cdr.detectChanges();
  }

  onStockSymbolChange() {
    if (this.activeTab === 'candlestick') {
      this.fetchStockData(this.selectedStockSymbol, this.timeRange);
    }
  }

  fetchStockData(symbol: string, range: string = this.timeRange) {
    this.isLoading = true;
    this.errorMessage = '';
    this.stocksData = null;
    this.chartData = { labels: [], datasets: [] }; // Reset chart data
    
    this.stocksService.getStocksData(symbol, range).subscribe({
      next: (data) => {
        console.log('API Response:', data); // Debug log
        
        // Handle null response (all API sources failed)
        if (!data) {
          console.error('No data received from API (null response)');
          this.errorMessage = 'Unable to fetch stock data. Please check your connection and try again.';
          this.isLoading = false;
          return;
        }
        
        const stockData = data['Time Series (Daily)'];
        
        // Check if stockData exists and is not null/undefined
        if (!stockData || typeof stockData !== 'object') {
          console.error('No stock data found in response:', data);
          this.errorMessage = 'No stock data available for this symbol.';
          this.isLoading = false;
          return;
        }
        
        this.stocksData = stockData;
        
        // Extract data source information
        this.dataSource = data['Meta Data'] && data['Meta Data']['1. Information'] || 'Demo Data - Stock Simulator';
        
        // Check if data is live (contains "Live Data" in the info string)
        this.isLiveDataSource = this.dataSource.includes('Live Data');

        // Prepare data for candlestick-like visualization
        // Sort dates lexicographically (ISO format sorts correctly), take the last N (newest)
        const allDatesSorted = Object.keys(stockData).sort();
        const dates = allDatesSorted.slice(-this.getDaysFromRange(range));
        this.chartLabels = dates.map(date => new Date(date).toLocaleDateString());

        const stockInfo = dates.map(date => ({
          open: parseFloat(stockData[date]['1. open']),
          high: parseFloat(stockData[date]['2. high']),
          low: parseFloat(stockData[date]['3. low']),
          close: parseFloat(stockData[date]['4. close'])
        }));

        console.log('Processed stock info:', stockInfo); // Debug log

        // Store stock data for tooltip
        const candlestickOptions = this.getCandlestickChartOptions();
        (candlestickOptions as any).stockData = stockInfo;
        this.chartOptions = candlestickOptions;

        this.chartData = {
          labels: this.chartLabels,
          datasets: [
            {
              label: `${symbol} Close`,
              data: stockInfo.map(item => item.close),
              borderColor: 'rgba(34, 197, 94, 1)',
              backgroundColor: 'rgba(34, 197, 94, 0.1)',
              fill: false,
              pointRadius: 3,
              borderWidth: 2,
              tension: 0.1
            },
            {
              label: `${symbol} High`,
              data: stockInfo.map(item => item.high),
              borderColor: 'rgba(59, 130, 246, 0.8)',
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              fill: false,
              pointRadius: 1,
              borderWidth: 1,
              borderDash: [5, 5]
            },
            {
              label: `${symbol} Low`,
              data: stockInfo.map(item => item.low),
              borderColor: 'rgba(168, 85, 247, 0.8)',
              backgroundColor: 'rgba(168, 85, 247, 0.1)',
              fill: false,
              pointRadius: 1,
              borderWidth: 1,
              borderDash: [5, 5]
            }
          ]
        };

        console.log('Generated chart data:', this.chartData); // Debug log
        console.log('Chart labels:', this.chartLabels); // Debug log
        console.log('Chart options:', this.chartOptions); // Debug log
        console.log('Active tab:', this.activeTab); // Debug log

        // Store stock data for chart reference
        (this as any).stockInfo = stockInfo;
        this.isLoading = false;
        
        // Force change detection and update chart
        this.cdr.detectChanges();
        
        // Use setTimeout to ensure DOM is updated before chart update
        setTimeout(() => {
          if (this.chart) {
            this.chart.update();
          }
        }, 50);
      },
      error: (error) => {
        console.error('Error fetching stock data:', error);
        
        // Handle different types of errors
        if (error.status === 0) {
          this.errorMessage = 'CORS Error: Unable to fetch data due to browser security restrictions. This API may not support cross-origin requests.';
        } else if (error.status === 429) {
          this.errorMessage = 'Rate Limit Exceeded: Too many requests. Please try again later.';
        } else if (error.status === 404) {
          this.errorMessage = 'Stock symbol not found. Please check the symbol and try again.';
        } else if (error.error && error.error.message) {
          this.errorMessage = `API Error: ${error.error.message}`;
        } else {
          this.errorMessage = 'Failed to fetch stock data. Please try again later.';
        }
        
        this.isLoading = false;
      }
    });
  }

  fetchAllStocksData(range: string = this.timeRange) {
    this.isLoading = true;
    this.errorMessage = '';
    this.allStocksData = {};
    this.chartData = { labels: [], datasets: [] }; // Reset chartData
    this.isLiveDataSource = false;
    
    let completedRequests = 0;
    let successCount = 0;
    const totalSymbols = this.stockSymbols.length;
    
    this.stockSymbols.forEach(symbol => {
      this.stocksService.getStocksData(symbol, range).subscribe({
        next: (data) => {
          // Handle null response (all API sources failed for this symbol)
          if (!data) {
            console.warn(`No data received for ${symbol} (null response)`);
          } else {
            const stockData = data['Time Series (Daily)'];
            if (stockData && typeof stockData === 'object') {
              this.allStocksData[symbol] = stockData;
              successCount++;
              // Check if this response is live data
              const info = data['Meta Data']?.['1. Information'];
              if (info && info.includes('Live Data')) {
                this.isLiveDataSource = true;
              }
            }
          }
          
          completedRequests++;
          if (completedRequests === totalSymbols) {
            this.isLoading = false;
            
            // Only prepare chart if at least some data was received
            if (successCount > 0) {
              this.prepareMultiLineChart();
              this.dataSource = this.isLiveDataSource
                ? `Multi-stock comparison - ${successCount}/${totalSymbols} sources`
                : 'Multi-stock comparison chart';
              this.cdr.detectChanges();
              if (this.chart) {
                this.chart.update();
              }
            } else {
              // No data received from any source
              this.errorMessage = 'Unable to fetch stock data from any source. Please check your connection and try again.';
            }
          }
        },
        error: (error) => {
          console.error(`Error fetching data for ${symbol}:`, error);
          completedRequests++;
          if (completedRequests === totalSymbols) {
            this.isLoading = false;
            if (successCount > 0) {
              this.prepareMultiLineChart(); // Prepare with whatever data we have
              this.cdr.detectChanges();
              if (this.chart) {
                this.chart.update();
              }
            } else {
              this.errorMessage = 'Failed to fetch stock data. Please try again later.';
            }
          }
        }
      });
    });
  }

  prepareMultiLineChart() {
    const days = this.getDaysFromRange(this.timeRange);
    
    // Get common date range from all stocks
    const allDates = new Set<string>();
    Object.values(this.allStocksData).forEach(stockData => {
      // Sort dates lexicographically (ISO format sorts correctly), take the last N (newest)
      const allDatesSorted = Object.keys(stockData).sort();
      allDatesSorted.slice(-days).forEach(date => allDates.add(date));
    });
    
    const commonDates = Array.from(allDates).sort();
    this.chartLabels = commonDates.map(date => new Date(date).toLocaleDateString());
    
    // Create datasets for each stock
    const datasets = this.stockSymbols.map((symbol, index) => {
      const stockData = this.allStocksData[symbol];
      const data = commonDates.map(date => {
        if (stockData && stockData[date]) {
          return parseFloat(stockData[date]['4. close']);
        }
        return null;
      });
      
      return {
        label: symbol,
        data: data,
        borderColor: this.stockColors[index % this.stockColors.length],
        backgroundColor: this.stockColors[index % this.stockColors.length] + '20',
        fill: false,
        tension: 0.1,
        pointRadius: 2,
        pointHoverRadius: 4
      };
    }).filter(dataset => dataset.data.some(value => value !== null));

    this.chartData = {
      labels: this.chartLabels,
      datasets: datasets
    };
    
    // Trigger change detection
    this.cdr.detectChanges();
    
    // Update chart if it exists
    setTimeout(() => {
      if (this.chart) {
        this.chart.update();
      }
    }, 100);
  }
}
