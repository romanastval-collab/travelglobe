# W-198 (Роман 20.12: «И у всех шторок разная высота это ужасно», «разная высота у пустого приложения у всех шторок - нельзя так»).
# Шторка в среднем положении на вкладках «Страны», «Путь», «Планы» — одна высота (одно значение на экран). До W-198 в чистом
# приложении каждая вкладка садилась по своему пустому экрану (v337): на 390×844 верх 487 / 498 / 521 px.
# На 390×844, 393×852, 375×667, 440×956, 320×568, два состояния — чистое приложение (пустые localStorage) и синтетика
# tests/fixtures/trips_main.json. Касаниями по меню: «Страны» → «Путь» → «Планы» → «Профиль» → «Страны» (из «Профиля» шторка
# свёрнута — v308, второе касание поднимает её до середины). По отрисовке (getBoundingClientRect #sheet):
#  1) верх шторки в середине одинаков на всех вкладках (±1 px), в обоих состояниях;
#  2) в чистом приложении, где шторка опущена по пустому экрану (ниже 47 %), он виден целиком на каждой вкладке: низ кнопки и
#     строк над меню (общая высота — по самому высокому пустому экрану, никого не обрезает);
#  3) чистое приложение — шторка не выше, чем с данными (v337: пустой экран без «огромного места»);
#  4) на «Профиле» шторки нет (экран, v223); ошибок страницы нет.
# W-198, второй заход (Роман 20.12: «1) тут в стрранах нужно удалить коммментарий снизу плитки 2) текст под заголовком сделай чтобы
# не превышал 3 строчки 3) и можно кажется еще будет немного понизить высоту шторки»), в чистом приложении:
#  5) на пустых «Странах» нет строки «Есть копия? Восстановить из копии» (она в Профиль → Данные);
#  6) текст под заголовком (p) каждой вкладки — не больше 3 строк (высота блока / line-height) на всех 5 экранах;
#  7) верх шторки ниже, чем до этого захода (замер 3174b8f: 390×844 — 487, 393×852 — 495, 440×956 — 599; на 375×667 и 320×568
#     середина — обычные 47 %, не выше прежнего 354 / 294).
# W-198, третий заход (приёмка: на 375×667 кнопка «Пути» на 11 px под меню, на 320×568 — на всех трёх вкладках; Роман: одна высота,
# всё видно без прокрутки), в чистом приложении:
#  8) на всех 5 экранах на каждой вкладке низ кнопки «Добавить первый город» ≤ верх меню − 16 px (и весь пустой экран над меню);
#  9) шар над шторкой не меньше, чем с данными на 320×568 (R ≥ 73; window._dbg.globe.baseR);
#  3') на низком экране шторка в чистом приложении может быть выше, чем с данными, только ровно по пустому экрану: от низа кнопки
#     до меню ≤ 32 px (v337 — без лишнего места). 7) на 320×568 — шторка выше 47 % (была 294), на 375×667 — не выше 354.
# Ждёт готовности и конца движения шторки (опрос состояния), без фиксированных пауз.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_sheet_height.py  — или весь набор: sh tests/run.sh
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
SIZES = [(390, 844), (393, 852), (375, 667), (440, 956), (320, 568)]
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:500]}]'), flush=True)
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); %s }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v); })()"""
READY = "window.worldStarted === true && window._dbg && !document.body.classList.contains('intro') && !window._dbg.sheet.animating"
STILL = "!window._dbg.sheet.animating && document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#sheet')).length === 0"
MEAS = """(() => { const s = document.getElementById('sheet'), r = s.getBoundingClientRect(), tb = document.getElementById('tiles').getBoundingClientRect();
  const vis = getComputedStyle(s).visibility !== 'hidden' && +getComputedStyle(s).opacity > 0.01 && r.top < innerHeight - 1;
  const emp = document.querySelector('#sheet-body .empty'); let eb = null;
  if (emp) { const kids = [...emp.querySelectorAll('h2, p, button, .home')].filter(e => e.getBoundingClientRect().height); eb = kids.length ? Math.max(...kids.map(e => e.getBoundingClientRect().bottom)) : null; }
  const p = emp && emp.querySelector('p'), lh = p ? parseFloat(getComputedStyle(p).lineHeight) : 0;
  const lines = p && lh ? Math.round(p.getBoundingClientRect().height / lh) : null;
  const restore = !!emp && (/Восстановить из копии|Есть копия/.test(emp.textContent) || !!emp.querySelector('.restore-empty'));
  const btn = emp && emp.querySelector('button.btn'), bb = btn ? Math.round(btn.getBoundingClientRect().bottom) : null;
  return { top: Math.round(r.top * 10) / 10, vis, tiles: Math.round(tb.top), empty: !!emp, emptyB: eb == null ? null : Math.round(eb), btnB: bb, lines, restore,
    R: window._dbg.globe && window._dbg.globe.baseR ? Math.round(window._dbg.globe.baseR) : null }; })()"""
R_MIN = 73   # W-198: R шара на 320×568 с данными (верх шторки 294)
# W-198: верх шторки в чистом приложении до второго захода (3174b8f) — новый обязан быть ниже (на 375/320 — не выше, там 47 %)
BEFORE = {(390, 844): 487, (393, 852): 495, (440, 956): 599, (375, 667): 354, (320, 568): 294}

async def until(pg, expr, timeout=20000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

async def tap(pg, k):
    await pg.click(f'#tiles button.tile[data-k="{k}"]')
    await asyncio.sleep(0.05)
    return await until(pg, STILL, 10000)

async def run(b, W, H, data, errs):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, has_touch=False)
    put = "localStorage.setItem('moy-globus-data-v1', %s);" % json.dumps(json.dumps(data, ensure_ascii=False)) if data else ''
    await ctx.add_init_script(INIT % put)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(f'{W}x{H}: {e}'))
    await pg.goto(BASE + 'index.html?intro=0')
    ok = await until(pg, READY, 90000) and await until(pg, STILL, 10000)
    out = {}
    for name, k in (('Страны', 'countries'), ('Путь', 'years'), ('Планы', 'plans'), ('Профиль', 'profile'), ('Страны после Профиля', 'countries')):
        await tap(pg, k)
        if k != 'profile' and await pg.evaluate("window._dbg.sheet.snap") != 'mid': await tap(pg, k)   # свёрнута — второе касание
        out[name] = await pg.evaluate(MEAS)
    out['_snap'] = await pg.evaluate("window._dbg.sheet.snap")
    await ctx.close()
    return ok, out

async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        errs = []
        try:
            # версия страницы = VERSION из js/app.js (sw.js и app.js одной сборки)
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page()
            await pg.goto(BASE + 'index.html?intro=0'); await until(pg, READY, 90000)
            pv = await pg.evaluate("fetch('js/app.js', { cache: 'no-store' }).then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
            chk(f'VERSION страницы {pv} = {VERSION}', pv == VERSION, pv); await ctx.close()
            for W, H in SIZES:
                tops = {}; gap = None
                for st, data in (('чистое', None), ('с данными', DATA)):
                    ok, o = await run(b, W, H, data, errs)
                    if not ok: chk(f'{W}×{H} {st}: экран готов', False); continue
                    mids = {n: m['top'] for n, m in o.items() if not n.startswith('_') and n != 'Профиль'}
                    spread = max(mids.values()) - min(mids.values())
                    chk(f'{W}×{H} {st}: верх шторки на вкладках одинаков ±1 px — ' + ' / '.join(f'{n} {t:g}' for n, t in mids.items()), spread <= 1, mids)
                    tops[st] = min(mids.values())
                    chk(f'{W}×{H} {st}: на «Профиле» шторки нет', not o['Профиль']['vis'], o['Профиль'])
                    if data is None:
                        tabs = {n: m for n, m in o.items() if not n.startswith('_') and n != 'Профиль'}
                        chk(f'{W}×{H} чистое: на «Странах» нет «Восстановить из копии»', not tabs['Страны']['restore'] and not tabs['Страны после Профиля']['restore'], tabs['Страны'])
                        chk(f'{W}×{H} чистое: текст под заголовком ≤ 3 строк — ' + ' / '.join(f'{n} {m["lines"]}' for n, m in tabs.items()),
                            all(m['lines'] is not None and m['lines'] <= 3 for m in tabs.values()), {n: m['lines'] for n, m in tabs.items()})
                        was = BEFORE[(W, H)]; low = min(mids.values())
                        if (W, H) == (320, 568): chk(f'{W}×{H} чистое: шторка выше 47 % — по пустому экрану ({low:g} < {was})', low < was - 1, mids)
                        elif was > H - round(H * 0.47) + 1: chk(f'{W}×{H} чистое: шторка ниже, чем была ({low:g} > {was})', low > was + 1, mids)
                        else: chk(f'{W}×{H} чистое: шторка не выше, чем была ({low:g} ≥ {was})', low >= was - 1, mids)
                        bad ={n: (m['emptyB'], m['tiles'], m['top']) for n, m in o.items() if not n.startswith('_') and n != 'Профиль' and (not m['empty'] or m['emptyB'] is None or m['emptyB'] > m['tiles'] or m['top'] > m['tiles'])}
                        chk(f'{W}×{H} чистое: пустой экран каждой вкладки виден целиком над меню', not bad, bad)
                        # W-198, третий заход: кнопка над меню с отступом ≥ 16 px на каждой вкладке, на всех 5 экранах
                        btn = {n: (m['btnB'], m['tiles']) for n, m in tabs.items()}
                        chk(f'{W}×{H} чистое: низ кнопки ≤ верх меню − 16 — ' + ' / '.join(f'{n} {b}/{t}' for n, (b, t) in btn.items()),
                            all(b is not None and b <= t - 16 for b, t in btn.values()), btn)
                        gap = min(t - b for b, t in btn.values() if b is not None) if all(b is not None for b, _ in btn.values()) else None
                        rr = min((m['R'] or 0) for m in tabs.values())
                        chk(f'{W}×{H} чистое: шар над шторкой R {rr} ≥ {R_MIN}', rr >= R_MIN, {n: m['R'] for n, m in tabs.items()})
                if len(tops) == 2:
                    if tops['чистое'] >= tops['с данными'] - 1: chk(f'{W}×{H}: чистое приложение — шторка не выше, чем с данными ({tops["чистое"]:g} ≥ {tops["с данными"]:g})', True)
                    # низкий экран: выше, чем с данными, — только ровно по пустому экрану (от кнопки до меню ≤ 32 px, без лишнего места, v337)
                    else: chk(f'{W}×{H}: чистое выше, чем с данными ({tops["чистое"]:g} < {tops["с данными"]:g}), только по пустому экрану: от кнопки до меню {gap} ≤ 32', gap is not None and gap <= 32, tops)
            chk('ошибок страницы нет', not errs, errs[:3])
        finally:
            await b.close()
    n = len(RES) - sum(RES)
    print(f'итог: {sum(RES)}/{len(RES)} OK' + ('' if not n else f', FAIL {n}'))
    sys.exit(1 if n else 0)

asyncio.run(main())
