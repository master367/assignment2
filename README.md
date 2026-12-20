# EdgeDrowse — Performance Profiling & Optimization (Assignment 2)

Modular React + TypeScript Single Page Application for edge-based time-series analysis and drowsiness detection monitoring, extended in **Assignment 2** with a **3,000-record data-intensive Inference Logs data grid**, comprehensive profiling (Lighthouse, Chrome CDP, React 18 Profiler API, Rollup Bundle Visualizer), rendering optimizations, and route-/component-level code splitting.

---

## Before vs. After Performance Summary

Measured identically on desktop (`1440×900`, `2× DPR`) against production Vite preview builds via `scripts/profile-app.mjs`:

| Metric | `v1-initial` (Unoptimized) | `v2-optimized` | Change |
| :--- | ---: | ---: | ---: |
| **Lighthouse Performance Score** | 69 / 100 | **99 / 100** | **+43.5% (+30 pts)** |
| **Total Blocking Time (TBT)** | 1,141.2 ms | **0.0 ms** | **-100.0%** |
| **Unused JavaScript (Lighthouse)** | 94,311 B | **0 B** | **-100.0%** |
| **Total DOM Nodes** | 96,487 | **662** | **-99.3%** |
| **Mounted Table Rows** | 3,000 | **15** | **-99.5%** |
| **JS Heap Used (CDP)** | 61.20 MB | **5.79 MB** | **-90.5%** |
| **Initial JS Loaded (raw / gzip)** | 676.20 / 192.19 KiB | **234.89 / 76.72 KiB** | **-65.3% / -60.1%** |
| **Initial Mount React Profiler** | 833.0 ms | **20.6 ms** | **-97.5%** |
| **Search "Jetson" Profiler / Rows** | 502.0 ms / 6,052 rows | **16.0 ms / 30 rows** | **-96.8% / -99.5%** |
| **Single-Row Flag Toggle / Rows** | 215.7 ms / 3,000 rows | **2.1 ms / 1 row** | **-99.0% / -99.97%** |
| **Scroll Smoothness (FPS)** | 33.5 FPS | **118.7 FPS** | **+254.3%** |

---

## Git Versions & Branches

- **`initial` / tag `v1-initial`** — Data-intensive baseline with 3,000 unvirtualized table rows, inline computations, no memoization, and a single monolithic `676.2 KiB` JS bundle.
- **`master` / `optimized` / tag `v2-optimized`** — Fully optimized release using `React.memo` (+ custom row comparator), `useMemo`, `useCallback`, `useDeferredValue`, timestamp formatting cache, `react-window` (`FixedSizeList`), route-level & component-level `React.lazy` + `<Suspense>`, direct `model/*Slice` imports, and Vite `manualChunks`.

```bash
# Inspect unoptimized baseline
git checkout v1-initial

# Return to optimized release
git checkout master
```

---

## Key Deliverables & Reports

- **Technical Report (Markdown):** [`docs/ASSIGNMENT2_REPORT.md`](docs/ASSIGNMENT2_REPORT.md)
- **Technical Report (DOCX, 6–7 pages with embedded screenshots):** [`docs/ASSIGNMENT2_REPORT.docx`](docs/ASSIGNMENT2_REPORT.docx)
- **Before vs. After Summary Visual:** [`docs/screenshots/comparison-summary.png`](docs/screenshots/comparison-summary.png)
- **Baseline Profiling Screenshots:** [`docs/screenshots/before/`](docs/screenshots/before/)
- **Optimized Profiling Screenshots:** [`docs/screenshots/after/`](docs/screenshots/after/)
- **Structured Benchmark Data:** [`docs/benchmarks/before-metrics.json`](docs/benchmarks/before-metrics.json) · [`docs/benchmarks/after-metrics.json`](docs/benchmarks/after-metrics.json)
- **Assignment 1 Architecture Report:** [`docs/TECHNICAL_REPORT.md`](docs/TECHNICAL_REPORT.md)

---

## Project Structure

```text
assignment2/
├── src/
│   ├── app/                       # Redux store (direct slice imports), ServiceContext DI, App.tsx (React.lazy routes)
│   ├── features/
│   │   ├── inferenceLogs/         # NEW: 3,000-record virtualized data grid, memoized row, lazy Recharts analytics
│   │   ├── auth/                  # Role-based login gate and researcher profile
│   │   ├── dashboard/             # Fleet KPIs, 24h circadian drowsiness trend, edge model benchmarks
│   │   ├── telemetry/             # Live 1 Hz simulated edge signal streaming
│   │   ├── edgeNodes/             # Hardware inventory, baseline calibration, OTA model swapping
│   │   └── alertsSettings/        # Incident feed, thresholds, simulated API latency & 503 error controls
│   ├── shared/
│   │   ├── api/                   # EdgeApiService & deterministic 3,000-record generator
│   │   ├── hooks/                 # useTimeSeriesStream, useSlidingWindowAnalysis, useDebouncedCallback
│   │   ├── perf/                  # Non-intrusive React <Profiler> recorder bridge
│   │   ├── types/                 # Domain & thunk TypeScript contracts
│   │   └── ui/                    # Memoized AsyncStateBoundary, Badge, ChartTooltip, Panel, StatCard
│   └── __tests__/                 # Vitest architecture, async state & virtualization tests (7 tests)
├── scripts/
│   ├── profile-app.mjs            # Automated Lighthouse + Playwright CDP + React Profiler + Treemap runner
│   └── generate-report.mjs        # Generates comparison-summary.png, ASSIGNMENT2_REPORT.md & .docx
└── docs/                          # Reports, benchmark JSONs, and HD profiling screenshots
```

---

## Installation & Reproduction Commands

### Prerequisites
- **Node.js `>= 20`**
- **npm `>= 10`**
- **Google Chrome** (for automated Lighthouse & CDP profiling)

### Commands

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# TypeScript strict check
npm run typecheck

# Run automated tests (7/7 passing)
npm test

# Production build with bundle treemap visualizer (Windows cmd)
set ANALYZE=true&& npm run build

# Run automated profiling & capture HD screenshots (after optimization)
node scripts/profile-app.mjs --phase=after

# Regenerate comparison chart and technical report (.md + .docx)
node scripts/generate-report.mjs
```
