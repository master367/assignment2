import React from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { ResearcherRole } from '@/shared';
import { AuthLoginPresenter } from '../components/AuthLoginPresenter';
import { loginResearcherAsync } from '../model/authSlice';

interface AuthGateContainerProps {
  children: React.ReactNode;
}

export const AuthGateContainer: React.FC<AuthGateContainerProps> = ({ children }) => {
  const dispatch = useAppDispatch();
  const { profile, status, error } = useAppSelector((state) => state.auth);

  if (!profile.isAuthenticated) {
    const handleLogin = (role: ResearcherRole) => {
      void dispatch(loginResearcherAsync(role));
    };

    return <AuthLoginPresenter status={status} error={error} onLogin={handleLogin} />;
  }

  return <>{children}</>;
};
