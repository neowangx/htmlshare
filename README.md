# HTMLShare

[![CI](https://github.com/neowangx/htmlshare/actions/workflows/ci.yml/badge.svg)](https://github.com/neowangx/htmlshare/actions/workflows/ci.yml)
[English](README.md) · [简体中文](README.zh-CN.md)

**Send a report, proposal or interactive demo from your AI agent to a reader's browser.** The CLI turns Markdown into a readable page or publishes a self-contained HTML file. Keep one link across CLI revisions, choose a deadline and give readers an access code.

[HTMLShare website](https://htmlshare.si/?utm_source=github&utm_medium=referral) · [Markdown viewer](https://htmlshare.si/tools/markdown-viewer?utm_source=github&utm_medium=referral) · [Agent handoff guide](docs/agent-handoff.md) · [Self-hosting](server/README.md)

## Try a delivery without an account

A repair café has 36 requests and 32 appointments. Why can only 28 people book? A coordinator needs to decide whether to move a volunteer before Thursday.

1. Read the [source note](examples/repair-cafe/plan.md) and check the arithmetic.
2. Download [schedule.html](examples/repair-cafe/schedule.html), open it locally and switch between the two schedules. The waiting list drops from eight to four. No network or booking service is involved.
3. Follow the [local rendering instructions](examples/repair-cafe/README.md) to compare an agent's proposed summary with the original Markdown. All data are fictional.

![HTMLShare reading page with the original and enhanced views](examples/screenshots/overview.svg)

## Install the CLI

Use Node.js 20 or later, npm, Git and Bash. The [installer](install.sh) links the CLI into `~/.local/bin`. It detects Claude Code, Codex, OpenClaw and Hermes through their home directories. Review the script before running it. Back up local changes to existing `htmlshare` skills or the managed block in `~/.codex/AGENTS.md`.

```sh
git clone https://github.com/neowangx/htmlshare.git
cd htmlshare
npm ci
HTMLSHARE_SOURCE_DIR="$PWD" bash ./install.sh
export PATH="$HOME/.local/bin:$PATH"
htmlshare --help
```

If you already cloned the repository, start at `npm ci` in its root. To try the CLI without installing any skills, run this from that checkout after installing dependencies.

```bash
node ./bin/htmlshare.js --help
```

For a disposable installation with a fresh home and no agent settings, use the same checkout.

```bash
HOME="$(mktemp -d)" HTMLSHARE_SOURCE_DIR="$PWD" HTMLSHARE_INSTALL_DIR="$(mktemp -d)/htmlshare" bash ./install.sh
```

## Choose who hosts the page

| Route | Setup | Reader access when protected |
| --- | --- | --- |
| HTMLShare Cloud | [Connect the CLI](https://htmlshare.si/guide#connect-agent) or use the [hosted MCP guide](https://htmlshare.si/guide#mcp) | Server checks the code |
| Your server | [Deploy the self-hosted server](server/README.md) and configure `selfhost` | Server checks the code |
| Private invitation | Redeem the operator's `hsi_` invitation with `htmlshare login` and the invitation as its argument | The invited server checks the code |
| Vercel or Cloudflare Pages | Use your Vercel CLI or Wrangler login | Static encrypted page |

The CLI works with each route. The hosted MCP endpoint is exclusive to HTMLShare Cloud. A private invitation uses the address in that invitation. Self-hosting works with your own domain, subdomain or local address. Vercel and Cloudflare usage depends on your own provider account.

### HTMLShare Cloud

[Cloud pricing](https://htmlshare.si/pricing?utm_source=github&utm_medium=referral) includes a seven-day 1 GB trial, Pro at $5/month for 1 GB, and Plus at $15/month for 5 GB. Annual prices are $50 for Pro and $135 for Plus, in USD. Check your plan and payment history in the [console](https://htmlshare.si/console).

Run `htmlshare connect` to check a saved official login. For first use, sign in with Google or GitHub and approve only a code that matches your own terminal. Use `htmlshare connect --no-browser` on a remote machine. An existing private cloud configuration is preserved. Publishing access follows the active service term.

Once you approve the file, destination and reader access, the following command **publishes a real page** from the repository root.

```sh
htmlshare publish ./examples/repair-cafe/plan.md --enhanced ./examples/repair-cafe/plan.enhanced.json --target cloud --expires 7d
```

Look for `URL` and `CODE` in the result. Specify a deadline in scripts. A non-interactive publish without an expiry flag defaults to no deadline. A new share uses an access code under the default settings. A saved public setting, an existing public share or `--public` can leave a page open. Check the result before sending. `CODE: none` means anyone with the link can read the page while it is active.

For MCP, use a compatible client and the [cloud MCP instructions](https://htmlshare.si/integrations/mcp?utm_source=github&utm_medium=referral). Test the connection with `htmlshare_account`. Each successful `htmlshare_publish` creates a new link. Use the CLI for tracked revisions.

### Your own server

Configure the CLI with your operator's address and a private, single-line upload token file. Replace the example host and path. The second command publishes the interactive HTML.

```sh
htmlshare config selfhost --base-url https://share.example.com --token-stdin < /secure/path/upload-token
htmlshare publish ./examples/repair-cafe/schedule.html --target selfhost --expires 7d
```

Use `/console` on your own server to check live status, change the code or expiry, take a page offline or restore an eligible page. Keep the operator's `UPLOAD_TOKEN` private. Only give readers the page link and its access code.

## Ask an agent to review the work

> Check the numbers in examples/repair-cafe/plan.md against the summary and schedule. Show me which appointment slots would move and identify the decision that still needs human approval. Stop before uploading anything.

The [handoff guide](docs/agent-handoff.md) includes an approval prompt, exact MCP arguments and a reader-side verification checklist. For other documents, see the [four rendered examples](examples/README.md) or [website templates](https://htmlshare.si/templates?utm_source=github&utm_medium=referral).

## Revise or withdraw a share

Use a private terminal. `htmlshare list` can reveal local access codes and URLs. The host's console shows the current status if a collaborator or another device changed it.

| Task | Command for an installed CLI |
| --- | --- |
| View local publication records | `htmlshare list` |
| Check distinct visits on a tracked server share | `htmlshare views ./note.md --target cloud` |
| Update the same file and request a fresh week | `htmlshare publish ./note.md --target cloud --expires 7d` |
| Change the server deadline | `htmlshare expire ./note.md 24h --target cloud` |
| Withdraw after confirmation | `htmlshare unpublish ./note.md --target cloud` |
| Set a default reading style | `htmlshare config defaults style minimal` |

Replace `cloud` with `selfhost` for your own server. To update an existing link, keep the same absolute file path, configured server, target and local manifest. Renaming the source or using another profile can create a new link. Static hosts have a client-side expiry check that can be bypassed. Review `htmlshare sweep` carefully, as it offers to remove expired shares across targets. CDN caches and copies a reader has saved can persist.

## Templates and styles

For the CLI's optional enhanced Markdown view, templates organize the content. Choose a visual style independently.

| Template | Slots |
| --- | --- |
| `generic` | `body` |
| `meeting` | `conclusions`, `actions`, `open_issues`, `discussion` |
| `proposal` | `summary`, `problem`, `solution`, `plan`, `risks` |
| `tutorial` | `overview`, `prerequisites`, `steps`, `faq` |
| `release` | `highlights`, `changes`, `upgrade_notes` |

| Style | Typical use |
| --- | --- |
| `clinical` | Meetings and proposals (default) |
| `minimal` | Long notes and essays |
| `editorial` | Tutorials and announcements |
| `darktech` | Code-heavy developer material |

## Before sharing

- Access codes are lightweight sharing protection, not strong secrecy. Keep credentials, private records and sensitive files off the service. Send the code separately. Test the link in a fresh private browser window.
- For enhanced Markdown, the faithful original view is always the source of truth. Invalid enhancements fall back to it. Check names, figures, dates and code blocks yourself. The renderer cannot judge the accuracy of a valid summary.
- Review HTML scripts and external references. The CLI can embed supported local images, audio, video and downloads. Check that these files are intended for the same audience. Compress large assets. A missing or over-limit local dependency can stop the upload.
- Keep secrets out of prompts, terminal logs and source control. Use `--token-stdin` to avoid putting the upload token in shell history or process arguments. Avoid shell tracing. The CLI writes a private 0600 config on save.

## Troubleshooting

**Upload interrupted?** The CLI retries transient failures. Check the host before retrying an ambiguous create. Conversions can be reused from the cache. A `CACHE: hit CONVERT` message indicates reuse. If a static provider returns `UNAUTHORIZED`, refresh your own login with `npx vercel login` or `npx wrangler login`.

**Forgot an access code?** Look in the private output of `htmlshare list` for a code saved on this machine. Check the matching console for changes. Reset the code if it is unavailable and tell only the intended recipients.

**Need a different destination?** Configure the approved provider first and specify `--target selfhost`, `--target vercel` or `--target cloudflare`. Changing the target uploads a separate copy. Check the audience before switching.

**Operating a server behind HTTPS?** Set `PUBLIC_BASE` to the external scheme, host and port readers use. The deploy script uses `HTMLSHARE_PUBLIC_BASE`. See [server setup](server/README.md) and the [API contract](docs/04-数据模型与API契约.md).

## What is open source

This repository contains the CLI, cross-agent skills, local configuration, templates, styles, hosting adapters, a self-hosted server and the protocol documentation. The official hosted cloud server implementation is not part of the open-source product. HTMLShare and mdshare keep separate commands, configuration, caches and manifests.

## 中文简介

HTMLShare 可以把 Agent 生成的 Markdown 方案或单文件 HTML 演示发给客户。先用[虚构的维修活动排班](examples/repair-cafe/README.md)在本地试一遍。官方云和自托管均支持 CLI，MCP 由官方云提供。参见[中文操作说明](README.zh-CN.md)。
