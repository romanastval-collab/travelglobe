"""Visual-branch browser probes: primary loading order and actual fallback rendering.
CHROME_PATH=/path/to/chromium MODE=primary python tests/fields_startup401_browser.py
MODE=fallback aborts only the base texture; MODE=before serves the original
fields.js backed up by the development workspace (comparison only, not a gate).
"""
import asyncio, json, os, time
from playwright.async_api import async_playwright
from visual_probe401 import BASE, INIT, OUT, ROOT, until

async def main():
    mode=os.getenv('MODE','primary');p_errors=[];http_errors=set();requested=[]
    async with async_playwright() as p:
        opts={'headless':True,'args':['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox']}
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True)
        await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
        if mode=='noheight':await c.route('**/img/hl6-2048.webp*',lambda r:r.abort())
        if mode=='fallback':await c.route('**/img/fv4/base.webp*',lambda r:r.abort())
        if mode=='before':
            original=ROOT/'.baseline-out/fields401d-before.js'
            if not original.exists():raise RuntimeError('Provide the checked original fields.js in '+str(original))
            await c.route('**/js/fields.js*',lambda r:r.fulfill(path=original,content_type='text/javascript'))
        await c.add_init_script(INIT);pg=await c.new_page()
        pg.on('pageerror',lambda e:p_errors.append(str(e)));pg.on('response',lambda r:http_errors.add(r.url.split('?')[0]) if r.status>=400 and r.url.startswith(BASE) else None)
        pg.on('request',lambda r:requested.append(r.url.split('?')[0].removeprefix(BASE)) if r.url.startswith(BASE) else None)
        print('Start',mode,flush=True);await pg.goto(BASE,wait_until='domcontentloaded',timeout=90000)
        if mode=='fallback':
            await until(pg,"window._relief && window._relief.ready && window._relief.drawn>0 && !document.querySelector('#splash')",timeout=90000)
        elif mode=='noheight':
            await until(pg,"window._fields?.ready && !document.querySelector('#splash') && performance.getEntriesByName('w-hl-decode-start').length",timeout=90000)
            await pg.wait_for_timeout(2000)
        else:
            await until(pg,"window._fields && window._fields.ready && window._fields.tHL && !document.querySelector('#splash')",timeout=90000)
        r=await pg.evaluate('''() => {const marks=Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]));let f=window._fields,g=window._dbg.globe,a=window._relief,fp=null;if(a?.ready){const gl=a.gl,v=gl.getParameter(gl.VIEWPORT);let alpha=[];for(let i=1;i<=3;i++)for(let j=1;j<=3;j++){const px=new Uint8Array(4);gl.readPixels(Math.floor(v[2]*i/4),Math.floor(v[3]*j/4),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);alpha.push(px[3]);}fp={ready:a.ready,drawn:a.drawn,alpha,glError:gl.getError()}}return {marks,fields:{ok:f?.ok,ready:f?.ready,height:!!f?.tHL,baseGen:f?.baseGen,gen:f?.gen},fallback:fp,canvas:document.elementFromPoint(g.cx,g.cy)?.id,viewport:[innerWidth,innerHeight,devicePixelRatio]}}''')
        r.update(mode=mode,pageErrors=p_errors,httpErrors=sorted(http_errors),requested=sorted(set(requested)))
        (OUT/f'fields-{mode}.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in r.items() if k!='requested'},ensure_ascii=False),flush=True)
        assert not p_errors,p_errors
        assert not http_errors,http_errors
        assert r['canvas']=='globe',r
        if mode=='fallback':
            assert r['fallback']['drawn']>0 and r['fallback']['glError']==0 and any(r['fallback']['alpha']),r
            assert 'img/hl6-2048.webp' in requested,r
            assert not any(x.startswith('img/relief/') for x in requested),requested
            assert not r['fields']['ready'],r
        elif mode=='noheight':
            assert r['fields']['ready'] and not r['fields']['height'],r
        elif mode=='primary':
            m=r['marks'];assert m['w-fstart']<=m['w-fj'],m
            for i in [0,1]:assert m['w-fhalf'+str(i)]<=m['w-fmerge'+str(i)]<=m['w-fields'],m
            assert m['w-fb']<=m['w-hl-download-start']<=m['w-hl-decode-start'],m
            assert m['w-fd']<=m['w-hl-decode-start']<=m['w-hl'],m
            assert m['w-fields']<=m['w-hl'],m
            assert r['fields']['ready'] and r['fields']['height'],r
        print('Fields checks PASS',flush=True)
        await c.close();await b.close()
if __name__=='__main__':asyncio.run(main())
