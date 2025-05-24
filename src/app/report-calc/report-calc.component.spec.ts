import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportCalcComponent } from './report-calc.component';
import { FormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ElementRef } from '@angular/core';

describe('ReportCalcComponent', () => {
  let component: ReportCalcComponent;
  let fixture: ComponentFixture<ReportCalcComponent>;
  let localStorageGetItemSpy: jasmine.Spy;
  let localStorageSetItemSpy: jasmine.Spy;
  const localStorageKey = 'goldCalculatorPurchases';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCalcComponent, FormsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;

    // Mock localStorage
    localStorageGetItemSpy = spyOn(localStorage, 'getItem').and.callThrough();
    localStorageSetItemSpy = spyOn(localStorage, 'setItem').and.callThrough();
    localStorage.removeItem(localStorageKey); // Clear before each test run

    // Mock the ElementRef for the chart canvas
    const mockCanvas = document.createElement('canvas');
    const mockElementRef = new ElementRef(mockCanvas);
    component.chartCanvas = mockElementRef;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default values if localStorage is empty', () => {
    localStorageGetItemSpy.and.returnValue(null);
    component.ngOnInit(); // Re-run ngOnInit after mocking
    fixture.detectChanges();

    expect(component.originalGoldPrice).toBe(1800);
    expect(component.currentGoldPrice).toBe(2050);
    expect(component.purchases.length).toBe(0);
    expect(component.totalMoneyGained).toBe(0);
    expect(component.nextId).toBe(1);
  });

  it('should add a new purchase correctly and save to localStorage', () => {
    // Setup test data
    component.newPurchase = {
      name: 'Test Gold',
      buyPrice: 1800,
      currentPrice: 2000,
      quantity: 2
    };

    // Execute
    component.addPurchase();

    // Verify
    expect(component.purchases.length).toBe(1);
    expect(component.purchases[0].name).toBe('Test Gold');
    expect(component.purchases[0].gain).toBe(400); // (2000 - 1800) * 2
    expect(component.totalMoneyGained).toBe(400);
    expect(localStorageSetItemSpy).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
  });

  it('should calculate total investment correctly', () => {
    // Setup test data
    component.purchases = [
      {
        id: 1,
        name: 'Gold 1',
        buyPrice: 1800,
        currentPrice: 2000,
        quantity: 2,
        gain: 400,
        gainPercentage: 11.11
      },
      {
        id: 2,
        name: 'Gold 2',
        buyPrice: 1900,
        currentPrice: 2100,
        quantity: 1,
        gain: 200,
        gainPercentage: 10.53
      }
    ];

    // Execute & Verify
    expect(component.getTotalInvestment()).toBe(5500); // (1800 * 2) + (1900 * 1)
  });

  it('should calculate total current value correctly', () => {
    // Setup test data
    component.purchases = [
      {
        id: 1,
        name: 'Gold 1',
        buyPrice: 1800,
        currentPrice: 2000,
        quantity: 2,
        gain: 400,
        gainPercentage: 11.11
      },
      {
        id: 2,
        name: 'Gold 2',
        buyPrice: 1900,
        currentPrice: 2100,
        quantity: 1,
        gain: 200,
        gainPercentage: 10.53
      }
    ];

    // Execute & Verify
    expect(component.getTotalCurrentValue()).toBe(6100); // (2000 * 2) + (2100 * 1)
  });

  it('should delete a purchase correctly and save to localStorage', () => {
    // Setup test data
    component.purchases = [
      {
        id: 1,
        name: 'Gold 1',
        buyPrice: 1800,
        currentPrice: 2000,
        quantity: 2,
        gain: 400,
        gainPercentage: 11.11
      },
      {
        id: 2,
        name: 'Gold 2',
        buyPrice: 1900,
        currentPrice: 2100,
        quantity: 1,
        gain: 200,
        gainPercentage: 10.53
      }
    ];
    component.totalMoneyGained = 600;

    // Execute
    component.deletePurchase(1);

    // Verify
    expect(component.purchases.length).toBe(1);
    expect(component.purchases[0].id).toBe(2);
    expect(component.totalMoneyGained).toBe(200);
    expect(localStorageSetItemSpy).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
  });

  it('should update purchase calculations when values change and save to localStorage', () => {
    // Setup test data
    component.purchases = [
      {
        id: 1,
        name: 'Gold 1',
        buyPrice: 1800,
        currentPrice: 2000,
        quantity: 2,
        gain: 400,
        gainPercentage: 11.11
      }
    ];

    // Modify the purchase
    const purchase = component.purchases[0];
    purchase.currentPrice = 2100;

    // Execute
    component.updatePurchase(purchase);

    // Verify
    expect(purchase.gain).toBe(600); // (2100 - 1800) * 2
    expect(purchase.gainPercentage).toBeCloseTo(16.67, 1);
    expect(component.totalMoneyGained).toBe(600);
    expect(localStorageSetItemSpy).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
  });

  it('should reset form after adding purchase', () => {
    // Setup test data
    component.newPurchase = {
      name: 'Test Gold',
      buyPrice: 1800,
      currentPrice: 2000,
      quantity: 2
    };

    // Execute
    component.addPurchase();

    // Verify form is reset
    expect(component.newPurchase.name).toBe('');
    expect(component.newPurchase.buyPrice).toBe(0);
    expect(component.newPurchase.quantity).toBe(1);
  });

  it('should clear all purchases, reset totals, and save to localStorage', () => {
    // Setup initial data
    component.purchases = [
      { id: 1, name: 'Gold 1', buyPrice: 1800, currentPrice: 2000, quantity: 2, gain: 400, gainPercentage: 11.11 },
      { id: 2, name: 'Gold 2', buyPrice: 1900, currentPrice: 2100, quantity: 1, gain: 200, gainPercentage: 10.53 }
    ];
    component.nextId = 3;
    component.calculateTotalGain(); // to set totalMoneyGained

    const initialTotalGain = component.totalMoneyGained;
    expect(initialTotalGain).toBe(600);

    // Execute
    component.clearAllPurchases();

    // Verify
    expect(component.purchases.length).toBe(0);
    expect(component.totalMoneyGained).toBe(0);
    expect(component.nextId).toBe(1);
    expect(localStorageSetItemSpy).toHaveBeenCalledWith(localStorageKey, JSON.stringify([]));
  });

  it('should load purchases from localStorage on init', () => {
    const mockPurchases = [
      { id: 1, name: 'Loaded Gold', buyPrice: 1700, currentPrice: 1900, quantity: 3, gain: 600, gainPercentage: 11.76 },
      { id: 5, name: 'More Gold', buyPrice: 1850, currentPrice: 2050, quantity: 1, gain: 200, gainPercentage: 10.81 }
    ];
    localStorageGetItemSpy.and.returnValue(JSON.stringify(mockPurchases));

    // Re-initialize component to trigger ngOnInit with mocked localStorage
    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    component.chartCanvas = new ElementRef(document.createElement('canvas')); // Re-mock canvas
    fixture.detectChanges(); // This calls ngOnInit

    expect(component.purchases.length).toBe(2);
    expect(component.purchases[0].name).toBe('Loaded Gold');
    expect(component.purchases[1].id).toBe(5);
    expect(component.nextId).toBe(6); // Max id (5) + 1
    expect(component.totalMoneyGained).toBe(800); // 600 + 200
    expect(localStorageGetItemSpy).toHaveBeenCalledWith(localStorageKey);
  });

  it('should handle empty array from localStorage correctly', () => {
    localStorageGetItemSpy.and.returnValue(JSON.stringify([]));

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    component.chartCanvas = new ElementRef(document.createElement('canvas'));
    fixture.detectChanges();

    expect(component.purchases.length).toBe(0);
    expect(component.nextId).toBe(1);
    expect(component.totalMoneyGained).toBe(0);
  });

  it('should handle invalid JSON from localStorage gracefully', () => {
    localStorageGetItemSpy.and.returnValue("invalid json");

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    component.chartCanvas = new ElementRef(document.createElement('canvas'));
    // Expect no error during initialization
    expect(() => fixture.detectChanges()).not.toThrow();

    expect(component.purchases.length).toBe(0);
    expect(component.nextId).toBe(1);
  });
});
