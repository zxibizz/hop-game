# Hop (hop-game)

Jump up the beanstalk: no ads, works offline.

A vertical jumper for the family: a frog climbs a beanstalk. It bounces by itself; a finger dragged anywhere (or the
arrow keys) steers it left and right, the field wraps around its sides, and falling below the screen ends the run.
Green leaves hold, blue ones move, brown ones break, a mushroom throws far up. The score is the height.

## Layout

- `public/` — the game, served as it is (no build step):
  - `core.js` — the rules, with no browser: physics in fixed steps, the world from a seeded generator (a sure path of
    platforms never more than 85 % of a jump apart, harder with height for ever);
  - `view.js` — drawing; `sounds.js` — sounds; `client.js` — screens and input;
  - `bot.js` — a player for the tests and for `?bot` in the browser (`?seed=N` fixes the world); `lang.js` and `lang/<code>.js` — the game's words in 13 languages;
  - `version.js`, `sw.js` — the version and the offline cache (`tools/release.mjs` writes both);
  - `kit/` — the shell from [game-kit](https://github.com/zxibizz/game-kit): screen and canvas, sound, saving,
    updates, languages, settings. **Not edited here**: change it in game-kit and run `tools/kit-sync.mjs`.
- `server/` — Node 22 without dependencies: static files and `/healthz`.
- `test/` — `node --test test/*.test.js`: `core.test.js` (the rules; a bot climbs hundreds of worlds), `kit.test.js`
  comes from game-kit.
- `e2e/play.py` — the game in Chromium (`pwpy e2e/play.py`), screenshots in `~/tmp/e2e/hop/`.
- `tools/icons.py` — draws the icons with the game's own frog.

## Develop

```sh
npm start                      # http://localhost:8080
node --test test/*.test.js
node tools/release.mjs --assets   # after adding or removing a file in public/
```

## Release

Every change in `public/` needs a new version, or devices stay on the old one:

```sh
node tools/release.mjs X.Y.Z   # version.js, sw.js, package.json and the offline file list
git commit -am "release: X.Y.Z" && git tag vX.Y.Z && git push origin main vX.Y.Z
```

The tag builds `ghcr.io/zxibizz/hop-game:X.Y.Z` (GitHub Actions, after the tests).

## game-kit

`kit.lock.json` records the version of game-kit and the hashes of its files. To move to another version:

```sh
node tools/kit-sync.mjs ../game-kit --ref vX.Y.Z
node --test test/*.test.js && node tools/release.mjs <next version>
```
