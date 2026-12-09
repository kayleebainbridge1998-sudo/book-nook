// Test helpers: a static server for the app, and browser "devices" that use the stand-in backend.
// Nothing here talks to the real Supabase project: every request outside the local server is blocked.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const MOCK = fs.readFileSync(new URL("./mock-supabase.js", import.meta.url), "utf8");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp" };
export const blocked = [];
export function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
      if (!p.startsWith(ROOT)) { rsp.writeHead(403); return rsp.end(); }
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
      fs.readFile(p, (e, buf) => {
        if (e) { rsp.writeHead(404); return rsp.end(); }
        rsp.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); rsp.end(buf);
      });
    }).listen(0, "127.0.0.1", () => res({ srv, base: `http://127.0.0.1:${srv.address().port}/` }));
  });
}
export const launch = () => chromium.launch();
export async function device(browser, db, base, { w = 390, h = 844, session = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" });
  await ctx.exposeFunction("__db", (op, p) => db.handle(op, p));
  await ctx.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base + "vendor/supabase.js")) return route.fulfill({ contentType: "application/javascript", body: MOCK });
    if (u.startsWith(base)) return route.continue();
    blocked.push(u); return route.abort();
  });
  // window.__clockOffset (ms) lets a test pretend an edit happened earlier.
  await ctx.addInitScript(() => {
    const D = Date; window.__clockOffset = 0;
    class FakeDate extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + window.__clockOffset); } static now() { return D.now() + window.__clockOffset; } }
    window.Date = FakeDate;
  });
  if (session) await ctx.addInitScript(s => { if (!localStorage.getItem("mock-session")) localStorage.setItem("mock-session", s); }, JSON.stringify(session));
  const page = await ctx.newPage();
  page.errors = []; page.on("pageerror", e => page.errors.push(String(e)));
  return { ctx, page };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export function seed(db, uid, email, fx) {
  db.users.set(email, { id: uid, password: "test-password-123" });
  for (const b of fx.books) { const data = { ...b, updatedAt: b.addedAt }; db.books.set(b.id, { id: b.id, user_id: uid, data, deleted: false, updated_at: b.addedAt }); }
  db.profiles.set(uid, { id: uid, data: fx.profile, updated_at: fx.profile.updatedAt });
}
export const idbBook = (page, uid, id) => page.evaluate(([uid, id]) => new Promise(r => { const q = indexedDB.open("booknook_" + uid); q.onsuccess = () => { const g = q.result.transaction("books").objectStore("books").get(id); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }), [uid, id]);
