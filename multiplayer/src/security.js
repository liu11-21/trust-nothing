// Zero-dependency Origin whitelist & multi-layer rate limiting helpers for Trust Nothing MP Worker

export const DEFAULT_ALLOWED_ORIGINS = ['https://liu11-21.github.io'];

export const HTTP_LIMIT = 30;
export const HTTP_WINDOW_MS = 60_000;

export const ROOM_LIMIT = 20;
export const ROOM_WINDOW_MS = 60_000;

export const MAX_CONNS_PER_IP = 4;

export const WS_MSG_WINDOW_MS = 1000;
export const WS_MSG_SOFT_LIMIT = 28;
export const WS_MSG_HARD_CLOSE = 80;

export const CHAT_COOLDOWN_MS = 800;
export const EMOTE_COOLDOWN_MS = 800;
export const CLEAR_COOLDOWN_MS = 1000;

export function parseAllowedOrigins(raw) {
  const list = typeof raw === 'string' && raw.trim()
    ? raw.split(',')
    : DEFAULT_ALLOWED_ORIGINS;
  const set = new Set();
  for (const item of list) {
    const normalized = String(item || '').trim().replace(/\/+$/, '');
    if (normalized) set.add(normalized);
  }
  return set;
}

export function isOriginAllowed(origin, allowedSet) {
  if (typeof origin !== 'string') return false;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!normalized || !(allowedSet instanceof Set)) return false;
  return allowedSet.has(normalized);
}

export function buildCorsHeaders(origin, allowedSet) {
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
  if (isOriginAllowed(origin, allowedSet)) {
    headers['Access-Control-Allow-Origin'] = origin.trim().replace(/\/+$/, '');
  }
  return headers;
}

export function getClientIp(request) {
  const cfIp = request?.headers?.get?.('CF-Connecting-IP');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const xff = request?.headers?.get?.('X-Forwarded-For');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

export function createSlidingWindowLimiter({ maxKeys = 2000 } = {}) {
  const buckets = new Map();
  const blockedMap = new Map();

  function pruneStale(cutoff, now) {
    for (const [key, timestamps] of buckets) {
      while (timestamps.length > 0 && timestamps[0] <= cutoff) {
        timestamps.shift();
      }
      if (timestamps.length === 0) buckets.delete(key);
    }
    for (const [key, until] of blockedMap) {
      if (until <= now) blockedMap.delete(key);
    }
  }

  return {
    setBlockedUntil(key, blockedUntilMs, now = Date.now()) {
      if (typeof blockedUntilMs !== 'number' || blockedUntilMs <= now) {
        blockedMap.delete(key);
        return;
      }
      if (blockedMap.size >= maxKeys) {
        for (const [k, until] of blockedMap) {
          if (until <= now) blockedMap.delete(k);
        }
        while (blockedMap.size >= maxKeys) {
          const oldestKey = blockedMap.keys().next().value;
          if (oldestKey === undefined) break;
          blockedMap.delete(oldestKey);
        }
      }
      blockedMap.set(key, blockedUntilMs);
    },
    check(key, limit, windowMs, now = Date.now()) {
      const blockedUntil = blockedMap.get(key);
      if (blockedUntil !== undefined) {
        if (blockedUntil > now) {
          return {
            allowed: false,
            remaining: 0,
            retryAfterSec: Math.max(1, Math.ceil((blockedUntil - now) / 1000))
          };
        }
        blockedMap.delete(key);
      }

      const cutoff = now - windowMs;
      let timestamps = buckets.get(key);
      if (timestamps) {
        while (timestamps.length > 0 && timestamps[0] <= cutoff) {
          timestamps.shift();
        }
      } else {
        if (buckets.size >= maxKeys) {
          pruneStale(cutoff, now);
          while (buckets.size >= maxKeys) {
            const oldestKey = buckets.keys().next().value;
            if (oldestKey === undefined) break;
            buckets.delete(oldestKey);
          }
        }
        timestamps = [];
      }

      if (timestamps.length >= limit) {
        const retryMs = Math.max(1, windowMs - (now - timestamps[0]));
        buckets.set(key, timestamps);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil(retryMs / 1000))
        };
      }

      timestamps.push(now);
      buckets.set(key, timestamps);
      return {
        allowed: true,
        remaining: Math.max(0, limit - timestamps.length),
        retryAfterSec: 0
      };
    }
  };
}

export function checkSocketMessageRate(state, msgType, now = Date.now()) {
  if (!state.winStart || now - state.winStart >= WS_MSG_WINDOW_MS) {
    state.winStart = now;
    state.count = 0;
  }
  state.count = (state.count || 0) + 1;
  if (state.count > WS_MSG_HARD_CLOSE) return 'close';
  if (state.count > WS_MSG_SOFT_LIMIT) return 'drop';

  if (msgType === 'chat') {
    if (state.lastChatAt && now - state.lastChatAt < CHAT_COOLDOWN_MS) return 'drop';
    state.lastChatAt = now;
  } else if (msgType === 'emote') {
    if (state.lastEmoteAt && now - state.lastEmoteAt < EMOTE_COOLDOWN_MS) return 'drop';
    state.lastEmoteAt = now;
  } else if (msgType === 'clear') {
    if (state.lastClearAt && now - state.lastClearAt < CLEAR_COOLDOWN_MS) return 'drop';
    state.lastClearAt = now;
  }
  return 'ok';
}
