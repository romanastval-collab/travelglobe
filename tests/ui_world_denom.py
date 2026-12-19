# v320 (Роман: «везде считать из 197 (193 ООН + Ватикан, Палестина, Косово, Тайвань). Территории вроде Гренландии видны, но в процент
# не входят»; свод 5.1 п. 12). Правило «Одно определение — одна функция»: одно и то же число «мира» на всех экранах сверяется
# с независимым расчётом (tests/ref_trips.py: WORLD — 193 члена ООН + VA, PS, XK, TW, записаны заново, без каталога приложения).
# Данные — синтетические tests/fixtures/world_denom.json: 8 стран ООН + Косово + Тайвань + Гренландия (территория; в данных нарочно
# un: true — признак должен браться из каталога), Катар — транзит, в «Хочу» — Бразилия и три территории (Гонконг, Макао, Пуэрто-Рико).
# Ждём: 11 стран; из 197 — 10; 5% мира (было бы 4% из 250); «Планы» +1% (было бы +2%); «Столицы» 4 из 197 (Нуук — не в счёте).
# Экраны: шапка «Стран», шапка «Планов», «Рекорды» (шапка, подпись для диктора, кольцо «Мир», «Столицы»), картинка паспорта,
# «Итоги года» (там «% мира» нет — проверяем, что нет и «из 250»). Дата в браузере — 14.12.2026, ждём готовности экрана.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_world_denom.py  — или весь набор: sh tests/run.sh
import asyncio, json, math, os, re, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ref_trips as ref
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
W, H = 393, 852
NOW = (2026, 12, 14)
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
FX = os.path.join(ROOT, 'tests/fixtures/world_denom.json')
data = json.load(open(FX, encoding='utf8'))['data']
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
pl = ref.plural
NB = lambda s: (s or '').replace('\u00a0', ' ').strip()

# ——— независимый расчёт
transit = lambda c: c.get('transit') is True
been = [c for c in data['countries'] if c['status'] == 'visited' and not transit(c)]
N = len(been)                                                   # все отметки «Был» (территории тоже, v72)
WN = len({c['iso2'] for c in been if c['iso2'] in ref.WORLD})   # из 197
PCT = ref.world_pct(WN)
OF = len(ref.WORLD)
new_wish = [c for c in data['countries'] if c['status'] == 'wish']
PLUS = ref.world_pct(len({c['iso2'] for c in been + new_wish if c['iso2'] in ref.WORLD})) - PCT
OLD_PCT = max(1, round(N / 250 * 100))
caps_pt = json.load(open(os.path.join(ROOT, 'data/capitals.json'), encoding='utf8'))
def km(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0]); dl = math.radians(b[1] - a[1])
    return 6371 * math.acos(max(-1, min(1, math.sin(p1) * math.sin(p2) + math.cos(p1) * math.cos(p2) * math.cos(dl))))
# столица засчитана, если ваш город ближе 15 км к точке столицы (в фикстуре столичные города стоят ровно в точке, прочие — далеко)
CAPS = sorted(c['iso2'] for c in been if c['iso2'] in ref.WORLD and isinstance(caps_pt.get(c['iso2']), list)
              and any(km((x['lat'], x['lon']), caps_pt[c['iso2']]) < 15 for x in c['cities']))
assert (N, WN, PCT, OF, PLUS, len(CAPS)) == (11, 10, 5, 197, 1, 4), (N, WN, PCT, OF, PLUS, CAPS)   # сама фикстура: числа различают 197 и 250
assert OLD_PCT != PCT

INIT = """(() => {
  const D = %s, start = Date.now(), Real = Date, off = new Real(D[0], D[1] - 1, D[2], 12).getTime() - start;
  class FakeDate extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }
  window.Date = FakeDate;
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  window.__ft = []; const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (window.__ftOn) window.__ft.push(String(s)); return ft.call(this, s, ...a); };
})();""" % (json.dumps(NOW), json.dumps(json.dumps(data, ensure_ascii=False)))

async def until(pg, expr, timeout=10000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:120])
async def tab(pg, i):
    await pg.evaluate(f"document.querySelectorAll('#tiles .tile')[{i}].click()")
async def shot(pg, name):
    if OUT: await pg.screenshot(path=os.path.join(OUT, name))
TXT = "document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ')"

async def main():
    # данные: признак un каталога — ровно 197 стран и совпадает с независимым списком
    cat = json.load(open(os.path.join(ROOT, 'data/catalog.json'), encoding='utf8'))['catalog']
    un = {x[0] for x in cat if x[5] is True}
    chk(f'каталог: признак un — {len(un)} стран, ровно 193 ООН + VA, PS, XK, TW', un == ref.WORLD, sorted(un ^ ref.WORLD))
    chk('каталог: Гренландия, Гонконг, Макао, Пуэрто-Рико — территории (un: false)', not ({'GL', 'HK', 'MO', 'PR'} & un))
    async with async_playwright() as p:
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
        texts = []

        # ——— версия
        await tab(pg, 3)
        await pg.wait_for_selector('#profile .set-foot .v', state='attached')
        ver = NB(await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent || ''"))
        chk(f'версия на экране — {VERSION} (js/app.js)', ver == f'World, версия {VERSION}', ver)

        # ——— одна функция: store.world(); прежней worldPercent нет
        s = await pg.evaluate("(() => { const s = window._dbg.store, w = s.world(); return { w, total: s.worldTotal, old: typeof s.worldPercent, n: s.countryCount }; })()")
        chk(f'store.world() = {{n: {WN}, of: {OF}, pct: {PCT}}}, countryCount = {N}', s['w'] == {'n': WN, 'of': OF, 'pct': PCT} and s['total'] == OF and s['n'] == N, s)
        chk('прежней store.worldPercent (из 250) нет', s['old'] == 'undefined', s['old'])

        # ——— «Страны»: шапка «11 стран · … · 5% мира»
        await tab(pg, 0)
        await until(pg, "/% мира|%мира/.test((document.querySelector('#stats')?.textContent || '').replace(/\\u00A0/g, ' '))", timeout=10000)
        try: await until(pg, f"document.querySelector('#stats .big .n')?.textContent === '{N}'", timeout=5000)   # число «набегает» 1,1 с
        except TimeoutError: pass
        st = await pg.evaluate("(() => { const s = document.querySelector('#stats'); return { n: s.querySelector('.big .n')?.textContent, u: s.querySelector('.big .u')?.textContent, facts: [...s.querySelectorAll('.facts > span')].map(e => e.textContent.replace(/\\u00A0/g, ' ')) }; })()")
        chk(f'«Страны»: шапка «{N} {pl(N, "страна", "страны", "стран")}» (Гренландия — в числе стран)', st['n'] == str(N) and st['u'] == pl(N, 'страна', 'страны', 'стран'), st)
        chk(f'«Страны»: «{PCT}% мира» (не «{OLD_PCT}%» из 250)', f'{PCT}%мира' in [x.replace(' ', '') for x in st['facts']], st)
        texts.append(await pg.evaluate(TXT)); await shot(pg, 'wd-countries.png')

        # ——— «Планы»: прибавка «+1% мира» (Гонконг, Макао, Пуэрто-Рико в «Хочу» — не прибавляют)
        await tab(pg, 2)
        await until(pg, "document.querySelector('#stats')?.classList.contains('plan')", timeout=10000)
        plus = await pg.evaluate("[...document.querySelectorAll('#stats .facts > span')].map(e => e.textContent.replace(/\\u00A0/g, ' '))")
        chk(f'«Планы»: «+{PLUS}% мира»', f'+{PLUS}%мира' in [x.replace(' ', '') for x in plus], plus)
        texts.append(await pg.evaluate(TXT)); await shot(pg, 'wd-plans.png')

        # ——— «Рекорды»
        await tab(pg, 3)
        await pg.wait_for_selector('#profile .set-head', state='visible')
        await pg.click('#profile .prof-records')
        await pg.wait_for_selector('#profile .dv-top', state='visible')
        await until(pg, f"document.querySelector('#profile .dv-top .dv-hd-big .n')?.textContent === '{N}'", timeout=5000)
        await until(pg, "(() => { const i = document.querySelector('#profile .dv-top .dv-hd-bar i'); return i && i.getAnimations().every(a => a.playState === 'finished'); })()", timeout=5000)
        r = await pg.evaluate("""(() => { const q = (s, r = document) => r.querySelector(s), T = e => e ? e.textContent.replace(/\\u00A0/g, ' ').trim() : null, top = q('#profile .dv-top');
          const bar = q('.dv-hd-bar', top).getBoundingClientRect(), fill = q('.dv-hd-bar i', top).getBoundingClientRect();
          const caps = [...document.querySelectorAll('#profile .dv-m')].find(m => T(q('.k', m)) === 'Столицы');
          return { sub: T(q('.dv-hd-sub', top)), lab: top.getAttribute('aria-label').replace(/\\u00A0/g, ' '), ring: q('#profile .dv-ring')?.getAttribute('aria-label'),
            ringN: T(q('#profile .dv-ring .in .n')), cap: T(q('#profile .dv-world .dv-cap')), caps: caps ? T(q('.v', caps)) : null, barW: bar.width, fillW: fill.width }; })()""")
        want_sub = f'{WN} из {OF} — это {PCT}% мира'
        chk(f'«Рекорды»: «{want_sub}» под «{N} стран»', r['sub'] == want_sub, r)
        want_lab = f'Итоги: {N} {pl(N, "страна", "страны", "стран")}, {WN} из {OF}, {PCT}% мира'
        chk(f'«Рекорды», диктор: «{want_lab}»', r['lab'] == want_lab, r['lab'])
        chk(f'«Рекорды», кольцо «Мир»: «{PCT}%», подпись «{WN} из {OF} стран», диктор «{PCT}% мира»', r['ringN'] == f'{PCT}%' and r['cap'] == f'{WN} из {OF} стран' and r['ring'] == f'{PCT}% мира', r)
        chk(f'«Рекорды»: «Столицы {len(CAPS)} из {OF}» ({", ".join(CAPS)}; Нуук и Доха — нет)', r['caps'] == f'{len(CAPS)} из {OF}', r['caps'])
        exp_w = r['barW'] * max(1.5, min(100, PCT)) / 100
        chk(f'«Рекорды»: полоса доли мира {r["fillW"]:.1f} px ≈ {PCT}% от {r["barW"]:.0f}', r['barW'] > 100 and abs(r['fillW'] - exp_w) < max(3, r['barW'] * 0.012), (r, exp_w))
        texts.append(await pg.evaluate(TXT)); await shot(pg, 'wd-records.png')
        await pg.evaluate("document.querySelector('#profile .dv-world')?.scrollIntoView({ block: 'center' })")
        await shot(pg, 'wd-records-world.png')

        # ——— «Поделиться паспортом»: картинка — «5%»
        await pg.evaluate("document.querySelector('#profile .sub-head button')?.click()")
        await pg.wait_for_selector('#profile .prof-share', state='visible')
        await pg.evaluate("window.__ft = []; window.__ftOn = true")
        await pg.click('#profile .prof-share')
        await until(pg, "!!document.querySelector('.pass .share-prev canvas')", timeout=20000)
        drawn = [x.strip() for x in await pg.evaluate("window.__ft")]
        await pg.evaluate("window.__ftOn = false")
        chk(f'паспорт (картинка): «{PCT}%» мира', f'{PCT}%' in drawn and f'{OLD_PCT}%' not in drawn, [x for x in drawn if '%' in x])
        texts.append(await pg.evaluate(TXT)); await shot(pg, 'wd-passport.png')
        await pg.keyboard.press('Escape')
        await until(pg, "!document.querySelector('.pass .share-prev canvas')", timeout=5000)

        # ——— «Итоги года»: «% мира» там нет — и «из 250» тоже
        await pg.wait_for_selector('#profile .prof-year', state='visible')
        await pg.evaluate("window.__ft = []; window.__ftOn = true")
        await pg.click('#profile .prof-year')
        await until(pg, "!!document.querySelector('.yr-b .share-prev canvas')", timeout=20000)
        yd = NB(' '.join(await pg.evaluate("window.__ft")))
        await pg.evaluate("window.__ftOn = false")
        chk('«Итоги года»: на открытке нет «из 250» и «% мира»', 'из 250' not in yd and 'мира' not in yd, yd[:300])
        texts.append(await pg.evaluate(TXT)); await shot(pg, 'wd-year.png')

        allt = NB(' '.join(texts))
        chk('ни на одном экране нет «из 250» и «250 стран»', not re.search(r'из\s*250|250\s*стран', allt), re.findall(r'.{20}250.{20}', allt)[:3])
        chk('ошибок в консоли нет', not errs, errs[:3])
        await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_world_denom: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
