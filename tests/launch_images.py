# v142: картинки запуска iOS (apple-touch-startup-image) = первый кадр приложения: ночное небо, звёзды и «Travel Lights» (css/app.css #splash).
# Кадр снимается в браузере без скриптов (то, что видно до запуска js/app.js). v150: статус-бар 'default' — страница начинается под часами,
# поэтому кадр — высотой экрана без строки часов (sat), а сверху строка часов заливается цветом верха страницы.
# Запуск (из корня, сервер на порту): python3 -m http.server 9050 & python3 tests/launch_images.py 9050 → icons/launch-*.png + ссылки для index.html
# Нужны playwright и Pillow. Поменяли заставку (фон, звёзды, «Travel Lights», отступ) — перегенерировать и заменить ссылки в index.html
import asyncio, io, os, sys
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
# (ширина, высота в pt, масштаб, верхний отступ safe-area в pt; модели)
DEVICES = [
    (440, 956, 3, 62),   # 16 Pro Max, 17 Pro Max
    (430, 932, 3, 59),   # 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
    (420, 912, 3, 68),   # iPhone Air
    (402, 874, 3, 62),   # 16 Pro, 17, 17 Pro
    (393, 852, 3, 59),   # 14 Pro, 15, 15 Pro, 16
    (390, 844, 3, 47),   # 12, 12 Pro, 13, 13 Pro, 14, 16e
    (428, 926, 3, 47),   # 12 Pro Max, 13 Pro Max, 14 Plus
    (414, 896, 3, 44),   # XS Max, 11 Pro Max
    (414, 896, 2, 48),   # XR, 11
    (375, 812, 3, 50),   # 12 mini, 13 mini (у X, XS, 11 Pro отступ 44 — «Travel Lights» на 6 pt выше картинки)
    (414, 736, 3, 20),   # 6s Plus … 8 Plus
    (375, 667, 2, 20),   # SE 2/3, 6s … 8
]
# v298 (Роман 18.12: «бесит чёрный экран»; лимит ≤ 30 КБ на картинку): небо снимка — с шумом сглаживания градиента (Chrome),
# он раздувал PNG до 80–95 КБ. Небо считается заново тем же градиентом, что #splash::before (radial-gradient(130% 80% at 50% 0%,
# --night-top 0%, --night-1 55%, --night-0 100%)) без шума; из снимка берутся только звёзды и «Travel Lights» (отличие от неба > 3)
TOP, C1, C0 = np.array([8, 10, 16]), np.array([4, 5, 8]), np.array([4, 5, 8])
def clean(page):
    a = np.asarray(page).astype(np.int16); H, W, _ = a.shape
    y, x = np.mgrid[0:H, 0:W]; t = np.sqrt(((x + .5 - W / 2) / (1.3 * W)) ** 2 + ((y + .5) / (0.8 * H)) ** 2)
    k1 = np.clip(t / .55, 0, 1)[..., None]; k2 = np.clip((t - .55) / .45, 0, 1)[..., None]
    g = np.where(t[..., None] < .55, TOP + (C1 - TOP) * k1, C1 + (C0 - C1) * k2)
    g = np.rint(g).astype(np.int16)
    m = (np.abs(a - g).max(axis=2) > 3)[..., None]
    return Image.fromarray(np.where(m, a, g).astype(np.uint8), 'RGB')
def name(w, h, s): return f'icons/launch-{w * s}x{h * s}.png'
async def main(port, chrome=None):
    links = []
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': chrome} if chrome else {}))
        for w, h, s, sat in DEVICES:
            pg = await b.new_page(viewport={'width': w, 'height': h - sat}, device_scale_factor=s, bypass_csp=True)
            await pg.route('**/js/*.js', lambda r: r.abort())   # только HTML и CSS — первый кадр
            await pg.goto(f'http://localhost:{port}/')
            await pg.add_style_tag(content=':root { --sat: 0px !important; }')
            await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(300)
            page = clean(Image.open(io.BytesIO(await pg.screenshot())).convert('RGB'))
            im = Image.new('RGB', (w * s, h * s), page.getpixel((2, 2)))
            im.paste(page, (0, sat * s))
            assert im.size == (w * s, h * s), im.size
            im.quantize(24, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(name(w, h, s), optimize=True)   # v298: 24 цвета (было 64)
            links.append(f'<link rel="apple-touch-startup-image" href="{name(w, h, s)}" media="(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {s}) and (orientation: portrait)">')
            await pg.close()
        await b.close()
    print('\n'.join(links))
    sz = [os.path.getsize(name(w, h, s)) for w, h, s, _ in DEVICES]
    print(sum(sz) // 1024, 'КБ всего, наибольшая', max(sz) // 1024, 'КБ', file=sys.stderr)
    assert max(sz) <= 30 * 1024 and sum(sz) <= 300 * 1024, sz   # v298: бюджет — ≤ 30 КБ каждая, ≤ 300 КБ все
if __name__ == '__main__':
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else '9050', os.environ.get('CHROME')))
