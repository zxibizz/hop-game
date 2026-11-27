// Drawing: the sky, three layers behind the game (clouds, hills, the beanstalk), the platforms, stars and the frog.
// Everything behind is pale and soft, everything of the game is saturated with a dark outline: what one can stand on
// or take must never be mistaken for the backdrop. Nothing is cached yet: a frame is a few dozen shapes.
import { W, MOVE, FRAIL, GROUND, JUMP } from './core.js';

const TAU = Math.PI * 2;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// the sky by height: [height, top colour, bottom colour]
const SKY = [
  [0, [112, 190, 240], [200, 236, 255]],
  [600, [92, 168, 236], [176, 224, 255]],
  [2500, [70, 128, 220], [150, 200, 250]],
];
function skyAt(h) {
  let i = 0;
  while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
}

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

// The frog, its feet at the origin, in units (y down, so up is negative). pose: vy (up is positive), since —
// seconds since the last bounce, face — −1 or 1.
export function drawFrog(ctx, { vy = 0, since = 1, face = 1 } = {}) {
  const k = Math.exp(-since * 9), rise = clamp(vy / JUMP, -1, 1);
  const sy = 1 - 0.3 * k + 0.1 * Math.max(0, rise), sx = 1 / Math.sqrt(sy);
  const lw = 0.075;
  ctx.save();
  ctx.scale(sx * face, sy);
  ctx.lineWidth = lw; ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#256b2c';
  // back legs: stretched down while rising, tucked while falling
  const leg = 0.12 + 0.3 * Math.max(0, rise) * (1 - k);
  ctx.fillStyle = '#4cb944';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 0.42, -0.2 + leg * 0.5, 0.17, 0.2 + leg * 0.6, s * 0.35, 0, TAU);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.5, leg, 0.24, 0.1, 0, 0, TAU);
    ctx.fill(); ctx.stroke();
  }
  // body
  ctx.fillStyle = '#5fd052';
  ctx.beginPath(); ctx.ellipse(0, -0.55, 0.6, 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d7f7b0';
  ctx.beginPath(); ctx.ellipse(0.04, -0.4, 0.38, 0.3, 0, 0, TAU); ctx.fill();
  // eyes on top
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#5fd052';
    ctx.beginPath(); ctx.arc(s * 0.3, -1.0, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * 0.3, -1.0, 0.17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d2433';
    ctx.beginPath(); ctx.arc(s * 0.3 + 0.05, -1.0 - 0.05 * rise, 0.09, 0, TAU); ctx.fill();
  }
  // a smile and cheeks
  ctx.beginPath(); ctx.arc(0.06, -0.72, 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#ff9fae';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.4 + 0.04, -0.66, 0.09, 0.06, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export function createView() {
  let px = 1, ox = 0, Hp = 0, Wp = 0, cam = 0, viewH = 0;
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
  }

  // ---------- behind the game ----------
  function backdrop(ctx, g) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const [top, bottom] = skyAt(g.height);
    const sky = ctx.createLinearGradient(0, 0, 0, Hp);
    sky.addColorStop(0, rgb(top)); sky.addColorStop(1, rgb(bottom));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, Wp, Hp);
    // far: clouds, a fifth of the camera's speed
    const cy = cam * 0.2, wide = Wp / px;
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let k = Math.floor((cy - 3) / 6); k <= Math.ceil((cy + viewH + 3) / 6); k++) {
      const y = k * 6 + hash(k) * 3, x = (hash(k + 0.5) * 1.3 - 0.15) * wide, s = 1.4 + hash(k + 0.25) * 1.2;
      const sx = x * px, sy = Hp - (y - cy) * px;
      const u = s * px;
      ctx.beginPath();   // one outline: overlapping shapes of a translucent white would show their seams
      ctx.moveTo(sx - 1.6 * u, sy);
      ctx.bezierCurveTo(sx - 1.7 * u, sy - 0.6 * u, sx - 1.1 * u, sy - 0.9 * u, sx - 0.6 * u, sy - 0.7 * u);
      ctx.bezierCurveTo(sx - 0.3 * u, sy - 1.3 * u, sx + 0.7 * u, sy - 1.3 * u, sx + 0.9 * u, sy - 0.65 * u);
      ctx.bezierCurveTo(sx + 1.5 * u, sy - 0.8 * u, sx + 1.8 * u, sy - 0.3 * u, sx + 1.6 * u, sy);
      ctx.bezierCurveTo(sx + 1.5 * u, sy + 0.35 * u, sx - 1.5 * u, sy + 0.35 * u, sx - 1.6 * u, sy);
      ctx.fill();
    }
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
    for (const [width, color] of [[1.0, '#9bd6a6'], [0.55, '#b4e4b8']]) {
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
      ctx.fillStyle = '#a8dcb0';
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
  };
  function platform(ctx, p, t) {
    const [fill, edge, light] = LOOK[p.type] || LOOK.leaf, h = 0.42, since = t - p.hitAt;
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
  function hero(ctx, g) {
    const h = g.hero, pose = { vy: h.vy, since: g.t - h.landAt, face: h.face };
    for (const dx of [0, h.x < 1.2 ? W : 0, h.x > W - 1.2 ? -W : 0]) {
      if (dx === 0 && pose.drawn) continue;
      at(ctx, h.x + dx, h.y);
      drawFrog(ctx, pose);
      pose.drawn = true;
    }
  }

  // one frame; opts: best — the record line, hint — 0..1, how much of the swipe hint to show, time — for the hint
  function draw(c, g, dt, opts = {}) {
    const { ctx } = c;
    cam = g.cam;
    backdrop(ctx, g);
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
    for (const s of g.items) if (s.y > lo && s.y < hi) star(ctx, s, g.t);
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
