"""Real Chromium tests for boot data equivalence, memory and installed offline.
MODE=legacy uses the checked previous visual-branch fields.js (comparison only).
MODE=cache performs cold/warm/install-only offline launches with real SW.
CHROME_PATH=/path/to/chromium python -u tests/fields_memory401_browser.py
"""
import asyncio, json, os, time, hashlib
from playwright.async_api import async_playwright
from visual_probe401 import BASE, INIT, OUT, ROOT, until

# Hash every byte of RGBA base and HL at mip 0 in bounded slices. readPixels not
# timed; used only after readiness, to avoid changing startup measurements.
READBACK = """async () => {
 const f=_fields,g=_dbg.globe,gl=f.gl,marks=Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]));
 const result={marks,ready:f.ready,height:!!f.tHL,ice:f.iceOn,gen:f.gen,baseGen:f.baseGen,bootStrips:f.bootStrips||0,at1:!!f.at1,at2:!!f.at2,ob:!!f.fbOB,atlasDrops:f.l1Drops||0,zoom:g.k,canvas:document.elementFromPoint(g.cx,g.cy)?.id,sw:!!navigator.serviceWorker.controller,glErrors:[]};
 const err=()=>{let e;while((e=gl.getError())!==gl.NO_ERROR){result.glErrors.push(e);if(result.glErrors.length>10)break;}};
 err();
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 for(const [name,tex,w,h] of [['base',f.tBase,4096,2048],['height',f.tHL,2048,1024]]){
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO '+name);
  const bytes=new Uint8Array(w*256*4), digests=[];
  for(let y=0;y<h;y+=256){gl.readPixels(0,y,w,256,gl.RGBA,gl.UNSIGNED_BYTE,bytes);digests.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''));}
  result[name]=digests.join(':');
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);err();return result;
}"""
# Keep the entire sequence synchronous with WebGL: await after reading all.
READBACK=READBACK.replace("digests.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''));","digests.push(crypto.subtle.digest('SHA-256',bytes));").replace("result[name]=digests.join(':');","result[name]=digests;").replace("err();return result;","err();for(const n of ['base','height'])result[n]=(await Promise.all(result[n])).map(x=>Array.from(new Uint8Array(x)).map(y=>y.toString(16).padStart(2,'0')).join('')).join(':');return result;")
CORE=['img/fv4/base.webp','img/fv4/blocks.json','img/fields_ids.json','img/hl6-2048.webp','img/ice6.webp']
async def launch(pg,label,report,hashes=True):
    print('Start',label,flush=True)
    await pg.goto(BASE,wait_until='domcontentloaded',timeout=90000)
    await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
    if hashes:r=await pg.evaluate(READBACK)
    else:r=await pg.evaluate("""() => {let f=_fields,g=_dbg.globe;return {marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)])),ready:f.ready,height:!!f.tHL,ice:f.iceOn,at1:!!f.at1,at2:!!f.at2,ob:!!f.fbOB,bootStrips:f.bootStrips||0,canvas:document.elementFromPoint(g.cx,g.cy)?.id,sw:!!navigator.serviceWorker.controller,glErrors:[f.gl.getError()].filter(Boolean)};}""")
    for n in ('base','height'):
        if isinstance(r.get(n),str):r[n+'Hash']=hashlib.sha256(r[n].encode()).hexdigest();r.pop(n)
    r['height']=bool(r.get('heightHash') or r.get('height'))
    report[label]=r
    print(label,json.dumps(r),flush=True)
    assert r['ready'] and r['height'] and r['ice'] and r['canvas']=='globe' and not r['glErrors'],r
    return r
async def install(pg):
    # The app normally registers only on HTTPS; loopback is a secure context,
    # register the identical SW explicitly here, without editing app behavior.
    await pg.evaluate("async ()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready}")
    await until(pg,"navigator.serviceWorker.controller",timeout=120000)
    files=await pg.evaluate("async()=>{const c=await caches.open('world-globe-3');return (await c.keys()).map(x=>new URL(x.url).pathname.slice(1));}")
    assert all(x in files for x in CORE),files
    return files
async def main():
    mode=os.getenv('MODE','cache');report={};errors=[];http=[]
    async with async_playwright() as p:
        opts={'headless':True,'args':['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox']}
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        async def open_context(sw='allow'):
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers=sw,is_mobile=True,has_touch=True)
            await c.add_init_script(INIT)
            # External routes are unrelated to the local globe. Do not route the
            # local cache test itself, as Playwright routing disables HTTP caching.
            await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            pg=await c.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
            pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) and '/flags-svg/' not in r.url else None)
            return c,pg
        c,pg=await open_context('block' if mode=='legacy' else 'allow')
        if mode=='legacy':
            fn=ROOT/'.baseline-out/fields12e20-before.js'
            assert fn.exists()
            await c.route('**/js/fields.js*',lambda r:r.fulfill(path=fn,content_type='text/javascript'))
            await launch(pg,'legacy',report);await c.close()
        else:
            r=await launch(pg,'cold',report)
            assert r['bootStrips']==4 and not r['at1'] and not r['at2'] and not r['ob'],r
            legacy=OUT/'fields-memory-legacy.json'
            if legacy.exists():
                ref=json.loads(legacy.read_text())['legacy']
                assert r['baseHash']==ref.get('baseHash',ref.get('base')) and r['heightHash']==ref.get('heightHash',ref.get('height')),r
            if mode=='cache':
                await install(pg)
                print('Installed five core globe assets',flush=True)
                warm=await launch(pg,'warm',report)
                assert warm['sw'] and r['baseHash']==warm['baseHash'] and r['heightHash']==warm['heightHash'],report
                # Network off, fresh document controlled by SW.
                await c.set_offline(True)
                offline=await launch(pg,'offline',report)
                assert offline['sw'] and offline['baseHash']==r['baseHash'] and offline['heightHash']==r['heightHash'],report
                await c.close()
                # Separate fresh context: install before any app navigation.
                c,pg=await open_context()
                await pg.goto(BASE+'tests/fixtures/trips_main.json')
                # Register root service worker explicitly from nested fixture.
                await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                await until(pg,"navigator.serviceWorker.controller",timeout=120000)
                await c.set_offline(True)
                virgin=await launch(pg,'install-only-offline',report)
                assert virgin['sw'] and virgin['baseHash']==r['baseHash'] and virgin['heightHash']==r['heightHash'],report
                await c.close()
            elif mode=='memory':
                await pg.evaluate("()=>{window._fl1idle=200;const d=_dbg;d.ui.touched=true;d.globe.lon0=10;d.globe.lat0=48;d.globe.k=2.2;d.globe.dirty=true;}")
                await until(pg,"_fields.at1 && _fields.fbOB && [..._fields.blocks.values()].some(b=>b.baked)",timeout=120000)
                report['zoom'] = await pg.evaluate("()=>({at1:_fields.at1,ob:!!_fields.fbOB,glError:_fields.gl.getError(),baked:[..._fields.blocks.values()].filter(b=>b.baked).length})")
                assert not report['zoom']['glError'],report
                print('zoom',report['zoom'],flush=True)
                await pg.evaluate("()=>{_dbg.globe.k=1;_dbg.globe.dirty=true}")
                await until(pg,"!_fields.at1 && !_fields.fbOB && _fields.l1Drops>0",timeout=120000)
                report['overview'] = await pg.evaluate("()=>({at1:_fields.at1,drops:_fields.l1Drops,baseReady:_fields.ready,glError:_fields.gl.getError()})")
                assert report['overview']['baseReady'] and not report['overview']['glError'],report
                print('overview',report['overview'],flush=True)
                await c.close()
            else:await c.close()
        await b.close()
    report['pageErrors']=errors;report['httpErrors']=http
    (OUT/f'fields-memory-{mode}.json').write_text(json.dumps(report,indent=2))
    assert not errors,errors
    assert not http,http
    print('Memory/cache checks PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
