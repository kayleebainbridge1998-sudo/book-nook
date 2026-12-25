// The bat's artwork: cut-out body parts (from the licensed illustration), pivot points,
// a vector face with expressions, and wardrobe items attached to the right body part.
// Everything is in the illustration's own pixel space (760 × 513).

import { PARTS } from "./parts.js";
export { PARTS };
export const SIZE = [760, 513];
export const PIVOT = {            // joints the parts rotate around
  wingL: [302, 324], wingR: [484, 326], earL: [248, 200], earR: [462, 168],
  neck: [388, 338], base: [400, 488], center: [392, 300],
};
export const FEET = [400, 500];   // where the bat "stands" when perched
export const FACE_FUR = { plum: "#4d5462", cocoa: "#8e7161", midnight: "#3d3849", silver: "#b2b5c4", ginger: "#d89562", lavender: "#cac1eb", mint: "#8dc7ad", rose: "#eba2b6", golden: "#dfbc5f", galaxy: "#44448a" };
export const FUR_IDS = Object.keys(FACE_FUR);

const INK = "#0d0d14", TONGUE = "#ec6a83", BLUSH = "#f39bb0";
const O = (w = 6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const EYES = { L: [311, 237], R: [440, 217] };

export const partImg = (fur, part, { file = part, p = "" } = {}) => {
  const [x, y, w, h] = PARTS[part];
  return `<image ${p ? `data-p="${p}" ` : ""}href="img/bat/${FACE_FUR[fur] ? fur : "plum"}/${file}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
};
// A wing is two copies of the same drawing: full size, and one shrunk ahead of time for when it is
// folded (shrinking the big one that far on the fly breaks its lines into dots).
export const wingImg = (fur, side) => partImg(fur, "wing" + side, { p: "open" + side }) + partImg(fur, "wing" + side, { file: `wing${side}Fold`, p: "folded" + side });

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
   <ellipse data-p="white${side}" cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}" fill="#fff"/>
   <g clip-path="url(#ec${side}${uid})">
    <g data-p="pupil${side}" transform="translate(${cx + 5} ${cy + 4})"><ellipse rx="${pr}" ry="${pr + 2}" fill="${INK}"/>
     <circle cx="-7" cy="-10" r="${wide ? 4.5 : 7}" fill="#fff"/><circle cx="8" cy="9" r="${wide ? 2 : 3.5}" fill="#fff"/>${sparkle}${shiny}</g>
    <g data-p="lid${side}"><rect x="${cx - 40}" y="${cy - 110}" width="80" height="76" data-fur="1"/><path d="M${cx - 40} ${cy - 36}Q${cx} ${cy - 28} ${cx + 40} ${cy - 36}" fill="none" ${O(5)}/></g>
   </g>
   <ellipse data-p="ring${side}" cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}" fill="none" ${O(6)}/>
   <path data-p="shut${side}" d="M${cx - r + 4} ${cy + 4}Q${cx} ${cy + 26} ${cx + r - 4} ${cy + 4}" fill="none" ${O(7)} opacity="0"/></g>`;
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
// Pip's own tongue, cut from the illustration (tools/bat_tongue.py). It hangs out of the mouth and over
// the chin, and is drawn above any sweater (see the layer order in character.js).
const TONGUE_ART = `<image data-p="tongue" href="img/tongue.webp" x="353.9" y="278.3" width="92.1" height="78.3"/>`;
const fangs = (a, b) => `<path d="M${a[0]} ${a[1]}l7 13 6-14z" fill="#fff" ${O(3)}/><path d="M${b[0]} ${b[1]}l7 13 6-14z" fill="#fff" ${O(3)}/>`;
const MOUTHS = {
  grin: `<path d="M334 266Q388 266 442 254Q444 300 410 316Q372 328 346 300Q336 286 334 266Z" fill="${INK}"/>${fangs([350, 266], [412, 258])}${TONGUE_ART}`,
  bigGrin: `<path d="M328 258Q388 262 448 246Q452 314 410 330Q366 340 342 306Q330 288 328 258Z" fill="${INK}"/>${fangs([346, 259], [418, 250])}${TONGUE_ART}`,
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

/* Wardrobe items live in wardrobe.js (fitted to the body, layered by attachment point). */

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
  z: () => `<text font-family="Alata,DM Sans,sans-serif" font-weight="700" font-size="34" fill="#3b2c6e" stroke="#fff" stroke-width="3" paint-order="stroke">z</text>`,
  sparkle: () => `<path d="M0 -14l3 11 11 3-11 3-3 11-3-11-11-3 11-3z" fill="#fff8c4" stroke="${INK}" stroke-width="2"/>`,
  sweat: () => `<path d="M0 -10q8 12 0 16q-8-4 0-16z" fill="#9fd9f0" stroke="${INK}" stroke-width="2.5"/>`,
  moon: () => `<path d="M6 -10a11 11 0 1 0 0 20a8 8 0 1 1 0 -20z" fill="#fdf0c4" stroke="${INK}" stroke-width="2.5"/>`,
  eggplant: () => `<text font-size="30" text-anchor="middle">🍆</text>`,
};
