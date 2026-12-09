import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ReportCalcComponent } from './report-calc.component';
import { StocksService, TransformedStockData } from '../stocks.service';

function stocksServiceStub(result: TransformedStockData | null): StocksService {
  return {
    getStocksData: () => of(result)
  } as unknown as StocksService;
}

function yahooShapedData(currentPrice: string): TransformedStockData {
  return {
    'Meta Data': {
      '1. Information': 'Daily Prices - Live Data from Yahoo Finance (USD)',
      '2. Symbol': 'GC=F',
      '3. Last Refreshed': '2026-12-09',
      '4. Output Size': 'Compact',
      '5. Time Zone': 'US/Eastern',
      '6. Current Price': currentPrice
    },
    'Time Series (Daily)': {}
  };
}

describe('ReportCalcComponent', () => {
  let component: ReportCalcComponent;
  let fixture: ComponentFixture<ReportCalcComponent>;
  let httpMock: HttpTestingController;
  let stocksStub: StocksService;
  let stocksSpy: jasmine.Spy;
  const localStorageKey = 'goldCalculatorPurchases';

  beforeEach(async () => {
    stocksStub = stocksServiceStub(null);
    stocksSpy = spyOn(stocksStub, 'getStocksData').and.callThrough();

    await TestBed.configureTestingModule({
      imports: [ReportCalcComponent],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: StocksService, useValue: stocksStub }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;

    // Mock localStorage
    spyOn(localStorage, 'getItem').and.callThrough();
    spyOn(localStorage, 'setItem').and.callThrough();
    localStorage.removeItem(localStorageKey); // Clear before each test run

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem(localStorageKey);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default values if localStorage is empty', () => {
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
    expect(localStorage.setItem).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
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
    expect(localStorage.setItem).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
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
    expect(localStorage.setItem).toHaveBeenCalledWith(localStorageKey, JSON.stringify(component.purchases));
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
    expect(localStorage.setItem).toHaveBeenCalledWith(localStorageKey, JSON.stringify([]));
  });

  it('should load purchases from localStorage on init', () => {
    const mockPurchases = [
      { id: 1, name: 'Loaded Gold', buyPrice: 1700, currentPrice: 1900, quantity: 3, gain: 600, gainPercentage: 11.76 },
      { id: 5, name: 'More Gold', buyPrice: 1850, currentPrice: 2050, quantity: 1, gain: 200, gainPercentage: 10.81 }
    ];
    (localStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify(mockPurchases));

    // Re-initialize component to trigger ngOnInit with mocked localStorage
    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // This calls ngOnInit

    expect(component.purchases.length).toBe(2);
    expect(component.purchases[0].name).toBe('Loaded Gold');
    expect(component.purchases[1].id).toBe(5);
    expect(component.nextId).toBe(6); // Max id (5) + 1
    expect(component.totalMoneyGained).toBe(800); // 600 + 200
    expect(localStorage.getItem).toHaveBeenCalledWith(localStorageKey);
  });

  it('should handle empty array from localStorage correctly', () => {
    (localStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify([]));

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.purchases.length).toBe(0);
    expect(component.nextId).toBe(1);
    expect(component.totalMoneyGained).toBe(0);
  });

  it('should handle invalid JSON from localStorage gracefully', () => {
    (localStorage.getItem as jasmine.Spy).and.returnValue('invalid json');

    fixture = TestBed.createComponent(ReportCalcComponent);
    component = fixture.componentInstance;
    // Expect no error during initialization
    expect(() => fixture.detectChanges()).not.toThrow();

    expect(component.purchases.length).toBe(0);
    expect(component.nextId).toBe(1);
  });

  it('should set price and source from gold-api.com on successful fetch', () => {
    component.purchases = [
      { id: 1, name: 'Gold 1', buyPrice: 1800, currentPrice: 2000, quantity: 2, gain: 400, gainPercentage: 11.11 }
    ];

    component.fetchGoldPriceFromInternet();

    const req = httpMock.expectOne('https://api.gold-api.com/price/XAU');
    expect(req.request.method).toBe('GET');
    req.flush({ price: 3759.19, updatedAt: '2026-12-09T08:00:00Z' });

    expect(component.currentGoldPrice).toBe(3759.19);
    expect(component.priceSource).toBe('gold-api.com');
    expect(component.goldPriceError).toBeNull();
    expect(component.lastUpdated).toBeInstanceOf(Date);
    expect(component.isLoadingPrice).toBeFalse();
    expect(component.purchases[0].currentPrice).toBe(3759.19);
    expect(stocksSpy).not.toHaveBeenCalled();
  });

  it('should fall back to StocksService when gold-api.com fails', () => {
    stocksSpy.and.returnValue(of(yahooShapedData('2115.5')));

    component.fetchGoldPriceFromInternet();

    const req = httpMock.expectOne('https://api.gold-api.com/price/XAU');
    req.flush('Server error', { status: 500, statusText: 'Internal Server Error' });

    expect(stocksSpy).toHaveBeenCalledWith('GC=F', '1d');
    expect(component.currentGoldPrice).toBe(2115.5);
    expect(component.priceSource).toBe('yahoo/nasdaq');
    expect(component.goldPriceError).toBeNull();
    expect(component.isLoadingPrice).toBeFalse();
  });

  it('should show an error when both providers fail', () => {
    stocksSpy.and.returnValue(of(null));

    component.fetchGoldPriceFromInternet();

    const req = httpMock.expectOne('https://api.gold-api.com/price/XAU');
    req.flush('Not Found', { status: 404, statusText: 'Not Found' });

    expect(component.goldPriceError).toBeTruthy();
    expect(component.currentGoldPrice).toBe(2050);
    expect(component.priceSource).toBeNull();
    expect(component.isLoadingPrice).toBeFalse();
  });
});