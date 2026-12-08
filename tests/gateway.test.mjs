import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { addToken, revokeToken, setAdminPassword, startGateway } from "../src/gateway.mjs";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==";

test("gateway: token and admin auth, comment, reply, resolve, image, CORS", async () => {
  const dir = mkdtempSync(join(tmpdir(), "adr-gw-"));
  const token = addToken(dir, "fbi");
  const password = setAdminPassword(dir);
  const gateway = await startGateway({ dir, host: "127.0.0.1", port: 0, origins: ["http://site.lan:9191"] });
  const base = `http://127.0.0.1:${gateway.port}`;
  const call = (path, init = {}, bearer = token) => fetch(base + path, { ...init, headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), "content-type": "application/json", ...init.headers } });
  try {
    assert.equal((await call("/api/comments", {}, null)).status, 401);
    assert.equal((await call("/api/comments", {}, "adr_wrong")).status, 401);
    assert.deepEqual(await (await call("/api/me")).json(), { by: "fbi", kind: "agent" });

    const page = "http://site.lan:9191/bag/1";
    const made = await (await call("/api/comments", { method: "POST", body: JSON.stringify({ url: page, quote: "weights", text: "check this", image: PNG }) })).json();
    assert.equal(made.by, "fbi");
    assert.match(made.image, /^[\da-f]{64}$/);
    assert.equal((await call(`/api/images/${made.image}`)).headers.get("content-type"), "image/png");
    assert.equal((await call("/api/comments", { method: "POST", body: JSON.stringify({ url: page, text: "x", image: "data:image/png;base64,AAAA" }) })).status, 400);

    // A human logs in and writes with the cookie, which needs the marker header.
    assert.equal((await fetch(base + "/admin/login", { method: "POST", body: "password=nope" })).status, 401);
    const login = await fetch(base + "/admin/login", { method: "POST", body: `password=${password}` });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const human = (path, init = {}) => fetch(base + path, { ...init, headers: { cookie, "content-type": "application/json", ...init.headers } });
    assert.equal((await human(`/api/comments/${made.id}/reply`, { method: "POST", body: JSON.stringify({ text: "seen" }) })).status, 403);
    const replied = await (await human(`/api/comments/${made.id}/reply`, { method: "POST", headers: { "x-adr-gateway": "1" }, body: JSON.stringify({ text: "seen" }) })).json();
    assert.deepEqual(replied.replies.map(r => r.by), ["admin"]);

    await call(`/api/comments/${made.id}/resolve`, { method: "POST", body: "{}" });
    assert.equal((await (await call("/api/comments?open=1")).json()).comments.length, 0);
    assert.equal((await (await call(`/api/comments?url=${encodeURIComponent(page)}`)).json()).comments[0].resolved, true);

    const allowed = await fetch(base + "/api/comments", { method: "OPTIONS", headers: { origin: "http://site.lan:9191" } });
    assert.equal(allowed.headers.get("access-control-allow-origin"), "http://site.lan:9191");
    assert.equal((await fetch(base + "/api/comments", { method: "OPTIONS", headers: { origin: "http://evil.example" } })).status, 403);
    assert.ok((await (await fetch(base + "/admin")).text()).includes("do not expose") || (await (await fetch(base + "/admin")).text()).includes("Do not expose"));
  } finally { await gateway.close(); }

  // The store survives a restart, and a revoked token stops working.
  const again = await startGateway({ dir, host: "127.0.0.1", port: 0 });
  try {
    const list = await (await fetch(`http://127.0.0.1:${again.port}/api/comments`, { headers: { authorization: `Bearer ${token}` } })).json();
    assert.equal(list.comments[0].replies.length, 1);
    assert.equal(revokeToken(dir, "fbi"), true);
    assert.equal((await fetch(`http://127.0.0.1:${again.port}/api/comments`, { headers: { authorization: `Bearer ${token}` } })).status, 401);
  } finally { await again.close(); }
});
