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

// Single concise comparison table (13 key metrics)
const comparisonRows = [
  {
    metric: 'Lighthouse Performance Score',
    before: `${before.lighthouse.performanceScore} / 100`,
    after: `${after.lighthouse.performanceScore} / 100`,
    delta: `${pctChange(before.lighthouse.performanceScore, after.lighthouse.performanceScore)}`,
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
    metric: 'Main-Thread Work',
    before: `${fmt(before.lighthouse.mainThreadWorkMs)} ms`,
    after: `${fmt(after.lighthouse.mainThreadWorkMs)} ms`,
    delta: pctChange(before.lighthouse.mainThreadWorkMs, after.lighthouse.mainThreadWorkMs),
  },
  {
    metric: 'Unused JavaScript',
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
    metric: 'Mounted Table Rows',
    before: fmtInt(before.initialMount.tableRowDomNodes),
    after: fmtInt(after.initialMount.tableRowDomNodes),
    delta: pctChange(before.initialMount.tableRowDomNodes, after.initialMount.tableRowDomNodes),
  },
  {
    metric: 'JS Heap Used (CDP)',
    before: `${before.initialMount.jsHeapUsedMb.toFixed(2)} MB`,
    after: `${after.initialMount.jsHeapUsedMb.toFixed(2)} MB`,
    delta: pctChange(before.initialMount.jsHeapUsedMb, after.initialMount.jsHeapUsedMb),
  },
  {
    metric: 'Initial JS Loaded (raw / gzip)',
    before: `${before.network.initialJsRawKb.toFixed(1)} / ${before.network.initialJsGzipKb.toFixed(1)} KiB`,
    after: `${after.network.initialJsRawKb.toFixed(1)} / ${after.network.initialJsGzipKb.toFixed(1)} KiB`,
    delta: `${pctChange(before.network.initialJsRawKb, after.network.initialJsRawKb)} / ${pctChange(before.network.initialJsGzipKb, after.network.initialJsGzipKb)}`,
  },
  {
    metric: 'Initial Mount (React Profiler)',
    before: `${fmt(before.initialMount.profiler.totalActualDurationMs)} ms`,
    after: `${fmt(after.initialMount.profiler.totalActualDurationMs)} ms`,
    delta: pctChange(
      before.initialMount.profiler.totalActualDurationMs,
      after.initialMount.profiler.totalActualDurationMs
    ),
  },
  {
    metric: 'Search "Jetson" / Row Renders',
    before: `${fmt(before.interactions.searchTyping.profiler.totalActualDurationMs)} ms / ${fmtInt(before.interactions.searchTyping.profiler.rowRenderCount)}`,
    after: `${fmt(after.interactions.searchTyping.profiler.totalActualDurationMs)} ms / ${fmtInt(after.interactions.searchTyping.profiler.rowRenderCount)}`,
    delta: `${pctChange(
      before.interactions.searchTyping.profiler.totalActualDurationMs,
      after.interactions.searchTyping.profiler.totalActualDurationMs
    )} / ${pctChange(
      before.interactions.searchTyping.profiler.rowRenderCount,
      after.interactions.searchTyping.profiler.rowRenderCount
    )}`,
  },
  {
    metric: 'Flag Toggle (1 row) / Renders',
    before: `${fmt(before.interactions.singleRowFlag.profiler.totalActualDurationMs)} ms / ${fmtInt(before.interactions.singleRowFlag.profiler.rowRenderCount)}`,
    after: `${fmt(after.interactions.singleRowFlag.profiler.totalActualDurationMs)} ms / ${fmtInt(after.interactions.singleRowFlag.profiler.rowRenderCount)}`,
    delta: `${pctChange(
      before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      after.interactions.singleRowFlag.profiler.totalActualDurationMs
    )} / ${pctChange(
      before.interactions.singleRowFlag.profiler.rowRenderCount,
      after.interactions.singleRowFlag.profiler.rowRenderCount
    )}`,
  },
  {
    metric: 'Scroll Smoothness',
    before: `${fmt(before.interactions.scroll.avgFps)} FPS`,
    after: `${fmt(after.interactions.scroll.avgFps)} FPS`,
    delta: pctChange(before.interactions.scroll.avgFps, after.interactions.scroll.avgFps),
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
    },
    {
      title: 'Single-Row Flag Toggle (actualDuration)',
      sub: 'React Profiler commit time (3,000 -> 1 row)',
      beforeVal: before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      afterVal: after.interactions.singleRowFlag.profiler.totalActualDurationMs,
      beforeLabel: `${before.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(1)} ms (3,000 rows)`,
      afterLabel: `${after.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(1)} ms (1 row)`,
      max: before.interactions.singleRowFlag.profiler.totalActualDurationMs,
      badge: pctChange(
        before.interactions.singleRowFlag.profiler.totalActualDurationMs,
        after.interactions.singleRowFlag.profiler.totalActualDurationMs
      ),
    },
    {
      title: 'Scroll Smoothness (FPS)',
      sub: 'Programmatic scroll over 1.5s (higher is better)',
      beforeVal: before.interactions.scroll.avgFps,
      afterVal: after.interactions.scroll.avgFps,
      beforeLabel: `${before.interactions.scroll.avgFps.toFixed(1)} FPS`,
      afterLabel: `${after.interactions.scroll.avgFps.toFixed(1)} FPS`,
      max: Math.max(after.interactions.scroll.avgFps, 120),
      badge: pctChange(before.interactions.scroll.avgFps, after.interactions.scroll.avgFps),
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
<title>EdgeDrowse Assignment 2 - Before vs After Comparison</title>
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
  .hero { background: #22252a; color: #fff; border-radius: 12px; padding: 15px 18px; }
  .hero-val { font-size: 28px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .hero-val span { color: #7ccba9; font-size: 16px; margin-left: 6px; font-weight: 600; }
  .hero-lbl { font-size: 12px; color: #c7cad2; margin-top: 4px; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
  .card { background: #fff; border: 1px solid rgba(24,24,27,0.09); border-radius: 12px; padding: 16px 18px; }
  .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 12px; }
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
  .track { height: 11px; background: #edede8; border-radius: 999px; overflow: hidden; }
  .fill { height: 100%; border-radius: 999px; }
  .fill-before { background: #b85250; }
  .fill-after { background: #3f7a65; }
  .footer { margin-top: 18px; display: flex; justify-content: space-between; font-size: 11px; color: #7a7a84; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>EdgeDrowse - Before vs. After Optimization Summary</h1>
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

  <div class="grid">${cardsHtml}</div>

  <div class="footer">
    <span>Measured identically via Lighthouse 12.8.2 (Desktop), Chrome CDP, and React 18 Profiler API (react-dom/profiling)</span>
    <span>Viewport: 1440×900 @ 2× DPR · Dataset: 3,000 deterministic records</span>
  </div>
</body>
</html>`;
}

function buildMarkdownReport() {
  const tableRowsMd = comparisonRows
    .map((r) => `| ${r.metric} | ${r.before} | ${r.after} | ${r.delta} |`)
    .join('\n');

  return `# Performance Profiling and Optimization of a Data-Intensive Frontend Application

**Course:** Advanced Frontend  
**Assignment:** Assignment 2  
**Application:** EdgeDrowse (React 18, TypeScript, Redux Toolkit, Vite, react-window)  
**Git Versions:** \`v1-initial\` (branch \`initial\`) vs. \`v2-optimized\` (branches \`optimized\` / \`master\`)  
**Date:** December 20, 2026

## 1. Purpose and Setup

Building on the modular **EdgeDrowse** application from Assignment 1, this assignment analyzes and optimizes rendering and loading performance in a data-intensive interface. A new **Inference Logs** module (\`src/features/inferenceLogs/\`) displays, searches, filters, sorts, flags, and charts **3,000 deterministic edge inference records** modeled on real drowsiness benchmarks (**NTHU-DDD**, **DROZY**, **UTA-RLDD**): \`EAR\`, \`PERCLOS\`, head pitch, \`HRV RMSSD\`, \`EEG Theta/Alpha\`, drowsiness score, and model inference latency.

Both versions were measured identically against production Vite preview builds in Google Chrome (\`1440×900\`, \`2× DPR\`) using **Lighthouse 12.8.2 (Desktop)**, **Chrome DevTools Protocol** (JS heap, network transfer, scroll FPS, Long Tasks), the **React 18 Profiler API** (\`react-dom/profiling\`), and **rollup-plugin-visualizer**.

## 2. Initial Performance Analysis (Task 1 — \`v1-initial\`)

The unoptimized baseline achieved a **Lighthouse Performance Score of 69 / 100** with **1,141.2 ms TBT**, **2,877.9 ms main-thread work**, and **94,311 B unused JavaScript**. Key bottlenecks identified during profiling:

- **Unvirtualized 3,000-row table (\`InferenceLogsPresenter.tsx\`):** Mounting every \`<tr>\` inflated the DOM to **96,487 nodes** and **61.20 MB JS heap**, reducing scroll smoothness to **33.5 FPS**.
- **Inline calculations without memoization:** Filtering, sorting, P95 latency, chart aggregation, and \`new Date().toLocaleString()\` ran on every render (**833.0 ms** mount, **502.0 ms** search).
- **Missing \`React.memo\` and \`useCallback\`:** Clicking **Flag** on one row re-rendered all **3,000 rows** (**215.7 ms**, 1 Long Task).
- **Monolithic bundle (\`App.tsx\`, \`store.ts\`):** Static barrel imports pulled \`recharts\` into a single **676.2 KiB** raw (**192.2 KiB** gzip) JS chunk.

![Figure 1. Baseline Lighthouse Desktop Report (Score 69, TBT 1,140 ms)](screenshots/before/02-lighthouse-overview.png)

![Figure 2. Baseline React Profiler and CDP Breakdown](screenshots/before/05-profiler-breakdown.png)

## 3. Rendering Optimizations (Task 2)

- **\`React.memo\` with custom comparator:** Extracted \`InferenceLogRow\` comparing record reference identity, callback stability, and row coordinates. Because Redux Toolkit uses Immer, toggling one record mutates only that single reference. Also memoized \`StatCard\`, \`Badge\`, \`Panel\`, and sibling presenters/cards.
- **\`useMemo\` and timestamp cache:** Memoized \`filteredRecords\`, \`sortedRecords\`, KPI/P95 stats, \`listData\`, and conditional chart aggregation. Cached formatted timestamps in a \`Map<string, string>\` (\`formatLogTimestamp\`).
- **\`useCallback\` and \`useDeferredValue\`:** Stabilized all dispatch and navigation handlers across \`App.tsx\` and all 6 route containers; deferred search filtering for responsive typing.
- **List virtualization (\`react-window\`):** Replaced the HTML \`<table>\` with a CSS Grid header and \`FixedSizeList\` (\`height=580\`, \`itemSize=58\`, \`overscanCount=5\`), mounting only **15 rows** in the DOM. Verified by Vitest (\`7/7\` tests passing).

## 4. Loading Optimization and Code Splitting (Task 3)

- **Direct slice imports and route-level lazy loading:** Replaced barrel imports in \`store.ts\` and \`App.tsx\` with direct \`model/*Slice\` imports, and converted all 6 routes to \`React.lazy\` + \`<Suspense>\`.
- **Component-level lazy chart:** Extracted the Recharts \`BarChart\` into \`InferenceAnalyticsChart.tsx\`, loaded on demand when clicking **"Show chart (Lazy)"**. This removes \`recharts-vendor\` (**420.3 KiB** raw) from initial load.
- **Vite \`manualChunks\`:** Split vendors into \`recharts-vendor\`, \`react-vendor\`, \`redux-vendor\`, \`virtual-vendor\`, and \`icons-vendor\`, emitting **15 clean chunks** with no \`>500 kB\` warnings.

![Figure 3. Bundle Treemap Before (Single 676.2 KiB Chunk)](screenshots/before/04-bundle-treemap.png)

![Figure 4. Bundle Treemap After (15 Split Chunks)](screenshots/after/04-bundle-treemap.png)

## 5. Experimental Evaluation (Task 4)

| Metric | Before (\`v1-initial\`) | After (\`v2-optimized\`) | Change |
| :--- | ---: | ---: | ---: |
${tableRowsMd}

- **Greatest impact — List virtualization (\`react-window\`):** Cut DOM nodes by **99.3%**, JS heap by **90.5%**, TBT by **100%**, and raised scroll FPS from **33.5** to **118.7** (**+254.3%**).
- **Code splitting (\`React.lazy\` + \`manualChunks\`):** Cut initial JS by **65.3% raw / 60.1% gzip** and eliminated all **94,311 B** of unused JS.
- **\`React.memo\` + \`useCallback\` + Immer:** Reduced single-row Flag toggle work from **3,000 rows (215.7 ms)** to **1 row (2.1 ms)**.
- **\`useMemo\` + \`useDeferredValue\`:** Cut 6-character search commit time from **502.0 ms** to **16.0 ms** (**-96.8%**) with **0 Long Tasks**.

FCP (**633.8 → 623.2 ms**) and LCP (**633.8 → 947.0 ms**) remained bounded by the intentional **450 ms** simulated API latency in \`EdgeApiService\`. Total combined JS across all chunks rose slightly (+17.9 KiB) due to \`react-window\` and chunk runtime overhead, while initial downloaded JS dropped by **65.3%**.

![Figure 5. Optimized Lighthouse Desktop Report (Score 99, TBT 0 ms)](screenshots/after/02-lighthouse-overview.png)

![Figure 6. Optimized React Profiler and CDP Breakdown](screenshots/after/05-profiler-breakdown.png)

![Figure 7. Before vs. After Visual Comparison Summary](screenshots/comparison-summary.png)

## 6. Trade-Offs

- **Code complexity:** Custom memo comparators, \`useCallback\` dependencies, and direct slice imports require stricter maintenance discipline than inline handlers and barrel exports.
- **Memory vs. DOM:** Memoized arrays and the timestamp cache add < 1 MB in JS memory — negligible compared to the **55.4 MB** saved by removing 95,825 DOM nodes.
- **Virtualization limits:** \`FixedSizeList\` requires fixed **58 px** row heights, and native \`Ctrl+F\` cannot find unmounted off-screen rows, making the built-in search bar essential.
- **HTTP requests vs. caching:** Initial JS requests rose from 1 to 7 small chunks, offset by HTTP/2 multiplexing and better long-term vendor caching.

## 7. Conclusion

Profiling-driven optimization raised **EdgeDrowse**'s Lighthouse Performance Score from **69 to 99**, eliminated TBT (**0 ms**) and Long Tasks, cut DOM nodes by **99.3%**, JS heap by **90.5%**, initial JS by **65.3%**, and single-row update time by **99.0%** (1 row in **2.1 ms**), while maintaining **118.7 FPS** scrolling and passing all **7/7** automated tests.
`;
}

// ---------- DOCX Helpers (Times New Roman 12pt, clean academic style) ----------
const FONT = 'Times New Roman';
const COLOR_BLACK = '000000';
const COLOR_BORDER = '999999';
const COLOR_HEADER_BG = 'EFEFEF';
const COLOR_ZEBRA = 'F8F8F8';

function h1(text, spaceBefore = 180) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: spaceBefore, after: 80, line: 276 },
    children: [
      new TextRun({ text, bold: true, size: 28, color: COLOR_BLACK, font: FONT }), // 14pt bold
    ],
  });
}

function p(text, opts = {}) {
  return new Paragraph({
    alignment: opts.align ?? AlignmentType.JUSTIFIED,
    spacing: { before: opts.before ?? 0, after: opts.after ?? 90, line: 276 },
    children: [
      new TextRun({
        text,
        size: opts.size ?? 24, // 12pt
        bold: opts.bold ?? false,
        italics: opts.italics ?? false,
        color: COLOR_BLACK,
        font: FONT,
      }),
    ],
  });
}

function metaLine(label, value) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 0, after: 35, line: 260 },
    children: [
      new TextRun({ text: label, bold: true, size: 24, color: COLOR_BLACK, font: FONT }),
      new TextRun({ text: value, size: 24, color: COLOR_BLACK, font: FONT }),
    ],
  });
}

function bullet(label, text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    bullet: { level: 0 },
    spacing: { before: 15, after: 65, line: 270 },
    children: [
      new TextRun({ text: label, bold: true, size: 24, color: COLOR_BLACK, font: FONT }),
      new TextRun({ text, size: 24, color: COLOR_BLACK, font: FONT }),
    ],
  });
}

// Standalone centered full-width image (NOT inside any table!)
function figure(relPath, caption, widthPx = 592, heightPx = 370) {
  const fullPath = path.join(docsDir, relPath);
  const data = fs.readFileSync(fullPath);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 45 },
      children: [
        new ImageRun({
          data,
          transformation: { width: widthPx, height: heightPx },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: caption,
          italics: true,
          size: 21, // 10.5pt italic
          color: '333333',
          font: FONT,
        }),
      ],
    }),
  ];
}

function tableCell(text, opts = {}) {
  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.bg ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.bg } : undefined,
    margins: { top: 55, bottom: 55, left: 90, right: 90 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
    },
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 230 },
        children: [
          new TextRun({
            text,
            bold: opts.bold ?? false,
            size: 21, // 10.5pt TNR inside the single table
            color: COLOR_BLACK,
            font: FONT,
          }),
        ],
      }),
    ],
  });
}

function buildComparisonTable() {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          tableCell('Metric', { bold: true, bg: COLOR_HEADER_BG, widthPct: 37 }),
          tableCell('Before (v1-initial)', { bold: true, bg: COLOR_HEADER_BG, align: AlignmentType.RIGHT, widthPct: 21 }),
          tableCell('After (v2-optimized)', { bold: true, bg: COLOR_HEADER_BG, align: AlignmentType.RIGHT, widthPct: 21 }),
          tableCell('Change', { bold: true, bg: COLOR_HEADER_BG, align: AlignmentType.RIGHT, widthPct: 21 }),
        ],
      }),
      ...comparisonRows.map((r, i) =>
        new TableRow({
          children: [
            tableCell(r.metric, { bg: i % 2 === 1 ? COLOR_ZEBRA : undefined, widthPct: 37 }),
            tableCell(r.before, { bg: i % 2 === 1 ? COLOR_ZEBRA : undefined, align: AlignmentType.RIGHT, widthPct: 21 }),
            tableCell(r.after, { bold: true, bg: i % 2 === 1 ? COLOR_ZEBRA : undefined, align: AlignmentType.RIGHT, widthPct: 21 }),
            tableCell(r.delta, { bold: true, bg: i % 2 === 1 ? COLOR_ZEBRA : undefined, align: AlignmentType.RIGHT, widthPct: 21 }),
          ],
        })
      ),
    ],
  });
}

async function buildDocx() {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 24, color: COLOR_BLACK },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 }, // 0.75 in
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: 'EdgeDrowse — Assignment 2 Report',
                    size: 20,
                    color: '555555',
                    font: FONT,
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
                spacing: { before: 60 },
                children: [
                  new TextRun({ text: 'Page ', size: 20, color: '555555', font: FONT }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 20, color: '555555', font: FONT }),
                  new TextRun({ text: ' of ', size: 20, color: '555555', font: FONT }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 20, color: '555555', font: FONT }),
                ],
              }),
            ],
          }),
        },
        children: [
          // ---------- PAGE 1: Title + Sections 1 & 2 ----------
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 120, line: 280 },
            children: [
              new TextRun({
                text: 'Performance Profiling and Optimization of a Data-Intensive Frontend Application',
                bold: true,
                size: 32, // 16pt bold
                color: COLOR_BLACK,
                font: FONT,
              }),
            ],
          }),
          metaLine('Course: ', 'Advanced Frontend (Assignment 2)'),
          metaLine('Application: ', 'EdgeDrowse (React 18, TypeScript, Redux Toolkit, Vite, react-window)'),
          metaLine('Git Versions: ', 'v1-initial (branch initial) vs. v2-optimized (branches optimized / master)'),
          metaLine('Date: ', 'December 20, 2026'),
          new Paragraph({
            spacing: { before: 60, after: 60 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BLACK } },
            children: [],
          }),

          h1('1. Purpose and Setup', 120),
          p(
            'Building on the modular EdgeDrowse application from Assignment 1, this assignment identifies and resolves rendering and loading bottlenecks in a data-intensive interface. A new Inference Logs module (src/features/inferenceLogs/) processes, searches, filters, sorts, flags, and charts 3,000 deterministic edge inference records modeled on published drowsiness datasets (NTHU-DDD, DROZY, UTA-RLDD): EAR, PERCLOS, head pitch, HRV RMSSD, EEG Theta/Alpha ratio, drowsiness score, and inference latency.'
          ),
          p(
            'Both v1-initial and v2-optimized were measured under identical conditions against production Vite preview builds in Google Chrome (1440×900, 2× DPR) using Lighthouse 12.8.2 (Desktop), Chrome DevTools Protocol (JS heap, network transfer, scroll FPS, Long Tasks), the React 18 Profiler API (react-dom/profiling), and rollup-plugin-visualizer.'
          ),

          h1('2. Initial Performance Analysis (Task 1 — v1-initial)'),
          p(
            'The unoptimized baseline achieved a Lighthouse Performance Score of 69 / 100 with 1,141.2 ms Total Blocking Time (TBT), 2,877.9 ms of main-thread work, and 94,311 bytes of unused JavaScript. Profiling pinpointed four primary bottlenecks:'
          ),
          bullet(
            'Unvirtualized 3,000-row table (InferenceLogsPresenter.tsx): ',
            'Rendering all 3,000 rows directly as HTML <tr> elements produced 96,487 DOM nodes and 61.20 MB of JS heap, dropping scroll performance to 33.5 FPS.'
          ),
          bullet(
            'Inline calculations without memoization: ',
            'Filtering, sorting, P95 latency, chart aggregation, and new Date().toLocaleString() executed on every render (833.0 ms mount, 502.0 ms search).'
          ),
          bullet(
            'Missing React.memo and useCallback: ',
            'Inline arrow handlers and unmemoized rows caused a single Flag button click to re-render all 3,000 rows (215.7 ms commit time, 1 Long Task).'
          ),
          bullet(
            'Monolithic initial bundle (App.tsx, store.ts): ',
            'Static imports from feature barrel files bundled Recharts eagerly into a single 676.2 KiB raw (192.2 KiB gzip) JavaScript file.'
          ),

          // ---------- PAGE 2: Baseline Figures 1 & 2 ----------
          new Paragraph({ children: [new PageBreak()] }),
          ...figure(
            'screenshots/before/02-lighthouse-overview.png',
            'Figure 1. Baseline Lighthouse Desktop Report (v1-initial): Performance Score 69, TBT 1,140 ms.'
          ),
          ...figure(
            'screenshots/before/05-profiler-breakdown.png',
            'Figure 2. Baseline React Profiler & CDP Breakdown: 96,487 DOM nodes, 3,000 rows re-rendered on 1 Flag click (215.7 ms), 33.5 FPS.'
          ),

          // ---------- PAGE 3: Sections 3 & 4 ----------
          new Paragraph({ children: [new PageBreak()] }),
          h1('3. Rendering Optimizations (Task 2)', 40),
          p(
            'Four targeted React optimizations were implemented on branch optimized to decouple interaction latency from dataset size:'
          ),
          bullet(
            'React.memo with custom comparator: ',
            'Extracted InferenceLogRow wrapped in React.memo with areRowPropsEqual comparing record reference identity (prev.data.records[i] === next.data.records[i]), callback references, and row coordinates. Because Redux Toolkit uses Immer, toggling one record creates a new reference only for that record while keeping the other 2,999 untouched. StatCard, Badge, Panel, and sibling presenters/cards were also memoized.'
          ),
          bullet(
            'useMemo and timestamp cache: ',
            'Wrapped filtering, sorting, KPI/P95 latency computation, listData, and conditional chart aggregation (skipped when collapsed) in useMemo. Added a module-level Map<string, string> cache (formatLogTimestamp) so toLocaleString() runs once per unique timestamp.'
          ),
          bullet(
            'useCallback and useDeferredValue: ',
            'Stabilized dispatch and navigation callbacks across App.tsx and all six route containers with useCallback so memo boundaries are not invalidated. Wrapped searchQuery with useDeferredValue so typing remains responsive under load.'
          ),
          bullet(
            'List virtualization (react-window): ',
            'Replaced the 3,000-row HTML <table> with a synchronized CSS Grid header and FixedSizeList (height 580 px, itemSize 58 px, overscanCount 5), mounting only 15 DOM rows at a time. Automated Vitest tests (7/7 passing) verify Immer identity preservation, < 40 mounted rows, search filtering, and flag callbacks.'
          ),

          h1('4. Loading Optimization and Code Splitting (Task 3)'),
          p(
            'Three changes removed unnecessary code from the initial critical path and split the application into cacheable chunks:'
          ),
          bullet(
            'Direct slice imports and route-level lazy loading: ',
            'Refactored store.ts and App.tsx to import reducers, actions, and selectors directly from model/*Slice modules instead of feature barrels, and wrapped all six route containers in React.lazy() with <Suspense>.'
          ),
          bullet(
            'Component-level lazy analytics chart: ',
            'Extracted the Recharts BarChart into InferenceAnalyticsChart.tsx, loaded on demand when clicking "Show chart (Lazy)". This completely removes recharts-vendor (420.3 KiB raw) from the initial landing request.'
          ),
          bullet(
            'Vite manualChunks configuration: ',
            'Configured Rollup to separate recharts-vendor, react-vendor, redux-vendor, virtual-vendor, and icons-vendor, producing 15 clean chunks with zero >500 kB build warnings.'
          ),

          // ---------- PAGE 4: Bundle Treemap Figures 3 & 4 ----------
          new Paragraph({ children: [new PageBreak()] }),
          ...figure(
            'screenshots/before/04-bundle-treemap.png',
            'Figure 3. Bundle Visualizer Treemap Before (v1-initial): single monolithic 676.2 KiB JS chunk including Recharts.'
          ),
          ...figure(
            'screenshots/after/04-bundle-treemap.png',
            'Figure 4. Bundle Visualizer Treemap After (v2-optimized): 15 split chunks with recharts-vendor isolated for lazy loading.'
          ),

          // ---------- PAGE 5: Section 5 + THE ONLY TABLE ----------
          new Paragraph({ children: [new PageBreak()] }),
          h1('5. Experimental Evaluation (Task 4)', 40),
          p(
            'Table 1 compares key performance metrics measured identically before and after optimization, with percentage change calculated as ((After - Before) / Before) × 100%.'
          ),
          p('Table 1. Before-and-After Performance Comparison (3,000 Records)', {
            bold: true,
            align: AlignmentType.LEFT,
            after: 50,
            before: 40,
          }),
          buildComparisonTable(),

          p('Impact Ranking:', { bold: true, before: 120, after: 40, align: AlignmentType.LEFT }),
          bullet(
            '1. List virtualization (react-window): ',
            'Produced the largest overall gain, cutting DOM nodes by 99.3%, JS heap by 90.5%, TBT by 100%, and raising scroll speed from 33.5 FPS to 118.7 FPS (+254.3%).'
          ),
          bullet(
            '2. Code splitting (React.lazy + manualChunks): ',
            'Cut initial JS loaded by 65.3% raw / 60.1% gzip and eliminated all 94,311 bytes of unused JS.'
          ),
          bullet(
            '3. React.memo + useCallback + Immer: ',
            'Reduced single-row Flag toggle work from 3,000 rows (215.7 ms) to 1 row (2.1 ms, -99.0% time / -99.97% rows).'
          ),
          bullet(
            '4. useMemo + useDeferredValue: ',
            'Reduced 6-character search commit time from 502.0 ms to 16.0 ms (-96.8%) with zero Long Tasks.'
          ),
          p(
            'FCP (633.8 ms to 623.2 ms) and LCP (633.8 ms to 947.0 ms) stayed bounded by the intentional 450 ms simulated API delay in EdgeApiService. Total JS across all 15 chunks grew slightly (+17.9 KiB) due to react-window and chunk runtime glue, an acceptable trade-off given the 65.3% drop in initial download.'
          ),

          // ---------- PAGE 6: After Figures 5 & 6 ----------
          new Paragraph({ children: [new PageBreak()] }),
          ...figure(
            'screenshots/after/02-lighthouse-overview.png',
            'Figure 5. Optimized Lighthouse Desktop Report (v2-optimized): Performance Score 99, TBT 0 ms.'
          ),
          ...figure(
            'screenshots/after/05-profiler-breakdown.png',
            'Figure 6. Optimized React Profiler & CDP Breakdown: 662 DOM nodes, 1 row re-rendered on 1 Flag click (2.1 ms), 118.7 FPS.'
          ),

          // ---------- PAGE 7: Figure 7 + Trade-Offs + Conclusion ----------
          new Paragraph({ children: [new PageBreak()] }),
          ...figure(
            'screenshots/comparison-summary.png',
            'Figure 7. Visual Summary Comparing v1-initial (red) and v2-optimized (green) Across Core Metrics.'
          ),

          h1('6. Trade-Offs', 100),
          bullet(
            'Code complexity: ',
            'Custom memo comparators, useCallback dependencies, and direct slice imports require stricter maintenance than inline callbacks and barrel exports.'
          ),
          bullet(
            'Memory vs. DOM: ',
            'Memoized arrays and the timestamp cache occupy under 1 MB in JS memory, far less than the 55.4 MB saved by removing 95,825 DOM nodes.'
          ),
          bullet(
            'Virtualization limits: ',
            'FixedSizeList enforces fixed 58 px row heights, and native browser Ctrl+F cannot match unmounted rows, making the built-in search input essential.'
          ),
          bullet(
            'HTTP requests vs. caching: ',
            'Initial JS requests rose from 1 to 7 small chunks, offset by HTTP/2 multiplexing and better long-term vendor caching.'
          ),

          h1('7. Conclusion', 120),
          p(
            'Systematic profiling and targeted optimization raised EdgeDrowse’s Lighthouse Performance Score from 69 to 99, eliminated TBT (0 ms) and all Long Tasks, cut DOM nodes by 99.3%, JS heap by 90.5%, initial JS by 65.3%, and single-row update time by 99.0% (1 row in 2.1 ms), while achieving 118.7 FPS scrolling and passing all 7/7 automated tests.'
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

  const mdPath = path.join(docsDir, 'ASSIGNMENT2_REPORT.md');
  fs.writeFileSync(mdPath, buildMarkdownReport(), 'utf8');
  console.log('[Report] Saved', mdPath);

  const docxPath = await buildDocx();
  const docxStat = fs.statSync(docxPath);
  console.log(`[Report] Saved ${docxPath} (${(docxStat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('[Report Error]', err);
  process.exit(1);
});
