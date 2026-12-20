import React, { Profiler, Suspense, useCallback, useState } from 'react';
import { Provider } from 'react-redux';
import {
  selectUnreadAlertsCount,
  setApiSimulationLocal,
} from '@/features/alertsSettings/model/alertsSettingsSlice';
import { AuthGateContainer } from '@/features/auth/containers/AuthGateContainer';
import {
  selectEdgeNode,
  selectSelectedEdgeNode,
} from '@/features/edgeNodes/model/edgeNodesSlice';
import { recordProfilerRender } from '@/shared';
import { useAppDispatch, useAppSelector } from './hooks';
import { AppLayout, AppRoute } from './layout/AppLayout';
import { ServiceProvider, useServices } from './providers/ServiceContext';
import { store } from './store';

// Route-level code splitting with React.lazy (Task 3)
const InferenceLogsContainer = React.lazy(
  () => import('@/features/inferenceLogs/containers/InferenceLogsContainer')
);
const DashboardContainer = React.lazy(
  () => import('@/features/dashboard/containers/DashboardContainer')
);
const TelemetryContainer = React.lazy(
  () => import('@/features/telemetry/containers/TelemetryContainer')
);
const EdgeNodesContainer = React.lazy(
  () => import('@/features/edgeNodes/containers/EdgeNodesContainer')
);
const AlertsSettingsContainer = React.lazy(
  () => import('@/features/alertsSettings/containers/AlertsSettingsContainer')
);
const ProfilePanelContainer = React.lazy(
  () => import('@/features/auth/containers/ProfilePanelContainer')
);

const VALID_ROUTES: AppRoute[] = [
  'inferenceLogs',
  'dashboard',
  'telemetry',
  'edgeNodes',
  'alertsSettings',
  'profile',
];

function getInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return 'inferenceLogs';
  const param = new URLSearchParams(window.location.search).get('route');
  if (param && VALID_ROUTES.includes(param as AppRoute)) {
    return param as AppRoute;
  }
  return 'inferenceLogs';
}

const AppWorkspace: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const dispatch = useAppDispatch();
  const { api } = useServices();

  const unreadAlertsCount = useAppSelector(selectUnreadAlertsCount);
  const selectedNode = useAppSelector(selectSelectedEdgeNode);
  const profile = useAppSelector((state) => state.auth.profile);
  const apiSimulation = useAppSelector((state) => state.alertsSettings.apiSimulation);

  const handleToggleApiError = useCallback(() => {
    const updated = api.setSimulationConfig({
      simulateError: !apiSimulation.simulateError,
    });
    dispatch(setApiSimulationLocal(updated));
  }, [api, apiSimulation.simulateError, dispatch]);

  const handleInspectNodeTelemetry = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      setRoute('telemetry');
    },
    [dispatch]
  );

  const handleGoTelemetry = useCallback(() => setRoute('telemetry'), []);
  const handleGoAlerts = useCallback(() => setRoute('alertsSettings'), []);

  return (
    <AuthGateContainer>
      <AppLayout
        activeRoute={route}
        onNavigate={setRoute}
        unreadAlertsCount={unreadAlertsCount}
        selectedNodeName={selectedNode?.name ?? 'EDGE-ESP32S3-03'}
        researcherName={profile.name}
        researcherRole={profile.role}
        accessLevel={profile.accessLevel}
        apiSimulation={apiSimulation}
        onToggleApiError={handleToggleApiError}
      >
        <Profiler id="AppWorkspace" onRender={recordProfilerRender}>
          <Suspense
            fallback={<div className="async-loading-banner">Loading module...</div>}
          >
            {route === 'inferenceLogs' && (
              <InferenceLogsContainer onNavigateToTelemetry={handleGoTelemetry} />
            )}
            {route === 'dashboard' && (
              <DashboardContainer
                onNavigateToTelemetry={handleGoTelemetry}
                onNavigateToAlerts={handleGoAlerts}
              />
            )}
            {route === 'telemetry' && (
              <TelemetryContainer onNavigateToSettings={handleGoAlerts} />
            )}
            {route === 'edgeNodes' && (
              <EdgeNodesContainer onNavigateToTelemetry={handleGoTelemetry} />
            )}
            {route === 'alertsSettings' && (
              <AlertsSettingsContainer
                onNavigateToNodeTelemetry={handleInspectNodeTelemetry}
              />
            )}
            {route === 'profile' && <ProfilePanelContainer />}
          </Suspense>
        </Profiler>
      </AppLayout>
    </AuthGateContainer>
  );
};

export const App: React.FC = () => {
  return (
    <Provider store={store}>
      <ServiceProvider>
        <AppWorkspace />
      </ServiceProvider>
    </Provider>
  );
};

export default App;
