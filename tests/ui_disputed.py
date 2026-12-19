# v327 (Роман: «Спорные земли — одно правило везде»; В10 А — «как у ООН»; свод 5.1 п. 14). На 390×844 проверяет, что спорная земля
# везде принадлежит стране по правилу ООН:
#  1) глобус: шар повёрнут к точке (Симферополь, Севастополь, Керчь, Донецк, Сухуми, Цхинвал, Тирасполь, Кирения, Фамагуста, Харгейса,
#     Кацрин на Голанах, Сеута, Гибралтар, Степанакерт, Приштина, Тайбэй, Рамалла), настоящий тап по точке — открывается страна по ООН
#     (Украина, Грузия, Молдова, Кипр, Сомали, Сирия, Испания, Гибралтар, Азербайджан; Косово, Тайвань, Палестина — свои страны каталога),
#     её название видно на странице;
#  2) поиск: город из Википедии (страна города — по контуру, geo.locate) — в окне «Новая поездка» страна по ООН, хотя в статье код
#     фактической власти или его нет; город из живого ответа Photon (tests/fixtures/photon.json, «нью-йорк» → посёлок Нью-Йорк
#     в Донецкой области, код OSM UA) — страна «Украина»;
#  3) счёт: город «Симферополь» из поиска сохраняется в Украину; России в данных нет; «% мира» — 1 страна из 250 (не задваивается).
# На v326 пункты 1–2 падают: по data/borders-lo/hi Крым был у России, Голаны у Израиля, Северный Кипр и Сомалиленд — дыры без страны,
# Сеута — у Марокко. Западная Сахара (Лаюн) не проверяется — правило ООН её не решает однозначно, вопрос у Романа.
# Сеть — синтетические ответы tests/fixtures/disputed.json (Википедия) и живые tests/fixtures/photon.json; данные — пустые.
# Ждёт готовности экрана (контуры, окна, анимации), без фиксированных пауз для проверок.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_disputed.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); URL = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
FX = json.load(open(os.path.join(ROOT, 'tests/fixtures/disputed.json'), encoding='utf8'))
PHOTON = json.load(open(os.path.join(ROOT, 'tests/fixtures/photon.json'), encoding='utf8'))
CAT = {r[0]: r[2] for r in json.load(open(os.path.join(ROOT, 'data/catalog.json'), encoding='utf8'))['catalog']}
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', JSON.stringify({ countries: [] })); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""

async def until(pg, expr, timeout=15000, step=100):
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

async def net(route):
    u = urlparse(route.request.url); q = parse_qs(u.query)
    one = lambda k: (q.get(k) or [''])[0]
    if u.hostname == 'photon.komoot.io': body = PHOTON.get(one('q')) or {'type': 'FeatureCollection', 'features': []}
    elif u.hostname == 'nominatim.openstreetmap.org': body = []
    elif u.hostname == 'ru.wikipedia.org': body = FX['wikipedia'].get(one('gsrsearch')) or {'batchcomplete': True}
    else: return await route.abort()
    await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body, ensure_ascii=False))

FRAME = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
CALM = "!window._dbg.anim && !document.querySelector('#modals .modal')"

async def tap_point(pg, name, lon, lat):
    # страна закрыта, шар стоит; камера — на точку (k 6: страна крупно), кадр отрисован; настоящий тап по экранной точке
    await pg.evaluate("window._dbg.select(null)")
    await until(pg, CALM, 8000)
    await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = {lon}; g.lat0 = {lat}; g.k = 6; g.dirty = true; }})()")
    await pg.evaluate(FRAME)
    x, y, vis = await pg.evaluate(f"(() => {{ const q = window._dbg.globe.project({lon}, {lat}); return [q.x, q.y, q.visible]; }})()")
    if not vis: return None, ''
    await pg.touchscreen.tap(x, y)
    await soon(pg, "window._dbg.ui.selected", 4000)
    sel = await pg.evaluate("window._dbg.ui.selected")
    iso = await pg.evaluate("(id => { const c = id && window._dbg.store.byId.get(id); return c ? c.iso2 : null; })(window._dbg.ui.selected)")
    title = ''
    if sel:
        nm = CAT.get(iso, '')
        await soon(pg, f"(document.querySelector('#sheet')?.innerText || '').includes({json.dumps(nm)})", 4000)
        title = NB(await pg.evaluate("document.querySelector('#sheet')?.innerText || ''"))
    return iso, title

async def search_pick(pg, q, pick):
    # окно «+» → набор → строка с нужным названием → окно «Новая поездка» / «Новое место»; возвращает текст окна
    await pg.evaluate("window._dbg.select(null)")
    await until(pg, "!document.querySelector('#modals .modal')", 8000)
    await pg.evaluate("window._dbg.openAdd({})")
    await until(pg, "document.querySelector('.add input[type=search]')", 10000)
    await pg.fill('.add input[type=search]', q)
    sel = f"[...document.querySelectorAll('#add-results .row')].find(r => r.innerText.includes({json.dumps(pick)}))"
    await until(pg, f"!document.querySelector('#add-results .skel') && {sel}", 15000)
    row = NB(await pg.evaluate(f"{sel}.innerText"))
    await pg.evaluate(f"{sel}.click()")
    await until(pg, "document.querySelector('#modals .modal.show:not(.add) h2')", 10000)
    await pg.evaluate(FRAME)
    return row, NB(await pg.evaluate("document.querySelector('#modals .modal.show:not(.add)').innerText"))

# ——— 4) заливка на шаре (поля img/fv3: номер страны в R): тот же кадр с пустыми данными и с посещёнными Украиной и Косово;
# «залито» = цвет точки сдвинулся от пустого кадра. Крым залит как центр Украины, Косово залито, Сербия (не посещена) — нет.
# На v326 (img/fv2) падает: Крым — вода без страны, Косово — часть Сербии (заливки нет).
def country(iso, num):
    nm = CAT[iso]; return {'id': num, 'iso2': iso, 'name': nm, 'continent': 'europe', 'region': 'Восточная Европа', 'un': True, 'status': 'visited', 'years': [], 'cities': [], 'places': []}
FILL_PTS = [('Крым (Джанкой — Симферополь)', 34.0, 45.3), ('центр Украины', 31.5, 49.2), ('Косово (Приштина)', 21.05, 42.6), ('Сербия (Крагуевац)', 20.9, 44.0)]
async def fill_frame(b, countries, lon, lat, k):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(URL), lambda r: r.abort())
    data = json.dumps({'countries': countries}, ensure_ascii=False)
    await ctx.add_init_script("(() => { localStorage.clear(); localStorage.setItem('moy-globus-data-v1', " + json.dumps(data) + ");"
                              " for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })();")
    pg = await ctx.new_page()
    await pg.goto(URL + '?intro=S')
    await until(pg, "window._dbg && document.querySelectorAll('#tiles .tile').length >= 4", 30000)
    await until(pg, "!document.body.classList.contains('intro')", 20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await until(pg, "window._fields && window._fields.ready", 60000)
    await pg.evaluate("window._dbg.select(null)")
    await until(pg, CALM, 8000)
    await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }})()")
    idle = "(() => { const F = window._fields; let l = F.jobs.length; for (const m of [F.blocks, F.blocks2]) for (const x of m.values()) if (x.loading || x.busy) l++; return l === 0; })()"
    for _ in range(3):   # блоки уровня поднимаются по мере показа — ждём, пока очередь опустеет, и ещё кадр проявления
        await pg.evaluate(FRAME); await until(pg, idle, 30000); await asyncio.sleep(0.5)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")   # подсказки первого запуска со своими странами
    await until(pg, "!window._dbg.anim", 8000); await pg.evaluate(FRAME)
    pts = [await pg.evaluate(f"(() => {{ const q = window._dbg.globe.project({lo}, {la}); return [q.x, q.y, q.visible]; }})()") for _, lo, la in FILL_PTS]
    from PIL import Image
    import io
    img = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
    await ctx.close()
    return img, pts
def med(img, x, y, r=5):
    px = [img.getpixel((int(2 * x) + dx, int(2 * y) + dy)) for dx in range(-r, r + 1) for dy in range(-r, r + 1)]
    return [sorted(c[i] for c in px)[len(px) // 2] for i in range(3)]
async def fill_checks(b):
    for lon, lat, k in ((28.0, 46.5, 2.2), (27.5, 45.0, 4.5)):
        e_img, pts = await fill_frame(b, [], lon, lat, k)
        v_img, pts2 = await fill_frame(b, [country('UA', '804'), country('XK', '383')], lon, lat, k)
        if OUT: e_img.save(os.path.join(OUT, f'fill-empty-k{k}.png')); v_img.save(os.path.join(OUT, f'fill-visited-k{k}.png'))
        d = {}
        for (name, _, _), (x, y, vis), p2 in zip(FILL_PTS, pts, pts2):
            if not vis or not p2[2]: d[name] = None; continue
            a, c = med(e_img, x, y), med(v_img, p2[0], p2[1])   # кадр со своими странами может стоять ниже (полоса шторки) — точка по своей проекции
            d[name] = (sum((a[i] - c[i]) ** 2 for i in range(3)) ** .5, a, c)
        ok = all(d.values())
        cr, ua, xk, rs = (d[n][0] if d[n] else -1 for n, _, _ in FILL_PTS)
        info = {n: (round(v[0], 1), v[1], v[2]) if v else None for n, v in d.items()}
        dist = lambda p, q: sum((p[i] - q[i]) ** 2 for i in range(3)) ** .5 if p and q else 999
        cu = dist(d[FILL_PTS[0][0]] and d[FILL_PTS[0][0]][2], d[FILL_PTS[1][0]] and d[FILL_PTS[1][0]][2])
        chk(f'заливка (k {k}): Крым залит (сдвиг цвета {cr:.0f} > 60) тем же цветом, что центр Украины (разница {cu:.0f} < 35)', ok and cr > 60 and cu < 35, info)
        su = dist(d[FILL_PTS[3][0]] and d[FILL_PTS[3][0]][2], d[FILL_PTS[1][0]] and d[FILL_PTS[1][0]][2])
        chk(f'заливка (k {k}): Косово залито (сдвиг {xk:.0f} > 60), Сербия не посещена — не залита (сдвиг {rs:.0f} < 25, от цвета своих {su:.0f} > 80)', ok and xk > 60 and 0 <= rs < 25 and su > 80, info)
OUT = os.environ.get('OUT')

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await p.chromium.launch(executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(URL), net)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL + '?intro=S')
        await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
        await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        ver = NB(await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent"))
        chk(f'версия на экране — {VERSION} (js/app.js)', ver == f'World, версия {VERSION}', ver)
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
        await until(pg, "window._dbg.globe.hi && window._dbg.globe.hi.size > 200", 30000)   # подробные контуры (borders-hi) загружены

        # ——— 1) глобус: тап по точке
        for name, lon, lat, want in FX['points']:
            iso, title = await tap_point(pg, name, lon, lat)
            nm = CAT[want]
            chk(f'глобус: тап по «{name}» — {nm} ({want}), название на странице', iso == want and nm in title,
                f'открылась {iso} «{CAT.get(iso, "ничего")}»; на странице: {title[:80]}')

        # ——— 2) поиск: город из Википедии — страна по контуру «как у ООН»
        for q, want in FX['search']:
            name = FX['wikipedia'][q]['query']['pages'][0]['title']
            row, modal = await search_pick(pg, q, name)
            nm = CAT[want]
            chk(f'поиск «{q}»: строка «{name} · … {nm}», в окне поездки страна — {nm}', nm in row and re.search(rf'(^|\n| ){re.escape(nm)}(\n| |$)', modal) is not None and modal.count(name) >= 1,
                f'строка: {row[:80]}; окно: {modal[:160]}')
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        # город из живого ответа Photon (код страны из OSM): посёлок Нью-Йорк в Донецкой области — Украина
        row, modal = await search_pick(pg, 'нью-йорк', 'Донецька')
        chk('поиск (живой Photon): «Нью-Йорк», Донецкая область — в окне поездки страна «Украина»', 'Украина' in modal and 'Россия' not in modal, f'строка: {row[:80]}; окно: {modal[:160]}')
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")

        # ——— 3) счёт: «Симферополь» из поиска сохраняется в Украину, страна одна
        row, modal = await search_pick(pg, 'симферополь', 'Симферополь')
        await pg.evaluate("document.querySelector('#modals .modal.trip .when-field').click()")
        await until(pg, "document.querySelector('#modals .modal.dpick.show .dp2-sugg')", 8000)
        await pg.evaluate("document.querySelector('#modals .modal.dpick.show .dp2-sugg').click()")
        await until(pg, "!document.querySelector('#modals .modal.dpick.show') && document.querySelector('#modals .modal.trip.show .mh .x.r:not([disabled])')", 8000)
        await pg.evaluate("document.querySelector('#modals .modal.trip.show .mh .x.r').click()")
        await until(pg, "window._dbg.store.data.countries.length > 0 && !document.querySelector('#modals .modal.trip.show')", 10000)
        data = await pg.evaluate("window._dbg.store.data.countries.map(c => [c.iso2, c.status, c.cities.map(x => x.name)])")
        chk('счёт: Симферополь сохранён в Украину, России в данных нет', data == [['UA', 'visited', ['Симферополь']]], data)
        w = await pg.evaluate("window._dbg.store.world()")
        chk(f'счёт: «% мира» — 1 страна из {len(CAT)} (не задваивается)', w['n'] == 1 and w['of'] == len(CAT), w)
        chk('без ошибок страницы', not errs, errs)
        await fill_checks(b)
        await b.close()
    print('ok disputed' if all(RES) else 'FAIL disputed')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
