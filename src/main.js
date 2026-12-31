function boot() {
  const root = document.getElementById('app');
  if (!root) return;
  const app = new TrustNothingApp();
  app.mount(root);
  window.__TRUST_NOTHING__ = app;
  if(new URLSearchParams(location.search).get('play')==='kiln'&&!location.hash&&!app.mp.isConnected())app.startLevel(0,'kiln');
  const params=new URLSearchParams(location.search);
  const mode=params.get('play'),long=mode==='longhaul';
  if(mode==='endless'&&!location.hash&&!app.mp.isConnected())app.startLevel(app.save.data.trials.endless||0,'endless');
  if((mode==='3d'||mode==='2.5d')&&!location.hash&&!app.mp.isConnected())app.startLevel(0,'skyway');
  if((long||mode==='midway')&&!location.hash&&!app.mp.isConnected()){
    const i=(long?LONG_ROUTES:MID_ROUTES).findIndex((_,idx)=>(long?longId(idx):midId(idx))===params.get('stage'));
    app.startLevel(Math.max(0,i),mode);
  }
  if(app.screen==='play' && !app.sound.ctx){
    const initial=app.engine.level;
    const greet=()=>{
      window.removeEventListener('pointerdown',greet);
      window.removeEventListener('keydown',greet);
      if(app.screen==='play'&&app.engine.level===initial&&app.narrator.timer>0&&!app.narrator.busy()){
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
