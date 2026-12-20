# W-165 (бэклог, разбор роли 17): «Глобус и шторка застревают после страницы страны при смене вкладки». Открыли страну или город,
# сменили вкладку в меню — шар оставался плоской картой страны, затемнённым (гашение соседей), с контуром страны и пином поверх
# шапки, дуги не возвращались. Причина: openTab закрывал страницу, только сбрасывая ui.selected, без curvBack (Б3-2).
# Данные — синтетические tests/fixtures/routes_four.json (дом Осло; Испания/Мадрид, Италия, Греция, Египет).
# На 393×852 и 375×667:
#  0) версия на экране = VERSION из js/app.js (Профиль, подвал; на 393×852, в конце — из Профиля шторка вкладок сворачивается, v308);
#  1) эталон каждой вкладки «Страны», «Путь», «Планы»: открыть страну и закрыть её штатным «‹» (closeCountry — тот же обзор,
#     flyOverview), повторным касанием вкладки поднять шторку до середины — камера (R, cx, cy, ракурс), верх шторки, снимок
#     шапки и полосы шара. Самовращение до касания выключено (ui.touched, как после касания пальцем), иначе эталон поворачивается;
#  2) на каждой из трёх вкладок: открыть страну (как тап по флагу, select) → дождаться страны в просвете (карта, гашение) → тап по
#     соседней вкладке; то же для города, открытого со страницы страны; и смена вкладки посреди полёта к стране (через 300 мс).
#     После смены, когда всё замерло: страница закрыта, шар снова шар (curv 1), без гашения и фокуса, дуги на месте; масштаб,
#     центр и ракурс шара — как у эталона этой вкладки (R ±2 %, центр ±3 px, ракурс < 1°); шторка на месте эталона (±3 px);
#     по отрисовке (снимок экрана): шапка (до низа #topbar) совпадает с эталоном (средняя разница < 4 из 255) — контура и пина
#     над шапкой нет; полоса шара между шапкой и шторкой по яркости как у эталона (±8 %, нет затемнения) и совпадает с ним (< 3);
#  3) ошибок страницы нет.
# Ждёт готовности экрана и конца движения (опрос состояния), без фиксированных пауз, кроме 300 мс «посреди полёта».
# Снимки (если задана SHOTS=<папка>) — каждый экран после смены вкладки.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_tab_switch.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from PIL import Image, ImageChops, ImageStat
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:500]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
ES, CITY = '724', 'Мадрид'
TABS = ('countries', 'years', 'plans')
NEXT = {'countries': 'years', 'years': 'plans', 'plans': 'countries'}
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
ST = """(() => { const g = _dbg.globe, u = _dbg.ui, sh = document.querySelector('#sheet').getBoundingClientRect(),
  top = document.querySelector('#topbar').getBoundingClientRect();
  return { tab: u.tab, sel: u.selected, city: u.cityView, lon: g.lon0, lat: g.lat0, R: g.R, cx: g.cx, cy: g.cy, k: g.k, curv: g.curv, dim: g.dim || 0, focus: g.focus || null,
    arcA: g.arcA == null ? 1 : g.arcA, still: !_dbg.anim && !_dbg.sheet.animating && !g.moving,
    pages: [...document.querySelectorAll('#pages > *')].filter(p => p.getBoundingClientRect().height > 0 && getComputedStyle(p).visibility !== 'hidden' && +getComputedStyle(p).opacity > 0.05).length,
    pgOn: document.body.classList.contains('pg-on'), ccMid: document.body.classList.contains('cc-mid'),
    sheetTop: sh.top, topBottom: top.bottom, topVis: +getComputedStyle(document.querySelector('#topbar')).opacity }; })()"""

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

async def settle(pg, timeout=8000):
    # всё замерло: нет полёта камеры и движения шторки, и состояние шара не меняется три опроса подряд
    prev, same = None, 0
    for _ in range(timeout // 120):
        s = await pg.evaluate(ST)
        key = (round(s['R'], 1), round(s['cx'], 1), round(s['cy'], 1), round(s['curv'], 3), round(s['dim'], 3), round(s['arcA'], 3), round(s['sheetTop'], 1))
        same = same + 1 if (s['still'] and key == prev) else 0
        prev = key
        if same >= 3: return s
        await asyncio.sleep(0.12)
    return await pg.evaluate(ST)

async def tab(pg, k):
    await pg.click(f'#tiles .tile[data-k={k}]')
    await until(pg, f"_dbg.ui.tab === '{k}'", 5000)

def crops(img, s, W):
    # шапка — от верха экрана до низа #topbar; полоса шара — от низа шапки до верха шторки
    y1 = int(max(20, s['topBottom'])); y2 = int(s['sheetTop'])
    return img.crop((0, 0, W, y1)).convert('L'), img.crop((0, y1, W, max(y1 + 10, y2))).convert('L')

def diff(a, b):
    if a.size != b.size: b = b.resize(a.size)
    return ImageStat.Stat(ImageChops.difference(a, b)).mean[0]

async def shot(pg):
    return Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')

async def run_vp(b, W, H):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    await until(pg, "!!window._dbg && document.querySelectorAll('#tiles .tile').length >= 4 && !document.body.classList.contains('intro') && !!document.querySelector('#stats .n')", 30000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    # самовращение до первого касания шара (autoSpin, шторка внизу) поворачивало бы эталон — как после касания пальцем, его нет
    await pg.evaluate("_dbg.ui.touched = true")
    # ——— 1) эталоны вкладок: на вкладке открыть страну и закрыть её штатным «‹» (closeCountry: select(null) + flyOverview — тот же
    # обзор, к которому шар летит при закрытии страны), затем повторным касанием вкладки поднять шторку до середины
    base = {}
    for k in ('years', 'plans', 'countries'):
        await tab(pg, k)
        await until(pg, "_dbg.sheet.snap !== 'peek'", 5000)
        await settle(pg)
        await pg.evaluate(f"_dbg.select('{ES}')")
        await until(pg, f"_dbg.ui.selected === '{ES}' && _dbg.globe.curv === 0 && _dbg.globe.dim > 0.99", 10000)
        await settle(pg)
        await pg.evaluate("_dbg.ui.touched = true")   # «Планы» при входе снова разрешают самовращение (v93)
        await pg.click('#sheet-body .sc-back')
        await until(pg, "_dbg.ui.selected === null", 5000)
        await settle(pg)
        if await pg.evaluate("_dbg.sheet.snap") == 'peek': await pg.click(f'#tiles .tile[data-k={k}]')   # v77: повторное касание вкладки — шторка до середины
        await until(pg, "_dbg.sheet.snap === 'mid'", 5000)
        s = await settle(pg)
        img = await shot(pg)
        base[k] = (s, *crops(img, s, W))
        if OUT: img.save(os.path.join(OUT, f'base_{W}_{k}.png'))
    chk(f'{W}×{H}: эталоны вкладок — шар, без гашения', all(base[k][0]['curv'] == 1 and base[k][0]['dim'] < 0.01 for k in base),
        {k: (base[k][0]['curv'], base[k][0]['dim']) for k in base})

    # ——— 2) страна / город / смена посреди полёта → соседняя вкладка
    for t0 in TABS:
        for kind in ('страна', 'город', 'посреди полёта'):
            if await pg.evaluate("_dbg.ui.tab") != t0: await tab(pg, t0)
            await settle(pg)
            await pg.evaluate(f"_dbg.select('{ES}')")
            if kind == 'посреди полёта':
                await asyncio.sleep(0.3)
            else:
                await until(pg, f"_dbg.ui.selected === '{ES}' && _dbg.globe.curv === 0 && _dbg.globe.dim > 0.99", 10000)
                if kind == 'город':
                    await settle(pg)
                    await pg.evaluate(f"(() => {{ const d = _dbg, c = d.store.country('{ES}'); d.openCity(c, d.store.city(c.id, '{CITY}')); }})()")
                    await until(pg, f"_dbg.ui.cityView === '{CITY}' && document.body.classList.contains('pg-on')", 10000)
                await settle(pg)
            t1 = NEXT[t0]
            await tab(pg, t1)
            s = await settle(pg)
            img = await shot(pg)
            if OUT: img.save(os.path.join(OUT, f'tab_{W}_{t0}_{kind.replace(" ", "_")}.png'))
            b0, bh, bg = base[t1]
            hd, gl = crops(img, s, W)
            tag = f'{W}×{H}: {t0} → {kind} → {t1}'
            chk(f'{tag}: страница закрыта (нет страны и города, страницы не видно)',
                s['sel'] is None and s['city'] is None and s['pages'] == 0 and not s['pgOn'] and not s['ccMid'], s)
            chk(f'{tag}: шар — снова шар, без гашения и контура фокуса, дуги на месте (curv {s["curv"]:.2f}, dim {s["dim"]:.2f}, arc {s["arcA"]:.2f})',
                s['curv'] == 1 and s['dim'] < 0.01 and s['focus'] is None and s['arcA'] > 0.99, s)
            dR = abs(s['R'] / b0['R'] - 1)
            dl = abs((s['lon'] - b0['lon'] + 540) % 360 - 180) + abs(s['lat'] - b0['lat'])
            chk(f'{tag}: масштаб, центр и ракурс шара как у вкладки (R {s["R"]:.0f} / {b0["R"]:.0f}, центр {s["cx"]:.0f},{s["cy"]:.0f} / {b0["cx"]:.0f},{b0["cy"]:.0f}, ракурс ±{dl:.1f}°)',
                dR < 0.02 and abs(s['cx'] - b0['cx']) < 3 and abs(s['cy'] - b0['cy']) < 3 and dl < 1, (s, b0))
            chk(f'{tag}: шторка на месте (верх {s["sheetTop"]:.0f} / {b0["sheetTop"]:.0f}), шапка видна',
                abs(s['sheetTop'] - b0['sheetTop']) < 3 and s['sheetTop'] < H - 120 and s['topVis'] > 0.9, (s, b0))
            dh = diff(hd, bh)
            chk(f'{tag}: шапка как в эталоне — контура и пина над ней нет (разница {dh:.1f})', dh < 4, dh)
            m, m0 = ImageStat.Stat(gl).mean[0], ImageStat.Stat(bg).mean[0]
            dg = diff(gl, bg)
            chk(f'{tag}: шар не затемнён и совпадает с эталоном (яркость {m:.1f} / {m0:.1f}, разница {dg:.1f})',
                abs(m - m0) < 0.08 * max(m0, 1) and dg < 3, (m, m0, dg))
    if W == 393:
        await tab(pg, 'profile')
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent")
        chk(f'версия на экране — {VERSION} (js/app.js)', NB(v) == f'Travel Lights, версия {VERSION}', v)
    chk(f'{W}×{H}: без ошибок страницы', not errs, errs)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        for W, H in ((393, 852), (375, 667)):
            await run_vp(b, W, H)
        await b.close()
    print('ok tab_switch' if all(RES) else 'FAIL tab_switch')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
