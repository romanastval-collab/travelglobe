// v232 (S-036): набор офлайн-кэша sw.js полный и настоящий. Ошибка здесь = у пользователя без сети (или после обновления) не
// откроется файл, которого нет в кэше своей версии. Проверяет: (1) каждый js/css, на который ссылается index.html (script src,
// link stylesheet, modulepreload), есть в SHELL; (2) каждый js/*.js и css/*.css репозитория есть в SHELL; (3) каждый файл из SHELL,
// MEDIA_SHELL и MEDIA_LAZY существует. Без браузера, <1 с. Запуск: node tests/shell_check.mjs [корень]
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2] || '.'; let bad = 0;
const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const list = (name) => { const m = sw.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`)); if (!m) { fail('sw.js: нет списка', name); return []; } return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); };
const SHELL = list('SHELL'), MEDIA = [...list('MEDIA_SHELL'), ...list('MEDIA_LAZY')];
const inShell = new Set(SHELL);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const refs = [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+\.(?:js|css))"/g)].map(m => m[1]);
if (!refs.length) fail('index.html: не нашлось ни одного js/css');
for (const r of refs) if (!inShell.has(r)) fail('index.html ссылается на', r, '— его нет в SHELL sw.js');
for (const d of ['js', 'css']) for (const f of fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.' + d))) if (!inShell.has(`${d}/${f}`)) fail(`${d}/${f} нет в SHELL sw.js`);
for (const u of [...SHELL, ...MEDIA]) { if (u === './') continue; if (!fs.existsSync(path.join(root, u))) fail('sw.js: в списке есть', u, '— такого файла нет'); }
console.log(bad ? `shell: ${bad} ошибок` : `ok shell (${SHELL.length} файлов набора, ${refs.length} ссылок index.html)`); process.exit(bad ? 1 : 0);
