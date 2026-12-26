"""Optional actual Chrome DevTools MCP smoke test of the startup graph prototype."""
import asyncio, json, os, pathlib, re, shutil, sys
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import BASE,OUT
home=pathlib.Path(os.getenv('GRAPHICS_MCP_HOME',str(pathlib.Path.home()/'.local/share/world-graphics-mcp')))
exe=home/'npm/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'
assert exe.is_file(),exe
def body(res):return '\n'.join(getattr(v,'text','') for v in res.content if v.type=='text')
async def main():
    args=[str(exe),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader']
    if os.getenv('CHROME_PATH'):args.append('--executablePath='+os.environ['CHROME_PATH'])
    spec=StdioServerParameters(command=shutil.which('node'),args=args,env={**os.environ,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'},cwd=str(home))
    report={}
    with open(OUT/'report-mcp-stderr.log','w') as err:
        async with stdio_client(spec,errlog=err) as (r,w):
            async with ClientSession(r,w) as s:
                await s.initialize();tools=await s.list_tools();print('Chrome DevTools MCP tools',len(tools.tools),flush=True)
                async def call(name,args):
                    res=await s.call_tool(name,args)
                    if res.isError:raise RuntimeError(name+': '+body(res))
                    return body(res)
                start=await call('new_page',{'url':'about:blank','isolatedContext':'WorldM2Graph'})
                ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',start)
                if not ids:ids=re.findall(r'(?m)^\s*(\d+):\s+about:blank.*?\[selected\]',await call('list_pages',{}))
                assert ids,start;pid=int(ids[-1])
                await call('emulate',{'pageId':pid,'viewport':'393x852x1,mobile,touch','colorScheme':'dark'})
                await call('navigate_page',{'pageId':pid,'type':'url','url':BASE+'.baseline-out/overview-report.html','timeout':60000})
                async def eval_js(fn):return await call('evaluate_script',{'pageId':pid,'function':fn,'waitForStableDom':False})
                # Check that all chart rows are present, FCP target lines are real,
                # and the page does not horizontally overflow at phone width.
                cold=await eval_js("""()=>{const n=document.querySelectorAll('.run').length,w=document.documentElement.scrollWidth;if(n!==4||w>innerWidth||!document.querySelector('.target'))throw Error('cold graph');return {runs:n,viewport:innerWidth,scrollWidth:w,clock:document.querySelector('#origin').value}}""")
                report['cold']=cold;print(cold,flush=True)
                await call('take_screenshot',{'pageId':pid,'format':'png','filePath':'/tmp/world-m2-graph-cold.png'})
                shutil.copyfile('/tmp/world-m2-graph-cold.png',OUT/'overview-report-cold.png')
                cache=await eval_js("""()=>{const g=document.querySelector('#group');g.value='cache';g.dispatchEvent(new Event('change'));const n=document.querySelectorAll('.run').length,w=document.documentElement.scrollWidth;if(n!==5||w>innerWidth||document.querySelector('.target')||document.querySelector('#origin').value!=='fields0')throw Error('cache graph');return {runs:n,viewport:innerWidth,scrollWidth:w,clock:document.querySelector('#origin').value}}""")
                report['cache']=cache;print(cache,flush=True)
                await call('take_screenshot',{'pageId':pid,'format':'png','filePath':'/tmp/world-m2-graph-cache.png'})
                shutil.copyfile('/tmp/world-m2-graph-cache.png',OUT/'overview-report-cache.png')
                await call('emulate',{'pageId':pid,'viewport':'320x700x1,mobile,touch','colorScheme':'dark'})
                narrow=await eval_js("""()=>{const w=document.documentElement.scrollWidth;if(w>innerWidth)throw Error('narrow overflow');return {viewport:innerWidth,scrollWidth:w}}""")
                report['narrow']=narrow;print(narrow,flush=True)
                report['console']=await call('list_console_messages',{'pageId':pid,'types':['error','warn'],'pageSize':10})
    (OUT/'report-mcp-results.json').write_text(json.dumps(report,indent=2))
    print('GRAPH MCP PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
