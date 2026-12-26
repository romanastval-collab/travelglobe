"""Actual app/browser test. Fresh browser profiles, fixed quality, independent A/B pairs.
Do not infer physical-device frame latency from SwiftShader. Fixture only.
"""
import asyncio,os,sys,json,hashlib,statistics,http.server,threading,functools
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M9-PREVIEW.txt').is_file()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
REF=json.loads((ROOT/'experiments/overview/browser-results.json').read_text())['baseline']
OUT=ROOT/'.baseline-out'/'m9';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
MODE=os.getenv('MODE','pair');DPR=int(os.getenv('DPR','1'));GPU=os.getenv('GPU','swiftshader')
INSTRUMENT="""(() => {
performance.mark('m9-init-script');
const stats={compileShader:0,linkProgram:0,deleteShader:0,detachShader:0,compileChecks:0,linkChecks:0,deleteProgram:0};
const p=WebGLRenderingContext.prototype;
for(const n of ['compileShader','linkProgram','deleteShader','detachShader','deleteProgram']){
 const f=p[n];p[n]=function(...a){stats[n]++;return f.apply(this,a)};
}
const c=p.getShaderParameter,l=p.getProgramParameter;
p.getShaderParameter=function(s,n){if(n===this.COMPILE_STATUS)stats.compileChecks++;return c.apply(this,arguments)};
p.getProgramParameter=function(s,n){
 if(n===this.LINK_STATUS){stats.linkChecks++;if(window.__m9FailLink&&!window.__m9FailedOnce){window.__m9FailedOnce=true;return false;}}
 return l.apply(this,arguments);
};
window.__m9Stats=stats;window.__m9FailLink=new URLSearchParams(location.search).get('m9fault')==='1';
// Separate diagnostic only: suppress future animation callbacks in the OLD
// document. Do not lose contexts, call gl.finish, or change the real app.
if(new URLSearchParams(location.search).get('m9quiescent')==='1'){
 window.__m9PauseFrames=false;window.__m9Draws=0;
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>raf(t=>{if(!window.__m9PauseFrames)fn(t);});
 for(const n of ['drawArrays','drawElements']){
   const orig=p[n];p[n]=function(...args){window.__m9Draws++;return orig.apply(this,args)};
 }
}

})()"""
TIMING="""()=>{const f=_fields,g=_dbg.globe,gl=f.gl,nav=performance.getEntriesByType('navigation')[0];
 const marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)]));
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 return {marks,nav:nav.toJSON(),stats:{...__m9Stats},fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
 sw:!!navigator.serviceWorker.controller,ready:f.ready,ice:f.iceOn,step:f.step,gl:gl.getError(),worldStarted:window.worldStarted,
 canvas:document.elementFromPoint(g.cx,g.cy)?.id,attached:[gl.getAttachedShaders(f.pr).length,gl.getAttachedShaders(f.prA).length],
 renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
 resources:performance.getEntriesByType('resource').filter(e=>/base.webp|hl6-2048-packed|borders-lo/.test(e.name)).map(e=>({path:e.name.split('/').pop(),transfer:e.transferSize,start:e.startTime,end:e.responseEnd}))}
}"""
POSES="""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl;_dbg.ui.touched=true;_stepProbe.done=true;f.setStep(1);f.hlT0=-1e9;
 const out=[];for(const [lon,lat] of [[15,45],[-75,25],[150,-10]]){
   g.k=1;g.lon0=lon;g.lat0=lat;g.moving=false;g.interacting=false;g.dirty=true;g.render();
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
   out.push({lon,lat,w,h,nonzero:b.some(x=>x!==0),error:gl.getError(),bytes:crypto.subtle.digest('SHA-256',b)});
 }for(const r of out)r.hash=Array.from(new Uint8Array(await r.bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');return out.map(({bytes,...r})=>r);
}"""
async def main():
    report={}
    def save(): (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2))
    async with async_playwright() as p:
        args=['--no-sandbox']
        if GPU=='swiftshader':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
        async def run(label,candidate,installed=True,fault=False,legacy=False):
            b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='allow' if installed else 'block',is_mobile=True,has_touch=True)
            await c.add_init_script(INIT+';'+INSTRUMENT)
            await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            errors=[];http=[]
            async def page():
                pg=await c.new_page()
                pg.on('pageerror',lambda e:errors.append(str(e)))
                pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
                return pg
            pg=await page()
            query='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader='+('1' if candidate else '0')+('&m9fault=1' if fault else '')+('&packedhl=0' if legacy else '')+('&m9quiescent=1' if MODE=='quiescent' else '')
            row=report[label]={'candidate':candidate,'fault':fault};save()
            async def launch(name,hashes=False,require_sw=False):
                print('START',label,name,flush=True)
                await pg.goto(BASE+query,wait_until='domcontentloaded',timeout=90000)
                await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
                r=await pg.evaluate(TIMING);row[name]=r;save()
                m=r['marks'];r['shaderMs']=m['w-m9-shaders-end']-m['w-m9-shaders-start']
                assert not r['gl'] and r['ready'] and r['ice'] and r['worldStarted'] and r['canvas']=='globe',r
                if require_sw:assert r['sw'],r
                if candidate and not fault:
                    assert 'w-m9-shaders-batched' in m and 'w-m9-shaders-fallback' not in m and r['attached']==[0,0],r
                if fault:assert 'w-m9-shaders-fallback' in m and r['attached']==[2,2],r
                print('TIMING',label,name,json.dumps({'init':m['m9-init-script'],'shaderMs':r['shaderMs'],'base':m['w-fields'],'hl':m['w-hl'],'intro':m['w-end'],'sw':r['sw'],'attached':r['attached'],'stats':r['stats']}),flush=True);save()
                if hashes:
                    h=await pg.evaluate(READBACK)
                    for k in ('base','height'):
                        r[k+'Hash']=hashlib.sha256(h[k].encode()).hexdigest();assert r[k+'Hash']==REF[k+'Hash'],h
                    assert not h['glErrors'],h
                    r['poses']=await pg.evaluate(POSES)
                    assert all(x['nonzero'] and not x['error'] for x in r['poses']),r
                    save()
                return r
            try:
                if installed:
                    await pg.goto(BASE+'tests/fixtures/trips_main.json')
                    await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                    await until(pg,'navigator.serviceWorker.controller',timeout=120000)
                    await launch('installed-first',require_sw=True)
                    if MODE=='idle':
                        # Diagnostic only, not a production reload hook. Wait for old
                        # document to stop active drawing naturally, then navigate.
                        await pg.evaluate("()=>{_dbg.ui.touched=true;_dbg.globe.moving=false;_dbg.globe.interacting=false;}")
                        await pg.wait_for_timeout(1200)
                        row['old-state']=await pg.evaluate("()=>({jobs:_fields.jobs.length,loading:_fields.loading,loading2:_fields.loading2,dirty:_dbg.globe.dirty,spin:_dbg.ui.touched})")
                    if MODE=='quiescent':
                        before=await pg.evaluate("()=>{window.__m9PauseFrames=true;return {draws:__m9Draws,jobs:_fields.jobs.length}}")
                        await pg.wait_for_timeout(800)
                        after=await pg.evaluate("()=>({draws:__m9Draws,jobs:_fields.jobs.length})")
                        row['old-state']={'before':before,'after':after,'zeroNewDraws':before['draws']==after['draws']};save()
                        await launch('same-tab',hashes=True,require_sw=True)
                        assert not errors and not http,(errors,http)
                        row['pageErrors']=errors;row['httpErrors']=http;save();return
                    await launch('same-tab',require_sw=True)
                    await pg.close();pg=await page();await c.set_offline(True)
                    r=await launch('offline',hashes=True,require_sw=True)
                    assert all(x['transfer']==0 for x in r['resources']),r
                    if candidate and MODE=='pair':
                        await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('missing loss extension');__lc.loseContext()}")
                        await until(pg,'_fields.lost',timeout=20000);await pg.evaluate('()=>__lc.restoreContext()')
                        await until(pg,'_fields.ready&&_fields.tHL&&_fields.iceOn&&_fields.restoredN>0&&_fields.baseGen.every(x=>x===_fields.gen)',timeout=120000)
                        h=await pg.evaluate(READBACK)
                        row['restore']={k:hashlib.sha256(h[k].encode()).hexdigest() for k in ('base','height')}
                        assert row['restore']['base']==REF['baseHash'] and row['restore']['height']==REF['heightHash'] and not h['glErrors'],h
                        save()
                else:
                    await launch('cold',hashes=True)
                    if MODE=='rgb-audit':
                        row['baseRGB']=await pg.evaluate('''async()=>{
                          const f=_fields,g=f.gl,fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb);
                          g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,f.tBase,0);
                          if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('base FBO');
                          const pix=new Uint8Array(2048*256*4),out=[];
                          for(let x=0;x<4096;x+=2048){
                            const rgb=new Uint8Array(2048*2048*3);let j=0;
                            for(let y=0;y<2048;y+=256){g.readPixels(x,y,2048,256,g.RGBA,g.UNSIGNED_BYTE,pix);
                              for(let k=0;k<pix.length;k+=4){rgb[j++]=pix[k];rgb[j++]=pix[k+1];rgb[j++]=pix[k+2]}}
                            out.push(crypto.subtle.digest('SHA-256',rgb));
                          }
                          g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(fb);
                          if(g.getError())throw Error('GL base RGB');
                          return (await Promise.all(out)).map(b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join(''));
                        }''')
                        pack=json.loads((OUT/'packed-base'/'report.json').read_text())
                        row['packedRGBMatch']=[h==v['rgbSha256'] for h,v in zip(row['baseRGB'],pack['halves'])]
                        save();print('BASE RGB MATCH',row['packedRGBMatch'],flush=True)
                    if legacy:
                        # Both legacy relief bake and lazy blur shader must remain linked
                        # and functional with detached/deleted source shader objects.
                        await pg.evaluate("()=>{_dbg.ui.touched=true;_stepProbe.done=true;const g=_dbg.globe;g.lon0=15;g.lat0=45;g.k=2.2;g.dirty=true;g.render()}")
                        await until(pg,"_fields.prB && _fields.fbOB",timeout=120000)
                        row['lazy']=await pg.evaluate("()=>{const f=_fields,g=f.gl;return {legacy:!!f.prH,blur:!!f.prB,attached:[g.getAttachedShaders(f.prH).length,g.getAttachedShaders(f.prB).length],gl:g.getError()}}")
                        assert row['lazy']=={'legacy':True,'blur':True,'attached':[0,0],'gl':0},row
                        save()
                assert not errors and not http,(errors,http)
                row['pageErrors']=errors;row['httpErrors']=http;save()
            finally:await b.close()
        if MODE=='pair':
            for label,candidate in [('A1',False),('B1',True),('B2',True),('A2',False)]:await run(label,candidate)
        elif MODE=='cold':
            for label,candidate in [('A1',False),('B1',True),('B2',True),('A2',False)]:await run(label,candidate,installed=False)
        elif MODE=='fault':await run('fallback',True,installed=False,fault=True)
        elif MODE=='legacy':await run('legacy',True,installed=False,legacy=True)
        elif MODE=='rgb-audit':await run('rgb-audit',False,installed=False)
        elif MODE=='idle':await run('idle-control',False)
        elif MODE=='quiescent':await run('quiescent-control',False)
        else:raise ValueError(MODE)
    save()
if __name__=='__main__':
    try:asyncio.run(main())
    finally:srv.shutdown()
