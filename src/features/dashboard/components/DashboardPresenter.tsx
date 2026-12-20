import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import {
  Badge,
  BadgeTone,
  ChartTooltip,
  DashboardSummary,
  EdgeNode,
  EdgeNodeStatus,
  Panel,
  StatCard,
} from '@/shared';

interface DashboardPresenterProps {
  summary: DashboardSummary;
  nodes: EdgeNode[];
  fleetMeanLatencyMs: number;
  unreadAlertsCount: number;
  breachNodesCount: number;
  drowsinessThreshold: number;
  onInspectNode: (nodeId: string) => void;
  onOpenAlerts: () => void;
  onRefresh: () => void;
}

const STATUS_TONE: Record<EdgeNodeStatus, BadgeTone> = {
  online: 'success',
  warning: 'warning',
  critical: 'danger',
  offline: 'neutral',
};

export const DashboardPresenter: React.FC<DashboardPresenterProps> = React.memo(({
  summary,
  nodes,
  fleetMeanLatencyMs,
  unreadAlertsCount,
  breachNodesCount,
  drowsinessThreshold,
  onInspectNode,
  onOpenAlerts,
  onRefresh,
}) => {
  const rankedModels = useMemo(
    () => [...summary.modelBenchmarks].sort((a, b) => b.f1Score - a.f1Score),
    [summary.modelBenchmarks]
  );

  const activeNodesCount = useMemo(
    () => nodes.filter((n) => n.status !== 'offline').length,
    [nodes]
  );

  return (
    <div className="stack-lg">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <h1 className="page-heading">Dashboard</h1>
          <p className="page-subheading">
            Fleet overview · Alert threshold{' '}
            <span className="mono-accent">{drowsinessThreshold.toFixed(2)}</span>
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      <div className="metrics-grid reveal-1">
        <StatCard
          label="Active devices"
          value={`${activeNodesCount}/${nodes.length}`}
          hint={`${breachNodesCount} above threshold`}
          tone={breachNodesCount > 0 ? 'warning' : 'success'}
        />
        <StatCard
          label="Avg. inference latency"
          value={`${fleetMeanLatencyMs} ms`}
          hint="Across deployed edge models"
          tone="accent"
        />
        <StatCard
          label="Samples processed (24h)"
          value={summary.totalEdgeSamplesToday.toLocaleString()}
          hint={`Mean F1: ${summary.modelAccuracyPct}%`}
          tone="default"
        />
        <StatCard
          label="Unread alerts"
          value={unreadAlertsCount}
          hint="Requires review"
          tone={unreadAlertsCount > 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="two-col-grid reveal-2">
        <Panel
          title="Drowsiness trend (24h)"
          subtitle="Average fleet drowsiness score by hour"
        >
          <div className="trace-legend">
            <span className="trace-item">
              <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-cobalt)' }} />
              Drowsiness score
            </span>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={summary.hourlyTrend}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="cobaltWash" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--signal-cobalt)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--signal-cobalt)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="hourLabel"
                  stroke="var(--chart-axis)"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  fontFamily="inherit"
                />
                <YAxis
                  domain={[0, 1]}
                  stroke="var(--chart-axis)"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  fontFamily="inherit"
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="avgDrowsinessScore"
                  name="Drowsiness score"
                  stroke="var(--signal-cobalt)"
                  strokeWidth={2.2}
                  fill="url(#cobaltWash)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Model benchmark"
          subtitle="Ranked by F1 accuracy with edge inference latency & memory footprint"
        >
          <div className="benchmark-list">
            {rankedModels.map((model, idx) => {
              const f1Pct = Number((model.f1Score * 100).toFixed(1));
              return (
                <div key={model.id} className="benchmark-row">
                  <div className="benchmark-head">
                    <span className="benchmark-name">{model.id}</span>
                    <div className="benchmark-meta">
                      <span className="benchmark-latency">
                        {model.avgLatencyMs} ms · {model.memoryKb} KB
                      </span>
                      <span className="benchmark-pct">{f1Pct}%</span>
                    </div>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${f1Pct}%`,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    />
                  </div>
                  <div className="benchmark-sub">
                    {model.architecture} ({model.quantization})
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel
        className="reveal-3"
        title="Connected devices"
        subtitle="Select a device to inspect live sensor telemetry"
        actions={
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenAlerts}>
            View alerts ({unreadAlertsCount})
          </button>
        }
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>Vehicle / Rig</th>
                <th>Model</th>
                <th>Rate</th>
                <th>PERCLOS</th>
                <th>Score</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {nodes.map((node) => {
                const isBreaching = node.currentDrowsinessScore >= drowsinessThreshold;
                return (
                  <tr key={node.id}>
                    <td>
                      <strong>{node.name}</strong>
                      <div className="mono-dim">{node.hardware}</div>
                    </td>
                    <td>
                      <div>{node.vehicleOrRig}</div>
                      <div className="mono-dim">{node.subjectName}</div>
                    </td>
                    <td>
                      <Badge tone="info">{node.activeModel}</Badge>
                    </td>
                    <td className="mono">{node.samplingRateHz} Hz</td>
                    <td className="mono">{node.meanPerclos}%</td>
                    <td className={`mono ${isBreaching ? 'text-danger' : 'text-accent'}`}>
                      {node.currentDrowsinessScore.toFixed(2)}
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[node.status]}>{node.status}</Badge>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onInspectNode(node.id)}
                      >
                        Open
                        <ArrowUpRight size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
});

DashboardPresenter.displayName = 'DashboardPresenter';
