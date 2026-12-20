# W-189 (Роман 20.12: «Кажется при увеличении Пины не попадают в круг - пины нельзя уменьшать»): белое кольцо выбора места
# (карточка «Сеул · Южная Корея · … от дома» на «Паспорте» вблизи, k > 25) охватывает пин страны каждой из 4 форм («Круг с точкой»,
# «Капля», «Булавка», «Круг со страной») и каждого размера (Маленький / Средний / Большой). Данные — синтетика
# tests/fixtures/pins_seoul.json (город Сеул стоит в столице — в его точке пин страны). 393×852, @2x. Всё — по отрисовке:
#   кадр A — как есть (пины, кольцо, карточка); B — без слоя пинов (?skip=pins: window.__bskip); D — без пинов и без кольца с карточкой
#   (globe.drawOver пустой); E — пины без кольца и карточки. Маска пина = E − D (связная часть у острия/центра: подпись мимо),
#   видимый с кольцом пин = A − B, маска кольца = почти белые пиксели B − D.
#   Кольцо находится лучами из центра пина: первый белый пиксель в 16 направлениях — внутренний край белого кольца.
# Проверки для каждой формы и размера:
#  1) тело пина целиком внутри кольца: каждый пиксель маски пина не дальше (внутренний радиус − 1,5 pt) от центра кольца;
#  2) зазор: сверху и снизу (по вертикали — у капли и булавки тело выше острия) и слева/справа — не меньше 1,5 pt; сверху и снизу
#     не больше 7,5 pt и отличаются не больше чем на 2 pt (кольцо по центру тела, не вокруг острия); слева и справа отличаются ≤ 1,5 pt;
#  3) пин не уменьшается: выбранный пин (E − D, k 30) не меньше того же пина без выбора на k 12 (карточки нет), и кольцо его
#     не закрывает (A − B не меньше E − D) — по ширине и высоте, допуск 0,5 pt;
#  4) ошибок страницы и консоли нет.
# Снимки (если задана SHOTS=<папка>): ring-<форма>-<размер>.png (крупно вокруг кольца).
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_pin_ring.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, math, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
W, H = 393, 852
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/pins_seoul.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
SEOUL = (126.978, 37.567)
SHAPES = [('circle', 'Круг с точкой'), ('drop', 'Капля'), ('pin', 'Булавка'), ('flag', 'Круг со страной')]
SIZES = [('s', 'Маленький'), ('m', 'Средний'), ('l', 'Большой')]
GAP_MIN, GAP_MAX, GAP_DV, GAP_DH, SHRINK = 1.5, 7.5, 2.0, 1.5, 0.5
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:400]}]'), flush=True)

INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); localStorage.setItem('world-pin-group', '0'); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# вид и камера; ждём покоя и двух новых кадров; card — ждём проявления карточки места (200 мс по времени, pK)
SET = """async ([shape, size, k, card]) => { const g = _dbg.globe, T = await import('/js/theme.js');
  T.setLook({ shape, pinSize: size }, { save: false });
  g.lon0 = %s; g.lat0 = %s; g.k = k; g.interacting = false; g.dirty = true;
  const wait = async (n) => { const n0 = window.__rc; for (let i = 0; i < 300 && (window.__rc < n0 + n || g.moving || _dbg.anim); i++) { g.dirty = true; await new Promise(r => setTimeout(r, 20)); } };
  await wait(2); if (card) { const t = performance.now(); while (performance.now() - t < 350) { g.dirty = true; await new Promise(r => setTimeout(r, 20)); } }
  await wait(2);
  return { k: g.k, cx: g.cx, cy: g.cy, card: !!g._card, pin: (g._drawnPins || []).filter(d => d.tip && d.pin.country === '410').map(d => d.tip)[0] || null }; }""" % SEOUL
# один кадр с выбранными слоями: pins — слой пинов, over — кольцо и карточка (globe.drawOver)
LAYERS = """async ([pins, over]) => { const g = _dbg.globe; if (!window.__over0) window.__over0 = g.drawOver;
  window.__bskip = pins ? null : new Set(['pins']); g.drawOver = over ? window.__over0 : () => {};
  const n0 = window.__rc; for (let i = 0; i < 200 && window.__rc < n0 + 2; i++) { g.dirty = true; await new Promise(r => requestAnimationFrame(r)); } }"""
RESTORE = "(() => { window.__bskip = null; if (window.__over0) _dbg.globe.drawOver = window.__over0; })()"

def diff_mask(a, b, thr):
    # пиксели, где снимки отличаются больше thr по любому каналу (@2x, координаты в пикселях снимка)
    pa, pb, w, h = a.load(), b.load(), a.size[0], a.size[1]
    return {(x, y) for y in range(h) for x in range(w) if max(abs(pa[x, y][i] - pb[x, y][i]) for i in range(3)) > thr}

async def shot(pg, clip, pins, over):
    await pg.evaluate(LAYERS, [pins, over])
    return Image.open(io.BytesIO(await pg.screenshot(clip=clip))).convert('RGB')

def blob(m, ax, ay):
    # связная (8 соседей) часть маски, ближайшая к точке привязки пина (ax, ay в px снимка): подпись города и прочее — мимо
    if not m: return set()
    seed = min(m, key=lambda q: (q[0] - ax) ** 2 + (q[1] - ay) ** 2)
    out, st = {seed}, [seed]
    while st:
        x, y = st.pop()
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q in m and q not in out: out.add(q); st.append(q)
    return out

def bbox(m):
    xs = [p[0] for p in m]; ys = [p[1] for p in m]
    return min(xs), min(ys), max(xs), max(ys)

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
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && _dbg.globe.pins.length > 0 && _dbg.globe.dropMode")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("(() => { const g = _dbg.globe, r0 = g.render; window.__rc = 0; g.render = function (...a) { window.__rc++; return r0.apply(this, a); }; })()")
    await pg.evaluate("_dbg.ui.touched = true")
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting && !_dbg.globe.moving", timeout=20000)
    v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
    chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)

    for shape, sname in SHAPES:
        for size, zname in SIZES:
            tag = f'«{sname}», {zname}'
            # без выбора: k 12 — карточки нет (она с k 25), тот же пин
            f0 = await pg.evaluate(SET, [shape, size, 12, False])
            if not f0['pin']:
                chk(f'{tag}: k 12 — пин страны у Сеула', False, f0); continue
            c0 = {'x': f0['pin'][0] - 45, 'y': f0['pin'][1] - 70, 'width': 90, 'height': 100}
            m0 = blob(diff_mask(await shot(pg, c0, True, True), await shot(pg, c0, False, True), 60), 90, 140)
            f = await pg.evaluate(SET, [shape, size, 30, True])
            if not f['card'] or not f['pin']:
                chk(f'{tag}: карточка места у Сеула и пин страны в его точке', False, f); continue
            ax, ay = f['pin'][0], f['pin'][1]
            clip = {'x': ax - 45, 'y': ay - 70, 'width': 90, 'height': 100}
            A = await shot(pg, clip, True, True); B = await shot(pg, clip, False, True)
            D = await shot(pg, clip, False, False); E = await shot(pg, clip, True, False)
            await pg.evaluate(RESTORE)
            # тело пина — из кадра без кольца (E − D): там, где кольцо легло бы на пин, A − B пин теряет
            pin = blob(diff_mask(E, D, 60), 90, 140); pinA = blob(diff_mask(A, B, 60), 90, 140)
            ringd = diff_mask(B, D, 30); pb = B.load()
            ring = {q for q in ringd if min(pb[q[0], q[1]]) >= 200}
            if OUT: A.save(os.path.join(OUT, f'ring-{shape}-{size}.png'))
            if not pin or not ring or not m0:
                chk(f'{tag}: пин и кольцо нарисованы', False, (len(pin), len(ring), len(m0))); continue
            x0, y0, x1, y1 = bbox(pin); pcx, pcy = (x0 + x1) / 2, (y0 + y1) / 2
            # лучи из центра тела пина до внутреннего края белого кольца (px снимка @2x)
            hit = {}
            for i in range(16):
                a = i * math.pi / 8; dx, dy = math.cos(a), math.sin(a)
                for r in range(1, 120):
                    q = (int(round(pcx + dx * r)), int(round(pcy + dy * r)))
                    if q in ring: hit[i] = (q[0], q[1]); break
            if len(hit) < 16:
                chk(f'{tag}: кольцо найдено во всех 16 направлениях', False, sorted(set(range(16)) - set(hit))); continue
            L, R, T, Bm = hit[8][0], hit[0][0], hit[12][1], hit[4][1]
            rcx, rcy = (L + R) / 2, (T + Bm) / 2
            rin = sum(math.hypot(hx - rcx, hy - rcy) for hx, hy in hit.values()) / 16
            far = max(math.hypot(px - rcx, py - rcy) for px, py in pin)
            gt, gb, gl, gr = (y0 - T) / 2, (Bm - y1) / 2, (x0 - L) / 2, (R - x1) / 2   # pt (снимок @2x)
            info = f'кольцо: центр ({rcx/2:.1f}, {rcy/2:.1f}) pt от рамки, внутр. радиус {rin/2:.1f}; тело пина {(x1-x0)/2:.1f}×{(y1-y0)/2:.1f} pt; зазоры сверху {gt:.1f}, снизу {gb:.1f}, слева {gl:.1f}, справа {gr:.1f}'
            chk(f'{tag}: тело пина целиком внутри кольца (дальняя точка {far/2:.1f} ≤ {rin/2 - GAP_MIN:.1f} pt)', far / 2 <= rin / 2 - GAP_MIN, info)
            chk(f'{tag}: зазор с каждой стороны ≥ {GAP_MIN}, сверху/снизу ≤ {GAP_MAX} и ровный (Δ верт ≤ {GAP_DV}, Δ гор ≤ {GAP_DH})',
                min(gt, gb, gl, gr) >= GAP_MIN and max(gt, gb) <= GAP_MAX and abs(gt - gb) <= GAP_DV and abs(gl - gr) <= GAP_DH, info)
            bw, bh = (x1 - x0) / 2, (y1 - y0) / 2
            e = bbox(pinA) if pinA else (0, 0, 0, 0); ew, eh = (e[2] - e[0]) / 2, (e[3] - e[1]) / 2
            z = bbox(m0); zw, zh = (z[2] - z[0]) / 2, (z[3] - z[1]) / 2
            chk(f'{tag}: пин при выборе не меньше, чем без выбора и не закрыт кольцом (выбран {bw:.1f}×{bh:.1f} pt, видно с кольцом {ew:.1f}×{eh:.1f}; k 12 без карточки {zw:.1f}×{zh:.1f})',
                bw >= zw - SHRINK and bh >= zh - SHRINK and ew >= bw - SHRINK and eh >= bh - SHRINK)
    chk('ошибок страницы и консоли нет', not errs, errs)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK'); sys.exit(0 if all(RES) else 1)
asyncio.run(main())
