import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartData, ChartOptions, ChartType, TooltipItem, registerables } from 'chart.js';
import { catchError, finalize, map, timeout } from 'rxjs/operators';
import { StocksService, TransformedStockData } from '../stocks.service';

Chart.register(...registerables);

interface GoldPurchase {
  id: number;
  name: string;
  buyPrice: number;
  currentPrice: number;
  quantity: number;
  gain: number;
  gainPercentage: number;
}

interface GoldApiPriceResponse {
  price?: number | string;
  updatedAt?: string;
}

interface FetchedPrice {
  price: number;
  source: 'gold-api.com' | 'yahoo/nasdaq';
}

@Component({
  selector: 'app-report-calc',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  templateUrl: './report-calc.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './report-calc.component.scss'
})
export class ReportCalcComponent implements OnInit {
  // Gold price data
  originalGoldPrice = 1800; // USD per ounce
  currentGoldPrice = 2050; // USD per ounce
  totalMoneyGained = 0;
  isLoadingPrice = false;
  goldPriceError: string | null = null;
  priceSource: FetchedPrice['source'] | null = null;
  lastUpdated: Date | null = null;

  // Purchase data
  purchases: GoldPurchase[] = [];
  nextId = 1;
  private localStorageKey = 'goldCalculatorPurchases';

  // New purchase form
  newPurchase = {
    name: '',
    buyPrice: 0,
    currentPrice: this.currentGoldPrice,
    quantity: 1
  };

  // Portfolio bar chart (ng2-charts)
  chartData: ChartData = { labels: [], datasets: [] };
  chartOptions: ChartOptions = {};

  private readonly goldApiUrl = 'https://api.gold-api.com/price/XAU';
  private readonly goldAmber = '#e8b64c';
  private readonly teal = '#2dd4bf';
  private readonly negative = '#f87171';
  private readonly gridColor = 'rgba(255, 255, 255, 0.06)';
  private readonly tickColor = '#9aa7b4';

  constructor(private http: HttpClient, private stocksService: StocksService) {}

  ngOnInit() {
    this.loadPurchasesFromLocalStorage();
    this.calculateTotalGain();
    this.chartOptions = this.getBarChartOptions();
    this.refreshChart();
  }

  addPurchase() {
    if (this.newPurchase.name && this.newPurchase.buyPrice > 0) {
      const gain = (this.newPurchase.currentPrice - this.newPurchase.buyPrice) * this.newPurchase.quantity;
      const gainPercentage = this.newPurchase.buyPrice !== 0 ? ((this.newPurchase.currentPrice - this.newPurchase.buyPrice) / this.newPurchase.buyPrice) * 100 : 0;

      const purchase: GoldPurchase = {
        id: this.nextId++,
        name: this.newPurchase.name,
        buyPrice: this.newPurchase.buyPrice,
        currentPrice: this.newPurchase.currentPrice,
        quantity: this.newPurchase.quantity,
        gain: gain,
        gainPercentage: gainPercentage
      };

      this.purchases.push(purchase);
      this.calculateTotalGain();
      this.refreshChart();
      this.savePurchasesToLocalStorage();
      this.resetForm();
    }
  }

  deletePurchase(id: number) {
    this.purchases = this.purchases.filter(p => p.id !== id);
    this.calculateTotalGain();
    this.refreshChart();
    this.savePurchasesToLocalStorage();
  }

  updatePurchase(purchase: GoldPurchase) {
    purchase.gain = (purchase.currentPrice - purchase.buyPrice) * purchase.quantity;
    purchase.gainPercentage = purchase.buyPrice !== 0 ? ((purchase.currentPrice - purchase.buyPrice) / purchase.buyPrice) * 100 : 0;
    this.calculateTotalGain();
    this.refreshChart();
    this.savePurchasesToLocalStorage();
  }

  calculateTotalGain() {
    this.totalMoneyGained = this.purchases.reduce((total, purchase) => total + purchase.gain, 0);
  }

  private refreshChart() {
    const invested = this.getTotalInvestment();
    const marketValue = this.getTotalCurrentValue();
    const gainLoss = this.totalMoneyGained;

    this.chartData = {
      labels: ['Invested', 'Market Value', 'Gain/Loss'],
      datasets: [
        {
          label: 'USD',
          data: [invested, marketValue, gainLoss],
          backgroundColor: [
            this.goldAmber,
            this.teal,
            gainLoss >= 0 ? this.teal : this.negative
          ],
          borderRadius: 5,
          maxBarThickness: 72
        }
      ]
    };
  }

  resetForm() {
    // Reset the form by creating a new object to trigger change detection
    this.newPurchase = {
      name: '',
      buyPrice: 0,
      currentPrice: this.currentGoldPrice,
      quantity: 1
    };

    // Force change detection for form inputs
    setTimeout(() => {
      this.newPurchase = { ...this.newPurchase };
    }, 0);
  }

  getTotalInvestment(): number {
    return this.purchases.reduce((total, purchase) => total + (purchase.buyPrice * purchase.quantity), 0);
  }

  getTotalCurrentValue(): number {
    return this.purchases.reduce((total, purchase) => total + (purchase.currentPrice * purchase.quantity), 0);
  }

  getTotalQuantity(): number {
    return this.purchases.reduce((total, purchase) => total + purchase.quantity, 0);
  }

  clearAllPurchases() {
    this.purchases = [];
    this.totalMoneyGained = 0;
    this.nextId = 1; // Reset nextId
    this.refreshChart();
    this.savePurchasesToLocalStorage();
  }

  private savePurchasesToLocalStorage() {
    localStorage.setItem(this.localStorageKey, JSON.stringify(this.purchases));
  }

  private loadPurchasesFromLocalStorage() {
    const data = localStorage.getItem(this.localStorageKey);
    if (!data) {
      return;
    }

    try {
      const parsed = JSON.parse(data);
      this.purchases = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.purchases = [];
    }

    if (this.purchases.length > 0) {
      this.nextId = Math.max(...this.purchases.map(p => p.id)) + 1;
    } else {
      this.nextId = 1;
    }
  }

  applyCurrentPriceToAll() {
    // Update all purchases with the current global gold price
    this.purchases.forEach(purchase => {
      purchase.currentPrice = this.currentGoldPrice;
      this.updatePurchase(purchase);
    });

    // Update the totals
    this.calculateTotalGain();
  }

  /**
   * Fetch the live gold price: gold-api.com first, Yahoo/Nasdaq as fallback.
   */
  fetchGoldPriceFromInternet() {
    this.isLoadingPrice = true;
    this.goldPriceError = null;

    this.http.get<GoldApiPriceResponse>(this.goldApiUrl).pipe(
      timeout(10_000),
      map(response => this.toFetchedPrice(response?.price, 'gold-api.com')),
      catchError(() => this.fetchPriceFromStocksService()),
      finalize(() => {
        this.isLoadingPrice = false;
      })
    ).subscribe({
      next: (fetched: FetchedPrice) => {
        this.currentGoldPrice = fetched.price;
        this.priceSource = fetched.source;
        this.lastUpdated = new Date();
        this.goldPriceError = null;

        // Update all purchases with the new price
        this.applyCurrentPriceToAll();
      },
      error: () => {
        this.goldPriceError = 'Unable to fetch gold price. Check your internet connection and try again.';
      }
    });
  }

  private toFetchedPrice(raw: number | string | null | undefined, source: FetchedPrice['source']): FetchedPrice {
    const price = Number(raw);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`Invalid gold price from ${source}`);
    }
    return { price: Math.round(price * 100) / 100, source };
  }

  private fetchPriceFromStocksService() {
    // GC=F is the Yahoo Finance ticker for Gold Futures
    return this.stocksService.getStocksData('GC=F', '1d').pipe(
      map((data: TransformedStockData | null) =>
        this.toFetchedPrice(data?.['Meta Data']?.['6. Current Price'], 'yahoo/nasdaq')
      )
    );
  }

  private getBarChartOptions(): ChartOptions {
    return {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          grid: { color: this.gridColor },
          ticks: { color: this.tickColor }
        },
        y: {
          beginAtZero: true,
          grid: { color: this.gridColor },
          ticks: {
            color: this.tickColor,
            callback: (value: string | number) => `$${Number(value).toLocaleString()}`
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#131a24',
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderWidth: 1,
          titleColor: '#e6edf3',
          bodyColor: '#e6edf3',
          callbacks: {
            label: (context: TooltipItem<ChartType>) => {
              const parsed = context.parsed as { y?: number | null };
              const value = parsed.y ?? 0;
              return ` $${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            }
          }
        }
      }
    };
  }
}