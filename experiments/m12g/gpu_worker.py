"""Real WebGL loss and real app Worker methods in isolated small-canvas rig.
Not a full-application restoration or a native performance test.
"""
import asyncio,sys,os,http.server,threading,functools,json
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve()
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/m12g-rig':
   b=b'<!doctype html><canvas id="gl" width="16" height="16"></canvas>';self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
out={}
def save():Path(__file__).with_name('gpu-worker-results.json').write_text(json.dumps(out,indent=2))
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
  try:
   c=await b.new_context(viewport={'width':160,'height':320},service_workers='block');pg=await c.new_page()
   pg.on('console',lambda m:print(m.text[:200],flush=True) if m.type in ['error','warning'] else None)
   await pg.goto(f'http://127.0.0.1:{srv.server_port}/m12g-rig')
   await pg.evaluate("""async()=>{const {Fields}=await import('/js/fields.js'),canvas=document.querySelector('#gl');
    const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true});
    const f=Object.assign(Object.create(Fields.prototype),{m12gRecovery:true,m12fRecovery:true,ok:true,lost:false,initEpoch:1,gl}),data=await fetch('/img/fv4/base.webp').then(r=>r.arrayBuffer());
    window.rig={f,gl,canvas,data,results:[]};}""")
   for i in range(1,4):
    r=await asyncio.wait_for(pg.evaluate("""async i=>{
      const {f,gl,canvas,data}=rig;let status='pending';
      const test=()=>{gl.clearColor(.25,.5,.75,1);gl.clear(gl.COLOR_BUFFER_BIT);const pix=new Uint8Array(4);gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);return {pix:[...pix],error:gl.getError(),lost:gl.isContextLost()}};
      const before=test(),extension=gl.getExtension('WEBGL_lose_context');
      const task=f.bitmaps(()=>[{buf:data.slice(0,104538),w:2048,h:2048}]).then(out=>{for(const p of out)for(const im of p)im.close();status='resolved'},e=>{status=e.m12gStale?'stale':String(e)});
      const pending=f.wkQ.size,old=f.wk;
      await new Promise(resolve=>{canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();f.ok=false;f.lost=true;f.m12gRetireWorker();resolve()},{once:true});extension.loseContext()});
      await task;const loss={lost:gl.isContextLost(),pending,retired:f.m12gRetired||0,status};
      await new Promise(r=>setTimeout(r,500));
      await new Promise(resolve=>{canvas.addEventListener('webglcontextrestored',()=>{f.ok=true;f.lost=false;f.initEpoch++;resolve()},{once:true});extension.restoreContext()});
      const after=test(),newResult=await f.bitmaps(()=>[{buf:data.slice(0,104538),w:2048,h:2048}]);
      const dimensions=newResult.flat().map(im=>[im.width,im.height]);for(const p of newResult)for(const im of p)im.close();
      const row={i,before,after,loss,dimensions,newWorker:f.wk!==old,epoch:f.initEpoch,pendingAfter:f.wkQ.size};rig.results.push(row);return row
    }""",i),28)
    out.setdefault('cycles',[]).append(r);save();print('CYCLE',json.dumps(r),flush=True)
    assert r['before']==r['after'] and r['after']['error']==0 and not r['after']['lost']
    assert r['loss']['status']=='stale' and r['loss']['retired']==i and r['newWorker'] and r['pendingAfter']==0
    assert r['dimensions']==[[2048,256]]*8
   out['status']='PASS';save()
  finally:await b.close()
try:asyncio.run(run())
except Exception as e:out['failure']=repr(e);raise
finally:save();srv.shutdown()
