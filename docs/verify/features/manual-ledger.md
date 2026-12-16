# Manual ledger & wealth rank

Manual ledger lets a user record an integer income or expense directly from the top bar, immediately updates total balance and wealth rank badge (including negative debt state `负债累累`), and persists the entry to both the archive report view and cloud D1 state.

## Sub-features

- `ledger-open` opens the `记账` modal from the top bar.
- `ledger-income` adds a positive integer entry and increases total balance.
- `ledger-expense-debt` deducts an integer amount and switches rank to `负债累累` when balance drops below `¥0`.
- `ledger-persist-archive` defaults `系统档案 -> 周月报` to the `日` (`今日`) report and `按条目汇总` tab, shares the `全部 / 加钱 / 扣钱` filter across `按条目汇总` and `流水明细`, and syncs to `/api/summary`.

## How to get to it (user POV)

- Choose the `记账` button in the fixed top bar from any tab.
- In the `记账` modal, fill `记了什么` and integer amount `0`, then choose `+ 加钱` or `− 扣钱`.
- Open `系统档案` in the bottom dock and choose `周月报` to inspect ledger history.

## Driving it with control-dafacai

Preconditions:

- User is bound and past the initialization modal (`auth-binding` completed) with token `$TOKEN` and starting balance `¥0`.

- **Open manual entry modal.** Choose `记账`. Run `node "$CTL" browser click --text "记账" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --selector '[role="dialog"][aria-label="记账"]' --run-id "$DAFACAI_VERIFY_RUN_ID"`. The `记账` dialog appears with `+ 加钱` and `− 扣钱` disabled.
- **Record income.** Fill title `验证入账` and amount `500`, then choose `+ 加钱`. Run `node "$CTL" browser fill --placeholder "记了什么" --value "验证入账" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser fill --placeholder "0" --value "500" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `node "$CTL" browser click --text "+ 加钱" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"`. The modal closes and the top bar balance updates to `500`.
- **Record expense into debt.** Reopen `记账`, fill title `测试扣款` and amount `600`, then choose `− 扣钱`. Run `node "$CTL" browser click --text "记账" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser fill --placeholder "记了什么" --value "测试扣款" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser fill --placeholder "0" --value "600" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `node "$CTL" browser click --text "− 扣钱" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"`. Balance updates to `-100` and the top bar rank badge updates to `负债累累`.
- **Confirm in archive report & shared filter.** Open `系统档案` then `周月报`. Run `node "$CTL" browser click --text "系统档案" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `node "$CTL" browser click --text "周月报" --run-id "$DAFACAI_VERIFY_RUN_ID"`, `browser wait --text "今日" --run-id "$DAFACAI_VERIFY_RUN_ID"`, and `browser wait --text "共 2 笔" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Click `加钱` (`验证入账` visible), switch to `流水明细` (filter stays on `加钱`), then click `扣钱` (`测试扣款` visible) and `全部`.
- **Confirm server persistence.** Wait 600ms for debounced PUT sync, then run `node "$CTL" api GET /api/summary --token "$TOKEN" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Response status is `200`, `body.coins` is `-100`, and `body.recentLedger` contains `测试扣款` and `验证入账`.
- **Proof.** Capture the archive ledger view. Run `node "$CTL" browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/manual-ledger/archive.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `node "$CTL" browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/manual-ledger/archive.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Both show `宿主系统`, `负债累累`, `-100`, and the recorded entries.

## Gotchas

- `ManualEntryModal` intentionally strips non-digit characters (`[^0-9]`). Enter positive integers only; direction is chosen by `+ 加钱` or `− 扣钱`.
- The negative button label uses the Unicode minus sign `− 扣钱` (U+2212), not ASCII `-`.
- Client-to-server state sync is debounced by ~400ms. Querying `/api/summary` immediately after clicking without waiting can read pre-sync state.
- Confirmation toasts (`ToastContainer`) float upward from the upper screen (`top: calc(env(safe-area-inset-top, 0px) + 128px)`) as lightweight capsules for 2.2s and auto-dismiss.
