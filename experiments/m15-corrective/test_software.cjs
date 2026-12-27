/* Exact-source component tests, CPU canvas and instrumented WebGL API mock.
 * Never represents physical GPU timings, browser memory or native acceptance. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),output=process.argv[3];
const read=(v,f)=>fs.readFileSync(path.join(root,v,'js',f),'utf8');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,[a,b]);return s.slice(i,j)}
const old=fs.readFileSync(path.join(__dirname,'../m14-visual/raster_checks.cjs'),'utf8');
let harness=old.slice(0,old.indexOf('async function main(){')).replace('&m12jcomet=1','').replace('return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};','return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch,lights};');
const {sky,pixels,selCounts,surface}=new Function('require','process',harness+'\nreturn {sky,pixels,selCounts,surface}')(require,process);
const result={status:'software-only-not-hardware-QA',gpuMock:[],bufferMock:[],introMock:[],routes:[],shadow:[],sky:[],comets:[],halo:[]};
function gpu(){
 const base=read('control','fields.js'),after=read('startup-clean','fields.js');
 const extract=s=>part(s,s.includes('const sh = (t, s)')?'      const sh = (t, s)':'      const prog = fs =>','      // M9:');
 const mk=(s,gl)=>new Function('gl','VS',extract(s)+'\nreturn prog;')(gl,'VS');
 function run(s,fail){
  const calls=[],programs=new Set(),shaders=new Set(),attachments=new Map();let next=0;
  const rec=(...a)=>calls.push(a);
  const gl={VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,
   createProgram(){rec('createProgram');if(fail==='program')return null;const p={id:++next};programs.add(p);attachments.set(p,new Set());return p},
   createShader(type){rec('createShader',type);if(fail==='create'+type)return null;let x={id:++next,type};shaders.add(x);return x},
   shaderSource(x,v){assert(shaders.has(x));rec('source',x.type,v)},
   compileShader(x){rec('compile',x.type)},getShaderParameter(x,k){rec('status',x.type,k);return fail!=='compile'+x.type},
   getShaderInfoLog(){return 'compile failed'},getProgramInfoLog(){return 'link failed'},
   attachShader(p,x){assert(programs.has(p)&&shaders.has(x));attachments.get(p).add(x);rec('attach',x.type)},
   bindAttribLocation(p,n,v){rec('attrib',n,v)},linkProgram(p){rec('link');assert.equal(attachments.get(p).size,2)},
   getProgramParameter(p,k){rec('linkStatus',k);return fail!=='link'},
   detachShader(p,x){assert(attachments.get(p).delete(x));rec('detach',x.type)},
   deleteShader(x){assert(shaders.delete(x));rec('deleteShader',x.type)},
   deleteProgram(p){assert(programs.delete(p));attachments.delete(p);rec('deleteProgram')}
  };
  const prog=mk(s,gl);let error=false;
  try{for(let i=0;i<(fail?1:3);i++)assert(prog('FS'+i))}catch(e){error=true}
  return {calls,error,programs:programs.size,shaders:shaders.size,attached:[...attachments.values()].reduce((n,x)=>n+x.size,0)};
 }
 const x=run(base,null),y=run(after,null);assert.deepEqual(x.calls,y.calls.filter(([k])=>k!=='detach'&&k!=='deleteShader'));assert.equal(y.programs,3);assert.equal(y.shaders,0);assert.equal(y.attached,0);
 result.gpuMock.push({case:'three successful links',baselineLiveShaders:x.shaders,fixedLiveShaders:y.shaders,compileLinkOrderIdentical:true});
 for(const fail of ['program','create1','create2','compile1','compile2','link']){
  const t=run(after,fail);assert(t.error);assert.equal(t.programs,0);assert.equal(t.shaders,0);assert.equal(t.attached,0);result.gpuMock.push({case:fail,disposed:true});
 }
 assert.deepEqual(extract(after),extract(read('fast-clean','fields.js')));
 const resize=part(after,'      if(c.width!==CW)c.width=CW;',"      if(jProf)performance.mark('w-m12j-buffer-end');");
 for(const [a,b] of [[1179,2556],[786,2556],[1179,1704],[786,1704]]){
  let w=a,h=b,n=0;const c={get width(){return w},set width(v){w=v;n++},get height(){return h},set height(v){h=v;n++}};
  new Function('c','CW','CH',resize)(c,1179,2556);assert.deepEqual([w,h,n],[1179,2556,+ (a!==1179)+ +(b!==2556)]);result.bufferMock.push({before:[a,b],after:[w,h],writes:n});
 }
 for(const v of ['startup-clean','fast-clean']){
  const app=read(v,'app.js');const pos=app.indexOf("const cv = h('canvas', { class: 'intro-arcs' });"),guard=app.lastIndexOf('  if (!orbit) {',pos);assert(guard>=0&&pos-guard<80);
  const block=part(app,'    const cv = h(\'canvas\', { class: \'intro-arcs\' });','    // v354');
  for(const orbit of [false,true]){
   let created=0,prepended=0,contexts=0;const cv={getContext(){contexts++;return {}}};
   const run=new Function('orbit','h','sp','devicePixelRatio','innerWidth','appH','if(!orbit){'+block+'}');
   run(orbit,()=>{created++;return cv},{prepend(){prepended++}},3,393,()=>852);
   assert.deepEqual([created,prepended,contexts],Array(3).fill(+!orbit));if(!orbit)assert.deepEqual([cv.width,cv.height],[786,1704]);
   result.introMock.push({variant:v,orbit,created,contexts});
  }
 }
}
function routes(){
 for(const style of ['silk','thread','glow','dash'])for(const bg of ['#080A12','#596575','#F0F2F4','#9B6BFF'])for(const dpr of [1,3])for(const mapMode of [false,true]){
  const rr=[];
  for(const v of ['route-clarity','route-reuse']){
   const app=read(v,'app.js'),theme=read(v,'theme.js'),tok=theme.match(/  silk: (\{[^\n]+\}),/)[1],r=theme.slice(theme.indexOf('  routeStyle: {'),theme.indexOf('  globe: {',theme.indexOf('  routeStyle: {'))).trim().replace(/,$/,'');
   const TH=vm.runInNewContext(`const ACCENT='#9B6BFF';({silk:${tok},${r}})`);TH.silk.style=style;
   const el=surface();el.width=260*dpr;el.height=90*dpr;const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=bg;ctx.fillRect(0,0,260,90);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineDashOffset=2;
   const fr=Array.from({length:51},(_,i)=>[12+((mapMode&&i>=14)?(i+27)%51:i)*4.6,20+32*Math.sin(i/50*Math.PI),i<23||i>26]);
   const grad=ctx.createLinearGradient(12,20,242,20);grad.addColorStop(0,TH.silk.from);grad.addColorStop(.54,TH.silk.route);grad.addColorStop(1,'#FFFFFF');
   const strokes=part(app,v==='route-reuse'?'function tracePts(ctx, pts) {':'function strokePts(ctx, pts) {','// v298/v309:');
   const funcs=part(app,'function silkPts(ctx, fr, color, alpha, w) {','// v115: маршруты');
   vm.runInNewContext(strokes+funcs+'\nsilkPts(ctx,fr,color,.83,TH.silk.w+.5)',{ctx,TH,fr,color:grad,globe:{mapMode,R:40}});
   rr.push({pixel:pixels(el),calls:selCounts(el.counts)});el.width=el.height=1;
  }
  assert.deepEqual(rr[0].pixel,rr[1].pixel);assert.equal(rr[0].calls.stroke,rr[1].calls.stroke);assert(rr[0].calls.beginPath>rr[1].calls.beginPath&&rr[0].calls.lineTo>rr[1].calls.lineTo);
  result.routes.push({style,bg,dpr,mapMode,hash:rr[1].pixel.hash,pathBefore:rr[0].calls.beginPath,pathAfter:rr[1].calls.beginPath,strokes:rr[1].calls.stroke});
 }
}
function shadow(){
 const src=read('control','theme.js'),rgba=part(src,'const hx =','const mix =').replace('export ','');
 const fixtures=[{w:220,h:340,dpr:2,cx:109,cy:125,R:87,halo:'#8C9BFF'},{w:220,h:340,dpr:2,cx:111,cy:125,R:96,halo:'#8C9BFF'},{w:220,h:340,dpr:2,cx:111,cy:125,R:96,halo:'#FF936A'},{w:220,h:350,dpr:2,cx:111,cy:125,R:96,halo:'#FF936A'},{w:220,h:350,dpr:3,cx:111,cy:125,R:96,halo:'#FF936A'}];
 const all=[];
 for(const v of ['control','shadow-reuse']){
  const s=read(v,'globe.js'),code=part(s,'        if (sc.key !== sk) {','        const BA = this._BA');
  const el=surface(),native=el.native;let writes=0;const cv={get width(){return el.width},set width(x){writes++;el.width=x},get height(){return el.height},set height(x){writes++;el.height=x},getContext:()=>el.getContext()};
  const sc={cv,key:''},g={ctx:{canvas:{}}},rr=[];
  const run=new Function('sc','sk','dpr','cx','cy','R','lx','ly','LIT','G',rgba+'\n'+code);
  for(const o of fixtures){
   let {w,h,dpr,cx,cy,R,halo}=o;g.w=w;g.h=h;g.ctx.canvas={width:w*dpr,height:h*dpr};const key=[cx,cy,R,w,h,dpr,halo].join('|');
   run.call(g,sc,key,dpr,cx,cy,R,cx-.38*R,cy-.4*R,false,{scheme:{halo}});rr.push({pixel:pixels(el),writes});assert.equal(sc.key,key);
  }all.push(rr);el.width=el.height=1;
 }
 for(let i=0;i<fixtures.length;i++){assert.deepEqual(all[0][i].pixel,all[1][i].pixel);result.shadow.push({fixture:fixtures[i],before:all[0][i].writes,after:all[1][i].writes,hash:all[1][i].pixel.hash})}
 assert(all[1].at(-1).writes<all[0].at(-1).writes);
}
function halo(){
 const src=read('control','theme.js'),pass=read('control','pass.js'),rgba=part(src,'const hx =','const mix =').replace('export ','');
 const mix=part(pass,'const hx =','const FROST =').replace('export ','');
 function mk(v,mode){const s=read(v,'globe.js'),init=part(s,'let m10HaloStops=null','const M8_PERF_DEFAULT='),consts=part(s,'const HALO =','// v28x'),mask=part(s,'const HALO_HI =','// пин места'),method=part(s,'  litHalo(ctx, R, cx, cy, A) {','  // океан:');
 return new Function(`const PASS={skin:'b'};const m6Visual=()=>${JSON.stringify(mode)};${rgba};const mix=(()=>{${mix};return mix})();${init}${consts}${mask};const draw=(${method.replace(/^  litHalo\(/,'function litHalo(')});return (skin,...args)=>{PASS.skin=skin;draw(...args)}`)()}
 for(const mode of ['A','B','C','D'])for(const dpr of [1,3]){
  const draw=['halo-pearl','halo-reuse'].map(v=>mk(v,mode));
  // Mutate skin in the same closure to verify bounded cache invalidation.
  for(const skin of ['b','b','g','w','b'])for(const R of [60,94]){
   const rr=draw.map(fn=>{const el=surface();el.width=240*dpr;el.height=300*dpr;const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);fn(skin,ctx,R,120,135,'#6F8DFF');const r={pixel:pixels(el),calls:selCounts(el.counts)};el.width=el.height=1;return r});
   assert.deepEqual(rr[0],rr[1]);result.halo.push({mode,dpr,skin,R,hash:rr[1].pixel.hash})
  }
 }
}
async function skies(){
 const dispose=f=>{f.probe.stop();f.field.width=f.field.height=f.trail.width=f.trail.height=1;};
 const glints=f=>f.lights.map(x=>({hidden:x.hidden,opacity:x.style.opacity,transform:x.style.transform}));
 for(const cfg of [[393,852,3],[852,393,3],[375,667,1],[430,932,2]]){
  for(const mode of ['A','B','C','D'])for(const textured of [false,true]){
   const arr=[];
   for(const v of ['sky-safe','sky-reuse']){
    const f=await sky(v,...cfg);f.g.textured=textured;f.probe.reset(mode);const r=f.g.R,rr=[];
    for(const [lon,lat,k] of [[0,0,1],[35,-8,1],[-28,6,1.3],[178,14,1.5],[-179,14,1.5],[0,0,1]]){
     Object.assign(f.g,{lon0:lon,lat0:lat,k,R:r*k});f.g.checkSky(f.g.cx,f.g.cy,f.g.R,false);rr.push({pixels:pixels(f.field),glints:glints(f),calls:selCounts(f.field.counts)});
    }arr.push(rr);dispose(f)
   }
   assert.deepEqual(arr[0],arr[1]);result.sky.push({cfg,mode,textured,frames:arr[1].length,hashes:arr[1].map(x=>x.pixels.hash)});
   if(global.gc)global.gc();
  }
  for(const mode of ['A','B','C','D']){
   const arr=[];
   for(const v of ['sky-safe','sky-reuse']){
    const f=await sky(v,...cfg);f.probe.reset(mode);const rr=[];
    for(let n=0;n<3;n++)for(const u of [.05,.25,.45,.65,.85,.98]){f.probe.sample(n,u);rr.push({pixels:pixels(f.trail),calls:selCounts(f.trail.counts)})}
    arr.push(rr);dispose(f);
   }assert.deepEqual(arr[0],arr[1]);result.comets.push({cfg,mode,frames:arr[1].length,hashes:arr[1].map(x=>x.pixels.hash)});if(global.gc)global.gc()
  }
 }
}
(async()=>{gpu();routes();shadow();halo();await skies();fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k,v])=>[k,Array.isArray(v)?v.reduce((a,x)=>a+(x.frames||1),0):v]))))})().catch(e=>{console.error(e);process.exitCode=1});
