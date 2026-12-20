import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip, Panel } from '@/shared';

export interface ModelChartDatum {
  model: string;
  avgLatencyMs: number;
  criticalRatePct: number;
  count: number;
}

interface InferenceAnalyticsChartProps {
  data: ModelChartDatum[];
}

const InferenceAnalyticsChart: React.FC<InferenceAnalyticsChartProps> = React.memo(({ data }) => {
  return (
    <Panel
      className="reveal-2"
      title="Model Risk & Latency Overview"
      subtitle="Lazy-loaded Recharts analytics computed across currently filtered records"
    >
      <div className="chart-box">
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid
              vertical={false}
              stroke="var(--chart-grid)"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="model"
              stroke="var(--chart-axis)"
              tickLine={false}
              axisLine={false}
              fontSize={12}
              fontFamily="inherit"
            />
            <YAxis
              yAxisId="left"
              stroke="var(--chart-axis)"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              fontFamily="inherit"
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="var(--chart-axis)"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              fontFamily="inherit"
            />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              yAxisId="left"
              dataKey="avgLatencyMs"
              name="Avg latency (ms)"
              fill="var(--signal-cobalt)"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              yAxisId="right"
              dataKey="criticalRatePct"
              name="Critical rate (%)"
              fill="var(--signal-vermilion)"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
});

InferenceAnalyticsChart.displayName = 'InferenceAnalyticsChart';

export default InferenceAnalyticsChart;
