// V3.3 InputManager: Authoritative Custom Keybinds, Zero-Drop Jump Latch, Pointer-Isolated Multi-Touch & Gamepad
const DEFAULT_KEYBINDS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'Space',
  restart: 'KeyR',
  pause: 'Escape'
};
class InputManager {
  constructor(settings) {
    this.settings = settings;
    this.isTouchDevice = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches;
    this.keysDown = new Set();
    this.touchState = { left: false, right: false, jump: false };
    this.touchAxis = { x: 0, y: 0 };
    this.touchAutoSprint = false;
    this._joyPointerId = null;
    this._joyOriginX = 0;
    this._joyOriginY = 0;
    this._dpadPointerId = null;
    this._btnPointers = new Map(); // actionName -> Set<pointerId>
    this._touchResetters = [];

    this.prevJump = false;
    this.pendingJumpPress = false;
    this.prevRestart = false;
    this.prevPause = false;
    this.pendingPause = this.pendingRestart = false;
    this.rebindingAction = null;
    this.onRebindComplete = null;
    this.onPausePressed = null;
    this.onRestartPressed = null;
    this.onAnyInteraction = null;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = () => this.clearAll();
  }

  clearAll() {
    this.pendingPause = this.pendingRestart = false;
    this.keysDown.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.touchAxis.x = 0;
    this.touchAxis.y = 0;
    this.touchAutoSprint = false;
    this._joyPointerId = null;
    this._dpadPointerId = null;
    for (const set of this._btnPointers.values()) set.clear();
    this.pendingJumpPress = false;
    for (const reset of this._touchResetters) {
      try { reset(); } catch {}
    }
  }

  attach() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  detach() {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  bindJoystick(zoneEl, knobEl, opts = {}) {
    if (!zoneEl || !knobEl) return;
    const deadzone = opts.deadzone ?? 0.16;
    const axisThreshold = opts.axisThreshold ?? 0.18;
    const onActivate = opts.onActivate || null;

    const resetVisual = () => {
      knobEl.style.transform = 'translate(-50%, -50%)';
      knobEl.classList.remove('dragging');
      zoneEl.classList.remove('is-active', 'dir-left', 'dir-right');
    };

    const reset = (e) => {
      if (e && e.pointerId !== this._joyPointerId) return;
      this._joyPointerId = null;
      this.touchAxis.x = 0;
      this.touchAxis.y = 0;
      this.setTouch('left', false);
      this.setTouch('right', false);
      resetVisual();
    };

    this._touchResetters.push(() => {
      this._joyPointerId = null;
      this.touchAxis.x = 0;
      this.touchAxis.y = 0;
      resetVisual();
    });

    const updateFromEvent = (e) => {
      const rect = zoneEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = Math.max(24, rect.width * 0.38);

      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }

      knobEl.style.transform = `translate3d(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px), 0)`;

      const nx = dx / maxR;
      const ny = dy / maxR;
      const mag = Math.hypot(nx, ny);
      let moveX = 0;
      let moveY = 0;
      if (mag >= deadzone) {
        const scaled = (mag - deadzone) / (1 - deadzone);
        moveX = (nx / mag) * scaled;
        moveY = (ny / mag) * scaled;
      }
      this.touchAxis.x = moveX;
      this.touchAxis.y = moveY;
      const isLeft = moveX < -axisThreshold;
      const isRight = moveX > axisThreshold;
      this.setTouch('left', isLeft);
      this.setTouch('right', isRight);
      zoneEl.classList.toggle('dir-left', isLeft);
      zoneEl.classList.toggle('dir-right', isRight);
    };

    zoneEl.addEventListener('contextmenu', (e) => e.preventDefault());
    zoneEl.addEventListener('pointerdown', (e) => {
      if (this._joyPointerId !== null) return;
      e.preventDefault();
      this._joyPointerId = e.pointerId;
      knobEl.classList.add('dragging');
      zoneEl.classList.add('is-active');
      try { zoneEl.setPointerCapture?.(e.pointerId); } catch {}
      if (onActivate) onActivate();
      updateFromEvent(e);
    });
    zoneEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      e.preventDefault();
      updateFromEvent(e);
    });
    zoneEl.addEventListener('pointerup', reset);
    zoneEl.addEventListener('pointercancel', reset);
    zoneEl.addEventListener('lostpointercapture', reset);
  }

  bindFloatingJoystick(zoneEl, baseEl, knobEl, opts = {}) {
    if (!zoneEl || !baseEl || !knobEl) return;
    const deadzone = opts.deadzone ?? 0.14;
    const axisThreshold = opts.axisThreshold ?? 0.18;
    const sprintThreshold = opts.sprintThreshold ?? 0.92;
    const clampToZone = opts.clampToZone !== false;
    const followCenter = opts.followCenter !== false;
    const onActivate = opts.onActivate || null;
    const onDirectionChange = opts.onDirectionChange || null;
    let prevDir = 0;

    const getBaseDim = () => {
      if (baseEl.offsetWidth > 0) return baseEl.offsetWidth;
      const r = baseEl.getBoundingClientRect?.();
      return (r && r.width > 0) ? r.width : 112;
    };

    const resetVisual = () => {
      knobEl.style.transform = 'translate(-50%, -50%)';
      knobEl.classList.remove('dragging');
      baseEl.classList.add('is-idle');
      baseEl.classList.remove('is-active', 'is-sprinting', 'dir-left', 'dir-right');
      baseEl.style.left = '';
      baseEl.style.top = '';
      zoneEl.classList.remove('is-active', 'is-sprinting', 'dir-left', 'dir-right');
    };

    const reset = (e) => {
      if (e && e.pointerId !== this._joyPointerId) return;
      this._joyPointerId = null;
      prevDir = 0;
      this.touchAxis.x = 0;
      this.touchAxis.y = 0;
      this.touchAutoSprint = false;
      this.setTouch('left', false);
      this.setTouch('right', false);
      resetVisual();
    };

    this._touchResetters.push(() => {
      this._joyPointerId = null;
      prevDir = 0;
      this.touchAxis.x = 0;
      this.touchAxis.y = 0;
      this.touchAutoSprint = false;
      resetVisual();
    });

    const updateFromEvent = (e) => {
      const baseW = getBaseDim();
      const maxR = Math.max(24, baseW * 0.4);
      let dx = e.clientX - this._joyOriginX;
      let dy = e.clientY - this._joyOriginY;
      let dist = Math.hypot(dx, dy);
      if (followCenter && dist > maxR) {
        const shift = dist - maxR;
        let nextOx = this._joyOriginX + (dx / dist) * shift;
        let nextOy = this._joyOriginY + (dy / dist) * shift;
        const rect = zoneEl.getBoundingClientRect?.();
        if (clampToZone && rect && rect.width > 0 && rect.height > 0) {
          const half = baseW * 0.5;
          const minX = rect.left + Math.min(half, rect.width * 0.5);
          const maxX = rect.left + Math.max(rect.width - half, rect.width * 0.5);
          const minY = rect.top + Math.min(half, rect.height * 0.5);
          const maxY = rect.top + Math.max(rect.height - half, rect.height * 0.5);
          nextOx = Math.max(minX, Math.min(maxX, nextOx));
          nextOy = Math.max(minY, Math.min(maxY, nextOy));
          baseEl.style.left = `${nextOx - rect.left}px`;
          baseEl.style.top = `${nextOy - rect.top}px`;
        }
        this._joyOriginX = nextOx;
        this._joyOriginY = nextOy;
        dx = e.clientX - this._joyOriginX;
        dy = e.clientY - this._joyOriginY;
        dist = Math.hypot(dx, dy);
      }
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }

      knobEl.style.transform = `translate3d(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px), 0)`;

      const nx = dx / maxR;
      const ny = dy / maxR;
      const mag = Math.hypot(nx, ny);
      let moveX = 0;
      let moveY = 0;
      let sprint = false;
      if (mag >= deadzone) {
        const scaled = (mag - deadzone) / (1 - deadzone);
        moveX = (nx / mag) * scaled;
        moveY = (ny / mag) * scaled;
        sprint = mag >= sprintThreshold;
      }
      this.touchAxis.x = moveX;
      this.touchAxis.y = moveY;
      this.touchAutoSprint = sprint;
      const isLeft = moveX < -axisThreshold;
      const isRight = moveX > axisThreshold;
      const nextDir = isRight ? 1 : isLeft ? -1 : 0;
      if (nextDir !== 0 && prevDir !== 0 && nextDir !== prevDir && onDirectionChange) {
        onDirectionChange(nextDir);
      }
      if (nextDir !== 0) prevDir = nextDir;
      this.setTouch('left', isLeft);
      this.setTouch('right', isRight);
      zoneEl.classList.toggle('dir-left', isLeft);
      zoneEl.classList.toggle('dir-right', isRight);
      zoneEl.classList.toggle('is-sprinting', sprint);
      baseEl.classList.toggle('dir-left', isLeft);
      baseEl.classList.toggle('dir-right', isRight);
      baseEl.classList.toggle('is-sprinting', sprint);
    };

    zoneEl.addEventListener('contextmenu', (e) => e.preventDefault());
    zoneEl.addEventListener('pointerdown', (e) => {
      if (this._joyPointerId !== null) return;
      e.preventDefault();
      this._joyPointerId = e.pointerId;
      prevDir = 0;
      const rect = zoneEl.getBoundingClientRect();
      const baseW = getBaseDim();
      const half = baseW * 0.5;
      let lx = e.clientX - rect.left;
      let ly = e.clientY - rect.top;
      if (clampToZone && rect.width > 0 && rect.height > 0) {
        const minX = Math.min(half, rect.width * 0.5);
        const maxX = Math.max(rect.width - half, rect.width * 0.5);
        const minY = Math.min(half, rect.height * 0.5);
        const maxY = Math.max(rect.height - half, rect.height * 0.5);
        lx = Math.max(minX, Math.min(maxX, lx));
        ly = Math.max(minY, Math.min(maxY, ly));
      }
      this._joyOriginX = rect.left + lx;
      this._joyOriginY = rect.top + ly;
      baseEl.classList.remove('is-idle');
      baseEl.classList.add('is-active');
      baseEl.style.left = `${lx}px`;
      baseEl.style.top = `${ly}px`;
      knobEl.classList.add('dragging');
      zoneEl.classList.add('is-active');
      try { zoneEl.setPointerCapture?.(e.pointerId); } catch {}
      if (onActivate) onActivate();
      updateFromEvent(e);
    });
    zoneEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      e.preventDefault();
      updateFromEvent(e);
    });
    zoneEl.addEventListener('pointerup', reset);
    zoneEl.addEventListener('pointercancel', reset);
    zoneEl.addEventListener('lostpointercapture', reset);
    resetVisual();
  }

  bindDpad(dpadEl, leftEl, rightEl, opts = {}) {
    if (!dpadEl || !leftEl || !rightEl) return;
    const onActivate = opts.onActivate || null;
    const onDirectionChange = opts.onDirectionChange || null;
    let prevDir = 0;

    const resetVisual = () => {
      leftEl.classList.remove('is-pressed', 'active');
      rightEl.classList.remove('is-pressed', 'active');
      leftEl.setAttribute?.('aria-pressed', 'false');
      rightEl.setAttribute?.('aria-pressed', 'false');
    };

    const reset = (e) => {
      if (e && e.pointerId !== this._dpadPointerId) return;
      this._dpadPointerId = null;
      prevDir = 0;
      this.setTouch('left', false);
      this.setTouch('right', false);
      resetVisual();
    };

    this._touchResetters.push(() => {
      this._dpadPointerId = null;
      prevDir = 0;
      resetVisual();
    });

    const updateFromX = (clientX, isMove = false) => {
      const lr = leftEl.getBoundingClientRect();
      const rr = rightEl.getBoundingClientRect();
      const mid = (lr.right + rr.left) * 0.5;
      const span = Math.max(1, rr.right - lr.left);
      const deadband = Math.max(4, Math.min(8, span * 0.035));
      if (isMove && Math.abs(clientX - mid) < deadband) return;
      const isLeft = clientX < mid;
      const nextDir = isLeft ? -1 : 1;
      if (prevDir !== 0 && nextDir !== prevDir && onDirectionChange) {
        onDirectionChange(nextDir);
      }
      prevDir = nextDir;
      this.setTouch('left', isLeft);
      this.setTouch('right', !isLeft);
      leftEl.classList.toggle('is-pressed', isLeft);
      leftEl.classList.toggle('active', isLeft);
      rightEl.classList.toggle('is-pressed', !isLeft);
      rightEl.classList.toggle('active', !isLeft);
      leftEl.setAttribute?.('aria-pressed', isLeft ? 'true' : 'false');
      rightEl.setAttribute?.('aria-pressed', !isLeft ? 'true' : 'false');
    };

    dpadEl.addEventListener('contextmenu', (e) => e.preventDefault());
    dpadEl.addEventListener('pointerdown', (e) => {
      if (this._dpadPointerId !== null) return;
      e.preventDefault();
      this._dpadPointerId = e.pointerId;
      prevDir = 0;
      try { dpadEl.setPointerCapture?.(e.pointerId); } catch {}
      if (onActivate) onActivate();
      updateFromX(e.clientX, false);
    });
    dpadEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._dpadPointerId) return;
      e.preventDefault();
      updateFromX(e.clientX, true);
    });
    dpadEl.addEventListener('pointerup', reset);
    dpadEl.addEventListener('pointercancel', reset);
    dpadEl.addEventListener('lostpointercapture', reset);
  }

  bindActionButton(btnEl, actionName, opts = {}) {
    if (!btnEl) return;
    if (!this._btnPointers.has(actionName)) {
      this._btnPointers.set(actionName, new Set());
    }
    const activeSet = this._btnPointers.get(actionName);
    const onPress = opts.onPress || null;

    this._touchResetters.push(() => {
      activeSet.clear();
      btnEl.classList.remove('is-pressed', 'active');
      btnEl.setAttribute?.('aria-pressed', 'false');
    });

    const release = (e) => {
      if (!activeSet.has(e.pointerId)) return;
      activeSet.delete(e.pointerId);
      const pressed = activeSet.size > 0;
      this.setTouch(actionName, pressed);
      btnEl.classList.toggle('is-pressed', pressed);
      btnEl.classList.toggle('active', pressed);
      btnEl.setAttribute?.('aria-pressed', pressed ? 'true' : 'false');
    };

    btnEl.addEventListener('contextmenu', (e) => e.preventDefault());
    btnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { btnEl.setPointerCapture?.(e.pointerId); } catch {}
      const wasDown = activeSet.size > 0;
      activeSet.add(e.pointerId);
      this.setTouch(actionName, true);
      btnEl.classList.add('is-pressed', 'active');
      btnEl.setAttribute?.('aria-pressed', 'true');
      if (!wasDown && onPress) onPress();
    });
    btnEl.addEventListener('pointerup', release);
    btnEl.addEventListener('pointercancel', release);
    btnEl.addEventListener('lostpointercapture', release);
  }

  startRebind(action, cb) {
    this.rebindingAction = action;
    this.onRebindComplete = cb;
  }

  // V3 FIX: Conflict-free rebinding (swaps if target key is already assigned to another action)
  assignKeybind(action, newCode) {
    const kb = this.settings.keybinds;
    const prevCode = kb[action];
    for (const [otherAct, otherCode] of Object.entries(kb)) {
      if (otherAct !== action && otherCode === newCode) {
        kb[otherAct] = prevCode;
      }
    }
    kb[action] = newCode;
  }

  // V3 FIX: True full override — if user changed an action from its default key, ONLY the custom key triggers it!
  _isActionKey(code, action) {
    if(this.skyMode){
      if(action==='left')return code==='ArrowLeft'||code==='KeyA';
      if(action==='right')return code==='ArrowRight'||code==='KeyD';
      return code===DEFAULT_KEYBINDS[action]||(action==='pause'&&code==='KeyP');
    }
    const kb = this.settings.keybinds;
    if (kb[action] === code) return true;
    // If the user explicitly customized this action away from default, do NOT fall back to old defaults!
    if (kb[action] !== DEFAULT_KEYBINDS[action]) return false;
    // If code is explicitly bound to ANY other action, never alias it!
    for (const [act, bound] of Object.entries(kb)) {
      if (act !== action && bound === code) return false;
    }
    if (action === 'left') return code === 'KeyA';
    if (action === 'right') return code === 'KeyD';
    if (action === 'jump') return code === 'KeyW' || code === 'ArrowUp';
    if (action === 'pause') return code === 'KeyP';
    return false;
  }

  _handleKeyDown(e) {
    if (this.onAnyInteraction) this.onAnyInteraction();
    if (this.rebindingAction) {
      e.preventDefault();
      this.assignKeybind(this.rebindingAction, e.code);
      const done = this.onRebindComplete;
      this.rebindingAction = null;
      this.onRebindComplete = null;
      if (done) done(e.code);
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (
      this._isActionKey(e.code, 'left') ||
      this._isActionKey(e.code, 'right') ||
      this._isActionKey(e.code, 'jump') ||
      e.code === 'ArrowDown'||(this.skyMode&&e.code==='ArrowUp')
    ) {
      e.preventDefault();
    }
    if (!this.keysDown.has(e.code) && this._isActionKey(e.code, 'jump')) {
      this.pendingJumpPress = true;
    }
    if (!e.repeat && !this.keysDown.has(e.code)) {
      if (this._isActionKey(e.code,'pause')) this.pendingPause = true;
      if (this._isActionKey(e.code,'restart')) this.pendingRestart = true;
    }
    this.keysDown.add(e.code);
  }

  _handleKeyUp(e) {
    this.keysDown.delete(e.code);
  }

  setTouch(action, active) {
    if (this.onAnyInteraction) this.onAnyInteraction();
    if (action === 'jump' && active && !this.touchState.jump) {
      this.pendingJumpPress = true;
    }
    this.touchState[action] = active;
  }

  _pollGamepad() {
    const gpState = { left: false, right: false, jump: false, restart: false, pause: false };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return gpState;
    try {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (!pad) continue;
        const ax0 = pad.axes[0] || 0;
        if (ax0 < -0.35 || pad.buttons[14]?.pressed) gpState.left = true;
        if (ax0 > 0.35 || pad.buttons[15]?.pressed) gpState.right = true;
        if(this.skyMode){
          gpState.forward ||= pad.axes[1]<-.35||!!pad.buttons[12]?.pressed;
          gpState.back ||= pad.axes[1]>.35||!!pad.buttons[13]?.pressed;
        }
        if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed || (!this.skyMode&&pad.buttons[12]?.pressed)) {
          gpState.jump = true;
        }
        if (pad.buttons[3]?.pressed || pad.buttons[8]?.pressed) gpState.restart = true;
        if (pad.buttons[9]?.pressed) gpState.pause = true;
      }
    } catch { /* ignore */ }
    return gpState;
  }

  _anyKeyFor(action) {
    for (const code of this.keysDown) {
      if (this._isActionKey(code, action)) return true;
    }
    return false;
  }

  sample() {
    const gp = this._pollGamepad();
    const left = this._anyKeyFor('left') || this.touchState.left || gp.left;
    const right = this._anyKeyFor('right') || this.touchState.right || gp.right;
    const jumpHeld = this._anyKeyFor('jump') || this.touchState.jump || gp.jump;
    const restartHeld = this._anyKeyFor('restart') || gp.restart;
    const pauseHeld = this._anyKeyFor('pause') || gp.pause;

    const jumpPressed = (jumpHeld && !this.prevJump) || this.pendingJumpPress;
    this.pendingJumpPress = false;
    const jumpReleased = !jumpHeld && this.prevJump;
    const restartPressed = this.pendingRestart || (restartHeld && !this.prevRestart);
    const pausePressed = this.pendingPause || (pauseHeld && !this.prevPause);
    this.pendingPause = this.pendingRestart = false;

    this.prevJump = jumpHeld;
    this.prevRestart = restartHeld;
    this.prevPause = pauseHeld;

    if (pausePressed && this.onPausePressed) this.onPausePressed();
    if (restartPressed && this.onRestartPressed) this.onRestartPressed();

    const input={ left, right, jumpHeld, jumpPressed, jumpReleased, restartPressed, pausePressed, autoSprint: this.touchAutoSprint };
    if(this.skyMode){
      const held=(a,b)=>this.keysDown.has(a)||this.keysDown.has(b);
      const forward=held('KeyW','ArrowUp')||!!gp.forward,back=held('KeyS','ArrowDown')||!!gp.back;
      const stick=this.touchAxis;
      const scale=Math.min(1.6,1/Math.max(.01,Math.hypot(stick.x,stick.y)));
      input.axisX=stick.x*scale||Number(right)-Number(left);
      input.axisZ=-stick.y*scale||Number(forward)-Number(back);
    }
    return input;
  }
}
