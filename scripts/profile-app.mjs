import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PREVIEW_PORT = 4173;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;
const PROFILE_PORT = 4174;
const PROFILE_URL = `http://127.0.0.1:${PROFILE_PORT}/`;
const PROFILE_DIR = path.join(process.cwd(), 'dist-profile');

const phaseArg = process.argv.find((a) => a.startsWith('--phase='));
const phase = phaseArg ? phaseArg.split('=')[1].trim() : 'before';
if (!['before', 'after'].includes(phase)) {
  console.error(`Invalid --phase=${phase}. Use --phase=before or --phase=after.`);
  process.exit(1);
}

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const assetsDir = path.join(distDir, 'assets');
const benchmarksDir = path.join(rootDir, 'docs', 'benchmarks');
const screenshotsDir = path.join(rootDir, 'docs', 'screenshots', phase);

fs.mkdirSync(benchmarksDir, { recursive: true });
fs.mkdirSync(screenshotsDir, { recursive: true });

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(url, (res) => {
          res.resume();
          resolve(res.statusCode && res.statusCode < 500);
        });
        req.on('error', () => resolve(false));
        req.setTimeout(1500, () => {
          req.destroy();
          resolve(false);
        });
      });
      if (ok) return;
    } catch {
      // retry
    }
    await wait(300);
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms at ${url}`);
}

function killProcessTree(pid) {
  if (!pid) return;
  try {
    spawnSync('cmd', ['/c', `taskkill /pid ${pid} /T /F`], { stdio: 'ignore' });
  } catch {
    // ignore cleanup error
  }
}

function collectBundleMetrics() {
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Missing ${assetsDir}. Run ANALYZE=true npm run build first.`);
  }
  const files = fs.readdirSync(assetsDir);
  const jsChunks = [];
  const cssAssets = [];

  for (const name of files) {
    const fullPath = path.join(assetsDir, name);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;
    const content = fs.readFileSync(fullPath);
    const gzipBytes = zlib.gzipSync(content).length;
    const entry = {
      name,
      rawBytes: stat.size,
      gzipBytes,
      rawKb: Number((stat.size / 1024).toFixed(2)),
      gzipKb: Number((gzipBytes / 1024).toFixed(2)),
    };
    if (name.endsWith('.js')) jsChunks.push(entry);
    else if (name.endsWith('.css')) cssAssets.push(entry);
  }

  jsChunks.sort((a, b) => b.rawBytes - a.rawBytes);
  cssAssets.sort((a, b) => b.rawBytes - a.rawBytes);

  const totalJsRawBytes = jsChunks.reduce((sum, c) => sum + c.rawBytes, 0);
  const totalJsGzipBytes = jsChunks.reduce((sum, c) => sum + c.gzipBytes, 0);
  const totalCssRawBytes = cssAssets.reduce((sum, c) => sum + c.rawBytes, 0);
  const totalCssGzipBytes = cssAssets.reduce((sum, c) => sum + c.gzipBytes, 0);

  return {
    jsChunkCount: jsChunks.length,
    totalJsRawKb: Number((totalJsRawBytes / 1024).toFixed(2)),
    totalJsGzipKb: Number((totalJsGzipBytes / 1024).toFixed(2)),
    largestJsChunkKb: jsChunks[0]?.rawKb ?? 0,
    largestJsChunkName: jsChunks[0]?.name ?? '',
    totalCssRawKb: Number((totalCssRawBytes / 1024).toFixed(2)),
    totalCssGzipKb: Number((totalCssGzipBytes / 1024).toFixed(2)),
    jsChunks,
    cssAssets,
  };
}

function runLighthouse() {
  const outputBase = path.join(benchmarksDir, `lighthouse-${phase}`);
  const jsonPath = `${outputBase}.report.json`;
  const htmlPath = `${outputBase}.report.html`;
  const targetJsonPath = path.join(benchmarksDir, `lighthouse-${phase}.json`);
  const targetHtmlPath = path.join(benchmarksDir, `lighthouse-${phase}.html`);

  for (const p of [jsonPath, htmlPath, targetJsonPath, targetHtmlPath]) {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }

  const lhCli = path.join(rootDir, 'node_modules', 'lighthouse', 'cli', 'index.js');
  const chromeFlags = '--headless=new --no-sandbox --disable-gpu-sandbox --disable-dev-shm-usage';
  const args = [
    lhCli,
    PREVIEW_URL,
    '--preset=desktop',
    '--only-categories=performance',
    '--output=json',
    '--output=html',
    `--output-path=${outputBase}`,
    `--chrome-flags=${chromeFlags}`,
    '--quiet',
  ];

  console.log(`[Lighthouse] Running desktop audit against ${PREVIEW_URL}...`);
  const res = spawnSync(process.execPath, args, {
    env: { ...process.env, CHROME_PATH },
    stdio: 'pipe',
    encoding: 'utf8',
    timeout: 180000,
  });

  if (fs.existsSync(jsonPath)) fs.renameSync(jsonPath, targetJsonPath);
  if (fs.existsSync(htmlPath)) fs.renameSync(htmlPath, targetHtmlPath);

  if (!fs.existsSync(targetJsonPath) || !fs.existsSync(targetHtmlPath)) {
    console.error('[Lighthouse] stdout:', res.stdout);
    console.error('[Lighthouse] stderr:', res.stderr);
    throw new Error(`Lighthouse failed to produce reports (exit code ${res.status}).`);
  }

  const report = JSON.parse(fs.readFileSync(targetJsonPath, 'utf8'));
  const audits = report.audits || {};
  const perfScore = Math.round((report.categories?.performance?.score ?? 0) * 100);

  return {
    performanceScore: perfScore,
    fcpMs: Number((audits['first-contentful-paint']?.numericValue ?? 0).toFixed(1)),
    lcpMs: Number((audits['largest-contentful-paint']?.numericValue ?? 0).toFixed(1)),
    tbtMs: Number((audits['total-blocking-time']?.numericValue ?? 0).toFixed(1)),
    cls: Number((audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4)),
    speedIndexMs: Number((audits['speed-index']?.numericValue ?? 0).toFixed(1)),
    domSizeNodes: Math.round(audits['dom-size']?.numericValue ?? 0),
    mainThreadWorkMs: Number((audits['mainthread-work-breakdown']?.numericValue ?? 0).toFixed(1)),
    unusedJsBytes: Math.round(audits['unused-javascript']?.details?.overallSavingsBytes ?? 0),
    totalByteWeightKb: Number(((audits['total-byte-weight']?.numericValue ?? 0) / 1024).toFixed(2)),
    reportHtmlPath: targetHtmlPath,
    reportJsonPath: targetJsonPath,
  };
}

function summarizeProfiler(entries, rowRenderCount) {
  const inferenceEntries = entries.filter((e) => e.id === 'InferenceLogs');
  const workspaceEntries = entries.filter((e) => e.id === 'AppWorkspace');
  const target = inferenceEntries.length > 0 ? inferenceEntries : workspaceEntries;
  const totalActual = target.reduce((s, e) => s + e.actualDuration, 0);
  const totalBase = target.reduce((s, e) => s + e.baseDuration, 0);
  const maxActual = target.reduce((m, e) => Math.max(m, e.actualDuration), 0);
  const avgActual = target.length > 0 ? totalActual / target.length : 0;

  return {
    commitCount: target.length,
    totalActualDurationMs: Number(totalActual.toFixed(2)),
    avgActualDurationMs: Number(avgActual.toFixed(2)),
    maxActualDurationMs: Number(maxActual.toFixed(2)),
    totalBaseDurationMs: Number(totalBase.toFixed(2)),
    rowRenderCount,
    entries: entries.slice(0, 60),
  };
}

function buildProfilerReportHtml(metrics) {
  const p = metrics;
  const initialMax = Math.max(
    p.initialMount.profiler.totalActualDurationMs,
    p.interactions.searchTyping.profiler.totalActualDurationMs,
    p.interactions.singleRowFlag.profiler.totalActualDurationMs,
    1
  );
  const rowMax = Math.max(
    p.initialMount.profiler.rowRenderCount,
    p.interactions.searchTyping.profiler.rowRenderCount,
    p.interactions.singleRowFlag.profiler.rowRenderCount,
    1
  );

  const commits = [
    ...p.initialMount.profiler.entries.map((e) => ({ ...e, group: 'Initial Mount' })),
    ...p.interactions.searchTyping.profiler.entries.map((e) => ({ ...e, group: 'Search "Jetson"' })),
    ...p.interactions.singleRowFlag.profiler.entries.map((e) => ({ ...e, group: 'Flag Toggle' })),
  ].filter((e) => e.id === 'InferenceLogs' || e.id === 'AppWorkspace');

  const maxCommit = Math.max(...commits.map((c) => c.actualDuration), 1);

  const commitBarsHtml = commits
    .slice(0, 28)
    .map((c) => {
      const pct = Math.max(2, (c.actualDuration / maxCommit) * 100);
      const color =
        c.actualDuration >= 50
          ? '#b85250'
          : c.actualDuration >= 16
            ? '#b37d3b'
            : '#3f7a65';
      return `
        <div class="commit-row">
          <div class="commit-label"><strong>${c.group}</strong> · ${c.id} (${c.phase})</div>
          <div class="commit-bar-bg">
            <div class="commit-bar-fg" style="width:${pct.toFixed(1)}%;background:${color};"></div>
          </div>
          <div class="commit-val">${c.actualDuration.toFixed(2)} ms <span class="muted">(base ${c.baseDuration.toFixed(1)} ms)</span></div>
        </div>
      `;
    })
    .join('');

  const phaseBadge =
    p.phase === 'before'
      ? '<span class="badge badge-danger">BASELINE · v1-initial (Unoptimized)</span>'
      : '<span class="badge badge-success">OPTIMIZED · v2-optimized</span>';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>EdgeDrowse React Profiler & CDP Breakdown (${p.phase})</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 34px;
    background: #f6f6f3;
    color: #18181b;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    border-bottom: 1px solid rgba(24,24,27,0.12);
    padding-bottom: 14px;
    margin-bottom: 20px;
  }
  h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
  .sub { margin: 4px 0 0; font-size: 13px; color: #5e5e66; }
  .badge {
    display: inline-block;
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }
  .badge-danger { background: rgba(184,82,80,0.12); color: #963c3a; }
  .badge-success { background: rgba(63,122,101,0.12); color: #2f614f; }
  .grid-4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin-bottom: 18px;
  }
  .card {
    background: #fff;
    border: 1px solid rgba(24,24,27,0.09);
    border-radius: 12px;
    padding: 14px 16px;
  }
  .kpi-val { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .kpi-lbl { font-size: 12px; font-weight: 600; color: #4a4a52; margin-top: 2px; }
  .kpi-hint { font-size: 11px; color: #7a7a84; margin-top: 3px; }
  .two-col { display: grid; grid-template-columns: 1fr 1.25fr; gap: 16px; }
  .card h2 { margin: 0 0 12px; font-size: 14.5px; }
  .bar-group { margin-bottom: 14px; }
  .bar-head { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px; }
  .bar-track { height: 10px; background: #ecece7; border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 999px; }
  .commit-row {
    display: grid;
    grid-template-columns: 230px 1fr 150px;
    align-items: center;
    gap: 10px;
    margin-bottom: 7px;
    font-size: 11.5px;
  }
  .commit-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .commit-bar-bg { height: 12px; background: #efefea; border-radius: 4px; overflow: hidden; }
  .commit-bar-fg { height: 100%; border-radius: 4px; }
  .commit-val { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .muted { color: #7a7a84; font-size: 10.5px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid rgba(24,24,27,0.08); }
  th { color: #5e5e66; font-weight: 600; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .footer { margin-top: 16px; font-size: 11px; color: #7a7a84; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>React &lt;Profiler&gt; &amp; Chrome CDP Performance Breakdown</h1>
      <p class="sub">Recorded directly from live production build (vite preview) · Dataset: 3,000 EdgeDrowse inference records · ${new Date(p.timestamp).toUTCString()}</p>
    </div>
    ${phaseBadge}
  </div>

  <div class="grid-4">
    <div class="card">
      <div class="kpi-val">${p.initialMount.totalDomNodes.toLocaleString()}</div>
      <div class="kpi-lbl">Total DOM Nodes</div>
      <div class="kpi-hint">${p.initialMount.tableRowDomNodes.toLocaleString()} table &lt;tr&gt; nodes mounted</div>
    </div>
    <div class="card">
      <div class="kpi-val">${p.network.initialJsRawKb.toFixed(1)} KB</div>
      <div class="kpi-lbl">Initial JS Loaded (raw)</div>
      <div class="kpi-hint">${p.network.initialJsGzipKb.toFixed(1)} KB transfer · ${p.network.initialJsRequests} request(s)</div>
    </div>
    <div class="card">
      <div class="kpi-val">${p.interactions.singleRowFlag.profiler.rowRenderCount.toLocaleString()}</div>
      <div class="kpi-lbl">Rows Re-rendered (1 Flag)</div>
      <div class="kpi-hint">Commit actual: ${p.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(2)} ms</div>
    </div>
    <div class="card">
      <div class="kpi-val">${p.interactions.scroll.avgFps.toFixed(1)} FPS</div>
      <div class="kpi-lbl">Scroll Smoothness</div>
      <div class="kpi-hint">${p.interactions.scroll.longTaskCount} long task(s) &gt; 50 ms · Heap ${p.initialMount.jsHeapUsedMb.toFixed(1)} MB</div>
    </div>
  </div>

  <div class="two-col">
    <div style="display:flex;flex-direction:column;gap:14px;">
      <div class="card">
        <h2>Interaction Render Time (React Profiler actualDuration)</h2>
        <div class="bar-group">
          <div class="bar-head"><span>Initial Mount (3,000 records)</span><strong>${p.initialMount.profiler.totalActualDurationMs.toFixed(2)} ms</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.initialMount.profiler.totalActualDurationMs / initialMax) * 100).toFixed(1)}%;background:#46637f;"></div></div>
        </div>
        <div class="bar-group">
          <div class="bar-head"><span>Search typing "Jetson" (6 chars total)</span><strong>${p.interactions.searchTyping.profiler.totalActualDurationMs.toFixed(2)} ms</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.interactions.searchTyping.profiler.totalActualDurationMs / initialMax) * 100).toFixed(1)}%;background:#b85250;"></div></div>
        </div>
        <div class="bar-group" style="margin-bottom:0;">
          <div class="bar-head"><span>Single-row Flag toggle</span><strong>${p.interactions.singleRowFlag.profiler.totalActualDurationMs.toFixed(2)} ms</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.interactions.singleRowFlag.profiler.totalActualDurationMs / initialMax) * 100).toFixed(1)}%;background:#b37d3b;"></div></div>
        </div>
      </div>

      <div class="card">
        <h2>Row Render Count Comparison</h2>
        <div class="bar-group">
          <div class="bar-head"><span>Initial Mount</span><strong>${p.initialMount.profiler.rowRenderCount.toLocaleString()} rows</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.initialMount.profiler.rowRenderCount / rowMax) * 100).toFixed(1)}%;background:#46637f;"></div></div>
        </div>
        <div class="bar-group">
          <div class="bar-head"><span>Search typing "Jetson"</span><strong>${p.interactions.searchTyping.profiler.rowRenderCount.toLocaleString()} rows</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.interactions.searchTyping.profiler.rowRenderCount / rowMax) * 100).toFixed(1)}%;background:#b85250;"></div></div>
        </div>
        <div class="bar-group" style="margin-bottom:0;">
          <div class="bar-head"><span>Single-row Flag toggle</span><strong>${p.interactions.singleRowFlag.profiler.rowRenderCount.toLocaleString()} rows</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${((p.interactions.singleRowFlag.profiler.rowRenderCount / rowMax) * 100).toFixed(1)}%;background:#b37d3b;"></div></div>
        </div>
      </div>

      <div class="card">
        <h2>Initial JS Chunks &amp; Lighthouse Summary</h2>
        <table>
          <thead><tr><th>Metric</th><th style="text-align:right;">Value</th></tr></thead>
          <tbody>
            <tr><td>Lighthouse Performance Score</td><td class="num"><strong>${p.lighthouse.performanceScore} / 100</strong></td></tr>
            <tr><td>FCP / LCP</td><td class="num">${p.lighthouse.fcpMs} ms / ${p.lighthouse.lcpMs} ms</td></tr>
            <tr><td>Total Blocking Time (TBT)</td><td class="num">${p.lighthouse.tbtMs} ms</td></tr>
            <tr><td>JS Heap Used (CDP)</td><td class="num">${p.initialMount.jsHeapUsedMb.toFixed(2)} MB</td></tr>
            <tr><td>Total Bundle JS (raw / gzip)</td><td class="num">${p.bundle.totalJsRawKb} KB / ${p.bundle.totalJsGzipKb} KB (${p.bundle.jsChunkCount} chunk)</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>Recorded React &lt;Profiler&gt; Commit Flame Timeline (ms)</h2>
      <p class="muted" style="margin:-6px 0 12px;">Color scale: <span style="color:#3f7a65;font-weight:600;">&lt; 16 ms</span> (60 fps) · <span style="color:#b37d3b;font-weight:600;">16–50 ms</span> · <span style="color:#b85250;font-weight:600;">&ge; 50 ms</span> (Long Task)</p>
      ${commitBarsHtml || '<p class="muted">No commits recorded.</p>'}
    </div>
  </div>

  <div class="footer">
    <span>Source: docs/benchmarks/${p.phase}-metrics.json · Chrome CDP Tracing + React 18 Profiler API</span>
    <span>Viewport: 1440×900 @ 2× DPR</span>
  </div>
</body>
</html>`;
}

async function runPlaywrightAndScreenshots(bundle, lighthouse) {
  console.log('[Playwright] Launching real Chrome via playwright-core...');
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await cdp.send('Network.enable');

    const jsRequests = [];
    page.on('response', async (response) => {
      try {
        const url = response.url();
        if (url.startsWith(PREVIEW_URL) && url.includes('.js')) {
          const headers = response.headers();
          const buf = await response.body();
          const contentLen = Number(headers['content-length'] || 0);
          jsRequests.push({
            chunk: path.basename(new URL(url).pathname),
            transferBytes: contentLen > 0 ? contentLen : zlib.gzipSync(buf).length,
            decodedBytes: buf.length,
          });
        }
      } catch {
        // ignore aborted or non-body responses
      }
    });

    await page.addInitScript(() => {
      window.__LONG_TASKS__ = [];
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__LONG_TASKS__.push({
              name: entry.name,
              startTime: Number(entry.startTime.toFixed(1)),
              duration: Number(entry.duration.toFixed(1)),
            });
          }
        });
        obs.observe({ type: 'longtask', buffered: true });
      } catch {
        // ignore if unsupported
      }
    });

    console.log('[Playwright] Loading application and measuring initial mount...');
    await page.goto(PREVIEW_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="logs-loaded"]', { timeout: 20000 });
    await page.waitForSelector('[data-testid="log-row"]', { timeout: 20000 });
    await page.waitForTimeout(350);

    const initialPerfMetrics = await cdp.send('Performance.getMetrics');
    const heapMetric = initialPerfMetrics.metrics.find((m) => m.name === 'JSHeapUsedSize');
    const jsHeapUsedMb = Number((((heapMetric?.value ?? 0) / (1024 * 1024))).toFixed(2));

    const initialSnapshot = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        totalDomNodes: document.querySelectorAll('*').length,
        tableRowDomNodes: document.querySelectorAll('[data-testid="log-row"]').length,
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
        longTasks: window.__LONG_TASKS__ ? [...window.__LONG_TASKS__] : [],
      };
    });

    const initialProfiler = summarizeProfiler(
      initialSnapshot.entries,
      initialSnapshot.rowRenderCount
    );

    const initialJsDecodedBytes = jsRequests.reduce((s, r) => s + r.decodedBytes, 0);
    const initialJsTransferBytes = jsRequests.reduce((s, r) => s + r.transferBytes, 0);

    // Screenshot 1: Live App Inference Logs
    if (phase === 'before') {
      await page.evaluate(() => window.scrollTo(0, 360));
      await page.waitForTimeout(200);
    }
    await page.screenshot({
      path: path.join(screenshotsDir, '01-app-inference-logs.png'),
      fullPage: false,
    });
    if (phase === 'before') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(100);
    }

    // Interaction 1: Search Input Typing ("Jetson")
    console.log('[Playwright] Measuring Interaction 1: search typing "Jetson"...');
    await page.evaluate(() => {
      window.__EDGEDROWSE_PROFILER__?.reset();
      if (window.__LONG_TASKS__) window.__LONG_TASKS__.length = 0;
    });
    const searchInput = page.locator('[data-testid="logs-search-input"]');
    const searchWallStart = Date.now();
    await searchInput.click();
    for (const ch of 'Jetson') {
      await page.keyboard.type(ch);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(350);
    const searchWallMs = Date.now() - searchWallStart;

    const searchData = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
        matchedRowsInDom: document.querySelectorAll('[data-testid="log-row"]').length,
        longTasks: window.__LONG_TASKS__ ? [...window.__LONG_TASKS__] : [],
      };
    });
    const searchProfiler = summarizeProfiler(searchData.entries, searchData.rowRenderCount);

    // Clear search and settle back to full 3,000 records
    await searchInput.fill('');
    await page.waitForTimeout(450);

    // Interaction 2: Single-row Flag toggle
    console.log('[Playwright] Measuring Interaction 2: single-row flag toggle...');
    await page.evaluate(() => {
      window.__EDGEDROWSE_PROFILER__?.reset();
      if (window.__LONG_TASKS__) window.__LONG_TASKS__.length = 0;
    });
    const flagWallStart = Date.now();
    await page.locator('[data-testid="flag-btn"]').first().click();
    await page.waitForTimeout(250);
    const flagWallMs = Date.now() - flagWallStart;

    const flagData = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
        longTasks: window.__LONG_TASKS__ ? [...window.__LONG_TASKS__] : [],
      };
    });
    const flagProfiler = summarizeProfiler(flagData.entries, flagData.rowRenderCount);

    // Interaction 3: Scroll smoothness + CDP trace
    console.log('[Playwright] Measuring Interaction 3: scroll FPS + CDP trace...');
    const traceEvents = [];
    cdp.on('Tracing.dataCollected', (data) => {
      traceEvents.push(...data.value);
    });
    const traceDone = new Promise((resolve) => {
      cdp.once('Tracing.tracingComplete', resolve);
    });

    await page.evaluate(() => {
      if (window.__LONG_TASKS__) window.__LONG_TASKS__.length = 0;
    });
    await cdp.send('Tracing.start', {
      categories: 'devtools.timeline,v8.execute,disabled-by-default-devtools.timeline.frame',
      transferMode: 'ReportEvents',
    });

    const scrollMetrics = await page.evaluate(async () => {
      const container =
        document.querySelector('[data-testid="logs-scroll-container"]') ||
        document.querySelector('.logs-table-wrap');
      if (!container) {
        return { avgFps: 0, frameCount: 0, durationMs: 0, scrolledPx: 0 };
      }
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const targetDuration = 1500;
      const start = performance.now();
      let frames = 0;
      let lastScroll = 0;

      await new Promise((resolve) => {
        function step(now) {
          const elapsed = now - start;
          const progress = Math.min(1, elapsed / targetDuration);
          lastScroll = Math.round(maxScroll * progress * 0.65);
          container.scrollTop = lastScroll;
          frames += 1;
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        }
        requestAnimationFrame(step);
      });

      const totalMs = performance.now() - start;
      return {
        avgFps: Number(((frames / Math.max(1, totalMs)) * 1000).toFixed(1)),
        frameCount: frames,
        durationMs: Number(totalMs.toFixed(1)),
        scrolledPx: lastScroll,
      };
    });

    await cdp.send('Tracing.end');
    await traceDone;

    const scrollLongTasks = await page.evaluate(() =>
      window.__LONG_TASKS__ ? [...window.__LONG_TASKS__] : []
    );

    const tracePath = path.join(benchmarksDir, `chrome-trace-${phase}.json`);
    fs.writeFileSync(tracePath, JSON.stringify({ traceEvents }));

    const metrics = {
      phase,
      timestamp: new Date().toISOString(),
      bundle,
      network: {
        initialJsRequests: jsRequests.length,
        initialJsRawKb: Number((initialJsDecodedBytes / 1024).toFixed(2)),
        initialJsGzipKb: Number((initialJsTransferBytes / 1024).toFixed(2)),
        chunks: jsRequests,
      },
      lighthouse: {
        performanceScore: lighthouse.performanceScore,
        fcpMs: lighthouse.fcpMs,
        lcpMs: lighthouse.lcpMs,
        tbtMs: lighthouse.tbtMs,
        cls: lighthouse.cls,
        speedIndexMs: lighthouse.speedIndexMs,
        domSizeNodes: lighthouse.domSizeNodes,
        mainThreadWorkMs: lighthouse.mainThreadWorkMs,
        unusedJsBytes: lighthouse.unusedJsBytes,
        totalByteWeightKb: lighthouse.totalByteWeightKb,
      },
      initialMount: {
        totalDomNodes: initialSnapshot.totalDomNodes,
        tableRowDomNodes: initialSnapshot.tableRowDomNodes,
        jsHeapUsedMb,
        longTaskCount: initialSnapshot.longTasks.length,
        profiler: initialProfiler,
      },
      interactions: {
        searchTyping: {
          query: 'Jetson',
          wallClockMs: searchWallMs,
          matchedRowsInDom: searchData.matchedRowsInDom,
          longTaskCount: searchData.longTasks.length,
          profiler: searchProfiler,
        },
        singleRowFlag: {
          wallClockMs: flagWallMs,
          longTaskCount: flagData.longTasks.length,
          profiler: flagProfiler,
        },
        scroll: {
          ...scrollMetrics,
          longTaskCount: scrollLongTasks.length,
          longTasks: scrollLongTasks,
          traceFile: `docs/benchmarks/chrome-trace-${phase}.json`,
        },
      },
    };

    const metricsPath = path.join(benchmarksDir, `${phase}-metrics.json`);
    fs.writeFileSync(metricsPath, JSON.stringify(metrics, null, 2));

    // Screenshot 2 & 3: Official Lighthouse HTML report
    console.log('[Playwright] Capturing Lighthouse HD screenshots...');
    const lhPage = await context.newPage();
    await lhPage.goto(pathToFileURL(lighthouse.reportHtmlPath).href, {
      waitUntil: 'networkidle',
    });
    await lhPage.waitForTimeout(1400);
    await lhPage.screenshot({
      path: path.join(screenshotsDir, '02-lighthouse-overview.png'),
      fullPage: false,
    });

    await lhPage.evaluate(() => {
      const diag =
        document.querySelector('#diagnostics') ||
        document.querySelector('.lh-audit-group--diagnostics') ||
        Array.from(document.querySelectorAll('.lh-audit-group__title')).find((el) =>
          el.textContent?.toLowerCase().includes('diagnostics')
        );
      if (diag) diag.scrollIntoView({ behavior: 'instant', block: 'start' });
      else window.scrollTo(0, 760);
    });
    await lhPage.waitForTimeout(350);
    await lhPage.screenshot({
      path: path.join(screenshotsDir, '03-lighthouse-diagnostics.png'),
      fullPage: false,
    });
    await lhPage.close();

    // Screenshot 4: Official Rollup/Vite Bundle Visualizer treemap
    const statsHtmlPath = path.join(distDir, 'bundle-stats.html');
    if (fs.existsSync(statsHtmlPath)) {
      console.log('[Playwright] Capturing Bundle Visualizer treemap...');
      const vizPage = await context.newPage();
      await vizPage.goto(pathToFileURL(statsHtmlPath).href, {
        waitUntil: 'networkidle',
      });
      await vizPage.waitForTimeout(700);
      await vizPage.screenshot({
        path: path.join(screenshotsDir, '04-bundle-treemap.png'),
        fullPage: false,
      });
      await vizPage.close();
    } else {
      console.warn(`[Playwright] Warning: ${statsHtmlPath} not found; skipping treemap screenshot.`);
    }

    // Screenshot 5: Standalone Profiler & CDP breakdown dashboard generated from exact real metrics
    console.log('[Playwright] Capturing React Profiler & CDP breakdown...');
    const profilerHtmlPath = path.join(benchmarksDir, `profiler-report-${phase}.html`);
    fs.writeFileSync(profilerHtmlPath, buildProfilerReportHtml(metrics), 'utf8');
    const profPage = await context.newPage();
    await profPage.goto(pathToFileURL(profilerHtmlPath).href, {
      waitUntil: 'networkidle',
    });
    await profPage.waitForTimeout(300);
    await profPage.screenshot({
      path: path.join(screenshotsDir, '05-profiler-breakdown.png'),
      fullPage: false,
    });
    await profPage.close();

    await context.close();
    return metrics;
  } finally {
    await browser.close();
  }
}

async function runReactProfilerPass() {
  console.log('[Profiler] Building React profiling bundle (react-dom/profiling)...');
  const buildRes = spawnSync('cmd', ['/c', 'npx vite build'], {
    cwd: rootDir,
    env: { ...process.env, PROFILE: 'true', OUT_DIR: 'dist-profile', ANALYZE: 'false' },
    stdio: 'pipe',
    encoding: 'utf8',
    timeout: 120000,
  });
  if (buildRes.status !== 0) {
    console.error('[Profiler] Build stderr:', buildRes.stderr);
    throw new Error(`Profiling build failed with exit code ${buildRes.status}`);
  }

  console.log(`[Profiler] Starting preview server on port ${PROFILE_PORT}...`);
  const profServer = spawn(
    'cmd',
    ['/c', `npx vite preview --outDir dist-profile --port ${PROFILE_PORT} --strictPort --host 127.0.0.1`],
    {
      cwd: rootDir,
      stdio: 'ignore',
      windowsHide: true,
    }
  );

  let browser;
  try {
    await waitForServer(PROFILE_URL, 20000);
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox'],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    await page.goto(PROFILE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="logs-loaded"]', { timeout: 20000 });
    await page.waitForSelector('[data-testid="log-row"]', { timeout: 20000 });
    await page.waitForTimeout(350);

    const mountData = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
      };
    });

    await page.evaluate(() => window.__EDGEDROWSE_PROFILER__?.reset());
    const searchInput = page.locator('[data-testid="logs-search-input"]');
    const searchStart = Date.now();
    await searchInput.click();
    for (const ch of 'Jetson') {
      await page.keyboard.type(ch);
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(350);
    const searchWallMs = Date.now() - searchStart;
    const searchData = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
      };
    });

    await searchInput.fill('');
    await page.waitForTimeout(450);

    await page.evaluate(() => window.__EDGEDROWSE_PROFILER__?.reset());
    const flagStart = Date.now();
    await page.locator('[data-testid="flag-btn"]').first().click();
    await page.waitForTimeout(250);
    const flagWallMs = Date.now() - flagStart;
    const flagData = await page.evaluate(() => {
      const bridge = window.__EDGEDROWSE_PROFILER__;
      return {
        entries: bridge ? [...bridge.entries] : [],
        rowRenderCount: bridge ? bridge.rowRenderCount : 0,
      };
    });

    await context.close();
    return {
      mount: summarizeProfiler(mountData.entries, mountData.rowRenderCount),
      search: {
        profiler: summarizeProfiler(searchData.entries, searchData.rowRenderCount),
        wallClockMs: searchWallMs,
      },
      flag: {
        profiler: summarizeProfiler(flagData.entries, flagData.rowRenderCount),
        wallClockMs: flagWallMs,
      },
    };
  } finally {
    if (browser) await browser.close();
    killProcessTree(profServer.pid);
    try {
      fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
    } catch {
      // ignore cleanup
    }
  }
}

async function main() {
  const bundle = collectBundleMetrics();
  console.log(`[Bundle] ${bundle.jsChunkCount} JS chunk(s), total ${bundle.totalJsRawKb} KB raw / ${bundle.totalJsGzipKb} KB gzip`);

  console.log(`[Server] Starting vite preview on port ${PREVIEW_PORT}...`);
  const preview = spawn(
    'cmd',
    ['/c', `npx vite preview --port ${PREVIEW_PORT} --strictPort --host 127.0.0.1`],
    {
      cwd: rootDir,
      stdio: 'ignore',
      windowsHide: true,
    }
  );

  try {
    await waitForServer(PREVIEW_URL, 20000);
    const lighthouse = runLighthouse();
    console.log(
      `[Lighthouse] Score=${lighthouse.performanceScore}, FCP=${lighthouse.fcpMs}ms, LCP=${lighthouse.lcpMs}ms, TBT=${lighthouse.tbtMs}ms, CLS=${lighthouse.cls}`
    );

    const metrics = await runPlaywrightAndScreenshots(bundle, lighthouse);

    // Second pass using react-dom/profiling for authentic non-zero <React.Profiler> timings
    const profPass = await runReactProfilerPass();
    metrics.initialMount.profiler = profPass.mount;
    metrics.interactions.searchTyping.profiler = profPass.search.profiler;
    metrics.interactions.singleRowFlag.profiler = profPass.flag.profiler;

    const metricsPath = path.join(benchmarksDir, `${phase}-metrics.json`);
    fs.writeFileSync(metricsPath, JSON.stringify(metrics, null, 2));

    // Re-capture Screenshot 5 with the real React Profiler commit bars!
    const profilerHtmlPath = path.join(benchmarksDir, `profiler-report-${phase}.html`);
    fs.writeFileSync(profilerHtmlPath, buildProfilerReportHtml(metrics), 'utf8');
    const browser2 = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox'],
    });
    try {
      const ctx2 = await browser2.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
      });
      const profPage = await ctx2.newPage();
      await profPage.goto(pathToFileURL(profilerHtmlPath).href, { waitUntil: 'networkidle' });
      await profPage.waitForTimeout(300);
      await profPage.screenshot({
        path: path.join(screenshotsDir, '05-profiler-breakdown.png'),
        fullPage: false,
      });
      await ctx2.close();
    } finally {
      await browser2.close();
    }

    console.log(`[Done] Saved docs/benchmarks/${phase}-metrics.json and 5 HD screenshots in docs/screenshots/${phase}/`);
    console.log(
      JSON.stringify(
        {
          phase: metrics.phase,
          lighthouseScore: metrics.lighthouse.performanceScore,
          fcpMs: metrics.lighthouse.fcpMs,
          lcpMs: metrics.lighthouse.lcpMs,
          tbtMs: metrics.lighthouse.tbtMs,
          totalDomNodes: metrics.initialMount.totalDomNodes,
          tableRowDomNodes: metrics.initialMount.tableRowDomNodes,
          jsHeapUsedMb: metrics.initialMount.jsHeapUsedMb,
          initialJsRawKb: metrics.network.initialJsRawKb,
          initialJsGzipKb: metrics.network.initialJsGzipKb,
          initialJsRequests: metrics.network.initialJsRequests,
          initialMountActualMs: metrics.initialMount.profiler.totalActualDurationMs,
          initialMountCommits: metrics.initialMount.profiler.commitCount,
          searchTotalActualMs: metrics.interactions.searchTyping.profiler.totalActualDurationMs,
          searchRowRenders: metrics.interactions.searchTyping.profiler.rowRenderCount,
          flagActualMs: metrics.interactions.singleRowFlag.profiler.totalActualDurationMs,
          flagRowRenders: metrics.interactions.singleRowFlag.profiler.rowRenderCount,
          scrollAvgFps: metrics.interactions.scroll.avgFps,
          scrollLongTasks: metrics.interactions.scroll.longTaskCount,
        },
        null,
        2
      )
    );
  } finally {
    killProcessTree(preview.pid);
  }
}

main().catch((err) => {
  console.error('[Profile Error]', err);
  process.exit(1);
});
