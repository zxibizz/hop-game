// The game's sounds, made of the kit's notes and noise (kit/audio.js). A bounce is heard every half a second for the
// whole run, so it is short and soft; it climbs a ladder while the hero keeps landing higher.
import { note, burst, semi, vary, haptic } from './kit/audio.js';
import { W } from './core.js';

const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];   // pentatonic
const step = (base, n) => semi(base, LADDER[Math.min(LADDER.length - 1, n)]);
const pan = (x) => (x / W - 0.5) * 0.8;

export const sfx = {
  jump(e) {
    const f = step(294, Math.floor(e.combo / 2)) * vary(0.01);
    note(f, { type: 'triangle', vol: 0.11, a: 0.004, dur: 0.11, to: f * 1.35, lp: 2200, pan: pan(e.x) });
  },
  spring(e) {
    note(220, { type: 'triangle', vol: 0.2, a: 0.004, dur: 0.38, to: 880, lp: 2600, pan: pan(e.x) });
    note(440, { type: 'sine', vol: 0.08, dur: 0.3, to: 1320, delay: 0.04, pan: pan(e.x) });
    haptic(15);
  },
  break(e) {
    burst({ type: 'bandpass', f0: 1800, f1: 500, q: 1, vol: 0.2, dur: 0.12, pan: pan(e.x) });
    note(200 * vary(0.05), { type: 'triangle', vol: 0.1, dur: 0.08, to: 120, lp: 1200, pan: pan(e.x) });
  },
  star(e) {
    const f = step(659, (e.n - 1) % 6);
    note(f, { type: 'sine', vol: 0.12, dur: 0.16, pan: pan(e.x) });
    note(f * 2, { type: 'sine', vol: 0.05, dur: 0.22, delay: 0.03, pan: pan(e.x) });
  },
  fall() {
    note(520, { type: 'triangle', vol: 0.18, a: 0.01, dur: 0.6, to: 150, lp: 1800 });
    haptic(40);
  },
  record() {
    for (const [i, n] of [0, 4, 7, 12].entries()) note(semi(523, n), { type: 'triangle', vol: 0.14, dur: 0.22, delay: 0.25 + i * 0.09, lp: 2600 });
  },
  tap() { note(523, { type: 'triangle', vol: 0.12, dur: 0.1, lp: 2400 }); },
};
