"""Separate driver sanity check: tiny independent WebGL context, no Travel Lights code."""
import asyncio,json,sys,os
from pathlib import Path
from playwright.async_api import async_playwright
OUT=Path(__file__).with_name('restore-minimal.json')
report={}
def save():OUT.write_text(json.dumps(report,indent=2))
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   pg=await b.new_page()
   await pg.set_content('<canvas id="c" width="16" height="16"></canvas>')
   async def e(js):return await asyncio.wait_for(pg.evaluate(js),10)
   report['initial']=await e("""()=>{window.gl=c.getContext('webgl',{preserveDrawingBuffer:false});window.ext=gl.getExtension('WEBGL_lose_context');window.ev=[];c.addEventListener('webglcontextlost',x=>{x.preventDefault();ev.push('lost')});c.addEventListener('webglcontextrestored',()=>ev.push('restored'));window.draw=()=>{gl.clearColor(.2,.4,.6,1);gl.clear(gl.COLOR_BUFFER_BIT);const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return {rgba:[...px],err:gl.getError()}};return draw()}""")
   save()
   await e("()=>ext.loseContext()")
   await asyncio.sleep(1)
   report['lost']=await e("()=>({events:ev.slice(),lost:gl.isContextLost()})");save()
   await e("()=>ext.restoreContext()")
   for _ in range(15):
    await asyncio.sleep(.3)
    report['restored']=await e("()=>({events:ev.slice(),lost:gl.isContextLost()})");save()
    if 'restored' in report['restored']['events']:break
   report['after']=await e("()=>draw()")
   report['exact']=report['initial']==report['after'];report['status']='complete';save()
  except Exception as exc:report['status']='timeout or error';report['failure']=repr(exc);save()
  finally:
   try:await asyncio.wait_for(b.close(),5)
   except Exception:pass
asyncio.run(main());print(json.dumps(report))
