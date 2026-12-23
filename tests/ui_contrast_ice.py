# v321 (Роман: «Контраст «% мира» над белыми льдами… поднять до 4,5:1 лёгкой тенью или подложкой под цифрой, внешне почти
# незаметно»; свод 5.1 п. 19): шапка «Стран» — «N стран», «N городов, N% мира, N континентов» — над льдом Гренландии.
# Где шапка вообще ложится на шар: шторка «Стран» поднята (шар выше) и шар приближен до k ≈ 1,6 (дальше шапка прячется — zoom-hide).
# Антарктида под шапку не попадает: север у шара всегда сверху, на k ≤ 1,6 под шапкой не южнее ≈ −40° — её сцены нет.
# Сценарий ставит шар так, чтобы под «N% мира» лежал лёд, и меряет контраст по пикселям, без догадок про стиль:
#   A — кадр как есть; B — тот же кадр, но буквы прозрачные (тень остаётся); C — шапки нет (голый фон).
#   Пиксели букв — где A отличается от B. Фон буквы — пиксели B в буквах и в кольце 2 pt вокруг (что глаз видит прямо за штрихами
#   и рядом с ними, вместе с тенью). Контраст по WCAG: (L_светлого + 0,05) / (L_тёмного + 0,05), L текста — из вычисленного цвета.
#   Порог 4,5:1 — к светлым 10 % этого фона (90-й перцентиль яркости), строже медианы: лёд под буквой неоднородный, и читать
#   мешают как раз самые светлые места. Медиана печатается для справки.
#   Над тёмным океаном — тень почти не видна: фон вокруг букв темнеет не больше чем на 0,02 по яркости L (B против C).
# Два экрана: 430×932 с вырезом сверху 59 pt (как у iPhone Pro Max на экране «Домой»: шапка ниже, затемнение под ней слабее) и 390×844.
# swiftshader рисует шар одинаково от запуска к запуску, анимация шара остановлена («уменьшение движения» + ui.touched) —
# замер устойчив; запас до порога печатается. Данные — синтетические tests/fixtures/trips_main.json.
# Снимки: SHOTS=<папка> (A/B/C и весь экран каждой сцены), SHOTS_TAG=<приставка к именам>.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_contrast_ice.py  — или весь набор: sh tests/run.sh
import asyncio, io, json, os, re, sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
OUT = os.environ.get('SHOTS')
TAG = os.environ.get('SHOTS_TAG', '')
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
data = json.load(open(os.path.join(ROOT, 'tests/fixtures/trips_main.json'), encoding='utf8'))['data']
K = 1.58          # шапка видна до k 1,6 (app.js updateChrome: hideTop = k > 1.6); затемнение под шапкой — с k 1,25
NEED = 4.5
# точки льда Гренландии под «% мира»: у края шара самая северная видимая широта зависит от экрана (на 430×932 с вырезом — ≈ 70,7°)
# W-166: с v348 шар по умолчанию — «Чёрный» (программа SK, свет сверху слева), и лёд у прежних точек 430×932 (−42°, 70°) и (−38°, 67°)
# стал тёмным (голый фон L 0,088 и 0,042) — сцена перестала быть «светлым льдом». Перебор Гренландии на 430×932 (60–72° с.ш., −60…−18°):
# самый светлый лёд, который вообще ложится под «% мира», — (−48°, 69°) L ≈ 0,23 и (−42°, 69°) L ≈ 0,21; их и берём (у «Синего» там же
# L ≈ 0,22 / 0,21). Порог 4,5:1 и проверка «сцена — светлый лёд» прежние.
ICE = {430: [(-48, 69), (-42, 69)], 390: [(-42, 72), (-40, 77)]}
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();""" % json.dumps(json.dumps(data, ensure_ascii=False))

async def until(pg, expr, timeout=10000, step=100):
    # CSP приложения запрещает eval — wait_for_function не годится
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:120])

# слова шапки: число, «стран», каждый факт («18 городов», «5% мира», «5 континентов») — рамки в CSS-пикселях, цвет и тень
WORDS = """(() => { const r = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const out = []; const st = document.querySelector('#stats');
  const add = (e, c) => out.push({ t: e.textContent, r: r(e), c: getComputedStyle(c).color, sh: getComputedStyle(e).textShadow });
  const n = st.querySelector('.big .n'), u = st.querySelector('.big .u');
  if (n) add(n, n); if (u) add(u, u);
  for (const s of st.querySelectorAll('.facts > span')) add(s, s.querySelector('b') || s);
  return out; })()"""
# поставить точку экрана (x, y) на (lon, lat): при данном lat0 долгота точки сдвигается вместе с lon0 — её ставим сразу;
# lat0 — перебором с шагом 0,25° (у края шара обратная проекция сильно нелинейна, итерации расходятся)
AIM = """([x, y, lon, lat, k]) => { const g = window._dbg.globe; g.k = k; let best = null;
  const put = (la0) => { g.lat0 = la0; g.lon0 = 0; g.frame(); let q = g.invert(x, y); if (!q) return null;
    g.lon0 = lon - q[0]; g.frame(); q = g.invert(x, y); return q; };
  for (let la0 = -89; la0 <= 89; la0 += 0.25) { const q = put(la0); if (q && (!best || Math.abs(q[1] - lat) < best[0])) best = [Math.abs(q[1] - lat), la0]; }
  if (!best) return null;
  const q = put(best[1]); g.dirty = true; return q && [q[0], q[1], g.lon0, g.lat0, g.k]; }"""

def lum(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
def css_rgb(s):
    return [float(v) for v in re.findall(r'[\d.]+', s)[:3]]
def dilate(m, r):
    o = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o
def measure(A, B, C, word, dpr):
    x0, y0, x1, y1 = [int(round(v * dpr)) for v in word['r']]
    p = int(3 * dpr); x0, y0, x1, y1 = max(0, x0 - p), max(0, y0 - p), x1 + p, y1 + p
    a, b, c = A[y0:y1, x0:x1, :3].astype(int), B[y0:y1, x0:x1, :3].astype(int), C[y0:y1, x0:x1, :3].astype(int)
    glyph = np.abs(a - b).max(axis=2) > 60
    if glyph.sum() < 20: return None
    ring = dilate(glyph, int(2 * dpr))
    lt = float(lum(css_rgb(word['c'])))
    lb, lc = lum(b)[ring], lum(c)[ring]
    cr = lambda l: (max(lt, l) + 0.05) / (min(lt, l) + 0.05)
    return {'cr': cr(float(np.median(lb))), 'cr90': cr(float(np.percentile(lb, 90))), 'raw90': cr(float(np.percentile(lc, 90))),
            'lb': float(np.median(lb)), 'lc': float(np.median(lc))}

async def grab(pg, clip):
    return np.array(Image.open(io.BytesIO(await pg.screenshot(clip=clip))).convert('RGB'))
async def scene(pg, name, lon, lat, dpr):
    words = await pg.evaluate(WORDS)
    pw = next(w for w in words if 'мира' in w['t'])
    tx, ty = (pw['r'][0] + pw['r'][2]) / 2, (pw['r'][1] + pw['r'][3]) / 2
    got = await pg.evaluate(AIM, [tx, ty, lon, lat, K])
    await until(pg, '!window._dbg.globe.dirty', timeout=10000)
    tb = "document.querySelector('#topbar')"
    await until(pg, f"{tb}.classList.contains('zoomed') && !{tb}.classList.contains('zoom-hide') && getComputedStyle({tb}, '::before').opacity === '1' && getComputedStyle({tb}).opacity === '1'", timeout=5000)
    await asyncio.sleep(0.6)
    # рамки и цвет слов — заново, прямо перед снимком, и только когда буквы непрозрачные (после прошлой сцены)
    await until(pg, "[...document.querySelectorAll('#stats .n, #stats .u, #stats .facts b')].every(e => { const c = getComputedStyle(e).color; return !/rgba\\(.*,\\s*0(\\.\\d+)?\\)$/.test(c) && c !== 'transparent'; })", timeout=5000)
    words = await pg.evaluate(WORDS)
    vw = await pg.evaluate('innerWidth')
    clip = {'x': 0, 'y': 0, 'width': vw, 'height': int(max(w['r'][3] for w in words)) + 24}
    A = await grab(pg, clip)
    # B: буквы прозрачные (тень остаётся); запятые — тоже (их цвет — --ink-3)
    await pg.evaluate("""(() => { const st = document.querySelector('#stats'); st.style.setProperty('--ink-3', 'transparent');
      for (const e of [st, ...st.querySelectorAll('*')]) e.style.setProperty('color', 'transparent', 'important'); })()""")
    await asyncio.sleep(0.15)
    B = await grab(pg, clip)
    await pg.evaluate("document.querySelector('#stats').style.setProperty('visibility', 'hidden')")
    await asyncio.sleep(0.15)
    C = await grab(pg, clip)
    await pg.evaluate("""(() => { const st = document.querySelector('#stats'); st.style.removeProperty('visibility'); st.style.removeProperty('--ink-3');
      for (const e of [st, ...st.querySelectorAll('*')]) e.style.removeProperty('color'); })()""")
    if OUT:
        for nm, im in (('A', A), ('B-no-text', B), ('C-no-header', C)): Image.fromarray(im).save(os.path.join(OUT, f'{TAG}{name}-{nm}.png'))
        await pg.screenshot(path=os.path.join(OUT, f'{TAG}{name}-full.png'))
    return got, words, {w['t']: measure(A, B, C, w, dpr) for w in words}

async def run(p, W, H, sat):
    P = f'{W}×{H}' + (f', вырез {sat}' if sat else '') + ': '
    exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    dpr = 2
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=dpr, has_touch=True, is_mobile=True, reduced_motion='reduce')
    await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    await pg.goto(f'http://localhost:{PORT}/?intro=S')
    await until(pg, "(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4", timeout=30000)
    # W-166: body.intro снимается до финального кадра. Не нажимать вкладки,
    # пока runIntro ещё может перезаписать snap и раскладку.
    await until(pg, "!document.body.classList.contains('intro') && !document.getElementById('splash') && !window._dbg.sheet.animating", timeout=20000)
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
    await pg.wait_for_selector('#profile .set-foot .v', state='attached')
    ver = await pg.evaluate("(document.querySelector('#profile .set-foot .v')?.textContent || '').replace(/\\u00A0/g, ' ').trim()")
    chk(P + f'версия на экране — {VERSION} (js/app.js)', ver == f'Travel Lights, версия {VERSION}', ver)
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
    await until(pg, "/мира/.test(document.querySelector('#stats')?.textContent || '')", timeout=10000)
    if sat:   # вырез сверху (env(safe-area-inset-top) у приложения на экране «Домой») — через ту же переменную --sat
        y0 = await pg.evaluate("document.querySelector('#stats').getBoundingClientRect().top")
        await pg.evaluate(f"document.documentElement.style.setProperty('--sat', '{sat}px'); dispatchEvent(new Event('resize'))")
        await until(pg, f"document.querySelector('#stats').getBoundingClientRect().top >= {y0 + sat / 2}", timeout=5000)
    # шторка «Стран» поднята (повторное касание вкладки) — шар выше, и при приближении шапка ложится на него
    cy0 = await pg.evaluate('window._dbg.globe.cy')
    await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
    await until(pg, f'window._dbg.globe.cy < {cy0} - 50', timeout=5000)
    await pg.evaluate('window._dbg.ui.touched = true')
    await until(pg, '!!window._dbg.earth', timeout=20000)
    await asyncio.sleep(1.5)

    # тень одна на всю шапку: число, «стран» и факты — одинаково
    sh = {w['sh'] for w in await pg.evaluate(WORDS)}
    chk(P + 'тень у всех слов шапки одна', len(sh) == 1 and 'none' not in sh, sh)
    ice_l = []
    for name, lon, lat, ice in (*[(f'greenland{lo}-{la}', lo, la, True) for lo, la in ICE[W]], ('ocean', -35, 5, False)):
        nm = f'{W}x{H}-{name}'
        got, words, m = await scene(pg, nm, lon, lat, dpr)
        chk(P + f'{name}: под «% мира» — точка ({lon}°, {lat}°)', got and abs(((got[0] - lon) % 360 + 540) % 360 - 180) < 1.5 and abs(got[1] - lat) < 1.5, got and [round(v, 2) for v in got])
        pct = next(k for k in m if 'мира' in k)
        for t, v in m.items():
            if v is None: print(f'     {name}: «{t}» — букв не нашли'); continue
            print(f'     {name}: «{t}»: к светлым 10 % фона {v["cr90"]:.2f}:1 (медиана {v["cr"]:.2f}:1); голый фон L={v["lc"]:.3f} '
                  f'(без тени и затемнения к светлым 10 %: {v["raw90"]:.2f}:1), с тенью L={v["lb"]:.3f}')
        v = m[pct]
        if ice:
            ice_l.append(v and v['lc'])
            chk(P + f'{name}: контраст «{pct}» ≥ {NEED}:1 к светлым 10 % фона', v and v['cr90'] >= NEED, v and round(v['cr90'], 2))
            # остальные слова шапки, которые тоже лежат на светлом шаре (голый фон L ≥ 0,1), — тот же порог
            for t, w in m.items():
                if t != pct and w and w['lc'] >= 0.1: chk(P + f'{name}: контраст «{t}» (тоже на шаре) ≥ {NEED}:1', w['cr90'] >= NEED, round(w['cr90'], 2))
        else:
            chk(P + f'{name}: над тёмным океаном контраст «{pct}» ≥ {NEED}:1', v and v['cr90'] >= NEED, v and round(v['cr90'], 2))
            dl = max(w['lc'] - w['lb'] for w in m.values() if w)
            chk(P + f'{name}: тень почти не видна — фон вокруг букв темнеет не больше чем на 0,02 L', dl <= 0.02, round(dl, 4))
    # сцена честная: под «% мира» действительно светлый лёд (голый фон заметно светлее ночи)
    chk(P + 'под «% мира» в сценах льда — светлый лёд (голый фон L ≥ 0,1 хотя бы в одной; ночь ≈ 0,002)', any(l and l >= 0.1 for l in ice_l), [l and round(l, 3) for l in ice_l])
    chk(P + 'ошибок в консоли нет', not errs, errs[:3])
    await b.close()

async def main():
    async with async_playwright() as p:
        for W, H, sat in [(430, 932, 59), (390, 844, 0)]:
            await run(p, W, H, sat)
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_contrast_ice: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
if __name__ == '__main__': asyncio.run(main())
