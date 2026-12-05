import { API_URL } from './config';
import { ensureAuth, getToken } from './deviceAuth';

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  await ensureAuth();
  const token = await getToken();
  if (!token) throw new Error('missing api token');
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
}
