# Technical Report: Design and Implementation of a Modular Frontend Architecture for Edge-Based Time-Series Drowsiness Detection

**Course:** Advanced Frontend  
**Assignment:** Assignment 1 — Design and Implementation of a Modular Frontend Application Architecture  
**Application:** EdgeDrowse (React 18 + TypeScript + Redux Toolkit + Vite)  
**Aligned Dissertation Topic:** *Intelligent methods for edge-based time series analysis for drowsiness detection*

---

## 1. Introduction and Requirements Analysis

### 1.1 Domain Context
Operator fatigue is a leading cause of high-severity transportation and industrial accidents. Contemporary fatigue monitoring systems are transitioning from cloud-dependent video pipelines toward **edge-based time-series analysis**, where quantized temporal models execute directly on constrained embedded hardware—such as NVIDIA Jetson Orin Nano, Raspberry Pi 5 with Hailo-8L NPU, Google Coral Edge TPU, STM32N6, and ESP32-S3 microcontrollers. Rather than streaming raw video frames off-device, edge nodes continuously evaluate multi-modal temporal windows of Eye Aspect Ratio (`EAR`), Percentage of Eyelid Closure (`PERCLOS`), head-nod pitch kinematics, Heart Rate Variability (`HRV RMSSD`), and electroencephalogram (`EEG Theta/Alpha`) spectral ratios within strict sub-20 ms latency budgets.

To supervise, calibrate, and evaluate such edge deployments during dissertation experiments and fleet operations, **EdgeDrowse**—a modular web-based analytics and device-management Single Page Application (SPA)—was architected and implemented. Rather than organizing the client as a monolithic component tree, the application enforces strict separation of concerns, feature-level isolation, Dependency Injection (DI), and predictable asynchronous state management.

### 1.2 Functional Requirements
The application fulfills all five core functional domains specified in the Assignment 1 problem statement:

| Functional Domain | Module | Implemented Capabilities |
| :--- | :--- | :--- |
| **User Authentication & Profile** | `src/features/auth/` | Role-based session gate (*Lead ML Researcher*, *Fleet Safety Operator*, *Embedded Edge Engineer*), editable profile metadata, persona switching, and sign-out flow. |
| **Dashboard & Analytics** | `src/features/dashboard/` | Fleet KPI strip (active devices, mean inference latency, 24h sample volume, unread alerts), 24h circadian drowsiness curve, and ranked Edge Model F1/latency/memory benchmark. |
| **Time-Series Visualization** | `src/features/telemetry/` | Live 1 Hz simulated edge signal stream, four stress scenarios (*Nominal driving*, *Gradual fatigue*, *Microsleep burst*, *Noisy sensor*), dynamic cutoff overlays, and multi-channel switching (`EAR`, `EEG & HRV`, `Pitch & Latency`). |
| **Device & Model Management** | `src/features/edgeNodes/` | Edge hardware inventory, provisioning new nodes, baseline `EAR` calibration, and over-the-air (OTA) swapping of quantized models (`TinyTCN-INT8`, `1D-CNN-FP16`, `BiLSTM-Pruned`, `MiniRocket-MCU`). |
| **Alerts & Detection Settings** | `src/features/alertsSettings/` | Filterable incident feed (`All`, `Unread`, `Critical`, `Warning`, `Info`), alert acknowledgement, hyperparameter sliders (`drowsinessThreshold`, `earThreshold`, `perclosThreshold`, `windowSizeSec`), and simulated API latency/`503 Error` controls. |

### 1.3 Non-Functional & Architectural Requirements
1. **Modularity & Independent Development:** Each feature module owns its state slice, selectors, containers, and presenters without importing internals from sibling features.
2. **Strict Separation of Concerns:** Presentational rendering is decoupled from Redux store subscriptions, sliding-window signal math, and REST transport.
3. **Predictable Asynchronous Lifecycles:** Every remote operation explicitly tracks `idle`, `loading`, `succeeded`, and `failed` states with recoverable user interfaces.
4. **Type Safety & Testability:** End-to-end TypeScript strict mode (`strict: true`, `noUnusedLocals: true`) paired with deterministic unit/integration tests using injected mock services.

---

## 2. Architectural Design (Task 1)

### 2.1 Feature-Based Modular Topology
The source tree under `src/` is structured into three clear architectural layers:

```text
src/
├── app/                 # Composition root: Redux store, ServiceContext DI, AppLayout, CSS tokens
├── features/            # Five autonomous domain modules exposing public index.ts barrels
│   ├── auth/            # model/, components/*Presenter.tsx, containers/*Container.tsx, index.ts
│   ├── dashboard/
│   ├── telemetry/
│   ├── edgeNodes/
│   └── alertsSettings/
└── shared/              # Domain types, IEdgeApiService, reusable hooks, stateless UI primitives
```

External modules import feature capabilities exclusively through each feature's `index.ts` barrel, preventing accidental deep coupling into private slice internals or UI subcomponents.

### 2.2 Container / Presenter Pattern
Inside every feature package, state orchestration and visual rendering are strictly separated:
- **Presenters (`components/*Presenter.tsx`):** Pure, stateless React components (`DashboardPresenter`, `TelemetryPresenter`, `EdgeNodesPresenter`, `AlertsListPresenter`, `SettingsFormPresenter`, `AuthLoginPresenter`, `ProfilePresenter`). Presenters have zero imports from `react-redux`, `@/app/store`, or `edgeApiService`; they receive typed data and event callbacks solely via props.
- **Containers (`containers/*Container.tsx`):** Smart orchestrators (`DashboardContainer`, `TelemetryContainer`, `EdgeNodesContainer`, `AlertsSettingsContainer`, `AuthGateContainer`, `ProfilePanelContainer`). Containers subscribe to Redux selectors, dispatch async thunks, invoke custom hooks, and wrap Presenters inside `<AsyncStateBoundary>`.

```ts
// Container connects Redux + custom hooks and passes pure props to Presenter
const metrics = useSlidingWindowAnalysis(samples, settings);
useTimeSeriesStream({ enabled: isStreaming, node: selectedNode, scenario, onSample });
return <TelemetryPresenter nodes={nodes} metrics={metrics} settings={settings} ... />;
```

### 2.3 Dependency Injection (DI) Strategy
To decouple business logic and state transitions from concrete transport implementations, **two complementary DI mechanisms** are used:
1. **Redux Toolkit `extraArgument` Injection:** In `src/app/store.ts`, `createAppStore(apiService: IEdgeApiService = edgeApiService)` injects `{ api: apiService }` into thunk middleware (`ThunkApiConfig`). Every async thunk calls `extra.api.*` instead of importing a hardcoded singleton. In `src/__tests__/architectureAndState.test.ts`, isolated test stores are instantiated with custom `EdgeApiService` configurations (`latencyMs: 5` or `simulateError: true`) without module-mocking hacks.
2. **React Context Provider (`ServiceProvider`):** In `src/app/providers/ServiceContext.tsx`, `ServiceProvider` exposes `useServices()` to application shell and container components (such as toggling simulated `503 Error` mode or response delay directly on the injected `IEdgeApiService` contract).

### 2.4 Component Responsibilities & System Architecture Diagram
Figure 1 illustrates the four-layer architecture—Application Shell, Independent Feature Modules (with Container/Presenter split), Global Async State & Custom Hooks, and the DI-injected Data Access Layer.

![System Architecture Diagram](./architecture-diagram.svg)

| Component / Layer | Primary Responsibility | Key Dependencies |
| :--- | :--- | :--- |
| `AppLayout` (`src/app/layout/`) | Editorial top masthead navigation, light/dark theme toggle, `503 Error` chaos button, unread badge display. | `ApiSimulationConfig`, route state |
| `ServiceProvider` (`src/app/providers/`) | Provides `IEdgeApiService` instance to React component tree via Context API. | `IEdgeApiService` |
| `createAppStore` (`src/app/store.ts`) | Combines five feature reducers and injects `{ api }` into `createAsyncThunk` middleware. | `@reduxjs/toolkit`, feature reducers |
| `EdgeApiService` (`src/shared/api/`) | Simulated REST gateway implementing `IEdgeApiService` with configurable latency and `HTTP 503` fault injection. | `mockDatabase.ts` physiological generator |
| `AsyncStateBoundary` (`src/shared/ui/`) | Standardized skeleton loader, inline refresh indicator, and error recovery panel (`Try again`). | `AsyncStatus` |

---

## 3. Implementation and Separation of Concerns (Task 2)

### 3.1 UI, Business Logic, and Data Access Separation
1. **Data Access Layer (`src/shared/api/`):** `IEdgeApiService` defines typed asynchronous contracts for authentication, dashboard summaries, fleet CRUD/OTA updates, time-series windows, alerts, and threshold settings. `mockDatabase.ts` stores realistic benchmark specifications for four edge architectures (`TinyTCN-INT8`: 5.8 ms / 148 KB / F1 0.942; `1D-CNN-FP16`: 9.2 ms / 312 KB / F1 0.924; `BiLSTM-Pruned`: 16.5 ms / 640 KB / F1 0.953; `MiniRocket-MCU`: 3.4 ms / 76 KB / F1 0.901) and synthesizes correlated physiological waveforms (`generateSingleSample`, `generateTimeSeriesWindow`).
2. **Signal Processing & Reusable Custom Hooks (`src/shared/hooks/`):**
   - `useSlidingWindowAnalysis.ts` delegates calculations to the pure function `computeSlidingWindowMetrics(samples, settings)`. It slices the active window (`15s | 30s | 60s`), computes an Exponential Moving Average (`EMA`, alpha = 0.35) over raw `EAR` values (`ema[t] = 0.35 * ear[t] + 0.65 * ema[t-1]`), calculates `p95` edge inference latency, and counts threshold breaches and microsleep episodes.
   - `useTimeSeriesStream.ts` manages a leak-free 1 Hz `setInterval` telemetry stream using stable `useRef` callbacks and automatic unmount cleanup.
   - `useDebouncedCallback.ts` provides reusable timer-safe input debouncing.
3. **Stateless Shared UI (`src/shared/ui/`):** `Panel`, `StatCard`, `Badge`, `ChartTooltip`, and `AsyncStateBoundary` enforce consistent visual hierarchy and tabular numeric formatting across all five features.

---

## 4. Global and Asynchronous State Management (Task 3)

### 4.1 Redux Toolkit Store and Async Lifecycle
The global Redux store integrates five independent slices (`auth`, `dashboard`, `telemetry`, `edgeNodes`, `alertsSettings`). Every asynchronous thunk transitions predictably across `pending`, `fulfilled`, and `rejected` reducers:

| Slice | Async Thunk | Pending State | Error Recovery Behavior |
| :--- | :--- | :--- | :--- |
| `authSlice` | `loginResearcherAsync`, `updateProfileAsync` | `status = 'loading'` | Displays inline alert or `<AsyncStateBoundary>` retry action |
| `dashboardSlice` | `fetchDashboardAsync` | `status = 'loading'` | Renders skeleton grid on initial load; `Try again` re-dispatches fetch |
| `telemetrySlice` | `fetchTelemetryAsync` | `status = 'loading'` | Preserves scenario selection and retries current `selectedNodeId` |
| `edgeNodesSlice` | `fetchEdgeNodesAsync`, `deployNodeModelAsync`, `calibrateNodeAsync`, `createEdgeNodeAsync` | `status = 'loading'` or `busyNodeId` | Prevents concurrent mutations on busy node; surfaces gateway error |
| `alertsSettingsSlice` | `fetchAlertsAndSettingsAsync`, `acknowledgeAlertAsync`, `saveSettingsAsync` | `status = 'loading'` or `settingsSaving` | Retains local slider state and allows re-submitting persistence |

To verify these states interactively during evaluation, the top masthead exposes a **`320ms` / `503 Error`** toggle button, complemented by response-delay presets (`150 ms`, `450 ms`, `1200 ms`) in **Alerts & Settings**.

### 4.2 Communication Between Independent Modules (Task 3.4)
Cross-feature reactivity occurs exclusively through Redux actions and memoized `createSelector` queries—never via direct component-to-component coupling:
1. **Devices -> Dashboard + Telemetry + Alerts:** Swapping an edge model in `EdgeNodesContainer` (e.g., `TinyTCN-INT8` to `BiLSTM-Pruned`) updates `edgeNodes`. Memoized selector `selectFleetMeanLatencyMs` automatically recalculates `Avg. inference latency` on **Dashboard**, `EdgeNodesContainer` dispatches an OTA info event to `alertsSettings`, and **Telemetry** loads the newly selected node's stream.
2. **Alerts & Settings -> Telemetry + Dashboard:** Adjusting `Drowsiness score cutoff` or `Window duration` updates `alertsSettings.settings`. Immediately, `TelemetryPresenter` shifts the horizontal `ReferenceLine` on the score chart, `useSlidingWindowAnalysis` recomputes window breaches, and **Dashboard** updates the count of devices exceeding cutoff.
3. **Telemetry Stream -> Alerts & Masthead Badge:** When live 1 Hz packets breach `drowsinessThreshold` (throttled by a 10-second per-node cooldown), `TelemetryContainer` dispatches `pushRealtimeAlert` into `alertsSettings` and `updateNodeLiveMetrics` into `edgeNodes`, updating the unread badge counter in `AppLayout`.

---

## 5. Architectural Evaluation (Task 4)

### 5.1 Rationale for Selected Patterns
Combining **Feature-Based Modularity** with **Container / Presenter** and **Redux Toolkit** aligns code boundaries with domain capabilities rather than technical file types. Because each feature owns its slice, selectors, containers, and presenters behind an `index.ts` barrel, multiple engineers can evolve features independently with minimal merge conflicts and clear unit-test seams.

### 5.2 Scalability and Maintainability Bottlenecks
1. **High-Frequency Time-Series Ingestion (>20 Hz):** Currently, 1 Hz samples are stored in Redux (`telemetrySlice` caps history at 90 samples). If production WebSockets stream 50–250 Hz raw EEG/EOG channels, dispatching a Redux action per sample would overload React reconciliation. *Mitigation:* Buffer high-rate packets in a mutable ring buffer inside a Web Worker, apply Largest-Triangle-Three-Buckets (LTTB) downsampling off-thread, and flush batched frames at 5–10 Hz.
2. **Initial Bundle Size:** Eagerly importing `recharts` places ~677 KB (193 KB gzipped) into a single production chunk. *Mitigation:* Apply `React.lazy()` and `<Suspense>` at the route switch in `App.tsx` so chart libraries load only when `Dashboard` or `Telemetry` is visited.
3. **Manual Cache Invalidation:** Thunks currently guard initial fetches using `if (status === 'idle')`. *Mitigation:* As endpoint count scales beyond 20–30 resources, adopting **RTK Query** within the same Redux store adds declarative tag-based cache invalidation and request deduplication.
4. **Architectural Boundary Enforcement:** Barrel boundaries currently rely on team discipline. *Mitigation:* Add ESLint `eslint-plugin-boundaries` rules in CI to forbid cross-feature deep imports and block Redux imports inside `*Presenter.tsx` files.

### 5.3 Comparative Analysis: Chosen vs. Alternative Architecture

| Evaluation Criterion | **Chosen:** Feature-Based + Container/Presenter + Redux Toolkit | **Alternative:** Technical-Layered (`components/`, `context/`) + React Context API |
| :--- | :--- | :--- |
| **Module Isolation** | High — Each feature encapsulates state, containers, and UI behind an `index.ts` barrel. | Low-to-Medium — A single domain is fragmented across `components/`, `hooks/`, `reducers/`, and `context/`. |
| **Re-render Efficiency** | High — `useSelector` and memoized `createSelector` only re-render subscribers to changed slice fields. | Degrades at scale — Updating one Context value triggers re-renders across all consumers unless split into many nested Providers. |
| **Async Observability** | High — Standardized `pending`/`fulfilled`/`rejected` actions and Redux DevTools time-travel tracing. | Low — Ad-hoc `useEffect` + `useReducer` inside Context lacks middleware, action logs, and unified cancellation. |
| **Testability & DI** | High — `createAppStore(mockApi)` verifies full async workflows in milliseconds without DOM mounting. | Moderate — Requires mounting trees wrapped in multiple nested Context Providers and global `fetch` stubs. |
| **Initial Boilerplate** | Moderate — Higher initial structure (~15% more files) that pays off rapidly past 3+ features. | Low initially — Faster for small prototypes, but accumulates tight coupling as cross-module state grows. |

### 5.4 Technology Justification
- **React 18 + TypeScript (Strict Mode):** Enforces compile-time safety across multi-modal sensor contracts (`TelemetrySample`, `EdgeNode`, `EdgeModelSpec`), preventing unit or field mismatches between edge models and UI charts.
- **Redux Toolkit (`@reduxjs/toolkit`):** Eliminates legacy Redux boilerplate while supplying `createAsyncThunk`, Immer immutable updates, `createSelector` memoization, and native `thunk.extraArgument` DI.
- **Recharts:** Declarative SVG charting integrates cleanly with React props and dynamic `ReferenceLine` cutoffs.
- **Vite + Vitest:** Fast ESM bundling and sub-second test execution for verifying async lifecycles, error recovery, and signal math.

---

## 6. Automated Verification and Oral Defense Guide

### 6.1 Automated Test Suite Verification
All architectural invariants and async state transitions are verified in `src/__tests__/architectureAndState.test.ts` (4/4 tests passing via `npm test`, `npm run typecheck` exiting with code `0`, and `npm run build` emitting a clean production bundle):
1. `idle -> loading -> succeeded` async thunk lifecycle via injected `EdgeApiService`.
2. Simulated `HTTP 503` failure transition (`loading -> failed`) and clean recovery on retry.
3. Cross-feature coordination (OTA model swap updating `selectFleetMeanLatencyMs`, real-time alert creation/acknowledgement updating unread counts, threshold updates).
4. Pure sliding-window signal math (`EMA` filtering, `PERCLOS`, `p95` latency, threshold breach counting).

### 6.2 5–7 Minute Oral Defense Walkthrough
1. **Minute 1 — Architecture & DI Overview:** Present `docs/architecture-diagram.svg` and walk through the 4 layers (`src/app`, `src/features`, `src/shared`, Context + Redux DI).
2. **Minute 2 — Dashboard & Edge Models:** On **Dashboard**, explain the 24h drowsiness trend and the ranked quantized Model Benchmark (`BiLSTM-Pruned`, `TinyTCN-INT8`, `1D-CNN-FP16`, `MiniRocket-MCU`).
3. **Minute 3 — Live Time-Series & Sliding Window:** Open **Telemetry**, switch scenario to *Microsleep burst*, toggle `EAR`, `EEG & HRV`, and `Pitch & Latency`, and show live 1 Hz updates with EMA smoothing.
4. **Minute 4 — Cross-Feature Reactivity:** In **Devices**, swap a device's quantized model and highlight the automatic alert badge increment and recalculated `Avg. inference latency` on **Dashboard**; then adjust `Drowsiness score cutoff` in **Alerts & Settings** and verify the chart cutoff line in **Telemetry** shifts immediately.
5. **Minute 5 — Async Error & Loading States:** Click **`320ms`** in the top masthead to enable **`503 Error`**, trigger **Refresh** to demonstrate the `AsyncStateBoundary` error screen, toggle back off, and click **Try again** to recover.
