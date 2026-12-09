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

test("adr check: hard rules fail only on staged pages, soft ones warn, a vote is asked for only when required", async () => {
  const { checkSite } = await import("../src/check.mjs");
  const root = site();
  writeFileSync(join(root, "experiments", "ok.md"), page('date: 2026-12-01\nstatus: running\nquestion: "q"\nowner: ada\ncard:\n  gist: "g"\n  tests:\n    - {id: a, doer: ada, rank: 1, name: "A", state: planned, date: 2026-12-07}'));
  writeFileSync(join(root, "experiments", "bad.md"), page('date: 2026-12-01\nstatus: done\nquestion: "q"\nowner: ghost\ncard:\n  gist: "g"\n  tests:\n    - {name: "no id", state: done}'));
  writeFileSync(join(root, "experiments", "ask.md"), page('date: 2026-12-01\nstatus: running\nquestion: "q"\nowner: bob\nvote: required\ncard:\n  gist: "g"\n  tests:\n    - {id: z, doer: bob, rank: 1, name: "Z", state: planned, date: 2026-12-07}'));
  const today = new Date("2026-12-07T10:00:00Z");
  const loose = checkSite(root, { today });
  assert.equal(loose.errors.length, 0);
  assert.ok(loose.warnings.some(w => /bad\.md: missing verdict/.test(w)) && loose.warnings.some(w => /ghost/.test(w)));
  assert.ok(loose.warnings.some(w => /ask\.md: asks for a vote/.test(w)) && !loose.warnings.some(w => /ok\.md/.test(w)));
  const staged = checkSite(root, { today, staged: new Set(["experiments/bad.md"]) });
  assert.ok(staged.errors.every(e => /bad\.md/.test(e)) && staged.errors.length >= 3);
});

test("claims: a name must be on the team page when the site has one", async () => {
  const { recordEvent } = await import("../src/claims.mjs");
  const root = mkdtempSync(join(tmpdir(), "adr-claim-team-"));
  writeFileSync(join(root, "team.md"), "| Who | Session |\n| --- | --- |\n| ada | `11111111-1111-1111-1111-111111111111` |\n");
  assert.match(recordEvent(root, { page: "p", item: "i", by: "adaa", type: "claim" }).reason, /not on the team page/);
  assert.ok(recordEvent(root, { page: "p", item: "i", by: "ada", type: "claim" }).ok);
});

test("claims: a past name from the Formerly column resolves to the current seat", async () => {
  const { recordEvent, readEvents } = await import("../src/claims.mjs");
  const root = mkdtempSync(join(tmpdir(), "adr-claim-aka-"));
  writeFileSync(join(root, "team.md"), "| Who | Session | Formerly |\n| --- | --- | --- |\n| site-manager | `11111111-1111-1111-1111-111111111111` | old-manager, Boss |\n");
  assert.ok(recordEvent(root, { page: "p", item: "i", by: "old-manager", type: "claim" }).ok);
  assert.equal(readEvents(root)[0].by, "site-manager");
});
