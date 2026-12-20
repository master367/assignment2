import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  ApiSimulationConfig,
  AsyncStatus,
  CreateAlertPayload,
  DetectionSettings,
  DrowsinessAlert,
  INITIAL_SETTINGS,
  ThunkApiConfig,
} from '@/shared';

export interface AlertsSettingsState {
  alerts: DrowsinessAlert[];
  settings: DetectionSettings;
  apiSimulation: ApiSimulationConfig;
  status: AsyncStatus;
  settingsSaving: boolean;
  error: string | null;
}

const initialState: AlertsSettingsState = {
  alerts: [],
  settings: { ...INITIAL_SETTINGS },
  apiSimulation: { latencyMs: 450, simulateError: false },
  status: 'idle',
  settingsSaving: false,
  error: null,
};

export const fetchAlertsAndSettingsAsync = createAsyncThunk<
  { alerts: DrowsinessAlert[]; settings: DetectionSettings; apiSimulation: ApiSimulationConfig },
  void,
  ThunkApiConfig
>('alertsSettings/fetchAll', async (_, { extra, rejectWithValue }) => {
  try {
    const [alerts, settings] = await Promise.all([
      extra.api.fetchAlerts(),
      extra.api.fetchSettings(),
    ]);
    return {
      alerts,
      settings,
      apiSimulation: extra.api.getSimulationConfig(),
    };
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to load alerts & detection settings'
    );
  }
});

export const acknowledgeAlertAsync = createAsyncThunk<string, string, ThunkApiConfig>(
  'alertsSettings/acknowledgeOne',
  async (alertId, { extra, rejectWithValue }) => {
    try {
      return await extra.api.acknowledgeAlert(alertId);
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to acknowledge alert');
    }
  }
);

export const acknowledgeAllAlertsAsync = createAsyncThunk<void, void, ThunkApiConfig>(
  'alertsSettings/acknowledgeAll',
  async (_, { extra, rejectWithValue }) => {
    try {
      await extra.api.acknowledgeAllAlerts();
    } catch (err) {
      return rejectWithValue(
        err instanceof Error ? err.message : 'Failed to acknowledge all alerts'
      );
    }
  }
);

export const saveSettingsAsync = createAsyncThunk<
  DetectionSettings,
  DetectionSettings,
  ThunkApiConfig
>('alertsSettings/saveSettings', async (settings, { extra, rejectWithValue }) => {
  try {
    return await extra.api.updateSettings(settings);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to save settings');
  }
});

export const createAlertAsync = createAsyncThunk<
  DrowsinessAlert,
  CreateAlertPayload,
  ThunkApiConfig
>('alertsSettings/createAlert', async (payload, { extra, rejectWithValue }) => {
  try {
    return await extra.api.createAlert(payload);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to dispatch alert');
  }
});

const alertsSettingsSlice = createSlice({
  name: 'alertsSettings',
  initialState,
  reducers: {
    updateSettingsLocal(state, action: PayloadAction<Partial<DetectionSettings>>) {
      state.settings = { ...state.settings, ...action.payload };
    },
    pushRealtimeAlert(state, action: PayloadAction<DrowsinessAlert>) {
      state.alerts = [action.payload, ...state.alerts].slice(0, 50);
    },
    setApiSimulationLocal(state, action: PayloadAction<ApiSimulationConfig>) {
      state.apiSimulation = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAlertsAndSettingsAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAlertsAndSettingsAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.alerts = action.payload.alerts;
        state.settings = action.payload.settings;
        state.apiSimulation = action.payload.apiSimulation;
      })
      .addCase(fetchAlertsAndSettingsAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to fetch alerts and settings';
      })
      .addCase(acknowledgeAlertAsync.fulfilled, (state, action) => {
        state.alerts = state.alerts.map((a) =>
          a.id === action.payload ? { ...a, acknowledged: true } : a
        );
      })
      .addCase(acknowledgeAlertAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to acknowledge alert';
      })
      .addCase(acknowledgeAllAlertsAsync.fulfilled, (state) => {
        state.alerts = state.alerts.map((a) => ({ ...a, acknowledged: true }));
      })
      .addCase(acknowledgeAllAlertsAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to acknowledge alerts';
      })
      .addCase(saveSettingsAsync.pending, (state) => {
        state.settingsSaving = true;
        state.error = null;
      })
      .addCase(saveSettingsAsync.fulfilled, (state, action) => {
        state.settingsSaving = false;
        state.status = 'succeeded';
        state.settings = action.payload;
      })
      .addCase(saveSettingsAsync.rejected, (state, action) => {
        state.settingsSaving = false;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to persist detection settings';
      })
      .addCase(createAlertAsync.fulfilled, (state, action) => {
        state.alerts = [action.payload, ...state.alerts].slice(0, 50);
      });
  },
});

export const { updateSettingsLocal, pushRealtimeAlert, setApiSimulationLocal } =
  alertsSettingsSlice.actions;
export const alertsSettingsReducer = alertsSettingsSlice.reducer;

export const selectUnreadAlertsCount = createSelector(
  [(state: { alertsSettings: AlertsSettingsState }) => state.alertsSettings.alerts],
  (alerts) => alerts.filter((a) => !a.acknowledged).length
);
