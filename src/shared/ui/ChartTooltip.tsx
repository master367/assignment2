import React from 'react';

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadEntry[];
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  label,
  payload,
}) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="telemetry-tooltip">
      <div className="telemetry-tooltip-label">t = {label}</div>
      {payload.map((entry, idx) => (
        <div key={`${entry.name ?? idx}`} className="telemetry-tooltip-row">
          <span className="telemetry-tooltip-name">
            <span
              className="trace-swatch"
              style={{ backgroundColor: entry.color ?? 'var(--ink-primary)' }}
            />
            {entry.name}
          </span>
          <strong>{entry.value}</strong>
        </div>
      ))}
    </div>
  );
};
