"""Read-only 401d visual baseline. Run against a local HTTP server with Playwright.
No production data, no service worker; browser GPU metrics are diagnostic only.
"""
import asyncio, json, os, pathlib, statistics, time, http.server, threading, functools
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
HTTP=None
BASE=os.environ.get('BASE')
if not BASE:
    HTTP=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=HTTP.serve_forever,daemon=True).start()
    BASE=f'http://127.0.0.1:{HTTP.server_port}/' 
OUT=ROOT/'.baseline-out'; OUT.mkdir(exist_ok=True)
DATA=json.loads((ROOT/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''(() => {try {if(!localStorage.getItem('moy-globus-data-v1')) localStorage.setItem('moy-globus-data-v1', %s);
for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);
window.__visualFrames=[];const step=t=>{window.__visualFrames.push(t);requestAnimationFrame(step)};requestAnimationFrame(step);
}catch(e){}})()'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
def stats(frames):
    dt=sorted(b-a for a,b in zip(frames,frames[1:])); n=len(dt)
    return dict(n=n,p50=round(statistics.median(dt),1),p95=round(dt[min(n-1,int(n*.95))],1),peak=round(dt[-1],1),over25=sum(x>25 for x in dt)) if n else dict(n=0)
async def until(pg,expr,timeout=90000):
    deadline=time.monotonic()+timeout/1000
    while time.monotonic()<deadline:
        if await pg.evaluate(f'() => {{try{{return !!({expr})}}catch(e){{return false}}}}'):return
        await asyncio.sleep(.20)
    raise TimeoutError(expr)
async def main():
    report={}; errs=[]; missing=set(); failed=[]
    async with async_playwright() as p:
        launch={'headless':True,'args':['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox']}
        if os.getenv('CHROME_PATH'): launch['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**launch)
        c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=int(os.environ.get("DPR","1")),service_workers='block',is_mobile=True,has_touch=True)
        await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
        await c.add_init_script(INIT)
        pg=await c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('response',lambda r:missing.add(r.url.split('?')[0]) if r.status>=400 and r.url.startswith(BASE) else None)
        pg.on('requestfailed',lambda r:failed.append((r.url,r.failure)) if r.url.startswith(BASE) else None)
        for label in ('cold','warm'):
            start=time.monotonic()
            print('Starting',label,flush=True)
            await pg.goto(BASE,wait_until='domcontentloaded',timeout=60000)
            await until(pg,"window._dbg && window._fields && window._fields.ready && !document.querySelector('#splash') && performance.getEntriesByName('w-end').length",timeout=90000)
            r=await pg.evaluate('''() => {const g=_dbg.globe, m=Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]));const e=document.elementFromPoint(g.cx,g.cy),f=window._fields; return {marks:m,frames:window.__visualFrames.filter(t=>t>=m['w-go']&&t<=m['w-end']),ready:f.ready,canvas:e?.id,worldStarted:window.worldStarted,viewport:[innerWidth,innerHeight,devicePixelRatio],total_frames:window.__visualFrames.length,frame_first:window.__visualFrames[0],frame_last:window.__visualFrames.at(-1),globe:{cx:g.cx,cy:g.cy,R:g.R,k:g.k,lon:g.lon0,lat:g.lat0},skyLayers:document.querySelectorAll('canvas.sky397').length,renderer:(()=>{let gl=f.gl;if(!gl)return null;let info=gl.getExtension('WEBGL_debug_renderer_info');return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)})()}}''')
            r['intro_rAF']=stats(r.pop('frames'));r['wall_ms']=round((time.monotonic()-start)*1000);r['intro_ms']=r['marks'].get('w-end',0)-r['marks'].get('w-go',0)
            report[label]=r
            print(label,json.dumps(r,ensure_ascii=False),flush=True)
            (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
            if os.getenv('SCREENSHOTS')=='1':
                try:await pg.screenshot(path=str(OUT/f'{label}-globe.png'),timeout=8000)
                except Exception as e:print('Screenshot failed',str(e)[:150],flush=True)
        # Interaction is isolated to fixture data and real browser mouse gestures.
        await until(pg,"document.querySelectorAll('canvas.sky397').length===2",timeout=15000)
        await pg.evaluate('''() => {window.__visualFrames=[]}''')
        before=await pg.evaluate('''() => {let g=_dbg.globe,e=document.querySelector('.lights i:nth-child(2)');return {lon:g.lon0,lat:g.lat0,cx:g.cx,cy:g.cy,r:g.R,star:e?.style.transform,fieldHidden:document.querySelector('canvas.sky397-stars')?.hidden}}''')
        await pg.mouse.move(before['cx'],before['cy']);await pg.mouse.down();
        for i in range(1,13):
            await pg.mouse.move(before['cx']-100*i/12,before['cy']+12*i/12);await asyncio.sleep(.03)
        await pg.mouse.up();await asyncio.sleep(.7)
        after=await pg.evaluate('''() => {let g=_dbg.globe,e=document.querySelector('.lights i:nth-child(2)');return {lon:g.lon0,lat:g.lat0,star:e?.style.transform,fieldHidden:document.querySelector('canvas.sky397-stars')?.hidden,frames:window.__visualFrames}}''')
        after['rAF']=stats(after.pop('frames'));report['drag']={'before':before,'after':after,'camera_changed':abs(after['lon']-before['lon'])>0.1,'star_changed':after['star']!=before['star']}
        print('drag',json.dumps(report['drag'],ensure_ascii=False),flush=True)
        if os.getenv('SCREENSHOTS')=='1':
            try:await pg.screenshot(path=str(OUT/'drag-globe.png'),timeout=8000)
            except Exception as e:print('Screenshot failed',str(e)[:150],flush=True)
        report['page_errors']=errs;report['http_errors']=sorted(missing);report['local_request_failures']=failed[:30]
        print('errors',json.dumps({k:report[k] for k in ('page_errors','http_errors','local_request_failures')},ensure_ascii=False),flush=True)
        await c.close();await b.close()
    (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    assert not errs, errs
    assert report['cold']['ready'] and report['warm']['ready'] and report['cold']['canvas']=='globe' and report['warm']['canvas']=='globe'
    assert report['drag']['camera_changed'] and report['drag']['star_changed']
if __name__=='__main__':asyncio.run(main())
