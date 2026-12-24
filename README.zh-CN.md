# HTMLShare

[English](README.md) · [简体中文](README.zh-CN.md)

**把 Agent 写好的方案、报告和交互演示发给客户。** CLI 可以将 Markdown 排成阅读页，也可以直接发布单文件 HTML。客户用浏览器打开即可查看。修改方案后，CLI 能沿用原来的链接，还能设置访问码和截止时间。

[官网](https://htmlshare.si/zh?utm_source=github&utm_medium=referral) · [Markdown 预览](https://htmlshare.si/zh/tools/markdown-viewer?utm_source=github&utm_medium=referral) · [Agent 交付指南](docs/agent-handoff.md) · [自托管部署](server/README.md)

## 先试一个无需注册的例子

一场社区维修活动收到 36 个预约，志愿者有 32 个时段，却只能接待 28 人。周四中午前，负责人要决定是否把四个小家电维修时段调给自行车组。

1. 阅读[原始方案](examples/repair-cafe/plan.md)，核对每组名额和报名人数。
2. 下载 [schedule.html](examples/repair-cafe/schedule.html)，直接在浏览器打开。切换两种排班，查看为什么等候人数会从 8 人降到 4 人。整个演示可离线操作。
3. 参照[本地渲染步骤](examples/repair-cafe/README.md)生成带有摘要和原文切换的阅读页，检查 Agent 有没有遗漏调班条件。全部数据均为虚构。

![HTMLShare 阅读页与原文切换示意](examples/screenshots/overview.svg)

## 安装 CLI

需要 Node.js 20 或以上版本、npm、Git 和 Bash。[安装脚本](install.sh)会把命令链接到 `~/.local/bin`，并根据用户目录识别 Claude Code、Codex、OpenClaw 和 Hermes。运行前先检查脚本。若改过同名技能目录或 `~/.codex/AGENTS.md` 中由 HTMLShare 管理的部分，请先备份。

```sh
git clone https://github.com/neowangx/htmlshare.git
cd htmlshare
npm ci
HTMLSHARE_SOURCE_DIR="$PWD" bash ./install.sh
export PATH="$HOME/.local/bin:$PATH"
htmlshare --help
```

已有仓库时请在仓库根目录从 `npm ci` 开始。只想试 CLI 的话，装完依赖后可直接运行 `node ./bin/htmlshare.js --help`，无需安装 Agent 技能。

## 选择发布到哪里

| 发布目标 | 准备工作 | 启用访问码后的保护方式 |
| --- | --- | --- |
| 官方云 | [连接 CLI](https://htmlshare.si/zh/guide#connect-agent) 或接入[云端 MCP](https://htmlshare.si/zh/guide#mcp) | 服务端检查访问码 |
| 自托管 | [部署服务](server/README.md)，配置 `selfhost` | 服务端检查访问码 |
| 私有邀请 | 在本人终端使用 `htmlshare login`，参数为可信运营方提供的 `hsi_` 邀请 | 邀请方的服务端检查访问码 |
| Vercel 或 Cloudflare Pages | 登录自己的 Vercel CLI 或 Wrangler | 静态加密页面 |

上述方式都支持 CLI。**仅官方云提供托管 MCP。** 私有邀请沿用邀请内的地址。自托管可选自己的域名、子域名或内网地址。静态托管的额度由你自己的服务商账号决定。

### 官方云

[套餐和定价](https://htmlshare.si/zh/pricing?utm_source=github&utm_medium=referral)均按美元计价。7 天试用含 1 GB 空间。Pro 每月 5 美元或每年 50 美元，含 1 GB 空间。Plus 每月 15 美元或每年 135 美元，含 5 GB 空间。当前权益和付款记录可在[控制台](https://htmlshare.si/console)查看。

运行 `htmlshare connect` 复用官方云登录。首次使用时，在浏览器用 Google 或 GitHub 登录。只确认自己发起、且终端和浏览器显示一致的配对码。远程环境可用 `htmlshare connect --no-browser`。命令会保留已有私有云配置。发布权限随有效的试用或付费期限延续。

确认内容、目标和保护方式后，再从仓库根目录执行下面的命令。**这一步会真实发布。**

```sh
htmlshare publish ./examples/repair-cafe/plan.md --enhanced ./examples/repair-cafe/plan.enhanced.json --target cloud --expires 7d
```

结果中有 `URL` 和 `CODE`。脚本调用时请显式指定期限，非交互环境下省略期限默认不会到期。全新默认配置下首次发布会生成访问码。之前设置了默认公开、原分享已公开、这次指定了 `--public` 等情况都可能不设码。`CODE: none` 表示在链接有效期间，拿到地址即可查看。

使用 MCP 时，参照[集成指南](https://htmlshare.si/integrations/mcp?utm_source=github&utm_medium=referral)，在兼容客户端里单独配置云端凭据。先调用只读的 `htmlshare_account` 确认连接。每次成功调用 `htmlshare_publish` 都会新建链接。需要在同一链接上多次修订时，请使用 CLI。

### 自托管

替换示例地址和路径。访问凭据放在仅本人可读的单行文件中，第二条命令会将交互演示发布到自己的服务。

```sh
htmlshare config selfhost --base-url https://share.example.com --token-stdin < /secure/path/upload-token
htmlshare publish ./examples/repair-cafe/schedule.html --target selfhost --expires 7d
```

在自己的服务上打开 `/console`，可查看在线、已下线、已过期的文档，修改期限或访问码，撤回、恢复符合条件的页面。`UPLOAD_TOKEN` 仅供管理和上传使用。收件人只需要页面链接和访问码。

## 给 Agent 一句核对要求

> 请对照 examples/repair-cafe/plan.md、摘要和排班演示，重新计算各组预约人数，指出四个名额从哪里来、需要谁先确认。检查完先停下，暂时不要上传。

[Agent 交付指南](docs/agent-handoff.md)包含发布确认话术、MCP 参数示例和收件人视角的验收步骤。还可查看[四种排版示例](examples/README.md)和[在线模板](https://htmlshare.si/templates?utm_source=github&utm_medium=referral)。

## 更新、查看和撤回

请在自己的终端操作。`htmlshare list` 会输出本机记录中的访问码和链接。其他设备或控制台更改过的内容，以对应服务器的实际状态为准。

| 操作 | 示例命令 |
| --- | --- |
| 查看本机记录 | `htmlshare list` |
| 查看服务端统计的独立访客数 | `htmlshare views ./note.md --target cloud` |
| 更新原文件，从此次发布起再保留 7 天 | `htmlshare publish ./note.md --target cloud --expires 7d` |
| 将服务端期限改为 24 小时 | `htmlshare expire ./note.md 24h --target cloud` |
| 确认后撤回 | `htmlshare unpublish ./note.md --target cloud` |
| 设置默认阅读风格 | `htmlshare config defaults style minimal` |

自托管把 `cloud` 换成 `selfhost`。沿用链接时，请保留相同的源文件绝对路径、服务器、发布目标和本机发布记录。文件改名或换设备可能生成新链接。

静态页面的到期检查在浏览器中执行，可以被绕过。`htmlshare sweep` 会提示清理本机记录中各目标已过期的分享，执行前请谨慎核对。撤回后，CDN 仍可能有缓存，收件人已保存的副本也不会被删除。

## 模板和风格

使用 CLI 生成 Markdown 增强版时，模板决定信息结构，视觉风格可单独选择。

| 模板 | 槽位 |
| --- | --- |
| `generic` | `body` |
| `meeting` | `conclusions`, `actions`, `open_issues`, `discussion` |
| `proposal` | `summary`, `problem`, `solution`, `plan`, `risks` |
| `tutorial` | `overview`, `prerequisites`, `steps`, `faq` |
| `release` | `highlights`, `changes`, `upgrade_notes` |

| 风格 | 适合内容 |
| --- | --- |
| `clinical` | 商务、会议和方案，默认风格 |
| `minimal` | 长文、笔记和随笔 |
| `editorial` | 教程、公告和发布说明 |
| `darktech` | 代码较多的开发者材料 |

## 交付前检查

- 访问码只提供轻量保护。避免发布凭据、私人记录和敏感资料。建议把访问码与链接分开发送，先在新的无痕窗口验证。
- Markdown 增强版只辅助阅读，以原文为准。增强结构校验失败会回退到原文版。姓名、数字、日期、承诺和代码块仍需人工核对。
- 检查 HTML 脚本和外部资源。CLI 会尝试嵌入支持的本地图片、音视频和下载文件。请确认它们也能分享给同一批收件人。资源丢失、不可读或超限都可能中断上传，遇到大小限制时先压缩媒体。
- 邀请、令牌和访问码请勿发给 Agent 或写入仓库。`--token-stdin` 可避免将令牌直接放到命令行参数中。读取凭据时请关闭 shell 跟踪，保存后的本机配置文件权限为 0600。

## 常见问题

**网络中断后如何处理？** CLI 会重试临时性上传故障。结果不明确时，先查服务端，避免重复创建。`CACHE: hit CONVERT` 表示复用了转换缓存。如果静态平台报 `UNAUTHORIZED`，在本人终端重新运行 `npx vercel login` 或 `npx wrangler login`。

**忘了访问码怎么办？** 先查本机 `htmlshare list`，再核对相应控制台。如果没有可查看的旧码，可在支持的控制台重置，并只通知原定收件人。

**怎样切换发布目标？** 先配置经确认的服务，再显式指定 `--target selfhost`、`--target vercel` 或 `--target cloudflare`。切换目标会另外上传一份，请重新核对分享范围。

**自托管使用 HTTPS 反代时怎么设置？** 将 `PUBLIC_BASE` 设为读者可访问的外部地址，含协议和必要端口。部署脚本对应变量为 `HTMLSHARE_PUBLIC_BASE`。参见[部署说明](server/README.md)和 [API 契约](docs/04-数据模型与API契约.md)。

## 开源范围

本仓库提供跨 Agent 技能、CLI、本地配置、模板、风格、托管适配器、自托管服务端和协议文档。官方托管云服务端实现独立维护。HTMLShare 与 mdshare 可以共存，各有独立的命令、配置、缓存和发布记录。
