// Book Nook: app start-up, routing and rendering.
import { sb, init as initStore, reset as resetStore, onChange, syncState, pendingCount } from "./store.js";
import { S, setRender, go, prof, setProf, ownerLabel, rerender } from "./state.js";
import { acts, on, closeSheet, isSheetOpen, sheet, toast, initTips } from "./ui.js";
import { TABS } from "./consts.js";
import { applyTheme } from "./theme.js";
import { shelfView, tbrView, bindShelfInputs } from "./views/shelf.js";
import { libraryView, bindLibraryInputs } from "./views/library.js";
import { bookView, editView, bindEditInputs } from "./views/book.js";
import "./views/add.js";
import { monthView } from "./views/month.js";
import { checkGoals } from "./views/challenges.js";
import { challengesTab, checkPet, unclaimed, meetSheet } from "./views/bat.js";
import { mountCompanion } from "./bat/companion.js";
import { statsView } from "./views/stats.js";
import { syncLabel } from "./views/settings.js";
import { authView, bindAuth, setAuthMode } from "./views/auth.js";
import "./share.js";
import { esc, debounce } from "./util.js";
import { ICON } from "./icons.js";

const $ = id => document.getElementById(id);
const VIEWS = { shelf: shelfView, library: libraryView, tbr: tbrView, month: monthView, bat: challengesTab, challenges: challengesTab, stats: statsView };

/* ---------- routing ---------- */
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  const [r, id] = h.split("/");
  S.route = VIEWS[r] || r === "book" || r === "edit" ? r : "shelf"; S.id = id || null;
}
let lastRoute = "";
function render() {
  if (!S.user) return renderAuth();
  const key = S.route + "/" + (S.id || "");
  const scr = $("screen"), keep = key === lastRoute ? scr.scrollTop : 0;
  // header
  $("owner").textContent = ownerLabel();
  $("syncBadge").hidden = !(syncState.status === "error" || (syncState.status === "offline" && pendingCount()));
  // tabs
  const tab = S.route === "book" || S.route === "edit" ? null : S.route;
  let dot = 0; try { dot = unclaimed(); } catch { }
  $("tabs").innerHTML = TABS.map(([k, i, l]) => `<button class="tab ${tab === k || (k === "challenges" && tab === "bat") ? "on" : ""}" data-act="goto" data-to="${k}" ${tab === k ? 'aria-current="page"' : ""}><span aria-hidden="true">${ICON[k] || i}${k === "challenges" && dot ? '<i class="tabdot"></i>' : ""}</span>${l}</button>`).join("");
  // screen
  let html;
  try {
    html = S.route === "book" ? bookView(S.id) : S.route === "edit" ? editView() : VIEWS[S.route]();
  } catch (e) { console.error(e); html = `<p class="empty">Something went wrong showing this page. ${esc(e.message)}</p>`; }
  scr.innerHTML = html;
  $("fab").hidden = !(S.route === "library" || S.route === "shelf" || S.route === "tbr");
  if (S.route === "shelf") bindShelfInputs();
  if (S.route === "library") bindLibraryInputs();
  if (S.route === "edit") bindEditInputs();
  scr.scrollTop = keep; lastRoute = key;
  try { mountCompanion(); } catch (e) { console.warn(e); }
}
setRender(render);
const softRender = debounce(() => { if (S.user && S.route !== "edit") render(); }, 120);

/* ---------- sign-in screen ---------- */
function renderAuth() {
  if (S.user) return render();
  $("top").hidden = true; $("tabs").hidden = true; $("fab").hidden = true;
  $("screen").innerHTML = authView(); bindAuth(renderAuth);
}
document.addEventListener("bn-auth-render", renderAuth);

/* ---------- start ---------- */
async function startApp(user) {
  if (S.user && S.user.id === user.id) return;
  S.user = user;
  $("top").hidden = false; $("tabs").hidden = false;
  await initStore(user.id);
  const p = prof();
  if (!p.name && user.user_metadata?.name) setProf({ name: user.user_metadata.name });
  applyTheme(p.theme);
  parseHash(); render();
  if (!p.toured) setTimeout(tour, 600);
}
function stopApp() { S.user = null; resetStore(); closeSheet(); location.hash = ""; render(); }

function tour() {
  if (prof().toured || isSheetOpen()) return;
  sheet(`<div class="ok"><div class="em">🦇</div><div class="big-q">Welcome to your Book Nook${prof().name ? ", " + esc(prof().name) : ""}!</div></div>
  <div class="panel"><b>🏠 Home</b> Your reading bat in its little library, what you're reading now, and your shelves.<br><b>📖 Library</b> Every book you log, with its review.<br><b>🔖 TBR</b> Books you want to read next.<br><b>🗓️ Month</b> Your reading calendar.<br><b>🏆 Challenges</b> Help your reading bat grow and earn treats for its library.<br><b>📊 Stats</b> Charts, and your Wrapped at the end of the year.</div>
  <div class="btnrow"><button class="btn" style="flex:1" data-act="tourAdd">Add my first book</button><button class="btn soft" style="flex:1" data-act="tourImport">Import from Goodreads</button></div>
  <button class="linkbtn" style="display:block;margin:6px auto 0" data-act="tourDone">I'll look around first</button>`);
}
on("tourDone", () => { setProf({ toured: true }); closeSheet(); setTimeout(meetSheet, 250); });
on("tourAdd", () => { setProf({ toured: true }); acts.addBook(); });
on("tourImport", () => { setProf({ toured: true }); acts.importCsv(); });

/* ---------- global actions ---------- */
on("goto", el => { closeSheet(); S.q = ""; go(el.dataset.to); });
on("book", el => { closeSheet(); go("book/" + el.dataset.id); });
on("back", () => { if (history.length > 1) history.back(); else go("shelf"); });
on("closeSheet", () => closeSheet());
on("noop", () => { });
on("syncInfo", () => {
  const [label] = syncLabel(), n = pendingCount();
  sheet(`<div class="big-q">Sync</div><p class="sub" style="text-align:center">${esc(label)}</p>
  ${n ? `<p class="sub" style="text-align:center">${n} ${n === 1 ? "change is" : "changes are"} saved on this device and waiting to upload.</p>` : ""}
  ${syncState.error ? `<div class="panel"><b>Error details</b><p class="sub" style="margin:4px 0 0;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text">${esc(syncState.error)}</p></div>` : ""}
  <p class="sub" style="margin-top:10px">Signed in as ${esc(S.user?.email || "")}</p>
  <button class="btn wide" style="margin-top:10px" data-act="syncNow">Try syncing now</button>`);
});

document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const act = el.dataset.act;
  if (act === "closeSheet" && el.classList.contains("scrim") && e.target !== el) return; // tap inside the sheet
  const fn = acts[act]; if (!fn) return;
  if (el.tagName === "A") return;
  e.preventDefault();
  Promise.resolve(fn(el, e)).catch(err => { console.error(err); toast("Something went wrong. Please try again."); });
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && isSheetOpen()) closeSheet(); });
window.addEventListener("hashchange", () => { parseHash(); if (S.route !== "edit") S.draft = null; render(); });

onChange(() => { softRender(); if (S.user) checkGoalsSoon(); });
const checkGoalsSoon = debounce(() => { try { checkGoals(); checkPet(); } catch (e) { console.warn(e); } }, 800);

/* ---------- boot ---------- */
(async function boot() {
  try { applyTheme(localStorage.getItem("bn-theme") || "auto"); } catch { applyTheme("auto"); }
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => applyTheme(prof().theme || "auto"));
  initTips();
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { S.user = null; setAuthMode("reset"); renderAuth(); return; }
    if (session?.user && event !== "PASSWORD_RECOVERY") startApp(session.user);
    if (event === "SIGNED_OUT") stopApp();
  });
  const { data } = await sb.auth.getSession();
  if (data.session?.user) startApp(data.session.user); else renderAuth();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    // When a new version of the app takes over, reload once so it shows straight away.
    const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
      r.update().catch(() => { });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update().catch(() => { }); });
    }).catch(() => { });
  }
})();
void rerender;
