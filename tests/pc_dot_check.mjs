// W-201: regression for selected-place canvas, independent of browser/network.
// Run: node --test tests/pc_dot_check.mjs
// Execute the actual card functions from app.js (without booting the app),
// and import the actual pin, flag and theme modules. Canvas/Image are controlled doubles.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const body = name => {
  const start = app.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name);
  return app.slice(start, app.indexOf('\n}\n', start) + 2);
};
const pending = new Map();
class ControlledImage {
  set src(url) { this.url = url; pending.set(url, this); }
  decode() { return Promise.resolve(); }
}
class Canvas {
  constructor() {
    this.style = {};
    this.draws = 0;
    this.gradient = [];
    this.source = null;
    this.calls = [];
    let transform = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    const c = this;
    this.ctx = {
      globalAlpha: 1, imageSmoothingQuality: 'low',
      setTransform(a,b,c,d,e,f) { transform = { a,b,c,d,e,f }; },
      getTransform() { return transform; },
      clearRect() { c.draws++; c.source = null; c.gradient = []; c.calls = []; },
      createRadialGradient() { return { addColorStop(...stop) { c.gradient.push(stop); } }; },
      drawImage(source) { c.source = source instanceof ControlledImage ? source.url : source.source; c.calls.push('image'); },
      fillText() { c.source = 'emoji'; },
      getImageData(w, h, width, height) { return { data: new Uint8ClampedArray(width * height * 4).fill(255) }; },
      save() {}, restore() {}, beginPath() {}, clip() {}, closePath() {},
      arc() { c.calls.push('arc'); }, ellipse() {}, moveTo() {}, lineTo() { c.calls.push('line'); },
      fill(p) { if (p) c.calls.push('path'); }, stroke() {},
    };
  }
  getContext() { return this.ctx; }
}
globalThis.Image = ControlledImage;
globalThis.Path2D = class { moveTo() {} bezierCurveTo() {} arc() {} closePath() {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
const el = { dataset: {}, style: { setProperty() {} }, setAttribute() {}, getAttribute() { return null; }, classList: { toggle() {}, add() {}, remove() {} } };
globalThis.document = { querySelector: () => null, documentElement: el, head: el, body: el, getElementById: () => null, createElement: tag => { assert.equal(tag, 'canvas'); return new Canvas(); } };
globalThis.window = globalThis;
const theme = await import('../js/theme.js');
const { applyPass } = await import('../js/pass.js');
const pins = await import('../js/globe.js');
const { T: TH, setLook } = theme;
const look = patch => { setLook(patch, { save: false }); applyPass(); };
const flagPath = iso => pins.flagUrl(iso, '1x1');
async function load(iso) {
  const im = pending.get(flagPath(iso));
  assert.ok(im, 'a flag request must exist for ' + iso);
  im.onload();
  await new Promise(resolve => setImmediate(resolve));
}
const place = (iso2, name = 'Victoria', lon = 1) => ({ c: { iso2 }, x: { name, lon, lat: 2 } });
function fixture(shape = 'flag', iso = 'CA') {
  look({ shape, accent: 'violet', pin: 'light', pinSize: 'm' });
  const dot = new Canvas(), PC = { dot, el: { style: {} }, dim: { style: {} }, open: true, best: place(iso) };
  const globe = { project: (lon, lat) => ({ x: 100 + lon, y: 120 + lat, visible: true }) };
  const ctx = { PC, globe, TH, ...pins, devicePixelRatio: 3, URLSearchParams, location: { search: '' }, window: {}, document, rm: () => false, wakeLoop() {} };
  const sel = app.match(/^const PC_SEL = .*$/m)?.[0];
  assert.ok(sel);
  const api = runInNewContext([sel, body('pcDot'), body('pcDotDraw'), body('closePlaceCard'), '({pcDot, closePlaceCard})'].join('\n'), ctx);
  return { PC, dot, ctx, ...api };
}

test('same name in two countries while card is open: correct flag raster and position', async () => {
  const f = fixture('flag', 'CA');
  // Preload both countries so this test isolates the ISO collision.
  for (const iso of ['CA', 'SC']) { pins.flagCircle(new Canvas().ctx, iso, 10, 10, 8); await load(iso); }
  f.pcDot();
  assert.equal(f.dot.source, flagPath('CA'));
  const count = f.dot.draws, key = f.PC.dotKey, transform = f.dot.style.transform;
  f.PC.best = place('SC', 'Victoria', 9);
  f.pcDot();
  assert.notEqual(f.PC.dotKey, key);
  assert.equal(f.dot.draws, count + 1);
  assert.notEqual(f.dot.style.transform, transform);
  assert.equal(f.dot.source, flagPath('SC'));
  f.pcDot(); assert.equal(f.dot.draws, count + 1);
});

test('changing accent updates the exact 3C halo while the card stays open', () => {
  const f = fixture('circle');
  f.pcDot(); const before = f.dot.draws, old = f.dot.gradient[0][1];
  look({ accent: 'coral' });
  f.pcDot();
  assert.equal(f.dot.draws, before + 1);
  assert.notEqual(f.dot.gradient[0][1], old);
  assert.deepEqual(f.dot.gradient, [[0, TH.globe.scheme.ownA + 'CC'], [0.55, TH.globe.scheme.ownA + '55'], [1, TH.globe.scheme.ownA + '00']]);
});

test('close clears the cache; reopening the identical place redraws once', () => {
  const f = fixture('pin');
  f.pcDot(); const before = f.dot.draws;
  f.closePlaceCard();
  assert.equal(f.dot.style.opacity, '0');
  assert.equal(f.PC.dotKey, null);
  f.PC.open = true; f.pcDot(); f.pcDot();
  assert.equal(f.dot.draws, before + 1);
});

test('delayed flag replaces emoji fallback on next render, without repeated redraws', async () => {
  const f = fixture('flag', 'NZ');
  f.pcDot(); assert.equal(f.dot.source, 'emoji');
  const before = f.dot.draws;
  f.pcDot(); assert.equal(f.dot.draws, before);
  await load('NZ'); f.pcDot();
  assert.equal(f.dot.source, flagPath('NZ'));
  assert.equal(f.dot.draws, before + 1);
  f.pcDot(); assert.equal(f.dot.draws, before + 1);
});

test('late flag for previous city does not overwrite or redraw current city; failure keeps fallback', async () => {
  const f = fixture('flag', 'GB');
  f.pcDot(); f.PC.best = place('FR', 'Paris'); f.pcDot();
  const before = f.dot.draws;
  await load('GB'); f.pcDot();
  assert.equal(f.dot.draws, before);
  assert.equal(f.dot.source, 'emoji');
  pending.get(flagPath('FR')).onerror(); f.pcDot(); f.pcDot();
  assert.equal(f.dot.draws, before);
  assert.equal(f.dot.source, 'emoji');
});

test('all four approved shapes keep 3C, and unchanged frames reuse the canvas', async () => {
  assert.deepEqual(theme.SHAPES.map(s => s[0]), ['circle', 'drop', 'pin', 'flag']);
  for (const shape of ['circle', 'drop', 'pin', 'flag']) {
    const f = fixture(shape, 'JP');
    if (shape === 'flag') { pins.flagCircle(new Canvas().ctx, 'JP', 10, 10, 8); await load('JP'); }
    f.pcDot();
    if (shape === 'flag') { assert.equal(f.dot.source, flagPath('JP')); }
    else if (shape === 'drop') assert.ok(f.dot.calls.includes('path'));
    else if (shape === 'pin') assert.ok(f.dot.calls.includes('line'));
    else { assert.ok(f.dot.calls.includes('arc')); assert.equal(f.dot.source, null); }
    assert.deepEqual(f.dot.gradient, [[0, TH.globe.scheme.ownA + 'CC'], [0.55, TH.globe.scheme.ownA + '55'], [1, TH.globe.scheme.ownA + '00']]);
    const before = f.dot.draws;
    f.PC.best.x.lon += 10;
    f.pcDot(); f.pcDot();
    assert.equal(f.dot.draws, before);
  }
});

test('pin size, color, effective theme tokens and DPR invalidate the raster', () => {
  const f = fixture('drop');
  f.pcDot();
  for (const change of [
    () => look({ pinSize: 'l' }),
    () => look({ pin: 'coral' }),
    // Light mode is disabled in v375; simulate a changed effective edge token.
    () => { TH.globe.pinEdge = '#FFFFFF'; },
    () => { f.ctx.devicePixelRatio = 2; },
  ]) {
    const before = f.dot.draws; change(); f.pcDot();
    assert.equal(f.dot.draws, before + 1);
  }
  assert.equal(f.dot.width, 240);
  look({ pin: 'light' });
});

test('flag arriving after close stays hidden; reopening uses the ready raster', async () => {
  const f = fixture('flag', 'US');
  f.pcDot(); assert.equal(f.dot.source, 'emoji');
  f.closePlaceCard();
  await load('US');
  const before = f.dot.draws;
  f.pcDot();
  assert.equal(f.dot.style.opacity, '0');
  assert.equal(f.dot.draws, before);
  f.PC.open = true; f.pcDot();
  assert.equal(f.dot.source, flagPath('US'));
  assert.equal(f.dot.style.opacity, '1');
  f.pcDot(); assert.equal(f.dot.draws, before + 1);
});
