# v316 (Роман, 18.12: «дата рождения не нужна»). Даты рождения в приложении нет совсем.
# На 393×852 с синтетическими данными tests/fixtures/no_birth.json (место рождения — Порту, дата рождения — 9.03.1921, поездки с 1995):
#  1) данные с полем birth загружаются без ошибок, в store поля нет (store.birth, store.data.birth — нет);
#  2) Настройки и «Рекорды»: нет возраста («в N лет», «К N годам», «Сколько стран к возрасту»), года рождения и «Дата рождения»;
#     «Первая поездка» — только год (1995);
#  3) страна рождения: бейдж «Родился здесь · Порту» (v324 — как «Жил») — без года; место рождения осталось;
#  4) шкалы годов без года рождения: окно «Когда вы здесь были?» — от 1950, «Где я жил» — от 1930 (раньше — от 1921);
#  5) восстановление копии с полем birth (тот же файл) через «Настройки → Данные» — «Копия восстановлена», поля нет;
#     новая копия («Сохранить копию») — без birth;
#  6) нигде в DOM нет «Дата рождения», ошибок страницы и консоли нет.
# Ждёт готовности экрана и событий, без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_no_birth.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys, tempfile
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
FX = os.path.join(ROOT, 'tests/fixtures/no_birth.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()
BY = '1921'                                     # год рождения в синтетике
AGE = re.compile(r'в \d+ (год|года|лет)\b|до года|К \d+ годам|возраст', re.I)

INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) { }
})();"""

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])
async def click_sheet(pg, sel):
    await until(pg, f"(() => {{ const b = document.querySelector('#modals .modal.show {sel}'); return b && b.getBoundingClientRect().height > 0; }})()")
    await pg.evaluate(f"document.querySelector('#modals .modal.show {sel}').click()")
async def close_modals(pg):
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
TXT = "(document.querySelector('%s')?.innerText || '').replace(/\\u00A0/g, ' ')"
NO_BIRTH = "!('birth' in window._dbg.store) && window._dbg.store.data.birth === undefined"

async def main():
    fx = json.load(open(FX, encoding='utf8'))
    tmp = tempfile.mkdtemp(prefix='world-no-birth-')
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True)
        await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
        await ctx.add_init_script(INIT % json.dumps(json.dumps(fx['data'], ensure_ascii=False)))
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        await pg.goto(f'http://localhost:{PORT}/?intro=S')
        await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
        await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
        await close_modals(pg)

        # ——— 1) данные с birth загрузились, поля в store нет
        st = await pg.evaluate("({ n: window._dbg.store.countryCount, born: window._dbg.store.born && window._dbg.store.born.city, noBirth: %s })" % NO_BIRTH)
        chk('данные с полем birth загрузились: 4 страны, место рождения Порту на месте, даты рождения в store нет', st['n'] == 4 and st['born'] == 'Порту' and st['noBirth'], st)

        # ——— 2) Настройки и «Рекорды»
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .set-head', state='visible')
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent")
        chk(f'версия на экране — {VERSION} (js/app.js)', NB(v) == f'Travel Lights, версия {VERSION}', v)
        prof = await pg.evaluate(TXT % '#profile')
        chk('Настройки: нет «Дата рождения», возраста и года рождения', 'рождения' not in prof and not AGE.search(prof) and BY not in prof, prof[:300])
        await pg.click('#profile .prof-records')
        await pg.wait_for_selector('#profile .dv-hd-big', state='visible')
        await until(pg, "!!document.querySelector('#profile .dv-my')")
        rec = await pg.evaluate(TXT % '#profile')
        chk('«Рекорды»: нет возраста («в N лет», «К N годам», «Сколько стран к возрасту»)', not AGE.search(rec) and not await pg.evaluate("!!document.querySelector('.dv-ages, .dv-age')"), AGE.search(rec) and rec[max(0, AGE.search(rec).start() - 80):AGE.search(rec).end() + 40])
        chk(f'«Рекорды»: года рождения ({BY}) и «рождения» нет', BY not in rec and 'рождения' not in rec, rec[:300])
        first = await pg.evaluate("""(() => { const t = [...document.querySelectorAll('#profile .dv-my .dv-tl')].find(e => /Первая поездка/.test(e.textContent)); return t ? (t.querySelector('.s')?.textContent || '').replace(/\\u00A0/g, ' ') : null; })()""")
        chk('«Рекорды»: «Первая поездка» — только год «1995»', first == '1995', first)
        await pg.evaluate("document.querySelector('#profile .sub-head button').click()")
        await pg.wait_for_selector('#profile .set-head', state='visible')

        # ——— 3) страна рождения: «Родился здесь · Порту» без года
        await pg.evaluate("_dbg.select(_dbg.store.all.find(c => c.iso2 === 'PT').id)")
        # v324: строка стала бейджем как «Жил» (.home-badge.born-badge): «Родился здесь» и город — отдельными частями
        await until(pg, "!!document.querySelector('.born-badge')", timeout=8000)
        bl = NB(await pg.evaluate("document.querySelector('.born-badge').innerText")).replace('\n', ' ')
        chk('страна рождения: бейдж «Родился здесь Порту» без года', re.sub(r'\s+', ' ', bl) == 'Родился здесь Порту' and BY not in bl, bl)
        card = await pg.evaluate("(document.querySelector('#sheet-body')?.innerText || '') + ' ' + (document.querySelector('#pages')?.innerText || '')")
        chk(f'страна рождения: в карточке нет года рождения ({BY}) и возраста', BY not in card and not AGE.search(NB(card)), card[:300])

        # ——— 4) шкалы годов: «Когда вы здесь были?» — от 1950, «Где я жил» — от 1930 (не от года рождения)
        await pg.evaluate("(() => { const c = _dbg.store.all.find(c => c.iso2 === 'PT'); _dbg.openCity(c, c.cities.find(x => x.name === 'Порту')); })()")
        await until(pg, "(() => { const b = document.querySelector('#pages .dch.add'); return b && b.getBoundingClientRect().height > 0; })()", timeout=8000)
        await pg.evaluate("document.querySelector('#pages .dch.add').click()")
        await until(pg, "document.querySelectorAll('#modals .modal.show .dp2-yrs [data-y]').length > 0")
        ys = await pg.evaluate("[...document.querySelectorAll('#modals .modal.show .dp2-yrs [data-y]')].map(b => +b.dataset.y)")
        chk(f'«Когда вы здесь были?»: годы {min(ys)}–{max(ys)} — от 1950, без года рождения', min(ys) == 1950, (min(ys), max(ys)))
        await close_modals(pg)
        await pg.evaluate("_dbg.select(_dbg.store.all.find(c => c.iso2 === 'CA').id)")
        await until(pg, "(() => { const b = document.querySelector('.home-badge'); return b && b.getBoundingClientRect().height > 0; })()", timeout=8000)
        await pg.evaluate("document.querySelector('.home-badge').click()")
        await until(pg, "document.querySelectorAll('#modals .modal.show select.dp-y option').length > 1")
        hy = await pg.evaluate("[...document.querySelectorAll('#modals .modal.show select.dp-y')].map(s => Math.min(...[...s.options].map(o => +o.value).filter(Boolean)))")
        chk(f'«Где я жил»: год — от 1930, без года рождения ({hy})', hy and all(y == 1930 for y in hy), hy)
        await close_modals(pg)
        dom = await pg.evaluate("document.body.innerText")
        chk('нигде на экране нет «Дата рождения»', 'Дата рождения' not in dom)

        # ——— 5) восстановление копии с birth и новая копия
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await pg.wait_for_selector('#profile .prof-data', state='visible')
        await pg.click('#profile .prof-data')
        await pg.wait_for_selector('#profile .restore-backup', state='visible')
        async with pg.expect_file_chooser() as fc:
            await pg.click('#profile .restore-backup')
        await (await fc.value).set_files(FX)
        await click_sheet(pg, 'button.danger')
        async with pg.expect_download() as dl:
            await click_sheet(pg, 'button.save-copy')
        await (await dl.value).save_as(os.path.join(tmp, 'before.json'))
        await click_sheet(pg, 'button.confirm-saved')
        await until(pg, "/Копия восстановлена/.test(document.querySelector('#toast').textContent)", timeout=30000)
        st2 = await pg.evaluate("({ n: window._dbg.store.countryCount, born: window._dbg.store.born && window._dbg.store.born.city, noBirth: %s })" % NO_BIRTH)
        chk('копия с полем birth восстановилась: 4 страны, место рождения на месте, даты рождения нет', st2['n'] == 4 and st2['born'] == 'Порту' and st2['noBirth'], st2)
        if not await pg.evaluate("!!document.querySelector('#profile .save-backup')"):
            await pg.click('#profile .prof-data'); await pg.wait_for_selector('#profile .save-backup', state='visible')
        await pg.click('#profile .save-backup')
        await pg.wait_for_selector('#profile .send-backup', state='visible')
        async with pg.expect_download() as dl:
            await pg.click('#profile .send-backup')
        new_path = os.path.join(tmp, 'world-new.json')
        await (await dl.value).save_as(new_path)
        await click_sheet(pg, 'button.confirm-saved')
        js = json.load(open(new_path, encoding='utf8'))
        chk('новая копия: поля birth нет, место рождения есть', 'birth' not in js['data'] and (js['data'].get('born') or {}).get('city') == 'Порту', {k: js['data'].get(k) for k in ('born', 'birth')})
        ls = await pg.evaluate("JSON.parse(localStorage.getItem('moy-globus-data-v1') || '{}')")
        chk('данные на телефоне после сохранения — без birth', 'birth' not in ls, ls.get('birth'))
        chk('ошибок страницы и консоли нет', not errs, errs[:3])
        await b.close()
    print('ok no_birth' if all(RES) else 'FAIL no_birth')
    return all(RES)

if __name__ == '__main__':
    sys.exit(0 if asyncio.run(main()) else 1)
