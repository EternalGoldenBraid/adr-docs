#!/usr/bin/env node
// adr-team [--root DIR] add NAME SESSION [ROLE]   put an agent on the site's team page (team.md), creating it when missing
// adr-team [--root DIR] list                      the agents on it
import { addToRoster, readRoster } from "../src/roster.mjs";

const args = process.argv.slice(2);
const rootAt = args.indexOf("--root");
const root = rootAt >= 0 ? args.splice(rootAt, 2)[1] : ".";
const [command, name, session, role] = args;
try {
  if (command === "add") {
    const result = addToRoster(root, { name, session, role });
    console.log(`${result.added ? "added" : "updated"} ${result.row.who} on ${result.page}.md`);
  } else if (command === "list") {
    for (const row of readRoster(root)) console.log(`${row.slug}\t${row.session || "-"}\t${row.role}`);
  } else { console.error("usage: adr-team [--root DIR] add NAME SESSION [ROLE] | list"); process.exit(2); }
} catch (error) { console.error(error.message); process.exit(1); }
