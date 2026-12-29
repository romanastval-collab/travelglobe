// M17: аппаратный замер старта и вращения в установленном Chrome. Без зависимостей (Node 22+), сайт отдаёт сам с 127.0.0.1.
// node tests/hw_frames.mjs --out=папка --reps=4 main=/путь rc1=/путь new=/путь new2=/путь   (одна сборка под двумя именами — контроль A/A)
// Порядок сборок меняется от круга к кругу. Каждый замер — новый профиль: холодный старт, затем тёплый (сеть и кэш sw).
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { tmpdir, cpus, platform, release } from 'node:os';
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const builds = process.argv.slice(2).filter(a => !a.startsWith('--')).map(a => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; });
const REPS = +(opt.reps || 4), OUT = opt.out || 'hw-out', DPR = +(opt.dpr || 3); mkdirSync(OUT, { recursive: true });
const CHROME = opt.chrome || process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(existsSync);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const serve = (dir) => new Promise(res => { const s = createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; const f = join(dir, p);
  if (!existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(f)); });
  s.listen(0, '127.0.0.1', () => res(s)); });
const INIT = `window.__T=[];(function f(t){__T.push(t);requestAnimationFrame(f)})(performance.now());`;
const STATE = `(()=>{const m={};for(const e of performance.getEntriesByType('mark'))if(e.name[0]==='w')m[e.name]=Math.round(e.startTime);
const F=window._fields,g=F&&F.gl,x=g&&g.getExtension('WEBGL_debug_renderer_info');
return{fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,marks:m,gpu:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):null,step:F?.step,buf:F?.c?[F.c.width,F.c.height]:null,ice:F?.iceOn,relief:!!F?.tHL,splash:!!document.getElementById('splash'),T:__T}})()`;
// память всего дерева процессов этого Chrome, МиБ
const rss = (root) => { const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,rss='], { encoding: 'utf8' }).trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
  const own = new Set([root]); for (let n = 0; n !== own.size;) { n = own.size; for (const [p, pp] of rows) if (own.has(pp)) own.add(p); }
  return Math.round(rows.filter(r => own.has(r[0])).reduce((a, r) => a + r[2], 0) / 1024); };
const stat = (T, from, to) => { const d = []; for (let i = 1; i < T.length; i++) if (T[i] > from && T[i] <= to) d.push(T[i] - T[i - 1]); if (!d.length) return null; const s = [...d].sort((a, b) => a - b), q = (p) => +s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)].toFixed(1);
  return { n: d.length, fps: +(1000 * d.length / d.reduce((a, b) => a + b, 0)).toFixed(1), p50: q(.5), p95: q(.95), p99: q(.99), max: q(1), over25: d.filter(x => x > 25).length }; };
async function one(name, dir, rep) {
  const srv = await serve(dir), url = `http://127.0.0.1:${srv.address().port}/`, prof = mkdtempSync(join(tmpdir(), 'tl-hw-'));
  const ch = spawn(CHROME, [`--user-data-dir=${prof}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=500,1000', ...(opt.headless ? ['--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : []), 'about:blank'], { stdio: 'ignore' });
  const out = [];
  try {
    const pf = join(prof, 'DevToolsActivePort'); for (let i = 0; i < 100 && !existsSync(pf); i++) await sleep(100); await sleep(300);
    const port = readFileSync(pf, 'utf8').split('\n')[0], tg = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(tg.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const wait = new Map(), errs = []; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const cdp = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expression) => (await cdp('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: DPR, mobile: true }); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
    for (const visit of ['cold', 'warm']) {
      const t0 = Date.now(), mem = {}; await cdp('Page.navigate', { url });
      for (const at of [1000, 2000, 4000, 6000]) { await sleep(Math.max(0, at - (Date.now() - t0))); mem[at] = rss(ch.pid); }
      const a = await ev(STATE); if (!a) { out.push({ name, rep, visit, error: 'нет ответа страницы' }); continue; }
      // вращение: палец туда и обратно 2,4 с
      const r0 = await ev('performance.now()'); await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300 }] });
      for (let i = 0; i < 150; i++) { await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200 + 110 * Math.sin(i / 12), y: 300 }] }); await sleep(12); }
      await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); const r1 = await ev('performance.now()');
      const b = await ev(STATE), end = a.marks['w-end']; const shot = (await cdp('Page.captureScreenshot', { format: 'png' })).result?.data;
      if (shot && rep === 0) writeFileSync(join(OUT, `${name}-${visit}.png`), Buffer.from(shot, 'base64'));
      const { T: Ta, ...rest } = a, T = b.T.map(x => +x.toFixed(1));
      out.push({ name, rep, visit, ...rest, stepAfter: b.step, bufAfter: b.buf, mem, errs: [...errs], first1000: stat(T, 0, 1000), start: stat(T, 0, end || 4000), reveal: stat(T, a.marks['w-reveal'] || 1300, end || 4000), after: stat(T, (end || 4000), (end || 4000) + 1500), rotate: stat(T, r0 + 100, r1), T });
      errs.length = 0; await cdp('Page.navigate', { url: 'about:blank' }); await sleep(300);
    }
    ws.close();
  } catch (e) { out.push({ name, rep, error: String(e) }); }
  finally { ch.kill(); await new Promise(r => { ch.once('exit', r); setTimeout(r, 3000); }); srv.closeAllConnections?.(); srv.close(); try { rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { } }
  return out;
}
const runs = []; const save = () => writeFileSync(join(OUT, 'raw.json'), JSON.stringify({ at: new Date().toISOString(), cpu: cpus()[0]?.model, os: platform() + ' ' + release(), chrome: CHROME, dpr: DPR, builds, runs }));
for (let r = 0; r < REPS; r++) { const o = builds.map((_, i) => builds[(i + r) % builds.length]); if (r % 2) o.reverse(); for (const [n, d] of o) { runs.push(...await one(n, d, r)); save(); } }
const med = (a) => { a = a.filter(x => Number.isFinite(x)).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, rng = (a) => { a = a.filter(Number.isFinite); return a.length ? `${med(a)} [${Math.min(...a)}–${Math.max(...a)}]` : '—'; };
console.log('GPU:', runs.find(r => r.gpu)?.gpu, '| ошибок:', runs.filter(r => r.error || r.errs?.length).length);
for (const visit of ['cold', 'warm']) for (const [n] of builds) { const q = runs.filter(r => r.name === n && r.visit === visit && !r.error), f = (g) => rng(q.map(g));
  console.log(`${visit} ${n}: конец−FCP ${f(r => Math.round(r.marks['w-end'] - r.fcp))} | готов ${f(r => r.marks['w-hl'])} | разрыв 0–1 с ${f(r => r.first1000?.max)} | раскрытие max ${f(r => r.reveal?.max)} | вращение fps ${f(r => r.rotate?.fps)} p99 ${f(r => r.rotate?.p99)} | память 1с ${f(r => r.mem[1000])} 2с ${f(r => r.mem[2000])} 4с ${f(r => r.mem[4000])} 6с ${f(r => r.mem[6000])} | шаг ${[...new Set(q.map(r => r.stepAfter))]} буфер ${[...new Set(q.map(r => r.bufAfter?.join('×')))]}`); }
process.exit(0);
