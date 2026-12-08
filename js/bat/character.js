// The bat character: a rigged cut-out puppet with independently animated parts,
// a vector face with expressions, layered wardrobe, props and effects.
//
//   const bat = new Character({ look, uid });
//   container.appendChild(bat.el);          // an SVG <g>; mount it in any SVG
//   bat.setPose("fly" | "sit" | "read" | "nap");
//   bat.play("wave"); bat.express("excited", 2000); bat.moveTo(x, y);
//
// Animation = smooth "springs" chasing target values (pose + procedural idle + clips),
// so every change eases in and out instead of snapping.
import { SIZE, PIVOT, FEET, FACE_FUR, partImg, faceSVG, BOOK, FX, EXPRESSIONS } from "./art.js";
import { dressLayers, wardrobeDefs } from "./wardrobe.js";
import { CLIPS } from "./clips.js";

const NS = "http://www.w3.org/2000/svg";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const live = new Set();
let last = 0, running = false;
function tick(t) {
  const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
  live.forEach(c => { if (c.el.isConnected && !document.hidden) c.update(dt); });
  if (live.size) requestAnimationFrame(tick); else running = false;
}
function start() { if (!running) { running = true; last = 0; requestAnimationFrame(tick); } }

// The values a pose or clip can drive. All are additive and spring-smoothed.
const PARAMS = { x: 0, y: 0, s: .2, tilt: 0, lift: 0, squash: 1, head: 0, headY: 0, wingL: 0, wingR: 0, fold: 0, earL: 0, earR: 0, lookX: 0, lookY: 0, lid: 0, page: 0 };
const POSES = {
  fly:  { fold: 0, s: .21 },
  sit:  { fold: 1, s: .17 },
  read: { fold: 1, s: .17, head: 6, lookY: .9 },
  nap:  { fold: 1, s: .17, head: 12, headY: 10, lid: 1 },
  portrait: { fold: 0, s: 1 },
};

let uidN = 0;
export class Character {
  constructor({ look = {}, pose = "fly", portrait = false } = {}) {
    this.uid = "b" + (++uidN);
    this.portrait = portrait;
    this.look = { ...look };
    this.el = document.createElementNS(NS, "g");
    this.el.setAttribute("class", "bat-char");
    this.p = { ...PARAMS }; this.v = {}; this.target = { ...PARAMS };
    this.base = "happy"; this.expr = "happy"; this.exprUntil = 0;
    this.clips = []; this.fx = []; this.time = 0;
    this.nextBlink = 1 + Math.random() * 3; this.blinkT = -1;
    this.nextLook = 1; this.lookT = [0, 0];
    this.nextTwitch = 2 + Math.random() * 4; this.twitch = null;
    this.travel = null; this.facing = 1;
    this.build();
    this.setPose(portrait ? "portrait" : pose, true);
    live.add(this); start();
  }
  destroy() { live.delete(this); this.el.remove(); }

  /* ---------- building ---------- */
  build() {
    const L = this.look, fur = FACE_FUR[L.fur] ? L.fur : "plum";
    const W = dressLayers(L, this.uid);
    // back → front: wings, body (+hood/scarf back), head (ears, fur), sweater, held prop, scarf/bow-tie front,
    // then the face (eyes, mouth, tongue), glasses and hats. The sweater sits over the chin fur, like the
    // supplied template, and the tongue hangs over the sweater. headFront moves with the head.
    this.el.innerHTML = `<g data-p="root"><defs>${wardrobeDefs(this.uid)}</defs><g data-p="rig">
      <g data-p="wingL"><g data-p="tuckL">${partImg(fur, "wingLTuck")}</g>${partImg(fur, "wingL")}<g data-p="wearWingL">${W.wingL}</g></g>
      <g data-p="wingR"><g data-p="tuckR">${partImg(fur, "wingRTuck")}</g>${partImg(fur, "wingR")}<g data-p="wearWingR">${W.wingR}</g></g>
      <g data-p="body">${partImg(fur, "body")}<g data-p="wearBodyTop">${W.bodyTop}</g></g>
      <g data-p="head">
        <g data-p="earL">${partImg(fur, "earL")}</g>
        <g data-p="earR">${partImg(fur, "earR")}<g data-p="wearEarR">${W.earR}</g></g>
        ${partImg(fur, "head")}
      </g>
      <g data-p="wearBody">${W.body}</g><g data-p="held"></g>
      <g data-p="wearNeck">${W.neckFront}</g>
      <g data-p="headFront">
        <g data-p="face"></g>
        <g data-p="wearFace">${W.face}</g>
        <g data-p="wearHead">${W.head}</g>
      </g></g>
      <g data-p="fx"></g></g>`;
    this.$ = {};
    this.el.querySelectorAll("[data-p]").forEach(n => { this.$[n.dataset.p] = n; });
    this.drawFace(this.expr, true);
    if (this.prop) this.hold(this.prop.kind, this.prop.col, true);
  }
  setLook(look) { this.look = { ...look }; this.build(); }

  drawFace(name, force) {
    if (!force && name === this.drawn) return;
    this.drawn = name;
    const col = FACE_FUR[this.look.fur] || FACE_FUR.plum;
    this.$.face.innerHTML = faceSVG(name, this.uid).replaceAll('data-fur="1"', `fill="${col}"`);
    ["pupilL", "pupilR", "lidL", "lidR", "ringL", "ringR", "shutL", "shutR", "whiteL", "whiteR", "mouth", "blush"].forEach(k => { this.$[k] = this.$.face.querySelector(`[data-p="${k}"]`); });
    this.$.pupilBase = ["L", "R"].map(s => { const n = this.$["pupil" + s]; if (!n) return null; const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(n.getAttribute("transform")); return [+m[1], +m[2]]; });
  }

  /* ---------- controls ---------- */
  setPose(name, instant) {
    this.pose = name;
    const P = { ...PARAMS, ...POSES[name] };
    ["fold", "s", "head", "headY", "lookY", "lid"].forEach(k => { this.target[k] = P[k]; if (instant) this.p[k] = P[k]; });
    this.base = name === "nap" ? "asleep" : name === "read" ? "reading" : this.base === "asleep" || this.base === "reading" ? "happy" : this.base;
    if (name !== "read") this.hold(null);
  }
  setBase(expr) { this.base = expr; }
  express(name, ms = 1800) { this.expr = name; this.exprUntil = this.time + ms / 1000; }
  play(name, opts = {}) {
    const c = CLIPS[name]; if (!c) return Promise.resolve();
    if (reduced() && !c.calm) { if (c.expr) this.express(c.expr, c.dur * 1000 + 400); return new Promise(r => setTimeout(r, 300)); }
    return new Promise(res => {
      this.clips = this.clips.filter(k => !(k.c.channel && k.c.channel === c.channel));
      this.clips.push({ c, t: 0, res, speed: opts.speed || 1 });
      if (c.expr) this.express(c.expr, (c.dur / (opts.speed || 1)) * 1000 + 300);
    });
  }
  /** Fly (or hop) to a point in the host's coordinates. `feet` = land with feet on the point. */
  moveTo(x, y, { dur, feet = false } = {}) {
    const from = [this.target.x, this.target.y];
    const dist = Math.hypot(x - from[0], y - from[1]);
    if (dist < 1) return Promise.resolve();
    if (Math.abs(x - from[0]) > 4) this.facing = x < from[0] ? -1 : 1;
    const d = dur || Math.min(2.4, .7 + dist / 160);
    return new Promise(res => { this.travel = { from, to: [x, y], t: 0, d, res, arc: Math.min(60, dist * .35) }; });
  }
  place(x, y) { this.target.x = this.p.x = x; this.target.y = this.p.y = y; }
  hold(kind, col, rebuild) {
    this.prop = kind ? { kind, col } : null;
    if (!this.$.held) return;
    this.$.held.innerHTML = kind === "book" ? BOOK(col) : "";
    this.$.book = this.$.held.querySelector('[data-p="book"]'); this.$.page = this.$.held.querySelector('[data-p="page"]');
    void rebuild;
  }
  emit(kind, n = 6, opts = {}) {
    for (let i = 0; i < n; i++) {
      const g = document.createElementNS(NS, "g");
      g.innerHTML = (FX[kind] || FX.sparkle)(opts.color);
      this.$.fx.appendChild(g);
      const ang = opts.up ? -Math.PI / 2 + (Math.random() - .5) * 1.4 : Math.random() * Math.PI * 2;
      const sp = (opts.speed || 160) * (.6 + Math.random() * .6);
      this.fx.push({ g, x: opts.x ?? 390, y: opts.y ?? 200, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (opts.up ? 40 : 60), life: opts.life || 1.6, t: -i * (opts.stagger || .08), s: 1 + Math.random() * .6, rot: (Math.random() - .5) * 60, grav: opts.grav ?? 120 });
    }
  }

  /* ---------- frame update ---------- */
  update(dt) {
    this.time += dt;
    const T = this.time, tg = this.target, rm = reduced();
    // travel along a gentle arc
    let travelling = false;
    if (this.travel) {
      const tr = this.travel; tr.t += dt / tr.d; const k = Math.min(1, tr.t), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      tg.x = tr.from[0] + (tr.to[0] - tr.from[0]) * e;
      tg.y = tr.from[1] + (tr.to[1] - tr.from[1]) * e - Math.sin(k * Math.PI) * tr.arc;
      travelling = true;
      if (k >= 1) { const r = tr.res; this.travel = null; r(); }
    }
    const flying = travelling || this.pose === "fly" || this.pose === "portrait";
    // procedural idle layer
    const add = { ...PARAMS, x: 0, y: 0, s: 0, squash: 0 };
    const breathe = Math.sin(T * (this.pose === "nap" ? 1.4 : 2.4));
    add.squash = breathe * (this.pose === "nap" ? .025 : .015);
    if (flying && !rm) {
      const f = travelling ? 9 : 4.2, amp = travelling ? 26 : 13;
      const flap = Math.sin(T * f);
      add.wingL = flap * amp; add.wingR = -flap * amp;
      add.lift = Math.sin(T * f + .9) * (travelling ? 10 : 14);
      add.tilt = (travelling ? this.facing * 8 : Math.sin(T * .7) * 3);
    } else if (!rm) {
      add.wingL = Math.sin(T * .9) * 2; add.wingR = -Math.sin(T * .9 + .4) * 2;
      add.tilt = Math.sin(T * .5) * 1.5;                 // shifting weight
    }
    add.head += Math.sin(T * .8 + 1) * (this.pose === "nap" ? 1 : 2.5);
    // blinking (skipped while asleep)
    if (T > this.nextBlink && this.base !== "asleep") { this.blinkT = 0; this.nextBlink = T + 2.2 + Math.random() * 4 + (Math.random() < .2 ? -1.8 : 0); }
    if (this.blinkT >= 0) { this.blinkT += dt; const b = this.blinkT / .16; add.lid += b < 1 ? b : Math.max(0, 2 - b); if (b >= 2) this.blinkT = -1; }
    // looking around
    if (T > this.nextLook && this.pose !== "nap" && this.pose !== "read") {
      this.lookT = Math.random() < .35 ? [0, 0] : [(Math.random() - .5) * 1.8, (Math.random() - .5) * 1.2];
      this.nextLook = T + 1.2 + Math.random() * 3.2;
    }
    add.lookX += this.lookT[0]; add.lookY += this.pose === "read" || this.pose === "nap" ? 0 : this.lookT[1];
    // ear twitches
    if (T > this.nextTwitch && !rm) { this.twitch = { side: Math.random() < .5 ? "earL" : "earR", t: 0 }; this.nextTwitch = T + 2.5 + Math.random() * 6; }
    if (this.twitch) { this.twitch.t += dt; const k = this.twitch.t / .45; add[this.twitch.side] += Math.sin(Math.min(1, k) * Math.PI * 3) * 10 * (1 - Math.min(1, k)); if (k >= 1) this.twitch = null; }
    // reading: turn a page now and then
    if (this.pose === "read" && !rm) { const ph = (T % 7) / 7; add.page = ph > .85 ? Math.sin((ph - .85) / .15 * Math.PI) : 0; }
    // clips
    this.clips = this.clips.filter(k => {
      k.t += dt * k.speed / k.c.dur; const u = Math.min(1, k.t);
      for (const [param, keys] of Object.entries(k.c.tracks)) add[param] += sample(keys, u);
      if (k.c.fx) k.c.fx.forEach(f => { if (!f.done && u >= f.at) { f.done = true; this.emit(f.kind, f.n, f); } });
      if (u >= 1) { if (k.c.fx) k.c.fx.forEach(f => f.done = false); if (k.c.wrap) this.p[k.c.wrap] -= 360; k.res(); return false; }
      return true;
    });
    // expression
    const want = T < this.exprUntil ? this.expr : this.base;
    const E = EXPRESSIONS[want] || EXPRESSIONS.happy;
    this.drawFace(want);
    if (E.lids) add.lid += E.lids;
    if (E.look) { add.lookX += E.look[0]; add.lookY += E.look[1] - (this.pose === "read" ? tg.lookY : 0); }
    // springs: every value eases toward pose + layers
    for (const k in this.p) {
      const goal = k === "x" || k === "y" || k === "s" ? tg[k] + (add[k] || 0) : k === "squash" ? 1 + add.squash + (tg.squash - 1) : (tg[k] || 0) + (add[k] || 0);
      const stiff = k === "x" || k === "y" ? 60 : k === "lid" ? 900 : k === "lookX" || k === "lookY" ? 140 : 180;
      const damp = 2 * Math.sqrt(stiff) * (k === "lid" ? 1 : .9);
      const v = this.v[k] || 0, a = stiff * (goal - this.p[k]) - damp * v;
      this.v[k] = v + a * dt; this.p[k] += this.v[k] * dt;
    }
    this.apply();
    this.updateFx(dt);
  }
  apply() {
    const p = this.p, $ = this.$;
    const [ax, ay] = this.portrait ? PIVOT.center : this.pose === "fly" || this.travel ? PIVOT.center : FEET;
    const fl = this.facing < 0 && !this.portrait ? -1 : 1;
    $.root.setAttribute("transform", this.portrait ? `translate(${-ax} ${-ay}) ` : `translate(${p.x} ${p.y - p.lift * p.s}) scale(${p.s * fl} ${p.s}) translate(${-ax} ${-ay})`);
    const [bx, by] = PIVOT.base, [cx, cy] = PIVOT.center;
    $.rig.setAttribute("transform", `${this.portrait ? `translate(0 ${-p.lift})` : ""} rotate(${p.tilt} ${cx} ${cy}) translate(${bx} ${by}) scale(${2 - p.squash} ${p.squash}) translate(${-bx} ${-by})`);
    const fold = Math.max(0, Math.min(1, p.fold));
    const [wlx, wly] = PIVOT.wingL, [wrx, wry] = PIVOT.wingR;
    $.wingL.setAttribute("transform", `translate(${18 * fold} ${10 * fold}) rotate(${p.wingL - 62 * fold} ${wlx} ${wly}) translate(${wlx} ${wly}) scale(${1 - .62 * fold} ${1 - .28 * fold}) translate(${-wlx} ${-wly})`);
    $.wingR.setAttribute("transform", `translate(${-18 * fold} ${10 * fold}) rotate(${p.wingR + 70 * fold} ${wrx} ${wry}) translate(${wrx} ${wry}) scale(${1 - .62 * fold} ${1 - .28 * fold}) translate(${-wrx} ${-wry})`);
    // the piece of wing tucked under the body closes the joint on small flaps; on wide swings it
    // would poke out past the body, so it fades away (the wing is then clearly apart anyway)
    const tuck = a => Math.max(0, Math.min(1, (30 - Math.abs(a)) / 12)).toFixed(2);
    $.tuckL.setAttribute("opacity", tuck(p.wingL)); $.tuckR.setAttribute("opacity", tuck(p.wingR));
    const [nx, ny] = PIVOT.neck;
    const headT = `translate(0 ${p.headY}) rotate(${p.head} ${nx} ${ny})`;
    $.head.setAttribute("transform", headT); $.headFront.setAttribute("transform", headT);
    $.earL.setAttribute("transform", `rotate(${p.earL} ${PIVOT.earL[0]} ${PIVOT.earL[1]})`);
    $.earR.setAttribute("transform", `rotate(${p.earR} ${PIVOT.earR[0]} ${PIVOT.earR[1]})`);
    ["L", "R"].forEach((s, i) => {
      const pb = $.pupilBase && $.pupilBase[i], pu = $["pupil" + s], lid = $["lid" + s];
      if (pu && pb) pu.setAttribute("transform", `translate(${pb[0] + Math.max(-1, Math.min(1, p.lookX)) * 7} ${pb[1] + Math.max(-1, Math.min(1, p.lookY)) * 6})`);
      if (lid) lid.setAttribute("transform", `translate(0 ${Math.max(0, Math.min(1, p.lid)) * 72})`);
      // as the lid closes the eye becomes a soft closed-eye curve (not an empty ring)
      const shut = Math.max(0, Math.min(1, (p.lid - .7) / .25)).toFixed(2);
      ["ring", "white"].forEach(n => $[n + s] && $[n + s].setAttribute("opacity", (1 - shut).toFixed(2)));
      if ($["shut" + s]) $["shut" + s].setAttribute("opacity", shut);
    });
    if ($.page) $.page.setAttribute("transform", `scale(${1 - 2 * Math.max(0, Math.min(1, p.page))} 1)`);
  }
  updateFx(dt) {
    this.fx = this.fx.filter(f => {
      f.t += dt; if (f.t < 0) { f.g.setAttribute("opacity", 0); return true; }
      f.vy += f.grav * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      const k = f.t / f.life; f.g.setAttribute("opacity", Math.max(0, 1 - Math.max(0, k - .6) / .4));
      f.g.setAttribute("transform", `translate(${f.x} ${f.y}) rotate(${f.rot * k}) scale(${f.s * 3})`);
      if (k >= 1) { f.g.remove(); return false; }
      return true;
    });
  }
  /** Where the top of the bat's head is in the host's coordinates (for speech bubbles). */
  headPoint() {
    const p = this.p, [ax, ay] = this.pose === "fly" || this.travel ? PIVOT.center : FEET;
    return [p.x + (380 - ax) * p.s, p.y - p.lift * p.s + (90 - ay) * p.s];
  }
}
function sample(keys, u) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; const k = (u - t0) / (t1 - t0); const e = k * k * (3 - 2 * k); return v0 + (v1 - v0) * e; }
  }
  return keys[keys.length - 1][1];
}
export { SIZE };
