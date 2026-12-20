import React, { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useServices } from '@/app/providers/ServiceContext';
import {
  ApiSimulationConfig,
  AsyncStateBoundary,
  DetectionSettings,
  INITIAL_SETTINGS,
} from '@/shared';
import { AlertsListPresenter } from '../components/AlertsListPresenter';
import { SettingsFormPresenter } from '../components/SettingsFormPresenter';
import {
  acknowledgeAlertAsync,
  acknowledgeAllAlertsAsync,
  fetchAlertsAndSettingsAsync,
  saveSettingsAsync,
  selectUnreadAlertsCount,
  setApiSimulationLocal,
  updateSettingsLocal,
} from '../model/alertsSettingsSlice';

interface AlertsSettingsContainerProps {
  onNavigateToNodeTelemetry: (nodeId: string) => void;
}

export const AlertsSettingsContainer: React.FC<AlertsSettingsContainerProps> = ({
  onNavigateToNodeTelemetry,
}) => {
  const dispatch = useAppDispatch();
  const { api } = useServices();
  const { alerts, settings, apiSimulation, status, settingsSaving, error } = useAppSelector(
    (state) => state.alertsSettings
  );
  const isAdmin = useAppSelector((state) => state.auth.profile.accessLevel === 'admin');
  const unreadCount = useAppSelector(selectUnreadAlertsCount);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchAlertsAndSettingsAsync());
    }
  }, [status, dispatch]);

  const handleRetry = () => {
    void dispatch(fetchAlertsAndSettingsAsync());
  };

  const handleAcknowledge = (alertId: string) => {
    void dispatch(acknowledgeAlertAsync(alertId));
  };

  const handleAcknowledgeAll = () => {
    void dispatch(acknowledgeAllAlertsAsync());
  };

  const handleChangeSetting = (patch: Partial<DetectionSettings>) => {
    dispatch(updateSettingsLocal(patch));
  };

  const handlePersistSettings = () => {
    void dispatch(saveSettingsAsync(settings));
  };

  const handleResetDefaults = () => {
    void dispatch(saveSettingsAsync(INITIAL_SETTINGS));
  };

  const handleChangeApiSimulation = (patch: Partial<ApiSimulationConfig>) => {
    const updated = api.setSimulationConfig(patch);
    dispatch(setApiSimulationLocal(updated));
  };

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={alerts.length > 0 || status === 'succeeded'}
      onRetry={handleRetry}
      loadingLabel="Loading drowsiness alerts and threshold configuration..."
    >
      <div className="two-col-grid asymmetric-grid">
        <AlertsListPresenter
          alerts={alerts}
          unreadCount={unreadCount}
          onAcknowledge={handleAcknowledge}
          onAcknowledgeAll={handleAcknowledgeAll}
          onInspectNode={onNavigateToNodeTelemetry}
        />
        <SettingsFormPresenter
          settings={settings}
          apiSimulation={apiSimulation}
          isSaving={settingsSaving}
          isAdmin={isAdmin}
          onChangeSetting={handleChangeSetting}
          onPersistSettings={handlePersistSettings}
          onResetDefaults={handleResetDefaults}
          onChangeApiSimulation={handleChangeApiSimulation}
        />
      </div>
    </AsyncStateBoundary>
  );
};
