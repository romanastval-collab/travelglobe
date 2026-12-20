# v318 (Роман: «Нет места — откатывать изменение»; свод 5.1 п. 5). Нет места в localStorage — изменение отменяется и на экране.
# На 393×852 с синтетическими данными tests/fixtures/trips_main.json:
#  1) версия на экране = VERSION из js/app.js;
#  2) localStorage.setItem подменён: бросает QuotaExceededError. Отметить страну «Был» (Франция) и добавить город в свою страну —
#     store.save() возвращает false, тост-ошибка «не хватает места… отменено» виден (по отрисовке), счёт стран в шапке
#     и в store прежний, Франции и нового города в данных нет, на глобусе Франция не своя;
#  3) «Хочу» → «Был» (Австралия) тем же путём — откат статуса, счёт прежний;
#  4) перезагрузка (подмены нет): данные прежние и совпадают с тем, что было на экране после отката;
#  5) без подмены следующее изменение сохраняется: Франция «Был» → счёт +1, после перезагрузки тоже +1;
#  6) (приёмка) у Токио синтетическое фото; переименование через окно «Название города» при полной памяти — откат: город
#     «Токио», фото при нём (в памяти, в IndexedDB и на странице города), страница города — прежняя; после перезагрузки так же.
#     Без подмены переименование проходит, фото переезжают с городом и остаются после перезагрузки;
#  7) (приёмка) новая заметка Киото при полной памяти, «Готово» — редактор открыт, текст на месте, заметки в данных нет;
#     место есть — «Готово» сохраняет, редактор закрывается, после перезагрузки заметка на месте.
# Ждёт готовности экрана и событий, без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_quota.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
FX = os.path.join(ROOT, 'tests/fixtures/trips_main.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
FR, AU, JP = '250', '036', '392'   # Франция — нет в данных; Австралия — «Хочу»; Япония — «Был»

INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""
# подмена: любая запись в localStorage — как на переполненном телефоне
FULL_ON = """(() => { window._realSet = window._realSet || Storage.prototype.setItem;
  Storage.prototype.setItem = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; })()"""
FULL_OFF = "(() => { Storage.prototype.setItem = window._realSet; })()"

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def close_modals(pg):
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
async def settled(pg, n):
    # шапка после запуска докручивает счётчик (v176) — ждём, пока в ней наше число стран
    await until(pg, f"/^{n}\\s*стран/.test((document.querySelector('#stats')?.textContent || '').replace(/\\u00A0/g, ' '))", timeout=15000)
async def ready(pg):
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
    await close_modals(pg)
# что на экране и в памяти: число стран в шапке (#stats), счёт store, своя ли Франция на глобусе
STATE = """(() => { const s = window._dbg.store, g = window._dbg.globe;
  const st = (document.querySelector('#stats')?.textContent || '').replace(/\\u00A0/g, ' ');
  const own = g && g.styles ? g.styles.get('%s') : undefined;
  return { n: s.countryCount, stats: st, fr: !!s.data.countries.find(c => c.id === '%s'), au: (s.data.countries.find(c => c.id === '%s') || {}).status,
    jpCities: (s.data.countries.find(c => c.id === '%s') || { cities: [] }).cities.map(x => x.name), frOwn: own || null };
})()""" % (FR, FR, AU, JP)
STORED = "JSON.parse(localStorage.getItem('moy-globus-data-v1')).countries.map(c => c.id + ':' + c.status + ':' + c.cities.length).join(',')"
# тост виден по отрисовке: класс show, есть размер и не прозрачен
TOAST = """(() => { const t = document.querySelector('#toast'); if (!t) return null; const r = t.getBoundingClientRect(), cs = getComputedStyle(t);
  return { show: t.classList.contains('show'), err: t.classList.contains('error'), h: r.height, top: r.top, op: +cs.opacity, txt: t.textContent.replace(/\\u00A0/g, ' ') }; })()"""

# фото Токио: в памяти (Photos.cache), в IndexedDB (snapshot), на странице города; имя города в данных и на экране
PHOTOS = """(async () => { const d = window._dbg, s = d.store, ui = d.ui;
  const recs = (await d.photos.snapshot()).filter(r => r.country === '%s' && r.kind !== 'avatar');
  return { tokyo: !!s.city('%s', 'Токио'), renamed: !!s.city('%s', 'Переименоград'), mem: d.photos.forCity('%s', 'Токио').length,
    memNew: d.photos.forCity('%s', 'Переименоград').length, idb: recs.map(r => r.city), view: ui.cityView,
    head: document.querySelector('.py-rename')?.textContent || null, img: document.querySelectorAll('.pg-city-in img[src^="blob:"]').length }; })()""" % ((JP,) * 5)
NOTE = """(() => { const e = document.querySelector('#note-ed'), r = e ? e.getBoundingClientRect() : null, n = window._dbg.store.notes('%s', 'Киото');
  return { open: !!e && e.classList.contains('show'), h: r ? r.height : 0, text: e ? e.querySelector('.ned-ta').value : null, notes: n.length, first: n[0] ? n[0].text : null }; })()""" % JP
async def open_city(pg, name):
    await close_modals(pg)
    await pg.evaluate("""(() => { const d = window._dbg, c = d.store.country('%s'); d.select(c.id); d.openCity(c, d.store.city(c.id, '%s')); })()""" % (JP, name))
    await until(pg, "document.querySelector('.py-rename')?.textContent === '%s'" % name)

async def main():
    fx = json.load(open(FX, encoding='utf8'))
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT % json.dumps(json.dumps(fx['data'], ensure_ascii=False)))
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        await pg.goto(f'http://localhost:{PORT}/?intro=S')
        await ready(pg)

        # ——— 1) версия
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .set-head', state='visible')
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent")
        chk(f'версия на экране — {VERSION} (js/app.js)', NB(v) == f'Travel Lights, версия {VERSION}', v)
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
        await until(pg, "window._dbg.ui.tab !== 'profile'")
        await settled(pg, await pg.evaluate("window._dbg.store.countryCount"))
        s0 = await pg.evaluate(STATE); st0 = await pg.evaluate(STORED)
        chk('исходно: 9 стран в счёте (10 в данных, Австралия «Хочу»), Франции нет', s0['n'] == 9 and not s0['fr'] and s0['au'] == 'wish' and str(s0['n']) in s0['stats'], s0)

        # ——— 2) нет места: Франция «Был», город в Японию
        await pg.evaluate(FULL_ON)
        r = await pg.evaluate(f"(() => {{ const s = window._dbg.store; const ok1 = s.addCountry(s.byId.get('{FR}'), 'visited'); window._dbg.select('{FR}');"
                              f" const nm = s.addCity('{JP}', {{ name: 'Тестоград', lat: 35.1, lon: 139.1, years: [2020] }}); return {{ ok1: ok1 === null, nm }}; }})()")
        chk('запись не удалась: addCountry вернул null', r['ok1'], r)
        await until(pg, "document.querySelector('#toast').classList.contains('show') && +getComputedStyle(document.querySelector('#toast')).opacity > 0.9", timeout=5000)
        t = await pg.evaluate(TOAST)
        chk('тост-ошибка виден: «не хватает места», «отменено», «Освободите место»', t and t['show'] and t['err'] and t['h'] > 20 and t['op'] > 0.5 and t['top'] < 852
            and 'не хватает места' in t['txt'] and 'отменено' in t['txt'] and 'Освободите место' in t['txt'], t)
        s1 = await pg.evaluate(STATE)
        chk('откат на экране: счёт стран прежний (шапка и store), Франции нет, на глобусе не своя', s1['n'] == s0['n'] and s1['stats'] == s0['stats'] and not s1['fr'] and not s1['frOwn'], s1)
        chk('откат: в Японии нет «Тестограда»', 'Тестоград' not in s1['jpCities'] and s1['jpCities'] == s0['jpCities'], s1['jpCities'])

        # ——— 3) «Хочу» → «Был» — тоже откат
        await pg.evaluate("document.querySelector('#toast').classList.remove('show')")
        ok = await pg.evaluate(f"(() => {{ window._dbg.store.setStatus('{AU}', 'visited'); return window._dbg.store.country('{AU}').status; }})()")
        t = await pg.evaluate(TOAST); s2 = await pg.evaluate(STATE)
        chk('«Хочу» → «Был» не записалось: статус снова «Хочу», счёт прежний, тост-ошибка', ok == 'wish' and s2['n'] == s0['n'] and s2['stats'] == s0['stats'] and t['show'] and t['err'], (ok, s2['n'], t))
        await pg.evaluate(FULL_OFF)
        chk('в localStorage — прежние данные', await pg.evaluate(STORED) == st0)

        # ——— 4) перезагрузка: то же, что было на экране после отката
        await pg.reload(); await ready(pg)
        await settled(pg, s0['n'])
        s3 = await pg.evaluate(STATE)
        chk('после перезагрузки данные прежние и совпадают с экраном до неё', s3['n'] == s1['n'] and s3['stats'] == s1['stats'] and not s3['fr'] and s3['au'] == 'wish' and s3['jpCities'] == s1['jpCities'], s3)

        # ——— 5) без подмены — сохраняется нормально
        r = await pg.evaluate(f"(() => {{ const s = window._dbg.store; return !!s.addCountry(s.byId.get('{FR}'), 'visited'); }})()")
        await until(pg, f"window._dbg.store.countryCount === {s0['n'] + 1}")
        await settled(pg, s0['n'] + 1)
        s4 = await pg.evaluate(STATE)
        chk('место есть: Франция «Был» записалась, счёт +1 на экране', r and s4['fr'] and str(s0['n'] + 1) in s4['stats'], s4)
        await pg.reload(); await ready(pg)
        await settled(pg, s0['n'] + 1)
        s5 = await pg.evaluate(STATE)
        chk('после перезагрузки Франция на месте, счёт +1', s5['fr'] and s5['n'] == s0['n'] + 1 and s5['stats'] == s4['stats'], s5)

        # ——— 6) переименование города с фото при полной памяти — фото остаются при городе
        await pg.evaluate(f"""(async () => {{ const cv = document.createElement('canvas'); cv.width = cv.height = 16;
          const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 16, 16);
          const b = await new Promise(r => cv.toBlob(r, 'image/jpeg'));
          await window._dbg.photos.add('{JP}', 'Токио', b, b, {{ year: 2020 }}); }})()""")
        await open_city(pg, 'Токио')
        await until(pg, "document.querySelectorAll('.pg-city-in img[src^=\"blob:\"]').length >= 1")
        await pg.evaluate(FULL_ON)
        await pg.evaluate("document.querySelector('#toast').classList.remove('show')")
        await pg.evaluate("document.querySelector('.py-rename').click()")
        await pg.wait_for_selector('#modals .modal .field input', state='visible')
        await pg.fill('#modals .modal .field input', 'Переименоград')
        await pg.evaluate("document.querySelector('#modals .modal .mh .x.r').click()")
        await until(pg, "document.querySelector('#toast').classList.contains('show') && document.querySelector('#toast').classList.contains('error') && +getComputedStyle(document.querySelector('#toast')).opacity > 0.9", timeout=5000)
        p1 = await pg.evaluate(PHOTOS)
        chk('переименование не записалось: город «Токио», фото при нём (память и IndexedDB), страница города прежняя с фото',
            p1['tokyo'] and not p1['renamed'] and p1['mem'] == 1 and p1['memNew'] == 0 and p1['idb'] == ['Токио'] and p1['view'] == 'Токио' and p1['head'] == 'Токио' and p1['img'] >= 1, p1)
        t = await pg.evaluate(TOAST)
        chk('тост-ошибка «не хватает места» виден', t['show'] and t['err'] and t['op'] > 0.5 and 'не хватает места' in t['txt'], t)
        await pg.evaluate(FULL_OFF)
        await pg.reload(); await ready(pg)
        await until(pg, f"window._dbg.photos.forCity('{JP}', 'Токио').length === 1", timeout=10000)
        p2 = await pg.evaluate(PHOTOS)
        chk('после перезагрузки: город «Токио», фото при нём', p2['tokyo'] and not p2['renamed'] and p2['mem'] == 1 and p2['idb'] == ['Токио'], p2)
        # место есть — переименование проходит, фото переезжают
        await open_city(pg, 'Токио')
        await pg.evaluate("document.querySelector('.py-rename').click()")
        await pg.wait_for_selector('#modals .modal .field input', state='visible')
        await pg.fill('#modals .modal .field input', 'Переименоград')
        await pg.evaluate("document.querySelector('#modals .modal .mh .x.r').click()")
        await until(pg, f"window._dbg.photos.forCity('{JP}', 'Переименоград').length === 1 && document.querySelector('.py-rename')?.textContent === 'Переименоград'", timeout=5000)
        await pg.reload(); await ready(pg)
        await until(pg, f"window._dbg.photos.forCity('{JP}', 'Переименоград').length === 1", timeout=10000)
        p3 = await pg.evaluate(PHOTOS)
        chk('место есть: город переименован, фото переехали с ним (и после перезагрузки)', not p3['tokyo'] and p3['renamed'] and p3['memNew'] == 1 and p3['idb'] == ['Переименоград'], p3)

        # ——— 7) новая заметка при полной памяти — редактор не закрывается, текст на месте
        await open_city(pg, 'Киото')
        await pg.evaluate(FULL_ON)
        await pg.evaluate("document.querySelector('#toast').classList.remove('show')")
        await pg.evaluate("document.querySelector('.nt-empty').click()")
        await until(pg, "document.querySelector('#note-ed.show')")
        await pg.fill('#note-ed .ned-ta', 'Тестовая заметка')
        await pg.evaluate("document.querySelector('#note-ed .ned-done').click()")
        await until(pg, "document.querySelector('#toast').classList.contains('show') && document.querySelector('#toast').classList.contains('error') && +getComputedStyle(document.querySelector('#toast')).opacity > 0.9", timeout=5000)
        n1 = await pg.evaluate(NOTE)
        t = await pg.evaluate(TOAST)
        chk('заметка не записалась: редактор открыт (виден), текст на месте, в данных заметки нет, тост-ошибка',
            n1['open'] and n1['h'] > 200 and n1['text'] == 'Тестовая заметка' and n1['notes'] == 0 and t['err'] and 'не хватает места' in t['txt'], (n1, t))
        await pg.evaluate(FULL_OFF)
        await pg.evaluate("document.querySelector('#note-ed .ned-done').click()")
        await until(pg, "!document.querySelector('#note-ed') && window._dbg.store.notes('%s', 'Киото').length === 1" % JP, timeout=5000)
        await pg.reload(); await ready(pg)
        n2 = await pg.evaluate(NOTE)
        chk('место есть: «Готово» сохранило заметку, после перезагрузки она на месте', not n2['open'] and n2['notes'] == 1 and n2['first'] == 'Тестовая заметка', n2)

        chk('ошибок страницы и консоли нет', not errs, errs)
        await b.close()
    print('ok ui_quota' if all(RES) else 'FAIL ui_quota')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
