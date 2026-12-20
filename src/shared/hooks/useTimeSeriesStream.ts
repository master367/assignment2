import { useEffect, useRef } from 'react';
import { generateSingleSample } from '../api/mockDatabase';
import { EdgeNode, StreamScenario, TelemetrySample } from '../types/domain';

interface UseTimeSeriesStreamOptions {
  enabled: boolean;
  node: EdgeNode | undefined;
  scenario: StreamScenario;
  lastSample: TelemetrySample | undefined;
  intervalMs?: number;
  onSample: (sample: TelemetrySample) => void;
}

export function useTimeSeriesStream({
  enabled,
  node,
  scenario,
  lastSample,
  intervalMs = 1000,
  onSample,
}: UseTimeSeriesStreamOptions): void {
  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  const lastSampleRef = useRef(lastSample);
  lastSampleRef.current = lastSample;

  useEffect(() => {
    if (!enabled || !node) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      const prev = lastSampleRef.current;
      const nextElapsed = prev ? prev.elapsedSec + 1 : 0;
      const prevFiltered = prev ? prev.earFiltered : node.baselineEar || 0.31;
      const nextSample = generateSingleSample(
        node,
        nextElapsed,
        scenario,
        prevFiltered,
        Date.now()
      );
      onSampleRef.current(nextSample);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [enabled, node, scenario, intervalMs]);
}
