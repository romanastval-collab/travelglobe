#!/usr/bin/env python3
"""W-114: настоящий тап по каждой из 251 территорий каталога (390×844, пустые данные).
PORT=8907 python3 tests/ui_geo_tap.py --report /tmp/w114-ui.json
--suite smoke: исходные 20; --suite matrix: все территории на k 1.5/6/60 + регрессии.
--plan: JSON плана без браузера; --iso VA --iso SM: диагностический поднабор.
Политика — только из каталога и DESIGN.md W-114, не из результата hitTest.
"""
import argparse
import asyncio
import json
import math
import os
from pathlib import Path
import re
import sys
import time
from dataclasses import asdict, dataclass

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
PORT = int(os.environ.get('PORT', '8000'))
URL = f'http://localhost:{PORT}/'
VERSION = re.search(r"^const VERSION = '(\d+)';", (ROOT / 'js/app.js').read_text(encoding='utf8'), re.M).group(1)


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf8'))


ROWS = read('data/catalog.json')['catalog']
CAT = {r[0]: r[2] for r in ROWS}
CAPS = {iso: point for iso, point in read('data/capitals.json').items() if not iso.startswith('_')}
# Не столицы, а закреплённые тестовые точки на суше:
# AQ — материк (80° ю.ш., 0°); UM — остров Уэйк (внутри треугольника extra 581,
# data/geo/index.json, q=500). Не выбирать точку по результату hitTest.
NO_CAPITAL = {'AQ': [-80.0, 0.0], 'UM': [19.2826666667, 166.634]}
# Выбираем масштаб до теста; не подбираем его повторными касаниями при ошибке.
PRIMARY_K = {'VA': 60, 'SM': 60, 'MF': 24, 'SX': 24}
# Из DESIGN.md W-114: на обзорном масштабе неразличимы указанные территории.
# Для всех остальных совпадение ISO строгое. Отдельно проверяем собственный ISO
# каждой из 251 территорий на основном масштабе.
OVERVIEW = {'VA': 'IT', 'SM': 'IT', 'MF': 'SX', 'GM': 'SN'}
REGIONAL = {'VA': 'IT', 'SM': 'IT'}
SCALES = (1.5, 6, 60)


@dataclass(frozen=True)
class Case:
    label: str
    target: str | None
    expected: str | None
    lon: float
    lat: float
    k: float
    source: str
    primary: bool = False


def validate_catalog():
    if len(ROWS) != 251 or len(CAT) != 251 or len({r[1] for r in ROWS}) != 251:
        raise ValueError('Ожидается 251 уникальная территория (ISO и внутренний id)')
    if set(CAT) != set(CAPS):
        raise ValueError(f'Каталог и столицы различаются: {sorted(set(CAT) ^ set(CAPS))}')
    if {iso for iso, p in CAPS.items() if p is None} != set(NO_CAPITAL):
        raise ValueError('Неожиданный набор территорий без столицы')
    for iso, p in CAPS.items():
        p = NO_CAPITAL[iso] if p is None else p
        if not (isinstance(p, list) and len(p) == 2
                and all(type(v) in (float, int) and math.isfinite(v) for v in p)
                and -90 <= p[0] <= 90 and -180 <= p[1] <= 180):
            raise ValueError(f'{iso}: неверные координаты {p}')


def territory(iso, k, *, expected=None, label=None, primary=False):
    lat, lon = CAPS[iso] if CAPS[iso] is not None else NO_CAPITAL[iso]
    return Case(label or CAT[iso], iso, expected or iso, lon, lat, k,
                'capital' if CAPS[iso] is not None else 'fixed-land-point', primary)


def smoke_cases():
    # Исходные 20: сохраняем Колизей и отрицательный контроль океана; MF/SX — k 24 (доступный предел).
    return [
        territory('GF', 6, label='Кайенна'), territory('GF', 1.5, label='Кайенна'),
        territory('MQ', 6, label='Фор-де-Франс'),
        territory('RE', 6, label='Сен-Дени'), territory('RE', 1.5, label='Сен-Дени'),
        territory('BQ', 6, label='Кралендейк'), territory('SJ', 6, label='Лонгйир'),
        territory('SJ', 1.5, label='Лонгйир'),
        territory('MF', 24, label='Мариго'), territory('SX', 24, label='Филипсбург'),
        territory('VA', 60, label='Ватикан (крупно)'),
        territory('VA', 6, expected='IT', label='Ватикан на мелком масштабе'),
        territory('TV', 6, label='Фунафути'), territory('MC', 6),
        territory('MO', 6), territory('BH', 6, label='Манама'),
        territory('FR', 2, label='Париж'),
        Case('Рим (Колизей)', 'IT', 'IT', 12.492, 41.890, 6, 'fixed-land-point'),
        territory('NO', 3, label='Осло'),
        Case('середина Атлантики', None, None, -35.0, 30.0, 2, 'ocean'),
    ]


def cases_for(suite):
    validate_catalog()
    if suite == 'smoke':
        return smoke_cases()
    primary = [territory(iso, PRIMARY_K.get(iso, 6), primary=True) for iso in sorted(CAT)]
    extras = smoke_cases() + [
        territory('SM', 6, expected='IT'), territory('SM', 40),
        territory('MF', 1.5, expected='SX'), territory('MF', 6),
        territory('SX', 6), territory('GM', 1.5, expected='SN'),
        territory('LI', 1.5), territory('CH', 1.5),
        territory('TV', 1.5), territory('MV', 1.5), territory('SC', 1.5),
        territory('FJ', 1.5), territory('AQ', 1.5), territory('UM', 1.5),
    ]
    if suite == 'matrix':
        for k in SCALES:
            exceptions = OVERVIEW if k == 1.5 else REGIONAL if k == 6 else {}
            extras.extend(territory(iso, k, expected=exceptions.get(iso)) for iso in sorted(CAT))
    # Первичные проверки остаются даже при совпадении с прежним тестом.
    # Разные ожидания для одной точки/масштаба — ошибка плана, не перезапись.
    seen, result = {}, []
    for case in primary + extras:
        key = (case.target, case.lon, case.lat, case.k)
        if key in seen:
            if seen[key] != case.expected:
                raise ValueError(f'Конфликт ожиданий: {case}')
            continue
        seen[key] = case.expected
        result.append(case)
    if {c.target for c in result if c.primary and c.expected == c.target} != set(CAT):
        raise ValueError('Не все территории имеют строгую первичную проверку')
    return result


NB = lambda s: ' '.join((s or '').split())
INIT = """(() => {
  if (!sessionStorage.getItem('t-loaded')) { sessionStorage.setItem('t-loaded', '1'); localStorage.clear(); localStorage.setItem('moy-globus-data-v1', JSON.stringify({ countries: [] })); }
  for (const [k, v] of [['world-install-hint', '1'], ['world-theme', 'dark'], ['world-ask-skip', '1']]) localStorage.setItem(k, v);
})();"""
FRAME = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))"
CALM = """!window._dbg.anim && !window._dbg.ui.selected &&
          !window._dbg.sheet.animating && window._dbg.globe.curv >= 0.999 &&
          !document.querySelector('#modals .modal')"""
# frameCells может вернуть готовый *предыдущий* LOD. Ждём самый подробный
# доступный для текущего кадра, не принимаем временный fallback за готовность.
DETAIL_READY = """(() => {
  const g = window._dbg.globe, d = g.detail;
  if (g.k < 3.5) return true;
  if (!d || !d.idx) return false;
  const want = g.k >= 30 ? 3 : g.k >= 9 ? 2 : 1;
  let lod = want;
  while (lod > 1 && !d.visible(g, lod).length) lod--;
  const ids = d.visible(g, lod);
  // Уровень 3 есть не везде; явно подгрузить доступный fallback штатным loader,
  // иначе frameCells инициирует только отсутствующий want, а тест зависит от кеша.
  ids.forEach(id => d.load(id));
  const f = d.frameCells(g);
  return !!f && f.lod === lod && ids.every(id => d.cells.has(id) && f.ids.includes(id));
})()"""
HEADING = '#sheet .sheet-cc .country-card h1'


async def until(pg, expr, timeout=15000, step=50):
    deadline = time.monotonic() + timeout / 1000
    while time.monotonic() < deadline:
        # CSP приложения запрещает eval в wait_for_function.
        if await pg.evaluate(f"(() => {{ try {{ return !!({expr}); }} catch (e) {{ return false; }} }})()"):
            return True
        await asyncio.sleep(step / 1000)
    raise TimeoutError('не дождались: ' + expr[:160])


async def soon(pg, expr, timeout):
    try:
        return await until(pg, expr, timeout)
    except TimeoutError:
        return False


async def tap_point(pg, case, evidence):
    # Закрытие предыдущей страны штатной кнопкой (сбрасывает шторку и камеру).
    if await pg.evaluate("!!window._dbg.ui.selected"):
        await pg.locator('#sheet .sheet-cc .sc-back').click(timeout=8000)
    await until(pg, CALM, 12000)
    await pg.evaluate("""([lon, lat, k]) => {
        const g = window._dbg.globe;
        // Тест ставит камеру вместо поворота пальцем: отключаем только
        // самовращение до первого касания, не hitTest, не предел зума.
        window._dbg.ui.touched = true;
        g.lon0 = lon; g.lat0 = lat; g.k = k; g.dirty = true;
    }""", [case.lon, case.lat, case.k])
    await pg.evaluate(FRAME)
    await until(pg, DETAIL_READY, 30000)
    await pg.evaluate(FRAME)
    point = await pg.evaluate("""([lon, lat, k]) => {
        const g = window._dbg.globe, p = g.project(lon, lat);
        const el = document.elementFromPoint(p.x, p.y);
        return {x:p.x, y:p.y, visible:p.visible, lon:g.lon0, lat:g.lat0, k:g.k, curv:g.curv,
                baseR:g.baseR, viewport:[innerWidth,innerHeight],
                centerOK:Math.abs(((g.lon0-lon+540)%360)-180)<1e-5 && Math.abs(g.lat0-lat)<1e-5 &&
                         g.curv>=0.999 && !g.mapMode,
                zoomOK:Math.abs(g.k-k)<1e-5,
                zoomCap24:!!(window._fields?.have2 && !window._fields.hasL2(lon,lat)),
                element:el?.id || el?.tagName || null,
                lod:g.k<3.5 ? 0 : g.detail.frameCells(g)?.lod ?? null};
    }""", [case.lon, case.lat, case.k])
    evidence['point'] = point
    # В части мира рельеф ограничивает k=24. Не подменяем k молча:
    # фиксируем недоступный масштаб и пробуем действительное касание на пределе.
    zoom_limited = point['centerOK'] and not point['zoomOK'] and point['zoomCap24'] and case.k > 24 and abs(point['k']-24)<0.05
    evidence['zoom_limited'] = zoom_limited
    if point['element'] != 'globe' or not point['visible'] or not point['centerOK'] or not (point['zoomOK'] or zoom_limited) or not (
            0 <= point['x'] < 390 and 0 <= point['y'] < 844):
        raise RuntimeError(f'Точка недоступна на нужной камере: {point}')
    # Не подменяем касание select() или hitTest().
    await pg.touchscreen.tap(point['x'], point['y'])
    evidence['tapped'] = True
    await soon(pg, "window._dbg.ui.selected", 4000 if case.expected else 1500)
    selected, iso = await pg.evaluate("""() => {
        const id = window._dbg.ui.selected;
        return [id || null, id && window._dbg.store.byId.get(id)?.iso2 || null];
    }""")
    evidence.update(actual=iso, selected=selected)
    title = ''
    if selected:
        # Заголовок карточки, а не случайное совпадение в списке стран.
        heading = pg.locator(HEADING)
        try:
            await heading.wait_for(state='visible', timeout=5000)
            await until(pg, """(() => {
              const h = document.querySelector('#sheet .sheet-cc .country-card h1');
              const r = h?.getBoundingClientRect();
              return window._dbg.sheet.snap !== 'peek' && !window._dbg.sheet.animating
                     && r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
            })()""", 8000)
            title = NB(await heading.inner_text(timeout=5000))
        except Exception as e:
            return dict(actual=iso, selected=selected, title=title, point=point, tapped=True,
                        status='error', error=f'Заголовок не показан: {e}')
    ocean_clear = case.expected is None and not await pg.locator(HEADING + ', #modals .modal').count()
    ok = iso == case.expected and (
        (selected is None and ocean_clear) if case.expected is None
        else title == NB(CAT[case.expected]))
    return dict(actual=iso, selected=selected, title=title, point=point, tapped=True,
                card_pass=ok,
                status=('blocked' if zoom_limited else 'pass') if ok else 'fail',
                error='Запрошенный масштаб недоступен; карточка верна на k=24' if ok and zoom_limited
                else None if ok else 'Неверный ISO, отсутствующая карточка или неверный заголовок')


def summarize(plan, results):
    statuses = {s: sum(r['status'] == s for r in results) for s in ('pass', 'fail', 'error', 'blocked')}
    return dict(planned=len(plan), attempted=len(results), not_run=len(plan) - len(results),
                catalog_total=len(CAT), territories_planned=len({c.target for c in plan if c.target}),
                territories_attempted=len({r['target'] for r in results if r['target']}),
                territories_tapped=len({r['target'] for r in results if r['target'] and r.get('tapped')}),
                territories_own_pass=len({r['target'] for r in results
                                          if r['target'] and r.get('card_pass')
                                          and r['target'] == r['actual']}),
                primary_planned=sum(c.primary for c in plan),
                primary_pass=sum(r['primary'] and r['status'] == 'pass' for r in results),
                primary_card_pass=sum(r['primary'] and r.get('card_pass', False) for r in results),
                actual_taps=sum(bool(r.get('tapped')) for r in results),
                **statuses)


async def main(args, plan):
    results, page_errors, setup_errors, checks = [], [], [], []
    def report():
        payload = dict(version=VERSION, mode='UI touchscreen', suite=args.suite,
                       reduced_motion=args.reduced_motion, shard=args.shard, summary=summarize(plan, results), setup_errors=setup_errors,
                       checks=checks, page_errors=page_errors, results=results)
        if args.report:
            path = Path(args.report)
            tmp = path.with_suffix(path.suffix + '.tmp')
            tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf8')
            tmp.replace(path)
        return payload
    report()
    try:
        from playwright.async_api import async_playwright
        from _browser import launch
        async with async_playwright() as p:
            exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
            b = await launch(p, executable_path=exe, args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--num-raster-threads=2'])
            try:
                ctx = await b.new_context(viewport={'width': 390, 'height': 844},
                                          device_scale_factor=1, has_touch=True, is_mobile=True,
                                          reduced_motion='reduce' if args.reduced_motion else 'no-preference')
                await ctx.route(lambda u: not u.startswith(URL), lambda r: r.abort())
                await ctx.add_init_script(INIT)
                pg = await ctx.new_page()
                pg.on('pageerror', lambda e: page_errors.append(str(e)))
                await pg.goto(URL + '?intro=S')
                await until(pg, "window._dbg && document.querySelectorAll('#tiles .tile').length >= 4", 30000)
                await until(pg, "!document.body.classList.contains('intro')", 20000)
                await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x => x.remove())")
                await pg.evaluate("document.querySelectorAll('#tiles .tile')[3].click()")
                await pg.wait_for_selector('#profile .set-foot .v', state='attached')
                ver = NB(await pg.evaluate("document.querySelector('#profile .set-foot .v')?.textContent"))
                checks.append(dict(name='version', pass_=ver == f'Travel Lights, версия {VERSION}', actual=ver))
                if not checks[-1]['pass_']:
                    raise RuntimeError(f'Запущена другая версия: {ver}')
                await pg.evaluate("document.querySelectorAll('#tiles .tile')[0].click()")
                await until(pg, "window._dbg.globe.hi && window._dbg.globe.hi.size > 200 && window._dbg.globe.detail && window._dbg.globe.detail.extra && window._dbg.globe.detail.tiny", 30000)
                for i, case in enumerate(plan, 1):
                    if pg.is_closed():
                        raise RuntimeError('Страница закрылась')
                    started = time.monotonic()
                    evidence = dict(tapped=False, actual=None)
                    try:
                        outcome = await tap_point(pg, case, evidence)
                    except Exception as e:
                        outcome = dict(status='error', error=f'{type(e).__name__}: {e}')
                    row = {**asdict(case), **evidence, **outcome, 'seconds': round(time.monotonic()-started, 3)}
                    results.append(row)
                    print(f"{row['status'].upper():5} {i}/{len(plan)} {case.target or 'OCEAN'} k={case.k} "
                          f"expected={case.expected} actual={row['actual']} {row.get('error') or ''}", flush=True)
                    report()
            finally:
                await b.close()
    except Exception as e:
        setup_errors.append(f'{type(e).__name__}: {e}')
        print(f'ERROR: {setup_errors[-1]}', file=sys.stderr, flush=True)
    stats = report()['summary']
    print(json.dumps(stats, ensure_ascii=False), flush=True)
    ok = (not setup_errors and not page_errors and not stats['fail'] and not stats['error']
          and not stats['blocked'] and not stats['not_run'] and all(c['pass_'] for c in checks))
    return 0 if ok else 1


def cli():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--suite', choices=('full', 'smoke', 'matrix'), default='full')
    p.add_argument('--plan', action='store_true')
    p.add_argument('--iso', action='append', choices=sorted(CAT))
    p.add_argument('--report')
    p.add_argument('--shard', help='INDEX/TOTAL (1-based), deterministic partition of the plan')
    p.add_argument('--reduced-motion', action='store_true', help='System accessibility preference; do not test animations')
    args = p.parse_args()
    plan = cases_for(args.suite)
    if args.iso:
        plan = [case for case in plan if case.target in args.iso]
    if args.shard:
        try:
            index, total = map(int, args.shard.split('/'))
            if not 1 <= index <= total:
                raise ValueError()
        except ValueError:
            p.error('--shard должен быть INDEX/TOTAL, 1 <= INDEX <= TOTAL')
        plan = plan[index-1::total]
    if not plan:
        p.error('Пустой план')
    if args.plan:
        print(json.dumps(dict(version=VERSION, suite=args.suite, cases=[asdict(c) for c in plan]),
                         ensure_ascii=False))
        return 0
    return asyncio.run(main(args, plan))


if __name__ == '__main__':
    sys.exit(cli())
