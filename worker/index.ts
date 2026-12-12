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

interface LedgerRecord {
  id: number;
  title: string;
  amount: number;
  at: string;
}

interface MistakeRecord {
  id: number;
  title: string;
  cost: number;
  todayDate?: string;
  todayCount?: number;
  totalCount?: number;
}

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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getCNDate(ts = Date.now()): Date {
  return new Date(ts + 8 * 3600_000);
}

function dateKeyCN(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

function nowStampCN(ts = Date.now()): string {
  const d = getCNDate(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dateKeyCN(d)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

function todayStrCN(ts = Date.now()): string {
  const d = getCNDate(ts);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

function periodStartKeyCN(period: 'today' | 'week' | 'month'): string {
  const d = getCNDate();
  if (period === 'today') return dateKeyCN(d);
  if (period === 'month') {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-01`;
  }
  const day = d.getUTCDay() === 0 ? 6 : d.getUTCDay() - 1;
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return dateKeyCN(start);
}

function parseLimit(raw: string | null, fallback: number, max: number): number {
  const n = Number.parseInt(raw || '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, n));
}

function normalizeLedgerList(raw: unknown): LedgerRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((e, idx) => ({
      id: Number.isFinite(Number(e.id)) ? Number(e.id) : idx + 1,
      title: String(e.title ?? ''),
      amount: Number.isFinite(Number(e.amount)) ? Number(e.amount) : 0,
      at: String(e.at ?? '')
    }));
}

function normalizeMistakeList(raw: unknown): MistakeRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((m, idx) => ({
      id: Number.isFinite(Number(m.id)) ? Number(m.id) : idx + 1,
      title: String(m.title ?? ''),
      cost: round2(Math.abs(Number.isFinite(Number(m.cost)) ? Number(m.cost) : 0)),
      todayDate: typeof m.todayDate === 'string' ? m.todayDate : undefined,
      todayCount: Number.isFinite(Number(m.todayCount)) ? Number(m.todayCount) : 0,
      totalCount: Number.isFinite(Number(m.totalCount)) ? Number(m.totalCount) : 0
    }));
}

function summarizeLedger(ledger: LedgerRecord[], period: 'today' | 'week' | 'month') {
  const startKey = periodStartKeyCN(period);
  const items = ledger.filter((e) => e.at.slice(0, 10) >= startKey);
  const income = round2(items.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0));
  const outcome = round2(-items.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0));
  return {
    income,
    outcome,
    net: round2(income - outcome),
    count: items.length
  };
}

function nextLedgerId(ledger: LedgerRecord[]): number {
  const maxExisting = ledger.reduce((m, e) => Math.max(m, Number(e.id) || 0), 0);
  return Math.max(Date.now(), maxExisting + 1);
}

function sortLedgerDesc(ledger: LedgerRecord[]): LedgerRecord[] {
  return [...ledger].sort((a, b) => {
    if (a.at !== b.at) return a.at < b.at ? 1 : -1;
    return b.id - a.id;
  });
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

const TIERED_STYLE_THRESHOLDS: { key: string; minCoins: number }[] = [
  { key: 'jade', minCoins: 3_000 },
  { key: 'lab_canola', minCoins: 5_000 },
  { key: 'celestial', minCoins: 8_000 },
  { key: 'lab_canola_legendary', minCoins: 12_000 },
  { key: 'lab_cow', minCoins: 18_000 },
  { key: 'lab_canola_mythic', minCoins: 25_000 },
  { key: 'lab_cloud', minCoins: 35_000 },
  { key: 'jade_legendary', minCoins: 50_000 },
  { key: 'lab_cow_legendary', minCoins: 70_000 },
  { key: 'amethyst', minCoins: 90_000 },
  { key: 'lab_cow_mythic', minCoins: 120_000 },
  { key: 'lab_crystal', minCoins: 160_000 },
  { key: 'celestial_legendary', minCoins: 220_000 },
  { key: 'lab_halo', minCoins: 300_000 },
  { key: 'jade_mythic', minCoins: 400_000 },
  { key: 'lab_cloud_legendary', minCoins: 550_000 },
  { key: 'lab_meadow', minCoins: 750_000 },
  { key: 'lab_halo_legendary', minCoins: 950_000 },
  { key: 'celestial_mythic', minCoins: 1_200_000 },
  { key: 'amethyst_legendary', minCoins: 1_600_000 },
  { key: 'lab_halo_mythic', minCoins: 2_000_000 },
  { key: 'lab_crystal_legendary', minCoins: 2_600_000 },
  { key: 'sovereign', minCoins: 3_200_000 },
  { key: 'lab_cloud_mythic', minCoins: 4_000_000 },
  { key: 'lab_meadow_legendary', minCoins: 4_800_000 },
  { key: 'amethyst_mythic', minCoins: 5_600_000 },
  { key: 'sovereign_legendary', minCoins: 6_500_000 },
  { key: 'lab_crystal_mythic', minCoins: 7_500_000 },
  { key: 'lab_meadow_mythic', minCoins: 8_800_000 },
  { key: 'sovereign_mythic', minCoins: 10_000_000 }
];

function enforceStyleEligibility(state: Record<string, unknown>): void {
  const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
  const style = typeof state.style === 'string' ? state.style : '';
  const target = TIERED_STYLE_THRESHOLDS.find((t) => t.key === style);
  if (!target || coins >= target.minCoins) return;
  let fallback = 'mist';
  for (const t of TIERED_STYLE_THRESHOLDS) {
    if (coins >= t.minCoins) fallback = t.key;
  }
  state.style = fallback;
}

const TIERED_SOUND_THRESHOLDS: { key: string; minCoins: number }[] = [
  { key: 'chime', minCoins: 50_000 },
  { key: 'celestial', minCoins: 1_200_000 }
];

function enforceSoundEligibility(state: Record<string, unknown>): void {
  const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
  const soundTheme = typeof state.soundTheme === 'string' ? state.soundTheme : '';
  if (soundTheme === 'tap' || !soundTheme) {
    state.soundTheme = 'jade';
    return;
  }
  const target = TIERED_SOUND_THRESHOLDS.find((t) => t.key === soundTheme);
  if (!target || coins >= target.minCoins) return;
  let fallback = 'jade';
  for (const t of TIERED_SOUND_THRESHOLDS) {
    if (coins >= t.minCoins) fallback = t.key;
  }
  state.soundTheme = fallback;
}

const TIERED_SPIRIT_THRESHOLDS: { key: string; minCoins: number }[] = [
  { key: 'tea', minCoins: 2_000 },
  { key: 'fox', minCoins: 8_000 },
  { key: 'cloud', minCoins: 25_000 },
  { key: 'butterfly', minCoins: 60_000 },
  { key: 'scroll', minCoins: 130_000 },
  { key: 'crane', minCoins: 260_000 },
  { key: 'lantern', minCoins: 450_000 },
  { key: 'phoenix', minCoins: 1_000_000 },
  { key: 'sword', minCoins: 1_500_000 },
  { key: 'butterfly_dress', minCoins: 2_800_000 },
  { key: 'coin', minCoins: 3_800_000 },
  { key: 'orb', minCoins: 6_500_000 },
  { key: 'clock', minCoins: 8_000_000 },
  { key: 'mech', minCoins: 8_800_000 },
  { key: 'dragon', minCoins: 9_200_000 }
];

const FREE_SPIRIT_KEYS = new Set<string>([
  'mycat'
]);

function enforceCompanionEligibility(state: Record<string, unknown>): void {
  const comp = state.companion;
  if (!comp || typeof comp !== 'object' || Array.isArray(comp)) return;
  const compObj = comp as Record<string, unknown>;
  const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
  const spirit = typeof compObj.spirit === 'string' ? compObj.spirit : '';
  if (FREE_SPIRIT_KEYS.has(spirit)) return;
  const target = TIERED_SPIRIT_THRESHOLDS.find((t) => t.key === spirit);
  if (!target) {
    compObj.spirit = null;
    return;
  }
  if (coins >= target.minCoins) return;
  let fallback: string | null = null;
  for (const t of TIERED_SPIRIT_THRESHOLDS) {
    if (coins >= t.minCoins) fallback = t.key;
  }
  compObj.spirit = fallback;
}

async function saveAuthedState(
  db: D1Database,
  hash: string,
  state: Record<string, unknown>
): Promise<{ response?: Response; updatedAt?: number }> {
  enforceStyleEligibility(state);
  enforceSoundEligibility(state);
  enforceCompanionEligibility(state);
  const stateJson = JSON.stringify(state);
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
        const todayKey = todayStrCN();

        return json({
          ok: true,
          name: String(state.name || '宿主'),
          coins,
          completed: Number(state.completed) || 0,
          streak: Number(state.streak) || 0,
          today: summarizeLedger(ledger, 'today'),
          week: summarizeLedger(ledger, 'week'),
          month: summarizeLedger(ledger, 'month'),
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
            : ledger.filter((e) => e.at.slice(0, 10) >= periodStartKeyCN(period));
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
        const at = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(rawAt) ? rawAt : nowStampCN();

        const { hash, state } = loaded.account;
        const ledger = normalizeLedgerList(state.ledger);
        const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
        const entry: LedgerRecord = {
          id: nextLedgerId(ledger),
          title,
          amount,
          at
        };
        const nextCoins = round2(coins + amount);
        state.coins = nextCoins;
        state.ledger = [...ledger, entry];

        const saved = await saveAuthedState(env.DB, hash, state);
        if (saved.response) return saved.response;

        return json({ ok: true, entry, coins: nextCoins, updatedAt: saved.updatedAt }, 201);
      }

      const ledgerDeleteMatch = url.pathname.match(/^\/api\/ledger\/(\d+)$/);
      if (ledgerDeleteMatch && request.method === 'DELETE') {
        const loaded = await loadAuthedAccount(env.DB, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const targetId = Number(ledgerDeleteMatch[1]);
        const { hash, state } = loaded.account;
        const ledger = normalizeLedgerList(state.ledger);
        const target = ledger.find((e) => Number(e.id) === targetId);
        if (!target) {
          return json({ error: '账目不存在' }, 404);
        }

        const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
        const nextCoins = round2(coins - Number(target.amount || 0));
        state.coins = nextCoins;
        state.ledger = ledger.filter((e) => Number(e.id) !== targetId);

        const saved = await saveAuthedState(env.DB, hash, state);
        if (saved.response) return saved.response;

        return json({ ok: true, deleted: target, coins: nextCoins, updatedAt: saved.updatedAt });
      }

      if (url.pathname === '/api/mistakes/trigger' && request.method === 'POST') {
        const loaded = await loadAuthedAccount(env.DB, request);
        if (loaded.response || !loaded.account) {
          return loaded.response ?? json({ error: '未授权' }, 401);
        }

        const body = await readJsonBody(request);
        const hasId = body?.id !== undefined && body?.id !== null && body?.id !== '';
        const targetId = hasId ? Number(body?.id) : NaN;
        const targetTitle = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!hasId && !targetTitle) {
          return json({ error: '请提供违纪项 id 或 title' }, 400);
        }

        const { hash, state } = loaded.account;
        const mistakes = normalizeMistakeList(state.mistakes);
        const target = hasId
          ? mistakes.find((m) => Number.isFinite(targetId) && Number(m.id) === targetId)
          : mistakes.find((m) => m.title.trim() === targetTitle);

        if (!target) {
          return json(
            {
              error: '未找到对应违纪项',
              available: mistakes.map((m) => ({ id: m.id, title: m.title, cost: m.cost }))
            },
            404
          );
        }

        const cost = round2(Math.abs(Number(target.cost) || 0));
        if (cost <= 0) {
          return json({ error: '违纪项扣款金额无效' }, 400);
        }

        const today = todayStrCN();
        const at = nowStampCN();
        const rawMistakes = Array.isArray(state.mistakes)
          ? (state.mistakes as Record<string, unknown>[])
          : [];
        let updatedMistake: MistakeRecord | null = null;
        const nextMistakes = mistakes.map((m, idx) => {
          if (m.id !== target.id) {
            return rawMistakes[idx] && typeof rawMistakes[idx] === 'object' ? rawMistakes[idx] : m;
          }
          const base =
            rawMistakes[idx] && typeof rawMistakes[idx] === 'object' ? rawMistakes[idx] : m;
          const nextTodayCount = (m.todayDate === today ? Number(m.todayCount) || 0 : 0) + 1;
          const nextTotalCount = (Number(m.totalCount) || 0) + 1;
          updatedMistake = {
            ...m,
            todayDate: today,
            todayCount: nextTodayCount,
            totalCount: nextTotalCount
          };
          return {
            ...base,
            id: m.id,
            title: m.title,
            cost,
            todayDate: today,
            todayCount: nextTodayCount,
            totalCount: nextTotalCount
          };
        });

        const ledger = normalizeLedgerList(state.ledger);
        const entry: LedgerRecord = {
          id: nextLedgerId(ledger),
          title: target.title,
          amount: -cost,
          at
        };
        const coins = Number.isFinite(Number(state.coins)) ? Number(state.coins) : 0;
        const nextCoins = round2(coins - cost);
        state.coins = nextCoins;
        state.mistakesTouched = true;
        state.mistakes = nextMistakes;
        state.ledger = [...ledger, entry];

        const saved = await saveAuthedState(env.DB, hash, state);
        if (saved.response) return saved.response;

        return json({
          ok: true,
          mistake: updatedMistake,
          entry,
          coins: nextCoins,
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
