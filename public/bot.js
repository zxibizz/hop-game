// A player for the tests and the browser checks (?bot): it climbs the sure path one platform at a time and goes where
// that platform will be when it gets there. It proves that a generated world can be climbed: the path never asks for
// a frail leaf, and a beetle never hangs between two platforms of the path that follow each other.
import { W, G, platX, wrapDx } from './core.js';

const usable = (p) => p.path && !p.broken && !p.gone;

export function botSteer(game) {
  const h = game.hero;
  let target = null;
  if (h.vy > 0 && !h.fly) {   // rising: the next platform of the path above the one it bounced off
    const limit = h.y + (h.vy * h.vy) / (2 * G) - 0.2;
    for (const p of game.plats) {
      if (usable(p) && p.y > h.lastY + 0.01 && p.y < limit && (!target || p.y < target.y)) target = p;
    }
  }
  if (!target) {   // falling or flying: the nearest one below
    for (const p of game.plats) {
      if (usable(p) && p.y < h.y - 0.02 && (!target || p.y > target.y)) target = p;
    }
  }
  if (!target) return;
  const v = h.fly ? -1 : h.vy, fall = Math.max(0, h.y - target.y);
  const t = (v + Math.sqrt(Math.max(0, v * v + 2 * G * fall))) / G;
  h.tx = h.x + wrapDx(((platX(target, game.t + t) % W) + W) % W, h.x);
  game.steered = true;
}
