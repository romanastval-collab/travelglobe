import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
const [A,B]=process.argv.slice(2).map(p=>path.resolve(p));
function setup(flag){
 let trace=[],canvases=[],lights=Array.from({length:8},()=>({style:{},hidden:false}));
 const reduced={matches:false,addEventListener(){}};
 class Canvas{
  constructor(){
   this.style={};this.classList={add(){}};this.hidden=false;
   this.ctx=new Proxy({},{
    get(o,k){
     if(k in o)return o[k];
     if(k==='createRadialGradient'||k==='createLinearGradient')return (...a)=>{
      trace.push([k,...a]);return {gradient:k,addColorStop(...args){trace.push(['colorStop',...args])}};
     };
     return (...a)=>trace.push([k,...a]);
    },set(o,k,v){trace.push(['set',k,typeof v==='object'?v.gradient:v]);o[k]=v;return true;}
   });
  }
  getContext(){return this.ctx;}setAttribute(){}
 }
 Object.assign(globalThis,{innerWidth:393,innerHeight:852,devicePixelRatio:2,
    performance:{now:()=>1000},location:{search:'?m4visual=1&m11sky=1&m8perf=1'+'&m12fsky=1'+(flag?'&m12gsky=1':'')},
    document:{hidden:true,createElement:()=>new Canvas(),querySelector:()=>({after(...a){canvases.push(...a)}}),querySelectorAll:()=>lights,addEventListener(){}},
    matchMedia:()=>reduced,cancelAnimationFrame(){},window:{addEventListener(){}}});
 const g={lon0:-75.7,lat0:33,cx:196.5,cy:426,R:172.92,k:1,mapMode:false,textured:true,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
 return {g,canvases,lights,reduced,take:(name)=>{const t=JSON.stringify({trace,starsHidden:canvases[0].hidden,trailHidden:canvases[1].hidden,lights,dim:canvases.map(c=>[c.width,c.height])});const r={name,hash:crypto.createHash('sha256').update(t).digest('hex'),commands:trace.length};trace=[];return r;}};
}
async function run(root,flag){
 const {g,canvases,lights,reduced,take}=setup(flag);const {attachSky,arc}=await import(pathToFileURL(path.join(root,'js/sky401.js')));
 attachSky(g);const p=window.__m4SkyProbe,rows=[];
 for(const v of ['A','B','C','D']){
  p.reset(v,true);take('reset');
  for(let n=0;n<3;n++)for(const u of [.03,.19,.38,.62,.91]){
    p.sample(n,u);rows.push(take(v+'-'+n+'-'+u));p.stop();take('stop');
  }
 }
 p.reset('D',true);take('reset');
 const frame=(name)=>{g.checkSky(g.cx,g.cy,g.R,g.mapMode);rows.push(take(name));};
 g.lon0+=28;g.lat0+=3;frame('rotate');
 g.R*=1.1;g.k=1.1;frame('zoom');
 g.lon0-=60;g.lat0-=16;frame('rotate-again');
 g.textured=false;frame('simplified-stars');
 g.k=10;g.R=1730;frame('full-globe');
 g.k=1;g.R=173;frame('zoom-out');
 innerWidth=430;innerHeight=932;devicePixelRatio=3;g.cx=215;g.cy=466;g.R=189;frame('resize');
 reduced.matches=true;g.lon0+=20;frame('reduced-motion');
 g.mapMode=true;frame('map');g.mapMode=false;frame('map-return');
 // Change DPR alone, no geometry/camera/style change. Existing cap of 2.5 retained.
 devicePixelRatio=1.75;const before=canvases[0].width;g.checkSky(g.cx,g.cy,g.R,g.mapMode);const after=canvases[0].width;
 if(flag){assert.equal(after,Math.ceil(430*1.75));assert.notEqual(before,after);}
 p.stop();return {rows,dpr:{before,after,expected:Math.ceil(430*1.75)}};
}
const baseline=await run(A,false),candidate=await run(B,true);
assert.deepEqual(candidate.rows,baseline.rows);
const report={status:'PASS',exactScenarios:baseline.rows.length,baseline,candidate};
fs.writeFileSync(new URL('./sky-results.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,exactScenarios:report.exactScenarios,baseline:baseline.dpr,candidate:candidate.dpr}));
