"""Alternate M3 vs M4 with real full-resolution GPU hashes.
Isolated origin and fixture; no changed production files.
"""
import asyncio, json, os, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
# M3 probe name imports its own patch; load it first.
sys.path.insert(0,str(ROOT/'experiments'/'early-start'))
os.environ['PUMP']='1'
os.environ['PACKED']='1'
import probe as m3
# When executed as __main__, our file is not 'probe' in sys.modules.
import importlib.util
spec=importlib.util.spec_from_file_location('m4patch',Path(__file__).with_name('patch.py'))
patch=importlib.util.module_from_spec(spec);spec.loader.exec_module(patch)
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK,install
import hashlib
OUT=ROOT/'.baseline-out'/'m4';OUT.mkdir(parents=True,exist_ok=True)
MODE=os.getenv('MODE','compare')
DPR=int(os.getenv('DPR','1'))
def overlay(candidate):
    o=m3.overlay(True)
    if candidate:
        for path,fn in [('/js/fields.js',patch.fields),('/js/app.js',patch.app)]:
            s,mime=o[path];o[path]=(fn(s),mime)
    return o
STATE="""()=>{let F=_fields,g=_dbg.globe;return {bakes:F.bakes||0,bakePx:F.bakePx||0,scratch:!!F.tScr,scratchCreates:F.m4ScratchCreates||0,scratchDrops:F.m4ScratchDrops||0,baseGen:F.baseGen.slice(),gen:F.gen,radius:g.R,k:g.k,lon:g.lon0,lat:g.lat0,frames:window.__visualFrames.slice(),gl:F.gl.getError(),fieldStep:F.step,at1:!!F.at1,at2:!!F.at2,ob:!!F.fbOB}}"""
async def main():
    report={}
    async with async_playwright() as p:
        opts=dict(headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        async def open_context(sw='block'):
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers=sw,is_mobile=True,has_touch=True)
            await c.add_init_script(m3.INIT)
            await c.route(lambda u:not u.startswith(m3.BASE),lambda r:r.abort())
            pg=await c.new_page();err=[];http=[]
            pg.on('pageerror',lambda e:err.append(str(e)))
            pg.on('console',lambda msg:err.append(msg.text) if msg.type=='error' and 'Content Security Policy' in msg.text else None)
            pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None)
            return c,pg,err,http
        async def check(pg,label,candidate,err,http,sw=False,restore=False):
            print('START',label,flush=True)
            if not restore:await pg.goto(m3.BASE,wait_until='domcontentloaded',timeout=90000)
            await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
            r=await pg.evaluate(m3.TIMINGS);st=await pg.evaluate(STATE)
            h=await pg.evaluate(READBACK)
            r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest()
            for k in ('sw','bootStrips','ready','ice','glErrors','gen','baseGen'):r[k]=h[k]
            frames=st.pop('frames');marks=r['marks'];start=r['fcp'];end=marks.get('w-end',0)
            dt=[y-x for x,y in zip(frames,frames[1:]) if x>=start and y<=end]
            if dt:
                sorted_dt=sorted(dt);st['splashFrames']={'n':len(dt),'p95':round(sorted_dt[min(len(dt)-1,int(.95*len(dt)))],1),'peak':round(max(dt),1),'over25':sum(x>25 for x in dt)}
            r['state']=st;r['pageErrors']=err[:];r['httpErrors']=http[:]
            report[label]=r
            (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2))
            print('RESULT',label,json.dumps({'fcp':r['fcp'],'base':marks['w-fields']-start,'height':marks['w-hl']-start,'end':end-start,'state':st,'sw':r['sw'],'hash':r['baseHash'][:12],'errors':err+http+r['glErrors']}),flush=True)
            assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'],r
            assert r['ready'] and r['ice'] and r['canvas']=='globe' and not r['glErrors'] and not st['gl'] and not err and not http,r
            assert r['sw'] if sw else True,r
            if candidate:assert st['scratchDrops']>=1,r
            return r
        try:
            if MODE=='compare':
                for i in range(int(os.getenv('REPS','2'))):
                    for candidate in ([False,True] if i%2==0 else [True,False]):
                        m3.OVERLAY=overlay(candidate)
                        c,pg,err,http=await open_context()
                        await check(pg,('m4' if candidate else 'm3')+f'-cold-{i+1}',candidate,err,http)
                        await c.close()
            elif MODE=='cache':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context('allow')
                await check(pg,'cold',True,err,http);await install(pg)
                await check(pg,'repeat',True,err,http,sw=True)
                await c.set_offline(True)
                await check(pg,'offline',True,err,http,sw=True)
                await c.close()
            elif MODE=='restore':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context()
                await check(pg,'before',True,err,http)
                await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');__lc.loseContext();}")
                await m3.until(pg,"_fields.lost&&!_fields.ok&&_fields.gl.isContextLost()",timeout=15000)
                await pg.evaluate("()=>__lc.restoreContext()")
                await m3.until(pg,"_fields.restoredN>0&&!_fields.gl.isContextLost()",timeout=120000)
                await check(pg,'after',True,err,http,restore=True)
                await c.close()
            elif MODE=='mixed':
                # Inject one actual LUT transition between strips during boot.
                # No mutation of Store or persisted data, and the next render
                # reselects the fixture map. Mixed half must be caught up.
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context()
                await pg.add_init_script("""(()=>{let f;Object.defineProperty(window,'_fields',{configurable:true,get(){return f},set(v){f=v;const strip=v.strip;v.strip=function(j){strip.call(this,j);if(!window.__m4Mixed&&j.type==='boot'&&j.i===1&&this.lastG&&this.ids){
                    const g=this.lastG,styles=new Map(g.styles);const id=[...styles.keys()][0];if(!id)throw Error('empty fixture');
                    styles.set(id,styles.get(id)==='visited'?'wish':'visited');const old=this.gen;
                    this.setLut(g,styles,g.selected,g.plans||0,g.isoOf||(()=>null),null);
                    window.__m4Mixed={old,changed:this.gen};
                }}}})})()""")
                await check(pg,'mixed',True,err,http)
                report['injection']=await pg.evaluate("()=>window.__m4Mixed")
                assert report['injection'] and report['injection']['changed']>report['injection']['old'],report
                assert report['mixed']['state']['bakes']>0,report
                (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2))
                await c.close()
            elif MODE=='install-offline':
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context('allow')
                await pg.goto(m3.BASE+'tests/fixtures/trips_main.json')
                await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                await m3.until(pg,"navigator.serviceWorker.controller",timeout=120000)
                await c.set_offline(True)
                await check(pg,'install-only-offline',True,err,http,sw=True)
                await c.close()
            elif MODE=='update':
                # Force a different ownership LUT then restore the original
                # fixture style. Test regeneration with the released scratch.
                m3.OVERLAY=overlay(True)
                c,pg,err,http=await open_context()
                await check(pg,'before',True,err,http)
                r=await pg.evaluate("""()=>{const f=_fields,g=_dbg.globe;_dbg.ui.touched=true;const original=g.styles;window.__m4OldStyles=original;const s=new Map(original);const id=[...s.keys()][0];if(!id)throw Error('fixture has no styles');s.set(id,s.get(id)==='visited'?'wish':'visited');g.styles=s;g.dirty=true;return {gen:f.gen,old:g.styles.get(id),id}}""")
                await m3.until(pg,f"_fields.gen>{r['gen']}&&_fields.baseGen.every(x=>x===_fields.gen)&&_fields.m4ScratchCreates>0",timeout=60000)
                report['changed']=await pg.evaluate(STATE);report['changed'].pop('frames',None)
                await pg.evaluate("()=>{_dbg.globe.styles=window.__m4OldStyles;_dbg.globe.dirty=true}")
                await m3.until(pg,f"_fields.gen>{report['changed']['gen']}&&_fields.baseGen.every(x=>x===_fields.gen)",timeout=60000)
                await check(pg,'reverted',True,err,http,restore=True)
                await c.close()
            else:raise ValueError(MODE)
        finally:await b.close()
    print('M4 PASS',MODE,flush=True)
if __name__=='__main__':asyncio.run(main())
