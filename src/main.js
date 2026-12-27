function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const app = new TrustNothingApp();
  app.mount(root);
  window.__TRUST_NOTHING__ = app;
  if(new URLSearchParams(location.search).get('play')==='kiln'&&!location.hash&&!app.mp.isConnected())app.startLevel(0,'kiln');
  if (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
