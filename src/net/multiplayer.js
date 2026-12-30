// V3.2 Lightweight WebSocket Multiplayer Client for Cloudflare Durable Objects
// Adaptive 2/5/8 Hz relay with idle suppression and daily budget feedback
const MP_COLORS = [
  '#38bdf8', '#f43f5e', '#22c55e', '#facc15', '#c084fc',
  '#fb923c', '#2dd4bf', '#f472b6', '#a3e635', '#60a5fa'
];

const MP_MODES = ['coop_ghost', 'chaos', 'shared_fate', 'tournament','director'];
const MP_PRANKS = ['missile','reverse_brief','ice_feet','fake_countdown','fake_death','hud_scramble','spike_parcel'];

const MP_EMOTES = ['😂 笑死', '💀 救命', '👀 陷阱!', '🔥 衝啊', '😈 接招', '👏 太神'];

function normalizeServerHttpUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  if (u.startsWith('wss://')) u = 'https://' + u.slice(6);
  else if (u.startsWith('ws://')) u = 'http://' + u.slice(5);
  else if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u.replace(/\/+$/, '');
}

function toWebSocketBaseUrl(raw) {
  const http = normalizeServerHttpUrl(raw);
  if (!http) return '';
  if (http.startsWith('https://')) return 'wss://' + http.slice(8);
  if (http.startsWith('http://')) return 'ws://' + http.slice(7);
  return '';
}

function generateRoomCode(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

class MultiplayerClient {
  constructor(opts = {}) {
    this.ws = null;
    this.status = 'disconnected'; // disconnected | connecting | connected | error
    this.serverUrl = '';
    this.roomCode = '';
    this.mode = 'chaos';
    this.roomLevelId = netTrack(this.mode);
    this.tournament = null;
    this.prankTarget = 'leader'; // 'leader' | 'all'
    this.ready = false;
    this.you = null;
    this.players = [];
    this.records = [];
    this.chatLog = [];
    this.remoteStates = new Map(); // id -> { x, y, targetX, targetY, facing, gravDir, anim, alive, levelId, name, color, progress, bubble, bubbleTimer }
    this.shotSeq = 0;
    this.pendingShots = new Map();
    this._resetShots();
    this.latencyMs = null;
    this.budget = null;
    this.lastActivity = Date.now();
    this.lastTraffic = 0;
    this.hiddenSince = 0;

    this.lastPosSentAt = 0;
    this.lastPosPayload = '';
    this._lastSentProgress = 0;
    this.manualClose = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
    this.reconnectTimer = null;
    this.pingTimer = null;

    this.onStatus = opts.onStatus || (() => {});
    this.onRoster = opts.onRoster || (() => {});
    this.onSyncLevel = opts.onSyncLevel || (() => {});
    this.onRaceStart = opts.onRaceStart || (() => {});
    this.onCourseChange = opts.onCourseChange || (() => {});
    this.onTeamWipe = opts.onTeamWipe || (() => {});
    this.onDirectorPromotion = opts.onDirectorPromotion || (() => {});
    this.onDirectorResult = opts.onDirectorResult || (() => {});
    this.onPrankFeed = opts.onPrankFeed || (() => {});
    this.onShotResult = opts.onShotResult || (() => {});
    this.onTournamentEnd = opts.onTournamentEnd || (() => {});
    this.onRemoteDeath = opts.onRemoteDeath || (() => {});
    this.onRemoteClear = opts.onRemoteClear || (() => {});
    this.onRemoteTrap = opts.onRemoteTrap || (() => {});
    this.onRemotePrank = opts.onRemotePrank || (() => {});
    this.onChat = opts.onChat || (() => {});
  }

  isConnected() {
    return this.status === 'connected' && this.ws && this.ws.readyState === 1;
  }

  canPrankMode() {
    return this.mode === 'chaos' || this.mode === 'tournament';
  }

  _resetShots(stock) {
    for (const shot of this.pendingShots.values()) clearTimeout(shot.timer);
    this.pendingShots.clear();
    this.stock = stock || Object.fromEntries(MP_PRANKS.map(kind => [kind, 1]));
    this.tournamentCharges = 1;
  }

  get prankCharges() {
    return this.mode === 'chaos' ? MP_PRANKS.filter(k => this.stock[k] > 0).length : this.tournamentCharges;
  }

  chargesFor(kind) {
    return this.mode === 'chaos' ? this.stock[kind] : this.tournamentCharges;
  }

  _finishShot(msg) {
    const shot = this.pendingShots.get(msg.seq);
    if (!shot) return;
    this.pendingShots.delete(msg.seq);
    clearTimeout(shot.timer);
    if (msg.stock) this.stock = msg.stock;
    if (!msg.reason && shot.mode === 'tournament') this.tournamentCharges--;
    this.onShotResult(msg.reason, shot.kind);
    this.onRoster(this);
  }

  async testHealth(rawServerUrl) {
    const base = normalizeServerHttpUrl(rawServerUrl);
    if (!base) throw new Error('Missing URL');
    const t0 = performance.now();
    const res = await fetch(`${base}/health`, { method: 'GET' });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    const ms = Math.round(performance.now() - t0);
    return { ...data, ms, baseUrl: base };
  }

  connect({ serverUrl, roomCode, name, color, mode, levelId }) {
    this.disconnect(true);
    this.lastActivity = Date.now();
    this.hiddenSince = 0;
    this.lastPosPayload = '';
    this.budget = null;
    this.manualClose = false;
    this.reconnectAttempts = 0;
    this.serverUrl = normalizeServerHttpUrl(serverUrl);
    this.roomCode = String(roomCode || generateRoomCode()).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'ROOM';
    this._connectParams = {
      serverUrl: this.serverUrl,
      roomCode: this.roomCode,
      name: String(name || 'Pipo').trim().slice(0, 16) || 'Pipo',
      color: color || MP_COLORS[0],
      mode: MP_MODES.includes(mode) ? mode : 'chaos',
      levelId: netTrack(MP_MODES.includes(mode)?mode:'chaos',levelId)
    };
    this._openSocket();
  }

  _openSocket() {
    const p = this._connectParams;
    const wsBase = toWebSocketBaseUrl(p.serverUrl);
    if (!wsBase || typeof WebSocket === 'undefined') {
      this._setStatus('error');
      return;
    }
    this._setStatus('connecting');
    const qs = new URLSearchParams({
      name: p.name,
      color: p.color,
      mode: p.mode,
      level: p.levelId
    });
    const url = `${wsBase}/room/${encodeURIComponent(p.roomCode)}?${qs.toString()}`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onopen = () => {
        if (ws !== this.ws) return;
        this.lastTraffic = Date.now();
        this._startPing();
      };
      ws.onmessage = (ev) => { if (ws === this.ws) this._handleMessage(ev.data); };
      ws.onerror = () => {
        if (ws !== this.ws) return;
        if (this.status !== 'connected') this._setStatus('error');
      };
      ws.onclose = (event) => {
        if (ws !== this.ws) return;
        this._stopPing();
        this.ws = null;
        if (this.manualClose || event.code === 4008 || event.code === 1008 || document.hidden) {
          this.disconnect();
          if (event.code === 4008) this._setStatus('budget');
        } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          this._setStatus('error');
        } else {
          this._setStatus('connecting');
          const delay = 2000 * Math.pow(2, this.reconnectAttempts++) + Math.random()*1000;
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            if (document.hidden) this.disconnect();
            else if (!this.manualClose && this._connectParams) this._openSocket();
          }, delay);
        }
      };
    } catch {
      this._setStatus('error');
    }
  }

  disconnect(silent = false) {
    this.manualClose = true;
    clearTimeout(this.reconnectTimer);
    this._stopPing();
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this.you = null;
    this.players = [];
    this.tournament = null;
    this.ready = false;
    this.remoteStates.clear();
    this._resetShots();
    this.directorReadyAt = 0;
    if (!silent) this._setStatus('disconnected');
    else this.status = 'disconnected';
  }

  _setStatus(next) {
    this.status = next;
    this.onStatus(next, this);
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => this.maintain(), 15000);
  }

  maintain(now = Date.now()) {
    if (!this.isConnected()) return;
    if (now-this.lastActivity >= 900000 || (this.hiddenSince && now-this.hiddenSince>=120000)) {
      this.disconnect();
      this._setStatus('idle');
      return;
    }
    if (!document.hidden && now-this.lastTraffic >= 60000) this._send({t:'ping',ts:now});
  }

  visibility(hidden) {
    if (hidden) this.hiddenSince = Date.now();
    else {
      this.maintain();
      this.hiddenSince = 0;
      this.lastPosPayload = '';
    }
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  _send(obj) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify(obj));
      this.lastTraffic = Date.now();
      if (obj.t !== 'pos' && obj.t !== 'ping') this.lastActivity = this.lastTraffic;
      return true;
    } catch {
      return false;
    }
  }

  _handleMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.t) {
      case 'budget':
        this.budget = msg.budget;
        this.onRoster(this);
        break;
      case 'pong': {
        if (msg.ts) this.latencyMs = Math.max(1, Date.now() - Number(msg.ts));
        break;
      }
      case 'welcome': {
        if(this._connectParams && msg.circuit!==5){
          this.disconnect(true);this._setStatus('version');return;
        }
        this.lastPosPayload = '';
        this.budget = msg.budget || null;
        this.reconnectAttempts = 0;
        this.you = msg.you;
        this.roomCode = msg.roomCode || this.roomCode;
        this.mode = msg.mode || this.mode;
        this.roomLevelId = msg.levelId || this.roomLevelId;
        this.tournament = msg.tourney || null;
        this.players = msg.players || [];
        this.records = msg.records || [];
        this._resetShots(msg.you?.stock);
        this.ready = false;
        this._syncRemoteRosterMap();
        this._setStatus('connected');
        this.onRoster(this);
        break;
      }
      case 'roster': {
        const wasHost = !!this.you?.isHost;
        this.mode = msg.mode || this.mode;
        this.roomLevelId = msg.levelId || this.roomLevelId;
        if (msg.tourney !== undefined) this.tournament = msg.tourney;
        this.players = msg.players || [];
        if (this.you) {
          const self = this.players.find((p) => p.id === this.you.id);
          if (self) {
            Object.assign(this.you, self);
            this.ready = !!self.ready;
          }
        }
        this._syncRemoteRosterMap();
        if (!wasHost && this.you?.isHost && this.mode === 'director') this.onDirectorPromotion();
        this.onRoster(this);
        break;
      }
      case 'lane': {
        if(this.mode!=='chaos'||msg.levelId!==this.roomLevelId)return;
        const p=this.players.find(v=>v.id===msg.id);
        if(p){
          Object.assign(p,{progress:msg.progress,levelId:msg.levelId,playing:!!msg.alive});
          this.onRoster(this);
        }
        break;
      }
      case 'pos': {
        if(this.mode==='chaos' && NET_TRACKS.chaos.includes(this.roomLevelId))return;
        if (this.you && msg.id === this.you.id) return;
        if (this.mode === 'director' && this.players.some(p=>p.id===msg.id && p.isHost)) return;
        const prog = typeof msg.progress === 'number' ? msg.progress : 0;
        const prev = this.remoteStates.get(msg.id);
        if (prev) {
          // A respawn or a map change is a teleport, not a long interpolation.
          if (prev.levelId !== msg.levelId || (!prev.alive && msg.alive !== false)) {
            prev.x = msg.x;
            prev.y = msg.y;
          }
          prev.targetX = msg.x;
          prev.targetY = msg.y;
          prev.facing = msg.facing;
          prev.gravDir = msg.gravDir;
          prev.anim = msg.anim;
          prev.alive = msg.alive;
          prev.levelId = msg.levelId;
          prev.name = msg.name;
          prev.color = msg.color;
          prev.progress = prog;
        } else {
          this.remoteStates.set(msg.id, {
            id: msg.id,
            name: msg.name,
            color: msg.color,
            levelId: msg.levelId,
            x: msg.x,
            y: msg.y,
            targetX: msg.x,
            targetY: msg.y,
            facing: msg.facing || 1,
            gravDir: msg.gravDir || 1,
            anim: msg.anim || 'idle',
            alive: msg.alive !== false,
            progress: prog,
            bubble: '',
            bubbleTimer: 0
          });
        }
        const rp = this.players.find((p) => p.id === msg.id);
        if (rp) {
          const prevProg = rp.progress || 0;
          const changed = rp.playing !== (msg.alive !== false) || rp.levelId !== msg.levelId;
          rp.playing = msg.alive !== false;
          rp.levelId = msg.levelId;
          rp.progress = prog;
          if (changed || (prog === 0 && prevProg > 0) || (prog === 100 && prevProg < 100) || Math.abs(prog - prevProg) >= 5) {
            this.onRoster(this);
          }
        }
        break;
      }
      case 'sync_level': {
        this.roomLevelId = msg.levelId;
        this.onSyncLevel(msg.levelId, msg.by);
        break;
      }
      case 'race_start': {
        this.remoteStates.clear();
        this.lastPosPayload='';
        this.roomLevelId = msg.levelId || this.roomLevelId;
        this.ready = false;
        this.onRaceStart(msg);
        break;
      }
      case 'director_ack':
        this.directorReadyAt = Date.now()+5000;
        this.onDirectorResult(msg);
        this.onRoster(this);
        break;
      case 'director_wait':
        this.directorReadyAt = Date.now()+(msg.ms||0);
        this.onDirectorResult(msg);
        this.onRoster(this);
        break;
      case 'tournament_start': {
        this.tournamentCharges = 1;
        this.mode = 'tournament';
        this.tournament = { active: true, stages: msg.stages || [], idx: msg.idx || 0 };
        this.roomLevelId = msg.levelId || this.roomLevelId;
        this.onRoster(this);
        break;
      }
      case 'tournament_end': {
        if (this.tournament) this.tournament.active = false;
        this.onTournamentEnd(msg.standings || []);
        this.onRoster(this);
        break;
      }
      case 'team_wipe': {
        if (msg.affected && msg.byId !== this.you?.id && !msg.affected.includes(this.you?.id)) break;
        this.onTeamWipe(msg);
        break;
      }
      case 'mode': {
        this.tournament = null;
        this.directorReadyAt = 0;
        this.mode = msg.mode;
        this.roomLevelId=netTrack(msg.mode,msg.levelId);
        this.remoteStates.clear();
        this.lastPosPayload='';
        this.onCourseChange(this.roomLevelId);
        this.onRoster(this);
        break;
      }
      case 'death': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.alive = false;
          rs.progress = 0;
          rs.bubble = '💀';
          rs.bubbleTimer = 1.6;
        }
        const rp = this.players.find((p) => p.id === msg.id);
        if (rp) {
          rp.progress = 0;
          this.onRoster(this);
        }
        this.onRemoteDeath(msg);
        break;
      }
      case 'clear': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.progress = 100;
          rs.bubble = msg.place ? `#${msg.place} 🏁 ${msg.time}s` : `🏁 ${msg.time}s`;
          rs.bubbleTimer = 2.6;
        }
        const previous=this.records.find(r=>r.player_name===msg.name && r.level_id===msg.levelId);
        if(!previous || msg.time<previous.best_time || (msg.time===previous.best_time && msg.deaths<previous.deaths)){
          if(previous)this.records.splice(this.records.indexOf(previous),1);
          this.records.unshift({player_name:msg.name,level_id:msg.levelId,best_time:msg.time,deaths:msg.deaths});
        }
        if (this.records.length > 20) this.records.length = 20;
        this.onRemoteClear(msg);
        break;
      }
      case 'trap': {
        if (this.mode === 'tournament') this.onRemoteTrap(msg);
        break;
      }
      case 'prank_stock':
        this.stock = msg.stock;
        this.onRoster(this);
        break;
      case 'prank_ack':
        this._finishShot(msg);
        break;
      case 'prank': {
        this.onRemotePrank(msg);
        break;
      }
      case 'prank_feed': {
        this.onPrankFeed(msg);
        break;
      }
      case 'chat': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.bubble = msg.text;
          rs.bubbleTimer = 2.8;
        }
        this.chatLog.push({ name: msg.name, color: msg.color, text: msg.text });
        if (this.chatLog.length > 24) this.chatLog.shift();
        this.onChat(msg);
        break;
      }
    }
  }

  _syncRemoteRosterMap() {
    const activeIds = new Set(this.players.map((p) => p.id));
    for (const id of this.remoteStates.keys()) {
      if (!activeIds.has(id)) this.remoteStates.delete(id);
    }
    for (const p of this.players) {
      if (this.you && p.id === this.you.id) continue;
      const rs = this.remoteStates.get(p.id);
      if (rs) {
        if ((this.mode === 'director' && p.isHost) || rs.levelId !== p.levelId || (p.playing===false && rs.alive)) {
          this.remoteStates.delete(p.id);
          continue;
        }
        rs.name = p.name;
        rs.color = p.color;
        rs.levelId = p.levelId;
        if (typeof p.progress === 'number' && !rs.progress) rs.progress = p.progress;
      }
    }
  }

  // Smooth client-side interpolation called every animation frame
  stepInterpolation(dt) {
    const k = 1 - Math.exp(-dt * (this.budget?.slow ? 8 : 13));
    for (const rs of this.remoteStates.values()) {
      rs.x += (rs.targetX - rs.x) * k;
      rs.y += (rs.targetY - rs.y) * k;
      if (rs.bubbleTimer > 0) {
        rs.bubbleTimer = Math.max(0, rs.bubbleTimer - dt);
        if (rs.bubbleTimer === 0) rs.bubble = '';
      }
    }
  }

  sendPosition(engine, force = false) {
    if (!this.isConnected() || !engine?.level || document.hidden || engine.cleared) return;
    const now = performance.now();
    const p = engine.player;
    const lv = engine.level;
    const span = Math.max(30, Math.abs(lv.exit.x - lv.spawn.x));
    const lane=this.mode==='chaos' && !!lv[CIRCUIT];
    const progress = Math.max(0, Math.min(99, Math.round((1 - Math.abs(lv.exit.x - p.x) / span) * 100)));
    const resetDrop = progress === 0 && this._lastSentProgress > 0;
    const mustForce = force || resetDrop;
    const elapsed = now - this.lastPosSentAt;
    const burst = Math.abs(p.vx || 0)>235 || Math.abs(p.vy || 0)>30 || p.facing !== this.lastFacing;
    const interval = this.budget?.slow ? 500 : lane ? 300 : burst ? 125 : 200;
    if (!mustForce && (elapsed < interval || !p.alive)) return;
    const payload = lane ? {t:'pos',levelId:lv.id,alive:p.alive,progress} : {
      t: 'pos',
      levelId: lv.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      facing: p.facing,
      gravDir: engine.gravityDir,
      anim: p.animState,
      alive: p.alive,
      progress
    };
    const key = lane ? lv.id+':'+progress+':'+p.alive : `${payload.levelId}|${payload.x}|${payload.y}|${payload.facing}|${payload.gravDir}|${payload.anim}|${payload.alive}|${Math.floor(progress / 2)}`;
    if (!mustForce && key === this.lastPosPayload && elapsed < (this.budget?.slow ? 10000 : 5000)) return;
    if (mustForce && key === this.lastPosPayload && elapsed < 50 && !resetDrop) return;
    if (key !== this.lastPosPayload) this.lastActivity = Date.now();
    this.lastFacing = p.facing;
    const prevLocalProg = this.you?.progress || 0;
    this.lastPosPayload = key;
    this.lastPosSentAt = now;
    this._lastSentProgress = progress;
    if (this.you) {
      this.you.progress = progress;
      this.you.levelId = lv.id;
      const self = this.players.find((pl) => pl.id === this.you.id);
      if (self) Object.assign(self,{progress,playing:p.alive,levelId:lv.id});
      if (lane || resetDrop || (progress === 0 && prevLocalProg > 0)) {
        this.onRoster(this);
      }
    }
    this._send(payload);
  }

  sendLevelChange(levelId, syncAll = false) {
    if (!this.isConnected()) return;
    if (this.you) this.you.levelId = levelId;
    this._send({ t: 'level', levelId, syncAll: !!syncAll });
  }

  leavePlay() {
    this.lastPosPayload = '';
    if (this.isConnected()) this._send({ t: 'leave_play' });
  }

  sendModeChange(mode) {
    if (!this.isConnected()) return;
    this._send({ t: 'mode', mode });
  }

  chooseCourse(levelId){
    if(this.isConnected()&&this.you?.isHost&&NET_TRACKS[this.mode]?.includes(levelId))
      return this._send({t:'course',levelId});
    return false;
  }

  sendReady(val) {
    if (!this.isConnected()) return false;
    this.ready = !!val;
    return this._send({ t: 'ready', ready: this.ready });
  }

  sendRaceStart(levelId) {
    if (!this.isConnected()) return false;
    return this._send({ t: 'race_start', levelId });
  }

  direct(kind) {
    if (!this.isConnected() || this.mode !== 'director' || !this.you?.isHost ||
        Date.now() < (this.directorReadyAt || 0)) return false;
    return this._send({t:'direct',kind,feedback:true});
  }

  sendTournamentStart(stages = NET_TRACKS.tournament) {
    if (!this.isConnected()) return false;
    return this._send({ t: 'tournament_start', stages });
  }

  sendTournamentNext() {
    if (!this.isConnected()) return false;
    return this._send({ t: 'tournament_next' });
  }

  sendDeath(levelId, cause, x, y) {
    if (!this.isConnected()) return;
    this.lastPosPayload = '';
    if (this.mode === 'tournament') this.tournamentCharges = Math.min(3, this.tournamentCharges + 1);
    this._send({ t: 'death', levelId, cause, ...(this.mode==='chaos'?{}:{x,y}) });
  }

  sendClear(levelId, timeSec, deaths) {
    if (!this.isConnected()) return;
    if (this.mode === 'tournament') this.tournamentCharges = Math.min(3, this.tournamentCharges + 1);
    this._send({ t: 'clear', levelId, time: timeSec, deaths });
  }

  sendTrapTrigger(levelId, trapId) {
    if (!this.isConnected() || this.mode !== 'tournament') return;
    this._send({ t: 'trap', levelId, trapId });
  }

  sendPrank(kind, targetMode = null) {
    if(kind==='spike_parcel'&&this.mode!=='chaos')return false;
    if (!this.isConnected() || !this.canPrankMode() || !MP_PRANKS.includes(kind) || !this.chargesFor(kind)) return false;
    for (const shot of this.pendingShots.values()) {
      if (shot.kind === kind || this.mode === 'tournament') return false;
    }
    const chosen = targetMode || this.prankTarget || 'leader';
    const seq = ++this.shotSeq;
    const payload = { t: 'prank', kind, seq, mode:this.mode, levelId:this.you?.levelId };
    if (chosen === 'leader' || chosen === 'all') payload.targetMode = chosen;
    else payload.targetId = chosen;
    if (!this._send(payload)) return false;
    const timer = setTimeout(() => this._finishShot({seq, reason:'timeout'}), 6000);
    this.pendingShots.set(seq, {kind, mode:this.mode, timer});
    return true;
  }

  sendEmote(text) {
    return this.sendChat(text);
  }

  sendChat(text) {
    if (!this.isConnected()) return false;
    return this._send({ t: 'chat', text });
  }

  getSameLevelPeers(levelId) {
    if(this.mode==='chaos')return [];
    const list = [];
    for (const rs of this.remoteStates.values()) {
      if (rs.levelId === levelId) list.push(rs);
    }
    return list;
  }

  buildInviteUrl(baseHref = '') {
    const cleanBase = String(baseHref || '').split('#')[0];
    const params = new URLSearchParams({
      room: this.roomCode || 'ROOM',
      ws: this.serverUrl || ''
    });
    return `${cleanBase}#${params.toString()}`;
  }
}
