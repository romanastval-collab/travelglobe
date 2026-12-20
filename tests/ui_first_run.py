# v322 (Роман 19.12: «3 А» — одно окно вместо двух): после первого города новичок во вкладке браузера видит тост «Добавлено»
# и окно «Пара вопросов» со строкой «Домой» внизу; отдельной плашки «Добавьте Travel Lights на экран «Домой»» после окна больше нет.
# Чистый старт (пустые localStorage и IndexedDB), iPhone (Safari во вкладке, не с экрана «Домой»), 375×667:
#  1) первый город — штатное сохранение поездки (commitVisit: тост «Добавлено», затем maybeFirstRun) — окно «Пара вопросов»
#     открывается само (через ~4 с);
#  2) в окне внизу видна строка про «Домой» и риск стирания (по отрисовке: в экране, не перекрыта); окно без прокрутки —
#     «Пропустить», «Готово» и строка видны на 375×667 и на 320×568;
#  3) «Пропустить» — в течение 15 с плашка «Домой» не появляется;
#  4) итог: после первого города не больше 2 сообщений (тост + окно).
# Как это выглядит в Safari на iPhone (шрифт, значок «Поделиться») — «нужен iPhone».
# Запуск (сервер уже поднят в корне репозитория): PORT=8907 python3 tests/ui_first_run.py  — или весь набор: sh tests/run.sh
import asyncio, os, re, sys
sys.dont_write_bytecode = True
from playwright.async_api import async_playwright
from _browser import launch   # W-166: запасной путь к Chromium в облаке

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('PORT', '8000')); BASE = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", open(os.path.join(ROOT, 'js/app.js'), encoding='utf8').read(), re.M).group(1)
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
RES = []
def chk(name, ok, info=''):
    RES.append(bool(ok)); print(('OK   ' if ok else 'FAIL ') + name + ('' if ok or info == '' else f'  [{str(info)[:400]}]'), flush=True)

# журнал сообщений: каждый показ тоста (#toast получил .show) и каждое новое окно в #modals — с текстом и временем
LOG = """(() => { window.__msgs = []; const nb = (s) => (s || '').replace(/\\u00A0/g, ' ').replace(/\\s+/g, ' ').trim();
  const go = () => { const t = document.getElementById('toast'), m = document.getElementById('modals'); if (!t || !m) return setTimeout(go, 50);
    let was = t.classList.contains('show');
    new MutationObserver(() => { const on = t.classList.contains('show'); if (on && !was) window.__msgs.push({ k: 'toast', cls: t.className, t: nb(t.textContent).slice(0, 160), at: Date.now() }); was = on; })
      .observe(t, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
    new MutationObserver((ms) => { for (const r of ms) for (const n of r.addedNodes) if (n.nodeType === 1) window.__msgs.push({ k: 'modal', cls: n.className, t: nb(n.textContent).slice(0, 160), at: Date.now() }); })
      .observe(m, { childList: true }); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go(); })();"""
READY = "window.worldStarted === true && window._dbg && !document.body.classList.contains('intro')"
FR = "document.querySelector('#modals .modal.first-run.show') || document.querySelector('#modals .modal.first-run')"
# что видно в окне: кнопки шапки и строка «Домой» целиком в экране и не перекрыты, у содержимого нет прокрутки
VIS = """(() => { const m = %s; if (!m) return null; const W = innerWidth, H = innerHeight;
  const seen = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.top < 0 || r.left < 0 || r.bottom > H + 0.5 || r.right > W + 0.5) return false;
    const x = Math.min(r.right - 2, r.left + r.width / 2), y = r.top + Math.min(r.height / 2, 8), hit = document.elementFromPoint(x, y); return !!hit && (hit === e || e.contains(hit)); };
  const line = m.querySelector('.fr-install'), skip = m.querySelector('.mh button.x:not(.r)'), done = m.querySelector('.mh .x.r');
  const sc = [...m.querySelectorAll('.panel, .panel *')].filter(e => { const s = getComputedStyle(e).overflowY; return (s === 'auto' || s === 'scroll') && e.scrollHeight > e.clientHeight + 1; })
    .map(e => e.className + ' ' + e.scrollHeight + '>' + e.clientHeight);
  return { line: seen(line), text: line ? line.textContent.replace(/\\u00A0/g, ' ') : null, share: !!(line && line.querySelector('.ic svg')),
    skip: seen(skip), skipT: skip && skip.textContent, done: seen(done), doneT: done && done.textContent, scroll: sc,
    bottom: line ? Math.round(line.getBoundingClientRect().bottom) : null, H }; })()""" % FR

async def until(pg, expr, timeout=15000, step=100):
    for _ in range(max(1, timeout // step)):
        try:
            if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"): return True
        except Exception: pass
        await asyncio.sleep(step / 1000)
    return False

OUT = os.environ.get('SHOTS')
async def main():
    async with async_playwright() as p:
        exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
        b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        try:
            # новый контекст — пустые localStorage и IndexedDB (чистый старт)
            ctx = await b.new_context(viewport={'width': 375, 'height': 667}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA)
            await ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
            await ctx.add_init_script(LOG)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(BASE + '?intro=S')
            chk('Travel Lights запустилось с чистого листа', await until(pg, READY, 40000))
            app = await pg.evaluate("fetch('js/app.js', { cache: 'no-store' }).then(r => r.text()).then(t => (t.match(/const VERSION = '(\\d+)'/) || [])[1])")
            chk(f'страница версии {VERSION}', app == VERSION, app)
            st = await pg.evaluate("({ n: window._dbg.store.all.length, ls: Object.keys(localStorage).filter(k => /install|ask-skip/.test(k)), sa: matchMedia('(display-mode: standalone)').matches })")
            chk('чистый старт: стран нет, отметок «Домой» и «Пропустить» нет, открыто во вкладке', st['n'] == 0 and not st['ls'] and not st['sa'], st)
            # заставка и её сообщения позади — дальше считаем только то, что после первого города
            await asyncio.sleep(0.5)
            await pg.evaluate("window.__msgs.length = 0")

            # 1) первый город — штатное сохранение поездки «Был»
            await pg.evaluate("(() => { const d = window._dbg, cat = d.store.byId.get('268'); d.commitVisit(cat, { name: 'Тестоград', lat: 41.7, lon: 44.8 }, { y: 2020, m: 5 }); })()")
            chk('окно «Пара вопросов» открылось само после первого города', await until(pg, FR, 12000))
            await until(pg, "document.querySelector('#modals .modal.first-run.show')", 3000)
            await asyncio.sleep(0.6)   # окно доехало
            v = await pg.evaluate(VIS)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'first_run_375.png'))
            chk('375×667: строка «Домой» внизу окна видна (в экране, не перекрыта)', v and v['line'], v)
            chk('строка: как добавить («Поделиться» → «На экран „Домой“», значок) и зачем (Safari может стереть отметки)',
                v and v['text'] and '«Поделиться»' in v['text'] and 'экран „Домой“' in v['text'] and 'стереть' in v['text'] and v['share'], v and v['text'])
            chk('375×667: «Пропустить» и «Готово» видны, прокрутки нет', v and v['skip'] and v['done'] and not v['scroll'], v)
            await pg.set_viewport_size({'width': 320, 'height': 568}); await asyncio.sleep(0.6)
            v2 = await pg.evaluate(VIS)
            if OUT: await pg.screenshot(path=os.path.join(OUT, 'first_run_320.png'))
            chk('320×568: строка «Домой», «Пропустить» и «Готово» видны, прокрутки нет', v2 and v2['line'] and v2['skip'] and v2['done'] and not v2['scroll'], v2)
            await pg.set_viewport_size({'width': 375, 'height': 667}); await asyncio.sleep(0.4)

            # 3) «Пропустить» — плашки «Домой» нет 15 с
            await pg.evaluate(f"(() => {{ const m = {FR}; m.querySelector('.mh button.x:not(.r)').click(); }})()")
            chk('«Пропустить» закрыл окно', await until(pg, "!document.querySelector('#modals .modal.first-run')", 5000))
            plate = await until(pg, "document.querySelector('#toast.install.show') || /экран «Домой»/.test((document.querySelector('#toast.show') || {}).textContent || '')", 15000, 200)
            chk('за 15 с после окна плашка «Добавьте Travel Lights на экран «Домой»» не появилась', not plate)

            # 4) итог
            msgs = await pg.evaluate("window.__msgs.map(m => ({ k: m.k, cls: m.cls, t: m.t }))")
            toasts = [m for m in msgs if m['k'] == 'toast']; modals = [m for m in msgs if m['k'] == 'modal']
            chk('после первого города — не больше 2 сообщений: тост «Добавлено» и окно «Пара вопросов»',
                len(msgs) <= 2 and len(toasts) == 1 and toasts[0]['t'].startswith('Добавлено') and len(modals) == 1 and 'first-run' in modals[0]['cls'], msgs)
            chk('pageerror — 0', not errs, errs)
            await ctx.close()
        finally:
            await b.close()
    ok = all(RES); print(('OK' if ok else 'FAIL') + f' ui_first_run: {sum(RES)}/{len(RES)}'); sys.exit(0 if ok else 1)
asyncio.run(main())
