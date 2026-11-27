// Hop's rules, with no drawing and no browser: the hero bounces by itself off every platform, the player only steers
// left and right; the field wraps around its sides; the camera only goes up, and falling below it ends the run.
// Everything is in field units (the field is W wide, the hero about one unit) and runs in fixed steps of STEP
// seconds from a seeded generator, so a run is the same on every device and can be played by a bot in the tests.
export const W = 9;
export const STEP = 1 / 120;
export const G = 40;            // gravity, units/s²
export const JUMP = 21.5;       // the speed of a bounce
export const SPRING_V = 37;     // … and of a bounce off a mushroom
export const JUMP_H = (JUMP * JUMP) / (2 * G);
export const MAX_GAP = JUMP_H * 0.85;   // the next platform of the sure path is never further up than this
export const LEAD = 8.5;        // the hero is never higher than this above the bottom of the screen
export const FOOT = 0.35;       // half of the hero's footing
export const VMAX = 22;         // how fast the hero follows the finger, units/s
const FOLLOW = 18, HOLD_REACH = 0.8, REACH = 5, CAM0 = -2.2, AHEAD = 34;
export const LEAF = 'leaf', MOVE = 'move', FRAIL = 'frail', GROUND = 'ground';

export function rng(seed) {   // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// a − b the short way around the field, in (−W/2, W/2]
export function wrapDx(a, b) {
  let d = (a - b) % W;
  if (d > W / 2) d -= W; else if (d <= -W / 2) d += W;
  return d;
}
// where a platform is at time t (a moving one swings around x0)
export const platX = (p, t) => (p.type === MOVE ? p.x0 + p.amp * Math.sin(p.ph + t * p.om) : p.x);
// how hard the world is at a height: 0 at the ground, towards 1 for ever
export const ease = (y) => y / (y + 500);

export class Game {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.rand = rng(this.seed);
    this.t = 0;
    this.cam = CAM0;        // the bottom of the screen
    this.height = 0;        // the highest the hero has been: the score
    this.stars = 0;
    this.over = false;
    this.overT = 0;
    this.steered = false;
    this.hero = { x: W / 2, y: 0, vx: 0, vy: JUMP, tx: W / 2, face: 1, landAt: 0, lastY: 0, combo: 0, hold: 0 };
    this.plats = [{ type: GROUND, x: W / 2, x0: W / 2, y: 0, w: W * 3, path: true, hitAt: -9 }];
    this.items = [];        // stars
    this.events = [];       // for the page: sounds and sparks; it empties the list every frame
    this.gen = { y: 0, x: W / 2, n: 0, pattern: 'steps', side: 1 };
    this.fill();
  }

  // ---------- the world ----------
  fill() {
    while (this.gen.y < this.cam + AHEAD) this.next();
    const low = this.cam - 4;
    while (this.plats.length && this.plats[0].y < low) this.plats.shift();
    while (this.items.length && this.items[0].y < low) this.items.shift();
  }

  // One more platform of the sure path — a leaf or a moving leaf no further up than MAX_GAP — and, between it and
  // the one before, what is there to help (spare leaves, low down) or to fool (frail leaves that break).
  next() {
    const g = this.gen, r = this.rand, d = ease(g.y), tough = Math.log2(1 + g.y / 2500);
    if (g.n % 10 === 0) {
      const pool = ['steps', 'steps'];
      if (g.y > 60) pool.push('zigzag');
      if (g.y > 150) pool.push('frails');
      if (g.y > 250) pool.push('movers');
      g.pattern = pool[Math.floor(r() * pool.length)];
    }
    const gap = g.n === 0 ? 2.6 : Math.min(MAX_GAP, lerp(2.2, 4.3, d) + r() * lerp(0.9, 0.6, d));
    const w = lerp(2.3, 1.35, d) * (0.92 + r() * 0.16);
    const y = g.y + gap, lo = w / 2, hi = W - w / 2;
    let x;
    if (g.pattern === 'zigzag') { g.side = -g.side; x = g.side < 0 ? lo + r() * 1.5 : hi - r() * 1.5; }
    else {
      x = g.x + (r() * 2 - 1) * lerp(2.6, 4.2, d);
      if (x < lo) x = 2 * lo - x;
      if (x > hi) x = 2 * hi - x;
      x = clamp(x, lo, hi);
    }
    const p = { type: LEAF, x, x0: x, y, w, path: true, hitAt: -9 };
    if (g.pattern === 'movers' || (g.y > 40 && r() < lerp(0, 0.45, d))) {
      p.type = MOVE;
      p.x0 = clamp(x, lo + 1.2, hi - 1.2);
      const room = Math.min(p.x0 - lo, hi - p.x0);
      p.amp = 1.2 + r() * (room - 1.2);
      p.om = Math.min(11 / p.amp, (0.9 + 1.5 * d + 0.5 * tough) * (0.8 + 0.4 * r()));
      p.ph = r() * Math.PI * 2;
      p.x = platX(p, this.t);
    }
    // between the two
    let help = r() < lerp(0.7, 0, Math.min(1, d * 2.5)) ? 1 : 0;
    let frail = g.y > 50 ? (g.pattern === 'frails' ? 2 : r() < lerp(0.1, 0.4, d) ? 1 : 0) : 0;
    while (help + frail > 0 && gap / (help + frail + 1) < 1.1) { if (frail) frail--; else help--; }
    const m = help + frail;
    for (let k = 1; k <= m; k++) {
      const type = k <= help ? LEAF : FRAIL, ww = type === FRAIL ? w * 0.95 : w;
      let xx = 0;
      for (let tries = 0; tries < 6; tries++) {
        xx = ww / 2 + r() * (W - ww);
        if (Math.abs(xx - g.x) > 2.2 && Math.abs(xx - p.x0) > 2.2) break;
      }
      const yy = g.y + (gap * k) / (m + 1);
      this.plats.push({ type, x: xx, x0: xx, y: yy, w: ww, path: false, hitAt: -9, broken: false });
      if (type === LEAF && r() < 0.3) this.items.push({ x: xx, y: yy + 1.7, taken: false, at: 0 });
    }
    // a mushroom throws the hero far up, along a column of stars
    if (g.y > 15 && r() < 0.08) {
      p.spring = (r() * 2 - 1) * Math.max(0, w / 2 - 0.5);
      for (let k = 0; k < 5; k++) this.items.push({ x: p.x0 + p.spring, y: y + 3 + k * 2.4, taken: false, at: 0, free: p.type === MOVE });
    } else if (r() < 0.5) this.items.push({ x: clamp(p.x0 + (r() - 0.5) * 1.2, 0.5, W - 0.5), y: y + 1.8 + r() * 1.4, taken: false, at: 0 });
    this.plats.push(p);
    g.y = y; g.x = p.x0; g.n++;
  }

  // ---------- input ----------
  // the finger moved by d units: the hero follows as fast as it can
  steer(d) {
    const h = this.hero;
    h.tx = clamp(h.tx + d, h.x - REACH, h.x + REACH);
    if (d) this.steered = true;
  }
  // a key held: −1 left, 1 right, 0 none
  hold(dir) { this.hero.hold = dir; if (dir) this.steered = true; }

  // ---------- a step ----------
  step() {
    const h = this.hero;
    if (this.over) {
      this.overT += STEP;
      h.vy -= G * STEP; h.y += h.vy * STEP;
      return;
    }
    this.t += STEP;
    for (const p of this.plats) if (p.type === MOVE) p.x = platX(p, this.t);

    if (h.hold) h.tx = h.x + h.hold * HOLD_REACH;
    h.vx = clamp((h.tx - h.x) * FOLLOW, -VMAX, VMAX);
    h.x += h.vx * STEP;
    if (h.vx > 0.5) h.face = 1; else if (h.vx < -0.5) h.face = -1;
    if (h.x < 0) { h.x += W; h.tx += W; } else if (h.x >= W) { h.x -= W; h.tx -= W; }

    const y0 = h.y;
    h.vy -= G * STEP;
    h.y += h.vy * STEP;
    if (h.vy < 0) {
      for (const p of this.plats) {
        if (p.broken || y0 < p.y || h.y >= p.y) continue;
        if (p.type !== GROUND && Math.abs(wrapDx(h.x, p.x)) > p.w / 2 + FOOT) continue;
        p.hitAt = this.t;
        if (p.type === FRAIL) {   // it breaks under the hero, with no bounce
          p.broken = true;
          this.events.push({ type: 'break', x: p.x, y: p.y, w: p.w });
          continue;
        }
        const sprung = p.spring !== undefined && Math.abs(wrapDx(h.x, p.x + p.spring)) <= 0.45 + FOOT;
        h.y = p.y;
        h.vy = sprung ? SPRING_V : JUMP;
        h.combo = p.y > h.lastY + 0.01 ? h.combo + 1 : 0;
        h.lastY = p.y; h.landAt = this.t;
        if (sprung) p.sprungAt = this.t;
        this.events.push({ type: sprung ? 'spring' : 'jump', x: h.x, y: p.y, combo: h.combo, kind: p.type });
        break;
      }
    }
    for (const s of this.items) {
      if (s.taken || Math.abs(s.y - (h.y + 0.6)) > 1 || Math.abs(wrapDx(h.x, s.x)) > 0.95) continue;
      s.taken = true; s.at = this.t; this.stars++;
      this.events.push({ type: 'star', x: s.x, y: s.y, n: this.stars });
    }

    if (h.y > this.height) this.height = h.y;
    if (h.y - LEAD > this.cam) { this.cam = h.y - LEAD; this.fill(); }
    if (h.y < this.cam - 1.5) {
      this.over = true;
      this.events.push({ type: 'fall', x: h.x, y: h.y });
    }
  }

  get score() { return Math.floor(this.height); }
}
