"""M12g cold-start A/B. Real application on isolated local synthetic fixture."""
import asyncio,os,sys,json,hashlib,statistics,math,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];CONTROL=Path(sys.argv[1]).resolve();CANDIDATE=Path(sys.argv[2]).resolve();PREVIEW=CONTROL
assert (CONTROL/'M12G-PREVIEW.txt').exists() and (CANDIDATE/'M12G-PREVIEW.txt').exists()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
# Reuse the measured M12 metrics, rather than changing instrumentation.
prior=(ROOT/'experiments/m12/probe.py').read_text()
exec(prior[prior.index('M8='):prior.index('report={')])
REQUESTS=[]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(PREVIEW),**kw)
    def log_message(self,*a):pass
    def do_GET(self):
        REQUESTS.append(self.path.split('?')[0])
        delay=float(os.getenv('PACK_DELAY_MS','0'))/1000
        if delay and self.path.split('?')[0]=='/img/fv4/base.webp':
            data=(PREVIEW/'img/fv4/base.webp').read_bytes()
            self.send_response(200);self.send_header('Content-Type','image/webp');self.send_header('Content-Length',str(len(data)));self.end_headers()
            try:
                for i in range(0,len(data),65536):
                    self.wfile.write(data[i:i+65536]);self.wfile.flush();time.sleep(delay)
            except (BrokenPipeError,ConnectionResetError):pass
            return
        return super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
GPU=os.getenv('GPU','swiftshader');DPR=int(os.getenv('DPR','1'));ROUNDS=int(os.getenv('ROUNDS','1'))
VARS=os.getenv('VARS','control,frame,native,prewarm,full').split(',')
SCENARIOS=os.getenv('SCENARIOS','cold').split(',')
OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'screen-results.json')))
POSE=os.getenv('POSE','0')=='1'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1'
F={'control':'','frame':'&m12frame=1','native':'&m12coldnative=1','prewarm':'&m12prewarm=1','full':'&m12frame=1&m12coldnative=1&m12prewarm=1','native-frame':'&m12frame=1&m12coldnative=1','prewarm-frame':'&m12frame=1&m12prewarm=1','full-all':'&m12frame=2&m12coldnative=1&m12prewarm=2'}
F['candidate']=F['full']+'&m12frings=1'
F['uniform']=F['full']+'&m12funiform=1'
F['both']=F['full']+'&m12frings=1&m12funiform=1'
F['candidate-all']=F['full']+'&m12frings=2'
F['queue']=F['full']+'&m12fqueue=1'
F['partial']=F['full']+'&m12gstream=1'
extra=(ROOT/'experiments/m11/probe.py').read_text()
exec(extra[extra.index('POSES='):extra.index('def stats(')])
assert all(v in F for v in VARS)
report={'gpu':GPU,'rounds':ROUNDS,'dpr':DPR,'variants':VARS,'scenarios':SCENARIOS,'rows':{},'packDelayMs':float(os.getenv('PACK_DELAY_MS','0')),'status':'diagnostic only; native performance gate remains blocked'}
def save():OUT.write_text(json.dumps(report,indent=2))
def metrics(r):
    m=r['marks']
    return {'fcp':r['fcp'],'app':m.get('w-app'),'prewarm':m.get('w-m12b-prewarm-init'),'fieldsInit':m.get('w-fstart'),'base':m.get('w-fields'),'relief':m.get('w-hl'),'reveal':m.get('w-intro-surface-visible'),'end':m.get('w-end'),'deadline':r['nominalEnd'],'readyFrame':m.get('w-m12b-ready-frame'),'firstFrameFull':(r.get('frameDetail') or {}).get('full'),'fullAtHandoff':(r.get('handoff') or {}).get('reliefFullyFaded'),'hit':r['cpu'],'peak':r['peakTexture'],'timeout':m.get('w-intro-surface-timeout'),'p95':r['splashFrames'].get('p95')}
async def main():
    global PREVIEW
    async with async_playwright() as p:
        args=['--no-sandbox']
        if os.getenv('NETWORK')=='direct':args+=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
        if GPU=='swiftshader':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
        for i in range(ROUNDS):
            for v in (VARS if i%2==0 else VARS[::-1]):
                PREVIEW=CANDIDATE if v in ['candidate','uniform','both','candidate-all','queue','partial'] else CONTROL
                name=f'{v}-{i+1}';row=report['rows'][name]={};save()
                b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
                c=await b.new_context(viewport={'width':int(os.getenv('WIDTH','393')),'height':int(os.getenv('HEIGHT','852'))},device_scale_factor=DPR,service_workers='allow',is_mobile=True,has_touch=True)
                await c.add_init_script(INIT+';'+OBS+';'+M8)
                if os.getenv('NETWORK')!='direct':await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
                errors=[]
                async def newpage():
                    pg=await c.new_page();pg.on('pageerror',lambda e:errors.append(str(e)));return pg
                pg=await newpage()
                async def launch(s,sw):
                    print('START',name,s,flush=True);start_requests=len(REQUESTS)
                    await pg.goto(BASE+Q+F[v],wait_until='domcontentloaded',timeout=90000)
                    await until(pg,"window._fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
                    try:await asyncio.wait_for(until(pg,"performance.getEntriesByName('w-end').length",timeout=5000),8)
                    except (TimeoutError,asyncio.TimeoutError):pass
                    r=await pg.evaluate(METRIC);r['frameDetail']=await pg.evaluate("performance.getEntriesByName('w-m12b-ready-frame').at(-1)?.detail??null");m=r['marks'];r['splashFrames']=frames([x for x in r.pop('frames') if (r.get('fcp') or 0)<=x<=m.get('w-end',m.get('w-intro-surface-visible',float('inf')))]);r['splashEndMissing']='w-end' not in m;r['longCount']=len(r.pop('long'));r['pageErrors']=errors[:];r['nominalEnd']=(r.get('handoff') or {}).get('plannedEnd') or (r['fcp']+3500 if r['fcp'] is not None else None)
                    r['httpAssetRequests']={n:sum(x.endswith('/'+n) for x in REQUESTS[start_requests:]) for n in ['base.webp','hl6-2048-packed-experiment.webp']}
                    r['heightResourceEntries']=await pg.evaluate("performance.getEntriesByType('resource').filter(x=>x.name.includes('hl6-2048-packed')).map(x=>({name:x.name,initiator:x.initiatorType,transfer:x.transferSize,start:x.startTime,end:x.responseEnd}))")
                    r['phases']=metrics(r);r['rings']=await pg.evaluate("""()=>{const e=performance.getEntriesByName('w-m12f-rings-ready').at(-1),c=performance.getEntriesByName('w-m12f-rings-claimed').at(-1),f=_fields;return {ready:e?.startTime,worker:e?.detail,claimed:c?.startTime,fallback:performance.getEntriesByName('w-m12f-rings-fallback').length,groups:_dbg.globe.lo.size,renderer:f.gl.getParameter(f.gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||f.gl.RENDERER),sent:f.m12fUniformSent,skipped:f.m12fUniformSkipped}}""")
                    r['queue']=await pg.evaluate("()=>({enabled:!!_fields.m12fQueue,tasks:_fields.m12fTaskN||0,marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('w-m12f-queue-')).map(m=>[m.name,m.startTime])})")
                    r['pack']={k:round(v,2) for k,v in m.items() if k.startswith('w-m3-') and any(x in k for x in ['pack','post','decode','bytes','take'])}
                    r['baseResourceEntries']=await pg.evaluate("performance.getEntriesByType('resource').filter(x=>x.name.endsWith('/img/fv4/base.webp')).map(x=>({start:x.startTime,end:x.responseEnd,size:x.encodedBodySize}))")
                    r['borderRequests']=sum(x.endswith('/data/borders-lo.json') for x in REQUESTS[start_requests:])

                    row[s]=r;save();print('TIMINGS',name,s,json.dumps(r['phases']),flush=True)
                    assert r['ready'] and r['relief'] and r['ice'] and not r['gl'] and r['visible']=='globe' and r['sw']==sw,r
                    assert not r['pageErrors'],r
                    if os.getenv('FUNCTIONAL_ONLY')!='1':
                        # after all timing measurements
                        if os.getenv('NO_READBACK')!='1':
                            h=await asyncio.wait_for(pg.evaluate(READBACK),25);assert not h['glErrors'],h
                            r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest();save()
                            if POSE:r['poses']=await asyncio.wait_for(pg.evaluate(POSES),35)
                            save()
                        # Fixed 1-second rotating globe, uses the real application loop.
                        seq=await asyncio.wait_for(pg.evaluate("""async()=>{const g=_dbg.globe,f=_fields;_dbg.ui.touched=true;const old={lon:g.lon0,lat:g.lat0,k:g.k};g.interacting=true;const t0=performance.now(),n0=g._nR||0,ts=[],draw=[];let prev=n0;
                          await new Promise(resolve=>{function step(t){ts.push(t);if(g._nR!==prev){draw.push(g._msR);prev=g._nR;}g.lon0=old.lon+(t-t0)*.04;g.dirty=true;if(t-t0<1200)requestAnimationFrame(step);else resolve();}requestAnimationFrame(step)});
                          g.interacting=false;g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.dirty=true;return{ts,draw,rendered:(g._nR||0)-n0,gl:f.gl.getError(),step:f.step};}"""),25)
                        r['movingFrames']=frames(seq.pop('ts'));r['movingFrames'].update(seq);save()
                    r['uniforms']=await pg.evaluate("()=>({sent:_fields.m12fUniformSent||0,skipped:_fields.m12fUniformSkipped||0})")
                    save();print('RESULT',name,s,json.dumps(r['phases']),flush=True)
                try:
                    if 'cold'in SCENARIOS:await launch('cold',False)
                    if any(s in SCENARIOS for s in ['installed','offline','reload']):
                        await pg.goto(BASE+'tests/fixtures/trips_main.json')
                        await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                        await until(pg,'navigator.serviceWorker.controller',timeout=120000)
                        await pg.close();pg=await newpage()
                        if 'installed'in SCENARIOS:await launch('installed',True);await pg.close();pg=await newpage()
                        if 'offline'in SCENARIOS:await c.set_offline(True);await launch('offline',True)
                        if 'reload'in SCENARIOS:await launch('reload',True)
                finally:await b.close();save()
    checked=[r for g in report['rows'].values() for r in g.values() if 'baseHash'in r]
    report['exactHashes']=len(checked)>=2 and len({(r['baseHash'],r['heightHash']) for r in checked})==1
    if POSE:report['exactPoseHashes']=len(checked)>=2 and len({tuple(x['hash'] for x in r['poses']) for r in checked})==1
    timed=[r for g in report['rows'].values() for r in g.values() if 'phases' in r]
    report['allNominalFull']=bool(timed) and all(r['phases']['fullAtHandoff'] and max(r['phases']['base'],r['phases']['relief'])<=r['nominalEnd'] and r['phases']['reveal']<=r['nominalEnd'] for r in timed)
    save()
try:asyncio.run(main())
finally:srv.shutdown()
