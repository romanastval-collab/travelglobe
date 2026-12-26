"""Actual browser Canvas2D sky and comet pixels, separate from WebGL timings."""
import asyncio,functools,http.server,threading,os,sys,json
from pathlib import Path
from playwright.async_api import async_playwright
PREVIEW=Path(sys.argv[1]).resolve()
CONTROL,CANDIDATE=map(lambda p:Path(p).resolve(),sys.argv[1:3])
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(PREVIEW),**kw)
 def do_GET(self):
  if self.path.startswith('/m12f-sky-test'):
   b=b'<!doctype html><html><body style="background:#040508"><canvas id="globe"></canvas><div class="lights">'+b'<i></i>'*8+b'</div></body></html>'
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/'
out={}
async def run():
 global PREVIEW
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--no-proxy-server'])
  for name,PREVIEW in [('control',CONTROL),('candidate',CANDIDATE)]:
   c=await b.new_context(viewport={'width':256,'height':512},device_scale_factor=1,reduced_motion='reduce',service_workers='block')
   pg=await c.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
   await pg.goto(base+'m12f-sky-test?m4visual=1&m11sky=1&m8perf=1'+'&m12fsky=1'+('&m12gsky=1' if name=='candidate' else ''))
   r=await asyncio.wait_for(pg.evaluate("""async()=>{
     const {attachSky}=await import('/js/sky401.js');
     const g={lon0:15,lat0:45,cx:128,cy:256,R:105,k:1,mapMode:false,textured:true,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
     attachSky(g);const p=window.__m4SkyProbe,star=document.querySelector('.sky397-stars'),trail=[...document.querySelectorAll('.sky397')].find(c=>c!==star),rows=[];
     async function hash(c){const b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return[Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''),b.some(x=>x!==0)]}
     // Deterministic clock for test-only fixed-phase samples.
     const old=performance.now;Object.defineProperty(performance,'now',{value:()=>1000,configurable:true});
     try{
       for(const v of ['A','B','C','D']){
         p.reset(v,true);rows.push({case:v+'-sky',hash:await hash(star)});
         for(let n=0;n<3;n++)for(const u of [.2,.4,.6,.8]){p.sample(n,u);rows.push({case:v+'-'+n+'-'+u,hash:await hash(trail)});p.stop();}
       }
       p.reset('D',true);g.lon0+=20;g.lat0-=5;g.checkSky(g.cx,g.cy,g.R,false);rows.push({case:'rotated sky',hash:await hash(star)});
       const before=star.width;Object.defineProperty(window,'devicePixelRatio',{value:2,configurable:true});g.checkSky(g.cx,g.cy,g.R,false);const after=star.width;
       return {rows,before,after,expected:512}
     }finally{Object.defineProperty(performance,'now',{value:old,configurable:true});p.stop();}
   }"""),50)
   r['errors']=errors;assert not errors;out[name]=r
   await c.close()
  await b.close()
 out['exact']=out['control']['rows']==out['candidate']['rows']
 assert out['exact'] and out['candidate']['after']==out['candidate']['expected']
 print(json.dumps({'exact':out['exact'],'cases':len(out['candidate']['rows']),'DPR':{n:[out[n]['before'],out[n]['after']] for n in ('control','candidate')}}),flush=True)
try:asyncio.run(run())
finally:
 Path(__file__).with_name('sky-pixel-results.json').write_text(json.dumps(out,indent=2));srv.shutdown()
