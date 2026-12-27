"""Untimed, isolated M12k visual audit. No source patches, no actual user data."""
import asyncio,hashlib,json
STATE="""async()=>{const g=_dbg.globe,f=_fields,pass=await import('./js/pass.js'),theme=await import('./js/theme.js'),sky=window.__m4SkyProbe;return {skin:pass.PASS.skin,fill:pass.PASS.fill,fillAmount:pass.fillAmount(),look:{...theme.look},lightDisabled:theme.LIGHT_OFF,theme:document.documentElement.dataset.theme,tab:_dbg.ui.tab,selected:_dbg.ui.selected,globeHit:document.elementFromPoint(g.cx,g.cy)?.id,canvasVisible:getComputedStyle(g.canvas).visibility,mapMode:g.mapMode,mapButtonHidden:document.getElementById('btn-map').hidden,earthActive:!!_dbg.earth,pose:[g.lon0,g.lat0,g.k],curvature:g.curv,moving:g.moving,animating:!!_dbg.anim,pinCount:g.pins.length,home:!!g.home,oldHomes:g.oldHomes.length,paths:_dbg.pathRoutes?.length??null,sky:sky?.state(),ready:!!(f.ok&&f.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost),step:f.step,buffer:[f.c.width,f.c.height],frame:g._nR,intro:!!document.querySelector('#splash,body.intro'),controls:['#topbar','#sheet','#tiles'].map(s=>getComputedStyle(document.querySelector(s)).visibility)}}"""
READY="()=>window._dbg&&window._fields?.ready&&_fields.tHL&&_fields.iceOn&&!document.querySelector('#splash,body.intro')"
async def scenes(browser,base,q,init,root,software,only=None,variant="control"):
 ctx=await browser.new_context(viewport={'width':240,'height':520} if software else {'width':393,'height':852},device_scale_factor=1 if software else 3,is_mobile=True,has_touch=True,service_workers='block',reduced_motion='no-preference')
 await ctx.add_init_script(init)
 # Isolate all external requests: fixture only.
 await ctx.route(lambda u:not u.startswith(base),lambda r:r.abort())
 pg=await ctx.new_page();out={'checks':[],'errors':[],'captures':[],'note':'Scripted scenarios and actual screenshots separate from timed tests; manual aesthetic approval still open.'}
 pg.on('pageerror',lambda e:out['errors'].append(str(e)))
 pg.on('response',lambda r:out['errors'].append('HTTP '+str(r.status)+' '+r.url.split('?')[0]) if r.url.startswith(base) and r.status>=400 else None)
 async def step(name,fn):
  record={'name':name,'status':'running'};out['checks'].append(record)
  try:
   record['evidence']=await asyncio.wait_for(fn(),100)
   record['status']='pass';print('scene',name,'PASS',flush=True)
  except Exception as e:
   record.update(status='fail',error=str(e));print('scene',name,'FAIL',str(e)[:200],flush=True)
  finally:(root/'scenes.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
 async def state():return await pg.evaluate(STATE)
 async def wait_ready():await pg.wait_for_function(READY,timeout=70000,polling=200)
 async def settle(ms=500):
  await pg.wait_for_timeout(ms)
  await pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
 async def snap(name):
  s=await state()
  file=root/'scenes'/f'{name}.png';file.parent.mkdir(exist_ok=True)
  try:b=await pg.screenshot(path=str(file),timeout=45000 if software else 20000)
  except Exception as e:
   out['captures'].append({'file':None,'requested':str(file.relative_to(root)),'state':s,'error':str(e)});raise
  out['captures'].append({'file':str(file.relative_to(root)),'sha256':hashlib.sha256(b).hexdigest(),'state':s})
  return s
 async def reload():
  await pg.goto(base+q,wait_until='commit',timeout=30000)
  await wait_ready();await settle(400)
 async def initial():
  await pg.goto(base+q,wait_until='commit')
  # Capture presentation separately; if device is too slow and intro already ended,
  # report missing splash sample rather than fabricating one.
  await pg.wait_for_function("()=>!!document.querySelector('#splash')||!!performance.getEntriesByName('w-end').length",timeout=60000,polling=100)
  if await pg.locator('#splash').count():
   await pg.screenshot(path=str(root/'splash.png'),timeout=20000)
   out['splashCapture']='splash.png'
  else:out['splashCapture']=None
  await wait_ready();s=await snap('01-black-overview')
  assert s['ready'] and s['step']==1 and not s['intro'] and s['skin']=='g' and s['pinCount']>0 and s['home'] and s['sky']['valid'],s
  assert s['globeHit']=='globe',s['globeHit']
  return s
 async def disabled():
  s=await state();assert s['lightDisabled'] and s['mapButtonHidden'] and not s['mapMode'] and not s['earthActive'],s
  return {k:s[k] for k in ('lightDisabled','mapButtonHidden','mapMode','earthActive')}
 async def comets():
  vals=[]
  for n in range(3):
   d=await pg.evaluate("""n=>{const p=__m4SkyProbe,g=_dbg.globe;p.stop();p.sample(n,.45);const el=document.querySelector('canvas.sky397:not(.sky397-stars)'),pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;let alpha=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])alpha++;return {n,alpha,state:p.state()}}""",n)
   assert d['alpha']>0 and not d['state']['trailHidden'],d
   await snap(f'02-comet-{n+1}')
   vals.append(d)
  await pg.evaluate('()=>__m4SkyProbe.stop()')
  return vals
 async def rotation():
  await pg.evaluate('()=>__m4SkyProbe.stop()')
  before=await state()
  coords=await pg.evaluate('()=>({x:_dbg.globe.cx,y:_dbg.globe.cy})')
  x,y=coords['x'],coords['y']
  await pg.mouse.move(x,y);await pg.mouse.down()
  for i in range(1,13):
   await pg.mouse.move(x-i*min(80,x*.7)/12,y+i*.7);await pg.wait_for_timeout(30)
  await pg.mouse.up();await settle(800);after=await snap('03-rotation')
  assert abs(after['pose'][0]-before['pose'][0])>.1 and after['sky']['guide']!=before['sky']['guide'] and after['ready'],(before,after)
  return {'before':before,'after':after,'input':'actual browser pointer drag'}
 async def zoom():
  await pg.evaluate('()=>{const g=_dbg.globe;_dbg.ui.touched=true;g.k=2.2;g.dirty=true}')
  await settle(750);s=await snap('04-zoom')
  assert s['pose'][2]>2 and s['ready'] and s['step']==1 and s['sky']['trailHidden'],s
  await pg.evaluate('()=>{const g=_dbg.globe;g.k=1;g.dirty=true}')
  await settle(700)
  return s
 async def skins():
  vals=[]
  for k in ('b','g'):
   await pg.evaluate("""async k=>{const p=await import('./js/pass.js');p.setGlobeSkin(k);_dbg.globe.dirty=true}""",k)
   await settle(700);s=await snap('05-skin-'+k)
   assert s['skin']==k and s['ready'] and s['step']==1,s
   vals.append(s)
  return vals
 async def styles():
  vals=[]
  saved=await pg.evaluate("async()=>({...((await import('./js/theme.js')).look)})")
  try:
   for style in ('silk','thread','glow','dash'):
    await pg.evaluate("""async s=>{const t=await import('./js/theme.js');t.setLook({routeStyle:s},{save:false});_dbg.globe.dirty=true}""",style)
    await settle(350);s=await snap('06-route-'+style);assert s['look']['routeStyle']==style and s['ready'],s;vals.append(s)
   for shape in ('circle','drop','flag','pin'):
    await pg.evaluate("""async s=>{const t=await import('./js/theme.js');t.setLook({shape:s},{save:false});_dbg.globe.dirty=true}""",shape)
    await settle(350);s=await snap('07-pin-'+shape);assert s['look']['shape']==shape and s['pinCount']>0,s;vals.append(s)
  finally:await pg.evaluate("async s=>{(await import('./js/theme.js')).setLook(s,{save:false});_dbg.globe.dirty=true}",saved)
  return vals
 async def fill():
  vals=[]
  for level in (25,60,100):
   await pg.evaluate("""async l=>{const p=await import('./js/pass.js');p.setAmount(l);_dbg.globe.dirty=true}""",level)
   await settle(350);s=await snap('08-fill-'+str(level));assert s['ready'] and s['fill'] and abs(s['fillAmount']-level/100)<.001,s;vals.append(s)
  return vals
 async def tabs():
  vals=[]
  for k in ('years','plans','countries'):
   await pg.evaluate('k=>_dbg.openTab(k)',k);await settle(1000);s=await snap('09-tab-'+k);assert s['tab']==k,s;vals.append(s)
  return vals
 async def country():
  id=await pg.evaluate("()=>_dbg.store.countries.find(c=>c.id)?.id")
  assert id
  await pg.evaluate("id=>_dbg.select(id)",id)
  await settle(2400);s=await snap('10-country')
  assert s['selected']==id and not s['intro'],s
  # Real user-facing back button, not an internal state-only hook.
  await pg.locator('.sc-back').first.click(timeout=15000)
  await settle(1900);end=await snap('11-return-overview')
  assert not end['selected'] and end['ready'] and end['curvature']>=.99 and end['pose'][2]<=1.1,end
  # The old M14 probe used a bare select(null). Capture it separately:
  # controls remain honest even when the internal API did not own the camera.
  await pg.evaluate("id=>_dbg.select(id)",id)
  await settle(2400)
  await pg.evaluate("()=>_dbg.select(null)")
  await settle(1900);direct=await state()
  directOK=not direct['selected'] and direct['ready'] and direct['curvature']>=.99 and direct['pose'][2]<=1.1
  if variant!='control':assert directOK,direct
  if not directOK:
   # Reset using the actual public back operation, not a scripted camera teleport.
   await pg.evaluate("id=>_dbg.select(id)",id)
   await settle(2400)
   await pg.locator('.sc-back').first.click(timeout=15000)
   await settle(1900)
  # Cancel while still in the inbound flight. The delayed open must not win.
  await pg.evaluate("id=>_dbg.select(id)",id)
  await pg.locator('.sc-back').first.click(timeout=15000)
  await settle(1900);early=await state()
  assert not early['selected'] and early['ready'] and early['curvature']>=.99 and early['pose'][2]<=1.1,early
  return {'country':s,'return':end,'directReturn':direct,'directReturnPass':directOK,'earlyButtonReturn':early}
 async def resize():
  # Independent overview: a failed country transition must not bias this case.
  await reload()
  old=pg.viewport_size
  await pg.set_viewport_size({'width':old['height'],'height':old['width']});await settle(1200)
  a=await snap('12-landscape')
  await pg.set_viewport_size(old);await settle(1200);b=await snap('12-portrait')
  assert a['ready'] and b['ready'] and not b['intro'],(a,b)
  return [a,b]
 async def skip():
  await pg.goto(base+q,wait_until='commit');await pg.wait_for_function("()=>!!document.querySelector('#splash')&&!!window._dbg",timeout=60000,polling=100)
  await pg.locator('#splash').click(force=True,position={'x':10,'y':10},timeout=5000)
  await wait_ready();s=await snap('12-skip')
  assert not s['intro'] and s['ready'],s
  return s
 async def fallback():
  await pg.emulate_media(reduced_motion='no-preference')
  async def block(route):await route.abort()
  await ctx.route('**/img/fv4/base.webp*',block)
  try:
   await pg.goto(base+q,wait_until='commit')
   await pg.wait_for_function("()=>window._dbg&&!document.querySelector('#splash,body.intro')&&performance.getEntriesByName('w-end').length",timeout=70000,polling=200)
   await settle(400)
   s=await snap('14-primary-texture-unavailable')
   assert not s['intro'] and s['globeHit']=='globe' and not s['mapMode'],s
   return {'intentionalBaseAbort':True,'interactiveFallback':s,'fullQualityNotRequiredForFaultCase':True}
  finally:await ctx.unroute('**/img/fv4/base.webp*',block)
 async def reduced():
  await pg.emulate_media(reduced_motion='reduce')
  await reload();s=await snap('13-reduced')
  assert not s['intro'] and s['ready'] and s['sky']['trailHidden'],s
  return s
 try:
  for name,fn in [('static-splash-and-black-passport',initial),('approved-disabled-modes',disabled),('three-comet-paths',comets),('actual-drag-star-parallax',rotation),('scripted-zoom-no-comet',zoom),('two-passport-skins',skins),('route-styles-and-pin-shapes',styles),('three-country-fill-percentages',fill),('visits-path-plans-tabs',tabs),('country-flight-and-return',country),('orientation-resize',resize),('skip-splash',skip),('reduced-motion',reduced),('primary-texture-fault-fallback',fallback)]:
   if not only or name in only or name=='static-splash-and-black-passport':await step(name,fn)
 finally:
  try:await asyncio.wait_for(ctx.close(),20)
  except Exception as e:out['errors'].append('context cleanup: '+repr(e))
 return out
