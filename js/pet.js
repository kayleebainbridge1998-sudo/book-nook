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
  plum: ["#4b3f73", "#3a305c", "#7d6fa8"], cocoa: ["#6d5546", "#54413a", "#a48a76"], midnight: ["#25212e", "#17141f", "#4a4458"],
  silver: ["#8c8fa3", "#6f7286", "#c3c5d3"], ginger: ["#c46a32", "#9c5125", "#eab27e"], lavender: ["#a99bd6", "#8a78c4", "#ddd3f3"],
  mint: ["#5fa88c", "#468a70", "#a8dcc6"], rose: ["#d77a8f", "#b85d72", "#f3c1cc"], golden: ["#d4a531", "#a98022", "#f2d98b"],
  galaxy: ["#2b2a6b", "#1b1a4d", "#6a58b0"],
};
/** Milestones unlock some things for free, like gifts. */
export function milestones() {
  const books = allBooks(), done = books.filter(b => b.status === "done");
  return { finished: done.length, reviews: books.filter(b => b.review).length, spicy5: done.some(b => +b.spice >= 5), fiveStar: done.some(b => +b.rating >= 5) };
}
export const ITEMS = [
  { id: "plum", slot: "fur", name: "Classic plum", icon: "🟣", price: 0, starter: true },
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

/* ---------- the library scene ---------- */
const THEMES = {
  cosy: { wall: "#e9def7", pat: "#d8c8ef", floor: "#9a6a46", plank: "#86593a", trim: "#6e4a30", sky: ["#2e2154", "#5b4a9c"], view: "moon" },
  cottage: { wall: "#f6e6cf", pat: "#ead2b0", floor: "#b98a5e", plank: "#a5784f", trim: "#7a5332", sky: ["#f2a65a", "#f7d9a0"], view: "sunset" },
  forest: { wall: "#cfe3c8", pat: "#b6d3ad", floor: "#7a5a3a", plank: "#684b30", trim: "#4c6b3f", sky: ["#1f3b2d", "#3d6b4f"], view: "trees" },
  tower: { wall: "#36406f", pat: "#2c3560", floor: "#5b5470", plank: "#4d4763", trim: "#262b4d", sky: ["#0f1636", "#2b3a7a"], view: "bigmoon" },
  gothic: { wall: "#3b2a3f", pat: "#4a3550", floor: "#2d2230", plank: "#241a27", trim: "#1a121c", sky: ["#1a0f22", "#6b2440"], view: "arch" },
};
const BOOKCOLS = ["#e8a6b0", "#a99bd6", "#f2c6a0", "#7d9a7e", "#c9a24a", "#6a58b0", "#d9638c", "#2f6f8f"];

function wallpaper(id, t) {
  if (id === "stripes") return `<pattern id="wp" width="18" height="10" patternUnits="userSpaceOnUse"><rect width="9" height="10" fill="${t.pat}"/></pattern>`;
  if (id === "starry") return `<pattern id="wp" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M8 4l1.5 3.5L13 9l-3.5 1.5L8 14l-1.5-3.5L3 9l3.5-1.5z" fill="${t.pat}"/><circle cx="25" cy="24" r="2" fill="${t.pat}"/></pattern>`;
  if (id === "leaves") return `<pattern id="wp" width="30" height="30" patternUnits="userSpaceOnUse"><ellipse cx="8" cy="8" rx="6" ry="3" transform="rotate(-35 8 8)" fill="${t.pat}"/><ellipse cx="23" cy="23" rx="6" ry="3" transform="rotate(35 23 23)" fill="${t.pat}"/></pattern>`;
  if (id === "damask") return `<pattern id="wp" width="32" height="40" patternUnits="userSpaceOnUse"><path d="M16 4c6 6 6 12 0 16-6-4-6-10 0-16zM16 22c4 4 4 9 0 14-4-5-4-10 0-14z" fill="${t.pat}"/><circle cx="0" cy="20" r="3" fill="${t.pat}"/><circle cx="32" cy="20" r="3" fill="${t.pat}"/></pattern>`;
  return "";
}
function windowView(t) {
  const sky = `<rect x="262" y="28" width="66" height="84" fill="url(#sky)"/>`;
  const v = t.view;
  const inner = v === "sunset" ? `<circle cx="295" cy="96" r="16" fill="#fff2c4"/><path d="M262 104q16-10 33-2t33-4v14h-66z" fill="#a5784f"/>`
    : v === "trees" ? `<circle cx="312" cy="46" r="8" fill="#f2f0d8"/>${[268, 284, 300, 316].map((x, i) => `<path d="M${x} 112l9-${30 + i % 2 * 12}l9 ${30 + i % 2 * 12}z" fill="#13261c"/>`).join("")}`
    : v === "bigmoon" ? `<circle cx="295" cy="66" r="22" fill="#f6f1dc"/><circle cx="287" cy="60" r="4" fill="#e3dcc0"/><circle cx="302" cy="74" r="3" fill="#e3dcc0"/>${[[270, 38], [320, 44], [276, 100], [318, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join("")}`
    : v === "arch" ? `<circle cx="295" cy="80" r="12" fill="#f2b48a" opacity=".85"/>${[[272, 44], [318, 50], [300, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`).join("")}`
    : `<circle cx="310" cy="48" r="11" fill="#f6f1dc"/><circle cx="315" cy="45" r="10" fill="url(#skyc)"/>${[[272, 40], [286, 64], [322, 84], [276, 96], [300, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join("")}`;
  const frame = v === "arch"
    ? `<path d="M258 116V54a37 37 0 0 1 74 0v62z" fill="none" stroke="${t.trim}" stroke-width="7"/><path d="M295 20v96M258 70h74" stroke="${t.trim}" stroke-width="3"/>`
    : `<rect x="258" y="24" width="74" height="92" rx="4" fill="none" stroke="${t.trim}" stroke-width="7"/><path d="M295 24v92M258 70h74" stroke="${t.trim}" stroke-width="3"/><rect x="252" y="114" width="86" height="7" rx="2" fill="${t.trim}"/>`;
  const clip = v === "arch" ? `<clipPath id="win"><path d="M258 116V54a37 37 0 0 1 74 0v62z"/></clipPath>` : `<clipPath id="win"><rect x="262" y="28" width="66" height="84"/></clipPath>`;
  return { defs: clip, body: `<g clip-path="url(#win)">${v === "arch" ? `<rect x="258" y="14" width="74" height="102" fill="url(#sky)"/>` : sky}${inner}</g>${frame}` };
}
function shelf(t, cols, extras) {
  let out = `<rect x="16" y="30" width="112" height="162" rx="3" fill="${t.trim}"/><rect x="22" y="36" width="100" height="150" fill="#00000030"/>`;
  const rows = [76, 122, 168]; let k = 0;
  rows.forEach(y => {
    let x = 25;
    for (let i = 0; i < 11 && k < cols.length; i++, k++) {
      const h = 30 + (k * 7) % 10, w = 7 + (k * 3) % 3;
      out += `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="1" fill="${cols[k]}"/><rect x="${x + 1.5}" y="${y - h + 5}" width="${w - 3}" height="2" fill="#ffffff55"/>`;
      x += w + 1.5; if (x > 112) break;
    }
    out += `<rect x="20" y="${y}" width="104" height="5" fill="${t.trim}"/>`;
  });
  if (extras.books === "rare") out += [0, 1, 2, 3, 4].map(i => `<rect x="${30 + i * 9}" y="${8 + (i % 2) * 2}" width="8" height="${22 - (i % 2) * 2}" rx="1" fill="#c9a24a" stroke="#8a6a1f"/>`).join("") + `<rect x="18" y="29" width="108" height="3" fill="${t.trim}"/>`;
  return out;
}
function rug(id) {
  if (id === "moonrug") return `<ellipse cx="190" cy="226" rx="92" ry="20" fill="#2e2154"/><ellipse cx="190" cy="226" rx="84" ry="16" fill="none" stroke="#f2c6a0" stroke-width="1.5" stroke-dasharray="3 5"/><path d="M182 222a7 7 0 1 0 9 -6a5 5 0 1 1 -9 6z" fill="#f6f1dc"/>${[[150, 228], [228, 222], [210, 234], [165, 218]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#f6f1dc"/>`).join("")}`;
  if (id === "persian") return `<rect x="104" y="208" width="174" height="34" rx="4" fill="#9c2f3c"/><rect x="112" y="213" width="158" height="24" rx="3" fill="none" stroke="#f2c6a0" stroke-width="2"/><path d="M191 215l16 10-16 10-16-10z" fill="#2f6f8f"/><path d="M104 212h-6M104 222h-6M104 232h-6M278 212h6M278 222h6M278 232h6" stroke="#f2c6a0"/>`;
  return `<ellipse cx="190" cy="226" rx="90" ry="19" fill="#a99bd6"/><ellipse cx="190" cy="226" rx="70" ry="13" fill="#c2b6e6"/><ellipse cx="190" cy="226" rx="48" ry="8" fill="#a99bd6"/>`;
}
function chair(id) {
  if (id === "beanbag") return `<path d="M136 218c-6-34 14-60 54-60s62 22 58 58c-2 10-110 12-112 2z" fill="#d9638c"/><path d="M150 206c10 8 70 8 84-2" stroke="#b84a72" stroke-width="3" fill="none"/>`;
  if (id === "rocking") return `<path d="M148 222q42 14 92 0" stroke="#6e4a30" stroke-width="5" fill="none"/><rect x="158" y="96" width="62" height="90" rx="6" fill="#a5784f"/>${[168, 182, 196, 210].map(x => `<rect x="${x}" y="104" width="6" height="74" rx="2" fill="#86593a"/>`).join("")}<rect x="150" y="176" width="80" height="14" rx="4" fill="#86593a"/><path d="M156 190l-4 30M224 190l4 30" stroke="#6e4a30" stroke-width="5"/>`;
  if (id === "wingback") return `<path d="M150 190V110q0-26 40-26t40 26v80z" fill="#2f4f44"/><path d="M146 120q-10 10-6 40l14 6V118zM234 120q10 10 6 40l-14 6V118z" fill="#24403a"/><rect x="142" y="168" width="96" height="30" rx="10" fill="#36594d"/><path d="M152 198v18M228 198v18" stroke="#2a1a10" stroke-width="5"/>`;
  return `<rect x="148" y="92" width="84" height="98" rx="22" fill="#e3a36b"/><rect x="156" y="100" width="68" height="70" rx="16" fill="#eab27e"/><rect x="134" y="146" width="24" height="58" rx="11" fill="#cf8f58"/><rect x="222" y="146" width="24" height="58" rx="11" fill="#cf8f58"/><rect x="150" y="170" width="80" height="30" rx="10" fill="#f0bd8c"/><path d="M156 200v16M224 200v16" stroke="#2a1a10" stroke-width="5"/>`;
}
function blanket(id) {
  if (id === "quilt") return `<g transform="rotate(-8 228 176)">${[0, 1, 2].map(r => [0, 1].map(c => `<rect x="${218 + c * 13}" y="${160 + r * 13}" width="13" height="13" fill="${["#f2c6a0", "#7d9a7e", "#e8a6b0", "#a99bd6", "#c9a24a", "#2f6f8f"][(r * 2 + c) % 6]}"/>`).join("")).join("")}</g>`;
  if (id === "knit") return `<path d="M216 152q16-6 28 4l-4 52q-12 6-26-2z" fill="#f2c6a0"/>${[0, 1, 2, 3].map(i => `<path d="M220 ${164 + i * 11}q9 -4 20 0" stroke="#d99a6c" stroke-width="2.5" fill="none"/>`).join("")}`;
  return "";
}
function lamp(id) {
  if (id === "floorlamp") return `<circle cx="282" cy="120" r="40" fill="#fff3c4" opacity=".25"/><path d="M282 128v86" stroke="#3a2a20" stroke-width="3"/><ellipse cx="282" cy="216" rx="14" ry="4" fill="#3a2a20"/><path d="M266 128l6-26h20l6 26z" fill="#f2c6a0"/>`;
  if (id === "candles") return `<rect x="262" y="196" width="40" height="5" rx="2" fill="#6e4a30"/><path d="M266 201v18M298 201v18" stroke="#6e4a30" stroke-width="3"/>${[[270, 16], [282, 22], [294, 13]].map(([x, h]) => `<rect x="${x - 3}" y="${196 - h}" width="6" height="${h}" fill="#fbf3e4"/><ellipse cx="${x}" cy="${190 - h}" rx="2.5" ry="5" fill="#f2b48a" class="flame"/>`).join("")}`;
  if (id === "fairy") return `<path d="M0 14q45 18 90 4t90 6 90 -4 90 8" fill="none" stroke="#5b4a3a" stroke-width="1"/>${Array.from({ length: 16 }, (_, i) => { const x = 10 + i * 22, y = 18 + Math.sin(i * 1.3) * 6; return `<circle cx="${x}" cy="${y}" r="3" fill="${["#f2c6a0", "#e8a6b0", "#a99bd6", "#7d9a7e"][i % 4]}" class="twinkle" style="animation-delay:${(i % 5) * .3}s"/>`; }).join("")}`;
  return "";
}
function plant(id) {
  if (id === "monstera") return `<path d="M318 212h26l-4 30h-18z" fill="#c0653e"/>${[[-30, 0], [-5, -8], [22, 2], [-48, 18], [40, 20]].map(([a, d]) => `<g transform="translate(331 212) rotate(${a})"><path d="M0 0v-${34 + d}" stroke="#3d6b4f" stroke-width="2"/><ellipse cx="0" cy="-${44 + d}" rx="11" ry="14" fill="#4f8a5e"/><path d="M0 -${52 + d}v16" stroke="#3d6b4f"/></g>`).join("")}`;
  if (id === "cactus") return `<path d="M318 222h22l-3 20h-16z" fill="#c0653e"/><rect x="324" y="186" width="10" height="38" rx="5" fill="#4f8a5e"/><path d="M324 204h-6v-10" stroke="#4f8a5e" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="329" cy="184" r="3" fill="#e8a6b0"/>`;
  if (id === "ivy") return `<path d="M246 0v6" stroke="#5b4a3a"/><path d="M234 6h24l-3 12h-18z" fill="#c0653e"/>${[0, 1, 2].map(s => `<path d="M${238 + s * 8} 16q${-6 + s * 6} 30 ${-2 + s * 4} 60" stroke="#3d6b4f" fill="none" stroke-width="1.5"/>${[0, 1, 2, 3, 4].map(i => `<ellipse cx="${238 + s * 8 + (i % 2 ? 3 : -3)}" cy="${24 + i * 11}" rx="4" ry="2.6" fill="#4f8a5e" transform="rotate(${i % 2 ? 30 : -30} ${238 + s * 8} ${24 + i * 11})"/>`).join("")}`).join("")}`;
  return "";
}
function stacks(on) {
  if (!on) return "";
  return [[132, 240, ["#d9638c", "#2f6f8f", "#c9a24a", "#7d9a7e"]], [100, 244, ["#a99bd6", "#e8a6b0", "#6a58b0"]]].map(([x, y, cs]) => cs.map((c, i) => `<rect x="${x - 2 + (i % 2) * 3}" y="${y - 7 * (i + 1)}" width="26" height="7" rx="1.5" fill="${c}"/>`).join("")).join("");
}

/** The bat, drawn sitting at (x, y). */
export function batSVG(L, { sleepy, bookCol = "#e8a6b0", scale = 1 } = {}) {
  const [fur, furD, belly] = FUR[L.fur] || FUR.plum;
  const hat = {
    beanie: `<path d="M-15 -26q15 -20 30 0z" fill="#d9638c"/><rect x="-16" y="-28" width="32" height="6" rx="3" fill="#b84a72"/><circle cx="0" cy="-44" r="5" fill="#f2c6a0"/>`,
    beret: `<ellipse cx="3" cy="-31" rx="17" ry="6" fill="#c0392b" transform="rotate(-12 3 -31)"/><path d="M6 -37v-4" stroke="#c0392b" stroke-width="2"/>`,
    witch: `<ellipse cx="0" cy="-29" rx="24" ry="4" fill="#2a2140"/><path d="M-12 -30l14 -34 10 6 -8 6 6 22z" fill="#2a2140"/><rect x="-11" y="-36" width="22" height="4" fill="#a99bd6"/>`,
    santa: `<path d="M-15 -28q8 -24 26 -18l8 14z" fill="#c0392b"/><rect x="-17" y="-31" width="34" height="7" rx="3.5" fill="#fff"/><circle cx="20" cy="-31" r="4.5" fill="#fff"/>`,
    crown: `<path d="M-12 -28l2 -14 6 7 4 -10 4 10 6 -7 2 14z" fill="#e0b84a" stroke="#a5781a"/><circle cx="0" cy="-36" r="1.8" fill="#d9638c"/>`,
    grad: `<path d="M-20 -36l20 -7 20 7 -20 7z" fill="#2a2140"/><rect x="-10" y="-33" width="20" height="6" fill="#2a2140"/><path d="M16 -35v12" stroke="#e0b84a" stroke-width="1.5"/><circle cx="16" cy="-22" r="2" fill="#e0b84a"/>`,
  }[L.hat] || "";
  const glasses = {
    round: `<g fill="none" stroke="#2a1a10" stroke-width="1.6"><circle cx="-6.5" cy="-17" r="6.5"/><circle cx="6.5" cy="-17" r="6.5"/><path d="M-0.5 -18h1"/></g>`,
    heartg: `<g fill="#d9638c55" stroke="#d9638c" stroke-width="1.6"><path d="M-6.5 -11l-6 -6a3.5 3.5 0 0 1 6 -4a3.5 3.5 0 0 1 6 4z"/><path d="M6.5 -11l-6 -6a3.5 3.5 0 0 1 6 -4a3.5 3.5 0 0 1 6 4z"/></g>`,
    starg: `<g fill="#e0b84a55" stroke="#c9a24a" stroke-width="1.5"><path d="M-6.5 -25l2 4.5 5 .5-3.8 3.3 1.2 4.8-4.4-2.6-4.4 2.6 1.2-4.8-3.8-3.3 5-.5z"/><path d="M6.5 -25l2 4.5 5 .5-3.8 3.3 1.2 4.8-4.4-2.6-4.4 2.6 1.2-4.8-3.8-3.3 5-.5z"/></g>`,
  }[L.glasses] || "";
  const sw = {
    lav: { fill: "#a99bd6", extra: "" },
    stripe: { fill: "#f2c6a0", extra: [0, 1, 2].map(i => `<rect x="-17" y="${2 + i * 8}" width="34" height="3.5" fill="#d9638c"/>`).join("") },
    cable: { fill: "#f4ecdc", extra: `<path d="M-6 0q4 4 0 8t0 8 0 8M6 0q-4 4 0 8t0 8 0 8" stroke="#d8ccb4" stroke-width="2" fill="none"/>` },
    xmas: { fill: "#2f6b4f", extra: `<path d="M-14 6h28" stroke="#fff" stroke-width="2" stroke-dasharray="3 2"/><path d="M0 12l5 9h-10z" fill="#7cc7a5"/><circle cx="0" cy="11" r="1.5" fill="#f2c94c"/><path d="M-14 24h28" stroke="#c0392b" stroke-width="2.5"/>` },
  }[L.sweater];
  const scarf = { red: "#c0392b", mint: "#7cc7a5" }[L.scarf];
  const eyes = sleepy
    ? `<path d="M-10 -17q3.5 3 7 0M3 -17q3.5 3 7 0" stroke="#1a1428" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<g class="blink"><ellipse cx="-6.5" cy="-17" rx="4.6" ry="5.2" fill="#fff"/><ellipse cx="6.5" cy="-17" rx="4.6" ry="5.2" fill="#fff"/><circle cx="-6" cy="-16.3" r="3" fill="#1a1428"/><circle cx="7" cy="-16.3" r="3" fill="#1a1428"/><circle cx="-5" cy="-17.6" r="1.1" fill="#fff"/><circle cx="8" cy="-17.6" r="1.1" fill="#fff"/></g>`;
  return `<g transform="scale(${scale})">
   <g class="breathe">
    <path d="M-14 -2q-24 -4 -30 18q7 -5 11 1q5 -6 10 0q3 -6 9 -3z" fill="${furD}"/><path d="M14 -2q24 -4 30 18q-7 -5 -11 1q-5 -6 -10 0q-3 -6 -9 -3z" fill="${furD}"/>
    <ellipse cx="0" cy="10" rx="17" ry="19" fill="${fur}"/>
    ${sw ? `<path d="M-17 4q0 -8 6 -10h22q6 2 6 10v14q-17 10 -34 0z" fill="${sw.fill}"/>${sw.extra}` : `<ellipse cx="0" cy="13" rx="10" ry="12" fill="${belly}"/>`}
    <rect x="-11" y="6" width="22" height="16" rx="2" fill="${bookCol}" transform="rotate(-6)"/><path d="M0 6.5v15" stroke="#00000033" transform="rotate(-6)"/>
    <ellipse cx="-9" cy="13" rx="4" ry="3" fill="${furD}"/><ellipse cx="9" cy="12" rx="4" ry="3" fill="${furD}"/>
    <path d="M-7 28v4M7 28v4" stroke="${furD}" stroke-width="3" stroke-linecap="round"/>
    ${scarf ? `<path d="M-13 -4q13 6 26 0v5q-13 6 -26 0z" fill="${scarf}"/><path d="M6 0l3 14 5 -2 -3 -12z" fill="${scarf}"/>` : ""}
    <path d="M-15 -24l-5 -22 15 12z" fill="${fur}"/><path d="M15 -24l5 -22 -15 12z" fill="${fur}"/><path d="M-14 -27l-3 -12 8 7z" fill="#e8a6b0"/><path d="M14 -27l3 -12 -8 7z" fill="#e8a6b0"/>
    <circle cx="0" cy="-16" r="17" fill="${fur}"/>
    ${eyes}
    <ellipse cx="-11" cy="-9" rx="3.2" ry="2" fill="#e8a6b0" opacity=".8"/><ellipse cx="11" cy="-9" rx="3.2" ry="2" fill="#e8a6b0" opacity=".8"/>
    <path d="M-4 -8q4 4 8 0" stroke="#1a1428" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M-2.2 -7.2l1 2.6 1 -2.3z" fill="#fff"/>
    ${glasses}${hat}
   </g></g>`;
}

/** Whole room. `L` is the look (slots → item ids). */
export function roomSVG(L, { sleepy, bookCols = [], readingCol } = {}) {
  const t = THEMES[L.theme] || THEMES.cosy, win = windowView(t);
  const cols = bookCols.length ? bookCols : [];
  const batY = L.chair === "beanbag" ? 142 : L.chair === "rocking" ? 134 : 130;
  return `<svg viewBox="0 0 360 250" class="room" role="img" aria-label="Your bat's little library">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient>
   <linearGradient id="skyc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[0]}"/></linearGradient>${wallpaper(L.wallpaper, t)}${win.defs}</defs>
  <rect width="360" height="200" fill="${t.wall}"/>${wallpaper(L.wallpaper, t) ? `<rect width="360" height="200" fill="url(#wp)"/>` : ""}
  <rect y="194" width="360" height="56" fill="${t.floor}"/>${[204, 216, 230].map(y => `<path d="M0 ${y}h360" stroke="${t.plank}" stroke-width="1.5"/>`).join("")}
  <rect y="190" width="360" height="6" fill="${t.trim}"/>
  ${win.body}
  ${shelf(t, cols, L)}
  ${rug(L.rug)}${stacks(L.books === "stacks")}
  ${lamp(L.lamp === "fairy" ? "fairy" : "")}
  ${chair(L.chair)}${blanket(L.blanket)}
  <g transform="translate(190 ${batY})" class="batwrap" data-act="petBat">${batSVG(L, { sleepy, bookCol: readingCol || "#e8a6b0", scale: 1.32 })}</g>
  ${sleepy ? `<g class="zzz" font-family="Caveat,cursive" font-weight="700" fill="${t.trim}"><text x="222" y="80" font-size="16">z</text><text x="232" y="66" font-size="20">z</text><text x="244" y="50" font-size="24">Z</text></g>` : ""}
  ${L.lamp && L.lamp !== "fairy" ? lamp(L.lamp) : ""}${plant(L.plant)}
  </svg>`;
}
export { esc };
