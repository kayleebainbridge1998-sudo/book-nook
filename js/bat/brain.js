// The bat's personality: what it does in its library, what it says, and how it reacts to
// things that happen in the app (books added/finished, goals, level-ups, new items…).
//
// Other code just calls  batEvent("bookFinished", { book })  and the bat takes it from there.
import { Character } from "./character.js";

const NS = "http://www.w3.org/2000/svg";
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;

/* ---------- what the bat says (cheerful, bookish, never guilt-trippy) ---------- */
export const LINES = {
  greetMorning: ["Good morning, {user}! ☀️ Ready for some pages?", "Morning! I saved you the comfy spot.", "*stretch* Good morning! What are we reading today?"],
  greetDay: ["Hi {user}! I missed you!", "Yay, you're here! 🦇", "Welcome back to the Nook!", "Oh hi! I was just tidying the shelves."],
  greetNight: ["Evening, {user}! Perfect reading weather. 🌙", "Bats love night reading. Just saying.", "Cosy time! Blanket, tea, book?"],
  greetAway: ["{user}! You're back! I kept your bookmark safe.", "Oh, hello! I had the nicest nap. Shall we read?", "Welcome back! No rush, I'm just happy to see you."],
  idle: ["Every page makes me a little smarter!", "I love it here.", "Did you know bats can read upside down? I prefer my chair though.", "This shelf needs more romantasy. Just saying.", "Hmm, enemies to lovers, or found family? Why not both!", "I'm so proud of us.", "Books + you = my favourite thing.", "Fun fact: I alphabetised the T's.", "*happy bat noises*"],
  reading: ["Ooh, plot twist!", "I'm loving {book} so far!", "Just one more chapter…", "No spoilers please!", "I think I know who did it…", "*turns page dramatically*"],
  tap: ["Hehe, that tickles!", "Hi hi hi!", "Boop!", "You're my favourite reader!", "Wanna see a twirl?", "Hello, friend!", "Eep! You found me!"],
  bookAdded: ["Ooh, {book}! Another one for the shelf!", "A new book! *happy flapping*", "{book}? Excellent choice!"],
  bookStarted: ["Let's read {book} together!", "New book smell! Let's go!", "Chapter one, here we come!"],
  bookFinished: ["You finished {book}!! 🎉", "THE END! What a journey!", "Another one done! I learned so much!"],
  bookLoved: ["Five stars?! I LOVE {book} too! 💕", "A new favourite! My heart!"],
  bookSpicy: ["Oh my… 🌶️🌶️🌶️🌶️🌶️ *fans self*", "That one was SPICY!"],
  bookDnf: ["Not every book is our book. On to the next adventure!", "That's okay! Life's too short for books we don't love."],
  goalReached: ["WE DID IT! {goal}! 🎉", "Goal complete! You're amazing!"],
  levelUp: ["I'm a {level} now! Thank you for reading with me!", "Level {n}! I feel so clever!"],
  questClaimed: ["Moonbeams! Thank you!", "Ooh, shiny moonbeams! 🌙"],
  wearNew: ["How do I look?! ✨", "I feel so fancy!", "Do you love it? I love it!"],
  roomNew: ["A new {item}! It's perfect!", "Ooh, I LOVE the new {item}!", "Look at our cosy {item}!"],
  readToday: ["Yay! Reading streak! 🔥", "Every day counts. Proud of you!"],
  renamed: ["{pet}! I love my name!"],
  nap: ["Zzz…", "*soft snoring*"],
  ouch: ["Ow! Cactus!", "Note to self: not the cactus."],
};
export function line(kind, ctx = {}) {
  const l = pick(LINES[kind] || LINES.idle);
  return l.replace(/\{(\w+)\}/g, (_, k) => ctx[k] ?? "");
}

/* ---------- the room brain ---------- */
export class RoomBrain {
  /** host: { spots(): {name:{x,y,kind,label}}, say(text,[x,y]), ctx(): {user,pet,book,bookCol,mood}, visible(): bool } */
  constructor(char, host) {
    this.c = char; this.h = host; this.queue = []; this.busy = false; this.int = 0; this.alive = true;
    this.at = null; this.loop();
  }
  stop() { this.alive = false; this.int++; }
  /** A reaction jumps the queue and interrupts whatever the bat is doing. */
  react(fn) { this.queue.push(fn); this.int++; }
  async pause(ms) {
    const token = this.int, end = Date.now() + ms;
    while (Date.now() < end) { if (token !== this.int || !this.alive) return false; await wait(120); }
    return token === this.int;
  }
  say(text) { if (this.h.visible()) this.h.say(text, this.c.headPoint()); }
  async go(name, pose) {
    const s = this.h.spots()[name]; if (!s) return false;
    this.at = name;
    if (this.c.pose !== "fly") { this.c.setPose("fly"); await this.c.play("hop"); }
    await this.c.moveTo(s.x, s.kind === "fly" ? s.y : s.y - 0);
    this.c.setPose(s.kind === "fly" ? "fly" : pose || "sit");
    return true;
  }
  async loop() {
    await wait(400);
    while (this.alive) {
      if (!this.c.el.isConnected) { await wait(500); continue; }
      if (this.queue.length) { const fn = this.queue.shift(); try { await fn(this); } catch (e) { console.warn(e); } continue; }
      try { await this.activity(); } catch (e) { console.warn(e); await wait(1000); }
    }
  }
  async activity() {
    const ctx = this.h.ctx(), spots = this.h.spots(), deco = Object.keys(spots).filter(k => spots[k].deco);
    if (ctx.mood === "nap") return this.napAt(chance(.6) ? "chair" : "sill", 20000);
    const options = [
      [ctx.book ? 3 : 0, () => this.read()],
      [2, () => this.perch()],
      [1.5, () => this.flyAbout()],
      [deco.length ? 1.6 : 0, () => this.visit(pick(deco))],
      [.6, () => this.napAt(chance(.5) ? "chair" : "sill", 9000)],
      [.8, () => this.showOff()],
    ];
    let r = Math.random() * options.reduce((a, o) => a + o[0], 0);
    for (const [w, fn] of options) { if ((r -= w) <= 0) return fn(); }
  }
  async read() {
    const ctx = this.h.ctx();
    if (!(await this.go("chair", "read"))) return;
    this.c.hold("book", ctx.bookCol);
    if (chance(.5)) this.say(line("reading", ctx));
    for (let i = 0; i < 3; i++) { if (!(await this.pause(4000 + Math.random() * 3000))) return; if (chance(.3)) this.c.play("nod"); }
  }
  async perch() {
    const name = pick(["sill", "shelf", "chair", "rug", "chairBack"].filter(n => this.h.spots()[n]));
    if (!(await this.go(name))) return;
    if (chance(.35)) this.say(line("idle", this.h.ctx()));
    if (!(await this.pause(2500 + Math.random() * 3000))) return;
    await this.c.play(pick(["headTilt", "nod", "stretch", "yawn", "giggle"]));
    await this.pause(2000 + Math.random() * 2500);
  }
  async flyAbout() {
    const air = Object.keys(this.h.spots()).filter(k => this.h.spots()[k].kind === "fly" && !this.h.spots()[k].deco);
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) { if (!(await this.go(pick(air)))) return; if (!(await this.pause(1200 + Math.random() * 1500))) return; }
    if (chance(.4)) await this.c.play(pick(["twirl", "flap"]));
    await this.pause(1500);
  }
  async visit(name) {
    const s = this.h.spots()[name]; if (!s) return;
    if (!(await this.go(name))) return;
    await this.c.play("inspect");
    if (s.react === "ouch") { this.c.express("surprised", 1200); await this.c.play("surprise"); this.say(line("ouch")); }
    else if (chance(.5)) this.say(s.say || line("idle", this.h.ctx()));
    await this.pause(2500 + Math.random() * 2000);
  }
  async showOff() { await this.go(pick(["rug", "chair"])); await this.c.play(pick(["dance", "twirl", "wave", "stretch"])); await this.pause(2000); }
  async napAt(name, ms) {
    if (!(await this.go(name, "nap"))) return;
    const end = Date.now() + ms;
    while (Date.now() < end) {
      this.c.emit("z", 1, { x: 470, y: 150, up: true, speed: 50, grav: -10, life: 2.6 });
      if (!(await this.pause(1800))) { this.c.setPose("sit"); await this.c.play("wakeUp"); return; }
    }
    this.c.setPose("sit"); await this.c.play("stretch");
  }
  /** Fly to centre stage for a reaction (waking up first if needed). */
  async stage(name = "stage") {
    if (this.c.pose === "nap") { this.c.setPose("sit"); await this.c.play("wakeUp"); }
    this.c.hold(null);
    await this.go(name);
  }
}

/* ---------- app-wide event bus ---------- */
const listeners = new Set();
export const onBatEvent = fn => (listeners.add(fn), () => listeners.delete(fn));
export function batEvent(type, detail = {}) { listeners.forEach(fn => { try { fn(type, detail); } catch (e) { console.warn(e); } }); }

/** What each event makes the bat do: [clip, line kind, extra]. Used by the room bat and the pop-up bat. */
export function reactionFor(type, d = {}) {
  switch (type) {
    case "bookAdded": return { clip: "bounce", line: "bookAdded" };
    case "bookStarted": return { clip: "flap", line: "bookStarted", expr: "excited" };
    case "bookFinished":
      if (d.book && +d.book.spice >= 5) return { clip: "flustered", line: "bookSpicy", then: "celebrate" };
      if (d.book && +d.book.rating >= 5) return { clip: "love", line: "bookLoved", then: "celebrate" };
      return { clip: "celebrate", line: "bookFinished", then: "dance" };
    case "bookDnf": return { clip: "comfort", line: "bookDnf" };
    case "goalReached": return { clip: "dance", line: "goalReached", then: "celebrate" };
    case "levelUp": return { clip: "proud", line: "levelUp", then: "celebrate" };
    case "questClaimed": return { clip: "hop", line: "questClaimed", expr: "joy" };
    case "wear": return { clip: "hop", line: "wearNew", then: "proud" };
    case "room": return { clip: "inspect", line: "roomNew", then: "bounce", visit: d.spot };
    case "readToday": return { clip: "nod", line: "readToday", expr: "proud" };
    case "renamed": return { clip: "giggle", line: "renamed" };
    case "tap": return { clip: pick(["giggle", "wave", "twirl", "bounce", "surprise", "hop"]), line: "tap" };
    default: return null;
  }
}

/* ---------- the little pop-up bat (when something happens away from Home) ---------- */
let pop = null, popTimer = 0;
export function popBat(look, text, clip, then) {
  if (!pop) {
    pop = document.createElement("div"); pop.className = "batpop"; pop.setAttribute("role", "status");
    pop.innerHTML = `<svg viewBox="-400 -300 800 560" aria-hidden="true"></svg><p></p>`;
    document.querySelector(".app").appendChild(pop);
    pop.addEventListener("click", () => { pop.classList.remove("on"); });
  }
  const svg = pop.querySelector("svg"); svg.innerHTML = "";
  const c = new Character({ look, portrait: true }); svg.appendChild(c.el);
  pop.querySelector("p").textContent = text;
  pop.classList.add("on");
  (async () => { await wait(250); if (clip) await c.play(clip); if (then) await c.play(then); })();
  clearTimeout(popTimer); popTimer = setTimeout(() => { pop.classList.remove("on"); setTimeout(() => c.destroy(), 500); }, 4200);
}
export { NS };
