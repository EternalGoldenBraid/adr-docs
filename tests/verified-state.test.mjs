import assert from "node:assert/strict";
import test from "node:test";
import { deriveState, disagrees } from "../src/verified-state.mjs";

const ev = (type, timestamp, data = {}, id = `${type}-${timestamp}`) => JSON.stringify({ type, timestamp, id, data });
const now = Date.parse("2026-11-20T10:00:00Z");

test("an open turn with a running tool is working, and noise events are ignored", () => {
  const state = deriveState([ev("assistant.turn_start", "2026-11-20T09:59:50Z"), ev("tool.execution_start", "2026-11-20T09:59:55Z", { toolCallId: "a", toolName: "bash" }), ev("hook.end", "2026-11-20T09:59:59Z")], now);
  assert.equal(state.state, "working");
  assert.equal(state.detail, "tool: bash");
  assert.equal(state.eventType, "tool.execution_start");
});

test("a finished turn is idle, an unanswered permission is asking, a silent open turn is stalled", () => {
  assert.equal(deriveState([ev("assistant.turn_start", "2026-11-20T09:50:00Z"), ev("assistant.turn_end", "2026-11-20T09:50:05Z")], now).state, "idle");
  assert.equal(deriveState([ev("assistant.turn_start", "2026-11-20T09:59:00Z"), ev("permission.requested", "2026-11-20T09:59:30Z", { requestId: "p" })], now).state, "asking");
  assert.equal(deriveState(["{cut", ev("assistant.turn_start", "2026-11-20T09:30:00Z")], now).state, "stalled");
});

test("a claim that contradicts the log is flagged", () => {
  const working = { state: "working", ageMs: 1000 }, idle = { state: "idle", ageMs: 600_000 };
  assert.equal(disagrees("idle", working), true);
  assert.equal(disagrees("running", idle), true);
  assert.equal(disagrees("running", working), false);
});

test("queue items are attributed by id from this interaction only, with the event as proof", () => {
  const items = [{ id: "piadapter", kind: "test", test: "pi adapter" }, { id: "thread-716db4bb", kind: "thread", test: "t" }, { id: "x", kind: "test" }];
  const lines = [
    ev("user.message", "2026-11-20T09:00:00Z", { content: "start piadapter" }),
    ev("assistant.turn_start", "2026-11-20T09:00:01Z"),
    ev("user.message", "2026-11-20T09:59:00Z", { content: "look at thread 716db4bb" }),
    ev("assistant.turn_start", "2026-11-20T09:59:01Z"),
    ev("tool.execution_start", "2026-11-20T09:59:02Z", { toolCallId: "a", toolName: "bash", arguments: { command: "echo 716db4bb-d3db" } }, "evt1"),
  ];
  const { workingOn } = deriveState(lines, now, items);
  assert.deepEqual(workingOn.map(w => w.id), ["thread-716db4bb"]);
  assert.equal(workingOn[0].eventId, "evt1");
});

test("itemTurns maps each item to the first interaction naming it and counts the rest as unmapped", async () => {
  const { itemTurns } = await import("../src/verified-state.mjs");
  const line = (type, id, data) => JSON.stringify({ type, id, timestamp: "2026-11-20T10:00:00Z", data });
  const lines = [
    line("user.message", "e1", { content: "start" }),
    line("user.message", "e2", { content: "please do thread 3b9aec6d now" }),
    line("tool.execution_start", "e3", { toolName: "bash", arguments: { command: "work on harness-field" } }),
  ];
  const result = itemTurns(lines, [{ id: "thread-3b9aec6d", kind: "thread", test: "t" }, { id: "harness-field", test: "h" }, { id: "hash-chain", test: "c" }]);
  assert.deepEqual(result.items.map(row => [row.interaction, row.via]), [[2, "told"], [2, "acted"], [null, undefined]]);
  assert.equal(result.unmapped, 1);
});

test("the chain hash covers the last N event ids and verifies against the log", async () => {
  const { verifyChain, CHAIN_N } = await import("../src/verified-state.mjs");
  const lines = Array.from({ length: 12 }, (_, i) => ev("tool.execution_complete", `2026-11-20T10:00:${String(i).padStart(2, "0")}Z`, {}, `id${i}`));
  const state = deriveState(lines, Date.parse("2026-11-20T10:01:00Z"));
  assert.equal(state.chain.n, CHAIN_N);
  assert.ok(verifyChain(lines, state.chain.hash));
  assert.ok(!verifyChain([...lines, ev("tool.execution_complete", "2026-11-20T10:00:59Z", {}, "later")], state.chain.hash));
});

test("tokens are split over the items an interaction met, and the rest is unattributed", async () => {
  const { tokenUsage } = await import("../src/token-usage.mjs");
  const usage = (input, cacheRead, output, t) => ev("session.usage_record", t, { usage: { inputTokens: input, cacheReadTokens: cacheRead, outputTokens: output, cost: 1 } });
  const lines = [
    usage(10, 0, 5, "2026-11-20T09:00:00Z"),
    ev("user.message", "2026-11-20T09:01:00Z", { content: "Answer thread aaaaaaaa and thread bbbbbbbb" }),
    usage(1000, 900, 100, "2026-11-20T09:02:00Z"),
    usage(1000, 900, 100, "2026-11-20T09:03:00Z"),
    ev("user.message", "2026-11-20T09:04:00Z", { content: "something else" }),
    usage(500, 0, 50, "2026-11-20T09:05:00Z"),
    "{cut",
  ];
  const items = [{ id: "thread-aaaaaaaa", kind: "thread", test: "a" }, { id: "thread-bbbbbbbb", kind: "thread", test: "b" }, { id: "thread-cccccccc", kind: "thread", test: "c" }];
  const result = tokenUsage(lines, items);
  assert.equal(result.total.work, 15 + 400 + 550);
  assert.deepEqual(result.items.map(row => [row.work, row.sharedWith]), [[200, 2], [200, 2], [0, 0]]);
  assert.equal(result.unattributed, 15 + 550);
});

test("the token trend gives velocity over the last window and a series ending now", async () => {
  const { tokenTrend } = await import("../src/token-usage.mjs");
  const now = Date.parse("2026-11-20T12:00:00Z");
  const at = minutes => now - minutes * 60_000;
  const trend = tokenTrend([[at(300), 1000], [at(65), 600], [at(5), 500], [at(1), 500], [at(-5), 9999]], now);
  assert.equal(trend.velocity, 100);
  assert.equal(trend.hourVelocity, 17);
  assert.equal(trend.series.length, 24);
  assert.equal(trend.series.at(-1), 1000);
  assert.equal(trend.series.reduce((a, b) => a + b, 0), 2600);
});
