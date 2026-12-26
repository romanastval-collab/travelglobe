# v334 (Роман 19.12: «заставку … сделать также, как у Кодекса»): заставка Orbit (вариант Б «Плавный» демо Codex). v343: выбора нет;
# v354 (Роман 20.12: «удалить старую заставку и удалить блок заставки из оформления»): «От дома» удалена, Orbit — единственная.
# 1) По умолчанию — Orbit (#splash data-v=O): до «go» шар прозрачен; кончается за ≈ 3,5 с от «go» (3,38 с часов, 490 мс уже показанного
#    «Travel Lights»); после — #splash удалён, касание в центре шара — canvas#globe, прозрачности сняты (поля, шапка, шторка), покров/ореол/звёзды
#    глобуса — обычные, ошибок нет. Точки дома js/boot.js нет, старая запись world-splash-home стёрта.
# 2) Стоп-кадры (?at=): на 300 мс шара нет (поля прозрачны), на 1500 — шар проявляется и растёт, на 4000 — конечная раскладка (v339: дуги медленнее, конец 3980).
# 3) Расписание дуг (orbitPlan): антипод и тот же город — без NaN; без поездок — без дуг, «Travel Lights» гаснет по умолчанию.
# 4) Пропуск тапом, «Уменьшение движения» (простой показ, data-v=P), нет дома и маршрутов (trips_none) — заставка кончается без ошибок.
# 5) Выбора заставки нет — в «Оформлении» нет блока «Заставка»; сохранённый world-intro = 'home' тихо считается Orbit и стирается.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_orbit.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, sys
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
LAUNCH = {'args': ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']}
if os.environ.get('CHROME'): LAUNCH['executable_path'] = os.environ['CHROME']
VERSION = __import__('re').search(r"^const VERSION = '(\d+)'", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), __import__('re').M).group(1)
def fx(n): return json.load(open(os.path.join(ROOT, 'tests/fixtures', n), encoding='utf8'))['data']
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
def init(data, extra=()):
    kv = [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1'], *extra]
    return """(() => { try { if (!localStorage.getItem('moy-globus-data-v1')) localStorage.setItem('moy-globus-data-v1', %s);
  for (const [k, v] of %s) if (localStorage.getItem(k) == null) localStorage.setItem(k, v); } catch (e) { } })();""" % (json.dumps(json.dumps(data, ensure_ascii=False)), json.dumps(kv))
GONE = "performance.getEntriesByName('w-end').length > 0 && !document.getElementById('splash')"
MARK = "(n) => { const e = performance.getEntriesByName(n)[0]; return e ? e.startTime : null; }"

async def until(pg, expr, timeout=15000, step=50):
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
    chk(f'{tag}: касание в центре шара — canvas#globe', hit == 'CANVAS#globe', hit)
    chk(f'{tag}: pageerror — 0', not errs, errs)

async def page(ctx, url, route=None):
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    if route: await pg.route(*route)
    await pg.goto(BASE + url); return pg, errs

async def main():
    async with async_playwright() as p:
        b = await launch(p, **LAUNCH)
        try:
            async def mk(data, extra=(), **kw):
                c = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, **kw)
                await c.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); await c.add_init_script(init(data, extra)); return c
            # 1: по умолчанию — Orbit; сохранённая точка дома «От дома» на заставку Orbit не попадает
            sh = json.dumps({'v': 1, 'w': 393, 'h': 852, 'x': 196, 'y': 400, 'c': '#9B6BFF', 'img': 'data:image/png;base64,AAAA'})
            ctx = await mk(fx('trips_main.json'), [['world-splash-home', sh]])
            pg, errs = await page(ctx, '')
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            r = await pg.evaluate("({ v: document.getElementById('splash').dataset.v, sh: document.documentElement.classList.contains('sh-home'), pref: localStorage.getItem('world-intro') })")
            r['old'] = await pg.evaluate("localStorage.getItem('world-splash-home')")
            chk('по умолчанию — Orbit (data-v=O), точки дома js/boot.js нет, world-splash-home стёрт', r['v'] == 'O' and not r['sh'] and r['pref'] is None and r['old'] is None, r)
            await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000)
            await after(pg, errs, 'Orbit')
            d = await pg.evaluate(f"(() => {{ const m = {MARK}; return m('w-end') - m('w-go'); }})()")
            chk(f'Orbit: от «go» до конца ≈ 3,5 с ({d:.0f} мс)', 2500 < d < 4200, d)
            st = await pg.evaluate("""(() => { const g = window._dbg.globe, s = (q) => { const e = document.querySelector(q); return e ? e.style.opacity : ''; };
              return { f: s('#fields'), top: s('#topbar'), sheet: s('#sheet'), tiles: s('#tiles'), cover: !!g.introCover, halo: g.haloK, star: g.starK, pi: !!g.pinIntro,
                tilesA: +getComputedStyle(document.getElementById('tiles')).opacity, intro: document.body.classList.contains('intro') }; })()""")
            chk('Orbit: после заставки прозрачности сняты, покров/ореол/звёзды и пины — обычные, нижнее меню видно',
                st['f'] == '' and st['top'] == '' and st['sheet'] == '' and st['tiles'] == '' and not st['cover'] and st['halo'] is None and st['star'] is None and not st['pi'] and not st['intro'] and st['tilesA'] > 0.99, st)
            sw = await pg.evaluate("fetch('sw.js').then(r => r.text()).then(t => (t.match(/world-v(\\d+)/) || [])[1])")
            chk(f'версия: js/app.js {VERSION} = sw.js {sw}', sw == VERSION, [VERSION, sw])
            # 3: расписание — антипод и тот же город без NaN; пустой список
            pl = await pg.evaluate("""(() => { const P = window._dbg.orbitPlan, a = P({ lon: 0, lat: 0 }), o = a.items[0];
              const fin = (pl) => pl.items.every(i => !i.pts || [...i.pts].every(Number.isFinite)) && Number.isFinite(pl.half) && Number.isFinite(pl.clock(3000));
              const anti = P({ lon: o.lon > 0 ? o.lon - 180 : o.lon + 180, lat: -o.lat }), same = P({ lon: o.lon, lat: o.lat });
              return { n: a.items.length, arcs: a.arcs, a: fin(a), anti: fin(anti), same: fin(same), order: a.items.every((x, i) => !i || a.items[i - 1].br <= x.br) }; })()""")
            chk('orbitPlan: дуги по углу вылета; антипод и совпадающий город — без NaN', pl['n'] > 0 and pl['arcs'] and pl['a'] and pl['anti'] and pl['same'] and pl['order'], pl)
            await pg.close()
            # 2: стоп-кадры
            fr = {}
            for t in (300, 1500, 4000):
                pg, errs = await page(ctx, f'?intro=O&at={t}')
                await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000); await asyncio.sleep(0.6)
                fr[t] = await pg.evaluate("(() => { const g = window._dbg.globe; return { R: g.R, op: document.getElementById('fields').style.opacity, halo: g.haloK, wm: +getComputedStyle(document.querySelector('#splash .wm')).opacity }; })()")
                await pg.close()
            chk('кадр 300 мс: шара нет (поля прозрачны, R ≈ 1,5)', fr[300]['op'] == '0' and fr[300]['R'] < 3 and fr[300]['wm'] > 0.99, fr[300])
            chk('кадр 1500 мс: шар проявляется и растёт, «Travel Lights» на месте', fr[1500]['op'] == '' and 20 < fr[1500]['R'] < fr[4000]['R'] and fr[1500]['wm'] > 0.99, fr[1500])
            chk('кадр 4000 мс: конечный размер, ореол полный, «Travel Lights» погас', fr[4000]['halo'] == 1 and fr[4000]['wm'] < 0.01, fr[4000])
            # 4а: пропуск тапом
            pg, errs = await page(ctx, '')
            await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000)
            await pg.mouse.click(196, 300)
            await after(pg, errs, 'Orbit, пропуск тапом')
            await pg.close()
            # 5 (v343: «одна заставка, никакого выбора»; v354: «От дома» удалена): в «Оформлении» блока «Заставка» нет; старое world-intro = 'home' → Orbit
            pg, errs = await page(ctx, '?intro=O')
            await until(pg, GONE, 30000); await asyncio.sleep(0.3)
            await pg.evaluate("window._dbg.openLook('style', { instant: true })")
            await until(pg, "document.querySelector('[data-k^=\"accent:\"], .lk-acc')", 5000)
            n = await pg.evaluate("document.querySelectorAll('[data-k^=\"intro:\"], .lk-intro').length")
            chk('«Оформление»: нет блока «Заставка»', n == 0, n)
            # v353 (Роман 20.12): «Выбор глобуса» — первый блок «Оформления», два глобуса; «Слоёв» на главном экране нет
            sk = await pg.evaluate("(() => { const f = document.querySelector('.modal.look .lk-blk'); return { first: !!(f && f.classList.contains('lk-skin')), n: document.querySelectorAll('.lk-skin [data-k^=\"skin:\"]').length, map: !!document.getElementById('btn-map')?.hidden }; })()")
            chk('«Оформление»: сверху «Выбор глобуса» — Синий и Чёрный; кнопка «Слои» скрыта', sk == {'first': True, 'n': 2, 'map': True}, sk)
            await pg.evaluate("localStorage.setItem('world-intro', 'home')")
            chk('выбор: pageerror — 0', not errs, errs)
            await pg.close()
            pg, errs = await page(ctx, '')
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            v = await pg.evaluate("[document.getElementById('splash').dataset.v, localStorage.getItem('world-intro')]")
            chk("запуск при сохранённом world-intro = 'home' — Orbit, ключ стёрт", v[0] == 'O' and v[1] is None, v)
            await after(pg, errs, 'Orbit при старом выборе')
            await pg.close()
            await ctx.close()
            # 4б: «Уменьшение движения» при Orbit
            ctx = await mk(fx('trips_main.json'), reduced_motion='reduce')
            pg, errs = await page(ctx, '')
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            v = await pg.evaluate("document.getElementById('splash').dataset.v")
            chk('«Уменьшение движения»: не Orbit, а простой показ (data-v=P)', v == 'P', v)
            await after(pg, errs, 'уменьшение движения')
            await ctx.close()
            # 4в: нет дома и маршрутов — без дуг
            ctx = await mk(fx('trips_none.json'))
            pg, errs = await page(ctx, '')
            await until(pg, "performance.getEntriesByName('w-go').length > 0", 30000)
            a = await pg.evaluate("(() => { const P = window._dbg.orbitPlan({ lon: 12, lat: 42 }); return { arcs: P.arcs, half: P.half }; })()")
            chk('без дома: дуг нет, «Travel Lights» гаснет по умолчанию (2500)', not a['arcs'] and a['half'] == 2500, a)
            await after(pg, errs, 'Orbit без дома')
            await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_orbit: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
