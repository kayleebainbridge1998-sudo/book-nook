// Audiobook progress, typed in by hand. Saved on the book as
// listen: { at, total, by, on } – minutes listened, full length in minutes (null if not given),
// which way it was last typed in ("at" or "left"), and the day it was last updated.
import { esc, fmtDay, today } from "../util.js";
import { getBook, saveBook } from "../store.js";
import { on, sheet, closeSheet, toast } from "../ui.js";

const isAudio = b => b.format === "Audiobook" || b.format === "Mix";
/** 200 -> "3 hr 20 min" */
export function fmtMins(m) {
  const h = Math.floor(m / 60), mm = m % 60;
  return [h ? `${h} hr` : "", mm || !h ? `${mm} min` : ""].filter(Boolean).join(" ");
}
// Never shows 100% until the end is really reached.
const pctOf = l => l.total ? (l.at >= l.total ? 100 : Math.min(99, Math.round(l.at / l.total * 100))) : null;

function progress(b) {
  const l = b.listen, pct = pctOf(l);
  return `<span class="lp-t">🎧 ${fmtMins(l.at)}${l.total ? ` of ${fmtMins(l.total)}` : " listened"}${pct == null ? "" : `<b>${pct}%</b>`}</span>
   ${pct == null ? "" : `<span class="bar" aria-hidden="true"><b style="width:${pct}%"></b></span>`}`;
}

/** The strip under a current read on Home. Tapping it opens the sheet. */
export function listenRow(b) {
  if (!isAudio(b)) return "";
  return `<button class="lp" data-act="listen" data-id="${b.id}">${b.listen ? progress(b) : `<span class="lp-t">🎧 Add how far you've listened</span>`}</button>`;
}

/** The panel on a book's own page. */
export function listenPanel(b) {
  if (!isAudio(b) || !(b.status === "reading" || (b.status === "dnf" && b.listen))) return "";
  const l = b.listen;
  const left = l && l.total > l.at ? `${fmtMins(l.total - l.at)} left` : "";
  return `<h2>Listening progress</h2><div class="panel">
   ${l ? `<div class="lp-box">${progress(b)}</div><p class="sub" style="margin:4px 0 12px">${[left, l.on ? `Updated ${fmtDay(l.on)}` : ""].filter(Boolean).join(" · ")}</p>`
    : `<p class="sub" style="margin:0 0 12px">Type in how far you've got and Book Nook keeps your place.</p>`}
   <button class="btn soft wide" data-act="listen" data-id="${b.id}">${l ? "Update progress" : "Add how far you've listened"}</button></div>`;
}

/* ---------- the sheet ---------- */
const hm = (id, label, m) => `<div class="field" role="group" aria-labelledby="${id}-l"><span class="lbl" id="${id}-l">${label}</span>
  <div class="hm"><label><input id="${id}-h" type="number" inputmode="numeric" min="0" step="1" value="${m == null ? "" : Math.floor(m / 60)}" placeholder="0"><span>hr</span></label>
  <label><input id="${id}-m" type="number" inputmode="numeric" min="0" step="1" value="${m == null ? "" : m % 60}" placeholder="0"><span>min</span></label></div></div>`;
const LABEL = { at: "Listened so far", left: "Time left" };

on("listen", el => {
  const b = getBook(el.dataset.id); if (!b) return;
  const l = b.listen || {}, by = l.by === "left" && l.total ? "left" : "at";
  const val = l.at == null ? null : by === "left" ? l.total - l.at : l.at;
  sheet(`<div class="big-q">How far have you listened?</div>
  <p class="sub" style="text-align:center">${esc(b.title)}</p>
  <div class="seg" id="lp-by" data-v="${by}" role="group" aria-label="What are you typing in?">${Object.entries(LABEL).map(([k, t]) => `<button type="button" class="${k === by ? "on" : ""}" data-act="listenBy" data-v="${k}" aria-pressed="${k === by}">${t}</button>`).join("")}</div>
  ${hm("lp-a", LABEL[by], val)}
  ${hm("lp-t", "Full length of the audiobook", l.total)}
  <p class="sub" id="lp-hint" style="margin:8px 0 0"></p>
  <button class="btn wide" style="margin-top:14px" data-act="saveListen" data-id="${b.id}">Save</button>`);
  hint(by);
});
function hint(by) {
  document.getElementById("lp-hint").textContent = by === "left"
    ? "Needed the first time, so Book Nook can work out how far in you are."
    : "Optional. Add it to see a progress bar.";
}
on("listenBy", el => {
  const by = el.dataset.v, seg = document.getElementById("lp-by"), was = seg.dataset.v; if (by === was) return;
  seg.dataset.v = by;
  seg.querySelectorAll("button").forEach(x => { const sel = x === el; x.classList.toggle("on", sel); x.setAttribute("aria-pressed", sel); });
  document.getElementById("lp-a-l").textContent = LABEL[by]; hint(by);
  // Keep the same place in the book when switching, where the full length is known.
  const v = read("lp-a"), t = read("lp-t");
  write("lp-a", v != null && t && v <= t ? t - v : null);
});
function write(id, m) {
  document.getElementById(id + "-h").value = m == null ? "" : Math.floor(m / 60);
  document.getElementById(id + "-m").value = m == null ? "" : m % 60;
}
/** Minutes typed in, or null if both boxes are empty. */
function read(id) {
  const h = document.getElementById(id + "-h").value, m = document.getElementById(id + "-m").value;
  return h === "" && m === "" ? null : Math.max(0, Math.round((+h || 0) * 60 + (+m || 0)));
}
on("saveListen", async el => {
  const b = getBook(el.dataset.id); if (!b) return closeSheet();
  const by = document.getElementById("lp-by").dataset.v, v = read("lp-a"), total = read("lp-t") || null;
  if (v == null) return toast(by === "left" ? "Type in how much time is left." : "Type in how far you've listened.");
  if (by === "left" && !total) return toast("Add the full length of the audiobook too.");
  if (total && v > total) return toast("That's longer than the whole audiobook. Check the two times.", 3600);
  const at = by === "left" ? total - v : v;
  b.listen = { at, total, by, on: today() };
  await saveBook(b);
  if (b.status === "reading" && total && at >= total) return sheet(`<div class="ok"><div class="em">🎧</div><div class="big-q">You've reached the end!</div><p class="sub">Ready to mark it as finished?</p></div>
  <div class="btnrow"><button class="btn" style="flex:1" data-act="finish" data-id="${b.id}">Finish & review</button><button class="btn soft" style="flex:1" data-act="closeSheet">Not yet</button></div>`);
  closeSheet(); toast("Your place is saved ✓");
});
