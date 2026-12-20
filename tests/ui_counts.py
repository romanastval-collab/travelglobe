# v232: одно число на всех экранах (решение Романа 14.12.2026: «Одно определение — одна функция»; В1 А, В2 Б).
# На 393×852 открывает «Путь», «Рекорды», Настройки и «Итоги года» и сверяет число стран, поездок, «N лет в пути из M · с ГГГГ»
# и «путешествую с ГГГГ» с независимым расчётом tests/ref_trips.py. Данные — синтетические tests/fixtures/trips_*.json.
# Ещё: полоса доли мира в шапке «Рекордов» видна (ширина > 0 по getBoundingClientRect), заголовки карточек на одном поле с содержимым
# и 20 px; v323: «из 250 — это N% мира» (знаменатель — весь каталог, ref_trips.CATALOG; в v320–v322 было из 197); суммарных «км» нет; транзит в «Пути» без «поездки»; на открытке «Итогов» (canvas) — «N стран» и «M поездок».
# Дата в браузере — 14.12.2026 (окно «Итоги года» открыто с 1 декабря по 31 января); ждёт готовности экрана, без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_counts.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True   # без tests/__pycache__ (check.sh пускает в tests/ только файлы)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ref_trips as ref
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')   # папка для снимков (необязательно)
W, H = 393, 852
NOW = (2026, 12, 14)
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
pl = ref.plural
NB = lambda s: (s or '').replace(' ', ' ').strip()
INIT = """(() => {
  const D = %s, start = Date.now(), Real = Date, off = new Real(D[0], D[1] - 1, D[2], 12).getTime() - start;
  class FakeDate extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
  window.Date = FakeDate;
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  window.__ft = []; const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (window.__ftOn) window.__ft.push(String(s)); return ft.call(this, s, ...a); };
})();"""

async def until(pg, expr, timeout=10000, step=100):
    # ждать, пока условие на странице станет истинным (CSP приложения запрещает eval — wait_for_function не годится)
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:120])
async def tab(pg, i):
    await pg.evaluate(f"document.querySelectorAll('#tiles .tile')[{i}].click()")
async def shot(pg, name):
    if OUT: await pg.screenshot(path=os.path.join(OUT, name))

async def run(p, fx):
    E = ref.expect(os.path.join(ROOT, 'tests/fixtures', fx), NOW[0], NOW[0]); R = E['road']; P = fx.replace('.json', '') + ': '
    data = json.load(open(os.path.join(ROOT, 'tests/fixtures', fx), encoding='utf8'))['data']
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader'])
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT % (json.dumps(NOW), json.dumps(json.dumps(data, ensure_ascii=False))))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    # готовность: приложение сообщило «запустилось» (v232, сторож заставки; в старых версиях — window._dbg) и меню на месте
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    await until(pg,"!document.body.classList.contains('intro')", timeout=20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")

    # ——— Настройки: версия и «путешествую с»
    await tab(pg, 3)
    await pg.wait_for_selector('#profile .set-head', state='visible')
    st = await pg.evaluate("({v: document.querySelector('#profile .set-foot .v')?.textContent, sub: document.querySelector('#profile .set-head .sub')?.textContent || null})")
    chk(P + f'версия на экране — {VERSION} (js/app.js)', NB(st['v']) == f'Travel Lights, версия {VERSION}', st)
    want = f'путешествую с {R["y0"]}' if R else None
    chk(P + (f'Настройки: «{want}»' if want else 'Настройки: без поездок — «путешествую с» нет'),(NB(st['sub']) == want) if want else 'путешествую' not in NB(st['sub']), st['sub'])
    await shot(pg, f'{fx[:-5]}-settings.png')

    # ——— «Рекорды»
    await pg.click('#profile .prof-records')
    await pg.wait_for_selector('#profile .dv-hd-big, #profile .prof-note', state='visible')
    g = await pg.evaluate("""(() => { const q = (s, r = document) => r.querySelector(s), T = e => e ? e.textContent.replace(/\\u00A0/g, ' ') : null, top = q('#profile .dv-top');
      if (!top) return null;
      const bar = q('.dv-hd-bar', top), fill = q('.dv-hd-bar i', top), br = bar.getBoundingClientRect(), fr = fill.getBoundingClientRect();
      const cards = [...document.querySelectorAll('#profile .dv-card')].map(c => { const cr = c.getBoundingClientRect(), t = q('.dv-t', c), hd = q('.dv-hd', c), nx = hd.nextElementSibling;
        const tr = t.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingLeft);
        return { t: t.textContent, dx: Math.round(tr.left - cr.left - pad), nx: nx ? Math.round(nx.getBoundingClientRect().left - cr.left - pad) : null, fs: getComputedStyle(t).fontSize, fw: getComputedStyle(t).fontWeight, gap: nx ? Math.round(nx.getBoundingClientRect().top - hd.getBoundingClientRect().bottom) : null }; });
      return { n: T(q('.dv-hd-big .n', top)), u: T(q('.dv-hd-big .u', top)), sub: T(q('.dv-hd-sub', top)), c: [...top.querySelectorAll('.dv-hd-c')].map(c => [T(q('.n', c)), T(q('.u', c))]),
        line: T(q('.dv-sum-line', top)), barW: br.width, fillW: fr.width, fillH: fr.height, cards, km: /км/.test(top.textContent) }; })()""")
    if g is None:
        chk(P + '«Рекорды»: шапка есть', E['countries'] == 0, 'нет .dv-top')
    else:
        # анимация числа и полосы — дождаться конца (число дошло до своего значения), без фиксированной паузы
        await until(pg,f"(document.querySelector('#profile .dv-top .dv-hd-big .n')||{{}}).textContent === '{E['countries']}'", timeout=5000)
        await until(pg,"(() => { const i = document.querySelector('#profile .dv-top .dv-hd-bar i'); return i && i.getAnimations().every(a => a.playState === 'finished'); })()", timeout=5000)
        g2 = await pg.evaluate("(() => { const b = document.querySelector('#profile .dv-top .dv-hd-bar'), i = b.querySelector('i'); return { barW: b.getBoundingClientRect().width, fillW: i.getBoundingClientRect().width, fillH: i.getBoundingClientRect().height }; })()")
        n = E['countries']
        # v319 (Роман: «Проценты везде одинаково: «29%»»): «N% мира» слитно
        # v323 (Роман: «Гренландия считаем страной»): знаменатель — весь каталог (ref_trips.CATALOG, 250; с v347 — 251), одна формулировка без «W из …»
        # v347: число — длина data/catalog.json (ref_trips.CATALOG), не вписано в сценарий
        sub = f'из {E["cat"]} — это {E["pct"]}% мира'
        chk(P + f'«Рекорды»: «{n} {pl(n, "страна", "страны", "стран")}», «{sub}»', E['cat'] == ref.CATALOG and E['world'] == n and NB(g['u']) == pl(n, 'страна', 'страны', 'стран') and NB(g['sub']) == sub, g)
        exp_w = g2['barW'] * max(1.5, min(100, E['pct'])) / 100
        chk(P + f'«Рекорды»: полоса доли мира видна: {g2["fillW"]:.1f}×{g2["fillH"]:.0f} px из {g2["barW"]:.0f} (≈ доля мира)', g2['barW'] > 100 and g2['fillW'] > 0 and g2['fillH'] >= 6 and abs(g2['fillW'] - exp_w) < max(3, g2['barW'] * 0.012), (g2, exp_w))
        chk(P + f'«Рекорды»: города {E["cities"]} · поездки {E["trips"]}', g['c'][0][0] == str(E['cities']) and g['c'][1] == [str(E['trips']), pl(E['trips'], 'поездка', 'поездки', 'поездок')], g['c'])
        chk(P + (f'«Рекорды»: «{ref.road_text(R)}»' if R else '«Рекорды»: без поездок — строки «лет в пути» нет'), NB(g['line']) == ref.road_text(R) if R else g['line'] is None, g['line'])
        chk(P + '«Рекорды»: заголовки карточек на поле содержимого (dx 0), 20 px / 700, отступ до содержимого ≥ 8', g['cards'] and all(c['dx'] == 0 and (c['nx'] is None or c['nx'] == 0) and c['fs'] == '20px' and c['fw'] == '700' and (c['gap'] is None or c['gap'] >= 8) for c in g['cards']), g['cards'])
        chk(P + '«Рекорды»: в шапке нет «км»', not g['km'])
    await pg.evaluate("document.querySelector('#profile').scrollTop = 0")
    await shot(pg, f'{fx[:-5]}-records.png')

    # ——— «Итоги года» (строка в Настройках с 1 декабря по 31 января)
    await pg.evaluate("document.querySelector('#profile .sub-head button')?.click()")
    await pg.wait_for_selector('#profile .set-head', state='visible')
    has_year = await pg.evaluate("!!document.querySelector('#profile .prof-year')")
    chk(P + 'Настройки: строка «Итоги года» в декабре', has_year)
    if has_year:
        await pg.evaluate("window.__ft = []; window.__ftOn = true")
        await pg.click('#profile .prof-year')
        Y = E['year']
        if Y['countries']:
            await until(pg,"!!document.querySelector('.yr-b .share-prev canvas')", timeout=20000)
            drawn = await pg.evaluate("window.__ft.join('')"); drawn = NB(drawn).replace(' ', ' ')
            n, t, k = Y['countries'], Y['trips'], Y['cities']
            want_n = f'{n} {pl(n, "страна", "страны", "стран")}'
            want_f = f'{t} {pl(t, "поездка", "поездки", "поездок")}' + (f' · {k} {pl(k, "город", "города", "городов")}' if k else '')
            chk(P + f'«Итоги {Y["y"]}» (открытка): «{want_n}» и рядом «{want_f}»', f'{Y["y"]}{want_n}{want_f}' in drawn, drawn[:300])
            chk(P + '«Итоги года»: на открытке нет «км»', 'км' not in drawn, drawn[:300])
            line = await pg.evaluate("document.querySelector('.yr-b .yr-bline')?.textContent || ''")
            chk(P + '«Итоги года»: под открыткой нет «км»', 'км' not in line, line)
        else:
            await pg.wait_for_selector('.yr-b .yr-empty, .yr-b .share-prev canvas', timeout=20000)
            e = await pg.evaluate("({ empty: !!document.querySelector('.yr-b .yr-empty'), cv: !!document.querySelector('.yr-b .share-prev canvas'), h: (document.querySelector('.yr-b .yr-empty h2') || {}).textContent || '' })")
            chk(P + f'«Итоги {Y["y"]}»: пустой год — экран «без новых стран», открытки нет', e['empty'] and not e['cv'] and NB(e['h']) == f'{Y["y"]} без новых стран', e)
        await pg.evaluate("window.__ftOn = false")
        await shot(pg, f'{fx[:-5]}-year.png')
        await pg.keyboard.press('Escape')
        await until(pg,"!document.querySelector('.yr-b')", timeout=5000)

    # ——— «Путь»: шапка, подпись плеера, «Поездки», транзит
    await tab(pg, 1)
    await pg.wait_for_selector('#sheet-body .path', state='visible')
    if R:
        await until(pg,"/в пути/.test(document.querySelector('#stats')?.textContent || '')", timeout=10000)
    p = await pg.evaluate("""(() => { const s = document.querySelector('#stats'), T = e => e ? e.textContent.replace(/\\u00A0/g, ' ') : null;
      return { n: T(s.querySelector('.big .n')), u: T(s.querySelector('.big .u')), facts: [...s.querySelectorAll('.facts > span')].map(T), all: T(s),
        sub: T(document.querySelector('#sheet-body .path .p5-sub, #sheet-body .path [class*=sub]')), head: T(document.querySelector('#sheet-body .pv-h span')), body: T(document.querySelector('#sheet-body')) }; })()""")
    if R:
        k = R['k']
        chk(P + f'«Путь»: шапка «{k} {pl(k, "год", "года", "лет")} в пути», «из {R["span"]}», «с {R["y0"]}»', p['n'] == str(k) and NB(p['u']) == f'{pl(k, "год", "года", "лет")} в пути' and f'из {R["span"]}' in [NB(x) for x in p['facts']] and f'с {R["y0"]}' in [NB(x) for x in p['facts']], p)
        rng = f'{R["y0"]}' if R['y0'] == R['y1'] else f'{R["y0"]} → {R["y1"]}'
        chk(P + f'«Путь»: плеер «{E["countries"]} {pl(E["countries"], "страна", "страны", "стран")} · {rng}» (годы поездок)', f'{E["countries"]} {pl(E["countries"], "страна", "страны", "стран")} · {rng}' in NB(p['body']), (p['sub'], NB(p['body'])[:200]))
        chk(P + f'«Путь»: «Поездки» — {E["trips"]} {pl(E["trips"], "поездка", "поездки", "поездок")} · {k} {pl(k, "год", "года", "лет")}', NB(p['head']) == f'{E["trips"]} {pl(E["trips"], "поездка", "поездки", "поездок")} · {k} {pl(k, "год", "года", "лет")}', p['head'])
    else:
        chk(P + '«Путь»: без поездок — «лет в пути» нет', 'в пути' not in NB(p['all']), p['all'])
    chk(P + '«Путь»: в шапке нет «км»', 'км' not in NB(p['all']), p['all'])
    await shot(pg, f'{fx[:-5]}-path.png')
    tr = [c for c in data['countries'] if c.get('transit')]
    if tr:
        c = tr[0]
        await pg.evaluate(f"_dbg.pathSelect(_dbg.store.all.find(c => c.iso2 === '{c['iso2']}').id)")
        await until(pg,f"(document.querySelector('#stats')?.textContent || '').includes('{c['name']}')", timeout=5000)
        s = NB(await pg.evaluate("document.querySelector('#stats').textContent"))
        chk(P + f'«Путь», транзит {c["name"]}: «транзит», без «поездка»', 'транзит' in s and 'поездк' not in s, s)
        # шторка «Пути» выбранной страны (то же, что касание страны на глобусе — pathSelect): «Транзит · годы», «N пересадки»
        tys = sorted({t['y'] for x in c['cities'] for t in x['trips']} | set(c.get('years') or []))
        await until(pg, "!!document.querySelector('#sheet-body .path-country')", timeout=5000)
        sh = NB(await pg.evaluate("document.querySelector('#sheet-body .path-country').textContent"))
        want = f'Транзит · {", ".join(map(str, tys))}'
        chk(P + f'«Путь», шторка транзита {c["name"]}: «{want}», «{len(tys)} пересадки», без «поездк» и «Впервые»', want in sh and f'{len(tys)} пересадк' in sh and 'оездк' not in sh and 'Впервые' not in sh, sh[:200])
        await shot(pg, f'{fx[:-5]}-path-transit.png')
        # страница страны: у города с двумя датами — «ещё 1 пересадка», не «поездка»
        await pg.evaluate(f"_dbg.select(_dbg.store.all.find(c => c.iso2 === '{c['iso2']}').id)")
        # v262: страна — в шторке (.sheet-cc), не на странице
        await until(pg, "!!document.querySelector('#sheet-body .sheet-cc .city-list')", timeout=8000)
        await pg.wait_for_timeout(600)   # v273 (Б3): разворот шар → карта после подъёма (≈ 0,2 + 0,52 с) — снимок в покое
        pgt = NB(await pg.evaluate("document.querySelector('#sheet-body .sheet-cc').textContent"))
        chk(P + f'шторка транзита {c["name"]}: «ещё 1 пересадка», без «поездк»', 'ещё 1 пересадка' in pgt and 'оездк' not in pgt, pgt[:300])
        await shot(pg, f'{fx[:-5]}-country-transit.png')
    chk(P + 'ошибок в консоли нет', not errs, errs[:3])
    await b.close()

async def main():
    async with async_playwright() as p:
        for fx in ['trips_main.json', 'trips_one.json', 'trips_none.json']:
            await run(p, fx)
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_counts: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
