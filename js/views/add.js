// Add a book: scan the barcode, search by title, or type it in.
import { esc, norm, colorFor } from "../util.js";
import { allBooks, saveBook } from "../store.js";
import { S, go } from "../state.js";
import { on, sheet, closeSheet, toast, coverImg, coverTitle } from "../ui.js";
import { FORMATS, OWN } from "../consts.js";
import { searchBooks, findCovers, coverColor, startScan, stopScan } from "../lookup.js";
import { newDraft, nowSheet } from "./book.js";
import { batEvent } from "../bat/brain.js";

let cand = null;   // the book being added

on("addBook", () => {
  sheet(`<div class="big-q">Add a book</div><p class="sub" style="text-align:center">How do you want to find it?</p>
  <button class="choice" data-act="addScan"><span class="ic">📷</span><span><b>Scan the barcode</b><small>Point the camera at the back cover</small></span></button>
  <button class="choice" data-act="addSearch"><span class="ic">🔎</span><span><b>Search by title or author</b><small>The cover, author and pages fill in for you</small></span></button>
  <button class="choice" data-act="addManual"><span class="ic">✍️</span><span><b>Type it in myself</b><small>For ARCs that aren't listed yet</small></span></button>`);
});
on("pastRead", () => { closeSheet(); S.draft = newDraft({ status: "done", datesUnknown: true }); S.newFlow = false; go("edit"); });
on("addManual", () => { closeSheet(); S.draft = newDraft(); S.newFlow = true; go("edit"); });

/* ---------- search ---------- */
on("addSearch", () => {
  sheet(`<div class="big-q">Search</div>
  <form id="srchForm" class="search" style="margin-top:8px">🔎<input id="srch" type="search" enterkeyhint="search" placeholder="Title, author or ISBN" data-autofocus autocomplete="off"></form>
  <div id="srchOut" class="results"><p class="sub" style="text-align:center;margin-top:10px">Try “Fourth Wing” or “Emily Henry”.</p></div>`);
  const f = document.getElementById("srchForm"), i = document.getElementById("srch");
  let t; const run = async () => {
    const q = i.value.trim(), out = document.getElementById("srchOut"); if (!out) return;
    if (q.length < 2) return;
    out.innerHTML = `<div class="spinner" aria-label="Searching"></div>`;
    try { renderResults(await searchBooks(q), q); }
    catch (e) { out.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  };
  f.onsubmit = e => { e.preventDefault(); clearTimeout(t); run(); i.blur(); };
  i.oninput = () => { clearTimeout(t); t = setTimeout(run, 600); };
  i.focus();
});
let results = [];
function renderResults(list, q) {
  results = list; const out = document.getElementById("srchOut"); if (!out) return;
  out.innerHTML = list.length ? list.map((r, i) => `<button class="item" data-act="pickResult" data-i="${i}"><div class="cover" style="background:${colorFor(r.title)}">${coverTitle(r.title)}${r.cover ? coverImg(r.cover) : ""}</div><div class="meta"><div class="t">${esc(r.title)}</div><div class="a">${esc(r.author || "Unknown author")}${r.year ? " · " + esc(r.year) : ""}${r.pages ? " · " + r.pages + " pages" : ""}</div></div></button>`).join("")
    + `<button class="linkbtn" data-act="addManualQ" data-q="${esc(q)}">Can't find it? Type it in yourself</button>`
    : `<p class="empty">No books found for “${esc(q)}”.</p><button class="btn soft wide" data-act="addManualQ" data-q="${esc(q)}">Type it in myself</button>`;
}
on("addManualQ", el => { closeSheet(); S.draft = newDraft({ title: el.dataset.q || "" }); S.newFlow = true; go("edit"); });
on("pickResult", el => confirmSheet(results[+el.dataset.i]));

/* ---------- barcode ---------- */
on("addScan", async () => {
  if (!navigator.mediaDevices?.getUserMedia) return manualIsbn("Your browser can't use the camera here. Type the ISBN from the back of the book instead.");
  sheet(`<div class="big-q">Scan the barcode</div><p class="sub" style="text-align:center">Hold the barcode on the back cover inside the box.</p>
  <div class="scanbox"><video id="scanVid" muted playsinline></video></div>
  <p class="sub" id="scanMsg" style="text-align:center;margin-top:8px">Starting camera…</p>
  <button class="btn soft wide" data-act="typeIsbn">Type the ISBN instead</button>`, { onClose: stopScan });
  try {
    await startScan(document.getElementById("scanVid"), async code => {
      stopScan(); const m = document.getElementById("scanMsg"); if (m) m.textContent = `Found ${code}. Looking it up…`;
      await lookupIsbn(code);
    });
    const m = document.getElementById("scanMsg"); if (m) m.textContent = "Looking for a barcode…";
  } catch (e) {
    stopScan();
    manualIsbn(/denied|NotAllowed/i.test(e.name + e.message) ? "Camera access was blocked. Allow the camera for this site in your browser settings, or type the ISBN." : "The camera couldn't start. Type the ISBN from the back of the book instead.");
  }
});
on("typeIsbn", () => { stopScan(); manualIsbn(); });
function manualIsbn(msg) {
  sheet(`<div class="big-q">Type the ISBN</div>${msg ? `<p class="sub" style="text-align:center">${esc(msg)}</p>` : `<p class="sub" style="text-align:center">It's the 13-digit number under the barcode, usually starting with 978.</p>`}
  <form id="isbnForm"><div class="field"><label for="isbnIn">ISBN</label><input id="isbnIn" inputmode="numeric" placeholder="978…" data-autofocus></div>
  <button class="btn wide" style="margin-top:12px">Look it up</button></form>`);
  document.getElementById("isbnForm").onsubmit = e => { e.preventDefault(); lookupIsbn(document.getElementById("isbnIn").value); };
}
async function lookupIsbn(code) {
  const isbn = String(code).replace(/[^\dXx]/g, "");
  if (isbn.length < 10) return toast("That doesn't look like an ISBN. It should be 10 or 13 digits.");
  try {
    const r = await searchBooks(isbn);
    if (r.length) confirmSheet({ ...r[0], isbn });
    else sheet(`<div class="big-q">Not found</div><p class="sub" style="text-align:center">We couldn't find ISBN ${esc(isbn)} online. You can type the details in.</p><button class="btn wide" data-act="addManualIsbn" data-isbn="${esc(isbn)}">Type it in myself</button>`);
  } catch (e) { manualIsbn(e.message); }
}
on("addManualIsbn", el => { closeSheet(); S.draft = newDraft({ isbn: el.dataset.isbn }); S.newFlow = true; go("edit"); });

/* ---------- confirm details & cover ---------- */
async function confirmSheet(r) {
  cand = newDraft({ title: r.title, author: r.author, series: r.series || "", seriesNum: r.seriesNum || "", pages: r.pages || "", isbn: r.isbn || "", genre: r.genre || "", cover: r.cover || "", color: colorFor(r.title), workKey: r.workKey || "" });
  if (r.publisher) cand.arc = { publisher: r.publisher };
  const dupe = allBooks().find(b => norm(b.title) === norm(r.title) && norm(b.author).split(",")[0] === norm(r.author).split(",")[0]);
  sheet(`<div class="big-q">Found it!</div>
  ${dupe ? `<button class="alert" data-act="book" data-id="${dupe.id}"><span style="font-size:1.3rem">👀</span><span><b>You already have this one</b>Tap to open it, or carry on to add another copy.</span></button>` : ""}
  <div class="item" style="margin-top:8px"><div class="cover" id="candCover" style="background:${cand.color}">${coverTitle(cand.title)}${cand.cover ? coverImg(cand.cover) : ""}</div><div class="meta"><div class="t">${esc(cand.title)}</div><div class="a">${esc(cand.author || "")}${cand.series ? " · " + esc(cand.series) + (cand.seriesNum ? " #" + esc(cand.seriesNum) : "") : ""}${cand.pages ? " · " + cand.pages + " pages" : ""}</div></div></div>
  <div class="field"><label>Pick a cover</label></div><div id="candCovers"><div class="spinner" aria-label="Finding covers"></div></div>
  <button class="btn soft" style="margin-top:8px" data-act="candPhoto">📷 Use my own photo later</button>
  <div class="field"><label for="c-fmt">Reading method</label><select id="c-fmt">${FORMATS.map(f => `<option>${f}</option>`).join("")}</select></div>
  <div class="field"><label>How do you have it?</label><div class="seg own" id="candOwn">${Object.entries(OWN).map(([k, l], i) => `<button type="button" class="${i === 0 ? "on" : ""}" data-act="candOwn" data-v="${k}">${k === "none" ? "Wishlist" : l.replace("Owned · ", "")}</button>`).join("")}</div></div>
  <button class="btn wide" style="margin-top:16px" data-act="candSave">Add to Library</button>`);
  cand.own = "physical";
  const urls = await findCovers({ ...r, cover: r.cover }).catch(() => []);
  const box = document.getElementById("candCovers"); if (!box) return;
  box.innerHTML = urls.length ? `<div class="covers">${urls.map((u, i) => `<button class="cv ${u === cand.cover ? "on" : ""}" data-act="candCover" data-u="${esc(u)}" aria-label="Cover option ${i + 1}"><div class="cover" style="background:${cand.color}">${coverImg(u)}</div></button>`).join("")}</div>`
    : `<p class="sub">No covers found online. You can add your own photo after saving.</p>`;
  box.querySelectorAll(".cv img").forEach(img => img.addEventListener("error", () => img.closest(".cv")?.remove()));
}
on("candCover", el => {
  cand.cover = el.dataset.u; document.querySelectorAll("#candCovers .cv").forEach(x => x.classList.toggle("on", x === el));
  document.getElementById("candCover").innerHTML = coverTitle(cand.title) + coverImg(cand.cover);
});
on("candPhoto", () => toast("Save the book first, then tap its cover to add your own photo."));
on("candOwn", el => { cand.own = el.dataset.v; document.querySelectorAll("#candOwn button").forEach(x => x.classList.toggle("on", x === el)); });
on("candSave", async () => {
  cand.format = document.getElementById("c-fmt").value;
  if (cand.own === "none") cand.status = "wishlist";
  if (cand.own !== "arc") delete cand.arc;
  if (cand.cover) { const c = await Promise.race([coverColor(cand.cover), new Promise(r => setTimeout(() => r(null), 2500))]); if (c) cand.color = c; }
  const b = await saveBook(cand); cand = null; batEvent("bookAdded", { book: b });
  go("book/" + b.id);
  if (b.status === "wishlist") { closeSheet(); toast("Added to your Wishlist 🎁"); }
  else nowSheet(b.id);
});
