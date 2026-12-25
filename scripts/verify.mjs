import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { assembleJS } from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Create minimal headless browser stubs for loading the game bundle
const mockStorage = new Map();
const sandbox = {
  console,
  Math,
  Date,
  Set,
  Map,
  JSON,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Error,
  RegExp,
  TextEncoder,
  TextDecoder,
  URLSearchParams,
  btoa: (str) => Buffer.from(str, 'binary').toString('base64'),
  atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  performance: { now: () => Date.now() },
  localStorage: {
    getItem: (k) => (mockStorage.has(k) ? mockStorage.get(k) : null),
    setItem: (k, v) => mockStorage.set(k, String(v)),
    removeItem: (k) => mockStorage.delete(k)
  },
  document: {
    readyState: 'complete',
    getElementById: () => null,
    addEventListener: () => {}
  },
  location: { href: 'http://localhost/v2_trust_nothing.html', hash: '' },
  window: null
};
sandbox.window = sandbox;
sandbox.window.addEventListener = () => {};
sandbox.window.removeEventListener = () => {};

const js = assembleJS();
// Expose internals cleanly for test inspection by injecting a small hook inside the IIFE
const testJs = js.replace(
  /\}\)\(\);$/,
  `globalThis.__TN_TEST__ = {
    TRANSLATIONS, ACHIEVEMENTS, SaveManager, validateAndMigrateSave,
    encodeRLEInputs, decodeRLEInputs, encodeShareCode, decodeShareCode,
    NarratorSystem, EVENT_LINES, TRAP_REGISTRY, TRAP_MAP,
    MultiplayerClient, MP_COLORS, normalizeServerHttpUrl, toWebSocketBaseUrl, generateRoomCode,
    GameEngine, FIXED_DT, TILE_SIZE, ALL_LEVELS,
    buildArena, makeLevel, quickSolvabilityCheck, validateLevel
  };
})();`
);

vm.runInNewContext(testJs, sandbox, { filename: 'v2_trust_nothing.bundle.js' });
const T = sandbox.__TN_TEST__;
assert.ok(T, 'Bundle failed to expose test exports');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log('Running Trust Nothing V3 verification suite...\n');

// 1. HTML build & syntax integrity
check('Single-file HTML contains script & zero unclosed inline </script>', () => {
  const html = fs.readFileSync(path.join(ROOT, 'v2_trust_nothing.html'), 'utf8');
  assert.ok(html.includes('<title>別相信任何東西 V3 | Trust Nothing</title>'), 'Title should be V3');
  assert.equal((html.match(/<\/script>/gi) || []).length, 1, 'Exactly one closing script tag');
});

// 2. Campaign data & trap coverage
check('All 50 levels exist with unique IDs and valid spawn/exit', () => {
  assert.equal(T.ALL_LEVELS.length, 50);
  const seen = new Set();
  for (const lv of T.ALL_LEVELS) {
    assert.ok(!seen.has(lv.id), `Duplicate level id: ${lv.id}`);
    seen.add(lv.id);
    const res = T.validateLevel(lv, false);
    assert.ok(res.valid, `Level ${lv.id} failed structure validation: ${res.errors.join(', ')}`);
  }
});

check('All 70 traps registered, have behavior case, renderer case & campaign usage', () => {
  assert.equal(T.TRAP_REGISTRY.length, 70);
  const behSrc = fs.readFileSync(path.join(ROOT, 'src/traps/behaviors.js'), 'utf8');
  const renSrc = fs.readFileSync(path.join(ROOT, 'src/render/renderer.js'), 'utf8');
  for (const tr of T.TRAP_REGISTRY) {
    assert.ok(behSrc.includes(`case '${tr.type}':`), `Missing behavior case for ${tr.type}`);
    assert.ok(renSrc.includes(`case '${tr.type}':`), `Missing renderer case for ${tr.type}`);
  }
  const used = new Set();
  for (const lv of T.ALL_LEVELS) for (const t of lv.traps || []) used.add(t.type);
  const missing = T.TRAP_REGISTRY.map((t) => t.type).filter((t) => !used.has(t));
  assert.equal(missing.length, 0, `Unused traps in campaign: ${missing.join(', ')}`);
});

check('All 50 levels have valid chainTo references', () => {
  for (const lv of T.ALL_LEVELS) {
    const ids = new Set((lv.traps || []).map((t) => t.id));
    for (const t of lv.traps || []) {
      if (t.chainTo) {
        assert.ok(ids.has(t.chainTo) && t.chainTo !== t.id, `Bad chainTo in ${lv.id}: ${t.id} -> ${t.chainTo}`);
      }
    }
  }
});

check('Translations cover key zh-TW & en parity & 22 achievements', () => {
  const zhKeys = Object.keys(T.TRANSLATIONS['zh-TW']).sort();
  const enKeys = Object.keys(T.TRANSLATIONS.en).sort();
  assert.deepEqual(zhKeys, enKeys, 'zh-TW and en translation keys must match');
  assert.equal(T.ACHIEVEMENTS.length, 22);
});

// 3. Physics bug-fix verification
check('Inverted gravity detects standingOn ceiling ice_friction', () => {
  const tiles = T.buildArena(20, 12, 10);
  const lv = T.makeLevel({
    id: 'test-grav', chapter: 4, index: 1, nameZh: 'T', nameEn: 'T',
    hintZh: '', hintEn: '', width: 20, height: 12,
    spawn: { x: 100, y: 120 }, exit: { x: 500, y: 240 },
    tiles,
    traps: [{ id: 'ice1', type: 'ice_friction', x: 60, y: 30, w: 180, h: 30, props: {} }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  eng.gravityDir = -1;
  eng.player.x = 120;
  eng.player.y = 60; // directly touching bottom edge of ice1 (30+30=60)
  eng.player.vy = -10;
  eng.step({}, T.FIXED_DT);
  assert.equal(eng.frameFrictionMode, 'ice', 'Expected ice friction when upside-down on ceiling');
});

check('Horizontal wall collision snaps flush (no 5px gap)', () => {
  const tiles = T.buildArena(20, 12, 10);
  tiles[9][6] = 1; // wall starting at x = 180
  const lv = T.makeLevel({
    id: 'test-snap', chapter: 1, index: 1, nameZh: 'T', nameEn: 'T',
    hintZh: '', hintEn: '', width: 20, height: 12,
    spawn: { x: 120, y: 274 }, exit: { x: 500, y: 240 },
    tiles, traps: []
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  for (let i = 0; i < 40; i++) eng.step({ right: true }, T.FIXED_DT);
  const rightEdge = eng.player.x + eng.player.w;
  assert.ok(Math.abs(rightEdge - 180) < 0.6, `Expected flush snap near 180, got ${rightEdge}`);
});

check('Scaled player downward moving-platform pushout respects playerScale', () => {
  const tiles = T.buildArena(20, 12, 10);
  const lv = T.makeLevel({
    id: 'test-scale', chapter: 5, index: 1, nameZh: 'T', nameEn: 'T',
    hintZh: '', hintEn: '', width: 20, height: 12,
    spawn: { x: 150, y: 200 }, exit: { x: 500, y: 240 },
    tiles,
    traps: [{ id: 'dc', type: 'drop_ceiling', x: 120, y: 185, w: 120, h: 30, props: { range: 200, speed: 200 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  eng.playerScale = 0.6;
  eng.player.y = 200;
  eng.step({}, T.FIXED_DT);
  const hb = eng.getPlayerHitbox();
  const dc = eng.traps[0];
  assert.ok(!eng.player.alive || hb.y >= dc.y + dc.h - 1, `Scaled pushout overlapped: hb.y=${hb.y}, dcBottom=${dc.y + dc.h}`);
});

check('Hitstop freezes physics & death echo markers persist across resetLevel()', () => {
  const lv = T.ALL_LEVELS[0];
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  eng.killPlayer('spike');
  assert.ok(eng.hitstopTimer > 0, 'Expected hitstopTimer after death');
  assert.equal(eng.deathMarkers.length, 1);
  eng.resetLevel();
  assert.equal(eng.deathMarkers.length, 1, 'Death marker must persist across resetLevel');
});

check('cloneState() produces 100% deterministic parity', () => {
  const lv = T.ALL_LEVELS[2];
  const e1 = new T.GameEngine();
  e1.loadLevel(lv);
  for (let i = 0; i < 20; i++) e1.step({ right: true, jumpPressed: i === 5, jumpHeld: i >= 5 && i < 12 }, T.FIXED_DT);
  const e2 = e1.cloneState();
  for (let i = 0; i < 60; i++) {
    const inp = { right: i % 10 < 7, jumpPressed: i === 15, jumpHeld: i >= 15 && i < 25 };
    e1.step(inp, T.FIXED_DT);
    e2.step(inp, T.FIXED_DT);
  }
  assert.equal(e1.player.x, e2.player.x);
  assert.equal(e1.player.y, e2.player.y);
  assert.equal(e1.player.vx, e2.player.vx);
  assert.equal(e1.elapsed, e2.elapsed);
});

check('RLE Ghost Replay round-trip reproduces identical final player position', () => {
  const lv = T.ALL_LEVELS[3]; // 1-4 safe stage
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  for (let i = 0; i < 90; i++) {
    eng.step({
      right: true,
      jumpPressed: i === 20 || i === 55,
      jumpHeld: (i >= 20 && i < 32) || (i >= 55 && i < 68),
      jumpReleased: i === 32 || i === 68
    }, T.FIXED_DT);
  }
  const rle = T.encodeRLEInputs(eng.ghostFrames);
  assert.ok(rle.length > 0 && rle.length < 300, `Unexpected RLE size: ${rle.length}`);
  const decoded = T.decodeRLEInputs(rle);
  assert.equal(decoded.length, eng.ghostFrames.length);
  const replay = new T.GameEngine();
  replay.loadLevel(lv);
  for (let i = 0; i < decoded.length; i++) {
    const m = decoded[i];
    const pm = i > 0 ? decoded[i - 1] : 0;
    replay.step({ left: !!(m & 1), right: !!(m & 2), jumpHeld: !!(m & 4), jumpPressed: !!(m & 4) && !(pm & 4), jumpReleased: !(m & 4) && !!(pm & 4) }, T.FIXED_DT);
  }
  assert.equal(replay.player.x, eng.player.x);
  assert.equal(replay.player.y, eng.player.y);
});

// 4. Narrator & SaveManager V3 verification
check('Narrator has dedicated lines for projectile, shadow, generic, and fake_star', () => {
  for (const key of ['death_projectile', 'death_shadow', 'death_generic', 'death_fake_star']) {
    assert.ok(Array.isArray(T.EVENT_LINES[key]) && T.EVENT_LINES[key].length >= 3, `Missing/short pool: ${key}`);
  }
});

check('SaveManager migrates V2 save to V3, preserves narratorMemory across reset, and supports share codes', () => {
  const v2Raw = {
    version: 2, unlockedLevel: 12,
    clearedLevels: { '1-1': { bestTime: 6.5, deaths: 0, zeroDeath: true } },
    totalDeaths: 19, totalPlayTime: 120.4,
    achievements: ['first_death'], secretsFound: ['1-7'],
    customLevels: [],
    settings: { lang: 'zh-TW', masterVol: 0.7 }
  };
  const migrated = T.validateAndMigrateSave(v2Raw);
  assert.equal(migrated.version, 3);
  assert.equal(migrated.clearedLevels['1-1'].rank, 'A');
  assert.equal(migrated.settings.ghostReplay, true);
  assert.equal(migrated.settings.deathMarkers, true);

  const sm = new T.SaveManager();
  sm.data.customLevels = [];
  sm.saveCustomLevel({ id: 'c1', chapter: 1, width: 32, height: 18, nameZh: '測試關', nameEn: 'Test', tiles: T.buildArena(32, 18, 14), spawn: { x: 60, y: 360 }, exit: { x: 600, y: 360, w: 36, h: 48 }, traps: [] });
  assert.ok(sm.renameCustomLevel('c1', '新名稱'));
  assert.equal(sm.data.customLevels[0].nameZh, '新名稱');
  const code = T.encodeShareCode(sm.data.customLevels[0]);
  assert.ok(code.startsWith('TN3:'));
  const decoded = T.decodeShareCode(code);
  assert.equal(decoded.nameZh, '新名稱');
  assert.ok(sm.deleteCustomLevel('c1'));
  assert.equal(sm.data.customLevels.length, 0);

  sm.reset();
  assert.equal(sm.data.narratorMemory.totalResets, 1, 'Narrator should remember save reset!');
});

// 5. Solvability checker (uses cloneState + double jump + patience idle)
check('quickSolvabilityCheck solves a simple gap AND a patience_gate level', () => {
  const simple = T.makeLevel({
    id: 'solv-1', chapter: 1, index: 1, nameZh: 'S', nameEn: 'S', hintZh: '', hintEn: '',
    width: 24, height: 14,
    spawn: { x: 60, y: 240 }, exit: { x: 420, y: 252, w: 36, h: 48 },
    tiles: T.buildArena(24, 14, 10), traps: []
  });
  assert.equal(T.quickSolvabilityCheck(simple), true);

  const patTiles = T.buildArena(24, 14, 10);
  // Build ceiling wall so player can't jump over patience gate
  for (let y = 1; y < 7; y++) patTiles[y][8] = 1;
  const pat = T.makeLevel({
    id: 'solv-2', chapter: 1, index: 2, nameZh: 'P', nameEn: 'P', hintZh: '', hintEn: '',
    width: 24, height: 14,
    spawn: { x: 60, y: 240 }, exit: { x: 360, y: 252, w: 36, h: 48 },
    tiles: patTiles,
    traps: [{ id: 'pg', type: 'patience_gate', x: 240, y: 210, w: 30, h: 90, props: { waitSec: 1.4 } }]
  });
  assert.equal(T.quickSolvabilityCheck(pat, 700), true, 'Expected solver to wait and unlock patience_gate');
});

// 6. Multiplayer client, shared traps, pranks, and Cloudflare worker configuration
check('MultiplayerClient interpolates peer positions, filters same-level peers, and builds invite URLs', () => {
  assert.equal(T.toWebSocketBaseUrl('https://mp.example.workers.dev/'), 'wss://mp.example.workers.dev');
  assert.equal(T.normalizeServerHttpUrl('wss://mp.example.workers.dev/'), 'https://mp.example.workers.dev');
  const code = T.generateRoomCode(4);
  assert.equal(code.length, 4);

  const mp = new T.MultiplayerClient();
  mp.serverUrl = 'https://mp.example.workers.dev';
  mp.roomCode = 'ABCD';
  mp.you = { id: 'me', name: 'Me' };
  mp._handleMessage(JSON.stringify({
    t: 'pos', id: 'f1', name: 'Alice', color: '#f43f5e', levelId: '1-2',
    x: 100, y: 200, facing: 1, gravDir: 1, anim: 'run', alive: true
  }));
  mp._handleMessage(JSON.stringify({
    t: 'pos', id: 'f1', name: 'Alice', color: '#f43f5e', levelId: '1-2',
    x: 200, y: 200, facing: 1, gravDir: 1, anim: 'run', alive: true
  }));
  mp.stepInterpolation(0.05);
  const peers = mp.getSameLevelPeers('1-2');
  assert.equal(peers.length, 1);
  assert.ok(peers[0].x > 100 && peers[0].x < 200, `Expected smooth interpolation, got ${peers[0].x}`);
  assert.equal(mp.getSameLevelPeers('1-1').length, 0);

  const invite = mp.buildInviteUrl('https://liu11-21.github.io/trust-nothing/#old');
  assert.ok(invite.includes('#room=ABCD') && invite.includes('ws=https%3A%2F%2Fmp.example.workers.dev'));
});

check('GameEngine shared traps and remote pranks work without re-broadcast loops', () => {
  const lv = T.ALL_LEVELS[0];
  let emitted = 0;
  const eng = new T.GameEngine({ onTrapTrigger: () => { emitted++; } });
  eng.loadLevel(lv);
  const targetTrap = eng.traps[0];
  assert.ok(targetTrap, 'Expected at least 1 trap in 1-1');
  eng.fireRemoteTrap(targetTrap.id);
  assert.equal(targetTrap.triggered, true);
  assert.equal(emitted, 0, 'Remote trap application must not re-emit onTrapTrigger');

  eng.receiveRemotePrank('fake_countdown', 'Bob');
  assert.ok(eng.fakeCountdownVal > 0);
  eng.receiveRemotePrank('hud_scramble', 'Bob');
  assert.ok(eng.extraHudPrankTimer > 0 && eng.extraDeathFakeOffset > 0);
  const beforeProj = eng.projectiles.length;
  eng.receiveRemotePrank('missile', 'Bob');
  assert.equal(eng.projectiles.length, beforeProj + 1);
});

check('Cloudflare Workers Free plan config uses SQLite DO migration and WebSocket Hibernation', () => {
  const toml = fs.readFileSync(path.join(ROOT, 'multiplayer/wrangler.toml'), 'utf8');
  const worker = fs.readFileSync(path.join(ROOT, 'multiplayer/src/index.js'), 'utf8');
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-multiplayer.yml'), 'utf8');
  assert.ok(toml.includes('new_sqlite_classes = ["TrustRoom"]'), 'Free plan requires new_sqlite_classes');
  assert.ok(worker.includes('this.ctx.acceptWebSocket('), 'Must use WebSocket Hibernation API');
  assert.ok(wf.includes('CLOUDFLARE_API_TOKEN') && wf.includes('CLOUDFLARE_ACCOUNT_ID'));
});

console.log(`\nALL ${passed} VERIFICATION CHECKS PASSED!`);
