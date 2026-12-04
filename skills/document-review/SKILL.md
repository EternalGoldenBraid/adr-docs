---
name: document-review
description: Review Markdown, mathematical explanations and figures in a live local browser with persistent comments attached to the current Copilot CLI session.
---

# Document review

1. For a review that should outlive this session (a team site, a shared store),
   start a named standalone server from the shell: `adr . -d --name <name> --store <session id>`.
   It restarts after a crash and logs why it stopped. Otherwise call `start_doc_review` with the original absolute Markdown path. Choose a focused
   documentation directory: its parent is the served document root.
2. Open the returned URL in the user's shared browser without replacing or
   closing unrelated tabs. The preview updates when the original source changes.
3. Inspect the rendered equations, figures, spacing, contrast and links. A local
   preview is not evidence of GitHub rendering; inspect the publication renderer
   separately before claiming a published visual result.
4. At a natural pause (end of a task, before you report) call `unanswered_threads` (read-only, never an interrupt). Fetch feedback with `read_doc_review_comments` when relevant. Count-only
   attention does not load comment bodies; reading does not resolve threads.
5. Make scoped edits to the original source and reinspect the rendered result.
   Reply with `update_doc_review_comment`. Resolve explicitly only with the
   user's authorization; replies alone leave status unchanged.
6. Call `stop_doc_review` when the review is finished. This preserves the saved
   history. Do not remove feedback or connection files as general cleanup.

## Writing replies and status comments

Replies, status comments and mesh messages are read quickly, so they are structured, not prose.

- Start with one bold line: the verdict or state.
- Then short sections with bold labels, one item per line, only the ones that apply: **Done**, **Blocked (needs you)**, **Open questions**, **Not started**.
- Keep it to about five bullets; link or point to detail instead of pasting it.
- End with the one decision or action wanted, in bold.
- Say what was verified and what was not.

The plugin uses a local loopback bridge and the current Copilot session. Agent
mesh, ROS, Docker and GPU resources are not required. Installing a plugin does
not authorize publishing documents, making remote repositories or pushing code.

## Authoring a DocGraph

Agents writing a graph page follow this recipe, then render it headless and inspect the image before reporting.

- File: `public/graph/<name>/<view>.json` with `{ "nodes": [...], "edges": [...] }`; embed with `<DocGraph src="/graph/<name>/<view>.json" height="600" />` (or `GraphTabs` for several views).
- Node fields: `id`, `title`, `body`, `status`, `parent` (a node whose layer this one belongs to), `kind`, `fill`, `stroke`, `font`, `topics`, `x`, `y`, `w`, `h`, `image`, `link`, `code`.
- `link`: a site path opens in a floating preview window (Open ↗ follows it, Esc closes it); a full URL (`https://...`) opens in a new tab. Double-click or Enter opens it. `code`: `repo:path#L12`, resolved through `public/code-repos.json`.
- Layout: boxes 250 x 150, a 459 px column pitch, a 150 px row gap.
- `body`: one short sentence per line, separated by `\n` (lines are kept as written). Long bodies clip.
- Dark palette (`fill` / `stroke`): grey `#1e293b` / `#94a3b8`, cyan `#0c2438` / `#38bdf8`, green `#0c2a24` / `#34d399`, violet `#201a38` / `#a78bfa`, rose `#331620` / `#fb7185`, amber `#2e2208` / `#f59e0b`; `font` `#f8fafc`.
- Icons: `/graph/icons/<name>-<strokehex>.svg`, the hex matching the node's `stroke`.
- Edges: `{ id, source, target, color, dashed, label }`; `color` is the source node's `stroke`.
