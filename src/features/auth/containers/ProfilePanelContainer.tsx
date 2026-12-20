import React, { useCallback } from 'react';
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

  const handleSaveProfile = useCallback(
    (patch: Partial<ResearcherProfile>) => {
      void dispatch(updateProfileAsync(patch));
    },
    [dispatch]
  );

  const handleSwitchRole = useCallback(
    (role: ResearcherRole) => {
      void dispatch(loginResearcherAsync(role));
    },
    [dispatch]
  );

  const handleLogout = useCallback(() => {
    dispatch(logoutResearcher());
  }, [dispatch]);

  const handleRetry = useCallback(() => {
    void dispatch(loginResearcherAsync(profile.role));
  }, [dispatch, profile.role]);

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

export default ProfilePanelContainer;
