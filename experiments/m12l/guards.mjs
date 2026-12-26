import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const original=fs.readFileSync(process.argv[2],'utf8'), derived=fs.readFileSync(process.argv[3],'utf8');
const cases=[];
function test(code,o={}) {
 const fn=code.slice(code.indexOf('export function m12kTarget('),code.indexOf('// If the first draw lands')).replace('export function','function');
 const start=code.indexOf("if(hq.get('m12kbuffer')==='1'"),end=code.indexOf("phase('context-start');",start);
 assert(start>=0&&end>start);const block=code.slice(start,end);
 let w=o.width??300,h=o.height??150,writes=0; const c={id:o.canvasId??'fields',get width(){return w},set width(x){w=x;writes++},get height(){return h},set height(x){h=x;writes++}};
 const window={innerWidth:393,innerHeight:852,devicePixelRatio:3,visualViewport:{width:o.vvWidth??393,height:852,scale:o.scale??1}};window.top=window.self=window;if(o.embedded)window.top={};
 const hq=new URLSearchParams(o.query??'m12kbuffer=1&m12lcachebuffer=1'),marks=[];
 const ctx={c,dom:o.otherCanvas?{}:c,window,hq,document:{body:{classList:{contains:()=>!o.noIntro}},hidden:!!o.hidden,getElementById:()=>({isConnected:!o.disconnected})},navigator:{standalone:!!o.standalone,serviceWorker:{controller:o.controlled?{}:null}},matchMedia:q=>({matches:q.includes('reduced-motion')?!!o.reduced:q.includes('standalone')?!!o.displayStandalone:false}),sessionStorage:{getItem:()=>o.themeReload?'1':null},localStorage:{getItem:()=>o.map?'map':null},performance:{now:()=>1,mark:(name,x)=>marks.push({name,x})},field:{initEpoch:o.epoch??0,step:o.step??1}};
 vm.runInNewContext(`${fn}\n(function(){${block}}).call(field)`,ctx);
 return {w,h,writes,allocated:!!ctx.field.m12kInitialBuffer,marks};
}
function verify(label,o,expected,src=derived){const r=test(src,o);assert.equal(r.allocated,expected,label);assert.equal(r.w,expected?786:300,label);assert.equal(r.h,expected?1704:150,label);cases.push({label,expected,actual:r.allocated,writes:r.writes});}
verify('old cold exact',{},true,original);verify('old controlled skips',{controlled:true},false,original);
verify('new cold exact',{},true);verify('new controlled exact',{controlled:true},true);
verify('controlled flag omitted',{controlled:true,query:'m12kbuffer=1'},false);verify('main M12k opt-in absent',{controlled:true,query:'m12lcachebuffer=1'},false);verify('no flags',{controlled:true,query:''},false);
for (const [label,o] of Object.entries({standalone:{standalone:true},displayStandalone:{displayStandalone:true},hidden:{hidden:true},map:{map:true},reduced:{reduced:true},layout:{vvWidth:380},scaled:{scale:1.2},embedded:{embedded:true},noIntro:{noIntro:true},themeReload:{themeReload:true},disconnected:{disconnected:true},postRestore:{epoch:2},wrongCanvas:{canvasId:'other'},otherCanvas:{otherCanvas:true},debugStep:{query:'m12kbuffer=1&m12lcachebuffer=1&step=1'},debugHold:{query:'m12kbuffer=1&m12lcachebuffer=1&hold=1'},debugAt:{query:'m12kbuffer=1&m12lcachebuffer=1&at=1'},differentIntro:{query:'m12kbuffer=1&m12lcachebuffer=1&intro=B'}}))verify(label,{...o,controlled:true},false);
const exact=test(derived,{controlled:true,width:786,height:1704});assert(exact.allocated);assert.equal(exact.writes,0);cases.push({label:'correct pre-sized dimensions not rewritten',writes:0});
// Shader/render body and fallback resize unmodified.
assert.equal(derived.replace("          // M12l: isolate controlled ordinary-browser launches. The same\n          // exact sizing and all other guards remain authoritative. Default off.\n          (!navigator.serviceWorker?.controller||hq.get('m12lcachebuffer')==='1');}catch{} // fail closed", "          !navigator.serviceWorker?.controller;}catch{} // fail closed"),original);
console.log(JSON.stringify({status:'PASS',cases:cases.length,results:cases,exactReversibleDelta:true},null,2));
