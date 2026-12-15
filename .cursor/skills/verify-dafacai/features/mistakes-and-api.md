# Mistakes & external HTTP API

Mistakes and the Worker HTTP API let a user deduct penalties with one tap in the archive view or trigger ledger and mistake mutations externally via authenticated `/api/*` calls while enforcing server-side cosmetic eligibility.

## Sub-features

- `mistake-add` creates a custom mistake item in `系统档案 -> 违纪项`.
- `mistake-deduct-ui` deducts a mistake with one tap and increments its today/total counts.
- `api-ledger-crud` adds and deletes ledger entries via `POST /api/ledger` and `DELETE /api/ledger/:id`.
- `api-mistake-trigger` triggers a mistake by title or id via `POST /api/mistakes/trigger` and updates `/api/summary`.

## How to get to it (user POV)

- Open `系统档案` in the bottom dock and choose `违纪项`.
- Choose the add button (`aria-label="新增违纪项"`) to create a mistake, or tap a mistake's deduct button to record an infraction.
- Send authenticated HTTP requests (`Authorization: Bearer <token>` or `X-Host-Token: <token>`) to `/api/ledger`, `/api/mistakes/trigger`, and `/api/summary`.

## Driving it with control-dafacai

Preconditions:

- User is bound with token `$TOKEN` and active isolated instance passes `doctor`.

- **Open mistakes subtab.** Navigate to `系统档案` -> `违纪项`. Run `control-dafacai.mjs browser click --text "系统档案" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `control-dafacai.mjs browser click --text "违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The `违纪项` heading and `新增违纪项` button are visible.
- **Add custom mistake.** Click `新增违纪项`, fill name `熬夜刷剧` and penalty, then save. Run `control-dafacai.mjs browser click --aria "新增违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `control-dafacai.mjs browser fill --placeholder "违纪项名称" --value "熬夜刷剧" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `control-dafacai.mjs browser click --text "添加" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"`. `熬夜刷剧` appears in the mistakes list.
- **Trigger mistake via API.** Wait 600ms for sync, then trigger `熬夜刷剧` through the Worker API. Run `control-dafacai.mjs api POST /api/mistakes/trigger --token "$TOKEN" --body '{"title":"熬夜刷剧"}' --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `200`, `body.ok` is `true`, and `body.mistake.todayCount` is `1`.
- **Add and delete ledger entry via API.** Run `control-dafacai.mjs api POST /api/ledger --token "$TOKEN" --body '{"title":"CLI记账","amount":120}' --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `201` with `body.entry.id`. Then delete it with `control-dafacai.mjs api DELETE /api/ledger/<ID> --token "$TOKEN" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `200` and `body.coins` rolls back by `120`.
- **Verify UI reflects API mutation.** Reload `/` and open `系统档案 -> 违纪项`. Run `control-dafacai.mjs browser goto / --run-id "$DAFACAI_VERIFY_RUN_ID"`, `control-dafacai.mjs browser click --text "系统档案" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `control-dafacai.mjs browser click --text "违纪项" --run-id "$DAFACAI_VERIFY_RUN_ID"`. `熬夜刷剧` shows today count `1`.
- **Proof.** Capture the synced mistakes view. Run `control-dafacai.mjs browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/mistakes-and-api/mistakes.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `control-dafacai.mjs browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/mistakes-and-api/mistakes.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`.

## Gotchas

- `POST /api/mistakes/trigger` matches against the server's synced state. Wait at least 500ms after adding a mistake in the UI before triggering it via API.
- Deducting a mistake in the UI is intentionally one-tap with no confirmation dialog.
- When a mistake deduction pushes balance below a paid skin/sound/spirit threshold, the server automatically downgrades ineligible cosmetics (`enforceEligibilityOnRecord`).
