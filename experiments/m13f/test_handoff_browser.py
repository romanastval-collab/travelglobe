#!/usr/bin/env python3
"""Real Chromium CSS/JS timing fixture; controlled fake GL receipt, NOT hardware QA."""
import argparse,asyncio,json,threading,http.server
from pathlib import Path
from playwright.async_api import async_playwright
from handoff_patch import PATCH
def page_for(source,case):
    p=Path(source)
    raw=(p/'js/app.js').read_text()
    patched=PATCH['js/app.js'](raw)
    intro=patched[patched.index('async function stillIntro('):patched.index('async function runIntro()')]
    css=PATCH['css/still388.css']((p/'css/still388.css').read_text())+(p/'css/rim395.css').read_text()
    script=r"""
const CASE=__CASE__;
const $=sel=>document.querySelector(sel);
const globe={canvas:$('#globe'),step:1,dpr:3,w:393,h:852,k:1,orbitActive:true,_FG:true};
const f={c:$('#fields'),ok:true,ready:true,tHL:{},iceOn:true,step:1,baseGen:[2,2],gen:2,initEpoch:1,gl:{isContextLost:()=>!!f.lost},m12iDisarm(){},m12jDisarm(){},m12kTrace:true,m12kReceipt:{full:false},hlT0:-400};
window._fields=f;
let introLayout=null,statsShown=false,m6Veil=null;const sheet={snaps:{peek:100}};
const fields=()=>f,appH=()=>852,passMode=()=>true,isLight=()=>false,renderStats=()=>{},applyGlobeLayout=()=>{},drawMask=()=>{},MARK=n=>performance.mark('w-'+n);
const skipped=new Promise(resolve=>{window.skip=resolve;});
const opacity=()=>Number(getComputedStyle($('#splash'),'::before').opacity);
window.samples=[];
const watch=()=>{if(!$('#splash'))return;window.samples.push([performance.now(),opacity()]);requestAnimationFrame(watch)};requestAnimationFrame(watch);
setTimeout(()=>{f.m12kReceipt.full=true;performance.mark('w-m12k-full-submitted',{detail:{epoch:1,gen:2,step:1,buffer:CASE==='wrong-buffer'?[786,1704]:[1179,2556],height:true,ice:true,hw:1}})},CASE==='late'?1200:200);
if(CASE==='noop-before')setTimeout(()=>window.dispatchEvent(new Event('resize')),75);
if(CASE==='noop-reveal')setTimeout(()=>window.dispatchEvent(new Event('resize')),650);
if(CASE==='noop-visual')setTimeout(()=>visualViewport.dispatchEvent(new Event('resize')),75);
if(CASE==='initial-buffer'){f.c.width=786;f.c.height=1704;setTimeout(()=>{f.c.width=1179;f.c.height=2556;window.dispatchEvent(new Event('resize'));},120);}
if(CASE==='wrong-resize')setTimeout(()=>{f.c.width=1178;window.dispatchEvent(new Event('resize'));},650);
if(CASE==='wrong-generation')setTimeout(()=>{f.gen=3;f.baseGen=[3,3];performance.mark('w-m12k-full-submitted',{detail:{epoch:1,gen:3,step:1,buffer:[1179,2556],height:true,ice:true,hw:1}});},650);
if(CASE==='loss')setTimeout(()=>{f.lost=true;f.c.dispatchEvent(new Event('webglcontextlost'));},650);
if(CASE==='skip')setTimeout(()=>window.skip(),250);
stillIntro({sp:$('#splash'),L:{cx:197,cy:350,baseR:175},endLon:0,finalLat:33,target:'peek',day:{done(){}},skipped,surfOk:()=>true,isOver:()=>false}).then(()=>{window.finished=true;performance.mark('w-end')});
"""
    script=script.replace('__CASE__',json.dumps(case))
    return f"""<!doctype html><html class="still388 m13f-handoff m13f-wait"><head><style>body{{margin:0;background:#112233}}#splash{{position:fixed;inset:0;display:flex;z-index:200}}#splash::before{{content:'';position:absolute;inset:0;z-index:-1}}#splash .wm{{z-index:2}}{css}</style></head><body class="intro"><canvas id="fields" width="1179" height="2556"></canvas><canvas id="globe"></canvas><canvas id="earth"></canvas><div class="lights"></div><div id="topbar"></div><div id="sheet"></div><div id="tiles"></div><div id="splash"><div class="wm">Travel Lights</div></div><script>{intro}\n{script}</script></body></html>"""
async def main():
    ap=argparse.ArgumentParser();ap.add_argument('--source',required=True);ap.add_argument('--chrome',required=True);a=ap.parse_args()
    con={c:page_for(a.source,c).encode() for c in ('early','noop-before','noop-reveal','noop-visual','initial-buffer','real-resize','late-real-resize','wrong-resize','wrong-generation','late','wrong-buffer','loss','skip')}
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            c=self.path.split('?')[0].lstrip('/')
            if c not in con:self.send_error(404);return
            self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(con[c])
        def log_message(self,*args):pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(executable_path=a.chrome,headless=True,args=['--no-sandbox'])
            for case in con:
                pg=await browser.new_page(viewport={'width':393,'height':852},device_scale_factor=3)
                errors=[];pg.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
                await pg.goto(f'http://127.0.0.1:{srv.server_port}/{case}?m12relief=1')
                if case in ('real-resize','late-real-resize'):
                    if case=='late-real-resize':
                        await pg.wait_for_function("!document.body.classList.contains('intro') && !!document.querySelector('#splash')")
                    else:await pg.wait_for_timeout(650)
                    await pg.set_viewport_size({'width':394,'height':852})
                    if case=='late-real-resize':
                        await pg.wait_for_function("document.body.classList.contains('intro')",timeout=500)
                try:await pg.wait_for_function('window.finished===true',timeout=12000)
                except Exception:
                    print('timeout',case,errors,await pg.evaluate("performance.getEntriesByType('mark').map(x=>[x.name,x.startTime,x.detail])"),flush=True);raise
                d=await pg.evaluate("""()=>({marks:performance.getEntriesByType('mark').map(x=>({n:x.name,t:x.startTime,d:x.detail})),samples:window.samples,cleared:!document.querySelector('#splash')&&!document.documentElement.classList.contains('m13f-wait')&&!document.body.classList.contains('intro')})""")
                marks={m['n']:m for m in d['marks']};start=marks.get('w-m13f-reveal-start');end=marks['w-end']['t']
                assert not errors and d['cleared'],(case,errors,d['cleared'])
                if case in ('early','noop-before','noop-reveal','noop-visual','initial-buffer'):
                    assert start and 'w-m13f-handoff' in marks and end<=2000, (case,marks)
                    assert all(v>=.999 for t,v in d['samples'] if t<start['t']), (case,'scrim revealed before receipt')
                    if case!='early':
                        checks=[x['d'] for x in d['marks'] if x['n']=='w-m13f-viewport-check']
                        assert checks and all(x['sameGeometry'] and x['decision'] in ('unchanged','expected-initialization') for x in checks),(case,checks)
                        if case=='initial-buffer':assert any(x['decision']=='expected-initialization' for x in checks),(case,checks)
                    assert any(v<.1 for t,v in d['samples'] if t>start['t']+800), (case,'never faded')
                elif case=='skip':assert end<800 and 'w-m13f-handoff' not in marks, (case,marks)
                else:assert 'w-m13f-fallback' in marks and 'w-m13f-handoff' not in marks and end>=3300, (case,marks)
                if case in ('real-resize','late-real-resize','wrong-resize'):
                    assert marks['w-m13f-fallback']['d']['reason']=='viewport-changed',(case,marks)
                if case=='wrong-generation':
                    assert marks['w-m13f-fallback']['d']['reason']=='receipt-invalid-at-end',(case,marks)
                print(case,round(end),marks.get('w-m13f-fallback',{}).get('d'),flush=True)
                await pg.close()
            await browser.close()
    finally:srv.shutdown();srv.server_close()
if __name__=='__main__':asyncio.run(main())
