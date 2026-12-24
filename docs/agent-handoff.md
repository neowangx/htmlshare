# Deliver an AI-generated report

Use this checklist when an agent has finished a document and the next step is review. [Try the fictional repair café example](../examples/repair-cafe/README.md) with no account or publishing credentials.

## Decide who should host the file

| What you need | Route | What to approve |
| --- | --- | --- |
| Review before uploading | Open a local HTML file or use the [Markdown viewer](https://htmlshare.si/tools/markdown-viewer?utm_source=github&utm_medium=referral) | Choose the local example for a fully offline check |
| Send revisions at one address | CLI with `--target cloud` or `--target selfhost` | File, exact destination, reader access and a fresh deadline |
| Ask an MCP client for one new URL | HTMLShare Cloud through Streamable HTTP | One specific file and one create action |
| Keep all publication on your own infrastructure | [Self-hosted server](../server/README.md) and CLI or HTTP API | Operator's endpoint and local upload credential |
| Use your own static hosting account | `--target vercel` or `--target cloudflare` | Account, site and static expiry limitations |

Check the file for private names, comments, external requests, tokens and linked resources. A report that only works on your machine may still depend on local files or browser state. For upload through the web or MCP, package everything the reader needs into one HTML file or use plain Markdown.

## Ask for a review first

> Open only the project files needed to check my report. Summarize the proposed audience, file, destination, access protection, and deadline. Point out local dependencies or private data. Wait for my approval before uploading.

If the agent proposes taking an extra action, such as emailing a recipient, decide that separately. Avoid sharing secrets in chat or committing them in configuration files.

## CLI handoff

After [installing the CLI](../README.md#install-the-cli), run `htmlshare connect` for the official service. Compare the code in the terminal with the code in the browser. Only approve a pairing you started. A remote terminal can use `htmlshare connect --no-browser`. Each device uses its own login. An existing private cloud configuration is preserved.

After verifying the target and file, you can give an agent this publishing request.

> Publish only ./examples/repair-cafe/plan.md to my approved HTMLShare cloud account using the CLI. Include ./examples/repair-cafe/plan.enhanced.json. Require an access code, set the lifetime to seven days, and stop if the current settings would make it public. Show me the URL and code separately. Do not send them to anyone else.

On a clean profile with default code protection, the equivalent CLI command follows.

```sh
htmlshare publish ./examples/repair-cafe/plan.md --enhanced ./examples/repair-cafe/plan.enhanced.json --target cloud --expires 7d
```

A saved `code` default of `none`, a previously public share or an explicit `--public` request can leave the page open. Check the intended setting first. Specify a deadline even in an automated run. A non-interactive CLI publish without an expiry flag can have no expiry. A result of `CODE: none` means the share has no code. If this was unexpected, take the page offline from the console before sharing the address.

For a self-hosted target, configure the base URL you control and supply the upload token from a private file. Run this in your own terminal. The operator sets up the compatible server first.

```sh
htmlshare config selfhost --base-url https://share.example.com --token-stdin < /secure/path/upload-token
htmlshare publish ./examples/repair-cafe/schedule.html --target selfhost --expires 7d
```

A private `hsi_` invitation points at the inviter's server. Redeem it only if you trust that operator. Keep the invitation out of transcripts and source control.

## Cloud MCP handoff

The [cloud integration guide](https://htmlshare.si/integrations/mcp?utm_source=github&utm_medium=referral) covers compatible clients. The self-hosted server provides a CLI/API path only.

1. Sign in at the [cloud console](https://htmlshare.si/console/mcp) to obtain a personal MCP publishing token.
2. Connect to `https://htmlshare.si/mcp` with Streamable HTTP. Use your client's secure credential mechanism to supply the token in an `Authorization` header with the `Bearer ` prefix. A client with only browser OAuth support may require the CLI route.
3. Ask the client to call `htmlshare_account` with `{}` to check the account without publishing. Sign-in or a local CLI config alone does not configure the MCP client.
4. Once you have approved the content, ask for one `htmlshare_publish` call. The tool receives the content itself. A local filesystem path by itself would be published as text.

A complete example of the **tool arguments** follows. Supplying this to the tool creates a real share. Data in the example are fictional.

```json
{
  "format": "markdown",
  "title": "Saturday repair café",
  "content": "# Saturday repair café\n\nFictional example. We have 36 requests and 32 slots. Moving four unused appliance slots to bicycles would raise bookings from 28 to 32. Please confirm volunteer coverage by Thursday at noon.",
  "visibility": "code",
  "expiresInDays": 7
}
```

Use `markdown` or `html`. Keep the body at or below 1 MiB in UTF-8 and within the account's rendered page and storage limits. The requested lifetime can be 1–30 days. It defaults to seven days. Access can pause if the cloud plan expires earlier. Each successful call creates a new link. After an ambiguous timeout, check the dashboard before trying again.

## Verify the handoff

- Check the correct URL and expiration. With code protection, open a fresh private browser window, paste only the URL, verify the gate and then enter the code. An access code is lightweight protection. Anyone with the URL and code can read the page.
- Review headings, tables, code samples, images and any interactive controls on a phone. Check the correct file version. Separate the URL from the access code when sending.
- For a CLI revision, keep the source path, target and local manifest. Repeat the publish command with an explicit deadline. Compare the URL with the original. A renamed file or new profile can create another link.
- To stop a server-hosted share, take it offline in the matching console or run `htmlshare unpublish ./examples/repair-cafe/plan.md --target cloud` for a tracked example. Confirm the correct page before proceeding. Removing access cannot recall copies already saved by readers.

## 中文要点

先让 Agent 检查文件、收件人、发布目标、访问码和期限。仅配置连接时，不要授权发布。更新同一地址可使用 CLI，保留同一源文件路径、目标和本机发布记录，每次显式指定期限。官方云 MCP 每次成功调用都会新建链接，调用超时先检查控制台，避免重复。自托管使用自己的地址、CLI 或 HTTP API。令牌留在本机安全配置中，访问码只给预期读者。
