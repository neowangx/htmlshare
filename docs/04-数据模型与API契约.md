# 04 数据模型与 API 契约

> **本文件是所有端解耦的唯一契约。** 实现中发现契约有误：先改本文件 + docs/00 变更记录留痕，再改代码（AGENTS.md 契约纪律）。
> 必读前置：docs/00（D3/D4/D8/D9/D13）

## 1. 通用约定

- 编码 UTF-8；时间一律 ISO 8601 UTC 字符串。
- 分享 id：6 位 `[a-z0-9]`，服务端/CLI 生成时排除易混字符 `l,o,0,1`。
- 访问码：服务端目标默认 4 位数字；静态目标默认 8 位 Crockford Base32，展示格式 `XXXX-XXXX`（连字符仅展示，校验前剥离，D4）。
- 错误响应统一：`{ "error": "<错误码>", "message": "<人话>" }`。

**错误码总表**（各端共用，不得私加同义码）：

| HTTP | error | 含义 |
|------|-------|------|
| 400 | INVALID_INPUT | 请求体/参数不合法 |
| 401 | UNAUTHORIZED | token 缺失或无效 |
| 402 | PLAN_REQUIRED | 需付费计划（仅 cloud） |
| 403 | QUOTA_EXCEEDED | 超配额（仅 cloud） |
| 404 | NOT_FOUND | id 不存在或已撤回 |
| 409 | ID_CONFLICT | 显式指定的 id 已被占用 |
| 413 | TOO_LARGE | 超单页体积上限 |
| 410 | EXPIRED | 分享已过期（页面到期），或设备码已过期（cloud 登录流程） |
| 428 | AUTH_PENDING | 设备码尚未激活（仅 cloud 登录流程） |
| 429 | RATE_LIMITED | 解锁尝试/请求过频 |
| 500 | INTERNAL | 服务端错误 |

## 2. CLI 本地数据

### 2.1 config.json（`~/.config/htmlshare/config.json`，全部可选）

```json
{
  "defaultTarget": "vercel",            // selfhost|cloud|vercel|cloudflare
  "defaults": { "template": "auto", "style": "auto", "code": "auto" },
                                        // code: auto|none|<固定码>
  "selfhost": { "baseUrl": "https://x.example.com", "uploadToken": "..." },
  "cloud":    { "baseUrl": "https://cloud.example.com", "token": "..." },
  "vercel":   { "project": "htmlshare-pages" },
  "cloudflare": { "project": "htmlshare-pages" },
  "footerBadge": true
}
```

`selfhost.baseUrl` 使用部署者自己的地址，支持自有域名、子域名、内网主机或本机地址。官方默认地址只用于未指定地址的 `htmlshare login` 云托管登录；显式参数和已保存的云地址优先。

### 2.2 manifest.json（`~/.config/htmlshare/manifest.json`）

```json
{ "entries": [ {
    "source": "/abs/path/会议纪要.md",
    "target": "vercel",
    "id": "k3f9m2",
    "url": "https://htmlshare-pages-x.vercel.app/s/k3f9m2/",
    "code": "7XK4Q2NM",                 // --public 时为 null
    "title": "产品评审会纪要",
    "template": "meeting", "style": "clinical",
    "expiresAt": "2026-08-01T00:00:00.000Z", // 无过期为 null
    "createdAt": "...", "updatedAt": "..."
} ] }
```
键规则：`source+target` 唯一；同源文件重发 → 复用 entry（D8）。`expiresAt` 由 `--expires`/发布时确认设置，`htmlshare sweep` 据此清理已过期分享。

### 2.3 静态站点镜像（`~/.local/share/htmlshare/sites/<target>/<project>/`）

```
s/<id>/index.html      # 每份分享一个目录（明文或加密壳）
index.html             # project 根：空白页（禁止列目录）
```

## 3. CLI 命令契约

```
htmlshare publish <file> [--target T] [--template X] [--style Y]
                         [--code C | --public] [--title S] [--force]
                         [--enhanced <enhanced.json>]   # 宿主 agent 产出（D6）
htmlshare list [--json]
htmlshare unpublish <file|id> [--yes]
htmlshare config [target|selfhost|show]
```
- 成功时 stdout 最后两行固定为 `URL: <url>` 与 `CODE: <code|none>`（供 agent 可靠提取）。
- 退出码：0 成功；2 输入错误；3 无可用目标；4 上传失败（产物已暂存）；5 撤回未确认。

## 4. 增强片段契约（agent → CLI，A2UI 静态子集，D6）

增强内容采用 **A2UI v0.9 协议的静态子集**（见 docs/11）：模型输出一棵组件树（扁平列表 + ID 引用建树），CLI 在发布时解析数据绑定、丢弃交互，渲染成单文件静态 HTML。完整组件与主题枚举见 §8。

```json
{
  "protocol": "a2ui/0.9-static",
  "theme": "clinical",                 // 见 §8 主题枚举；也可省略，由 --style 决定
  "title": "产品评审会纪要",
  "root": "c0",
  "dataModel": { "rate": "92%" },      // 可选：Dynamic 属性 { "$path": "/rate" } 的取值来源
  "components": [
    { "id": "c0", "component": "Column", "children": ["hero", "stat"] },
    { "id": "hero", "component": "Hero", "kicker": "产品评审", "headline": "Q3 评审结论" },
    { "id": "stat", "component": "StatGrid", "items": [ { "value": { "$path": "/rate" }, "label": "完成率" } ] }
  ]
}
```

- **不变量**：模型只给类型化组件 + 结构化属性；HTML 全部由渲染器产出。唯一自由文本入口是 `RichText`/`Callout` 的 html 字段，强制走 sanitize 白名单。
- **降级（D6）**：JSON 非法 / `root` 缺失 / `components` 为空 → 回退忠实版；未知组件 / 悬空 ID 引用 → 跳过并告警；`Chart` 数据不可用 → 降级为表格；远程音视频/Lottie → 降级为链接，本地音视频由 D20 收集器嵌入后使用原生播放器。增强结构错误不阻断发布；已识别的本地资源缺失属于输入错误，必须阻断上传。

## 5. 适配器接口（src/adapters/*，D3）

```js
// 每个适配器导出（伪代码签名，实现语言 JS）
export const name = 'vercel';
export async function detect()  // → { available: bool, reason?: string }（不抛异常）
export async function publish({ html, id, meta })
        // html: 最终单文件字符串（本地资源已转 data URI；静态目标已含加密壳）
        // id: manifest 复用的 id 或 null（由适配器生成并返回）
        // meta: { title, encrypted: bool, code: string|null }
        // → { id, url }   失败抛 AdapterError(code, message)，code 用 §1 错误码
export async function unpublish({ id })   // → void，幂等
```
服务端类适配器把 `code` 传给服务端存储；静态类适配器忽略 `meta.code`（码已封装进加密壳）。
适配器不接收独立附件：页面与其本地资源只有一个 HTML 发布/删除单元，保证更新、撤回和过期清理不会遗留孤儿文件。

## 6. 服务端 HTTP API（selfhost 与 cloud 同构，D9）

### 6.1 核心（两端一致）

**POST /api/pages** — 新建。`Authorization: Bearer <token>`
```json
{ "html": "<!doctype html>...", "id": null, "code": "4821",
  "title": "...", "expiresAt": "2026-08-01T00:00:00.000Z",  // 可选，无过期为 null
  "meta": { "template": "meeting", "style": "clinical" } }
```
→ 201 `{ "id": "k3f9m2", "url": "https://.../s/k3f9m2/", "version": 1 }`
错误：401 / 409（显式 id 冲突）/ 413 / 403(仅 cloud)；`expiresAt` 非法 → 400

**PUT /api/pages/{id}** — 更新内容（码不变；含 `"code"` 字段则同时改码；含 `"expiresAt"` 字段则同时改期，缺省保留）→ 200 `{ "version": 2 }`

**PATCH /api/pages/{id}/meta** （Bearer）— 只改元数据不发新版本。请求至少包含一个字段：`{ "expiresAt": "..."|null, "code": "4821"|null }`；`expiresAt` 缺省时保留原值，`code:null` 取消访问码。→ 200 `{ "id", "expiresAt", "hasCode" }`；用于 `htmlshare expire` 与控制台访问码管理。

**DELETE /api/pages/{id}** — 下线/撤回（软删，7 天后清除）→ 204

**GET /api/pages?status=active|offline|expired|all&limit=50&offset=0** （Bearer）— 权威页面列表，默认 `active`。→ 200 `{ "pages": [...], "total", "limit", "offset" }`；列表项为 `{ "id","title","version","createdAt","updatedAt","deletedAt","expiresAt","purgeAt","status","hasCode","uniqueViews","url" }`。`offline` 是人工下线，`expired` 是到期软删；已物理删除的页面不返回。cloud 用户只返回自己的页面，管理员令牌可返回其有权管理的全部页面。

**POST /api/pages/{id}/restore** （Bearer）— 在 7 天宽限期内恢复软删页面。可选 `{ "expiresAt": "..."|null }`；已过期且未显式给出未来时间时自动清除旧到期时间。→ 200 列表项；未软删或已物理删除 → 404。

**DELETE /api/pages/{id}/purge** （Bearer）— 永久删除页面目录、版本和索引记录，不可恢复。→ 204；不存在 → 404。

**GET /api/pages/{id}/meta** （Bearer）→ 200 `{ "id","title","version","createdAt","updatedAt","expiresAt": null,"hasCode": true }`；已过期 → 410 EXPIRED（并软删入 7 天宽限）

**GET /s/{id}/** — 无码页面直接返回 HTML；有码返回门禁页（含 CSRF 无关的纯表单）。已过期 → 410「链接已过期」页（首次访问即软删，宽限期从到期时刻起算）。
**POST /s/{id}/unlock** — `{ "code": "4821" }`
→ 200 返回内容 HTML + `Set-Cookie: hs_<id>=<会话签名>; Path=/s/<id>; HttpOnly; SameSite=Strict; Max-Age=86400`
→ 403 `{"error":"INVALID_INPUT","message":"访问码不正确"}`；429 限速（默认 5 次/分/IP）。

### 6.2 cloud 独有（选装，selfhost 返回 404 即可）

**POST /api/auth/device** → 201 `{ "deviceCode":"...", "userCode":"HXK-29P", "verificationUrl":"https://<BASE_URL>/activate", "expiresIn":600, "interval":5 }`
**POST /api/auth/token** `{ "deviceCode":"..." }` → 200 `{ "token":"..." }` | 428 `{"error":"AUTH_PENDING"}` | 410 过期
（激活页流程：用户浏览器打开 verificationUrl → 输 userCode + 邮箱 → 邮件验证码 → 绑定并放行 token。）
**GET /api/me** （Bearer）→ `{ "email","plan":"free|pro|plus","usage":{"pages":12,"limitPages":20} }`
cloud 复用 §6.1 的页面列表/恢复/永久删除接口，并强制按登录用户 `owner_id` 隔离；用户无权获知其他用户页面是否存在。

`/console` 的变更表单必须校验短期 CSRF 令牌。由于分享页允许保留自身脚本且与控制台可能同域，实际内容响应还必须带不含 `allow-same-origin` 的 CSP `sandbox`，使发布页处于不透明源；控制台响应使用 `Cache-Control: no-store`。

## 7. 服务端数据模型

### 7.1 selfhost（文件系统，D13）

```
data/<id>/meta.json   { id, title, codeHash(scrypt), createdAt, updatedAt,
                        deletedAt|null, deleteReason|null, expiresAt|null,
                        uniqueViews, versions: [{n, at, bytes}] }
data/<id>/v<n>.html
```

### 7.2 cloud（SQLite + 文件系统）

```sql
users  (id PK, email UNIQUE, plan TEXT DEFAULT 'free', token_hash,
        created_at, last_active_at)
pages  (id TEXT PK, owner_id → users, title, code_hash, bytes,
        version INT, created_at, updated_at, deleted_at NULL)
versions (page_id, n, bytes, created_at, PRIMARY KEY(page_id, n))  -- 内容仍在文件系统
usage_events (id PK, owner_id, kind TEXT/*publish|view*/, page_id, at)
```
索引：`pages(owner_id)`、`usage_events(owner_id, at)`。

## 8. A2UI 组件 / 主题枚举（跨文档统一，禁止别名）

- **主题** `clinical|minimal|editorial|darktech`（另有 auto，表示交给 CLI 或 A2UI theme 决定）
- **组件** `Text|RichText|Column|Row|Grid|Card|Divider|List|Table|Image|Hero|StatGrid|Callout|Quote|Timeline|Tabs|Chart|Button`
- **容器**（用 `children: [id...]` 引用子组件）：`Column`（纵排）、`Row`（横排）、`Grid`（自适应网格）、`Card`（面板）、`Tabs`（CSS-only 标签页，`tabs:[{label,children}]`）。
- **内容**：`Text{text,variant:h1|h2|h3|body|caption}`、`RichText{html}`、`List{items[],ordered?}`、`Table{headers[],rows[][]}`、`Divider`、`Image{src,alt}`（https/data 或相对源文件的本地路径；本地源按 D20 嵌入）。
- **强调块**：`Hero{kicker?,headline,meta?}`、`StatGrid{items:[{value,label}]}`、`Callout{tone:info|warning|success|danger,html}`、`Quote{text,cite?}`、`Timeline{items:[{title,detail?,time?}]}`。
- **数据可视化**：`Chart{kind:line|bar|pie,series:[{label,value}]}` → 发布时内联 SVG。
- **媒体/降级**：`Button{text,href?}`（无 URL 则降级为静态标签）；`Audio/AudioPlayer/Video/VideoPlayer{src,title?}` 的本地源嵌入并渲染原生播放器，远程源和 `Lottie` 降级为链接。
- 公共区：`title`、双模式（增强/原文）开关、页脚由包壳层统一提供。

## 9. 静态加密包格式（encrypt.js ↔ 壳内解密 JS）

单文件 HTML 内嵌：
```html
<script type="application/json" id="hs-vault">
{ "v": 1, "kdf": "PBKDF2-SHA256", "iter": 600000,
  "salt": "<b64 16B>", "iv": "<b64 12B>", "ct": "<b64 密文>" }
</script>
```
- 明文 = 完整内容页 HTML（gzip 后加密：`ct = AES-256-GCM(gzip(html))`，壳内用 DecompressionStream 解压）。
- key = PBKDF2(码去连字符转大写, salt, iter)。GCM 认证失败 = 码错。
- 参数只可上调不可下调（D4）；`v` 字段为兼容演进预留。

## 10. 发布产物页面内约定

- 双模式开关：`#hs-toggle` 元素，两版内容分别在 `#hs-enhanced` 与 `#hs-faithful`，切换仅改 `hidden` 属性；无增强版时不渲染开关。
- 长内容目录（D19）：增强正文放在 `.hs-enhanced-content`；公共包壳层提供视口固定的 `#hs-toc-trigger` 与可收起的 `#hs-toc`。浏览器测得增强正文 `scrollHeight > 2 * innerHeight` 且正文内至少有 2 个非 Hero 的 `h2/h3/h4` 时，补齐唯一锚点并显示入口；否则入口与目录保持 `hidden`。桌面目录为侧边浮层抽屉，窄屏为底部面板；目录链接使用页内 fragment，当前章节链接带 `aria-current="location"`，入口显示 `当前序号/总数`。支持入口、关闭按钮、遮罩、Escape 与目录项收起；切回忠实版时自动关闭并隐藏。
- 页脚固定 `.hs-footer`（footerBadge=false 时整块不输出）；`<meta name="robots" content="noindex">` 恒在。


## 2026-11-16 商业化预览增补（未上线）
- 云端新增 GET `/`、`/pricing`、`/self-host`、`/upgrade` 公共介绍页与 GET `/api/plans` 套餐目录。价格标记为建议草案，checkoutEnabled 固定 false，不收款、不授予权益。
- POST `/api/billing/checkout` 返回 503 / BILLING_UNAVAILABLE；不得按前端传入 plan 更改权益。
- `/api/me` 用户响应新增 limits、storageBytes、upgradeUrl，原字段保留。
- QUOTA_EXCEEDED 响应新增 upgradeUrl，HTTP 状态与原 error/message 不变。
- 更新存储配额按“已有留存版本 + 新版本 - 本次实际淘汰版本”计算，不将被保留的当前版本减掉。单进程同步存储，禁止多进程共享 dataDir。

### 本地安全加固补充
- Admin 所有已认证 POST 操作（含退出）要求会话绑定的 CSRF 值，可由表单 `csrf` 或 `X-CSRF-Token` 提供；缺失或伪造返回 403。登录与变更拒绝跨站 Origin / Sec-Fetch-Site。
- `config selfhost --token-stdin` 从管道/重定向读取单行令牌，最多 8192 字节，不能与 --token 同用；原 --token 保留兼容。配置每次原子保存创建 0600 文件，安全替换原有配置但不在只读加载时改变权限。
- `server/deploy.sh user@host port --token-stdin` 支持安全输入；原位置参数仍接受但告警。远程脚本通过 SSH 标准输入传递；容器通过临时 0600 env-file 接收令牌，脚本结束清理。


### 2026-11-16 当前商业套餐与官网契约（覆盖同日早期价格草案）
- 公共页：/、/pricing、/guide、/self-host、/privacy、/upgrade。官网为静态介绍，不接收账号/用户上传。
- GET /api/plans：currency=USD；priceStatus=confirmed；availability=not_open；checkoutEnabled=false；plans 为 free（7天/0/1GB）、pro（5美元/月/1GB）、plus（15美元/月/5GB）。各 plan 的 limits 来自实际商业限制函数；价格确认与服务开放分开。
- 商业账号 trial_started_at 非空：free/pro 默认 10,000 个未删除页面、1,000,000,000 字节；plus 默认 50,000 页面、5,000,000,000 字节。FREE_PAGES/PRO_PAGES/PLUS_PAGES 可设置更低运行上限，目录必须同步反映。maxPageBytes 维持原安全规则，完整 JSON 另有请求上限。
- getPlanLimits 保留旧 free/pro 默认 20/500 页和旧空间；getUserLimits 根据商业标记选择，旧账号不自动迁移。Plus 仅支持新商业账号，必须有未来带时区 paidUntil；setUserPlan 可录入 pro/plus 但不验证支付。不可缩短现有 paidUntil。
- 试用七天、到期停分享/发布而保留管理与导出、已删除内容的独立生命周期保持原规则。所有留存版本计费。1 GB=10亿字节，100 KB=100,000字节；估算页数为 min(页数上限,floor(空间/(每页大小×留存版本数)))。
- OAuth 未接入，任何 /api/auth/* 外部提供商回调不创建会话，官网不展示第三方登录按钮。后续须有 state/PKCE、固定回调、OIDC验证、登录CSRF和显式绑定测试后才可启用。

### 官方云端 MCP（Agent）

官方托管版在主域提供远程 MCP，校验独立账号级发布令牌，新分享链接也使用主域。运营后台可以使用主域的独立子域名。自托管发布契约仍为现有 CLI 与 REST 端点。新手动付费权益必须写明有效期并记录变更，付款核验由运营完成。用户可在控制台申请 Pro 或 Plus、查看账号状态并管理自己的分享。

### 官方云端访问码生成

云端允许账号设置之后生成的访问码长度（4–64）及数字、英文字母、符号三类字符，至少选择一类。每个生成码包含每个已选类别。云端 `POST /api/pages` 可带 `generateAccessCode: true`，服务端采用账号策略并在创建响应中附带一次明文 `accessCode`。客户端仍可携带旧服务可识别的备用 `code`。显式指定访问码、公开发布、更新既有分享时沿用各自的原行为。生成设置只在官方云控制台保存。已有分享继续使用存储的访问码哈希。

### 官方云 CLI 接入
`htmlshare connect [--no-browser]` 用已保存的官方凭据调用 `GET /api/me`，仅在无凭据或 401 时走设备授权。`service.validUntil` 是可选的连续服务截止时间（UTC），`service.active` 表示当前发布权限。CLI 保留到期后的读取与导出。设备授权只将短时 userCode 放在官方授权页的 URL 片段中，用户须核对后明确批准。轮询用的 deviceCode 和登录令牌均不进入链接。私有邀请、自托管和旧 login 流程保持原样。
