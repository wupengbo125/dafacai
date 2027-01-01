import { describe, expect, it } from 'vitest';
import { createInMemoryAccountStore } from './account-store';
import { sha256Hex } from './account-commands';
import { handleApiRequest } from './index';

function makeAuthedRequest(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}
) {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.token) {
    headers.authorization = `Bearer ${options.token}`;
  }
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  return new Request(`https://example.com${path}`, {
    method: options.method ?? 'GET',
    headers,
    body
  });
}

async function seedLegacyAccount(
  store: ReturnType<typeof createInMemoryAccountStore>,
  token: string,
  initialState: Record<string, unknown>
) {
  const hash = await sha256Hex(token);
  await store.create(hash, JSON.stringify(initialState), 1);
  return hash;
}

async function readSavedState(
  store: ReturnType<typeof createInMemoryAccountStore>,
  hash: string
): Promise<Record<string, unknown>> {
  const row = await store.findByHash(hash);
  return JSON.parse(row!.stateJson) as Record<string, unknown>;
}

describe('POST /api/ledger integer yuan validation & DELETE /api/ledger/:id', () => {
  const token = 'testTokenIntegerLedger123456';

  async function postLedger(amount: unknown, initialState: Record<string, unknown> = { coins: 30, ledger: [] }) {
    const store = createInMemoryAccountStore();
    const hash = await seedLegacyAccount(store, token, initialState);
    const res = await handleApiRequest(
      makeAuthedRequest('/api/ledger', {
        method: 'POST',
        token,
        body: { title: '测试记账', amount }
      }),
      store
    );
    const data = (await res.json()) as Record<string, unknown>;
    const saved = await readSavedState(store, hash);
    return { status: res.status, data, saved, store, hash };
  }

  it('rejects fractional amount with 400 and does not mutate coins', async () => {
    const res = await postLedger(1.5, { coins: 30, ledger: [] });
    expect(res.status, JSON.stringify(res.data)).toBe(400);
    expect(String(res.data.error)).toContain('整数');
    expect(res.saved.coins).toBe(30);
    expect(res.saved.ledger).toHaveLength(0);
  });

  it('rejects negative fractional, numeric-string fractional, zero, and boolean amounts', async () => {
    for (const bad of [-0.5, '2.3', 0, true, false, null, '']) {
      const res = await postLedger(bad, { coins: 30, ledger: [] });
      expect(res.status, `amount=${String(bad)}`).toBe(400);
      expect(res.saved.coins, `amount=${String(bad)}`).toBe(30);
    }
  });

  it('accepts positive and negative integer amounts, updates coins, and enforces eligibility', async () => {
    const gain = await postLedger(10, { coins: 30, ledger: [] });
    expect(gain.status).toBe(201);
    expect(gain.data.coins).toBe(40);
    expect(gain.saved.coins).toBe(40);

    const loss = await postLedger(-40_000, {
      coins: 50_000,
      style: 'lab_cow',
      soundTheme: 'chime',
      companion: { spirit: 'cloud', hidden: false },
      ledger: []
    });
    expect(loss.status).toBe(201);
    expect(loss.data.coins).toBe(10_000);
    expect(loss.saved.coins).toBe(10_000);
    expect(loss.saved.style).toBe('celestial');
    expect(loss.saved.soundTheme).toBe('jade');
    expect((loss.saved.companion as { spirit: string }).spirit).toBe('fox');
  });

  it('deletes a ledger entry and refunds coins', async () => {
    const { store, data, hash } = await postLedger(-25, { coins: 100, ledger: [] });
    const entryId = (data.entry as { id: number }).id;

    const delRes = await handleApiRequest(
      makeAuthedRequest(`/api/ledger/${entryId}`, { method: 'DELETE', token }),
      store
    );
    expect(delRes.status).toBe(200);
    const delData = (await delRes.json()) as { coins: number; deleted: { id: number } };
    expect(delData.coins).toBe(100);
    expect(delData.deleted.id).toBe(entryId);
    expect((await readSavedState(store, hash)).coins).toBe(100);

    const missing = await handleApiRequest(
      makeAuthedRequest(`/api/ledger/${entryId}`, { method: 'DELETE', token }),
      store
    );
    expect(missing.status).toBe(404);
  });
});

describe('Auth lifecycle (register, login, bind, reset-token, delete-account)', () => {
  it('requires confirm text for legacy token account and deletes it', async () => {
    const token = 'testTokenDeleteAccount123456';
    const store = createInMemoryAccountStore();
    const hash = await seedLegacyAccount(store, token, { coins: -100, ledger: [] });

    const badRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/delete-account', {
        method: 'POST',
        token,
        body: { confirm: '不对' }
      }),
      store
    );
    expect(badRes.status).toBe(400);
    expect(await store.exists(hash)).toBe(true);

    const okRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/delete-account', {
        method: 'POST',
        token,
        body: { confirm: '注销' }
      }),
      store
    );
    expect(okRes.status).toBe(200);
    expect(await store.exists(hash)).toBe(false);
  });

  it('registers with username/password, logs in, resets token, deletes account, and frees username immediately', async () => {
    const store = createInMemoryAccountStore();

    const regRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/register', {
        method: 'POST',
        body: { username: '财神测试', password: 'password123', state: { coins: 88, ledger: [] } }
      }),
      store
    );
    expect(regRes.status).toBe(201);
    const regData = (await regRes.json()) as { sessionToken: string; username: string };
    expect(regData.username).toBe('财神测试');
    expect(regData.sessionToken).toBeTruthy();

    // Duplicate username rejected
    const dupRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/register', {
        method: 'POST',
        body: { username: '财神测试', password: 'password123' }
      }),
      store
    );
    expect(dupRes.status).toBe(409);

    // Login succeeds with correct password, fails with wrong password
    const badLogin = await handleApiRequest(
      makeAuthedRequest('/api/auth/login', {
        method: 'POST',
        body: { username: '财神测试', password: 'wrongpassword' }
      }),
      store
    );
    expect(badLogin.status).toBe(401);

    const loginRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/login', {
        method: 'POST',
        body: { username: '财神测试', password: 'password123' }
      }),
      store
    );
    expect(loginRes.status).toBe(200);
    const loginData = (await loginRes.json()) as { sessionToken: string };

    // Reset token invalidates old session token and returns new one
    const resetRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/reset-token', {
        method: 'POST',
        token: loginData.sessionToken
      }),
      store
    );
    expect(resetRes.status).toBe(200);
    const resetData = (await resetRes.json()) as { sessionToken: string };
    expect(resetData.sessionToken).not.toBe(loginData.sessionToken);

    const oldAfterReset = await handleApiRequest(
      makeAuthedRequest('/api/state', { token: loginData.sessionToken }),
      store
    );
    expect(oldAfterReset.status).toBe(401);

    // Delete requires correct password
    const badDel = await handleApiRequest(
      makeAuthedRequest('/api/auth/delete-account', {
        method: 'POST',
        token: resetData.sessionToken,
        body: { password: 'wrong' }
      }),
      store
    );
    expect(badDel.status).toBe(401);

    const delRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/delete-account', {
        method: 'POST',
        token: resetData.sessionToken,
        body: { password: 'password123' }
      }),
      store
    );
    expect(delRes.status).toBe(200);

    // Username is freed immediately
    const reregRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/register', {
        method: 'POST',
        body: { username: '财神测试', password: 'newpassword1' }
      }),
      store
    );
    expect(reregRes.status).toBe(201);
  });

  it('binds credentials onto a legacy token account and preserves its state', async () => {
    const legacyToken = 'legacyBindToken1234567890';
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, legacyToken, { coins: 777, ledger: [] });

    const bindRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/bind', {
        method: 'POST',
        token: legacyToken,
        body: { username: '绑定宿主', password: 'bindpassword1' }
      }),
      store
    );
    expect(bindRes.status).toBe(200);

    const loginRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/login', {
        method: 'POST',
        body: { username: '绑定宿主', password: 'bindpassword1' }
      }),
      store
    );
    expect(loginRes.status).toBe(200);
    const loginData = (await loginRes.json()) as { state: { coins: number } };
    expect(loginData.state.coins).toBe(777);
  });

  it('changes password with validation and keeps the existing session token valid', async () => {
    const store = createInMemoryAccountStore();

    // Legacy account without password -> 400
    const legacyToken = 'legacyNoPassToken1234567890';
    await seedLegacyAccount(store, legacyToken, { coins: 10, ledger: [] });
    const legacyRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/change-password', {
        method: 'POST',
        token: legacyToken,
        body: { currentPassword: 'oldpassword', newPassword: 'newpassword1' }
      }),
      store
    );
    expect(legacyRes.status).toBe(400);

    // Register normal account
    const regRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/register', {
        method: 'POST',
        body: { username: '改密测试', password: 'oldpassword', state: { coins: 55, ledger: [] } }
      }),
      store
    );
    expect(regRes.status).toBe(201);
    const { sessionToken } = (await regRes.json()) as { sessionToken: string };

    // Wrong current password -> 401
    const wrongCur = await handleApiRequest(
      makeAuthedRequest('/api/auth/change-password', {
        method: 'POST',
        token: sessionToken,
        body: { currentPassword: 'wrongpassword', newPassword: 'newpassword1' }
      }),
      store
    );
    expect(wrongCur.status).toBe(401);

    // Too-short new password -> 400
    const shortNew = await handleApiRequest(
      makeAuthedRequest('/api/auth/change-password', {
        method: 'POST',
        token: sessionToken,
        body: { currentPassword: 'oldpassword', newPassword: '123' }
      }),
      store
    );
    expect(shortNew.status).toBe(400);

    // Same password as current -> 400
    const sameNew = await handleApiRequest(
      makeAuthedRequest('/api/auth/change-password', {
        method: 'POST',
        token: sessionToken,
        body: { currentPassword: 'oldpassword', newPassword: 'oldpassword' }
      }),
      store
    );
    expect(sameNew.status).toBe(400);

    // Valid change -> 200 { ok: true }
    const okRes = await handleApiRequest(
      makeAuthedRequest('/api/auth/change-password', {
        method: 'POST',
        token: sessionToken,
        body: { currentPassword: 'oldpassword', newPassword: 'newpassword1' }
      }),
      store
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true });

    // Old password login fails (401)
    const oldLogin = await handleApiRequest(
      makeAuthedRequest('/api/auth/login', {
        method: 'POST',
        body: { username: '改密测试', password: 'oldpassword' }
      }),
      store
    );
    expect(oldLogin.status).toBe(401);

    // New password login succeeds (200)
    const newLogin = await handleApiRequest(
      makeAuthedRequest('/api/auth/login', {
        method: 'POST',
        body: { username: '改密测试', password: 'newpassword1' }
      }),
      store
    );
    expect(newLogin.status).toBe(200);

    // Existing session token still works
    const stateRes = await handleApiRequest(
      makeAuthedRequest('/api/state', { token: sessionToken }),
      store
    );
    expect(stateRes.status).toBe(200);
  });
});

describe('State GET/PUT and Summary', () => {
  const token = 'stateSummaryToken1234567890';

  it('enforces eligibility on PUT /api/state and summarizes balances in GET /api/summary', async () => {
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, token, { name: '张三', coins: 100, ledger: [] });

    const putRes = await handleApiRequest(
      makeAuthedRequest('/api/state', {
        method: 'PUT',
        token,
        body: {
          state: {
            name: '张三',
            coins: 0,
            style: 'lab_canola',
            soundTheme: 'chime',
            companion: { spirit: 'cloud', hidden: false },
            ledger: [{ id: 1, title: '测试', amount: 100, at: '2026-12-14 09:00' }],
            mistakes: [{ id: 1, title: '晚睡', cost: 50, todayDate: '', todayCount: 0, totalCount: 0 }]
          }
        }
      }),
      store
    );
    expect(putRes.status).toBe(200);

    const getRes = await handleApiRequest(makeAuthedRequest('/api/state', { token }), store);
    expect(getRes.status).toBe(200);
    const getData = (await getRes.json()) as {
      state: { style: string; soundTheme: string; companion: { spirit: string | null } };
    };
    expect(getData.state.style).toBe('qianzhuang');
    expect(getData.state.soundTheme).toBe('jade');
    expect(getData.state.companion.spirit).toBe('mycat');

    const sumRes = await handleApiRequest(
      makeAuthedRequest('/api/summary?limit=5', { token }),
      store
    );
    expect(sumRes.status).toBe(200);
    const sumData = (await sumRes.json()) as {
      ok: boolean;
      name: string;
      coins: number;
      recentLedger: unknown[];
      mistakes: { title: string }[];
    };
    expect(sumData.ok).toBe(true);
    expect(sumData.name).toBe('张三');
    expect(sumData.coins).toBe(0);
    expect(sumData.recentLedger).toHaveLength(1);
    expect(sumData.mistakes.some((m) => m.title === '晚睡')).toBe(true);
  });
});

describe('Mistakes CRUD, trigger, and undo', () => {
  const token = 'mistakesCrudToken1234567890';

  it('creates, updates, triggers (downgrading eligibility), undoes, and deletes a mistake', async () => {
    const store = createInMemoryAccountStore();
    const hash = await seedLegacyAccount(store, token, {
      coins: 50_000,
      streak: 5,
      style: 'lab_cow',
      soundTheme: 'chime',
      companion: { spirit: 'cloud', hidden: false },
      ledger: [],
      mistakes: [{ id: 1, title: '刷短视频', cost: 40_000, todayDate: '', todayCount: 0, totalCount: 0 }]
    });

    // Create mistake
    const createRes = await handleApiRequest(
      makeAuthedRequest('/api/mistakes', {
        method: 'POST',
        token,
        body: { title: '熬夜', cost: 200 }
      }),
      store
    );
    expect(createRes.status).toBe(201);
    const created = ((await createRes.json()) as { mistake: { id: number; title: string } }).mistake;
    expect(created.title).toBe('熬夜');

    // Update mistake
    const updateRes = await handleApiRequest(
      makeAuthedRequest(`/api/mistakes/${created.id}`, {
        method: 'PATCH',
        token,
        body: { title: '熬夜加班', cost: 300 }
      }),
      store
    );
    expect(updateRes.status).toBe(200);
    expect(((await updateRes.json()) as { mistake: { cost: number } }).mistake.cost).toBe(300);

    // Trigger high-cost mistake -> coins drop, cosmetics downgrade
    const trigRes = await handleApiRequest(
      makeAuthedRequest('/api/mistakes/trigger', {
        method: 'POST',
        token,
        body: { id: 1 }
      }),
      store
    );
    expect(trigRes.status).toBe(200);
    const trigData = (await trigRes.json()) as { coins: number };
    expect(trigData.coins).toBe(10_000);
    const afterTrig = await readSavedState(store, hash);
    expect(afterTrig.streak).toBe(0);
    expect(afterTrig.style).toBe('celestial');
    expect(afterTrig.soundTheme).toBe('jade');
    expect((afterTrig.companion as { spirit: string }).spirit).toBe('fox');

    // Undo restores coins
    const undoRes = await handleApiRequest(
      makeAuthedRequest('/api/mistakes/undo', {
        method: 'POST',
        token,
        body: { id: 1 }
      }),
      store
    );
    expect(undoRes.status).toBe(200);
    expect(((await undoRes.json()) as { coins: number }).coins).toBe(50_000);

    // Second undo returns 404
    const undoAgain = await handleApiRequest(
      makeAuthedRequest('/api/mistakes/undo', {
        method: 'POST',
        token,
        body: { id: 1 }
      }),
      store
    );
    expect(undoAgain.status).toBe(404);

    // Delete mistake
    const delRes = await handleApiRequest(
      makeAuthedRequest(`/api/mistakes/${created.id}`, { method: 'DELETE', token }),
      store
    );
    expect(delRes.status).toBe(200);
  });
});

describe('Tasks CRUD, public toggle, discover, and import', () => {
  const ownerToken = 'ownerTasksToken1234567890';
  const viewerToken = 'viewerTasksToken1234567890';

  it('creates, updates, toggles public, discovers from another account, imports, and deletes a task', async () => {
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, ownerToken, { name: '发布者', coins: 100, ledger: [] });
    await seedLegacyAccount(store, viewerToken, { name: '订阅者', coins: 100, ledger: [] });

    // Create task
    const createRes = await handleApiRequest(
      makeAuthedRequest('/api/tasks', {
        method: 'POST',
        token: ownerToken,
        body: {
          title: '八段锦',
          desc: '晨练一套',
          minutes: 10,
          ratePerMin: 5,
          timeWindows: [{ startTime: '06:00', endTime: '22:00' }],
          weekdays: [0, 1, 2, 3, 4, 5, 6]
        }
      }),
      store
    );
    expect(createRes.status).toBe(201);
    const createdTask = ((await createRes.json()) as { task: { id: number; title: string } }).task;
    expect(createdTask.title).toBe('八段锦');

    // Update task
    const updateRes = await handleApiRequest(
      makeAuthedRequest(`/api/tasks/${createdTask.id}`, {
        method: 'PATCH',
        token: ownerToken,
        body: { title: '八段锦精选', minutes: 12 }
      }),
      store
    );
    expect(updateRes.status).toBe(200);
    expect(((await updateRes.json()) as { task: { title: string } }).task.title).toBe('八段锦精选');

    // Toggle public
    const pubRes = await handleApiRequest(
      makeAuthedRequest(`/api/tasks/${createdTask.id}/public`, {
        method: 'POST',
        token: ownerToken,
        body: { isPublic: true }
      }),
      store
    );
    expect(pubRes.status).toBe(200);
    const pubData = (await pubRes.json()) as { isPublic: boolean; publicId: string };
    expect(pubData.isPublic).toBe(true);
    expect(pubData.publicId).toBeTruthy();

    // Viewer discovers public task
    const discoverRes = await handleApiRequest(
      makeAuthedRequest('/api/public-tasks', { token: viewerToken }),
      store
    );
    expect(discoverRes.status).toBe(200);
    const listData = (await discoverRes.json()) as {
      tasks: Array<{ publicId: string; isMine: boolean; ownerName: string }>;
    };
    const found = listData.tasks.find((t) => t.publicId === pubData.publicId);
    expect(found).toBeDefined();
    expect(found?.isMine).toBe(false);
    expect(found?.ownerName).toBe('发布者');

    // Viewer imports public task
    const importRes = await handleApiRequest(
      makeAuthedRequest(`/api/public-tasks/${pubData.publicId}/import`, {
        method: 'POST',
        token: viewerToken
      }),
      store
    );
    expect(importRes.status).toBe(201);

    // Importing again conflicts with 409
    const dupImport = await handleApiRequest(
      makeAuthedRequest(`/api/public-tasks/${pubData.publicId}/import`, {
        method: 'POST',
        token: viewerToken
      }),
      store
    );
    expect(dupImport.status).toBe(409);

    // Owner cannot import their own public task
    const selfImport = await handleApiRequest(
      makeAuthedRequest(`/api/public-tasks/${pubData.publicId}/import`, {
        method: 'POST',
        token: ownerToken
      }),
      store
    );
    expect(selfImport.status).toBe(409);

    // Delete task
    const delRes = await handleApiRequest(
      makeAuthedRequest(`/api/tasks/${createdTask.id}`, {
        method: 'DELETE',
        token: ownerToken
      }),
      store
    );
    expect(delRes.status).toBe(200);
  });
});

describe('Profile update & Media validation', () => {
  const token = 'profileMediaToken1234567890';

  it('updates profile and enforces coin eligibility for style/soundTheme/spirit', async () => {
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, token, { coins: 0, ledger: [] });

    const res = await handleApiRequest(
      makeAuthedRequest('/api/profile', {
        method: 'PATCH',
        token,
        body: {
          name: '新昵称',
          themeMode: 'dark',
          style: 'lab_cow',
          soundTheme: 'chime',
          sound: false,
          spirit: 'cloud'
        }
      }),
      store
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      profile: {
        name: string;
        themeMode: string;
        style: string;
        soundTheme: string;
        sound: boolean;
        spirit: string | null;
      };
    };
    expect(data.profile.name).toBe('新昵称');
    expect(data.profile.themeMode).toBe('dark');
    expect(data.profile.style).toBe('qianzhuang');
    expect(data.profile.soundTheme).toBe('jade');
    expect(data.profile.sound).toBe(false);
    expect(data.profile.spirit).toBe('mycat');
  });

  it('serves /api/media/spec and guards /api/media uploads', async () => {
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, token, { coins: 100, ledger: [] });

    const specRes = await handleApiRequest(makeAuthedRequest('/api/media/spec'), store);
    expect(specRes.status).toBe(200);
    expect(((await specRes.json()) as { ok: boolean }).ok).toBe(true);

    // Unauthenticated upload returns 401
    const unauth = await handleApiRequest(
      makeAuthedRequest('/api/media', {
        method: 'POST',
        body: { contentType: 'image/png', base64: 'iVBORw0KGgo=' }
      }),
      store
    );
    expect(unauth.status).toBe(401);

    // Authenticated without bucket returns 503
    const noBucket = await handleApiRequest(
      makeAuthedRequest('/api/media', {
        method: 'POST',
        token,
        body: { contentType: 'image/png', base64: 'iVBORw0KGgo=' }
      }),
      store
    );
    expect(noBucket.status).toBe(503);

    // Authenticated with bucket rejects unsupported MIME
    const fakeBucket = {
      async get() {
        return null;
      },
      async put() {}
    };
    const badMime = await handleApiRequest(
      makeAuthedRequest('/api/media', {
        method: 'POST',
        token,
        body: { contentType: 'text/plain', base64: btoa('hello') }
      }),
      store,
      fakeBucket
    );
    expect(badMime.status).toBe(415);
  });

  it('rejects unauthenticated POST /api/media with 401 before parsing invalid JSON, empty multipart, or oversized Content-Length', async () => {
    const store = createInMemoryAccountStore();
    await seedLegacyAccount(store, token, { coins: 100, ledger: [] });
    const fakeBucket = {
      async get() {
        return null;
      },
      async put() {}
    };

    const unauthInvalidJson = new Request('https://example.com/api/media', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid-json'
    });
    const resJson = await handleApiRequest(unauthInvalidJson, store, fakeBucket);
    expect(resJson.status).toBe(401);
    expect(unauthInvalidJson.bodyUsed).toBe(false);

    const emptyForm = new FormData();
    const unauthEmptyMultipart = new Request('https://example.com/api/media', {
      method: 'POST',
      body: emptyForm
    });
    const resMultipart = await handleApiRequest(unauthEmptyMultipart, store, fakeBucket);
    expect(resMultipart.status).toBe(401);
    expect(unauthEmptyMultipart.bodyUsed).toBe(false);

    const unauthOversized = new Request('https://example.com/api/media', {
      method: 'POST',
      headers: {
        'content-type': 'image/png',
        'content-length': String(100 * 1024 * 1024)
      },
      body: new Uint8Array([1, 2, 3])
    });
    const resOversized = await handleApiRequest(unauthOversized, store, fakeBucket);
    expect(resOversized.status).toBe(401);
    expect(unauthOversized.bodyUsed).toBe(false);
  });
});
