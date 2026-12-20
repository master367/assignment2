import React, { useState } from 'react';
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
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Flag,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Badge,
  BadgeTone,
  ChartTooltip,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  incrementRowRenderCount,
  InferenceLogRecord,
  InferenceLogSortField,
  InferenceLogStatus,
  Panel,
  SortDirection,
  StatCard,
} from '@/shared';

interface InferenceLogsPresenterProps {
  records: InferenceLogRecord[];
  nodes: EdgeNode[];
  onToggleFlag: (recordId: string) => void;
  onClearAllFlags: () => void;
  onInspectNode: (nodeId: string) => void;
  onRefresh: () => void;
}

type StatusFilter = 'all' | InferenceLogStatus | 'flagged';

const STATUS_TONE: Record<InferenceLogStatus, BadgeTone> = {
  nominal: 'success',
  warning: 'warning',
  critical: 'danger',
};

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

// Intentionally unoptimized baseline for Assignment 2 profiling:
// - No React.memo on rows or presenter
// - No useMemo for filtering, sorting, percentiles, or chart aggregation
// - No useCallback or useDeferredValue
// - No list virtualization (renders all 3,000 rows directly to DOM)
// - Eager Recharts import rendered synchronously on initial load
export const InferenceLogsPresenter: React.FC<InferenceLogsPresenterProps> = ({
  records,
  nodes,
  onToggleFlag,
  onClearAllFlags,
  onInspectNode,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [modelFilter, setModelFilter] = useState<'all' | EdgeModelId>('all');
  const [nodeFilter, setNodeFilter] = useState<'all' | string>('all');
  const [sortField, setSortField] = useState<InferenceLogSortField>('sequence');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [showAnalytics, setShowAnalytics] = useState(true);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Recomputed on every single render without memoization
  const filteredRecords = records.filter((row) => {
    if (statusFilter === 'flagged' && !row.flagged) return false;
    if (
      statusFilter !== 'all' &&
      statusFilter !== 'flagged' &&
      row.status !== statusFilter
    ) {
      return false;
    }
    if (modelFilter !== 'all' && row.modelId !== modelFilter) return false;
    if (nodeFilter !== 'all' && row.nodeId !== nodeFilter) return false;
    if (normalizedQuery) {
      const haystack =
        `${row.id} ${row.nodeId} ${row.nodeName} ${row.subjectName} ${row.modelId} ${row.vehicleOrRig} ${row.scenario}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  // Re-sorted on every render without memoization
  const sortedRecords = [...filteredRecords].sort((a, b) => {
    const multiplier = sortDir === 'asc' ? 1 : -1;
    return (a[sortField] - b[sortField]) * multiplier;
  });

  // KPI aggregations recomputed on every render without memoization
  let scoreSum = 0;
  let criticalCount = 0;
  let microsleepCount = 0;
  let flaggedCount = 0;
  const latencies: number[] = [];

  for (let i = 0; i < sortedRecords.length; i += 1) {
    const rec = sortedRecords[i];
    scoreSum += rec.drowsinessScore;
    if (rec.status === 'critical') criticalCount += 1;
    if (rec.isMicrosleep) microsleepCount += 1;
    if (rec.flagged) flaggedCount += 1;
    latencies.push(rec.inferenceLatencyMs);
  }

  latencies.sort((a, b) => a - b);
  const meanScore =
    sortedRecords.length > 0 ? scoreSum / sortedRecords.length : 0;
  const p95Latency =
    latencies.length > 0
      ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
      : 0;

  // Per-model chart aggregates recomputed on every render
  const modelChartData = MODEL_IDS.map((modelId) => {
    const subset = sortedRecords.filter((r) => r.modelId === modelId);
    const total = subset.length;
    const avgLatency =
      total > 0
        ? Number(
            (subset.reduce((acc, r) => acc + r.inferenceLatencyMs, 0) / total).toFixed(2)
          )
        : 0;
    const criticalRate =
      total > 0
        ? Number(
            (
              (subset.filter((r) => r.status === 'critical').length / total) *
              100
            ).toFixed(1)
          )
        : 0;
    return {
      model: modelId.replace('-INT8', '').replace('-FP16', '').replace('-Pruned', ''),
      avgLatencyMs: avgLatency,
      criticalRatePct: criticalRate,
      count: total,
    };
  });

  const handleSort = (field: InferenceLogSortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const renderSortIcon = (field: InferenceLogSortField) => {
    if (sortField !== field) return <ArrowUpDown size={12} />;
    return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />;
  };

  return (
    <div className="stack-lg" data-testid="logs-loaded">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <h1 className="page-heading">Inference Logs</h1>
          <p className="page-subheading">
            Historical edge inference audit log · Showing{' '}
            <span className="mono-accent">{sortedRecords.length.toLocaleString()}</span> of{' '}
            <span className="mono">{records.length.toLocaleString()}</span> records
          </p>
        </div>
        <div className="row-gap-sm wrap-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowAnalytics(!showAnalytics)}
          >
            <SlidersHorizontal size={13} />
            {showAnalytics ? 'Hide chart' : 'Show chart'}
          </button>
          {flaggedCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearAllFlags}
            >
              Clear flags ({flaggedCount})
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      <div className="metrics-grid reveal-1">
        <StatCard
          label="Matched records"
          value={sortedRecords.length.toLocaleString()}
          hint={`${records.length.toLocaleString()} total in store`}
          tone="accent"
        />
        <StatCard
          label="Mean drowsiness score"
          value={meanScore.toFixed(3)}
          hint={`${criticalCount.toLocaleString()} critical events`}
          tone={meanScore >= 0.55 ? 'danger' : meanScore >= 0.38 ? 'warning' : 'success'}
        />
        <StatCard
          label="P95 inference latency"
          value={`${p95Latency.toFixed(2)} ms`}
          hint="On-device edge runtime"
          tone="default"
        />
        <StatCard
          label="Microsleeps / Flagged"
          value={`${microsleepCount} / ${flaggedCount}`}
          hint="Require researcher verification"
          tone={microsleepCount > 0 ? 'warning' : 'success'}
        />
      </div>

      {showAnalytics && (
        <Panel
          className="reveal-2"
          title="Model Risk & Latency Overview"
          subtitle="Computed across the currently filtered edge inference records"
        >
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={230}>
              <BarChart
                data={modelChartData}
                margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
              >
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
      )}

      <Panel
        className="reveal-3"
        title="Telemetry Inference Records"
        subtitle="Full unvirtualized dataset table (baseline v1-initial)"
      >
        <div className="logs-filter-bar">
          <label className="logs-search-box">
            <Search size={14} />
            <input
              data-testid="logs-search-input"
              type="text"
              placeholder="Search ID, device, driver, model, or scenario..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>

          <select
            aria-label="Filter by status"
            className="toolbar-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="nominal">Nominal</option>
            <option value="flagged">Flagged only</option>
          </select>

          <select
            aria-label="Filter by model"
            className="toolbar-select"
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value as 'all' | EdgeModelId)}
          >
            <option value="all">All models</option>
            {MODEL_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by device"
            className="toolbar-select"
            value={nodeFilter}
            onChange={(e) => setNodeFilter(e.target.value)}
          >
            <option value="all">All devices</option>
            {nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </select>
        </div>

        <div className="logs-table-wrap">
          <table className="data-table logs-table">
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className="sort-header-btn"
                    onClick={() => handleSort('sequence')}
                  >
                    ID / Time {renderSortIcon('sequence')}
                  </button>
                </th>
                <th>Device / Driver</th>
                <th>Model</th>
                <th>
                  <button
                    type="button"
                    className="sort-header-btn"
                    onClick={() => handleSort('ear')}
                  >
                    EAR {renderSortIcon('ear')}
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="sort-header-btn"
                    onClick={() => handleSort('perclos')}
                  >
                    PERCLOS {renderSortIcon('perclos')}
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="sort-header-btn"
                    onClick={() => handleSort('drowsinessScore')}
                  >
                    Score {renderSortIcon('drowsinessScore')}
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="sort-header-btn"
                    onClick={() => handleSort('inferenceLatencyMs')}
                  >
                    Latency {renderSortIcon('inferenceLatencyMs')}
                  </button>
                </th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No inference records match the current filters.
                  </td>
                </tr>
              ) : (
                sortedRecords.map((row) => {
                  incrementRowRenderCount();
                  const scorePct = Math.round(row.drowsinessScore * 100);
                  const riskColor =
                    row.status === 'critical'
                      ? 'var(--signal-vermilion)'
                      : row.status === 'warning'
                        ? 'var(--signal-amber)'
                        : 'var(--signal-emerald)';

                  return (
                    <tr
                      key={row.id}
                      data-testid="log-row"
                      className={row.flagged ? 'flagged-row' : undefined}
                    >
                      <td>
                        <div className="mono">
                          <strong>{row.id}</strong>
                          {row.isMicrosleep && (
                            <span className="microsleep-chip">µSleep</span>
                          )}
                        </div>
                        <div className="mono-dim">
                          {new Date(row.timestamp).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: false,
                          })}
                        </div>
                      </td>
                      <td>
                        <div className="log-device-name">{row.nodeName}</div>
                        <div className="mono-dim">{row.subjectName}</div>
                      </td>
                      <td>
                        <Badge tone="info">{row.modelId}</Badge>
                      </td>
                      <td className="mono tabular">{row.ear.toFixed(3)}</td>
                      <td className="mono tabular">{row.perclos.toFixed(1)}%</td>
                      <td>
                        <div className="risk-score-cell">
                          <span className="mono tabular">
                            {row.drowsinessScore.toFixed(3)}
                          </span>
                          <div className="risk-bar-track">
                            <div
                              className="risk-bar-fill"
                              style={{
                                width: `${scorePct}%`,
                                backgroundColor: riskColor,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="mono tabular">
                        {row.inferenceLatencyMs.toFixed(2)} ms
                      </td>
                      <td>
                        <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge>
                      </td>
                      <td>
                        <div className="row-gap-sm">
                          <button
                            data-testid="flag-btn"
                            type="button"
                            className={`btn btn-sm ${
                              row.flagged ? 'btn-warning' : 'btn-ghost'
                            }`}
                            onClick={() => onToggleFlag(row.id)}
                            title={row.flagged ? 'Unflag record' : 'Flag for review'}
                          >
                            <Flag size={12} />
                            {row.flagged ? 'Flagged' : 'Flag'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onInspectNode(row.nodeId)}
                            title="Inspect device telemetry"
                          >
                            <ArrowUpRight size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};
