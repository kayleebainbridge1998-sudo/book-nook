// Library tab: every logged book, with filters, sorting and search.
import { esc, norm, plural } from "../util.js";
import { allBooks } from "../store.js";
import { S, rerender, prof } from "../state.js";
import { on, sheet, closeSheet } from "../ui.js";
import { GENRES, FORMATS, OWN } from "../consts.js";
import { bookRow, sortBooks } from "./common.js";

const STAT_CHIPS = [["All", "All"], ["reading", "Reading"], ["tbr", "TBR"], ["done", "Finished"], ["library", "Not started"], ["wishlist", "Wishlist"], ["dnf", "DNF"]];
const SORTS = [["recent", "Recently added"], ["title", "Title A–Z"], ["author", "Author"], ["series", "Series"], ["rating", "Star rating"], ["read", "Date read"], ["pages", "Length"]];

function filtered() {
  const L = S.lib, q = norm(L.q);
  return allBooks().filter(b =>
    (L.status === "All" || (b.status || "library") === L.status) &&
    (!L.genre || (b.genre || "Other") === L.genre) &&
    (!L.format || b.format === L.format) &&
    (!L.own || b.own === L.own) &&
    (!L.trope || (b.tropes || []).includes(L.trope)) &&
    (!L.shelf || (L.shelf === "__fav" ? b.favourite : (b.shelves || []).includes(L.shelf))) &&
    (!q || norm([b.title, b.author, b.series, b.isbn].join(" ")).includes(q)));
}

export function libraryView() {
  const L = S.lib, list = sortBooks(filtered(), L.sort), all = allBooks();
  const active = [L.genre && `Genre: ${L.genre}`, L.format && L.format, L.own && OWN[L.own], L.trope && `Trope: ${L.trope}`, L.shelf && (L.shelf === "__fav" ? "Favourites" : `Shelf: ${L.shelf}`)].filter(Boolean);
  return `<h2>Library</h2><p class="sub">Every book you've logged, with its review.</p>
  <div class="search">🔍<input id="libQ" type="search" placeholder="Search title, author, series or ISBN" value="${esc(L.q)}" autocomplete="off"></div>
  <div class="chips">${STAT_CHIPS.map(([k, l]) => `<button class="chip ${L.status === k ? "on" : ""}" data-act="libStatus" data-v="${k}">${l}</button>`).join("")}</div>
  <div class="row-between" style="margin-top:10px">
    <select id="libSort" class="inp" style="width:auto;padding:7px 10px;font-size:.85rem" aria-label="Sort by">${SORTS.map(([k, l]) => `<option value="${k}" ${L.sort === k ? "selected" : ""}>Sort: ${l}</option>`).join("")}</select>
    <button class="chip ${active.length ? "on" : ""}" data-act="libFilters">Filters${active.length ? ` (${active.length})` : ""} ▾</button>
  </div>
  ${active.length ? `<div class="chips wrap">${active.map(a => `<span class="tag">${esc(a)}</span>`).join("")}<button class="chip" data-act="clearFilters">Clear</button></div>` : ""}
  <p class="sub" style="margin-top:10px">${plural(list.length, "book")}${list.length !== all.length ? ` of ${all.length.toLocaleString()}` : ""}</p>
  ${list.length ? `<div class="list">${list.slice(0, L.limit).map(b => bookRow(b)).join("")}</div>
    ${list.length > L.limit ? `<button class="btn soft wide" style="margin-top:12px" data-act="libMore">Show more (${(list.length - L.limit).toLocaleString()} left)</button>` : ""}`
    : all.length ? `<p class="empty">No books match these filters.</p>` : `<div class="empty"><b>Nothing here yet</b>Tap <b>+ Add book</b> to log your first one.</div>`}
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="pastRead">Log a past read</button><button class="btn soft" style="flex:1" data-act="importCsv">Import spreadsheet</button></div>`;
}

export function bindLibraryInputs() {
  const q = document.getElementById("libQ");
  if (q) q.oninput = () => { S.lib.q = q.value; S.lib.limit = 80; const p = q.selectionStart; rerender(); const n = document.getElementById("libQ"); if (n) { n.focus(); n.setSelectionRange(p, p); } };
  const s = document.getElementById("libSort");
  if (s) s.onchange = () => { S.lib.sort = s.value; rerender(); };
}

on("libStatus", el => { S.lib.status = el.dataset.v; S.lib.limit = 80; rerender(); });
on("libMore", () => { S.lib.limit += 200; rerender(); });
on("clearFilters", () => { Object.assign(S.lib, { genre: "", format: "", own: "", trope: "", shelf: "" }); rerender(); });
on("libFilters", () => {
  const all = allBooks(), L = S.lib;
  const genres = [...new Set([...GENRES, ...all.map(b => b.genre).filter(Boolean)])];
  const tropes = [...new Set(all.flatMap(b => b.tropes || []))].sort();
  const shelves = prof().customShelves || [];
  const sel = (id, label, opts, val) => `<div class="field"><label for="${id}">${label}</label><select id="${id}"><option value="">Any</option>${opts.map(([v, l]) => `<option value="${esc(v)}" ${val === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></div>`;
  sheet(`<div class="big-q">Filters</div>
  ${sel("fGenre", "Genre", genres.map(g => [g, g]), L.genre)}
  ${sel("fFormat", "Format", FORMATS.map(f => [f, f]), L.format)}
  ${sel("fOwn", "Owned as", Object.entries(OWN), L.own)}
  ${sel("fTrope", "Trope", tropes.map(t => [t, t]), L.trope)}
  ${sel("fShelf", "Shelf", [["__fav", "Favourites"], ...shelves.map(s => [s, s])], L.shelf)}
  <button class="btn wide" style="margin-top:16px" data-act="applyFilters">Show books</button>`);
});
on("applyFilters", () => {
  const v = id => document.getElementById(id).value;
  Object.assign(S.lib, { genre: v("fGenre"), format: v("fFormat"), own: v("fOwn"), trope: v("fTrope"), shelf: v("fShelf"), limit: 80 });
  closeSheet(); rerender();
});
