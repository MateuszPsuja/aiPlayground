# ReportCalc Redesign + Gold Price Provider Fix

## Context

- Route `/reportCalc` → `ReportCalcComponent` (`src/app/report-calc/`): KPI cards, global gold-price panel, add-purchase form, Excel-like editable table, hand-drawn canvas bar chart, purchases persisted in `localStorage['goldCalculatorPurchases']`.
- Problem 1 (visuals): light-theme white cards with dark-slate text sit on the app's dark shell; headings are nearly unreadable and the page clashes with the rest of the app.
- Problem 2 (fetch broken, verified in browser): "Get Price from Internet" calls `StocksService.getStocksData('GC=F','1d')`. Yahoo returns **429** (rate-limited) and the Nasdaq fallback has no stocks/ETF rows for the futures ticker, so the service emits `null` → UI shows "Invalid API response: null".
- Verified replacement: `GET https://api.gold-api.com/price/XAU` — free, unlimited requests, **no API key**, CORS open from `http://localhost:4200` (returned 200 with `{ "price": 3759.19, "updatedAt": ... }`).

## Decisions (confirmed with user)

1. Redesign to match the app's dark console theme, following the pattern in `src/app/experiment/experiment.component.scss`.
2. Provider chain: **gold-api.com primary**, existing `StocksService` (Yahoo → Nasdaq) as fallback. Manual price entry stays as the offline fallback.

## Design system (already available, no new packages)

CSS custom props cascade from `app.component.scss` `:host` into every component:
`--surface-1 #0b0f14`, `--surface-2 #131a24`, `--surface-hover`, `--border-subtle`, `--text-primary #e6edf3`, `--text-secondary`, `--text-muted`, `--accent #2dd4bf`, `--accent-soft`, `--accent-ring`, `--radius-pill`, `--dur-fast`, `--ease-out`.
Secondary gold/amber accent (e.g. `#e8b64c`) reserved for gold-themed values/highlights; teal stays the interactive accent.
Charts: `ng2-charts` + `chart.js` are existing deps, already used in `experiment.component.ts` (`BaseChartDirective`, `registerables`).

## Tasks

1. **Rework `src/app/report-calc/report-calc.component.ts`**
   - Replace `fetchGoldPriceFromInternet()` body with a chain:
     1. `http.get('https://api.gold-api.com/price/XAU')` (timeout ~10s) → validate `price > 0`.
     2. On error/invalid → `stocksService.getStocksData('GC=F', '1d')` → parse `data['Meta Data']['6. Current Price']`.
     3. Success: set `currentGoldPrice`, `lastUpdated`, new `priceSource` field (`'gold-api.com'` or `'yahoo/nasdaq'`), clear `goldPriceError`, call `applyCurrentPriceToAll()`.
     4. Both fail: `goldPriceError` message; `isLoadingPrice` cleared via `finalize`.
   - Remove `@ViewChild chartCanvas`, `initChart()`, `drawChart()`, `updateChart()`. Add `chartData`/`chartOptions` fields for an ng2-charts bar chart (bars: Invested / Market Value / Gain−Loss; dark palette: gold amber, teal, red for negative) recomputed on every purchase mutation and price apply.
   - Keep the public surface used by template/specs: `purchases`, `newPurchase`, `addPurchase`, `deletePurchase`, `updatePurchase`, `clearAllPurchases`, `applyCurrentPriceToAll`, `getTotalInvestment/CurrentValue/Quantity`, `fetchGoldPriceFromInternet`, `isLoadingPrice`, `goldPriceError`, `lastUpdated`, `originalGoldPrice` (1800) / `currentGoldPrice` (2050) defaults.
2. **Rewrite `report-calc.component.html`** in house style:
   - Page header: `h1` + subtitle showing live spot price, source and last-updated time.
   - KPI card row: Spot Price, Invested, Market Value, Total P/L (positive/negative coloring). Drop the hardcoded "Original Gold Price" card from the UI (property kept for tests).
   - Price panel: manual input + "Fetch Live Price" button (disabled/loading state, `aria-live` error + source/updated line) + "Apply to All Purchases".
   - Add-purchase form; dark Excel-like table with inline editing, sticky header, totals footer, empty state.
3. **Rewrite `report-calc.component.scss`** using the tokens above (surfaces, hairline borders, pill buttons/inputs, focus-visible rings, single column < 768px). Delete dead `src/app/report-calc/report-calc.component.css` (unreferenced; component uses the `.scss`).
4. **Update `report-calc.component.spec.ts`**: remove `chartCanvas` `ElementRef` mocks and canvas expectations; keep localStorage/CRUD/totals tests; add fetch tests with `HttpTestingController`: gold-api success sets price/source; gold-api failure falls back to StocksService; both fail shows error.
5. **Validate**
   - `npm run lint`, `npm test`, `ng build` (typecheck).
   - Manual on `http://localhost:4200/reportCalc`: fetch button updates price + source with no console errors; add/edit/delete/clear purchases; chart updates; responsive check at mobile width.

## Risks / notes

- gold-api.com is a third-party free service; the Yahoo/Nasdaq fallback plus manual entry cover outages.
- localStorage schema unchanged; existing saved purchases load as before.
- Do not change purchase data model or totals semantics (specs and stored data depend on them).