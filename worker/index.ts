import {
  CURATED_PUBLIC_TASKS,
  addLedgerEntryOnRecord,
  deleteLedgerEntryOnRecord,
  deriveMistakeLedgerStats,
  enforceEligibilityOnRecord,
  entryDateKey,
  normalizeLedgerList,
  normalizePublicTaskDefinition,
  reconcileLinkedTasksOnRecord,
  resolveRecordLedger,
  normalizeMistakeList,
  nowStamp,
  periodStartKeyCN,
  round2,
  sortLedgerDesc,
  summarizeLedgerSimple,
  triggerMistakeOnRecord,
  undoLatestMistakeOnRecord,
  type PublicTaskDefinition
} from '../lib/host-domain';
import {
  createD1AccountStore,
  type AccountStore,
  type D1Database
} from './account-store';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface R2ObjectBodyLike {
  body: ReadableStream | null;
  size: number;
  httpMetadata?: { contentType?: string };
  httpEtag?: string;
}

interface R2BucketLike {
  get(key: string, options?: { range?: { offset?: number; length?: number } }): Promise<R2ObjectBodyLike | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  // Preview-only: read-only fallback for unchanged large assets not re-uploaded.
  PROD_ASSETS?: Fetcher;
  MEDIA_BUCKET?: R2BucketLike;
}

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const ALLOWED_MEDIA_MIME: Record<string, { ext: string; kind: 'image' | 'video' }> = {
  'image/gif': { ext: 'gif', kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'image/png': { ext: 'png', kind: 'image' },
  'image/jpeg': { ext: 'jpg', kind: 'image' },
  'video/mp4': { ext: 'mp4', kind: 'video' },
  'video/webm': { ext: 'webm', kind: 'video' },
  'video/quicktime': { ext: 'mov', kind: 'video' }
};

const TOKEN_RE = /^[A-Za-z0-9]{20,60}$/;
const MAX_STATE_CHARS = 512_000;
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Host-Token'
};

interface AuthedAccount {
  hash: string;
  state: Record<string, unknown>;
  rawParsed: unknown;
  updatedAt: number;
  username: string | null;
}

const USERNAME_RE = /^[\u4e00-\u9fffA-Za-z0-9_]{2,20}$/;

function validateCredentials(
  username: string,
  password: string
): { error?: string; username: string } {
  const name = username.trim();
  if (!USERNAME_RE.test(name)) {
    return { error: '用户名需为 2–20 位中文、字母、数字或下划线', username: name };
  }
  if (password.length < 6 || password.length > 64) {
    return { error: '密码需为 6–64 位，自己记得住就行', username: name };
  }
  return { username: name };
}

function randomToken(length = 40): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) out += chars[(bytes[i] ?? 0) % chars.length];
  return out;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const PBKDF2_ITERATIONS = 100_000;

async function hashPassword(password: string): Promise<string> {
  const salt: Uint8Array<ArrayBuffer> = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToB64(salt)}$${bytesToB64(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  try {
    const salt = b64ToBytes(parts[2] ?? '');
    const expected = b64ToBytes(parts[3] ?? '');
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      key,
      expected.length * 8
    );
    const actual = new Uint8Array(bits);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= (actual[i] ?? 0) ^ (expected[i] ?? 0);
    return diff === 0;
  } catch {
    return false;
  }
}

async function createSession(store: AccountStore, accountHash: string): Promise<string> {
  const token = randomToken(40);
  await store.createSession(await sha256Hex(token), accountHash, Date.now());
  return token;
}

/** 令牌 → 账号内部键：先认旧密钥（哈希即账号键，未被重置禁用时），再认登录会话令牌。 */
async function resolveAccountHash(
  store: AccountStore,
  token: string
): Promise<string | null> {
  if (!TOKEN_RE.test(token)) return null;
  const hash = await sha256Hex(token);
  const direct = await store.findByHash(hash);
  if (direct && !direct.legacyTokenDisabled) return hash;
  return store.findSessionAccountHash(hash);
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

async function sha256Hex(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readToken(request: Request): string {
  const auth = request.headers.get('Authorization') || '';
  if (auth.slice(0, 7).toLowerCase() === 'bearer ') {
    const bearer = auth.slice(7).trim();
    if (bearer) return bearer;
  }
  return (request.headers.get('X-Host-Token') || '').trim();
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseLimit(raw: string | null, fallback: number, max: number): number {
  const n = Number.parseInt(raw || '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, n));
}

function parseStateJson(stateJson: string): {
  rawParsed: unknown;
  record: Record<string, unknown>;
} {
  try {
    const raw = JSON.parse(stateJson);
    const record =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return { rawParsed: raw, record };
  } catch {
    return { rawParsed: null, record: {} };
  }
}

async function loadAuthedAccount(
  store: AccountStore,
  request: Request
): Promise<{ response?: Response; account?: AuthedAccount }> {
  const token = readToken(request);
  if (!TOKEN_RE.test(token)) {
    return { response: json({ error: '未登录或密钥无效' }, 401) };
  }

  const hash = await resolveAccountHash(store, token);
  const row = hash ? await store.findByHash(hash) : null;
  if (!hash || !row) {
    return { response: json({ error: '登录已失效，请重新登录' }, 401) };
  }

  const { rawParsed, record } = parseStateJson(row.stateJson);
  return {
    account: {
      hash,
      state: record,
      rawParsed,
      updatedAt: row.updatedAt,
      username: row.username
    }
  };
}

function extractOwnerPublicTasks(
  hash: string,
  state: Record<string, unknown>
): Array<{ publicId: string; ownerTaskId: number; taskJson: string }> {
  if (!Array.isArray(state.tasks)) return [];
  const out: Array<{ publicId: string; ownerTaskId: number; taskJson: string }> = [];
  const seen = new Set<string>();
  for (const raw of state.tasks) {
    if (!raw || typeof raw !== 'object') continue;
    const t = raw as Record<string, unknown>;
    if (t.isPublic !== true) continue;
    if (typeof t.sourcePublicId === 'string' && t.sourcePublicId.trim()) continue;
    const taskId = Number(t.id);
    if (!Number.isFinite(taskId)) continue;
    const rawPubId = typeof t.publicId === 'string' ? t.publicId.trim() : '';
    const publicId =
      rawPubId && rawPubId.length <= 64 ? rawPubId : `pub_${hash.slice(0, 12)}_${Math.trunc(taskId)}`;
    if (seen.has(publicId)) continue;
    seen.add(publicId);
    const def = normalizePublicTaskDefinition(t);
    out.push({
      publicId,
      ownerTaskId: Math.trunc(taskId),
      taskJson: JSON.stringify(def)
    });
  }
  return out;
}

async function syncPublicTasksForAccount(
  store: AccountStore,
  hash: string,
  state: Record<string, unknown>,
  now: number
): Promise<void> {
  const ownerName =
    typeof state.name === 'string' && state.name.trim() ? state.name.trim().slice(0, 24) : '宿主';
  const publicItems = extractOwnerPublicTasks(hash, state);
  await store.syncOwnerPublicTasks(hash, ownerName, publicItems, now);
}

async function resolveLinkedTasksForAccount(
  store: AccountStore,
  hash: string,
  state: Record<string, unknown>,
  rawParsed: unknown
): Promise<{ state: Record<string, unknown>; rawParsed: unknown; updatedAt?: number }> {
  if (!Array.isArray(state.tasks)) {
    return { state, rawParsed };
  }
  const linkedIds: string[] = [];
  for (const raw of state.tasks) {
    if (!raw || typeof raw !== 'object') continue;
    const sid = (raw as Record<string, unknown>).sourcePublicId;
    if (typeof sid === 'string' && sid.trim()) {
      linkedIds.push(sid.trim());
    }
  }
  if (linkedIds.length === 0) {
    return { state, rawParsed };
  }

  const rows = await store.findPublicTasksByIds(linkedIds);
  const publicMap = new Map<string, { ownerName: string; task: PublicTaskDefinition }>();
  for (const curated of CURATED_PUBLIC_TASKS) {
    publicMap.set(curated.publicId, {
      ownerName: curated.ownerName,
      task: curated.task
    });
  }
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.taskJson);
      publicMap.set(row.publicId, {
        ownerName: row.ownerName || '宿主',
        task: normalizePublicTaskDefinition(parsed)
      });
    } catch {
      // Ignore malformed rows
    }
  }

  const reconciled = reconcileLinkedTasksOnRecord(state, publicMap);
  if (!reconciled.changed) {
    return { state, rawParsed };
  }

  const now = Date.now();
  const nextJson = JSON.stringify(reconciled.state);
  if (nextJson.length <= MAX_STATE_CHARS) {
    await store.updateState(hash, nextJson, now);
  }
  return { state: reconciled.state, rawParsed: reconciled.state, updatedAt: now };
}

async function saveAuthedState(
  store: AccountStore,
  hash: string,
  state: Record<string, unknown>
): Promise<{ response?: Response; updatedAt?: number }> {
  const enforced = enforceEligibilityOnRecord(state);
  const stateJson = JSON.stringify(enforced);
  if (stateJson.length > MAX_STATE_CHARS) {
    return { response: json({ error: '数据体过大' }, 413) };
  }

  const now = Date.now();
  const updated = await store.updateState(hash, stateJson, now);
  if (!updated) {
    return { response: json({ error: '密钥不存在' }, 401) };
  }

  await syncPublicTasksForAccount(store, hash, enforced, now);
  return { updatedAt: now };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && env.PROD_ASSETS && /\.[a-z0-9]+$/i.test(url.pathname)) {
        return env.PROD_ASSETS.fetch(request);
      }
      return assetRes;
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const store = createD1AccountStore(env.DB);

    try {
      await store.ensureReady();

      if (url.pathname === '/api/auth/register' && request.method === 'POST') {
        const body = await readJsonBody(request);
        const rawState = body?.state ?? null;
        if (
          rawState !== null &&
          (typeof rawState !== 'object' || Array.isArray(rawState))
        ) {
          return json({ error: '初始数据格式无效' }, 400);
        }
        const stateJson = JSON.stringify(rawState);
        if (stateJson.length > MAX_STATE_CHARS) {
          return json({ error: '数据体过大' }, 413);
        }
        const now = Date.now();

        // 旧版密钥注册（兼容老客户端）：密钥本身就是 API token。
        const legacyToken = typeof body?.token === 'string' ? body.token.trim() : '';
        if (legacyToken && typeof body?.username !== 'string') {
          if (!TOKEN_RE.test(legacyToken)) {
            return json({ error: '密钥需为 20–60 位数字或字母' }, 400);
          }
          const hash = await sha256Hex(legacyToken);
          if (await store.exists(hash)) {
            return json({ error: '该密钥已被注册，请直接登录或更换' }, 409);
          }
          await store.create(hash, stateJson, now);
          if (rawState && typeof rawState === 'object' && !Array.isArray(rawState)) {
            await syncPublicTasksForAccount(store, hash, rawState as Record<string, unknown>, now);
          }
          return json({ ok: true, state: rawState, updatedAt: now, username: null }, 201);
        }

        const cred = validateCredentials(
          typeof body?.username === 'string' ? body.username : '',
          typeof body?.password === 'string' ? body.password : ''
        );
        if (cred.error) return json({ error: cred.error }, 400);
        const username = cred.username;
        if (await store.findByUsernameLower(username.toLowerCase())) {
          return json({ error: '这个用户名已被占用，换一个试试' }, 409);
        }
        const accountHash = await sha256Hex(randomToken(48));
        try {
          await store.createWithCredentials(
            accountHash,
            stateJson,
            now,
            username,
            await hashPassword(String(body?.password ?? ''))
          );
        } catch {
          return json({ error: '这个用户名已被占用，换一个试试' }, 409);
        }
        if (rawState && typeof rawState === 'object' && !Array.isArray(rawState)) {
          await syncPublicTasksForAccount(store, accountHash, rawState as Record<string, unknown>, now);
        }
        const sessionToken = await createSession(store, accountHash);
        return json(
          { ok: true, state: rawState, updatedAt: now, sessionToken, username },
          201
        );
      }

      if (url.pathname === '/api/auth/login' && request.method === 'POST') {
        const body = await readJsonBody(request);

        // 用户名+密码登录（与 API token 同一账号、同一份数据）。
        if (typeof body?.username === 'string' && body.username.trim()) {
          const username = body.username.trim();
          const password = typeof body?.password === 'string' ? body.password : '';
          if (!password) return json({ error: '请输入用户名和密码' }, 400);
          const found = await store.findByUsernameLower(username.toLowerCase());
          if (!found || !found.row.passwordHash) {
            return json({ error: '用户名不存在，检查一下或先注册' }, 404);
          }
          if (!(await verifyPassword(password, found.row.passwordHash))) {
            return json({ error: '密码不对，再想想' }, 401);
          }
          const { rawParsed, record } = parseStateJson(found.row.stateJson);
          const resolved = await resolveLinkedTasksForAccount(
            store,
            found.tokenHash,
            record,
            rawParsed
          );
          const sessionToken = await createSession(store, found.tokenHash);
          return json({
            ok: true,
            state: resolved.rawParsed,
            updatedAt: resolved.updatedAt ?? found.row.updatedAt,
            sessionToken,
            username: found.row.username
          });
        }

        // API Token（旧密钥）登录。
        const token = typeof body?.token === 'string' ? body.token.trim() : '';
        if (!TOKEN_RE.test(token)) {
          return json({ error: '旧密钥需为 20–60 位数字或字母' }, 400);
        }
        const hash = await resolveAccountHash(store, token);
        const row = hash ? await store.findByHash(hash) : null;
        if (!hash || !row) {
          return json({ error: '这个密钥对应的账号不存在' }, 404);
        }
        const { rawParsed, record } = parseStateJson(row.stateJson);
        const resolved = await resolveLinkedTasksForAccount(store, hash, record, rawParsed);
        return json({
          ok: true,
          state: resolved.rawParsed,
          updatedAt: resolved.updatedAt ?? row.updatedAt,
          sessionToken: token,
          username: row.username
        });
      }

      if (url.pathname === '/api/auth/bind' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }
        if (loaded.account.username) {
          return json({ error: `已绑定用户名「${loaded.account.username}」` }, 409);
        }
        const body = await readJsonBody(request);
        const cred = validateCredentials(
          typeof body?.username === 'string' ? body.username : '',
          typeof body?.password === 'string' ? body.password : ''
        );
        if (cred.error) return json({ error: cred.error }, 400);
        const username = cred.username;
        if (await store.findByUsernameLower(username.toLowerCase())) {
          return json({ error: '这个用户名已被占用，换一个试试' }, 409);
        }
        try {
          await store.bindCredentials(
            loaded.account.hash,
            username,
            await hashPassword(String(body?.password ?? ''))
          );
        } catch {
          return json({ error: '这个用户名已被占用，换一个试试' }, 409);
        }
        return json({ ok: true, username });
      }

      if (url.pathname === '/api/auth/reset-token' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }
        await store.setLegacyTokenDisabled(loaded.account.hash);
        await store.deleteSessions(loaded.account.hash);
        const sessionToken = await createSession(store, loaded.account.hash);
        return json({ ok: true, sessionToken });
      }

      if (url.pathname === '/api/state' && request.method === 'GET') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }
        const resolved = await resolveLinkedTasksForAccount(
          store,
          loaded.account.hash,
          loaded.account.state,
          loaded.account.rawParsed
        );
        return json({
          ok: true,
          state: resolved.rawParsed,
          updatedAt: resolved.updatedAt ?? loaded.account.updatedAt,
          username: loaded.account.username
        });
      }

      if (url.pathname === '/api/public-tasks' && request.method === 'GET') {
        const token = readToken(request);
        const viewerHash = (await resolveAccountHash(store, token)) ?? '';
        const rows = await store.listPublicTasks();
        const tasks = [];
        for (const row of rows) {
          try {
            const parsed = JSON.parse(row.taskJson);
            tasks.push({
              publicId: row.publicId,
              ownerName: row.ownerName || '宿主',
              isMine: Boolean(viewerHash && row.ownerHash === viewerHash),
              updatedAt: row.updatedAt,
              task: normalizePublicTaskDefinition(parsed)
            });
          } catch {
            // Skip malformed row
          }
        }
        const existingIds = new Set(tasks.map((t) => t.publicId));
        for (const curated of CURATED_PUBLIC_TASKS) {
          if (!existingIds.has(curated.publicId)) {
            tasks.push(curated);
          }
        }
        return json({ ok: true, tasks });
      }

      if (url.pathname === '/api/media' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }
        if (!env.MEDIA_BUCKET) {
          return json({ error: '尚未开通对象存储，请先贴媒体链接' }, 503);
        }
        const rawType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
        const meta = ALLOWED_MEDIA_MIME[rawType];
        if (!meta) {
          return json({ error: '仅支持图片、动图或 MP4/WebM 视频' }, 415);
        }
        const lenHeader = Number(request.headers.get('Content-Length') || '0');
        if (lenHeader > MAX_MEDIA_BYTES) {
          return json({ error: '文件不能超过 5MB' }, 413);
        }
        const buf = await request.arrayBuffer();
        if (buf.byteLength === 0) {
          return json({ error: '文件内容为空' }, 400);
        }
        if (buf.byteLength > MAX_MEDIA_BYTES) {
          return json({ error: '文件不能超过 5MB' }, 413);
        }
        const key = `${loaded.account.hash.slice(0, 12)}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${meta.ext}`;
        await env.MEDIA_BUCKET.put(key, buf, {
          httpMetadata: { contentType: rawType }
        });
        return json({ ok: true, url: `/api/media/${key}`, kind: meta.kind }, 201);
      }

      const mediaMatch = url.pathname.match(/^\/api\/media\/([A-Za-z0-9._-]+)$/);
      if (mediaMatch && request.method === 'GET') {
        if (!env.MEDIA_BUCKET) {
          return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
        }
        const key = mediaMatch[1];
        const rangeHeader = request.headers.get('Range');
        if (rangeHeader) {
          const m = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
          if (m) {
            const start = Number(m[1]);
            const end = m[2] ? Number(m[2]) : undefined;
            const length = end !== undefined && end >= start ? end - start + 1 : undefined;
            const obj = await env.MEDIA_BUCKET.get(key, {
              range: length !== undefined ? { offset: start, length } : { offset: start }
            });
            if (!obj || !obj.body) {
              return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
            }
            const actualEnd = end !== undefined ? Math.min(end, obj.size - 1) : obj.size - 1;
            return new Response(obj.body, {
              status: 206,
              headers: {
                'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
                'Content-Range': `bytes ${start}-${actualEnd}/${obj.size}`,
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=31536000, immutable',
                ...CORS_HEADERS
              }
            });
          }
        }
        const obj = await env.MEDIA_BUCKET.get(key);
        if (!obj || !obj.body) {
          return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
        }
        return new Response(obj.body, {
          status: 200,
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'public, max-age=31536000, immutable',
            ...CORS_HEADERS
          }
        });
      }

      if (url.pathname === '/api/state' && request.method === 'PUT') {
        const token = readToken(request);
        if (!TOKEN_RE.test(token)) {
          return json({ error: '未登录或密钥无效' }, 401);
        }

        const body = await readJsonBody(request);
        const rawState = body?.state;
        if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
          return json({ error: '缺少有效的状态数据' }, 400);
        }

        const hash = await resolveAccountHash(store, token);
        if (!hash) {
          return json({ error: '登录已失效，请重新登录' }, 401);
        }
        const saved = await saveAuthedState(store, hash, rawState as Record<string, unknown>);
        if (saved.response) return saved.response;

        return json({ ok: true, updatedAt: saved.updatedAt });
      }

      if (url.pathname === '/api/summary' && request.method === 'GET') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const { state, updatedAt } = loaded.account;
        const ledger = resolveRecordLedger(state);
        const mistakes = normalizeMistakeList(state.mistakes);
        const coins = Number.isFinite(Number(state.coins)) ? round2(Number(state.coins)) : 0;
        const limit = parseLimit(url.searchParams.get('limit'), 10, 50);
        const recentLedger = sortLedgerDesc(ledger).slice(0, limit);
        const mistakeStats = deriveMistakeLedgerStats(mistakes, ledger).byId;

        return json({
          ok: true,
          name: String(state.name || '宿主'),
          coins,
          completed: Number(state.completed) || 0,
          streak: Number(state.streak) || 0,
          today: summarizeLedgerSimple(ledger, 'today'),
          week: summarizeLedgerSimple(ledger, 'week'),
          month: summarizeLedgerSimple(ledger, 'month'),
          mistakes: mistakes.map((m) => {
            const derived = mistakeStats.get(m.id);
            return {
              id: Number(m.id),
              title: String(m.title || ''),
              cost: round2(Math.abs(Number(m.cost) || 0)),
              todayCount: derived?.todayCount ?? 0,
              totalCount: derived?.totalCount ?? 0
            };
          }),
          recentLedger,
          updatedAt
        });
      }

      if (url.pathname === '/api/ledger' && request.method === 'GET') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const { state, updatedAt } = loaded.account;
        const ledger = resolveRecordLedger(state);
        const coins = Number.isFinite(Number(state.coins)) ? round2(Number(state.coins)) : 0;
        const periodRaw = url.searchParams.get('period') || 'all';
        const period =
          periodRaw === 'today' || periodRaw === 'week' || periodRaw === 'month'
            ? periodRaw
            : 'all';
        const limit = parseLimit(url.searchParams.get('limit'), 20, 200);
        const filtered =
          period === 'all'
            ? ledger
            : ledger.filter((e) => entryDateKey(e.at) >= periodStartKeyCN(period));
        const sorted = sortLedgerDesc(filtered);

        return json({
          ok: true,
          coins,
          total: sorted.length,
          entries: sorted.slice(0, limit),
          updatedAt
        });
      }

      if (url.pathname === '/api/ledger' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const body = await readJsonBody(request);
        const title = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!title || title.length > 40) {
          return json({ error: '标题需为 1–40 个字符' }, 400);
        }

        const rawAmount = Number(body?.amount);
        const amount = round2(rawAmount);
        if (!Number.isFinite(rawAmount) || amount === 0 || Math.abs(rawAmount) > 1_000_000) {
          return json({ error: '金额需为非零有效数值（绝对值不超过 1000000）' }, 400);
        }

        const rawAt = typeof body?.at === 'string' ? body.at.trim() : '';
        const at = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(rawAt) ? rawAt : nowStamp();

        const { hash, state } = loaded.account;
        const result = addLedgerEntryOnRecord(state, { title, amount, at });

        const saved = await saveAuthedState(store, hash, result.state);
        if (saved.response) return saved.response;

        return json(
          { ok: true, entry: result.entry, coins: result.coins, updatedAt: saved.updatedAt },
          201
        );
      }

      const ledgerDeleteMatch = url.pathname.match(/^\/api\/ledger\/(\d+)$/);
      if (ledgerDeleteMatch && request.method === 'DELETE') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const targetId = Number(ledgerDeleteMatch[1]);
        const { hash, state } = loaded.account;
        const result = deleteLedgerEntryOnRecord(state, targetId);
        if (!result) {
          return json({ error: '账目不存在' }, 404);
        }

        const saved = await saveAuthedState(store, hash, result.state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          deleted: result.deleted,
          coins: result.coins,
          updatedAt: saved.updatedAt
        });
      }

      if (url.pathname === '/api/mistakes/trigger' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const body = await readJsonBody(request);
        const hasId = body?.id !== undefined && body?.id !== null && body?.id !== '';
        const targetId = hasId ? Number(body?.id) : undefined;
        const targetTitle = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!hasId && !targetTitle) {
          return json({ error: '请提供违纪项 id 或 title' }, 400);
        }

        const { hash, state } = loaded.account;
        const result = triggerMistakeOnRecord(state, {
          id: hasId ? targetId : undefined,
          title: targetTitle || undefined
        });

        if ('error' in result) {
          if (result.error === 'not_found') {
            return json({ error: '未找到对应违纪项', available: result.available ?? [] }, 404);
          }
          if (result.error === 'system_readonly') {
            return json({ error: '该违纪项为系统自动判定，不允许手动触发' }, 400);
          }
          return json({ error: '违纪项扣款金额无效' }, 400);
        }

        const saved = await saveAuthedState(store, hash, result.state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          mistake: result.mistake,
          entry: result.entry,
          coins: result.coins,
          updatedAt: saved.updatedAt
        });
      }

      if (url.pathname === '/api/mistakes/undo' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(store, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const body = await readJsonBody(request);
        const hasId = body?.id !== undefined && body?.id !== null && body?.id !== '';
        const targetId = hasId ? Number(body?.id) : undefined;
        const targetTitle = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!hasId && !targetTitle) {
          return json({ error: '请提供违纪项 id 或 title' }, 400);
        }

        const { hash, state } = loaded.account;
        const result = undoLatestMistakeOnRecord(state, {
          id: hasId ? targetId : undefined,
          title: targetTitle || undefined
        });

        if ('error' in result) {
          if (result.error === 'not_found') {
            return json({ error: '未找到对应违纪项', available: result.available ?? [] }, 404);
          }
          if (result.error === 'system_readonly') {
            return json({ error: '该违纪项为系统自动判定，不允许手动撤回' }, 400);
          }
          return json({ error: '没有可撤回的该违纪记录' }, 404);
        }

        const saved = await saveAuthedState(store, hash, result.state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          mistake: result.mistake,
          undone: result.undone,
          coins: result.coins,
          updatedAt: saved.updatedAt
        });
      }

      return json({ error: 'Not Found' }, 404);
    } catch (err) {
      return json(
        { error: err instanceof Error ? err.message : '服务器内部错误' },
        500
      );
    }
  }
};
