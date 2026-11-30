// Small shared helpers.
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const MONTH = ["January","February","March","April","May","June","July","August","September","October","November","December"];
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));

const pad = n => String(n).padStart(2, "0");
/** Local date as YYYY-MM-DD */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDay();
/** "2026-11-08" -> "Nov 8" (adds year if not this year) */
export function fmtDay(iso, withYear) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const yr = withYear || y !== new Date().getFullYear() ? `, ${y}` : "";
  return `${MON[m - 1]} ${d}${yr}`;
}
/** datetime-local value -> "Nov 8, 1:00 pm" */
export function fmtDT(v) {
  const d = new Date(v); if (isNaN(d)) return "";
  let h = d.getHours(); const m = pad(d.getMinutes()), ap = h < 12 ? "am" : "pm"; h = h % 12 || 12;
  return `${fmtDay(isoDay(d))}, ${h}:${m} ${ap}`;
}
/** human duration between two datetimes */
export function dur(a, b) {
  const ms = new Date(b) - new Date(a); if (!(ms > 0)) return "";
  const min = Math.round(ms / 6e4); if (min < 60) return min + " min";
  const h = Math.floor(min / 60), mm = min % 60; if (h < 48) return h + " hr" + (mm ? " " + mm + " min" : "");
  return Math.round(h / 24) + " days";
}
/** reading time in hours (for "fastest read"); null if unknown */
export function readingHours(b) {
  const t = b.time;
  if (t && t.mode === "exact") { const ms = new Date(t.e) - new Date(t.s); return ms > 0 ? ms / 36e5 : null; }
  if (t && t.mode === "approx" && t.v > 0) return t.u === "min" ? t.v / 60 : t.u === "days" ? t.v * 24 : t.v;
  if (b.start && b.end) { const days = (new Date(b.end) - new Date(b.start)) / 864e5; return days >= 0 ? (days + 1) * 24 : null; }
  return null;
}
export function fmtTime(t) {
  if (!t) return "";
  if (t.mode === "exact") return dur(t.s, t.e);
  const u = t.u === "days" && +t.v === 1 ? "day" : t.u;
  return `About ${t.v} ${u}`;
}
export function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Spine colours for books without a cover colour yet
export const SPINE_COLS = ["#6d2f3a","#3d5a4a","#2f2a50","#c9a24a","#7a5c9e","#2f6f8f","#a84a3a","#5a2440","#4a6a8a","#6d7f3a","#d77a8f","#e59a6e","#78a6a0","#4a4458","#8a2f3c","#262230"];
export const colorFor = str => { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return SPINE_COLS[h % SPINE_COLS.length]; };
export function isLight(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return false;
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 170;
}
export const plural = (n, w, p) => `${n.toLocaleString()} ${n === 1 ? w : (p || w + "s")}`;
export const norm = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
