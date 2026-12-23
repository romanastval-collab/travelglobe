# v327 (Роман: «Спорные земли — одно правило везде»; В10 А — «как у ООН»; свод 5.1 п. 14). На 390×844 проверяет, что спорная земля
# везде принадлежит стране по правилу ООН.
# v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»): изменено — Крым (Симферополь,
# Севастополь, Ялта, Керчь) — Россия; Северный Кипр (Кирения, Фамагуста) — своя территория каталога «Северный Кипр» (XC; Роман: на
# вопрос «Чем показывать Северный Кипр, если не Кипром?» — «Отдельная территория»): тап открывает её, заливается сама, не с Кипром;
# вся Западная Сахара (Лаюн, Дахла, Смара — и западнее «стены») — своя территория, не Марокко (Тан-Тан — Марокко; Лимасол — Кипр).
# Поиск OSM (синтетика Photon в tests/fixtures/disputed.json): Севастополь с кодом UA — Россия, Дахла с кодом MA — Западная Сахара,
# Фамагуста с кодом CY — Северный Кипр; Википедия: Кирения (код статьи CY) — Северный Кипр. Заливка: Крым — цветом России, Северный
# Кипр не заливается с Кипром и заливается сам (юг Кипра при этом — нет), запад Западной Сахары — с её востоком, Марокко — нет.
# Пункты v327 ниже — с этими поправками:
#  1) глобус: шар повёрнут к точке (Симферополь, Севастополь, Керчь, Донецк, Сухуми, Цхинвал, Тирасполь, Кирения, Фамагуста, Харгейса,
#     Кацрин на Голанах, Сеута, Гибралтар, Степанакерт, Приштина, Тайбэй, Рамалла), настоящий тап по точке — открывается страна по ООН
#     (Украина, Грузия, Молдова, Кипр, Сомали, Сирия, Испания, Гибралтар, Азербайджан; Косово, Тайвань, Палестина — свои страны каталога),
#     её название видно на странице;
#  2) поиск: город из Википедии (страна города — по контуру, geo.locate) — в окне «Новая поездка» страна по ООН, хотя в статье код
#     фактической власти или его нет; город из живого ответа Photon (tests/fixtures/photon.json, «нью-йорк» → посёлок Нью-Йорк
#     в Донецкой области, код OSM UA) — страна «Украина»;
#  3) счёт: город «Симферополь» из поиска сохраняется в Россию (v347; в v327 — в Украину), Украины в данных нет; «% мира» — 1 страна
#     из всего каталога (250; с v347 — 251, число — длина data/catalog.json), не задваивается; v347: на чистых данных «Фамагуста»
#     из поиска OSM (код CY) сохраняется в «Северный Кипр», Кипра в данных нет, «% мира» — 1 из 251.
# На v326 пункты 1–2 падают: по data/borders-lo/hi Крым был у России, Голаны у Израиля, Северный Кипр и Сомалиленд — дыры без страны,
# Сеута — у Марокко. Западная Сахара (Лаюн) в v327 не проверялась (вопрос у Романа), с v347 — проверяется.
# На v329 падают: Крым, Северный Кипр, запад Западной Сахары (тап, поиск, счёт, заливка). На v347 без записи каталога XC (Северный
# Кипр — земля без страны, DISPUTED_AS.NCY = null) падают: тап по Кирении и Фамагусте, поиск, счёт Фамагусты, заливка Северного Кипра.
# v347, вторая сдача (приёмка: юг Никосии был Северным Кипром): часть 5 — Никосия по «зелёной линии» во всех слоях контуров, столицы
# CY и XC (data/capitals.json) строго в своём контуре, тап вблизи (k 150), подпись «Северный Кипр» на шаре.
# Сеть — синтетические ответы tests/fixtures/disputed.json (Википедия) и живые tests/fixtures/photon.json; данные — пустые.
# Ждёт готовности экрана (контуры, окна, анимации), без фиксированных пауз для проверок.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_disputed.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys, time
sys.dont_write_bytecode = True
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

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
    if u.hostname == 'photon.komoot.io': body = FX['photon'].get(one('q')) or PHOTON.get(one('q')) or {'type': 'FeatureCollection', 'features': []}
    elif u.hostname == 'nominatim.openstreetmap.org': body = []
    elif u.hostname == 'ru.wikipedia.org': body = FX['wikipedia'].get(one('gsrsearch')) or {'batchcomplete': True}
    else: return await route.abort()
    await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body, ensure_ascii=False))

FRAME = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
CALM = "!window._dbg.anim && !document.querySelector('#modals .modal')"

async def tap_point(pg, name, lon, lat, expect=True, k=6):
    # страна закрыта, шар стоит; камера — на точку (k 6: страна крупно), кадр отрисован; настоящий тап по экранной точке
    await pg.evaluate("window._dbg.select(null)")
    await until(pg, CALM + " && _dbg.globe.curv === 1 && (_dbg.globe.dim || 0) === 0 && (_dbg.globe.arcA == null || _dbg.globe.arcA === 1) && !_dbg.sheet.animating", 8000)
    await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }})()")
    await pg.evaluate(FRAME)
    x, y, vis = await pg.evaluate(f"(() => {{ const q = window._dbg.globe.project({lon}, {lat}); return [q.x, q.y, q.visible]; }})()")
    if not vis: return None, ''
    await pg.touchscreen.tap(x, y)
    await soon(pg, "window._dbg.ui.selected", 4000 if expect else 2000)   # v347: земля без страны — ждём меньше, но с запасом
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

# ——— 4) заливка на шаре (поля img/fv4: номер страны в R): тот же кадр с пустыми данными и с посещёнными странами;
# «залито» = цвет точки сдвинулся от пустого кадра. v347: посещены Россия и Косово — Крым залит цветом России (Краснодарский край),
# центр Украины не залит, Косово залито, Сербия — нет; посещён Кипр — юг залит, Северный Кипр и Карпас — нет; посещён Северный Кипр
# (XC) — Месаория и Карпас залиты, юг Кипра — нет; посещена Западная Сахара — запад (Лаюн, к Дахле) залит тем же цветом, что восток
# за «стеной», Марокко — нет.
# На v329 (img/fv3) падает: Крым — у Украины, Северный Кипр — у Кипра, запад Западной Сахары — у Марокко.
def country(iso, num):
    nm = CAT[iso]; return {'id': num, 'iso2': iso, 'name': nm, 'continent': 'europe', 'region': 'Восточная Европа', 'un': True, 'status': 'visited', 'years': [], 'cities': [], 'places': []}
FILL_EU = [('Крым (Джанкой — Симферополь)', 34.0, 45.3), ('Россия (Краснодарский край)', 39.0, 45.0), ('центр Украины', 31.5, 49.2), ('Косово (Приштина)', 21.05, 42.6), ('Сербия (Крагуевац)', 20.9, 44.0)]
FILL_CY = [('юг Кипра (Троодос — Лимасол)', 32.95, 34.85), ('Северный Кипр (Месаория)', 33.6, 35.22), ('Северный Кипр (Карпас)', 34.2, 35.45)]
FILL_EH = [('запад Западной Сахары (к Дахле)', -14.0, 24.5), ('у Лаюна', -12.8, 27.0), ('восток за «стеной»', -9.6, 26.4), ('Марокко (Антиатлас)', -7.5, 31.0)]
# Это ожидание входных данных для снимка, а не проверка скорости устройства.
# Не пропускаем ни одну проверку цвета; при остановившейся очереди — явная ошибка с диагностикой.
async def fields_idle(pg, max_wait=240, stall=45):
    start = progress = time.monotonic()
    previous = None
    state = None
    while time.monotonic() - start < max_wait:
        state = await pg.evaluate("""() => {
          const F = window._fields, G = window._dbg.globe;
          const pending = m => [...m].filter(([k,b]) => b.loading || b.busy).map(([k,b]) => [k,!!b.loading,!!b.busy]);
          return { jobs: F.jobs.map(j => [j.type,j.i,j.parts.length]), l1: pending(F.blocks),
            l2: pending(F.blocks2), pump: F.pumpN || 0, wk: F.wkQ ? F.wkQ.size : 0,
            err: F.lastErr || null, dirty: G.dirty, k: G.k };
        }""")
        if not (state['jobs'] or state['l1'] or state['l2']):
            if time.monotonic() - start > 30: print(f"  очередь полей завершена за {time.monotonic()-start:.1f} с", flush=True)
            return
        key = (state['jobs'], state['l1'], state['l2'], state['pump'], state['wk'])
        if key != previous:
            progress = time.monotonic()
            previous = key
        if time.monotonic() - progress > stall:
            raise TimeoutError(f"очередь полей без прогресса {stall} с: {state}")
        await asyncio.sleep(0.25)
    raise TimeoutError(f"очередь полей не завершилась за {max_wait} с: {state}")

async def fill_frame(b, countries, lon, lat, k, FILL_PTS):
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
    # v347: со своей Россией приложение после запуска ведёт камеру к своим странам — камера ставится заново, пока не встанет на место
    at = f"(() => {{ const g = window._dbg.globe; return Math.abs(g.lon0 - ({lon})) < 1e-6 && Math.abs(g.lat0 - ({lat})) < 1e-6 && Math.abs(g.k - {k}) < 1e-6; }})()"
    calm_n = 0   # перелёт к своим странам после запуска закончился: камера не движется 1,5 с подряд
    for _ in range(100):
        a = await pg.evaluate("(() => { const g = window._dbg.globe; return [g.lon0, g.lat0, g.k, !!window._dbg.anim]; })()")
        await asyncio.sleep(0.15)
        b2 = await pg.evaluate("(() => { const g = window._dbg.globe; return [g.lon0, g.lat0, g.k, !!window._dbg.anim]; })()")
        calm_n = calm_n + 1 if a == b2 and not b2[3] else 0
        if calm_n >= 10: break
    for _ in range(4):
        await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }})()")
        for _ in range(3):   # блоки уровня поднимаются по мере показа — ждём, пока очередь опустеет, и ещё кадр проявления
            await pg.evaluate(FRAME); await fields_idle(pg); await asyncio.sleep(0.5)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")   # подсказки первого запуска со своими странами
        await until(pg, "!window._dbg.anim", 8000); await pg.evaluate(FRAME)
        if await pg.evaluate(at): break
    else: print('  камера не встала:', await pg.evaluate("(() => { const g = window._dbg.globe; return [g.lon0, g.lat0, g.k]; })()"), 'нужно', [lon, lat, k], flush=True)
    pts = [await pg.evaluate(f"(() => {{ const q = window._dbg.globe.project({lo}, {la}); return [q.x, q.y, q.visible]; }})()") for _, lo, la in FILL_PTS]
    from PIL import Image
    import io
    img = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
    await ctx.close()
    return img, pts
def med(img, x, y, r=5):
    px = [img.getpixel((int(2 * x) + dx, int(2 * y) + dy)) for dx in range(-r, r + 1) for dy in range(-r, r + 1)]
    return [sorted(c[i] for c in px)[len(px) // 2] for i in range(3)]
async def fill_pair(b, countries, lon, lat, k, FILL_PTS, tag):
    # пустой кадр и кадр со своими странами → {точка: (сдвиг цвета, цвет пустого, цвет своего)}, ok — все точки видны
    e_img, pts = await fill_frame(b, [], lon, lat, k, FILL_PTS)
    v_img, pts2 = await fill_frame(b, countries, lon, lat, k, FILL_PTS)
    if OUT: e_img.save(os.path.join(OUT, f'fill-{tag}-empty-k{k}.png')); v_img.save(os.path.join(OUT, f'fill-{tag}-visited-k{k}.png'))
    d = {}
    for (name, _, _), (x, y, vis), p2 in zip(FILL_PTS, pts, pts2):
        inb = lambda q: q[2] and 6 <= q[0] <= 384 and 6 <= q[1] <= 838   # на шаре и на экране (рамка медианы — 5 px)
        if not inb((x, y, vis)) or not inb(p2): d[name] = None; continue
        a, c = med(e_img, x, y), med(v_img, p2[0], p2[1])   # кадр со своими странами может стоять ниже (полоса шторки) — точка по своей проекции
        d[name] = (sum((a[i] - c[i]) ** 2 for i in range(3)) ** .5, a, c)
    info = {n: (round(v[0], 1), v[1], v[2]) if v else None for n, v in d.items()}
    sh = [d[n][0] if d[n] else -1 for n, _, _ in FILL_PTS]
    col = lambda i: d[FILL_PTS[i][0]] and d[FILL_PTS[i][0]][2]
    return all(d.values()), sh, col, info
dist = lambda p, q: sum((p[i] - q[i]) ** 2 for i in range(3)) ** .5 if p and q else 999
async def fill_checks(b):
    for lon, lat, k in ((28.0, 46.5, 2.2), (27.5, 45.0, 4.5)):
        ok, (cr, ru, ua, xk, rs), col, info = await fill_pair(b, [country('RU', '643'), country('XK', '383')], lon, lat, k, FILL_EU, 'eu')
        cu = dist(col(0), col(1))
        chk(f'заливка (k {k}): Крым залит (сдвиг цвета {cr:.0f} > 60) тем же цветом, что Россия (разница {cu:.0f} < 35), центр Украины не залит (сдвиг {ua:.0f} < 25)',
            ok and cr > 60 and ru > 60 and cu < 35 and 0 <= ua < 25, info)
        su = dist(col(4), col(1))
        chk(f'заливка (k {k}): Косово залито (сдвиг {xk:.0f} > 60), Сербия не посещена — не залита (сдвиг {rs:.0f} < 25, от цвета своих {su:.0f} > 80)', ok and xk > 60 and 0 <= rs < 25 and su > 80, info)
    # v347: Северный Кипр не заливается вместе с Кипром (своя территория)
    ok, (south, mes, karp), col, info = await fill_pair(b, [country('CY', '196')], 33.4, 35.1, 16, FILL_CY, 'cy')
    chk(f'заливка (k 16): юг Кипра залит (сдвиг {south:.0f} > 60), Северный Кипр — нет (Месаория {mes:.0f}, Карпас {karp:.0f} < 25)',
        ok and south > 60 and 0 <= mes < 25 and 0 <= karp < 25, info)
    # v347 (было v330 в ветке; Роман: «Отдельная территория»): посещён Северный Кипр (XC) — заливается он сам, юг Кипра — нет
    ok, (south, mes, karp), col, info = await fill_pair(b, [country('XC', '901')], 33.4, 35.1, 16, FILL_CY, 'xc')
    chk(f'заливка (k 16): Северный Кипр залит (Месаория {mes:.0f}, Карпас {karp:.0f} > 60), юг Кипра — нет ({south:.0f} < 25)',
        ok and mes > 60 and karp > 60 and 0 <= south < 25, info)
    # v347: вся Западная Сахара — одна территория: запад (Лаюн, к Дахле) заливается так же, как восток за «стеной»; Марокко — нет
    ok, (west, ayun, east, ma), col, info = await fill_pair(b, [country('EH', '732')], -12.0, 25.5, 2.2, FILL_EH, 'eh')
    we = dist(col(0), col(2))
    chk(f'заливка (k 2,2): запад Западной Сахары залит (сдвиг {west:.0f}, у Лаюна {ayun:.0f} > 60) тем же цветом, что восток (разница {we:.0f} < 35), Марокко — нет ({ma:.0f} < 25)',
        ok and west > 60 and ayun > 60 and east > 60 and we < 35 and 0 <= ma < 25, info)
OUT = os.environ.get('OUT')

# ——— 5) v347 (приёмка: юг Никосии попадал в Северный Кипр): граница Северного Кипра в Никосии — по «зелёной линии»
# (tools/geo/disputed_v330.py). Точки старого города и столицы CY / XC из data/capitals.json — строго внутри своего контура (без
# допуска 15 км, как в tests/capitals_check.py) во всех слоях: borders-lo, borders-hi (тап по шару), data/geo уровни 1 и 2 (границы
# вблизи, «своя ли точка» у пинов); на шаре — globe.countryAt и настоящий тап вблизи (k 150). На первой сдаче v330 падают
# «пл. Элефтерия», «ул. Ледра», подсказка «Никосия» и столица Кипра (там южная граница NCY шла по 35,165°).
NICOSIA = [('Никосия, пл. Элефтерия', 33.3612, 35.1700, 'CY'), ('Никосия, ул. Ледра', 33.3608, 35.1735, 'CY'),
           ('северная Никосия, Киренийские ворота', 33.3618, 35.1823, 'XC')]
CAPS = json.load(open(os.path.join(ROOT, 'data/capitals.json'), encoding='utf8'))
POP = json.load(open(os.path.join(ROOT, 'data/popular-cities.json'), encoding='utf8'))
NUM = {r[0]: r[1] for r in json.load(open(os.path.join(ROOT, 'data/catalog.json'), encoding='utf8'))['catalog']}
ISO = {v: k for k, v in NUM.items()}
def nic_points():
    pts = list(NICOSIA)
    for iso in ('CY', 'XC'): pts.append((f'столица {CAT[iso]} (data/capitals.json)', CAPS[iso][1], CAPS[iso][0], iso))
    nm, la, lo = POP['CY'][0]; pts.append((f'подсказка «{nm}» у Кипра (data/popular-cities.json)', lo, la, 'CY'))
    return pts
def in_ring(x, y, f):
    ins, n = False, len(f) // 2
    for i in range(n):
        j = i - 1; xi, yi, xj, yj = f[2 * i], f[2 * i + 1], f[2 * j], f[2 * j + 1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: ins = not ins
    return ins
def ring_area(f):
    return abs(sum(f[2 * i - 2] * f[2 * i + 1] - f[2 * i] * f[2 * i - 1] for i in range(len(f) // 2))) / 2
def layer_ids():
    # слой → [(id, кольцо)]; NCY — к стране из DISPUTED_AS (js/fields.js), как prepareRings / geo10 в приложении
    m = re.search(r"export const DISPUTED_AS = \{([^}]*)\}", open(os.path.join(ROOT, 'js/fields.js'), encoding='utf8').read())
    alias = {k: v.strip("'") for k, v in re.findall(r"(\w+): (null|'\d+')", m.group(1)) if v != 'null'}
    L = {}
    for fn in ('borders-lo', 'borders-hi'):
        b = json.load(open(os.path.join(ROOT, f'data/{fn}.json'), encoding='utf8'))
        L[fn] = [(alias.get(k, k), f) for k, rs in b.items() for f in rs if 32 < min(f[0::2]) < 35 or 32 < max(f[0::2]) < 35]
    idx = json.load(open(os.path.join(ROOT, 'data/geo/index.json'), encoding='utf8'))
    for lod in ('1', '2'):
        q = idx['lod'][lod]['q']; L[f'data/geo {lod}'] = []
        for fn in sorted(os.listdir(os.path.join(ROOT, 'data/geo'))):
            if not fn.startswith(f'c{lod}_'): continue
            for cid, a in json.load(open(os.path.join(ROOT, 'data/geo', fn), encoding='utf8')).get('c', []):
                x = y = 0; f = []
                for i in range(0, len(a), 2): x += a[i]; y += a[i + 1]; f += [x / q, y / q]
                if f and 32 < min(f[0::2]) < 35: L[f'data/geo {lod}'].append((alias.get(cid, cid), f))
    return L
def file_checks():
    L = layer_ids()
    for name, lon, lat, want in nic_points():
        got = {}
        for ln, rings in L.items():   # у пересекающихся колец побеждает меньшее (как globe.countryAt)
            hit = [(ring_area(f), cid) for cid, f in rings if in_ring(lon, lat, f)]
            got[ln] = ISO.get(min(hit)[1]) if hit else None
        chk(f'контуры: «{name}» ({lat}, {lon}) — {CAT[want]} во всех слоях (lo, hi, data/geo 1 и 2)', all(v == want for v in got.values()), got)

async def open_app(b):
    # своё окно с пустыми данными и синтетической сетью; ждём конца заставки
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(URL), net)
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(URL + '?intro=S')
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    return ctx, pg, errs

async def save_city(pg, q, pick):
    # поиск → окно «Новая поездка» → первая подсказка даты → «Сохранить»; возвращает данные и store.world()
    await search_pick(pg, q, pick)
    await pg.evaluate("document.querySelector('#modals .modal.trip .when-field').click()")
    await until(pg, "document.querySelector('#modals .modal.dpick.show .dp2-sugg')", 8000)
    await pg.evaluate("document.querySelector('#modals .modal.dpick.show .dp2-sugg').click()")
    await until(pg, "!document.querySelector('#modals .modal.dpick.show') && document.querySelector('#modals .modal.trip.show .mh .x.r:not([disabled])')", 8000)
    await pg.evaluate("document.querySelector('#modals .modal.trip.show .mh .x.r').click()")
    await until(pg, "window._dbg.store.data.countries.length > 0 && !document.querySelector('#modals .modal.trip.show')", 10000)
    data = await pg.evaluate("window._dbg.store.data.countries.map(c => [c.iso2, c.status, c.cities.map(x => x.name)])")
    return data, await pg.evaluate("window._dbg.store.world()")

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx, pg, errs = await open_app(b)
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        ver = NB(await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent"))
        chk(f'версия на экране — {VERSION} (js/app.js)', ver == f'Travel Lights, версия {VERSION}', ver)
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
        await until(pg, "window._dbg.globe.hi && window._dbg.globe.hi.size > 200", 30000)   # подробные контуры (borders-hi) загружены

        # ——— 1) глобус: тап по точке
        for name, lon, lat, want in FX['points']:
            iso, title = await tap_point(pg, name, lon, lat, want is not None)
            if want is None:   # земля без страны (точки с null; с решением Романа по Северному Кипру таких в фикстуре нет)
                chk(f'глобус: тап по «{name}» — ничего не открылось (земля без страны)', iso is None, f'открылась {iso} «{CAT.get(iso, "?")}»')
                continue
            nm = CAT[want]
            chk(f'глобус: тап по «{name}» — {nm} ({want}), название на странице', iso == want and nm in title,
                f'открылась {iso} «{CAT.get(iso, "ничего")}»; на странице: {title[:80]}')

        # ——— 5) v347 (приёмка): Никосия по «зелёной линии», столицы Кипра и Северного Кипра — строго в своём контуре
        file_checks()
        for name, lon, lat, want in nic_points():
            got = await pg.evaluate(f"(id => {{ const c = id && window._dbg.store.byId.get(id); return c ? c.iso2 : null; }})(window._dbg.globe.countryAt({lon}, {lat}))")
            chk(f'шар (borders-hi, globe.countryAt): «{name}» — {CAT[want]}, без допуска', got == want, got)
        for name, lon, lat, want in NICOSIA:
            iso, title = await tap_point(pg, name, lon, lat, True, 150)
            nm = CAT[want]
            chk(f'глобус (k 150): тап по «{name}» — {nm}, название на странице', iso == want and nm in title, f'открылась {iso} «{CAT.get(iso, "ничего")}»; на странице: {title[:80]}')
        # v347 (было v330 в ветке; приёмка): подпись «Северный Кипр» на шаре (data/geo/index.json, countries: [lon, lat, имя, mz, '901']) — нарисована
        # хотя бы на одном из приближений над Кипром (k 56 / 70 / 85: длинное имя помещается в ширину Северного Кипра только вблизи,
        # как у других стран — правило drawCountries в js/geo10.js); подпись «Кипр» при этом своя
        await pg.evaluate("window._dbg.select(null)"); await until(pg, CALM, 8000)
        lab = {}
        for k in (56, 70, 85):
            await pg.evaluate(f"(() => {{ const g = window._dbg.globe; g.lon0 = 33.4; g.lat0 = 35.1; g.k = {k}; g.dirty = true; }})()")
            for _ in range(8): await pg.evaluate(FRAME)
            lab[k] = await pg.evaluate("(() => { const m = window._dbg.globe.detail && window._dbg.globe.detail._lastC; return m ? [...m.values()].filter(v => ['901', '196'].includes(v.c.id)).map(v => v.c.id + ':' + v.name) : null; })()")
        chk('шар: подпись «Северный Кипр» видна над Кипром (k 56 / 70 / 85)', any(v and '901:Северный Кипр' in v for v in lab.values()), lab)

        # ——— 2) поиск: город из Википедии — страна по контуру «как у ООН»
        for q, want in FX['search']:
            name = FX['wikipedia'][q]['query']['pages'][0]['title']
            row, modal = await search_pick(pg, q, name)
            nm = CAT[want]
            chk(f'поиск «{q}»: строка «{name} · … {nm}», в окне поездки страна — {nm}', nm in row and re.search(rf'(^|\n| ){re.escape(nm)}(\n| |$)', modal) is not None and modal.count(name) >= 1,
                f'строка: {row[:80]}; окно: {modal[:160]}')
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        # v347: город из Photon с кодом OSM (синтетика): Севастополь (UA) — Россия, Дахла (MA) — Западная Сахара, Фамагуста (CY) —
        # Северный Кипр (Роман: «Отдельная территория»)
        for q, pick, want in FX['osm']:
            row, modal = await search_pick(pg, q, pick)
            nm = CAT[want]
            # у переназначенных по контуру (Крым, Сахара, Северный Кипр) страна в строке — по-русски из каталога, а не название OSM
            chk(f'поиск OSM «{q}»: в окне поездки страна — {nm}, и в строке', nm in row and re.search(rf'(^|\n| ){re.escape(nm)}(\n| |$)', modal) is not None,
                f'строка: {row[:80]}; окно: {modal[:160]}')
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        # город из живого ответа Photon (код страны из OSM): посёлок Нью-Йорк в Донецкой области — Украина
        row, modal = await search_pick(pg, 'нью-йорк', 'Донецька')
        chk('поиск (живой Photon): «Нью-Йорк», Донецкая область — в окне поездки страна «Украина»', 'Украина' in modal and 'Россия' not in modal, f'строка: {row[:80]}; окно: {modal[:160]}')
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")

        # ——— 3) счёт: «Симферополь» из поиска сохраняется в Россию (v347), страна одна
        data, w = await save_city(pg, 'симферополь', 'Симферополь')
        chk('счёт: Симферополь сохранён в Россию, Украины в данных нет', data == [['RU', 'visited', ['Симферополь']]], data)
        chk(f'счёт: «% мира» — 1 страна из {len(CAT)} (не задваивается)', w['n'] == 1 and w['of'] == len(CAT), w)
        chk('без ошибок страницы', not errs, errs)
        await ctx.close()
        # v347 (было v330 в ветке; Роман: «Отдельная территория»): на чистых данных «Фамагуста» из поиска OSM (код CY) — в «Северный Кипр», Кипра нет
        ctx, pg, errs = await open_app(b)
        data, w = await save_city(pg, 'фамагуста', 'Фамагуста')
        chk('счёт: Фамагуста (OSM, код CY) сохранена в «Северный Кипр», Кипра в данных нет', data == [['XC', 'visited', ['Фамагуста']]], data)
        chk(f'счёт: «% мира» — 1 из {len(CAT)} (каталог — {len(CAT)} записей, с Северным Кипром)', w['n'] == 1 and w['of'] == len(CAT) and 'XC' in CAT, w)
        chk('без ошибок страницы (Фамагуста)', not errs, errs)
        await ctx.close()
        await fill_checks(b)
        await b.close()
    print('ok disputed' if all(RES) else 'FAIL disputed')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
