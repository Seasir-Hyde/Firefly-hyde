# Firefly 博客后台管理实现方案

> 版本：v1.0　编制日期：2026-12-11
> 适用范围：`Firefly-hyde`（Astro 7.4.13 + Svelte 5 SSG，部署于 EdgeOne Pages，CNB 流水线构建）
> 目标：在**不引入额外后端服务**的前提下，复用 EdgeOne Makers 现有能力，补齐文章、评论、友链、动态、相册五类内容的后台管理闭环。

---

## 0. 结论摘要（先看这段）

### 0.1 本方案不是「从零设计」，而是「补缺口 + 修接线」

仓库中**已存在一套可运行的后台骨架**（`admin/` 目录），并非从零开始：

| 已具备 | 位置 | 状态 |
|---|---|---|
| React 18 + Semi Design SPA（HashRouter，挂在 `/admin/`） | `admin/src/` | 可用 |
| Edge Functions（Edge Runtime，19 个路由） | `admin/edge-functions/` | 可用 |
| Cloud Functions（Node.js 20，5 个路由） | `admin/cloud-functions/` | 可用 |
| KV 通道（公告/每日一言/设备/友链/友链申请/站点开关） | `edge-functions/api/*` | 可用 |
| Git 通道（isomorphic-git 写回仓库 → 触发构建） | `cloud-functions/_shared/git.js` | 可用 |
| 全局鉴权中间件（Cookie 存在性检查 + 函数内 JWT 验签） | `admin/middleware.js` | 可用 |
| 文章列表/发布、友链申请审核、公告、每日一言、站点配置、构建状态 | `admin/src/pages/` | 可用 |

**本次要做的，是补上你明确要求的五项里尚未实现的部分，并修掉一处会导致后台根本没上线的接线缺陷。**

### 0.2 关键缺口（本次补齐）

| 需求 | 现状 | 本方案 |
|---|---|---|
| 文章发布与编辑 | ✅ 已有（`/posts`，Git 通道） | 仅补状态字段与权限控制 |
| 评论审核 | ❌ **完全没有** | 需新增 Twikoo 代理接口 + 审核页 |
| 友链审核 | ⚠️ 已有申请审核，缺「友链本体编辑」 | 补齐 + 状态管理 |
| 动态发布 | ❌ **完全没有**（`src/content/dynamic/` 空目录） | 需新增动态 CRUD + 审核页 |
| 相册内容更新维护 | ❌ **完全没有**（`galleryConfig.ts` 手改） | 需新增相册管理 + 图片上传 |
| 登录鉴权 | ⚠️ 单一账号，无角色概念 | 扩展为多角色 + 权限矩阵 |
| 基础权限区分 | ❌ 无（`ADMIN_USERNAME` 单值） | 角色表 + 权限矩阵 + JWT 携带角色 |
| 内容状态管理 | ⚠️ 仅 `draft` 布尔 | 统一 `draft/pending/published/archived` 状态机 |
| 操作记录 | ❌ 无 | KV 追加式审计日志 |

### 0.3 三条必须知道的硬约束（决定了架构形态）

1. **KV 只有 Edge Functions 能访问**。官方文档明确：「当前仅支持在 Edge Functions 中使用」。Cloud Functions 运行时**拿不到** KV。
   → 所有 KV 数据必须经 Edge Functions 落地；Cloud Functions 无法直接读写 KV。

2. **KV 是最终一致的**，边缘节点缓存最长 60 秒。写入只更新发起节点的本地缓存，其他节点最长 60s 后才收敛。
   → 「保存即见」不可保证，UI 必须给出「已保存，稍后同步」的明确反馈，不能假装即时生效。

3. **Edge Functions 必须是单文件、零本地 import**。多模块 import 会触发 545 且无日志。
   → 新增的 Edge Function 全部沿用现有风格：单文件内联 JWT 验签、KV 辅助、响应封装。

### 0.4 P0 接线已修复（2026-12-11）

调研阶段发现的后台断链问题**已全部修复并本地验证**，详见 §5.2：

| 编号 | 问题 | 状态 |
|---|---|---|
| P0-1 | `package.json` build 未调用 `prepare-deploy-dist.mjs` → **后台从未上线过**（实测 `dist/` 无 `admin/`、无函数） | ✅ 已修 |
| P0-2 | `edgeone.json` 被覆盖 → 丢失 `maxDuration:120`（发布功能超时）或丢失博客缓存策略（伤 Lighthouse） | ✅ 已修为字段级合并 |
| P0-3 | middleware 会把**博客自己的 3 个公开 JSON 接口**拦成 401 → 首页推荐位/日历/动态/Git 图表集体失效 | ✅ 已加精确白名单 |
| P0-4 | 产物丢失 `redirects` → `/blog/*` 301 重定向在生产失效（既有 bug） | ✅ 已补回 |
| P0-5 | `?diag=1` 诊断旁路默认放行未登录请求 | ✅ 已默认关闭 |
| P0-6 | `rm` 清空目录失败会中断整个构建 | ✅ 已降级为警告 |

> ⚠️ P0 修复**尚未提交与部署**。push main 触发 CNB 后，需按 §7.1 的三项检查确认线上表现。

---

## 1. 整体架构

### 1.1 分层

```
浏览器层    React SPA @ /admin/  (HashRouter)
   ↓ 同域 /api/*，无跨域
接入层      middleware.js — 全局匹配 /api/:path*
            白名单放行 / 其余校验 Cookie 存在性
   ↓
运行时层    Edge Functions (Edge Runtime)   ← 唯一能访问 KV
            Cloud Functions (Node.js 20)    ← 能写 Git、能用 PBKDF2
   ↓
数据层      KV 命名空间 (firefly_kv)         — 秒级、最终一致
            Git 仓库 (CNB)                    — 3-5 分钟、强一致
```

### 1.2 职责划分（为什么这样切）

| 关注点 | 归属 | 理由 |
|---|---|---|
| 鉴权、JWT 验签、Cookie 读写 | Edge Functions | Web Crypto 原生支持 HMAC-SHA256；中间件读不到 `env`，验签下沉到函数内 |
| 密码校验（PBKDF2） | Cloud Functions | **Edge Runtime 的 Web Crypto 不支持 PBKDF2**（`deriveBits` 报 `Param Invalid`），已在 `login.js` 注释中记录该实测结论 |
| KV 读写 | Edge Functions | 平台硬约束 |
| 写仓库、触发构建 | Cloud Functions | 需要 `isomorphic-git`（Node 生态）+ 完整文件系统 |
| 评论审核 | Edge Functions | 需向 Twikoo 发跨域请求，Edge Runtime fetch 更快；且 Twikoo 也在 EdgeOne Makers 上 |

### 1.3 数据通道选择原则

**能用 KV 的不要碰 Git，反之亦然。** 判定标准：

| 内容类型 | 通道 | 理由 |
|---|---|---|
| 公告、每日一言、设备、站点开关 | KV | 低频写、需秒级生效、纯展示数据 |
| 友链、友链申请 | KV | 高频变更，友链页需即时反映 |
| 评论状态标记 | KV | 见 §4.3 的特殊设计 |
| 文章、动态、相册、站点配置 | Git | 内容本身是仓库文件，构建期消费 |

> 关键洞察：**动态（moments）必须走 Git**。因为 `src/content/dynamic/` 是 Astro content collection，页面在构建期渲染；写进 KV 前台不会变。而文章已经是 Git 通道，两条通道可复用同一套 isomorphic-git 写入器。

---

## 2. 数据模型

### 2.1 KV 命名空间设计

现有 KV 使用「单 key 存整个数组」模式（如 `friends_all`、`announcements_all`）。此模式在数据量小时简单高效，但**并发写会互相覆盖**（read-modify-write 竞态）。

建议按规模分两档：

```
firefly_kv 命名空间
├─ [单 key 数组]  小数据集，沿用现状
│  ├─ announcements_all        公告
│  ├─ quotes_all               每日一言
│  ├─ devices_all              设备
│  ├─ friends_all              友链
│  └─ friend_applications_all  友链申请
│
└─ [分 key 列表]  新增数据集，避免竞态与整数组重写
   ├─ audit_log                操作日志（追加式，永不覆盖）
   │    └─ {ts}-{seq}          value = 单条记录 JSON
   ├─ comments_index           评论索引（id → 元信息）
   │    └─ {commentId}
   ├─ comment_moderation       评论审核态（独立于 Twikoo）
   │    └─ {commentId}
   ├─ posts_status             文章发布状态（Git 未完成时的一致性补偿）
   │    └─ {slug}
   ├─ moments_draft            动态草稿（草稿态存 KV，正式发布转 Git）
   │    └─ {id}
   └─ roles                    角色与权限矩阵定义
```

**为什么审计日志用「每条一个 key」而不是数组**：
- 数组模式每次写都要读出全量、push、再写回，超过 1MB 单值上限后必然失败；
- 追加语义下 `put` 不覆盖，天然并发安全；
- `list({prefix})` 可分页读取（单次上限 256 条）。

### 2.2 内容状态机（统一五类内容）

现状各内容的状态表达不统一（`draft` 布尔 / `status` 字符串 / `isSpam` 布尔）。建议统一为四态：

```
   draft ──────► pending ──────► published ──────► archived
   草稿          待审核           已发布            已归档
    │              │                │                │
    └──────────────┴────────────────┴────────────────┘
                  任一态可回到 draft
```

| 内容 | Git 侧字段 | KV 侧字段 | 说明 |
|---|---|---|---|
| 文章 | frontmatter `draft: bool` | `posts_status[slug].status` | 现状用布尔，扩展为四态时**保持布尔向后兼容**：`draft:true` ⇔ `draft`，`draft:false` ⇔ `published` |
| 动态 | frontmatter `pinned` | `moments_draft[id].status` | 草稿存 KV，发布转 Git 文件 |
| 友链 | — | `friends_all[].status` | `pending/approved/rejected` |
| 友链申请 | — | `friend_applications_all[].status` | 已有，沿用 |
| 评论 | — | `comment_moderation[id].status` | 见 §4.3 |
| 相册 | `galleryConfig.ts` 条目 | `albums_status[id].status` | 草稿态不写入配置 |

> **兼容策略**：不强制把 `draft` 布尔改成枚举。改为「读取时归一化」：`draft:true` 视为 `draft`，`draft:false` 视为 `published`。这样新字段是增量增强，不破坏现有 100+ 篇文章。

### 2.3 角色与权限矩阵（新增）

现状 `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` 是单值环境变量，只能一个管理员。需要引入角色。

**存储位置决策**：角色表放 KV（`roles` key），用户凭证**不放 KV**。

原因：Edge Functions 能访问 KV 但**不能做 PBKDF2**（见 §1.2）。若把用户表放 KV，登录时 Edge Function 无法校验密码。因此：

- **用户凭证仍走环境变量**，但从单值扩展为多条：
  ```
  ADMIN_USERS   = [{"username":"seasir","role":"owner","hash":"pbkdf2$sha256$100000$salt$hash"}]
  ```
- **角色权限表放 KV**，运行时可热更新（新增角色无需改代码、无需重新部署）；
- 降级方案：`ADMIN_USERS` 缺失时回退到现有的 `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH`，**保证现网不破**。

**角色定义**：

| 角色 | 能力 | 适用 |
|---|---|---|
| `owner` | 全部权限，含用户管理、危险操作 | 站点所有者 |
| `editor` | 文章/动态/相册 增删改，发布 | 内容编辑 |
| `moderator` | 评论审核、友链审核 | 审核员 |
| `viewer` | 只读 | 观察者 |

**权限矩阵**（权限点 → 允许角色）：

| 权限点 | owner | editor | moderator | viewer |
|---|---|---|---|---|
| `post:write` | ✓ | ✓ | | |
| `post:publish` | ✓ | ✓ | | |
| `post:delete` | ✓ | ✓ | | |
| `dynamic:write` | ✓ | ✓ | | |
| `dynamic:publish` | ✓ | ✓ | | |
| `gallery:write` | ✓ | ✓ | | |
| `comment:moderate` | ✓ | | ✓ | |
| `friend:moderate` | ✓ | | ✓ | |
| `config:write` | ✓ | ✓ | | |
| `user:manage` | ✓ | | | |
| `audit:read` | ✓ | | | |

**JWT 携带角色**：

```json
{ "sub": "seasir", "role": "editor", "ver": 3, "iat": ..., "exp": ... }
```

- `role`：签发时从角色表查得并写入，**函数内直接判断**，无需每次查表；
- `ver`：凭证版本号。管理员改了某人的角色/密码后 `ver+1`，旧 JWT 因 `ver` 不匹配而失效——这是实现「踢下线」的关键；
- `role` 变更延迟：JWT 里的 role 最长 7 天才过期。若要立即生效，函数内比对 KV 中该用户的当前 role，不一致则按 KV 为准（**推荐**，以 KV 为准，JWT 只作缓存）。

---

## 3. 后台页面设计

### 3.1 路由表（扩展现有 `admin/src/App.tsx`）

现有路由：`/dashboard` `/posts` `/posts/new` `/posts/edit` `/places` `/announcements` `/quotes` `/data` `/pages` `/builds` `/site-config/*` `/settings`。

新增：

| 路由 | 页面 | 权限 | 数据通道 |
|---|---|---|---|
| `/comments` | 评论审核 | `comment:moderate` | Twikoo + KV |
| `/moments` | 动态管理（列表/新建/编辑/发布） | `dynamic:write` | KV 草稿 → Git 发布 |
| `/moments/new` | 动态编辑器 | `dynamic:write` | 同上 |
| `/gallery` | 相册管理（列表/元信息/图片增删） | `gallery:write` | Git |
| `/albums/:id` | 单相册详情与图片排序 | `gallery:write` | Git |
| `/audit` | 操作日志 | `audit:read` | KV |
| `/users` | 用户与角色管理 | `user:manage` | 环境变量 + KV |

### 3.2 关键页面交互要点

**评论审核页 `/comments`**
- 列表：来自 Twikoo `COMMENT_GET_FOR_ADMIN`，支持关键词搜索（`keyword` 参数）、分页（`per`/`page`）；
- 每行操作：置顶（`set.top`）、标垃圾（`set.isSpam`）、删除（`COMMENT_DELETE_FOR_ADMIN`）；
- **重要**：Twikoo 的评论审核**直接改 Twikoo 数据库**，不经博客 KV。所以「评论已处理」这个事实**只存在于 Twikoo 侧**，博客侧无副本 → 不需要在 KV 里存完整评论内容（见 §4.3 的修正设计）。

**动态管理页 `/moments`**
- 现状 `src/content/dynamic/` 是**空目录**，`src/content.config.ts` 里 `dynamicCollection` 已定义好（`published`/`pinned`/`location`），前台 `src/pages/dynamic/` 页面已就绪 → **只缺写入端**，这是性价比最高的一块。
- 文件命名遵循现有 `scripts/new-dynamic.js` 约定：`YYYY-MM-DD-HHMMSS.md`，时区取 `siteConfig.timezone`。
- 编辑器支持 Markdown + 图片插入（复用现有 `md-editor-rt` + 七牛图床直传，`admin/src/components/QiniuUpload.tsx` 已存在）。

**相册管理页 `/gallery`**
- 相册元信息在 `src/config/galleryConfig.ts`（TS 文件，**非 JSON**）→ 写回需做 TS 文本改写，比 JSON 脆弱；
- **建议**：把相册元信息从 `galleryConfig.ts` 抽到 `src/data/albums.json`（JSON 更好改写），`galleryConfig.ts` 改为 `import albums from "@/data/albums.json"`。这是本次唯一的结构性调整，理由是「机器改写 JSON 比改 TS 安全」。
- 图片本身在 `public/gallery/<albumId>/` 目录，由 `scanAlbumPhotos()` 在构建期扫描目录 + 读取 `urls.txt` 追加远程图片 URL。
  → **图片上传走图床**（七牛/EdgeOne Blob），把 URL 写进 `urls.txt`，**不把二进制提交进 Git**。这与现有设计完全一致。

**操作日志页 `/audit`**
- 只读，按时间倒序，支持按操作者/动作类型过滤；
- 展示：时间、操作者（角色）、动作、目标对象、结果（成功/失败）、IP；
- 保留策略：建议保留 90 天，超期由运维脚本清理或按时间前缀批量 `delete`。

### 3.3 前台侧改动（必须同步，否则后台改了前台不变）

| 前台位置 | 现状 | 需要 |
|---|---|---|
| `src/pages/dynamic/` | 已就绪，读 content collection | 动态发布后自动生效（Git 通道） |
| `src/pages/gallery/` | 读 `galleryConfig.ts` + `scanAlbumPhotos()` | 抽 JSON 后同步改造读取方式 |
| `src/components/widget/CommentsSidebar.svelte` | 已用 Twikoo 公开接口拉取，且**已过滤 `isSpam`** | 无需改动 —— 审核状态由 Twikoo 的 `isSpam` 直接生效 |

> 这一点值得强调：`CommentsSidebar.svelte` 里已有 `payload.data.filter((row) => !row.isSpam)`。**说明评论审核一旦在 Twikoo 侧生效，前台自动生效，无需改前台一行代码。** 这是本方案能「零前台改动」实现评论审核的关键依据。

---

## 4. 接口设计

### 4.1 命名与约定

沿用现有风格：

- 受保护接口：`middleware.js` 先校验 Cookie 存在性 → 函数内 `requireAuth()` 验 JWT 签名 → 再查角色权限；
- 所有响应 `{ code, data }` 或 `{ error }`，错误用 HTTP 状态码 + JSON `error` 字段（与现有 `response.js` 一致）；
- **新增**：`requireRole(context, permission)` 辅助函数，在 `requireAuth` 之上做权限点判断，返回 403。

### 4.2 接口清单

#### 评论审核（新增，Edge Functions）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/comments` | 列表。内部调 Twikoo `COMMENT_GET_FOR_ADMIN`（`per`/`page`/`keyword`/`type`），出参精简为 `{id, nick, comment, url, created, isSpam, top}` |
| GET | `/api/comments/:id` | 单条详情（管理员可见完整字段） |
| POST | `/api/comments/:id/status` | `{status: "approved"\|"spam"\|"pending"}` → 映射到 Twikoo `COMMENT_SET_FOR_ADMIN` 的 `set.isSpam` |
| POST | `/api/comments/:id/top` | `{top: bool}` → `set.top` |
| DELETE | `/api/comments/:id` | → `COMMENT_DELETE_FOR_ADMIN` |
| POST | `/api/comments/sync` | 从 Twikoo 拉全量，写入 KV 索引 `comments_index`（用于统计与去重，不存正文） |

**Twikoo 调用细节（已实测确认）**：

- Twikoo 实例部署在 **EdgeOne Makers** 上（`Server: edgeone makers`），域名 `https://twikoo.seasir.top/`；
- 事件入口是**根路径** `POST https://twikoo.seasir.top/`，请求体 `{ event: "..." }`；
  > ⚠️ 实测 `/api/comment` 返回 404 HTML（EdgeOne 错误页）。**必须用根路径**，这与前台 `CommentsSidebar.svelte` 里「探测 `base` 与 `${base}/api/comment`」的写法不同——前台那样写是靠 fallback 兜住的，后台代理应直接用根路径。
- 版本 `2.0.17`（`GET_FUNC_VERSION` 实测）；
- **管理员鉴权**：先 `LOGIN`（body `{event:"LOGIN", password}`）→ 返回 `accessToken`；后续 admin 事件带 `{accessToken}`。前端 client 实测把 token 存在 `localStorage['twikoo-access-token']`，请求体形如 `{accessToken, ...payload, envId}`。
  > 实测：`COMMENT_GET_FOR_ADMIN` 不带 token → `{"code":1024,"message":"请先登录"}`；`GET_PASSWORD_STATUS` → `{"code":0,"status":true,...}`（表示已设置管理员密码）。
- 服务端 CORS：`Access-Control-Allow-Origin` 会**回显**请求 Origin（实测回显 `https://astro.cchaoka.cn`），`Allow-Credentials: true`，方法 `POST`。
  → **这意味着 Twikoo 允许任意站点前端直连**。因此后台代理必须把 Twikoo 的管理员口令**留在服务端**（Edge Function 环境变量 `TWIKOO_ADMIN_PASSWORD`），绝不下发到浏览器。

**凭据存储**：`TWIKOO_ADMIN_PASSWORD`（Twikoo 后台管理员密码）、`TWIKOO_ENV_ID`（`https://twikoo.seasir.top/`）。
Twikoo 的 `accessToken` 建议缓存进 KV（`twikoo_token`），TTL 约 25 分钟，避免每次审核请求都重新 LOGIN。

#### 动态（新增，Cloud Functions 写 Git + Edge Functions 读 KV）

| 方法 | 路径 | 运行时 | 说明 |
|---|---|---|---|
| GET | `/api/moments` | Edge | 列 KV 草稿 + 已发布（读 Git 目录列表） |
| GET | `/api/moments/:id` | Edge | 单条详情 |
| POST | `/api/moments` | **Cloud** | 新建草稿 → 存 KV `moments_draft` |
| PUT | `/api/moments/:id` | **Cloud** | 更新草稿 → 存 KV |
| POST | `/api/moments/:id/publish` | **Cloud** | **草稿 → Git 文件** → 触发 CNB 构建 |
| DELETE | `/api/moments/:id` | Cloud | 删除草稿或已发布文件 |
| GET | `/api/moments/:id/preview` | Edge | 草稿预览（渲染 Markdown，不写 Git） |

> 为何发布走 Cloud Functions：写 Git 需要 `isomorphic-git` + 文件系统，Edge Runtime 没有。而草稿存 KV 是因为 Cloud Functions **读不到 KV**（§0.3 硬约束 1）。
> → 因此「草稿在 KV、发布转 Git」的分工不是设计偏好，而是平台约束下的唯一解。

#### 相册（新增，Cloud Functions 写 Git）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/albums` | 读 `src/data/albums.json`（或 `galleryConfig.ts`，取决于是否完成 JSON 抽取） |
| PUT | `/api/albums/:id` | 更新元信息 → 写回 JSON → 触发构建 |
| POST | `/api/albums` | 新建相册 → 写 JSON + 建 `public/gallery/<id>/` 目录（含 `urls.txt`）→ 触发构建 |
| DELETE | `/api/albums/:id` | 删除 → 触发构建 |
| POST | `/api/albums/:id/photos` | 上传图片到图床 → 追加 URL 到 `urls.txt` → 触发构建 |
| DELETE | `/api/albums/:id/photos/:index` | 从 `urls.txt` 移除对应行 → 触发构建 |
| POST | `/api/albums/:id/reorder` | 调整图片顺序（`urls.txt` 行序即展示序）→ 触发构建 |

#### 角色、审计与用户（新增）

| 方法 | 路径 | 运行时 | 说明 |
|---|---|---|---|
| GET | `/api/roles` | Edge | 读 KV `roles` |
| PUT | `/api/roles` | Edge | 改角色矩阵（需 `user:manage`） |
| GET | `/api/users` | Cloud | 读环境变量 `ADMIN_USERS`（脱敏：不返回 hash） |
| POST | `/api/users` | Cloud | 新增用户 → 需写入环境变量，**平台无运行时写 env 的 API** |
| DELETE | `/api/users/:username` | Cloud | 同上 |
| GET | `/api/audit` | Edge | 分页读审计日志 |
| POST | `/api/audit` | Edge/Cloud | 内部写审计（也可在各业务函数内直接调用） |

> **用户管理的现实约束**：EdgeOne 的环境变量只能在控制台改，**没有开放 API**。所以「新增用户」无法真正自助完成。
> 可落地方案（三选一，按成本排序）：
> 1. **推荐**：用户表放仓库文件 `admin/users.json`，用户增删改走 Git 通道（Cloud Functions 写）→ 触发构建 → 构建产物里带用户表，Edge Functions 从 `env` 或静态资源读取。代价：每次改用户要等一次构建。
> 2. 用户表放 KV，但登录校验**改为 Cloud Functions 用 HTTP 自查 KV**？不可行 —— Cloud Functions 读不到 KV。
> 3. 用户表放 KV + **Edge Functions 用 WebCrypto 实现 PBKDF2**。不可行 —— Edge Runtime 的 Web Crypto 不支持 PBKDF2（已在 `login.js` 注释中实测记录）。
> → **结论：走 Git 通道，方案 1。** 登录校验仍在 Cloud Functions（PBKDF2），用户表从仓库读（`CNB_TOKEN` 已有读仓库能力，`cnb.js` 的 `getRaw` 可直接复用）。
> → 代价是「改用户 → 需一次构建才能生效」，可接受（改用户是低频操作）。

**审计日志写入点**：所有写操作（发布文章、审核评论、通过友链、发布动态、改相册、改配置、改角色）在成功后追加一条记录。
为避免在每个函数里重复写代码，抽 `audit.js` 辅助（Edge Functions 侧可内联或放 `edge-functions/_shared/`——但注意零本地 import 约束，故**内联**）。

#### 现有接口的增强

| 接口 | 增强点 |
|---|---|
| `/api/auth/login` | 返回值增加 `role` 与 `permissions`（前端据此隐藏无权菜单）；支持多用户；登录成功写审计 |
| `/api/auth/me` | 返回当前用户角色与权限列表 |
| `/api/posts` | 响应增加 `status`（归一化后的四态）与 `updatedAt` |
| `/api/friend-applications` | 审核动作写审计；通过时保持现有幂等去重逻辑不变 |

---

## 5. 与 Astro 静态构建、CNB 发布流程的衔接

### 5.1 当前流水线的真实状况（已核对）

`.cnb.yml` 的 `main.push` 流程：
```
node:22.23.4-bookworm-slim
  → pnpm install --frozen-lockfile
  → JSON 校验（src/ + public/ 全量 .json 解析）
  → BUILD_ADMIN=1 pnpm build
  → npx edgeone pages deploy ./dist --name firefly-hyde --token $EDGEONE_PAGES_API_TOKEN
```

### 5.2 【已修复】后台断链：三处 P0 缺陷

> 本节记录的问题均已修复并验证（2026-12-11）。保留原貌以便追溯。

#### P0-1 后台从未上线（接线缺失）

**`.cnb.yml` 已设 `BUILD_ADMIN=1`，但根 `package.json` 的 `build` 脚本里并没有调用 `prepare-deploy-dist.mjs`。**

修复前的实测：
```
$ grep -c "assemble-admin-dist" package.json
0
```

而 `scripts/prepare-deploy-dist.mjs` 内部有守卫：
```js
if (process.env.BUILD_ADMIN !== "1") { skip }
```
即 `BUILD_ADMIN=1` 只是**允许**装配，**真正触发装配的调用缺失**。

后果：CNB 每次构建产出的是**纯博客** `dist/`，不含 `dist/admin/`、不含 `dist/edge-functions/`、不含 `dist/cloud-functions/`、不含 `dist/middleware.js`。
→ 部署上去的站点**没有后台**，也不带任何函数。

**修复**：根 `package.json` 的 `build` 末尾追加
```
&& node scripts/prepare-deploy-dist.mjs
```
并置于 `ensure-route-index.ts` **之后**（顺序要求见 P0-2）。

验证：`BUILD_ADMIN=1 node scripts/prepare-deploy-dist.mjs` 实跑后，`dist/` 内 `admin/`、`edge-functions/`、`cloud-functions/`、`middleware.js`、`edgeone.json`、`package.json` 全部产出；`dist/admin/index.html` 资源路径为 `/admin/assets/...`（base 正确）。

#### P0-7 附带重构：两个部署脚本合并为一个（2026-12-11）

原先 `scripts/copy-edgeone-config.ts`（生成产物配置）与 `scripts/assemble-admin-dist.mjs`（组装 admin 产物）
**都会写 `dist/edgeone.json`**，彼此存在顺序依赖：后者必须跑在前者之后，否则读到的是上一次的旧文件。

**合并为 `scripts/prepare-deploy-dist.mjs`**，职责与触发条件分离：

| 阶段 | 职责 | 触发条件 |
|---|---|---|
| 产物配置 | 读根 `edgeone.json`，剔除 `buildCommand`/`outputDirectory`/`nodeVersion`，保留 `headers`/`caches`/`redirects`，按需合并 `cloudFunctions` | **无条件** |
| admin 组装 | 构建 admin 前端、打包 isomorphic-git、复制函数目录与 `middleware.js`、生成 `dist/package.json` | 仅 `BUILD_ADMIN=1` |

产物配置**无条件**生成是关键：纯博客构建（不部署 admin）同样需要正确的缓存策略，
否则会退回控制台默认（HTML 每次回源，Lighthouse 分数受损）。
`cloudFunctions` 则只在确实要部署 admin 时才合并 —— 产物里没有 `cloud-functions/`
目录却声明该配置，属于无效声明。

> **`copy-edgeone-config.ts` 为什么不能直接删掉？**
> 它的核心职能是剔除 `buildCommand` 等构建期字段。若产物目录里的 `edgeone.json`
> 带上 `buildCommand: "pnpm build"`，平台会把产物目录当成源码仓库去执行构建命令，
> 而产物目录里没有可执行的 build 脚本 —— 实测报 `Command "build" not found`，
> 部署必然失败。所以「产物模式」这个转换是必需的，不能省。

#### P0-2 edgeone.json 被覆盖，两个关键配置会互相抵消

原本 `scripts/assemble-admin-dist.mjs` 把 `admin/edgeone.json` **拷贝覆盖**到 `dist/edgeone.json`，而 `dist/edgeone.json` 正是 `scripts/copy-edgeone-config.ts` 生成的「产物专用」配置（承载博客缓存策略）。二者只能留一个：

- 只留博客那份 → 丢失 `cloudFunctions.nodejs.maxDuration: 120`，Cloud Functions 回落默认 **30 秒**。而 `git.js` 注释实测 shallow clone ≈ **28 秒**，30s 超时会概率性失败 → **文章发布功能大概率不可用**；
- 只留 admin 那份 → 丢失博客缓存策略（`/_astro/*` 一年 immutable、`/build-info.json` no-store 等）→ **直接伤害 Lighthouse 分数**。

**修复**：改为**字段级合并**（保留博客 `headers`/`caches`/`redirects` + admin `cloudFunctions`），并追加一条边缘缓存兜底：

```js
config.caches.push({ source: "/api/*", cacheTtl: 0 });
```

**为什么只加 `caches` 而不加 `headers` 的 no-store 规则？**

EdgeOne 官方两条规则决定了这里的做法：
- 「边缘函数后处理，最终以函数自身响应头为准」→ 函数里已设的 `s-maxage` 不受 `edgeone.json` 影响；
- 「源站响应含 `no-store`/`private`/`no-cache` → 节点不缓存」。

盘点 admin 各函数自身的缓存设置后：

| 接口 | 自身缓存设置 | 是否已安全 |
|---|---|---|
| 受保护接口（announcements/devices/quotes/site-flags/friend-applications/image/posts/config/data/spec/build） | 自带 `no-store` | ✅ |
| `auth/login`、`auth/logout` | 带 `Set-Cookie` → 自动跳过缓存 | ✅ |
| `auth/me` | 只返回用户名与角色、无凭证；且请求必带 Cookie → 自动跳过缓存 | ✅ |
| `public/*` | 自带 `s-maxage=60`（公开只读数据，本就该缓存） | ✅ |

**结论：admin 的接口已全部自带保护**，`edgeone.json` 只需一条 `cacheTtl: 0` 兜底，
防止将来新增接口忘了设 `no-store` 时被边缘缓存（那会导致鉴权失败响应被缓存、出现串号）。

而**不能**给 `/api/*` 加 `Cache-Control: no-store` 的 headers 规则 —— 博客自己的 3 个静态 JSON
（`/api/allPostMeta.json` 7.5KB、`/api/github-pushes.json` 40.5KB）也在该路径下，
它们是「部署即更新」的文件，保留 `s-maxage=300` 的边缘缓存能显著减少回源；
一刀切 no-store 会让 40.5KB 每次回源。

验证：合并后 `dist/edgeone.json` 10 项校验全过 —— `maxDuration=120`、无 `buildCommand`/`outputDirectory`、headers 10 条（上限 30）、博客缓存策略完整保留、redirects 4 条保留、`/api/*` 的 `cacheTtl:0` 在位、博客静态 JSON 未被误伤。

#### P0-3 middleware 会把博客自己的公开接口拦成 401

`admin/middleware.js` 的 matcher 是 `/api/:path*`，原白名单只有 `/api/auth/login`、`/api/auth/logout`、`/api/public/`。

而**博客自身有 3 个公开 JSON 接口就位于 `/api/` 下**：

| 接口 | 前台消费方 | 无 Cookie 拉取 |
|---|---|---|
| `/api/allPostMeta.json` | `RecommendedPost.astro`（首页推荐位）、`Calendar.astro`（日历） | ✅ |
| `/api/dynamic.json` | `Dynamic.astro`、`pages/dynamic/index.astro` | ✅ |
| `/api/github-pushes.json` | `pages/analytics.astro`（Git 推送图表） | ✅ |

这些是构建期产出的静态文件、公开只读资源，但 middleware 会命中它们并要求会话 Cookie。
→ **admin 一旦上线，首页推荐位、日历、动态、Git 推送图表会集体失效。** 这是比接线更隐蔽的故障。

**修复**：在 middleware 中新增**精确路径**白名单 `PUBLIC_BLOG_APIS`（而非放宽整个 `/api/*`），只对这三个确知的公开文件放行，其余 `/api/*` 仍要求 Cookie，admin 接口鉴权强度不受影响。

```js
const PUBLIC_BLOG_APIS = new Set([
  "/api/allPostMeta.json",
  "/api/dynamic.json",
  "/api/github-pushes.json",
]);
```

> ⚠️ **后续维护要点**：新增博客公开接口时，必须同步往 `PUBLIC_BLOG_APIS` 加一条，否则上线后该接口 401。
> 验证：10 条用例（3 个博客公开接口 + 登录 + `/api/public/` + 6 个受保护接口）放行/拦截判定全部正确。

#### P0-4 附带修复：产物丢失 redirects（既有 bug，与 admin 无关）

原 `scripts/copy-edgeone-config.ts` 的产物模式只保留 `headers` 与 `caches`，**把 `redirects` 丢掉了** → 根配置里 `/blog/:slug` → `/posts/:slug` 等 4 条 301 重定向在生产环境**当前是失效的**。
`redirects` 只含 `source`/`destination`/`statusCode`，不像 `buildCommand` 那样会让平台把产物目录当成源码仓库，产物模式下完全合法 → 已补回。

#### P0-5 附带修复：`?diag=1` 诊断旁路默认关闭

`middleware.js` 原先只要带 `?diag=1` 就跳过 Cookie 检查。虽然下游函数仍会验签（拿不到数据），但它让未登录请求进入了受保护函数，放大 545 错误与无效验签开销，属不必要的攻击面。
→ 改为常量开关 `DIAG_BYPASS_ENABLED = "0"`，排查 545 时可临时改 `"1"`，排查完务必改回。

#### P0-6 附带修复：`rm` 清空目录失败不再中断构建

`prepare-deploy-dist.mjs` 原先 `rm(dist/admin, {recursive, force})` 失败会直接抛错中断整个构建（部分受限沙箱会拦截删除）。已改为捕获异常并降级为警告后继续覆盖写入 —— CI 的 Docker 环境不受影响，本地受限环境也能跑通。

### 5.3 Git 写回如何触发构建

现有链路（已验证代码结构）：
```
后台 POST /api/posts → Cloud Functions
  → isomorphic-git: shallow clone 到 /tmp → 改文件 → commit → push 到 main
  → CNB 触发 main.push 流水线 → 构建 → edgeone pages deploy
  → 新内容上线（约 3-5 分钟）
```

**新增模块沿用同一链路**，不引入新的触发机制：
- 动态发布 → 写 `src/content/dynamic/<ts>.md` → 同一条流水线；
- 相册更新 → 写 `src/data/albums.json` + `public/gallery/<id>/urls.txt` → 同一条流水线；
- 用户表变更 → 写 `admin/users.json` → 同一条流水线。

### 5.4 部署产物结构

```
dist/
├─ index.html, posts/, dynamic/, gallery/ …   博客静态页
├─ _astro/                                      哈希资源
├─ admin/                                        ← admin SPA（Vite 产物）
├─ edge-functions/api/**                         ← Edge Runtime 函数
├─ cloud-functions/api/**                        ← Node Runtime 函数
├─ middleware.js                                 ← 全局鉴权中间件
├─ edgeone.json                                  ← headers/caches + cloudFunctions.maxDuration
└─ package.json                                  ← EdgeOne CLI 必需
```

### 5.5 前台如何消费后台写入的数据

| 数据 | 消费方式 | 生效延迟 |
|---|---|---|
| 文章 / 动态 / 相册 / 站点配置 | 构建期进静态产物 | 3-5 分钟 |
| 公告 / 每日一言 / 设备 / 友链 / 站点开关 | KV → 前台 `/api/public/*` 运行时拉取 | 秒级（≤60s 一致性窗口） |
| 评论状态 | Twikoo → 前台 `CommentsSidebar.svelte` 运行时拉取 | 秒级 |

> 前台已有 KV 消费通道的证据：`src/components/widget/CommentsSidebar.svelte`、`src/components/pages/dynamic/DynamicFeed.svelte` 均在运行时 `fetch`。`site-flags` 已有 `/api/public/site-flags` 路由。

---

## 6. 上线维护的限制与风险

### 6.1 平台硬限制（EdgeOne Makers 免费版）

| 项 | Edge Functions | Cloud Functions |
|---|---|---|
| 代码包大小 | 5 MB | 128 MB（含依赖） |
| 请求 body | 1 MB | 6 MB |
| 执行次数 | 300 万/月 | **100 万/月** |
| CPU / 内存时长 | 300 万 ms CPU/月 | **50 万 GB-s/月** |
| 最长执行 | — | 默认 30s，可配至 **120s** |

其他：KV 存储 **1 GB**（单账号 10 个命名空间）；构建 **500 次/月**、并发 1、单次超时 20 分钟。

**风险 R1 — Cloud Functions 调用量是真实瓶颈。**
现有 `git.js` 每次写操作都要 **shallow clone 全仓（约 28 秒）**。
- 100 万次/月看似充裕，但**每次文章发布都要消耗一次约 28 秒、1 GB 内存的克隆**；
- `50 万 GB-s/月` 折算：单次约 1 GB-s → **理论上限约 50 万次/月**，仍充裕；
- 但 **CPU 时间与克隆耗时是线性累积**的，一次多篇文章批量发布若触发多次写，会成倍放大。
→ **缓解**：`git.js` 注释里已留 TODO —— 改用 plumbing API（`readBlob`/`writeBlob`/`writeTree`/`writeCommit`/`pushRef`），不 checkout 工作目录，可把单次从 ~28s 压到 <10s。**建议在接入动态/相册发布前先做这个优化**，否则每次相册图片增删都触发一次全仓克隆。

**风险 R2 — 构建次数 500 次/月，并发 1，超时 20 分钟。**
每次 Git 写回 = 一次完整构建。频繁发布动态（一天几十条动态）会撞上限，且构建并发为 1 会排队。
→ **缓解**：动态批量发布（一次 commit 多条），前端加「合并发布」按钮。

### 6.2 一致性限制

**风险 R3 — KV 最终一致，最长 60 秒。**
「保存后刷新看不到」是**预期行为**，不是 bug。UI 必须在保存后提示「已保存，正在同步」，而不是显示「已生效」。
尤其：友链审核通过后，前台友链页最长 60s 才更新。

**风险 R4 — KV 单数组 key 的并发覆盖。**
现有 `friends_all` 等单 key 数组模式是 read-modify-write，并发写会丢数据。友链审核与后台编辑若同时发生，会互相覆盖。
→ **缓解**：友链申请审核的既有竞态问题在 `admin/README.md` 中已记录（「若友链表有未保存草稿，先刷新再编辑」）。建议为友链引入 per-id key 存储，或在写时校验 version。

### 6.3 功能实现风险

**风险 R5 — 评论审核完全依赖 Twikoo 的私有 API，其稳定性无保证。**
Twikoo 是第三方项目，`COMMENT_GET_FOR_ADMIN` 等 admin 事件是**内部接口**，不承诺向后兼容；Twikoo 升级可能改字段。
→ **缓解**：① 把 `set.isSpam` / `set.top` / `id` 等字段名集中在**一处**（Edge Function 内的 adapter 函数），升级时只改这一处；② 代理层对未知返回码透传原始错误，不吞异常；③ 保留 `?diag=1` 诊断开关（`middleware.js` 已有）便于定位。

**风险 R6 — Twikoo 服务端 CORS 回显任意 Origin。**
实测 `Access-Control-Allow-Origin` 回显请求 Origin。任何网站都能从浏览器直连你的 Twikoo 实例。
→ **缓解**：Twikoo 管理员口令**只放在 Edge Function 环境变量**（`TWIKOO_ADMIN_PASSWORD`），绝不下发到前端；`accessToken` 缓存进 KV（服务端），不进浏览器 localStorage。

**风险 R7 — Edge Functions 单文件零本地 import 约束。**
任何多模块 import 会触发 **545 且无日志**，排障成本极高（这是 `admin/README.md` 明确记录的坑）。
→ **缓解**：新增 Edge Function 全部单文件内联；新增代码评审时把「import 数量」作为硬性检查项。

**风险 R8 — `accessToken` 的会话与并发。**
Twikoo 的 `accessToken` 缓存在 KV，若多个审核请求并发登录，可能互相覆盖 token 导致偶发 1024。
→ **缓解**：缓存时写入带 `expiresAt`；遇到 1024 时清除缓存并重试一次（指数退避，最多 2 次）。

**风险 R9 — 相册私密性是「前端软锁」，非加密。**
现有 `galleryConfig.ts` 里相册密码（弱口令 `260704`）是明文存在仓库、且校验发生在前端。
→ **本方案不改变这个现状**（属既有设计），但应在后台相册页面上**明确标注**「相册密码仅作展示级隐藏，不构成访问控制」，避免误以为已加密。

**风险 R10 — `galleryConfig.ts` 是 TS 文件，写回风险高。**
→ **缓解**：抽到 `src/data/albums.json`，用 JSON 改写替代 TS AST 改写；配套加进 `.cnb.yml` 已有的 JSON 校验步骤（该步骤已全量校验 `src/` 与 `public/` 下的 `.json`，正好覆盖）。

### 6.4 安全风险

| 项 | 说明 | 缓解 |
|---|---|---|
| S1 | 单管理员 → 无审计、无法追责 | 角色表 + `ver` 版本号 + 审计日志 |
| S2 | `ADMIN_USERS` 存 PBKDF2 hash 于环境变量 | ✅ **已核实无风险**：`.gitignore` 含 `.env`，且 `git ls-files admin/.env` 返回「未被追踪」，明文文件未进仓库 |
| S3 | `CNB_TOKEN` 有仓库写权限 | 最小权限；轮换有现成流程（`admin/README.md`） |
| S4 | `admin/README.md` 记录的应急独立部署路径 | 保留但标注「仅应急」 |
| S5 | 后台入口 `/admin/` 公开可达 | 靠鉴权保护；建议加 IP 白名单或安全头；登录失败限流（EdgeOne 有「精准速率限制 1 条」免费额度） |

**风险 S2 需立即核实**：`admin/.env` 是否已被 `.gitignore` 排除。若未排除且仓库公开，`.env` 里的值可能已泄露。

### 6.5 与「减少额外后端依赖」目标的契合度

| 需求 | 是否新增外部依赖 |
|---|---|
| 数据库 | ❌ 无 —— 复用 EdgeOne KV（1 GB）+ 仓库文件 |
| 鉴权 | ❌ 无 —— 自建 JWT（HMAC-SHA256）+ PBKDF2 |
| 文件存储 | ❌ 无 —— 复用已接的七牛图床 |
| 评论后端 | ❌ 无 —— 复用你已自建的 Twikoo 实例 |
| 构建触发 | ❌ 无 —— 复用 CNB 现有流水线 |
| 邮件/通知 | ❌ 无 —— 复用已接的企微机器人 Webhook |

**唯一新增的外部依赖是 Twikoo 管理员口令的环境变量**，且实例本身就是你自己的。

---

## 7. 落地顺序（按性价比排序）

| 阶段 | 内容 | 理由 |
|---|---|---|
| **P0** ✅ 已完成 | 修 `package.json` build 接线 + `edgeone.json` 合并 + middleware 白名单 | **不修则后台根本没上线**，且会连带打挂博客首页接口 |
| **P1** | 角色权限扩展（`ADMIN_USERS` + KV 角色表 + `requireRole` + 前端菜单联动） | 是评论审核、相册、审计的共同前置 |
| **P2** | 评论审核（Twikoo 代理 + 审核页 + 审计） | 需求明确、前台零改动、ROI 最高 |
| **P3** | 动态发布（KV 草稿 + Git 发布 + 编辑器） | content collection 与前台页面已就绪，只缺写入端 |
| **P4** | 相册管理（albums.json 抽取 + 管理页 + 图床上传） | 需一次结构性调整，稍靠后 |
| **P5** | 操作日志页 + 用户管理页 | 辅助能力 |
| **P6**（可选） | `git.js` 改 plumbing API | 降低每次发布的克隆成本 |

### 7.1 P0 完成后仍需在线上验证的事项

P0 的改动均已本地实跑验证，但以下三点**只有部署后能确认**，建议 push main 触发 CNB 后立即检查：

| 检查项 | 期望结果 | 不符合时的排查方向 |
|---|---|---|
| `https://<域名>/admin/` | 返回后台登录页（HTML） | 函数未部署 / `dist/admin/` 未上传 |
| `https://<域名>/api/allPostMeta.json` | 返回 JSON（**不是 401**） | middleware 白名单未生效 / `/api/*` 缓存规则误伤 |
| `https://<域名>/api/auth/login`（POST） | 返回 401「用户名或密码错误」或成功 | 说明函数已上线且 env 生效 |

> 排查 545（Edge Functions 多模块 import 触发）时，可临时把 `admin/middleware.js` 的 `DIAG_BYPASS_ENABLED` 改为 `"1"`，排查完务必改回 `"0"`。

---

## 8. 需要你确认的决策点

1. **用户表放仓库（`admin/users.json`）还是仅保留单管理员环境变量？**
   放仓库 → 支持多用户，但改用户需一次构建；仅环境变量 → 改动小，但无多用户。
2. **相册元信息是否接受从 `galleryConfig.ts` 抽到 `src/data/albums.json`？**
   这是本方案唯一的结构调整，目的是让写回从「改 TS」降级为「改 JSON」。
3. **评论审核的「待审核」态定义**：Twikoo 的 `isSpam` 只有真假两值，「待审核」需要博客侧自己记一份状态（存 KV），还是直接以 Twikoo 为准（无待审核队列，只有已发布/已隐藏）？
4. **审计日志保留期**：建议 90 天，是否有偏好？
5. ~~`admin/.env` 是否已被 `.gitignore` 排除~~ → **已核实：已排除且未被 Git 追踪，无需处理**（见 §6.4 S2）

---

## 附：调研中确认的关键事实（附证据）

| 事实 | 证据 |
|---|---|
| Twikoo 实例部署在 EdgeOne Makers，事件入口是**根路径** | `curl -I https://twikoo.seasir.top/` → `Server: edgeone makers`；`POST /api/comment` → 404 HTML 页 |
| Twikoo 版本 2.0.17 | `POST /` `{event:"GET_FUNC_VERSION"}` → `{"code":0,"version":"2.0.17"}` |
| admin 事件需先 LOGIN 换 accessToken | `COMMENT_GET_FOR_ADMIN` 无 token → `{"code":1024,"message":"请先登录"}`；`LOGIN` 错密码 → `{"code":1023,"message":"密码错误"}` |
| token 传递字段为 `accessToken`（body 顶层） | npm 包 `twikoo@2.0.17` 反编译：`localStorage.getItem('twikoo-access-token')` → `JSON.stringify({accessToken:r,...t,envId:e})` |
| 审核事件与载荷 | 同上：`COMMENT_SET_FOR_ADMIN {id, set:{isSpam}}` / `{id, set:{top}}`；`COMMENT_DELETE_FOR_ADMIN {id}`；`COMMENT_GET_FOR_ADMIN {per,page,keyword,type}` |
| Twikoo CORS 回显任意 Origin | `OPTIONS` 预检回显 `Access-Control-Allow-Origin: https://astro.cchaoka.cn` |
| KV 仅 Edge Functions 可用 | 官方文档：「当前仅支持在 Edge Functions 中使用」 |
| KV 最终一致，60s | 官方文档：「遵循最终一致性（边缘节点缓存最长 60s）」 |
| Edge Runtime 不支持 PBKDF2 | 仓库 `admin/cloud-functions/api/auth/login.js` 注释实测记录 |
| admin 装配未接入 build | `grep -c "assemble-admin-dist" package.json` → `0` |
| 前台评论已过滤 `isSpam` | `src/components/widget/CommentsSidebar.svelte` → `payload.data.filter((row) => !row.isSpam)` |
| 动态 content collection 已定义但目录为空 | `src/content.config.ts` 有 `dynamicCollection`；`src/content/dynamic/` 空 |
| 相册图片靠构建期扫目录 + `urls.txt` | `src/utils/gallery-utils.ts` → `scanAlbumPhotos()` |
