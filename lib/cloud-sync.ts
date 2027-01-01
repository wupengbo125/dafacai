import type { HostState, PublicTaskRecord } from './host-domain';
import { validateMediaUpload } from './assets';

export const TOKEN_STORAGE_KEY = 'host_system_auth_token_v1';
export const TOKEN_COOKIE_NAME = 'host_sys_token';
export const TOKEN_RE = /^[A-Za-z0-9]{20,60}$/;

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline';

export function isValidToken(token: string): boolean {
  return TOKEN_RE.test(token.trim());
}

export function generateRandomToken(length = 28): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function maskToken(token: string): string {
  const clean = token.trim();
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function readCookie(name: string): string | null {
  try {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeCookie(token: string): void {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${TOKEN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=315360000; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie write errors
  }
}

export function loadSavedToken(): string | null {
  let token: string | null = null;
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (raw && isValidToken(raw)) token = raw.trim();
  } catch {
    // Ignore storage access errors
  }

  if (!token) {
    const cookieVal = readCookie(TOKEN_COOKIE_NAME);
    if (cookieVal && isValidToken(cookieVal)) {
      token = cookieVal.trim();
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } catch {
        // Ignore storage write errors
      }
    }
  } else {
    writeCookie(token);
  }

  return token;
}

export function saveToken(token: string): void {
  const clean = token.trim();
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, clean);
  } catch {
    // Ignore storage write errors
  }
  writeCookie(clean);
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage remove errors
  }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${TOKEN_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie clear errors
  }
}

export interface StateApiResult {
  ok: boolean;
  status?: number;
  error?: string;
  state?: unknown;
  updatedAt?: number;
  sessionToken?: string;
  username?: string | null;
}

export const USERNAME_STORAGE_KEY = 'host_system_username_v1';

export function loadSavedUsername(): string | null {
  try {
    return localStorage.getItem(USERNAME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveUsername(username: string | null): void {
  try {
    if (username) localStorage.setItem(USERNAME_STORAGE_KEY, username);
    else localStorage.removeItem(USERNAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface PushApiResult {
  ok: boolean;
  status?: number;
  error?: string;
  updatedAt?: number;
}

const REQUEST_TIMEOUT_MS = 8000;

async function requestJson(
  url: string,
  init: RequestInit
): Promise<{ status: number; data: Record<string, unknown> }> {
  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const fetchInit: RequestInit = { ...init };

  if (!init.keepalive && !init.signal && typeof AbortController !== 'undefined') {
    controller = new AbortController();
    fetchInit.signal = controller.signal;
    timer = setTimeout(() => controller?.abort(), REQUEST_TIMEOUT_MS);
  }

  try {
    const res = await fetch(url, fetchInit);
    let data: Record<string, unknown> = {};
    try {
      const parsed = await res.json();
      if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
    } catch {
      // Ignore non-JSON bodies
    }
    return { status: res.status, data };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function toStateResult(
  status: number,
  data: Record<string, unknown>,
  fallbackError: string
): StateApiResult {
  if (status >= 200 && status < 300 && data.ok) {
    return {
      ok: true,
      state: data.state ?? null,
      updatedAt: Number(data.updatedAt || Date.now()),
      sessionToken: typeof data.sessionToken === 'string' ? data.sessionToken : undefined,
      username: typeof data.username === 'string' ? data.username : null
    };
  }
  return { ok: false, status, error: String(data.error || fallbackError) };
}

export async function apiRegister(
  username: string,
  password: string,
  state: HostState
): Promise<StateApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, state })
    });
    return toStateResult(status, data, '注册失败，请稍后重试');
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

export async function apiLogin(username: string, password: string): Promise<StateApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return toStateResult(status, data, '登录失败，请稍后重试');
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

/** 旧密钥 = API token 登录，同一账号同一份数据。 */
export async function apiLoginLegacy(token: string): Promise<StateApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    const result = toStateResult(status, data, '登录失败，请稍后重试');
    if (result.ok && !result.sessionToken) result.sessionToken = token;
    return result;
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

export interface BindCredentialsApiResult {
  ok: boolean;
  error?: string;
  username?: string | null;
}

export async function apiBindCredentials(
  token: string,
  username: string,
  password: string
): Promise<BindCredentialsApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/bind', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ username, password })
    });
    if (status >= 200 && status < 300 && data.ok) {
      return { ok: true, username: typeof data.username === 'string' ? data.username : username };
    }
    return { ok: false, error: String(data.error || '绑定失败，请稍后重试') };
  } catch {
    return { ok: false, error: '网络连接失败，请稍后重试' };
  }
}

export interface ChangePasswordApiResult {
  ok: boolean;
  error?: string;
}

export async function apiChangePassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<ChangePasswordApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (status >= 200 && status < 300 && data.ok) {
      return { ok: true };
    }
    return { ok: false, error: String(data.error || '修改密码失败，请稍后重试') };
  } catch {
    return { ok: false, error: '网络连接失败，请稍后重试' };
  }
}

export interface ResetApiTokenApiResult {
  ok: boolean;
  error?: string;
  sessionToken?: string;
}

export async function apiResetApiToken(token: string): Promise<ResetApiTokenApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/reset-token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (status >= 200 && status < 300 && data.ok) {
      return {
        ok: true,
        sessionToken: typeof data.sessionToken === 'string' ? data.sessionToken : undefined
      };
    }
    return { ok: false, error: String(data.error || '重置失败，请稍后重试') };
  } catch {
    return { ok: false, error: '网络连接失败，请稍后重试' };
  }
}

export interface DeleteAccountApiResult {
  ok: boolean;
  error?: string;
}

export async function apiDeleteAccount(
  token: string,
  payload: { password?: string; confirm?: string }
): Promise<DeleteAccountApiResult> {
  try {
    const { status, data } = await requestJson('/api/auth/delete-account', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    if (status >= 200 && status < 300 && data.ok) {
      return { ok: true };
    }
    return { ok: false, error: String(data.error || '注销失败，请稍后重试') };
  } catch {
    return { ok: false, error: '网络连接失败，请稍后重试' };
  }
}

export async function apiFetchState(token: string): Promise<StateApiResult> {
  try {
    const { status, data } = await requestJson('/api/state', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    return toStateResult(status, data, '拉取云端进度失败');
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

export async function apiPushState(
  token: string,
  state: HostState,
  opts?: { keepalive?: boolean }
): Promise<PushApiResult> {
  try {
    const { status, data } = await requestJson('/api/state', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ state }),
      keepalive: opts?.keepalive
    });
    if (status >= 200 && status < 300 && data.ok) {
      return { ok: true, updatedAt: Number(data.updatedAt || Date.now()) };
    }
    return { ok: false, status, error: String(data.error || '云端同步失败') };
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

export interface PublicTasksApiResult {
  ok: boolean;
  status?: number;
  error?: string;
  tasks?: PublicTaskRecord[];
}

export async function apiFetchPublicTasks(token?: string | null): Promise<PublicTasksApiResult> {
  try {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const { status, data } = await requestJson('/api/public-tasks', {
      method: 'GET',
      headers,
      cache: 'no-store'
    });
    if (status >= 200 && status < 300 && data.ok && Array.isArray(data.tasks)) {
      return {
        ok: true,
        tasks: data.tasks as PublicTaskRecord[]
      };
    }
    return { ok: false, status, error: String(data.error || '拉取公开指令失败') };
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}

export interface MediaUploadApiResult {
  ok: boolean;
  status?: number;
  url?: string;
  kind?: 'image' | 'video';
  error?: string;
}

export async function apiUploadMedia(token: string, file: File): Promise<MediaUploadApiResult> {
  const check = validateMediaUpload({ mime: file.type, size: file.size });
  if (!check.ok) {
    return { ok: false, status: check.status, error: check.error };
  }
  try {
    const res = await fetch('/api/media', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': file.type || 'application/octet-stream'
      },
      body: file
    });
    let data: Record<string, unknown> = {};
    try {
      const parsed = await res.json();
      if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
    } catch {
      // Ignore non-JSON bodies
    }
    if (res.ok && data.ok && typeof data.url === 'string') {
      return {
        ok: true,
        url: data.url,
        kind: data.kind === 'video' ? 'video' : 'image'
      };
    }
    return { ok: false, status: res.status, error: String(data.error || '上传失败') };
  } catch {
    return { ok: false, status: 0, error: '网络连接失败，请稍后重试' };
  }
}
