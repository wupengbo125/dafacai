# Mistakes & external HTTP API

Mistakes and the Worker HTTP API let a user deduct penalties with one tap in the archive view or trigger ledger and mistake mutations externally via authenticated `/api/*` calls while enforcing server-side cosmetic eligibility.

## Sub-features

- `mistake-add` creates a custom mistake item in `系统档案 -> 违纪项`.
- `mistake-deduct-ui` deducts a mistake with one tap, deriving `todayCount`, `totalCount`, and header `todayCost` directly from `ledger` (and displaying `#<id>` in the edit modal).
- `api-ledger-crud` lists, adds, and deletes ledger entries via `GET /api/ledger`, `POST /api/ledger`, and `DELETE /api/ledger/:id`.
- `api-mistake-trigger` triggers a mistake by numeric `id` (preferred) or `title` via `POST /api/mistakes/trigger`, stamps `entry.mistakeId`, and keeps `/api/summary` counts synchronized with `ledger`.

## How to get to it (user POV)

- Open `系统档案` in the bottom dock and choose `违纪项`.
- Choose the add button (`aria-label="新增违纪项"`) to create a mistake, or tap a mistake's deduct button to record an infraction.
- Send authenticated HTTP requests (`Authorization: Bearer <token>` or `X-Host-Token: <token>`) to `/api/ledger`, `/api/mistakes/trigger`, and `/api/summary`.

## Driving it with control-dafacai

Preconditions:

- User is bound with token `$TOKEN` and active isolated instance passes `doctor`.

- **Open mistakes subtab.** Navigate to `系统档案` -> `违纪项`. Run `node "$CTL" browser click --text "系统档案" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `node "$CTL" browser click --text "违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The `违纪项` heading and `新增违纪项` button are visible.
- **Add custom mistake.** Click `新增违纪项`, fill name `熬夜刷剧` (default penalty `−¥20`), then save. Run `node "$CTL" browser click --aria "新增违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser fill --placeholder "违纪项名称" --value "熬夜刷剧" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `node "$CTL" browser click --text "添加" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"`. `熬夜刷剧` appears in the mistakes list.
- **Trigger mistake via API (title & id) and verify ledger-derived rollback.** Wait 600ms for sync, trigger by title (`{"title":"熬夜刷剧"}`) to capture `body.mistake.id` (`todayCount === 1`, `entry.mistakeId === id`), trigger a second time by id (`{"id":<MID>}`, `todayCount === 2`), then delete the second entry via `DELETE /api/ledger/<ENTRY_ID_2>` and confirm `GET /api/summary` rolls `熬夜刷剧` back to `todayCount === 1, totalCount === 1`.
- **Add and delete ledger entry via API.** Run `node "$CTL" api POST /api/ledger --token "$TOKEN" --body '{"title":"CLI记账","amount":120}' --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `201` with `body.entry.id`. Then delete it with `node "$CTL" api DELETE /api/ledger/<ID> --token "$TOKEN" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `200` and `body.coins` rolls back by `120`.
- **Verify UI reflects API mutation.** Reload `/` and open `系统档案 -> 违纪项`. Run `node "$CTL" browser goto / --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser click --text "系统档案" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `node "$CTL" browser click --text "违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`. `熬夜刷剧` shows today count `1`.
- **Proof.** Capture the synced mistakes view. Run `node "$CTL" browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/mistakes-and-api/mistakes.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `node "$CTL" browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/mistakes-and-api/mistakes.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`.

## Gotchas

- `POST /api/mistakes/trigger` matches against the server's synced state. Wait at least 500ms after adding a mistake in the UI before triggering it via API.
- Deducting a mistake in the UI is intentionally one-tap with no confirmation dialog.
- When a mistake deduction pushes balance below a paid skin/sound/spirit threshold, the server automatically downgrades ineligible cosmetics (`enforceEligibilityOnRecord`).
- Deleting a mistake and adding a new one never reuses historical `ledger.mistakeId` values (`addMistake` allocates above both active and ledger IDs), and `GET /api/summary`, `GET /api/ledger`, and `POST /api/mistakes/trigger` backfill legacy `demerits`-only records via `resolveRecordLedger`.
