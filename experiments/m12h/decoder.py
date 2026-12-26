"""Same real worker, exact original relief, alternating Blob / ArrayBuffer dispatch.
Full decoded Canvas2D sample (2048×1024), not GPU/native end-to-end timing.
"""
import asyncio,os,sys,http.server,threading,functools,json,statistics
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve()
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/m12h-decode':
   b=b'<!doctype html><title>decoder rig</title>';self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
out={}
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--no-proxy-server'])
  try:
   c=await b.new_context(service_workers='block');pg=await c.new_page()
   await pg.goto(f'http://127.0.0.1:{srv.server_port}/m12h-decode')
   out.update(await asyncio.wait_for(pg.evaluate("""async()=>{
     const blob=await fetch('/img/hl6-2048-packed-experiment.webp').then(r=>r.blob()),buf=await blob.arrayBuffer();
     const hash=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
     const w=new Worker('/js/fields-worker.js'),canvas=new OffscreenCanvas(2048,1024),ctx=canvas.getContext('2d',{willReadFrequently:true}),rows=[];let id=0;
     async function one(kind,record){
       const t=performance.now(),p=kind==='blob'?{blob,w:2048,h:1024}:{buf:buf.slice(0),w:2048,h:1024};
       const im=await new Promise((resolve,reject)=>{
         w.onmessage=e=>e.data.err?reject(Error(e.data.err)):resolve(e.data.out[0][0]);w.onerror=reject;
         w.postMessage({id:++id,strip:1024,parts:[p]},kind==='blob'?[]:[p.buf]);
       }),ms=performance.now()-t;
       if(record){ctx.clearRect(0,0,2048,1024);ctx.drawImage(im,0,0);const rgba=ctx.getImageData(0,0,2048,1024).data;rows.push({kind,ms,width:im.width,height:im.height,hash:await hash(rgba),nonzero:rgba.some(v=>v!==0)});}
       im.close();
     }
     await one('buffer',false);await one('blob',false);
     for(const k of ['buffer','blob','blob','buffer','buffer','blob','blob','buffer'])await one(k,true);
     w.terminate();return{rows,retainedBytes:blob.size,sourceSHA256:await hash(buf),sameBlobSHA256:await hash(await blob.arrayBuffer())};
   }"""),50))
   a=out['rows'];out['exact']=len({x['hash'] for x in a})==1 and all(x['nonzero'] and x['width']==2048 and x['height']==1024 for x in a)
   assert out['exact'] and out['sourceSHA256']==out['sameBlobSHA256']=='049ec026c95dfe991243f065756ed900ca62d73778b13426c5c6a2ef0fd9f142'
   out['medianMs']={k:statistics.median(x['ms'] for x in a if x['kind']==k) for k in ('buffer','blob')};out['status']='PASS'
   print(json.dumps({k:v for k,v in out.items() if k!='rows'}),flush=True)
  finally:await b.close()
try:asyncio.run(run())
except Exception as e:out['failure']=repr(e);raise
finally:Path(__file__).with_name('decoder-results.json').write_text(json.dumps(out,indent=2));srv.shutdown()
