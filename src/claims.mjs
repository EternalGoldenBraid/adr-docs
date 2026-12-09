import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync } from "node:fs";
import { basename, join } from "node:path";
import { readRoster, resolveName } from "./roster.mjs";

// Events are append-only lines in <site>/.events/<page stem>.jsonl:
// {at, item, by, type: claim|plan|blocked|done|abandoned, est?, note?}
export const EVENT_TYPES = ["claim", "plan", "blocked", "done", "abandoned"];
export const DEFAULT_ESTIMATE_MIN = 60;

const eventsDir = root => join(root, ".events");

export function readEvents(root) {
  const dir = eventsDir(root);
  if (!existsSync(dir)) return [];
  const events = [];
  for (const name of readdirSync(dir).filter(n => n.endsWith(".jsonl")).sort()) {
    for (const line of readFileSync(join(dir, name), "utf8").split("\n")) {
      if (!line.trim()) continue;
      try { events.push({ page: basename(name, ".jsonl"), ...JSON.parse(line) }); } catch { /* a torn line is skipped */ }
    }
  }
  return events;
}

// State of one item after its events: null when never claimed, "done" when finished.
export function claimState(events) {
  let state = null;
  for (const e of events) {
    if (e.type === "claim") state = { by: e.by, at: e.at, est: e.est ?? DEFAULT_ESTIMATE_MIN, plan: "", blocked: "" };
    else if (e.type === "done") return "done";
    else if (e.type === "abandoned") state = null;
    else if (state && e.by === state.by) {
      if (e.type === "plan") { state.plan = e.note ?? ""; if (e.est) state.est = e.est; }
      if (e.type === "blocked") state.blocked = e.note ?? "";
    }
  }
  return state;
}

export const expired = (claim, now) => now - Date.parse(claim.at) > claim.est * 60000;

// Folds events into queue lists; with no events the lists come back untouched.
export function foldClaims(items, events, now = Date.now()) {
  if (!events.length) return items;
  const group = new Map();
  for (const e of events) {
    const key = `${e.page}/${e.item}`;
    group.set(key, [...(group.get(key) ?? []), e]);
  }
  const out = Object.fromEntries(Object.keys(items).map(who => [who, []]));
  for (const [who, list] of Object.entries(items)) {
    for (const item of list) {
      const state = claimState(group.get(`${item.page}/${item.id}`) ?? []);
      if (state === "done") continue;
      if (!state) { out[who].push(item); continue; }
      const claim = { by: state.by, at: state.at, est: state.est, plan: state.plan, blocked: state.blocked, expired: expired(state, now) };
      (out[state.by] ??= []).push({ ...item, claim });
    }
  }
  return out;
}

// Claims past their own estimate with no later event.
export const escalations = (queues, now = Date.now()) =>
  Object.values(queues).flat().filter(i => i.claim && expired(i.claim, now)).map(i => ({ item: i.id, page: i.page, by: i.claim.by, at: i.claim.at, est: i.claim.est }));

// A directory lock (mkdir is atomic) serialises claimers on one page.
function withLock(root, page, fn) {
  const dir = eventsDir(root);
  mkdirSync(dir, { recursive: true });
  const lock = join(dir, `${page}.lock`);
  for (let tries = 0; ; tries++) {
    try { mkdirSync(lock); break; } catch (error) {
      if (error.code !== "EEXIST" || tries > 50) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  try { return fn(); } finally { rmdirSync(lock); }
}

export function recordEvent(root, { page, item, by, type, est, note, now = Date.now() }) {
  if (!EVENT_TYPES.includes(type)) throw new Error(`unknown event type ${type}`);
  // The team page is the list of names; with one, a claim by anyone else is a typo.
  const rows = readRoster(root);
  if (rows.length) {
    const seat = resolveName(rows, by);
    if (!seat) return { ok: false, reason: `'${by}' is not on the team page (${rows.map(row => row.slug).join(", ")})` };
    by = seat;
  }
  return withLock(root, page, () => {
    const mine = readEvents(root).filter(e => e.page === page && e.item === item);
    const state = claimState(mine);
    if (state === "done") return { ok: false, reason: "item is done" };
    if (type === "claim" && state && state.by !== by && !expired(state, now)) return { ok: false, reason: `claimed by ${state.by}` };
    if (type !== "claim" && (!state || state.by !== by)) return { ok: false, reason: state ? `claimed by ${state.by}` : "not claimed" };
    const event = { at: new Date(now).toISOString(), item, by, type, ...(est ? { est } : {}), ...(note ? { note } : {}) };
    appendFileSync(join(eventsDir(root), `${page}.jsonl`), JSON.stringify(event) + "\n");
    return { ok: true, event };
  });
}
