"""Diagnostic only: lose actual WebGL context inside first real base upload.
No extra draw or shader modifications; use synthetic fixture only.
Not a latency/FPS benchmark. Requires Playwright + local preview.
"""
import argparse,asyncio,ast,functools,http.server,json,threading
from pathlib import Path
from playwright.async_api import async_playwright
ap=argparse.ArgumentParser();ap.add_argument('--preview',type=Path,required=True);ap.add_argument('--chrome',required=True);ap.add_argument('--out',type=Path,required=True);args=ap.parse_args()
q=next(ast.literal_eval(n.value) for n in ast.parse(Path(__file__).with_name('run-m13c.py').read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id=='Q')
q+='&m12kbuffer=1&m12kreliefwake=1&m13visual=1'
data=json.loads((args.preview/'tests/fixtures/trips_main.json').read_text())['data']
init="(()=>{localStorage.setItem('moy-globus-data-v1',"+json.dumps(json.dumps(data,ensure_ascii=False))+");localStorage.setItem('world-theme','dark');})();"
trap=r"""(()=>{
 const d=window.__m13cLossTest={injected:false,events:[],after:null,error:null};
 const proto=WebGLRenderingContext.prototype,original=proto.texSubImage2D;
 proto.texSubImage2D=function(...a){
   const out=original.apply(this,a), src=a.at(-1);
   if(!d.injected&&this.canvas?.id==='fields'&&src?.width===2048&&src?.height===1024){
     const ext=this.getExtension('WEBGL_lose_context');if(!ext){d.error='extension unavailable';return out}
     d.injected=true;d.at=performance.now();d.epoch=window._fields?.initEpoch;
     const c=this.canvas;
     c.addEventListener('webglcontextlost',()=>{d.events.push({name:'lost',at:performance.now()});setTimeout(()=>{d.events.push({name:'request',at:performance.now()});try{ext.restoreContext()}catch(e){d.error=String(e)}},700)},{once:true});
     c.addEventListener('webglcontextrestored',()=>d.events.push({name:'restored',at:performance.now()}),{once:true});
     ext.loseContext();d.after=this.isContextLost();
   }
   return out;
 };
})();"""
snapshot=r"""()=>{const f=window._fields,d=window.__m13cLossTest;return {test:d,marks:performance.getEntriesByType('mark').filter(x=>/^w-(fmerge|fields$|hl$|m12h-context|m12k-full-submitted|m3-job-)/.test(x.name)).map(x=>({name:x.name,t:x.startTime,detail:x.detail})),epoch:f?.initEpoch,ready:f?.ready,full:!!(f?.tHL&&f?.iceOn&&f.baseGen.every(x=>x===f.gen)),jobs:f?.jobs?.length,glError:f?.gl?.getError(),step:f?.step}}"""
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(args.preview.resolve())));threading.Thread(target=srv.serve_forever,daemon=True).start()
async def main():
 result={'status':'running','errors':[]}
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
  try:
   c=await b.new_context(viewport={'width':160,'height':320},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block');await c.add_init_script(init);await c.add_init_script(trap)
   pg=await c.new_page();pg.on('pageerror',lambda e:result['errors'].append(str(e)))
   await pg.goto(f'http://127.0.0.1:{srv.server_port}/'+q,wait_until='commit',timeout=30000)
   try:await pg.wait_for_function("""()=>{const f=window._fields,d=window.__m13cLossTest;return d.error||(d.injected&&f?.initEpoch>d.epoch&&f.ready&&f.tHL&&f.iceOn&&performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch)&&!document.querySelector('#splash'))}""",timeout=60000,polling=200)
   except Exception as e:result['waitFailure']=repr(e)
   result.update(await asyncio.wait_for(pg.evaluate(snapshot),30))
   d=result['test'];loss=next((x['at'] for x in d['events'] if x['name']=='lost'),None);restored=next((x['at'] for x in d['events'] if x['name']=='restored'),None)
   result['staleReadyBeforeRestored']=any(x['name'] in ('w-fields','w-fmerge0','w-fmerge1') and d.get('at',1e9)<=x['t']<(restored or 1e9) for x in result['marks'])
   result['pass']=bool(d['injected'] and d['after'] and loss is not None and restored is not None and result['epoch']>d['epoch'] and result['ready'] and result['full'] and result['jobs']==0 and result['glError']==0 and not result['staleReadyBeforeRestored'] and not result['errors'] and not result.get('waitFailure') and not d['error'])
   result['status']='complete'
  except Exception as e:result['failure']=repr(e)
  finally:await b.close()
 args.out.write_text(json.dumps(result,indent=2));print({k:v for k,v in result.items() if k!='marks'},flush=True)
try:asyncio.run(main())
finally:srv.shutdown();srv.server_close()
