import React, { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { pushRealtimeAlert } from '@/features/alertsSettings/model/alertsSettingsSlice';
import {
  AsyncStateBoundary,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
} from '@/shared';
import { EdgeNodesPresenter } from '../components/EdgeNodesPresenter';
import {
  calibrateNodeAsync,
  createEdgeNodeAsync,
  deployNodeModelAsync,
  fetchEdgeNodesAsync,
  selectEdgeNode,
} from '../model/edgeNodesSlice';

interface EdgeNodesContainerProps {
  onNavigateToTelemetry: () => void;
}

export const EdgeNodesContainer: React.FC<EdgeNodesContainerProps> = ({
  onNavigateToTelemetry,
}) => {
  const dispatch = useAppDispatch();
  const { nodes, selectedNodeId, busyNodeId, status, error } = useAppSelector(
    (state) => state.edgeNodes
  );
  const isAdmin = useAppSelector((state) => state.auth.profile.accessLevel === 'admin');

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
  }, [status, dispatch]);

  const handleRefresh = useCallback(() => {
    void dispatch(fetchEdgeNodesAsync());
  }, [dispatch]);

  const handleDeployModel = useCallback(
    async (nodeId: string, modelId: EdgeModelId) => {
      try {
        const updatedNode = await dispatch(
          deployNodeModelAsync({ nodeId, modelId })
        ).unwrap();
        const spec = EDGE_MODELS[modelId];
        // Cross-feature communication: notify Alerts Center of OTA model swap
        dispatch(
          pushRealtimeAlert({
            id: `ALT-OTA-${Date.now()}`,
            nodeId: updatedNode.id,
            nodeName: updatedNode.name,
            timestamp: new Date().toISOString(),
            severity: 'info',
            metric: 'OTA Model Deployment',
            observedValue: spec.avgLatencyMs,
            thresholdValue: 15.0,
            message: `Switched edge inference runtime to ${spec.name} (${spec.memoryKb} KB, ${spec.avgLatencyMs} ms).`,
            acknowledged: false,
          })
        );
      } catch {
        // Handled by slice rejected reducer and AsyncStateBoundary
      }
    },
    [dispatch]
  );

  const handleCalibrateNode = useCallback(
    (nodeId: string) => {
      void dispatch(calibrateNodeAsync(nodeId));
    },
    [dispatch]
  );

  const handleInspectTelemetry = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      onNavigateToTelemetry();
    },
    [dispatch, onNavigateToTelemetry]
  );

  const handleCreateNode = useCallback(
    (payload: CreateEdgeNodePayload) => {
      void dispatch(createEdgeNodeAsync(payload));
    },
    [dispatch]
  );

  const handleSelectNode = useCallback(
    (id: string) => {
      dispatch(selectEdgeNode(id));
    },
    [dispatch]
  );

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={nodes.length > 0}
      onRetry={handleRefresh}
      loadingLabel="Synchronizing Edge Hardware Fleet..."
    >
      <EdgeNodesPresenter
        nodes={nodes}
        selectedNodeId={selectedNodeId}
        busyNodeId={busyNodeId}
        isAdmin={isAdmin}
        onSelectNode={handleSelectNode}
        onDeployModel={handleDeployModel}
        onCalibrateNode={handleCalibrateNode}
        onInspectTelemetry={handleInspectTelemetry}
        onCreateNode={handleCreateNode}
        onRefresh={handleRefresh}
      />
    </AsyncStateBoundary>
  );
};

export default EdgeNodesContainer;
