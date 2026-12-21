# W-197 (Роман 20.12: «я ни один раз просил уже чтобы название городов у нас не прыгали и чтобы они всегда были статичны и были
# на своем месте — это продолжается»): подписи городов на шаре и карте стоят на своём месте при вращении и щипке.
# Данные — синтетические tests/fixtures/pins_seoul.json (27 стран, в том числе Европа). Экран 393×852, вкладка «Страны».
# Серии кадров: настоящие PointerEvent (одно событие на кадр rAF), затем 90 кадров покоя — протянуть шар на k 5 и k 9, щипки
# 4→16, 16→4, 6→12 над Европой, страницы стран (Италия — щипок ×3, Германия — щипок ×0,5). В каждом кадре — журнал подписей
# (globe._labLog: подписи атласа, geo10; globe._ownLog: подписи своих городов на k ≥ 7). Место точки города — по его координатам
# (detail.places / пин кадра), сторона подписи — по геометрии (центр подписи правее точки на 3 px — «справа», левее — «слева»,
# иначе — «снизу/сверху»), без внутренних номеров приложения. Проверяется:
#  1) смен стороны у подписи за серию — 0 (и через промежуток, когда подпись погасла и появилась снова);
#  2) мигания — 0: подпись не бывает «есть — нет — есть» ни внутри жеста, ни внутри покоя (погасла в жесте и вернулась после
#     остановки на прежнее место — это пересчёт после жеста, разрешён);
#  3) смещение подписи от своей точки на одной стороне постоянно (±0,5 px) — подпись едет вместе с точкой, без дрожи и отскоков;
#  4) подписи вообще есть (атлас во всех сериях, свои — хотя бы в одной); ошибок страницы и консоли нет;
#  5) край (приёмка W-197): своя подпись справа, уведённая жестом за правый край, не переезжает налево ни после остановки, ни через
#     три следующих жеста с покоем, и после остановки гаснет не сразу (на 50af852 — «Берлин» справа → слева, исчезал в первом кадре).
# На v368 (5fc119f): 5 смен стороны, 32 мигания, отскоки на 13 px (подпись у столицы «под пином» / «не под пином»).
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_label_stable.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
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
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:600]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(FX['data'], ensure_ascii=False))
# журнал каждого кадра: подписи (вид, имя, центр подписи, точка города). Точка атласа — по координатам города (g.project),
# своя — по журналу кадра (место пина)
HOOK = """(() => { const g = _dbg.globe, r0 = g.render; window.__rc = 0; window.__L = null; const byName = new Map();
  g.render = function (...a) { window.__rc++; g._labLog = g._labLog || []; g._ownLog = null; const r = r0.apply(this, a);
    if (window.__L) { const L = [];
      if (!byName.size && g.detail && g.detail.places) for (const p of g.detail.places) if (!byName.has(p.name)) byName.set(p.name, p);
      for (const e of g._labLog || []) { let x = e[3], y = e[4]; if (x == null) { const p = byName.get(e[0]), q = p && g.project(p.lon, p.lat); if (!q) continue; x = q.x; y = q.y; } L.push(['a', e[0], e[1], e[2], x, y]); }
      for (const e of g._ownLog || []) L.push(['o', String(e[0]).split(' +')[0], e[1], e[2], e[3], e[4]]);
      window.__L.push({ busy: !!(g.interacting || g.moving), L }); }
    return r; }; })()"""
GEST = """async ([kind, a, b, dur, x0, y0]) => { const g = _dbg.globe, cv = document.getElementById('globe');
  const synth = (type, id, x, y, primary) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: !!primary, pointerType: 'touch', bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const frame = () => new Promise(r => requestAnimationFrame(r)); const x = x0 ?? g.cx, y = y0 ?? g.cy, t0 = performance.now();
  window.__L = [];
  if (kind === 'pinch') { const d0 = 40, d1 = d0 * a; synth('pointerdown', 11, x - d0, y, true); synth('pointerdown', 12, x + d0, y, false);
    for (;;) { const t = await frame(); const p = Math.min(1, (t - t0) / dur), d = d0 * Math.pow(d1 / d0, p); synth('pointermove', 11, x - d, y, true); synth('pointermove', 12, x + d, y, false); if (p >= 1) break; }
    await frame(); synth('pointerup', 11, x - d1, y, true); synth('pointerup', 12, x + d1, y, false); }
  else { synth('pointerdown', 11, x, y, true);
    for (;;) { const t = await frame(); const p = Math.min(1, (t - t0) / dur); synth('pointermove', 11, x + a * p, y + b * p, true); if (p >= 1) break; }
    for (let i = 0; i < 12; i++) { await frame(); synth('pointermove', 11, x + a, y + b, true); }
    synth('pointerup', 11, x + a, y + b, true); }
  for (let i = 0; i < 90; i++) { g.dirty = true; await frame(); }
  const L = window.__L; window.__L = null; return L; }"""
# серии: имя, камера (lon, lat, k) или страна (iso2, множитель k после полёта), жест
SERIES = [
    ('протянуть, k 5', (12, 50, 5), ['drag', 140, 30, 1500]),
    ('протянуть, k 9', (14, 50, 9), ['drag', -120, 60, 1500]),
    ('щипок 4→16', (12, 50, 4), ['pinch', 4, 0, 1200]),
    ('щипок 16→4', (12, 50, 16), ['pinch', 0.25, 0, 1200]),
    ('щипок 6→12', (16, 48, 6), ['pinch', 2, 0, 900]),
    ('Италия: щипок ×3', ('IT', 1), ['pinch', 3, 0, 1000, 196, 250]),
    ('Германия: щипок ×0,5', ('DE', 2), ['pinch', 0.5, 0, 900, 196, 250]),
]

def side_of(dx):
    return 'справа' if dx > 3 else 'слева' if dx < -3 else 'по центру'

def analyze(F):
    seq = {}
    for i, f in enumerate(F):
        for kind, name, lx, ly, x, y in f['L']: seq.setdefault((kind, name), {})[i] = (lx - x, ly - y)
    flips, blinks, drift = [], [], []
    for (kind, name), d in seq.items():
        tag = ('свой ' if kind == 'o' else '') + name
        idx = sorted(d); sides = [side_of(d[i][0]) for i in idx]
        for j in range(1, len(idx)):
            if sides[j] != sides[j - 1]: flips.append(f'{tag}: {sides[j - 1]} → {sides[j]} (кадр {idx[j]})')
        for phase in (True, False):   # внутри жеста и внутри покоя отдельно
            s = ''.join('1' if i in d else '0' for i, f in enumerate(F) if f['busy'] == phase).strip('0')
            if '0' in s: blinks.append(f'{tag} ({"жест" if phase else "покой"}: {s.count("01")}×)')
        for sd in set(sides):
            o = [d[i] for i, s in zip(idx, sides) if s == sd]
            ex = max(a for a, _ in o) - min(a for a, _ in o); ey = max(b for _, b in o) - min(b for _, b in o)
            if max(ex, ey) > 0.5: drift.append(f'{tag} {sd}: {ex:.1f}/{ey:.1f} px')
    return seq, flips, blinks, drift

async def run(p):
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
    chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
    for _ in range(400):
        if await pg.evaluate("(() => { try { return window.worldStarted === true && !document.body.classList.contains('intro') && _dbg.globe.pins.length > 0 && !!_dbg.globe.detail.places; } catch (e) { return false; } })()"): break
        await asyncio.sleep(0.1)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove()); _dbg.ui.touched = true")
    await asyncio.sleep(2)
    await pg.evaluate(HOOK)
    own = 0; tf = tb = td = 0
    for name, cam, ge in SERIES:
        if isinstance(cam[0], str):
            await pg.evaluate(f"_dbg.select(_dbg.store.all.find(c => c.iso2 === '{cam[0]}').id)"); await asyncio.sleep(4)
            await pg.evaluate(f"(() => {{ const g = _dbg.globe; g.k = g.k * {cam[1]}; g.dirty = true; }})()")
        else:
            await pg.evaluate(f"(() => {{ const g = _dbg.globe; g.lon0 = {cam[0]}; g.lat0 = {cam[1]}; g.k = {cam[2]}; g.dirty = true; }})()")
        await asyncio.sleep(2.5)
        F = await pg.evaluate(GEST, (ge + [None, None])[:6])
        seq, flips, blinks, drift = analyze(F)
        own += sum(1 for k in seq if k[0] == 'o'); tf += len(flips); tb += len(blinks); td += len(drift)
        ng = sum(1 for f in F if f['busy'])
        chk(f'{name}: {len(F)} кадров ({ng} в жесте), подписей {len(seq)} — есть', len(seq) > 0)
        chk(f'{name}: смен стороны — 0', not flips, f'{len(flips)}: ' + '; '.join(flips[:8]))
        chk(f'{name}: миганий «есть — нет — есть» — 0', not blinks, f'{len(blinks)}: ' + '; '.join(blinks[:8]))
        chk(f'{name}: смещение подписи от точки постоянно (±0,5 px)', not drift, f'{len(drift)}: ' + '; '.join(drift[:8]))
    chk(f'подписи своих городов (k ≥ 7) попали в серии: {own}', own > 0)
    # 5) W-197 (приёмка): своя подпись справа, уехавшая в жесте за правый край, не переезжает налево ни после остановки, ни через
    #    два следующих жеста и покоя (было: «Берлин» справа на k 19 → слева на k 8,7 у правого края) — гаснет плавно или остаётся
    await pg.evaluate("(() => { const g = _dbg.globe; g.lon0 = 14; g.lat0 = 50; g.k = 9; g.dirty = true; })()"); await asyncio.sleep(2.5)
    O = await pg.evaluate("new Promise(r => { window.__L = []; _dbg.globe.dirty = true; requestAnimationFrame(() => { _dbg.globe.dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => { const L = window.__L; window.__L = null; r(L); })); }); })")
    cand = sorted([(W - 2 - lx, n, x, y) for f in O for k, n, lx, ly, x, y in f['L'] if k == 'o' and lx - x > 3 and 80 < y < H - 200 and 40 < x + W - 2 - lx < W - 30 and W - 2 - lx > 0], key=lambda c: c[0])
    chk('край: есть своя подпись справа, которую можно увести за правый край', cand, [[n, round(lx), round(x), round(y)] for k, n, lx, ly, x, y in (O[-1]['L'] if O else []) if k == 'o'])
    if cand:
        dx, nm = cand[0][0], cand[0][1]; F = []
        F += await pg.evaluate(GEST, ['drag', dx, 0, 900, None, None])
        stop = next((i for i in range(len(F) - 1, -1, -1) if F[i]['busy']), -1) + 1
        for ddx in (12, -12, 12): F += await pg.evaluate(GEST, ['drag', ddx, 0, 300, None, None])   # три покоя: прежнее правило искало новое место через покой
        sd = [side_of(lx - x) for f in F for k, n, lx, ly, x, y in f['L'] if k == 'o' and n == nm]
        chk(f'край: «{nm}» (сдвиг {dx:.0f} px) не меняет сторону — только «справа» или нет ({len(sd)} кадров с подписью)', set(sd) <= {'справа'}, sorted(set(sd)))
        rest = [any(k == 'o' and n == nm for k, n, *_ in f['L']) for f in F[stop:stop + 90]]
        chk(f'край: после остановки «{nm}» гаснет не сразу (кадров покоя с подписью: {sum(rest)})', all(rest) or (rest and rest[0] and rest[1]), rest[:20])
    print(f'  всего: смен стороны {tf}, миганий {tb}, сдвигов от точки {td}')
    chk('ошибок страницы и консоли нет', not errs, errs)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
