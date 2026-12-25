// V3.1 Lightweight WebSocket Multiplayer Client for Cloudflare Durable Objects
// 10 Hz throttled position relay + smooth client-side interpolation + auto-reconnect
const MP_COLORS = [
  '#38bdf8', '#f43f5e', '#22c55e', '#facc15', '#c084fc',
  '#fb923c', '#2dd4bf', '#f472b6', '#a3e635', '#60a5fa'
];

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
    this.roomLevelId = '1-1';
    this.you = null;
    this.players = [];
    this.records = [];
    this.remoteStates = new Map(); // id -> { x, y, targetX, targetY, facing, gravDir, anim, alive, levelId, name, color, bubble, bubbleTimer }
    this.prankCharges = 1;
    this.latencyMs = null;

    this.lastPosSentAt = 0;
    this.lastPosPayload = '';
    this.manualClose = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.pingTimer = null;

    this.onStatus = opts.onStatus || (() => {});
    this.onRoster = opts.onRoster || (() => {});
    this.onSyncLevel = opts.onSyncLevel || (() => {});
    this.onRemoteDeath = opts.onRemoteDeath || (() => {});
    this.onRemoteClear = opts.onRemoteClear || (() => {});
    this.onRemoteTrap = opts.onRemoteTrap || (() => {});
    this.onRemotePrank = opts.onRemotePrank || (() => {});
    this.onChat = opts.onChat || (() => {});
  }

  isConnected() {
    return this.status === 'connected' && this.ws && this.ws.readyState === 1;
  }

  async testHealth(rawServerUrl) {
    const base = normalizeServerHttpUrl(rawServerUrl);
    if (!base) throw new Error('Missing URL');
    const t0 = performance.now();
    const res = await fetch(`${base}/health`, { method: 'GET' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const ms = Math.round(performance.now() - t0);
    return { ...data, ms, baseUrl: base };
  }

  connect({ serverUrl, roomCode, name, color, mode, levelId }) {
    this.disconnect(true);
    this.manualClose = false;
    this.serverUrl = normalizeServerHttpUrl(serverUrl);
    this.roomCode = String(roomCode || generateRoomCode()).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'ROOM';
    this._connectParams = {
      serverUrl: this.serverUrl,
      roomCode: this.roomCode,
      name: String(name || 'Pipo').trim().slice(0, 16) || 'Pipo',
      color: color || MP_COLORS[0],
      mode: mode === 'coop_ghost' ? 'coop_ghost' : 'chaos',
      levelId: levelId || '1-1'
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
        this.reconnectAttempts = 0;
        this._startPing();
      };
      ws.onmessage = (ev) => this._handleMessage(ev.data);
      ws.onerror = () => {
        if (this.status !== 'connected') this._setStatus('error');
      };
      ws.onclose = () => {
        this._stopPing();
        this.ws = null;
        if (this.manualClose) {
          this._setStatus('disconnected');
        } else {
          this._setStatus('connecting');
          const delay = Math.min(8000, 900 * Math.pow(1.6, this.reconnectAttempts++));
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            if (!this.manualClose && this._connectParams) this._openSocket();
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
    this.remoteStates.clear();
    if (!silent) this._setStatus('disconnected');
    else this.status = 'disconnected';
  }

  _setStatus(next) {
    this.status = next;
    this.onStatus(next, this);
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => {
      this._send({ t: 'ping', ts: Date.now() });
    }, 20000);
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
      return true;
    } catch {
      return false;
    }
  }

  _handleMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.t) {
      case 'pong': {
        if (msg.ts) this.latencyMs = Math.max(1, Date.now() - Number(msg.ts));
        break;
      }
      case 'welcome': {
        this.you = msg.you;
        this.roomCode = msg.roomCode || this.roomCode;
        this.mode = msg.mode || this.mode;
        this.roomLevelId = msg.levelId || this.roomLevelId;
        this.players = msg.players || [];
        this.records = msg.records || [];
        this.prankCharges = 1;
        this._syncRemoteRosterMap();
        this._setStatus('connected');
        this.onRoster(this);
        break;
      }
      case 'roster': {
        this.mode = msg.mode || this.mode;
        this.roomLevelId = msg.levelId || this.roomLevelId;
        this.players = msg.players || [];
        if (this.you) {
          const self = this.players.find((p) => p.id === this.you.id);
          if (self) this.you.isHost = !!self.isHost;
        }
        this._syncRemoteRosterMap();
        this.onRoster(this);
        break;
      }
      case 'pos': {
        if (this.you && msg.id === this.you.id) return;
        const prev = this.remoteStates.get(msg.id);
        if (prev) {
          prev.targetX = msg.x;
          prev.targetY = msg.y;
          prev.facing = msg.facing;
          prev.gravDir = msg.gravDir;
          prev.anim = msg.anim;
          prev.alive = msg.alive;
          prev.levelId = msg.levelId;
          prev.name = msg.name;
          prev.color = msg.color;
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
            bubble: '',
            bubbleTimer: 0
          });
        }
        break;
      }
      case 'sync_level': {
        this.roomLevelId = msg.levelId;
        this.onSyncLevel(msg.levelId, msg.by);
        break;
      }
      case 'mode': {
        this.mode = msg.mode;
        this.onRoster(this);
        break;
      }
      case 'death': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.alive = false;
          rs.bubble = '💀';
          rs.bubbleTimer = 1.6;
        }
        this.onRemoteDeath(msg);
        break;
      }
      case 'clear': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.bubble = `🏁 ${msg.time}s`;
          rs.bubbleTimer = 2.4;
        }
        this.records.unshift({
          player_name: msg.name,
          level_id: msg.levelId,
          best_time: msg.time,
          deaths: msg.deaths
        });
        if (this.records.length > 20) this.records.length = 20;
        this.onRemoteClear(msg);
        break;
      }
      case 'trap': {
        this.onRemoteTrap(msg);
        break;
      }
      case 'prank': {
        this.onRemotePrank(msg);
        break;
      }
      case 'chat': {
        const rs = this.remoteStates.get(msg.id);
        if (rs) {
          rs.bubble = msg.text;
          rs.bubbleTimer = 2.8;
        }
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
        rs.name = p.name;
        rs.color = p.color;
        rs.levelId = p.levelId;
      }
    }
  }

  // Smooth client-side interpolation called every animation frame
  stepInterpolation(dt) {
    const k = Math.min(1, dt * 16);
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
    if (!this.isConnected() || !engine?.level) return;
    const now = performance.now();
    if (!force && now - this.lastPosSentAt < 95) return; // ~10 Hz throttle
    const p = engine.player;
    const payload = {
      t: 'pos',
      levelId: engine.level.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      facing: p.facing,
      gravDir: engine.gravityDir,
      anim: p.animState,
      alive: p.alive
    };
    const key = `${payload.levelId}|${payload.x}|${payload.y}|${payload.facing}|${payload.gravDir}|${payload.anim}|${payload.alive}`;
    if (!force && key === this.lastPosPayload && now - this.lastPosSentAt < 800) return;
    this.lastPosPayload = key;
    this.lastPosSentAt = now;
    this._send(payload);
  }

  sendLevelChange(levelId, syncAll = false) {
    if (!this.isConnected()) return;
    this._send({ t: 'level', levelId, syncAll: !!syncAll });
  }

  sendModeChange(mode) {
    if (!this.isConnected()) return;
    this._send({ t: 'mode', mode });
  }

  sendDeath(levelId, cause, x, y) {
    if (!this.isConnected()) return;
    this.prankCharges = Math.min(3, this.prankCharges + 1);
    this._send({ t: 'death', levelId, cause, x, y });
  }

  sendClear(levelId, timeSec, deaths) {
    if (!this.isConnected()) return;
    this.prankCharges = Math.min(3, this.prankCharges + 1);
    this._send({ t: 'clear', levelId, time: timeSec, deaths });
  }

  sendTrapTrigger(levelId, trapId) {
    if (!this.isConnected() || this.mode !== 'chaos') return;
    this._send({ t: 'trap', levelId, trapId });
  }

  sendPrank(kind, targetId = null) {
    if (!this.isConnected() || this.mode !== 'chaos' || this.prankCharges <= 0) return false;
    if (this._send({ t: 'prank', kind, targetId })) {
      this.prankCharges -= 1;
      return true;
    }
    return false;
  }

  sendChat(text) {
    if (!this.isConnected()) return false;
    return this._send({ t: 'chat', text });
  }

  getSameLevelPeers(levelId) {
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
