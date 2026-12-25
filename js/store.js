// Data layer: books and settings live in IndexedDB on the device (works offline)
// and sync to Supabase so nothing is lost if browser data is cleared.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

let uid = null, idb = null;
const books = new Map();
let profile = {};
let dirty = new Set();          // book ids waiting to upload
let profileDirty = false;
let lastPull = null, lastFull = 0;   // newest change downloaded so far; when everything was last downloaded
const listeners = new Set();
export const syncState = { status: "idle", last: null, error: "" }; // idle | syncing | offline | error

export const onChange = fn => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

/* ---------- IndexedDB ---------- */
function openDB(name) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("books", { keyPath: "id" }); d.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = (store, mode, fn) => new Promise((res, rej) => {
  const t = idb.transaction(store, mode); const s = t.objectStore(store); const out = fn(s);
  t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error);
});
const kvGet = k => new Promise(res => { const r = idb.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
const kvSet = (k, v) => tx("kv", "readwrite", s => s.put(v, k));

async function persistBooks(list) { if (idb) await tx("books", "readwrite", s => list.forEach(b => s.put(b))); }
async function persistMeta() {
  if (!idb) return;
  await kvSet("dirty", [...dirty]); await kvSet("profile", profile); await kvSet("profileDirty", profileDirty); await kvSet("lastPull", lastPull); await kvSet("lastFull", lastFull);
}

/* ---------- lifecycle ---------- */
export async function init(userId) {
  uid = userId; books.clear(); dirty = new Set(); profile = {}; lastPull = null; lastFull = 0;
  try {
    idb = await openDB("booknook_" + userId);
    const all = await tx("books", "readonly", s => s.getAll());
    (all || []).forEach(b => books.set(b.id, b));
    dirty = new Set((await kvGet("dirty")) || []);
    profile = (await kvGet("profile")) || {};
    profileDirty = !!(await kvGet("profileDirty"));
    lastPull = (await kvGet("lastPull")) || null;
    lastFull = (await kvGet("lastFull")) || 0;
  } catch (e) { console.warn("IndexedDB unavailable, running from memory", e); idb = null; }
  emit();
  sync();
  if (!wired) {
    wired = true;
    window.addEventListener("online", () => sync());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
    setInterval(() => { if (dirty.size || profileDirty) sync(); }, 30000);
  }
}
let wired = false;
export function reset() { try { idb?.close(); } catch { } uid = null; idb = null; books.clear(); dirty.clear(); profile = {}; profileDirty = false; lastPull = null; lastFull = 0; emit(); }
/** Delete this account's copy of the library from the device (used on sign-out). */
export async function wipeLocal(userId) {
  reset();
  await new Promise(res => { const r = indexedDB.deleteDatabase("booknook_" + userId); r.onsuccess = r.onerror = r.onblocked = () => res(); });
}

/** The time to stamp on a change: now, but always later than the version being changed. Without this, an edit made on
 *  a device whose clock runs slow looks older than the copy it replaced, and the other devices ignore it. */
function stampAfter(...previous) {
  let t = Date.now();
  for (const p of previous) { const v = Date.parse(p || ""); if (v >= t) t = v + 1; }
  return new Date(t).toISOString();
}

/* ---------- books ---------- */
export const allBooks = () => [...books.values()].filter(b => !b.deleted);
export const getBook = id => { const b = books.get(id); return b && !b.deleted ? b : null; };
export async function saveBook(b, { quiet } = {}) {
  b.updatedAt = stampAfter(b.updatedAt, books.get(b.id)?.updatedAt);
  if (!b.addedAt) b.addedAt = b.updatedAt;
  books.set(b.id, b); dirty.add(b.id);
  await persistBooks([b]); await persistMeta();
  if (!quiet) emit();
  schedulePush();
  return b;
}
export async function saveMany(list) {
  const now = new Date().toISOString();
  list.forEach(b => { b.updatedAt = stampAfter(b.updatedAt, books.get(b.id)?.updatedAt); if (!b.addedAt) b.addedAt = now; books.set(b.id, b); dirty.add(b.id); });
  await persistBooks(list); await persistMeta(); emit(); schedulePush();
}
export async function deleteBook(id) {
  const b = books.get(id); if (!b) return;
  b.deleted = true; await saveBook(b);
}

/* ---------- profile / settings ---------- */
export const getProfile = () => profile;
export async function saveProfile(patch) {
  const ts = { ...(profile._ts || {}) };
  // Remember when each setting last changed, so two devices' changes can be merged field by field.
  for (const [k, v] of Object.entries(patch)) {
    if (k === "pet" && v && typeof v === "object") {
      const old = profile.pet || {};
      for (const sk of new Set([...Object.keys(old), ...Object.keys(v)])) if (JSON.stringify(old[sk]) !== JSON.stringify(v[sk])) ts["pet." + sk] = stampAfter(ts["pet." + sk]);
    } else ts[k] = stampAfter(ts[k]);
  }
  profile = { ...profile, ...patch, _ts: ts, updatedAt: stampAfter(profile.updatedAt) };
  profileDirty = true; await persistMeta(); emit(); schedulePush();
}

/* ---------- sync ---------- */
let pushTimer = null, syncing = null;
function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(() => sync(), 1500); }

export function sync() {
  if (!uid) return Promise.resolve();
  if (syncing) return syncing;
  syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  if (!navigator.onLine) { syncState.status = "offline"; emit(); return; }
  syncState.status = "syncing"; syncState.error = ""; emit();
  try {
    // 1. upload local changes
    if (dirty.size) {
      const ids = [...dirty];
      for (let i = 0; i < ids.length; i += 200) {
        const chunk = ids.slice(i, i + 200).map(id => books.get(id)).filter(Boolean);
        // updated_at is the upload time (not the edit time), so other devices' "changed since" downloads
        // also pick up edits that were made offline and uploaded later. The edit time stays in data.updatedAt.
        // "now" is filled in by the database from its own clock, so a wrong clock on this device can't hide the change.
        const rows = chunk.map(b => { const { deleted, ...data } = b; return { id: b.id, user_id: uid, data, deleted: !!deleted, updated_at: "now" }; });
        const { error } = await sb.from("books").upsert(rows);
        if (error) throw error;
        chunk.forEach(b => { if (books.get(b.id)?.updatedAt === b.updatedAt) dirty.delete(b.id); });
      }
    }
    // Settings: download, merge field by field with this device's changes, then upload the merged copy.
    const { data: prof, error: pe } = await sb.from("profiles").select("data,updated_at").eq("id", uid).maybeSingle();
    if (pe) throw pe;
    const remote = prof ? { ...(prof.data || {}), updatedAt: prof.data?.updatedAt || prof.updated_at } : null;
    if (remote) profile = mergeProfiles(profile, remote);
    if (profileDirty) {
      const snap = profile.updatedAt;
      const { error } = await sb.from("profiles").upsert({ id: uid, data: profile, updated_at: "now" });
      if (error) throw error;
      if (profile.updatedAt === snap) profileDirty = false;
    }
    // 2. download changes made on other devices
    // Once a day, download everything instead: that catches anything an older version of the app stamped with a wrong clock.
    const full = !lastPull || !(Math.abs(Date.now() - lastFull) < 24 * 3600e3);
    const since = !full ? new Date(new Date(lastPull).getTime() - 5 * 60e3).toISOString() : null;
    let from = 0, newest = lastPull, changed = [];
    for (;;) {
      let q = sb.from("books").select("id,data,deleted,updated_at").order("updated_at", { ascending: true }).range(from, from + 999);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error) throw error;
      for (const r of data) {
        const local = books.get(r.id);
        const remoteTime = r.data?.updatedAt || r.updated_at;
        if (!local || (!dirty.has(r.id) && (local.updatedAt || "") < remoteTime) || (dirty.has(r.id) && (local.updatedAt || "") < remoteTime)) {
          const b = { ...r.data, id: r.id, deleted: r.deleted, updatedAt: remoteTime };
          books.set(r.id, b); changed.push(b); dirty.delete(r.id);
        } else if (!dirty.has(r.id) && r.data?.updatedAt && local.updatedAt > r.data.updatedAt) {
          // This device has the newer version (another device uploaded an older offline edit over it): send it again.
          dirty.add(r.id); schedulePush();
        }
        if (!newest || r.updated_at > newest) newest = r.updated_at;
      }
      if (data.length < 1000) break;
      from += 1000;
    }
    lastPull = newest; if (full) lastFull = Date.now();
    if (changed.length) await persistBooks(changed);
    await persistMeta();
    syncState.status = "idle"; syncState.last = new Date();
  } catch (e) {
    console.warn("sync failed", e);
    syncState.status = navigator.onLine ? "error" : "offline";
    syncState.error = [e.code, e.message || String(e), e.details, e.hint].filter(Boolean).join(" · ");
  }
  emit();
}
/** Merge two copies of the settings: for each setting the most recent change wins.
 *  Bat purchases, claimed rewards and celebrated goals only ever grow, so those are combined. */
export function mergeProfiles(local, remote) {
  const lt = local._ts || {}, rt = remote._ts || {};
  const localNewer = (local.updatedAt || "") >= (remote.updatedAt || "");
  const pick = (key, l, r, hasL, hasR) => {
    if (!hasR) return l; if (!hasL) return r;
    const a = lt[key] || "", b = rt[key] || "";
    if (a !== b) return a > b ? l : r;
    return localNewer ? l : r;
  };
  const out = {}, ts = { ...rt };
  for (const [k, v] of Object.entries(lt)) if (!ts[k] || v > ts[k]) ts[k] = v;
  const union = (a, b) => ({ ...(b || {}), ...(a || {}) });
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    if (k === "_ts" || k === "updatedAt") continue;
    if (k === "celebrated") { out[k] = union(local[k], remote[k]); continue; }
    if (k === "pet") {
      const l = local.pet || {}, r = remote.pet || {}, p = {};
      for (const sk of new Set([...Object.keys(l), ...Object.keys(r)])) {
        p[sk] = sk === "owned" || sk === "claimed" ? union(l[sk], r[sk]) : pick("pet." + sk, l[sk], r[sk], sk in l, sk in r);
      }
      out.pet = p; continue;
    }
    out[k] = pick(k, local[k], remote[k], k in local, k in remote);
  }
  out._ts = ts;
  out.updatedAt = localNewer ? local.updatedAt : remote.updatedAt;
  return out;
}
export const pendingCount = () => dirty.size + (profileDirty ? 1 : 0);

/* ---------- cover photos ---------- */
export async function uploadCover(blob, bookId) {
  const path = `${uid}/${bookId}-${Date.now()}.jpg`;
  const { error } = await sb.storage.from("covers").upload(path, blob, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
  return sb.storage.from("covers").getPublicUrl(path).data.publicUrl;
}

/* ---------- backup ---------- */
export function exportAll() {
  return JSON.stringify({ app: "Book Nook", exportedAt: new Date().toISOString(), profile, books: allBooks() }, null, 1);
}
