import { DurableObject } from 'cloudflare:workers';

const MAX_ROOM_PLAYERS = 10;
const VALID_MODES = new Set(['coop_ghost', 'chaos']);
const VALID_PRANKS = new Set(['fake_countdown', 'fake_death', 'hud_scramble', 'missile']);
const PLAYER_COLORS = [
  '#38bdf8', '#f43f5e', '#22c55e', '#facc15', '#c084fc',
  '#fb923c', '#2dd4bf', '#f472b6', '#a3e635', '#60a5fa'
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function sanitizeCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
}

function sanitizeName(raw) {
  const s = String(raw || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 16);
  return s || 'Pipo';
}

export class TrustRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS room_clears (
        player_name TEXT NOT NULL,
        level_id TEXT NOT NULL,
        best_time REAL NOT NULL,
        deaths INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (player_name, level_id)
      );
      CREATE TABLE IF NOT EXISTS room_meta (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
    `);
  }

  _getMeta(key, fallback) {
    const rows = this.sql.exec('SELECT v FROM room_meta WHERE k = ?', key).toArray();
    return rows.length ? rows[0].v : fallback;
  }

  _setMeta(key, val) {
    this.sql.exec(
      'INSERT INTO room_meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      key,
      String(val)
    );
  }

  _getPlayersSnapshot() {
    const sockets = this.ctx.getWebSockets();
    const list = [];
    for (const ws of sockets) {
      const att = ws.deserializeAttachment();
      if (att && att.id) {
        list.push({
          id: att.id,
          name: att.name,
          color: att.color,
          isHost: !!att.isHost,
          levelId: att.levelId || '1-1',
          deaths: att.deaths || 0,
          clears: att.clears || 0
        });
      }
    }
    return list;
  }

  _broadcast(payload, exceptWs = null) {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exceptWs) continue;
      try {
        ws.send(raw);
      } catch {
        // Stale socket cleaned up on close/error
      }
    }
  }

  _broadcastRoster() {
    const mode = this._getMeta('mode', 'chaos');
    const levelId = this._getMeta('levelId', '1-1');
    const players = this._getPlayersSnapshot();
    // Ensure at least one connected socket is host
    if (players.length > 0 && !players.some((p) => p.isHost)) {
      const firstWs = this.ctx.getWebSockets()[0];
      const att = firstWs?.deserializeAttachment();
      if (att) {
        att.isHost = true;
        firstWs.serializeAttachment(att);
        players[0].isHost = true;
      }
    }
    this._broadcast({ t: 'roster', mode, levelId, players });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(
        JSON.stringify({ ok: true, players: this._getPlayersSnapshot().length }),
        { headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
      );
    }

    const existing = this.ctx.getWebSockets();
    if (existing.length >= MAX_ROOM_PLAYERS) {
      return new Response('Room full (max 10 players)', { status: 429, headers: CORS_HEADERS });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const reqName = sanitizeName(url.searchParams.get('name'));
    const reqColor = url.searchParams.get('color');
    const reqMode = url.searchParams.get('mode');
    const reqLevel = url.searchParams.get('level') || '1-1';
    const roomCode = sanitizeCode(url.searchParams.get('code') || 'ROOM');

    const isFirst = existing.length === 0;
    if (isFirst) {
      if (VALID_MODES.has(reqMode)) this._setMeta('mode', reqMode);
      this._setMeta('levelId', reqLevel);
    }

    const playerId = 'p_' + Math.random().toString(36).slice(2, 9);
    const color = /^#[0-9a-fA-F]{6}$/.test(reqColor || '')
      ? reqColor
      : PLAYER_COLORS[existing.length % PLAYER_COLORS.length];

    const meta = {
      id: playerId,
      name: reqName,
      color,
      isHost: isFirst,
      levelId: reqLevel,
      deaths: 0,
      clears: 0,
      lastPrankAt: 0
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(meta);

    const topRecords = this.sql
      .exec('SELECT player_name, level_id, best_time, deaths FROM room_clears ORDER BY updated_at DESC LIMIT 20')
      .toArray();

    server.send(
      JSON.stringify({
        t: 'welcome',
        you: meta,
        roomCode,
        mode: this._getMeta('mode', 'chaos'),
        levelId: this._getMeta('levelId', '1-1'),
        players: this._getPlayersSnapshot(),
        records: topRecords
      })
    );

    this._broadcastRoster();

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > 4096) return;
    let msg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    const meta = ws.deserializeAttachment();
    if (!meta || !meta.id) return;

    switch (msg.t) {
      case 'ping': {
        ws.send(JSON.stringify({ t: 'pong', ts: msg.ts || Date.now() }));
        break;
      }
      case 'pos': {
        // High-frequency 10Hz state relay: memory-only, zero SQLite writes!
        if (msg.levelId && msg.levelId !== meta.levelId) {
          meta.levelId = String(msg.levelId).slice(0, 24);
          ws.serializeAttachment(meta);
        }
        this._broadcast(
          {
            t: 'pos',
            id: meta.id,
            name: meta.name,
            color: meta.color,
            levelId: meta.levelId,
            x: Math.round(Number(msg.x) || 0),
            y: Math.round(Number(msg.y) || 0),
            facing: msg.facing === -1 ? -1 : 1,
            gravDir: msg.gravDir === -1 ? -1 : 1,
            anim: String(msg.anim || 'idle').slice(0, 12),
            alive: msg.alive !== false
          },
          ws
        );
        break;
      }
      case 'level': {
        const nextLv = String(msg.levelId || '1-1').slice(0, 24);
        meta.levelId = nextLv;
        ws.serializeAttachment(meta);
        if (meta.isHost && msg.syncAll) {
          this._setMeta('levelId', nextLv);
          this._broadcast({ t: 'sync_level', levelId: nextLv, by: meta.name }, ws);
        }
        this._broadcastRoster();
        break;
      }
      case 'mode': {
        if (!meta.isHost || !VALID_MODES.has(msg.mode)) return;
        this._setMeta('mode', msg.mode);
        this._broadcast({ t: 'mode', mode: msg.mode, by: meta.name });
        this._broadcastRoster();
        break;
      }
      case 'death': {
        meta.deaths = (meta.deaths || 0) + 1;
        ws.serializeAttachment(meta);
        this._broadcast({
          t: 'death',
          id: meta.id,
          name: meta.name,
          color: meta.color,
          levelId: meta.levelId,
          cause: String(msg.cause || 'generic').slice(0, 20),
          x: Math.round(Number(msg.x) || 0),
          y: Math.round(Number(msg.y) || 0)
        });
        this._broadcastRoster();
        break;
      }
      case 'clear': {
        meta.clears = (meta.clears || 0) + 1;
        ws.serializeAttachment(meta);
        const lvId = String(msg.levelId || meta.levelId).slice(0, 24);
        const timeSec = Math.max(0.01, Math.min(99999, Number(msg.time) || 99));
        const deaths = Math.max(0, Math.floor(Number(msg.deaths) || 0));
        this.sql.exec(
          `INSERT INTO room_clears (player_name, level_id, best_time, deaths, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(player_name, level_id) DO UPDATE SET
             best_time = MIN(room_clears.best_time, excluded.best_time),
             deaths = MIN(room_clears.deaths, excluded.deaths),
             updated_at = excluded.updated_at`,
          meta.name,
          lvId,
          timeSec,
          deaths,
          Date.now()
        );
        this._broadcast({
          t: 'clear',
          id: meta.id,
          name: meta.name,
          color: meta.color,
          levelId: lvId,
          time: Number(timeSec.toFixed(2)),
          deaths
        });
        this._broadcastRoster();
        break;
      }
      case 'trap': {
        if (this._getMeta('mode', 'chaos') !== 'chaos') return;
        const trapId = String(msg.trapId || '').slice(0, 32);
        const lvId = String(msg.levelId || meta.levelId).slice(0, 24);
        if (!trapId) return;
        this._broadcast({ t: 'trap', byId: meta.id, byName: meta.name, levelId: lvId, trapId }, ws);
        break;
      }
      case 'prank': {
        if (this._getMeta('mode', 'chaos') !== 'chaos') return;
        const kind = String(msg.kind || '');
        if (!VALID_PRANKS.has(kind)) return;
        const now = Date.now();
        if (now - (meta.lastPrankAt || 0) < 1500) return;
        meta.lastPrankAt = now;
        ws.serializeAttachment(meta);
        const targetId = msg.targetId ? String(msg.targetId) : null;
        for (const peer of this.ctx.getWebSockets()) {
          if (peer === ws) continue;
          const pMeta = peer.deserializeAttachment();
          if (!pMeta) continue;
          if (!targetId || pMeta.id === targetId) {
            try {
              peer.send(JSON.stringify({ t: 'prank', kind, fromName: meta.name, fromColor: meta.color }));
            } catch {}
          }
        }
        break;
      }
      case 'chat': {
        const text = String(msg.text || '').replace(/[\r\n<>]/g, '').trim().slice(0, 48);
        if (!text) return;
        this._broadcast({ t: 'chat', id: meta.id, name: meta.name, color: meta.color, text });
        break;
      }
    }
  }

  webSocketClose(ws) {
    try {
      ws.close();
    } catch {}
    this._broadcastRoster();
  }

  webSocketError(ws) {
    try {
      ws.close();
    } catch {}
    this._broadcastRoster();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({ ok: true, service: 'trust-nothing-mp', version: '3.1.0', freeTier: 'SQLite-DO-Hibernation' }),
        { headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
      );
    }

    const m = url.pathname.match(/^\/room\/([A-Za-z0-9_-]{2,12})$/);
    if (m) {
      const code = sanitizeCode(m[1]);
      const id = env.ROOMS.idFromName(code);
      const stub = env.ROOMS.get(id);
      const nextUrl = new URL(request.url);
      nextUrl.searchParams.set('code', code);
      return stub.fetch(new Request(nextUrl.toString(), request));
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS }
    });
  }
};
