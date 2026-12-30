// V3 Persistent SaveManager with strict schema validation, V1->V2->V3 migration, ghost RLE storage & narrator memory
const STORAGE_KEY = 'trust_nothing_save_v3';
const LEGACY_KEY_V2 = 'trust_nothing_save_v2';
const LEGACY_KEY_V1 = 'trust_nothing_save_v1';
const MAX_GHOST_BYTES = 4800; // v2 stores three-digit masks and explicit edge frames

function createDefaultNarratorMemory() {
  return {
    coinDeaths: 0,
    trapExitDeaths: 0,
    fakeStarDeaths: 0,
    totalSessionDeaths: 0,
    levelsClearedSession: 0,
    totalHintsUsed: 0,
    totalResets: 0,
    saveImports: 0
  };
}

function createDefaultSettings() {
  return {
    lang: 'zh-TW',
    masterVol: 0.75,
    musicVol: 0.55,
    sfxVol: 0.85,
    voiceVol: 0.85,
    ambienceVol: 0.45,
    voiceOn: true,
    muted: false,
    narratorOn: true,
    chatter: true,
    screenShake: true,
    reduceMotion: false,
    clearWeather: false,
    antiFlash: false,
    arcadeStyle: true,
    brickStyle: true,
    brickDefaultV2: true,
    scares: true,
    showTouchDock: true,
    deathMarkers: true,
    ghostReplay: true,
    quality: 'auto',
    showFps: false,
    skin: '',
    cameraZoom: 1.55,
    touchSize: 1.0,
    touchSensitivity: 1,
    touchSprint: true,
    guardRestart: true,
    touchLift: 0,
    touchOpacity: 0.85,
    touchControlMode: 'joystick',
    touchLayout: 'docked',
    swapTouchSides: false,
    enforceLandscape: true,
    enforceLandscapeMigrated: true,
    haptics: true,
    wakeLock: true,
    mpServerUrl: 'https://trust-nothing-mp.liuzhongxuan1121.workers.dev',
    mpName: 'Pipo',
    mpColor: '#38bdf8',
    keybinds: {
      left: 'ArrowLeft',
      right: 'ArrowRight',
      jump: 'Space',
      restart: 'KeyR',
      pause: 'Escape'
    }
  };
}

function createDefaultSave() {
  return {
    version: 3,
    unlockedLevel: 1,
    clearedLevels: {},
    totalDeaths: 0,
    totalPlayTime: 0,
    bestFullRunTime: null,
    achievements: [],
    secretsFound: [],
    noHintClears: [],
    extraCleared: [],
    bestReplays: {},
    trials: sanitizeTrials(null),
    narratorMemory: createDefaultNarratorMemory(),
    customLevels: [],
    settings: createDefaultSettings()
  };
}

function clamp(v, min, max, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

function encodeRLEInputs(frames) {
  if (!Array.isArray(frames) || !frames.length) return '';
  const runs = [];
  let cur = frames[0] & 255;
  let len = 1;
  for (let i = 1; i < frames.length; i++) {
    const mask = frames[i] & 255;
    if (mask === cur && len < 999) {
      len++;
    } else {
      runs.push(`${cur}:${len}`);
      cur = mask;
      len = 1;
    }
  }
  runs.push(`${cur}:${len}`);
  const str = runs.join(',');
  return str.length <= MAX_GHOST_BYTES ? str : '';
}

function decodeRLEInputs(rle) {
  if (typeof rle !== 'string' || !rle) return [];
  const out = [];
  const parts = rle.split(',');
  for (const part of parts) {
    const [mStr, lStr] = part.split(':');
    const mask = Number(mStr);
    const len = Number(lStr);
    if (!Number.isInteger(mask) || !Number.isInteger(len) || len <= 0 || len > 1000) continue;
    for (let i = 0; i < len; i++) {
      out.push(mask);
      if (out.length > 7200) return out;
    }
  }
  return out;
}

function encodeShareCode(levelObj) {
  const json = JSON.stringify(levelObj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'TN3:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeShareCode(input) {
  if (typeof input !== 'string') throw new Error('Invalid input');
  const trimmed = input.trim();
  if (trimmed.startsWith('TN3:')) {
    const b64 = trimmed.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return JSON.parse(trimmed);
}

function validateAndMigrateSave(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version !== 1 && raw.version !== 2 && raw.version !== 3) return null;
  if (typeof raw.unlockedLevel !== 'number' || !Number.isFinite(raw.unlockedLevel)) return null;

  const def = createDefaultSave();
  const sRaw = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const kbRaw = sRaw.keybinds && typeof sRaw.keybinds === 'object' ? sRaw.keybinds : {};
  const nmRaw = raw.narratorMemory && typeof raw.narratorMemory === 'object' ? raw.narratorMemory : {};

  // Validate clearedLevels strictly
  const clearedLevels = {};
  if (raw.clearedLevels && typeof raw.clearedLevels === 'object' && !Array.isArray(raw.clearedLevels)) {
    for (const [lvId, rec] of Object.entries(raw.clearedLevels)) {
      if (!/^[1-6]-([1-9]|10)$/.test(lvId)) continue;
      if (!rec || typeof rec !== 'object') continue;
      clearedLevels[lvId] = {
        bestTime: clamp(rec.bestTime, 0.01, 99999, 99),
        deaths: Math.floor(clamp(rec.deaths, 0, 999999, 0)),
        zeroDeath: !!rec.zeroDeath,
        noHint: !!rec.noHint,
        rank: ['S+', 'S', 'A', 'B'].includes(rec.rank) ? rec.rank : (rec.zeroDeath ? 'A' : 'B')
      };
    }
  }

  // Validate bestReplays strictly
  const bestReplays = {};
  if (raw.bestReplays && typeof raw.bestReplays === 'object' && !Array.isArray(raw.bestReplays)) {
    for (const [lvId, rle] of Object.entries(raw.bestReplays)) {
      if (!/^[1-6]-([1-9]|10)$/.test(lvId)) continue;
      if (typeof rle === 'string' && rle.length > 0 && rle.length <= MAX_GHOST_BYTES) {
        bestReplays[lvId] = rle;
      }
    }
  }

  // Validate customLevels array
  const customLevels = Array.isArray(raw.customLevels)
    ? raw.customLevels.filter(
        (l) => l && typeof l === 'object' && typeof l.id === 'string' && Array.isArray(l.tiles) && l.spawn && l.exit
      ).slice(0, 50)
    : [];

  const settings = {
    lang: sRaw.lang === 'en' ? 'en' : 'zh-TW',
    masterVol: clamp(sRaw.masterVol, 0, 1, def.settings.masterVol),
    musicVol: clamp(sRaw.musicVol, 0, 1, def.settings.musicVol),
    sfxVol: clamp(sRaw.sfxVol, 0, 1, def.settings.sfxVol),
    voiceVol: clamp(sRaw.voiceVol,0,1,def.settings.voiceVol),
    ambienceVol: clamp(sRaw.ambienceVol,0,1,def.settings.ambienceVol),
    voiceOn: sRaw.voiceOn!==false,
    muted: !!sRaw.muted,
    narratorOn: sRaw.narratorOn !== undefined ? !!sRaw.narratorOn : true,
    screenShake: sRaw.screenShake !== undefined ? !!sRaw.screenShake : true,
    reduceMotion: !!sRaw.reduceMotion,
    clearWeather: !!sRaw.clearWeather,
    antiFlash: !!sRaw.antiFlash,
    arcadeStyle: sRaw.arcadeStyle !== false,
    // Before 3.11, false was written even when the theme had never been selected.
    brickStyle: !sRaw.brickDefaultV2 || sRaw.brickStyle!==false,
    brickDefaultV2: true,
    scares: sRaw.scares!==false,
    chatter: sRaw.chatter!==false,
    showTouchDock: sRaw.showTouchDock !== undefined ? !!sRaw.showTouchDock : true,
    deathMarkers: sRaw.deathMarkers !== undefined ? !!sRaw.deathMarkers : true,
    ghostReplay: sRaw.ghostReplay !== undefined ? !!sRaw.ghostReplay : true,
    quality: ['auto', 'high', 'medium', 'low'].includes(sRaw.quality) ? sRaw.quality : 'auto',
    showFps: !!sRaw.showFps,
    skin: ['#fbbf24','#2dd4bf','#c4b5fd'].includes(sRaw.skin) ? sRaw.skin : '',
    cameraZoom: clamp(sRaw.cameraZoom, 1.0, 2.0, 1.55),
    touchSize: clamp(sRaw.touchSize, 0.7, 1.5, 1.0),
    touchSensitivity: clamp(sRaw.touchSensitivity,.7,1.6,1),
    touchSprint: sRaw.touchSprint!==false,
    guardRestart: sRaw.guardRestart!==false,
    touchLift: clamp(sRaw.touchLift,0,44,0),
    touchOpacity: clamp(sRaw.touchOpacity, 0.2, 1.0, 0.85),
    touchControlMode: sRaw.touchControlMode === 'dpad' ? 'dpad' : 'joystick',
    touchLayout: sRaw.touchLayout === 'floating' ? 'floating' : 'docked',
    swapTouchSides: !!sRaw.swapTouchSides,
    enforceLandscape: sRaw.enforceLandscapeMigrated ? !!sRaw.enforceLandscape : true,
    enforceLandscapeMigrated: true,
    haptics: sRaw.haptics !== undefined ? !!sRaw.haptics : true,
    wakeLock: sRaw.wakeLock !== undefined ? !!sRaw.wakeLock : true,
    mpServerUrl: typeof sRaw.mpServerUrl === 'string' && sRaw.mpServerUrl.trim() ? sRaw.mpServerUrl.trim().slice(0, 200) : def.settings.mpServerUrl,
    mpName: typeof sRaw.mpName === 'string' && sRaw.mpName.trim() ? sRaw.mpName.trim().slice(0, 16) : 'Pipo',
    mpColor: typeof sRaw.mpColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(sRaw.mpColor) ? sRaw.mpColor : '#38bdf8',
    keybinds: {
      left: typeof kbRaw.left === 'string' && kbRaw.left.length <= 24 ? kbRaw.left : def.settings.keybinds.left,
      right: typeof kbRaw.right === 'string' && kbRaw.right.length <= 24 ? kbRaw.right : def.settings.keybinds.right,
      jump: typeof kbRaw.jump === 'string' && kbRaw.jump.length <= 24 ? kbRaw.jump : def.settings.keybinds.jump,
      restart: typeof kbRaw.restart === 'string' && kbRaw.restart.length <= 24 ? kbRaw.restart : def.settings.keybinds.restart,
      pause: typeof kbRaw.pause === 'string' && kbRaw.pause.length <= 24 ? kbRaw.pause : def.settings.keybinds.pause
    }
  };

  const narratorMemory = {
    coinDeaths: Math.floor(clamp(nmRaw.coinDeaths, 0, 999999, 0)),
    trapExitDeaths: Math.floor(clamp(nmRaw.trapExitDeaths, 0, 999999, 0)),
    fakeStarDeaths: Math.floor(clamp(nmRaw.fakeStarDeaths, 0, 999999, 0)),
    totalSessionDeaths: Math.floor(clamp(nmRaw.totalSessionDeaths, 0, 999999, 0)),
    levelsClearedSession: Math.floor(clamp(nmRaw.levelsClearedSession, 0, 999999, 0)),
    totalHintsUsed: Math.floor(clamp(nmRaw.totalHintsUsed, 0, 999999, 0)),
    totalResets: Math.floor(clamp(nmRaw.totalResets, 0, 999999, 0)),
    saveImports: Math.floor(clamp(nmRaw.saveImports, 0, 999999, 0))
  };

  return {
    version: 3,
    unlockedLevel: Math.floor(clamp(raw.unlockedLevel, 1, 50, 1)),
    clearedLevels,
    totalDeaths: Math.floor(clamp(raw.totalDeaths, 0, 9999999, 0)),
    totalPlayTime: clamp(raw.totalPlayTime, 0, 99999999, 0),
    bestFullRunTime: raw.bestFullRunTime !== null && typeof raw.bestFullRunTime === 'number' && raw.bestFullRunTime > 0
      ? Number(raw.bestFullRunTime.toFixed(2))
      : null,
    achievements: Array.isArray(raw.achievements) ? [...new Set(raw.achievements.filter((a) => typeof a === 'string'))] : [],
    secretsFound: Array.isArray(raw.secretsFound) ? [...new Set(raw.secretsFound.filter((a) => typeof a === 'string'))] : [],
    noHintClears: Array.isArray(raw.noHintClears) ? [...new Set(raw.noHintClears.filter((a) => /^[1-6]-([1-9]|10)$/.test(a)))] : [],
    extraCleared: Array.isArray(raw.extraCleared) ? [...new Set(raw.extraCleared.filter((a) => /^[1-6]-([1-9]|10)$/.test(a)))] : [],
    bestReplays,
    trials: sanitizeTrials(raw.trials),
    narratorMemory,
    customLevels,
    settings
  };
}

class SaveManager {
  constructor() {
    this.data = createDefaultSave();
    this.onAchievement = null;
    this.onSettingsChanged = null;
    this._loadInitial();
    this.checkFeats();
  }

  _loadInitial() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw =
          localStorage.getItem(STORAGE_KEY) ||
          localStorage.getItem(LEGACY_KEY_V2) ||
          localStorage.getItem(LEGACY_KEY_V1);
        if (raw) {
          const migrated = validateAndMigrateSave(JSON.parse(raw));
          if (migrated) this._applyDataInPlace(migrated);
        }
      }
    } catch {
      // Safe fallback when storage is unavailable
    }
  }

  // Mutates settings, keybinds & narratorMemory in-place so ALL subsystem references stay 100% live!
  _applyDataInPlace(nextData) {
    const liveSettings = this.data.settings;
    const liveKeybinds = liveSettings.keybinds;
    const liveMemory = this.data.narratorMemory;
    Object.assign(liveKeybinds, nextData.settings.keybinds);
    Object.assign(liveSettings, nextData.settings, { keybinds: liveKeybinds });
    Object.assign(liveMemory, nextData.narratorMemory);
    Object.assign(this.data, nextData, { settings: liveSettings, narratorMemory: liveMemory });
    if (this.onSettingsChanged) this.onSettingsChanged(liveSettings);
  }

  save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        return true;
      }
    } catch {
      // Safe no-op in restricted environments
    }
  }

  flush() {
    this.save();
  }

  recordDeath(cause = 'generic') {
    this.data.totalDeaths += 1;
    this.unlockAchievement('first_death');
    if (this.data.totalDeaths >= 50) this.unlockAchievement('deaths_50');
    if (this.data.totalDeaths >= 100) this.unlockAchievement('deaths_100');
    if (cause === 'coin') this.data.narratorMemory.coinDeaths += 1;
    if (cause === 'trap_exit') this.data.narratorMemory.trapExitDeaths += 1;
    this.save();
  }

  recordFakeStarDeath() {
    this.data.narratorMemory.fakeStarDeaths += 1;
    this.unlockAchievement('fake_star_victim');
    this.save();
  }

  recordHintUsed() {
    this.data.narratorMemory.totalHintsUsed += 1;
    this.save();
  }

  recordPatienceGate() {
    this.unlockAchievement('patience_virtue');
    this.save();
  }

  recordCustomPlayed() {
    this.unlockAchievement('custom_played');
    this.save();
  }

  recordGhostReplay(levelId, rle, runTime) {
    if (!/^[1-6]-([1-9]|10)$/.test(levelId) || !rle) return;
    const prev = this.data.clearedLevels[levelId];
    if (!prev || !this.data.bestReplays[levelId] || runTime <= prev.bestTime + 0.01) {
      this.data.bestReplays[levelId] = rle;
      this.save();
    }
  }

  recordClear(levelId, globalIndex, levelElapsedSec, sessionDeaths, opts = {}) {
    const noHint = !opts.hintUsed;
    const rank = opts.rank || stageRank(levelId, levelElapsedSec, sessionDeaths, noHint);
    const rankOrder = { 'S+': 4, S: 3, A: 2, B: 1 };
    const prev = this.data.clearedLevels[levelId];
    const zeroDeath = sessionDeaths === 0 || (prev?.zeroDeath ?? false);
    const bestTime = prev ? Math.min(prev.bestTime, levelElapsedSec) : levelElapsedSec;
    const deaths = prev ? Math.min(prev.deaths, sessionDeaths) : sessionDeaths;
    const bestRank = prev && (rankOrder[prev.rank] || 0) >= (rankOrder[rank] || 0) ? prev.rank : rank;

    this.data.clearedLevels[levelId] = {
      bestTime: Number(bestTime.toFixed(2)),
      deaths,
      zeroDeath,
      noHint: noHint || (prev?.noHint ?? false),
      rank: bestRank
    };
    if (globalIndex + 1 > this.data.unlockedLevel) {
      this.data.unlockedLevel = Math.min(50, globalIndex + 1);
    }
    if (noHint && !this.data.noHintClears.includes(levelId)) {
      this.data.noHintClears.push(levelId);
      if (this.data.noHintClears.length >= 8) this.unlockAchievement('no_hint_ch');
    }
    if (opts.extraMode && !this.data.extraCleared.includes(levelId)) {
      this.data.extraCleared.push(levelId);
      if (this.data.extraCleared.length >= 10) this.unlockAchievement('extra_clear');
    }
    if (sessionDeaths === 0) this.unlockAchievement('zero_death_lv');
    if (rank === 'S' || rank === 'S+') this.unlockAchievement('rank_s');
    if (levelElapsedSec < 8) this.unlockAchievement('speed_demon');

    const countChapter = (ch, total) => {
      let c = 0;
      for (let i = 1; i <= total; i++) {
        if (this.data.clearedLevels[`${ch}-${i}`]) c++;
      }
      return c === total;
    };
    if (countChapter(1, 8)) this.unlockAchievement('ch1_clear');
    if (countChapter(2, 8)) this.unlockAchievement('ch2_clear');
    if (countChapter(3, 8)) this.unlockAchievement('ch3_clear');
    if (countChapter(4, 8)) this.unlockAchievement('ch4_clear');
    if (countChapter(5, 8)) this.unlockAchievement('ch5_clear');
    if (Object.keys(this.data.clearedLevels).length >= 50) {
      this.unlockAchievement('all_clear');
    }
    this.save();
  }

  recordFullSpeedrun(totalSec) {
    const rounded = Number(totalSec.toFixed(2));
    if (this.data.bestFullRunTime === null || rounded < this.data.bestFullRunTime) {
      this.data.bestFullRunTime = rounded;
    }
    this.unlockAchievement('full_speedrun');
    this.save();
  }

  recordSecret(levelId) {
    if (!this.data.secretsFound.includes(levelId)) {
      this.data.secretsFound.push(levelId);
      this.unlockAchievement('secret_hunter');
      if (this.data.secretsFound.length >= 6) this.unlockAchievement('secret_master');
      this.save();
    }
  }

  checkFeats(run={}){
    const d=this.data,t=d.trials;
    const a=Object.keys(t.archives).length,b=Object.keys(t.bosses).length;
    const m=Object.keys(t.midway||{}).length;
    const rules={
      kiln_win:t.kiln>0,kiln_clean:run.mode==='kiln'&&run.deaths===0,
      midway_first:m>0,midway_all:m>=12,
      rift_first:t.endless>=1,rift_loop:t.endless>=16,rift_triple:t.endless>=48,
      archive_first:a>0,archive_ten:a>=10,archive_full:a>=50,
      boss_first:b>0,boss_full:b>=6,daily_set:Object.keys(t.daily).length>0,
      echo_win:Object.keys(t.echo).length>0,
      rank_plus:Object.values(d.clearedLevels).some(l=>l.rank==='S+'),
      no_air:run.story&&run.jumped&&!run.airUsed,comeback:run.story&&run.deaths>=5,
      boo_clean:run.scared&&run.deaths===0,chain_win:run.links>=2,
      no_hint_all:ALL_LEVELS.every(l=>d.noHintClears.includes(l.id))
    };
    for(const [id,earned] of Object.entries(rules))if(earned)this.unlockAchievement(id);
  }

  unlockAchievement(id) {
    if (!this.data.achievements.includes(id)) {
      this.data.achievements.push(id);
      if (this.onAchievement) this.onAchievement(id);
      this.save();
    }
  }

  saveCustomLevel(level) {
    const idx = this.data.customLevels.findIndex((l) => l.id === level.id);
    if (idx >= 0) this.data.customLevels[idx] = level;
    else this.data.customLevels.unshift(level);
    if (this.data.customLevels.length > 50) this.data.customLevels.length = 50;
    this.unlockAchievement('architect');
    this.save();
  }

  renameCustomLevel(id, newName) {
    const item = this.data.customLevels.find((l) => l.id === id);
    if (!item) return false;
    const clean = String(newName || '').trim().slice(0, 48);
    if (!clean) return false;
    item.nameZh = clean;
    item.nameEn = clean;
    this.save();
    return true;
  }

  deleteCustomLevel(id) {
    const before = this.data.customLevels.length;
    this.data.customLevels = this.data.customLevels.filter((l) => l.id !== id);
    if (this.data.customLevels.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  exportJSON() {
    return JSON.stringify(this.data, null, 2);
  }

  importJSON(jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      const migrated = validateAndMigrateSave(parsed);
      if (!migrated) return false;
      migrated.narratorMemory.saveImports += 1;
      this._applyDataInPlace(migrated);
      this.checkFeats();
      this.save();
      return true;
    } catch {
      return false;
    }
  }

  reset() {
    const prevResets = (this.data.narratorMemory?.totalResets || 0) + 1;
    const lang = this.data.settings.lang;
    const fresh = createDefaultSave();
    fresh.settings.lang = lang;
    fresh.narratorMemory.totalResets = prevResets;
    this._applyDataInPlace(fresh);
    this.save();
  }
}
