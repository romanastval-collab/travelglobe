# W-190 (Роман 20.12: «Финляндия по-моему мерцает - а есть еще другие страны с мерцанием при движении?»): мерцание озёр своих стран.
# Причина (js/fields.js, программа SK — «Синий» и «Чёрный»): линия берега делилась на «берег» и «границу» по in4 = f.land + f.lake,
# а у озера эти поля считаются по-разному (суша — по расстоянию до берега sd, озеро — билинейно), сумма ≠ 1 случайными пикселями
# вдоль берега озера → там рисовалась светлая линия берега: белые точки по краю озёр. Точки лежат по сетке пикселей экрана, при
# повороте шара они перескакивают — мерцание. Исправление: in4 = 1, если вся четвёрка текселей — суша/озеро (f.tc, доля «не океан»).
# Сценарий (393×852 @2, синтетика tests/fixtures/flicker.json — Финляндия, Швеция, Норвегия, Россия, Эстония и др. посещены;
# «Чёрный» и «Синий», заливка «Мягкая»), слой полей без подписей и пинов (#globe скрыт — мерцают поля, вектор сверяется отдельно):
#   1) версия на экране — из js/app.js;
#   2) серия из 5 кадров при медленном повороте (шаг 0,05° по долготе) на k 6 и k 12 над Финляндией. Кадр i+1 переносится назад
#      в кадр i по точной проекции шара (та же формула, что в шейдере: uRot, uR, uC), разница яркости по пикселям Финляндии
#      (маска — id территории из текстуры полей base). Мерцание = средняя покадровая разница; отдельно — у берегов озёр (±3 px);
#      пороги — между замером до (0290f32) и после (см. DESIGN.md W-190);
#   3) шум снимка: повтор кадра в том же положении — разница 0 (иначе мера ничего не значит);
#   4) озёра на месте: у Финляндии в покое тёмных пикселей озёр (яркость < 0,75 заливки) не меньше 2 % — правка не «съела» озёра;
#   5) белых точек у берегов озёр (пиксель светлее заливки на 40+) не больше 0,4 % пикселей Финляндии (до правки 2,2 %, после 0,11–0,17 %: остаются светлые
#      пиксели морского берега рядом с озёрами — это линия берега, не точки).
# Снимки: SHOTS=<папка>. Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_flicker.py — или sh tests/run.sh
import asyncio, base64, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/flicker.json'), encoding='utf8'))['data']
W, H, DPR = 393, 852, 2
NF, STEP = 5, 0.05
# (k, долгота, широта, порог мерцания Финляндии, порог у берегов озёр). Замер 393×852 @2, «Чёрный»: до — k 6: 3,7 / 8,6, k 12: 2,8 / 9,7;
# после — k 6: 2,1 / 3,5, k 12: 1,1 / 2,8 (озёра −60…−70 %). «Синий» — те же пороги
VIEWS = [(6, 27.0, 63.0, 2.8, 5.5), (12, 27.0, 62.0, 1.9, 5.0)]
SKINS = [('g', 'Чёрный'), ('b', 'Синий')]
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:300]}]'), flush=True)
def init(skin):
    return """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1'], ['world-own-fill-level', 's']]) localStorage.setItem(k, v);
  %s })()""" % (json.dumps(json.dumps(DATA, ensure_ascii=False)), "localStorage.setItem('world-globe-skin', 'b');" if skin == 'b' else "localStorage.removeItem('world-globe-skin');")
# W-166: visible L1 fields must be fully rendered. Off-screen prefetch can
# legitimately continue indefinitely; it is not part of this steady-pose measurement.
# L2 is preloaded at k12 but only contributes from k16 (uDw2 in fields.js).
PENDING = """(() => { const F = window._fields, G = window._dbg.globe, t = performance.now(), pending = [];
  if (!G._vbAll || !G.detail._osc || G.detail._osc.hi !== G.hi) pending.push('overview seams');
  if (!F.tHL || t - F.hlT0 < 400) pending.push('relief reveal');
  if (!F.have) pending.push('tile manifest');
  else {
    const keys = new Set();
    for (let i=0; i<=6; i++) for (let j=0; j<=8; j++) {
      const ll = G.invert(G.w*i/6,G.h*j/8); if (!ll) continue;
      const x=Math.min(5,Math.floor((ll[0]+180)/60)), y=Math.min(2,Math.floor((90-ll[1])/60));
      const key=x+'_'+y; if (F.have.has(key)) keys.add(key);
    }
    for (const key of keys) {
      const x = F.blocks.get(key), [bx,by] = key.split('_').map(Number);
      if (!x || x.loading || x.busy || x.slot==null || !x.baked || x.gen!==F.gen ||
          t-x.t0<280 || F.tab[(by*6+bx)*4+1]!==255) pending.push('visible L1 '+key);
    }
  }
  return pending; })()"""
READY = f"({PENDING}).length === 0"
PARAMS = "(() => { const g = window._dbg.globe; return {cx: g.cx, cy: g.cy, R: g.R, c0: g.c0, s0: g.s0, cp: g.cp, sp: g.sp, curv: g.curv == null ? 1 : g.curv, skin: window._fields.skinNow}; })()"
# кусок текстуры полей base (4096×2048, R — id территории, G = 255 — озеро) вокруг Финляндии: долгота 0…60°, широта 50…75°
U0, U1, V0, V1 = 2048, 2048 + 683, 171, 455
BASE = """() => { const F = window._fields, gl = F.gl; const x0 = %d, y0 = %d, w = %d, h = %d;
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, F.tBase, 0);
  const q = new Uint8Array(w * h * 4); gl.readPixels(x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, q);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); window._dbg.globe.dirty = true;
  const r = new Uint8Array(w * h * 2); for (let i = 0; i < w * h; i++) { r[2 * i] = q[4 * i]; r[2 * i + 1] = q[4 * i] > 0 && q[4 * i + 1] === 255 ? 1 : 0; }
  let s = ''; for (let i = 0; i < r.length; i += 32768) s += String.fromCharCode.apply(null, r.subarray(i, i + 32768));
  return { b: btoa(s), fi: F.ids.FI }; }""" % (U0, V0, U1 - U0, V1 - V0)

async def until(pg, expr, timeout=60000, step=100):
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    return False
async def shot(pg, name=None):
    b = await pg.screenshot()
    if OUT and name: open(os.path.join(OUT, name + '.png'), 'wb').write(b)
    return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float64)
async def turn(pg, lon, lat, k=None):
    await pg.evaluate(f"() => {{ const d = window._dbg, g = d.globe; d.ui.touched = true; g.lon0 = {lon}; g.lat0 = {lat}; {'' if k is None else f'g.k = {k};'} g.dirty = true; }}")
    await asyncio.sleep(0.1 if k is None else 0.3)
    if not await until(pg, READY, 60000):
        raise AssertionError(f"W-166: не готовы видимые поля: {await pg.evaluate(PENDING)}")
    n = await pg.evaluate("() => { const g=window._dbg.globe; g.dirty=true; return g._nR || 0; }")
    assert await until(pg, f"(window._dbg.globe._nR || 0) > {n}", 15000), "W-166: нет кадра заданной камеры"
    await asyncio.sleep(0.2 if k is None else 1.0)
    # Нельзя сравнивать пиксели разных ракурсов: проверяем заданную камеру.
    pose = await pg.evaluate("() => { const g = window._dbg.globe; return [g.lon0, g.lat0, g.k]; }")
    assert abs((pose[0] - lon + 180) % 360 - 180) < 1e-5 and abs(pose[1] - lat) < 1e-5 and (k is None or abs(pose[2] - k) < 1e-5), f"W-166: неверный ракурс {pose}, ожидается {lon, lat, k}"

# проекция шара — как в js/fields.js (main): пиксель → точка сферы (X, Y, Z) и обратно
def world(P):
    ys, xs = np.mgrid[0:H * DPR, 0:W * DPR].astype(np.float64)
    q0x = ((xs + .5) / DPR - P['cx']) / P['R']; q0y = -((ys + .5) / DPR - P['cy']) / P['R']
    rho = np.hypot(q0x, q0y); c = P['curv']
    ok = c * rho < 1; a = np.arcsin(np.clip(c * rho, 0, 1)) / c
    with np.errstate(invalid='ignore', divide='ignore'):
        dx = np.where(rho > 1e-12, q0x / rho, 0); dy = np.where(rho > 1e-12, q0y / rho, 0)
    qx, qy, z = dx * np.sin(a), dy * np.sin(a), np.cos(a)
    Z = P['cp'] * qy + P['sp'] * z; Wv = -P['sp'] * qy + P['cp'] * z
    return Wv * P['c0'] - qx * P['s0'], Wv * P['s0'] + qx * P['c0'], Z, ok
def screen(P, X, Y, Z):
    Wv = X * P['c0'] + Y * P['s0']; qx = Y * P['c0'] - X * P['s0']
    qy = P['cp'] * Z - P['sp'] * Wv; z = P['sp'] * Z + P['cp'] * Wv
    a = np.arccos(np.clip(z, -1, 1)); s = np.sin(a); c = P['curv']
    with np.errstate(invalid='ignore', divide='ignore'):
        dx = np.where(s > 1e-12, qx / s, 0); dy = np.where(s > 1e-12, qy / s, 0)
    rho = np.sin(c * a) / c
    return (P['cx'] + dx * rho * P['R']) * DPR - .5, (P['cy'] - dy * rho * P['R']) * DPR - .5
def bicubic(img, x, y):
    h, w = img.shape
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    ok = (x0 >= 1) & (y0 >= 1) & (x0 < w - 2) & (y0 < h - 2)
    x0 = np.clip(x0, 1, w - 3); y0 = np.clip(y0, 1, h - 3)
    def wts(t): t2 = t * t; t3 = t2 * t; return (-.5 * t3 + t2 - .5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + .5 * t, .5 * t3 - .5 * t2)
    wx, wy = wts(fx), wts(fy); v = 0
    for j in range(4):
        row = 0
        for i in range(4): row = row + img[y0 + j - 1, x0 + i - 1] * wx[i]
        v = v + row * wy[j]
    return v, ok
lum = lambda a: a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114
def masks(X, Y, Z, ids, lk, fi):
    u = (np.arctan2(Y, X) / (2 * np.pi) + .5) % 1.0; v = .5 - np.arcsin(np.clip(Z, -1, 1)) / np.pi
    iu = (u * 4096).astype(int) - U0; iv = (v * 2048).astype(int) - V0
    inb = (iu >= 0) & (iv >= 0) & (iu < U1 - U0) & (iv < V1 - V0)
    iu = np.clip(iu, 0, U1 - U0 - 1); iv = np.clip(iv, 0, V1 - V0 - 1)
    m = inb & (ids[iv, iu] == fi); lake = inb & (lk[iv, iu] == 1)
    band = lake.copy()
    for dy in range(-3, 4):
        for dx in range(-3, 4): band |= np.roll(np.roll(lake, dy, 0), dx, 1)
    return m, band

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            for skin, sname in SKINS:
                ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch=True, is_mobile=True, reduced_motion='reduce')
                await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
                await ctx.add_init_script(init(skin))
                pg = await ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
                await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
                ok = await until(pg, "window._fields && window._fields.ready && window._fields.lastG && window._fields.tBase", 120000)
                assert await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && !document.getElementById('splash') && !window._dbg.sheet.animating && !window._dbg.anim", 30000), "W-166: запуск/камера не завершились"
                await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
                if skin == 'g':
                    await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
                    await pg.wait_for_selector('#profile .set-foot .v', state='attached')
                    ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '').replace(/\\u00A0/g, ' ').trim()")
                    chk(f'версия на экране — {VERSION} (js/app.js)', ver == f'Travel Lights, версия {VERSION}', ver)
                    await pg.click('button.tile[data-k=countries]'); await asyncio.sleep(1.0)
                bb = await pg.evaluate(BASE)
                raw = np.frombuffer(base64.b64decode(bb['b']), np.uint8).reshape(V1 - V0, U1 - U0, 2)
                ids, lk, fi = raw[..., 0], raw[..., 1], bb['fi']
                await pg.evaluate("() => { document.getElementById('globe').style.visibility = 'hidden'; }")   # только слой полей
                for k, lon, lat, TF, TL in VIEWS:
                    # Warm both end poses before sampling the same five-step sweep.
                    # Never retry/replace captured pixels to improve a result.
                    await turn(pg, lon, lat, k)
                    await turn(pg, lon + (NF - 1) * STEP, lat)
                    await turn(pg, lon, lat)
                    fr, ps = [], []
                    for i in range(NF):
                        if i: await turn(pg, lon + i * STEP, lat)
                        fr.append(await shot(pg, f'flicker_{skin}_k{k}_{i}' if i < 3 else None)); ps.append(await pg.evaluate(PARAMS))
                    await turn(pg, lon, lat); rep = await shot(pg)
                    delta = np.abs(lum(rep) - lum(fr[0]))
                    noise = float(delta.mean())
                    if noise:
                        yy, xx = np.where(delta > 0)
                        print('W-166 stationary noise:', {'pixels':len(yy), 'bbox':[int(xx.min()),int(yy.min()),int(xx.max()),int(yy.max())], 'max':float(delta.max()), 'firstPose':ps[0], 'repeatPose':await pg.evaluate(PARAMS)}, flush=True)
                    tot = [0., 0]; lak = [0., 0]
                    for i in range(NF - 1):
                        X, Y, Z, okA = world(ps[i])
                        xb, yb = screen(ps[i + 1], X, Y, Z)
                        LB, okB = bicubic(lum(fr[i + 1]), xb, yb)
                        d = np.abs(LB - lum(fr[i]))
                        m, band = masks(X, Y, Z, ids, lk, fi)
                        yy = np.arange(H * DPR)[:, None] / DPR
                        m = m & okA & okB & (yy > 100) & (yy < 755)
                        tot[0] += d[m].sum(); tot[1] += int(m.sum()); lak[0] += d[m & band].sum(); lak[1] += int((m & band).sum())
                    fF, fL = tot[0] / max(tot[1], 1), lak[0] / max(lak[1], 1)
                    chk(f'«{sname}» k {k}: шум снимка {noise:.8f} = 0, пикселей Финляндии {tot[1] // (NF - 1)}, у озёр {lak[1] // (NF - 1)}', noise == 0 and tot[1] > 100000 and lak[1] > 10000, ps[0]['skin'])
                    chk(f'«{sname}» k {k}: мерцание Финляндии {fF:.2f} ≤ {TF}', fF <= TF)
                    chk(f'«{sname}» k {k}: мерцание у берегов озёр {fL:.2f} ≤ {TL}', fL <= TL)
                    # покой: озёра на месте, белых точек по берегам нет
                    X, Y, Z, okA = world(ps[0]); m, band = masks(X, Y, Z, ids, lk, fi)
                    yy = np.arange(H * DPR)[:, None] / DPR; m = m & okA & (yy > 100) & (yy < 755)
                    L0 = lum(fr[0]); fill = np.median(L0[m & ~band])
                    dark = float(np.mean(L0[m] < fill * .75)); dots = float(np.mean((L0 > fill + 40)[m & band]) * (m & band).sum() / m.sum())
                    chk(f'«{sname}» k {k}: озёра на месте — тёмных пикселей {dark * 100:.1f}% ≥ 2% (заливка {fill:.0f})', dark >= .02)
                    chk(f'«{sname}» k {k}: белых точек у берегов озёр {dots * 100:.2f}% ≤ 0,4%', dots <= .004)
                chk(f'«{sname}»: шар готов, ошибок на странице нет', ok and not errs, errs[:3])
                await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_flicker: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
