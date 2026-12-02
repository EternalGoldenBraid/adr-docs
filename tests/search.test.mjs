import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { searchPages } from "../src/search.mjs";

function site() {
  const root = mkdtempSync(join(tmpdir(), "adr-search-"));
  mkdirSync(join(root, "a"));
  writeFileSync(join(root, "index.md"), "# Home\nneedle at root\n");
  writeFileSync(join(root, "a", "index.md"), "# A\nNeedle in a\n");
  writeFileSync(join(root, "a", "b.md"), "---\nparent: a/index\n---\n# B\nneedle in b\n");
  writeFileSync(join(root, "a", "c.md"), "---\nparent: a/b\n---\n# C\nneedle in c\n");
  return root;
}
const pagesOf = result => [...new Set(result.hits.map(hit => hit.link))];

test("search is smart-case, scopes by depth below and levels up", () => {
  const root = site();
  assert.equal(searchPages(root, { pattern: "needle" }).hits.length, 4);
  assert.equal(searchPages(root, { pattern: "Needle" }).hits.length, 1);
  assert.equal(searchPages(root, { pattern: "needle", caseSensitive: true }).hits.length, 3);
  assert.deepEqual(pagesOf(searchPages(root, { pattern: "needle", from: "/a/b", down: 0 })), ["/a/b"]);
  assert.deepEqual(pagesOf(searchPages(root, { pattern: "needle", from: "/a/b", down: 1 })), ["/a/b", "/a/c"]);
  assert.deepEqual(pagesOf(searchPages(root, { pattern: "needle", from: "/a/b", down: 0, up: 1 })), ["/a/", "/a/b"]);
  assert.deepEqual(pagesOf(searchPages(root, { pattern: "needle", from: "/a/c", down: 0, up: -1 })), ["/", "/a/", "/a/b", "/a/c"]);
  assert.throws(() => searchPages(root, { pattern: "(" }));
});

test("group-by: status nests tickets under virtual status groups", async () => {
  const { readPageTree } = await import("../src/page-tree.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const root = mkdtempSync(tmpdir() + "/grp-");
  mkdirSync(root + "/workstreams");
  writeFileSync(root + "/index.md", "# Home\n");
  writeFileSync(root + "/workstreams/index.md", "---\ngroup-by: status\n---\n# WS\n");
  writeFileSync(root + "/workstreams/a.md", "---\nstatus: Done\n---\n# A\n");
  writeFileSync(root + "/workstreams/b.md", "---\nstatus: active\n---\n# B\n");
  const pages = readPageTree(root);
  const by = Object.fromEntries(pages.map(p => [p.slug, p]));
  assert.equal(by["workstreams/a"].parent, "workstreams/index#done");
  assert.equal(by["workstreams/index#active"].parent, "workstreams/index");
  assert.equal(by["workstreams/index#active"].link, "/workstreams/#active");
  assert.equal(readPageTree(root, { grouped: false }).length, 4);
});

test("the team page table is the roster", async () => {
  const { readRoster } = await import("../src/roster.mjs");
  const root = mkdtempSync(join(tmpdir(), "roster-"));
  writeFileSync(join(root, "index.md"), "# Home\n");
  writeFileSync(join(root, "team.md"), "# Team\n\n| Who | Role | Machine | Session | Harness | Working on |\n|---|---|---|---|---|---|\n| Alice | Lead | | | | |\n| GPU agent | Builder | gpu-box | `28588d53-1116-45c0-947d-69fc9bc1c727` | copilot | Run 7 |\n");
  const roster = readRoster(root);
  assert.equal(roster.length, 2);
  assert.deepEqual(roster[1], { name: "GPU agent", slug: "gpu-agent", role: "Builder", machine: "gpu-box", harness: "copilot", work: "Run 7", topic: "", reportsTo: "", session: "28588d53-1116-45c0-947d-69fc9bc1c727" });
  assert.equal(roster[0].session, "");
});

test("tickets order by priority within a status", async () => {
  const { readBoard } = await import("../src/workstreams.mjs");
  const dir = mkdtempSync(join(tmpdir(), "board-"));
  const ticket = (name, extra) => writeFileSync(join(dir, name + ".md"), `---\ntitle: ${name}\nstatus: queued\n${extra}---\n`);
  ticket("a-none", "");
  ticket("b-second", "priority: 2\n");
  ticket("c-first", "priority: 1\nmachine: gpu\n");
  const { items } = readBoard(dir);
  assert.deepEqual(items.map(i => i.id), ["c-first", "b-second", "a-none"]);
  assert.equal(items[0].machine, "gpu");
});

test("addToRoster creates the team page, adds a row once per session and keeps a hand-made table's columns", async () => {
  const { addToRoster, readRoster } = await import("../src/roster.mjs");
  const root = mkdtempSync(join(tmpdir(), "roster-add-"));
  const a = "00f3d796-4b1e-43ca-a783-38e49d5f2bc8", b = "11111111-4b1e-43ca-a783-38e49d5f2bc8";
  addToRoster(root, { name: "Local agents", session: a, role: "owner" });
  addToRoster(root, { name: "Second", session: b });
  addToRoster(root, { name: "Local agents", session: a, role: "site owner" });
  assert.deepEqual(readRoster(root).map(row => [row.slug, row.role]), [["local-agents", "site owner"], ["second", ""]]);
  writeFileSync(join(root, "team.md"), "| Who | Machine | Session |\n|---|---|---|\n| x | pc | `22222222-4b1e-43ca-a783-38e49d5f2bc8` |\n");
  addToRoster(root, { name: "y", session: "33333333-4b1e-43ca-a783-38e49d5f2bc8", role: "ignored" });
  assert.equal(readRoster(root).length, 2);
  assert.throws(() => addToRoster(root, { name: "z", session: "nope" }), /UUID/);
});

test("the roster keys a row by machine and session; humans have no session; remove takes a row off", async () => {
  const { addToRoster, removeFromRoster, readRoster } = await import("../src/roster.mjs");
  const root = mkdtempSync(join(tmpdir(), "roster-key-"));
  const id = "00f3d796-4b1e-43ca-a783-38e49d5f2bc8";
  addToRoster(root, { name: "Lead" });
  addToRoster(root, { name: "Gpu agent", session: id, machine: "gpu" });
  addToRoster(root, { name: "Gpu agent", session: id, machine: "gpu", role: "ingest" });
  addToRoster(root, { name: "Gpu agent copy", session: id, machine: "laptop" });
  assert.deepEqual(readRoster(root).map(row => [row.slug, row.machine, row.role]), [["lead", "", ""], ["gpu-agent", "gpu", "ingest"], ["gpu-agent-copy", "laptop", ""]]);
  assert.equal(removeFromRoster(root, { session: id, machine: "gpu" }).removed, 1);
  assert.equal(removeFromRoster(root, { name: "Lead" }).removed, 1);
  assert.deepEqual(readRoster(root).map(row => row.slug), ["gpu-agent-copy"]);
});
