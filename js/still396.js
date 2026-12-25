// Pick the same static reveal before paint for every travel history.
(() => {
  const q = new URLSearchParams(location.search);
  if(q.has('hold') || q.has('at') || (q.get('intro') && q.get('intro')!=='O') ||
     matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { if(sessionStorage.getItem('world-theme-reload')) return; } catch {}
  document.documentElement.classList.add('still388');
})();
