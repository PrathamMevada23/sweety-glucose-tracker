import {
  MutationCache,
  QueryCache,
  QueryClient,
  queryOptions,
} from '@tanstack/react-query';
import type { ReportKind, Session } from '@sweety/shared';
import { ApiError, api } from './api';
import type { Filters } from './api';

export const sessionKey = ['session'] as const;

function invalidateUnauthorized(error: unknown) {
  if (error instanceof ApiError && error.detail.code === 'UNAUTHENTICATED') {
    updateSession(null);
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: invalidateUnauthorized }),
  mutationCache: new MutationCache({ onError: invalidateUnauthorized }),
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (attempt, error) =>
        attempt < 1 && !(error instanceof ApiError && error.status < 500),
    },
  },
});

export function updateSession(session: Session | null) {
  queryClient.removeQueries({ queryKey: ['readings'] });
  queryClient.removeQueries({ queryKey: ['reports'] });
  queryClient.setQueryData(sessionKey, session);
}

export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: ({ signal }) => api.session(signal),
  refetchInterval: 60_000,
});

export const readingsQuery = (
  filters: Filters & { page?: number; limit?: number } = {},
) =>
  queryOptions({
    queryKey: ['readings', filters],
    queryFn: ({ signal }) => api.list(filters, signal),
  });

export const reportQuery = (kind: ReportKind, date: string) =>
  queryOptions({
    queryKey: ['reports', kind, date],
    queryFn: ({ signal }) => api.report(kind, date, signal),
  });

export async function refreshReadings() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['readings'] }),
    queryClient.invalidateQueries({ queryKey: ['reports'] }),
  ]);
}
