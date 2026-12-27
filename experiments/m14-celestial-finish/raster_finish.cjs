/* Native CPU Canvas, exact app code with synthetic DOM and deterministic
 * frame times. Not actual FPS, browser CSS or physical hardware. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]),idx=+process.argv[4],job=process.argv[5];
const configs=[[393,852,3],[852,393,3],[375,667,1],[430,932,2]],cfg=configs[idx];
assert(cfg&&['motion','fixed','sky','halo','occlusion','combined'].includes(job));fs.mkdirSync(out,{recursive:true});
const old=fs.readFileSync(path.join(__dirname,'../m14-visual/raster_checks.cjs'),'utf8');
let s=old.slice(0,old.indexOf('async function main(){'));
s=s.replace('&m12jcomet=1','');
s=s.replace('stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]','stars:(()=>{let s=7;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);return Array.from({length:70},()=>[rnd(),rnd(),rnd()*1.2+.4,.25+rnd()*.5]);})()');
s=s.replace('return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};','return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch,lights};');
s=s.replace('counts={},style={},cl=new Set()','counts={},style={},arcs=[],cl=new Set()');
s=s.replace('const el={style,hidden:false','const el={style,arcs,hidden:false');
s=s.replace('counts[k]=(counts[k]||0)+1;return v.apply(t,a)','counts[k]=(counts[k]||0)+1;if(k==="arc")arcs.push(a);return v.apply(t,a)');
const {sky,pixels,selCounts,surface,sha}=new Function('require','process',s+'\nreturn {sky,pixels,selCounts,surface,sha}')(require,process);
const dispose=f=>{f.probe.stop();f.field.width=f.field.height=f.trail.width=f.trail.height=1;};
const collect=()=>{if(global.gc)global.gc();},save=(f,name)=>fs.writeFileSync(path.join(out,name+'.png'),f.native.toBuffer('image/png'));
const getGlints=f=>f.lights.map(x=>({hidden:x.hidden,opacity:+x.style.opacity,transform:x.style.transform}));
const read=(v,f)=>fs.readFileSync(path.join(dir,v,'js',f),'utf8');
const result={status:'native-CPU-Canvas-deterministic-clock-not-FPS-not-acceptance',cfg,job,rows:[]};
async function run(){
 if(job==='motion'){
   for(let n=0;n<3;n++){
    const rr=[],duration=[6000,5600,5200][n],N=idx===0?duration*.06:120;
    for(const v of ['comet-premium','comet-silk','comet-silk-cache']){
      const f=await sky(v,...cfg);const random=Math.random;Math.random=()=>[.1,.5,.9][n];
      try{f.launch()}finally{Math.random=random}
      assert(f.probe.state().active);const frames=[],meta=f.trail.style;
      if(idx===0&&v!=='comet-silk')fs.writeFileSync(path.join(out,'motion-'+v+'-'+n+'.json'),JSON.stringify(meta));
      for(let i=0;i<=N;i++){
        f.tick(5000+duration*i/N);
        const p=pixels(f.trail),visible=!f.trail.hidden;
        frames.push({hash:p.hash,energy:visible?p.energy:0,max:visible?p.max:0,visible:p.visible,drawn:visible});
        if(idx===0&&v!=='comet-silk'&&i%5===0)save(f.trail,'motion-'+v+'-'+n+'-'+String(i/5).padStart(3,'0'));
      }
      assert.equal(frames[0].energy,0);assert.equal(frames.at(-1).energy,0);assert(!f.probe.state().active&&f.trail.hidden&&!f.rafs.size);
      const e=frames.map(x=>x.energy),peak=Math.max(...e),step=Math.max(...e.slice(1).map((x,i)=>Math.abs(x-e[i])))/peak;
      rr.push({variant:v,frames,peak,energy:e.reduce((a,b)=>a+b),normalizedMaxStep:step,dims:[f.trail.width,f.trail.height],calls:selCounts(f.trail.counts),geometry:meta});
      dispose(f);collect();
    }
    const [a,b,c]=rr;assert.deepEqual(b,c.variant===b.variant?c:{...c,variant:b.variant});
    assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.dims,b.dims);assert.deepEqual(a.geometry,b.geometry);
    // Compare relative peak normalized adjacent changes, not actual frame time.
    assert(b.normalizedMaxStep<=a.normalizedMaxStep+.025,[cfg,n,a.normalizedMaxStep,b.normalizedMaxStep]);
    result.rows.push({path:n,duration,intervals:N,old:a,new:b,cacheExact:true});
   }
 }
 if(job==='fixed')for(const mode of ['A','B','C','D'])for(let n=0;n<3;n++)for(const u of [.05,.25,.45,.65,.85,.98]){
   const rr=[];
   for(const v of ['control','comet-silk','comet-silk-cache']){
      const f=await sky(v,...cfg);f.probe.reset(mode);f.probe.sample(n,u);rr.push({...pixels(f.trail),calls:selCounts(f.trail.counts)});dispose(f);
   }
   const [a,b,c]=rr;assert.deepEqual(b,c);assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.dims,b.dims);
   if(mode!=='D')assert.deepEqual(a,b);else assert(b.energy>=a.energy-2);
   result.rows.push({mode,n,u,cacheExact:true,changed:a.hash!==b.hash,a,b});if(result.rows.length%24===0)collect();
 }
 if(job==='sky')for(const mode of ['A','B','C','D'])for(const textured of [false,true]){
   const poses=[[0,0,1],[35,-8,1],[-28,6,1.3],[178,14,1.5],[-179,14,1.5],[0,0,1]],rr=[];
   for(const v of ['control','sky-premium','sky-hierarchy']){
     const f=await sky(v,...cfg);f.g.textured=textured;f.probe.reset(mode);const r=f.g.R,res=[];
     if(idx===0&&mode==='D'&&!textured){
       save(f.field,'review-stars-'+v);
       fs.writeFileSync(path.join(out,'review-glints-'+v+'.json'),JSON.stringify(getGlints(f)));
     }
     for(const [lon,lat,k] of poses){
       Object.assign(f.g,{lon0:lon,lat0:lat,k,R:r*k});
       const first=f.field.arcs.length,before=selCounts(f.field.counts);
       f.g.checkSky(f.g.cx,f.g.cy,f.g.R,false);const after=selCounts(f.field.counts);
       const calls=Object.fromEntries(Object.keys(after).map(x=>[x,after[x]-before[x]]));
       res.push({...pixels(f.field),calls,arcHash:sha(JSON.stringify(f.field.arcs.slice(first))),glints:getGlints(f),state:f.probe.state()});
     }
     rr.push(res);dispose(f);collect();
   }
   for(let i=0;i<poses.length;i++){
     const [a,b,c]=rr.map(x=>x[i]);for(const k of ['dims','calls','arcHash','state'])assert.deepEqual(b[k],c[k]);
     for(let j=0;j<8;j++){assert.equal(b.glints[j].hidden,c.glints[j].hidden);assert.equal(b.glints[j].transform,c.glints[j].transform);assert(c.glints[j].opacity<=b.glints[j].opacity+1e-8);if(j===1)assert.deepEqual(b.glints[j],c.glints[j])}
     if(mode!=='D')assert.deepEqual(a,c);
     result.rows.push({mode,textured,pose:poses[i],base:a,prior:b,new:c});
   }
 }
 if(job==='occlusion'){
   for(const reason of ['map','curvature','small-radius','deep-zoom'])for(const mode of ['A','D']){
     const f=await sky('sky-hierarchy-occlusion',...cfg);f.probe.reset(mode);const r=f.g.R,normal=getGlints(f);
     f.g.checkSky(f.g.cx,f.g.cy,reason==='small-radius'?10:reason==='deep-zoom'?Math.max(...cfg)*3:r,reason==='map'||reason==='curvature');
     assert(f.field.hidden&&f.lights.every(x=>x.hidden));
     f.g.checkSky(f.g.cx,f.g.cy,r,false);
     assert.deepEqual(normal,getGlints(f));result.rows.push({reason,mode,hiddenAndRestored:true});dispose(f);
   }
 }
 if(job==='combined'){
   // The integrated review candidate must reproduce both independent
   // optical layers exactly; no cross-variant visual side effect.
   const rr=[];
   for(const v of ['sky-hierarchy','review-only']){
     const f=await sky(v,...cfg);f.g.textured=false;f.probe.reset('D');const r=f.g.R,res=[];
     for(const [lon,lat,k] of [[-75.7,33,1],[16,47,1],[178,14,1.3],[-179,14,1.3]]){Object.assign(f.g,{lon0:lon,lat0:lat,k,R:r*k});f.g.checkSky(f.g.cx,f.g.cy,f.g.R,false);res.push({field:pixels(f.field),glints:getGlints(f)})}
     rr.push(res);dispose(f);
   }
   assert.deepEqual(rr[0],rr[1]);result.rows.push({skyExactPoses:rr[0].length});
   for(let n=0;n<3;n++)for(const u of [.25,.45,.65,.85]){
      const res=[];for(const v of ['comet-silk-cache','review-only']){const f=await sky(v,...cfg);f.probe.reset('D');f.probe.sample(n,u);res.push({...pixels(f.trail),calls:selCounts(f.trail.counts)});dispose(f)}
      assert.deepEqual(res[0],res[1]);result.rows.push({path:n,u,exact:true});
   }
   collect();
 }
 if(job==='halo'){
   const src=read('control','theme.js'),pass=read('control','pass.js'),section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
   const rgba=section(src,'const hx =','const mix =').replace('export ','');
   const mix=section(pass,'const hx =','const FROST =').replace('export ','');
   const mk=(v,skin,mode)=>{
     const s=read(v,'globe.js'),init=section(s,'let m10HaloStops=null;','const M8_PERF_DEFAULT='),consts=section(s,'const HALO =','// v28x'),mask=section(s,'const HALO_HI =','// пин места'),method=section(s,'  litHalo(ctx, R, cx, cy, A) {','  // океан:');
     return new Function(`const PASS={skin:${JSON.stringify(skin)}};const m6Visual=()=>${JSON.stringify(mode)};${rgba};const mix=(()=>{${mix};return mix})();${init}${consts}${mask};return (${method.replace(/^  litHalo\(/,'function litHalo(')})`)();
   };
   const [w,h,dpr]=cfg;
   for(const skin of ['b','g','w'])for(const mode of ['C','D'])for(const [x,y,r] of [[w/2,h/2,Math.min(w,h)*.44],[w*.48,h*.42,Math.min(w,h)*.54],[w*.55,h*.53,Math.min(w,h)*.7]]){
     const rr=[];for(const v of ['halo-premium','halo-pearl']){
       const el=surface();el.width=w*dpr;el.height=h*dpr;const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
       mk(v,skin,mode)(ctx,r,x,y,'#6F8DFF');
       const data=el.native.getContext('2d').getImageData(0,0,el.width,el.height).data,alpha=new Uint8Array(data.length/4);for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
       rr.push({...pixels(el),alphaHash:sha(alpha),calls:selCounts(el.counts)});
       if(idx===0&&mode==='D'&&skin!=='w'&&x===w/2&&y===h/2)save(el,'review-halo-'+skin+'-'+v);
       el.width=el.height=1;
     }
     const [a,b]=rr;assert.deepEqual(a.calls,b.calls);assert.equal(a.alphaHash,b.alphaHash);assert.equal(a.energy,b.energy);
     if(mode!=='D')assert.deepEqual(a,b);
     result.rows.push({skin,mode,pose:[x,y,r],prior:a,new:b});collect();
   }
 }
 fs.writeFileSync(path.join(out,job+'-'+idx+'.json'),JSON.stringify(result));console.log(JSON.stringify({job,idx,rows:result.rows.length}));
}
run().catch(e=>{console.error(e);process.exitCode=1});
