#!/usr/bin/env python3
"""M17: раскрытие заставки по готовности шара. Проверяет порядок и пределы, а не скорость устройства (браузер программный).
PORT=8000 python3 tests/ui_m17_reveal.py [случай…]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
URL = f"http://localhost:{os.environ.get('PORT', '8000')}/"
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
STATE = """()=>{const m=n=>performance.getEntriesByName(n)[0]?.startTime??null,F=window._fields,f=document.querySelector('#fields');
return {fcp:m('first-contentful-paint'),reveal:m('w-reveal'),end:m('w-end'),splash:!!document.getElementById('splash'),
ok:F?.ok,ready:F?.ready,relief:F?.reliefDone,full:F?.fullDrawn,cov:F?.covered,t0:F?.hlT0,w:F?.c.width,h:F?.c.height,cw:f?.clientWidth,ch:f?.clientHeight,
dpr:Math.min(3,devicePixelRatio),vis:f?getComputedStyle(f).visibility:null,step:F?.step,intro:!!document.body?.classList.contains('intro'),still:window._dbg?.globe?.stillIntro}}"""
# Каждый кадр: есть ли «пустой» кадр (надпись ушла, шар ещё закрыт) и не идут ли часы слоёв назад
WATCH = """(()=>{window.__W=[];const f=()=>{const s=document.getElementById('splash');if(s&&s.querySelector('.wm')){
const a=s.getAnimations({subtree:true}).filter(x=>/tlDarkOut/.test(x.animationName||''));
__W.push([performance.now(),+getComputedStyle(s.querySelector('.wm')).opacity,+getComputedStyle(s,'::before').opacity,Math.max(0,...a.map(x=>x.currentTime||0)),!!window._fields?.fullDrawn])}
requestAnimationFrame(f)};requestAnimationFrame(f)})()"""
fails = []
def ok(case, cond, what):
    print(('  ok   ' if cond else '  FAIL ') + f'{case}: {what}')
    if not cond: fails.append(f'{case}: {what}')

async def run(br, case):
    ctx = await br.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, is_mobile=True, service_workers='block',
                               reduced_motion='reduce' if case == 'reduce' else 'no-preference',
                               device_scale_factor=2 if case == 'dpr2' else 1)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(WATCH)
    if case == 'norelief': await ctx.route('**/hl6-2048.webp*', lambda r: r.abort())
    if case == 'slowrelief':
        async def slow(r):
            await asyncio.sleep(5); await r.continue_()
        await ctx.route('**/hl6-2048.webp*', slow)
    if case == 'nogl': await pg.add_init_script("const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g.call(this,t,...a)}")
    if case == 'background': await pg.add_init_script("const r=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>performance.now()<3400?setTimeout(()=>window.requestAnimationFrame(f),3500):r(f)")
    await pg.goto(URL, wait_until='commit')
    if case == 'skip':
        for _ in range(100):
            if await pg.evaluate("()=>performance.getEntriesByName('w-go').length>0"): break
            await pg.wait_for_timeout(20)
        await pg.evaluate("()=>document.getElementById('splash').click()")
    if case == 'ctxloss':
        for _ in range(100):
            if await pg.evaluate("()=>!!window._fields?.gl"): break
            await pg.wait_for_timeout(10)
        await pg.evaluate("()=>{const x=window._fields.gl.getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),350)}")
    for _ in range(90):
        await pg.wait_for_timeout(100)
        s = await pg.evaluate(STATE)
        if s['end'] is not None and not s['splash']: break
    await pg.wait_for_timeout(4500 if case == 'slowrelief' else 1800)
    end = s['end']; s = await pg.evaluate(STATE)
    ok(case, end is not None and not s['splash'] and not s['intro'], f"заставка снята, конец {end and round(end)} мс, раскрытие {s['reveal'] and round(s['reveal'])}")
    ok(case, not errs, f'ошибок нет {errs[:2]}')
    ok(case, not s['cov'] and not s['still'], 'признаки заставки сброшены')
    if case != 'nogl':
        ok(case, s['ready'] and s['vis'] == 'visible', 'шар готов и виден')
        ok(case, s['step'] != 1 or (s['w'], s['h']) == (round(s['cw']*s['dpr']), round(s['ch']*s['dpr'])), f"буфер {s['w']}×{s['h']} при шаге {s['step']}")
    if case not in ('nogl', 'norelief'): ok(case, s['relief'], 'рельеф дошёл')
    if case not in ('reduce', 'skip', 'background') and s['reveal'] and s['fcp'] is not None:
        # тайм-аут цикла: программный браузер может задержать кадр, поэтому запас 1500 мс сверх плана 3500
        ok(case, end - s['fcp'] < 3500 + 1500, f"конец через {round(end - s['fcp'])} мс после первого показа")
        W = await pg.evaluate('()=>__W')
        ok(case, all(b[3] >= a[3] - 1 for a, b in zip(W[3:], W[4:]) if a[3] >= 1300), 'часы слоёв не идут назад')
        if case in ('normal', 'dpr2'):
            early = [w for w in W if w[1] < .98 and not w[4]]
            ok(case, not early, 'надпись не гаснет до готового кадра шара')
    await ctx.close()

async def main():
    cases = sys.argv[1:] or ['normal', 'dpr2', 'slowrelief', 'norelief', 'skip', 'ctxloss', 'reduce', 'nogl', 'background']
    async with async_playwright() as p:
        br = await p.chromium.launch(args=ARGS)
        for c in cases: await run(br, c)
        await br.close()
    print('ИТОГ:', 'FAIL ' + json.dumps(fails, ensure_ascii=False) if fails else 'PASS'); sys.exit(bool(fails))
asyncio.run(main())
