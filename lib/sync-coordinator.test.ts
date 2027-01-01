import { describe, expect, it, vi } from 'vitest';
import { createDefaultState, todayStr, type HostState } from './host-domain';
import {
  createSyncCoordinator,
  type CloudRemoteAdapter,
  type SyncCallbacks,
  type SyncStorageAdapter,
  type SyncTimerAdapter
} from './sync-coordinator';

const NOW_MS = Date.UTC(2026, 11, 14, 2, 0, 0); // 2026-12-14 10:00 UTC+8

function makeHarness(opts: {
  savedToken?: string | null;
  savedUsername?: string | null;
  localState?: HostState;
  remote?: Partial<CloudRemoteAdapter>;
} = {}) {
  let storedToken: string | null = opts.savedToken ?? null;
  let storedUsername: string | null = opts.savedUsername ?? null;
  let storedState: HostState | null = opts.localState ?? null;
  let now = NOW_MS;
  let nextTimerId = 1;
  const scheduled = new Map<number, () => void>();

  const storage: SyncStorageAdapter = {
    loadToken: () => storedToken,
    saveToken: (t) => {
      storedToken = t;
    },
    clearToken: () => {
      storedToken = null;
    },
    loadUsername: () => storedUsername,
    saveUsername: (u) => {
      storedUsername = u;
    },
    hasLocalState: () => storedState !== null,
    loadLocalState: () => storedState ?? createDefaultState({ nowMs: now, rng: () => 0 }),
    saveLocalState: (s) => {
      storedState = s;
    },
    clearLocalState: () => {
      storedState = null;
    }
  };

  const remote: CloudRemoteAdapter = {
    register: vi.fn(async (_u, _p, s) => ({ ok: true, state: s, updatedAt: now, sessionToken: 'S'.repeat(28) })),
    login: vi.fn(async () => ({ ok: true, state: null, updatedAt: now, sessionToken: 'S'.repeat(28) })),
    loginLegacy: vi.fn(async (tok: string) => ({ ok: true, state: null, updatedAt: now, sessionToken: tok })),
    fetchState: vi.fn(async () => ({ ok: true, state: null, updatedAt: now })),
    pushState: vi.fn(async () => ({ ok: true, updatedAt: now })),
    bindCredentials: vi.fn(async (_tok: string, u: string) => ({ ok: true, username: u })),
    changePassword: vi.fn(async () => ({ ok: true })),
    resetApiToken: vi.fn(async () => ({ ok: true, sessionToken: 'R'.repeat(28) })),
    deleteAccount: vi.fn(async () => ({ ok: true })),
    fetchPublicTasks: vi.fn(async () => ({ ok: true, tasks: [] })),
    uploadMedia: vi.fn(async () => ({ ok: true, url: '/api/media/demo.gif', kind: 'image' as const })),
    ...opts.remote
  };

  const timers: SyncTimerAdapter = {
    setTimeout: (fn) => {
      const id = nextTimerId++;
      scheduled.set(id, fn);
      return id;
    },
    clearTimeout: (id) => {
      scheduled.delete(id);
    },
    now: () => now
  };

  const events = {
    applied: [] as { state: HostState; source: string; addedLedger?: number; coinsDelta?: number }[],
    auth: [] as {
      token: string | null;
      username: string | null;
      authChecked: boolean;
      hydrated: boolean;
      syncReady: boolean;
    }[],
    statuses: [] as string[],
    bootPrompts: [] as boolean[],
    unauthorized: [] as string[]
  };

  const callbacks: SyncCallbacks = {
    onStateApplied: (state, meta) => events.applied.push({ state, ...meta }),
    onAuthChange: (info) => events.auth.push(info),
    onSyncStatus: (status) => events.statuses.push(status),
    onBootPrompt: (open) => events.bootPrompts.push(open),
    onUnauthorized: (msg) => events.unauthorized.push(msg)
  };

  const coordinator = createSyncCoordinator({ storage, remote, timers }, callbacks);

  return {
    coordinator,
    storage,
    remote,
    events,
    getToken: () => storedToken,
    getUsername: () => storedUsername,
    getLocalState: () => storedState,
    advanceNow: (ms: number) => {
      now += ms;
    },
    runPendingTimers: async () => {
      const fns = Array.from(scheduled.values());
      scheduled.clear();
      for (const fn of fns) fn();
      await Promise.resolve();
    }
  };
}

describe('SyncCoordinator ports & adapters', () => {
  it('hydrates unauthenticated user locally without remote fetch', async () => {
    const h = makeHarness();
    await h.coordinator.hydrate();
    expect(h.remote.fetchState).not.toHaveBeenCalled();
    expect(h.events.auth.at(-1)).toEqual({
      token: null,
      username: null,
      authChecked: true,
      hydrated: true,
      syncReady: false
    });
  });

  it('invalidates session cleanly on 401 during hydrate', async () => {
    const h = makeHarness({
      savedToken: 'A'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: false, status: 401, error: '无效密钥' }))
      }
    });
    await h.coordinator.hydrate();
    expect(h.getToken()).toBeNull();
    expect(h.events.unauthorized).toHaveLength(1);
    expect(h.events.auth.at(-1)?.token).toBeNull();
    expect(h.events.auth.at(-1)?.syncReady).toBe(false);
  });

  it('coalesces rapid local changes via 400ms debounce and retries cleanly after offline error', async () => {
    const pushMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 0, error: 'offline' })
      .mockResolvedValueOnce({ ok: true, updatedAt: NOW_MS });

    const remoteState = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    remoteState.bootDate = todayStr(NOW_MS);

    const h = makeHarness({
      savedToken: 'B'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: remoteState, updatedAt: NOW_MS })),
        pushState: pushMock
      }
    });

    await h.coordinator.hydrate();
    const s1 = { ...remoteState, coins: 100 };
    const s2 = { ...remoteState, coins: 200 };
    h.coordinator.notifyLocalChange(s1);
    h.coordinator.notifyLocalChange(s2);

    // Debounce fires once with latest snapshot (coins: 200) and hits offline error
    await h.runPendingTimers();
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock.mock.calls[0][1].coins).toBe(200);
    expect(h.coordinator.isDirty()).toBe(true);
    expect(h.events.statuses.at(-1)).toBe('offline');

    // Back online -> retry flushes and marks synced
    await h.coordinator.flushIfOnline();
    expect(pushMock).toHaveBeenCalledTimes(2);
    expect(h.coordinator.isDirty()).toBe(false);
    expect(h.events.statuses.at(-1)).toBe('synced');
  });

  it('pulls remote ledger additions after 2s throttle and computes addedLedger + coinsDelta', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const updatedRemote: HostState = {
      ...initial,
      coins: 80,
      ledger: [{ id: NOW_MS, title: 'CLI记账', amount: 80, at: '2026-12-14 10:05' }]
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, state: initial, updatedAt: NOW_MS })
      .mockResolvedValueOnce({ ok: true, state: updatedRemote, updatedAt: NOW_MS + 3000 });

    const h = makeHarness({
      savedToken: 'C'.repeat(28),
      remote: { fetchState: fetchMock }
    });

    await h.coordinator.hydrate();
    // Advance clock past 2s throttle and pull
    h.advanceNow(3000);
    await h.coordinator.pullIfStale();

    const pullEvent = h.events.applied.find((e) => e.source === 'pull');
    expect(pullEvent).toBeDefined();
    expect(pullEvent?.addedLedger).toBe(1);
    expect(pullEvent?.coinsDelta).toBe(80);
  });

  it('flushes dirty state with keepalive before clearing session on logout', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const pushMock = vi.fn(async (_token: string, _state: HostState) => ({ ok: true, updatedAt: NOW_MS }));

    const h = makeHarness({
      savedToken: 'D'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
        pushState: pushMock
      }
    });

    await h.coordinator.hydrate();
    h.coordinator.notifyLocalChange({ ...initial, coins: 333 });
    await h.coordinator.logout();

    expect(pushMock).toHaveBeenCalledWith('D'.repeat(28), expect.objectContaining({ coins: 333 }), {
      keepalive: true
    });
    expect(h.getToken()).toBeNull();
    expect(h.getLocalState()).toBeNull();
    expect(h.events.applied.at(-1)?.source).toBe('logout');
  });

  it('preserves local edits made while initial hydrate fetch is still in flight', async () => {
    const localBase = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    localBase.bootDate = todayStr(NOW_MS);
    localBase.coins = 100;

    const staleRemote = { ...localBase, coins: 100 };
    let resolveFetch!: (val: { ok: true; state: HostState; updatedAt: number }) => void;
    const fetchPromise = new Promise<{ ok: true; state: HostState; updatedAt: number }>((resolve) => {
      resolveFetch = resolve;
    });
    const pushMock = vi.fn(async (_token: string, _state: HostState) => ({ ok: true, updatedAt: NOW_MS }));

    const h = makeHarness({
      savedToken: 'E'.repeat(28),
      localState: localBase,
      remote: {
        fetchState: vi.fn(() => fetchPromise),
        pushState: pushMock
      }
    });

    const hydratePromise = h.coordinator.hydrate();
    // User records a new action before remote fetch returns
    const locallyEdited = { ...localBase, coins: 250 };
    h.coordinator.notifyLocalChange(locallyEdited);

    resolveFetch({ ok: true, state: staleRemote, updatedAt: NOW_MS });
    await hydratePromise;

    expect(h.coordinator.getLatestState().coins).toBe(250);
    expect(h.getLocalState()?.coins).toBe(250);
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock.mock.calls[0][1].coins).toBe(250);
  });

  it('waits for remote hydrate before showing boot prompt so stale local cache never overwrites cloud', async () => {
    const yesterday = createDefaultState({ nowMs: NOW_MS - 86_400_000, rng: () => 0 });
    yesterday.bootDate = '2026-12-13';
    yesterday.coins = 100;

    const todayCloud = { ...yesterday, bootDate: todayStr(NOW_MS), coins: 900 };
    let resolveFetch!: (val: { ok: true; state: HostState; updatedAt: number }) => void;
    const fetchPromise = new Promise<{ ok: true; state: HostState; updatedAt: number }>((resolve) => {
      resolveFetch = resolve;
    });

    const h = makeHarness({
      savedToken: 'F'.repeat(28),
      localState: yesterday,
      remote: { fetchState: vi.fn(() => fetchPromise) }
    });

    const hydratePromise = h.coordinator.hydrate();
    // Before remote fetch finishes, boot prompt must NOT pop up yet
    expect(h.events.bootPrompts).toEqual([]);
    expect(h.coordinator.isSyncReady()).toBe(false);

    resolveFetch({ ok: true, state: todayCloud, updatedAt: NOW_MS });
    await hydratePromise;

    expect(h.coordinator.isSyncReady()).toBe(true);
    expect(h.coordinator.getLatestState().coins).toBe(900);
    expect(h.events.bootPrompts.at(-1)).toBe(false);
    expect(h.remote.pushState).not.toHaveBeenCalled();
  });

  it('skips pullIfStale during in-flight push and serializes concurrent flushes', async () => {
    const base = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    base.bootDate = todayStr(NOW_MS);

    let resolveFirstPush!: (val: { ok: true; updatedAt: number }) => void;
    const firstPushPromise = new Promise<{ ok: true; updatedAt: number }>((resolve) => {
      resolveFirstPush = resolve;
    });
    const pushMock = vi
      .fn(async (_t: string, _s: HostState) => ({ ok: true, updatedAt: NOW_MS }))
      .mockImplementationOnce(() => firstPushPromise);
    const fetchMock = vi.fn(async () => ({ ok: true, state: base, updatedAt: NOW_MS }));

    const h = makeHarness({
      savedToken: 'G'.repeat(28),
      remote: { fetchState: fetchMock, pushState: pushMock }
    });

    await h.coordinator.hydrate();
    fetchMock.mockClear();

    // Start first push (in-flight)
    h.coordinator.notifyLocalChange({ ...base, coins: 300 });
    const firstFlush = h.coordinator.flush(false);
    expect(pushMock).toHaveBeenCalledTimes(1);

    // Focus/visibility pull during in-flight push must be skipped
    h.advanceNow(5_000);
    await h.coordinator.pullIfStale();
    expect(fetchMock).not.toHaveBeenCalled();

    // Second change + keepalive flush while first is still in flight -> must queue, not overlap
    h.coordinator.notifyLocalChange({ ...base, coins: 500 });
    const secondFlush = h.coordinator.flush(true);
    expect(pushMock).toHaveBeenCalledTimes(1);

    resolveFirstPush({ ok: true, updatedAt: NOW_MS });
    await Promise.all([firstFlush, secondFlush]);

    expect(pushMock).toHaveBeenCalledTimes(2);
    expect(pushMock.mock.calls[0][1].coins).toBe(300);
    expect(pushMock.mock.calls[1][1].coins).toBe(500);
  });

  it('shares inFlightPull across concurrent visibilitychange + focus calls so follow-ups wait for remote state', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    initial.coins = 100;

    const updatedRemote = {
      ...initial,
      coins: 60,
      ledger: [{ id: 1, title: '骂AI', amount: -40, at: '2026-12-14 14:00' }]
    };

    let resolvePull!: (val: { ok: true; state: HostState; updatedAt: number }) => void;
    const pullPromise = new Promise<{ ok: true; state: HostState; updatedAt: number }>((resolve) => {
      resolvePull = resolve;
    });
    const fetchMock = vi
      .fn<() => Promise<{ ok: true; state: HostState; updatedAt: number }>>()
      .mockResolvedValueOnce({ ok: true, state: initial, updatedAt: NOW_MS })
      .mockImplementationOnce(() => pullPromise);

    const h = makeHarness({
      savedToken: 'H'.repeat(28),
      remote: { fetchState: fetchMock }
    });

    await h.coordinator.hydrate();
    h.advanceNow(3_000);

    let secondResolved = false;
    const p1 = h.coordinator.pullIfStale();
    const p2 = h.coordinator.pullIfStale().then(() => {
      secondResolved = true;
    });

    // Give microtasks a tick: p2 must NOT resolve before p1's fetchState finishes
    await Promise.resolve();
    expect(secondResolved).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolvePull({ ok: true, state: updatedRemote, updatedAt: NOW_MS + 3_000 });
    await Promise.all([p1, p2]);

    expect(secondResolved).toBe(true);
    expect(h.coordinator.getLatestState().coins).toBe(60);
  });

  it('ignores stale in-flight hydrate, pull, and push responses after account switch', async () => {
    const stateA = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    stateA.bootDate = todayStr(NOW_MS);
    stateA.coins = 111;

    const stateB = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    stateB.bootDate = todayStr(NOW_MS);
    stateB.coins = 999;

    let resolveHydrateA!: (val: { ok: true; state: HostState; updatedAt: number }) => void;
    const hydrateAPromise = new Promise<{ ok: true; state: HostState; updatedAt: number }>((resolve) => {
      resolveHydrateA = resolve;
    });

    let resolvePullB!: (val: { ok: true; state: HostState; updatedAt: number }) => void;
    const pullBPromise = new Promise<{ ok: true; state: HostState; updatedAt: number }>((resolve) => {
      resolvePullB = resolve;
    });

    let resolvePushB!: (val: { ok: false; status: number; error: string }) => void;
    const pushBPromise = new Promise<{ ok: false; status: number; error: string }>((resolve) => {
      resolvePushB = resolve;
    });

    const stateC = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    stateC.bootDate = todayStr(NOW_MS);
    stateC.coins = 555;

    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => hydrateAPromise)
      .mockImplementationOnce(() => pullBPromise);

    const h = makeHarness({
      savedToken: 'A'.repeat(28),
      remote: {
        fetchState: fetchMock,
        loginLegacy: vi.fn(async (tok: string) => ({
          ok: true,
          state: tok === 'B'.repeat(28) ? stateB : stateC,
          updatedAt: NOW_MS,
          sessionToken: tok,
          username: null
        })),
        pushState: vi.fn(() => pushBPromise)
      }
    });

    // 1. Account A hydrate is in-flight -> logout -> login Account B
    const hydrateA = h.coordinator.hydrate();
    await h.coordinator.logout();
    expect(await h.coordinator.loginLegacy('B'.repeat(28))).toBeNull();

    // Stale Account A hydrate resolves late -> must not overwrite Account B
    resolveHydrateA({ ok: true, state: stateA, updatedAt: NOW_MS });
    await hydrateA;
    expect(h.getToken()).toBe('B'.repeat(28));
    expect(h.coordinator.getLatestState().coins).toBe(999);
    expect(h.getLocalState()?.coins).toBe(999);

    // 2. Account B has both an in-flight pull and an in-flight push -> logout -> login Account C
    h.advanceNow(3_000);
    const pullB = h.coordinator.pullIfStale();
    h.coordinator.notifyLocalChange({ ...stateB, coins: 888 });
    const pushB = h.coordinator.flush(false);

    await h.coordinator.logout();
    expect(await h.coordinator.loginLegacy('C'.repeat(28))).toBeNull();

    // Stale Account B pull (with old data) & push (with 401) resolve late -> must not pollute or invalidate Account C
    resolvePullB({ ok: true, state: stateB, updatedAt: NOW_MS + 3_000 });
    resolvePushB({ ok: false, status: 401, error: '无效密钥' });
    await Promise.all([pullB, pushB]);

    expect(h.getToken()).toBe('C'.repeat(28));
    expect(h.coordinator.isSyncReady()).toBe(true);
    expect(h.coordinator.getLatestState().coins).toBe(555);
    expect(h.getLocalState()?.coins).toBe(555);
    expect(h.events.unauthorized).toEqual([]);
  });

  it('transitions to offline on pullIfStale network failure and recovers on next pull', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    initial.coins = 50;

    const updated = { ...initial, coins: 80 };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, state: initial, updatedAt: NOW_MS })
      .mockResolvedValueOnce({ ok: false, status: 0, error: '网络连接失败，请稍后重试' })
      .mockResolvedValueOnce({ ok: true, state: updated, updatedAt: NOW_MS + 6_000 });

    const h = makeHarness({
      savedToken: 'T'.repeat(28),
      remote: { fetchState: fetchMock }
    });

    await h.coordinator.hydrate();
    expect(h.events.statuses.at(-1)).toBe('synced');

    h.advanceNow(3_000);
    await h.coordinator.pullIfStale();
    expect(h.events.statuses.at(-1)).toBe('offline');

    h.advanceNow(3_000);
    await h.coordinator.pullIfStale();
    expect(h.events.statuses.at(-1)).toBe('synced');
    expect(h.coordinator.getLatestState().coins).toBe(80);
  });

  it('bindCredentials updates saved username via SyncStorageAdapter without touching global localStorage', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const fakeLocalStorage = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn()
    };
    vi.stubGlobal('localStorage', fakeLocalStorage);
    try {
      const h = makeHarness({
        savedToken: 'U'.repeat(28),
        remote: {
          fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
          bindCredentials: vi.fn(async (_t, u) => ({ ok: true, username: `${u}_server` }))
        }
      });

      await h.coordinator.hydrate();
      const err = await h.coordinator.bindCredentials('alice', 'secret123');
      expect(err).toBeNull();
      expect(h.remote.bindCredentials).toHaveBeenCalledWith('U'.repeat(28), 'alice', 'secret123');
      expect(h.getUsername()).toBe('alice_server');
      expect(h.events.auth.at(-1)?.username).toBe('alice_server');
      expect(fakeLocalStorage.getItem).not.toHaveBeenCalled();
      expect(fakeLocalStorage.setItem).not.toHaveBeenCalled();
      expect(fakeLocalStorage.removeItem).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('changePassword guards unauthenticated calls, delegates with token, and passes through errors', async () => {
    const unauth = makeHarness();
    expect(await unauth.coordinator.changePassword('oldpass', 'newpass1')).toBe('请先登录');
    expect(unauth.remote.changePassword).not.toHaveBeenCalled();

    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const changeMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: '原密码不正确' })
      .mockResolvedValueOnce({ ok: true });

    const authed = makeHarness({
      savedToken: 'K'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
        changePassword: changeMock
      }
    });

    await authed.coordinator.hydrate();
    expect(await authed.coordinator.changePassword('badpass', 'newpass1')).toBe('原密码不正确');
    expect(changeMock).toHaveBeenCalledWith('K'.repeat(28), 'badpass', 'newpass1');
    expect(await authed.coordinator.changePassword('oldpass', 'newpass1')).toBeNull();
    expect(changeMock).toHaveBeenCalledWith('K'.repeat(28), 'oldpass', 'newpass1');
    expect(authed.getToken()).toBe('K'.repeat(28));
  });

  it('resetApiToken updates session token cleanly', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const nextToken = 'N'.repeat(28);

    const h = makeHarness({
      savedToken: 'O'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
        resetApiToken: vi.fn(async () => ({ ok: true, sessionToken: nextToken }))
      }
    });

    await h.coordinator.hydrate();
    const err = await h.coordinator.resetApiToken();
    expect(err).toBeNull();
    expect(h.remote.resetApiToken).toHaveBeenCalledWith('O'.repeat(28));
    expect(h.getToken()).toBe(nextToken);
    expect(h.events.auth.at(-1)?.token).toBe(nextToken);
  });

  it('deleteAccount clears token, username, and session cleanly without flushing dirty state', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);

    const h = makeHarness({
      savedToken: 'X'.repeat(28),
      savedUsername: 'bob',
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
        deleteAccount: vi.fn(async () => ({ ok: true }))
      }
    });

    await h.coordinator.hydrate();
    h.coordinator.notifyLocalChange({ ...initial, coins: 777 });
    const err = await h.coordinator.deleteAccount({ password: 'pw' });
    expect(err).toBeNull();
    expect(h.remote.deleteAccount).toHaveBeenCalledWith('X'.repeat(28), { password: 'pw' });
    expect(h.remote.pushState).not.toHaveBeenCalled();
    expect(h.getToken()).toBeNull();
    expect(h.getUsername()).toBeNull();
    expect(h.getLocalState()).toBeNull();
    expect(h.events.applied.at(-1)?.source).toBe('logout');
    expect(h.events.auth.at(-1)).toMatchObject({
      token: null,
      username: null,
      syncReady: false
    });
  });

  it('refreshPublicTasks flushes pending local changes before fetching public tasks', async () => {
    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const callOrder: string[] = [];

    const h = makeHarness({
      savedToken: 'P'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS })),
        pushState: vi.fn(async () => {
          callOrder.push('pushState');
          return { ok: true, updatedAt: NOW_MS };
        }),
        fetchPublicTasks: vi.fn(async () => {
          callOrder.push('fetchPublicTasks');
          return { ok: true, tasks: [] };
        })
      }
    });

    await h.coordinator.hydrate();
    h.coordinator.notifyLocalChange({ ...initial, coins: 420 });
    const res = await h.coordinator.refreshPublicTasks();
    expect(res.ok).toBe(true);
    expect(callOrder).toEqual(['pushState', 'fetchPublicTasks']);
    expect(h.remote.fetchPublicTasks).toHaveBeenCalledWith('P'.repeat(28));
  });

  it('uploadMedia delegates through CloudRemoteAdapter with active token and fails when unauthenticated', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'anim.gif', { type: 'image/gif' });

    const unauth = makeHarness();
    const unauthRes = await unauth.coordinator.uploadMedia(file);
    expect(unauthRes.ok).toBe(false);
    expect(unauth.remote.uploadMedia).not.toHaveBeenCalled();

    const initial = createDefaultState({ nowMs: NOW_MS, rng: () => 0 });
    initial.bootDate = todayStr(NOW_MS);
    const authed = makeHarness({
      savedToken: 'M'.repeat(28),
      remote: {
        fetchState: vi.fn(async () => ({ ok: true, state: initial, updatedAt: NOW_MS }))
      }
    });

    await authed.coordinator.hydrate();
    const res = await authed.coordinator.uploadMedia(file);
    expect(res).toEqual({ ok: true, url: '/api/media/demo.gif', kind: 'image' });
    expect(authed.remote.uploadMedia).toHaveBeenCalledWith('M'.repeat(28), file);
  });
});
