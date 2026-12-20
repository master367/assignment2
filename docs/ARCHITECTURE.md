# System Architecture & Component Specification

## 1. Architectural Overview
**EdgeDrowse Analytics** is structured using a **Feature-Based Modular Architecture** combined with the **Container / Presenter** component pattern, **Redux Toolkit** for predictable asynchronous state management, and **Dependency Injection** (`ServiceContext` + Redux `thunk.extraArgument`).

![EdgeDrowse System Architecture](./architecture-diagram.svg)

---

## 2. Layer & Module Responsibilities

```mermaid
flowchart TB
  subgraph AppShell["Application Shell (src/app/)"]
    Layout["AppLayout Masthead Shell"]
    Store["Redux Toolkit Store (thunk.extraArgument)"]
    DI["ServiceProvider (React Context DI)"]
  end

  subgraph Features["Independent Feature Modules (src/features/)"]
    Auth["auth/ (Login Gate & Researcher Profile)"]
    Dash["dashboard/ (Fleet KPIs & Model Benchmarks)"]
    Tele["telemetry/ (Live Stream & Multi-Modal Charts)"]
    Nodes["edgeNodes/ (Device CRUD & OTA Model Swap)"]
    Alerts["alertsSettings/ (Incidents & Thresholds)"]
  end

  subgraph Shared["Shared Layer (src/shared/)"]
    Hooks["Custom Hooks: useTimeSeriesStream, useSlidingWindowAnalysis"]
    UI["UI Primitives: AsyncStateBoundary, Panel, StatCard, Badge"]
    API["EdgeApiService (IEdgeApiService) + Mock Signal Generator"]
  end

  Layout --> Auth & Dash & Tele & Nodes & Alerts
  Tele --> Hooks
  Dash & Tele & Nodes & Alerts --> UI
  Auth & Dash & Tele & Nodes & Alerts --> Store
  DI --> API
  Store --> API
```

| Layer / Module | Directory | Responsibility | Strict Boundary Rule |
| :--- | :--- | :--- | :--- |
| **App Shell** | `src/app/` | Store setup, Context DI provider, top-level navigation, CSS design tokens. | Orchestrates features via public `index.ts` barrels only. |
| **Auth Feature** | `src/features/auth/` | Institutional role login gate, researcher profile editing, logout simulation. | Exposes `AuthGateContainer`, `ProfilePanelContainer`, `authReducer`. |
| **Dashboard Feature** | `src/features/dashboard/` | 24h circadian fatigue trend, Edge Model Pareto benchmarks, fleet KPI summary. | Combines `dashboard` slice with selectors from `edgeNodes` & `alertsSettings`. |
| **Telemetry Feature** | `src/features/telemetry/` | Real-time 1 Hz simulated edge time-series charts (`EAR`, `PERCLOS`, `EEG/HRV`, `Pitch/Latency`). | Delegates signal math to `useSlidingWindowAnalysis` and streaming to `useTimeSeriesStream`. |
| **Edge Nodes Feature** | `src/features/edgeNodes/` | Edge hardware provisioning, baseline calibration, OTA quantized model swapping (`TinyTCN-INT8`, `MiniRocket-MCU`, etc.). | Emits OTA notifications to `alertsSettings` on model change. |
| **Alerts & Settings** | `src/features/alertsSettings/` | Filterable drowsiness incident feed, hyperparameter cutoffs (`drowsinessThreshold`, `earThreshold`, `windowSizeSec`), REST Chaos toggles. | Zero direct coupling to chart rendering; communicates via Redux store. |
| **Shared Layer** | `src/shared/` | Domain types, `IEdgeApiService`, custom hooks, stateless UI primitives (`AsyncStateBoundary`). | Never imports from `src/features/` or `src/app/`. |

---

## 3. Asynchronous Data Flow & Cross-Feature Communication

```mermaid
sequenceDiagram
  actor User
  participant EdgeContainer as EdgeNodesContainer
  participant Store as Redux Toolkit Store
  participant API as EdgeApiService (DI)
  participant TeleContainer as TelemetryContainer
  participant AlertsSlice as alertsSettingsSlice

  User->>EdgeContainer: Select "BiLSTM-Pruned" on EDGE-JETSON-01
  EdgeContainer->>Store: dispatch(deployNodeModelAsync)
  Store->>API: extra.api.deployModelToNode()
  Note over Store: status/busyNodeId tracks pending state
  API-->>Store: Updated EdgeNode (latency 16.5ms)
  Store-->>EdgeContainer: Re-render node card
  EdgeContainer->>Store: dispatch(pushRealtimeAlert OTA info)
  Store-->>AlertsSlice: Unread badge increments
  User->>TeleContainer: Click "Live Time-Series"
  TeleContainer->>Store: dispatch(fetchTelemetryAsync)
  API-->>Store: 40s window samples
  TeleContainer->>TeleContainer: useTimeSeriesStream (1Hz) + useSlidingWindowAnalysis
  Note over TeleContainer: If P(drowsy) >= settings.drowsinessThreshold -> dispatch(pushRealtimeAlert)
```
