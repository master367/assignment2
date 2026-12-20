import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { AsyncStatus, DashboardSummary, ThunkApiConfig } from '@/shared';

export interface DashboardState {
  summary: DashboardSummary | null;
  status: AsyncStatus;
  error: string | null;
}

const initialState: DashboardState = {
  summary: null,
  status: 'idle',
  error: null,
};

export const fetchDashboardAsync = createAsyncThunk<
  DashboardSummary,
  void,
  ThunkApiConfig
>('dashboard/fetchSummary', async (_, { extra, rejectWithValue }) => {
  try {
    return await extra.api.fetchDashboardSummary();
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to load executive dashboard'
    );
  }
});

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchDashboardAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.summary = action.payload;
      })
      .addCase(fetchDashboardAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to fetch dashboard analytics';
      });
  },
});

export const dashboardReducer = dashboardSlice.reducer;
