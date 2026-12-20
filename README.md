# EdgeDrowse

Modular React + TypeScript Single Page Application for edge-based time-series analysis and drowsiness detection monitoring.

## Architecture Overview

The codebase follows a **Feature-Based Modular Architecture** with strict **Container / Presenter** separation, **Redux Toolkit** for predictable asynchronous state, and **Dependency Injection** via React Context (`ServiceProvider`) and Redux `thunk.extraArgument`.

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Application Shell** | `src/app/` | Store configuration, Dependency Injection provider, top masthead layout, global styles |
| **Auth & Profile** | `src/features/auth/` | Role-based login gate and researcher profile management |
| **Fleet Dashboard** | `src/features/dashboard/` | Fleet KPIs, 24h circadian drowsiness trend, edge model F1/latency benchmarks |
| **Time-Series Telemetry** | `src/features/telemetry/` | Live 1 Hz simulated edge signal streaming (`EAR`, `PERCLOS`, `EEG/HRV`, `Pitch/Latency`) |
| **Edge Devices** | `src/features/edgeNodes/` | Hardware inventory, baseline calibration, OTA quantized model swapping |
| **Alerts & Settings** | `src/features/alertsSettings/` | Incident feed, detection threshold sliders, simulated API latency & 503 error controls |
| **Shared Layer** | `src/shared/` | Domain contracts, `EdgeApiService` (`IEdgeApiService`), custom hooks, stateless UI primitives |

---

## Project Structure

```text
assignment1/
├── src/
│   ├── app/
│   │   ├── layout/                # Top masthead shell (AppLayout)
│   │   ├── providers/             # ServiceContext (Dependency Injection)
│   │   ├── styles/                # Theme variables and layout styles
│   │   ├── App.tsx                # Root composition
│   │   ├── hooks.ts               # Typed Redux hooks
│   │   └── store.ts               # Redux Toolkit store + thunk extraArgument DI
│   ├── features/
│   │   ├── auth/                  # model/, components/ (Presenters), containers/, index.ts
│   │   ├── dashboard/             # model/, components/ (Presenters), containers/, index.ts
│   │   ├── telemetry/             # model/, components/ (Presenters), containers/, index.ts
│   │   ├── edgeNodes/             # model/, components/ (Presenters), containers/, index.ts
│   │   └── alertsSettings/        # model/, components/ (Presenters), containers/, index.ts
│   ├── shared/
│   │   ├── api/                   # EdgeApiService (IEdgeApiService) & mock signal generator
│   │   ├── hooks/                 # useTimeSeriesStream, useSlidingWindowAnalysis, useDebouncedCallback
│   │   ├── types/                 # Domain & thunk TypeScript contracts
│   │   └── ui/                    # AsyncStateBoundary, ChartTooltip, Panel, StatCard, Badge
│   └── __tests__/                 # Vitest async state, DI & sliding-window tests
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## Installation & Execution

### Prerequisites
- **Node.js `>= 20`** (tested with `v22.12.0`)
- **npm `>= 10`**

### Setup & Run

```bash
# Install dependencies
npm install

# Start local development server
npm run dev
```

### Verification Commands

```bash
# TypeScript strict type-checking
npm run typecheck

# Run automated architecture, async state, and sliding-window tests
npm test

# Build production bundle (outputs to dist/)
npm run build
```
