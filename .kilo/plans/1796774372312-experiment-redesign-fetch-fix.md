# /experiment — Redesign + Stock Fetch Fix

## Context

`http://localhost:4200/experiment` (route in `src/app/app.routes.ts:18`, component `src/app/experiment/experiment.component.ts`, service `src/app/stocks.service.ts`) is a two-tab stock chart page:

- Tab "All Stocks Comparison": multi-line close prices for 10 symbols.
- Tab "Single Stock Candlestick": misnamed — renders line charts (close line + dashed high/low), not candles.
- Time-range selector (1M/3M/6M/1Y/ALL).

Observed live behavior (verified in browser + network panel):

1. **429 burst**: `ngOnInit` fires 10 parallel requests through the dev proxy (`/api/yahoo/**` → `query1.finance.yahoo.com`, see `proxy.conf.json`). Yahoo's IP-based burst limiter 429s all of them. The same API returns 200 from other egress IPs and for single sequential requests, so the API itself is healthy — the burst is the trigger.
2. **Dead fallback chain**: on failure the service tries CORS proxies: allorigins `/raw` → 204 empty body → `transformYahooChartData` throws "Invalid Yahoo chart response"; corsproxy.io → 403 (now key-gated); everythingproxy.com → hangs. No request timeout exists, so `isLoading` sticks and the page shows an endless spinner (screenshot evidence).
3. **Data bug**: `transformYahooChartData` zero-fills null OHLC entries (`?? 0`), producing fake `$0.00` candles that wreck chart scales.
4. **UI clash**: page is raw light Bootstrap (white selects, blue links, light tabs) inside the dark console shell. The shell's design tokens (`--surface-1: #0b0f14`, `--surface-2: #131a24`, `--accent: #2dd4bf`, `--border-subtle`, `--radius-pill`, etc.) are declared on `app-root` in `src/app/app.component.scss:10-41` and inherit to all routed content, so child components can use `var(--…)` directly.

## Decisions (confirmed with user)

- **Redesign scope**: restyle to match the dark shell design language; keep existing features (2 tabs + range selector). No dashboard/stats-table expansion.
- **Candlesticks**: implement real candlesticks with `chartjs-chart-financial` (already in `package.json`, currently unused), together with `chartjs-adapter-date-fns` (also installed). Fallback if incompatible: custom canvas plugin drawing wicks/bodies.
- **Deployment**: dev-only. Delete the CORS-proxy fallback chain entirely; rely on the Angular dev proxy.

## Task list

### 1. Rework `src/app/stocks.service.ts`

- Delete: `corsProxies`, `fetchViaCorsProxy`, `generateDemoData` (dead code), and the `isDevMode` branching — always use the dev proxy path `/api/yahoo/v8/finance/chart/`.
- Add per-request `timeout(10_000)` (rxjs `timeout`) so nothing can hang the UI.
- Add retry with exponential backoff on 429 / 5xx / network errors: max 3 retries, delays ≈ `[1000, 2500, 5000] ms` plus jitter (±300 ms). Implement as a small rxjs helper (e.g. recursive `catchError` + `timer(delay)`), not `retryWhen` defaults.
- Add bounded concurrency for multi-symbol loads: at most 2 in-flight Yahoo requests, ~200 ms stagger between launches (small promise/observable semaphore). Single-symbol calls bypass the queue.
- Cache: keep in-memory `Map` keyed `symbol:range`; raise TTL to 15 min; mirror entries to `sessionStorage` (value `{data, timestamp}`) and hydrate on cold start so page reloads don't re-burst the API.
- Fix null handling in `transformYahooChartData`: skip timestamps where `open`/`high`/`low`/`close` is `null` or `undefined` instead of `?? 0`. Keep the existing output shape (`'Meta Data'` + `'Time Series (Daily)'` with `'1. open'`…`'5. volume'` string fields) so the component contract is unchanged.
- Keep `getStocksData(symbol, range)` signature returning `Observable<any>` (emits transformed object; never `null` on success; on total failure emit `null` as today so the component shows its error state).

### 2. Rework `src/app/experiment/experiment.component.ts`

- Remove `HttpClientModule` from component imports (app provides `provideHttpClient()` in `src/app/app.config.ts:8`).
- Replace the manual `completedRequests/successCount` bookkeeping in `fetchAllStocksData` with `forkJoin(symbols.map(s => service.getStocksData(s, range).pipe(catchError(() => of(null)))))`; derive `allStocksData` from results; set error only when zero symbols resolve.
- Drop debug `console.log`s and the `(this as any).stockInfo` hack; candlestick OHLC lives in the chart dataset/tooltip closure instead.
- Remove client-side date slicing (`getDaysFromRange` slicing of API results) — the Yahoo `range` param already returns the window. Keep the union-of-dates logic for the multi-line chart.
- Chart theming for dark shell (apply to both tabs' options): gridlines `rgba(255,255,255,0.06)`, tick/axis-label color `var(--text-secondary)` equivalent `#9aa7b4`, legend labels `#e6edf3` with `usePointStyle`, tooltip `backgroundColor: #131a24`, `borderColor: rgba(255,255,255,0.08)`, title color `#e6edf3`.
- Keep the LIVE/DEMO badge logic driven by `Meta Data['1. Information']`.

### 3. Real candlestick chart (single-stock tab)

- In the component (or a small shared module) register financial pieces once:
  `Chart.register(CandlestickController, CandlestickElement)` from `chartjs-chart-financial` (ESM build does **not** auto-register).
- Candlestick tab uses `ngChartType = 'candlestick'` with x-axis `type: 'timeseries'` (adapter `chartjs-adapter-date-fns` is installed) and dataset data of `{x: <ms timestamp>, o, h, l, c}`.
- Dataset styling: `backgroundColors: { up: 'rgba(45,212,191,1)', down: 'rgba(248,113,113,1)', unchanged: '#9aa7b4' }`, matching border colors; tooltip callback renders Open/High/Low/Close/Change from the raw point.
- Service must expose numeric timestamps for x: extend transformed rows with the raw epoch ms (e.g. keep a parallel `timestamps` map or add a `'timestamp'` field) — component maps date → ms.
- Multi-line tab stays `type: 'line'` on category scale.
- **Risk/fallback**: if `chartjs-chart-financial@0.2.1` misbehaves with Chart.js `4.4.9` in-browser (verify early), fall back to a custom Chart.js plugin that draws candle bodies/wicks on top of a floating-bar dataset. Do not block the redesign on this.

### 4. Redesign markup + styles (`experiment.component.html` / `.scss`)

Replace Bootstrap utility classes with page-local classes styled off the inherited shell tokens:

- Page header: title + one-line subtitle on the left; segmented range control (1M/3M/6M/1Y/ALL buttons, `role="group"`, active = `--accent-soft` bg + `--accent` text) on the right.
- Tabs: dark underline/pill tabs with `role="tablist"`/`tab`/`tabpanel`, `aria-selected`, accent underline on active, `--accent-ring` focus-visible.
- Chart panel: card with `--surface-2` background, `1px solid var(--border-subtle)`, `--radius-menu` border-radius, inner padding; status row above chart with source badge (LIVE teal / DEMO muted) and last-refresh date.
- Symbol select: custom dark-styled `<select>` (surface-2 bg, hairline border, accent focus ring) keeping `(change)` behavior.
- Loading: accent-colored spinner + skeleton panel (fixed min-height so layout doesn't jump).
- Error: card with message + "Retry" button that re-runs the active tab's fetch (guarantees a non-hanging failure path).
- Responsive: header wraps under ~720px; chart container height clamps via `clamp()`.
- Honor `prefers-reduced-motion` for spinner/transitions.
- Leave global Bootstrap in `src/styles.scss` untouched (other pages still use it).

### 5. Tests

- Update `src/app/experiment/experiment.component.spec.ts`: since `HttpClientModule` is removed from the component, add `provideHttpClient()` (or `HttpClientTestingModule`) to the TestBed imports so "should create" still passes.
- Recommended: add `stocks.service.spec.ts` covering: null-OHLC rows skipped, 429 → retry → success, sessionStorage cache hit, timeout emits null.

### 6. Validation

1. `npm start`; open `/experiment`: multi-line chart renders with live data; network panel shows ≤2 concurrent `/api/yahoo` requests and no 429s.
2. Candlestick tab: real candles; tooltip shows O/H/L/C; range + symbol changes refetch correctly.
3. Reload page: charts render instantly from sessionStorage cache (no request burst).
4. Failure path: temporarily point `proxy.conf.json` target at an unreachable host (or DevTools → offline): error card with Retry appears; no infinite spinner. Restore config afterwards.
5. `npm run lint` and `npm test` pass.

## Risks

- Yahoo 429 window may still be active on this machine for a while after load testing; validation step 1 may need a short cooldown or a different network.
- `chartjs-chart-financial` ↔ Chart.js 4.4.9 compatibility unverified in this repo; fallback documented in task 3.
- sessionStorage cache can serve slightly stale prices within the 15-min TTL; acceptable for a playground, badge shows data date.

## Out of scope

- Other pages, production deployment, alternative data sources (Stooq/Alpha Vantage), watchlist/stats-table expansion, global theme changes.