import { DurableObject } from 'cloudflare:workers';
import { NET_TRACKS, netTrack } from './tracks.js';
import {
  HTTP_LIMIT,
  HTTP_WINDOW_MS,
  ROOM_LIMIT,
  ROOM_WINDOW_MS,
  MAX_CONNS_PER_IP,
  parseAllowedOrigins,
  isOriginAllowed,
  buildCorsHeaders,
  getClientIp,
  createSlidingWindowLimiter,
  checkSocketMessageRate
} from './security.js';

const MAX_ROOM_PLAYERS = 10;
// One internal ledger per deployment, not one allowance per room. Credits are
// conservative planning units, not a Cloudflare Analytics counter.
const DAY_MS = 86400000;
const DAILY_UNITS = 70000;
const LEDGER_ID = 'internal:daily-v1';
function allocate(previous, day, initial) {
  const spent = previous?.day === day ? previous.spent : 0;
  // Prepay 25 requests on join, then 100 per refill. Include per-IP lookup,
  // room admission, ledger call and a storage allowance. Never refund disconnects.
  const units = initial ? 25 : 100;
  const next = spent + units + (initial ? 10 : 4);
  if (next > DAILY_UNITS) return null;
  return { day, spent: next, limit: DAILY_UNITS, credits: units * 20, slow: next >= DAILY_UNITS * 0.8 };
}

function messageCost(type) {
  if (type === 'tournament_start' || type === 'tournament_next') return 240;
  if (['clear','race_start','mode'].includes(type)) return 140;
  if (['direct','level','course'].includes(type)) return 60;
  return 1;
}
const VALID_MODES = new Set(['coop_ghost', 'chaos', 'shared_fate', 'tournament','director']);
const VALID_PRANKS = new Set(['fake_countdown', 'fake_death', 'hud_scramble', 'missile', 'reverse_brief', 'ice_feet','spike_parcel']);
function refillPranks(ws, meta) {
  for (const kind of VALID_PRANKS) meta.stock[kind] = Math.min(3, meta.stock[kind] + 1);
  ws.send(JSON.stringify({ t: 'prank_stock', stock: meta.stock }));
}
const PLAYER_COLORS = [
  '#38bdf8', '#f43f5e', '#22c55e', '#facc15', '#c084fc',
  '#fb923c', '#2dd4bf', '#f472b6', '#a3e635', '#60a5fa'
];

const isolateLimiter = createSlidingWindowLimiter();

async function enforceRateLimit(env, binding, clientIp, bucket, limit, windowMs) {
  const bucketKey = `${bucket}:${clientIp}`;
  const mem = isolateLimiter.check(bucketKey, limit, windowMs);
  if (!mem.allowed) {
    return { allowed: false, retryAfterSec: mem.retryAfterSec };
  }
  if (binding && typeof binding.limit === 'function') {
    const { success } = await binding.limit({ key: bucketKey });
    if (!success) {
      const retryAfterSec = Math.max(1, Math.ceil(windowMs / 1000));
      isolateLimiter.setBlockedUntil(bucketKey, Date.now() + retryAfterSec * 1000);
      return { allowed: false, retryAfterSec };
    }
  }
  if (env?.ROOMS?.idFromName && clientIp && clientIp !== 'unknown') {
    try {
      const rlId = env.ROOMS.idFromName(`rl:${clientIp}`);
      const rlStub = env.ROOMS.get(rlId);
      const rlUrl = `https://rl.internal/__rl?bucket=${encodeURIComponent(bucket)}&limit=${limit}&windowMs=${windowMs}`;
      const rlRes = await rlStub.fetch(rlUrl);
      if (rlRes.ok) {
        const data = await rlRes.json();
        if (data && data.allowed === false) {
          const retryAfterSec = Math.max(1, Number(data.retryAfterSec) || Math.ceil(windowMs / 1000));
          isolateLimiter.setBlockedUntil(bucketKey, Date.now() + retryAfterSec * 1000);
          return { allowed: false, retryAfterSec };
        }
      }
    } catch {
      // Fail open on transient DO RPC hiccup; isolate + native bindings remain active
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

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
    this.env = env;
    this.sql = ctx.storage.sql;
    this.lastWipeAt = 0;
    this.msgRates = new WeakMap();
    this.ipLimiter = createSlidingWindowLimiter({ maxKeys: 16 });
    this._dbReady = false;
  }

  _initRoomDb() {
    if (this._dbReady) return;
    this._dbReady = true;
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
      'INSERT INTO room_meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v WHERE room_meta.v <> excluded.v',
      key,
      String(val)
    );
  }

  _getTourney() {
    const raw = this._getMeta('tourney', '');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.stages) ? parsed : null;
    } catch {
      return null;
    }
  }

  _getActiveSockets(excludeWs = null) {
    return this.ctx.getWebSockets().filter((ws) => {
      if (excludeWs && ws === excludeWs) return false;
      if (typeof ws.readyState === 'number' && (ws.readyState === 2 || ws.readyState === 3)) return false;
      return true;
    });
  }

  _getPlayersSnapshot(excludeWs = null) {
    const sockets = this._getActiveSockets(excludeWs);
    const list = [];
    for (const ws of sockets) {
      let att = null;
      try { att = ws.deserializeAttachment(); } catch {}
      if (att && att.id) {
        list.push({
          id: att.id,
          name: att.name,
          color: att.color,
          isHost: !!att.isHost,
          levelId: att.levelId,
          deaths: att.deaths || 0,
          clears: att.clears || 0,
          ready: !!att.ready,
          playing: !!att.playing,
          progress: att.progress || 0,
          place: att.progress===100 ? att.place : undefined,
          score: att.score || 0,
          blame: att.blame || 0
        });
      }
    }
    return list;
  }

  _broadcast(payload, exceptWs = null) {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    for (const ws of this._getActiveSockets(exceptWs)) {
      try {
        ws.send(raw);
      } catch {
        // Stale socket cleaned up on close/error
      }
    }
  }

  _broadcastRoster(excludeWs = null) {
    const mode = this._getMeta('mode', 'chaos');
    const levelId = this._getMeta('levelId', netTrack(mode));
    const tourney = this._getTourney();
    const activeSockets = this._getActiveSockets(excludeWs);
    const players = this._getPlayersSnapshot(excludeWs);
    // Ensure at least one active connected socket is host
    if (players.length > 0 && !players.some((p) => p.isHost) && activeSockets.length > 0) {
      const firstWs = activeSockets[0];
      let att = null;
      try { att = firstWs?.deserializeAttachment(); } catch {}
      if (att) {
        att.isHost = true;
        try { firstWs.serializeAttachment(att); } catch {}
        const match = players.find((p) => p.id === att.id);
        if (match) match.isHost = true;
        else players[0].isHost = true;
      }
    }
    this._broadcast({ t: 'roster', mode, levelId, tourney, players }, excludeWs);
  }

  async _reserve(initial) {
    try {
      const ledger = this.env.ROOMS.get(this.env.ROOMS.idFromName(LEDGER_ID));
      const res = await ledger.fetch('https://quota.internal/' + (initial ? 'join' : 'renew'));
      if (!res.ok) return null;
      const grant = await res.json();
      return grant?.day === Math.floor(Date.now()/DAY_MS) && grant.credits > 0 ? grant : null;
    } catch {
      return null;
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname === 'quota.internal' && (url.pathname === '/join' || url.pathname === '/renew')) {
      this._initRoomDb();
      // Synchronous SQLite calls, no await between the read and the reservation.
      const prior = JSON.parse(this._getMeta('daily','null'));
      const grant = allocate(prior, Math.floor(Date.now()/DAY_MS), url.pathname === '/join');
      if (!grant) return new Response(null,{status:429});
      this._setMeta('daily',JSON.stringify({day:grant.day,spent:grant.spent}));
      return Response.json(grant);
    }
    if (url.hostname === 'rl.internal' && url.pathname === '/__rl') {
      const rawBucket = url.searchParams.get('bucket');
      const bucket = rawBucket === 'room' ? 'room' : 'http';
      const limit = Math.max(1, Math.min(1000, Math.floor(Number(url.searchParams.get('limit')) || HTTP_LIMIT)));
      const windowMs = Math.max(1000, Math.min(3600_000, Math.floor(Number(url.searchParams.get('windowMs')) || HTTP_WINDOW_MS)));
      const res = this.ipLimiter.check(bucket, limit, windowMs);
      return new Response(JSON.stringify(res), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    this._initRoomDb();
    const allowedOrigins = parseAllowedOrigins(this.env?.ALLOWED_ORIGINS);
    const origin = request.headers.get('Origin') || '';
    const corsHeaders = buildCorsHeaders(origin, allowedOrigins);
    if (request.method === 'OPTIONS') {
      if (!isOriginAllowed(origin, allowedOrigins)) {
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response(
        JSON.stringify({ ok: true, players: this._getPlayersSnapshot().length }),
        { headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const existing = this._getActiveSockets();
    if (existing.length >= MAX_ROOM_PLAYERS) {
      return new Response('Room full (max 10 players)', { status: 429, headers: corsHeaders });
    }

    const clientIp = getClientIp(request);
    if (clientIp && clientIp !== 'unknown') {
      let sameIpCount = 0;
      for (const s of existing) {
        try {
          const att = s.deserializeAttachment();
          if (att?.ip === clientIp) sameIpCount++;
        } catch {}
      }
      if (sameIpCount >= MAX_CONNS_PER_IP) {
        return new Response(JSON.stringify({ error: 'Too many connections from this IP' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
    }

    const grant = await this._reserve(true);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (!grant) {
      server.accept();
      server.close(4008,'Multiplayer budget unavailable');
      return new Response(null,{status:101, webSocket:client});
    }
    // Admission can overlap while awaiting the ledger.
    const current = this._getActiveSockets();
    if (current.length >= MAX_ROOM_PLAYERS || (clientIp && clientIp !== 'unknown' &&
        current.filter(s=>s.deserializeAttachment()?.ip===clientIp).length >= MAX_CONNS_PER_IP)) {
      return new Response('Room capacity reached',{status:429,headers:corsHeaders});
    }

    const reqName = sanitizeName(url.searchParams.get('name'));
    const reqColor = url.searchParams.get('color');
    const reqMode = url.searchParams.get('mode');
    const reqLevel = url.searchParams.get('level');
    const roomCode = sanitizeCode(url.searchParams.get('code') || 'ROOM');

    const isFirst = current.length === 0;
    if (isFirst) {
      this._setMeta('tourney','');
      this._setMeta('round_finishers','');
      this._setMeta('directorReady','0');
      const mode=VALID_MODES.has(reqMode)?reqMode:'chaos';
      this._setMeta('mode',mode);
      this._setMeta('levelId',netTrack(mode,reqLevel));
    }

    const playerId = 'p_' + Math.random().toString(36).slice(2, 9);
    const color = /^#[0-9a-fA-F]{6}$/.test(reqColor || '')
      ? reqColor
      : PLAYER_COLORS[current.length % PLAYER_COLORS.length];

    const meta = {
      id: playerId,
      name: reqName,
      color,
      isHost: isFirst,
      levelId: this._getMeta('levelId','NET-C1'),
      deaths: 0,
      clears: 0,
      ready: false,
      progress: 0,
      score: 0,
      blame: 0,
      lastPrankAt: 0,
      playing: false,
      stock: Object.fromEntries([...VALID_PRANKS].map(kind => [kind, 1])),
      lastShot: {},
      ip: clientIp
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({...meta,grant});

    const topRecords = this.sql
      .exec('SELECT player_name, level_id, best_time, deaths FROM room_clears ORDER BY updated_at DESC LIMIT 20')
      .toArray();

    const { ip: _omitIp, ...publicYou } = meta;
    server.send(
      JSON.stringify({
        t: 'welcome',
        you: publicYou,
        roomCode,
        mode: this._getMeta('mode', 'chaos'),
        levelId: meta.levelId,
        circuit: 5,
        tourney: this._getTourney(),
        players: this._getPlayersSnapshot(),
        budget: {spent:grant.spent,limit:grant.limit,slow:grant.slow,day:grant.day},
        records: topRecords
      })
    );

    this._broadcastRoster();

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    this._initRoomDb();
    const meta = ws.deserializeAttachment();
    if (!meta || ws.readyState !== 1) return;
    let msg;
    if (typeof message === 'string' && message.length <= 4096) {
      try { msg = JSON.parse(message); } catch {}
    }
    const type = msg?.t;
    const cost = messageCost(type);
    const apply = grant => {
      if (ws.readyState !== 1) return;
      if (!grant) { ws.close(4008,'Multiplayer budget unavailable'); return; }
      grant.credits -= cost;
      meta.grant = grant;
      ws.serializeAttachment(meta);
      if (typeof type === 'string') this._dispatch(ws,msg,meta);
    };
    if (meta.grant?.day === Math.floor(Date.now()/DAY_MS) && meta.grant.credits >= cost) {
      return apply(meta.grant);
    }
    // Serialize only the infrequent refill, not ordinary gameplay messages.
    return this.ctx.blockConcurrencyWhile(async () => {
      const grant = await this._reserve(false);
      if (grant && ws.readyState === 1) {
        const {spent,limit,slow,day} = grant;
        try { ws.send(JSON.stringify({t:'budget',budget:{spent,limit,slow,day}})); } catch { return; }
      }
      apply(grant);
    });
  }

  _dispatch(ws, msg, meta) {
    if (!meta || !meta.id) return;
    // The server owns stage selection. A delayed position must not move a
    // runner to a previous round or to a solo map. No SQL on the position path.
    if (['pos','death','clear','level','trap'].includes(msg.t) && msg.levelId && msg.levelId!==meta.levelId) return;

    let rateState = this.msgRates.get(ws);
    if (!rateState) {
      rateState = { winStart: 0, count: 0, lastChatAt: 0, lastEmoteAt: 0, lastClearAt: 0 };
      this.msgRates.set(ws, rateState);
    }
    const verdict = checkSocketMessageRate(rateState, msg.t);
    if (verdict === 'close') {
      try { ws.close(1008, 'Rate limit exceeded'); } catch {}
      return;
    }
    if (verdict === 'drop') {
      if (msg.t === 'prank' && Number.isSafeInteger(msg.seq)) {
        ws.send(JSON.stringify({t:'prank_ack',seq:msg.seq,reason:'busy',stock:meta.stock}));
      }
      return;
    }

    switch (msg.t) {
      case 'ping': {
        ws.send(JSON.stringify({ t: 'pong', ts: msg.ts || Date.now() }));
        break;
      }
      case 'pos': {
        // High-frequency 10Hz state relay: memory-only, zero SQLite writes!
        const nextProg = Math.max(0, Math.min(99, Math.round(Number(msg.progress) || 0)));
        let changed = meta.playing !== (msg.alive !== false);
        meta.playing = msg.alive !== false;
        if (nextProg !== meta.progress) {
          meta.progress = nextProg;
          changed = true;
        }
        if (changed) ws.serializeAttachment(meta);
        if(NET_TRACKS.chaos.includes(meta.levelId)){
          if(changed)this._broadcast({t:'lane',id:meta.id,levelId:meta.levelId,progress:nextProg,alive:meta.playing},ws);
          break;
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
            alive: msg.alive !== false,
            progress: nextProg
          },
          ws
        );
        break;
      }
      case 'leave_play': {
        if (!meta.playing) return;
        meta.playing = false;
        ws.serializeAttachment(meta);
        this._broadcastRoster();
        break;
      }
      case 'ready': {
        meta.ready = !!msg.ready;
        ws.serializeAttachment(meta);
        this._broadcastRoster();
        break;
      }
      case 'level': {
        const nextLv = meta.levelId;
        meta.levelId = nextLv;
        meta.progress = 0;
        ws.serializeAttachment(meta);
        if (meta.isHost && msg.syncAll) {
          this._setMeta('levelId', nextLv);
          this._broadcast({ t: 'sync_level', levelId: nextLv, by: meta.name }, ws);
        }
        this._broadcastRoster();
        break;
      }
      case 'course':
      case 'mode': {
        if (!meta.isHost) return;
        const mode=msg.t==='mode'?msg.mode:this._getMeta('mode','chaos');
        if(!VALID_MODES.has(mode) || (msg.t==='course' && (mode==='tournament'||!NET_TRACKS[mode].includes(msg.levelId))))return;
        const levelId=netTrack(mode,msg.levelId);
        this._setMeta('tourney','');
        this._setMeta('round_finishers','');
        this._setMeta('directorReady','0');
        this._setMeta('mode',mode);
        this._setMeta('levelId',levelId);
        for(const peer of this._getActiveSockets()){
          const m=peer.deserializeAttachment();
          Object.assign(m,{levelId,progress:0,playing:false,ready:false});
          peer.serializeAttachment(m);
        }
        this._broadcast({ t:'mode',mode,levelId,by:meta.name });
        this._broadcastRoster();
        break;
      }
      case 'race_start': {
        if (!meta.isHost) return;
        if (this._getMeta('mode','chaos') === 'tournament') return;
        const directing = this._getMeta('mode', 'chaos') === 'director';
        if (directing) this._setMeta('directorReady',String(Date.now()+4000));
        const lvId = netTrack(this._getMeta('mode','chaos'),msg.levelId || meta.levelId);
        this._setMeta('levelId', lvId);
        this._setMeta('round_finishers', JSON.stringify({ levelId: lvId, ids: [] }));
        for (const s of this.ctx.getWebSockets()) {
          const m = s.deserializeAttachment();
          if (m) {
            m.ready = false;
            m.playing = false;
            m.progress = 0;
            m.levelId = lvId;
            s.serializeAttachment(m);
          }
        }
        // Publish the reset first; otherwise the stale lobby snapshot overwrites
        // each client's initial progress until the next position change.
        this._broadcastRoster();
        this._broadcast({ t: 'race_start', levelId: lvId, countdownMs: 3000, by: meta.name }, directing ? ws : undefined);
        break;
      }
      case 'tournament_start': {
        if (!meta.isHost || this._getMeta('mode','chaos') !== 'tournament' || this._getTourney()?.active) return;
        const rawStages = Array.isArray(msg.stages) ? msg.stages : [];
        const stages = rawStages.filter(id=>NET_TRACKS.tournament.includes(id)).slice(0,3);
        const finalStages = new Set(stages).size===3 ? stages : NET_TRACKS.tournament;
        const tourney = { active: true, stages: finalStages, idx: 0 };
        this._setMeta('mode', 'tournament');
        this._setMeta('tourney', JSON.stringify(tourney));
        this._setMeta('levelId', finalStages[0]);
        this._setMeta('round_finishers', JSON.stringify({ levelId: finalStages[0], ids: [] }));
        for (const s of this.ctx.getWebSockets()) {
          const m = s.deserializeAttachment();
          if (m) {
            m.ready = false;
            m.progress = 0;
            m.deaths = 0;
            if (this.msgRates.has(s)) this.msgRates.get(s).lastClearAt = 0;
            m.score = 0;
            m.playing = false;
            m.lastPrankAt = 0;
            m.blame = 0;
            m.levelId = finalStages[0];
            s.serializeAttachment(m);
          }
        }
        this._broadcast({ t: 'tournament_start', stages: finalStages, idx: 0, levelId: finalStages[0], by: meta.name });
        this._broadcastRoster();
        this._broadcast({ t: 'race_start', levelId: finalStages[0], countdownMs: 3000, by: meta.name });
        break;
      }
      case 'tournament_next': {
        if (!meta.isHost || this._getMeta('mode','chaos') !== 'tournament') return;
        const tourney = this._getTourney();
        if (!tourney || !tourney.active) return;
        const nextIdx = (tourney.idx || 0) + 1;
        if (nextIdx >= tourney.stages.length) {
          tourney.active = false;
          this._setMeta('tourney', JSON.stringify(tourney));
          const standings = this._getPlayersSnapshot().sort(
            (a, b) => (b.score - a.score) || (a.deaths - b.deaths)
          );
          this._broadcast({ t: 'tournament_end', standings });
          this._broadcastRoster();
          return;
        }
        tourney.idx = nextIdx;
        const nextLv = tourney.stages[nextIdx];
        this._setMeta('tourney', JSON.stringify(tourney));
        this._setMeta('levelId', nextLv);
        this._setMeta('round_finishers', JSON.stringify({ levelId: nextLv, ids: [] }));
        for (const s of this.ctx.getWebSockets()) {
          const m = s.deserializeAttachment();
          if (m) {
            m.progress = 0;
            m.levelId = nextLv;
            if (this.msgRates.has(s)) this.msgRates.get(s).lastClearAt = 0;
            m.playing = false;
            m.lastPrankAt = 0;
            s.serializeAttachment(m);
          }
        }
        this._broadcast({ t: 'tournament_start', stages: tourney.stages, idx: nextIdx, levelId: nextLv, by: meta.name });
        this._broadcastRoster();
        this._broadcast({ t: 'race_start', levelId: nextLv, countdownMs: 3000, by: meta.name });
        break;
      }
      case 'death': {
        const cause = String(msg.cause || 'generic').slice(0, 20);
        const wasPlaying = meta.playing;
        meta.deaths = (meta.deaths || 0) + 1;
        meta.progress = 0;
        const mode = this._getMeta('mode', 'chaos');
        meta.playing = false;
        if (mode === 'chaos') refillPranks(ws, meta);
        let shouldWipe = false;
        if (mode === 'shared_fate' && cause !== 'team_wipe' && wasPlaying) {
          meta.blame = (meta.blame || 0) + 1;
          shouldWipe = true;
        }
        ws.serializeAttachment(meta);
        this._broadcast({
          t: 'death',
          id: meta.id,
          name: meta.name,
          color: meta.color,
          levelId: meta.levelId,
          cause,
          ...(mode==='chaos'?{}:{x:Math.round(Number(msg.x)||0),y:Math.round(Number(msg.y)||0)})
        });
        if (shouldWipe) {
          const affected = [];
          for (const s of this._getActiveSockets()) {
            try {
              const m = s.deserializeAttachment();
              if (m?.playing && m.levelId === meta.levelId) {
                affected.push(m.id);
                m.playing = false;
                m.progress = 0;
                s.serializeAttachment(m);
              }
            } catch {}
          }
          this._broadcast({
            t: 'team_wipe',
            affected,
            byId: meta.id,
            byName: meta.name,
            levelId: meta.levelId,
            cause
          });
        }
        this._broadcastRoster();
        break;
      }
      case 'clear': {
        const roomMode = this._getMeta('mode','chaos');
        if (roomMode === 'director' && meta.isHost) return;
        meta.playing = false;
        if (roomMode === 'chaos') refillPranks(ws, meta);
        meta.clears = (meta.clears || 0) + 1;
        meta.progress = 100;
        const lvId = String(msg.levelId || meta.levelId).slice(0, 24);
        const timeSec = Math.max(0.01, Math.min(99999, Number(msg.time) || 99));
        const deaths = Math.max(0, Math.floor(Number(msg.deaths) || 0));

        let round = { levelId: lvId, ids: [] };
        try {
          const parsed = JSON.parse(this._getMeta('round_finishers', '{}'));
          if (parsed && parsed.levelId === lvId && Array.isArray(parsed.ids)) round = parsed;
        } catch {}
        if (roomMode === 'tournament' && (!this._getTourney()?.active || round.ids.includes(meta.id) || lvId !== this._getMeta('levelId',''))) return;
        if (!round.ids.includes(meta.id)) {
          round.ids.push(meta.id);
          this._setMeta('round_finishers', JSON.stringify(round));
        }
        const place = Math.max(1, round.ids.indexOf(meta.id) + 1);
        meta.place=place;
        const basePts = place === 1 ? 3 : place === 2 ? 2 : 1;
        const points = roomMode === 'tournament' ? basePts + (deaths === 0 ? 1 : 0) : 0;
        if (this._getMeta('mode', 'chaos') === 'tournament') {
          meta.score = (meta.score || 0) + points;
        }
        ws.serializeAttachment(meta);

        this.sql.exec(
          `INSERT INTO room_clears (player_name, level_id, best_time, deaths, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(player_name, level_id) DO UPDATE SET
             best_time = excluded.best_time,
             deaths = excluded.deaths,
             updated_at = excluded.updated_at
           WHERE excluded.best_time < room_clears.best_time OR
             (excluded.best_time = room_clears.best_time AND excluded.deaths < room_clears.deaths)`,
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
          deaths,
          place,
          points
        });
        this._broadcastRoster();
        break;
      }
      case 'trap': {
        const mode = this._getMeta('mode', 'chaos');
        if (mode !== 'tournament') return;
        const trapId = String(msg.trapId || '').slice(0, 32);
        const lvId = String(msg.levelId || meta.levelId).slice(0, 24);
        if (!trapId) return;
        this._broadcast({ t: 'trap', byId: meta.id, byName: meta.name, levelId: lvId, trapId }, ws);
        break;
      }
      case 'direct': {
        if (!meta.isHost || this._getMeta('mode','chaos') !== 'director') return;
        if (!['missile','ice_feet','fake_countdown','hud_scramble'].includes(msg.kind)) return;
        const ready = Number(this._getMeta('directorReady','0'));
        if (!ready || Date.now() < ready) {
          if (msg.feedback) ws.send(JSON.stringify({t:'director_wait',ms:Math.max(0,ready-Date.now()),reason:ready?'wait':'start'}));
          return;
        }
        const levelId = this._getMeta('levelId','NET-D1');
        const runners = this.ctx.getWebSockets().filter(s => {
          const peer = s.deserializeAttachment();
          return peer?.playing && !peer.isHost && peer.levelId === levelId;
        });
        if (!runners.length) {
          ws.send(JSON.stringify({t:'director_wait',reason:'target'}));
          return;
        }
        this._setMeta('directorReady',String(Date.now()+5000));
        for (const runner of runners) {
          try { runner.send(JSON.stringify({ t:'prank',kind:msg.kind,fromName:meta.name,fromColor:meta.color,levelId })); } catch {}
        }
        ws.send(JSON.stringify({t:'director_ack',kind:msg.kind,count:runners.length}));
        break;
      }
      case 'prank': {
        const mode = this._getMeta('mode', 'chaos');
        const kind = String(msg.kind || '');
        if (!VALID_PRANKS.has(kind)) return;
        const chaos = mode === 'chaos';
        const ack = reason => {
          if (Number.isSafeInteger(msg.seq)) {
            ws.send(JSON.stringify({t:'prank_ack',seq:msg.seq,reason,stock:meta.stock}));
          }
        };
        if (!chaos && (mode !== 'tournament'||kind==='spike_parcel')) return ack('mode');
        if (msg.mode && msg.mode !== mode) return ack('mode');
        const now = Date.now();
        const last = chaos ? meta.lastShot[kind] : meta.lastPrankAt;
        if (!meta.playing || (msg.levelId && msg.levelId !== meta.levelId)) return ack('inactive');
        if (chaos && !meta.stock[kind]) return ack('empty');
        if (now - (last || 0) < 1500) return ack('cooldown');

        const targetMode = msg.targetMode === 'leader' ? 'leader' : (msg.targetId ? 'single' : 'all');
        const targetId = msg.targetId ? String(msg.targetId) : null;
        let recipients = [];
        const allOthers = [];
        for (const peer of this._getActiveSockets(ws)) {
          const pMeta = peer.deserializeAttachment();
          if (!pMeta?.playing || pMeta.levelId !== meta.levelId) continue;
          if (pMeta) allOthers.push({ ws: peer, meta: pMeta });
        }
        if (allOthers.length === 0) return ack('target');

        let targetName = 'ALL';
        if (targetMode === 'leader') {
          const sameLv = allOthers.filter((o) => o.meta.levelId === meta.levelId);
          const pool = sameLv.length ? sameLv : allOthers;
          pool.sort((a, b) => ((b.meta.progress || 0) - (a.meta.progress || 0)) || ((b.meta.clears || 0) - (a.meta.clears || 0)));
          recipients = [pool[0]];
          targetName = pool[0].meta.name;
        } else if (targetMode === 'single' && targetId) {
          recipients = allOthers.filter((o) => o.meta.id === targetId);
          targetName = recipients[0]?.meta.name || '';
        } else {
          recipients = allOthers;
          targetName = 'ALL';
        }

        let sent = 0;
        for (const r of recipients) {
          try {
            r.ws.send(JSON.stringify({ t: 'prank', kind, fromName: meta.name, fromColor: meta.color,
              levelId: meta.levelId }));
            sent++;
          } catch {}
        }
        if (!sent) return ack('target');
        if (chaos) {
          meta.stock[kind]--;
          meta.lastShot[kind] = now;
        } else {
          meta.lastPrankAt = now;
        }
        ws.serializeAttachment(meta);
        ack(null);
        this._broadcast({
          t: 'prank_feed',
          kind,
          fromName: meta.name,
          fromColor: meta.color,
          targetName
        });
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
    this._initRoomDb();
    try {
      const att = ws.deserializeAttachment();
      if (att) {
        att.isHost = false;
        ws.serializeAttachment(att);
      }
    } catch {}
    try {
      ws.close();
    } catch {}
    this._broadcastRoster(ws);
  }

  webSocketError(ws) {
    this._initRoomDb();
    try {
      const att = ws.deserializeAttachment();
      if (att) {
        att.isHost = false;
        ws.serializeAttachment(att);
      }
    } catch {}
    try {
      ws.close();
    } catch {}
    this._broadcastRoster(ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const allowedOrigins = parseAllowedOrigins(env?.ALLOWED_ORIGINS);
    const origin = request.headers.get('Origin') || '';
    const corsHeaders = buildCorsHeaders(origin, allowedOrigins);
    const clientIp = getClientIp(request);

    if (request.method === 'OPTIONS') {
      if (!isOriginAllowed(origin, allowedOrigins)) {
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      if (origin && !isOriginAllowed(origin, allowedOrigins)) {
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      const rl = await enforceRateLimit(env, env?.HTTP_RATE_LIMITER, clientIp, 'http', HTTP_LIMIT, HTTP_WINDOW_MS);
      if (!rl.allowed) {
        return new Response(JSON.stringify({ error: 'Too many requests', retryAfterSec: rl.retryAfterSec }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(rl.retryAfterSec),
            ...corsHeaders
          }
        });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'trust-nothing-mp',
          version: '5.0.0',
          freeTier: 'SQLite-DO-Hibernation',
          originWhitelist: true,
          rateLimit: true
        }),
        { headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const m = url.pathname.match(/^\/room\/([A-Za-z0-9_-]{2,12})$/);
    if (m) {
      if (!isOriginAllowed(origin, allowedOrigins)) {
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      const rl = await enforceRateLimit(env, env?.ROOM_RATE_LIMITER, clientIp, 'room', ROOM_LIMIT, ROOM_WINDOW_MS);
      if (!rl.allowed) {
        return new Response(JSON.stringify({ error: 'Too many requests', retryAfterSec: rl.retryAfterSec }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(rl.retryAfterSec),
            ...corsHeaders
          }
        });
      }
      const code = sanitizeCode(m[1]);
      // Keep pre-circuit room records out of the new leaderboard.
      const id = env.ROOMS.idFromName('circuit5:'+code);
      const stub = env.ROOMS.get(id);
      const nextUrl = new URL(request.url);
      nextUrl.searchParams.set('code', code);
      return stub.fetch(new Request(nextUrl.toString(), request));
    }

    const rl = await enforceRateLimit(env, env?.HTTP_RATE_LIMITER, clientIp, 'http', HTTP_LIMIT, HTTP_WINDOW_MS);
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: 'Too many requests', retryAfterSec: rl.retryAfterSec }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rl.retryAfterSec),
          ...corsHeaders
        }
      });
    }
    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
};
