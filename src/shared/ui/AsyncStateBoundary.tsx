import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AsyncStatus } from '../types/domain';

interface AsyncStateBoundaryProps {
  status: AsyncStatus;
  error: string | null;
  hasData: boolean;
  onRetry: () => void;
  loadingLabel?: string;
  children: React.ReactNode;
}

export const AsyncStateBoundary: React.FC<AsyncStateBoundaryProps> = ({
  status,
  error,
  onRetry,
  loadingLabel = 'Loading...',
  children,
}) => {
  if (status === 'loading') {
    return (
      <div className="async-skeleton-wrap" role="status" aria-live="polite">
        <div className="async-loading-banner">
          <RefreshCw className="spin" size={14} />
          <span>{loadingLabel}</span>
        </div>
        <div className="skeleton-grid">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
        <div className="skeleton-chart" />
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="async-error-card" role="alert">
        <div className="async-error-icon">
          <AlertTriangle size={20} />
        </div>
        <div className="async-error-content">
          <h3>Unable to load data</h3>
          <p>{error ?? 'Could not connect to the telemetry service.'}</p>
          <p className="async-error-hint">
            If simulated 503 error mode is enabled in the top bar, turn it off and try again.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} />
          Try again
        </button>
      </div>
    );
  }

  return <div className="async-content-shell">{children}</div>;
};
