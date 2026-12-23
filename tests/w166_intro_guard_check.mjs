// W-166: exercise the exact live fallback watchdog closure from app.js, without a GPU.
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const src = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const start = src.indexOf('    const releaseCap = () => {');
const end = src.indexOf('    const late = () => {', start);
assert.ok(start > 0 && end > start);
const code = src.slice(start, end);
function scenario() {
  const timers = [], marks = [], cover = () => {}, globe = { introCover: cover, haloK: 0.3, dirty: false };
  const fcv = { style: { opacity: '0.3' } }, state = { ready: false, veil: null };
  const context = { globe, cover, fcv, state, SURF_CAP: 2000, MARK: n => marks.push(n), veil: k => { state.veil = k; }, surfOk: () => state.ready,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return 1; } };
  runInNewContext('let sAt = null, fb = null, a = 0.3;\n' + code + '\nthis.getState = () => ({sAt, fb, a}); this.setStarted = () => {sAt = 123;};', context);
  return { context, timers, marks, globe, fcv, state, cover };
}
test('pending fields release at independent 2000ms timer without any animation frame', () => {
  const s = scenario(); assert.equal(s.timers.length, 1); assert.equal(s.timers[0].ms, 2000);
  assert.equal(s.timers[0].f(), true); assert.equal(s.globe.introCover, null); assert.equal(s.globe.haloK, null);
  assert.equal(s.state.veil, 1); assert.equal(s.fcv.style.opacity, '0'); assert.equal(s.globe.dirty, true); assert.equal(s.context.getState().fb, -1);
  assert.deepEqual(s.marks, ['surf-cap']); assert.equal(s.timers[0].f(), false); assert.deepEqual(s.marks, ['surf-cap']);
});
test('watchdog cannot replace a ready surface, an active reveal or a newer cover', () => {
  for (const setting of ['ready', 'started', 'replaced']) {
    const s = scenario(); if (setting === 'ready') s.state.ready = true; if (setting === 'started') s.context.setStarted();
    if (setting === 'replaced') s.globe.introCover = () => {};
    const before = s.globe.introCover;
    assert.equal(s.timers[0].f(), false); assert.equal(s.globe.introCover, before); assert.deepEqual(s.marks, []);
    assert.equal(s.state.veil, null); assert.equal(s.fcv.style.opacity, '0.3');
  }
});
