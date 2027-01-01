export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface AccountRow {
  stateJson: string;
  updatedAt: number;
  username: string | null;
  passwordHash: string | null;
  legacyTokenDisabled: boolean;
}

export interface PublicTaskRow {
  publicId: string;
  ownerHash: string;
  ownerTaskId: number;
  ownerName: string;
  taskJson: string;
  updatedAt: number;
  createdAt: number;
}

export interface OwnerPublicTaskInput {
  publicId: string;
  ownerTaskId: number;
  taskJson: string;
}

export interface AccountStore {
  ensureReady: () => Promise<void>;
  exists: (tokenHash: string) => Promise<boolean>;
  findByHash: (tokenHash: string) => Promise<AccountRow | null>;
  findByUsernameLower: (
    usernameLower: string
  ) => Promise<{ tokenHash: string; row: AccountRow } | null>;
  create: (tokenHash: string, stateJson: string, now: number) => Promise<void>;
  createWithCredentials: (
    tokenHash: string,
    stateJson: string,
    now: number,
    username: string,
    passwordHash: string
  ) => Promise<void>;
  bindCredentials: (
    tokenHash: string,
    username: string,
    passwordHash: string
  ) => Promise<void>;
  updatePassword: (tokenHash: string, passwordHash: string) => Promise<void>;
  setLegacyTokenDisabled: (tokenHash: string) => Promise<void>;
  createSession: (sessionHash: string, accountHash: string, now: number) => Promise<void>;
  findSessionAccountHash: (sessionHash: string) => Promise<string | null>;
  deleteSessions: (accountHash: string) => Promise<void>;
  deleteAccount: (tokenHash: string) => Promise<void>;
  updateState: (tokenHash: string, stateJson: string, now: number) => Promise<boolean>;
  listPublicTasks: () => Promise<PublicTaskRow[]>;
  findPublicTasksByIds: (publicIds: string[]) => Promise<PublicTaskRow[]>;
  syncOwnerPublicTasks: (
    ownerHash: string,
    ownerName: string,
    tasks: OwnerPublicTaskInput[],
    now: number
  ) => Promise<void>;
}

interface RawPublicTaskRow {
  public_id: string;
  owner_hash: string;
  owner_task_id: number;
  owner_name: string;
  task_json: string;
  updated_at: number;
  created_at: number;
}

function mapPublicTaskRow(row: RawPublicTaskRow): PublicTaskRow {
  return {
    publicId: row.public_id,
    ownerHash: row.owner_hash,
    ownerTaskId: Number(row.owner_task_id),
    ownerName: row.owner_name,
    taskJson: row.task_json,
    updatedAt: Number(row.updated_at),
    createdAt: Number(row.created_at)
  };
}

let tableReady = false;

export function createD1AccountStore(db: D1Database): AccountStore {
  return {
    async ensureReady() {
      if (tableReady) return;
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS host_accounts (token_hash TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL, created_at INTEGER NOT NULL)'
        )
        .run();
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS public_tasks (public_id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, owner_task_id INTEGER NOT NULL, owner_name TEXT NOT NULL, task_json TEXT NOT NULL, updated_at INTEGER NOT NULL, created_at INTEGER NOT NULL)'
        )
        .run();
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_public_tasks_owner ON public_tasks (owner_hash)'
        )
        .run();
      // 用户名+密码登录：旧密钥账号补列即可绑定，数据只有一份。
      for (const ddl of [
        'ALTER TABLE host_accounts ADD COLUMN username TEXT',
        'ALTER TABLE host_accounts ADD COLUMN username_lower TEXT',
        'ALTER TABLE host_accounts ADD COLUMN password_hash TEXT',
        'ALTER TABLE host_accounts ADD COLUMN legacy_token_disabled INTEGER NOT NULL DEFAULT 0'
      ]) {
        try {
          await db.prepare(ddl).run();
        } catch {
          // 列已存在
        }
      }
      await db
        .prepare(
          'CREATE UNIQUE INDEX IF NOT EXISTS idx_host_accounts_username_lower ON host_accounts (username_lower)'
        )
        .run();
      await db
        .prepare(
          'CREATE TABLE IF NOT EXISTS host_sessions (session_hash TEXT PRIMARY KEY, account_hash TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL)'
        )
        .run();
      await db
        .prepare(
          'CREATE INDEX IF NOT EXISTS idx_host_sessions_account ON host_sessions (account_hash)'
        )
        .run();
      tableReady = true;
    },

    async exists(tokenHash: string) {
      const row = await db
        .prepare('SELECT token_hash FROM host_accounts WHERE token_hash = ?')
        .bind(tokenHash)
        .first<{ token_hash: string }>();
      return Boolean(row);
    },

    async findByHash(tokenHash: string) {
      const row = await db
        .prepare(
          'SELECT state_json, updated_at, username, password_hash, legacy_token_disabled FROM host_accounts WHERE token_hash = ?'
        )
        .bind(tokenHash)
        .first<{
          state_json: string;
          updated_at: number;
          username: string | null;
          password_hash: string | null;
          legacy_token_disabled: number | null;
        }>();
      if (!row) return null;
      return {
        stateJson: row.state_json,
        updatedAt: Number(row.updated_at),
        username: row.username ?? null,
        passwordHash: row.password_hash ?? null,
        legacyTokenDisabled: Boolean(row.legacy_token_disabled)
      };
    },

    async findByUsernameLower(usernameLower: string) {
      const row = await db
        .prepare(
          'SELECT token_hash, state_json, updated_at, username, password_hash, legacy_token_disabled FROM host_accounts WHERE username_lower = ?'
        )
        .bind(usernameLower)
        .first<{
          token_hash: string;
          state_json: string;
          updated_at: number;
          username: string | null;
          password_hash: string | null;
          legacy_token_disabled: number | null;
        }>();
      if (!row) return null;
      return {
        tokenHash: row.token_hash,
        row: {
          stateJson: row.state_json,
          updatedAt: Number(row.updated_at),
          username: row.username ?? null,
          passwordHash: row.password_hash ?? null,
          legacyTokenDisabled: Boolean(row.legacy_token_disabled)
        }
      };
    },

    async create(tokenHash: string, stateJson: string, now: number) {
      await db
        .prepare(
          'INSERT INTO host_accounts (token_hash, state_json, updated_at, created_at) VALUES (?, ?, ?, ?)'
        )
        .bind(tokenHash, stateJson, now, now)
        .run();
    },

    async createWithCredentials(
      tokenHash: string,
      stateJson: string,
      now: number,
      username: string,
      passwordHash: string
    ) {
      await db
        .prepare(
          'INSERT INTO host_accounts (token_hash, state_json, updated_at, created_at, username, username_lower, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(tokenHash, stateJson, now, now, username, username.toLowerCase(), passwordHash)
        .run();
    },

    async bindCredentials(tokenHash: string, username: string, passwordHash: string) {
      await db
        .prepare(
          'UPDATE host_accounts SET username = ?, username_lower = ?, password_hash = ? WHERE token_hash = ?'
        )
        .bind(username, username.toLowerCase(), passwordHash, tokenHash)
        .run();
    },

    async updatePassword(tokenHash: string, passwordHash: string) {
      await db
        .prepare('UPDATE host_accounts SET password_hash = ?, updated_at = ? WHERE token_hash = ?')
        .bind(passwordHash, Date.now(), tokenHash)
        .run();
    },

    async setLegacyTokenDisabled(tokenHash: string) {
      await db
        .prepare('UPDATE host_accounts SET legacy_token_disabled = 1 WHERE token_hash = ?')
        .bind(tokenHash)
        .run();
    },

    async createSession(sessionHash: string, accountHash: string, now: number) {
      await db
        .prepare(
          'INSERT INTO host_sessions (session_hash, account_hash, created_at, last_seen_at) VALUES (?, ?, ?, ?)'
        )
        .bind(sessionHash, accountHash, now, now)
        .run();
    },

    async findSessionAccountHash(sessionHash: string) {
      const row = await db
        .prepare('SELECT account_hash FROM host_sessions WHERE session_hash = ?')
        .bind(sessionHash)
        .first<{ account_hash: string }>();
      return row?.account_hash ?? null;
    },

    async deleteSessions(accountHash: string) {
      await db
        .prepare('DELETE FROM host_sessions WHERE account_hash = ?')
        .bind(accountHash)
        .run();
    },

    async deleteAccount(tokenHash: string) {
      await db.prepare('DELETE FROM host_sessions WHERE account_hash = ?').bind(tokenHash).run();
      await db.prepare('DELETE FROM public_tasks WHERE owner_hash = ?').bind(tokenHash).run();
      await db.prepare('DELETE FROM host_accounts WHERE token_hash = ?').bind(tokenHash).run();
    },

    async updateState(tokenHash: string, stateJson: string, now: number) {
      const res = await db
        .prepare('UPDATE host_accounts SET state_json = ?, updated_at = ? WHERE token_hash = ?')
        .bind(stateJson, now, tokenHash)
        .run();
      return Boolean(res.meta?.changes);
    },

    async listPublicTasks() {
      const res = await db
        .prepare(
          'SELECT public_id, owner_hash, owner_task_id, owner_name, task_json, updated_at, created_at FROM public_tasks ORDER BY updated_at DESC LIMIT 200'
        )
        .all<RawPublicTaskRow>();
      return (res.results ?? []).map(mapPublicTaskRow);
    },

    async findPublicTasksByIds(publicIds: string[]) {
      const unique = Array.from(new Set(publicIds.filter(Boolean)));
      if (unique.length === 0) return [];
      const rows: PublicTaskRow[] = [];
      const chunkSize = 50;
      for (let i = 0; i < unique.length; i += chunkSize) {
        const chunk = unique.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => '?').join(', ');
        const res = await db
          .prepare(
            `SELECT public_id, owner_hash, owner_task_id, owner_name, task_json, updated_at, created_at FROM public_tasks WHERE public_id IN (${placeholders})`
          )
          .bind(...chunk)
          .all<RawPublicTaskRow>();
        for (const r of res.results ?? []) {
          rows.push(mapPublicTaskRow(r));
        }
      }
      return rows;
    },

    async syncOwnerPublicTasks(
      ownerHash: string,
      ownerName: string,
      tasks: OwnerPublicTaskInput[],
      now: number
    ) {
      if (tasks.length === 0) {
        await db.prepare('DELETE FROM public_tasks WHERE owner_hash = ?').bind(ownerHash).run();
        return;
      }

      const existingRes = await db
        .prepare('SELECT public_id FROM public_tasks WHERE owner_hash = ?')
        .bind(ownerHash)
        .all<{ public_id: string }>();
      const keepIds = new Set(tasks.map((t) => t.publicId));
      for (const row of existingRes.results ?? []) {
        if (!keepIds.has(row.public_id)) {
          await db
            .prepare('DELETE FROM public_tasks WHERE public_id = ? AND owner_hash = ?')
            .bind(row.public_id, ownerHash)
            .run();
        }
      }

      for (const item of tasks) {
        await db
          .prepare(
            'INSERT INTO public_tasks (public_id, owner_hash, owner_task_id, owner_name, task_json, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(public_id) DO UPDATE SET owner_task_id = excluded.owner_task_id, owner_name = excluded.owner_name, task_json = excluded.task_json, updated_at = excluded.updated_at WHERE public_tasks.owner_hash = excluded.owner_hash'
          )
          .bind(
            item.publicId,
            ownerHash,
            item.ownerTaskId,
            ownerName,
            item.taskJson,
            now,
            now
          )
          .run();
      }
    }
  };
}

export function createInMemoryAccountStore(): AccountStore & {
  _accounts: Map<string, AccountRow>;
  _sessions: Map<string, string>;
  _publicTasks: Map<string, PublicTaskRow>;
} {
  const accounts = new Map<string, AccountRow>();
  const sessions = new Map<string, string>();
  const publicTasks = new Map<string, PublicTaskRow>();

  return {
    _accounts: accounts,
    _sessions: sessions,
    _publicTasks: publicTasks,

    async ensureReady() {},

    async exists(tokenHash: string) {
      return accounts.has(tokenHash);
    },

    async findByHash(tokenHash: string) {
      const row = accounts.get(tokenHash);
      return row ? { ...row } : null;
    },

    async findByUsernameLower(usernameLower: string) {
      for (const [tokenHash, row] of accounts.entries()) {
        if (row.username && row.username.toLowerCase() === usernameLower) {
          return { tokenHash, row: { ...row } };
        }
      }
      return null;
    },

    async create(tokenHash: string, stateJson: string, now: number) {
      if (accounts.has(tokenHash)) {
        throw new Error('UNIQUE constraint failed: host_accounts.token_hash');
      }
      accounts.set(tokenHash, {
        stateJson,
        updatedAt: now,
        username: null,
        passwordHash: null,
        legacyTokenDisabled: false
      });
    },

    async createWithCredentials(
      tokenHash: string,
      stateJson: string,
      now: number,
      username: string,
      passwordHash: string
    ) {
      const lower = username.toLowerCase();
      for (const row of accounts.values()) {
        if (row.username && row.username.toLowerCase() === lower) {
          throw new Error('UNIQUE constraint failed: host_accounts.username_lower');
        }
      }
      accounts.set(tokenHash, {
        stateJson,
        updatedAt: now,
        username,
        passwordHash,
        legacyTokenDisabled: false
      });
    },

    async bindCredentials(tokenHash: string, username: string, passwordHash: string) {
      const lower = username.toLowerCase();
      for (const [hash, row] of accounts.entries()) {
        if (hash !== tokenHash && row.username && row.username.toLowerCase() === lower) {
          throw new Error('UNIQUE constraint failed: host_accounts.username_lower');
        }
      }
      const existing = accounts.get(tokenHash);
      if (existing) {
        existing.username = username;
        existing.passwordHash = passwordHash;
      }
    },

    async updatePassword(tokenHash: string, passwordHash: string) {
      const existing = accounts.get(tokenHash);
      if (existing) {
        existing.passwordHash = passwordHash;
        existing.updatedAt = Date.now();
      }
    },

    async setLegacyTokenDisabled(tokenHash: string) {
      const existing = accounts.get(tokenHash);
      if (existing) existing.legacyTokenDisabled = true;
    },

    async createSession(sessionHash: string, accountHash: string) {
      sessions.set(sessionHash, accountHash);
    },

    async findSessionAccountHash(sessionHash: string) {
      return sessions.get(sessionHash) ?? null;
    },

    async deleteSessions(accountHash: string) {
      for (const [sHash, aHash] of sessions.entries()) {
        if (aHash === accountHash) sessions.delete(sHash);
      }
    },

    async deleteAccount(tokenHash: string) {
      for (const [sHash, aHash] of sessions.entries()) {
        if (aHash === tokenHash) sessions.delete(sHash);
      }
      for (const [pubId, row] of publicTasks.entries()) {
        if (row.ownerHash === tokenHash) publicTasks.delete(pubId);
      }
      accounts.delete(tokenHash);
    },

    async updateState(tokenHash: string, stateJson: string, now: number) {
      const existing = accounts.get(tokenHash);
      if (!existing) return false;
      existing.stateJson = stateJson;
      existing.updatedAt = now;
      return true;
    },

    async listPublicTasks() {
      return Array.from(publicTasks.values())
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 200)
        .map((r) => ({ ...r }));
    },

    async findPublicTasksByIds(publicIds: string[]) {
      const unique = Array.from(new Set(publicIds.filter(Boolean)));
      const out: PublicTaskRow[] = [];
      for (const id of unique) {
        const row = publicTasks.get(id);
        if (row) out.push({ ...row });
      }
      return out;
    },

    async syncOwnerPublicTasks(
      ownerHash: string,
      ownerName: string,
      tasks: OwnerPublicTaskInput[],
      now: number
    ) {
      const keepIds = new Set(tasks.map((t) => t.publicId));
      for (const [pubId, row] of publicTasks.entries()) {
        if (row.ownerHash === ownerHash && !keepIds.has(pubId)) {
          publicTasks.delete(pubId);
        }
      }
      for (const item of tasks) {
        const existing = publicTasks.get(item.publicId);
        if (existing && existing.ownerHash !== ownerHash) continue;
        publicTasks.set(item.publicId, {
          publicId: item.publicId,
          ownerHash,
          ownerTaskId: item.ownerTaskId,
          ownerName,
          taskJson: item.taskJson,
          updatedAt: now,
          createdAt: existing?.createdAt ?? now
        });
      }
    }
  };
}
