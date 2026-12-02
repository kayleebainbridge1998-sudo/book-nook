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
let lastPull = null;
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
  await kvSet("dirty", [...dirty]); await kvSet("profile", profile); await kvSet("profileDirty", profileDirty); await kvSet("lastPull", lastPull);
}

/* ---------- lifecycle ---------- */
export async function init(userId) {
  uid = userId; books.clear(); dirty = new Set(); profile = {}; lastPull = null;
  try {
    idb = await openDB("booknook_" + userId);
    const all = await tx("books", "readonly", s => s.getAll());
    (all || []).forEach(b => books.set(b.id, b));
    dirty = new Set((await kvGet("dirty")) || []);
    profile = (await kvGet("profile")) || {};
    profileDirty = !!(await kvGet("profileDirty"));
    lastPull = (await kvGet("lastPull")) || null;
  } catch (e) { console.warn("IndexedDB unavailable, running from memory", e); idb = null; }
  emit();
  sync();
  window.addEventListener("online", () => sync());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
  setInterval(() => { if (dirty.size || profileDirty) sync(); }, 30000);
}
export function reset() { uid = null; idb = null; books.clear(); dirty.clear(); profile = {}; emit(); }

/* ---------- books ---------- */
export const allBooks = () => [...books.values()].filter(b => !b.deleted);
export const getBook = id => { const b = books.get(id); return b && !b.deleted ? b : null; };
export async function saveBook(b, { quiet } = {}) {
  b.updatedAt = new Date().toISOString();
  if (!b.addedAt) b.addedAt = b.updatedAt;
  books.set(b.id, b); dirty.add(b.id);
  await persistBooks([b]); await persistMeta();
  if (!quiet) emit();
  schedulePush();
  return b;
}
export async function saveMany(list) {
  const now = new Date().toISOString();
  list.forEach(b => { b.updatedAt = now; if (!b.addedAt) b.addedAt = now; books.set(b.id, b); dirty.add(b.id); });
  await persistBooks(list); await persistMeta(); emit(); schedulePush();
}
export async function deleteBook(id) {
  const b = books.get(id); if (!b) return;
  b.deleted = true; await saveBook(b);
}

/* ---------- profile / settings ---------- */
export const getProfile = () => profile;
export async function saveProfile(patch) {
  profile = { ...profile, ...patch, updatedAt: new Date().toISOString() };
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
        const rows = chunk.map(b => { const { deleted, ...data } = b; return { id: b.id, user_id: uid, data, deleted: !!deleted, updated_at: b.updatedAt }; });
        const { error } = await sb.from("books").upsert(rows);
        if (error) throw error;
        chunk.forEach(b => { if (books.get(b.id)?.updatedAt === b.updatedAt) dirty.delete(b.id); });
      }
    }
    if (profileDirty) {
      const { error } = await sb.from("profiles").upsert({ id: uid, data: profile, updated_at: profile.updatedAt || new Date().toISOString() });
      if (error) throw error;
      profileDirty = false;
    }
    // 2. download changes made on other devices
    const since = lastPull ? new Date(new Date(lastPull).getTime() - 5 * 60e3).toISOString() : null;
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
        }
        if (!newest || r.updated_at > newest) newest = r.updated_at;
      }
      if (data.length < 1000) break;
      from += 1000;
    }
    const { data: prof, error: pe } = await sb.from("profiles").select("data,updated_at").eq("id", uid).maybeSingle();
    if (pe) throw pe;
    if (prof && (!profile.updatedAt || profile.updatedAt < (prof.data?.updatedAt || prof.updated_at)) && !profileDirty) profile = prof.data || {};
    lastPull = newest;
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
