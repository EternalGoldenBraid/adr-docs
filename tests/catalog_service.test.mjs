import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = new URL("../scripts/gates/catalog_service.py", import.meta.url).pathname;

test("catalog files carry a content-hash ETag, revalidate with 304, and ignore a stale range", async () => {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  mkdirSync(join(root, "exp", "run1"), { recursive: true });
  const body = Buffer.from("0123456789".repeat(100));
  writeFileSync(join(root, "exp", "run1", "video.mp4"), body);
  writeFileSync(join(root, "exp", "run1", "manifest.json"), JSON.stringify({ run: "run1", items: [{ file: "video.mp4" }] }));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn("python3", [script, "--root", root, "--port", String(port)], { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/runs/exp/run1/video.mp4`;
  try {
    let res;
    for (let i = 0; i < 50; i++) {
      try { res = await fetch(url); break; } catch { await new Promise(r => setTimeout(r, 100)); }
    }
    const tag = `"${createHash("sha256").update(body).digest("hex")}"`;
    assert.equal(res.headers.get("etag"), tag);
    assert.equal(res.headers.get("cache-control"), "no-cache");
    assert.equal((await fetch(url, { headers: { "If-None-Match": tag } })).status, 304);
    assert.equal((await fetch(url, { method: "HEAD" })).headers.get("content-length"), String(body.length));
    const part = await fetch(url, { headers: { Range: "bytes=0-9", "If-Range": tag } });
    assert.equal(part.status, 206);
    const stale = await fetch(url, { headers: { Range: "bytes=0-9", "If-Range": '"old"' } });
    assert.equal(stale.status, 200);
    assert.equal((await stale.arrayBuffer()).byteLength, body.length);
  } finally {
    child.kill();
  }
});
