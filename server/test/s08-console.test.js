import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { createServer } from "../server.js";
import { createPage, deletePage, listPages, purgePage, restorePage } from "../lib/store.js";

function tempData() {
  return mkdtempSync(join(tmpdir(), "htmlshare-s08-"));
}

async function withServer(run) {
  const dataDir = tempData();
  const server = createServer({ dataDir, token: "TOK", secret: "SECRET", publicBase: "https://share.example" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run({ baseUrl: `http://127.0.0.1:${port}`, dataDir });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

const auth = { authorization: "Bearer TOK", "content-type": "application/json" };

async function publish(baseUrl, id, title, extra = {}) {
  const response = await fetch(`${baseUrl}/api/pages`, {
    method: "POST", headers: auth,
    body: JSON.stringify({ id, title, html: `<!doctype html><h1>${title}</h1>`, code: "1111", ...extra })
  });
  assert.equal(response.status, 201);
  return response.json();
}

test("S-08 store derives active/offline/expired and only purges soft-deleted pages", () => {
  const dataDir = tempData();
  const past = new Date(Date.now() - 60_000).toISOString();
  createPage(dataDir, { id: "aaa234", title: "Active", html: "a", code: "1111" });
  createPage(dataDir, { id: "bbb234", title: "Offline", html: "b" });
  createPage(dataDir, { id: "ccc234", title: "Expired", html: "c", expiresAt: past });
  createPage(dataDir, { id: "ddd234", title: "Already purged", html: "d" });
  deletePage(dataDir, "bbb234", { reason: "offline" });
  deletePage(dataDir, "ddd234", { now: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(), reason: "offline" });

  const listed = listPages(dataDir, { status: "all", limit: 20 });
  assert.equal(listed.total, 3);
  assert.equal(existsSync(join(dataDir, "ddd234")), false, "entries past the grace period disappear from the source of truth");
  assert.deepEqual(Object.fromEntries(listed.pages.map((page) => [page.id, page.status])), {
    aaa234: "active", bbb234: "offline", ccc234: "expired"
  });
  assert.equal(Object.hasOwn(listed.pages[0], "codeHash"), false);
  assert.equal(purgePage(dataDir, "aaa234"), false, "active pages cannot be hard-deleted directly");
  assert.equal(purgePage(dataDir, "bbb234"), true);
  assert.equal(existsSync(join(dataDir, "bbb234")), false);

  const restored = restorePage(dataDir, "ccc234");
  assert.equal(restored.expiresAt, null, "restoring an expired page clears its stale deadline");
  assert.equal(listPages(dataDir, { status: "active" }).pages.some((page) => page.id === "ccc234"), true);
});

test("S-08 lifecycle API lists, restores, updates access, and permanently deletes", async () => {
  await withServer(async ({ baseUrl, dataDir }) => {
    const past = new Date(Date.now() - 60_000).toISOString();
    await publish(baseUrl, "aaa234", "Active");
    await publish(baseUrl, "bbb234", "Offline");
    await publish(baseUrl, "ccc234", "Expired", { expiresAt: past, code: null });
    await fetch(`${baseUrl}/api/pages/bbb234`, { method: "DELETE", headers: auth });

    assert.equal((await fetch(`${baseUrl}/api/pages?status=all`)).status, 401);
    const response = await fetch(`${baseUrl}/api/pages?status=all`, { headers: auth });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.total, 3);
    assert.equal(body.pages.find((page) => page.id === "bbb234").status, "offline");
    assert.equal(body.pages.find((page) => page.id === "ccc234").status, "expired");
    assert.equal(body.pages.find((page) => page.id === "aaa234").url, "https://share.example/s/aaa234/");

    const expiredPublic = await fetch(`${baseUrl}/s/ccc234/`);
    assert.equal(expiredPublic.status, 410);
    const staleRestore = await fetch(`${baseUrl}/api/pages/ccc234/restore`, { method: "POST", headers: auth, body: JSON.stringify({ expiresAt: past }) });
    assert.equal(staleRestore.status, 400);
    const restored = await fetch(`${baseUrl}/api/pages/ccc234/restore`, { method: "POST", headers: auth, body: "{}" });
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).expiresAt, null);
    const restoredPage = await fetch(`${baseUrl}/s/ccc234/`);
    assert.equal(restoredPage.status, 200);
    assert.match(restoredPage.headers.get("content-security-policy"), /^sandbox /);
    assert.doesNotMatch(restoredPage.headers.get("content-security-policy"), /allow-same-origin/);

    const codePatch = await fetch(`${baseUrl}/api/pages/aaa234/meta`, {
      method: "PATCH", headers: auth, body: JSON.stringify({ code: "2222" })
    });
    assert.deepEqual(await codePatch.json(), { id: "aaa234", expiresAt: null, hasCode: true });
    const wrong = await fetch(`${baseUrl}/s/aaa234/unlock`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "1111" }) });
    const right = await fetch(`${baseUrl}/s/aaa234/unlock`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "2222" }) });
    assert.equal(wrong.status, 403);
    assert.equal(right.status, 200);

    const refused = await fetch(`${baseUrl}/api/pages/aaa234/purge`, { method: "DELETE", headers: auth });
    assert.equal(refused.status, 404);
    const purged = await fetch(`${baseUrl}/api/pages/bbb234/purge`, { method: "DELETE", headers: auth });
    assert.equal(purged.status, 204);
    assert.equal(existsSync(join(dataDir, "bbb234")), false);
  });
});

test("S-08 selfhost console uses a signed session and renders usable state actions", async () => {
  await withServer(async ({ baseUrl }) => {
    await publish(baseUrl, "aaa234", "Quarterly Brief");
    const loginPage = await fetch(`${baseUrl}/console`);
    assert.match(await loginPage.text(), /action="\/console\/login"/);

    const wrong = await fetch(`${baseUrl}/console/login`, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "token=WRONG", redirect: "manual"
    });
    assert.equal(wrong.status, 401);

    const login = await fetch(`${baseUrl}/console/login`, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "token=TOK", redirect: "manual"
    });
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const dashboard = await fetch(`${baseUrl}/console`, { headers: { cookie } });
    const dashboardHtml = await dashboard.text();
    assert.match(dashboardHtml, /Quarterly Brief/);
    assert.match(dashboardHtml, /访问码保护/);
    assert.match(dashboardHtml, /data-search-input/);
    assert.match(dashboardHtml, /\/console\/pages\/aaa234\/offline/);
    assert.match(dashboardHtml, /数据直接来自当前发布服务/);
    assert.equal(dashboard.headers.get("cache-control"), "no-store");
    const csrf = dashboardHtml.match(/name="csrf" value="([^"]+)"/)[1];

    const offline = await fetch(`${baseUrl}/console/pages/aaa234/offline`, { method: "POST", headers: { cookie, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrf }), redirect: "manual" });
    assert.equal(offline.status, 303);
    const trash = await fetch(`${baseUrl}/console?status=offline`, { headers: { cookie } });
    const trashHtml = await trash.text();
    assert.match(trashHtml, /已下线/);
    assert.match(trashHtml, /\/console\/pages\/aaa234\/restore/);
    assert.match(trashHtml, /\/console\/pages\/aaa234\/purge/);

    const badCsrf = await fetch(`${baseUrl}/console/pages/aaa234/restore`, { method: "POST", headers: { cookie, "content-type": "application/x-www-form-urlencoded" }, body: "csrf=bad", redirect: "manual" });
    assert.equal(badCsrf.status, 401);

    const unauthenticatedPurge = await fetch(`${baseUrl}/console/pages/aaa234/purge`, { method: "POST", redirect: "manual" });
    assert.equal(unauthenticatedPurge.status, 303);
    assert.equal(unauthenticatedPurge.headers.get("location"), "/console");
  });
});

test("S-08 list query validates status and bounds pagination", async () => {
  await withServer(async ({ baseUrl }) => {
    await publish(baseUrl, "aaa234", "One");
    await publish(baseUrl, "bbb234", "Two");
    const invalid = await fetch(`${baseUrl}/api/pages?status=deleted`, { headers: auth });
    assert.equal(invalid.status, 400);
    const paged = await fetch(`${baseUrl}/api/pages?status=all&limit=1&offset=1`, { headers: auth }).then((response) => response.json());
    assert.equal(paged.limit, 1);
    assert.equal(paged.offset, 1);
    assert.equal(paged.total, 2);
    assert.equal(paged.pages.length, 1);
  });
});
