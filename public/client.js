// The page: screens and input; the rules are in core.js, the drawing in view.js. The shell (window, canvas, sound,
// saving, updates, languages, settings) comes from kit/.
import './lang.js';   // first: it puts the words into the page
import { initNav, toHub, IN_HUB } from './hubnav.js';
import { VERSION } from './version.js';
import { t } from './kit/i18n.js';
import { initShell, makeCanvas, loop, Quality, view as win } from './kit/shell.js';
import { initAudio } from './kit/audio.js';
import { load, save, loadSettings } from './kit/store.js';
import { initUpdate, home as updateHome } from './kit/update.js';
import { addIcons } from './kit/icons.js';
import { $, on, langSheet, settingsSheet, anySheetOpen, versionLabel } from './kit/ui.js';
import { perfStrip } from './kit/perf.js';
import { Game, STEP, W } from './core.js';
import { createView } from './view.js';
import { sfx } from './sounds.js';

addIcons({
  trophy: 'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2z',
});
const SET_KEY = 'hop.settings', SAVE_KEY = 'hop.save';
const settings = loadSettings(SET_KEY, { vol: 0.6, music: 0.4, haptic: true });
const progress = { best: 0, stars: 0, runs: 0, ...load(SAVE_KEY, 1, {}) };
const saveSettings = () => save(SET_KEY, settings);
const saveProgress = () => save(SAVE_KEY, progress);
initAudio(settings);
const query = new URLSearchParams(location.search);
const SENS = 1.3, HOME_HOP = 10;   // the hero moves this many times further than the finger

// ---------- the game ----------
// home: the frog bounces on the ground behind the menu; play; pause; over: it has fallen, the card is coming or shown
let mode = 'home', game = new Game(1), acc = 0, time = 0, whirrAt = 0, hint = 0, shown = { score: -1, stars: -1 }, bot = null;
const newSeed = () => (query.has('seed') ? Number(query.get('seed')) : Math.floor(Math.random() * 4294967296)) >>> 0;
if (query.has('bot')) import('./bot.js').then((m) => { bot = m.botSteer; });

// ---------- screen ----------
let c = null, unit = 40;
const view = createView();
const quality = new Quality();
function resize() {
  c = makeCanvas(document.body, c, { quality: quality.value });
  unit = view.layout(c, win).unit;
}
initShell({ resize });

const perf = perfStrip();
function hud() {
  if (game.score !== shown.score) { shown.score = game.score; $('score').textContent = String(game.score); }
  if (game.stars !== shown.stars) { shown.stars = game.stars; $('starsN').textContent = String(game.stars); }
}
function update(dt) {
  if (mode === 'pause') return;
  time += dt;
  acc = Math.min(acc + dt, 0.1);
  while (acc >= STEP) {
    acc -= STEP;
    if (bot && mode === 'play') bot(game);
    game.step();
    if (mode === 'home' && game.hero.vy > HOME_HOP) game.hero.vy = HOME_HOP;
    for (const e of game.events) {
      if (mode === 'home') continue;
      view.onEvent(e);
      sfx[e.type]?.(e);
    }
    game.events.length = 0;
  }
  if (mode === 'play' && game.hero.fly && time >= whirrAt) { sfx.whirr(game.hero.fly, game.hero.x); whirrAt = time + (game.hero.fly === 'rocket' ? 0.18 : 0.09); }
  if (mode === 'play') {
    hud();
    hint += ((progress.runs < 3 && !game.steered && game.t > 0.8 ? 1 : 0) - hint) * Math.min(1, dt * 6);
    if (game.over) { mode = 'over'; drag = null; }
  } else if (mode === 'over' && game.overT > 0.7 && $('over').hidden) showOver();
}
loop((dt, now) => {
  const t0 = performance.now();
  update(dt);
  view.draw(c, game, mode === 'pause' ? 0 : dt, { best: mode === 'home' ? 0 : best0, hint: mode === 'play' ? hint : 0, time });
  if (perf) perf.draw(c.ctx, c.W, c.H, c.dpr, 'v' + VERSION);
  const work = performance.now() - t0;
  if (perf) perf.frame(now, work);
  if (mode === 'play' && quality.watch(now - (loop.prev ?? now), work)) resize();
  loop.prev = now;
});

// ---------- input: a finger anywhere drags the hero left and right; the arrows or A and D on a keyboard ----------
let drag = null, best0 = 0;
document.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || e.target !== c.cv) return;
  drag = { id: e.pointerId, x: e.clientX };
});
document.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || mode !== 'play') return;
  game.steer(((e.clientX - drag.x) / unit) * SENS);
  drag.x = e.clientX;
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, (e) => { if (drag && e.pointerId === drag.id) drag = null; });
const keys = { left: false, right: false };
const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
const holdKeys = () => { if (mode === 'play') game.hold((keys.right ? 1 : 0) - (keys.left ? 1 : 0)); };
document.addEventListener('keydown', (e) => {
  if (KEY[e.code]) { keys[KEY[e.code]] = true; holdKeys(); return; }
  if (e.repeat || anySheetOpen()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); }
  else if (e.code === 'Space' || e.code === 'Enter') {
    if (document.activeElement?.tagName === 'BUTTON') return;   // the button takes it
    if (mode === 'home' || (mode === 'over' && !$('over').hidden)) startGame(); else if (mode === 'pause') resume();
  }
});
document.addEventListener('keyup', (e) => { if (KEY[e.code]) { keys[KEY[e.code]] = false; holdKeys(); } });

// ---------- screens ----------
const screens = ['home', 'pause', 'over'];
function show(id) { for (const s of screens) $(s).hidden = s !== id; $('hud').hidden = id === 'home' || id === 'over'; }
function showHome() {
  mode = 'home'; game = new Game(1); game.plats.length = 1; game.items.length = 0; view.clear();   // only the ground,
  game.hero.x = game.hero.tx = W * 0.8;                                                    // and small hops beside the menu
  show('home');
  $('bestN').textContent = String(progress.best);
  $('totalN').textContent = String(progress.stars);
  updateHome();
}
function startGame() {
  mode = 'play'; game = new Game(newSeed()); acc = 0; hint = 0; drag = null; best0 = progress.best; shown = { score: -1, stars: -1 };
  view.clear(); holdKeys(); hud();
  show(null);
}
function bank() {   // the run's result goes into the save, once
  if (game.banked) return false;
  game.banked = true;
  const record = game.score > progress.best;
  if (record) progress.best = game.score;
  progress.stars += game.stars; progress.runs++;
  saveProgress();
  return record;
}
function showOver() {
  const record = bank();
  $('overScore').textContent = String(game.score);
  $('overBest').textContent = String(progress.best);
  $('overStars').textContent = '+' + game.stars;
  $('over').classList.toggle('rec', record && progress.runs > 1);
  if (record && progress.runs > 1) sfx.record();
  show('over');
}
function pause() {
  if (mode !== 'play') return;
  mode = 'pause'; drag = null; show('pause'); $('hud').hidden = false;
}
function resume() { mode = 'play'; acc = 0; holdKeys(); show(null); }
function leave() { if (mode !== 'home' && game.t > 0) bank(); showHome(); }
on('btnPlay', startGame);
on('btnPause', pause);
on('btnResume', resume);
on('btnHome', leave);
on('btnAgain', () => { bank(); startGame(); });
on('btnOverAgain', startGame);
on('btnOverHome', showHome);
const langs = langSheet({ beforeReload: saveProgress });
const sets = settingsSheet(settings, { save: saveSettings, preview: sfx.tap });
on('btnLang', () => langs.open());
// opened inside the hub: a button back to it (a step back in the history when the hub is the page before, so that
// "back" in the hub does not lead into the game again)
$('btnHub').hidden = !IN_HUB;
$('btnHub').addEventListener('click', (e) => { e.preventDefault(); toHub(); });
// the phone's "back" (hubnav.js): in a run — the pause (nothing in the pause or on the result card), on the home
// screen — out to the hub
initNav({ inside: () => mode !== 'home', back: () => pause() });
on('btnSet', () => sets.open());
on('btnPauseSet', () => sets.open());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
initUpdate({ button: $('btnUpdate'), idle: () => mode === 'home' && !anySheetOpen() });
versionLabel($('home'), VERSION);
document.title = t('app.name');
showHome();
window.__hop = { get mode() { return mode; }, get game() { return game; }, progress, W, get unit() { return unit; } };   // for the browser checks
