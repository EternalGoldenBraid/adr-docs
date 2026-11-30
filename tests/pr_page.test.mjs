import assert from "node:assert/strict";
import test from "node:test";
import { renderPage, safeMarkdown, splitDiff } from "../src/pr-page.mjs";

const diff = `diff --git a/a.txt b/a.txt
index 1..2 100644
--- a/a.txt
+++ b/a.txt
@@ -1 +1,2 @@
 keep
+new \`\`\` fence
diff --git a/dir/b.txt b/dir/b.txt
--- a/dir/b.txt
+++ b/dir/b.txt
@@ -1 +0,0 @@
-gone`;

test("a diff is split per file and rendered with the description first", () => {
  assert.deepEqual(splitDiff(diff).map(file => file.path), ["a.txt", "dir/b.txt"]);
  const page = renderPage({ title: "T", body: "Does a thing.", diff });
  assert.ok(page.indexOf("## Description") < page.indexOf("## Diff"));
  assert.match(page, /2 files, \+1 −1/);
  assert.match(page, /````diff\n[\s\S]*new ``` fence/);
});

test("a description cannot break the page template, but code in it is left alone", () => {
  const body = "<!-- template -->\nUse <b>x</b> and {{ y }}.\n```\n<div>{{ z }}</div>\n```\nInline `{{ w }}` stays.";
  const safe = safeMarkdown(body);
  assert.ok(!safe.includes("template") && !safe.includes("<b>") && safe.includes("&#123;&#123; y }}"));
  assert.ok(safe.includes("<div>{{ z }}</div>") && safe.includes("`{{ w }}`"));
});

test("an empty description invites a comment", () => {
  assert.match(renderPage({ title: "T", body: "", diff }), /No description yet/);
});
