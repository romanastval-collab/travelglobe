# W-192 (Роман 20.12: «Сначала должны идти плитки а потом цвета в акценте блоке неправильно переделай и важно везде должно быть
# одинаковое отступление снизу сверху справа и слева»). Шторка «Профиль → Оформление», синтетика tests/fixtures/routes_four.json.
# На 390×844, 393×852, 375×667, 440×956 и 320×568 по отрисовке (getBoundingClientRect видимых частей, а не CSS):
#  1) VERSION страницы = js/app.js;
#  2) блок «Акцент»: плитки «Мягкий / Обычный / Высокий» стоят выше цветов (как «Маршруты» и «Пины»: плитки → цвета);
#  3) в КАЖДОЙ карточке «Оформления» отступ от края карточки до видимого содержимого одинаков со всех сторон (±1 px):
#     сверху — до строки заголовка, снизу — до последнего ряда (плитки, кружки цветов без кольца выбора, тумблер, подпись),
#     слева и справа — до крайних плиток / кружков / текста / тумблера; и одно значение во всех карточках (±1 px);
#  4) промежутки между карточками одинаковы (±1 px);
#  5) ошибок страницы нет;
#  6) W-194 (Роман 20.12: «не должно ничего выступать за рамки плиток внутри блока»): по ПИКСЕЛЯМ снимка каждой карточки (а не по CSS)
#     крайние непохожие на фон карточки пиксели слева, справа и снизу — не ближе к краю карточки, чем отступ плиток (12 px, −1 на
#     сглаживание); в двух проходах — выбран ПЕРВЫЙ кружок в каждом ряду цветов и выбран ПОСЛЕДНИЙ (кольцо выбора у края);
#     в рядах кружков крайние пиксели (кружок и кольцо выбора) ровно на линии плиток (±1 px).
# Снимки (если задана SHOTS=<папка>): look-<ширина>x<высота>.png.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_look_sheet.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('SHOTS')
SIZES = [(390, 844), (393, 852), (375, 667), (440, 956), (320, 568)]
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/routes_four.json'), encoding='utf8'))['data']
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:700]}]'), flush=True)

INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear();
  localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })();""" % json.dumps(json.dumps(DATA, ensure_ascii=False))

async def until(pg, expr, timeout=30000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

# видимые части карточки: строка заголовка и подписи, тумблер, плитки (глобусы, формы, стили дуг, сегменты), кружки цветов
# (сам кружок; кольцо выбора — украшение выбранного, от выбора отступ меняться не должен)
MEASURE = """(() => {
  const PARTS = '.lk-hd .t, .lk-hd .s, .ios-switch, .map-card, .shp, .rst, .lk-seg button, .sw-dot';
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  return [...document.querySelectorAll('.modal.look .lk-body > .lk-blk')].map(b => {
    const c = b.getBoundingClientRect(), P = [...b.querySelectorAll(PARTS)].filter(vis).map(e => e.getBoundingClientRect());
    const t = b.querySelector('.lk-hd .t');
    const top = Math.min(...P.map(r => r.top)), bot = Math.max(...P.map(r => r.bottom)), l = Math.min(...P.map(r => r.left)), rr = Math.max(...P.map(r => r.right));
    return { name: t ? t.textContent : b.className, top: +(top - c.top).toFixed(1), bottom: +(c.bottom - bot).toFixed(1),
      left: +(l - c.left).toFixed(1), right: +(c.right - rr).toFixed(1), y0: c.top, y1: c.bottom };
  });
})()"""
ORDER = """(() => { const b = document.querySelector('.modal.look .lk-acc'); if (!b) return null;
  const seg = b.querySelector('.lk-seg button'), dot = b.querySelector('.sw-dot');
  return { seg: seg && seg.getBoundingClientRect().top, segB: seg && seg.getBoundingClientRect().bottom, dot: dot && dot.getBoundingClientRect().top,
    segs: [...b.querySelectorAll('.lk-seg button')].map(e => e.textContent) }; })()"""

# W-194: карточки и ряды кружков (y-диапазоны рядов — относительно карточки)
CARDS = """(() => [...document.querySelectorAll('.modal.look .lk-body > .lk-blk')].map((b, i) => {
  const t = b.querySelector('.lk-hd .t'), c = b.getBoundingClientRect();
  const tops = [...b.querySelectorAll('.sw-dot')].map(d => Math.round(d.getBoundingClientRect().top - c.top)), n = {};
  for (const y of tops) n[y] = (n[y] || 0) + 1;
  const most = Math.max(0, ...Object.values(n));
  // [верх ряда, полный ли ряд]: у неполного ряда справа пусто — проверяется только левый край
  const rows = Object.keys(n).map(y => [+y, n[y] === most]);
  const d = b.querySelector('.sw-dot');
  return { i, name: t ? t.textContent : b.className, rows, d: d ? d.getBoundingClientRect().height : 0 };
}))()"""
# выбрать первый или последний кружок в каждом ряду цветов (клик — как палец)
PICK = """(which) => { for (const L of document.querySelectorAll('.modal.look .lk-blk .sw-line')) {
  const s = L.querySelectorAll('.sw'); (which === 'first' ? s[0] : s[s.length - 1]).click(); } }"""

async def shot(pg, el):
    # снимок карточки целиком: на 320×568 шторка «Оформления» ниже карточки «Пины» (282 < 290 px) — две части, прокрутка к верху
    # карточки и к низу, склеены по месту в карточке
    parts = []
    for blk in ('start', 'end'):
        await el.evaluate(f"e => e.scrollIntoView({{ block: '{blk}' }})"); await asyncio.sleep(0.25)
        bb = await el.bounding_box()
        s = await pg.evaluate("(() => { const r = document.querySelector('.modal.look .lk-body').getBoundingClientRect(); return [r.top, r.bottom]; })()")
        y0, y1 = max(bb['y'], s[0]), min(bb['y'] + bb['height'], s[1])
        png = await pg.screenshot(clip={'x': bb['x'], 'y': y0, 'width': bb['width'], 'height': y1 - y0})
        parts.append((Image.open(io.BytesIO(png)).convert('RGB'), round(y0 - bb['y'])))
        H = round(bb['height']); W = parts[-1][0].size[0]
    im = Image.new('RGB', (W, H))
    for p, off in parts: im.paste(p, (0, off))
    return im

def ink(im, rows, d):
    # крайние пиксели, отличные от фона карточки (фон — середина верхней кромки, 3 px вниз); края карточки (2 px кант) не в счёт
    W, H = im.size; px = im.load(); bg = px[W // 2, 3]
    far = lambda p: sum(abs(a - b) for a, b in zip(p, bg)) > 30
    xs = [x for y in range(16, H - 16) for x in range(2, W - 2) if far(px[x, y])]
    ys = [y for x in range(16, W - 16) for y in range(2, H - 2) if far(px[x, y])]
    out = {'l': min(xs), 'r': W - 1 - max(xs), 'b': H - 1 - max(ys)} if xs else None
    rl = []
    for y0, full in rows:   # ряд кружков: только его полоса (от верха кружка до низа)
        rx = [x for y in range(max(0, y0), min(H, y0 + int(d))) for x in range(2, W - 2) if far(px[x, y])]
        if rx: rl.append((min(rx), W - 1 - max(rx) if full else None))
    return out, rl

async def edges(pg, w, h, which):
    await pg.evaluate(PICK, which); await asyncio.sleep(0.6)
    bad, lines = [], []
    for c in await pg.evaluate(CARDS):
        el = pg.locator('.modal.look .lk-body > .lk-blk').nth(c['i'])
        o, rl = ink(await shot(pg, el), c['rows'], c['d'])
        lines.append(f"{c['name']} {o['l']}/{o['r']}/{o['b']}" + (' ряды ' + ','.join(f'{a}/{"–" if b is None else b}' for a, b in rl) if rl else ''))
        if min(o['l'], o['r'], o['b']) < 11: bad.append((c['name'], o))
        for a, b in rl:
            if not (11 <= a <= 13 and (b is None or 11 <= b <= 13)): bad.append((c['name'], 'ряд кружков', a, b))
    print(f'  {w}×{h} [{which}]: ' + '; '.join(lines), flush=True)
    return bad

async def run(p):
    b = await launch(p, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        for i, (w, h) in enumerate(SIZES):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=True, is_mobile=True)
            await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
            await ctx.add_init_script(INIT)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
            await pg.goto(BASE + '?intro=S')
            await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')")
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
            if i == 0:
                v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
                chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
            await pg.evaluate("_dbg.openLook('style', { instant: true })")
            await until(pg, "!!document.querySelector('.modal.look .lk-acc .sw-dot') && document.fonts.status === 'loaded'", timeout=10000)
            await asyncio.sleep(0.8)
            o = await pg.evaluate(ORDER)
            chk(f'{w}×{h}: «Акцент» — сначала плитки «Мягкий / Обычный / Высокий», потом цвета',
                o and o['segs'] == ['Мягкий', 'Обычный', 'Высокий'] and o['segB'] <= o['dot'], o)
            m = await pg.evaluate(MEASURE)
            print(f'  {w}×{h}: ' + '; '.join(f"{x['name']} {x['top']}/{x['right']}/{x['bottom']}/{x['left']}" for x in m), flush=True)
            bad = [x for x in m if max(x['top'], x['bottom'], x['left'], x['right']) - min(x['top'], x['bottom'], x['left'], x['right']) > 1]
            chk(f'{w}×{h}: в каждой карточке отступы сверху / справа / снизу / слева равны (±1 px)', len(m) >= 5 and not bad, bad)
            allv = [v for x in m for v in (x['top'], x['bottom'], x['left'], x['right'])]
            chk(f'{w}×{h}: во всех карточках один отступ (±1 px, не меньше 8)', allv and max(allv) - min(allv) <= 1 and min(allv) >= 8, sorted(set(allv)))
            gaps = [round(m[j + 1]['y0'] - m[j]['y1'], 1) for j in range(len(m) - 1)]
            chk(f'{w}×{h}: промежутки между карточками равны (±1 px)', gaps and max(gaps) - min(gaps) <= 1, gaps)
            if OUT:
                await pg.screenshot(path=os.path.join(OUT, f'look-{w}x{h}.png'))
            for which in ('first', 'last'):
                bad = await edges(pg, w, h, which)
                chk(f'{w}×{h}: выбран {"первый" if which == "first" else "последний"} кружок — по пикселям ничего (кружок, кольцо выбора, '
                    'рамка плитки) не выходит за линию плиток 12 px, ряды кружков ровно на ней', not bad, bad)
            chk(f'{w}×{h}: ошибок страницы нет', not errs, errs)
            await ctx.close()
    finally:
        await b.close()

async def main():
    async with async_playwright() as p: await run(p)
    print(f"\n{sum(RES)}/{len(RES)} проверок пройдено", flush=True)
    sys.exit(0 if all(RES) else 1)

asyncio.run(main())
