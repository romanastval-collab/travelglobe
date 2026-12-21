# v374 (W-203; Роман 21.12: «от тапа на иконку до запуска приложения слишком много времени горит черный экран»). Первый кадр заставки
# (ночное небо, звёзды, «Travel Lights») — сразу после HTML и CSS, а не после загрузки всех модулей js/. 390×844, CPU ×4 (CDP
# Emulation.setCPUThrottlingRate — приближение iPhone), пустое приложение. Время — по кадрам экрана: CDP Page.startScreencast, у каждого
# кадра своё время отрисовки (metadata.timestamp), от начала навигации (performance.timeOrigin). Кадр «с надписью» — в верхней четверти
# экрана ≥ 2500 светлых пикселей (яркость > 150; надпись — ≈ 3700), «шар виден» — в середине экрана > 5 % пикселей ярче 30.
# 1) VERSION js/app.js = world-vNNN в sw.js.
# 2) Три запуска: первый заход без кэша (localhost), повторный — страница и модули из кэша sw.js (на http sw.js сам не ставится — сценарий
#    регистрирует его, как app.js на https), первый заход по сети 10 Мбит/с, 150 мс. В каждом:
#    — первый кадр с надписью не позже FIRST_MS (по сети — FIRST_NET_MS) от навигации;
#    — это первый кадр заставки: надпись по центру (±3 px) шириной 281 ± 4 px, шара ещё нет;
#    — надпись — картинка <img> больше 32×32 и загружена не позже этого кадра. Так Safari считает страницу «не пустой» (WebKit,
#      visually non-empty: ≥ 200 букв или картинки > 32×32) и показывает её сразу. Без картинки (v373: надпись — контур <svg>, звёзды —
#      фон CSS) Safari ждал конца разбора страницы со всеми модулями (DOMContentLoaded) и шрифта — всё это время экран был чёрным.
#      Сверка: картинка готова раньше DOMContentLoaded (по сети — раньше на ≥ 1 с).
# 3) Заставка не укорочена: от «go» до конца 3,3–3,7 с (v374, Роман: «Заставку нужно оставить 3,5, как и было»).
# Снимки (если задан OUT): first-paint-<запуск>-<мс>.png — кадры 0…1000 мс. Сам Safari (правило WebKit, картинка запуска iOS, запуск
# с экрана «Домой») — нужен iPhone.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_first_paint.py  — или весь набор: sh tests/run.sh
import asyncio, base64, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('OUT')
VERSION = re.search(r"^const VERSION = '(\d+)'", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
W, H = 390, 844
FIRST_MS = 400         # мс: первый кадр заставки, страница с диска или из кэша sw.js (CPU ×4; замер v374 — 120–130)
FIRST_NET_MS = 1200    # мс: то же по сети 10 Мбит/с, 150 мс (замер v374 — ≈ 700: HTML и 270 КБ css/app.css)
GO_END = (3300, 3700)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); localStorage.clear();
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); } } catch (e) { } })();
(() => { const t = () => { const i = document.querySelector('#splash .wm img'); if (!i) return false;
    const f = () => { window.__wmImg = performance.now(); window.__wmPx = i.naturalWidth * i.naturalHeight; };
    if (i.complete && i.naturalWidth) f(); else i.addEventListener('load', f, { once: true }); return true; };
  const mo = new MutationObserver(() => { if (t()) mo.disconnect(); }); mo.observe(document, { childList: true, subtree: true }); })();"""
STAT = """(() => { const n = performance.getEntriesByType('navigation')[0] || {}, m = (x) => { const e = performance.getEntriesByName(x)[0]; return e ? Math.round(e.startTime) : null; };
  const p = {}; for (const e of performance.getEntriesByType('paint')) p[e.name] = Math.round(e.startTime);
  return { origin: performance.timeOrigin, dcl: Math.round(n.domContentLoadedEventStart), fcp: p['first-contentful-paint'] || null, go: m('w-go'), end: m('w-end'),
    sw: !!navigator.serviceWorker.controller, img: window.__wmImg == null ? null : Math.round(window.__wmImg), px: window.__wmPx || 0 }; })()"""
END = "performance.getEntriesByName('w-end').length > 0"

async def until(pg, expr, timeout=30000, step=50):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

def look(png):
    a = np.asarray(Image.open(io.BytesIO(png)).convert('RGB')).astype(np.float32); h, w, _ = a.shape; s = w / W
    lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    top = lum[: int(h * .25)] > 150; ys, xs = np.nonzero(top)
    mid = lum[int(h * .3): int(h * .75), int(w * .15): int(w * .85)]
    wm = None
    if len(xs): wm = {'cx': round(float((xs.min() + xs.max() + 1) / 2 / s), 1), 'w': round(float((xs.max() - xs.min() + 1) / s), 1)}
    return {'n': int(top.sum() / s / s), 'wm': wm, 'globe': round(float((mid > 30).mean()), 3)}

async def measure(b, tag, warm=False, net=False):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
    await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); await ctx.add_init_script(INIT)
    errs = []
    try:
        if warm:   # прогрев: первый запуск, sw.js ставит набор своей версии; второй — уже под sw.js
            pg = await ctx.new_page(); await pg.goto(BASE); await until(pg, END)
            await pg.evaluate("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => true)")
            await pg.reload(); await until(pg, END)
            ok = await pg.evaluate("!!navigator.serviceWorker.controller")
            chk(f'{tag}: страница под sw.js (кэш своей версии)', ok)
            await pg.close()
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto('about:blank')
        cdp = await ctx.new_cdp_session(pg); frames = []
        async def on(e):
            frames.append((e['metadata']['timestamp'], e['data']))
            try: await cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})
            except Exception: pass
        cdp.on('Page.screencastFrame', lambda e: asyncio.ensure_future(on(e)))
        await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        if net:
            await cdp.send('Network.enable')
            await cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 150, 'downloadThroughput': 10e6 / 8, 'uploadThroughput': 5e6 / 8})
        await cdp.send('Page.startScreencast', {'format': 'png', 'maxWidth': W, 'maxHeight': H, 'everyNthFrame': 1})
        await asyncio.sleep(0.3)
        await pg.goto(BASE, wait_until='commit')
        done = await until(pg, END, 60000, 100)
        await asyncio.sleep(0.3)
        await cdp.send('Page.stopScreencast')
        await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        st = await pg.evaluate(STAT)
        o = st['origin'] / 1000
        rows = [(round((ts - o) * 1000), d) for ts, d in frames]
        rows = [(t, d, look(base64.b64decode(d))) for t, d in rows if t >= 0]
        first = next(((t, l) for t, d, l in rows if l['n'] >= 2500), None)
        lim = FIRST_NET_MS if net else FIRST_MS
        chk(f'{tag}: первый кадр заставки с «Travel Lights» ≤ {lim} мс от навигации ({first[0] if first else None} мс; FCP {st["fcp"]}, DOMContentLoaded {st["dcl"]})',
            done and first is not None and first[0] <= lim, [st, first])
        l = first[1] if first else {}
        chk(f'{tag}: это первый кадр заставки — надпись по центру, ширина 281 ± 4, шара нет', first is not None and l['wm'] and abs(l['wm']['cx'] - W / 2) <= 3
            and abs(l['wm']['w'] - 281) <= 4 and l['globe'] < 0.01, l)
        gap = 1000 if net else 0
        chk(f'{tag}: надпись — картинка {st["px"]} px² (> 32×32) готова к первому кадру и раньше DOMContentLoaded{" на ≥ 1 с" if net else ""} — Safari покажет кадр, не дожидаясь модулей (картинка {st["img"]} мс)',
            first is not None and st['img'] is not None and st['px'] > 1024 and st['img'] <= first[0] + 20 and st['img'] < st['dcl'] - gap, st)
        if not net:
            d = (st['end'] or 0) - (st['go'] or 0)
            chk(f'{tag}: заставка не укорочена — от «go» до конца {GO_END[0]}–{GO_END[1]} мс ({d} мс)', GO_END[0] <= d <= GO_END[1], st)
        chk(f'{tag}: pageerror — 0', not errs, errs)
        if OUT:
            for want in (0, 150, 300, 600, 1000):
                fr = [r for r in rows if r[0] <= want]
                if fr: open(os.path.join(OUT, f'first-paint-{tag}-{want:04d}.png'), 'wb').write(base64.b64decode(fr[-1][1]))
        print(f'  {tag}: кадры (мс, светлых px надписи, шар): ' + ', '.join(f'{t}/{l["n"]}/{l["globe"]}' for t, _, l in rows[:12]), flush=True)
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await launch(p, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        try:
            ctx = await b.new_context(); await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
            pg = await ctx.new_page(); await pg.goto(BASE + 'sw.js')
            sw = re.search(r"world-v(\d+)", await pg.content()); sw = sw.group(1) if sw else None
            chk(f'версия: js/app.js {VERSION} = sw.js {sw}', sw == VERSION, [VERSION, sw]); await ctx.close()
            await measure(b, 'first')
            await measure(b, 'sw', warm=True)
            await measure(b, 'net', net=True)
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_first_paint: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
