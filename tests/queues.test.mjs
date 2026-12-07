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
