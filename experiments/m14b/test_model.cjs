const assert=require('node:assert/strict');
function cameraModel(){
 let calls=[],ui={selected:'858',tab:'countries',cityView:null};
 const PC={open:false},PG={},store={ghost:null},sheet={snap:'mid'};
 let pathState=null;
 const curvBack=()=>calls.push('curve'),syncGlobe=()=>{},renderSheet=()=>{},flyOverview=()=>calls.push('overview'),snapTo=()=>calls.push('sheet'),tweenLayout=()=>{},flyToCountry=()=>calls.push('country'),haptic=()=>{};
 /* SELECT_SOURCE */
 select(null);assert.equal(ui.selected,null);assert.deepEqual(calls,['curve','overview']);
 calls=[];ui.selected='858';closeCountry();assert.deepEqual(calls,['curve','sheet','overview']);
 calls=[];ui.tab='years';ui.selected='858';ui.pathBack='724';pathState={sel:'724'};closeCountry();assert.deepEqual(calls,['curve','country']);
 console.log('camera: bare deselect, real close ownership, year-path return');
}
async function introModel(mode){
 let now=100,next=0,done=false,marks=[],timers=new Map(),raf=new Map(),events=new Map(),skip;
 const q=mode==='control'?'?m12ktrace=1':'?m12ktrace=1&m14fast=1';
 const performance={now:()=>now,mark:(name,o)=>marks.push({name,t:now,detail:o?.detail}),getEntriesByName:n=>n==='first-contentful-paint'?[{startTime:100}]:marks.filter(m=>m.name===n)};
 const setTimeout=(fn,ms)=>{let id=++next;timers.set(id,{fn,at:now+ms});return id};
 const clearTimeout=id=>timers.delete(id);
 const requestAnimationFrame=fn=>{let id=++next;raf.set(id,fn);return id};
 const cancelAnimationFrame=id=>raf.delete(id);
 const cls=()=>({items:new Set(),add(...x){x.forEach(v=>this.items.add(v))},remove(...x){x.forEach(v=>this.items.delete(v))},contains(x){return this.items.has(x)}});
 const target=()=>({width:1179,height:2556,style:{visibility:'',setProperty(){}},classList:cls(),getAnimations(){return []},addEventListener(n,f){events.set(n,f)},removeEventListener(n,f){if(events.get(n)===f)events.delete(n)}});
 const anim=(delay,duration,name='tlDarkOut')=>{
  let timing={delay,duration};
  return {animationName:name,startTime:100,effect:{getTiming:()=>({...timing}),updateTiming(o){timing={...timing,...o}}}};
 };
 const wm=anim(1980,1120),scrim=anim(1800,975),stars=anim(1300,900,'tlSoftIn'),control=anim(3100,400,'tlSoftIn');
 const el={};for(const name of ['#globe','#fields','#earth','#sheet','#tiles','#topbar','.lights'])el[name]=target();
 el['#sheet'].getAnimations=()=>[control];el['.lights'].getAnimations=()=>[stars];
 const sp=target();sp.querySelector=()=>({getAnimations:()=>[wm]});sp.getAnimations=()=>[wm,scrim];sp.remove=()=>{done=true};
 const document={documentElement:target(),body:target(),hidden:false,addEventListener(n,f){events.set(n,f)},removeEventListener(n,f){if(events.get(n)===f)events.delete(n)}};
 document.documentElement.classList.add('still388');document.body.classList.add('intro');
 let innerWidth=393,innerHeight=852,devicePixelRatio=3;
 const visualViewport={width:393,height:852,scale:1,offsetLeft:0,offsetTop:0,addEventListener(n,f){events.set('vv-'+n,f)},removeEventListener(n,f){if(events.get('vv-'+n)===f)events.delete('vv-'+n)}};
 const window={visualViewport,_fields:null,addEventListener(n,f){events.set(n,f)},removeEventListener(n,f){if(events.get(n)===f)events.delete(n)}};
 const navigator={serviceWorker:{controller:null}},location={search:q},$=v=>el[v];
 const f={m12kTrace:true,ok:true,ready:true,tHL:{},iceOn:true,step:1,baseGen:[1,1],gen:1,initEpoch:1,hlT0:-200,m12kReceipt:{full:false},gl:{isContextLost:()=>false},c:el['#fields'],m12iDisarm(){},m12jDisarm(){}};
 f.c.width=786;f.c.height=1704;window._fields=f;
 const globe={canvas:el['#globe'],w:393,h:852,dpr:3,k:1,orbitActive:true,_FG:true};
 let introLayout,statsShown=false;
 const L={cx:100,cy:100,baseR:90},fields=()=>f,passMode=()=>true,isLight=()=>false,applyGlobeLayout=()=>{},drawMask=()=>{},renderStats=()=>{},appH=()=>852,sheet={snaps:{peek:112}},MARK=n=>performance.mark(n);
 /* INTRO_SOURCE */
 const finished=stillIntro({sp,L,endLon:10,finalLat:33,target:'peek',day:{done(){}},skipped:new Promise(r=>skip=r),surfOk:()=>true,isOver:()=>false});
 let promoted=false,loss=false;const slow=mode==='slow';
 for(;now<4500&&!done;now+=16){
    if(now>=(slow?1000:260))f.m12kReceipt.full=true;
    if(globe._m14NativeRequest&&!promoted&&now>=430){
        promoted=true;let r=globe._m14NativeRequest;f.c.width=r.w;f.c.height=r.h;r.proof={epoch:f.initEpoch,gen:f.gen,w:r.w,h:r.h,at:now};
    }
    if(mode==='viewport'&&!loss&&now>=1000){loss=true;innerWidth++;visualViewport.width++;events.get('resize')?.();}
    if(mode==='loss'&&!loss&&now>=1000){loss=true;events.get('webglcontextlost')?.();}
    if(mode==='skip'&&now>=500&&!loss){loss=true;skip();}
    const c=[...raf];raf.clear();for(const [,fn] of c)fn(now);
    for(const [id,t] of [...timers])if(t.at<=now&&timers.delete(id))t.fn();
    await Promise.resolve();await Promise.resolve();
 }
 await finished;
 const fast=marks.some(m=>m.name==='w-m14b-fast-complete');
 assert.equal(fast,mode==='fast');
 assert.equal(globe._m14NativeRequest??null,null);assert.equal(events.size,0);
 if(mode==='fast'){assert.ok(now<=2000);assert.ok(promoted);}
 if(['slow','viewport','loss','control'].includes(mode))assert.ok(now>=3500);
 if(mode==='skip')assert.ok(now<1000);
 assert.equal(document.body.classList.contains('intro'),false);
 console.log('timeline model',mode,now,'ms simulated, fast=',fast);
}
(async()=>{cameraModel();for(const mode of ['control','fast','slow','viewport','loss','skip'])await introModel(mode)})().catch(e=>{console.error(e);process.exitCode=1});
