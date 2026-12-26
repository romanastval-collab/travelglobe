"""M6 visual C through actual Chrome DevTools MCP, not a synthetic renderer.
A/B/C screenshots and same-view A/A control; real sky/halo, no user data.
"""
import asyncio, json, os, re, shutil, pathlib, importlib.util
import numpy as np
from PIL import Image
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
ROOT=pathlib.Path(__file__).resolve().parents[2]
def module(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m5=module('m5probe',ROOT/'experiments/m5/probe.py');m3=m5.m3
patch=module('m6visual',pathlib.Path(__file__).with_name('visual_patch.py'))
m4sky=module('m4sky',ROOT/'experiments/m4/sky_patch.py')
OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
m3.OVERLAY=m5.overlay(True)
for path,src in [('/js/globe.js',patch.globe((ROOT/'js/globe.js').read_text())),('/js/sky401.js',patch.sky(m4sky.render((ROOT/'js/sky401.js').read_text())))]:m3.OVERLAY[path]=(src,'text/javascript')
a,mime=m3.OVERLAY['/js/app.js'];m3.OVERLAY['/js/app.js']=(patch.handoff(a),mime)
BASE=m3.BASE
home=pathlib.Path(os.getenv('GRAPHICS_MCP_HOME',str(pathlib.Path.home()/'.local/share/world-graphics-mcp')))
exe=home/'npm/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'
assert exe.is_file(),exe
def body(r):return '\n'.join(getattr(v,'text','') for v in r.content if v.type=='text')
def value(s):
 m=re.search(r'```json\s*(.*?)\s*```',s,re.S);assert m,s;return json.loads(m.group(1))
async def main():
 args=[str(exe),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader','--executablePath='+os.environ.get('CHROME_PATH','/tmp/chromium')]
 spec=StdioServerParameters(command=shutil.which('node'),args=args,env={**os.environ,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'},cwd=str(home))
 report={}
 with open(OUT/'m6-visual-mcp-stderr.log','w') as err:
  async with stdio_client(spec,errlog=err) as (r,w):
   async with ClientSession(r,w) as s:
    await s.initialize();t=await s.list_tools();report['mcpTools']=len(t.tools);print('MCP',len(t.tools),flush=True)
    async def call(n,a):
     res=await s.call_tool(n,a)
     if res.isError:raise RuntimeError(n+': '+body(res))
     return body(res)
    start=await call('new_page',{'url':'about:blank','isolatedContext':'WorldM6Visual'});ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',start)
    if not ids:ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',await call('list_pages',{}))
    assert ids,start;pid=int(ids[-1])
    await call('emulate',{'pageId':pid,'viewport':'393x852x1,mobile,touch','colorScheme':'dark','prefersReducedMotion':'reduce'})
    await call('navigate_page',{'pageId':pid,'type':'url','url':BASE+'?m4visual=1','initScript':m3.INIT,'timeout':90000})
    async def ev(fn):return value(await call('evaluate_script',{'pageId':pid,'function':fn,'waitForStableDom':False}))
    async def shot(name):
     path=f'/tmp/world-m6-{name}.png';await call('take_screenshot',{'pageId':pid,'format':'png','filePath':path});shutil.copyfile(path,OUT/f'{name}.png')
    ready=await ev("""async()=>{const t=performance.now();while(performance.now()-t<90000&&!(window._fields?.ready&&_fields.tHL&&!document.querySelector('#splash')&&window.__m4SkyProbe))await new Promise(r=>setTimeout(r,200));if(!window.__m4SkyProbe||!_fields.ready||!_fields.tHL)throw Error('not ready');_dbg.ui.touched=true;const g=_dbg.globe;return {ready:_fields.ready,ice:_fields.iceOn,canvas:document.elementFromPoint(g.cx,g.cy)?.id,earth:!!_dbg.earth,view:[innerWidth,innerHeight,devicePixelRatio]}}""");report['ready']=ready;assert ready['canvas']=='globe' and not ready['earth'],ready;print('READY',ready,flush=True)
    for name,lon,lat,k in [('europe',15,45,1),('americas',-75,25,1),('alps',8.2,46.2,5.5),('greenland',-42,71,3.8)]:
     report[name]={}
     for variant in ('A','C','A-repeat'):
      which='A' if variant=='A-repeat' else variant
      pose=await ev(f"""async()=>{{const g=_dbg.globe;_dbg.ui.touched=true;g.k={k};g.lon0={lon};g.lat0={lat};__m4SkyProbe.reset('{which}');if(g._bgc)g._bgc.key='';g.dirty=true;g.render();await new Promise(r=>setTimeout(r,450));return {{cx:g.cx,cy:g.cy,R:g.R,k:g.k,lon:g.lon0,lat:g.lat0,variant:__m4SkyProbe.state().variant,gl:_fields.gl.getError(),field:!document.querySelector('canvas.sky397-stars').hidden}}}}""")
      assert not pose['gl'] and pose['variant']==which,pose;report[name][variant]=pose;await shot(f'{name}-{variant}');print('SHOT',name,variant,pose,flush=True)
     a,b,c=(report[name][x] for x in ('A','C','A-repeat'));assert all(abs(a[k]-v[k])<.001 for k in ('cx','cy','R','k','lon','lat') for v in (b,c)),report[name]
    # Compare three real paths and late fade at fixed phases. No synthetic trail.
    for variant in ('A','B','C'):
     report[variant]={};await ev(f"()=>{{const g=_dbg.globe;g.k=1;g.lon0=15;g.lat0=45;g.dirty=true;g.render();__m4SkyProbe.reset('{variant}');return true;}}")
     for n in range(3):
      phases={}
      for phase in (.18,.45,.82,.98):
       await ev(f"()=>{{__m4SkyProbe.sample({n},{phase});return true;}}")
       sm=await ev("""()=>{const g=_dbg.globe,t=document.querySelectorAll('canvas.sky397')[1],r=t.getBoundingClientRect(),ctx=t.getContext('2d'),im=ctx.getImageData(0,0,t.width,t.height),tr=ctx.getTransform();let drawn=0,inside=0,opacity=0;for(let j=0;j<t.height;j++)for(let i=0;i<t.width;i++){const a=im.data[(j*t.width+i)*4+3];if(!a)continue;drawn++;opacity+=a;const lx=(i+.5-tr.e)/tr.a,ly=(j+.5-tr.f)/tr.d;if(Math.hypot(lx-g.cx,ly-g.cy)<g.R-.5)inside++;}return {drawn,inside,opacity,visible:!t.hidden,gl:_fields.gl.getError(),style:[t.style.left,t.style.top],rect:[r.left,r.top]}}""");assert not sm['inside'] and not sm['gl'] and sm['visible'],sm;phases[str(phase)]=sm
       if phase==.45:assert sm['drawn']>0,sm;await shot(f'comet-{n}-{variant}')
      assert phases['0.98']['opacity']<phases['0.45']['opacity'],phases;report[variant][f'path{n}']=phases;print('COMET',variant,n,[(p,d['drawn'],d['opacity']) for p,d in phases.items()],flush=True)
     gate=await ev("""()=>{const g=_dbg.globe;window.dispatchEvent(new Event('pointerdown'));const stop=__m4SkyProbe.state();g.mapMode=true;g.checkSky(g.cx,g.cy,g.R,true);const map=__m4SkyProbe.state();g.mapMode=false;g.checkSky(g.cx,g.cy,g.R,false);return {stop,map,restore:__m4SkyProbe.state()}}""");assert gate['stop']['trailHidden'] and gate['map']['fieldHidden'],gate;report[variant]['gate']=gate
    report['console']=await call('list_console_messages',{'pageId':pid,'types':['error','warn'],'pageSize':20})
 # Actual visible pixels, with A/A control. Zoom checks may have asynchronous
 # tile upgrades; expose A/A rather than claiming exact whole-screen equality.
 for scene in ('europe','americas','alps','greenland'):
  a,b,c=[np.array(Image.open(OUT/f'{scene}-{x}.png').convert('RGB')).astype('int16') for x in ('A','C','A-repeat')];r=report[scene]['A'];y,x=np.ogrid[:a.shape[0],:a.shape[1]];rad=np.hypot(x-r['cx'],y-r['cy']);metrics={}
  for lbl,mask in [('inside',rad<r['R']-3),('halo',(rad>=r['R']+2)&(rad<r['R']+29))]:
   if mask.any():metrics[lbl]={'pixels':int(mask.sum()),'mean_AB':float(np.abs(a-b)[mask].mean()),'mean_AA':float(np.abs(a-c)[mask].mean())}
  report[scene]['pixels']=metrics
 (OUT/'visual-results.json').write_text(json.dumps(report,indent=2));print('VISUAL MCP PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
