# W-155 (Роман 21.12: «Рельеф: A»): рельеф сквозь «Мягкую» заливку своих стран — вариант A «тени сквозь заливку» (js/fields.js, RV),
# тень не темнее .8 от заливки (иначе тёмные пятна у ледников Валлиса).
# Сценарий (390×844 @2, тёмная тема, синтетика tests/fixtures/routes_four.json: «был» — Швейцария, Австрия, Италия, Грузия, Армения,
# Перу, Чили, Боливия; городов и дома нет), Альпы 9,4° в. д., 46,3° с. ш., k 28 — та же точка, что в замерах W-155 (DESIGN.md).
# Эталон «без правки» — та же страница, но js/fields.js отдаётся с пустой формулой RV (const RV = ``); если RV в файле нет
# (старый код) — файл отдаётся как есть, эталон совпадает с проверяемым кадром, и проверка прироста рельефа падает.
# На глобусах «Синий» и «Чёрный», заливка «Мягкая» (world-own-fill-level = s):
#   1) версия страницы = js/app.js;
#   2) рельеф внутри своих: среднее |L − размытие L (σ 12 px)| в маске своих стран (разница с кадром «Заливать свои: нет», сужена на 8 px,
#      низ экрана не считаем) — выше эталона не меньше чем на REL_GAIN (замер: +40…+41 %) и не меньше REL_MIN (эталон ≈ 19,5, A ≈ 27,5);
#   3) средняя яркость своих — как у эталона ±2 % (замер: +0,8…+0,9 %);
#   4) глубоких пятен нет: точек своих, которые темнее эталона больше чем на 25 из 255, — не больше DEEP_MAX (замер: 0,001 %;
#      без ограничения тени — 0,7 %);
#   5) ошибок страницы и консоли нет.
# «Сильная» (без world-own-fill-level) на «Чёрном»: кадр совпадает с эталоном (средняя разница своих ≤ 0,3 из 255) — вариант A её не трогает.
# Снимки: SHOTS=<папка>. Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_relief_soft.py — или sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image, ImageFilter
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
SRC = open(os.path.join(ROOT, 'js/fields.js'), encoding='utf8').read()
REF = re.sub(r"const RV = `[^`]*`;", 'const RV = ``;', SRC, count=1)   # эталон «без правки»; на старом коде RV нет — REF == SRC
PLACE = (9.4, 46.3, 28)
REL_GAIN = 0.25     # рельеф своих выше эталона не меньше чем на 25 % (замер +40 %; ориентир задачи — не меньше +30 %)
REL_MIN = 23.5      # и сам не меньше 23,5 (эталон 19,5, A 27,5)
L_TOL = 0.02        # яркость своих ±2 %
DEEP_MAX = 0.001    # доля своих, темнее эталона > 25 из 255 (0,1 %)

base = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
cat = {r[0]: r for r in json.load(open(os.path.join(ROOT, 'data/catalog.json'), encoding='utf8'))['catalog']}
VIS = ['CH', 'AT', 'IT', 'GE', 'AM', 'PE', 'CL', 'BO']
DATA = dict(base)
DATA['countries'] = [{'id': cat[i][1], 'iso2': i, 'name': cat[i][2], 'continent': cat[i][3], 'region': cat[i][4], 'un': True,
                      'status': 'visited', 'years': [2023], 'cities': [], 'places': []} for i in VIS]
DATA['home'] = None; DATA['homes'] = []
for k in ('trips', 'routes', 'plans', 'wish'):
    if isinstance(DATA.get(k), list): DATA[k] = []

RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:300]}]'), flush=True)

def init(skin, level, fill):
    kv = [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1'], ['world-own-fill', '1' if fill else '0']]
    if level: kv.append(['world-own-fill-level', level])
    if skin == 'b': kv.append(['world-globe-skin', 'b'])
    return """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of %s) localStorage.setItem(k, v); })()""" % (json.dumps(json.dumps(DATA, ensure_ascii=False)), json.dumps(kv))

HIDE = "document.querySelectorAll('#topbar,#stats,#btn-add,#summit,#dateline,#mapctl,#sheet,#toast,#modals,#splash,#tiles').forEach(e => e.style.setProperty('visibility', 'hidden', 'important'))"
READY = "(() => { const F = window._fields; let l = F.jobs.length; for (const m of [F.blocks, F.blocks2]) for (const x of m.values()) if (x.loading || x.busy) l++; return l === 0 && !(F.pkP && F.pkP.loading); })()"

async def until(pg, expr, timeout=60000, step=200):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    return False

async def frame(b, skin, level, fill, ref, tag):
    """Кадр Альп: skin b/g, уровень заливки (None — «Сильная»), заливка вкл/выкл, ref — эталон «без правки»."""
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True,
                              reduced_motion='reduce', service_workers='block')
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    if ref:
        async def sub(r, *_a): await r.fulfill(status=200, content_type='text/javascript', body=REF)
        await ctx.route(f'http://localhost:{PORT}/js/fields.js*', sub)
    await ctx.add_init_script(init(skin, level, fill))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    try:
        await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
        ok = await until(pg, "window._fields && window._fields.ready && window._fields.lastG && window._fields.tHL && window._fields.iceOn", 120000)
        await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')", 30000)
        v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
        st = await pg.evaluate("({ skin: window._fields.skinNow, fl: localStorage.getItem('world-own-fill-level') })")
        await pg.evaluate(HIDE)
        lon, lat, k = PLACE
        await pg.evaluate(f"() => {{ const d = window._dbg, g = d.globe; d.ui.touched = true; g.lon0 = {lon}; g.lat0 = {lat}; g.k = {k}; g.dirty = true; }}")
        await asyncio.sleep(0.4)
        ok = await until(pg, READY, 90000) and ok
        for _ in range(3):
            await pg.evaluate("() => { window._dbg.globe.dirty = true; }")
            await until(pg, '!window._dbg.globe.dirty', 10000); await asyncio.sleep(0.8)
        png = await pg.screenshot()
        if OUT: open(os.path.join(OUT, f'relief-{tag}.png'), 'wb').write(png)
        chk(f'{tag}: шар готов, глобус {st["skin"]}, заливка {st["fl"] or "h"}, версия {v}', ok and v == VERSION and st['skin'] == skin and st['fl'] == level, [ok, v, st])
        chk(f'{tag}: ошибок страницы нет', not errs, errs[:3])
        return Image.open(io.BytesIO(png)).convert('RGB')
    finally:
        await ctx.close()

def L(a): return a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114
def own_mask(fill, nofill):
    a, b = np.asarray(fill).astype(np.float32), np.asarray(nofill).astype(np.float32)
    own = (np.abs(a - b).sum(-1) > 18).astype(np.uint8) * 255
    m = np.asarray(Image.fromarray(own).filter(ImageFilter.MinFilter(17))) > 0   # сужение на 8 px от края своих
    m[1520:, :] = False   # низ экрана не считаем
    return m
def rel(im, m):
    l = L(np.asarray(im).astype(np.float32)); lb = L(np.asarray(im.filter(ImageFilter.GaussianBlur(12))).astype(np.float32))
    return float(np.abs(l - lb)[m].mean()), float(l[m].mean()), l

async def main():
    print(f'эталон «без правки»: {"формула RV убрана" if REF != SRC else "RV в js/fields.js нет — эталон = файл как есть"}', flush=True)
    async with async_playwright() as p:
        b = await launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            for skin, name in (('b', 'Синий'), ('g', 'Чёрный')):
                new = await frame(b, skin, 's', True, False, f'{name}, Мягкая')
                ref = await frame(b, skin, 's', True, True, f'{name}, Мягкая, эталон')
                nof = await frame(b, skin, 's', False, True, f'{name}, без заливки')
                m = own_mask(ref, nof)
                chk(f'{name}: маска своих в Альпах не пустая ({int(m.sum())} точек)', m.sum() > 200000)
                rn, ln, lN = rel(new, m); rr, lr, lR = rel(ref, m)
                gain = rn / rr - 1 if rr else 0
                chk(f'{name}: рельеф своих {rn:.1f} против {rr:.1f} без правки ({gain * 100:+.0f} % ≥ +{REL_GAIN * 100:.0f} %, ≥ {REL_MIN})',
                    gain >= REL_GAIN and rn >= REL_MIN)
                chk(f'{name}: яркость своих {ln:.1f} против {lr:.1f} ({(ln / lr - 1) * 100:+.1f} %, допуск ±{L_TOL * 100:.0f} %)', abs(ln / lr - 1) <= L_TOL)
                deep = float(((lR - lN)[m] > 25).mean())
                chk(f'{name}: глубоких теней (темнее эталона > 25 из 255) {deep * 100:.3f} % ≤ {DEEP_MAX * 100:.1f} %', deep <= DEEP_MAX)
            # «Сильная» не меняется (uFl = 1)
            hn = await frame(b, 'g', None, True, False, 'Чёрный, Сильная')
            hr = await frame(b, 'g', None, True, True, 'Чёрный, Сильная, эталон')
            hf = await frame(b, 'g', None, False, True, 'Чёрный, Сильная, без заливки')
            m = own_mask(hr, hf)
            d = float(np.abs(np.asarray(hn).astype(np.float32) - np.asarray(hr).astype(np.float32)).sum(-1)[m].mean())
            chk(f'Чёрный: «Сильная» как без правки (средняя разница своих {d:.2f} ≤ 0,3; точек {int(m.sum())})', d <= 0.3 and m.sum() > 200000)
        finally:
            await b.close()
    print('ok' if all(RES) else 'FAIL', f'{sum(RES)}/{len(RES)}', flush=True)
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
