import { describe, expect, it } from 'vitest';
import worker, { type Env } from './index';

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function createFakeD1(initialState: Record<string, unknown>, tokenHash: string) {
  const accounts = new Map<
    string,
    { state_json: string; updated_at: number; username: string | null; password_hash: string | null; legacy_token_disabled: number }
  >([
    [
      tokenHash,
      {
        state_json: JSON.stringify(initialState),
        updated_at: 1,
        username: null,
        password_hash: null,
        legacy_token_disabled: 0
      }
    ]
  ]);

  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('FROM host_accounts WHERE token_hash = ?')) {
            const row = accounts.get(String(args[0]));
            return (row ?? null) as T | null;
          }
          if (sql.includes('FROM host_sessions WHERE session_hash = ?')) {
            return null;
          }
          return null;
        },
        async run() {
          let changes = 0;
          if (sql.startsWith('UPDATE host_accounts SET state_json = ?')) {
            const [stateJson, updatedAt, hash] = args;
            const row = accounts.get(String(hash));
            if (row) {
              row.state_json = String(stateJson);
              row.updated_at = Number(updatedAt);
              changes = 1;
            }
          }
          if (sql.startsWith('DELETE FROM host_accounts WHERE token_hash = ?')) {
            if (accounts.delete(String(args[0]))) changes = 1;
          }
          return { success: true, meta: { changes } };
        },
        async all<T>() {
          return { results: [] as T[] };
        }
      };
      return stmt;
    },
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      return Promise.all(stmts.map((s) => s.run()));
    }
  };

  return { db, accounts };
}

describe('POST /api/ledger integer yuan validation', () => {
  const token = 'testTokenIntegerLedger123456';

  async function postLedger(amount: unknown, initialCoins = 30) {
    const hash = await sha256Hex(token);
    const { db, accounts } = createFakeD1({ coins: initialCoins, ledger: [] }, hash);
    const env = { DB: db } as unknown as Env;
    const req = new Request('https://example.com/api/ledger', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ title: '测试记账', amount })
    });
    const res = await worker.fetch(req, env);
    const data = (await res.json()) as Record<string, unknown>;
    const saved = JSON.parse(accounts.get(hash)!.state_json) as { coins: number; ledger: unknown[] };
    return { status: res.status, data, saved };
  }

  it('rejects fractional amount with 400 and does not mutate coins', async () => {
    const res = await postLedger(1.5, 30);
    expect(res.status, JSON.stringify(res.data)).toBe(400);
    expect(String(res.data.error)).toContain('整数');
    expect(res.saved.coins).toBe(30);
    expect(res.saved.ledger).toHaveLength(0);
  });

  it('rejects negative fractional, numeric-string fractional, zero, and boolean amounts', async () => {
    for (const bad of [-0.5, '2.3', 0, true, false, null, '']) {
      const res = await postLedger(bad, 30);
      expect(res.status, `amount=${String(bad)}`).toBe(400);
      expect(res.saved.coins, `amount=${String(bad)}`).toBe(30);
    }
  });

  it('accepts positive and negative integer amounts and updates coins', async () => {
    const gain = await postLedger(10, 30);
    expect(gain.status).toBe(201);
    expect(gain.data.coins).toBe(40);
    expect(gain.saved.coins).toBe(40);

    const loss = await postLedger(-5, 30);
    expect(loss.status).toBe(201);
    expect(loss.data.coins).toBe(25);
    expect(loss.saved.coins).toBe(25);
  });
});

describe('POST /api/auth/delete-account', () => {
  const token = 'testTokenDeleteAccount123456';

  it('requires confirm text for legacy token account and deletes it', async () => {
    const hash = await sha256Hex(token);
    const { db, accounts } = createFakeD1({ coins: -100, ledger: [] }, hash);
    const env = { DB: db } as unknown as Env;

    const badReq = new Request('https://example.com/api/auth/delete-account', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ confirm: '不对' })
    });
    const badRes = await worker.fetch(badReq, env);
    expect(badRes.status).toBe(400);
    expect(accounts.has(hash)).toBe(true);

    const okReq = new Request('https://example.com/api/auth/delete-account', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ confirm: '注销' })
    });
    const okRes = await worker.fetch(okReq, env);
    expect(okRes.status).toBe(200);
    expect(accounts.has(hash)).toBe(false);
  });
});
