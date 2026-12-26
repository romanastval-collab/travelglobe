"""M4 vs M5 on actual app, full GPU hashes and startup long tasks.
Test-only overlays on isolated localhost; no live user data.
"""
import asyncio, json, os, sys, importlib.util, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(name,p):
    spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
m4=module('m4probe',ROOT/'experiments/m4/probe.py')
m3=m4.m3
patch=module('m5patch',Path(__file__).with_name('patch.py'))
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK,install
OUT=ROOT/'.baseline-out'/'m5';OUT.mkdir(parents=True,exist_ok=True)
MODE=os.getenv('MODE','compare');DPR=int(os.getenv('DPR','1'))
INIT=m3.INIT+"""
;(()=>{window.__m5Long=[];window.__m5Contexts=[];window.__m5GL=[];
try{new PerformanceObserver(list=>{for(const e of list.getEntries())window.__m5Long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch{}
const p=HTMLCanvasElement.prototype, gc=p.getContext;
p.getContext=function(type,...args){const c=gc.call(this,type,...args);if(c&&/webgl/.test(type)&&!window.__m5GL.includes(c)){window.__m5GL.push(c);window.__m5Contexts.push({id:this.id||'(offscreen)',type,t:Math.round(performance.now())})}return c};
})()
"""
PROFILE=r"""()=>{const f=_fields,g=_dbg.globe,e=_dbg.earth,p=performance.getEntriesByType('mark'),all=performance.getEntriesByType('resource');let mark=Object.fromEntries(p.filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]));
const keys=['globe','rings','pass','earth','sheet','layout','sync','gestures','pages','flags','render-sheet','debug','worldup','loop','intro-call'],times={};
for(let i=0;i<keys.length-1;i++){let a=mark['w-m5-'+keys[i]],b=mark['w-m5-'+keys[i+1]];if(a!=null&&b!=null)times[keys[i]]=b-a}
const nav=performance.getEntriesByType('navigation')[0];
return {stages:times,longTasks:window.__m5Long.slice(),contexts:window.__m5Contexts.slice(),earthCreated:!!e,earthMask:!!e?.maskTex,earthCanvas:e?[e.canvas.width,e.canvas.height]:null,earthMaskCanvas:e?.maskCanvas?[e.maskCanvas.width,e.maskCanvas.height]:null,maskMs:window.__m5MaskMs||[],scratch:!!f.tScr,step:f.step,pins:g.pins.length,labels:g.countryLabels.length,styles:g.styles.size,earthInitMs:window.__m5EarthInitMs??null,nav:{responseStart:nav.responseStart,responseEnd:nav.responseEnd,decodedBodySize:nav.decodedBodySize,domInteractive:nav.domInteractive,domContentLoadedEventEnd:nav.domContentLoadedEventEnd,workerStart:nav.workerStart,transferSize:nav.transferSize},modules:all.filter(x=>/\/(js|css)\//.test(x.name)).map(x=>({url:x.name.split('/').pop(),start:Math.round(x.startTime),end:Math.round(x.responseEnd),transfer:x.transferSize})),rAF:window.__visualFrames.slice(),gl:f.gl.getError(),view:g.mapMode?'map':'globe'}
}"""
def overlay(candidate,card=False):
    o=m4.overlay(True);source,mime=o['/js/app.js']
    if card:source=patch.expose_card_probe(source)
    if candidate:source=patch.app(source)
    o['/js/app.js']=(patch.instrument(source),mime)
    return o
def summaries(report):
    print('M5 PROBE PASS',MODE,flush=True)
async def main():
    report={}
    async with async_playwright() as p:
        opts=dict(headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        async def open_context(sw='block',view=None,empty=False):
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers=sw,is_mobile=True,has_touch=True)
            await c.add_init_script(INIT)
            if view:await c.add_init_script(f"localStorage.setItem('world-view',{json.dumps(view)})")
            if empty:await c.add_init_script("localStorage.removeItem('moy-globus-data-v1')")
            await c.route(lambda u:not u.startswith(m3.BASE),lambda r:r.abort())
            pg=await c.new_page();err=[];http=[]
            pg.on('pageerror',lambda e:err.append(str(e)))
            pg.on('console',lambda msg:err.append(msg.text) if msg.type=='error' and 'Content Security Policy' in msg.text else None)
            pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None)
            return c,pg,err,http
        async def check(pg,label,candidate,err,http,sw=False,restore=False,require_exact=True,skip_readback=False):
            print('START',label,flush=True)
            if not restore:await pg.goto(m3.BASE,wait_until='domcontentloaded',timeout=90000)
            await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
            r=await pg.evaluate(m3.TIMINGS);st=await pg.evaluate(PROFILE)
            if skip_readback:
                h=await pg.evaluate("()=>({sw:!!navigator.serviceWorker.controller,ready:_fields.ready,ice:_fields.iceOn,glErrors:[],gen:_fields.gen,baseGen:_fields.baseGen.slice(),bootStrips:_fields.bootStrips})")
                r['baseHash']=r['heightHash']=None
            else:
                h=await pg.evaluate(READBACK)
                r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest()
            for k in ('sw','bootStrips','ready','ice','glErrors','gen','baseGen'):r[k]=h.get(k)
            frames=st.pop('rAF');marks=r['marks'];start=r['fcp'];end=marks.get('w-end',0)
            dt=[y-x for x,y in zip(frames,frames[1:]) if x>=start and y<=end]
            if dt:
                sorted_dt=sorted(dt);st['splashFrames']={'n':len(dt),'p95':round(sorted_dt[min(len(dt)-1,int(.95*len(dt)))],1),'peak':round(max(dt),1),'over25':sum(x>25 for x in dt)}
            r['state']=st;r['pageErrors']=err[:];r['httpErrors']=http[:]
            report[label]=r
            (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2))
            print('RESULT',label,json.dumps({'fcp':r['fcp'],'base':marks['w-fields'],'height':marks['w-hl'],'end':end,'stages':st['stages'],'contexts':st['contexts'],'earthMask':st['earthMask'],'maskMs':st['maskMs'],'hash':(r['baseHash'] or 'not read')[:12],'errors':err+http+r['glErrors']}),flush=True)
            if require_exact:assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'],r
            assert r['ready'] and r['ice'] and r['canvas']=='globe' and not r['glErrors'] and not st['gl'] and not err and not http,r
            assert r['sw'] if sw else True,r
            if candidate:assert not st['earthCreated'] and not st['earthMask'] and not any(x['id']=='earth' for x in st['contexts']),r
            return r
        try:
            if MODE=='compare':
                for i in range(int(os.getenv('REPS','2'))):
                    for candidate in ([False,True] if i%2==0 else [True,False]):
                        m3.OVERLAY=overlay(candidate)
                        c,pg,err,http=await open_context()
                        await check(pg,('m5' if candidate else 'm4')+f'-cold-{i+1}',candidate,err,http);await c.close()
            elif MODE=='cache':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context('allow')
                await check(pg,'cold',True,err,http);await install(pg)
                await check(pg,'repeat',True,err,http,sw=True)
                await c.set_offline(True)
                await check(pg,'offline',True,err,http,sw=True);await c.close()
            elif MODE=='reload-no-readback':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context('allow')
                await check(pg,'cold-no-readback',True,err,http,require_exact=False,skip_readback=True)
                await install(pg)
                await check(pg,'same-tab-repeat',True,err,http,sw=True)
                await c.close()
            elif MODE=='cache-diagnostic':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context('allow')
                await check(pg,'cold',True,err,http);await install(pg)
                await check(pg,'same-tab-repeat',True,err,http,sw=True)
                await pg.close()
                pg=await c.new_page()
                pg.on('pageerror',lambda e:err.append(str(e)))
                pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None)
                await check(pg,'fresh-tab-repeat',True,err,http,sw=True)
                await c.close()
            elif MODE=='card':
                for candidate in [False,True]:
                    m3.OVERLAY=overlay(candidate,card=True)
                    c,pg,err,http=await open_context()
                    key='m5' if candidate else 'm4'
                    await check(pg,key,candidate,err,http)
                    await pg.evaluate("()=>_dbg.openTab('profile')")
                    await m3.until(pg,"document.body.classList.contains('on-profile')",timeout=20000)
                    assert not await pg.locator('.prof-foot').count(),'incorrect fallback label before card'
                    if candidate:assert not await pg.evaluate('()=>!!_dbg.earth'),'profile initialized satellite renderer'
                    report[key]['profileBeforeCardOK']=True
                    await pg.evaluate("()=>_dbg.openTab('countries')")
                    await m3.until(pg,"_dbg.globe.hi instanceof Map",timeout=60000)
                    await pg.wait_for_timeout(100)
                    # Compare exact same real share-card satellite snapshot.
                    # No photo upload, share action or persistence.
                    s=await pg.evaluate("""async()=>{const f=await window.__m5CardSnapshot();if(!f)throw Error('satellite snapshot is unavailable');const cv=f(384,384,170,15,45);if(!cv)throw Error('snapshot draw failed');const data=cv.getContext('2d').getImageData(0,0,384,384).data;
                    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('');return {hash,earthCreated:!!_dbg.earth,mode:_dbg.earth.mode,mask:!!_dbg.earth.maskTex,gl:_dbg.earth.gl.getError(),pixels:data.length,contexts:window.__m5Contexts,maskMs:window.__m5MaskMs||[]}}""")
                    report[key]['card']=s;print('CARD',key,s,flush=True);assert s['earthCreated'] and s['mask'] and s['mode']=='scheme' and not s['gl'],s
                    await pg.evaluate("()=>_dbg.openTab('profile')")
                    await m3.until(pg,"document.body.classList.contains('on-profile')",timeout=20000)
                    assert not await pg.locator('.prof-foot').count(),'incorrect fallback label'
                    await c.close()
                assert report['m4']['card']['hash']==report['m5']['card']['hash'],report
                (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2))
            elif MODE=='install-offline':
                m3.OVERLAY=overlay(True);c,pg,err,http=await open_context('allow')
                await pg.goto(m3.BASE+'tests/fixtures/trips_main.json')
                await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                await m3.until(pg,"navigator.serviceWorker.controller",timeout=120000);await c.set_offline(True)
                await check(pg,'install-only-offline',True,err,http,sw=True);await c.close()
            else:raise ValueError(MODE)
        finally:await b.close()
    summaries(report)
if __name__=='__main__':asyncio.run(main())
