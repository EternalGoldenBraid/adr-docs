import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildQueues, cardTests, queuesText } from "../src/queues.mjs";

const page = (front, body = "# t\n") => `---\n${front}\n---\n\n${body}`;
const site = () => {
  const root = mkdtempSync(join(tmpdir(), "adr-queues-"));
  mkdirSync(join(root, "experiments"));
  writeFileSync(join(root, "team.md"), "# Team\n\n| Who | Session |\n|---|---|\n| Nicklas | |\n| Ada | 11111111-1111-1111-1111-111111111111 |\n| Bob | 22222222-2222-2222-2222-222222222222 |\n");
  return root;
};

test("card tests read one-line flow maps with lists, quotes and numbers", () => {
  const tests = cardTests(page('card:\n  gist: "x"\n  tests:\n    - {id: a, doer: ada, rank: 2, name: "Do: it, now", state: planned, after: [b, p/c]}\n    - {id: b, doer: bob, state: done}'));
  assert.deepEqual(tests, [{ id: "a", doer: "ada", rank: 2, name: "Do: it, now", state: "planned", after: ["b", "p/c"] }, { id: "b", doer: "bob", state: "done" }]);
});

test("a queue holds the open tests by rank, waits on unfinished tests, thread items and a close item; empty queues are listed", () => {
  const root = site();
  writeFileSync(join(root, "experiments", "e1.md"), page('status: running\nowner: ada\ncard:\n  tests:\n    - {id: t2, doer: ada, rank: 2, name: "Second", state: planned, after: [t3]}\n    - {id: t1, doer: ada, rank: 1, name: "First", state: running}\n    - {id: t3, doer: bob, rank: 1, name: "Third", state: planned}\n    - {id: t4, doer: bob, rank: 3, name: "Gone", state: done}'));
  writeFileSync(join(root, "experiments", "e2.md"), page('status: review\nowner: bob\ncard:\n  tests:\n    - {id: u1, doer: bob, name: "Over", state: done}'));
  const threads = [{ id: "abcdef123456", page: "/experiments/e1", addressees: ["bob"], answered_by: [], unresolved_by: ["bob"], at: "2026-11-20T10:00:00Z" }];
  const queues = buildQueues(root, { threads });
  assert.deepEqual(queues.ada.map(i => [i.id, i.waits]), [["t1", []], ["t2", ["t3"]]]);
  assert.deepEqual(queues.bob.map(i => i.id), ["thread-abcdef12", "close-e2", "t3"]);
  assert.deepEqual(Object.keys(queues), ["ada", "bob"]);
  assert.match(queuesText(queues), /^\{\n"ada":\[\n\{"rank": 1, "test": "First"/);
});

test("claims: no events leave the queue untouched; a claim moves the item to the claimer; done removes it; the second claimer is refused until the first expires", async () => {
  const { recordEvent, escalations } = await import("../src/claims.mjs");
  const root = site();
  writeFileSync(join(root, "experiments", "e1.md"), page('status: running\nowner: ada\ncard:\n  tests:\n    - {id: t1, doer: ada, rank: 1, name: "First", state: planned}\n    - {id: t2, doer: ada, rank: 2, name: "Second", state: planned}'));
  const before = queuesText(buildQueues(root, { threads: [] }));
  const t0 = Date.parse("2026-12-07T08:00:00Z");
  assert.ok(recordEvent(root, { page: "e1", item: "t1", by: "bob", type: "claim", est: 30, now: t0 }).ok);
  assert.equal(recordEvent(root, { page: "e1", item: "t1", by: "ada", type: "claim", now: t0 + 60000 }).ok, false);
  assert.equal(recordEvent(root, { page: "e1", item: "t1", by: "ada", type: "done", now: t0 + 60000 }).ok, false);
  let queues = buildQueues(root, { threads: [], now: t0 + 60000 });
  assert.deepEqual(queues.bob.map(i => [i.id, i.claim.by, i.claim.expired]), [["t1", "bob", false]]);
  assert.deepEqual(queues.ada.map(i => i.id), ["t2"]);
  queues = buildQueues(root, { threads: [], now: t0 + 31 * 60000 });
  assert.deepEqual(escalations(queues, t0 + 31 * 60000).map(e => [e.item, e.by]), [["t1", "bob"]]);
  assert.ok(recordEvent(root, { page: "e1", item: "t1", by: "ada", type: "claim", now: t0 + 31 * 60000 }).ok);
  assert.ok(recordEvent(root, { page: "e1", item: "t1", by: "ada", type: "done", now: t0 + 32 * 60000 }).ok);
  assert.deepEqual(buildQueues(root, { threads: [] }).ada.map(i => i.id), ["t2"]);
  assert.equal(Object.values(buildQueues(root, { threads: [] })).flat().some(i => i.id === "t1"), false);
  assert.notEqual(before, "");
  assert.equal(queuesText(buildQueues(root, { threads: [], events: [] })), before);
});

test("an unvoted ticket is held only when it asks for a vote", () => {
  const root = site();
  const card = '\ncard:\n  tests:\n    - {id: t1, doer: ada, rank: 1, name: "First", state: planned}';
  writeFileSync(join(root, "experiments", "e1.md"), page(`status: planned\nowner: ada${card}`));
  writeFileSync(join(root, "experiments", "e2.md"), page(`status: planned\nvote: required\nowner: ada${card.replace("t1", "t2")}`));
  const held = Object.fromEntries(buildQueues(root, { threads: [] }).ada.map(i => [i.id, i.held]));
  assert.deepEqual(held, { t1: "", t2: "vote requested" });
});
