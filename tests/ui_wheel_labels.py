# W-109 (замечено на компьютере у Скандинавии): прокрутка колесом — движение, как щипок и перетаскивание. До правки обработчик
# колеса менял только globe.k, и каждый кадр прокрутки был «покоем»: geo10 заново подбирал кегль подписи страны, гасил её за 80 мс
# и после кадра без подписи брал самый крупный кегль — «Норвегия» мигала и скакала размером.
# Проверяется на 390×844 @2, синтетика tests/fixtures/flicker.json (Норвегия, Швеция, Финляндия и др. — свои), камера 12° в. д., 62° с. ш.:
#  1) медленная прокрутка колесом (WheelEvent, щелчок ×1,009 каждые 3 кадра rAF): k 6,5 → 9,5 и k 17 → 9;
#     по отрисовке (перехват fillText в кэш-холст подписи и drawImage этой картинки на холст шара): во время прокрутки
#     (и 200 мс после последнего щелчка) подпись «Норвегия» не пропадает, пока её точка на экране, и меняет размер не больше 1 раза;
#     после прокрутки — не больше одной перекладки (смены размера) за 1,5 с;
#  2) после прокрутки кадры перестают рисоваться (шар засыпает, перерисовка не зациклилась);
#  3) ошибок страницы нет.
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_wheel_labels.py
import asyncio, json, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000'))
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
DATA = json.load(open(os.path.join(ROOT, 'tests/fixtures/flicker.json'), encoding='utf8'))['data']
W, H, DPR = 390, 844, 2
LON, LAT = 12.0, 62.0
WORD = 'Норвег'
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if info == '' else f'  [{str(info)[:400]}]'), flush=True)
INIT = """(() => { if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', %s); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
  localStorage.removeItem('world-globe-skin'); })()""" % json.dumps(json.dumps(DATA, ensure_ascii=False))
# подпись рисуется картинкой (haloText): текст пишется fillText в холст вне документа, потом drawImage на холст шара
HOOK = """(() => { const P = CanvasRenderingContext2D.prototype, ft = P.fillText, di = P.drawImage;
  window.__L = []; window.__fr = 0;
  P.fillText = function (t) { try { if (this.canvas && !this.canvas.isConnected) this.canvas.__txt = String(t); else if (String(t).includes('%s')) window.__L.push({ f: window.__fr, w: -1, a: this.globalAlpha }); } catch (e) {} return ft.apply(this, arguments); };
  P.drawImage = function (img, x, y, w, h) { try { if (img && img.__txt && img.__txt.includes('%s') && window._dbg && this.canvas === window._dbg.globe.canvas) window.__L.push({ f: window.__fr, w, a: this.globalAlpha }); } catch (e) {} return di.apply(this, arguments); };
})();""" % (WORD, WORD)
# каждый кадр шара: номер, время, k и видна ли точка подписи Норвегии (detail.countries id 578, _anc) в кадре
WRAP = """() => { const g = _dbg.globe, r0 = g.render; window.__C = [];
  g.render = function (...a) { window.__fr++; const res = r0.apply(this, a);
    const c = (g.detail.countries || []).find(c => c.id === '578'), an = c && c._anc; let on = false;
    if (an && !an.bad) { const q = g.project(an.lon, an.lat); on = !!q.visible && q.x > 20 && q.x < g.w - 20 && q.y > 20 && q.y < g.h - 110; }
    window.__C.push({ f: window.__fr, t: performance.now(), k: g.k, on }); return res; }; }"""
WHEEL = """async ([n, dy, gap]) => { const cv = document.getElementById('globe'), g = _dbg.globe; const frame = () => new Promise(r => requestAnimationFrame(r));
  window.__L.length = 0; window.__C.length = 0; let tLast = 0;
  for (let i = 0; i < n; i++) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0, clientX: g.cx, clientY: g.cy, bubbles: true, cancelable: true })); tLast = performance.now(); for (let j = 0; j < gap; j++) await frame(); }
  const t0 = performance.now(); while (performance.now() - t0 < 1500) await frame();
  return { tLast, k: g.k, C: window.__C.slice(), L: window.__L.slice() }; }"""
READY = "(() => { const F = window._fields; let l = F.jobs.length; for (const m of [F.blocks, F.blocks2]) for (const x of m.values()) if (x.loading || x.busy) l++; return l === 0; })()"

async def until(pg, expr, timeout=60000, step=100):
    for _ in range(max(1, timeout // step)):
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        await asyncio.sleep(step / 1000)
    return False

async def view(pg, k):
    await pg.evaluate(f"() => {{ const d = window._dbg, g = d.globe; d.ui.touched = true; g.lon0 = {LON}; g.lat0 = {LAT}; g.k = {k}; g.dirty = true; }}")
    for pause in (1.2, 0.6):
        await asyncio.sleep(0.4); await until(pg, READY, 60000)
        await pg.evaluate("() => { window._dbg.globe.dirty = true; }")
        await until(pg, '!window._dbg.globe.dirty', 15000); await asyncio.sleep(pause)

def analyse(name, R):
    by = {}
    for e in R['L']:
        if e['w'] > 0: by.setdefault(e['f'], []).append(e)
    rows = []
    for c in R['C']:
        es = by.get(c['f'], [])
        e = max(es, key=lambda e: e['a']) if es else None
        rows.append(dict(f=c['f'], t=c['t'], k=round(c['k'], 3), on=c['on'], w=e and round(e['w'], 1), a=e and round(e['a'], 3)))
    tEnd = R['tLast'] + 200   # прокрутка — пока идут щелчки и 200 мс после последнего
    gone, sizes, sizes_after = [], [], []
    for i in range(1, len(rows)):
        p, r = rows[i - 1], rows[i]
        during = r['t'] <= tEnd
        if p['w'] is not None and r['w'] is None and r['on'] and during: gone.append((r['f'], r['k']))
        if p['w'] is not None and r['w'] is not None and abs(p['w'] - r['w']) > 0.5: (sizes if during else sizes_after).append((r['f'], r['k'], p['w'], r['w']))
    shown = sum(r['w'] is not None for r in rows if r['t'] <= tEnd); nd = sum(1 for r in rows if r['t'] <= tEnd)
    print(f'  {name}: кадров прокрутки {nd}, с подписью {shown}; k {rows[0]["k"] if rows else "-"} → {R["k"]:.2f}', flush=True)
    chk(f'{name}: подпись «Норвегия» нарисована во время прокрутки', shown >= nd * 0.5 and nd > 10, (shown, nd))
    chk(f'{name}: подпись не пропадает во время прокрутки (0)', not gone, gone[:8])
    chk(f'{name}: размер подписи во время прокрутки меняется не больше 1 раза', len(sizes) <= 1, sizes[:8])
    chk(f'{name}: после прокрутки — не больше одной перекладки', len(sizes_after) <= 1, sizes_after[:8])

async def main():
    async with async_playwright() as p:
        exe = os.environ.get('CHROME_PATH')
        b = await launch(p, **({'executable_path': exe} if exe else {}), args=['--use-gl=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        try:
            ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR)
            await ctx.route(lambda u: not u.startswith(f'http://localhost:{PORT}'), lambda r: r.abort())
            await ctx.add_init_script(HOOK); await ctx.add_init_script(INIT)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(f'http://localhost:{PORT}/index.html?intro=0')
            v = await pg.evaluate("fetch('js/app.js').then(r => r.text()).then(t => (t.match(/^const VERSION = '(\\d+)';/m) || [])[1])")
            chk(f'версия страницы — {VERSION} (js/app.js)', v == VERSION, v)
            ok = await until(pg, "window._fields && window._fields.ready && window._fields.lastG && window._fields.tBase && _dbg.globe.detail", 120000)
            ok = ok and await until(pg, "window.worldStarted === true && !document.body.classList.contains('intro')", 30000)
            chk('приложение готово', ok)
            if not ok: return
            await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
            await pg.evaluate(WRAP)
            # 1) k 6,5 → 9,5: 42 щелчка по ×1,009; 2) k 17 → 9: 71 щелчок по ×0,991
            for name, k0, n, dy in (('колесо 6,5 → 9,5', 6.5, 42, -6), ('колесо 17 → 9', 17, 71, 6)):
                await view(pg, k0)
                R = await pg.evaluate(WHEEL, [n, dy, 3])
                analyse(name, R)
                # 2) шар засыпает: после прокрутки (и догрузки полей и подробных контуров — они ещё будят кадры) в течение 8 с
                #    находится секунда, в которую нарисовано не больше 2 кадров; зацикленная перерисовка такой секунды не даёт
                await until(pg, READY, 60000); fr = []
                for _ in range(8):
                    n0 = await pg.evaluate("_dbg.globe._nR || 0"); await asyncio.sleep(1.0); fr.append(await pg.evaluate("_dbg.globe._nR || 0") - n0)
                    if fr[-1] <= 2: break
                chk(f'{name}: после прокрутки кадры перестают рисоваться (шар спит)', fr[-1] <= 2, fr)
            chk('ошибок страницы нет', not errs, errs[:3])
        finally:
            await b.close()

if __name__ == '__main__':
    asyncio.run(main())
    print(f'итог: {sum(RES)}/{len(RES)}', flush=True)
    sys.exit(0 if RES and all(RES) else 1)
