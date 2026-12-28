import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
const [base,candidate]=process.argv.slice(2).map(p=>path.resolve(p));
const outcomes=[];
const pass=(name,detail={})=>{outcomes.push({name,...detail});console.log('PASS',name)};
const source=(p,f)=>fs.readFileSync(path.join(p,f),'utf8');
// Execute actual selection and close handlers, not rewritten logic.
for(const [name,selected,tab,pathBack,invoke,expected] of [
 ['internal deselection','858','countries',null,'select(null)',1],
 ['already overview',null,'countries',null,'select(null)',0],
 ['caller owns camera','858','countries',null,'select(null,null,{keepCamera:true})',0],
 ['explicit overview','858','countries',null,'toBall()',1],
 ['close country','858','countries',null,'closeCountry()',1],
 ['path return','858','years','124','closeCountry()',0],
 ['open country',null,'countries',null,"select('858')",0]
]){
 const code=source(candidate,'js/app.js');
 const select=code.slice(code.indexOf('function closeCountry()'),code.indexOf('// v262: шторка со страной — до середины экрана; шар едет в просвет над ней (globeLayout',code.indexOf('function select(id')));
 const ball=code.match(/^function toBall\(\).*$/m)[0];let flights=0,countryFlights=[],curv=0;
 const ctx={PC:{open:false},ui:{selected,tab,pathBack},store:{countries:[],country:()=>true,ghost:null},pathState:pathBack?{sel:pathBack}:null,PG:{},sheet:{snap:'mid'},curvBack:()=>curv++,haptic(){},syncGlobe(){},renderSheet(){},flyOverview:()=>flights++,snapTo(){},tweenLayout(){},flyToCountry:id=>countryFlights.push(id),PRE_SPIN:520,eFly:()=>{},setTimeout(){},nowYear:()=>2026,openCountrySheet(){},stopPath(){}};
 vm.createContext(ctx);vm.runInContext(select+'\n'+ball+'\n'+invoke,ctx);
 assert.equal(flights,expected,name);
 assert.equal(curv,selected&&invoke.includes('select(null')?1:invoke==='closeCountry()'||invoke==='toBall()'?1:0,name+' curvature');
 if(name==='path return')assert.deepEqual(countryFlights,['124']);
 if(name==='open country')assert.deepEqual(countryFlights,['858']);
 pass(name);
}
// Compare actual rendering-command geometry of 4 sky variants through zoom, spin and 3 comets.
// Mock Canvas records commands (no real GPU). Colours are intended differences only.
const mk=()=>{let trace=[],lights=Array.from({length:8},()=>({style:{},hidden:false})),canvases=[],reduced={matches:false,addEventListener(){}};
 const gradient=()=>({addColorStop(t,c){trace.push(['stop',t,c])}});
 class Canvas {constructor(){this.style={};this.hidden=false;this.classList={add(){}};this.ctx={setTransform(...a){trace.push(['transform',...a])},clearRect(...a){trace.push(['clear',...a])},beginPath(){trace.push(['begin'])},rect(...a){trace.push(['rect',...a])},arc(...a){trace.push(['arc',...a])},fill(){trace.push(['fill',this.globalAlpha])},fillRect(...a){trace.push(['fillRect',...a])},moveTo(...a){trace.push(['move',...a])},lineTo(...a){trace.push(['line',...a])},closePath(){trace.push(['close'])},stroke(){trace.push(['stroke',this.globalAlpha,this.lineWidth])},clip(){trace.push(['clip'])},createRadialGradient(...a){trace.push(['radial',...a]);return gradient()},createLinearGradient(...a){trace.push(['linear',...a]);return gradient()}};}setAttribute(){}getContext(){return this.ctx}}
 const g={lon0:-75.7,lat0:33,cx:196.5,cy:426,R:172.92,k:1,mapMode:false,textured:true,interacting:false,stars:[[.1,.1,.5,.7],[.91,.34,.9,.28],[.4,.2,1,.5],[.75,.8,.3,.1]]};
 Object.assign(globalThis,{innerWidth:393,innerHeight:852,devicePixelRatio:3,location:{search:'?m4visual=1&m10visual=1&m11sky=1&m12fsky=1&m12gsky=1&m12jcomet=1&m8perf=1'},matchMedia:()=>reduced,cancelAnimationFrame(){},requestAnimationFrame:()=>1,document:{hidden:true,createElement:()=>new Canvas(),querySelector:()=>({after(...els){canvases.push(...els)}}),querySelectorAll:()=>lights,addEventListener(){},documentElement:{dataset:{theme:'dark'}},body:{classList:{contains:()=>false}}},window:{addEventListener(){}}});
 return {g,lights,canvases,reduced,clear:()=>{trace=[]},record:()=>trace.slice()}
}
async function inspect(dir){
 const f=mk();const {attachSky}=await import(pathToFileURL(path.join(dir,'js/sky401.js')).href+'?'+Math.random());attachSky(f.g);const p=window.__m4SkyProbe;const records=[];
 for(const variant of ['A','B','C','D']){
  const g=f.g;g.k=1;g.R=172.92;g.lon0=-75.7;g.lat0=33;g.mapMode=false;g.checkSky(g.cx,g.cy,g.R,false);p.reset(variant,true);
  let t=p.state().guide;g.lon0+=20;g.checkSky(g.cx,g.cy,g.R,false);let rot=p.state().guide;assert.notEqual(rot,t);
  g.k=1.2;g.R*=1.2;g.checkSky(g.cx,g.cy,g.R,false);assert.equal(p.state().guide,rot,'guide anchor stable');
  g.k=1;g.R=172.92;g.checkSky(g.cx,g.cy,g.R,false);
  for(let n=0;n<3;n++)for(const u of [.15,.3,.5,.75,.9]){
   f.clear();p.sample(n,u);
   const commands=f.record();records.push({variant,n,u,ops:commands.map(x=>x[0]),arcs:commands.filter(x=>x[0]==='arc'),clears:commands.filter(x=>x[0]==='clear')});
  }
  g.mapMode=true;g.checkSky(g.cx,g.cy,g.R,true);
  assert(f.canvases[0].hidden);
  if(dir===candidate)assert(f.lights.every(x=>x.hidden),'no glint persists on map');
 }
 p.stop();return records;
}
const a=await inspect(base), b=await inspect(candidate);
assert.equal(a.length,60);assert.equal(b.length,a.length);
for(let i=0;i<a.length;i++){assert.deepEqual(b[i].ops,a[i].ops,'draw commands '+i);assert.deepEqual(b[i].arcs,a[i].arcs,'head/clipping geometry '+i);assert.deepEqual(b[i].clears,a[i].clears,'clear region '+i);}
pass('60 comet samples: same command sequence, clipping geometry, clear regions; all 4 guide anchors stable',{samples:a.length});
// actual shader and processing invariants: compare code, not just texture names.
const orig=source(base,'js/fields.js'),mod=source(candidate,'js/fields.js');
for(const [a,b] of [['const fsSrc','const BASE'],['  m12hSource(','  mk(unit, filt)'],['  pump(g,','  // v238: rb, gi']]){
 const i=orig.indexOf(a),j=orig.indexOf(b,i);assert(i>=0&&j>i,a);
 assert.equal(orig.slice(i,j),mod.slice(mod.indexOf(a),mod.indexOf(b,mod.indexOf(a))),a);
}
pass('shader, GPU upload pump and context restore unchanged');
// Test the actual halo function: same ring/gradient geometry; exact cached colours
// before and after skin switches. No Canvas allocations added.
const haloTest=dir=>{
 const code=source(dir,'js/globe.js'), start=code.indexOf('  litHalo(ctx, R, cx, cy, A) {'),end=code.indexOf('  // океан:',start);
 assert(start>=0&&end>start);
 let mixes=0,commands=[];
 const ctx={createRadialGradient(...a){commands.push(['gradient',...a]);return {addColorStop(t,c){commands.push(['stop',t,c])}}},save(){},restore(){},beginPath(){},arc(...a){commands.push(['arc',...a])},fill(...a){commands.push(['fill',...a])}};
 const scope={HALO:{b:'#308EDF',g:'#8C93A2'},PASS:{skin:'g'},m6Visual:()=> 'D',mix:(a,b,t)=>{mixes++;const A=[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)),B=[1,3,5].map(i=>parseInt(b.slice(i,i+2),16));return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')},rgba:(c,a)=>c+':'+a,m10HaloStops:null,m10HaloColor:null,m10HaloCSS:null,ctx};
 vm.createContext(scope);vm.runInContext('const obj={'+code.slice(start,end)+'};',scope);
 const take=skin=>{scope.PASS.skin=skin;mixes=0;commands=[];vm.runInContext('obj.litHalo(ctx,172.92,196.5,426,null)',scope);return {mixes,commands:commands.slice()}};
 const gray=take('g'),same=take('g'),blue=take('b'),again=take('g');
 assert.deepEqual(gray.commands,same.commands);assert.deepEqual(gray.commands,again.commands);assert.notDeepEqual(gray.commands,blue.commands);
 return {gray,same,blue,again};
};
const h0=haloTest(base),h1=haloTest(candidate);
assert.equal(h0.same.mixes,7);assert.equal(h1.same.mixes,0);
for(const k of ['gray','blue','again'])assert.deepEqual(h0[k].commands.filter(x=>x[0]!=='stop'),h1[k].commands.filter(x=>x[0]!=='stop'));
pass('halo: identical ring geometry, 7 to 0 colour conversions on subsequent unchanged-skin draw');
const app0=source(base,'js/app.js'),app1=source(candidate,'js/app.js');
const intro=s=>s.slice(s.indexOf('async function stillIntro('),s.indexOf('\nasync function runIntro()'));
assert(intro(app0).length>1000);assert.equal(intro(app0),intro(app1));
const css0=source(base,'css/rim395.css'),css1=source(candidate,'css/rim395.css');
assert.deepEqual(css0.match(/\d+ms/g),css1.match(/\d+ms/g));
pass('B Final: original handoff function and all animation delay/duration values unchanged');
fs.writeFileSync(path.resolve('optical-results.json'),JSON.stringify({result:'pass',tests:outcomes,evidence:'actual JS in VM / mocked canvas; no GPU or hardware benchmark'},null,2));
