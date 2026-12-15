# 宿主系统 (dafacai) verification map

This directory is the maintained source for verifying the user-facing behavior of 宿主系统 (dafacai). Read this index before driving the app, then follow the matching feature file.

## Baseline preconditions

- Build the static export (`npm run build` and `git checkout -- tsconfig.tsbuildinfo`) if frontend files changed.
- Launch an isolated instance with `.cursor/skills/verify-dafacai/scripts/control-dafacai.mjs launch --run-id "$DAFACAI_VERIFY_RUN_ID"`.
- Run `control-dafacai.mjs doctor --run-id "$DAFACAI_VERIFY_RUN_ID"` and confirm `ok: true` with the expected `appUrl`, `scratchDir`, and `gitRev`.
- Store all proof artifacts under `/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/<feature-id>/`.
- Never drive an instance that was not started by this verification run.

## Driving conventions

- Prefer `--aria`, `--placeholder`, and exact visible button `--text` over CSS selectors or coordinates.
- Scope clicks inside open modals with `--within '[role="dialog"]'` whenever the underlying page has a button with the same text (for example `记账` or `关闭`).
- Wait for debounced cloud sync (about 400–600ms after a UI mutation) before querying `/api/state` or `/api/summary` to verify server persistence.
- Run `control-dafacai.mjs cleanup --run-id "$DAFACAI_VERIFY_RUN_ID"` after every run, including failed runs. Cleanup removes scratch state and preserves evidence.

## Proof and skip reporting

- Capture both the user action and the resulting state, not only the final screen.
- UI proof includes a control/text snapshot (`snapshot`) and a mobile viewport PNG (`screenshot`) showing `宿主系统` and the verified state.
- Mutation proof includes a second read-only view (another tab/subtab or `GET /api/summary`).
- Report any unreachable path with the attempted command and unmet precondition. Never weaken a journey to make it pass.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior, followed by four H2 sections in order:

1. `Sub-features` lists short IDs with one line per behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with control-dafacai` starts with `Preconditions:` and pairs each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a run.

## Features

- [Auth binding & onboarding](./auth-binding.md) covers key registration, welcome modal dismissal, and re-login persistence.
- [Manual ledger & wealth rank](./manual-ledger.md) covers top-bar manual income/expense entry, rank updates, archive report confirmation, and cloud sync.
- [Directive terminal execution](./directive-execution.md) covers starting/completing a directive, completion modal confirmation, and rerolling.
- [Mistakes & external HTTP API](./mistakes-and-api.md) covers one-tap mistake deduction, adding a custom mistake, and bidirectional `/api/*` ledger and mistake triggers.
