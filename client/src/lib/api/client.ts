import { env } from '@/config/env';

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  if (!env.apiUrl) {
    throw new Error('API URL not configured; running in standalone prototype mode.');
  }
  const res = await fetch(`${env.apiUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`Request failed with status ${res.status}`);
  }
  return (await res.json()) as T;
}
