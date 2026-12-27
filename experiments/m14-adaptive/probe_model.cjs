/* Exact stepProbe function from verified baseline and isolated sample-clean.
 * Synthetic scheduling: no real FPS, GPU, memory or historical cause claim. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(process.argv[2]),candidate=path.resolve(process.argv[3]);
const results=[];
function make(root,initial=1,storage=new Map()){
 const s=fs.readFileSync(path.join(root,'js/app.js'),'utf8'),f=fs.readFileSync(path.join(root,'js/fields.js'),'utf8');
 const core=s.slice(s.indexOf('const GSTEPS = [1, 0.83, 0.67, 0.5];'),s.indexOf('window._stepProbe = stepProbe;')+'window._stepProbe = stepProbe;'.length);
 const setter=f.match(/  setStep\(v\) \{[^\n]+\}/)[0];
 const stored=f.match(/    try \{ const st = \+sessionStorage.getItem\('world-gstep'\);[^\n]+/)[0];
 const window={},sessionStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
 const context=vm.createContext({window,sessionStorage,initial});
 vm.runInContext(`class F {constructor(){this.step=initial;${stored};this.ready=true;this.pumped=0;this.jobs=[];this.lastG={dirty:false};this.changes=[];} ${setter}};window._fields=new F();${core}`,context);
 const p=window._stepProbe,F=window._fields,steps=[];let now=1000,lastLoop=0;
 function tick(ms,{render=true,moving=true,pumped=0,jobs=0,ready=true}={}){const prev=lastLoop;now+=ms;lastLoop=now;F.ready=ready;F.pumped=pumped;F.jobs=Array(jobs).fill(0);if(render){const prior=F.step;p(now,moving,prev);if(F.step!==prior)steps.push({at:now,from:prior,to:F.step,avg:p.avg});}}
 function snap(){return {step:F.step,stored:storage.get('world-gstep')??null,n:p.n||0,sum:p.sum||0,avg:p.avg??null,done:!!p.done,steps}}
 return {tick,snap,F,storage,p};
}
function pair(name,simulate,check){const a=make(base),b=make(candidate);simulate(a);simulate(b);const x=a.snap(),y=b.snap();check(x,y);results.push({name,baseline:x,candidate:y});}
const hz60=1000/60,hz30=1000/30;
pair('continuous native 60Hz',p=>{for(let i=0;i<80;i++)p.tick(hz60)},(a,b)=>{assert.equal(a.step,1);assert.equal(b.step,1);assert(a.done&&b.done)});
pair('continuous real 30Hz callbacks (all rendered)',p=>{for(let i=0;i<200;i++)p.tick(hz30)},(a,b)=>{assert.equal(a.step,.5);assert.equal(b.step,.5);assert.deepEqual(a.steps.map(s=>s.to),[.83,.67,.5]);assert.deepEqual(b.steps.map(s=>s.to),[.83,.67,.5])});
pair('true alternating 16.7 and 33.3ms consecutive callbacks',p=>{for(let i=0;i<190;i++)p.tick(i%2?hz30:hz60)},(a,b)=>{assert.equal(a.step,.5);assert.equal(b.step,.5)});
pair('repeated idle gaps before short gestures on 60Hz loop',p=>{for(let i=0;i<35;i++){p.tick(hz60,{moving:false});for(let j=0;j<3;j++)p.tick(hz60,{render:false,moving:false});for(let j=0;j<5;j++)p.tick(hz60)}},(a,b)=>{assert(a.step<1);assert.equal(b.step,1);assert(b.done)});
pair('previous texture upload contaminates next clean render',p=>{for(let i=0;i<35;i++){p.tick(hz60,{pumped:1});p.tick(45);for(let j=0;j<4;j++)p.tick(hz60)}},(a,b)=>{assert(a.step<1);assert.equal(b.step,1);assert(b.done)});
pair('not rendered on alternate callback (synthetic intent unknown)',p=>{for(let i=0;i<150;i++){p.tick(hz60,{render:false});p.tick(hz60)}},(a,b)=>{assert(a.step<1);assert.equal(b.step,1);assert(!b.done);assert.equal(b.n,0)});
pair('slow motion after invalid gaps still drops',p=>{for(let i=0;i<10;i++){p.tick(hz60,{moving:false});p.tick(hz60,{render:false,moving:false});for(let j=0;j<24;j++)p.tick(hz30)}},(a,b)=>{assert.equal(a.step,.5);assert.equal(b.step,.5)});
pair('queued texture work remains excluded',p=>{for(let i=0;i<200;i++)p.tick(hz30,{jobs:1})},(a,b)=>{assert.equal(a.step,1);assert.equal(b.step,1);assert(!a.done&&!b.done);assert.equal(b.n,0)});
pair('original >100ms exclusion retained, not a pass',p=>{for(let i=0;i<100;i++)p.tick(110)},(a,b)=>{assert.equal(a.step,1);assert.equal(b.step,1);assert(!a.done&&!b.done)});
for(const root of [base,candidate]){
 const a=make(root);for(let i=0;i<200;i++)a.tick(hz30);assert.equal(a.snap().stored,'0.5');const b=make(root,1,a.storage);assert.equal(b.F.step,.5);for(let i=0;i<120;i++)b.tick(hz60);assert.equal(b.F.step,.5); // no speculative upshift
 const fresh=make(root);assert.equal(fresh.F.step,1);
}
const out={status:'synthetic-exact-source-probe-not-device-QA',cases:results,storage:'both restore 0.5 in same storage; fresh storage 1; no upward path'};if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(out,null,2),{flag:'wx'});console.log(JSON.stringify({status:out.status,cases:results.map(r=>[r.name,r.baseline.step,r.candidate.step]),storage:out.storage},null,2));
