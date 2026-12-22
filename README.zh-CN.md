# htmlshare

[English](README.md) | [简体中文](README.zh-CN.md)

把 AI 生成的 Markdown 或自包含 HTML 发布成精心设计的可分享网页：有清晰排版、原文忠实视图、稳定链接和轻量访问码。

![htmlshare 页面概览](examples/screenshots/overview.svg)

**官方云与 MCP。** 使用 Google 或 GitHub 登录，可通过开源 CLI 或官方云 MCP 发布。接入方式见[官方指南](https://htmlshare.si/zh/guide)。

## 30 秒开始

一行安装。脚本会自动探测 Claude Code、Codex、OpenClaw 和 Hermes，并安装到对应 agent：

```sh
curl -fsSL https://raw.githubusercontent.com/neowangx/htmlshare/main/install.sh | bash
```

确保 `~/.local/bin` 已在 `PATH` 中，然后对你的 agent 说：

```text
分享 ./note.md
```

如果你已经 clone 了本仓库，也可以从本地源码安装：

```bash
HTMLSHARE_SOURCE_DIR="$PWD" bash ./install.sh
```

检查 CLI：

```bash
htmlshare --help
```

安装后可以让 agent 帮你分享文件，也可以直接运行：

```bash
htmlshare publish ./note.md
```

运行 [`htmlshare connect`](https://htmlshare.si/zh/guide#connect-agent) 复用官方云登录。首次使用时，在浏览器用 Google 或 GitHub 登录，只批准与自己终端显示一致的设备码。远程环境可加 `--no-browser`。发布权限跟随试用或付费期限，连续续费无需重配。发布时指定 `--target cloud`。独立的云端 MCP 见 [MCP 指南](https://htmlshare.si/zh/guide#mcp)。不要向聊天发送令牌。

## 开源范围

本仓库包含跨 agent skill、CLI、本地配置、模板、风格、静态托管适配器、云/自托管协议适配器，以及协议文档。

官方托管云服务端实现不包含在这个开源产品里。选择官方 Studio/云服务时，开源 CLI 会通过文档化 API 与官方服务通信。

如果你想运行自己的兼容服务端，请看 [server/README.md](server/README.md)。发布内容的责任属于发布者，以及发布者选择的平台。

htmlshare 可以和 mdshare 共存。命令、配置、缓存和 manifest 路径都是分开的。

## 发布目标

| 目标 | 适合场景 | 需要配置 | 访问码 |
|---|---|---|---|
| 官方云 | 托管分享与 MCP | 运行 `htmlshare connect` 后用 Google 或 GitHub 授权 | 服务端门禁 |
| 私有邀请 | 受邀使用他人运营的兼容实例 | `htmlshare login <hsi_...>` | 服务端门禁 |
| Vercel | 用自己的 Vercel 账号静态托管 | Vercel CLI 登录 | 静态加密壳 |
| Cloudflare Pages | 用自己的 Cloudflare 账号静态托管 | Wrangler 登录 | 静态加密壳 |
| selfhost | 你自己的兼容服务端 | base URL + upload token | 服务端门禁 |

官方云有 7 天试用（1 GB）、Pro（$5/月，1 GB）和 Plus（$15/月，5 GB）。付费套餐由运营手动开通，在线收款暂未接通。Vercel 和 Cloudflare 的用量取决于自己的账号。

私有 `hsi_` 邀请按邀请码内的地址连接。自托管版可把 `selfhost` 配置为自己的域名、子域名或内网地址，再通过 CLI 或发布 API 发布。也可以用自己的 Vercel 或 Cloudflare Pages 账号做静态托管。

自托管服务部署后可打开 `/console`，用 `UPLOAD_TOKEN` 登录实时文档控制台；它直接读取服务端权威状态，可查看在线、已下线、已过期文档，并执行改期、改访问码、恢复或永久删除。官方云的 `/console` 使用 Google 或 GitHub 登录，每个用户只看到自己的文档；运营 `/admin` 不承担用户文档列表。

## 模板与风格

模板负责信息结构，风格负责视觉呈现。二者互相独立。

| 模板 | 槽位 |
|---|---|
| `generic` | `body` |
| `meeting` | `conclusions`, `actions`, `open_issues`, `discussion` |
| `proposal` | `summary`, `problem`, `solution`, `plan`, `risks` |
| `tutorial` | `overview`, `prerequisites`, `steps`, `faq` |
| `release` | `highlights`, `changes`, `upgrade_notes` |

| 风格 | 适合内容 |
|---|---|
| `clinical` | 商务、会议、方案；默认风格 |
| `minimal` | 长文、笔记、随笔 |
| `editorial` | 面向公开阅读的教程、公告、发布说明 |
| `darktech` | 代码较多的开发者材料 |

## 安全说明

访问码是轻量分享保护，不是强安全机制。不要发布凭据、法律证据、医疗/金融机密，或任何绝不能离开本机的内容。

增强版页面只是阅读辅助。事实、数字、姓名、日期、承诺和代码块必须保持准确；原文忠实视图始终是兜底事实来源。

直接发布 HTML 时，htmlshare 会保留你提供的 HTML。任意 HTML 的内容与安全责任由你自己承担。

## 常用命令

查看当前配置：

```bash
htmlshare config show
```

常用操作：

- `htmlshare login`
- `htmlshare publish ./note.md`
- `htmlshare list`
- `htmlshare views ./note.md`（有多少位访客打开过，仅服务端目标，私密）
- `htmlshare unpublish ./note.md --yes`
- `htmlshare config selfhost --base-url https://share.example.com --token <token>`
- `htmlshare config defaults style minimal`

## 常见问题

**增强失败怎么办？**

htmlshare 会发布原文忠实版，并报告原因。

**如果 agent 改错事实怎么办？**

这是不合格增强。原文忠实视图始终存在，并应作为权威版本。

**能更新同一个链接吗？**

可以。同一个源文件发布到同一目标时，如果适配器支持稳定 id，会更新现有 manifest 记录。

**能撤回页面吗？**

可以。运行 `htmlshare unpublish`。静态平台可能有 CDN 缓存延迟；服务端目标可以立即移除访问。

**网络中断会丢失转换结果吗？**

不会。转换产物会缓存；再次发布同一文件时会复用缓存，只重试上传。

**Vercel/Cloudflare 登录过期怎么办？**

CLI 会报 `UNAUTHORIZED` 上传错误。重新运行 `npx vercel login` 或 `npx wrangler login` 后再发布，缓存产物会被复用。

**忘了访问码怎么办？**

运行 `htmlshare list`，`code` 列会显示这台机器发布过的页面访问码。

**页面超过免费单页限制怎么办？**

本地图片、音视频和下载文件会被内联为 data URI，随页面一起上传和删除，因此可能让页面变大。可以压缩媒体，或发布到更高单页配额的目标。缺失、不可读或超过本地资源收集上限时会在上传前报错，不会发布带断链的页面。

**官方云不可用怎么办？**

切换目标：`htmlshare publish ./note.md --target vercel`，也可以用 `cloudflare` 或 `selfhost`。各目标配置互相独立，一个目标不可用不会阻塞其他目标。

**可以用自己的服务器吗？**

可以。运行兼容自托管端点，或按 [docs/04-数据模型与API契约.md](docs/04-数据模型与API契约.md) 实现 API。

配置命令：

```bash
node ./bin/htmlshare.js config selfhost --base-url https://share.example.com --token example-token
```

配置完成后，安装使用时可以写成更短的 `htmlshare config selfhost ...`。默认会优先走你的 VPS/自托管目标；之后也可以用 `htmlshare config target` 切换。
