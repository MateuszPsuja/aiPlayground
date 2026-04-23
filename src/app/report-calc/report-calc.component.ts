import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { catchError, finalize, map } from 'rxjs/operators';
import { of } from 'rxjs';
import { StocksService } from '../stocks.service';

interface GoldPurchase {
  id: number;
  name: string;
  buyPrice: number;
  currentPrice: number;
  quantity: number;
  gain: number;
  gainPercentage: number;
}

@Component({
  selector: 'app-report-calc',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  templateUrl: './report-calc.component.html',
  styleUrl: './report-calc.component.scss'
})
export class ReportCalcComponent implements OnInit {
  @ViewChild('chartCanvas', { static: true }) chartCanvas!: ElementRef<HTMLCanvasElement>;

  // Gold price data
  originalGoldPrice = 1800; // USD per ounce
  currentGoldPrice = 2050; // USD per ounce
  totalMoneyGained = 0;
  isLoadingPrice = false; // Track loading state for the fetch button
  goldPriceError: string | null = null;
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

  constructor(private http: HttpClient, private stocksService: StocksService) {}

  ngOnInit() {
    this.loadPurchasesFromLocalStorage(); // Load first
    this.calculateTotalGain();
    this.initChart();
  }

  initChart() {
    const canvas = this.chartCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      canvas.width = 400;
      canvas.height = 200;
      this.drawChart(ctx);
    }
  }

  drawChart(ctx: CanvasRenderingContext2D) {
    // Clear canvas
    ctx.clearRect(0, 0, 400, 200);

    // Set up chart parameters
    const barWidth = 80;
    const barSpacing = 50;
    const chartHeight = 150;
    const totalInvestment = this.getTotalInvestment();
    const totalCurrentValue = this.getTotalCurrentValue();
    const maxValue = Math.max(totalInvestment, totalCurrentValue, Math.abs(this.totalMoneyGained)) * 1.2 || 100;

    // Draw bars
    const bars = [
      { label: 'Investment', value: totalInvestment, color: '#FFD700' },
      { label: 'Current Value', value: totalCurrentValue, color: '#4BC0C0' },
      { label: 'Gain/Loss', value: this.totalMoneyGained, color: this.totalMoneyGained >= 0 ? '#36A2EB' : '#FF6384' }
    ];

    bars.forEach((bar, index) => {
      const x = 50 + index * (barWidth + barSpacing);
      const barHeight = maxValue > 0 ? (Math.abs(bar.value) / maxValue) * chartHeight : 0;
      const y = bar.value >= 0 ? 170 - barHeight : 170;

      // Draw bar
      ctx.fillStyle = bar.color;
      ctx.fillRect(x, y, barWidth, barHeight);

      // Draw label
      ctx.fillStyle = '#2c3e50';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(bar.label, x + barWidth / 2, 190);

      // Draw value
      ctx.fillText(`$${bar.value.toFixed(0)}`, x + barWidth / 2, y - 5);
    });

    // Draw title
    ctx.fillStyle = '#2c3e50';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Portfolio Analysis', 200, 20);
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
      this.updateChart();
      this.savePurchasesToLocalStorage();
      this.resetForm();
    }
  }

  deletePurchase(id: number) {
    this.purchases = this.purchases.filter(p => p.id !== id);
    this.calculateTotalGain();
    this.updateChart();
    this.savePurchasesToLocalStorage();
  }

  updatePurchase(purchase: GoldPurchase) {
    purchase.gain = (purchase.currentPrice - purchase.buyPrice) * purchase.quantity;
    purchase.gainPercentage = purchase.buyPrice !== 0 ? ((purchase.currentPrice - purchase.buyPrice) / purchase.buyPrice) * 100 : 0;
    this.calculateTotalGain();
    this.updateChart();
    this.savePurchasesToLocalStorage();
  }

  calculateTotalGain() {
    this.totalMoneyGained = this.purchases.reduce((total, purchase) => total + purchase.gain, 0);
  }

  updateChart() {
    const canvas = this.chartCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      this.drawChart(ctx);
    }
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
    this.updateChart();
    this.savePurchasesToLocalStorage();
  }

  private savePurchasesToLocalStorage() {
    localStorage.setItem(this.localStorageKey, JSON.stringify(this.purchases));
  }

  private loadPurchasesFromLocalStorage() {
    const data = localStorage.getItem(this.localStorageKey);
    if (data) {
      this.purchases = JSON.parse(data);
      if (this.purchases.length > 0) {
        this.nextId = Math.max(...this.purchases.map(p => p.id)) + 1;
      } else {
        this.nextId = 1;
      }
    }
  }

  // Methods for global current price management
  updateAllCurrentPrices() {
    // This is called when the global current price input changes
    this.calculateTotalGain();
    this.drawChart(this.chartCanvas.nativeElement.getContext('2d')!);
  }

  applyCurrentPriceToAll() {
    // Update all purchases with the current global gold price
    this.purchases.forEach(purchase => {
      purchase.currentPrice = this.currentGoldPrice;
      this.updatePurchase(purchase);
    });

    // Update the chart and totals
    this.calculateTotalGain();
    this.drawChart(this.chartCanvas.nativeElement.getContext('2d')!);
  }

  /**
   * Fetch real gold price from Yahoo Finance (GC=F = Gold Futures)
   */
  fetchGoldPriceFromInternet() {
    this.isLoadingPrice = true;
    this.goldPriceError = null;

    // GC=F is the Yahoo Finance ticker for Gold Futures
    this.stocksService.getStocksData('GC=F', '1d').subscribe({
      next: (data: any) => {
        if (data && data['Meta Data'] && data['Meta Data']['6. Current Price']) {
          const price = parseFloat(data['Meta Data']['6. Current Price']);
          if (price > 0) {
            this.currentGoldPrice = price;
            this.lastUpdated = new Date();
            this.goldPriceError = null;

            // Update all purchases with the new price
            this.updateAllCurrentPrices();
            this.applyCurrentPriceToAll();

            console.log('Gold price fetched successfully:', this.currentGoldPrice);
          } else {
            this.goldPriceError = 'Invalid gold price received from API. Please try again.';
            console.error('Invalid gold price:', price);
          }
        } else {
          this.goldPriceError = 'Failed to parse gold price from API response. Please try again.';
          console.error('Invalid API response:', data);
        }
      },
      error: (error) => {
        this.goldPriceError = 'Unable to fetch gold price. Check your internet connection and try again.';
        console.error('Failed to fetch gold price:', error);
      },
      complete: () => {
        this.isLoadingPrice = false;
      }
    });
  }

  /**
   * Get current gold price
   */
  getCurrentGoldPrice(): number {
    return this.currentGoldPrice;
  }
}
