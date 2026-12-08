import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

// Comment gateway: a LAN-facing HTTP API over its own comment store, for a host site that embeds the ADR overlay.
// Plain HTTP on a trusted network, no TLS: do not expose it to the internet (docs/gateway.md).

const MAX_BODY = 8 * 1024 * 1024, MAX_IMAGE = 5 * 1024 * 1024, SESSION_MS = 12 * 3600_000;
const sha = value => createHash("sha256").update(value).digest("hex");
const clip = (value, max, label) => {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(`${label} must be 1 to ${max} characters.`);
  return value;
};

const authFile = dir => join(dir, "auth.json");
const readAuth = dir => { try { return JSON.parse(readFileSync(authFile(dir), "utf8")); } catch { return { tokens: [] }; } };
const writeAuth = (dir, auth) => { mkdirSync(dir, { recursive: true }); writeFileSync(authFile(dir), JSON.stringify(auth, null, 1), { mode: 0o600 }); };
const newSecret = prefix => `${prefix}${randomBytes(24).toString("base64url")}`;

// Both return the secret once; only a hash is kept.
export function setAdminPassword(dir) {
  const password = newSecret("");
  const salt = randomBytes(16).toString("hex");
  writeAuth(dir, { ...readAuth(dir), admin: { salt, hash: scryptSync(password, salt, 32).toString("hex") } });
  return password;
}
export function addToken(dir, name) {
  if (!/^[\w.-]{1,40}$/.test(name ?? "")) throw new Error("A token name is 1 to 40 letters, digits, dots, dashes or underscores.");
  const auth = readAuth(dir);
  if (auth.tokens.some(token => token.name === name)) throw new Error(`A token named "${name}" exists; revoke it first.`);
  const token = newSecret("adr_");
  auth.tokens.push({ name, hash: sha(token), createdAt: new Date().toISOString() });
  writeAuth(dir, auth);
  return token;
}
export function revokeToken(dir, name) {
  const auth = readAuth(dir), before = auth.tokens.length;
  auth.tokens = auth.tokens.filter(token => token.name !== name);
  writeAuth(dir, auth);
  return before !== auth.tokens.length;
}
export const listTokens = dir => readAuth(dir).tokens.map(({ name, createdAt }) => ({ name, createdAt }));

const verifyPassword = (admin, password) => {
  if (!admin || typeof password !== "string") return false;
  const expected = Buffer.from(admin.hash, "hex"), actual = scryptSync(password, admin.salt, 32);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const LOGIN_PAGE = notice => `<!doctype html><meta charset="utf-8"><title>ADR gateway login</title>
<style>body{font:16px system-ui;max-width:26rem;margin:4rem auto;padding:0 1rem}input,button{font:inherit;padding:.4rem;width:100%;box-sizing:border-box;margin:.3rem 0}
.warn{background:#fff3cd;border:1px solid #d4a72c;padding:.6rem;font-size:.9rem}</style>
<h1>ADR admin login</h1>${notice ? `<p>${notice}</p>` : ""}
<form method="post" action="/admin/login"><input type="password" name="password" placeholder="Admin password" autofocus><button>Log in</button></form>
<p class="warn"><b>Plain HTTP, trusted LAN only.</b> No TLS, the cookie is not Secure. Do not expose this gateway to the internet.</p>`;

export function readComments(dir) {
  const comments = new Map();
  let lines = [];
  try { lines = readFileSync(join(dir, "comments.jsonl"), "utf8").split("\n").filter(Boolean); } catch { /* no comments yet */ }
  for (const line of lines) {
    const event = JSON.parse(line);
    if (event.event === "comment") comments.set(event.id, { ...event, replies: [], resolved: false });
    const comment = comments.get(event.commentId);
    if (!comment) continue;
    if (event.event === "reply") comment.replies.push({ id: event.id, by: event.by, at: event.at, text: event.text, ...(event.image ? { image: event.image } : {}) });
    if (event.event === "resolve") Object.assign(comment, { resolved: event.resolved, resolvedBy: event.by, resolvedAt: event.at });
  }
  return comments;
}

// origins: sites allowed to call the API from a browser (CORS). Agents with a Bearer token need no origin.
export async function startGateway({ dir, host = "0.0.0.0", port = 9300, origins = [] }) {
  mkdirSync(join(dir, "images"), { recursive: true });
  const log = join(dir, "comments.jsonl");
  const sessions = new Map(), failures = new Map();
  const comments = readComments(dir);
  const append = event => { appendFileSync(log, JSON.stringify(event) + "\n"); return event; };

  const send = (response, status, body, headers = {}) => {
    const raw = Buffer.isBuffer(body), text = raw || typeof body === "string" ? body : JSON.stringify(body);
    response.writeHead(status, { "Content-Type": typeof body === "string" ? "text/html; charset=utf-8" : "application/json", "Cache-Control": "no-store", ...headers });
    response.end(text);
  };
  const cookieOf = request => /(?:^|;\s*)adr_session=([\w-]+)/.exec(request.headers.cookie ?? "")?.[1];
  const who = request => {
    const bearer = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1];
    if (bearer) { const hit = readAuth(dir).tokens.find(token => token.hash === sha(bearer)); return hit && { by: hit.name, kind: "agent" }; }
    const session = sessions.get(cookieOf(request));
    return session && session.until > Date.now() ? { by: "admin", kind: "human" } : undefined;
  };
  const body = async request => {
    const chunks = []; let size = 0;
    for await (const chunk of request) { size += chunk.length; if (size > MAX_BODY) throw Object.assign(new Error("Request too large."), { status: 413 }); chunks.push(chunk); }
    return Buffer.concat(chunks).toString("utf8");
  };
  const saveImage = data => {
    if (data === undefined) return undefined;
    const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(data));
    const bytes = match && Buffer.from(match[1], "base64");
    if (!bytes?.length || bytes.length > MAX_IMAGE || bytes.subarray(0, 4).toString("hex") !== "89504e47") throw new Error(`An image must be a PNG data URL up to ${MAX_IMAGE / 1048576} MB.`);
    const id = sha(bytes);
    const file = join(dir, "images", `${id}.png`);
    if (!existsSync(file)) writeFileSync(file, bytes);
    return id;
  };
  const view = comment => ({ id: comment.id, url: comment.url, quote: comment.quote, selector: comment.selector, rect: comment.rect, text: comment.text, image: comment.image,
    by: comment.by, at: comment.at, resolved: comment.resolved, replies: comment.replies });

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://gateway");
    const origin = request.headers.origin;
    // A cross-origin browser call needs the origin listed; its credentials (the admin cookie) are allowed only to listed origins.
    const cors = origin && origins.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", Vary: "Origin",
      "Access-Control-Allow-Headers": "authorization, content-type, x-adr-gateway", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" } : {};
    try {
      if (request.method === "OPTIONS") return send(response, cors["Access-Control-Allow-Origin"] ? 204 : 403, "", cors);
      if (request.method === "GET" && url.pathname === "/admin") return send(response, 200, LOGIN_PAGE(who(request) ? "You are logged in." : ""));
      if (request.method === "POST" && url.pathname === "/admin/login") {
        const remote = request.socket.remoteAddress, tries = (failures.get(remote) ?? []).filter(at => Date.now() - at < 60_000);
        if (tries.length >= 5) return send(response, 429, LOGIN_PAGE("Too many attempts; wait a minute."));
        const form = new URLSearchParams(await body(request));
        if (!verifyPassword(readAuth(dir).admin, form.get("password"))) { failures.set(remote, [...tries, Date.now()]); return send(response, 401, LOGIN_PAGE("Wrong password.")); }
        const id = randomUUID();
        sessions.set(id, { until: Date.now() + SESSION_MS });
        return send(response, 200, LOGIN_PAGE("Logged in. Open the site and use the comment overlay."), { "Set-Cookie": `adr_session=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}` });
      }
      if (request.method === "POST" && url.pathname === "/admin/logout") { sessions.delete(cookieOf(request)); return send(response, 200, { ok: true }, { "Set-Cookie": "adr_session=; Max-Age=0; Path=/" }); }
      if (!url.pathname.startsWith("/api/")) return send(response, 404, { error: "Unknown endpoint." });

      const caller = who(request);
      if (!caller) return send(response, 401, { error: "Log in at /admin, or send Authorization: Bearer <token>." }, cors);
      // A cookie can ride along on a forged cross-site form post; this header cannot, so writes with a cookie must carry it.
      if (request.method !== "GET" && caller.kind === "human" && request.headers["x-adr-gateway"] !== "1") return send(response, 403, { error: "Missing x-adr-gateway header." }, cors);
      const reply = (status, payload) => send(response, status, payload, cors);

      if (request.method === "GET" && url.pathname === "/api/me") return reply(200, caller);
      if (request.method === "GET" && url.pathname === "/api/comments") {
        const page = url.searchParams.get("url"), open = url.searchParams.get("open") === "1";
        return reply(200, { comments: [...comments.values()].filter(c => (!page || c.url === page) && (!open || !c.resolved)).map(view) });
      }
      const image = request.method === "GET" && /^\/api\/images\/([\da-f]{64})$/.exec(url.pathname);
      if (image) {
        const file = join(dir, "images", `${image[1]}.png`);
        if (!existsSync(file)) return reply(404, { error: "Unknown image." });
        return send(response, 200, readFileSync(file), { ...cors, "Content-Type": "image/png", "Cache-Control": "private, max-age=31536000, immutable" });
      }
      if (request.method !== "POST") return reply(404, { error: "Unknown endpoint." });
      let input;
      try { input = JSON.parse(await body(request)); } catch (error) { return reply(error.status ?? 400, { error: error.status ? error.message : "The body must be JSON." }); }
      if (url.pathname === "/api/comments") {
        let page;
        try { page = new URL(clip(input.url, 2048, "url")).href; } catch { return reply(400, { error: "url must be the absolute page URL." }); }
        const event = append({ event: "comment", id: randomUUID(), url: page, quote: input.quote === undefined ? "" : String(input.quote).slice(0, 4096), selector: input.selector === undefined ? undefined : String(input.selector).slice(0, 1024),
          rect: input.rect, text: clip(input.text, 4000, "text"), image: saveImage(input.image), by: caller.by, at: new Date().toISOString() });
        comments.set(event.id, { ...event, replies: [], resolved: false });
        return reply(200, view(comments.get(event.id)));
      }
      const action = /^\/api\/comments\/([\w-]{36})\/(reply|resolve)$/.exec(url.pathname);
      const comment = action && comments.get(action[1]);
      if (!action) return reply(404, { error: "Unknown endpoint." });
      if (!comment) return reply(404, { error: "Unknown comment." });
      if (action[2] === "reply") {
        const event = append({ event: "reply", commentId: comment.id, id: randomUUID(), by: caller.by, at: new Date().toISOString(), text: clip(input.text, 4000, "text"), image: saveImage(input.image) });
        comment.replies.push({ id: event.id, by: event.by, at: event.at, text: event.text, ...(event.image ? { image: event.image } : {}) });
      } else {
        const event = append({ event: "resolve", commentId: comment.id, resolved: input.resolved !== false, by: caller.by, at: new Date().toISOString() });
        Object.assign(comment, { resolved: event.resolved, resolvedBy: event.by, resolvedAt: event.at });
      }
      return reply(200, view(comment));
    } catch (error) {
      send(response, error.status ?? 400, { error: error.message }, cors);
    }
  });
  await new Promise((done, fail) => { server.once("error", fail); server.listen(port, host, done); });
  return { server, port: server.address().port, close: () => new Promise(done => server.close(done)) };
}
