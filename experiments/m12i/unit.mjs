import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
globalThis.location={search:''};globalThis.window={};
let hiddenClass=true;
globalThis.document={hidden:false,querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{},classList:{contains:c=>c==='still-wait-surface'&&hiddenClass}}};
const {Fields}=await import(pathToFileURL(path.resolve(process.argv[2],'js/fields.js')));
const out={arm:[],rejected:[],handoff:[]};
function fixture(){
 const gate={canRender:()=>true},styles=new Map([['US','visited']]),g={styles,selected:'US',plans:1,isoOf:x=>x,canvas:{style:{visibility:'hidden'}},_m12FrameGate:gate};
 let lut=0,scheduled=0;
 const f=Object.assign(Object.create(Fields.prototype),{m12iKick:true,m12iFast:true,m11Pump:true,initEpoch:2,m12iMetaEpoch:2,ids:{US:1},ok:true,ready:true,tHL:{},iceOn:true,gen:3,baseGen:[3,3],jobs:[{type:'boot'}],gl:{isContextLost:()=>false},setLut(...a){assert.deepEqual(a,[g,styles,'US',1,g.isoOf,null]);this.lutKey='exact';lut++;},m11Schedule(){scheduled++}});
 return {f,g,gate,counts:()=>[lut,scheduled]};
}
{
 const {f,g,gate,counts}=fixture();assert(f.m12iArm(g,gate));assert.deepEqual(counts(),[1,1]);assert.equal(f.lastG,g);f.m12iDisarm({});assert.equal(f.m12iGate,gate);f.m12iDisarm(gate);assert(!f.m12iKickHidden());out.arm.push('existing jobs: real LUT, existing schedule, identity-guarded disarm');
}
{
 const {f,g,gate,counts}=fixture();f.m12iMetaEpoch=1;assert(!f.m12iArm(g,gate));assert.deepEqual(counts(),[0,0]);f.m12iMetaEpoch=2;assert(f.m12iKickHidden());assert.deepEqual(counts(),[1,1]);f.initEpoch=3;assert(!f.m12iKickHidden());f.m12iMetaEpoch=3;assert(f.m12iArm(g,gate));assert.deepEqual(counts(),[2,2]);out.arm.push('late metadata, stale epoch rejected, recovery rearmed');
}
for(const [name,change,reset] of [
 ['flag off',f=>f.m12iKick=false],['pump off',f=>f.m11Pump=false],['lost',f=>f.lost=true],['hard lost',f=>f.m12hLost=true],['driver lost',f=>f.gl.isContextLost=()=>true],['not ok',f=>f.ok=false],['visible',(f,g)=>g.canvas.style.visibility=''],['map',(f,g)=>g.mapMode=true],['touch',(f,g)=>g.interacting=true],['ignite',(f,g)=>g.ignite=true],['stale gate',(f,g)=>g._m12FrameGate={}],['styles absent',(f,g)=>g.styles=null],['document hidden',()=>document.hidden=true,()=>document.hidden=false],['scene class removed',()=>hiddenClass=false,()=>hiddenClass=true],
]){
 const {f,g,gate,counts}=fixture();change(f,g);assert(!f.m12iArm(g,gate),name);assert.deepEqual(counts(),[0,0]);reset?.();out.rejected.push(name);
}
for(const [name,change,time,expected] of [
 ['zero',()=>{},0,true],['budget limit',()=>{},8,true],['over budget',()=>{},8.01,false],['negative',()=>{},-1,false],['flag off',f=>f.m12iFast=false,0,false],['partial base',f=>f.ready=false,0,false],['partial relief',f=>f.tHL=null,0,false],['ice missing',f=>f.iceOn=false,0,false],['old LUT',f=>f.baseGen=[3,2],0,false],['pending jobs',f=>f.jobs.push({}),0,false],['gate false',(f,g,gate)=>gate.canRender=()=>false,0,false],['visible',(f,g)=>g.canvas.style.visibility='',0,false],['touch',(f,g)=>g.interacting=true,0,false],['context lost',f=>f.m12hLost=true,0,false],
]){
 const {f,g,gate}=fixture();f.jobs=[];f.lutKey='exact';change(f,g,gate);assert.equal(f.m12iCanHandoff(g,gate,100,100+time),expected,name);out.handoff.push({name,expected});
}
out.status='PASS';console.log(JSON.stringify(out,null,2));
