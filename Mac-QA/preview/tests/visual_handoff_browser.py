"""Isolated actual-browser handoff probe, with optional delayed/failed textures.
Uses the shared 401d fixture and local loopback server; no personal data.
CHROME_PATH=/path/to/chromium python tests/visual_handoff_browser.py
MODE=slow (default), fast, or skip. SwiftShader is diagnostic, not mobile FPS.
"""
import asyncio, json, os, time
from playwright.async_api import async_playwright
from visual_probe401 import BASE, INIT, OUT, until

async def main():
    mode=os.getenv('MODE','slow');errors=[];http_errors=set();reports={}
    async with async_playwright() as p:
        opts={'headless':True,'args':['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox']}
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True)
        await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
        # An intentionally late/failed base is an isolated fault injection.
        async def hold(route):
            if mode=='skip':await route.abort()
            else:
                await asyncio.sleep(float(os.getenv('DELAY','4.5')))
                await route.continue_()
        if mode in ('slow','skip'):await c.route('**/img/fv4/base.webp*',hold)
        await c.add_init_script(INIT)
        pg=await c.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('response',lambda r:http_errors.add(r.url.split('?')[0]) if r.status>=400 and r.url.startswith(BASE) else None)
        print('Start',mode,flush=True);await pg.goto(BASE,wait_until='domcontentloaded',timeout=60000)
        if mode=='skip':
            await until(pg,"window._dbg && document.querySelector('#splash') && performance.getEntriesByName('w-go').length",timeout=90000)
            # Dispatch the actual splash click handler without relying on compositor input timing.
            await pg.evaluate("() => document.querySelector('#splash')?.click()")
        await until(pg,"window._dbg && !document.querySelector('#splash') && performance.getEntriesByName('w-end').length",timeout=90000)
        r=await pg.evaluate('''() => {const g=_dbg.globe,marks=Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]));const hit=document.elementFromPoint(g.cx,g.cy),canvas=document.getElementById('globe'),opacity=s=>+getComputedStyle(document.querySelector(s)).opacity;return {marks,centerHit:hit?.id,centerTag:hit?.tagName,centerClass:typeof hit?.className==='string'?hit.className:'',canvasVisibility:getComputedStyle(canvas).visibility,canvasPointer:getComputedStyle(canvas).pointerEvents,intro:document.body.classList.contains('intro'),waitClass:document.documentElement.classList.contains('still-wait-surface'),controls:['#topbar','#sheet','#tiles'].map(opacity),fieldsReady:window._fields?.ready,skyLayers:document.querySelectorAll('canvas.sky397').length}}''')
        r['pageErrors']=errors;r['httpErrors']=sorted(http_errors);r['mode']=mode
        (OUT/f'handoff-{mode}.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r,ensure_ascii=False),flush=True)
        await c.close();await b.close()
    m=r['marks']
    assert not errors,errors
    assert not r['intro'] and not r['waitClass'] and r['canvasVisibility']=='visible',r
    assert r['centerHit']=='globe',r
    assert m['w-intro-surface-visible']<=m['w-end'],m
    assert all(v>=.99 for v in r['controls']),r
    print('Handoff checks PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
