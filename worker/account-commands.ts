import {
  ALL_WEEKDAYS,
  CURATED_PUBLIC_TASKS,
  addLedgerEntry,
  addMistake,
  addTask,
  calcTaskReward,
  cancelQueueJump,
  completeCurrentDirective,
  confirmNextDirective,
  deleteLedgerEntry,
  deleteMistake,
  deleteTask,
  deriveMistakeLedgerStats,
  deriveTaskLedgerStats,
  editMistake,
  editTask,
  enforceEligibility,
  entryDateKey,
  getTaskCooldownRemainingMs,
  getTaskMinIntervalMinutes,
  getTaskTimeWindows,
  hasActiveWindowOutsideLunch,
  importPublicTask,
  inferTaskMediaKind,
  isSystemMistake,
  isTaskEligible,
  jumpQueueTask,
  normalizeHostState,
  normalizeMistakeList,
  normalizePublicTaskDefinition,
  normalizeSoundTheme,
  normalizeSpiritKey,
  normalizeStyleTheme,
  normalizeTaskMedia,
  normalizeThemeMode,
  normalizeTimeWindows,
  normalizeWeekdays,
  nowStamp,
  periodStartKeyCN,
  reconcileLinkedTasksOnRecord,
  rerollDirective,
  resolveRecordLedger,
  round2,
  sortLedgerDesc,
  summarizeLedgerSimple,
  toggleTaskPublic,
  triggerMistake,
  undoLatestMistake,
  type HostState,
  type PublicTaskDefinition,
  type TaskInput,
  type TaskItem,
  type TaskMedia
} from '../lib/host-domain';
import { MEDIA_SPEC, validateMediaUpload } from '../lib/assets';
import type { AccountStore } from './account-store';

export const TOKEN_RE = /^[A-Za-z0-9]{20,60}$/;
export const MAX_STATE_CHARS = 512_000;
const USERNAME_RE = /^[\u4e00-\u9fffA-Za-z0-9_]{2,20}$/;
const PBKDF2_ITERATIONS = 100_000;

export interface CommandResult<T = Record<string, unknown>> {
  status: number;
  body: T;
}

export interface MediaBucketPort {
  put(
    key: string,
    value: Uint8Array,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
}

export type ExtractedMediaPayload =
  | { ok: true; bytes: Uint8Array; declaredMime: string }
  | { ok: false; status: number; error: string };

interface AuthedAccount {
  hash: string;
  state: Record<string, unknown>;
  rawParsed: unknown;
  updatedAt: number;
  username: string | null;
  passwordHash: string | null;
}

export function ok<T extends Record<string, unknown>>(body: T, status = 200): CommandResult<T> {
  return { status, body };
}

export function fail(error: string, status: number, extra?: Record<string, unknown>): CommandResult {
  return { status, body: { error, ...extra } };
}

export function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomToken(length = 40): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) out += chars[(bytes[i] ?? 0) % chars.length];
  return out;
}

function validatePassword(password: string): string | null {
  if (password.length < 6 || password.length > 64) {
    return '密码需为 6–64 位，自己记得住就行';
  }
  return null;
}

function validateCredentials(
  username: string,
  password: string
): { error?: string; username: string } {
  const name = username.trim();
  if (!USERNAME_RE.test(name)) {
    return { error: '用户名需为 2–20 位中文、字母、数字或下划线', username: name };
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    return { error: passwordError, username: name };
  }
  return { username: name };
}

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

function parseTaskInputFromApi(
  body: Record<string, unknown>,
  base?: TaskItem
): { input?: TaskInput; error?: string } {
  const rawTitle = body.title !== undefined ? String(body.title).trim() : base?.title ?? '';
  if (!rawTitle || rawTitle.length > 36) {
    return { error: '标题 title 需为 1–36 个字符' };
  }
  const title = rawTitle.slice(0, 36);

  const desc =
    body.desc !== undefined
      ? String(body.desc).trim().slice(0, 60)
      : base?.desc ?? '按指令认真执行，完成后自动抽下一条。';

  const rawMin = body.minutes !== undefined ? Number(body.minutes) : base?.minutes ?? 15;
  if (!Number.isFinite(rawMin) || rawMin < 0 || rawMin > 300) {
    return { error: '时长 minutes 需在 0–300 分钟之间（0 表示即时任务）' };
  }
  const minutes = Math.round(rawMin);

  const rawRate = body.ratePerMin !== undefined ? Number(body.ratePerMin) : base?.ratePerMin ?? 5;
  if (!Number.isFinite(rawRate) || rawRate <= 0 || rawRate > 1000) {
    return { error: '单价 ratePerMin 需为 1–1000 元/分' };
  }
  const ratePerMin = Math.max(1, Math.min(1000, Math.round(rawRate)));

  const baseWindows = base ? getTaskTimeWindows(base) : [{ startTime: '07:00', endTime: '22:00' }];
  let timeWindows = baseWindows;
  if (body.timeWindows !== undefined) {
    timeWindows = normalizeTimeWindows(
      body.timeWindows,
      baseWindows[0].startTime,
      baseWindows[0].endTime
    );
  } else if (body.startTime !== undefined || body.endTime !== undefined) {
    const startTime = typeof body.startTime === 'string' ? body.startTime : baseWindows[0].startTime;
    const endTime = typeof body.endTime === 'string' ? body.endTime : baseWindows[0].endTime;
    timeWindows = normalizeTimeWindows([{ startTime, endTime }], startTime, endTime);
  }

  const weekdays =
    body.weekdays !== undefined
      ? normalizeWeekdays(body.weekdays, base?.weekdays ?? ALL_WEEKDAYS)
      : base?.weekdays && base.weekdays.length
        ? [...base.weekdays]
        : [...ALL_WEEKDAYS];
  if (weekdays.length === 0) {
    return { error: '适用星期 weekdays 至少包含 1 天（0=周日, 1-6=周一到周六）' };
  }

  const rawInterval =
    body.minIntervalMinutes !== undefined
      ? Number(body.minIntervalMinutes)
      : base
        ? getTaskMinIntervalMinutes(base)
        : 1200;
  if (!Number.isFinite(rawInterval) || rawInterval < 0 || rawInterval > 525600) {
    return { error: '冷却间隔 minIntervalMinutes 需在 0–525600 分钟之间' };
  }
  const minIntervalMinutes = Math.round(rawInterval * 10) / 10;

  const skipLunchBreak =
    body.skipLunchBreak !== undefined
      ? Boolean(body.skipLunchBreak)
      : base
        ? Boolean(base.skipLunchBreak)
        : true;

  if (!hasActiveWindowOutsideLunch(timeWindows, skipLunchBreak)) {
    return { error: '可执行时段全部落在午休（13:00–14:00）内，请调整时段或关闭 skipLunchBreak' };
  }

  let media: TaskMedia | null | undefined = undefined;
  if (body.media === null || body.mediaUrl === null || body.mediaUrl === '') {
    media = null;
  } else if (body.media !== undefined) {
    const parsedMedia = normalizeTaskMedia(body.media);
    if (!parsedMedia) {
      return { error: 'media 格式无效，需包含有效 url（如 /api/media/xxx.webp 或 https://...）' };
    }
    media = parsedMedia;
  } else if (typeof body.mediaUrl === 'string' && body.mediaUrl.trim()) {
    const url = body.mediaUrl.trim();
    const parsedMedia = normalizeTaskMedia({ url, kind: inferTaskMediaKind(url) });
    if (!parsedMedia) {
      return { error: 'mediaUrl 无效，需为 /api/media/...、/task-demos/... 或 http(s):// 链接' };
    }
    media = parsedMedia;
  }

  return {
    input: {
      title,
      desc,
      minutes,
      ratePerMin,
      startTime: timeWindows[0].startTime,
      endTime: timeWindows[0].endTime,
      timeWindows,
      weekdays,
      repeatMode: minIntervalMinutes < 1440 ? 'multi' : 'once',
      minIntervalMinutes,
      skipLunchBreak,
      ...(media !== undefined ? { media } : {})
    }
  };
}

function serializeTaskForApi(
  task: TaskItem,
  statsMap: Map<number, { todayCount: number; totalCount: number }>,
  nowMs: number
) {
  const stats = statsMap.get(task.id);
  return {
    ...task,
    reward: calcTaskReward(task.ratePerMin, task.minutes),
    todayCount: stats?.todayCount ?? 0,
    totalCount: stats?.totalCount ?? 0,
    cooldownRemainingMs: getTaskCooldownRemainingMs(task, nowMs),
    eligible: isTaskEligible(task, nowMs)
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

async function createSession(store: AccountStore, accountHash: string): Promise<string> {
  const token = randomToken(40);
  await store.createSession(await sha256Hex(token), accountHash, Date.now());
  return token;
}

/** 令牌 → 账号内部键：先认旧密钥（哈希即账号键，未被重置禁用时），再认登录会话令牌。 */
export async function resolveAccountHash(
  store: AccountStore,
  token: string
): Promise<string | null> {
  if (!TOKEN_RE.test(token)) return null;
  const hash = await sha256Hex(token);
  const direct = await store.findByHash(hash);
  if (direct && !direct.legacyTokenDisabled) return hash;
  return store.findSessionAccountHash(hash);
}

async function loadAuthedAccount(
  store: AccountStore,
  token: string
): Promise<{ error?: CommandResult; account?: AuthedAccount }> {
  if (!TOKEN_RE.test(token)) {
    return { error: fail('未登录或密钥无效', 401) };
  }
  const hash = await resolveAccountHash(store, token);
  const row = hash ? await store.findByHash(hash) : null;
  if (!hash || !row) {
    return { error: fail('登录已失效，请重新登录', 401) };
  }
  const { rawParsed, record } = parseStateJson(row.stateJson);
  return {
    account: {
      hash,
      state: record,
      rawParsed,
      updatedAt: row.updatedAt,
      username: row.username,
      passwordHash: row.passwordHash
    }
  };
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

async function saveCanonicalState(
  store: AccountStore,
  hash: string,
  state: HostState
): Promise<{ error?: CommandResult; updatedAt?: number }> {
  const enforced = enforceEligibility(state).state;
  const stateJson = JSON.stringify(enforced);
  if (stateJson.length > MAX_STATE_CHARS) {
    return { error: fail('数据体过大', 413) };
  }
  const now = Date.now();
  const updated = await store.updateState(hash, stateJson, now);
  if (!updated) {
    return { error: fail('密钥不存在', 401) };
  }
  await syncPublicTasksForAccount(store, hash, enforced as unknown as Record<string, unknown>, now);
  return { updatedAt: now };
}

export interface AccountCommands {
  registerAccount(body: Record<string, unknown> | null): Promise<CommandResult>;
  loginAccount(body: Record<string, unknown> | null): Promise<CommandResult>;
  bindCredentials(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  changePassword(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  resetToken(token: string): Promise<CommandResult>;
  deleteAccount(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;

  getState(token: string): Promise<CommandResult>;
  putState(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  getSummary(token: string, limit: number): Promise<CommandResult>;

  listLedger(token: string, periodRaw: string, limit: number): Promise<CommandResult>;
  addLedger(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  deleteLedger(token: string, targetId: number): Promise<CommandResult>;

  listMistakes(token: string): Promise<CommandResult>;
  createMistake(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  updateMistake(
    token: string,
    targetId: number,
    body: Record<string, unknown> | null
  ): Promise<CommandResult>;
  removeMistake(token: string, targetId: number): Promise<CommandResult>;
  triggerMistakeCommand(
    token: string,
    body: Record<string, unknown> | null
  ): Promise<CommandResult>;
  undoMistakeCommand(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;

  listTasks(token: string): Promise<CommandResult>;
  createTask(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;
  updateTask(
    token: string,
    targetId: number,
    body: Record<string, unknown> | null
  ): Promise<CommandResult>;
  removeTask(token: string, targetId: number): Promise<CommandResult>;
  cancelTaskJump(token: string): Promise<CommandResult>;
  rerollTask(token: string): Promise<CommandResult>;
  jumpTask(token: string, targetId: number): Promise<CommandResult>;
  completeTask(
    token: string,
    targetId: number,
    body: Record<string, unknown> | null
  ): Promise<CommandResult>;
  setTaskPublic(
    token: string,
    targetId: number,
    body: Record<string, unknown> | null
  ): Promise<CommandResult>;

  listPublicTasks(token: string): Promise<CommandResult>;
  importPublicTaskCommand(token: string, publicId: string): Promise<CommandResult>;

  updateProfile(token: string, body: Record<string, unknown> | null): Promise<CommandResult>;

  uploadMedia(
    token: string,
    bucket: MediaBucketPort | undefined,
    extractPayload: () => Promise<ExtractedMediaPayload>
  ): Promise<CommandResult>;
}

export function createAccountCommands(store: AccountStore): AccountCommands {
  async function withAuthedAccount(
    token: string,
    fn: (account: AuthedAccount) => Promise<CommandResult>
  ): Promise<CommandResult> {
    const loaded = await loadAuthedAccount(store, token);
    if (loaded.error || !loaded.account) {
      return loaded.error ?? fail('未授权', 401);
    }
    return fn(loaded.account);
  }

  async function mutateAuthedState(
    token: string,
    mutator: (
      state: HostState,
      account: AuthedAccount,
      nowMs: number
    ) => Promise<
      | { error: CommandResult }
      | { state: HostState; response: Record<string, unknown>; status?: number }
    > | (
      | { error: CommandResult }
      | { state: HostState; response: Record<string, unknown>; status?: number }
    )
  ): Promise<CommandResult> {
    return withAuthedAccount(token, async (account) => {
      const nowMs = Date.now();
      const hostState = normalizeHostState(account.state, { nowMs });
      const result = await mutator(hostState, account, nowMs);
      if ('error' in result) return result.error;
      const saved = await saveCanonicalState(store, account.hash, result.state);
      if (saved.error) return saved.error;
      return ok({ ok: true, ...result.response, updatedAt: saved.updatedAt }, result.status ?? 200);
    });
  }

  return {
    async registerAccount(body) {
      const rawState = body?.state ?? null;
      if (rawState !== null && (typeof rawState !== 'object' || Array.isArray(rawState))) {
        return fail('初始数据格式无效', 400);
      }
      const stateJson = JSON.stringify(rawState);
      if (stateJson.length > MAX_STATE_CHARS) {
        return fail('数据体过大', 413);
      }
      const now = Date.now();

      const legacyToken = typeof body?.token === 'string' ? body.token.trim() : '';
      if (legacyToken && typeof body?.username !== 'string') {
        if (!TOKEN_RE.test(legacyToken)) {
          return fail('密钥需为 20–60 位数字或字母', 400);
        }
        const hash = await sha256Hex(legacyToken);
        if (await store.exists(hash)) {
          return fail('该密钥已被注册，请直接登录或更换', 409);
        }
        await store.create(hash, stateJson, now);
        if (rawState && typeof rawState === 'object' && !Array.isArray(rawState)) {
          await syncPublicTasksForAccount(store, hash, rawState as Record<string, unknown>, now);
        }
        return ok({ ok: true, state: rawState, updatedAt: now, username: null }, 201);
      }

      const cred = validateCredentials(
        typeof body?.username === 'string' ? body.username : '',
        typeof body?.password === 'string' ? body.password : ''
      );
      if (cred.error) return fail(cred.error, 400);
      const username = cred.username;
      if (await store.findByUsernameLower(username.toLowerCase())) {
        return fail('这个用户名已被占用，换一个试试', 409);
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
        return fail('这个用户名已被占用，换一个试试', 409);
      }
      if (rawState && typeof rawState === 'object' && !Array.isArray(rawState)) {
        await syncPublicTasksForAccount(
          store,
          accountHash,
          rawState as Record<string, unknown>,
          now
        );
      }
      const sessionToken = await createSession(store, accountHash);
      return ok({ ok: true, state: rawState, updatedAt: now, sessionToken, username }, 201);
    },

    async loginAccount(body) {
      if (typeof body?.username === 'string' && body.username.trim()) {
        const username = body.username.trim();
        const password = typeof body?.password === 'string' ? body.password : '';
        if (!password) return fail('请输入用户名和密码', 400);
        const found = await store.findByUsernameLower(username.toLowerCase());
        if (!found || !found.row.passwordHash) {
          return fail('用户名不存在，检查一下或先注册', 404);
        }
        if (!(await verifyPassword(password, found.row.passwordHash))) {
          return fail('密码不对，再想想', 401);
        }
        const { rawParsed, record } = parseStateJson(found.row.stateJson);
        const resolved = await resolveLinkedTasksForAccount(
          store,
          found.tokenHash,
          record,
          rawParsed
        );
        const sessionToken = await createSession(store, found.tokenHash);
        return ok({
          ok: true,
          state: resolved.rawParsed,
          updatedAt: resolved.updatedAt ?? found.row.updatedAt,
          sessionToken,
          username: found.row.username
        });
      }

      const token = typeof body?.token === 'string' ? body.token.trim() : '';
      if (!TOKEN_RE.test(token)) {
        return fail('旧密钥需为 20–60 位数字或字母', 400);
      }
      const hash = await resolveAccountHash(store, token);
      const row = hash ? await store.findByHash(hash) : null;
      if (!hash || !row) {
        return fail('这个密钥对应的账号不存在', 404);
      }
      const { rawParsed, record } = parseStateJson(row.stateJson);
      const resolved = await resolveLinkedTasksForAccount(store, hash, record, rawParsed);
      return ok({
        ok: true,
        state: resolved.rawParsed,
        updatedAt: resolved.updatedAt ?? row.updatedAt,
        sessionToken: token,
        username: row.username
      });
    },

    bindCredentials(token, body) {
      return withAuthedAccount(token, async (account) => {
        if (account.username) {
          return fail(`已绑定用户名「${account.username}」`, 409);
        }
        const cred = validateCredentials(
          typeof body?.username === 'string' ? body.username : '',
          typeof body?.password === 'string' ? body.password : ''
        );
        if (cred.error) return fail(cred.error, 400);
        const username = cred.username;
        if (await store.findByUsernameLower(username.toLowerCase())) {
          return fail('这个用户名已被占用，换一个试试', 409);
        }
        try {
          await store.bindCredentials(
            account.hash,
            username,
            await hashPassword(String(body?.password ?? ''))
          );
        } catch {
          return fail('这个用户名已被占用，换一个试试', 409);
        }
        return ok({ ok: true, username });
      });
    },

    changePassword(token, body) {
      return withAuthedAccount(token, async (account) => {
        if (!account.passwordHash) {
          return fail('当前账号尚未设置密码，请先设置用户名和密码', 400);
        }
        const currentPassword =
          typeof body?.currentPassword === 'string' ? body.currentPassword : '';
        if (!currentPassword) {
          return fail('请输入原密码', 400);
        }
        const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
        const newPasswordError = validatePassword(newPassword);
        if (newPasswordError) {
          return fail(newPasswordError, 400);
        }
        if (!(await verifyPassword(currentPassword, account.passwordHash))) {
          return fail('原密码不正确', 401);
        }
        if (newPassword === currentPassword) {
          return fail('新密码不能与原密码相同', 400);
        }
        const newHash = await hashPassword(newPassword);
        await store.updatePassword(account.hash, newHash);
        return ok({ ok: true });
      });
    },

    resetToken(token) {
      return withAuthedAccount(token, async (account) => {
        await store.setLegacyTokenDisabled(account.hash);
        await store.deleteSessions(account.hash);
        const sessionToken = await createSession(store, account.hash);
        return ok({ ok: true, sessionToken });
      });
    },

    deleteAccount(token, body) {
      return withAuthedAccount(token, async (account) => {
        if (account.passwordHash) {
          const password = typeof body?.password === 'string' ? body.password : '';
          if (!password) {
            return fail('请输入当前账号密码以确认注销', 400);
          }
          if (!(await verifyPassword(password, account.passwordHash))) {
            return fail('密码不对，无法注销', 401);
          }
        } else {
          const confirm = typeof body?.confirm === 'string' ? body.confirm.trim() : '';
          if (confirm !== '注销') {
            return fail('请输入“注销”以确认操作', 400);
          }
        }
        await store.deleteAccount(account.hash);
        return ok({ ok: true });
      });
    },

    getState(token) {
      return withAuthedAccount(token, async (account) => {
        const resolved = await resolveLinkedTasksForAccount(
          store,
          account.hash,
          account.state,
          account.rawParsed
        );
        return ok({
          ok: true,
          state: resolved.rawParsed,
          updatedAt: resolved.updatedAt ?? account.updatedAt,
          username: account.username
        });
      });
    },

    async putState(token, body) {
      if (!TOKEN_RE.test(token)) {
        return fail('未登录或密钥无效', 401);
      }
      const rawState = body?.state;
      if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
        return fail('缺少有效的状态数据', 400);
      }
      const hash = await resolveAccountHash(store, token);
      if (!hash) {
        return fail('登录已失效，请重新登录', 401);
      }
      const normalized = normalizeHostState(rawState);
      const saved = await saveCanonicalState(store, hash, normalized);
      if (saved.error) return saved.error;
      return ok({ ok: true, updatedAt: saved.updatedAt });
    },

    getSummary(token, limit) {
      return withAuthedAccount(token, async ({ state, updatedAt }) => {
        const ledger = resolveRecordLedger(state);
        const mistakes = normalizeMistakeList(state.mistakes);
        const coins = Number.isFinite(Number(state.coins)) ? round2(Number(state.coins)) : 0;
        const recentLedger = sortLedgerDesc(ledger).slice(0, limit);
        const mistakeStats = deriveMistakeLedgerStats(mistakes, ledger).byId;

        return ok({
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
      });
    },

    listLedger(token, periodRaw, limit) {
      return withAuthedAccount(token, async ({ state, updatedAt }) => {
        const ledger = resolveRecordLedger(state);
        const coins = Number.isFinite(Number(state.coins)) ? round2(Number(state.coins)) : 0;
        const period =
          periodRaw === 'today' || periodRaw === 'week' || periodRaw === 'month'
            ? periodRaw
            : 'all';
        const filtered =
          period === 'all'
            ? ledger
            : ledger.filter((e) => entryDateKey(e.at) >= periodStartKeyCN(period));
        const sorted = sortLedgerDesc(filtered);
        return ok({
          ok: true,
          coins,
          total: sorted.length,
          entries: sorted.slice(0, limit),
          updatedAt
        });
      });
    },

    addLedger(token, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const title = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!title || title.length > 40) {
          return { error: fail('标题需为 1–40 个字符', 400) };
        }
        const rawAmount = typeof body?.amount === 'boolean' ? NaN : Number(body?.amount);
        if (
          !Number.isFinite(rawAmount) ||
          !Number.isInteger(rawAmount) ||
          rawAmount === 0 ||
          Math.abs(rawAmount) > 1_000_000
        ) {
          return { error: fail('金额需为非零整数元（绝对值不超过 1000000）', 400) };
        }
        const rawAt = typeof body?.at === 'string' ? body.at.trim() : '';
        const at = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(rawAt) ? rawAt : nowStamp(nowMs);
        const result = addLedgerEntry(hostState, { title, amount: rawAmount, at }, { nowMs });
        return {
          state: result.state,
          response: { entry: result.entry, coins: result.state.coins },
          status: 201
        };
      });
    },

    deleteLedger(token, targetId) {
      return mutateAuthedState(token, (hostState) => {
        const result = deleteLedgerEntry(hostState, targetId);
        if (!result) {
          return { error: fail('账目不存在', 404) };
        }
        return {
          state: result.state,
          response: { deleted: result.deleted, coins: result.state.coins }
        };
      });
    },

    listMistakes(token) {
      return withAuthedAccount(token, async ({ state, updatedAt }) => {
        const ledger = resolveRecordLedger(state);
        const mistakes = normalizeMistakeList(state.mistakes);
        const mistakeStats = deriveMistakeLedgerStats(mistakes, ledger).byId;
        return ok({
          ok: true,
          mistakes: mistakes.map((m) => {
            const derived = mistakeStats.get(m.id);
            return {
              id: m.id,
              title: m.title,
              cost: round2(Math.abs(Number(m.cost) || 0)),
              system: isSystemMistake(m),
              todayCount: derived?.todayCount ?? 0,
              totalCount: derived?.totalCount ?? 0
            };
          }),
          updatedAt
        });
      });
    },

    createMistake(token, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const title = typeof body?.title === 'string' ? body.title.trim() : '';
        const cost = Number(body?.cost);
        if (!title || title.length > 30) {
          return { error: fail('违纪项名称 title 需为 1–30 个字符', 400) };
        }
        if (!Number.isFinite(cost) || cost <= 0 || cost > 5000) {
          return { error: fail('扣款金额 cost 需在 1–5000 元之间', 400) };
        }
        const nextState = addMistake(hostState, { title, cost: Math.round(cost) }, { nowMs });
        return {
          state: nextState,
          response: { mistake: nextState.mistakes[0] },
          status: 201
        };
      });
    },

    updateMistake(token, targetId, body) {
      return mutateAuthedState(token, (hostState) => {
        const existing = hostState.mistakes.find((m) => m.id === targetId);
        if (!existing) return { error: fail('违纪项不存在', 404) };
        if (isSystemMistake(existing)) return { error: fail('系统内置违纪项不能编辑或删除', 400) };
        const title = body?.title !== undefined ? String(body.title).trim() : existing.title;
        const cost = body?.cost !== undefined ? Number(body.cost) : existing.cost;
        if (!title || title.length > 30) {
          return { error: fail('违纪项名称 title 需为 1–30 个字符', 400) };
        }
        if (!Number.isFinite(cost) || cost <= 0 || cost > 5000) {
          return { error: fail('扣款金额 cost 需在 1–5000 元之间', 400) };
        }
        const nextState = editMistake(hostState, targetId, { title, cost: Math.round(cost) });
        const updated = nextState.mistakes.find((m) => m.id === targetId) ?? existing;
        return { state: nextState, response: { mistake: updated } };
      });
    },

    removeMistake(token, targetId) {
      return mutateAuthedState(token, (hostState) => {
        const existing = hostState.mistakes.find((m) => m.id === targetId);
        if (!existing) return { error: fail('违纪项不存在', 404) };
        if (isSystemMistake(existing)) return { error: fail('系统内置违纪项不能编辑或删除', 400) };
        const nextState = deleteMistake(hostState, targetId);
        return { state: nextState, response: { deletedId: targetId } };
      });
    },

    triggerMistakeCommand(token, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const hasId = body?.id !== undefined && body?.id !== null && body?.id !== '';
        const targetId = hasId ? Number(body?.id) : undefined;
        const targetTitle = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!hasId && !targetTitle) {
          return { error: fail('请提供违纪项 id 或 title', 400) };
        }
        const result = triggerMistake(
          hostState,
          { id: hasId ? targetId : undefined, title: targetTitle || undefined },
          { nowMs }
        );
        if (!result.ok) {
          if (result.reason === 'not_found') {
            return { error: fail('未找到对应违纪项', 404, { available: result.available ?? [] }) };
          }
          if (result.reason === 'system_readonly') {
            return { error: fail('该违纪项为系统自动判定，不允许手动触发', 400) };
          }
          return { error: fail('违纪项扣款金额无效', 400) };
        }
        return {
          state: result.state,
          response: {
            mistake: result.mistake,
            entry: result.entry,
            coins: result.state.coins
          }
        };
      });
    },

    undoMistakeCommand(token, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const hasId = body?.id !== undefined && body?.id !== null && body?.id !== '';
        const targetId = hasId ? Number(body?.id) : undefined;
        const targetTitle = typeof body?.title === 'string' ? body.title.trim() : '';
        if (!hasId && !targetTitle) {
          return { error: fail('请提供违纪项 id 或 title', 400) };
        }
        const result = undoLatestMistake(
          hostState,
          { id: hasId ? targetId : undefined, title: targetTitle || undefined },
          { nowMs }
        );
        if (!result.ok) {
          if (result.reason === 'not_found') {
            return { error: fail('未找到对应违纪项', 404, { available: result.available ?? [] }) };
          }
          if (result.reason === 'system_readonly') {
            return { error: fail('该违纪项为系统自动判定，不允许手动撤回', 400) };
          }
          return { error: fail('没有可撤回的该违纪记录', 404) };
        }
        return {
          state: result.state,
          response: {
            mistake: result.mistake,
            undone: result.undone,
            coins: result.state.coins
          }
        };
      });
    },

    listTasks(token) {
      return withAuthedAccount(token, async (account) => {
        const resolved = await resolveLinkedTasksForAccount(
          store,
          account.hash,
          account.state,
          account.rawParsed
        );
        const nowMs = Date.now();
        const hostState = normalizeHostState(resolved.state, { nowMs });
        const statsMap = deriveTaskLedgerStats(hostState.tasks, hostState.ledger);
        return ok({
          ok: true,
          currentTaskId: hostState.currentTaskId,
          manualTaskId: hostState.manualTaskId,
          deferredTaskIds: hostState.deferredTaskIds,
          tasks: hostState.tasks.map((t) => serializeTaskForApi(t, statsMap, nowMs)),
          updatedAt: resolved.updatedAt ?? account.updatedAt
        });
      });
    },

    createTask(token, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        if (!body) return { error: fail('请求体需为有效 JSON 对象', 400) };
        const parsed = parseTaskInputFromApi(body);
        if (parsed.error || !parsed.input) {
          return { error: fail(parsed.error || '任务参数无效', 400) };
        }
        let nextState = addTask(hostState, parsed.input);
        let created = nextState.tasks[0];
        if (body.isPublic === true && created) {
          const toggled = toggleTaskPublic(nextState, created.id);
          nextState = toggled.state;
          created = toggled.task ?? created;
        }
        if (body.jumpNow === true && created) {
          nextState = jumpQueueTask(nextState, created.id, { nowMs });
        }
        const statsMap = deriveTaskLedgerStats(nextState.tasks, nextState.ledger);
        return {
          state: nextState,
          response: {
            task: serializeTaskForApi(created, statsMap, nowMs),
            currentTaskId: nextState.currentTaskId
          },
          status: 201
        };
      });
    },

    updateTask(token, targetId, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const existing = hostState.tasks.find((t) => t.id === targetId);
        if (!existing) return { error: fail('指令不存在', 404) };
        if (!body) return { error: fail('请求体需为有效 JSON 对象', 400) };
        const parsed = parseTaskInputFromApi(body, existing);
        if (parsed.error || !parsed.input) {
          return { error: fail(parsed.error || '任务参数无效', 400) };
        }
        let nextState = editTask(hostState, targetId, parsed.input);
        if (typeof body.isPublic === 'boolean' && Boolean(existing.isPublic) !== body.isPublic) {
          nextState = toggleTaskPublic(nextState, targetId).state;
        }
        const updated = nextState.tasks.find((t) => t.id === targetId) ?? existing;
        const statsMap = deriveTaskLedgerStats(nextState.tasks, nextState.ledger);
        return {
          state: nextState,
          response: { task: serializeTaskForApi(updated, statsMap, nowMs) }
        };
      });
    },

    removeTask(token, targetId) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const existing = hostState.tasks.find((t) => t.id === targetId);
        if (!existing) return { error: fail('指令不存在', 404) };
        const del = deleteTask(hostState, targetId, { nowMs });
        if (!del.ok) {
          return { error: fail('至少保留 1 条指令，无法删除最后一条', 400) };
        }
        return {
          state: del.state,
          response: { deletedId: targetId, currentTaskId: del.state.currentTaskId }
        };
      });
    },

    cancelTaskJump(token) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const nextState = cancelQueueJump(hostState, { nowMs });
        return {
          state: nextState,
          response: {
            currentTaskId: nextState.currentTaskId,
            manualTaskId: nextState.manualTaskId,
            deferredTaskIds: nextState.deferredTaskIds
          }
        };
      });
    },

    rerollTask(token) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const res = rerollDirective(hostState, { nowMs });
        if ('reason' in res) {
          return { error: fail('没有可替换的其他可用指令', 400, { reason: res.reason }) };
        }
        const current = res.state.tasks.find((t) => t.id === res.state.currentTaskId) ?? null;
        return {
          state: res.state,
          response: {
            cost: res.cost,
            coins: res.state.coins,
            currentTaskId: res.state.currentTaskId,
            currentTask: current
          }
        };
      });
    },

    jumpTask(token, targetId) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const target = hostState.tasks.find((t) => t.id === targetId);
        if (!target) return { error: fail('指令不存在', 404) };
        const nextState = jumpQueueTask(hostState, targetId, { nowMs });
        return {
          state: nextState,
          response: {
            currentTaskId: nextState.currentTaskId,
            manualTaskId: nextState.manualTaskId,
            deferredTaskIds: nextState.deferredTaskIds
          }
        };
      });
    },

    completeTask(token, targetId, body) {
      return mutateAuthedState(token, (hostState, _account, nowMs) => {
        const target = hostState.tasks.find((t) => t.id === targetId);
        if (!target) return { error: fail('指令不存在', 404) };
        const prepared =
          hostState.currentTaskId === targetId
            ? hostState
            : jumpQueueTask(hostState, targetId, { nowMs });
        const completed = completeCurrentDirective(prepared, { nowMs });
        if (!completed) return { error: fail('无法结算该指令', 400) };
        const autoNext = body?.autoNext !== false;
        const finalState = autoNext
          ? confirmNextDirective(completed.state, { nowMs })
          : completed.state;
        return {
          state: finalState,
          response: {
            completedTask: completed.completedTask,
            reward: completed.reward,
            coins: finalState.coins,
            streak: finalState.streak,
            completed: finalState.completed,
            currentTaskId: finalState.currentTaskId
          }
        };
      });
    },

    setTaskPublic(token, targetId, body) {
      return mutateAuthedState(token, (hostState) => {
        const target = hostState.tasks.find((t) => t.id === targetId);
        if (!target) return { error: fail('指令不存在', 404) };
        if (target.sourcePublicId) {
          return { error: fail('导入的公开指令不能再次公开', 400) };
        }
        const desired =
          body && typeof body.isPublic === 'boolean' ? body.isPublic : !target.isPublic;
        let nextState = hostState;
        let updatedTask = target;
        if (Boolean(target.isPublic) !== desired) {
          const toggled = toggleTaskPublic(hostState, targetId);
          nextState = toggled.state;
          updatedTask = toggled.task ?? target;
        }
        return {
          state: nextState,
          response: {
            id: targetId,
            isPublic: Boolean(updatedTask.isPublic),
            publicId: updatedTask.publicId ?? null
          }
        };
      });
    },

    async listPublicTasks(token) {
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
      return ok({ ok: true, tasks });
    },

    importPublicTaskCommand(token, publicId) {
      return mutateAuthedState(token, async (hostState, account) => {
        const rows = await store.findPublicTasksByIds([publicId]);
        let record = CURATED_PUBLIC_TASKS.find((c) => c.publicId === publicId) ?? null;
        if (rows[0]) {
          try {
            record = {
              publicId: rows[0].publicId,
              ownerName: rows[0].ownerName || '宿主',
              isMine: rows[0].ownerHash === account.hash,
              updatedAt: rows[0].updatedAt,
              task: normalizePublicTaskDefinition(JSON.parse(rows[0].taskJson))
            };
          } catch {
            // fallback to curated
          }
        }
        if (!record) return { error: fail('公开指令不存在', 404) };
        const imported = importPublicTask(hostState, record);
        if ('reason' in imported) {
          return {
            error: fail(
              imported.reason === 'is_own_task' ? '这是你自己公开的指令' : '已经导入过这条指令了',
              409,
              { reason: imported.reason }
            )
          };
        }
        return {
          state: imported.state,
          response: { task: imported.task },
          status: 201
        };
      });
    },

    updateProfile(token, body) {
      return mutateAuthedState(token, (hostState) => {
        if (!body) return { error: fail('请求体需为有效 JSON 对象', 400) };
        let nextState = hostState;
        if (typeof body.name === 'string' && body.name.trim()) {
          nextState = { ...nextState, name: body.name.trim().slice(0, 12) };
        }
        if (body.themeMode !== undefined) {
          nextState = { ...nextState, themeMode: normalizeThemeMode(body.themeMode) };
        }
        if (body.style !== undefined) {
          nextState = { ...nextState, style: normalizeStyleTheme(body.style) };
        }
        if (body.soundTheme !== undefined) {
          nextState = { ...nextState, soundTheme: normalizeSoundTheme(body.soundTheme) };
        }
        if (typeof body.sound === 'boolean' || typeof body.soundEnabled === 'boolean') {
          const enabled =
            typeof body.sound === 'boolean' ? body.sound : Boolean(body.soundEnabled);
          nextState = { ...nextState, sound: enabled };
        }
        if (body.spirit !== undefined) {
          const spirit = body.spirit === null ? null : normalizeSpiritKey(body.spirit);
          nextState = { ...nextState, companion: { ...nextState.companion, spirit } };
        }
        nextState = enforceEligibility(nextState).state;
        return {
          state: nextState,
          response: {
            profile: {
              name: nextState.name,
              themeMode: nextState.themeMode,
              style: nextState.style,
              soundTheme: nextState.soundTheme,
              sound: nextState.sound,
              spirit: nextState.companion.spirit
            }
          }
        };
      });
    },

    uploadMedia(token, bucket, extractPayload) {
      return withAuthedAccount(token, async (account) => {
        if (!bucket) {
          return fail('尚未开通对象存储，请先贴媒体链接', 503, { spec: MEDIA_SPEC });
        }
        const payload = await extractPayload();
        if (!payload.ok) {
          return fail(payload.error, payload.status, { spec: MEDIA_SPEC });
        }
        const check = validateMediaUpload({ bytes: payload.bytes, mime: payload.declaredMime });
        if (!check.ok) {
          return fail(check.error, check.status, { spec: MEDIA_SPEC });
        }
        const key = `${account.hash.slice(0, 12)}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${check.ext}`;
        await bucket.put(key, payload.bytes, {
          httpMetadata: { contentType: check.mime }
        });
        return ok(
          {
            ok: true,
            url: `/api/media/${key}`,
            kind: check.kind,
            mimeType: check.mime,
            bytes: payload.bytes.byteLength,
            spec: MEDIA_SPEC
          },
          201
        );
      });
    }
  };
}
