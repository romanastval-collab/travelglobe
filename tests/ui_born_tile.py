# v324 (Роман 19.12: «родился здесь должно быть в акценте и выше над жил по хронологии и также в плитке как жил и тихом акценте»).
# В карточке страны рождения «Родился здесь · [город]» — тот же бейдж, что «Жил в …» (.home-badge, тихий акцент), и стоит выше него.
# Данные — синтетические tests/fixtures/no_birth.json (место рождения — Порту, дом — Оттава). Два случая:
#  A) в копии данных добавлен прошлый дом в той же стране (Коимбра, 2011–2014): в карточке Португалии есть и «Родился здесь», и «Жил»;
#  B) данные как есть: в Португалии только рождение.
# Проверяется по отрисовке на 390×844 и 375×667:
#  1) бейдж «Родился здесь» есть, текст «Родился здесь» и «Порту», года нет;
#  2) (A) он выше «Жил в Коимбре» (низ рождения ≤ верх «Жил»), своей строкой;
#  3) тот же класс .home-badge, та же высота, тот же цвет текста и фон (computed), тот же радиус и размер шрифта, что у «Жил»;
#     (B) без «Жил» — сравнение с эталоном .home-badge в карточке Канады (дом Оттава) и место — сразу под строкой фактов;
#  4) нажатие — открывается меню места рождения («Родился: Порту» — «Изменить город»);
#  5) ошибок страницы и консоли нет.
# Снимки (если задана SHOTS=<папка>) — карточка страны в обоих случаях на обоих размерах.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_born_tile.py  — или весь набор: sh tests/run.sh
import asyncio, copy, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
FX = os.path.join(ROOT, 'tests/fixtures/no_birth.json')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
NB = lambda s: re.sub(r'\s+', ' ', (s or '').replace('\u00a0', ' ')).strip()

INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""

async def until(pg, expr, timeout=15000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# видимый элемент (карточка может быть и в шторке, и на странице — берём тот, что на экране)
VIS = "(sel => [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }))"
STYLE = """(el => { if (!el) return null; const s = getComputedStyle(el), r = el.getBoundingClientRect();
  return { cls: el.className, top: r.top, bottom: r.bottom, left: r.left, h: r.height, color: s.color, bg: s.backgroundColor, radius: s.borderRadius,
           fs: s.fontSize, fw: s.fontWeight, pad: s.padding, text: el.innerText }; })"""
def info(sel): return f"({STYLE})(({VIS})('{sel}'))"
# строка рождения ищется по тексту, а не по новому классу — чтобы на старой версии сценарий честно падал на проверках, а не обрывался
BORN = f"[...document.querySelectorAll('.pc-head button')].find(e => /^Родил/.test(e.innerText.trim()) && e.getBoundingClientRect().height > 0)"
LIVED = f"[...document.querySelectorAll('.pc-head .home-badge')].find(e => /^Жил/.test(e.innerText.trim()) && e.getBoundingClientRect().height > 0)"

async def open_country(pg, iso2):
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate(f"_dbg.select(_dbg.store.all.find(c => c.iso2 === '{iso2}').id)")
    await until(pg, f"(() => {{ const h = ({VIS})('.pc-head h1'); return h && h.textContent === _dbg.store.all.find(c => c.iso2 === '{iso2}').name; }})()", timeout=10000)
    # дождаться конца въезда шторки: заголовок стоит на месте 10 кадров подряд
    for _ in range(100):
        if await pg.evaluate(f"new Promise(r => {{ const y = () => ({VIS})('.pc-head h1').getBoundingClientRect().top, a = y(); let n = 0; const f = () => (++n < 10 ? requestAnimationFrame(f) : r(Math.abs(y() - a) < 0.5)); requestAnimationFrame(f); }})"): break

def same_look(b, l):
    return {k: (b[k], l[k]) for k in ('h', 'color', 'bg', 'radius', 'fs', 'fw', 'pad') if (round(b[k], 1) if isinstance(b[k], float) else b[k]) != (round(l[k], 1) if isinstance(l[k], float) else l[k])}

async def run_case(b, data, case, W, H):
    tag = f'{case} {W}×{H}'
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT % json.dumps(json.dumps(data, ensure_ascii=False)))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
    v = await pg.evaluate("(document.querySelector('#profile .set-foot .v') || {}).textContent || ''")
    if not v:
        await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
        await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
        await until(pg, "!!document.querySelector('#profile .set-foot .v')")
        v = await pg.evaluate("document.querySelector('#profile .set-foot .v').textContent")
    chk(f'{tag}: версия на экране — {VERSION}', NB(v) == f'Travel Lights, версия {VERSION}', v)

    # эталон «Жил» в карточке Канады (дом Оттава, живу сейчас)
    await open_country(pg, 'CA')
    ref = await pg.evaluate(info('.pc-head .home-badge'))
    await open_country(pg, 'PT')
    await until(pg, f"!!({BORN})", timeout=8000)
    born = await pg.evaluate(f"({STYLE})({BORN})")
    lived = await pg.evaluate(f"({STYLE})({LIVED})")
    facts = await pg.evaluate(info('.pc-head .pc-facts'))
    if OUT:
        os.makedirs(OUT, exist_ok=True); await pg.screenshot(path=os.path.join(OUT, f'born_{case}_{W}x{H}.png'))

    chk(f'{tag}: бейдж рождения — «Родился здесь» и «Порту», без года', born and NB(born['text']) == 'Родился здесь Порту' and '1921' not in born['text'], born and born['text'])
    chk(f'{tag}: бейдж рождения — тот же компонент .home-badge', born and 'home-badge' in born['cls'].split(), born and born['cls'])
    chk(f'{tag}: бейдж рождения виден целиком на экране по ширине', born and born['left'] >= 0 and born['h'] >= 32, born)
    if case == 'A':
        chk(f'{tag}: в карточке есть «Жил в Коимбре»', lived and NB(lived['text']).startswith('Жил в Коимбре'), lived and lived['text'])
        chk(f'{tag}: «Родился здесь» выше «Жил» — своей строкой (низ рождения ≤ верх «Жил»)',
            born and lived and born['bottom'] <= lived['top'] + 0.5, (born, lived))
        d = same_look(born, lived) if born and lived else 'нет'
        chk(f'{tag}: тот же вид, что у «Жил» в этой карточке: высота, цвет, фон, радиус, шрифт, отступы', d == {}, d)
    else:
        chk(f'{tag}: «Жил» в Португалии нет', lived is None, lived)
        chk(f'{tag}: бейдж — сразу под строкой фактов (на месте «Жил»)', born and facts and 0 <= born['top'] - facts['bottom'] <= 20, (facts, born))
    d = same_look(born, ref) if born and ref else 'нет'
    chk(f'{tag}: тот же вид, что у «Жил» в карточке Канады: высота, цвет, фон, радиус, шрифт, отступы', d == {}, (d, ref))

    # нажатие — меню места рождения
    await pg.evaluate(f"({BORN}).click()")
    try:
        await until(pg, "(() => { const m = document.querySelector('#modals .modal.show'); return m && /Родился: Порту/.test(m.innerText.replace(/\\u00A0/g, ' ')) && /Изменить город/.test(m.innerText); })()", timeout=6000)
        ok = True
    except TimeoutError: ok = False
    chk(f'{tag}: нажатие открывает меню места рождения («Родился: Порту» — «Изменить город»)', ok,
        await pg.evaluate("(document.querySelector('#modals')?.innerText || '').slice(0, 200)"))
    chk(f'{tag}: нет ошибок страницы и консоли', not errs, errs)
    await ctx.close()

async def main():
    base = json.load(open(FX, encoding='utf8'))['data']
    a = copy.deepcopy(base)
    a['homes'].insert(0, {'id': 't0', 'city': 'Коимбра', 'iso2': 'PT', 'lat': 40.21, 'lon': -8.43, 'from': 2011, 'to': 2014})
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        for W, H in ((390, 844), (375, 667)):
            await run_case(b, a, 'A', W, H)
            await run_case(b, base, 'B', W, H)
        await b.close()
    print(f'\n{sum(RES)}/{len(RES)} проверок прошли')
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
