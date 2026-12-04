// Pip's wardrobe: clothing fitted to Pip's anatomy, split into layers that ride on body parts.
//
// Every item is a function returning pieces for these attachment layers (artwork pixel space, 760×513):
//   wingL / wingR  – sleeves, on the wing arms (move when Pip flaps or waves)
//   body           – garments fitted to the torso (clipped to Pip's real torso outline)
//   bodyTop        – things behind the head but over the garment (hood, scarf back)
//   neckFront      – in front of the chin: scarf wrap & ends, bow tie, drawstrings
//   head           – hats (move with the head)
//   face           – glasses (aligned to the eyes)
//   earR           – bows and clips (move with the ear)
// To add an item: write a function here, list it in ITEMS in pet.js with the same id and slot.

const INK = "#0d0d14";
const O = (w = 6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/* ---------- Pip's anatomy (measured from the artwork) ---------- */
export const ANATOMY = {
  // the torso inside its drawn outline (traced), and a limit that leaves the legs uncovered
  torso: "M459 318L419 338L423 352L417 355L407 353L407 341L379 347L343 347L341 353L338 346L316 343L312 362L312 379L317 398L330 419L341 430L356 440L348 438L335 428L333 430L334 443L341 455L390 455L390 453L380 450L411 452L426 449L456 434L468 423L475 413L477 415L472 421L484 425L500 439L500 380L492 373L484 372L484 390L478 408L477 405L482 388L481 360L471 333Z",
  torsoLimit: "M300 300H500V380L486 384C484 404 474 426 452 440C420 456 372 456 344 440C324 428 304 404 300 380Z",
  hem: "M316 402C330 432 372 450 412 448C448 444 472 428 482 400",   // follows the belly's lower curve
  neck: "M306 338Q392 376 478 324",                                   // under the chin
  eyes: [[311, 237], [440, 217]],
  armL: { from: [306, 340], to: [244, 300] },   // left wing arm near the shoulder
  armR: { from: [478, 340], to: [500, 272] },   // right wing arm near the shoulder
  crown: { x: 362, y: 150, tilt: -9 },          // top of the head between the ears
  earR: [452, 132],                             // base of the right ear
};

/* ---------- shared building blocks ---------- */
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
};
/** Per-character definitions: the torso clip and knit textures (ids are unique per bat). */
export function wardrobeDefs(u) {
  return `<clipPath id="torso${u}"><path d="${ANATOMY.torso}"/></clipPath><clipPath id="torsoLim${u}"><path d="${ANATOMY.torsoLimit}"/></clipPath>
   <pattern id="knit${u}" width="14" height="12" patternUnits="userSpaceOnUse"><path d="M1 2l6 7 6-7" fill="none" stroke="#000" stroke-width="2" opacity=".18"/></pattern>
   <pattern id="rib${u}" width="7" height="20" patternUnits="userSpaceOnUse"><path d="M3.5 0v20" stroke="#000" stroke-width="2.2" opacity=".2"/></pattern>
   <pattern id="fleece${u}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.4" fill="#fff" opacity=".25"/><circle cx="8" cy="8" r="1.1" fill="#000" opacity=".08"/></pattern>`;
}
/** A garment that fills the torso, with shading, texture, ribbed collar and hem. */
function torsoGarment(u, { base, trim, texture = "knit", design = "" }) {
  const dark = shade(base, -.22), light = shade(base, .25);
  return `<g clip-path="url(#torso${u})"><g clip-path="url(#torsoLim${u})">
    <rect x="290" y="300" width="220" height="170" fill="${base}"/>
    <rect x="290" y="300" width="220" height="170" fill="url(#${texture}${u})"/>
    ${design}
    <ellipse cx="476" cy="408" rx="58" ry="70" fill="${dark}" opacity=".55"/>
    <ellipse cx="344" cy="380" rx="26" ry="40" fill="${light}" opacity=".45"/>
    <path d="${ANATOMY.hem}" fill="none" stroke="${trim}" stroke-width="24"/><path d="${ANATOMY.hem}" fill="none" stroke="url(#rib${u})" stroke-width="24"/>
    <path d="M316 390C330 420 372 438 412 436C448 432 472 416 482 388" fill="none" ${O(5)}/>
    <path d="${ANATOMY.neck}" fill="none" stroke="${trim}" stroke-width="30"/><path d="${ANATOMY.neck}" fill="none" stroke="url(#rib${u})" stroke-width="30"/>
    <path d="M306 352Q392 392 478 340" fill="none" ${O(5)}/>
  </g></g>`;
}
/** A sleeve along a wing arm, ending in a cuff. */
function sleeve(arm, { base, trim, texture }, u, len = 1.12) {
  const [x1, y1] = arm.from, [x2, y2] = arm.to;
  const ex = x1 + (x2 - x1) * len, ey = y1 + (y2 - y1) * len;
  const ang = Math.atan2(ey - y1, ex - x1) * 180 / Math.PI, L = Math.hypot(ex - x1, ey - y1);
  const dark = shade(base, -.2);
  return `<g transform="translate(${x1} ${y1}) rotate(${ang})">
    <path d="M-14 -30Q${L * .5} -34 ${L} -23L${L} 23Q${L * .5} 32 -14 32Z" fill="${base}" ${O(6)}/>
    <path d="M-8 12Q${L * .5} 20 ${L - 4} 14L${L - 4} 21Q${L * .5} 28 -8 27Z" fill="${dark}" opacity=".55"/>
    <path d="M0 -20Q${L * .5} -24 ${L - 10} -16" fill="none" stroke="#fff" stroke-width="5" opacity=".25"/>
    ${texture ? `<path d="M-14 -30Q${L * .5} -34 ${L} -23L${L} 23Q${L * .5} 32 -14 32Z" fill="url(#${texture}${u})"/>` : ""}
    <rect x="${L - 16}" y="-26" width="22" height="52" rx="9" fill="${trim}" ${O(5)}/><rect x="${L - 16}" y="-26" width="22" height="52" rx="9" fill="url(#rib${u})"/>
  </g>`;
}
const sweater = (opts, extras = {}) => u => ({
  wingL: sleeve(ANATOMY.armL, opts, u), wingR: sleeve(ANATOMY.armR, opts, u),
  body: torsoGarment(u, opts) + (extras.body || ""), bodyTop: extras.bodyTop || "", neckFront: extras.neckFront || "",
});

/* ---------- sweaters ---------- */
const cables = [350, 400, 450].map(x => {
  const braid = (dx, flip) => `<path d="M${x + dx} 326${Array.from({ length: 7 }, () => `q${flip * 16} 9 0 18`).join("")}" fill="none" stroke="#cdbb97" stroke-width="10" stroke-linecap="round"/><path d="M${x + dx} 326${Array.from({ length: 7 }, () => `q${flip * 16} 9 0 18`).join("")}" fill="none" stroke="#fbf4e6" stroke-width="5" stroke-linecap="round"/>`;
  return `${braid(-8, 1)}${braid(8, -1)}<path d="M${x - 22} 326V456M${x + 22} 326V456" stroke="#d6c6a6" stroke-width="4"/>`;
}).join("") + [375, 425].map(x => Array.from({ length: 7 }, (_, i) => `<circle cx="${x + (i % 2 ? 3 : -3)}" cy="${334 + i * 18}" r="2.6" fill="#d6c6a6"/>`).join("")).join("");
const stripes = [362, 382, 402, 422].map(y => `<path d="M290 ${y}Q392 ${y + 22} 510 ${y - 14}" fill="none" stroke="#f08aa8" stroke-width="11"/>`).join("");
const xmas = `<path d="M290 362Q392 384 510 350" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="8 8"/>
  ${[330, 362, 394, 426, 458].map((x, i) => `<g transform="translate(${x} ${386 + (i % 2 ? -3 : 3) + Math.abs(x - 400) * -0.08})"><path d="M0 -16l12 20h-24z" fill="#5fae7d" stroke="#2f6b4a" stroke-width="2.5"/><rect x="-3" y="4" width="6" height="6" fill="#8a5a3a"/></g>`).join("")}
  ${[[340, 414], [380, 424], [420, 424], [458, 412]].map(([x, y]) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M-7 0h14M0 -7v14M-5 -5l10 10M5 -5l-10 10"/></g>`).join("")}
  <path d="M290 410Q392 432 510 398" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="3 7"/>`;

/* ---------- the wardrobe ---------- */
export const WARDROBE_ART = {
  sweater: {
    lav: sweater({ base: "#c4b3ef", trim: "#a995e0", texture: "knit" }),
    stripe: sweater({ base: "#fdf3e6", trim: "#f08aa8", texture: "knit", design: stripes }),
    cable: sweater({ base: "#f4ead8", trim: "#e6d9bf", texture: "knit", design: cables }),
    xmas: sweater({ base: "#c9414b", trim: "#3f8a6a", texture: "knit", design: xmas }),
    hoodie: sweater({ base: "#8fc3e6", trim: "#79b0d6", texture: "fleece" }, {
      body: `<g clip-path="url(#torsoXX)"><path d="M352 404h80q10 0 12 10l4 22q-50 14-112 0l4-22q2-10 12-10z" fill="#7fb6dc" ${O(5)}/><path d="M360 412l-4 24M424 412l4 24" stroke="#5f97bd" stroke-width="3"/></g>`,
      bodyTop: `<path d="M286 352C270 318 286 286 316 284C350 330 432 322 470 270C504 280 512 322 490 350C440 404 340 404 286 352Z" fill="#79b0d6" ${O(7)}/><path d="M304 346C330 372 440 376 478 340" fill="none" stroke="#5f97bd" stroke-width="9"/><path d="M300 330C330 358 444 360 482 326" fill="none" stroke="#5a8fb3" stroke-width="5" opacity=".7"/>`,
      neckFront: `<path d="M372 360q-4 30 2 52M412 356q6 30 2 52" fill="none" stroke="#fdf0e2" stroke-width="5"/><circle cx="374" cy="414" r="5" fill="#fdf0e2" ${O(3)}/><circle cx="414" cy="410" r="5" fill="#fdf0e2" ${O(3)}/>`,
    }),
  },
  scarf: {
    red: scarf("#d9474f"), mint: scarf("#7cc7a5"),
    bowtie: () => ({ neckFront: `<g transform="translate(394 360) rotate(-6) scale(1.35)"><path d="M0 0C-14 -16 -40 -24 -46 -14C-50 -4 -50 6 -46 16C-40 26 -14 18 0 0Z" fill="#d14d78" ${O(6)}/><path d="M0 0C14 -16 40 -24 46 -14C50 -4 50 6 46 16C40 26 14 18 0 0Z" fill="#d14d78" ${O(6)}/><path d="M-36 -6q8 6 0 14M36 -6q-8 6 0 14" fill="none" stroke="#a8335c" stroke-width="3"/><rect x="-11" y="-12" width="22" height="24" rx="7" fill="#f08aa8" ${O(6)}/></g>` }),
  },
  hat: {
    beanie: u => ({ head: hatOn(`
      <path d="M-78 18C-82 -50 -40 -86 0 -86C40 -86 82 -50 78 18Z" fill="#f08aa8" ${O(7)}/>
      <path d="M-78 18C-82 -50 -40 -86 0 -86C40 -86 82 -50 78 18Z" fill="url(#knit${u})"/>
      <path d="M-30 -78Q-40 -30 -40 14M30 -78Q40 -30 40 14M0 -86V14" fill="none" stroke="#d96d8d" stroke-width="4" opacity=".7"/>
      <path d="M40 -70C64 -50 74 -20 74 10L44 14C46 -18 46 -44 40 -70Z" fill="#d96d8d" opacity=".55"/>
      <rect x="-86" y="2" width="172" height="34" rx="16" fill="#e7799a" ${O(7)}/><rect x="-86" y="2" width="172" height="34" rx="16" fill="url(#rib${u})"/>
      <g transform="translate(0 -92)">${pompom("#fdf0e2")}</g>`) }),
    beret: () => ({ head: hatOn(`<path d="M-86 6C-96 -30 -40 -62 18 -56C76 -50 104 -20 86 4C60 22 -60 26 -86 6Z" fill="#e0565b" ${O(7)}/><path d="M-70 -8C-40 -40 40 -46 80 -16" fill="none" stroke="#c4444b" stroke-width="5"/><path d="M-80 8Q0 28 84 4" fill="none" stroke="#b33c44" stroke-width="8"/><path d="M14 -56l4 -16" ${O(7)}/>`, { dx: 6, dy: 6 }) }),
    witch: () => ({ head: hatOn(`<ellipse cx="0" cy="12" rx="128" ry="26" fill="#3b2c6e" ${O(7)}/><ellipse cx="-20" cy="6" rx="80" ry="10" fill="#4a3a86" opacity=".7"/>
      <path d="M-58 10Q-40 -60 -6 -128Q4 -148 18 -138l-10 16 22 2Q34 -50 58 10Z" fill="#3b2c6e" ${O(7)}/><path d="M20 -80Q34 -30 46 4" fill="none" stroke="#2a1f52" stroke-width="10" opacity=".6"/>
      <path d="M-56 -6Q0 8 56 -6" fill="none" stroke="#c9a24a" stroke-width="16"/><rect x="-12" y="-16" width="24" height="18" rx="3" fill="#f2c94c" ${O(5)}/><rect x="-5" y="-10" width="10" height="7" fill="#3b2c6e"/>`, { dy: -6 }) }),
    santa: () => ({ head: hatOn(`<path d="M-76 14C-78 -50 -30 -84 22 -80C66 -76 100 -40 112 4L90 18C80 -14 64 -34 44 -40C52 -14 54 4 56 18Z" fill="#e0565b" ${O(7)}/><path d="M30 -70C60 -60 84 -34 96 -6" fill="none" stroke="#c4444b" stroke-width="8"/>
      <rect x="-90" y="2" width="160" height="34" rx="17" fill="#fff" ${O(7)}/><path d="M-80 12h140" stroke="#e6e1ec" stroke-width="6"/><g transform="translate(104 12)">${pompom("#fff")}</g>`) }),
    crown: () => ({ head: hatOn(`<path d="M-62 16L-70 -54L-34 -22L0 -76L34 -22L70 -54L62 16Z" fill="#f2c94c" ${O(7)}/><path d="M-60 0H60" stroke="#d9a72e" stroke-width="8"/><path d="M-6 -60L0 -76L6 -60" fill="#fff7cc"/>
      <circle cx="0" cy="-14" r="10" fill="#f08aa8" ${O(5)}/><circle cx="-40" cy="-4" r="7" fill="#8cc3d9" ${O(4)}/><circle cx="40" cy="-4" r="7" fill="#8cc3d9" ${O(4)}/>${[-70, 0, 70].map(x => `<circle cx="${x}" cy="${x ? -56 : -78}" r="6" fill="#fff" ${O(4)}/>`).join("")}`, { dy: -2 }) }),
    grad: () => ({ head: hatOn(`<path d="M-56 14V-20H56V14Q0 30 -56 14Z" fill="#3b2c6e" ${O(7)}/><path d="M0 -70L118 -36L0 -2L-118 -36Z" fill="#3b2c6e" ${O(7)}/><path d="M0 -70L118 -36L0 -2Z" fill="#4a3a86"/><path d="M0 -70L118 -36L0 -2L-118 -36Z" fill="none" ${O(7)}/>
      <circle cx="0" cy="-36" r="7" fill="#f2c94c" ${O(4)}/><path d="M0 -36L96 -26V30" fill="none" stroke="#f2c94c" stroke-width="6"/><path d="M90 30h12l4 24h-20z" fill="#f2c94c" ${O(4)}/>`, { dy: -8 }) }),
    flowers: () => ({ head: hatOn(`<path d="M-92 14Q0 -28 92 6" fill="none" stroke="#5fa877" stroke-width="9"/>${[[-82, 10, "#f3a6c0"], [-44, -8, "#fdf0e2"], [0, -14, "#f2c94c"], [44, -8, "#c9bdf0"], [82, 4, "#f3a6c0"]].map(([x, y, c], i) => `<g transform="translate(${x} ${y}) rotate(${i * 17})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-15" rx="11" ry="15" fill="${c}" ${O(4)} transform="rotate(${a})"/>`).join("")}<circle r="8" fill="#f2b84a" ${O(4)}/></g>`).join("")}${[[-62, 16], [22, -6], [64, 12]].map(([x, y]) => `<path d="M${x} ${y}q10 -14 22 -6q-10 14 -22 6z" fill="#7cc7a5" ${O(3)}/>`).join("")}`, { dy: -10 }) }),
  },
  glasses: {
    round: () => ({ face: `<g transform="rotate(-9 376 228)">${[[311, 248], [440, 228]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - 10}" rx="44" ry="42" fill="#ffffff0d" stroke="#6b4a2a" stroke-width="9"/><ellipse cx="${x}" cy="${y - 10}" rx="44" ry="42" fill="none" stroke="${INK}" stroke-width="3" opacity=".6"/><path d="M${x - 24} ${y - 34}q14 -8 28 -2" fill="none" stroke="#fff" stroke-width="5" opacity=".7"/>`).join("")}
      <path d="M355 236q20 -16 41 0" fill="none" stroke="#6b4a2a" stroke-width="8"/><path d="M267 238l-26 -8M484 218l24 -8" stroke="#6b4a2a" stroke-width="8" stroke-linecap="round"/></g>` }),
    heartg: () => ({ face: `<g transform="rotate(-9 376 228)">${[[311, 238], [440, 218]].map(([x, y]) => `<path d="M${x} ${y + 36}C${x - 60} ${y} ${x - 50} ${y - 46} ${x} ${y - 20}C${x + 50} ${y - 46} ${x + 60} ${y} ${x} ${y + 36}Z" fill="#f08aa866" stroke="#d14d78" stroke-width="8" stroke-linejoin="round"/><path d="M${x - 30} ${y - 18}q10 -8 18 -2" fill="none" stroke="#fff" stroke-width="5" opacity=".7"/>`).join("")}
      <path d="M356 226q20 -14 40 0" fill="none" stroke="#d14d78" stroke-width="7"/><path d="M262 232l-22 -8M488 212l22 -8" stroke="#d14d78" stroke-width="7" stroke-linecap="round"/></g>` }),
    starg: () => ({ face: `<g transform="rotate(-9 376 228)">${[[311, 236], [440, 216]].map(([x, y]) => `<path d="M${x} ${y - 52}l15 31 34 5-25 24 6 34-30-16-30 16 6-34-25-24 34-5z" fill="#f2c94c66" stroke="#d9a72e" stroke-width="8" stroke-linejoin="round"/>`).join("")}
      <path d="M352 230q24 -14 48 0" fill="none" stroke="#d9a72e" stroke-width="7"/></g>` }),
  },
  bow: {
    pinkbow: () => ({ earR: bowOn("#f08aa8", "#d96d8d") }),
    blackbow: () => ({ earR: bowOn("#2e2638", "#16121c", "#c9a24a") }),
    starclip: () => ({ earR: `<g transform="translate(${ANATOMY.earR[0]} ${ANATOMY.earR[1]}) rotate(18)"><rect x="-26" y="-4" width="52" height="8" rx="4" fill="#c9bdf0" ${O(4)}/><path d="M0 -30l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z" fill="#f2c94c" ${O(6)}/><path d="M-4 -14l4 -8 3 7" fill="none" stroke="#fff7cc" stroke-width="3"/></g>` }),
  },
};
// hoodie pocket needs the per-bat clip id
const hood = WARDROBE_ART.sweater.hoodie;
WARDROBE_ART.sweater.hoodie = u => { const r = hood(u); r.body = r.body.replace("torsoXX", "torso" + u); return r; };

function hatOn(inner, { dx = 0, dy = 0, s = 1.12 } = {}) {
  const c = ANATOMY.crown;
  return `<g transform="translate(${c.x + dx} ${c.y + 20 + dy}) rotate(${c.tilt}) scale(${s})">${inner}</g>`;
}
function pompom(col) {
  return `${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<circle cx="${Math.cos(a) * 12}" cy="${Math.sin(a) * 12}" r="9" fill="${col}"/>`; }).join("")}<circle r="17" fill="${col}"/>${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<path d="M${Math.cos(a) * 17} ${Math.sin(a) * 17}l${Math.cos(a) * 5} ${Math.sin(a) * 5}" ${O(4)}/>`; }).join("")}<circle r="19" fill="none" ${O(4)} stroke-dasharray="5 4"/>`;
}
function bowOn(col, dark, knot) {
  const [x, y] = ANATOMY.earR;
  return `<g transform="translate(${x} ${y}) rotate(22)">
    <path d="M-6 6l-16 30 10 -2 4 10 12 -32zM6 6l16 30 -10 -2 -4 10 -12 -32z" fill="${dark}" ${O(5)}/>
    <path d="M0 0C-12 -22 -46 -32 -52 -16C-56 -4 -54 10 -48 18C-38 30 -12 16 0 0Z" fill="${col}" ${O(6)}/>
    <path d="M0 0C12 -22 46 -32 52 -16C56 -4 54 10 48 18C38 30 12 16 0 0Z" fill="${col}" ${O(6)}/>
    <path d="M-40 -14q10 8 2 22M40 -14q-10 8 -2 22" fill="none" stroke="${dark}" stroke-width="4"/>
    <rect x="-11" y="-12" width="22" height="24" rx="8" fill="${knot || dark}" ${O(6)}/></g>`;
}
/** A scarf: back band behind the neck, front wrap under the chin, a knot and two hanging ends. */
function scarf(col) {
  return () => {
    const d = shade(col, -.25), l = shade(col, .22);
    const fringe = (x, y, ang) => `<g transform="translate(${x} ${y}) rotate(${ang})">${[-10, -3, 4, 11].map(dx => `<path d="M${dx} 0v14" stroke="${d}" stroke-width="4" stroke-linecap="round"/>`).join("")}</g>`;
    return {
      bodyTop: `<path d="M292 330Q392 372 492 318L498 352Q392 412 288 366Z" fill="${d}" ${O(7)}/>`,
      neckFront: `
        <path d="M314 344Q392 384 470 336L474 366Q394 412 310 372Z" fill="${col}" ${O(7)}/>
        <path d="M330 356Q392 388 456 352M326 366Q392 398 460 364" fill="none" stroke="${d}" stroke-width="4" opacity=".7"/>
        <path d="M330 352Q360 368 392 372" fill="none" stroke="${l}" stroke-width="5" opacity=".8"/>
        <path d="M424 374C428 400 418 430 404 452L432 462C446 436 454 404 448 372Z" fill="${col}" ${O(6)}/>
        <path d="M432 392q-2 20 -12 44" fill="none" stroke="${d}" stroke-width="4"/>${fringe(418, 460, 25)}
        <path d="M446 372C462 392 470 416 470 440L496 434C496 408 484 384 462 364Z" fill="${d}" ${O(6)}/>
        <path d="M458 386q12 18 14 40" fill="none" stroke="${shade(col, -.4)}" stroke-width="4"/>${fringe(484, 440, -8)}
        <ellipse cx="440" cy="370" rx="20" ry="17" fill="${col}" ${O(6)}/><path d="M428 364q12 -6 22 2" fill="none" stroke="${l}" stroke-width="4"/>`,
    };
  };
}

/** Collect every equipped item's pieces into layers. */
export function dressLayers(look, u) {
  const out = { wingL: "", wingR: "", body: "", bodyTop: "", neckFront: "", head: "", face: "", earR: "" };
  for (const slot of ["sweater", "scarf", "bow", "glasses", "hat"]) {
    const fn = WARDROBE_ART[slot] && WARDROBE_ART[slot][look[slot]];
    if (!fn) continue;
    const parts = fn(u);
    for (const k in parts) out[k] += parts[k] || "";
  }
  return out;
}
