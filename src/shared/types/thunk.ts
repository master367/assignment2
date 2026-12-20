import { IEdgeApiService } from '../api/edgeApiService';

export interface ThunkExtra {
  api: IEdgeApiService;
}

export interface ThunkApiConfig {
  extra: ThunkExtra;
  rejectValue: string;
}
