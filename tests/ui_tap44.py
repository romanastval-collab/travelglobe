# v329 (Роман: «Зоны нажатия меньше 44 pt — замерить все кнопки на 4 размерах экрана и расширить зону нажатия до 44 pt. Вид кнопок не
# менять: растёт только невидимая область вокруг»; ок 18.12, свод 5.1 п. 18). v345 (было v331 в ветке; Роман: «44 делаем и если нужно
# переделываем чтобы было все правильно там отступ больше»): имя и «Указать имя» в «Профиле» (до v342 — «Настройки»), ручка шторки #grab
# и название города на 320 — теперь сами ≥ 44 (вид меняется намеренно, для них попиксельного сравнения нет). На 390×844, 375×667 и 320×568
# с синтетикой tests/fixtures/trips_main.json открывает «Профиль» (имя, «Указать имя»), карточку страны (ручка шторки, «‹ Страны»,
# «Живу в …»; ручка 36×5 на 9,5 px от верха шторки, «‹ Страны» — ниже ручки, на 50 от верха шторки), страницу города («‹ Япония»,
# «Япония», название-переименование, даты «.dch», «+») и для каждой ключевой кнопки проверяет по elementFromPoint:
#  1) зона нажатия ≥ 44 × 44: по горизонтали и вертикали через центр касание попадает в саму кнопку на протяжении ≥ 44 px,
#     и все углы и середины сторон квадрата 44 × 44, вписанного в эту зону вокруг центра, — тоже в кнопку;
#  2) зоны не перехватывают касания у соседей: точки внутри видимой рамки кнопки (в 1 px от краёв) попадают в неё саму,
#     а точки в промежутке между соседними кнопками — в одну из двух этих кнопок или в пустое место (не в третью);
#  3) вид не изменился (карточка страны и страница города; «Профиль» — нет, там v345 меняет вид): снимок области кнопок с правилами v329 и с ними же, временно удалёнными из таблицы стилей (CSSOM), совпадает
#     попиксельно (то есть ::after прозрачны и position: relative ничего не сдвинул); глобус-холсты скрыты, анимации остановлены;
#  4) ошибок страницы и консоли нет.
# На v327 падают проверки 1 («‹ Страны» 36, имя в Настройках 39,8 из 43,6, название города 36); на v329 — имя 43,6, «Указать имя» 40,
# ручка шторки 24, название города на 320 — 42; на v344 ещё и «‹ Страны» на 34 от верха шторки (ручка 24).
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_tap44.py  — или весь набор: sh tests/run.sh
import asyncio, copy, io, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); URL = f'http://localhost:{PORT}/'
OUT = os.environ.get('SHOTS')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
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
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])

SETTLED = "document.getAnimations().filter(a => a.playState === 'running' && isFinite(a.effect?.getComputedTiming().endTime)).length === 0"
async def settle(pg):
    await until(pg, SETTLED, timeout=8000); await asyncio.sleep(0.3); await until(pg, SETTLED, timeout=8000)

# видимая кнопка по селектору (и по тексту, если задан)
FIND = """((sel, txt) => [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && (!txt || e.innerText.replace(/\\s+/g, ' ').includes(txt)); }))"""

# зона касания кнопки: протяжённость через центр по 4 сторонам (шаг 0,25 px) и квадрат 44 × 44 внутри неё
ZONE = """(([sel, txt]) => {
  const e = (%s)(sel, txt); if (!e) return null;
  const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, W = innerWidth, H = innerHeight;
  const own = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
  const ext = (dx, dy) => { let d = 0; for (let s = 0.25; s <= 60; s += 0.25) { const x = cx + dx * s, y = cy + dy * s;
    if (x < 0 || y < 0 || x >= W || y >= H || !own(x, y)) break; d = s; } return d; };
  const l = ext(-1, 0), rr = ext(1, 0), u = ext(0, -1), d = ext(0, 1);
  const cl = (v, a, b) => Math.min(Math.max(v, a), b);
  const x0 = cl(cx - 22, cx - l, cx + rr - 44), y0 = cl(cy - 22, cy - u, cy + d - 44), miss = [];
  for (const fx of [0.5, 22, 43.5]) for (const fy of [0.5, 22, 43.5]) if (!own(x0 + fx, y0 + fy)) { const t = document.elementFromPoint(x0 + fx, y0 + fy);
    miss.push([+(x0 + fx).toFixed(1), +(y0 + fy).toFixed(1), t ? t.tagName + '.' + t.className : '-']); }
  // точки внутри видимой рамки в 1 px от краёв (на линиях через центр) — сама кнопка, не сосед
  const inner = [[r.left + 1, cy], [r.right - 1, cy], [cx, r.top + 1], [cx, r.bottom - 1]].filter(([x, y]) => !own(x, y))
    .map(([x, y]) => { const t = document.elementFromPoint(x, y); return [+x.toFixed(1), +y.toFixed(1), t ? t.tagName + '.' + t.className : '-']; });
  return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), zw: +(l + rr).toFixed(2), zh: +(u + d).toFixed(2), miss, inner };
})""" % FIND

# промежуток по вертикали между двумя кнопками: каждая точка — в одну из двух кнопок или в пустое место
GAP = """(([a, ta, b, tb]) => {
  const A = (%s)(a, ta), B = (%s)(b, tb); if (!A || !B) return 'нет кнопок';
  const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect(), x = Math.max(ra.left, rb.left) + 6, bad = [];
  for (let y = ra.bottom - 0.5; y <= rb.top + 0.5; y += 0.5) { const t = document.elementFromPoint(x, y);
    const btn = t && t.closest('button, a, input, label, #grab');
    if (btn && btn !== A && btn !== B) bad.push([y, btn.tagName + '.' + btn.className]); }
  return bad;
})""" % (FIND, FIND)

# правила v329 — удаляются из таблицы стилей и возвращаются на место (CSSOM разрешён CSP); на v327 их нет — ничего не делается
V329 = {'.py-head .city-country::after { inset: -16px -4px 0px; z-index: 1; }', '.py-rename { position: relative; }',
        '.py-rename::after { content: ""; position: absolute; inset: 0px 0px -7px; }', '.sheet-cc .sc-back { position: relative; }',
        '.sheet-cc .sc-back::after { content: ""; position: absolute; inset: -4px 0px; z-index: 4; }'}   # v345 (было v331 в ветке): правила имени в «Профиле» сняты
TOGGLE = """((on) => { window.__v329 = window.__v329 || [];
  if (!on) { for (const s of document.styleSheets) { let rules; try { rules = s.cssRules; } catch (e) { continue; }
      for (let i = rules.length - 1; i >= 0; i--) if (%s.includes(rules[i].cssText)) { window.__v329.push([s, i, rules[i].cssText]); s.deleteRule(i); } }
    return window.__v329.length; }
  const n = window.__v329.length; for (const [s, i, t] of window.__v329.reverse()) s.insertRule(t, i); window.__v329 = []; return n; })""" % json.dumps(sorted(V329))

def same(a, b):
    from PIL import Image, ImageChops
    A, B = Image.open(io.BytesIO(a)).convert('RGB'), Image.open(io.BytesIO(b)).convert('RGB')
    if A.size != B.size: return 1 << 30
    return ImageChops.difference(A, B).convert('L').point(lambda v: 255 if v else 0).histogram()[255]

async def look(pg, tag, clip):
    # снимок с правилами v329 и без них; повтор, пока два снимка с правилами подряд не совпадут (мелкие анимации)
    await pg.evaluate("for (const id of ['earth', 'fields', 'globe']) { const c = document.getElementById(id); if (c) c.style.visibility = 'hidden'; }")
    d, n = None, 0
    for _ in range(4):
        await settle(pg)
        a = await pg.screenshot(clip=clip, animations='disabled')
        n = await pg.evaluate(f"{TOGGLE}(false)")
        b = await pg.screenshot(clip=clip, animations='disabled')
        await pg.evaluate(f"{TOGGLE}(true)")
        c = await pg.screenshot(clip=clip, animations='disabled')
        if same(a, c) == 0: d = same(a, b); break
    if OUT:   # SHOTS=<папка> — сохранить пару снимков (с зонами / без) для разбора
        os.makedirs(OUT, exist_ok=True); slug = re.sub(r'\W+', '_', tag)
        open(os.path.join(OUT, f'tap44_{slug}_on.png'), 'wb').write(a); open(os.path.join(OUT, f'tap44_{slug}_off.png'), 'wb').write(b)
    await pg.evaluate("for (const id of ['earth', 'fields', 'globe']) { const c = document.getElementById(id); if (c) c.style.visibility = ''; }")
    chk(f'{tag}: вид не изменился — снимок с зонами v329 и без них совпадает попиксельно (правил найдено: {n})', d == 0, 'снимки нестабильны' if d is None else f'{d} px')

async def zones(pg, tag, items):
    for sel, txt, label in items:
        z = await pg.evaluate(f"{ZONE}({json.dumps([sel, txt])})")
        if not z: chk(f'{tag}: {label} — на экране', False, sel); continue
        chk(f'{tag}: {label} (вид {z["w"]}×{z["h"]}) — зона нажатия ≥ 44 × 44 (сейчас {z["zw"]}×{z["zh"]})',
            z['zw'] >= 44 and z['zh'] >= 44 and not z['miss'], z)
        chk(f'{tag}: {label} — её видимую рамку не перекрывают зоны соседей', not z['inner'], z['inner'])

async def gaps(pg, tag, pairs):
    for a, ta, b, tb, label in pairs:
        bad = await pg.evaluate(f"{GAP}({json.dumps([a, ta, b, tb])})")
        chk(f'{tag}: промежуток {label} — касание только в одну из двух кнопок', bad == [], bad)

async def run(b, W, H, data, case):
    tag = f'{W}×{H}{case}'
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=3, has_touch=True, is_mobile=True)   # @3x, как у iPhone: сглаживание сравнивается в том же масштабе
    await ctx.route(lambda u: not u.startswith(URL), lambda r: r.abort())
    await ctx.add_init_script(INIT % json.dumps(json.dumps(data, ensure_ascii=False)))
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(URL + '?intro=S')
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    # W-166: дождаться полного окончания запуска, не только исчезновения класса.
    await until(pg, "!document.body.classList.contains('intro') && !document.getElementById('splash') && !window._dbg.sheet.animating", timeout=20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    tab = lambda i: pg.evaluate(f"document.querySelectorAll('#tiles .tile')[{i}].click()")

    # «Профиль» (до v342 — «Настройки»): имя (или «Указать имя»)
    await tab(3); await pg.wait_for_selector('#profile .set-head', state='visible')
    v = await pg.evaluate("(document.querySelector('#profile .set-foot .v') || {}).textContent || ''")
    chk(f'{tag}: версия на экране — {VERSION}', NB(v) == f'Travel Lights, версия {VERSION}', v)
    await settle(pg)
    # v345 (было v331 в ветке): имя и «Указать имя» — сама кнопка 44 (было 43,6 и 40), подпись .sub под ней не перехватывает низ
    await zones(pg, f'{tag} Профиль', [('#profile .set-head .nm', '', 'имя' if not case else '«Указать имя»')])
    h = await pg.evaluate("document.querySelector('#profile .set-head .nm').getBoundingClientRect().height")
    chk(f'{tag} Профиль: кнопка имени сама не ниже 44 (сейчас {h})', h >= 44, h)
    if case:
        chk(f'{tag}: нет ошибок страницы и консоли', not errs, errs[:3]); await ctx.close(); return
    await tab(0); await asyncio.sleep(0.4)

    # карточка страны (Канада: дом — «Живу в Оттаве»)
    await pg.evaluate("window._dbg.select(_dbg.store.all.find(c => c.iso2 === 'CA').id)")
    await until(pg, "[...document.querySelectorAll('.pc-head h1')].some(h => h.getBoundingClientRect().height > 0)", 10000)
    # PRE_SPIN сначала разворачивает глобус; DOM карточки уже существует, но
    # ручка и кнопки ещё могут находиться за краем. Проверяем после завершения перелёта.
    await until(pg, "window._dbg.sheet.snap !== 'peek' && !window._dbg.sheet.animating && !window._dbg.anim && window._dbg.globe.curv === 0", timeout=10000)
    await settle(pg)
    await zones(pg, f'{tag} карточка страны', [('#grab', '', 'ручка шторки'), ('.sheet-cc .sc-back', '', '«‹ Страны»')])
    await gaps(pg, f'{tag} карточка страны', [('#grab', '', '.sheet-cc .sc-back', '', 'ручка шторки — «‹ Страны»')])
    # v345: по отрисовке — видимая ручка 36×5 на прежних 9,5 px от верха шторки, зона ручки 44 в высоту, «‹ Страны» под ней
    # (50 px от верха шторки: 44 ручка + 4 отступ #sheet-body + 2 до текста; в v344 было 34)
    g = await pg.evaluate("""(() => { const s = document.getElementById('sheet').getBoundingClientRect(), gr = document.getElementById('grab').getBoundingClientRect(),
      hd = document.querySelector('#grab .handle').getBoundingClientRect(), bk = [...document.querySelectorAll('.sheet-cc .sc-back')].find(e => e.getBoundingClientRect().height > 0).getBoundingClientRect();
      return { hy: +(hd.top - s.top).toFixed(2), hw: +hd.width.toFixed(1), hh: +hd.height.toFixed(1), gh: +gr.height.toFixed(1), gb: +(gr.bottom - s.top).toFixed(1), by: +(bk.top - s.top).toFixed(1) }; })()""")
    chk(f'{tag} карточка страны: ручка {g["hw"]}×{g["hh"]} на {g["hy"]} px от верха шторки (36×5 на 9,5), зона ручки {g["gh"]} (44)',
        abs(g['hw'] - 36) < 0.6 and abs(g['hh'] - 5) < 0.6 and abs(g['hy'] - 9.5) < 0.6 and g['gh'] >= 44, g)
    chk(f'{tag} карточка страны: «‹ Страны» ниже ручки — на {g["by"]} px от верха шторки (≈ 50; ручка кончается на {g["gb"]})',
        g['by'] >= g['gb'] and abs(g['by'] - 50) <= 1, g)
    # «Живу в …»: на 320×568 (с v345 — и на 375×667) при шторке на середине бейдж под меню или ближе 16 px к нему — сначала шторка листается, чтобы он был над меню (потом обратно)
    sc = await pg.evaluate("""(() => { const b = [...document.querySelectorAll('.pc-head .home-badge')].find(e => e.getBoundingClientRect().height > 0),
      sb = document.getElementById('sheet-body'), lim = document.getElementById('tiles').getBoundingClientRect().top - 16, d = b.getBoundingClientRect().bottom - lim;
      if (d > 0) sb.scrollTop += d; return d > 0 ? d : 0; })()""")
    if sc: await settle(pg)
    await zones(pg, f'{tag} карточка страны', [('.pc-head .home-badge', 'Живу', '«Живу в Оттаве»' + (' (шторка пролистана)' if sc else ''))])
    if sc: await pg.evaluate("document.getElementById('sheet-body').scrollTop = 0"); await settle(pg)
    r = await pg.evaluate("(() => { const a = document.querySelector('#grab').getBoundingClientRect(); return { x: 0, y: a.top, width: innerWidth, height: Math.min(200, innerHeight - a.top) }; })()")
    await look(pg, f'{tag} карточка страны', r)

    # страница города (Токио: даты есть)
    await pg.evaluate("(() => { const d = window._dbg, c = d.store.all.find(c => c.iso2 === 'JP'); d.select(c.id); d.openCity(c, c.cities.find(x => x.name === 'Токио')); })()")
    await until(pg, "(() => { const b = document.querySelector('#pages .dch'); return b && b.getBoundingClientRect().height > 0; })()", 10000)
    await settle(pg)
    await zones(pg, f'{tag} город', [('#pages .pg-back', '', '«‹ Япония»'), ('#pages .py-head .city-country', '', '«Япония»'),
                                     ('#pages .py-rename', '', 'название «Токио»'), ('#pages .py-dates .dch:not(.add)', '', 'дата'), ('#pages .py-dates .dch.add', '', '«+» даты')])
    await gaps(pg, f'{tag} город', [('#pages .pg-back', '', '#pages .py-head .city-country', '', '«‹ Япония» — «Япония»'),
                                    ('#pages .py-head .city-country', '', '#pages .py-rename', '', '«Япония» — название'),
                                    ('#pages .py-rename', '', '#pages .py-dates .dch', '', 'название — даты')])
    await look(pg, f'{tag} город', {'x': 0, 'y': 0, 'width': W, 'height': 240})
    chk(f'{tag}: нет ошибок страницы и консоли', not errs, errs[:3])
    await ctx.close()

async def main():
    noname = copy.deepcopy(DATA); noname['ownerName'] = ''
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        for W, H in ((390, 844), (375, 667), (320, 568)):   # v345 (было v331 в ветке): и 320 — название города там теперь тоже ≥ 44
            await run(b, W, H, DATA, '')
            await run(b, W, H, noname, ' без имени')
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_tap44: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
