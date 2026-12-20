export interface ProfilerCommitEntry {
  id: string;
  phase: 'mount' | 'update' | 'nested-update';
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
}

export interface EdgeDrowseProfilerBridge {
  entries: ProfilerCommitEntry[];
  rowRenderCount: number;
  reset: () => void;
}

declare global {
  interface Window {
    __EDGEDROWSE_PROFILER__?: EdgeDrowseProfilerBridge;
  }
}

function getBridge(): EdgeDrowseProfilerBridge | null {
  if (typeof window === 'undefined') return null;
  if (!window.__EDGEDROWSE_PROFILER__) {
    const bridge: EdgeDrowseProfilerBridge = {
      entries: [],
      rowRenderCount: 0,
      reset() {
        bridge.entries.length = 0;
        bridge.rowRenderCount = 0;
      },
    };
    window.__EDGEDROWSE_PROFILER__ = bridge;
  }
  return window.__EDGEDROWSE_PROFILER__;
}

export function recordProfilerRender(
  id: string,
  phase: 'mount' | 'update' | 'nested-update',
  actualDuration: number,
  baseDuration: number,
  startTime: number,
  commitTime: number
): void {
  const bridge = getBridge();
  if (!bridge) return;
  bridge.entries.push({
    id,
    phase,
    actualDuration: Number(actualDuration.toFixed(3)),
    baseDuration: Number(baseDuration.toFixed(3)),
    startTime: Number(startTime.toFixed(3)),
    commitTime: Number(commitTime.toFixed(3)),
  });
}

export function incrementRowRenderCount(): void {
  const bridge = getBridge();
  if (!bridge) return;
  bridge.rowRenderCount += 1;
}
