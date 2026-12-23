// Проверки состояния без WebGL; полный UI-прогон остаётся обязательным.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const geo = fs.readFileSync(new URL('../js/geo10.js', import.meta.url), 'utf8');
function curvHarness(state, reduced = false) {
  const globe = {curv: 1, dim: 0, arcA: 1, focus: '724', dirty: false, ...state};
  let now = 1000;
  const c = vm.createContext({globe, rm: () => reduced, performance:{now: () => now}, eUI: x=>x, anim: null, band: {}, Math});
  vm.runInContext(app.slice(app.indexOf('function curvBack()'), app.indexOf('const curvBusy =')), c);
  return {globe, run: s=>vm.runInContext(s,c), advance: t=>{now+=t; vm.runInContext(`curvStep(${now})`,c)}};
}
test('close before dim starts clears focus and invalidates pending opening', () => {
  const h=curvHarness({});
  h.run('curvBack()');
  assert.equal(h.globe.focus,null);
  assert.equal(h.run('CURV.tok'),1);
});
test('close while arc tween has not begun cancels it', () => {
  const h=curvHarness({});
  h.run("tweenTo('arc',0,200,200); curvBack()");
  h.advance(1000);
  assert.equal(h.globe.arcA,1);
  assert.equal(h.globe.focus,null);
  assert.equal(h.run('CURV.arc'),null);
});
test('normal return preserves animation and clears focus on completion', () => {
  const h=curvHarness({curv:0,dim:1,arcA:0});
  h.run('curvBack()');
  h.advance(150);
  assert.ok(h.globe.curv>0 && h.globe.curv<1);
  assert.ok(h.globe.dim>0 && h.globe.dim<1);
  h.advance(500);
  assert.equal(h.globe.curv,1);
  assert.equal(h.globe.dim,0);
  assert.equal(h.globe.focus,null);
  assert.equal(h.globe.arcA,1);
});
test('reduced motion closes all layers synchronously', () => {
  const h=curvHarness({curv:0,dim:1,arcA:0},true);
  h.run('curvBack()');
  assert.equal(h.globe.curv,1);
  assert.equal(h.globe.dim,0);
  assert.equal(h.globe.arcA,1);
  assert.equal(h.globe.focus,null);
});
const method = (start, end)=>vm.runInNewContext('({'+geo.slice(geo.indexOf(start),geo.indexOf(end,geo.indexOf(start)))+'})');
test('large rivers: a late neighboring cell does not remove all loaded cells',()=>{
  const ready={riv:[{name:'test'}]};
  const d=Object.assign(method('  bigCells(g) {','  // pL: путь линии'),{idx:{},cells:new Map([['1:a',ready]]),visible:()=>['1:a','1:b'],load:()=>{}});
  const result=d.bigCells({k:2.88,flat:false});
  assert.equal(result.cells.length,1);
  assert.equal(result.cells[0],ready);
  d.cells.clear();
  assert.equal(d.bigCells({k:2.88,flat:false}),null);
});
test('border fade keeps intermediate frame after a 350ms stall; 200ms normal fade unchanged',()=>{
  const d=method('  borderFade(fits,','  drawBorders(ctx, g)');
  assert.equal(d.borderFade(true,0),0);
  assert.equal(d.borderFade(true,350),0.5);
  assert.equal(d.borderFade(true,700),1);
  assert.equal(d.borderFade(false,701),0);
  assert.equal(d.borderFade(true,1000),0);
  for(let t=1020;t<=1200;t+=20) d.borderFade(true,t);
  assert.equal(d.borderFade(true,1200),1);
});
const fieldSource = fs.readFileSync(new URL('../js/fields.js', import.meta.url), 'utf8');
const fieldMethods = () => vm.runInNewContext('new (class {'+fieldSource.slice(fieldSource.indexOf('  prefetchProtect(want, pre) {'),fieldSource.indexOf('  // уровень 2 есть под точкой'))+'})()',{performance:{now:()=>20000}});
test('prefetch cannot evict other current neighbors, but visible blocks may replace them',()=>{
  const a={key:'a',seen:0,slot:0}, b={key:'b',seen:0,slot:1}, c={key:'c',seen:0,slot:2}, d={key:'d',seen:0,slot:3};
  const pref={key:'e',pre:true,img:[[],[]],slot:null};
  const f=Object.assign(fieldMethods(),{
    blocks:new Map([a,b,c,d,pref].map(x=>[x.key,x])),slots:['a','b','c','d'],alloc(){},merge(){},gen:1
  });
  const want=new Map([['a',0]]), pre=new Map([['b',1],['c',2],['d',3],['e',4]]);
  f.place(pref,f.prefetchProtect(want,pre),{});
  assert.equal(pref.slot,null);
  assert.deepEqual(f.slots,['a','b','c','d']);
  pref.pre=false;
  f.place(pref,new Map([['a',0],['e',1]]),{});
  assert.ok(f.slots.includes('e'));
  assert.ok(f.slots.includes('a'));
});
test('late decode from previous camera is discarded; loaded visible neighbor takes priority',()=>{
  let closed=0, placed=0;
  const stale={key:'stale',img:[[{close(){closed++}}],[]],pre:true};
  const next={key:'now',img:[[],[]],pre:true};
  const f=Object.assign(fieldMethods(),{
    blocks:new Map([['stale',stale],['now',next]]),
    want1Now:new Map([['now',0]]),pre1Now:new Map(),
    lastG:{},place(b,w){placed++;assert.equal(b.pre,false);assert.ok(w.has('now'));},
  });
  f.placeDecoded(stale,1,{});
  assert.equal(closed,1);
  assert.equal(f.blocks.has('stale'),false);
  f.placeDecoded(next,1,{});
  assert.equal(placed,1);
});
test('major rivers file preserves every exact rank <= 2.5 segment from L1 cells',()=>{
  const dir=new URL('../data/geo/',import.meta.url);
  const get=n=>JSON.parse(fs.readFileSync(new URL(n,dir),'utf8'));
  const all=fs.readdirSync(dir).filter(n=>/^c1_.*\.json$/.test(n)).sort().flatMap(n=>(get(n).riv || []).filter(r=>r[0][0]<=2.5));
  const major=get('rivers-major.json');
  assert.equal(major.q,get('index.json').lod[1].q);
  assert.deepEqual(major.riv,all);
  assert.equal(all.length,131);
});
test('atlas table upload skips identical bytes, updates changed data and restores context',()=>{
  const f=vm.runInNewContext('new (class {'+fieldSource.slice(fieldSource.indexOf('  uploadTable(unit,'),fieldSource.indexOf('  draw(ctx, g) {',fieldSource.indexOf('  uploadTable(unit,')))+'})()');
  let uploads=0, binds=0;
  f.gl={TEXTURE0:0,TEXTURE_2D:1,RGBA:2,UNSIGNED_BYTE:3,activeTexture(){},bindTexture(){binds++},texImage2D(){uploads++}};
  const a=new Uint8Array([0,1,2,3]);
  f.uploadTable(2,{},1,1,a,'tabSent');
  f.uploadTable(2,{},1,1,a,'tabSent');
  assert.equal(uploads,1);
  a[1]=7;
  f.uploadTable(2,{},1,1,a,'tabSent');
  assert.equal(uploads,2);
  f.tabSent=null;
  f.uploadTable(2,{},1,1,a,'tabSent');
  assert.equal(uploads,3);
  assert.equal(binds,4);
});
