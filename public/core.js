// Hop's rules, with no drawing and no browser: the hero bounces by itself off every platform, the player only steers
// left and right; the field wraps around its sides; the camera only goes up, and falling below it ends the run.
// Everything is in field units (the field is W wide, the hero about one unit) and runs in fixed steps of STEP
// seconds from a seeded generator, so a run is the same on every device and can be played by a bot in the tests.
//
// The world is a sure path — platforms the hero can always climb, never more than MAX_GAP apart — with what helps
// (spare leaves low down, mushrooms, bonuses, stars) and what gets in the way (frail leaves, beetles) around it.
// A beetle hangs in a gap of the path on the far side of the field from both its ends, so the way up never has to go
// through it; landing on one from above squashes it, touching it any other way ends the run (a bubble saves once).
export const W = 9;
export const STEP = 1 / 120;
export const G = 40;            // gravity, units/s²
export const JUMP = 21.5;       // the speed of a bounce
export const SPRING_V = 37;     // … and of a bounce off a mushroom or out of the bubble
export const JUMP_H = (JUMP * JUMP) / (2 * G);
export const MAX_GAP = JUMP_H * 0.85;   // the next platform of the sure path is never further up than this
export const LEAD = 8.5;        // the hero is never higher than this above the bottom of the screen
export const FOOT = 0.35;       // half of the hero's footing
export const VMAX = 22;         // how fast the hero follows the finger, units/s
export const FOE_GAP = 2.5;     // a beetle is at least this far (plus its sway) across from the platforms near it, centre
                                // to centre: half the widest leaf, the hero's footing, half the hero and half a beetle
export const SWAY = 0.35;       // how far a beetle sways about its place
// the bonuses: flights carry the hero up at v for dur seconds through everything; the bubble saves once; the magnet
// pulls the stars in for dur seconds
export const BONUS = {
  prop: { v: 17, dur: 2.2, w: 3 },
  rocket: { v: 30, dur: 3, w: 1.5 },
  shield: { w: 3 },
  magnet: { dur: 10, w: 2.5 },
};
export const REACH_UP = JUMP_H + 2.2;   // a beetle this far above a platform can be met by a bounce off it
// A beetle at x is clear of the platforms of the path in `near` (bottom to top; a moving one is its whole swing, x0 ±
// amp): far from each, and off the short way between any two that follow each other. The way between is the same for
// every pair of points of the two (so one check of their middles holds for all) unless it can go either way round —
// then no beetle.
export function foeFits(x, near) {
  const far = FOE_GAP + SWAY;
  for (let i = 0; i < near.length; i++) {
    const q = near[i], amp = q.amp || 0;
    if (Math.abs(wrapDx(x, q.x0)) - amp < far) return false;
    if (i === 0) continue;
    const a = near[i - 1], d = wrapDx(q.x0, a.x0), along = wrapDx(x, a.x0);
    if (Math.abs(d) + amp + (a.amp || 0) >= W / 2 - 0.2) return false;
    if (Math.sign(along) === Math.sign(d) && Math.abs(along) <= Math.abs(d)) return false;
  }
  return true;
}
// how far across from its middle the hero may go off a platform by itself: a moving one's swing, ice's skid
export const reachOf = (p) => (p.type === MOVE ? p.amp : p.type === ICE ? SLIP_REACH : 0);

// A spare platform (type, x, y) too near a beetle at (fx, fy): one a bounce off it reaches the beetle from (below it,
// within REACH_UP, and not across by FOE_GAP + SWAY — a frail leaf gives no bounce), or one right next to it.
export function spareNear(type, x, y, fx, fy) {
  const dx = Math.abs(wrapDx(x, fx));
  if (type !== FRAIL && y < fy && y > fy - REACH_UP && dx < FOE_GAP + SWAY) return true;
  return Math.abs(y - fy) < 3 && dx < 2.2;
}
const FOLLOW = 18, HOLD_REACH = 0.8, REACH = 5, CAM0 = -2.2, AHEAD = 34, MAGNET_R = 5, MAGNET_V = 16;
export const LEAF = 'leaf', MOVE = 'move', FRAIL = 'frail', ONCE = 'once', MELT = 'melt', ICE = 'ice', GROUND = 'ground';
export const MELT_T = 1.4;      // a cloud melts away this long after it is first touched (a bounce takes 1.07 s up and down)
export const SLIP_V = 7;        // ice: the hero skids on along its way at up to this speed, dying away over SLIP_T
export const SLIP_T = 0.35;
export const SLIP_REACH = SLIP_V * SLIP_T;   // how far a skid carries the hero, at most
export const TILT_REACH = 0.8;  // a phone tilted all the way: the hero runs at about 14 units/s (a field in two thirds of a
                                // second; at 1.25 — full speed — it crossed the field in 0.4 s: "crazy" on an iPhone)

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
const wrapX = (x) => ((x % W) + W) % W;
// a − b the short way around the field, in (−W/2, W/2]
export function wrapDx(a, b) {
  let d = (a - b) % W;
  if (d > W / 2) d -= W; else if (d <= -W / 2) d += W;
  return d;
}
// where a platform is at time t (a moving one swings around x0)
export const platX = (p, t) => (p.type === MOVE ? p.x0 + p.amp * Math.sin(p.ph + t * p.om) : p.x);
export const foeAt = (f, t) => [wrapX(f.x0 + SWAY * Math.sin(f.ph + t * 1.7)), f.y0 + 0.15 * Math.sin(f.ph * 2 + t * 2.3)];
// how hard the world is at a height: 0 at the ground, towards 1 for ever
export const ease = (y) => y / (y + 500);
// The lean of a phone to the side, in degrees (right: positive), from its orientation beta, gamma (DeviceOrientationEvent)
// with the screen turned by `angle` (0 upright, 90 or 270 on its side, 180 upside down). From the direction of gravity
// on the device, not from gamma itself: past upright (beta beyond ±90°) iOS — like the W3C formulas — writes the same pose
// with gamma of the other sign, so "right" read as left (the owner's iPhone, 0.3.2). The angle is gravity's turn from
// the screen's "down" toward its right edge, measured against whichever is larger — the screen's down or its depth: a
// phone held up is turned like a wheel, one held flat is tipped like a tray, and either way a small turn counts in full
// (0.3.3 took how far the right edge sank instead — a phone held up and turned 10° gave a few degrees: "super slow").
// R = Rz(alpha)·Rx(beta)·Ry(gamma); gravity on the device is −(R31, R32, R33) = (cosβ·sinγ, −sinβ, −cosβ·cosγ), the
// same for either way of writing a pose.
export function leanOf(beta, gamma, angle = 0) {
  const r = Math.PI / 180, b = beta * r, g = gamma * r;
  const gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), gz = -Math.cos(b) * Math.cos(g);
  const a = ((angle % 360) + 360) % 360;
  // gravity along the screen's right and its down
  const [right, down] = a === 90 ? [-gy, gx] : a === 270 ? [gy, -gx] : a === 180 ? [-gx, gy] : [gx, -gy];
  return Math.atan2(right, Math.max(Math.abs(down), Math.abs(gz))) / r;
}
// a platform's width now: a melting cloud shrinks to three quarters (view.js draws it so)
export const widthOf = (p, t) => (p.type === MELT && p.meltAt !== undefined ? p.w * (1 - 0.25 * Math.min(1, (t - p.meltAt) / MELT_T)) : p.w);

export class Game {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.rand = rng(this.seed);
    this.t = 0;
    this.cam = CAM0;        // the bottom of the screen
    this.height = 0;        // the highest the hero has been: the score
    this.stars = 0;
    this.squashed = 0;
    this.over = false;
    this.overT = 0;
    this.steered = false;
    this.hero = { x: W / 2, y: 0, vx: 0, vy: JUMP, tx: W / 2, face: 1, landAt: 0, lastY: 0, combo: 0, hold: 0,
      fly: null, flyUntil: 0, flyAt: 0, shield: false, magnetUntil: 0, safeUntil: 0, slip: 0, tilt: null };
    this.plats = [{ type: GROUND, x: W / 2, x0: W / 2, y: 0, w: W * 3, path: true, hitAt: -9 }];
    this.items = [];        // stars and bonuses
    this.foes = [];
    this.events = [];       // for the page: sounds and sparks; it empties the list every frame
    this.gen = { y: 0, x: W / 2, n: 0, type: GROUND, pattern: 'steps', side: 1, nextBonus: 40, lastBonus: null, noFoe: 0, recent: [] };
    this.fill();
  }

  // ---------- the world ----------
  fill() {
    while (this.gen.y < this.cam + AHEAD) this.next();
    const low = this.cam - 4;
    while (this.plats.length && this.plats[0].y < low) this.plats.shift();
    if (this.items.some((s) => s.y < low)) this.items = this.items.filter((s) => s.y >= low);   // (not in height order)
    while (this.foes.length && this.foes[0].y0 < low) this.foes.shift();
  }

  // One more platform of the sure path — a leaf, a moving leaf, a leaf that holds once, a cloud or ice, no further up than MAX_GAP —
  // and, between it and the one before, what is there to help (spare leaves, low down) or to fool (frail leaves that
  // break) or to dodge (a beetle).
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
    } else if (g.y > 400 && r() < lerp(0, 0.3, d)) p.type = ICE;
    else if (g.y > 200 && r() < lerp(0, 0.35, d)) p.type = MELT;
    else if (g.y > 90 && r() < lerp(0, 0.4, d)) p.type = ONCE;
    // a beetle in the gap, where the way up never goes near it: far across from every platform of the path it can be
    // reached from (a bounce off any of them reaches its height) and off the short way between any two of them that
    // follow each other (see foeFits)
    let foe = null;
    if (g.y > 110 && g.n > 2 && g.y > g.noFoe && r() < lerp(0.25, 0.9, d)) {
      const fy = g.y + gap * (0.42 + r() * 0.16);
      const near = g.recent.filter((q) => q.y > fy - REACH_UP).concat([{ x0: p.x0, y, amp: reachOf(p) }]);
      const tries = [wrapX(g.x + wrapDx(p.x0, g.x) / 2 + W / 2)];
      for (let k = 0; k < 8; k++) tries.push(r() * W);
      const fx = tries.find((x) => foeFits(x, near));
      if (fx !== undefined && !this.plats.some((q) => !q.path && spareNear(q.type, q.x0, q.y, fx, fy))) {
        foe = { x0: fx, y0: fy, ph: r() * Math.PI * 2, dead: false, deadAt: 0, dir: 1 };
        this.foes.push(foe);
      }
    }
    // between the two
    let help = r() < lerp(0.7, 0, Math.min(1, d * 2.5)) ? 1 : 0;
    let frail = g.y > 50 ? (g.pattern === 'frails' ? 2 : r() < lerp(0.1, 0.4, d) ? 1 : 0) : 0;
    while (help + frail > 0 && gap / (help + frail + 1) < 1.1) { if (frail) frail--; else help--; }
    const m = help + frail;
    for (let k = 1; k <= m; k++) {
      const type = k <= help ? LEAF : FRAIL, ww = type === FRAIL ? w * 0.95 : w;
      const yy = g.y + (gap * k) / (m + 1);
      let xx = 0;
      for (let tries = 0; tries < 8; tries++) {
        xx = ww / 2 + r() * (W - ww);
        if (Math.abs(xx - g.x) > 2.2 && Math.abs(xx - p.x0) > 2.2 && !this.nearFoe(type, xx, yy)) break;
      }
      if (this.nearFoe(type, xx, yy)) continue;   // no room for it
      this.plats.push({ type, x: xx, x0: xx, y: yy, w: ww, path: false, hitAt: -9, broken: false });
      if (type === LEAF && r() < 0.3) this.items.push({ kind: 'star', x: xx, y: yy + 1.7, taken: false, at: 0 });
    }
    // a mushroom throws the hero far up, along a column of stars (and no beetles up there for a while)
    if (g.y > 15 && p.type === LEAF && r() < 0.08) {
      p.spring = (r() * 2 - 1) * Math.max(0, w / 2 - 0.5);
      for (let k = 0; k < 5; k++) this.items.push({ kind: 'star', x: p.x0 + p.spring, y: y + 3 + k * 2.4, taken: false, at: 0 });
      g.noFoe = y + 22;
    } else if (y >= g.nextBonus) {   // a bonus over the platform, never the same twice running
      const kinds = Object.keys(BONUS).filter((k) => k !== g.lastBonus);
      let pick = r() * kinds.reduce((s, k) => s + BONUS[k].w, 0), kind = kinds[0];
      for (const k of kinds) { pick -= BONUS[k].w; if (pick < 0) { kind = k; break; } }
      this.items.push({ kind, x: p.x0, y: y + 1.7, taken: false, at: 0 });
      g.lastBonus = kind; g.nextBonus = y + 70 + r() * 90;
    } else if (r() < 0.5) this.items.push({ kind: 'star', x: clamp(p.x0 + (r() - 0.5) * 1.2, 0.5, W - 0.5), y: y + 1.8 + r() * 1.4, taken: false, at: 0 });
    this.plats.push(p);
    g.recent.push({ x0: p.x0, y, amp: reachOf(p) });
    if (g.recent.length > 6) g.recent.shift();
    g.y = y; g.x = p.x0; g.type = p.type; g.n++;
  }

  nearFoe(type, x, y) {
    for (let i = this.foes.length - 1; i >= 0 && this.foes[i].y0 > y - 4; i--) if (spareNear(type, x, y, this.foes[i].x0, this.foes[i].y0)) return true;
    return false;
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
    const t = this.t;
    for (const p of this.plats) {
      if (p.type === MOVE) p.x = platX(p, t);
      else if (p.type === MELT && p.meltAt !== undefined && !p.gone && t - p.meltAt >= MELT_T) { p.gone = true; p.goneAt = t; }
    }

    if (h.hold) h.tx = h.x + h.hold * HOLD_REACH;
    else if (h.tilt !== null) h.tx = h.x + h.tilt * TILT_REACH;
    h.vx = clamp((h.tx - h.x) * FOLLOW, -VMAX, VMAX);
    h.x += h.vx * STEP;
    if (h.slip) {   // skidding off ice: the finger's aim moves along with it
      h.x += h.slip * STEP; h.tx += h.slip * STEP;
      h.slip *= Math.exp(-STEP / SLIP_T);
      if (Math.abs(h.slip) < 0.05) h.slip = 0;
    }
    if (h.vx > 0.5) h.face = 1; else if (h.vx < -0.5) h.face = -1;
    if (h.x < 0) { h.x += W; h.tx += W; } else if (h.x >= W) { h.x -= W; h.tx -= W; }

    if (h.fly && t >= h.flyUntil) {
      h.fly = null; h.vy = Math.min(h.vy, JUMP); h.safeUntil = t + 0.6;
      this.events.push({ type: 'flyEnd', x: h.x, y: h.y });
    }
    const y0 = h.y;
    if (h.fly) {
      h.vy = BONUS[h.fly].v;
      h.y += h.vy * STEP;
    } else {
      h.vy -= G * STEP;
      h.y += h.vy * STEP;
    }
    if (!h.fly && h.vy < 0) {
      for (const p of this.plats) {
        if (p.broken || p.gone || y0 < p.y || h.y >= p.y) continue;
        if (p.type !== GROUND && Math.abs(wrapDx(h.x, p.x)) > widthOf(p, t) / 2 + FOOT) continue;
        p.hitAt = t;
        if (p.type === FRAIL) {   // it breaks under the hero, with no bounce
          p.broken = true;
          this.events.push({ type: 'break', x: p.x, y: p.y, w: p.w });
          continue;
        }
        const sprung = p.spring !== undefined && Math.abs(wrapDx(h.x, p.x + p.spring)) <= 0.45 + FOOT;
        h.y = p.y;
        h.vy = sprung ? SPRING_V : JUMP;
        h.combo = p.y > h.lastY + 0.01 ? h.combo + 1 : 0;
        h.lastY = p.y; h.landAt = t;
        if (sprung) p.sprungAt = t;
        if (p.type === ONCE) { p.gone = true; p.goneAt = t; }   // it holds once, then it is gone
        else if (p.type === MELT && p.meltAt === undefined) p.meltAt = t;   // it starts melting
        else if (p.type === ICE) {   // the hero skids on the way it was going (or the way it faces)
          const dir = Math.abs(h.vx) > 1 ? Math.sign(h.vx) : h.face;
          h.slip = dir * Math.min(SLIP_V, Math.max(SLIP_V * 0.6, Math.abs(h.vx) * 0.5));
        }
        this.events.push({ type: sprung ? 'spring' : 'jump', x: h.x, y: p.y, combo: h.combo, kind: p.type });
        break;
      }
    }

    // stars and bonuses
    const magnet = t < h.magnetUntil, hc = h.y + 0.6;
    for (const s of this.items) {
      if (s.taken) continue;
      if (magnet && s.kind === 'star') {
        const dx = wrapDx(h.x, s.x), dy = hc - s.y, dist = Math.hypot(dx, dy);
        if (dist < MAGNET_R && dist > 0.01) { const k = Math.min(1, (MAGNET_V * STEP) / dist); s.x = wrapX(s.x + dx * k); s.y += dy * k; }
      }
      if (Math.abs(s.y - hc) > 1 || Math.abs(wrapDx(h.x, s.x)) > 0.95) continue;
      s.taken = true; s.at = t;
      if (s.kind === 'star') { this.stars++; this.events.push({ type: 'star', x: s.x, y: s.y, n: this.stars }); continue; }
      const b = BONUS[s.kind];
      if (b.v) { h.fly = s.kind; h.flyUntil = t + b.dur; h.flyAt = t; }
      else if (s.kind === 'shield') h.shield = true;
      else if (s.kind === 'magnet') h.magnetUntil = t + b.dur;
      this.events.push({ type: 'bonus', kind: s.kind, x: s.x, y: s.y });
    }

    // beetles
    for (const f of this.foes) {
      if (f.dead) continue;
      const [fx, fy] = foeAt(f, t);
      const dx = wrapDx(h.x, fx);
      if (Math.abs(dx) > 0.95 || Math.abs(hc - fy) > 1.1) continue;
      if (h.fly) { this.knock(f, dx, 'knock'); continue; }
      if (t < h.safeUntil) continue;
      if (h.vy < 0 && y0 > fy - 0.15) {   // from above: squashed, and a bounce off it
        this.knock(f, dx, 'stomp');
        h.vy = JUMP; h.landAt = t;
        h.combo = fy > h.lastY + 0.01 ? h.combo + 1 : 0; h.lastY = fy;
        this.squashed++;
        continue;
      }
      if (h.shield) {
        h.shield = false; h.safeUntil = t + 0.8; h.vy = Math.max(h.vy, JUMP * 0.7);
        this.knock(f, dx, 'pop');
        continue;
      }
      this.over = true; h.vy = 7;
      this.events.push({ type: 'hit', x: h.x, y: h.y });
      return;
    }

    if (h.y > this.height) this.height = h.y;
    if (h.y - LEAD > this.cam) { this.cam = h.y - LEAD; this.fill(); }
    if (h.y < this.cam - 1.5) {
      if (h.shield) {   // the bubble bounces the hero back up from the bottom of the screen
        h.shield = false; h.y = this.cam - 1.5; h.vy = SPRING_V; h.safeUntil = t + 0.8;
        this.events.push({ type: 'save', x: h.x, y: h.y });
      } else {
        this.over = true;
        this.events.push({ type: 'fall', x: h.x, y: h.y });
      }
    }
  }

  knock(f, dx, type) {
    const [fx, fy] = foeAt(f, this.t);
    f.dead = true; f.deadAt = this.t; f.dir = dx > 0 ? -1 : 1; f.dx = fx; f.dy = fy;
    this.events.push({ type, x: fx, y: fy });
  }

  get score() { return Math.floor(this.height); }
}
