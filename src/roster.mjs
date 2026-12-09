import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const UUID = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/i;
// The bare session id inside a mesh address such as "remote:[gpu]<id>"; anything else comes back unchanged.
export const bareSession = id => String(id).match(UUID)?.[0] ?? id;
const cells = line => line.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());
// "Töy agent" is "toy-agent"; `legacySlug` is the older form that dropped the accent ("t-y-agent") and is still accepted.
export const legacySlug = text => text.toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
export const slugify = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

// The team page is the roster: a Markdown table whose header has "Who" and "Session". Optional columns:
// Role, Machine, Harness, Topic, Working on, Reports to (the views of <TeamGraph />). Rows with a session id are agents and become the comment recipients.
// The page is `team-page:` in the root index.md front matter, default `team.md`.
export function readRoster(documentRoot) {
  const index = join(documentRoot, "index.md");
  const front = existsSync(index) ? readFileSync(index, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "" : "";
  const page = front.match(/^team-page:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, "") ?? "team";
  const file = join(documentRoot, page.replace(/\.md$/, "") + ".md");
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, "utf8").split("\n");
  const start = lines.findIndex(line => {
    const header = cells(line).map(cell => cell.toLowerCase());
    return line.trim().startsWith("|") && header.includes("who") && header.some(cell => cell.startsWith("session"));
  });
  if (start < 0) return [];
  const header = cells(lines[start]).map(cell => cell.toLowerCase());
  const column = name => header.findIndex(cell => cell === name || cell.startsWith(name));
  const [who, role, machine, session, harness, work, topic, reports] = ["who", "role", "machine", "session", "harness", "working", "topic", "reports"].map(column);
  const formerly = header.findIndex(cell => /^(formerly|aka|also known)/.test(cell));
  const rows = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.trim().startsWith("|")) break;
    const row = cells(line);
    const name = row[who]?.replace(/[*_`]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim();
    if (!name) continue;
    rows.push({
      name, slug: slugify(name), ...((row[formerly] ?? "").trim() ? { aliases: row[formerly].split(/[,;]/).map(slugify).filter(Boolean) } : {}), ...(legacySlug(name) !== slugify(name) ? { legacy: legacySlug(name) } : {}), role: row[role] ?? "", machine: row[machine]?.replace(/[`—-]+$/, "") ?? "",
      harness: row[harness]?.replace(/[`—-]+$/, "") ?? "", work: row[work]?.replace(/^[—-]+$/, "") ?? "", topic: row[topic]?.replace(/^[—-]+$/, "") ?? "",
      reportsTo: row[reports]?.replace(/^[—-]+$/, "") ?? "", session: row[session]?.match(UUID)?.[0] ?? "",
    });
  }
  return rows;
}

// A name as the team page knows it today: a current slug, or a past name listed in the Formerly column. Null when unknown.
export const resolveName = (rows, name) => rows.find(row => row.slug === name || row.aliases?.includes(name))?.slug ?? null;

// The team page file for a site (see readRoster).
const teamFile = documentRoot => {
  const index = join(documentRoot, "index.md");
  const front = existsSync(index) ? readFileSync(index, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "" : "";
  const page = front.match(/^team-page:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, "") ?? "team";
  return { page: page.replace(/\.md$/, ""), file: join(documentRoot, page.replace(/\.md$/, "") + ".md") };
};
const tableAt = lines => lines.findIndex(line => line.trim().startsWith("|") && cells(line).map(cell => cell.toLowerCase()).includes("who") && cells(line).some(cell => cell.toLowerCase().startsWith("session")));
const KEYS = ["who", "role", "machine", "session", "harness"];

// Put someone on the team page. An agent has a session id; a human has none. A row is one agent on one machine: the same session
// on the same machine (an empty Machine matches any) is updated, anything else is added. The page is created when missing.
// Only the columns the table already has are written, so a hand-made table keeps its shape.
export function addToRoster(documentRoot, { name, session, role = "", machine = "", harness = "" }) {
  const id = session ? String(session).match(UUID)?.[0] : "";
  if (session && !id) throw new Error("The session must be a UUID.");
  const who = String(name ?? "").replace(/[|\n]/g, " ").trim();
  if (!slugify(who)) throw new Error("A name is required.");
  const { page, file } = teamFile(documentRoot);
  const clean = text => String(text).replace(/[|\n]/g, " ").trim();
  const values = { who, role: clean(role), machine: clean(machine), session: id ? `\`${id}\`` : "", harness: clean(harness) };
  const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n") : ["# Team", "", "| Who | Role | Machine | Session |", "| --- | --- | --- | --- |"];
  let start = tableAt(lines);
  if (start < 0) { if (lines.at(-1) !== "") lines.push(""); lines.push("| Who | Role | Machine | Session |", "| --- | --- | --- | --- |"); start = lines.length - 2; }
  const header = cells(lines[start]).map(cell => cell.toLowerCase());
  const slots = header.map(cell => KEYS.find(key => cell === key || cell.startsWith(key)));
  let end = start + 2;
  while (end < lines.length && lines[end].trim().startsWith("|")) end++;
  const cell = (row, key) => row[slots.indexOf(key)]?.replace(/[`*_]/g, "").trim() ?? "";
  const existing = lines.slice(start + 2, end).findIndex(line => {
    const row = cells(line);
    if (!id) return slugify(cell(row, "who")) === slugify(who) && !cell(row, "session").match(UUID);
    return cell(row, "session").includes(id) && (!cell(row, "machine") || !values.machine || cell(row, "machine") === values.machine);
  });
  const row = existing >= 0 ? cells(lines[start + 2 + existing]) : header.map(() => "");
  slots.forEach((key, at) => { if (key && (key === "who" || values[key] || existing < 0)) row[at] = values[key]; });
  const text = `| ${row.map((value, at) => value || (slots[at] ? "" : "—")).join(" | ")} |`;
  if (existing >= 0) lines[start + 2 + existing] = text; else lines.splice(end, 0, text);
  writeFileSync(file, lines.join("\n").replace(/\n*$/, "\n"));
  return { page, added: existing < 0, row: { ...values, session: id } };
}

// Take a row off the team page: by session id (with `machine` when the same session may exist on two), or by name for a human.
export function removeFromRoster(documentRoot, { name, session, machine = "" }) {
  const id = session ? String(session).match(UUID)?.[0] : "";
  if (!id && !slugify(String(name ?? ""))) throw new Error("A session id or a name is required.");
  const { page, file } = teamFile(documentRoot);
  if (!existsSync(file)) return { page, removed: 0 };
  const lines = readFileSync(file, "utf8").split("\n");
  const start = tableAt(lines);
  if (start < 0) return { page, removed: 0 };
  const header = cells(lines[start]).map(cell => cell.toLowerCase());
  const slots = header.map(cell => KEYS.find(key => cell === key || cell.startsWith(key)));
  let end = start + 2;
  while (end < lines.length && lines[end].trim().startsWith("|")) end++;
  const cell = (row, key) => row[slots.indexOf(key)]?.replace(/[`*_]/g, "").trim() ?? "";
  const keep = lines.slice(start + 2, end).filter(line => {
    const row = cells(line);
    const hit = id ? cell(row, "session").includes(id) && (!machine || !cell(row, "machine") || cell(row, "machine") === machine) : slugify(cell(row, "who")) === slugify(name) && !cell(row, "session").match(UUID);
    return !hit;
  });
  const removed = end - start - 2 - keep.length;
  if (removed) { lines.splice(start + 2, end - start - 2, ...keep); writeFileSync(file, lines.join("\n")); }
  return { page, removed };
}
