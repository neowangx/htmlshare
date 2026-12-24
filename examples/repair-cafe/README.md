# A Saturday repair café

A volunteer coordinator has 36 requests and 32 slots. Can four more people get an appointment without adding staff hours? The answer depends on which benches the volunteers can cover.

All numbers and people in this example are fictional. The files can be used as a small acceptance test before letting an agent share your own work.

| File | What to check |
| --- | --- |
| [plan.md](plan.md) | The original note includes a decision, the source table, calculations and the fallback. |
| [plan.enhanced.json](plan.enhanced.json) | A static A2UI reading view uses the same figures. The original Markdown stays available in the CLI output. |
| [schedule.html](schedule.html) | Save this file and open it in a browser. The two timetable controls work offline with CSS and native radio buttons. |

## Check it by hand

Select **Original schedule**. Only 28 requests fit. Four appliance slots stay empty while eight cyclists wait. Select **Move four slots to bikes**. Bookings rise to 32, the waitlist shrinks to four, and both schedules still have 32 slots. The change depends on a volunteer confirming coverage. Neither option sends a booking.

## Render a second reading view locally

Use Node.js 20 or later. From a fresh repository checkout, run `npm ci` once to install the pinned dependencies. Run the following from the repository root. It writes a preview in a new temporary directory, prints its path and never calls a publishing API.

```bash
node --input-type=module <<'NODE'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { convertFile } from './src/convert.js'
import { composePage } from './src/compose.js'

const dir = 'examples/repair-cafe'
const original = convertFile(join(dir, 'plan.md'), { strictAssets: true })
const enhanced = readFileSync(join(dir, 'plan.enhanced.json'), 'utf8')
const page = composePage({
  title: original.title,
  faithfulHtml: original.html,
  enhanced,
  codeProtected: false
})
if (!page.validation.ok || page.mode !== 'dual') throw Error('Check the A2UI document')
const out = join(mkdtempSync(join(tmpdir(), 'repair-cafe-')), 'review.html')
writeFileSync(out, page.html, { flag: 'wx' })
console.log(out)
NODE
```

Open the printed file in a browser. Use **增强** for the summary and **原文** for the original. Compare the capacity table and Thursday cutoff. The local file has no access gate. The renderer does not check whether the two versions agree.

## Give an agent a review task

> Review the files under examples/repair-cafe. Recalculate bookings at each bench from the source table and flag any number in the reading view or HTML that disagrees. Stop before publishing.

A good answer explains why the original plan serves 28 people even though 32 slots exist.

## Send a link when ready

The next commands publish content to a live account. Run them only after checking your destination, access settings and approval to publish. Pick one of the examples.

**HTMLShare Cloud with an installed CLI**

```sh
htmlshare connect
htmlshare publish ./examples/repair-cafe/plan.md --enhanced ./examples/repair-cafe/plan.enhanced.json --target cloud --expires 7d
```

**Your own configured server with the same CLI**

```sh
htmlshare publish ./examples/repair-cafe/schedule.html --target selfhost --expires 7d
```

To review a revision, edit the file in place, update the corresponding summary if used, and repeat the same publish command from the same local profile. The CLI uses the file path and target to find the previous share in its manifest. Passing `--expires 7d` again requests seven days from the new publish time.

The hosted MCP tool can also publish the complete Markdown or HTML text. Each successful `htmlshare_publish` call creates a new link. Use the CLI to update a tracked link. See [delivery options and safety checks](../../docs/agent-handoff.md).

## 中文操作

下载 [schedule.html](schedule.html) 后直接用浏览器打开，切换两套排班。总名额都为 32，调整后能预约的人数从 28 增加到 32，等候人数从 8 减少到 4。所有数据均为虚构。上面的本地命令能生成带原文切换的阅读页。确认发布范围后再选择目标。请将链接和访问码分开发给收件人。
