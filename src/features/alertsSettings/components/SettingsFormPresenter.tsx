import React from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { ApiSimulationConfig, Badge, DetectionSettings, INITIAL_SETTINGS, Panel } from '@/shared';

interface SettingsFormPresenterProps {
  settings: DetectionSettings;
  apiSimulation: ApiSimulationConfig;
  isSaving: boolean;
  isAdmin: boolean;
  onChangeSetting: (patch: Partial<DetectionSettings>) => void;
  onPersistSettings: () => void;
  onResetDefaults: () => void;
  onChangeApiSimulation: (patch: Partial<ApiSimulationConfig>) => void;
}

export const SettingsFormPresenter: React.FC<SettingsFormPresenterProps> = ({
  settings,
  apiSimulation,
  isSaving,
  isAdmin,
  onChangeSetting,
  onPersistSettings,
  onResetDefaults,
  onChangeApiSimulation,
}) => {
  return (
    <div className="stack-lg reveal-2">
      <Panel
        title="Detection thresholds"
        subtitle={
          isAdmin
            ? 'Changes apply immediately to live telemetry charts'
            : 'Read-only in standard User mode (switch to Admin in Profile to edit)'
        }
        actions={!isAdmin ? <Badge tone="neutral">Admin required</Badge> : undefined}
      >
        <div className="form-stack">
          <div className="range-field">
            <div className="range-head">
              <span>Drowsiness score cutoff</span>
              <span className="range-val-box">{settings.drowsinessThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              disabled={!isAdmin}
              min={0.4}
              max={0.9}
              step={0.02}
              value={settings.drowsinessThreshold}
              onChange={(e) =>
                onChangeSetting({ drowsinessThreshold: Number(e.target.value) })
              }
            />
          </div>

          <div className="range-field">
            <div className="range-head">
              <span>EAR eye-closure cutoff</span>
              <span className="range-val-box">{settings.earThreshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              disabled={!isAdmin}
              min={0.14}
              max={0.28}
              step={0.01}
              value={settings.earThreshold}
              onChange={(e) => onChangeSetting({ earThreshold: Number(e.target.value) })}
            />
          </div>

          <div className="range-field">
            <div className="range-head">
              <span>PERCLOS limit (%)</span>
              <span className="range-val-box">{settings.perclosThreshold}%</span>
            </div>
            <input
              type="range"
              disabled={!isAdmin}
              min={12}
              max={45}
              step={1}
              value={settings.perclosThreshold}
              onChange={(e) => onChangeSetting({ perclosThreshold: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <span>Window duration</span>
            <div className="segmented-control">
              {([15, 30, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!isAdmin}
                  className={`seg-btn ${settings.windowSizeSec === sec ? 'active' : ''}`}
                  onClick={() => onChangeSetting({ windowSizeSec: sec })}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <label className="toggle-row">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={settings.enableEmaSmoothing}
              onChange={(e) => onChangeSetting({ enableEmaSmoothing: e.target.checked })}
            />
            <div>
              <strong>EMA signal smoothing</strong>
              <p>Reduces noise on raw eye aspect ratio readings.</p>
            </div>
          </label>

          <label className="toggle-row">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={settings.autoAlertOnStream}
              onChange={(e) => onChangeSetting({ autoAlertOnStream: e.target.checked })}
            />
            <div>
              <strong>Automatic stream alerts</strong>
              <p>Creates an alert when live readings cross the threshold.</p>
            </div>
          </label>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!isAdmin || isSaving}
              onClick={onPersistSettings}
            >
              <Save size={13} />
              {isSaving ? 'Saving...' : 'Save settings'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!isAdmin}
              onClick={() => {
                onChangeSetting(INITIAL_SETTINGS);
                onResetDefaults();
              }}
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>
        </div>
      </Panel>

      <Panel
        title="API simulation"
        subtitle="Test network latency and error recovery"
        actions={
          <Badge tone={apiSimulation.simulateError ? 'danger' : 'success'}>
            {apiSimulation.simulateError ? '503 Error' : `${apiSimulation.latencyMs}ms`}
          </Badge>
        }
      >
        <div className="form-stack">
          <div className="field">
            <span>Response delay</span>
            <div className="segmented-control">
              {[150, 450, 1200].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  className={`seg-btn ${apiSimulation.latencyMs === ms ? 'active' : ''}`}
                  onClick={() => onChangeApiSimulation({ latencyMs: ms })}
                >
                  {ms} ms
                </button>
              ))}
            </div>
          </div>

          <label className="toggle-row danger-toggle">
            <input
              type="checkbox"
              checked={apiSimulation.simulateError}
              onChange={(e) => onChangeApiSimulation({ simulateError: e.target.checked })}
            />
            <div>
              <strong>Simulate 503 server error</strong>
              <p>Forces API requests to fail so error states can be tested.</p>
            </div>
          </label>
        </div>
      </Panel>
    </div>
  );
};
