// The game's sounds, made of the kit's notes and noise (kit/audio.js). A bounce is heard every half a second for the
// whole run, so it is short and soft; it climbs a ladder while the hero keeps landing higher.
import { note, burst, knock, semi, vary, haptic } from './kit/audio.js';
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
  // a bonus taken: a bright rising chord
  bonus(e) {
    for (const [i, n] of [0, 4, 7, 12].entries()) note(semi(523, n), { type: 'triangle', vol: 0.13, dur: 0.18, delay: i * 0.05, lp: 3000, pan: pan(e.x) });
    haptic(12);
  },
  flyEnd() { note(660, { type: 'sine', vol: 0.08, dur: 0.25, to: 330 }); },
  // flying: called a few times a second while it lasts
  whirr(kind, x) {
    if (kind === 'rocket') burst({ type: 'bandpass', f0: 700, f1: 900, q: 0.8, vol: 0.12, a: 0.03, dur: 0.22, pan: pan(x) });
    else note(180 * vary(0.03), { type: 'sawtooth', vol: 0.05, a: 0.01, dur: 0.1, lp: 900, pan: pan(x) });
  },
  // a beetle squashed from above: a squishy boing
  stomp(e) {
    burst({ type: 'lowpass', f0: 900, f1: 200, vol: 0.18, dur: 0.1, pan: pan(e.x) });
    note(330, { type: 'triangle', vol: 0.16, dur: 0.22, to: 660, lp: 2400, delay: 0.03, pan: pan(e.x) });
    haptic(20);
  },
  knock(e) { burst({ type: 'bandpass', f0: 1500, f1: 600, q: 1, vol: 0.14, dur: 0.1, pan: pan(e.x) }); },
  // the bubble pops instead of the run ending, or bounces the hero up from the bottom
  pop(e) {
    burst({ type: 'highpass', f0: 2000, q: 0.6, vol: 0.2, dur: 0.06, pan: pan(e.x) });
    note(880, { type: 'sine', vol: 0.12, dur: 0.15, to: 440, pan: pan(e.x) });
    haptic(30);
  },
  save(e) {
    note(300, { type: 'sine', vol: 0.16, dur: 0.4, to: 900, pan: pan(e.x) });
    burst({ type: 'highpass', f0: 2000, q: 0.6, vol: 0.16, dur: 0.06, delay: 0.3, pan: pan(e.x) });
    haptic(30);
  },
  hit(e) {
    knock(1, { f: 240, pan: pan(e.x) });
    note(520, { type: 'triangle', vol: 0.16, a: 0.01, dur: 0.6, to: 150, lp: 1800, delay: 0.1 });
    haptic(50);
  },
  // a hero bought: a little fanfare; not enough stars: a soft no
  buy() {
    for (const [i, n] of [0, 4, 7, 12, 16].entries()) note(semi(523, n), { type: 'triangle', vol: 0.14, dur: 0.2, delay: i * 0.07, lp: 3000 });
    haptic(20);
  },
  no() { note(220, { type: 'triangle', vol: 0.12, dur: 0.16, to: 180, lp: 1400 }); note(196, { type: 'triangle', vol: 0.1, dur: 0.18, delay: 0.12, to: 160, lp: 1400 }); },
  tap() { note(523, { type: 'triangle', vol: 0.12, dur: 0.1, lp: 2400 }); },
};
