# Directive terminal execution

Directive terminal presents one active task at a time, lets the user start or complete it to earn bounty and increment streak, and lets the user reroll to another eligible task from the pool.

## Sub-features

- `directive-display` renders an active directive card with title, reward, and countdown timer.
- `directive-start-complete` starts a timed task (or completes a ready task) and opens the `【叮！指令完成！】` modal.
- `directive-next` confirms `领取下一个任务`, credits coins, increments streak, and dispatches the next task.
- `directive-reroll` swaps the current directive via `换一条` and increments the daily reroll counter.

## How to get to it (user POV)

- Land on `指令终端` (the default tab after binding) or choose `指令终端` in the bottom dock.
- Choose `开始任务 · 完成后入账` (or the completion CTA on an active/untimed task) to execute and finish a directive.
- Choose `换一条` below the primary CTA to draw another eligible task.

## Driving it with control-dafacai

Preconditions:

- User is bound on `指令终端` with at least two eligible tasks in the pool (default seed includes multiple tasks).

- **Inspect active directive.** Ensure `指令终端` is active. Run `control-dafacai.mjs browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/before.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The snapshot contains a directive heading and either `开始任务` or a completion CTA.
- **Reroll directive.** Choose `换一条`. Run `control-dafacai.mjs browser click --text "换一条" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The reroll counter increments from `0/` to `1/` and a new directive is shown.
- **Start timer on timed directive.** If the primary button reads `开始任务`, click it. Run `control-dafacai.mjs browser click --text "开始任务" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The countdown timer starts running and the primary CTA switches to the completion label.
- **Complete directive.** Click the primary completion button (`.btn-hud-primary`) and wait for the completion modal. Run `control-dafacai.mjs browser click --selector ".btn-hud-primary" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --text "【叮！指令完成！】" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The `指令完成` dialog displays `赏金入账` and `连续执行`.
- **Claim next directive.** Choose `领取下一个任务`. Run `control-dafacai.mjs browser click --text "领取下一个任务" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --gone "【叮！指令完成！】" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The modal closes and top-bar balance reflects the credited reward.
- **Confirm persistence.** Wait 600ms and run `control-dafacai.mjs api GET /api/summary --token "$TOKEN" --run-id "$DAFACAI_VERIFY_RUN_ID"`. `body.completed` is at least `1` and `body.streak` is at least `1`.
- **Proof.** Capture the post-completion terminal state. Run `control-dafacai.mjs browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/after.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `control-dafacai.mjs browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/after.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`.

## Gotchas

- Completing a task triggers a brief starlight celebration burst (`haloBurst`) before `CompleteModal` opens; wait for `【叮！指令完成！】` rather than clicking immediately.
- If a completion crosses a wealth tier threshold, `UnlockRewardModal` may appear alongside or after completion.
- Tasks restricted to specific time windows (`timeWindow`) may be ineligible depending on Asia/Shanghai local hour; if the pool enters `系统待机`, add an all-day task in `系统档案 -> 指令池` first.
