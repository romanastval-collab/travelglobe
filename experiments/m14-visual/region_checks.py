"""Untimed expanded view cases. No timing verdict or adaptation override."""
import asyncio,hashlib,json,struct
from pathlib import Path
# These are existing high-detail patches, ice/coast and dateline cases; the
# scripted camera is not a gesture-path test. No new map data or rendering.
POSES=[('alps',7.72,45.98,60,'alps'),('himalaya',86.925,27.99,60,'himalaya'),('andes',-70.01,-32.65,60,'andes'),('greenland-ice',-42,73,4,None),('norway-coast',10,64,7,None),('dateline-east',179,8,2,None),('dateline-west',-179,8,2,None),('overview-return',-75.7,33,1,None)]
SNAP="""()=>{const f=window._fields,g=window._dbg?.globe,p=f?.pkP;return {t:performance.now(),reliefAge:f?.tHL?performance.now()-f.hlT0:null,surfaceActive:!!g?._FG,pose:g?[g.lon0,g.lat0,g.k]:null,ready:!!(f?.ok&&f.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost),step:f?.step,dpr:devicePixelRatio,buffer:f?[f.c.width,f.c.height]:null,drawingBuffer:f?.gl?[f.gl.drawingBufferWidth,f.gl.drawingBufferHeight]:null,epoch:f?.initEpoch,gen:f?.gen,peak:p?{id:p.id,loading:p.loading,age:performance.now()-p.t0,texture:!!f.tPK}:null,frame:g?._nR,intro:!!document.querySelector('#splash,body.intro'),visibility:document.visibilityState,focus:document.hasFocus()}}"""
def png_size(data):
    if data[:8]!=b'\x89PNG\r\n\x1a\n' or data[12:16]!=b'IHDR':raise ValueError('not PNG')
    return list(struct.unpack('>II',data[16:24]))
def proof(a,b,pose,peak,dims):
    reasons=[]
    for label,s in [('before',a),('after',b)]:
        if not s.get('ready') or s.get('intro') or s.get('surfaceActive') is not True or not isinstance(s.get('reliefAge'),(int,float)) or s['reliefAge']<400:reasons.append(label+':full-relief')
        if s.get('step')!=1 or s.get('dpr')!=3 or s.get('buffer')!=[1179,2556] or s.get('drawingBuffer')!=[1179,2556]:reasons.append(label+':native-resolution')
        if s.get('visibility')!='visible' or s.get('focus') is not True:reasons.append(label+':visibility')
        p=s.get('pose');
        if not p or abs((p[0]-pose[0]+180)%360-180)>.01 or abs(p[1]-pose[1])>.01 or abs(p[2]-pose[2])>.01:reasons.append(label+':pose')
        if peak:
            p=s.get('peak') or {}
            if p.get('id')!=peak or p.get('loading') or not p.get('texture') or p.get('age',0)<650:reasons.append(label+':peak')
    if a.get('epoch') is None or a.get('gen') is None or a.get('epoch')!=b.get('epoch') or a.get('gen')!=b.get('gen'):reasons.append('epoch/gen')
    if dims!=[1179,2556]:reasons.append('image-dimensions')
    return reasons
async def review(browser,base,q,init,out):
    directory=out/'regions';directory.mkdir();rows=[];errors=[]
    ctx=await browser.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True,service_workers='block',reduced_motion='no-preference');await ctx.add_init_script(init);await ctx.route(lambda u:not u.startswith(base),lambda r:r.abort());pg=await ctx.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
    try:
        await pg.goto(base+q,wait_until='commit');await pg.wait_for_function("()=>window._dbg&&window._fields?.ready&&_fields.tHL&&_fields.iceOn&&!document.querySelector('#splash,body.intro')",timeout=70000,polling=200)
        for name,lon,lat,k,peak in POSES:
            row={'scene':name,'requestedPose':[lon,lat,k],'peak':peak};rows.append(row)
            try:
                await pg.evaluate("([lon,lat,k])=>{const g=_dbg.globe;_dbg.ui.touched=true;g.moving=false;g.interacting=false;g.lon0=lon;g.lat0=lat;g.k=k;g.dirty=true}",[lon,lat,k])
                if peak:
                    # Wait for the detail, never the desired DPR: resolution can
                    # fail and is reported as-is. No forced GPU synchronization.
                    await pg.wait_for_function("id=>{const f=_fields,p=f.pkP;return p?.id===id&&!p.loading&&!!f.tPK&&performance.now()-p.t0>=650}",arg=peak,timeout=30000,polling=150)
                else:await pg.wait_for_timeout(900)
                await pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
                a=await pg.evaluate(SNAP);p=directory/(name+'.png');data=await pg.screenshot(path=str(p));b=await pg.evaluate(SNAP);dims=png_size(data);why=proof(a,b,[lon,lat,k],peak,dims)
                row.update(before=a,after=b,file=str(p.relative_to(out)),sha256=hashlib.sha256(data).hexdigest(),dimensions=dims,reasons=why,status='not-proven' if why else 'detail-evidence-not-release-acceptance')
            except Exception as e:row.update(status='not-proven',error=repr(e))
            (directory/'regions.json').write_text(json.dumps({'rows':rows,'errors':errors},indent=2))
    finally:await ctx.close()
    return {'status':'detail-evidence-complete-not-release-acceptance' if len(rows)==len(POSES) and all(r['status']=='detail-evidence-not-release-acceptance' for r in rows) and not errors else 'detail-evidence-not-qualified','rows':rows,'errors':errors}

# Separate visual chronology only; screenshots perturb scheduling, so these
# observations must never be used to pass the 1–2s or frame-time gates.
SPLASH_STATE="""()=>{const sp=document.querySelector('#splash'),f=window._fields,g=window._dbg?.globe,wm=sp?.querySelector('.wm');return {t:performance.now(),splash:!!sp,intro:document.body?.classList.contains('intro')??null,ready:!!(f?.ok&&f.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost),wordmarkOpacity:wm?getComputedStyle(wm).opacity:null,veilOpacity:sp?getComputedStyle(sp,'::before').opacity:null,fieldVisibility:f?.c?getComputedStyle(f.c).visibility:null,buffer:f?[f.c.width,f.c.height]:null,step:f?.step??null,end:performance.getEntriesByName('w-end')[0]?.startTime??null,frame:g?._nR??null,visibility:document.visibilityState,focus:document.hasFocus()}}"""
async def splash_review(browser,base,q,init,out):
    directory=out/'splash-sequence';directory.mkdir();rows=[]
    ctx=await browser.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True,service_workers='block',reduced_motion='no-preference');await ctx.add_init_script(init);await ctx.route(lambda u:not u.startswith(base),lambda r:r.abort());pg=await ctx.new_page()
    try:
        await pg.goto(base+q,wait_until='commit')
        for target in (200,1000,1800,2600,3400,4200):
            record={'targetMs':target};rows.append(record)
            try:
                await pg.wait_for_function('t=>performance.now()>=t',arg=target,timeout=10000,polling=30)
                a=await pg.evaluate(SPLASH_STATE);p=directory/f'{target:04d}.png';data=await pg.screenshot(path=str(p));b=await pg.evaluate(SPLASH_STATE)
                record.update(before=a,after=b,file=str(p.relative_to(out)),sha256=hashlib.sha256(data).hexdigest(),dimensions=png_size(data),status='captured-not-timing-evidence')
            except Exception as e:record.update(status='not-proven',error=repr(e))
            (directory/'sequence.json').write_text(json.dumps(rows,indent=2))
    finally:await ctx.close()
    return {'status':'visual-chronology-not-timing-evidence','rows':rows}
