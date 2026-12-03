// One fixed address for every named server: http://NAME.localhost:8090/ reaches the server started with `--name NAME`,
// whatever port it got, so a bookmark or an open tab survives a restart on another port.
import { createServer, request } from "node:http";
import { listServers } from "./servers.mjs";

export const DEFAULT_PROXY_PORT = 8090;

// "mercury.localhost:8090" -> "mercury"; anything else (an IP, a bare localhost) -> null.
export function nameFromHost(host) {
  const match = /^([a-z0-9-]+)\.localhost(?::\d+)?$/i.exec(String(host ?? ""));
  return match ? match[1].toLowerCase() : null;
}

// The backend checks Host and Origin against its own NAME.localhost:PORT, so both are rewritten to that.
export function backendHeaders(headers, name, port) {
  const own = `${name}.localhost:${port}`;
  const out = { ...headers, host: own };
  if (out.origin) out.origin = `http://${own}`;
  if (out.referer) { try { const url = new URL(out.referer); out.referer = `http://${own}${url.pathname}${url.search}`; } catch { delete out.referer; } }
  return out;
}

export function startProxy({ storageRoot, port = DEFAULT_PROXY_PORT }) {
  const target = host => {
    const name = nameFromHost(host);
    const row = name && listServers(storageRoot).find(server => server.name === name);
    const backend = row && new URL(row.url).port;
    return backend ? { name, port: backend } : null;
  };
  const known = () => listServers(storageRoot).filter(row => row.name).map(row => row.name).sort();
  const server = createServer((req, res) => {
    const to = target(req.headers.host);
    if (!to) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end(`No ADR server named "${nameFromHost(req.headers.host) ?? req.headers.host}" is running.\nRunning: ${known().join(", ") || "none"}\n`);
      return;
    }
    const upstream = request({ host: "127.0.0.1", port: to.port, method: req.method, path: req.url, headers: backendHeaders(req.headers, to.name, to.port) }, answer => {
      const headers = { ...answer.headers };
      if (headers.location) headers.location = headers.location.replace(new RegExp(`^http://${to.name}\\.localhost:${to.port}`, "i"), `http://${req.headers.host}`);
      res.writeHead(answer.statusCode, headers);
      answer.pipe(res);
    });
    upstream.on("error", () => { if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" }); res.end(`"${to.name}" did not answer on port ${to.port}.\n`); });
    req.pipe(upstream);
  });
  // The page's live-reload websocket goes through the same way.
  server.on("upgrade", (req, socket, head) => {
    const to = target(req.headers.host);
    if (!to) { socket.destroy(); return; }
    const upstream = request({ host: "127.0.0.1", port: to.port, method: req.method, path: req.url, headers: backendHeaders(req.headers, to.name, to.port) });
    upstream.on("upgrade", (answer, backend, backendHead) => {
      const lines = [`HTTP/1.1 ${answer.statusCode} ${answer.statusMessage}`, ...Object.entries(answer.headers).map(([key, value]) => `${key}: ${value}`), "", ""];
      socket.write(lines.join("\r\n"));
      if (backendHead.length) socket.write(backendHead);
      backend.pipe(socket); socket.pipe(backend);
      backend.on("error", () => socket.destroy()); socket.on("error", () => backend.destroy());
    });
    upstream.on("error", () => socket.destroy());
    upstream.end(head);
  });
  return new Promise((resolveStart, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolveStart(server));
  });
}
