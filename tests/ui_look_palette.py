# W-195 (Роман 20.12: «давай определим сколько идеально должно находится цветовых кругов в строчке (у нас 2 строчки) может быть 8?»;
# «если 8 - то 2 строчки это 16 цветовых кругов и хочется чтобы ты для каждого блока для пинов, акцента и марушрутов сделал 16 цветов
# и дорисовал цветовые круги - но только плиз не нарушай палитру - то есть не ставь в перемешку все цвета - а чтобы у тебя была
# красиво выстроена палитра»). Шторка «Профиль → Оформление», синтетика tests/fixtures/routes_four.json.
# На 390×844, 393×852, 375×667, 440×956 и 320×568 по отрисовке:
#  1) VERSION страницы = js/app.js;
#  2) в «Акценте», «Маршрутах» и «Пинах» — ровно 16 кружков, 2 ряда по 8 (по верху кружков), кружок ≥ 28 px (на 320 — ≥ 24),
#     промежуток между соседними кружками ≥ 8 px;
#  3) порядок и цвет кружков — как в таблице DESIGN.md «W-195» (цвет — по отрисовке, фон кружка); у «Пинов» на месте «Инея» —
#     «светлые» (как раньше, первым);
#  4) выбор, сохранённый старой версией (12 цветов, ключи v364), не теряется: после загрузки и после перезагрузки выбраны те же
#     цвета в «Акценте», «Маршрутах» и «Пинах», и подпись блока называет их.
#  5) ошибок страницы нет.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_look_palette.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
SIZES = [(390, 844), (393, 852), (375, 667), (440, 956), (320, 568)]
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
# таблица W-195 (DESIGN.md): ключ, имя, цвет кружка
ORDER = [
    ('snow', 'Иней', '#DDE6F2'), ('frost', 'Лёд', '#A7DAFF'), ('azure', 'Лазурь', '#33C6F0'), ('sapphire', 'Сапфир', '#518FFF'),
    ('iris', 'Ирис', '#7983FF'), ('violet', 'Фиолет', '#9B6BFF'), ('orchid', 'Орхидея', '#CE83FA'), ('fuchsia', 'Фуксия', '#F471EC'),
    ('rose', 'Роза', '#FA70AC'), ('coral', 'Коралл', '#FF7565'), ('amber', 'Янтарь', '#FFB54C'), ('lemon', 'Лимон', '#FFDF3D'),
    ('lime', 'Лайм', '#A8E05A'), ('leaf', 'Листва', '#6FD256'), ('jade', 'Нефрит', '#3DCA82'), ('mint', 'Мята', '#37DDB1'),
]
PIN_LIGHT = (0xF4, 0xF6, 0xFA)   # «светлые» пины (theme.js PIN_LIGHT)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:700]}]'), flush=True)

def init(look=None):
    s = "(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear();\n"
    s += "  localStorage.setItem('moy-globus-data-v1', %s);\n" % json.dumps(json.dumps(DATA, ensure_ascii=False))
    if look: s += "  localStorage.setItem('world-look', %s);\n" % json.dumps(json.dumps(look))
    s += "  }\n  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })();"
    return s

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# кружки блока: ключ, цвет фона кружка, прямоугольник
DOTS = """(cls) => [...document.querySelectorAll('.modal.look .' + cls + ' .sw-line .sw')].map(s => {
  const d = s.querySelector('.sw-dot'), r = d.getBoundingClientRect();
  return { k: s.dataset.k.split(':').pop(), on: s.classList.contains('on'), bg: getComputedStyle(d).backgroundColor,
    x: r.left, y: Math.round(r.top), w: r.width, h: r.height };
})"""
HEAD = """(cls) => (document.querySelector('.modal.look .' + cls + ' .lk-hd .s') || {}).textContent || ''"""
BLOCKS = [('lk-acc', 'Акцент'), ('lk-rcol', 'Маршруты'), ('lk-pins', 'Пины')]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def parse(c):
    m = re.match(r'rgba?\((\d+),\s*(\d+),\s*(\d+)', c); return tuple(int(x) for x in m.groups()) if m else None

async def page(b, w, h, look=None):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(init(look))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    return ctx, pg, errs

async def open_look(pg, reload=False):
    if reload: await pg.reload()
    else: await pg.goto(BASE + '?intro=S')
    await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("_dbg.openLook('style', { instant: true })")
    await until(pg, "!!document.querySelector('.modal.look .lk-pins .sw-dot') && document.fonts.status === 'loaded'", timeout=10000)
    await asyncio.sleep(0.6)

async def run(p):
    b = await launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        for i, (w, h) in enumerate(SIZES):
            ctx, pg, errs = await page(b, w, h)
            await open_look(pg)
            if i == 0:
                v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
                chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
            for cls, name in BLOCKS:
                D = await pg.evaluate(DOTS, cls)
                rows = {}
                for d in D: rows.setdefault(d['y'], []).append(d)
                R = [sorted(rows[y], key=lambda d: d['x']) for y in sorted(rows)]
                gaps = [round(r[j + 1]['x'] - r[j]['x'] - r[j]['w'], 1) for r in R for j in range(len(r) - 1)]
                dmin = 24 if w < 360 else 28
                chk(f'{w}×{h} «{name}»: 16 кружков, 2 ряда по 8, кружок ≥ {dmin} px, промежуток ≥ 8 px',
                    len(D) == 16 and [len(r) for r in R] == [8, 8] and min(d['w'] for d in D) >= dmin - 0.01 and gaps and min(gaps) >= 8,
                    {'ряды': [len(r) for r in R], 'кружок': min((d['w'] for d in D), default=0), 'промежуток': min(gaps, default=0)})
                want = [('light' if cls == 'lk-pins' and k == 'snow' else k) for k, _, _ in ORDER]
                got = [d['k'] for r in R for d in r]
                cols = [parse(d['bg']) for r in R for d in r]
                wantc = [(PIN_LIGHT if cls == 'lk-pins' and k == 'snow' else rgb(c)) for k, _, c in ORDER]
                badc = [(want[j], cols[j], wantc[j]) for j in range(min(len(cols), 16)) if cols[j] != wantc[j]]
                chk(f'{w}×{h} «{name}»: порядок и цвет кружков — как в таблице W-195', got == want and not badc, {'порядок': got, 'цвет': badc})
            chk(f'{w}×{h}: ошибок страницы нет', not errs, errs)
            await ctx.close()
        # 4) сохранённый старой версией выбор (ключи v364) — на месте после загрузки и после перезагрузки
        NAMES = {k: n for k, n, _ in ORDER}
        for old in ({'accent': 'orchid', 'home': 'violet', 'route': 'frost', 'pin': 'coral', 'shape': 'drop', 'pinSize': 'm', 'contrast': 'n'},
                    {'accent': 'iris', 'home': 'iris', 'route': 'lime', 'pin': 'light', 'shape': 'flag', 'pinSize': 'm', 'contrast': 'h', 'routeStyle': 'dash'}):
            ctx, pg, errs = await page(b, 390, 844, old)
            for rel in (False, True):
                await open_look(pg, reload=rel)
                on = {cls: [d['k'] for d in await pg.evaluate(DOTS, cls) if d['on']] for cls, _ in BLOCKS}
                heads = {cls: await pg.evaluate(HEAD, cls) for cls, _ in BLOCKS}
                want = {'lk-acc': [old['accent']], 'lk-rcol': [old['route']], 'lk-pins': [old['pin']]}
                names = {'lk-acc': NAMES[old['accent']], 'lk-rcol': NAMES[old['route']], 'lk-pins': 'светлые' if old['pin'] == 'light' else NAMES[old['pin']]}
                okn = all(names[c] in heads[c] for c in names)
                chk(f'сохранённый выбор {old["accent"]} / {old["route"]} / {old["pin"]} {"после перезагрузки" if rel else "после загрузки"} — выбран тот же, подписи называют его',
                    on == want and okn, {'выбрано': on, 'подписи': heads})
                stored = await pg.evaluate("JSON.parse(localStorage.getItem('world-look') || 'null')")
                chk(f'  ключ world-look не переписан на другой цвет', stored and all(stored.get(k) == old[k] for k in ('accent', 'route', 'pin')), stored)
            chk('  ошибок страницы нет', not errs, errs)
            await ctx.close()
    finally:
        await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f"\n{sum(RES)}/{len(RES)} проверок пройдено", flush=True)
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
