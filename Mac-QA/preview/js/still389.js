// Pick the empty-profile title before the first paint. No alternate globe.
(() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('hold') || q.has('at') || (q.has('intro') && q.get('intro') !== 'O') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        sessionStorage.getItem('world-theme-reload') ||
        JSON.parse(localStorage.getItem('moy-globus-data-v1') || '{}').countries?.length) return;
    if(window.orbitIsolated && ['80','88'].includes(q.get('width')))
      document.documentElement.style.setProperty('--tl-title',q.get('width')+'vw');
    document.documentElement.classList.add('still389');
  } catch { /* Leave the regular boot path intact if storage is unavailable. */ }
})();
