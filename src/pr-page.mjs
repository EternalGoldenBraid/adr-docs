// Renders a pull request (its description and its diff) as one Markdown page, so it can be reviewed in the preview before or after it exists on GitHub.

export const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "pr";

// Files of a unified diff: the part from each "diff --git" line to the next.
export function splitDiff(diff) {
  const files = [];
  for (const line of diff.split("\n")) {
    const header = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (header) files.push({ path: header[2], lines: [] });
    if (files.length) files.at(-1).lines.push(line);
  }
  return files;
}

const fenceFor = text => "`".repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map(run => run[0].length + 1)));

// VitePress compiles the page as a Vue template: {{ }} and stray tags in a description would break it. Code stays as written.
export function safeMarkdown(text) {
  const parts = text.replace(/<!--[\s\S]*?-->/g, "").split(/(^(`{3,}|~{3,}).*\n[\s\S]*?^\2[^\n]*$|`[^`\n]*`)/m);
  return parts.map((part, i) => i % 3 === 0 ? part.replace(/</g, "&lt;").replace(/\{\{/g, "&#123;&#123;") : i % 3 === 1 ? part : "").join("");
}

export function renderPage({ title, url, author, base, head, body, diff, maxLines = 1500 }) {
  const files = splitDiff(diff);
  const added = files.reduce((sum, file) => sum + file.lines.filter(line => line.startsWith("+") && !line.startsWith("+++")).length, 0);
  const removed = files.reduce((sum, file) => sum + file.lines.filter(line => line.startsWith("-") && !line.startsWith("---")).length, 0);
  const out = [
    "---", `title: ${JSON.stringify(title)}`, `nav: ${JSON.stringify(title)}`, "---", "",
    `# ${title.replace(/[<{]/g, " ")}`, "",
    [url && `[${url}](${url})`, author && `by ${author}`, base && head && `\`${head}\` into \`${base}\``, `${files.length} files, +${added} −${removed}`].filter(Boolean).join(" · "), "",
    "## Description", "",
    body?.trim() ? safeMarkdown(body.trim()) : "_No description yet. Comment here on what it should say._", "",
    "## Files", "",
    ...files.map(file => `- \`${file.path}\``), "",
    "## Diff", "",
  ];
  for (const file of files) {
    const shown = file.lines.slice(0, maxLines).join("\n");
    const fence = fenceFor(shown);
    out.push(`### ${file.path.replace(/[<{]/g, " ")}`, "", `${fence}diff`, shown, fence, "");
    if (file.lines.length > maxLines) out.push(`_${file.lines.length - maxLines} more lines not shown._`, "");
  }
  return out.join("\n");
}
