import type {
  Reading,
  ReadingInput,
  ReadingsPageData,
  Report,
  ReportKind,
  Session,
} from '@sweety/shared';

type ErrorBody = {
  code: string;
  message: string;
  fields?: Record<string, string>;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: ErrorBody,
  ) {
    super(detail.message);
  }
}

export function messageFor(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}

const base = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(base + path, {
      method,
      signal,
      credentials: 'include',
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      'Could not reach Sweety. Check your connection and try again.',
      { cause: error },
    );
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as
    { success: true; data: T } | { success: false; error: ErrorBody } | null;
  if (!response.ok || !data || !data.success) {
    throw new ApiError(
      response.status,
      data?.success === false
        ? data.error
        : {
            code: 'REQUEST_FAILED',
            message: 'The request failed. Please try again.',
          },
    );
  }
  return data.data;
}

export type Filters = { startDate?: string; endDate?: string };

export const api = {
  async session(signal?: AbortSignal) {
    try {
      return await request<Session>('/auth/me', 'GET', undefined, signal);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  login: (values: { email: string; password: string }) =>
    request<Session>('/auth/login', 'POST', values),
  register: (values: { name: string; email: string; password: string }) =>
    request<Session>('/auth/register', 'POST', values),
  logout: () => request<null>('/auth/logout', 'POST'),
  list: (
    filters: Filters & { page?: number; limit?: number },
    signal?: AbortSignal,
  ) => {
    const params = new URLSearchParams();
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    return request<ReadingsPageData>(
      `/readings?${params}`,
      'GET',
      undefined,
      signal,
    );
  },
  save: (values: ReadingInput, id?: string) =>
    request<Reading>(
      id ? `/readings/${id}` : '/readings',
      id ? 'PATCH' : 'POST',
      values,
    ),
  remove: (id: string) => request<void>(`/readings/${id}`, 'DELETE'),
  report: (kind: ReportKind, date: string, signal?: AbortSignal) =>
    request<Report>(
      `/reports/${kind}?${new URLSearchParams({ date })}`,
      'GET',
      undefined,
      signal,
    ),
};
