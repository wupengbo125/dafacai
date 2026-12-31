---
name: one-dafacai
description: 大发财 · 宿主系统的 AI 全功能操作入口。支持查看余额/连胜/账单、新建与编辑任务、上传并嵌入动作动图、插队派活、完成结算、置顶/公开、导入公开指令、管理与触发违纪扣款、记账与修改宿主偏好。当用户提到“大发财”“宿主系统”“派活”“加任务”“换动图”“插队”“记一笔”“违纪扣款”时触发。
disable-model-invocation: true
---

# 大发财 · 宿主系统（one-dafacai）

本技能直接内聚在 `dafacai` 仓库中，提供完整 HTTP API 与零依赖 CLI（`scripts/dafacai.cjs`）。

## 凭证

读取顺序（环境变量优先，其次本机文件）：

- **Token**：`DAFACAI_API_TOKEN` → `~/.config/dafacai/token`（在 App「我的 → AI 与 API 接入」复制）
- **接口地址**：`DAFACAI_BASE_URL` → `~/.config/dafacai/base_url`（默认 `https://dafacai.wupengbo.pages.dev`）
- 本机缺少 Token 时直接向宿主索取，禁止编造，禁止写入仓库或笔记。
- 所有业务接口统一请求头：`Authorization: Bearer <TOKEN>`。

## 动图生成与上传规范（AI 生成动图必读）

往任务里嵌演示动图时，**必须**按以下规格生成，否则会被接口拒收或显示变形：

| 项目 | 要求 |
| --- | --- |
| **格式** | 仅限 **动画 WebP（`image/webp`，优先）** 或 **GIF（`image/gif`）**；**禁止视频**（mp4/webm 会返回 415） |
| **文件体积** | **≤ 2 MB**（硬上限 `2,097,152` 字节；建议控制在 `300 KB – 1.2 MB` 加载最快） |
| **推荐分辨率** | **`640 × 400` px（`16:10` 横版）** |
| **实际显示区域** | 主页卡片演示框宽最大 `300px`、高 `100–140px`（`object-contain` 完整居中不裁切）；列表缩略图 `44 × 44px` |
| **背景与配色** | **强烈建议透明底**（深色黑金 / 浅色纸面双主题都自然融合）；主体线条清晰、留白适中 |
| **帧率与循环** | **10–15 fps**，单循环 **1.5–4 秒**，**无限无缝循环（`loop=0`）** |

> 随时可调 `GET /api/media/spec`（或 `node scripts/dafacai.cjs media-spec`）实时核对后端规范。

### 上传并嵌入任务的两步法（或 CLI 一步完成）

```bash
# 方式 A：一步完成（CLI 自动先上传动图，再把返回的 /api/media/... 写入任务）
node scripts/dafacai.cjs task-add --title "靠墙静蹲 3 分钟" --desc "背贴墙大腿水平" --minutes 3 --rate 10 --media-file ./wall-sit.webp --jump
node scripts/dafacai.cjs task-edit 101 --media-file ./wall-sit-v2.webp

# 方式 B：分两步走接口
node scripts/dafacai.cjs upload-media ./wall-sit.webp
# -> { "ok": true, "url": "/api/media/xxxx.webp", "kind": "image", ... }
node scripts/dafacai.cjs task-edit 101 --media /api/media/xxxx.webp
```

`POST /api/media` 支持三种上传方式：
1. 原始二进制体：`Content-Type: image/webp` 或 `image/gif`
2. 表单上传：`multipart/form-data`，文件字段名 `file`
3. JSON Base64：`Content-Type: application/json`，体为 `{"contentType":"image/webp","base64":"..."}` 或 `{"dataUrl":"data:image/webp;base64,..."}`

## CLI 命令速查（`scripts/dafacai.cjs`）

```bash
# 状态与汇总
node scripts/dafacai.cjs summary [--limit 10]               # 余额、连胜、今日/本周/本月汇总、违纪项、近期账单
node scripts/dafacai.cjs state                              # 完整原始状态

# 任务管理
node scripts/dafacai.cjs tasks                              # 列出全部任务、当前激活任务与冷却状态
node scripts/dafacai.cjs task-add --title "深蹲 50 次" [--desc "..."] [--minutes 0] [--rate 30] [--start 07:00] [--end 22:00] [--weekdays 1,2,3,4,5,6,0] [--interval 1200] [--skip-lunch true] [--media /api/media/x.webp | --media-file ./a.webp] [--pin] [--public] [--jump]
node scripts/dafacai.cjs task-edit <id> [--title ...] [--desc ...] [--minutes N] [--rate N] [--media /api/media/x.webp | --media-file ./a.webp | --clear-media] [--pin true|false] [--public true|false]
node scripts/dafacai.cjs task-del <id>                      # 删除任务（至少保留 1 条）

# 派活与结算
node scripts/dafacai.cjs jump <id>                          # 插队：立刻推到主页执行
node scripts/dafacai.cjs cancel-jump                        # 取消插队，恢复原指令
node scripts/dafacai.cjs complete <id>                      # 完成结算入账并自动推进下一条
node scripts/dafacai.cjs reroll                             # 换一条指令
node scripts/dafacai.cjs pin <id> [true|false]              # 置顶 / 取消置顶（最多 4 条）
node scripts/dafacai.cjs public <id> [true|false]           # 公开到发现 / 改为私有

# 发现与动图
node scripts/dafacai.cjs public-tasks                       # 查看发现页公开指令
node scripts/dafacai.cjs import-public <publicId>           # 导入一条公开指令
node scripts/dafacai.cjs media-spec                         # 查询动图尺寸/大小/格式规范
node scripts/dafacai.cjs upload-media <filePath>            # 上传本地 .webp / .gif 动图

# 账本与违纪
node scripts/dafacai.cjs ledger [--period today|week|month|all] [--limit 20]
node scripts/dafacai.cjs ledger-add --title "买咖啡" --amount -25
node scripts/dafacai.cjs ledger-del <ledgerId>
node scripts/dafacai.cjs mistakes                           # 查看违纪规则与次数
node scripts/dafacai.cjs mistake-add --title "刷短剧" --cost 50
node scripts/dafacai.cjs mistake-edit <id> [--title ...] [--cost N]
node scripts/dafacai.cjs mistake-del <id>
node scripts/dafacai.cjs mistake-trigger <id_or_title>      # 触发违纪扣款
node scripts/dafacai.cjs mistake-undo <id_or_title>         # 撤回最近一次违纪

# 宿主设置
node scripts/dafacai.cjs profile [--name 宿主] [--theme dark|light|system] [--style ...] [--spirit ...] [--sound true|false]
```

## REST 接口全清单

| 分类 | 方法与路径 | 说明 |
| --- | --- | --- |
| 概览 | `GET /api/summary?limit=10` | 余额、连胜、今/周/月汇总、违纪、近期账单 |
| 全量 | `GET /api/state` / `PUT /api/state` | 读/写完整状态 |
| 任务 | `GET /api/tasks` | 列出任务与 `currentTaskId` / `deferredTaskIds` |
| 任务 | `POST /api/tasks` | 新建任务（支持 `media` / `mediaUrl` / `jumpNow` / `pinned` / `isPublic`） |
| 任务 | `PATCH /api/tasks/:id`（或 `PUT`） | 局部编辑任务（含替换动图或 `media: null` 清空） |
| 任务 | `DELETE /api/tasks/:id` | 删除任务 |
| 调度 | `POST /api/tasks/:id/jump` | 插队到主页 |
| 调度 | `POST /api/tasks/cancel-jump` | 取消插队 |
| 调度 | `POST /api/tasks/:id/complete` | 完成结算入账并自动推进下一条 |
| 调度 | `POST /api/tasks/reroll` | 换一条指令 |
| 调度 | `POST /api/tasks/:id/pin` | 置顶/取消置顶 |
| 调度 | `POST /api/tasks/:id/public` | 公开/私有切换 |
| 发现 | `GET /api/public-tasks` | 查看公开指令 |
| 发现 | `POST /api/public-tasks/:publicId/import` | 导入公开指令 |
| 动图 | `GET /api/media/spec` | 获取动图尺寸/体积/格式规范 |
| 动图 | `POST /api/media` | 上传 GIF / 动画 WebP（≤2MB），返回 `/api/media/...` |
| 动图 | `GET /api/media/:key` | 读取已上传动图 |
| 账本 | `GET /api/ledger` / `POST /api/ledger` / `DELETE /api/ledger/:id` | 查/记/删账目 |
| 违纪 | `GET /api/mistakes` / `POST /api/mistakes` / `PATCH /api/mistakes/:id` / `DELETE /api/mistakes/:id` | 违纪项增删改查 |
| 违纪 | `POST /api/mistakes/trigger` / `POST /api/mistakes/undo` | 触发或撤回违纪扣款 |
| 偏好 | `PATCH /api/profile` | 修改称谓、明暗主题、皮肤、灵兽、提示音 |

## 派活与安全边界

- 派活前先查 `tasks` 与 `summary`，只插队 1 条具体、当场能做、有明确结束点的指令，不一次列一堆。
- 涉及删除任务、删除账目或重置类操作前，先向宿主确认。
