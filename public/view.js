// Drawing: the world's sky and its layers behind the game (biomes.js), the beanstalk, the platforms, stars, bonuses,
// beetles and the frog. Everything behind is pale and soft, everything of the game is saturated with a dark outline:
// what one can stand on, take or must dodge is never mistaken for the backdrop. Nothing is cached yet: a frame is a
// few dozen shapes.
import { W, MOVE, FRAIL, ONCE, MELT, ICE, MELT_T, GROUND, foeAt } from './core.js';
import { drawBackdrop, biomeOf } from './biomes.js';
import { drawHero } from './heroes.js';

const TAU = Math.PI * 2;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function pill(ctx, x, y, w, h) {   // a rounded bar, its top left corner at (x, y)
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
}
function starPath(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.48 : r;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}

// the first hero, for the icons (tools/icons.py)
export const drawFrog = (ctx, pose) => drawHero(ctx, 'frog', pose);

export function createView() {
  let px = 1, ox = 0, Hp = 0, Wp = 0, cam = 0, viewH = 0, foeLook = 'beetle', heroId = 'frog';
  const parts = [];
  const X = (u) => ox + u * px, Y = (y) => Hp - (y - cam) * px;
  const at = (ctx, x, y) => ctx.setTransform(px, 0, 0, px, X(x), Y(y));

  function layout(c, view) {
    const field = Math.min(view.w, view.h * 0.62);
    px = (field * c.dpr) / W; Wp = c.W; Hp = c.H; ox = (Wp - W * px) / 2; viewH = Hp / px;
    return { unit: field / W };   // CSS px per field unit, for the finger
  }

  function spark(x, y, n, color, speed = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.6);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, life: 0, max: 0.35 + Math.random() * 0.25, color, r: 0.07 + Math.random() * 0.07 });
    }
    if (parts.length > 160) parts.splice(0, parts.length - 160);
  }
  function onEvent(e) {
    if (e.type === 'jump') spark(e.x, e.y, 3, '#ffffff', 2.2);
    else if (e.type === 'spring') spark(e.x, e.y, 10, '#ff8a8a', 6);
    else if (e.type === 'star') spark(e.x, e.y, 8, '#ffd23f', 5);
    else if (e.type === 'break') spark(e.x, e.y, 6, '#b98050', 3);
    else if (e.type === 'bonus') spark(e.x, e.y, 14, '#ffffff', 5);
    else if (e.type === 'stomp' || e.type === 'knock') spark(e.x, e.y, 10, '#c9a0ff', 5);
    else if (e.type === 'pop' || e.type === 'save') spark(e.x, e.y + 0.6, 16, '#bfe9ff', 6);
    else if (e.type === 'hit') spark(e.x, e.y + 0.6, 10, '#ffffff', 4);
  }

  // ---------- behind the game ----------
  function backdrop(ctx, g, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const stalk = drawBackdrop({ ctx, px, Wp, Hp, cam, t });
    // hills near the ground, a third of the speed
    const base = Hp - (-2.2 - cam) * 0.35 * px;
    if (base - 4.2 * px < Hp) {
      ctx.fillStyle = '#a5dba0';
      ctx.beginPath(); ctx.ellipse(Wp * 0.22, base, Wp * 0.5, 4.2 * px, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#93d191';
      ctx.beginPath(); ctx.ellipse(Wp * 0.8, base + 0.6 * px, Wp * 0.48, 3.2 * px, 0, 0, TAU); ctx.fill();
    }
    // the beanstalk, a little over half the speed: a pale stem with heart leaves hanging down
    const f = 0.55, by = cam * f, sx = (y) => X(W / 2 + 1.7 * Math.sin(y * 0.13) + 0.6 * Math.sin(y * 0.047 + 1));
    const sY = (y) => Hp - (y - by) * px;
    const from = Math.max(-1.3, by - 1), to = by + viewH + 1;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [width, color] of [[1.0, stalk[0]], [0.55, stalk[1]]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width * px;
      ctx.beginPath();
      for (let y = from; y <= to; y += 0.5) ctx[y === from ? 'moveTo' : 'lineTo'](sx(y) + (width < 1 ? -0.12 * px : 0), sY(y));
      ctx.stroke();
    }
    for (let k = Math.max(1, Math.floor(from / 3.4)); k <= Math.ceil(to / 3.4); k++) {
      const y = k * 3.4 + hash(k) * 1.2, side = k % 2 ? 1 : -1, s = (0.9 + hash(k + 0.3) * 0.5) * px;
      ctx.save();
      ctx.translate(sx(y) + side * 0.4 * px, sY(y));
      ctx.rotate(side * (0.5 + hash(k + 0.7) * 0.4));
      ctx.fillStyle = stalk[2];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 1.4 * s, -0.9 * s, side * 2.2 * s, 0.5 * s, side * 1.3 * s, 1.5 * s);
      ctx.bezierCurveTo(side * 0.5 * s, 1.1 * s, 0, 0.6 * s, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  function ground(ctx) {
    if (cam > 1) return;
    const y = Y(0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#4fb043'; ctx.fillRect(0, y, Wp, Hp - y);
    ctx.fillStyle = '#6bcb55'; ctx.fillRect(0, y, Wp, 0.28 * px);
    ctx.fillStyle = '#3d9636';
    for (let i = 0; i * 0.9 * px < Wp; i++) {
      const x = i * 0.9 * px + hash(i) * 0.5 * px, h = (0.25 + hash(i + 0.4) * 0.25) * px;
      ctx.beginPath(); ctx.moveTo(x, y + 0.55 * px); ctx.lineTo(x + 0.12 * px, y + 0.55 * px - h); ctx.lineTo(x + 0.26 * px, y + 0.55 * px); ctx.fill();
    }
  }

  // ---------- the game ----------
  const LOOK = {
    leaf: ['#41b649', '#2a8a36', '#8be07f'],
    move: ['#35a9d6', '#1f7fb0', '#9ee0f7'],
    frail: ['#c08a56', '#94643a', '#e3b888'],
    once: ['#b98ae8', '#7d4fb8', '#e2c8ff'],
    melt: ['#ffffff', '#6f8fb8', '#ffffff'],
    ice: ['#c8f1ff', '#4f9cc8', '#ffffff'],
  };
  // a cloud to stand on: puffy on top, a bold outline (it must not pass for the clouds behind)
  function cloudPlat(ctx, w, k) {
    const n = Math.max(3, Math.round(w / 0.55)), r = w / (n * 2) + 0.12;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0.36);
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + (i + 0.5) * (w / n), cy = 0.1 - (i % 2 ? 0.05 : 0.12);
      ctx.arc(cx, cy, r, Math.PI * 1.05, Math.PI * 1.95);
    }
    ctx.lineTo(w / 2, 0.36);
    ctx.quadraticCurveTo(0, 0.5 - k * 0.1, -w / 2, 0.36);
    ctx.closePath();
  }
  function platform(ctx, p, t) {
    const [fill, edge, light] = LOOK[p.type] || LOOK.leaf, h = 0.42, since = t - p.hitAt;
    if (p.gone) {   // a leaf that held once, or a cloud that melted, puffs away
      const gone = t - (p.goneAt ?? p.hitAt);
      if (gone > 0.35) return;
      const k = gone / 0.35, w0 = p.type === MELT ? p.w * 0.75 : p.w;
      at(ctx, p.x, p.y);
      ctx.globalAlpha = 1 - k; ctx.scale(1 + k * 0.5, 1 + k * 0.5);
      pill(ctx, -w0 / 2, 0, w0, h); ctx.fillStyle = light; ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    if (p.broken) {   // two halves fall apart
      if (since > 0.6) return;
      for (const s of [-1, 1]) {
        at(ctx, p.x + s * (p.w / 4 + since * 1.5), p.y - since * since * 14);
        ctx.rotate(s * since * 3);
        ctx.globalAlpha = 1 - since / 0.6;
        pill(ctx, -p.w / 4, 0, p.w / 2, h); ctx.fillStyle = fill; ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }
    const dip = since < 0.25 ? Math.sin((since / 0.25) * Math.PI) * 0.1 : 0;   // it gives a little under the hero
    at(ctx, p.x, p.y - dip);
    if (p.type === MELT) {   // melting: it shrinks and pales, and blinks in its last moments
      const m = p.meltAt === undefined ? 0 : (t - p.meltAt) / MELT_T;
      if (m > 0.65 && Math.sin(t * 40) < 0) ctx.globalAlpha = 0.45;
      ctx.scale(1 - m * 0.25, 1 - m * 0.35);   // (its width the same as core.js widthOf)
      cloudPlat(ctx, p.w, m);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = edge; ctx.lineWidth = 0.08; ctx.lineJoin = 'round'; ctx.stroke();
      if (m > 0) {   // drips
        ctx.fillStyle = '#9fc2ea';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * p.w * 0.25, 0.5 + ((t * 2 + i) % 1) * 0.5 * m, 0.05, 0.09, 0, 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      return;
    }
    pill(ctx, -p.w / 2, 0.08, p.w, h); ctx.fillStyle = edge; ctx.fill();
    pill(ctx, -p.w / 2, 0, p.w, h - 0.06); ctx.fillStyle = fill; ctx.fill();
    ctx.fillStyle = light;
    pill(ctx, -p.w / 2 + 0.22, 0.07, p.w - 0.44, 0.08); ctx.fill();
    if (p.type === MOVE) {   // arrows at its ends
      ctx.fillStyle = '#fff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * (p.w / 2 - 0.14), 0.18); ctx.lineTo(s * (p.w / 2 - 0.34), 0.07); ctx.lineTo(s * (p.w / 2 - 0.34), 0.29);
        ctx.fill();
      }
    } else if (p.type === ICE) {   // a glassy shine and a frost edge
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 0.07; ctx.lineCap = 'round';
      for (const k of [-0.3, 0.05, 0.3]) { ctx.beginPath(); ctx.moveTo(k * p.w - 0.08, 0.3); ctx.lineTo(k * p.w + 0.1, 0.1); ctx.stroke(); }
      ctx.fillStyle = '#eafaff';
      for (let i = 0; i < 4; i++) { const x = -p.w / 2 + 0.3 + i * ((p.w - 0.6) / 3); ctx.beginPath(); ctx.moveTo(x - 0.08, 0.42); ctx.lineTo(x, 0.62); ctx.lineTo(x + 0.08, 0.42); ctx.fill(); }
    } else if (p.type === ONCE) {   // a row of dots: it holds once
      ctx.fillStyle = '#fff';
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(k * 0.32, 0.2, 0.07, 0, TAU); ctx.fill(); }
    } else if (p.type === FRAIL) {   // a crack
      ctx.strokeStyle = edge; ctx.lineWidth = 0.06; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-0.1, 0); ctx.lineTo(0.08, 0.13); ctx.lineTo(-0.08, 0.22); ctx.lineTo(0.06, 0.36); ctx.stroke();
    }
    if (p.spring !== undefined) {   // the mushroom ducks and springs back
      const s = t - (p.sprungAt ?? -9), k = s < 0.4 ? 1 - 0.45 * Math.exp(-s * 9) * Math.cos(s * 28) : 1;
      at(ctx, p.x + p.spring, p.y - dip);
      ctx.scale(1, k);
      ctx.fillStyle = '#fff4e0'; ctx.strokeStyle = '#8a2b2b'; ctx.lineWidth = 0.06;
      pill(ctx, -0.16, -0.42, 0.32, 0.5); ctx.fill();
      ctx.fillStyle = '#ef4b4b';
      ctx.beginPath(); ctx.ellipse(0, -0.42, 0.5, 0.36, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (const [dx, dy, r] of [[-0.24, -0.52, 0.08], [0.05, -0.64, 0.1], [0.28, -0.5, 0.07]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill(); }
    }
  }
  function star(ctx, s, t) {
    if (s.taken) return;
    at(ctx, s.x, s.y + Math.sin(t * 3 + s.y) * 0.08);
    ctx.rotate(Math.sin(t * 2 + s.x) * 0.2);
    starPath(ctx, 0.42);
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.strokeStyle = '#c98a00'; ctx.lineWidth = 0.07; ctx.lineJoin = 'round'; ctx.stroke();
  }

  // ---------- beetles: how they look depends on the world they hang in ----------
  function foe(ctx, f, t) {
    let [x, y] = foeAt(f, t), rot = 0, alpha = 1;
    if (f.dead) {   // knocked: it tumbles away and down
      const s = t - f.deadAt;
      if (s > 1.2) return;
      x = f.dx + f.dir * s * 4; y = f.dy + s * 3 - s * s * 14; rot = f.dir * s * 9; alpha = 1 - s / 1.2;
    }
    const kind = foeLook, flap = Math.sin(t * 30 + f.ph);
    at(ctx, x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 0.07; ctx.lineJoin = ctx.lineCap = 'round';
    if (kind === 'ufo') {
      ctx.fillStyle = 'rgba(160,255,200,.85)'; ctx.strokeStyle = '#2d6b55';
      ctx.beginPath(); ctx.ellipse(0, -0.1, 0.3, 0.3, 0, Math.PI, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b8bfd6'; ctx.strokeStyle = '#4b5470';
      ctx.beginPath(); ctx.ellipse(0, 0, 0.62, 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (let k = -1; k <= 1; k++) { ctx.fillStyle = Math.sin(t * 6 + k * 2) > 0 ? '#ff6b6b' : '#ffe08a'; ctx.beginPath(); ctx.arc(k * 0.32, 0.03, 0.06, 0, TAU); ctx.fill(); }
      angryEyes(ctx, 0, -0.18, 0.08);
    } else if (kind === 'bat') {
      ctx.fillStyle = '#5b3f86'; ctx.strokeStyle = '#2e1f4a';
      for (const sd of [-1, 1]) {
        ctx.save(); ctx.scale(sd, 1); ctx.rotate(-flap * 0.35);
        ctx.beginPath(); ctx.moveTo(0.15, -0.05); ctx.quadraticCurveTo(0.6, -0.45, 0.85, -0.05);
        ctx.quadraticCurveTo(0.7, 0, 0.62, 0.12); ctx.quadraticCurveTo(0.5, 0.02, 0.4, 0.14); ctx.quadraticCurveTo(0.3, 0.04, 0.15, 0.1); ctx.closePath();
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.22, -0.18); ctx.lineTo(-0.16, -0.42); ctx.lineTo(-0.06, -0.26); ctx.moveTo(0.22, -0.18); ctx.lineTo(0.16, -0.42); ctx.lineTo(0.06, -0.26); ctx.fill(); ctx.stroke();
      angryEyes(ctx, 0, -0.04, 0.08);
    } else if (kind === 'bird') {
      ctx.fillStyle = '#4b5a7a'; ctx.strokeStyle = '#26304a';
      ctx.save(); ctx.rotate(flap * 0.4);
      ctx.beginPath(); ctx.ellipse(-0.05, -0.25, 0.45, 0.16, -0.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.ellipse(0, 0, 0.42, 0.32, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(0.38, -0.02); ctx.lineTo(0.68, 0.06); ctx.lineTo(0.38, 0.14); ctx.closePath(); ctx.fill();
      angryEyes(ctx, 0.12, -0.08, 0.08);
    } else {   // a buzzing purple beetle
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 0.32, -0.36, 0.3, 0.14 + 0.06 * flap, sd * 0.6, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#8a4fd0'; ctx.strokeStyle = '#3d1f66';
      ctx.beginPath(); ctx.ellipse(0, 0, 0.45, 0.38, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -0.38); ctx.lineTo(0, 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.15, -0.36); ctx.lineTo(-0.28, -0.6); ctx.moveTo(0.15, -0.36); ctx.lineTo(0.28, -0.6); ctx.stroke();
      angryEyes(ctx, 0, -0.08, 0.09);
    }
    ctx.globalAlpha = 1;
  }
  function angryEyes(ctx, x, y, r) {
    for (const sd of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + sd * r * 1.5, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1d2433'; ctx.beginPath(); ctx.arc(x + sd * r * 1.3, y + r * 0.2, r * 0.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1d2433'; ctx.lineWidth = r * 0.6;
      ctx.beginPath(); ctx.moveTo(x + sd * r * 2.5, y - r * 1.3); ctx.lineTo(x + sd * r * 0.5, y - r * 0.7); ctx.stroke();
    }
  }

  // ---------- bonuses: the thing itself in a white bubble ----------
  function bonusIcon(ctx, kind, t) {
    ctx.lineWidth = 0.06; ctx.lineJoin = ctx.lineCap = 'round';
    if (kind === 'prop') {   // a cap with a propeller
      ctx.fillStyle = '#ff6b6b'; ctx.strokeStyle = '#a33';
      ctx.beginPath(); ctx.arc(0, 0.12, 0.3, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4dabf7'; ctx.beginPath(); ctx.ellipse(0, 0.12, 0.38, 0.07, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(0, -0.18); ctx.lineTo(0, -0.28); ctx.stroke();
      const c = Math.cos(t * 12);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, -0.3, 0.32 * Math.abs(c) + 0.04, 0.06, 0, 0, TAU); ctx.fill();
    } else if (kind === 'rocket') {
      ctx.save(); ctx.rotate(0.6);
      ctx.fillStyle = '#ff5c5c'; ctx.strokeStyle = '#8a1f1f';
      ctx.beginPath(); ctx.moveTo(-0.12, 0.25); ctx.lineTo(-0.24, 0.38); ctx.lineTo(-0.12, 0.05); ctx.moveTo(0.12, 0.25); ctx.lineTo(0.24, 0.38); ctx.lineTo(0.12, 0.05); ctx.fill();
      ctx.fillStyle = '#f2f4f8';
      ctx.beginPath(); ctx.moveTo(0, -0.4); ctx.quadraticCurveTo(0.2, -0.2, 0.14, 0.28); ctx.lineTo(-0.14, 0.28); ctx.quadraticCurveTo(-0.2, -0.2, 0, -0.4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4dabf7'; ctx.beginPath(); ctx.arc(0, -0.08, 0.07, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (kind === 'shield') {
      ctx.fillStyle = 'rgba(120,200,255,.45)'; ctx.strokeStyle = '#3a8fd6';
      ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-0.1, -0.12, 0.08, 0.05, -0.6, 0, TAU); ctx.fill();
    } else if (kind === 'magnet') {
      ctx.lineWidth = 0.16; ctx.lineCap = 'butt'; ctx.strokeStyle = '#e8483c';
      ctx.beginPath(); ctx.arc(0, -0.02, 0.2, Math.PI, TAU); ctx.lineTo(0.2, 0.18); ctx.moveTo(-0.2, -0.02); ctx.lineTo(-0.2, 0.18); ctx.stroke();
      ctx.strokeStyle = '#c8ced8'; ctx.beginPath(); ctx.moveTo(-0.2, 0.18); ctx.lineTo(-0.2, 0.3); ctx.moveTo(0.2, 0.18); ctx.lineTo(0.2, 0.3); ctx.stroke();
    }
  }
  function bonus(ctx, s, t) {
    if (s.taken) return;
    at(ctx, s.x, s.y + Math.sin(t * 2.5 + s.y) * 0.12);
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = 'rgba(29,36,51,.35)'; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.arc(0, 0, 0.58, 0, TAU); ctx.fill(); ctx.stroke();
    bonusIcon(ctx, s.kind, t);
  }

  // what the hero wears: drawn in the frog's own units (feet at 0, up is negative)
  function gear(ctx, g, front) {
    const h = g.hero, t = g.t;
    if (!front && h.fly === 'rocket') {   // the rocket on its back, a flame under it
      ctx.save(); ctx.translate(-0.55 * h.face, -0.7);
      ctx.fillStyle = '#ff9f43';
      const fl = 0.5 + 0.25 * Math.sin(t * 40);
      ctx.beginPath(); ctx.moveTo(-0.14, 0.35); ctx.quadraticCurveTo(0, 0.35 + fl * 1.6, 0.14, 0.35); ctx.fill();
      ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(-0.07, 0.35); ctx.quadraticCurveTo(0, 0.35 + fl, 0.07, 0.35); ctx.fill();
      ctx.scale(1.2, 1.2); bonusIcon(ctx, 'rocket', t);
      ctx.restore();
    }
    if (!front) return;
    if (h.fly === 'prop') {
      ctx.save(); ctx.translate(0, -1.32); ctx.scale(1.1, 1.1);
      ctx.fillStyle = '#ff6b6b'; ctx.strokeStyle = '#a33'; ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.arc(0, 0.12, 0.34, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(0, -0.22); ctx.lineTo(0, -0.34); ctx.stroke();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, -0.36, 0.55 * Math.abs(Math.cos(t * 25)) + 0.05, 0.07, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (t < h.magnetUntil) {   // a little magnet over its head; it blinks in its last two seconds
      const left = h.magnetUntil - t;
      if (left > 2 || Math.sin(left * 18) > 0) { ctx.save(); ctx.translate(0.55, -1.55 + Math.sin(t * 4) * 0.08); ctx.rotate(0.3); ctx.scale(0.9, 0.9); bonusIcon(ctx, 'magnet', t); ctx.restore(); }
    }
    if (h.shield) {   // the bubble around it
      const w = 1 + Math.sin(t * 5) * 0.04;
      ctx.fillStyle = 'rgba(140,210,255,.18)'; ctx.strokeStyle = 'rgba(90,170,240,.8)'; ctx.lineWidth = 0.07;
      ctx.beginPath(); ctx.ellipse(0, -0.65, 1.0 * w, 1.0 / w, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-0.45, -1.15, 0.18, 0.09, -0.7, 0, TAU); ctx.fill();
    }
  }

  function hero(ctx, g) {
    const h = g.hero, pose = { vy: h.vy, since: g.t - h.landAt, face: h.face, t: g.t };
    for (const dx of [0, h.x < 1.2 ? W : 0, h.x > W - 1.2 ? -W : 0]) {
      if (dx === 0 && pose.drawn) continue;
      at(ctx, h.x + dx, h.y);
      gear(ctx, g, false);
      drawHero(ctx, heroId, pose);
      ctx.setTransform(px, 0, 0, px, X(h.x + dx), Y(h.y));
      gear(ctx, g, true);
      pose.drawn = true;
    }
  }

  // one frame; opts: best — the record line, hint — 0..1, how much of the swipe hint to show, time — for the hint
  function draw(c, g, dt, opts = {}) {
    const { ctx } = c;
    cam = g.cam; heroId = opts.hero || 'frog';
    backdrop(ctx, g, opts.time ?? g.t);
    ground(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    if (ox > 0.5) { ctx.beginPath(); ctx.rect(ox, 0, W * px, Hp); ctx.clip(); }
    if (opts.best > 20 && opts.best > cam && opts.best < cam + viewH) {   // the record so far, as a line in the world
      const y = Y(opts.best);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(2, 0.07 * px);
      ctx.setLineDash([0.3 * px, 0.3 * px]);
      ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + W * px, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `800 ${0.55 * px}px system-ui, sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fillText(String(Math.floor(opts.best)), ox + W * px - 0.3 * px, y - 0.1 * px);
    }
    const lo = cam - 2, hi = cam + viewH + 2;
    for (const p of g.plats) if (p.type !== GROUND && p.y > lo && p.y < hi) platform(ctx, p, g.t);
    for (const s of g.items) if (s.y > lo && s.y < hi) (s.kind === 'star' || !s.kind ? star : bonus)(ctx, s, g.t);
    foeLook = biomeOf(cam + viewH / 2).foe;   // the world on the screen, the same as the backdrop's
    for (const f of g.foes) if (f.y0 > lo && f.y0 < hi + 3) foe(ctx, f, g.t);
    if (g.hero.fly === 'rocket' && Math.random() < dt * 36) spark(g.hero.x - 0.55 * g.hero.face, g.hero.y - 0.4, 1, '#ffb347', 2);   // (none in a pause: dt is 0)
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt;
      if (q.life >= q.max) { parts.splice(i, 1); continue; }
      q.vy -= 12 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      at(ctx, q.x, q.y);
      ctx.globalAlpha = 1 - q.life / q.max;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(0, 0, q.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    hero(ctx, g);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.restore();
    if (ox > 0.5) {   // a wide screen: the field is a column, the sides are dimmed
      ctx.fillStyle = 'rgba(20,50,90,.28)';
      ctx.fillRect(0, 0, ox, Hp); ctx.fillRect(ox + W * px, 0, Wp - ox - W * px, Hp);
    }
    if (opts.hint > 0) {   // a fingertip sliding left and right: how to steer
      const y = Hp - 3.2 * px, x = Wp / 2 + Math.sin(opts.time * 2.6) * 2.2 * px;
      ctx.globalAlpha = opts.hint * 0.9;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.12 * px; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(Wp / 2 + s * 2.9 * px, y - 0.35 * px); ctx.lineTo(Wp / 2 + s * 3.3 * px, y); ctx.lineTo(Wp / 2 + s * 2.9 * px, y + 0.35 * px);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(x, y, 0.5 * px, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(29,36,51,.35)'; ctx.lineWidth = 0.06 * px; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  return { layout, draw, onEvent, clear() { parts.length = 0; } };
}
