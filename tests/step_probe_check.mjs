// M17: ступень разрешения падает только от настоящей перегрузки шейдера. node tests/step_probe_check.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const a = src.indexOf('const GSTEPS ='), b = src.indexOf('window._stepProbe = stepProbe;', a);
if (a < 0 || b < 0) throw new Error('код замера не найден');
// cost(step) — время кадра шейдера, hz — ритм экрана, idle — пустых тиков до движения, gap — рисовать каждый gap-й тик
function sim({ hz, cost, idle = 40, frames = 900, gap = 1 }) {
  const window = { _fields: { ready: true, step: 1, jobs: [], pumped: 0, setStep(s) { this.step = s; } } };
  const { stepTick, stepProbe } = new Function('window', src.slice(a, b) + ';return {stepTick,stepProbe}')(window);
  const v = 1000 / hz; let t = 1000, seen = [1];
  for (let i = 0; i < idle; i++) { t += v; stepTick(t, false); }
  for (let i = 0; i < frames; i++) {
    const drew = i % gap === 0;
    t += drew ? Math.max(1, Math.ceil(cost(window._fields.step) / v - 1e-6)) * v : v;
    stepTick(t, drew); if (drew) stepProbe(t, true);
    if (seen.at(-1) !== window._fields.step) seen.push(window._fields.step);
  }
  return { step: window._fields.step, seen: seen.join('→') };
}
const px = (ms) => (s) => ms * s * s;   // время пропорционально числу точек
const cases = [
  ['60 Гц, быстро', { hz: 60, cost: px(6) }, 1],
  ['120 Гц, быстро', { hz: 120, cost: px(6) }, 1],
  ['энергосбережение 30 Гц', { hz: 30, cost: px(6) }, 1],
  ['30 Гц, замера покоя не было', { hz: 30, cost: px(6), idle: 0 }, 1],
  ['рисуется каждый второй тик', { hz: 60, cost: px(6), gap: 2 }, 1],
  ['перегрузка: 20 мс на кадр → ×0,83', { hz: 60, cost: px(20) }, .83],
  ['перегрузка: 33 мс → ×0,67', { hz: 60, cost: px(33) }, .67],
  ['перегрузка: 60 мс → ×0,5', { hz: 60, cost: px(60) }, .5],
  ['30 Гц и перегрузка 60 мс', { hz: 30, cost: px(60) }, .67],
  ['тормозит не шейдер (40 мс всегда)', { hz: 60, cost: () => 40 }, 1],
];
let bad = 0;
for (const [n, o, want] of cases) { const r = sim(o), ok = r.step === want; if (!ok) bad++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${n}: ${r.seen}${ok ? '' : ` (ждали ${want})`}`); }
console.log('ИТОГ:', bad ? `FAIL ${bad}` : 'PASS'); process.exit(bad ? 1 : 0);
