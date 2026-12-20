import React from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { ResearcherProfile, ResearcherRole } from '@/shared';
import { ProfilePresenter } from '../components/ProfilePresenter';
import {
  loginResearcherAsync,
  logoutResearcher,
  updateProfileAsync,
} from '../model/authSlice';

export const ProfilePanelContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const { profile, status, error } = useAppSelector((state) => state.auth);

  const handleSaveProfile = (patch: Partial<ResearcherProfile>) => {
    void dispatch(updateProfileAsync(patch));
  };

  const handleSwitchRole = (role: ResearcherRole) => {
    void dispatch(loginResearcherAsync(role));
  };

  const handleLogout = () => {
    dispatch(logoutResearcher());
  };

  const handleRetry = () => {
    void dispatch(loginResearcherAsync(profile.role));
  };

  return (
    <ProfilePresenter
      profile={profile}
      status={status}
      error={error}
      onSaveProfile={handleSaveProfile}
      onSwitchRole={handleSwitchRole}
      onLogout={handleLogout}
      onRetry={handleRetry}
    />
  );
};
