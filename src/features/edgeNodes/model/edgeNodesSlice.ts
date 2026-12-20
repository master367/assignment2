import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AsyncStatus,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  ThunkApiConfig,
} from '@/shared';

export interface EdgeNodesState {
  nodes: EdgeNode[];
  selectedNodeId: string;
  busyNodeId: string | null;
  status: AsyncStatus;
  error: string | null;
}

const initialState: EdgeNodesState = {
  nodes: [],
  selectedNodeId: 'EDGE-ESP32S3-03',
  busyNodeId: null,
  status: 'idle',
  error: null,
};

export const fetchEdgeNodesAsync = createAsyncThunk<EdgeNode[], void, ThunkApiConfig>(
  'edgeNodes/fetchAll',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.api.fetchEdgeNodes();
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to fetch edge nodes');
    }
  }
);

export const deployNodeModelAsync = createAsyncThunk<
  EdgeNode,
  { nodeId: string; modelId: EdgeModelId },
  ThunkApiConfig
>('edgeNodes/deployModel', async ({ nodeId, modelId }, { extra, rejectWithValue }) => {
  try {
    return await extra.api.deployModelToNode(nodeId, modelId);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Model OTA deployment failed');
  }
});

export const calibrateNodeAsync = createAsyncThunk<EdgeNode, string, ThunkApiConfig>(
  'edgeNodes/calibrate',
  async (nodeId, { extra, rejectWithValue }) => {
    try {
      return await extra.api.calibrateEdgeNode(nodeId);
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Calibration failed');
    }
  }
);

export const createEdgeNodeAsync = createAsyncThunk<
  EdgeNode,
  CreateEdgeNodePayload,
  ThunkApiConfig
>('edgeNodes/create', async (payload, { extra, rejectWithValue }) => {
  try {
    return await extra.api.createEdgeNode(payload);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to register edge node');
  }
});

const edgeNodesSlice = createSlice({
  name: 'edgeNodes',
  initialState,
  reducers: {
    selectEdgeNode(state, action: PayloadAction<string>) {
      state.selectedNodeId = action.payload;
    },
    updateNodeLiveMetrics(
      state,
      action: PayloadAction<{ nodeId: string; drowsinessScore: number; perclos: number }>
    ) {
      const target = state.nodes.find((n) => n.id === action.payload.nodeId);
      if (target) {
        target.currentDrowsinessScore = action.payload.drowsinessScore;
        target.meanPerclos = action.payload.perclos;
        target.lastSyncIso = new Date().toISOString();
        target.status =
          action.payload.drowsinessScore >= 0.72
            ? 'critical'
            : action.payload.drowsinessScore >= 0.5
              ? 'warning'
              : 'online';
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEdgeNodesAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchEdgeNodesAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.nodes = action.payload;
        if (
          action.payload.length > 0 &&
          !action.payload.some((n) => n.id === state.selectedNodeId)
        ) {
          state.selectedNodeId = action.payload[0].id;
        }
      })
      .addCase(fetchEdgeNodesAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to fetch edge fleet';
      })
      .addCase(deployNodeModelAsync.pending, (state, action) => {
        state.busyNodeId = action.meta.arg.nodeId;
        state.error = null;
      })
      .addCase(deployNodeModelAsync.fulfilled, (state, action) => {
        state.busyNodeId = null;
        state.nodes = state.nodes.map((n) => (n.id === action.payload.id ? action.payload : n));
      })
      .addCase(deployNodeModelAsync.rejected, (state, action) => {
        state.busyNodeId = null;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to deploy edge model';
      })
      .addCase(calibrateNodeAsync.pending, (state, action) => {
        state.busyNodeId = action.meta.arg;
        state.error = null;
      })
      .addCase(calibrateNodeAsync.fulfilled, (state, action) => {
        state.busyNodeId = null;
        state.nodes = state.nodes.map((n) => (n.id === action.payload.id ? action.payload : n));
      })
      .addCase(calibrateNodeAsync.rejected, (state, action) => {
        state.busyNodeId = null;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to calibrate node';
      })
      .addCase(createEdgeNodeAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(createEdgeNodeAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.nodes = [action.payload, ...state.nodes];
        state.selectedNodeId = action.payload.id;
      })
      .addCase(createEdgeNodeAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to register edge node';
      });
  },
});

export const { selectEdgeNode, updateNodeLiveMetrics } = edgeNodesSlice.actions;
export const edgeNodesReducer = edgeNodesSlice.reducer;

export const selectSelectedEdgeNode = createSelector(
  [
    (state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.nodes,
    (state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.selectedNodeId,
  ],
  (nodes, selectedId) => nodes.find((n) => n.id === selectedId) ?? nodes[0]
);

export const selectFleetMeanLatencyMs = createSelector(
  [(state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.nodes],
  (nodes) => {
    if (nodes.length === 0) return 0;
    const total = nodes.reduce((sum, node) => sum + EDGE_MODELS[node.activeModel].avgLatencyMs, 0);
    return Number((total / nodes.length).toFixed(2));
  }
);
