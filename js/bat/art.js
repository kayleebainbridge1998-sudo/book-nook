// The bat's artwork: cut-out body parts (from the licensed illustration), pivot points,
// a vector face with expressions, and wardrobe items attached to the right body part.
// Everything is in the illustration's own pixel space (760 × 513).

export const SIZE = [760, 513];
export const PARTS = {            // [x, y, w, h] of each exported part image (img/bat/<colour>/<part>.webp)
  wingL: [3, 221, 318, 239], wingR: [440, 112, 318, 313], body: [273, 300, 264, 210],
  earL: [137, 51, 157, 237], earR: [359, 3, 162, 231], head: [228, 98, 291, 253],
};
export const PIVOT = {            // joints the parts rotate around
  wingL: [302, 324], wingR: [484, 326], earL: [248, 200], earR: [462, 168],
  neck: [388, 338], base: [400, 488], center: [392, 300],
};
export const FEET = [400, 500];   // where the bat "stands" when perched
export const FACE_FUR = { plum: "#4d5462", cocoa: "#8e7161", midnight: "#3d3849", silver: "#b2b5c4", ginger: "#d89562", lavender: "#cac1eb", mint: "#8dc7ad", rose: "#eba2b6", golden: "#dfbc5f", galaxy: "#44448a" };
export const FUR_IDS = Object.keys(FACE_FUR);

const INK = "#0d0d14", TONGUE = "#ec6a83", TONGUE_D = "#c84d66", BLUSH = "#f39bb0";
const O = (w = 6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const EYES = { L: [311, 237], R: [440, 217] };

export const partImg = (fur, part) => {
  const [x, y, w, h] = PARTS[part];
  return `<image href="img/bat/${FACE_FUR[fur] ? fur : "plum"}/${part}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
};

/* ---------------- face ---------------- */
// Each expression picks an eye style, brows, mouth and extras. Add new ones here.
export const EXPRESSIONS = {
  happy:     { eyes: "open", brows: "soft",   mouth: "grin",   blush: .35 },
  excited:   { eyes: "sparkle", brows: "up",  mouth: "bigGrin", blush: .55 },
  joy:       { eyes: "smile", brows: "up",    mouth: "bigGrin", blush: .6 },
  love:      { eyes: "heart", brows: "up",    mouth: "grin",   blush: .75 },
  curious:   { eyes: "open", brows: "quirk",  mouth: "o",      blush: .2 },
  surprised: { eyes: "wide", brows: "high",   mouth: "O",      blush: .2 },
  sleepy:    { eyes: "open", brows: "soft",   mouth: "small",  blush: .25, lids: .55 },
  asleep:    { eyes: "closed", brows: "soft", mouth: "snooze", blush: .3 },
  sad:       { eyes: "shiny", brows: "worried", mouth: "frown", blush: .25 },
  proud:     { eyes: "smile", brows: "soft",  mouth: "smug",   blush: .45 },
  relaxed:   { eyes: "open", brows: "soft",   mouth: "smile",  blush: .3, lids: .3 },
  shy:       { eyes: "smile", brows: "worried", mouth: "wobble", blush: .9 },
  flustered: { eyes: "swirl", brows: "high",  mouth: "wobble", blush: 1 },
  reading:   { eyes: "open", brows: "soft",   mouth: "smile",  blush: .3, lids: .2, look: [0, .9] },
  yawn:      { eyes: "closed", brows: "soft", mouth: "O",      blush: .2 },
};

function eye(id, side, style, uid) {
  const [cx, cy] = EYES[side], r = 30, ry = 32;
  if (style === "smile") return `<path d="M${cx - 24} ${cy + 8}Q${cx} ${cy - 22} ${cx + 24} ${cy + 8}" fill="none" ${O(8)}/>`;
  if (style === "closed") return `<path d="M${cx - 24} ${cy - 2}Q${cx} ${cy + 18} ${cx + 24} ${cy - 2}" fill="none" ${O(8)}/>`;
  if (style === "heart") return `<path d="M${cx} ${cy + 26}l-28-27a16 16 0 0 1 28-21a16 16 0 0 1 28 21z" fill="#f2557a" ${O(6)}/><circle cx="${cx - 11}" cy="${cy - 10}" r="5" fill="#fff"/>`;
  if (style === "swirl") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" ${O(6)}/><path d="M${cx} ${cy}m-4 0a4 4 0 1 1 8 0a9 9 0 1 1 -17 1a14 14 0 1 1 27 -2" fill="none" ${O(5)}/>`;
  const wide = style === "wide", pr = wide ? 14 : style === "shiny" ? 24 : 23;
  const sparkle = style === "sparkle" ? `<path d="M10 -14l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/>` : "";
  const shiny = style === "shiny" ? `<circle cx="9" cy="10" r="5" fill="#fff"/><circle cx="-10" cy="10" r="2.5" fill="#fff"/>` : "";
  return `<g data-p="eye${side}">
   <clipPath id="ec${side}${uid}"><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"/></clipPath>
   <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}" fill="#fff"/>
   <g clip-path="url(#ec${side}${uid})">
    <g data-p="pupil${side}" transform="translate(${cx + 5} ${cy + 4})"><ellipse rx="${pr}" ry="${pr + 2}" fill="${INK}"/>
     <circle cx="-7" cy="-10" r="${wide ? 4.5 : 7}" fill="#fff"/><circle cx="8" cy="9" r="${wide ? 2 : 3.5}" fill="#fff"/>${sparkle}${shiny}</g>
    <g data-p="lid${side}"><rect x="${cx - 40}" y="${cy - 110}" width="80" height="76" data-fur="1"/><path d="M${cx - 40} ${cy - 36}Q${cx} ${cy - 28} ${cx + 40} ${cy - 36}" fill="none" ${O(5)}/></g>
   </g>
   <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}" fill="none" ${O(6)}/></g>`;
}
const BROWS = {
  soft: [[-2, 0], [2, 0]], up: [[-8, -12], [8, -12]], high: [[-4, -20], [4, -20]],
  quirk: [[0, 0], [14, -16]], worried: [[18, -6], [-18, -6]],
};
function brows(kind) {
  const [[aL, yL], [aR, yR]] = BROWS[kind] || BROWS.soft;
  return `<path d="M282 186q14-14 30-13" transform="rotate(${aL} 297 180) translate(0 ${yL})" fill="none" ${O(7)}/>
   <path d="M410 164q14-12 30-8" transform="rotate(${aR} 425 160) translate(0 ${yR})" fill="none" ${O(7)}/>`;
}
const fangs = (a, b) => `<path d="M${a[0]} ${a[1]}l7 13 6-14z" fill="#fff" ${O(3)}/><path d="M${b[0]} ${b[1]}l7 13 6-14z" fill="#fff" ${O(3)}/>`;
const MOUTHS = {
  grin: `<path d="M334 266Q388 266 442 254Q444 300 410 316Q372 328 346 300Q336 286 334 266Z" fill="${INK}"/>${fangs([350, 266], [412, 258])}
    <path d="M370 296Q398 280 428 290Q440 326 414 342Q398 350 388 338Q372 322 370 296Z" fill="${TONGUE}" ${O(5)}/><path d="M400 296q2 18 -2 32" stroke="${TONGUE_D}" stroke-width="4" fill="none"/>`,
  bigGrin: `<path d="M328 258Q388 262 448 246Q452 314 410 330Q366 340 342 306Q330 288 328 258Z" fill="${INK}"/>${fangs([346, 259], [418, 250])}
    <path d="M364 300Q398 282 434 294Q446 334 416 350Q398 358 386 344Q366 326 364 300Z" fill="${TONGUE}" ${O(5)}/><path d="M400 300q2 20 -2 36" stroke="${TONGUE_D}" stroke-width="4" fill="none"/>`,
  smile: `<path d="M346 276Q388 304 430 268" fill="none" ${O(7)}/><path d="M408 276l6 12 6-14z" fill="#fff" ${O(3)}/>`,
  smug: `<path d="M350 282Q392 300 432 270" fill="none" ${O(7)}/><path d="M354 286q-6-4-8-12" fill="none" ${O(5)}/><path d="M412 280l6 12 6-14z" fill="#fff" ${O(3)}/>`,
  small: `<path d="M370 284Q388 294 406 282" fill="none" ${O(6)}/>`,
  o: `<ellipse cx="392" cy="286" rx="13" ry="15" fill="${INK}"/><path d="M382 294q10-8 20 0q-2 8-10 8t-10-8z" fill="${TONGUE}"/>`,
  O: `<ellipse cx="390" cy="290" rx="24" ry="28" fill="${INK}"/><path d="M372 304q18-14 36 0q-4 12-18 12t-18-12z" fill="${TONGUE}"/>${fangs([372, 266], [396, 266])}`,
  frown: `<path d="M362 300Q388 280 414 296" fill="none" ${O(7)}/>`,
  wobble: `<path d="M352 288q9-10 18 0t18 0 18 0 18 0" fill="none" ${O(6)}/>`,
  snooze: `<ellipse cx="390" cy="288" rx="9" ry="7" fill="${INK}"/>`,
};
const NOSE = `<path d="M368 238Q383 232 398 238Q392 254 383 257Q374 254 368 238Z" fill="${INK}"/><path d="M350 232q14-6 22-2M394 230q10-4 22 0" fill="none" stroke="${INK}" stroke-width="3" opacity=".55"/>`;

export function faceSVG(exprName, uid) {
  const e = EXPRESSIONS[exprName] || EXPRESSIONS.happy;
  return `<g data-p="blush" opacity="${e.blush}"><ellipse cx="278" cy="282" rx="22" ry="12" fill="${BLUSH}"/><ellipse cx="462" cy="258" rx="22" ry="12" fill="${BLUSH}"/></g>
  ${brows(e.brows)}${eye("L", "L", e.eyes, uid)}${eye("R", "R", e.eyes, uid)}${NOSE}<g data-p="mouth">${MOUTHS[e.mouth] || MOUTHS.grin}</g>`;
}

/* ---------------- wardrobe ---------------- */
// Each item names the bone it rides on, so it moves with that part.
const head = inner => `<g transform="rotate(-10 375 150)">${inner}</g>`;
const heart = (x, y) => `<path d="M${x} ${y + 34}l-36-34a20 20 0 0 1 36-26a20 20 0 0 1 36 26z" fill="#f08aa877" stroke="#d14d78" stroke-width="7" stroke-linejoin="round"/>`;
const starP = (x, y) => `<path d="M${x} ${y - 46}l13 28 31 4-23 21 6 31-27-15-27 15 6-31-23-21 31-4z" fill="#f2c94c77" stroke="#c9a24a" stroke-width="6" stroke-linejoin="round"/>`;
const [lx, ly] = EYES.L, [rx, ry] = EYES.R;
export const WEAR = {
  hat: {
    beanie: head(`<path d="M298 160Q300 70 375 68Q450 70 452 160z" fill="#f08aa8" ${O(7)}/><path d="M330 96q45-20 90 0" stroke="#d96d8d" stroke-width="7" fill="none"/><rect x="290" y="146" width="170" height="30" rx="15" fill="#d96d8d" ${O(7)}/><circle cx="375" cy="62" r="18" fill="#fdf0e2" ${O(7)}/>`),
    beret: head(`<ellipse cx="388" cy="132" rx="92" ry="30" fill="#e0565b" ${O(7)} transform="rotate(-10 388 132)"/><path d="M395 104v-18" ${O(7)}/>`),
    witch: head(`<ellipse cx="375" cy="152" rx="128" ry="24" fill="#3b2c6e" ${O(7)}/><path d="M318 150Q340 70 372 20Q380 6 392 18l-12 14 18 4Q405 90 432 150z" fill="#3b2c6e" ${O(7)}/><path d="M326 130h100" stroke="#c9a24a" stroke-width="14"/><rect x="363" y="122" width="22" height="16" rx="3" fill="#f2c94c" ${O(7)}/>`),
    santa: head(`<path d="M300 158Q306 70 380 62Q450 60 488 120L470 132Q440 100 440 158z" fill="#e0565b" ${O(7)}/><rect x="292" y="146" width="164" height="30" rx="15" fill="#fff" ${O(7)}/><circle cx="482" cy="132" r="18" fill="#fff" ${O(7)}/>`),
    crown: head(`<path d="M318 160l-6-62 34 28 29-46 29 46 34-28-6 62z" fill="#f2c94c" ${O(7)}/><circle cx="375" cy="130" r="9" fill="#f08aa8" ${O(7)}/><circle cx="335" cy="140" r="6" fill="#8cc3d9" ${O(4)}/><circle cx="415" cy="140" r="6" fill="#8cc3d9" ${O(4)}/>`),
    grad: head(`<path d="M322 160v-26h106v26q-53 14-106 0z" fill="#3b2c6e" ${O(7)}/><path d="M375 88l112 34-112 34-112-34z" fill="#3b2c6e" ${O(7)}/><path d="M470 128v52" stroke="#f2c94c" stroke-width="6"/><circle cx="470" cy="186" r="10" fill="#f2c94c" ${O(7)}/><circle cx="375" cy="122" r="7" fill="#f2c94c"/>`),
    flowers: head(`${[[300, 150, "#f3a6c0"], [335, 128, "#fdf0e2"], [375, 120, "#f2c94c"], [415, 128, "#c9bdf0"], [450, 150, "#f3a6c0"]].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-12" rx="9" ry="13" fill="${c}" ${O(4)} transform="rotate(${a})"/>`).join("")}<circle r="7" fill="#f2b84a" ${O(4)}/></g>`).join("")}<path d="M296 160q80-30 160 0" stroke="#5fa877" stroke-width="7" fill="none"/>`),
  },
  bow: {   // rides on the right ear
    pinkbow: `<g transform="translate(470 150) rotate(20)"><path d="M0 0l-40-24q-8 24 0 48zM0 0l40-24q8 24 0 48z" fill="#f08aa8" ${O(6)}/><circle r="11" fill="#d96d8d" ${O(6)}/></g>`,
    blackbow: `<g transform="translate(470 150) rotate(20)"><path d="M0 0l-40-24q-8 24 0 48zM0 0l40-24q8 24 0 48z" fill="#2a2140" ${O(6)}/><circle r="11" fill="#c9a24a" ${O(6)}/></g>`,
    starclip: `<g transform="translate(468 150) rotate(15)"><path d="M0 -26l8 16 18 3-13 12 3 18-16-9-16 9 3-18-13-12 18-3z" fill="#f2c94c" ${O(6)}/></g>`,
  },
  glasses: {
    round: `<g fill="#ffffff26" ${O(7)}><circle cx="${lx}" cy="${ly}" r="44"/><circle cx="${rx}" cy="${ry}" r="44"/></g><path d="M352 232q24-14 46-20" ${O(7)} fill="none"/><path d="M266 246l-28 4M484 205l26-10" ${O(7)}/>`,
    heartg: `${heart(lx, ly)}${heart(rx, ry)}<path d="M346 238q28-16 58-24" stroke="#d14d78" stroke-width="7" fill="none"/>`,
    starg: `${starP(lx, ly)}${starP(rx, ry)}<path d="M350 234q26-14 50-20" stroke="#c9a24a" stroke-width="6" fill="none"/>`,
  },
  sweater: {
    lav: ["#c9bdf0", ""],
    stripe: ["#fdf0e2", `<path d="M322 398q80 14 162-4M326 434q76 12 152-4" stroke="#f08aa8" stroke-width="14" fill="none"/>`],
    cable: ["#f6efe2", `<path d="M362 370q14 16 0 32t0 32 0 30M440 368q-14 16 0 32t0 32 0 30" stroke="#ddd0b8" stroke-width="9" fill="none"/>`],
    xmas: ["#3f8a6a", `<path d="M324 392q80 14 160-4" stroke="#fff" stroke-width="9" stroke-dasharray="12 12" fill="none"/><path d="M400 404l26 40h-52z" fill="#9fd9b9" ${O(5)}/><circle cx="400" cy="400" r="7" fill="#f2c94c"/><path d="M330 446q70 12 140-4" stroke="#e0565b" stroke-width="11" fill="none"/>`],
    hoodie: ["#9fc9e0", `<path d="M352 352q48 30 96 0" fill="none" stroke="#7fb0cc" stroke-width="10"/><path d="M380 372v40M420 370v40" stroke="#fdf0e2" stroke-width="6"/><rect x="356" y="420" width="88" height="30" rx="12" fill="#8bbad4" ${O(5)}/>`],
  },
  scarf: {
    red: "scarf:#e0565b:#b9404a", mint: "scarf:#7cc7a5:#5aa585",
    bowtie: `<g transform="translate(398 362)"><path d="M0 0l-36-20v40zM0 0l36-20v40z" fill="#d14d78" ${O(6)}/><rect x="-10" y="-11" width="20" height="22" rx="5" fill="#f08aa8" ${O(6)}/></g>`,
  },
};
export function wearSVG(slot, id) {
  const w = WEAR[slot] && WEAR[slot][id]; if (!w) return "";
  if (slot === "sweater") return `<path d="M318 352C310 400 318 450 345 466C380 482 440 480 466 463C490 446 494 396 483 350Q400 370 318 352Z" fill="${w[0]}" ${O(7)}/>${w[1]}`;
  if (typeof w === "string" && w.startsWith("scarf:")) { const [, c, d] = w.split(":");
    return `<path d="M310 352Q400 378 490 344L494 374Q400 410 308 382Z" fill="${c}" ${O(7)}/><path d="M440 380l22 84 34-10-20-80z" fill="${c}" ${O(7)}/><path d="M448 452l40-12" stroke="${d}" stroke-width="6"/><path d="M340 372q60 16 120 0" stroke="${d}" stroke-width="5" fill="none"/>`; }
  return w;
}

/* ---------------- props & effects ---------------- */
export const BOOK = (col = "#f3a6c0") => `<g data-p="book" transform="translate(398 418)">
  <path d="M-66 -34L0 -26L66 -34L66 26L0 34L-66 26Z" fill="${col}" ${O(6)}/>
  <path d="M-58 -28L0 -20L58 -28L58 20L0 27L-58 20Z" fill="#fdf8ee" ${O(4)}/>
  <path d="M0 -20V27M-46 -14l34 4M-46 -2l34 4M12 -10l34-4M12 2l34-4" stroke="#c9bdf0" stroke-width="4"/>
  <g data-p="page"><path d="M0 -20L58 -28L58 20L0 27Z" fill="#fff" ${O(4)}/></g></g>`;
export const FX = {
  heart: c => `<path d="M0 10l-12-11a7 7 0 0 1 12-9a7 7 0 0 1 12 9z" fill="${c || "#f2557a"}" stroke="${INK}" stroke-width="3"/>`,
  note: () => `<path d="M-4 8a6 5 0 1 1 0 .1V-14l16-4v18a6 5 0 1 1 0 .1V-10l-12 3" fill="${INK}"/>`,
  star: c => `<path d="M0 -12l3.5 7.5 8 1-6 5.5 1.5 8-7-4-7 4 1.5-8-6-5.5 8-1z" fill="${c || "#f2c94c"}" stroke="${INK}" stroke-width="2.5"/>`,
  z: () => `<text font-family="Caveat,cursive" font-weight="700" font-size="34" fill="#3b2c6e" stroke="#fff" stroke-width="3" paint-order="stroke">z</text>`,
  sparkle: () => `<path d="M0 -14l3 11 11 3-11 3-3 11-3-11-11-3 11-3z" fill="#fff8c4" stroke="${INK}" stroke-width="2"/>`,
  sweat: () => `<path d="M0 -10q8 12 0 16q-8-4 0-16z" fill="#9fd9f0" stroke="${INK}" stroke-width="2.5"/>`,
  moon: () => `<path d="M6 -10a11 11 0 1 0 0 20a8 8 0 1 1 0 -20z" fill="#fdf0c4" stroke="${INK}" stroke-width="2.5"/>`,
  eggplant: () => `<text font-size="30" text-anchor="middle">🍆</text>`,
};
