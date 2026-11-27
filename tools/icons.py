"""Draws the game's icons with the game's own drawing (view.js): pwpy tools/icons.py [game-kit checkout]

The frog on a leaf under the sky, full bleed (the icons are maskable: the picture keeps inside the middle 80 %,
which every launcher shape keeps). Writes public/icons/*.png.
"""
import base64
import pathlib
import sys

KIT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'game-kit')
sys.path.insert(0, str(KIT / 'e2e'))
from common import serve  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

GAME = pathlib.Path(__file__).resolve().parents[1]
JS = '''async ([size, inner]) => {
  const { drawFrog } = await import('./view.js');
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#5fb0ee'); sky.addColorStop(1, '#bfe8ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, size, size);
  const u = (size * inner) / 2.1;   // the frog is about 1.5 units wide and 1.4 tall
  ctx.setTransform(u, 0, 0, u, size / 2, size / 2 + 0.78 * u);
  ctx.fillStyle = '#2a8a36'; ctx.beginPath(); ctx.roundRect(-1.05, 0.14, 2.1, 0.4, 0.2); ctx.fill();
  ctx.fillStyle = '#41b649'; ctx.beginPath(); ctx.roundRect(-1.05, 0.06, 2.1, 0.36, 0.18); ctx.fill();
  ctx.translate(0, 0.02); ctx.scale(1.25, 1.25);
  drawFrog(ctx, { vy: 0, since: 1, face: 1 });
  return cv.toDataURL('image/png');
}'''

with sync_playwright() as p, serve(GAME) as base:
    page = p.chromium.launch().new_page()
    page.goto(base + '/manifest.webmanifest')   # a page of the origin at its root, for the modules
    for name, size, inner in [('icon-512.png', 512, 0.66), ('icon-192.png', 192, 0.66), ('apple-touch-icon.png', 180, 0.74), ('favicon-64.png', 64, 0.92)]:
        url = page.evaluate(JS, [size, inner])
        (GAME / 'public/icons' / name).write_bytes(base64.b64decode(url.split(',', 1)[1]))
        print(name)
