# 大发财系统

## 准则

1. 不做待办清单。系统一次只派一件事，做完才派下一件。
2. 奖励必须可结算、可回看，不编不存在的收益。
3. 数值都来自真实动作：体魄→注意力，心性→定力，学识→本事，财库→进账。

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


## AI 接口（Bearer Token）

```
GET  /api/v1/state          全量状态：等级、功时、四属性、连击、宝箱、今日流水、active
GET  /api/v1/tasks          任务池 + 今天是否已做
POST /api/v1/active         {"task_id": 13} 设为当前在做的那一件，界面跟着变
POST /api/v1/logs           {"task_id": 13, "secs": 1800} 记一次完成
POST /api/v1/tasks          {"title","cat","points","minutes"} 新增任务
GET  /api/v1/logs           今日流水
```

头：`Authorization: Bearer $API_TOKEN`（Worker secret）。口令登录只给宿主自己用。

派活规则在 `pickTask()`：今天没做过、两天内不重复、往最近少练的属性倾斜。
