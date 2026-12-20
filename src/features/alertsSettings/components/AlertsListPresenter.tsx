import React, { useMemo, useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { AlertSeverity, Badge, BadgeTone, DrowsinessAlert, Panel } from '@/shared';

interface AlertsListPresenterProps {
  alerts: DrowsinessAlert[];
  unreadCount: number;
  onAcknowledge: (alertId: string) => void;
  onAcknowledgeAll: () => void;
  onInspectNode: (nodeId: string) => void;
}

type AlertFilter = 'all' | 'unread' | AlertSeverity;

const SEVERITY_TONE: Record<AlertSeverity, BadgeTone> = {
  critical: 'danger',
  warning: 'warning',
  info: 'info',
};

const FILTER_LABELS: Record<AlertFilter, string> = {
  all: 'All',
  unread: 'Unread',
  critical: 'Critical',
  warning: 'Warning',
  info: 'Info',
};

const AlertItem: React.FC<{
  alert: DrowsinessAlert;
  onAcknowledge: (alertId: string) => void;
  onInspectNode: (nodeId: string) => void;
}> = React.memo(({ alert, onAcknowledge, onInspectNode }) => (
  <article
    className={`alert-item ${alert.acknowledged ? 'acknowledged' : 'unread'}`}
  >
    <div className="alert-item-head">
      <div className="row-gap-sm">
        <Badge tone={SEVERITY_TONE[alert.severity]}>{alert.severity}</Badge>
        <strong>{alert.nodeName}</strong>
        <span className="mono-dim">{alert.metric}</span>
      </div>
      <span className="mono-dim">
        {new Date(alert.timestamp).toLocaleTimeString('en-GB', { hour12: false })}
      </span>
    </div>

    <p className="alert-message">{alert.message}</p>

    <div className="alert-item-foot">
      <div className="alert-metrics">
        <span>
          Observed: <strong>{alert.observedValue}</strong>
        </span>
        <span>
          Threshold: <strong>{alert.thresholdValue}</strong>
        </span>
      </div>
      <div className="row-gap-sm">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onInspectNode(alert.nodeId)}
        >
          Inspect
        </button>
        {!alert.acknowledged && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onAcknowledge(alert.id)}
          >
            <Check size={13} />
            Acknowledge
          </button>
        )}
      </div>
    </div>
  </article>
));
AlertItem.displayName = 'AlertItem';

export const AlertsListPresenter: React.FC<AlertsListPresenterProps> = React.memo(({
  alerts,
  unreadCount,
  onAcknowledge,
  onAcknowledgeAll,
  onInspectNode,
}) => {
  const [filter, setFilter] = useState<AlertFilter>('all');

  const filtered = useMemo(
    () =>
      alerts.filter((alert) => {
        if (filter === 'all') return true;
        if (filter === 'unread') return !alert.acknowledged;
        return alert.severity === filter;
      }),
    [alerts, filter]
  );

  return (
    <Panel
      className="reveal-1"
      title="Alerts"
      subtitle="Recent drowsiness and device events"
      actions={
        <div className="row-gap-sm">
          <Badge tone={unreadCount > 0 ? 'danger' : 'success'}>
            {unreadCount} unread
          </Badge>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onAcknowledgeAll}>
              <CheckCheck size={13} />
              Acknowledge all
            </button>
          )}
        </div>
      }
    >
      <div className="filter-pills">
        {(['all', 'unread', 'critical', 'warning', 'info'] as AlertFilter[]).map((item) => (
          <button
            key={item}
            type="button"
            className={`pill-btn ${filter === item ? 'active' : ''}`}
            onClick={() => setFilter(item)}
          >
            {FILTER_LABELS[item]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">No alerts matching this filter.</div>
      ) : (
        <div className="alert-feed">
          {filtered.map((alert) => (
            <AlertItem
              key={alert.id}
              alert={alert}
              onAcknowledge={onAcknowledge}
              onInspectNode={onInspectNode}
            />
          ))}
        </div>
      )}
    </Panel>
  );
});

AlertsListPresenter.displayName = 'AlertsListPresenter';
