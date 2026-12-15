# Verify dafacai (宿主系统)

End-to-end verification harness for 宿主系统 (dafacai) at `/home/spark/dafacai`. Tests the mobile-first Next.js 15 static PWA (`out/`) together with its Cloudflare Worker D1 JSON API (`/api/*`) in an isolated local stack.

## Project Facts

- **Repo**: `/home/spark/dafacai`
- **Surface**: Next.js 15 static export (`out/`) + Cloudflare Worker D1 API (`worker/index.ts`)
- **Tests**: Vitest (`npm test`)
- **Typecheck**: `npx tsc --noEmit` (frontend) and `npx tsc --noEmit --target ES2022 --module ESNext --moduleResolution bundler --skipLibCheck worker/index.ts` (Worker)
- **Harness Script**: `scripts/control-dafacai.mjs` (Node 22 native `fetch`/`WebSocket` + `wrangler dev --local` + headless Chromium CDP at `430x932`)
- **Feature Map**: `docs/verify/features/README.md` (`auth-binding.md`, `manual-ledger.md`, `directive-execution.md`, `mistakes-and-api.md`)

## 1. Environment Setup

```bash
cd /home/spark/dafacai
export CTL="/home/spark/dafacai/scripts/control-dafacai.mjs"
export DAFACAI_REPO_ROOT="/home/spark/dafacai"
export DAFACAI_VERIFY_RUN_ID="run-$(date +%s)"
```

## 2. Static Checks and Build

Run unit tests, frontend and Worker typechecks, static export build, and the copy guardrail before launching:

```bash
cd /home/spark/dafacai
npm test
npx tsc --noEmit
npx tsc --noEmit --target ES2022 --module ESNext --moduleResolution bundler --skipLibCheck worker/index.ts
npm run build
git checkout -- tsconfig.tsbuildinfo
grep -rn "执行指令" app/ components/ lib/ && exit 1 || echo "GUARDRAIL_OK"
```

Restoring `tsconfig.tsbuildinfo` is required because it is tracked in git and modified by `next build`.

## 3. Launch and Doctor

Launch an isolated `wrangler dev --local` server (bound to loopback `127.0.0.2` on an ephemeral port with disposable SQLite D1 state in `/tmp/dafacai-verify-<RUN_ID>/wrangler`) and a headless Chromium instance (`430x932` mobile viewport, isolated profile), then run `doctor`:

```bash
node "$CTL" launch --run-id "$DAFACAI_VERIFY_RUN_ID"
node "$CTL" doctor --run-id "$DAFACAI_VERIFY_RUN_ID"
```

- `launch` waits until `GET /` returns HTTP 200 with `宿主系统`, `OPTIONS /api/state` returns HTTP 204, and Chromium CDP exposes an active page target.
- `worker/account-store.ts` creates `host_accounts` automatically on first request, so empty data dirs reach a usable state with no manual migrations.
- `doctor` exits `0` only when both PIDs are alive, static HTML, Worker API, and CDP respond, and the running build matches `git rev-parse --short HEAD`.

## 4. Drive Mapped Features and Capture Evidence

Follow the recipes in `docs/verify/features/README.md` and the individual feature files using `node "$CTL" browser ...` and `node "$CTL" api ...`.

- Navigate: `node "$CTL" browser goto / --run-id "$DAFACAI_VERIFY_RUN_ID"`
- Click by ARIA label or visible text: `node "$CTL" browser click --aria "设置"` or `--text "记账"` (add `--within '[role="dialog"]'` inside modals)
- Fill React controlled inputs: `node "$CTL" browser fill --placeholder "记了什么" --value "验证入账"`
- Wait for UI transitions: `node "$CTL" browser wait --text "负债累累"` or `--gone "【叮！指令完成！】"`
- Verify cloud persistence via Worker API: `node "$CTL" api GET /api/summary --token "$TOKEN"` (wait ~600ms after UI edits for debounced sync)
- Capture proof under `/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/<feature>/` using `browser snapshot --path ...` and `browser screenshot --path ...`.

## 5. Cleanup (Always Run)

Run cleanup at the end of every run, including failed runs:

```bash
node "$CTL" cleanup --run-id "$DAFACAI_VERIFY_RUN_ID"
```

- Terminates only the exact `wranglerPid` and `chromePid` process groups recorded in `/tmp/dafacai-verify-<RUN_ID>/run.json` (never kills by process name).
- Removes `/tmp/dafacai-verify-<RUN_ID>/` scratch state.
- Preserves `/tmp/dafacai-verify-evidence/<RUN_ID>/` so proof artifacts survive teardown.

## Gotchas

- Loopback `127.0.0.2` is used intentionally so managed Chromium URL blocklists on `127.0.0.1` and `localhost` do not block local navigation.
- Manual ledger inputs only accept positive integers; the negative button label uses the Unicode minus sign `− 扣钱` (U+2212).
- Never drive an instance started outside the current `--run-id`, and never inject state directly into `localStorage` to skip real UI registration.
