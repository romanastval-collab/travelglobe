// v158: перезапуск после смены темы (app.js themeReload) — до первого кадра: заставка без «World» и цветом новой темы
try {
  if (sessionStorage.getItem('world-theme-reload')) {
    const t = localStorage.getItem('world-theme'), L = false && (t === 'light' || (t === 'auto' && matchMedia('(prefers-color-scheme: light)').matches));
    document.documentElement.classList.add('reload', L ? 'reload-light' : 'reload-dark');
  }
} catch (e) { }
