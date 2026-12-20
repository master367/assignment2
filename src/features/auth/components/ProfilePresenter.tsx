import React, { useEffect, useState } from 'react';
import { LogOut, Save } from 'lucide-react';
import {
  AsyncStateBoundary,
  AsyncStatus,
  Badge,
  Panel,
  ResearcherProfile,
  ResearcherRole,
} from '@/shared';

interface ProfilePresenterProps {
  profile: ResearcherProfile;
  status: AsyncStatus;
  error: string | null;
  onSaveProfile: (patch: Partial<ResearcherProfile>) => void;
  onSwitchRole: (role: ResearcherRole) => void;
  onLogout: () => void;
  onRetry: () => void;
}

const ROLES: ResearcherRole[] = [
  'Lead ML Researcher',
  'Fleet Safety Operator',
  'Embedded Edge Engineer',
];

export const ProfilePresenter: React.FC<ProfilePresenterProps> = ({
  profile,
  status,
  error,
  onSaveProfile,
  onSwitchRole,
  onLogout,
  onRetry,
}) => {
  const [name, setName] = useState(profile.name);
  const [organization, setOrganization] = useState(profile.organization);
  const [thesisTrack, setThesisTrack] = useState(profile.thesisTrack);
  const [email, setEmail] = useState(profile.email);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setOrganization(profile.organization);
    setThesisTrack(profile.thesisTrack);
    setEmail(profile.email);
  }, [profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ name, organization, thesisTrack, email });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={Boolean(profile.id)}
      onRetry={onRetry}
      loadingLabel="Saving profile..."
    >
      <div className="two-col-grid reveal-1">
        <Panel
          title="Account details"
          subtitle="Update your name, email, and team information"
          actions={
            <Badge tone={profile.accessLevel === 'admin' ? 'info' : 'neutral'}>
              {profile.accessLevel} · {profile.role}
            </Badge>
          }
        >
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Team / Organization</span>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Workspace notes</span>
              <textarea
                rows={3}
                value={thesisTrack}
                onChange={(e) => setThesisTrack(e.target.value)}
                required
              />
            </label>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-sm" disabled={status === 'loading'}>
                <Save size={14} />
                Save changes
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
                <LogOut size={14} />
                Sign out
              </button>
            </div>
            {savedNotice && status === 'succeeded' && (
              <div className="inline-alert inline-alert-success">Profile saved.</div>
            )}
          </form>
        </Panel>

        <Panel
          title="Role"
          subtitle="Switch between operator and engineering views"
        >
          <div className="stack-md">
            <div className="identity-summary">
              <div className="identity-avatar">{profile.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <strong>{profile.name}</strong>
                <p>{profile.email}</p>
              </div>
            </div>

            <div className="role-switch-list">
              {ROLES.map((role) => {
                const active = profile.role === role;
                const level = role === 'Fleet Safety Operator' ? 'User' : 'Admin';
                return (
                  <button
                    key={role}
                    type="button"
                    disabled={active || status === 'loading'}
                    className={`role-switch-btn ${active ? 'active' : ''}`}
                    onClick={() => onSwitchRole(role)}
                  >
                    <span className="row-gap-sm">
                      <span>{role}</span>
                      <Badge tone={level === 'Admin' ? 'info' : 'neutral'}>{level}</Badge>
                    </span>
                    {active && <Badge tone="success">Active</Badge>}
                  </button>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>
    </AsyncStateBoundary>
  );
};
