import { create } from 'zustand';
import { API_BASE_URL } from '../utils/api';

const TOKEN_KEY = 'aura-access-token';
const REFRESH_KEY = 'aura-refresh-token';

let refreshInflight: Promise<boolean> | null = null;

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role?: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, username: string, password: string) => Promise<boolean>;
  logout: () => void;
  fetchMe: () => Promise<boolean>;
  refreshSession: () => Promise<boolean>;
  authFetch: (path: string, options?: RequestInit) => Promise<Response>;
}

function readToken(): string | null {
  try {
    return typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
  } catch {
    return null;
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore persistence failures
  }
}

function readRefreshToken(): string | null {
  try {
    return typeof window !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null;
  } catch {
    return null;
  }
}

function writeRefreshToken(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore persistence failures
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: readToken(),
  user: null,
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || 'Invalid email or password');
      }
      const data = await res.json();
      writeToken(data.accessToken);
      writeRefreshToken(data.refreshToken || null);
      set({ token: data.accessToken, user: data.user, loading: false });
      return true;
    } catch (e: any) {
      set({ error: e?.message || 'Login failed', loading: false });
      return false;
    }
  },

  register: async (email, username, password) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const msg = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
        throw new Error(msg || 'Registration failed');
      }
      // Register doesn't return a token — log straight in.
      return await get().login(email, password);
    } catch (e: any) {
      set({ error: e?.message || 'Registration failed', loading: false });
      return false;
    }
  },

  logout: () => {
    // Best-effort server revocation so a stolen refresh token dies with the
    // session instead of living out its 7 days. Never blocks the UI.
    try {
      const rt = readRefreshToken();
      const access = get().token;
      if (rt || access) {
        fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(access ? { Authorization: `Bearer ${access}` } : {}),
          },
          body: JSON.stringify(rt ? { refreshToken: rt } : {}),
        }).catch(() => undefined);
      }
    } catch {
      // ignore
    }
    writeToken(null);
    writeRefreshToken(null);
    set({ token: null, user: null, error: null });
  },

  refreshSession: async () => {
    // Dedupe concurrent refreshes (many 401s can land at once).
    if (refreshInflight) return refreshInflight;
    refreshInflight = (async () => {
      const refreshToken = readRefreshToken();
      if (!refreshToken) {
        get().logout();
        return false;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) throw new Error('refresh rejected');
        const data = await res.json();
        writeToken(data.accessToken);
        writeRefreshToken(data.refreshToken || null);
        set({ token: data.accessToken, user: data.user || get().user, error: null });
        return true;
      } catch {
        get().logout();
        return false;
      } finally {
        refreshInflight = null;
      }
    })();
    return refreshInflight;
  },

  fetchMe: async () => {
    if (!get().token) return false;
    try {
      // authFetch rotates an expired access token transparently.
      const res = await get().authFetch('/profiles/me');
      if (!res.ok) throw new Error('Session expired');
      const data = await res.json();
      set({
        user: { id: data.id, email: data.email, username: data.username, role: data.role },
      });
      return true;
    } catch {
      get().logout();
      return false;
    }
  },

  authFetch: async (path, options = {}) => {
    const send = async (token: string | null) =>
      fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    const first = await send(get().token);
    if (first.status !== 401) return first;
    // Access token likely expired — rotate once, then retry a single time.
    // Never loop: a second 401 means the session is truly dead.
    const refreshed = await get().refreshSession();
    if (!refreshed) {
      return first;
    }
    return send(get().token);
  },
}));
