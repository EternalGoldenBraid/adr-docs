import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import test from "node:test";
import { backendHeaders, nameFromHost } from "../src/proxy.mjs";
import { pagesRepo, startCommentBridge } from "../scripts/preview_comments/server.mjs";
import { previewComments } from "../scripts/preview_comments/vite-plugin.mjs";
import { commentAttention, withdrawLegacyComments } from "../scripts/preview_comments/extension.mjs";

test("feedback stays unread across notification failure, legacy receipts and restart until explicitly fetched", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "state.md"), "# State\n\nAn uncertain state.");
  let bridge;
  let attempts = 0;
  let fail = true;
  const errors = [];
  const options = {
    sessionId, documentRoot: directory, storageRoot: directory,
    previewOrigin: "http://127.0.0.1:8766",
    onError: error => errors.push(error.message),
    notify: async (...args) => {
      attempts++;
      assert.equal(args.length, 0);
      assert.match(readFileSync(join(directory, sessionId, "comments.jsonl"), "utf8"), /Clarify/);
      if (fail) throw new Error("Session is unavailable");
      await new Promise(resolve => setTimeout(resolve, 10));
    },
  };
  const input = {
    sessionId, id: randomUUID(), url: "http://127.0.0.1:8766/state#state",
    section: "State", anchor: "state", kind: "text",
    quote: "An uncertain state.", comment: "Clarify this: ε is estimation error.",
  };
  async function send(body, authorized = true) {
    const connection = JSON.parse(readFileSync(bridge.connectionFile));
    const response = await fetch(`http://127.0.0.1:${connection.port}/comments`, {
      method: "POST",
      headers: { Authorization: authorized ? `Bearer ${connection.token}` : "wrong" },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    bridge = await startCommentBridge(options);
    assert.equal((await send(input, false)).status, 403);
    assert.equal((await send({ ...input, sessionId: randomUUID() })).status, 400);
    assert.equal((await send({ ...input, url: "https://elsewhere.test/state" })).status, 400);
    assert.equal((await send({ ...input, comment: " " })).status, 400);
    assert.equal((await send({ ...input, comment: "x".repeat(30_000) })).status, 413);
    assert.equal(bridge.list().length, 0);

    const failed = await send(input);
    assert.equal(failed.status, 503);
    assert.equal(failed.body.saved, true);
    assert.match(failed.body.error, /unavailable/);
    assert.deepEqual(errors, ["Session is unavailable"]);
    assert.equal(bridge.pending().count, 1);
    await bridge.close();
    appendFileSync(join(directory, sessionId, "comments.jsonl"), JSON.stringify({
      event: "queued", id: input.id, at: new Date().toISOString(),
    }) + "\n");

    bridge = await startCommentBridge(options);
    assert.equal(bridge.list()[0].comment, input.comment);
    assert.equal(bridge.pending().count, 1);
    fail = false;
    const retries = await Promise.all([send(input), send(input)]);
    assert.ok(retries.every(result => result.status === 200 && result.body.awaitingReview));
    assert.equal(attempts, 3);
    assert.equal(bridge.list().length, 1);
    assert.equal((await send({ ...input, comment: "Different content" })).status, 409);
    assert.equal(bridge.read()[0].comment, input.comment);
    assert.deepEqual(bridge.read(), []);
    assert.equal(bridge.pending().count, 0);

    await bridge.close();
    bridge = await startCommentBridge(options);
    assert.equal(bridge.pending().count, 0);
    assert.equal((await send(input)).body.awaitingReview, false);
    assert.equal(bridge.read({ includeSeen: true }).length, 1);
    const records = readFileSync(join(directory, sessionId, "comments.jsonl"), "utf8")
      .trim().split("\n").map(line => JSON.parse(line));
    assert.deepEqual(records.map(record => record.event), ["comment", "queued", "seen"]);
    assert.match(records[0].sourceHash, /^[a-f0-9]{64}$/);
  } finally {
    if (bridge) await bridge.close();
    rmSync(directory, { recursive: true });
  }
});

test("the Vite adapter admits only the owning preview and forwards into its session", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-proxy-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "state.md"), "# State");
  let handler;
  const proxy = createServer((request, response) => handler(request, response, () => {
    response.writeHead(404);
    response.end();
  }));
  await new Promise(resolve => proxy.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${proxy.address().port}`;
  let notifications = 0;
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: origin,
    notify: async () => { notifications++; },
    onError: error => { throw error; },
  });
  try {
    const plugin = previewComments({ connectionFile: bridge.connectionFile });
    assert.throws(() => plugin.configureServer({ config: { server: { host: "0.0.0.0" } } }), /loopback/);
    plugin.configureServer({
      config: { server: { host: "127.0.0.1" }, logger: { error: assert.fail } },
      middlewares: { use: middleware => { handler = middleware; } },
    });
    const endpoint = origin + "/__preview_comments";
    assert.equal((await fetch(endpoint + "/status")).status, 403);
    assert.equal((await fetch(endpoint + "/status", {
      headers: { Origin: "https://unrelated.example", "X-Preview-Comment": "1" },
    })).status, 403);
    const ready = await fetch(endpoint + "/status", {
      headers: { Origin: origin, "X-Preview-Comment": "1" },
    });
    assert.equal((await ready.json()).sessionId, sessionId);
    const accepted = await fetch(endpoint + "/comments", {
      method: "POST",
      headers: { Origin: origin, "X-Preview-Comment": "1" },
      body: JSON.stringify({
        id: randomUUID(), sessionId, url: origin + "/state",
        section: "State", kind: "figure", quote: "Uncertainty cloud",
        comment: "Clarify the orange arrow.",
      }),
    });
    const created = await accepted.json();
    assert.equal(created.awaitingReview, true);
    assert.equal(notifications, 1);
    const history = await fetch(endpoint + "/history", { headers: { "X-Preview-Comment": "1" } });
    assert.equal((await history.json()).comments[0].resolved, false);
    const update = await fetch(endpoint + "/updates", {
      method: "POST", headers: { "X-Preview-Comment": "1" },
      body: JSON.stringify({ sessionId, id: randomUUID(), commentId: created.id, resolved: true }),
    });
    assert.equal((await update.json()).resolved, true);
    assert.equal(notifications, 2);
  } finally {
    await bridge.close();
    await new Promise(resolve => proxy.close(resolve));
    rmSync(directory, { recursive: true });
  }
});

test("history persists replies and explicit resolution; only user updates renew unread attention", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comment-history-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "state.md"), "# State");
  let bridge;
  let fail = false;
  const errors = [];
  const options = {
    sessionId, documentRoot: directory, storageRoot: directory,
    previewOrigin: "http://127.0.0.1:8766", onError: error => errors.push(error.message),
    notify: async () => { if (fail) throw new Error("Notification unavailable"); },
  };
  async function request(path, body) {
    const connection = JSON.parse(readFileSync(bridge.connectionFile));
    const response = await fetch(`http://127.0.0.1:${connection.port}${path}`, {
      method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${connection.token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json() };
  }
  const first = randomUUID();
  const second = randomUUID();
  try {
    bridge = await startCommentBridge(options);
    for (const id of [first, second]) {
      assert.equal((await request("/comments", {
        id, sessionId, url: options.previewOrigin + "/state", section: "State",
        kind: "text", quote: "State", comment: "Explain this state.",
      })).status, 200);
    }
    const initial = await request("/history");
    assert.ok(initial.body.comments.every(comment => !comment.resolved && !comment.seen));
    assert.equal(bridge.pending().count, 2);
    bridge.read();
    assert.ok(bridge.list().every(comment => comment.seen && !comment.resolved));
    const outcome = { id: randomUUID(), commentId: first, reply: "Clarified in commit abc123.", resolved: true };
    bridge.update(outcome);
    bridge.update(outcome);
    assert.equal(bridge.list()[0].replies.length, 1);
    assert.equal(bridge.pending().count, 0);
    assert.throws(() => bridge.update({ ...outcome, reply: "Different reply" }), /different content/);
    assert.throws(() => bridge.update({ ...outcome, id: randomUUID(), reply: "ε".repeat(4097) }), /8192 UTF-8 bytes/);
    assert.throws(() => bridge.update({ ...outcome, id: randomUUID() }, "unknown"), /Invalid reply author/);

    const followup = {
      id: randomUUID(), sessionId, commentId: first, author: "copilot",
      reply: "<img src=x onerror=alert(1)> What about velocity?",
    };
    fail = true;
    const saved = await request("/updates", followup);
    assert.equal(saved.status, 503);
    assert.equal(saved.body.saved, true);
    assert.deepEqual(errors, ["Notification unavailable"]);
    assert.equal(bridge.pending().latestId, followup.id);
    await bridge.close();
    bridge = await startCommentBridge(options);
    assert.equal(bridge.pending().count, 1);
    assert.equal(bridge.pending().latestId, followup.id);
    fail = false;
    const retried = await request("/updates", followup);
    assert.equal(retried.status, 200);
    const thread = bridge.list()[0];
    assert.equal(thread.resolved, true);
    assert.equal(thread.replies.length, 2);
    assert.equal(thread.replies[1].author, "user");
    assert.equal(thread.replies[1].comment, followup.reply);
    const reopened = { id: randomUUID(), sessionId, commentId: first, resolved: false };
    assert.equal((await request("/updates", { ...reopened, id: first })).status, 409);
    assert.equal((await request("/updates", reopened)).body.resolved, false);
    assert.equal(bridge.pending().latestId, reopened.id);
    assert.equal((await request("/updates", { ...reopened, resolved: true })).status, 409);
    assert.equal((await request("/updates", { ...reopened, id: randomUUID(), resolved: "yes" })).status, 400);
    assert.equal((await request("/updates", { id: randomUUID(), sessionId, commentId: randomUUID(), reply: "Unknown" })).status, 400);
    assert.equal((await request("/updates", { id: randomUUID(), sessionId, commentId: first, reply: " " })).status, 400);
    assert.equal((await request("/updates", { id: randomUUID(), sessionId: randomUUID(), commentId: first, resolved: true })).status, 400);
    assert.equal(bridge.read()[0].resolved, false);
    await bridge.close();
    bridge = await startCommentBridge(options);
    assert.equal(bridge.pending().count, 0);
    assert.equal(bridge.list()[0].resolved, false);
    assert.equal(bridge.list()[0].replies.length, 2);
    const final = await request("/history");
    const records = readFileSync(join(directory, sessionId, "comments.jsonl"), "utf8").trim().split("\n");
    assert.equal(final.body.revision, records.length);
  } finally {
    if (bridge) await bridge.close();
    rmSync(directory, { recursive: true });
  }
});

test("busy work receives one count hint; idle work wakes immediately with no comment bodies or queued prompts", async () => {
  let processing = true;
  let inbox = { count: 1, latestId: "first" };
  let reject = false;
  const messages = [];
  const attention = commentAttention({
    rpc: { metadata: { isProcessing: async () => ({ processing }) } },
    send: async message => {
      if (reject) throw new Error("Cannot notify");
      messages.push(message);
    },
  }, () => inbox);
  await attention.wakeIfIdle();
  assert.equal(messages.length, 0);
  assert.match(attention.hint(), /^1 unread browser comment/);
  assert.equal(attention.hint(), undefined);
  processing = false;
  inbox = { count: 2, latestId: "second" };
  await Promise.all([attention.wakeIfIdle(), attention.wakeIfIdle()]);
  assert.deepEqual(messages, [{
    prompt: "2 unread browser comment(s) available. Use get_preview_comments if relevant to the current work; otherwise leave them pending.",
    mode: "immediate",
  }]);
  assert.equal(attention.hint(), undefined);
  inbox = { count: 3, latestId: "third" };
  reject = true;
  await assert.rejects(attention.wakeIfIdle(), /Cannot notify/);
  reject = false;
  await attention.wakeIfIdle();
  assert.equal(messages.length, 2);
  inbox = { count: 0 };
  assert.equal(attention.hint(), undefined);
});

test("migration withdraws only saved legacy comment prompts by stable queue ID", async () => {
  const id = randomUUID();
  const unknown = randomUUID();
  const removed = [];
  await withdrawLegacyComments({
    rpc: { queue: {
      pendingItems: async () => ({ items: [
        { id: "owned", kind: "message", displayText: `[Browser comment ${id}]\nFeedback` },
        { id: "human", kind: "message", displayText: "Please continue." },
        { id: "unknown", kind: "message", displayText: `[Browser comment ${unknown}]\nOther feedback` },
        { id: "command", kind: "command", displayText: "/help" },
      ] }),
      removeAt: async ({ id: item }) => { removed.push(item); return { removed: true }; },
    } },
  }, [{ id, queued: true }]);
  assert.deepEqual(removed, ["owned"]);
});

test("PNG attachments attach to new comments and threads and reach the agent as file paths", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comment-images-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "state.md"), "# State");
  const origin = "http://127.0.0.1:8766";
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: origin,
    onError: () => {}, notify: async () => {},
  });
  const connection = JSON.parse(readFileSync(bridge.connectionFile));
  const call = (path, init = {}) => fetch(`http://127.0.0.1:${connection.port}${path}`, {
    ...init, headers: { Authorization: `Bearer ${connection.token}`, ...init.headers },
  });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("pixels")]);
  try {
    assert.equal((await call("/attachments", { method: "POST", body: Buffer.from("not a png") })).status, 400);
    const { id } = await (await call("/attachments", { method: "POST", body: png })).json();
    assert.match(id, /^[\da-f]{64}$/);
    assert.deepEqual(Buffer.from(await (await call(`/attachments/${id}`)).arrayBuffer()), png);
    const commentId = randomUUID();
    const post = (path, body) => call(path, { method: "POST", body: JSON.stringify(body) });
    const base = { id: commentId, sessionId, url: origin + "/state", section: "State", kind: "figure", quote: "Region screenshot", comment: "See this." };
    assert.equal((await post("/comments", { ...base, images: ["f".repeat(64)] })).status, 400);
    assert.equal((await post("/comments", { ...base, images: [id] })).status, 200);
    const second = (await (await call("/attachments", { method: "POST", body: Buffer.concat([png, Buffer.from("2")]) })).json()).id;
    bridge.read();
    assert.equal((await post("/updates", { id: randomUUID(), sessionId, commentId, addImages: [second] })).status, 200);
    assert.equal(bridge.pending().count, 1);
    const [comment] = bridge.read();
    assert.deepEqual(comment.images, [id, second]);
    assert.deepEqual(comment.imageFiles, [id, second].map(name => join(directory, sessionId, "attachments", name + ".png")));
  } finally {
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("agent-authored threads are red, quiet, listed, and wake the agent only on a user reply", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nEquation here.");
  let wakes = 0;
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8767",
    onError: error => assert.fail(error.message), notify: async () => { wakes++; },
  });
  const { id } = bridge.add({ page: "/page", kind: "equation", quote: "Equation (1)", comment: "Check this step." });
  const [thread] = bridge.list();
  assert.equal(thread.author, "copilot");
  assert.equal(thread.color, "red");
  assert.equal(thread.resolved, false);
  assert.deepEqual(bridge.pending(), { count: 0, latestId: undefined });
  assert.throws(() => bridge.add({ page: "/missing", kind: "text", quote: "x", comment: "y" }));
  bridge.update({ id: randomUUID(), sessionId, commentId: id, reply: "Looked at it" }, "user");
  assert.equal(bridge.pending().count, 1);
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("threads link to other threads; links are validated and removable without waking the agent", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8767",
    onError: error => assert.fail(error.message), notify: async () => {},
  });
  const a = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  const b = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "b", refs: [a] }).id;
  assert.deepEqual(bridge.list().find(c => c.id === b).refs, [a]);
  bridge.update({ id: randomUUID(), commentId: a, addRefs: [b] });
  assert.deepEqual(bridge.list().find(c => c.id === a).refs, [b]);
  assert.throws(() => bridge.update({ id: randomUUID(), commentId: a, addRefs: [a] }));
  assert.throws(() => bridge.update({ id: randomUUID(), commentId: a, addRefs: [randomUUID()] }));
  bridge.update({ id: randomUUID(), sessionId, commentId: a, removeRefs: [b] }, "user");
  assert.deepEqual(bridge.list().find(c => c.id === a).refs, []);
  assert.equal(bridge.pending().count, 0);
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("an agent reply can carry a proposal that stays in the thread", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const bridge = await startCommentBridge({
    sessionId: randomUUID(), documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8767",
    onError: error => assert.fail(error.message), notify: async () => {},
  });
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  bridge.update({ id: randomUUID(), commentId: id, proposal: { before: "Text.", after: "Better." } });
  const [reply] = bridge.list().find(c => c.id === id).replies;
  assert.deepEqual(reply.proposal, { before: "Text.", after: "Better." });
  assert.equal(reply.author, "copilot");
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("page tree: parent and order front matter shape the top bar and tree.json", async () => {
  const { readPageTree, topBar, nestedTree } = await import("../src/page-tree.mjs");
  const directory = mkdtempSync(join(tmpdir(), "page-tree-"));
  writeFileSync(join(directory, "index.md"), "# Plan\n");
  writeFileSync(join(directory, "b.md"), "---\nparent: index\norder: 2\n---\n# B\n");
  writeFileSync(join(directory, "a.md"), "---\nparent: index\nnav: Alpha\norder: 1\n---\n# A\n");
  writeFileSync(join(directory, "lost.md"), "---\nparent: missing\n---\n# Lost\n");
  const pages = readPageTree(directory);
  assert.deepEqual(topBar(pages).map(item => item.text), ["Plan", "Lost"]);
  const [root] = nestedTree(pages);
  assert.deepEqual(root.children.map(child => child.title), ["Alpha", "B"]);
  rmSync(directory, { recursive: true, force: true });
});

test("keymap overrides are deep-merged over defaults", async () => {
  const { loadKeymap } = await import("../scripts/preview_comments/keymap.mjs");
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const file = join(mkdtempSync(join(tmpdir(), "km-")), "keymap.json");
  writeFileSync(file, JSON.stringify({ resize: { wider: "A-L" }, page: { region: "S" } }));
  const map = loadKeymap({ ADR_KEYMAP: file });
  assert.equal(map.resize.wider, "A-L");
  assert.equal(map.resize.narrower, "A-h");
  assert.equal(map.page.region, "S");
  assert.equal(map.page.motions.h[0], "backward");
  writeFileSync(file, "{bad");
  assert.equal(loadKeymap({ ADR_KEYMAP: file }, () => {}).page.region, "s");
});

test("resolving records when, so later replies can resurface the thread", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const bridge = await startCommentBridge({
    sessionId: randomUUID(), documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8768",
    onError: error => assert.fail(error.message), notify: async () => {},
  });
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  bridge.update({ id: randomUUID(), commentId: id, reply: "done", resolved: true });
  const thread = bridge.list().find(c => c.id === id);
  assert.equal(thread.resolvedAt, thread.replies[0].at);
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("seen state is stored on the server and survives a restart", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const sessionId = randomUUID();
  const options = { sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8769", onError: error => assert.fail(error.message), notify: async () => {} };
  const bridge = await startCommentBridge(options);
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  const call = async (bridgeInstance, path, body) => {
    const { port, token } = JSON.parse(readFileSync(bridgeInstance.connectionFile, "utf8"));
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  assert.equal((await call(bridge, "/history")).body.seenInit, false);
  assert.equal((await call(bridge, "/userseen", { seen: { [id]: "root" } })).status, 200);
  assert.equal((await call(bridge, "/userseen", { seen: { "not-an-id": "x" } })).status, 400);
  await bridge.close();
  const again = await startCommentBridge(options);
  const history = (await call(again, "/history")).body;
  assert.equal(history.seenInit, true);
  assert.equal(history.comments[0].userSeen, "root");
  await again.close();
  rmSync(directory, { recursive: true, force: true });
});

test("comments addressed to other agents stay out of the owner's unread and are read per agent", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const sessionId = randomUUID();
  const bridge = await startCommentBridge({ sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8770", onError: error => assert.fail(error.message), notify: async () => {} });
  const call = async (path, body) => {
    const { port, token } = JSON.parse(readFileSync(bridge.connectionFile, "utf8"));
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  const post = (comment, to) => call("/comments", { id: randomUUID(), sessionId, url: "http://127.0.0.1:8770/page", section: "Page", kind: "page", quote: "Page", comment, ...(to ? { to } : {}) });
  assert.equal((await post("for owner")).status, 200);
  assert.equal((await post("for bob", ["bob"])).status, 200);
  assert.equal(bridge.pending().count, 1);
  assert.equal(bridge.pending("bob").count, 1);
  assert.equal((await call("/read?as=bob")).body.comments.map(c => c.comment).join(), "for bob");
  assert.equal(bridge.pending("bob").count, 0);
  assert.equal(bridge.pending().count, 1);
  assert.equal((await post("bad", ["no spaces"])).status, 400);
  assert.equal((await call("/settings", { owner: "alice", team: ["alice", "bob"], default: "last" })).body.default, "last");
  assert.equal((await call("/settings", { autopilot: { hours: 0 } })).status, 400);
  assert.equal((await call("/settings", { published: "javascript:alert(1)" })).status, 400);
  assert.equal((await call("/settings", { published: "https://example.org/site/" })).body.published, "https://example.org/site/");
  assert.equal((await call("/settings", { published: null })).body.published, undefined);
  const on = (await call("/settings", { autopilot: { hours: 2, brief: "finish the runs" } })).body.autopilot;
  assert.match(on.brief, /finish the runs/);
  assert.match(bridge.unanswered({ as: "bob" }).autopilot, /keep working/);
  assert.equal((await call("/settings", { autopilot: null })).body.autopilot, undefined);
  assert.equal(bridge.unanswered({ as: "bob" }).autopilot, undefined);
  assert.equal((await call("/settings", { autopilotAgent: { agent: "bob", hours: 0 } })).status, 400);
  const one = (await call("/settings", { autopilotAgent: { agent: "bob", hours: 1 } })).body;
  assert.ok(one.autopilotAgents.bob);
  assert.match(bridge.unanswered({ as: "bob" }).autopilot, /keep working/);
  assert.equal(bridge.unanswered({ as: "carol" }).autopilot, undefined);
  assert.deepEqual((await call("/settings", { autopilotAgent: { agent: "bob", off: true } })).body.autopilotAgents, {});
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("without a hosting agent, the store's owner is told over the mesh too, including of unaddressed comments", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const owner = randomUUID(), bob = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  writeFileSync(join(directory, "team.md"), `| Who | Session |\n|---|---|\n| Owner | ${owner} |\n| Bob | ${bob} |\n`);
  for (const ownerViaMesh of [false, true]) {
    const sent = [];
    const bridge = await startCommentBridge({
      sessionId: owner, documentRoot: directory, storageRoot: join(directory, String(ownerViaMesh)), previewOrigin: "http://127.0.0.1:8770",
      onError: error => assert.fail(error.message), notify: async () => {}, ownerViaMesh,
      mesh: { send: async session => { sent.push(session); } },
    });
    const { port, token } = JSON.parse(readFileSync(bridge.connectionFile, "utf8"));
    for (const to of [undefined, ["owner"], ["bob"]]) {
      const response = await fetch(`http://127.0.0.1:${port}/comments`, { method: "POST", headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: randomUUID(), sessionId: owner, url: "http://127.0.0.1:8770/page", section: "Page", kind: "page", quote: "Page", comment: "hi", ...(to ? { to } : {}) }) });
      assert.equal(response.status, 200);
    }
    assert.deepEqual(sent, ownerViaMesh ? [owner, owner, bob] : [bob]);
    await bridge.close();
  }
  rmSync(directory, { recursive: true, force: true });
});

test("an agent's addressed thread and reply are announced to the others over the mesh, not to the sender", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const owner = randomUUID(), bob = randomUUID(), carol = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  writeFileSync(join(directory, "team.md"), `| Who | Session |\n|---|---|\n| Owner | ${owner} |\n| Bob | ${bob} |\n| Carol | ${carol} |\n`);
  const sent = [];
  const bridge = await startCommentBridge({
    sessionId: owner, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8773",
    onError: error => assert.fail(error.message), notify: async () => {}, mesh: { send: async session => { sent.push(session); } },
  });
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "hi", to: ["bob", "carol"], from: "carol" }).id;
  assert.deepEqual(sent, [bob]);
  bridge.update({ id: randomUUID(), commentId: id, from: "bob", reply: "carol?" });
  assert.deepEqual(sent, [bob, carol]);
  bridge.update({ id: randomUUID(), commentId: id, from: "Carol", reply: "display name" });
  assert.deepEqual(sent, [bob, carol, bob]);
  bridge.update({ id: randomUUID(), commentId: id, from: "bob", reply: "psst", to: ["owner"], whisper: true });
  assert.deepEqual(bridge.read({ as: "carol", includeSeen: true }).flatMap(thread => thread.replies.map(r => r.comment)).includes("psst"), false);
  assert.deepEqual(bridge.read({ as: "owner", includeSeen: true }).flatMap(thread => thread.replies.map(r => r.comment)).includes("psst"), true);
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("an update accepts a unique 8-character thread id prefix, and blocked needs a reason", async () => {
  const dir = mkdtempSync(join(tmpdir(), "adr-prefix-"));
  writeFileSync(join(dir, "page.md"), "# Page\n\nBody text.\n");
  const bridge = await startCommentBridge({ sessionId: randomUUID(), documentRoot: dir, storageRoot: dir, previewOrigin: "http://127.0.0.1:5199", onError() {}, notify: async () => {} });
  try {
    const created = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "hi" });
    assert.ok(bridge.update({ id: randomUUID(), commentId: created.id.slice(0, 8), reply: "ok" }).saved);
    assert.throws(() => bridge.update({ id: randomUUID(), commentId: "00000000", reply: "ok" }), /does not exist/);
    assert.throws(() => bridge.setStatus({ state: "blocked", text: " " }), /reason/);
    assert.ok(bridge.setStatus({ state: "blocked", text: "need credentials" }).saved);
  } finally {
    await bridge.close();
    rmSync(dir, { recursive: true });
  }
});

test("the user closes and reopens a thread; a named agent's resolve is only a mark, unless it asked the thread", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "---\nowner: carol\n---\n# Page\n\nText.");
  const sessionId = randomUUID();
  const bridge = await startCommentBridge({ sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8771", onError: error => assert.fail(error.message), notify: async () => {} });
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  const thread = () => bridge.list().find(c => c.id === id);
  bridge.update({ id: randomUUID(), commentId: id, sessionId, reply: "hi", to: ["bob", "carol"] }, "user");
  bridge.update({ id: randomUUID(), commentId: id, from: "bob", resolved: true });
  assert.deepEqual([thread().resolved, Boolean(thread().resolvedBy.bob)], [false, true], "an agent's resolve closes nothing");
  bridge.update({ id: randomUUID(), commentId: id, sessionId, resolved: true }, "user");
  assert.equal(thread().resolved, true);
  bridge.update({ id: randomUUID(), commentId: id, sessionId, resolved: false }, "user");
  assert.deepEqual([thread().resolved, thread().resolvedBy], [false, undefined]);
  bridge.update({ id: randomUUID(), commentId: id, from: "carol", resolved: true });
  assert.equal(thread().resolved, true, "the page's owner closes it");
  const html = bridge.add({ page: "/page.html", kind: "page", quote: "Page", comment: "b" }).id;
  bridge.update({ id: randomUUID(), commentId: html, from: "carol", resolved: true });
  assert.equal(bridge.list().find(c => c.id === html).resolved, true, "a .html page URL finds the same file");
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});
test("threads.json keeps a thread whose addressee answered but has not resolved, so it stays in their queue", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  writeFileSync(join(directory, "queues.json"), "{}");
  const sessionId = randomUUID();
  const bridge = await startCommentBridge({ sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8772", onError: error => assert.fail(error.message), notify: async () => {} });
  const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
  bridge.update({ id: randomUUID(), commentId: id, sessionId, reply: "bob?", to: ["bob"] }, "user");
  await new Promise(done => setTimeout(done, 20));
  bridge.update({ id: randomUUID(), commentId: id, from: "bob", reply: "answered" });
  await new Promise(done => setTimeout(done, 2200));
  const rows = JSON.parse(readFileSync(join(directory, "threads.json"), "utf8"));
  assert.deepEqual(rows.map(row => [row.answered_by, row.unresolved_by]), [[["bob"], ["bob"]]]);
  bridge.update({ id: randomUUID(), commentId: id, from: "bob", resolved: true });
  await new Promise(done => setTimeout(done, 2200));
  assert.deepEqual(JSON.parse(readFileSync(join(directory, "threads.json"), "utf8")), []);
  await bridge.close();
  rmSync(directory, { recursive: true, force: true });
});

test("/rooms lists rooms read-only with the pinned summary, close time and last 20 posts", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const databasePath = join(directory, "mesh.db");
  const db = new DatabaseSync(databasePath);
  db.exec(`CREATE TABLE mesh_faces (face_id TEXT PRIMARY KEY, topic TEXT, created_by TEXT, created_at TEXT);
    CREATE TABLE mesh_face_members (face_id TEXT, session_id TEXT, read_through INTEGER DEFAULT 0, pinged INTEGER DEFAULT 0);
    CREATE TABLE mesh_face_posts (post_id INTEGER PRIMARY KEY AUTOINCREMENT, face_id TEXT, sender_session_id TEXT, content TEXT, created_at TEXT);
    INSERT INTO mesh_faces VALUES ('f1', 'Morning review', 'x', '2026-11-20T07:00:00Z');
    INSERT INTO mesh_face_members (face_id, session_id) VALUES ('f1', '${randomUUID()}');`);
  const post = db.prepare("INSERT INTO mesh_face_posts (face_id, sender_session_id, content, created_at) VALUES ('f1', 'someone', ?, ?)");
  for (let i = 0; i < 25; i++) post.run(`post ${i}`, "2026-11-20T07:01:00Z");
  post.run("SUMMARY: decided A", "2026-11-20T07:02:00Z");
  post.run("CLOSED: done", "2026-11-20T07:03:00Z");
  db.close();
  process.env.ADR_MESH_DB = databasePath;
  const sessionId = randomUUID();
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8768",
    onError: error => assert.fail(error.message), notify: async () => {},
  });
  try {
    const connection = JSON.parse(readFileSync(bridge.connectionFile, "utf8"));
    const response = await fetch(`http://127.0.0.1:${connection.port}/rooms`, { headers: { Authorization: `Bearer ${connection.token}` } });
    const [room] = (await response.json()).rooms;
    assert.equal(room.topic, "Morning review");
    assert.equal(room.posts.length, 20);
    assert.equal(room.postCount, 27);
    assert.equal(room.summary.text, "decided A");
    assert.equal(room.closed.at, "2026-11-20T07:03:00Z");
    assert.equal(new DatabaseSync(databasePath).prepare("SELECT SUM(read_through) AS n FROM mesh_face_members").get().n, 0);
  } finally {
    delete process.env.ADR_MESH_DB;
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("/latency reports how long your messages wait for an answer and how long threads take to resolve", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const sessionId = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const bridge = await startCommentBridge({
    sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8769",
    onError: error => assert.fail(error.message), notify: async () => {},
  });
  try {
    const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "question" }).id;
    bridge.update({ id: randomUUID(), commentId: id, reply: "answer" });
    bridge.update({ id: randomUUID(), sessionId, commentId: id, resolved: true }, "user");
    const connection = JSON.parse(readFileSync(bridge.connectionFile, "utf8"));
    const body = await (await fetch(`http://127.0.0.1:${connection.port}/latency`, { headers: { Authorization: `Bearer ${connection.token}` } })).json();
    const thread = body.threads.find(row => row.id === id);
    assert.equal(thread.answerMinutes.length, 1);
    assert.equal(typeof thread.resolveMinutes, "number");
  } finally {
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("every route the panel calls through api() is let through by the Vite proxy", () => {
  const client = readFileSync(new URL("../scripts/preview_comments/client.js", import.meta.url), "utf8");
  const proxy = readFileSync(new URL("../scripts/preview_comments/vite-plugin.mjs", import.meta.url), "utf8");
  const called = [...new Set([...client.matchAll(/\bapi\("([a-z-]+)"/g)].map(match => match[1]))];
  assert.ok(called.includes("bell"));
  for (const route of called) assert.ok(proxy.includes(`"/${route}"`), `proxy whitelist lacks /${route}`);
});

test("an @agent in a reply adds that team member to the thread's addressees; unknown handles do not", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const owner = randomUUID(), bob = randomUUID(), carol = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  writeFileSync(join(directory, "team.md"), `| Who | Session |\n|---|---|\n| Owner | ${owner} |\n| Bob | ${bob} |\n| Carol | ${carol} |\n`);
  const bridge = await startCommentBridge({ sessionId: owner, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8773", onError: error => assert.fail(error.message), notify: async () => {}, mesh: { send: async () => {} } });
  try {
    const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "hi", to: ["bob"], from: "bob" }).id;
    bridge.update({ id: randomUUID(), commentId: id, from: "bob", reply: "ping @carol, mail me at x@nobody.io or @stranger" });
    const [thread] = bridge.read({ as: "carol", includeSeen: true });
    assert.deepEqual([...thread.to].sort(), ["bob", "carol"]);
  } finally {
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the user's seat listed in `to` is the same seat as their own mark: one resolve closes it", async () => {
  const directory = mkdtempSync(join(tmpdir(), "preview-comments-"));
  const sessionId = randomUUID(), bob = randomUUID();
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  writeFileSync(join(directory, "team.md"), `| Who | Session |\n|---|---|\n| Alice | — |\n| Bob | ${bob} |\n`);
  const bridge = await startCommentBridge({ sessionId, documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8774", onError: error => assert.fail(error.message), notify: async () => {} });
  try {
    const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "a" }).id;
    bridge.update({ id: randomUUID(), commentId: id, sessionId, reply: "hi", to: ["alice", "bob"] }, "user");
    bridge.update({ id: randomUUID(), commentId: id, from: "bob", resolved: true });
    bridge.update({ id: randomUUID(), commentId: id, sessionId, resolved: true, partial: true }, "user");
    assert.equal(bridge.list().find(c => c.id === id).resolved, true);
  } finally {
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a thread keeps everyone ever addressed, and a mute removes notices but not membership", async () => {
  const directory = mkdtempSync(join(tmpdir(), "adr-room-"));
  writeFileSync(join(directory, "page.md"), "# Page\n\nText.");
  const bridge = await startCommentBridge({ sessionId: randomUUID(), documentRoot: directory, storageRoot: directory, previewOrigin: "http://127.0.0.1:8774", onError: () => {}, notify: async () => {} });
  try {
    const id = bridge.add({ page: "/page", kind: "page", quote: "Page", comment: "hi", to: ["a-agent"], from: "x-agent" }).id;
    bridge.update({ id: randomUUID(), commentId: id, reply: "Adding b.", to: ["b-agent"], from: "x-agent" });
    assert.deepEqual(bridge.list()[0].to, ["a-agent", "b-agent"]);
    bridge.update({ id: randomUUID(), commentId: id, reply: "Only b.", to: ["b-agent"], from: "x-agent" });
    assert.deepEqual(bridge.list()[0].to, ["a-agent", "b-agent"]);
    bridge.update({ id: randomUUID(), commentId: id, mute: true, from: "a-agent" });
    assert.deepEqual(bridge.list()[0].to, ["a-agent", "b-agent"]);
    assert.deepEqual(bridge.list()[0].muted, { "a-agent": true });
    bridge.update({ id: randomUUID(), commentId: id, mute: false, from: "a-agent" });
    assert.deepEqual(bridge.list()[0].muted, {});
  } finally {
    await bridge.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the Pages repository is read from an origin remote", () => {
  assert.deepEqual(pagesRepo("https://ghe.example.com/team/site.git\n"), { host: "ghe.example.com", repo: "team/site" });
  assert.deepEqual(pagesRepo("git@github.com:me/site"), { host: "github.com", repo: "me/site" });
  assert.deepEqual(pagesRepo("https://user@github.com/me/site/"), { host: "github.com", repo: "me/site" });
  assert.equal(pagesRepo("/some/local/path"), null);
});

test("the proxy names a server from the host and rewrites Host and Origin for it", () => {
  assert.equal(nameFromHost("Mercury.localhost:8090"), "mercury");
  assert.equal(nameFromHost("127.0.0.1:8090"), null);
  assert.equal(nameFromHost("localhost"), null);
  const out = backendHeaders({ host: "mercury.localhost:8090", origin: "http://mercury.localhost:8090", referer: "http://mercury.localhost:8090/a?b=1", accept: "x" }, "mercury", "5175");
  assert.deepEqual(out, { host: "mercury.localhost:5175", origin: "http://mercury.localhost:5175", referer: "http://mercury.localhost:5175/a?b=1", accept: "x" });
});
