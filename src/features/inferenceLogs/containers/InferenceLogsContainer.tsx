import React, { Profiler, useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchEdgeNodesAsync, selectEdgeNode } from '@/features/edgeNodes/model/edgeNodesSlice';
import { AsyncStateBoundary, recordProfilerRender } from '@/shared';
import { InferenceLogsPresenter } from '../components/InferenceLogsPresenter';
import {
  clearAllFlags,
  fetchInferenceLogsAsync,
  toggleLogFlag,
} from '../model/inferenceLogsSlice';

interface InferenceLogsContainerProps {
  onNavigateToTelemetry: () => void;
}

export const InferenceLogsContainer: React.FC<InferenceLogsContainerProps> = ({
  onNavigateToTelemetry,
}) => {
  const dispatch = useAppDispatch();
  const { records, status, error } = useAppSelector((state) => state.inferenceLogs);
  const { nodes, status: nodesStatus } = useAppSelector((state) => state.edgeNodes);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchInferenceLogsAsync());
    }
    if (nodesStatus === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
  }, [status, nodesStatus, dispatch]);

  const handleToggleFlag = useCallback(
    (recordId: string) => {
      dispatch(toggleLogFlag(recordId));
    },
    [dispatch]
  );

  const handleClearAllFlags = useCallback(() => {
    dispatch(clearAllFlags());
  }, [dispatch]);

  const handleInspectNode = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      onNavigateToTelemetry();
    },
    [dispatch, onNavigateToTelemetry]
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchInferenceLogsAsync());
  }, [dispatch]);

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={records.length > 0}
      onRetry={handleRefresh}
      loadingLabel="Loading 3,000 edge inference records..."
    >
      <Profiler id="InferenceLogs" onRender={recordProfilerRender}>
        <InferenceLogsPresenter
          records={records}
          nodes={nodes}
          onToggleFlag={handleToggleFlag}
          onClearAllFlags={handleClearAllFlags}
          onInspectNode={handleInspectNode}
          onRefresh={handleRefresh}
        />
      </Profiler>
    </AsyncStateBoundary>
  );
};

export default InferenceLogsContainer;
