# v273 (Б3, роль 8; Роман 17.12: «все страны помещаются вверх неравномерно», «из страны глобуса… разворачивается в страну карты»,
# «соседние страны вокруг и океаны гаснут»). На 390×844 открывает 12 стран (как с шара: select со spin) и проверяет единое правило
# размера на плоской карте: рамка главной части (globe.fitBox при curv 0) — 82 % ширины или 80 % высоты просвета (±3 % по связывающей
# стороне), центр рамки — центр просвета (±6 px); после подъёма — карта (curv 0), гашение 1, k = k просвета, полёт закончен.
# Затем: «‹» — за ≤ 620 мс шар (curv 1), гашения нет, дуги вернулись; reduce-motion — карта сразу после подъёма; колесо/щипок ниже
# 0,6·k просвета закрывает страну; Антарктида — без разворота. pageerror = 0.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_band_fit.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
data = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })()""" % json.dumps(json.dumps(data, ensure_ascii=False))
MEAS = """(id) => { const g = window._dbg.globe, s = window._dbg.store; const ex = g.detail && g.detail.extra && g.detail.extra.get(id); const rings = (ex && ex.length ? ex : (g.hi || g.lo).get(id)) || []; const c = s.country(id) || s.byId.get(id);
  const b = g.fitBox(rings, c && c.cities ? c.cities : [], g.lon0, g.lat0, g.R, g.curv); if (!b) return null;
  const sh = document.querySelector('#sheet').getBoundingClientRect().top, sat = window._dbg.sheet.sat || 0, bd = window._dbg.band;
  return { box: [g.cx + b.x0, g.cy + b.y0, g.cx + b.x1, g.cy + b.y1], band: [sat + 8, sh], W: innerWidth, k: g.k, bk: bd ? bd.k : null, curv: g.curv, dim: g.dim || 0, anim: !!window._dbg.anim, name: document.querySelector('.sheet-cc h1')?.textContent }; }"""
ST = "() => { const g = window._dbg.globe, b = window._dbg.band; return { curv: +g.curv.toFixed(3), k: +g.k.toFixed(2), dim: +(g.dim || 0).toFixed(2), arc: g.arcA == null ? 1 : +g.arcA.toFixed(2), sel: window._dbg.ui.selected, bk: b ? +b.k.toFixed(2) : null, anim: !!window._dbg.anim }; }"
OPEN = "(id) => { const s = window._dbg.store; const cat = s.byId.get(id); s.ghost = s.country(id) ? null : s.ghostOf(cat); window._dbg.select(id, null, { spin: true }); }"
LIST = [('Канада', '124'), ('Алжир', '012'), ('Россия', '643'), ('Индия', '356'), ('Гренландия', '304'), ('Чили', '152'), ('Норвегия', '578'), ('Япония', '392'), ('США', '840'), ('Франция', '250'), ('Непал', '524'), ('Израиль', '376')]
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:300]}]'), flush=True)
async def settled(pg, want_curv, timeout=4000):
    s = None
    for _ in range(timeout // 100):
        s = await pg.evaluate(ST)
        if not s['anim'] and s['curv'] == want_curv: return s
        await asyncio.sleep(0.1)
    return s
async def boot(p, rmot=False):
    br = await launch(p, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion='reduce' if rmot else 'no-preference')
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
    await pg.wait_for_function('() => window._fields && window._fields.ready && window._fields.lastG', timeout=90000)
    await pg.wait_for_function('() => !document.body.classList.contains("intro") && !window._dbg.sheet.animating', timeout=30000)
    await pg.wait_for_timeout(1200)   # хвост заставки (snapTo peek, introLayout)
    return br, pg, errs
async def main():
    async with async_playwright() as p:
        br, pg, errs = await boot(p)
        for name, cid in LIST:
            await pg.evaluate(OPEN, cid)
            await pg.wait_for_timeout(2200); await settled(pg, 0)
            m = await pg.evaluate(MEAS, cid)
            if not m: chk(f'{name}: контур', False); continue
            x0, y0, x1, y1 = m['box']; t0, t1 = m['band']; av = t1 - t0; W = m['W']
            fw, fh = (x1 - x0) / (0.82 * W), (y1 - y0) / (0.80 * av); fill = max(fw, fh)
            dcx, dcy = (x0 + x1) / 2 - W / 2, (y0 + y1) / 2 - (t0 + t1) / 2
            chk(f'{name}: карта (curv 0), гашение 1, k = k просвета', m['curv'] == 0 and m['dim'] == 1 and not m['anim'] and m['bk'] and abs(m['k'] - m['bk']) < 0.02, m)
            chk(f'{name}: рамка {fw*100:.0f} % ширины / {fh*100:.0f} % высоты (82/80 ±3), центр {dcx:+.1f},{dcy:+.1f} px (±6)', abs(fill - 1) <= 0.03 and abs(dcx) <= 6 and abs(dcy) <= 6)
            if OUT: await pg.screenshot(path=os.path.join(OUT, f'band-{cid}.png'))
            await pg.evaluate("""() => {
              document.querySelector('.sc-back').addEventListener('click', () => {
                const start = performance.now(), v = window.__qaBackFrames = [];
                const step = () => { const dt = performance.now()-start; v.push(Math.round(dt)); if(dt < 1000) requestAnimationFrame(step); };
                requestAnimationFrame(step);
              }, {once: true, capture: true});
            }""")
            await pg.click('.sc-back'); await pg.wait_for_timeout(150); s1 = await pg.evaluate(ST)
            await pg.wait_for_timeout(500); s2 = await pg.evaluate(ST)
            frames = await pg.evaluate("window.__qaBackFrames || []")
            chk(f'{name}: «‹» — разворот обратно начался, за ≤ 650 мс шар, гашения нет, дуги вернулись', s1['sel'] is None and s1['curv'] > 0 and s2['curv'] == 1 and s2['dim'] == 0 and s2['arc'] == 1, (s1, s2, {'raf_ms': frames}))
            await pg.wait_for_timeout(1200)
        # отдаление колесом ниже 0,6·k просвета — страна закрывается (как щипок)
        await pg.evaluate(OPEN, '250'); await pg.wait_for_timeout(2200); await settled(pg, 0)
        await pg.mouse.move(195, 215)
        for i in range(12): await pg.mouse.wheel(0, 120); await pg.wait_for_timeout(40)
        await pg.wait_for_timeout(700); s = await settled(pg, 1)
        chk('отдаление ниже 0,6·k просвета закрывает страну (шар)', s['sel'] is None and s['curv'] == 1, s)
        await pg.wait_for_timeout(800)
        await pg.evaluate(OPEN, '010'); await pg.wait_for_timeout(2200); s = await settled(pg, 1)
        chk('Антарктида: без разворота (шар), гашения нет', s['curv'] == 1 and s['dim'] == 0 and s['sel'] == '010', s)
        await pg.click('.sc-back'); await pg.wait_for_timeout(1000)
        chk('pageerror = 0', not errs, errs[:2])
        await br.close()
        # reduce-motion: карта сразу после подъёма, назад — сразу шар
        br, pg, errs = await boot(p, True)
        await pg.evaluate(OPEN, '124'); s = await settled(pg, 0, timeout=8000)
        chk('reduce-motion: карта (curv 0), гашение 1, дуги скрыты', s['curv'] == 0 and s['dim'] == 1 and s['arc'] == 0 and s['sel'] == '124', s)
        # Состояние непосредственно после синхронного обработчика (без запасных 300 мс).
        s = await pg.evaluate(f"() => {{ document.querySelector('.sc-back').click(); return ({ST})(); }}")
        chk('reduce-motion: назад — сразу шар, гашения нет, дуги видны', s['curv'] == 1 and s['dim'] == 0 and s['arc'] == 1 and s['sel'] is None, s)
        chk('reduce-motion: pageerror = 0', not errs, errs[:2])
        await br.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_band_fit: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
