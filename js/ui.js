// Shared UI pieces: action registry, sheets, toasts, ratings, covers, spines, charts, confetti.
import { esc, isLight, colorFor } from "./util.js";

/* ---------- actions: <button data-act="name"> calls acts.name(el, event) ---------- */
export const acts = {};
export const on = (name, fn) => { acts[name] = fn; };

/* ---------- sheets ---------- */
const layer = () => document.getElementById("layer");
let sheetOpen = false;
export function sheet(html, { onClose } = {}) {
  layer().innerHTML = `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div></div>`;
  const title = layer().querySelector(".big-q");
  if (title) { title.id = "sheetTitle"; title.setAttribute("role", "heading"); title.setAttribute("aria-level", "2"); layer().querySelector(".sheet").setAttribute("aria-labelledby", "sheetTitle"); }
  sheetOpen = true; sheet._onClose = onClose;
  const first = layer().querySelector(".sheet input:not([type=hidden]):not([type=range]),.sheet textarea");
  if (first && first.dataset.autofocus !== undefined) first.focus();
}
export function closeSheet() {
  if (!sheetOpen) return;
  layer().innerHTML = ""; sheetOpen = false;
  const cb = sheet._onClose; sheet._onClose = null; if (cb) cb();
}
export const isSheetOpen = () => sheetOpen;

/* ---------- toast ---------- */
let toastT;
export function toast(msg, ms = 2600) {
  const el = document.getElementById("toast"); el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------- ratings ---------- */
export function stars(v) {
  v = +v || 0;
  return `<span class="rate" role="img" aria-label="${v} out of 5 stars"><span class="base">★★★★★</span><span class="fill" style="width:${v / 5 * 100}%">★★★★★</span></span>`;
}
export function chillies(v) {
  const n = Math.round(+v || 0);
  return `<span class="chili" role="img" aria-label="spice ${n} out of 5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? "on" : ""}">🌶️</i>`).join("")}</span>`;
}

/* ---------- covers & spines ---------- */
export const bookColor = b => b.color || colorFor(b.title || b.id);
export const coverImg = (url, z = 1, px = 50, py = 50) =>
  `<img src="${esc(url)}" alt="" loading="lazy" draggable="false" referrerpolicy="no-referrer" style="object-position:${px}% ${py}%;transform:scale(${z})" onerror="this.remove()">`;
/** The title printed on a book with no cover photo, sized so all of it fits (cqw = 1% of the cover's width). */
export function coverTitle(title) {
  const t = String(title || ""), word = Math.max(1, ...t.split(/[\s-]+/).map(w => w.length));
  const size = Math.min(20, 115 / Math.sqrt(t.length || 1), 175 / word);
  return `<span class="ct" style="--ct:${size.toFixed(1)}cqw">${esc(t)}</span>`;
}
export const coverHTML = (b, cls = "cover", style = "") => {
  const c = b.coverCrop || {};
  return `<div class="${cls}" style="background:${bookColor(b)};${style}">${coverTitle(b.title)}${b.cover ? coverImg(b.cover, c.z, c.px, c.py) : ""}</div>`;
};
/** The title decides the spine's size: one line if it fits, otherwise two lines on a wider, taller spine; very long titles shrink so the whole title always shows. */
export function spineSize(title, seed, pages) {
  const len = (title || "").length, CH = .6;
  let h = 112 + (pages ? Math.min(30, pages / 25) : (seed * 29) % 22), fs = 11;
  let per = Math.floor((h - 14) / (fs * CH));
  if (len <= per) return { h, fs, w: Math.round(fs * 1.2 + 14) };
  const need = Math.ceil(len / 2) * fs * CH + 14; h = Math.min(160, Math.max(h, Math.ceil(need)));
  per = Math.floor((h - 14) / (fs * CH));
  if (len > per * 2 - 2) fs = Math.max(7.5, Math.floor((h - 14) * 2 / (len * CH) * 10) / 10);
  return { h, fs, w: Math.round(2 * fs * 1.18 + 14) };
}
export function spine(b) {
  let seed = 0; for (const c of String(b.id)) seed = (seed + c.charCodeAt(0)) % 997;
  const s = spineSize(b.title, seed, +b.pages || 0), col = bookColor(b);
  return `<button class="spine ${isLight(col) ? "light" : ""}" data-act="book" data-id="${b.id}" style="background:${col};height:${s.h}px;width:${s.w}px;font-size:${s.fs}px" title="${esc(b.title)}">${esc(b.title)}</button>`;
}

/* ---------- charts ---------- */
const C = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
/** Up to 5 slices; anything beyond folds into "Other". */
export function donut(rows, center, sub) {
  rows = rows.filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  if (rows.length > 5) { const rest = rows.slice(4).reduce((a, r) => a + r[1], 0); rows = [...rows.slice(0, 4), ["Other", rest]]; }
  const tot = rows.reduce((a, d) => a + d[1], 0);
  if (!tot) return `<p class="sub">Nothing to show yet.</p>`;
  const r = 42, L = 2 * Math.PI * r; let off = 0;
  const segs = rows.map(([n, v], i) => {
    const len = v / tot * L;
    const s = `<circle cx="56" cy="56" r="${r}" fill="none" stroke="${C[i]}" stroke-width="16" stroke-dasharray="${Math.max(len - (rows.length > 1 ? 2 : 0), 0.5)} ${L}" stroke-dashoffset="${-off}" data-tip="${esc(n)}: ${v} (${Math.round(v / tot * 100)}%)" tabindex="0"/>`;
    off += len; return s;
  }).join("");
  return `<div class="wheel"><svg viewBox="0 0 112 112" role="img" aria-label="${esc(sub)}"><g transform="rotate(-90 56 56)">${segs}</g><text x="56" y="55" text-anchor="middle" font-size="18" font-weight="800" fill="var(--ink)">${esc(center)}</text><text x="56" y="70" text-anchor="middle" font-size="9" fill="var(--muted)">${esc(sub)}</text></svg>
  <div class="lg">${rows.map(([n, v], i) => `<span><i style="background:${C[i]}"></i><s>${esc(n)}</s><em>${Math.round(v / tot * 100)}%</em></span>`).join("")}</div></div>`;
}
export function vbars(rows, unit, hiIdx) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="vbars">${rows.map(([l, v], i) => `<div class="col" data-tip="${esc(l)}: ${v.toLocaleString()} ${unit}" tabindex="0">${(i === hiIdx || v === max) && v ? `<em>${v.toLocaleString()}</em>` : ""}<b style="height:${v / max * 86}%;${i === hiIdx ? "" : "opacity:.75"}"></b></div>`).join("")}</div>
  <div class="xlab">${rows.map(([l]) => `<span>${esc(l[0])}</span>`).join("")}</div>`;
}
export function hbars(rows, unit) {
  if (!rows.length) return `<p class="sub">Nothing to show yet.</p>`;
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="hb">${rows.map(([l, v]) => `<span class="lbl">${esc(l)}</span><span class="trk" data-tip="${esc(l)}: ${v} ${unit}"><b style="width:${v / max * 100}%"></b></span><span class="v">${v}</span>`).join("")}</div>`;
}

/* ---------- chart tooltips ---------- */
export function initTips() {
  const tip = document.getElementById("tip");
  const show = e => {
    const t = e.target.closest && e.target.closest("[data-tip]"); if (!t) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const r = t.getBoundingClientRect(); const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top;
    tip.style.left = Math.min(Math.max(8, x - tip.offsetWidth / 2), innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = Math.max(8, y - 40) + "px";
  };
  document.addEventListener("pointermove", show); document.addEventListener("pointerdown", show); document.addEventListener("focusin", show);
  document.addEventListener("scroll", () => tip.hidden = true, true);
}

/* ---------- bats ---------- */
export const BAT = '<svg viewBox="0 0 64 30" aria-hidden="true"><path d="M32 9c1.5-3 3-5 3-5l1.2 4.2C42 4 50 3 63 6c-6 2-9 6-9 12-4-4-9-4-12 0-2-3-5-4-7-3-1-.5-2-.5-3 0s-2-.5-3 0c-2-1-5 0-7 3-3-4-8-4-12 0 0-6-3-10-9-12C14 3 22 4 27.8 8.2L29 4s1.5 2 3 5z"/></svg>';
/** Bat confetti. Pass { emoji: "🍆" } to mix an emoji in (used for 5-chilli books). */
export function bats({ emoji } = {}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.getElementById("fx"), app = document.querySelector(".app"), x = c.getContext("2d");
  c.width = app.clientWidth; c.height = app.clientHeight;
  const cols = ["#8fae79", "#f4e7c9", "#4d6243", "#d9962e", "#c0634f"], batCols = ["#2b3326", "#4d6243", "#6b8560", "#1e2619"];
  const P = Array.from({ length: emoji ? 120 : 100 }, (_, i) => {
    const em = emoji && i % 3 === 0, isBat = !em && i % 5 < 3;
    return { x: c.width / 2, y: c.height * .45, vx: (Math.random() - .5) * 12, vy: -Math.random() * 11 - 3, s: isBat ? 10 + Math.random() * 9 : em ? 22 + Math.random() * 12 : 5 + Math.random() * 4, bat: isBat, em, bc: batCols[i % 4], c: cols[i % 5], r: Math.random() * 6, f: Math.random() * 6 };
  });
  let n = 0;
  (function f() {
    x.clearRect(0, 0, c.width, c.height);
    P.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += p.bat ? .12 : .3; p.r += .08; p.f += .4; x.save(); x.translate(p.x, p.y);
      if (p.em) { x.rotate(Math.sin(p.r) * .6); x.font = `${Math.round(p.s)}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(emoji, 0, 0); }
      else if (p.bat) { x.fillStyle = p.bc; x.scale(1, .7 + Math.abs(Math.sin(p.f)) * .5); x.beginPath(); x.moveTo(-p.s, 0); x.quadraticCurveTo(-p.s / 2, -p.s / 1.3, 0, -2); x.quadraticCurveTo(p.s / 2, -p.s / 1.3, p.s, 0); x.quadraticCurveTo(p.s / 2, -p.s / 4, 0, 3); x.quadraticCurveTo(-p.s / 2, -p.s / 4, -p.s, 0); x.fill(); }
      else { x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); }
      x.restore();
    });
    if (++n < 140) requestAnimationFrame(f); else x.clearRect(0, 0, c.width, c.height);
  })();
}
