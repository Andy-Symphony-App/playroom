import { readOperatorToken } from './storage';

export async function operatorFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  const token = readOperatorToken();
  if (token) {
    headers.set('x-playroom-operator', token);
  }
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({ error: 'Request failed.' }))) as { error?: string };
    throw new Error(payload.error ?? 'Request failed.');
  }
  return (await response.json()) as T;
}
