import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AsyncStatus, InferenceLogRecord, ThunkApiConfig } from '@/shared';

export interface InferenceLogsState {
  records: InferenceLogRecord[];
  status: AsyncStatus;
  error: string | null;
}

const initialState: InferenceLogsState = {
  records: [],
  status: 'idle',
  error: null,
};

export const fetchInferenceLogsAsync = createAsyncThunk<
  InferenceLogRecord[],
  void,
  ThunkApiConfig
>('inferenceLogs/fetchAll', async (_, { extra, rejectWithValue }) => {
  try {
    return await extra.api.fetchInferenceLogs();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to load inference logs'
    );
  }
});

const inferenceLogsSlice = createSlice({
  name: 'inferenceLogs',
  initialState,
  reducers: {
    toggleLogFlag(state, action: PayloadAction<string>) {
      const target = state.records.find((r) => r.id === action.payload);
      if (target) {
        target.flagged = !target.flagged;
      }
    },
    clearAllFlags(state) {
      state.records.forEach((r) => {
        r.flagged = false;
      });
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInferenceLogsAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchInferenceLogsAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.records = action.payload;
      })
      .addCase(fetchInferenceLogsAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to load inference logs';
      });
  },
});

export const { toggleLogFlag, clearAllFlags } = inferenceLogsSlice.actions;
export const inferenceLogsReducer = inferenceLogsSlice.reducer;
