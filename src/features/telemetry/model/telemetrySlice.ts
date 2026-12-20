import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AsyncStatus,
  StreamScenario,
  TelemetrySample,
  ThunkApiConfig,
} from '@/shared';

export type TelemetryChannelTab = 'ocular' | 'physiological' | 'kinematics';

export interface TelemetryState {
  samples: TelemetrySample[];
  loadedForNodeId: string | null;
  scenario: StreamScenario;
  isStreaming: boolean;
  activeChannelTab: TelemetryChannelTab;
  status: AsyncStatus;
  error: string | null;
}

const initialState: TelemetryState = {
  samples: [],
  loadedForNodeId: null,
  scenario: 'gradual_fatigue',
  isStreaming: true,
  activeChannelTab: 'ocular',
  status: 'idle',
  error: null,
};

export const fetchTelemetryAsync = createAsyncThunk<
  { nodeId: string; samples: TelemetrySample[] },
  { nodeId: string; windowSec: number; scenario: StreamScenario },
  ThunkApiConfig
>(
  'telemetry/fetchSeries',
  async ({ nodeId, windowSec, scenario }, { extra, rejectWithValue }) => {
    try {
      const samples = await extra.api.fetchTelemetrySeries(nodeId, windowSec, scenario);
      return { nodeId, samples };
    } catch (err) {
      return rejectWithValue(
        err instanceof Error ? err.message : 'Failed to fetch time-series telemetry'
      );
    }
  }
);

const telemetrySlice = createSlice({
  name: 'telemetry',
  initialState,
  reducers: {
    appendLiveSample(state, action: PayloadAction<TelemetrySample>) {
      state.samples = [...state.samples.slice(-89), action.payload];
    },
    setStreamScenario(state, action: PayloadAction<StreamScenario>) {
      state.scenario = action.payload;
    },
    toggleLiveStream(state) {
      state.isStreaming = !state.isStreaming;
    },
    setChannelTab(state, action: PayloadAction<TelemetryChannelTab>) {
      state.activeChannelTab = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTelemetryAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchTelemetryAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.loadedForNodeId = action.payload.nodeId;
        state.samples = action.payload.samples;
      })
      .addCase(fetchTelemetryAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to fetch telemetry series';
      });
  },
});

export const {
  appendLiveSample,
  setStreamScenario,
  toggleLiveStream,
  setChannelTab,
} = telemetrySlice.actions;
export const telemetryReducer = telemetrySlice.reducer;
