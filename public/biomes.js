// The worlds the beanstalk climbs through, one every SPAN of height: a sky and two layers behind the game, each
// moving slower than the camera (far, mid), and the beanstalk's own colours (the third, nearest layer). The last one
// never ends. Between two worlds everything is blended over the last BLEND of the lower one.
//
// Rules of the backdrop (see the notes at the top of view.js): pale and soft, no flat bars (they would read as
// platforms), no yellow five-pointed stars or round things in bubbles (they would read as stars and bonuses).
// To add a world: one more entry here, nothing else counts them.
export const SPAN = 120, BLEND = 30;

const TAU = Math.PI * 2;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// Things scattered over a layer that moves at `speed` of the camera: about `per` in every `cell` of its height,
// anywhere across the screen. fn(sx, sy, n) gets screen pixels and a number of its own for the thing.
function scatter(e, speed, cell, per, fn, drift = 0) {
  const lc = e.cam * speed + drift, top = lc + e.Hp / e.px, wide = e.Wp / e.px;
  for (let k = Math.floor((lc - 6) / cell); k <= Math.ceil((top + 6) / cell); k++) {
    for (let j = 0; j < per; j++) {
      const n = k * 7.13 + j * 1.71;
      const y = (k + hash(n)) * cell, x = (hash(n + 0.37) * 1.2 - 0.1) * wide;
      fn(x * e.px, e.Hp - (y - lc) * e.px, n);
    }
  }
}

// the screen y of one big far thing of a world: `vis` of the screen's height up when the camera is `off` into the
// world, drifting down by `speed` of the camera's climb
const fixedY = (e, off, speed, vis) => e.Hp - ((e.base + off - e.cam) * speed + vis * (e.Hp / e.px)) * e.px;

function cloud(ctx, sx, sy, u) {   // one outline: overlapping shapes of a translucent colour would show their seams
  ctx.beginPath();
  ctx.moveTo(sx - 1.6 * u, sy);
  ctx.bezierCurveTo(sx - 1.7 * u, sy - 0.6 * u, sx - 1.1 * u, sy - 0.9 * u, sx - 0.6 * u, sy - 0.7 * u);
  ctx.bezierCurveTo(sx - 0.3 * u, sy - 1.3 * u, sx + 0.7 * u, sy - 1.3 * u, sx + 0.9 * u, sy - 0.65 * u);
  ctx.bezierCurveTo(sx + 1.5 * u, sy - 0.8 * u, sx + 1.8 * u, sy - 0.3 * u, sx + 1.6 * u, sy);
  ctx.bezierCurveTo(sx + 1.5 * u, sy + 0.35 * u, sx - 1.5 * u, sy + 0.35 * u, sx - 1.6 * u, sy);
  ctx.fill();
}
const clouds = (speed, cell, color, size, per = 1) => (e) => {
  e.ctx.fillStyle = color;
  scatter(e, speed, cell, per, (sx, sy, n) => cloud(e.ctx, sx, sy, (size + hash(n + 0.2) * size * 0.8) * e.px));
};
function dots(e, speed, cell, per, color, r0, r1, twinkle = 0) {   // tiny far lights: never star-shaped, never yellow
  const { ctx, px } = e;
  ctx.fillStyle = color;
  scatter(e, speed, cell, per, (sx, sy, n) => {
    const r = (r0 + hash(n + 0.6) * (r1 - r0)) * px;
    ctx.globalAlpha = e.a * (twinkle ? 0.55 + 0.45 * Math.sin(e.t * twinkle * (0.6 + hash(n)) + n) : 1);
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  });
  ctx.globalAlpha = e.a;
}

// ---------- the layers ----------
function kites(e) {   // little kites in the far wind, each on its string, swaying
  const { ctx, px } = e;
  scatter(e, 0.3, 26, 1, (sx, sy, n) => {
    const s = (0.55 + hash(n + 0.1) * 0.3) * px, a = Math.sin(e.t * 1.3 + n) * 0.2;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
    ctx.fillStyle = ['#ffd6d6', '#d6e8ff', '#e6ffd6', '#f1dcff'][Math.floor(hash(n + 0.9) * 4)];
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s * 1.3); ctx.lineTo(-s * 0.7, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.05 * px;
    ctx.beginPath(); ctx.moveTo(0, s * 1.3);
    for (let i = 1; i <= 6; i++) ctx.lineTo(Math.sin(e.t * 2 + i + n) * 0.25 * px, s * 1.3 + i * 0.45 * px);
    ctx.stroke();
    ctx.restore();
  });
}
function crowns(e) {   // tree tops at the sides, far away
  const { ctx, px, Wp } = e;
  scatter(e, 0.14, 9, 2, (sx, sy, n) => {
    const left = hash(n + 0.8) < 0.5, x = left ? hash(n + 0.4) * 2.2 * px : Wp - hash(n + 0.4) * 2.2 * px, r = (1.6 + hash(n) * 1.4) * px;
    ctx.fillStyle = hash(n + 0.3) < 0.5 ? '#b9dfb5' : '#c7e6bf';
    ctx.beginPath();
    ctx.arc(x, sy, r, 0, TAU); ctx.arc(x + (left ? 0.9 : -0.9) * r, sy + 0.3 * r, r * 0.75, 0, TAU); ctx.arc(x, sy - 0.8 * r, r * 0.7, 0, TAU);
    ctx.fill();
  });
}
function fallingLeaves(e) {   // a few pale leaves drifting down
  const { ctx, px } = e;
  ctx.fillStyle = '#e9f2c7';
  scatter(e, 0.32, 7, 1, (sx, sy, n) => {
    const s = (0.22 + hash(n) * 0.12) * px, x = sx + Math.sin(e.t * 0.9 + n) * 0.8 * px;
    ctx.save(); ctx.translate(x, sy); ctx.rotate(e.t * (0.6 + hash(n + 0.5)) + n);
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * 0.7, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }, -e.t * 0.9);
}
function rainbow(e) {   // one wide rainbow far away, low in the world of clouds
  const { ctx, px, Wp } = e, y = fixedY(e, 20, 0.1, 0.25);
  if (y < -10 * px || y > e.Hp + 14 * px) return;
  const r0 = Math.max(Wp, 9 * px) * 0.55;
  ['#ffc4c4', '#ffe2b8', '#fff4b8', '#cfeec4', '#c4dcff', '#dccbff'].forEach((c, i) => {
    ctx.strokeStyle = c; ctx.lineWidth = 0.45 * px;
    ctx.beginPath(); ctx.arc(Wp * 0.5, y + 6 * px, r0 - i * 0.45 * px, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  });
}
function sun(e) {   // a low sun far away in the sunset
  const { ctx, px, Wp } = e, y = fixedY(e, 40, 0.06, 0.45);
  if (y < -8 * px || y > e.Hp + 8 * px) return;
  const g = ctx.createRadialGradient(Wp * 0.7, y, 0, Wp * 0.7, y, 6 * px);
  g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(0.35, 'rgba(255,214,170,.6)'); g.addColorStop(1, 'rgba(255,190,150,0)');
  ctx.fillStyle = g; ctx.fillRect(Wp * 0.7 - 6 * px, y - 6 * px, 12 * px, 12 * px);
}
function birds(e) {   // flocks of far birds, flapping
  const { ctx, px } = e;
  ctx.strokeStyle = 'rgba(120,70,110,.45)'; ctx.lineWidth = 0.08 * px; ctx.lineCap = 'round';
  scatter(e, 0.28, 16, 1, (sx, sy, n) => {
    const x0 = sx + ((e.t * 0.8 + n * 3) % 14 - 7) * px;
    for (let i = 0; i < 4; i++) {
      const x = x0 + (i % 2 ? 0.8 : 0) * px + i * 0.7 * px, y = sy + (i % 2 ? 0.5 : 0) * px, s = 0.32 * px, f = Math.sin(e.t * 7 + i + n) * 0.6;
      ctx.beginPath(); ctx.moveTo(x - s, y - s * f); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.2, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.2, x + s, y - s * f); ctx.stroke();
    }
  });
}
function hearts(e) {   // pale hearts floating up in the sweet world
  const { ctx, px } = e;
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  scatter(e, 0.3, 8, 1, (sx, sy, n) => {
    const s = (0.35 + hash(n) * 0.3) * px, x = sx + Math.sin(e.t * 0.8 + n) * 0.5 * px;
    ctx.beginPath();
    ctx.moveTo(x, sy + s);
    ctx.bezierCurveTo(x - s * 1.6, sy - s * 0.2, x - s * 0.7, sy - s * 1.4, x, sy - s * 0.5);
    ctx.bezierCurveTo(x + s * 0.7, sy - s * 1.4, x + s * 1.6, sy - s * 0.2, x, sy + s);
    ctx.fill();
  }, e.t * 0.5);
}
function swirls(e) {   // far lollipop swirls
  const { ctx, px } = e;
  ctx.lineWidth = 0.18 * px; ctx.lineCap = 'round';
  scatter(e, 0.12, 14, 1, (sx, sy, n) => {
    ctx.strokeStyle = hash(n + 0.2) < 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(255,200,230,.55)';
    const r = (0.9 + hash(n) * 0.8) * px, rot = e.t * 0.2 + n;
    ctx.beginPath();
    for (let a = 0; a < TAU * 2.2; a += 0.25) { const rr = (r * a) / (TAU * 2.2); ctx[a ? 'lineTo' : 'moveTo'](sx + Math.cos(a + rot) * rr, sy + Math.sin(a + rot) * rr); }
    ctx.stroke();
  });
}
function moon(e) {
  const { ctx, px, Wp } = e, y = fixedY(e, 40, 0.05, 0.72);
  if (y < -4 * px || y > e.Hp + 4 * px) return;
  ctx.fillStyle = 'rgba(240,240,255,.85)';
  ctx.beginPath(); ctx.arc(Wp * 0.25, y, 1.6 * px, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(200,205,235,.6)';
  for (const [dx, dy, r] of [[-0.5, -0.3, 0.35], [0.4, 0.5, 0.25], [0.3, -0.6, 0.18]]) { ctx.beginPath(); ctx.arc(Wp * 0.25 + dx * px, y + dy * px, r * px, 0, TAU); ctx.fill(); }
}
function aurora(e) {   // slow ribbons of light, far away
  const { ctx, px, Wp } = e;
  scatter(e, 0.1, 22, 1, (sx, sy, n) => {
    const g = ctx.createLinearGradient(0, sy - 3 * px, 0, sy + 3 * px);
    const c = hash(n + 0.4) < 0.5 ? '120,255,200' : '190,150,255';
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.5, `rgba(${c},.35)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let x = 0; x <= Wp + 10; x += Wp / 16) ctx[x ? 'lineTo' : 'moveTo'](x, sy - 2.5 * px + Math.sin(x / px * 0.5 + e.t * 0.4 + n) * px);
    for (let x = Wp + 10; x >= -10; x -= Wp / 16) ctx.lineTo(x, sy + 2.5 * px + Math.sin(x / px * 0.45 + e.t * 0.35 + n + 1) * px);
    ctx.closePath(); ctx.fill();
  });
}
function snow(e) {
  const { ctx, px } = e;
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  scatter(e, 0.35, 3, 2, (sx, sy, n) => {
    ctx.beginPath(); ctx.arc(sx + Math.sin(e.t + n) * 0.6 * px, sy, (0.06 + hash(n) * 0.07) * px, 0, TAU); ctx.fill();
  }, -e.t * 1.2);
}
function planets(e) {   // big pale planets drifting by
  const { ctx, px } = e;
  scatter(e, 0.22, 34, 1, (sx, sy, n) => {
    const r = (1.6 + hash(n) * 1.6) * px, hue = ['200,170,255', '170,220,255', '255,190,210', '190,240,210'][Math.floor(hash(n + 0.3) * 4)];
    ctx.fillStyle = `rgba(${hue},.5)`;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - r * 0.3, r * 0.55, 0, TAU); ctx.fill();
    if (hash(n + 0.7) < 0.5) {
      ctx.strokeStyle = `rgba(${hue},.55)`; ctx.lineWidth = 0.18 * px;
      ctx.beginPath(); ctx.ellipse(sx, sy, r * 1.7, r * 0.45, -0.3, 0, TAU); ctx.stroke();
    }
  });
}
function nebula(e) {
  const { ctx, px } = e;
  scatter(e, 0.08, 30, 1, (sx, sy, n) => {
    const r = (5 + hash(n) * 4) * px, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    const c = hash(n + 0.5) < 0.5 ? '170,90,220' : '80,140,230';
    g.addColorStop(0, `rgba(${c},.28)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  });
}

// sky: [top, bottom]; stalk: [stem, stem light, leaf]; foe: how the beetles look here
export const BIOMES = [
  { id: 'meadow', sky: [[112, 190, 240], [200, 236, 255]], stalk: ['#9bd6a6', '#b4e4b8', '#a8dcb0'], foe: 'beetle',
    far: clouds(0.12, 7, 'rgba(255,255,255,.55)', 1.4), mid: kites },
  { id: 'forest', sky: [[110, 196, 200], [214, 242, 220]], stalk: ['#8ccf9a', '#a6dcae', '#9ad4a2'], foe: 'beetle',
    far: crowns, mid: fallingLeaves },
  { id: 'clouds', sky: [[140, 196, 246], [236, 246, 255]], stalk: ['#a3d8b4', '#bfe6c8', '#b2dfbc'], foe: 'bird',
    far: (e) => { rainbow(e); clouds(0.1, 6, 'rgba(255,255,255,.6)', 1.8)(e); }, mid: clouds(0.3, 9, 'rgba(255,255,255,.75)', 2.2) },
  { id: 'sunset', sky: [[250, 140, 130], [255, 214, 160]], stalk: ['#a8c98e', '#c0d9a4', '#b4d198'], foe: 'bird',
    far: (e) => { sun(e); clouds(0.1, 8, 'rgba(255,200,200,.5)', 1.6)(e); }, mid: birds },
  { id: 'candy', sky: [[240, 150, 205], [255, 220, 238]], stalk: ['#a9dcb0', '#c4e8c4', '#b8e2bc'], foe: 'beetle',
    far: (e) => { swirls(e); clouds(0.1, 9, 'rgba(255,240,250,.6)', 1.6)(e); }, mid: hearts },
  { id: 'night', sky: [[26, 36, 90], [70, 76, 150]], stalk: ['#4f8f7a', '#62a08a', '#5a9884'], foe: 'bat',
    far: (e) => { dots(e, 0.05, 2.5, 1, '#e8ecff', 0.04, 0.09, 1.5); moon(e); }, mid: clouds(0.28, 12, 'rgba(150,160,220,.25)', 2) },
  { id: 'aurora', sky: [[14, 40, 66], [36, 86, 118]], stalk: ['#4f9686', '#64a897', '#5aa090'], foe: 'bat',
    far: (e) => { dots(e, 0.05, 3, 1, '#e8fff8', 0.04, 0.08, 1); aurora(e); }, mid: snow },
  { id: 'space', sky: [[12, 10, 32], [38, 26, 76]], stalk: ['#5b8f8a', '#6fa29c', '#679a94'], foe: 'ufo',
    far: (e) => { nebula(e); dots(e, 0.04, 1.6, 1, '#ffffff', 0.03, 0.08, 2); }, mid: planets },
];

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// at a height: the world [index] and the next one with its share [0..1] (0 for the last world, which never ends)
export function biomeAt(h) {
  const n = BIOMES.length, i = Math.max(0, Math.min(n - 1, Math.floor(h / SPAN)));
  if (i === n - 1) return { i, j: i, k: 0 };
  return { i, j: i + 1, k: clamp01((h - i * SPAN - (SPAN - BLEND)) / BLEND) };
}
// the world a thing at height h belongs to (the nearer of the two in a blend)
export const biomeOf = (h) => { const b = biomeAt(h); return BIOMES[b.k < 0.5 ? b.i : b.j]; };

const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const HEX = new Map();
const hexOf = (s) => { let v = HEX.get(s); if (!v) { v = hex(s); HEX.set(s, v); } return v; };

// The sky and the far and middle layers at camera height cam (the world is picked by the middle of the screen).
// e: { ctx, px, Wp, Hp, cam, t }. Returns the beanstalk's colours there.
export function drawBackdrop(e) {
  const { ctx, Wp, Hp } = e, b = biomeAt(e.cam + Hp / e.px / 2), A = BIOMES[b.i], B = BIOMES[b.j];
  const top = mix(A.sky[0], B.sky[0], b.k), bottom = mix(A.sky[1], B.sky[1], b.k);
  const sky = ctx.createLinearGradient(0, 0, 0, Hp);
  sky.addColorStop(0, rgb(top)); sky.addColorStop(1, rgb(bottom));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, Wp, Hp);
  for (const layer of ['far', 'mid']) {
    for (const [w, a] of [[A, 1 - b.k], [B, b.k]]) {
      if (a <= 0.001 || (w === B && b.i === b.j)) continue;
      e.a = a; e.base = BIOMES.indexOf(w) * SPAN;
      ctx.globalAlpha = a;
      w[layer](e);
    }
  }
  ctx.globalAlpha = 1;
  return [0, 1, 2].map((n) => rgb(mix(hexOf(A.stalk[n]), hexOf(B.stalk[n]), b.k)));
}
