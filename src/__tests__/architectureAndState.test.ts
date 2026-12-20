import { describe, expect, it } from 'vitest';
import { createAppStore } from '@/app/store';
import {
  acknowledgeAlertAsync,
  fetchAlertsAndSettingsAsync,
  pushRealtimeAlert,
  selectUnreadAlertsCount,
  updateSettingsLocal,
} from '@/features/alertsSettings';
import { loginResearcherAsync } from '@/features/auth';
import { fetchDashboardAsync } from '@/features/dashboard';
import {
  deployNodeModelAsync,
  fetchEdgeNodesAsync,
  selectEdgeNode,
  selectFleetMeanLatencyMs,
  selectSelectedEdgeNode,
} from '@/features/edgeNodes';
import { fetchTelemetryAsync } from '@/features/telemetry';
import {
  computeSlidingWindowMetrics,
  EdgeApiService,
  INITIAL_EDGE_NODES,
  INITIAL_SETTINGS,
  generateTimeSeriesWindow,
} from '@/shared';

describe('EdgeDrowse Modular Architecture & Async State Management', () => {
  it('transitions async thunks from idle -> loading -> succeeded via injected API', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 10, simulateError: false });
    const store = createAppStore(api);

    expect(store.getState().edgeNodes.status).toBe('idle');

    const pendingNodes = store.dispatch(fetchEdgeNodesAsync());
    expect(store.getState().edgeNodes.status).toBe('loading');
    await pendingNodes;

    expect(store.getState().edgeNodes.status).toBe('succeeded');
    expect(store.getState().edgeNodes.nodes.length).toBeGreaterThanOrEqual(5);

    await store.dispatch(fetchDashboardAsync());
    expect(store.getState().dashboard.status).toBe('succeeded');
    expect(store.getState().dashboard.summary?.modelBenchmarks.length).toBe(4);

    await store.dispatch(
      fetchTelemetryAsync({
        nodeId: 'EDGE-ESP32S3-03',
        windowSec: 30,
        scenario: 'gradual_fatigue',
      })
    );
    expect(store.getState().telemetry.status).toBe('succeeded');
    expect(store.getState().telemetry.samples).toHaveLength(30);
  });

  it('handles HTTP 503 failure (loading -> failed) and recovers cleanly on retry', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 10, simulateError: true });
    const store = createAppStore(api);

    await store.dispatch(fetchEdgeNodesAsync());
    expect(store.getState().edgeNodes.status).toBe('failed');
    expect(store.getState().edgeNodes.error).toContain('HTTP 503');

    // Recover by disabling simulated error and retrying
    api.setSimulationConfig({ simulateError: false });
    await store.dispatch(fetchEdgeNodesAsync());
    expect(store.getState().edgeNodes.status).toBe('succeeded');
    expect(store.getState().edgeNodes.error).toBeNull();
  });

  it('coordinates cross-feature state: model deployment, threshold updates, and unread alerts', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const store = createAppStore(api);

    await Promise.all([
      store.dispatch(fetchEdgeNodesAsync()),
      store.dispatch(fetchAlertsAndSettingsAsync()),
    ]);

    const initialMeanLatency = selectFleetMeanLatencyMs(store.getState());

    // Deploy heavier BiLSTM-Pruned model onto EDGE-JETSON-01 (replaces TinyTCN-INT8)
    await store.dispatch(
      deployNodeModelAsync({ nodeId: 'EDGE-JETSON-01', modelId: 'BiLSTM-Pruned' })
    );
    const updatedMeanLatency = selectFleetMeanLatencyMs(store.getState());
    expect(updatedMeanLatency).toBeGreaterThan(initialMeanLatency);

    // Select node and verify selector
    store.dispatch(selectEdgeNode('EDGE-JETSON-01'));
    expect(selectSelectedEdgeNode(store.getState())?.activeModel).toBe('BiLSTM-Pruned');

    // Push a real-time alert and verify unread badge count increments & decrements on ack
    const beforeUnread = selectUnreadAlertsCount(store.getState());
    store.dispatch(
      pushRealtimeAlert({
        id: 'ALT-TEST-99',
        nodeId: 'EDGE-JETSON-01',
        nodeName: 'Jetson Orin Nano #01',
        timestamp: new Date().toISOString(),
        severity: 'critical',
        metric: 'Drowsiness Score',
        observedValue: 0.91,
        thresholdValue: 0.68,
        message: 'Test microsleep alert',
        acknowledged: false,
      })
    );
    expect(selectUnreadAlertsCount(store.getState())).toBe(beforeUnread + 1);

    await store.dispatch(acknowledgeAlertAsync('ALT-TEST-99'));
    expect(selectUnreadAlertsCount(store.getState())).toBe(beforeUnread);

    // Update threshold locally and confirm slice reflects new cutoff
    store.dispatch(updateSettingsLocal({ drowsinessThreshold: 0.55, windowSizeSec: 15 }));
    expect(store.getState().alertsSettings.settings.drowsinessThreshold).toBe(0.55);
    expect(store.getState().alertsSettings.settings.windowSizeSec).toBe(15);
  });

  it('computes accurate sliding-window EMA, PERCLOS, p95 latency, and threshold breaches', () => {
    const node = INITIAL_EDGE_NODES[2];
    const samples = generateTimeSeriesWindow(node, 45, 'microsleep_burst', 0);

    const strictMetrics = computeSlidingWindowMetrics(samples, {
      ...INITIAL_SETTINGS,
      windowSizeSec: 30,
      drowsinessThreshold: 0.5,
    });
    const relaxedMetrics = computeSlidingWindowMetrics(samples, {
      ...INITIAL_SETTINGS,
      windowSizeSec: 15,
      drowsinessThreshold: 0.99,
      earThreshold: 0.05,
    });

    expect(strictMetrics.windowSamples).toHaveLength(30);
    expect(strictMetrics.emaSeries).toHaveLength(30);
    expect(strictMetrics.p95LatencyMs).toBeGreaterThan(0);
    expect(strictMetrics.thresholdBreachCount).toBeGreaterThanOrEqual(
      relaxedMetrics.thresholdBreachCount
    );
  });

  it('assigns distinct Admin and User access levels across authenticated roles', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const store = createAppStore(api);

    await store.dispatch(loginResearcherAsync('Lead ML Researcher'));
    expect(store.getState().auth.profile.accessLevel).toBe('admin');

    await store.dispatch(loginResearcherAsync('Fleet Safety Operator'));
    expect(store.getState().auth.profile.accessLevel).toBe('user');
  });
});
