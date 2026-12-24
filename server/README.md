# HTMLShare self-hosted server

This server accepts publications from the HTMLShare CLI or the [HTTP API](../docs/04-数据模型与API契约.md). It supports page creation, revisions, withdrawal, metadata lookup, access codes, signed unlock cookies, rate limiting and version retention. It runs independently of the hosted service. MCP is a cloud-only integration.

## Bring your own address

Choose a domain, subdomain or local network address. There is no domain or suffix allowlist. Set `PUBLIC_BASE` to the URL readers will use, including scheme and port if necessary. Point the CLI's `selfhost` target at the server you control.

## Try one share on your computer

Run the following from the repository root with Node.js 20 or later and the dependencies installed using `npm ci`. This uses a temporary profile and a random local port. It generates a temporary upload token in memory, supplies it to a separate CLI process over stdin and publishes the [fictional repair café schedule](../examples/repair-cafe/README.md). The server listens only on `127.0.0.1`. Your regular CLI profile stays unchanged.

```bash
node --input-type=module <<'NODE'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from './server/server.js'

delete process.env.PUBLIC_BASE
const home = mkdtempSync(join(tmpdir(), 'htmlshare-local-'))
const token = randomBytes(32).toString('hex')
const server = createServer({
  dataDir: join(home, 'data'),
  token,
  trustProxy: false,
  cookieSecure: false,
  secret: randomBytes(32).toString('hex')
})
async function cli(args, input) {
  const child = spawn(process.execPath, ['./bin/htmlshare.js', ...args], {
    env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
    stdio: ['pipe', 'inherit', 'inherit']
  })
  child.stdin.end(input)
  const [status] = await once(child, 'close')
  if (status !== 0) throw Error('Check the CLI output')
}
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  await cli(['config', 'selfhost', '--base-url', base, '--token-stdin'], token)
  await cli(['publish', './examples/repair-cafe/schedule.html', '--target', 'selfhost', '--expires', '7d'])
  console.log('Open this URL on this computer. Press Ctrl+C to stop and discard the temporary copy.')
  await once(process, 'SIGINT')
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve))
  rmSync(home, { recursive: true, force: true })
}
NODE
```

Open the printed URL in a private window, enter the page code and switch schedules. The booking total changes from 28 to 32. Stop the server with Ctrl+C when finished. The temporary share lasts only while the process and its files exist, even though the example requests a seven-day deadline. Use a persistent deployment for real readers.

## Docker

Build the image from the repository root.

```sh
docker build -f server/Dockerfile -t htmlshare-server:local .
```

Generate separate, random values for `UPLOAD_TOKEN` and `SESSION_SECRET` in your secret manager. Give the server a private environment file containing these two variables. The first authorizes uploads and console access. The second signs session cookies. Keep both out of the repository. Container administrators can inspect environment variables.

The following example uses a persistent named volume and binds the host port to loopback. Supply the actual environment file path.

```sh
docker run --rm -p 127.0.0.1:8090:8090 -v htmlshare-data:/data \
  --env-file /secure/path/htmlshare.env \
  -e PORT=8090 -e DATA_DIR=/data -e PUBLIC_BASE=http://127.0.0.1:8090 \
  htmlshare-server:local
```

For public use, serve requests over HTTPS, set `PUBLIC_BASE` to your external URL and enable `COOKIE_SECURE=1`. Set `TRUST_PROXY=1` only when a trusted proxy controls access to the origin and supplies the correct client IP. Keep the backend port private.

## Connect an installed CLI

Use a private file containing just the single-line upload token. Replace the example address and file path. Keep shell tracing disabled.

```sh
htmlshare config selfhost --base-url https://share.example.com --token-stdin < /secure/path/upload-token
```

Publish an approved file with `htmlshare publish ./note.md --target selfhost --expires 7d`. Send only the reader's link and page access code to the recipient. Never reuse the operator token as a page code.

## Manage documents

Open `/console` on the chosen host and sign in with `UPLOAD_TOKEN`. A signed session cookie lets the console read live server state. The CLI's local publication history can be out of date.

- **在线** shows live links, publication and update times, expiry and distinct visits. Change expiry or access protection, or take a page offline.
- **已下线** and **已过期** allow restoration during the seven-day grace period or permanent deletion.

HTML runs in a CSP sandbox without `allow-same-origin`. Check your own pages for browser storage, remote requests and other capabilities that may behave differently under a sandbox.

## Optional remote deployment

Review [deploy.sh](deploy.sh) before running it. It replaces the named container on the target host and publishes the chosen port. Check existing workloads, backups, firewall rules and proxy configuration before using it. The script sends the image over SSH and uses a persistent Docker volume. It generates a new session secret unless `HTMLSHARE_SESSION_SECRET` is supplied. Rotating that secret invalidates existing sessions. Supply the reader URL through `HTMLSHARE_PUBLIC_BASE`.

```sh
server/deploy.sh user@host 8090 --token-stdin < /secure/path/upload-token
```
