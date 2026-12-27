#!/usr/bin/env python3
"""One physical Mac M4 cumulative scene diagnostic, not timed A/B or acceptance."""
import argparse,asyncio,functools,http.server,json,platform,statistics,sys,tempfile,threading,types
from pathlib import Path
HERE=Path(__file__).resolve().parent
from build import build,once
from common import Q
from analyze_trace import analyze

def trace_scene_module():
    path=HERE.parent/'m14b'/'scene_checks.py';s=path.read_text()
    s=once(s,"'captures':[],'note':", "'captures':[],'adaptiveTrace':[],'note':")
    s=once(s,' async def step(name,fn):', ''' async def flush(label):
  try:
   data=await pg.evaluate("()=>window.__m14AdaptiveTrace?.drain()??null")
   if data is not None:out['adaptiveTrace'].append({'label':label,**data})
  except Exception as e:out['adaptiveTrace'].append({'label':label,'error':repr(e)})
 async def step(name,fn):''')
    s=once(s,"  record={'name':name,'status':'running'};out['checks'].append(record)","  await flush('start:'+name)\n  record={'name':name,'status':'running'};out['checks'].append(record)")
    s=once(s,"  finally:(root/'scenes.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))", "  finally:\n   await flush('end:'+name)\n   (root/'scenes.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))")
    assert s.count('await pg.goto(base+q,')==4
    s=s.replace('await pg.goto(base+q,',"await flush('before-navigation');await pg.goto(base+q,")
    m=types.ModuleType('m14_adaptive_trace_scenes');exec(compile(s,str(path),'exec'),m.__dict__);return m

async def blank(browser):
    c=await browser.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True);p=await c.new_page()
    try:
        await p.bring_to_front();await p.set_content('<!doctype html><title>Blank cadence diagnostic</title>')
        r=await asyncio.wait_for(p.evaluate("""()=>new Promise(resolve=>{const ts=[];const cb=t=>{ts.push(t);if(ts.length<121)requestAnimationFrame(cb);else resolve({ts,focus:document.hasFocus(),visibility:document.visibilityState,dpr:devicePixelRatio})};requestAnimationFrame(cb)})"""),12)
        ds=sorted(b-a for a,b in zip(r['ts'],r['ts'][1:]));med=statistics.median(ds);p95=ds[113];r.update(medianMs=med,p95Ms=p95,stable60=15<=med<=19 and p95<=26 and r['focus'] and r['visibility']=='visible' and r['dpr']==3)
        return r
    finally:await c.close()

async def main(a):
    if platform.system()!='Darwin' or platform.machine()!='arm64':raise SystemExit('Physical Mac arm64 required')
    if not Path(a.chrome).is_file():raise SystemExit('Chrome executable missing')
    from playwright.async_api import async_playwright
    out=a.output.resolve();out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='travel-lights-adaptive-trace-') as tmp:
        fixture=Path(tmp)/'fixture';report=build(a.source,fixture,a.variant,with_flags=True)
        report['status']='diagnostic-only-no-acceptance';demo=json.loads((fixture/'tests/fixtures/trips_main.json').read_text())['data']
        init='''(()=>{try{if(!localStorage.getItem('moy-globus-data-v1'))localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);}catch{}})();'''%json.dumps(json.dumps(demo,ensure_ascii=False))
        init+='\n'+(HERE/'observer.js').read_text()
        class Handler(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*a):pass
        server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(fixture)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
        try:
            async with async_playwright() as pw:
                b=await pw.chromium.launch(executable_path=a.chrome,headless=False,args=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
                try:
                    report['browserVersion']=b.version;report['blankBefore']=await blank(b)
                    if not report['blankBefore']['stable60']:
                        report['status']='diagnostic-stopped-blank-not-near-60';return
                    variant='fast' if a.variant=='fast-trace' else 'control';q=Q+('&m14fast=1' if variant=='fast' else '')
                    doc=await trace_scene_module().scenes(b,base,q,init,out,False,variant=variant)
                    report['blankAfter']=await blank(b);report['analysis']=analyze(doc)
                    report['status']='diagnostic-finished-not-acceptance'
                finally:await b.close()
        finally:server.shutdown();server.server_close();(out/'ADAPTIVE-DIAGNOSTIC.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(out)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--variant',choices=['trace','fast-trace'],default='trace');p.add_argument('--output',type=Path,required=True);p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');asyncio.run(main(p.parse_args()))
