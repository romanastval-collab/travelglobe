// v158: перезапуск после смены темы (app.js themeReload) — до первого кадра: заставка без «World» и цветом новой темы
try {
  if (sessionStorage.getItem('world-theme-reload')) {
    const t = localStorage.getItem('world-theme'), L = false && (t === 'light' || (t === 'auto' && matchMedia('(prefers-color-scheme: light)').matches));
    document.documentElement.classList.add('reload', L ? 'reload-light' : 'reload-dark');
  }
} catch (e) { }
// v354 (Роман 20.12: «удалить старую заставку»): точка дома на первом кадре заставки (html.sh-home, ключ world-splash-home) была только
// у прежней «От дома» — удалена вместе с ней; у Orbit дом появляется на растущем шаре
// v232 (S-034; Роман, В6 А): «сторож» заставки. Если за 10 с приложение не сообщило, что запустилось (window.worldUp из js/app.js),
// на заставке — «World не запустился» и две кнопки: «Сохранить данные» (файл с данными из памяти телефона — тот же JSON, что
// хранит World; его принимает «Настройки → Данные → Восстановить из копии») и «Сбросить кэш и перезапустить» (удаляет кэш
// приложения и его service worker; данные в localStorage и фото не трогает). Без inline-стилей и скриптов (CSP): вид — css/app.css (.wd)
(() => {
  const DATA_KEY = 'moy-globus-data-v1', WAIT = 10000;
  let box = null, tm = 0, note = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const say = (t) => { if (note) note.textContent = t; };
  const save = async () => {
    let raw = null;
    try { raw = localStorage.getItem(DATA_KEY); } catch (e) { }
    if (!raw) { say('В памяти телефона нет данных Travel Lights'); return; }
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const fn = `travel-lights-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-spasenie.json`;
    const blob = new Blob([raw], { type: 'application/json' });
    try {
      const f = new File([blob], fn, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); say('Файл сохранён. Теперь можно сбросить кэш'); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const u = URL.createObjectURL(blob), a = el('a');
    a.href = u; a.download = fn; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    say(`Файл ${fn} — в «Загрузках». Теперь можно сбросить кэш`);
  };
  const reset = async () => {
    say('Сбрасываем кэш…');
    try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) { }
    try { if (navigator.serviceWorker) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } } catch (e) { }
    location.reload();
  };
  const show = () => {
    if (box || window.worldStarted) return;
    if (!document.body) { tm = setTimeout(show, 500); return; }
    box = el('div', 'wd');
    const t = el('div', 'wd-t', 'Travel Lights не запустилось');
    const s = el('div', 'wd-s', 'Ваши страны и города на месте. Сначала сохраните их файлом, потом сбросьте кэш — данные он не удаляет.');
    const b1 = el('button', 'wd-b wd-save', 'Сохранить данные'), b2 = el('button', 'wd-b wd-reset', 'Сбросить кэш и перезапустить');
    b1.type = b2.type = 'button'; b1.addEventListener('click', save); b2.addEventListener('click', reset);
    note = el('div', 'wd-n');
    box.append(t, s, b1, b2, note);
    document.body.append(box);
  };
  // js/app.js: запустился — сторож снимается (и его окно, если уже показано); boot упал — окно сразу
  window.worldUp = () => { window.worldStarted = true; clearTimeout(tm); if (box) box.remove(); box = null; };
  window.worldFail = () => { clearTimeout(tm); window.worldStarted = false; show(); };
  // v283 (QA ночи 18.12): после обновления в той же вкладке Safari может собрать смешанный набор модулей (app.js новый, globe.js
  // старый из памяти) — SyntaxError «Importing binding name … is not found» и окно «не запустился». Такой сбой лечится одним
  // перезапуском: делаем его сами, один раз за сессию; если не помогло — обычное окно
  window.addEventListener('error', (e) => {
    const m = String((e && e.message) || (e && e.error && e.error.message) || '');
    if (!/Importing binding name|does not provide an export|import.*not found/i.test(m)) return;
    try { if (sessionStorage.getItem('world-modfix')) return; sessionStorage.setItem('world-modfix', '1'); } catch (err) { return; }
    clearTimeout(tm); location.reload();
  });
  tm = setTimeout(show, WAIT);
})();

// Orbit: start paint with dawn.css, enable the rest as one layout.
window.dawnStyle = Promise.all(Array.from(document.querySelectorAll('link[data-layer]'), link =>
  new Promise((resolve, reject) => {
    link.addEventListener('load', resolve, {once:true});
    link.addEventListener('error', () => reject(new Error(link.href)), {once:true});
    link.media = 'all';
    if (link.sheet) resolve();
  })
)).then(() => document.body.classList.add('layers-ready'));
