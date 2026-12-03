// Minimal local stand-in for Vercel: serves public/ and api/*.js handlers.
// Run: node --env-file=.env scripts/dev.mjs   (http://localhost:3000)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon", ".xml": "application/xml" };
const port = Number(process.env.PORT || 3000);

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    const name = url.pathname.slice(5).replace(/[^a-z-]/g, "");
    let body = "";
    for await (const c of req) body += c;
    const r = Object.assign(req, { query: Object.fromEntries(url.searchParams), body: body ? JSON.parse(body) : {} });
    const out = Object.assign(res, {
      status(c) { res.statusCode = c; return out; },
      json(o) { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); return out; },
    });
    try { (await import(`../api/${name}.js`)).default(r, out); }
    catch (e) { res.statusCode = 404; res.end(String(e)); }
    return;
  }
  const p = normalize(url.pathname === "/" ? "/index.html" : url.pathname).replace(/^(\.\.[\/])+/, "");
  try {
    const data = await readFile(join("public", p));
    res.setHeader("content-type", TYPES[extname(p)] || "application/octet-stream");
    res.end(data);
  } catch { res.statusCode = 404; res.end("not found"); }
}).listen(port, () => console.log(`arcwish dev on http://localhost:${port}`));
