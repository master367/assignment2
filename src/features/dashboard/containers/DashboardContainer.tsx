import React, { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  fetchAlertsAndSettingsAsync,
  selectUnreadAlertsCount,
} from '@/features/alertsSettings';
import {
  fetchEdgeNodesAsync,
  selectEdgeNode,
  selectFleetMeanLatencyMs,
} from '@/features/edgeNodes';
import { AsyncStateBoundary } from '@/shared';
import { DashboardPresenter } from '../components/DashboardPresenter';
import { fetchDashboardAsync } from '../model/dashboardSlice';

interface DashboardContainerProps {
  onNavigateToTelemetry: () => void;
  onNavigateToAlerts: () => void;
}

export const DashboardContainer: React.FC<DashboardContainerProps> = ({
  onNavigateToTelemetry,
  onNavigateToAlerts,
}) => {
  const dispatch = useAppDispatch();
  const { summary, status, error } = useAppSelector((state) => state.dashboard);
  const { nodes, status: nodesStatus } = useAppSelector((state) => state.edgeNodes);
  const { settings, status: alertsStatus } = useAppSelector((state) => state.alertsSettings);
  const fleetMeanLatencyMs = useAppSelector(selectFleetMeanLatencyMs);
  const unreadAlertsCount = useAppSelector(selectUnreadAlertsCount);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchDashboardAsync());
    }
    if (nodesStatus === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
    if (alertsStatus === 'idle') {
      void dispatch(fetchAlertsAndSettingsAsync());
    }
  }, [status, nodesStatus, alertsStatus, dispatch]);

  const handleRefresh = () => {
    void dispatch(fetchDashboardAsync());
    void dispatch(fetchEdgeNodesAsync());
  };

  const handleInspectNode = (nodeId: string) => {
    dispatch(selectEdgeNode(nodeId));
    onNavigateToTelemetry();
  };

  const breachNodesCount = nodes.filter(
    (n) => n.currentDrowsinessScore >= settings.drowsinessThreshold
  ).length;

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={Boolean(summary)}
      onRetry={handleRefresh}
      loadingLabel="Aggregating Edge Fleet KPIs and Benchmarks..."
    >
      {summary && (
        <DashboardPresenter
          summary={summary}
          nodes={nodes}
          fleetMeanLatencyMs={fleetMeanLatencyMs}
          unreadAlertsCount={unreadAlertsCount}
          breachNodesCount={breachNodesCount}
          drowsinessThreshold={settings.drowsinessThreshold}
          onInspectNode={handleInspectNode}
          onOpenAlerts={onNavigateToAlerts}
          onRefresh={handleRefresh}
        />
      )}
    </AsyncStateBoundary>
  );
};
