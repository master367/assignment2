import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  AsyncStatus,
  createResearcherProfile,
  ResearcherProfile,
  ResearcherRole,
  ThunkApiConfig,
} from '@/shared';

export interface AuthState {
  profile: ResearcherProfile;
  status: AsyncStatus;
  error: string | null;
}

const initialState: AuthState = {
  profile: createResearcherProfile('Lead ML Researcher'),
  status: 'succeeded',
  error: null,
};

export const loginResearcherAsync = createAsyncThunk<
  ResearcherProfile,
  ResearcherRole,
  ThunkApiConfig
>('auth/loginResearcher', async (role, { extra, rejectWithValue }) => {
  try {
    return await extra.api.loginResearcher(role);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Authentication failed');
  }
});

export const updateProfileAsync = createAsyncThunk<
  ResearcherProfile,
  Partial<ResearcherProfile>,
  ThunkApiConfig
>('auth/updateProfile', async (patch, { extra, rejectWithValue }) => {
  try {
    return await extra.api.updateProfile(patch);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Profile update failed');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logoutResearcher(state) {
      state.profile = { ...state.profile, isAuthenticated: false };
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginResearcherAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginResearcherAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.profile = action.payload;
      })
      .addCase(loginResearcherAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Login request failed';
      })
      .addCase(updateProfileAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(updateProfileAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.profile = action.payload;
      })
      .addCase(updateProfileAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Profile update failed';
      });
  },
});

export const { logoutResearcher } = authSlice.actions;
export const authReducer = authSlice.reducer;
