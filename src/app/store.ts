import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { alertsSettingsReducer } from '@/features/alertsSettings';
import { authReducer } from '@/features/auth';
import { dashboardReducer } from '@/features/dashboard';
import { edgeNodesReducer } from '@/features/edgeNodes';
import { inferenceLogsReducer } from '@/features/inferenceLogs';
import { telemetryReducer } from '@/features/telemetry';
import { edgeApiService, IEdgeApiService } from '@/shared';

const rootReducer = combineReducers({
  auth: authReducer,
  dashboard: dashboardReducer,
  telemetry: telemetryReducer,
  edgeNodes: edgeNodesReducer,
  alertsSettings: alertsSettingsReducer,
  inferenceLogs: inferenceLogsReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export function createAppStore(apiService: IEdgeApiService = edgeApiService) {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: {
          extraArgument: { api: apiService },
        },
      }),
  });
}

export const store = createAppStore();
export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
