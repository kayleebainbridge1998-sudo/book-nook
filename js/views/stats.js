// Stats tab (charts & wheels) and the animated year-end Wrapped.
import { esc, MON, readingHours, fmtDay, plural, isoDay } from "../util.js";
import { allBooks } from "../store.js";
import { S, rerender, ownerLabel } from "../state.js";
import { on, sheet, closeSheet, donut, vbars, hbars, BAT, bats, coverHTML } from "../ui.js";
import { OWN } from "../consts.js";

const count = (list, key) => { const m = new Map(); list.forEach(b => [].concat(key(b) || []).forEach(k => k && m.set(k, (m.get(k) || 0) + 1))); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
const finishedIn = y => allBooks().filter(b => b.status === "done" && (y === "all" ? true : b.end && +b.end.slice(0, 4) === y));

export function statsView() {
  const years = [...new Set(allBooks().filter(b => b.end).map(b => +b.end.slice(0, 4)))].sort((a, b) => b - a);
  const thisY = new Date().getFullYear(); if (!years.includes(thisY)) years.unshift(thisY);
  const Y = S.statsYear, list = finishedIn(Y);
  const chips = `<div class="chips">${years.map(y => `<button class="chip ${Y === y ? "on" : ""}" data-act="statsYear" data-v="${y}">${y}</button>`).join("")}<button class="chip ${Y === "all" ? "on" : ""}" data-act="statsYear" data-v="all">All time</button></div>`;
  if (!list.length) return `<h2>Stats</h2>${chips}<div class="empty"><b>No finished books ${Y === "all" ? "yet" : "in " + Y}</b>Finish a book with “✓ Finish & review” and your charts appear here.</div>`;
  const pages = list.reduce((a, b) => a + (+b.pages || 0), 0);
  const rated = list.filter(b => b.rating > 0), avg = rated.length ? rated.reduce((a, b) => a + +b.rating, 0) / rated.length : 0;
  const durs = list.filter(b => b.start && b.end).map(b => Math.max(1, Math.round((new Date(b.end) - new Date(b.start)) / 864e5) + 1));
  const avgDays = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : 0;
  let perPeriod, pagesPer, hi;
  if (Y === "all") {
    const ys = [...new Set(list.filter(b => b.end).map(b => +b.end.slice(0, 4)))].sort().slice(-12);
    perPeriod = ys.map(y => [String(y).slice(2), list.filter(b => b.end && +b.end.slice(0, 4) === y).length]);
    pagesPer = ys.map(y => [String(y).slice(2), list.filter(b => b.end && +b.end.slice(0, 4) === y).reduce((a, b) => a + (+b.pages || 0), 0)]);
    hi = perPeriod.length - 1;
  } else {
    const n = Y === thisY ? new Date().getMonth() + 1 : 12;
    perPeriod = MON.slice(0, n).map((m, i) => [m, list.filter(b => +b.end.slice(5, 7) === i + 1).length]);
    pagesPer = MON.slice(0, n).map((m, i) => [m, list.filter(b => +b.end.slice(5, 7) === i + 1).reduce((a, b) => a + (+b.pages || 0), 0)]);
    hi = Y === thisY ? n - 1 : -1;
  }
  const best = perPeriod.reduce((a, r, i) => r[1] > perPeriod[a][1] ? i : a, 0);
  const owned = count(list, b => b.own && b.own !== "none" ? OWN[b.own].replace("Owned · ", "") : null);
  const starBins = [["5 ★", b => b.rating >= 5], ["4.25 – 4.75 ★", b => b.rating > 4 && b.rating < 5], ["4 ★", b => b.rating === 4], ["3.25 – 3.75 ★", b => b.rating > 3 && b.rating < 4], ["3 ★ or less", b => b.rating > 0 && b.rating <= 3]].map(([l, f]) => [l, rated.filter(f).length]);
  const spiced = list.filter(b => b.spice != null);
  return `<h2>Stats</h2>${chips}
  <div class="tiles"><div><b>${list.length.toLocaleString()}</b><small>books read</small></div><div><b>${pages.toLocaleString()}</b><small>pages read</small></div>
   <div><b>${avg ? avg.toFixed(2) + "★" : "—"}</b><small>average rating</small></div><div><b>${avgDays ? avgDays.toFixed(1) + " days" : "—"}</b><small>average per book</small></div></div>
  <div class="chart"><h4>Books read per ${Y === "all" ? "year" : "month"}</h4><p class="cap">Best: ${esc(perPeriod[best][0])} with ${plural(perPeriod[best][1], "book")}</p>${vbars(perPeriod, "books", hi)}</div>
  <div class="chart"><h4>Pages read per ${Y === "all" ? "year" : "month"}</h4><p class="cap">Total ${pages.toLocaleString()}</p>${vbars(pagesPer, "pages", hi)}</div>
  <div class="chart"><h4>Genres read</h4>${donut(count(list, b => b.genre || "No genre"), list.length, "books")}</div>
  <div class="chart"><h4>Reading methods</h4>${donut(count(list, b => b.format), count(list, b => b.format).length, "methods")}</div>
  <div class="chart"><h4>Owned vs ARC</h4>${donut(owned, (owned.find(o => o[0] === "ARC") || [0, 0])[1], "ARCs")}</div>
  <div class="chart"><h4>Moods</h4>${donut(count(list, b => b.moods), (count(list, b => b.moods)[0] || ["", 0])[1], (count(list, b => b.moods)[0] || ["none"])[0])}</div>
  <div class="chart"><h4>Star ratings given</h4>${hbars(starBins.filter(r => r[1]), "books")}</div>
  <div class="chart"><h4>Spice levels</h4>${hbars([0, 1, 2, 3, 4, 5].map(n => [n + " 🌶️", spiced.filter(b => +b.spice === n).length]).filter(r => r[1]), "books")}</div>
  <div class="chart"><h4>Top authors</h4>${hbars(count(list, b => (b.author || "").split(",")[0].trim()).slice(0, 6), "books")}</div>
  <div class="chart"><h4>Top tropes</h4>${hbars(count(list, b => b.tropes).slice(0, 6), "books")}</div>
  ${Y !== "all" ? `<button class="btn wide" style="margin-top:14px" data-act="wrapped">🦇 Open ${Y} Wrapped</button>` : ""}`;
}
on("statsYear", el => { S.statsYear = el.dataset.v === "all" ? "all" : +el.dataset.v; rerender(); });

/* ================= Wrapped ================= */
const flyBats = (n, top = 20) => Array.from({ length: n }, (_, i) => `<span class="wflybat" style="top:${top + i * 22}%;animation-delay:${-i * 1.3}s;animation-duration:${4 + i * .7}s;width:${26 + i * 6}px">${BAT}</span>`).join("");
const PERSONA = { "Romantasy": "Dragon-Riding Romantic", "Fantasy": "Realm Wanderer", "Romance": "Hopeless Romantic", "Thriller / Mystery": "Plot-Twist Detective", "Horror": "Fearless Night Reader", "Sci-fi": "Star Voyager", "Contemporary": "Heart-on-Sleeve Reader", "Historical": "Time Traveller", "Young adult": "Forever-Young Reader", "Non-fiction": "Curious Mind" };
let WR = [], wIdx = 0;

function buildWrapped(Y) {
  const list = finishedIn(Y); if (!list.length) return [];
  const slides = [];
  const pages = list.reduce((a, b) => a + (+b.pages || 0), 0);
  const cols = list.slice(0, 12).map(b => b.color || "#a99bd6");
  slides.push({ top: `${esc(ownerLabel())} ${Y}`, big: "Wrapped", sub: "Your year in books. Tap to begin.", art: () => `<div class="moon"></div>${flyBats(3, 18)}` });
  slides.push({ top: "This year you finished", count: list.length, sub: `${list.length === 1 ? "book" : "books"}.${list.length >= 52 ? " That's more than one a week!" : list.length >= 12 ? " That's at least one a month!" : ""}`, art: () => `<div class="drop">${cols.map((c, i) => `<i style="background:${c};height:${70 + (i * 23) % 45}px;animation-delay:${i * .09}s"></i>`).join("")}</div>` });
  if (pages) slides.push({ top: "You turned", count: pages, sub: `pages. ${pageFact(pages)}`, art: () => `<div class="flipbook"><div class="l"></div><div class="r"></div><div class="pg"></div><div class="pg"></div><div class="pg"></div></div>` });
  const longest = list.filter(b => +b.pages).sort((a, b) => b.pages - a.pages)[0];
  if (longest) slides.push({ top: "Your longest book", big: longest.title, sub: `${(+longest.pages).toLocaleString()} pages${longest.author ? " by " + longest.author : ""}. A real doorstop!`, art: () => `<div class="tall"><div class="ruler">${"<i></i>".repeat(9)}</div>${coverHTML(longest, "cover grow", "width:68px;height:124px")}<span class="tag-num">${(+longest.pages).toLocaleString()} pages</span></div>` });
  const fast = list.map(b => [b, readingHours(b)]).filter(x => x[1]).sort((a, b) => a[1] - b[1])[0];
  if (fast) { const h = fast[1]; const how = h < 24 ? `in about ${Math.max(1, Math.round(h))} ${Math.round(h) === 1 ? "hour" : "hours"}` : `in just ${plural(Math.round(h / 24), "day")}`;
    slides.push({ top: "Your fastest read", big: fast[0].title, sub: `Read ${how}. Couldn't put it down!`, art: () => `<div class="zoom"><div class="lines">${[0, 1, 2, 3].map(i => `<i style="top:${22 + i * 18}%;animation-delay:${i * .17}s"></i>`).join("")}</div>${coverHTML(fast[0], "cover dash", "width:64px;height:96px")}<span class="watch">⏱️</span></div>` }); }
  const days = new Map(); allBooks().forEach(b => { [[b.start, "start"], [b.status === "done" ? b.end : null, "end"]].forEach(([d, k]) => { if (d && +d.slice(0, 4) === Y && !(k === "start" && d === b.end)) { if (!days.has(d)) days.set(d, []); days.get(d).push({ k, c: b.color || "#a99bd6" }); } }); });
  const busy = [...days.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  if (busy && busy[1].length > 1) {
    const dt = new Date(busy[0] + "T12:00"), fin = busy[1].filter(x => x.k === "end").length, st = busy[1].length - fin;
    slides.push({ top: "Your busiest reading day", big: `${dt.toLocaleDateString("en-GB", { weekday: "long" })}, ${fmtDay(busy[0], false).replace(/,.*/, "")}`, sub: "You " + [fin && `finished ${plural(fin, "book")}`, st && `started ${plural(st, "book")}`].filter(Boolean).join(" and "),
      art: () => `<div class="calpage"><div class="chd">${MON[dt.getMonth()].toUpperCase()}</div><div class="cd">${dt.getDate()}</div><div class="cdots">${busy[1].slice(0, 8).map((x, i) => `<i style="${x.k === "end" ? "background:" + x.c : "border:2px solid " + x.c};animation-delay:${.8 + i * .3}s"></i>`).join("")}</div></div>` });
  }
  const genres = count(list, b => b.genre);
  if (genres.length) { const [g, n] = genres[0], pct = Math.round(n / list.length * 100);
    const shares = genres.slice(0, 3).map(x => x[1] / list.length * 100);
    slides.push({ top: "Your top genre was", big: g, sub: `${pct}% of everything you read`, art: () => { const r = 46, L = 2 * Math.PI * r; let off = 0; const c = ["#ffc6dd", "#cfc3f5", "#f2c6a0"];
      return `<svg viewBox="0 0 120 120" width="130" height="130" class="spin-in"><g transform="rotate(-90 60 60)">${shares.map((v, i) => { const len = v / 100 * L; const s = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${c[i]}" stroke-width="18" stroke-dasharray="${Math.max(len - 2, 1)} ${L}" stroke-dashoffset="${-off}" class="draw" style="animation-delay:${.2 + i * .35}s"/>`; off += len; return s; }).join("")}</g><text x="60" y="66" text-anchor="middle" font-size="20" fill="#fff" font-weight="800">${pct}%</text></svg>`; } }); }
  const tropes = count(list, b => b.tropes);
  if (tropes.length) slides.push({ top: "Your favourite trope", big: tropes[0][0], sub: `showed up in ${plural(tropes[0][1], "book")}`, art: () => `<div class="trope"><span class="swords">⚔️</span><span class="heart">💜</span><div class="float">${["💜", "💕", "💜", "✨", "💗", "💜"].map((h, i) => `<i style="left:${10 + i * 15}%;animation-delay:${1.4 + i * .35}s">${h}</i>`).join("")}</div></div>` });
  const sp = list.filter(b => b.spice != null);
  if (sp.length) { const a = sp.reduce((x, b) => x + +b.spice, 0) / sp.length, five = sp.filter(b => +b.spice === 5).length;
    slides.push({ top: "Your average spice level", big: a.toFixed(1), sub: a < 1 ? "Sweet and swoony" : a < 2.5 ? `Warm${five ? ", with the odd five-chilli surprise" : " and cosy"}` : a < 4 ? "Turning up the heat 🔥" : "Absolutely scorching", art: () => `<div class="pop">${[0, 1, 2, 3, 4].map(i => `<i class="${i < Math.round(a) ? "" : "off"}" style="animation-delay:${i * .18}s,${.9 + i * .1}s">🌶️</i>`).join("")}</div>` }); }
  const boty = list.filter(b => b.rating).sort((a, b) => b.rating - a.rating || (b.end || "").localeCompare(a.end || ""))[0];
  if (boty) { const fives = list.filter(b => b.rating >= 5).length;
    slides.push({ top: "Your book of the year", big: boty.title, sub: boty.rating >= 5 ? (fives === 1 ? `the only 5 ★ book of ${Y}` : `one of ${fives} five-star reads`) : `your top rating at ${boty.rating} ★`, art: () => `<div class="boty"><div class="rays"></div><span class="crown">👑</span>${coverHTML(boty, "cover", "width:74px;height:110px;font-size:.6rem")}<span class="spark" style="left:18%;top:20%">✨</span><span class="spark" style="right:16%;top:58%;animation-delay:.6s">✨</span><span class="spark" style="left:26%;bottom:8%;animation-delay:1.1s">⭐</span></div>` }); }
  const top = genres[0]?.[0]; const exact = list.filter(b => b.time?.mode === "exact"); const night = exact.filter(b => { const h = new Date(b.time.s).getHours(); return h >= 21 || h < 4; }).length;
  const owl = exact.length >= 3 && night / exact.length > 0.4;
  slides.push({ top: "Your reading personality", big: `The ${owl ? "Night Owl " : ""}${PERSONA[top] || "Book Nook Regular"}`, sub: `${owl ? "One more chapter at 1am, always. " : ""}See you in ${Y + 1}!`, art: () => `<div class="moon"></div>${flyBats(4, 10)}`, end: true });
  return slides;
}
function pageFact(p) {
  const cm = p / 2 * 0.01; // ~0.1 mm per sheet, two pages per sheet
  if (cm < 30) return "That's a lovely little stack!";
  if (cm < 100) return `Stacked up, that's about ${Math.round(cm)} cm of paper.`;
  if (cm < 180) return "Stacked up, that's about as tall as a kitchen counter.";
  return `Stacked up, that's taller than a person (${(cm / 100).toFixed(1)} m)!`;
}
function showSlide() {
  const w = WR[wIdx], last = wIdx === WR.length - 1;
  const starsBg = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37 + 11) % 96}%;top:${(i * 53 + 7) % 92}%;animation-delay:${(i % 5) * .45}s"></i>`).join("");
  sheet(`<div class="wrapped" data-act="${last ? "closeSheet" : "wnext"}" aria-live="polite">
   <div class="wbars">${WR.map((_, i) => `<i class="${i <= wIdx ? "on" : ""}"></i>`).join("")}</div><div class="stars-bg">${starsBg}</div>
   <div class="wg">${w.art()}</div><p class="wt">${w.top}</p>
   <div class="k ${w.big && w.big.length > 12 ? "long" : ""}">${w.count != null ? `<span data-count="${w.count}">0</span>` : esc(w.big)}</div>
   <p class="ws">${esc(w.sub)}</p></div>
  <div class="btnrow"><button class="btn soft" style="flex:1" data-act="wprev" ${wIdx ? "" : "disabled"} aria-label="Previous">←</button><span class="sub" style="align-self:center;margin:0;font-variant-numeric:tabular-nums">${wIdx + 1} / ${WR.length}</span><button class="btn" style="flex:1" data-act="${last ? "closeSheet" : "wnext"}">${last ? "Done" : "→"}</button></div>`);
  const cnt = document.querySelector("[data-count]");
  if (cnt) { const target = +cnt.dataset.count; if (matchMedia("(prefers-reduced-motion: reduce)").matches) cnt.textContent = target.toLocaleString();
    else { const t0 = performance.now(); (function step(t) { const k = Math.min(1, (t - t0) / 1300), e = 1 - Math.pow(1 - k, 3); cnt.textContent = Math.round(target * e).toLocaleString(); if (k < 1) requestAnimationFrame(step); })(t0); } }
  if (w.end) setTimeout(bats, 500);
}
on("wrapped", () => { WR = buildWrapped(S.statsYear === "all" ? new Date().getFullYear() : S.statsYear); if (!WR.length) return; wIdx = 0; showSlide(); });
on("wnext", () => { if (wIdx < WR.length - 1) { wIdx++; showSlide(); } else closeSheet(); });
on("wprev", () => { if (wIdx > 0) { wIdx--; showSlide(); } });
void isoDay;
