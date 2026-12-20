# v298 (Роман 18.12: «бесит чёрный экран, который долго висит; бесит, как появляется шар; бесит контурный шар»): заставка «Прорисовка».
# 1) Дом на заставке с первого кадра: после первого запуска в localStorage 'world-splash-home' (место и значок дома), на следующем
#    запуске js/boot.js ставит точку до загрузки модулей (app.js не отдаём — проверяется кадр без модулей); место — где дом на глобусе.
# 2) Контурного шара нет: проявление (w-go) начинается, когда поля готовы (w-fields ≤ w-go); пока не готовы — покров полный.
# 3) После заставки: #splash удалён, касание в центре шара попадает в canvas#globe, ошибок страницы нет.
# 4) Пропуск тапом, «Уменьшение движения», поля не пришли (base.webp не отдаётся) — заставка кончается, #splash удалён, без ошибок.
# Как это выглядит на iPhone (картинки запуска iOS, время до полей) — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_intro.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => { try { if (!localStorage.getItem('moy-globus-data-v1')) localStorage.setItem('moy-globus-data-v1', %s);
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); } catch (e) { } })();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
GONE = "performance.getEntriesByName('w-end').length > 0 && !document.getElementById('splash')"
MARK = "(n) => { const e = performance.getEntriesByName(n)[0]; return e ? e.startTime : null; }"

async def until(pg, expr, timeout=15000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

async def after(pg, errs, tag):
    chk(f'{tag}: заставка кончилась, #splash удалён', await until(pg, GONE, 30000))
    await asyncio.sleep(0.5)
    hit = await pg.evaluate("(() => { const g = window._dbg.globe, e = document.elementFromPoint(g.cx, g.cy); return e && (e.tagName + '#' + e.id); })()")
    chk(f'{tag}: касание в центре шара — canvas#globe (щипок работает)', hit == 'CANVAS#globe', hit)
    chk(f'{tag}: pageerror — 0', not errs, errs)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        try:
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
            await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
            await ctx.add_init_script(INIT)
            # 1–3: первый запуск «Прорисовки»
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE + '?intro=E')
            await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000)
            st = await pg.evaluate(f"(() => {{ const m = {MARK}; return {{ go: m('w-go'), f: m('w-fields'), surf: m('w-surf') }}; }})()")
            chk('контурного шара нет: проявление начинается, когда поля готовы (w-fields ≤ w-go)', st['f'] is not None and st['f'] <= st['go'], st)
            # место дома на заставке (шар неподвижен до её конца; после — самовращение)
            home = await pg.evaluate("(() => { const g = window._dbg.globe, h = window._dbg.store.data.home, q = g.project(h.lon, h.lat); return [q.x, q.y]; })()")
            await after(pg, errs, 'первый запуск')
            sh = await pg.evaluate("JSON.parse(localStorage.getItem('world-splash-home') || 'null')")
            ok = bool(sh) and sh.get('img', '').startswith('data:image/png;base64,') and abs(sh['x'] - home[0]) < 2 and abs(sh['y'] - home[1]) < 2
            chk('место и значок дома сохранены для следующего запуска (совпадают с домом на глобусе ±2 px)', ok, [sh and {k: v for k, v in sh.items() if k != 'img'}, home])
            await pg.close()
            # 1: следующий запуск — кадр без модулей (app.js не отдаём): небо, «Travel Lights» и дом на своём месте
            pg = await ctx.new_page()
            await pg.route('**/js/app.js', lambda r: r.abort())
            await pg.goto(BASE + '?intro=E'); await asyncio.sleep(0.6)
            r = await pg.evaluate("(() => { const e = document.querySelector('#splash .hm'), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { cls: document.documentElement.className, x: r.x + r.width / 2, y: r.y + r.height / 2, d: cs.display, bg: cs.backgroundImage.slice(0, 30) }; })()")
            chk('до загрузки модулей на заставке уже дом (js/boot.js) — на месте дома глобуса', 'sh-home' in r['cls'] and r['d'] == 'block' and 'data:image/png' in r['bg'] and abs(r['x'] - home[0]) < 1.5 and abs(r['y'] - home[1]) < 1.5, [r, home])
            await pg.close()
            # 4а: пропуск тапом
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE + '?intro=E'); await until(pg, "window._dbg && document.getElementById('splash')", 20000)
            await pg.mouse.click(196, 300)
            await after(pg, errs, 'пропуск тапом')
            await pg.close()
            # 4б': поля опоздали (основа — через 3,5 с): дуги и шапка идут по часам, шар проявляется от дома, когда поля пришли,
            # и покров снимается сам (без контурного шара в промежутке)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            async def slow(r):
                await asyncio.sleep(3.5); await r.continue_()
            await pg.route('**/img/fv4/base.webp', slow)
            await pg.goto(BASE + '?intro=E')
            await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000)
            st = await pg.evaluate("(() => ({ cover: !!window._dbg.globe.introCover, ready: window._fields.ready }))()")
            chk('поля опоздали: на старте проявления покров есть, поля ещё не готовы', st['cover'] and not st['ready'], st)
            chk('поля опоздали: после их прихода покров снят (шар проявился)', await until(pg, "window._fields.ready && !window._dbg.globe.introCover && window._dbg.globe.haloK == null", 20000))
            await after(pg, errs, 'поля опоздали')
            await pg.close()
            # 4б: поля не пришли — заставка не виснет
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.route('**/img/fv4/base.webp', lambda r: r.abort())
            await pg.goto(BASE + '?intro=E')
            await after(pg, errs, 'поля не пришли')
            await pg.close()
            await ctx.close()
            # 4в: «Уменьшение движения»
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, reduced_motion='reduce')
            await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
            await ctx.add_init_script(INIT)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE + '?intro=E')
            await after(pg, errs, 'уменьшение движения')
            await ctx.close()
            # «Коротко» (S)
            ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
            await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
            await ctx.add_init_script(INIT)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE + '?intro=S')
            await after(pg, errs, '«Коротко»')
            d = await pg.evaluate(f"(() => {{ const m = {MARK}; return m('w-end') - m('w-go'); }})()")
            chk(f'«Коротко»: от проявления до конца ≈ 1,2 с ({d:.0f} мс)', 1000 < d < 1900, d)
            await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_intro: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
