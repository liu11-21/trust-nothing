// V3 Complete UI & Game Loop Controller for Trust Nothing
class TrustNothingApp {
  constructor() {
    this.trail = [];
    this.lastTrail = [];
    this.tournamentOrder = [...NET_TRACKS.tournament];
    this.draftCourse = 'NET-C1';
    this.achFilter = 'all';
    this.save = new SaveManager();
    this.sound = new SoundEngine(this.save.data.settings);
    this.narrator = new NarratorSystem(this.save.data.settings, this.sound, this.save.data.narratorMemory);
    this.circuitNarrator = new NarratorSystem(this.save.data.settings, this.sound);
    this.input = new InputManager(this.save.data.settings);
    this.engine = new GameEngine({
      sound: this.sound,
      narrator: this.narrator,
      lang: this.save.data.settings.lang,
      onDeath: (cause) => this._onPlayerDeath(cause),
      onClear: (levelElapsed, ghostFrames) => this._onLevelClear(levelElapsed, ghostFrames),
      onSecret: (lvId) => this._onSecretFound(lvId),
      onFakeStarDeath: () => this.save.recordFakeStarDeath(),
      onPatienceGate: () => { if(this.playMode!=='circuit')this.save.recordPatienceGate(); },
      onTrapTrigger: (trapId, type) => {
        if (this.playMode==='circuit' && CUP_HAZARDS.has(type) && this.mp.isConnected() && this.engine.level) {
          this.mp.sendTrapTrigger(this.engine.level.id, trapId);
        }
      },
      onHaptic: (kind) => this._triggerHaptic(kind),
      onReset: () => {
        this.trail.length = 0;
        if (this.playMode==='circuit' && this.mp?.isConnected() && this.engine?.level) {
          this.mp.sendPosition(this.engine, true);
        }
      },
      isTouchDevice: this.input.isTouchDevice
    });

    this.engine.onBeacon=anchor=>{
      if(this.playMode!=='endless')return;
      const zh=this.lang()==='zh-TW',lv=this.engine.level;
      if(anchor%2===0){
        this.renderer.triggerTransition();
        this.sound.startMusic(lv.chapter,'endless');
        this.trail.length=0;
      }
      const progress=this.save.data.trials;
      const practice=progress.endless>anchor;
      progress.endless=Math.max(progress.endless||0,anchor);
      this.save.checkFeats();
      this.engine.emitNarrator('save_mark');
      const saved=this.save.save();
      this.engine.showBanner((anchor%2?'':(zh?lv.nameZh:lv.nameEn)+' · ')+
        (practice?(zh?'練習信標':'Practice'):saved?(zh?'已存檔':'Saved'):(zh?'僅本次有效':'Session only'))+' #'+anchor,1.45);
    };
    this.mp = new MultiplayerClient({
      onStatus: status => {
        if (status==='connected' && this.screen==='play' &&
            (this.playMode!=='circuit'||this.engine.level?.id!==this.mp.roomLevelId))this.showScreen('multiplayer');
        if (['disconnected','error','idle','budget','version'].includes(status)&&this.playMode==='circuit'&&this.screen==='play')this.showScreen('multiplayer');
        if (status === 'budget' || status === 'idle') this.showToast(this._mpNotice(status));
        if (this.screen === 'multiplayer') this._renderMultiplayer();
        this._updateMpInGameBar();
      },
      onRoster: () => {
        if (this.screen === 'multiplayer') this._renderMultiplayer(true);
        if (this.screen === 'play' && this.engine.cleared) this._roundActions();
        this._updateMpInGameBar();
      },
      onDirectorResult: msg => {
        const zh=this.lang()==='zh-TW';
        this.showToast(msg.count ? (zh?'已攻擊 '+msg.count+' 名跑者':'Hit '+msg.count+' runners') :
          msg.reason==='start' ? (zh?'請先開始競速':'Start a race first') :
          msg.reason==='wait' ? (zh?'機關重裝中':'Reloading') : this.t('mpNoTarget'));
      },
      onCourseChange: id => {
        this.draftCourse=id;
        this.engine.remotePeers=[];
        if(this.playMode==='circuit'&&this.screen==='play'){
          this.paused=false;
          this.sound.stopMusic();
          this.showScreen('multiplayer');
        }
      },
      onDirectorPromotion: () => {
        if (this.screen === 'play') {
          this.input.clearAll();
          this.sound.stopMusic();
          this.paused = false;
          this.showScreen('multiplayer');
        }
        this.showToast(this.lang()==='en'?'You are now the trap director.':'房主已離線，你接任陷阱管理員。');
      },
      onSyncLevel: (lvId, byName) => {
        if (NET_TRACKS[this.mp.mode]?.includes(lvId)) {
          this.showToast(`🧭 ${byName} → ${lvId}`);
          this.startLevel(lvId,'circuit');
        }
      },
      onRaceStart: (msg) => {
        if (NET_TRACKS[this.mp.mode]?.includes(msg.levelId)) {
          this.startLevel(msg.levelId,'circuit');
          this.engine.raceCountdownTimer = (msg.countdownMs || 3000) / 1000;
          this.engine.emitSfx('countdown');
          this.showToast(`🏁 ${msg.by || 'Host'} → ${msg.levelId}`);
          this._updateMpInGameBar();
        }
      },
      onTeamWipe: (msg) => {
        this._suppressPeerDeathToastUntil = Date.now() + 1200;
        this.showToast(`🔗 ${msg.byName} ${this.t('mpTeamWipeMsg')}`);
        if (this.screen === 'play' && this.engine.level?.id === msg.levelId && msg.byId !== this.mp.you?.id) {
          this.engine.triggerTeamWipe(msg.byName);
        }
      },
      onPrankFeed: (msg) => {
        this.showToast(`😈 ${msg.fromName} → ${msg.targetName}: ${this._prankLabel(msg.kind)}`);
      },
      onShotResult: reason => {
        if (!reason) return this._triggerHaptic('prank_send');
        const zh = this.lang() === 'zh-TW';
        if (reason === 'target') this.showToast(this.t('mpNoTarget'));
        else if (reason === 'cooldown') this.showToast(zh ? '這一種還在重裝，換一種試試。' : 'Still reloading. Try another prank.');
        else if (reason === 'timeout') this.showToast(zh ? '未收到伺服器確認，請檢查連線。' : 'No confirmation. Check your connection.');
        else this.showToast(zh ? '未發射，次數未扣除。' : 'Not fired. No charge spent.');
      },
      onTournamentEnd: (standings) => {
        this.root.querySelector('#overlay-clear').classList.add('hidden');
        this.showScreen('multiplayer');
        const medals = ['🥇', '🥈', '🥉'];
        const lines = (standings || []).map((p, i) =>
          `${medals[i] || `#${i + 1}`} ${p.name}  ·  ${p.score || 0} ${this.t('mpScoreLabel')}  ·  💀${p.deaths || 0}`
        ).join('\n');
        this.openModal(this.t('mpTourneyEndTitle'), lines || '—', { onlyOk: true });
      },
      onChat: () => {
        if (this.screen === 'multiplayer') this._renderMultiplayer();
      },
      onRemoteDeath: (msg) => {
        if (this.screen === 'play' && msg.id !== this.mp.you?.id && this.engine.level?.id === msg.levelId) {
          if (Date.now() > (this._suppressPeerDeathToastUntil || 0)) {
            this.showToast(`💀 ${msg.name} (${msg.levelId})`);
          }
        }
        if (this.screen === 'multiplayer') this._renderMultiplayer();
      },
      onRemoteClear: (msg) => {
        if(msg.id===this.mp.you?.id && this.playMode==='circuit' && this.engine.cleared && this.engine.level?.id===msg.levelId){
          this.root.querySelector('#run-result').textContent=(this.lang()==='en'?'Place #':'本場名次 #')+msg.place+
            (msg.points?' · +'+msg.points+' '+this.t('mpScoreLabel'):'');
        }
        if (msg.id !== this.mp.you?.id) {
          const placeTxt = msg.place ? ` #${msg.place}` : '';
          this.showToast(`🏁${placeTxt} ${msg.name} ${msg.levelId} · ${msg.time}s`);
        }
        if (this.screen === 'multiplayer') this._renderMultiplayer();
      },
      onRemoteTrap: (msg) => {
        if (this.screen === 'play' && this.engine.level?.id === msg.levelId) {
          if (!CUP_HAZARDS.has(this.engine.traps.find(t=>t.id===msg.trapId)?.type)) return;
          const peer = this.mp.players.find((pl) => pl.id === msg.byId);
          this.engine.fireRemoteTrap(msg.trapId, msg.byName || peer?.name || '', peer?.color || '#facc15');
        }
      },
      onRemotePrank: (msg) => {
        if (this.screen === 'play' && (!msg.levelId || msg.levelId === this.engine.level?.id)) {
          this.engine.receiveRemotePrank(msg.kind, msg.fromName, msg.fromColor);
        }
      }
    });
    this.mpDraftRoom = generateRoomCode(4);
    this.mpDraftMode = 'chaos';

    this.screen = 'menu';
    this.playMode = 'normal';
    this.challengeScope = 0; // 0 = all 50, 1..6 = specific chapter
    this.currentLevelIdx = 0;
    this.sessionDeaths = 0;
    this.levelHintUsed = false;
    this.speedrunTotal = 0;
    this.splits = [];
    this.paused = false;
    this.modalPaused = false;
    this.zeroDeathTimer = null;
    this.rafId = null;
    this.lastTime = 0;
    this.menuAnimTime = 0;
    this.accumulator = 0;
    this.toastTimer = null;
    this.editor = null;
    this.selectedChapterTab = 1;
    this.selectedTrapCat = 'terrain';
    this.installPromptEvent = null;
    this.wakeLockSentinel = null;
    this.mpEmoteOpen = false;
    this.mpPrankOpen = false;
    this.hudMoreOpen = false;
    this.editorPanelCollapsed = false;
    this._popHandling = false;
    this._editorAutoCollapsed = false;
    this._touchForced = false;
    this._portraitBlocked = false;
    this.mpMobileTab = 'setup';
    this.platformState = null;
    this._suppressPeerDeathToastUntil = 0;
    this._hudEls = null;
    this._hudCache = {};
    this.gameViewport = null;

    this.narrator.onOutsmartMilestone = () => {
      this.save.unlockAchievement('outsmart_narrator');
    };

    this.save.onAchievement = (id) => {
      const ach = ACHIEVEMENTS.find((a) => a.id === id);
      if (ach) {
        const name = this.lang() === 'zh-TW' ? ach.nameZh : ach.nameEn;
        this.showToast(`${ach.icon} ${this.t('achUnlocked')} ${name}`);
      }
    };

    // Live sync whenever SaveManager imports or resets settings
    this.save.onSettingsChanged = (s) => {
      this.engine.lang = s.lang;
      this.engine.cameraZoom = s.cameraZoom ?? 1.55;
      this._refreshTexts();
    };

    this.input.onAnyInteraction = () => this.sound.unlock();
    this.input.onPausePressed = () => {
      if (this.screen === 'play' && !this.engine.cleared && !this.modalPaused) {
        this.togglePause();
      }
    };
    this.input.onRestartPressed = () => {
      if (this.screen === 'play' && !this.paused && !this.modalPaused && !this.engine.cleared) {
        this._handleManualRestart();
      }
    };

    // Tab visibility reliability: auto-pause & suspend audio when hidden
    this._onVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      this.mp.visibility(document.hidden);
      if (document.hidden) {
        this.input.clearAll();
        this.save.flush();
        this.sound.suspend();
        this._syncWakeLock(false);
        if (this.screen === 'play' && !this.paused && !this.engine.cleared) {
          this.togglePause(true);
        }
      } else {
        this.lastTime = performance.now();
        this.sound.resume();
        this._syncWakeLock(this.screen === 'play' && !this.paused);
      }
    };
  }

  lang() {
    return this.save.data.settings.lang || 'zh-TW';
  }

  t(key) {
    return TRANSLATIONS[this.lang()]?.[key] ?? TRANSLATIONS['zh-TW'][key] ?? key;
  }

  _syncDeviceClass() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    const s = this.save?.data?.settings || {};
    const state = resolvePlatformState({
      viewportW:window.visualViewport?.width,viewportH:window.visualViewport?.height,
      touchForced: !!this._touchForced,
      showTouchDock: s.showTouchDock !== false,
      touchLayout: s.touchLayout === 'floating' ? 'floating' : 'docked',
      swapTouchSides: !!s.swapTouchSides
    });
    this.platformState = state;
    const vv=window.visualViewport;
    if(vv&&vv.scale===1){
      document.documentElement.style.setProperty('--visible-h',Math.round(vv.height)+'px');
    }
    const appEl = this.root?.querySelector?.('#tn-app') || null;
    const gameRoot = this.root?.querySelector?.('#game-root') || null;
    applyPlatformAttributes(document, appEl, gameRoot, state);
    if(gameRoot && state.touchActive){
      const fit=thumbFit(vv?.width||window.innerWidth,vv?.height||window.innerHeight,state.orientation==='portrait',s);
      for(const key of ['wing','key','lift'])gameRoot.style.setProperty('--thumb-'+key,fit[key]+'px');
      gameRoot.dataset.smallWing=String(fit.compact);
    }
    const padKey=[state.touchActive,state.orientation,state.touchLayout,state.swapped,s.touchControlMode].join(':');
    if(this._padKey && this._padKey!==padKey){
      this.input.clearAll();
      this.mpEmoteOpen=this.mpPrankOpen=false;
      if(this.mp.isConnected())this._updateMpInGameBar();
    }
    this._padKey=padKey;
    if (this.input) this.input.isTouchDevice = state.isTouchDevice;
    if (this.engine) this.engine.isTouchDevice = state.isTouchDevice;
    return state.isTouchDevice;
  }

  _setHudMoreOpen(open) {
    this.hudMoreOpen = !!open;
    this.root?.querySelector?.('#hud-more-menu')?.classList?.toggle('open', this.hudMoreOpen);
    this.root?.querySelector?.('#hud-more-backdrop')?.classList?.toggle('open', this.hudMoreOpen);
    this.root?.querySelector?.('#btn-hud-more')?.setAttribute?.('aria-expanded', String(this.hudMoreOpen));
  }

  _mpNotice(status) {
    const zh = this.lang() === 'zh-TW';
    if (status === 'idle') return zh ? '閒置離線，可重新連線' : 'Idle disconnect. Rejoin when ready.';
    return zh ? '多人預算用完或暫時無法確認，單人仍可玩' : 'Multiplayer budget exhausted or unavailable. Solo play still works.';
  }

  _prankLabel(kind) {
    const map = {
      spike_parcel:this.lang()==='en'?'Spike parcel':'地刺包裹',
      fake_countdown: this.t('mpPrankCountdown'),
      fake_death: this.t('mpPrankDeath'),
      hud_scramble: this.t('mpPrankHud'),
      missile: this.t('mpPrankMissile'),
      reverse_brief: this.t('mpPrankReverse'),
      ice_feet: this.t('mpPrankIce')
    };
    return map[kind] || kind;
  }

  _syncToastOffset() {
    const appEl = this.root?.querySelector('#tn-app');
    if (!appEl) return;
    if (this.screen !== 'play') {
      appEl.style.removeProperty('--toast-top');
      return;
    }
    const hudLayer = this.root?.querySelector('#hud-layer');
    const bottom = hudLayer?.getBoundingClientRect?.().bottom || 50;
    appEl.style.setProperty('--toast-top', `${Math.max(48, Math.ceil(bottom + 6))}px`);
  }

  _isFullscreen() {
    if (typeof document === 'undefined') return false;
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  async _enterFullscreenAndLandscape({ userTriggered = false } = {}) {
    if (typeof document === 'undefined') return;
    try {
      const docEl = document.documentElement;
      if (!this._isFullscreen()) {
        const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (typeof req === 'function') {
          await Promise.resolve(req.call(docEl)).catch(() => {});
        }
      }
    } catch { /* ignore unsupported fullscreen */ }
    try {
      const isTouch = document.body?.classList?.contains('is-touch');
      if ((isTouch || userTriggered) && typeof screen !== 'undefined' && screen.orientation?.lock) {
        await Promise.resolve(screen.orientation.lock('landscape')).catch(() => {});
      }
    } catch { /* ignore unsupported orientation lock (e.g. iOS Safari) */ }
    if (userTriggered) {
      setTimeout(() => {
        const isCoarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches;
        const isPortrait = typeof window !== 'undefined' && !!window.matchMedia?.('(orientation: portrait)')?.matches;
        if (isCoarse && isPortrait) {
          this.showToast(this.t('rotateManualHint'));
        }
      }, 220);
    }
    this._syncOrientationGate();
    this._refreshTexts();
  }

  _syncOrientationGate() {
    if (typeof window === 'undefined' || !this.root) return false;
    const isCoarse = !!window.matchMedia?.('(pointer: coarse)')?.matches;
    const isPortrait = !!window.matchMedia?.('(orientation: portrait)')?.matches;
    const enforce = this.save.data.settings.enforceLandscape !== false;
    this._portraitBlocked = this.screen==='play' && isCoarse && isPortrait && enforce && !this.allowPortraitRun;
    const rotOv = this.root.querySelector('#rotate-overlay');
    if (rotOv) rotOv.classList.toggle('enforce-landscape', this._portraitBlocked);
    if (this._portraitBlocked) this.input?.clearAll?.();
    return this._portraitBlocked;
  }

  mount(rootEl) {
    this.root = rootEl;
    this._syncDeviceClass();
    this.input.attach();
    if (typeof window !== 'undefined' && window.matchMedia) {
      try {
        let frame=0;
        const syncLayout=()=>{
          if(frame)return;
          frame=requestAnimationFrame(()=>{
            frame=0;
            const prev=this.platformState;
            this._syncDeviceClass();
            if(prev?.orientation!==this.platformState.orientation||prev?.platform!==this.platformState.platform){
              this.input.clearAll();this._setHudMoreOpen(false);this._refreshTexts();
            }
            this._syncOrientationGate();
            this.gameViewport?.resize();
            if(this.screen==='editor')this.editor?.viewport?.resize();
          });
        };
        window.visualViewport?.addEventListener('resize',syncLayout);
        const mq = window.matchMedia('(pointer: coarse)');
        if (mq.addEventListener) mq.addEventListener('change', syncLayout);
        else if (mq.addListener) mq.addListener(syncLayout);
        const mqPort = window.matchMedia('(orientation: portrait)');
        if (mqPort.addEventListener) mqPort.addEventListener('change', syncLayout);
        else if (mqPort.addListener) mqPort.addListener(syncLayout);
        window.addEventListener('orientationchange', syncLayout);
        window.addEventListener('resize', syncLayout);
        document.addEventListener('fullscreenchange', syncLayout);
        document.addEventListener('webkitfullscreenchange', syncLayout);
      } catch {}
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
      const markActive = () => { this.mp.lastActivity = Date.now(); };
      document.addEventListener('keydown', markActive);
      document.addEventListener('pointerdown', markActive, {passive:true});
      document.addEventListener('pointerdown', (e) => {
        if (this.hudMoreOpen && !e.target?.closest?.('.tn-hud-more-wrap')) {
          this._setHudMoreOpen(false);
        }
        if (
          (this.mpEmoteOpen || this.mpPrankOpen) &&
          !e.target?.closest?.('#mp-ingame-bar') &&
          !e.target?.closest?.('#mp-quick-drawer') &&
          !e.target?.closest?.('#tc-mini-emote') &&
          !e.target?.closest?.('#tc-mini-prank')
        ) {
          this.mpEmoteOpen = false;
          this.mpPrankOpen = false;
          this._updateMpInGameBar();
        }
      }, { passive: true });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && (this.mpEmoteOpen || this.mpPrankOpen || this.hudMoreOpen)) {
          this.mpEmoteOpen = false;
          this.mpPrankOpen = false;
          this._setHudMoreOpen(false);
          this._updateMpInGameBar();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', () => this.sound.unlock(), { passive: true });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.installPromptEvent = e;
        this._refreshTexts();
      });
      window.addEventListener('appinstalled', () => {
        this.installedHere = true;
        this.installPromptEvent = null;
        this._refreshTexts();
      });
      window.addEventListener('popstate', () => {
        this._popHandling = true;
        try {
          if (this.screen === 'play' && !this.paused && !this.engine.cleared) {
            this.togglePause(true);
          } else if (this.screen !== 'menu') {
            this.paused = false;
            this.sound.stopMusic();
            this.showScreen('menu');
          }
        } finally {
          this._popHandling = false;
        }
      });
    }
    this._renderShell();
    this._bindGlobalUI();
    this._bindEditorShortcuts();
    this._syncOrientationGate();
    this.showScreen('menu');
    this._startLoop();
    this._checkUrlHashLevel();
  }

  _renderShell() {
    this.root.innerHTML = `
      <div id="tn-app" class="tn-app">
        <div id="tn-toast" class="tn-toast hidden"></div>
        <input id="tn-file-input" type="file" accept=".json,application/json" aria-label="Import JSON file" class="hidden" />

        <!-- MAIN MENU WITH LIVE ANIMATED PIXEL BACKGROUND -->
        <section id="screen-menu" class="tn-screen tn-center tn-menu-screen">
          <canvas id="menu-bg-canvas" class="tn-menu-bg" width="960" height="540"></canvas>
          <div class="tn-hero-card">
            <div class="tn-menu-brand">
              <div class="tn-badge">V5.2.0 • 118 STAGES + 2.5D • 6 BOSSES • ∞</div>
              <div class="tn-logo-row">
                <canvas id="arcade-miner" class="tn-arcade-art" width="18" height="18" aria-hidden="true"></canvas>
                <h1 id="menu-title" class="tn-title"></h1>
                <canvas id="arcade-mimic" class="tn-arcade-art" width="18" height="18" aria-hidden="true"></canvas>
              </div>
              <div id="menu-subtitle" class="tn-subtitle"></div>
              <p id="menu-tagline" class="tn-tagline"></p>
              <div id="menu-stats-bar" class="tn-stats-bar"></div>
              <div id="menu-controls-help" class="tn-help-line"></div>
            </div>
            <div class="tn-menu-actions">
              <div class="tn-menu-grid">
                <button id="btn-continue" class="tn-btn tn-btn-primary"></button>
                <button id="btn-skyway" class="tn-btn"></button>
                <button id="btn-midway" class="tn-btn"></button>
                <button id="btn-longhaul" class="tn-btn"></button>
                <button id="btn-kiln" class="tn-btn"></button>
                <button id="btn-chapters" class="tn-btn"></button>
                <button id="btn-modes" class="tn-btn"></button>
                <button id="btn-editor" class="tn-btn"></button>
                <button id="btn-achievements" class="tn-btn"></button>
                <button id="btn-settings" class="tn-btn"></button>
                <button id="btn-multiplayer" class="tn-btn tn-btn-mp"></button>
              </div>
              <div class="tn-menu-util-row">
                <button id="btn-menu-fullscreen" class="tn-btn tn-btn-sm tn-btn-fs-menu mobile-only-fs hidden"></button>
                <button id="btn-install-app" class="tn-btn tn-btn-sm tn-btn-install"></button>
              </div>
            </div>
          </div>
        </section>

        <!-- CHAPTER & LEVEL SELECT -->
        <section id="screen-chapters" class="tn-screen hidden">
          <div class="tn-topbar">
            <button data-nav="menu" class="tn-btn tn-btn-sm" id="ch-back"></button>
            <h2 id="ch-heading"></h2>
            <div></div>
          </div>
          <div id="ch-tabs" class="tn-tabs"></div>
          <div id="ch-desc" class="tn-ch-desc"></div>
          <div id="ch-levels-grid" class="tn-levels-grid"></div>
        </section>

        <!-- CHALLENGE MODES -->
        <section id="screen-modes" class="tn-screen hidden">
          <div class="tn-topbar">
            <button data-nav="menu" class="tn-btn tn-btn-sm" id="modes-back"></button>
            <h2 id="modes-heading"></h2>
            <div></div>
          </div>
          <div id="modes-scope" class="tn-scope-bar"></div>
          <div id="modes-grid" class="tn-modes-grid"></div>
        </section>

        <!-- ACHIEVEMENTS & STATS -->
        <section id="screen-achievements" class="tn-screen hidden">
          <div class="tn-topbar">
            <button data-nav="menu" class="tn-btn tn-btn-sm" id="ach-back"></button>
            <h2 id="ach-heading"></h2>
            <div></div>
          </div>
          <div id="ach-summary" class="tn-stats-bar"></div>
          <div id="ach-bar" class="tn-ach-bar"></div>
          <div id="ach-grid" class="tn-ach-grid"></div>
        </section>

        <!-- MULTIPLAYER LOBBY -->
        <section id="screen-multiplayer" class="tn-screen hidden">
          <div class="tn-topbar">
            <button data-nav="menu" class="tn-btn tn-btn-sm" id="mp-back"></button>
            <h2 id="mp-heading"></h2>
            <span id="mp-status-pill" class="tn-mp-status"></span>
          </div>
          <div id="mp-body"></div>
        </section>

        <!-- SETTINGS -->
        <section id="screen-settings" class="tn-screen hidden">
          <div class="tn-topbar">
            <button id="settings-back" class="tn-btn tn-btn-sm"></button>
            <h2 id="settings-heading"></h2>
            <div></div>
          </div>
          <div id="settings-body" class="tn-settings-body"></div>
        </section>

        <!-- GAMEPLAY (Dual-End HUD + CSS Grid Handheld Docks + Floating Joystick + Thumb-Arc) -->
        <section id="screen-play" class="tn-screen tn-play-screen hidden">
          <div id="game-root" class="tn-stage-wrap layout-docked">
            <!-- Slim Top HUD Bar (Outside Canvas) -->
            <header id="hud-layer" class="tn-hud-area">
              <div class="tn-hud">
                <div class="tn-hud-left">
                  <span id="hud-level" class="tn-hud-pill">1-1</span>
                  <span id="hud-mode" class="tn-hud-pill tn-pill-accent hidden"></span>
                </div>
                <div class="tn-hud-center">
                  <span id="hud-deaths" class="tn-hud-pill">💀 0</span>
                  <span id="hud-timer" class="tn-hud-pill">⏱ 0.0s</span>
                </div>
                <div class="tn-hud-right">
                  <span id="hud-key-hints" class="tn-hud-pill desktop-only key-hints"></span>
                  <div class="tn-hud-more-wrap">
                    <button id="btn-hud-more" class="tn-btn tn-btn-xs tn-more-btn" aria-label="More" aria-expanded="false" aria-controls="hud-more-menu">⋯</button>
                    <div id="hud-more-backdrop" class="tn-sheet-backdrop" aria-hidden="true"></div>
                    <div id="hud-more-menu" class="tn-hud-more-menu" role="dialog" aria-label="Quick controls">
                      <div class="tn-sheet-head">
                        <span id="hud-sheet-title">快捷控制</span>
                        <button type="button" id="btn-hud-more-close" class="tn-drawer-close" aria-label="Close">✕</button>
                      </div>
                      <button id="btn-touch-style" class="tn-btn tn-btn-xs"></button>
                      <button id="btn-touch-layout" class="tn-btn tn-btn-xs"></button>
                      <button id="btn-touch-swap" class="tn-btn tn-btn-xs"></button>
                      <button id="btn-zoom" class="tn-btn tn-btn-xs">🔍 1.6x</button>
                      <button id="btn-toggle-dock" class="tn-btn tn-btn-xs" title="Touch Dock" aria-label="Toggle Touch Controls">🎮</button>
                      <button id="btn-hint" class="tn-btn tn-btn-xs"></button>
                      <button id="btn-quick-restart" class="tn-btn tn-btn-xs" aria-label="Restart">↻<span class="tn-drawer-label" id="lbl-quick-restart"></span></button>
                    </div>
                  </div>
                  <button id="btn-stop-test" class="tn-btn tn-btn-xs tn-btn-warn hidden"></button>
                  <button id="btn-hud-fullscreen" class="tn-btn tn-btn-xs mobile-only-fs" aria-label="Fullscreen">⛶</button>
                  <button id="btn-pause" class="tn-btn tn-btn-xs" aria-label="Pause">⏸</button>
                </div>
              </div>
              <div id="mp-ingame-bar" class="tn-mp-bar hidden"></div>
            </header>

            <!-- Dedicated Unobstructed Game Stage -->
            <div id="game-stage" class="tn-game-stage">
              <canvas id="game-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
            </div>

            <!-- Left Control Dock (Dynamic Floating Joystick / Slide D-Pad) -->
            <div id="touch-left-dock" class="tn-touch-dock tn-touch-dock-left">
              <div id="floating-joy-zone" class="touch-control" role="application" aria-roledescription="joystick" aria-label="Virtual Joystick">
                <div id="joystick-visual" class="joystick-base is-idle">
                  <span class="joy-arrow-l" aria-hidden="true">◀</span>
                  <span class="joy-arrow-r" aria-hidden="true">▶</span>
                  <div id="tc-joystick-knob" class="joystick-knob"></div>
                </div>
              </div>
              <div id="tc-dpad" class="touch-control hidden">
                <button id="tc-left" class="tn-tc-btn" aria-label="Left">◀</button>
                <button id="tc-right" class="tn-tc-btn" aria-label="Right">▶</button>
              </div>
            </div>

            <!-- Right Control Dock (Thumb-Arc + Contextual Hint, Emote & Prank Attack) -->
            <div id="touch-right-dock" class="tn-touch-dock tn-touch-dock-right">
              <div id="thumb-arc" class="touch-control">
                <div class="tc-ctx-row">
                  <button id="tc-context-hint" class="action-btn btn-context btn-context-hint" aria-label="Hint">💡</button>
                  <button id="tc-mini-emote" class="action-btn btn-context btn-sub-top" aria-label="Emote">😀</button>
                  <button id="tc-mini-prank" class="action-btn btn-context btn-sub-prank" aria-label="Prank Attack" aria-expanded="false">😈<span id="tc-prank-badge" class="tc-badge">1</span></button>
                </div>
                <button id="tc-mini-restart" class="action-btn btn-sub-left" aria-label="Restart">↻<small></small></button>
                <button id="tc-jump" class="action-btn btn-primary primary air-ready" aria-label="Jump"><span class="jump-glyph">▲</span><small>JUMP</small><span class="air-dot" aria-hidden="true"></span></button>
              </div>
            </div>

            <!-- Quick Mobile Multiplayer Attack / Emote Drawer -->
            <div id="mp-quick-drawer" class="tn-mp-drawer hidden" role="dialog" aria-label="Multiplayer Quick Actions"></div>

            <!-- Pause Overlay (Desktop Modal / Mobile Portrait Sheet / Mobile Landscape Split Card) -->
            <div id="overlay-pause" class="tn-overlay hidden">
              <div class="tn-modal tn-modal-split">
                <div class="tn-modal-info">
                  <div class="tn-modal-grabber" aria-hidden="true"></div>
                  <h2 id="pause-title"></h2>
                  <section id="run-analysis" hidden>
                    <p class="tn-modal-sub" id="run-caption"></p>
                    <canvas width="880" height="208" id="run-map"></canvas>
                    <input type="range" min="0" max="100" value="100" id="run-scrub" aria-label="Replay timeline" />
                  </section>
                </div>
                <div class="tn-modal-actions">
                  <button id="btn-resume" class="tn-btn tn-btn-primary"></button>
                  <button id="btn-pause-restart" class="tn-btn"></button>
                  <button id="btn-pause-from-start" class="tn-btn tn-btn-warn hidden"></button>
                  <button id="btn-pause-settings" class="tn-btn"></button>
                  <button id="btn-pause-menu" class="tn-btn"></button>
                </div>
              </div>
            </div>

            <!-- Level Clear Overlay -->
            <div id="overlay-clear" class="tn-overlay hidden">
              <div class="tn-modal tn-modal-split">
                <div class="tn-modal-info">
                  <div class="tn-modal-grabber" aria-hidden="true"></div>
                  <canvas id="arcade-clear" class="tn-arcade-art" width="99" height="10" aria-hidden="true"></canvas>
                  <div id="clear-chapter"></div>
                  <h2 id="clear-title"></h2>
                  <div id="clear-stage"></div>
                  <p id="clear-stats" class="tn-modal-sub"></p>
                  <p id="run-result" class="tn-modal-sub"></p>
                  <div id="clear-feats"></div>
                  <div id="clear-comment"></div>
                </div>
                <div class="tn-modal-actions">
                  <button id="btn-next-level" class="tn-btn tn-btn-primary"></button>
                  <button id="btn-replay-level" class="tn-btn"></button>
                  <button id="btn-clear-menu" class="tn-btn"></button>
                  <button id="btn-run-card" class="tn-btn"></button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- V2 LEVEL EDITOR -->
        <section id="screen-editor" class="tn-screen tn-editor-screen hidden">
          <div class="tn-topbar tn-editor-bar">
            <button data-nav="menu" class="tn-btn tn-btn-xs" id="ed-back"></button>
            <button id="ed-toggle-panel" class="tn-btn tn-btn-xs tn-ed-toggle"></button>
            <button id="ed-playtest" class="tn-btn tn-btn-xs tn-btn-primary"></button>
            <button id="ed-undo" class="tn-btn tn-btn-xs"></button>
            <button id="ed-redo" class="tn-btn tn-btn-xs"></button>
            <button id="ed-save" class="tn-btn tn-btn-xs"></button>
            <button id="ed-start" class="tn-btn tn-btn-xs"></button>
            <input id="ed-name" class="tn-input tn-input-sm" type="text" aria-label="Level name" value="我的惡意關卡" />
            <select id="ed-chapter" class="tn-select" aria-label="Chapter">
              <option value="1">Ch.1</option><option value="2">Ch.2</option><option value="3">Ch.3</option>
              <option value="4">Ch.4</option><option value="5">Ch.5</option><option value="6">Ch.6</option>
            </select>
            <select id="ed-size" class="tn-select" aria-label="Map size">
              <option value="32x18">32×18</option>
              <option value="44x18">44×18</option>
              <option value="32x22">32×22</option>
            </select>
            <button id="ed-copy" class="tn-btn tn-btn-xs"></button>
            <button id="ed-paste" class="tn-btn tn-btn-xs"></button>
            <button id="ed-del" class="tn-btn tn-btn-xs"></button>
            <button id="ed-validate" class="tn-btn tn-btn-xs"></button>
            <button id="ed-load" class="tn-btn tn-btn-xs"></button>
            <button id="ed-share" class="tn-btn tn-btn-xs"></button>
            <button id="ed-export" class="tn-btn tn-btn-xs"></button>
            <button id="ed-import" class="tn-btn tn-btn-xs"></button>
            <button id="ed-clear" class="tn-btn tn-btn-xs"></button>
          </div>
          <div class="ed-status"><span id="ed-guide"></span><span id="ed-draft"></span>
            <button class="tn-cat-btn" id="ed-minus" aria-label="Zoom out">−</button>
            <button class="tn-cat-btn" id="ed-fit" aria-label="Fit">100%</button>
            <button class="tn-cat-btn" id="ed-plus" aria-label="Zoom in">+</button>
            <button class="tn-cat-btn" id="ed-pan"></button>
          </div>
          <div class="tn-editor-workspace">
            <div class="tn-editor-sidebar">
              <div id="ed-tabs"></div>
              <div id="ed-build">
              <div id="ed-tools" class="tn-tool-grid"></div>
              <div id="ed-tile-brush" class="tn-tile-brush"></div>
              <div id="ed-layers" class="tn-layer-row"></div>
              </div>
              <div id="ed-catalog" hidden>
              <input id="ed-find" type="search" class="tn-input" aria-label="Search traps" />
              <div id="ed-presets" class="tn-preset-row"></div>
              <div id="ed-trap-cats" class="tn-cat-tabs"></div>
              <div id="ed-trap-list" class="tn-trap-list"></div>
              </div>
              <div id="ed-inspector" class="tn-inspector hidden"></div>
            </div>
            <div class="tn-editor-canvas-wrap">
              <canvas id="editor-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
            </div>
          </div>
        </section>

        <!-- NATIVE APP-LIKE BOTTOM TABBAR -->
        <nav id="app-tabbar" class="tn-app-tabbar" aria-label="Main navigation">
          <button class="tn-tabbar-btn" data-tab="menu"><span class="ico">🏠</span><span id="tab-home"></span></button>
          <button class="tn-tabbar-btn" data-tab="chapters"><span class="ico">🗺️</span><span id="tab-chapters"></span></button>
          <button class="tn-tabbar-btn" data-tab="multiplayer"><span class="ico">🌐</span><span id="tab-mp"></span></button>
          <button class="tn-tabbar-btn" data-tab="modes"><span class="ico">⚡</span><span id="tab-modes"></span></button>
          <button class="tn-tabbar-btn" data-tab="settings"><span class="ico">⚙️</span><span id="tab-settings"></span></button>
        </nav>

        <!-- MANDATORY MOBILE LANDSCAPE ROTATION & FULLSCREEN GATE -->
        <div id="rotate-overlay" role="dialog" aria-modal="true" aria-labelledby="rotate-title" aria-live="polite">
          <div class="rotate-ico" aria-hidden="true">📱</div>
          <h2 id="rotate-title"></h2>
          <p id="rotate-desc" class="tn-modal-sub"></p>
          <button id="btn-enter-landscape-fs" class="tn-btn tn-btn-primary"></button>
          <button id="btn-portrait-run" class="tn-btn"></button>
          <p id="rotate-ios-hint" class="tn-help-line"></p>
        </div>

        <!-- GENERIC IN-PAGE MODAL -->
        <div id="modal-generic" class="tn-overlay hidden">
          <div class="tn-modal tn-modal-wide">
            <div class="tn-modal-grabber" aria-hidden="true"></div>
            <h3 id="mg-title"></h3>
            <p id="mg-desc" class="tn-modal-sub"></p>
            <textarea id="mg-textarea" class="tn-textarea hidden" aria-labelledby="mg-title" rows="7"></textarea>
            <div id="mg-list" class="tn-list-box hidden"></div>
            <div class="tn-modal-row">
              <button id="mg-upload" class="tn-btn tn-btn-sm hidden">📂 .json</button>
              <button id="mg-cancel" class="tn-btn"></button>
              <button id="mg-confirm" class="tn-btn tn-btn-primary"></button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.menuBgCanvas = this.root.querySelector('#menu-bg-canvas');
    drawArcadeDecals(this.root);
    this.root.querySelectorAll('.tn-tabbar-btn').forEach(btn=>{
      btn.insertAdjacentHTML('afterbegin',cabinetIcon(btn.dataset.tab));
    });
    this.gameCanvas = this.root.querySelector('#game-canvas');
    this.gameViewport = new Viewport2D(this.gameCanvas, {
      designWidth: VIEW_W,
      designHeight: VIEW_H,
      portraitDesignWidth: 640,
      portraitDesignHeight: 540,
      mode: 'expand',
      maxDpr: 2,
      onResize: () => this._syncViewportMetrics()
    });
    this.renderer = new GameRenderer(this.gameCanvas, this.save.data.settings, this.gameViewport);
    this.editorCanvas = this.root.querySelector('#editor-canvas');
    this.editor = new LevelEditor(this.editorCanvas, () => {
      this._renderEditorInspector();
      this._editorStatus(true);
    });
    this.editor.onToolChange=()=>{this.edCatalog=false;this._renderEditorUI();};
    try{
      const draft=JSON.parse(localStorage.getItem('tn-editor-draft-v1')||'null');
      if(draft?.tiles?.length===draft?.height && draft?.spawn && draft.exit && Array.isArray(draft.traps)&&
        draft.tiles.every(row=>Array.isArray(row)&&row.length===draft.width)){
        this.editor.loadLevel(draft);
        this.editor.undoStack.length=0;
      }
    }catch{}
    this._hudEls = {
      level: this.root.querySelector('#hud-level'),
      mode: this.root.querySelector('#hud-mode'),
      deaths: this.root.querySelector('#hud-deaths'),
      timer: this.root.querySelector('#hud-timer'),
      hint: this.root.querySelector('#btn-hint'),
      contextHint: this.root.querySelector('#tc-context-hint'),
      jumpBtn: this.root.querySelector('#tc-jump'),
      prankBtn: this.root.querySelector('#tc-mini-prank'),
      prankBadge: this.root.querySelector('#tc-prank-badge')
    };
    this._hudCache = {};
    this._syncDeviceClass();
  }

  _bindGlobalUI() {
    const $ = (s) => this.root.querySelector(s);

    this.root.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.play('ui');
        this.showScreen(btn.getAttribute('data-nav'));
      });
    });

    $('#btn-continue').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.play('ui');
      if (document.body.classList.contains('is-touch') && this.save.data.settings.enforceLandscape !== false) {
        this._enterFullscreenAndLandscape();
      }
      const idx = Math.min(ALL_LEVELS.length - 1, Math.max(0, this.save.data.unlockedLevel - 1));
      this.startLevel(idx, 'normal');
    });
    $('#btn-longhaul').addEventListener('click',()=>{
      this.sound.unlock();this.sound.play('ui');
      this.selectedChapterTab=-1;this.showScreen('chapters');
    });
    $('#btn-midway').addEventListener('click',()=>{
      this.sound.unlock();this.sound.play('ui');
      this.selectedChapterTab=0;
      this.showScreen('chapters');
    });
    $('#btn-chapters').addEventListener('click', () => {
      this.sound.unlock();this.sound.play('ui');
      if(this.selectedChapterTab<=0)this.selectedChapterTab=1;
      this.showScreen('chapters');
    });
    $('#btn-modes').addEventListener('click', () => { this.sound.unlock(); this.sound.play('ui'); this.showScreen('modes'); });
    $('#btn-editor').addEventListener('click', () => { this.sound.unlock(); this.sound.play('ui'); this.showScreen('editor'); });
    $('#btn-achievements').addEventListener('click', () => { this.sound.unlock(); this.sound.play('ui'); this.showScreen('achievements'); });
    $('#btn-multiplayer').addEventListener('click', () => { this.sound.unlock(); this.sound.play('ui'); this.showScreen('multiplayer'); });
    $('#btn-install-app')?.addEventListener('click', () => this._openInstallModal());
    this.root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.play('ui');
        this._triggerHaptic('ui');
        const tab = btn.getAttribute('data-tab');
        if (tab === 'settings') this._returnFromSettings = 'menu';
        this.showScreen(tab);
      });
    });
    $('#btn-hud-more')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this._setHudMoreOpen(!this.hudMoreOpen);
    });
    $('#btn-hud-more-close')?.addEventListener('click', () => this._setHudMoreOpen(false));
    $('#hud-more-backdrop')?.addEventListener('click', () => this._setHudMoreOpen(false));
    $('#ed-toggle-panel')?.addEventListener('click', () => {
      this.editorPanelCollapsed = !this.editorPanelCollapsed;
      this.root.querySelector('.tn-editor-sidebar')?.classList.toggle('collapsed', this.editorPanelCollapsed);
      requestAnimationFrame(() => this.editor.viewport?.resize());
    });
    $('#btn-touch-style')?.addEventListener('click', () => {
      const s = this.save.data.settings;
      s.touchControlMode = s.touchControlMode === 'dpad' ? 'joystick' : 'dpad';
      this.save.save();
      this._setHudMoreOpen(false);
      this._refreshTexts();
    });
    $('#btn-touch-layout')?.addEventListener('click', () => {
      const s = this.save.data.settings;
      s.touchLayout = s.touchLayout === 'floating' ? 'docked' : 'floating';
      this.save.save();
      this._setHudMoreOpen(false);
      this._refreshTexts();
      requestAnimationFrame(() => {
        this.gameViewport?.resize();
        this._syncViewportMetrics();
      });
    });
    $('#btn-touch-swap')?.addEventListener('click', () => {
      const s = this.save.data.settings;
      s.swapTouchSides = !s.swapTouchSides;
      this.save.save();
      this._setHudMoreOpen(false);
      this._refreshTexts();
      requestAnimationFrame(() => {
        this.gameViewport?.resize();
        this._syncViewportMetrics();
      });
    });
    $('#btn-portrait-run').addEventListener('click',()=>{
      this.allowPortraitRun=true;
      this.sound.unlock();this.input.clearAll();
      this._syncOrientationGate();this.gameViewport?.resize();
    });
    $('#btn-enter-landscape-fs')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.play('ui');
      this._enterFullscreenAndLandscape({ userTriggered: true });
    });
    const toggleFullscreen = () => {
      this.sound.unlock();
      this.sound.play('ui');
      if (this._isFullscreen()) {
        try { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); } catch { /* ignore */ }
      } else {
        this._enterFullscreenAndLandscape({ userTriggered: true });
      }
    };
    $('#btn-menu-fullscreen')?.addEventListener('click', toggleFullscreen);
    $('#btn-hud-fullscreen')?.addEventListener('click', toggleFullscreen);
    this.root.querySelectorAll('#hud-more-menu > button').forEach((b) => {
      b.addEventListener('click', () => {
        this._setHudMoreOpen(false);
      });
    });
    $('#btn-settings').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.play('ui');
      this._returnFromSettings = 'menu';
      this.showScreen('settings');
    });
    $('#settings-back').addEventListener('click', () => {
      this.sound.play('ui');
      this.showScreen(this._returnFromSettings || 'menu');
    });

    // Gameplay HUD
    for(const special of ['kiln','skyway'])$('#btn-'+special).addEventListener('click',()=>{
      if(this.mp.isConnected()){this.showToast(this.lang()==='zh-TW'?'請先離開聯機房間':'Leave the room first');return;}
      this.sound.unlock();this.sound.play('ui');
      if(document.body.classList.contains('is-touch')&&this.save.data.settings.enforceLandscape!==false)this._enterFullscreenAndLandscape();
      this.startLevel(0,special);
    });
    $('#btn-pause').addEventListener('click', () => this.togglePause());
    $('#btn-zoom').addEventListener('click', () => {
      const presets = this.gameViewport?.isPortrait ? [1.15, 1.35, 1.0] : [1.55, 1.85, 1.0];
      const cur = this.engine.kiln?this.engine.cameraZoom:this.engine.getEffectiveZoom();
      const idx = presets.findIndex((z) => Math.abs(z - cur) < 0.09);
      const next = presets[(idx + 1) % presets.length];
      this.save.data.settings.cameraZoom = next;
      this.engine.cameraZoom = next;
      this.save.save();
      this._refreshTexts();
    });
    $('#btn-toggle-dock').addEventListener('click', () => {
      const s = this.save.data.settings;
      const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
      if (isCoarse) {
        s.showTouchDock = s.showTouchDock === false;
      } else {
        this._touchForced = !this._touchForced;
        s.showTouchDock = true;
      }
      this.save.save();
      this._refreshTexts();
      requestAnimationFrame(() => {
        this.gameViewport?.resize();
        this._syncViewportMetrics();
      });
    });
    $('#btn-quick-restart').addEventListener('click', () => {
      if (!this.paused && !this.modalPaused) this._handleManualRestart();
    });
    const openHint = () => {
      const lv = this.engine.level;
      if (!lv) return;
      if (this.sessionDeaths < 3 && this.playMode !== 'playtest') {
        this.showToast(`${this.t('hintLocked')} (${this.sessionDeaths}/3)`);
        return;
      }
      this.levelHintUsed = true;
      if (this.playMode !== 'playtest') this.save.recordHintUsed();
      this._updateHUD();
      const fullHint = this.lang() === 'zh-TW' ? lv.hintZh : lv.hintEn;
      if (this.sessionDeaths < 6 && this.playMode !== 'playtest') {
        const clue = fullHint.slice(0, Math.max(8, Math.floor(fullHint.length * 0.42))) + '… ' + this.t('hintRiddleSuffix');
        this.openModal(`${this.t('hintTier1Label')} (${this.sessionDeaths}/6)`, clue, { onlyOk: true });
      } else {
        this.openModal(this.t('hintTier2Label'), fullHint, { onlyOk: true });
      }
    };
    $('#btn-hint').addEventListener('click', openHint);
    $('#btn-stop-test').addEventListener('click', () => {
      this.sound.stopMusic();
      this.showScreen('editor');
    });

    // Pause modal
    $('#run-scrub').addEventListener('input', e => this._drawHistory(Number(e.target.value)/100));
    $('#btn-resume').addEventListener('click', () => this.togglePause(false));
    $('#btn-pause-restart').addEventListener('click', () => {
      this.togglePause(false);
      this.engine.resetLevel();
    });
    $('#btn-pause-from-start').addEventListener('click', () => {
      this.togglePause(false);
      this.startLevel(this.currentLevelIdx, this.playMode);
    });
    $('#btn-pause-settings').addEventListener('click', () => {
      this._returnFromSettings = 'play';
      this.showScreen('settings');
    });
    $('#btn-pause-menu').addEventListener('click', () => {
      this.paused = false;
      this.save.flush();
      this.sound.stopMusic();
      this.showScreen(this.playMode==='circuit'?'multiplayer':'menu');
    });

    // Clear modal
    $('#btn-run-card').addEventListener('click', () => {
      const lv=this.engine.level;
      const c=document.createElement('canvas');
      c.width=1200; c.height=630;
      const g=c.getContext('2d');
      const cart=this.save.data.settings.arcadeStyle;
      const pal=CHAPTER_PALETTES[lv.chapter] || CHAPTER_PALETTES[1];
      g.fillStyle='#0c1221';g.fillRect(0,0,c.width,c.height);
      if(cart){
        cartridgeSky(g,lv.chapter,0,1200,555,true);
        g.fillStyle='#110d29ee';g.fillRect(32,35,1136,494);
        g.imageSmoothingEnabled=false;
        g.drawImage(this.root.querySelector('#arcade-clear'),744,56,396,40);
      }
      g.fillStyle=pal.accent;g.fillRect(0,0,1200,12);
      g.strokeStyle='rgba(56,189,248,0.28)';g.lineWidth=2;g.strokeRect(24,28,1152,506);
      const bracket=(x,y,dx,dy,col)=>{g.strokeStyle=col;g.lineWidth=4;g.beginPath();g.moveTo(x+dx*28,y);g.lineTo(x,y);g.lineTo(x,y+dy*28);g.stroke();};
      bracket(20,24,1,1,'#38bdf8');bracket(1180,24,-1,1,'#fbbf24');
      bracket(20,538,1,-1,'#fbbf24');bracket(1180,538,-1,-1,'#38bdf8');
      g.fillStyle='#e2e8f0';
      g.font=cart?'bold 30px monospace':'bold 30px sans-serif';g.fillText('TRUST NOTHING  /  '+this._chapterLabel(lv),60,84,cart?665:1080);
      g.fillStyle='#fff';g.font='bold 56px sans-serif';
      g.fillText(lv.id+'   '+(this.lang()==='en'?lv.nameEn:lv.nameZh),60,174,1080);
      g.fillStyle=cart?'#ffce54':pal.accent;g.font='bold 92px monospace';
      g.fillText(this.engine.levelElapsed.toFixed(2)+' s',60,302);
      g.fillStyle='#e2e8f0';g.font='bold 34px sans-serif';
      g.fillText(this.t('deaths')+'   '+this.sessionDeaths,64,380);
      g.fillText(this.root.querySelector('#run-result').textContent,64,455,1060);
      g.fillStyle=pal.tileMain;g.fillRect(0,555,1200,75);
      g.fillStyle=pal.tileTop;g.fillRect(0,555,1200,12);
      g.fillStyle='rgba(248,250,252,0.88)';g.font='bold 20px monospace';
      g.fillText('TRUST NOTHING V5.2.0  ·  liu11-21.github.io/trust-nothing',60,602,1080);
      if(cart)g.drawImage(this.root.querySelector('#arcade-miner'),896,205,216,216);
      else this.renderer._drawPipo(g,904,252,1,1,'run1',9,1,1,0,this.save.data.settings.skin||false);
      const link=document.createElement('a');
      link.download='trust-nothing-'+this.playMode+'-'+this.currentLevelIdx+'.png';
      link.href=c.toDataURL('image/png'); link.click();
    });
    $('#btn-next-level').addEventListener('click', () => {
      if (this.mp.isConnected() && this.mp.tournament?.active) {
        if (this.mp.you?.isHost) this._advanceRound();
        return;
      }
      this.root.querySelector('#overlay-clear').classList.add('hidden');
      if(this.playMode==='circuit'){
        this.sound.stopMusic();this.showScreen('multiplayer');return;
      }
      if (this.playMode === 'daily') {
        if (this.daily.index < 2) {
          this.daily.index++;
          this.startLevel(this.daily.order[this.daily.index], 'daily');
        } else {
          this.sound.stopMusic();
          this.showScreen('modes');
        }
        return;
      }
      if (this.playMode === 'playtest') {
        this.showScreen('editor');
        return;
      }
      if(this.playMode==='kiln'||this.playMode==='skyway'){this.sound.stopMusic();this.showScreen('menu');return;}
      const nextIdx = this.currentLevelIdx + 1;
      if(this.playMode==='longhaul'){
        if(nextIdx<LONG_ROUTES.length)this.startLevel(nextIdx,'longhaul');
        else {this.sound.stopMusic();this.selectedChapterTab=-1;this.showScreen('chapters');}
        return;
      }
      if(this.playMode==='midway'){
        if(nextIdx<MID_ROUTES.length)this.startLevel(nextIdx,'midway');
        else {this.sound.stopMusic();this.selectedChapterTab=0;this.showScreen('chapters');}
        return;
      }
      if (this.playMode === 'archive') {
        if (nextIdx<50 && (nextIdx!==40 || archivesOpen(this.save.data.trials.archives))) {
          this.startLevel(nextIdx,'archive');
        } else {
          this.sound.stopMusic();
          this.showScreen('modes');
        }
        return;
      }
      if (this.playMode === 'boss') {
        if (nextIdx < WARDENS.length) this.startLevel(nextIdx, 'boss');
        else { this.sound.stopMusic(); this.showScreen('modes'); }
        return;
      }
      const inScope = nextIdx < ALL_LEVELS.length && (
        this.challengeScope === 0 ||
        (this.playMode !== 'speedrun' && this.playMode !== 'zero_death') ||
        ALL_LEVELS[nextIdx].chapter === this.challengeScope
      );
      if (inScope) {
        this.startLevel(nextIdx, this.playMode);
      } else {
        if (this.playMode === 'speedrun' && this.challengeScope > 0) {
          this.showToast(`⚡ Ch.${this.challengeScope}: ${this.speedrunTotal.toFixed(2)}s`);
        }
        this.save.flush();
        this.sound.stopMusic();
        this.showScreen('menu');
      }
    });
    $('#btn-replay-level').addEventListener('click', () => {
      this.root.querySelector('#overlay-clear').classList.add('hidden');
      if (this.playMode === 'speedrun') this.speedrunTotal -= this.engine.levelElapsed;
      this.startLevel(this.currentLevelIdx, this.playMode);
    });
    $('#btn-clear-menu').addEventListener('click', () => {
      this.root.querySelector('#overlay-clear').classList.add('hidden');
      this.save.flush();
      this.sound.stopMusic();
      this.showScreen('menu');
    });

    // Multi-touch pointer-isolated controls (dynamic follow-center joystick + autoSprint)
    this.input.bindFloatingJoystick($('#floating-joy-zone'), $('#joystick-visual'), $('#tc-joystick-knob'), {
      deadzone: 0.14,
      axisThreshold: 0.18,
      sprintThreshold: 0.92,
      clampToZone: true,
      followCenter: true,
      onActivate: () => this.sound.unlock(),
      onDirectionChange: () => this._triggerHaptic('tick')
    });
    this.input.bindDpad($('#tc-dpad'), $('#tc-left'), $('#tc-right'), {
      onActivate: () => this.sound.unlock(),
      onDirectionChange: () => this._triggerHaptic('tick')
    });
    this.input.bindActionButton($('#tc-jump'), 'jump', {
      onPress: () => { this.sound.unlock(); this._triggerHaptic('ui'); }
    });

    $('#tc-context-hint')?.addEventListener('click', () => {
      this._triggerHaptic('ui');
      openHint();
    });
    this.input.bindRestart($('#tc-mini-restart'), () => {
      this._triggerHaptic('ui');
      if (this.screen==='play' && !this.paused && !this.modalPaused && !this.engine.cleared) this._handleManualRestart();
    },()=>this.showToast(this.lang()==='en'?'Hold to restart':'長按重來，滑開取消'));
    $('#tc-mini-emote')?.addEventListener('click', () => {
      this._triggerHaptic('ui');
      this.mpEmoteOpen = !this.mpEmoteOpen;
      this.mpPrankOpen = false;
      this._updateMpInGameBar();
    });
    $('#tc-mini-prank')?.addEventListener('click', () => {
      this._triggerHaptic('ui');
      this.mpPrankOpen = !this.mpPrankOpen;
      this.mpEmoteOpen = false;
      this._updateMpInGameBar();
    });

    // Editor toolbar
    for(const [id,step] of [['plus',.5],['minus',-.5],['fit',0]]){
      $('#ed-'+id).onclick=()=>{this.editor.setZoom(step?this.editor.zoom+step:1);this._editorStatus();};
    }
    $('#ed-pan').onclick=()=>{
      this.editor.panMode=!this.editor.panMode;
      this._editorStatus();this.editor.render();
    };
    $('#ed-find').addEventListener('input',()=>this._renderEditorUI());
    $('#ed-start').addEventListener('click',()=>{
      const zh=this.lang()==='zh-TW';
      this.openModal(zh?'選擇起點':'Choose a starting point',zh?'可按復原回到目前草稿。':'Undo returns to the current draft.',{
        items:[['blank','空白地圖','Blank canvas'],['bridge','斷橋與落刺','Broken bridge'],['vault','真假寶庫','Twin keys'],['wire','別信路牌','False advice']].map(([id,cn,en])=>({
          label:zh?cn:en,onClick:()=>{
            this.editor.loadLevel(editorStarter(id));
            this.editor.tool='tile';this.edCatalog=false;this._renderEditorUI();
          }
        }))
      });
    });
    $('#ed-name').addEventListener('input', (e) => {
      this.editor.level.nameZh = e.target.value;
      this.editor.level.nameEn = e.target.value;
      this._editorStatus(true);
    });
    $('#ed-chapter').addEventListener('change', (e) => {
      this.editor.level.chapter = Number(e.target.value);
      this._editorStatus(true);
    });
    $('#ed-size').addEventListener('change', (e) => {
      const [w, h] = e.target.value.split('x').map(Number);
      this.editor.resizeMap(w, h);
    });
    $('#ed-undo').addEventListener('click', () => this.editor.undo());
    $('#ed-redo').addEventListener('click', () => this.editor.redo());
    $('#ed-copy').addEventListener('click', () => {
      if (this.editor.copySelected()) this.showToast(this.lang() === 'zh-TW' ? '已複製選取物件' : 'Copied selection');
    });
    $('#ed-paste').addEventListener('click', () => this.editor.pasteSelected());
    $('#ed-del').addEventListener('click', () => this.editor.deleteSelected());
    $('#ed-clear').addEventListener('click', () => this.openModal(this.t('clearMap'),
      this.lang()==='zh-TW'?'清空目前地圖？仍可按復原。':'Clear this map? You can undo.',{onConfirm:()=>this.editor.clearMap()}));
    $('#ed-validate').addEventListener('click', () => {
      const res = validateLevel(this.editor.level, true);
      const msgs = [...res.errors, ...res.warnings].map((k) => this.t(k));
      if (res.valid) {
        msgs.push(res.solvable ? this.t('valSolvable') : this.t('valUnverified'));
      }
      this.showToast(msgs.join(' | '));
    });
    $('#ed-save').addEventListener('click', () => {
      const copy = JSON.parse(JSON.stringify(this.editor.level));
      copy.thumbnail = this.editor.generateThumbnail();
      this.save.saveCustomLevel(copy);
      this.showToast(this.lang() === 'zh-TW' ? '自訂關卡與預覽圖已保存！' : 'Custom level & thumbnail saved!');
    });
    $('#ed-load').addEventListener('click', () => this._openCustomManager());
    $('#ed-share').addEventListener('click', () => {
      try {
        const shared = { ...this.editor.level };
        if (!verifyAuthorRun(shared, shared.authorRun)) delete shared.authorRun;
        const code = encodeShareCode(shared);
        const url = `${location.href.split('#')[0]}#level=${encodeURIComponent(code)}`;
        this._copyText(url);
        this.showToast(this.t('shareCopied'));
        const status = shared.authorRun ? (this.lang()==='en'?'Verified clear':'已驗證通關') :
          (this.lang()==='en'?'Draft · no verified replay':'草稿 · 未附驗證路線');
        this.openModal(this.t('shareCode'), status + ' · ' + this.t('shareCopied'), { textareaValue: code, onlyOk: true });
      } catch {
        this.showToast(this.t('shareInvalid'));
      }
    });
    $('#ed-export').addEventListener('click', () => {
      const str = JSON.stringify(this.editor.level, null, 2);
      this._downloadFile(str, `${this.editor.level.id || 'custom-level'}.json`);
      this._copyText(str);
      this.openModal(this.t('exportJson'), this.lang() === 'zh-TW' ? '已下載 .json 關卡檔並複製至剪貼簿：' : 'Downloaded .json & copied to clipboard:', {
        textareaValue: str,
        onlyOk: true
      });
    });
    $('#ed-import').addEventListener('click', () => {
      this.openModal(this.t('importJson'), this.t('importShareCode'), {
        textareaValue: '',
        allowFileUpload: true,
        onConfirm: (val) => {
          try {
            const parsed = decodeShareCode(val);
            const check = validateLevel(parsed, false);
            if (!check.valid) throw new Error('Invalid');
            this.editor.loadLevel(parsed);
            $('#ed-name').value = parsed.nameZh || 'Custom';
            $('#ed-chapter').value = String(parsed.chapter || 1);
            $('#ed-size').value = `${parsed.width}x${parsed.height}`;
            this.showToast(this.t('saveImported'));
          } catch {
            this.showToast(this.t('shareInvalid'));
          }
        }
      });
    });
    $('#ed-playtest').addEventListener('click', () => {
      const res = validateLevel(this.editor.level, false);
      if (!res.valid) {
        this.showToast(res.errors.map((k) => this.t(k)).join(' '));
        return;
      }
      if (document.body.classList.contains('is-touch') && this.save.data.settings.enforceLandscape !== false) {
        this._enterFullscreenAndLandscape();
      }
      this.playCustomLevel(JSON.parse(JSON.stringify(this.editor.level)));
    });
  }

  showScreen(name) {
    if(name!==this.screen)this.input.clearAll();
    if (this.screen === 'play' && name !== 'play' && this.mp.isConnected()) this.mp.leavePlay();
    if(name==='menu'||name==='chapters'||name==='modes')this.allowPortraitRun=false;
    if(name!=='play'||(this.screen==='settings'&&this.paused))this.sound.stopVoice();
    this.screen = name;
    this._setHudMoreOpen(false);
    this.root.querySelectorAll('.tn-screen').forEach((el) => el.classList.add('hidden'));
    const target = this.root.querySelector(`#screen-${name}`);
    if (target) target.classList.remove('hidden');

    const tabbar = this.root.querySelector('#app-tabbar');
    if (tabbar) {
      tabbar.classList.toggle('hidden', name === 'play' || name === 'editor');
      tabbar.querySelectorAll('[data-tab]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === name);
      });
    }
    this._syncWakeLock(name === 'play' && !this.paused);
    if (!this._popHandling && name !== 'menu' && typeof history !== 'undefined' && history.pushState) {
      try { history.pushState({ screen: name }, ''); } catch {}
    }

    if (name === 'editor' && !this._editorAutoCollapsed) {
      const isMobile = this.platformState?.platform === 'mobile' || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)')?.matches);
      if (isMobile) {
        this.editorPanelCollapsed = true;
        this.root.querySelector('.tn-editor-sidebar')?.classList.add('collapsed');
      }
      this._editorAutoCollapsed = true;
    }

    this._refreshTexts();
    if (name === 'play') {
      requestAnimationFrame(() => {
        this.gameViewport?.resize();
        this._syncViewportMetrics();
      });
    } else {
      this._syncToastOffset();
      if (name === 'chapters') this._renderChapters();
      else if (name === 'modes') this._renderModes();
      else if (name === 'achievements') this._renderAchievements();
      else if (name === 'multiplayer') this._renderMultiplayer();
      else if (name === 'settings') this._renderSettings();
      else if (name === 'editor') {
        this._renderEditorUI();
        requestAnimationFrame(() => this.editor.viewport?.resize());
      }
    }
  }

  _syncViewportMetrics() {
    if (!this.gameViewport || !this.engine || !this.renderer) return;
    const vp = this.gameViewport;
    const leftDock = this.root?.querySelector('#touch-left-dock');
    const touchVisible = leftDock && typeof getComputedStyle === 'function'
      ? getComputedStyle(leftDock).display !== 'none'
      : false;
    const isFloating = !!this.root?.querySelector('#game-root')?.classList.contains('layout-floating');
    this.renderer.safeTopLogical = 0;
    const safeBottomLogical = (isFloating && vp.isPortrait && touchVisible)
      ? (Math.min(vp.cssHeight*.36,Math.max(144,vp.canvas.getBoundingClientRect().bottom-this.root.querySelector('#thumb-arc').getBoundingClientRect().top)) / Math.max(0.25, vp.scale)) : 0;
    this.engine.setViewport(vp.worldWidth, vp.worldHeight, safeBottomLogical);
    const zb = this.root?.querySelector('#btn-zoom');
    if (zb && this.engine.getEffectiveZoom) zb.textContent = `🔍 ${this.engine.getEffectiveZoom().toFixed(1)}x`;
    if (this.screen === 'play' && this.engine.level && (this.paused || this.modalPaused || this._portraitBlocked)) {
      this.renderer.render(this.engine, 0);
    }
    this._syncToastOffset();
  }

  _isAppleMobile() {
    return typeof navigator !== 'undefined' && (
      /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }

  _installLabel() {
    return this._isAppleMobile() ? this.t('installIosLabel') : this.t('installApp');
  }

  _isStandaloneApp() {
    try {
      return !!this.installedHere || (typeof window !== 'undefined' && (
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (!this._isAppleMobile() && !document.fullscreenElement && !document.webkitFullscreenElement &&
          window.matchMedia?.('(display-mode: fullscreen)')?.matches)
      )) || (typeof navigator !== 'undefined' && navigator.standalone === true);
    } catch {
      return false;
    }
  }

  async _openInstallModal() {
    if (this._isStandaloneApp()) return this.showToast(this.t('installedBadge'));
    if (this._isAppleMobile()) {
      const url = location.protocol === 'https:' ? new URL('./', location.href).href : 'https://liu11-21.github.io/trust-nothing/';
      const zh = this.lang() === 'zh-TW';
      this.openModal(this.t('installIosLabel'), this.t('installIosSteps'), {
        onlyOk: true,
        items: [{label: zh ? '複製遊戲網址，貼到 Safari' : 'Copy game URL for Safari', onClick: async () => {
          try {
            await navigator.clipboard.writeText(url);
            this.showToast(zh ? '已複製遊戲網址' : 'Game URL copied');
          } catch {
            setTimeout(() => this.openModal(this.t('installIosLabel'), this.t('installIosSteps'), {onlyOk:true, textareaValue:url}), 0);
          }
        }}]
      });
      return;
    }
    if (this.installPromptEvent) {
      try {
        await this.installPromptEvent.prompt();
        this.installPromptEvent = null;
        this._refreshTexts();
        return;
      } catch { /* fall back to instructions */ }
    }
    this.openModal(this.t('installTitle'), this.t('installAndroidHint'), { onlyOk: true });
  }

  _triggerHaptic(kind) {
    if (this.save.data.settings.haptics === false) return;
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      if (kind === 'death') navigator.vibrate([30, 20, 45]);
      else if (kind === 'clear') navigator.vibrate([18, 25, 18, 25, 40]);
      else if (kind === 'double_jump') navigator.vibrate([8, 16, 12]);
      else if (kind === 'attack') navigator.vibrate([18, 24, 18]);
      else if (kind === 'prank_send') navigator.vibrate([12, 16, 12]);
      else if (kind === 'jump') navigator.vibrate(10);
      else if (kind === 'tick') navigator.vibrate(6);
      else navigator.vibrate(8);
    } catch {}
  }

  async _syncWakeLock(active) {
    if (typeof navigator === 'undefined' || !navigator.wakeLock?.request) return;
    if (active && this.save.data.settings.wakeLock !== false && !document.hidden) {
      if (this.wakeLockSentinel) return;
      try {
        this.wakeLockSentinel = await navigator.wakeLock.request('screen');
        this.wakeLockSentinel.addEventListener?.('release', () => { this.wakeLockSentinel = null; });
      } catch {}
    } else if (this.wakeLockSentinel) {
      try { await this.wakeLockSentinel.release(); } catch {}
      this.wakeLockSentinel = null;
    }
  }

  _refreshTexts() {
    const $ = (s) => this.root.querySelector(s);
    const {arcadeStyle,antiFlash,reduceMotion}=this.save.data.settings;
    this.root.classList.toggle('tn-arcade',!!arcadeStyle);
    this.root.classList.toggle('tn-scanlines',!!arcadeStyle&&!antiFlash);
    if(this.editor)this.editor.arcadeStyle=!!arcadeStyle;
    if(this.menuBgCanvas&&reduceMotion)renderMenuBackground(this.menuBgCanvas,0,arcadeStyle);
    const hasProgress = Object.keys(this.save.data.clearedLevels).length > 0;
    $('#menu-title').textContent = this.t('title');
    $('#menu-subtitle').textContent = this.t('subtitle');
    $('#menu-tagline').textContent = this.t('tagline');
    $('#btn-continue').textContent = hasProgress ? `${this.t('continue')} (${this.save.data.unlockedLevel}/50)` : this.t('play');
    const midCleared = Object.keys(this.save.data.trials.midway || {}).length;
    const longCleared=Object.keys(this.save.data.trials.longhaul||{}).length;
    $('#btn-longhaul').textContent=(this.lang()==='zh-TW'?'長程篇':'Long haul')+' · '+(longCleared?longCleared+'/6':this.lang()==='zh-TW'?'6 關':'6');
    const kilnPb = this.save.data.trials.kiln || 0;
    const skyPb=this.save.data.trials.skyBell;
    $('#btn-skyway').textContent=(this.lang()==='zh-TW'?'2.5D · 雲頂騙局':'2.5D · Skyward Bluff')+(skyPb?' · '+skyPb.toFixed(1)+'s':'  ›');
    $('#btn-kiln').textContent = (this.lang() === 'zh-TW' ? '磚窟機關道' : 'Crooked Kiln') + (kilnPb > 0 ? ` · ${kilnPb.toFixed(1)}s` : '  ›');
    $('#btn-midway').textContent = (this.lang() === 'zh-TW' ? '中程篇' : 'Midway') + ` · ${midCleared > 0 ? midCleared + '/12' : (this.lang() === 'zh-TW' ? '12 關' : '12')}`;
    $('#btn-chapters').textContent = this.t('chapters');
    $('#btn-modes').textContent = this.t('modes');
    $('#btn-editor').textContent = this.t('editor');
    $('#btn-achievements').textContent = this.t('achievements');
    $('#btn-settings').textContent = this.t('settings');
    if(arcadeStyle)for(const [id,stamp] of [['chapters','chapters'],['modes','modes'],['editor','editor'],['achievements','trophy'],['settings','settings']]){
      $('#btn-'+id).insertAdjacentHTML('afterbegin',cabinetIcon(stamp));
    }
    const mpBtn = $('#btn-multiplayer');
    if (mpBtn) {
      const cnt = this.mp.isConnected() ? ` (${this.mp.roomCode} · ${this.mp.players.length}👥)` : '';
      mpBtn.textContent = (arcadeStyle?'':'🌐 ')+this.t('multiplayer')+cnt;
      if(arcadeStyle)mpBtn.insertAdjacentHTML('afterbegin',cabinetIcon('multiplayer'));
    }
    const mpBack = $('#mp-back');
    if (mpBack) mpBack.textContent = '← ' + this.t('back');
    const mpHead = $('#mp-heading');
    if (mpHead) mpHead.textContent = this.t('mpTitle');
    const isCoarse = this._syncDeviceClass();
    $('#menu-controls-help').textContent = isCoarse ? this.t('touchMenuHint') : this.t('controlsHelp');
    const sheetTitle = $('#hud-sheet-title');
    if (sheetTitle) sheetTitle.textContent = this.t('quickControls');
    const sheetClose = $('#btn-hud-more-close');
    if (sheetClose) sheetClose.setAttribute('aria-label', this.t('close'));

    const clearedCount = Object.keys(this.save.data.clearedLevels).length;
    const bestRun = this.save.data.bestFullRunTime ? `<span>⚡ ${this.t('bestFullRun')}: <b>${this.save.data.bestFullRunTime}s</b></span>` : '';
    $('#menu-stats-bar').innerHTML = `
      <span>${arcadeStyle?cabinetIcon('trophy'):'🏆'} ${this.t('cleared')}: <b>${clearedCount}/50</b></span>
      <span>${arcadeStyle?cabinetIcon('skull'):'💀'} ${this.t('totalDeaths')}: <b>${this.save.data.totalDeaths}</b></span>
      <span>${arcadeStyle?cabinetIcon('key'):'🗝️'} ${this.t('secrets')}: <b>${this.save.data.secretsFound.length}/6</b></span>
      ${bestRun}
    `;

    $('#ch-back').textContent = '← ' + this.t('back');
    $('#ch-heading').textContent = this.t('chapters');
    $('#modes-back').textContent = '← ' + this.t('back');
    $('#modes-heading').textContent = this.t('modes');
    $('#ach-back').textContent = '← ' + this.t('back');
    $('#ach-heading').textContent = this.t('achievements');
    $('#settings-back').textContent = '← ' + this.t('back');
    $('#settings-heading').textContent = this.t('settings');

    const effZoom = this.engine.getEffectiveZoom ? this.engine.getEffectiveZoom() : (this.save.data.settings.cameraZoom ?? 1.55);
    $('#btn-zoom').textContent = `🔍 ${effZoom.toFixed(1)}x`;
    $('#btn-hint').textContent = '💡 ' + this.t('hint');
    const kh = $('#hud-key-hints');
    if (kh) {
      const kb = this.save.data.settings.keybinds || {};
      const fmtKey = (c) => String(c || '').replace(/^Key/, '').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('Escape', 'Esc');
      kh.textContent = this.t('desktopKeyHints')
        .replace('{left}', fmtKey(kb.left))
        .replace('{right}', fmtKey(kb.right))
        .replace('{jump}', fmtKey(kb.jump))
        .replace('{restart}', fmtKey(kb.restart))
        .replace('{pause}', fmtKey(kb.pause));
    }
    const togBtn = $('#btn-toggle-dock');
    if (togBtn) {
      const isCoarseNow = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches;
      const dockVisible = isCoarseNow ? this.save.data.settings.showTouchDock !== false : !!this._touchForced;
      togBtn.textContent = dockVisible ? this.t('hideTouchPad') : this.t('showTouchPad');
    }
    const lblRest = $('#lbl-quick-restart');
    if (lblRest) lblRest.textContent = ' ' + this.t('restart');
    const ctxHintBtn = $('#tc-context-hint');
    const hold=this.save.data.settings.guardRestart!==false,zhPad=this.lang()==='zh-TW';
    $('#tc-mini-restart small').textContent=hold?(zhPad?'長按':'HOLD'):(zhPad?'重來':'RESET');
    $('#tc-mini-restart').setAttribute('aria-label',hold?(zhPad?'長按重來':'Hold to restart'):this.t('restart'));
    $('#tc-jump').setAttribute('aria-label',zhPad?'跳躍':'Jump');
    $('#tc-jump small').textContent=zhPad?'跳躍':'JUMP';
    if (ctxHintBtn) ctxHintBtn.setAttribute('aria-label', this.t('contextHintLabel'));
    $('#btn-stop-test').textContent = this.t('stopTest');
    $('#pause-title').textContent = this.t('paused');
    $('#btn-resume').textContent = this.t('resume');
    $('#btn-pause-restart').textContent = this.t('restart');
    const pfs = $('#btn-pause-from-start');
    if (pfs) pfs.textContent = this.t('pauseFromStart');
    $('#btn-pause-settings').textContent = this.t('settings');
    $('#btn-pause-menu').textContent = this.playMode==='circuit'?(this.lang()==='en'?'Lobby':'回到聯機大廳'):this.t('mainMenu');
    $('#btn-next-level').textContent = this.t('nextLevel');
    $('#btn-run-card').textContent = this.lang()==='en'?'Save result PNG':'儲存成績圖';
    $('#btn-replay-level').textContent = this.t('restart');
    $('#btn-clear-menu').textContent = this.t('mainMenu');

    $('#ed-back').textContent = '← ' + this.t('back');
    $('#ed-undo').textContent = this.t('undo');
    $('#ed-redo').textContent = this.t('redo');
    $('#ed-copy').textContent = this.t('copyObj');
    $('#ed-paste').textContent = this.t('pasteObj');
    $('#ed-del').textContent = this.t('delObj');
    $('#ed-validate').textContent = this.t('validate');
    $('#ed-save').textContent = this.t('saveCustom');
    $('#ed-load').textContent = this.t('loadCustom');
    $('#ed-share').textContent = '🔗 ' + this.t('shareCode');
    $('#ed-export').textContent = this.t('exportJson');
    $('#ed-import').textContent = this.t('importJson');
    $('#ed-clear').textContent = this.t('clearMap');
    $('#ed-playtest').textContent = '▶ ' + this.t('playtest');

    const th = $('#tab-home'); if (th) th.textContent = this.t('navHome');
    const tch = $('#tab-chapters'); if (tch) tch.textContent = this.t('navChapters');
    const tmp = $('#tab-mp'); if (tmp) tmp.textContent = this.t('navMp');
    const tm = $('#tab-modes'); if (tm) tm.textContent = this.t('navModes');
    const ts = $('#tab-settings'); if (ts) ts.textContent = this.t('navSettings');
    const edTog = $('#ed-toggle-panel'); if (edTog) edTog.textContent = '🛠️ ' + this.t('edTogglePanel');

    const instBtn = $('#btn-install-app');
    if (instBtn) {
      if (this._isStandaloneApp()) {
        instBtn.classList.add('hidden');
      } else {
        instBtn.classList.remove('hidden');
        instBtn.textContent = arcadeStyle ? this._installLabel().replace(/^📲 /,'') : this._installLabel();
      }
    }

    const gameRoot = $('#game-root');
    const mode = this.save.data.settings.touchControlMode === 'dpad' ? 'dpad' : 'joystick';
    $('#btn-zoom')?.classList.toggle('hidden',this.playMode==='skyway');
    const layout = this.save.data.settings.touchLayout === 'floating' ? 'floating' : 'docked';
    const tsBtn = $('#btn-touch-style');
    if (tsBtn) tsBtn.textContent = mode === 'joystick' ? this.t('switchToDpad') : this.t('switchToJoystick');
    const tlBtn = $('#btn-touch-layout');
    if (tlBtn) tlBtn.textContent = layout === 'floating' ? this.t('switchToDocked') : this.t('switchToFloating');
    const swBtn = $('#btn-touch-swap');
    if (swBtn) swBtn.textContent = this.t('switchSwapSides');
    document.body?.classList?.toggle('reduce-motion', !!this.save.data.settings.reduceMotion);
    if (gameRoot) {
      const rawScale = this.save.data.settings.touchSize ?? 1.0;
      gameRoot.style.setProperty('--tc-scale', String(rawScale));
      gameRoot.style.setProperty('--tc-dock-scale', String(Math.max(0.85, Math.min(1.22, rawScale))));
      gameRoot.style.setProperty('--tc-ctrl-scale', String(Math.max(0.75, Math.min(1.30, rawScale))));
      gameRoot.style.setProperty('--tc-opacity', String(this.save.data.settings.touchOpacity ?? 0.9));
      $('#tc-dpad')?.classList.toggle('hidden', mode === 'joystick');
      $('#floating-joy-zone')?.classList.toggle('hidden', mode !== 'joystick');
      $('#tc-mini-emote')?.classList.toggle('is-visible', this.mp.isConnected());
      const pBtn = $('#tc-mini-prank');
      const pBadge = $('#tc-prank-badge');
      const showPrank = this.mp.isConnected() && this.mp.canPrankMode();
      if (pBtn) {
        pBtn.classList.toggle('is-visible', showPrank);
        pBtn.classList.toggle('has-charge', showPrank && this.mp.prankCharges > 0);
        pBtn.classList.toggle('no-charge', showPrank && this.mp.prankCharges <= 0);
      }
      if (pBadge) pBadge.textContent = String(this.mp.prankCharges || 0);
    }
    const isTouchNow = isCoarse;
    const isFsNow = this._isFullscreen();
    const isStandalone = this._isStandaloneApp();
    const menuFsBtn = $('#btn-menu-fullscreen');
    if (menuFsBtn) {
      menuFsBtn.textContent = this.t('enterFullscreen');
      menuFsBtn.classList.toggle('hidden', !isTouchNow || isFsNow || isStandalone);
    }
    const hudFsBtn = $('#btn-hud-fullscreen');
    if (hudFsBtn) {
      const fsLabel = isFsNow ? this.t('exitFullscreen') : this.t('enterFullscreen');
      hudFsBtn.setAttribute('title', fsLabel);
      hudFsBtn.setAttribute('aria-label', fsLabel);
      hudFsBtn.classList.toggle('hidden', !isTouchNow || isStandalone);
    }
    const rotOv = $('#rotate-overlay');
    if (rotOv) {
      $('#rotate-title').textContent = this.t('rotateTitle');
      $('#btn-portrait-run').textContent=this.lang()==='zh-TW'?'這次直向玩':'Play in portrait this time';
      $('#rotate-desc').textContent = this.t('rotateDesc');
      const entBtn = $('#btn-enter-landscape-fs');
      if (entBtn) entBtn.textContent = this.t('enterLandscapeFs');
      const iosHint = $('#rotate-ios-hint');
      if (iosHint) iosHint.textContent = this.t('rotateIosHint');
      this._syncOrientationGate();
    }
  }

  _renderChapters() {
    const tabsEl = this.root.querySelector('#ch-tabs');
    const descEl = this.root.querySelector('#ch-desc');
    const gridEl = this.root.querySelector('#ch-levels-grid');
    const chapters = this.t('chaptersList');

    const zh=this.lang()==='zh-TW',long=this.selectedChapterTab===-1,mid=this.selectedChapterTab<=0;
    const cart=this.save.data.settings.arcadeStyle;
    const label=cart?'<canvas class="cart-label" width="120" height="48" aria-hidden="true"></canvas>':'';
    const midTitle=long?(zh?'長程篇 · 逆風遠征':'Long haul · Against the Wind'):(zh?'中程篇 · 幕後磚廊':'Midway · Behind the Bricks');
    this.root.querySelector('#ch-heading').textContent=mid?midTitle:this.t('chapters');
    tabsEl.innerHTML = [{id:-1,name:zh?'長程篇 · 6 關':'Long haul · 6',color:'#41dec5'},{id:0,name:zh?'中程篇 · 12 關':'Midway · 12 stages',color:'#fbbf24'},...chapters]
      .map((c) => `<button class="tn-tab ${c.id === this.selectedChapterTab ? 'active' : ''}" data-ch="${c.id}" style="--ch-col:${c.color}">${c.name}</button>`)
      .join('');
    tabsEl.querySelectorAll('.tn-tab').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedChapterTab = Number(b.getAttribute('data-ch'));
        this._renderChapters();
      });
    });

    gridEl.classList.toggle('tn-mid-grid',mid);
    gridEl.classList.toggle('tn-long-grid',long);
    this.root.querySelector('#screen-chapters').scrollTop=0;
    const activeTab = tabsEl.querySelector('.tn-tab.active');
    if (activeTab && activeTab.scrollIntoView) activeTab.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    if(mid){
      tabsEl.scrollLeft=0;
      const mode=long?'longhaul':'midway',times=this.save.data.trials[mode],locked=this.mp.isConnected();
      const books=long?LONG_BOOK:MID_BOOK,routes=long?LONG_ROUTES:MID_ROUTES,size=long?2:4;
      descEl.textContent=locked?(zh?'請先離開聯機房間，再開始單人篇章。':'Leave multiplayer to start a solo run.'):
        (long?(zh?'每關三段 · 兩座復活燈塔 · 已通關 ':'Three sectors · Two checkpoints · Cleared '):
        (zh?'可直接選關 · 每關都有中途復活點 · 已通關 ':'Choose any stage · Midpoint saves · Cleared '))+Object.keys(times).length+'/'+routes.length;
      gridEl.innerHTML=books.map((book,k)=>
        `<h3 class="tn-mid-title">${zh?'第 '+(k+1)+' 章':'Act '+(k+1)} · ${book[zh?0:1]}</h3>`+
        routes.slice(size*k,size*k+size).map((route,j)=>{
          const i=k*size+j,id=long?longId(i):midId(i),best=times[id],sGoal=stageGoals(id).s;
          return `<button class="tn-level-card ${best?'cleared':''}" data-mid="${i}" ${locked?'disabled':''}>
            ${label}
            <div class="tn-lv-id">${id}${galleryBadge(id)}${best?' ✓':''}</div><div class="tn-lv-name">${route[zh?0:1]}</div>
            ${long?'<div class="tn-lv-meta">'+route[zh?4:5]+'</div>':''}
            ${forecastLabel(Array.from({length:long?6:2},(_,n)=>passageWeather(k,long,i,n)),zh)}
            <div class="tn-lv-meta">${long?(route[2].length-2)+(zh?' 區 · ':' rooms · '):''}${best?'PB '+best.toFixed(2)+'s · S '+sGoal+'s':'S '+sGoal+'s'}</div></button>`;
        }).join('')).join('');
      if(cart)drawCartLabels(gridEl,this.selectedChapterTab);
      gridEl.querySelectorAll('[data-mid]').forEach(btn=>btn.addEventListener('click',()=>{
        this.sound.unlock();this.sound.play('ui');
        if(document.body.classList.contains('is-touch')&&this.save.data.settings.enforceLandscape!==false)this._enterFullscreenAndLandscape();
        this.startLevel(Number(btn.dataset.mid),mode);
      }));
      return;
    }
    const curCh = chapters.find((c) => c.id === this.selectedChapterTab) || chapters[0];
    descEl.textContent = curCh.desc;

    const list = ALL_LEVELS.map((lv, idx) => ({ lv, idx })).filter((x) => x.lv.chapter === this.selectedChapterTab);
    gridEl.innerHTML = list
      .map(({ lv, idx }) => {
        const rec = this.save.data.clearedLevels[lv.id];
        const unlocked = idx + 1 <= this.save.data.unlockedLevel || !!rec;
        const name = this.lang() === 'zh-TW' ? lv.nameZh : lv.nameEn;
        return `
          <button class="tn-level-card ${rec ? 'cleared' : ''} ${unlocked ? '' : 'locked'}" data-idx="${idx}" data-unlocked="${unlocked ? '1' : '0'}">
            ${label}
            <div class="tn-lv-id">${lv.id} ${rec?.zeroDeath ? (cart?cabinetIcon('trophy'):'⭐') : rec ? '✓' : unlocked ? '' : (cart?cabinetIcon('lock'):'🔒')}${rec?.rank ? `<span class="tn-rank-badge tn-rank-${rec.rank}">${rec.rank}</span>` : ''}</div>
            <div class="tn-lv-name">${name}${galleryBadge(lv.id)}</div>
            ${forecastLabel(lv[FRONTS].map(f=>f.kind),zh)}
            <div class="tn-lv-meta">S+ ${stageGoals(lv.id).plus}s · S ${stageGoals(lv.id).s}s</div>
            <div class="tn-lv-meta">${rec ? `⏱ ${rec.bestTime}s · 💀 ${rec.deaths}${rec.noHint ? ' · 🧠' : ''}` : (unlocked ? this.t('ready') : this.t('locked'))}</div>
          </button>
        `;
      })
      .join('');

    if(cart)drawCartLabels(gridEl,this.selectedChapterTab);
    // V2 FIX: Strictly enforce locked levels!
    gridEl.querySelectorAll('.tn-level-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.getAttribute('data-unlocked') !== '1') {
          this.sound.play('angry');
          this.showToast(this.t('levelLockedMsg'));
          return;
        }
        const idx = Number(btn.getAttribute('data-idx'));
        this.sound.unlock();
        this.sound.play('ui');
        if (document.body.classList.contains('is-touch') && this.save.data.settings.enforceLandscape !== false) {
          this._enterFullscreenAndLandscape();
        }
        this.startLevel(idx, 'normal');
      });
    });
  }

  _renderModes() {
    const scopeEl = this.root.querySelector('#modes-scope');
    if (scopeEl) {
      scopeEl.innerHTML = `
        <label for="mode-scope-sel">${this.t('challengeScope')}:</label>
        <select id="mode-scope-sel" class="tn-select">
          <option value="0" ${this.challengeScope === 0 ? 'selected' : ''}>${this.t('allChapters')}</option>
          ${[1, 2, 3, 4, 5, 6].map((c) => `<option value="${c}" ${this.challengeScope === c ? 'selected' : ''}>${this.t('chapterOption').replace('{n}', c)}</option>`).join('')}
        </select>
      `;
      scopeEl.querySelector('#mode-scope-sel')?.addEventListener('change', (e) => {
        this.challengeScope = Number(e.target.value) || 0;
      });
    }
    const grid = this.root.querySelector('#modes-grid');
    const allCleared = Object.keys(this.save.data.clearedLevels).length >= 50;
    const zh = this.lang() === 'zh-TW';
    const daily = dailyRun();
    const best = this.save.data.trials.daily[daily.day];
    const archives = this.save.data.trials.archives;
    const open = archivesOpen(archives);
    const solo = this.mp.isConnected();
    const checkpoint=this.save.data.trials.endless||0;
    const modes = [
      {id:'endless',title:zh?'無盡裂旅':'Endless Rift',icon:'∞',locked:solo,
        desc:solo?(zh?'請先離開聯機房間':'Leave the room first'):
        (zh?'八個世界，十一種機關。看地上黃線，站在線外觀察。裂橋要跑過，青色信標自動存檔。':'Eight worlds, eleven hazards. Watch from outside the amber marks. Run over cracks. Teal beacons save.')},
      { id:'archive', title:zh?'外傳檔案庫':'Archives', icon:'X', locked:solo,
        desc: solo ? (zh?'請先離開聯機房間':'Leave the room first') :
          (open ? (zh?'封存試煉已開放':'Sealed trials unlocked') :
            (zh?'通過前四組各自的第 10 關，解鎖封存試煉。':'Finish stage 10 in each of the first four packs to unlock the last ten.')) +
          ' ' + Object.keys(archives).length + '/50' },
      { id:'boss', title:zh?'六幕守關戰':'Six wardens', icon:'VI', locked:solo,
        desc: solo ? (zh?'請先離開聯機房間':'Leave the room first') :
          (zh?'避開紅區、跳過地面脈衝，撐到出口開啟。上方章節可選對手。':'Dodge red lanes and jump floor pulses until the gate opens. Chapter selects opponent.') +
          ' ' + Object.keys(this.save.data.trials.bosses).length + '/6' },
      { id: 'daily', title: zh ? '每日三關' : 'Daily circuit', icon: '03', locked: solo,
        desc: solo ? (zh ? '請先離開聯機房間' : 'Leave the room first') :
          daily.day + ' UTC · ' + daily.order.map(i => ALL_LEVELS[i].id).join(' → ') +
          (best ? ' · PB ' + best.toFixed(2) + 's' : '') },
      { id: 'echo', title: zh ? '回聲追獵' : 'Echo hunt', icon: '◎', locked: solo,
        desc: solo ? (zh ? '請先離開聯機房間' : 'Leave the room first') :
          (zh ? '眼睛會在 1.4 秒後攻擊你剛才的位置。依上方章節開始。' : 'The eye hits your last position after 1.4s. Select a chapter above.') +
          ' ' + Object.keys(this.save.data.trials.echo).length + '/50' },
      { id: 'speedrun', title: this.t('speedrunMode'), desc: this.t('speedrunDesc'), icon: '⚡', locked: false },
      { id: 'zero_death', title: this.t('zeroDeathMode'), desc: this.t('zeroDeathDesc'), icon: '💎', locked: false },
      { id: 'extra', title: this.t('extraMode'), desc: allCleared ? this.t('extraDesc') : this.t('extraLocked'), icon: '🔥', locked: !allCleared }
    ];
    grid.innerHTML = modes
      .map((m) => `
        <div class="tn-mode-card ${m.locked ? 'locked' : ''}">
          <div class="tn-mode-icon">${this.save.data.settings.arcadeStyle?cabinetIcon(m.id==='speedrun'?'time':m.id):m.icon}</div>
          <h3>${m.title}</h3>
          <p>${m.desc}</p>
          ${m.id==='endless'&&checkpoint?'<select class="tn-select" id="rift-pick" aria-label="Checkpoint"><option value="'+checkpoint+'">'+(zh?'繼續':'Resume')+' #'+checkpoint+' · '+RIFT_WORLDS[Math.floor(checkpoint/2)%8][zh?0:1]+'</option><option value="0">'+(zh?'從頭練習（保留最遠紀錄）':'Practice from start (keep best)')+'</option></select>':''}
          ${m.id==='archive'?'<select class="tn-select" id="archive-pick" aria-label="Archives">'+
            ARCHIVES.map((pack,p)=>'<optgroup label="'+pack[zh?0:1]+'">'+pack[5].map((_,n)=>{
              const id='X'+(p+1)+'-'+(n+1);
              return '<option value="'+(p*10+n)+'" '+(p===4&&!open?'disabled':'')+'>'+pack[zh?0:1]+' '+(n+1)+galleryBadge(id)+(archives[id]?' · '+archives[id].toFixed(2)+'s':'')+'</option>';
            }).join('')+'</optgroup>').join('')+'</select>':''}
          <button class="tn-btn tn-btn-primary" data-mode="${m.id}" ${m.locked ? 'disabled' : ''}>${this.t('play')}</button>
        </div>
      `)
      .join('');
    grid.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = b.getAttribute('data-mode');
        this.sound.unlock();
        if (document.body.classList.contains('is-touch') && this.save.data.settings.enforceLandscape !== false) {
          this._enterFullscreenAndLandscape();
        }
        this.speedrunTotal = 0;
        this.splits = [];
        if(m==='endless'){
          if(!this.mp.isConnected())this.startLevel(Number(grid.querySelector('#rift-pick')?.value||0),m);
          return;
        }
        if (m==='archive') {
          const selected=Number(grid.querySelector('#archive-pick').value);
          if (selected<40 || open) this.startLevel(selected,m);
          return;
        }
        if (m === 'boss') {
          this.startLevel(Math.max(0,this.challengeScope-1),m);
          return;
        }
        if (m === 'daily') {
          this.daily = dailyRun();
          this.startLevel(this.daily.order[0], m);
          return;
        }
        const startIdx = (m === 'speedrun' || m === 'zero_death' || m === 'echo') && this.challengeScope > 0
          ? Math.max(0, ALL_LEVELS.findIndex((l) => l.chapter === this.challengeScope))
          : 0;
        this.startLevel(startIdx, m);
      });
    });
  }

  _renderAchievements() {
    const sum = this.root.querySelector('#ach-summary');
    const bar = this.root.querySelector('#ach-bar');
    const grid = this.root.querySelector('#ach-grid');
    const d = this.save.data;
    const total = ACHIEVEMENTS.length;
    const unlockedCount = ACHIEVEMENTS.filter(a => d.achievements.includes(a.id)).length;
    const pct = total ? Math.round((unlockedCount / total) * 100) : 0;
    sum.innerHTML = `
      <span>${d.settings.arcadeStyle?cabinetIcon('trophy'):'🏆'} ${unlockedCount}/${total} (${pct}%)</span>
      <span>${d.settings.arcadeStyle?cabinetIcon('skull'):'💀'} ${this.t('totalDeaths')}: ${d.totalDeaths}</span>
      <span>${d.settings.arcadeStyle?cabinetIcon('time'):'⏱'} ${this.t('totalTime')}: ${Math.floor(d.totalPlayTime)}s</span>
      ${d.bestFullRunTime ? `<span>⚡ ${this.t('bestFullRun')}: ${d.bestFullRunTime}s</span>` : ''}
    `;
    if (bar) {
      bar.innerHTML = `
        <div class="tn-ach-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
        <div class="tn-ach-filters">
          <button type="button" class="tn-btn tn-btn-xs ${this.achFilter === 'all' ? 'active' : ''}" data-ach-filter="all">${this.t('achAll')} (${total})</button>
          <button type="button" class="tn-btn tn-btn-xs ${this.achFilter === 'unlocked' ? 'active' : ''}" data-ach-filter="unlocked">${this.t('achUnlockedTab')} (${unlockedCount})</button>
          <button type="button" class="tn-btn tn-btn-xs ${this.achFilter === 'locked' ? 'active' : ''}" data-ach-filter="locked">${this.t('achLockedTab')} (${total - unlockedCount})</button>
        </div>
      `;
      bar.querySelectorAll('[data-ach-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.achFilter = btn.dataset.achFilter;
          this._renderAchievements();
        });
      });
    }
    const items = ACHIEVEMENTS.filter(a => {
      const has = d.achievements.includes(a.id);
      if (this.achFilter === 'unlocked') return has;
      if (this.achFilter === 'locked') return !has;
      return true;
    });
    grid.innerHTML = items.map((a) => {
      const unlocked = d.achievements.includes(a.id);
      const name = this.lang() === 'zh-TW' ? a.nameZh : a.nameEn;
      const desc = this.lang() === 'zh-TW' ? a.descZh : a.descEn;
      return `
        <div class="tn-ach-card ${unlocked ? 'unlocked' : ''}">
          <div class="tn-ach-icon">${d.settings.arcadeStyle?cabinetIcon(unlocked?'trophy':'unknown'):unlocked ? a.icon : '❓'}</div>
          <div>
            <div class="tn-ach-name">${name}</div>
            <div class="tn-ach-desc">${desc}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  _renderSettings() {
    const s = this.save.data.settings;
    const body = this.root.querySelector('#settings-body');
    const isMobile = (this.platformState?.platform || (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches ? 'mobile' : 'desktop')) === 'mobile';
    const zh = this.lang() === 'zh-TW';

    const touchCard = `
      <section class="tn-set-card">
        <div class="tn-set-card-title">${s.arcadeStyle?cabinetIcon('multiplayer'):'🎮'} ${this.t('setTouchSec')}</div>
        <div class="tn-set-grid-2">
          <div class="tn-set-group">
            <label for="set-tcmode">${this.t('touchControlMode')}</label>
            <select id="set-tcmode" class="tn-select">
              <option value="joystick" ${s.touchControlMode !== 'dpad' ? 'selected' : ''}>${this.t('touchJoystick')}</option>
              <option value="dpad" ${s.touchControlMode === 'dpad' ? 'selected' : ''}>${this.t('touchDpad')}</option>
            </select>
          </div>
          <div class="tn-set-group">
            <label for="set-tclayout">${this.t('touchLayout')}</label>
            <select id="set-tclayout" class="tn-select">
              <option value="docked" ${s.touchLayout !== 'floating' ? 'selected' : ''}>${this.t('touchLayoutDocked')}</option>
              <option value="floating" ${s.touchLayout === 'floating' ? 'selected' : ''}>${this.t('touchLayoutFloating')}</option>
            </select>
          </div>
        </div>
        <div class="tn-set-grid-2">
          <div class="tn-set-group">
            <label for="set-tsize">${this.t('touchSize')} (<span id="lbl-tsize">${Math.round(s.touchSize * 100)}%</span>)</label>
            <input id="set-tsize" type="range" min="0.7" max="1.5" step="0.05" value="${s.touchSize}" />
          </div>
          <div class="tn-set-group">
            <label for="set-topac">${this.t('touchOpacity')} (<span id="lbl-topac">${Math.round(s.touchOpacity * 100)}%</span>)</label>
            <input id="set-topac" type="range" min="0.2" max="1.0" step="0.05" value="${s.touchOpacity}" />
          </div>
        </div>
        <div class="tn-set-grid-2">
          <div class="tn-set-group">
            <label for="set-sensitivity">${zh?'搖桿靈敏度':'Stick response'} · <span id="lbl-sensitivity">${Math.round(s.touchSensitivity*100)}%</span></label>
            <input id="set-sensitivity" type="range" min=".7" max="1.6" step=".05" value="${s.touchSensitivity}">
          </div>
          <div class="tn-set-group">
            <label for="set-lift">${zh?'按區上移':'Raise controls'} · <span id="lbl-lift">${s.touchLift}px</span></label>
            <input id="set-lift" type="range" min="0" max="44" step="2" value="${s.touchLift}">
          </div>
        </div>
        <div class="tn-set-row">
          <label><input id="set-sprint" type="checkbox" ${s.touchSprint?'checked':''}> ${zh?'搖桿推到底衝刺':'Sprint at full tilt'}</label>
          <label><input id="set-guard" type="checkbox" ${s.guardRestart?'checked':''}> ${zh?'長按重來防誤觸':'Hold to restart'}</label>
        </div>
        <div id="thumb-lab">
          <div class="lab-status"><span>${zh?'雙指試按 · 不計成績':'Test both thumbs'}</span><output></output></div>
          <div class="lab-stick"><div class="joystick-base"><div class="joystick-knob"></div></div></div>
          <div class="lab-arrows"><button>◀</button><button>▶</button></div>
          <button class="lab-jump">▲ ${zh?'跳躍':'Jump'}</button>
        </div>
        <div class="tn-set-row">
          <label for="set-dock"><input id="set-dock" type="checkbox" ${s.showTouchDock !== false ? 'checked' : ''} /> ${this.t('showTouchDock')}</label>
          <label for="set-swap-touch"><input id="set-swap-touch" type="checkbox" ${s.swapTouchSides ? 'checked' : ''} /> ${this.t('swapTouchSides')}</label>
          <label for="set-landscape"><input id="set-landscape" type="checkbox" ${s.enforceLandscape ? 'checked' : ''} /> ${this.t('enforceLandscape')}</label>
          <label for="set-haptics"><input id="set-haptics" type="checkbox" ${s.haptics !== false ? 'checked' : ''} /> ${this.t('haptics')}</label>
          <label for="set-wakelock"><input id="set-wakelock" type="checkbox" ${s.wakeLock !== false ? 'checked' : ''} /> ${this.t('wakeLock')}</label>
        </div>
      </section>
    `;

    const displayCard = `
      <section class="tn-set-card">
        <div class="tn-set-card-title">${s.arcadeStyle?cabinetIcon('gem'):'🎨'} ${this.t('setDisplaySec')}</div>
        <div class="tn-set-row">
          <label for="set-bricks"><input type="checkbox" id="set-bricks" ${s.brickStyle?'checked':''} /> ${zh?'磚瓦像素畫風（關閉可恢復章節美術）':'Brick theme (off for chapter art)'}</label>
          <label for="set-arcade"><input type="checkbox" id="set-arcade" ${s.arcadeStyle?'checked':''} /> ${this.t('arcadeStyle')}</label>
          <label for="set-scares"><input type="checkbox" id="set-scares" ${s.scares?'checked':''} /> ${zh?'無傷驚嚇與音效':'Harmless scares and stings'}</label>
        </div>
        <div class="tn-set-grid-2">
          <div class="tn-set-group">
            <label for="set-lang">${this.t('language')}</label>
            <select id="set-lang" class="tn-select">
              <option value="zh-TW" ${s.lang === 'zh-TW' ? 'selected' : ''}>繁體中文</option>
              <option value="en" ${s.lang === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>
          <div class="tn-set-group">
            <label for="set-qual">${this.t('quality')}</label>
            <select id="set-qual" class="tn-select">
              <option value="auto" ${s.quality === 'auto' ? 'selected' : ''}>${zh ? '自動畫質' : 'Adaptive'}</option>
              <option value="high" ${s.quality === 'high' ? 'selected' : ''}>${this.t('qHigh')}</option>
              <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>${this.t('qMed')}</option>
              <option value="low" ${s.quality === 'low' ? 'selected' : ''}>${this.t('qLow')}</option>
            </select>
          </div>
          <div class="tn-set-group">
            <label for="set-skin">${zh ? '角色配色' : 'Pipo color'}</label>
            <select class="tn-select" id="set-skin">
              ${['', '#fbbf24', '#2dd4bf', '#c4b5fd'].map((v, i) => '<option value="' + v + '" ' + (v === s.skin ? 'selected' : '') + '>' + (zh ? ['原色', '琥珀', '薄荷', '丁香'] : ['Original', 'Amber', 'Mint', 'Lilac'])[i] + '</option>').join('')}
            </select>
          </div>
          <div class="tn-set-group">
            <label for="set-zoom">${this.t('cameraZoom')} (<span id="lbl-zoom">${(s.cameraZoom ?? 1.55).toFixed(2)}x</span>)</label>
            <input id="set-zoom" type="range" min="1.0" max="2.0" step="0.05" value="${s.cameraZoom ?? 1.55}" />
          </div>
        </div>
        <div class="tn-set-grid-2">
          <div class="tn-set-group">
            <label for="set-mvol">${this.t('masterVol')} (<span id="lbl-mvol">${Math.round(s.masterVol * 100)}%</span>)</label>
            <input id="set-mvol" type="range" min="0" max="1" step="0.05" value="${s.masterVol}" />
          </div>
          <div class="tn-set-group">
            <label for="set-bgmvol">${this.t('musicVol')} (<span id="lbl-bgmvol">${Math.round(s.musicVol * 100)}%</span>)</label>
            <input id="set-bgmvol" type="range" min="0" max="1" step="0.05" value="${s.musicVol}" />
          </div>
          <div class="tn-set-group">
            <label for="set-sfxvol">${this.t('sfxVol')} (<span id="lbl-sfxvol">${Math.round(s.sfxVol * 100)}%</span>)</label>
            <input id="set-sfxvol" type="range" min="0" max="1" step="0.05" value="${s.sfxVol}" />
          </div>
          <div class="tn-set-group">
            <label for="set-amb">${zh?'環境聲':'Ambience'} (<span id="lbl-amb">${Math.round(s.ambienceVol*100)}%</span>)</label>
            <input id="set-amb" type="range" min="0" max="1" step=".05" value="${s.ambienceVol}">
          </div>
          <div class="tn-set-group">
            <label for="set-voicevol">${zh?'旁白音量':'Voice volume'} (<span id="lbl-voicevol">${Math.round(s.voiceVol*100)}%</span>)</label>
            <input id="set-voicevol" type="range" min="0" max="1" step=".05" value="${s.voiceVol}">
          </div>
          <div class="tn-set-group">
            <label><input type="checkbox" id="set-voice" ${s.voiceOn?'checked':''}> ${zh?'旁白配音':'Voice acting'}</label>
            <div class="tn-voice-actions">
              <button type="button" class="tn-btn tn-btn-sm" id="voice-test">${zh?'試聽旁白':'Preview narration'}</button>
              <button type="button" class="tn-btn tn-btn-sm" id="voice-preload">${this.t('voicePreload')}</button>
            </div>
          </div>
        </div>
        <div class="tn-set-row">
          <label for="set-mute"><input id="set-mute" type="checkbox" ${s.muted ? 'checked' : ''} /> ${this.t('mute')}</label>
          <label for="set-narrator"><input id="set-narrator" type="checkbox" ${s.narratorOn !== false ? 'checked' : ''} /> ${this.t('narratorOn')}</label>
          <label for="set-chatter"><input id="set-chatter" type="checkbox" ${s.chatter?'checked':''} /> ${zh?'情境反應與短笑':'Contextual remarks and chuckles'}</label>
          <label for="set-shake"><input id="set-shake" type="checkbox" ${s.screenShake ? 'checked' : ''} /> ${this.t('screenShake')}</label>
          <label for="set-motion"><input id="set-motion" type="checkbox" ${s.reduceMotion ? 'checked' : ''} /> ${this.t('reduceMotion')}</label>
          <label for="set-clear-weather"><input id="set-clear-weather" type="checkbox" ${s.clearWeather?'checked':''}> ${zh?'減弱天氣遮擋（保留地面影響）':'Reduce weather visuals (keep traction effects)'}</label>
          <label for="set-flash"><input id="set-flash" type="checkbox" ${s.antiFlash ? 'checked' : ''} /> ${this.t('antiFlash')}</label>
          <label for="set-dmarkers"><input id="set-dmarkers" type="checkbox" ${s.deathMarkers !== false ? 'checked' : ''} /> ${this.t('deathMarkers')}</label>
          <label for="set-ghost"><input id="set-ghost" type="checkbox" ${s.ghostReplay !== false ? 'checked' : ''} /> ${this.t('ghostReplay')}</label>
          <label for="set-fps"><input id="set-fps" type="checkbox" ${s.showFps ? 'checked' : ''} /> FPS</label>
        </div>
      </section>
    `;

    const kbInner = `
      <div class="tn-keybind-grid">
        ${['left', 'right', 'jump', 'restart', 'pause'].map((act) => `
          <button class="tn-btn tn-btn-xs" data-rebind="${act}">${this.t('key' + act[0].toUpperCase() + act.slice(1))}: <b>${s.keybinds[act]}</b></button>
        `).join('')}
      </div>
    `;
    const kbCard = isMobile
      ? `<section class="tn-set-card"><details class="tn-kb-fold"><summary>⌨️ ${this.t('setKeyboardFold')}</summary>${kbInner}</details></section>`
      : `<section class="tn-set-card"><div class="tn-set-card-title">${s.arcadeStyle?cabinetIcon('editor'):'⌨️'} ${this.t('keybinds')}</div>${kbInner}</section>`;

    const systemCard = `
      <section class="tn-set-card">
        <div class="tn-set-card-title">${s.arcadeStyle?cabinetIcon('settings'):'💾'} ${this.t('setSystemSec')}</div>
        <div class="tn-set-actions">
          <button id="set-install" class="tn-btn tn-btn-sm">${this._isStandaloneApp() ? this.t('installedBadge') : this._installLabel()}</button>
          <button id="set-fullscreen" class="tn-btn tn-btn-sm">${this.t('fullscreen')}</button>
          <button id="set-export" class="tn-btn tn-btn-sm">${this.t('exportSave')}</button>
          <button id="set-import" class="tn-btn tn-btn-sm">${this.t('importSave')}</button>
          <button id="set-reset" class="tn-btn tn-btn-sm tn-btn-danger">${this.t('resetSave')}</button>
        </div>
      </section>
    `;

    body.innerHTML = isMobile
      ? touchCard + displayCard + systemCard + kbCard
      : displayCard + kbCard + touchCard + systemCard;

    const bind = (id, fn) => body.querySelector(id)?.addEventListener('change', fn);
    const bindRange = (id, lblId, fmt, onVal) => {
      const el = body.querySelector(id);
      if (!el) return;
      const lbl = body.querySelector(lblId);
      el.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (lbl) lbl.textContent = fmt(val);
        onVal(val, false);
      });
      el.addEventListener('change', (e) => {
        const val = Number(e.target.value);
        if (lbl) lbl.textContent = fmt(val);
        onVal(val, true);
      });
    };
    const syncViewportLater = () => requestAnimationFrame(() => {
      this.gameViewport?.resize();
      this._syncViewportMetrics();
    });

    bind('#set-lang', (e) => { this.sound.stopVoice();s.lang = e.target.value; this.engine.lang = s.lang; this.save.save(); this._refreshTexts(); this._renderSettings(); });
    bindRange('#set-mvol', '#lbl-mvol', (v) => `${Math.round(v * 100)}%`, (v, saveNow) => { s.masterVol = v; this.sound.mix(); if (saveNow) this.save.save(); });
    bindRange('#set-bgmvol', '#lbl-bgmvol', (v) => `${Math.round(v * 100)}%`, (v, saveNow) => { s.musicVol = v; this.sound.mix(); if (saveNow) this.save.save(); });
    bindRange('#set-sfxvol', '#lbl-sfxvol', (v) => `${Math.round(v * 100)}%`, (v, saveNow) => { s.sfxVol = v; this.sound.mix(); if (saveNow) this.save.save(); });
    for(const [key,prop] of [['amb','ambienceVol'],['voicevol','voiceVol']]){
      bindRange('#set-'+key,'#lbl-'+key,v=>Math.round(v*100)+'%',(v,save)=>{
        s[prop]=v; this.sound.mix(); if(save)this.save.save();
      });
    }
    for(const [key,prop] of [['mute','muted'],['narrator','narratorOn'],['voice','voiceOn']]){
      bind('#set-'+key,e=>{s[prop]=e.target.checked;this.sound.stopVoice();this.save.save();});
    }
    body.querySelector('#voice-test').addEventListener('click',async ()=>{
      this.sound.unlock();
      if(s.muted)return this.showToast(zh?'請先關閉靜音':'Turn off mute first.');
      if(!s.narratorOn||!s.voiceOn||!this.sound._vol('voice'))
        return this.showToast(zh?'請開啟旁白、配音與音量':'Enable narration, voice and volume first.');
      const ok=await this.sound.speak(DUB_PAIRS[157][zh?0:1]);
      if(this.screen==='settings')this.showToast(ok&&this.sound.ctx?.state==='running'?
        (zh?'旁白播放中':'Playing narration'):
        (zh?'播放失敗，請確認裝置音訊權限後再試':'Playback failed. Check audio permissions and retry.'));
    });
    body.querySelector('#voice-preload')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (btn.disabled) return;
      btn.disabled = true;
      const res = await this.sound.preloadVoices(s.lang, (done, total) => {
        btn.textContent = this.t('voicePreloading').replace('{done}', done).replace('{total}', total);
      });
      btn.textContent = this.t('voicePreloadDone').replace('{ok}', res.ok).replace('{total}', res.total);
      btn.disabled = false;
    });
    bind('#set-chatter',e=>{s.chatter=e.target.checked;if(!s.chatter)this.sound.stopVoice();this.save.save();});
    bind('#set-scares',e=>{s.scares=e.target.checked;this.save.save();});
    bind('#set-shake', (e) => { s.screenShake = e.target.checked; this.save.save(); });
    bind('#set-motion', (e) => { s.reduceMotion = e.target.checked; this.save.save(); this._refreshTexts(); });
    bind('#set-clear-weather',e=>{s.clearWeather=e.target.checked;this.save.save();});
    bind('#set-bricks',e=>{s.brickStyle=e.target.checked;this.save.save();this._refreshTexts();});
    bind('#set-arcade',e=>{
      s.arcadeStyle=e.target.checked;this.save.save();this._refreshTexts();this._renderSettings();
      this.root.querySelector('#set-arcade')?.focus({preventScroll:true});
    });
    bind('#set-flash', (e) => { s.antiFlash = e.target.checked; this.save.save();this._refreshTexts(); });
    bindThumbLab(body,s,zh);
    bind('#set-sprint',e=>{s.touchSprint=e.target.checked;this.save.save();});
    bind('#set-guard',e=>{s.guardRestart=e.target.checked;this.save.save();this._refreshTexts();});
    bindRange('#set-sensitivity','#lbl-sensitivity',v=>Math.round(v*100)+'%',(v,end)=>{s.touchSensitivity=v;if(end)this.save.save();});
    bindRange('#set-lift','#lbl-lift',v=>v+'px',(v,end)=>{s.touchLift=v;this._syncDeviceClass();if(end)this.save.save();});
    bind('#set-dock', (e) => { s.showTouchDock = e.target.checked; this.save.save(); this._refreshTexts(); syncViewportLater(); });
    bind('#set-dmarkers', (e) => { s.deathMarkers = e.target.checked; this.save.save(); });
    bind('#set-ghost', (e) => { s.ghostReplay = e.target.checked; this.save.save(); });
    bind('#set-haptics', (e) => { s.haptics = e.target.checked; this.save.save(); });
    bind('#set-wakelock', (e) => { s.wakeLock = e.target.checked; this.save.save(); });
    bind('#set-landscape', (e) => { s.enforceLandscape = e.target.checked; s.enforceLandscapeMigrated = true; this.save.save(); this._syncOrientationGate(); this._refreshTexts(); });
    bind('#set-swap-touch', (e) => { s.swapTouchSides = e.target.checked; this.save.save(); this._refreshTexts(); syncViewportLater(); });
    bind('#set-tcmode', (e) => { s.touchControlMode = e.target.value; this.save.save(); this._refreshTexts(); });
    bind('#set-tclayout', (e) => { s.touchLayout = e.target.value === 'floating' ? 'floating' : 'docked'; this.save.save(); this._refreshTexts(); syncViewportLater(); });
    body.querySelector('#set-install')?.addEventListener('click', () => this._openInstallModal());
    bind('#set-qual', (e) => { s.quality = e.target.value; this.save.save(); });
    bind('#set-fps', (e) => { s.showFps = e.target.checked; this.save.save(); });
    bind('#set-skin', (e) => { s.skin = e.target.value; this.save.save(); });
    bindRange('#set-zoom', '#lbl-zoom', (v) => `${v.toFixed(2)}x`, (v, saveNow) => {
      s.cameraZoom = v;
      this.engine.cameraZoom = v;
      this._syncViewportMetrics();
      if (saveNow) { this.save.save(); this._refreshTexts(); }
    });
    bindRange('#set-tsize', '#lbl-tsize', (v) => `${Math.round(v * 100)}%`, (v, saveNow) => {
      s.touchSize = v;
      this._refreshTexts();
      syncViewportLater();
      if (saveNow) this.save.save();
    });
    bindRange('#set-topac', '#lbl-topac', (v) => `${Math.round(v * 100)}%`, (v, saveNow) => {
      s.touchOpacity = v;
      this._refreshTexts();
      if (saveNow) this.save.save();
    });

    body.querySelectorAll('[data-rebind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-rebind');
        btn.textContent = this.t('pressAnyKey');
        this.input.startRebind(act, () => {
          this.save.save();
          this._renderSettings();
        });
      });
    });

    body.querySelector('#set-fullscreen').addEventListener('click', () => {
      if (this._isFullscreen()) {
        try { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); } catch { /* ignore */ }
      } else {
        this._enterFullscreenAndLandscape({ userTriggered: true });
      }
    });
    body.querySelector('#set-export').addEventListener('click', () => {
      const json = this.save.exportJSON();
      this._downloadFile(json, 'trust-nothing-save.json');
      this._copyText(json);
      this.openModal(this.t('exportSave'), this.t('saveExported'), { textareaValue: json, onlyOk: true });
    });
    body.querySelector('#set-import').addEventListener('click', () => {
      this.openModal(this.t('importSave'), zh ? '貼上存檔 JSON 或載入 .json 檔案：' : 'Paste save JSON or upload .json file:', {
        textareaValue: '',
        allowFileUpload: true,
        onConfirm: (val) => {
          if (this.save.importJSON(val)) {
            this.showToast(this.t('saveImported'));
            this._refreshTexts();
            this._renderSettings();
          } else {
            this.showToast(this.t('saveError'));
          }
        }
      });
    });
    body.querySelector('#set-reset').addEventListener('click', () => {
      this.openModal(this.t('resetSave'), this.t('confirmReset'), {
        onConfirm: () => {
          this.save.reset();
          this.showToast(this.t('resetComplete'));
          this._refreshTexts();
          this._renderSettings();
        }
      });
    });
  }

  _renderEditorInspector() {
    const insp = this.root.querySelector('#ed-inspector');
    if (!insp) return;
    const trig = this.editor.selectedTrigger;
    const obj = this.editor.selectedObj;
    if (!obj && !trig) {
      insp.classList.add('hidden');
      return;
    }
    insp.classList.remove('hidden');
    if (trig && !obj) {
      const targetOpts = ['', ...this.editor.level.traps.map((t) => t.id)]
        .map((id) => `<option value="${id}" ${trig.targetId === id ? 'selected' : ''}>${id || '(none)'}</option>`).join('');
      insp.innerHTML = `
        <div class="tn-insp-title">${this.t('triggerInspector')}: <b>${trig.id}</b></div>
        <div class="tn-insp-grid">
          <label for="ed-tp-w">w <input id="ed-tp-w" type="number" data-tprop="w" value="${trig.w}" /></label>
          <label for="ed-tp-h">h <input id="ed-tp-h" type="number" data-tprop="h" value="${trig.h}" /></label>
          <label for="ed-tp-target" style="grid-column:span 2">targetId <select id="ed-tp-target" data-tprop="targetId">${targetOpts}</select></label>
          <label for="ed-tp-once" class="tn-insp-check"><input id="ed-tp-once" type="checkbox" data-tprop="once" ${trig.once !== false ? 'checked' : ''} /> once</label>
        </div>
      `;
      insp.querySelectorAll('[data-tprop]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const k = inp.getAttribute('data-tprop');
          const v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) : inp.value;
          this.editor.updateSelectedTriggerProp(k, v);
        });
      });
      return;
    }

    const p = obj.props || {};
    const zh=this.lang()==='zh-TW';
    const options=this.editor.level.traps.map((t,i)=>({t,i})).filter(({t})=>t!==obj);
    const choices=selected=>{
      const empty='<option value="">'+(zh?'未指定':'None')+'</option>';
      return empty+options.map(({t,i})=>{
        const id=String(t.id).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
        const name=TRAP_MAP[t.type]?.[zh?'nameZh':'nameEn']||'';
        return `<option value="${id}" ${selected===t.id?'selected':''}>${i+1} · ${name} (${id})</option>`;
      }).join('');
    };
    const chainOpts=choices(obj.chainTo);
    const extras = [];
    if(obj.type!=='scare_pop'){
      extras.push('<div class="tn-insp-wide">'+(zh?'時序骨牌 · 從啟動起算，優先於單一連鎖':'Timed chain · seconds from release, replaces single link')+'</div>');
      const beats=dominoEdges(obj.chain);
      for(let i=0;i<Math.min(3,beats.length+1);i++){
        extras.push(`<label>${zh?'目標':'Target'} ${i+1}<select data-prop="beat${i}Target">${choices(beats[i]?.target)}</select></label>`,
          `<label>${zh?'第幾秒':'At second'}<input type="number" min="0" max="10" step=".01" data-prop="beat${i}Delay" value="${beats[i]?.delay??i*.3}" ${beats[i]?'':'disabled'}></label>`);
      }
    }
    if(obj.type==='scare_pop'){
      const zh=this.lang()==='zh-TW';
      extras.push(`<label>${zh?'驚嚇造型':'Scare'}<select data-prop="variant">${(zh?['鬼臉','蝙蝠群','假尖牙']:['Mask','Bats','Jaws']).map((n,i)=>'<option value="'+i+'" '+((p.variant||0)===i?'selected':'')+'>'+n+'</option>').join('')}</select></label>`);
    }
    if(obj.type==='trick_relay')extras.push(`<label>${this.lang()==='zh-TW'?'接力秒數':'Fuse (s)'}<input type="number" min=".25" max="4" step=".05" data-prop="fuse" value="${p.fuse??.55}"></label>`);
    if(obj.type==='trick_relay'){
      const labels=zh?['起跳','左退','停步 > 0.35 秒','向前衝']:['Jump','Retreat','Stop > 0.35 s','Rush'];
      RELAY_ACTIONS.forEach((key,i)=>extras.push(`<label>${labels[i]}<select data-prop="${key}">${choices(obj[key]||p[key]||(i===0?p.jumpTo:''))}</select></label>`));
      extras.push(`<label class="tn-insp-check"><input type="checkbox" data-prop="instant" ${p.instant?'checked':''}>${zh?'直接啟動（無分岔時）':'Instant without branches'}</label>`);
    }
    if(obj.type==='chain_spike')extras.push(`<label class="tn-insp-check"><input type="checkbox" data-prop="onRetryCounter" ${obj.onRetryCounter?'checked':''}>${zh?'記仇：下條命反跳':'Counter retry jump'}</label>`);
    if(['offscreen_missile','falling_spike','drop_ceiling'].includes(obj.type))
      extras.push(`<label class="tn-insp-check"><input type="checkbox" data-prop="baitWindow" ${p.baitWindow?'checked':''}>${zh?'雙圈騙招':'Bait window'}</label>`);
    if(['scare_pop','trick_relay'].includes(obj.type))extras.push(`<label class="tn-insp-check"><input type="checkbox" data-prop="linkOnly" ${p.linkOnly?'checked':''}>${this.lang()==='zh-TW'?'僅連動啟動':'Chain only'}</label>`);
    if(['offscreen_missile','falling_spike','jump_triggered_spike'].includes(obj.type)||obj.type==='drop_ceiling'&&p.baitWindow){
      const key=obj.type==='jump_triggered_spike'?'retract':'reload';
      extras.push(`<label>${this.lang()==='zh-TW'?'再觸發秒數（0 關）':'Rearm s (0 off)'}<input type="number" min="0" step="0.1" data-prop="${key}" value="${p[key]||0}"></label>`);
    }
    if (obj.type === 'lying_sign') {
      extras.push(`<label for="ed-p-textZh">textZh <input id="ed-p-textZh" type="text" data-prop="textZh" value="${p.textZh ?? '安全 →'}" /></label>`);
      extras.push(`<label for="ed-p-textEn">textEn <input id="ed-p-textEn" type="text" data-prop="textEn" value="${p.textEn ?? 'SAFE →'}" /></label>`);
    }
    if (obj.type === 'patience_gate') extras.push(`<label for="ed-p-waitSec">waitSec <input id="ed-p-waitSec" type="number" step="0.1" data-prop="waitSec" value="${p.waitSec ?? 1.8}" /></label>`);
    if (obj.type === 'fake_countdown') extras.push(`<label for="ed-p-seconds">seconds <input id="ed-p-seconds" type="number" step="0.5" data-prop="seconds" value="${p.seconds ?? 5}" /></label>`);
    if (obj.type === 'time_warp') extras.push(`<label for="ed-p-timeScale">timeScale <input id="ed-p-timeScale" type="number" step="0.1" data-prop="timeScale" value="${p.timeScale ?? 0.5}" /></label>`);
    if (obj.type === 'jump_mod' || obj.type === 'cursed_coin') extras.push(`<label for="ed-p-jumpScale">jumpScale <input id="ed-p-jumpScale" type="number" step="0.05" data-prop="jumpScale" value="${p.jumpScale ?? 1.45}" /></label>`);
    if (obj.type === 'size_shift') extras.push(`<label for="ed-p-scale">scale <input id="ed-p-scale" type="number" step="0.1" data-prop="scale" value="${p.scale ?? 0.6}" /></label>`);
    if (obj.type === 'flee_exit' || obj.type === 'reverse_progress') {
      extras.push(`<label for="ed-p-destX">destX <input id="ed-p-destX" type="number" data-prop="destX" value="${p.destX ?? 120}" /></label>`);
      extras.push(`<label for="ed-p-destY">destY <input id="ed-p-destY" type="number" data-prop="destY" value="${p.destY ?? 360}" /></label>`);
    }
    if (obj.type === 'weaponized_trap') extras.push(`<label for="ed-p-breakId">breakId <input id="ed-p-breakId" type="text" data-prop="breakId" value="${p.breakId ?? ''}" /></label>`);
    if (obj.type === 'bait_switch' || obj.type === 'world_shift_item') {
      extras.push(`<label for="ed-p-unlockExit" class="tn-insp-check"><input id="ed-p-unlockExit" type="checkbox" data-prop="unlockExit" ${p.unlockExit ? 'checked' : ''} /> unlockExit</label>`);
    }
    if (obj.type === 'tracking_laser') {
      extras.push(`<label for="ed-p-chargeTime">chargeTime <input id="ed-p-chargeTime" type="number" step="0.05" data-prop="chargeTime" value="${p.chargeTime ?? 0.62}" /></label>`);
      extras.push(`<label for="ed-p-cooldown">cooldown <input id="ed-p-cooldown" type="number" step="0.1" data-prop="cooldown" value="${p.cooldown ?? 0.82}" /></label>`);
      extras.push(`<label for="ed-p-turnSpeed">turnSpeed <input id="ed-p-turnSpeed" type="number" step="0.2" data-prop="turnSpeed" value="${p.turnSpeed ?? 3.8}" /></label>`);
    }
    if (obj.type === 'radar_spike_zone') {
      extras.push(`<label for="ed-p-lockTime">lockTime <input id="ed-p-lockTime" type="number" step="0.05" data-prop="lockTime" value="${p.lockTime ?? 0.40}" /></label>`);
      extras.push(`<label for="ed-p-cooldown">cooldown <input id="ed-p-cooldown" type="number" step="0.1" data-prop="cooldown" value="${p.cooldown ?? 0.52}" /></label>`);
    }
    if (obj.type === 'proximity_seeker') {
      extras.push(`<label for="ed-p-lockTime">lockTime <input id="ed-p-lockTime" type="number" step="0.05" data-prop="lockTime" value="${p.lockTime ?? 0.18}" /></label>`);
      extras.push(`<label for="ed-p-duration">duration <input id="ed-p-duration" type="number" step="0.2" data-prop="duration" value="${p.duration ?? 3.4}" /></label>`);
      extras.push(`<label for="ed-p-turnSpeed">turnSpeed <input id="ed-p-turnSpeed" type="number" step="0.5" data-prop="turnSpeed" value="${p.turnSpeed ?? 7.2}" /></label>`);
      extras.push(`<label for="ed-p-leashRange">leashRange <input id="ed-p-leashRange" type="number" data-prop="leashRange" value="${p.leashRange ?? Math.round((p.range ?? 160) * 1.85)}" /></label>`);
    }
    if (obj.type === 'vortex_tracker') {
      extras.push(`<label for="ed-p-pull">pull <input id="ed-p-pull" type="number" data-prop="pull" value="${p.pull ?? 220}" /></label>`);
    }
    if (obj.type === 'falling_text') {
      extras.push(`<label for="ed-p-textZh">textZh <input id="ed-p-textZh" type="text" data-prop="textZh" value="${p.textZh ?? '前方安全 ↓'}" /></label>`);
      extras.push(`<label for="ed-p-textEn">textEn <input id="ed-p-textEn" type="text" data-prop="textEn" value="${p.textEn ?? 'SAFE AHEAD ↓'}" /></label>`);
      extras.push(`<label for="ed-p-dropY">dropY <input id="ed-p-dropY" type="number" data-prop="dropY" value="${p.dropY ?? ''}" /></label>`);
      extras.push(`<label for="ed-p-rattleTime">rattleTime <input id="ed-p-rattleTime" type="number" step="0.02" data-prop="rattleTime" value="${p.rattleTime ?? 0.09}" /></label>`);
    }
    if (obj.type === 'launch_floor') {
      extras.push(`<label for="ed-p-igniteDelay">igniteDelay <input id="ed-p-igniteDelay" type="number" step="0.02" data-prop="igniteDelay" value="${p.igniteDelay ?? 0.07}" /></label>`);
      extras.push(`<label for="ed-p-ejectVy">ejectVy <input id="ed-p-ejectVy" type="number" data-prop="ejectVy" value="${p.ejectVy ?? -160}" /></label>`);
    }
    if (obj.type === 'mimic_cloud') {
      extras.push(`<label for="ed-p-dropDist">dropDist <input id="ed-p-dropDist" type="number" data-prop="dropDist" value="${p.dropDist ?? 170}" /></label>`);
      extras.push(`<label for="ed-p-telegraph">telegraph <input id="ed-p-telegraph" type="number" step="0.02" data-prop="telegraph" value="${p.telegraph ?? 0.11}" /></label>`);
    }
    if (obj.type === 'conveyor_betray') {
      extras.push(`<label for="ed-p-pushSpeed">pushSpeed <input id="ed-p-pushSpeed" type="number" data-prop="pushSpeed" value="${p.pushSpeed ?? -185}" /></label>`);
    }
    if (obj.type === 'bumper_wall') {
      extras.push(`<label for="ed-p-bounceVx">bounceVx <input id="ed-p-bounceVx" type="number" data-prop="bounceVx" value="${p.bounceVx ?? 330}" /></label>`);
      extras.push(`<label for="ed-p-bounceVy">bounceVy <input id="ed-p-bounceVy" type="number" data-prop="bounceVy" value="${p.bounceVy ?? -250}" /></label>`);
    }
    if (obj.type === 'rebel_sign') {
      extras.push(`<label for="ed-p-textZh">textZh <input id="ed-p-textZh" type="text" data-prop="textZh" value="${p.textZh ?? '我只是路牌'}" /></label>`);
      extras.push(`<label for="ed-p-textEn">textEn <input id="ed-p-textEn" type="text" data-prop="textEn" value="${p.textEn ?? 'JUST A SIGN'}" /></label>`);
      extras.push(`<label for="ed-p-duration">duration <input id="ed-p-duration" type="number" step="0.1" data-prop="duration" value="${p.duration ?? 2.2}" /></label>`);
    }

    insp.innerHTML = `
      <div class="tn-insp-title">${this.t('inspector')}: <b>${TRAP_MAP[obj.type]?.[this.lang()==='zh-TW'?'nameZh':'nameEn']||obj.type}</b> (${obj.id})</div>
      <div class="tn-insp-grid">
        <label for="ed-p-w">w <input id="ed-p-w" type="number" data-prop="w" value="${obj.w}" /></label>
        <label for="ed-p-h">h <input id="ed-p-h" type="number" data-prop="h" value="${obj.h}" /></label>
        <label for="ed-p-range">range <input id="ed-p-range" type="number" data-prop="range" value="${p.range ?? 80}" /></label>
        <label for="ed-p-speed">speed <input id="ed-p-speed" type="number" data-prop="speed" value="${p.speed ?? 180}" /></label>
        <label for="ed-p-delay">delay <input id="ed-p-delay" type="number" step="0.05" data-prop="delay" value="${obj.delay ?? 0}" /></label>
        <label for="ed-p-moveX">moveX <input id="ed-p-moveX" type="number" data-prop="moveX" value="${p.moveX ?? 0}" /></label>
        <label for="ed-p-moveY">moveY <input id="ed-p-moveY" type="number" data-prop="moveY" value="${p.moveY ?? 0}" /></label>
        <label for="ed-p-chainTo">chainTo <select id="ed-p-chainTo" data-prop="chainTo">${chainOpts}</select></label>
        ${extras.join('')}
      </div>
    `;
    insp.querySelectorAll('[data-prop]').forEach((inp) => {
      if(obj.type==='scare_pop'&&['chainTo','moveX','moveY','speed'].includes(inp.dataset.prop))inp.parentNode.hidden=true;
      const labels={w:'寬度',h:'高度',range:'範圍',speed:'速度',delay:'延遲（秒）',moveX:'水平位移',moveY:'垂直位移',chainTo:'連鎖目標'};
      if(this.lang()==='zh-TW'&&labels[inp.dataset.prop])inp.parentNode.firstChild.textContent=labels[inp.dataset.prop];
      inp.addEventListener('change', () => {
        const k = inp.getAttribute('data-prop');
        const v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) : inp.value;
        this.editor.updateSelectedProp(k, v);
      });
    });
  }

  _editorStatus(write=false){
    const ed=this.editor,l=ed.level,zh=this.lang()==='zh-TW',q=id=>this.root.querySelector('#ed-'+id);
    q('name').value=l.nameZh||'';q('chapter').value=String(l.chapter);
    q('size').value=l.width+'x'+l.height;
    q('undo').disabled=!ed.undoStack.length;q('redo').disabled=!ed.redoStack.length;
    const desc=TRAP_MAP[ed.selectedTrapType];
    const help={
      tile:['拖曳畫地形，整筆可復原','Drag to paint. Undo a whole stroke.'],
      erase:['拖曳擦除地形與機關','Drag to erase tiles and traps.'],
      select:['點選後拖移；Shift 多選','Drag to move. Shift selects multiple.'],
      trap:[desc?.nameZh+'：'+desc?.descZh,desc?.nameEn+': '+desc?.descEn],
      chain:['先點來源，再點要觸發的機關','Pick the source, then the target.'],
      path:['選取機關後點地圖新增路徑','Select a trap, then add waypoints.'],
      preset:['點地圖放置整組機關','Tap the map to stamp the combo.'],
      spawn:['點選出生位置','Tap to set spawn.'],exit:['點選出口位置','Tap to set exit.'],
      secret:['點選密室位置','Tap to place a secret.'],trigger:['先選機關，再點地圖放感應區','Select a trap, then place a sensor.']
    };
    q('guide').textContent=help[ed.tool]?.[zh?0:1]||'';
    q('fit').textContent=Math.round(ed.zoom*100)+'%';
    q('minus').disabled=q('pan').disabled=ed.zoom===1;
    q('plus').disabled=ed.zoom===3;
    q('pan').classList.toggle('active',!!ed.panMode);
    q('pan').textContent=ed.panMode?(zh?'回到編輯':'Edit'):(zh?'平移':'Pan');
    if(ed.panMode)q('guide').textContent=zh?'拖動畫布，完成後按「回到編輯」':'Drag the canvas, then press Edit.';
    if(write){
      try{
        localStorage.setItem('tn-editor-draft-v1',JSON.stringify(l));
        q('draft').textContent=zh?'草稿已存':'Draft saved';
      }catch{q('draft').textContent=zh?'未儲存，請匯出':'Not saved. Export.';}
    }
  }

  _renderEditorUI() {
    const zh=this.lang()==='zh-TW',q=id=>this.root.querySelector('#ed-'+id);
    q('start').textContent=zh?'範本':'Templates';
    q('find').placeholder=zh?'搜尋全部 '+TRAP_REGISTRY.length+' 種機關':'Search all '+TRAP_REGISTRY.length+' traps';
    q('tabs').innerHTML=(zh?['地圖工具','機關庫']:['Build','Traps']).map((name,i)=>
      '<button class="tn-cat-btn '+(!!i===!!this.edCatalog?'active':'')+'">'+name+'</button>').join('');
    q('tabs').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{this.edCatalog=!!i;this._renderEditorUI();});
    q('build').hidden=!!this.edCatalog;q('catalog').hidden=!this.edCatalog;
    this._editorStatus();
    const toolsEl = this.root.querySelector('#ed-tools');
    const tools = [
      { id: 'tile', label: this.t('toolTile') },
      { id: 'erase', label: this.t('toolErase') },
      { id: 'trap', label: this.t('toolTrap') },
      { id: 'select', label: this.t('toolSelect') },
      { id: 'trigger', label: this.t('toolTrigger') },
      { id: 'chain', label: this.t('toolChain') },
      { id: 'path', label: this.t('toolPath') },
      { id: 'spawn', label: this.t('toolSpawn') },
      { id: 'exit', label: this.t('toolExit') },
      { id: 'secret', label: this.t('toolSecret') }
    ];
    toolsEl.innerHTML = tools
      .map((tl) => `<button class="tn-btn tn-btn-xs ${this.editor.tool === tl.id ? 'tn-btn-primary' : ''}" data-tool="${tl.id}">${tl.label}</button>`)
      .join('');
    toolsEl.querySelectorAll('[data-tool]').forEach((b) => {
      b.addEventListener('click', () => {
        this.editor.panMode=false;
        this.editor.tool = b.getAttribute('data-tool');
        if(this.editor.tool==='trap')this.edCatalog=true;
        if(this.editor.tool!=='chain')this.editor.chainSource=null;
        this._renderEditorUI();
      });
    });

    // Tile brush selector (Solid / Spike / Lava)
    const brushEl = this.root.querySelector('#ed-tile-brush');
    if (brushEl) {
      const brushes = [
        { v: 1, label: this.t('tileSolid'), col: '#64748b' },
        { v: 4, label: this.t('tileSpike'), col: '#ef4444' },
        { v: 5, label: this.t('tileLava'), col: '#f97316' }
      ];
      brushEl.innerHTML = brushes.map((b) =>
        `<button class="tn-cat-btn ${this.editor.tileVal === b.v && this.editor.tool === 'tile' ? 'active' : ''}" data-tv="${b.v}"><span class="tn-dot" style="display:inline-block;margin-right:3px;background:${b.col}"></span>${b.label}</button>`
      ).join('');
      brushEl.querySelectorAll('[data-tv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.editor.tileVal = Number(btn.getAttribute('data-tv'));
          this.editor.panMode=false;
          this.editor.tool = 'tile';
          this._renderEditorUI();
        });
      });
    }

    // Layer toggles (localized!)
    const layerLabelMap = {
      tiles: this.t('layerTiles'),
      traps: this.t('layerTraps'),
      triggers: this.t('layerTriggers'),
      chains: this.t('layerChains')
    };
    const layersEl = this.root.querySelector('#ed-layers');
    layersEl.innerHTML = ['tiles', 'traps', 'triggers', 'chains']
      .map((ly) => `<label for="ed-ly-${ly}" class="tn-layer-chip"><input id="ed-ly-${ly}" type="checkbox" data-ly="${ly}" ${this.editor.layers[ly] ? 'checked' : ''}/>${layerLabelMap[ly]}</label>`)
      .join('');
    layersEl.querySelectorAll('[data-ly]').forEach((cb) => {
      cb.addEventListener('change', () => {
        this.editor.layers[cb.getAttribute('data-ly')] = cb.checked;
        this.editor.render();
      });
    });

    // Reusable trap combo presets
    const preEl = this.root.querySelector('#ed-presets');
    preEl.innerHTML = EDITOR_PRESETS.map(
      (pr) => `<button class="tn-cat-btn" data-pre="${pr.id}">+ ${this.lang() === 'zh-TW' ? pr.nameZh : pr.nameEn}</button>`
    ).join('');
    preEl.querySelectorAll('[data-pre]').forEach((b) => {
      b.addEventListener('click', () => {
        this.editor.pendingPreset=b.getAttribute('data-pre');
        this.editor.panMode=false;
        this.editor.tool='preset';this.edCatalog=false;
        this._renderEditorUI();
      });
    });

    const cats = [
      { id: 'terrain', label: this.t('catTerrain') },
      { id: 'attack', label: this.t('catAttack') },
      { id: 'psych', label: this.t('catPsych') },
      { id: 'item', label: this.t('catItem') },
      { id: 'physics', label: this.t('catPhysics') },
      { id: 'goal_ui', label: this.t('catGoalUi') }
    ];
    const catEl = this.root.querySelector('#ed-trap-cats');
    catEl.innerHTML = cats
      .map((c) => `<button class="tn-cat-btn ${this.selectedTrapCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`)
      .join('');
    catEl.querySelectorAll('[data-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedTrapCat = b.getAttribute('data-cat');
        q('find').value='';
        this._renderEditorUI();
      });
    });

    const listEl = this.root.querySelector('#ed-trap-list');
    const term=q('find').value.trim().toLowerCase();
    q('presets').hidden=!!term;
    const aliases={falling_spike:'落刺 落石 掉刺 天花板',hidden_spike:'暗刺 地刺 隱藏尖刺',crumble_floor:'碎地板 崩塌 消失平台',laser_beam:'激光 光束',gravity_flip:'反重力 顛倒',fake_exit:'假門 假終點',lying_sign:'告示 路牌'};
    const traps = TRAP_REGISTRY.filter(tr=>term?[tr.nameZh,tr.nameEn,tr.type,tr.descZh,tr.descEn,aliases[tr.type]].join(' ').toLowerCase().includes(term):tr.category===this.selectedTrapCat);
    listEl.innerHTML = traps
      .map((tr) => {
        const name = this.lang() === 'zh-TW' ? tr.nameZh : tr.nameEn;
        const active = this.editor.selectedTrapType === tr.type && this.editor.tool === 'trap';
        return `<button class="tn-trap-item ${active ? 'active' : ''}" data-tr="${tr.type}" title="${this.lang() === 'zh-TW' ? tr.descZh : tr.descEn}">
          <span class="tn-dot" style="background:${tr.color}"></span>${name}
        </button>`;
      })
      .join('');
    if(!traps.length)listEl.textContent=zh?'沒有符合的機關，請換個關鍵字。':'No matches. Try another term.';
    listEl.querySelectorAll('[data-tr]').forEach((b) => {
      b.addEventListener('click', () => {
        this.editor.selectedTrapType = b.getAttribute('data-tr');
        this.editor.panMode=false;
        this.editor.tool = 'trap';
        this.edCatalog=false;
        this._renderEditorUI();
      });
    });

    this._renderEditorInspector();
    this.editor.render();
  }

  startLevel(idx, mode = 'normal') {
    if(mode==='skyway'&&(idx!==0||this.mp.isConnected()))return;
    if(mode==='circuit'){
      if(!this.mp.isConnected() || !NET_TRACKS[this.mp.mode]?.includes(idx) || idx!==this.mp.roomLevelId ||
          (this.mp.mode==='director'&&this.mp.you?.isHost) || (this.mp.mode==='tournament'&&!this.mp.tournament?.active))return;
    }else if(this.mp.isConnected()||this.mp.status==='connecting'){
      this.showToast(this.lang()==='en'?'Leave the online room before solo play.':'請先退出聯機房間，再進入單人關卡。');
      this.showScreen('multiplayer');return;
    }
    if(mode==='longhaul'&&(this.mp.isConnected()||!Number.isInteger(idx)||!LONG_ROUTES[idx]))return;
    if(mode==='midway'&&(this.mp.isConnected()||!Number.isInteger(idx)||!MID_ROUTES[idx]))return;
    this.input.clearAll();
    if (this.zeroDeathTimer) { clearTimeout(this.zeroDeathTimer); this.zeroDeathTimer = null; }
    this.currentLevelIdx = idx;
    this.playMode = mode;
    this.achAtStart=new Set(this.save.data.achievements);
    this.engine.echoMode = mode === 'echo';
    this.engine.bossMode = mode === 'boss';
    this.lastTrail = [];
    this.lastCause = '';
    this.sessionDeaths = 0;
    this.levelHintUsed = false;
    this.paused = false;
    this.modalPaused = false;
    const lv = mode==='circuit'?circuitLevel(idx):mode==='skyway'?skyStage():mode==='longhaul'?longStage(idx):mode==='midway'?midStage(idx):mode==='kiln'?kilnStage():mode==='endless'?riftRegion(idx):mode === 'boss' ? bossStage(idx) : mode === 'archive' ? archiveStage(idx) : ALL_LEVELS[idx];
    this.engine.lang = this.lang();
    this.engine.cameraZoom = this.save.data.settings.cameraZoom ?? 1.55;
    let ghostInputs = mode!=='circuit' && !this.engine.echoMode && !this.engine.bossMode && mode !== 'extra' && this.save.data.settings.ghostReplay !== false
      ? decodeRLEInputs(this.save.data.bestReplays[lv.id] || '')
      : [];
    // Don't guide players along obsolete terrain. Keep their saved records.
    const revised = !!lv[FRONTS]||['1-5','2-2','2-4','2-5','2-6','3-3','3-4','3-6','4-4','4-6','6-4','6-9'].includes(lv.id)
      || lv.traps.some(({props:p})=>p && (p.reload || p.retract || p.trip || p.highWire || p.revisit));
    if (ghostInputs.length && revised
        && !verifyAuthorRun(lv,this.save.data.bestReplays[lv.id])) {
      ghostInputs = [];
    }
    this.engine.narrator=mode==='circuit'?this.circuitNarrator:this.narrator;
    this.engine.loadLevel(lv, mode === 'extra', ghostInputs);
    if(mode==='endless')this.engine.showBanner(this.lang()==='zh-TW'?'黃線外可等，裂橋別停。青色信標存檔。':'Wait outside the marks. Run over cracks. Teal saves.');
    if (mode === 'echo') this.narrator.sayCustom('我只瞄準過去的你。別站在眼睛裡。','I aim at your past. Step out of the eye.');
    if (mode === 'boss') this.narrator.sayCustom('紅區會傷人，白線縮完前快離開！','Get out of red zones before the white timer runs out!');
    if (mode === 'archive') this.narrator.sayCustom(lv.hintZh,lv.hintEn);
    this.renderer.triggerTransition();
    this.sound.startMusic(lv.chapter,mode);
    this.showScreen('play');
    this.root.querySelector('#overlay-pause').classList.add('hidden');
    this.root.querySelector('#overlay-clear').classList.add('hidden');
    this.root.querySelector('#btn-stop-test').classList.add('hidden');
    this.engine.remotePeers=[];
    this.root.querySelector('#btn-pause-menu').textContent=mode==='circuit'?(this.lang()==='en'?'Lobby':'回到聯機大廳'):this.t('mainMenu');
    this._updateMpInGameBar();
    this._syncViewportMetrics();
    this._updateHUD();
  }

  playCustomLevel(levelData, fromManager = false) {
    if(this.mp.isConnected()||this.mp.status==='connecting'){this.showScreen('multiplayer');return;}
    this.input.clearAll();
    this.testingOwnMap = !fromManager;
    this.engine.bossMode = false;
    this.engine.echoMode = false;
    this.lastTrail = [];
    this.playMode = 'playtest';
    this.sessionDeaths = 0;
    this.levelHintUsed = false;
    this.paused = false;
    this.modalPaused = false;
    if (fromManager) this.save.recordCustomPlayed();
    this.engine.lang = this.lang();
    this.engine.cameraZoom = this.save.data.settings.cameraZoom ?? 1.55;
    const verified = verifyAuthorRun(levelData,levelData.authorRun);
    this.engine.loadLevel(levelData, false, verified && this.save.data.settings.ghostReplay ?
      decodeRLEInputs(levelData.authorRun) : []);
    if (verified) this.showToast(this.lang()==='en' ? 'Verified clear' : '作者路線已驗證');
    this.renderer.triggerTransition();
    this.sound.startMusic(levelData.chapter || 1);
    this.showScreen('play');
    this.root.querySelector('#overlay-pause').classList.add('hidden');
    this.root.querySelector('#overlay-clear').classList.add('hidden');
    this.root.querySelector('#btn-stop-test').classList.remove('hidden');
    this._updateHUD();
  }

  _handleManualRestart() {
    if (this.playMode === 'zero_death') {
      const targetIdx = this.challengeScope > 0
        ? Math.max(0, ALL_LEVELS.findIndex((l) => l.chapter === this.challengeScope))
        : 0;
      this.startLevel(targetIdx, 'zero_death');
    } else {
      this.engine.resetLevel();
    }
  }

  _drawHistory(progress) {
    const lv = this.engine.level;
    const points = this.save.data.trials.deaths[lv.id] || [];
    drawRunMap(this.root.querySelector('#run-map'), lv, points, this.lastTrail, progress);
  }

  togglePause(force) {
    this.paused = force !== undefined ? force : !this.paused;
    this.input.clearAll();
    if (this.paused && this.mp.isConnected()) this.mp.leavePlay();
    if(this.paused)this.sound.stopVoice();
    this.root.querySelector('#overlay-pause').classList.toggle('hidden', !this.paused);
    if (this.paused) {
      const lv = this.engine.level;
      const hasCheckpoint = !!this.engine.sky?.stop||!!this.engine.mid?.saved || (this.playMode === 'kiln' && (this.engine.kiln?.stop || 0) > 0);
      const pfs = this.root.querySelector('#btn-pause-from-start');
      const pr = this.root.querySelector('#btn-pause-restart');
      if (pfs) pfs.classList.toggle('hidden', !hasCheckpoint);
      if (pr) pr.textContent = this.t(hasCheckpoint ? 'pauseAtSave' : 'restart');
      const panel = this.root.querySelector('#run-analysis');
      const points = this.save.data.trials.deaths[lv.id] || [];
      panel.hidden = !points.length || this.playMode === 'playtest';
      if (!panel.hidden) {
        const scrub = this.root.querySelector('#run-scrub');
        scrub.hidden = !this.lastTrail.length;
        scrub.value = '100';
        this.root.querySelector('#run-caption').textContent = (this.lang()==='en'?'Death map':'死亡熱區') +
          ' ×' + points.length + (this.lastTrail.length ? ' · ' + this.lastCause + ' · ' + (this.lastTrail.length/60).toFixed(1) + 's' : '');
        this._drawHistory(1);
      }
    } else {
      this.accumulator = 0;
      this.lastTime = performance.now();
    }
    this._syncWakeLock(this.screen === 'play' && !this.paused);
  }

  _onPlayerDeath(cause) {
    this.sessionDeaths += 1;
    if(this.playMode==='circuit'){
      const p=this.engine.player;
      this.mp.sendDeath(this.engine.level.id,cause,p.x,p.y);
      this._updateMpInGameBar();
      return;
    }
    if(this.playMode==='skyway'){this.save.recordDeath(cause);return;}
    if(this.playMode==='endless'||this.playMode==='kiln'){
      if (this.playMode === 'kiln' && this.engine.level) {
        const id = this.engine.level.id;
        const history = this.save.data.trials.deaths[id] ||= [];
        const p = this.engine.player;
        history.push([Math.max(0, Math.round(p.x + 10)), Math.max(0, Math.round(p.y + 12))]);
        if (history.length > 64) history.shift();
      }
      this.save.recordDeath(cause);
      this.lastCause=cause;
      this.lastTrail=this.trail.slice(-180);
      return;
    }
    if (this.playMode !== 'playtest') {
      this.lastCause = cause;
      this.lastTrail = this.trail.slice(-180);
      const id = this.engine.level.id;
      const history = this.save.data.trials.deaths[id] ||= [];
      const p = this.engine.player;
      history.push([Math.max(0, Math.round(p.x+10)), Math.max(0,Math.round(p.y+12))]);
      if (history.length > 64) history.shift();
      if (this.sessionDeaths === 3 && this.playMode === 'echo') {
        this.narrator.sayCustom('看見圓環了？等我瞄準，再換位置。','See the ring? Move after I lock on.');
      }
      this.save.recordDeath(cause);
    }
    // V2 FIX: Complete Zero-Death reset logic (even on first level of chapter, no timer race!)
    if (this.playMode === 'zero_death') {
      if (this.zeroDeathTimer) clearTimeout(this.zeroDeathTimer);
      const targetIdx = this.challengeScope > 0
        ? Math.max(0, ALL_LEVELS.findIndex((l) => l.chapter === this.challengeScope))
        : 0;
      this.showToast(this.challengeScope > 0
        ? (this.lang() === 'zh-TW' ? `💎 零死亡失敗！重置第 ${this.challengeScope} 章進度` : `💎 Zero-Death failed! Resetting Ch.${this.challengeScope}`)
        : (this.lang() === 'zh-TW' ? '💎 零死亡失敗！重置全程進度' : '💎 Zero-Death failed! Full run reset'));
      this.zeroDeathTimer = setTimeout(() => {
        this.zeroDeathTimer = null;
        this.startLevel(targetIdx, 'zero_death');
      }, 290);
    }
  }

  _onSecretFound(lvId) {
    if (this.playMode !== 'playtest') {
      this.save.recordSecret(lvId);
    }
  }

  _chapterLabel(lv){
    const zh=this.lang()==='zh-TW';
    if(this.playMode==='circuit')return (zh?'聯機專屬 · ':'Online · ')+lv.id;
    if(this.playMode==='skyway')return zh?'獨立關卡 · 2.5D':'Standalone · 2.5D';
    if(this.playMode==='kiln')return zh?'特別篇 · 磚窟':'Special · Kiln';
    if(this.playMode==='longhaul'){
      const book=Math.floor(this.currentLevelIdx/2);
      return (zh?'長程篇 第 '+(book+1)+' 章':'Long haul Act '+(book+1))+' · '+LONG_BOOK[book][zh?0:1];
    }
    if(this.playMode==='midway'){
      const book=Math.floor(this.currentLevelIdx/4);
      return (zh?'中程篇 第 '+(book+1)+' 章':'Midway Act '+(book+1))+' · '+MID_BOOK[book][zh?0:1];
    }
    if(this.playMode==='playtest')return zh?'自訂 · 試玩':'Custom · Test';
    if(this.playMode==='archive'){
      const pack=Math.floor(this.currentLevelIdx/10);
      return (zh?'外傳第 '+(pack+1)+' 章':'Archive '+(pack+1))+' · '+ARCHIVES[pack]?.[zh?0:1];
    }
    const ch=this.t('chaptersList').find(c=>c.id===lv.chapter);
    const mode=({boss:zh?'守關戰':'Warden',daily:zh?'每日':'Daily',echo:zh?'回聲':'Echo'})[this.playMode];
    return (mode?mode+' · ':'')+(ch?.name||'');
  }

  _onLevelClear(levelElapsed, ghostFrames = []) {
    const lv = this.engine.level;
    const noHint = !this.levelHintUsed;
    const rank = GameEngine.computeRank(levelElapsed, this.sessionDeaths, noHint, lv.id);
    const stats = this.save.data.trials;
    const zh = this.lang() === 'zh-TW';
    const result = this.root.querySelector('#run-result');
    this.root.querySelector('#clear-chapter').textContent=this._chapterLabel(lv);
    this.root.querySelector('#clear-stage').textContent=(this.playMode==='playtest'?'':lv.id+' · ')+(zh?lv.nameZh:lv.nameEn);
    if(this.playMode==='circuit'){
      this.root.querySelector('#clear-title').textContent=zh?'賽道完賽':'Finish';
      result.textContent=zh?'等候本場名次':'Waiting for placement';
      this.root.querySelector('#clear-stats').textContent=levelElapsed.toFixed(2)+'s · '+this.t('deaths')+' '+this.sessionDeaths;
      this.root.querySelector('#clear-comment').textContent=zh?'聯機成績獨立，不影響主線進度。':'Online results are separate from solo progress.';
      this.root.querySelector('#clear-feats').textContent='';
      this.root.querySelector('#btn-clear-menu').hidden=true;
      const next=this.root.querySelector('#btn-next-level');
      next.disabled=false;delete next.dataset.round;
      next.textContent=zh?'回到聯機大廳':'Back to lobby';
      this.root.querySelector('#overlay-clear').classList.remove('hidden');
      this._roundActions();
      this.mp.sendClear(lv.id,levelElapsed,this.sessionDeaths);
      return;
    }
    const prev = this.playMode === 'echo' ? stats.echo[lv.id] : this.save.data.clearedLevels[lv.id]?.bestTime;
    result.textContent = this.playMode === 'playtest' ? '' : 'S+ ' + stageGoals(lv.id).plus + 's · S ' + stageGoals(lv.id).s + 's' +
      (prev ? ' · PB ' + prev.toFixed(2) + 's (' + (levelElapsed>prev?'+':'') + (levelElapsed-prev).toFixed(2) + 's)' : '');
    if (this.playMode === 'playtest' && this.testingOwnMap) {
      const run = encodeRLEInputs(ghostFrames);
      if (verifyAuthorRun(this.editor.level,run)) {
        this.editor.level.authorRun=run;
        result.textContent=zh?'已驗證通關，分享碼會附上這次路線。':'Verified clear. Sharing will include this route.';
      }
    } else if(this.playMode==='longhaul'){
      stats.longhaul[lv.id]=Math.min(stats.longhaul[lv.id]||Infinity,levelElapsed);
      result.textContent=Object.keys(stats.longhaul).length+'/6 · PB '+stats.longhaul[lv.id].toFixed(2)+'s · S '+stageGoals(lv.id).s+'s';
      this.save.save();
    } else if(this.playMode==='midway'){
      stats.midway[lv.id]=Math.min(stats.midway[lv.id]||Infinity,levelElapsed);
      result.textContent=Object.keys(stats.midway).length+'/'+MID_ROUTES.length+' · PB '+stats.midway[lv.id].toFixed(2)+'s · S '+stageGoals(lv.id).s+'s';
      this.save.save();
    } else if(this.playMode==='skyway'){
      stats.skyBell=Math.min(stats.skyBell||Infinity,levelElapsed);
      result.textContent=(zh?'個人最佳 ':'Personal best ')+stats.skyBell.toFixed(2)+'s · S '+stageGoals(lv.id).s+'s';
      this.save.save();
    } else if(this.playMode==='kiln'){
      stats.kiln=Math.min(stats.kiln||Infinity,levelElapsed);
      result.textContent=(zh?'磚窟機關道 · 最佳 ':'The Crooked Kiln · Best ')+stats.kiln.toFixed(2)+'s';
      this.save.save();
    } else if (this.playMode === 'daily') {
      const d = this.daily;
      d.times[d.index] = levelElapsed;
      const sum = d.times.reduce((a,b)=>a+b,0);
      result.textContent = d.day + ' · ' + d.times.map(t=>t.toFixed(2)).join(' + ') + ' = ' + sum.toFixed(2) + 's';
      if (d.index === 2) {
        stats.daily[d.day] = Math.min(stats.daily[d.day] || Infinity, sum);
        result.textContent += ' · PB ' + stats.daily[d.day].toFixed(2) + 's';
        this.save.data.trials = sanitizeTrials(stats);
        this.save.save();
      }
    } else if (this.playMode === 'echo') {
      stats.echo[lv.id] = Math.min(prev || Infinity, levelElapsed);
      this.save.save();
    } else if (this.playMode === 'archive') {
      stats.archives[lv.id]=Math.min(stats.archives[lv.id] || Infinity,levelElapsed);
      result.textContent = Object.keys(stats.archives).length + '/50 · PB ' + stats.archives[lv.id].toFixed(2) + 's';
      if (archivesOpen(stats.archives)) result.textContent += zh?' · 封存試煉已開放':' · Sealed trials open';
      this.save.save();
    } else if (this.playMode === 'boss') {
      stats.bosses[lv.id] = Math.min(stats.bosses[lv.id] || Infinity,levelElapsed);
      result.textContent = Object.keys(stats.bosses).length + '/6 · PB ' + stats.bosses[lv.id].toFixed(2) + 's';
      if (lv.id==='B6') {
        result.textContent += Object.keys(stats.bosses).length===6 ?
          (zh?' · 真結局：六道封印盡碎，你接過了旁白的筆。':' · True ending: all seals broken. You now hold the pen.') :
          (zh?' · 結局：旁白沉默了，但還有封印未解。':' · Ending: the voice falls silent. Seals remain.');
      }
      this.save.save();
    }
    if (this.playMode === 'speedrun') {
      this.speedrunTotal += levelElapsed;
      this.splits[this.currentLevelIdx] = {id:lv.id,time:levelElapsed};
      result.textContent += ' · ' + this.splits.filter(Boolean).slice(-3).map(s=>s.id+' '+s.time.toFixed(2)+'s').join(' / ');
    }
    if (!['playtest','daily','echo','boss','archive','kiln','skyway','midway','longhaul'].includes(this.playMode)) {
      if (this.sessionDeaths === 0 && ghostFrames.length > 0 && this.playMode !== 'extra' && !this.mp.isConnected()) {
        const rle = encodeRLEInputs(ghostFrames);
        if (rle) this.save.recordGhostReplay(lv.id, rle, levelElapsed);
      }
      this.save.recordClear(lv.id, this.currentLevelIdx + 1, levelElapsed, this.sessionDeaths, {
        hintUsed: this.levelHintUsed,
        rank,
        extraMode: this.playMode === 'extra'
      });
      if (this.playMode === 'speedrun' && this.challengeScope === 0 && this.splits.filter(Boolean).length === ALL_LEVELS.length && this.currentLevelIdx === ALL_LEVELS.length - 1) {
        this.save.recordFullSpeedrun(this.speedrunTotal);
      }
    }
    const isFinal = !['playtest','daily','echo','boss','archive','kiln','skyway','midway','longhaul'].includes(this.playMode) && this.currentLevelIdx === ALL_LEVELS.length - 1;
    this.root.querySelector('#clear-title').textContent = isFinal ? this.t('allClearTitle') : this.t('levelClear');
    const extraInfo = isFinal && this.playMode === 'speedrun' ? `  •  ⚡ ${this.speedrunTotal.toFixed(2)}s` : '';
    const hintNote = noHint ? `  •  🧠 ${this.t('noHintBonus')}` : `  ${this.t('hintUsedNote')}`;
    this.root.querySelector('#clear-stats').textContent = isFinal
      ? `${this.t('allClearDesc')}${extraInfo}`
      : `${this.t('rankLabel')}: ${rank}  •  ${this.t('time')}: ${levelElapsed.toFixed(2)}s  •  ${this.t('deaths')}: ${this.sessionDeaths}${hintNote}`;
    this.root.querySelector('#btn-next-level').textContent =
      this.playMode === 'playtest' ? this.t('stopTest') : isFinal ? this.t('mainMenu') : this.t('nextLevel');
    if (this.playMode === 'daily' && this.daily.index === 2) this.root.querySelector('#btn-next-level').textContent = this.t('modes');
    if(this.playMode==='midway'&&this.currentLevelIdx===MID_ROUTES.length-1)this.root.querySelector('#btn-next-level').textContent=zh?'中程篇選關':'Midway stages';
    if(this.playMode==='longhaul'&&this.currentLevelIdx===LONG_ROUTES.length-1)this.root.querySelector('#btn-next-level').textContent=zh?'長程篇選關':'Long haul stages';
    if (this.playMode === 'archive') {
      this.root.querySelector('#clear-stats').textContent=lv.id+' · '+levelElapsed.toFixed(2)+'s · '+this.t('deaths')+' '+this.sessionDeaths;
      if (this.currentLevelIdx===49 || (this.currentLevelIdx===39 && !archivesOpen(stats.archives))) {
        this.root.querySelector('#btn-next-level').textContent = this.t('modes');
      }
    }
    if (this.playMode === 'boss') {
      this.root.querySelector('#clear-stats').textContent = lv.id + ' · ' + levelElapsed.toFixed(2) + 's · ' + this.t('deaths') + ' ' + this.sessionDeaths;
      if (this.currentLevelIdx === 5) this.root.querySelector('#btn-next-level').textContent = this.t('modes');
    }
    if (this.playMode === 'echo' && this.currentLevelIdx === ALL_LEVELS.length-1) this.root.querySelector('#btn-next-level').textContent = this.t('mainMenu');
    this.root.querySelector('#btn-clear-menu').hidden=this.playMode==='skyway';
    if(this.playMode==='skyway')this.root.querySelector('#btn-next-level').textContent=this.t('mainMenu');
    if(this.playMode==='kiln'){
      this.root.querySelector('#btn-next-level').textContent=this.t('mainMenu');
      this.root.querySelector('#clear-stats').textContent=levelElapsed.toFixed(2)+'s · '+this.t('deaths')+' '+this.sessionDeaths;
    }
    if(this.playMode!=='playtest'){
      this.save.checkFeats({mode:this.playMode,story:ALL_LEVELS.includes(lv)&&!['daily','echo'].includes(this.playMode),
        jumped:this.engine.jumped,airUsed:this.engine.airUsed,deaths:this.sessionDeaths,
        scared:this.engine.scareCount>0,links:this.engine.chainCount});
    }
    const gained=this.playMode==='playtest'?[]:ACHIEVEMENTS.filter(a=>this.save.data.achievements.includes(a.id)&&!this.achAtStart?.has(a.id));
    this.root.querySelector('#clear-feats').textContent=gained.length?(zh?'新成就：':'Unlocked: ')+gained.map(a=>zh?a.nameZh:a.nameEn).join(' · '):'';
    const talk=this.save.data.settings.narratorOn&&this.save.data.settings.chatter;
    this.root.querySelector('#clear-comment').textContent=talk?this.narrator.currentText:'';
    this.root.querySelector('#overlay-clear').classList.remove('hidden');
    this._roundActions();
  }

  _updateHUD() {
    const lv = this.engine.level;
    if (!lv || !this._hudEls) return;
    const c = this._hudCache;
    const name = this.lang() === 'zh-TW' ? lv.nameZh : lv.nameEn;
    const narrow=this.platformState?.orientation==='portrait'&&this.platformState.narrow;
    const lvTxt = narrow?(lv.rift?'∞ '+(lv.rift.n+1):lv.id):(lv.rift?'∞ '+(lv.rift.n+1)+' · ':(this.playMode==='daily' ? (this.daily.index+1)+'/3 · ' : '') + lv.id + ' · ') + name +
      (this.save.data.settings.showFps && this.renderer.budget.fps ? ' · ' + this.renderer.budget.fps + ' FPS' : '');
    if (c.lvTxt !== lvTxt && this._hudEls.level) {
      this._hudEls.level.textContent = lvTxt;
      c.lvTxt = lvTxt;
    }
    const fakeOff = (!this.save.data.settings.reduceMotion && this.engine.extraHudPrankTimer > 0) ? (this.engine.extraDeathFakeOffset || 0) : 0;
    const arcade=this.save.data.settings.arcadeStyle;
    const deathTxt = arcade?'KO '+String(this.sessionDeaths+fakeOff).padStart(2,'0'):`💀 ${this.sessionDeaths + fakeOff}`;
    if (c.deathTxt !== deathTxt && this._hudEls.deaths) {
      this._hudEls.deaths.textContent = deathTxt;
      c.deathTxt = deathTxt;
    }
    if (this._hudEls.hint) {
      if (fakeOff > 0) {
        if (!c.prankHintLabel) c.prankHintLabel = this.narrator.getPrankHudLabel('hint', this.lang());
      } else {
        c.prankHintLabel = '';
      }
      const hintTxt = fakeOff > 0 ? c.prankHintLabel : ('💡 ' + this.t('hint'));
      if (c.hintTxt !== hintTxt) {
        this._hudEls.hint.textContent = hintTxt;
        c.hintTxt = hintTxt;
      }
    }
    // V2 FIX: Show true cumulative levelElapsed (does not reset on death!)
    const speedrunDisplay = this.engine.cleared ? this.speedrunTotal : (this.speedrunTotal + this.engine.levelElapsed);
    const timerTxt = arcade?((this.playMode==='speedrun'?'RUN ':'')+
      (this.playMode==='speedrun'?speedrunDisplay:this.engine.levelElapsed).toFixed(1).padStart(5,'0')+'s'):
      this.playMode === 'speedrun'
        ? `⚡ ${speedrunDisplay.toFixed(1)}s`
        : `⏱ ${this.engine.levelElapsed.toFixed(1)}s`;
    if (c.timerTxt !== timerTxt && this._hudEls.timer) {
      this._hudEls.timer.textContent = timerTxt;
      c.timerTxt = timerTxt;
    }
    if (this._hudEls.mode) {
      const showMode = this.playMode !== 'normal';
      const prefix=narrow?'':'SAVE ';
      const modeTxt = this.playMode==='circuit'&&this.mp.mode==='chaos'?(this.laneRank||'NET'):
        this.engine.sky?prefix+this.engine.sky.stop+'/'+(SKY_SAVES.length-1):this.engine.mid?prefix+this.engine.mid.stop+'/'+this.engine.mid.stops.length:this.engine.kiln?prefix+this.engine.kiln.stop+'/4':lv.rift?'#'+(lv.rift.n*2+Number(lv.rift.checked))+(lv.rift.mirror?' ←':' →'):showMode ? this.playMode.toUpperCase() : '';
      if (c.showMode !== showMode) {
        this._hudEls.mode.classList.toggle('hidden', !showMode);
        c.showMode = showMode;
      }
      if (showMode && c.modeTxt !== modeTxt) {
        this._hudEls.mode.textContent = modeTxt;
        c.modeTxt = modeTxt;
      }
    }
    if (this._hudEls.contextHint) {
      const showCtxHint = this.sessionDeaths >= 3 && !this.levelHintUsed;
      if (c.showCtxHint !== showCtxHint) {
        this._hudEls.contextHint.classList.toggle('is-visible', showCtxHint);
        c.showCtxHint = showCtxHint;
      }
    }
    if (this._hudEls.jumpBtn && this.engine.player) {
      const hasAirJump = !!(this.engine.player.onGround || this.engine.player.airJumpsLeft > 0);
      if (c.hasAirJump !== hasAirJump) {
        this._hudEls.jumpBtn.classList.toggle('air-ready', hasAirJump);
        this._hudEls.jumpBtn.classList.toggle('air-spent', !hasAirJump);
        c.hasAirJump = hasAirJump;
      }
    }
    if (this._hudEls.prankBtn) {
      const showPrank = this.mp.isConnected() && this.mp.canPrankMode();
      const charges = this.mp.prankCharges || 0;
      const prankKey = `${showPrank ? 1 : 0}:${charges}:${this.mpPrankOpen ? 1 : 0}`;
      if (c.prankKey !== prankKey) {
        this._hudEls.prankBtn.classList.toggle('is-visible', showPrank);
        this._hudEls.prankBtn.classList.toggle('has-charge', showPrank && charges > 0);
        this._hudEls.prankBtn.classList.toggle('no-charge', showPrank && charges <= 0);
        this._hudEls.prankBtn.setAttribute('aria-expanded', String(!!this.mpPrankOpen));
        if (this._hudEls.prankBadge) this._hudEls.prankBadge.textContent = String(charges);
        c.prankKey = prankKey;
      }
    }
  }

  _startLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastTime = performance.now();
    const tick = (now) => {
      const rawDt = Math.max(0, (now - this.lastTime) / 1000);
      const dt = Math.min(0.05, rawDt);
      this.lastTime = now;

      if(this.screen==='multiplayer' && this.mp.mode==='director' && this.mp.you?.isHost){
        const status=this.root.querySelector('#mp-direct-status');
        const sec=Math.ceil(((this.mp.directorReadyAt||0)-Date.now())/1000);
        const label=sec>0?(this.lang()==='en'?'Reloading ':'重裝中 ')+sec+'s':this.mp.directorReadyAt?(this.lang()==='en'?'Ready':'可出手'):'';
        if(status&&status.textContent!==label)status.textContent=label;
      }
      if (this.screen === 'menu' && this.menuBgCanvas && !this.save.data.settings.reduceMotion) {
        this.menuAnimTime += dt;
        renderMenuBackground(this.menuBgCanvas,this.menuAnimTime,this.save.data.settings.arcadeStyle);
      } else if (this.screen === 'play' && !this.paused && !this.modalPaused && !this._portraitBlocked) {
        this.save.data.totalPlayTime += Math.min(0.25, rawDt);
        this.accumulator += dt;
        while (this.accumulator >= this.engine.wallStep()) {
          const slice=this.engine.wallStep();
          const inp = this.input.sample();
          if (this.paused) { this.accumulator = 0; break; }
          const p = this.engine.player;
          if (!this.engine.sky&&p.alive && !this.engine.cleared) {
            if (this.trail.length >= 180) this.trail.shift();
            this.trail.push([p.x+10,p.y+12]);
          }
          this.engine.step(inp, FIXED_DT);
          this.accumulator -= slice;
        }
        if (this.playMode==='circuit' && this.mp.isConnected() && this.engine.level) {
          this.mp.stepInterpolation(dt);
          this.engine.remotePeers = this.mp.getSameLevelPeers(this.engine.level.id);
          this.mp.sendPosition(this.engine, false);
        } else {
          this.engine.remotePeers = [];
        }
        this.renderer.budget.sample(rawDt);
        this.renderer.render(this.engine, dt);
        this._updateHUD();
      } else if (this.screen === 'play' && (this.paused || this.modalPaused || this._portraitBlocked)) {
        this.input.sample();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  showToast(msg) {
    const el = this.root.querySelector('#tn-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 1900);
  }

  openModal(title, desc, opts = {}) {
    // V2 FIX: Auto-pause gameplay whenever a modal (such as Hint) opens!
    if (this.screen === 'play') this.modalPaused = true;

    const ov = this.root.querySelector('#modal-generic');
    const ta = this.root.querySelector('#mg-textarea');
    const list = this.root.querySelector('#mg-list');
    const uploadBtn = this.root.querySelector('#mg-upload');
    const fileInput = this.root.querySelector('#tn-file-input');
    const cancelBtn = this.root.querySelector('#mg-cancel');
    const okBtn = this.root.querySelector('#mg-confirm');

    this.root.querySelector('#mg-title').textContent = title;
    this.root.querySelector('#mg-desc').textContent = desc;
    cancelBtn.textContent = this.t('cancel');
    okBtn.textContent = this.t('confirm');

    ta.classList.toggle('hidden', opts.textareaValue === undefined);
    if (opts.textareaValue !== undefined) ta.value = opts.textareaValue;

    uploadBtn.classList.toggle('hidden', !opts.allowFileUpload);
    uploadBtn.onclick = () => {
      fileInput.value = '';
      fileInput.onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => { ta.value = String(reader.result || ''); };
        reader.readAsText(f);
      };
      fileInput.click();
    };

    list.classList.toggle('hidden', !opts.items);
    if (opts.items) {
      list.innerHTML = opts.items
        .map((it, i) => `<button class="tn-btn tn-btn-sm tn-thumb-btn" data-mi="${i}">
          ${it.thumb ? `<img src="${it.thumb}" class="tn-thumb-img" alt="preview" />` : ''}
          <span>${it.label}</span>
        </button>`)
        .join('');
      list.querySelectorAll('[data-mi]').forEach((b) => {
        b.addEventListener('click', () => {
          opts.items[Number(b.getAttribute('data-mi'))].onClick();
          close();
        });
      });
    }

    cancelBtn.classList.toggle('hidden', !!opts.onlyOk);
    okBtn.classList.toggle('hidden', !!opts.items && !opts.onlyOk);

    const close = () => {
      ov.classList.add('hidden');
      this.modalPaused = false;
      this.accumulator = 0;
      this.lastTime = performance.now();
    };
    cancelBtn.onclick = close;
    okBtn.onclick = () => {
      if (opts.onConfirm) opts.onConfirm(ta.value);
      close();
    };
    ov.classList.remove('hidden');
  }

  _downloadFile(content, filename) {
    try {
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* ignore in restricted environments */ }
  }

  _bindEditorShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (this.screen !== 'editor' || !this.editor) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.editor.redo();
        else this.editor.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.editor.redo();
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (this.editor.copySelected()) this.showToast(this.lang() === 'zh-TW' ? '已複製選取物件' : 'Copied selection');
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        this.editor.pasteSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.editor.deleteSelected();
      }
    });
  }

  _openCustomManager() {
    const list = this.save.data.customLevels;
    if (!list.length) {
      this.showToast(this.t('noCustomLevels'));
      return;
    }
    this.openModal(this.t('customLevels'), '', { onlyOk: true });
    const listEl = this.root.querySelector('#mg-list');
    listEl.classList.remove('hidden');
    listEl.innerHTML = list.map((l, i) => `
      <div class="tn-custom-row">
        <button class="tn-custom-row-main" data-load="${i}">
          ${l.thumbnail ? `<img src="${l.thumbnail}" class="tn-thumb-img" alt="preview" />` : ''}
          <span>${l.nameZh} (Ch.${l.chapter} · ${l.width}×${l.height})</span>
        </button>
        <button class="tn-btn tn-btn-xs tn-btn-primary" data-play="${i}">${this.t('playCustom')}</button>
        <button class="tn-btn tn-btn-xs" data-ren="${i}">${this.t('renameCustom')}</button>
        <button class="tn-btn tn-btn-xs tn-btn-danger" data-del="${i}">${this.t('deleteCustom')}</button>
      </div>
    `).join('');

    const closeModal = () => {
      this.root.querySelector('#modal-generic').classList.add('hidden');
      this.modalPaused = false;
    };
    listEl.querySelectorAll('[data-load]').forEach((b) => {
      b.addEventListener('click', () => {
        const l = list[Number(b.getAttribute('data-load'))];
        this.editor.loadLevel(l);
        this.root.querySelector('#ed-name').value = l.nameZh;
        this.root.querySelector('#ed-chapter').value = String(l.chapter);
        this.root.querySelector('#ed-size').value = `${l.width}x${l.height}`;
        closeModal();
      });
    });
    listEl.querySelectorAll('[data-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const l = list[Number(b.getAttribute('data-play'))];
        closeModal();
        this.playCustomLevel(JSON.parse(JSON.stringify(l)), true);
      });
    });
    listEl.querySelectorAll('[data-ren]').forEach((b) => {
      b.addEventListener('click', () => {
        const l = list[Number(b.getAttribute('data-ren'))];
        this.openModal(this.t('renameCustom'), l.nameZh, {
          textareaValue: l.nameZh,
          onConfirm: (val) => {
            if (this.save.renameCustomLevel(l.id, val)) {
              this.showToast(this.t('customRenamed'));
            }
          }
        });
      });
    });
    listEl.querySelectorAll('[data-del]').forEach((b) => {
      b.addEventListener('click', () => {
        const l = list[Number(b.getAttribute('data-del'))];
        if (this.save.deleteCustomLevel(l.id)) {
          this.showToast(this.t('customDeleted'));
          if (this.save.data.customLevels.length) this._openCustomManager();
          else closeModal();
        }
      });
    });
  }

  _roundActions() {
    const next=this.root.querySelector('#btn-next-level');
    const active=this.mp.isConnected() && this.mp.tournament?.active;
    if(active){
      const host=this.mp.you?.isHost;
      next.disabled=!host;
      next.textContent=host?this._roundLabel():(this.lang()==='en'?'Waiting for host':'等房主換回合');
      next.dataset.round='1';
    }else if(next.dataset?.round){
      next.disabled=false;
      next.textContent=this.t('nextLevel');
      delete next.dataset.round;
    }
    this.root.querySelector('#btn-replay-level').disabled=!!active;
  }

  _roundLabel(){
    return this.mp.tournament?.idx===2 ? (this.lang()==='en'?'Final standings':'結算排名') : this.t('mpTourneyNext');
  }

  _advanceRound(){
    if(!this.mp.you?.isHost || !this.mp.tournament?.active)return;
    const go=()=>this.mp.sendTournamentNext();
    if(this.mp.players.some(p=>p.playing && p.id!==this.mp.you.id)){
      this.openModal(this._roundLabel(),this.lang()==='en'?'Finish now? Unfinished runners get no points.':'仍有跑者在場。現在結束，未完賽者本回合不計分。',{onConfirm:go});
    }else go();
  }

  _modeRules(mode){
    const rules={
      coop_ghost:['看見同關對手與進度，各自闖關。沒有道具、連坐或共享機關。','See same-stage ghosts and progress. No attacks, shared deaths or shared traps.'],
      chaos:['獨立賽道，只看得到自己。依名次鎖定領先者或全員，跨線投擲地刺或干擾。七種道具各 1 發，死亡或完賽各補 1，上限各 3，同種重裝 1.5 秒。','Private lanes. Follow the standings and send spikes or pranks to the leader or everyone. Seven separate stocks, +1 on death or finish, max 3 each. 1.5 s per type.'],
      shared_fate:['一人死亡，同關在場的隊友一起重生。只記發起者一次連坐，沒有攻擊道具。','One death resets active teammates on that stage. Only the first player takes blame. No attacks.'],
      tournament:['房主選三關並換回合。部分攻擊機關會連動，解謎各自完成。六種道具共用個人能量。完賽得 3／2／1 分（第四名起 1 分），零死加 1 分。同分比總死亡數。','Host picks three stages and advances rounds. Linked hazards, personal puzzles. Pranks draw on your own shared pool. Finish for 3/2/1 points (1 thereafter), +1 clean. Fewer deaths break ties.'],
      director:['房主在大廳選關並開跑，4 秒後可發動第一擊。每 5 秒選一招，攻擊同關在場的所有跑者。跑者不能反擊。','Host starts a stage from the lobby. First strike after 4 s, then every 5 s against active runners on that stage. Runners cannot attack.']
    };
    return rules[mode]?.[this.lang()==='en'?1:0]||'';
  }

  _renderMultiplayer(rosterOnly=false) {
    const s = this.save.data.settings;
    const body = this.root.querySelector('#mp-body');
    const pill = this.root.querySelector('#mp-status-pill');
    if (!body || !pill) return;
    const prevChatInp = body.querySelector('#mp-chat-inp');
    const prevChatVal = prevChatInp ? prevChatInp.value : '';
    const hadChatFocus = !!(prevChatInp && typeof document !== 'undefined' && document.activeElement === prevChatInp);
    const selStart = prevChatInp?.selectionStart ?? null;
    const selEnd = prevChatInp?.selectionEnd ?? null;
    const safeColor = (col) => (typeof col === 'string' && /^#[0-9a-fA-F]{6}$/.test(col) ? col : '#38bdf8');

    const statusMap = {
      version:this.lang()==='en'?'Requires V5 server':'請更新至 V5 聯機伺服器',
      budget: this._mpNotice('budget'),
      idle: this._mpNotice('idle'),
      disconnected: this.t('mpStatusDisconnected'),
      connecting: this.t('mpStatusConnecting'),
      connected: `${this.t('mpStatusConnected')} · ${this.mp.roomCode}${this.mp.latencyMs ? ` (${this.mp.latencyMs}ms)` : ''}`,
      error: this.t('mpStatusError')
    };
    pill.className = `tn-mp-status ${this.mp.status}`;
    pill.textContent = statusMap[this.mp.status] || statusMap.disconnected;

    const connected = this.mp.isConnected();
    const isHost = !!this.mp.you?.isHost;
    const curRoom = connected ? this.mp.roomCode : this.mpDraftRoom;
    const curMode = connected ? this.mp.mode : this.mpDraftMode;
    const tourMode = curMode==='tournament', running=tourMode&&this.mp.tournament?.active;
    const selected=netTrack(curMode,connected?this.mp.roomLevelId:this.draftCourse);
    const zh=this.lang()==='zh-TW';
    const courseName=id=>(zh?circuitLevel(id).nameZh:circuitLevel(id).nameEn)+galleryBadge(id);
    const courses=NET_TRACKS[curMode];
    const lobbyKey=JSON.stringify([curMode,selected,curRoom,this.mp.status,isHost,this.mp.ready,this.mp.tournament,this.mp.players.map(p=>p.id),this.mp.records.length,this.mp.budget?.spent,this.lang()]);

    const rosterHtml = this.mp.players.length
      ? this.mp.players.map((p) => {
          const isMe = this.mp.you && p.id === this.mp.you.id;
          const rdy = p.ready ? ` <span class="tn-rank-badge tn-rank-A">✓</span>` : '';
          const scoreTxt = curMode === 'tournament' ? ` · ⭐${p.score || 0}` : '';
          const blameTxt = curMode === 'shared_fate' && p.blame ? ` · 💥${p.blame}` : '';
          return `
            <div class="tn-mp-player">
              <span><span class="tn-dot" style="display:inline-block;margin-right:6px;background:${safeColor(p.color)}"></span><b>${this._escHtml(p.name)}</b>${isMe ? ' (You)' : ''}${p.isHost ? ` <span class="tn-rank-badge tn-rank-S">${this.t('mpHostBadge')}</span>` : ''}${rdy}</span>
              <span style="color:var(--muted)">${this._escHtml(p.levelId)} · ${p.progress || 0}% · 💀${p.deaths} · 🏆${p.clears}${scoreTxt}${blameTxt}</span>
            </div>
          `;
        }).join('')
      : `<div class="tn-help-line">${this.t('mpStatusDisconnected')}</div>`;

    const recHtml = this.mp.records.length
      ? [...this.mp.records].sort((a,b)=>Number(b.level_id===this.mp.roomLevelId)-Number(a.level_id===this.mp.roomLevelId) ||
          a.level_id.localeCompare(b.level_id) || a.best_time-b.best_time || a.deaths-b.deaths).slice(0,8).map((r) =>
          `<div class="tn-mp-player"><span><b>${this._escHtml(r.player_name)}</b> · ${this._escHtml(r.level_id)}</span><span>⏱ ${Number(r.best_time).toFixed(2)}s · 💀${r.deaths}</span></div>`
        ).join('')
      : `<div class="tn-help-line">${this.t('mpNoRecords')}</div>`;

    const chatHtml = this.mp.chatLog.length
      ? this.mp.chatLog.slice(-10).map((c) =>
          `<div><b style="color:${safeColor(c.color)}">${this._escHtml(c.name)}:</b> ${this._escHtml(c.text)}</div>`
        ).join('')
      : `<div class="tn-help-line" style="margin:0">—</div>`;

    if(rosterOnly && this._lobbyKey===lobbyKey && body.querySelector('#mp-roster')){
      body.querySelector('#mp-roster').innerHTML=rosterHtml;
      return;
    }
    this._lobbyKey=lobbyKey;
    body.innerHTML = `
      <section class="net-picker" aria-label="${zh?'聯機專屬賽道':'Online circuit'}">
          <div class="net-mode">
            <label for="mp-mode">${this.t('mpMode')}</label>
            <select id="mp-mode" class="tn-select" ${connected && !isHost ? 'disabled' : ''}>
              <option value="chaos" ${curMode === 'chaos' ? 'selected' : ''}>${this.t('mpModeChaos')}</option>
              <option value="coop_ghost" ${curMode === 'coop_ghost' ? 'selected' : ''}>${this.t('mpModeCoop')}</option>
              <option value="shared_fate" ${curMode === 'shared_fate' ? 'selected' : ''}>${this.t('mpModeSharedFate')}</option>
              <option value="tournament" ${curMode === 'tournament' ? 'selected' : ''}>${this.t('mpModeTournament')}</option>
              <option value="director" ${curMode === 'director' ? 'selected' : ''}>${this.lang()==='en'?'Trap director':'陷阱管理員'}</option>
            </select>
          </div>
        <div class="net-kicker"><b>NET / 05</b> ${zh?'聯機專屬賽道':'ONLINE CIRCUIT'} <span>${curMode==='chaos'?(zh?'獨立視野':'PRIVATE LANES'):tourMode?(zh?'三回合':'3 ROUNDS'):(zh?'同場視野':'SHARED VIEW')}</span></div>
        <div class="net-cards">${courses.map(id=>`<button type="button" data-course="${id}" aria-pressed="${id===selected}" ${tourMode||connected&&!isHost?'disabled':''}>
          <span>${id}</span><strong>${courseName(id)}</strong><canvas aria-hidden="true" width="256" height="38"></canvas></button>`).join('')}</div>
        <p id="mp-rules" aria-live="polite">${this._modeRules(curMode)}</p>
      </section>
      ${connected && this.mp.budget ? '<p class="tn-ch-desc">' +
        (this.lang()==='en'?'Game budget reserved (estimate, UTC): ':'遊戲已預留預算（估算，台灣 08:00 重置）：') +
        Math.ceil(100*this.mp.budget.spent/this.mp.budget.limit)+'%'+
        (this.mp.budget.slow ? (this.lang()==='en'?' · low traffic':' · 省流模式') : '')+'</p>' : ''}
      <div class="tn-mp-mobile-tabs" role="tablist" aria-label="Lobby sections">
        <button type="button" id="mp-tab-setup" role="tab" aria-selected="${this.mpMobileTab !== 'social'}" class="${this.mpMobileTab !== 'social' ? 'active' : ''}">${this.t('mpTabSetup')}</button>
        <button type="button" id="mp-tab-social" role="tab" aria-selected="${this.mpMobileTab === 'social'}" class="${this.mpMobileTab === 'social' ? 'active' : ''}">${this.t('mpTabSocial')} (${this.mp.players.length})</button>
      </div>
      <div class="tn-mp-grid" data-mp-tab="${this.mpMobileTab === 'social' ? 'social' : 'setup'}">
        <div class="tn-mp-card tn-mp-pane-setup">
          <div class="tn-set-group">
            <label for="mp-server-url">${this.t('mpServerUrl')}</label>
            <div class="tn-mp-row">
              <input id="mp-server-url" class="tn-input" type="text" placeholder="${this.t('mpServerPlaceholder')}" value="${this._escHtml(s.mpServerUrl || '')}" ${connected ? 'disabled' : ''} />
              <button id="mp-test-btn" class="tn-btn tn-btn-xs">${this.t('mpTestConn')}</button>
            </div>
          </div>
          <div class="tn-set-group">
            <label for="mp-name">${this.t('mpNickname')}</label>
            <input id="mp-name" class="tn-input" type="text" maxlength="16" value="${this._escHtml(s.mpName || 'Pipo')}" ${connected ? 'disabled' : ''} />
          </div>
          <div class="tn-set-group">
            <span id="mp-color-label" class="tn-field-label">${this.t('mpColor')}</span>
            <div class="tn-color-swatches" role="group" aria-labelledby="mp-color-label">
              ${MP_COLORS.map((c) => `<button type="button" class="tn-swatch ${s.mpColor === c ? 'active' : ''}" data-mpcol="${c}" style="background:${c}" aria-label="${this.t('colorLabel').replace('{color}', c)}" aria-pressed="${s.mpColor === c}" ${connected ? 'disabled' : ''}></button>`).join('')}
            </div>
          </div>
          <div class="tn-set-group">
            <label for="mp-room-code">${this.t('mpRoomCode')}</label>
            <div class="tn-mp-row">
              <input id="mp-room-code" class="tn-input" type="text" maxlength="12" value="${this._escHtml(curRoom)}" ${connected ? 'disabled' : ''} />
              <button id="mp-rand-code" class="tn-btn tn-btn-xs" ${connected ? 'disabled' : ''}>${this.t('mpRandomCode')}</button>
            </div>
          </div>
          <div class="tn-mp-row">
            ${connected
              ? `<button id="mp-disconnect" class="tn-btn tn-btn-sm tn-btn-danger">${this.t('mpDisconnect')}</button>
                 <button id="mp-invite" class="tn-btn tn-btn-sm">${this.t('mpCopyInvite')}</button>
                 <button id="mp-ready" class="tn-btn tn-btn-sm ${this.mp.ready ? 'tn-btn-good' : ''}">${this.mp.ready ? this.t('mpReadyOn') : this.t('mpReady')}</button>
                 ${(curMode==='director' && isHost)||(tourMode&&!running)?'':`<button id="mp-play" class="tn-btn tn-btn-sm tn-btn-primary">${this.t('mpStartPlay')}</button>`}`
              : `<button id="mp-connect" class="tn-btn tn-btn-sm tn-btn-primary" style="flex:1">${this.t('mpConnect')}</button>`}
          </div>
          ${connected && isHost ? `
            <div class="tn-mp-row">
              ${tourMode?'':`<button id="mp-race-start" class="tn-btn tn-btn-xs tn-btn-warn" style="flex:1">${this.t('mpRaceStart')}</button>`}
              ${tourMode?'<button id="mp-tourney-start" class="tn-btn tn-btn-xs tn-btn-primary" style="flex:1">'+(running?this._roundLabel():this.t('mpTourneyStart'))+'</button>':''}
            </div>
            ${tourMode&&!running?`<div class="tn-mp-row">
              ${this.tournamentOrder.map((id,i)=>'<select class="tn-select" style="min-width:0;flex:1" aria-label="Stage '+(i+1)+'" data-stage="'+i+'">'+courses.map(k=>'<option value="'+k+'" '+(k===id?'selected':'')+'>'+k.slice(-2)+' '+courseName(k)+'</option>').join('')+'</select>').join('')}
            </div>`:''}` : ''}
          ${connected && curMode==='director' ? `
            <div id="mp-direct-status"></div>
            ${isHost ? '<div class="tn-mp-row" style="flex-wrap:wrap">'+['missile','ice_feet','fake_countdown','hud_scramble'].map(k=>'<button class="tn-btn tn-btn-xs" data-direct="'+k+'">'+this._prankLabel(k)+'</button>').join('')+'</div>' : ''}` : ''}
          <div class="tn-help-line">${this.t('mpSetupHint')}</div>
        </div>

        <div class="tn-mp-card tn-mp-pane-social">
          <h3>👥 ${this.t('mpPlayersHeading')} (${this.mp.players.length}/10)</h3>
          <div id="mp-roster" class="tn-mp-roster">${rosterHtml}</div>
          ${connected ? `
            <div class="tn-mp-chat-log">${chatHtml}</div>
            <div class="tn-mp-bar-group">
              ${MP_EMOTES.map((em) => `<button class="tn-btn tn-btn-xs" data-lobby-em="${em}">${em}</button>`).join('')}
            </div>
            <div class="tn-mp-chat-box">
              <input id="mp-chat-inp" class="tn-input" type="text" maxlength="48" placeholder="${this.t('mpChatPlaceholder')}" aria-label="${this.t('mpChatPlaceholder')}" style="flex:1" />
              <button id="mp-chat-send" class="tn-btn tn-btn-xs tn-btn-primary">${this.t('mpSend')}</button>
            </div>` : ''}
          <h3 style="margin-top:4px">🏆 ${this.t('mpRecordsHeading')}</h3>
          <div class="tn-mp-roster">${recHtml}</div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-course]').forEach(btn=>{
      const id=btn.dataset.course;
      drawCourseCard(btn.querySelector('canvas'),circuitLevel(id),id===selected);
      btn.addEventListener('click',()=>{
        if(id===selected||tourMode)return;
        if(!connected){this.draftCourse=id;this._renderMultiplayer();return;}
        if(this.mp.players.some(p=>p.playing)){
          this.openModal(courseName(id),zh?'更換賽道會讓所有人回到大廳，確定換場？':'Changing course returns all runners to the lobby. Continue?',{onConfirm:()=>this.mp.chooseCourse(id)});
        }else this.mp.chooseCourse(id);
      });
    });
    const gridEl = body.querySelector('.tn-mp-grid');
    const setMpTab = (tab) => {
      this.mpMobileTab = tab;
      if (gridEl) gridEl.setAttribute('data-mp-tab', tab);
      body.querySelector('#mp-tab-setup')?.classList.toggle('active', tab === 'setup');
      body.querySelector('#mp-tab-social')?.classList.toggle('active', tab === 'social');
      body.querySelector('#mp-tab-setup')?.setAttribute('aria-selected', String(tab === 'setup'));
      body.querySelector('#mp-tab-social')?.setAttribute('aria-selected', String(tab === 'social'));
    };
    body.querySelector('#mp-tab-setup')?.addEventListener('click', () => setMpTab('setup'));
    body.querySelector('#mp-tab-social')?.addEventListener('click', () => setMpTab('social'));

    const restoredChatInp = body.querySelector('#mp-chat-inp');
    if (restoredChatInp && prevChatVal) restoredChatInp.value = prevChatVal;
    if (restoredChatInp && hadChatFocus) {
      restoredChatInp.focus();
      if (selStart !== null && selEnd !== null) {
        try { restoredChatInp.setSelectionRange(selStart, selEnd); } catch {}
      }
    }

    const urlInp = body.querySelector('#mp-server-url');
    const nameInp = body.querySelector('#mp-name');
    const codeInp = body.querySelector('#mp-room-code');
    const modeSel = body.querySelector('#mp-mode');

    urlInp?.addEventListener('change', () => { s.mpServerUrl = urlInp.value.trim(); this.save.save(); });
    nameInp?.addEventListener('change', () => { s.mpName = nameInp.value.trim() || 'Pipo'; this.save.save(); });
    codeInp?.addEventListener('input', () => { this.mpDraftRoom = codeInp.value.toUpperCase(); });
    modeSel?.addEventListener('change', () => {
      this.mpDraftMode = modeSel.value;
      this.draftCourse=netTrack(modeSel.value);
      if (connected && isHost) this.mp.sendModeChange(modeSel.value);
      else this._renderMultiplayer();
    });
    body.querySelectorAll('[data-mpcol]').forEach((b) => {
      b.addEventListener('click', () => {
        s.mpColor = b.getAttribute('data-mpcol');
        this.save.save();
        this._renderMultiplayer();
      });
    });
    body.querySelector('#mp-rand-code')?.addEventListener('click', () => {
      this.mpDraftRoom = generateRoomCode(4);
      if (codeInp) codeInp.value = this.mpDraftRoom;
    });
    body.querySelector('#mp-test-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const rawUrl = urlInp?.value || s.mpServerUrl;
      btn.textContent = this.t('mpTesting');
      try {
        const res = await this.mp.testHealth(rawUrl);
        s.mpServerUrl = res.baseUrl;
        this.save.save();
        if (urlInp) urlInp.value = res.baseUrl;
        this.showToast(`✅ ${this.t('mpTestOk')} (${res.ms}ms)`);
      } catch (err) {
        const msgKey = err?.status === 403 ? 'mpTestForbidden' : (err?.status === 429 ? 'mpTestRateLimited' : 'mpTestFail');
        this.showToast(`❌ ${this.t(msgKey)}`);
      } finally {
        btn.textContent = this.t('mpTestConn');
      }
    });
    body.querySelector('#mp-connect')?.addEventListener('click', () => {
      s.mpServerUrl = normalizeServerHttpUrl(urlInp?.value || s.mpServerUrl);
      s.mpName = (nameInp?.value || s.mpName || 'Pipo').trim().slice(0, 16) || 'Pipo';
      this.mpDraftRoom = (codeInp?.value || this.mpDraftRoom || generateRoomCode(4)).toUpperCase();
      this.save.save();
      if (!s.mpServerUrl) {
        this.showToast(this.t('mpTestFail'));
        return;
      }
      const curLv = netTrack(this.mpDraftMode,this.draftCourse);
      this.mp.connect({
        serverUrl: s.mpServerUrl,
        roomCode: this.mpDraftRoom,
        name: s.mpName,
        color: s.mpColor,
        mode: this.mpDraftMode,
        levelId: curLv
      });
    });
    body.querySelector('#mp-disconnect')?.addEventListener('click', () => {
      this.mp.disconnect();
      this._renderMultiplayer();
    });
    body.querySelector('#mp-invite')?.addEventListener('click', () => {
      const invite = this.mp.buildInviteUrl(location.href);
      this._copyText(invite);
      this.showToast(this.t('mpInviteCopied'));
    });
    body.querySelector('#mp-ready')?.addEventListener('click', () => {
      this.mp.sendReady(!this.mp.ready);
      this._renderMultiplayer();
    });
    body.querySelector('#mp-play')?.addEventListener('click', () => {
      if (document.body.classList.contains('is-touch') && this.save.data.settings.enforceLandscape !== false) {
        this._enterFullscreenAndLandscape();
      }
      this.startLevel(this.mp.roomLevelId,'circuit');
    });
    body.querySelector('#mp-race-start')?.addEventListener('click', () => {
      const targetId = this.mp.roomLevelId;
      if (curMode==='director') this.mp.directorReadyAt = Date.now()+4000;
      this.mp.sendRaceStart(targetId);
    });
    body.querySelectorAll('[data-direct]').forEach(el=>el.addEventListener('click',()=>{
      if (!this.mp.direct(el.dataset.direct)) this.showToast(this.lang()==='en'?'Cooling down':'機關冷卻中');
    }));
    body.querySelectorAll('[data-stage]').forEach(el=>el.addEventListener('change',()=>{
      const i=Number(el.dataset.stage),j=this.tournamentOrder.indexOf(el.value);
      if(j<0)return;
      [this.tournamentOrder[i],this.tournamentOrder[j]]=[this.tournamentOrder[j],this.tournamentOrder[i]];
      body.querySelectorAll('[data-stage]').forEach(o=>{o.value=this.tournamentOrder[Number(o.dataset.stage)];});
    }));
    body.querySelector('#mp-tourney-start')?.addEventListener('click', () => {
      if (running) return this._advanceRound();
      this.mp.sendTournamentStart(this.tournamentOrder.slice());
    });
    body.querySelectorAll('[data-lobby-em]').forEach((b) => {
      b.addEventListener('click', () => {
        this.mp.sendEmote(b.getAttribute('data-lobby-em'));
      });
    });
    const sendChat = () => {
      const inp = body.querySelector('#mp-chat-inp');
      const txt = inp?.value.trim();
      if (txt && this.mp.sendChat(txt)) inp.value = '';
    };
    body.querySelector('#mp-chat-send')?.addEventListener('click', sendChat);
    body.querySelector('#mp-chat-inp')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
  }

  _escHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  _resolvePrankTargetInfo() {
    const myId = this.mp.you?.id;
    const others = (this.mp.players || []).filter(p => p.id !== myId &&
      p.playing && p.levelId === this.engine.level?.id);
    if (!others.length) {
      return {
        count: 0,
        leader: null,
        label: this.t('mpNoTarget'),
        shortTarget: this.t('mpTargetAll')
      };
    }
    const curLv = this.engine.level?.id;
    const sameLv = curLv ? others.filter((p) => p.levelId === curLv) : [];
    const pool = sameLv.length ? sameLv : others;
    const sorted = [...pool].sort((a, b) => {
      const pd = (b.progress || 0) - (a.progress || 0);
      if (pd !== 0) return pd;
      return (b.clears || 0) - (a.clears || 0);
    });
    const leader = sorted[0];
    if (this.mp.prankTarget === 'all') {
      return {
        count: others.length,
        leader,
        label: this.t('mpTargetAllCount').replace('{n}', String(others.length)),
        shortTarget: this.t('mpTargetAllCount').replace('{n}', String(others.length))
      };
    }
    const progTxt = leader.progress ? ` ${leader.progress}%` : '';
    return {
      count: others.length,
      leader,
      label: `${this.t('mpTargetLock')}${leader.name}${progTxt}`,
      shortTarget: leader.name
    };
  }

  _updateMpInGameBar() {
    const bar = this.root.querySelector('#mp-ingame-bar');
    const drawer = this.root.querySelector('#mp-quick-drawer');
    const miniEm = this.root.querySelector('#tc-mini-emote');
    const miniPrank = this.root.querySelector('#tc-mini-prank');
    const prankBadge = this.root.querySelector('#tc-prank-badge');
    const connected = this.mp.isConnected();
    const canPrank = connected && this.mp.canPrankMode();
    const charges = this.mp.prankCharges || 0;

    if (!canPrank && this.mpPrankOpen) this.mpPrankOpen = false;
    if (!connected) {
      this.mpEmoteOpen = false;
      this.mpPrankOpen = false;
    }

    if (miniEm) {
      miniEm.classList.toggle('is-visible', connected);
      miniEm.setAttribute('aria-expanded', String(!!this.mpEmoteOpen));
    }
    if (miniPrank) {
      miniPrank.classList.toggle('is-visible', canPrank);
      miniPrank.classList.toggle('has-charge', canPrank && charges > 0);
      miniPrank.classList.toggle('no-charge', canPrank && charges <= 0);
      miniPrank.setAttribute('aria-expanded', String(!!this.mpPrankOpen));
    }
    if (prankBadge) prankBadge.textContent = String(charges);
    if (this._hudCache) {
      this._hudCache.prankKey = `${canPrank ? 1 : 0}:${charges}:${this.mpPrankOpen ? 1 : 0}`;
    }

    if (!connected) {
      this._barKey = null;
      bar?.classList.add('hidden');
      drawer?.classList.add('hidden');
      this._syncToastOffset();
      return;
    }

    const isTouchMode = this.root.querySelector('#game-root')?.dataset.touchActive === 'true';
    const chaos = this.mp.mode === 'chaos';
    const capacity = chaos ? MP_PRANKS.length : 3;
    const targetInfo = this._resolvePrankTargetInfo();
    const stripLeadingIcon = (s, ico) => (s.startsWith(ico) ? s.slice(ico.length).trim() : s.trim());
    const attackCards = [
      ...(chaos?[{kind:'spike_parcel',icon:'▲',label:this.lang()==='en'?'Spikes':'地刺',desc:this.lang()==='en'?'Other lane':'跨線投擲',cls:'tn-btn-danger'}]:[]),
      { kind: 'missile', icon: '🚀', label: stripLeadingIcon(this.t('mpPrankMissile'), '🚀'), desc: this.t('mpAttackMissileDesc'), cls: 'tn-btn-danger' },
      { kind: 'reverse_brief', icon: '🔄', label: stripLeadingIcon(this.t('mpPrankReverse'), '🔄'), desc: this.t('mpAttackReverseDesc'), cls: 'tn-btn-warn' },
      { kind: 'ice_feet', icon: '🧊', label: stripLeadingIcon(this.t('mpPrankIce'), '🧊'), desc: this.t('mpAttackIceDesc'), cls: 'tn-atk-ice' },
      { kind: 'fake_countdown', icon: '💣', label: stripLeadingIcon(this.t('mpPrankCountdown'), '💣'), desc: this.t('mpAttackCountdownDesc'), cls: 'tn-btn-warn' },
      { kind: 'fake_death', icon: '💀', label: stripLeadingIcon(this.t('mpPrankDeath'), '💀'), desc: this.t('mpAttackDeathDesc'), cls: 'tn-btn-danger' },
      { kind: 'hud_scramble', icon: '🎭', label: stripLeadingIcon(this.t('mpPrankHud'), '🎭'), desc: this.t('mpAttackHudDesc'), cls: '' }
    ];

    const sendPrankWithFeedback = (kind) => {
      if (!this._resolvePrankTargetInfo().count) return this.showToast(this.t('mpNoTarget'));
      if (this.mp.sendPrank(kind, this.mp.prankTarget)) {
        this.mpPrankOpen = false;
        this.mpEmoteOpen = false;
        this._updateMpInGameBar();
      } else this.showToast(this.lang() === 'zh-TW' ? '尚未就緒，請稍後再試。' : 'Not ready. Try again shortly.');
    };

    const sendEmoteWithFeedback = (em) => {
      this.mp.sendEmote(em);
      this._triggerHaptic('ui');
      this.engine.showLocalBubble(em);
      this.mpEmoteOpen = false;
      this.mpPrankOpen = false;
      this._updateMpInGameBar();
    };

    if (bar) {
      bar.classList.remove('hidden');
      const modeShortMap = {
        chaos: this.t('mpModeShortChaos'),
        coop_ghost: this.t('mpModeShortCoop'),
        shared_fate: this.t('mpModeShortShared'),
        director: this.lang()==='en'?'Director':'管理員',
        tournament: this.t('mpModeShortTourney')
      };
      const modeChip = `<span class="tn-mp-mode-chip">${modeShortMap[this.mp.mode] || this.mp.mode}</span>`;
      const isSharedFate = this.mp.mode === 'shared_fate';
      const line=chaos ? [...this.mp.players].sort((a,b)=>
        Number(b.playing||b.progress===100)-Number(a.playing||a.progress===100)||
        b.progress-a.progress||(a.progress===100?a.place-b.place:b.clears-a.clears)) : this.mp.players;
      if(chaos){
        const active=line.filter(p=>p.playing||p.progress===100);
        const rank=active.findIndex(p=>p.id===this.mp.you?.id);
        this.laneRank=rank<0?'NET':'#'+(rank+1)+'/'+active.length;
      }
      const peersHtml = line.map((p,i) => {
        if(chaos){
          const me=p.id===this.mp.you?.id,active=p.playing||p.progress===100;
          const pct=Math.min(100,Math.max(0,Number(p.progress)||0));
          return `<span class="net-lane${me?' self':''}" style="--distance:${pct}%" title="${this._escHtml(p.name)}">${active?'#'+(i+1):'·'} ${me?(this.lang()==='en'?'YOU':'我'):this._escHtml(p.name.slice(0,8))} ${active?pct+'%':'…'}</span>`;
        }
        const blame = isSharedFate && p.blame ? ` 💥${p.blame}` : '';
        return `<span class="tn-mp-peer-chip" title="${this._escHtml(p.levelId)}"><span class="tn-dot" style="display:inline-block;margin-right:3px;background:${this._escHtml(p.color)}"></span>${this._escHtml(p.name)}${p.progress ? ` ${p.progress}%` : ''}${blame}</span>`;
      }).join('');

      const isHost = !!this.mp.you?.isHost;
      const tour = this.mp.tournament;
      // Peer progress can change between pointerdown and click. Keep the controls mounted.
      const barKey = JSON.stringify([this.mp.roomCode,this.mp.mode,isHost,tour?.active,tour?.idx,
        isTouchMode,this.mpEmoteOpen,this.mpPrankOpen,this.lang(),this.mp.prankTarget,charges,chaos && this.mp.stock]);
      if (this._barKey === barKey) {
        bar.querySelector('.tn-mp-peers').innerHTML = peersHtml;
        const toggle = this.root.querySelector(isTouchMode ? '#mp-drawer-target-tog' : '#mp-target-tog');
        if (toggle) toggle.textContent = targetInfo.label;
        return;
      }
      this._barKey = barKey;
      const tourChip = tour?.active
        ? `<span class="tn-rank-badge tn-rank-S">🏆 ${(tour.idx || 0) + 1}/${tour.stages.length}</span>`
        : '';
      const hostBtns = isHost && tour?.active ? `<button id="mp-bar-tnext" class="tn-btn tn-btn-xs tn-btn-primary">${this._roundLabel()}</button>` : isHost && this.mp.mode!=='tournament' ? `
        <button id="mp-bar-sync" class="tn-btn tn-btn-xs">${this.t('mpSyncStage')}</button>
        <button id="mp-bar-race" class="tn-btn tn-btn-xs tn-btn-warn">3-2-1</button>
        ` : '';

      const prankToggle = canPrank
        ? `<button id="mp-bar-prank-tog" class="tn-btn tn-btn-xs tn-btn-danger" aria-expanded="${this.mpPrankOpen}">${this.t('mpPrankBtn')} (${charges}/${capacity})</button>`
        : '';

      const emoteStrip = !isTouchMode && this.mpEmoteOpen ? `
        <div class="tn-mp-strip" role="group" aria-label="${this.t('mpEmoteBtn')}">
          ${MP_EMOTES.map((em) => `<button class="tn-btn tn-btn-xs" data-em="${em}">${em}</button>`).join('')}
        </div>` : '';

      const prankStrip = !isTouchMode && canPrank && this.mpPrankOpen ? `
        <div class="tn-mp-strip" role="group" aria-label="${this.t('mpPrankBtn')}">
          <button id="mp-target-tog" class="tn-btn tn-btn-xs">${targetInfo.leader && this.mp.prankTarget !== 'all' ? `<span class="tn-dot" style="display:inline-block;margin-right:4px;background:${this._escHtml(targetInfo.leader.color)}"></span>` : ''}${this._escHtml(targetInfo.label)}</button>
          ${attackCards.map(card => `<button class="tn-btn tn-btn-xs ${card.cls}" data-prank="${card.kind}" ${!this.mp.chargesFor(card.kind) ? 'disabled' : ''}>${card.icon} ${card.label}${chaos ? ' ×' + this.mp.chargesFor(card.kind) : ''}</button>`).join('')}
        </div>` : '';

      bar.innerHTML = `
        <div class="tn-mp-bar-left">
          <span class="tn-mp-room-chip">🌐 <b>${this._escHtml(this.mp.roomCode)}</b></span>
          ${modeChip}
          ${tourChip}
          <div class="tn-mp-peers">${peersHtml}</div>
        </div>
        <div class="tn-mp-bar-actions">
          ${hostBtns}
          <button id="mp-bar-emote-tog" class="tn-btn tn-btn-xs" aria-expanded="${this.mpEmoteOpen}">${this.t('mpEmoteBtn')}</button>
          ${prankToggle}
        </div>
        ${emoteStrip}
        ${prankStrip}
      `;
      bar.querySelector('#mp-bar-sync')?.addEventListener('click', () => {
        if (this.engine.level) {
          this.mp.sendLevelChange(this.engine.level.id, true);
          this.showToast(`🧭 ${this.engine.level.id}`);
        }
      });
      bar.querySelector('#mp-bar-race')?.addEventListener('click', () => {
        if (this.engine.level) this.mp.sendRaceStart(this.engine.level.id);
      });
      bar.querySelector('#mp-bar-tnext')?.addEventListener('click', () => {
        this._advanceRound();
      });
      bar.querySelector('#mp-bar-emote-tog')?.addEventListener('click', () => {
        this.mpEmoteOpen = !this.mpEmoteOpen;
        this.mpPrankOpen = false;
        this._updateMpInGameBar();
      });
      bar.querySelector('#mp-bar-prank-tog')?.addEventListener('click', () => {
        this.mpPrankOpen = !this.mpPrankOpen;
        this.mpEmoteOpen = false;
        this._updateMpInGameBar();
      });
      bar.querySelector('#mp-target-tog')?.addEventListener('click', () => {
        this.mp.prankTarget = this.mp.prankTarget === 'leader' ? 'all' : 'leader';
        this._updateMpInGameBar();
      });
      bar.querySelectorAll('[data-em]').forEach((b) => {
        b.addEventListener('click', () => sendEmoteWithFeedback(b.getAttribute('data-em')));
      });
      bar.querySelectorAll('[data-prank]').forEach((b) => {
        b.addEventListener('click', () => sendPrankWithFeedback(b.getAttribute('data-prank')));
      });
    }

    if (drawer) {
      const showDrawer = isTouchMode && (this.mpEmoteOpen || (canPrank && this.mpPrankOpen));
      drawer.classList.toggle('hidden', !showDrawer);
      if (showDrawer) {
        const energyPips = [0, 1, 2].map((i) => `<span class="tn-energy-pip ${i < charges ? 'filled' : ''}" aria-hidden="true">⚡</span>`).join('');
        const isPrankView = canPrank && this.mpPrankOpen;
        const headerTabs = canPrank
          ? `<div class="tn-drawer-tabs">
               <button type="button" id="mp-drawer-tab-prank" class="tn-drawer-tab ${isPrankView ? 'active' : ''}">${this.t('mpAttackTitle')}</button>
               <button type="button" id="mp-drawer-tab-emote" class="tn-drawer-tab ${!isPrankView ? 'active' : ''}">${this.t('mpEmoteBtn')}</button>
             </div>`
          : `<div class="tn-drawer-title">${this.t('mpEmoteBtn')}</div>`;
        const targetDot = targetInfo.leader && this.mp.prankTarget !== 'all'
          ? `<span class="tn-dot" style="display:inline-block;background:${this._escHtml(targetInfo.leader.color)}"></span>`
          : '';
        const bodyHtml = isPrankView
          ? `<div class="tn-drawer-meta">
               <button type="button" id="mp-drawer-target-tog" class="tn-drawer-target" aria-label="Switch prank target">${targetDot}<span>${this._escHtml(targetInfo.label)}</span></button>
               <div class="tn-drawer-energy">
                 <span>${chaos ? this.t('mpTypes') : this.t('mpEnergyLabel')}</span>${chaos ? '' : energyPips}<b>${charges}/${capacity}</b>
               </div>
             </div>
             <div class="tn-drawer-atk-grid" role="group" aria-label="${this.t('mpAttackTitle')}">
               ${attackCards.map((card) => `
                 <button type="button" class="tn-btn tn-atk-card ${card.cls}" data-drawer-prank="${card.kind}" ${!this.mp.chargesFor(card.kind) ? 'disabled' : ''}>
                   <span class="tn-atk-ico" aria-hidden="true">${card.icon}</span>
                   <span class="tn-atk-text"><b>${this._escHtml(card.label)}${chaos ? ' ×' + this.mp.chargesFor(card.kind) : ''}</b><small>${this._escHtml(card.desc)}</small></span>
                 </button>`).join('')}
             </div>
             <div class="tn-drawer-em-row" role="group" aria-label="${this.t('mpEmoteBtn')}">
               ${MP_EMOTES.map((em) => {
                 const [ico, ...rest] = em.split(' ');
                 return `<button type="button" class="tn-btn tn-em-mini" data-drawer-em="${em}"><span class="tn-em-ico" aria-hidden="true">${ico}</span><span class="tn-em-txt">${rest.join(' ')}</span></button>`;
               }).join('')}
             </div>`
          : `<div class="tn-drawer-em-grid" role="group" aria-label="${this.t('mpEmoteBtn')}">
               ${MP_EMOTES.map((em) => `<button type="button" class="tn-btn tn-em-card" data-drawer-em="${em}">${em}</button>`).join('')}
             </div>`;

        drawer.innerHTML = `
          <div class="tn-drawer-head">
            ${headerTabs}
            <button type="button" id="mp-drawer-close" class="tn-drawer-close" aria-label="Close">✕</button>
          </div>
          ${bodyHtml}
        `;
        drawer.querySelector('#mp-drawer-close')?.addEventListener('click', () => {
          this.mpEmoteOpen = false;
          this.mpPrankOpen = false;
          this._updateMpInGameBar();
        });
        drawer.querySelector('#mp-drawer-tab-prank')?.addEventListener('click', () => {
          this._triggerHaptic('ui');
          this.mpPrankOpen = true;
          this.mpEmoteOpen = false;
          this._updateMpInGameBar();
        });
        drawer.querySelector('#mp-drawer-tab-emote')?.addEventListener('click', () => {
          this._triggerHaptic('ui');
          this.mpEmoteOpen = true;
          this.mpPrankOpen = false;
          this._updateMpInGameBar();
        });
        drawer.querySelector('#mp-drawer-target-tog')?.addEventListener('click', () => {
          this._triggerHaptic('ui');
          this.mp.prankTarget = this.mp.prankTarget === 'leader' ? 'all' : 'leader';
          this._updateMpInGameBar();
        });
        drawer.querySelectorAll('[data-drawer-prank]').forEach((b) => {
          b.addEventListener('click', () => sendPrankWithFeedback(b.getAttribute('data-drawer-prank')));
        });
        drawer.querySelectorAll('[data-drawer-em]').forEach((b) => {
          b.addEventListener('click', () => sendEmoteWithFeedback(b.getAttribute('data-drawer-em')));
        });
      }
    }
    requestAnimationFrame(() => this._syncToastOffset());
  }

  _checkUrlHashLevel() {
    try {
      const h = location.hash || '';
      if (h.startsWith('#level=')) {
        const code = decodeURIComponent(h.slice(7));
        const parsed = decodeShareCode(code);
        const check = validateLevel(parsed, false);
        if (check.valid) {
          this.playCustomLevel(parsed, true);
          this.showToast(this.t('customLevels') + ': ' + (parsed.nameZh || 'Shared'));
        }
        return;
      }
      if (h.includes('room=')) {
        const params = new URLSearchParams(h.slice(1));
        const room = params.get('room');
        const ws = params.get('ws');
        if (ws) {
          this.save.data.settings.mpServerUrl = normalizeServerHttpUrl(ws);
          this.save.save();
        }
        if (room) {
          this.mpDraftRoom = room.toUpperCase();
          this.showScreen('multiplayer');
          this.showToast(this.t('mpInviteLoaded').replace('{room}', this.mpDraftRoom));
          requestAnimationFrame(() => {
            this.root.querySelector('#mp-name')?.focus();
          });
        }
      }
    } catch { /* ignore invalid hash */ }
  }

  _copyText(str) {
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(str).catch(() => {});
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = str;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
    } catch { /* ignore */ }
  }
}
