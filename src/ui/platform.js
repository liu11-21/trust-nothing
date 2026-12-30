// V3.9 Dual-Platform State Manager (Single Source of Truth for Desktop vs Mobile UI/UX)
function detectCoarsePointer() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return !!window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

function detectOrientation() {
  if (typeof window === 'undefined') return 'landscape';
  try {
    if (window.matchMedia?.('(orientation: portrait)')?.matches) return 'portrait';
    if (window.matchMedia?.('(orientation: landscape)')?.matches) return 'landscape';
  } catch { /* ignore */ }
  return (window.innerHeight || 0) > (window.innerWidth || 0) ? 'portrait' : 'landscape';
}

function resolvePlatformState(opts = {}) {
  const isCoarse = opts.isCoarse !== undefined ? !!opts.isCoarse : detectCoarsePointer();
  const orientation = opts.orientation === 'portrait' || opts.orientation === 'landscape'
    ? opts.orientation
    : (opts.isPortrait ? 'portrait' : detectOrientation());
  const vw = Number.isFinite(opts.viewportW)
    ? opts.viewportW
    : (typeof window !== 'undefined' ? (window.innerWidth || 960) : 960);
  const vh = Number.isFinite(opts.viewportH)
    ? opts.viewportH
    : (typeof window !== 'undefined' ? (window.innerHeight || 540) : 540);
  const platform = isCoarse ? 'mobile' : 'desktop';
  const compactLandscape = orientation === 'landscape' && vh <= 540;
  const touchLayout = opts.touchLayout === 'floating' ? 'floating' : 'docked';
  const showTouchDock = opts.showTouchDock !== false;
  const touchForced = !!opts.touchForced;
  const touchActive = (platform === 'mobile' && showTouchDock) || touchForced;
  const swapped = !!opts.swapTouchSides;
  const narrow = vw <= 720;

  return {
    platform,
    orientation,
    compactLandscape,
    narrow,
    touchActive,
    touchLayout,
    touchForced,
    showTouchDock,
    swapped,
    isTouchDevice: isCoarse
  };
}

function applyPlatformAttributes(doc, appEl, gameRootEl, state) {
  if (!state) return;
  const setAttrs = (el) => {
    if (!el || !el.setAttribute) return;
    el.setAttribute('data-platform', state.platform);
    el.setAttribute('data-orientation', state.orientation);
    el.setAttribute('data-compact', state.compactLandscape ? 'true' : 'false');
    el.setAttribute('data-touch-active', state.touchActive ? 'true' : 'false');
    el.setAttribute('data-touch-layout', state.touchLayout);
    el.setAttribute('data-touch-swapped', state.swapped ? 'true' : 'false');
  };
  if (doc?.body) {
    setAttrs(doc.body);
    doc.body.classList?.toggle('is-touch', state.platform === 'mobile');
    doc.body.classList?.toggle('is-desktop', state.platform === 'desktop');
  }
  setAttrs(appEl);
  if (gameRootEl) {
    setAttrs(gameRootEl);
    gameRootEl.classList?.toggle('layout-docked', state.touchLayout !== 'floating');
    gameRootEl.classList?.toggle('layout-floating', state.touchLayout === 'floating');
    gameRootEl.classList?.toggle('touch-swapped', state.swapped);
    gameRootEl.classList?.toggle('touch-hidden', !state.showTouchDock);
    gameRootEl.classList?.toggle('touch-forced', state.touchForced);
  }
}

// Size the interactive boxes, not transformed copies of their hit areas.
function thumbFit(w,h,portrait,settings) {
  const scale=settings.touchSize||1;
  const compact=!portrait && h<410;
  const wing=portrait ? Math.min(203,Math.floor(w/2)-12) :
    Math.round(Math.max(111,Math.min(w*.195,Math.max(116,w*.146)*scale,176)));
  const key=Math.min(wing-18,Math.round(Math.max(72,Math.min(109,(compact?82:92)*scale))));
  const lift=Math.min(settings.touchLift||0,portrait?38:Math.max(0,h-334));
  return {wing,key,lift,compact};
}

function bindThumbLab(body,settings,zh) {
  const pad=body.querySelector('#thumb-lab');
  if(!pad)return;
  const test=new InputManager(settings),out=pad.querySelector('output');
  const stick=pad.querySelector('.lab-stick'),base=stick.firstElementChild;
  const arrows=pad.querySelector('.lab-arrows'),jump=pad.querySelector('.lab-jump');
  test.bindFloatingJoystick(stick,base,base.firstElementChild);
  test.bindDpad(arrows,arrows.firstElementChild,arrows.lastElementChild);
  test.bindActionButton(jump,'jump');
  const paint=()=>{
    const p=test.touchState;
    const move=p.left?'◀':p.right?'▶':(zh?'停止':'Idle');
    out.textContent=move+(test.touchAutoSprint?(zh?' 衝刺':' Sprint'):'')+(p.jump?(zh?' ＋ 跳':' + Jump'):'');
    pad.dataset.moving=p.left?'left':p.right?'right':'idle';
    pad.classList.toggle('swapped',settings.swapTouchSides);
    stick.classList.toggle('hidden',settings.touchControlMode==='dpad');
    arrows.classList.toggle('hidden',settings.touchControlMode!=='dpad');
  };
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,paint);
  body.addEventListener('change',()=>{test.clearAll();paint();});
  paint();
}
