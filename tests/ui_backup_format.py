# W-169: формат резервной копии v1 (описание — DESIGN.md, «W-169 — формат резервной копии v1»; эталон — tests/fixtures/backup_v1.json).
# Полный путь через экран «Настройки → Данные» на 390×844 (на телефоне до этого — другие синтетические данные):
#  1) эталон восстанавливается: тост «Копия восстановлена», в шапке «Стран» — 3 страны и 4 города (как в эталоне без транзита и «Хочу»),
#     данные в памяти = data эталона, на телефоне 1 фото и фото профиля;
#  2) «Сохранить копию» после восстановления: верхний уровень файла — те же поля, что у эталона; data совпадает с эталоном целиком;
#     у фото те же country, city, lat, lon, year, added (картинка перекодирована при восстановлении — сравнивается только то, что
#     это data:image/jpeg); version = 1. Метка времени created не сравнивается;
#  3) копия с version: 2 — отказ сразу после выбора файла: окна «Заменить данные копией?» нет, на экране тост «Эта копия сделана
#     в более новой версии Travel Lights…», данные (localStorage) и фото (IndexedDB) не изменились, шапка прежняя;
#  4) копия без поля version (старые копии) — принимается и восстанавливается.
# Данные синтетические. Ждёт готовности экрана и событий (окна, загрузки), без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_backup_format.py  — или весь набор: sh tests/run.sh
import asyncio, copy, json, os, re, sys, tempfile
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
FX = os.path.join(ROOT, 'tests/fixtures/backup_v1.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: re.sub(r'\s+', ' ', (s or '').replace('\u00a0', ' ')).strip()
NEWER = 'Эта копия сделана в более новой версии Travel Lights. Обновите Travel Lights и восстановите копию снова. Ваши данные не изменились'

# на телефоне до восстановления — другие данные (Австрия, Вена) и «Пара вопросов» пройдена (introAsked, см. ui_backup_geo.py, v347);
# «Поделиться» выключено — копия отдаётся загрузкой (так её ловит сценарий)
SEED = {'countries': [{'id': '040', 'status': 'visited', 'years': [2020], 'cities': [{'name': 'Вена', 'lat': 48.2082, 'lon': 16.3738, 'years': [2020]}], 'places': []}], 'introAsked': True}
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) { }
})();"""
# всё, что лежит в IndexedDB (фото и фото профиля), без самих картинок — только размеры
IDB = """new Promise((res, rej) => { const r = indexedDB.open('moy-globus'); r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result, q = db.transaction('photos').objectStore('photos').getAll();
    q.onsuccess = () => { res(q.result.map(p => ({ id: p.id, kind: p.kind || null, country: p.country ?? null, city: p.city ?? null, lat: p.lat ?? null, lon: p.lon ?? null, year: p.year ?? null, added: p.added ?? null, size: p.blob ? p.blob.size : null, thumb: p.thumb ? p.thumb.size : null })).sort((a, b) => String(a.id).localeCompare(String(b.id)))); db.close(); };
    q.onerror = () => rej(q.error); }; })"""
LS = "localStorage.getItem('moy-globus-data-v1')"
NO_MODAL = "!document.querySelector('#modals .modal.show')"
TOAST = "(() => { const t = document.querySelector('#toast'), r = t.getBoundingClientRect(); return { text: t.textContent, show: t.classList.contains('show'), err: t.classList.contains('error'), h: r.height, top: r.top, bottom: r.bottom, vh: innerHeight }; })()"

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def click_sheet(pg, sel):
    await until(pg, f"(() => {{ const b = document.querySelector('#modals .modal.show {sel}'); return b && b.getBoundingClientRect().height > 0; }})()")
    await pg.evaluate(f"document.querySelector('#modals .modal.show {sel}').click()")
async def open_data(pg):
    # уже на «Данных» — ничего не нажимаем (повторное касание «Настроек» ведёт на «Страны», v209)
    if await pg.evaluate("(() => { const b = document.querySelector('#profile .save-backup'); return !!b && b.getBoundingClientRect().height > 0; })()"): return
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
    await pg.wait_for_selector('#profile .prof-data, #profile .save-backup', state='visible')
    if not await pg.evaluate("!!document.querySelector('#profile .save-backup')"): await pg.click('#profile .prof-data')
    await pg.wait_for_selector('#profile .save-backup', state='visible')
async def pick(pg, path):
    await pg.evaluate("document.querySelectorAll('#toast').forEach(t => t.textContent = '')")
    await until(pg, NO_MODAL, 5000)
    async with pg.expect_file_chooser() as fc:
        await pg.click('#profile .restore-backup')
    await (await fc.value).set_files(path)
async def restore(pg, path, tmp, tag, fewer=False):
    # «Восстановить из копии» → «Заменить» (→ «В файле меньше данных» → «Да, заменить») → копия того, что сейчас (загрузка)
    # → «Да, восстановить» → тост
    await pick(pg, path)
    await click_sheet(pg, 'button.danger')
    if fewer:
        # «В файле» приложение пишет с неразрывным пробелом — ищем по «меньше данных»
        await until(pg, "[...document.querySelectorAll('#modals .modal.show')].some(m => m.textContent.includes('меньше данных'))")
        await pg.evaluate("[...document.querySelectorAll('#modals .modal.show')].find(m => m.textContent.includes('меньше данных')).querySelector('button.danger').click()")
    async with pg.expect_download() as dl:
        await click_sheet(pg, 'button.save-copy')
    await (await dl.value).save_as(os.path.join(tmp, f'before-{tag}.json'))
    await click_sheet(pg, 'button.confirm-saved')
    await until(pg, "/Копия восстановлена/.test(document.querySelector('#toast').textContent)", timeout=30000)
    return NB(await pg.evaluate("document.querySelector('#toast').textContent"))
async def header(pg):
    # шапка вкладки «Страны»: число стран и «N городов»
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
    await until(pg, "!!document.querySelector('#stats .big .n')", 10000)
    return await pg.evaluate("(() => { const s = document.querySelector('#stats'), T = e => e ? e.textContent.replace(/\\u00A0/g, ' ').trim() : null, f = [...s.querySelectorAll('.facts > span')].find(x => /город/.test(x.textContent)); return { n: T(s.querySelector('.big .n')), u: T(s.querySelector('.big .u')), cities: f ? T(f.querySelector('b')) + ' ' + T(f).replace(T(f.querySelector('b')), '').trim() : null, h: s.getBoundingClientRect().height }; })()")
async def header_is(pg, n, cities):
    try: await until(pg, f"(() => {{ const s = document.querySelector('#stats'); return s && s.querySelector('.big .n')?.textContent === '{n}' && /{cities}\\s*город/.test(s.textContent.replace(/\\u00A0/g, ' ')); }})()", 8000)
    except TimeoutError: pass
    return await header(pg)

async def main():
    fx = json.load(open(FX, encoding='utf8'))
    tmp = tempfile.mkdtemp(prefix='world-backup-format-')
    v2 = copy.deepcopy(fx); v2['version'] = 2
    v2_path = os.path.join(tmp, 'v2.json'); json.dump(v2, open(v2_path, 'w', encoding='utf8'), ensure_ascii=False)
    nov = copy.deepcopy(fx); del nov['version']
    nov['data']['countries'] = [c for c in nov['data']['countries'] if c['iso2'] != 'IT']   # чтобы было видно, что копия применилась
    nov_path = os.path.join(tmp, 'noversion.json'); json.dump(nov, open(nov_path, 'w', encoding='utf8'), ensure_ascii=False)
    # ожидаемое по эталону (независимо от приложения): страны «Был» без транзита, их города
    counted = [c for c in fx['data']['countries'] if c['status'] == 'visited' and not c.get('transit')]
    E_N, E_C = len(counted), sum(len(c['cities']) for c in counted)
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True, accept_downloads=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT % json.dumps(json.dumps(SEED, ensure_ascii=False)))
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

        # ——— 1) эталон восстанавливается
        t = await restore(pg, FX, tmp, 'fx')
        chk(f'эталон: тост «Копия восстановлена: {E_N} страны, {E_C} города, 2 места, 1 фото»', t == f'Копия восстановлена: {E_N} страны, {E_C} города, 2 места, 1 фото', t)
        await until(pg, "window._dbg.photos.cache.length === 1 && !!window._dbg.photos.avatar")
        mem = await pg.evaluate("JSON.parse(JSON.stringify(window._dbg.store.data))")
        chk('эталон: данные на телефоне = data эталона (все поля)', mem == fx['data'], json.dumps(mem, ensure_ascii=False)[:300])
        hd = await header_is(pg, E_N, E_C)
        chk(f'эталон: шапка «Стран» — {E_N} страны и {E_C} города (как в эталоне без транзита и «Хочу»)', hd['n'] == str(E_N) and hd['cities'] == f'{E_C} города' and hd['h'] > 0, hd)

        # ——— 2) «Сохранить копию» — тот же формат, что у эталона
        await open_data(pg)
        await until(pg, NO_MODAL, 5000)
        await pg.click('#profile .save-backup')
        await pg.wait_for_selector('#profile .send-backup', state='visible')
        async with pg.expect_download() as dl:
            await pg.click('#profile .send-backup')
        out = os.path.join(tmp, 'export.json'); await (await dl.value).save_as(out)
        await click_sheet(pg, 'button.confirm-saved')
        js = json.load(open(out, encoding='utf8'))
        chk('экспорт: верхний уровень — те же поля, что у эталона', sorted(js) == sorted(fx), (sorted(js), sorted(fx)))
        chk('экспорт: app moy-globus, version 1, created — строка ISO', js.get('app') == 'moy-globus' and js.get('version') == 1 and re.match(r'^\d{4}-\d\d-\d\dT', str(js.get('created'))), {k: js.get(k) for k in ('app', 'version', 'created')})
        chk('экспорт: data совпадает с эталоном целиком', js.get('data') == fx['data'], json.dumps(js.get('data'), ensure_ascii=False)[:300])
        meta = lambda q: {k: v for k, v in q.items() if k != 'data'}
        chk('экспорт: фото — те же поля и значения (кроме картинки)', [meta(q) for q in js.get('photos', [])] == [meta(q) for q in fx['photos']], js.get('photos', [{}])[0].keys() if js.get('photos') else js.get('photos'))
        chk('экспорт: картинки фото и профиля — data:image/jpeg;base64', all(str(q.get('data', '')).startswith('data:image/jpeg;base64,') for q in js.get('photos', [])) and str(js.get('avatar', '')).startswith('data:image/jpeg;base64,'))

        # ——— 3) копия с version: 2 — отказ, ничего не меняется
        await open_data(pg)
        ls0, idb0, hd0 = await pg.evaluate(LS), await pg.evaluate(IDB), await header(pg)
        await open_data(pg)
        await pick(pg, v2_path)
        try: await until(pg, "document.querySelector('#toast').textContent.includes('новее') || document.querySelector('#toast').textContent.includes('новой версии') || !!document.querySelector('#modals .modal.show')", 10000)
        except TimeoutError: pass
        modal = await pg.evaluate("!!document.querySelector('#modals .modal.show')")
        ts = await pg.evaluate(TOAST)
        chk('version 2: окна «Заменить данные копией?» нет', not modal, await pg.evaluate("document.querySelector('#modals .modal.show')?.textContent || ''"))
        chk('version 2: на экране тост «Эта копия сделана в более новой версии Travel Lights…»', NB(ts['text']) == NEWER and ts['show'] and ts['err'] and ts['h'] > 0 and ts['top'] >= 0 and ts['bottom'] <= ts['vh'], ts)
        if modal:   # старое поведение: окно открылось — закрываем «Отмена», данные не трогаем
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        chk('version 2: данные на телефоне не изменились (localStorage)', await pg.evaluate(LS) == ls0)
        chk('version 2: фото не изменились (IndexedDB)', await pg.evaluate(IDB) == idb0)
        hd1 = await header(pg)
        chk('version 2: шапка прежняя', hd1 == hd0, (hd1, hd0))

        # ——— 4) копия без version — принимается
        await open_data(pg)
        t = await restore(pg, nov_path, tmp, 'nov', fewer=True)   # в копии на 1 страну меньше — второе подтверждение
        chk('без version: копия восстановлена', t.startswith('Копия восстановлена: 2 страны, 3 города'), t)
        hd2 = await header_is(pg, 2, 3)
        chk('без version: шапка — 2 страны и 3 города', hd2['n'] == '2' and hd2['cities'] == '3 города', hd2)
        chk('без ошибок страницы', not errs, errs)
        await b.close()
    print('ok backup_format' if all(RES) else 'FAIL backup_format')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
