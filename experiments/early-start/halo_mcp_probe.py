"""Actual Travel Lights 28px vs 18px halo A/B using Chrome DevTools MCP.
Real screenshots, same phone viewport/camera, fixture trips. Reduced motion
prevents comets from confounding the steady-state screenshot comparison.
"""
import asyncio, json, os, pathlib, re, shutil, sys
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
# Use original runtime assets, except for the single halo test overlay.
os.environ['PACKED']='0'
import probe
from halo_patch import render
from PIL import Image
import numpy as np
ROOT=probe.ROOT;OUT=probe.OUT
probe.OVERLAY=probe.overlay(False)
probe.OVERLAY['/js/globe.js']=(render((ROOT/'js/globe.js').read_text()),'text/javascript')
BASE=probe.BASE
# INIT is the actual fixture used by the earlier app checks.
INIT=probe.INIT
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
    with open(OUT/'halo-mcp-stderr.log','w') as err:
        async with stdio_client(spec,errlog=err) as (r,w):
            async with ClientSession(r,w) as s:
                await s.initialize();t=await s.list_tools();print('Chrome DevTools MCP tools',len(t.tools),flush=True)
                async def call(name,args):
                    res=await s.call_tool(name,args)
                    if res.isError:raise RuntimeError(name+': '+body(res))
                    return body(res)
                start=await call('new_page',{'url':'about:blank','isolatedContext':'WorldM3Halo'})
                ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',start)
                if not ids:ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',await call('list_pages',{}))
                assert ids,start;pid=int(ids[-1])
                await call('emulate',{'pageId':pid,'viewport':'393x852x1,mobile,touch','colorScheme':'dark','prefersReducedMotion':'reduce'})
                await call('navigate_page',{'pageId':pid,'type':'url','url':BASE,'initScript':INIT,'timeout':90000})
                async def ev(fn):return read_eval(await call('evaluate_script',{'pageId':pid,'function':fn,'waitForStableDom':False}))
                ready=await ev("""async()=>{const t=performance.now();while(performance.now()-t<90000&&!(window._fields?.ready&&_fields.tHL&&!document.querySelector('#splash')))await new Promise(r=>setTimeout(r,200));if(!_fields.ready||!_fields.tHL)throw Error('map not ready');const g=_dbg.globe;return {ready:_fields.ready,height:!!_fields.tHL,canvas:document.elementFromPoint(g.cx,g.cy)?.id,viewport:[innerWidth,innerHeight,devicePixelRatio]}}""")
                assert ready['canvas']=='globe',ready;report['ready']=ready;print('READY',ready,flush=True)
                for name,lon,lat in [('europe',15,45),('americas',-75,25)]:
                    report[name]={}
                    # A, B and repeat A, so the comparator can identify any
                    # unrelated render/temporal differences.
                    for variant in ('current','thin','current-repeat'):
                        v='thin' if variant=='thin' else 'current'
                        result=await ev(f"""async()=>{{const d=_dbg,g=d.globe;d.ui.touched=true;g.k=1;g.lon0={lon};g.lat0={lat};g.dirty=true;window.__m3Halo='{v}';if(g._bgc)g._bgc.key='';g.render();await new Promise(r=>setTimeout(r,400));g.dirty=true;g.render();if(window.__m3HaloRendered!=='{v}')throw Error('halo did not render');return {{variant:window.__m3HaloRendered,lon:g.lon0,lat:g.lat0,k:g.k,cx:g.cx,cy:g.cy,R:g.R,glError:_fields.gl.getError(),gen:_fields.gen,baseGen:_fields.baseGen}}}}""")
                        assert not result['glError'] and result['k']==1,result
                        report[name][variant]=result;print('SHOT',name,variant,result,flush=True)
                        file=f'/tmp/world-m3-{name}-{variant}.png'
                        await call('take_screenshot',{'pageId':pid,'format':'png','filePath':file})
                        shutil.copyfile(file,OUT/f'halo-{name}-{variant}.png')
                    a,b,c=(report[name][x] for x in ('current','thin','current-repeat'))
                    assert all(abs(a[k]-v[k])<.001 for k in ('cx','cy','R','k','lon','lat') for v in (b,c)),report[name]
                report['console']=await call('list_console_messages',{'pageId':pid,'types':['error','warn'],'pageSize':20})
                # Same actual MCP session: verify the M3 measured timeline
                # at mobile widths and all three comparison groups.
                await call('navigate_page',{'pageId':pid,'type':'url','url':BASE+'experiments/early-start/startup-timeline.html','timeout':60000})
                graph={}
                for kind in ('cold','cache','early'):
                    graph[kind]=await ev(f"""()=>{{const g=document.querySelector('#group');g.value='{kind}';g.dispatchEvent(new Event('change'));const n=document.querySelectorAll('.run').length,w=document.documentElement.scrollWidth;if(n!==4||w>innerWidth||!document.querySelector('.dot[data-type=decode]'))throw Error('timeline data/layout');return {{rows:n,width:innerWidth,scrollWidth:w,clock:document.querySelector('#origin').value}}}}""")
                graph['fields0']=await ev("""()=>{const o=document.querySelector('#origin');o.value='fields0';o.dispatchEvent(new Event('change'));if(document.querySelector('.target'))throw Error('fields0 targets');return {clock:o.value,rows:document.querySelectorAll('.run').length}}""")
                await call('emulate',{'pageId':pid,'viewport':'320x700x1,mobile,touch','colorScheme':'dark','prefersReducedMotion':'reduce'})
                graph['narrow']=await ev("""()=>{if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow');return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth}}""")
                report['graph']=graph
                report['graphConsole']=await call('list_console_messages',{'pageId':pid,'types':['error','warn'],'pageSize':20})
                print('GRAPH MCP',json.dumps(graph),flush=True)
    # Quantify actual screenshots in the outside halo ring and the disk
    # interior (exclude rim pixels). No claim of identical whole-screen
    # rendering if the repeat-A control differs.
    for name in ('europe','americas'):
        src=np.array(Image.open(OUT/f'halo-{name}-current.png').convert('RGB')).astype('int16')
        dst=np.array(Image.open(OUT/f'halo-{name}-thin.png').convert('RGB')).astype('int16')
        ctl=np.array(Image.open(OUT/f'halo-{name}-current-repeat.png').convert('RGB')).astype('int16')
        r=report[name]['current'];y,x=np.ogrid[:src.shape[0],:src.shape[1]]
        rad=np.hypot(x-r['cx'],y-r['cy'])
        metrics={}
        for label,mask in [('inside',rad<r['R']-3),('halo',(rad>=r['R']+2)&(rad<r['R']+29))]:
            d=np.abs(src-dst)[mask];c=np.abs(src-ctl)[mask]
            metrics[label]={'mean_abs_rgb_AB':float(d.mean()),'mean_abs_rgb_AA':float(c.mean()),'p95_abs_rgb_AB':float(np.percentile(d,95))}
        report[name]['pixel_diff']=metrics
    (OUT/'halo-mcp-results.json').write_text(json.dumps(report,indent=2))
    print('HALO MCP PASS',json.dumps({n:report[n]['pixel_diff'] for n in ('europe','americas')}),flush=True)
if __name__=='__main__':asyncio.run(main())
