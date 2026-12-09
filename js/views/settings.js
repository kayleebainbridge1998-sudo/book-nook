// Settings sheet: name, theme, rating categories, shelves, import/backup, account.
import { esc, plural } from "../util.js";
import { allBooks, saveMany, sync, syncState, pendingCount, exportAll, sb, wipeLocal } from "../store.js";
import { S, prof, setProf, ownerLabel, go } from "../state.js";
import { on, sheet, closeSheet, toast, acts } from "../ui.js";
import { CATS } from "../consts.js";
import { parseCSV, rowsToBooks, TEMPLATE } from "../csv.js";
import { applyTheme } from "../theme.js";
import { APP_VERSION } from "../config.js";

export function syncLabel() {
  const n = pendingCount();
  if (syncState.status === "syncing") return ["Syncing…", ""];
  if (syncState.status === "offline") return [`Offline${n ? ` · ${plural(n, "change")} waiting` : ""}. Saved on this phone and will sync when you're back online.`, "off"];
  if (syncState.status === "error") return [`Couldn't sync${n ? ` (${plural(n, "change")} waiting)` : ""}. Will retry automatically.`, "off"];
  if (syncState.last) { const m = Math.round((Date.now() - syncState.last) / 6e4); return [`☁️ Synced ${m < 1 ? "just now" : m + " min ago"}`, ""]; }
  return ["☁️ Connecting…", ""];
}

on("settings", () => {
  const p = prof(), hidden = new Set(p.hiddenCats || []), [sl, sc] = syncLabel();
  sheet(`<div class="big-q">Settings</div>
  <div class="field"><label for="s-name">Your name</label><input id="s-name" value="${esc(p.name)}" maxlength="30" placeholder="e.g. Jessie"><small class="sub" style="margin:0">Shows as “${esc(ownerLabel())} Book Nook”.</small></div>
  <h3>Appearance</h3>
  <div class="seg" id="themeSeg">${["auto", "light", "dark"].map(t => `<button data-act="setTheme" data-v="${t}" class="${(p.theme || "auto") === t ? "on" : ""}">${t === "auto" ? "Match phone" : t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div>
  <h3>Rating categories</h3><p class="sub">Turn off the ones you don't use. They'll be hidden on every book.</p>
  ${CATS.map(c => `<div class="toggle">${c}<button class="sw ${hidden.has(c) ? "" : "on"}" data-act="catSw" data-c="${c}" aria-label="Show ${c}" aria-pressed="${!hidden.has(c)}"></button></div>`).join("")}
  <h3>Your shelves</h3>
  ${(p.customShelves || []).length ? (p.customShelves || []).map(s => `<div class="toggle">${esc(s)}<button class="btn sm soft" data-act="delShelf" data-v="${esc(s)}">Remove</button></div>`).join("") : `<p class="sub">No custom shelves yet. Make one from the Home tab.</p>`}
  <h3>Your data</h3>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="importCsv">📄 Import spreadsheet</button><button class="btn soft" style="flex:1" data-act="backup">💾 Download a copy</button></div>
  <button class="btn soft wide" style="margin-top:8px" data-act="restore">Restore from a downloaded copy</button>
  <p class="sub" style="margin-top:8px">Everything saves to your account automatically, so clearing your browser or getting a new phone won't lose anything.</p>
  <h3>Account</h3>
  <div class="toggle"><span style="min-width:0;overflow-wrap:anywhere">${esc(S.user?.email || "")}</span><span class="syncdot ${sc}" style="text-align:right">${esc(sl)}</span></div>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="syncNow">Sync now</button><button class="btn soft" style="flex:1" data-act="signOut">Sign out</button></div>
  <a class="btn soft wide" style="display:block;text-align:center;margin-top:8px;text-decoration:none" href="welcome.html" target="_blank" rel="noopener">How to add Book Nook to your Home Screen</a>
  <button class="btn soft wide" style="margin-top:8px" data-act="hardRefresh">🔄 Refresh the app (get the newest version)</button>
  <p class="sub" style="margin-top:6px;text-align:center">Version ${APP_VERSION}</p>
  <button class="btn wide" style="margin-top:14px" data-act="saveSettings">Done</button>`);
});
on("saveSettings", () => { const n = document.getElementById("s-name").value.trim(); if (n !== (prof().name || "")) setProf({ name: n }); closeSheet(); });
on("setTheme", el => { setProf({ theme: el.dataset.v }); applyTheme(el.dataset.v); document.querySelectorAll("#themeSeg button").forEach(x => x.classList.toggle("on", x === el)); });
on("themeToggle", () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark"; setProf({ theme: next }); applyTheme(next);
});
on("catSw", el => {
  const h = new Set(prof().hiddenCats || []), c = el.dataset.c; h.has(c) ? h.delete(c) : h.add(c);
  setProf({ hiddenCats: [...h] }); el.classList.toggle("on", !h.has(c)); el.setAttribute("aria-pressed", !h.has(c));
});
on("delShelf", el => {
  const s = el.dataset.v; setProf({ customShelves: (prof().customShelves || []).filter(x => x !== s) });
  el.closest(".toggle").remove(); toast(`“${s}” shelf removed. The books are still in your library.`);
});
on("syncNow", async () => { toast("Syncing…"); await sync(); toast(syncLabel()[0], 4000); if (document.querySelector(".sheet") && syncState.error) acts.syncInfo(); });
on("signOut", () => sheet(`<div class="big-q">Sign out?</div><p class="sub" style="text-align:center">${pendingCount() ? `You have ${plural(pendingCount(), "change")} that haven't synced yet. Connect to the internet first so nothing is lost.` : "Your books are safely saved to your account."}</p>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="closeSheet">Stay signed in</button><button class="btn" style="flex:1" data-act="signOutYes">Sign out</button></div>`));
on("signOutYes", async el => {
  // Upload anything still waiting, then remove this account's library from the device.
  if (pendingCount() && !el.dataset.force) {
    el.disabled = true; el.textContent = "Saving…";
    await sync();
    if (pendingCount()) return sheet(`<div class="big-q">Changes not uploaded</div><p class="sub" style="text-align:center">${plural(pendingCount(), "change")} couldn't be uploaded. If you sign out now, ${pendingCount() === 1 ? "it" : "they"} will be lost from this device.</p>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="closeSheet">Stay signed in</button><button class="btn" style="flex:1" data-act="signOutYes" data-force="1">Sign out anyway</button></div>`);
  }
  closeSheet(); const id = S.user?.id;
  await sb.auth.signOut();
  if (id) await wipeLocal(id);
});

/* ---------- backup ---------- */
function download(name, text, type) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
on("backup", () => { download(`book-nook-${new Date().toISOString().slice(0, 10)}.json`, exportAll(), "application/json"); toast("Downloaded a copy of your books ✓"); });
on("restore", () => pickFile(".json,application/json", async text => {
  try {
    const j = JSON.parse(text); if (!Array.isArray(j.books)) throw 0;
    const have = new Set(allBooks().map(b => b.id)), isId = v => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    // Only well-formed books: a bad id would make every later upload fail, and colours go into the page as styles.
    const fresh = j.books.filter(b => b && typeof b === "object" && isId(b.id) && !have.has(b.id) && typeof (b.title ?? "") === "string")
      .map(b => { const c = { ...b }; delete c.deleted; if (c.color && !/^#[0-9a-f]{3,8}$/i.test(c.color)) delete c.color; return c; });
    sheet(`<div class="big-q">Restore</div><p class="sub" style="text-align:center">This copy has ${plural(j.books.length, "book")}. ${fresh.length ? `${plural(fresh.length, "book")} ${fresh.length === 1 ? "isn't" : "aren't"} in your library yet.` : "They're all already in your library."}</p>
    ${fresh.length ? `<button class="btn wide" data-act="restoreYes">Add ${plural(fresh.length, "book")}</button>` : `<button class="btn wide" data-act="closeSheet">OK</button>`}`);
    restoreList = fresh;
  } catch { toast("That file isn't a Book Nook backup."); }
}));
let restoreList = [];
on("restoreYes", async () => { await saveMany(restoreList); closeSheet(); toast(`Restored ${plural(restoreList.length, "book")} ✓`); restoreList = []; });

/* ---------- spreadsheet import ---------- */
let pending = [];
on("importCsv", () => {
  sheet(`<div class="big-q">Import your books</div>
  <p class="sub" style="text-align:center">Bring in your reading history from a spreadsheet.</p>
  <div class="panel"><b>From Goodreads</b><p class="sub" style="margin:4px 0 0">On a computer, go to goodreads.com → My Books → Import and export → Export Library. Download the file, then choose it here.</p></div>
  <div class="panel"><b>From StoryGraph</b><p class="sub" style="margin:4px 0 0">Go to Manage account → Export StoryGraph library, then choose the file here.</p></div>
  <div class="panel"><b>From your own spreadsheet</b><p class="sub" style="margin:4px 0 0">Save it as CSV with columns like Title, Author, Pages, Status, Rating, Date Read.</p><button class="linkbtn" style="padding:6px 0 0" data-act="csvTemplate">Download a template</button></div>
  <button class="btn wide" style="margin-top:14px" data-act="chooseCsv">Choose a CSV file</button>`);
});
on("csvTemplate", () => download("book-nook-template.csv", TEMPLATE, "text/csv"));
on("chooseCsv", () => pickFile(".csv,text/csv", text => {
  const { books, kind, dayFirst } = rowsToBooks(parseCSV(text));
  if (!books.length) return sheet(`<div class="big-q">No books found</div><p class="sub" style="text-align:center">That file doesn't have a Title column we recognise. Try the template.</p><button class="btn wide" data-act="importCsv">Back</button>`);
  const key = b => (b.title + "|" + (b.author || "").split(",")[0]).toLowerCase().replace(/[^a-z0-9|]/g, "");
  const have = new Set(allBooks().map(key));
  // Skip books already in the library, and repeats within the file itself.
  pending = books.filter(b => { const k = key(b); if (have.has(k)) return false; have.add(k); return true; });
  const by = s => pending.filter(b => b.status === s).length;
  sheet(`<div class="big-q">Ready to import</div>
  <p class="sub" style="text-align:center">Found ${plural(books.length, "book")} in your ${kind} file${books.length - pending.length ? `. ${plural(books.length - pending.length, "book")} ${books.length - pending.length === 1 ? "is" : "are"} already in your library or repeated in the file, and will be skipped` : ""}.</p>
  <div class="tiles"><div><b>${by("done")}</b><small>read</small></div><div><b>${by("tbr")}</b><small>to read (TBR)</small></div><div><b>${by("reading")}</b><small>reading now</small></div><div><b>${by("dnf") + by("library")}</b><small>other</small></div></div>
  <p class="sub" style="margin-top:10px">Dates like 03/04/2024 are read as ${dayFirst ? "day/month/year (3 April)" : "month/day/year (March 4)"}.</p>
  <p class="sub" style="margin-top:6px">Kindle and audiobooks are marked as digital copies, everything else as physical. You can change any of them afterwards.</p>
  ${pending.length ? `<button class="btn wide" style="margin-top:8px" data-act="importYes">Import ${plural(pending.length, "book")}</button>` : `<button class="btn wide" data-act="closeSheet">OK</button>`}`);
}));
on("importYes", async el => {
  el.disabled = true; el.textContent = "Importing…";
  await saveMany(pending); const n = pending.length; pending = [];
  closeSheet(); go("library"); toast(`Imported ${plural(n, "book")} ✓`);
});
function pickFile(accept, cb) {
  const i = document.createElement("input"); i.type = "file"; i.accept = accept;
  i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(String(r.result)); r.readAsText(f); };
  i.click();
}

on("hardRefresh", async () => {
  toast("Getting the newest version…");
  try { await sync(); } catch { }
  try { const ks = await caches.keys(); await Promise.all(ks.filter(k => k !== "booknook-fonts").map(k => caches.delete(k))); } catch { }
  try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch { }
  location.reload();
});
