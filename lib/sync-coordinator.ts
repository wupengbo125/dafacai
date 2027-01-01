import {
  apiBindCredentials,
  apiChangePassword,
  apiDeleteAccount,
  apiFetchPublicTasks,
  apiFetchState,
  apiLogin,
  apiLoginLegacy,
  apiPushState,
  apiRegister,
  apiResetApiToken,
  apiUploadMedia,
  clearToken,
  loadSavedToken,
  loadSavedUsername,
  saveToken,
  saveUsername,
  type BindCredentialsApiResult,
  type ChangePasswordApiResult,
  type DeleteAccountApiResult,
  type MediaUploadApiResult,
  type PublicTasksApiResult,
  type PushApiResult,
  type ResetApiTokenApiResult,
  type StateApiResult,
  type SyncStatus
} from './cloud-sync';
import {
  hasLocalHostState,
  loadHostState,
  saveHostState
} from './host-data';
import {
  CONFIG,
  backfillLedger,
  createDefaultState,
  normalizeHostState,
  round2,
  todayStr,
  type HostState
} from './host-domain';

export interface SyncStorageAdapter {
  loadToken: () => string | null;
  saveToken: (token: string) => void;
  clearToken: () => void;
  loadUsername: () => string | null;
  saveUsername: (username: string | null) => void;
  hasLocalState: () => boolean;
  loadLocalState: () => HostState;
  saveLocalState: (state: HostState) => void;
  clearLocalState: () => void;
}

export interface CloudRemoteAdapter {
  register: (username: string, password: string, state: HostState) => Promise<StateApiResult>;
  login: (username: string, password: string) => Promise<StateApiResult>;
  loginLegacy: (token: string) => Promise<StateApiResult>;
  fetchState: (token: string) => Promise<StateApiResult>;
  pushState: (
    token: string,
    state: HostState,
    opts?: { keepalive?: boolean }
  ) => Promise<PushApiResult>;
  bindCredentials: (
    token: string,
    username: string,
    password: string
  ) => Promise<BindCredentialsApiResult>;
  changePassword: (
    token: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<ChangePasswordApiResult>;
  resetApiToken: (token: string) => Promise<ResetApiTokenApiResult>;
  deleteAccount: (
    token: string,
    payload: { password?: string; confirm?: string }
  ) => Promise<DeleteAccountApiResult>;
  fetchPublicTasks: (token?: string | null) => Promise<PublicTasksApiResult>;
  uploadMedia: (token: string, file: File) => Promise<MediaUploadApiResult>;
}

export interface SyncTimerAdapter {
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  now: () => number;
}

export interface SyncPorts {
  storage: SyncStorageAdapter;
  remote: CloudRemoteAdapter;
  timers?: SyncTimerAdapter;
}

export interface SyncCallbacks {
  onStateApplied: (
    state: HostState,
    meta: {
      source: 'local' | 'hydrate' | 'pull' | 'register' | 'login' | 'logout';
      addedLedger?: number;
      coinsDelta?: number;
    }
  ) => void;
  onAuthChange: (info: {
    token: string | null;
    username: string | null;
    authChecked: boolean;
    hydrated: boolean;
    syncReady: boolean;
  }) => void;
  onSyncStatus: (status: SyncStatus) => void;
  onBootPrompt: (open: boolean) => void;
  onUnauthorized: (message: string) => void;
}

export interface SyncCoordinator {
  hydrate: () => Promise<void>;
  notifyLocalChange: (nextState: HostState) => void;
  markBootedToday: () => void;
  flush: (keepalive?: boolean) => Promise<void>;
  pullIfStale: () => Promise<void>;
  flushIfOnline: () => Promise<void>;
  register: (username: string, password: string) => Promise<string | null>;
  login: (username: string, password: string) => Promise<string | null>;
  loginLegacy: (token: string) => Promise<string | null>;
  bindCredentials: (username: string, password: string) => Promise<string | null>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string | null>;
  resetApiToken: () => Promise<string | null>;
  deleteAccount: (payload: { password?: string; confirm?: string }) => Promise<string | null>;
  refreshPublicTasks: () => Promise<PublicTasksApiResult>;
  uploadMedia: (file: File) => Promise<MediaUploadApiResult>;
  setUsername: (username: string | null) => void;
  setSessionToken: (token: string) => void;
  logout: () => Promise<void>;
  getLatestState: () => HostState;
  isDirty: () => boolean;
  isSyncReady: () => boolean;
  dispose: () => void;
}

export function createBrowserSyncPorts(): SyncPorts {
  return {
    storage: {
      loadToken: loadSavedToken,
      saveToken,
      clearToken,
      loadUsername: loadSavedUsername,
      saveUsername,
      hasLocalState: hasLocalHostState,
      loadLocalState: loadHostState,
      saveLocalState: saveHostState,
      clearLocalState: () => {
        try {
          localStorage.removeItem(CONFIG.storageKey);
        } catch {
          // Ignore storage errors
        }
      }
    },
    remote: {
      register: apiRegister,
      login: apiLogin,
      loginLegacy: apiLoginLegacy,
      fetchState: apiFetchState,
      pushState: apiPushState,
      bindCredentials: apiBindCredentials,
      changePassword: apiChangePassword,
      resetApiToken: apiResetApiToken,
      deleteAccount: apiDeleteAccount,
      fetchPublicTasks: apiFetchPublicTasks,
      uploadMedia: apiUploadMedia
    }
  };
}

function defaultTimers(): SyncTimerAdapter {
  return {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id) => globalThis.clearTimeout(id as unknown as ReturnType<typeof setTimeout>),
    now: () => Date.now()
  };
}

function stateFingerprint(state: HostState): string {
  return JSON.stringify(state);
}

export function createSyncCoordinator(
  ports: SyncPorts,
  callbacks: SyncCallbacks,
  initialState?: HostState
): SyncCoordinator {
  const timers = ports.timers ?? defaultTimers();
  let token: string | null = null;
  let username: string | null = ports.storage.loadUsername();
  let syncReady = false;
  let dirty = false;
  let bootedTodayLocal = false;
  let lastPullAt = 0;
  let pushTimer: number | null = null;
  let inFlightPush: Promise<void> | null = null;
  let inFlightPull: Promise<void> | null = null;
  let queuedKeepalive = false;
  let disposed = false;
  let sessionEpoch = 0;
  let latestState: HostState = initialState ?? createDefaultState({ nowMs: timers.now() });
  let lastSyncedPrint = '';

  const cancelPushTimer = () => {
    if (pushTimer !== null) {
      timers.clearTimeout(pushTimer);
      pushTimer = null;
    }
  };

  const emitAuth = (authChecked: boolean, hydrated: boolean) => {
    callbacks.onAuthChange({ token, username, authChecked, hydrated, syncReady });
  };

  const invalidateSession = (message: string) => {
    sessionEpoch += 1;
    cancelPushTimer();
    inFlightPush = null;
    inFlightPull = null;
    queuedKeepalive = false;
    lastPullAt = 0;
    ports.storage.clearToken();
    ports.storage.saveUsername(null);
    token = null;
    username = null;
    syncReady = false;
    dirty = false;
    emitAuth(true, true);
    callbacks.onBootPrompt(false);
    callbacks.onSyncStatus('idle');
    callbacks.onUnauthorized(message);
  };

  const applyAuthenticatedSession = (
    nextToken: string,
    nextState: HostState,
    source: 'register' | 'login',
    nextUsername: string | null = null
  ) => {
    sessionEpoch += 1;
    cancelPushTimer();
    inFlightPush = null;
    inFlightPull = null;
    queuedKeepalive = false;
    lastPullAt = 0;
    ports.storage.saveToken(nextToken);
    ports.storage.saveUsername(nextUsername);
    token = nextToken;
    username = nextUsername;
    dirty = false;
    syncReady = true;
    latestState = nextState;
    lastSyncedPrint = stateFingerprint(nextState);
    ports.storage.saveLocalState(nextState);
    emitAuth(true, true);
    callbacks.onStateApplied(nextState, { source });
    callbacks.onSyncStatus('synced');
    callbacks.onBootPrompt(nextState.bootDate !== todayStr(timers.now()));
  };

  const flush = async (keepalive = false): Promise<void> => {
    cancelPushTimer();
    if (!token) return;
    const epoch = sessionEpoch;

    if (inFlightPush) {
      if (keepalive) queuedKeepalive = true;
      await inFlightPush;
      if (disposed || epoch !== sessionEpoch || !token || !dirty) return;
      const nextKeepalive = queuedKeepalive || keepalive;
      queuedKeepalive = false;
      return flush(nextKeepalive);
    }

    if (!dirty) return;

    const pushToken = token;
    const snapshot = latestState;
    dirty = false;
    callbacks.onSyncStatus('syncing');

    let pushSucceeded = false;
    const run = (async () => {
      const res = await ports.remote.pushState(pushToken, snapshot, { keepalive });
      if (disposed || epoch !== sessionEpoch) return;

      if (res.ok) {
        pushSucceeded = true;
        lastSyncedPrint = stateFingerprint(snapshot);
        if (!dirty) {
          callbacks.onSyncStatus('synced');
        }
      } else if (res.status === 401) {
        invalidateSession('登录已失效，请重新登录');
      } else {
        dirty = true;
        callbacks.onSyncStatus('offline');
      }
    })();

    inFlightPush = run;
    try {
      await run;
    } finally {
      if (inFlightPush === run) {
        inFlightPush = null;
      }
    }

    if (pushSucceeded && !disposed && epoch === sessionEpoch && token && dirty && pushTimer === null) {
      const nextKeepalive = queuedKeepalive;
      queuedKeepalive = false;
      await flush(nextKeepalive);
    }
  };

  const hydrate = async (): Promise<void> => {
    const savedToken = ports.storage.loadToken();
    const local = backfillLedger(ports.storage.loadLocalState());
    latestState = local;
    ports.storage.saveLocalState(local);
    callbacks.onStateApplied(local, { source: 'local' });

    if (!savedToken) {
      token = null;
      syncReady = false;
      emitAuth(true, true);
      return;
    }

    token = savedToken;
    emitAuth(true, true);

    const epoch = sessionEpoch;
    callbacks.onSyncStatus('syncing');
    const res = await ports.remote.fetchState(savedToken);
    if (disposed || epoch !== sessionEpoch) return;

    if (res.ok) {
      if (res.username !== undefined) {
        username = res.username;
        ports.storage.saveUsername(res.username);
      }
      if (dirty) {
        // Keep local edits performed while initial remote fetch was in flight
        syncReady = true;
        emitAuth(true, true);
        await flush(false);
        return;
      }
      const today = todayStr(timers.now());
      let merged = res.state ? normalizeHostState(res.state, { nowMs: timers.now() }) : local;
      if (bootedTodayLocal) {
        merged = { ...merged, booted: true, bootDate: today };
        ports.storage.saveLocalState(merged);
        dirty = true;
      } else {
        ports.storage.saveLocalState(merged);
        callbacks.onBootPrompt(merged.bootDate !== today);
      }
      latestState = merged;
      lastSyncedPrint = stateFingerprint(merged);
      syncReady = true;
      callbacks.onStateApplied(merged, { source: 'hydrate' });
      emitAuth(true, true);
      if (dirty) {
        await flush(false);
      } else {
        callbacks.onSyncStatus('synced');
      }
    } else if (res.status === 401) {
      invalidateSession('登录已失效，请重新登录');
    } else {
      syncReady = true;
      emitAuth(true, true);
      if (!bootedTodayLocal && local.bootDate !== todayStr(timers.now())) {
        callbacks.onBootPrompt(true);
      }
      callbacks.onSyncStatus('offline');
    }
  };

  const notifyLocalChange = (nextState: HostState): void => {
    ports.storage.saveLocalState(nextState);
    latestState = nextState;
    if (token) {
      dirty = true;
      if (syncReady) {
        cancelPushTimer();
        pushTimer = timers.setTimeout(() => {
          pushTimer = null;
          void flush(false);
        }, 400);
      }
    }
  };

  const pullIfStale = async (): Promise<void> => {
    if (inFlightPull) return inFlightPull;
    if (!token || !syncReady) return;
    if (inFlightPush) return;
    if (dirty) {
      await flush(false);
      return;
    }
    const nowTs = timers.now();
    if (nowTs - lastPullAt < 2000) return;
    lastPullAt = nowTs;

    const pullToken = token;
    const epoch = sessionEpoch;
    const run = (async () => {
      const res = await ports.remote.fetchState(pullToken);
      if (disposed || epoch !== sessionEpoch || dirty || inFlightPush) return;
      if (!res.ok) {
        if (res.status === 401) {
          invalidateSession('登录已失效，请重新登录');
        } else {
          callbacks.onSyncStatus('offline');
        }
        return;
      }
      if (!res.state) {
        callbacks.onSyncStatus('synced');
        return;
      }

      const today = todayStr(timers.now());
      const remote = normalizeHostState(res.state, { nowMs: timers.now() });
      const merged =
        bootedTodayLocal && remote.bootDate !== today
          ? { ...remote, booted: true, bootDate: today }
          : remote;

      const nextPrint = stateFingerprint(merged);
      if (nextPrint !== lastSyncedPrint && nextPrint !== stateFingerprint(latestState)) {
        const prevState = latestState;
        const addedLedger = merged.ledger.length - prevState.ledger.length;
        const coinsDelta = round2(merged.coins - prevState.coins);
        latestState = merged;
        lastSyncedPrint = nextPrint;
        ports.storage.saveLocalState(merged);
        callbacks.onStateApplied(merged, { source: 'pull', addedLedger, coinsDelta });
      }
      callbacks.onSyncStatus('synced');
    })();

    inFlightPull = run;
    try {
      await run;
    } finally {
      if (inFlightPull === run) {
        inFlightPull = null;
      }
    }
  };

  const flushIfOnline = async (): Promise<void> => {
    if (dirty && token && syncReady) {
      await flush(false);
    }
  };

  const register = async (name: string, password: string): Promise<string | null> => {
    const epoch = sessionEpoch;
    const initial = ports.storage.hasLocalState()
      ? backfillLedger(ports.storage.loadLocalState())
      : createDefaultState({ nowMs: timers.now() });
    const res = await ports.remote.register(name, password, initial);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok || !res.sessionToken) return res.error || '注册失败';
    applyAuthenticatedSession(res.sessionToken, initial, 'register', res.username ?? name);
    return null;
  };

  const login = async (name: string, password: string): Promise<string | null> => {
    const epoch = sessionEpoch;
    const res = await ports.remote.login(name, password);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok || !res.sessionToken) return res.error || '登录失败';
    const next = res.state
      ? normalizeHostState(res.state, { nowMs: timers.now() })
      : createDefaultState({ nowMs: timers.now() });
    applyAuthenticatedSession(res.sessionToken, next, 'login', res.username ?? name);
    return null;
  };

  const loginLegacy = async (legacyToken: string): Promise<string | null> => {
    const epoch = sessionEpoch;
    const res = await ports.remote.loginLegacy(legacyToken);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok || !res.sessionToken) return res.error || '登录失败';
    const next = res.state
      ? normalizeHostState(res.state, { nowMs: timers.now() })
      : createDefaultState({ nowMs: timers.now() });
    applyAuthenticatedSession(res.sessionToken, next, 'login', res.username ?? null);
    return null;
  };

  const setSessionToken = (next: string) => {
    sessionEpoch += 1;
    cancelPushTimer();
    inFlightPush = null;
    inFlightPull = null;
    token = next;
    ports.storage.saveToken(next);
    emitAuth(true, true);
  };

  const setUsername = (next: string | null) => {
    username = next;
    ports.storage.saveUsername(next);
    emitAuth(true, true);
  };

  const bindCredentials = async (name: string, password: string): Promise<string | null> => {
    if (!token) return '请先登录';
    const epoch = sessionEpoch;
    const res = await ports.remote.bindCredentials(token, name, password);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok) return res.error || '绑定失败，请稍后重试';
    setUsername(res.username ?? name);
    return null;
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<string | null> => {
    if (!token) return '请先登录';
    const epoch = sessionEpoch;
    const res = await ports.remote.changePassword(token, currentPassword, newPassword);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok) return res.error || '修改密码失败，请稍后重试';
    return null;
  };

  const resetApiToken = async (): Promise<string | null> => {
    if (!token) return '请先登录';
    const epoch = sessionEpoch;
    const res = await ports.remote.resetApiToken(token);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok || !res.sessionToken) return res.error || '重置失败，请稍后重试';
    setSessionToken(res.sessionToken);
    return null;
  };

  const clearLocalSession = () => {
    sessionEpoch += 1;
    cancelPushTimer();
    inFlightPush = null;
    inFlightPull = null;
    queuedKeepalive = false;
    lastPullAt = 0;
    ports.storage.clearToken();
    ports.storage.saveUsername(null);
    ports.storage.clearLocalState();
    token = null;
    username = null;
    dirty = false;
    syncReady = false;
    bootedTodayLocal = false;
    lastSyncedPrint = '';
    const fresh = createDefaultState({ nowMs: timers.now() });
    latestState = fresh;
    callbacks.onStateApplied(fresh, { source: 'logout' });
    emitAuth(true, true);
    callbacks.onBootPrompt(false);
    callbacks.onSyncStatus('idle');
  };

  const deleteAccount = async (payload: {
    password?: string;
    confirm?: string;
  }): Promise<string | null> => {
    if (!token) return '请先登录';
    const epoch = sessionEpoch;
    const res = await ports.remote.deleteAccount(token, payload);
    if (disposed || epoch !== sessionEpoch) return null;
    if (!res.ok) return res.error || '注销失败，请稍后重试';
    clearLocalSession();
    return null;
  };

  const refreshPublicTasks = async (): Promise<PublicTasksApiResult> => {
    await flush(false);
    return ports.remote.fetchPublicTasks(token);
  };

  const uploadMedia = async (file: File): Promise<MediaUploadApiResult> => {
    if (!token) return { ok: false, error: '请先登录' };
    return ports.remote.uploadMedia(token, file);
  };

  const logout = async (): Promise<void> => {
    if (dirty && token) {
      await flush(true);
    }
    if (disposed) return;
    clearLocalSession();
  };

  return {
    hydrate,
    notifyLocalChange,
    markBootedToday: () => {
      bootedTodayLocal = true;
    },
    flush,
    pullIfStale,
    flushIfOnline,
    register,
    login,
    loginLegacy,
    bindCredentials,
    changePassword,
    resetApiToken,
    deleteAccount,
    refreshPublicTasks,
    uploadMedia,
    setUsername,
    setSessionToken,
    logout,
    getLatestState: () => latestState,
    isDirty: () => dirty,
    isSyncReady: () => syncReady,
    dispose: () => {
      disposed = true;
      sessionEpoch += 1;
      cancelPushTimer();
    }
  };
}
