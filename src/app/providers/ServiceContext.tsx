import React, { createContext, useContext, useMemo } from 'react';
import { edgeApiService, IEdgeApiService } from '@/shared';

export interface ServiceRegistry {
  api: IEdgeApiService;
}

const ServiceContext = createContext<ServiceRegistry | null>(null);

interface ServiceProviderProps {
  api?: IEdgeApiService;
  children: React.ReactNode;
}

export const ServiceProvider: React.FC<ServiceProviderProps> = ({
  api = edgeApiService,
  children,
}) => {
  const value = useMemo<ServiceRegistry>(() => ({ api }), [api]);
  return <ServiceContext.Provider value={value}>{children}</ServiceContext.Provider>;
};

export function useServices(): ServiceRegistry {
  const ctx = useContext(ServiceContext);
  if (!ctx) {
    throw new Error('useServices must be used inside a ServiceProvider');
  }
  return ctx;
}
