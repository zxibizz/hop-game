// The page: screens and input; the rules are in core.js, the drawing in view.js. The shell (window, canvas, sound,
// saving, updates, languages, settings) comes from kit/.
import './lang.js';   // first: it puts the words into the page
import { initNav, toHub, IN_HUB } from './hubnav.js';
import { VERSION } from './version.js';
import { t } from './kit/i18n.js';
import { initShell, makeCanvas, loop, Quality, view as win, clamp } from './kit/shell.js';
import { initAudio, setTracks, muffleMusic } from './kit/audio.js';
import { load, save, loadSettings } from './kit/store.js';
import { initUpdate, home as updateHome } from './kit/update.js';
import { addIcons } from './kit/icons.js';
import { $, on, langSheet, settingsSheet, switchRow, sheet, doneButton, anySheetOpen, versionLabel } from './kit/ui.js';
import { icon } from './kit/icons.js';
import { perfStrip } from './kit/perf.js';
import { Game, STEP, W, leanOf } from './core.js';
import { createView } from './view.js';
import { sfx } from './sounds.js';
import { BIOMES, biomeOf } from './biomes.js';
import { HEROES, heroPicture } from './heroes.js';

addIcons({
  trophy: 'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5 5 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5 5 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2z',
  speed: 'M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z',
  tilt: 'M16.48 2.52c3.27 1.55 5.61 4.72 5.97 8.48h1.5C23.44 4.84 18.29 0 12 0l-.66.03 3.81 3.81 1.33-1.32zm-6.25-.77c-.59-.59-1.54-.59-2.12 0L1.75 8.11c-.59.59-.59 1.54 0 2.12l12.02 12.02c.59.59 1.54.59 2.12 0l6.36-6.36c.59-.59.59-1.54 0-2.12L10.23 1.75zm4.6 19.44L2.81 9.17l6.36-6.36 12.02 12.02-6.36 6.36zm-7.31.29C4.25 19.94 1.91 16.76 1.55 13H.05C.56 19.16 5.71 24 12 24l.66-.03-3.81-3.81-1.33 1.32z',
});
const SET_KEY = 'hop.settings', SAVE_KEY = 'hop.save';
const settings = loadSettings(SET_KEY, { vol: 0.6, music: 0.4, haptic: true, tilt: false, sens: 0.5 });   // sens: 0..1, 0.5 — as designed
// stars: the wallet (taken in runs, spent on heroes); heroes: the ones bought; hero: the one playing
const progress = { best: 0, stars: 0, runs: 0, heroes: ['frog'], hero: 'frog', ...load(SAVE_KEY, 1, {}) };
if (!Array.isArray(progress.heroes)) progress.heroes = ['frog'];
if (!progress.heroes.includes(progress.hero)) progress.hero = progress.heroes[0] || 'frog';
const saveSettings = () => save(SET_KEY, settings);
const saveProgress = () => save(SAVE_KEY, progress);
initAudio(settings, { tracks: [BIOMES[0].id] });   // music: one track a world, public/music/<world>.mp3
const query = new URLSearchParams(location.search);
const SENS = 1, HOME_HOP = 10;   // the hero moves this many times further than the finger (times the sensitivity setting;
                                // 1.3 felt too quick on an iPhone)

// ---------- the game ----------
// home: the frog bounces on the ground behind the menu; play; pause; over: it has fallen, the card is coming or shown
let mode = 'home', game = new Game(1), acc = 0, time = 0, whirrAt = 0, playing = null, hint = 0, shown = { score: -1, stars: -1 }, bot = null;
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
  // the world's own music: on the home screen the first world's
  const tune = mode === 'home' ? BIOMES[0].id : biomeOf(game.cam + win.h / unit / 2).id;
  if (tune !== playing) { playing = tune; setTracks([tune]); }
  if (mode === 'play') game.hero.tilt = settings.tilt && tilt.seen && !drag ? clamp(tilt.v * sensK(), -1.6, 1.6) : null;
  if (mode === 'play' && game.hero.fly && time >= whirrAt) { sfx.whirr(game.hero.fly, game.hero.x); whirrAt = time + (game.hero.fly === 'rocket' ? 0.18 : 0.09); }
  if (mode === 'play') {
    hud();
    hint += ((progress.runs < 3 && !game.steered && game.t > 0.8 ? 1 : 0) - hint) * Math.min(1, dt * 6);
    if (game.over) { mode = 'over'; drag = null; muffleMusic(true); }
  } else if (mode === 'over' && game.overT > 0.7 && $('over').hidden) showOver();
}
loop((dt, now) => {
  const t0 = performance.now();
  update(dt);
  view.draw(c, game, mode === 'pause' ? 0 : dt, { best: mode === 'home' ? 0 : best0, hint: mode === 'play' && !settings.tilt ? hint : 0, time, hero: progress.hero });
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
  game.steer(((e.clientX - drag.x) / unit) * SENS * sensK());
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

// ---------- tilt (a setting, phones only): the phone leaning left or right steers ----------
// The lean is how far the screen's right edge is below level (core.js leanOf: from the whole pose, not gamma alone).
// A few degrees count as none, 25 is full speed, on a curve (gentle near the middle, for small corrections), and the
// readings are smoothed (a hand shakes). iPhones ask the player first, and only from a tap.
const CAN_TILT = typeof DeviceOrientationEvent !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const tilt = { v: 0, seen: false, on: false };
function onTilt(e) {
  if (e.gamma == null || e.beta == null) return;
  tilt.seen = true;
  const lean = leanOf(e.beta, e.gamma, screen.orientation ? screen.orientation.angle : (window.orientation || 0));
  const DEAD = 3, FULL = 25;   // (the right edge goes down less than the turn of a steep-held phone: a bit sooner than 30)
  const lin = Math.abs(lean) < DEAD ? 0 : clamp((lean - Math.sign(lean) * DEAD) / (FULL - DEAD), -1, 1);
  tilt.v += (Math.sign(lin) * Math.abs(lin) ** 1.6 - tilt.v) * 0.3;
}
function listenTilt(on) {
  if (on === tilt.on) return;
  tilt.on = on;
  if (on) addEventListener('deviceorientation', onTilt); else { removeEventListener('deviceorientation', onTilt); tilt.v = 0; tilt.seen = false; }
}
// from a tap: true when the phone lets the page see its tilt
function askTilt() {
  const ask = typeof DeviceOrientationEvent.requestPermission === 'function' ? DeviceOrientationEvent.requestPermission() : Promise.resolve('granted');
  return Promise.resolve(ask).then((r) => r === 'granted', () => false);
}
// sensitivity, finger and tilt alike: 0..1 on the slider, ×0.5..×1.5 (0.5 — ×1)
const sensK = () => 0.5 + settings.sens;
function sensRow() {
  const l = document.createElement('label');
  l.className = 'sl';
  l.innerHTML = `${icon('speed')}<input type="range" min="0" max="100" step="5" aria-label="${t('a11y.sens')}">`;
  const input = l.querySelector('input');
  input.value = String(Math.round(settings.sens * 100));
  input.addEventListener('input', () => { settings.sens = Number(input.value) / 100; });
  input.addEventListener('change', saveSettings);
  return l;
}
const tiltRow = CAN_TILT ? switchRow('tilt', t('a11y.tilt'), () => settings.tilt, (v) => {
  settings.tilt = v; saveSettings();
  if (!v) { listenTilt(false); return; }
  askTilt().then((ok) => {
    if (!settings.tilt) return;   // switched off again meanwhile
    if (!ok) { tiltRefused(); return; }
    listenTilt(true);
  });
}) : null;
if (!CAN_TILT) settings.tilt = false;
// the phone said no: the setting goes off (and the swipe hint comes back)
function tiltRefused() {
  settings.tilt = false; saveSettings(); listenTilt(false);
  if (tiltRow) tiltRow.querySelector('.sw').sync();
}

// ---------- heroes: bought with the stars of the runs ----------
const heroesSheet = sheet('heroesSheet', { label: t('heroes'), cls: 'heroes-sheet' });
const pictures = new Map();
const pictureOf = (id) => { if (!pictures.has(id)) pictures.set(id, heroPicture(id, 160)); return pictures.get(id); };
function heroesHome() {
  $('heroPic').src = pictureOf(progress.hero);
  $('heroesN').textContent = `${progress.heroes.length}/${HEROES.length}`;
  $('totalN').textContent = String(progress.stars);
}
function drawHeroes() {
  const card = heroesSheet.card;
  card.innerHTML = '';
  const wallet = document.createElement('span');
  wallet.className = 'pill num'; wallet.setAttribute('aria-label', t('a11y.stars'));
  wallet.innerHTML = `${icon('star')}<span>${progress.stars}</span>`;
  const grid = document.createElement('div');
  grid.className = 'heroes';
  for (const h of HEROES) {
    const owned = progress.heroes.includes(h.id), b = document.createElement('button');
    b.className = 'hero' + (h.id === progress.hero ? ' on' : '') + (owned ? '' : ' locked') + (!owned && progress.stars < h.cost ? ' poor' : '');
    b.setAttribute('aria-label', t('hero.' + h.id));
    b.innerHTML = `<img alt="" src="${pictureOf(h.id)}"><span class="tag num">${owned ? (h.id === progress.hero ? icon('done') : '') : icon('star') + h.cost}</span>`;
    b.addEventListener('click', () => pickHero(h, b));
    grid.append(b);
  }
  card.append(wallet, grid, doneButton(() => heroesSheet.close()));
}
function pickHero(h, b) {
  if (!progress.heroes.includes(h.id)) {
    if (progress.stars < h.cost) {   // not enough stars yet: a shake
      sfx.no();
      b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      return;
    }
    progress.stars -= h.cost; progress.heroes.push(h.id);
    sfx.buy();
  } else sfx.tap();
  progress.hero = h.id;
  saveProgress();
  drawHeroes(); heroesHome();
}

// ---------- screens ----------
const screens = ['home', 'pause', 'over'];
function show(id) { for (const s of screens) $(s).hidden = s !== id; $('hud').hidden = id === 'home' || id === 'over'; }
function showHome() {
  mode = 'home'; game = new Game(1); game.plats.length = 1; game.items.length = 0; view.clear();   // only the ground,
  game.hero.x = game.hero.tx = W * 0.8;                                                    // and small hops beside the menu
  show('home');
  $('bestN').textContent = String(progress.best);
  heroesHome();
  muffleMusic(false);
  updateHome();
}
function startGame() {
  mode = 'play'; game = new Game(newSeed()); acc = 0; hint = 0; drag = null; best0 = progress.best; shown = { score: -1, stars: -1 };
  view.clear(); holdKeys(); hud();
  muffleMusic(false);
  if (settings.tilt) askTilt().then((ok) => { if (!settings.tilt) return; if (ok) listenTilt(true); else tiltRefused(); });   // (the tap on play: iPhones ask again on every visit)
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
const sets = settingsSheet(settings, { save: saveSettings, music: true, preview: sfx.tap, rows: [sensRow, ...(tiltRow ? [tiltRow] : [])] });
on('btnHeroes', () => { drawHeroes(); heroesSheet.show(); });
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
window.__hop = { get mode() { return mode; }, get game() { return game; }, progress, W, get unit() { return unit; }, get music() { return playing; } };   // for the browser checks
