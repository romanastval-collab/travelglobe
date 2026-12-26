"""Actual WebGL loss/restore: exact base and height readback with local fixture.
CHROME_PATH=/path/to/chromium python tests/fields_restore401_browser.py
"""
import os,asyncio
from fields_memory401_browser import launch
from visual_probe401 import BASE,INIT,until
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(**({'executable_path':os.environ['CHROME_PATH']} if os.getenv('CHROME_PATH') else {}),headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox'])
  c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True)
  await c.add_init_script(INIT);pg=await c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
  report={};first=await launch(pg,'restore-before',report)
  await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('extension missing');__lc.loseContext();}")
  await until(pg,"_fields.lost && !_fields.ok && _fields.gl.isContextLost()",timeout=15000)
  await pg.evaluate("()=>__lc.restoreContext()")
  await until(pg,"_fields.ready && _fields.tHL && _fields.iceOn && _fields.restoredN>0",timeout=120000)
  assert await pg.evaluate("()=>!_fields.gl.isContextLost() && _fields.gl.getError()===0")
  from fields_memory401_browser import READBACK
  r=await pg.evaluate(READBACK)
  import hashlib
  assert hashlib.sha256(r['base'].encode()).hexdigest()==first['baseHash'],r
  assert hashlib.sha256(r['height'].encode()).hexdigest()==first['heightHash'],r
  assert not errs,errs
  print('CONTEXT RESTORE PASS, base/height exact SHA-256, 0 JS errors',flush=True)
  await c.close();await b.close()
asyncio.run(main())
