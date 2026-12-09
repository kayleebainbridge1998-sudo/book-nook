// The rating & review part of the Edit Book form.
// Quick path: one overall star rating. Everything else sits in optional groups that start closed
// and show a one-line summary of what's saved. Field ids and saved values are unchanged
// (rating, spice, cats, moods, pace, tropes, review, summary, favChar, quotes), so collectDraft()
// in book.js and every stat, filter and challenge that reads them keep working.
import { esc, norm } from "../util.js";
import { S } from "../state.js";
import { on } from "../ui.js";
import { CATS, MOODS, PACES } from "../consts.js";

const num = v => (+v).toFixed(2).replace(/\.?0+$/, "");
const catId = c => "e-cat-" + c.replace(/\s/g, "_");
const isSet = v => v !== "" && v != null;
let tropePool = [];

/* ---------- controls ---------- */
/** Star rating, 0–5 in quarter steps. A real range input (keyboard + screen readers) sits under the
 *  stars; tapping or sliding across the stars sets the nearest quarter. data-set="0" means "not rated". */
export function starPicker(id, label, v, big) {
  const set = isSet(v), val = set ? +v : 0;
  return `<div class="srate${big ? " big" : ""}">
   <span class="sname" id="${id}-l">${esc(label)}</span>
   <div class="sstars" data-rate="${id}">
    <span class="rate" aria-hidden="true"><span class="base">★★★★★</span><span class="fill" id="${id}-fill" style="width:${val / 5 * 100}%">★★★★★</span></span>
    <input type="range" class="srange" id="${id}" min="0" max="5" step="0.25" value="${val}" data-set="${set ? 1 : 0}" aria-labelledby="${id}-l" aria-valuetext="${set ? num(val) + " out of 5 stars" : "Not rated"}">
   </div>
   <span class="sval${!set && big ? " hint" : ""}" id="${id}-v">${set ? num(val) : big ? "Tap to rate" : "–"}</span>
   <button type="button" class="sclear" data-act="rateClear" data-for="${id}" ${set ? "" : "hidden"} aria-label="Clear ${esc(label)} rating">✕</button>
  </div>`;
}
/** Spice, whole numbers 0–5 (0 = "no spice", which is different from not rated). Tap again to clear. */
export function spicePicker(id, label, v) {
  const set = isSet(v), n = set ? +v : -1;
  return `<div class="srate spice">
   <span class="sname" id="${id}-l">${esc(label)}</span>
   <div class="spick" role="group" aria-labelledby="${id}-l" data-spice="${id}">
    <button type="button" class="none${n === 0 ? " on" : ""}" data-act="spiceSet" data-for="${id}" data-v="0" aria-pressed="${n === 0}">None</button>
    ${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= n ? "lit" : ""}${i === n ? " on" : ""}" data-act="spiceSet" data-for="${id}" data-v="${i}" aria-pressed="${i === n}" aria-label="${i} out of 5">🌶️</button>`).join("")}
   </div>
   <input type="hidden" id="${id}" value="${set ? n : 0}" data-set="${set ? 1 : 0}">
  </div>`;
}

/* ---------- the section ---------- */
export function reviewSection(d, allTropes) {
  tropePool = allTropes;
  const moods = d.moods || [], tropes = d.tropes || [], cats = d.cats || {};
  const notes = [["review", "Review"], ["summary", "Summary"], ["favChar", "Favourite character"], ["quotes", "Favourite quotes"]];
  const hasNote = k => k === "quotes" ? (d.quotes || []).length > 0 : !!d[k];
  const group = (g, title, body) => `<details class="rvg" data-g="${g}"><summary><span class="rvt">${title}</span><span class="rvs" id="rvs-${g}"></span></summary><div class="rvb">${body}</div></details>`;
  const any = isSet(d.spice) || Object.keys(cats).length || moods.length || d.pace || tropes.length || notes.some(([k]) => hasNote(k));
  return `<div class="edit-section rv"><h3>Rating & review</h3>
  ${starPicker("e-rating", "Overall rating", d.rating ?? "", true)}
  <button type="button" class="rvmore" data-act="rvMore" aria-expanded="${!!any}" aria-controls="rvGroups"><span>Add details <small>(optional)</small></span><span class="rvcount" id="rvCount"></span><span class="chev" aria-hidden="true">›</span></button>
  <div id="rvGroups" class="rvgroups" ${any ? "" : "hidden"}>
   ${group("ratings", "More ratings", `${spicePicker("e-spice", "Spice", d.spice ?? "")}
     <p class="lbl rvsub">Rate each part</p>
     ${CATS.map(c => c === "Spice" ? spicePicker(catId(c), c, cats[c] ?? "") : starPicker(catId(c), c, cats[c] ?? "")).join("")}
     <p class="sub" style="margin:8px 0 0">Hide categories you don't use from any book's page with 👁, or in Settings.</p>`)}
   ${group("mood", "Mood & pace", `<p class="lbl rvsub" id="moodL">Mood</p><div class="chips wrap" id="moods" role="group" aria-labelledby="moodL">${MOODS.map(m => `<button type="button" class="chip ${moods.includes(m) ? "on" : ""}" data-act="dchip" data-k="moods" data-v="${esc(m)}" aria-pressed="${moods.includes(m)}">${esc(m)}</button>`).join("")}</div>
     <p class="lbl rvsub" id="paceL">Pace</p><div class="seg" id="paceSeg" role="group" aria-labelledby="paceL">${PACES.map(p => `<button type="button" class="${d.pace === p ? "on" : ""}" data-act="dPace" data-v="${p}" aria-pressed="${d.pace === p}">${p}</button>`).join("")}</div>`)}
   ${group("tropes", "Tropes", `<div class="chips wrap tsel" id="tropeSel" aria-label="Chosen tropes" role="group"></div>
     <div class="field" style="margin-top:6px"><label for="e-tropeQ">Find or add a trope</label><input id="e-tropeQ" type="search" autocomplete="off" enterkeyhint="done" placeholder="Search, e.g. slow burn" aria-describedby="tropeHint"></div>
     <p class="sub" id="tropeHint" style="margin:6px 0 0">Tap a suggestion to add it. Press Enter to add what you typed.</p>
     <div class="chips wrap" id="tropeHits" aria-live="polite"></div>`)}
   ${group("notes", "Notes", `<div class="chips wrap" id="noteAdd">${notes.map(([k, l]) => `<button type="button" class="chip" data-act="noteShow" data-k="${k}" ${hasNote(k) ? "hidden" : ""}>+ ${l}</button>`).join("")}</div>
     <div class="field" data-note="review" ${hasNote("review") ? "" : "hidden"}><label for="e-review">Review</label><textarea id="e-review" rows="5" placeholder="What did you think?">${esc(d.review || "")}</textarea></div>
     <div class="field" data-note="summary" ${hasNote("summary") ? "" : "hidden"}><label for="e-summary">Summary</label><textarea id="e-summary" rows="3">${esc(d.summary || "")}</textarea></div>
     <div class="field" data-note="favChar" ${hasNote("favChar") ? "" : "hidden"}><label for="e-favChar">Favourite character</label><input id="e-favChar" value="${esc(d.favChar || "")}"></div>
     <div class="field" data-note="quotes" ${hasNote("quotes") ? "" : "hidden"}><label for="e-quotes">Favourite quotes (leave an empty line between quotes)</label><textarea id="e-quotes" rows="4">${esc((d.quotes || []).join("\n\n"))}</textarea></div>`)}
  </div></div>`;
}

/* ---------- live behaviour ---------- */
function setRating(input, v) {
  const set = v != null;
  const val = set ? Math.min(5, Math.max(0, Math.round(v * 4) / 4)) : 0;
  input.value = val; input.dataset.set = set ? 1 : 0;
  input.setAttribute("aria-valuetext", set ? num(val) + " out of 5 stars" : "Not rated");
  document.getElementById(input.id + "-fill").style.width = val / 5 * 100 + "%";
  const out = document.getElementById(input.id + "-v"), big = !!input.closest(".srate.big");
  out.textContent = set ? num(val) : big ? "Tap to rate" : "–"; out.classList.toggle("hint", !set && big);
  const c = document.querySelector(`.sclear[data-for="${input.id}"]`); if (c) c.hidden = !set;
  summarize();
}
function setSpice(id, n) {
  const h = document.getElementById(id); h.value = n ?? 0; h.dataset.set = n == null ? 0 : 1;
  document.querySelectorAll(`[data-spice="${id}"] button`).forEach(b => {
    const i = +b.dataset.v; b.classList.toggle("on", i === n); b.classList.toggle("lit", n != null && i > 0 && i <= n); b.setAttribute("aria-pressed", i === n);
  });
  summarize();
}
export function readSpice(id) { const h = document.getElementById(id); return h && h.dataset.set === "1" ? +h.value : null; }
export function readStar(id) { const r = document.getElementById(id); return r && r.dataset.set === "1" ? +r.value : null; }

function renderTropes() {
  const sel = S.draft.tropes || [];
  const box = document.getElementById("tropeSel"); if (!box) return;
  box.innerHTML = sel.length ? sel.map(t => `<button type="button" class="chip on" data-act="tropeDel" data-v="${esc(t)}" aria-label="Remove ${esc(t)}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join("")
    : `<span class="sub" style="margin:0">No tropes chosen yet.</span>`;
  const qEl = document.getElementById("e-tropeQ"), q = norm(qEl.value.trim());
  const left = tropePool.filter(t => !sel.includes(t));
  const hits = (q ? left.filter(t => norm(t).includes(q)) : left).slice(0, q ? 12 : 8);
  const exact = q && [...tropePool, ...sel].some(t => norm(t) === q);
  document.getElementById("tropeHits").innerHTML = `${q ? "" : `<span class="lbl" style="width:100%">Suggestions</span>`}${hits.map(t => `<button type="button" class="chip" data-act="tropeAdd" data-v="${esc(t)}">+ ${esc(t)}</button>`).join("")}${q && !exact ? `<button type="button" class="chip addnew" data-act="tropeAdd" data-v="${esc(qEl.value.trim().toLowerCase())}">+ Add “${esc(qEl.value.trim())}”</button>` : ""}${q && !hits.length && exact ? `<span class="sub" style="margin:0">Already added.</span>` : ""}`;
  summarize();
}
function addTrope(t) {
  t = String(t || "").trim(); if (!t) return;
  const d = S.draft; d.tropes = d.tropes || [];
  if (!d.tropes.includes(t)) d.tropes.push(t);
  if (!tropePool.includes(t)) tropePool.unshift(t);
  const q = document.getElementById("e-tropeQ"); q.value = ""; renderTropes(); q.focus();
}

const short = (list, n = 3) => list.slice(0, n).join(", ") + (list.length > n ? ` +${list.length - n}` : "");
/** One-line summaries on each closed group, so saved details are easy to spot. */
export function summarize() {
  const d = S.draft; if (!d || !document.getElementById("rvGroups")) return;
  const put = (g, txt, hint) => { const el = document.getElementById("rvs-" + g); el.textContent = txt || hint; el.classList.toggle("has", !!txt); return txt ? 1 : 0; };
  const sp = readSpice("e-spice"), rated = CATS.filter(c => (c === "Spice" ? readSpice(catId(c)) : readStar(catId(c))) != null);
  const notes = [["e-review", "Review"], ["e-summary", "Summary"], ["e-favChar", "Favourite character"]].filter(([id]) => document.getElementById(id).value.trim()).map(([, l]) => l);
  const nq = document.getElementById("e-quotes").value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).length;
  if (nq) notes.push(nq === 1 ? "1 quote" : `${nq} quotes`);
  const moodBits = [...(d.moods || [])]; if (d.pace) moodBits.push(`${d.pace.toLowerCase()} pace`);
  const n = put("ratings", [sp == null ? "" : sp === 0 ? "No spice" : `Spice ${sp}/5`, rated.length ? `${rated.length} ${rated.length === 1 ? "category" : "categories"} rated` : ""].filter(Boolean).join(" · "), "Spice and category ratings")
    + put("mood", short(moodBits), "How it felt and how fast it read")
    + put("tropes", (d.tropes || []).length ? short(d.tropes, 2) : "", "Search or add your own")
    + put("notes", notes.join(" · "), "Review, summary, character, quotes");
  document.getElementById("rvCount").textContent = n ? `${n} added` : "";
}

/** Stars: tap or slide across them (pointer), arrows/Home/End on the focused input (keyboard). */
export function bindStars(root = document) {
  root.querySelectorAll(".sstars").forEach(box => {
    const input = box.querySelector("input");
    const at = e => { const r = box.querySelector(".rate").getBoundingClientRect(); return Math.max(.25, Math.ceil(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 20) / 4); };
    let down = false;
    box.addEventListener("pointerdown", e => { if (e.button) return; down = true; box.setPointerCapture(e.pointerId); input.focus({ preventScroll: true }); setRating(input, at(e)); e.preventDefault(); });
    box.addEventListener("pointermove", e => { if (down) setRating(input, at(e)); });
    const up = () => { down = false; }; box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    input.addEventListener("input", () => setRating(input, +input.value));
    input.addEventListener("keydown", e => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); setRating(input, null); } });
  });
}
export function bindReviewForm() {
  if (!document.getElementById("rvGroups")) return;
  bindStars();
  document.getElementById("rvGroups").addEventListener("input", summarize);
  const q = document.getElementById("e-tropeQ");
  q.addEventListener("input", renderTropes);
  q.addEventListener("keydown", e => {
    if (e.key !== "Enter") return; e.preventDefault();
    const v = q.value.trim(); if (!v) return;
    const hit = tropePool.find(t => norm(t) === norm(v)) || (document.querySelector('#tropeHits [data-act="tropeAdd"]')?.dataset.v);
    addTrope(hit || v.toLowerCase());
  });
  renderTropes();
}

/* ---------- actions ---------- */
on("rateClear", el => { const i = document.getElementById(el.dataset.for); setRating(i, null); i.focus(); });
on("spiceSet", el => { const id = el.dataset.for, v = +el.dataset.v; setSpice(id, readSpice(id) === v ? null : v); });
on("rvMore", el => { const g = document.getElementById("rvGroups"), open = g.hidden; g.hidden = !open; el.setAttribute("aria-expanded", open); });
on("tropeAdd", el => addTrope(el.dataset.v));
on("tropeDel", el => {
  const d = S.draft; d.tropes = (d.tropes || []).filter(t => t !== el.dataset.v); renderTropes();
  (document.querySelector("#tropeSel button") || document.getElementById("e-tropeQ")).focus();
});
on("noteShow", el => {
  const f = document.querySelector(`[data-note="${el.dataset.k}"]`); f.hidden = false; el.hidden = true;
  f.querySelector("input,textarea").focus();
});
