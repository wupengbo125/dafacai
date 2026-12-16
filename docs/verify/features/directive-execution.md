# Directive terminal execution

Directive terminal presents one active task at a time, lets the user start or complete it to earn bounty and increment streak, and lets the user reroll to another eligible task from the pool.

## Sub-features

- `directive-display` renders an active directive card with title, reward, and countdown timer.
- `directive-start-complete` starts a 10s prep countdown (`准备中`, skippable via `跳过`), locks the primary CTA while the task timer runs (`后可确认`), and enables the warm-gold `.btn-hud-primary-complete` CTA once ready (`minutes === 0` or timer reaches `00:00`) to credit coins/streak and open `【叮！指令完成！】`.
- `directive-next` confirms `领取下一个任务` to dismiss `CompleteModal` and dispatch the next task.
- `directive-reroll` swaps the current directive via `换一条` and increments the daily reroll counter.

## How to get to it (user POV)

- Land on `指令终端` (the default tab after binding) or choose `指令终端` in the bottom dock.
- Choose `开始任务 · 完成后入账` (or the completion CTA on an active/untimed task) to execute and finish a directive.
- Choose `换一条` below the primary CTA to draw another eligible task.

## Driving it with control-dafacai

Preconditions:

- User is bound on `指令终端` with at least two eligible tasks in the pool (default seed includes multiple tasks).

- **Inspect active directive.** Ensure `指令终端` is active. Run `node "$CTL" browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/before.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The snapshot contains a directive heading and either `开始任务` or a completion CTA.
- **Reroll directive.** Choose `换一条`. Run `node "$CTL" browser click --text "换一条" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The reroll counter increments from `0/` to `1/` and a new directive is shown.
- **Start timer & verify prep/lock on timed directive.** If the primary button reads `开始任务`, click it (`node "$CTL" browser click --text "开始任务" --run-id "$DAFACAI_VERIFY_RUN_ID"`), wait for `准备中`, click `跳过`, and wait for `后可确认`. Verify `.btn-hud-primary` is disabled while the countdown is active.
- **Verify TaskPool defaults & complete ready directive.** In `系统档案 -> 指令池`, clicking `--aria "新增指令"` defaults the interval to `20` `hour`, and editing any task displays `#<id>` next to `编辑指令`. Once an untimed (`minutes: 0`) or finished task enables `.btn-hud-primary.btn-hud-primary-complete:not(:disabled)` (warm gold), click it and wait for `【叮！指令完成！】` (`赏金入账`, `连续执行`).
- **Claim next directive.** Choose `领取下一个任务`. Run `node "$CTL" browser click --text "领取下一个任务" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --gone "【叮！指令完成！】" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The modal closes and top-bar balance reflects the credited reward.
- **Confirm persistence.** Wait 600ms and run `node "$CTL" api GET /api/summary --token "$TOKEN" --run-id "$DAFACAI_VERIFY_RUN_ID"`. `body.completed` is at least `1` and `body.streak` is at least `1`.
- **Proof.** Capture the post-completion terminal state. Run `node "$CTL" browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/after.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `node "$CTL" browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/directive-execution/after.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`.

## Gotchas

- Completing a task triggers a brief starlight celebration burst (`haloBurst`) before `CompleteModal` opens; wait for `【叮！指令完成！】` rather than clicking immediately.
- If a completion crosses a wealth tier threshold, `UnlockRewardModal` may appear alongside or after completion.
- All seeded `DEFAULT_TASKS` have `minutes > 0` (4–45 min), so their completion CTA stays locked until the timer ends; to verify completion immediately without waiting, add a `0`-minute all-day task in `系统档案 -> 指令池`.
- Tasks restricted to specific time windows (`timeWindows`) may be ineligible depending on Asia/Shanghai local hour; if the pool enters `系统待机`, add an all-day task in `系统档案 -> 指令池` first.
