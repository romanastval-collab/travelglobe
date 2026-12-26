# v28x (план глобуса п. 3): глобус восстанавливается после потери WebGL. iOS отбирает контекст в фоне или при нехватке памяти;
# раньше у полей (js/fields.js) был только webglcontextlost → ok = false, и шар до перезапуска рисовался запасным 2D-стилем без рельефа.
# Сценарий: открыть шар (фикстура trips_main), снимок А → WEBGL_lose_context.loseContext(): ok = false, lost = true, шар — тёмный
# (поля, не 2D-подмена) → restoreContext(): _fields.ok и ready снова true, высоты (tHL) и лёд заведены заново, снимок Б совпадает с А
# (средняя разница < 1,5 из 255). pageerror — 0. Как ведёт себя Safari на iPhone после фона — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_ctxlost.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке
from PIL import Image, ImageChops, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')   # папка для снимков (необязательно)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:300]}]'), flush=True)
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })()""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
VIEW = "() => { const d = window._dbg, g = d.globe; d.ui.touched = true; g.lon0 = 15; g.lat0 = 40; g.k = 1.3; g.dirty = true; }"

async def until(pg, expr, timeout=60000, step=200):
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    return False

async def settle(pg):
    await pg.evaluate(VIEW)
    await until(pg, "(() => { const F = window._fields; let l = F.jobs.length; for (const m of [F.blocks, F.blocks2]) for (const x of m.values()) if (x.loading || x.busy) l++; return l === 0; })()", 30000)
    await pg.evaluate("() => { window._dbg.globe.dirty = true; }"); await asyncio.sleep(1.5)

async def snap(pg, name):
    b = await pg.screenshot()
    if OUT: open(os.path.join(OUT, name), 'wb').write(b)
    return Image.open(io.BytesIO(b)).convert('RGB')

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
            await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
            await ctx.add_init_script(INIT)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
            ok0 = await until(pg, "window._fields && window._fields.ready && window._fields.lastG && window._fields.tHL", 90000)
            chk('поля готовы, высоты заведены (до потери)', ok0)
            await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')", 30000); await asyncio.sleep(3)
            await settle(pg)
            A = await snap(pg, 'ctx_a.png')
            chk('шар рисуется полями (_FG)', await pg.evaluate("() => window._dbg.globe._FG === true"))
            ext = await pg.evaluate("() => { const e = window._fields.gl.getExtension('WEBGL_lose_context'); window.__lc = e; return !!e; }")
            chk('есть WEBGL_lose_context', ext)
            await pg.evaluate("() => window.__lc.loseContext()")
            lost = await until(pg, "window._fields.gl.isContextLost() && window._fields.lost === true && window._fields.ok === false", 5000)
            chk('потеря: ok = false, lost = true', lost)
            await pg.evaluate("() => { window._dbg.globe.dirty = true; }"); await asyncio.sleep(0.4)
            chk('во время потери шар тёмный, не 2D-подмена (_FG)', await pg.evaluate("() => window._dbg.globe._FG === true"))
            await pg.evaluate("() => window.__lc.restoreContext()")
            back = await until(pg, "!window._fields.gl.isContextLost() && window._fields.ok === true && window._fields.ready === true && window._fields.tHL", 90000)
            chk('после restore: _fields.ok и ready true, высоты (tHL) заново', back,
                await pg.evaluate("() => { const F = window._fields; return [F.ok, F.ready, !!F.tHL, F.restoredN, F.lastErr]; }"))
            chk('лёд (ice6) заведён заново', await until(pg, "window._fields.iceOn === true", 20000))
            await settle(pg)
            B = await snap(pg, 'ctx_b.png')
            chk('после restore шар рисуется полями (_FG)', await pg.evaluate("() => window._dbg.globe._FG === true"))
            d = ImageChops.difference(A, B); m = sum(ImageStat.Stat(d).mean) / 3
            chk(f'снимок после restore совпадает с исходным (средняя разница {m:.2f} < 1,5)', m < 1.5, m)
            chk('pageerror — 0', not errs, errs)
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_ctxlost: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
