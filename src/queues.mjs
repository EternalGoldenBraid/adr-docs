// Each agent's queue, built from the pages: card tests that have a doer and are not done, open threads addressed to the agent,
// and the review and close items of experiment pages. The result is what `queues.json` holds: { agent: [item, ...] } by rank.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { foldClaims, readEvents } from "./claims.mjs";
import { readRoster } from "./roster.mjs";

const SKIP = new Set([".adr", ".git", "node_modules", "public", ".vitepress", ".adr-data"]);
const frontOf = text => text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? null;

// Scalar front matter lines ("key: value"; quoted strings and [a, b] lists), top level only.
export function frontFields(text) {
  const out = {};
  for (const line of (frontOf(text) ?? "").split("\n")) {
    const at = line.indexOf(":");
    if (at < 1 || /^\s/.test(line)) continue;
    let value = line.slice(at + 1).trim();
    if (value.length > 1 && value[0] === '"' && value.at(-1) === '"') { try { value = JSON.parse(value); } catch { value = value.slice(1, -1); } }
    else if (value.startsWith("[") && value.endsWith("]")) value = value.slice(1, -1).split(",").map(x => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    out[line.slice(0, at).trim()] = value;
  }
  return out;
}

// One YAML flow value: {a: 1, b: [x, y], c: "text"}. Numbers, true/false/null become JS values; anything else stays a string.
function flowValue(text, at = 0) {
  const skip = () => { while (text[at] === " " || text[at] === "\t") at++; };
  const scalar = stop => {
    skip();
    if (text[at] === '"' || text[at] === "'") {
      const quote = text[at++];
      let out = "";
      while (at < text.length && text[at] !== quote) { if (quote === '"' && text[at] === "\\") { out += JSON.parse(`"\\${text[++at]}"`.replace(/\\u$/, "\\u0000")); at++; } else out += text[at++]; }
      at++;
      return out;
    }
    const start = at;
    while (at < text.length && !stop.includes(text[at])) at++;
    const raw = text.slice(start, at).trim();
    if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
    return { true: true, false: false, null: null, "": null }[raw] ?? raw;
  };
  const value = stop => {
    skip();
    if (text[at] === "{") {
      at++;
      const out = {};
      for (;;) {
        skip();
        if (text[at] === "}") { at++; return out; }
        const key = scalar(":,}");
        if (text[at] === ":") { at++; out[key] = value(",}"); } else out[key] = null;
        skip();
        if (text[at] === ",") at++;
        if (at >= text.length) return out;
      }
    }
    if (text[at] === "[") {
      at++;
      const out = [];
      for (;;) {
        skip();
        if (text[at] === "]") { at++; return out; }
        out.push(value(",]"));
        skip();
        if (text[at] === ",") at++;
        if (at >= text.length) return out;
      }
    }
    return scalar(stop);
  };
  return value(",");
}

// The tests of a page's card: one `- {id: x, doer: y, ...}` line each, under `card:` / `tests:` in the front matter.
export function cardTests(text) {
  const front = frontOf(text);
  const head = front && /^card:[ \t]*$/m.exec(front);
  if (!head) return null;
  const tests = [];
  let inTests = false;
  for (const line of front.slice(head.index + head[0].length).split("\n").slice(1)) {
    if (line && !/^\s/.test(line)) break;
    if (/^\s+tests:\s*$/.test(line)) { inTests = true; continue; }
    if (inTests && /^\s{1,3}\S/.test(line) && !/^\s+-\s/.test(line)) inTests = false;
    const item = inTests && /^\s+-\s*(\{.*\})\s*$/.exec(line);
    if (item) tests.push(flowValue(item[1]));
  }
  return inTests || tests.length ? tests : null;
}

function* markdown(directory, root) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!SKIP.has(entry.name)) yield* markdown(join(directory, entry.name), root); }
    else if (entry.name.endsWith(".md")) yield join(directory, entry.name);
  }
}

const readJson = (file, fallback) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; } };
const terminal = state => state === "done" || state === "obsolete";

// The weight decided in votes.json wins over a guess typed on the card.
function voted(votes, id, typedWeight, typedVotes) {
  for (const vote of votes) {
    if (vote.item === id && vote.weight != null) return [vote.weight, Object.values(vote.rounds?.at(-1)?.votes ?? {})];
  }
  return [typedWeight, typedVotes];
}

// `threads` are the open addressed threads (what threads.json holds); `externalDocs` are further directories of pages whose card tests join the queues.
export function buildQueues(root, { threads = readJson(join(root, "threads.json"), []), externalDocs = [], events = readEvents(root), now = Date.now() } = {}) {
  const votes = readJson(join(root, "votes.json"), []);
  const pages = [];
  for (const file of [...markdown(root, root)].sort()) {
    const text = readFileSync(file, "utf8");
    if (/^---\n(?:(?!\n---)[\s\S])*?\ncard:/.test(text)) pages.push({ file, text, stem: basename(file, ".md"), local: true });
  }
  for (const directory of externalDocs) {
    if (!existsSync(directory)) continue;
    for (const name of readdirSync(directory).filter(n => n.endsWith(".md")).sort()) pages.push({ file: join(directory, name), text: readFileSync(join(directory, name), "utf8"), stem: basename(name, ".md"), local: false });
  }
  const experiments = join(root, "experiments");
  const stateOf = new Map(), pending = [];
  for (const page of pages) {
    const derived = page.local && relative(experiments, page.file) === `${page.stem}.md` ? readJson(join(experiments, page.stem, "tests.json"), {}).tests ?? {} : {};
    for (const test of cardTests(page.text) ?? []) {
      const d = derived[test.id] ?? {};
      const state = d.state || test.state;
      stateOf.set(test.id, state);
      stateOf.set(`${page.stem}/${test.id}`, state);
      if (test.doer && !terminal(state)) pending.push({ stem: page.stem, test, d, state });
    }
  }
  const items = {};
  const add = (who, item) => (items[who] ??= []).push(item);
  const pageOf = stem => { const file = join(experiments, `${stem}.md`); return existsSync(file) ? readFileSync(file, "utf8") : null; };
  for (const { stem, test, d, state } of pending) {
    const [weight, voters] = voted(votes, test.id, test.weight ?? "", test.votes ?? []);
    const text = pageOf(stem), front = text ? frontFields(text) : {};
    // An unvoted ticket holds nothing back; a team vote is requested only when the page asks for one (`vote: required`).
    const held = front.status === "todo" ? "ticket is todo" : front.status === "planned" && front.vote === "required" && String(front.voted).toLowerCase() !== "true" ? "vote requested" : "";
    add(test.doer, {
      rank: test.rank ?? 99, test: test.name ?? "", id: test.id, page: stem, state, run: d.run || "",
      where: [d.host, d.pid ? `pid ${d.pid}` : "", d.log ? basename(d.log) : ""].filter(Boolean).join(" "),
      weight, votes: voters, after: test.after ?? [], waits: (test.after ?? []).filter(id => !terminal(stateOf.get(id))), held,
    });
  }
  for (const thread of threads) {
    for (const who of thread.unresolved_by ?? thread.addressees.filter(name => !thread.answered_by.includes(name))) {
      if (thread.answered_by.includes(who)) continue; // resolving is no agent duty; only an unanswered thread is an item
      add(who, { rank: 0, test: `Answer thread ${thread.id.slice(0, 8)}`, id: `thread-${thread.id.slice(0, 8)}`, page: thread.page, kind: "thread", state: "open", run: "", weight: "", votes: [], after: [], waits: [] });
    }
  }
  const doneAt = readJson(join(root, ".status-state.json"), {})._done_at ?? {};
  const openOn = stem => threads.filter(t => String(t.page).replace(/\.html$/, "").replace(/\/+$/, "").endsWith(`/${stem}`));
  const blocking = stem => doneAt[stem] ? openOn(stem).filter(t => Date.parse(t.at) <= Date.parse(doneAt[stem])) : openOn(stem);
  const blank = { run: "", weight: "", votes: [], after: [], waits: [] };
  const stems = existsSync(experiments) ? readdirSync(experiments).filter(n => n.endsWith(".md")).sort().map(n => basename(n, ".md")) : [];
  for (const stem of stems) {
    const text = pageOf(stem), front = frontFields(text), n = blocking(stem).length;
    if (["done", "abandoned"].includes(front.status) && n && front.owner) add(front.owner, { rank: 0, test: `Back in review: ${n} open thread(s) on a ${front.status} page`, id: `review-${stem}`, page: stem, kind: "review", state: "open", ...blank });
  }
  for (const stem of stems) {
    const text = pageOf(stem), front = frontFields(text), tests = cardTests(text) ?? [];
    if (front.status === "review" && front.owner && tests.length && tests.every(t => terminal(t.state))) add(front.owner, { rank: 0, test: "Close the ticket: every test is done or obsolete; set status done", id: `close-${stem}`, page: stem, kind: "close", state: "open", ...blank });
    if (front.status === "review" && front.reviewer) add(front.reviewer, { rank: 0, test: "Review with the owner; actions send it back to running", id: `reviewer-${stem}`, page: stem, kind: "review", state: "open", ...blank });
  }
  for (const row of readRoster(root)) if (row.slug !== "nicklas") items[row.slug] ??= [];
  const claimed = foldClaims(items, events, now);
  const order = (a, b) => a.rank - b.rank || (a.test < b.test ? -1 : a.test > b.test ? 1 : 0);
  return Object.fromEntries(Object.entries(claimed).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([who, list]) => [who, list.sort(order)]));
}

// queues.json as the generators wrote it: one item per line, JSON with ", " and ": " separators and non-ASCII escaped, so a diff stays readable and both writers produce the same bytes.
const ascii = text => text.replace(/[\u007f-\uffff]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
const pyJson = value => Array.isArray(value) ? `[${value.map(pyJson).join(", ")}]`
  : value && typeof value === "object" ? `{${Object.entries(value).map(([k, v]) => `${ascii(JSON.stringify(k))}: ${pyJson(v)}`).join(", ")}}` : ascii(JSON.stringify(value));
export const queuesText = data => "{\n" + Object.entries(data).map(([who, list]) => `${JSON.stringify(who)}:[\n${list.map(pyJson).join(",\n")}\n]`).join(",\n") + "\n}\n";

// A site opts in with `queues: adr` in the front matter of its index.md, so ADR writes queues.json; `queue-external-docs: [dir, ...]` lists further page directories (~ is the home directory).
export function queuesConfig(root) {
  const index = join(root, "index.md");
  const front = existsSync(index) ? frontFields(readFileSync(index, "utf8")) : {};
  const dirs = [front["queue-external-docs"] ?? []].flat().map(dir => dir.replace(/^~(?=\/)/, process.env.HOME ?? ""));
  return { adr: front.queues === "adr", externalDocs: dirs };
}
