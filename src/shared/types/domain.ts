export type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export type EdgeModelId =
  | 'TinyTCN-INT8'
  | '1D-CNN-FP16'
  | 'BiLSTM-Pruned'
  | 'MiniRocket-MCU';

export type EdgeNodeStatus = 'online' | 'warning' | 'critical' | 'offline';

export type StreamScenario =
  | 'nominal'
  | 'gradual_fatigue'
  | 'microsleep_burst'
  | 'sensor_noise';

export type ResearcherRole =
  | 'Lead ML Researcher'
  | 'Fleet Safety Operator'
  | 'Embedded Edge Engineer';

export interface EdgeModelSpec {
  id: EdgeModelId;
  name: string;
  architecture: string;
  quantization: 'INT8' | 'FP16' | 'FP32-Pruned' | 'INT8-SIMD';
  avgLatencyMs: number;
  memoryKb: number;
  f1Score: number;
  powerDrawMw: number;
  description: string;
}

export interface EdgeNode {
  id: string;
  name: string;
  hardware: string;
  vehicleOrRig: string;
  subjectName: string;
  status: EdgeNodeStatus;
  activeModel: EdgeModelId;
  samplingRateHz: number;
  batteryPct: number;
  cpuLoadPct: number;
  meanPerclos: number;
  currentDrowsinessScore: number;
  baselineEar: number;
  lastSyncIso: string;
}

export interface TelemetrySample {
  timestamp: string;
  elapsedSec: number;
  ear: number;
  earFiltered: number;
  perclos: number;
  headPitchDeg: number;
  hrvRmssdMs: number;
  eegThetaAlphaRatio: number;
  drowsinessScore: number;
  inferenceLatencyMs: number;
  isMicrosleep: boolean;
}

export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface DrowsinessAlert {
  id: string;
  nodeId: string;
  nodeName: string;
  timestamp: string;
  severity: AlertSeverity;
  metric: string;
  observedValue: number;
  thresholdValue: number;
  message: string;
  acknowledged: boolean;
}

export interface DetectionSettings {
  drowsinessThreshold: number;
  earThreshold: number;
  perclosThreshold: number;
  windowSizeSec: 15 | 30 | 60;
  enableEmaSmoothing: boolean;
  autoAlertOnStream: boolean;
}

export interface ApiSimulationConfig {
  latencyMs: number;
  simulateError: boolean;
}

export type AccessLevel = 'admin' | 'user';

export interface ResearcherProfile {
  id: string;
  name: string;
  role: ResearcherRole;
  accessLevel: AccessLevel;
  organization: string;
  thesisTrack: string;
  email: string;
  isAuthenticated: boolean;
}

export interface HourlyFatiguePoint {
  hourLabel: string;
  avgDrowsinessScore: number;
  alertCount: number;
  meanLatencyMs: number;
}

export interface DashboardSummary {
  totalEdgeSamplesToday: number;
  modelAccuracyPct: number;
  hourlyTrend: HourlyFatiguePoint[];
  modelBenchmarks: EdgeModelSpec[];
}

export interface CreateEdgeNodePayload {
  name: string;
  hardware: string;
  vehicleOrRig: string;
  subjectName: string;
  activeModel: EdgeModelId;
  samplingRateHz: number;
}

export interface CreateAlertPayload {
  nodeId: string;
  nodeName: string;
  severity: AlertSeverity;
  metric: string;
  observedValue: number;
  thresholdValue: number;
  message: string;
}

export type InferenceLogStatus = 'nominal' | 'warning' | 'critical';

export type InferenceLogSortField =
  | 'sequence'
  | 'drowsinessScore'
  | 'perclos'
  | 'inferenceLatencyMs'
  | 'ear';

export type SortDirection = 'asc' | 'desc';

export interface InferenceLogRecord {
  id: string;
  sequence: number;
  timestamp: string;
  nodeId: string;
  nodeName: string;
  vehicleOrRig: string;
  subjectName: string;
  modelId: EdgeModelId;
  scenario: StreamScenario;
  ear: number;
  perclos: number;
  headPitchDeg: number;
  hrvRmssdMs: number;
  eegThetaAlphaRatio: number;
  drowsinessScore: number;
  inferenceLatencyMs: number;
  isMicrosleep: boolean;
  status: InferenceLogStatus;
  flagged: boolean;
}
