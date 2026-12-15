---
name: verify-dafacai
description: Launch, doctor, drive, and verify 宿主系统 (dafacai) end-to-end across its mobile-first Next.js PWA and Cloudflare Worker D1 API using isolated local wrangler + headless Chromium CDP. Use when proving UI flows, API persistence, or regressions in /home/spark/dafacai.
---
# Verify 宿主系统 (dafacai)

`dafacai` is a mobile-first Next.js 15 static-export PWA (`out/`) served alongside a Cloudflare Worker JSON API (`/api/*`) backed by D1 SQLite (`worker/index.ts`, `worker/account-store.ts`).

Read [`features/README.md`](./features/README.md) before driving a feature. Every verification run starts its own isolated `wrangler dev --local` server and headless Chromium instance on ephemeral localhost ports, so concurrent runs never collide or touch production data.

## Prerequisites & Build

- Node.js 22+ (uses native `fetch` and `WebSocket`), `npx wrangler`, and `/usr/bin/chromium` (or `/usr/bin/google-chrome`).
- Rebuild `out/` whenever frontend code changed before launching:

```bash
npm run build
git checkout -- tsconfig.tsbuildinfo
```

`tsconfig.tsbuildinfo` is tracked in git; restore it after `next build` so the working tree stays clean.

## Launch

Start an isolated full-stack instance (`wrangler dev --local` bound to loopback `127.0.0.2` serving `./out` + local SQLite D1 in `/tmp/dafacai-verify-<RUN_ID>/wrangler`, plus headless Chromium in `/tmp/dafacai-verify-<RUN_ID>/chrome-profile` with mobile viewport `430x932`; using `127.0.0.2` avoids Chromium managed-policy URL blocklists on `127.0.0.1`/`localhost`):

```bash
export DAFACAI_VERIFY_RUN_ID="run-$(date +%s)"
.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs launch --run-id "$DAFACAI_VERIFY_RUN_ID"
```

- **Empty data dir to usable state:** `worker/account-store.ts` executes `CREATE TABLE IF NOT EXISTS host_accounts (...)` automatically on the first `/api/*` request. No manual migrations or seed scripts are required.
- **Ready criteria:** `launch` does not return until `GET /` returns HTTP 200 containing `宿主系统`, `OPTIONS /api/state` returns HTTP 204, and Chromium CDP exposes an active page target.
- **Isolation:** Each `--run-id` owns its own ports, D1 persistence directory, and Chrome profile. Two runs with different `--run-id` values can run side-by-side safely. Never reuse a live `--run-id` without running `cleanup` first.

## Doctor

Run this read-only check before driving or whenever anything behaves unexpectedly:

```bash
.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs doctor --run-id "$DAFACAI_VERIFY_RUN_ID"
```

`doctor` verifies:
- Both recorded PIDs (`wranglerPid` and `chromePid`) are alive.
- `GET /` serves HTTP 200 with `宿主系统`.
- `OPTIONS /api/state` serves HTTP 204.
- Chromium CDP `/json/version` responds HTTP 200.
- The running instance's `gitRev` matches the repo's current `HEAD`.

Exits `0` only when all health checks pass; exits `1` otherwise.

## Drive

Use `.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs` with `--run-id "$DAFACAI_VERIFY_RUN_ID"`. Prefer ARIA labels, placeholders, and visible Chinese button text over DOM coordinates.

- **Navigate:** `browser goto /`
- **Click by ARIA label:** `browser click --aria "设置"`
- **Click by visible button text:** `browser click --text "记账"` (scope to a modal with `--within '[role="dialog"]'` when duplicate labels exist)
- **Fill React controlled inputs:** `browser fill --placeholder "记了什么" --value "买咖啡"`
- **Wait for state transitions:** `browser wait --text "【叮！宿主系统已绑定！】"` or `browser wait --gone "连接系统..."`
- **Call Worker HTTP API directly:** `api GET /api/summary --token "$TOKEN"` or `api POST /api/ledger --token "$TOKEN" --body '{"title":"外部记账","amount":50}'`

See [`features/README.md`](./features/README.md) and the individual feature files for exact journeys and preconditions.

## Evidence

Store all proof artifacts under `/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/<feature-id>/`.

- **Capture both action and resulting state:** take a text/ARIA snapshot (`browser snapshot --path ...`) and a mobile PNG screenshot (`browser screenshot --path ...`) showing the app identity (`宿主系统`), the updated balance/view, and the target record.
- **Verify persistence via a second view:** for any UI mutation (manual ledger, mistake trigger, directive completion), confirm the change both in a second UI view (e.g. `系统档案 -> 周月报`) and via a read-only `api GET /api/summary` or `api GET /api/state` call after the 400ms debounced sync completes.
- **No shortcuts:** exercise real UI buttons and real `/api/*` HTTP calls against the local D1 database. Do not inject state directly into `localStorage` to bypass registration or UI flows.

## Cleanup

Always run cleanup at the end of a run and after any failed attempt:

```bash
.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs cleanup --run-id "$DAFACAI_VERIFY_RUN_ID"
```

- Kills **only** the exact process groups recorded in `/tmp/dafacai-verify-<RUN_ID>/run.json` (`wranglerPid` and `chromePid`); never kills by process name.
- Removes `/tmp/dafacai-verify-<RUN_ID>/` (local D1 files, Chrome profile, logs, `run.json`).
- **Preserves** `/tmp/dafacai-verify-evidence/<RUN_ID>/` so proof artifacts survive teardown.

## Helpers

- `.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs`: executable Node 22 script managing `launch`, `doctor`, `browser` (CDP), `api`, and `cleanup`. Run `--help` to view all subcommands and flags.
