// Glue between the app and the bat: one persistent room bat (survives re-renders),
// a mini bat in the header on other screens, and reactions to app events.
import { Character } from "./character.js";
import { RoomBrain, onBatEvent, reactionFor, line, popBat } from "./brain.js";
import { prof, S, go } from "../state.js";
import { allBooks } from "../store.js";
import { look, spotsFor, mood, ITEM_SPOT, petStats } from "../pet.js";

let room = null, brain = null, mini = null, greeted = false, roomKey = "", miniKey = "";
const NS = "http://www.w3.org/2000/svg";
const petName = () => ((prof().pet || {}).name || "Pip").trim() || "Pip";
const curLook = () => look(prof().pet || {});
const reading = () => allBooks().find(b => b.status === "reading");
export const homeVisible = () => S.route === "shelf" && !!document.getElementById("batSlot");
function ctx(extra = {}) {
  const r = reading(), st = petStats();
  return { user: (prof().name || "").trim() || "friend", pet: petName(), book: r?.title || "", bookCol: r?.color || "#f3a6c0", mood: mood().key, level: st.title, n: st.level, ...extra };
}

/* ---------- speech bubble above the room bat ---------- */
let bubbleT = 0;
function say(text, [x, y]) {
  const b = document.getElementById("bubble"), wrap = document.getElementById("roomwrap"); if (!b || !wrap) return;
  b.textContent = text; b.hidden = false; b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
  const left = Math.min(80, Math.max(20, x / 360 * 100)), top = Math.max(2, y / 250 * 100 - 4);
  b.style.left = left + "%"; b.style.top = top + "%";
  clearTimeout(bubbleT); bubbleT = setTimeout(() => { b.hidden = true; }, 3800);
}

/** Call after every render: puts the living bat into the room (or the header) without restarting it. */
export function mountCompanion() {
  const L = curLook(), key = JSON.stringify(L);
  const slot = document.getElementById("batSlot");
  if (slot) {
    if (!room) {
      room = new Character({ look: L, pose: "sit" });
      const sp = spotsFor(L).chair; room.place(sp.x, sp.y);
      brain = new RoomBrain(room, { spots: () => spotsFor(curLook()), say, ctx, visible: homeVisible });
    } else if (key !== roomKey) room.setLook(L);
    roomKey = key;
    if (room.el.parentNode !== slot) slot.appendChild(room.el);
    if (!greeted) { greeted = true; greet(); }
  }
  // mini bat in the header on the other screens
  const holder = document.getElementById("miniBat");
  if (holder) {
    holder.hidden = !!slot;
    if (!slot) {
      if (!mini) { mini = new Character({ look: L, portrait: true }); const svg = holder.querySelector("svg"); svg.appendChild(mini.el); }
      else if (key !== miniKey) mini.setLook(L);
      miniKey = key;
      mini.setBase(mood().key === "nap" ? "sleepy" : "happy");
    }
  }
}

function greet() {
  const m = mood().key, h = new Date().getHours();
  const kind = m === "nap" ? "greetAway" : h < 11 ? "greetMorning" : h >= 19 ? "greetNight" : "greetDay";
  brain.react(async b => {
    if (m === "nap") { room.setPose("nap"); await b.pause(1200); room.setPose("sit"); await room.play("wakeUp"); await room.play("stretch"); }
    await b.go("stage"); b.say(line(kind, ctx())); await room.play("wave"); await b.pause(1200);
  });
}

/** Tapping the bat in its room. */
export function tapBat() {
  if (!brain) return;
  const r = reactionFor("tap");
  brain.react(async b => {
    if (room.pose === "nap") { room.setPose("sit"); await room.play("wakeUp"); b.say("Oh! Hi! 😊"); return; }
    b.say(line("tap", ctx())); await room.play(r.clip); await b.pause(600);
  });
}

/* ---------- app events → bat reactions ---------- */
onBatEvent((type, d) => {
  const r = reactionFor(type, d); if (!r) return;
  const extra = { book: d.book?.title || ctx().book, goal: d.goal || "", item: (d.item?.name || "").toLowerCase() };
  const text = line(r.line, ctx(extra));
  if (homeVisible() && brain) {
    brain.react(async b => {
      const spot = r.visit && spotsFor(curLook())[r.visit] ? r.visit : "stage";
      await b.stage(spot);
      if (r.expr) room.express(r.expr, 3000);
      b.say(text); await room.play(r.clip); if (r.then) await room.play(r.then); await b.pause(1200);
    });
  } else {
    popBat(curLook(), text, r.clip, r.then);
    if (mini) mini.play(r.clip);
  }
});

/** A fresh bat for previews (e.g. the shop), mounted into an SVG group. */
export function previewBat(slot, L, spots) {
  const c = new Character({ look: L, pose: "fly" }); const sp = spots.stage; c.place(sp.x, sp.y); slot.appendChild(c.el); return c;
}
export function goHomeFromMini() { go("shelf"); }
void NS;
