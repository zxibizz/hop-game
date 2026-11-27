// A player for the tests and the browser checks (?bot): it climbs the sure path one platform at a time and goes where
// that platform will be when it gets there. It proves that a generated world can be climbed: the path never asks for
// a frail leaf, and a beetle never hangs between two platforms of the path that follow each other.
import { W, G, JUMP, BONUS, MELT, MELT_T, platX, wrapDx } from './core.js';

// (a cloud that will have melted before the bot can come down on it does not count)
const usable = (p, t) => p.path && !p.broken && !p.gone && !(p.type === MELT && p.meltAt !== undefined && t - p.meltAt > MELT_T - 1.1);

export function botSteer(game) {
  const h = game.hero;
  // flying: where the flight ends, and how fast it goes on from there
  const left = h.fly ? Math.max(0, h.flyUntil - game.t) : 0, v0 = h.fly ? BONUS[h.fly].v : h.vy;
  const y = h.y + v0 * left, vy = h.fly ? Math.min(v0, JUMP) : h.vy;
  let target = null;
  if (vy > 0) {   // rising: the next platform of the path above the one it bounced off
    const limit = y + (vy * vy) / (2 * G) - 0.2;
    for (const p of game.plats) {
      if (usable(p, game.t) && p.y > h.lastY + 0.01 && p.y > (h.fly ? y : -Infinity) && p.y < limit && (!target || p.y < target.y)) target = p;
    }
  }
  if (!target) {   // falling: the nearest one below
    for (const p of game.plats) {
      if (usable(p, game.t) && p.y < y - 0.02 && (!target || p.y > target.y)) target = p;
    }
  }
  if (!target) return;
  const fall = y - target.y, t = left + (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * fall))) / G;
  h.tx = h.x + wrapDx(((platX(target, game.t + t) % W) + W) % W, h.x);
  game.steered = true;
}
