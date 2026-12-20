export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: { changes?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface AccountRow {
  stateJson: string;
  updatedAt: number;
}

export interface AccountStore {
  ensureReady: () => Promise<void>;
  exists: (tokenHash: string) => Promise<boolean>;
  findByHash: (tokenHash: string) => Promise<AccountRow | null>;
  create: (tokenHash: string, stateJson: string, now: number) => Promise<void>;
  updateState: (tokenHash: string, stateJson: string, now: number) => Promise<boolean>;
}

let tableReady = false;
let tableReadyPromise: Promise<void> | null = null;

export function createD1AccountStore(db: D1Database): AccountStore {
  return {
    async ensureReady() {
      if (tableReady) return;
      if (!tableReadyPromise) {
        tableReadyPromise = db
          .prepare(
            'CREATE TABLE IF NOT EXISTS host_accounts (token_hash TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL, created_at INTEGER NOT NULL)'
          )
          .run()
          .then(() => {
            tableReady = true;
          })
          .finally(() => {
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
    }
  };
}
