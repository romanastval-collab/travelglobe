/* M14 test-only inline harness. No production deployment. Requires dedicated trusted HTTPS. */
(()=>{
"use strict";
const cfg=__M14_CONFIG__;
const KEY='m14-qa-session',DATA='moy-globus-data-v1';
if(location.origin!==cfg.origin||!isSecureContext||location.protocol!=='https:')throw Error('M14 dedicated secure QA origin required');
const existing=localStorage.getItem(DATA),marker=localStorage.getItem(KEY);
if(existing&&!marker)throw Error('Existing non-QA data; refusing to seed');
if(marker&&marker!==cfg.token)throw Error('Different QA session; use a fresh dedicated origin');
if(!marker){localStorage.setItem(KEY,cfg.token);localStorage.setItem(DATA,JSON.stringify(cfg.fixture));}
for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);
const RKEY='m14-qa-report';
let report;
try{report=JSON.parse(localStorage.getItem(RKEY)||'null')}catch{}
report=report||{build:'m12k',manifest:cfg.manifest,deviceEvidence:'requires physical iPhone confirmation',starts:[],motions:[],restores:[],manual:[],errors:[]};
const initialOnline=navigator.onLine,initialControlled=!!navigator.serviceWorker.controller,frames=[];
let observe=true,visibilityHistory=[];
const timer=t=>{if(observe){frames.push(t);requestAnimationFrame(timer)}};requestAnimationFrame(timer);
const err=e=>{report.errors.push({message:e.message||String(e.reason||e),t:performance.now()})};
addEventListener('error',err);addEventListener('unhandledrejection',err);
document.addEventListener('visibilitychange',()=>visibilityHistory.push({hidden:document.hidden,t:performance.now()}));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,ms=65000){const t=performance.now();while(performance.now()-t<ms){try{if(fn())return true}catch{}await sleep(100)}return false}
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const ready=()=>{const f=window._fields,g=window._dbg?.globe;return !!(f?.ok&&f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost&&g?._FG&&!document.querySelector('#splash,body.intro'))};
const snapshot=()=>{const f=window._fields,g=window._dbg?.globe,gl=f?.gl,info=gl?.getExtension('WEBGL_debug_renderer_info'),marks=performance.getEntriesByType('mark').filter(m=>m.name.startsWith('w-')).map(m=>({name:m.name,t:m.startTime,detail:m.detail}));
return {time:performance.now(),marks,renderer:gl?(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):null,viewport:[innerWidth,innerHeight,devicePixelRatio],buffer:f?[f.c.width,f.c.height]:null,step:f?.step,ready:ready(),epoch:f?.initEpoch,gen:f?.gen,jobs:f?.jobs?.length,retainedSources:f?.m12hSources?.size??null,heap:performance.memory?.usedJSHeapSize??null,online:navigator.onLine,controlled:!!navigator.serviceWorker.controller,standalone:matchMedia('(display-mode: standalone)').matches||!!navigator.standalone,ua:navigator.userAgent,sky:window.__m4SkyProbe?.state(),hit:g&&document.elementFromPoint(g.cx,g.cy)?.id,resources:performance.getEntriesByType('resource').filter(x=>/base.webp|packed-experiment.webp|fields_ids.json|blocks.json/.test(x.name)).map(x=>({path:new URL(x.name).pathname,transferSize:x.transferSize,workerStart:x.workerStart,responseEnd:x.responseEnd}))}};
function save(){try{localStorage.setItem(RKEY,JSON.stringify(report))}catch(e){report.errors.push({message:'Report storage failed: '+e.message})}}
const stat=ts=>{const d=ts.slice(1).map((t,i)=>t-ts[i]).sort((a,b)=>a-b),n=d.length;return n?{n,fps:1000*n/(ts.at(-1)-ts[0]),p95:d[Math.ceil(n*.95)-1],p99:d[Math.ceil(n*.99)-1],max:d.at(-1)}:{n:0}};
async function motion(){const g=_dbg.globe,f=_fields,old={lon:g.lon0,lat:g.lat0,k:g.k,touched:_dbg.ui.touched};_dbg.ui.touched=true;const res=[];
try{for(const name of ['rotation','zoom']){const ts=[],actual=[],steps=[],start=performance.now();let prev=g._nR;g.interacting=true;await new Promise(r=>{const tick=t=>{ts.push(t);if(g._nR!==prev){prev=g._nR;actual.push(t);steps.push(f.step)}const dt=Math.max(0,t-start);g.lon0=old.lon+dt*.03;g.k=name==='zoom'?1+Math.min(1.5,dt/5000*1.5):1;g.dirty=true;if(dt<5000)requestAnimationFrame(tick);else r()};requestAnimationFrame(tick)});res.push({name,raf:stat(ts),draw:stat(actual),steps:[...new Set(steps)],buffer:[f.c.width,f.c.height],visibilityHistory:[...visibilityHistory]});g.interacting=false;g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.dirty=true;await sleep(500)}}finally{g.interacting=false;g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.dirty=true;_dbg.ui.touched=old.touched}report.motions.push(res);save();return res}
const pixels=__M14_PIXELS__;
async function restore(){if(navigator.onLine){throw Error('Put physical device in airplane mode, disable Wi-Fi, then run offline restore')};const results=[];const before=pixels();
for(let i=0;i<3;i++){if(i!==1)await sleep(1000);let f=_fields,old=f.initEpoch,ext=f.gl.getExtension('WEBGL_lose_context'),r={cycle:i+1,old,events:[],status:'running'};results.push(r);if(!ext){r.status='unsupported';break}let canvas=f.c;
const lost=()=>{r.events.push('lost');setTimeout(()=>{try{ext.restoreContext()}catch(e){r.error=String(e)}},700)};
const restored=()=>r.events.push('restored');canvas.addEventListener('webglcontextlost',lost,{once:true});canvas.addEventListener('webglcontextrestored',restored,{once:true});
let start=performance.now();try{ext.loseContext();let ok=await wait(()=>ready()&&_fields.initEpoch>old&&performance.getEntriesByName('w-m12k-full-submitted').some(m=>m.detail?.epoch===_fields.initEpoch),40000);r.after=snapshot();r.ms=performance.now()-start;r.onlineDuringResult=navigator.onLine;const after=ok?pixels():null;r.equal=ok&&before.error===0&&after.error===0&&JSON.stringify(after)===JSON.stringify(before);r.status=ok&&r.equal&&r.events.includes('lost')&&r.events.includes('restored')&&!navigator.onLine?'pass':'fail'}catch(e){r.status='fail';r.error=String(e)}finally{canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)}
if(r.status!=='pass')break}
report.restores.push(results);save();return results}
async function boot(){
 const ok=await wait(()=>!!performance.getEntriesByName('w-end').length&&!document.querySelector('#splash'),65000);
 // Use observer below to capture actual frame opportunities after splash removal.
 await wait(()=>!!window.__m14Visible||!ok,2000);await wait(ready,30000);observe=false;
 report.starts.push({label:!initialOnline?'offline':initialControlled?'warm-controlled':'cold/uncontrolled',initialOnline,initialControlled,visible:window.__m14Visible||null,splashRAF:stat(frames),snapshot:snapshot(),visibilityHistory:[...visibilityHistory]});save();
 const b=document.createElement('button');b.textContent='M14 QA';b.style.cssText='position:fixed;right:4px;top:calc(env(safe-area-inset-top) + 60px);z-index:2147483647;font:12px system-ui;padding:7px;background:#1a293e;color:white;border:1px solid #71869b;border-radius:8px';
 const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='position:fixed;z-index:2147483647;inset:auto 8px 8px 8px;padding:12px;background:#172334;color:white;border-radius:12px;max-height:70vh;overflow:auto;font:14px system-ui';
 const status=document.createElement('p');status.textContent='Isolated M14 QA. No real user data.';
 const add=(name,fn)=>{const a=document.createElement('button');a.textContent=name;a.style.cssText='display:block;width:100%;margin:6px 0;padding:10px';a.onclick=async()=>{panel.hidden=true;b.hidden=true;await raf();await raf();try{await fn();status.textContent=name+' complete (review report)'}catch(e){report.errors.push({message:String(e)});save();status.textContent=String(e)}finally{b.hidden=false;panel.hidden=false}};panel.append(a)};
 panel.append(status);add('5 s rotation + 5 s zoom',motion);add('3 offline WebGL restores',restore);
 add('Record observed scenario',()=>{let note=prompt('Scenario and actual observation; no automatic pass','');if(note)report.manual.push({note,t:performance.now(),snapshot:snapshot()});save()});
 add('Export JSON',()=>{save();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));a.download='Travel-Lights-M14-iPhone-QA.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
 add('Close QA panel',()=>{});panel.lastChild.onclick=()=>{panel.hidden=true};
 b.onclick=()=>{panel.hidden=!panel.hidden};document.body.append(b,panel)
}
const track=()=>{const body=document.body;if(!body)return;let seen=false;const check=()=>{if(seen||document.getElementById('splash')||body.classList.contains('intro'))return;seen=true;observer.disconnect();requestAnimationFrame(t1=>requestAnimationFrame(t2=>{const f=window._fields,g=window._dbg?.globe;window.__m14Visible={t1,t2,ready:ready(),buffer:f?[f.c.width,f.c.height]:null,hit:g&&document.elementFromPoint(g.cx,g.cy)?.id}}))};const observer=new MutationObserver(check);observer.observe(body,{childList:true,attributes:true,attributeFilter:['class']});check();boot()};
window.__m14Phone={report:()=>JSON.parse(JSON.stringify(report)),motion,restore,snapshot};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',track,{once:true});else track();
})();
