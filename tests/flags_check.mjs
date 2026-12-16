// v233: флаги (набор flag-icons как у Codex). Для каждой страны data/catalog.json есть ОБА файла: img/flags-svg/4x3 (списки)
// и img/flags-svg/1x1 (пины) — .webp у флагов из FLAG_RASTER, иначе .svg; список FLAG_RASTER и коды FLAG_CODES в sw.js совпадают
// с js/globe.js и каталогом; лишних файлов нет; SVG — с width/height (Safari рисует их в холст) и без внешних ссылок; webp — 192 px.
// Без браузера, <1 с. Запуск: node tests/flags_check.mjs [корень]
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2] || '.'; let bad = 0;
const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const set = (src, re, what) => { const m = src.match(re); if (!m) { fail('нет списка', what); return new Set(); } return new Set(m[1].split(' ')); };
const eq = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
const codes = new Set(JSON.parse(rd('data/catalog.json')).catalog.map(c => c[0].toLowerCase()));
const gR = set(rd('js/globe.js'), /export const FLAG_RASTER = new Set\('([a-z ]+)'/, 'FLAG_RASTER в js/globe.js');
const sw = rd('sw.js'), sR = set(sw, /const FLAG_RASTER = new Set\('([a-z ]+)'/, 'FLAG_RASTER в sw.js'), sC = set(sw, /const FLAG_CODES = '([a-z ]+)'/, 'FLAG_CODES в sw.js');
if (!eq(gR, sR)) fail('FLAG_RASTER в js/globe.js и sw.js разные');
if (!eq(codes, sC)) fail('FLAG_CODES в sw.js не совпадают с каталогом:', [...codes].filter(c => !sC.has(c)), [...sC].filter(c => !codes.has(c)));
let n = 0, bytes = 0;
for (const d of ['4x3', '1x1']) {
  const dir = path.join(root, 'img/flags-svg', d), want = new Set();
  for (const k of codes) {
    const f = `${k}.${gR.has(k) ? 'webp' : 'svg'}`; want.add(f);
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) { fail(`нет флага img/flags-svg/${d}/${f}`); continue; }
    const b = fs.readFileSync(p); bytes += b.length; n++;
    if (f.endsWith('.svg')) {
      const s = b.toString('utf8'), head = s.slice(0, s.indexOf('>') + 1);
      if (!/^<svg [^>]*width="\d+" height="\d+" viewBox="0 0 \d+ \d+"/.test(head)) fail(`${d}/${f}: нет width/height/viewBox`, head.slice(0, 120));
      if (/(href|src)="(https?:|\/\/)/.test(s)) fail(`${d}/${f}: внешняя ссылка`);
      if (b.length > 8000) fail(`${d}/${f}: ${b.length} байт — тяжёлый SVG, его место в FLAG_RASTER (webp)`);
    } else if (b.toString('latin1', 8, 12) !== 'WEBP') fail(`${d}/${f}: не webp`);
  }
  for (const f of fs.readdirSync(dir)) if (!want.has(f)) fail(`лишний файл img/flags-svg/${d}/${f}`);
}
if (!fs.existsSync(path.join(root, 'img/flags-svg/LICENSE'))) fail('нет img/flags-svg/LICENSE (MIT flag-icons)');
for (const old of ['img/flags', 'img/flags-1x1']) if (fs.existsSync(path.join(root, old)) && fs.readdirSync(path.join(root, old)).some(f => f.endsWith('.webp'))) fail(`${old} — старый набор флагов остался`);
console.log(bad ? `flags: ${bad} ошибок` : `ok flags (${codes.size} стран, ${n} файлов, ${(bytes / 1024).toFixed(0)} КБ)`); process.exit(bad ? 1 : 0);
