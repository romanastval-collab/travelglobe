/* Native CPU Canvas exercises exact functions; not browser, GPU or FPS. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
fs.mkdirSync(out,{recursive:true});
const old=fs.readFileSync(path.join(__dirname,'../m14-visual/raster_checks.cjs'),'utf8');
let harness=old.slice(0,old.indexOf('async function main(){'));
assert(harness.includes('async function sky('));
// Same RNG used by the original Globe constructor, with both detailed modes.
harness=harness.replace('stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]','stars:(()=>{let s=7;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);return Array.from({length:70},()=>[rnd(),rnd(),rnd()*1.2+.4,.25+rnd()*.5]);})()');
harness=harness.replace('return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};','return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch,lights};');
if(process.argv[5]?.endsWith('-native'))harness=harness.replace('&m12jcomet=1','');
const h=new Function('require','process',harness+'\nreturn {sky,pixels,selCounts,surface,sha}')(require,process);
const {sky,pixels,selCounts,surface}=h;
const dispose=f=>{f.probe.stop();f.field.width=f.field.height=f.trail.width=f.trail.height=1;};
const collect=()=>{if(global.gc)global.gc();};
function alpha(el){return pixels(el)}
function read(v,f){return fs.readFileSync(path.join(dir,v,'js',f),'utf8')}
function save(el,name){fs.writeFileSync(path.join(out,name+'.png'),el.native.toBuffer('image/png'))}
const configs=[[393,852,3],[852,393,3],[375,667,1],[430,932,2]];
const idx=Number(process.argv[4]),job=process.argv[5];assert(Number.isInteger(idx)&&configs[idx]&&['comet','sequence','sky','occlusion','halo','halo-shell','comet-native','sequence-native'].includes(job));
const configurations=[configs[idx]];
const baseMode=['A','B','C','D'];
async function main(){
 const comet=[],skyRows=[],occlusion=[],halo=[];
 if(job==='comet'||job==='comet-native')for(const cfg of configurations)for(const mode of baseMode)for(let n=0;n<3;n++)for(const u of [.05,.25,.45,.65,.85,.98]){
  const rr=[];
  // D optical variant is deliberately unchanged outside D.
  for(const v of ['control','comet-cache','comet-tail']){
   const f=await sky(v,...cfg);f.probe.reset(mode);f.probe.sample(n,u);
   rr.push({...pixels(f.trail),calls:selCounts(f.trail.counts)});
   if(cfg[0]===393&&mode==='D'&&u===.45&&v!=='comet-cache')save(f.trail,`comet-${v}-${n}`);
   dispose(f);
  }
  if(comet.length%24===0)collect();
  const [a,b,c]=rr;assert.equal(a.hash,b.hash);assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.calls,c.calls);assert.deepEqual(a.dims,c.dims);
  if(mode!=='D')assert.equal(a.hash,c.hash);else assert(c.energy>=a.energy-2,[cfg,mode,n,u,a,c]);
  comet.push({cfg,mode,n,u,dirtyOptIn:job!=='comet-native',exactCache:a.hash===b.hash,tailChanged:a.hash!==c.hash,baseEnergy:a.energy,tailEnergy:c.energy,calls:a.calls,dimensions:a.dims});
 }
 // Check multi-frame dirty clearing and gradient cache in its intended continuous context.
 const sequences=[];const phases=Array.from({length:61},(_,i)=>i/60);
 if(job==='sequence'||job==='sequence-native')for(const cfg of configurations)for(const mode of baseMode)for(let n=0;n<3;n++){
   const rr=[];
   for(const v of ['control','comet-cache']){const f=await sky(v,...cfg);f.probe.reset(mode);rr.push(await f.probe.sequence(n,phases));dispose(f);}
   if(sequences.length%8===0)collect();assert.deepEqual(rr[0],rr[1]);sequences.push({cfg,mode,n,dirtyOptIn:job!=='sequence-native',frames:phases.length,exact:true,clear:rr[0].clear,full:rr[0].full});
 }
 if(job==='sky')for(const cfg of configurations)for(const mode of baseMode)for(const textured of [false,true]){
   const poses=[[0,0,1],[35,-8,1],[-28,6,1.3],[178,14,1.5],[-179,14,1.5],[0,0,1]];
   const all=[];
   for(const v of ['control','sky-depth','sky-occlusion']){
     const f=await sky(v,...cfg);f.g.textured=textured;f.probe.reset(mode);
     const r=f.g.R,result=[];
     for(let i=0;i<poses.length;i++){
       const [lon,lat,k]=poses[i];Object.assign(f.g,{lon0:lon,lat0:lat,k,R:r*k});
       const before=selCounts(f.field.counts);f.g.checkSky(f.g.cx,f.g.cy,f.g.R,false);
       const after=selCounts(f.field.counts),calls=Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]]));
       result.push({...pixels(f.field),calls,guide:f.probe.state().guide,sx:f.probe.state().sx,sy:f.probe.state().sy});
     }
     if(cfg[0]===393&&mode==='D'&&!textured&&v!=='sky-occlusion'){f.probe.reset(mode);save(f.field,`stars-${v}`);}
     all.push(result);dispose(f);
   }
   collect();
   for(let i=0;i<poses.length;i++){
     const [a,b,c]=all.map(x=>x[i]);assert.deepEqual(a.calls,b.calls);assert.deepEqual(a,c);
     for(const k of ['dims','guide','sx','sy'])assert.deepEqual(a[k],b[k]);
     if(mode!=='D')assert.equal(a.hash,b.hash);
     skyRows.push({cfg,mode,textured,pose:poses[i],changed:a.hash!==b.hash,baseEnergy:a.energy,depthEnergy:b.energy,calls:a.calls,dimensions:a.dims});
   }
 }
 if(job==='occlusion')for(const cfg of configurations)for(const reason of ['map','curvature','small-radius','deep-zoom']){
   const rr=[];
   for(const v of ['control','sky-occlusion']){
     const f=await sky(v,...cfg);f.probe.reset('D');const r=f.g.R;
     const normal=f.lights.map(x=>x.hidden);
     const off=reason==='map'||reason==='curvature';f.g.checkSky(f.g.cx,f.g.cy,reason==='small-radius'?10:reason==='deep-zoom'?Math.max(...cfg)*3:r,off);
     const hidden=f.lights.map(x=>x.hidden);const state=f.probe.state();
     f.g.checkSky(f.g.cx,f.g.cy,r,false);
     assert.deepEqual(f.lights.map(x=>x.hidden),normal);
     rr.push({normal,hidden,fieldHidden:state.fieldHidden,returned:true});dispose(f);
   }
   collect();assert(rr.every(a=>a.fieldHidden));assert(rr[1].hidden.every(Boolean));
   if(reason!=='deep-zoom')assert(rr[0].hidden.some(x=>!x));
   occlusion.push({cfg,reason,base:rr[0],candidate:rr[1]});
 }
 // Exact method and its source helpers. Real native Canvas gradients and
 // path operations at each DPR, destination not a synthetic implementation.
 const src=read('control','theme.js'),pass=read('control','pass.js');
 const section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
 const rgba=section(src,'const hx =','const mix =').replace('export ','');
 const mix=section(pass,'const hx =','const FROST =').replace('export ','');
 const mk=(v,skin,mode)=>{
   const s=read(v,'globe.js');
   const init=section(s,'let m10HaloStops=null;','const M8_PERF_DEFAULT=');
   const consts=section(s,'const HALO =','// v28x');
   const mask=section(s,'const HALO_HI =','// пин места');
   const method=section(s,'  litHalo(ctx, R, cx, cy, A) {','  // океан:');
   return new Function(`const PASS={skin:${JSON.stringify(skin)}};let colorMixes=0;const m6Visual=()=>${JSON.stringify(mode)};${rgba};const mix=(()=>{${mix};return (...args)=>{colorMixes++;return mix(...args)}})();${init}${consts}${mask};return {render:(${method.replace(/^  litHalo\(/,'function litHalo(')}),count:()=>colorMixes}`)();
 };
 if(job==='halo'||job==='halo-shell')for(const cfg of configurations)for(const skin of ['b','g','w'])for(const mode of ['C','D']){
   const rr=[];
   for(const v of ['control','halo-cache',job==='halo-shell'?'halo-shell':'halo-density']){
     const fn=mk(v,skin,mode),res=[],[w,h,dpr]=cfg;
     for(const [x,y,r] of [[w/2,h*.46,Math.min(w,h)*.42],[w*.48,h*.42,Math.min(w,h)*.54],[w*.55,h*.53,Math.min(w,h)*.7]]){
       const el=surface();el.width=w*dpr;el.height=h*dpr;const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
       fn.render(ctx,r,x,y,'#6F8DFF');
       const data=el.native.getContext('2d').getImageData(0,0,el.width,el.height).data;
       const light=[],dark=[];for(const offset of [2,5,10,15])for(const [target,sign] of [[light,-1],[dark,1]]){
          const xx=Math.round((x+sign*.69/.9967*(r+offset))*dpr),yy=Math.round((y+sign*.72/.9967*(r+offset))*dpr);
          target.push(xx>=0&&yy>=0&&xx<el.width&&yy<el.height?data[(yy*el.width+xx)*4+3]:null);
       }
       res.push({...pixels(el),calls:selCounts(el.counts),light,dark,mixes:fn.count()});
       if(cfg[0]===393&&skin!=='w'&&mode==='D'&&r===Math.min(w,h)*.42&&v!=='halo-cache')save(el,`halo-${v}-${skin}`);
       el.width=el.height=1;
     }
     rr.push(res);collect();
   }
   for(let i=0;i<3;i++){const [a,b,c]=rr.map(x=>x[i]);assert.equal(a.hash,b.hash);assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.calls,c.calls);assert.deepEqual(a.dims,c.dims);
    if(mode!=='D')assert.equal(a.hash,c.hash);
    halo.push({cfg,skin,mode,pose:i,variant:job==='halo-shell'?'halo-shell':'halo-density',exactCache:a.hash===b.hash,densityChanged:a.hash!==c.hash,base:a,cache:b,density:c});
   }
 }
 const result={status:'native-CPU-Canvas-not-browser-not-acceptance',comet,summary:{cometFrames:comet.length,cacheExact:comet.filter(x=>x.exactCache).length,tailChanged:comet.filter(x=>x.tailChanged).length,sequencePairs:sequences.length,sequenceExactFrames:sequences.reduce((a,x)=>a+x.frames,0),skyFrames:skyRows.length,skyDepthChanged:skyRows.filter(x=>x.changed).length,invalidSkyTransitions:occlusion.length,haloPairs:halo.length,haloExact:halo.filter(x=>x.exactCache).length,haloDensityChanged:halo.filter(x=>x.densityChanged).length},sequences,skyRows,occlusion,halo};
 fs.writeFileSync(path.join(out,`raster-${idx}-${job}.json`),JSON.stringify(result,null,2));console.log(JSON.stringify(result.summary,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
