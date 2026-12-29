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
  create: (tokenHash: string, stateJson: string, now: number) => Promise<void>;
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
let tableReadyPromise: Promise<void> | null = null;

export function createD1AccountStore(db: D1Database): AccountStore {
  return {
    async ensureReady() {
      if (tableReady) return;
      if (!tableReadyPromise) {
        tableReadyPromise = (async () => {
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
          tableReady = true;
        })().finally(() => {
          tableReadyPromise = null;
        });
      }
      await tableReadyPromise;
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
        .prepare('SELECT state_json, updated_at FROM host_accounts WHERE token_hash = ?')
        .bind(tokenHash)
        .first<{ state_json: string; updated_at: number }>();
      if (!row) return null;
      return { stateJson: row.state_json, updatedAt: row.updated_at };
    },

    async create(tokenHash: string, stateJson: string, now: number) {
      await db
        .prepare(
          'INSERT INTO host_accounts (token_hash, state_json, updated_at, created_at) VALUES (?, ?, ?, ?)'
        )
        .bind(tokenHash, stateJson, now, now)
        .run();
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
