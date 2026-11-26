// Local stand-in for Cloudflare Pages: static files + the Functions, with D1 (SQLite), R2 (memory) and an Access login token.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { DatabaseSync } from "node:sqlite"; import crypto from "node:crypto";
const ROOT = process.argv[2]; const PORT = +process.argv[3] || 8788; const NODB = process.argv.includes("--nodb");
const imp = (p) => import("file://" + path.join(ROOT, p));
const F = { catalog: await imp("functions/api/catalog.js"), mw: await imp("functions/api/admin/_middleware.js"), acat: await imp("functions/api/admin/catalog.js"),
  hist: await imp("functions/api/admin/history.js"), up: await imp("functions/api/admin/upload.js"), img: await imp("functions/img/[[path]].js"), p: await imp("functions/p/[[path]].js") };
const sq = new DatabaseSync(":memory:");
const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), first: async () => sq.prepare(sql.replace(/\?(\d+)/g, "?")).get(...order(sql, args)) ?? null,
  all: async () => ({ results: sq.prepare(sql.replace(/\?(\d+)/g, "?")).all(...order(sql, args)) }), run: async () => sq.prepare(sql.replace(/\?(\d+)/g, "?")).run(...order(sql, args)) });
function order(sql, args) { const m = [...sql.matchAll(/\?(\d+)/g)].map((x) => +x[1] - 1); return m.length ? m.map((i) => args[i]) : args; }
const DB = { prepare: (s) => stmt(s), batch: async (list) => { for (const s of list) await s.run(); } };
const r2 = new Map();
const IMAGES = { put: async (k, b, o) => r2.set(k, { b: Buffer.from(b), ct: o.httpMetadata.contentType }), get: async (k) => { const o = r2.get(k); return o && { body: o.b, httpEtag: '"e"', writeHttpMetadata: (h) => h.set("content-type", o.ct) }; } };
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" };
const team = "ama.cloudflareaccess.com", aud = "test-aud";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (email) => { const h = b64({ alg: "RS256", kid: "k1" }), p = b64({ aud: [aud], iss: "https://" + team, exp: Math.floor(Date.now() / 1000) + 3600, email }); return `${h}.${p}.${crypto.sign("sha256", Buffer.from(h + "." + p), privateKey).toString("base64url")}`; };
const realFetch = globalThis.fetch; globalThis.fetch = async (u, o) => String(u).includes("/cdn-cgi/access/certs") ? new Response(JSON.stringify({ keys: [jwk] })) : realFetch(u, o);
const ASSETS = { fetch: async (u) => { const f = path.join(ROOT, new URL(u).pathname); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response("nf", { status: 404 }); } };
const env = { DB: NODB ? undefined : DB, IMAGES: NODB ? undefined : IMAGES, ASSETS, ACCESS_AUD: aud, ACCESS_TEAM_DOMAIN: team };
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`); const chunks = []; for await (const c of req) chunks.push(c);
  const headers = new Headers(req.headers); if (url.pathname.startsWith("/api/admin") && !req.headers["x-no-auth"]) headers.set("Cf-Access-Jwt-Assertion", token("ama.company.2008@icloud.com"));
  const request = new Request(url, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const send = async (r) => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); };
  const h = (mod) => mod["onRequest" + req.method[0] + req.method.slice(1).toLowerCase()];
  try {
    const p = url.pathname;
    if (p === "/api/catalog") return send(await F.catalog.onRequestGet({ env, request }));
    if (p.startsWith("/api/admin/")) {
      const mod = { "/api/admin/catalog": F.acat, "/api/admin/history": F.hist, "/api/admin/upload": F.up }[p];
      const ctx = { env, request, data: {}, next: async () => { const fn = mod && h(mod); return fn ? fn(ctx) : new Response("405", { status: 405 }); } };
      return send(await F.mw.onRequest(ctx));
    }
    if (p.startsWith("/img/")) return send(await F.img.onRequestGet({ env, params: { path: p.slice(5).split("/") } }));
    if (p.startsWith("/p/")) return send(await F.p.onRequestGet({ env, request, params: { path: p.slice(3).split("/").filter(Boolean) } }));
    let f = path.join(ROOT, decodeURIComponent(p)); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end("nf"); }
    res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); res.end(fs.readFileSync(f));
  } catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
}).listen(PORT, () => console.log("ready", PORT));
