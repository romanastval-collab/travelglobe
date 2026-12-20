# v355 (Роман, бэклог d-routes: «Типы маршрутов: Шёлк, Нить, Сияние, Пунктир. 4 стиля дуг из прототипа Codex World-Colors … выбор стиля
# в Настройках, по умолчанию „Шёлк“»; 20.12: «Третье – типы маршрутов»). Выбор — в «Оформлении», блок «Маршруты».
# Данные — синтетика tests/fixtures/routes_four.json (дом и 4 поездки: Испания, Италия, Греция, Египет). 390×844, @2.
#  1) VERSION страницы = js/app.js;
#  2) чистый профиль: в «Оформлении» → «Маршруты» 4 плитки (Шёлк, Нить, Сияние, Пунктир) — видимы, в один ряд, одного размера,
#     не меньше 44 pt; выбранная — «Шёлк» (кольцо акцента по отрисовке: пиксели рамки отличаются от невыбранной плитки);
#  3) по отрисовке шара (маска «дуги включены минус дуги выключены» при одной камере): дуга дом → Каир:
#     «Пунктир» — вдоль дуги есть разрывы (не меньше 4 просветов), у остальных — сплошная (≤ 2 просветов под подписями); «Сияние» — шире «Шёлка» и «Нити», мягче «Нити» и «Пунктира»
#     (ширина следа по строкам и доля слабых пикселей), «Нить» — уже «Сияния» и «Пунктира»;
#     Разрывы у всех стилей меряются одной мерой — gapsT (по своей дуге): gapsT(«Пунктир») ≥ 4 и ≥ max(gapsT сплошных) + 2;
#  3a) v355 (Роман 20.12: «Шелк как на слайде»): «Шёлк» на шаре — по пикселям кадра: поперёк дуги дом → Каир (30–60 % пути)
#     светлая середина (ярчайший пиксель следа, яркость ≥ 200) и цветные края (самый насыщенный пиксель следа насыщеннее середины
#     на ≥ 40, синий больше зелёного — тон «Маршрутов» Фиолет); превью плитки «Шёлк» — то же по столбцу через вершину дуги;
#  4) касание плитки меняет стиль и сохраняется после перезагрузки (world-look.routeStyle, плитка выбрана); «Сбросить» → «Шёлк»;
#  5) ошибок страницы нет.
# Снимки (если задана SHOTS=<папка>): routes-<стиль>.png, style.png.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_routes_style.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('SHOTS')
W, H = 390, 844
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
STYLES = ['silk', 'thread', 'glow', 'dash']
HOME, CAIRO = (10.75, 59.91), (31.24, 30.04)   # дуга дом → Каир — самая длинная из четырёх
CAM = (11.5, 51, 1.4)   # дуги на «Паспорте» гаснут при приближении больше k 1,4 (pG)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:500]}]'), flush=True)

def init(look=None, routes=True):
    extra = [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]
    return """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear();
  localStorage.setItem('moy-globus-data-v1', %s); %s %s }
  for (const [k, v] of %s) localStorage.setItem(k, v); })();""" % (json.dumps(json.dumps(DATA, ensure_ascii=False)),
        '' if look is None else "localStorage.setItem('world-look', %s);" % json.dumps(json.dumps(look)),
        '' if routes else "localStorage.setItem('world-path-routes', '0');", json.dumps(extra))

async def until(pg, expr, timeout=30000, step=100):
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

async def page(b, look=None, routes=True):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    await ctx.add_init_script(init(look, routes))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(BASE + '?intro=S')
    await ready(pg)
    return ctx, pg, errs

async def ready(pg):
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && _dbg.globe.pins.length > 0")
    await pg.evaluate("_dbg.ui.touched = true")
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting && !_dbg.globe.moving", timeout=20000)

# камера и кадр: ставим камеру, ждём покоя и пары перерисовок; возвращаем экранные точки дома и Каира
CAMJS = """async ([lon, lat, k, a, b]) => { const g = _dbg.globe; g.lon0 = lon; g.lat0 = lat; g.k = k; g.dirty = true;
  for (let i = 0; i < 300 && (g.moving || _dbg.anim); i++) await new Promise(r => setTimeout(r, 30));
  g.lon0 = lon; g.lat0 = lat; g.k = k;
  for (let i = 0; i < 12; i++) { g.dirty = true; await new Promise(r => requestAnimationFrame(r)); }
  await new Promise(r => setTimeout(r, 400)); g.dirty = true; await new Promise(r => requestAnimationFrame(r));
  const p = g.project(a[0], a[1]), q = g.project(b[0], b[1]); return [p.x, p.y, q.x, q.y]; }"""

async def frame(pg):
    pts = await pg.evaluate(CAMJS, [*CAM, HOME, CAIRO])
    png = await pg.screenshot()
    return Image.open(io.BytesIO(png)).convert('RGB'), pts

def profile(img, base, pts):
    # маска дуги: разница с кадром без дуг (снимок @2); строки от 30 % до 85 % пути дом → Каир, окно ±30 px снимка вокруг прямой.
    # Порог «есть линия» — от пика своей дуги (у тонких стилей разница слабее). Ширина — пиксели строки выше 15 % пика;
    # мягкость — во сколько раз след выше 15 % пика шире ядра выше 60 % пика (у ореола «Сияния» больше)
    d = ImageChops.difference(img, base).convert('L')
    x0, y0, x1, y1 = [2 * v for v in pts]
    ya, yb = int(y0 + (y1 - y0) * 0.3), int(y0 + (y1 - y0) * 0.85)
    R = []
    for y in range(ya, yb):
        xc = x0 + (x1 - x0) * (y - y0) / (y1 - y0)
        R.append([d.getpixel((x, y)) for x in range(int(xc) - 30, int(xc) + 31)])
    peak = sorted(max(r) for r in R)[int(len(R) * 0.9)]
    gaps, prev, W2, SO = 0, True, [], []
    gT, prevT, pos = 0, True, 30
    for r in R:
        m = max(r); on = m > 0.3 * peak
        if not on and prev: gaps += 1
        prev = on
        # gapsT (v355 fix) — разрывы по своей дуге: окно ±8 px вокруг места линии в прошлой строке, место сдвигается не больше
        # 2 px за строку. В окне ±30 px соседняя дуга «Греции» закрывала просветы «Пунктира» своими штрихами (у пунктира
        # одним цветом пик ниже, чем с белеющим градиентом). v355 «Шёлк как на слайде»: gapsT — мера разрывов у всех стилей
        # (паспортной дуги 1 px, что мерцала в узком окне, больше нет); gaps (окно ±30) — только для справки в профиле
        lo, hi = max(0, pos - 8), min(len(r), pos + 9); w8 = r[lo:hi]
        m8 = max(w8); onT = m8 > 0.3 * peak
        if onT: pos = max(pos - 2, min(pos + 2, lo + w8.index(m8)))
        if not onT and prevT: gT += 1
        prevT = onT
        if m > 0.6 * peak:
            wide = sum(1 for v in r if v > 0.15 * peak); core = sum(1 for v in r if v > 0.6 * peak)
            W2.append(wide); SO.append(wide / max(1, core))
    med = lambda a: sorted(a)[len(a) // 2] if a else 0
    return {'gaps': gaps, 'gapsT': gT, 'w': med(W2), 'soft': round(med(SO), 2), 'peak': peak, 'rows': len(R)}

# v355 «Шёлк как на слайде»: середина и края следа поперёк линии. px — пиксели (RGB) одного сечения, mask — какие из них след.
# Середина — ярчайший пиксель следа, край — самый насыщенный. Возвращает [яркость середины, насыщенность середины, края, синий − зелёный края]
lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
sat = lambda c: max(c) - min(c)
def cut(px, mask):
    on = [c for c, m in zip(px, mask) if m]
    if len(on) < 3: return None
    core = max(on, key=lum); edge = max(on, key=sat)
    return [round(lum(core)), sat(core), sat(edge), edge[2] - edge[1]]
def silk_rows(img, base, pts):
    # строки 30–60 % пути дом → Каир (у конца «Шёлк» белеет по градиенту — краски там меньше), окно ±14 px снимка вокруг прямой;
    # след — пиксели, отличающиеся от кадра без дуг больше чем на 30 % пика строки
    d = ImageChops.difference(img, base).convert('L')
    x0, y0, x1, y1 = [2 * v for v in pts]
    out = []
    for y in range(int(y0 + (y1 - y0) * 0.3), int(y0 + (y1 - y0) * 0.6)):
        xc = int(x0 + (x1 - x0) * (y - y0) / (y1 - y0)); xs = range(xc - 14, xc + 15)
        dv = [d.getpixel((x, y)) for x in xs]; pk = max(dv)
        if pk < 25: continue
        c = cut([img.getpixel((x, y)) for x in xs], [v > 0.3 * pk for v in dv])
        if c: out.append(c)
    return out
def silk_ok(rows):
    if len(rows) < 10: return False
    med = lambda i: sorted(r[i] for r in rows)[len(rows) // 2]
    return med(0) >= 200 and med(2) >= med(1) + 40 and med(3) >= 30

async def run(p):
    b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        # 1–2) чистый профиль
        ctx, pg, errs = await page(b)
        v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
        chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
        chk('чистый профиль: стиль «Шёлк»', await pg.evaluate("_dbg.globe && JSON.parse(localStorage.getItem('world-look') || '{}').routeStyle === undefined") and
            await pg.evaluate("document.querySelector('#globe') !== null"))
        await pg.evaluate("_dbg.openTab('profile')"); await asyncio.sleep(0.6)
        await pg.evaluate("_dbg.openLook('style')")
        await until(pg, "document.querySelectorAll('.lk-rcol .rst').length === 4")
        await asyncio.sleep(1.2)
        await pg.evaluate("document.querySelector('.lk-rcol').scrollIntoView({ block: 'center' })"); await asyncio.sleep(0.5)
        tiles = await pg.evaluate("""[...document.querySelectorAll('.lk-rcol .rst')].map(e => { const r = e.getBoundingClientRect(), s = e.querySelector('svg').getBoundingClientRect();
          return { t: e.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height, sw: s.width, sh: s.height, k: e.dataset.k }; })""")
        chk('4 плитки: Шёлк, Нить, Сияние, Пунктир', [t['t'] for t in tiles] == ['Шёлк', 'Нить', 'Сияние', 'Пунктир'], tiles)
        chk('плитки в один ряд, одного размера, ≥ 44 pt, на экране', len({round(t['y']) for t in tiles}) == 1 and len({round(t['w']) for t in tiles}) == 1
            and all(t['w'] >= 44 and t['h'] >= 44 and t['x'] >= 0 and t['x'] + t['w'] <= W and 0 <= t['y'] <= H - t['h'] for t in tiles)
            and all(t['sw'] >= 40 and t['sh'] >= 20 for t in tiles), tiles)
        shot = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
        def ring(t):   # средняя яркость рамки плитки (1 px внутри края) — у выбранной кольцо акцента
            xs = [int(2 * (t['x'] + 1 + i * (t['w'] - 3) / 20)) for i in range(21)]
            c = [shot.getpixel((x, int(2 * t['y'] + 2))) for x in xs] + [shot.getpixel((x, int(2 * (t['y'] + t['h']) - 3))) for x in xs]
            return sum(sum(q) for q in c) / len(c)
        rs = [ring(t) for t in tiles]
        chk('выбрана «Шёлк» (кольцо по отрисовке ярче остальных)', rs[0] > max(rs[1:]) + 60, rs)
        if OUT: shot.save(os.path.join(OUT, 'style.png'))
        # 3a) превью «Шёлк» по пикселям: столбец через вершину дуги (x = 32 из 64 в svg, y 6…20 из 32), фон — тот же столбец у края svg
        sv = await pg.evaluate("(() => { const r = document.querySelector('[data-k=\"rstyle:silk\"] svg').getBoundingClientRect(); return [r.x, r.y, r.width / 64, r.height / 32]; })()")
        sx, sy, kx, ky = sv; col = int(2 * (sx + 32 * kx)); ys = range(int(2 * (sy + 6 * ky)), int(2 * (sy + 20 * ky)))
        bg = shot.getpixel((int(2 * (sx + 2 * kx)), int(2 * (sy + 13 * ky))))
        px = [shot.getpixel((col, y)) for y in ys]
        tile_cut = cut(px, [sum(abs(a - b) for a, b in zip(c, bg)) > 60 for c in px])
        chk('превью «Шёлк»: светлая середина и цветные края (как на шаре)', tile_cut is not None and tile_cut[0] >= 200 and tile_cut[2] >= tile_cut[1] + 40 and tile_cut[3] >= 30, tile_cut)
        # v355 fix (приёмка п.2): «Пунктир» в плитке — одним цветом маршрутов, без градиента «Шёлка»
        dsh = await pg.evaluate("[...document.querySelectorAll('[data-k=\"rstyle:dash\"] path[stroke-dasharray]')].map(e => e.getAttribute('stroke'))")
        chk('плитка «Пунктир» — одним цветом (без градиента)', len(dsh) == 2 and not any(c.startswith('url(') for c in dsh), dsh)
        # 4) касание «Пунктира» → сохраняется после перезагрузки
        silk0 = await pg.evaluate("document.querySelector('[data-k=\"rstyle:silk\"] svg').outerHTML")
        await pg.click('[data-k="rstyle:dash"]'); await asyncio.sleep(0.4)
        # v355 fix (приёмка п.1): после касания плитки перерисованы до кадра — превью «Шёлк» (паспортная дуга) не должно смениться
        silk1 = await pg.evaluate("document.querySelector('[data-k=\"rstyle:silk\"] svg').outerHTML")
        chk('превью «Шёлк» одинаково до и после касания в «Оформлении»', silk0 == silk1 and 'rsg-silkf' in silk1 and 'rsg-silkp' not in silk1, [silk0[:160], silk1[:160]])
        st = await pg.evaluate("JSON.parse(localStorage.getItem('world-look') || '{}').routeStyle")
        chk('касание «Пунктир» записано в world-look', st == 'dash', st)
        await pg.reload(); await ready(pg)
        await pg.evaluate("_dbg.openTab('profile')"); await asyncio.sleep(0.6)
        await pg.evaluate("_dbg.openLook('style')"); await until(pg, "document.querySelectorAll('.lk-rcol .rst').length === 4")
        on = await pg.evaluate("[...document.querySelectorAll('.lk-rcol .rst.on')].map(e => e.dataset.k)")
        chk('после перезагрузки выбрана «Пунктир»', on == ['rstyle:dash'], on)
        await pg.evaluate("document.querySelector('[data-k=\"reset\"]').scrollIntoView({ block: 'center' })"); await asyncio.sleep(0.3)
        await pg.click('[data-k="reset"]'); await asyncio.sleep(0.4)
        on = await pg.evaluate("[...document.querySelectorAll('.lk-rcol .rst.on')].map(e => e.dataset.k)")
        st = await pg.evaluate("JSON.parse(localStorage.getItem('world-look') || '{}').routeStyle")
        chk('«Сбросить» возвращает «Шёлк»', on == ['rstyle:silk'] and st in (None, 'silk'), [on, st])
        chk('ошибок страницы нет (Оформление)', not errs, errs)
        await ctx.close()

        # 3) отрисовка дуг: кадр без дуг и по кадру на стиль, камера одна
        ctx, pg, errs = await page(b, routes=False)
        base, pts = await frame(pg); await ctx.close()
        P = {}; SR = []
        for s in STYLES:
            ctx, pg, e2 = await page(b, look={'routeStyle': s})
            img, pts2 = await frame(pg)
            if OUT: img.save(os.path.join(OUT, f'routes-{s}.png'))
            P[s] = profile(img, base, pts2); P[s]['pts'] = [round(v) for v in pts2]
            if s == 'silk': SR = silk_rows(img, base, pts2)
            errs += e2; await ctx.close()
        print('профили:', json.dumps(P, ensure_ascii=False), flush=True)
        chk('у всех стилей дуга дом → Каир нарисована', all(P[s]['peak'] >= 25 for s in STYLES), P)
        # v355 (Роман 20.12: «Шелк как на слайде»): разрывы — одной мерой gapsT у всех стилей (по своей дуге, окно ±8 px)
        solid = max(P[s]['gapsT'] for s in ('silk', 'thread', 'glow'))
        chk('«Пунктир»: вдоль своей дуги разрывы (gapsT ≥ 4 и ≥ max(gapsT сплошных) + 2)', P['dash']['gapsT'] >= 4 and P['dash']['gapsT'] >= solid + 2, P)
        chk('«Шёлк», «Нить», «Сияние» — сплошные (gapsT ≤ 2: под подписями стран линия может прятаться)', solid <= 2, P)
        med = lambda i: sorted(r[i] for r in SR)[len(SR) // 2] if SR else None
        chk('«Шёлк» на шаре как на слайде: светлая середина (≥ 200) и цветные края (насыщеннее на ≥ 40, тон «Маршрутов»)', silk_ok(SR),
            {'rows': len(SR), 'core_lum': med(0), 'core_sat': med(1), 'edge_sat': med(2), 'edge_b_g': med(3)})
        chk('превью «Шёлк» совпадает с шаром (оба — светлая середина и цветные края)', silk_ok(SR) and tile_cut is not None and tile_cut[0] >= 200 and tile_cut[2] >= tile_cut[1] + 40, [tile_cut, med(0), med(2)])
        chk('«Сияние» шире «Шёлка» и «Нити»', P['glow']['w'] > P['silk']['w'] and P['glow']['w'] > P['thread']['w'], P)
        chk('«Сияние» мягче «Нити» и «Пунктира» (ореол шире ядра)', P['glow']['soft'] > P['thread']['soft'] and P['glow']['soft'] > P['dash']['soft'], P)
        chk('«Нить» тоньше «Сияния» и «Пунктира»', P['thread']['w'] < P['glow']['w'] and P['thread']['w'] <= P['dash']['w'], P)
        chk('ошибок страницы нет (шар)', not errs, errs)
    finally:
        await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{"ok" if all(RES) else "FAIL"} routes_style {sum(RES)}/{len(RES)}')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
