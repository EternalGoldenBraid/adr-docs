import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { cardTests, frontFields } from "./queues.mjs";
import { readRoster } from "./roster.mjs";

// Checks of experiment pages (experiments/*.md with a `card:` in the front matter). A rule that is `hard` fails the run on a page
// that is staged for commit (or on every page with `strict`); otherwise it is a warning. Rules about one site's own components stay with the site.
export const STATUSES = ["todo", "planned", "running", "review", "done", "abandoned"];
export const TEST_STATES = ["done", "running", "planned", "obsolete"];
export const RESULTS = ["supported", "not-supported", "inconclusive"];
export const CONFIDENCES = ["hypothesis", "confirmed"];
const CHECK_STATS = ["min", "max", "last", "median", "mean"];
const CHECK_OPS = ["<", "<=", ">", ">="];
export const STALE_DAYS = 2;

const frontOf = text => text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";

// The indented `key: value` lines under a top-level `name:` block.
export function blockFields(front, name) {
  const lines = front.split("\n"), start = lines.findIndex(line => line.trim() === `${name}:`);
  if (start < 0) return null;
  const out = {};
  for (const line of lines.slice(start + 1)) {
    if (line && !/^\s/.test(line)) break;
    const m = /^\s+([\w-]+):\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

export function verdictProblem(verdict) {
  if (!verdict) return "verdict must be a block: result, claim, confidence";
  if (!RESULTS.includes(verdict.result)) return `verdict.result must be one of ${RESULTS.join("|")}`;
  if (!String(verdict.claim ?? "").trim()) return "verdict.claim is empty (one line)";
  if (!CONFIDENCES.includes(verdict.confidence)) return `verdict.confidence must be one of ${CONFIDENCES.join("|")}`;
  return null;
}

export function checkPage(text, { rel, stem, roster = null, openThreads = 0, today = new Date() }) {
  const hard = [], soft = [];
  const front = frontFields(text), tests = cardTests(text) ?? [];
  const idea = front.status === "todo";
  const closed = ["done", "abandoned"].includes(front.status);
  const verdict = blockFields(frontOf(text), "verdict");
  const missing = ["date", "status", "question"].filter(key => !front[key]);
  if (closed && !verdict && !front.verdict) missing.push("verdict");
  if (missing.length) hard.push(`${rel}: missing ${missing.join(", ")}`);
  if (front.status && !STATUSES.includes(front.status)) hard.push(`${rel}: status '${front.status}' not in ${STATUSES.join("|")}`);
  if (front.date && !/^\d{4}-\d\d-\d\d$/.test(front.date)) hard.push(`${rel}: date '${front.date}' is not YYYY-MM-DD`);
  if (closed && !/^## What we learned\s*$/m.test(text)) soft.push(`${rel}: ${front.status} needs a '## What we learned' section`);
  const body = /Status: \*\*(\w+)\*\*/.exec(text);
  if (body && closed && body[1] !== front.status) soft.push(`${rel}: body says Status **${body[1]}**, front matter says ${front.status}`);
  if (!front.owner && !idea) hard.push(`${rel}: missing owner (one agent name)`);
  else if (front.owner && typeof front.owner !== "string") hard.push(`${rel}: owner must be a single name`);
  else if (front.owner && roster?.size && !roster.has(front.owner)) hard.push(`${rel}: owner '${front.owner}' is not on the team page`);
  if ("participants" in front && !Array.isArray(front.participants)) hard.push(`${rel}: participants must be a list: [name, name]`);
  else if (roster?.size) for (const name of front.participants ?? []) if (!roster.has(name)) hard.push(`${rel}: participant '${name}' is not on the team page`);
  const hasCard = /^card:/m.test(frontOf(text));
  if (!hasCard && !idea) hard.push(`${rel}: no card: block (add tests with ids)`);
  if (!idea && !/^ {2}gist:\s*\S/m.test(frontOf(text))) hard.push(`${rel}: card has no gist (one line: what this page is for)`);
  for (const t of tests) {
    if (!t.id) hard.push(`${rel}: test '${t.name}' has no id`);
    if (["planned", "running"].includes(t.state) && !(t.doer && t.rank)) soft.push(`${rel}: test '${t.name}' has no doer or rank (its place in an agent's queue)`);
    if (!TEST_STATES.includes(t.state)) soft.push(`${rel}: test '${t.name}' has state '${t.state}', not ${TEST_STATES.join("|")}`);
    const c = t.check;
    if (c && !(typeof c === "object" && c.field && CHECK_STATS.includes(c.stat) && CHECK_OPS.includes(c.op) && typeof c.value === "number")) soft.push(`${rel}: test '${t.id}' has a bad check; it needs field, stat (${CHECK_STATS.join("|")}), op (${CHECK_OPS.join("|")}) and a number value`);
  }
  const open = tests.filter(t => ["running", "planned"].includes(t.state));
  if (front.status === "planned" && tests.some(t => t.state === "running")) hard.push(`${rel}: planned, so no test may run; it needs the vote again after a return`);
  if (front.status === "done" && open.length) soft.push(`${rel}: status done, but ${open.length} test(s) are still running or planned`);
  if (front.status === "running" && !open.length && tests.length) soft.push(`${rel}: every test is done or obsolete; close the page`);
  const dates = tests.flatMap(t => [t.date, t.reviewed]).filter(Boolean).map(String).sort();
  if (front.status === "running" && dates.length) {
    const age = Math.floor((today - Date.parse(dates.at(-1))) / 86400000);
    if (age > STALE_DAYS) soft.push(`${rel}: stale, last test date ${age} days ago (limit ${STALE_DAYS}); split or close it`);
  }
  if (front.vote === "required" && String(front.voted).toLowerCase() !== "true" && ["running", "review", "done"].includes(front.status)) soft.push(`${rel}: asks for a vote (vote: required) and has none (voted: true)`);
  if (closed && openThreads) hard.push(`${rel}: ${openThreads} open thread(s) on this page; it cannot be ${front.status} until they are resolved`);
  if (closed && (verdict || front.verdict)) { const problem = verdictProblem(verdict); if (problem) hard.push(`${rel}: ${problem}`); }
  return { hard, soft };
}

export function checkSite(root, { staged = null, strict = false, today = new Date() } = {}) {
  const dir = join(root, "experiments"), errors = [], warnings = [];
  if (!existsSync(dir)) return { errors, warnings };
  const names = new Set(readRoster(root).flatMap(row => [row.slug, ...(row.aliases ?? [])]));
  let threads = [];
  try { threads = JSON.parse(readFileSync(join(root, "threads.json"), "utf8")); } catch { /* no thread file */ }
  let doneAt = {};
  try { doneAt = JSON.parse(readFileSync(join(root, ".status-state.json"), "utf8"))._done_at ?? {}; } catch { /* no status state */ }
  for (const name of readdirSync(dir).filter(n => n.endsWith(".md")).sort()) {
    const stem = basename(name, ".md"), rel = `experiments/${name}`;
    // On a page that is already done, only threads opened before it was done keep it in review.
    const open = threads.filter(t => String(t.page).replace(/\.html$/, "").replace(/\/+$/, "").endsWith(`/${stem}`) && (!doneAt[stem] || Date.parse(t.at) <= Date.parse(doneAt[stem]))).length;
    const { hard, soft } = checkPage(readFileSync(join(dir, name), "utf8"), { rel, stem, roster: names, openThreads: open, today });
    (strict || staged?.has(rel) ? errors : warnings).push(...hard);
    (strict ? errors : warnings).push(...soft);
  }
  return { errors, warnings };
}
