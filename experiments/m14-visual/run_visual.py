#!/usr/bin/env python3
"""Physical Mac visual-only review, no timing or release verdict.
Fresh loopback-only browser and demo fixture for one independent derivative."""
import argparse,asyncio,functools,http.server,json,platform,sys,tempfile,threading,types
from pathlib import Path
HERE=Path(__file__).resolve().parent
from build_visual import build,VARIANTS,once
from patch import derive
from common import Q
from quality_gate import quality
from region_checks import review,png_size,splash_review

def scene_module():
    # Load original reviewed scene suite in memory; preserve its entire behavior.
    # Only add bracketed state around *its same screenshots*. No retries/forced DPR.
    p=HERE.parent/'m14b'/'scene_checks.py';s=p.read_text()
    s=once(s,"return {skin:pass.PASS.skin,", "return {reliefAge:f.tHL?performance.now()-f.hlT0:null,surfaceActive:!!g._FG,drawingBuffer:f.gl?[f.gl.drawingBufferWidth,f.gl.drawingBufferHeight]:null,dpr:devicePixelRatio,visibility:document.visibilityState,focus:document.hasFocus(),epoch:f.initEpoch,gen:f.gen,skin:pass.PASS.skin,")
    s=once(s,"  out['captures'].append({'file':str(file.relative_to(root)),'sha256':hashlib.sha256(b).hexdigest(),'state':s})", "  after=await state()\n  out['captures'].append({'file':str(file.relative_to(root)),'sha256':hashlib.sha256(b).hexdigest(),'state':s,'stateAfter':after,'imageDimensions':png_size(b)})")
    m=types.ModuleType('m14_visual_bracketed_scene_checks');m.png_size=png_size;exec(compile(s,str(p),'exec'),m.__dict__);return m

async def main(a):
    if platform.system()!='Darwin' or platform.machine()!='arm64':raise SystemExit('Physical Mac arm64 required: not a cloud benchmark')
    if not Path(a.chrome).is_file():raise SystemExit('Chrome executable missing')
    from playwright.async_api import async_playwright
    out=a.output.resolve();out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='travel-lights-visual-only-') as tmp:
        fixture=Path(tmp)/'fixture';report=build(a.source,fixture,a.variant)
        # Same two known demo flags in every variant (matches prior M14b scene kit).
        report['commonFlags']=derive(fixture,HERE.parents[1],'control')
        demo=json.loads((fixture/'tests/fixtures/trips_main.json').read_text())['data']
        init='''(()=>{try{if(!localStorage.getItem('moy-globus-data-v1'))localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);}catch{}})();'''%json.dumps(json.dumps(demo,ensure_ascii=False))
        class Handler(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*a):pass
        server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(fixture)))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();base=f'http://127.0.0.1:{server.server_port}/'
        try:
            async with async_playwright() as pw:
                b=await pw.chromium.launch(executable_path=a.chrome,headless=False,args=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
                try:
                    variant='camera' if a.variant=='camera-only' else 'control' # same original return assertions
                    doc=await scene_module().scenes(b,base,Q,init,out,False,variant=variant)
                    report['quality']=quality(doc);report['browserVersion']=b.version
                    report['regions']=await review(b,base,Q,init,out)
                    report['splashSequence']=await splash_review(b,base,Q,init,out)
                finally:await b.close()
        finally:server.shutdown();server.server_close();(out/'VISUAL-QUALITY.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(report['quality']['status']);print(out)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--variant',choices=VARIANTS,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');asyncio.run(main(p.parse_args()))
