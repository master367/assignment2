import React, { Profiler, useState } from 'react';
import { Provider } from 'react-redux';
import {
  AlertsSettingsContainer,
  selectUnreadAlertsCount,
  setApiSimulationLocal,
} from '@/features/alertsSettings';
import { AuthGateContainer, ProfilePanelContainer } from '@/features/auth';
import { DashboardContainer } from '@/features/dashboard';
import {
  EdgeNodesContainer,
  selectEdgeNode,
  selectSelectedEdgeNode,
} from '@/features/edgeNodes';
import { InferenceLogsContainer } from '@/features/inferenceLogs';
import { TelemetryContainer } from '@/features/telemetry';
import { recordProfilerRender } from '@/shared';
import { useAppDispatch, useAppSelector } from './hooks';
import { AppLayout, AppRoute } from './layout/AppLayout';
import { ServiceProvider, useServices } from './providers/ServiceContext';
import { store } from './store';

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

  const handleToggleApiError = () => {
    const updated = api.setSimulationConfig({
      simulateError: !apiSimulation.simulateError,
    });
    dispatch(setApiSimulationLocal(updated));
  };

  const handleInspectNodeTelemetry = (nodeId: string) => {
    dispatch(selectEdgeNode(nodeId));
    setRoute('telemetry');
  };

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
          {route === 'inferenceLogs' && (
            <InferenceLogsContainer
              onNavigateToTelemetry={() => setRoute('telemetry')}
            />
          )}
          {route === 'dashboard' && (
            <DashboardContainer
              onNavigateToTelemetry={() => setRoute('telemetry')}
              onNavigateToAlerts={() => setRoute('alertsSettings')}
            />
          )}
          {route === 'telemetry' && (
            <TelemetryContainer
              onNavigateToSettings={() => setRoute('alertsSettings')}
            />
          )}
          {route === 'edgeNodes' && (
            <EdgeNodesContainer
              onNavigateToTelemetry={() => setRoute('telemetry')}
            />
          )}
          {route === 'alertsSettings' && (
            <AlertsSettingsContainer
              onNavigateToNodeTelemetry={handleInspectNodeTelemetry}
            />
          )}
          {route === 'profile' && <ProfilePanelContainer />}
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
