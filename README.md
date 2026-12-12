# AiPlayground

Interactive experiments in 3D, finance, games, and utilities — a collection of browser-based playgrounds built with Angular, Three.js, and Chart.js.

**Live demo:** [https://mateuszpsuja.github.io/aiPlayground/](https://mateuszpsuja.github.io/aiPlayground/)

![AiPlayground home](docs/home-hero.png)

## Features

### 3D & Visuals

| Page | Route | Description |
| --- | --- | --- |
| Earth | `/earth` | Real-time 3D globe with NASA/ESA imagery, clouds, night lights, atmosphere shader, traffic (planes, satellites, ships), and a biggest-cities layer with waving flags |
| 3D Experiment | `/three-d-experiment` | A 3D creature that speaks the text you type via speech synthesis |
| Real 3D | `/real3d` | Webcam face tracking drives a fully interactive 3D scene |
| Fractals | `/fractals` | Mandelbrot and Julia sets with smooth zooming, rendered in a Web Worker |
| 3D Text Generator | `/text-generator` | Extruded 3D text with procedural textures and animation effects |

### Games

| Page | Route | Description |
| --- | --- | --- |
| Tetris | `/games/tetris` | Classic 10×20 Tetris — keyboard + touch, synthesized sounds, score/level/next-piece |
| Jet Set Willy | `/games/jet-set-willy` | ZX Spectrum-style side-scroller — ropes, stairs, guardians, glowing glasses, 8 lives |

### Finance

| Page | Route | Description |
| --- | --- | --- |
| Stocks Experiment | `/experiment` | Candlestick and multi-line charts for market data (Yahoo/Nasdaq) |
| Gold Calculator | `/reportCalc` | Compare gold purchases against live spot prices |

### Utilities

| Page | Route | Description |
| --- | --- | --- |
| Calculator | `/calculator` | A quick, no-frills everyday calculator |

![Earth visualization](docs/earth.png)

![Gold Calculator](docs/gold-calculator.png)

## Tech stack

- Angular 22 (standalone components, lazy-loaded routes)
- Three.js (+ three-stdlib, three-csg-ts) for WebGL scenes
- face-api.js for webcam face tracking
- Chart.js + ng2-charts for market charts
- Bootstrap 5 + SCSS
- Web Workers for fractal rendering

## Getting started

Prerequisites: Node.js 22.22.3+ / 24.15+ / 26+ and npm.

```bash
npm install
npm start
```

Open `http://localhost:4200`. The dev server already proxies `/api/yahoo` and `/api/nasdaq` (see `proxy.conf.json`), so the finance pages work out of the box. Gold prices come from gold-api.com.

### Build

```bash
npm run build   # output in dist/ai-playground
```

### Tests & lint

```bash
npm test        # Karma + Jasmine
npm run lint    # ESLint (angular-eslint)
```

## Notes

- 3D pages require WebGL; Real 3D requires webcam permission.
- Market data is fetched from public Yahoo/Nasdaq endpoints through the dev proxy.
- The static GitHub Pages build has no dev proxy, so Yahoo/Nasdaq market data (the Stocks Experiment page and the Gold Calculator fallback) is unavailable there; run locally for full finance functionality.