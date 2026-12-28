"""E3.1z — dimensions/material audit of actual app at normal and compact heights.
Uses only isolated synthetic local data. Run with PORT and CHROME_PATH.
"""
import asyncio, copy, io, json, os
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright
from _browser import launch
ROOT=Path(__file__).resolve().parents[1]
BASE=f"http://localhost:{os.getenv('PORT','8000')}/"
FILLED=json.loads((ROOT/'tests/fixtures/routes_four.json').read_text())['data']
SHOTS=os.getenv('SHOTS')
def ok(label,condition,detail=""):
    assert condition,f"{label}: {detail}"
    print("OK",label,detail,flush=True)
async def ready(pg):
    for _ in range(500):
        if await pg.evaluate("!!(window.worldStarted||window._dbg)&&!document.body.classList.contains('intro')&&document.querySelectorAll('#tiles .tile').length>=5"):break
        await asyncio.sleep(.1)
    else: raise AssertionError("App not ready")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x=>x.remove())")
async def tab(pg,k,sel):
    await pg.evaluate(f"document.querySelector('#tiles .tile[data-k={k}]').click()")
    await pg.locator(sel).first.wait_for(state='visible')
async def rows(pg,selector):
    await pg.locator(selector).first.wait_for(state="visible")
    # Measure after the opening state and panel transform settle, not during entrance.
    await pg.wait_for_function("""sel=>{const el=document.querySelector(sel);if(!el)return false;const m=el.closest('.modal,.av-crop');return !m||(m.classList.contains('show')&&(!el.closest('.panel')||getComputedStyle(el.closest('.panel')).transform==='none'))}""",arg=selector)
    return await pg.locator(selector).evaluate_all("""xs=>xs.filter(e=>e.getBoundingClientRect().height>0).map(e=>{
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {h:Math.round(r.height*100)/100,w:Math.round(r.width*100)/100,
      y:Math.round(r.top*100)/100,b:Math.round(r.bottom*100)/100,bg:s.backgroundImage,shadow:s.boxShadow,
      color:s.color,background:s.backgroundColor,radius:s.borderRadius,label:e.innerText}
    })""")
def heights(rs):return [r['h'] for r in rs]
def gaps(rs):return [round(b['y']-a['b'],1) for a,b in zip(rs,rs[1:])]
def material(r):return r['bg'],r['shadow']
async def shot(pg,name):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True,exist_ok=True)
        await pg.screenshot(path=str(Path(SHOTS)/f'{name}.png'),animations='disabled')
async def context(b,w,h,filled):
    data=copy.deepcopy(FILLED);data['ownerName']=''
    if not filled: data['countries']=[];data['home']=None;data['homes']=[]
    ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=True,is_mobile=True,reduced_motion='reduce')
    await ctx.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
    await ctx.add_init_script("""(() => {if(!sessionStorage.getItem('seed-e31z')){sessionStorage.setItem('seed-e31z','1');localStorage.setItem('moy-globus-data-v1',%s);}for(const [k,v] of [['world-install-hint','1'],['world-theme','dark'],['world-ask-skip','1']])localStorage.setItem(k,v)})()"""%json.dumps(json.dumps(data,ensure_ascii=False)))
    pg=await ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    await pg.goto(BASE+'?intro=S');await ready(pg)
    return ctx,pg,errors
async def close(pg,sel):
    await pg.keyboard.press('Escape');await pg.locator(sel).wait_for(state='detached')
async def audit(b,w,h):
    H=52 if h>700 else 48; G=10 if h>700 else 8; badge=34 if h>700 and w>350 else 30
    tag=f'{w}x{h}'
    ctx,pg,errors=await context(b,w,h,False)
    for k,s in [('countries','.countries-empty'),('years','.path-empty'),('plans','.plans-empty')]:
        # countries may already be active — don't toggle the sheet closed.
        if not await pg.locator(s+' > .btn').is_visible():await tab(pg,k,s+' > .btn')
        r=await rows(pg,s+' > .btn');ok(tag+' '+k+' CTA',heights(r)==[H],heights(r))
    await tab(pg,'add','.add-sheet-action');a=await rows(pg,'.add-sheet-action')
    ok(tag+' Add rows',heights(a)==[H,H],heights(a))
    ok(tag+' Add badge',heights(await rows(pg,'.add-sheet-symbol'))==[badge,badge])
    await shot(pg,tag+'-add')
    await tab(pg,'profile','#profile .av-btn')
    empty=await rows(pg,'#profile .av-btn .av')
    ok(tag+' empty avatar 96',empty[0]['h']==empty[0]['w']==96)
    ok(tag+' native avatar target, camera removed',await pg.locator('#profile .av-cam').count()==0 and heights(await rows(pg,'#profile .b16-file'))==[96])
    ok(tag+' Name CTA',heights(await rows(pg,'#profile .nm.ask'))==[H])
    await pg.locator('#profile .nm.ask').click();await pg.locator('.modal.name-editor.show').wait_for()
    ok(tag+' name editor input and check 44',heights(await rows(pg,'.name-editor-row input'))==[44] and heights(await rows(pg,'.name-editor-row .confirm'))==[44])
    await pg.locator('.name-editor-row input').fill('Роман');await pg.locator('.name-editor-row .confirm').click()
    await pg.locator('#profile .av-initial').wait_for()
    ok(tag+' initial avatar unchanged',heights(await rows(pg,'#profile .av-btn .av'))==[96])
    await pg.locator('.modal.name-editor').wait_for(state='detached')
    await pg.locator('#profile .nm:not(.ask)').click()
    await pg.locator('.modal.name-editor.show').wait_for()
    edit=(heights(await rows(pg,'.name-editor-row input')),heights(await rows(pg,'.name-editor-row .confirm')))
    ok(tag+' name edit input and confirm 44',edit==([44],[44]),edit)
    await close(pg,'.modal.name-editor')
    # Portrait upload using the real input, storage and crop.
    out=io.BytesIO();Image.new('RGB',(480,480),'#688ca8').save(out,'PNG')
    async with pg.expect_file_chooser() as fc:await pg.locator('#profile .b16-file').click()
    await (await fc.value).set_files({'name':'test.png','mimeType':'image/png','buffer':out.getvalue()})
    await pg.locator('.av-crop.show').wait_for()
    ok(tag+' crop round actions 44',heights(await rows(pg,'.avc-bar .profile-round-action'))==[44,44])
    await pg.locator('.avc-done').click();await pg.locator('.av-crop').wait_for(state='detached')
    await pg.locator('#profile .editor-b11-photo .b11-filters button').first.wait_for()
    await pg.locator('#profile .editor-b11-photo .b10-head .confirm').click()
    await pg.locator('#profile .editor-b11 .b11-minus').wait_for()
    await pg.locator('#profile .editor-b11 .b10-head .confirm').click()
    await pg.locator('#profile .prof:not(.prof-sub) .av img').wait_for()
    ok(tag+' photo avatar 96',heights(await rows(pg,'#profile .av-btn .av img'))==[96])
    await pg.locator('#profile .b16-file').press('Delete');await pg.locator('.modal.photo-options.show').wait_for()
    pr=await rows(pg,'.photo-options-rows button')
    ok(tag+' photo action rows and gap',heights(pr)==[H,H] and gaps(pr)==[G],(heights(pr),gaps(pr)))
    ok(tag+' photo material = Add',material(pr[0])==material(pr[1])==material(a[0]),pr[0]['bg'])
    ok(tag+' photo panel true background', (await rows(pg,'.modal.photo-options .panel'))[0]['background']=='rgb(8, 11, 17)')
    await shot(pg,tag+'-photo')
    await close(pg,'.modal.photo-options')
    ok(tag+' empty profile rows',all(x==H for x in heights(await rows(pg,'#profile .prof-row'))))
    ok(tag+' empty page no errors',not errors,errors)
    await ctx.close()
    ctx,pg,errors=await context(b,w,h,True)
    await tab(pg,'add','.add-sheet-action');a=await rows(pg,'.add-sheet-action')
    await tab(pg,'profile','#profile .av-btn');r=await rows(pg,'#profile .prof-row')
    ok(tag+' populated profile action heights',len(r)==5 and heights(r)==[H]*5,heights(r))
    ok(tag+' grouped travel / separate settings gaps',gaps(r)==[0,0,G,G],gaps(r))
    group=(await rows(pg,'#profile .b16-travel-group'))[0]
    ok(tag+' shared grouped travel and settings satin',material(group)==material(r[3])==material(r[4]) and all(x['shadow']=='none' for x in r[:3]))
    ok(tag+' settings icon material distinct',material((await rows(pg,'#profile .b16-settings-card .lead.chip'))[0])!=material((await rows(pg,'#profile .b16-travel-group .lead.chip'))[0]))
    ok(tag+' Profile badge',heights(await rows(pg,'#profile .prof-row .lead.chip'))==[badge]*5)
    await shot(pg,tag+'-profile')
    await pg.locator('#profile .prof-share').click();await pg.locator('.modal.pass.tl-view.show').wait_for()
    ok(tag+' Passport share action',heights(await rows(pg,'.pass-share'))==[H])
    ok(tag+' full-screen passport, no scrim/grab',await pg.locator('.b20-travel .scrim,.b20-travel .grab').count()==0 and heights(await rows(pg,'.b20-travel .tl-round-back'))==[44])
    await pg.locator('.b20-travel .share-prev canvas').wait_for()
    ok(tag+' passport 1000x1500',await pg.locator('.b20-travel canvas').evaluate('c=>[c.width,c.height]')==[1000,1500])
    await close(pg,'.modal.pass')
    await pg.locator('#profile .prof-year').click();await pg.locator('.modal.pass.tl-view.show').wait_for()
    ok(tag+' Year share action',heights(await rows(pg,'.pass-share'))==[H])
    yrs=pg.locator('.tl-years button')
    if await yrs.count():ok(tag+' Year selector 46 in 62 cap',all(x==46 for x in heights(await rows(pg,'.tl-years button'))) and heights(await rows(pg,'.tl-history'))==[62])
    if await yrs.count():
        selected=pg.locator('.tl-years button[aria-pressed=true]')
        ok(tag+' Year selected recess and sapphire face',await selected.count()==1 and await selected.evaluate("e=>getComputedStyle(e).backgroundImage!=='none'&&getComputedStyle(e,'::before').backgroundImage!=='none'"))
    await pg.locator('.b20-travel .share-prev canvas').wait_for()
    ok(tag+' year 1000x1500',await pg.locator('.b20-travel canvas').evaluate('c=>[c.width,c.height]')==[1000,1500])
    await close(pg,'.modal.pass')
    await pg.locator('#profile .prof-records').click();await pg.locator('#profile .rl-body').wait_for()
    # Metrics are intentionally content-sized; detail action rows use same minimum.
    tiles=await rows(pg,'#profile .rl-tile');ok(tag+' Records metric cards readable',len(tiles)>0 and all(x['h']>=H for x in tiles))
    print(tag+' Records metric-card height range',min(heights(tiles)),max(heights(tiles)),flush=True)
    await pg.locator('#profile .sub-head .backlink').click();await pg.locator('#profile .prof-look').wait_for()
    await pg.locator('#profile .prof-look').click();await pg.locator('.modal.look .tl-tabs').wait_for()
    ok(tag+' Appearance tabs 44',all(x==44 for x in heights(await rows(pg,'.modal.look .tl-tabs button'))))
    for k in (1,2,3):
        await pg.locator('.modal.look .tl-tabs button').nth(k).click()
        await asyncio.sleep(.15)
        sels=pg.locator('.modal.look .lk-seg:not(.mini) button')
        if await sels.count():ok(tag+f' Appearance segmented page {k}',all(x>=44 for x in heights(await rows(pg,'.modal.look .lk-seg:not(.mini) button'))))
        dots=pg.locator('.modal.look .sw-line .sw')
        if await dots.count():ok(tag+f' Appearance swatch hit page {k}',all(x>=44 for x in heights(await rows(pg,'.modal.look .sw-line .sw'))))
        if k==3:ok(tag+' Pin shape selectors 44',all(x==44 for x in heights(await rows(pg,'.modal.look .shp'))))
    await close(pg,'.modal.look')
    await pg.locator('#profile .prof-data').click();await pg.locator('#profile .tl-data .prof-row').first.wait_for()
    d=await rows(pg,'#profile .tl-data .prof-row')
    ok(tag+' Data action rows',heights(d)==[H]*4,heights(d))
    ok(tag+' Data action gaps',gaps(d)==[G]*3,gaps(d))
    ok(tag+' Data material',all(material(x)==material(a[0]) for x in d))
    await pg.locator('#profile .save-backup').click();await pg.locator('.send-backup').wait_for()
    ok(tag+' Data save action',heights(await rows(pg,'.send-backup'))==[H])
    ok(tag+' filled page no errors',not errors,errors)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await launch(p,executable_path=os.getenv('CHROME_PATH') or None,headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        for w,h in [(390,844),(393,640)]:await audit(b,w,h)
        await b.close()
asyncio.run(main())
