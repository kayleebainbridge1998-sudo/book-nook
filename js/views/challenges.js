// Challenges: yearly & monthly goals, ARC goal, custom challenges, reading streak.
import { esc, MONTH, isoDay, uuid, plural } from "../util.js";
import { allBooks } from "../store.js";
import { S, rerender, prof, setProf } from "../state.js";
import { on, sheet, closeSheet, toast, bats } from "../ui.js";
import { GENRES } from "../consts.js";
import { eventsByDay } from "./month.js";
import { GOAL_REWARD } from "../pet.js";
import { batEvent } from "../bat/brain.js";
import { homeVisible } from "../bat/companion.js";

const TYPES = { manual: "I'll count it myself", genre: "Books in a genre", tbr: "Books from my TBR", pages: "Pages read", arc: "ARC reviews posted" };

export function goals() {
  const p = prof(), now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const doneY = allBooks().filter(b => b.status === "done" && b.end && +b.end.slice(0, 4) === y);
  const doneM = doneY.filter(b => +b.end.slice(5, 7) - 1 === m);
  const arcsY = allBooks().filter(b => b.own === "arc" && b.arc?.posted && String(b.arc.postedOn || b.end || "").startsWith(String(y)));
  const out = [];
  if (p.yearlyGoal > 0) out.push({ key: `year-${y}`, name: `${y} reading goal`, emoji: "🎯", v: doneY.length, n: p.yearlyGoal, ring: true });
  if (p.monthlyGoal > 0) out.push({ key: `month-${y}-${m}`, name: `${MONTH[m]} goal`, emoji: "📅", v: doneM.length, n: p.monthlyGoal });
  if (p.arcGoal > 0) out.push({ key: `arc-${y}`, name: "ARC reviews posted", emoji: "📦", v: arcsY.length, n: p.arcGoal });
  (p.challenges || []).forEach(c => {
    let v = 0;
    if (c.type === "manual") v = c.count || 0;
    if (c.type === "genre") v = doneY.filter(b => b.genre === c.genre).length;
    if (c.type === "tbr") v = doneY.filter(b => b.fromTbr).length;
    if (c.type === "pages") v = doneY.reduce((a, b) => a + (+b.pages || 0), 0);
    if (c.type === "arc") v = arcsY.length;
    out.push({ key: `c-${c.id}-${y}`, id: c.id, name: c.name, emoji: c.emoji || "⭐", v, n: c.target, manual: c.type === "manual", unit: c.type === "pages" ? "pages" : "" });
  });
  return out;
}

export function streak() {
  const days = new Set((prof().readDays || []));
  eventsByDay().forEach((_, k) => days.add(k));
  const has = d => days.has(isoDay(d));
  const d = new Date(); if (!has(d)) d.setDate(d.getDate() - 1);
  let cur = 0; while (has(d)) { cur++; d.setDate(d.getDate() - 1); }
  // best run this year
  const y = new Date().getFullYear(); let best = 0, run = 0;
  for (let x = new Date(y, 0, 1); x <= new Date(); x.setDate(x.getDate() + 1)) { if (has(x)) { run++; best = Math.max(best, run); } else run = 0; }
  return { cur, best };
}

/** Celebrate goals that have just been reached (once each). */
export function checkGoals() {
  const p = prof(), cel = { ...(p.celebrated || {}) }; let fresh = null;
  goals().forEach(g => { if (g.n > 0 && g.v >= g.n && !cel[g.key]) { cel[g.key] = true; fresh = fresh || g; } });
  if (fresh) { setProf({ celebrated: cel }); setTimeout(() => { bats(); if (!homeVisible()) toast(`🎉 ${fresh.name}: goal reached! +${GOAL_REWARD(fresh.key)} 🌙 for your bat`, 3500); batEvent("goalReached", { goal: fresh.name }); }, 300); }
}

export function challengesView() {
  const gs = goals(), s = streak();
  const pct = (v, n) => Math.min(100, Math.round(v / Math.max(1, n) * 100));
  const ringG = gs.find(g => g.ring);
  return `<h3>Reading goals</h3><p class="sub">Reaching a goal earns your bat moonbeams 🌙 (and bat confetti).</p>
  ${ringG ? `<div class="panel goal"><div class="ring" style="background:conic-gradient(var(--plum) ${pct(ringG.v, ringG.n)}%,var(--line) 0)"><div><span><b>${ringG.v}</b><br><small>of ${ringG.n}</small></span></div></div>
    <div><b>${esc(ringG.name)}</b><div class="sub" style="margin:2px 0 0">${ringG.v >= ringG.n ? "Goal reached! 🎉 Every extra book is a bonus." : `${plural(ringG.n - ringG.v, "book")} to go · +${GOAL_REWARD(ringG.key)} 🌙`}</div></div></div>` : ""}
  ${gs.filter(g => !g.ring).map(g => `<div class="panel"><div class="ch"><span>${g.emoji} ${esc(g.name)}</span><small>${g.v.toLocaleString()} / ${g.n.toLocaleString()}${g.unit ? " " + g.unit : ""} · +${GOAL_REWARD(g.key)} 🌙</small></div><div class="bar"><b style="width:${pct(g.v, g.n)}%"></b></div>
    ${g.v >= g.n ? `<div class="sub" style="margin:4px 0 0">Done! 🦇</div>` : ""}
    ${g.manual || g.id ? `<div class="mini">${g.manual ? `<button class="btn sm soft" data-act="cCount" data-id="${g.id}" data-d="-1" aria-label="Minus one">−1</button><button class="btn sm" data-act="cCount" data-id="${g.id}" data-d="1">+1</button>` : ""}<button class="btn sm soft" data-act="cDel" data-id="${g.id}">Remove</button></div>` : ""}</div>`).join("")}
  <div class="panel"><div class="ch"><span>🔥 Reading streak</span><small>${plural(s.cur, "day")}</small></div><div class="sub" style="margin:4px 0 0">Best this year: ${plural(s.best, "day")}. Days count when you start or finish a book, or tap “I read today” on Home.</div></div>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="editGoals">Edit goals</button><button class="btn" style="flex:1" data-act="newChallenge">+ Custom challenge</button></div>`;
}

on("editGoals", () => {
  const p = prof();
  const f = (id, label, v, hint) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="number" inputmode="numeric" min="0" value="${v || 0}">${hint ? `<small class="sub" style="margin:0">${hint}</small>` : ""}</div>`;
  sheet(`<div class="big-q">Your goals</div>
  ${f("g-y", "Books this year", p.yearlyGoal)}${f("g-m", "Books each month", p.monthlyGoal)}${f("g-a", "ARC reviews to post this year", p.arcGoal, "Set to 0 to hide a goal.")}
  <button class="btn wide" style="margin-top:14px" data-act="saveGoals">Save goals</button>`);
});
on("saveGoals", () => {
  const n = id => Math.max(0, Math.round(+document.getElementById(id).value || 0));
  setProf({ yearlyGoal: n("g-y"), monthlyGoal: n("g-m"), arcGoal: n("g-a") }); closeSheet(); toast("Goals saved ✓");
});
on("newChallenge", () => {
  sheet(`<div class="big-q">Custom challenge</div>
  <div class="field"><label for="c-name">Name</label><input id="c-name" placeholder="e.g. Read 3 books with bats on the cover" data-autofocus maxlength="60"></div>
  <div class="two"><div class="field"><label for="c-type">What counts?</label><select id="c-type">${Object.entries(TYPES).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></div>
   <div class="field"><label for="c-target">Target</label><input id="c-target" type="number" inputmode="numeric" min="1" value="5"></div></div>
  <div class="field" id="c-genreBox" hidden><label for="c-genre">Genre</label><select id="c-genre">${[...new Set([...GENRES, ...allBooks().map(b => b.genre).filter(Boolean)])].map(g => `<option>${esc(g)}</option>`).join("")}</select></div>
  <div class="field"><label for="c-emoji">Emoji</label><input id="c-emoji" value="🦇" maxlength="4" style="width:5em"></div>
  <p class="sub" style="margin-top:8px">Automatic challenges count books you finish this year.</p>
  <button class="btn wide" style="margin-top:10px" data-act="saveChallenge">Create challenge</button>`);
  const t = document.getElementById("c-type"); t.onchange = () => { document.getElementById("c-genreBox").hidden = t.value !== "genre"; };
});
on("saveChallenge", () => {
  const v = id => document.getElementById(id).value.trim();
  if (!v("c-name")) return toast("Give the challenge a name");
  const c = { id: uuid().slice(0, 8), name: v("c-name"), type: v("c-type"), target: Math.max(1, +v("c-target") || 1), genre: v("c-genre"), emoji: v("c-emoji") || "⭐", count: 0 };
  setProf({ challenges: [...(prof().challenges || []), c] }); closeSheet(); toast("Challenge created ✓");
});
on("cCount", el => {
  const list = (prof().challenges || []).map(c => c.id === el.dataset.id ? { ...c, count: Math.max(0, (c.count || 0) + +el.dataset.d) } : c);
  setProf({ challenges: list });
});
on("cDel", el => sheet(`<div class="big-q">Remove this challenge?</div><div class="btnrow"><button class="btn soft" style="flex:1" data-act="closeSheet">Keep it</button><button class="btn" style="flex:1" data-act="cDelYes" data-id="${el.dataset.id}">Remove</button></div>`));
on("cDelYes", el => { setProf({ challenges: (prof().challenges || []).filter(c => c.id !== el.dataset.id) }); closeSheet(); });
void S; void rerender;
