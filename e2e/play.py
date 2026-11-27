"""The game in Chromium: pwpy e2e/play.py [game-kit checkout]

- the home screen shows the frog on the ground; play starts a run; a drag moves the hero as far as the finger;
- left alone on a fixed seed the hero falls: the card shows the score, the record and the stars are saved and shown
  on the home screen after a reload;
- the bot (?bot) climbs for a while with no errors; pause stops the world;
- every world (biomes.js) is drawn: the hero is moved up through all of them, a screenshot in each, the beetles and
  bonuses there are drawn with no errors;
- the field fits phones upright and on their side and a tablet;
- heroes: one bought with stars and picked (the wallet goes down, the pick is saved), a dear one is not;
- music: the track follows the world on the screen (the first world's on the home screen);
- tilt (phones): the switch is in the settings, and with it on a phone leaning right sends the hero right.
The shell itself (offline, update, iPhone window, languages) is checked by game-kit's e2e/shell.py.
Screenshots: ~/tmp/e2e/hop/.
"""
import pathlib
import sys

KIT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'game-kit')
sys.path.insert(0, str(KIT / 'e2e'))
from common import Check, serve, shots, watch_errors  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

GAME = pathlib.Path(__file__).resolve().parents[1]
OUT = shots(GAME)


def main():
    c = Check('hop: play')
    with sync_playwright() as p, serve(GAME) as base:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
        page = ctx.new_page()
        errors = watch_errors(page)
        page.goto(base + '/?seed=5')
        page.wait_for_selector('#home:not([hidden])')
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / 'home.png'))
        page.click('#btnPlay')
        page.wait_for_function('__hop.mode === "play"')
        page.wait_for_timeout(1200)
        page.screenshot(path=str(OUT / 'hint.png'))
        x0 = page.evaluate('__hop.game.hero.x')
        page.mouse.move(100, 600)
        page.mouse.down()
        page.mouse.move(160, 600, steps=4)
        page.wait_for_timeout(250)
        x1 = page.evaluate('__hop.game.hero.x')
        page.mouse.up()
        want = 60 / page.evaluate('__hop.unit')
        c.ok(abs((x1 - x0) - want) < 0.15, f'a drag of 60 px moves the hero {x1 - x0:.2f} units (as far as the finger at the middle sensitivity: {want:.2f})')
        page.keyboard.down('ArrowLeft')
        page.wait_for_timeout(300)
        page.keyboard.up('ArrowLeft')
        c.ok(page.evaluate('__hop.game.hero.x') < x1 - 1, 'the left arrow steers')

        page.click('#btnPause')
        t0 = page.evaluate('__hop.game.t')
        page.wait_for_timeout(300)
        c.ok(page.evaluate('__hop.mode') == 'pause' and page.evaluate('__hop.game.t') == t0, 'pause stops the world')
        page.screenshot(path=str(OUT / 'pause.png'))
        page.click('#btnResume')

        # off every leaf: remove them and wait for the fall
        page.evaluate('__hop.game.height = 37.5; __hop.game.stars = 4; __hop.game.cam = 30; __hop.game.plats.length = 0')
        page.wait_for_selector('#over:not([hidden])', timeout=8000)
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / 'over.png'))
        c.ok(page.inner_text('#overScore') == '37' and page.inner_text('#overStars') == '+4', 'the card shows the score and the stars')
        page.reload()
        page.wait_for_selector('#home:not([hidden])')
        c.ok(page.inner_text('#bestN') == '37' and page.inner_text('#totalN') == '4', 'the record and the stars are saved')

        # the bot plays
        page.goto(base + '/?seed=5&bot')
        page.click('#btnPlay')
        for k, wait in enumerate([2500, 6000, 9000, 14000]):
            page.wait_for_timeout(wait)
            page.screenshot(path=str(OUT / f'bot-{k}.png'))
        h = page.evaluate('__hop.game.height')
        c.ok(page.evaluate('__hop.mode') == 'play' and h > 80, f'the bot climbs: {h:.0f} in half a minute')

        # every world: up through all of them (only up — the world below the screen is gone), the bubble on
        ids = page.evaluate("import('./biomes.js').then((m) => [m.BIOMES.map((b) => b.id), m.SPAN])")
        seen = {'foes': 0, 'bonuses': 0}
        for i, name in enumerate(ids[0]):
            y = max(h + 10, i * ids[1] + 45)
            page.evaluate('''(y) => { const g = __hop.game; Object.assign(g.hero, { y, vy: 0, lastY: y - 20, shield: true });
              g.cam = y - 8.5; g.height = Math.max(g.height, y); g.fill(); }''', y)
            page.wait_for_timeout(1500)
            page.screenshot(path=str(OUT / f'world-{i}-{name}.png'))
            n = page.evaluate('[__hop.game.foes.length, __hop.game.items.filter((s) => s.kind !== "star").length]')
            seen['foes'] += n[0]; seen['bonuses'] += n[1]
            h = page.evaluate('__hop.game.height')
            tune = page.evaluate('__hop.music')
            if y == i * ids[1] + 45 and tune != name: c.ok(False, f'music in {name}: {tune}')   # (unless the bot is past it already)
        c.ok(page.evaluate('__hop.mode') == 'play', f'all {len(ids[0])} worlds drawn, each with its own music, still playing ({seen["foes"]} beetles, {seen["bonuses"]} bonuses on the way)')
        ctx.close()

        # heroes
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        page = ctx.new_page()
        errors += watch_errors(page)
        page.goto(base + '/')
        page.wait_for_selector('#home:not([hidden])')
        c.ok(page.evaluate('__hop.music') == 'meadow', 'music: the first world on the home screen')
        page.evaluate("localStorage.setItem('hop.save', JSON.stringify({ f: 1, v: { best: 37, stars: 100, runs: 3, heroes: ['frog'], hero: 'frog' } }))")
        page.reload(); page.wait_for_selector('#home:not([hidden])')
        page.click('#btnHeroes'); page.wait_for_selector('#heroesSheet:not([hidden])')
        n = page.locator('.heroes .hero').count()
        page.locator('.heroes .hero').nth(1).click()
        page.locator('.heroes .hero').nth(n - 1).click()
        sv = page.evaluate("JSON.parse(localStorage.getItem('hop.save')).v")
        c.ok(sv['heroes'] == ['frog', 'kitten'] and sv['hero'] == 'kitten' and sv['stars'] == 40,
             f'heroes: the kitten bought for 60 and picked, the dearest not ({sv["heroes"]}, {sv["hero"]}, {sv["stars"]} left)')
        page.screenshot(path=str(OUT / 'heroes.png'))
        page.keyboard.press('Escape')
        c.ok(page.inner_text('#heroesN') == f'2/{n}' and page.inner_text('#totalN') == '40', 'heroes: the home screen shows them')
        ctx.close()

        # tilt on a phone: the switch, and the hero going the way the phone leans
        ctx = b.new_context(**p.devices['Pixel 7'], permissions=['accelerometer', 'gyroscope', 'magnetometer'])   # (a real Android phone allows them)
        page = ctx.new_page()
        errors += watch_errors(page)
        page.goto(base + '/?seed=5')
        page.wait_for_selector('#home:not([hidden])')
        page.click('#btnSet'); page.wait_for_selector('#kitSettings:not([hidden])')
        sw = page.locator('#kitSettings .sw[aria-label]').last
        c.ok(sw.get_attribute('aria-label') == 'Steer by tilting the phone', f'tilt: a switch in the settings ({sw.get_attribute("aria-label")})')
        sw.click(); page.wait_for_timeout(200)
        c.ok(page.evaluate("JSON.parse(localStorage.getItem('hop.settings')).v.tilt") is True, 'tilt: switched on and saved')
        page.keyboard.press('Escape')
        page.click('#btnPlay'); page.wait_for_timeout(300)
        x0, dx = page.evaluate('__hop.game.hero.x'), 0
        for _ in range(12):   # (small steps added up: more than half the field in all would read the wrong way round)
            page.evaluate("window.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta: 10, gamma: 18 }))")
            page.wait_for_timeout(50)
            x1 = page.evaluate('__hop.game.hero.x')
            dx += ((x1 - x0 + 4.5) % 9) - 4.5; x0 = x1
        tv = page.evaluate('__hop.game.hero.tilt')
        c.ok(tv is not None and tv > 0.3 and dx > 1, f'tilt: leaning right sends the hero right (tilt {tv}, moved {dx:.2f})')
        ctx.close()

        for name, w, hh in [('phone-side', 844, 390), ('tablet', 820, 1180), ('small', 320, 568)]:
            ctx = b.new_context(viewport={'width': w, 'height': hh}, device_scale_factor=2)
            page = ctx.new_page()
            errors += watch_errors(page)
            page.goto(base + '/?seed=5&bot')
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / f'{name}-home.png'))
            page.click('#btnPlay')
            page.wait_for_timeout(5000)
            page.screenshot(path=str(OUT / f'{name}.png'))
            unit = page.evaluate('__hop.unit')
            c.ok(unit * 9 <= w + 0.5 and unit >= 20, f'{name}: the field is {unit * 9:.0f} px of {w}, the hero about {unit:.0f} px')
            ctx.close()
        c.ok(not errors, 'no errors in the console' + (f': {errors[:3]}' if errors else ''))
        b.close()
    c.done()


main()
