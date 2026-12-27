function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const app = new TrustNothingApp();
  app.mount(root);
  window.__TRUST_NOTHING__ = app;
  if(new URLSearchParams(location.search).get('play')==='kiln'&&!location.hash&&!app.mp.isConnected())app.startLevel(0,'kiln');
  const params=new URLSearchParams(location.search);
  if(params.get('play')==='midway'&&!location.hash&&!app.mp.isConnected()){
    const i=MID_ROUTES.findIndex((_,idx)=>midId(idx)===params.get('stage'));
    app.startLevel(Math.max(0,i),'midway');
    const greet=()=>{
      window.removeEventListener('pointerdown',greet);
      window.removeEventListener('keydown',greet);
      if(app.screen==='play'&&app.playMode==='midway'&&app.narrator.timer>0&&!app.sound.talking){
        app.sound.unlock();app.sound.speak(app.narrator.currentText);
      }
    };
    window.addEventListener('pointerdown',greet);
    window.addEventListener('keydown',greet);
  }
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
