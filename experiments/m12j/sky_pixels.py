"""Consecutive actual Canvas2D frames; same runtime, only m12jcomet differs."""
import asyncio,functools,http.server,threading,os,sys,json
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve();OUT=Path(__file__).with_name('sky-pixel-results.json')
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path.startswith('/sky-test'):
   b=b'<!doctype html><html><body style="background:#040508"><canvas id="globe"></canvas><div class="lights">'+b'<i></i>'*8+b'</div></body></html>'
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
out={'status':'started','rows':{}}
def save():OUT.write_text(json.dumps(out,indent=2))
SCRIPT="""async()=>{
 const {attachSky}=await import('/js/sky401.js');
 const g={lon0:15,lat0:45,cx:128,cy:256,R:105,k:1,mapMode:false,textured:true,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
 attachSky(g);const p=window.__m4SkyProbe,star=document.querySelector('.sky397-stars'),rows=[];
 async function hash(c){const b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')}
 const old=performance.now;Object.defineProperty(performance,'now',{value:()=>1000,configurable:true});
 try {
   const phases=Array.from({length:31},(_,i)=>i/30);
   for(const v of ['A','B','C','D']){
    for(const [x,y,r] of (['C','D'].includes(v)?[[128,256,105],[130.2,170.8,118.3],[122.7,310.4,86.2]]:[[128,256,105]])){
     g.cx=x;g.cy=y;g.R=r;p.reset(v,true);g.checkSky(x,y,r,false);
     const sky=await hash(star);
     for(let n=0;n<3;n++){const q=await p.sequence(n,phases);p.stop();rows.push({key:[v,x,y,r,n].join('/'),sky,...q})}
    }
   }
   p.reset('D',true);g.lon0+=20;g.lat0-=5;g.checkSky(g.cx,g.cy,g.R,false);return {rows,rotatedSky:await hash(star)};
 }finally{Object.defineProperty(performance,'now',{value:old,configurable:true});p.stop();}
}"""
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--no-proxy-server'])
  try:
   for dpr in [1,2.5]:
    for v in ['control','candidate']:
     c=await b.new_context(viewport={'width':256,'height':512},device_scale_factor=dpr,reduced_motion='reduce',service_workers='block')
     pg=await c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
     try:
      await pg.goto(f'http://127.0.0.1:{srv.server_port}/sky-test?m4visual=1&m11sky=1&m8perf=1&m12fsky=1&m12gsky=1'+('&m12jcomet=1' if v=='candidate' else ''))
      r=await asyncio.wait_for(pg.evaluate(SCRIPT),65);r['errors']=errs;out['rows'][f'{dpr}/{v}']=r;save();print('DONE',dpr,v,len(r['rows']),flush=True)
     finally:await c.close()
  finally:await b.close()
 summary=[]
 for dpr in [1,2.5]:
  a=out['rows'][f'{dpr}/control'];b=out['rows'][f'{dpr}/candidate'];assert len(a['rows'])==len(b['rows'])
  for x,y in zip(a['rows'],b['rows']):
   assert x['key']==y['key'] and x['rect']==y['rect']
   exact=[h==j for h,j in zip(x['hashes'],y['hashes'])]
   summary.append({'dpr':dpr,'key':x['key'],'exactFrames':sum(exact),'frames':len(exact),'skyExact':x['sky']==y['sky'],'clearAreaRatio':y['clear']/x['clear'],'failedFrames':[i for i,z in enumerate(exact) if not z]})
  assert a['rotatedSky']==b['rotatedSky'] and not a['errors'] and not b['errors']
 out['summary']=summary;out['status']='PASS' if all(x['exactFrames']==x['frames'] and x['skyExact'] for x in summary) else 'REJECT';save()
 print(out['status'],sum(x['exactFrames'] for x in summary),sum(x['frames'] for x in summary),flush=True)
try:asyncio.run(run())
finally:save();srv.shutdown()
