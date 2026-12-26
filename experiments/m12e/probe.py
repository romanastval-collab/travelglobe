"""M12e cold-start A/B. Real application on isolated local synthetic fixture."""
import asyncio,os,sys,json,hashlib,statistics,math,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];CONTROL=Path(sys.argv[1]).resolve();CANDIDATE=Path(sys.argv[2]).resolve();PREVIEW=CONTROL
assert (CONTROL/'M12B-PREVIEW.txt').exists() and (CANDIDATE/'M12E-PREVIEW.txt').exists()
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
        REQUESTS.append(self.path.split('?')[0]);return super().do_GET()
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
F['candidate']=F['full']
extra=(ROOT/'experiments/m11/probe.py').read_text()
exec(extra[extra.index('POSES='):extra.index('def stats(')])
assert all(v in F for v in VARS)
report={'gpu':GPU,'rounds':ROUNDS,'dpr':DPR,'variants':VARS,'scenarios':SCENARIOS,'rows':{},'status':'diagnostic only; native performance gate remains blocked'}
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
                PREVIEW=CANDIDATE if v=='candidate' else CONTROL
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
                    r=await pg.evaluate(METRIC);r['frameDetail']=await pg.evaluate("performance.getEntriesByName('w-m12b-ready-frame').at(-1)?.detail??null");m=r['marks'];r['splashFrames']=frames([x for x in r.pop('frames') if (r.get('fcp') or 0)<=x<=m['w-end']]);r['longCount']=len(r.pop('long'));r['pageErrors']=errors[:];r['nominalEnd']=(r.get('handoff') or {}).get('plannedEnd') or (r['fcp']+3500 if r['fcp'] is not None else None)
                    r['httpAssetRequests']={n:sum(x.endswith('/'+n) for x in REQUESTS[start_requests:]) for n in ['base.webp','hl6-2048-packed-experiment.webp']}
                    r['heightResourceEntries']=await pg.evaluate("performance.getEntriesByType('resource').filter(x=>x.name.includes('hl6-2048-packed')).map(x=>({name:x.name,initiator:x.initiatorType,transfer:x.transferSize,start:x.startTime,end:x.responseEnd}))")
                    r['phases']=metrics(r);r['cardsAtHandoff']=await pg.evaluate(r"performance.getEntriesByType('resource').filter(x=>/\/cards(?:-core)?\.js$/.test(x.name)).map(x=>({name:x.name.split('/').pop(),bytes:x.encodedBodySize,transfer:x.transferSize,end:x.responseEnd}))")
                    row[s]=r;save()
                    assert r['ready'] and r['relief'] and r['ice'] and not r['gl'] and r['visible']=='globe' and r['sw']==sw,r
                    assert not r['pageErrors'],r
                    if os.getenv('FUNCTIONAL_ONLY')!='1':
                        # after all timing measurements
                        h=await asyncio.wait_for(pg.evaluate(READBACK),25);assert not h['glErrors'],h
                        r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest()
                        if POSE:r['poses']=await asyncio.wait_for(pg.evaluate(POSES),25)
                        # Fixed 1-second rotating globe, uses the real application loop.
                        seq=await asyncio.wait_for(pg.evaluate("""async()=>{const g=_dbg.globe,f=_fields;_dbg.ui.touched=true;const old={lon:g.lon0,lat:g.lat0,k:g.k};g.interacting=true;const t0=performance.now(),n0=g._nR||0,ts=[],draw=[];let prev=n0;
                          await new Promise(resolve=>{function step(t){ts.push(t);if(g._nR!==prev){draw.push(g._msR);prev=g._nR;}g.lon0=old.lon+(t-t0)*.04;g.dirty=true;if(t-t0<1200)requestAnimationFrame(step);else resolve();}requestAnimationFrame(step)});
                          g.interacting=false;g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.dirty=true;return{ts,draw,rendered:(g._nR||0)-n0,gl:f.gl.getError(),step:f.step};}"""),25)
                        r['movingFrames']=frames(seq.pop('ts'));r['movingFrames'].update(seq)
                    if os.getenv('SHARE')=='1':
                        if os.getenv('SKIP_RECORD')!='1':
                            r['records']=await asyncio.wait_for(pg.evaluate("""async core=>{const m=await import(core?'./js/cards-core.js':'./js/cards.js');const c=document.createElement('canvas');c.width=480;c.height=280;const {store,globe}=_dbg;
                              const start=performance.now();m.drawRecordGlobe(c,store,globe.lo,{lon:15,lat:40},{base:'#9B6BFF',ink:'#AB83FF'});
                              const bytes=c.getContext('2d').getImageData(0,0,480,280).data;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
                              m.freeCanvas(c);return {hash,ms:performance.now()-start,cardsRequested:performance.getEntriesByType('resource').some(x=>x.name.endsWith('/cards.js'))};}""",v=='candidate'),60)
                            assert not (v=='candidate' and r['records']['cardsRequested']),r['records']
                        await pg.evaluate("()=>{window.__m12eUserData=localStorage.getItem('moy-globus-data-v1');window.__m12eShareStart=performance.now();document.querySelector('#stats').click()}")
                        await until(pg,"document.querySelector('.share-prev canvas') && !document.querySelector('.share-prev .loading')",timeout=40000)
                        r['shareDOM']=await asyncio.wait_for(pg.evaluate("""()=>{const c=document.querySelector('.share-prev canvas');return {ms:performance.now()-__m12eShareStart,w:c.width,h:c.height,dataSame:__m12eUserData===localStorage.getItem('moy-globus-data-v1'),sendEnabled:!document.querySelector('.pass-share')?.disabled,cardsRequested:performance.getEntriesByType('resource').some(x=>x.name.endsWith('/cards.js')),request:performance.getEntriesByName('w-m12e-cards-request').length,ready:performance.getEntriesByName('w-m12e-cards-ready').length}}"""),15)
                        save()
                        assert r['shareDOM']['dataSame'] and r['shareDOM']['sendEnabled'] and r['shareDOM']['cardsRequested'] and not errors,r['shareDOM']
                        if v=='candidate':assert r['shareDOM']['request']==r['shareDOM']['ready']==1,r['shareDOM']
                        if os.getenv('DOM_ONLY')!='1':
                            r['share']=await asyncio.wait_for(pg.evaluate("""async()=>{const c=document.querySelector('.share-prev canvas'),t=performance.now()-__m12eShareStart;const bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');return {ms:t,hash,w:c.width,h:c.height,dataSame:__m12eUserData===localStorage.getItem('moy-globus-data-v1'),cardsRequested:performance.getEntriesByType('resource').some(x=>x.name.endsWith('/cards.js')),request:performance.getEntriesByName('w-m12e-cards-request').length,ready:performance.getEntriesByName('w-m12e-cards-ready').length}}"""),25)
                            assert r['share']['dataSame'] and r['share']['cardsRequested'] and not errors,r['share']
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
    functional=[r for g in report['rows'].values() for r in g.values() if 'records' in r and 'share' in r]
    report['exactHashes']=len(checked)>=2 and len({(r['baseHash'],r['heightHash']) for r in checked})==1
    if POSE:report['exactPoseHashes']=len(checked)>=2 and len({tuple(x['hash'] for x in r['poses']) for r in checked})==1
    if os.getenv('SHARE')=='1':
        report['exactRecords']=len(functional)>=2 and len({r['records']['hash'] for r in functional})==1
        report['exactShare']=len(functional)>=2 and len({r['share']['hash'] for r in functional})==1
    report['allNominalFull']=bool(checked) and all(r['phases']['fullAtHandoff'] and max(r['phases']['base'],r['phases']['relief'])<=r['nominalEnd'] and r['phases']['reveal']<=r['nominalEnd'] for r in checked)
    save()
try:asyncio.run(main())
finally:srv.shutdown()
