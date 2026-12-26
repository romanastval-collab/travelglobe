// Deterministic rendering-command regression for the 401d star layer.
// A mocked Canvas records the draw calls, including position, color and opacity.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const moduleUrl=process.argv[2] ? new URL(process.argv[2],import.meta.url) : new URL('../js/sky401.js',import.meta.url);
const {attachSky}=await import(moduleUrl.href);
const canvases=[],lights=Array.from({length:8},()=>({style:{},hidden:false}));
const reduced={matches:false,addEventListener(){}};
let trace=[];
class Canvas {
  constructor(){this.style={};this.classList={add(){}};this.hidden=false;this.ctx={setTransform(...a){trace.push(['transform',...a])},clearRect(...a){trace.push(['clear',...a])},beginPath(){},arc(...a){this.a=a},fill(){trace.push(['dot',...this.a,this.fillStyle,this.globalAlpha])}}}
  setAttribute(){} getContext(){return this.ctx}
}
Object.assign(globalThis,{innerWidth:393,innerHeight:852,devicePixelRatio:2,
  matchMedia:()=>reduced,cancelAnimationFrame(){},
  document:{hidden:true,createElement:()=>new Canvas(),querySelector:()=>({after(...els){canvases.push(...els)}}),querySelectorAll:()=>lights,addEventListener(){}},
  window:{addEventListener(){}}});
const g={lon0:-75.7,lat0:33,cx:196.5,cy:426,R:172.92,k:1,mapMode:false,textured:true,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
const results=[];
const record=(name)=>{let s=JSON.stringify({trace,lights,hidden:canvases[0].hidden,style:canvases[0].style});results.push({name,sha:createHash('sha256').update(s).digest('hex'),dots:trace.filter(x=>x[0]==='dot').length});trace=[]};
const frame=(name)=>{g.checkSky(g.cx,g.cy,g.R,g.mapMode);record(name)};
attachSky(g);record('initial');const start=lights[1].style.transform;
g.lon0+=28;g.lat0+=3;frame('rotate');assert.notEqual(lights[1].style.transform,start);const rotation=lights[1].style.transform;
g.k=1.1;g.R*=1.1;frame('zoom');assert.equal(lights[1].style.transform,rotation,'bright star must not move on zoom alone');
g.lon0-=60;g.lat0-=16;frame('rotate-again');
g.textured=false;frame('simplified-stars');
g.k=10;g.R=1730;frame('full-globe');assert.equal(canvases[0].hidden,true);
g.k=1;g.R=173;frame('zoom-out');assert.equal(canvases[0].hidden,false);
innerWidth=430;innerHeight=932;devicePixelRatio=3;g.cx=215;g.cy=466;g.R=189;frame('resize');
reduced.matches=true;g.lon0+=20;frame('reduced-motion');
g.mapMode=true;frame('map');assert.equal(canvases[0].hidden,true);
// Exact drawing-command hashes captured from 401d revision 91b0c72.
const baseline=[
  "fd98d14467071bb69e0fc76104098f0e9c218ba02c2fe59948d6715ae1027a7a",
  "0acf121d73dbade165541eabee7fe9e04e70af72db8609f379c47cd3d954ea4f",
  "880775cbce0feab0a2f760797149d66b451963244d3b1832ecbf5c17e8175666",
  "9d04dee60ec1acfd17b187d5b7ee3d0760a935a9029f02216214a76bbe9e2aad",
  "bac1fec8749fa5bb3c914ac1cfb36ccbfbdf8d9c009063cf5d8bfa3ff4c4aeea",
  "ba6b960bcd41a7e1074fc84f5e5d94cc6691a57c8625c883a7cff5420eb3113e",
  "12e790e1e95abc96a6ba0ad3780e51fc9f46c91a461059944e29abbf319b5460",
  "d48473685e8a08e7ccd34776cb79580925892bad9517b94d7d00ffcf866af3c4",
  "05585faa9210a62ef9e7a85631b340c3d25c436a448f84b84c4c96f3e1b863df",
  "72b991bd119b5ae57ab2fe17836d2487bb47e35b20943bc67c38f558b910893c"
];
assert.deepEqual(results.map(r=>r.sha),baseline,'401d star rendering commands must remain identical');
console.log('10/10 sky camera scenarios match 401d');
