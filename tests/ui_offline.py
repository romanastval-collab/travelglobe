# v232: защита выпуска (S-033, S-034, S-037; решения Романа 14.12.2026: В6 А, Р2 Б).
# 1) Офлайн: sw.js ставит набор своей версии (адреса ?v=NNN, в кэше — чистые пути, js/app.js этой версии); без сети приложение
#    открывается из кэша. 2) Навигация из кэша — только ./ и index.html: другой адрес сайта (README.md) не подменяется на index.html.
# 3) Смесь версий: если сервер отдаёт js/app.js другой версии, новый набор не ставится (телефон остаётся на прежнем).
# 4) «Сторож» заставки: модуль не связался — через 10 с «Travel Lights не запустилось», «Сохранить данные» скачивает данные из localStorage,
#    «Сбросить кэш и перезапустить» удаляет кэш и service worker, данные остаются, World запускается.
# 5) v347 (приёмка): обновление со старой версии (свой GLOBE) → первый запуск новой без сети — поля шара загружаются (GLOBE_SHELL).
# Приложение регистрирует sw.js только на https; здесь (http://localhost — тоже «безопасный» адрес) сценарий регистрирует его сам.
# Как Safari на iPhone ведёт себя с кэшем и загрузкой файла — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_offline.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => { try { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); if (!localStorage.getItem('moy-globus-data-v1')) localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); } catch (e) { } })();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
READY = "(window.worldStarted === true) && document.querySelectorAll('#tiles .tile').length >= 4"

async def until(pg, expr, timeout=15000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass   # страница перезагружается
        await asyncio.sleep(step / 1000)
    return False

async def ctx_of(b):
    ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, accept_downloads=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    return ctx

async def sw_part(b):
    ctx = await ctx_of(b); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    seen = []
    ctx.on('request', lambda r: seen.append(r.url))
    await pg.goto(BASE + '?intro=S')
    chk('онлайн: Travel Lights запустилось', await until(pg, READY, 30000))
    reg = await pg.evaluate("navigator.serviceWorker.register('sw.js').then(r => navigator.serviceWorker.ready).then(r => r.active ? r.active.state : null).catch(e => 'ERR ' + e)")
    chk('sw.js установился и активен', reg in ('activated', 'activating'), reg)
    await pg.reload(); await until(pg, READY, 30000)
    ctl = await pg.evaluate("!!navigator.serviceWorker.controller")
    chk('страница под управлением sw.js', ctl)
    c = await pg.evaluate("""(async () => { const ks = await caches.keys(), name = 'world-v%s', has = ks.includes(name);
      const c = has ? await caches.open(name) : null, reqs = c ? (await c.keys()).map(r => new URL(r.url).pathname + new URL(r.url).search) : [];
      const app = c ? await (await c.match('js/app.js')).text() : '';
      return { ks, has, n: reqs.length, q: reqs.filter(u => u.includes('?')), app: app.includes("const VERSION = '%s';") }; })()""" % (VERSION, VERSION))
    chk(f'кэш world-v{VERSION}: набор по чистым путям, js/app.js этой версии', c['has'] and c['n'] >= 25 and not c['q'] and c['app'], c)
    vq = [u for u in seen if re.search(r'/js/app\.js\?v=' + VERSION + '$', u)]
    chk(f'набор качался с меткой ?v={VERSION} (мимо кэша браузера и CDN)', bool(vq), seen[-5:])
    await ctx.set_offline(True)
    await pg.reload()
    ok = await until(pg, READY, 30000)
    st = await pg.evaluate("document.querySelector('#stats')?.textContent || ''") if ok else ''
    chk('без сети: World открывается из кэша (шапка со странами)', ok and 'стран' in st, st)
    try:
        r = await pg.goto(BASE + 'README.md'); off_other = (await r.text())[:40] if r else ''
    except Exception as e: off_other = 'ERR ' + str(e).split('\n')[0][:60]
    chk('без сети: другой адрес сайта не подменяется на index.html', off_other.startswith('ERR') or '<!DOCTYPE html>' not in off_other, off_other)
    await ctx.set_offline(False)
    r = await pg.goto(BASE + 'README.md'); body = (await r.text())[:200]
    chk('в сети: README.md — сам файл, а не index.html', '<!DOCTYPE html>' not in body, body[:60])
    chk('ошибок в консоли нет', not errs, errs[:3])
    await ctx.close()

FIELDS = "window._fields && window._fields.ready === true"
async def update_part(b):
    # v347 (было v330 в ветке; приёмка): обновление со старой версии, у которой свой кэш глобуса (GLOBE прошлой версии), → первый запуск новой без сети:
    # новый GLOBE после активации пуст, прежний удалён — поля (основа шара) всё равно грузятся: sw.js кладёт GLOBE_SHELL при установке.
    # Старая версия — тот же sw.js с прошлыми номерами VERSION и GLOBE и без GLOBE_SHELL (как было до v347), js/app.js?v=<старая>.
    # Без GLOBE_SHELL (как в первой сдаче v330) — FAIL «без сети после обновления: поля загрузились».
    sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf8').read()
    gv = re.search(r"^const GLOBE = 'world-globe-(\d+)';", sw, re.M).group(1); old = str(int(VERSION) - 1); gold = str(int(gv) - 1)
    shell = re.search(r"^const GLOBE_SHELL = \[([^\]]*)\];", sw, re.M)
    # v347: в GLOBE_SHELL и высоты HL (v346, img/hl6-2048.webp) — именем константы; имя раскрывается по `const HL = '…'` в sw.js
    consts = dict(re.findall(r"^const (\w+) = '([^']+)';", sw, re.M))
    gshell = [x.strip("'") if x.startswith("'") else consts.get(x, x) for x in re.findall(r"'[^']+'|\b[A-Z_]+\b", shell.group(1))] if shell else []
    chk('sw.js: основа полей и высоты в GLOBE_SHELL (номера стран, оглавление блоков, весь мир, img/hl6-2048.webp)', {'img/fields_ids.json', 'img/fv4/blocks.json', 'img/fv4/base.webp', 'img/hl6-2048.webp'} <= set(gshell), gshell)
    old_sw = sw.replace(f"const VERSION = 'world-v{VERSION}';", f"const VERSION = 'world-v{old}';").replace(f"const GLOBE = 'world-globe-{gv}';", f"const GLOBE = 'world-globe-{gold}';")
    old_sw = re.sub(r"\n\s*putMissing\(GLOBE, GLOBE_SHELL\),[^\n]*", '', old_sw)
    ctx = await ctx_of(b); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    async def old_sw_route(route): await route.fulfill(status=200, content_type='application/javascript', body=old_sw)
    async def old_app(route):
        r = await route.fetch(); await route.fulfill(response=r, body=(await r.text()).replace(f"const VERSION = '{VERSION}';", f"const VERSION = '{old}';"))
    await ctx.route(re.compile(r'/sw\.js($|\?)'), old_sw_route)
    await ctx.route(re.compile(r'/js/app\.js\?v=' + old + '$'), old_app)
    await pg.goto(BASE + '?intro=S'); await until(pg, READY, 30000)
    st = await pg.evaluate("navigator.serviceWorker.register('sw.js').then(r => navigator.serviceWorker.ready).then(r => r.active ? r.active.state : null).catch(e => 'ERR ' + e)")
    await pg.reload(); await until(pg, READY, 30000)
    f_old = await until(pg, FIELDS, 60000)
    ks0 = await pg.evaluate("caches.keys()")
    chk(f'старая версия {old}: sw.js активен, поля загрузились, кэш глобуса — world-globe-{gold}', st in ('activated', 'activating') and f_old and f'world-globe-{gold}' in ks0 and f'world-v{old}' in ks0, (st, f_old, ks0))
    # Сохраняем личность старого активного worker до снятия подмены. Новый мог успеть
    # активироваться между update() и чтением installing/waiting — это не отсутствие обновления.
    await pg.evaluate("navigator.serviceWorker.getRegistration().then(r => { window.__qaOldWorker = r.active; })")
    await ctx.unroute(re.compile(r'/sw\.js($|\?)'))
    await pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
    up = await pg.evaluate("""async () => {
      const deadline = performance.now() + 30000;
      do {
        const r = await navigator.serviceWorker.getRegistration();
        if (r && r.active && r.active !== window.__qaOldWorker && r.active.state === 'activated' &&
            navigator.serviceWorker.controller === r.active) return 'activated';
        await new Promise(resolve => setTimeout(resolve, 100));
      } while (performance.now() < deadline);
      return 'timeout: old worker not replaced';
    }""")
    ks = await pg.evaluate("caches.keys()")
    g = await pg.evaluate(f"caches.open('world-globe-{gv}').then(c => c.keys()).then(rs => rs.map(r => new URL(r.url).pathname.replace(/^\\//, '')))")
    chk(f'обновление до {VERSION}: новый sw.js активен, world-globe-{gold} удалён, в world-globe-{gv} — основа полей',
        up == 'activated' and f'world-v{VERSION}' in ks and f'world-globe-{gold}' not in ks and set(gshell) <= set(g), (up, ks, g))
    await ctx.set_offline(True)
    await pg.reload()
    ok = await until(pg, READY, 30000)
    ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '')") if ok else ''
    f_new = ok and await until(pg, FIELDS, 30000)
    chk('без сети после обновления: World открылся, поля загрузились (основа шара из GLOBE_SHELL)', ok and f_new, (ok, f_new, ver))
    # v347: GLOBE новый, прежний (где v346 держал высоты) удалён — рельеф без сети только из GLOBE_SHELL (F.tHL — текстура высот заведена)
    hl_new = f_new and await until(pg, "window._fields && !!window._fields.tHL", 30000)
    chk('без сети после обновления: рельеф высот есть (img/hl6-2048.webp из GLOBE_SHELL)', bool(hl_new), hl_new)
    await ctx.set_offline(False)
    chk('обновление: ошибок страницы нет', not errs, errs[:3])
    await ctx.close()

async def mixed_part(b):
    # сервер (CDN) отдаёт js/app.js прежней версии: установка нового набора должна не удаться
    ctx = await ctx_of(b); pg = await ctx.new_page()
    hits = []
    async def old_app(route):
        hits.append(route.request.url)
        r = await route.fetch(); t = (await r.text()).replace(f"const VERSION = '{VERSION}';", "const VERSION = '1';")
        await route.fulfill(response=r, body=t)
    await ctx.route(re.compile(r'/js/app\.js\?v='), old_app)
    await pg.goto(BASE + '?intro=S'); await until(pg, READY, 30000)
    st = await pg.evaluate("""navigator.serviceWorker.register('sw.js').then(r => new Promise(res => { const w = r.installing || r.waiting || r.active;
      if (!w) return res('none'); if (w.state === 'activated' || w.state === 'redundant') return res(w.state); w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') res(w.state); }); }))
      .then(async s => ({ s, ks: await caches.keys() }))""")
    if not hits:
        chk('смесь версий: sw.js не запрашивал js/app.js?v= (набор без метки версии)', False); await ctx.close(); return
    chk('смесь версий: js/app.js чужой версии — набор не ставится (sw redundant, кэша версии нет)', st['s'] == 'redundant' and f'world-v{VERSION}' not in st['ks'], st)
    await ctx.close()

async def watchdog_part(b):
    ctx = await ctx_of(b); pg = await ctx.new_page()
    async def broken(route):   # store.js без нужного export — модуль app.js не свяжется (как смесь версий у r04-01)
        r = await route.fetch(); t = (await r.text()).replace('export function cityTrips', 'function cityTrips')
        await route.fulfill(response=r, body=t)
    await pg.route('**/js/store.js', broken)
    await pg.goto(BASE + '?intro=S')
    t0 = asyncio.get_event_loop().time()
    shown = await until(pg, "document.querySelector('.wd') && document.querySelector('.wd').getBoundingClientRect().height > 0", 20000)
    dt = asyncio.get_event_loop().time() - t0
    w = await pg.evaluate("""(() => { const w = document.querySelector('.wd'); if (!w) return null; const bs = [...w.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return [b.textContent, Math.round(r.height), Math.round(r.width)]; });
      const r = w.getBoundingClientRect(); return { t: w.querySelector('.wd-t').textContent, bs, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; })()""")
    chk(f'сторож: модуль не связался — через ~10 с «Travel Lights не запустилось» ({dt:.1f} с)', shown and 9 <= dt <= 16 and w['t'] == 'Travel Lights не запустилось', w)
    chk('сторож: кнопки «Сохранить данные» и «Сбросить кэш и перезапустить», высота ≥ 44, внутри экрана', w and [x[0] for x in w['bs']] == ['Сохранить данные', 'Сбросить кэш и перезапустить'] and all(x[1] >= 44 for x in w['bs']) and w['bottom'] <= w['vh'], w)
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'watchdog.png'))
    async with pg.expect_download(timeout=10000) as dl:
        await pg.click('.wd-save')
    d = await dl.value; p = await d.path(); raw = open(p, encoding='utf8').read()
    ls = await pg.evaluate("localStorage.getItem('moy-globus-data-v1')")
    chk(f'«Сохранить данные»: файл {d.suggested_filename} = данные из localStorage', raw == ls and len(json.loads(raw)['countries']) == len(DATA['countries']), (d.suggested_filename, len(raw), len(ls or '')))
    await pg.unroute('**/js/store.js')
    await pg.evaluate("caches.open('t-junk').then(c => c.put('x', new Response('1')))")
    await pg.click('.wd-reset')
    up = await until(pg, READY, 30000)
    after = await pg.evaluate("(async () => ({ n: JSON.parse(localStorage.getItem('moy-globus-data-v1')).countries.length, ks: await caches.keys(), wd: !!document.querySelector('.wd') }))()") if up else None
    chk('«Сбросить кэш»: кэш удалён, данные на месте, World запустился', up and after['n'] == len(DATA['countries']) and 't-junk' not in after['ks'] and not after['wd'], after)
    await ctx.close()

async def bootfail_part(b):
    # boot() упал (ответ 500 на data/catalog.json): сразу только окно сторожа, без прежней надписи «Не удалось открыть World…»
    ctx = await ctx_of(b); pg = await ctx.new_page()
    await pg.route('**/data/catalog.json*', lambda r: r.fulfill(status=500, body='err'))
    await pg.goto(BASE + '?intro=S')
    t0 = asyncio.get_event_loop().time()
    shown = await until(pg, "document.querySelector('.wd') && document.querySelector('.wd').getBoundingClientRect().height > 0", 15000)
    dt = asyncio.get_event_loop().time() - t0
    s = await pg.evaluate("({ wd: document.querySelectorAll('.wd').length, old: document.body.innerText.includes('Не удалось открыть Travel Lights') })")
    chk(f'boot упал: сразу одно окно сторожа ({dt:.1f} с), старой надписи нет', shown and dt < 8 and s['wd'] == 1 and not s['old'], s)
    if OUT: await pg.screenshot(path=os.path.join(OUT, 'bootfail.png'))
    await ctx.close()

async def calm_part(b):
    # обычный запуск: сторож не появляется и через 10 с
    ctx = await ctx_of(b); pg = await ctx.new_page()
    await pg.goto(BASE + '?intro=S'); await until(pg, READY, 30000)
    await asyncio.sleep(11)
    chk('обычный запуск: окна сторожа нет и через 11 с', await pg.evaluate("!document.querySelector('.wd')"))
    await ctx.close()

OUT = os.environ.get('SHOTS')
async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader'])
        for part in (sw_part, update_part, mixed_part, watchdog_part, bootfail_part, calm_part):
            await part(b)
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_offline: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
