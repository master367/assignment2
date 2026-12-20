import React, { Suspense, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FixedSizeList } from 'react-window';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  InferenceLogRecord,
  InferenceLogSortField,
  InferenceLogStatus,
  Panel,
  SortDirection,
  StatCard,
} from '@/shared';
import type { ModelChartDatum } from './InferenceAnalyticsChart';
import { InferenceLogListData, InferenceLogRow } from './InferenceLogRow';

const InferenceAnalyticsChart = React.lazy(() => import('./InferenceAnalyticsChart'));

interface InferenceLogsPresenterProps {
  records: InferenceLogRecord[];
  nodes: EdgeNode[];
  onToggleFlag: (recordId: string) => void;
  onClearAllFlags: () => void;
  onInspectNode: (nodeId: string) => void;
  onRefresh: () => void;
}

type StatusFilter = 'all' | InferenceLogStatus | 'flagged';

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

const OuterScrollElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => (
    <div
      ref={ref}
      data-testid="logs-scroll-container"
      className="virtual-logs-scroller"
      {...props}
    />
  )
);
OuterScrollElement.displayName = 'OuterScrollElement';

const SortIcon: React.FC<{
  field: InferenceLogSortField;
  sortField: InferenceLogSortField;
  sortDir: SortDirection;
}> = React.memo(({ field, sortField, sortDir }) => {
  if (sortField !== field) return <ArrowUpDown size={12} />;
  return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />;
});
SortIcon.displayName = 'SortIcon';

export const InferenceLogsPresenter: React.FC<InferenceLogsPresenterProps> = React.memo(({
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
  // Collapsed by default so Recharts chunk is loaded strictly on demand
  const [showAnalytics, setShowAnalytics] = useState(false);

  const deferredQuery = useDeferredValue(searchQuery);
  const normalizedQuery = deferredQuery.trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return records.filter((row) => {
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
  }, [records, statusFilter, modelFilter, nodeFilter, normalizedQuery]);

  const sortedRecords = useMemo(() => {
    const multiplier = sortDir === 'asc' ? 1 : -1;
    return [...filteredRecords].sort((a, b) => (a[sortField] - b[sortField]) * multiplier);
  }, [filteredRecords, sortField, sortDir]);

  const stats = useMemo(() => {
    let scoreSum = 0;
    let criticalCount = 0;
    let microsleepCount = 0;
    let flaggedCount = 0;
    const latencies = new Array<number>(sortedRecords.length);

    for (let i = 0; i < sortedRecords.length; i += 1) {
      const rec = sortedRecords[i];
      scoreSum += rec.drowsinessScore;
      if (rec.status === 'critical') criticalCount += 1;
      if (rec.isMicrosleep) microsleepCount += 1;
      if (rec.flagged) flaggedCount += 1;
      latencies[i] = rec.inferenceLatencyMs;
    }

    latencies.sort((a, b) => a - b);
    const meanScore = sortedRecords.length > 0 ? scoreSum / sortedRecords.length : 0;
    const p95Latency =
      latencies.length > 0
        ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
        : 0;

    return { meanScore, p95Latency, criticalCount, microsleepCount, flaggedCount };
  }, [sortedRecords]);

  // Computed lazily only when the chart panel is expanded
  const modelChartData = useMemo<ModelChartDatum[]>(() => {
    if (!showAnalytics) return [];
    const buckets = new Map<EdgeModelId, { count: number; latSum: number; critCount: number }>();
    for (const id of MODEL_IDS) {
      buckets.set(id, { count: 0, latSum: 0, critCount: 0 });
    }
    for (let i = 0; i < sortedRecords.length; i += 1) {
      const r = sortedRecords[i];
      const b = buckets.get(r.modelId);
      if (b) {
        b.count += 1;
        b.latSum += r.inferenceLatencyMs;
        if (r.status === 'critical') b.critCount += 1;
      }
    }
    return MODEL_IDS.map((modelId) => {
      const b = buckets.get(modelId)!;
      return {
        model: modelId.replace('-INT8', '').replace('-FP16', '').replace('-Pruned', ''),
        avgLatencyMs: b.count > 0 ? Number((b.latSum / b.count).toFixed(2)) : 0,
        criticalRatePct:
          b.count > 0 ? Number(((b.critCount / b.count) * 100).toFixed(1)) : 0,
        count: b.count,
      };
    });
  }, [showAnalytics, sortedRecords]);

  const listData = useMemo<InferenceLogListData>(
    () => ({
      records: sortedRecords,
      onToggleFlag,
      onInspectNode,
    }),
    [sortedRecords, onToggleFlag, onInspectNode]
  );

  const handleSort = useCallback((field: InferenceLogSortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDir((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return prevField;
      }
      setSortDir('desc');
      return field;
    });
  }, []);

  const handleToggleAnalytics = useCallback(() => {
    setShowAnalytics((prev) => !prev);
  }, []);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  const itemKey = useCallback(
    (index: number, data: InferenceLogListData) => data.records[index]?.id ?? String(index),
    []
  );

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
            onClick={handleToggleAnalytics}
          >
            <SlidersHorizontal size={13} />
            {showAnalytics ? 'Hide chart' : 'Show chart (Lazy)'}
          </button>
          {stats.flaggedCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearAllFlags}
            >
              Clear flags ({stats.flaggedCount})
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
          value={stats.meanScore.toFixed(3)}
          hint={`${stats.criticalCount.toLocaleString()} critical events`}
          tone={
            stats.meanScore >= 0.55
              ? 'danger'
              : stats.meanScore >= 0.38
                ? 'warning'
                : 'success'
          }
        />
        <StatCard
          label="P95 inference latency"
          value={`${stats.p95Latency.toFixed(2)} ms`}
          hint="On-device edge runtime"
          tone="default"
        />
        <StatCard
          label="Microsleeps / Flagged"
          value={`${stats.microsleepCount} / ${stats.flaggedCount}`}
          hint="Require researcher verification"
          tone={stats.microsleepCount > 0 ? 'warning' : 'success'}
        />
      </div>

      {showAnalytics && (
        <Suspense
          fallback={
            <div className="async-loading-banner">Loading analytics chart module...</div>
          }
        >
          <InferenceAnalyticsChart data={modelChartData} />
        </Suspense>
      )}

      <Panel
        className="reveal-2"
        title="Telemetry Inference Records"
        subtitle="Virtualized data grid powered by react-window + React.memo + useMemo"
      >
        <div className="logs-filter-bar">
          <label className="logs-search-box">
            <Search size={14} />
            <input
              data-testid="logs-search-input"
              type="text"
              placeholder="Search ID, device, driver, model, or scenario..."
              value={searchQuery}
              onChange={handleSearchChange}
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

        <div className="virtual-logs-grid" role="table" aria-label="Inference Logs">
          <div className="virtual-logs-header" role="row">
            <div role="columnheader">
              <button
                type="button"
                className="sort-header-btn"
                onClick={() => handleSort('sequence')}
              >
                ID / Time <SortIcon field="sequence" sortField={sortField} sortDir={sortDir} />
              </button>
            </div>
            <div role="columnheader">Device / Driver</div>
            <div role="columnheader">Model</div>
            <div role="columnheader">
              <button
                type="button"
                className="sort-header-btn"
                onClick={() => handleSort('ear')}
              >
                EAR <SortIcon field="ear" sortField={sortField} sortDir={sortDir} />
              </button>
            </div>
            <div role="columnheader">
              <button
                type="button"
                className="sort-header-btn"
                onClick={() => handleSort('perclos')}
              >
                PERCLOS <SortIcon field="perclos" sortField={sortField} sortDir={sortDir} />
              </button>
            </div>
            <div role="columnheader">
              <button
                type="button"
                className="sort-header-btn"
                onClick={() => handleSort('drowsinessScore')}
              >
                Score{' '}
                <SortIcon
                  field="drowsinessScore"
                  sortField={sortField}
                  sortDir={sortDir}
                />
              </button>
            </div>
            <div role="columnheader">
              <button
                type="button"
                className="sort-header-btn"
                onClick={() => handleSort('inferenceLatencyMs')}
              >
                Latency{' '}
                <SortIcon
                  field="inferenceLatencyMs"
                  sortField={sortField}
                  sortDir={sortDir}
                />
              </button>
            </div>
            <div role="columnheader">Status</div>
            <div role="columnheader">Actions</div>
          </div>

          {sortedRecords.length === 0 ? (
            <div className="empty-state">
              No inference records match the current filters.
            </div>
          ) : (
            <FixedSizeList
              height={580}
              width="100%"
              itemCount={sortedRecords.length}
              itemSize={58}
              overscanCount={5}
              itemData={listData}
              itemKey={itemKey}
              outerElementType={OuterScrollElement}
            >
              {InferenceLogRow}
            </FixedSizeList>
          )}
        </div>
      </Panel>
    </div>
  );
});

InferenceLogsPresenter.displayName = 'InferenceLogsPresenter';
