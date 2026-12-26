"""Actual local preview A/B using synthetic history, no user data, no production URLs.
Software timing is diagnostic. Compare raster work and exact texture/field samples.
"""
import asyncio, json, os, sys, http.server, threading, functools, math, statistics
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
PREVIEW=Path(sys.argv[1]).resolve();OUT=Path(sys.argv[2]).resolve();OUT.mkdir(parents=True,exist_ok=True)
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1&m12hprofile=1&m12hretain=1&m12hlifecycle=1&m12jprofile=1&m12jverify=1&m12ktrace=1&m12kbuffer=1&m12kreliefwake=1'
# Reuse tested M12k and M10 routines, without executing their module-level runners.
def constants(path,names):
    import ast
    tree=ast.parse(path.read_text());out={}
    for node in tree.body:
        if isinstance(node,ast.Assign) and isinstance(node.targets[0],ast.Name) and node.targets[0].id in names:
            out[node.targets[0].id]=ast.literal_eval(node.value)
    return out
globals().update(constants(ROOT/'experiments/m12k/native_qa.py',{'PIXELS','READY','MOTION'}))
globals().update(constants(ROOT/'experiments/m10/visual_probe.py',{'COMET','POSE'}))
DATA=json.loads((ROOT/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''(()=>{localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v)})()'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
AUDIT="""()=>{const g=_dbg.globe,p=CanvasRenderingContext2D.prototype,keys=['fill','stroke','fillRect','clearRect','arc','lineTo','moveTo','createLinearGradient','createRadialGradient','createConicGradient','clip','drawImage','strokeText','fillText'],counts={},old={};for(const k of keys){counts[k]=0;old[k]=p[k];p[k]=function(...args){if(this.canvas===g.canvas)counts[k]++;return old[k].apply(this,args)}}try{g.dirty=true;g.render()}finally{for(const k of keys)p[k]=old[k]}return {counts,pose:[g.cx,g.cy,g.R,g.k,g.lon0,g.lat0],routes:_dbg.pathRoutes.map.size,gl:_fields.gl.getError(),map:g.mapMode,canvas:[g.canvas.width,g.canvas.height]}}"""
START="""()=>({marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>['w-fields','w-m12k-full-submitted','w-m12-splash-clock','w-end'].includes(x.name)).map(x=>[x.name,Math.round(x.startTime)])),full:_fields.m12kReceipt.full,base:_fields.baseGen,gen:_fields.gen,renderer:(()=>{const gl=_fields.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})(),splashRemoved:!document.querySelector('#splash'),wait:document.documentElement.classList.contains('still-wait-surface')})"""
def stats(xs):
    d=sorted(y-x for x,y in zip(xs,xs[1:]));return {'n':len(d),'p95':round(d[math.ceil(.95*len(d))-1],1),'max':round(max(d),1)} if d else {'n':0}
report={}
def save(): (OUT/'results.json').write_text(json.dumps(report,indent=2))
async def shot(pg,path,row):
 try: await pg.screenshot(path=str(path),timeout=10000)
 except Exception as e: row.setdefault('screenshotErrors',[]).append([path.name,str(e)[:160]])
async def main():
 async with async_playwright() as p:
  args=['--no-sandbox']
  if os.getenv('SOFTWARE','1')=='1':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
  try:
   for tag,flag in [('B','&m13visual=1'),('A','')]:
    c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=int(os.getenv('DPR','1')),service_workers='block',is_mobile=True,has_touch=True)
    await c.add_init_script(INIT);await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
    pg=await c.new_page();err=[];http=[]
    pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
    print(tag,'start',flush=True);await pg.goto(BASE+Q+flag,wait_until='domcontentloaded',timeout=90000)
    row=report.setdefault(tag,{'scenes':{},'comets':{}});save()
    row['splash']=await pg.evaluate("""()=>{let rules=[];for(const s of document.styleSheets)try{for(const r of s.cssRules)if(r.selectorText?.includes('still388')&&r.style?.animationTimingFunction)rules.push([r.selectorText,r.style.animationTimingFunction])}catch{};return {class:document.documentElement.className,rules,animations:document.getAnimations().map(a=>({type:a.animationName,timing:a.effect.getTiming()}))}}""")
    row['splashCapture']='No startup screenshot in timed pass; document animation properties captured.'
    await pg.wait_for_function(READY,timeout=120000,polling=200);row['startup']=await pg.evaluate(START);row['pixels']=await pg.evaluate(PIXELS);save()
    print(tag,'ready',row['startup'],flush=True)
    for name,lon,lat,k in ([('overview',15,45,1)]+([('pacific',-145,-15,1)] if os.getenv('FULL_POSES')=='1' else [])+([('alps',8.2,46.2,2.4)] if os.getenv('FULL_ZOOM')=='1' else [])):
     a=await pg.evaluate(POSE,{'variant':'D','lon':lon,'lat':lat,'k':k});await pg.wait_for_timeout(500)
     a=await pg.evaluate(POSE,{'variant':'D','lon':lon,'lat':lat,'k':k})
     audit=await pg.evaluate(AUDIT);row['scenes'][name]={'field':a,'audit':audit};save()
     await shot(pg,OUT/f'{tag}-{name}.png',row);print(tag,name,a['hash'][:12],flush=True)
    await pg.evaluate(POSE,{'variant':'D','lon':15,'lat':45,'k':1})
    for n in range(3):
     row['comets'][str(n)]={}
     for u in [.18,.45,.82,.98]:
      r=await pg.evaluate(COMET,{'variant':'D','n':n,'u':u});row['comets'][str(n)][str(u)]=r
      if u==.45 and n==0:await shot(pg,OUT/f'{tag}-comet{n}.png',row)
     save();print(tag,'comet',n,row['comets'][str(n)]['0.45']['counts'],flush=True)
    row['map']=await pg.evaluate("""()=>{const g=_dbg.globe;g.mapMode=true;g.dirty=true;g.render();g.checkSky(g.cx,g.cy,g.R,true);return {sky:__m4SkyProbe.state(),rect:g.mapRect(),gl:_fields.gl.getError()}}""")
    row['mapAudit']=await pg.evaluate(AUDIT);await shot(pg,OUT/f'{tag}-map.png',row);save()
    await pg.evaluate("""async()=>{const g=_dbg.globe;g.mapMode=false;const p=await import('./js/pass.js');p.setGlobeSkin('b');g.dirty=true;g.render()}""")
    await pg.evaluate(POSE,{'variant':'D','lon':15,'lat':45,'k':1});row['blueAudit']=await pg.evaluate(AUDIT);await shot(pg,OUT/f'{tag}-blue.png',row);save()
    if os.getenv('MOTION')=='1':
     motion=await asyncio.wait_for(pg.evaluate(MOTION),timeout=30);row['motion']=[{**{k:v for k,v in m.items() if k not in ('ts','draw','steps')},'frame':stats(m['ts'])} for m in motion]
    row['errors']=err;row['httpErrors']=http;save();await c.close();print(tag,'done',flush=True)
  finally:await b.close()
  if 'A' not in report:return
  a,b=report['A'],report['B'];report['comparison']={'pixelsEqual':a['pixels']==b['pixels'],'fieldHashesEqual':{k:a['scenes'][k]['field']['hash']==b['scenes'][k]['field']['hash'] for k in a['scenes']},'cometCountsEqual':all(a['comets'][n][u]['counts']==b['comets'][n][u]['counts'] for n in a['comets'] for u in a['comets'][n]),'cometsNoInsidePixels':all(not r['inside'] for x in (a,b) for n in x['comets'].values() for r in n.values()),'noErrors':not(a['errors']+b['errors']+a['httpErrors']+b['httpErrors'])};save();print(report['comparison'],flush=True)
try:asyncio.run(main())
finally:srv.shutdown()
