# v326 (Роман 19.12: «Отметки городов пропадают при вращении (Сеул)»): отметка, которая стоит на видимой стороне шара, не пропадает
# при повороте и не мигает. Данные — синтетические tests/fixtures/pins_seoul.json: 27 стран с городом в столице (Европа, Ближний Восток,
# Азия; Сеул между Пекином и Токио, как на снимке Романа), дом — Ташкент. Вкладка «Страны», общий вид шара (белые точки стран).
# Проверяется на 393×852:
#  1) сцена как на снимке: шар повёрнут к Азии, затем протянут пальцем (мышью) — отметка Сеула нарисована и до, и после
#     поворота (по слою отметок globe._drawnPins и по пикселям снимка: белая точка в месте Сеула), дуга к ней тоже (её конец на экране
#     в месте Сеула);
#  2) полный оборот шара шагом 10° на широтах наклона 15°, 35° и 50° (k = 1) и 35° (k = 1,4): в каждом положении — кадр «в жесте»
#     (палец на экране) и кадр «в покое». Независимый расчёт (ортографическая проекция по lon0/lat0/R в этом файле, без кода
#     приложения): отметка, центр которой на видимой стороне с запасом (угол до края шара > 8,6°, z > 0,15) и на экране,
#     должна быть в слое отметок этого кадра. Исключение — правило наложений: другая нарисованная отметка ближе 8 px (точки лежат
#     одна на другой, v90). Так же проверяется, что место отметки в слое совпадает с расчётом (до 2 px);
#  3) ошибок страницы и консоли нет.
# Снимки (если задана SHOTS=<папка>) — сцена до и после поворота.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_pins_visible.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, math, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
W, H = 393, 852
FX = json.load(open(os.path.join(ROOT, 'tests/fixtures/pins_seoul.json'), encoding='utf8'))
DATA = FX['data']
CAP = json.load(open(os.path.join(ROOT, 'data/capitals.json'), encoding='utf8'))
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:600]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  localStorage.setItem('world-pin-group', '0');   // v344: группировка по умолчанию включена — здесь проверяется раскладка v326 без групп (как выключил сам); с группами — tests/ui_pins_style.py
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))

# отметки стран: капля страны стоит в её столице (data/capitals.json, v90); дом — обычная отметка своего города (v124)
PINS = [(c['id'], c['cities'][0]['name'], CAP[c['iso2']][1], CAP[c['iso2']][0]) for c in DATA['countries']]
SEOUL = next(p for p in PINS if p[1] == 'Сеул')
Z_MIN = 0.15        # центр отметки не ближе 8,6° к краю шара (у самого края отметки гаснут по правилу горизонта)
NEAR = 8            # правило наложений: точки ближе 8 px — одна под другой (v90)

def proj(cam, lon, lat):
    # независимая ортографическая проекция: камера смотрит на (lon0, lat0), экран = (cx + R·x, cy − R·y)
    l0, p0, l, p = map(math.radians, (cam['lon'], cam['lat'], lon, lat))
    dl = l - l0
    x = math.cos(p) * math.sin(dl)
    y = math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(dl)
    z = math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(dl)
    return cam['cx'] + cam['R'] * x, cam['cy'] - cam['R'] * y, z

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# кадр: ждём, пока шар перерисуется дважды после изменения (счётчик кадров — обёртка над globe.render)
FRAME = """async ([lon, lat, k, busy]) => { const g = _dbg.globe;
  if (lon != null) { g.lon0 = lon; g.lat0 = lat; g.k = k; }
  g.interacting = busy; g.dirty = true;
  const n0 = window.__rc; for (let i = 0; i < 400 && (window.__rc < n0 + 2 || (!busy && g.moving)); i++) { g.dirty = true; await new Promise(r => setTimeout(r, 16)); }
  if (!busy) { const n1 = window.__rc; g.dirty = true; for (let i = 0; i < 100 && window.__rc < n1 + 1; i++) await new Promise(r => setTimeout(r, 16)); }
  return { lon: g.lon0, lat: g.lat0, k: g.k, R: g.R, cx: g.cx, cy: g.cy, curv: g.curv, map: !!g.mapMode, moving: !!g.moving,
    drawn: (g._drawnPins || []).filter(d => d.pin && d.pin.kind === 'drop' && !d.pin.fan && !d.pin.edge).map(d => [d.pin.country, d.pin.sx ?? d.x, d.pin.sy ?? (d.tip ? d.tip[1] : d.y)]) }; }"""

def check_frame(f, tag, bad):
    drawn = {}
    for cid, x, y in f['drawn']: drawn.setdefault(cid, (x, y))
    for cid, name, lon, lat in PINS:
        x, y, z = proj(f, lon, lat)
        if z <= Z_MIN or not (6 < x < W - 6 and 6 < y < H - 6): continue
        if cid in drawn:
            dx, dy = drawn[cid][0] - x, drawn[cid][1] - y
            if math.hypot(dx, dy) > 2: bad.append(f'{tag}: {name} не на своём месте ({dx:+.1f}, {dy:+.1f} px)')
            continue
        near = [n for c2, n, lo2, la2 in PINS if c2 != cid and c2 in drawn and math.hypot(drawn[c2][0] - x, drawn[c2][1] - y) < NEAR]
        if not near: bad.append(f'{tag}: нет {name} (z {z:.2f}, {x:.0f},{y:.0f})')

async def white_dot(pg, x, y):
    # пиксели снимка: белое ядро точки отметки (r 3 pt) — не меньше 12 почти белых пикселей в круге 4 pt вокруг места
    from PIL import Image
    img = Image.open(io.BytesIO(await pg.screenshot(clip={'x': x - 6, 'y': y - 6, 'width': 12, 'height': 12}))).convert('RGB')
    s = img.width / 12; n = 0
    for i in range(img.width):
        for j in range(img.height):
            if math.hypot((i + 0.5) / s - 6, (j + 0.5) / s - 6) <= 4 and min(img.getpixel((i, j))) >= 235: n += 1
    return n

async def run(p):
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
    chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && _dbg.globe.pins.length > 0 && _dbg.globe.dropMode")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("(() => { const g = _dbg.globe, r0 = g.render; window.__rc = 0; g.render = function (...a) { window.__rc++; return r0.apply(this, a); }; })()")
    # полёт камеры после заставки закончился: шар не движется и не меняет положение полсекунды; самовращение до первого касания
    # (autoSpin, 30 с) снято — как после касания пальцем
    await pg.evaluate("_dbg.ui.touched = true")
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting && !_dbg.globe.moving", timeout=20000)
    for _ in range(100):
        a = await pg.evaluate("[_dbg.globe.lon0, _dbg.globe.lat0, _dbg.globe.k]"); await asyncio.sleep(0.5)
        if a == await pg.evaluate("[_dbg.globe.lon0, _dbg.globe.lat0, _dbg.globe.k]") and not await pg.evaluate("_dbg.globe.moving"): break

    # ——— 1) сцена как на снимке: Азия справа у края, потом протянуть шар пальцем
    f0 = await pg.evaluate(FRAME, [70, 30, 1, False])
    chk('шар как на снимке: глобус (не карта), общий вид, камера на месте', not f0['map'] and f0['curv'] >= 1 and abs(f0['k'] - 1) < 1e-6 and abs(f0['lon'] - 70) < 0.01, {k: f0[k] for k in ('lon', 'lat', 'k', 'map', 'curv')})
    sx, sy, sz = proj(f0, SEOUL[2], SEOUL[3])
    d0 = {c: (x, y) for c, x, y in f0['drawn']}
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'seoul-1.png'))
    chk(f'до поворота Сеул на видимой стороне (z {sz:.2f}) и в слое отметок', sz > Z_MIN and SEOUL[0] in d0, f0['drawn'])
    n1 = await white_dot(pg, sx, sy)
    chk('до поворота: белая точка Сеула на снимке', n1 >= 12, n1)
    # небольшой поворот пальцем, как между снимками Романа: тянем шар вправо на 24 pt (Азия уходит к правому краю), палец
    # останавливается и отпускается без броска; ждём покоя. На v325 после этого Сеул пропадал (ушёл «в стопку» флагов под Пекин)
    await pg.mouse.move(150, 430); await pg.mouse.down()
    for i in range(1, 13): await pg.mouse.move(150 + 2 * i, 430); await asyncio.sleep(0.03)
    await asyncio.sleep(0.3); await pg.mouse.up()
    await until(pg, "!_dbg.globe.interacting && !_dbg.globe.moving", timeout=10000)
    f1 = await pg.evaluate(FRAME, [None, None, None, False])
    sx, sy, sz = proj(f1, SEOUL[2], SEOUL[3])
    d1 = {c: (x, y) for c, x, y in f1['drawn']}
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'seoul-2.png'))
    chk(f'шар повернулся пальцем (lon0 {f0["lon"]:.1f} → {f1["lon"]:.1f})', abs(f1['lon'] - f0['lon']) > 3, f1['lon'])
    chk(f'после поворота Сеул на видимой стороне (z {sz:.2f}) и в слое отметок', sz > Z_MIN and SEOUL[0] in d1, f1['drawn'])
    n2 = await white_dot(pg, sx, sy)
    chk('после поворота: белая точка Сеула на снимке', n2 >= 12, n2)
    arc = await pg.evaluate("(() => { const r = [..._dbg.pathRoutes.map.values()].find(r => r.cid === '%s'); if (!r || !r.xy) return null; const e = r.xy[r.xy.length - 1]; return [e[0], e[1], !!e[2]]; })()" % SEOUL[0])
    chk('после поворота: дуга к Сеулу нарисована, её конец на экране в месте Сеула', arc is not None and not arc[2] and math.hypot(arc[0] - sx, arc[1] - sy) < 3, [arc, sx, sy])

    # ——— 2) полный оборот: шаг 10°, три широты наклона (k 1) и приближение k 1,4; кадр в жесте и в покое
    bad, frames = [], 0
    for lat, k in [(15, 1), (35, 1), (50, 1), (35, 1.4)]:
        for i in range(37):
            lon = -180 + 10 * i
            for busy in (True, False):
                f = await pg.evaluate(FRAME, [lon, lat, k, busy]); frames += 1
                tag = f'lat {lat} k {k} lon {lon} {"жест" if busy else "покой"}'
                if abs(((f['lon'] - lon + 540) % 360) - 180) > 0.01 or abs(f['lat'] - lat) > 0.01: bad.append(f'{tag}: камера ушла ({f["lon"]:.2f}, {f["lat"]:.2f})'); continue
                check_frame(f, tag, bad)
    chk(f'полный оборот: {frames} кадров — каждая отметка на видимой стороне нарисована (кроме лежащих точкой на точке)', not bad, f'{len(bad)} сбоев: ' + '; '.join(bad[:12]))
    seoul_bad = [x for x in bad if 'Сеул' in x]
    chk('полный оборот: Сеул не пропадает ни в одном кадре', not seoul_bad, '; '.join(seoul_bad[:8]))

    chk('ошибок страницы и консоли нет', not errs, errs)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
