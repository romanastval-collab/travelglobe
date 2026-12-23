// W-166: use the actual curvBack/tweenTo/curvStep functions from app.js, at a delayed frame.
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const src = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const a = src.indexOf('function curvBack() {'), b = src.indexOf('const curvBusy =', a);
assert.ok(a > 0 && b > a);
const code = src.slice(a, b);
function scenario(reduced = false) {
  const globe = {curv:0,dim:1,arcA:0,dirty:false,k:5,focus:'392'};
  let now = 1000;
  const ctx = {globe, band:{k:5}, anim:null, rm:()=>reduced, performance:{now:()=>now++}, eUI:p=>p};
  runInNewContext(code+'\nthis.back=curvBack; this.frame=curvStep; this.getCurv=()=>CURV;', ctx);
  return ctx;
}
test('back animation ends arc and sphere at the same actual frame, even after a stalled interval', () => {
  const s = scenario(); s.back(); const c=s.getCurv();
  const t0 = c.c.t0;
  assert.equal(c.c.dur,420); assert.equal(c.arc.t0+c.arc.dur,t0+c.c.dur);
  s.frame(t0+150); assert.ok(s.globe.curv>0 && s.globe.curv<1); assert.equal(s.globe.arcA,0);
  s.frame(t0+420); assert.equal(s.globe.curv,1); assert.equal(s.globe.dim,0); assert.equal(s.globe.arcA,1);
  assert.equal(c.c,null); assert.equal(c.dim,null); assert.equal(c.arc,null);
});
test('reduced motion still rolls back the sphere immediately', () => {
  const s=scenario(true); s.back(); assert.equal(s.globe.curv,1); assert.equal(s.getCurv().c,null);
  s.frame(1220); assert.equal(s.globe.arcA,1); assert.equal(s.globe.dim,0);
});
