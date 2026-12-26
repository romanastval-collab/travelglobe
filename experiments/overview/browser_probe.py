"""Experimental, not a production/release gate. Full renderer remains unchanged.
Run from repo root: CHROME_PATH=/tmp/chromium python -u experiments/overview/browser_probe.py
MODE=all|baseline|hold|progressive|height; DPR=1|2|3; SHOTS=1|0.
DIRECT=1 selects direct overview; PACKED=1 selects packed HL with it.
HEIGHT_ONLY=1 selects the full-base packed HL experiment.
Outputs in .baseline-out/overview-{DPR}*/. Uses one loopback server and fixture.
"""
import asyncio, json, os, sys, pathlib, hashlib, time
from PIL import Image
import numpy as np
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import BASE,INIT,until
from fields_memory401_browser import READBACK
DIRECT=os.getenv('DIRECT','0')=='1'
PACKED=os.getenv('PACKED','0')=='1'
HEIGHT_ONLY=os.getenv('HEIGHT_ONLY','0')=='1'
if HEIGHT_ONLY:
    from patch_height import render
elif DIRECT:
    from patch_direct import render
else:
    from patch import render

DPR=int(os.getenv('DPR','1'))
OUT=ROOT/'.baseline-out'/(f'overview-{DPR}'+('-direct' if DIRECT else '')+('-packed' if PACKED else '')+('-height-only' if HEIGHT_ONLY else ''));OUT.mkdir(parents=True,exist_ok=True)
PATCH=render((ROOT/'js/fields.js').read_text())
HTML=(ROOT/'index.html').read_text()
PRELOAD='<link rel="preload" href="img/fv4/base.webp" as="fetch" crossorigin>'
assert PRELOAD in HTML
OVHTML=HTML.replace(PRELOAD,PRELOAD.replace('base.webp','overview2048.webp').replace('crossorigin>','crossorigin fetchpriority="high">'))
if HEIGHT_ONLY:
    OVHTML=HTML.replace('</head>','<link rel="preload" href="img/hl6-2048-packed-experiment.webp" as="fetch" crossorigin fetchpriority="low">\n</head>')
elif DIRECT:
    critical='img/hl6-2048-packed-experiment.webp' if PACKED else 'img/hl6-2048.webp'
    OVHTML=OVHTML.replace('</head>',f'<link rel="preload" href="{critical}" as="fetch" crossorigin fetchpriority="low">\n</head>')
CAMERAS=[('americas',-75,25),('europe',15,45),('pacific',179,-8)]
MARKS=r"""()=>{let f=_fields,g=_dbg.globe;return {marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)])),fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),baseW:f.baseW||4096,fullReady:f.fullReady??true,ice:f.iceOn,ready:f.ready,height:!!f.tHL,ctxError:f.gl.getError(),center:document.elementFromPoint(g.cx,g.cy)?.id,zoom:g.k,globe:[g.cx,g.cy,g.R],jobs:f.jobs.length,resources:performance.getEntriesByType('resource').filter(x=>/overview2048|\/fv4\/base\.webp|hl6-2048|ice6/.test(x.name)).map(x=>({url:x.name.split('/').pop(),start:Math.round(x.startTime),end:Math.round(x.responseEnd),transfer:x.transferSize,bytes:x.encodedBodySize}))}}"""
async def capture(pg,mode,report):
    for name,lon,lat in CAMERAS:
        await pg.evaluate(f"()=>{{const d=_dbg;d.ui.touched=true;d.globe.lon0={lon};d.globe.lat0={lat};d.globe.k=1;d.globe.dirty=true;}}")
        await until(pg,"!_dbg.globe.dirty && _fields.ready && _fields.tHL && performance.now()-_fields.hlT0>500",timeout=60000)
        await pg.wait_for_timeout(250)
        r=await pg.evaluate("()=>{const g=_dbg.globe;return {lon:g.lon0,lat:g.lat0,k:g.k,cx:g.cx,cy:g.cy,R:g.R,baseW:_fields.baseW||4096}}")
        fn=OUT/f'{mode}-{name}.png'
        await pg.screenshot(path=str(fn),timeout=90000)
        report[name]=r;print('SHOT',mode,name,r,flush=True)
async def run(browser,mode):
    c=await browser.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='block',is_mobile=True,has_touch=True)
    await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
    if mode!='baseline':
        await c.route('**/js/fields.js*',lambda r:r.fulfill(body=PATCH,content_type='text/javascript'))
        # Match the experimental critical asset instead of preloading the full base.
        await c.route(lambda u:u.startswith(BASE) and (u.split('?')[0]==BASE or u.split('?')[0]==BASE+'index.html'),lambda r:r.fulfill(body=OVHTML,content_type='text/html'))
    await c.add_init_script(INIT)
    pg=await c.new_page();errors=[];http=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
    label=BASE+('' if mode=='baseline' else '?packedhl=1' if HEIGHT_ONLY else '?overview='+mode+('&packedhl=1' if PACKED else ''))
    print('START',mode,'DPR',DPR,flush=True)
    await pg.goto(label,wait_until='domcontentloaded',timeout=90000)
    expr="_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)"
    if mode=='progressive':expr+=" && _fields.fullReady"
    await until(pg,expr,timeout=120000)
    r=await pg.evaluate(MARKS);r['mode']=mode;r['errors']=errors;r['httpErrors']=http
    print('RESULT',json.dumps(r,ensure_ascii=False),flush=True)
    assert r['ready'] and r['height'] and r['ice'] and r['center']=='globe' and not r['ctxError'] and not errors and not http,r
    if mode=='hold':assert r['baseW']==2048 and not r['fullReady'] and 'w-overview-ready' in r['marks'] and 'w-full-start' not in r['marks'],r
    if HEIGHT_ONLY and mode!='baseline':assert r['baseW']==4096 and 'w-hl-uploaded' in r['marks'],r
    if mode=='progressive':assert r['baseW']==4096 and r['fullReady'] and r['marks']['w-overview-ready']<=r['marks']['w-full-swap'],r
    if mode!='hold':
        h=await pg.evaluate(READBACK)
        assert not h['glErrors'],h
        r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest()
        print('HASHES',r['baseHash'],r['heightHash'],flush=True)
    if os.getenv('SHOTS','1')=='1' and mode!='progressive':
        r['cameras']={};await capture(pg,mode,r['cameras'])
    (OUT/f'{mode}.json').write_text(json.dumps(r,indent=2))
    await c.close()
    return r
def compare():
    files=[OUT/'baseline.json',OUT/'hold.json']
    if not all(x.exists() for x in files):return
    a,b=map(lambda x:json.loads(x.read_text()),files)
    metrics={}
    for name,_,_ in CAMERAS:
        if not (OUT/f'baseline-{name}.png').exists() or not (OUT/f'hold-{name}.png').exists():continue
        ar=np.array(Image.open(OUT/f'baseline-{name}.png').convert('RGB')).astype('int16')
        br=np.array(Image.open(OUT/f'hold-{name}.png').convert('RGB')).astype('int16')
        assert ar.shape==br.shape
        ca=a['cameras'][name];cb=b['cameras'][name]
        assert abs(ca['cx']-cb['cx'])<.1 and abs(ca['cy']-cb['cy'])<.1 and abs(ca['R']-cb['R'])<.1,(ca,cb)
        y,x=np.ogrid[:ar.shape[0],:ar.shape[1]]
        # Exclude outside globe; include coastlines, relief, pins and routes.
        mask=((x-ca['cx']*DPR)**2+(y-ca['cy']*DPR)**2)<((ca['R']-.5)*DPR)**2
        diff=np.abs(ar-br)[mask];px=np.max(diff,axis=1)
        metrics[name]={'mean_abs_rgb':round(float(diff.mean()),3),'p95_abs_rgb':float(np.percentile(diff,95)),'pct_pixels_any_channel_gt_12':round(float(np.mean(px>12))*100,3),'pct_pixels_any_channel_gt_30':round(float(np.mean(px>30))*100,3)}
    if metrics:
        (OUT/'visual-diff.json').write_text(json.dumps(metrics,indent=2));print('VISUAL_DIFF',json.dumps(metrics),flush=True)
async def main():
    mode=os.getenv('MODE','all');modes=(['baseline','height'] if HEIGHT_ONLY else ['baseline','hold','progressive']) if mode=='all' else [mode]
    if mode=='height' and not HEIGHT_ONLY:raise ValueError('MODE=height requires HEIGHT_ONLY=1')
    async with async_playwright() as p:
        opts=dict(headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        results={}
        try:
            for m in modes:results[m]=await run(b,m)
        finally:await b.close()
    if 'baseline' in results and ('progressive' in results or 'height' in results):
        ref=results.get('progressive') or results['height']
        assert results['baseline']['baseHash']==ref['baseHash'] and results['baseline']['heightHash']==ref['heightHash'],results
        print('FULL UPGRADE BIT-IDENTICAL',flush=True)
    baseline_path=ROOT/'.baseline-out'/f'overview-{DPR}'/'baseline.json'
    if baseline_path.exists():
        ref=json.loads(baseline_path.read_text())
        for m,r in results.items():
            if m in ('progressive','height'):
                assert ref['baseHash']==r['baseHash'] and ref['heightHash']==r['heightHash'],(m,r)
                print('FULL TEXTURES MATCH SAVED BASELINE',m,flush=True)
    compare()
    print('PROBE PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
