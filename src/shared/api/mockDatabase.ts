import {
  DashboardSummary,
  DetectionSettings,
  DrowsinessAlert,
  EdgeModelId,
  EdgeModelSpec,
  EdgeNode,
  HourlyFatiguePoint,
  InferenceLogRecord,
  InferenceLogStatus,
  ResearcherProfile,
  ResearcherRole,
  StreamScenario,
  TelemetrySample,
} from '../types/domain';

export const EDGE_MODELS: Record<EdgeModelId, EdgeModelSpec> = {
  'TinyTCN-INT8': {
    id: 'TinyTCN-INT8',
    name: 'TinyTCN (INT8 Quantized)',
    architecture: 'Dilated Temporal Convolutional Net',
    quantization: 'INT8',
    avgLatencyMs: 5.8,
    memoryKb: 148,
    f1Score: 0.942,
    powerDrawMw: 620,
    description:
      'Causal dilated convolutions optimized for multi-channel EAR/EEG sliding windows on ARM/Jetson edge NPUs.',
  },
  '1D-CNN-FP16': {
    id: '1D-CNN-FP16',
    name: '1D-CNN MultiModal (FP16)',
    architecture: 'Depthwise Separable 1D-CNN',
    quantization: 'FP16',
    avgLatencyMs: 9.2,
    memoryKb: 312,
    f1Score: 0.924,
    powerDrawMw: 890,
    description:
      'Balanced spatial-temporal feature extractor fusing ocular PERCLOS and HRV RMSSD channels.',
  },
  'BiLSTM-Pruned': {
    id: 'BiLSTM-Pruned',
    name: 'BiLSTM Attention (40% Pruned)',
    architecture: 'Bidirectional LSTM + Temporal Attention',
    quantization: 'FP32-Pruned',
    avgLatencyMs: 16.5,
    memoryKb: 640,
    f1Score: 0.953,
    powerDrawMw: 1340,
    description:
      'Highest sequence recall for subtle gradual fatigue transitions; suited for Jetson Orin or Hailo accelerators.',
  },
  'MiniRocket-MCU': {
    id: 'MiniRocket-MCU',
    name: 'MiniRocket Kernel Transform',
    architecture: 'Deterministic Random Convolutional Kernels + Ridge',
    quantization: 'INT8-SIMD',
    avgLatencyMs: 3.4,
    memoryKb: 76,
    f1Score: 0.901,
    powerDrawMw: 240,
    description:
      'Ultra-low footprint time-series classifier designed for microcontroller-class ESP32-S3 and STM32N6 wearables.',
  },
};

export const INITIAL_EDGE_NODES: EdgeNode[] = [
  {
    id: 'EDGE-JETSON-01',
    name: 'Jetson Orin Nano #01',
    hardware: 'NVIDIA Jetson Orin Nano 8GB',
    vehicleOrRig: 'Long-Haul Freight Truck #14',
    subjectName: 'Operator A. Nurmagambetov',
    status: 'online',
    activeModel: 'TinyTCN-INT8',
    samplingRateHz: 30,
    batteryPct: 96,
    cpuLoadPct: 34,
    meanPerclos: 11.4,
    currentDrowsinessScore: 0.24,
    baselineEar: 0.31,
    lastSyncIso: new Date(Date.now() - 8_000).toISOString(),
  },
  {
    id: 'EDGE-RPI5-02',
    name: 'RPi 5 + Hailo-8L #02',
    hardware: 'Raspberry Pi 5 (Hailo-8L 13 TOPS)',
    vehicleOrRig: 'Intercity Night Coach #07',
    subjectName: 'Operator D. Kassymov',
    status: 'warning',
    activeModel: 'BiLSTM-Pruned',
    samplingRateHz: 30,
    batteryPct: 82,
    cpuLoadPct: 58,
    meanPerclos: 24.8,
    currentDrowsinessScore: 0.61,
    baselineEar: 0.29,
    lastSyncIso: new Date(Date.now() - 4_000).toISOString(),
  },
  {
    id: 'EDGE-ESP32S3-03',
    name: 'ESP32-S3 Wearable #03',
    hardware: 'ESP32-S3 Dual-Core SIMD (EOG + PPG)',
    vehicleOrRig: 'Wearable Smart-Glasses Rig B',
    subjectName: 'Subject S. Tolegen',
    status: 'critical',
    activeModel: 'MiniRocket-MCU',
    samplingRateHz: 50,
    batteryPct: 68,
    cpuLoadPct: 49,
    meanPerclos: 36.2,
    currentDrowsinessScore: 0.84,
    baselineEar: 0.3,
    lastSyncIso: new Date(Date.now() - 2_000).toISOString(),
  },
  {
    id: 'EDGE-CORAL-04',
    name: 'Coral Edge TPU #04',
    hardware: 'Google Coral Dev Board (4 TOPS)',
    vehicleOrRig: 'Autonomous Quarry Truck #03',
    subjectName: 'Operator K. Akhmetov',
    status: 'online',
    activeModel: '1D-CNN-FP16',
    samplingRateHz: 30,
    batteryPct: 91,
    cpuLoadPct: 41,
    meanPerclos: 13.9,
    currentDrowsinessScore: 0.31,
    baselineEar: 0.32,
    lastSyncIso: new Date(Date.now() - 12_000).toISOString(),
  },
  {
    id: 'EDGE-STM32N6-05',
    name: 'STM32N6 Cabin Lab #05',
    hardware: 'STM32N6 Neural-ART NPU',
    vehicleOrRig: 'AITU Driving Simulator Bench',
    subjectName: 'Subject M. Bekzat',
    status: 'online',
    activeModel: 'TinyTCN-INT8',
    samplingRateHz: 60,
    batteryPct: 100,
    cpuLoadPct: 27,
    meanPerclos: 9.5,
    currentDrowsinessScore: 0.19,
    baselineEar: 0.31,
    lastSyncIso: new Date(Date.now() - 15_000).toISOString(),
  },
];

export const INITIAL_ALERTS: DrowsinessAlert[] = [
  {
    id: 'ALT-1001',
    nodeId: 'EDGE-ESP32S3-03',
    nodeName: 'ESP32-S3 Wearable #03',
    timestamp: new Date(Date.now() - 110_000).toISOString(),
    severity: 'critical',
    metric: 'Drowsiness Score',
    observedValue: 0.84,
    thresholdValue: 0.68,
    message:
      'Sustained microsleep signature detected: EAR dropped below 0.17 for 2.4s while EEG Theta/Alpha spiked.',
    acknowledged: false,
  },
  {
    id: 'ALT-1002',
    nodeId: 'EDGE-RPI5-02',
    nodeName: 'RPi 5 + Hailo-8L #02',
    timestamp: new Date(Date.now() - 340_000).toISOString(),
    severity: 'warning',
    metric: 'PERCLOS (%)',
    observedValue: 26.4,
    thresholdValue: 25.0,
    message:
      'Sliding-window PERCLOS crossed 25% threshold on Night Coach #07; recommend auditory cabin chime.',
    acknowledged: false,
  },
  {
    id: 'ALT-1003',
    nodeId: 'EDGE-JETSON-01',
    nodeName: 'Jetson Orin Nano #01',
    timestamp: new Date(Date.now() - 900_000).toISOString(),
    severity: 'info',
    metric: 'Model Quantization',
    observedValue: 5.8,
    thresholdValue: 15.0,
    message:
      'Deployed TinyTCN-INT8 weights cleanly; mean edge inference latency stabilized at 5.8 ms.',
    acknowledged: true,
  },
];

export const INITIAL_SETTINGS: DetectionSettings = {
  drowsinessThreshold: 0.68,
  earThreshold: 0.21,
  perclosThreshold: 25,
  windowSizeSec: 30,
  enableEmaSmoothing: true,
  autoAlertOnStream: true,
};

export const HOURLY_TREND_SEED: HourlyFatiguePoint[] = [
  { hourLabel: '00:00', avgDrowsinessScore: 0.34, alertCount: 2, meanLatencyMs: 7.4 },
  { hourLabel: '02:00', avgDrowsinessScore: 0.49, alertCount: 5, meanLatencyMs: 7.6 },
  { hourLabel: '04:00', avgDrowsinessScore: 0.63, alertCount: 9, meanLatencyMs: 7.9 },
  { hourLabel: '06:00', avgDrowsinessScore: 0.44, alertCount: 4, meanLatencyMs: 7.3 },
  { hourLabel: '08:00', avgDrowsinessScore: 0.22, alertCount: 1, meanLatencyMs: 6.9 },
  { hourLabel: '10:00', avgDrowsinessScore: 0.19, alertCount: 0, meanLatencyMs: 6.8 },
  { hourLabel: '12:00', avgDrowsinessScore: 0.25, alertCount: 1, meanLatencyMs: 7.0 },
  { hourLabel: '14:00', avgDrowsinessScore: 0.38, alertCount: 3, meanLatencyMs: 7.2 },
  { hourLabel: '16:00', avgDrowsinessScore: 0.29, alertCount: 1, meanLatencyMs: 7.1 },
  { hourLabel: '18:00', avgDrowsinessScore: 0.33, alertCount: 2, meanLatencyMs: 7.2 },
  { hourLabel: '20:00', avgDrowsinessScore: 0.47, alertCount: 4, meanLatencyMs: 7.5 },
  { hourLabel: '22:00', avgDrowsinessScore: 0.56, alertCount: 6, meanLatencyMs: 7.8 },
];

export function createResearcherProfile(role: ResearcherRole): ResearcherProfile {
  const emailByRole: Record<ResearcherRole, string> = {
    'Lead ML Researcher': 'alexey.k@edgedrowse.io',
    'Fleet Safety Operator': 'daulet.s@edgedrowse.io',
    'Embedded Edge Engineer': 'timur.o@edgedrowse.io',
  };
  const nameByRole: Record<ResearcherRole, string> = {
    'Lead ML Researcher': 'Alexey Kairatov',
    'Fleet Safety Operator': 'Daulet Serikbay',
    'Embedded Edge Engineer': 'Timur Omarov',
  };

  return {
    id: `USR-${role.slice(0, 3).toUpperCase()}`,
    name: nameByRole[role],
    role,
    accessLevel: role === 'Fleet Safety Operator' ? 'user' : 'admin',
    organization: 'Edge Telemetry Team',
    thesisTrack: 'Fleet drowsiness & time-series signal monitoring',
    email: emailByRole[role],
    isAuthenticated: true,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function pseudoNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

export function generateSingleSample(
  node: EdgeNode,
  elapsedSec: number,
  scenario: StreamScenario,
  prevEarFiltered: number,
  nowMs: number
): TelemetrySample {
  const model = EDGE_MODELS[node.activeModel];
  const baseEar = node.baselineEar || 0.31;
  const n1 = pseudoNoise(elapsedSec + node.id.length * 7);
  const n2 = pseudoNoise(elapsedSec * 1.7 + 19);

  let fatigueFactor = 0.18;
  if (scenario === 'nominal') {
    fatigueFactor = 0.16 + 0.08 * Math.sin(elapsedSec / 9);
  } else if (scenario === 'gradual_fatigue') {
    const progress = clamp((elapsedSec % 60) / 50, 0, 1);
    fatigueFactor = 0.18 + 0.68 * progress + 0.05 * Math.sin(elapsedSec / 4);
  } else if (scenario === 'microsleep_burst') {
    const phase = elapsedSec % 24;
    const isBurst = phase >= 11 && phase <= 16;
    fatigueFactor = isBurst ? 0.88 : 0.28 + 0.08 * Math.sin(elapsedSec / 5);
  } else if (scenario === 'sensor_noise') {
    fatigueFactor = 0.32 + 0.22 * Math.sin(elapsedSec / 6) + n2 * 0.35;
  }

  // Incorporate node baseline tendency slightly for initial fetch realism
  if (node.status === 'critical' && scenario === 'nominal') {
    fatigueFactor = clamp(fatigueFactor + 0.45, 0, 0.96);
  } else if (node.status === 'warning' && scenario === 'nominal') {
    fatigueFactor = clamp(fatigueFactor + 0.28, 0, 0.92);
  }

  const noiseAmp = scenario === 'sensor_noise' ? 0.065 : 0.018;
  // Simulate periodic natural blinks every ~9s
  const naturalBlink = elapsedSec % 9 === 0 ? -0.09 : 0;

  const rawEar = clamp(
    baseEar * (1 - 0.52 * clamp(fatigueFactor, 0, 1)) + naturalBlink + n1 * noiseAmp,
    0.09,
    0.39
  );

  // Exponential Moving Average (EMA) filter for signal denoising
  const alpha = 0.35;
  const earFiltered = Number((alpha * rawEar + (1 - alpha) * prevEarFiltered).toFixed(3));

  const perclos = Number(
    clamp(8 + fatigueFactor * 42 + n2 * 4.5, 2, 72).toFixed(1)
  );
  const headPitchDeg = Number(
    clamp(-2 + fatigueFactor * 18 + n1 * 3.2, -8, 28).toFixed(1)
  );
  const hrvRmssdMs = Number(
    clamp(44 - fatigueFactor * 16 + n2 * 4.2, 16, 68).toFixed(1)
  );
  const eegThetaAlphaRatio = Number(
    clamp(0.82 + fatigueFactor * 1.35 + n1 * 0.18, 0.55, 2.75).toFixed(2)
  );

  const drowsinessScore = Number(
    clamp(
      0.42 * (1 - rawEar / baseEar) +
        0.33 * (perclos / 50) +
        0.25 * ((eegThetaAlphaRatio - 0.8) / 1.5),
      0.04,
      0.98
    ).toFixed(3)
  );

  const inferenceLatencyMs = Number(
    clamp(model.avgLatencyMs + n2 * 1.8, 1.8, 30).toFixed(2)
  );

  const isMicrosleep = rawEar < 0.185 && drowsinessScore >= 0.68;

  return {
    timestamp: new Date(nowMs).toLocaleTimeString('en-GB', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    elapsedSec,
    ear: Number(rawEar.toFixed(3)),
    earFiltered,
    perclos,
    headPitchDeg,
    hrvRmssdMs,
    eegThetaAlphaRatio,
    drowsinessScore,
    inferenceLatencyMs,
    isMicrosleep,
  };
}

export function generateTimeSeriesWindow(
  node: EdgeNode,
  count: number,
  scenario: StreamScenario,
  startSec = 0
): TelemetrySample[] {
  const samples: TelemetrySample[] = [];
  let prevFiltered = node.baselineEar || 0.31;
  const baseTime = Date.now() - count * 1000;

  for (let i = 0; i < count; i += 1) {
    const sample = generateSingleSample(
      node,
      startSec + i,
      scenario,
      prevFiltered,
      baseTime + i * 1000
    );
    prevFiltered = sample.earFiltered;
    samples.push(sample);
  }

  return samples;
}

export function buildInitialDashboardSummary(): DashboardSummary {
  return {
    totalEdgeSamplesToday: 1_482_900,
    modelAccuracyPct: 94.2,
    hourlyTrend: HOURLY_TREND_SEED,
    modelBenchmarks: Object.values(EDGE_MODELS),
  };
}

const REFERENCE_ANCHOR_MS = Date.UTC(2026, 11, 20, 12, 0, 0);
const LOG_SCENARIOS: StreamScenario[] = [
  'nominal',
  'gradual_fatigue',
  'microsleep_burst',
  'sensor_noise',
];
const LOG_MODEL_IDS: EdgeModelId[] = [
  'TinyTCN-INT8',
  '1D-CNN-FP16',
  'BiLSTM-Pruned',
  'MiniRocket-MCU',
];

function unitNoise(seed: number): number {
  return pseudoNoise(seed) + 0.5;
}

export function generateInferenceLogsDataset(count = 3000): InferenceLogRecord[] {
  const records: InferenceLogRecord[] = new Array(count);
  const spanMs = 72 * 3600 * 1000;
  const stepMs = spanMs / Math.max(1, count);

  for (let i = 0; i < count; i += 1) {
    const node = INITIAL_EDGE_NODES[(i + Math.floor(unitNoise(i * 1.19 + 3) * 5)) % INITIAL_EDGE_NODES.length];
    const modelId = LOG_MODEL_IDS[(i + Math.floor(unitNoise(i * 2.07 + 5) * 4)) % LOG_MODEL_IDS.length];
    const model = EDGE_MODELS[modelId];
    const uSev = unitNoise(i * 3.13 + 7.1);
    const n1 = pseudoNoise(i * 4.71 + 13.9);
    const n2 = pseudoNoise(i * 5.39 + 21.3);

    let fatigueFactor: number;
    let scenario: StreamScenario;
    if (uSev >= 0.86) {
      // ~14% critical
      fatigueFactor = clamp(0.76 + unitNoise(i * 6.1 + 1.2) * 0.22, 0.72, 0.99);
      scenario = unitNoise(i * 1.7 + 9) > 0.35 ? 'microsleep_burst' : 'gradual_fatigue';
    } else if (uSev >= 0.62) {
      // ~24% warning
      fatigueFactor = clamp(0.46 + unitNoise(i * 6.1 + 2.4) * 0.24, 0.44, 0.74);
      scenario = unitNoise(i * 2.3 + 4) > 0.4 ? 'gradual_fatigue' : 'sensor_noise';
    } else {
      // ~62% nominal
      fatigueFactor = clamp(0.08 + unitNoise(i * 6.1 + 3.8) * 0.30, 0.06, 0.40);
      scenario = LOG_SCENARIOS[i % 10 === 0 ? 3 : 0];
    }

    const baseEar = node.baselineEar || 0.31;
    const ear = Number(clamp(baseEar * (1 - 0.54 * fatigueFactor) + n1 * 0.02, 0.09, 0.39).toFixed(3));
    const perclos = Number(clamp(6 + fatigueFactor * 46 + n2 * 4.2, 2, 74).toFixed(1));
    const headPitchDeg = Number(clamp(-2 + fatigueFactor * 20 + n1 * 3.5, -8, 29).toFixed(1));
    const hrvRmssdMs = Number(clamp(48 - fatigueFactor * 20 + n2 * 4.8, 15, 70).toFixed(1));
    const eegThetaAlphaRatio = Number(clamp(0.75 + fatigueFactor * 1.48 + n1 * 0.16, 0.52, 2.85).toFixed(2));

    const drowsinessScore = Number(
      clamp(
        0.4 * (1 - ear / baseEar) +
          0.35 * (perclos / 52) +
          0.25 * ((eegThetaAlphaRatio - 0.75) / 1.55),
        0.04,
        0.99
      ).toFixed(3)
    );

    const status: InferenceLogStatus =
      drowsinessScore >= 0.68 ? 'critical' : drowsinessScore >= 0.42 ? 'warning' : 'nominal';

    const inferenceLatencyMs = Number(
      clamp(model.avgLatencyMs + n2 * 2.6 + (status === 'critical' ? 0.6 : 0), 1.6, 28).toFixed(2)
    );

    const isMicrosleep = status === 'critical' && ear < 0.195 && unitNoise(i * 7.3 + 2) > 0.32;
    const flagged = (i % 25 === 3) || (isMicrosleep && i % 7 === 0);
    const tsMs = Math.round(REFERENCE_ANCHOR_MS - (count - 1 - i) * stepMs);

    records[i] = {
      id: `LOG-${String(i + 1).padStart(4, '0')}`,
      sequence: i + 1,
      timestamp: new Date(tsMs).toISOString(),
      nodeId: node.id,
      nodeName: node.name,
      vehicleOrRig: node.vehicleOrRig,
      subjectName: node.subjectName,
      modelId,
      scenario,
      ear,
      perclos,
      headPitchDeg,
      hrvRmssdMs,
      eegThetaAlphaRatio,
      drowsinessScore,
      inferenceLatencyMs,
      isMicrosleep,
      status,
      flagged,
    };
  }

  return records;
}
