# W-164 (находка роли 15): двойное нажатие по необратимым и создающим кнопкам. Раньше двойной тап по «Удалить страну» в окне
# подтверждения удалял страну дважды: второе удаление сразу стирало фото первого, и «Отменить» возвращало страну без фото
# и без дома; двойной тап по «Добавить» в новом доме / заметке / месте создавал две одинаковые записи. Сюда же W-112:
# второе «Восстановить из копии» во время первого не запускается.
# На 390×844 с синтетической копией tests/fixtures/double_tap.json (Австрия: город, дом, 2 фото; Словакия; Италия «Хочу»):
#  0) версия на экране = VERSION из js/app.js;
#  1) W-112: «Восстановить из копии» → «Заменить» двумя касаниями подряд — окно хода одно; пока оно открыто, касание
#     «Восстановить из копии» не открывает выбор файла и говорит «Идёт восстановление»; в данных — копия ровно один раз;
#  2) «Удалить страну» внизу карточки и «Удалить страну» в окне подтверждения — дважды двумя click подряд без ожидания,
#     затем то же настоящим dblclick: окно подтверждения одно, удаление одно; «Отменить» → страна на месте с 2 фото
#     (память, IndexedDB, строка «2 фото» в карточке) и домом (плашка «Жил в Вене» в карточке), счёт «страны» в шапке прежний;
#     фото не стираются и после того, как тост ушёл;
#  3) «Добавить» нового дома, «Готово» новой заметки, «Добавить» нового места (и Enter в «Новом месте» с карты) — два click
#     подряд и dblclick: запись одна (данные) и на экране одна (плашки дома в карточке, плитки заметок, счётчик «Места»).
# Ждёт готовности экрана и событий; одна пауза — 7 с, чтобы тост «Отменить» точно ушёл (так задумано: проверяем, что фото живы).
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_double_tap.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
FX = os.path.join(ROOT, 'tests/fixtures/double_tap.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
AT, SK, IT = '040', '703', '380'

# пустой телефон («Пара вопросов» пройдена): восстановление идёт сразу, без «копии того, что сейчас»
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""
IDB_N = """new Promise((res, rej) => { const r = indexedDB.open('moy-globus'); r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result, q = db.transaction('photos').objectStore('photos').getAll();
    q.onsuccess = () => { res(q.result.filter(p => p.kind !== 'avatar' && p.country === '%s').length); db.close(); }; q.onerror = () => rej(q.error); }; })"""
NO_MODAL = "!document.querySelector('#modals .modal.show') && !document.querySelector('#note-ed')"
VIS = "(el => !!el && el.getBoundingClientRect().height > 0)"

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def calm(pg):
    await until(pg, NO_MODAL, 8000)
async def twice(pg, sel):
    # «два click подряд без ожидания»: оба нажатия в одном кадре, до того как окно успело уехать
    await pg.evaluate(f"(() => {{ const b = document.querySelector({json.dumps(sel)}); b.click(); b.click(); }})()")
async def card(pg, cid):
    await pg.evaluate(f"_dbg.select('{cid}')")
    await until(pg, f"{VIS}(document.querySelector('#sheet-body .sheet-cc .act-del'))", 8000)
    return await pg.evaluate("""(() => { const cc = document.querySelector('#sheet-body .sheet-cc');
      const sec = (t) => { const h = [...cc.querySelectorAll('.sec h3')].find(x => x.firstChild && x.firstChild.textContent.trim() === t); return h ? +(h.querySelector('.cnt')?.textContent || 0) : null; };
      return { homes: [...cc.querySelectorAll('.home-badge')].filter(b => b.getBoundingClientRect().height > 0).map(b => b.textContent.replace(/\\u00a0/g, ' ')),
        meta: (cc.querySelector('.meta-line')?.textContent || '').replace(/\\u00a0/g, ' '), places: sec('Места'), cities: sec('Города') }; })()""")
stats_n = "+(document.querySelector('#stats .n')?.textContent || 'NaN')"

async def main():
    fx = json.load(open(FX, encoding='utf8'))
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT % json.dumps(json.dumps({'countries': [], 'introAsked': True, 'gender': 'm'}, ensure_ascii=False)))
        pg = await ctx.new_page(); errs = []; choosers = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(f'http://localhost:{PORT}/?intro=S')
        await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
        await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .prof-data', state='visible')
        await pg.click('#profile .prof-data')
        await pg.wait_for_selector('#profile .restore-backup', state='visible')
        await pg.evaluate("document.querySelector('#profile .sub-head button').click()")
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent")
        chk(f'версия на экране — {VERSION} (js/app.js)', NB(v) == f'Travel Lights, версия {VERSION}', v)
        await pg.click('#profile .prof-data'); await pg.wait_for_selector('#profile .restore-backup', state='visible')

        # ——— 1) W-112: второе восстановление во время первого
        async with pg.expect_file_chooser() as fc:
            await pg.click('#profile .restore-backup')
        await (await fc.value).set_files(FX)
        await until(pg, f"{VIS}(document.querySelector('#modals .modal.show button.danger'))")
        pg.on('filechooser', lambda f: choosers.append(1))
        # как только появилось окно хода — сразу «Восстановить из копии» ещё раз (восстановление ещё идёт: фото пишутся в IndexedDB)
        await pg.evaluate("""(() => { window._t = { busy: 0, during: null, toast: '' };
          new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('busy')) {
            window._t.busy++;
            if (window._t.during === null) { document.querySelector('#profile .restore-backup').click(); window._t.during = !!document.querySelector('#modals .modal.busy'); window._t.toast = document.querySelector('#toast').textContent; }
          } }).observe(document.querySelector('#modals'), { childList: true }); })()""")
        await twice(pg, '#modals .modal.show button.danger')
        await until(pg, "/Копия восстановлена/.test(document.querySelector('#toast').textContent)", timeout=30000)
        t = await pg.evaluate("window._t")
        chk('W-112: «Заменить» двумя касаниями — окно хода восстановления одно', t['busy'] == 1, t)
        chk('W-112: «Восстановить из копии» во время восстановления — «Идёт восстановление копии», выбор файла не открылся',
            t['during'] is True and 'Идёт восстановление' in NB(t['toast']) and not choosers, (t, choosers))
        d = await pg.evaluate("(() => { const s = _dbg.store; return { n: s.all.length, homes: s.homes.length, ph: _dbg.photos.cache.length }; })()")
        chk('W-112: в данных копия ровно один раз — 3 страны, 1 дом, 2 фото', d == {'n': 3, 'homes': 1, 'ph': 2}, d)
        await calm(pg)
        await pg.evaluate("_dbg.openTab('countries')")
        await until(pg, "!!document.querySelector('#stats .n')", 8000)
        n0 = await pg.evaluate(stats_n)
        c0 = await card(pg, AT)
        chk('до удаления: в карточке Австрии «Жил в Вене» и «2 фото»', len(c0['homes']) == 1 and 'Жил в Вене' in c0['homes'][0] and '2 фото' in c0['meta'], c0)

        # ——— 2) «Удалить страну» двойным нажатием, затем «Отменить»
        for mode in ('два click подряд', 'dblclick'):
            await card(pg, AT)
            if mode == 'dblclick': await pg.dblclick('#sheet-body .sheet-cc .act-del')
            else: await twice(pg, '#sheet-body .sheet-cc .act-del')
            await until(pg, f"{VIS}(document.querySelector('#modals .modal.show button.danger'))")
            await asyncio.sleep(0.05)
            sheets = await pg.evaluate("[...document.querySelectorAll('#modals .modal.top')].filter(r => !r.dataset.closing && /Удалить страну/.test(r.textContent)).length")
            chk(f'{mode} по «Удалить страну» в карточке — окно подтверждения одно', sheets == 1, sheets)
            if mode == 'dblclick': await pg.dblclick('#modals .modal.show button.danger')
            else: await twice(pg, '#modals .modal.show button.danger')
            await until(pg, f"!_dbg.store.country('{AT}') && {VIS}(document.querySelector('#toast.show .tact'))", 8000)
            await asyncio.sleep(0.4)   # второе (лишнее) удаление пришло бы через 120 мс после первого
            ph_mid = await pg.evaluate(IDB_N % AT)
            chk(f'{mode}: страна удалена, фото пока на месте (ждут, пока уйдёт тост) — {ph_mid}', ph_mid == 2, ph_mid)
            await pg.evaluate("document.querySelector('#toast.show .tact').click()")
            await until(pg, f"!!_dbg.store.country('{AT}')", 5000)
            d = await pg.evaluate(f"(() => {{ const s = _dbg.store; return {{ homes: s.homesIn('{AT}').map(x => x.city), ph: _dbg.photos.forCountry('{AT}').length, cities: s.country('{AT}').cities.map(x => x.name) }}; }})()")
            idb = await pg.evaluate(IDB_N % AT)
            chk(f'{mode}: «Отменить» вернуло страну целиком — город, дом, 2 фото (память и IndexedDB)', d == {'homes': ['Вена'], 'ph': 2, 'cities': ['Вена']} and idb == 2, (d, idb))
            c1 = await card(pg, AT)
            chk(f'{mode}: на экране — «Жил в Вене», «2 фото», «Города 1»', len(c1['homes']) == 1 and 'Жил в Вене' in c1['homes'][0] and '2 фото' in c1['meta'] and c1['cities'] == 1, c1)
            await pg.evaluate("_dbg.select(null)"); await calm(pg)
            n1 = await pg.evaluate(stats_n)
            chk(f'{mode}: счёт стран в шапке прежний — {n1}', n1 == n0, (n1, n0))
        await asyncio.sleep(7)   # тост «Отменить» давно ушёл: фото не должны стереться
        idb = await pg.evaluate(IDB_N % AT)
        chk(f'через 7 с после «Отменить» фото Австрии на месте — {idb}', idb == 2 and await pg.evaluate(f"_dbg.photos.forCountry('{AT}').length") == 2, idb)

        # ——— 3) «Добавить» / «Готово» двойным нажатием — одна запись
        homes = [('два click подряд', SK, 'Братислава', 48.1486, 17.1077, 'SK'), ('dblclick', AT, 'Зальцбург', 47.8095, 13.055, 'AT')]
        for mode, cid, city, lat, lon, iso in homes:
            await calm(pg)
            before = await pg.evaluate("_dbg.store.homes.length")
            vis0 = len((await card(pg, cid))['homes']); await pg.evaluate("_dbg.select(null)"); await calm(pg)
            await pg.evaluate(f"_dbg.openHomeEditor({{ city: '{city}', lat: {lat}, lon: {lon}, iso2: '{iso}', from: null }}, true)")
            await until(pg, f"{VIS}(document.querySelector('#modals .modal.show .mh .x.r'))")
            await asyncio.sleep(0.35)
            if mode == 'dblclick': await pg.dblclick('#modals .modal.show .mh .x.r')
            else: await twice(pg, '#modals .modal.show .mh .x.r')
            await calm(pg); await asyncio.sleep(0.2)
            got = await pg.evaluate(f"_dbg.store.homes.filter(x => x.city === '{city}').length")
            vis1 = len((await card(pg, cid))['homes']); await pg.evaluate("_dbg.select(null)")
            chk(f'{mode} по «Добавить» нового дома «{city}» — дом один (данные {got}, всего {before}→{before + got}; плашек в карточке {vis0}→{vis1})', got == 1 and vis1 == vis0 + 1, (got, vis0, vis1))

        for mode in ('два click подряд', 'dblclick'):
            await calm(pg)
            txt = f'Синтетическая заметка {mode}'
            await pg.evaluate(f"(() => {{ const d = _dbg, c = d.store.country('{SK}'); d.select(c.id); d.openCity(c, d.store.city(c.id, 'Братислава')); }})()")
            await until(pg, "!!document.querySelector('#sheet-body .nt-list, #sheet-body .nt-empty, #pages .nt-list, #pages .nt-empty')", 8000)
            await pg.evaluate(f"(() => {{ const d = _dbg, c = d.store.country('{SK}'); d.openNoteEditor(c, d.store.city(c.id, 'Братислава'), null); }})()")
            await until(pg, f"{VIS}(document.querySelector('#note-ed.show .ned-done'))")
            await pg.fill('#note-ed .ned-ta', txt)
            if mode == 'dblclick': await pg.dblclick('#note-ed .ned-done')
            else: await twice(pg, '#note-ed .ned-done')
            await until(pg, "!document.querySelector('#note-ed')", 5000)
            got = await pg.evaluate(f"_dbg.store.notes('{SK}', 'Братислава').filter(n => n.text === {json.dumps(txt)}).length")
            VT = f"[...document.querySelectorAll('.nt-tile')].filter(t => t.getBoundingClientRect().height > 0 && t.textContent === {json.dumps(txt)}).length"
            await until(pg, f"{VT} >= 1", 5000)
            await asyncio.sleep(0.3)
            vis1 = await pg.evaluate(VT)
            chk(f'{mode} по «Готово» новой заметки — заметка одна (данные {got}, плиток с этим текстом на странице города {vis1})', got == 1 and vis1 == 1, (got, vis1))
            await pg.evaluate("_dbg.select(null)")

        places = [('два click подряд', 'Синтетическое место А'), ('dblclick', 'Синтетическое место Б')]
        for mode, nm in places:
            await calm(pg)
            vis0 = (await card(pg, IT))['places'] or 0; await pg.evaluate("_dbg.select(null)"); await calm(pg)
            await pg.evaluate(f"_dbg.openConfirmPlace({{ kind: 'place', name: {json.dumps(nm)}, lat: 41.89, lon: 12.49, iso2: 'IT', sub: 'Рим' }})")
            await until(pg, f"{VIS}(document.querySelector('#modals .modal.show .mh .x.r'))")
            await asyncio.sleep(0.35)
            if mode == 'dblclick': await pg.dblclick('#modals .modal.show .mh .x.r')
            else: await twice(pg, '#modals .modal.show .mh .x.r')
            await calm(pg); await asyncio.sleep(0.2)
            got = await pg.evaluate(f"_dbg.store.country('{IT}').places.filter(p => p.name === {json.dumps(nm)}).length")
            vis1 = (await card(pg, IT))['places'] or 0; await pg.evaluate("_dbg.select(null)")
            chk(f'{mode} по «Добавить» нового места — место одно (данные {got}; «Места» в карточке {vis0}→{vis1})', got == 1 and vis1 == vis0 + 1, (got, vis0, vis1))
        # «Новое место» с карты: Enter в поле названия дважды подряд
        await calm(pg)
        vis0 = (await card(pg, IT))['places'] or 0; await pg.evaluate("_dbg.select(null)"); await calm(pg)
        await pg.evaluate("_dbg.openPointPlace({ lon: 12.48, lat: 41.9, cat: _dbg.store.byId.get('380'), name: 'Синтетическая точка' })")
        await until(pg, f"{VIS}(document.querySelector('#modals .modal.show.point input'))")
        await pg.evaluate("(() => { const i = document.querySelector('#modals .modal.show.point input'); for (let k = 0; k < 2; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()")
        await calm(pg); await asyncio.sleep(0.2)
        got = await pg.evaluate(f"_dbg.store.country('{IT}').places.filter(p => p.name === 'Синтетическая точка').length")
        vis1 = (await card(pg, IT))['places'] or 0
        chk(f'Enter дважды в «Новом месте» с карты — место одно (данные {got}; «Места» в карточке {vis0}→{vis1})', got == 1 and vis1 == vis0 + 1, (got, vis0, vis1))
        chk('без ошибок страницы', not errs, errs)
        await b.close()
    print('ok double_tap' if all(RES) else 'FAIL double_tap')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
