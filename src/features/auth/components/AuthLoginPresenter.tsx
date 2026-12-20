import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AccessLevel, AsyncStatus, Badge, ResearcherRole } from '@/shared';

interface AuthLoginPresenterProps {
  status: AsyncStatus;
  error: string | null;
  onLogin: (role: ResearcherRole) => void;
}

const ROLE_CARDS: Array<{
  role: ResearcherRole;
  accessLevel: AccessLevel;
  subtitle: string;
}> = [
  {
    role: 'Lead ML Researcher',
    accessLevel: 'admin',
    subtitle: 'Full admin access: manage devices, deploy edge models, and edit thresholds.',
  },
  {
    role: 'Fleet Safety Operator',
    accessLevel: 'user',
    subtitle: 'Standard user access: view live telemetry and acknowledge alerts (read-only settings).',
  },
  {
    role: 'Embedded Edge Engineer',
    accessLevel: 'admin',
    subtitle: 'Full admin access: manage edge hardware, deploy models, and calibrate baselines.',
  },
];

export const AuthLoginPresenter: React.FC<AuthLoginPresenterProps> = ({
  status,
  error,
  onLogin,
}) => {
  return (
    <div className="auth-gate-shell">
      <div className="auth-gate-card reveal-1">
        <div className="auth-brand">
          <div className="accent-line" />
          <h1>Sign in to EdgeDrowse</h1>
          <p>Drowsiness monitoring &amp; edge telemetry console</p>
        </div>

        <p className="auth-lead">Select an account role to continue:</p>

        {error && (
          <div className="inline-alert inline-alert-danger" role="alert">
            {error}
          </div>
        )}

        <div className="role-list">
          {ROLE_CARDS.map((card) => (
            <button
              key={card.role}
              type="button"
              disabled={status === 'loading'}
              className="role-row-btn"
              onClick={() => onLogin(card.role)}
            >
              <div>
                <div className="row-gap-sm">
                  <strong>{card.role}</strong>
                  <Badge tone={card.accessLevel === 'admin' ? 'info' : 'neutral'}>
                    {card.accessLevel}
                  </Badge>
                </div>
                <p>{card.subtitle}</p>
              </div>
              <ArrowRight size={15} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
