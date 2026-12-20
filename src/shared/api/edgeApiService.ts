import {
  ApiSimulationConfig,
  CreateAlertPayload,
  CreateEdgeNodePayload,
  DashboardSummary,
  DetectionSettings,
  DrowsinessAlert,
  EdgeModelId,
  EdgeNode,
  InferenceLogRecord,
  ResearcherProfile,
  ResearcherRole,
  StreamScenario,
  TelemetrySample,
} from '../types/domain';
import {
  buildInitialDashboardSummary,
  createResearcherProfile,
  EDGE_MODELS,
  generateInferenceLogsDataset,
  generateTimeSeriesWindow,
  INITIAL_ALERTS,
  INITIAL_EDGE_NODES,
  INITIAL_SETTINGS,
} from './mockDatabase';

export interface IEdgeApiService {
  getSimulationConfig(): ApiSimulationConfig;
  setSimulationConfig(patch: Partial<ApiSimulationConfig>): ApiSimulationConfig;
  loginResearcher(role: ResearcherRole): Promise<ResearcherProfile>;
  updateProfile(patch: Partial<ResearcherProfile>): Promise<ResearcherProfile>;
  fetchDashboardSummary(): Promise<DashboardSummary>;
  fetchEdgeNodes(): Promise<EdgeNode[]>;
  deployModelToNode(nodeId: string, modelId: EdgeModelId): Promise<EdgeNode>;
  calibrateEdgeNode(nodeId: string): Promise<EdgeNode>;
  createEdgeNode(payload: CreateEdgeNodePayload): Promise<EdgeNode>;
  fetchTelemetrySeries(
    nodeId: string,
    windowSec: number,
    scenario: StreamScenario
  ): Promise<TelemetrySample[]>;
  fetchInferenceLogs(): Promise<InferenceLogRecord[]>;
  fetchAlerts(): Promise<DrowsinessAlert[]>;
  acknowledgeAlert(alertId: string): Promise<string>;
  acknowledgeAllAlerts(): Promise<void>;
  createAlert(payload: CreateAlertPayload): Promise<DrowsinessAlert>;
  fetchSettings(): Promise<DetectionSettings>;
  updateSettings(settings: DetectionSettings): Promise<DetectionSettings>;
}

export class EdgeApiService implements IEdgeApiService {
  private simulationConfig: ApiSimulationConfig = {
    latencyMs: 450,
    simulateError: false,
  };

  private nodes: EdgeNode[] = INITIAL_EDGE_NODES.map((n) => ({ ...n }));
  private alerts: DrowsinessAlert[] = INITIAL_ALERTS.map((a) => ({ ...a }));
  private settings: DetectionSettings = { ...INITIAL_SETTINGS };
  private profile: ResearcherProfile = createResearcherProfile('Lead ML Researcher');
  private inferenceLogs: InferenceLogRecord[] = generateInferenceLogsDataset(3000);

  public getSimulationConfig(): ApiSimulationConfig {
    return { ...this.simulationConfig };
  }

  public setSimulationConfig(patch: Partial<ApiSimulationConfig>): ApiSimulationConfig {
    this.simulationConfig = {
      ...this.simulationConfig,
      ...patch,
    };
    return this.getSimulationConfig();
  }

  public resetMockState(): void {
    this.simulationConfig = { latencyMs: 320, simulateError: false };
    this.nodes = INITIAL_EDGE_NODES.map((n) => ({ ...n }));
    this.alerts = INITIAL_ALERTS.map((a) => ({ ...a }));
    this.settings = { ...INITIAL_SETTINGS };
    this.profile = createResearcherProfile('Lead ML Researcher');
    this.inferenceLogs = generateInferenceLogsDataset(3000);
  }

  private async simulateNetwork(): Promise<void> {
    if (this.simulationConfig.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulationConfig.latencyMs));
    }
    if (this.simulationConfig.simulateError) {
      throw new Error(
        'Edge Telemetry Gateway Error (HTTP 503): Simulated REST API failure is enabled.'
      );
    }
  }

  public async loginResearcher(role: ResearcherRole): Promise<ResearcherProfile> {
    await this.simulateNetwork();
    this.profile = createResearcherProfile(role);
    return { ...this.profile };
  }

  public async updateProfile(patch: Partial<ResearcherProfile>): Promise<ResearcherProfile> {
    await this.simulateNetwork();
    this.profile = { ...this.profile, ...patch };
    return { ...this.profile };
  }

  public async fetchDashboardSummary(): Promise<DashboardSummary> {
    await this.simulateNetwork();
    const summary = buildInitialDashboardSummary();
    return {
      ...summary,
      hourlyTrend: summary.hourlyTrend.map((p) => ({ ...p })),
      modelBenchmarks: summary.modelBenchmarks.map((m) => ({ ...m })),
    };
  }

  public async fetchEdgeNodes(): Promise<EdgeNode[]> {
    await this.simulateNetwork();
    return this.nodes.map((n) => ({ ...n }));
  }

  public async deployModelToNode(nodeId: string, modelId: EdgeModelId): Promise<EdgeNode> {
    await this.simulateNetwork();
    const idx = this.nodes.findIndex((n) => n.id === nodeId);
    if (idx === -1) {
      throw new Error(`Edge node ${nodeId} not found.`);
    }
    const model = EDGE_MODELS[modelId];
    const updated: EdgeNode = {
      ...this.nodes[idx],
      activeModel: modelId,
      cpuLoadPct: Math.min(92, Math.max(18, Math.round(model.avgLatencyMs * 3.8))),
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes[idx] = updated;
    return { ...updated };
  }

  public async calibrateEdgeNode(nodeId: string): Promise<EdgeNode> {
    await this.simulateNetwork();
    const idx = this.nodes.findIndex((n) => n.id === nodeId);
    if (idx === -1) {
      throw new Error(`Edge node ${nodeId} not found.`);
    }
    const updated: EdgeNode = {
      ...this.nodes[idx],
      status: 'online',
      meanPerclos: 10.2,
      currentDrowsinessScore: 0.18,
      baselineEar: 0.31,
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes[idx] = updated;
    return { ...updated };
  }

  public async createEdgeNode(payload: CreateEdgeNodePayload): Promise<EdgeNode> {
    await this.simulateNetwork();
    const newNode: EdgeNode = {
      id: `EDGE-NODE-${String(this.nodes.length + 1).padStart(2, '0')}`,
      name: payload.name,
      hardware: payload.hardware,
      vehicleOrRig: payload.vehicleOrRig,
      subjectName: payload.subjectName,
      status: 'online',
      activeModel: payload.activeModel,
      samplingRateHz: payload.samplingRateHz,
      batteryPct: 100,
      cpuLoadPct: Math.round(EDGE_MODELS[payload.activeModel].avgLatencyMs * 3.6),
      meanPerclos: 9.8,
      currentDrowsinessScore: 0.21,
      baselineEar: 0.31,
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes = [newNode, ...this.nodes];
    return { ...newNode };
  }

  public async fetchTelemetrySeries(
    nodeId: string,
    windowSec: number,
    scenario: StreamScenario
  ): Promise<TelemetrySample[]> {
    await this.simulateNetwork();
    const node = this.nodes.find((n) => n.id === nodeId) ?? this.nodes[0];
    return generateTimeSeriesWindow(node, windowSec, scenario, 0);
  }

  public async fetchInferenceLogs(): Promise<InferenceLogRecord[]> {
    await this.simulateNetwork();
    return this.inferenceLogs.map((r) => ({ ...r }));
  }

  public async fetchAlerts(): Promise<DrowsinessAlert[]> {
    await this.simulateNetwork();
    return this.alerts.map((a) => ({ ...a }));
  }

  public async acknowledgeAlert(alertId: string): Promise<string> {
    await this.simulateNetwork();
    this.alerts = this.alerts.map((a) =>
      a.id === alertId ? { ...a, acknowledged: true } : a
    );
    return alertId;
  }

  public async acknowledgeAllAlerts(): Promise<void> {
    await this.simulateNetwork();
    this.alerts = this.alerts.map((a) => ({ ...a, acknowledged: true }));
  }

  public async createAlert(payload: CreateAlertPayload): Promise<DrowsinessAlert> {
    await this.simulateNetwork();
    const alert: DrowsinessAlert = {
      id: `ALT-${Math.floor(1000 + Math.random() * 9000)}`,
      ...payload,
      timestamp: new Date().toISOString(),
      acknowledged: false,
    };
    this.alerts = [alert, ...this.alerts];
    return { ...alert };
  }

  public async fetchSettings(): Promise<DetectionSettings> {
    await this.simulateNetwork();
    return { ...this.settings };
  }

  public async updateSettings(settings: DetectionSettings): Promise<DetectionSettings> {
    await this.simulateNetwork();
    this.settings = { ...settings };
    return { ...this.settings };
  }
}

export const edgeApiService = new EdgeApiService();
