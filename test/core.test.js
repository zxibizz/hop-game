import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, leanOf, W, STEP, JUMP, JUMP_H, MAX_GAP, LEAD, FRAIL, MOVE, LEAF, ONCE, MELT, ICE, MELT_T, SLIP_V, SLIP_T, TILT_REACH, GROUND, BONUS, FOE_GAP, SWAY, REACH_UP, wrapDx, platX, ease } from '../public/core.js';
import { botSteer } from '../public/bot.js';

const run = (g, seconds, each = () => {}) => { for (let i = 0; i < seconds / STEP && !g.over; i++) { each(g); g.step(); } return g; };

test('physics: a bounce reaches JUMP_H, and the hero left alone bounces on the ground for ever', () => {
  const g = new Game(1);
  g.plats.length = 1; g.items.length = 0;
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
  g.plats.length = 0; g.items.length = 0; g.foes.length = 0;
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
  g.plats.length = 0; g.hero.shield = false; g.hero.fly = null;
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
  const g = new Game(seed), all = [...g.plats], seen = new Set(all), foes = [], items = [];
  const take = () => {
    for (const p of g.plats) if (!seen.has(p)) { seen.add(p); all.push(p); }
    for (const f of g.foes) if (!seen.has(f)) { seen.add(f); foes.push(f); }
    for (const s of g.items) if (!seen.has(s)) { seen.add(s); items.push(s); }
  };
  take();
  while (g.gen.y < height) { g.cam += 10; g.fill(); take(); }
  return { g, all, foes, items };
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

const climb = (seed, goal) => {
  const g = new Game(seed);
  for (let i = 0; i < 4000 / STEP && !g.over && g.height < goal; i++) { botSteer(g); g.step(); g.events.length = 0; }
  return g;
};
test('world: a bot climbs every world — 300 seeds to 1500, 20 seeds to 12000', () => {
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

test('world: a beetle never hangs near the sure path — far from every platform a bounce reaches it from, off the way between', () => {
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { all, foes } = world(seed, 6000);
    const path = all.filter((p) => p.path);
    for (const f of foes) {
      const i = path.findIndex((p) => p.y > f.y0);
      assert.ok(i > 0, `seed ${seed}: a beetle above the path`);
      assert.ok(f.y0 > path[i - 1].y + 1 && f.y0 < path[i].y - 1, `seed ${seed}: the beetle at ${f.y0} is not inside its gap`);
      const near = path.slice(0, i + 1).filter((p) => p.y > f.y0 - REACH_UP);
      for (let k = 0; k < near.length; k++) {
        const q = near[k];
        const reach = (r) => (r.type === MOVE ? r.amp : r.type === ICE ? SLIP_V * SLIP_T : 0);
        const amp = reach(q), ampA = k ? reach(near[k - 1]) : 0;
        assert.ok(Math.abs(wrapDx(f.x0, q.x0)) - amp >= FOE_GAP + SWAY - 1e-9, `seed ${seed}: a beetle ${wrapDx(f.x0, q.x0).toFixed(2)} from the path at ${q.y.toFixed(1)}`);
        if (k === 0) continue;
        const d = wrapDx(q.x0, near[k - 1].x0), along = wrapDx(f.x0, near[k - 1].x0);
        assert.ok(Math.abs(d) + amp + ampA < W / 2, 'the way between goes one way round');
        assert.ok(!(Math.sign(along) === Math.sign(d) && Math.abs(along) <= Math.abs(d)), `seed ${seed}: a beetle over the way up`);
      }
      for (const p of all) {
        if (p.path) continue;
        const dx = Math.abs(wrapDx(p.x0, f.x0));
        if (Math.abs(p.y - f.y0) < 3) assert.ok(dx >= 2.2, `seed ${seed}: a leaf next to a beetle`);
        if (p.type !== FRAIL && p.y < f.y0 && p.y > f.y0 - REACH_UP) assert.ok(dx >= FOE_GAP + SWAY, `seed ${seed}: a spare leaf ${dx.toFixed(2)} under a beetle, ${(f.y0 - p.y).toFixed(1)} below`);
      }
      n++;
    }
    assert.ok(!foes.some((f) => f.y0 < 110), 'no beetles low down');
  }
  assert.ok(n > 40 * 60 * 1.5, `${n} beetles in 40 worlds`);   // 1.5 a hundred of height or more
});

test('world: bonuses come every 70 to 160 of height, never the same twice running; mushrooms keep beetles away', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const { all, items, foes } = world(seed, 4000);
    const bonuses = items.filter((s) => s.kind !== 'star');
    assert.ok(bonuses.length > 20, `seed ${seed}: ${bonuses.length} bonuses`);
    for (let i = 1; i < bonuses.length; i++) {
      assert.notEqual(bonuses[i].kind, bonuses[i - 1].kind, `seed ${seed}: two ${bonuses[i].kind} running`);
      const gap = bonuses[i].y - bonuses[i - 1].y;
      assert.ok(gap >= 70 && gap < 175, `seed ${seed}: ${gap} between bonuses`);   // (not on a mushroom: then the next platform)
    }
    for (const b of bonuses) kinds.add(b.kind);
    for (const p of all.filter((q) => q.spring !== undefined)) {
      assert.ok(!foes.some((f) => f.y0 > p.y && f.y0 < p.y + 22), `seed ${seed}: a beetle over a mushroom`);
    }
  }
  assert.deepEqual([...kinds].sort(), Object.keys(BONUS).sort());
});

// a small world for the rules: a leaf at the bottom, nothing else
function bare() {
  const g = new Game(1);
  g.plats.length = 0; g.items.length = 0; g.foes.length = 0;
  g.plats.push({ type: LEAF, x: W / 2, x0: W / 2, y: 0, w: 3, path: true, hitAt: -9 });
  g.gen.y = 1e9;   // nothing more is made
  Object.assign(g.hero, { x: W / 2, tx: W / 2, y: 0.5, vy: 0 });
  return g;
}
const types = (g) => { const out = g.events.map((e) => e.type); g.events.length = 0; return out; };

test('rules: a leaf that holds once is gone after one bounce', () => {
  const g = bare();
  g.plats[0].type = ONCE;
  const seen = [];
  run(g, 3, () => seen.push(...types(g)));
  assert.equal(seen.filter((e) => e === 'jump').length, 1);
  assert.ok(g.plats[0].gone);
  assert.ok(g.over, 'nothing left to stand on');
});

test('rules: a cloud melts away a while after the first touch — a quick second bounce still holds', () => {
  const g = bare();
  g.plats[0].type = MELT;
  const seen = [];
  run(g, 5, () => seen.push(...types(g)));
  assert.ok(g.plats[0].gone && g.over);
  assert.equal(seen.filter((e) => e === 'jump').length, 2, 'two bounces: the second comes 1.07 s after the first');
  assert.ok(MELT_T > (2 * JUMP) / 40 && MELT_T < (4 * JUMP) / 40);
});

test('rules: ice — the hero skids on the way it was going, the finger can still bring it back', () => {
  let g = bare();
  g.plats[0].type = ICE; g.plats[0].w = 3 * W;
  g.hero.face = 1;
  run(g, 0.05);
  const x0 = g.hero.x;
  run(g, 0.9);   // one bounce
  assert.ok(g.hero.x > x0 + 1.2 && g.hero.x < x0 + SLIP_V * SLIP_T + 0.3, `skidded ${(g.hero.x - x0).toFixed(2)}`);
  g = bare();
  g.plats[0].type = ICE; g.plats[0].w = 3 * W;
  run(g, 0.05);
  const x1 = g.hero.x;
  run(g, 2, () => { g.hero.tx = x1; });   // a finger holding it in place
  assert.ok(Math.abs(g.hero.x - x1) < 0.3);
});

test('rules: a melting cloud holds only as wide as it is drawn', () => {
  const g = bare();
  g.plats[0].type = MELT; g.plats[0].meltAt = 0;
  Object.assign(g.hero, { x: W / 2 + 1.5 + 0.3, tx: W / 2 + 1.5 + 0.3, y: 1, vy: 0 });   // over the edge of the whole width
  g.t = MELT_T * 0.9;
  run(g, 0.3);
  assert.equal(g.plats[0].hitAt, -9, 'it fell past the shrunken cloud');
});

test('tilt: the lean, whatever way iOS writes the pose (past upright gamma flips), a wheel turn held up, a tray tip held flat', () => {
  // WebKit's own decomposition (Source/WebCore/platform/ios/WebCoreMotionManager.mm) of a pose given as pitch (x),
  // roll (y), yaw (z) into the beta and gamma a page gets; and the lean worked out from the matrix itself
  const webkit = (pitch, roll, yaw) => {
    const cX = Math.cos(pitch), cY = Math.cos(roll), cZ = Math.cos(yaw), sX = Math.sin(pitch), sY = Math.sin(roll), sZ = Math.sin(yaw);
    const R = [cZ * cY - sZ * sX * sY, -cX * sZ, cY * sZ * sX + cZ * sY, cY * sZ + cZ * sX * sY, cZ * cX, sZ * sY - cZ * cY * sX, -cX * sY, sX, cX * cY];
    let x, y;
    if (R[8] > 0) { x = Math.asin(R[7]); y = Math.atan2(-R[6], R[8]); }
    else { x = -Math.asin(R[7]); x += x >= 0 ? -Math.PI : Math.PI; y = Math.atan2(R[6], -R[8]); }
    const gx = -R[6], gy = -R[7], gz = -R[8], d = (v) => (v * 180) / Math.PI;
    return { beta: d(x), gamma: d(y), up: d(Math.atan2(gx, Math.max(Math.abs(gy), Math.abs(gz)))), side: d(Math.atan2(-gy, Math.max(Math.abs(gx), Math.abs(gz)))) };
  };
  const deg = Math.PI / 180;
  let flipped = 0;
  for (let i = 0; i < 2000; i++) {
    const p = webkit((Math.random() * 360 - 180) * deg, (Math.random() * 360 - 180) * deg, Math.random() * 360 * deg);
    assert.ok(Math.abs(leanOf(p.beta, p.gamma, 0) - p.up) < 1e-6, `upright: ${leanOf(p.beta, p.gamma, 0)} for ${p.up}`);
    assert.ok(Math.abs(leanOf(p.beta, p.gamma, 90) - p.side) < 1e-6, 'on its side');
    if (Math.sign(p.gamma) !== Math.sign(p.up) && Math.abs(p.up) > 5) flipped++;
  }
  assert.ok(flipped > 100, `gamma alone would have read ${flipped} of 2000 poses the wrong way round`);
  // a pose from gravity on the device (gx toward the right edge, gy toward the top, gz out of the screen), written as
  // WebKit writes it: beta, gamma
  const pose = (gx, gy, gz) => {
    const R6 = -gx, R7 = -gy, R8 = -gz, d = (v) => (v * 180) / Math.PI;
    if (R8 > 0) return [d(Math.asin(R7)), d(Math.atan2(-R6, R8))];
    let x = -Math.asin(R7); x += x >= 0 ? -Math.PI : Math.PI;
    return [d(x), d(Math.atan2(R6, -R8))];
  };
  // held up at pitch b and turned like a wheel by t to the right: t of lean, also past upright
  for (const b of [50, 70, 85, 95, 110]) {
    for (const t of [-12, 5, 10, 20]) {
      const B = b * deg, T = t * deg, [beta, gamma] = pose(Math.sin(B) * Math.sin(T), -Math.sin(B) * Math.cos(T), -Math.cos(B));
      assert.ok(Math.abs(leanOf(beta, gamma) - t) < 0.01, `a wheel turn of ${t}° held at ${b}°: ${leanOf(beta, gamma).toFixed(2)} (beta ${beta.toFixed(1)}, gamma ${gamma.toFixed(1)})`);
    }
  }
  // held at 30° and tipped like a tray by 12°: 12° of lean (not the 10 of the sinking edge)
  assert.ok(Math.abs(leanOf(30, 12) - 12) < 0.01, `a tray tip: ${leanOf(30, 12)}`);
});

test('rules: tilt — the hero runs the way the phone leans, a held key wins', () => {
  const g = bare();
  g.plats[0].w = 3 * W; g.plats[0].type = GROUND;
  g.hero.tilt = 1;
  const x0 = g.hero.x;
  run(g, 0.3);   // (under half the field: further would read the wrong way round)
  const v = wrapDx(g.hero.x, x0) / 0.3;
  assert.ok(v > 12 && v < 16, `${v.toFixed(1)} units a second: a field in two thirds of a second, not the 22 of full speed`);
  g.hold(-1);
  const x1 = g.hero.x;
  run(g, 0.2);
  assert.ok(wrapDx(g.hero.x, x1) < -1);
  assert.ok(TILT_REACH * 18 < 16);
});

test('world: clouds from 200 up, ice from 400 up, both on the sure path', () => {
  const { all } = world(3, 4000);
  assert.ok(!all.some((p) => p.type === MELT && p.y < 200) && !all.some((p) => p.type === ICE && p.y < 400));
  assert.ok(all.filter((p) => p.path && p.type === MELT).length > 20 && all.filter((p) => p.path && p.type === ICE).length > 20);
});

test('rules: a beetle — squashed from above with a bounce, the end of the run from the side, the bubble saves once', () => {
  // from above
  let g = bare();
  g.foes.push({ x0: W / 2, y0: 4, ph: 0, dead: false });
  Object.assign(g.hero, { y: 8, vy: 0 });
  run(g, 0.5);
  assert.ok(g.foes[0].dead && !g.over && g.squashed === 1);
  assert.ok(g.hero.vy > 0, 'it bounced');
  // from below
  g = bare();
  g.foes.push({ x0: W / 2, y0: 3, ph: 0, dead: false });
  run(g, 1);
  assert.ok(g.over && !g.foes[0].dead);
  assert.ok(g.events.some((e) => e.type === 'hit'));
  // the bubble: once
  g = bare();
  g.hero.shield = true;
  g.foes.push({ x0: W / 2, y0: 3, ph: 0, dead: false }, { x0: W / 2, y0: 14, ph: 0, dead: false });
  run(g, 0.5);
  assert.ok(!g.over && g.foes[0].dead && !g.hero.shield, 'the bubble popped instead');
  g.plats[0].type = GROUND; g.plats[0].w = 3 * W;
  Object.assign(g.hero, { y: 14 - 1.5, vy: 6 });
  g.hero.safeUntil = 0;
  run(g, 1);
  assert.ok(g.over, 'no second time');
});

test('rules: the bubble bounces the hero back up from the bottom of the screen, once', () => {
  const g = bare();
  g.plats.length = 0;
  g.hero.shield = true;
  const seen = [];
  let top = -Infinity;
  run(g, 1.5, () => { seen.push(...types(g)); top = Math.max(top, g.hero.y); });
  assert.ok(seen.includes('save'));
  assert.ok(!g.hero.shield);
  run(g, 6, () => seen.push(...types(g)));
  seen.push(...types(g));
  assert.ok(g.over && seen.includes('fall'));
});

test('rules: flights carry the hero up through everything, a rocket further than a propeller', () => {
  const rise = (kind) => {
    const g = bare();
    const leaf = { type: LEAF, x: W / 2, x0: W / 2, y: 6, w: 3, path: true, hitAt: -9 }, foe = { x0: W / 2, y0: 10, ph: 0, dead: false };
    g.items.push({ kind, x: W / 2, y: 1.5, taken: false });
    g.plats.push(leaf);   // a leaf above: flown through
    g.foes.push(foe);     // a beetle above: knocked away
    let top = 0;
    run(g, BONUS[kind].dur + 0.2, () => { top = Math.max(top, g.hero.y); });
    assert.ok(!g.over && foe.dead, `${kind}: the beetle is knocked away`);
    assert.equal(leaf.hitAt, -9, `${kind}: through the leaf`);
    return top;
  };
  const prop = rise('prop'), rocket = rise('rocket');
  assert.ok(prop > 30 && rocket > 80 && rocket > prop * 2, `prop ${prop}, rocket ${rocket}`);
});

test('rules: a stomp counts as a landing — the combo and the last height go on from the beetle', () => {
  const g = bare();
  g.foes.push({ x0: W / 2, y0: 4, ph: 0, dead: false });
  Object.assign(g.hero, { y: 8, vy: 0, lastY: 0, combo: 2 });
  run(g, 0.6);
  assert.ok(g.hero.lastY > 3.5 && g.hero.combo === 3);
});

test('rules: the magnet pulls stars in for a while', () => {
  const g = bare();
  g.hero.magnetUntil = 5;
  for (let k = 0; k < 6; k++) g.items.push({ kind: 'star', x: W / 2 + (k % 2 ? 3 : -3), y: 1 + k * 0.5, taken: false });
  g.items.push({ kind: 'star', x: W / 2, y: 30, taken: false });   // too far
  run(g, 2);
  assert.equal(g.stars, 6);
});

test('world: with beetles and bonuses the bot climbs to 3000 in 60 worlds', () => {
  for (let seed = 5001; seed <= 5060; seed++) {
    const g = climb(seed, 3000);
    assert.ok(!g.over && g.height >= 3000, `seed ${seed}: the bot fell at ${g.height.toFixed(0)}`);
  }
});
