# 大发财系统

现实版短剧系统：给你派活，干完结算成属性，属性换成自己许的奖励。

- 线上：https://dafacai.wupengbo125.workers.dev
- Cloudflare 账号 `b53f4ee34513a36097e7c496d8a732ef`，workers.dev 子域 `wupengbo125`
- D1 `dafacai`（binding `DB`），R2 `dafacai-images`（binding `IMAGES`）
- 四类属性：体魄 / 心性 / 学识 / 财库；功时累计升级
- 计时任务必须跑满分钟才结算，打卡任务一键完成

## 常用命令

```bash
npm i                      # 装 wrangler
npm run dev                # 本地起服务（需 .dev.vars）
npm run db:migrate:local   # 本地建表
npm run db:migrate:remote  # 远端建表
npm run deploy             # 发布
```

## 环境变量

- `APP_PASSWORD`：登录口令（Cloudflare secret，不进仓库）
- `APP_SECRET`：会话签名密钥（可选，缺省用内置值）

## 结构

- `src/index.js`：Worker，全部 API
- `public/`：静态页面、样式、图标
- `migrations/0001_init.sql`：建表 + 默认任务与奖励
