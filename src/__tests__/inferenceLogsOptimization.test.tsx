import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createAppStore } from '@/app/store';
import { InferenceLogsPresenter } from '@/features/inferenceLogs/components/InferenceLogsPresenter';
import {
  fetchInferenceLogsAsync,
  toggleLogFlag,
} from '@/features/inferenceLogs/model/inferenceLogsSlice';
import {
  EdgeApiService,
  generateInferenceLogsDataset,
  INITIAL_EDGE_NODES,
} from '@/shared';

describe('Inference Logs Optimization (Task 2 & 3)', () => {
  it('loads 3,000 deterministic inference log records and preserves object identity on single-row flag toggle', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const store = createAppStore(api);

    expect(store.getState().inferenceLogs.status).toBe('idle');
    const pending = store.dispatch(fetchInferenceLogsAsync());
    expect(store.getState().inferenceLogs.status).toBe('loading');
    await pending;

    const loaded = store.getState().inferenceLogs;
    expect(loaded.status).toBe('succeeded');
    expect(loaded.records).toHaveLength(3000);

    const beforeRecords = loaded.records;
    const targetId = beforeRecords[0].id;
    const beforeFlag = beforeRecords[0].flagged;

    store.dispatch(toggleLogFlag(targetId));
    const afterRecords = store.getState().inferenceLogs.records;

    expect(afterRecords[0].flagged).toBe(!beforeFlag);
    expect(afterRecords[0]).not.toBe(beforeRecords[0]);
    // Untouched records retain reference identity so React.memo skips re-rendering them
    expect(afterRecords[1]).toBe(beforeRecords[1]);
    expect(afterRecords[2999]).toBe(beforeRecords[2999]);
  });

  it('virtualizes 3,000 rows in the DOM, filters via search, and fires onToggleFlag', async () => {
    const records = generateInferenceLogsDataset(3000);
    const onToggleFlag = vi.fn();
    const onClearAllFlags = vi.fn();
    const onInspectNode = vi.fn();
    const onRefresh = vi.fn();

    render(
      <InferenceLogsPresenter
        records={records}
        nodes={INITIAL_EDGE_NODES}
        onToggleFlag={onToggleFlag}
        onClearAllFlags={onClearAllFlags}
        onInspectNode={onInspectNode}
        onRefresh={onRefresh}
      />
    );

    const mountedRows = screen.getAllByTestId('log-row');
    expect(mountedRows.length).toBeGreaterThan(0);
    expect(mountedRows.length).toBeLessThan(40);
    // Header subheading confirms all 3,000 records are in the dataset
    expect(screen.getByTestId('logs-loaded')).toHaveTextContent(/3[,\s\u00a0]000/);

    // Click flag button on the top visible row (sorted desc by sequence => LOG-3000)
    const flagBtns = screen.getAllByTestId('flag-btn');
    fireEvent.click(flagBtns[0]);
    expect(onToggleFlag).toHaveBeenCalledTimes(1);
    expect(onToggleFlag).toHaveBeenCalledWith('LOG-3000');

    // Search narrows matched records accurately
    const searchInput = screen.getByTestId('logs-search-input');
    fireEvent.change(searchInput, { target: { value: 'LOG-0042' } });
    await waitFor(() => {
      const filteredRows = screen.getAllByTestId('log-row');
      expect(filteredRows).toHaveLength(1);
      expect(filteredRows[0]).toHaveTextContent('LOG-0042');
    });
  });
});
