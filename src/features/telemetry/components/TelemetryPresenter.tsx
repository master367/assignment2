import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pause, Play, RefreshCw, Sliders } from 'lucide-react';
import {
  Badge,
  ChartTooltip,
  DetectionSettings,
  EDGE_MODELS,
  EdgeNode,
  Panel,
  SlidingWindowMetrics,
  StatCard,
  StreamScenario,
} from '@/shared';
import { TelemetryChannelTab } from '../model/telemetrySlice';

interface TelemetryPresenterProps {
  nodes: EdgeNode[];
  selectedNode: EdgeNode | undefined;
  metrics: SlidingWindowMetrics;
  settings: DetectionSettings;
  scenario: StreamScenario;
  isStreaming: boolean;
  activeChannelTab: TelemetryChannelTab;
  onSelectNode: (nodeId: string) => void;
  onChangeScenario: (scenario: StreamScenario) => void;
  onToggleStream: () => void;
  onRefreshSeries: () => void;
  onSelectChannelTab: (tab: TelemetryChannelTab) => void;
  onNavigateToSettings: () => void;
}

const SCENARIO_LABELS: Record<StreamScenario, string> = {
  nominal: 'Nominal driving',
  gradual_fatigue: 'Gradual fatigue',
  microsleep_burst: 'Microsleep burst',
  sensor_noise: 'Noisy sensor',
};

export const TelemetryPresenter: React.FC<TelemetryPresenterProps> = React.memo(({
  nodes,
  selectedNode,
  metrics,
  settings,
  scenario,
  isStreaming,
  activeChannelTab,
  onSelectNode,
  onChangeScenario,
  onToggleStream,
  onRefreshSeries,
  onSelectChannelTab,
  onNavigateToSettings,
}) => {
  const modelSpec = selectedNode ? EDGE_MODELS[selectedNode.activeModel] : undefined;
  const chartData = metrics.emaSeries;
  const latestSample = chartData[chartData.length - 1];

  return (
    <div className="stack-lg">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <div className="row-gap-sm">
            <span
              className={`status-dot ${isStreaming ? 'live' : ''}`}
              aria-hidden="true"
            />
            <span className="mono-dim">{isStreaming ? 'Live stream (1 Hz)' : 'Paused'}</span>
          </div>
          <h1 className="page-heading">
            {selectedNode ? selectedNode.name : 'Telemetry'}
          </h1>
          <p className="page-subheading">
            {selectedNode
              ? `${selectedNode.vehicleOrRig} · ${selectedNode.activeModel} · ${selectedNode.samplingRateHz} Hz`
              : 'Select a device to view signal telemetry'}
          </p>
        </div>

        <div className="row-gap-sm wrap-actions">
          <select
            aria-label="Select device"
            className="toolbar-select"
            value={selectedNode?.id ?? ''}
            onChange={(e) => onSelectNode(e.target.value)}
          >
            {nodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name} ({node.activeModel})
              </option>
            ))}
          </select>

          <select
            aria-label="Select scenario"
            className="toolbar-select"
            value={scenario}
            onChange={(e) => onChangeScenario(e.target.value as StreamScenario)}
          >
            {(Object.keys(SCENARIO_LABELS) as StreamScenario[]).map((key) => (
              <option key={key} value={key}>
                {SCENARIO_LABELS[key]}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`btn btn-sm ${isStreaming ? 'btn-warning' : 'btn-primary'}`}
            onClick={onToggleStream}
          >
            {isStreaming ? <Pause size={13} /> : <Play size={13} />}
            {isStreaming ? 'Pause' : 'Resume'}
          </button>

          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefreshSeries}>
            <RefreshCw size={13} />
            Reload
          </button>
        </div>
      </div>

      <div className="metrics-grid reveal-1">
        <StatCard
          label={`Mean EAR (${settings.windowSizeSec}s)`}
          value={metrics.meanEar.toFixed(3)}
          hint={`Cutoff <= ${settings.earThreshold.toFixed(2)}`}
          tone={metrics.meanEar <= settings.earThreshold ? 'danger' : 'success'}
        />
        <StatCard
          label="Mean PERCLOS"
          value={`${metrics.meanPerclos}%`}
          hint={`Limit: ${settings.perclosThreshold}%`}
          tone={metrics.meanPerclos >= settings.perclosThreshold ? 'warning' : 'default'}
        />
        <StatCard
          label="Peak score & breaches"
          value={`${metrics.peakDrowsinessScore.toFixed(2)} (${metrics.thresholdBreachCount}x)`}
          hint={`Microsleeps: ${metrics.microsleepCount}`}
          tone={
            metrics.peakDrowsinessScore >= settings.drowsinessThreshold ? 'danger' : 'accent'
          }
        />
        <StatCard
          label="P95 latency"
          value={`${metrics.p95LatencyMs} ms`}
          hint={modelSpec ? `${modelSpec.memoryKb} KB RAM` : 'On-device inference'}
          tone="accent"
        />
      </div>

      <div className="two-col-grid reveal-2">
        <Panel
          title="Drowsiness score & PERCLOS"
          subtitle={`Threshold: ${settings.drowsinessThreshold.toFixed(2)}`}
          actions={
            <div className="row-gap-sm">
              {latestSample && (
                <Badge
                  tone={
                    latestSample.drowsinessScore >= settings.drowsinessThreshold
                      ? 'danger'
                      : 'success'
                  }
                >
                  {latestSample.drowsinessScore.toFixed(2)}
                </Badge>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onNavigateToSettings}
              >
                <Sliders size={13} />
                Thresholds
              </button>
            </div>
          }
        >
          <div className="trace-legend">
            <span className="trace-item">
              <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-vermilion)' }} />
              Score {latestSample ? latestSample.drowsinessScore.toFixed(2) : '--'}
            </span>
            <span className="trace-item">
              <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-amber)' }} />
              PERCLOS {latestSample ? `${latestSample.perclos}%` : '--'}
            </span>
            <span className="trace-item">
              <span className="trace-swatch dashed" />
              Cutoff {settings.drowsinessThreshold.toFixed(2)}
            </span>
          </div>

          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="2 2" />
                <XAxis
                  dataKey="timestamp"
                  stroke="var(--chart-axis)"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  fontFamily="inherit"
                  minTickGap={24}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, 1]}
                  stroke="var(--chart-axis)"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  fontFamily="inherit"
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 75]}
                  stroke="var(--chart-axis)"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  fontFamily="inherit"
                />
                <Tooltip content={<ChartTooltip />} />
                <ReferenceLine
                  yAxisId="left"
                  y={settings.drowsinessThreshold}
                  stroke="var(--signal-vermilion)"
                  strokeDasharray="4 4"
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="drowsinessScore"
                  name="Score"
                  stroke="var(--signal-vermilion)"
                  strokeWidth={1.75}
                  fill="var(--signal-vermilion)"
                  fillOpacity={0.08}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="perclos"
                  name="PERCLOS (%)"
                  stroke="var(--signal-amber)"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel
          title="Sensor channels"
          subtitle="Switch channel group"
          actions={
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn ${activeChannelTab === 'ocular' ? 'active' : ''}`}
                onClick={() => onSelectChannelTab('ocular')}
              >
                EAR
              </button>
              <button
                type="button"
                className={`seg-btn ${activeChannelTab === 'physiological' ? 'active' : ''}`}
                onClick={() => onSelectChannelTab('physiological')}
              >
                EEG &amp; HRV
              </button>
              <button
                type="button"
                className={`seg-btn ${activeChannelTab === 'kinematics' ? 'active' : ''}`}
                onClick={() => onSelectChannelTab('kinematics')}
              >
                Pitch &amp; Latency
              </button>
            </div>
          }
        >
          <div className="trace-legend">
            {activeChannelTab === 'ocular' && (
              <>
                <span className="trace-item">
                  <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-raw)' }} />
                  Raw EAR {latestSample ? latestSample.ear.toFixed(3) : '--'}
                </span>
                {settings.enableEmaSmoothing && (
                  <span className="trace-item">
                    <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-cobalt)' }} />
                    Filtered EAR {latestSample ? latestSample.earFiltered.toFixed(3) : '--'}
                  </span>
                )}
              </>
            )}
            {activeChannelTab === 'physiological' && (
              <>
                <span className="trace-item">
                  <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-cobalt)' }} />
                  EEG Theta/Alpha {latestSample ? latestSample.eegThetaAlphaRatio.toFixed(2) : '--'}
                </span>
                <span className="trace-item">
                  <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-emerald)' }} />
                  HRV {latestSample ? `${latestSample.hrvRmssdMs} ms` : '--'}
                </span>
              </>
            )}
            {activeChannelTab === 'kinematics' && (
              <>
                <span className="trace-item">
                  <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-amber)' }} />
                  Head pitch {latestSample ? `${latestSample.headPitchDeg}°` : '--'}
                </span>
                <span className="trace-item">
                  <span className="trace-swatch" style={{ backgroundColor: 'var(--signal-cobalt)' }} />
                  Latency {latestSample ? `${latestSample.inferenceLatencyMs} ms` : '--'}
                </span>
              </>
            )}
          </div>

          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              {activeChannelTab === 'ocular' ? (
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="2 2" />
                  <XAxis
                    dataKey="timestamp"
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0.08, 0.42]}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <ReferenceLine
                    y={settings.earThreshold}
                    stroke="var(--signal-vermilion)"
                    strokeDasharray="4 4"
                  />
                  <Line
                    type="monotone"
                    dataKey="ear"
                    name="Raw EAR"
                    stroke="var(--signal-raw)"
                    strokeWidth={1.2}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  {settings.enableEmaSmoothing && (
                    <Line
                      type="monotone"
                      dataKey="earFiltered"
                      name="Filtered EAR"
                      stroke="var(--signal-cobalt)"
                      strokeWidth={1.85}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                </LineChart>
              ) : activeChannelTab === 'physiological' ? (
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="2 2" />
                  <XAxis
                    dataKey="timestamp"
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                    minTickGap={24}
                  />
                  <YAxis
                    yAxisId="left"
                    domain={[0.4, 3]}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[10, 75]}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="eegThetaAlphaRatio"
                    name="EEG Theta/Alpha"
                    stroke="var(--signal-cobalt)"
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="hrvRmssdMs"
                    name="HRV (ms)"
                    stroke="var(--signal-emerald)"
                    strokeWidth={1.6}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              ) : (
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="2 2" />
                  <XAxis
                    dataKey="timestamp"
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                    minTickGap={24}
                  />
                  <YAxis
                    yAxisId="left"
                    domain={[-10, 30]}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 26]}
                    stroke="var(--chart-axis)"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    fontFamily="inherit"
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="headPitchDeg"
                    name="Pitch (°)"
                    stroke="var(--signal-amber)"
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="inferenceLatencyMs"
                    name="Latency (ms)"
                    stroke="var(--signal-cobalt)"
                    strokeWidth={1.6}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
});

TelemetryPresenter.displayName = 'TelemetryPresenter';
