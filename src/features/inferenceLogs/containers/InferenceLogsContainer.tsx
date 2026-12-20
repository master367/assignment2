import React, { Profiler, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchEdgeNodesAsync, selectEdgeNode } from '@/features/edgeNodes';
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

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={records.length > 0}
      onRetry={() => void dispatch(fetchInferenceLogsAsync())}
      loadingLabel="Loading 3,000 edge inference records..."
    >
      <Profiler id="InferenceLogs" onRender={recordProfilerRender}>
        <InferenceLogsPresenter
          records={records}
          nodes={nodes}
          onToggleFlag={(recordId) => dispatch(toggleLogFlag(recordId))}
          onClearAllFlags={() => dispatch(clearAllFlags())}
          onInspectNode={(nodeId) => {
            dispatch(selectEdgeNode(nodeId));
            onNavigateToTelemetry();
          }}
          onRefresh={() => void dispatch(fetchInferenceLogsAsync())}
        />
      </Profiler>
    </AsyncStateBoundary>
  );
};
