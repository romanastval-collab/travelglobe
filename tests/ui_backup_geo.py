# v315 (Роман: «Округлять геометки фото в копии… примерно до 1 км (2 знака после запятой)»).
# Полный путь через экран «Настройки → Данные» на 393×852:
#  1) старая копия tests/fixtures/backup_geo.json (точные геометки фото, 7 знаков) восстанавливается как раньше — на телефоне
#     координаты фото как в файле;
#  2) «Сохранить копию» → в файле у каждого фото lat / lon не больше 2 знаков после запятой (= округление точных), фото без
#     геометки — без lat / lon; номер формата прежний (version 1); на телефоне (IndexedDB) координаты фото не изменились;
#  3) восстановление из новой копии → каждое фото у той же страны и того же города, точки фото на глобусе (globe.pins с фото)
#     те же, что до копии.
# Данные синтетические. Ждёт готовности экрана и событий (окна, загрузки), без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_backup_geo.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys, tempfile
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
FX = os.path.join(ROOT, 'tests/fixtures/backup_geo.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()

# на телефоне до восстановления уже есть данные (страны без фото) — восстановление идёт через «копию того, что сейчас»;
# «Поделиться» выключено — копия отдаётся загрузкой (так её ловит сценарий)
# v347 (редкий таймаут, разбор роли 10): в данных без дома и без introAsked приложение через 4 с после заставки открывает
# «Пару вопросов» (maybeFirstRun, js/app.js), если в этот миг не открыто ни одно окно. Сценарий убирал окна один раз в начале;
# на медленной машине таймер срабатывал в паузе между окнами копии, окно «first-run» оставалось поверх «Профиля», и нажатие
# «Восстановить из копии» ждало 30 с (Page.click: scrim из #modals перехватывает касание). Воспроизведено с замедлением CPU ×8
# (CDP Emulation.setCPUThrottlingRate) — 3 из 3. Исправление: телефон, где «Пара вопросов» уже пройдена (introAsked: true в
# исходных данных), и перед каждым нажатием — ждём, что чужих окон нет (иначе — понятная ошибка, а не 30 с таймаута)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) { }
})();"""
# фото прямо из IndexedDB (что лежит на телефоне), без картинок
IDB = """new Promise((res, rej) => { const r = indexedDB.open('moy-globus'); r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result, q = db.transaction('photos').objectStore('photos').getAll();
    q.onsuccess = () => { res(q.result.filter(p => p.kind !== 'avatar').map(p => ({ country: p.country, city: p.city, lat: p.lat ?? null, lon: p.lon ?? null, added: p.added })).sort((a, b) => a.added - b.added)); db.close(); };
    q.onerror = () => rej(q.error); }; })"""
PINS = "window._dbg.globe.pins.filter(p => p.photo).map(p => [p.country, p.city, p.lon, p.lat]).sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]))"
NO_MODAL = "!document.querySelector('#modals .modal.show')"
CITY_OF ="window._dbg.photos.cache.map(p => { const c = window._dbg.store.country(p.country), x = c && c.cities.find(x => x.name === p.city); return [p.added, p.country, p.city, x ? [x.lat, x.lon] : null]; }).sort((a, b) => a[0] - b[0])"

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def click_sheet(pg, sel):
    # кнопка окна-шторки: ждём, пока окно показано, и нажимаем
    await until(pg, f"(() => {{ const b = document.querySelector('#modals .modal.show {sel}'); return b && b.getBoundingClientRect().height > 0; }})()")
    await pg.evaluate(f"document.querySelector('#modals .modal.show {sel}').click()")
async def open_data(pg):
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
    await pg.wait_for_selector('#profile .prof-data', state='visible')
    await pg.click('#profile .prof-data')
    await pg.wait_for_selector('#profile .save-backup', state='visible')
async def restore(pg, path, tmp, tag):
    # «Восстановить из копии» → «Заменить» → копия того, что сейчас (загрузка) → «Да, восстановить» → тост
    await pg.evaluate("document.querySelectorAll('#toast').forEach(t => t.textContent = '')")
    await until(pg, NO_MODAL, 5000)   # v347: поверх «Профиля» нет открытых окон (см. выше про «Пару вопросов»)
    async with pg.expect_file_chooser() as fc:
        await pg.click('#profile .restore-backup')
    await (await fc.value).set_files(path)
    await click_sheet(pg, 'button.danger')
    async with pg.expect_download() as dl:
        await click_sheet(pg, 'button.save-copy')
    await (await dl.value).save_as(os.path.join(tmp, f'before-{tag}.json'))
    await click_sheet(pg, 'button.confirm-saved')
    await until(pg, "/Копия восстановлена/.test(document.querySelector('#toast').textContent)", timeout=30000)

async def main():
    fx = json.load(open(FX, encoding='utf8'))
    seed = {'countries': fx['data']['countries'], 'introAsked': True}   # v347: «Пара вопросов» уже пройдена (см. INIT)
    tmp = tempfile.mkdtemp(prefix='world-backup-geo-')
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT % json.dumps(json.dumps(seed, ensure_ascii=False)))
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(f'http://localhost:{PORT}/?intro=S')
        await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
        await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await open_data(pg)
        await pg.evaluate("document.querySelector('#profile .sub-head button').click()")
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent")
        chk(f'версия на экране — {VERSION} (js/app.js)', NB(v) == f'Travel Lights, версия {VERSION}', v)
        await pg.click('#profile .prof-data'); await pg.wait_for_selector('#profile .save-backup', state='visible')

        # ——— 1) старая копия с точными геометками — как раньше
        await restore(pg, FX, tmp, 'old')
        await until(pg, "window._dbg.photos.cache.length === 4")
        idb0 = await pg.evaluate(IDB)
        want0 = [{'country': q['country'], 'city': q['city'], 'lat': q.get('lat'), 'lon': q.get('lon'), 'added': q['added']} for q in fx['photos']]
        chk('старая копия: 4 фото, страна, город и точные геометки на телефоне — как в файле', idb0 == want0, (idb0, want0))
        pins0, city0 = await pg.evaluate(PINS), await pg.evaluate(CITY_OF)
        chk(f'старая копия: точки фото на глобусе — {len(pins0)} (Вена, Братислава, Буэнос-Айрес)', len(pins0) == 3, pins0)

        # ——— 2) «Сохранить копию»
        if not await pg.evaluate("!!document.querySelector('#profile .save-backup')"): await open_data(pg)
        await until(pg, NO_MODAL, 5000)   # v347: поверх «Профиля» нет открытых окон
        await pg.click('#profile .save-backup')
        await pg.wait_for_selector('#profile .send-backup', state='visible')
        async with pg.expect_download() as dl:
            await pg.click('#profile .send-backup')
        new_path = os.path.join(tmp, 'world-new.json')
        await (await dl.value).save_as(new_path)
        await click_sheet(pg, 'button.confirm-saved')
        raw = open(new_path, encoding='utf8').read(); js = json.loads(raw)
        chk('новая копия: формат прежний (app moy-globus, version 1), 4 фото', js.get('app') == 'moy-globus' and js.get('version') == 1 and len(js.get('photos', [])) == 4, {k: js.get(k) for k in ('app', 'version')})
        nums = re.findall(r'"(lat|lon)":(-?[0-9.eE+-]+)', raw.split('"photos":', 1)[1])
        long = [n for n in nums if '.' in n[1] and len(n[1].split('.')[1]) > 2 or 'e' in n[1].lower()]
        chk(f'новая копия: геометки фото в файле — {len(nums)} чисел, у всех ≤ 2 знаков после запятой', len(nums) == 6 and not long, (nums, long))
        got = sorted([(q['added'], q['country'], q['city'], q.get('lat'), q.get('lon')) for q in js['photos']])
        exp = sorted([(q['added'], q['country'], q['city'], round(q['lat'], 2) if 'lat' in q else None, round(q['lon'], 2) if 'lon' in q else None) for q in fx['photos']])
        chk('новая копия: геометки = точные, округлённые до 2 знаков; фото без геометки — без lat / lon', got == exp, (got, exp))
        chk('новая копия: точных координат (7 знаков) в файле нет', not any(str(q[k]) in raw for q in fx['photos'] for k in ('lat', 'lon') if k in q))
        cities_new = [x for c in js['data']['countries'] for x in c['cities']]
        chk('новая копия: координаты городов в данных не тронуты', sorted((x['name'], x['lat'], x['lon']) for x in cities_new) == sorted((x['name'], x['lat'], x['lon']) for c in fx['data']['countries'] for x in c['cities']))
        chk('на телефоне геометки фото после копии не изменились (IndexedDB)', await pg.evaluate(IDB) == idb0)

        # ——— 3) восстановление из новой копии
        await restore(pg, new_path, tmp, 'new')
        await until(pg, "window._dbg.photos.cache.length === 4")
        idb1 = await pg.evaluate(IDB)
        chk('после восстановления: у каждого фото та же страна и тот же город', [(q['country'], q['city'], q['added']) for q in idb1] == [(q['country'], q['city'], q['added']) for q in idb0], (idb1, idb0))
        chk('после восстановления: геометки фото — как в файле (2 знака)', [(q['lat'], q['lon']) for q in idb1] == [(e[3], e[4]) for e in exp], idb1)
        city1 = await pg.evaluate(CITY_OF)
        chk('после восстановления: город фото и его координаты — те же', city1 == city0, (city1, city0))
        pins1 = await pg.evaluate(PINS)
        chk('после восстановления: точки фото на глобусе те же (страна, город, долгота, широта)', pins1 == pins0, (pins1, pins0))
        chk('без ошибок страницы', not errs, errs)
        await b.close()
    print('ok backup_geo' if all(RES) else 'FAIL backup_geo')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
