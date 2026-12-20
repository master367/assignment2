import { useMemo } from 'react';
import { DetectionSettings, TelemetrySample } from '../types/domain';

export interface SlidingWindowMetrics {
  windowSamples: TelemetrySample[];
  meanEar: number;
  meanPerclos: number;
  peakDrowsinessScore: number;
  p95LatencyMs: number;
  thresholdBreachCount: number;
  microsleepCount: number;
  emaSeries: TelemetrySample[];
}

export function computeSlidingWindowMetrics(
  samples: TelemetrySample[],
  settings: DetectionSettings
): SlidingWindowMetrics {
  const windowSamples = samples.slice(-settings.windowSizeSec);

  if (windowSamples.length === 0) {
    return {
      windowSamples: [],
      meanEar: 0,
      meanPerclos: 0,
      peakDrowsinessScore: 0,
      p95LatencyMs: 0,
      thresholdBreachCount: 0,
      microsleepCount: 0,
      emaSeries: [],
    };
  }

  let earSum = 0;
  let perclosSum = 0;
  let peakScore = 0;
  let breaches = 0;
  let microsleeps = 0;
  const latencies: number[] = [];

  const alpha = 0.35;
  let prevEma = windowSamples[0].ear;

  const emaSeries = windowSamples.map((sample, index) => {
    const nextEma =
      index === 0 ? sample.ear : Number((alpha * sample.ear + (1 - alpha) * prevEma).toFixed(3));
    prevEma = nextEma;

    const effectiveEar = settings.enableEmaSmoothing ? nextEma : sample.ear;
    earSum += effectiveEar;
    perclosSum += sample.perclos;
    if (sample.drowsinessScore > peakScore) {
      peakScore = sample.drowsinessScore;
    }
    if (
      sample.drowsinessScore >= settings.drowsinessThreshold ||
      effectiveEar <= settings.earThreshold
    ) {
      breaches += 1;
    }
    if (sample.isMicrosleep) {
      microsleeps += 1;
    }
    latencies.push(sample.inferenceLatencyMs);

    return {
      ...sample,
      earFiltered: nextEma,
    };
  });

  latencies.sort((a, b) => a - b);
  const p95Index = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));

  return {
    windowSamples,
    meanEar: Number((earSum / windowSamples.length).toFixed(3)),
    meanPerclos: Number((perclosSum / windowSamples.length).toFixed(1)),
    peakDrowsinessScore: Number(peakScore.toFixed(3)),
    p95LatencyMs: Number(latencies[p95Index].toFixed(2)),
    thresholdBreachCount: breaches,
    microsleepCount: microsleeps,
    emaSeries,
  };
}

export function useSlidingWindowAnalysis(
  samples: TelemetrySample[],
  settings: DetectionSettings
): SlidingWindowMetrics {
  return useMemo(
    () => computeSlidingWindowMetrics(samples, settings),
    [samples, settings]
  );
}
