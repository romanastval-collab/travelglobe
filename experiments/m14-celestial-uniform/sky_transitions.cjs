/* Exact app JS native Canvas; deterministic mocked callbacks. Not a browser. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync(path.join(__dirname,'../m14-visual/raster_checks.cjs'),'utf8');
let s=original.slice(0,original.indexOf('async function main(){')).replace('&m12jcomet=1','');
s=s.replace('return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};','return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch,lights};');
const {sky,pixels,selCounts}=new Function('require','process',s+'\nreturn {sky,pixels,selCounts}')(require,process);
const configs=[[393,852,3],[852,393,3],[375,667,1],[430,932,2]];
const invalid=[['profile',f=>f.classes.add('on-profile')],['intro',f=>f.classes.add('intro')],['plans-overlay',f=>f.classes.add('pg-on')],['zoom',f=>f.g.k=1.2],['interaction',f=>f.g.interacting=true],['map',f=>f.g.mapMode=true],['hidden',f=>f.document.hidden=true],['reduced',f=>f.reduced.matches=true],['light',f=>f.document.documentElement.dataset.theme='light']];
const dispose=f=>{f.probe.stop();f.field.width=f.field.height=f.trail.width=f.trail.height=1;};
const glints=f=>f.lights.map(x=>({hidden:x.hidden,opacity:x.style.opacity,transform:x.style.transform}));
const rows=[],occlusion=[];
(async()=>{
 for(const cfg of configs){
   for(let n=0;n<3;n++)for(const [reason,mutate] of invalid){
     const result=[];
     for(const variant of ['sky-optical','sky-safe']){
       const f=await sky(variant,...cfg),oldRandom=Math.random;
       Math.random=()=>[.1,.5,.9][n];try{f.launch()}finally{Math.random=oldRandom;}
       f.tick(7000);assert(f.probe.state().active);const before={...pixels(f.trail),calls:selCounts(f.trail.counts)};
       mutate(f);f.tick(7050);
       const after={active:f.probe.state().active,hidden:f.trail.hidden,pending:f.rafs.size,extraClears:(f.trail.counts.clearRect||0)-before.calls.clearRect};
       result.push({before,after});dispose(f);
     }
     assert.deepEqual(result[0].before,result[1].before);
     assert.deepEqual(result[0].after,{active:true,hidden:false,pending:1,extraClears:1});
     assert.deepEqual(result[1].after,{active:false,hidden:true,pending:0,extraClears:0});
     rows.push({cfg,path:n,reason,beforeHash:result[0].before.hash,baseline:result[0].after,safe:result[1].after});
   }
   for(const mode of ['A','D'])for(const why of ['map','curvature','small-radius','deep-zoom']){
     const f=await sky('sky-safe',...cfg);f.probe.reset(mode);
     const r=f.g.R,normal=glints(f),hash=pixels(f.field).hash;
     f.g.checkSky(f.g.cx,f.g.cy,why==='small-radius'?10:why==='deep-zoom'?Math.max(...cfg)*3:r,why==='map'||why==='curvature');
     assert(f.field.hidden&&f.lights.every(x=>x.hidden));
     f.g.checkSky(f.g.cx,f.g.cy,r,false);
     assert.deepEqual(normal,glints(f));assert.equal(hash,pixels(f.field).hash);
     occlusion.push({cfg,mode,why,normalHash:hash,restoredExactly:true});dispose(f);
   }
   if(global.gc)global.gc();
 }
 fs.writeFileSync(process.argv[3],JSON.stringify({status:'native-canvas-mock-not-browser',rows,occlusion},null,2));
 console.log('comet invalidation pairs:',rows.length,'sky occlusion exact returns:',occlusion.length);
})().catch(e=>{console.error(e);process.exitCode=1});
