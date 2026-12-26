// Pick the empty-profile title before the first paint. No alternate globe.
(() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('hold') || q.has('at') || (q.has('intro') && q.get('intro') !== 'O') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        sessionStorage.getItem('world-theme-reload') ||
        JSON.parse(localStorage.getItem('moy-globus-data-v1') || '{}').countries?.length) return;
    document.documentElement.classList.add('still388');
  } catch { /* Leave the regular boot path intact if storage is unavailable. */ }
})();
