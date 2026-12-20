# W-200 (Роман 20.12: «в Оформлении в плитке — глобусы почему-то очень сильно грузятся прям очень сильно»). Блок «Выбор глобуса»
# в «Профиль → Оформление»: карточки «Синий» и «Чёрный» с картинкой шара (skinCards, превью img/prev-skin-*.webp).
# Синтетика tests/fixtures/routes_four.json, 393×852, ближе к iPhone: CPU ×4 (CDP Emulation.setCPUThrottlingRate) и сеть с задержкой
# 300 мс на запрос (Network.emulateNetworkConditions) — включаются ПОСЛЕ запуска, когда человек уже в «Профиле».
#  1) VERSION страницы = js/app.js;
#  2) первое открытие листа: обе картинки шаров видны по ПИКСЕЛЯМ кадра (в середине круга ≥ 20 % пикселей не цвета карточки)
#     не позже LIMIT мс от вызова openLook (лист — сразу, без въезда: меряется сама картинка, а не анимация шторки). Кадры —
#     CDP Page.startScreencast со временем отрисовки каждого кадра (обычный снимок под CPU ×4 сам идёт 250–400 мс);
#  3) повторное открытие — так же;
#  4) нажатие на другую карточку (лист перестраивается, refreshLook) — ни в одном кадре картинка шара не пропадает;
#  5) при открытии листа и выборе глобуса новых WebGL-контекстов 0 (превью — готовые картинки, не второй рендер шара);
#  6) ошибок страницы нет.
# LIMIT = 300 мс: на v368 первое открытие ждало сеть (картинки качались только при показе листа) — 533 мс при задержке 300 мс;
# после W-200 картинки скачаны и декодированы заранее и видны в первом же кадре листа (≈ 120 мс под CPU ×4, ≈ 70 мс без замедления).
# Снимки (если задана SHOTS=<папка>): look-globes-393x852.png — блок «Выбор глобуса».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_look_globes.py  — или весь набор: sh tests/run.sh
import asyncio, base64, io, json, os, re, sys
sys.dont_write_bytecode = True
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('SHOTS')
W, H, LIMIT = 393, 852, 300
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:700]}]'), flush=True)

# счётчик WebGL-контекстов: каждый холст, у которого впервые попросили webgl / webgl2
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear();
  localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  window.__gl = 0; const g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { if (/webgl/.test(t) && !this.__glc) { this.__glc = 1; window.__gl++; } return g.call(this, t, o); };
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# круги шаров и точка фона карточки (внутри карточки, у её угла)
RECTS = """(() => { const c = [...document.querySelectorAll('.modal.look .skin-card .mc-globe')]; if (c.length !== 2) return null;
  return c.map(e => { const r = e.getBoundingClientRect(), b = e.closest('.map-card').getBoundingClientRect();
    return [r.x, r.y, r.width, r.height, b.x + 4, b.y + 4]; }); })()"""
def filled(img, r):
    x, y, w, h, bx, by = r
    if w < 20 or y < 0 or y + h > img.height: return False
    bg = img.getpixel((int(bx), int(by)))
    box = img.crop((int(x + w * .25), int(y + h * .25), int(x + w * .75), int(y + h * .75))).convert('RGB')
    px = [box.getpixel((i, j)) for j in range(box.height) for i in range(box.width)]
    return sum(1 for p in px if max(abs(p[i] - bg[i]) for i in range(3)) > 25) > len(px) * .2

# кадры экрана — CDP Page.startScreencast: у каждого кадра своё время отрисовки (metadata.timestamp, секунды эпохи), поэтому
# медленный снимок экрана под CPU ×4 (≈ 250–400 мс на swiftshader) время не искажает
class Cast:
    def __init__(self, cdp):
        self.cdp, self.frames = cdp, []
        cdp.on('Page.screencastFrame', lambda e: asyncio.ensure_future(self._on(e)))
    async def _on(self, e):
        self.frames.append((e['metadata']['timestamp'], e['data']))
        try: await self.cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})
        except Exception: pass
    async def start(self):
        await self.cdp.send('Page.startScreencast', {'format': 'png', 'maxWidth': W, 'maxHeight': H, 'everyNthFrame': 1})

async def painted(pg, cast, act, wait=2.0):
    # act() — действие (открыть лист, нажать карточку); время — от его начала (часы страницы) до первого кадра, где обе картинки видны
    cast.frames.clear()
    t0 = await pg.evaluate('Date.now() / 1000')
    await act()
    await asyncio.sleep(wait)
    r = await pg.evaluate(RECTS)
    if not r: return None
    # [(мс от начала действия, обе ли картинки видны)] по всем кадрам после начала
    return [(round((ts - t0) * 1000), all(filled(Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB'), q) for q in r))
            for ts, data in sorted(cast.frames, key=lambda f: f[0]) if ts >= t0]
def first_ok(fr): return next((ms for ms, ok in fr or [] if ok), None)

async def run(p):
    b = await launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        await pg.goto(BASE + '?intro=S')
        await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')")
        v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
        chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await pg.evaluate("_dbg.openTab('profile')")
        await until(pg, "!!document.querySelector('.prof-look')", timeout=10000)
        await asyncio.sleep(1.5)
        cdp = await ctx.new_cdp_session(pg)
        await cdp.send('Network.enable')
        await cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 300, 'downloadThroughput': 250000, 'uploadThroughput': 100000})
        await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        cast = Cast(cdp); await cast.start()
        gl0 = await pg.evaluate('window.__gl')
        for n in ('первое', 'повторное'):
            fr = await painted(pg, cast, lambda: pg.evaluate("_dbg.openLook('style', { instant: true })")); t = first_ok(fr)
            print(f'  кадры: {[(ms, int(ok)) for ms, ok in (fr or [])][:8]}', flush=True)
            chk(f'{n} открытие «Оформления»: обе картинки шаров видны через {t} мс (не позже {LIMIT} мс)', t is not None and t <= LIMIT, t)
            if n == 'первое' and OUT:
                await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
                el = await pg.query_selector('.modal.look .lk-skin'); await el.screenshot(path=os.path.join(OUT, f'look-globes-{W}x{H}.png'))
                await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            await pg.evaluate("_dbg.openLook('style')")   # повторный вызов закрывает лист
            await asyncio.sleep(0.8)
        await pg.evaluate("_dbg.openLook('style', { instant: true })")
        await until(pg, "document.querySelectorAll('.modal.look .skin-card').length === 2", timeout=10000)
        await asyncio.sleep(1.5)
        other = await pg.evaluate("[...document.querySelectorAll('.modal.look .skin-card')].findIndex(e => !e.classList.contains('on'))")
        fr = await painted(pg, cast, lambda: pg.evaluate(f"document.querySelectorAll('.modal.look .skin-card')[{other}].click()"))
        empty = [ms for ms, ok in fr or [] if not ok]
        print(f'  кадры: {[(ms, int(ok)) for ms, ok in (fr or [])][:8]}', flush=True)
        chk(f'выбор другого глобуса (лист перестроен): ни в одном из {len(fr or [])} кадров картинка шара не пропадает', fr and not empty, empty)
        gl = await pg.evaluate('window.__gl') - gl0
        chk(f'новых WebGL-контекстов при открытии листа и выборе глобуса — 0 (было {gl})', gl == 0, gl)
        chk('ошибок страницы нет', not errs, errs)
        await ctx.close()
    finally:
        await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f"\n{sum(RES)}/{len(RES)} проверок пройдено", flush=True)
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
