// Tokens an agent spent, read from its own event log (session.usage_record events), per interaction and per queue item.
// `work` is what the model processed fresh: input not served from the prompt cache, plus output. Cache reads are kept apart because they dominate input and cost little.
import { itemTurns } from "./verified-state.mjs";

const empty = () => ({ calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0, work: 0, cost: 0 });
const add = (sum, usage) => {
  const input = usage.inputTokens ?? 0, cacheRead = usage.cacheReadTokens ?? 0, output = usage.outputTokens ?? 0;
  sum.calls += 1;
  sum.input += input;
  sum.output += output;
  sum.cacheRead += cacheRead;
  sum.cacheWrite += usage.cacheWriteTokens ?? 0;
  sum.reasoning += usage.reasoningTokens ?? 0;
  sum.work += Math.max(0, input - cacheRead) + output;
  sum.cost += usage.cost ?? 0;
};

// Usage per interaction (user message number from 1; 0 is anything before the first message), then split over the items that interaction first met.
// An interaction that met n items gives each 1/n of its work and is reported as `sharedWith: n`; one that met none is `unattributed`.
export function tokenUsage(lines, items = []) {
  const perInteraction = new Map();
  const total = empty();
  let interaction = 0, since = null, until = null;
  for (const line of lines) {
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type === "user.message") interaction += 1;
    else if (event.type === "session.usage_record" && event.data?.usage) {
      if (!perInteraction.has(interaction)) perInteraction.set(interaction, empty());
      add(perInteraction.get(interaction), event.data.usage);
      add(total, event.data.usage);
      since ??= event.timestamp;
      until = event.timestamp;
    }
  }
  const turns = itemTurns(lines, items);
  const met = new Map();
  for (const row of turns.items) if (row.interaction !== null) met.set(row.interaction, (met.get(row.interaction) ?? 0) + 1);
  const rows = turns.items.map(row => {
    const sharedWith = met.get(row.interaction) ?? 0;
    const used = perInteraction.get(row.interaction);
    return { id: row.id, test: row.test, interaction: row.interaction, sharedWith, work: used && sharedWith ? Math.round(used.work / sharedWith) : 0, calls: used?.calls ?? 0 };
  });
  const attributed = [...met.keys()].reduce((sum, key) => sum + (perInteraction.get(key)?.work ?? 0), 0);
  return { total, since, until, interactions: perInteraction.size, items: rows, unattributed: total.work - attributed };
}

// Work per usage record as [timestamp ms, work], read incrementally: a log is hundreds of MB, so a file is scanned once and later calls read only what was appended.
const meters = new Map();
export async function usagePoints(file) {
  const { open } = await import("node:fs/promises");
  let meter = meters.get(file);
  if (!meter) meters.set(file, meter = { offset: 0, points: [], tail: "" });
  const handle = await open(file, "r");
  try {
    const { size } = await handle.stat();
    if (size < meter.offset) Object.assign(meter, { offset: 0, points: [], tail: "" });
    const buffer = Buffer.alloc(8 << 20);
    while (meter.offset < size) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, meter.offset);
      if (!bytesRead) break;
      meter.offset += bytesRead;
      const lines = (meter.tail + buffer.toString("utf8", 0, bytesRead)).split("\n");
      meter.tail = lines.pop();
      for (const line of lines) {
        if (!line.includes('"session.usage_record"')) continue;
        try {
          const event = JSON.parse(line), u = event.data?.usage;
          if (u) meter.points.push([Date.parse(event.timestamp), Math.max(0, (u.inputTokens ?? 0) - (u.cacheReadTokens ?? 0)) + (u.outputTokens ?? 0)]);
        } catch { /* cut line */ }
      }
    }
  } finally { await handle.close(); }
  return meter.points;
}

// Total, velocity (work per minute over the last window) and a bucketed series ending now, for the Team panel.
export function tokenTrend(points, now = Date.now(), { buckets = 24, bucketMs = 15 * 60_000, windowMs = 10 * 60_000 } = {}) {
  const series = new Array(buckets).fill(0);
  const start = now - buckets * bucketMs;
  let total = 0, recent = 0;
  for (const [at, work] of points) {
    total += work;
    if (at > now - windowMs && at <= now) recent += work;
    if (at > start && at <= now) series[Math.min(buckets - 1, Math.floor((at - start) / bucketMs))] += work;
  }
  const hour = points.reduce((sum, [at, work]) => at > now - 3600_000 && at <= now ? sum + work : sum, 0);
  return { total, velocity: Math.round(recent / (windowMs / 60_000)), hourVelocity: Math.round(hour / 60), series, bucketMin: bucketMs / 60_000 };
}
