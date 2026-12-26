"""Actual sky401 module in isolated Chromium 2D fixture. Exact per-frame pixel checks.
No production data; not a native frame-rate benchmark."""
import asyncio,os,sys,json,threading,functools,http.server
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M11-PREVIEW.txt').is_file()
OUT=ROOT/'.baseline-out'/'m11';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
HTML='<html><style>body{margin:0}.sky397{position:absolute}</style><canvas id=globe></canvas><div class=lights>'+('<i></i>'*8)+'</div></html>'
JS="""async()=>{
 const {attachSky}=await import('/js/sky401.js');
 const g={R:172.92,cx:196.5,cy:426,lon0:15,lat0:45,k:1,mapMode:false,interacting:false,textured:false,stars:Array.from({length:80},(_,i)=>[(i*.618033)%1,(i*.381966)%1,.4+(i%6)*.1,.3+(i%7)*.04])};
 const hash=async(cv)=>{const a=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(x=>x.toString(16).padStart(2,'0')).join('')};
 attachSky(g);const [sky,trail]=document.querySelectorAll('canvas.sky397');
 const p=window.__m4SkyProbe;const results={star:[],comet:[],cache:[],ops:[]};
 p.reset('D',true);
 for(const [lon,lat] of [[15,45],[55,10],[-155,-10],[179,32]]){
   g.lon0=lon;g.lat0=lat;g.checkSky(g.cx,g.cy,g.R,false);results.star.push(await hash(sky));
 }
 p.reset('D',true);
 for(let n=0;n<3;n++)for(const u of [.18,.45,.82,.98]){
   let calls=0;const h=Math.hypot;Math.hypot=(...a)=>{calls++;return h(...a)};
   try{p.sample(n,u)}finally{Math.hypot=h}
   results.comet.push(await hash(trail));results.ops.push(calls);results.cache.push(p.state().m11Cache);
 }
 window.dispatchEvent(new Event('pointerdown'));results.stopped=p.state().trailHidden;
 g.mapMode=true;g.checkSky(g.cx,g.cy,g.R,true);results.mapHidden=p.state().fieldHidden;
 g.mapMode=false;g.checkSky(g.cx,g.cy,g.R,false);results.restored=!p.state().fieldHidden;
 g.k=4;g.R=900;g.checkSky(g.cx,g.cy,g.R,false);results.covered=sky.hidden;
 g.k=1;g.R=172.92;g.checkSky(g.cx,g.cy,g.R,false);results.uncovered=!sky.hidden;
 // Invalidate all old geometry when viewport/camera geometry changes.
 g.R=166;g.checkSky(g.cx,g.cy,g.R,false);p.sample(1,.45);results.cacheAfterGeometry=p.state().m11Cache;
 results.resizedHash=await hash(trail);p.stop();return results;
}"""
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox'])
  try:
   rows={}
   for tag,flag in [('D',''),('D-cached','&m11sky=1')]:
    c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',reduced_motion='reduce')
    pg=await c.new_page();await pg.route(BASE+'fixture*',lambda r:r.fulfill(body=HTML,content_type='text/html'))
    await pg.goto(BASE+'fixture?m4visual=1&m8perf=1&m10visual=1'+flag);rows[tag]=await pg.evaluate(JS);await c.close()
   a,d=rows.values()
   for k in ['star','comet','resizedHash','stopped','mapHidden','restored','covered','uncovered']:assert a[k]==d[k],k
   assert all(d[k] for k in ['stopped','mapHidden','restored','covered','uncovered']),d
   assert max(d['cache'])==3 and d['cacheAfterGeometry']==1 and max(a['cache'])==0
   assert all(d['ops'][n]<a['ops'][n] for n in range(12) if n%4),[a['ops'],d['ops']]
   rows['result']={'exactStarFrames':4,'exactCometFrames':12,'exactResize':True,'cacheLimit':3,'repeatedPathHypotSaved':[a['ops'][i]-d['ops'][i] for i in range(12) if i%4]}
   (OUT/'sky-results.json').write_text(json.dumps(rows,indent=2));print(rows['result'],flush=True)
  finally:await b.close()
if __name__=='__main__':
 try:asyncio.run(main())
 finally:srv.shutdown()
