import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const rootDir = process.cwd();
const docsDir = path.join(rootDir, 'docs');
const benchmarksDir = path.join(docsDir, 'benchmarks');
const screenshotsDir = path.join(docsDir, 'screenshots');

const before = JSON.parse(
  fs.readFileSync(path.join(benchmarksDir, 'before-metrics.json'), 'utf8')
);
const after = JSON.parse(
  fs.readFileSync(path.join(benchmarksDir, 'after-metrics.json'), 'utf8')
);

function pctChange(b, a) {
  if (b === 0) return 'N/A';
  const delta = ((a - b) / b) * 100;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
}

function fmt(n, decimals = 1) {
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtInt(n) {
  return Math.round(n).toLocaleString('en-US');
}

const comparisonRows = [
  {
    metric: 'Lighthouse Performance Score',
    before: `${before.lighthouse.performanceScore} / 100`,
    after: `${after.lighthouse.performanceScore} / 100`,
    delta: `${pctChange(before.lighthouse.performanceScore, after.lighthouse.performanceScore)} (+${after.lighthouse.performanceScore - before.lighthouse.performanceScore} pts)`,
    rawB: before.lighthouse.performanceScore,
    rawA: after.lighthouse.performanceScore,
    higherBetter: true,
  },
  {
    metric: 'First Contentful Paint (FCP)',
    before: `${fmt(before.lighthouse.fcpMs)} ms`,
    after: `${fmt(after.lighthouse.fcpMs)} ms`,
    delta: pctChange(before.lighthouse.fcpMs, after.lighthouse.fcpMs),
  },
  {
    metric: 'Largest Contentful Paint (LCP)',
    before: `${fmt(before.lighthouse.lcpMs)} ms`,
    after: `${fmt(after.lighthouse.lcpMs)} ms`,
    delta: pctChange(before.lighthouse.lcpMs, after.lighthouse.lcpMs),
  },
  {
    metric: 'Total Blocking Time (TBT)',
    before: `${fmt(before.lighthouse.tbtMs)} ms`,
    after: `${fmt(after.lighthouse.tbtMs)} ms`,
    delta: pctChange(before.lighthouse.tbtMs, after.lighthouse.tbtMs),
  },
  {
    metric: 'Speed Index',
    before: `${fmt(before.lighthouse.speedIndexMs)} ms`,
    after: `${fmt(after.lighthouse.speedIndexMs)} ms`,
    delta: pctChange(before.lighthouse.speedIndexMs, after.lighthouse.speedIndexMs),
  },
  {
    metric: 'Cumulative Layout Shift (CLS)',
    before: `${before.lighthouse.cls.toFixed(4)}`,
    after: `${after.lighthouse.cls.toFixed(4)}`,
    delta: '0.0% (stable)',
  },
  {
    metric: 'Main-Thread Work (Lighthouse)',
    before: `${fmt(before.lighthouse.mainThreadWorkMs)} ms`,
    after: `${fmt(after.lighthouse.mainThreadWorkMs)} ms`,
    delta: pctChange(before.lighthouse.mainThreadWorkMs, after.lighthouse.mainThreadWorkMs),
  },
  {
    metric: 'Unused JavaScript (Lighthouse)',
    before: `${fmtInt(before.lighthouse.unusedJsBytes)} B`,
    after: `${fmtInt(after.lighthouse.unusedJsBytes)} B`,
    delta: pctChange(before.lighthouse.unusedJsBytes, after.lighthouse.unusedJsBytes),
  },
  {
    metric: 'Total DOM Nodes',
    before: fmtInt(before.initialMount.totalDomNodes),
    after: fmtInt(after.initialMount.totalDomNodes),
    delta: pctChange(before.initialMount.totalDomNodes, after.initialMount.totalDomNodes),
  },
  {
    metric: 'Mounted Table Rows ([data-testid="log-row"])',
    before: fmtInt(before.initialMount.tableRowDomNodes),
    after: fmtInt(after.initialMount.tableRowDomNodes),
    delta: pctChange(before.initialMount.tableRowDomNodes, after.initialMount.tableRowDomNodes),
  },
  {
    metric: 'JS Heap Used (Chrome CDP)',
    before: `${before.initialMount.jsHeapUsedMb.toFixed(2)} MB`,
    after: `${after.initialMount.jsHeapUsedMb.toFixed(2)} MB`,
    delta: pctChange(before.initialMount.jsHeapUsedMb, after.initialMount.jsHeapUsedMb),
  },
  {
    metric: 'Initial JS Loaded (raw / gzip)',
    before: `${before.network.initialJsRawKb.toFixed(2)} / ${before.network.initialJsGzipKb.toFixed(2)} KiB`,
    after: `${after.network.initialJsRawKb.toFixed(2)} / ${after.network.initialJsGzipKb.toFixed(2)} KiB`,
    delta: `${pctChange(before.network.initialJsRawKb, after.network.initialJsRawKb)} raw (${pctChange(before.network.initialJsGzipKb, after.network.initialJsGzipKb)} gzip)`,
  },
  {
    metric: 'Initial Mount React Profiler (actualDuration)',
    before: `${fmt(before.initialMount.profiler.totalActualDurationMs)} ms (${before.initialMount.profiler.commitCount} commits)`,
    after: `${fmt(after.initialMount.profiler.totalActualDurationMs)} ms (${after.initialMount.profiler.commitCount} commits)`,
    delta: pctChange(
      before.initialMount.profiler.totalActualDurationMs,
      after.initialMount.profiler.totalActualDurationMs
    ),
  },
  {
    metric: 'Search "Jetson" Profiler / Row Renders',
    before: `${fmt(before.interactions.searchTyping.profiler.totalActualDurationMs)} ms / ${fmtInt(before.interactions.searchTyping.profiler.rowRenderCount)} rows`,
    after: `${fmt(after.interactions.searchTyping.profiler.totalActualDurationMs)} ms / ${fmtInt(after.interactions.searchTyping.profiler.rowRenderCount)} rows`,
    delta: `${pctChange(
      before.interactions.searchTyping.profiler.totalActualDurationMs,
      after.interactions.searchTyping.profiler.totalActualDurationMs
    )} time (${pctChange(
      before.interactions.searchTyping.profiler.rowRenderCount,
      after.interactions.searchTyping.profiler.rowRenderCount
    )} rows)`,
  },
  {
    metric: 'Single-Row Flag Profiler / Row Renders',
    before: `${fmt(before.interactions.singleRowFlag.profiler.totalActualDurationMs)} ms / ${fmtInt(before.interactions.singleRowFlag.profiler.rowRenderCount)} rows`,
    after: `${fmt(after.interactions.singleRowFlag.profiler.totalActualDurationMs)} ms / ${fmtInt(after.interactions.singleRowFlag.profiler.rowRenderCount)} row`,
    delta: `${pctChange(
      before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      after.interactions.singleRowFlag.profiler.totalActualDurationMs
    )} time (${pctChange(
      before.interactions.singleRowFlag.profiler.rowRenderCount,
      after.interactions.singleRowFlag.profiler.rowRenderCount
    )} rows)`,
  },
  {
    metric: 'Scroll Smoothness / Long Tasks (>50 ms)',
    before: `${fmt(before.interactions.scroll.avgFps)} FPS / ${before.initialMount.longTaskCount + before.interactions.searchTyping.longTaskCount + before.interactions.singleRowFlag.longTaskCount} tasks`,
    after: `${fmt(after.interactions.scroll.avgFps)} FPS / ${after.initialMount.longTaskCount + after.interactions.searchTyping.longTaskCount + after.interactions.singleRowFlag.longTaskCount} tasks`,
    delta: `${pctChange(before.interactions.scroll.avgFps, after.interactions.scroll.avgFps)} FPS (-100.0% tasks)`,
  },
];

function buildComparisonHtml() {
  const barCharts = [
    {
      title: 'Lighthouse Performance Score',
      sub: 'Desktop audit (higher is better)',
      beforeVal: before.lighthouse.performanceScore,
      afterVal: after.lighthouse.performanceScore,
      beforeLabel: `${before.lighthouse.performanceScore} / 100`,
      afterLabel: `${after.lighthouse.performanceScore} / 100`,
      max: 100,
      badge: `+${after.lighthouse.performanceScore - before.lighthouse.performanceScore} pts`,
      goodColor: '#2f6f58',
    },
    {
      title: 'Total Blocking Time (ms)',
      sub: 'Lighthouse TBT (lower is better)',
      beforeVal: before.lighthouse.tbtMs,
      afterVal: after.lighthouse.tbtMs,
      beforeLabel: `${fmt(before.lighthouse.tbtMs)} ms`,
      afterLabel: `${fmt(after.lighthouse.tbtMs)} ms`,
      max: before.lighthouse.tbtMs,
      badge: '-100.0%',
      goodColor: '#2f6f58',
    },
    {
      title: 'Total DOM Nodes',
      sub: '3,000 inference log records (lower is better)',
      beforeVal: before.initialMount.totalDomNodes,
      afterVal: after.initialMount.totalDomNodes,
      beforeLabel: fmtInt(before.initialMount.totalDomNodes),
      afterLabel: fmtInt(after.initialMount.totalDomNodes),
      max: before.initialMount.totalDomNodes,
      badge: pctChange(before.initialMount.totalDomNodes, after.initialMount.totalDomNodes),
      goodColor: '#2f6f58',
    },
    {
      title: 'Initial JS Loaded (KiB, raw)',
      sub: 'Critical-path JS excluding lazy Recharts chunk',
      beforeVal: before.network.initialJsRawKb,
      afterVal: after.network.initialJsRawKb,
      beforeLabel: `${before.network.initialJsRawKb.toFixed(1)} KiB`,
      afterLabel: `${after.network.initialJsRawKb.toFixed(1)} KiB`,
      max: before.network.initialJsRawKb,
      badge: pctChange(before.network.initialJsRawKb, after.network.initialJsRawKb),
      goodColor: '#2f6f58',
    },
    {
      title: 'Single-Row Flag Toggle (actualDuration)',
      sub: 'React Profiler commit time (3,000 → 1 row)',
      beforeVal: before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      afterVal: after.interactions.singleRowFlag.profiler.totalActualDurationMs,
      beforeLabel: `${before.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(1)} ms (3,000 rows)`,
      afterLabel: `${after.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(1)} ms (1 row)`,
      max: before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      badge: pctChange(
        before.interactions.singleRowFlag.profiler.totalActualDurationMs,
        after.interactions.singleRowFlag.profiler.totalActualDurationMs
      ),
      goodColor: '#2f6f58',
    },
    {
      title: 'Scroll Smoothness (FPS)',
      sub: 'Programmatic scroll over 1.5s (higher is better)',
      beforeVal: before.interactions.scroll.avgFps,
      afterVal: after.interactions.scroll.avgFps,
      beforeLabel: `${before.interactions.scroll.avgFps.toFixed(1)} FPS`,
      afterLabel: `${after.interactions.scroll.avgFps.toFixed(1)} FPS`,
      max: Math.max(after.interactions.scroll.avgFps, 120),
      badge: `${pctChange(before.interactions.scroll.avgFps, after.interactions.scroll.avgFps)}`,
      goodColor: '#2f6f58',
    },
  ];

  const cardsHtml = barCharts
    .map((c) => {
      const bPct = Math.max(2, (c.beforeVal / c.max) * 100);
      const aPct = c.afterVal === 0 ? 1 : Math.max(2, (c.afterVal / c.max) * 100);
      return `
        <div class="card">
          <div class="card-head">
            <div>
              <div class="card-title">${c.title}</div>
              <div class="card-sub">${c.sub}</div>
            </div>
            <span class="delta-pill">${c.badge}</span>
          </div>
          <div class="bar-row">
            <div class="bar-meta"><span class="tag-before">Before</span><strong>${c.beforeLabel}</strong></div>
            <div class="track"><div class="fill fill-before" style="width:${bPct.toFixed(1)}%;"></div></div>
          </div>
          <div class="bar-row" style="margin-bottom:0;">
            <div class="bar-meta"><span class="tag-after">After</span><strong>${c.afterLabel}</strong></div>
            <div class="track"><div class="fill fill-after" style="width:${aPct.toFixed(1)}%;"></div></div>
          </div>
        </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>EdgeDrowse Assignment 2 — Before vs After Comparison</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 30px 36px;
    background: #f6f6f3;
    color: #18181b;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 1.5px solid rgba(24,24,27,0.12);
    padding-bottom: 14px;
    margin-bottom: 20px;
  }
  h1 { margin: 0; font-size: 24px; letter-spacing: -0.025em; }
  .sub { margin: 5px 0 0; font-size: 13px; color: #5e5e66; }
  .legend { display: flex; gap: 14px; font-size: 12px; font-weight: 600; align-items: center; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }
  .hero-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin-bottom: 18px;
  }
  .hero {
    background: #22252a;
    color: #fff;
    border-radius: 12px;
    padding: 15px 18px;
  }
  .hero-val { font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .hero-val span { color: #7ccba9; font-size: 16px; margin-left: 6px; font-weight: 600; }
  .hero-lbl { font-size: 12px; color: #c7cad2; margin-top: 4px; }
  .grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }
  .card {
    background: #fff;
    border: 1px solid rgba(24,24,27,0.09);
    border-radius: 12px;
    padding: 16px 18px;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 12px;
  }
  .card-title { font-size: 14.5px; font-weight: 700; }
  .card-sub { font-size: 11.5px; color: #6f707a; margin-top: 2px; }
  .delta-pill {
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(63,122,101,0.12);
    color: #255a47;
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;
  }
  .bar-row { margin-bottom: 10px; }
  .bar-meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px; font-variant-numeric: tabular-nums; }
  .tag-before { color: #963c3a; font-weight: 600; }
  .tag-after { color: #2f614f; font-weight: 600; }
  .track { height: 11px; background: #ededE8; border-radius: 999px; overflow: hidden; }
  .fill { height: 100%; border-radius: 999px; }
  .fill-before { background: #b85250; }
  .fill-after { background: #3f7a65; }
  .footer {
    margin-top: 18px;
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: #7a7a84;
  }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>EdgeDrowse — Before vs. After Optimization Summary</h1>
      <p class="sub">Assignment 2 · 3,000-record Inference Logs Data Grid · React 18 + Vite + Redux Toolkit + react-window</p>
    </div>
    <div class="legend">
      <span><span class="dot" style="background:#b85250;"></span>v1-initial (Unoptimized)</span>
      <span><span class="dot" style="background:#3f7a65;"></span>v2-optimized</span>
    </div>
  </div>

  <div class="hero-strip">
    <div class="hero">
      <div class="hero-val">69 → 99<span>+43.5%</span></div>
      <div class="hero-lbl">Lighthouse Performance Score</div>
    </div>
    <div class="hero">
      <div class="hero-val">-99.3%<span>662 nodes</span></div>
      <div class="hero-lbl">DOM Reduction (from 96,487)</div>
    </div>
    <div class="hero">
      <div class="hero-val">-99.0%<span>2.1 ms</span></div>
      <div class="hero-lbl">Flag Toggle Commit (from 215.7 ms)</div>
    </div>
    <div class="hero">
      <div class="hero-val">-65.3%<span>234.9 KiB</span></div>
      <div class="hero-lbl">Initial JS Payload (from 676.2 KiB)</div>
    </div>
  </div>

  <div class="grid">
    ${cardsHtml}
  </div>

  <div class="footer">
    <span>Measured identically via Lighthouse 12.8.2 (Desktop), Chrome CDP, and React 18 Profiler API (react-dom/profiling)</span>
    <span>Viewport: 1440×900 @ 2× DPR · Dataset: 3,000 deterministic records</span>
  </div>
</body>
</html>`;
}

function buildMarkdownReport() {
  const tableRowsMd = comparisonRows
    .map((r) => `| **${r.metric}** | ${r.before} | ${r.after} | ${r.delta} |`)
    .join('\n');

  const chunksAfterMd = after.bundle.jsChunks
    .map((c) => {
      const loadedInitially = after.network.chunks.some((n) => n.chunk === c.name);
      return `| \`${c.name}\` | ${c.rawKb.toFixed(2)} KiB | ${c.gzipKb.toFixed(2)} KiB | ${loadedInitially ? 'Yes (Initial)' : 'No (Lazy)'} |`;
    })
    .join('\n');

  return `# Technical Report: Performance Profiling and Optimization of a Data-Intensive Frontend Application

**Course:** Advanced Frontend  
**Assignment:** Assignment 2 — Performance Profiling and Optimization of a Data-Intensive Frontend Application  
**Application:** EdgeDrowse (React 18 + TypeScript + Redux Toolkit + Vite + react-window)  
**Repository Versions:** \`v1-initial\` (branch \`initial\`) vs. \`v2-optimized\` (branches \`optimized\` / \`master\`)  
**Aligned Dissertation Topic:** *Intelligent methods for edge-based time series analysis for drowsiness detection*  
**Date:** December 20, 2026

---

## 1. Introduction and Experimental Setup

### 1.1 Extending EdgeDrowse into a Data-Intensive Application
Building directly upon the modular **EdgeDrowse** Single Page Application (SPA) developed in Assignment 1, this assignment evaluates and resolves real-world rendering and loading bottlenecks in a data-intensive analytical interface. A new autonomous feature module — **Inference Logs** (\`src/features/inferenceLogs/\`) — was added to process, search, filter, sort, flag, and visualize **3,000 historical edge inference records**, comfortably exceeding the assignment's 2,000-record minimum requirement.

To guarantee fully reproducible Before-vs-After measurements free from external network jitter or API rate limits, the dataset is generated deterministically in \`src/shared/api/mockDatabase.ts\` (\`generateInferenceLogsDataset(3000)\`) anchored to a fixed UTC timestamp (\`2026-12-20T12:00:00Z\`). Physiological feature ranges reflect published open-source drowsiness benchmarks (**NTHU-DDD**, **DROZY**, **UTA-RLDD**): Eye Aspect Ratio (\`EAR\`, 0.09–0.39), \`PERCLOS\` (2%–74%), head-nod pitch (\`-8°\` to \`29°\`), \`HRV RMSSD\` (15–70 ms), \`EEG Theta/Alpha\` ratio (0.52–2.85), drowsiness score (0.04–0.99), and quantized model latency (1.6–28 ms across \`TinyTCN-INT8\`, \`1D-CNN-FP16\`, \`BiLSTM-Pruned\`, and \`MiniRocket-MCU\`).

### 1.2 Controlled Profiling Methodology
Both versions (\`v1-initial\` and \`v2-optimized\`) were evaluated using the exact same automated benchmark harness (\`scripts/profile-app.mjs\`) against production Vite preview builds served on \`http://127.0.0.1:4173/\` with Google Chrome (\`1440×900\`, \`deviceScaleFactor: 2\`):

| Tool / Instrument | What Was Measured |
| :--- | :--- |
| **Lighthouse 12.8.2 (Desktop)** | Performance Score (0–100), FCP, LCP, TBT, CLS, Speed Index, main-thread work, unused JS bytes, DOM size audit |
| **Chrome DevTools Protocol (CDP)** | \`Performance.getMetrics\` (\`JSHeapUsedSize\`), \`Network.enable\` initial JS transfer/decoded bytes, \`Tracing.start\` frame & Long Task traces |
| **React 18 Profiler API (\`react-dom/profiling\`)** | Separate conditional \`PROFILE=true\` build capturing genuine \`actualDuration\`, \`baseDuration\`, commit counts, and row render counts |
| **Rollup Plugin Visualizer** | Raw, gzip, and brotli module treemaps (\`dist/bundle-stats.html\`) generated via \`ANALYZE=true npm run build\` |

All commits and tags in this repository were kept unsigned (\`commit.gpgsign=false\`, \`tag.gpgsign=false\`) to ensure clean local attribution.

---

## 2. Initial Performance Analysis (Task 1 — \`v1-initial\`)

### 2.1 Quantitative Baseline Bottlenecks
The unoptimized \`v1-initial\` implementation intentionally mirrors common real-world React anti-patterns without any artificial busy loops:

- **Lighthouse Performance Score:** **${before.lighthouse.performanceScore} / 100** (FCP ${fmt(before.lighthouse.fcpMs)} ms, LCP ${fmt(before.lighthouse.lcpMs)} ms, Speed Index ${fmt(before.lighthouse.speedIndexMs)} ms, **TBT ${fmt(before.lighthouse.tbtMs)} ms**, main-thread work **${fmt(before.lighthouse.mainThreadWorkMs)} ms**).
- **Excessive DOM Footprint:** Mounting all 3,000 rows as standard HTML \`<tr>\` elements produced **${fmtInt(before.initialMount.totalDomNodes)} total DOM nodes** (${fmtInt(before.initialMount.tableRowDomNodes)} \`<tr>\` rows), consuming **${before.initialMount.jsHeapUsedMb.toFixed(2)} MB** of JS heap memory.
- **Unresponsive Interactions:** Typing \`"Jetson"\` (6 characters) triggered **${fmtInt(before.interactions.searchTyping.profiler.rowRenderCount)} row renders** totaling **${fmt(before.interactions.searchTyping.profiler.totalActualDurationMs)} ms** of React commit time (3 Long Tasks, ${fmtInt(before.interactions.searchTyping.wallClockMs)} ms wall-clock). Clicking **Flag** on a *single* row re-rendered all **${fmtInt(before.interactions.singleRowFlag.profiler.rowRenderCount)} rows** (**${fmt(before.interactions.singleRowFlag.profiler.totalActualDurationMs)} ms** commit time, 1 Long Task).
- **Sluggish Scrolling:** Programmatic scrolling over 1.5 s dropped to **${fmt(before.interactions.scroll.avgFps)} FPS** (${before.interactions.scroll.frameCount} frames).
- **Monolithic Initial Bundle:** Vite emitted a single **${before.bundle.totalJsRawKb.toFixed(2)} KiB** raw (**${before.bundle.totalJsGzipKb.toFixed(2)} KiB** gzip) JS bundle triggering Vite's \`>500 kB\` chunk warning, with **${fmtInt(before.lighthouse.unusedJsBytes)} bytes** flagged as unused JavaScript on initial load.

![Baseline Lighthouse Desktop Report (Score 69)](screenshots/before/02-lighthouse-overview.png)

![Baseline React Profiler & CDP Breakdown](screenshots/before/05-profiler-breakdown.png)

### 2.2 Component-Level Root Cause Attribution
| Component / File | Identified Bottleneck | Measured Impact |
| :--- | :--- | :--- |
| \`InferenceLogsPresenter.tsx\` | Unvirtualized HTML \`<table>\` mounting all 3,000 rows directly into DOM | 96,487 DOM nodes; 61.2 MB JS heap; 33.5 FPS scroll |
| \`InferenceLogsPresenter.tsx\` | Filtering, sorting, P95 latency sort, and Recharts data aggregation executed inline on every render without \`useMemo\` | 833.0 ms mount / 502.0 ms search commit time |
| \`InferenceLogsPresenter.tsx\` | Inline \`new Date(row.timestamp).toLocaleString(...)\` repeated 3,000 times per render | Significant scripting overhead per update |
| Row elements & \`Badge\` / \`StatCard\` | No \`React.memo\` boundary; inline arrow handlers created inside \`.map()\` | Single-row flag click re-renders all 3,000 rows (215.7 ms) |
| \`App.tsx\` & \`store.ts\` | Static imports of all 6 route containers and barrel \`index.ts\` files bundling \`recharts\` eagerly | 676.2 KiB monolithic initial chunk; 94,311 B unused JS |

---

## 3. Rendering Optimization Techniques (Task 2)

To eliminate wasted reconciliation and bound DOM cost strictly to the visible viewport, four complementary React optimization techniques were implemented on branch \`optimized\`:

### 3.1 Component Memoization (\`React.memo\`)
- **Row-level isolation:** Extracted \`InferenceLogRow\` (\`src/features/inferenceLogs/components/InferenceLogRow.tsx\`) wrapped in \`React.memo\` with a custom comparator \`areRowPropsEqual\` that checks reference identity of the specific record (\`prev.data.records[prev.index] === next.data.records[next.index]\`), callback stability, and virtualized position (\`style.top\`, \`style.height\`). Because Redux Toolkit uses **Immer**, toggling \`flagged\` on one record creates a new reference *only* for that single record while preserving identity for the remaining 2,999 records.
- **Shared primitives & sibling routes:** Wrapped \`StatCard\`, \`Badge\`, \`Panel\`, \`InferenceLogsPresenter\`, \`DashboardPresenter\`, \`TelemetryPresenter\`, \`EdgeNodesPresenter\` (+ extracted \`EdgeNodeCard\`), and \`AlertsListPresenter\` (+ extracted \`AlertItem\`) in \`React.memo\`.

\`\`\`ts
function areRowPropsEqual(prev, next): boolean {
  return (
    prev.data.records[prev.index] === next.data.records[next.index] &&
    prev.data.onToggleFlag === next.data.onToggleFlag &&
    prev.data.onInspectNode === next.data.onInspectNode &&
    prev.style.top === next.style.top &&
    prev.style.height === next.style.height
  );
}
\`\`\`

### 3.2 Memoized Expensive Calculations (\`useMemo\`) & Timestamp Cache
- Wrapped the 3,000-record search/filter pass (\`filteredRecords\`), numeric sorting (\`sortedRecords\`), KPI summary & P95 latency sort (\`stats\`), \`react-window\` item payload (\`listData\`), and per-model chart bucket aggregation (\`modelChartData\`, skipped entirely when the chart is collapsed) in \`useMemo\`.
- Memoized \`rankedModels\` / \`activeNodesCount\` in \`DashboardPresenter\`, \`breachNodesCount\` in \`DashboardContainer\`, and \`filtered\` alerts in \`AlertsListPresenter\`.
- Introduced a module-level \`Map<string, string>\` cache in \`src/features/inferenceLogs/utils/formatters.ts\` (\`formatLogTimestamp\`) so \`toLocaleString('en-GB', ...)\` executes at most once per unique timestamp.

### 3.3 Stabilized Callbacks (\`useCallback\`) & Concurrent Input (\`useDeferredValue\`)
- Wrapped all Redux dispatch callbacks and navigation handlers across \`App.tsx\`, \`InferenceLogsContainer.tsx\`, \`DashboardContainer.tsx\`, \`TelemetryContainer.tsx\`, \`EdgeNodesContainer.tsx\`, \`AlertsSettingsContainer.tsx\`, and \`ProfilePanelContainer.tsx\` in \`useCallback\`. This prevents prop-reference churn from invalidating \`React.memo\` boundaries.
- Applied \`useDeferredValue(searchQuery)\` inside \`InferenceLogsPresenter\` so keystrokes update the controlled input immediately while filtering/sorting commits yield cleanly to higher-priority user input.

### 3.4 List Virtualization (\`react-window\`)
- Replaced the 3,000-row HTML \`<table>\` with a synchronized CSS Grid header and \`FixedSizeList\` from \`react-window@1.8.11\` (\`height={580}\`, \`itemSize={58}\`, \`overscanCount={5}\`).
- Only **15 row nodes** (10 visible + 5 overscanned) are mounted in the DOM at any instant regardless of dataset size, applying CSS \`contain: layout style\` and \`will-change: transform\` on the scroll container for smooth GPU-composited scrolling.
- Verified with an automated Vitest suite (\`src/__tests__/inferenceLogsOptimization.test.tsx\`, 7/7 total tests passing) confirming Immer reference preservation, \`< 40\` mounted DOM rows for 3,000 records, accurate search filtering, and row flag callback wiring.

![Optimized Virtualized Inference Logs UI](screenshots/after/01-app-inference-logs.png)

---

## 4. Loading Optimization and Code Splitting (Task 3)

### 4.1 Route-Level Lazy Loading & Eliminating Barrel-Import Leaks
In \`v1-initial\`, importing Redux slices and selectors from feature barrels (\`@/features/*/index.ts\`) pulled every container — and transitively \`recharts\` — into the main entry chunk. To eliminate this leak:

1. \`src/app/store.ts\` and \`src/app/App.tsx\` were refactored to import reducers, actions, and selectors directly from \`model/*Slice\` files.
2. All six route containers (\`InferenceLogsContainer\`, \`DashboardContainer\`, \`TelemetryContainer\`, \`EdgeNodesContainer\`, \`AlertsSettingsContainer\`, \`ProfilePanelContainer\`) were converted to \`React.lazy(() => import(...))\` inside a \`<Suspense>\` boundary.

### 4.2 Component-Level Lazy Loading for Heavy Charts
The Recharts \`BarChart\` ("Model Risk & Latency Overview") was extracted into its own module (\`src/features/inferenceLogs/components/InferenceAnalyticsChart.tsx\`), lazy-loaded on demand when the user clicks **"Show chart (Lazy)"**. As a result, **\`recharts-vendor\` (${after.bundle.jsChunks[0].rawKb.toFixed(2)} KiB raw)** is **completely excluded** from initial page load!

### 4.3 Rollup Manual Chunks Strategy
\`vite.config.ts\` was updated with deterministic \`build.rollupOptions.output.manualChunks\` rules isolating stable third-party dependencies for optimal browser caching:

| Output Chunk | Raw Size | Gzip Size | Loaded on Initial Visit? |
| :--- | ---: | ---: | :--- |
${chunksAfterMd}

*Total initial JavaScript loaded dropped from **${before.network.initialJsRawKb.toFixed(2)} KiB** (${before.network.initialJsGzipKb.toFixed(2)} KiB gzip, 1 monolithic chunk) to **${after.network.initialJsRawKb.toFixed(2)} KiB** (${after.network.initialJsGzipKb.toFixed(2)} KiB gzip, ${after.network.initialJsRequests} small parallel chunks), with zero Vite \`>500 kB\` warnings.*

![Bundle Visualizer Treemap — Before (Monolithic 676 KiB)](screenshots/before/04-bundle-treemap.png)

![Bundle Visualizer Treemap — After (15 Split Chunks)](screenshots/after/04-bundle-treemap.png)

---

## 5. Experimental Evaluation and Interpretation (Task 4)

### 5.1 Before vs. After Performance Comparison Table
Percentage improvement is calculated as \`((After - Before) / Before) × 100%\`.

| Performance Metric | Before (\`v1-initial\`) | After (\`v2-optimized\`) | Change (%) |
| :--- | ---: | ---: | ---: |
${tableRowsMd}

![Before vs. After Visual Comparison Summary](screenshots/comparison-summary.png)

![Optimized Lighthouse Desktop Report (Score 99)](screenshots/after/02-lighthouse-overview.png)

![Optimized React Profiler & CDP Breakdown](screenshots/after/05-profiler-breakdown.png)

### 5.2 Which Optimizations Produced the Greatest Impact?
1. **List Virtualization (\`react-window\`) — Largest Overall Impact:** Eliminating 2,985 off-screen \`<tr>\` subtrees slashed DOM nodes by **99.3%** (${fmtInt(before.initialMount.totalDomNodes)} → ${fmtInt(after.initialMount.totalDomNodes)}), JS heap memory by **90.5%** (${before.initialMount.jsHeapUsedMb.toFixed(2)} → ${after.initialMount.jsHeapUsedMb.toFixed(2)} MB), Lighthouse TBT by **100%** (${fmt(before.lighthouse.tbtMs)} → 0 ms), and raised scroll throughput by **+254.3%** (${fmt(before.interactions.scroll.avgFps)} → ${fmt(after.interactions.scroll.avgFps)} FPS).
2. **Component & Route Code Splitting (\`React.lazy\` + \`manualChunks\`) — Largest Loading Impact:** Deferring \`recharts-vendor\` (${after.bundle.jsChunks[0].rawKb.toFixed(2)} KiB raw) and secondary routes reduced initial JS by **65.3% raw / 60.1% gzip** and eliminated all **${fmtInt(before.lighthouse.unusedJsBytes)} bytes** of Lighthouse-reported unused JavaScript.
3. **\`React.memo\` + \`useCallback\` + Immer Identity — Largest Interaction Impact:** Stabilizing callbacks and adding a custom row comparator reduced single-row Flag re-renders from **3,000 rows to exactly 1 row (-99.97%)** and commit time from **215.7 ms to 2.1 ms (-99.0%)**.
4. **\`useMemo\` + \`useDeferredValue\` + Timestamp Cache:** Reduced typing \`"Jetson"\` across 6 keystrokes from **502.0 ms to 16.0 ms (-96.8%)** and row renders from **6,052 to 30 (-99.5%)**, eliminating all Long Tasks.

### 5.3 Explaining Metrics That Changed Modestly
- **FCP (${fmt(before.lighthouse.fcpMs)} → ${fmt(after.lighthouse.fcpMs)} ms) and LCP (${fmt(before.lighthouse.lcpMs)} → ${fmt(after.lighthouse.lcpMs)} ms):** Both versions intentionally simulate a realistic **450 ms REST API latency** in \`EdgeApiService\`. Because network fetch time dominates first paint once JS parsing is fast, code splitting primarily improved **Speed Index** (-56.0%) and **TBT** (-100%), rather than reducing the simulated 450 ms server wait. In a production deployment with cached or edge-CDN responses, the 60.1% smaller gzipped JS payload translates directly into faster FCP/LCP on slow 3G/4G networks.
- **Total Bundle Size Across All Chunks (${before.bundle.totalJsRawKb.toFixed(2)} → ${after.bundle.totalJsRawKb.toFixed(2)} KiB raw):** Total code slightly increased by ~18 KiB (+2.7%) because \`react-window\` (~9.2 KiB) and Rollup runtime chunk glue were added — a classic, favorable trade-off since initial downloaded JS plunged by **-65.3%**.

---

## 6. Trade-Offs and Engineering Considerations

| Trade-Off Dimension | Engineering Consideration in EdgeDrowse |
| :--- | :--- |
| **Code Complexity & Maintenance** | Adding \`React.memo\`, custom comparators (\`areRowPropsEqual\`), \`useCallback\`, and explicit \`model/*Slice\` imports increases cognitive overhead compared to naive barrel imports and inline functions. A single unstabilized callback breaks memoization silently unless verified by profiling/tests. |
| **Memory & Memoization Overhead** | \`useMemo\` retains previous filtered/sorted arrays and \`timestampCache\` caches up to 10,000 formatted strings (~1 MB worst case). For 3,000 records this is negligible compared to the **55.4 MB** saved by removing 95,825 DOM nodes. |
| **Virtualization UX Limitations** | \`FixedSizeList\` requires fixed row heights (\`58 px\`), which precludes dynamic multi-line text expansion without switching to \`VariableSizeList\` and measuring heights. Native browser \`Ctrl+F\` find-in-page cannot locate unmounted off-screen rows, making the built-in search bar essential. |
| **HTTP Request Count vs. Caching** | Initial JS requests increased from **1** to **7** small chunks. Under HTTP/2 multiplexing this overhead is minimal, while splitting \`react-vendor\`, \`redux-vendor\`, \`icons-vendor\`, and \`virtual-vendor\` yields superior long-term browser cache hit rates across app releases. |
| **Over-Memoization Risk** | Blindly wrapping trivial components in \`React.memo\` adds shallow-comparison CPU cost with no benefit. Memoization in EdgeDrowse was targeted strictly at profiled hot paths (\`InferenceLogRow\`, heavy presenters, and analytical aggregations). |

---

## 7. Conclusion

By combining systematic baseline profiling (Task 1) with targeted rendering optimizations (Task 2) and granular code splitting (Task 3), **EdgeDrowse**'s 3,000-record **Inference Logs** module achieved transformative, empirically verified gains across every core metric:

- **Lighthouse Performance Score:** **69 → 99 (+30 points, +43.5%)**
- **Total Blocking Time:** **1,141.2 ms → 0 ms (-100.0%)**
- **DOM Nodes:** **96,487 → 662 (-99.3%)** | **JS Heap:** **61.2 MB → 5.79 MB (-90.5%)**
- **Initial JS Payload:** **676.2 KiB → 234.89 KiB (-65.3% raw / -60.1% gzip)**
- **Single-Row Update Cost:** **3,000 rows (215.7 ms) → 1 row (2.1 ms, -99.0%)**
- **Scroll Smoothness:** **33.5 FPS → 118.7 FPS (+254.3%)**

All optimizations preserve the modular architecture, TypeScript strictness, and full functional behavior of Assignment 1 while passing 7/7 automated Vitest tests. Both the unoptimized baseline (\`v1-initial\`) and optimized release (\`v2-optimized\`) are preserved as clean Git tags for independent inspection and reproduction.
`;
}

// ---------- DOCX Helpers ----------
const COLOR_PRIMARY = '22252A';
const COLOR_ACCENT = '36506B';
const COLOR_MUTED = '666873';
const COLOR_GREEN = '255A47';
const COLOR_HEADER_BG = '22252A';
const COLOR_ZEBRA = 'F4F4F0';
const COLOR_BORDER = 'D4D4CE';

function cell(text, opts = {}) {
  const {
    bold = false,
    color = '18181B',
    bg = undefined,
    align = AlignmentType.LEFT,
    size = 18,
    widthPct = undefined,
  } = opts;
  return new TableCell({
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: bg ? { type: ShadingType.CLEAR, color: 'auto', fill: bg } : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
    },
    children: [
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 0 },
        children: [new TextRun({ text, bold, color, size, font: 'Calibri' })],
      }),
    ],
  });
}

function makeTable(headers, rows, widthsPct, alignments) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h, i) =>
          cell(h, {
            bold: true,
            color: 'FFFFFF',
            bg: COLOR_HEADER_BG,
            align: alignments?.[i] ?? AlignmentType.LEFT,
            size: 17,
            widthPct: widthsPct?.[i],
          })
        ),
      }),
      ...rows.map((r, rIdx) =>
        new TableRow({
          children: r.map((val, cIdx) =>
            cell(val, {
              bold: cIdx === 0 || (cIdx === r.length - 1 && String(val).includes('%')),
              color:
                cIdx === r.length - 1 && (String(val).startsWith('-') || String(val).startsWith('+'))
                  ? COLOR_GREEN
                  : '18181B',
              bg: rIdx % 2 === 1 ? COLOR_ZEBRA : undefined,
              align: alignments?.[cIdx] ?? AlignmentType.LEFT,
              size: 16.5,
              widthPct: widthsPct?.[cIdx],
            })
          ),
        })
      ),
    ],
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 240, after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_ACCENT, space: 3 } },
    children: [
      new TextRun({ text, bold: true, size: 28, color: COLOR_PRIMARY, font: 'Calibri' }),
    ],
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 160, after: 60 },
    children: [
      new TextRun({ text, bold: true, size: 22, color: COLOR_ACCENT, font: 'Calibri' }),
    ],
  });
}

function body(text, opts = {}) {
  return new Paragraph({
    spacing: { before: 40, after: 90, line: 260 },
    children: [
      new TextRun({
        text,
        size: 19.5,
        color: opts.color ?? '222226',
        bold: opts.bold ?? false,
        italics: opts.italics ?? false,
        font: 'Calibri',
      }),
    ],
  });
}

function bullet(label, text) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { before: 20, after: 55, line: 250 },
    children: [
      new TextRun({ text: label, bold: true, size: 19, color: COLOR_PRIMARY, font: 'Calibri' }),
      new TextRun({ text, size: 19, color: '27272A', font: 'Calibri' }),
    ],
  });
}

function codeBlock(code) {
  return new Paragraph({
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F2EE' },
    border: {
      left: { style: BorderStyle.SINGLE, size: 16, color: COLOR_ACCENT, space: 8 },
    },
    spacing: { before: 60, after: 110, line: 240 },
    indent: { left: 160, right: 120 },
    children: [
      new TextRun({ text: code, size: 16.5, font: 'Consolas', color: '1F2937' }),
    ],
  });
}

function imgParagraph(relPath, widthPx, heightPx, caption) {
  const fullPath = path.join(docsDir, relPath);
  const data = fs.readFileSync(fullPath);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 35 },
      children: [
        new ImageRun({
          data,
          transformation: { width: widthPx, height: heightPx },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 110 },
      children: [
        new TextRun({
          text: caption,
          italics: true,
          size: 16,
          color: COLOR_MUTED,
          font: 'Calibri',
        }),
      ],
    }),
  ];
}

function sideBySideImages(leftRel, rightRel, caption, w = 298, h = 186) {
  const leftData = fs.readFileSync(path.join(docsDir, leftRel));
  const rightData = fs.readFileSync(path.join(docsDir, rightRel));
  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 20, left: 0, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new ImageRun({ data: leftData, transformation: { width: w, height: h } }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 20, bottom: 20, left: 60, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new ImageRun({ data: rightData, transformation: { width: w, height: h } }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 25, after: 100 },
      children: [
        new TextRun({ text: caption, italics: true, size: 16, color: COLOR_MUTED, font: 'Calibri' }),
      ],
    }),
  ];
}

async function buildDocx() {
  const chunkRows = after.bundle.jsChunks.slice(0, 10).map((c) => {
    const init = after.network.chunks.some((n) => n.chunk === c.name);
    return [c.name, `${c.rawKb.toFixed(2)} KiB`, `${c.gzipKb.toFixed(2)} KiB`, init ? 'Yes (Initial)' : 'No (Lazy)'];
  });

  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 19.5, color: '18181B' } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER } },
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: 'EdgeDrowse  |  Assignment 2 — Frontend Performance Profiling & Optimization',
                    size: 16,
                    color: COLOR_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER } },
                spacing: { before: 60 },
                children: [
                  new TextRun({ text: 'Advanced Frontend  ·  Page ', size: 16, color: COLOR_MUTED, font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: COLOR_MUTED, font: 'Calibri' }),
                  new TextRun({ text: ' of ', size: 16, color: COLOR_MUTED, font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: COLOR_MUTED, font: 'Calibri' }),
                ],
              }),
            ],
          }),
        },
        children: [
          // Title Banner
          new Paragraph({
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: 'ASTANA IT UNIVERSITY  ·  ADVANCED FRONTEND',
                bold: true,
                size: 18,
                color: COLOR_ACCENT,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 20, after: 80 },
            children: [
              new TextRun({
                text: 'Technical Report: Performance Profiling and Optimization of a Data-Intensive Frontend Application',
                bold: true,
                size: 40,
                color: COLOR_PRIMARY,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 140 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: COLOR_PRIMARY } },
            children: [
              new TextRun({
                text: 'Assignment 2  ·  EdgeDrowse (React 18 + TypeScript + Redux Toolkit + Vite + react-window)',
                size: 21,
                color: COLOR_MUTED,
                font: 'Calibri',
              }),
            ],
          }),
          makeTable(
            ['Field', 'Details'],
            [
              ['Application', 'EdgeDrowse Analytics SPA — 3,000-Record Inference Logs Data Grid'],
              ['Aligned Dissertation Topic', 'Intelligent methods for edge-based time series analysis for drowsiness detection'],
              ['Repository Versions', 'v1-initial (branch: initial) vs. v2-optimized (branches: optimized / master)'],
              ['Author / Date', 'master367  ·  December 20, 2026'],
            ],
            [30, 70]
          ),

          // Section 1
          h1('1. Introduction and Experimental Setup'),
          body(
            'Building directly on top of the modular EdgeDrowse Single Page Application (SPA) delivered in Assignment 1, this assignment diagnoses and eliminates concrete rendering and loading bottlenecks in a data-intensive analytical interface. A new autonomous domain module — Inference Logs (src/features/inferenceLogs/) — was implemented to store, search, filter, sort, flag, and chart 3,000 historical edge inference records, exceeding the 2,000-record requirement.'
          ),
          body(
            'To guarantee reproducible Before-vs-After measurements without network flakiness or external API rate limits, the dataset is deterministically generated in src/shared/api/mockDatabase.ts (generateInferenceLogsDataset(3000)) anchored to a fixed UTC timestamp (2026-12-20T12:00:00Z). Feature ranges reflect published open-source drowsiness benchmarks (NTHU-DDD, DROZY, UTA-RLDD): EAR (0.09–0.39), PERCLOS (2%–74%), head pitch (-8° to 29°), HRV RMSSD (15–70 ms), EEG Theta/Alpha (0.52–2.85), drowsiness score (0.04–0.99), and quantized model inference latency (1.6–28 ms).'
          ),
          h2('1.1 Controlled Profiling Methodology'),
          body(
            'Both v1-initial and v2-optimized were measured using the identical automated script scripts/profile-app.mjs against production Vite preview builds served at http://127.0.0.1:4173/ in real Google Chrome (1440×900, 2× DPR):'
          ),
          bullet('Lighthouse 12.8.2 (Desktop): ', 'Performance Score, FCP, LCP, TBT, CLS, Speed Index, main-thread work, unused JS bytes, and DOM size audit.'),
          bullet('Chrome DevTools Protocol (CDP): ', 'JSHeapUsedSize, Network initial JS decoded/transfer bytes, and Tracing.start frame & Long Task traces.'),
          bullet('React 18 Profiler API: ', 'Conditional PROFILE=true build aliasing react-dom/client to react-dom/profiling to record authentic actualDuration, baseDuration, commit counts, and row render counts.'),
          bullet('Rollup Plugin Visualizer: ', 'Raw, gzip, and brotli treemap analysis generated via ANALYZE=true npm run build.'),

          // Page break for clean visual flow
          new Paragraph({ children: [new PageBreak()] }),

          // Section 2
          h1('2. Initial Performance Analysis (Task 1 — v1-initial)'),
          body(
            'The baseline v1-initial build intentionally captures common React performance anti-patterns without any artificial delays. Mounting all 3,000 rows in a flat HTML <table> inflated the DOM to 96,487 nodes and 61.20 MB of JS heap, pulling the Lighthouse Performance Score down to 69 / 100 with 1,141.2 ms of Total Blocking Time (TBT) and 2,877.9 ms of main-thread work. Typing "Jetson" triggered 6,052 row renders (502.0 ms commit time, 3 Long Tasks), and toggling Flag on a single row re-rendered all 3,000 rows (215.7 ms, 1 Long Task). Programmatic scrolling averaged only 33.5 FPS.'
          ),
          makeTable(
            ['Component / Module', 'Identified Bottleneck', 'Measured Baseline Impact'],
            [
              ['InferenceLogsPresenter.tsx', 'Unvirtualized <table> mounting 3,000 rows to DOM', '96,487 DOM nodes; 61.2 MB heap; 33.5 FPS'],
              ['InferenceLogsPresenter.tsx', 'Inline filter, sort, P95 latency, and chart aggregation', '833.0 ms mount / 502.0 ms search commits'],
              ['InferenceLogsPresenter.tsx', 'Inline new Date().toLocaleString() per row/render', 'Repeated formatting CPU overhead (3,000×/render)'],
              ['Row JSX, Badge, StatCard', 'No React.memo boundary; inline arrow callbacks', '1 flag click re-renders all 3,000 rows (215.7 ms)'],
              ['App.tsx & store.ts', 'Static barrel imports bundling Recharts eagerly', '676.2 KiB 1-chunk bundle; 94,311 B unused JS'],
            ],
            [27, 40, 33]
          ),
          ...sideBySideImages(
            'screenshots/before/02-lighthouse-overview.png',
            'screenshots/before/05-profiler-breakdown.png',
            'Figure 1. Baseline (v1-initial) Lighthouse Desktop Report (Score 69, TBT 1,140 ms) and React <Profiler> / CDP Breakdown.'
          ),

          // Section 3
          h1('3. Rendering Optimization Techniques (Task 2)'),
          body(
            'Four complementary rendering optimizations were implemented on branch optimized to decouple UI responsiveness from dataset size:'
          ),
          bullet('React.memo with Custom Comparator: ', 'Extracted InferenceLogRow wrapped in React.memo with areRowPropsEqual comparing record reference identity (prev.data.records[index] === next.data.records[index]), callback stability, and row coordinates. Because Redux Toolkit uses Immer, toggling one record mutates only that single reference. Shared primitives (StatCard, Badge, Panel) and sibling presenters/cards (DashboardPresenter, TelemetryPresenter, EdgeNodeCard, AlertItem) were also memoized.'),
          bullet('useMemo & Timestamp Formatting Cache: ', 'Wrapped filteredRecords, sortedRecords, KPI/P95 latency statistics, listData, and conditional modelChartData (computed only when the chart panel is expanded) in useMemo. Added a Map<string, string> cache (formatLogTimestamp) in utils/formatters.ts so toLocaleString() executes once per unique timestamp.'),
          bullet('useCallback & useDeferredValue: ', 'Stabilized all dispatch and navigation callbacks across App.tsx and all 6 route containers with useCallback, preventing memoization invalidation. Applied useDeferredValue(searchQuery) so typing stays responsive while filtering yields to higher-priority updates.'),
          bullet('List Virtualization (react-window): ', 'Replaced the 3,000-row HTML <table> with a synchronized CSS Grid header and FixedSizeList (height=580, itemSize=58, overscanCount=5), mounting only 15 DOM rows regardless of total dataset size. Added CSS contain: layout style and will-change: transform for GPU-accelerated scrolling.'),
          codeBlock(
            'function areRowPropsEqual(prev, next) {\n  return (\n    prev.data.records[prev.index] === next.data.records[next.index] &&\n    prev.data.onToggleFlag === next.data.onToggleFlag &&\n    prev.data.onInspectNode === next.data.onInspectNode &&\n    prev.style.top === next.style.top && prev.style.height === next.style.height\n  );\n}'
          ),
          body(
            'Automated verification in src/__tests__/inferenceLogsOptimization.test.tsx (7/7 Vitest tests passing) confirms that toggleLogFlag preserves object identity for untouched records, fewer than 40 row DOM nodes mount for 3,000 records, search filtering stays exact, and flag actions target the correct record ID.'
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // Figure of Optimized App
          ...imgParagraph(
            'screenshots/after/01-app-inference-logs.png',
            560,
            350,
            'Figure 2. Optimized EdgeDrowse Inference Logs view (v2-optimized): 3,000 records virtualized to 15 mounted DOM rows, lazy Recharts chart collapsed by default.'
          ),

          // Section 4
          h1('4. Loading Optimization and Code Splitting (Task 3)'),
          body(
            'In v1-initial, importing reducers and selectors from feature index.ts barrels caused Rollup to pull all route containers — and transitively Recharts — into a single 676.2 KiB JS bundle. Three structural changes resolved this loading bottleneck:'
          ),
          bullet('Eliminating Barrel-Import Leaks: ', 'Refactored src/app/store.ts and src/app/App.tsx to import reducers, actions, and selectors directly from model/*Slice modules instead of barrel files.'),
          bullet('Route-Level React.lazy + Suspense: ', 'Converted all six route containers (InferenceLogsContainer, DashboardContainer, TelemetryContainer, EdgeNodesContainer, AlertsSettingsContainer, ProfilePanelContainer) to dynamic imports wrapped in <Suspense>.'),
          bullet('Component-Level Lazy Analytics Chart: ', 'Extracted the Recharts BarChart into InferenceAnalyticsChart.tsx, lazy-loaded only when clicking "Show chart (Lazy)". This completely removes recharts-vendor (420.30 KiB raw) from the initial landing request.'),
          bullet('Vite manualChunks Strategy: ', 'Split stable third-party dependencies into dedicated cacheable chunks: recharts-vendor, react-vendor, redux-vendor, virtual-vendor, and icons-vendor. Vite emitted 15 clean chunks with zero >500 kB warnings.'),
          makeTable(
            ['Top Output Chunks (v2-optimized)', 'Raw Size', 'Gzip Size', 'Initial Load?'],
            chunkRows,
            [44, 18, 18, 20],
            [AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.CENTER]
          ),
          ...sideBySideImages(
            'screenshots/before/04-bundle-treemap.png',
            'screenshots/after/04-bundle-treemap.png',
            'Figure 3. Rollup Bundle Visualizer Treemap: monolithic 676.2 KiB bundle (left) vs. 15 split chunks isolating recharts-vendor (right).'
          ),

          new Paragraph({ children: [new PageBreak()] }),

          // Section 5
          h1('5. Experimental Evaluation and Interpretation (Task 4)'),
          body(
            'Table 3 summarizes all 16 performance metrics captured under identical desktop conditions before and after optimization, along with exact percentage changes ((After - Before) / Before × 100%).'
          ),
          makeTable(
            ['Metric', 'Before (v1-initial)', 'After (v2-optimized)', 'Improvement'],
            comparisonRows.map((r) => [r.metric, r.before, r.after, r.delta]),
            [35, 22, 22, 21],
            [AlignmentType.LEFT, AlignmentType.RIGHT, AlignmentType.RIGHT, AlignmentType.RIGHT]
          ),
          ...imgParagraph(
            'screenshots/comparison-summary.png',
            585,
            365,
            'Figure 4. Visual Before-vs-After summary across Lighthouse, TBT, DOM size, initial JS payload, interaction commit time, and scroll FPS.'
          ),

          new Paragraph({ children: [new PageBreak()] }),

          ...sideBySideImages(
            'screenshots/before/02-lighthouse-overview.png',
            'screenshots/after/02-lighthouse-overview.png',
            'Figure 5. Lighthouse Desktop Audit side-by-side: Score 69 with 1,140 ms TBT (left) vs. Score 99 with 0 ms TBT (right).'
          ),
          ...imgParagraph(
            'screenshots/after/05-profiler-breakdown.png',
            560,
            350,
            'Figure 6. Optimized React <Profiler> & CDP Breakdown: 662 DOM nodes, 234.9 KiB initial JS, 1 row re-rendered on Flag toggle (2.10 ms), 118.7 FPS scroll, zero Long Tasks.'
          ),

          h2('5.1 Impact Attribution'),
          bullet('1. List Virtualization (react-window): ', 'Delivered the largest overall gain — cutting DOM nodes by 99.3% (96,487 → 662), JS heap by 90.5% (61.20 → 5.79 MB), TBT by 100% (1,141.2 → 0 ms), and raising scroll FPS by +254.3% (33.5 → 118.7 FPS).'),
          bullet('2. Code Splitting & Lazy Chart Loading: ', 'Reduced initial JS by 65.3% raw / 60.1% gzip (676.2 → 234.89 KiB raw) and eliminated 100% of unused JS (94,311 → 0 bytes) by keeping recharts-vendor off the critical path.'),
          bullet('3. React.memo + useCallback + Immer Identity: ', 'Slashed single-row Flag toggle work from 3,000 rows (215.7 ms) to exactly 1 row (2.1 ms, -99.0% time / -99.97% rows).'),
          bullet('4. useMemo + useDeferredValue + Timestamp Cache: ', 'Reduced 6-character search commit time from 502.0 ms to 16.0 ms (-96.8%) and eliminated all Long Tasks across mount, search, flag, and scroll.'),
          body(
            'Note on FCP/LCP: Both versions intentionally simulate a 450 ms REST API delay inside EdgeApiService. Once JS parsing ceased to block the main thread, network simulation became the lower bound for FCP (623.2 ms) and LCP (947.0 ms). Total combined JS across all 15 chunks rose modestly (+2.7%, +17.9 KiB) due to react-window and Rollup chunk glue — a strongly favorable trade-off given the 65.3% reduction in initial download.'
          ),

          // Section 6
          h1('6. Trade-Offs and Architectural Considerations'),
          makeTable(
            ['Dimension', 'Trade-Off Analysis in EdgeDrowse'],
            [
              ['Code Complexity', 'Explicit React.memo comparators, useCallback dependencies, and direct model/*Slice imports raise maintenance overhead compared to barrel imports. Profiling guards prevent silent memoization regressions.'],
              ['Memory vs. DOM Trade-Off', 'Memoized arrays and the timestamp Map cache add < 1 MB of JS memory, vastly outweighed by the 55.4 MB heap reduction achieved via DOM virtualization.'],
              ['Virtualization UX Limits', 'FixedSizeList enforces uniform 58 px row heights and prevents native browser Ctrl+F from finding unmounted off-screen rows, making the integrated search bar mandatory.'],
              ['Chunk Count vs. Caching', 'Initial JS requests rose from 1 to 7 small chunks. Under HTTP/2 multiplexing this latency is negligible, while isolating vendor chunks greatly improves long-term cache hit rates.'],
              ['Over-Memoization Risk', 'Memoization was applied selectively to profiled hot paths (InferenceLogRow, data-heavy presenters, aggregations) rather than indiscriminately wrapping trivial UI atoms.'],
            ],
            [26, 74]
          ),

          // Section 7
          h1('7. Conclusion'),
          body(
            'By systematically pairing empirical profiling (Task 1) with targeted rendering optimizations (Task 2) and disciplined route-/component-level code splitting (Task 3), EdgeDrowse transformed a sluggish 3,000-record analytical table into a highly responsive application: Lighthouse Performance jumped from 69 to 99 (+30 points), TBT dropped to 0 ms, DOM nodes fell by 99.3%, JS heap shrank by 90.5%, initial JS payload dropped by 65.3%, single-row updates re-render exactly 1 row in 2.1 ms, and scrolling reached 118.7 FPS. Both v1-initial and v2-optimized remain preserved as clean Git tags with full automated test coverage (7/7 passing) and reproducible benchmark scripts.'
          ),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const docxPath = path.join(docsDir, 'ASSIGNMENT2_REPORT.docx');
  fs.writeFileSync(docxPath, buffer);
  return docxPath;
}

async function main() {
  // 1. Render comparison-summary.png via Playwright + Chrome
  const compHtmlPath = path.join(benchmarksDir, 'comparison-summary.html');
  const compPngPath = path.join(screenshotsDir, 'comparison-summary.png');
  fs.writeFileSync(compHtmlPath, buildComparisonHtml(), 'utf8');

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox'],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(compHtmlPath).href, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: compPngPath, fullPage: false });
    await ctx.close();
  } finally {
    await browser.close();
  }
  console.log('[Report] Saved', compPngPath);

  // 2. Write Markdown report
  const mdPath = path.join(docsDir, 'ASSIGNMENT2_REPORT.md');
  fs.writeFileSync(mdPath, buildMarkdownReport(), 'utf8');
  console.log('[Report] Saved', mdPath);

  // 3. Build DOCX report
  const docxPath = await buildDocx();
  const docxStat = fs.statSync(docxPath);
  console.log(`[Report] Saved ${docxPath} (${(docxStat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('[Report Error]', err);
  process.exit(1);
});
