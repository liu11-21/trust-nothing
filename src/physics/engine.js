// V3 Deterministic 60 FPS Fixed-Timestep Platformer Physics Engine
// Upgrades:
// - Fixed inverted-gravity & scaled-player pushout + flush horizontal wall snapping
// - Head corner correction (6px ceiling-edge forgiveness) & 45ms hitstop freeze frames
// - Death echo markers, deterministic RLE ghost replay recording & playback
// - True Extra Glitch Mirror psychological interference & S/A/B rank calculation
const TILE_SIZE = 30;
const VIEW_W = 960;
const VIEW_H = 540;
const FIXED_DT = 1 / 60;
const MAX_PARTICLES = 140;
const MAX_PROJECTILES = 60;
const MAX_DEATH_MARKERS = 5;
const MAX_GHOST_FRAMES = 3600;

class GameEngine {
  constructor(options = {}) {
    this.sound = options.sound || null;
    this.narrator = options.narrator || null;
    this.lang = options.lang || 'zh-TW';
    this.extraMode = !!options.extraMode;
    this.onDeath = options.onDeath || null;
    this.onClear = options.onClear || null;
    this.onSecret = options.onSecret || null;
    this.onFakeStarDeath = options.onFakeStarDeath || null;
    this.onPatienceGate = options.onPatienceGate || null;
    this.onTrapTrigger = options.onTrapTrigger || null;
    this.onHaptic = options.onHaptic || null;
    this.onReset = options.onReset || null;
    this.isTouchDevice = !!options.isTouchDevice;
    this._applyingRemoteTrap = false;
    this.remotePeers = [];

    this.level = null;
    this.cameraZoom = 1.55;
    this.viewW = VIEW_W;
    this.viewH = VIEW_H;
    this.safeBottomOffset = 0;
    this.levelElapsed = 0;
    this.pace=1;
    this.heads=[];
    this.teeth=[];
    this.clutches=[];
    this.lastDeathPos = null;
    this.deathMarkers = [];
    this.levelDeathCount = 0;

    // Ghost replay support (best run playback + current attempt recording)
    this.ghostFrames = [];
    this.ghostReplayInputs = [];
    this.ghostEngine = null;
    this.ghostPos = null;
    this.ghostFrameIdx = 0;

    this.resetInternalState();
  }

  resetInternalState() {
    this.dominoTime=0;
    this.dominoQueue=[];
    this.pincers=[];
    this.scareCount=0;
    this.chainCount=0;
    this.airUsed=false;
    this.airUsedNarrated=false;
    this.jumped=false;
    this.scareQuiet=0;
    this.eye = null;
    this.nextEye = 0.65;
    this.player = {
      x: 60, y: 360, w: 20, h: 26,
      vx: 0, vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      airJumpsLeft: 1,
      doubleJumpTimer: 0,
      jumpBufferTimer: 0,
      animState: 'idle',
      animTimer: 0,
      emotion: 'normal', // normal | surprised | scared
      emotionTimer: 0,
      squashX: 1,
      squashY: 1,
      alive: true,
      deathCause: 'generic',
      deathTimer: 0,
      stepTimer: 0,
      idleTimer: 0,
      idleNarrated: false,
      reverseNarrated: false
    };
    this.traps = [];
    this.triggers = [];
    this.projectiles = [];
    this.particles = [];
    this.exitPos = { x: 840, y: 360, w: 36, h: 48 };
    this.exitLocked = false;
    this.gravityDir = 1;
    this.jumpScale = 1.0;
    this.playerScale = 1.0;
    this.cameraFlipped = false;
    this.front=null;
    this.cameraX = 0;
    this.cameraY = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.elapsed = 0;
    this.cleared = false;
    this.secretTriggered = false;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.fakeVictoryTimer = 0;
    this.fakeVictoryTotal = 2.6;
    this.fakeDeathTimer = 0;
    this.fakeDeathTotal = 2.6;
    this.fakeInvincibleTimer = 0;
    this.fakeCountdownVal = 0;
    this.shadowActive = false;
    this.shadowHistory = [];
    this.shadowPos = null;
    this.inputQueue = [];

    // Extra Glitch Mirror state (purely psychological/cosmetic, fair & non-softlocking)
    this.extraEventTimer = 6.5;
    this.extraGlitchTimer = 0;
    this.extraDeathFakeOffset = 0;
    this.extraHudPrankTimer = 0;

    // V3.5 Multiplayer prank debuffs, incoming attack callout, trap attribution, race countdown & local emote bubble
    this.tempReverseTimer = 0;
    this.tempIceTimer = 0;
    this.tempReverseBy = '';
    this.tempIceBy = '';
    this.incomingAttack = null;
    this.trapTags = [];
    this.raceCountdownTimer = 0;
    this.localBubble = '';
    this.localBubbleTimer = 0;

    this.frameReverseControls = false;
    this.frameJumpScale = 1.0;
    this.frameFrictionMode = 'normal';
    this.frameTimeScale = this.extraMode ? 1.12 : 1.0;
    this.frameInputDelay = false;

    this.ghostFrames = [];
    this.ghostFrameIdx = 0;
    this.ghostPos = null;
    this.ghostEngine = null;
  }

  // Exact full-state clone for 100% deterministic solver & replay parity
  cloneState() {
    const copy = new GameEngine({ lang: this.lang, extraMode: this.extraMode });
    copy.level = this.level;
    copy.dominoTime=this.dominoTime;
    copy.dominoQueue=this.dominoQueue.map(e=>({...e}));
    copy.retryDeath=this.retryDeath?{...this.retryDeath}:null;
    copy.pincers=this.pincers.map(z=>({...z}));
    copy.gambit=this.gambit?.clone();
    copy.heads=this.heads.map(a=>({...a}));
    copy.teeth=this.teeth.map(a=>({...a}));
    if(this.road)copy.road={...this.road,boxes:this.road.boxes.map(b=>({...b}))};
    copy.clutches=this.clutches.map(s=>({...s}));
    if(this.gallery)copy.gallery={...this.gallery,slots:this.gallery.slots.map(s=>({...s,box:s.box&&{...s.box}}))};
    copy.pace=this.pace;
    copy.scareCount=this.scareCount;
    copy.chainCount=this.chainCount;
    copy.airUsed=this.airUsed;
    copy.airUsedNarrated=this.airUsedNarrated;
    copy.jumped=this.jumped;
    copy.scareQuiet=this.scareQuiet;
    if(this.kiln)copy.kiln={...this.kiln};
    if(this.sky)copy.sky={...this.sky,events:{...this.sky.events}};
    if(this.mid)copy.mid={...this.mid,rooms:this.mid.rooms.map(r=>({...r}))};
    if(this.level?.rift){
      copy.level={...this.level,rift:{...this.level.rift}};
      copy.scanners=this.scanners.map(s=>({...s}));
    }
    copy.cameraZoom = this.cameraZoom;
    copy.viewW = this.viewW;
    copy.viewH = this.viewH;
    copy.safeBottomOffset = this.safeBottomOffset;
    copy.isTouchDevice = this.isTouchDevice;
    copy.levelElapsed = this.levelElapsed;
    copy.lastDeathPos = this.lastDeathPos ? { ...this.lastDeathPos } : null;
    copy.levelDeathCount = this.levelDeathCount;
    copy.player = { ...this.player };
    copy.traps = this.traps.map((t) => ({
      ...t,
      props: { ...t.props },
      path: t.path ? t.path.map((pt) => ({ ...pt })) : null
    }));
    copy.triggers = this.triggers.map((tr) => ({ ...tr }));
    copy.projectiles = this.projectiles.map((pr) => ({ ...pr }));
    copy.particles = [];
    copy.exitPos = { ...this.exitPos };
    copy.exitLocked = this.exitLocked;
    copy.gravityDir = this.gravityDir;
    copy.jumpScale = this.jumpScale;
    copy.playerScale = this.playerScale;
    copy.cameraFlipped = this.cameraFlipped;
    copy.front=this.front?{...this.front}:null;
    copy.cameraX = this.cameraX;
    copy.cameraY = this.cameraY;
    copy.hitstopTimer = this.hitstopTimer;
    copy.elapsed = this.elapsed;
    copy.cleared = this.cleared;
    copy.secretTriggered = this.secretTriggered;
    copy.fakeVictoryTimer = this.fakeVictoryTimer;
    copy.fakeVictoryTotal = this.fakeVictoryTotal;
    copy.fakeDeathTimer = this.fakeDeathTimer;
    copy.fakeDeathTotal = this.fakeDeathTotal;
    copy.fakeInvincibleTimer = this.fakeInvincibleTimer;
    copy.fakeCountdownVal = this.fakeCountdownVal;
    copy.shadowActive = this.shadowActive;
    copy.shadowHistory = this.shadowHistory.map((h) => ({ ...h }));
    copy.shadowPos = this.shadowPos ? { ...this.shadowPos } : null;
    copy.inputQueue = this.inputQueue.map((q) => ({ ...q }));
    copy.frameReverseControls = this.frameReverseControls;
    copy.frameJumpScale = this.frameJumpScale;
    copy.frameFrictionMode = this.frameFrictionMode;
    copy.frameTimeScale = this.frameTimeScale;
    copy.frameInputDelay = this.frameInputDelay;
    copy.extraEventTimer = this.extraEventTimer;
    copy.extraGlitchTimer = this.extraGlitchTimer;
    copy.extraDeathFakeOffset = this.extraDeathFakeOffset;
    copy.extraHudPrankTimer = this.extraHudPrankTimer;
    copy.tempReverseTimer = this.tempReverseTimer;
    copy.tempIceTimer = this.tempIceTimer;
    copy.tempReverseBy = this.tempReverseBy;
    copy.tempIceBy = this.tempIceBy;
    copy.incomingAttack = this.incomingAttack ? { ...this.incomingAttack } : null;
    copy.trapTags = this.trapTags.map((tg) => ({ ...tg }));
    copy.raceCountdownTimer = this.raceCountdownTimer;
    copy.localBubble = this.localBubble;
    copy.localBubbleTimer = this.localBubbleTimer;
    return copy;
  }

  static computeRank(levelElapsed, deaths, noHint = true, id = '') {
    return stageRank(id, levelElapsed, deaths, noHint);
  }

  getEffectiveZoom() {
    if(this.level?.rift)return Math.min(this.cameraZoom,this.viewH/445);
    if(this.mid&&this.isTouchDevice)return Math.min(this.viewW/610,this.viewH/390)*Math.min(1.12,this.cameraZoom/1.55);
    if(this.level?.[KILN]||this.level?.[MIDWAY])return Math.min(this.viewW/750,this.viewH/405)*Math.min(1.15,this.cameraZoom/1.55);
    return this.viewH > this.viewW ? Math.min(this.cameraZoom, 1.35) : this.cameraZoom;
  }

  setViewport(viewW, viewH, safeBottomLogical = 0) {
    this.viewW = Math.max(1, viewW || VIEW_W);
    this.viewH = Math.max(1, viewH || VIEW_H);
    this.safeBottomOffset = Math.max(0, safeBottomLogical || 0);
    if (this.level) {
      const cam = this._computeDesiredCamera(false);
      this.cameraX = cam.cx;
      this.cameraY = cam.cy;
    }
  }

  _computeDesiredCamera(lookAhead = false) {
    const effZoom = this.getEffectiveZoom();
    const visW = this.viewW / effZoom;
    const visH = this.viewH / effZoom;
    const levelW = this.level.width * TILE_SIZE;
    const levelH = this.level.height * TILE_SIZE;
    let cx;
    if (visW >= levelW) {
      cx = -(visW - levelW) * 0.5;
    } else {
      const maxCamX = levelW - visW;
      const lookAheadDist = this.isTouchDevice ? 54 : 42;
      const focusX = lookAhead
        ? this.player.x + this.player.w * 0.5 + this.player.facing * lookAheadDist - visW * 0.48
        : this.player.x - visW * 0.42;
      cx = Math.max(0, Math.min(maxCamX, focusX));
    }
    let cy;
    if (visH >= levelH) {
      const usableH = Math.max(levelH, visH - this.safeBottomOffset / effZoom);
      cy = -(usableH - levelH) * 0.52;
    } else {
      const maxCamY = levelH - visH;
      const focusY = lookAhead
        ? this.player.y + this.player.h * 0.5 - visH * 0.55
        : this.player.y - visH * 0.55;
      cy = Math.max(0, Math.min(maxCamY, focusY));
    }
    if(this.level.rift&&visH<levelH){
      const pad=this.road?.pads.find(a=>Math.abs(a.x-this.player.x-10)<220);
      if(pad&&!this.road.active)cy=Math.min(cy,Math.max(0,pad.y-visH*.15));
    }
    if(this.mid){
      const floor=this.mid.rooms.reduce((y,r)=>y+r.rise*
        Math.max(0,Math.min(1,(this.player.x-r.x-(r.kind==='A'?100:30))/240)),480);
      cy=floor-112-visH*.5;
      // Frame both paths over the canal, including at maximum touch zoom.
      // Use the bridge position, not Pipo's jump height, to avoid bobbing.
      for(const r of this.mid.rooms)if(r.kind==='Y'){
        const d=this.player.x+10-r.x;
        cy+=48*Math.max(0,Math.min(1,d/145,(780-d)/145));
      }
      cx=Math.max(0,Math.min(levelW-visW,this.player.x+10-visW*.38));
    }
    if(this.level[KILN]){
      // Anchor the corridor, not every jump. Pan vertically only at room changes.
      const x=this.player.x;
      const blend=(a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
      const center=328-112*blend(1250,1800)+161*blend(2110,2270)-46*blend(3480,3970);
      cy=center-visH*.5;
      cx=Math.max(0,Math.min(levelW-visW,x+10-visW*.435));
    }
    if(this.gallery&&this.mid&&this.player.y<this.gallery.y+35)
      cy=Math.min(cy,this.player.y-visH*.46);
    return { cx, cy, effZoom };
  }

  loadLevel(levelData, extraMode = false, ghostInputs = []) {
    this.sky=null;
    this.kiln=null;
    this.mid=null;
    if(levelData?.rift&&!levelData[RIFT_NATIVE])levelData={...levelData,rift:null};
    this.level = levelData;
    this.pace=stagePace(levelData);
    this.extraMode = extraMode;
    this.levelElapsed = 0;
    this.lastDeathPos = null;
    this.deathMarkers = [];
    this.levelDeathCount = 0;
    this.ghostReplayInputs = !levelData[SKYWAY]&&Array.isArray(ghostInputs) ? ghostInputs : [];
    this.retryDeath=null;
    this.resetLevel();
    this.emitNarrator('level_enter', {
      chapter: levelData?.chapter || 1,
      levelId: levelData?.id,
      extraMode: this.extraMode
    });
  }

  setGhostInputs(inputs) {
    this.ghostReplayInputs = Array.isArray(inputs) ? inputs : [];
    if (this.ghostReplayInputs.length > 0 && this.level && !this._isGhost) {
      this._initGhostRunner();
    }
  }

  _initGhostRunner() {
    if (this._isGhost || !this.level || !this.ghostReplayInputs.length) {
      this.ghostEngine = null;
      this.ghostPos = null;
      return;
    }
    const g = new GameEngine({ lang: this.lang, extraMode: this.extraMode });
    g._isGhost = true;
    g.level = this.level;
    g.pace=this.pace;
    g.resetLevel();
    this.ghostEngine = g;
    this.ghostFrameIdx = 0;
    this.ghostPos = { x: g.player.x, y: g.player.y, facing: g.player.facing, gravDir: g.gravityDir };
  }

  resetLevel() {
    this.resetInternalState();
    const lv = this.level;
    if (!lv) return;
    if (this.sound) {
      this.sound.weatherMix?.(null,0);
      this.sound.setTension(false);
      this.sound.setDynamicState({ timeScale: this.extraMode ? 1.12 : 1.0, gravityDir: 1, reversed: false });
    }
    this.player.x = lv.spawn.x;
    if(lv.rift)resetRift(this);
    this.player.y = lv.spawn.y;
    this.gambit=lv[GAMBIT] ? new Gambit(lv[GAMBIT]) : null;
    this.heads=snapHeads(lv);
    this.teeth=toothRows(lv);
    this.road=highRoads(this);
    this.clutches=fitClutches(lv,this.heads);
    this.gallery=makeGallery(lv);
    this.pincers=(lv[PINCERS]||[]).map(z=>({...z,age:0,flight:0,furthest:0,fired:false}));
    if(lv[KILN])resetKiln(this);
    if(lv[MIDWAY])resetMid(this);
    if(lv[SKYWAY])resetSky(this);
    this.exitPos = {
      x: lv.exit.x,
      y: lv.exit.y,
      w: lv.exit.w || 36,
      h: lv.exit.h || 48
    };
    this.traps = (lv.traps || []).map((t) => initTrapState(t));
    if(this.retryDeath&&!this._isGhost){
      for(const t of this.traps){
        const c=t.onRetryCounter;
        if(c)t.counterReady=Math.hypot(this.retryDeath.x-(c.x??t.ox+t.w/2),
          this.retryDeath.y-(c.y??t.oy))<=(c.radius??115);
      }
    }
    this.retryDeath=null;
    this.triggers = (lv.triggers || []).map((tr) => ({ ...tr, fired: false }));
    this.exitLocked = !!this.sky || this.traps.some(
      (t) => t.type === 'true_key' || t.type === 'flee_item' || t.props?.unlockExit
    );
    const cam = this._computeDesiredCamera(false);
    this.boss = this.bossMode ? {round:0,zones:[],fire:0,next:1.25} : null;
    if (this.boss) this.exitLocked = true;
    this.cameraX = cam.cx;
    this.cameraY = cam.cy;
    this._initGhostRunner();
    if (this.onReset && !this._isGhost) this.onReset();
  }

  triggerHitstop(dur = 0.045) {
    this.hitstopTimer = Math.max(this.hitstopTimer, dur);
  }

  addShake(dur = 0.14, mag = 4) {
    this.shakeTimer = Math.max(this.shakeTimer, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  emitSfx(name) {
    if (this.sound) this.sound.play(name);
    if (name === 'spike' || name === 'angry' || name === 'glitch' || name === 'fake_clear') {
      this.player.emotion = 'surprised';
      this.player.emotionTimer = 0.55;
    }
  }

  emitNarrator(event, ctx) {
    if(this.narrator)this.narrator.emit(event,{...ctx,x:this.player.x,y:this.player.y,
      time:this.elapsed,levelId:this.level?.id,gravity:this.gravityDir,
      nearExit:Math.hypot(this.player.x-this.exitPos.x,this.player.y-this.exitPos.y)<90});
  }

  showBanner(text, dur = 1.8) {
    this.bannerText = text;
    this.bannerTimer = dur;
  }

  fireTarget(targetId) {
    for (const t of this.traps) {
      if (t.id === targetId || t.triggerId === targetId) {
        triggerTrap(t, this);
      }
    }
  }

  fireRemoteTrap(trapId, byName = '', byColor = '#facc15') {
    const t = this.traps.find((x) => x.id === trapId && x.active && !x.triggered);
    if (!t || t.type==='patience_gate' || t.type==='true_key' || t.type==='flee_item') return;
    this._applyingRemoteTrap = true;
    try {
      if (t.type === 'flee_exit') {
        t.triggered = true;
        this.spawnParticles(this.exitPos.x + 18, this.exitPos.y + 24, '#cbd5e1', 10);
        this.exitPos.x = t.props.destX ?? this.level.spawn.x + 120;
        this.exitPos.y = t.props.destY ?? this.level.exit.y;
        this.spawnParticles(this.exitPos.x + 18, this.exitPos.y + 24, '#34d399', 10);
        this.emitSfx('spring');
      } else if (t.type === 'exit_to_start') {
        t.triggered = true;
        this.exitPos.x = this.level.spawn.x;
        this.exitPos.y = this.level.exit.y;
        this.emitSfx('glitch');
      } else if (t.type === 'fake_countdown') {
        t.triggered = true;
        t.timer = t.props.seconds ?? 5.0;
        t.props._lastSec = Math.ceil(t.timer);
        if (this.sound) this.sound.setTension(true);
      } else if (t.type === 'fake_victory') {
        t.triggered = true;
        this.fakeVictoryTotal = 2.6;
        this.fakeVictoryTimer = 2.6;
        this.emitSfx('fake_clear');
      } else {
        triggerTrap(t, this);
      }
      if (byName) {
        const col = byColor || '#facc15';
        this.trapTags.push({
          x: t.x + t.w * 0.5,
          y: t.y - 6,
          text: `⚡ ${byName}`,
          color: col,
          timer: 1.6,
          maxTimer: 1.6
        });
        if (this.trapTags.length > 8) this.trapTags.shift();
        this.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, col, 8);
      }
    } finally {
      this._applyingRemoteTrap = false;
    }
  }

  receiveRemotePrank(kind, fromName = 'Friend', fromColor = '#f43f5e') {
    if (!this.level || !this.player.alive || this.cleared) return;
    if (!this._isGhost) this.onHaptic?.('attack');
    const col = fromColor || '#f43f5e';
    const zh = this.lang === 'zh-TW';
    const metaMap = {
      spike_parcel: { icon:'▲', label:zh?'地刺包裹！':'Spike parcel!' },
      fake_countdown: { icon: '💣', label: zh ? '假倒數!' : 'Fake Countdown!' },
      fake_death: { icon: '💀', label: zh ? '假死亡畫面!' : 'Fake Death!' },
      hud_scramble: { icon: '🎭', label: zh ? '介面亂碼干擾!' : 'HUD Scrambled!' },
      missile: { icon: '🚀', label: zh ? '鎖定突襲飛彈!' : 'Missile Lock-On!' },
      reverse_brief: { icon: '🔄', label: zh ? '操作反轉 2.5s' : 'Reversed 2.5s' },
      ice_feet: { icon: '🧊', label: zh ? '腳底結冰 3.0s' : 'Icy Feet 3.0s' }
    };
    const m = metaMap[kind] || { icon: '😈', label: kind };
    this.incomingAttack = {
      kind,
      icon: m.icon,
      label: m.label,
      fromName,
      fromColor: col,
      timer: 1.65,
      maxTimer: 1.65
    };
    if (kind === 'spike_parcel') {
      landParcel(this);
    } else if (kind === 'fake_countdown') {
      this.fakeCountdownVal = 4.0;
      this.emitSfx('countdown');
    } else if (kind === 'fake_death') {
      this.fakeDeathTotal = 2.2;
      this.fakeDeathTimer = 2.2;
      if (this.sound) this.sound.cutMusicBrief(1200);
      this.emitSfx('death');
    } else if (kind === 'hud_scramble') {
      this.extraHudPrankTimer = 3.2;
      this.extraDeathFakeOffset = 42 + Math.floor(Math.random() * 57);
      this.extraGlitchTimer = 0.5;
      this.emitSfx('glitch');
    } else if (kind === 'missile') {
      const fromRight = this.player.x < (this.level.width * TILE_SIZE) * 0.5;
      const sx = fromRight ? this.cameraX + this.viewW / this.getEffectiveZoom() + 18 : this.cameraX - 46;
      const spd = 270;
      const vx = fromRight ? -spd : spd;
      this.spawnProjectile({
        kind: 'prank_missile',
        fromName,
        fromColor: col,
        fromRight,
        telegraphTimer: 0.55,
        telegraphMax: 0.55,
        speed: spd,
        x: sx,
        y: this.player.y + 4,
        w: 28,
        h: 14,
        vx,
        vy: 0,
        color: col,
        life: 4.8
      });
      this.emitSfx('angry');
    } else if (kind === 'reverse_brief') {
      this.tempReverseTimer = 2.5;
      this.tempReverseBy = fromName;
      this.emitSfx('glitch');
    } else if (kind === 'ice_feet') {
      this.tempIceTimer = 3.0;
      this.tempIceBy = fromName;
      this.emitSfx('gravity');
    }
  }

  triggerTeamWipe(byName = 'Friend') {
    if (!this.level || !this.player.alive || this.cleared) return;
    this.showBanner(`🔗 ${byName} ${this.lang === 'zh-TW' ? '拖全員下水了！' : 'triggered a team wipe!'}`, 1.8);
    this.killPlayer('team_wipe');
  }

  showLocalBubble(text, dur = 2.6) {
    this.localBubble = String(text || '').slice(0, 48);
    this.localBubbleTimer = dur;
  }

  spawnProjectile(pr) {
    if (this.projectiles.length >= MAX_PROJECTILES) this.projectiles.shift();
    this.projectiles.push(pr);
  }

  spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 4,
        color,
        life: 0.32 + Math.random() * 0.24,
        maxLife: 0.56
      });
    }
  }

  getPlayerHitbox() {
    const sc = this.playerScale;
    const w = this.player.w * sc;
    const h = this.player.h * sc;
    return {
      x: this.player.x,
      y: this.player.y + (this.player.h - h),
      w,
      h
    };
  }

  isTileSolid(tx, ty) {
    if (!this.level) return false;
    if (tx < 0 || tx >= this.level.width) return true;
    if (ty < 0) return true;
    if (ty >= this.level.height) return false;
    const cell = this.level.tiles[ty]?.[tx] || 0;
    return cell === 1 || cell === 2 || cell === 3;
  }

  isSolidAt(x, y, w, h, ignoreTrapId = null) {
    const x0 = Math.floor(x / TILE_SIZE);
    const x1 = Math.floor((x + w - 0.01) / TILE_SIZE);
    const y0 = Math.floor(y / TILE_SIZE);
    const y1 = Math.floor((y + h - 0.01) / TILE_SIZE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.isTileSolid(tx, ty)) return true;
      }
    }
    const box = { x, y, w, h };
    for (const t of this.traps) {
      if (t.active && t.solid && t.id !== ignoreTrapId && rectsOverlap(box, t)) {
        // A fractional floor snap must not turn a flush carriage into a wall.
        if(this.mid&&t.props.passageDeck&&y+h<=t.y+.05)continue;
        return true;
      }
    }
    return false;
  }

  killPlayer(cause = 'generic') {
    if (!this.player.alive || this.cleared) return;
    this.player.alive = false;
    this.player.deathCause = cause;
    this.player.deathTimer = 0.28;
    this.lastDeathPos = { x: this.player.x, y: this.player.y };
    this.retryDeath=cause==='team_wipe'?null:{x:this.player.x+10,y:this.player.y+13};
    this.dominoQueue.length=0;

    // Record translucent death echo marker (capped at MAX_DEATH_MARKERS)
    if (!this._isGhost) {
      this.deathMarkers.push({ x: this.player.x, y: this.player.y, cause });
      if (this.deathMarkers.length > MAX_DEATH_MARKERS) this.deathMarkers.shift();
    }

    this.levelDeathCount += 1;
    this.triggerHitstop(0.045);
    this.shakeTimer = 0.22;
    this.shakeMag = 7;
    this.emitSfx('death');
    if (!this._isGhost) this.onHaptic?.('death');

    const pColor = cause === 'lava' ? '#fb923c' : cause === 'crush' ? '#94a3b8' : '#f43f5e';
    this.spawnParticles(this.player.x + 10, this.player.y + 13, pColor, 18);
    this.spawnParticles(this.player.x + 10, this.player.y + 13, '#ffffff', 8);

    // Did the player fall for the Fake Invincibility Star?
    if (this.fakeInvincibleTimer > 0 && !this._isGhost) {
      this.fakeInvincibleTimer = 0;
      this.emitNarrator('death_fake_star', { cause });
      if (this.onFakeStarDeath) this.onFakeStarDeath();
    } else if (this.levelDeathCount >= 3 && this.levelDeathCount % 3 === 0) {
      this.emitNarrator('repeated_death', { count: this.levelDeathCount, cause });
    } else {
      this.emitNarrator('death_at_spot', { cause });
    }
    if (this.onDeath) this.onDeath(cause);
  }

  _updateExtraMode(dt) {
    if (!this.extraMode || this._isGhost || this.cleared) return;
    this.extraEventTimer -= dt;
    if (this.extraEventTimer <= 0) {
      this.extraEventTimer = 7.5 + Math.random() * 5.5;
      const roll = Math.floor(Math.random() * 4);
      if (roll === 0) {
        this.extraGlitchTimer = 0.55;
        this.emitSfx('glitch');
        this.showBanner(this.lang === 'zh-TW' ? '⚠ 鏡像同步異常？' : '⚠ MIRROR DESYNC?', 1.1);
      } else if (roll === 1) {
        this.extraHudPrankTimer = 2.0;
        this.extraDeathFakeOffset = 77 + Math.floor(Math.random() * 88);
        this.emitSfx('countdown');
      } else if (roll === 2) {
        this.fakeCountdownVal = 3.0;
        this.emitSfx('countdown');
      } else {
        this.emitNarrator('extra_enter', { extraMode: true });
      }
    }
  }

  wallStep(){
    return FIXED_DT/(this.raceCountdownTimer>0||this.cleared?1:this.pace);
  }

  step(rawInput, dt = FIXED_DT) {
    if (!this.level) return;
    const wall=dt*this.wallStep()/FIXED_DT;
    if (this.narrator) this.narrator.update(wall);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - wall);
    if (this.fakeVictoryTimer > 0) this.fakeVictoryTimer = Math.max(0, this.fakeVictoryTimer - dt);
    if (this.fakeDeathTimer > 0) this.fakeDeathTimer = Math.max(0, this.fakeDeathTimer - dt);
    if (this.fakeInvincibleTimer > 0) this.fakeInvincibleTimer = Math.max(0, this.fakeInvincibleTimer - dt);
    if (!this._isGhost && !this.cleared) {
      if (this.extraGlitchTimer > 0) this.extraGlitchTimer = Math.max(0, this.extraGlitchTimer - dt);
      if (this.extraHudPrankTimer > 0) {
        this.extraHudPrankTimer = Math.max(0, this.extraHudPrankTimer - dt);
        if (this.extraHudPrankTimer === 0) this.extraDeathFakeOffset = 0;
      }
      if (this.fakeCountdownVal > 0 && !this.traps.some((t) => t.type === 'fake_countdown' && t.triggered && t.timer > 0)) {
        const prevSec = Math.ceil(this.fakeCountdownVal);
        this.fakeCountdownVal = Math.max(0, this.fakeCountdownVal - dt);
        if (this.fakeCountdownVal > 0 && Math.ceil(this.fakeCountdownVal) < prevSec) {
          this.emitSfx('countdown');
        } else if (this.fakeCountdownVal === 0) {
          this.showBanner(this.lang === 'zh-TW' ? '假的！繼續跑！' : 'BLUFF! KEEP RUNNING!', 1.0);
        }
      }
    }
    if (this.localBubbleTimer > 0) {
      this.localBubbleTimer = Math.max(0, this.localBubbleTimer - dt);
      if (this.localBubbleTimer === 0) this.localBubble = '';
    }
    if (this.tempReverseTimer > 0) {
      this.tempReverseTimer = Math.max(0, this.tempReverseTimer - wall);
      if (this.tempReverseTimer === 0) this.tempReverseBy = '';
    }
    if (this.tempIceTimer > 0) {
      this.tempIceTimer = Math.max(0, this.tempIceTimer - wall);
      if (this.tempIceTimer === 0) this.tempIceBy = '';
    }
    if (this.incomingAttack) {
      this.incomingAttack.timer = Math.max(0, this.incomingAttack.timer - wall);
      if (this.incomingAttack.timer === 0) this.incomingAttack = null;
    }
    for (let i = this.trapTags.length - 1; i >= 0; i--) {
      this.trapTags[i].timer -= dt;
      if (this.trapTags[i].timer <= 0) this.trapTags.splice(i, 1);
    }

    // Synchronized multiplayer 3-2-1 race countdown freeze
    if (this.raceCountdownTimer > 0) {
      const prevSec = Math.ceil(this.raceCountdownTimer);
      this.raceCountdownTimer = Math.max(0, this.raceCountdownTimer - dt);
      const nextSec = Math.ceil(this.raceCountdownTimer);
      if (this.raceCountdownTimer === 0) {
        this.emitSfx('clear');
        this.showBanner('🚀 GO!', 0.8);
      } else if (nextSec < prevSec) {
        this.emitSfx('countdown');
      }
      return;
    }

    // Hitstop freeze frame (keeps particles/shakes alive for punchy impact!)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    if (this.cleared) return;
    this.levelElapsed += wall;

    if (!this.player.alive) {
      this.player.deathTimer -= dt;
      if (this.player.deathTimer <= 0) {
        this.resetLevel();
      }
      return;
    }

    // Record compact bitmask input for deterministic ghost replay
    if (!this.sky && !this._isGhost && this.ghostFrames.length < MAX_GHOST_FRAMES) {
      // Bit 7 marks v2 frames. Keep explicit edges for short taps between ticks.
      const mask = 128 | (rawInput.left ? 1 : 0) | (rawInput.right ? 2 : 0) |
        (rawInput.jumpHeld ? 4 : 0) | (this.isTouchDevice ? 8 : 0) |
        (rawInput.autoSprint ? 16 : 0) | (rawInput.jumpPressed ? 32 : 0) |
        (rawInput.jumpReleased ? 64 : 0);
      this.ghostFrames.push(mask);
    }

    // Advance best-run ghost playback in lockstep
    if (this.ghostEngine && this.ghostFrameIdx < this.ghostReplayInputs.length) {
      const gMask = this.ghostReplayInputs[this.ghostFrameIdx];
      const prevMask = this.ghostFrameIdx > 0 ? this.ghostReplayInputs[this.ghostFrameIdx - 1] : 0;
      const gJump = !!(gMask & 4);
      const prevGJump = !!(prevMask & 4);
      const v2 = !!(gMask & 128);
      // Recordings omit hitstop ticks. Drain the ghost's own freeze without
      // consuming the next input, even if the viewer took a different route.
      while (dt > 0 && this.ghostEngine.hitstopTimer > 0) this.ghostEngine.step({}, dt);
      this.ghostEngine.isTouchDevice = v2 && !!(gMask & 8);
      this.ghostEngine.step({
        autoSprint: v2 && !!(gMask & 16),
        left: !!(gMask & 1),
        right: !!(gMask & 2),
        jumpHeld: gJump,
        jumpPressed: v2 ? !!(gMask & 32) : gJump && !prevGJump,
        jumpReleased: v2 ? !!(gMask & 64) : !gJump && prevGJump
      }, dt);
      this.ghostFrameIdx++;
      if (this.ghostEngine.player.alive && !this.ghostEngine.cleared) {
        this.ghostPos = {
          x: this.ghostEngine.player.x,
          y: this.ghostEngine.player.y,
          facing: this.ghostEngine.player.facing,
          gravDir: this.ghostEngine.gravityDir
        };
      } else {
        this.ghostPos = null;
      }
    }

    this.elapsed += dt;
    stepEcho(this);
    if(this.road){
      rollRoad(this,rawInput,dt);
      if(!this.player.alive)return;
    }
    if(this.level.rift)stepRift(this,dt);
    if(this.kiln)stepKiln(this,dt);
    if(this.mid)stepMid(this,dt,rawInput);
    if(this.player.alive&&this.pincers.length)stepPincers(this,dt);
    if(this.level[FRONTS])tickFront(this,dt);
    if (this.boss) tickBoss(this);
    if(this.gambit && this.player.alive)this.gambit.tick(this,dt,rawInput);
    if(this.heads.length&&this.player.alive)tickHeads(this,dt,rawInput);
    if(this.gallery&&this.player.alive)stepGallery(this,dt,rawInput);
    if(this.clutches.length&&this.player.alive)clutchStep(this,dt);
    if(this.teeth.length&&this.player.alive)tickTeeth(this,dt);
    if (!this.player.alive) return;
    this.narrator?.observe?.(this,dt);
    if (this.player.emotionTimer > 0) {
      this.player.emotionTimer = Math.max(0, this.player.emotionTimer - dt);
      if (this.player.emotionTimer === 0) this.player.emotion = 'normal';
    }

    this._updateExtraMode(dt);

    this.frameReverseControls = false;
    this.frameJumpScale = 1.0;
    this.frameFrictionMode = 'normal';
    this.frameTimeScale = this.extraMode ? 1.12 : 1.0;
    this.frameInputDelay = false;

    evaluatePassiveZones(this);
    if(this.level.rift?.biome===3 && this.player.onGround &&
      this.traps.some(t=>t.type==='ice_friction' && this.player.x+10>=t.x && this.player.x+10<t.x+t.w))
      this.frameFrictionMode='ice';
    if (this.tempReverseTimer > 0) this.frameReverseControls = true;
    if (this.tempIceTimer > 0) this.frameFrictionMode = 'ice';
    if (this.sound && !this._isGhost) {
      this.sound.setDynamicState({
        timeScale: this.frameTimeScale,
        gravityDir: this.gravityDir,
        reversed: this.frameReverseControls
      });
    }
    const simDt = dt * this.frameTimeScale;

    const pBoxPre = this.getPlayerHitbox();
    for (const tr of this.triggers) {
      if (tr.fired && tr.once !== false) continue;
      if (rectsOverlap(pBoxPre, tr)) {
        tr.fired = true;
        if (tr.targetId) this.fireTarget(tr.targetId);
      }
    }

    updateTraps(this, simDt, rawInput);

    // Swept moving-platform pushout & crush check (scale-accurate!)
    const pushedYTrapIds = new Set();
    for (const t of this.traps) {
      if (!t.active || !t.solid || (t.vx === 0 && t.vy === 0)) continue;
      const hb = this.getPlayerHitbox();
      if (rectsOverlap(hb, t)) {
        const yOff = this.player.h - hb.h;
        if (Math.abs(t.vy) >= Math.abs(t.vx)) {
          if (t.vy < 0) this.player.y = t.y - this.player.h;
          else this.player.y = t.y + t.h - yOff;
          pushedYTrapIds.add(t.id);
        } else {
          if (t.vx > 0) this.player.x = t.x + t.w;
          else this.player.x = t.x - hb.w;
        }
        const afterHb = this.getPlayerHitbox();
        if (this.isSolidAt(afterHb.x, afterHb.y, afterHb.w, afterHb.h, t.id)) {
          this.killPlayer('crush');
          return;
        }
      }
    }

    let input = {
      left: !!rawInput.left,
      right: !!rawInput.right,
      jumpHeld: !!rawInput.jumpHeld,
      jumpPressed: !!rawInput.jumpPressed,
      jumpReleased: !!rawInput.jumpReleased
    };
    if (this.frameInputDelay) {
      this.inputQueue.push(input);
      if (this.inputQueue.length > 9) input = this.inputQueue.shift();
      else input = { left: false, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false };
    } else if (this.inputQueue.length > 0) {
      this.inputQueue.length = 0;
    }

    if (this.frameReverseControls) {
      const tmp = input.left;
      input.left = input.right;
      input.right = tmp;
    }

    const p = this.player;
    const prevGround = p.onGround;
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 16);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 16);

    const autoSprint = !!(this.isTouchDevice && rawInput.autoSprint && this.frameFrictionMode !== 'mud');
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const exposure=exposedGround(this,input),sky=this.front?.kind;
    let maxSpeed = this.frameFrictionMode === 'mud' ? 125 : (autoSprint ? 245 : 235);
    if(exposure&&sky==='wind'&&moveDir>0)maxSpeed*=1-.24*exposure;
    const baseAccel = this.frameFrictionMode === 'ice' ? 480 : p.onGround ? 2450 : 1650;
    const isReversingOnTouch = this.isTouchDevice && moveDir !== 0 && p.vx !== 0 && Math.sign(p.vx) !== moveDir && this.frameFrictionMode !== 'ice';
    let accel = baseAccel * (autoSprint ? 1.3 : 1.0) * (isReversingOnTouch ? 1.35 : 1.0);
    let friction = this.frameFrictionMode === 'ice' ? 120 : p.onGround ? 1650 : 280;
    if(exposure){
      const turning=moveDir*p.vx<0;
      if(sky==='rain'){friction*=1-.49*exposure;if(turning)accel*=1-.29*exposure;}
      if(sky==='frost'){friction*=1-.58*exposure;if(turning)accel*=1-.6*exposure;}
      if(sky==='dust'&&Math.abs(p.vx)<175)accel*=1-.54*exposure;
    }

    if (moveDir !== 0) {
      p.facing = moveDir;
      p.vx += moveDir * accel * simDt;
      if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
      p.idleTimer = 0;
      if (moveDir < 0 && this.elapsed < 1.8 && !p.reverseNarrated && p.x < this.level.spawn.x - 18) {
        p.reverseNarrated = true;
        this.emitNarrator('reverse_move');
      }
    } else {
      const drop = friction * simDt;
      if (Math.abs(p.vx) <= drop) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * drop;
      if (p.onGround) {
        p.idleTimer += dt;
        if (p.idleTimer > 4.5 && !p.idleNarrated) {
          p.idleNarrated = true;
          this.emitNarrator('idle_long');
        }
      }
    }

    if (p.onGround) {
      p.coyoteTimer = this.isTouchDevice ? 0.14 : 0.10;
      p.airJumpsLeft = 1;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - simDt);
    }
    if (p.doubleJumpTimer > 0) p.doubleJumpTimer = Math.max(0, p.doubleJumpTimer - simDt);

    if(this.gallery?.rising||this.road?.rising)input.jumpPressed=input.jumpReleased=false;
    if (input.jumpPressed) p.jumpBufferTimer = this.isTouchDevice ? 0.15 : 0.10;
    else p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - simDt);

    const totalJumpScale = this.jumpScale * this.frameJumpScale * (this.frameFrictionMode === 'mud' ? 0.78 : 1.0);
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = -475 * totalJumpScale * this.gravityDir;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.squashX = 0.8;
      p.squashY = 1.24;
      this.emitSfx('jump');
      this.jumped=true;
      if (!this._isGhost) this.onHaptic?.('jump');
      this.spawnParticles(p.x + 10, p.y + (this.gravityDir > 0 ? p.h : 0), '#e0f7fa', 6);
    } else if (input.jumpPressed && p.coyoteTimer <= 0 && p.airJumpsLeft > 0) {
      this.airUsed=true;
      p.airJumpsLeft -= 1;
      p.vy = -345 * totalJumpScale * this.gravityDir;
      p.jumpBufferTimer = 0;
      p.doubleJumpTimer = 0.2;
      p.squashX = 0.76;
      p.squashY = 1.28;
      if (moveDir !== 0 && Math.sign(p.vx) !== moveDir) {
        p.vx = moveDir * Math.max(175, Math.abs(p.vx) * 0.85);
      }
      this.emitSfx('double_jump');
      if(!this.airUsedNarrated){this.airUsedNarrated=true;this.emitNarrator('last_jump');}
      if (!this._isGhost) this.onHaptic?.('double_jump');
      this.spawnParticles(p.x + 10, p.y + (this.gravityDir > 0 ? p.h : 0), '#38bdf8', 10);
      this.spawnParticles(p.x + 10, p.y + (this.gravityDir > 0 ? p.h : 0), '#ffffff', 5);
    }

    if (input.jumpReleased && ((this.gravityDir > 0 && p.vy < -150) || (this.gravityDir < 0 && p.vy > 150))) {
      p.vy *= 0.54;
    }

    const apexFactor = (!p.onGround && Math.abs(p.vy) < 75) ? 0.78 : 1.0;
    const gravity = 1320 * apexFactor * this.gravityDir;
    p.vy += gravity * simDt;
    if (Math.abs(p.vy) > 640&&!this.gallery?.rising&&!this.road?.rising) p.vy = Math.sign(p.vy) * 640;

    // Safe moving-platform carry (handles both normal & inverted gravity)
    if (p.onGround) {
      const footBox = this.getPlayerHitbox();
      for (const t of this.traps) {
        if (!t.active || !t.solid || (t.vx === 0 && t.vy === 0)) continue;
        const touchingSurface = this.gravityDir > 0
          ? Math.abs(footBox.y + footBox.h - t.y) <= 6
          : Math.abs(footBox.y - (t.y + t.h)) <= 6;
        if (footBox.x + footBox.w > t.x + 1 && footBox.x < t.x + t.w - 1 && touchingSurface) {
          const nextX = p.x + t.vx * simDt;
          const nextY = p.y + t.vy * simDt;
          if (!this.isSolidAt(nextX, p.y + (p.h - footBox.h), footBox.w, footBox.h, t.id)) p.x = nextX;
          if (!pushedYTrapIds.has(t.id) && !this.isSolidAt(p.x, nextY + (p.h - footBox.h), footBox.w, footBox.h, t.id)) p.y = nextY;
          break;
        }
      }
    }

    const subSteps = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx * simDt), Math.abs(p.vy * simDt)) / 5));
    const subDt = simDt / subSteps;
    p.onGround = false;

    for (let s = 0; s < subSteps; s++) {
      // Horizontal movement with flush wall snapping (no gap!)
      const prevX = p.x;
      p.x += p.vx * subDt;
      let hb = this.getPlayerHitbox();
      if (this.isSolidAt(hb.x, hb.y, hb.w, hb.h)) {
        // Binary search up to 4 iterations for flush contact
        let lo = prevX;
        let hi = p.x;
        for (let k = 0; k < 4; k++) {
          const mid = (lo + hi) * 0.5;
          if (this.isSolidAt(mid, hb.y, hb.w, hb.h)) hi = mid;
          else lo = mid;
        }
        p.x = lo;
        p.vx = 0;
      }

      // Vertical movement with 6px ceiling corner-correction nudge
      const prevY = p.y;
      p.y += p.vy * subDt;
      if(this.gallery)deckLand(this,prevY+p.h);
      if(this.road)roadLand(this,prevY+p.h);
      hb = this.getPlayerHitbox();
      if (this.isSolidAt(hb.x, hb.y, hb.w, hb.h)) {
        const jumpingIntoCeiling = (this.gravityDir > 0 && p.vy < 0) || (this.gravityDir < 0 && p.vy > 0);
        let nudged = false;
        if (jumpingIntoCeiling) {
          for (const offset of [2, -2, 4, -4, 6, -6]) {
            if (!this.isSolidAt(hb.x + offset, hb.y, hb.w, hb.h)) {
              p.x += offset;
              nudged = true;
              break;
            }
          }
        }
        if (!nudged) {
          const fallingTowardFloor = (this.gravityDir > 0 && p.vy > 0) || (this.gravityDir < 0 && p.vy < 0);
          p.y = prevY;
          if (fallingTowardFloor) {
            if (!prevGround && Math.abs(p.vy) > 120) {
              this.emitSfx('land');
              p.squashX = 1.22;
              p.squashY = 0.8;
              this.spawnParticles(p.x + 10, p.y + (this.gravityDir > 0 ? p.h : 0), '#cbd5e1', 4);
            }
            p.onGround = true;
          }
          p.vy = 0;
        }
      }
    }

    p.animTimer += simDt;
    if (!p.onGround) {
      p.animState = (p.vy * this.gravityDir) < 0 ? 'jump' : 'fall';
    } else if (Math.abs(p.vx) > 25) {
      p.animState = (moveDir !== 0 && Math.sign(p.vx) !== moveDir) ? 'turn' : 'run';
      if (p.animState === 'turn' && Math.abs(p.vx) > 95 && Math.random() < 0.45) {
        this.spawnParticles(p.x + 10, p.y + (this.gravityDir > 0 ? p.h : 0), '#cbd5e1', 1);
      }
      p.stepTimer -= simDt;
      if (p.stepTimer <= 0) {
        p.stepTimer = 0.22;
        this.emitSfx('step');
      }
    } else {
      p.animState = 'idle';
    }

    const hbFinal = this.getPlayerHitbox();
    if(this.sky){
      skyTick(this,dt,hbFinal);
      if(!p.alive)return;
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (pr.telegraphTimer > 0) {
        const prevT = pr.telegraphTimer;
        pr.telegraphTimer = Math.max(0, pr.telegraphTimer - simDt);
        const visW = this.viewW / this.getEffectiveZoom();
        pr.x = pr.fromRight ? this.cameraX + visW + 18 : this.cameraX - pr.w - 18;
        if (prevT > 0.30) {
          const targetY = this.player.y + 4;
          pr.y += (targetY - pr.y) * Math.min(1, simDt * 12);
        }
        if (pr.telegraphTimer === 0) {
          this.emitSfx('spike');
          this.spawnParticles(pr.fromRight ? this.cameraX + visW - 4 : this.cameraX + 4, pr.y + pr.h * 0.5, pr.color || '#f43f5e', 8);
        }
        continue;
      }
      if (pr.gravity) pr.vy = Math.min(760, pr.vy + pr.gravity * simDt);
      pr.x += pr.vx * simDt;
      pr.y += pr.vy * simDt;
      pr.life -= simDt;
      if (rectsOverlap(hbFinal, pr)) {
        this.killPlayer('projectile');
        return;
      }
      if (pr.life <= 0 || this.isSolidAt(pr.x, pr.y, pr.w, pr.h, pr.ignoreTrapId || null)) {
        this.projectiles.splice(i, 1);
      }
    }

    if (this.shadowActive) {
      this.shadowHistory.push({ x: hbFinal.x, y: hbFinal.y });
      if (this.shadowHistory.length > 42) {
        this.shadowPos = this.shadowHistory.shift();
        const sBox = { x: this.shadowPos.x + 3, y: this.shadowPos.y + 3, w: hbFinal.w - 6, h: hbFinal.h - 6 };
        if (rectsOverlap(hbFinal, sBox)) {
          this.killPlayer('shadow');
          return;
        }
      }
    }

    const hurtBox = { x: hbFinal.x + 3, y: hbFinal.y + 3, w: Math.max(4, hbFinal.w - 6), h: Math.max(4, hbFinal.h - 6) };
    for (const t of this.traps) {
      if (!t.active || !t.lethal) continue;
      const lethalBox = (t.type === 'betray_floor' && t.phase === 2)
        ? { x: t.x + 2, y: t.y - 11, w: Math.max(4, t.w - 4), h: t.h + 11 }
        : t;
      if (rectsOverlap(hurtBox, lethalBox)) {
        const cause =
          t.type === 'attack_coin' ? 'coin'
            : t.type === 'trap_exit' ? 'trap_exit'
              : t.type === 'rising_hazard' ? 'lava'
                : t.type === 'drop_ceiling' || t.type === 'closing_walls' ? 'crush'
                  : t.type === 'falling_text' ? 'falling_text'
                    : t.type === 'mimic_cloud' ? 'mimic_cloud'
                      : t.type === 'rebel_sign' ? 'rebel_sign'
                        : 'spike';
        this.killPlayer(cause);
        if(t.onRetryCounter)this.retryDeath=null;
        return;
      }
    }

    const tx0 = Math.floor(hurtBox.x / TILE_SIZE);
    const tx1 = Math.floor((hurtBox.x + hurtBox.w) / TILE_SIZE);
    const ty0 = Math.floor(hurtBox.y / TILE_SIZE);
    const ty1 = Math.floor((hurtBox.y + hurtBox.h) / TILE_SIZE);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const c = this.level.tiles[ty]?.[tx];
        if (c === 4) { this.killPlayer('spike'); return; }
        if (c === 5) { this.killPlayer('lava'); return; }
      }
    }

    if (p.y > this.level.height * TILE_SIZE + 40 || p.y < -80) {
      this.killPlayer('pit');
      return;
    }

    if (this.level.secretRoom && !this.secretTriggered && rectsOverlap(hbFinal, this.level.secretRoom)) {
      this.secretTriggered = true;
      this.emitSfx('secret');
      this.showBanner(this.lang === 'zh-TW' ? '★ 發現隱藏房間彩蛋！' : '★ Secret Room Discovered!', 2.4);
      this.emitNarrator('secret_found');
      if (this.onSecret) this.onSecret(this.level.id);
    }

    if (!this.exitLocked && (rectsOverlap(hbFinal, this.exitPos)||
        this.road?.exit&&rectsOverlap(hbFinal,this.road.exit))) {
      if(this.level.rift){
        const next=(this.level.rift.n+1)*2,elapsed=this.levelElapsed;
        this.loadLevel(riftRegion(next));
        this.levelElapsed=elapsed;
        this.onBeacon?.(next);
        return;
      }
      this.cleared = true;
      if (this.sound) {
        this.sound.weatherMix?.(null,0);
        this.sound.setTension(false);
        this.sound.setDynamicState({ timeScale: 1.0, gravityDir: 1, reversed: false });
      }
      this.emitSfx('clear');
      if (!this._isGhost) this.onHaptic?.('clear');
      this.spawnParticles(this.exitPos.x + 18, this.exitPos.y + 24, '#69f0ae', 24);
      if (this.levelElapsed < 7) this.emitNarrator('fast_clear');
      else this.emitNarrator('true_exit', { isFinal: this.level.id === '6-10',deaths:this.levelDeathCount });
      if (this.onClear) this.onClear(this.levelElapsed, this.ghostFrames.slice());
    }

    const cam = this._computeDesiredCamera(true);
    const lerp = Math.min(1, dt * 11);
    this.cameraX += (cam.cx - this.cameraX) * lerp;
    this.cameraY += (cam.cy - this.cameraY) * lerp;
  }
}
