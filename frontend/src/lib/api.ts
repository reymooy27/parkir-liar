import { compressImage } from './image';

export interface User {
  id: string;
  username: string;
}

export interface Pin {
  id: string;
  lat: number;
  lng: number;
  description: string | null;
  address: string | null;
  photoKey: string;
  authorId: string;
  hiddenAt: string | null;
  createdAt: string;
}

export interface Comment {
  id: string;
  pinId: string;
  body: string;
  authorId: string;
  hiddenAt: string | null;
  createdAt: string;
  author?: { username: string };
  likeCount?: number;
  likedByMe?: boolean;
}

export interface PinDetail extends Pin {
  author?: { username: string };
  likeCount: number;
  likedByMe: boolean;
}

export interface CreatePinInput {
  lat: number;
  lng: number;
  photoKey: string;
  description?: string;
  address?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (typeof init?.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`/api${path}`, { credentials: 'include', ...init, headers });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  me: () => request<User>('/auth/me'),
  login: (username: string, password: string) =>
    request<User>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  register: (username: string, password: string) =>
    request<User>('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  listPins: (bbox?: string) => request<Pin[]>(`/pins${bbox ? `?bbox=${bbox}` : ''}`),
  getPin: (id: string) => request<PinDetail>(`/pins/${id}`),
  getComments: (id: string) => request<Comment[]>(`/pins/${id}/comments`),
  createPin: (data: CreatePinInput) => request<Pin>('/pins', { method: 'POST', body: JSON.stringify(data) }),
  addComment: (pinId: string, body: string) =>
    request<Comment>(`/pins/${pinId}/comments`, { method: 'POST', body: JSON.stringify({ body }) }),

  toggleLike: (targetType: 'pin' | 'comment', targetId: string) =>
    request<{ liked: boolean; count: number }>('/likes', { method: 'POST', body: JSON.stringify({ targetType, targetId }) }),
  report: (targetType: 'pin' | 'comment', targetId: string, reason?: string) =>
    request<{ ok: boolean; hidden: boolean }>('/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, reason }),
    }),

  listHidden: (token: string) =>
    request<{ pins: Pin[]; comments: Comment[] }>('/reports/admin/hidden', { headers: { 'x-admin-token': token } }),
  setHidden: (token: string, targetType: 'pin' | 'comment', targetId: string, hidden: boolean) =>
    request<{ ok: boolean }>('/reports/admin/hide', {
      method: 'POST',
      headers: { 'x-admin-token': token },
      body: JSON.stringify({ targetType, targetId, hidden }),
    }),

  uploadPhoto: async (file: File): Promise<{ key: string }> => {
    const blob = await compressImage(file);
    const res = await fetch('/api/files', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': blob.type || 'image/jpeg' },
      body: blob,
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error ?? 'Upload gagal');
    }
    return res.json();
  },
};
