/* Real CPU Canvas raster of exact source with mocked DOM; not browser, GPU,
 * screen, FPS, quality acceptance or elapsed-time evidence. No network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const {createCanvas}=require('@napi-rs/canvas');
const root=path.resolve(process.argv[2]||'');
let serial=0;
const sha=a=>createHash('sha256').update(a).digest('hex');
function surface(){
 const native=createCanvas(300,150),counts={},style={},cl=new Set();let context;
 const el={style,hidden:false,classList:{add(...xs){xs.forEach(x=>cl.add(x))}},setAttribute(){},get width(){return native.width},set width(x){native.width=x},get height(){return native.height},set height(x){native.height=x},getContext(){
   const ctx=native.getContext('2d');if(!context)context=new Proxy(ctx,{get(t,k){const v=t[k];if(typeof v!=='function')return v;return (...a)=>{counts[k]=(counts[k]||0)+1;return v.apply(t,a)}},set(t,k,v){t[k]=v;return true}});return context;},native,counts};return el;
}
function pixels(el){const data=el.native.getContext('2d').getImageData(0,0,el.width,el.height).data;let energy=0,visible=0,max=0;for(let i=3;i<data.length;i+=4){energy+=data[i];visible+=data[i]>0;max=Math.max(max,data[i])}return {hash:sha(data),energy,visible,max,dims:[el.width,el.height]};}
const selCounts=counts=>Object.fromEntries(['clearRect','beginPath','arc','fill','stroke','fillRect','clip','lineTo','moveTo','createLinearGradient','createRadialGradient'].map(k=>[k,counts[k]||0]));
async function sky(variant,w=393,h=852,dpr=3){
 const canvases=[],lights=Array.from({length:8},()=>({style:{},hidden:false})),classes=new Set(),timers=new Map(),rafs=new Map(),ev={};let id=0,now=0;
 const reduced={matches:false,addEventListener(){}};
 const document={hidden:false,body:{classList:{contains:x=>classes.has(x)}},documentElement:{dataset:{theme:'dark'}},createElement:()=>surface(),querySelector(sel){return sel==='#globe'?{after(...els){canvases.push(...els)}}:null},querySelectorAll:()=>lights,getElementById:()=>({}),addEventListener(k,f){ev[k]=f}};
 Object.assign(globalThis,{innerWidth:w,innerHeight:h,devicePixelRatio:dpr,location:{search:'?m4visual=1&m10visual=1&m8perf=1&m11sky=1&m12fsky=1&m12gsky=1&m12jcomet=1'},document,window:{__m6Visual:'D',addEventListener(){}},matchMedia:()=>reduced,getComputedStyle:()=>({visibility:'visible'}),performance:{now:()=>now},setTimeout:f=>{timers.set(++id,f);return id},clearTimeout:i=>timers.delete(i),requestAnimationFrame:f=>{rafs.set(++id,f);return id},cancelAnimationFrame:i=>rafs.delete(i)});
 const g={lon0:-75.7,lat0:33,cx:w/2,cy:h/2,R:Math.min(w,h)*.44,k:1,mapMode:false,interacting:false,textured:true,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
 const module=await import(pathToFileURL(path.join(root,variant,'js/sky401.js')).href+'?instance='+serial++);module.attachSky(g);
 const probe=window.__m4SkyProbe;assert(probe);const [field,trail]=canvases;
 const tick=t=>{now=t;const jobs=[...rafs];rafs.clear();jobs.forEach(([,f])=>f(now))};
 const launch=()=>{now=5000;const jobs=[...timers];timers.clear();jobs.forEach(([,f])=>f())};
 return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};
}
async function main(){
 const normal=[],transition=[];
 for(const [w,h,dpr] of [[393,852,3],[852,393,3],[375,667,1],[430,932,2]]){
   const a=await sky('control',w,h,dpr),b=await sky('motion-safe',w,h,dpr),c=await sky('comet-polish',w,h,dpr);
   // Each module's closures read globals. Reinitialize for each variant below;
   // the initial star draw already ran in its own exact environment.
   assert.equal(pixels(a.field).hash,pixels(b.field).hash);assert.equal(pixels(a.field).hash,pixels(c.field).hash);
   for(let n=0;n<3;n++)for(const u of [.05,.25,.45,.65,.85,.98]){
     const rr=[];
     for(const v of ['control','motion-safe','comet-polish']){const f=await sky(v,w,h,dpr);f.probe.sample(n,u);rr.push({...pixels(f.trail),calls:selCounts(f.trail.counts)})}
     const [base,safe,polish]=rr;assert.equal(base.hash,safe.hash);assert.deepEqual(base.calls,safe.calls);assert.deepEqual(base.calls,polish.calls);assert.deepEqual(base.dims,polish.dims);
     // Changes only in the existing head, so coverage cannot shrink and total
     // alpha cannot fall, modulo backend rounding (very low alpha).
     assert(polish.energy>=base.energy-2,[w,h,n,u,base,polish]);
     normal.push({viewport:[w,h,dpr],path:n,phase:u,sameSafe:true,drawCalls:base.calls,base,polish});
   }
 }
 const invalid=[['profile',f=>f.classes.add('on-profile')],['intro',f=>f.classes.add('intro')],['plans-overlay',f=>f.classes.add('pg-on')],['zoom',f=>f.g.k=1.2],['interaction',f=>f.g.interacting=true],['map',f=>f.g.mapMode=true],['hidden',f=>f.document.hidden=true],['reduced',f=>f.reduced.matches=true],['light',f=>f.document.documentElement.dataset.theme='light']];
 for(const [name,mutate] of invalid){const res=[];for(const v of ['control','motion-safe']){const f=await sky(v);f.launch();f.tick(7000);assert(f.probe.state().active);const before=f.trail.counts.clearRect||0;mutate(f);f.tick(7050);res.push({variant:v,extraClears:(f.trail.counts.clearRect||0)-before,active:f.probe.state().active,hidden:f.trail.hidden,pendingRAF:f.rafs.size});}assert(res[0].extraClears===1&&res[0].active&&res[1].extraClears===0&&!res[1].active&&res[1].hidden&&res[1].pendingRAF===0, res);transition.push({name,res});}
 // Route raster: extract the exact path stroke and style functions and tokens.
 // Synthetic path and flat test backgrounds, not a reconstruction of the app.
 const app=fs.readFileSync(path.join(root,'control/js/app.js'),'utf8');
 const extract=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert(i>=0&&j>i);return app.slice(i,j)};
 const strokes=extract('function strokePts(ctx, pts) {','// v298/v309:');
 const funcs=extract('function silkPts(ctx, fr, color, alpha, w) {','// v115: маршруты');
 const results=[];
 for(const st of ['silk','thread','glow','dash']) for(const bg of ['#080A12','#596575','#F0F2F4','#9B6BFF']) for(const dpr of [1,3]){
   const rr=[];for(const v of ['control','route-clarity']){
     const theme=fs.readFileSync(path.join(root,v,'js/theme.js'),'utf8');const tok=theme.match(/  silk: (\{[^\n]+\}),/)[1],r=theme.slice(theme.indexOf('  routeStyle: {'),theme.indexOf('  globe: {',theme.indexOf('  routeStyle: {'))).trim().replace(/,$/,'');
     const TH=vm.runInNewContext(`const ACCENT='#9B6BFF';({silk:${tok},${r}})`);TH.silk.style=st;
     const el=surface();el.width=260*dpr;el.height=90*dpr;const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=bg;ctx.fillRect(0,0,260,90);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineDashOffset=2;
     const fr=Array.from({length:51},(_,i)=>[12+i*4.6,20+32*Math.sin(i/50*Math.PI),i<23||i>26]);
     const grad=ctx.createLinearGradient(12,20,242,20);grad.addColorStop(0,TH.silk.from);grad.addColorStop(.54,TH.silk.route);grad.addColorStop(1,'#FFFFFF');
     vm.runInNewContext(strokes+funcs+'\nsilkPts(ctx,fr,color,1,TH.silk.w)',{ctx,TH,fr,color:grad,globe:null});
     const arr=el.native.getContext('2d').getImageData(0,0,el.width,el.height).data;rr.push({hash:sha(arr),calls:selCounts(el.counts),data:arr});
   }
   assert.deepEqual(rr[0].calls,rr[1].calls);const same=rr[0].hash===rr[1].hash;assert(same===(st==='silk'||st==='glow'),[st,bg,dpr,same]);
   let changed=0,brightened=0,darkened=0,maxBright=0,delta=0;for(let i=0;i<rr[0].data.length;i+=4){const a=rr[0].data,b=rr[1].data,dl=b[i]+b[i+1]+b[i+2]-a[i]-a[i+1]-a[i+2];if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++;if(dl>0){brightened++;maxBright=Math.max(maxBright,dl)}if(dl<0)darkened++;delta+=dl;}
   // On bright terrain the existing underlay must add net separation; allow
   // tiny channel rounding, and measure rather than assume behavior on ocean.
   if(bg==='#F0F2F4'&&(st==='thread'||st==='dash'))assert(delta<0&&maxBright<=3,[st,bg,dpr,delta,maxBright]);
   results.push({style:st,bg,dpr,baseHash:rr[0].hash,candidateHash:rr[1].hash,calls:rr[0].calls,changed,darkened,brightened,maxBright,netRGBDelta:delta});
 }
 const out={status:'CPU-raster-not-browser-or-hardware',skyFrames:normal.length,motionTransitions:transition.length,routeRasters:results.length,normal,transition,routes:results};
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2),{flag:'wx'});
 console.log(JSON.stringify({status:out.status,skyFrames:out.skyFrames,motionTransitions:out.motionTransitions,routeRasters:out.routeRasters,changedCometFrames:normal.filter(x=>x.base.hash!==x.polish.hash).length,activeSuppressed:transition.length,routeChanged:results.filter(x=>x.changed).length},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
