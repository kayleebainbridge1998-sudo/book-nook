// A book's review page, the full edit form, finishing/DNF, reading time and covers.
import { esc, fmtDay, fmtDT, fmtTime, dur, today, uuid, isoDay, colorFor } from "../util.js";
import { getBook, saveBook, deleteBook, uploadCover, allBooks } from "../store.js";
import { S, rerender, go, prof, setProf } from "../state.js";
import { on, sheet, closeSheet, toast, stars, chillies, coverHTML, coverImg, bats, bookColor } from "../ui.js";
import { CATS, GENRES, FORMATS, OWN, MOODS, PACES, TROPES, ARC_SOURCES, STATUS } from "../consts.js";
import { findCovers, coverColor, bakeCover } from "../lookup.js";
import { statusPill } from "./common.js";
import { bookWisdom, bookBeams } from "../pet.js";
import { batEvent } from "../bat/brain.js";

const num = v => (+v).toFixed(2).replace(/\.?0+$/, "");

/* ================= review page ================= */
export function bookView(id) {
  const b = getBook(id);
  if (!b) return `<button class="back" data-act="back">← Back</button><p class="empty">This book isn't in your library any more.</p>`;
  const hidden = new Set(prof().hiddenCats || []);
  const cats = CATS.filter(c => b.cats && b.cats[c] != null);
  const shown = cats.filter(c => !hidden.has(c));
  const st = b.status || "library";
  const t = b.time;
  const actions = [
    (st === "library" || st === "tbr" || st === "wishlist") && `<button class="btn" data-act="startRead" data-id="${b.id}">▶ Start reading</button>`,
    st === "reading" && `<button class="btn" data-act="finish" data-id="${b.id}">✓ Finish & review</button>`,
    st === "library" && `<button class="btn soft" data-act="toTbr" data-id="${b.id}">+ Add to TBR</button>`,
    st === "tbr" && `<button class="btn soft" data-act="offTbr" data-id="${b.id}">Remove from TBR</button>`,
    st === "reading" && `<button class="btn soft" data-act="dnfSheet" data-id="${b.id}">Stopped reading</button>`,
    `<button class="btn soft" data-act="edit" data-id="${b.id}">✏️ Edit</button>`,
    (b.rating || b.review) && `<button class="btn soft" data-act="share" data-id="${b.id}">Share as image</button>`,
  ].filter(Boolean).join("");
  return `<button class="back" data-act="back">← Back</button>
  <div class="hero"><button class="coverbtn" data-act="coverSheet" data-id="${b.id}" aria-label="Change cover">${coverHTML(b)}<span class="edit">📷 Change</span></button>
   <div style="min-width:0"><h2>${esc(b.title || "Untitled")}</h2><div class="a">${esc(b.author || "Unknown author")}</div>
   ${b.series ? `<div class="tag" style="margin-top:6px">${esc(b.series)}${b.seriesNum ? " #" + esc(b.seriesNum) : ""}</div>` : ""}
   ${b.rating || b.spice != null ? `<div style="margin-top:8px">${b.rating ? `${stars(b.rating)}<span class="num">${num(b.rating)}</span>` : ""}</div><div>${b.spice != null ? `${chillies(b.spice)}<span class="num">spice ${b.spice}/5</span>` : ""}</div>` : `<div class="sub" style="margin-top:8px">Not reviewed yet</div>`}
   <div style="margin-top:6px">${statusPill(b)}${b.favourite ? ` <span class="tag peach">💜 Favourite</span>` : ""}</div></div></div>
  <div class="btnrow">${actions}</div>
  <div class="kv"><div><small>Format</small><span>${esc(b.format || "—")}</span></div><div><small>Copy</small><span>${esc(OWN[b.own] || "—")}</span></div>
   <div><small>Genre</small><span>${esc(b.genre || "—")}</span></div><div><small>Pages</small><span>${b.pages || "—"}</span></div>
   <div><small>Started</small><span>${t && t.mode === "exact" ? fmtDT(t.s) : b.start ? fmtDay(b.start) : b.datesUnknown ? "Unknown" : "—"}</span></div>
   <div><small>Finished</small><span>${t && t.mode === "exact" && b.end ? fmtDT(t.e) : b.end ? fmtDay(b.end) : st === "reading" ? "Reading now" : b.datesUnknown && st === "done" ? "Unknown" : "—"}</span></div>
   <div><small>Reading time</small><span>${fmtTime(t) || "Not added"}</span></div><button class="kvbtn" data-act="dates" data-id="${b.id}">✏️ Edit dates & time</button></div>
  ${b.own === "arc" ? arcPanel(b) : ""}
  ${st === "wishlist" && b.release ? `<div class="panel">🎁 Comes out ${fmtDay(b.release, true)}</div>` : ""}
  ${b.moods?.length || b.pace ? `<h3>Mood & pace</h3><div class="chips wrap" style="padding:0">${(b.moods || []).map(m => `<span class="tag">${esc(m)}</span>`).join("")}${b.pace ? `<span class="tag peach">${esc(b.pace)} pace</span>` : ""}</div>` : ""}
  ${b.tropes?.length ? `<h3>Tropes</h3><div class="chips wrap" style="padding:0">${b.tropes.map(m => `<span class="tag peach">${esc(m)}</span>`).join("")}</div>` : ""}
  ${cats.length ? `<h3>Ratings</h3><div class="panel">${shown.map(c => `<div class="cat"><span class="n">${c}</span>${c === "Spice" ? chillies(b.cats[c]) : stars(b.cats[c])}<button class="eye" data-act="hideCat" data-c="${c}" aria-label="Hide ${c} on all books">👁</button></div>`).join("") || `<p class="sub" style="margin:0">All rating categories are hidden.</p>`}
   ${cats.some(c => hidden.has(c)) ? `<div class="chips wrap">Hidden: ${cats.filter(c => hidden.has(c)).map(c => `<button class="chip" data-act="showCat" data-c="${c}">+ ${c}</button>`).join("")}</div>` : ""}</div>` : ""}
  ${b.favChar ? `<h3>Favourite character</h3><div class="panel">👑 ${esc(b.favChar)}</div>` : ""}
  ${b.quotes?.length ? `<h3>Favourite quotes</h3><div class="panel">${b.quotes.map(q => `<div class="quote">“${esc(q)}”</div>`).join("")}</div>` : ""}
  <h3>My review</h3><div class="panel review">${b.review ? esc(b.review) : `<button class="linkbtn" style="padding:0" data-act="edit" data-id="${b.id}">Write your review…</button>`}</div>
  ${b.summary ? `<h3>Summary</h3><div class="panel review">${esc(b.summary)}</div>` : ""}
  ${b.status === "dnf" && (b.dnfPage || b.dnfWhy) ? `<h3>Stopped reading</h3><div class="panel">${b.dnfPage ? `Stopped on page ${b.dnfPage}. ` : ""}${esc(b.dnfWhy || "")}</div>` : ""}
  ${b.shelves?.length ? `<h3>Shelves</h3><div class="chips wrap" style="padding:0">${b.shelves.map(s => `<span class="tag">${esc(s)}</span>`).join("")}</div>` : ""}
  <p class="sub" style="margin-top:16px">🔒 Your reviews are private. They only leave the app when you share one.</p>`;
}
function arcPanel(b) {
  const a = b.arc || {};
  return `<h3>ARC details</h3><div class="panel">
   ${a.publisher ? `<div class="ch"><span>Publisher</span><small>${esc(a.publisher)}</small></div>` : ""}
   ${a.source ? `<div class="ch"><span>From</span><small>${esc(a.source)}</small></div>` : ""}
   ${a.release ? `<div class="ch"><span>Release date</span><small>${fmtDay(a.release, true)}</small></div>` : ""}
   ${a.due ? `<div class="ch"><span>Review due</span><small>${fmtDay(a.due, true)}</small></div>` : ""}
   <div class="toggle" style="border:none;padding-bottom:0">Review posted <button class="sw ${a.posted ? "on" : ""}" data-act="arcPosted" data-id="${b.id}" aria-pressed="${!!a.posted}" aria-label="Review posted"></button></div>
   ${(a.links || []).length ? `<div class="sub" style="margin:8px 0 0">${a.links.map(l => /^https:\/\//.test(l) ? `<a href="${esc(l)}" target="_blank" rel="noopener" style="color:var(--plum);word-break:break-all">${esc(l)}</a>` : esc(l)).join("<br>")}</div>` : ""}</div>`;
}

/* ================= edit form ================= */
export function newDraft(extra = {}) {
  return { id: uuid(), title: "", author: "", status: "library", own: "physical", format: "Paperback", genre: "", moods: [], tropes: [], shelves: [], cats: {}, quotes: [], ...extra };
}
export function editView() {
  const d = S.draft; if (!d) return `<p class="empty">Nothing to edit.</p>`;
  const isNew = !getBook(d.id);
  const genres = [...new Set([...GENRES, ...allBooks().map(b => b.genre).filter(Boolean), d.genre].filter(Boolean))];
  const allTropes = [...new Set([...TROPES, ...allBooks().flatMap(b => b.tropes || []), ...(d.tropes || [])])];
  const shelves = prof().customShelves || [];
  const a = d.arc || {};
  const chipSet = (k, list, sel) => list.map(x => `<button type="button" class="chip ${sel.includes(x) ? "on" : ""}" data-act="dchip" data-k="${k}" data-v="${esc(x)}">${esc(x)}</button>`).join("");
  const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}" ${v === k ? "selected" : ""}>${esc(l)}</option>`).join("");
  const sw = (k, label) => `<div class="toggle">${label}<button type="button" class="sw ${d[k] ? "on" : ""}" data-act="dsw" data-k="${k}" aria-pressed="${!!d[k]}" aria-label="${esc(label)}"></button></div>`;
  return `<button class="back" data-act="cancelEdit">← Cancel</button>
  <h2>${isNew ? (d.status === "done" ? "Log a past read" : "Add a book") : "Edit book"}</h2>
  ${d.status === "done" && isNew ? `<p class="sub">Fill in whatever you remember. Everything except the title can stay blank.</p>` : ""}
  <div class="hero" style="align-items:center"><button type="button" class="coverbtn" data-act="coverSheet" data-id="${d.id}" data-draft="1" id="draftCover" aria-label="Choose cover">${coverHTML(d)}<span class="edit">📷 Cover</span></button>
   <div style="flex:1;min-width:0"><div class="field" style="margin-top:0"><label for="e-title">Title</label><input id="e-title" value="${esc(d.title)}" ${isNew && !d.title ? "data-autofocus" : ""}></div>
   <div class="field"><label for="e-author">Author</label><input id="e-author" value="${esc(d.author)}"></div></div></div>
  <div class="two"><div class="field"><label for="e-series">Series</label><input id="e-series" value="${esc(d.series || "")}" placeholder="e.g. The Empyrean"></div>
   <div class="field"><label for="e-seriesNum">Book #</label><input id="e-seriesNum" inputmode="decimal" value="${esc(d.seriesNum || "")}"></div></div>
  <div class="two"><div class="field"><label for="e-genre">Genre</label><select id="e-genre"><option value="">Choose…</option>${opt(genres.map(g => [g, g]), d.genre)}<option value="__new">+ New genre…</option></select><input id="e-genreNew" placeholder="Genre name" hidden></div>
   <div class="field"><label for="e-format">Reading method</label><select id="e-format">${opt(FORMATS.map(f => [f, f]), d.format)}</select></div></div>
  <div class="two"><div class="field"><label for="e-pages">Pages</label><input id="e-pages" type="number" inputmode="numeric" min="0" value="${esc(d.pages || "")}"></div>
   <div class="field"><label for="e-isbn">ISBN</label><input id="e-isbn" inputmode="numeric" value="${esc(d.isbn || "")}"></div></div>
  <div class="field"><label>How do you have it?</label><div class="seg" id="ownSeg">${Object.entries(OWN).map(([k, l]) => `<button type="button" class="${d.own === k ? "on" : ""}" data-act="dOwn" data-v="${k}">${l.replace("Owned · ", "")}</button>`).join("")}</div></div>
  <div id="arcBox" ${d.own === "arc" ? "" : "hidden"} class="panel">
   <div class="two"><div class="field" style="margin-top:0"><label for="e-publisher">Publisher</label><input id="e-publisher" value="${esc(a.publisher || "")}"></div>
    <div class="field" style="margin-top:0"><label for="e-source">Where from</label><select id="e-source"><option value="">Choose…</option>${opt(ARC_SOURCES.map(s => [s, s]), a.source)}</select></div></div>
   <div class="two"><div class="field"><label for="e-release">Release date</label><input id="e-release" type="date" value="${esc(a.release || "")}"></div>
    <div class="field"><label for="e-due">Review due</label><input id="e-due" type="date" value="${esc(a.due || "")}"></div></div>
   <div class="toggle">Review posted<button type="button" class="sw ${a.posted ? "on" : ""}" data-act="dArcPosted" aria-label="Review posted"></button></div>
   <div class="field"><label for="e-links">Links to where you posted (one per line)</label><textarea id="e-links" rows="2" placeholder="https://…">${esc((a.links || []).join("\n"))}</textarea></div></div>
  <div class="field"><label for="e-status">Status</label><select id="e-status">${opt(Object.entries(STATUS), d.status || "library")}</select></div>
  <div id="wishBox" class="field" ${d.status === "wishlist" ? "" : "hidden"}><label for="e-wrelease">Release date (for a reminder)</label><input id="e-wrelease" type="date" value="${esc(d.release || "")}"></div>
  <div id="dnfBox" class="two" ${d.status === "dnf" ? "" : "hidden"}><div class="field"><label for="e-dnfPage">Stopped on page</label><input id="e-dnfPage" type="number" inputmode="numeric" value="${esc(d.dnfPage || "")}"></div><div class="field"><label for="e-dnfWhy">Why?</label><input id="e-dnfWhy" value="${esc(d.dnfWhy || "")}"></div></div>

  <div class="edit-section"><h3>Dates & reading time</h3>
   <div class="two"><div class="field" style="margin-top:0"><label for="e-start">Start date</label><input id="e-start" type="date" value="${esc(d.start || "")}"></div>
    <div class="field" style="margin-top:0"><label for="e-end">End date</label><input id="e-end" type="date" value="${esc(d.end || "")}"></div></div>
   ${sw("datesUnknown", "Dates unknown, but finished")}
   ${timeFields(d.time)}</div>

  <div class="edit-section"><h3>Ratings</h3>
   ${slider("e-rating", "Overall", d.rating ?? "", 0.25, false)}
   ${slider("e-spice", "Spice", d.spice ?? "", 1, true)}
   <details style="margin-top:10px"><summary class="lbl" style="cursor:pointer;padding:6px 0">Rate each part (plot, writing, characters…)</summary>
    ${CATS.map(c => slider("e-cat-" + c.replace(/\s/g, "_"), c, d.cats?.[c] ?? "", c === "Spice" ? 1 : 0.25, c === "Spice")).join("")}
    <p class="sub" style="margin-top:8px">Hide categories you don't use from any book's page with 👁, or in Settings.</p></details></div>

  <div class="edit-section"><h3>Mood & pace</h3><div class="chips wrap" id="moods">${chipSet("moods", MOODS, d.moods || [])}</div>
   <div class="seg" id="paceSeg">${PACES.map(p => `<button type="button" class="${d.pace === p ? "on" : ""}" data-act="dPace" data-v="${p}">${p}</button>`).join("")}</div></div>
  <div class="edit-section"><h3>Tropes</h3><div class="chips wrap" id="tropes">${chipSet("tropes", allTropes, d.tropes || [])}</div>
   <div class="field" style="grid-template-columns:1fr auto;align-items:end"><input id="e-tropeNew" placeholder="Add your own trope" aria-label="New trope"><button type="button" class="btn sm" data-act="addTrope">Add</button></div></div>
  <div class="edit-section"><h3>Your thoughts</h3>
   <div class="field"><label for="e-review">Review</label><textarea id="e-review" rows="5" placeholder="What did you think?">${esc(d.review || "")}</textarea></div>
   <div class="field"><label for="e-summary">Summary</label><textarea id="e-summary" rows="3">${esc(d.summary || "")}</textarea></div>
   <div class="field"><label for="e-favChar">Favourite character</label><input id="e-favChar" value="${esc(d.favChar || "")}"></div>
   <div class="field"><label for="e-quotes">Favourite quotes (leave an empty line between quotes)</label><textarea id="e-quotes" rows="4">${esc((d.quotes || []).join("\n\n"))}</textarea></div></div>
  <div class="edit-section"><h3>Shelves</h3>${sw("favourite", "💜 Favourite")}
   ${shelves.length ? `<div class="chips wrap" id="shelves">${chipSet("shelves", shelves, d.shelves || [])}</div>` : `<p class="sub">Make your own shelves (Signed copies, Book club…) from the Home tab.</p>`}</div>
  <div class="savebar"><button class="btn" style="flex:1" data-act="saveEdit">${isNew ? "Save book" : "Save changes"}</button></div>
  ${isNew ? "" : `<button class="btn danger wide" style="margin-top:6px" data-act="delBook" data-id="${d.id}">Delete this book</button>`}`;
}
function slider(id, label, v, step, chilli) {
  const set = v !== "" && v != null;
  return `<div class="field"><label for="${id}">${esc(label)} · <span id="${id}-v">${set ? (chilli ? v + "/5" : num(v)) : "not rated"}</span></label>
   <div id="${id}-show">${set ? (chilli ? chillies(v) : stars(v)) : ""}</div>
   <input type="range" id="${id}" min="0" max="5" step="${step}" value="${set ? v : 0}" data-set="${set ? 1 : 0}" data-chilli="${chilli ? 1 : 0}"></div>`;
}
export function bindEditInputs() {
  document.querySelectorAll('.screen input[type=range]').forEach(r => r.oninput = () => {
    r.dataset.set = 1; const ch = r.dataset.chilli === "1";
    document.getElementById(r.id + "-v").textContent = ch ? r.value + "/5" : num(r.value);
    document.getElementById(r.id + "-show").innerHTML = ch ? chillies(r.value) : stars(r.value);
  });
  const g = document.getElementById("e-genre");
  if (g) g.onchange = () => { document.getElementById("e-genreNew").hidden = g.value !== "__new"; };
  const s = document.getElementById("e-status");
  if (s) s.onchange = () => { document.getElementById("wishBox").hidden = s.value !== "wishlist"; document.getElementById("dnfBox").hidden = s.value !== "dnf"; if (s.value === "wishlist") setOwnUI("none"); };
  wireTime();
  const f = document.querySelector("[data-autofocus]"); if (f) f.focus();
}
function setOwnUI(v) {
  S.draft.own = v;
  document.querySelectorAll("#ownSeg button").forEach(x => x.classList.toggle("on", x.dataset.v === v));
  document.getElementById("arcBox").hidden = v !== "arc";
}
function collectDraft() {
  const d = S.draft, v = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
  d.title = v("e-title"); d.author = v("e-author"); d.series = v("e-series"); d.seriesNum = v("e-seriesNum");
  d.genre = v("e-genre") === "__new" ? v("e-genreNew") : v("e-genre");
  d.format = v("e-format"); d.pages = v("e-pages") ? +v("e-pages") : ""; d.isbn = v("e-isbn");
  d.status = v("e-status") || "library";
  if (d.own === "arc") d.arc = { ...(d.arc || {}), publisher: v("e-publisher"), source: v("e-source"), release: v("e-release"), due: v("e-due"), links: v("e-links").split(/\n+/).map(s => s.trim()).filter(Boolean) };
  d.release = d.status === "wishlist" ? v("e-wrelease") : d.release;
  d.dnfPage = v("e-dnfPage") ? +v("e-dnfPage") : ""; d.dnfWhy = v("e-dnfWhy");
  d.start = v("e-start") || null; d.end = v("e-end") || null;
  d.time = readTime();
  if (d.time && d.time.mode === "exact") { d.start = d.time.s.slice(0, 10); d.end = d.time.e.slice(0, 10); }
  const rv = id => { const r = document.getElementById(id); return r && r.dataset.set === "1" ? +r.value : null; };
  d.rating = rv("e-rating"); d.spice = rv("e-spice");
  d.cats = {}; CATS.forEach(c => { const x = rv("e-cat-" + c.replace(/\s/g, "_")); if (x != null) d.cats[c] = x; });
  d.review = v("e-review"); d.summary = v("e-summary"); d.favChar = v("e-favChar");
  d.quotes = (document.getElementById("e-quotes")?.value || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  return d;
}
/** Status rules: an end date finishes the book (and takes it off the TBR); a start date alone means reading. */
function applyRules(d, prev) {
  if (d.end && ["library", "tbr", "reading", "wishlist"].includes(d.status)) d.status = "done";
  else if (d.start && !d.end && ["library", "tbr"].includes(d.status)) d.status = "reading";
  if (prev && prev.status === "tbr" && d.status !== "tbr") d.fromTbr = true;
  if (d.status === "wishlist") d.own = "none";
  if (!d.color) d.color = colorFor(d.title || d.id);
}

/* ---------- edit actions ---------- */
on("edit", el => { const b = getBook(el.dataset.id); if (!b) return; S.draft = structuredClone(b); S.newFlow = false; go("edit"); });
on("cancelEdit", () => { const id = S.draft?.id; S.draft = null; if (getBook(id)) go("book/" + id); else history.back(); });
on("dchip", el => { const d = S.draft, k = el.dataset.k, v = el.dataset.v; d[k] = d[k] || []; const i = d[k].indexOf(v); i < 0 ? d[k].push(v) : d[k].splice(i, 1); el.classList.toggle("on", i < 0); });
on("dsw", el => { const k = el.dataset.k; S.draft[k] = !S.draft[k]; el.classList.toggle("on", S.draft[k]); el.setAttribute("aria-pressed", S.draft[k]); });
on("dArcPosted", el => { const a = S.draft.arc = S.draft.arc || {}; a.posted = !a.posted; el.classList.toggle("on", a.posted); });
on("dOwn", el => setOwnUI(el.dataset.v));
on("dPace", el => { S.draft.pace = S.draft.pace === el.dataset.v ? "" : el.dataset.v; document.querySelectorAll("#paceSeg button").forEach(x => x.classList.toggle("on", x.dataset.v === S.draft.pace)); });
on("addTrope", () => {
  const i = document.getElementById("e-tropeNew"), t = i.value.trim().toLowerCase(); if (!t) return;
  S.draft.tropes = S.draft.tropes || []; if (!S.draft.tropes.includes(t)) S.draft.tropes.push(t);
  const box = document.getElementById("tropes");
  if (!box.querySelector(`[data-v="${CSS.escape(t)}"]`)) box.insertAdjacentHTML("afterbegin", `<button type="button" class="chip on" data-act="dchip" data-k="tropes" data-v="${esc(t)}">${esc(t)}</button>`);
  i.value = "";
});
on("saveEdit", async () => {
  const d = collectDraft();
  if (!d.title) { toast("Add a title first"); document.getElementById("e-title").focus(); return; }
  if (d.time === false) return toast("The finish time needs to be after the start time.");
  const prev = getBook(d.id); applyRules(d, prev);
  const isNew = !prev, newFlow = S.newFlow;
  const spicy = d.status === "done" && d.spice >= 5 && !(prev && prev.status === "done" && prev.spice >= 5);
  await saveBook(d); if (spicy) bats({ emoji: "🍆" });
  if (isNew) batEvent("bookAdded", { book: d });
  if (d.status === "done" && !(prev && prev.status === "done")) setTimeout(() => batEvent("bookFinished", { book: d }), 900); S.draft = null; S.newFlow = false;
  go("book/" + d.id);
  if (isNew && newFlow && !["done", "dnf", "wishlist", "reading"].includes(d.status)) nowSheet(d.id);
  else toast(isNew ? "Book added ✓" : "Saved ✓");
});
on("delBook", el => sheet(`<div class="big-q">Delete this book?</div><p class="sub" style="text-align:center">It'll be removed from your shelves, stats and calendar. This can't be undone.</p>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="closeSheet">Keep it</button><button class="btn" style="flex:1;background:#c0392b;color:#fff" data-act="delYes" data-id="${el.dataset.id}">Delete</button></div>`));
on("delYes", async el => { await deleteBook(el.dataset.id); S.draft = null; closeSheet(); go("library"); toast("Book deleted"); });

/* ---------- quick status actions ---------- */
on("toTbr", async el => { const b = getBook(el.dataset.id); b.status = "tbr"; await saveBook(b); toast("Added to your TBR 🔖"); });
on("offTbr", async el => { const b = getBook(el.dataset.id); b.status = "library"; await saveBook(b); toast("Removed from your TBR"); });
on("arcPosted", async el => { const b = getBook(el.dataset.id); b.arc = b.arc || {}; b.arc.posted = !b.arc.posted; if (b.arc.posted) b.arc.postedOn = today(); await saveBook(b); toast(b.arc.posted ? "Review marked as posted ✓" : "Marked as not posted"); });
on("hideCat", el => { const h = new Set(prof().hiddenCats || []); h.add(el.dataset.c); setProf({ hiddenCats: [...h] }); toast(`${el.dataset.c} hidden on all books`); });
on("showCat", el => { const h = new Set(prof().hiddenCats || []); h.delete(el.dataset.c); setProf({ hiddenCats: [...h] }); });

/** After adding a book: start now? → TBR? → Library */
export function nowSheet(id) {
  sheet(`<div class="ok"><div class="em">📚</div><div class="big-q">Start reading now?</div></div>
  <div class="btnrow"><button class="btn" style="flex:1" data-act="nowYes" data-id="${id}">Yes, start today</button><button class="btn soft" style="flex:1" data-act="nowNo" data-id="${id}">Not yet</button></div>
  <button class="linkbtn" style="display:block;margin:8px auto 0" data-act="nowRead" data-id="${id}">I've already read it</button>`);
}
on("nowYes", async el => { const b = getBook(el.dataset.id); b.status = "reading"; b.start = today(); await saveBook(b); setTimeout(() => batEvent("bookStarted", { book: b }), 1500); sheet(`<div class="ok"><div class="em">🦇</div><div class="big-q">Happy reading!</div><p class="sub">Start date set to today. It's on your calendar and in Current reads.</p></div><button class="btn wide" data-act="closeSheet">Done</button>`); });
on("nowNo", el => sheet(`<div class="ok"><div class="em">🔖</div><div class="big-q">Add it to your TBR?</div></div>
  <div class="btnrow"><button class="btn" style="flex:1" data-act="nowTbr" data-id="${el.dataset.id}">Yes, add to TBR</button><button class="btn soft" style="flex:1" data-act="nowLib" data-id="${el.dataset.id}">No, Library only</button></div>`));
on("nowTbr", async el => { const b = getBook(el.dataset.id); b.status = "tbr"; await saveBook(b); sheet(`<div class="ok"><div class="em">🔖</div><div class="big-q">On your TBR shelf</div><p class="sub">It'll come off the TBR automatically when you add an end date.</p></div><button class="btn wide" data-act="closeSheet">Done</button>`); });
on("nowLib", async el => { const b = getBook(el.dataset.id); b.status = "library"; await saveBook(b); sheet(`<div class="ok"><div class="em">📖</div><div class="big-q">Saved to your Library</div></div><button class="btn wide" data-act="closeSheet">Done</button>`); });
on("nowRead", el => { closeSheet(); const b = getBook(el.dataset.id); S.draft = { ...structuredClone(b), status: "done", datesUnknown: true }; S.newFlow = false; go("edit"); });

/* ================= finish & DNF ================= */
export function finishSheet(id) {
  const b = getBook(id); if (!b) return;
  sheet(`<div class="big-q">Finished ${esc(b.title)}!</div>
  <p class="sub" style="text-align:center">The end date is set to today. It moves off Current reads and onto your calendar.</p>
  <div class="field"><label for="fin-st">Overall rating · <span id="fin-stv">4</span></label><div id="fin-stars">${stars(4)}</div><input type="range" id="fin-st" min="0" max="5" step="0.25" value="4"></div>
  <div class="field"><label for="fin-sp">Spice · <span id="fin-spn">0/5</span></label><div id="fin-spv">${chillies(0)}</div><input type="range" id="fin-sp" min="0" max="5" step="1" value="0"></div>
  ${timeFields(b.time, b.start)}
  <div class="field"><label for="fin-rev">Quick review</label><textarea id="fin-rev" rows="3" placeholder="What did you think?">${esc(b.review || "")}</textarea></div>
  <button class="btn wide" style="margin-top:14px" data-act="saveFinish" data-id="${id}">Save review</button>
  <p class="sub" style="margin-top:8px;text-align:center">Add mood, tropes, quotes and category ratings any time with ✏️ Edit.</p>
  <button class="btn soft wide" data-act="dnfSheet" data-id="${id}">I stopped reading it (DNF)</button>`);
  const st = document.getElementById("fin-st"), sp = document.getElementById("fin-sp");
  st.oninput = () => { document.getElementById("fin-stv").textContent = num(st.value); document.getElementById("fin-stars").innerHTML = stars(+st.value); };
  sp.oninput = () => { document.getElementById("fin-spn").textContent = sp.value + "/5"; document.getElementById("fin-spv").innerHTML = chillies(+sp.value); };
  wireTime();
}
on("finish", el => finishSheet(el.dataset.id));
on("saveFinish", async el => {
  const b = getBook(el.dataset.id); const t = readTime();
  if (t === false) return toast("The finish time needs to be after the start time.");
  if (b.status === "tbr") b.fromTbr = true;
  b.status = "done"; b.end = today(); b.time = t || b.time || null;
  if (b.time && b.time.mode === "exact") { b.start = b.time.s.slice(0, 10); b.end = b.time.e.slice(0, 10); }
  b.rating = +document.getElementById("fin-st").value; b.spice = +document.getElementById("fin-sp").value;
  const r = document.getElementById("fin-rev").value.trim(); if (r) b.review = r;
  await saveBook(b); closeSheet();
  const name = ((prof().pet || {}).name || "Your bat");
  toast(`🦇 ${name} learned so much from ${b.title}! +${bookWisdom(b)} wisdom, +${bookBeams(b) + (b.review ? 5 : 0)} 🌙`, 4200);
  bats(b.spice >= 5 ? { emoji: "🍆" } : {});
  batEvent("bookFinished", { book: b });
});
on("dnfSheet", el => {
  const b = getBook(el.dataset.id);
  sheet(`<div class="big-q">Stopped reading</div><p class="sub" style="text-align:center">It's okay, not every book is for you.</p>
  <div class="field"><label for="dnf-p">Page you stopped on</label><input id="dnf-p" type="number" inputmode="numeric" value="${esc(b?.dnfPage || "")}"></div>
  <div class="field"><label for="dnf-r">Why? (optional)</label><textarea id="dnf-r" rows="2">${esc(b?.dnfWhy || "")}</textarea></div>
  <button class="btn wide" style="margin-top:14px" data-act="saveDnf" data-id="${el.dataset.id}">Save as DNF</button>`);
});
on("saveDnf", async el => {
  const b = getBook(el.dataset.id); b.status = "dnf"; b.dnfPage = +document.getElementById("dnf-p").value || ""; b.dnfWhy = document.getElementById("dnf-r").value.trim(); b.dnfOn = today();
  await saveBook(b); closeSheet(); toast("Moved to DNF"); batEvent("bookDnf", { book: b });
});

/* ================= dates & reading time ================= */
export function timeFields(t, startDay) {
  const m = t && t.mode === "exact" ? "exact" : "approx", ap = t && t.mode !== "exact" ? t : null;
  const now = new Date(), nowLocal = `${isoDay(now)}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return `<div class="field"><label>Reading time (optional)</label>
  <div class="seg" style="margin-top:0"><button type="button" class="${m === "approx" ? "on" : ""}" data-act="tmode" data-m="approx">About how long</button><button type="button" class="${m === "exact" ? "on" : ""}" data-act="tmode" data-m="exact">Exact times</button></div></div>
  <div id="tp-approx" ${m === "approx" ? "" : "hidden"}>
   <div class="chips wrap">${[["1", "hr", "1 hr"], ["2", "hr", "2 hr"], ["3", "hr", "3 hr"], ["5", "hr", "5 hr"], ["1", "days", "1 day"], ["3", "days", "3 days"]].map(([v, u, l]) => `<button type="button" class="chip ${ap && String(ap.v) === v && ap.u === u ? "on" : ""}" data-act="tq" data-v="${v}" data-u="${u}">${l}</button>`).join("")}</div>
   <div class="field" style="grid-template-columns:1fr auto;margin-top:8px"><input id="t-v" type="number" min="0" step="0.5" inputmode="decimal" value="${ap ? ap.v : ""}" placeholder="Or type a number, e.g. 2.5" aria-label="How long"><select id="t-u" aria-label="Unit" style="width:auto">${["min", "hr", "days"].map(u => `<option ${(ap ? ap.u : "hr") === u ? "selected" : ""}>${u}</option>`).join("")}</select></div></div>
  <div id="tp-exact" ${m === "exact" ? "" : "hidden"}>
   <div class="field"><label for="t-s">Started</label><input id="t-s" type="datetime-local" value="${esc(t?.s || (startDay ? startDay + "T19:00" : nowLocal))}"></div>
   <div class="field"><label for="t-e">Finished</label><input id="t-e" type="datetime-local" value="${esc(t?.e || nowLocal)}"></div>
   <p class="sub" id="t-dur" style="margin-top:6px"></p></div>`;
}
export function wireTime() {
  const s = document.getElementById("t-s"), e = document.getElementById("t-e"), o = document.getElementById("t-dur"); if (!s) return;
  const up = () => { const d = dur(s.value, e.value); o.textContent = d ? `That's ${d} of reading.` : "The finish time needs to be after the start time."; };
  s.oninput = e.oninput = up; up();
}
/** null = not given, false = invalid exact times */
export function readTime() {
  const ex = document.getElementById("tp-exact"); if (!ex) return null;
  if (!ex.hidden) { const s = document.getElementById("t-s").value, e = document.getElementById("t-e").value; if (!s || !e) return null; return dur(s, e) ? { mode: "exact", s, e } : false; }
  const v = +document.getElementById("t-v").value; return v > 0 ? { mode: "approx", v, u: document.getElementById("t-u").value } : null;
}
on("tmode", el => { const ex = el.dataset.m === "exact"; document.getElementById("tp-exact").hidden = !ex; document.getElementById("tp-approx").hidden = ex; el.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === el)); });
on("tq", el => { document.getElementById("t-v").value = el.dataset.v; document.getElementById("t-u").value = el.dataset.u; el.parentElement.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === el)); });
on("dates", el => {
  const b = getBook(el.dataset.id);
  sheet(`<div class="big-q">Dates & time</div>
  <div class="two"><div class="field"><label for="d-s">Start date</label><input id="d-s" type="date" value="${esc(b.start || "")}"></div><div class="field"><label for="d-e">End date</label><input id="d-e" type="date" value="${esc(b.end || "")}"></div></div>
  <div class="toggle">Dates unknown, but finished<button class="sw ${b.datesUnknown ? "on" : ""}" data-act="swLocal" id="d-u" aria-label="Dates unknown"></button></div>
  ${timeFields(b.time, b.start)}
  <p class="sub" style="margin-top:8px">Exact times fill in the dates for you. Adding an end date marks the book as finished.</p>
  <button class="btn wide" style="margin-top:10px" data-act="saveDates" data-id="${b.id}">Save</button>`);
  wireTime();
});
on("swLocal", el => el.classList.toggle("on"));
on("saveDates", async el => {
  const b = getBook(el.dataset.id), prev = structuredClone(b);
  const t = readTime(); if (t === false) return toast("The finish time needs to be after the start time.");
  b.start = document.getElementById("d-s").value || null; b.end = document.getElementById("d-e").value || null;
  b.datesUnknown = document.getElementById("d-u").classList.contains("on");
  b.time = t;
  if (t && t.mode === "exact") { b.start = t.s.slice(0, 10); b.end = t.e.slice(0, 10); }
  if (b.datesUnknown && !b.end && b.status !== "dnf") b.status = "done";
  applyRules(b, prev); await saveBook(b); closeSheet(); toast("Dates saved ✓");
});

/* ================= covers ================= */
let coverTarget = null; // { id, draft }
const targetBook = () => coverTarget.draft ? S.draft : getBook(coverTarget.id);
async function applyCover(url, color) {
  const b = targetBook(); if (!b) return;
  b.cover = url || ""; b.coverCrop = null;
  if (color) b.color = color;
  if (coverTarget.draft) { const el = document.getElementById("draftCover"); if (el) el.innerHTML = coverHTML(b) + `<span class="edit">📷 Cover</span>`; }
  else await saveBook(b);
  if (url && !color) coverColor(url).then(async c => { if (c) { b.color = c; if (!coverTarget?.draft) await saveBook(b, {}); } });
}
on("coverSheet", async el => {
  coverTarget = { id: el.dataset.id, draft: !!el.dataset.draft };
  if (coverTarget.draft) collectDraft();
  const b = targetBook();
  sheet(`<div class="big-q">Choose a cover</div><p class="sub" style="text-align:center">Pick a cover found online, or use your own photo.</p>
  <div id="coverGrid"><div class="spinner" aria-label="Finding covers"></div></div>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="photo" data-cam="1">📷 Take a photo</button><button class="btn soft" style="flex:1" data-act="photo">🖼️ Upload from photos</button></div>
  ${b.cover ? `<button class="btn danger wide" style="margin-top:8px" data-act="noCover">Remove cover</button>` : ""}
  <button class="btn wide" style="margin-top:8px" data-act="closeSheet">Done</button>`);
  if (!b.title) { document.getElementById("coverGrid").innerHTML = `<p class="sub" style="text-align:center">Add the title first to search for covers.</p>`; return; }
  let urls = [];
  try { urls = await findCovers(b); } catch { }
  const grid = document.getElementById("coverGrid"); if (!grid) return;
  grid.innerHTML = urls.length ? `<div class="covers">${urls.map((u, i) => `<button class="cv ${b.cover === u ? "on" : ""}" data-act="pickCover" data-u="${esc(u)}" aria-label="Cover option ${i + 1}"><div class="cover" style="background:${bookColor(b)}">${coverImg(u)}</div></button>`).join("")}</div>`
    : `<p class="sub" style="text-align:center">No covers found online${navigator.onLine ? "" : " (you're offline)"}. You can use your own photo.</p>`;
  // hide options whose image fails to load
  grid.querySelectorAll(".cv img").forEach(img => img.addEventListener("error", () => img.closest(".cv")?.remove()));
});
on("pickCover", async el => { document.querySelectorAll("#coverGrid .cv").forEach(x => x.classList.toggle("on", x === el)); await applyCover(el.dataset.u); toast("Cover updated"); });
on("noCover", async () => { await applyCover(""); closeSheet(); toast("Cover removed"); });
on("photo", el => pickImage(url => cropSheet(url), !!el.dataset.cam));

export function pickImage(cb, camera) {
  const i = document.getElementById(camera ? "camIn" : "upl"); i.value = "";
  i.onchange = () => {
    const f = i.files && i.files[0]; if (!f) return;
    if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name)) return toast("That file isn't a photo. Try a JPG or PNG.");
    const r = new FileReader(); r.onload = () => cb(r.result); r.readAsDataURL(f);
  };
  i.click();
}
let crop = null;
function cropSheet(url) {
  crop = { url, z: 1, px: 50, py: 50 };
  sheet(`<div class="big-q">Fit your cover</div><p class="sub" style="text-align:center">Drag the photo to move it. Use the slider to zoom.</p>
  <div class="cropframe" id="cf">${coverImg(url)}</div>
  <div class="field"><label for="cz">Zoom</label><input type="range" id="cz" min="1" max="3" step="0.05" value="1"></div>
  <button class="btn wide" style="margin-top:12px" data-act="saveCrop" id="saveCropBtn">Use this cover</button>
  <button class="btn soft wide" style="margin-top:8px" data-act="photo">Choose a different photo</button>`);
  const cf = document.getElementById("cf"), img = cf.querySelector("img");
  const apply = () => { img.style.objectPosition = `${crop.px}% ${crop.py}%`; img.style.transform = `scale(${crop.z})`; };
  let drag = null;
  cf.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, px: crop.px, py: crop.py }; cf.setPointerCapture(e.pointerId); });
  cf.addEventListener("pointermove", e => {
    if (!drag) return; const k = 100 / (cf.clientWidth * crop.z);
    crop.px = Math.min(100, Math.max(0, drag.px - (e.clientX - drag.x) * k * 1.5)); crop.py = Math.min(100, Math.max(0, drag.py - (e.clientY - drag.y) * k * 1.5)); apply();
  });
  cf.addEventListener("pointerup", () => drag = null);
  document.getElementById("cz").oninput = e => { crop.z = +e.target.value; apply(); };
}
on("saveCrop", async el => {
  el.disabled = true; el.textContent = "Saving…";
  try {
    const blob = await bakeCover(crop.url, crop);
    const b = targetBook();
    const url = await uploadCover(blob, b.id);
    const color = await coverColor(URL.createObjectURL(blob));
    await applyCover(url, color);
    closeSheet(); toast("Cover updated");
  } catch (e) {
    console.warn(e); el.disabled = false; el.textContent = "Use this cover";
    toast(navigator.onLine ? "Couldn't save the photo. Please try again." : "You're offline. Connect to the internet to upload a photo.");
  }
});
