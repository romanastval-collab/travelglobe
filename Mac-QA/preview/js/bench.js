// v238: ?bench=1 — автопилот жестов и счётчик кадров, чтобы снять цифры на iPhone без записи экрана.
// Жесты — настоящие PointerEvent в холст #globe (весь путь rotateBy → щипок → инерция → покой). Кадры считаются по rAF:
// по шагам p50 / p95 / max интервала, число кадров дольше 50 мс и сколько полос текстур записано (window._fields.pumpN).
// v241: + js (p50 и max времени кадра в главном потоке, мс) и gl (из него — поля). Оверлей сверху слева, кнопка «Скопировать» кладёт текст в буфер. Запуск: index.html?bench=1 (заставка пропускается сама).
const STEPS = [
  ['покой k1', 'rest', 700],
  ['вращение k1', 'drag', 1000, { dx: -260, dy: 0 }],
  ['бросок k1', 'fling', 220, { dx: -240, dy: 30 }],
  ['инерция → покой', 'rest', 1600],
  ['щипок 1→4', 'pinch', 900, { f: 4 }],
  ['покой k4', 'rest', 800],
  ['вращение k4', 'drag', 800, { dx: 180, dy: -90 }],
  ['покой', 'rest', 700],
  ['щипок 4→16', 'pinch', 900, { f: 4 }],
  ['покой k16 (блоки)', 'rest', 1200],
  ['щипок 16→60', 'pinch', 900, { f: 3.75 }],
  ['покой k60', 'rest', 1200],
  ['щипок 60→9', 'pinch', 900, { f: 0.15 }],
  ['покой k9', 'rest', 700],
  ['уход в океан k9', 'drag', 1500, { dx: 330, dy: 40 }],
  ['догрузка в покое', 'rest', 1600],
  ['касание без движения k9', 'hold', 600],
  // Б3-4 (v273): кадр шара (c 1) и плоской карты страны (c 0, гашение) на k 1,3 / 3 / 9 / 24 — один и тот же сдвиг пальцем; порог: js p50 карты не хуже шара +10 %
  ['вид k1.3 шар', 'set', 0, { k: 1.3, curv: 1 }], ['сдвиг k1.3 c1', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k1.3 карта', 'set', 0, { k: 1.3, curv: 0 }], ['сдвиг k1.3 c0', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k3 шар', 'set', 0, { k: 3, curv: 1 }], ['сдвиг k3 c1', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k3 карта', 'set', 0, { k: 3, curv: 0 }], ['сдвиг k3 c0', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k9 шар', 'set', 0, { k: 9, curv: 1 }], ['сдвиг k9 c1', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k9 карта', 'set', 0, { k: 9, curv: 0 }], ['сдвиг k9 c0', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k24 шар', 'set', 0, { k: 24, curv: 1 }], ['сдвиг k24 c1', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k24 карта', 'set', 0, { k: 24, curv: 0 }], ['сдвиг k24 c0', 'drag', 700, { dx: 120, dy: 30 }],
  // v28x (Роман 18.12: «Слои — Глобус или Карта»): плоская карта мира (globe.mapMode) — тот же сдвиг на k 1,3 / 3 / 9 / 24 и щипок;
  // порог: кадр p50 и js p50 карты не хуже шара того же k (+10 %)
  ['вид k1.3 мир', 'set', 0, { k: 1.3, curv: 1, map: 1 }], ['сдвиг k1.3 мир', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k3 мир', 'set', 0, { k: 3, curv: 1, map: 1 }], ['сдвиг k3 мир', 'drag', 700, { dx: 120, dy: 30 }],
  ['щипок мир 3→12', 'pinch', 900, { f: 4 }], ['покой мир k12', 'rest', 800],
  ['вид k9 мир', 'set', 0, { k: 9, curv: 1, map: 1 }], ['сдвиг k9 мир', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид k24 мир', 'set', 0, { k: 24, curv: 1, map: 1 }], ['сдвиг k24 мир', 'drag', 700, { dx: 120, dy: 30 }],
  ['вид шар', 'set', 0, { k: 9, curv: 1 }],
  ['конец', 'rest', 500],
];
export function benchStart(api) {
  const { globe, flyTo } = api, cv = document.getElementById('globe');
  const box = document.createElement('div');
  box.id = 'bench'; box.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9999;max-width:92vw;background:rgba(10,12,24,.86);color:#e8e8f4;font:10px/1.3 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:10px;white-space:pre;pointer-events:none';
  document.body.appendChild(box);
  const synth = (type, id, x, y, primary) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, isPrimary: !!primary, pointerType: 'touch', bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  const frames = []; let label = 'старт', raf = 0, lastT = 0, F = window._fields;
  window.__bprof = true;   // v244: render раскладывает время кадра по кускам (globe._pf)
  const tick = (t) => { if (lastT) { const n = globe._nR || 0; frames.push({ dt: t - lastT, s: label, p: F ? F.pumpN || 0 : 0, js: n !== tick.n ? (globe._msR || 0) : 0, gl: n !== tick.n ? (globe._msF || 0) : 0, pf: n !== tick.n ? globe._pf : null }); tick.n = n; } lastT = t; raf = requestAnimationFrame(tick); };   // v241: js — время кадра в главном потоке (render), gl — из него поля (fields.draw); 0 — кадр не рисовался
  const q = (a, p) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
  const report = (final) => {
    const by = new Map(); for (const f of frames) { if (!by.has(f.s)) by.set(f.s, []); by.get(f.s).push(f); }
    const all = frames.map(f => f.dt), lines = [];
    const F2 = window._fields, W = F2 && F2.c ? F2.c.width + '×' + F2.c.height + ' ×' + F2.step : '—';
    lines.push(`Travel Lights v${api.version} · bench · ${innerWidth}×${innerHeight} @${devicePixelRatio} · буфер ${W}${window.__bskip ? ' · без ' + [...window.__bskip].join(',') : ''}`);   // v243: опыты ?skip=
    if (F2) {   // v243: состояние полей — есть ли Worker, сколько блоков в атласах / грузится / с ошибкой, последняя ошибка
      const st = (m) => { let a = 0, l = 0, b = 0; for (const x of m.values()) { if (x.slot != null) a++; else if (x.loading) l++; else if (x.bad) b++; } return `${a}/${l}/${b}`; };
      lines.push(`поля: worker ${F2.wk ? 'да' : F2.wk === null ? 'нет' : '—'} · блоки L1 ${st(F2.blocks || new Map())} L2 ${st(F2.blocks2 || new Map())} (в атласе/грузятся/ошибка) · k ${globe.k.toFixed(1)}${F2.lastErr ? ' · ошибка: ' + F2.lastErr : ''}`);
    }
    lines.push(`всего: ${all.length} кадров, p50 ${q(all, .5).toFixed(1)} p95 ${q(all, .95).toFixed(1)} max ${Math.max(0, ...all).toFixed(0)} мс, >50 мс: ${all.filter(d => d > 50).length}`);
    lines.push('шаг                   кадр  p50   p95   max >50  js jsM  gl пол');
    for (const [s, fs] of by) {
      const d = fs.map(f => f.dt), pump = fs.length > 1 ? fs[fs.length - 1].p - fs[0].p : 0, js = fs.map(f => f.js).filter(x => x > 0), gl = fs.map(f => f.gl).filter(x => x > 0);
      lines.push(`${s.padEnd(21).slice(0, 21)} ${String(fs.length).padStart(4)} ${q(d, .5).toFixed(1).padStart(5)} ${q(d, .95).toFixed(1).padStart(5)} ${Math.max(...d).toFixed(0).padStart(5)} ${String(d.filter(x => x > 50).length).padStart(3)} ${q(js, .5).toFixed(0).padStart(3)} ${Math.max(0, ...js).toFixed(0).padStart(3)} ${q(gl, .5).toFixed(0).padStart(3)} ${String(pump).padStart(3)}`);
    }
    if (!final) lines.push(`… идёт: ${label}`);
    // v244: самые долгие кадры JS по шагам (> 8 мс) — из чего они состояли
    const peaks = [];
    for (const [s, fs] of by) { let m = null; for (const f of fs) if (f.js > 8 && (!m || f.js > m.js)) m = f; if (m && m.pf) peaks.push(`${s}: ${m.js.toFixed(0)} мс = ` + Object.entries(m.pf).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); }
    if (peaks.length) { lines.push('пики js (из чего):'); for (const p of peaks) lines.push('  ' + p); }
    const txt = lines.join('\n'); box.textContent = txt;
    if (final) {
      const b = document.createElement('button'); b.textContent = 'Скопировать'; b.style.cssText = 'margin-top:8px;font:600 13px system-ui;padding:8px 14px;border-radius:9px;border:0;background:#7650D9;color:#fff;pointer-events:auto';
      b.onclick = () => { const done = () => { b.textContent = 'Скопировано'; }; const sel = () => { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch { } ta.remove(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, sel); else sel(); };
      box.appendChild(document.createTextNode('\n')); box.appendChild(b);
      const c = document.createElement('button'); c.textContent = 'Закрыть'; c.style.cssText = b.style.cssText + ';background:#444;margin-left:8px'; c.onclick = () => box.remove(); box.appendChild(c);
      window._benchResult = { text: txt, frames };
    }
    return txt;
  };
  const cx = () => globe.cx, cy = () => globe.cy;
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(r));
  // палец ведём по кадрам rAF (как настоящий жест: одно событие на кадр)
  const drag = async (dur, dx, dy, release) => {
    const x0 = cx() - dx / 2, y0 = cy() - dy / 2 + 20, t0 = performance.now(); synth('pointerdown', 7, x0, y0, true);
    for (;;) { const t = await frame(); const p = Math.min(1, (t - t0) / dur); synth('pointermove', 7, x0 + dx * p, y0 + dy * p, true); if (p >= 1) break; }
    if (!release) await frame();
    synth('pointerup', 7, x0 + dx, y0 + dy, true);
  };
  const pinch = async (dur, f) => {
    const d0 = f > 1 ? 40 : 160, d1 = d0 * f, x = cx(), y = cy(), t0 = performance.now();
    synth('pointerdown', 11, x - d0, y, true); synth('pointerdown', 12, x + d0, y, false);
    for (;;) { const t = await frame(); const p = Math.min(1, (t - t0) / dur), d = d0 * Math.pow(d1 / d0, p); synth('pointermove', 11, x - d, y, true); synth('pointermove', 12, x + d, y, false); if (p >= 1) break; }
    await frame(); synth('pointerup', 11, x - d1, y, true); synth('pointerup', 12, x + d1, y, false);
  };
  const hold = async (dur) => { const x = cx(), y = cy() + 40; synth('pointerdown', 7, x, y, true); await frame(); synth('pointermove', 7, x + 1, y, true); await wait(dur); synth('pointerup', 7, x + 1, y, true); };
  const run = async () => {
    // ждём поля и заставку, ставим камеру на Европу k1 без анимации
    for (let i = 0; i < 300 && !(window._fields && window._fields.ready && !document.body.classList.contains('intro')); i++) await wait(100);
    F = window._fields; api.quiet(); globe.mapMode = false; flyTo(10, 45, 1, 1); await wait(900);   // v28x: первые шаги — шар
    raf = requestAnimationFrame(tick); lastT = 0;
    for (const [name, kind, dur, o] of STEPS) {
      label = name; report(false);
      if (kind === 'rest') await wait(dur);
      else if (kind === 'drag') await drag(dur, o.dx, o.dy, false);
      else if (kind === 'fling') await drag(dur, o.dx, o.dy, true);
      else if (kind === 'pinch') await pinch(dur, o.f);
      else if (kind === 'hold') await hold(dur);
      else if (kind === 'set') { api.quiet(); globe.mapMode = !!o.map; flyTo(10, 45, o.k, 1); await wait(300); globe.curv = o.curv; globe.dim = o.curv < 1 ? 1 : 0; globe.focus = o.curv < 1 ? '380' : null; globe.dirty = true; await wait(600); }   // Б3-4: камера Европа, кривизна и гашение (Италия — «открытая») без твинов
    }
    cancelAnimationFrame(raf); report(true);
  };
  run().catch(e => { box.textContent = 'bench: ошибка ' + e; });
}
