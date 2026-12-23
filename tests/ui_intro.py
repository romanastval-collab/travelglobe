# v354 (Роман 20.12: «удалить старую заставку и удалить блок заставки из оформления»): заставка одна — Orbit; прежняя «От дома»
# (с v298 «Прорисовка») удалена. Без Orbit — «простой показ» (шар/карта сразу на месте, «Travel Lights» и точка дома, заставка гаснет за 0,4 с).
# 1) Старые следы в памяти: world-intro = 'home', world-intro-day, world-splash-home — запуск всё равно Orbit (#splash data-v=O),
#    ключи стёрты, точки дома js/boot.js (html.sh-home, #splash .hm) нет; поля готовы до первого видимого кадра поверхности (даже при поздней загрузке).
# 2) После заставки: #splash удалён, касание в центре шара попадает в canvas#globe, ошибок страницы нет.
# 3) Пропуск тапом; поля опоздали (основа — через 3,5 с); поля не пришли — заставка кончается, #splash удалён, без ошибок.
# 4) «Уменьшение движения»: простой показ (data-v=P), заставка проходит, приложение открывается: шапка и шторка видны, число на месте.
# 5) Вид «Карта» (сейчас выключен: MAP_VIEW_ON_ — false; для проверки включается подменой app.js в браузере): простой показ, карта открывается.
# 6) В «Профиле» строки «Показать заставку» нет (по отрисовке; в блоке — одна строка «Оформление»: «Группировать отметки» с v354 — в шторке «Оформление»), повторный запуск — Orbit. 7) В «Оформлении» нет блока заставки (по отрисовке: текста «Заставк» нет).
# Снимки (если задан OUT): intro-reduce.png, intro-style.png, intro-profile.png. Как это выглядит на iPhone — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_intro.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('OUT')
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)'", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
SH = json.dumps({'v': 1, 'w': 393, 'h': 852, 'x': 196, 'y': 400, 'c': '#9B6BFF', 'img': 'data:image/png;base64,AAAA'})
def init(extra=()):
    kv = [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1'], *extra]
    return """(() => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1');
  if (!localStorage.getItem('moy-globus-data-v1')) localStorage.setItem('moy-globus-data-v1', %s);
  for (const [k, v] of %s) localStorage.setItem(k, v); } } catch (e) { } })();""" % (json.dumps(json.dumps(DATA, ensure_ascii=False)), json.dumps(kv))
GONE = "performance.getEntriesByName('w-end').length > 0 && !document.getElementById('splash')"
MARK = "(n) => { const e = performance.getEntriesByName(n)[0]; return e ? e.startTime : null; }"
OLD = [['world-intro', 'home'], ['world-intro-day', 'x'], ['world-splash-home', SH]]

async def until(pg, expr, timeout=15000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

async def after(pg, errs, tag):
    chk(f'{tag}: заставка кончилась, #splash удалён', await until(pg, GONE, 30000))
    await asyncio.sleep(0.5)
    hit = await pg.evaluate("(() => { const g = window._dbg.globe, e = document.elementFromPoint(g.cx, g.cy); return e && (e.tagName + '#' + e.id); })()")
    chk(f'{tag}: касание в центре шара — canvas#globe (щипок работает)', hit == 'CANVAS#globe', hit)
    chk(f'{tag}: pageerror — 0', not errs, errs)

async def opened(pg, tag):   # приложение открылось: шапка и шторка видны, число стоит, заставки нет
    # W-166: measure the settled UI, not an arbitrary sample during CSS compositing.
    # The startup duration checks below and the 3.3/2.5s limits in ui_intro_fast remain unchanged.
    await until(pg, "!document.body.classList.contains('intro') && ['#topbar','#sheet','#tiles'].every(q => +getComputedStyle(document.querySelector(q)).opacity > 0.99)", 5000, 50)
    st = await pg.evaluate("""(() => { const op = (q) => { const e = document.querySelector(q); return e ? +getComputedStyle(e).opacity : -1; },
      sh = document.getElementById('sheet').getBoundingClientRect();
      return { top: op('#topbar'), sheet: op('#sheet'), tiles: op('#tiles'), sheetY: Math.round(sh.top), h: innerHeight, n: (document.querySelector('#stats .n') || {}).textContent || '',
        intro: document.body.classList.contains('intro'), v: document.querySelector('#splash') ? 'есть' : 'нет' }; })()""")
    chk(f'{tag}: приложение открылось — шапка, шторка (на «peek» — под нижним меню) и нижнее меню видны, число на месте',
        st['top'] > 0.99 and st['sheet'] > 0.99 and st['tiles'] > 0.99 and st['sheetY'] <= st['h'] and st['n'].strip() != '' and not st['intro'], st)

async def main():
    async with async_playwright() as p:
        b = await launch(p, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        try:
            async def mk(extra=(), **kw):
                c = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=1, **kw)
                await c.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); await c.add_init_script(init(extra)); return c
            # 1–2: старые ключи «От дома» — всё равно Orbit, ключи стёрты, точки дома boot.js нет
            ctx = await mk(OLD)
            # W-166: w-go is the animation clock, NOT the first visible surface when loading is late.
            # Observe the actual visible canvas and its field readiness in-page, before any navigation.
            await ctx.add_init_script("""(() => { window.__w_first_surface = null;
              const sample = () => { const sp = document.getElementById('splash'), fc = document.getElementById('fields'), g = window._dbg?.globe;
                if (sp?.dataset.v === 'O' && fc && g && g.R > 3 && +getComputedStyle(fc).opacity > 0.01) {
                  window.__w_first_surface = { t: performance.now(), ready: !!window._fields?.ready, skin: window._fields?.skinNow }; return; }
                requestAnimationFrame(sample); }; requestAnimationFrame(sample); })()""")
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE)
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            r = await pg.evaluate("""(() => ({ v: document.getElementById('splash').dataset.v, sh: document.documentElement.classList.contains('sh-home'),
              hm: !!document.querySelector('#splash .hm'), keys: ['world-intro', 'world-intro-day', 'world-splash-home'].filter(k => localStorage.getItem(k) != null)}))()""")
            chk("сохранённый выбор 'home' → Orbit (data-v=O); старые ключи стёрты; точки дома js/boot.js нет", r['v'] == 'O' and not r['sh'] and not r['hm'] and not r['keys'], r)
            await until(pg, "window.__w_first_surface !== null", 30000)
            st = await pg.evaluate(f"(() => {{ const m = {MARK}; return {{ go: m('w-go'), f: m('w-fields'), first: window.__w_first_surface }}; }})()")
            first = st['first']
            chk('контурного шара нет: первый видимый кадр поверхности только с готовыми полями',
                first is not None and first['ready'] and st['f'] is not None and st['f'] <= first['t'], st)
            await after(pg, errs, 'Orbit')
            await opened(pg, 'Orbit')
            # 6 (v354, Роман: «удалить блок заставки из оформления»): в «Профиле» строки «Показать заставку» нет (по отрисовке);
            # блок с «Оформлением» — одна видимая строка «Оформление» (v354: «Группировать отметки» — в шторке «Оформление», ui_pins_style.py)
            await pg.evaluate("window._dbg.openTab('profile')")
            await until(pg, "[...document.querySelectorAll('.prof-row .t')].some(e => e.textContent === 'Оформление' && e.getBoundingClientRect().height > 0)", 8000)
            await asyncio.sleep(0.5)
            r = await pg.evaluate("""(() => { const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
              const rows = [...document.querySelectorAll('.prof-row')].filter(vis), txt = rows.map(e => (e.innerText || '').split('\\n')[0].trim());
              const look = rows.find(e => (e.innerText || '').startsWith('Оформление')), blk = look && look.parentElement;
              const inBlk = blk ? [...blk.children].filter(vis).map(e => (e.innerText || '').split('\\n')[0].trim()) : null;
              const all = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && vis(e) && /Показать заставку/.test(e.textContent || '')).length;
              return { rows: txt, blk: inBlk, z: all }; })()""")
            chk('«Профиль»: строки «Показать заставку» нет нигде на экране; в блоке «Оформление» — одна строка «Оформление»',
                r['z'] == 0 and 'Показать заставку' not in r['rows'] and r['blk'] is not None and len(r['blk']) == 1
                and r['blk'][0] == 'Оформление', r)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'intro-profile.png'))
            # 6б: следующий запуск — снова Orbit
            await pg.reload()
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            v = await pg.evaluate("document.getElementById('splash').dataset.v")
            chk('повторный запуск — снова Orbit (data-v=O)', v == 'O', v)
            await after(pg, errs, 'повторный запуск')
            # 7: «Оформление» — блока заставки нет (по отрисовке)
            await pg.evaluate("window._dbg.openLook('style', { instant: true })")
            await until(pg, "document.querySelector('.lk-blk')", 5000); await asyncio.sleep(0.4)
            r = await pg.evaluate("""(() => { const b = document.querySelector('.lk-blk').parentElement, t = b.innerText;
              return { z: /заставк/i.test(t), heads: [...b.querySelectorAll('.lk-blk')].map(e => (e.innerText || '').split('\\n')[0]), dk: b.querySelectorAll('[data-k^="intro"], .lk-intro').length }; })()""")
            chk('«Оформление»: блока заставки нет (в тексте шторки нет «Заставк», нет [data-k^=intro])', not r['z'] and r['dk'] == 0 and len(r['heads']) >= 3, r)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'intro-style.png'))
            chk('Оформление: pageerror — 0', not errs, errs)
            await pg.close()
            # 3а: пропуск тапом
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE); await until(pg, "window._dbg && document.getElementById('splash')", 20000)
            await pg.mouse.click(196, 300)
            await after(pg, errs, 'пропуск тапом')
            await pg.close()
            # 3б: поля опоздали (основа — через 3,5 с): заставка не виснет и не ждёт дольше RV_WAIT
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            async def slow(r):
                await asyncio.sleep(3.5); await r.continue_()
            await pg.route('**/img/fv4/base.webp', slow)
            await pg.goto(BASE)
            await after(pg, errs, 'поля опоздали')
            chk('поля опоздали: после их прихода покров снят', await until(pg, "window._fields.ready && !window._dbg.globe.introCover && window._dbg.globe.haloK == null", 20000))
            await pg.close()
            # 3в: поля не пришли — заставка не виснет
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.route('**/img/fv4/base.webp', lambda r: r.abort())
            await pg.goto(BASE)
            await after(pg, errs, 'поля не пришли')
            await pg.close()
            await ctx.close()
            # 4: «Уменьшение движения» — простой показ, приложение открывается
            ctx = await mk(OLD, reduced_motion='reduce')
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE)
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            v = await pg.evaluate("document.getElementById('splash').dataset.v")
            chk('«Уменьшение движения»: простой показ (data-v=P), не Orbit', v == 'P', v)
            await after(pg, errs, 'уменьшение движения')
            await opened(pg, 'уменьшение движения')
            d = await pg.evaluate(f"(() => {{ const m = {MARK}; return m('w-end') - m('w-intro'); }})()")
            chk(f'«Уменьшение движения»: заставка ≤ 2,5 с ({d:.0f} мс)', 0 < d < 2500, d)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'intro-reduce.png'))
            await ctx.close()
            # 5: вид «Карта» (включаем подменой app.js) — простой показ, карта открывается
            ctx = await mk([*OLD, ['world-view', 'map']])
            async def mapon(route):
                resp = await route.fetch(); body = await resp.text()
                await route.fulfill(response=resp, body=body.replace('function MAP_VIEW_ON_() { return false; }', 'function MAP_VIEW_ON_() { return true; }'))
            await ctx.route('**/js/app.js*', mapon)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE)
            await until(pg, "document.getElementById('splash') && document.getElementById('splash').dataset.v", 20000)
            r = await pg.evaluate("({ v: document.getElementById('splash').dataset.v, map: !!(window._dbg && window._dbg.globe.mapMode) })")
            chk('«Карта»: простой показ (data-v=P), вид — карта', r['v'] == 'P' and r['map'], r)
            chk('«Карта»: заставка кончилась, #splash удалён', await until(pg, GONE, 30000))
            await asyncio.sleep(1.0)
            await opened(pg, '«Карта»')
            chk('«Карта»: pageerror — 0', not errs, errs)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'intro-map.png'))
            await ctx.close()
            # версия
            ctx = await mk(); pg = await ctx.new_page(); await pg.goto(BASE); await until(pg, GONE, 30000)
            sw = await pg.evaluate("fetch('sw.js').then(r => r.text()).then(t => (t.match(/world-v(\\d+)/) || [])[1])")
            chk(f'версия: js/app.js {VERSION}, sw.js {sw}', sw == VERSION, [VERSION, sw])
            await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_intro: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
