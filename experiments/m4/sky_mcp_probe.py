"""Actual Travel Lights sky/comet A/B (fixed phase, real Chrome DevTools MCP).
Captures actual app with same fixture/camera; tests pixel occlusion, parallax,
pinch anchoring, map suppression and pointer cancellation. No live user data.
"""
import asyncio, json, os, pathlib, re, shutil, sys, importlib.util
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'experiments'/'early-start'))
os.environ['PACKED']='0'
import probe
spec=importlib.util.spec_from_file_location('sky_patch',pathlib.Path(__file__).with_name('sky_patch.py'))
sp=importlib.util.module_from_spec(spec);spec.loader.exec_module(sp)
OUT=ROOT/'.baseline-out'/'m4';OUT.mkdir(parents=True,exist_ok=True)
probe.OVERLAY=probe.overlay(False)
probe.OVERLAY['/js/sky401.js']=(sp.render((ROOT/'js/sky401.js').read_text()),'text/javascript')
BASE=probe.BASE
home=pathlib.Path(os.getenv('GRAPHICS_MCP_HOME',str(pathlib.Path.home()/'.local/share/world-graphics-mcp')))
exe=home/'npm/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'
assert exe.is_file(),exe
def body(res):return '\n'.join(getattr(v,'text','') for v in res.content if v.type=='text')
def read_eval(s):
    m=re.search(r'```json\s*(.*?)\s*```',s,re.S);assert m,s
    return json.loads(m.group(1))
async def main():
    args=[str(exe),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader']
    if os.getenv('CHROME_PATH'):args.append('--executablePath='+os.environ['CHROME_PATH'])
    spec=StdioServerParameters(command=shutil.which('node'),args=args,env={**os.environ,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'},cwd=str(home))
    report={}
    with open(OUT/'sky-mcp-stderr.log','w') as err:
      async with stdio_client(spec,errlog=err) as (r,w):
       async with ClientSession(r,w) as s:
        await s.initialize();t=await s.list_tools();report['mcpTools']=len(t.tools);print('MCP',len(t.tools),flush=True)
        async def call(name,args):
            res=await s.call_tool(name,args)
            if res.isError:raise RuntimeError(name+': '+body(res))
            return body(res)
        start=await call('new_page',{'url':'about:blank','isolatedContext':'WorldM4Sky'})
        ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',start)
        if not ids:ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',await call('list_pages',{}))
        assert ids,start;pid=int(ids[-1])
        # Reduced motion disables scheduled comets. Manual single-frame samples
        # are test-only, taken from the same existing play() and frame() code.
        await call('emulate',{'pageId':pid,'viewport':'393x852x1,mobile,touch','colorScheme':'dark','prefersReducedMotion':'reduce'})
        await call('navigate_page',{'pageId':pid,'type':'url','url':BASE+'?m4visual=1','initScript':probe.INIT,'timeout':90000})
        async def ev(fn):return read_eval(await call('evaluate_script',{'pageId':pid,'function':fn,'waitForStableDom':False}))
        ready=await ev("""async()=>{const t=performance.now();while(performance.now()-t<90000&&!(window._fields?.ready&&_fields.tHL&&!document.querySelector('#splash')&&window.__m4SkyProbe))await new Promise(r=>setTimeout(r,200));const g=_dbg.globe;if(!window.__m4SkyProbe||!_fields.ready||!_fields.tHL)throw Error('not ready');_dbg.ui.touched=true;g.k=1;g.lon0=15;g.lat0=45;g.dirty=true;g.render();return {ready:_fields.ready,height:!!_fields.tHL,canvas:document.elementFromPoint(g.cx,g.cy)?.id,viewport:[innerWidth,innerHeight,devicePixelRatio],cx:g.cx,cy:g.cy,R:g.R,lon:g.lon0,lat:g.lat0,k:g.k}}""")
        assert ready['canvas']=='globe',ready;report['ready']=ready;print('READY',ready,flush=True)
        for variant in ('A','B'):
            report[variant]={}
            # Permit controlled parallax in A/B, clear accumulated movement.
            # No real timer comet: reset() cancels scheduling before capture.
            pose=await ev(f"""()=>{{const g=_dbg.globe;
               g.k=1;g.lon0=15;g.lat0=45;g.dirty=true;g.render();
               __m4SkyProbe.reset('{variant}',true);
               const a=__m4SkyProbe.state();
               g.lon0+=30;g.lat0+=8;g.dirty=true;g.render();const b=__m4SkyProbe.state();
               g.k=1.05;g.dirty=true;g.render();const c=__m4SkyProbe.state();
               if(a.guide===b.guide||b.guide!==c.guide)throw Error('parallax/zoom anchor');
               g.k=1;g.dirty=true;g.render();return {{a,b,c,lon:g.lon0,lat:g.lat0,k:g.k,cx:g.cx,cy:g.cy,R:g.R}};}}""")
            report[variant]['parallax']=pose
            print('PARALLAX',variant,pose['b']['guide'],flush=True)
            out=f'/tmp/world-m4-sky-{variant}.png'
            await call('take_screenshot',{'pageId':pid,'format':'png','filePath':out})
            shutil.copyfile(out, OUT/f'sky-{variant}.png')
            # Re-enable reduced motion, then reset fixed camera. Capture all 3
            # comet variants at identical trajectory time, not an arbitrary frame.
            await ev(f"""()=>{{const g=_dbg.globe;g.k=1;g.lon0=15;g.lat0=45;g.dirty=true;g.render();__m4SkyProbe.reset('{variant}');return true;}}""")
            for n,phase in ((0,.45),(1,.42),(2,.42)):
                # At this exact phase identify actual visible pixels and any
                # inside the occultation circle. This measures trail canvas,
                # not the background globe or screenshot.
                await ev(f"()=>{{__m4SkyProbe.sample({n},{phase});return true;}}")
                sample=await ev(f"""async()=>{{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                  const g=_dbg.globe,t=document.querySelectorAll('canvas.sky397')[1],r=t.getBoundingClientRect(),ctx=t.getContext('2d'),im=ctx.getImageData(0,0,t.width,t.height);
                  const tr=ctx.getTransform();let drawn=0,inside=0,insideLogical=0,opacity=0,xx=0,yy=0;
                  for(let j=0;j<t.height;j++)for(let i=0;i<t.width;i++){{const a=im.data[(j*t.width+i)*4+3];if(!a)continue;drawn++;opacity+=a;
                      const x=r.left+(i+.5)*r.width/t.width,y=r.top+(j+.5)*r.height/t.height;if(Math.hypot(x-g.cx,y-g.cy)<g.R-.5)inside++;const lx=(i+.5-tr.e)/tr.a,ly=(j+.5-tr.f)/tr.d;if(Math.hypot(lx-g.cx,ly-g.cy)<g.R-.5)insideLogical++;xx+=x;yy+=y;}}
                  return {{phase:{phase},drawn,inside,insideLogical,opacity,rect:r.toJSON(),style:[t.style.left,t.style.top,t.style.width,t.style.height],transform:[tr.a,tr.d,tr.e,tr.f],centroid:[xx/drawn,yy/drawn],width:t.width,height:t.height,visible:!t.hidden,gl:_fields.gl.getError(),cx:g.cx,cy:g.cy,R:g.R}};}}""")
                assert abs(sample['rect']['left']-float(sample['style'][0][:-2]))<.01 and abs(sample['rect']['top']-float(sample['style'][1][:-2]))<.01,sample
                assert sample['drawn']>0 and sample['inside']==0 and sample['insideLogical']==0 and sample['visible'] and not sample['gl'],sample
                report[variant][f'comet{n}']=sample
                out=f'/tmp/world-m4-comet-{n}-{variant}.png'
                await call('take_screenshot',{'pageId':pid,'format':'png','filePath':out})
                shutil.copyfile(out, OUT/f'comet-{n}-{variant}.png')
                print('COMET',variant,n,sample,flush=True)
            gate=await ev("""()=>{const g=_dbg.globe;window.dispatchEvent(new Event('pointerdown'));
              const stop=__m4SkyProbe.state();g.mapMode=true;g.checkSky(g.cx,g.cy,g.R,true);
              const map=__m4SkyProbe.state();g.mapMode=false;g.checkSky(g.cx,g.cy,g.R,false);
              const restored=__m4SkyProbe.state();g.k=10;g.checkSky(g.cx,g.cy,g.R*10,false);const zoom=__m4SkyProbe.state();g.k=1;g.checkSky(g.cx,g.cy,g.R,false);
              if(!stop.trailHidden||!map.fieldHidden||restored.fieldHidden||!zoom.fieldHidden)throw Error('visibility gate');return {stop,map,restored,zoom};}""")
            report[variant]['gates']=gate
        report['console']=await call('list_console_messages',{'pageId':pid,'types':['error','warn'],'pageSize':20})
        print('CONSOLE',report['console'][:1000],flush=True)
        assert not any(report[v][f'comet{n}']['inside'] for v in ('A','B') for n in range(3))
    (OUT/'sky-mcp-results.json').write_text(json.dumps(report,indent=2))
    print('M4 SKY MCP PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
