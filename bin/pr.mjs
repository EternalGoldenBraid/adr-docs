#!/usr/bin/env node
// Writes a pull request as a page in a preview's document root, to review it with ADR comments.
//   adr-pr --root DIR                       the current branch's pull request if it has one, else the branch against the default branch
//   adr-pr --root DIR <number|url>          a pull request on GitHub (needs `gh`)
//   adr-pr --root DIR --local [BASE]        the current branch against BASE, before a PR exists
// DIR is the preview's document root (or set ADR_PR_ROOT); the page is not written into the repository under review.
// Options: --body FILE (the description), --title TEXT (local only). The page is pr/<name>.md and is overwritten on a rerun.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { renderPage, slug } from "../src/pr-page.mjs";

const args = process.argv.slice(2);
const take = name => { const at = args.indexOf(name); return at < 0 ? undefined : args.splice(at, 2)[1]; };
const rootArgument = take("--root") ?? process.env.ADR_PR_ROOT;
if (!rootArgument) { console.error("adr-pr: give --root DIR, the preview's document root (or set ADR_PR_ROOT)."); process.exit(1); }
const root = resolve(rootArgument);
const bodyFile = take("--body");
const titleOption = take("--title");
const local = args.includes("--local");
if (local) args.splice(args.indexOf("--local"), 1);
const run = (command, argv) => execFileSync(command, argv, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }).trim();
const fail = message => { console.error(`adr-pr: ${message}`); process.exit(1); };

const defaultBase = () => { try { return run("git", ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]); } catch { return "main"; } };
const hasPullRequest = () => { try { run("gh", ["pr", "view", "--json", "number"]); return true; } catch { return false; } };

let page, name;
try {
  if (local || (!args[0] && !hasPullRequest())) {
    const base = args[0] ?? defaultBase();
    const head = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
    const commits = run("git", ["log", "--reverse", "--format=%s%n%n%b", `${base}..HEAD`]);
    const first = commits.split("\n")[0];
    page = {
      title: titleOption ?? (first || head), base, head, author: run("git", ["config", "user.name"]),
      body: bodyFile ? readFileSync(bodyFile, "utf8") : commits,
      diff: run("git", ["diff", "--no-color", `${base}...HEAD`]),
    };
    name = `local-${slug(head)}`;
  } else {
    const target = args[0] ? [args[0]] : [];
    const view = JSON.parse(run("gh", ["pr", "view", ...target, "--json", "title,body,author,baseRefName,headRefName,url,number"]));
    page = {
      title: view.title, url: view.url, author: view.author?.login, base: view.baseRefName, head: view.headRefName,
      body: bodyFile ? readFileSync(bodyFile, "utf8") : view.body, diff: run("gh", ["pr", "diff", ...target, "--color=never"]),
    };
    name = `${slug(new URL(view.url).pathname.split("/").slice(1, 3).join("-"))}-${view.number}`;
  }
} catch (error) {
  fail(error.stderr?.toString().trim() || error.message);
}
const file = join(root, "pr", `${name}.md`);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, renderPage(page));
console.log(`${file}\nOpen /pr/${name} in the preview.`);
