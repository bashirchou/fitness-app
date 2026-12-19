import { Api, BasicOk, Exercise, Session } from './types';

function query(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') p.set(key, String(value));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

// HTTP implementation of Api: every value comes from the backend/database.
export function createHttpApi(getBaseUrl: () => string, getToken: () => string | null): Api {
  // `imageBlob` is for the profile photo upload: it is sent as the raw request body instead of JSON.
  async function request<T>(method: string, path: string, body?: unknown, imageBlob?: Blob): Promise<T> {
    const token = getToken();
    let res: Response;
    try {
      res = await fetch(getBaseUrl() + path, {
        method,
        headers: {
          'Content-Type': imageBlob ? 'image/jpeg' : 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: imageBlob ?? (body === undefined ? undefined : JSON.stringify(body)),
      });
    } catch {
      throw new Error('Cannot reach the server');
    }
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
    return data as T;
  }

  const get = <T>(path: string) => request<T>('GET', path);
  const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {});

  return {
    health: async () => {
      try {
        return (await fetch(`${getBaseUrl()}/health`)).ok;
      } catch {
        return false;
      }
    },
    login: (email, password) => post<Session>('/auth/login', { email, password }),
    signup: (email, password) => post<BasicOk>('/auth/signup', { email, password }),
    forgotPassword: (email) => post('/auth/forgot-password', { email }),
    resendConfirmation: (email) => post('/auth/resend-confirmation', { email }),
    resetPassword: (token, password) => post('/auth/reset-password', { token, password }),
    confirmEmail: (token) => post('/auth/confirm-email', { token }),
    googleLogin: (idToken) => post<Session>('/auth/google', { idToken }),
    getExercises: () => get<Exercise[]>('/exercises'),
    getLogDates: ({ userId, exercise, page }) => get(`/logs/dates${query({ userId, exercise, page })}`),
    getLogs: (q) => get(`/logs${query(q)}`),
    saveLog: (input, id) => (id ? request('PUT', `/logs/${id}`, input) : post('/logs', input)),
    deleteLog: (id) => request('DELETE', `/logs/${id}`),
    deleteLogsByDate: (date) => request('DELETE', `/logs/date/${date}`),
    getFeed: (page) => get(`/feed${query({ page })}`),
    searchUsers: (q) => get(`/users${query({ q })}`),
    getProfile: (userId) => get(`/users/${userId ?? 'me'}`),
    getSports: () => get('/sports'),
    updateProfile: (patch) => request('PATCH', '/users/me', patch),
    // The photo is always a JPEG made by the app (see photo.ts), so it is sent as image/jpeg.
    setAvatar: async (imageUri) => request('PUT', '/users/me/avatar', undefined, await (await fetch(imageUri)).blob()),
    removeAvatar: () => request('DELETE', '/users/me/avatar'),
    toggleFollow: (userId) => post(`/users/${userId}/follow`),
    getConversations: () => get('/conversations'),
    getMessages: (userId) => get(`/messages/${userId}`),
    sendMessage: (userId, body) => post(`/messages/${userId}`, { body }),
  };
}
