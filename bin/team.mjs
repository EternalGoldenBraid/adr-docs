#!/usr/bin/env node
// adr-team [--root DIR] add NAME SESSION [ROLE]   put an agent on the site's team page (team.md), creating it when missing
// adr-team [--root DIR] add NAME - [ROLE]       a human (no session)
// adr-team [--root DIR] remove SESSION|NAME       take a row off
// adr-team [--root DIR] list                      the agents on it
import { addToRoster, readRoster, removeFromRoster } from "../src/roster.mjs";

const args = process.argv.slice(2);
const rootAt = args.indexOf("--root");
const root = rootAt >= 0 ? args.splice(rootAt, 2)[1] : ".";
const [command, name, session, role] = args;
try {
  if (command === "add") {
    const result = addToRoster(root, { name, session: session === "-" ? "" : session, role });
    console.log(`${result.added ? "added" : "updated"} ${result.row.who} on ${result.page}.md`);
  } else if (command === "remove") {
    const result = removeFromRoster(root, /^[\da-f-]{36}$/i.test(name) ? { session: name } : { name });
    console.log(`removed ${result.removed} row(s) from ${result.page}.md`);
  } else if (command === "list") {
    for (const row of readRoster(root)) console.log(`${row.slug}\t${row.session || "-"}\t${row.role}`);
  } else { console.error("usage: adr-team [--root DIR] add NAME SESSION|- [ROLE] | remove SESSION|NAME | list"); process.exit(2); }
} catch (error) { console.error(error.message); process.exit(1); }
