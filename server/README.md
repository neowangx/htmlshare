# htmlshare Self-Hosted Server

This directory contains a small compatible server for users who want to publish to their own endpoint instead of official cloud, Vercel, or Cloudflare.

It implements the core HTTP API documented in [../docs/04-数据模型与API契约.md](../docs/04-数据模型与API契约.md): create/update/delete pages, metadata lookup, access-code gate, unlock cookies, rate limiting, and version retention.

## Bring your own address

Choose the domain, subdomain, or local network address for your deployment. The self-hosted server does not maintain a domain or suffix allowlist. Set its optional `PUBLIC_BASE` to the address readers will use, including the scheme and port where applicable. Set the CLI’s `selfhost.baseUrl` to your own endpoint via `htmlshare config selfhost --base-url`.

## Document Console

Open `https://<your-host>/console` and sign in with the deployment's `UPLOAD_TOKEN`. The browser keeps a signed session; the token itself is not stored in a browser cookie.

The console reads the server data directory directly and shows the authoritative live state, not the CLI's local manifest. It provides:

- `在线`: open/copy link, change or clear expiry, change or remove the access code, take offline;
- `已下线` / `已过期`: restore during the seven-day grace period or permanently delete;
- publish/update/expiry timestamps and private unique-view counts.

Published HTML is served under a CSP sandbox without `allow-same-origin`, while console forms use short-lived CSRF tokens. Keep `/console` behind HTTPS in production and do not reuse `UPLOAD_TOKEN` as a page access code.

## Local Smoke Test

Start the server with a token and data directory:

```bash
PORT=8090 UPLOAD_TOKEN=change-me SESSION_SECRET="$(openssl rand -hex 32)" DATA_DIR=./data node server/server.js
```

Then configure the CLI from another shell:

```bash
htmlshare config selfhost --base-url http://127.0.0.1:8090 --token change-me
```

## Docker

Build the image:

```bash
docker build -f server/Dockerfile -t htmlshare-server:local .
```

Run with a persistent data directory. `UPLOAD_TOKEN` (CLI auth) and `SESSION_SECRET` (signs
the access-code session cookie) are both required — the server refuses to start without them:

```bash
docker run --rm -p 8090:8090 -v "$PWD/data:/data" \
  -e UPLOAD_TOKEN=change-me -e SESSION_SECRET="$(openssl rand -hex 32)" \
  htmlshare-server:local
```

Behind an HTTPS reverse proxy, also set `-e TRUST_PROXY=1` (so unlock rate-limiting uses the
real client IP from `X-Forwarded-For`) and `-e COOKIE_SECURE=1`.

`server/deploy.sh <user@host> <port> <token>` builds the image, copies it over SSH, and runs
it with a persistent named volume; it generates a `SESSION_SECRET` automatically (set
`HTMLSHARE_SESSION_SECRET` to keep it stable across redeploys).
