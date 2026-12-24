// V3 InputManager: Authoritative Custom Keybinds (true full override + duplicate swap conflict resolution), Zero-Drop Jump Latch, Touch & Gamepad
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
    this.keysDown = new Set();
    this.touchState = { left: false, right: false, jump: false };
    this.prevJump = false;
    this.pendingJumpPress = false;
    this.prevRestart = false;
    this.prevPause = false;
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
    this.keysDown.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.pendingJumpPress = false;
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
      e.code === 'ArrowDown'
    ) {
      e.preventDefault();
    }
    if (!this.keysDown.has(e.code) && this._isActionKey(e.code, 'jump')) {
      this.pendingJumpPress = true;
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
        if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed || pad.buttons[12]?.pressed) {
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
    const restartPressed = restartHeld && !this.prevRestart;
    const pausePressed = pauseHeld && !this.prevPause;

    this.prevJump = jumpHeld;
    this.prevRestart = restartHeld;
    this.prevPause = pauseHeld;

    if (pausePressed && this.onPausePressed) this.onPausePressed();
    if (restartPressed && this.onRestartPressed) this.onRestartPressed();

    return { left, right, jumpHeld, jumpPressed, jumpReleased, restartPressed, pausePressed };
  }
}
