// A player for the tests and the browser checks (?bot): it aims at the highest sure platform it can still land on
// and goes where that platform will be when it gets there. It proves that a generated world can be climbed.
import { W, G, FRAIL, platX, wrapDx } from './core.js';

export function botSteer(game) {
  const h = game.hero;
  const limit = h.vy > 0 ? h.y + (h.vy * h.vy) / (2 * G) - 0.2 : h.y - 0.02;
  let target = null;
  for (const p of game.plats) {
    if (p.type === FRAIL || p.broken || p.y >= limit) continue;
    if (!target || p.y > target.y) target = p;
  }
  if (!target) return;
  const fall = h.y - target.y, t = (h.vy + Math.sqrt(Math.max(0, h.vy * h.vy + 2 * G * fall))) / G;
  h.tx = h.x + wrapDx(((platX(target, game.t + t) % W) + W) % W, h.x);
  game.steered = true;
}
