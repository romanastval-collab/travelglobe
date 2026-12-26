"""Read-only local Chrome DevTools MCP smoke on the actual isolated M11 preview.
Requires the restored World graphics MCP profile, not a production origin.
Not a timing benchmark. No screenshot or user data exported.
"""
import asyncio,os,sys,json,threading,functools,http.server,shutil,re
from pathlib import Path
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client
base=Path.home()/'.local/share/world-graphics-mcp';preview=Path(sys.argv[1]).resolve();assert (preview/'M11-PREVIEW.txt').is_file()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(preview)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m9shader=0&m11stream=1&m11pump=1&m11sky=1&m10visual=1'
async def main():
    args=[str(base/'npm/node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js'),'--headless','--isolated','--no-usage-statistics','--no-performance-crux','--executablePath=/tmp/chromium','--chrome-arg=--use-angle=swiftshader','--chrome-arg=--enable-unsafe-swiftshader']
    params=StdioServerParameters(command=shutil.which('node'),args=args,env={**os.environ,'CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS':'1'})
    async with asyncio.timeout(90):
        async with stdio_client(params) as (r,w):
            async with ClientSession(r,w) as c:
                await c.initialize()
                page=await c.call_tool('new_page',{'url':url})
                assert not page.isError,page.content
                js="""async()=>{for(let i=0;i<100;i++){if(window._fields?.ready&&_fields.tHL&&!document.querySelector('#splash')){const f=_fields;return {ready:f.ready,relief:!!f.tHL,canvas:!!document.getElementById('fields'),cpuUploads:f.m10CPUUploads||0,stream:f.m11TransferStats??f.m11Stats?.(),streamMarks:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-m11-upload-')).length,visual:window.__m4SkyProbe?.state().variant,gl:f.gl.getError(),skyLayers:document.querySelectorAll('canvas.sky397').length,worldStarted:window.worldStarted}}await new Promise(r=>setTimeout(r,250))}return {ready:false,worldStarted:window.worldStarted}}"""
                pages=await c.call_tool('list_pages',{})
                listing='\n'.join(x.text for x in pages.content if hasattr(x,'text'))
                print('PAGES',listing,flush=True)
                matches=[int(x) for x in re.findall(r'(?m)^\s*(\d+)\s*:[^\n]*'+re.escape(url),listing)]
                if not matches:
                    matches=[int(x) for x in re.findall(r'(?m)^\s*(\d+)\s*:[^\n]*http://127\.0\.0\.1:',listing)]
                assert len(matches)==1,listing
                data=await c.call_tool('evaluate_script',{'pageId':matches[0],'function':js})
                assert not data.isError,data.content
                out={'server':'chrome-devtools-mcp','result':[x.model_dump(mode='json') for x in data.content]};print(json.dumps(out,ensure_ascii=False,indent=2))
                raw='\n'.join(x.text for x in data.content if hasattr(x,'text'));assert re.search(r'"cpuUploads"\s*:\s*8',raw) and re.search(r'"visual"\s*:\s*"D"',raw) and re.search(r'"streamMarks"\s*:\s*8',raw) and re.search(r'"gl"\s*:\s*0',raw),raw
                (Path(__file__).parent/'mcp-app-results.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
try:asyncio.run(main())
finally:srv.shutdown()
