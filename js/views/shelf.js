// Bookshelf (home) and TBR tabs.
import { esc, norm, fmtDay, daysBetween, today, plural, isoDay } from "../util.js";
import { allBooks, getBook, saveBook } from "../store.js";
import { S, rerender, go, prof, setProf } from "../state.js";
import { on, sheet, closeSheet, toast, coverHTML } from "../ui.js";
import { GENRES } from "../consts.js";
import { owned, isArcPending, shelfBlock, currentReads, bookRow, sortBooks } from "./common.js";
import { petHome } from "./bat.js";
import { batEvent } from "../bat/brain.js";
import { goals, streak } from "./challenges.js";
import { eventsByDay } from "./month.js";
import { ICON } from "../icons.js";

function alerts() {
  const t = today(), out = [], arcs = [];
  allBooks().forEach(b => {
    if (isArcPending(b) && b.arc?.due) {
      const d = daysBetween(t, b.arc.due);
      if (d <= 7) arcs.push([d, `<button class="alert" data-act="book" data-id="${b.id}"><span style="font-size:1.4rem">⏰</span><span><b>${esc(b.title)}</b>ARC review ${d < 0 ? "is overdue" : d === 0 ? "is due today" : "due in " + plural(d, "day")}</span></button>`]);
    }
    if (b.status === "wishlist" && b.release) {
      const d = daysBetween(t, b.release);
      if (d >= 0 && d <= 7) out.push(`<button class="alert" data-act="book" data-id="${b.id}"><span style="font-size:1.4rem">🎁</span><span><b>${esc(b.title)}</b>${d === 0 ? "comes out today!" : "comes out in " + plural(d, "day")}</span></button>`);
    }
  });
  // Show the 3 most urgent ARC reviews; the rest are one tap away in the Library.
  arcs.sort((a, b) => a[0] - b[0]);
  const more = arcs.length > 3 ? `<button class="alert" data-act="libFilter" data-k="own" data-v="arc"><span style="font-size:1.4rem">📦</span><span><b>${plural(arcs.length - 3, "more ARC review")} due</b>See all your ARCs</span></button>` : "";
  return arcs.slice(0, 3).map(a => a[1]).join("") + more + out.join("");
}


/* ---------- home dashboard ---------- */
function hello() {
  const h = new Date().getHours(), name = prof().name;
  const part = h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const d = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return `<div class="hello"><p class="sub">${esc(d)}</p><h1>${part}${name ? ", " + esc(name) : ""}</h1></div>`;
}

function weekCard() {
  const p = prof(), t = today(), days = new Set(p.readDays || []);
  eventsByDay().forEach((_, k) => days.add(k));
  const d0 = new Date(); d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7)); // Monday
  const pills = [...Array(7)].map((_, i) => {
    const d = new Date(d0); d.setDate(d0.getDate() + i); const k = isoDay(d);
    const lbl = d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3);
    const full = d.toLocaleDateString(undefined, { weekday: "long" });
    return `<li class="day${k === t ? " now" : ""}${days.has(k) ? " read" : ""}${k > t ? " later" : ""}" aria-label="${esc(full)}${days.has(k) ? ", read" : ""}"><span>${esc(lbl)}</span><b>${d.getDate()}</b><i></i></li>`;
  }).join("");
  const { cur, best } = streak(), did = (p.readDays || []).includes(t);
  const msg = cur ? `${plural(cur, "day")} in a row${best > cur ? ` · best ${best}` : ""}` : "Start a streak today";
  return `<section class="week card" aria-label="This week"><div class="week-head"><h2>This week</h2><span>🔥 ${msg}</span></div>
  <ol class="days">${pills}</ol>
  <button class="btn wide readbtn${did ? " done" : ""}" data-act="readToday" aria-pressed="${did}">${did ? `${ICON.check} Read today` : "I read today"}</button></section>`;
}

function goalCard() {
  const g = goals().find(x => x.ring); if (!g) return "";
  const pct = Math.min(100, Math.round(g.v / g.n * 100));
  return `<button class="goalcard card" data-act="goto" data-to="challenges"><span class="gc-top"><b>${esc(g.name)}</b><span>${ICON.chevron}</span></span>
  <span class="gc-num"><b>${g.v}</b> of ${g.n} books</span>
  <span class="bar" role="progressbar" aria-label="${esc(g.name)} progress" aria-valuemin="0" aria-valuemax="${g.n}" aria-valuenow="${g.v}"><b style="width:${pct}%"></b></span></button>`;
}

function quickLinks() {
  return `<div class="quick">${[["month", "Calendar"], ["challenges", "Challenges"], ["stats", "Stats"]].map(([k, l]) =>
    `<button class="qtile" data-act="goto" data-to="${k}"><span>${ICON[k]}</span>${l}</button>`).join("")}</div>`;
}

function dashboard() { return `${hello()}${weekCard()}`; }
function dashboardLower() { return `<div class="dash2">${goalCard()}${quickLinks()}</div>`; }

export function shelfView() {
  const p = prof(), all = allBooks();
  if (!all.length) return `${dashboard()}${petHome()}${currentReads()}
    <div class="empty"><b>Your shelves are empty</b>Add your first book with the Library tab, or bring in your reading history from a spreadsheet.<div class="btnrow" style="justify-content:center"><button class="btn" data-act="addBook">+ Add a book</button><button class="btn soft" data-act="importCsv">Import spreadsheet</button></div></div>`;
  let pool = all.filter(owned);
  if (S.shelfOwn === "Physical") pool = pool.filter(b => b.own === "physical");
  if (S.shelfOwn === "Digital") pool = pool.filter(b => b.own === "digital");
  if (S.shelfOwn === "ARCs") pool = pool.filter(b => b.own === "arc");
  const q = norm(S.q);
  let body;
  if (q) {
    const hits = all.filter(b => norm([b.title, b.author, b.series, b.genre, ...(b.tropes || [])].join(" ")).includes(q));
    body = hits.length ? `<div class="list">${sortBooks(hits, "title").slice(0, 100).map(b => bookRow(b)).join("")}</div>` : `<p class="empty">No books match “${esc(S.q)}”.</p>`;
  } else {
    const groups = new Map();
    const favs = pool.filter(b => b.favourite);
    (p.customShelves || []).forEach(s => groups.set("§" + s, pool.filter(b => (b.shelves || []).includes(s))));
    pool.forEach(b => { const g = b.genre || "Other"; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(b); });
    const order = [...groups.keys()].sort((a, b) => {
      const ca = a[0] === "§", cb = b[0] === "§"; if (ca !== cb) return ca ? -1 : 1;
      if (a === "Other") return 1; if (b === "Other") return -1;
      return groups.get(b).length - groups.get(a).length || GENRES.indexOf(a) - GENRES.indexOf(b);
    });
    body = (favs.length ? shelfBlock("Favourites", sortBooks(favs, "rating"), { moreAct: "libFilter", moreArgs: `data-k="shelf" data-v="__fav"` }) : "")
      + order.filter(g => groups.get(g).length).map(g => {
        const custom = g[0] === "§", name = custom ? g.slice(1) : g;
        return shelfBlock(name, sortBooks(groups.get(g), "author"), { moreAct: "libFilter", moreArgs: custom ? `data-k="shelf" data-v="${esc(name)}"` : `data-k="genre" data-v="${esc(g)}"` });
      }).join("")
      || `<p class="empty">No ${S.shelfOwn === "All" ? "" : S.shelfOwn.toLowerCase() + " "}books on your shelves yet.</p>`;
  }
  return `${S.q ? "" : dashboard() + alerts() + petHome() + currentReads() + dashboardLower()}
  <div class="search" style="margin-top:16px">🔍<input id="shelfQ" type="search" placeholder="Search ${plural(all.length, "book")}, authors, tropes…" value="${esc(S.q)}" autocomplete="off"></div>
  ${q ? "" : `<div class="chips">${["All", "Physical", "Digital", "ARCs"].map(c => `<button class="chip ${S.shelfOwn === c ? "on" : ""}" data-act="shelfOwn" data-v="${c}">${c}</button>`).join("")}<button class="chip" data-act="newShelf">+ New shelf</button></div>`}
  ${body}`;
}

export function tbrView() {
  const all = allBooks();
  const t = sortBooks(all.filter(b => b.status === "tbr"), "recent");
  const arcs = all.filter(b => isArcPending(b) && b.status !== "tbr").sort((a, b) => (a.arc?.due || "9").localeCompare(b.arc?.due || "9"));
  return `<h1>To Be Read</h1><p class="sub">Adding an end date takes a book off this shelf automatically.</p>
  ${t.length ? shelfBlock("Up next", t) : `<div class="empty"><b>Your TBR is empty</b>Add books you own and want to read next.</div>`}
  <button class="btn soft wide" style="margin-top:12px" data-act="pickTbr">+ Add books from my library</button>
  ${t.length ? `<h2>Start reading</h2><div class="list">${t.map(b => `<div class="item">${coverHTML(b)}<div class="meta"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author || "")}</div></div><button class="btn sm" data-act="startRead" data-id="${b.id}">▶ Start</button></div>`).join("")}</div>` : ""}
  ${arcs.length ? `<h2>ARCs waiting for a review</h2><div class="list">${arcs.map(b => bookRow(b)).join("")}</div>` : ""}`;
}

/* ---------- actions ---------- */
on("shelfOwn", el => { S.shelfOwn = el.dataset.v; rerender(); });
on("readToday", () => {
  const p = prof(), d = today(); const days = new Set(p.readDays || []);
  days.has(d) ? days.delete(d) : days.add(d);
  setProf({ readDays: [...days].sort() }); toast(days.has(d) ? "Logged! 🔥 Keep the streak going" : "Removed today's check-in");
  if (days.has(d)) batEvent("readToday");
});
on("libFilter", el => { Object.assign(S.lib, { status: "All", genre: "", format: "", own: "", trope: "", shelf: "", q: "" }); S.lib[el.dataset.k] = el.dataset.v; go("library"); });
on("newShelf", () => {
  sheet(`<div class="big-q">New shelf</div><p class="sub" style="text-align:center">Make a shelf for anything: Favourites of 2026, Signed copies, Book club…</p>
  <div class="field"><label for="ns">Shelf name</label><input id="ns" data-autofocus maxlength="40"></div>
  <button class="btn wide" style="margin-top:14px" data-act="saveShelf">Create shelf</button>`);
});
on("saveShelf", () => {
  const n = document.getElementById("ns").value.trim(); if (!n) return toast("Give the shelf a name first");
  const s = new Set(prof().customShelves || []); s.add(n); setProf({ customShelves: [...s] }); closeSheet(); toast(`“${n}” shelf created. Add books to it from a book's Edit page.`);
});
on("startRead", async el => {
  const b = getBook(el.dataset.id); if (!b) return;
  if (b.status === "tbr") b.fromTbr = true;
  b.status = "reading"; b.start = today(); b.end = null; await saveBook(b); closeSheet(); toast("Moved to Current reads 📖");
  batEvent("bookStarted", { book: b });
});
on("pickTbr", () => {
  const cand = sortBooks(allBooks().filter(b => owned(b) && (b.status === "library" || !b.status)), "title");
  sheet(`<div class="big-q">Add to TBR</div><p class="sub" style="text-align:center">Books you own that you haven't started, including digital and ARCs.</p>
  ${cand.length ? `<div class="list" id="tbrPick">${cand.slice(0, 300).map(b => `<button class="item" data-act="tick" data-id="${b.id}">${coverHTML(b)}<div class="meta"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author || "")}</div></div><span class="status">＋</span></button>`).join("")}</div>
  <button class="btn wide" style="margin-top:12px" data-act="saveTbr">Add selected</button>` : `<p class="empty">Every unread book you own is already on your TBR.</p>`}`);
});
on("tick", el => { el.classList.toggle("on"); const s = el.querySelector(".status"); s.textContent = el.classList.contains("on") ? "✓" : "＋"; });
on("saveTbr", async () => {
  const ids = [...document.querySelectorAll("#tbrPick .item.on")].map(x => x.dataset.id);
  if (!ids.length) return toast("Tap the books you want to add first");
  for (const id of ids) { const b = getBook(id); if (b) { b.status = "tbr"; await saveBook(b, { quiet: true }); } }
  closeSheet(); rerender(); toast(`Added ${plural(ids.length, "book")} to your TBR`);
});
export function bindShelfInputs() {
  const q = document.getElementById("shelfQ");
  if (q) q.oninput = () => { S.q = q.value; const pos = q.selectionStart; rerender(); const n = document.getElementById("shelfQ"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
}
void fmtDay;
