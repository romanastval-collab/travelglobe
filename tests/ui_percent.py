# v319 (Роман: «Проценты везде одинаково: «29%»»; решение 18.12, свод 5.1 п. 28): число и знак процента — слитно, без пробела
# любого вида (обычный, неразрывный U+00A0, узкий U+202F, тонкий U+2009). На 390×844 и 320×568 открывает шапку «Стран»,
# «Планы» (прибавка «+N% мира»), Настройки → «Рекорды» и «Поделиться паспортом» (картинка canvas — текст из fillText) и проверяет:
# во всём видимом тексте (document.body.innerText), в aria-label и на картинке нет «цифра + пробел + %»; «N%» есть, где ждём;
# каждое «N%» на экране стоит в одной строке и не обрезано (рамка внутри окна и родителя без прокрутки по ширине).
# Данные — синтетические tests/fixtures/trips_main.json (+ 5 стран в «Хочу», чтобы у «Планов» была прибавка % мира).
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_percent.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ref_trips as ref   # v323: «% мира» — из всего каталога (ref.CATALOG, 250), эталон не берёт код приложения
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')   # папка для снимков (необязательно)
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
data = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
W0 = {'status': 'wish', 'un': True, 'years': [], 'places': []}
for cid, iso, name, cont, reg, city, la, lo in [('076', 'BR', 'Бразилия', 'southAmerica', 'Южная Америка', 'Сан-Паулу', -23.55, -46.63),
        ('032', 'AR', 'Аргентина', 'southAmerica', 'Южная Америка', 'Буэнос-Айрес', -34.6, -58.38),
        ('356', 'IN', 'Индия', 'asia', 'Южная Азия', 'Дели', 28.61, 77.21), ('156', 'CN', 'Китай', 'asia', 'Восточная Азия', 'Пекин', 39.9, 116.4),
        ('818', 'EG', 'Египет', 'africa', 'Северная Африка', 'Каир', 30.04, 31.24)]:
    data['countries'].append({**W0, 'id': cid, 'iso2': iso, 'name': name, 'continent': cont, 'region': reg,
                              'cities': [{'name': city, 'lat': la, 'lon': lo, 'years': [], 'trips': []}]})
VIS = [c for c in data['countries'] if c['status'] == 'visited' and not c.get('transit')]
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
BAD = re.compile(r'\d[\s\u00a0\u202f\u2009\u2007\u200a\u2002-\u2006]+%')
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  window.__ft = []; const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (window.__ftOn) window.__ft.push(String(s)); return ft.call(this, s, ...a); };
})();""" % json.dumps(json.dumps(data, ensure_ascii=False))
# видимый текст и подписи для диктора; у каждого «N%» в видимом тексте — строки (top его рамок) и обрезка
SCAN = """(() => {
  const labels = [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label'));
  const pcts = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    const el = n.parentElement; if (!el || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    for (const m of n.data.matchAll(/[+\\d][\\d,.]*%/g)) {
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const rs = [...r.getClientRects()].filter(x => x.width > 0); if (!rs.length) continue;
      const box = r.getBoundingClientRect();
      let clip = false; for (let p = el; p && p !== document.body; p = p.parentElement) {
        const ps = getComputedStyle(p); if (ps.overflowX === 'visible') continue;
        const pr = p.getBoundingClientRect(); if (box.left < pr.left - 1 || box.right > pr.right + 1) { clip = true; break; } }
      pcts.push({ t: m[0], in: n.data.slice(0, 60), lines: new Set(rs.map(x => Math.round(x.top))).size,
        clip: clip || box.left < -1 || box.right > innerWidth + 1, ell: cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1 });
    }
  }
  return { text: document.body.innerText, labels, pcts };
})()"""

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

def scan_ok(P, where, s, want=(), lines=True):
    bad = BAD.findall(s['text']) + [x for l in s['labels'] if l for x in BAD.findall(l)]
    chk(P + f'{where}: в тексте и aria-label нет «цифра + пробел + %»', not bad, bad[:5])
    for w in want:
        chk(P + f'{where}: на экране есть «{w}»', w in s['text'].replace('\u00a0', ' '), s['text'][:300])
    if not lines: return
    wrong = [p for p in s['pcts'] if p['lines'] > 1 or p['clip'] or p['ell']]
    chk(P + f'{where}: каждое «N%» ({len(s["pcts"])}) в одну строку и не обрезано', s['pcts'] and not wrong, wrong[:4] or s['pcts'][:4])

async def run(p, W, H):
    P = f'{W}×{H}: '
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await p.chromium.launch(executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    await until(pg, "!document.body.classList.contains('intro')", timeout=20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    # версия страницы — из Настроек (подвал «World, версия N»), как в ui_counts.py
    await tab(pg, 3)
    await pg.wait_for_selector('#profile .set-foot .v', state='attached')
    ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '').replace(/\\u00A0/g, ' ').trim()")
    chk(P + f'версия на экране — {VERSION} (js/app.js)', ver == f'World, версия {VERSION}', ver)
    await tab(pg, 0)
    # v323 (Роман: «Гренландия считаем страной»): % мира — store.world(), эталон — tests/ref_trips.py (все страны и территории / CATALOG, 250)
    pct = await pg.evaluate('window._dbg.store.world().pct')
    n_vis = len({c['iso2'] for c in VIS}); exp = ref.world_pct(n_vis)
    chk(P + f'% мира = {exp} ({n_vis} из {ref.CATALOG}; store.world)', pct == exp, pct)

    # ——— «Страны»: шапка «N стран · N городов · N% мира · N континентов»
    await until(pg, f"/{pct}%/.test(document.querySelector('#stats')?.textContent || '')", timeout=10000)
    scan_ok(P, '«Страны»', await pg.evaluate(SCAN), [f'{pct}%'])
    await shot(pg, f'pct-{W}-countries.png')

    # ——— «Планы»: прибавка «+N% мира»
    await tab(pg, 2)
    await until(pg, "document.querySelector('#stats')?.classList.contains('plan')", timeout=10000)
    plus = await pg.evaluate("[...document.querySelectorAll('#stats .facts b')].map(b => b.textContent)")
    chk(P + '«Планы»: прибавка «+N%» слитно', any(re.fullmatch(r'\+\d+%', x) for x in plus), plus)
    scan_ok(P, '«Планы»', await pg.evaluate(SCAN))
    await shot(pg, f'pct-{W}-plans.png')

    # ——— Настройки → «Рекорды»: «из 250 — это N% мира» (v323), кольцо «N%», «Население мира N%», подпись шапки для диктора
    await tab(pg, 3)
    await pg.wait_for_selector('#profile .set-head', state='visible')
    await pg.click('#profile .prof-records')
    await pg.wait_for_selector('#profile .dv-top', state='visible')
    await until(pg, "(() => { const i = document.querySelector('#profile .dv-top .dv-hd-bar i'); return i && i.getAnimations().every(a => a.playState === 'finished'); })()", timeout=5000)
    s = await pg.evaluate(SCAN)
    scan_ok(P, '«Рекорды»', s, [f'{pct}% мира'])
    lab = await pg.evaluate("[document.querySelector('#profile .dv-top')?.getAttribute('aria-label'), document.querySelector('#profile .dv-ring')?.getAttribute('aria-label')]")
    chk(P + f'«Рекорды»: диктор — «… {pct}% мира» в шапке и «{pct}% мира» у кольца', lab[0] and lab[0].endswith(f'{pct}% мира') and lab[1] == f'{pct}% мира', lab)
    pop = await pg.evaluate("[...document.querySelectorAll('#profile .dv-m')].map(m => m.querySelector('.v')?.textContent).filter(v => /%/.test(v || ''))")
    chk(P + '«Рекорды»: «Население мира» — «N%» слитно', pop and all(re.fullmatch(r'\d+%', v) for v in pop), pop)
    await shot(pg, f'pct-{W}-records.png')
    await pg.evaluate("document.querySelector('#profile .dv-world')?.scrollIntoView({ block: 'center' })")
    await shot(pg, f'pct-{W}-records-world.png')

    # ——— «Поделиться паспортом»: картинка (canvas) — «N%» и «мира»
    await pg.evaluate("document.querySelector('#profile .sub-head button')?.click()")
    await pg.wait_for_selector('#profile .prof-share', state='visible')
    await pg.evaluate("window.__ft = []; window.__ftOn = true")
    await pg.click('#profile .prof-share')
    await until(pg, "!!document.querySelector('.pass .share-prev canvas')", timeout=20000)
    drawn = await pg.evaluate("window.__ft")
    await pg.evaluate("window.__ftOn = false")
    chk(P + 'паспорт (картинка): на картинке нет «цифра + пробел + %»', not any(BAD.search(x) for x in drawn), [x for x in drawn if '%' in x])
    # cards.js рисует число и подпись отдельными fillText: «4% » + «мира»
    chk(P + f'паспорт (картинка): «{pct}%» слитно', f'{pct}%' in [x.strip() for x in drawn], [x for x in drawn if '%' in x])
    scan_ok(P, 'паспорт (шторка)', await pg.evaluate(SCAN), lines=False)
    await shot(pg, f'pct-{W}-passport.png')
    chk(P + 'ошибок в консоли нет', not errs, errs[:3])
    await b.close()

async def main():
    async with async_playwright() as p:
        for W, H in [(390, 844), (320, 568)]:
            await run(p, W, H)
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_percent: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
