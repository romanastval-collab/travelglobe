"""v413 E3.1u-y: six avatar decisions on synthetic data, real native file input and IDB.
Run against the local checkout: PORT=8873 CHROME_PATH=/usr/bin/chromium python tests/ui_profile_avatar.py
"""
import asyncio, io, json, os
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
from _browser import launch

ROOT = Path(__file__).resolve().parents[1]
PORT = int(os.getenv("PORT", "8000"))
BASE = f"http://localhost:{PORT}/"
DATA = json.loads((ROOT / "tests/fixtures/routes_four.json").read_text())["data"]
DATA["ownerName"] = ""
SHOTS = os.getenv("SHOTS")
def ok(label, condition=True, detail=""):
    assert condition, f"{label}: {detail}"
    print("OK", label, detail, flush=True)
def photo(color):
    img = Image.new("RGB", (640, 480), color)
    draw = ImageDraw.Draw(img)
    draw.rectangle((140,80,460,400), fill="#c4d6ea")
    draw.ellipse((215,135,425,345), fill="#365f81")
    buf = io.BytesIO(); img.save(buf, "PNG"); return {"name":"synthetic.png","mimeType":"image/png","buffer":buf.getvalue()}
async def box(loc):
    # Startup may replace the profile DOM when asynchronous photo metadata
    # arrives. Re-resolve only detached/invisible nodes: never retry a wrong
    # measured dimension, so the existing exact geometry assertions stay strict.
    for _ in range(30):
        await loc.wait_for(state="visible", timeout=5000)
        b = await loc.bounding_box()
        if b is not None:
            return tuple(round(b[k]) for k in ("width","height"))
        await asyncio.sleep(.05)
    raise AssertionError("Control kept detaching before geometry could be measured")
async def geom(loc):
    return await loc.evaluate("(e)=>({bg:getComputedStyle(e).backgroundImage,shadow:getComputedStyle(e).boxShadow,color:getComputedStyle(e).color,radius:getComputedStyle(e).borderRadius})")
async def shot(pg, name):
    if SHOTS:
        Path(SHOTS).mkdir(parents=True, exist_ok=True)
        await pg.screenshot(path=str(Path(SHOTS)/f"{name}.png"),animations="disabled")
async def eventually(pg, expression, timeout=60000):
    for _ in range(timeout//100):
        if await pg.evaluate(f"(()=>{{try{{return !!({expression})}}catch{{return false}}}})()"): return
        await asyncio.sleep(.1)
    raise AssertionError(f"Timeout: {expression}")
async def profile(pg):
    await eventually(pg,"(window.worldStarted === true || window._dbg) && document.querySelectorAll('#tiles .tile').length >= 4")
    await eventually(pg,"!document.body.classList.contains('intro')")
    await pg.evaluate("document.querySelectorAll('#modals > *').forEach(x=>x.remove())")
    if not await pg.locator("#profile .av-btn").is_visible():
        await pg.evaluate("document.querySelector('#tiles .tile[data-k=profile]').click()")
    await pg.locator("#profile .av-btn").wait_for(state="visible")
    # The app intentionally does not block startup on IndexedDB. Let the
    # real photos cache initialize and wait for the actual profile subtree
    # to stop being replaced; no app code or expected sizes are changed.
    await eventually(pg, "window._dbg?.photos?._thumbs instanceof Map")
    await pg.evaluate("""() => new Promise((resolve,reject)=>{
      const root=document.querySelector('#profile');let quiet,deadline;
      const finish=()=>{observer.disconnect();clearTimeout(quiet);clearTimeout(deadline);resolve()};
      const reset=()=>{clearTimeout(quiet);quiet=setTimeout(finish,450)};
      const observer=new MutationObserver(reset);observer.observe(root,{childList:true,subtree:true});
      deadline=setTimeout(()=>{observer.disconnect();clearTimeout(quiet);reject(new Error('Profile DOM did not settle'))},6000);reset();
    })""")
async def pick(pg, trigger, payload):
    async with pg.expect_file_chooser() as chooser:
        await trigger.click()
    await (await chooser.value).set_files(payload)
    await pg.locator(".av-crop.show").wait_for(state="visible")
async def snapshot_idb(pg):
    return await pg.evaluate("""new Promise((resolve,reject)=>{
      const r=indexedDB.open('moy-globus'); r.onerror=()=>reject(r.error);
      r.onsuccess=()=>{ const db=r.result; const q=db.transaction('photos').objectStore('photos').getAll();
        q.onsuccess=async()=>{const records=q.result; db.close(); resolve(await Promise.all(records.sort((a,b)=>String(a.id).localeCompare(String(b.id))).map(async p=>[p.id,p.kind,p.blob?.size,p.blob?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await p.blob.arrayBuffer()))):null])))};q.onerror=()=>reject(q.error);};
    })""")
async def main():
    async with async_playwright() as p:
        b = await launch(p,executable_path=os.getenv("CHROME_PATH") or None,headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        ctx = await b.new_context(viewport={"width":390,"height":844},device_scale_factor=1,has_touch=True,is_mobile=True, reduced_motion="reduce")
        await ctx.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
        await ctx.add_init_script("""(() => { if (!sessionStorage.getItem('seed-avatar')) { sessionStorage.setItem('seed-avatar','1'); localStorage.setItem('moy-globus-data-v1', %s); } for (const [k,v] of [['world-install-hint','1'],['world-theme','dark'],['world-ask-skip','1']])localStorage.setItem(k,v); })();""" % json.dumps(json.dumps(DATA,ensure_ascii=False)))
        pg=await ctx.new_page(); errors=[];pg.on("pageerror",lambda e:errors.append(str(e)))
        await pg.goto(BASE+"?intro=S")
        await profile(pg)
        av=pg.locator("#profile .av-btn"); face=av.locator(".av"); camera=av.locator(".av-cam")
        ok("1 Empty B3: 96×96, silhouette 48×48", await box(face)==(96,96) and await box(face.locator("svg"))==(48,48))
        empty=await geom(face);ok("1 Sapphire B3 recess", "3px 4.5px" in empty["shadow"],empty["shadow"])
        ok("4 camera B3 30×30 / glyph 18×18 / hit target 96×96",await box(camera)==(30,30) and await box(camera.locator("svg"))==(18,18) and await box(av)==(96,96))
        await shot(pg,"01-empty")
        await pg.locator("#profile .nm.ask").click(); await pg.locator(".name-editor-row input").fill("Роман")
        await pg.locator(".name-editor-row .confirm").click()
        await face.locator(".av-initial").wait_for(state="visible")
        ini=face.locator(".av-initial")
        ok("2 Initial B3: Р, 44px/650; same material",await ini.inner_text()=="Р" and await ini.evaluate("e=>getComputedStyle(e).fontSize+' '+getComputedStyle(e).fontWeight")=="44px 650" and await geom(face)==empty)
        await shot(pg,"02-initial")
        await pick(pg,av,photo("#4e7a9a"))
        crop=pg.locator(".av-crop.show");hole=crop.locator(".avc-hole")
        ok("5 Crop: 366×366 and paired 44×44 buttons",await box(hole)==(366,366) and await box(crop.locator(".avc-cancel"))==(44,44) and await box(crop.locator(".avc-done"))==(44,44))
        ok("5 Crop dual neutral edge, distinct relief", "inset" in (await geom(hole))["shadow"] and (await geom(crop.locator(".avc-cancel")))["bg"]!=(await geom(crop.locator(".avc-done")))["bg"])
        before=await crop.locator("canvas").evaluate("e=>e.style.transform")
        hb=await hole.bounding_box(); await pg.mouse.move(hb["x"]+hb["width"]/2,hb["y"]+hb["height"]/2); await pg.mouse.wheel(0,-190)
        await asyncio.sleep(.2)
        ok("5 Crop responds to zoom",await crop.locator("canvas").evaluate("e=>e.style.transform")!=before)
        await shot(pg,"05-crop")
        await crop.locator(".avc-done").click()
        await face.locator("img").wait_for(state="visible"); await pg.locator(".av-crop").wait_for(state="detached")
        ok("3 Photo B3: original 96×96, no filter",await box(face.locator("img"))==(96,96) and await face.locator("img").evaluate("e=>getComputedStyle(e).filter")=="none")
        ok("3 Photo graphite seat", (await geom(face))["bg"]=="none" and "3.8px" in (await geom(face))["shadow"])
        saved=await snapshot_idb(pg);ok("3 saved to IndexedDB",any(i[0]=="avatar" and i[2]>0 for i in saved))
        await shot(pg,"03-photo")
        await av.click(); modal=pg.locator(".modal.photo-options.show"); await modal.wait_for(state="visible")
        rows=modal.locator(".photo-options-rows button")
        await asyncio.sleep(.5)
        ok("6 B3.1 exact 340×206/R24, two 308×52/R16 tiles",await box(modal.locator(".panel"))==(340,206) and await box(rows.nth(0))==(308,52) and await box(rows.nth(1))==(308,52) and (await geom(modal.locator(".panel")))["radius"]=="24px",await box(modal.locator(".panel")))
        a,d=await geom(rows.nth(0)),await geom(rows.nth(1))
        ok("6 Tiles identical material; Coral label only",a["bg"]==d["bg"] and a["shadow"]==d["shadow"] and d["color"]=="rgb(255, 113, 133)" and a["radius"]==d["radius"]=="16px")
        ok("6 No close icon; accessible backdrop",await modal.locator(".profile-round-action").count()==0 and await modal.locator(".scrim").get_attribute("aria-label")=="Закрыть окно")
        await shot(pg,"06-dialog")
        await pg.touchscreen.tap(10,100);await pg.locator(".modal.photo-options").wait_for(state="detached")
        ok("6 Tap outside preserves photo",await snapshot_idb(pg)==saved)
        await av.click();await modal.wait_for(state="visible");await pg.keyboard.press("Escape");await pg.locator(".modal.photo-options").wait_for(state="detached")
        ok("6 Escape preserves photo",await snapshot_idb(pg)==saved)
        await av.click();await modal.wait_for(state="visible")
        await pick(pg,rows.nth(0),photo("#ad5e54"));await pg.locator(".avc-cancel").click();await pg.locator(".av-crop").wait_for(state="detached")
        ok("5 Cancel replacement preserves original",await snapshot_idb(pg)==saved)
        await av.click();await modal.wait_for(state="visible")
        await pick(pg,rows.nth(0),photo("#ad5e54"));await crop.locator(".avc-done").click();await pg.locator(".av-crop").wait_for(state="detached")
        replaced=await snapshot_idb(pg);ok("3 replacement photo saved",any(i[0]=="avatar" for i in replaced) and replaced!=saved)
        await av.click();await modal.wait_for(state="visible");await rows.nth(1).click()
        await face.locator(".av-initial").wait_for(state="visible");await pg.locator(".modal.photo-options").wait_for(state="detached")
        ok("6 one-tap deletion, no confirmation; initial restored",await face.locator(".av-initial").inner_text()=="Р" and not any(i[0]=="avatar" for i in await snapshot_idb(pg)) and await pg.locator("#modals .modal.show").count()==0)
        await pg.reload();await profile(pg)
        ok("6 persisted deletion after reload",await face.locator(".av-initial").inner_text()=="Р" and not any(i[0]=="avatar" for i in await snapshot_idb(pg)))
        ok("No page errors",not errors,errors)
        await b.close()
asyncio.run(main())
