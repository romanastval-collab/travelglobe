# W-197 (Роман 20.12 20:02: «я ни один раз просил уже чтобы название городов у нас не прыгали и чтобы они всегда были статичны и были
# на своем месте - это продолжается»): подпись города держит своё место относительно точки города — сторона (справа / слева / сверху…)
# выбирается один раз и не меняется от кадра к кадру при повороте и зуме, в жесте и после остановки; подпись не пропадает и не
# появляется туда-сюда. Что было (до W-197): свой город у края экрана в жесте гас рывком, после остановки перескакивал на другую
# сторону (Саппоро, Токио — js/globe.js, v260); подпись атласа меняла сторону в покое (v255) и отъезжала на 13 px, когда точку
# столицы задевала подпись страны (Варшава — js/geo10.js).
# Данные — синтетические tests/fixtures/trips_main.json (Япония: Токио, Киото, Осака, Саппоро, Нагоя; Норвегия, Канада и др.),
# «Паспорт», вкладка «Страны», 393×852 @2. Подпись берётся из самой отрисовки: свои подписи — вызовы fillText на холсте глобуса
# (13/700, слева направо — текст и точка начала), подписи атласа — журнал мест globe._labLog (v255). Положение точки города — по
# проекции шара этого кадра (globe.project / detail.view). Проверяется:
#  1) версия страницы — из js/app.js;
#  2) поворот: k 10, 48 мелких шагов (0,15° по долготе, ≈3 px) пальцем «в жесте», каждые 8 шагов — остановка (кадр покоя).
#     Саппоро едет от середины к правому краю: смещение подписи от точки одно и то же во всех кадрах (допуск 1,5 px), подпись
#     нарисована (прозрачность ≥ 0,5) в каждом кадре, пока точка на экране;
#  3) зум над Японией: k 8 → ≈ 26 (×1,03 за шаг, 40 шагов), остановка каждые 10 шагов: то же для Токио и Нагои;
#  4) зум над Европой (подписи атласа): k 4,2 → ≈ 18 (×1,03, 50 шагов), остановка каждые 10: у Варшавы, Праги, Вены, Берлина
#     смещение подписи от точки не меняется (1,5 px) — сторона не меняется ни в жесте, ни в покое;
#  5) снимок: на месте подписи Саппоро в последнем кадре — светлые пиксели текста;
#  6) ошибок страницы и консоли нет;
#  7) W-197б (приёмка W-197, п. 1: у края в покое «Сап», «Токи», «ото», в атласе «Варша», «Белг»): в каждом кадре покоя всех трёх
#     сценариев нет видимой (прозрачность > 0,05) подписи города — своей (fillText 13/700) или атласа (картинка подписи из кэша
#     haloText, drawImage: текст от x + pad до x + pad + ширина) — у которой за краем холста больше 30 % ширины текста. Подпись,
#     которой на своей стороне не хватает экрана, гаснет на месте; поэтому в п. 2 кадры, где подпись Саппоро на своей стороне
#     обрезалась бы больше чем на 30 %, не требуют подписи (а п. 7 требует, чтобы её там не было), снимок п. 5 — в последнем кадре
#     поворота, где подпись целиком на экране, и ещё один снимок в последнем кадре: на месте огрызка — нет светлого текста;
#  8) W-197б (приёмка W-197, п. 2): зум Европы k 5 → 8 в жесте (×1,03) и остановка — «Прага» у середины экрана подписана
#     (картинка подписи атласа нарисована с прозрачностью ≥ 0,5): в покое набор подписей атласа — по важности, а не по прошлому кадру.
# Снимки и замеры (если задана SHOTS=<папка>). Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_label_steady.py
import asyncio, io, json, math, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
W, H = 393, 852
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
TOL = 1.5
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:700]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  // W-197б: картинка подписи haloText (geo10) помечается текстом, началом и шириной — по ней в HOOK видна подпись атласа на холсте
  const ft0 = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...a) { if (this.canvas && this.canvas.id === '' && !this.canvas.isConnected) this.canvas.__t = [String(t), x, this.measureText(t).width]; return ft0.call(this, t, x, y, ...a); };
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
# счётчик кадров и перехват отрисовки: свои подписи — fillText 13/700 по левому краю на холсте глобуса, атлас — журнал _labLog
HOOK = """(() => { const g = _dbg.globe, r0 = g.render, c = g.ctx, ft = c.fillText, di = c.drawImage; window.__rc = 0; window.__own = []; window.__img = [];
  c.fillText = function (t, x, y, ...a) { if (/(700|bold) 13px/.test(c.font) && c.textAlign === 'left') window.__own.push([t, x, y, c.globalAlpha, c.measureText(t).width]); return ft.call(this, t, x, y, ...a); };
  c.drawImage = function (im, x, y, ...a) { if (im && im.__t) window.__img.push([im.__t[0], x + im.__t[1], im.__t[2], c.globalAlpha, y]); return di.call(this, im, x, y, ...a); };   // W-197б: подписи haloText
  g.render = function (...a) { window.__own = []; window.__img = []; g._labLog = []; window.__rc++; const r = r0.apply(this, a); window.__ownLast = window.__own; window.__imgLast = window.__img; window.__atlLast = g._labLog; return r; }; })()"""
# кадр: камера (или прежняя), «в жесте» (палец на экране) или покой (ждём, пока шар остановится), две перерисовки
FRAME = """async ([lon, lat, k, busy]) => { const g = _dbg.globe;
  if (lon != null) { g.lon0 = lon; g.lat0 = lat; g.k = k; }
  g.interacting = busy; g.dirty = true;
  const n0 = window.__rc; for (let i = 0; i < 400 && (window.__rc < n0 + 2 || (!busy && g.moving)); i++) { g.dirty = true; await new Promise(r => setTimeout(r, 16)); }
  if (!busy) { await new Promise(r => setTimeout(r, 250)); const n1 = window.__rc; g.dirty = true; for (let i = 0; i < 100 && window.__rc < n1 + 2; i++) { g.dirty = true; await new Promise(r => setTimeout(r, 16)); } }
  const cities = _dbg.store.data.countries.flatMap(c => c.cities || []);
  const own = (window.__ownLast || []).map(([t, x, y, a, w]) => { const n = t.replace(/ \\+\\d+$/, ''), c = cities.find(q => q.name === n); if (!c) return null; const q = g.project(c.lon, c.lat); return [n, x - q.x, y - q.y, a, q.x, q.y, t, w]; }).filter(Boolean);
  const atl = (window.__atlLast || []).map(([n, x, y]) => { const P = g.detail.places.find(q => q.name === n); if (!P) return null; const v = g.view(P.v[0], P.v[1], P.v[2]); const px = g.cx + g.R * v[0], py = g.cy - g.R * v[1]; return [n, x - px, y - py, 1, px, py]; }).filter(Boolean);
  const pt = {}; for (const n of %s) { const c = cities.find(q => q.name === n); const q = g.project(c.lon, c.lat); pt[n] = [q.x, q.y, !!q.visible]; }
  // W-197б: видимые подписи (своя / атлас), у которых за краем холста больше 30 процентов ширины текста; картинки подписей городов атласа
  const vf = (x, w) => w > 0 ? (Math.min(x + w, g.w) - Math.max(x, 0)) / w : 1, PN = new Set(g.detail.places.map(q => q.name));
  const clip = [...(window.__ownLast || []).filter(([t, x, y, a, w]) => a > 0.05 && vf(x, w) < 0.7).map(([t, x, y, a, w]) => `своя «${t}» x ${x.toFixed(0)}, видно ${(100 * vf(x, w)).toFixed(0)} %%`),
    ...(window.__imgLast || []).filter(([t, x, w, a]) => PN.has(t) && a > 0.05 && vf(x, w) < 0.7).map(([t, x, w]) => `атлас «${t}» x ${x.toFixed(0)}, видно ${(100 * vf(x, w)).toFixed(0)} %%`)];
  const img = (window.__imgLast || []).filter(([t]) => PN.has(t)).map(([t, x, w, a, y]) => [t, x, w, a, y]);
  return { k: g.k, own, atl, pt, hide: g.hideLabel || null, clip, img, busy }; }"""

async def until(pg, expr, timeout=40000, step=100):
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

def steady(frames, layer, name, need_all):
    # смещение подписи от точки — одно во всех кадрах; need_all — подпись нарисована в каждом кадре, где точка на экране
    # W-197б: кроме кадров, где подпись на своей (первой) стороне вышла бы за край экрана больше чем на 30 % ширины — там она гаснет (п. 7)
    offs, miss = [], []
    first = next((r for f in frames for r in f[layer] if r[0] == name), None)
    def cut(f):
        if layer != 'own' or not first or name not in f['pt']: return False
        x0 = f['pt'][name][0] + first[1]; w = first[7]
        return (min(x0 + w, W) - max(x0, 0)) < 0.7 * w
    for f in frames:
        rec = [r for r in f[layer] if r[0] == name]
        if rec:
            r = rec[0]; offs.append((round(r[1], 1), round(r[2], 1), f['tag']))
            if layer == 'own' and r[3] < 0.5 and not cut(f): miss.append(f['tag'] + f' (прозрачность {r[3]:.2f})')
        elif need_all and name in f['pt'] and not cut(f):
            x, y, vis = f['pt'][name]
            # имя законно не у точки: оно в карточке места (hideLabel) или ушло в «Город +N» соседа (r4/type, v284) — до 80 px
            if f['hide'] == name or any('+' in r[6] and math.hypot(r[4] - x, r[5] - y) < 80 for r in f['own']): continue
            if vis and 0 <= x <= W and 80 <= y <= H - 140: miss.append(f['tag'] + f' (точка {x:.0f},{y:.0f})')
    jumps = [f'{o[2]}: {o[0]:+.1f},{o[1]:+.1f}' for o in offs if offs and math.hypot(o[0] - offs[0][0], o[1] - offs[0][1]) > TOL]
    return offs, jumps, miss

async def run(p):
    b = await launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
    chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && _dbg.globe.pins.length > 0 && _dbg.globe.dropMode && _dbg.globe.detail && _dbg.globe.detail.places && _dbg.globe.detail.places.length > 0")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("_dbg.ui.touched = true")
    await until(pg, "!_dbg.anim && !_dbg.globe.interacting && !_dbg.globe.moving", timeout=20000)
    await pg.evaluate(HOOK)
    fr = FRAME % json.dumps(['Саппоро', 'Токио', 'Нагоя'])
    log = {}

    # ——— 2) поворот: Саппоро от середины к правому краю, k 10
    rot = []
    f = await pg.evaluate(fr, [141.35, 40.0, 10, False]); f['tag'] = 'поворот старт (покой)'; f['cam'] = [141.35, 40.0, 10]; rot.append(f)
    for i in range(1, 49):
        f = await pg.evaluate(fr, [141.35 - 0.15 * i, 40.0, 10, True]); f['tag'] = f'поворот шаг {i} (жест)'; f['cam'] = [141.35 - 0.15 * i, 40.0, 10]; rot.append(f)
        if i % 8 == 0: f = await pg.evaluate(fr, [None, None, None, False]); f['tag'] = f'поворот шаг {i} (покой)'; rot.append(f)
    x0, x1 = rot[0]['pt']['Саппоро'][0], rot[-1]['pt']['Саппоро'][0]
    chk(f'поворот: Саппоро проехал от середины к краю ({x0:.0f} → {x1:.0f} px)', x0 < 230 and x1 > 330, [x0, x1])
    offs, jumps, miss = steady(rot, 'own', 'Саппоро', True)
    log['Саппоро'] = offs
    chk(f'поворот: подпись Саппоро на своём месте у точки во всех {len(rot)} кадрах (смещение {offs[0][0] if offs else "—"}, {offs[0][1] if offs else "—"}; допуск {TOL} px)', offs and not jumps, '; '.join(jumps[:8]))
    chk('поворот: подпись Саппоро не пропадает и не появляется туда-сюда', offs and not miss, '; '.join(miss[:8]))
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-rot.png'))
    from PIL import Image
    async def light(lx, ly, cw):
        img = Image.open(io.BytesIO(await pg.screenshot(clip={'x': lx, 'y': ly - 7, 'width': cw, 'height': 14}))).convert('RGB')
        return sum(1 for i in range(img.width) for j in range(img.height) if min(img.getpixel((i, j))) >= 225)
    # 7) последний кадр (покой): у края — не огрызок; W-197б: на месте, где подпись Саппоро была бы обрезана, — нет светлого текста
    sp = next((r for f in rot for r in f['own'] if r[0] == 'Саппоро'), None)
    if sp and 'Саппоро' in rot[-1]['pt']:
        px, py = rot[-1]['pt']['Саппоро'][:2]; lx, ly = px + sp[1], py + sp[2]
        if lx + 0.7 * sp[7] > W:   # подпись на своей стороне обрезалась бы больше чем на 30 %
            n = await light(lx, ly, max(4, min(40, W - 1 - lx)))
            chk(f'снимок у края: на месте обрезанной подписи Саппоро ({lx:.0f}, {ly:.0f}; видно бы {100 * (W - lx) / sp[7]:.0f} %) — нет огрызка ({n} светлых px)', n < 20, n)
        if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-rot-edge.png'))
    # 5) снимок: светлые пиксели текста там, где подпись Саппоро в последнем кадре поворота, где она целиком (≥ 70 %) на экране
    cand = [f for f in rot if any(r[0] == 'Саппоро' and r[3] >= 0.5 and r[4] + r[1] + 0.7 * r[7] <= W for r in f['own'])]
    if cand:
        f = await pg.evaluate(fr, cand[-1]['cam'] + [False])
        last = [r for r in f['own'] if r[0] == 'Саппоро']
        if last:
            lx, ly = last[0][4] + last[0][1], last[0][5] + last[0][2]
            n = await light(lx, ly, max(4, min(40, W - 1 - lx)))
            chk(f'снимок: на месте подписи Саппоро ({lx:.0f}, {ly:.0f}; {cand[-1]["tag"]}) — светлый текст ({n} px)', n >= 20, n)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-rot-last-full.png'))
        else:
            chk('снимок: подпись Саппоро в последнем кадре поворота, где она целиком на экране', False, 'нет подписи')
    else:
        chk('снимок: подпись Саппоро в последнем кадре поворота', False, 'нет подписи')

    # ——— 3) зум над Японией: k 8 → ≈ 26
    zm = []
    k = 8.0
    f = await pg.evaluate(fr, [137.0, 36.0, k, False]); f['tag'] = 'зум k 8 (покой)'; zm.append(f)
    for i in range(1, 41):
        k *= 1.03
        f = await pg.evaluate(fr, [137.0, 36.0, k, True]); f['tag'] = f'зум k {k:.1f} (жест)'; zm.append(f)
        if i % 10 == 0: f = await pg.evaluate(fr, [None, None, None, False]); f['tag'] = f'зум k {k:.1f} (покой)'; zm.append(f)
    for name in ('Токио', 'Нагоя'):
        offs, jumps, miss = steady(zm, 'own', name, True)
        log[name] = offs
        chk(f'зум k 8 → {k:.0f}: подпись {name} на своём месте у точки ({len(offs)} кадров, допуск {TOL} px)', len(offs) > 10 and not jumps, '; '.join(jumps[:8]))
        chk(f'зум: подпись {name} не пропадает и не появляется туда-сюда', len(offs) > 10 and not miss, '; '.join(miss[:8]))
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-zoom.png'))

    # ——— 4) зум над Европой: подписи атласа
    eu = []
    k = 4.2
    f = await pg.evaluate(fr, [12.0, 48.0, k, False]); f['tag'] = 'Европа k 4,2 (покой)'; eu.append(f)
    for i in range(1, 51):
        k *= 1.03
        f = await pg.evaluate(fr, [12.0, 48.0, k, True]); f['tag'] = f'Европа k {k:.1f} (жест)'; eu.append(f)
        if i % 10 == 0: f = await pg.evaluate(fr, [None, None, None, False]); f['tag'] = f'Европа k {k:.1f} (покой)'; eu.append(f)
    seen = 0
    for name in ('Варшава', 'Прага', 'Вена', 'Берлин'):
        offs, jumps, miss = steady(eu, 'atl', name, False)
        log[name] = offs; seen += len(offs) > 0
        if offs: chk(f'зум Европы: подпись атласа {name} — сторона и смещение от точки не меняются ({len(offs)} кадров, допуск {TOL} px)', not jumps, '; '.join(jumps[:8]))
    chk('зум Европы: подписи атласа проверяемых столиц нарисованы', seen >= 3, seen)
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-eu.png'))
    # 8) W-197б: Европа k 5 → 8 в жесте и остановка — «Прага» у середины экрана подписана (в покое набор по важности)
    pr = []
    k = 5.0
    f = await pg.evaluate(fr, [12.0, 48.0, k, False]); f['tag'] = 'Европа k 5 (покой)'; pr.append(f)
    while k * 1.03 <= 8.0:
        k *= 1.03
        f = await pg.evaluate(fr, [12.0, 48.0, k, True]); f['tag'] = f'Европа k {k:.1f} (жест)'; pr.append(f)
    f = await pg.evaluate(fr, [None, None, None, False]); f['tag'] = f'Европа k {k:.1f} (покой, после зума 5 → 8)'; pr.append(f)
    eu += [pr[0], pr[-1]]
    pP = await pg.evaluate("(() => { const g = _dbg.globe, P = g.detail.places.find(q => q.name === 'Прага'), v = g.view(P.v[0], P.v[1], P.v[2]); return [g.cx + g.R * v[0], g.cy - g.R * v[1]]; })()")
    pg_ = [r for r in pr[-1]['img'] if r[0] == 'Прага']
    mid = W * 0.2 <= pP[0] <= W * 0.8 and H * 0.2 <= pP[1] <= H * 0.8
    chk(f'зум Европы k 5 → {k:.1f} и остановка: «Прага» ({pP[0]:.0f}, {pP[1]:.0f}) у середины экрана подписана', mid and pg_ and max(r[3] for r in pg_) >= 0.5,
        f'середина: {mid}; подпись: {pg_}; атлас в кадре: {sorted(set(r[0] for r in pr[-1]["img"] if r[3] > 0.05))}')
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'steady-praha.png'))
    # 7) W-197б: в покое ни одной видимой подписи города, обрезанной краем больше чем на 30 %
    for nm, fs in (('поворот', rot), ('зум Японии', zm), ('зум Европы', eu)):
        rest = [f for f in fs if not f.get('busy')]
        bad = [f'{f["tag"]}: {c}' for f in rest for c in f['clip']]
        chk(f'{nm}: в покое ({len(rest)} кадров) нет подписей городов, обрезанных краем экрана больше чем на 30 %', rest and not bad, '; '.join(bad[:8]))
    if OUT: json.dump(log, open(os.path.join(OUT, 'steady-offsets.json'), 'w'), ensure_ascii=False, indent=0)

    chk('ошибок страницы и консоли нет', not errs, errs)
    await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f'{sum(RES)}/{len(RES)} OK')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
