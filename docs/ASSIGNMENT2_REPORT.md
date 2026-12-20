# Performance Profiling and Optimization of a Data-Intensive Frontend Application

**Course:** Advanced Frontend  
**Assignment:** Assignment 2  
**Application:** EdgeDrowse (React 18, TypeScript, Redux Toolkit, Vite, react-window)  
**Git Versions:** `v1-initial` (branch `initial`) vs. `v2-optimized` (branches `optimized` / `master`)  
**Date:** December 20, 2026

## 1. Purpose and Setup

Building on the modular **EdgeDrowse** application from Assignment 1, this assignment analyzes and optimizes rendering and loading performance in a data-intensive interface. A new **Inference Logs** module (`src/features/inferenceLogs/`) displays, searches, filters, sorts, flags, and charts **3,000 deterministic edge inference records** modeled on real drowsiness benchmarks (**NTHU-DDD**, **DROZY**, **UTA-RLDD**): `EAR`, `PERCLOS`, head pitch, `HRV RMSSD`, `EEG Theta/Alpha`, drowsiness score, and model inference latency.

Both versions were measured identically against production Vite preview builds in Google Chrome (`1440×900`, `2× DPR`) using **Lighthouse 12.8.2 (Desktop)**, **Chrome DevTools Protocol** (JS heap, network transfer, scroll FPS, Long Tasks), the **React 18 Profiler API** (`react-dom/profiling`), and **rollup-plugin-visualizer**.

## 2. Initial Performance Analysis (Task 1 — `v1-initial`)

The unoptimized baseline achieved a **Lighthouse Performance Score of 69 / 100** with **1,141.2 ms TBT**, **2,877.9 ms main-thread work**, and **94,311 B unused JavaScript**. Key bottlenecks identified during profiling:

- **Unvirtualized 3,000-row table (`InferenceLogsPresenter.tsx`):** Mounting every `<tr>` inflated the DOM to **96,487 nodes** and **61.20 MB JS heap**, reducing scroll smoothness to **33.5 FPS**.
- **Inline calculations without memoization:** Filtering, sorting, P95 latency, chart aggregation, and `new Date().toLocaleString()` ran on every render (**833.0 ms** mount, **502.0 ms** search).
- **Missing `React.memo` and `useCallback`:** Clicking **Flag** on one row re-rendered all **3,000 rows** (**215.7 ms**, 1 Long Task).
- **Monolithic bundle (`App.tsx`, `store.ts`):** Static barrel imports pulled `recharts` into a single **676.2 KiB** raw (**192.2 KiB** gzip) JS chunk.

![Figure 1. Baseline Lighthouse Desktop Report (Score 69, TBT 1,140 ms)](screenshots/before/02-lighthouse-overview.png)

![Figure 2. Baseline React Profiler and CDP Breakdown](screenshots/before/05-profiler-breakdown.png)

## 3. Rendering Optimizations (Task 2)

- **`React.memo` with custom comparator:** Extracted `InferenceLogRow` comparing record reference identity, callback stability, and row coordinates. Because Redux Toolkit uses Immer, toggling one record mutates only that single reference. Also memoized `StatCard`, `Badge`, `Panel`, and sibling presenters/cards.
- **`useMemo` and timestamp cache:** Memoized `filteredRecords`, `sortedRecords`, KPI/P95 stats, `listData`, and conditional chart aggregation. Cached formatted timestamps in a `Map<string, string>` (`formatLogTimestamp`).
- **`useCallback` and `useDeferredValue`:** Stabilized all dispatch and navigation handlers across `App.tsx` and all 6 route containers; deferred search filtering for responsive typing.
- **List virtualization (`react-window`):** Replaced the HTML `<table>` with a CSS Grid header and `FixedSizeList` (`height=580`, `itemSize=58`, `overscanCount=5`), mounting only **15 rows** in the DOM. Verified by Vitest (`7/7` tests passing).

## 4. Loading Optimization and Code Splitting (Task 3)

- **Direct slice imports and route-level lazy loading:** Replaced barrel imports in `store.ts` and `App.tsx` with direct `model/*Slice` imports, and converted all 6 routes to `React.lazy` + `<Suspense>`.
- **Component-level lazy chart:** Extracted the Recharts `BarChart` into `InferenceAnalyticsChart.tsx`, loaded on demand when clicking **"Show chart (Lazy)"**. This removes `recharts-vendor` (**420.3 KiB** raw) from initial load.
- **Vite `manualChunks`:** Split vendors into `recharts-vendor`, `react-vendor`, `redux-vendor`, `virtual-vendor`, and `icons-vendor`, emitting **15 clean chunks** with no `>500 kB` warnings.

![Figure 3. Bundle Treemap Before (Single 676.2 KiB Chunk)](screenshots/before/04-bundle-treemap.png)

![Figure 4. Bundle Treemap After (15 Split Chunks)](screenshots/after/04-bundle-treemap.png)

## 5. Experimental Evaluation (Task 4)

| Metric | Before (`v1-initial`) | After (`v2-optimized`) | Change |
| :--- | ---: | ---: | ---: |
| Lighthouse Performance Score | 69 / 100 | 99 / 100 | +43.5% |
| Total Blocking Time (TBT) | 1,141.2 ms | 0.0 ms | -100.0% |
| Speed Index | 1,499.8 ms | 660.2 ms | -56.0% |
| Main-Thread Work | 2,877.9 ms | 197.2 ms | -93.1% |
| Unused JavaScript | 94,311 B | 0 B | -100.0% |
| Total DOM Nodes | 96,487 | 662 | -99.3% |
| Mounted Table Rows | 3,000 | 15 | -99.5% |
| JS Heap Used (CDP) | 61.20 MB | 5.79 MB | -90.5% |
| Initial JS Loaded (raw / gzip) | 676.2 / 192.2 KiB | 234.9 / 76.7 KiB | -65.3% / -60.1% |
| Initial Mount (React Profiler) | 833.0 ms | 20.6 ms | -97.5% |
| Search "Jetson" / Row Renders | 502.0 ms / 6,052 | 16.0 ms / 30 | -96.8% / -99.5% |
| Flag Toggle (1 row) / Renders | 215.7 ms / 3,000 | 2.1 ms / 1 | -99.0% / -100.0% |
| Scroll Smoothness | 33.5 FPS | 118.7 FPS | +254.3% |

- **Greatest impact — List virtualization (`react-window`):** Cut DOM nodes by **99.3%**, JS heap by **90.5%**, TBT by **100%**, and raised scroll FPS from **33.5** to **118.7** (**+254.3%**).
- **Code splitting (`React.lazy` + `manualChunks`):** Cut initial JS by **65.3% raw / 60.1% gzip** and eliminated all **94,311 B** of unused JS.
- **`React.memo` + `useCallback` + Immer:** Reduced single-row Flag toggle work from **3,000 rows (215.7 ms)** to **1 row (2.1 ms)**.
- **`useMemo` + `useDeferredValue`:** Cut 6-character search commit time from **502.0 ms** to **16.0 ms** (**-96.8%**) with **0 Long Tasks**.

FCP (**633.8 → 623.2 ms**) and LCP (**633.8 → 947.0 ms**) remained bounded by the intentional **450 ms** simulated API latency in `EdgeApiService`. Total combined JS across all chunks rose slightly (+17.9 KiB) due to `react-window` and chunk runtime overhead, while initial downloaded JS dropped by **65.3%**.

![Figure 5. Optimized Lighthouse Desktop Report (Score 99, TBT 0 ms)](screenshots/after/02-lighthouse-overview.png)

![Figure 6. Optimized React Profiler and CDP Breakdown](screenshots/after/05-profiler-breakdown.png)

![Figure 7. Before vs. After Visual Comparison Summary](screenshots/comparison-summary.png)

## 6. Trade-Offs

- **Code complexity:** Custom memo comparators, `useCallback` dependencies, and direct slice imports require stricter maintenance discipline than inline handlers and barrel exports.
- **Memory vs. DOM:** Memoized arrays and the timestamp cache add < 1 MB in JS memory — negligible compared to the **55.4 MB** saved by removing 95,825 DOM nodes.
- **Virtualization limits:** `FixedSizeList` requires fixed **58 px** row heights, and native `Ctrl+F` cannot find unmounted off-screen rows, making the built-in search bar essential.
- **HTTP requests vs. caching:** Initial JS requests rose from 1 to 7 small chunks, offset by HTTP/2 multiplexing and better long-term vendor caching.

## 7. Conclusion

Profiling-driven optimization raised **EdgeDrowse**'s Lighthouse Performance Score from **69 to 99**, eliminated TBT (**0 ms**) and Long Tasks, cut DOM nodes by **99.3%**, JS heap by **90.5%**, initial JS by **65.3%**, and single-row update time by **99.0%** (1 row in **2.1 ms**), while maintaining **118.7 FPS** scrolling and passing all **7/7** automated tests.
