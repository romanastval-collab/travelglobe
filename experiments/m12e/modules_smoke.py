"""Fast deterministic module and offline import test, without rendering the full running app."""
import asyncio, functools, http.server, hashlib, json, os, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright
CONTROL,CANDIDATE=map(lambda p:Path(p).resolve(),sys.argv[1:3])
PREVIEW=CONTROL
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(PREVIEW),**kw)
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/'
out={}
async def run():
    global PREVIEW
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),
            args=['--no-sandbox','--no-proxy-server','--disable-background-networking','--disable-gpu'])
        for n,PREVIEW in [('control',CONTROL),('candidate',CANDIDATE)]:
            c=await b.new_context(service_workers='allow')
            pg=await c.new_page()
            errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
            await pg.goto(base+'tests/fixtures/trips_main.json')
            if n=='candidate':
                await asyncio.wait_for(pg.evaluate("""async()=>{await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
                if(!navigator.serviceWorker.controller) await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));}"""),50)
                cached=await pg.evaluate("""async()=>Object.fromEntries(await Promise.all(['cards-core.js','cards.js'].map(async n=>[n,!!await caches.match('/js/'+n)])))""")
                assert all(cached.values()),cached
                await c.set_offline(True)
            else: cached={}
            r=await asyncio.wait_for(pg.evaluate("""async candidate=>{
                const g=await import('/js/globe.js'),s=await import('/js/store.js');
                const store={data:{home:{lon:8,lat:44}},counted:[],countries:[],cityCount:0,continentsVisited:0,world:()=>({pct:0}),catalog:[{}]};
                const rings=g.prepareRings({'111':[[0,30,25,30,25,55,0,55,0,30]],'222':[[30,10,45,10,45,30,30,30,30,10]]});
                const a={base:'#9B6BFF',ink:'#AB83FF'},c=document.createElement('canvas');c.width=580;c.height=600;
                const record=await import(candidate?'/js/cards-core.js':'/js/cards.js');
                record.drawRecordGlobe(c,store,rings,{lon:15,lat:40},a);
                async function hash(c){const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');}
                const recordHash=await hash(c);
                const before=performance.getEntriesByType('resource').some(x=>x.name.endsWith('/cards.js'));
                const m=await import('/js/cards.js');
                const cv=await m.passportCard({store,rings,format:'card',acc:a});
                const result={recordHash,passportHash:await hash(cv),w:cv.width,h:cv.height,shareBefore:before,exports:['passportCard','countryCard','cityCard','tipsCard','yearCard','drawRecordGlobe','freeCanvas'].every(k=>typeof m[k]==='function')};
                record.freeCanvas(c,cv);result.released=c.width===0&&cv.width===0;return result;
            }""",n=='candidate'),60)
            r['offline']=n=='candidate';r['cached']=cached;r['errors']=errors;out[n]=r
            print(n,r,flush=True)
            assert r['exports'] and r['released'] and not errors
            await c.close()
        await b.close()
    out['exact']=all(out['control'][k]==out['candidate'][k] for k in ['recordHash','passportHash','w','h'])
    assert out['exact'] and not out['candidate']['shareBefore']
try: asyncio.run(run())
finally:
    Path(__file__).with_name('module-results.json').write_text(json.dumps(out,indent=2))
    srv.shutdown()
