# v344 (было v332 в ветке; Роман 19.12: «4 ок» — вид отметок «Наклейка» для кружка и «Фиолет и флаг» для булавки; группировка отметок в значок
# с числом, отказ 57 снят). Данные — синтетические tests/fixtures/pins_seoul.json (27 стран с городом в столице: Европа, Ближний
# Восток, Азия; дом — Ташкент). Вкладка «Страны», 393×852, @2x. Видимое проверяется по пикселям снимка:
# v354 (Роман 20.12: «группировка должна быть полностью в оформлении»; «Мне нужно, чтобы у меня было 4 пина. Первый пин — это круг
# с точкой. Точка пожирнее, как у тебя было раньше. Второе — капля. Третье — булавка. Четвертое — круг со страной»; «капля с флагом
# вообще не нужна»): пункты 1–3 переписаны под четыре вида и переключатель в «Оформлении».
#  1) «Круг со страной» (форма 'flag', по умолчанию): у флага Германии в центре — сам флаг (красная полоса), тёмной точки нет
#     (v344 «наклейка» рисовала там ночное ядро в белом кольце — Роман: «не в круге со страной»); вокруг флага белое кольцо;
#  2) по отрисовке Германии, k 2,4, группировка выключена: «Круг с точкой» ('circle') — светлое кольцо во всех 8 направлениях и жирная
#     тёмная точка (тёмное и в центре, и в 2 pt от него); «Капля» ('drop') — светлая головка на 18s выше острия; «Булавка» ('pin') —
#     v355 вариант C без блика (Роман 20.12: «Булавка вариант C. Только мне не нужен белый блик внутри удали его»): головка 5s
#     на 16s выше острия цветом акцента, БЕЗ белого кольца (тонкий тёмный кант) и БЕЗ белого блика (внутри головки нет почти
#     белых пикселей), под ней светлая игла к острию, по бокам иглы — не тело капли; сохранённая «Капля
#     с флагом» ('dropflag') открывается булавкой (выбрана плитка «Булавка», на глобусе — булавка); в «Оформлении» ровно 4 плитки
#     в порядке круг с точкой · капля · булавка · круг со страной;
#  3) «Группировать отметки» — блок шторки «Оформление» сразу под «Пинами», переключатель внутри блока; в «Профиле» строки нет.
#     v344 (Роман 19.12: «группировка отметок по умолчанию включена для всех; переключатель остаётся»): на чистом профиле
#     (localStorage пуст) переключатель включён и на «Странах» по отрисовке есть значки групп; выключается переключателем — групп нет
#     (как v76/v326), запись '0' переживает перезагрузку (явный выбор человека уважаем); включается снова — '1';
#  4) с группировкой на общем виде близкие страны Европы слились в значок с числом: число стран в группах + одиночные = все страны
#     на видимой стороне (ни одна не потерялась); значок — белое кольцо, внутри ночь и белые цифры (по пикселям);
#  5) щипок двумя пальцами (PointerEvent, как tests/ui_pinch_lines.py) k 1 → 5 над Европой: в жесте состав групп не меняется
#     (группа едет с географией), после отпускания группы распадаются — флаги разлетаются из центра (анимация 220 мс) и каждая
#     страна Европы нарисована отдельно; щипок обратно 5 → 1 — группы собираются снова; тап по группе приближает;
#  6) v326 с группировкой: полный оборот шара (шаг 20°, в жесте и в покое) — каждая страна на видимой стороне есть в слое отметок
#     сама или в группе;
#  7) ошибок страницы и консоли нет;
#  8) скорость (приёмка ветки v332): синтетика tests/fixtures/pins_many.json (248 стран) — медиана времени render() с группами в покое и в
#     кадрах распада после щипка не больше 3× того же без групп (до правки группы пересчитывались каждый кадр, ~n³: 87 мс против 3);
#  9) v344 (приёмка 14/17): pins_many.json, 390×844, k 2, 4, 6 — никакие две отметки или значки не налезают ПО ПИКСЕЛЯМ (маска
#     «снимок с отметками минус без них», видимый радиус — медиана по 8 направлениям), стопок нет, никто не спрятан. Исключение —
#     известное ограничение, ждёт решения Романа: сосед страны, открытой приближением (ближе 30 pt), может уйти под неё стопкой;
#     на k 8 над Италией флаг Италии виден отдельно, не в группе (повторная приёмка: была группа «2» с Ватиканом на любом приближении).
# 10) W-188 (Роман 20.12: «посмотри на пины ты уверен что он идеальные — мне кажется качество пинов не очень прям»):
#     а) @3x растр флага ложится на целые пиксели устройства 1:1, резкость флага при сдвиге камеры на 0,1° и на полпикселя — разброс ≤ 5 %;
#     б) «Булавка», «Капля», «Круг с точкой» (248 стран): у мини-отметок нет флагов (растров флага в кадре нет), мини-булавка — головка акцентом;
#     в) заставка, 30 кадров «приземления»: холстов флагов создано не больше 2× числа флагов (не новый растр на каждый кадр).
# Снимки (если задана SHOTS=<папка>): flag.png, shape-circle.png, shape-drop.png, shape-pin.png, style.png, groups.png, pinch-*.png, many-k*.png.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_pins_style.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, math, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
W, H = 393, 852
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/pins_seoul.json'), encoding='utf8'))['data']
CAP = json.load(open(os.path.join(ROOT, 'data/capitals.json'), encoding='utf8'))
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
ACCENT = (0x9B, 0x6B, 0xFF)
S = 0.7             # countryS() при размере пинов «Средний» (PIN_S 0,7 · pinK 1)
EU = {'DE', 'FR', 'IT', 'ES', 'GR', 'FI', 'PL', 'AT', 'HU', 'RS'}
PINS = [(c['id'], c['iso2'], CAP[c['iso2']][1], CAP[c['iso2']][0]) for c in DATA['countries']]
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:600]}]'), flush=True)
def init(shape, data=None, grp=None):
    # grp: None — ничего не записано (чистый профиль, v344: группировка включена), True — '1', False — '0' (выключил сам)
    return """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); localStorage.setItem('world-look', %s);%s }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % (json.dumps(json.dumps(data or DATA, ensure_ascii=False)), json.dumps(json.dumps({'shape': shape})), '' if grp is None else " localStorage.setItem('world-pin-group', '%s');" % ('1' if grp else '0'))
# v332 в ветке (приёмка: «в покое группировка считается заново в каждом кадре»): время render() на синтетике tests/fixtures/pins_many.json
# (248 стран, по городу в столице): медиана кадра в покое и кадров распада (жест k 1 → 3,5, отпускание, 14 кадров) — без групп и с ними
MANY = json.load(open(os.path.join(ROOT, 'tests/fixtures/pins_many.json'), encoding='utf8'))['data']
PERF = """async () => { const g = _dbg.globe, r0 = g.render, T = [];
  g.render = function (...a) { const t = performance.now(); const r = r0.apply(this, a); T.push(performance.now() - t); return r; };
  const fr = () => new Promise(r => requestAnimationFrame(r)), med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
  const settle = async () => { for (let i = 0; i < 300 && (g.moving || _dbg.anim); i++) await new Promise(r => setTimeout(r, 30)); for (let i = 0; i < 20; i++) { g.dirty = true; await fr(); } };
  g.lon0 = 20; g.lat0 = 45; g.k = 1; g.interacting = false; await settle();
  const ng = (g._drawnPins || []).filter(d => d.pin && d.pin.kind === 'cluster').length;
  T.length = 0; for (let i = 0; i < 30; i++) { g.dirty = true; await fr(); } const idle = med(T);
  const br = [];
  for (let rep = 0; rep < 3; rep++) {
    g.lon0 = 20; g.lat0 = 45; g.k = 1; await settle();
    g.interacting = true; for (let i = 1; i <= 8; i++) { g.k = 1 + 2.5 * i / 8; g.dirty = true; await fr(); }
    g.interacting = false; T.length = 0; for (let i = 0; i < 14; i++) { g.dirty = true; await fr(); } br.push(...T);
  }
  g.render = r0; return { idle, brk: med(br), brkMax: Math.max(...br), ng, n: g.pins.length }; }"""

# W-188: перехват drawImage — растр флага (холст flagPin, у него есть .P): куда он лёг в пикселях устройства и в каком масштабе
SPY = """(() => { if (window.__spyOn) return; window.__spyOn = 1; window.__spy = false; window.__fd = [];
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
    if (window.__spy && img instanceof HTMLCanvasElement && img.P != null && a.length === 4 && this.canvas.id === 'globe') { const T = this.getTransform(); window.__fd.push([T.a * a[0] + T.e, T.d * a[1] + T.f, img.width, T.a * a[2]]); }
    return di.call(this, img, ...a); }; })()"""
SPYRUN = """async () => { const g = _dbg.globe; window.__fd = []; window.__spy = true;
  const n = window.__rc; for (let i = 0; i < 200 && window.__rc < n + 1; i++) { g.dirty = true; await new Promise(r => requestAnimationFrame(r)); }
  window.__spy = false; return window.__fd; }"""
# резкость (сумма квадратов перепадов яркости соседних пикселей) флага, нарисованного shapeMark на отдельном холсте @3x на ровном
# фоне с дробной частью реальной позиции — фон и подписи глобуса в замер не попадают
SHARP = """async ([items, mr]) => { const M = await import('/js/globe.js'), out = [];
  for (const [iso, fr] of items) { const E = [];
    for (const [fx, fy] of fr) { const N = 120, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
      x.fillStyle = '#8B5CF0'; x.fillRect(0, 0, N, N); x.setTransform(3, 0, 0, 3, 0, 0); M.shapeMark(x, 20 + fx, 20 + fy, mr, { shape: 'flag', iso });
      const d = x.getImageData(0, 0, N, N).data, L = i => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; let e = 0;
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const p = (j * N + i) * 4; e += (L(p) - L(p + 4)) ** 2 + (L(p) - L(p + 4 * N)) ** 2; }
      E.push(e); }
    out.push([iso, E]); }
  return out; }"""
# заставка по шагам: все пины «приземляются» одновременно 30 кадров (pinIntro с посадкой каждого пина в t 0, длительность 30);
# считаем холсты, созданные из flagPin (по стеку вызова), и время render()
INTRO = """async () => { const g = _dbg.globe, fr = () => new Promise(r => requestAnimationFrame(r));
  if (!window.__ceOn) { window.__ceOn = 1; window.__fmade = 0; const ce = Document.prototype.createElement;
    Document.prototype.createElement = function (t, ...a) { if (String(t).toLowerCase() === 'canvas' && /flagPin/.test(new Error().stack || '')) window.__fmade++; return ce.call(this, t, ...a); }; }
  const pins = g.pins.filter(p => p.lon != null);
  window.__fd = []; window.__spy = true; let n = window.__rc; for (let i = 0; i < 200 && window.__rc < n + 1; i++) { g.dirty = true; await fr(); } window.__spy = false;
  const flags = window.__fd.length;
  window.__fmade = 0; const r0 = g.render, T = [];
  g.render = function (...a) { const t = performance.now(); const r = r0.apply(this, a); T.push(performance.now() - t); return r; };
  g.pinIntro = { t: 0, lands: pins.map(p => ({ lon: p.lon, lat: p.lat, t: 0, country: p.country })), dur: 30, R: g.R };
  for (let i = 1; i <= 30; i++) { g.pinIntro.t = i - 0.5; n = window.__rc; for (let j = 0; j < 200 && window.__rc < n + 1; j++) { g.dirty = true; await fr(); } }
  g.pinIntro = null; g.render = r0; g.dirty = true; await fr(); await fr();
  const s = [...T].sort((a, b) => a - b);
  return { made: window.__fmade, flags, frames: T.length, med: s[s.length >> 1] || 0, max: s[s.length - 1] || 0 }; }"""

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

# кадр: камера (или null — как есть), ждём две перерисовки; слой отметок: одиночные страны и группы (кластеры с составом)
FRAME = """async ([lon, lat, k, busy]) => { const g = _dbg.globe;
  if (lon != null) { g.lon0 = lon; g.lat0 = lat; g.k = k; }
  g.interacting = busy; g.dirty = true;
  const n0 = window.__rc; for (let i = 0; i < 400 && (window.__rc < n0 + 2 || (!busy && g.moving)); i++) { g.dirty = true; await new Promise(r => setTimeout(r, 16)); }
  if (!busy) { for (let i = 0; i < 120 && (g.moving || (g._grpFrom && g._grpFrom.size) || (g._grpBorn && g._grpBorn.size)); i++) await new Promise(r => setTimeout(r, 16));
    const n1 = window.__rc; g.dirty = true; for (let i = 0; i < 100 && window.__rc < n1 + 1; i++) await new Promise(r => setTimeout(r, 16)); }
  const D = g._drawnPins || [];
  return { lon: g.lon0, lat: g.lat0, k: g.k, R: g.R, cx: g.cx, cy: g.cy, map: !!g.mapMode, curv: g.curv,
    drops: D.filter(d => d.pin && d.pin.kind === 'drop' && !d.pin.fan && !d.pin.edge).map(d => [d.pin.country, d.pin.sx ?? d.x, d.pin.sy ?? d.y]),
    groups: D.filter(d => d.pin && d.pin.kind === 'cluster').map(d => [d.x, d.y, d.rr, d.pin.members.map(m => m.country)]) }; }"""
SETTLE = """async () => { const g = _dbg.globe; g.interacting = false; for (let i = 0; i < 300 && (g.moving || g.dirty || _dbg.anim); i++) await new Promise(r => setTimeout(r, 30));
  const n = window.__rc; for (let i = 0; i < 20 && window.__rc === n; i++) { g.dirty = true; await new Promise(r => setTimeout(r, 30)); } }"""
# щипок двумя пальцами (как tests/ui_pinch_lines.py); каждый кадр — состав групп из слоя отметок; после отпускания — до завершения инерции и 220 мс анимации
PINCH = """async ([f, dur]) => { const g = _dbg.globe, cv = document.getElementById('globe');
  const synth = (type, id, x, y, primary) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: !!primary, pointerType: 'touch', bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const sig = () => (g._drawnPins || []).filter(d => d.pin && d.pin.kind === 'cluster').map(d => d.pin.members.map(m => m.country).sort().join(',')).sort().join(' | ');
  const d0 = f > 1 ? 40 : 160, d1 = d0 * f, x = g.cx, y = g.cy, t0 = performance.now(), during = [], after = [];
  synth('pointerdown', 11, x - d0, y, true); synth('pointerdown', 12, x + d0, y, false);
  for (;;) { const t = await frame(); const p = Math.min(1, (t - t0) / dur), d = d0 * Math.pow(d1 / d0, p);
    synth('pointermove', 11, x - d, y, true); synth('pointermove', 12, x + d, y, false); during.push([g.k, sig(), !!g.interacting]); if (p >= 1) break; }
  await frame(); const releaseK = g.k; synth('pointerup', 11, x - d1, y, true); synth('pointerup', 12, x + d1, y, false);
  const end = performance.now() + 5000; let stationary = null;
  while (performance.now() < end) { const t = await frame(); after.push([g.k, sig(), g._grpFrom ? g._grpFrom.size : 0]);
    if (!g.interacting && !g.moving) { stationary ??= t; if (t - stationary >= 300) break; } else stationary = null; }
  return { during, after, releaseK, k: g.k, settled: stationary !== null && performance.now() - stationary >= 300 }; }"""

def img_of(png): return Image.open(io.BytesIO(png)).convert('RGB')
def px(img, x, y):
    # средний цвет 2×2 пикселей снимка @2x в точке (x, y) pt
    xs, ys = int(round(2 * x)) - 1, int(round(2 * y)) - 1
    c = [img.getpixel((xs + i, ys + j)) for i in (0, 1) for j in (0, 1)]
    return tuple(sum(v[q] for v in c) / 4 for q in range(3))
near = lambda c, ref, tol: all(abs(c[q] - ref[q]) <= tol for q in range(3))
white = lambda c: min(c) >= 215
dark = lambda c: max(c) <= 70
DIRS = [(math.cos(a * math.pi / 4), math.sin(a * math.pi / 4)) for a in range(8)]
def px1(img, x, y): return img.getpixel((int(2 * x), int(2 * y)))   # один пиксель снимка @2x (тонкое кольцо ≈ 1,5 px)
def ring_white(img, x, y, r0, r1, step=0.25, one=False):
    # в каждом из 8 направлений между r0 и r1 pt есть почти белая точка
    miss = []
    for dx, dy in DIRS:
        rr, ok = r0, False
        while rr <= r1 and not ok: ok = white((px1 if one else px)(img, x + dx * rr, y + dy * rr)); rr += step
        if not ok: miss.append((round(dx, 1), round(dy, 1)))
    return miss

async def page(b, shape, data=None, grp=None, vw=None, dsf=2):
    vw = vw or (W, H)
    ctx = await b.new_context(viewport={'width': vw[0], 'height': vw[1]}, device_scale_factor=dsf, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(init(shape, data, grp))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    await ready(pg)
    return ctx, pg, errs

async def ready(pg):
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && !document.getElementById('splash') && !_dbg.sheet.animating && _dbg.globe.pins.length > 0 && _dbg.globe.dropMode")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("(() => { const g = _dbg.globe, r0 = g.render; window.__rc = 0; g.render = function (...a) { window.__rc++; return r0.apply(this, a); }; })()")
    await pg.evaluate("_dbg.ui.touched = true")   # самовращение до первого касания снято — как после касания пальцем
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting && !_dbg.globe.moving", timeout=20000)
    await asyncio.sleep(1)

def capital(iso): return next(p for p in PINS if p[1] == iso)
def cid(iso): return capital(iso)[0]
ISO = {p[0]: p[1] for p in PINS}

def coverage(f, tag, bad, margin=40):
    # каждая страна на видимой стороне (z > 0,15) и на экране с запасом — в слое: отметкой или в группе (или точкой на точке, v90)
    drops = {c: (x, y) for c, x, y in f['drops']}
    inG = {c for g in f['groups'] for c in g[3]}
    for c, iso, lon, lat in PINS:
        x, y, z = proj(f, lon, lat)
        if z <= 0.15 or not (margin < x < W - margin and margin < y < H - margin): continue
        if c in drops or c in inG: continue
        if any(math.hypot(dx - x, dy - y) < 8 for dx, dy in drops.values()): continue
        bad.append(f'{tag}: нет {iso}')

async def run(p):
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx, pg, errs = await page(b, 'flag')
    v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
    chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)

    # ——— 3) v354: «Группировать отметки» — блок шторки «Оформление» под «Пинами»; в «Профиле» строки нет. v344 — на чистом
    # профиле включено (записи в localStorage нет)
    await pg.evaluate("_dbg.openTab('profile')")
    await until(pg, "!!document.querySelector('.prof-rows')", timeout=10000); await asyncio.sleep(0.4)
    pr = await pg.evaluate("""(() => ({ sw: document.querySelectorAll('input[data-k="pin-group"]').length,
      text: [...document.querySelectorAll('.prof-rows')].map(e => e.textContent).join(' | ').replace(/\\u00A0/g, ' ') }))()""")
    chk('Профиль: строки и переключателя «Группировать отметки» нет (v354: только в «Оформлении»)', pr['sw'] == 0 and 'Группировать' not in pr['text'] and 'Оформление' in pr['text'], pr)
    await pg.evaluate("_dbg.openTab('countries')")
    await until(pg, "_dbg.globe.dropMode && !_dbg.anim", timeout=10000)
    await pg.evaluate("_dbg.openLook('style', { instant: true })")
    await until(pg, "!!document.querySelector('.modal.look input[data-k=\"pin-group\"]')", timeout=10000); await asyncio.sleep(0.6)
    await pg.evaluate("document.querySelector('.modal.look .lk-pins').scrollIntoView({ block: 'center' })"); await asyncio.sleep(0.4)
    # W-191 (Роман 20.12, вариант B): переключатель — строкой «Группировать близкие» внутри карточки «Пины», под заголовком и над плитками
    # форм; отдельной карточки нет. Всё — по отрисовке: прямоугольники видимых частей и что лежит под точкой касания (elementFromPoint)
    GSTAT = """(() => { const sws = [...document.querySelectorAll('.modal.look input[data-k="pin-group"]')], i = sws[0];
      const pins = document.querySelector('.modal.look .lk-pins'), hd = pins && pins.querySelector('.lk-hd'), shp = pins && pins.querySelector('.shape-line');
      const row = i && i.closest('label'), blk = i && i.closest('.lk-blk');
      const R = e => e ? e.getBoundingClientRect() : null, ri = R(i), rr = R(row), rp = R(pins), rh = R(hd), rs = R(shp);
      const lbl = row && row.querySelector('.t'), rl = R(lbl);
      const hit = (x, y) => { const e = document.elementFromPoint(x, y); return !!(e && row && (e === row || row.contains(e))); };
      // точки касания: середина подписи, середина тумблера, верх и низ строки (на 1 px внутрь) по середине ширины
      const hits = rr ? [hit(rl.left + rl.width / 2, rl.top + rl.height / 2), hit(ri.left + ri.width / 2, ri.top + ri.height / 2), hit(rr.left + rr.width / 2, rr.top + 1), hit(rr.left + rr.width / 2, rr.bottom - 1)] : [];
      const cards = [...document.querySelectorAll('.modal.look .lk-body > .lk-blk')].map(b => (b.querySelector('.lk-hd .t') || {}).textContent || b.className);
      const sh = [...document.querySelectorAll('.modal.look .shp')].map(b => b.dataset.k);
      return { n: sws.length, on: i && i.checked, ls: localStorage.getItem('world-pin-group'), inPins: !!(blk && blk === pins), label: lbl ? lbl.textContent.replace(/\\u00A0/g, ' ') : null,
        rowIn: !!(rr && rr.left >= rp.left + 11.5 && rr.right <= rp.right - 11.5 && rr.top >= rp.top && rr.bottom <= rp.bottom),
        swIn: !!(ri && Math.abs(rp.right - ri.right - 12) <= 1 && ri.top >= rp.top && ri.bottom <= rp.bottom),
        below: !!(rr && rh && rr.top >= rh.bottom - 0.5 && ri.top - rh.bottom >= 11), above: !!(rr && rs && rr.bottom <= rs.top + 0.5 && rs.top - ri.bottom >= 11),
        gapTop: rh && ri ? +(ri.top - rh.bottom).toFixed(1) : null, gapBot: rs && ri ? +(rs.top - ri.bottom).toFixed(1) : null,
        rowH: rr ? +rr.height.toFixed(1) : 0, rowW: rr ? +rr.width.toFixed(1) : 0, hits, cards, shapes: sh }; })()"""
    st = await pg.evaluate(GSTAT)
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'style.png'))
    chk('«Оформление» → «Пины»: один переключатель группировки, он внутри карточки «Пины» в строке «Группировать близкие»', st['n'] == 1 and st['inPins'] and st['label'] == 'Группировать близкие', st)
    chk('«Оформление»: отдельной карточки «Группировать отметки» нет', not any('Группировать' in c for c in st['cards']), st['cards'])
    chk(f'«Пины»: строка ниже заголовка и выше плиток форм, тумблер справа на отступе 12 (до шапки {st["gapTop"]}, до плиток {st["gapBot"]})', st['rowIn'] and st['swIn'] and st['below'] and st['above'], st)
    chk(f'«Пины»: вся строка — зона касания ≥ 44 pt (высота {st["rowH"]}, ширина {st["rowW"]}), касание по подписи, тумблеру, верху и низу строки попадает в неё', st['rowH'] >= 44 and st['rowW'] >= 200 and st['hits'] == [True] * 4, st)
    chk('«Оформление»: на чистом профиле группировка включена (v344, Роман 19.12), в localStorage ничего не записано', st['on'] is True and st['ls'] is None, st)
    chk('«Оформление» → «Пины»: ровно 4 вида — круг с точкой, капля, булавка, круг со страной (v354)', st['shapes'] == ['shape:circle', 'shape:drop', 'shape:pin', 'shape:flag'], st['shapes'])
    clip = []   # ничего не обрезано на узких экранах
    for vw, vh in ((320, 568), (375, 667), (390, 844)):
        await pg.set_viewport_size({'width': vw, 'height': vh}); await asyncio.sleep(0.4)
        c = await pg.evaluate("""(() => { const blk = document.querySelector('.modal.look .lk-pins'), rr = blk.getBoundingClientRect(), row = blk.querySelector('.lk-grp-row');
          if (!row) return ['строки нет']; const w = row.querySelector('input').getBoundingClientRect(), t = row.querySelector('.t'), rt = t.getBoundingClientRect();
          return (t.scrollWidth > t.clientWidth + 0.5 || rt.height > 21 || rt.right > w.left ? [t.textContent] : []).concat(w.right > rr.right - 11.5 ? ['переключатель'] : []); })()""")
        if c: clip.append(f'{vw}×{vh}: {c}')
    await pg.set_viewport_size({'width': W, 'height': H}); await asyncio.sleep(0.3)
    chk('«Пины»: на 320×568, 375×667, 390×844 подпись «Группировать близкие» в одну строку, не обрезана, тумблер на месте', not clip, clip)
    await pg.evaluate("_dbg.openLook('style')")   # повторный вызов закрывает шторку
    await until(pg, "!document.querySelector('.modal.look')", timeout=5000)
    await until(pg, "_dbg.globe.dropMode && !_dbg.anim", timeout=10000)
    await pg.evaluate(SETTLE)

    # ——— 4) общий вид на чистом профиле (ничего не нажимали): Европа в группах — группировка включена по умолчанию (v344);
    # ничего не потерялось, значок с числом по пикселям
    f = await pg.evaluate(FRAME, [20, 45, 1, False])
    # снимок — после проявления групп (0,85 → 1 за 220 мс): иначе пиксели значка иногда снимались на середине анимации (1 из 3 прогонов)
    await pg.evaluate(SETTLE); f = await pg.evaluate(FRAME, [None, None, None, False])
    chk('чистый профиль: настройка не записана, а группы на «Странах» нарисованы (v344: по умолчанию включено)', await pg.evaluate("localStorage.getItem('world-pin-group')") is None and len(f['groups']) > 0, f['groups'])
    shot = await pg.screenshot()
    if OUT: open(os.path.join(OUT, 'groups.png'), 'wb').write(shot)
    eu = {cid(i) for i in EU}
    big = [g for g in f['groups'] if len(g[3]) >= 3]
    chk(f'общий вид: близкие страны Европы слились в группы ({[len(g[3]) for g in f["groups"]]})', any(len(set(g[3]) & eu) >= 3 for g in f['groups']), f['groups'])
    bad = []; coverage(f, 'общий вид', bad)
    n_in = sum(len(g[3]) for g in f['groups']); dup = len({c for g in f['groups'] for c in g[3]} & {d[0] for d in f['drops']})
    chk(f'общий вид: в группах {n_in} стран + {len(f["drops"])} отдельно — ни одна не потерялась и не нарисована дважды', not bad and dup == 0, [bad, dup])
    if big:
        im = img_of(shot); g = big[0]; gx, gy = g[0], g[1]
        R0 = max(10, 12.5 * S) if len(g[3]) < 10 else max(11.5, 14 * S)
        inner = [px(im, gx + dx, gy + dy) for dx in (-3, -1.5, 0, 1.5, 3) for dy in (-4, -2, 0, 2, 4)]
        nw, nd = sum(1 for c in inner if white(c)), sum(1 for c in inner if dark(c))
        chk(f'значок группы ({len(g[3])}): внутри ночь и белые цифры ({nd} тёмных, {nw} белых точек из {len(inner)})', nw >= 3 and nd >= 5, [nw, nd])
        ring = [px(im, gx + dx * (R0 + 0.6 + 0.6 * S), gy + dy * (R0 + 0.6 + 0.6 * S)) for dx, dy in DIRS]
        chk('значок группы: белое кольцо во всех 8 направлениях', all(white(c) for c in ring), ring)
        side = [px(im, gx + dx * (R0 - 1.5), gy + dy * (R0 - 1.5)) for dx, dy in DIRS]
        chk('значок группы: у кольца внутри — ночь', all(dark(c) for c in side), side)

    # ——— 5) щипок 1 → 5 над Европой: в жесте группы держатся, после — расходятся; щипок обратно — собираются
    await pg.evaluate(FRAME, [16, 48, 1, False]); await pg.evaluate(SETTLE)
    f0 = await pg.evaluate(FRAME, [None, None, None, False])
    sig0 = ' | '.join(sorted(','.join(sorted(g[3])) for g in f0['groups']))
    r = await pg.evaluate(PINCH, [5, 900])
    dur = [d for d in r['during'] if d[2]]
    # группа, ушедшая за край экрана, из слоя пропадает — это не смена состава; новых и перестроенных групп в жесте быть не должно
    G0 = set(sig0.split(' | '))
    chg = [d for d in dur if not set(filter(None, d[1].split(' | '))) <= G0]
    chk(f'щипок 1→5 дошёл (k {r["releaseK"]:.2f} при отпускании), в жесте {len(dur)} кадров', abs(math.log(r['releaseK'] / 5)) < 0.2 and len(dur) >= 5, r['releaseK'])
    chk('в щипке состав групп не меняется (группа едет с географией, v260), и на k > 2 в жесте группы ещё на экране', sig0 and not chg and any(d[1] for d in dur if d[0] > 2), [chg[:3], [d[:2] for d in dur]])
    chk('инерция щипка и анимация групп завершились за 5 с', r['settled'], r['k'])
    flew = max(a[2] for a in r['after'])
    chk(f'после отпускания флаги разлетаются из центра группы (в полёте до {flew} флагов)', flew >= 2, r['after'][:6])
    await pg.evaluate(SETTLE)
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'pinch-out.png'))
    f1 = await pg.evaluate(FRAME, [None, None, None, False])
    vis_eu = [c for c, iso, lon, lat in PINS if iso in EU and (lambda q: q[2] > 0.15 and 12 < q[0] < W - 12 and 12 < q[1] < H - 12)(proj(f1, lon, lat))]
    ingrp = [ISO[c] for g in f1['groups'] for c in g[3] if c in vis_eu]
    drawn = {d[0] for d in f1['drops']}
    chk(f'после щипка k {f1["k"]:.1f}: страны Европы на экране ({len(vis_eu)}) — каждая своим флагом, в группах никого', len(vis_eu) >= 4 and not ingrp and all(c in drawn for c in vis_eu), [ingrp, [ISO[c] for c in vis_eu if c not in drawn]])
    r2 = await pg.evaluate(PINCH, [0.2, 900])
    await pg.evaluate(SETTLE)
    f2 = await pg.evaluate(FRAME, [None, None, None, False])
    chk(f'щипок обратно (k {f2["k"]:.2f}): группы собрались снова', any(len(g[3]) >= 3 for g in f2['groups']), f2['groups'])
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'pinch-back.png'))
    g = max(f2['groups'], key=lambda g: len(g[3]), default=None)
    if g:
        k0 = f2['k']
        await pg.touchscreen.tap(g[0], g[1])
        try:
            await until(pg, f"_dbg.globe.k > {k0} * 1.5", timeout=6000); kk = await pg.evaluate("_dbg.globe.k")
        except TimeoutError: kk = await pg.evaluate("_dbg.globe.k")
        chk(f'тап по группе приближает (k {k0:.2f} → {kk:.2f})', kk > k0 * 1.5, kk)
        await pg.evaluate(SETTLE)

    # ——— 6) v326 с группировкой: полный оборот, в жесте и в покое — ни одна страна не пропадает
    bad, frames = [], 0
    for i in range(18):
        lon = -180 + 20 * i
        for busy in (True, False):
            f = await pg.evaluate(FRAME, [lon, 35, 1, busy]); frames += 1
            if f['map'] or f['curv'] < 1: bad.append(f'lon {lon}: не шар'); continue
            coverage(f, f'lon {lon} {"жест" if busy else "покой"}', bad)
    chk(f'с группами полный оборот ({frames} кадров): каждая страна на видимой стороне — флагом или в группе', not bad, f'{len(bad)}: ' + '; '.join(bad[:10]))

    # ——— 3б) переключатель остаётся (v354 — в «Оформлении»): выключаем — групп нет (как v76/v326), '0' переживает перезагрузку; включаем снова
    async def open_style():
        await pg.evaluate("_dbg.openLook('style', { instant: true })")
        await until(pg, "!!document.querySelector('.modal.look input[data-k=\"pin-group\"]')", timeout=10000); await asyncio.sleep(0.4)
    async def close_style():
        await pg.evaluate("_dbg.openLook('style')")
        await until(pg, "!document.querySelector('.modal.look')", timeout=5000)
        await until(pg, "_dbg.globe.dropMode && !_dbg.anim", timeout=10000)
        await pg.evaluate(SETTLE)
    async def toggle(where='switch'):
        await open_style()
        # W-191: 'label' — касание по подписи «Группировать близкие» слева (нажимается вся строка), 'switch' — по самому тумблеру
        sw = pg.locator('.modal.look input[data-k="pin-group"]' if where == 'switch' else '.modal.look .lk-pins .lk-grp-row .t')
        await sw.scroll_into_view_if_needed(); await asyncio.sleep(0.3)
        bb = await sw.bounding_box()
        await pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)   # касание пальцем
        await asyncio.sleep(0.3)
        st = await pg.evaluate("(() => { const i = document.querySelector('.modal.look input[data-k=\"pin-group\"]'); return [i.checked, localStorage.getItem('world-pin-group'), i.closest('.lk-blk').className]; })()")
        await close_style()
        return st
    st = await toggle('label')
    chk('«Пины»: касание по подписи «Группировать близкие» выключает группировку и запоминает выбор (\'0\')', st[:2] == [False, '0'] and 'lk-pins' in st[2], st)
    f = await pg.evaluate(FRAME, [20, 45, 1, False])
    chk('выключено: на общем виде групп нет — каждая страна своей отметкой (как v76/v326)', not f['groups'] and len(f['drops']) >= 10, [f['groups'], len(f['drops'])])

    # ——— 1) «Круг со страной» (v354): флаг Германии целиком, без тёмной точки в центре; Европа k 2,4, группировка выключена
    f = await pg.evaluate(FRAME, [15, 50, 2.4, False])
    de = next((d for d in f['drops'] if d[0] == cid('DE')), None)
    chk('флаг Германии нарисован', de is not None, f['drops'])
    if de:
        shot = await pg.screenshot()
        if OUT: open(os.path.join(OUT, 'flag.png'), 'wb').write(shot)
        im = img_of(shot)
        cs = [px(im, de[1] + dx, de[2] + dy) for dx, dy in ((0, 0), (-1.5, 0), (1.5, 0), (0, -0.8), (0, 0.8))]
        chk(f'круг со страной: в центре флага красная полоса Германии, тёмной точки нет ({[tuple(round(q) for q in c) for c in cs]}; v344 — ночное ядро)',
            all(c[0] >= 150 and c[1] <= 90 and c[2] <= 90 for c in cs) and not any(dark(c) or white(c) for c in cs), cs)
        miss = ring_white(im, de[1], de[2], 7.2, 10.5)
        chk('круг со страной: вокруг флага белое кольцо во всех 8 направлениях', not miss, miss)

    await pg.reload(); await ready(pg)
    f = await pg.evaluate(FRAME, [20, 45, 1, False])
    await open_style()
    on = await pg.evaluate("document.querySelector('.modal.look input[data-k=\"pin-group\"]').checked")
    await close_style()
    chk('после перезагрузки выбор «выкл.» сохранён: переключатель выключен, групп нет', on is False and not f['groups'], [on, f['groups']])
    st = await toggle()
    f = await pg.evaluate(FRAME, [20, 45, 1, False])
    chk('«Оформление»: включили снова — \'1\', группы на общем виде вернулись', st[:2] == [True, '1'] and len(f['groups']) > 0, [st, f['groups']])
    e1 = list(errs)
    await ctx.close()

    # ——— 2) v354: «Круг с точкой», «Капля», «Булавка» и сохранённая «Капля с флагом» (→ булавка) — по отрисовке Германии,
    # Европа k 2,4, группировка выключена (смотрим саму отметку). Размеры — js/globe.js: круг mr = 10·S, точка 0,45·mr; капля —
    # головка 10·S на 18·S выше острия; булавка (v355, вариант C без блика) — головка 5·S на 16·S выше острия, тонкий тёмный кант
    # 1,1·S, белого кольца и белого блика нет, игла к острию
    for shape in ('circle', 'drop', 'pin', 'dropflag'):
        ctx, pg, errs = await page(b, shape, grp=False)
        await pg.evaluate(FRAME, [15, 50, 2.4, False]); await pg.evaluate(SETTLE)
        f = await pg.evaluate(FRAME, [None, None, None, False])
        _, _, lon, lat = capital('DE'); x, y, z = proj(f, lon, lat)
        chk(f'{shape}: отметка Германии нарисована', cid('DE') in {d[0] for d in f['drops']}, f['drops'])
        shot = await pg.screenshot()
        if OUT: open(os.path.join(OUT, f'shape-{shape}.png'), 'wb').write(shot)
        im = img_of(shot); T = lambda c: tuple(round(q) for q in c)
        if shape == 'circle':
            mr = 10 * S
            core = [px(im, x, y)] + [px(im, x + dx * 1.8, y + dy * 1.8) for dx, dy in DIRS]
            chk(f'круг с точкой: жирная тёмная точка — тёмное в центре и в 1,8 pt от него во всех 8 направлениях ({[T(c) for c in core[:3]]})', all(dark(c) for c in core), core)
            miss = ring_white(im, x, y, 0.6 * mr, 0.95 * mr)
            chk('круг с точкой: вокруг точки светлое кольцо во всех 8 направлениях', not miss, miss)
        elif shape == 'drop':
            cy = y - 18 * S
            sides = [px(im, x + dx * 5.2, cy) for dx in (-1, 1)] + [px(im, x, cy - 5.2)]
            chk(f'капля: светлая головка слева, справа и сверху на 18s над остриём ({[T(c) for c in sides]})', all(white(c) for c in sides), sides)
            c0 = px(im, x, cy)
            chk(f'капля: в головке — точка, а не флаг и не светлое ({T(c0)})', not white(c0) and not (c0[0] >= 150 and c0[1] <= 90 and c0[2] <= 90), c0)
        else:   # булавка и бывшая «капля с флагом»
            hr, cy = 5 * S, y - 16 * S
            if shape == 'dropflag':
                await pg.evaluate("_dbg.openLook('style', { instant: true })")
                await until(pg, "!!document.querySelector('.modal.look .shp')", timeout=10000)
                on = await pg.evaluate("[...document.querySelectorAll('.modal.look .shp.on')].map(b => b.dataset.k)")
                chk(f'сохранённая «Капля с флагом» → в «Оформлении» выбрана «Булавка» ({on})', on == ['shape:pin'], on)
                await pg.evaluate("_dbg.openLook('style')"); await until(pg, "!document.querySelector('.modal.look')", timeout=5000)
            tag = 'капля с флагом → булавка' if shape == 'dropflag' else 'булавка'
            body = [px(im, x + 0.55 * hr, cy), px(im, x, cy + 0.55 * hr), px(im, x, cy)]
            chk(f'{tag}: головка цветом акцента — центр, справа и снизу, флага в ней нет ({[T(c) for c in body]})', all(near(c, ACCENT, 45) for c in body), body)
            # v355 (Роман 20.12: «Булавка вариант C. Только мне не нужен белый блик внутри удали его»): кольца нет — ни в одном из 8
            # направлений от края шара до края канта нет почти белого; кант тёмный хотя бы в 6 направлениях из 8
            ringw = [d for d in DIRS if any(white(px1(im, x + d[0] * r, cy + d[1] * r)) for r in [hr - 0.2 + 0.1 * i for i in range(int((1.1 * S + 0.6) / 0.1) + 1)])]
            chk(f'{tag}: вокруг головки нет белого кольца (8 направлений)', not ringw, [(round(a, 1), round(c, 1)) for a, c in ringw])
            rimd = sum(any(dark(px1(im, x + dx * r, cy + dy * r)) for r in [hr + 0.1 * i for i in range(int((1.1 * S + 0.3) / 0.1) + 1)]) for dx, dy in DIRS)
            chk(f'{tag}: головка в тонком тёмном канте ({rimd} из 8 направлений)', rimd >= 6, rimd)
            # блика нет: внутри головки (до 0,8 радиуса) ни одного почти белого пикселя снимка @2x
            r2 = 0.8 * hr * 2; inner = [im.getpixel((i, j)) for i in range(int(2 * x - r2), int(2 * x + r2) + 1) for j in range(int(2 * cy - r2), int(2 * cy + r2) + 1) if (i - 2 * x) ** 2 + (j - 2 * cy) ** 2 <= r2 * r2]
            hot = [c for c in inner if min(c) >= 200]
            chk(f'{tag}: в головке нет белого блика — почти белых пикселей {len(hot)} из {len(inner)}', not hot and len(inner) > 20, hot[:5])
            needle = [max((px1(im, x + d, y - t) for d in (-0.5, 0, 0.5)), key=min) for t in (2.0, 3.0)]
            chk(f'{tag}: под головкой светлая игла к острию ({[T(c) for c in needle]})', all(min(c) >= 170 for c in needle), needle)
            wide = [px(im, x + dx * 3.2, y - 2.5) for dx in (-1, 1)]
            chk(f'{tag}: у иглы нет тела капли — в 3 pt по бокам не светлое и не белая кайма ({[T(c) for c in wide]})', not any(white(c) for c in wide), wide)
        e1 += errs
        await ctx.close()

    # ——— 8) скорость: 248 стран, с группами кадр в покое и кадры распада — не дольше 3× того же без групп (до правки: покой 87 мс против 3)
    pf = {}
    for grp in (False, True):
        ctx, pg, errs = await page(b, 'flag', MANY, grp)
        pf[grp] = await pg.evaluate(PERF); e1 += errs
        await ctx.close()
    a, g = pf[False], pf[True]
    chk(f'248 стран: с группами на общем виде есть группы ({g["ng"]}), без — нет ({a["ng"]})', g['ng'] >= 5 and a['ng'] == 0, [a, g])
    chk(f'248 стран: кадр в покое с группами {g["idle"]:.1f} мс ≤ 3 × без групп {a["idle"]:.1f} мс', g['idle'] <= 3 * max(a['idle'], 1), [a, g])
    chk(f'248 стран: кадры распада с группами (медиана {g["brk"]:.1f}, макс {g["brkMax"]:.1f} мс) ≤ 3 × без групп (медиана {a["brk"]:.1f} мс)', g['brk'] <= 3 * max(a['brk'], 1), [a, g])

    # ——— 9) v344 (приёмка 14/17: «Нидерланды и Бельгия налезали, значок „2“ касался Венгрии, Люксембург прятался стопкой»):
    # группы — по видимому краю отметок. Синтетика pins_many.json, 390×844 @2x, чистый профиль (группировка по умолчанию), k 2, 4, 6:
    # маска отметок по ПИКСЕЛЯМ — снимок с отметками минус снимок без них (g.noPins); видимый радиус каждой отметки и значка — медиана
    # по 8 направлениям; никакие две отметки или значки не налезают (расстояние центров ≥ сумме видимых радиусов − 0,5 pt); стопок
    # «+N» нет, и каждая страна на экране — своим флагом или в группе (никто не спрятан)
    VW = (390, 844)
    ctx, pg, errs = await page(b, 'flag', MANY, None, VW)
    ISOM = {c['id']: c['iso2'] for c in MANY['countries']}
    PINSM = [(c['id'], c['iso2'], CAP[c['iso2']][1], CAP[c['iso2']][0]) for c in MANY['countries'] if c['iso2'] in CAP]
    NOP = "async (v) => { const g = _dbg.globe; g.noPins = v; const n = window.__rc; for (let i = 0; i < 100 && window.__rc < n + 2; i++) { g.dirty = true; await new Promise(r => setTimeout(r, 16)); } }"
    def mask(a, b2):
        return ImageChops.difference(a, b2).convert('L').point(lambda v: 255 if v > 45 else 0)
    def vrad(m, x, y):
        rs = []
        for dx, dy in DIRS:
            t, last = 0.0, 0.0
            while t < 18:
                X, Y = int((x + dx * t) * 2), int((y + dy * t) * 2)
                if not (0 <= X < VW[0] * 2 and 0 <= Y < VW[1] * 2): break
                if m.getpixel((X, Y)): last = t
                elif last and t - last > 1.0: break
                t += 0.25
            rs.append(last)
        rs.sort(); return rs[len(rs) // 2]
    over, hid, stats = [], [], []
    for tag, cam in (('k2', [12, 50, 2]), ('k4', [8, 50, 4]), ('k4-hu', [18, 47.5, 4]), ('k6', [14, 45, 6])):
        await pg.evaluate(FRAME, cam + [False]); await pg.evaluate(SETTLE)
        f = await pg.evaluate(FRAME, [None, None, None, False])
        A = img_of(await pg.screenshot())
        await pg.evaluate(NOP, True); B = img_of(await pg.screenshot()); await pg.evaluate(NOP, False)
        if OUT: A.save(os.path.join(OUT, f'many-{tag}.png'))
        m = mask(A, B)
        inb = lambda x, y: 30 < x < VW[0] - 30 and 70 < y < VW[1] - 130
        it = [(ISOM.get(c, c), x, y) for c, x, y in f['drops'] if inb(x, y)] + [(f'G{len(g[3])}', g[0], g[1]) for g in f['groups'] if inb(g[0], g[1])]
        rr = [vrad(m, x, y) for _, x, y in it]
        for i in range(len(it)):
            for j in range(i + 1, len(it)):
                d = math.hypot(it[i][1] - it[j][1], it[i][2] - it[j][2])
                if d < rr[i] + rr[j] - 0.5: over.append(f'{tag}: {it[i][0]}–{it[j][0]} {d:.1f} < {rr[i]:.1f}+{rr[j]:.1f}')
        st = await pg.evaluate("(_dbg.globe._drawnPins || []).filter(d => d.pin && (d.pin.edge || d.pin.stack)).map(d => d.pin.country)")
        # известное ограничение, ждёт решения Романа: страна, открытая приближением, в группы не входит (как до v344) — её сосед может
        # уйти под неё стопкой «+N» или мини-точкой (Эстония под Финляндией, Ватикан под Италией на k 6). Исключены только стопка у открытой
        # страны и страны ближе 30 pt (радиус стопки) к ней; всё остальное проверяется как было
        opn = set(await pg.evaluate("_dbg.globe.dropGroups().filter(g => g.open && g.drop).map(g => g.pin.country)"))
        opP = [proj(f, lon, lat) for c, iso, lon, lat in PINSM if c in opn]
        nearOpen = lambda x, y: any(z0 > 0 and math.hypot(x - x0, y - y0) < 30 for x0, y0, z0 in opP)
        hid += [f'{tag}: стопка у {ISOM.get(c, c)}' for c in st if c not in opn]
        drops = {c for c, x, y in f['drops']}; inG = {c for g in f['groups'] for c in g[3]}
        for c, iso, lon, lat in PINSM:
            x, y, z = proj(f, lon, lat)
            if z > 0.15 and 40 < x < VW[0] - 40 and 70 < y < VW[1] - 130 and c not in drops and c not in inG and not (c not in opn and nearOpen(x, y)): hid.append(f'{tag}: нет {iso}')
        if opn: stats.append(f'{tag}: открыты приближением {sorted(ISOM.get(c, c) for c in opn)}')
        gs = [len(g[3]) for g in f['groups'] if inb(g[0], g[1])]
        stats.append(f'{tag} k{f["k"]:.0f}: на экране групп {len(gs)} {sorted(gs, reverse=True)}, одиночных {len(it) - len(gs)}, радиус флага {sorted(rr)[len(rr) // 2] if rr else "-"} pt')
    # 9б) v344 (повторная приёмка 14/17: «Италия + Ватикан — группа „2“ на любом приближении, флаг Италии пропадает»): на k 8 над
    # Италией страна открыта приближением и в группу не входит — флаг Италии нарисован отдельно (по пикселям), Италии нет ни в одной группе
    f = await pg.evaluate(FRAME, [12.5, 42.5, 8, False]); await pg.evaluate(SETTLE)
    f = await pg.evaluate(FRAME, [None, None, None, False])
    A = img_of(await pg.screenshot())
    await pg.evaluate(NOP, True); B = img_of(await pg.screenshot()); await pg.evaluate(NOP, False)
    if OUT: A.save(os.path.join(OUT, 'many-IT-k8.png'))
    itc = [c for c, iso in ISOM.items() if iso == 'IT'][0]
    itd = [(x, y) for c, x, y in f['drops'] if c == itc]; itg = [g[3] for g in f['groups'] if itc in g[3]]
    itr = vrad(mask(A, B), *itd[0]) if itd else 0
    stats.append(f'IT k{f["k"]:.0f}: флаг {itd[:1]}, видимый радиус {itr} pt, в группах {itg}')
    print('     ' + '; '.join(stats), flush=True)
    chk('248 стран, k 8 над Италией: флаг Италии виден отдельно (видимый радиус ≥ 8 pt), не в группе', bool(itd) and not itg and itr >= 8, [itd, itg, itr])
    chk('248 стран, 390×844, k 2/4/6: никакие две отметки или значки не налезают (по пикселям, видимые радиусы)', not over, f'{len(over)}: ' + '; '.join(over[:12]))
    chk('248 стран, k 2/4/6: стопок нет, каждая страна на экране — флагом или в группе', not hid, hid[:12])
    e1 += errs
    await ctx.close()

    # ——— 10) W-188 (Роман 20.12: «посмотри на пины ты уверен что он идеальные — мне кажется качество пинов не очень прям»)
    # 10а) «Круг со страной», @3x как iPhone: растр флага ставится на целые пиксели устройства и 1:1 (иначе флаг мутнеет до 22 %
    #      и «дышит» при вращении); резкость флага в позициях до и после сдвига камеры на 0,1° (и на полпикселя) — разброс ≤ 5 %
    ctx, pg, errs = await page(b, 'flag', grp=False, dsf=3)
    await pg.evaluate(SPY)
    fa = await pg.evaluate(FRAME, [15, 47, 4, False]); await pg.evaluate(SETTLE); fa = await pg.evaluate(FRAME, [None, None, None, False])
    dr = await pg.evaluate(SPYRUN)
    offg = [d for d in dr if abs(d[0] - round(d[0])) > 0.01 or abs(d[1] - round(d[1])) > 0.01 or abs(d[2] - d[3]) > 0.01]
    chk(f'10а: флаги @3x на целых пикселях устройства и 1:1 ({len(dr)} флагов в кадре)', len(dr) >= 5 and not offg, offg[:6])
    fb = await pg.evaluate(FRAME, [15.1, 47, 4, False]); await pg.evaluate(SETTLE); fb = await pg.evaluate(FRAME, [None, None, None, False])
    pa = {c: (x, y) for c, x, y in fa['drops']}; pb = {c: (x, y) for c, x, y in fb['drops']}
    fr = lambda v: v - math.floor(v)
    items = [[ISO[c], [[fr(pa[c][0]), fr(pa[c][1])], [fr(pb[c][0]), fr(pb[c][1])], [0, 0], [0.5 / 3, 0.5 / 3]]] for c in pa if c in pb and c in ISO][:8]
    sh = await pg.evaluate(SHARP, [items, 10 * S])
    var = {iso: round(100 * (max(E) - min(E)) / max(E), 1) for iso, E in sh}
    chk(f'10а: резкость флага при сдвиге камеры на 0,1° и на полпикселя меняется ≤ 5 % (разброс, %: {var})', len(var) >= 5 and max(var.values()) <= 5, var)
    # 10в) заставка: «приземление» (масштаб позы 0,6 → 1,04 за 30 кадров) не создаёт новый растр флага на каждый кадр —
    #      созданных холстов флагов не больше 2× числа флагов (до W-188: новый холст с shadowBlur на каждый флаг в каждом кадре)
    it = await pg.evaluate(INTRO)
    chk(f'10в: заставка, 30 кадров «приземления»: создано холстов флагов {it["made"]} ≤ 2 × {it["flags"]} флагов (кадр: медиана {it["med"]:.1f} мс, худший {it["max"]:.1f} мс)', it['flags'] >= 5 and it['made'] <= 2 * it['flags'], it)
    e1 += errs
    await ctx.close()
    # 10б) «Булавка» (и «Капля», «Круг с точкой»): мини-отметка страны, почти закрытой соседом, — своей формы; флаг есть только у
    #      «Круга со страной». 248 стран, Европа: ни одного растра флага в кадре, мини-отметки есть, в центре мини-булавки — головка акцентом
    for shape in ('pin', 'drop', 'circle'):
        ctx, pg, errs = await page(b, shape, MANY, grp=False)
        await pg.evaluate(SPY)
        nfl, nmini, npx, bad = 0, 0, 0, []
        for cam in ([14, 48, 6], [12, 50, 2], [8, 50, 4], [18, 47.5, 4]):
            await pg.evaluate(FRAME, cam + [False]); await pg.evaluate(SETTLE)
            dr = await pg.evaluate(SPYRUN); nfl += len(dr)
            mini = await pg.evaluate("(_dbg.globe._drawnPins || []).filter(d => d.rr === 7.5).map(d => [d.x, d.y])")
            tips = await pg.evaluate("(_dbg.globe._drawnPins || []).filter(d => d.pin && d.rr !== 7.5).map(d => [d.x, d.y])")
            nmini += len(mini)
            if shape == 'pin' and mini:
                im = img_of(await pg.screenshot())
                for x, y in mini:
                    # мини-отметка по определению почти закрыта соседом; по пикселям смотрим только те, на которые не легли головка
                    # или игла соседней булавки (остриё ближе 12 pt или головка — 16·S выше острия — ближе 9 pt)
                    if any(math.hypot(tx - x, ty - y) < 12 or math.hypot(tx - x, ty - 16 * S - y) < 9 for tx, ty in tips): continue
                    if 10 < x < W - 10 and 10 < y < H - 10:
                        npx += 1
                        cs = [px(im, x, y)] + [px(im, x + dx * 1.5, y + dy * 1.5) for dx, dy in DIRS[::2]]
                        # головка акцентом: все 5 точек в 1,5 pt от центра (у мини-флага там белое, синее и красное флага)
                        if not all(near(c, ACCENT, 40) for c in cs): bad.append([round(x), round(y), [tuple(round(q) for q in c) for c in cs]])
        chk(f'10б: «{shape}»: у мини-отметок ({nmini}) нет флагов — растров флага в кадрах {nfl}' + (f', открытые мини-булавки ({npx}) — головка акцентом' if shape == 'pin' else ''), nfl == 0 and (nmini >= 1 or shape == 'circle') and (npx >= 1 or shape != 'pin') and not bad, [nfl, nmini, npx, bad[:3]])   # у «Круга с точкой» закрытый сосед чаще уходит в стопку — мини может не быть
        e1 += errs
        await ctx.close()
    chk('ошибок страницы и консоли нет', not e1, e1)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
