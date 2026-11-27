// The heroes, bought with stars on the home screen. Only how they look differs: the rules are the same for all.
// Each is drawn with its feet at the origin, in field units (y down, so up is negative), about 1.5 wide and 1.3 tall
// (the bunny's ears up to 1.55; the gear in view.js — a cap at -1.32, the bubble — fits them all). pose: vy (up is positive), since — seconds
// since the last bounce, face — −1 or 1, t — the time, for blinking lights and the like.
// To add a hero: one more entry here (its name in public/lang/*.js under hero.<id>), nothing else counts them.
import { JUMP } from './core.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// a rounded rectangle as a path (ctx.roundRect is missing on older iPads)
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function eyes(ctx, y, gap, r, rise, ink = '#1d2433') {
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * gap, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(s * gap + r * 0.3, y - r * 0.3 * rise, r * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * gap + r * 0.45, y - r * 0.35, r * 0.18, 0, TAU); ctx.fill();
  }
}
function cheeks(ctx, y, gap) {
  ctx.fillStyle = '#ff9fae';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * gap + 0.04, y, 0.09, 0.06, 0, 0, TAU); ctx.fill(); }
}

function frog(ctx, { rise, k }) {
  ctx.strokeStyle = '#256b2c';
  const leg = 0.12 + 0.3 * Math.max(0, rise) * (1 - k);   // back legs: stretched down while rising, tucked while falling
  ctx.fillStyle = '#4cb944';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * 0.42, -0.2 + leg * 0.5, 0.17, 0.2 + leg * 0.6, s * 0.35, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(s * 0.5, leg, 0.24, 0.1, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#5fd052';
  ctx.beginPath(); ctx.ellipse(0, -0.55, 0.6, 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d7f7b0';
  ctx.beginPath(); ctx.ellipse(0.04, -0.4, 0.38, 0.3, 0, 0, TAU); ctx.fill();
  for (const s of [-1, 1]) {   // eyes on top
    ctx.fillStyle = '#5fd052';
    ctx.beginPath(); ctx.arc(s * 0.3, -1.0, 0.25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * 0.3, -1.0, 0.17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d2433';
    ctx.beginPath(); ctx.arc(s * 0.3 + 0.05, -1.0 - 0.05 * rise, 0.09, 0, TAU); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0.06, -0.72, 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  cheeks(ctx, -0.66, 0.4);
}

function kitten(ctx, { rise, k, t }) {
  ctx.strokeStyle = '#9a4f12';
  // the tail: up and curling, swinging
  const sw = Math.sin(t * 4) * 0.15;
  ctx.lineWidth = 0.16; ctx.strokeStyle = '#f08a2c';
  ctx.beginPath(); ctx.moveTo(-0.45, -0.35); ctx.quadraticCurveTo(-0.95, -0.5 + sw, -0.8, -1.0 + sw); ctx.stroke();
  ctx.lineWidth = 0.075; ctx.strokeStyle = '#9a4f12';
  const leg = 0.06 + 0.18 * Math.max(0, rise) * (1 - k);
  ctx.fillStyle = '#f7a14a';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.28, leg - 0.04, 0.16, 0.11, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, -0.5, 0.55, 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe2c2';
  ctx.beginPath(); ctx.ellipse(0.03, -0.32, 0.3, 0.24, 0, 0, TAU); ctx.fill();
  // ears
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#f7a14a';
    ctx.beginPath(); ctx.moveTo(s * 0.18, -0.92); ctx.lineTo(s * 0.48, -1.28); ctx.lineTo(s * 0.52, -0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb7c5';
    ctx.beginPath(); ctx.moveTo(s * 0.27, -0.9); ctx.lineTo(s * 0.45, -1.14); ctx.lineTo(s * 0.47, -0.85); ctx.closePath(); ctx.fill();
  }
  // stripes
  ctx.strokeStyle = '#d46f16';
  for (const x of [-0.12, 0, 0.12]) { ctx.beginPath(); ctx.moveTo(x, -0.98); ctx.lineTo(x * 1.2, -0.84); ctx.stroke(); }
  eyes(ctx, -0.62, 0.21, 0.13, rise);
  // nose, mouth and whiskers
  ctx.fillStyle = '#ff7a8a';
  ctx.beginPath(); ctx.moveTo(-0.05, -0.47); ctx.lineTo(0.05, -0.47); ctx.lineTo(0, -0.41); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#9a4f12'; ctx.lineWidth = 0.045;
  ctx.beginPath(); ctx.moveTo(0, -0.41); ctx.quadraticCurveTo(-0.07, -0.33, -0.12, -0.38); ctx.moveTo(0, -0.41); ctx.quadraticCurveTo(0.07, -0.33, 0.12, -0.38); ctx.stroke();
  for (const s of [-1, 1]) for (const dy of [-0.04, 0.04]) { ctx.beginPath(); ctx.moveTo(s * 0.22, -0.43 + dy); ctx.lineTo(s * 0.5, -0.46 + dy * 2); ctx.stroke(); }
  cheeks(ctx, -0.42, 0.32);
}

function chick(ctx, { rise, k, t }) {
  ctx.strokeStyle = '#b98500';
  // feet
  ctx.strokeStyle = '#e8762c'; ctx.lineWidth = 0.08;
  const leg = 0.04 + 0.16 * Math.max(0, rise) * (1 - k);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.18, -0.1); ctx.lineTo(s * 0.2, leg); ctx.moveTo(s * 0.08, leg); ctx.lineTo(s * 0.34, leg); ctx.stroke(); }
  ctx.lineWidth = 0.075; ctx.strokeStyle = '#b98500';
  ctx.fillStyle = '#ffd84a';
  ctx.beginPath(); ctx.ellipse(0, -0.55, 0.56, 0.55, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // wings: they flap while rising
  const f = rise > 0 ? Math.sin(t * 28) * 0.5 : 0.2;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 0.5, -0.55); ctx.rotate(s * (0.5 + f));
    ctx.fillStyle = '#ffc928';
    ctx.beginPath(); ctx.ellipse(s * 0.12, 0, 0.24, 0.13, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // a tuft
  ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 0.08;
  ctx.beginPath(); ctx.moveTo(0, -1.08); ctx.quadraticCurveTo(-0.05, -1.3, -0.16, -1.32); ctx.moveTo(0, -1.08); ctx.quadraticCurveTo(0.08, -1.32, 0.2, -1.28); ctx.stroke();
  ctx.lineWidth = 0.075;
  eyes(ctx, -0.7, 0.2, 0.12, rise);
  ctx.fillStyle = '#ff9a2e'; ctx.strokeStyle = '#c4621a';
  ctx.beginPath(); ctx.moveTo(-0.13, -0.52); ctx.lineTo(0.13, -0.52); ctx.lineTo(0, -0.36); ctx.closePath(); ctx.fill(); ctx.stroke();
  cheeks(ctx, -0.5, 0.34);
}

function bunny(ctx, { rise, k }) {
  ctx.strokeStyle = '#7d6b86';
  const leg = 0.05 + 0.22 * Math.max(0, rise) * (1 - k);
  ctx.fillStyle = '#f4f0f8';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.3, leg - 0.04, 0.2, 0.11, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  // ears: they stream back while rising and spring up after a bounce
  const lean = 0.15 + 0.35 * Math.max(0, rise) - 0.25 * k;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 0.2, -0.95); ctx.rotate(s * 0.12 + lean * 0.4 * s);
    ctx.fillStyle = '#f4f0f8';
    ctx.beginPath(); ctx.ellipse(0, -0.27, 0.13, 0.31, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc2d1';
    ctx.beginPath(); ctx.ellipse(0, -0.27, 0.06, 0.21, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f4f0f8';
  ctx.beginPath(); ctx.ellipse(0, -0.52, 0.55, 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  eyes(ctx, -0.62, 0.21, 0.12, rise, '#4a2f5a');
  ctx.fillStyle = '#ff8fa8';
  ctx.beginPath(); ctx.ellipse(0, -0.47, 0.07, 0.05, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.lineWidth = 0.04;
  ctx.beginPath(); ctx.rect(-0.07, -0.4, 0.07, 0.1); ctx.rect(0, -0.4, 0.07, 0.1); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 0.075;
  cheeks(ctx, -0.45, 0.33);
}

function robot(ctx, { rise, k, t }) {
  ctx.strokeStyle = '#3c4a66';
  // a spring for legs
  const leg = 0.05 + 0.25 * Math.max(0, rise) * (1 - k);
  ctx.lineWidth = 0.07; ctx.strokeStyle = '#8a96ad';
  ctx.beginPath(); ctx.moveTo(0, -0.12);
  for (let i = 1; i <= 6; i++) ctx.lineTo(i % 2 ? 0.16 : -0.16, -0.12 + ((leg + 0.12) * i) / 6);
  ctx.stroke();
  ctx.lineWidth = 0.075; ctx.strokeStyle = '#3c4a66';
  ctx.fillStyle = '#6c7a96';
  rrect(ctx, -0.28, leg - 0.04, 0.56, 0.12, 0.05); ctx.fill(); ctx.stroke();
  // body
  ctx.fillStyle = '#a9c4e8';
  rrect(ctx, -0.55, -1.02, 1.1, 0.9, 0.22); ctx.fill(); ctx.stroke();
  // antenna with a blinking light
  ctx.beginPath(); ctx.moveTo(0, -1.02); ctx.lineTo(0, -1.22); ctx.stroke();
  ctx.fillStyle = Math.sin(t * 5) > 0 ? '#ff5a5a' : '#ffd23f';
  ctx.beginPath(); ctx.arc(0, -1.26, 0.08, 0, TAU); ctx.fill(); ctx.stroke();
  // a screen face
  ctx.fillStyle = '#1f2b44';
  rrect(ctx, -0.4, -0.88, 0.8, 0.5, 0.14); ctx.fill();
  ctx.fillStyle = '#7dffd0';
  const blink = (t % 3.2) < 0.12 ? 0.02 : 0.1;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.17 + 0.03, -0.68 - 0.03 * rise, 0.08, blink, 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#7dffd0'; ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.arc(0.03, -0.58, 0.12, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.lineWidth = 0.075; ctx.strokeStyle = '#3c4a66';
  // bolts at the sides
  ctx.fillStyle = '#6c7a96';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 0.6, -0.58, 0.09, 0, TAU); ctx.fill(); ctx.stroke(); }
}

// cost in stars; the first is free and owned from the start
export const HEROES = [
  { id: 'frog', cost: 0, draw: frog },
  { id: 'kitten', cost: 60, draw: kitten },
  { id: 'chick', cost: 150, draw: chick },
  { id: 'bunny', cost: 300, draw: bunny },
  { id: 'robot', cost: 600, draw: robot },
];
export const heroOf = (id) => HEROES.find((h) => h.id === id) || HEROES[0];

export function drawHero(ctx, id, { vy = 0, since = 1, face = 1, t = 0 } = {}) {
  const k = Math.exp(-since * 9), rise = clamp(vy / JUMP, -1, 1);
  const sy = 1 - 0.3 * k + 0.1 * Math.max(0, rise), sx = 1 / Math.sqrt(sy);   // squashed on landing, stretched rising
  ctx.save();
  ctx.scale(sx * face, sy);
  ctx.lineWidth = 0.075; ctx.lineJoin = ctx.lineCap = 'round';
  heroOf(id).draw(ctx, { rise, k, t });
  ctx.restore();
}

// a still picture of a hero for the home screen: a data URL of size × size pixels
export function heroPicture(id, size) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), u = size / 2.05;
  ctx.setTransform(u, 0, 0, u, size / 2, size * 0.88);
  drawHero(ctx, id, { since: 1, t: 1 });
  return cv.toDataURL('image/png');
}
