// The Bat tab: her reading buddy, its library, weekly bonus challenges, the shop and her goals.
import { esc, isoDay, plural } from "../util.js";
import { allBooks } from "../store.js";
import { prof, setProf, rerender } from "../state.js";
import { on, sheet, closeSheet, toast, bats, isSheetOpen } from "../ui.js";
import { petStats, mood, roomSVG, ITEMS, SLOTS, look, owns, activityDays, LEVELS, levelFor, FUR, WARDROBE, ITEM_SPOT, spotsFor } from "../pet.js";
import { batEvent } from "../bat/brain.js";
import { tapBat, previewBat, homeVisible } from "../bat/companion.js";
import { challengesView } from "./challenges.js";

const pet = () => prof().pet || {};
export const petName = () => (pet().name || "Pip").trim() || "Pip";
const PRON = { she: { sub: "she", obj: "her" }, he: { sub: "he", obj: "him" }, they: { sub: "they", obj: "them" } };
const pr = () => PRON[pet().pronoun] || PRON.they;
const pronChips = cur => `<div class="field"><label>Your bat is a…</label><div class="seg" id="petPron">${[["she", "she / her"], ["he", "he / him"], ["they", "they / them"]].map(([k, l]) => `<button type="button" class="${cur === k ? "on" : ""}" data-act="pickPron" data-v="${k}">${l}</button>`).join("")}</div></div>`;
const setPet = patch => setProf({ pet: { ...pet(), ...patch } });

/* ---------- what the bat says (always kind) ---------- */
function lines() {
  const n = petName(), reading = allBooks().filter(b => b.status === "reading"), m = mood();
  const base = [
    "Every page makes me a little smarter!", "I love reading with you.", "This is my favourite spot in the whole library.",
    "Ooh, what are we reading next?", "Thank you for all the stories!", "I'm so proud of us.", "Books + you = my favourite thing.",
    "Did you know bats can read upside down? I prefer my chair though.", "No rush at all. I'm happy right here.", "You're my favourite reader!"];
  if (reading[0]) base.push(`How's ${reading[0].title} going? I love it so far!`, `I wonder what happens next in ${reading[0].title}…`);
  if (m.key === "nap") base.push("*yawn* Oh hi! I was just dreaming about books. Welcome back!", "Whenever you're ready, I'll be right here.");
  if (m.key === "joy") base.push("We read today! I feel so clever!", "Best. Reading. Day.");
  void n; return base;
}
const say = () => { const l = lines(); return l[Math.floor(Math.random() * l.length)]; };

/* ---------- weekly bonus challenges ---------- */
function weekStart(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
export function quests() {
  const ws = weekStart(), we = new Date(ws); we.setDate(ws.getDate() + 6);
  const a = isoDay(ws), z = isoDay(we), tday = isoDay(), y = String(new Date().getFullYear());
  const inWeek = d => d && d.slice(0, 10) >= a && d.slice(0, 10) <= z;
  const done = allBooks().filter(b => b.status === "done");
  const wk = done.filter(b => inWeek(b.end));
  const earlierGenres = new Set(done.filter(b => b.end && b.end.startsWith(y) && b.end < a).map(b => b.genre).filter(Boolean));
  const days = [...activityDays()].filter(inWeek).length;
  return [
    { key: `d-${tday}`, name: "Read today", hint: "Tap “I read today” on Home, or start or finish a book.", reward: 5, done: activityDays().has(tday) },
    { key: `w-${a}-finish`, name: "Finish a book", reward: 20, done: wk.length > 0 },
    { key: `w-${a}-days`, name: "Read on 3 different days", reward: 15, v: Math.min(3, days), n: 3, done: days >= 3 },
    { key: `w-${a}-review`, name: "Write a review", hint: "For a book you finish this week.", reward: 10, done: wk.some(b => b.review) },
    { key: `w-${a}-tbr`, name: "Finish a book from your TBR", reward: 15, done: wk.some(b => b.fromTbr) },
    { key: `w-${a}-genre`, name: "Try a genre you haven't read yet this year", reward: 20, done: wk.some(b => b.genre && !earlierGenres.has(b.genre)) },
    { key: `w-${a}-quote`, name: "Save a favourite quote", hint: "On a book you finish this week.", reward: 10, done: wk.some(b => b.quotes?.length) },
    { key: `w-${a}-rate`, name: "Rate five parts of a book", hint: "Plot, characters, writing… in ✏️ Edit.", reward: 10, done: wk.some(b => Object.keys(b.cats || {}).length >= 5) },
  ];
}
export const unclaimed = () => { const c = pet().claimed || {}; return quests().filter(q => q.done && !(q.key in c)).length; };

/* ---------- the tab ---------- */
/** The bat's library, shown at the top of the Home screen. */
export function petHome() {
  const p = pet(), s = petStats(), m = mood(), L = look(p);
  const finished = allBooks().filter(b => b.status === "done").sort((a, b) => (a.end || "").localeCompare(b.end || ""));
  const reading = allBooks().find(b => b.status === "reading");
  const ready = unclaimed();
  const pct = s.to ? Math.round((s.wisdom - s.from) / (s.to - s.from) * 100) : 100;
  if (!p.name && prof().toured) setTimeout(meetSheet, 300);
  return `<div class="petcard">
   <div class="roomwrap" id="roomwrap">${roomSVG(L, { bookCols: finished.map(b => b.color || "#7f9a6c").slice(-33), level: s.level, trophies: Object.keys(prof().celebrated || {}).length })}
    <div class="bubble" id="bubble" role="status" hidden></div></div>
   <div class="petinfo">
    <div class="row-between"><h2 class="petname">${esc(petName())}</h2><button class="chip" data-act="renamePet" aria-label="Rename your bat">✏️ Rename</button></div>
    <div class="ch" style="margin-top:2px"><span>Level ${s.level} · ${esc(s.title)}</span><small>${s.to ? `${(s.to - s.wisdom).toLocaleString()} wisdom to level ${s.level + 1}` : "Top level!"}</small></div>
    <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Wisdom"><b style="width:${pct}%"></b></div>
    <p class="sub" style="margin:6px 0 0">${"💜".repeat(m.hearts)} ${esc(m.text)}</p>
    <div class="btnrow"><button class="btn" style="flex:1" data-act="wardrobe">👗 Wardrobe</button><button class="btn soft" style="flex:1" data-act="libShop">🏠 Library</button><span class="beams" aria-label="${s.beams} moonbeams">${s.beams.toLocaleString()} 🌙</span></div>
    ${ready ? `<button class="alert" data-act="goto" data-to="challenges" style="margin-top:10px"><span style="font-size:1.3rem">🎁</span><span><b>${plural(ready, "reward")} ready to claim</b>Open Challenges to collect ${ready === 1 ? "it" : "them"} for ${esc(petName())}.</span></button>` : ""}
   </div></div>`;
}

/** Challenges tab: everything that helps the bat. */
export function challengesTab() {
  const claimed = pet().claimed || {};
  return `<h1>Challenges</h1><p class="sub">Every challenge helps ${esc(petName())} learn and earns moonbeams 🌙 for ${pr().obj}.</p>
  <h2>Bonus challenges this week</h2>
  <div class="list">${quests().map(q => {
    const got = q.key in claimed;
    return `<div class="item quest ${got ? "got" : ""}"><div class="meta"><div class="t" style="white-space:normal">${esc(q.name)}</div>${q.hint ? `<div class="a" style="white-space:normal">${esc(q.hint)}</div>` : ""}${q.n ? `<div class="bar" style="max-width:160px"><b style="width:${q.v / q.n * 100}%"></b></div>` : ""}</div>
     ${got ? `<span class="status done">✓ +${q.reward} 🌙</span>` : q.done ? `<button class="btn sm" data-act="claim" data-k="${esc(q.key)}" data-r="${q.reward}">Claim +${q.reward} 🌙</button>` : `<span class="status">+${q.reward} 🌙</span>`}</div>`;
  }).join("")}</div>
  <details class="panel" style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">How ${esc(petName())} grows</summary>
   <p class="sub" style="margin:8px 0 0">Every book you finish teaches ${esc(petName())} something new: <b>20–60 wisdom</b> (longer books teach more) and <b>10–30 🌙 moonbeams</b>. Starting a book, writing a review, posting an ARC review and tapping “I read today” all help too. Spend moonbeams in the shop on colours, outfits, furniture and whole new libraries, and unlock special gifts by reaching reading milestones. ${esc(petName())} never gets sad and never goes anywhere. Read whenever it suits you.</p>
   <p class="sub" style="margin:6px 0 0">Levels: ${LEVELS.map((l, i) => `${i + 1}. ${l}`).join(" · ")}</p></details>
  ${challengesView()}`;
}

/* ---------- actions ---------- */
on("petBat", () => tapBat());
on("pickPron", el => document.querySelectorAll("#petPron button").forEach(x => x.classList.toggle("on", x === el)));
on("shopColours", () => { shopTab = "wardrobe"; shopSlot = "fur"; tryLook = look(pet()); sel = null; drawShop(true); });
on("claim", el => {
  const c = { ...(pet().claimed || {}) }; if (el.dataset.k in c) return;
  c[el.dataset.k] = +el.dataset.r; setPet({ claimed: c });
  toast(`🦇 ${petName()} is thrilled! +${el.dataset.r} 🌙`); batEvent("questClaimed");
});
export function meetSheet() {
  if (pet().name || isSheetOpen()) return;
  const s = petStats();
  sheet(`<div class="ok"><div class="em">🦇</div><div class="big-q">Meet your reading bat!</div>
   <p class="sub">This little bat lives in your library and gets smarter with every book you read. ${s.level > 1 ? `Thanks to the books you've already read, it's level ${s.level} already!` : ""}</p></div>
   <div class="field"><label for="petN">Give your bat a name</label><input id="petN" value="Pip" maxlength="20" data-autofocus></div>${pronChips("she")}
   <p class="sub" style="margin-top:10px">You can change the name and colours any time. Tap the bat to say hi!</p>
   <button class="btn wide" style="margin-top:14px" data-act="savePetName">Say hello</button>`);
}
on("renamePet", () => sheet(`<div class="big-q">Your bat</div><div class="field"><label for="petN">Name</label><input id="petN" value="${esc(petName())}" maxlength="20" data-autofocus></div>${pronChips(pet().pronoun || "they")}<button class="btn soft wide" style="margin-top:12px" data-act="shopColours">🎨 Change ${esc(petName())}'s colour</button><button class="btn wide" style="margin-top:14px" data-act="savePetName">Save</button>`));
on("savePetName", () => {
  const n = document.getElementById("petN").value.trim() || "Pip";
  const pv = document.querySelector("#petPron .on")?.dataset.v || "they", renamed = pet().name && pet().name !== n;
  setPet({ name: n, pronoun: pv, seenLevel: Math.max(pet().seenLevel || 0, petStats().level) }); closeSheet(); toast(`${n} waves hello! 🦇`); setTimeout(() => batEvent(renamed ? "renamed" : "tap"), 300);
});

/** Called after any change: celebrate a new level once. */
export function checkPet() {
  const p = pet(); if (!p.name) return;
  const s = petStats();
  if (s.level > (p.seenLevel || 0)) {
    setPet({ seenLevel: s.level });
    if (!p.seenLevel) return;
    setTimeout(() => {
      bats();
      if (!homeVisible() || s.level === 5) toast(`🎓 ${petName()} reached level ${s.level}: ${s.title}!${s.level === 5 ? " The graduation cap is now free in the shop." : ""}`, 4500);
      batEvent("levelUp");
    }, 700);
  }
}

/* ---------- shop & inventory: Wardrobe (the bat) and Library (the room) are separate ---------- */
let shopTab = "wardrobe", shopSlot = "fur", sel = null, tryLook = null, ownedOnly = false, prevBat = null;
const W = { hat: 1, bow: 1, glasses: 1, sweater: 1, scarf: 1, blanket: 1, lamp: 1, plant: 1, books: 1 }; // can be taken off
const tabSlots = tab => SLOTS.filter(([k]) => (tab === "wardrobe") === WARDROBE.includes(k));
on("shop", () => { tryLook = look(pet()); sel = null; drawShop(true); });
on("wardrobe", () => { shopTab = "wardrobe"; shopSlot = "fur"; tryLook = look(pet()); sel = null; drawShop(true); });
function drawShop(first) {
  const p = pet(), s = petStats(), L = look(p);
  let items = ITEMS.filter(i => i.slot === shopSlot);
  if (ownedOnly) items = items.filter(i => owns(p, i));
  const finished = allBooks().filter(b => b.status === "done").map(b => b.color || "#7f9a6c").slice(-33);
  const preview = `<div class="roomwrap small">${roomSVG(tryLook, { bookCols: finished, level: s.level, trophies: Object.keys(prof().celebrated || {}).length })}</div>`;
  const it = sel && ITEMS.find(i => i.id === sel);
  let action = `<p class="sub" style="text-align:center;margin:10px 0 0">Tap something to try it on.</p>`;
  if (it) {
    const have = owns(p, it), wearing = L[it.slot] === it.id;
    action = wearing ? (W[it.slot] ? `<button class="btn soft wide" data-act="takeOff" data-slot="${it.slot}">Take off ${esc(it.name)}</button>` : `<p class="sub" style="text-align:center;margin:10px 0 0">${esc(petName())} is using this one.</p>`)
      : have ? `<button class="btn wide" data-act="wear" data-id="${it.id}">${WARDROBE.includes(it.slot) ? "Wear" : "Use"} ${esc(it.name)}</button>`
      : it.level && s.level < it.level ? `<p class="sub" style="text-align:center;margin:10px 0 0">Unlocks free at level ${it.level}. Keep reading, you're getting there!</p>`
      : it.gift ? `<p class="sub" style="text-align:center;margin:10px 0 0">🎁 ${esc(it.note.replace("Gift: ", "A gift when you "))}. You'll get there!</p>`
      : s.beams >= it.price ? `<button class="btn wide" data-act="buy" data-id="${it.id}">Get it for ${it.price} 🌙</button>`
      : `<p class="sub" style="text-align:center;margin:10px 0 0">${it.price - s.beams} more 🌙 to go. Finishing a book earns 10–30!</p>`;
  }
  const html = `<div class="row-between"><div class="big-q" style="text-align:left;margin:0">${shopTab === "wardrobe" ? "Wardrobe" : "Library"}</div><span class="beams">${s.beams.toLocaleString()} 🌙</span></div>
   <div class="seg" style="margin-top:8px">${[["wardrobe", `🦇 ${esc(petName())}'s wardrobe`], ["library", "🏠 Library"]].map(([k, l]) => `<button class="${shopTab === k ? "on" : ""}" data-act="shopTab" data-v="${k}">${l}</button>`).join("")}</div>
   <div id="shopPrev">${preview}</div>
   <div class="chips" id="shopTabs">${tabSlots(shopTab).map(([k, l]) => `<button class="chip ${shopSlot === k ? "on" : ""}" data-act="shopSlot" data-v="${k}">${l}</button>`).join("")}</div>
   <div class="toggle" style="border:none;padding:6px 0 0">Show only items I own<button class="sw ${ownedOnly ? "on" : ""}" data-act="ownedOnly" aria-pressed="${ownedOnly}" aria-label="Show only items I own"></button></div>
   <div class="shopgrid">${items.map(i => { const have = owns(p, i), wearing = L[i.slot] === i.id;
     return `<button class="shopitem ${sel === i.id ? "on" : ""}" data-act="shopPick" data-id="${i.id}"><span class="ic">${i.slot === "fur" ? `<i class="swatch" style="background:${FUR[i.id][0]}"></i>` : i.icon}</span><b>${esc(i.name)}</b><small>${wearing ? "Using ✓" : have ? "Yours" : i.note ? esc(i.note) : i.price + " 🌙"}</small></button>`; }).join("") || `<p class="sub" style="grid-column:1/-1">Nothing here yet. Keep reading to unlock more!</p>`}</div>
   <div id="shopAct">${action}</div>`;
  if (first || !document.getElementById("shopTabs")) sheet(html, { onClose: () => { prevBat?.destroy(); prevBat = null; } });
  else { const sh = document.querySelector(".sheet"), st = sh.scrollTop; sh.innerHTML = `<div class="grab"></div>${html}`; sh.scrollTop = st; }
  prevBat?.destroy();
  const slot = document.querySelector(".sheet #batSlot");
  if (slot) { prevBat = previewBat(slot, tryLook, spotsFor(tryLook)); if (sel && WARDROBE.includes(ITEMS.find(i => i.id === sel)?.slot)) prevBat.play("hop").then(() => prevBat.play("proud")); else if (sel) prevBat.play("hop"); }
}
on("libShop", () => { shopTab = "library"; shopSlot = tabSlots("library")[0][0]; tryLook = look(pet()); sel = null; drawShop(true); });
on("shopTab", el => { shopTab = el.dataset.v; shopSlot = tabSlots(shopTab)[0][0]; sel = null; tryLook = look(pet()); drawShop(); });
on("ownedOnly", () => { ownedOnly = !ownedOnly; drawShop(); });
on("shopSlot", el => { shopSlot = el.dataset.v; sel = null; tryLook = look(pet()); drawShop(); });
on("shopPick", el => { sel = el.dataset.id; const it = ITEMS.find(i => i.id === sel); tryLook = { ...look(pet()), [it.slot]: it.id }; drawShop(); });
function announce(it) {
  if (WARDROBE.includes(it.slot)) batEvent("wear", { item: it });
  else batEvent("room", { item: it, spot: ITEM_SPOT[it.slot] });
}
on("buy", el => {
  const it = ITEMS.find(i => i.id === el.dataset.id), s = petStats();
  if (s.beams < it.price) return toast("Not quite enough moonbeams yet");
  const p = pet(); setPet({ owned: { ...(p.owned || {}), [it.id]: it.price }, look: { ...look(p), [it.slot]: it.id } });
  tryLook = look(pet()); drawShop(); bats(); toast(`${petName()} loves the ${it.name.toLowerCase()}! 💜`); rerender(); announce(it);
});
on("wear", el => { const it = ITEMS.find(i => i.id === el.dataset.id), p = pet(); setPet({ look: { ...look(p), [it.slot]: it.id } }); tryLook = look(pet()); drawShop(); rerender(); announce(it); });
on("takeOff", el => { const p = pet(), L = { ...look(p) }; delete L[el.dataset.slot]; setPet({ look: L }); tryLook = look(pet()); drawShop(); rerender(); });
void plural; void levelFor;
