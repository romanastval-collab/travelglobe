# v28x (Роман 18.12: «нужно вернуть кнопку слои — добавить туда выбор карта или глобус — нарисовать плоскую карту, все особенности взять
# у нашего глобуса — ни в коем случае не выпрямлять наш глобус — просто нарисовать — и не нужно чтобы карта была как-то обрывистой, карта
# должна быть всегда в рамках экрана»). На 390×844, вид «Карта» (localStorage world-view = map):
# 1) «Слои» видны; весь мир (кнопка обзора) — карта по ширине экрана (край в край ±0,5 px), по вертикали — по середине просвета (±1 px);
# 2) сдвиг пальцем до упора влево / вправо / вверх / вниз на самом мелком масштабе и на k 3 (Европа) — край карты не заходит внутрь
#    экрана (по вертикали — внутрь просвета до шторки), и упор достигается (край ровно у края экрана, ±0,5 px); щипок мельче «по ширине» — нет;
# 3) страна в шторке (Италия, Канада, Чили) — без разворота (curv 1), гашение 1, рамка главной части — 82 % ширины или 80 % высоты
#    просвета (±3 %); центр рамки — центр просвета (±6 px), если край карты не мешает (Канада упирается в 84° с.: только «в рамках»);
#    «‹» — гашение 0;
# 4) шторка «Вид»: две карточки, выбранная — текущий вид; «Глобус» → шар (mapMode false, world-view = globe), «Карта» → карта;
# 5) вкладки «Путь» и «Планы» на карте открываются; pageerror = 0.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_flatmap.py — или весь набор: sh tests/run.sh
import asyncio, json, os, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
data = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); localStorage.setItem('world-view', 'map'); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })()""" % json.dumps(json.dumps(data, ensure_ascii=False))
ST = "() => { const g = window._dbg.globe; const r = g.mapRect(); return { map: g.mapMode, k: g.k, minK: g.mapMinK(), rect: r, band: g.mapBand, w: g.w, curv: g.curv, dim: g.dim || 0, anim: !!window._dbg.anim, sel: window._dbg.ui.selected, lv: localStorage.getItem('world-view') }; }"
OPEN = "(id) => { const s = window._dbg.store; const cat = s.byId.get(id); s.ghost = s.country(id) ? null : s.ghostOf(cat); window._dbg.select(id, null, { spin: true }); }"
BOX = """() => { const g = window._dbg.globe, s = window._dbg.store, id = window._dbg.ui.selected; const ex = g.detail && g.detail.extra && g.detail.extra.get(id);
  const rings = (ex && ex.length ? ex : (g.hi || g.lo).get(id)) || [], c = s.country(id) || s.byId.get(id), m = g.mapBox(rings, c && c.cities ? c.cities : []); g.frame(); const R = g.R;
  const sh = document.querySelector('#sheet').getBoundingClientRect().top, sat = window._dbg.sheet.sat || 0;
  return { box: [g.cx + R * (m.x0 - g._mx), g.cy - R * (m.y1 - g._my), g.cx + R * (m.x1 - g._mx), g.cy - R * (m.y0 - g._my)], band: [sat + 8, sh], W: innerWidth, rect: g.mapRect(), curv: g.curv, dim: g.dim || 0, anim: !!window._dbg.anim }; }"""
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:300]}]'), flush=True)
def inframe(s):
    r, (bt, bb), w = s['rect'], s['band'], s['w']
    hor = r[0] <= 0.5 and r[2] >= w - 0.5
    ver = (abs((r[1] + r[3]) / 2 - (bt + bb) / 2) <= 1) if r[3] - r[1] <= bb - bt + 0.5 else (r[1] <= bt + 0.5 and r[3] >= bb - 0.5)
    return hor and ver and s['k'] >= s['minK'] - 1e-6
async def drag(pg, dx, dy, n):
    worst = []
    for _ in range(n):
        await pg.mouse.move(195, 380); await pg.mouse.down()
        for i in range(1, 9): await pg.mouse.move(195 + dx * i / 8, 380 + dy * i / 8); s = await pg.evaluate(ST); worst.append(inframe(s))
        await pg.mouse.up(); await pg.wait_for_timeout(450)
        s = await pg.evaluate(ST); worst.append(inframe(s))
    return all(worst), s
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
        await pg.wait_for_function('() => window._fields && window._fields.ready && window._fields.lastG', timeout=90000)
        await pg.wait_for_function('() => !document.body.classList.contains("intro") && !window._dbg.sheet.animating', timeout=30000)
        await pg.wait_for_timeout(1200)
        s = await pg.evaluate(ST)
        chk('вид «Карта» из world-view, «Слои» видны', s['map'] and await pg.is_visible('#btn-map'), s)
        await pg.click('#btn-overview'); await pg.wait_for_timeout(1500)
        s = await pg.evaluate(ST); r = s['rect']
        chk(f'весь мир: по ширине {r[0]:.1f}…{r[2]:.1f} (0…{s["w"]}), k = min {s["k"]:.3f}, по середине просвета', abs(r[0]) <= 0.5 and abs(r[2] - s['w']) <= 0.5 and abs(s['k'] - s['minK']) < 1e-3 and inframe(s), s)
        if OUT: await pg.screenshot(path=os.path.join(OUT, 'map-min.png'))
        for nm, dx, dy in [('влево', 320, 0), ('вправо', -320, 0), ('вверх', 0, 320), ('вниз', 0, -320)]:
            ok, s = await drag(pg, dx, dy, 2); r = s['rect']
            chk(f'k min, сдвиг {nm}: карта в рамках во всех кадрах, x {r[0]:.1f}…{r[2]:.1f}, y {r[1]:.1f}…{r[3]:.1f}, просвет {s["band"][0]:.0f}…{s["band"][1]:.0f}', ok, s)
        await pg.evaluate("() => { window._dbg.globe.k = 0.05; window._dbg.globe.dirty = true; }"); await pg.wait_for_timeout(300)
        s = await pg.evaluate(ST); chk(f'мельче «по ширине» нельзя: k {s["k"]:.3f} = min {s["minK"]:.3f}', abs(s['k'] - s['minK']) < 1e-3 and inframe(s), s)
        await pg.evaluate("() => { const g = window._dbg.globe; g.k = 3; g.lon0 = 12; g.lat0 = 48; g.dirty = true; }"); await pg.wait_for_timeout(600)
        for nm, dx, dy, edge in [('влево', 340, 0, 0), ('вправо', -340, 0, 2), ('вверх', 0, 340, 1), ('вниз', 0, -340, 3)]:
            ok, s = await drag(pg, dx, dy, 11 if dx else 4); r, (bt, bb), w = s['rect'], s['band'], s['w']
            tgt = [0, bt, w, bb][edge]
            chk(f'k 3, сдвиг {nm} до упора: в рамках во всех кадрах; край {["левый", "верхний", "правый", "нижний"][edge]} {r[edge]:.1f} = {tgt:.0f} (±0,5)', ok and abs(r[edge] - tgt) <= 0.5, s)
            if OUT: await pg.screenshot(path=os.path.join(OUT, f'map-k3-{edge}.png'))
        for name, cid, center in [('Италия', '380', True), ('Чили', '152', True), ('Канада', '124', False)]:
            await pg.evaluate(OPEN, cid); await pg.wait_for_timeout(2600)
            m = await pg.evaluate(BOX); x0, y0, x1, y1 = m['box']; t0, t1 = m['band']; av = t1 - t0; W = m['W']
            fw, fh = (x1 - x0) / (0.82 * W), (y1 - y0) / (0.80 * av); fill = max(fw, fh)
            dcx, dcy = (x0 + x1) / 2 - W / 2, (y0 + y1) / 2 - (t0 + t1) / 2
            chk(f'{name}: без разворота (curv 1), гашение 1, полёт закончен', m['curv'] == 1 and m['dim'] == 1 and not m['anim'], m)
            chk(f'{name}: рамка {fw*100:.0f} % ширины / {fh*100:.0f} % высоты (82/80 ±3), центр {dcx:+.1f},{dcy:+.1f} px' + (' (±6)' if center else ' (у края карты — «в рамках»)'),
                abs(fill - 1) <= 0.03 and (not center or (abs(dcx) <= 6 and abs(dcy) <= 6)) and m['rect'][0] <= 0.5 and m['rect'][2] >= W - 0.5, m)
            if OUT: await pg.screenshot(path=os.path.join(OUT, f'map-band-{cid}.png'))
            await pg.click('.sc-back'); await pg.wait_for_timeout(900)
            s = await pg.evaluate(ST); chk(f'{name}: «‹» — страна закрыта, гашения нет, карта в рамках', s['sel'] is None and s['dim'] == 0 and inframe(s), s)
        await pg.click('#btn-map'); await pg.wait_for_timeout(900)
        cards = await pg.evaluate("() => [...document.querySelectorAll('.view-cards .view-card')].map(b => [b.dataset.k, b.classList.contains('on')])")
        chk(f'«Слои» → «Вид»: две карточки, выбрана «Карта» {cards}', cards == [['view:globe', False], ['view:map', True]], cards)
        if OUT: await pg.screenshot(path=os.path.join(OUT, 'map-layers.png'))
        await pg.click('[data-k="view:globe"]'); await pg.wait_for_timeout(700)
        s = await pg.evaluate(ST); chk('«Глобус» — шар, world-view = globe', not s['map'] and s['lv'] == 'globe', s)
        await pg.click('[data-k="view:map"]'); await pg.wait_for_timeout(700)
        s = await pg.evaluate(ST); chk('«Карта» — карта в рамках, world-view = map', s['map'] and s['lv'] == 'map' and inframe(s), s)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
        for t in ['years', 'plans', 'countries']:
            await pg.evaluate("(t) => window._dbg.openTab(t)", t); await pg.wait_for_timeout(1500)
            s = await pg.evaluate(ST); chk(f'вкладка {t}: карта в рамках', s['map'] and inframe(s), s)
            if OUT: await pg.screenshot(path=os.path.join(OUT, f'map-tab-{t}.png'))
        chk(f'pageerror = 0', not errs, errs[:3])
        await br.close()
    print('ok' if all(RES) else 'FAIL', f'{sum(RES)}/{len(RES)}')
    sys.exit(0 if all(RES) else 1)
asyncio.run(main())
