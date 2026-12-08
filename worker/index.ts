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
let tableReady = false;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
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

function readBearer(request: Request): string {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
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
        const token = readBearer(request);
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
        const token = readBearer(request);
        if (!TOKEN_RE.test(token)) {
          return json({ error: '未登录或密钥无效' }, 401);
        }

        const body = await readJsonBody(request);
        const rawState = body?.state;
        if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
          return json({ error: '缺少有效的状态数据' }, 400);
        }

        const stateJson = JSON.stringify(rawState);
        if (stateJson.length > MAX_STATE_CHARS) {
          return json({ error: '数据体过大' }, 413);
        }

        const hash = await sha256Hex(token);
        const now = Date.now();
        const res = await env.DB.prepare(
          'UPDATE host_accounts SET state_json = ?, updated_at = ? WHERE token_hash = ?'
        )
          .bind(stateJson, now, hash)
          .run();

        if (!res.meta?.changes) {
          return json({ error: '密钥不存在' }, 401);
        }

        return json({ ok: true, updatedAt: now });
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
