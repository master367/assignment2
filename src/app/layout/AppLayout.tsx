import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Cpu,
  Database,
  LayoutDashboard,
  type LucideIcon,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { AccessLevel, ApiSimulationConfig } from '@/shared';

export type AppRoute =
  | 'inferenceLogs'
  | 'dashboard'
  | 'telemetry'
  | 'edgeNodes'
  | 'alertsSettings'
  | 'profile';

interface AppLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  unreadAlertsCount: number;
  selectedNodeName: string;
  researcherName: string;
  researcherRole: string;
  accessLevel: AccessLevel;
  apiSimulation: ApiSimulationConfig;
  onToggleApiError: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: LucideIcon;
}> = [
  { id: 'inferenceLogs', label: 'Inference Logs', icon: Database },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'telemetry', label: 'Telemetry', icon: Activity },
  { id: 'edgeNodes', label: 'Devices', icon: Cpu },
  { id: 'alertsSettings', label: 'Alerts & Settings', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
];

export const AppLayout: React.FC<AppLayoutProps> = ({
  activeRoute,
  onNavigate,
  unreadAlertsCount,
  researcherName,
  accessLevel,
  apiSimulation,
  onToggleApiError,
  children,
}) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <>
      <div className="top-cobalt-bar" aria-hidden="true" />
      <div className="app-shell">
        <header className="masthead">
          <div className="masthead-inner">
            <button
              type="button"
              className="brand-mark-btn"
              onClick={() => onNavigate('dashboard')}
            >
              <span className="brand-dot" aria-hidden="true" />
              <span>EdgeDrowse</span>
            </button>

            <nav className="pill-nav" aria-label="Main Navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`pill-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => onNavigate(item.id)}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                    {item.id === 'alertsSettings' && unreadAlertsCount > 0 && (
                      <span className="nav-badge">{unreadAlertsCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="masthead-actions">
              <button
                type="button"
                className="topbar-btn"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                title="Switch theme"
              >
                {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
                <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
              </button>

              <button
                type="button"
                className={`topbar-btn ${apiSimulation.simulateError ? 'fault' : 'nominal'}`}
                onClick={onToggleApiError}
                title="Toggle simulated 503 API error"
              >
                <span
                  className={`status-dot ${apiSimulation.simulateError ? 'fault' : 'ok'}`}
                  aria-hidden="true"
                />
                <span>
                  {apiSimulation.simulateError
                    ? '503 Error'
                    : `${apiSimulation.latencyMs}ms`}
                </span>
              </button>

              <button
                type="button"
                className="topbar-btn"
                onClick={() => onNavigate('profile')}
              >
                <User size={13} />
                <span>
                  {researcherName.split(' ')[0]} · {accessLevel === 'admin' ? 'Admin' : 'User'}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="content-area">{children}</main>
      </div>
    </>
  );
};
