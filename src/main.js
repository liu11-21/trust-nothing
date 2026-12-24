function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const app = new TrustNothingApp();
  app.mount(root);
  window.__TRUST_NOTHING__ = app;
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
