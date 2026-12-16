# Auth binding & onboarding

Auth binding lets a user register a new 20–60 character alphanumeric host key, dismiss the first-time initialization modal to enter the directive terminal, and later log back in with the same key against persisted cloud state.

## Sub-features

- `auth-register` registers a new host key from the `注册` tab and binds the browser session.
- `auth-boot-modal` displays `【叮！宿主系统已绑定！】` on first entry and enters the terminal on confirmation.
- `auth-login-duplicate` rejects re-registering an already-bound key with HTTP 409 / UI error.
- `auth-relogin` logs into an existing key on the `登录` tab and restores persisted balance and state.

## How to get to it (user POV)

- Open `/` in a fresh browser profile with no bound token to land on `【宿主密钥绑定】`.
- Switch between `登录` and `注册` tabs on the binding card.
- Choose `随机生成 28 位` or type a 20–60 character alphanumeric key, then choose `注册并绑定` or `登录接入`.

## Driving it with control-dafacai

Preconditions:

- Isolated instance is healthy (`doctor` returns `ok: true`) with an empty D1 database and fresh Chrome profile.
- Choose a deterministic 24-character test token such as `VerifyToken2026Host0001A`.

- **Open binding screen.** Navigate to `/`. Run `node "$CTL" browser goto / --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --text "【宿主密钥绑定】" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The heading `【宿主密钥绑定】` and the `登录` / `注册` tabs are visible.
- **Switch to register mode.** Choose `注册`. Run `node "$CTL" browser click --text "注册" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The submit button label changes to `注册并绑定`.
- **Enter host key.** Fill the key input. Run `node "$CTL" browser fill --placeholder "输入 20–60 位数字+字母" --value "VerifyToken2026Host0001A" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The length counter reads `24 / 20–60` and `注册并绑定` becomes enabled.
- **Submit registration.** Choose `注册并绑定`. Run `node "$CTL" browser click --text "注册并绑定" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --text "【叮！宿主系统已绑定！】" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The initialization modal `宿主系统初始化` appears.
- **Enter directive terminal.** Choose `立即接入指令终端`. Run `node "$CTL" browser click --text "立即接入指令终端" --within '[role="dialog"]' --run-id "$DAFACAI_VERIFY_RUN_ID"` and `browser wait --text "指令终端" --run-id "$DAFACAI_VERIFY_RUN_ID"`. The top bar displays `宿主系统`, `初入江湖`, and `¥0`, and the bottom dock displays `指令终端` and `系统档案`.
- **Verify server record.** Query `/api/state`. Run `node "$CTL" api GET /api/state --token "VerifyToken2026Host0001A" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Status is `200` and `body.ok` is `true`.
- **Verify duplicate registration & logout/relogin.** Run `node "$CTL" api POST /api/auth/register --body '{"token":"VerifyToken2026Host0001A","state":null}' --run-id "$DAFACAI_VERIFY_RUN_ID"` (status `409`). Open `设置` (`--aria "设置"`), choose `账号与数据` -> `切换账号` inside `[role="dialog"]`, wait for `【宿主密钥绑定】`, fill `--placeholder "输入已绑定的 20–60 位数字+字母密钥"` with `VerifyToken2026Host0001A`, and click `登录接入` to return to `指令终端`.
- **Proof.** Capture the bound terminal state. Run `node "$CTL" browser snapshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/auth-binding/terminal.txt" --run-id "$DAFACAI_VERIFY_RUN_ID"` and `node "$CTL" browser screenshot --path "/tmp/dafacai-verify-evidence/$DAFACAI_VERIFY_RUN_ID/auth-binding/terminal.png" --run-id "$DAFACAI_VERIFY_RUN_ID"`. Both files show `宿主系统` and the active terminal.

## Gotchas

- Keys must match `/^[A-Za-z0-9]{20,60}$/`. Hyphens or underscores keep `注册并绑定` disabled.
- The initialization modal is gated on `bootDate !== todayStr(...)` (once per calendar day in UTC+8); same-day reloads go straight to the terminal, while a new calendar day prompts again.
- Token persistence writes both `localStorage` (`host_system_auth_token_v1`) and the `host_sys_token` cookie, so clearing only `localStorage` does not sign out. Switch accounts via `设置` -> `账号与数据` -> `切换账号` (or clear both `localStorage` and cookies).
