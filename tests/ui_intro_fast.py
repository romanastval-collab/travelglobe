# W-199 (Роман 20.12: «заставка в новом приложении очень долго едет и с какими то странным глобусами»). Заставка Orbit, 393×852:
# 1) Пустое приложение (первый запуск, данных нет), кэш прогрет: от «go» до конца заставки ≤ 2,5 с (было 3,5: шар вырастал за 2,3 с,
#    потом 1,2 с ничего не происходило — часы ждали дуг, которых нет), от открытия страницы до главного экрана ≤ 3,3 с;
#    главный экран — шторка «Где вы уже были?» видна целиком, заставки нет.
# 2) С поездками (синтетика tests/fixtures/trips_main.json) часы прежние (v339, Роман: дуги 1,4 с): от «go» до конца 3,0–4,2 с.
# 3) Поля шара опоздали (основа img/fv4/base.webp приходит через 3,5 с, как на медленной сети в Safari): ни в одном кадре нет
#    «контурного» шара (тёмно-синий запасной вид globe.js с контурами стран — снимок Романа IMG_4750): пока поля не готовы, в круге
#    шара нет ни заливки #0A1022, ни светлых линий; после их прихода шар проявляется своим глобусом (покров и ореол сняты,
#    холст полей виден). Кадры — снимки каждые ~100 мс, пока поля не готовы.
# 4) Глобус с первого видимого кадра — выбранный: по умолчанию «Чёрный» (F.skinNow = 'g'), сохранённый «Синий» — 'b' с первого кадра.
# 5) Основа полей подвешена (запрос не отвечает и не падает; приёмка W-199): не позже конца заставки + 2,5 с покров снят, пины и дуги
#    видны, в круге шара запасной вид (не пусто); ответ отпустили — настоящий шар проявляется плавно (промежуточные кадры), без подмены.
# Снимки (если задан OUT): intro-fast-<сценарий>-<мс>.png. Как это на iPhone (сеть, Safari, время раскодирования) — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_intro_fast.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
OUT = os.environ.get('OUT')
VERSION = re.search(r"^const VERSION = '(\d+)'", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
EMPTY_GO_END = 2500    # мс: пустое приложение, от «go» до конца заставки
EMPTY_OPEN = 3300      # мс: пустое приложение, от открытия страницы до главного экрана (кэш прогрет)
DATA_GO_END = (3000, 4200)
CAP_SEEN = 2500        # мс: основа полей подвешена — от конца заставки до шара с пинами и дугами (предел покрова 2 с + запас)
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)
def init(data, extra=()):
    kv = [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1'], *extra]
    put = ("localStorage.setItem('moy-globus-data-v1', %s);" % json.dumps(json.dumps(data, ensure_ascii=False))) if data else ''
    return """(() => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); localStorage.clear(); %s
  for (const [k, v] of %s) localStorage.setItem(k, v); } } catch (e) { } })();""" % (put, json.dumps(kv))
MARK = "(n) => { const e = performance.getEntriesByName(n)[0]; return e ? Math.round(e.startTime) : null; }"
# главный экран: заставка кончилась (w-end), body без .intro, шторка и нижнее меню непрозрачны (где стоит шторка — проверка ниже)
MAIN = """(() => { const op = (id) => +getComputedStyle(document.getElementById(id)).opacity;
  return performance.getEntriesByName('w-end').length > 0 && !document.body.classList.contains('intro') && op('sheet') > 0.99 && op('tiles') > 0.99; })()"""
STATE = """(() => { const F = window._fields, d = window._dbg, g = d && d.globe, fc = document.getElementById('fields');
  return { t: Math.round(performance.now()), ready: !!(F && F.ready), ok: !!(F && F.ok), skin: F ? F.skinNow : null, R: g ? g.R : 0, cx: g ? g.cx : 0, cy: g ? g.cy : 0,
    cover: !!(g && g.introCover), halo: g ? g.haloK : null, fop: fc ? fc.style.opacity : null, fvis: fc ? +getComputedStyle(fc).opacity : 0,
    // видимая часть круга шара: ниже шапки и выше шторки и нижнего меню, если они уже проявились (их текст — не шар)
    y0: (() => { const e = document.getElementById('topbar'); return e && +getComputedStyle(e).opacity > 0.01 ? e.getBoundingClientRect().bottom : 0; })(),
    y1: Math.min(...['sheet', 'tiles'].map(id => { const e = document.getElementById(id); return e && +getComputedStyle(e).opacity > 0.01 ? e.getBoundingClientRect().top : innerHeight; })) }; })()"""

async def until(pg, expr, timeout=15000, step=50):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

def disc(png, s):
    # круг шара (0,9 R): доля пикселей цвета запасного шара #0A1022 (±8) и доля светлых (яркость > 30) — линии контуров, суша
    im = np.asarray(Image.open(io.BytesIO(png)).convert('RGB')).astype(np.int16)
    h, w, _ = im.shape; yy, xx = np.mgrid[0:h, 0:w]; R = s['R'] * 0.9
    m = ((xx - s['cx']) ** 2 + (yy - s['cy']) ** 2 < R * R) & (yy > s['y0'] + 2) & (yy < s['y1'] - 2)
    if R < 6 or m.sum() < 50: return None
    px = im[m]; navy = (np.abs(px - np.array([10, 16, 34])).max(axis=1) <= 8).mean()
    lum = 0.2126 * px[:, 0] + 0.7152 * px[:, 1] + 0.0722 * px[:, 2]
    return {'navy': round(float(navy), 3), 'light': round(float((lum > 30).mean()), 3), 'R': round(s['R'])}

async def main():
    async with async_playwright() as p:
        b = await launch(p, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        try:
            async def mk(data, extra=()):
                c = await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=1)
                await c.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); await c.add_init_script(init(data, extra)); return c
            # версия
            ctx = await mk(None); pg = await ctx.new_page(); await pg.goto(BASE)
            await until(pg, MAIN, 30000)
            sw =await pg.evaluate("fetch('sw.js').then(r => r.text()).then(t => (t.match(/world-v(\\d+)/) || [])[1])")
            chk(f'версия: js/app.js {VERSION} = sw.js {sw}', sw == VERSION, [VERSION, sw])
            # 1: пустое приложение, кэш прогрет (первая загрузка выше — прогрев), повторное открытие в новой вкладке того же контекста
            errs = []
            pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.close()
            await pg2.goto(BASE)
            ok = await until(pg2, MAIN, 30000, 25)
            t_main = await pg2.evaluate("Math.round(performance.now())")
            mk_ = await pg2.evaluate(f"(() => {{ const m = {MARK}; return {{ go: m('w-go'), end: m('w-end'), data: !!localStorage.getItem('moy-globus-data-v1'), v: (document.getElementById('splash') || {{ dataset: {{}} }}).dataset.v }}; }})()")
            d = (mk_['end'] or 0) - (mk_['go'] or 0)
            chk(f'пустое приложение: от «go» до конца заставки ≤ {EMPTY_GO_END} мс ({d} мс; было ≈ 3490)', ok and not mk_['data'] and 0 < d <= EMPTY_GO_END, mk_)
            chk(f'пустое приложение: от открытия до главного экрана ≤ {EMPTY_OPEN} мс ({t_main} мс, кэш прогрет)', ok and t_main <= EMPTY_OPEN, t_main)
            txt = await pg2.evaluate("(() => { const e = [...document.querySelectorAll('#sheet *')].find(x => x.children.length === 0 && /Где вы уже были/.test(x.textContent)); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; })()")
            chk('пустое приложение: на главном экране видна шторка «Где вы уже были?»', txt is not None and 0 < txt[0] < txt[2] - 60, txt)
            if OUT: await pg2.screenshot(path=os.path.join(OUT, 'intro-fast-empty-main.png'))
            chk('пустое приложение: pageerror — 0', not errs, errs)
            await ctx.close()
            # 2: с поездками — часы Orbit прежние
            ctx = await mk(DATA); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE); ok = await until(pg, MAIN, 30000)
            mk_ = await pg.evaluate(f"(() => {{ const m = {MARK}; return {{ go: m('w-go'), end: m('w-end') }}; }})()")
            d = (mk_['end'] or 0) - (mk_['go'] or 0)
            chk(f'с поездками: часы Orbit прежние — от «go» до конца {DATA_GO_END[0]}–{DATA_GO_END[1]} мс ({d} мс)', ok and DATA_GO_END[0] <= d <= DATA_GO_END[1], mk_)
            chk('с поездками: pageerror — 0', not errs, errs)
            await ctx.close()
            # 3–4: поля опоздали на 3,5 с — ни одного кадра контурного шара; глобус — выбранный с первого видимого кадра
            for tag, data, extra, want in (('пустое, «Чёрный»', None, (), 'g'), ('с поездками, «Синий»', DATA, (['world-globe-skin', 'b'],), 'b')):
                ctx = await mk(data, extra); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
                async def slow(r):
                    await asyncio.sleep(3.5); await r.continue_()
                await pg.route('**/img/fv4/base.webp', slow)
                await pg.goto(BASE)
                await until(pg, "window._dbg && window._dbg.globe", 20000, 20)
                bad, frames, skins, seen = [], 0, set(), False
                for _ in range(200):
                    s = await pg.evaluate(STATE)
                    if s['ready']: break
                    png = await pg.screenshot(type='png')
                    if (await pg.evaluate(STATE))['ready']: break   # поля пришли, пока снимался кадр — кадр уже не «до полей»
                    r = disc(png, s)
                    if r is not None:
                        frames += 1
                        if r['navy'] > 0.05 or r['light'] > 0.01: bad.append({**r, 't': s['t'], 'fop': s['fop'], 'cover': s['cover']})
                        if OUT and frames % 5 == 1: open(os.path.join(OUT, f"intro-fast-late-{want}-{s['t']:05d}.png"), 'wb').write(png)
                    await asyncio.sleep(0.05)
                chk(f'{tag}: поля опоздали — в {frames} кадрах до их прихода нет контурного шара (заливки #0A1022, светлых линий)', frames >= 5 and not bad, bad[:4])
                # после прихода полей шар проявляется, покров и ореол сняты; виден выбранный глобус
                ok = await until(pg, MAIN, 30000) and await until(pg, "window._fields.ready && !window._dbg.globe.introCover && window._dbg.globe.haloK == null && getComputedStyle(document.getElementById('fields')).opacity === '1'", 15000)
                s = await pg.evaluate(STATE)
                png = await pg.screenshot(type='png'); r = disc(png, s)
                chk(f'{tag}: поля пришли — шар проявился выбранным глобусом (skin {want}), покров и ореол сняты, в круге шара есть суша', ok and s['skin'] == want and r is not None and r['light'] > 0.05, [s, r])
                if OUT: open(os.path.join(OUT, f'intro-fast-late-{want}-after.png'), 'wb').write(png)
                chk(f'{tag}: pageerror — 0', not errs, errs)
                await ctx.close()
            # 5: основа полей подвешена (запрос не отвечает и не падает): не позже конца заставки + CAP_SEEN — покров снят, пины и дуги
            #    на месте, в круге шара запасной вид (не пусто); ответ отпустили — настоящий шар проявляется плавно (~0,4 с), не подменой
            ctx = await mk(DATA); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            rel = asyncio.Event()
            async def hang(r):
                await rel.wait()
                try: await r.continue_()
                except Exception: pass
            await pg.route('**/img/fv4/base.webp', hang)
            await pg.goto(BASE)
            ok = await until(pg, "performance.getEntriesByName('w-end').length > 0", 30000, 25)
            t_end = await pg.evaluate(f"({MARK})('w-end')")
            await until(pg, "window._dbg.globe.noPins === false && window._dbg.globe.arcA == null && !window._dbg.globe.introCover", CAP_SEEN + 1000, 25)
            await asyncio.sleep(0.3)   # холст шара перерисован после снятия покрова (снимок без паузы ловит прежний кадр)
            s = await pg.evaluate(STATE); g = await pg.evaluate("(() => { const g = window._dbg.globe; return { noPins: g.noPins, arcA: g.arcA, cover: !!g.introCover, cap: (performance.getEntriesByName('w-surf-cap')[0] || {}).startTime }; })()")
            png = await pg.screenshot(type='png'); r = disc(png, s)
            late = s['t'] - (t_end or 0)
            chk(f'основа подвешена: не позже конца заставки + {CAP_SEEN} мс покров снят, пины и дуги видны ({late} мс)',
                ok and not s['ready'] and not g['cover'] and g['noPins'] is False and g['arcA'] is None and late <= CAP_SEEN, [g, s, late])
            chk('основа подвешена: в круге шара запасной вид, не пусто', r is not None and r['navy'] > 0.3, r)
            if OUT: open(os.path.join(OUT, 'intro-fast-hang-fallback.png'), 'wb').write(png)
            # Фиксируем реальные изменения прозрачности в браузере (а не повторные Python-опросы
            # одного и того же значения). Декодирование на software GPU может занимать много времени;
            # срок ожидания входных данных не является порогом времени заставки/покрова выше.
            await pg.evaluate("""() => {
              const fc = document.getElementById('fields');
              const sample = () => {
                if (!window._fields.ready) return;
                const opacity = fc.style.opacity, a = window.__qaFade;
                if (!a.length || a[a.length-1] !== opacity) a.push(opacity);
              };
              window.__qaFade = [];
              const obs = new MutationObserver(sample); obs.observe(fc,{attributes:true,attributeFilter:['style']});
              window.__qaFadeStop = () => { sample(); obs.disconnect(); return window.__qaFade; };
            }""")
            rel.set()
            try:
                finished = await asyncio.wait_for(until(pg, "window._fields.ready && !window._dbg.globe.introCover && document.getElementById('fields').style.opacity === ''", 120000, 100), timeout=120)
            except asyncio.TimeoutError:
                finished = False
            ops = await pg.evaluate("window.__qaFadeStop()")
            mid = [o for o in ops if o not in ('', '0') and 0 < float(o) < 1]
            s = await pg.evaluate(STATE); png = await pg.screenshot(type='png'); r = disc(png, s)
            chk(f'основа подвешена: ответ отпустили — шар проявился плавно (промежуточных кадров {len(mid)}), холст полей виден, покров снят',
                finished and ops and ops[-1] == '' and len(mid) >= 2 and s['fvis'] > 0.99 and not s['cover'] and r is not None and r['light'] > 0.05, [ops[:12], s, r])
            if OUT: open(os.path.join(OUT, 'intro-fast-hang-after.png'), 'wb').write(png)
            chk('основа подвешена: pageerror — 0', not errs, errs)
            await ctx.close()
            # 4: первый видимый кадр шара (поля вовремя) — уже выбранный глобус
            for want, extra in (('g', ()), ('b', (['world-globe-skin', 'b'],))):
                ctx = await mk(DATA, extra); pg = await ctx.new_page(); await pg.goto(BASE)
                first = None
                for _ in range(400):
                    s = await pg.evaluate(STATE)
                    if s['fvis'] > 0.01 and s['R'] > 3: first = s; break
                    await asyncio.sleep(0.01)
                chk(f'первый видимый кадр шара — выбранный глобус ({want}), поля готовы', first is not None and first['skin'] == want and first['ready'], first)
                await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_intro_fast: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
