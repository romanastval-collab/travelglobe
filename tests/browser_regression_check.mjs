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
