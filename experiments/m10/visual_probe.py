"""Actual WebGL/Canvas C/D comparison; no additional assets, fixed geometry.
Screenshots are real browser captures of fixture data. Timing is diagnostic only."""
import asyncio,os,sys,json,hashlib,math,statistics,http.server,threading,functools
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M10-PREVIEW.txt').is_file()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
REF=json.loads((ROOT/'experiments/overview/browser-results.json').read_text())['baseline']
OUT=ROOT/'.baseline-out'/'m10'/'visual';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
GPU=os.getenv('GPU','swiftshader');DPR=int(os.getenv('DPR','1'))
# Count only canvas operations on the comet trail during a synchronous actual
# sample; not an estimate of GPU time. Count math operations during same sample.
COMET="""({variant,n,u})=>{
 const g=_dbg.globe,t=document.querySelectorAll('canvas.sky397')[1],p=CanvasRenderingContext2D.prototype;
 __m4SkyProbe.reset(variant);__m4SkyProbe.sample(n,.45); // warm precomputed D widths
 const methods=['fill','stroke','fillRect','clearRect','arc','lineTo','moveTo','createLinearGradient','createRadialGradient','clip'];
 const old={},counts={hypot:0,pow:0};for(const k of methods){counts[k]=0;old[k]=p[k];p[k]=function(...args){if(this.canvas===t)counts[k]++;return old[k].apply(this,args)}}
 const h=Math.hypot,pow=Math.pow;Math.hypot=(...a)=>{counts.hypot++;return h(...a)};Math.pow=(...a)=>{counts.pow++;return pow(...a)};
 try{__m4SkyProbe.sample(n,u)}finally{Math.hypot=h;Math.pow=pow;for(const k of methods)p[k]=old[k]}
 const c=t.getContext('2d'),im=c.getImageData(0,0,t.width,t.height),tr=c.getTransform();let drawn=0,inside=0,opacity=0;
 for(let j=0;j<t.height;j++)for(let i=0;i<t.width;i++){const a=im.data[(j*t.width+i)*4+3];if(!a)continue;drawn++;opacity+=a;const lx=(i+.5-tr.e)/tr.a,ly=(j+.5-tr.f)/tr.d;if(h(lx-g.cx,ly-g.cy)<g.R-.5)inside++}
 return {drawn,inside,opacity,visible:!t.hidden,gl:_fields.gl.getError(),counts,rect:[t.width,t.height]};
}"""
POSE="""async({variant,lon,lat,k})=>{
 const g=_dbg.globe,f=_fields,gl=f.gl;_dbg.ui.touched=true;_stepProbe.done=true;f.setStep(1);f.hlT0=-1e9;
 g.k=k;g.lon0=lon;g.lat0=lat;g.moving=false;g.interacting=false;__m4SkyProbe.reset(variant,true);if(g._bgc)g._bgc.key='';g.dirty=true;g.render();
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {pose:[g.cx,g.cy,g.R,g.k,g.lon0,g.lat0],variant:__m4SkyProbe.state().variant,hash,nonzero:b.some(x=>x!==0),gl:gl.getError(),canvas:[w,h],sky:!document.querySelector('canvas.sky397-stars').hidden};
}"""
PERF="""async({variant,ms,k0,k1})=>{
 const g=_dbg.globe,f=_fields;_dbg.ui.touched=true;_stepProbe.done=true;f.setStep(1);g.k=k0;g.lon0=15;g.lat0=45;g.interacting=true;g.moving=true;__m4SkyProbe.reset(variant,true);
 let start=0,prev=0,frames=[],js=[],draws=0;
 await new Promise(resolve=>{const step=t=>{if(!start)start=t;if(prev)frames.push(t-prev);prev=t;const u=Math.min(1,(t-start)/ms);
 g.k=k0+(k1-k0)*Math.sin(u*Math.PI);g.lon0=15+u*30;g.dirty=true;const a=performance.now();g.render();js.push(performance.now()-a);draws++;
 if(u===1)resolve();else requestAnimationFrame(step)};requestAnimationFrame(step)});
 g.interacting=false;g.moving=false;
 return {frames,js,draws,gl:f.gl.getError(),step:f.step}
}"""
def stats(a):
    s=sorted(a);n=len(s)
    return dict(n=n,p95=round(s[math.ceil(n*.95)-1],1),max=round(s[-1],1),over50=sum(x>50 for x in s)) if n else {'n':0}
async def main():
    report=json.loads((OUT/'visual-results.json').read_text()) if os.getenv('RESUME')=='1' and (OUT/'visual-results.json').exists() else {}
    def save(): (OUT/'visual-results.json').write_text(json.dumps(report,indent=2))
    async with async_playwright() as p:
        args=['--no-sandbox']
        if GPU=='swiftshader':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
        b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
        try:
            for theme in ['dark']:  # production LIGHT_OFF=true; do not activate unapproved light mode
                c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='block',is_mobile=True,has_touch=True)
                await c.add_init_script(INIT.replace("['world-theme','dark']",f"['world-theme','{theme}']") + """;(()=>{window.__m10Animations=[];const a=Element.prototype.animate;Element.prototype.animate=function(frames,opts){if(this.id==='globe'||this.id==='fields'||this.id==='earth'||this.classList.contains('m6-handoff-veil'))__m10Animations.push({id:this.id||this.className,t:Math.round(performance.now()),duration:opts?.duration});return a.call(this,frames,opts)}})()""")
                await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
                pg=await c.new_page();err=[];http=[]
                pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
                print('START',theme,flush=True)
                await pg.goto(BASE+'?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m10visual=1',wait_until='domcontentloaded',timeout=90000)
                had_splash=await pg.locator('#splash').count()
                if had_splash:await pg.screenshot(path=str(OUT/f'{theme}-splash-D.png'),timeout=45000)
                await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen) && window.__m4SkyProbe",timeout=120000)
                h=await pg.evaluate(READBACK)
                hashes={k:hashlib.sha256(h[k].encode()).hexdigest() for k in ('base','height')}
                # Light mode can have different dynamic user LUT alpha; compare its C/D render
                # directly rather than incorrectly requiring dark fixture texture alpha.
                if theme=='dark':assert hashes=={'base':REF['baseHash'],'height':REF['heightHash']},hashes
                row=report.setdefault(theme,{'textureHashes':hashes,'scenes':{},'theme':await pg.evaluate('()=>document.documentElement.dataset.theme')});save()
                row['handoff']=await pg.evaluate("""()=>({animations:__m10Animations,veil:!!document.querySelector('.m6-handoff-veil'),wait:document.documentElement.classList.contains('still-wait-surface'),marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>/w-(end|intro-surface|m6-composite)/.test(e.name)).map(e=>[e.name,Math.round(e.startTime)]))})""")
                assert not row['handoff']['veil'] and not row['handoff']['wait'],row['handoff'];save()
                for scene,lon,lat,k in [('overview',15,45,1),('pacific',-145,-15,1),('alps',8.2,46.2,2.4)] if theme=='dark' else [('overview',15,45,1)]:
                    if scene in row['scenes']:continue
                    if scene=='alps' and os.getenv('SKIP_ZOOM')=='1':row['zoomNote']='Zoom probe did not finish in software renderer; native required';save();continue
                    result=[]
                    # Stabilize progressive ice/overlay and the first actual draw before A/B/A.
                    await pg.evaluate(POSE,{'variant':'C','lon':lon,'lat':lat,'k':k})
                    await pg.wait_for_timeout(800)
                    if k>1:
                        await pg.evaluate("()=>{const g=_dbg.globe;_dbg.ui.touched=true;g.lon0=8.2;g.lat0=46.2;g.k=2.4;g.dirty=true;g.render()}")
                        await pg.wait_for_timeout(1200)
                    for tag,variant in [('C','C'),('D','D'),('C-repeat','C')]:
                        r=await pg.evaluate(POSE,{'variant':variant,'lon':lon,'lat':lat,'k':k});assert not r['gl'] and r['variant']==variant and r['nonzero'],r
                        result.append(r)
                        if tag!='C-repeat':await pg.screenshot(path=str(OUT/f'{theme}-{scene}-{tag}.png'),timeout=45000)
                    assert all(x['pose']==result[0]['pose'] and x['canvas']==result[0]['canvas'] for x in result),result
                    if k==1 and result[1]['hash']!=result[2]['hash']:
                        print('WARN changing framebuffer during progressive runtime',theme,scene,flush=True)
                    row['scenes'][scene]=result;save();print('SCENE',theme,scene,'GL hashes', [x['hash'][:12] for x in result],flush=True)
                if theme=='dark':
                    row['comets']={}
                    await pg.evaluate(POSE,{'variant':'C','lon':15,'lat':45,'k':1})
                    for n in range(3):
                        row['comets'][str(n)]={}
                        for v in ['C','D']:
                            phases={}
                            for u in [.18,.45,.82,.98]:
                                r=await asyncio.wait_for(pg.evaluate(COMET,{'variant':v,'n':n,'u':u}),timeout=20)
                                assert not r['inside'] and not r['gl'] and r['visible'],r
                                if u==.45:
                                    assert r['drawn']>0,r
                                    await pg.screenshot(path=str(OUT/f'comet-{n}-{v}.png'),timeout=15000)
                                phases[str(u)]=r
                            assert phases['0.98']['opacity']<phases['0.45']['opacity'],phases
                            row['comets'][str(n)][v]=phases;save()
                        a=row['comets'][str(n)]['C']['0.45']['counts'];d=row['comets'][str(n)]['D']['0.45']['counts']
                        assert all(d[k]==a[k] for k in ['fill','stroke','arc','lineTo','createLinearGradient','createRadialGradient']),[a,d]
                        assert d['hypot']<=a['hypot']-17 and d['pow']<a['pow'],[a,d]
                        print('COMET',n,a,d,flush=True)
                    row['visibility']=await pg.evaluate("""()=>{const g=_dbg.globe;__m4SkyProbe.reset('D');__m4SkyProbe.sample(0,.45);window.dispatchEvent(new Event('pointerdown'));const stop=__m4SkyProbe.state();g.mapMode=true;g.checkSky(g.cx,g.cy,g.R,true);const map=__m4SkyProbe.state();g.mapMode=false;g.checkSky(g.cx,g.cy,g.R,false);return {stop,map,restored:__m4SkyProbe.state()}}""")
                    assert row['visibility']['stop']['trailHidden'] and row['visibility']['map']['fieldHidden']
                    row['perf']=[]
                    for v in ['C','D','D','C']:
                        r=await asyncio.wait_for(pg.evaluate(PERF,{'variant':v,'ms':1700,'k0':1,'k1':1.32}),timeout=25);assert r['step']==1 and not r['gl'],r
                        row['perf'].append({'variant':v,'frame':stats(r['frames']),'js':stats(r['js']),'draws':r['draws'],'raw':r});save()
                        print('FRAME',v,row['perf'][-1]['frame'],flush=True)
                row['errors']=err;row['httpErrors']=http;assert not err and not http,(err,http);save();await c.close()
        finally:await b.close()
    print('DARK VISUAL CHECK COMPLETE (native and zoom gate separate)',flush=True)
if __name__=='__main__':
    try:asyncio.run(main())
    finally:srv.shutdown()
