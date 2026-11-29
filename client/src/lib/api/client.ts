import { env } from '../../config/env';

export class ApiHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = env.apiUrl.replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('API URL not configured; using offline fallback.');
  }

  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let errMsg = `Request failed: HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error) errMsg = errBody.error;
    } catch {
      // ignore
    }
    throw new ApiHttpError(res.status, errMsg);
  }

  return (await res.json()) as T;
}
