# v346 (было v333 в ветке; Роман: «4 ок» — снимок Земли 2048 с мип-уровнями, на 32 МБ меньше памяти телефона): высоты рельефа (js/fields.js, uHL) —
# img/hl6-2048.webp 2048×1024 с мип-уровнями вместо img/hl6.webp 4096×2048.
# Сценарий (390×844 @2, синтетика tests/fixtures/trips_main.json), две страницы: как в выпуске и ?hl=4096 (прежняя текстура — эталон):
#   1) версия на экране — из js/app.js;
#   2) скачан img/hl6-2048.webp, а img/hl6.webp — нет;
#   3) по WebGL: texImage2D текстуры высот (F.tHL) — 2048×1024, для неё вызван generateMipmap, MIN_FILTER = LINEAR_MIPMAP_LINEAR,
#      содержимое (readPixels через свой кадровый буфер) — пиксели файла img/hl6-2048.webp (RGB байт в байт в 4096 точках);
#      у эталона те же проверки дают 4096×2048 и img/hl6.webp — значит, проверка различает размеры;
#   4) снимки шара на k 1, 2, 3, 6 не пустые (на шаре есть суша и вода: разброс яркости) и близки к эталону: средняя разница
#      ≤ 3 из 255 и не больше трети того, что даёт весь рельеф высот (тот же кадр эталона с выключенными высотами, window._fnohl);
#   5) огни городов (канал B, v249 — Роман: «огни стали совсем незаметными»): в hl6-2048 B — среднее 2×2 огней hl6.webp; на шаре
#      вклад огней (кадр − кадр без огней) у 300 самых ярких точек — как у ?hl=4096 ±10 % на k 1 (Индия), 1,5 (Индия, Европа), 2 (Европа);
#      ближе k 1 это даёт поправка LTG в js/fields.js; v354: меряем на глобусе по умолчанию («Чёрный», skin g), эталон должен
#      светить не меньше LT_MIN (k 1 и 1,5 — 100, k 2 — 50: на «Чёрном»/«Синем» огни к k 2 гаснут как uNt², см. LT_MIN);
#   6) обновление со старой версии (в кэше глобуса только прежний hl6.webp) → новый sw.js кладёт hl6-2048 в кэш при установке →
#      без сети рельеф высот есть;
#   7) v346: каждый глобус из «Слоёв» (с v348 — «Синий» и «Чёрный»; «Тёмный» снят — выбор кнопкой слоёв, как человек) на общем виде (k 1):
#      шейдер переключился (F.skinNow), текстура высот та же (F.tHL 2048×1024), шар отрисован — в круге шара разброс яркости и
#      цветные пиксели, шары попарно различаются (выбор действительно меняет вид), ошибок нет. Снимки — globes-<вид>.png.
# Снимки: SHOTS=<папка>. Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_earth_tex.py — или sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
VIEWS = [('k1', 1.0, 20, 25), ('k2', 2.0, 10, 45), ('k3', 3.0, 75, 33), ('k6', 6.0, 86, 29)]   # Африка/Европа, Европа, Азия, Гималаи
LVIEWS = [('india_k1', 1.0, 80, 22), ('india_k1.5', 1.5, 80, 22), ('europe_k1.5', 1.5, 10, 48), ('europe_k2', 2.0, 10, 48)]   # огни видны до k ≈ 2,4
LT_TOL = 0.10       # огни: яркие точки как у 4096 ±10 % (замер в ветке v333: −6…+7 %; без поправки LTG было −17 % на k 1,5 и −40 % на k 2)
# v354: эталон 4096 должен заметно светить, иначе ±10 % — не проверка. Порог — по виду: огни гаснут с k (uNt = 1 − sm(1,55; 2,4; k),
# js/fields.js), а в программе SK («Синий» и «Чёрный», единственная с v348) ночь сама умножена на uNt — огонь ∝ uNt², на k 2 (uNt ≈ 0,46)
# это ≈ 0,3 от k 1,5. Замер (390×844 @2, Европа k 2, эталон 4096): «Чёрный» и «Синий» — 76 (одинаково, суша огни не глушит),
# прежний «Тёмный» (skin w, своя программа, огонь ∝ uNt; снят в v348) — 151. Порог 100 был подобран под «Тёмный»; на k 2 — 50.
LT_MIN = {1.0: 100, 1.5: 100, 2.0: 50}
MEAN_MAX = 3.0      # средняя разница с эталоном 4096, из 255
SHARE_MAX = 1 / 3   # и не больше трети вклада всего рельефа высот
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:300]}]'), flush=True)
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  // журнал WebGL: размер texImage2D и вызовы generateMipmap — по текстуре, привязанной к TEXTURE_2D в момент вызова
  const P = WebGLRenderingContext.prototype, ti = P.texImage2D, gm = P.generateMipmap;
  window.__texSz = new Map(); window.__mip = new Set();
  P.texImage2D = function (...a) { if (a.length >= 9 && a[0] === this.TEXTURE_2D && a[1] === 0) window.__texSz.set(this.getParameter(this.TEXTURE_BINDING_2D), [a[3], a[4]]); return ti.apply(this, a); };
  P.generateMipmap = function (t) { window.__mip.add(this.getParameter(this.TEXTURE_BINDING_2D)); return gm.call(this, t); };
})()""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
READY = "(() => { const F = window._fields; let l = F.jobs.length; for (const m of [F.blocks, F.blocks2]) for (const x of m.values()) if (x.loading || x.busy) l++; return l === 0; })()"
# текстура высот: размер (журнал texImage2D), мипы, фильтр; содержимое — readPixels уровня 0 через свой кадровый буфер
TEX = """(pts) => { const F = window._fields, gl = F.gl, t = F.tHL; if (!t) return null;
  const sz = window.__texSz.get(t), mip = window.__mip.has(t);
  const u = gl.getParameter(gl.ACTIVE_TEXTURE), b3 = (gl.activeTexture(gl.TEXTURE3), gl.getParameter(gl.TEXTURE_BINDING_2D));
  gl.bindTexture(gl.TEXTURE_2D, t); const min = gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER);
  gl.bindTexture(gl.TEXTURE_2D, b3); gl.activeTexture(u);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, px = [], q = new Uint8Array(4);
  if (st && sz) for (const [x, y] of pts) { if (x >= sz[0] || y >= sz[1]) { px.push(null); continue; } gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); px.push([q[0], q[1], q[2]]); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); window._dbg.globe.dirty = true;
  return { sz, mip, min: min === gl.LINEAR_MIPMAP_LINEAR ? 'LINEAR_MIPMAP_LINEAR' : min === gl.LINEAR ? 'LINEAR' : String(min), fb: st, px }; }"""

async def until(pg, expr, timeout=60000, step=200):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    return False

async def settle(pg, k, lon, lat):
    await pg.evaluate(f"() => {{ const d = window._dbg, g = d.globe; d.ui.touched = true; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }}")
    await asyncio.sleep(0.3)
    await until(pg, READY, 60000)
    await pg.evaluate("() => { window._dbg.globe.dirty = true; }")
    await until(pg, '!window._dbg.globe.dirty', 10000); await asyncio.sleep(1.2)
    pose = await pg.evaluate("() => { const g = window._dbg.globe; return [g.lon0, g.lat0, g.k]; }")
    assert abs((pose[0] - lon + 180) % 360 - 180) < 1e-5 and abs(pose[1] - lat) < 1e-5 and abs(pose[2] - k) < 1e-5, f"W-166: неверный ракурс {pose}, ожидается {lon, lat, k}"

async def shot(pg, name):
    b = await pg.screenshot()
    if OUT: open(os.path.join(OUT, name + '.png'), 'wb').write(b)
    return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.int16)

async def page(b, q, tag):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion='reduce')
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/index.html?intro=0{q}')
    ok = await until(pg, "window._fields && window._fields.ready && window._fields.lastG && window._fields.tHL && window._fields.iceOn", 120000)
    chk(f'{tag}: шар готов, высоты заведены', ok)
    assert await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro') && !document.getElementById('splash') && !window._dbg.sheet.animating && !window._dbg.anim", 30000), "W-166: запуск/камера не завершились"
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    return ctx, pg, errs

async def version(pg, tag):
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
    await pg.wait_for_selector('#profile .set-foot .v', state='attached')
    ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '').replace(/\\u00A0/g, ' ').trim()")
    chk(f'{tag}: версия на экране — {VERSION} (js/app.js)', ver == f'Travel Lights, версия {VERSION}', ver)

SKINS = [('b', 'Синий', 'blue'), ('g', 'Чёрный', 'black')]
async def skins(pg, errs, tag):
    # v346: оба глобуса (v353: выбор в «Оформлении») читают одну текстуру высот uHL (js/fields.js fsSrc(false/true)) — проверяем каждый на шаре
    got = {}
    for k, name, fn in SKINS:
        await pg.click('button.tile[data-k=profile]')   # v353: выбор глобуса — Профиль → Оформление (кнопки «Слои» нет)
        await pg.click('#profile .prof-look')
        await pg.wait_for_selector(f'[data-k="skin:{k}"]', state='visible')
        if not await pg.evaluate(f"!!document.querySelector('[data-k=\"skin:{k}\"]').classList.contains('on')"):
            await pg.click(f'[data-k="skin:{k}"]')
        on = await pg.evaluate(f"document.querySelector('[data-k=\"skin:{k}\"]').classList.contains('on')")
        await pg.keyboard.press('Escape')
        await until(pg, "!document.querySelector('.modal.look')", 5000); await asyncio.sleep(0.5)
        await pg.click('button.tile[data-k=countries]'); await asyncio.sleep(1.0)
        await settle(pg, 1.0, 20, 25)
        st = await pg.evaluate("(() => { const F = window._fields; return { skin: F.skinNow, sz: window.__texSz.get(F.tHL) || null, c: (() => { const g = window._dbg.globe; return [g.cx, g.cy, g.R]; })() }; })()")
        a = await shot(pg, f'globes-{fn}')
        cx, cy, R = [v * 2 for v in st['c']]   # снимок @2
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        m = (xx - cx) ** 2 + (yy - cy) ** 2 < (R * 0.9) ** 2
        m[int(a.shape[0] * .72):] = False   # без шторки внизу
        px = a[m]; lum = px.mean(axis=1); sat = px.max(axis=1) - px.min(axis=1)
        chk(f'{tag}: «{name}» — выбран в «Слоях», шейдер {st["skin"]}, высоты {st["sz"]}', on and st['skin'] == k and st['sz'] == [2048, 1024], [on, st])
        # v348: «Чёрный» — почти нейтральный (оникс + тауп), у него порог цветных точек 12 %, у «Синего» — 20 %
        smin = 0.12 if k == 'g' else 0.2
        chk(f'{tag}: «{name}» — шар отрисован (точек {m.sum()}, разброс яркости {lum.std():.1f} ≥ 8, цветных {np.mean(sat > 12) * 100:.1f}% ≥ {smin * 100:.0f}%)',
            m.sum() > 50000 and lum.std() >= 8 and np.mean(sat > 12) >= smin)
        got[k] = px
    for i in range(len(SKINS)):
        for j in range(i + 1, len(SKINS)):
            a, b = SKINS[i], SKINS[j]; n = min(len(got[a[0]]), len(got[b[0]]))
            d = np.abs(got[a[0]][:n] - got[b[0]][:n]).mean()
            chk(f'{tag}: «{a[1]}» и «{b[1]}» различаются на шаре (средняя разница {d:.1f} ≥ 4)', d >= 4)
    chk(f'{tag}: глобусы «Слоёв» — ошибок на странице нет', not errs, errs[:3])
    # вернуть «Чёрный» (по умолчанию с v348; было «Тёмный» skin:w — снят в v348, тест ждал его 30 с). v354: кнопки «Слои» нет (v353) —
    # как и выше, через Профиль → Оформление
    await pg.click('button.tile[data-k=profile]'); await pg.click('#profile .prof-look')
    await pg.wait_for_selector('[data-k="skin:g"]', state='visible')
    await pg.click('[data-k="skin:g"]'); await pg.keyboard.press('Escape')
    await until(pg, "!document.querySelector('.modal.look')", 5000)
    await pg.click('button.tile[data-k=countries]'); await asyncio.sleep(1.0)

# v347: имя кэша глобуса — из sw.js (в v347 GLOBE поднят до world-globe-3: новые поля img/fv4 и data/geo)
GLOBE = re.search(r"^const GLOBE = '([^']+)';", open(os.path.join(ROOT, 'sw.js'), encoding='utf8').read(), re.M).group(1)
GL_HL = "caches.open('" + GLOBE + "').then(c => c.keys()).then(r => r.map(x => new URL(x.url).pathname).filter(p => /\\/img\\/hl6/.test(p)).sort())"
async def upgrade(b):
    # v346 (было v333 в ветке; приёмка): обновление со старой версии — в кэше глобуса лежит прежний img/hl6.webp, а img/hl6-2048.webp нет (как у v344).
    # Новый sw.js (другой адрес скрипта — браузер ставит его заново: install → activate) должен сам положить hl6-2048 в кэш глобуса
    # и только тогда убрать hl6.webp; затем запуск без сети — рельеф высот есть (F.tHL), hl6-2048 отдан из кэша.
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion='reduce')
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    HL_READY = "window._fields && window._fields.ready && window._fields.tHL"
    await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
    await until(pg, HL_READY, 120000)
    reg = await pg.evaluate("navigator.serviceWorker.register('sw.js?t=old').then(() => navigator.serviceWorker.ready).then(r => r.active && r.active.state)")
    await pg.reload(); ok = await until(pg, HL_READY + " && !!navigator.serviceWorker.controller", 120000)
    await until(pg, READY, 60000)
    # «как у v344»: hl6-2048 из кэша глобуса убрать, положить прежний hl6.webp
    # (fetch идёт через sw.js — он и сам кладёт ответ в кэш глобуса под тем же чистым путём)
    old = await pg.evaluate("caches.open('" + GLOBE + "').then(async c => { await c.delete('img/hl6-2048.webp'); await c.put('img/hl6.webp', await fetch('img/hl6.webp')); }).then(() => " + GL_HL + ")")
    chk('обновление: исходное состояние как у v344 (в кэше глобуса только hl6.webp)', reg in ('activating', 'activated') and ok and old == ['/img/hl6.webp'], [reg, ok, old])
    st = await pg.evaluate("""navigator.serviceWorker.register('sw.js').then(r => new Promise(res => { const w = r.installing || r.waiting || r.active;
      if (!w) return res('none'); if (w.state === 'activated' || w.state === 'redundant') return res(w.state); w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') res(w.state); }); }))""")
    gl =await pg.evaluate(GL_HL)
    chk('обновление: новый sw.js поставлен, в кэше глобуса hl6-2048.webp, прежний hl6.webp убран', st == 'activated' and gl == ['/img/hl6-2048.webp'], [st, gl])
    await ctx.set_offline(True)
    await pg.reload()
    off = await until(pg, HL_READY, 60000)
    src = await pg.evaluate("performance.getEntriesByType('resource').map(e => e.name.split('?')[0].split('/').pop()).filter(n => /^hl\\d/.test(n))")
    chk('обновление → без сети: рельеф высот есть (текстура заведена из img/hl6-2048.webp в кэше)', off and src == ['hl6-2048.webp'], [off, src])
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'earth_upgrade_offline.png'))
    chk('обновление: ошибок на странице нет', not errs, errs[:3])
    await ctx.close()

async def main():
    rng = np.random.default_rng(333)
    PTS = [[int(x), int(y)] for x, y in zip(rng.integers(0, 2048, 4096), rng.integers(0, 1024, 4096))]
    FILE = {u: np.asarray(Image.open(os.path.join(ROOT, u)).convert('RGB')) for u in ('img/hl6-2048.webp', 'img/hl6.webp')}
    shots, lights, lskin = {}, {}, {}
    # файл: R/G — уменьшенные высоты; B (огни) — ровно среднее 2×2 огней hl6.webp (= мип-уровень 1 прежней текстуры 4096)
    S, N2 = FILE['img/hl6.webp'][..., 2].astype(np.float64), FILE['img/hl6-2048.webp'][..., 2].astype(np.int16)
    MB = np.floor(S.reshape(1024, 2, 2048, 2).mean(axis=(1, 3)) + .5).astype(np.int16)
    chk(f'файл hl6-2048: огни (B) — среднее 2×2 огней hl6.webp (расхождение {int(np.abs(N2 - MB).max())} ≤ 1), максимум {N2.max()}', int(np.abs(N2 - MB).max()) <= 1)
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            for q, tag, W, H, url in (('', 'v' + VERSION, 2048, 1024, 'img/hl6-2048.webp'), ('&hl=4096', 'эталон ?hl=4096', 4096, 2048, 'img/hl6.webp')):
                ctx, pg, errs = await page(b, q, tag)
                got = await pg.evaluate("() => performance.getEntriesByType('resource').map(e => e.name.split('?')[0].split('/').pop()).filter(n => /^hl\\d/.test(n))")
                chk(f'{tag}: скачан только {url.split("/")[-1]}', got == [url.split('/')[-1]], got)
                t = await pg.evaluate(TEX, PTS)
                chk(f'{tag}: текстура высот {W}×{H} (texImage2D)', t and t['sz'] == [W, H], t and t['sz'])
                chk(f'{tag}: мип-уровни построены (generateMipmap) и включены (MIN_FILTER = LINEAR_MIPMAP_LINEAR)', t and t['mip'] and t['min'] == 'LINEAR_MIPMAP_LINEAR', t and [t['mip'], t['min']])
                F = FILE[url]
                same = t and t['fb'] and all(v is not None and list(F[y, x]) == v for (x, y), v in zip(PTS, t['px']))
                bad = t and t['fb'] and sum(1 for (x, y), v in zip(PTS, t['px']) if v is None or list(F[y, x]) != v)
                chk(f'{tag}: в текстуре — пиксели {url} (RGB, {len(PTS)} точек)', same, f'не совпало {bad}' if t else t)
                for name, k, lon, lat in VIEWS:
                    await settle(pg, k, lon, lat)
                    shots[(tag[:1], name)] = await shot(pg, f'earth_{"new" if q == "" else "ref"}_{name}')
                    if q:   # тот же кадр эталона без высот — сколько вообще даёт рельеф hl
                        await pg.evaluate("() => { window._fnohl = 1; window._dbg.globe.dirty = true; }")
                        await until(pg, '!window._dbg.globe.dirty', 10000); await asyncio.sleep(0.8)
                        shots[('0', name)] = await shot(pg, f'earth_nohl_{name}')
                        await pg.evaluate("() => { window._fnohl = 0; window._dbg.globe.dirty = true; }")
                lskin[tag[:1]] = await pg.evaluate('window._fields.skinNow')   # v354: огни меряем на глобусе по умолчанию — «Чёрный» (g)
                for name, k, lon, lat in LVIEWS:   # огни: кадр с огнями − тот же кадр без огней (F.lightsOn)
                    await settle(pg, k, lon, lat)
                    on = await shot(pg, f'lights_{"new" if q == "" else "ref"}_{name}')
                    await pg.evaluate("() => { window._fields.lightsOn = false; window._dbg.globe.dirty = true; }")
                    await until(pg, '!window._dbg.globe.dirty', 10000); await asyncio.sleep(0.8)
                    off = await shot(pg, f'lights_{"new" if q == "" else "ref"}_{name}_off')
                    await pg.evaluate("() => { window._fields.lightsOn = true; window._dbg.globe.dirty = true; }")
                    h = on.shape[0]; dl = (on - off)[int(h * .12):int(h * .72)].sum(axis=2).astype(float)
                    lights[(tag[:1], name)] = np.sort(dl.ravel())[::-1][:300].mean()
                if not q: await skins(pg, errs, tag)
                await version(pg, tag)
                chk(f'{tag}: ошибок на странице нет', not errs, errs[:3])
                await ctx.close()
            await upgrade(b)
        finally:
            await b.close()
    for name, k, lon, lat in VIEWS:
        A, R, N = shots[('v', name)], shots[('э', name)], shots[('0', name)]
        h = A.shape[0]; G = A[int(h * .12):int(h * .72)]   # полоса шара: без шапки и шторки
        lum = G.mean(axis=2)
        chk(f'k {k:g}: снимок не пустой (разброс яркости шара {lum.std():.1f} ≥ 12, светлых точек {np.mean(lum > 60) * 100:.1f}% ≥ 2%)', lum.std() >= 12 and np.mean(lum > 60) >= 0.02)
        d = np.abs(A - R).mean(); r = np.abs(N - R).mean(); p99 = np.percentile(np.abs(A - R).max(axis=2), 99)
        chk(f'k {k:g}: близко к эталону 4096 — средняя разница {d:.2f} ≤ {MEAN_MAX} (99% ≤ {p99:.0f}), это {d / max(r, 1e-6) * 100:.0f}% от вклада рельефа ({r:.2f}) ≤ {SHARE_MAX * 100:.0f}%',
            d <= MEAN_MAX and d <= SHARE_MAX * r)
    for name, k, lon, lat in LVIEWS:
        a, r = lights[('v', name)], lights[('э', name)]
        chk(f'огни {name} (k {k:g}, глобус {lskin.get("v")}/{lskin.get("э")}): яркие огни (300 самых ярких точек вклада) {a:.0f} против {r:.0f} у 4096 (эталон ≥ {LT_MIN[k]}) — {(a / max(r, 1e-6) - 1) * 100:+.1f}% (не больше ±{LT_TOL * 100:.0f}%)',
            lskin.get('v') == lskin.get('э') == 'g' and r >= LT_MIN[k] and abs(a / r - 1) <= LT_TOL)
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_earth_tex: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
