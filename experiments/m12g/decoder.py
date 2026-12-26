"""Real early script / real Worker with exact assets, deterministic delayed response."""
import asyncio,os,sys,time,json,http.server,threading,functools
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve()
class HTTP(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/test':
   b=b'<!doctype html><script src="/js/fields-early-m3.js"></script>';self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
  if path=='/img/fv4/base.webp':
   b=(P/'img/fv4/base.webp').read_bytes();self.send_response(200);self.send_header('Content-Type','image/webp');self.send_header('Content-Length',str(len(b)));self.end_headers()
   try:
    for i in range(0,len(b),65536):
     self.wfile.write(b[i:i+65536]);self.wfile.flush();time.sleep(.075)
   except (BrokenPipeError,ConnectionResetError):pass
   return
  return super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(HTTP,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/test?m7early=1&m12coldnative=1&m12relief=1&m12frecovery=1&m12grecovery=1'
out={}
def save():Path(__file__).with_name('decoder-results.json').write_text(json.dumps(out,indent=2))
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--no-proxy-server'])
  try:
   for name in ('control','stream','release'):
    c=await b.new_context(service_workers='block');pg=await c.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    await pg.goto(base+('&m12gstream=1' if name!='control' else ''),wait_until='domcontentloaded')
    r=await asyncio.wait_for(pg.evaluate("""async mode=>{
     const api=window.__m3Early.claim();const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',v)),x=>x.toString(16).padStart(2,'0')).join('');
     const marks=()=>Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('w-m3-')).map(m=>[m.name,m.startTime]));
     const takes=[api.take(0),api.take(1),api.height()];
     if(mode==='release'){
       const statuses=Promise.allSettled(takes);
       while(!marks()['w-m3-post-0'])await new Promise(r=>setTimeout(r,5));
       api.release();const rs=await statuses;const hash=await sha(await api.bytes);api.worker.terminate();return{states:rs.map(v=>v.status),marks:marks(),hash};
     }
     const result=await Promise.all(takes),samples=[];
     for(let group of result)for(let part of group)for(let im of part){
       const ca=document.createElement('canvas');ca.width=16;ca.height=16;let ctx=ca.getContext('2d',{willReadFrequently:true});
       let vals=[];for(const [x,y] of [[0,0],[Math.floor(im.width/2),Math.floor(im.height/2)],[im.width-16,im.height-16]]){
         ctx.drawImage(im,x,y,16,16,0,0,16,16);vals.push(await sha(ctx.getImageData(0,0,16,16).data));}
       samples.push({w:im.width,h:im.height,vals});im.close();
     }
     const hash=await sha(await api.bytes);api.worker.terminate();return{samples,hash,marks:marks()};
    }""",name),35)
    r['errors']=errors;assert not errors,errors;out[name]=r;save();print(name,json.dumps({k:v for k,v in r.items() if k!='samples'}),flush=True);await c.close()
   a,z=out['control'],out['stream'];m=z['marks']
   assert a['samples']==z['samples'] and a['hash']==z['hash'];assert m['w-m3-post-0']<m['w-m3-pack-eof']<=m['w-m3-take-0'];assert m['w-m3-post-1']<=m['w-m3-hl-post'];assert out['release']['states']==['rejected']*3 and 'w-m3-post-1' not in out['release']['marks'];assert out['release']['hash']==a['hash']
   out['exactSampleCount']=len(a['samples'])*3;out['exactBitmapDimensions']=True;out['leadMs']=m['w-m3-pack-eof']-m['w-m3-post-0'];save()
  finally:await b.close()
try:asyncio.run(run())
finally:save();srv.shutdown()
