import {
  addLedgerEntryOnRecord,
  deleteLedgerEntryOnRecord,
  enforceEligibilityOnRecord,
  entryDateKey,
  normalizeLedgerList,
  normalizeMistakeList,
  nowStamp,
  periodStartKeyCN,
  round2,
  sortLedgerDesc,
  summarizeLedgerSimple,
  todayStr,
  triggerMistakeOnRecord
} from '../lib/host-domain';

interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1Result>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const TOKEN_RE = /^[A-Za-z0-9]{20,60}$/;
const MAX_STATE_CHARS = 512_000;
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Host-Token'
};
let tableReady = false;

interface AuthedAccount {
  hash: string;
  state: Record<string, unknown>;
  updatedAt: number;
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

async function ensureTable(db: D1Database): Promise<void> {
  if (tableReady) return;
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS host_accounts (token_hash TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL, created_at INTEGER NOT NULL)'
    )
    .run();
  tableReady = true;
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

async function loadAuthedAccount(
  db: D1Database,
  request: Request
): Promise<{ response?: Response; account?: AuthedAccount }> {
  const token = readToken(request);
  if (!TOKEN_RE.test(token)) {
    return { response: json({ error: '未登录或密钥无效' }, 401) };
  }

  const hash = await sha256Hex(token);
  const row = await db
    .prepare('SELECT state_json, updated_at FROM host_accounts WHERE token_hash = ?')
    .bind(hash)
    .first<{ state_json: string; updated_at: number }>();

  if (!row) {
    return { response: json({ error: '密钥不存在或已失效' }, 401) };
  }

  let parsed: Record<string, unknown> = {};
  try {
    const raw = JSON.parse(row.state_json);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      parsed = raw as Record<string, unknown>;
    }
  } catch {
    parsed = {};
  }

  return {
    account: {
      hash,
      state: parsed,
      updatedAt: row.updated_at
    }
  };
}

async function saveAuthedState(
  db: D1Database,
  hash: string,
  state: Record<string, unknown>
): Promise<{ response?: Response; updatedAt?: number }> {
  const enforced = enforceEligibilityOnRecord(state);
  const stateJson = JSON.stringify(enforced);
  if (stateJson.length > MAX_STATE_CHARS) {
    return { response: json({ error: '数据体过大' }, 413) };
  }

  const now = Date.now();
  const res = await db
    .prepare('UPDATE host_accounts SET state_json = ?, updated_at = ? WHERE token_hash = ?')
    .bind(stateJson, now, hash)
    .run();

  if (!res.meta?.changes) {
    return { response: json({ error: '密钥不存在' }, 401) };
  }

  return { updatedAt: now };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    try {
      await ensureTable(env.DB);

      if (url.pathname === '/api/auth/register' && request.method === 'POST') {
        const body = await readJsonBody(request);
        const token = typeof body?.token === 'string' ? body.token.trim() : '';
        if (!TOKEN_RE.test(token)) {
          return json({ error: '密钥需为 20–60 位数字或字母' }, 400);
        }

        const hash = await sha256Hex(token);
        const existing = await env.DB.prepare(
          'SELECT token_hash FROM host_accounts WHERE token_hash = ?'
        )
          .bind(hash)
          .first<{ token_hash: string }>();

        if (existing) {
          return json({ error: '该密钥已被注册，请直接登录或更换' }, 409);
        }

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
        await env.DB.prepare(
          'INSERT INTO host_accounts (token_hash, state_json, updated_at, created_at) VALUES (?, ?, ?, ?)'
        )
          .bind(hash, stateJson, now, now)
          .run();

        return json({ ok: true, state: rawState, updatedAt: now }, 201);
      }

      if (url.pathname === '/api/auth/login' && request.method === 'POST') {
        const body = await readJsonBody(request);
        const token = typeof body?.token === 'string' ? body.token.trim() : '';
        if (!TOKEN_RE.test(token)) {
          return json({ error: '密钥需为 20–60 位数字或字母' }, 400);
        }

        const hash = await sha256Hex(token);
        const row = await env.DB.prepare(
          'SELECT state_json, updated_at FROM host_accounts WHERE token_hash = ?'
        )
          .bind(hash)
          .first<{ state_json: string; updated_at: number }>();

        if (!row) {
          return json({ error: '密钥未注册，请检查或先注册' }, 404);
        }

        let parsed: unknown = null;
        try {
          parsed = JSON.parse(row.state_json);
        } catch {
          parsed = null;
        }

        return json({ ok: true, state: parsed, updatedAt: row.updated_at });
      }

      if (url.pathname === '/api/state' && request.method === 'GET') {
        const token = readToken(request);
        if (!TOKEN_RE.test(token)) {
          return json({ error: '未登录或密钥无效' }, 401);
        }

        const hash = await sha256Hex(token);
        const row = await env.DB.prepare(
          'SELECT state_json, updated_at FROM host_accounts WHERE token_hash = ?'
        )
          .bind(hash)
          .first<{ state_json: string; updated_at: number }>();

        if (!row) {
          return json({ error: '密钥不存在或已失效' }, 401);
        }

        let parsed: unknown = null;
        try {
          parsed = JSON.parse(row.state_json);
        } catch {
          parsed = null;
        }

        return json({ ok: true, state: parsed, updatedAt: row.updated_at });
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

        const hash = await sha256Hex(token);
        const saved = await saveAuthedState(env.DB, hash, rawState as Record<string, unknown>);
        if (saved.response) return saved.response;

        return json({ ok: true, updatedAt: saved.updatedAt });
      }

      if (url.pathname === '/api/summary' && request.method === 'GET') {
        const loaded = await loadAuthedAccount(env.DB, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const { state, updatedAt } = loaded.account;
        const ledger = normalizeLedgerList(state.ledger);
        const mistakes = normalizeMistakeList(state.mistakes);
        const coins = Number.isFinite(Number(state.coins)) ? round2(Number(state.coins)) : 0;
        const limit = parseLimit(url.searchParams.get('limit'), 10, 50);
        const recentLedger = sortLedgerDesc(ledger).slice(0, limit);
        const todayKey = todayStr();

        return json({
          ok: true,
          name: String(state.name || '宿主'),
          coins,
          completed: Number(state.completed) || 0,
          streak: Number(state.streak) || 0,
          today: summarizeLedgerSimple(ledger, 'today'),
          week: summarizeLedgerSimple(ledger, 'week'),
          month: summarizeLedgerSimple(ledger, 'month'),
          mistakes: mistakes.map((m) => ({
            id: Number(m.id),
            title: String(m.title || ''),
            cost: round2(Math.abs(Number(m.cost) || 0)),
            todayCount: m.todayDate === todayKey ? Number(m.todayCount) || 0 : 0,
            totalCount: Number(m.totalCount) || 0
          })),
          recentLedger,
          updatedAt
        });
      }

      if (url.pathname === '/api/ledger' && request.method === 'GET') {
        const loaded = await loadAuthedAccount(env.DB, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const { state, updatedAt } = loaded.account;
        const ledger = normalizeLedgerList(state.ledger);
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
        const loaded = await loadAuthedAccount(env.DB, request);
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

        const saved = await saveAuthedState(env.DB, hash, result.state);
        if (saved.response) return saved.response;

        return json(
          { ok: true, entry: result.entry, coins: result.coins, updatedAt: saved.updatedAt },
          201
        );
      }

      const ledgerDeleteMatch = url.pathname.match(/^\/api\/ledger\/(\d+)$/);
      if (ledgerDeleteMatch && request.method === 'DELETE') {
        const loaded = await loadAuthedAccount(env.DB, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const targetId = Number(ledgerDeleteMatch[1]);
        const { hash, state } = loaded.account;
        const result = deleteLedgerEntryOnRecord(state, targetId);
        if (!result) {
          return json({ error: '账目不存在' }, 404);
        }

        const saved = await saveAuthedState(env.DB, hash, result.state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          deleted: result.deleted,
          coins: result.coins,
          updatedAt: saved.updatedAt
        });
      }

      if (url.pathname === '/api/mistakes/trigger' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(env.DB, request);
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
          return json({ error: '违纪项扣款金额无效' }, 400);
        }

        const saved = await saveAuthedState(env.DB, hash, result.state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          mistake: result.mistake,
          entry: result.entry,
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
