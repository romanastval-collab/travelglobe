# v314 (Роман: «VoiceOver: «Найдено: 2» при «Ничего не нашлось»»; свод 5.1 п. 31): скрытая строка для диктора в поиске
# (aria-live) говорит то же, что видно на экране. Открывает поиск (обычный и окно «+»), вводит запрос без результатов и запрос
# с результатами и сверяет: на экране «Ничего не нашлось» — диктор «Ничего не нашлось…», а не «Найдено: N»; есть найденное —
# «Найдено: N», где N — число видимых найденных строк (выходы «Искать латиницей», «Искать подробнее» не считаются).
# Сеть — записанные ответы tests/fixtures/{photon,nominatim,wikipedia}.json (как tests/search_run.mjs); данные — trips_main.json.
# Как это звучит в VoiceOver на iPhone — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_search_live.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
FX = {k: json.load(open(os.path.join(ROOT, f'tests/fixtures/{k}.json'), encoding='utf8')) for k in ('photon', 'nominatim', 'wikipedia')}
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => { try { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); } catch (e) { } })();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
READY = "(window.worldStarted === true) && document.querySelectorAll('#tiles .tile').length >= 4"
EMPTY = 'Ничего не\u00A0нашлось'

async def until(pg, expr, timeout=15000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

async def net(route):
    u = urlparse(route.request.url); q = parse_qs(u.query)
    one = lambda k: (q.get(k) or [''])[0]
    if u.hostname == 'photon.komoot.io': body = FX['photon'].get(one('q')) or {'type': 'FeatureCollection', 'features': []}
    elif u.hostname == 'nominatim.openstreetmap.org': body = (FX['nominatim'].get(one('q')) or []) if u.path.endswith('/search') else []
    elif u.hostname == 'ru.wikipedia.org': body = FX['wikipedia'].get(one('gsrsearch')) or {'batchcomplete': True}
    else: return await route.abort()
    await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body, ensure_ascii=False))

# что видит человек и что слышит диктор: видимые найденные строки (без выходов), есть ли «Ничего не нашлось», текст живой области
STATE = """(() => { const m = document.querySelector('.modal.add, .add'); if (!m) return null;
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const res = m.querySelector('#add-results'), live = [...m.querySelectorAll('[aria-live]')].find(e => e.closest('.add') && e.classList.contains('sr-only'));
  // выход — по видимому тексту строки (не по пометке в коде): это не найденное, а другой способ искать
  const isExit = (e) => /^(Искать латиницей|Искать подробнее|Поставить точку на карте|Найти «)/.test((e.querySelector('.t') || e).textContent.trim());
  const rows = [...res.querySelectorAll('[role=option]')].filter(e => !isExit(e) && !e.closest('.pr-row') && vis(e)).length + [...res.querySelectorAll('.pr-row')].filter(vis).length;
  const exits = [...res.querySelectorAll('[role=option]')].filter(e => isExit(e) && vis(e)).length;
  const empty = [...res.querySelectorAll('.empty-note')].some(e => vis(e) && e.textContent.includes('Ничего не'));
  return { rows, exits, empty, live: live ? live.textContent : null, busy: !!res.querySelector('.skel') }; })()"""

async def case(pg, opts, q, want_found):
    await pg.evaluate(f"window._dbg.openAdd({opts})")
    assert await until(pg, "document.querySelector('.add input[type=search]')", 10000)
    await pg.fill('.add input[type=search]', q)
    # ждём, пока поиск закончится: скелетона нет, живая область уже не «Ищем…» и не пустая
    await until(pg, "(() => { const r = document.querySelector('#add-results'), l = [...document.querySelectorAll('.add .sr-only[aria-live]')].pop(); return r && !r.querySelector('.skel') && l && l.textContent && !/Ищ/.test(l.textContent); })()", 15000)
    await asyncio.sleep(0.4)   # подсказки могут дорисоваться (Википедия позже Photon) — берём устоявшееся
    s = await pg.evaluate(STATE)
    name = f'{opts or "{}"} «{q}»'
    if OUT: await pg.screenshot(path=os.path.join(OUT, re.sub(r'\W+', '_', name) + '.png'))
    if not want_found:
        chk(f'{name}: на экране «Ничего не нашлось», найденных строк нет', s and s['empty'] and s['rows'] == 0, s)
        chk(f'{name}: диктор говорит «Ничего не нашлось», а не «Найдено»', s and s['live'] and s['live'].startswith(EMPTY) and 'Найдено' not in s['live'], s)
        chk(f'{name}: выходы («Искать латиницей / подробнее») на экране есть, но в счёт не идут', s and s['exits'] >= 1, s)
    else:
        chk(f'{name}: на экране есть найденные строки, «Ничего не нашлось» нет', s and s['rows'] > 0 and not s['empty'], s)
        chk(f'{name}: диктор «Найдено: N» = числу видимых строк', s and s['live'] == f"Найдено: {s['rows']}", s)
    await pg.keyboard.press('Escape')
    await until(pg, "!document.querySelector('.add')", 5000)

OUT = os.environ.get('SHOTS')
async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await p.chromium.launch(executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
        await ctx.route(lambda u: not u.startswith(BASE), net)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(BASE + '?intro=S')
        chk('World запустился', await until(pg, READY, 30000))
        app = await pg.evaluate("fetch('js/app.js', { cache: 'no-store' }).then(r => r.text()).then(t => (t.match(/const VERSION = '(\\d+)'/) || [])[1])")
        chk(f'страница версии {VERSION}', app == VERSION, app)
        for opts in ('', '{ plus: true }'):
            await case(pg, opts, 'Шмырдыкбург', False)   # кириллица — есть «Искать латиницей» и «Искать подробнее»
            await case(pg, opts, 'xqzvw', False)         # латиница — только «Искать подробнее»
            await case(pg, opts, 'тбилиси', True)
        chk('ошибок в консоли нет', not errs, errs[:3])
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_search_live: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
