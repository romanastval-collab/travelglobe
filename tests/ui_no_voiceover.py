# v325 (Роман 19.12: «давай вообще отключим и вырежем войсовер он нам не нужен вообще»): в приложении нет ничего, что существовало
# только для экранного диктора, а вид для зрячего человека не изменился. На 390×844 открывает основные экраны — «Страны», вкладку 2,
# «Планы», Настройки, Настройки → «Рекорды», поиск (с найденным и «Ничего не нашлось»), окно «+», карточку страны — и проверяет:
#  1) в DOM нет ни одного атрибута aria-* и role (живые области, подписи, роли для диктора);
#  2) нет невидимых текстов для диктора: элементов .sr-only и блоков с текстом, у которых рамка 1×1 или clip;
#  3) экран не пустой (видимый текст есть) — проверки 1–2 не проходят «на пустом месте»;
#  4) ошибок страницы и консоли нет.
# Вид до/после: при SHOTS=<папка> снимки экранов сохраняются (глобус-холсты скрыты — swiftshader рисует шар неодинаково;
# анимации остановлены). При BASE=<папка со снимками прежней версии> каждый снимок сравнивается попиксельно с тем же из BASE:
# доля пикселей, отличающихся больше чем на 24 по каналу, — не больше 0.3% экрана.
# Сеть — записанные ответы tests/fixtures/{photon,nominatim,wikipedia}.json; данные — синтетические tests/fixtures/trips_main.json.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_no_voiceover.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); URL = f'http://localhost:{PORT}/'
OUT = os.environ.get('SHOTS'); BASE = os.environ.get('BASE')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
FX = {k: json.load(open(os.path.join(ROOT, f'tests/fixtures/{k}.json'), encoding='utf8')) for k in ('photon', 'nominatim', 'wikipedia')}
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))

# атрибуты диктора и невидимые тексты: всё, что начинается с aria-, и role; .sr-only; элементы с текстом в рамке ≤ 2×2 или с clip
SCAN = """(() => {
  const attrs = [];
  for (const e of document.querySelectorAll('*')) for (const a of e.attributes) if (/^aria-/.test(a.name) || a.name === 'role')
    attrs.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : ''} ${a.name}="${a.value.slice(0, 40)}"`);
  const hidden = [];
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg') || !e.textContent.trim() || [...e.children].some(k => k.textContent.trim())) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (e.classList.contains('sr-only') || (s.display !== 'none' && r.width <= 2 && r.height <= 2 && s.position === 'absolute') || (s.clip && s.clip !== 'auto'))
      hidden.push(`${e.tagName.toLowerCase()}.${e.className}: ${e.textContent.trim().slice(0, 40)}`);
  }
  return { attrs, hidden, text: document.body.innerText.trim().length };
})()"""

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

async def net(route):
    u = urlparse(route.request.url); q = parse_qs(u.query)
    one = lambda k: (q.get(k) or [''])[0]
    if u.hostname == 'photon.komoot.io': body = FX['photon'].get(one('q')) or {'type': 'FeatureCollection', 'features': []}
    elif u.hostname == 'nominatim.openstreetmap.org': body = (FX['nominatim'].get(one('q')) or []) if u.path.endswith('/search') else []
    elif u.hostname == 'ru.wikipedia.org': body = FX['wikipedia'].get(one('gsrsearch')) or {'batchcomplete': True}
    else: return await route.abort()
    await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body, ensure_ascii=False))

# конечные анимации и переходы доиграли (бесконечные — не ждём)
SETTLED = "document.getAnimations().filter(a => a.playState === 'running' && isFinite(a.effect?.getComputedTiming().endTime)).length === 0"

def diff(a, b):
    from PIL import Image, ImageChops
    A, B = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    if A.size != B.size: return 1.0
    d = ImageChops.difference(A, B).point(lambda v: 255 if v > 24 else 0).convert('L')
    return d.histogram()[255] / (A.size[0] * A.size[1])

async def screen(pg, name, errs):
    await until(pg, SETTLED, timeout=8000)
    await asyncio.sleep(0.3)
    await until(pg, SETTLED, timeout=8000)
    s = await pg.evaluate(SCAN)
    chk(f'{name}: на экране есть текст', s['text'] > 20, s['text'])
    chk(f'{name}: нет атрибутов aria-* и role', not s['attrs'], f"{len(s['attrs'])}: {s['attrs'][:6]}")
    chk(f'{name}: нет невидимых текстов для диктора (.sr-only, рамка 1×1, clip)', not s['hidden'], s['hidden'][:6])
    if OUT or BASE:
        # шар (холсты) скрыт: swiftshader рисует его с мелкими расхождениями; сравнивается интерфейс
        await pg.evaluate("for (const id of ['earth', 'fields', 'globe']) { const c = document.getElementById(id); if (c) c.style.visibility = 'hidden'; }")
        path = os.path.join(OUT or '/tmp', f'nv_{name}.png')
        if OUT: os.makedirs(OUT, exist_ok=True)
        await pg.screenshot(path=path, animations='disabled')
        await pg.evaluate("for (const id of ['earth', 'fields', 'globe']) { const c = document.getElementById(id); if (c) c.style.visibility = ''; }")
        if BASE:
            ref = os.path.join(BASE, f'nv_{name}.png')
            if os.path.exists(ref):
                r = diff(ref, path)
                chk(f'{name}: вид как в BASE (отличается {r * 100:.2f}% пикселей, порог 0.3%)', r <= 0.003, f'{r * 100:.2f}%')
            else: chk(f'{name}: снимок в BASE есть', False, ref)

async def search(pg, opts, q, found):
    await pg.evaluate(f"window._dbg.openAdd({opts})")
    await until(pg, "document.querySelector('.add input[type=search]')", 10000)
    await pg.fill('.add input[type=search]', q)
    # поиск закончился: скелетона нет, есть найденное или «Ничего не нашлось»
    want = "[...document.querySelectorAll('#add-results .row')].length > 0" if found else "/Ничего не/.test(document.querySelector('#add-results')?.innerText || '')"
    await until(pg, f"!document.querySelector('#add-results .skel') && {want}", 15000)
    await asyncio.sleep(0.6)   # подсказки могут дорисоваться (Википедия позже Photon) — берём устоявшееся
    await until(pg, "!document.querySelector('#add-results .skel')", 8000)

async def close_modals(pg):
    await pg.keyboard.press('Escape')
    await asyncio.sleep(0.2)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(URL), net)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        await pg.goto(URL + '?intro=S')
        await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
        await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        tab = lambda i: pg.evaluate(f"document.querySelectorAll('#tiles .tile')[{i}].click()")

        await tab(3)
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '').replace(/\\u00A0/g, ' ').trim()")
        chk(f'версия на экране — {VERSION}', ver == f'Travel Lights, версия {VERSION}', ver)

        await tab(0); await until(pg, "(document.querySelector('#stats')?.textContent || '').length > 0", 10000)
        await screen(pg, 'countries', errs)
        await tab(1); await asyncio.sleep(0.5)
        await screen(pg, 'tab1', errs)
        await tab(2); await until(pg, "document.querySelector('#stats')?.classList.contains('plan')", 10000)
        await screen(pg, 'plans', errs)
        await tab(3); await pg.wait_for_selector('#profile .set-head', state='visible')
        await screen(pg, 'settings', errs)
        await pg.click('#profile .prof-records')
        await pg.wait_for_selector('#profile .dv-top', state='visible')
        await screen(pg, 'records', errs)
        await pg.evaluate("document.querySelector('#profile .sub-head button')?.click()")
        await tab(0); await asyncio.sleep(0.4)

        await search(pg, '', 'тбилиси', True)
        await screen(pg, 'search-found', errs)
        await close_modals(pg)
        await search(pg, '', 'Шмырдыкбург', False)
        await screen(pg, 'search-empty', errs)
        await close_modals(pg)
        await pg.evaluate("window._dbg.openAdd({ plus: true })")
        await until(pg, "document.querySelector('.add input[type=search]')", 10000)
        await screen(pg, 'plus', errs)
        await close_modals(pg)

        cid = next(c['id'] for c in DATA['countries'] if c['status'] == 'visited' and c.get('cities'))
        await pg.evaluate(f"window._dbg.select('{cid}')")
        await until(pg, "[...document.querySelectorAll('.pc-head h1')].some(h => h.getBoundingClientRect().height > 0)", 10000)
        await screen(pg, 'country', errs)

        chk('нет ошибок страницы и консоли', not errs, errs[:3])
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_no_voiceover: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
