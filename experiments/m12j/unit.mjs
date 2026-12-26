import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=path.resolve(process.argv[2]);globalThis.window={};globalThis.location={search:''};
let cls=true;globalThis.document={hidden:false,querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{},classList:{contains:n=>n==='still-wait-surface'&&cls}}};
const {Fields}=await import(pathToFileURL(path.join(dir,'js/fields.js')));
const out={size:[],rejected:[],receipt:[],source:[]};
const make=()=>{
 const gate={},g={_m12FrameGate:gate,canvas:{id:'globe',style:{visibility:'hidden'}},styles:new Map(),orbitActive:true,k:1,dpr:3,w:393,h:852};
 let writes=0,width=300,height=150;
 const c={style:{visibility:'hidden'},get width(){return width},set width(x){width=x;writes++},get height(){return height},set height(x){height=x;writes++}};
 const f=Object.assign(Object.create(Fields.prototype),{m12jSize:true,m12jVerify:true,ok:true,ready:true,lost:false,initEpoch:1,gen:5,baseGen:[5,5],tHL:{},iceOn:true,dom:true,c,step:1,gl:{isContextLost:()=>false}});
 return {f,g,gate,c,writes:()=>writes};
};
for(const [w,h,dpr,step] of [[393,852,3,1],[320,640,1,1],[440,956,2.5,.83],[1024,2000,2,1],[160,320,1,1],[375,812,1.25,.67]]){
 const {f,g,gate,c,writes}=make();Object.assign(g,{w,h,dpr});f.step=step;
 const scale=Math.min(2,dpr,3000/Math.max(w,h))*step;
 assert(f.m12jPrepareBuffer(g,gate));assert.deepEqual([c.width,c.height],[Math.round(w*scale),Math.round(h*scale)]);let count=writes();
 assert(!f.m12jPrepareBuffer(g,gate));assert.equal(writes(),count);
 f.m12jDisarm({});assert(f.m12jPrepared);f.m12jDisarm(gate);assert.equal(f.m12jPrepared,null);
 out.size.push({w,h,dpr,step,buffer:[c.width,c.height],writes:count});
}
{
 const {f,g,c,gate,writes}=make();g.w=150;g.h=200;g.dpr=2;assert(f.m12jPrepareBuffer(g,gate));assert.equal(c.width,300);assert.equal(writes(),1);out.size.push('only changed dimension assigned');
}
for(const [name,change,reset] of [
 ['off',f=>f.m12jSize=false],['restored',f=>f.initEpoch=2],['shown',f=>f.shown=true],['visible fields',(f,g)=>f.c.style.visibility=''],['visible globe',(f,g)=>g.canvas.style.visibility=''],['map',(f,g)=>g.mapMode=true],['gesture',(f,g)=>g.interacting=true],['not main',(f,g)=>g.canvas.id='other'],['not orbit',(f,g)=>g.orbitActive=false],['zoom',(f,g)=>g.k=2],['invalid size',(f,g)=>g.w=NaN],['context lost',f=>f.gl.isContextLost=()=>true],['hard lost',f=>f.m12hLost=true],['stale gate',(f,g)=>g._m12FrameGate={}],['document hidden',()=>document.hidden=true,()=>document.hidden=false],['class removed',()=>cls=false,()=>cls=true]
]){
 const {f,g,gate,writes}=make();change(f,g);assert(!f.m12jPrepareBuffer(g,gate),name);assert.equal(writes(),0);reset?.();out.rejected.push(name);
}
for(const [name,change,hw,expect] of [
 ['exact',()=>{},1,true],['partial blend',()=>{},.99,false],['no relief',f=>f.tHL=null,1,false],['no ice',f=>f.iceOn=false,1,false],['wrong generation',f=>f.baseGen=[5,4],1,false],['not ready',f=>f.ready=false,1,false],['driver lost',f=>f.gl.isContextLost=()=>true,1,false],['visible',(f,g)=>g.canvas.style.visibility='',1,false],['stale gate',(f,g)=>g._m12FrameGate={},1,false],['no verification flag',f=>f.m12jVerify=false,1,false]
]){
 const {f,g,gate}=make();change(f,g);f.m12jRecordSubmission(g,gate,hw);assert.equal(f.m12jFrameSubmitted(g,gate,true),expect,name);out.receipt.push({name,expect});
}
{
 const {f,g,gate}=make();assert(!f.m12jFrameSubmitted(g,gate,true));assert(f.m12jRecordSubmission(g,gate,.3));assert(f.m12jFrameSubmitted(g,gate,false));assert(!f.m12jFrameSubmitted(g,gate,true));f.m12jRecordSubmission(g,gate,1);f.initEpoch++;assert(!f.m12jFrameSubmitted(g,gate,true));f.initEpoch--;f.gen++;assert(!f.m12jFrameSubmitted(g,gate,true));out.receipt.push('placeholder, partial fallback, old epoch/gen rejected');
}
{
 const {f,g,gate}=make();f.m12jRecordSubmission(g,gate,1);f.gl.isContextLost=()=>true;assert(!f.m12jFrameSubmitted(g,gate,true));f.m12jDisarm(gate);assert.equal(f.m12jSubmission,null);out.receipt.push('loss after submission and stale receipt disarm');
}
const early=fs.readFileSync(path.join(dir,'js/fields-early-m3.js'),'utf8');assert(early.indexOf('w-m3-')<early.indexOf('w-m12j-prewarm-deferred'));out.source.push('only GL prewarm branch gated; early transfer code precedes it');
out.status='PASS';console.log(JSON.stringify(out,null,2));
