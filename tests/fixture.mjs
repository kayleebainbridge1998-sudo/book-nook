// Synthetic library: deterministic, no real data.
import { randomUUID } from "node:crypto";
let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = a => a[Math.floor(rnd() * a.length)];
const pad = n => String(n).padStart(2, "0");
const day = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const GEN = ["Romance", "Romantasy", "Fantasy", "Thriller / Mystery", "Contemporary", "Horror", "Sci-fi", "Historical", "Young adult", "Non-fiction", "Cosy crime"];
const TROPES = ["enemies to lovers", "slow burn", "found family", "fae", "dragons", "only one bed", "grumpy x sunshine", "heist", "time travel", "my custom trope"];
const MOODS = ["dark", "emotional", "funny", "hopeful", "tense", "romantic"];
const FORMATS = ["Paperback", "Hardcover", "Ebook", "Audiobook", "Mix"];
const SHELVES = ["Book club", "Signed copies", "Comfort reads", "Re-reads", "Christmas"];
export function makeFixture({ n = 1200, events = 10000, today = new Date() } = {}) {
  const books = [];
  const startY = today.getFullYear() - 7;
  for (let i = 0; i < n; i++) {
    const r = rnd();
    const status = r < .62 ? "done" : r < .72 ? "tbr" : r < .76 ? "reading" : r < .82 ? "dnf" : r < .9 ? "library" : "wishlist";
    const base = new Date(startY, 0, 1); base.setDate(base.getDate() + Math.floor(rnd() * 365 * 7.9));
    if (base > today) base.setTime(today.getTime() - 86400000 * Math.floor(rnd() * 60 + 1));
    const len = Math.floor(rnd() * 20);
    const end = new Date(base); end.setDate(end.getDate() + len); if (end > today) end.setTime(today.getTime());
    const minimal = i % 17 === 0;
    let title = `Synthetic Book ${i}`;
    if (i % 50 === 1) title = "The Duplicate Title"; // exact duplicates
    if (i % 50 === 2) title = "The Duplicate Title (Book 2)";  // near duplicate
    if (i % 97 === 0) title = "A <b>bold</b> \"quoted\" & 'apos' title <img src=x onerror=window.__xss=1>"; // markup in data
    const b = {
      id: randomUUID(), title, author: minimal ? "" : `Author ${i % 140}`, status,
      own: status === "wishlist" ? "none" : pick(["physical", "physical", "digital", "arc"]), format: pick(FORMATS),
      genre: minimal ? "" : pick(GEN), pages: minimal ? "" : 80 + Math.floor(rnd() * 800), isbn: "",
      moods: minimal ? [] : [pick(MOODS)], pace: minimal ? "" : pick(["Slow", "Medium", "Fast", ""]),
      tropes: minimal ? [] : [...new Set([pick(TROPES), pick(TROPES)])], shelves: rnd() < .3 ? [pick(SHELVES)] : [],
      cats: {}, quotes: [], favourite: rnd() < .08,
      addedAt: new Date(base.getTime() - 86400000 * 30).toISOString(),
    };
    if (["done", "reading", "dnf"].includes(status)) b.start = day(base);
    if (status === "done") { b.end = day(end); if (rnd() < .05) { delete b.start; delete b.end; b.datesUnknown = true; } }
    if (status === "done" && !minimal) {
      b.rating = Math.round(rnd() * 20) / 4 || null; b.spice = rnd() < .5 ? Math.floor(rnd() * 6) : null;
      if (rnd() < .4) b.review = `Review ${i}: loved it. ${"Long text ".repeat(Math.floor(rnd() * 40))}`;
      if (rnd() < .2) b.quotes = [`Quote ${i} a`, `Quote ${i} b`];
      if (rnd() < .3) b.cats = { Plot: 4, Writing: 3.5, Characters: 4.25, Spice: 2, Romance: 5 };
      if (rnd() < .2) b.time = { mode: "approx", v: 1 + Math.floor(rnd() * 12), u: "hr" };
    }
    if (b.own === "arc") b.arc = { source: "NetGalley", due: day(end), posted: rnd() < .6, postedOn: day(end) };
    books.push(b);
  }
  // time-zone and boundary cases
  const y = today.getFullYear();
  const edge = (title, start, end) => books.push({ id: randomUUID(), title, author: "Edge", status: "done", own: "physical", format: "Paperback", genre: "Fantasy", pages: 300, moods: [], tropes: [], shelves: [], cats: {}, quotes: [], start, end, rating: 4, addedAt: new Date(`${start}T12:00:00Z`).toISOString() });
  edge("NYE finish", `${y - 1}-12-28`, `${y - 1}-12-31`);
  edge("New Year finish", `${y - 1}-12-31`, `${y}-01-01`);
  edge("Leap day", "2024-02-28", "2024-02-29");
  edge("DST spring forward", "2025-03-29", "2025-03-30");
  edge("Same-day read", `${y}-02-10`, `${y}-02-10`);
  // 10,000 synthetic check-in events → the app's model only stores unique days in profile.readDays
  const ev = [];
  for (let i = 0; i < events; i++) { const d = new Date(startY, 0, 1); d.setDate(d.getDate() + Math.floor(Math.pow(rnd(), .7) * 365 * 7.9)); if (d <= today) ev.push(day(d)); }
  // a recent burst of daily reading (for streaks): last 12 days
  for (let k = 0; k < 12; k++) { const d = new Date(today); d.setDate(d.getDate() - k); ev.push(day(d)); }
  const readDays = [...new Set(ev)].sort();
  const profile = { name: "Test Reader", toured: true, yearlyGoal: 52, monthlyGoal: 5, customShelves: SHELVES, readDays, celebrated: {}, pet: { name: "Testbat" }, updatedAt: new Date(today.getTime() - 3600e3).toISOString() };
  return { books, profile, rawEvents: ev.length };
}
