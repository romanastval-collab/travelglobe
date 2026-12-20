# W-114 (бэклог, prio 1: «Дыры на карте: 9 территорий открывают чужую страну или ничего»; разбор v353 ролей 8 и 10 — настоящий тап
# по 251 столице): Французская Гвиана, Мартиника, Реюньон открывали Францию, Ватикан — Италию при любом приближении, Бонэйр —
# Нидерланды, Шпицберген — Норвегию, Сен-Мартен и Синт-Мартен были перепутаны, Тувалу, Монако, Макао, Бахрейн — не открывали ничего
# (тап искал страну по грубым контурам borders-hi, а не по нарисованной карте; см. Globe.hitTest в js/globe.js).
# На 390×844, пустые данные: шар повёрнут к столице, k как у человека, который смотрит на эту территорию (k 6 — страна крупно; для
# Сен-Мартена/Синт-Мартена и Ватикана — k 40 / 60, где их видно), кадр отрисован, клетки 1:10m кадра догружены; настоящий тап
# (touchscreen) по экранной точке столицы — открывается своя территория, её название видно на странице. Ещё:
#  - Ватикан на мелком масштабе (k 6) — Италия (порог анклава k 40, DESIGN.md «W-114»);
#  - Гвиана, Реюньон, Шпицберген и на общем виде (k 1,5);
#  - Франция, Италия, Норвегия по своему центру (Париж, Рим — Колизей, Осло) — сами себя;
#  - тап в открытый океан (середина Атлантики) — ничего.
# На c493859 (v363) красный: Гвиана/Мартиника/Реюньон → Франция, Бонэйр → Нидерланды, Шпицберген → Норвегия, Ватикан → Италия,
# Тувалу/Монако/Макао/Бахрейн → ничего.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_geo_tap.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); URL = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
CAT = {r[0]: r[2] for r in json.load(open(os.path.join(ROOT, 'data/catalog.json'), encoding='utf8'))['catalog']}
CAPS = json.load(open(os.path.join(ROOT, 'data/capitals.json'), encoding='utf8'))
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', JSON.stringify({ countries: [] })); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""
FRAME = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
CALM = "!window._dbg.anim && !window._dbg.ui.selected && !document.querySelector('#modals .modal')"

async def until(pg, expr, timeout=15000, step=50):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def soon(pg, expr, timeout):
    try: return await until(pg, expr, timeout)
    except TimeoutError: return False

def cap(iso): return CAPS[iso][1], CAPS[iso][0]   # [широта, долгота] → lon, lat

# (что, iso ожидаемой, lon, lat, k)
CASES = [
    ('Кайенна', 'GF', *cap('GF'), 6), ('Кайенна', 'GF', *cap('GF'), 1.5),
    ('Фор-де-Франс', 'MQ', *cap('MQ'), 6),
    ('Сен-Дени', 'RE', *cap('RE'), 6), ('Сен-Дени', 'RE', *cap('RE'), 1.5),
    ('Кралендейк', 'BQ', *cap('BQ'), 6),
    ('Лонгйир', 'SJ', *cap('SJ'), 6), ('Лонгйир', 'SJ', *cap('SJ'), 1.5),
    ('Мариго', 'MF', *cap('MF'), 40), ('Филипсбург', 'SX', *cap('SX'), 40),
    ('Ватикан (крупно)', 'VA', *cap('VA'), 60), ('Ватикан на мелком масштабе', 'IT', *cap('VA'), 6),
    ('Фунафути', 'TV', *cap('TV'), 6), ('Монако', 'MC', *cap('MC'), 6), ('Макао', 'MO', *cap('MO'), 6), ('Манама', 'BH', *cap('BH'), 6),
    ('Париж', 'FR', *cap('FR'), 2), ('Рим (Колизей)', 'IT', 12.492, 41.890, 6), ('Осло', 'NO', *cap('NO'), 3),
    ('середина Атлантики', None, -35.0, 30.0, 2),
]

async def tap_point(pg, lon, lat, k, expect):
    await pg.evaluate("window._dbg.select(null)")
    await until(pg, CALM, 8000)
    await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }})()")
    await pg.evaluate(FRAME)
    # клетки 1:10m кадра догружены — как через миг увидит человек
    await until(pg, "(() => { const g = window._dbg.globe, d = g.detail; return !d || g.k < 3.5 || !!d.frameCells(g); })()", 15000)
    await pg.evaluate(FRAME); await pg.evaluate(FRAME)
    x, y, vis = await pg.evaluate(f"(() => {{ const q = window._dbg.globe.project({lon}, {lat}); return [q.x, q.y, q.visible]; }})()")
    if not vis: return 'не видно', ''
    await pg.touchscreen.tap(x, y)
    await soon(pg, "window._dbg.ui.selected", 4000 if expect else 1500)
    iso = await pg.evaluate("(id => { const c = id && window._dbg.store.byId.get(id); return c ? c.iso2 : null; })(window._dbg.ui.selected)")
    title = ''
    if iso:
        await soon(pg, f"(document.querySelector('#sheet')?.innerText || '').includes({json.dumps(CAT.get(iso, ''))})", 4000)
        title = NB(await pg.evaluate("document.querySelector('#sheet')?.innerText || ''"))
    return iso, title

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(URL), lambda r: r.abort())
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL + '?intro=S')
        await until(pg, "window._dbg && document.querySelectorAll('#tiles .tile').length >= 4", 30000)
        await until(pg, "!document.body.classList.contains('intro')", 20000)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        ver = NB(await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent"))
        chk(f'версия на экране — {VERSION} (js/app.js)', ver == f'Travel Lights, версия {VERSION}', ver)
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
        await until(pg, "window._dbg.globe.hi && window._dbg.globe.hi.size > 200 && window._dbg.globe.detail && window._dbg.globe.detail.extra && window._dbg.globe.detail.tiny", 30000)
        for name, want, lon, lat, k in CASES:
            iso, title = await tap_point(pg, lon, lat, k, want is not None)
            if want is None:
                chk(f'тап «{name}» (k {k}) — ничего не открылось', iso is None, f'открылась {iso} «{CAT.get(iso, "?")}»')
                continue
            nm = CAT[want]
            chk(f'тап «{name}» (k {k}) — {nm}, название на странице', iso == want and nm in title,
                f'открылась {iso} «{CAT.get(iso, "ничего")}»; на странице: {title[:80]}')
        chk('ошибок страницы нет', not errs, errs)
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_geo_tap: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)

asyncio.run(main())
