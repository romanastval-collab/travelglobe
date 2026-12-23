# v328 (Роман: «Реки и границы в щипке — без отставания»): во время щипка линии слоя (границы стран, швы своих, крупные реки)
# в каждом кадре лежат там же, где шар, а после жеста подробные границы 1:10m собираются и проявляются без скачка, и кадры
# перестают рисоваться (покой). Данные — синтетические tests/fixtures/pins_seoul.json (27 стран, в том числе Европа).
# Проверяется на 393×852, камера над Европой (12° в. д., 50° с. ш.):
#  1) четыре щипка, как ?bench=1 (настоящие PointerEvent двумя пальцами, одно событие на кадр rAF, 900 мс): 1→4, 4→1, 4→16, 16→4.
#     В каждом кадре жеста и 40 кадрах после него (k ≥ 2,6, где границы видны полностью) — каждая эталонная точка границы на экране
#     лежит не дальше 2 px от линии, нарисованной в этом кадре (штрих слоя линий с непрозрачностью ≥ 0,3). Эталон — общие рёбра
#     соседних стран Natural Earth 1:10m (data/geo, клетки уровня 1, как у шара), середины рёбер; место на экране — независимая
#     ортографическая проекция в этом файле по камере кадра (lon0, lat0, R, cx, cy). Берутся только точки, где borders-hi (линии
#     общего вида) совпадает с 1:10m в пределах 0,01° (≈ 1 км): иначе разница — данные, а не отставание (Куршская коса, Сеута);
#  2) то же для крупных рек (ранг ≤ 2,5, рисуются с k 1,6) на k 2,6…8 (уровень клеток 1, геометрия та же, что у эталона);
#  3) после щипка 4→16: в течение 10 с подробные границы 1:10m собраны (detail._bdc) и нарисованы, сменяют borders-hi не скачком
#     (от последнего кадра без них до первого в полную силу — не меньше 150 мс и хотя бы один кадр между), и после этого слой
#     границ больше не просит кадров (g._fAgain из drawBorders; кадры ещё могут идти из-за догрузки полей — это печатается);
#     на v327 сборка начиналась заново каждый кадр и не заканчивалась: на k ≥ 5,5 шар рисовался без остановки;
#  4) время кадра в главном потоке (render, globe._msR) в кадрах щипка — не больше 50 мс. Долгие задачи (Performance API long tasks)
#     печатаются для сведения: в swiftshader их даёт программная видеокарта (50–170 мс на любой кадр), это недостоверно;
#  5) ошибок страницы и консоли нет.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_pinch_lines.py  — или весь набор: sh tests/run.sh
import asyncio, json, math, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
W, H = 393, 852
FX = json.load(open(os.path.join(ROOT, 'tests/fixtures/pins_seoul.json'), encoding='utf8'))
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:700]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask' }); } catch (e) {}
})();""" % json.dumps(json.dumps(FX['data'], ensure_ascii=False))
LON, LAT = 12, 50
TOL = 2          # px: линия и точка шара
A_MIN = 0.3      # штрих слабее — «линии нет»

# захват: каждый штрих Path2D на холсте #globe, сделанный слоем линий (detail.drawRivers: границы, швы, реки), с его непрозрачностью
# и источником (hi — borders-hi общего вида, 10m — клетки 1:10m, riv — реки); кадр — камера в момент рисования
HOOK = """(() => { const g = _dbg.globe, D = g.detail, proto = CanvasRenderingContext2D.prototype, st0 = proto.stroke;
  window.__cap = null; window.__src = 'riv'; window.__F = []; window.__on = false;
  proto.stroke = function (p) { if (window.__cap && p instanceof Path2D && this.canvas === g.canvas) window.__cap.push([p, this.globalAlpha, window.__src]); return st0.apply(this, arguments); };
  const wrap = (name, src) => { const f = D[name]; D[name] = function (...a) { const s0 = window.__src; window.__src = src; try { return f.apply(this, a); } finally { window.__src = s0; } }; };
  wrap('drawOwnSeams', 'hi'); wrap('drawBorders', '10m');
  // просит ли слой границ ещё кадр (g._fAgain) — отдельно от полей и подписей: флаг на время вызова сбрасывается и потом складывается
  const db = D.drawBorders; D.drawBorders = function (ctx, gg) { if (gg !== g) return db.apply(this, arguments); const b0 = gg._fAgain; gg._fAgain = false;
    try { return db.apply(this, arguments); } finally { window.__bAgain = !!gg._fAgain; gg._fAgain = b0 || gg._fAgain; } };
  const dr = D.drawRivers; D.drawRivers = function (ctx, gg, G) { if (gg !== g || !window.__on) return dr.call(this, ctx, gg, G); window.__cap = []; window.__bAgain = false;
    try { return dr.call(this, ctx, gg, G); } finally { window.__F.push({ t: performance.now(), ba: window.__bAgain, k: g.k, lon: g.lon0, lat: g.lat0, R: g.R, cx: g.cx, cy: g.cy, curv: g.curv, map: !!g.mapMode, paths: window.__cap }); window.__cap = null; } };
  const r0 = g.render; window.__rc = 0; g.render = function (...a) { window.__rc++; return r0.apply(this, a); };
})()"""
# щипок как в js/bench.js: два пальца у центра экрана, одно событие на кадр rAF; ms — время render (globe._msR) каждого кадра жеста
PINCH = """async ([f, dur]) => { const g = _dbg.globe, cv = document.getElementById('globe');
  const synth = (type, id, x, y, primary) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: !!primary, pointerType: 'touch', bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const d0 = f > 1 ? 40 : 160, d1 = d0 * f, x = g.cx, y = g.cy, t0 = performance.now(), ms = [];
  window.__F = []; window.__lt.length = 0; window.__on = true; let n = g._nR || 0;
  synth('pointerdown', 11, x - d0, y, true); synth('pointerdown', 12, x + d0, y, false);
  for (;;) { const t = await frame(); if ((g._nR || 0) !== n) { n = g._nR; ms.push(g._msR); }
    const p = Math.min(1, (t - t0) / dur), d = d0 * Math.pow(d1 / d0, p); synth('pointermove', 11, x - d, y, true); synth('pointermove', 12, x + d, y, false); if (p >= 1) break; }
  await frame(); synth('pointerup', 11, x - d1, y, true); synth('pointerup', 12, x + d1, y, false);
  const nG = window.__F.length, tEnd = performance.now(); for (let i = 0; i < 40; i++) await frame();
  (window.__RUNS || (window.__RUNS = [])).push(window.__F);
  return { run: window.__RUNS.length - 1, nG, tEnd, ms, lt: window.__lt.slice() }; }"""
# кадры прогона (вместе с кадрами после жеста, пока идёт захват) — камера, время и непрозрачность штрихов по источникам
FRAMES = """(ri) => window.__RUNS[ri].map(F => { const a = {}; for (const [, al, s] of F.paths) a[s] = Math.max(a[s] || 0, al);
  return { t: F.t, ba: F.ba, k: F.k, lon: F.lon, lat: F.lat, R: F.R, cx: F.cx, cy: F.cy, curv: F.curv, map: F.map, a }; })"""
# попадание: точка (x, y) в 2 px от штриха кадра i с непрозрачностью ≥ A_MIN (isPointInStroke, ширина 2·TOL)
HIT = """([ri, i, pts, srcs, amin, tol]) => { const F = window.__RUNS[ri][i], c = window.__hc || (window.__hc = document.createElement('canvas').getContext('2d'));
  c.setTransform(1, 0, 0, 1, 0, 0); c.lineWidth = 2 * tol; c.lineJoin = 'round'; c.lineCap = 'round';
  const P = F.paths.filter(([p, a, s]) => a >= amin && srcs.includes(s));
  return pts.map(([x, y]) => P.some(([p]) => c.isPointInStroke(p, x, y)) ? 1 : 0); }"""
# эталон (после щипков, чтобы клетки не грузились заранее): общие рёбра 1:10m (клетки уровня 1 вокруг Европы) — середины рёбер,
# только там, где borders-hi рядом (≤ 0,01°); крупные реки (ранг ≤ 2,5) тех же клеток, кроме рек из rivers-eu (рисуются отдельно)
REF = """async () => { const g = _dbg.globe, D = g.detail, L1 = D.idx.lod[1].cells, BOX = [-12, 33, 42, 68];
  const ids = Object.keys(L1).filter(k => { const b = L1[k]; return !(b[2] < BOX[0] || b[0] > BOX[2] || b[3] < BOX[1] || b[1] > BOX[3]); }).map(k => '1:' + k);
  ids.forEach(id => D.load(id));
  for (let i = 0; i < 400 && !ids.every(id => D.cells.has(id)); i++) await new Promise(r => setTimeout(r, 50));
  const cells = ids.map(id => D.cells.get(id));
  const ten = D.borderLines(cells, BOX);
  const it = D.borderLinesGen([{ c: [...g.hi.keys()].map(id => [id, g.hi.get(id)]) }], BOX, null, false); let q; do q = it.next(); while (!q.done); const hiL = q.value;   // как geo10.seamLinesAll: borders-hi — одна топология, без «близких» рёбер
  const GS = 0.05, grid = new Map(), key = (i, j) => i * 100000 + j;
  // обрывок borders-hi мельче 0,6 px на k 2,6 не рисуется и с линиями не связан (правило «пылинок» geo10.onScreen: R·sinRad ≥ 0,6) —
  // напр. одно ребро 4 км на Куршской косе; рядом с ним точку не берём
  const minSin = 0.6 / (2.6 * g.R / g.k);
  for (const l of hiL) { if (l.sinRad < minSin) continue; const f = l.flat; for (let i = 0; i + 3 < f.length; i += 2) { const s = [f[i], f[i + 1], f[i + 2], f[i + 3]];
    for (let a = Math.floor(Math.min(s[0], s[2]) / GS); a <= Math.floor(Math.max(s[0], s[2]) / GS); a++) for (let b = Math.floor(Math.min(s[1], s[3]) / GS); b <= Math.floor(Math.max(s[1], s[3]) / GS); b++) { const k = key(a, b); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } } }
  const nearHi = (x, y) => { const cs = Math.cos(y * Math.PI / 180); for (let a = Math.floor(x / GS) - 1; a <= Math.floor(x / GS) + 1; a++) for (let b = Math.floor(y / GS) - 1; b <= Math.floor(y / GS) + 1; b++) for (const s of grid.get(key(a, b)) || []) {
    const ax = (x - s[0]) * cs, ay = y - s[1], dx = (s[2] - s[0]) * cs, dy = s[3] - s[1], d2 = dx * dx + dy * dy, t = d2 > 0 ? Math.max(0, Math.min(1, (ax * dx + ay * dy) / d2)) : 0;
    if ((ax - t * dx) ** 2 + (ay - t * dy) ** 2 <= 0.01 * 0.01) return true; } return false; };
  const bd = []; let all = 0;
  for (const l of ten) { const f = l.flat; for (let i = 0; i + 3 < f.length; i += 2 * 5) { const x = (f[i] + f[i + 2]) / 2, y = (f[i + 1] + f[i + 3]) / 2; all++; if (nearHi(x, y)) bd.push([x, y]); } }
  const SKIP = new Set(['Нил', 'По', 'Рейн', 'Рона', 'Тибр']), rv = [];
  for (const cell of cells) for (const r of cell.riv) { if (r.mz > 2.5 || SKIP.has(r.name)) continue; const b = r.bbox; if (b[0] > 23 && b[2] < 37 && b[1] > 14 && b[3] < 32.5) continue;
    const f = r.flat; for (let i = 2; i + 3 < f.length; i += 2 * 4) rv.push([f[i], f[i + 1]]); }
  return { bd, all, rv }; }"""

def proj(cam, lon, lat):
    # независимая ортографическая проекция: камера смотрит на (lon0, lat0), экран = (cx + R·x, cy − R·y)
    l0, p0, l, p = map(math.radians, (cam['lon'], cam['lat'], lon, lat))
    dl = l - l0
    x = math.cos(p) * math.sin(dl)
    y = math.cos(p0) * math.sin(p) - math.sin(p0) * math.cos(p) * math.cos(dl)
    z = math.sin(p0) * math.sin(p) + math.cos(p0) * math.cos(p) * math.cos(dl)
    return cam['cx'] + cam['R'] * x, cam['cy'] - cam['R'] * y, z

def on_screen(cam, pts):
    out = []
    for lo, la in pts:
        x, y, z = proj(cam, lo, la)
        if z > 0.2 and 12 < x < W - 12 and 12 < y < H - 12: out.append([x, y])
    return out

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

async def settle(pg, timeout=8):
    # покой: за 0,6 с ни одного кадра (или вышло время — тогда False)
    for _ in range(int(timeout / 0.6)):
        n0 = await pg.evaluate('window.__rc'); await asyncio.sleep(0.6)
        if await pg.evaluate('window.__rc') == n0: return True
    return False

async def run(p):
    la = os.getloadavg()[0]
    if la > 2: print(f'loadavg {la:.1f} > 2 — машина занята, время кадров недостоверно', flush=True)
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
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && !document.getElementById('splash') && !_dbg.sheet.animating && window._fields && window._fields.ready && _dbg.globe.detail && _dbg.globe.detail.idx && _dbg.globe.hi")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate(HOOK)
    await pg.evaluate("_dbg.ui.touched = true")   # самовращение до первого касания снято — как после касания пальцем
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting", timeout=20000)
    # W-166: start the vector-path test once shared overview topology is ready; detailed tiles remain cold.
    await until(pg, "_dbg.globe._vbAll === true && _dbg.globe.detail._osc && _dbg.globe.detail._osc.hi === _dbg.globe.hi", timeout=60000)
    cams = []

    async def pinch(k0, f, name, rest=False):
        await pg.evaluate(f"(() => {{ const g = _dbg.globe; g.lon0 = {LON}; g.lat0 = {LAT}; g.k = {k0}; g.dirty = true; }})()")
        await settle(pg)
        r = await pg.evaluate(PINCH, [f, 900])
        r['rest'] = await settle(pg, timeout=10) if rest else None   # захват кадров идёт и здесь — до покоя
        r['st'] = await pg.evaluate("(() => { const g = _dbg.globe, C = g.detail._bdc; return { k: g.k, n: C ? C.lines.length : 0 }; })()")
        await pg.evaluate("window.__on = false")
        r['F'] = await pg.evaluate(FRAMES, r['run'])
        k1 = r['F'][r['nG'] - 1]['k'] if r['nG'] else None
        ms = sorted(r['ms'] or [0])
        print(f'  {name}: кадров жеста {r["nG"]}, после {len(r["F"]) - r["nG"]}, k {r["F"][0]["k"]:.2f} → {k1:.2f}; render мс p50 {ms[len(ms) // 2]:.1f} max {ms[-1]:.1f}; '
              f'long tasks > 50 мс: {sum(1 for d in r["lt"] if d > 50)} из {len(r["lt"])} (max {max(r["lt"] or [0]):.0f}) — swiftshader, недостоверно', flush=True)
        chk(f'{name}: щипок дошёл (k {k0} → {k0 * f:g})', k1 is not None and abs(math.log(k1 / (k0 * f))) < 0.15, k1)
        chk(f'{name}: время кадра в главном потоке (render) ≤ 50 мс в каждом кадре жеста', r['ms'] and max(r['ms']) <= 50, r['ms'])
        return r

    async def check_cover(r, name, ref, srcs, kmin, kmax, what):
        bad, n = [], 0
        for i, cam in enumerate(r['F']):
            if not (kmin <= cam['k'] < kmax) or cam['map'] or cam['curv'] < 1: continue
            sel = on_screen(cam, ref)
            if len(sel) < 10: continue
            h = await pg.evaluate(HIT, [r['run'], i, sel, srcs, A_MIN, TOL]); n += 1
            miss = [q for q, ok in zip(sel, h) if not ok]
            if miss: bad.append(f'кадр {i} ({"жест" if i < r["nG"] else "после"}, k {cam["k"]:.2f}): {len(miss)} из {len(sel)} точек без линии, напр. ({miss[0][0]:.0f}, {miss[0][1]:.0f})')
        chk(f'{name}: {what} — в каждом кадре ({n}) на месте шара (≤ {TOL} px)', n > 0 and not bad, f'{len(bad)} кадров: ' + '; '.join(bad[:6]))

    runs = [('щипок 1→4', await pinch(1, 4, 'щипок 1→4')), ('щипок 4→1', await pinch(4, 0.25, 'щипок 4→1')),
            ('щипок 4→16', await pinch(4, 4, 'щипок 4→16', rest=True)), ('щипок 16→4', await pinch(16, 0.25, 'щипок 16→4'))]
    # ——— 3) после щипка 4→16: подробные границы собраны, проявились плавно, кадры остановились
    r = runs[2][1]
    st = r['st']
    post = r['F'][r['nG']:]
    a10 = [(f['t'], f['a'].get('10m', 0)) for f in post]
    full = max([a for t, a in a10] or [0])
    i_full = next((i for i, (t, a) in enumerate(a10) if a >= full - 0.02), None)
    # скачок или проявление: от последнего кадра без 1:10m до первого кадра в полную силу — не меньше 150 мс и хотя бы один кадр между
    i_off = max([i for i, (t, a) in enumerate(a10[:i_full or 0]) if a <= 0.02] or [None]) if i_full else None
    mid = [round(a, 2) for t, a in a10[(i_off or 0) + 1:i_full or 0]]
    on, t_full = ([a10[i_off][0]] if i_off is not None else []), (a10[i_full][0] if i_full is not None else None)
    chk(f'после щипка 4→16: подробные границы 1:10m собраны и нарисованы (k {st["k"]:.1f}, линий {st["n"]}, непрозрачность до {full:.2f})', st['n'] > 0 and full >= 0.5, [st, a10[-5:]])
    chk(f'после щипка 4→16: 1:10m сменяет общий вид плавно — от последнего кадра без него до полной силы ≥ 150 мс, кадры между: {mid}',
        on and t_full is not None and t_full - on[0] >= 150 and mid, [(round(t), round(a, 2)) for t, a in a10[:30]])
    # покой: после проявления (или через 1 с после жеста, если его не было) слой границ больше не просит кадров; сами кадры могут
    # ещё идти из-за догрузки полей (холодный кэш, swiftshader) — это печатается, но не про линии
    t0 = (t_full if t_full is not None else r['tEnd'] + 1000) + 250
    tail = [f for f in post if f['t'] >= t0]
    asked = sum(1 for f in tail if f['ba'])
    chk(f'после щипка 4→16: слой границ больше не просит кадров (из {len(tail)} кадров после проявления просил в {asked})', (tail or r['rest']) and asked == 0, asked)
    print(f'  покой после 4→16: {"кадры перестали рисоваться" if r["rest"] else "кадры ещё идут через 10 с (просит не слой границ)" if not asked else "кадры идут"}', flush=True)
    # ——— 1–2) линии в каждом кадре на месте шара (эталон считается после щипков: клетки 1:10m не грузились заранее)
    ref = await pg.evaluate(REF)
    print(f'  эталон: точек границ {len(ref["bd"])} из {ref["all"]} (остальные — расхождение данных borders-hi и 1:10m), точек рек {len(ref["rv"])}', flush=True)
    for name, r in runs:
        await check_cover(r, name, ref['bd'], ['hi', '10m'], 2.6, 1e9, 'границы и швы')
        await check_cover(r, name, ref['rv'], ['riv'], 2.6, 8, 'крупные реки')
    chk('ошибок страницы и консоли нет', not errs, errs)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
