// v232 (S-036, прототип r20): связи модулей js/*.js — каждое импортируемое имя есть среди export целевого модуля, каждый
// импортируемый файл (в том числе import('./x.js') и import X from) существует. Ловит «вечную заставку» от опечатки в импорте или
// от убранного export, на которые node --check отвечает «ok». Без браузера, <1 с. Запуск: node tests/imports_check.mjs [корень]
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2] || '.'; let bad = 0;
const exportsOf = (src) => { const s = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) s.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/).pop(); if (n) s.add(n); }
  if (/export\s+default/.test(src)) s.add('default'); return s; };
for (const f of fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"](\.\/[^'"]+)['"]/g)) {
    const tgt = path.join(root, 'js', m[2]); if (!fs.existsSync(tgt)) { bad++; console.log('FAIL', f, 'нет файла', m[2]); continue; }
    const ex = exportsOf(fs.readFileSync(tgt, 'utf8'));
    for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/)[0].trim(); if (n && !ex.has(n)) { bad++; console.log('FAIL', f, '→', m[2], 'нет export', n); } }
  }
  // import X from './x.js', import * as X from …, import './x.js', import('./x.js') — файл должен существовать
  for (const m of src.matchAll(/(?:import\s+(?:[\w$*][^'"{}]*?\s+from\s+)?|import\s*\(\s*)['"](\.\/[^'"]+)['"]/g))
    if (!fs.existsSync(path.join(root, 'js', m[1]))) { bad++; console.log('FAIL', f, 'нет файла', m[1]); }
  for (const m of src.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from\s*['"](\.\/[^'"]+)['"]/g)) {
    const tgt = path.join(root, 'js', m[2]);
    if (fs.existsSync(tgt) && !exportsOf(fs.readFileSync(tgt, 'utf8')).has('default')) { bad++; console.log('FAIL', f, '→', m[2], 'нет export default'); }
  }
}
console.log(bad ? `imports: ${bad} ошибок` : 'ok imports'); process.exit(bad ? 1 : 0);
