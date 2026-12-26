"""M13 vs M13b real Canvas/WebGL equality outside timed QA.
Uses actual app render routines, deterministic fixture + poses + phases, no image editing.
"""
import asyncio, json, os, sys, pathlib, ast, threading, functools, http.server
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
A,B,OUT=map(pathlib.Path,sys.argv[1:4]);OUT.parent.mkdir(parents=True,exist_ok=True)
def const(path,key):
 return next(ast.literal_eval(n.value) for n in ast.parse(path.read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id==key)
Q=const(ROOT/'experiments/m13/visual_probe.py','Q')+'&m13visual=1'
READY=const(ROOT/'experiments/m12k/native_qa.py','READY')
POSE=const(ROOT/'experiments/m10/visual_probe.py','POSE')
DATA=json.loads((ROOT/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''()=>{localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v)}'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
INIT='('+INIT+')()'
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
servers={}
for tag,p in [('M13',A),('M13b',B)]:
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(p.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();servers[tag]=server
# Hash actual halo draw with same input canvases and palette, plus actual transparent star layer.
HASH=r'''async()=>{const g=_dbg.globe;const p=await import('./js/pass.js');const h=async(ctx)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data)),x=>x.toString(16).padStart(2,'0')).join('');const old=p.PASS.skin;const out={};try{for(const skin of ['g','b']){p.setGlobeSkin(skin);const c=document.createElement('canvas');c.width=393;c.height=852;const ctx=c.getContext('2d',{alpha:true});g.litHalo(ctx,160,196,426,'#FFFFFF');out[skin]=await h(ctx);}}finally{p.setGlobeSkin(old)}return out}'''
report={}
def save():OUT.write_text(json.dumps(report,indent=2))
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   for tag,srv in servers.items():
    base=f'http://127.0.0.1:{srv.server_port}/';c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block');await c.add_init_script(INIT)
    await c.route(lambda u:not u.startswith(base),lambda r:r.abort())
    pg=await c.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    await pg.goto(base+Q,wait_until='commit',timeout=30000);await pg.wait_for_function(READY,timeout=90000,polling=200)
    row=report.setdefault(tag,{'comets':{},'errors':err});row['pose']=await asyncio.wait_for(pg.evaluate(POSE,{'variant':'D','lon':15,'lat':45,'k':1}),35);save()
    row['halo']=await asyncio.wait_for(pg.evaluate(HASH),20);save();print(tag,'halo',row['halo'],flush=True)
    for n in range(3):
     row['comets'][str(n)]=await asyncio.wait_for(pg.evaluate('async(n)=>{__m4SkyProbe.reset("D",true);return await __m4SkyProbe.sequence(n,[.18,.45,.82,.98])}',n),30)
     save();print(tag,'comet',n,row['comets'][str(n)]['hashes'][0][:12],flush=True)
    row['glError']=await pg.evaluate('()=>_fields.gl.getError()');save();await c.close()
  finally:await b.close()
  a,b=report['M13'],report['M13b']
  report['comparison']={'haloEqual':a['halo']==b['halo'],'cometsEqual':a['comets']==b['comets'],'fieldEqual':a['pose']['hash']==b['pose']['hash'],'noErrors':not(a['errors'] or b['errors'] or a['glError'] or b['glError'])};save();print(report['comparison'],flush=True)
try:asyncio.run(main())
finally:
 for srv in servers.values():srv.shutdown();srv.server_close()
