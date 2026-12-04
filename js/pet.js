// The reading bat: wisdom (levels), moonbeams (currency), shop items and its little library scene.
// Everything is worked out from her books, so it syncs between devices and can't be double-counted.
import { allBooks } from "./store.js";
import { prof } from "./state.js";
import { isoDay, esc } from "./util.js";

/* ---------- levels ---------- */
export const LEVELS = ["Hatchling", "Page Turner", "Story Sprout", "Bookworm Bat", "Chapter Chaser", "Night Reader", "Lore Keeper", "Scholar", "Professor", "Grand Librarian"];
const need = l => 40 * l * (l + 1) / 2;            // wisdom needed to reach level l+1: 40, 120, 240, 400…
export function levelFor(w) { let l = 0; while (l < LEVELS.length - 1 && w >= need(l + 1)) l++; return { level: l + 1, title: LEVELS[l], from: need(l), to: l < LEVELS.length - 1 ? need(l + 1) : null }; }

/* ---------- what reading earns ---------- */
export const bookWisdom = b => 20 + Math.min(40, Math.floor((+b.pages || 0) / 10));
export const bookBeams = b => 10 + Math.min(20, Math.floor((+b.pages || 0) / 25));
export const GOAL_REWARD = key => key.startsWith("year-") ? 150 : key.startsWith("month-") ? 40 : key.startsWith("arc-") ? 40 : 30;

export function activityDays() {
  const days = new Set(prof().readDays || []);
  allBooks().forEach(b => { if (b.start) days.add(b.start.slice(0, 10)); if (b.end && b.status === "done") days.add(b.end.slice(0, 10)); });
  return days;
}
export function petStats() {
  const p = prof(), pet = p.pet || {}, books = allBooks();
  let wisdom = 0, earned = 0;
  books.forEach(b => {
    if (b.status === "done") { wisdom += bookWisdom(b); earned += bookBeams(b); }
    if (b.status === "reading" || b.status === "dnf") wisdom += 5;
    if (b.review) { wisdom += 5; earned += 5; }
    if (b.quotes?.length) wisdom += 2;
    if (b.own === "arc" && b.arc?.posted) { wisdom += 10; earned += 10; }
  });
  const days = (p.readDays || []).length; wisdom += days * 3; earned += days * 2;
  Object.values(pet.claimed || {}).forEach(v => earned += +v || 0);
  Object.keys(p.celebrated || {}).forEach(k => earned += GOAL_REWARD(k));
  const spent = Object.values(pet.owned || {}).reduce((a, v) => a + (+v || 0), 0);
  return { wisdom, beams: Math.max(0, earned - spent), earned, ...levelFor(wisdom) };
}

/** Mood is always positive: the bat just gets sleepier, never sad. */
export function mood() {
  const days = [...activityDays()].sort(), last = days[days.length - 1];
  const gap = last ? Math.round((new Date(isoDay()) - new Date(last)) / 864e5) : 99;
  if (gap <= 1) return { key: "joy", text: "Over the moon", hearts: 3 };
  if (gap <= 3) return { key: "happy", text: "Happy and cosy", hearts: 3 };
  if (gap <= 7) return { key: "dream", text: "Daydreaming about stories", hearts: 2 };
  return { key: "nap", text: "Snoozing happily, ready whenever you are", hearts: 2 };
}

/* ---------- shop ---------- */
export const SLOTS = [["fur", "Colours"], ["hat", "Hats"], ["glasses", "Glasses"], ["sweater", "Sweaters"], ["scarf", "Scarves"], ["chair", "Chairs"], ["blanket", "Blankets"], ["rug", "Rugs"], ["lamp", "Lights"], ["plant", "Plants"], ["books", "Books"], ["wallpaper", "Wallpaper"], ["theme", "Libraries"]];
export const FUR = {
  plum: ["#4a5163"], cocoa: ["#7d604f"], midnight: ["#2f2a3a"], silver: ["#9a9db0"], ginger: ["#cf7d43"], lavender: ["#a99bd8"],
  mint: ["#70b597"], rose: ["#dd7d99"], golden: ["#d5aa3f"], galaxy: ["#35347c"],
};
/** Milestones unlock some things for free, like gifts. */
export function milestones() {
  const books = allBooks(), done = books.filter(b => b.status === "done");
  return { finished: done.length, reviews: books.filter(b => b.review).length, spicy5: done.some(b => +b.spice >= 5), fiveStar: done.some(b => +b.rating >= 5) };
}
export const ITEMS = [
  { id: "plum", slot: "fur", name: "Classic charcoal", icon: "⚫", price: 0, starter: true },
  { id: "cocoa", slot: "fur", name: "Cocoa", icon: "🟤", price: 0, gift: m => m.finished >= 1, note: "Gift: finish your first book" },
  { id: "silver", slot: "fur", name: "Moon silver", icon: "⚪", price: 60 },
  { id: "lavender", slot: "fur", name: "Lavender", icon: "💜", price: 80 },
  { id: "mint", slot: "fur", name: "Mint", icon: "🟢", price: 80 },
  { id: "rose", slot: "fur", name: "Rose", icon: "🌸", price: 0, gift: m => m.reviews >= 5, note: "Gift: write 5 reviews" },
  { id: "ginger", slot: "fur", name: "Ginger", icon: "🟠", price: 0, gift: m => m.finished >= 10, note: "Gift: finish 10 books" },
  { id: "midnight", slot: "fur", name: "Midnight", icon: "⚫", price: 0, gift: m => m.spicy5, note: "Gift: read a 5-chilli book 🌶️" },
  { id: "golden", slot: "fur", name: "Golden", icon: "🌟", price: 0, level: 8, note: "Gift: reach level 8" },
  { id: "galaxy", slot: "fur", name: "Galaxy", icon: "🌌", price: 0, gift: m => m.finished >= 50, note: "Gift: finish 50 books" },
  { id: "beanie", slot: "hat", name: "Cosy beanie", icon: "🧶", price: 30 },
  { id: "beret", slot: "hat", name: "Artist beret", icon: "🎨", price: 45 },
  { id: "witch", slot: "hat", name: "Witch hat", icon: "🧙", price: 60 },
  { id: "santa", slot: "hat", name: "Santa hat", icon: "🎅", price: 40 },
  { id: "crown", slot: "hat", name: "Tiny crown", icon: "👑", price: 120 },
  { id: "grad", slot: "hat", name: "Graduation cap", icon: "🎓", price: 0, level: 5, note: "Free at level 5" },
  { id: "round", slot: "glasses", name: "Reading glasses", icon: "👓", price: 25 },
  { id: "heartg", slot: "glasses", name: "Heart glasses", icon: "💕", price: 40 },
  { id: "starg", slot: "glasses", name: "Star glasses", icon: "⭐", price: 50 },
  { id: "lav", slot: "sweater", name: "Lavender sweater", icon: "💜", price: 35 },
  { id: "stripe", slot: "sweater", name: "Striped jumper", icon: "🦓", price: 45 },
  { id: "cable", slot: "sweater", name: "Cream cable knit", icon: "🤍", price: 50 },
  { id: "xmas", slot: "sweater", name: "Christmas jumper", icon: "🎄", price: 60 },
  { id: "red", slot: "scarf", name: "Cherry scarf", icon: "🧣", price: 20 },
  { id: "mint", slot: "scarf", name: "Mint scarf", icon: "🌱", price: 20 },
  { id: "armchair", slot: "chair", name: "Purple armchair", icon: "🛋️", price: 0, starter: true },
  { id: "beanbag", slot: "chair", name: "Squishy beanbag", icon: "🫘", price: 50 },
  { id: "rocking", slot: "chair", name: "Rocking chair", icon: "🪑", price: 70 },
  { id: "wingback", slot: "chair", name: "Velvet wingback", icon: "👑", price: 90 },
  { id: "knit", slot: "blanket", name: "Knitted throw", icon: "🧶", price: 30 },
  { id: "quilt", slot: "blanket", name: "Patchwork quilt", icon: "🟪", price: 45 },
  { id: "roundrug", slot: "rug", name: "Round rug", icon: "⭕", price: 0, starter: true },
  { id: "moonrug", slot: "rug", name: "Moon & stars rug", icon: "🌙", price: 55 },
  { id: "persian", slot: "rug", name: "Patterned rug", icon: "🟥", price: 60 },
  { id: "floorlamp", slot: "lamp", name: "Reading lamp", icon: "💡", price: 35 },
  { id: "candles", slot: "lamp", name: "Candles", icon: "🕯️", price: 25 },
  { id: "fairy", slot: "lamp", name: "Fairy lights", icon: "✨", price: 45 },
  { id: "monstera", slot: "plant", name: "Monstera", icon: "🪴", price: 30 },
  { id: "cactus", slot: "plant", name: "Little cactus", icon: "🌵", price: 20 },
  { id: "ivy", slot: "plant", name: "Hanging ivy", icon: "🌿", price: 35 },
  { id: "stacks", slot: "books", name: "Book stacks", icon: "📚", price: 40 },
  { id: "rare", slot: "books", name: "Rare gold editions", icon: "📜", price: 90 },
  { id: "plainwall", slot: "wallpaper", name: "Plain paint", icon: "🖌️", price: 0, starter: true },
  { id: "stripes", slot: "wallpaper", name: "Candy stripes", icon: "〰️", price: 40 },
  { id: "starry", slot: "wallpaper", name: "Starry wallpaper", icon: "✨", price: 55 },
  { id: "leaves", slot: "wallpaper", name: "Leafy wallpaper", icon: "🍃", price: 50 },
  { id: "damask", slot: "wallpaper", name: "Fancy damask", icon: "⚜️", price: 70 },
  { id: "cosy", slot: "theme", name: "Cosy nook", icon: "🏠", price: 0, starter: true },
  { id: "cottage", slot: "theme", name: "Sunset cottage", icon: "🏡", price: 120 },
  { id: "forest", slot: "theme", name: "Enchanted forest", icon: "🌲", price: 150 },
  { id: "tower", slot: "theme", name: "Moonlit tower", icon: "🏰", price: 150 },
  { id: "gothic", slot: "theme", name: "Gothic library", icon: "🕯️", price: 200 },
];
export const DEFAULT_LOOK = { fur: "plum", chair: "armchair", rug: "roundrug", wallpaper: "plainwall", theme: "cosy" };
export const owns = (pet, it) => it.starter || !!(pet.owned && it.id in pet.owned) || !!(it.level && petStats().level >= it.level) || !!(it.gift && it.gift(milestones()));
export const look = pet => ({ ...DEFAULT_LOOK, ...(pet.look || {}) });

/* ---------- the library scene (kawaii style: soft shapes, one dark outline) ---------- */
const INK = "#2a2140";
const THEMES = {
  cosy: { wall: "#efe6fb", pat: "#e2d4f5", floor: "#c58f62", plank: "#b07b50", wood: "#9a6a46", woodL: "#b98559", sky: ["#3b2c6e", "#6a58b0"], curtain: "#e8a6b0", curtainD: "#d48597", view: "moon" },
  cottage: { wall: "#fbefdc", pat: "#f1dcbc", floor: "#d6a774", plank: "#c39262", wood: "#a5784f", woodL: "#c39262", sky: ["#f2a65a", "#fbe0a8"], curtain: "#9fc9a9", curtainD: "#86b592", view: "sunset" },
  forest: { wall: "#dcefd5", pat: "#c6e2bc", floor: "#a37a52", plank: "#8f6a46", wood: "#6d8f5e", woodL: "#86a875", sky: ["#21402f", "#4b7d5d"], curtain: "#f2c6a0", curtainD: "#e0ab80", view: "trees" },
  tower: { wall: "#4a5590", pat: "#414b82", floor: "#7a7393", plank: "#6b6584", wood: "#3a4170", woodL: "#4d5588", sky: ["#141c45", "#33449a"], curtain: "#c9a24a", curtainD: "#ad8a37", view: "bigmoon" },
  gothic: { wall: "#4b3550", pat: "#5a4160", floor: "#3c2d40", plank: "#33263a", wood: "#2c1f30", woodL: "#3f2d44", sky: ["#22122e", "#7a2c4c"], curtain: "#8a2f4c", curtainD: "#70243d", view: "arch" },
};
const no = `stroke="none"`;

function wallpaper(id, t) {
  if (id === "stripes") return `<pattern id="wp" width="22" height="10" patternUnits="userSpaceOnUse"><rect width="11" height="10" fill="${t.pat}"/></pattern>`;
  if (id === "starry") return `<pattern id="wp" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M10 4l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="${t.pat}"/><circle cx="30" cy="28" r="2.5" fill="${t.pat}"/></pattern>`;
  if (id === "leaves") return `<pattern id="wp" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M6 14q4-10 14-10q-2 10-14 10z" fill="${t.pat}"/><path d="M18 30q4-10 14-10q-2 10-14 10z" fill="${t.pat}"/></pattern>`;
  if (id === "damask") return `<pattern id="wp" width="36" height="44" patternUnits="userSpaceOnUse"><path d="M18 4c7 7 7 14 0 18-7-4-7-11 0-18zM18 25c5 4 5 10 0 15-5-5-5-11 0-15z" fill="${t.pat}"/><circle cx="0" cy="22" r="3.5" fill="${t.pat}"/><circle cx="36" cy="22" r="3.5" fill="${t.pat}"/></pattern>`;
  if (id === "hearts") return `<pattern id="wp" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M15 22l-6-6a3.5 3.5 0 0 1 6-4a3.5 3.5 0 0 1 6 4z" fill="${t.pat}"/></pattern>`;
  return "";
}
const star = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${no}/>`;
function windowSVG(t) {
  const v = t.view, arch = v === "arch";
  const shape = arch ? "M256 120V58a39 39 0 0 1 78 0v62z" : "M256 32a10 10 0 0 1 10-10h58a10 10 0 0 1 10 10v88h-78z";
  const scene = v === "sunset" ? `<circle cx="295" cy="100" r="18" fill="#fff2c4" ${no}/><path d="M256 106q20-12 40-3t38-5v22h-78z" fill="#c39262" ${no}/>`
    : v === "trees" ? `<circle cx="314" cy="44" r="9" fill="#f6f1dc" ${no}/>${[262, 280, 298, 316].map((x, i) => `<path d="M${x} 122l10-${34 + (i % 2) * 12}l10 ${34 + (i % 2) * 12}z" fill="#183324" ${no}/>`).join("")}`
    : v === "bigmoon" ? `<circle cx="295" cy="66" r="24" fill="#f6f1dc" ${no}/><circle cx="286" cy="59" r="4.5" fill="#e6dfc4" ${no}/><circle cx="303" cy="74" r="3.5" fill="#e6dfc4" ${no}/>${star(268, 36)}${star(322, 42)}${star(272, 104)}${star(320, 100)}`
    : v === "arch" ? `<circle cx="295" cy="82" r="13" fill="#f2b48a" opacity=".9" ${no}/>${star(272, 46)}${star(318, 52)}${star(300, 36)}`
    : `<circle cx="312" cy="50" r="13" fill="#fdf6d8" ${no}/><circle cx="318" cy="46" r="11.5" fill="${t.sky[0]}" ${no}/>${star(270, 44)}${star(284, 70, 1.3)}${star(322, 88)}${star(276, 100, 1.3)}${star(300, 34, 1.3)}`;
  const curtains = `<path d="M246 16q-6 54 6 108q10 4 16-2q-14-50-2-104z" fill="${t.curtain}"/><path d="M344 16q6 54-6 108q-10 4-16-2q14-50 2-104z" fill="${t.curtain}"/><path d="M253 30q-3 40 6 86M337 30q3 40-6 86" stroke="${t.curtainD}" stroke-width="2" fill="none"/><rect x="240" y="10" width="110" height="8" rx="4" fill="${t.wood}"/>`;
  return `<clipPath id="win"><path d="${shape}"/></clipPath>
   <g clip-path="url(#win)"><rect x="250" y="14" width="90" height="110" fill="url(#sky)" ${no}/>${scene}</g>
   <path d="${shape}" fill="none" stroke-width="6" stroke="${t.wood}"/><path d="${shape}" fill="none"/>
   <path d="M295 ${arch ? 19 : 22}v98M256 72h78" stroke="${t.wood}" stroke-width="3.5"/>
   <rect x="248" y="118" width="94" height="9" rx="4.5" fill="${t.woodL}"/>${curtains}`;
}
function shelfSVG(t, cols, L) {
  let out = `<rect x="14" y="34" width="116" height="160" rx="10" fill="${t.wood}"/><rect x="22" y="42" width="100" height="146" rx="5" fill="#00000026" ${no}/>`;
  const rows = [82, 128, 174]; let k = 0;
  rows.forEach(y => {
    let x = 26;
    for (let i = 0; i < 10 && k < cols.length; i++, k++) {
      const h = 30 + (k * 7) % 10, w = 8 + (k * 3) % 3, tilt = k % 9 === 4;
      out += `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="2" fill="${cols[k]}" stroke-width="1.6" ${tilt ? `transform="rotate(-8 ${x + w} ${y})"` : ""}/><rect x="${x + 2}" y="${y - h + 6}" width="${w - 4}" height="2.5" rx="1" fill="#ffffff8c" ${no} ${tilt ? `transform="rotate(-8 ${x + w} ${y})"` : ""}/>`;
      x += w + (tilt ? 6 : 2); if (x > 112) break;
    }
    out += `<rect x="18" y="${y}" width="108" height="7" rx="3" fill="${t.woodL}"/>`;
  });
  if (!cols.length) out += `<text x="72" y="118" text-anchor="middle" font-family="Caveat,cursive" font-size="15" fill="#ffffffb0" ${no}>Your books</text><text x="72" y="134" text-anchor="middle" font-family="Caveat,cursive" font-size="15" fill="#ffffffb0" ${no}>go here!</text>`;
  if (L.books === "rare") out += [0, 1, 2, 3, 4].map(i => `<rect x="${28 + i * 11}" y="${6 + (i % 2) * 3}" width="10" height="${28 - (i % 2) * 3}" rx="2" fill="#e0b84a" stroke-width="1.6"/><rect x="${30 + i * 11}" y="${14 + (i % 2) * 3}" width="6" height="2" fill="#a5781a" ${no}/>`).join("");
  return out;
}
function rugSVG(id) {
  if (id === "moonrug") return `<ellipse cx="190" cy="228" rx="96" ry="20" fill="#3b2c6e"/><ellipse cx="190" cy="228" rx="84" ry="14" fill="none" stroke="#f2c6a0" stroke-width="1.5" stroke-dasharray="4 5"/><path d="M182 224a8 8 0 1 0 10-7a6 6 0 1 1-10 7z" fill="#fdf6d8" stroke-width="1.5"/>${[[148, 230], [232, 224], [212, 236], [164, 220]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fdf6d8" ${no}/>`).join("")}`;
  if (id === "persian") return `<rect x="100" y="210" width="180" height="34" rx="8" fill="#b23a4c"/><rect x="110" y="215" width="160" height="24" rx="5" fill="none" stroke="#f2c6a0" stroke-width="2"/><path d="M190 216l17 11-17 11-17-11z" fill="#2f6f8f" stroke-width="1.8"/>`;
  if (id === "heartrug") return `<path d="M190 248c-40-10-80-22-80-32 0-12 30-14 46-6 12 6 20 6 34 0 16-8 46-6 46 6 0 10-40 22-46 32z" fill="#f3c1cc"/>`;
  return `<ellipse cx="190" cy="228" rx="94" ry="20" fill="#b9acea"/><ellipse cx="190" cy="228" rx="70" ry="13" fill="#d3c9f3" ${no}/><ellipse cx="190" cy="228" rx="44" ry="7" fill="#b9acea" ${no}/>`;
}
function chairSVG(id) {
  if (id === "beanbag") return `<path d="M128 220c-8-40 18-66 62-66s70 26 64 64c-2 10-124 14-126 2z" fill="#f08aa8"/><path d="M150 202c14 10 70 10 86-2" stroke="#d96d8d" stroke-width="3" fill="none"/><ellipse cx="162" cy="176" rx="10" ry="5" fill="#ffffff66" ${no}/>`;
  if (id === "rocking") return `<path d="M140 222q50 16 104 0" stroke="${INK}" stroke-width="9" fill="none"/><path d="M140 222q50 16 104 0" stroke="#a5784f" stroke-width="5" fill="none"/><rect x="152" y="92" width="76" height="92" rx="14" fill="#c39262"/>${[166, 182, 198, 214].map(x => `<rect x="${x - 3}" y="104" width="6" height="70" rx="3" fill="#a5784f" stroke-width="1.6"/>`).join("")}<rect x="142" y="170" width="96" height="18" rx="7" fill="#b07b50"/><path d="M154 188l-4 30M226 188l4 30" stroke="#8a5f3c" stroke-width="5"/>`;
  if (id === "wingback") return `<path d="M148 192V112q0-30 42-30t42 30v80z" fill="#3f7a66"/><path d="M144 122q-14 12-8 44l16 6V118zM236 122q14 12 8 44l-16 6V118z" fill="#336654"/>${[[170, 108], [190, 104], [210, 108], [180, 130], [200, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#2a5244" ${no}/>`).join("")}<rect x="138" y="168" width="104" height="32" rx="12" fill="#4b8d77"/><path d="M152 200v16M228 200v16" stroke="${INK}" stroke-width="5"/>`;
  return `<rect x="146" y="88" width="88" height="104" rx="26" fill="#eba873"/><rect x="156" y="98" width="68" height="74" rx="18" fill="#f3bd8e" stroke-width="2"/><rect x="132" y="144" width="26" height="62" rx="12" fill="#e09a63"/><rect x="222" y="144" width="26" height="62" rx="12" fill="#e09a63"/><rect x="148" y="170" width="84" height="32" rx="12" fill="#f6c99f"/><path d="M156 202v16M224 202v16" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
}
function blanketSVG(id) {
  if (id === "quilt") return `<g transform="rotate(-10 236 176)"><rect x="220" y="150" width="30" height="46" rx="5" fill="#fff"/>${[0, 1, 2].map(r => [0, 1].map(c => `<rect x="${221 + c * 14}" y="${151 + r * 15}" width="14" height="15" fill="${["#f2c6a0", "#9fc9a9", "#f3c1cc", "#c9bdf0", "#f2d98b", "#8cc3d9"][(r * 2 + c) % 6]}" ${no}/>`).join("")).join("")}<rect x="220" y="150" width="30" height="46" rx="5" fill="none"/></g>`;
  if (id === "knit") return `<path d="M216 150q18-8 32 4l-4 54q-14 8-30-2z" fill="#f6d1b0"/>${[0, 1, 2, 3].map(i => `<path d="M221 ${163 + i * 11}q10-5 22 0" stroke="#e0a97a" stroke-width="2.5" fill="none"/>`).join("")}`;
  return "";
}
function lampSVG(id) {
  if (id === "floorlamp") return `<circle cx="284" cy="118" r="42" fill="#fff3c4" opacity=".35" ${no}/><path d="M284 126v88" stroke-width="7"/><path d="M284 126v88" stroke="#7a5a44" stroke-width="3"/><ellipse cx="284" cy="216" rx="15" ry="5" fill="#7a5a44"/><path d="M266 128l8-30h20l8 30z" fill="#f6c99f"/>`;
  if (id === "candles") return `<rect x="260" y="196" width="46" height="7" rx="3" fill="#a5784f"/><path d="M266 203v16M300 203v16" stroke-width="4"/>${[[271, 16], [283, 24], [295, 13]].map(([x, h]) => `<rect x="${x - 4}" y="${196 - h}" width="8" height="${h}" rx="2" fill="#fbf3e4"/><path d="M${x} ${183 - h}q4 6 0 10q-4-4 0-10z" fill="#f6a24a" stroke-width="1.4" class="flame"/>`).join("")}`;
  if (id === "fairy") return `<path d="M0 12q45 18 90 4t90 6 90-4 90 8" fill="none" stroke="#6b5a4a" stroke-width="1.2"/>${Array.from({ length: 16 }, (_, i) => { const x = 10 + i * 22, y = 16 + Math.sin(i * 1.3) * 6; return `<circle cx="${x}" cy="${y}" r="3.6" fill="${["#ffd88a", "#f3a6c0", "#c9bdf0", "#9fd9b9"][i % 4]}" stroke-width="1.4" class="twinkle" style="animation-delay:${(i % 5) * .3}s"/>`; }).join("")}`;
  return "";
}
function plantSVG(id) {
  if (id === "monstera") return `${[[-34, 4], [-8, -6], [20, 2], [-52, 22], [42, 22]].map(([a, d]) => `<g transform="translate(332 210) rotate(${a})"><path d="M0 0v-${34 + d}" stroke="#3d6b4f" stroke-width="2.5"/><path d="M0 -${30 + d}c-14-2-16-24 0-28c16 4 14 26 0 28z" fill="#5fa877"/><path d="M0 -${32 + d}v-22" stroke="#3d6b4f" stroke-width="1.5"/></g>`).join("")}<path d="M316 208h32l-5 34h-22z" fill="#e0805a"/><rect x="313" y="204" width="38" height="8" rx="4" fill="#ea9470"/>`;
  if (id === "cactus") return `<rect x="324" y="178" width="14" height="44" rx="7" fill="#6cb488"/><path d="M324 202h-6q-3 0-3-3v-10" fill="none" stroke-width="8"/><path d="M324 202h-6q-3 0-3-3v-10" fill="none" stroke="#6cb488" stroke-width="4"/><circle cx="331" cy="176" r="4" fill="#f3a6c0"/><path d="M318 220h26l-4 22h-18z" fill="#e0805a"/>`;
  if (id === "ivy") return `<g transform="translate(-96 0)"><path d="M238 0v8" stroke-width="2"/><path d="M226 8h26l-4 14h-18z" fill="#e0805a"/>${[0, 1, 2].map(s => `<path d="M${232 + s * 7} 20q${-6 + s * 6} 32 ${-2 + s * 4} 64" fill="none" stroke="#3d6b4f" stroke-width="1.6"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${232 + s * 7 + (i % 2 ? 1 : -1)} ${28 + i * 12}q${i % 2 ? 9 : -9} -2 ${i % 2 ? 4 : -4} 7z" fill="#6cb488" stroke-width="1.4"/>`).join("")}`).join("")}</g>`;
  return "";
}
function stacksSVG(on) {
  if (!on) return "";
  return [[126, 242, ["#f3a6c0", "#8cc3d9", "#f2d98b", "#9fc9a9"]], [96, 246, ["#c9bdf0", "#f2c6a0", "#7d6bc4"]]].map(([x, y, cs]) => cs.map((c, i) => `<rect x="${x - 2 + (i % 2) * 4}" y="${y - 8 * (i + 1)}" width="28" height="8" rx="2.5" fill="${c}" stroke-width="1.8"/>`).join("")).join("");
}

/** The bat (kawaii: round head, big ears and eyes, scalloped wings). Drawn sitting at (0,0). */
/**
 * The bat: the licensed illustration (img/bat/bat-<colour>.webp, 760×513) with clothes
 * layered on top, Neopets-style. Clothes are drawn in the picture's own pixel space.
 */
const BAT_W = 760, BAT_H = 513;
const OUT = `stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
const EYES = [[310, 240], [440, 215]];
export function batSVG(L, { sleepy, scale = 0.25 } = {}) {
  const furId = FUR[L.fur] ? L.fur : "plum", lid = FUR[furId][0];
  const head = (inner) => `<g transform="rotate(-10 375 150)">${inner}</g>`;
  const hat = {
    beanie: head(`<path d="M298 160Q300 70 375 68Q450 70 452 160z" fill="#f08aa8" ${OUT}/><path d="M330 96q45-20 90 0" stroke="#d96d8d" stroke-width="7" fill="none"/><rect x="290" y="146" width="170" height="30" rx="15" fill="#d96d8d" ${OUT}/><circle cx="375" cy="62" r="18" fill="#fdf0e2" ${OUT}/>`),
    beret: head(`<ellipse cx="388" cy="132" rx="92" ry="30" fill="#e0565b" ${OUT} transform="rotate(-10 388 132)"/><path d="M395 104v-18" ${OUT}/>`),
    witch: head(`<ellipse cx="375" cy="152" rx="128" ry="24" fill="#3b2c6e" ${OUT}/><path d="M318 150Q340 70 372 20Q380 6 392 18l-12 14 18 4Q405 90 432 150z" fill="#3b2c6e" ${OUT}/><path d="M326 130h100" stroke="#c9a24a" stroke-width="14"/><rect x="363" y="122" width="22" height="16" rx="3" fill="#f2c94c" ${OUT}/>`),
    santa: head(`<path d="M300 158Q306 70 380 62Q450 60 488 120L470 132Q440 100 440 158z" fill="#e0565b" ${OUT}/><rect x="292" y="146" width="164" height="30" rx="15" fill="#fff" ${OUT}/><circle cx="482" cy="132" r="18" fill="#fff" ${OUT}/>`),
    crown: head(`<path d="M318 160l-6-62 34 28 29-46 29 46 34-28-6 62z" fill="#f2c94c" ${OUT}/><circle cx="375" cy="130" r="9" fill="#f08aa8" ${OUT}/><circle cx="335" cy="140" r="6" fill="#8cc3d9" stroke="${INK}" stroke-width="4"/><circle cx="415" cy="140" r="6" fill="#8cc3d9" stroke="${INK}" stroke-width="4"/>`),
    grad: head(`<path d="M322 160v-26h106v26q-53 14-106 0z" fill="#3b2c6e" ${OUT}/><path d="M375 88l112 34-112 34-112-34z" fill="#3b2c6e" ${OUT}/><path d="M470 128v52" stroke="#f2c94c" stroke-width="6"/><circle cx="470" cy="186" r="10" fill="#f2c94c" ${OUT}/><circle cx="375" cy="122" r="7" fill="#f2c94c"/>`),
  }[L.hat] || "";
  const [[lx, ly], [rx, ry]] = EYES;
  const heart = (x, y) => `<path d="M${x} ${y + 34}l-36-34a20 20 0 0 1 36-26a20 20 0 0 1 36 26z" fill="#f08aa877" stroke="#d14d78" stroke-width="7" stroke-linejoin="round"/>`;
  const starP = (x, y) => `<path d="M${x} ${y - 46}l13 28 31 4-23 21 6 31-27-15-27 15 6-31-23-21 31-4z" fill="#f2c94c77" stroke="#c9a24a" stroke-width="6" stroke-linejoin="round"/>`;
  const glasses = {
    round: `<g fill="#ffffff33" ${OUT}><circle cx="${lx}" cy="${ly}" r="44"/><circle cx="${rx}" cy="${ry}" r="44"/></g><path d="M352 232q24-14 46-20" ${OUT} fill="none"/><path d="M266 246l-28 4M484 205l26-10" ${OUT}/>`,
    heartg: `${heart(lx, ly)}${heart(rx, ry)}<path d="M346 238q28-16 58-24" stroke="#d14d78" stroke-width="7" fill="none"/>`,
    starg: `${starP(lx, ly)}${starP(rx, ry)}<path d="M350 234q26-14 50-20" stroke="#c9a24a" stroke-width="6" fill="none"/>`,
  }[L.glasses] || "";
  const sw = {
    lav: ["#c9bdf0", ""],
    stripe: ["#fdf0e2", `<path d="M322 398q80 14 162-4M326 434q76 12 152-4" stroke="#f08aa8" stroke-width="14" fill="none"/>`],
    cable: ["#f6efe2", `<path d="M362 370q14 16 0 32t0 32 0 30M440 368q-14 16 0 32t0 32 0 30" stroke="#ddd0b8" stroke-width="9" fill="none"/>`],
    xmas: ["#3f8a6a", `<path d="M324 392q80 14 160-4" stroke="#fff" stroke-width="9" stroke-dasharray="12 12" fill="none"/><path d="M400 404l26 40h-52z" fill="#9fd9b9" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="400" cy="400" r="7" fill="#f2c94c"/><path d="M330 446q70 12 140-4" stroke="#e0565b" stroke-width="11" fill="none"/>`],
  }[L.sweater];
  const sweater = sw ? `<path d="M318 352C310 400 318 450 345 466C380 482 440 480 466 463C490 446 494 396 483 350Q400 370 318 352Z" fill="${sw[0]}" ${OUT}/>${sw[1]}` : "";
  const scarfC = { red: ["#e0565b", "#b9404a"], mint: ["#7cc7a5", "#5aa585"] }[L.scarf];
  const scarf = scarfC ? `<path d="M310 352Q400 378 490 344L494 374Q400 410 308 382Z" fill="${scarfC[0]}" ${OUT}/><path d="M440 380l22 84 34-10-20-80z" fill="${scarfC[0]}" ${OUT}/><path d="M448 452l40-12" stroke="${scarfC[1]}" stroke-width="6"/><path d="M340 372q60 16 120 0" stroke="${scarfC[1]}" stroke-width="5" fill="none"/>` : "";
  const lids = EYES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="38" fill="${lid}" ${OUT}/><path d="M${x - 24} ${y + 2}q24 20 48 0" ${OUT} fill="none"/>`).join("");
  return `<g transform="scale(${scale}) translate(${-BAT_W / 2} ${-BAT_H / 2})">
   <g class="bob">
    <image href="img/bat/bat-${furId}.webp" width="${BAT_W}" height="${BAT_H}"/>
    ${sweater}${scarf}
    <g class="${sleepy ? "" : "lids"}">${lids}</g>
    ${sleepy ? "" : glasses}${hat}
   </g></g>`;
}

/** Whole room. `L` is the look (slots → item ids). */
export function roomSVG(L, { sleepy, bookCols = [], readingCol } = {}) {
  const t = THEMES[L.theme] || THEMES.cosy, wp = wallpaper(L.wallpaper, t);
  const batY = 112;
  return `<svg viewBox="0 0 360 250" class="room" role="img" aria-label="Your bat's little library">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient>${wp}</defs>
  <rect width="360" height="200" fill="${t.wall}"/>${wp ? `<rect width="360" height="200" fill="url(#wp)"/>` : ""}
  <rect y="196" width="360" height="54" fill="${t.floor}"/>${[208, 222, 238].map(y => `<path d="M0 ${y}h360" stroke="${t.plank}" stroke-width="2"/>`).join("")}${[[40, 196, 208], [130, 208, 222], [250, 196, 208], [70, 222, 238], [300, 222, 238], [180, 238, 250]].map(([x, a, b]) => `<path d="M${x} ${a}v${b - a}" stroke="${t.plank}" stroke-width="2"/>`).join("")}
  <g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
   <rect x="-4" y="190" width="368" height="9" fill="${t.woodL}"/>
   ${lampSVG(L.lamp === "fairy" ? "fairy" : "")}
   ${windowSVG(t)}
   ${shelfSVG(t, bookCols, L)}
   ${rugSVG(L.rug)}${stacksSVG(L.books === "stacks")}
   ${chairSVG(L.chair)}${blanketSVG(L.blanket)}
   ${L.lamp && L.lamp !== "fairy" ? lampSVG(L.lamp) : ""}${plantSVG(L.plant)}
  </g>
  <g transform="translate(196 ${batY})" class="batwrap" data-act="petBat">${batSVG(L, { sleepy, scale: 0.27 })}</g>
  ${sleepy ? `<g class="zzz" font-family="Caveat,cursive" font-weight="700" fill="${INK}"><text x="228" y="82" font-size="16">z</text><text x="238" y="68" font-size="20">z</text><text x="250" y="52" font-size="24">Z</text></g>` : ""}
  </svg>`;
}
export { esc };
