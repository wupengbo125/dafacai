# 宿主系统（dafacai）

Next.js 单页应用（静态导出），黑金 HUD 宿主系统：宿主面板 / 当前指令 / 任务库与等级。

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # 静态导出到 out/
npm run deploy  # build 后 wrangler deploy（Cloudflare Workers 静态资源）
```

- 页面内容源：`content/host-system.css`、`content/host-system.body.html`、`content/host-system.js`
- 数据全部存在浏览器 localStorage（`host_system_state_v1`），无后端。
- push main 触发 GitHub Actions 自动部署（secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`）。
