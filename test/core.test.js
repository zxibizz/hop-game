import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, W, STEP, JUMP, JUMP_H, MAX_GAP, LEAD, FRAIL, MOVE, LEAF, GROUND, wrapDx, platX, ease } from '../public/core.js';
import { botSteer } from '../public/bot.js';

const run = (g, seconds, each = () => {}) => { for (let i = 0; i < seconds / STEP && !g.over; i++) { each(g); g.step(); } return g; };

test('physics: a bounce reaches JUMP_H, and the hero left alone bounces on the ground for ever', () => {
  const g = new Game(1);
  g.plats.length = 1;
  let top = 0;
  run(g, 20, () => { top = Math.max(top, g.hero.y); });
  assert.ok(!g.over);
  assert.ok(Math.abs(top - JUMP_H) < 0.1, `apex ${top} of ${JUMP_H}`);
  assert.equal(g.score, Math.floor(top));
});

test('physics: the field wraps around its sides', () => {
  const g = new Game(1);
  g.hold(1);
  let wrapped = false, prev = g.hero.x;
  run(g, 3, () => { if (g.hero.x < prev - W / 2) wrapped = true; prev = g.hero.x; });
  assert.ok(wrapped);
  assert.ok(g.hero.x >= 0 && g.hero.x < W);
  assert.equal(wrapDx(0.2, W - 0.2).toFixed(3), '0.400');
  assert.equal(wrapDx(W - 0.2, 0.2).toFixed(3), '-0.400');
});

test('physics: a frail leaf breaks with no bounce, a mushroom throws far up', () => {
  const g = new Game(1);
  g.plats.length = 0; g.items.length = 0;
  const frail = { type: FRAIL, x: W / 2, x0: W / 2, y: 2, w: 2, hitAt: -9, broken: false };
  g.plats.push(frail);
  g.plats.push({ type: LEAF, x: W / 2, x0: W / 2, y: 0, w: 2, hitAt: -9, spring: 0 });
  Object.assign(g.hero, { y: 4, vy: 0 });
  const seen = [];
  let top = 0;
  run(g, 2.5, () => { top = Math.max(top, g.hero.y); for (const e of g.events) seen.push(e.type); g.events.length = 0; });
  assert.deepEqual(seen.slice(0, 2), ['break', 'spring']);
  assert.ok(frail.broken);
  assert.ok(top > JUMP_H * 2.5, `the mushroom threw to ${top}`);
});

test('physics: falling below the screen ends the run', () => {
  const g = new Game(3);
  let cam = g.cam;
  const up = () => { assert.ok(g.cam >= cam, 'the camera never goes down'); cam = g.cam; };
  run(g, 30, () => { botSteer(g); up(); });
  assert.ok(g.cam > 20, 'the bot climbed');
  g.plats.length = 0;
  run(g, 10, up);
  assert.ok(g.over);
  assert.ok(g.events.some((e) => e.type === 'fall'));
});

test('world: the same seed gives the same world', () => {
  const sig = (seed) => { const g = new Game(seed); run(g, 40, botSteer); return JSON.stringify([g.height, g.stars, g.plats.length, g.hero.x]); };
  assert.equal(sig(7), sig(7));
  assert.notEqual(sig(7), sig(8));
});

// the world of a seed up to a height, without playing: every platform ever made
function world(seed, height) {
  const g = new Game(seed), all = [...g.plats], seen = new Set(all), stars = [];
  while (g.gen.y < height) {
    g.cam += 10; g.fill();
    for (const p of g.plats) if (!seen.has(p)) { seen.add(p); all.push(p); }
  }
  return { g, all };
}

test('world: the sure path never asks for more than 85% of a jump, at any height', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { all } = world(seed, 12000);
    const path = all.filter((p) => p.path);
    assert.equal(path[0].type, GROUND);
    for (let i = 1; i < path.length; i++) {
      const gap = path[i].y - path[i - 1].y;
      assert.ok(gap > 1 && gap <= MAX_GAP + 1e-9, `seed ${seed}: gap ${gap} at ${path[i].y}`);
      assert.notEqual(path[i].type, FRAIL);
    }
    for (const p of all) {
      if (p.type === GROUND) continue;
      // a platform stays inside the field for the whole of its swing
      const reach = p.type === MOVE ? p.amp : 0;
      assert.ok(p.x0 - reach - p.w / 2 >= -1e-9 && p.x0 + reach + p.w / 2 <= W + 1e-9, `seed ${seed}: a platform sticks out at ${p.y}`);
      if (p.type === MOVE) assert.ok(p.amp * p.om <= 11 + 1e-9, 'a moving leaf is not faster than 11 units a second');
    }
  }
});

test('world: it gets harder with height — wider gaps, narrower leaves, more of them moving', () => {
  const { all } = world(11, 9000);
  const band = (a, b) => all.filter((p) => p.path && p.y > a && p.y <= b);
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const low = band(0, 300), high = band(6000, 9000);
  assert.ok(mean(high.map((p) => p.w)) < mean(low.map((p) => p.w)) - 0.4);
  assert.ok(high.length / 3000 < low.length / 300, 'fewer platforms per height');
  assert.ok(high.filter((p) => p.type === MOVE).length / high.length > 0.3);
  assert.ok(low.filter((p) => p.type === MOVE).length / low.length < 0.2);
  assert.ok(ease(0) === 0 && ease(500) === 0.5 && ease(1e9) < 1);
  assert.ok(all.some((p) => p.type === FRAIL) && all.some((p) => p.spring !== undefined));
});

test('world: a bot climbs every world — 300 seeds to 1500, 20 seeds to 12000', () => {
  const climb = (seed, goal) => {
    const g = new Game(seed);
    for (let i = 0; i < 4000 / STEP && !g.over && g.height < goal; i++) { botSteer(g); g.step(); g.events.length = 0; }
    return g;
  };
  for (let seed = 1; seed <= 300; seed++) {
    const g = climb(seed, 1500);
    assert.ok(!g.over && g.height >= 1500, `seed ${seed}: the bot fell at ${g.height.toFixed(0)}`);
  }
  for (let seed = 1001; seed <= 1020; seed++) {
    const g = climb(seed, 12000);
    assert.ok(!g.over && g.height >= 12000, `seed ${seed}: the bot fell at ${g.height.toFixed(0)}`);
  }
});

test('world: stars are there to take, and the hero never rises above LEAD over the bottom of the screen', () => {
  const g = new Game(5);
  let most = 0;
  run(g, 120, () => { botSteer(g); most = Math.max(most, g.hero.y - g.cam); });
  assert.ok(g.stars > 10, `${g.stars} stars in two minutes`);
  assert.ok(most <= LEAD + JUMP * STEP + 1e-6);
  assert.ok(g.plats.length < 60 && g.items.length < 80, 'what is left below is dropped');
  assert.ok(platX(g.plats[0], g.t) === g.plats[0].x);
});
