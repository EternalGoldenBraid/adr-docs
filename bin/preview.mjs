#!/usr/bin/env node
// Standalone preview: serve a Markdown document without an agent session.
// Comments are saved to disk and stay unread until an agent session reads them; online agents,
// the store's owner included, are told over the mesh.
import { DEFAULT_PROXY_PORT, startProxy } from "../src/proxy.mjs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { resolveLaunch, USAGE } from "../src/launch.mjs";
import { startDocumentPreview } from "../src/preview.mjs";
import { spawn } from "node:child_process";
import { displayUrl, listServers, readHistory, recordExit, recordLaunch, setKeep, startDetached, startKept, waitForExit } from "../src/servers.mjs";
import { runTui } from "../src/tui.mjs";

const storageRoot = join(process.env.XDG_STATE_HOME || join(homedir(), ".local", "state"), "agent-doc-review");
// Watchdog: a detached server runs as a child of this supervisor and is restarted (same port and store) if it
// dies without a clean exit; clean exits (stop, restart) end the supervisor too. Gives up after 5 deaths in 2 minutes.
if (process.env.ADR_SUPERVISE === "1" && !process.env.ADR_CHILD) {
  const store = process.argv[process.argv.indexOf("--store") + 1] ?? "adr";
  const deaths = [];
  let child, stopping = false;
  // The store id is the owning agent's session; tell it over the mesh (best effort, no mesh means no note).
  const tellOwner = async content => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(store)) return;
    try {
      const { joinMesh } = await import(pathToFileURL(join(homedir(), ".copilot", "extensions", "agent-mesh", "node.mjs")).href);
      const node = joinMesh({ name: "agent-doc-review-site", kind: "site", cwd: process.cwd() });
      node.send({ recipient_session_id: store, content, priority: "normal" });
      setTimeout(() => node.close?.(), 2000).unref();
    } catch { /* no mesh */ }
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => { stopping = true; child?.kill(signal); });
  while (!stopping) {
    child = spawn(process.execPath, process.argv.slice(1), { stdio: "inherit", env: { ...process.env, ADR_CHILD: "1" } });
    const [code, signal] = await new Promise(done => child.on("exit", (...args) => done(args)));
    if (stopping || (code === 0 && !signal)) break;
    const reason = `server died (${signal ? "signal " + signal : "code " + code}); restarting`;
    recordExit(storageRoot, store, reason);
    await tellOwner(`ADR server "${store}" died unexpectedly: ${reason}. Details: ${join(storageRoot, store + ".failures.jsonl")}`);
    deaths.push(Date.now());
    while (deaths[0] < Date.now() - 120000) deaths.shift();
    if (deaths.length >= 5) { recordExit(storageRoot, store, "gave up: 5 deaths in 2 minutes"); await tellOwner(`ADR server "${store}" gave up after 5 deaths in 2 minutes and is down. Start it again with \`adr . -d --name ...\`.`); break; }
    await new Promise(done => setTimeout(done, 1000));
  }
  process.exit(0);
}
if (process.argv[2] === "daemon") {
  const sub = process.argv[3];
  if (sub === "install") {
    const { mkdirSync, writeFileSync } = await import("node:fs");
    const { execFileSync } = await import("node:child_process");
    const dir = join(homedir(), ".config", "systemd", "user");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "adr-daemon.service"), `[Unit]\nDescription=ADR kept servers\n\n[Service]\nExecStart=${process.execPath} ${process.argv[1]} daemon\nRestart=always\nRestartSec=3\n\n[Install]\nWantedBy=default.target\n`);
    execFileSync("systemctl", ["--user", "daemon-reload"], { stdio: "inherit" });
    execFileSync("systemctl", ["--user", "enable", "--now", "adr-daemon.service"], { stdio: "inherit" });
    console.log("adr-daemon installed and running (systemctl --user status adr-daemon). Kept servers now survive reboots and crashes; run `loginctl enable-linger $USER` to also start them before you log in.");
    process.exit(0);
  }
  console.log("adr daemon: keeping servers marked with `adr keep` running (checks every 10 s)");
  startProxy({ storageRoot, port: Number(process.env.ADR_PROXY_PORT) || DEFAULT_PROXY_PORT }).catch(() => { /* port taken: another `adr proxy` is already serving */ });
  for (;;) {
    for (const store of startKept(storageRoot)) console.log(`${new Date().toISOString()} started kept server ${store}`);
    await new Promise(done => setTimeout(done, 10000));
  }
}
if (process.argv[2] === "keep" || process.argv[2] === "unkeep") {
  const keep = process.argv[2] === "keep";
  let store;
  try {
    const target = process.argv[3];
    const known = readHistory(storageRoot).find(row => row.store === target || row.name === target);
    if (known && !keep) store = known.store;
    else {
      const launch = resolveLaunch(process.argv.slice(3), process.cwd(), storageRoot);
      store = launch.store;
      const row = readHistory(storageRoot).find(entry => entry.store === store);
      if (keep && !row) {
        if (!launch.port) throw new Error("a kept server needs a fixed port: adr keep <dir> --port N --name NAME");
        recordLaunch(storageRoot, { store, name: launch.name, document: launch.document, port: launch.port });
      } else if (keep && launch.port && launch.port !== row.port) recordLaunch(storageRoot, { ...row, port: launch.port });
    }
  } catch (error) { console.error(`${error.message}\nusage: adr keep <dir> --port N [--name NAME] [--store UUID]   |   adr unkeep <name|store>`); process.exit(2); }
  if (!setKeep(storageRoot, store, keep)) { console.error("unknown server (not in launch history)"); process.exit(2); }
  const started = keep ? startKept(storageRoot) : [];
  console.log(`${keep ? "kept" : "no longer kept"}: ${store}${started.length ? " (started)" : ""}${keep ? "\n  run `adr daemon install` once so the machine keeps it running" : ""}`);
  process.exit(0);
}
if (process.argv[2] === "proxy") {
  const at = process.argv.indexOf("--port");
  const port = at > 0 ? Number(process.argv[at + 1]) : Number(process.env.ADR_PROXY_PORT) || DEFAULT_PROXY_PORT;
  try { await startProxy({ storageRoot, port }); } catch (error) { console.error(`adr proxy: ${error.message}`); process.exit(1); }
  console.log(`adr proxy: http://NAME.localhost:${port}/ reaches the server started with --name NAME, on whatever port it has now`);
  await new Promise(() => {});
}
if (process.argv[2] === "claim") {
  const { recordEvent, EVENT_TYPES } = await import("../src/claims.mjs");
  const flag = name => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : undefined; };
  const positional = process.argv.slice(3).filter((arg, at, all) => !arg.startsWith("--") && !all[at - 1]?.startsWith("--"));
  const [type, page, item] = positional;
  if (!EVENT_TYPES.includes(type) || !page || !item || !flag("by")) { console.error("usage: adr claim claim|plan|blocked|done|abandoned PAGE ITEM --by NAME [--est MIN] [--note TEXT] [--site DIR]"); process.exit(2); }
  const result = recordEvent(flag("site") ?? process.cwd(), { page, item, by: flag("by"), type, est: flag("est") ? Number(flag("est")) : undefined, note: flag("note") });
  console.log(result.ok ? `${type} ${page}/${item} by ${flag("by")}` : `refused: ${result.reason}`);
  process.exit(result.ok ? 0 : 1);
}
if (process.argv[2] === "gateway" || process.argv[2] === "token" || process.argv[2] === "admin") {
  const gateway = await import("../src/gateway.mjs");
  const arg = name => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : undefined; };
  const dir = arg("data") ?? join(process.env.XDG_STATE_HOME ?? join(homedir(), ".local", "state"), "agent-doc-review", "gateway");
  const [command, sub, name] = [process.argv[2], process.argv[3], process.argv[4]];
  try {
    if (command === "token" && sub === "add") console.log(`${gateway.addToken(dir, name)}\n(shown once; store it in your password manager)`);
    else if (command === "token" && sub === "list") console.log(gateway.listTokens(dir).map(token => `${token.name}  ${token.createdAt}`).join("\n") || "no tokens");
    else if (command === "token" && sub === "revoke") console.log(gateway.revokeToken(dir, name) ? `revoked ${name}` : `no token ${name}`);
    else if (command === "admin" && sub === "set-password") console.log(`${gateway.setAdminPassword(dir)}\n(shown once; store it in your password manager)`);
    else if (command === "gateway") {
      const [host, port] = (arg("listen") ?? "0.0.0.0:9300").split(/:(?=\d+$)/);
      const origins = process.argv.flatMap((value, at) => value === "--origin" ? [process.argv[at + 1]] : []);
      const running = await gateway.startGateway({ dir, host, port: Number(port), origins });
      console.log(`ADR gateway on http://${host}:${running.port} (plain HTTP, trusted LAN only), data ${dir}`);
      await new Promise(() => {});
    } else { console.error("usage: adr gateway [--listen HOST:PORT] [--origin URL]... [--data DIR]  |  adr token add|list|revoke NAME  |  adr admin set-password"); process.exit(2); }
  } catch (error) { console.error(error.message); process.exit(1); }
  if (command !== "gateway") process.exit(0);
}
if (process.argv[2] === "check") {
  const { checkSite } = await import("../src/check.mjs");
  const { execFileSync } = await import("node:child_process");
  const site = process.argv.slice(3).find(arg => !arg.startsWith("--")) ?? process.cwd();
  let staged = null;
  if (process.argv.includes("--staged")) {
    try { staged = new Set(execFileSync("git", ["diff", "--cached", "--name-only"], { cwd: site, encoding: "utf8" }).split("\n").filter(Boolean)); } catch { staged = new Set(); }
  }
  const { errors, warnings } = checkSite(site, { staged, strict: process.argv.includes("--strict") });
  for (const line of warnings) console.error(`warning: ${line}`);
  for (const line of errors) console.error(`error: ${line}`);
  console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);
  process.exit(errors.length ? 1 : 0);
}
if (process.argv[2] === "queues") {
  const { buildQueues, queuesConfig, queuesText } = await import("../src/queues.mjs");
  const { readFileSync, writeFileSync, existsSync } = await import("node:fs");
  const args = process.argv.slice(3).filter(arg => !arg.startsWith("--"));
  const site = args[0] ?? process.cwd();
  const text = queuesText(buildQueues(site, { externalDocs: queuesConfig(site).externalDocs }));
  const file = join(site, "queues.json");
  if (process.argv.includes("--write")) { writeFileSync(file, text); console.log(`wrote ${file}`); }
  else if (process.argv.includes("--check")) {
    const same = existsSync(file) && readFileSync(file, "utf8") === text;
    console.log(same ? "queues.json is current" : "queues.json is stale"); process.exit(same ? 0 : 1);
  } else process.stdout.write(text);
  process.exit(0);
}
if (process.argv[2] === "tokens") {
  const { tokenUsage } = await import("../src/token-usage.mjs");
  const { readFileSync } = await import("node:fs");
  const id = process.argv[3];
  if (!id) { console.error("usage: adr tokens SESSION_ID"); process.exit(1); }
  let lines;
  try { lines = readFileSync(join(homedir(), ".copilot", "session-state", id, "events.jsonl"), "utf8").split("\n"); } catch { console.error(`adr tokens: no event log for session ${id}`); process.exit(1); }
  const { total, since, until, interactions } = tokenUsage(lines);
  const k = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n);
  console.log(`${id}  ${since?.slice(0, 16) ?? "-"} → ${until?.slice(0, 16) ?? "-"}  ${interactions} interactions, ${total.calls} model calls\n  work ${k(total.work)} (input not cached ${k(total.input - total.cacheRead)} + output ${k(total.output)}), cache read ${k(total.cacheRead)}, reasoning ${k(total.reasoning)}`);
  process.exit(0);
}
if (process.argv[2] === "list" && process.argv.length === 3) {
  const rows = listServers(storageRoot, { prune: true });
  if (!rows.length) console.log("No ADR servers running.");
  for (const row of rows) console.log(`${displayUrl(row)}  pid ${row.pid}  store ${row.store}${row.kept ? "  (kept)" : ""}\n    ${row.root ?? ""}`);
  process.exit(0);
}
if (process.argv[2] === "tui" && process.argv.length === 3) {
  if (!process.stdin.isTTY) { console.error("adr tui needs a terminal"); process.exit(2); }
  runTui(storageRoot);
} else {
let launch;
try {
  launch = resolveLaunch(process.argv.slice(2), process.cwd(), storageRoot);
} catch (error) {
  console.error(`${error.message}\n${USAGE}   (or: npm run preview -- ...)`);
  process.exit(2);
}
if (process.env.ADR_WAIT_PID) await waitForExit(Number(process.env.ADR_WAIT_PID)); // a restart: let the old server free its port
// One server per folder: a second one would write the same comments from its own in-memory copy.
const running = listServers(storageRoot).find(row => row.store === launch.store || (row.standalone && row.root && realpathSync(row.root) === dirname(realpathSync(launch.document))));
if (running) {
  console.log(`${displayUrl(running)}  already running (pid ${running.pid}, store ${running.store}); adr tui to restart or stop`);
  process.exit(running.store === launch.store ? 0 : 1);
}
launch.name ??= readHistory(storageRoot).find(row => row.store === launch.store)?.name;
const shown = url => launch.name ? url.replace("127.0.0.1", `${launch.name}.localhost`) : url;
const startArgs = port => [launch.document, "--port", String(port), "--store", launch.store, ...(launch.name ? ["--name", launch.name] : [])];
if (launch.detach) {
  startDetached(storageRoot, startArgs(launch.port));
  for (let i = 0; i < 100; i++) {
    const found = listServers(storageRoot).find(row => row.store === launch.store);
    if (found) { console.log(`${displayUrl(found)}  (pid ${found.pid}; adr tui to restart or stop)`); process.exit(0); }
    await new Promise(done => setTimeout(done, 300));
  }
  console.error(`server did not start in 30 s; see ${join(storageRoot, launch.store)}.log`);
  process.exit(1);
}
let preview;
const stop = async () => {
  setTimeout(() => process.exit(0), 1000).unref(); // open sockets can stall a graceful close
  await preview.close().catch(() => {});
  process.exit(0);
};
preview = await startDocumentPreview({
  documentPath: launch.document,
  sessionId: launch.store,
  storageRoot,
  port: launch.port,
  name: launch.name,
  notify: () => {},
  ownerViaMesh: true,
  inSite: true,
  onRestart: () => {
    startDetached(storageRoot, startArgs(new URL(preview.origin).port), { ADR_WAIT_PID: String(process.pid) });
    stop();
  },
  onError: error => console.error(error),
});
recordLaunch(storageRoot, { store: launch.store, name: launch.name, document: launch.document, port: Number(new URL(preview.origin).port) });
console.log(`\n  ${shown(preview.url)}\n  comments: store ${launch.store}\n\n  Ctrl+C to stop.`);
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => { recordExit(storageRoot, launch.store, `stopped by ${signal}`); stop(); });
process.on("uncaughtException", error => { recordExit(storageRoot, launch.store, `uncaught exception: ${error.stack ?? error}`); process.exit(1); });
process.on("unhandledRejection", error => { recordExit(storageRoot, launch.store, `unhandled rejection: ${error?.stack ?? error}`); process.exit(1); });
}
