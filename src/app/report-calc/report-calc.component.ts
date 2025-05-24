import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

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
  imports: [CommonModule, FormsModule],
  templateUrl: './report-calc.component.html',
  styleUrl: './report-calc.component.css'
})
export class ReportCalcComponent implements OnInit {
  @ViewChild('chartCanvas', { static: true }) chartCanvas!: ElementRef<HTMLCanvasElement>;
  
  // Gold price data
  originalGoldPrice = 1800; // USD per ounce
  currentGoldPrice = 2050; // USD per ounce
  totalMoneyGained = 0;
  
  // Purchase data
  purchases: GoldPurchase[] = [];
  nextId = 1;
  
  // New purchase form
  newPurchase = {
    name: '',
    buyPrice: 0,
    currentPrice: this.currentGoldPrice,
    quantity: 1
  };
  
  ngOnInit() {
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
      const gainPercentage = ((this.newPurchase.currentPrice - this.newPurchase.buyPrice) / this.newPurchase.buyPrice) * 100;
      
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
      this.resetForm();
    }
  }
  
  deletePurchase(id: number) {
    this.purchases = this.purchases.filter(p => p.id !== id);
    this.calculateTotalGain();
    this.updateChart();
  }
  
  updatePurchase(purchase: GoldPurchase) {
    purchase.gain = (purchase.currentPrice - purchase.buyPrice) * purchase.quantity;
    purchase.gainPercentage = ((purchase.currentPrice - purchase.buyPrice) / purchase.buyPrice) * 100;
    this.calculateTotalGain();
    this.updateChart();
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
}