import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { assembleJS } from './build.mjs';
import {circuitMoves,runCircuit} from './circuit-check.mjs';
import * as MpSec from '../multiplayer/src/security.js';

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
    TRANSLATIONS, ACHIEVEMENTS, SaveManager, createDefaultSave, createDefaultSettings, validateAndMigrateSave,
    encodeRLEInputs, decodeRLEInputs, encodeShareCode, decodeShareCode,
    NarratorSystem, EVENT_LINES, TRAP_REGISTRY, TRAP_MAP,
    SoundEngine, AUDIO_BANK, AUDIO_BASE, AUDIO_VOICE_IDS, DUB_PAIRS, DUB_CLIPS, TRAP_AUDIO, CHAPTER_ARCS,
    CHAPTER_BRICK_THEMES, kilnPattern,
    MultiplayerClient, MP_COLORS, normalizeServerHttpUrl, toWebSocketBaseUrl, generateRoomCode,
    GAMBIT, GAMBITS, thumbFit, CUP_HAZARDS, NET_TRACKS, netTrack, CIRCUIT, CIRCUIT_BOOK, circuitLevel, tickHeads, SNAP_BOOK, GALLERIES, stepGallery,
    TOOTH_TRACKS, tickTeeth, paintTeeth,
    Viewport2D, InputManager, GameEngine, GameRenderer, PIPO_FRAMES, PIPO_SPANS, FIXED_DT, TILE_SIZE, ALL_LEVELS,
    buildArena, makeLevel, quickSolvabilityCheck, validateLevel, updateTraps,
    riftRegion, riftHit, editorStarter, LevelEditor,
    kilnStage, KILN_STOPS, midStage, MID_ROUTES, MIDWAY, midShapes,longStage,LONG_ROUTES,
    FRONTS, SKY_TYPES, tickFront, exposedGround, PINCERS, pincerShape, stepPincers, skyStage, SKY_BENDS, skyRail, skyHazards,
    skySight, drawSkyway, ARCADE_DECALS, drawArcadeDecals, cabinetIcon, cartridgeSky, cartridgeExit,
    CART_TILES, CHAPTER_THEMES,
    SKY_BELL, SKY_SAVES, skyBellGate, skyFloor,
    dailyRun, stageGoals, sanitizeTrials, FrameBudget, PAR_FRAMES, resolvePlatformState, applyPlatformAttributes, TrustNothingApp, bossStage, verifyAuthorRun, archiveStage, archivesOpen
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

console.log('Running Trust Nothing V5 verification suite...\n');

check('Chapter 1 lock: preserve all eight original maps, scripts, attacks, weather and pace',()=>{
  // Baseline eaffe3c. Do not refresh this fingerprint without explicit approval for chapter one.
  const rows=T.ALL_LEVELS.slice(0,8).map(l=>[l,T.GAMBITS[l.id].play.toString(),l[T.GAMBIT].title,l[T.FRONTS],l[T.PINCERS]]);
  assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    'af3b048f19cacc92e4a314133ddc911899258e86a1d14de4949048f14db3bb0b');
  for(const [lv] of rows){
    const g=new T.GameEngine();g.loadLevel(lv);
    assert.ok(!g.road&&!g.gallery&&!g.heads.length&&!g.clutches.length&&!g.teeth.length&&g.pace===1);
  }
});

// Recorded world-space inputs. The upper route always starts at the normal
// spawn and rejoins the lower stage without skipping the original clear rule.
const upperMoves={
  '2-1':[300,634],'2-4':[307,621],'3-7':[632],'3-8':[308,816],
  '4-1':[536,735],'4-2':[329,731],'5-2':[465],'5-5':[324,497,833],'5-6':[490,672],
  '6-1':[643,787],'6-2':[264,684],'6-3':[312,497,805],'6-7':[313,732],
  'X1-1':[248],'X1-3':[473],'X3-1':[385],'X3-2':[295],'X5-1':[148,464],
  'NET-G1':[319,680],'NET-C1':[581],'NET-F1':[285],'NET-T1':[510,684],'NET-D1':[284,432],
  'M1-1':[278,708,881],'M2-4':[564,733,1091],'M3-4':[250,461,828,1064],
  'L1-1':[507,747],'L1-2':[585,900],'L3-2':[323,518,1120,1335]
};
function runUpper(g,touch){
  const lv=g.level,d=g.gallery;
  let hold=0,last=false,j=0,travel=0,footing=0;
  for(let i=0;i<820&&g.player.alive&&!g.cleared;i++){
    const x=g.player.x+10;
    if(d.visited&&g.player.y+26<=d.y+2){
      travel=Math.max(travel,x);if(g.player.onGround)footing++;
    }
    if(g.player.onGround&&d.visited&&hold<=0&&x>=upperMoves[lv.id][j]){hold=16;j++;}
    const left=!d.launched||x>lv.exit.x+30,right=!left&&!d.rising&&x<lv.exit.x+16;
    const down=hold-->0;
    g.step({left,right,autoSprint:touch,jumpHeld:down,jumpPressed:down&&!last,jumpReleased:!down&&last});
    last=down;
    if((lv[T.CIRCUIT]||lv[T.MIDWAY])&&x>d.end+115)break;
  }
  assert.ok(d.visited&&travel>d.end-30&&footing>26&&!g.airUsed&&g.player.alive,
    [lv.id,touch,travel,footing,g.player.x,g.player.deathCause].join('/'));
}
check('5.3: all 374 exposed rows render and hurt before any movement, 125 distinct scores',()=>{
  const book=new Set(),counts={};
  for(const l of upgradedStages()){
    const g=new T.GameEngine();g.loadLevel(l);
    book.add(T.TOOTH_TRACKS[l.id]);assert.ok(g.teeth.length,l.id);
    let faces=0;
    T.paintTeeth({save(){},restore(){},scale(){},translate(){faces++;},fillRect(){}},g);
    assert.equal(faces,g.teeth.length);
    for(const a of g.teeth){
      counts[a.kind]=(counts[a.kind]||0)+1;
      const b=g.cloneState();b.teeth=[{...a}];
      Object.assign(b.player,{x:a.x-19,y:a.y+(a.ceiling?6:-33),vy:0});
      T.tickTeeth(b,0);
      assert.ok(!b.player.alive&&b.player.deathCause==='spike',l.id+' '+a.kind);
      assert.equal(a.age,-1);
    }
  }
  assert.equal(book.size,125);
  assert.deepEqual(counts,{C:68,S:64,F:65,U:36,D:74,L:37,R:30});
  const g=new T.GameEngine();g.loadLevel(JSON.parse(JSON.stringify(T.ALL_LEVELS[8])));
  assert.equal(g.teeth.length,0);
});
check('5.3: rigid, sliding and lifting teeth share geometry, clear old space and reset per life',()=>{
  for(const [kind,[dx,dy]] of Object.entries({F:[0,0],C:[0,0],L:[-36,0],R:[42,0],S:[-39,0],U:[0,-30],D:[0,30]})){
    const g=new T.GameEngine(),l=upgradedStages().find(l=>T.TOOTH_TRACKS[l.id].includes(kind));
    g.loadLevel(l);
    const a=g.teeth.find(t=>t.kind===kind);g.teeth=[a];
    const tick=n=>{for(let i=0;i<n;i++)T.tickTeeth(g,1/60);};
    Object.assign(g.player,{x:a.x-200,y:a.y+(a.ceiling?64:-26),vy:0});
    tick(120);assert.equal(a.age,-1);
    g.player.x=a.x-(a.ceiling?80:70);
    if(kind==='U'){tick(20);assert.equal(a.age,-1);g.player.vy=-180;}
    if(kind==='L')g.player.x=a.x-96;
    tick(18);assert.equal(a.cx,a.x+dx);assert.equal(a.cy,a.y+dy);
    assert.ok(g.player.alive,kind);
    if(dx||dy){
      g.player.x=a.x-10+(dx?-Math.sign(dx)*(a.n*9-9):9);
      g.player.y=a.y+(a.ceiling?-11:-24);
      tick(1);assert.ok(g.player.alive,kind+' stale contact');
      g.player.x=a.cx-19;g.player.y=a.cy+(a.ceiling?6:-33);
      tick(1);assert.ok(!g.player.alive,kind+' moving contact');
    }
    g.resetLevel();assert.ok(g.teeth.every(t=>t.age===-1&&t.cx===t.x&&t.cy===t.y));
  }
});
check('5.2: empty clicks, live twins, retreat strike, hinged descent and local resets',()=>{
  for(const lv of upgradedStages()){
    const g=new T.GameEngine();g.loadLevel(lv);
    assert.ok(g.clutches.length,lv.id);
    assert.notEqual(g.cloneState().clutches[0],g.clutches[0]);
  }
  for(const id of ['2-1','5-2','4-2','2-4']){
    const g=new T.GameEngine();g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
    const d=g.gallery,seen=new Set();
    let turn=false,drop=false;
    for(let i=0;i<280&&g.player.alive;i++){
      if(id==='4-2'&&g.player.x>280)turn=true;
      const left=!d.launched||turn;
      g.step({left,right:!left&&!d.rising});
      for(const s of d.slots){
        if(s.type==='j'&&s.age>0){assert.ok(!s.live);seen.add(s.x);}
        if(s.type==='t'&&s.age>.16&&s.age<1&&g.player.y>d.y)drop=true;
      }
      if(drop)break;
    }
    if(id==='2-4')assert.ok(drop);
    else{
      assert.equal(seen.size,id==='4-2'?0:id==='5-2'?2:1);
      assert.equal(g.player.deathCause,'spike');
      assert.ok(d.slots.some(s=>s.live&&s.type===(turn?'r':'k')));
    }
    g.resetLevel();assert.ok(g.clutches.every(s=>s.age===-1&&!s.live)&&!g.gallery.visited);
  }
});
check('5.2: 29 second decks, 58 complete runs, no warp or spare jumps',()=>{
  assert.deepEqual(Object.keys(upperMoves).sort(),Object.keys(T.GALLERIES).sort());
  const levels=upgradedStages().filter(l=>T.GALLERIES[l.id]);
  assert.equal(levels.length,29);
  for(const lv of levels)for(const touch of [false,true]){
    if(lv[T.MIDWAY]){
      const m=lv[T.MIDWAY],r=midRun(m.route,touch,0,false,m.long,false,true);
      assert.ok(r.clear,JSON.stringify(r));continue;
    }
    const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(lv);
    runUpper(g,touch);
    if(lv[T.CIRCUIT]){
      const plan=circuitMoves[lv.id.slice(-2)].filter(v=>(Array.isArray(v)?v[0]:v)>g.player.x);
      runCircuit(g,plan,touch);
    }
    assert.ok(g.cleared&&!g.airUsed,[lv.id,touch,g.player.x,g.player.deathCause].join('/'));
    const clone=g.cloneState();assert.notEqual(clone.gallery.slots[0],g.gallery.slots[0]);
    g.resetLevel();assert.ok(!g.gallery.launched&&g.gallery.slots.every(s=>s.age===-1&&!s.live));
  }
});

function upgradedStages(){return [...T.ALL_LEVELS.slice(8),...Array.from({length:50},(_,i)=>T.archiveStage(i)),
  ...T.MID_ROUTES.map((_,i)=>T.midStage(i)),...T.LONG_ROUTES.map((_,i)=>T.longStage(i)),...T.CIRCUIT_BOOK.values()];}

check('5.1: preserve chapter one, fixed physics and real countdown; new scores cannot leak into imports',()=>{
  const g=new T.GameEngine();
  for(const lv of T.ALL_LEVELS.slice(0,8)){
    g.loadLevel(lv);assert.equal(g.pace,1);assert.equal(g.heads.length,0);
  }
  const levels=upgradedStages();
  assert.equal(levels.length,125);
  const unique=new Set();
  for(const lv of levels){
    g.loadLevel(lv);
    assert.ok(g.pace>=1.24&&g.pace<=1.42&&g.heads.length>=2,lv.id);
    assert.ok(!lv.traps.some(t=>t.type==='fake_spike'),lv.id);
    unique.add(T.SNAP_BOOK[lv.id]);
    for(const h of g.heads){
      assert.ok('rshfb'.includes(h.kind)&&h.x>0&&h.y>0&&!lv.tiles[Math.floor(h.y/30)]?.[Math.floor(h.x/30)],lv.id+':'+h.x);
    }
  }
  assert.equal(unique.size,125);
  g.loadLevel(JSON.parse(JSON.stringify(levels[0])));
  assert.equal(g.pace,1);assert.equal(g.heads.length,0);
  g.loadLevel(T.circuitLevel('NET-C1'));g.raceCountdownTimer=3;
  for(let f=0;f<180;f++){assert.equal(g.wallStep(),T.FIXED_DT);g.step({right:true});}
  assert.ok(g.raceCountdownTimer<1e-8&&g.levelElapsed===0);
  for(let f=0;f<60;f++)g.step({});
  assert.ok(Math.abs(g.levelElapsed-1/1.26)<.02);
  for(const l of [T.kilnStage(),T.skyStage(),T.riftRegion(12),...Array.from({length:6},(_,i)=>T.bossStage(i))]){
    g.loadLevel(l);assert.ok(g.pace>1,l.id);
  }
});

check('5.1: 125 real trap deaths from spawn and no clears in 1,250 desktop/touch rushes',()=>{
  // Keep a concrete counterexample for puzzles that stall on a simple rush.
  const alternate={'3-3':[42,30],'6-10':[42,0],'X2-2':[57,22],'X2-7':[42,22],'X2-9':[42,0],
    'X4-2':[42,10],'X4-8':[42,22],'X5-3':[57,22],'X5-6':[42,10],'L1-1':[42,0]};
  const run=(lv,touch,n,start=0)=>{
    const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(lv);
    let prev=false;
    for(let i=0;i<Math.min(10800,lv.width*15+500)&&g.player.alive&&!g.cleared;i++){
      const down=!!n&&i>=start&&(i-start)%n<14;
      g.step({right:true,autoSprint:touch,jumpHeld:down,jumpPressed:down&&!prev,jumpReleased:!down&&prev});
      prev=down;
    }
    if(!start)assert.ok(!g.cleared,lv.id+' rush '+n+' touch='+touch);
    return !g.player.alive&&['spike','crush','coin','trap_exit','shadow','projectile','falling_text','rebel_sign','mimic_cloud'].includes(g.player.deathCause);
  };
  for(const lv of upgradedStages()){
    let hit=false;
    for(const touch of [false,true])for(const n of [0,28,36,48,60])hit=run(lv,touch,n)||hit;
    if(!hit&&alternate[lv.id])hit=run(lv,false,...alternate[lv.id]);
    assert.ok(hit,'Missing direct death: '+lv.id);
  }
});

check('5.1: strike geometry kills only when extended; rush and jump prime different receivers',()=>{
  const lv=T.ALL_LEVELS.find(l=>l.id==='3-1');
  for(const jump of [false,true]){
    const g=new T.GameEngine();g.loadLevel(lv);
    const [first,next]=g.heads;
    Object.assign(g.player,{x:first.x-126,y:first.y+42,vx:235,onGround:true});
    for(let i=0;i<37;i++){
      T.tickHeads(g,1/60,{jumpPressed:i===1&&jump});g.player.x+=4;
    }
    assert.ok(g.player.alive&&first.passed);
    assert.equal(next.link,jump?'air':'rush');
    const copy=g.cloneState();assert.notEqual(copy.heads[0],first);
    g.resetLevel();assert.ok(g.heads.every(a=>!a.armed&&!a.link));
  }
  for(const key of 'rshfb'){
    const g=new T.GameEngine();g.loadLevel(lv);
    const a=g.heads[0];a.kind=key;
    Object.assign(g.player,{x:a.x-110,y:a.y-13});
    T.tickHeads(g,1/60,{});assert.ok(!a.live&&g.player.alive);
    for(let j=0;j<23;j++)T.tickHeads(g,1/60,{});
    assert.ok(a.live);g.player.x=a.x-10;T.tickHeads(g,1/60,{});assert.ok(!g.player.alive,key);
  }
});

check('5.1: 4-1 retry counter leaves the second-gap air jump open on both devices',()=>{
  for(const touch of [false,true])for(const second of [750,760,770])for(const boost of [855,870,885]){
    const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='4-1'));
    const go=plan=>{
      let j=0,hold=0,prev=false;
      for(let i=0;i<400&&g.player.alive&&!g.cleared;i++){
        if(g.player.x>=plan[j]){hold=18;j++;}
        const down=hold-->0;
        g.step({right:true,autoSprint:touch,jumpPressed:down&&!prev,jumpHeld:down,jumpReleased:!down&&prev});prev=down;
      }
    };
    go([390,750]);assert.equal(g.player.deathCause,'spike');
    for(let i=0;i<60&&!g.player.alive;i++)g.step({});
    assert.ok(g.traps.find(t=>t.id==='retort').counterReady);
    go([390,second,boost]);assert.ok(g.cleared,[touch,second,boost,g.player.x].join('/'));
  }
});

check('V5: five separate playlists, fifteen authored profiles and 30 grounded clears',()=>{
  const layouts=new Set(T.ALL_LEVELS.map(l=>JSON.stringify(l.tiles)));
  const plays=new Set();
  assert.equal(Object.keys(T.NET_TRACKS).length,5);
  assert.equal(T.CIRCUIT_BOOK.size,15);
  for(const [mode,ids] of Object.entries(T.NET_TRACKS)){
    assert.equal(ids.length,3);
    assert.equal(T.netTrack(mode,'1-1'),ids[0]);
    for(const id of ids){
      const lv=T.circuitLevel(id),layout=JSON.stringify(lv.tiles);
      assert.equal(lv[T.CIRCUIT].mode,mode);
      assert.ok(!layouts.has(layout),id);layouts.add(layout);
      assert.ok(!plays.has(lv[T.GAMBIT].play));plays.add(lv[T.GAMBIT].play);
      const valid=T.validateLevel(lv);assert.ok(valid.valid,id+': '+JSON.stringify(valid.errors));
      for(const touch of [false,true]){
        const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(lv);
        const r=runCircuit(g,circuitMoves[id.slice(-2)],touch);
        assert.ok(r.clear&&!g.airUsed&&g.levelDeathCount===0,JSON.stringify(r));
        assert.equal(JSON.stringify(lv.tiles),layout);
      }
    }
  }
  assert.equal(plays.size,15);
});

check('V5: private lanes exchange progress, never avatars or death coordinates',()=>{
  const mp=new T.MultiplayerClient(),sent=[],g=new T.GameEngine();
  g.loadLevel(T.circuitLevel('NET-C1'));
  Object.assign(mp,{mode:'chaos',roomLevelId:g.level.id,you:{id:'me'},players:[{id:'them'}],
    isConnected:()=>true,_send:p=>sent.push(p)});
  mp.sendPosition(g,true);mp.sendDeath(g.level.id,'pit',110,450);
  assert.equal(sent.length,2);
  for(const p of sent)for(const key of ['x','y','anim','facing'])assert.ok(!(key in p));
  const msg={id:'them',levelId:g.level.id,alive:true,progress:69};
  mp._handleMessage(JSON.stringify({...msg,t:'lane'}));
  mp._handleMessage(JSON.stringify({...msg,t:'pos',x:4,y:9}));
  assert.equal(mp.players[0].progress,69);assert.equal(mp.remoteStates.size,0);
  assert.equal(mp.getSameLevelPeers(g.level.id).length,0);
});

check('V5: parcel stays put, punishes a rush and permits a grounded jump',()=>{
  for(const jump of [false,true]){
    const g=new T.GameEngine();g.loadLevel(T.circuitLevel('NET-C1'));
    g.receiveRemotePrank('spike_parcel');
    const parcel=g.gambit.props.find(o=>o.kind==='fang'),x=parcel.x;
    assert.ok(x>g.player.x+135&&parcel.age<0);
    for(let i=0;i<100&&g.player.alive&&g.player.x<x+34;i++){
      const d=x-g.player.x;
      g.step({right:true,jumpPressed:jump&&d<68&&g.player.onGround,jumpHeld:jump&&d<68});
      assert.equal(parcel.x,x);
    }
    assert.equal(g.player.alive,jump);
    if(jump)assert.ok(g.player.x>=x+34&&!g.airUsed);
    else assert.equal(g.player.deathCause,'spike');
  }
});

check('V5: circuit results and retries bypass solo records',()=>{
  const app=Object.create(T.TrustNothingApp.prototype),lv=T.circuitLevel('NET-C3'),nodes={},sent=[];
  const data=T.createDefaultSave(),before=JSON.stringify(data);
  Object.assign(app,{save:{data},engine:{level:lv,player:{x:80,y:424}},sessionDeaths:0,playMode:'circuit',
    root:{querySelector:id=>nodes[id]??={classList:{remove(){}},dataset:{}}},
    mp:{isConnected:()=>true,sendDeath:id=>sent.push(id),sendClear:id=>sent.push(id)},_updateMpInGameBar(){}});
  app._onPlayerDeath('pit');app._onLevelClear(19);
  assert.deepEqual(sent,[lv.id,lv.id]);assert.equal(JSON.stringify(data),before);
});

check('V5: same-chapter deaths, overlapped retries and distinct circuit intros',()=>{
  const heard=[],s={speak:t=>heard.push(t)},n=new T.NarratorSystem(T.createDefaultSettings(),s);
  const enter=levelId=>n.emit('level_enter',{levelId,chapter:1});
  enter('1-1');enter('1-2');
  const die=()=>n.emit('death_at_spot',{levelId:'1-2',cause:'spike',x:290,y:420});
  die();assert.ok(T.EVENT_LINES.death_spike.some(l=>l.zh===heard.at(-1)));
  s.talking=true;die();die();s.talking=false;
  n.update(99);assert.equal(heard.length,2);
  die();assert.ok(T.EVENT_LINES.same_spot.some(l=>l.zh===heard.at(-1)));
  die();assert.equal(heard.length,3);
  enter('NET-C1');enter('NET-C1');enter('NET-C2');
  assert.equal(heard.length,5);assert.notEqual(heard[3],heard[4]);
  for(const text of heard)assert.ok(T.DUB_CLIPS.has(text));
});

// 1. HTML build & syntax integrity
check('Single-file HTML contains script, zero unclosed </script> & lean bundle (< 2 MB)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'v2_trust_nothing.html'), 'utf8');
  const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('<title>別相信任何東西 V5.4.0 | Trust Nothing</title>'), 'Title should be V5.4.0');
  assert.equal((html.match(/<\/script>/gi) || []).length, 1, 'Exactly one closing script tag');
  assert.ok(Buffer.byteLength(html, 'utf8') < 2_000_000, `v2_trust_nothing.html too large: ${Buffer.byteLength(html, 'utf8')}`);
  assert.ok(Buffer.byteLength(idxHtml, 'utf8') < 2_000_000, `index.html too large: ${Buffer.byteLength(idxHtml, 'utf8')}`);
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

check('All 82 traps registered, have behavior case, renderer case & campaign usage', () => {
  assert.equal(T.TRAP_REGISTRY.length, 82);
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

check('Translations cover key zh-TW & en parity & 42 achievements', () => {
  const zhKeys = Object.keys(T.TRANSLATIONS['zh-TW']).sort();
  const enKeys = Object.keys(T.TRANSLATIONS.en).sort();
  assert.deepEqual(zhKeys, enKeys, 'zh-TW and en translation keys must match');
  assert.equal(T.ACHIEVEMENTS.length, 42);
  assert.equal(new Set(T.ACHIEVEMENTS.map(a=>a.id)).size,42);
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
  mp.mode='coop_ghost';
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

check('Chaos keeps map triggers local and charges each kind only on matching server confirmation', () => {
  const out = [], reasons = [];
  let fired = 0;
  const mp = new T.MultiplayerClient({onRemoteTrap:()=>fired++,onShotResult:r=>reasons.push(r)});
  mp.ws = {readyState:1, send:s=>out.push(JSON.parse(s))};
  const receive = obj => mp._handleMessage(JSON.stringify(obj));
  receive({t:'welcome',mode:'chaos',you:{id:'me',levelId:'1-1'}});
  mp.sendTrapTrigger('1-1','t1');
  receive({t:'trap',trapId:'t1'});
  assert.equal(fired,0);
  assert.equal(out.length,0);
  assert.ok(mp.sendPrank('missile'));
  assert.ok(!mp.sendPrank('missile'));
  assert.ok(mp.sendPrank('ice_feet','all'));
  assert.equal(out.length,2);
  assert.equal(out[1].targetMode,'all');
  assert.equal(mp.chargesFor('missile'),1);
  receive({t:'prank_ack',seq:out[0].seq,stock:{...mp.stock,missile:0}});
  receive({t:'prank_ack',seq:out[0].seq,stock:{...mp.stock,missile:2}});
  receive({t:'prank_ack',seq:out[1].seq,reason:'target',stock:mp.stock});
  assert.equal(mp.chargesFor('ice_feet'),1);
  assert.equal(mp.chargesFor('missile'),0);
  assert.ok(!mp.sendPrank('missile'));
  assert.equal(mp.prankCharges,6);
  assert.equal(reasons.at(-1),'target');
  receive({t:'prank_stock',stock:{...mp.stock,missile:1,ice_feet:2}});
  assert.equal(mp.chargesFor('ice_feet'),2);
  assert.equal(mp.prankCharges,7);
  receive({t:'mode',mode:'tournament'});
  mp.sendTrapTrigger('1-1','t1');
  assert.equal(out.at(-1).t,'trap');
  receive({t:'trap',trapId:'t1'});
  assert.equal(fired,1);
});

check('Cup puzzle isolation: another runner cannot permanently lock the 1-6 waiting gate or consume a key',()=>{
  for(const id of ['1-6','3-4','2-8']){
    const g=new T.GameEngine();
    g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
    const t=g.traps.find(o=>['patience_gate','true_key','flee_item'].includes(o.type));
    assert.ok(t && !T.CUP_HAZARDS.has(t.type));
    g.fireRemoteTrap(t.id,'Runner');
    assert.equal(t.triggered,false,id);
    if(id==='1-6'){
      Object.assign(g.player,{x:t.x-23,y:424,vx:0,vy:0,onGround:true});
      for(let n=0;n<220;n++)T.updateTraps(g,1/60,{});
      assert.ok(!t.solid && t.triggered);
    }
  }
});
check('Five mode cards, isolated board times, same-stage wipe filter and tournament reset',()=>{
  const app=new T.TrustNothingApp(),mp=app.mp;
  assert.equal(new Set(['coop_ghost','shared_fate','chaos','director','tournament'].map(m=>app._modeRules(m))).size,5);
  let hits=0;
  mp.you={id:'b'};mp.onTeamWipe=()=>hits++;
  const send=o=>mp._handleMessage(JSON.stringify(o));
  send({t:'team_wipe',byId:'a',affected:['c']});
  send({t:'team_wipe',byId:'a',affected:['b','c']});
  assert.equal(hits,1);
  mp.onRemoteClear=mp.onRoster=()=>{};
  for(const [time,deaths] of [[8,2],[9,0],[8,1]])send({t:'clear',name:'J',levelId:'1-1',time,deaths});
  assert.equal(mp.records.length,1);assert.equal(mp.records[0].deaths,1);
  send({t:'tournament_start',stages:['1-4','1-7','1-6'],idx:0});
  mp.tournamentCharges=0;
  send({t:'tournament_start',stages:['1-4','1-7','1-6'],idx:1});
  assert.equal(mp.chargesFor('missile'),1);
  send({t:'mode',mode:'coop_ghost'});assert.equal(mp.tournament,null);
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

// 7. V3.2 Range-tracking traps
check('proximity_seeker transitions idle -> lock -> chase -> return when escaped', () => {
  const tiles = T.buildArena(30, 14, 12);
  const lv = T.makeLevel({
    id: 'test-ps', chapter: 2, index: 1, nameZh: 'PS', nameEn: 'PS', hintZh: '', hintEn: '',
    width: 30, height: 14, spawn: { x: 60, y: 300 }, exit: { x: 800, y: 300 }, tiles,
    traps: [{ id: 'ps1', type: 'proximity_seeker', x: 240, y: 240, w: 26, h: 26, props: { range: 140, lockTime: 0.2, leashRange: 180, speed: 160 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  const ps = eng.traps[0];
  assert.equal(ps.phase, 0, 'Starts idle');
  eng.player.x = 200; eng.player.y = 240;
  eng.step({}, T.FIXED_DT);
  assert.equal(ps.phase, 1, 'Locks on inside radar range');
  for (let i = 0; i < 20; i++) eng.step({}, T.FIXED_DT);
  assert.equal(ps.phase, 2, 'Enters chase phase after lockTime');
  const chaseX = ps.x;
  eng.player.x = 760; eng.player.y = 300; // escape beyond leash
  eng.step({}, T.FIXED_DT);
  assert.equal(ps.phase, 3, 'Returns to post when player escapes leash');
  assert.ok(chaseX !== ps.ox || ps.timer === 0);
});

check('tracking_laser blocks on solid walls and hits exposed players', () => {
  const tiles = T.buildArena(24, 14, 12);
  tiles[11][8] = 1; // solid wall on floor between x=240..270 at y=330..360
  const lv = T.makeLevel({
    id: 'test-tl', chapter: 4, index: 1, nameZh: 'TL', nameEn: 'TL', hintZh: '', hintEn: '',
    width: 24, height: 14, spawn: { x: 300, y: 334 }, exit: { x: 640, y: 334 }, tiles,
    traps: [{ id: 'tl1', type: 'tracking_laser', x: 150, y: 330, w: 30, h: 30, props: { range: 260, chargeTime: 0.4, fireTime: 0.25 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  for (let i = 0; i < 40; i++) eng.step({}, T.FIXED_DT);
  assert.equal(eng.player.alive, true, 'Wall must block tracking_laser beam');

  // Open angled sightline test (laser above tracks standing player below)
  const openTiles = T.buildArena(24, 14, 12);
  const lv2 = T.makeLevel({
    id: 'test-tl2', chapter: 4, index: 1, nameZh: 'TL2', nameEn: 'TL2', hintZh: '', hintEn: '',
    width: 24, height: 14, spawn: { x: 260, y: 334 }, exit: { x: 640, y: 334 }, tiles: openTiles,
    traps: [{ id: 'tl2', type: 'tracking_laser', x: 150, y: 270, w: 30, h: 30, props: { range: 260, chargeTime: 0.55, fireTime: 0.25 } }]
  });
  const eng2 = new T.GameEngine();
  eng2.loadLevel(lv2);
  for (let i = 0; i < 46; i++) eng2.step({}, T.FIXED_DT);
  assert.equal(eng2.player.alive, false, 'Exposed player should be hit by tracking_laser beam');
});

check('radar_spike_zone tracks player X and erupts lethal spikes', () => {
  const tiles = T.buildArena(24, 14, 12);
  const lv = T.makeLevel({
    id: 'test-rsz', chapter: 3, index: 1, nameZh: 'RSZ', nameEn: 'RSZ', hintZh: '', hintEn: '',
    width: 24, height: 14, spawn: { x: 220, y: 334 }, exit: { x: 640, y: 334 }, tiles,
    traps: [{ id: 'rsz1', type: 'radar_spike_zone', x: 150, y: 240, w: 240, h: 120, props: { lockTime: 0.25, eruptTime: 0.3, spikeH: 48 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  for (let i = 0; i < 22; i++) eng.step({}, T.FIXED_DT);
  assert.equal(eng.player.alive, false, 'Stationary player inside radar_spike_zone should be impaled');
});

check('vortex_tracker applies radial pull velocity inside range', () => {
  const tiles = T.buildArena(24, 14, 12);
  const lv = T.makeLevel({
    id: 'test-vt', chapter: 5, index: 1, nameZh: 'VT', nameEn: 'VT', hintZh: '', hintEn: '',
    width: 24, height: 14, spawn: { x: 300, y: 280 }, exit: { x: 640, y: 280 }, tiles,
    traps: [{ id: 'vt1', type: 'vortex_tracker', x: 210, y: 270, w: 36, h: 36, props: { range: 160, pull: 260 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  const startX = eng.player.x;
  for (let i = 0; i < 6; i++) eng.step({}, T.FIXED_DT);
  assert.ok(eng.player.x < startX - 1.5, `Expected leftward pull toward vortex, startX=${startX}, x=${eng.player.x}`);
});

// 8. PWA & Mobile App Shell integrity
check('PWA manifest, service worker, icons (<30KB) and template meta tags exist', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  const apple = fs.readFileSync(path.join(ROOT,'apple-touch-icon.png'));
  assert.equal(apple.readUInt32BE(16),180);
  assert.equal(apple.readUInt32BE(20),180);
  assert.ok(fs.readFileSync(path.join(ROOT,'sw.js'),'utf8').includes('./apple-touch-icon.png'));
  assert.equal(manifest.orientation, 'landscape');
  assert.ok(Array.isArray(manifest.display_override) && manifest.display_override.includes('fullscreen') && manifest.display_override.includes('standalone'));
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  assert.ok(fs.existsSync(path.join(ROOT, 'sw.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'icon.svg')));
  const s192 = fs.statSync(path.join(ROOT, 'icon-192.png')).size;
  const s512 = fs.statSync(path.join(ROOT, 'icon-512.png')).size;
  assert.ok(s192 > 500 && s192 < 30000, `icon-192.png size out of range: ${s192}`);
  assert.ok(s512 > 1000 && s512 < 30000, `icon-512.png size out of range: ${s512}`);
  const tpl = fs.readFileSync(path.join(ROOT, 'template.html'), 'utf8');
  assert.ok(tpl.includes('viewport-fit=cover') && tpl.includes('manifest.webmanifest') && tpl.includes('apple-touch-icon'));
});

check('Safari on iPhone and desktop-style iPad gets an install guide even in browser fullscreen', () => {
  const app = Object.create(T.TrustNothingApp.prototype);
  const old = sandbox.matchMedia;
  try {
    sandbox.matchMedia = q => ({matches:q.includes('fullscreen')});
    for (const device of [{userAgent:'iPhone'}, {userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}]) {
      sandbox.navigator = device;
      assert.equal(app._isAppleMobile(),true);
      assert.equal(app._isStandaloneApp(),false);
      device.standalone = true;
      assert.equal(app._isStandaloneApp(),true);
    }
    sandbox.navigator = {userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:0};
    assert.equal(app._isAppleMobile(),false);
    assert.match(T.TRANSLATIONS['zh-TW'].installIosSteps,/編輯動作.*\n.*打開為網頁 App/);
  } finally {
    sandbox.matchMedia = old;
    delete sandbox.navigator;
  }
});

// 9. Multiplayer V3.2 checks
check('Multiplayer V3.2 supports 4 modes, 6 pranks, countdown freeze, team wipe & progress tracking', () => {
  const worker = fs.readFileSync(path.join(ROOT, 'multiplayer/src/index.js'), 'utf8');
  for (const m of ['coop_ghost', 'chaos', 'shared_fate', 'tournament']) {
    assert.ok(worker.includes(`'${m}'`), `Worker missing mode: ${m}`);
  }
  for (const p of ['fake_countdown', 'fake_death', 'hud_scramble', 'missile', 'reverse_brief', 'ice_feet']) {
    assert.ok(worker.includes(`'${p}'`), `Worker missing prank: ${p}`);
  }

  const lv = T.ALL_LEVELS[0];
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  eng.raceCountdownTimer = 2.0;
  const x0 = eng.player.x;
  eng.step({ right: true }, T.FIXED_DT);
  assert.equal(eng.player.x, x0, 'Player must stay frozen during race countdown');

  eng.raceCountdownTimer = 0;
  eng.receiveRemotePrank('reverse_brief', 'Alice');
  assert.ok(eng.tempReverseTimer > 0);
  eng.step({}, T.FIXED_DT);
  assert.equal(eng.frameReverseControls, true, 'reverse_brief must invert controls');

  eng.receiveRemotePrank('ice_feet', 'Alice');
  assert.ok(eng.tempIceTimer > 0);
  eng.step({}, T.FIXED_DT);
  assert.equal(eng.frameFrictionMode, 'ice', 'ice_feet must apply ice friction');

  eng.triggerTeamWipe('Bob');
  assert.equal(eng.player.alive, false);
  assert.equal(eng.player.deathCause, 'team_wipe');

  // Verify progress relay calculation for left-going and right-going levels
  const mp = new T.MultiplayerClient();
  let sentPayload = null;
  mp.status = 'connected';
  mp.ws = { readyState: 1, send: (s) => { sentPayload = JSON.parse(s); } };
  eng.player.alive = true;
  eng.player.x = (lv.spawn.x + lv.exit.x) * 0.5;
  mp.sendPosition(eng, true);
  assert.ok(sentPayload && sentPayload.progress >= 45 && sentPayload.progress <= 55, `Expected ~50% progress, got ${sentPayload?.progress}`);
});

// 10. V3.3 Mobile Adaptation: Viewport2D & Multi-touch InputManager isolation
check('Viewport2D caps DPR at 2, expands mobile aspect ratios cleanly & round-trips letterbox screenToWorld', () => {
  const prevDpr = sandbox.window.devicePixelRatio;
  sandbox.window.devicePixelRatio = 3;
  try {
    let mockRect = { left: 10, top: 20, width: 844, height: 390 };
    const mockCanvas = {
      width: 0, height: 0,
      getContext: () => ({ setTransform() {}, fillRect() {}, save() {}, beginPath() {}, rect() {}, clip() {}, restore() {} }),
      getBoundingClientRect: () => mockRect
    };
    const vp = new T.Viewport2D(mockCanvas, {
      designWidth: 960, designHeight: 540, portraitDesignWidth: 640, portraitDesignHeight: 540, mode: 'expand', maxDpr: 2
    });
    assert.equal(vp.dpr, 2, 'DPR must cap at maxDpr=2 even on DPR=3 displays');
    assert.equal(mockCanvas.width, 1688);
    assert.equal(mockCanvas.height, 780);
    assert.equal(vp.isPortrait, false);
    assert.ok(vp.worldWidth > 960 && Math.abs(vp.worldHeight - 540) < 0.01 && vp.offsetX === 0);

    // Portrait 390x844 expand
    mockRect = { left: 0, top: 0, width: 390, height: 844 };
    vp.resize();
    assert.equal(vp.isPortrait, true);
    assert.equal(mockCanvas.width, 780);
    assert.ok(Math.abs(vp.worldWidth - 640) < 0.01 && vp.worldHeight > 540);

    // Tablet 768x1024 expand
    mockRect = { left: 0, top: 0, width: 768, height: 1024 };
    vp.resize();
    assert.equal(vp.isPortrait, true);
    assert.ok(Math.abs(vp.worldWidth - 640) < 0.01 && vp.worldHeight > 800);

    // Letterbox screenToWorld round-trip accuracy with huge portrait letterbox bars
    const lbCanvas = {
      width: 0, height: 0,
      getContext: () => ({ setTransform() {}, fillRect() {}, save() {}, beginPath() {}, rect() {}, clip() {}, restore() {} }),
      getBoundingClientRect: () => ({ left: 12, top: 48, width: 376, height: 560 })
    };
    const lb = new T.Viewport2D(lbCanvas, { designWidth: 960, designHeight: 540, mode: 'letterbox', maxDpr: 2 });
    const centerClientX = 12 + lb.offsetX + 480 * lb.scale;
    const centerClientY = 48 + lb.offsetY + 270 * lb.scale;
    const wCenter = lb.screenToWorld(centerClientX, centerClientY);
    assert.ok(Math.abs(wCenter.x - 480) < 0.01 && Math.abs(wCenter.y - 270) < 0.01, `Center mismatch: ${JSON.stringify(wCenter)}`);
    const corner = lb.screenToWorld(12 + lb.offsetX + 960 * lb.scale, 48 + lb.offsetY + 540 * lb.scale);
    assert.ok(Math.abs(corner.x - 960) < 0.01 && Math.abs(corner.y - 540) < 0.01, `Corner mismatch: ${JSON.stringify(corner)}`);
  } finally {
    sandbox.window.devicePixelRatio = prevDpr;
  }
});

check('InputManager isolates multi-touch joystick and jump pointers without interrupting movement', () => {
  function makeMockEl(rect) {
    const listeners = {};
    const cls = new Set();
    return {
      style: { transform: '' },
      classList: {
        add: (...a) => a.forEach((x) => cls.add(x)),
        remove: (...a) => a.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f ? cls.add(x) : cls.delete(x)),
        contains: (x) => cls.has(x)
      },
      getBoundingClientRect: () => rect,
      setPointerCapture: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatch: (ev, e) => (listeners[ev] || []).forEach((fn) => fn({ preventDefault() {}, ...e }))
    };
  }
  const im = new T.InputManager({ keybinds: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', restart: 'KeyR', pause: 'Escape' } });
  const joy = makeMockEl({ left: 0, top: 700, width: 120, height: 120 });
  const knob = makeMockEl({ left: 35, top: 735, width: 50, height: 50 });
  const jump = makeMockEl({ left: 280, top: 720, width: 80, height: 80 });
  im.bindJoystick(joy, knob);
  im.bindActionButton(jump, 'jump');

  // Finger 1 holds joystick right
  joy.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 760 });
  assert.equal(im.touchState.right, true, 'Joystick finger 1 should hold right');
  assert.equal(joy.classList.contains('dir-right'), true);

  // Finger 2 taps Jump twice while Finger 1 stays down
  jump.dispatch('pointerdown', { pointerId: 2, clientX: 320, clientY: 760 });
  const s1 = im.sample();
  assert.equal(s1.right, true);
  assert.equal(s1.jumpPressed, true);
  jump.dispatch('pointerup', { pointerId: 2 });
  assert.equal(im.touchState.right, true, 'Releasing jump finger 2 must NOT stop joystick finger 1');

  jump.dispatch('pointerdown', { pointerId: 3, clientX: 320, clientY: 760 });
  const s2 = im.sample();
  assert.equal(s2.right, true);
  assert.equal(s2.jumpPressed, true);
  jump.dispatch('pointerup', { pointerId: 3 });

  // Finger 1 releases joystick
  joy.dispatch('pointerup', { pointerId: 1 });
  assert.equal(im.touchState.right, false, 'Releasing joystick finger 1 should clear right');
  assert.equal(knob.style.transform, 'translate(-50%, -50%)');
});

check('touchLayout defaults to docked and validateAndMigrateSave handles floating and invalid values', () => {
  const defs = T.createDefaultSettings();
  assert.equal(defs.touchLayout, 'docked', 'Default touchLayout should be docked');

  const floatingSave = T.validateAndMigrateSave({
    version: 3,
    unlockedLevel: 1,
    settings: { touchLayout: 'floating' }
  });
  assert.equal(floatingSave.settings.touchLayout, 'floating', 'Should preserve floating layout');

  const invalidSave = T.validateAndMigrateSave({
    version: 3,
    unlockedLevel: 1,
    settings: { touchLayout: 'nonsense' }
  });
  assert.equal(invalidSave.settings.touchLayout, 'docked', 'Should fall back invalid touchLayout to docked');

  const missingSave = T.validateAndMigrateSave({
    version: 2,
    unlockedLevel: 2,
    settings: {}
  });
  assert.equal(missingSave.settings.touchLayout, 'docked', 'Should migrate legacy save without touchLayout to docked');
});

// 11. V3.4 Dual-End & MP QA Fixes
check('InputManager.bindFloatingJoystick snaps origin, triggers autoSprint at >=92%, and isolates multi-touch jump', () => {
  function makeMockEl(rect) {
    const listeners = {};
    const cls = new Set();
    return {
      style: { transform: '', left: '', top: '' },
      classList: {
        add: (...a) => a.forEach((x) => cls.add(x)),
        remove: (...a) => a.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f ? cls.add(x) : cls.delete(x)),
        contains: (x) => cls.has(x)
      },
      getBoundingClientRect: () => rect,
      setPointerCapture: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatch: (ev, e) => (listeners[ev] || []).forEach((fn) => fn({ preventDefault() {}, ...e }))
    };
  }
  const im = new T.InputManager({
    isTouchDevice: true,
    keybinds: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', restart: 'KeyR', pause: 'Escape' }
  });
  const zone = makeMockEl({ left: 0, top: 680, width: 180, height: 150 });
  const base = makeMockEl({ left: 30, top: 695, width: 120, height: 120 });
  const knob = makeMockEl({ left: 65, top: 730, width: 50, height: 50 });
  const jump = makeMockEl({ left: 260, top: 700, width: 80, height: 80 });
  im.bindFloatingJoystick(zone, base, knob);
  im.bindActionButton(jump, 'jump');

  zone.dispatch('pointerdown',{pointerId:8,clientX:3,clientY:699});
  assert.equal(im.touchState.left,false,'the first edge touch is neutral');
  zone.dispatch('pointermove',{pointerId:8,clientX:3,clientY:820});
  assert.equal(im.touchAutoSprint,false,'vertical drags never sprint');
  im.settings.touchSprint=false;
  zone.dispatch('pointermove',{pointerId:8,clientX:113,clientY:820});
  assert.equal(im.touchAutoSprint,false);
  assert.equal(im.touchState.right,true);
  zone.dispatch('pointercancel',{pointerId:8});
  assert.equal(im.touchState.right,false);
  im.settings.touchSprint=true;

  assert.equal(base.classList.contains('is-idle'), true, 'Should start idle');
  // Touch near left side of zone to verify dynamic origin snap
  zone.dispatch('pointerdown', { pointerId: 10, clientX: 60, clientY: 755 });
  assert.equal(base.classList.contains('is-idle'), false);
  assert.equal(base.classList.contains('is-active'), true);
  assert.ok(base.style.left !== '' && base.style.top !== '', 'Dynamic origin should reposition joystick base');

  // Drag far right (>=92% radius) to trigger autoSprint
  zone.dispatch('pointermove', { pointerId: 10, clientX: 130, clientY: 755 });
  assert.equal(im.touchState.right, true);
  assert.equal(im.touchAutoSprint, true, 'Full tilt should enable touchAutoSprint');
  assert.equal(base.classList.contains('is-sprinting'), true);

  // Concurrent jump tap must not disturb joystick
  jump.dispatch('pointerdown', { pointerId: 11, clientX: 300, clientY: 740 });
  const sample = im.sample();
  assert.equal(sample.right, true);
  assert.equal(sample.autoSprint, true);
  assert.equal(sample.jumpPressed, true);
  jump.dispatch('pointerup', { pointerId: 11 });
  assert.equal(im.touchState.right, true);
  assert.equal(im.touchAutoSprint, true);

  // Releasing joystick resets idle & autoSprint
  zone.dispatch('pointercancel', { pointerId: 10 });
  assert.equal(im.touchState.right, false);
  assert.equal(im.touchAutoSprint, false);
  assert.equal(base.classList.contains('is-idle'), true);
  assert.equal(base.classList.contains('is-sprinting'), false);
});

check('GameEngine touch compensation boosts coyote/buffer/autoSprint only when isTouchDevice is true', () => {
  const tiles = T.buildArena(24, 12, 10);
  const lv = T.makeLevel({
    id: 'test-touch-comp', chapter: 1, index: 1, nameZh: 'TC', nameEn: 'TC', hintZh: '', hintEn: '',
    width: 24, height: 12, spawn: { x: 80, y: 274 }, exit: { x: 640, y: 274 }, tiles, traps: []
  });

  const pc = new T.GameEngine({ isTouchDevice: false });
  pc.loadLevel(lv);
  pc.step({}, T.FIXED_DT); // settle onto floor
  pc.step({ right: true, autoSprint: true }, T.FIXED_DT);
  assert.ok(Math.abs(pc.player.coyoteTimer - 0.10) < 0.001, `PC coyoteTimer expected 0.10, got ${pc.player.coyoteTimer}`);
  const pcSpeed = pc.player.vx;
  pc.player.onGround = false;
  pc.player.coyoteTimer = 0;
  pc.player.airJumpsLeft = 0;
  pc.step({ right: true, jumpPressed: true }, T.FIXED_DT);
  assert.ok(Math.abs(pc.player.jumpBufferTimer - 0.10) < 0.001, `PC jumpBufferTimer expected 0.10, got ${pc.player.jumpBufferTimer}`);

  const touch = new T.GameEngine({ isTouchDevice: true });
  touch.loadLevel(lv);
  touch.step({}, T.FIXED_DT); // settle onto floor
  touch.step({ right: true, autoSprint: true }, T.FIXED_DT);
  assert.ok(Math.abs(touch.player.coyoteTimer - 0.14) < 0.001, `Touch coyoteTimer expected 0.14, got ${touch.player.coyoteTimer}`);
  const touchSpeed = touch.player.vx;
  assert.ok(touchSpeed > pcSpeed, `Touch autoSprint should accelerate faster (${touchSpeed} vs ${pcSpeed})`);
  touch.player.onGround = false;
  touch.player.coyoteTimer = 0;
  touch.player.airJumpsLeft = 0;
  touch.step({ right: true, autoSprint: true, jumpPressed: true }, T.FIXED_DT);
  assert.ok(Math.abs(touch.player.jumpBufferTimer - 0.15) < 0.001, `Touch jumpBufferTimer expected 0.15, got ${touch.player.jumpBufferTimer}`);

  // Verify cloneState preserves isTouchDevice
  assert.equal(touch.cloneState().isTouchDevice, true);
  assert.equal(pc.cloneState().isTouchDevice, false);
});

check('MultiplayerClient roster updates all mp.you fields and sendPosition flushes reset progress', () => {
  const mp = new T.MultiplayerClient();
  mp.you = { id: 'me', name: 'Alpha', isHost: false, ready: false, deaths: 0, progress: 0, blame: 0 };
  mp._handleMessage(JSON.stringify({
    t: 'roster',
    room: 'V34X',
    mode: 'shared_fate',
    players: [
      { id: 'me', name: 'Alpha', isHost: true, ready: true, deaths: 3, progress: 64, blame: 2, clears: 1 }
    ]
  }));
  assert.equal(mp.you.isHost, true);
  assert.equal(mp.you.ready, true);
  assert.equal(mp.you.deaths, 3);
  assert.equal(mp.you.progress, 64);
  assert.equal(mp.you.blame, 2);
  assert.equal(mp.ready, true);

  let lastMsg = null;
  mp.status = 'connected';
  mp.ws = { readyState: 1, send: (s) => { lastMsg = JSON.parse(s); } };
  const lv = T.ALL_LEVELS[0];
  const eng = new T.GameEngine();
  eng.loadLevel(lv);
  eng.player.x = (lv.spawn.x + lv.exit.x) * 0.5;
  mp.sendPosition(eng, true);
  assert.ok(lastMsg.progress >= 45);
  // Immediately simulate reset back to spawn within throttle window -> must bypass throttle!
  eng.player.x = lv.spawn.x;
  mp.sendPosition(eng, false);
  assert.equal(lastMsg.progress, 0, 'Reset back to 0% progress must bypass throttle');

  // Verify incoming pos(0%) and death reset remote players[].progress
  mp.players = [{ id: 'p2', name: 'Beta', progress: 42, levelId: '1-2', color: '#f43f5e' }];
  mp._handleMessage(JSON.stringify({ t: 'pos', id: 'p2', name: 'Beta', color: '#f43f5e', levelId: '1-2', x: 64, y: 450, progress: 0, alive: true }));
  assert.equal(mp.players[0].progress, 0, 'Incoming pos with progress 0 must clear players[].progress');
  mp.players[0].progress = 36;
  mp._handleMessage(JSON.stringify({ t: 'death', id: 'p2', name: 'Beta', color: '#f43f5e', levelId: '1-2', cause: 'pit' }));
  assert.equal(mp.players[0].progress, 0, 'Incoming death must clear players[].progress');
});

check('Cloudflare Worker excludes closing socket on host migration and resets tournament deaths', () => {
  const worker = fs.readFileSync(path.join(ROOT, 'multiplayer/src/index.js'), 'utf8');
  assert.ok(worker.includes("version: '5.0.0'"), 'Worker health version should be 5.0.0');
  assert.ok(worker.includes('_getActiveSockets(excludeWs = null)'), 'Worker must filter closing sockets');
  assert.ok(worker.includes('this._broadcastRoster(ws)'), 'webSocketClose/Error must exclude closing socket');
  assert.ok(worker.includes('m.deaths = 0;'), 'tournament_start must reset player deaths');
  assert.ok(worker.includes('meta.progress = 0;'), 'death must reset meta.progress');
  assert.ok(worker.includes('m.progress = 0;'), 'shared_fate team wipe must reset socket progress');
});

check('SaveManager defaults enforceLandscape to true, migrates legacy saves, and preserves explicit opt-out', () => {
  const fresh = T.createDefaultSettings();
  assert.equal(fresh.enforceLandscape, true);
  assert.equal(fresh.enforceLandscapeMigrated, true);

  // Legacy save without enforceLandscapeMigrated should migrate to true
  const legacy = T.validateAndMigrateSave({
    version: 3,
    unlockedLevel: 1,
    settings: { enforceLandscape: false }
  });
  assert.equal(legacy.settings.enforceLandscape, true, 'Legacy save must migrate enforceLandscape to true');
  assert.equal(legacy.settings.enforceLandscapeMigrated, true);

  // New save where user explicitly turned it off must stay false
  const optOut = T.validateAndMigrateSave({
    version: 3,
    unlockedLevel: 1,
    settings: { enforceLandscape: false, enforceLandscapeMigrated: true }
  });
  assert.equal(optOut.settings.enforceLandscape, false, 'Explicit opt-out after migration must be preserved');
  assert.equal(optOut.settings.enforceLandscapeMigrated, true);

  // Verify touchSize allows up to 1.5
  const big = T.validateAndMigrateSave({ version: 3, unlockedLevel: 1, settings: { touchSize: 1.5 } });
  assert.equal(big.settings.touchSize, 1.5);
  const clamped = T.validateAndMigrateSave({ version: 3, unlockedLevel: 1, settings: { touchSize: 2.0 } });
  assert.equal(clamped.settings.touchSize, 1.5);
});

check('Worker Origin whitelist, dynamic CORS, sliding-window & WebSocket rate limiters work properly', () => {
  const allowed = MpSec.parseAllowedOrigins('https://liu11-21.github.io/, https://alt.example.com');
  assert.equal(MpSec.isOriginAllowed('https://liu11-21.github.io', allowed), true);
  assert.equal(MpSec.isOriginAllowed('https://liu11-21.github.io/', allowed), true);
  assert.equal(MpSec.isOriginAllowed('https://alt.example.com', allowed), true);
  assert.equal(MpSec.isOriginAllowed('https://evil.example', allowed), false);
  assert.equal(MpSec.isOriginAllowed('', allowed), false);

  const okCors = MpSec.buildCorsHeaders('https://liu11-21.github.io', allowed);
  assert.equal(okCors['Access-Control-Allow-Origin'], 'https://liu11-21.github.io');
  assert.equal(okCors.Vary, 'Origin');
  const badCors = MpSec.buildCorsHeaders('https://evil.example', allowed);
  assert.equal(badCors['Access-Control-Allow-Origin'], undefined);
  assert.equal(badCors.Vary, 'Origin');

  const lim = MpSec.createSlidingWindowLimiter({ maxKeys: 10 });
  assert.equal(lim.check('ip:1', 3, 1000, 1000).allowed, true);
  assert.equal(lim.check('ip:1', 3, 1000, 1100).allowed, true);
  assert.equal(lim.check('ip:1', 3, 1000, 1200).allowed, true);
  const blocked = lim.check('ip:1', 3, 1000, 1300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(lim.check('ip:1', 3, 1000, 2001).allowed, true, 'Limiter must recover after window expires');
  lim.setBlockedUntil('ip:block', 10000, 5000);
  const cachedBlock = lim.check('ip:block', 30, 60000, 5000);
  assert.equal(cachedBlock.allowed, false);
  assert.equal(cachedBlock.retryAfterSec, 5);
  assert.equal(lim.check('ip:block', 30, 60000, 10001).allowed, true, 'Blocked key must recover after expiry');

  const wsState = { winStart: 0, count: 0, lastChatAt: 0, lastEmoteAt: 0, lastClearAt: 0 };
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'chat', 1000), 'ok');
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'chat', 1200), 'drop', 'Rapid chat must be dropped');
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'emote', 1250), 'ok');
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'emote', 1400), 'drop', 'Rapid emote must be dropped');
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'clear', 1450), 'ok');
  assert.equal(MpSec.checkSocketMessageRate(wsState, 'clear', 1600), 'drop', 'Rapid clear must be dropped');
  const burstState = { winStart: 0, count: 0, lastChatAt: 0, lastEmoteAt: 0, lastClearAt: 0 };
  let dropCount = 0;
  let closeCount = 0;
  for (let i = 0; i < 85; i++) {
    const v = MpSec.checkSocketMessageRate(burstState, 'pos', 5000);
    if (v === 'drop') dropCount++;
    if (v === 'close') closeCount++;
  }
  assert.ok(dropCount > 0 && closeCount > 0, `Expected soft drops and hard close on burst, got drop=${dropCount} close=${closeCount}`);

  const toml = fs.readFileSync(path.join(ROOT, 'multiplayer/wrangler.toml'), 'utf8');
  assert.ok(toml.includes('ALLOWED_ORIGINS'), 'wrangler.toml must configure ALLOWED_ORIGINS');
  assert.ok(toml.includes('HTTP_RATE_LIMITER') && toml.includes('ROOM_RATE_LIMITER'), 'wrangler.toml must bind both rate limiters');
  const worker = fs.readFileSync(path.join(ROOT, 'multiplayer/src/index.js'), 'utf8');
  assert.ok(!worker.includes("'Access-Control-Allow-Origin': '*'"), 'Worker must never return wildcard CORS');
  assert.ok(worker.includes('const { ip: _omitIp, ...publicYou } = meta;'), 'Worker must strip ip from welcome.you');
  assert.ok(worker.includes('idFromName(`rl:${clientIp}`)'), 'Worker must use strict per-IP DO rate limiter key');
  assert.ok(worker.includes('_initRoomDb()'), 'TrustRoom must lazily initialize SQLite DB');
  assert.ok(worker.includes("url.hostname === 'rl.internal' && url.pathname === '/__rl'"), 'TrustRoom must guard internal /__rl endpoint');
});

check('V3.5 new traps (falling_text, launch_floor, mimic_cloud, conveyor_betray, bumper_wall, rebel_sign) behave as specified', () => {
  // 1. falling_text: rattle -> lethal drop -> flush walkable solid block
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-ft', chapter: 1, index: 1, nameZh: 'FT', nameEn: 'FT', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'ft1', type: 'falling_text', x: 210, y: 120, w: 120, h: 28, props: { range: 70, rattleTime: 0.16, speed: 300 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 260;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 1, 'falling_text should rattle on trigger');
    eng.player.x = 40; // step clear so block can land
    let sawDropping = false;
    for (let i = 0; i < 120 && t.phase < 3; i++) {
      eng.step({}, T.FIXED_DT);
      if (t.phase === 2 && t.lethal) sawDropping = true;
    }
    assert.equal(sawDropping, true, 'falling_text must become lethal while dropping');
    assert.equal(t.phase, 3, 'falling_text should land in phase 3');
    assert.equal(t.solid, true, 'falling_text must become solid after landing');
    assert.equal(t.lethal, false, 'falling_text must become non-lethal after landing');
    assert.equal(t.y + t.h, floorY, `falling_text should land flush on floor (got ${t.y + t.h} vs ${floorY})`);
  }

  // 2. launch_floor: ignite -> launch upward -> carry & eject
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-lf', chapter: 1, index: 2, nameZh: 'LF', nameEn: 'LF', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 240 }, exit: { x: 640, y: 240 }, tiles,
      traps: [{ id: 'lf1', type: 'launch_floor', x: 180, y: 270, w: 90, h: 30, props: { igniteDelay: 0.12, moveY: -120, speed: 360, ejectVy: -180 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 215;
    eng.player.y = 244;
    eng.player.onGround = true;
    eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 1, 'launch_floor should ignite when stepped on');
    let sawRising = false;
    for (let i = 0; i < 60 && t.phase < 3; i++) {
      eng.step({}, T.FIXED_DT);
      if (t.phase === 2 && t.y < t.oy) sawRising = true;
    }
    assert.equal(sawRising, true, 'launch_floor must launch upward in phase 2');
    assert.equal(t.phase, 3, 'launch_floor should reach apex phase 3');
    assert.ok(t.y < t.oy, 'launch_floor must stay above origin after launching');
    assert.ok(eng.player.vy < 0, `launch_floor should eject player upward (got vy=${eng.player.vy})`);
  }

  // 3. mimic_cloud: idle -> telegraph -> lethal dive -> return to oy
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-mc', chapter: 2, index: 1, nameZh: 'MC', nameEn: 'MC', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'mc1', type: 'mimic_cloud', x: 240, y: 180, w: 52, h: 30, props: { range: 85, telegraph: 0.12, dropDist: 100, speed: 340 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 256;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 1, 'mimic_cloud should telegraph when player passes under');
    eng.player.x = 40;
    let sawDive = false;
    let returned = false;
    for (let i = 0; i < 200; i++) {
      eng.step({}, T.FIXED_DT);
      if (t.phase === 2 && t.lethal) sawDive = true;
      if (sawDive && t.phase === 0 && Math.abs(t.y - t.oy) < 1) {
        returned = true;
        break;
      }
    }
    assert.equal(sawDive, true, 'mimic_cloud must dive lethally in phase 2');
    assert.equal(returned, true, 'mimic_cloud must return to oy and reset to phase 0');
  }

  // 4. conveyor_betray: snaps open and pushes player
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-cb', chapter: 3, index: 1, nameZh: 'CB', nameEn: 'CB', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 240 }, exit: { x: 640, y: 240 }, tiles,
      traps: [{ id: 'cb1', type: 'conveyor_betray', x: 180, y: 330, w: 120, h: 30, props: { pushSpeed: -190 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 240;
    eng.player.y = 304;
    eng.player.onGround = true;
    const startX = eng.player.x;
    for (let i = 0; i < 10; i++) eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 1, 'conveyor_betray should snap open to phase 1');
    assert.ok(eng.player.x < startX - 10, `conveyor_betray should push player left (${eng.player.x} vs ${startX})`);
  }

  // 5. bumper_wall: rebounds touching player
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-bw', chapter: 5, index: 2, nameZh: 'BW', nameEn: 'BW', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'bw1', type: 'bumper_wall', x: 240, y: floorY - 60, w: 30, h: 60, props: { bounceVx: 320, bounceVy: -240 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 219; // overlaps padBox on left side
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(t.triggered, true, 'bumper_wall should trigger on contact');
    assert.ok(eng.player.vx < -200, `bumper_wall should rebound player left (got vx=${eng.player.vx})`);
    assert.ok(eng.player.vy < -150, `bumper_wall should bounce player up (got vy=${eng.player.vy})`);
  }

  // 6. rebel_sign: uproots, becomes lethal, hops toward player
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-rs', chapter: 2, index: 4, nameZh: 'RS', nameEn: 'RS', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'rs1', type: 'rebel_sign', x: 240, y: floorY - 36, w: 34, h: 36, props: { range: 90, speed: 160, duration: 2.0 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 300;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 1, 'rebel_sign should uproot into phase 1');
    const ox = t.x;
    for (let i = 0; i < 35; i++) eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 2, 'rebel_sign should enter hopping chase phase 2');
    assert.equal(t.lethal, true, 'rebel_sign must be lethal in phase 2');
    assert.ok(t.x > ox, `rebel_sign should hop horizontally toward player (${t.x} vs ${ox})`);
  }
});

check('V3.5 polished traps (trap_crate, closing_walls, drop_ceiling, falling_spike)', () => {
  // trap_crate anvil survives frame 1..3 without self-colliding with crate
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-tc', chapter: 1, index: 1, nameZh: 'TC', nameEn: 'TC', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 240 }, exit: { x: 640, y: 240 }, tiles,
      traps: [{ id: 'crate1', type: 'trap_crate', x: 210, y: 150, w: 30, h: 30 }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    eng.player.x = 215;
    eng.player.y = 182;
    eng.player.vy = -120;
    eng.step({}, T.FIXED_DT);
    assert.equal(eng.traps[0].triggered, true, 'trap_crate should trigger from below');
    const anvil = eng.projectiles.find((pr) => pr.style === 'anvil');
    assert.ok(anvil, 'trap_crate must spawn an anvil projectile');
    assert.equal(anvil.ignoreTrapId, 'crate1', 'anvil must ignore its parent crate');
    eng.player.x = 40;
    for (let i = 0; i < 3; i++) eng.step({}, T.FIXED_DT);
    assert.ok(eng.projectiles.some((pr) => pr.style === 'anvil'), 'anvil must survive >= 3 frames without self-collision');
  }

  // closing_walls is non-lethal on stationary touch
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-cw', chapter: 3, index: 1, nameZh: 'CW', nameEn: 'CW', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'cw1', type: 'closing_walls', x: 210, y: floorY - 90, w: 30, h: 90, props: { range: 120, moveX: 60, speed: 85 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const cw = eng.traps[0];
    assert.equal(cw.lethal, false, 'closing_walls default lethal must be false');
    eng.player.x = 240;
    eng.player.y = floorY - 26;
    for (let i = 0; i < 30; i++) eng.step({}, T.FIXED_DT);
    assert.equal(eng.player.alive, true, 'closing_walls must not kill player on stationary side touch');
  }

  // drop_ceiling lethal while dropping, safe/walkable after landing
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-dc-land', chapter: 3, index: 1, nameZh: 'DC', nameEn: 'DC', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'dc1', type: 'drop_ceiling', x: 210, y: 120, w: 90, h: 30, props: { range: 100, dropDist: 90, speed: 300 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const dc = eng.traps[0];
    eng.player.x = 240;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(dc.lethal, true, 'drop_ceiling must be lethal while falling');
    for (let i = 0; i < 40; i++) eng.step({}, T.FIXED_DT);
    assert.equal(dc.y, 210, 'drop_ceiling should land at oy + dropDist');
    assert.equal(dc.lethal, false, 'drop_ceiling must become non-lethal after landing');
    eng.player.x = 240;
    eng.player.y = dc.y - 26;
    eng.player.vy = 0;
    eng.step({}, T.FIXED_DT);
    assert.equal(eng.player.alive, true, 'player must survive standing on landed drop_ceiling');
  }

  // falling_spike shatters when hitting solid floor tiles
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-fs-shatter', chapter: 1, index: 1, nameZh: 'FS', nameEn: 'FS', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'fs1', type: 'falling_spike', x: 240, y: 180, w: 26, h: 34, props: { range: 60 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const fs1 = eng.traps[0];
    eng.player.x = 244;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    assert.equal(fs1.triggered, true, 'falling_spike should trigger');
    eng.player.x = 40;
    for (let i = 0; i < 60 && fs1.active; i++) eng.step({}, T.FIXED_DT);
    assert.equal(fs1.active, false, 'falling_spike must shatter on hitting solid floor');
  }
});

check('V3.5 MP missile telegraph, incomingAttack, debuff attribution & trapTags', () => {
  const tiles = T.buildArena(32, 16, 13);
  const lv = T.makeLevel({
    id: 'test-mp-v35', chapter: 1, index: 1, nameZh: 'MP', nameEn: 'MP', hintZh: '', hintEn: '',
    width: 32, height: 16, spawn: { x: 80, y: 364 }, exit: { x: 800, y: 364 }, tiles,
    traps: [{ id: 't1', type: 'disappear_floor', x: 300, y: 390, w: 90, h: 30, props: { range: 50 } }]
  });
  const eng = new T.GameEngine();
  eng.loadLevel(lv);

  eng.receiveRemotePrank('missile', 'Alice', '#f43f5e');
  assert.ok(eng.incomingAttack, 'incomingAttack must be populated');
  assert.equal(eng.incomingAttack.fromName, 'Alice');
  assert.equal(eng.incomingAttack.fromColor, '#f43f5e');
  const pr = eng.projectiles.find((p) => p.kind === 'prank_missile');
  assert.ok(pr, 'prank_missile projectile must spawn');
  assert.ok(pr.telegraphTimer > 0, 'prank_missile must start with telegraphTimer > 0');
  const startX = pr.x;
  eng.step({}, T.FIXED_DT);
  assert.equal(eng.player.alive, true, 'prank_missile must be non-lethal during telegraph');
  assert.ok(pr.telegraphTimer > 0 && pr.x === startX || Math.abs(pr.x - startX) < 1, 'prank_missile stays pinned during telegraph');
  for (let i = 0; i < 40 && pr.telegraphTimer > 0; i++) eng.step({}, T.FIXED_DT);
  assert.equal(pr.telegraphTimer, 0, 'telegraphTimer must reach 0 after ~0.55s');
  const launchX = pr.x;
  eng.step({}, T.FIXED_DT);
  assert.notEqual(pr.x, launchX, 'prank_missile must launch after telegraph completes');

  eng.receiveRemotePrank('reverse_brief', 'Alice', '#f43f5e');
  assert.equal(eng.tempReverseBy, 'Alice');
  eng.receiveRemotePrank('ice_feet', 'Bob', '#38bdf8');
  assert.equal(eng.tempIceBy, 'Bob');

  eng.fireRemoteTrap('t1', 'Alice', '#f43f5e');
  assert.ok(eng.trapTags.some((tg) => String(tg.text || '').includes('Alice')), 'fireRemoteTrap must append Alice tag to trapTags');
});

check('V3.5 followCenter joystick, swapTouchSides persistence & touch turnaround assist', () => {
  function makeMockEl(rect) {
    const listeners = {};
    const cls = new Set();
    return {
      style: { transform: '', left: '', top: '' },
      classList: {
        add: (...a) => a.forEach((x) => cls.add(x)),
        remove: (...a) => a.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f ? cls.add(x) : cls.delete(x)),
        contains: (x) => cls.has(x)
      },
      getBoundingClientRect: () => rect,
      setPointerCapture: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatch: (ev, e) => (listeners[ev] || []).forEach((fn) => fn({ preventDefault() {}, ...e }))
    };
  }
  // followCenter shifts _joyOriginX on overshoot and flips direction quickly on pullback
  const im = new T.InputManager({
    isTouchDevice: true,
    keybinds: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', restart: 'KeyR', pause: 'Escape' }
  });
  const zone = makeMockEl({ left: 0, top: 680, width: 180, height: 150 });
  const base = makeMockEl({ left: 30, top: 695, width: 120, height: 120 });
  const knob = makeMockEl({ left: 65, top: 730, width: 50, height: 50 });
  im.bindFloatingJoystick(zone, base, knob, { followCenter: true });
  zone.dispatch('pointerdown', { pointerId: 21, clientX: 60, clientY: 755 });
  const origin0 = im._joyOriginX;
  zone.dispatch('pointermove', { pointerId: 21, clientX: 165, clientY: 755 });
  assert.ok(im._joyOriginX > origin0, `followCenter should drag origin right (${im._joyOriginX} vs ${origin0})`);
  assert.equal(im.touchState.right, true);
  zone.dispatch('pointermove', { pointerId: 21, clientX: im._joyOriginX - 24, clientY: 755 });
  assert.equal(im.touchState.left, true, 'Short drag back past dragged origin must reverse to left');
  assert.equal(im.touchState.right, false);

  // swapTouchSides persistence
  const fresh = T.createDefaultSettings();
  assert.equal(fresh.swapTouchSides, false);
  const migrated = T.validateAndMigrateSave({ version: 3, unlockedLevel: 1, settings: { swapTouchSides: true } });
  assert.equal(migrated.settings.swapTouchSides, true);

  // Touch turnaround assist boosts braking accel ONLY when isTouchDevice === true
  const tiles = T.buildArena(24, 12, 10);
  const lv = T.makeLevel({
    id: 'test-turn', chapter: 1, index: 1, nameZh: 'T', nameEn: 'T', hintZh: '', hintEn: '',
    width: 24, height: 12, spawn: { x: 160, y: 274 }, exit: { x: 640, y: 274 }, tiles, traps: []
  });
  const pc = new T.GameEngine({ isTouchDevice: false });
  const touch = new T.GameEngine({ isTouchDevice: true });
  pc.loadLevel(lv);
  touch.loadLevel(lv);
  pc.player.onGround = true;
  touch.player.onGround = true;
  pc.player.vx = 200;
  touch.player.vx = 200;
  pc.step({ left: true }, T.FIXED_DT);
  touch.step({ left: true }, T.FIXED_DT);
  assert.ok(touch.player.vx < pc.player.vx, `Touch turnaround must brake/reverse faster (${touch.player.vx} vs ${pc.player.vx})`);
});

check('V3.5 modified campaign levels validate and include all expected new traps', () => {
  const expected = {
    '1-1': 'ft_11',
    '1-2': 'lf_12',
    '2-1': 'mc_21',
    '2-4': 'rs_24',
    '3-1': 'cb_31',
    '4-2': 'lf_42',
    '5-2': 'bw_52',
    '5-7': 'ft_57',
    '6-3': 'rs_63'
  };
  for (const [id, trapId] of Object.entries(expected)) {
    const lv = T.ALL_LEVELS.find((l) => l.id === id);
    assert.ok(lv, `Level ${id} missing`);
    const res = T.validateLevel(lv, false);
    assert.ok(res.valid, `Level ${id} invalid: ${res.errors.join(', ')}`);
    assert.ok((lv.traps || []).some((tr) => tr.id === trapId), `Level ${id} missing trap ${trapId}`);
  }
});

check('V3.5 snappy trap responsiveness: gravity acceleration, ceiling range, velocity lead, turret pre-charge & smooth launch carry', () => {
  // 1. falling_spike at y=60 triggers from floor y=450, accelerates past 500 px/s, velocity-leads when sprinting; range:1 stays chain-only
  {
    const tiles = T.buildArena(30, 18, 16);
    const floorY = 16 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-fs-resp', chapter: 1, index: 1, nameZh: 'FS', nameEn: 'FS', hintZh: '', hintEn: '',
      width: 30, height: 18, spawn: { x: 40, y: floorY - 26 }, exit: { x: 800, y: floorY - 48 }, tiles,
      traps: [
        { id: 'fs_high', type: 'falling_spike', x: 300, y: 60, w: 26, h: 34, props: { range: 52 } },
        { id: 'fs_ambush', type: 'falling_spike', x: 520, y: 60, w: 26, h: 34, props: { range: 1 } }
      ]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const fsHigh = eng.traps[0];
    const fsAmbush = eng.traps[1];
    // Stationary 80px left of center -> should NOT trigger
    eng.player.x = 300 + 13 - 80 - 10;
    eng.player.y = 450;
    eng.player.vx = 0;
    eng.step({}, T.FIXED_DT);
    assert.equal(fsHigh.triggered, false, 'Stationary outside range should not trigger falling_spike');
    // Sprinting right at 235 px/s -> leadDx(0.26) brings player inside range!
    eng.player.vx = 235;
    eng.step({ right: true }, T.FIXED_DT);
    assert.equal(fsHigh.triggered, true, 'Sprinting player should trigger high ceiling falling_spike via velocity lead');
    // Verify gravity acceleration persists across frames past 500 px/s
    let peakVy = 0;
    for (let i = 0; i < 12; i++) {
      eng.step({}, T.FIXED_DT);
      peakVy = Math.max(peakVy, fsHigh.vy);
    }
    assert.ok(peakVy > 500, `falling_spike must accelerate past 500 px/s (got ${peakVy})`);
    // Chain-only range: 1 ambush spike must NOT trigger early from sprinting past within 25px
    eng.player.x = 520 + 13 - 25 - 10;
    eng.player.vx = 235;
    eng.step({ right: true }, T.FIXED_DT);
    assert.equal(fsAmbush.triggered, false, 'range:1 chain-only falling_spike must not trigger early on velocity lead');
  }

  // 2. falling_text accelerates past 500 px/s and still lands flush on floorY
  {
    const tiles = T.buildArena(24, 18, 15);
    const floorY = 15 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-ft-accel', chapter: 1, index: 1, nameZh: 'FT', nameEn: 'FT', hintZh: '', hintEn: '',
      width: 24, height: 18, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'ft1', type: 'falling_text', x: 210, y: 120, w: 120, h: 28, props: { range: 64 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 260;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    eng.player.x = 40;
    let peakVy = 0;
    for (let i = 0; i < 80 && t.phase < 3; i++) {
      eng.step({}, T.FIXED_DT);
      peakVy = Math.max(peakVy, t.vy);
    }
    assert.ok(peakVy > 500, `falling_text must accelerate past 500 px/s (got ${peakVy})`);
    assert.equal(t.phase, 3, 'falling_text should land in phase 3');
    assert.equal(t.y + t.h, floorY, `falling_text must land flush on floor (got ${t.y + t.h} vs ${floorY})`);
  }

  // 3. predictive_turret pre-charges out of range and fires within 0.45s upon entering range
  {
    const tiles = T.buildArena(36, 14, 12);
    const lv = T.makeLevel({
      id: 'test-pt-pre', chapter: 4, index: 5, nameZh: 'PT', nameEn: 'PT', hintZh: '', hintEn: '',
      width: 36, height: 14, spawn: { x: 40, y: 334 }, exit: { x: 960, y: 334 }, tiles,
      traps: [{ id: 'pt1', type: 'predictive_turret', x: 750, y: 240, w: 30, h: 30, props: { range: 300, interval: 1.5 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    for (let i = 0; i < 90; i++) eng.step({}, T.FIXED_DT);
    assert.equal(eng.projectiles.length, 0, 'Turret must not fire while out of range');
    // Walk into range
    eng.player.x = 580;
    eng.player.y = 334;
    let firedAt = -1;
    for (let i = 1; i <= 27; i++) { // 27 * 1/60 = 0.45s
      eng.step({}, T.FIXED_DT);
      if (eng.projectiles.length > 0) { firedAt = i; break; }
    }
    assert.ok(firedAt > 0, 'Pre-charged predictive_turret must fire within 0.45s of entering range');
  }

  // 4. launch_floor carries standing player smoothly with no double-carry gap
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-lf-smooth', chapter: 1, index: 2, nameZh: 'LF', nameEn: 'LF', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 240 }, exit: { x: 640, y: 240 }, tiles,
      traps: [{ id: 'lf1', type: 'launch_floor', x: 180, y: 270, w: 90, h: 30, props: { igniteDelay: 0.07, moveY: -120, speed: 460, ejectVy: -160 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 215;
    eng.player.y = 244;
    eng.player.onGround = true;
    for (let i = 0; i < 30 && t.phase < 3; i++) {
      eng.step({}, T.FIXED_DT);
      if (t.phase === 2) {
        const hb = eng.getPlayerHitbox();
        const gap = Math.abs(hb.y + hb.h - t.y);
        assert.ok(gap <= 6, `Player should stay flush on rising launch_floor (gap=${gap})`);
      }
    }
    assert.equal(t.phase, 3, 'launch_floor should reach apex');
  }
});

check('Patience gates require nearby neutral input, open once and rearm on reset', () => {
  for (const id of ['1-6', '6-8']) {
    let events = 0;
    const g = new T.GameEngine({ onPatienceGate: () => events++ });
    g.loadLevel(T.ALL_LEVELS.find(l => l.id === id));
    for (let attempt = 0; attempt < 2; attempt++) {
      const gate = g.traps.find(t => t.type === 'patience_gate');
      for (let i = 0; i < 600; i++) g.step({});
      assert.equal(gate.triggered, false, id + ' remote activation');
      for (let i = 0; i < 600; i++) g.step({ right: true });
      assert.ok(g.player.alive && !g.cleared && gate.solid && !gate.triggered, id);
      for (let i = 0; i < 60; i++) g.step({});
      g.step({ right: true });
      for (let i = 0; i < 60; i++) g.step({});
      assert.equal(events, attempt, id + ' interrupted wait');
      for (let i = 0; i < 600; i++) g.step({});
      assert.ok(gate.triggered && !gate.solid && !gate.visible, id);
      assert.equal(events, attempt + 1, id + ' repeat event');
      g.resetLevel();
    }
  }
});

check('2-2 low route activates the first thorn and cannot be cleared by holding right', () => {
  for (const touch of [false, true]) {
    const g = new T.GameEngine({ isTouchDevice: touch });
    g.loadLevel(T.ALL_LEVELS.find(l => l.id === '2-2'));
    for (let i = 0; i < 600 && g.player.alive && !g.cleared; i++) g.step({ right: true, autoSprint: touch });
    assert.ok(g.traps.find(t => t.id === 'hs1').triggered);
    assert.ok(!g.cleared && !g.player.alive);
  }
});

check('Ghost v2 reproduces sprint, reversal and jump edges on the opposite device', () => {
  for (const touch of [true, false]) {
    const lv = T.ALL_LEVELS[0];
    const g = new T.GameEngine({ isTouchDevice: touch });
    g.loadLevel(lv);
    const states = [];
    for (let i = 0; i < 85; i++) {
      g.step({ right: i < 45, left: i >= 45, autoSprint: touch && i < 55,
        jumpPressed: i === 47 || i === 66, jumpHeld: i >= 47 && i < 58,
        jumpReleased: i === 58 || i === 66 });
      states.push({ ...g.player });
    }
    const viewer = new T.GameEngine({ isTouchDevice: !touch });
    viewer.loadLevel(lv, false, T.decodeRLEInputs(T.encodeRLEInputs(g.ghostFrames)));
    for (const state of states) {
      viewer.step({});
      for (const key of ['x','y','vx','vy','alive']) assert.equal(viewer.ghostEngine.player[key], state[key], key);
    }
  }
});

check('All 50 campaign routes clear without death and match legacy ghost playback', () => {
  const routes = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/campaign-routes.json'), 'utf8'));
  assert.equal(Object.keys(routes).length, 50);
  for (const lv of T.ALL_LEVELS) {
    const frames = T.decodeRLEInputs(routes[lv.id]);
    const g = new T.GameEngine();
    g.loadLevel(lv);
    const positions = [];
    let prev = 0;
    for (const m of frames) {
      const before = g.ghostFrames.length;
      g.step({ left: !!(m & 1), right: !!(m & 2), jumpHeld: !!(m & 4),
        jumpPressed: !!(m & 4) && !(prev & 4), jumpReleased: !(m & 4) && !!(prev & 4) });
      assert.ok(g.player.alive, lv.id + ' died');
      if (g.ghostFrames.length > before) positions.push([g.player.x, g.player.y]);
      prev = m;
    }
    assert.ok(g.cleared, lv.id + ' did not clear');
    // Fixtures include wall-clock inputs; saved ghosts only include active ticks.
    for (const masks of [g.ghostFrames, g.ghostFrames.map(m => m & 7)]) {
      const viewer = new T.GameEngine();
      viewer.loadLevel(lv, false, T.decodeRLEInputs(T.encodeRLEInputs(masks)));
      const ghost = viewer.ghostEngine;
      assert.ok(ghost, lv.id + ' recording missing');
      for (const [x, y] of positions) {
        viewer.step({});
        assert.equal(ghost.player.x, x, lv.id);
        assert.equal(ghost.player.y, y, lv.id);
      }
      assert.ok(ghost.cleared, lv.id + ' ghost did not clear');
    }
  }
});

check('Daily schedule is UTC-stable across year boundaries and uses three distinct pools', () => {
  for (let i = 0; i < 370; i++) {
    const date = Date.UTC(2026,11,25+i);
    const a = T.dailyRun(new Date(date));
    assert.equal(a.order.join(), T.dailyRun(new Date(date+86399999)).order.join());
    assert.equal(new Set(a.order).size, 3);
    assert.ok(a.order.every(id=>T.ALL_LEVELS[id]));
  }
});

check('Adaptive quality has hysteresis, respects manual settings and ignores tab suspension', () => {
  const b = new T.FrameBudget();
  for(let i=0;i<65;i++) b.sample(1/30);
  assert.equal(b.resolve('auto'),'low');
  assert.equal(b.resolve('high'),'high');
  b.sample(5);
  for(let i=0;i<700;i++) b.sample(1/60);
  assert.equal(b.resolve('auto'),'high');
});

check('Trial migration, per-level targets and S+ persistence', () => {
  const s = new T.SaveManager();
  s.data.trials.deaths['1-1'] = Array(80).fill([14,56]);
  s.recordClear('1-1',1,2,0);
  const saved = T.validateAndMigrateSave(JSON.parse(JSON.stringify(s.data)));
  assert.equal(saved.clearedLevels['1-1'].rank,'S+');
  assert.equal(saved.trials.deaths['1-1'].length,64);
  assert.equal(Object.keys(T.sanitizeTrials({echo:{'1-2':-3}}).echo).length,0);
  assert.equal(T.GameEngine.computeRank(1,0,false,'1-1'),'A');
  assert.ok(T.stageGoals('6-4').s > T.stageGoals('2-2').s);
});

check('Echo attacks a stationary player and resets its warning on retry', () => {
  const g = new T.GameEngine();
  g.echoMode = true;
  g.loadLevel(T.ALL_LEVELS[0]);
  for(let i=0;i<160 && g.player.alive;i++) g.step({});
  assert.equal(g.player.deathCause,'echo');
  g.resetLevel();
  assert.equal(g.eye,null);
});

check('Echo mode: all 50 campaign inputs can finish without death', () => {
  const routes = JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/campaign-routes.json'),'utf8'));
  const lost = [];
  for (const lv of T.ALL_LEVELS) {
    const g = new T.GameEngine();
    g.echoMode = true;
    g.loadLevel(lv);
    const frames = T.decodeRLEInputs(routes[lv.id]);
    assert.equal(T.PAR_FRAMES[lv.id],frames.length);
    let prev = 0;
    for (const m of frames) {
      g.step({left:!!(m&1), right:!!(m&2),jumpHeld:!!(m&4),jumpPressed:!!(m&4)&&!(prev&4),jumpReleased:!(m&4)&&!!(prev&4)});
      if (!g.player.alive) break;
      prev=m;
    }
    if (!g.cleared) lost.push(lv.id+':'+g.elapsed.toFixed(2));
  }
  assert.equal(lost.join(), '');
});

check('All six wardens: stationary loss, locked reset, telegraph dodge and clear', () => {
  for(let i=0; i<6; i++) {
    const g = new T.GameEngine();
    g.bossMode = true;
    g.loadLevel(T.bossStage(i));
    for(let j=0;j<300 && g.player.alive;j++) g.step({});
    assert.equal(g.player.deathCause,'warden');
    g.resetLevel();
    assert.ok(g.exitLocked && !g.boss.round);
    let lastJump=false, target=352, wave=-1;
    for(let j=0;j<1500 && !g.cleared && g.player.alive;j++) {
      const b=g.boss, x=g.player.x+10;
      const floor = b.zones.some(z=>z.w===660);
      if (!g.exitLocked) target=646;
      else if (b.zones.length && !floor && wave!==b.round) {
        wave=b.round;
        const safe = Array.from({length:59},(_,k)=>70+k*10).filter(n=>b.zones.every(z=>n<z.x-25||n>z.x+z.w+25));
        target=safe.sort((a,b)=>Math.abs(x-a)-Math.abs(x-b))[0];
      }
      const jump=floor && b.fire-g.elapsed<0.26;
      const dx=target-x-g.player.vx*0.055;
      g.step({left:dx < -5,right:dx>5,jumpHeld:jump,jumpPressed:jump&&!lastJump,jumpReleased:!jump&&lastJump});
      lastJump=jump;
    }
    assert.ok(g.cleared, 'boss '+i+' round '+g.boss.round+' x '+g.player.x);
  }
});

check('Short key taps survive between ticks and are consumed exactly once', () => {
  const input = new T.InputManager(T.createDefaultSettings());
  for (const [code,key] of [['Escape','pausePressed'],['KeyR','restartPressed']]) {
    input._handleKeyDown({code});
    input._handleKeyUp({code});
    assert.equal(input.sample()[key],true);
    assert.equal(input.sample()[key],false);
  }
});

check('Custom level sharing replays a real clear and rejects stale geometry', () => {
  const lv = T.makeLevel({id:'demo', chapter:1, width:24, height:14,
    spawn:{x:60,y:240},exit:{x:420,y:252,w:36,h:48},tiles:T.buildArena(24,14,10)});
  const g = new T.GameEngine({isTouchDevice:true});
  g.loadLevel(lv);
  for(let i=0;i<200&&!g.cleared;i++)g.step({right:true,autoSprint:true});
  lv.authorRun=T.encodeRLEInputs(g.ghostFrames);
  const copy=T.decodeShareCode(T.encodeShareCode(lv));
  assert.ok(T.verifyAuthorRun(copy,copy.authorRun));
  copy.exit.x+=180;
  assert.ok(!T.verifyAuthorRun(copy,copy.authorRun));
});

check('Director race keeps host in lobby and sends one attack per cooldown to runners', () => {
  const worker=fs.readFileSync(path.join(ROOT,'multiplayer/src/index.js'),'utf8');
  const code=worker.slice(worker.indexOf('const MAX_ROOM_PLAYERS')).replace('export class TrustRoom','class TrustRoom');
  const fixture = code.slice(0,code.indexOf('export default'));
  const cls = worker.slice(worker.indexOf('export class TrustRoom')).split('export default')[0].replace('export class','class');
  const defs = fixture.slice(0,fixture.indexOf('const isolateLimiter'));
  const Room=vm.runInNewContext(defs+cls+'\nTrustRoom',{NET_TRACKS:T.NET_TRACKS,netTrack:T.netTrack,DurableObject:class {},checkSocketMessageRate:MpSec.checkSocketMessageRate});
  const room=Object.create(Room.prototype);
  const data={mode:'director'};
  const socket=(id,isHost)=>({readyState:1,meta:{id,isHost,name:id,grant:{day:Math.floor(Date.now()/86400000),credits:2000}},inbox:[],
    deserializeAttachment(){return {...this.meta}},serializeAttachment(m){this.meta=m},
    send(raw){this.inbox.push(JSON.parse(raw))}});
  const host=socket('A',true),runner=socket('B',false);
  Object.assign(room,{ctx:{getWebSockets:()=>[host,runner]},msgRates:new Map(),_initRoomDb(){},
    _broadcastRoster(){},_getMeta:(k,d)=>data[k]??d,_setMeta:(k,v)=>{data[k]=v}});
  const send=(s,t)=>room.webSocketMessage(s,JSON.stringify({t,kind:'missile',levelId:'NET-D1'}));
  send(host,'race_start');
  assert.equal(host.inbox.length,0);
  assert.equal(runner.inbox[0].t,'race_start');
  send(host,'direct');
  assert.equal(runner.inbox.length,1);
  data.directorReady='1';
  send(host,'direct');
  assert.equal(host.inbox.pop().reason,'target');
  send(runner,'pos');
  host.inbox.length=0;
  send(runner,'direct');
  send(host,'direct');
  send(host,'direct');
  assert.equal(runner.inbox.length,2);
  assert.equal(runner.inbox[1].kind,'missile');
  assert.equal(host.inbox[0].t,'director_ack');
});

check('Trial results never unlock campaign levels or overwrite campaign ghosts',()=>{
  const app=new T.TrustNothingApp();
  app.root={querySelector:()=>({classList:{remove(){},add(){}}})};
  app.save.data.unlockedLevel=1;
  const before=JSON.stringify(app.save.data.clearedLevels);
  app.daily=T.dailyRun();
  for(const m of ['daily','echo','boss','archive','midway']){
    app.playMode=m;
    app.currentLevelIdx=m==='midway'?11:49;
    app.engine.level=m==='midway'?T.midStage(11):m==='boss'?T.bossStage(5):m==='archive'?T.archiveStage(49):T.ALL_LEVELS[49];
    app._onLevelClear(8, [128]);
    assert.equal(app.save.data.unlockedLevel,1);
    assert.equal(JSON.stringify(app.save.data.clearedLevels),before);
    assert.equal(app.save.data.bestReplays['6-10'],undefined);
  }
  assert.equal(T.sanitizeTrials(app.save.data.trials).midway['M3-4'],8);
  assert.equal(app.save.data.bestReplays['M3-4'],undefined);
});

check('Archive: 50 distinct layouts clear on recorded inputs, last pack needs four seals',()=>{
  const routes=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/archive-routes.json'),'utf8'));
  const seen=new Set(), records={};
  for(let i=0;i<50;i++){
    const lv=T.archiveStage(i);
    seen.add(JSON.stringify([lv.tiles,lv.traps]));
    assert.ok(T.verifyAuthorRun(lv,routes[lv.id]),lv.id);
    assert.equal(T.archivesOpen(records),i>=40);
    records[lv.id]=10;
  }
  assert.equal(seen.size,50);
  assert.ok(T.archivesOpen(T.sanitizeTrials({archives:records}).archives));
});

check('Daily grants: shared reserve, 80% slowdown, fail closed and UTC reset',()=>{
  const source=fs.readFileSync(path.join(ROOT,'multiplayer/src/index.js'),'utf8');
  const {allocate,messageCost}=vm.runInNewContext(source.slice(source.indexOf('const MAX_ROOM_PLAYERS'),source.indexOf('const isolateLimiter'))+'\n({allocate,messageCost})');
  const a=allocate(null,1,true);
  assert.equal(a.spent,35);
  assert.equal(a.credits,500);
  assert.equal(allocate(a,1,false).spent,139);
  assert.equal(allocate({day:1,spent:55896},1,false).slow,true);
  assert.equal(allocate({day:1,spent:55895},1,false).slow,false);
  assert.equal(allocate({day:1,spent:69999},1,true),null);
  assert.equal(allocate({day:1,spent:70000},2,true).spent,35);
  assert.equal(messageCost('pos'),1);
  assert.ok(messageCost('clear')>messageCost('pos'));
});

check('Adaptive position traffic: walk, air, idle, hidden, dead and budget mode',()=>{
  const orig=sandbox.performance.now;
  let now=0;
  sandbox.performance.now=()=>now;
  const count=(vx,vy,slow=false,alive=true)=>{
    let n=0;
    const mp=new T.MultiplayerClient();
    mp.status='connected'; mp.budget={slow};
    mp.ws={readyState:1,send:()=>n++};
    // Long virtual straightaway: do not accidentally trigger the 0% reset edge.
    const g=new T.GameEngine();g.loadLevel({...T.ALL_LEVELS[0],exit:{x:30000,y:300}});
    Object.assign(g.player,{vx,vy,alive});
    for(now=0;now<60000;now+=5) {
      g.player.x=70+vx*now/1000;
      g.player.y=300+vy*now/1000;
      mp.sendPosition(g,now===0);
    }
    return n;
  };
  try {
    assert.equal(count(235,0),300);
    assert.equal(count(245,0),480);
    assert.equal(count(100,200),480);
    assert.equal(count(0,0),12);
    assert.equal(count(235,0,true),120);
    assert.equal(count(0,0,false,false),1);
    sandbox.document.hidden=true;
    assert.equal(count(235,0),0);
  } finally { sandbox.document.hidden=false; sandbox.performance.now=orig; }
});

check('Heartbeats suppressed while active, idle and background disconnect without reconnect',()=>{
  for(const background of [true,false]){
    let sent=0;
    const mp=new T.MultiplayerClient();
    mp.status='connected';
    mp.ws={readyState:1,send:()=>sent++,close(){}};
    mp.lastActivity=mp.lastTraffic=1000;
    mp.maintain(59000);assert.equal(sent,0);
    mp.maintain(61000);assert.equal(sent,1);
    if(background) mp.hiddenSince=1000;
    mp.maintain(background?121000:901000);
    assert.equal(mp.status,'idle');assert.ok(mp.manualClose);
  }
});

check('100 stages: death and manual restart preserve authored terrain, collision and exit',()=>{
  const snapshot=g=>JSON.stringify([g.level.tiles,g.exitPos,g.exitLocked,g.traps.map(t=>[
    t.id,t.x,t.y,t.w,t.h,t.active,t.solid,t.visible,t.lethal
  ])]);
  const levels=[...T.ALL_LEVELS,...Array.from({length:50},(_,i)=>T.archiveStage(i))];
  for(const lv of levels){
    const g=new T.GameEngine();
    g.loadLevel(lv);
    const settle=()=>{ for(let i=0;i<4;i++)g.step({});return snapshot(g); };
    const initial=settle();
    for(const dx of [0,125,310]){
      g.player.x=lv.spawn.x+dx;
      g.killPlayer('pit');
      for(let i=0;i<45&&!g.player.alive;i++)g.step({});
      assert.ok(g.player.alive,lv.id);
      assert.equal(settle(),initial,lv.id+' respawn');
      g.resetLevel();
      assert.equal(settle(),initial,lv.id+' restart');
    }
  }
});

check('Stepped routes still clear after a team wipe with touch and desktop input',()=>{
  const routes=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/campaign-routes.json'),'utf8'));
  const touchRoutes={
    '1-8':'0:15,2:57,6:20,2:21,0:40,6:20,2:40,0:14,1:10,6:20,2:2,0:40,2:19,6:15,2:2,0:40,6:20,2:2,0:40,5:20,1:27,2:4,4:20,0:2,1:14,2:6,0:14,5:20,1:2,0:40,5:20,1:21,5:20,1:9',
    '5-5':'0:15,2:57,6:20,2:50,6:15,2:2,0:40,1:6,6:20,2:59,6:20,2:80',
    '2-8':'0:6,6:13,2:3,6:12,2:4,6:28,2:1,6:13,2:3,6:12,2:4,5:9,1:1,6:9,2:1,5:18,1:1,6:9,2:1,5:9,1:1,6:9,2:1,6:26,2:1,6:13,2:3,6:12,2:4,6:13,2:3,6:12,2:4,6:13,2:3,6:12,2:4,6:28,2:1,6:13,2:3,6:12,2:4,6:28,2:1,6:1'
  };
  for(const id of ['1-4','1-7','1-8','2-7','2-8','5-5']){
    for(const isTouchDevice of [true,false]){
      const g=new T.GameEngine({isTouchDevice});
      g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
      g.triggerTeamWipe('P1');
      for(let i=0;i<45&&!g.player.alive;i++)g.step({});
      let prev=0;
      for(const m of T.decodeRLEInputs((isTouchDevice && touchRoutes[id]) || routes[id])){
        g.step({left:!!(m&1),right:!!(m&2),jumpHeld:!!(m&4),jumpPressed:!!(m&4)&&!(prev&4),jumpReleased:!(m&4)&&!!(prev&4)});
        assert.ok(g.player.alive,id);
        prev=m;
      }
      assert.ok(g.cleared,id+' touch='+isTouchDevice);
    }
  }
});

check('Four clients: stale positions, director promotion and respawn snaps',()=>{
  let promotions=0;
  const mp=new T.MultiplayerClient({onDirectorPromotion:()=>promotions++});
  const send=o=>mp._handleMessage(JSON.stringify(o));
  const players=['a','b','c','d'].map(id=>({id,isHost:id==='a',levelId:'1-4'}));
  send({t:'welcome',you:players[1],players,mode:'coop_ghost'});
  const position=(id,x,levelId='1-4')=>send({t:'pos',id,levelId,x,y:200,alive:true});
  for(const p of players)position(p.id,500);
  assert.equal(mp.getSameLevelPeers('1-4').length,3);
  send({t:'death',id:'c',levelId:'1-4'});position('c',54);
  assert.equal(mp.remoteStates.get('c').x,54);
  for(const p of players)p.levelId='1-8';
  send({t:'roster',players,mode:'director'});
  assert.equal(mp.getSameLevelPeers('1-8').length,0);
  for(const p of players)position(p.id,60,'1-8');
  assert.equal(mp.getSameLevelPeers('1-8').length,2);
  players.shift();players[0].isHost=true;
  send({t:'roster',players,mode:'director'});
  send({t:'roster',players,mode:'director'});
  assert.equal(promotions,1);
});

check('1-8: one normal held jump from the new right step reaches the returned exit',()=>{
  for(const isTouchDevice of [false,true]){
    for(const x of [604,620,636]){
      const g=new T.GameEngine({isTouchDevice});
      g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='1-8'));
      g.fireRemoteTrap('fe1');
      g.player.x=x;
      g.player.y=420-g.player.h;
      for(let i=0;i<4;i++)g.step({});
      assert.ok(g.player.onGround);
      for(let i=0;i<60&&!g.cleared;i++){
        g.step({left:true,autoSprint:isTouchDevice,jumpPressed:i===0,jumpHeld:i<15,jumpReleased:i===15});
        assert.ok(g.player.alive);
      }
      assert.ok(g.cleared,'step x='+x+' touch='+isTouchDevice);
    }
  }
});

check('2-6 canopy: eight grounded jumps, no reversal or double jump, desktop and touch',()=>{
  const lv=T.ALL_LEVELS.find(l=>l.id==='2-6');
  for(const isTouchDevice of [false,true]){
    for(const hold of [3,5,10,15,24]){
      for(const margin of [0,10,30,50,70]){
        const g=new T.GameEngine({isTouchDevice});
        g.loadLevel(lv);
        let jumps=0,last=-100;
        for(let f=0;f<600&&!g.cleared;f++){
          const p=g.player;
          if (p.onGround && jumps<8 && p.x+p.w>=(8+4*jumps)*30-margin-0.5){
            last=f;
            jumps++;
          }
          g.step({right:f>=12,autoSprint:isTouchDevice,jumpPressed:f===last,
            jumpHeld:f-last<hold,jumpReleased:f-last===hold});
          assert.ok(g.player.alive && g.player.airJumpsLeft===1);
        }
        assert.ok(g.cleared,'touch='+isTouchDevice+' hold='+hold+' margin='+margin);
        assert.equal(jumps,8);
      }
    }
  }
});

check('2-6 lower fork: fake door returns to stump and ground door still bites',()=>{
  const lv=T.ALL_LEVELS.find(l=>l.id==='2-6');
  for (const type of ['fake_exit','trap_exit']) {
    const g=new T.GameEngine();
    g.loadLevel(lv);
    const door=g.traps.find(t=>t.type===type);
    Object.assign(g.player,{x:door.x+6,y:door.y+16});
    g.step({});
    assert.ok(!g.cleared);
    if(type==='fake_exit')assert.equal(g.player.x,lv.spawn.x);
    else assert.equal(g.player.deathCause,'trap_exit');
  }
});

check('Thumb deck bounds, response preferences, and migrated guard defaults',()=>{
  const old=T.validateAndMigrateSave({version:3,unlockedLevel:1,settings:{}});
  assert.equal(old.settings.guardRestart,true);
  const prefs=T.validateAndMigrateSave({version:3,unlockedLevel:1,settings:{touchSensitivity:5,touchLift:98,touchSprint:false,guardRestart:false}}).settings;
  assert.equal(prefs.touchSensitivity,1.6);assert.equal(prefs.touchLift,44);
  assert.equal(prefs.guardRestart,false);assert.equal(prefs.touchSprint,false);
  for(const [w,h] of [[320,568],[390,844],[568,320],[667,375],[844,390],[932,430],[768,1024]]){
    for(const size of [.7,1,1.5]){
      const f=T.thumbFit(w,h,h>w,{...prefs,touchSize:size});
      assert.ok(f.wing>=110&&f.key>=72&&f.key<f.wing);
      if(h<w)assert.ok(w-2*f.wing>=332);
    }
  }
});
check('118 individually scored courses: private state, independent choices, no editor ID spoofing',()=>{
  const list=[...T.ALL_LEVELS,...Array.from({length:50},(_,i)=>T.archiveStage(i)),...T.MID_ROUTES.map((_,i)=>T.midStage(i)),...T.LONG_ROUTES.map((_,i)=>T.longStage(i))];
  assert.equal(new Set(list.map(l=>l[T.GAMBIT].title)).size,118);
  assert.equal(new Set(list.map(l=>l[T.GAMBIT].play)).size,118);
  for(const lv of list){
    const g=new T.GameEngine();g.loadLevel(lv);
    assert.equal(g.gambit.script,T.GAMBITS[lv.id]);
    g.gambit.put('key',230);g.gambit.seen.demo=1;
    const c=g.cloneState();c.gambit.props[0].x++;c.gambit.seen.demo=2;
    assert.equal(g.gambit.props[0].x,230);assert.equal(g.gambit.seen.demo,1);
    g.resetLevel();assert.equal(g.gambit.props.length,0);assert.equal(g.gambit.seen.demo,undefined);
  }
  const custom=new T.GameEngine();custom.loadLevel(JSON.parse(JSON.stringify(list[0])));assert.equal(custom.gambit,null);
});
check('Orchard fruit, vault refund and return arrows require the matching decisions',()=>{
  const visit=(id,steps)=>{
    const g=new T.GameEngine();g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
    for(const [x,dir,unlock] of steps){
      if(unlock){g.exitLocked=false;g.exitPos.x=64;}
      g.player.x=x-10;g.player.vx=dir*155;
      g.gambit.tick(g,1/60,{left:dir<0,right:dir>0});
    }
    return g.gambit;
  };
  assert.ok(!visit('1-3',[[780,-1],[702,-1],[631,-1]]).seen.greed);
  assert.ok(visit('1-3',[[780,-1],[702,-1],[737,1]]).props.some(p=>p.kind==='saw'));
  assert.ok(!visit('3-4',[[510,-1]]).seen.refund);
  assert.ok(visit('3-4',[[710,1,true],[510,-1]]).seen.refund);
  assert.ok(visit('4-8',[[540,1],[1154,1,true],[902,-1],[918,1]]).seen.argue);
});
check('100 stages clear with grounded jump presses and no air charges spent',()=>{
  const routes=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/grounded-routes.json'),'utf8'));
  const levels=[...T.ALL_LEVELS,...Array.from({length:50},(_,i)=>T.archiveStage(i))];
  assert.equal(Object.keys(routes).length,100);
  for(const lv of levels){
    const g=new T.GameEngine();
    g.loadLevel(lv);
    let prev=false;
    for(const m of T.decodeRLEInputs(routes[lv.id])){
      const down=!!(m&4), charge=g.player.airJumpsLeft;
      if(down&&!prev) assert.ok(g.player.onGround,lv.id);
      g.step({left:!!(m&1),right:!!(m&2),jumpHeld:down,jumpPressed:down&&!prev,jumpReleased:!down&&prev});
      assert.ok(g.player.alive && g.player.airJumpsLeft>=charge,lv.id);
      prev=down;
    }
    assert.ok(g.cleared,lv.id);
    assert.ok(Object.keys(g.gambit.seen).length>0,'unseen scene: '+lv.id);
  }
});

check('3-4 and 4-4: 120 takeoff combinations including touch sprint',()=>{
  for(const [id,edges] of [['3-4',[150,330,450,570,870]],['4-4',[180,300,420,540,660,780]]]){
    for(const touch of [false,true]) for(const hold of [5,10,12,15,17,20]) for(const margin of [0,10,20,30,40]){
      const g=new T.GameEngine({isTouchDevice:touch});
      g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
      let k=0,last=-99;
      for(let i=0;i<600&&!g.cleared;i++){
        const p=g.player;
        if(p.onGround&&k<edges.length&&p.x+p.w>=edges[k]-margin-.5){last=i;k++}
        const gate=g.traps.find(t=>t.props.trip);
        const wait=gate && p.x>910 && p.x<gate.x && gate.phase!==0;
        g.step({autoSprint:touch,right:i>15&&!wait,jumpPressed:i===last,jumpHeld:i-last<hold,jumpReleased:i-last===hold});
        assert.ok(p.alive && p.airJumpsLeft===1,id);
      }
      assert.ok(g.cleared,[id,touch,hold,margin].join('/'));
    }
  }
});

check('3-4 walking into the decoy vault still springs the chain spike',()=>{
  const g=new T.GameEngine();
  g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='3-4'));
  for(let i=0;i<180&&g.player.alive;i++)g.step({right:true});
  assert.ok(g.exitLocked && !g.player.alive && g.traps.find(t=>t.id==='cs1').triggered);
});

check('2-6 rest sign drops the player through the fake door; both 3-6 solutions unlock',()=>{
  const g=new T.GameEngine();
  g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='2-6'));
  Object.assign(g.player,{x:755,y:334});
  for(let i=0;i<140;i++)g.step({});
  assert.ok(g.player.alive && g.traps.find(t=>t.id==='rest').solid);
  assert.equal(g.player.x,g.level.spawn.x);
  let jumps=0,last=-100;
  for(let i=0;i<500&&!g.cleared;i++){
    if(g.player.onGround && jumps<8 && g.player.x+g.player.w>=(8+4*jumps)*30-30){last=i;jumps++}
    g.step({right:true,jumpPressed:i===last,jumpHeld:i-last<10,jumpReleased:i-last===10});
    assert.ok(g.player.alive && g.player.airJumpsLeft===1);
  }
  assert.ok(g.cleared);
  for(const button of [false,true]){
    const a=new T.GameEngine();
    a.loadLevel(T.ALL_LEVELS.find(l=>l.id==='3-6'));
    assert.ok(a.exitLocked);
    if(button)Object.assign(a.player,{x:543,y:364});
    for(let i=0;i<410&&!a.cleared;i++){
      const orb=a.traps.find(t=>t.id==='wt1');
      const retreat=!button && orb.phase===1 && !orb.triggered;
      a.step({left:retreat,right:!retreat && (!button||i>30)});
      assert.ok(a.player.alive);
    }
    assert.equal(a.traps.find(t=>t.id==='bs1').triggered,button);
    assert.ok(!a.traps.find(t=>t.id==='gate1').active && !a.exitLocked && a.cleared);
  }
});

check('Rearm three times in one life; no stacked instances, no stale cooldown after restart',()=>{
  for(const [id,type] of [['1-8','falling_spike'],['2-7','offscreen_missile'],['2-2','jump_triggered_spike']]){
    const lv=T.ALL_LEVELS.find(l=>l.id===id);
    const trap=lv.traps.find(t=>t.type===type);
    let sent=0;
    const g=new T.GameEngine({onTrapTrigger:()=>sent++});
    g.loadLevel({...lv,traps:[trap]});
    const t=g.traps[0];
    Object.assign(g.player,{x:trap.x,y:trap.type==='falling_spike'?360:trap.y});
    // Direct trap ticks isolate the reload cycle from player damage.
    for(let i=0;i<3;i++){
      T.updateTraps(g,1/60,{jumpPressed:true});
      assert.ok(t.triggered && t.active,type);
      if(type==='offscreen_missile')assert.ok(t.timer>0 && t.x===t.ox);
      if(type==='jump_triggered_spike')assert.ok(t.lethal);
      for(let f=0;f<450 && t.active && t.triggered;f++)T.updateTraps(g,1/60);
      if(type==='jump_triggered_spike')assert.ok(!t.lethal && !t.triggered);
      else {
        assert.ok(!t.active && t.props._reload>0);
        g.player.x=40;
        for(let f=0;f<120;f++)T.updateTraps(g,1/60);
        assert.ok(t.active && !t.triggered && t.y===t.oy && t.x===t.ox);
        g.player.x=trap.x;
      }
      assert.equal(g.traps.length,1);
    }
    assert.equal(sent,1);
    g.resetLevel();
    assert.ok(!g.traps[0].triggered && !g.traps[0].props._reload && !g.traps[0].sentThisLife);
  }
});

check('Fake UI requires leave and return; victory can relaunch its missile',()=>{
  for(const [id,type,key] of [['6-2','fake_death_screen','fakeDeathTimer'],['6-1','fake_victory','fakeVictoryTimer']]){
    const g=new T.GameEngine();
    g.loadLevel(T.ALL_LEVELS.find(l=>l.id===id));
    const t=g.traps.find(t=>t.type===type);
    Object.assign(g.player,{x:t.x,y:t.y});
    for(let i=0;i<3;i++){
      T.updateTraps(g,1/60);
      assert.ok(g[key]>0 && t.triggered);
      if(t.chainTo)assert.ok(g.traps.find(s=>s.id===t.chainTo).timer>0);
      g[key]=0;
      for(let f=0;f<360;f++)T.updateTraps(g,1/60);
      assert.equal(g[key],0);
      g.player.x=40;
      T.updateTraps(g,1/60);
      assert.ok(!t.triggered);
      g.player.x=t.x;
    }
  }
});

check('Summit beam has a silent windup and a safe gap',()=>{
  const g=new T.GameEngine({onTrapTrigger:(id,type)=>assert.notEqual(type,'laser_beam')});
  g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='4-4'));
  const t=g.traps.find(t=>t.props.trip);
  g.player.x=t.x-130;
  const phases=[];
  for(let f=0;f<480;f++){
    T.updateTraps(g,1/60);
    if(t.phase!==phases.at(-1))phases.push(t.phase);
    assert.equal(t.lethal,t.phase===2);
  }
  assert.deepEqual(phases.slice(0,9),[1,2,0,1,2,0,1,2,0]);
});

check('Fixed rush inputs cannot bypass the revised encounters',()=>{
  const targets=new Set(['2-6','3-6','4-2','4-4','4-6','4-7','5-5','6-2','X1-2','X1-4','X2-1','X2-4','X4-1','X4-6']);
  const all=process.argv.includes('--rush');
  let count=0;
  for(const lv of [...T.ALL_LEVELS,...Array.from({length:50},(_,i)=>T.archiveStage(i))]){
    if(!all&&!targets.has(lv.id))continue;
    const wins=[];
    for(const touch of [false,true])for(const rhythm of [0,-5,-10,-16,-24,10,15,20,24,30,36,42]){
      const g=new T.GameEngine({isTouchDevice:touch});
      g.loadLevel(lv);
      let last=-100;
      const hold=rhythm<0?-rhythm:Math.floor(rhythm/2);
      for(let f=0;f<900&&!g.cleared&&g.player.alive;f++){
        if(rhythm<0?g.player.onGround&&f-last>hold+1:rhythm&&f%rhythm===0)last=f;
        g.step({right:true,autoSprint:touch,jumpHeld:f-last<hold,jumpPressed:last===f,jumpReleased:f-last===hold});
      }
      if(g.cleared)wins.push((touch?'t':'d')+rhythm);
    }
    if(all)console.log('rush',lv.id,wins.length,wins.join(','));
    if(targets.has(lv.id)){
      count++;
      assert.equal(wins.length,0,lv.id+' '+wins.join(','));
    }
  }
  assert.equal(count,targets.size);
});

// Directional inputs and ground jumps only, starting at the real spawn.
function highTrial(n,touch=false,resume=false){
 const sky=n===-1,g=new T.GameEngine({isTouchDevice:touch}),saves=[];
 g.onBeacon=a=>saves.push(a);
 g.loadLevel(sky?T.skyStage():T.riftRegion(n*2+Number(resume)));
 const m=g.road,d=m.dir,lv=g.level;let hold=0,prev=false,seen=new Set(),air=false;
 const plan=sky?[159,496,665,1255,1450,1673,2065,2635,2820,3080,4105,4305,4520,4840,5025,5310,5785,5990,6255,7075,7790,8125]:[];
 if(!sky)for(let i=Number(resume);i<2;i++){
   const off=i*1500;
   plan.push(off+88);
   for(let a of [...g.teeth,...m.boxes]){
     let u=(d<0?2940-a.x:a.x)-off;
     const k=a.kind||a.k;
     if(u<0||u>=1500||'JCDS'.includes(k))continue;
     plan.push(off+u-((d<0?{L:50,R:110}:{L:110,R:50})[k]||78));
   }
 }
 plan.sort((a,b)=>a-b);
 let j=0;
 for(let i=0;i<3500&&g.player.alive&&!g.cleared&&g.level===lv;i++){
   let p=g.player,x=d<0?2940-p.x-10:p.x+10;
   const back=!!g.sky?.events.reverse;
   const wait=sky&&(x>7330&&x<7440&&g.sky.events.bell<1.65||x>2350&&x<2430&&g.sky.events.press<1.38||x>3860&&x<3960&&g.sky.events.echo<1.38);
   if(!back&&p.onGround&&x>=plan[j]&&hold<=0){hold=24;j++;}
   const down=hold-->0;
   g.step({left:d<0?!back:back,right:d>0?!wait&&!back:back,jumpPressed:down&&!prev,jumpHeld:down,jumpReleased:!down&&prev,autoSprint:touch});prev=down;
   if(g.airUsed||p.airJumpsLeft===0)air=true;
   if(p.onGround)for(let r of m.roads)if(p.x+10>=r.a&&p.x+10<=r.b&&Math.abs(p.y+26-r.y)<1)seen.add(m.roads.indexOf(r));
 }
 const ok=sky?g.cleared&&g.sky.stop===3&&g.sky.events.reverse>0:g.level.rift.n===n+1;
 return {n,ok,x:Math.round(d<0?2940-g.player.x-10:g.player.x+10),y:Math.round(g.player.y+26),reason:g.player.deathCause,seen:[...seen],air,saves};
}
check('5.4: touch and desktop take all nine tower decks and return to the unlocked door',()=>{
  for(const touch of [false,true]){
    const r=highTrial(-1,touch);
    assert.ok(r.ok&&r.seen.length===9&&!r.air,JSON.stringify(r));
  }
});
check('5.4: Rift high roads across eight biomes, three depths and resumed beacons',()=>{
  for(const touch of [false,true])for(const depth of [0,8,160])for(let i=0;i<8;i++){
    const n=depth+i;
    for(const resume of [false,true]){
      const r=highTrial(n,touch,resume);
      assert.ok(r.ok&&!r.air&&r.seen.length===(resume?2:4),JSON.stringify(r));
      assert.deepEqual(r.saves,resume?[2*n+2]:[2*n+1,2*n+2]);
    }
  }
});
check('5.4: upper bait does not kill, its linked twin bites and retry restores the course',()=>{
  const g=new T.GameEngine();g.loadLevel(T.riftRegion(0));
  const m=g.road,copy=g.cloneState();
  assert.notEqual(copy.road.boxes[0],m.boxes[0]);
  const before=JSON.stringify(m);
  let j=0,hold=0,prev=false;
  for(let i=0;i<600&&g.player.alive;i++){
    if(g.player.onGround&&g.player.x+10>=[88,430,685][j]){hold=24;j++;}
    const down=hold-->0;
    g.step({right:true,jumpHeld:down,jumpPressed:down&&!prev,jumpReleased:!down&&prev});prev=down;
  }
  assert.ok(!g.player.alive&&m.boxes.some(b=>b.k==='K'&&b.live&&b.linked));
  assert.equal(g.player.deathCause,'spike');
  g.resetLevel();assert.equal(JSON.stringify(g.road),before);
  g.loadLevel(T.ALL_LEVELS[0]);assert.equal(g.road,null);
});
check('Rift: desktop and touch cross all eight worlds at four depths without air jumps',()=>{
  for(const touch of [false,true])for(const anchor of [0,16,160,321]){
    const g=new T.GameEngine({isTouchDevice:touch});
    g.loadLevel(T.riftRegion(anchor));
    const saved=[];g.onBeacon=a=>saved.push(a);
    const start=Math.floor(anchor/2);
    let last=-100,flips=0;
    for(let f=0;f<14400 && g.level.rift.n<start+8;f++){
      const p=g.player,r=g.level.rift,d=r.mirror?-1:1;
      const u=r.mirror?2940-p.x-10:p.x+10;
      const wait=g.scanners.some(s=>{
        const ahead=(s.x-p.x-10)*d;
        if(['mimic','jump'].includes(s.kind)&&ahead>0&&ahead<72&&p.onGround)last=f;
        return !['mimic','jump','bridge','duck'].includes(s.kind)&&s.phase!==3&&ahead>30&&ahead<165;
      });
      if([0,2,6].includes(r.biome)&&p.onGround&&[16,20,24,28,66,70,74,78].some(c=>c*30-u>0&&c*30-u<32))last=f;
      const before=g.gravityDir;
      g.step({left:!wait&&d<0,right:!wait&&d>0,jumpPressed:f===last,jumpHeld:f-last<12,jumpReleased:f-last===12,autoSprint:touch});
      if(g.gravityDir!==before)flips++;
      assert.ok(g.player.alive&&!g.cleared&&g.player.airJumpsLeft===1,'rift '+r.n+' at '+u);
    }
    assert.equal(flips,8);
    assert.deepEqual(saved,Array.from({length:16-anchor%2},(_,i)=>anchor+i+1));
  }
});

check('Rift: beacon survives death, restart, migration and reload without changing campaign progress',()=>{
  const g=new T.GameEngine(),store=new T.SaveManager();
  const old=store.data.unlockedLevel;
  g.onBeacon=a=>{store.data.trials.endless=a;store.save();};
  g.loadLevel(T.riftRegion(0));
  Object.assign(g.player,g.level.rift.mid);
  g.step({});
  assert.equal(store.data.trials.endless,1);
  const mid={...g.level.spawn};
  g.killPlayer('spike');
  for(let i=0;i<90;i++)g.step({});
  assert.ok(g.player.alive && g.player.x===mid.x);
  g.resetLevel();
  assert.equal(g.player.x,mid.x);
  const data=T.validateAndMigrateSave(JSON.parse(JSON.stringify(store.data)));
  assert.equal(data.unlockedLevel,old);
  const restored=T.riftRegion(data.trials.endless);
  assert.equal(restored.spawn.x,mid.x);
  assert.equal(JSON.stringify(restored.tiles),JSON.stringify(g.level.tiles));
  assert.equal(T.sanitizeTrials({endless:-5}).endless,0);
  assert.equal(T.sanitizeTrials({endless:1.2}).endless,0);
});

check('Rift: no homing beams, all eight decks differ, approach pads allow observation',()=>{
  const kinds=new Set(),decks=new Set();
  for(let i=0;i<8;i++){
    const lv=T.riftRegion(2*i);
    decks.add(lv.rift.sensors.map(s=>s.kind).sort().join());
    for(const s of lv.rift.sensors){
      kinds.add(s.kind);
      assert.ok(!('aim' in s)&&s.kind!=='lock');
      if(s.up)continue;
      const g=new T.GameEngine();g.loadLevel(T.riftRegion(2*i));
      Object.assign(g.player,{x:s.x-165*s.dir-10,y:s.y-26});
      for(let f=0;f<360;f++)g.step({});
      assert.ok(g.player.alive && g.levelDeathCount===0,i+' '+s.kind);
    }
  }
  assert.equal(kinds.size,11);
  assert.equal(decks.size,8);
});

check('Rift: former spring beam clears with no jump at five run-ups on desktop and touch',()=>{
  for(const touch of [false,true])for(const gap of [70,100,130,170,210]){
    const g=new T.GameEngine({isTouchDevice:touch});
    g.loadLevel(T.riftRegion(1));
    const s=g.scanners[3];
    assert.equal(s.kind,'bridge');
    Object.assign(g.player,{x:s.x-gap-10,y:s.y-26});
    for(let f=0;f<180&&g.level.rift.n===0;f++){
      g.step({right:true,autoSprint:touch});
      assert.ok(g.player.alive);
    }
    assert.equal(g.level.rift.n,1);
  }
});

check('Rift: bridges collapse, purple doors return to the beacon and echo has two impacts',()=>{
  const g=new T.GameEngine();g.loadLevel(T.riftRegion(1));
  const bridge=g.scanners[3];
  Object.assign(g.player,{x:bridge.x-10,y:bridge.y-26});
  for(let i=0;i<65;i++)g.step({});
  assert.ok(g.player.y>bridge.y||!g.player.alive);
  g.loadLevel(T.riftRegion(13));
  const fake=g.scanners.find(s=>s.kind==='mimic');
  Object.assign(g.player,{x:fake.x-10,y:fake.y-26});
  g.step({});
  assert.equal(g.player.x,g.level.spawn.x);
  assert.ok(g.player.alive&&fake.phase===3);
  const echo=T.riftRegion(14).rift.sensors.find(s=>s.kind==='echo');
  for(const [time,lethal] of [[.26,true],[.55,false],[1.02,true]]){
    const hit=T.riftHit({...echo,phase:2,time});
    assert.equal(!!hit&&hit.y+hit.h===echo.y,lethal);
  }
});

check('Editor: templates, gap-free brush, undo/redo, placement and zoom mapping',()=>{
  for(const key of ['blank','bridge','vault','wire'])assert.ok(T.validateLevel(T.editorStarter(key)).valid);
  const ed=Object.create(T.LevelEditor.prototype);
  Object.assign(ed,{level:T.editorStarter('blank'),tool:'tile',tileVal:1,undoStack:[],redoStack:[],selectedObjs:[],
    render(){},onChange(){},panX:0,panY:0,zoom:1});
  ed._handleDown(90,120);ed._handleMove(450,120);
  assert.ok(ed.level.tiles[4].slice(3,16).every(v=>v===1));
  ed.undo();assert.ok(ed.level.tiles[4].slice(3,16).every(v=>v===0));
  ed.redo();assert.equal(ed.level.tiles[4][10],1);
  ed.tool='preset';ed.pendingPreset='disappear_chain';ed._handleDown(240,270);
  assert.equal(ed.level.traps[0].x,240);assert.equal(ed.level.traps[0].chainTo,ed.level.traps[1].id);
  ed.setZoom(2);ed.viewport={screenToWorld:(x,y)=>({x,y})};
  assert.equal(ed._getCanvasPos({clientX:480,clientY:270}).x,480);
  ed.setZoom(1);assert.equal(ed.panX,0);
});

check('Optimizations: MP prank timers, falling_text crush, mimic_cloud snap, chained windups, PIPO_SPANS, O(1) solid grid & Rift-safe sky cache', () => {
  // 1. MP fake_countdown and hud_scramble expire cleanly in normal mode (extraMode: false)
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-mp-timers', chapter: 1, index: 1, nameZh: 'MP', nameEn: 'MP', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 304 }, exit: { x: 640, y: 282 }, tiles, traps: []
    });
    const eng = new T.GameEngine({ extraMode: false });
    eng.loadLevel(lv);
    eng.receiveRemotePrank('fake_countdown', 'Bob');
    eng.receiveRemotePrank('hud_scramble', 'Bob');
    assert.ok(eng.fakeCountdownVal > 0 && eng.extraHudPrankTimer > 0 && eng.extraGlitchTimer > 0 && eng.extraDeathFakeOffset > 0);
    for (let i = 0; i < 260; i++) eng.step({}, T.FIXED_DT);
    assert.equal(eng.fakeCountdownVal, 0, 'fakeCountdownVal must expire to 0 in normal mode');
    assert.equal(eng.extraHudPrankTimer, 0, 'extraHudPrankTimer must expire to 0 in normal mode');
    assert.equal(eng.extraDeathFakeOffset, 0, 'extraDeathFakeOffset must reset to 0 in normal mode');
    assert.equal(eng.extraGlitchTimer, 0, 'extraGlitchTimer must expire to 0 in normal mode');
  }

  // 2. falling_text kills player standing underneath on exact landing frame
  {
    const tiles = T.buildArena(24, 16, 12);
    const floorY = 12 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-ft-crush', chapter: 1, index: 1, nameZh: 'FTC', nameEn: 'FTC', hintZh: '', hintEn: '',
      width: 24, height: 16, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'ftc', type: 'falling_text', x: 210, y: 120, w: 120, h: 28, props: { range: 64 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 260;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    eng.player.x = 40;
    let placedForLanding = false;
    for (let i = 0; i < 90 && t.phase < 3; i++) {
      const nextStep = Math.min(840, (t.props._vy || 400) + 2400 * T.FIXED_DT) * T.FIXED_DT;
      if (t.phase === 2 && !placedForLanding && t.y + t.h + nextStep >= floorY - 1) {
        eng.player.x = 260;
        eng.player.y = floorY - 26;
        placedForLanding = true;
      }
      eng.step({}, T.FIXED_DT);
    }
    assert.equal(placedForLanding, true, 'Test should place player right before landing frame');
    assert.equal(t.phase, 3, 'falling_text must reach landed phase 3');
    assert.equal(eng.player.alive, false, 'falling_text must kill player underneath on exact landing frame');
    assert.equal(eng.player.deathCause, 'falling_text', 'deathCause must be falling_text');
  }

  // 3. mimic_cloud snaps flush on tile floor when hitFloor triggers
  {
    const tiles = T.buildArena(24, 14, 11);
    const floorY = 11 * T.TILE_SIZE;
    const lv = T.makeLevel({
      id: 'test-mc-snap', chapter: 2, index: 1, nameZh: 'MCS', nameEn: 'MCS', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: floorY - 26 }, exit: { x: 640, y: floorY - 48 }, tiles,
      traps: [{ id: 'mcs', type: 'mimic_cloud', x: 240, y: 180, w: 52, h: 30, props: { range: 85, telegraph: 0.11, dropDist: 200, speed: 450 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    const t = eng.traps[0];
    eng.player.x = 256;
    eng.player.y = floorY - 26;
    eng.step({}, T.FIXED_DT);
    eng.player.x = 40;
    for (let i = 0; i < 60 && t.phase < 3; i++) eng.step({}, T.FIXED_DT);
    assert.equal(t.phase, 3, 'mimic_cloud should reach landed phase 3');
    assert.ok(Math.abs(t.y + t.h - floorY) <= 1, `mimic_cloud must land flush on floor (got ${t.y + t.h} vs ${floorY})`);
  }

  // 4. Chained triggerTrap() preserves windup timers for crumble_floor, flip_platform & offscreen_missile
  {
    const tiles = T.buildArena(24, 14, 11);
    const lv = T.makeLevel({
      id: 'test-chain-windup', chapter: 3, index: 1, nameZh: 'CWU', nameEn: 'CWU', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 304 }, exit: { x: 640, y: 282 }, tiles,
      traps: [
        { id: 'cf', type: 'crumble_floor', x: 180, y: 330, w: 60, h: 30, props: { fallDelay: 0.22 } },
        { id: 'fp', type: 'flip_platform', x: 270, y: 330, w: 60, h: 20, props: { flipDelay: 0.19 } },
        { id: 'om', type: 'offscreen_missile', x: 690, y: 240, w: 32, h: 16, props: { reload: 1.1, telegraph: 0.27 } }
      ]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    eng.fireTarget('cf');
    eng.fireTarget('fp');
    eng.fireTarget('om');
    assert.ok(eng.traps[0].timer > 0.2, `crumble_floor chain trigger must preserve fallDelay (got ${eng.traps[0].timer})`);
    assert.ok(eng.traps[1].timer > 0.15, `flip_platform chain trigger must preserve flipDelay (got ${eng.traps[1].timer})`);
    assert.ok(eng.traps[2].timer > 0.25, `offscreen_missile chain trigger must preserve telegraph (got ${eng.traps[2].timer})`);
  }

  // 5. PIPO_SPANS matches PIPO_FRAMES pixel-for-pixel, _buildVisualSolidGrid is O(1) accurate, & _skyGradCache is Rift-safe
  {
    for (const [name, grid] of Object.entries(T.PIPO_FRAMES)) {
      const spans = T.PIPO_SPANS[name];
      assert.ok(Array.isArray(spans) && spans.length > 0, `PIPO_SPANS missing frame ${name}`);
      const rebuilt = grid.map((row) => '.'.repeat(row.length).split(''));
      for (const sp of spans) {
        for (let k = 0; k < sp.len; k++) rebuilt[sp.r][sp.c + k] = sp.ch;
      }
      assert.deepEqual(rebuilt.map((r) => r.join('')), grid, `PIPO_SPANS mismatch on frame ${name}`);
    }

    const tiles = T.buildArena(24, 14, 11);
    tiles[11][7] = 0; tiles[12][7] = 0; tiles[13][7] = 0;
    tiles[11][8] = 0; tiles[12][8] = 0; tiles[13][8] = 0;
    const lv = T.makeLevel({
      id: 'test-visgrid', chapter: 1, index: 1, nameZh: 'VG', nameEn: 'VG', hintZh: '', hintEn: '',
      width: 24, height: 14, spawn: { x: 40, y: 304 }, exit: { x: 640, y: 282 }, tiles,
      traps: [{ id: 'df', type: 'disappear_floor', x: 7 * 30, y: 11 * 30, w: 60, h: 30, props: { delay: 0 } }]
    });
    const eng = new T.GameEngine();
    eng.loadLevel(lv);
    let gradCalls = 0;
    const mockCtx = {
      imageSmoothingEnabled: false,
      fillStyle: '',
      createLinearGradient: () => ({ id: ++gradCalls, addColorStop() {} }),
      fillRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {}, save() {}, restore() {}
    };
    const renderer = new T.GameRenderer({ getContext: () => mockCtx }, { quality: 'high' });
    renderer._buildVisualSolidGrid(lv, eng);
    assert.equal(renderer._isVisualSolidAt(lv, 6, 11), true, 'Static floor tile must be solid');
    assert.equal(renderer._isVisualSolidAt(lv, 7, 11), true, 'Untriggered disappear_floor must appear solid');
    assert.equal(renderer._isVisualSolidAt(lv, 7, 13), true, 'Hidden sub-ground column beneath untriggered floor trap must appear solid');
    assert.equal(renderer._isVisualSolidAt(lv, 7, 10), false, 'Air tile above must be non-solid');
    eng.fireTarget('df');
    eng.step({}, T.FIXED_DT);
    renderer._buildVisualSolidGrid(lv, eng);
    assert.equal(renderer._isVisualSolidAt(lv, 7, 11), false, 'Vanished disappear_floor must become non-solid');
    assert.equal(renderer._isVisualSolidAt(lv, 7, 13), false, 'Sub-ground column beneath vanished trap must become non-solid');

    // Rift-safe sky gradient cache: same chapter with different skyTop/skyBot must rebuild gradient
    renderer._drawParallax(mockCtx, 1, { skyTop: '#609be6', skyBot: '#ffd4dd' }, 0, 'low', 960, 540, 10);
    const g1 = renderer._skyGradCache.grad;
    renderer._drawParallax(mockCtx, 1, { skyTop: '#609be6', skyBot: '#ffd4dd' }, 0, 'low', 960, 540, 10);
    assert.equal(renderer._skyGradCache.grad, g1, 'Identical sky gradient must reuse cache');
    renderer._drawParallax(mockCtx, 1, { skyTop: '#03658f', skyBot: '#7dd9e5' }, 0, 'low', 960, 540, 10);
    assert.notEqual(renderer._skyGradCache.grad, g1, 'Different Rift biome sky on same chapter must invalidate gradient cache');
    assert.equal(gradCalls, 2);
  }
});

check('Dual-platform architecture: resolvePlatformState, applyPlatformAttributes, smooth touch input & unified CSS', () => {
  // Desktop fine pointer
  const desk = T.resolvePlatformState({ isCoarse: false, orientation: 'landscape', viewportW: 1280, viewportH: 720, showTouchDock: true, touchForced: false, touchLayout: 'docked', swapTouchSides: false });
  assert.equal(desk.platform, 'desktop');
  assert.equal(desk.touchActive, false);
  assert.equal(desk.compactLandscape, false);
  assert.equal(desk.isTouchDevice, false);

  // Desktop with touch preview forced
  const deskPrev = T.resolvePlatformState({ isCoarse: false, orientation: 'landscape', viewportW: 1280, viewportH: 720, showTouchDock: true, touchForced: true, touchLayout: 'floating', swapTouchSides: true });
  assert.equal(deskPrev.platform, 'desktop');
  assert.equal(deskPrev.touchActive, true);
  assert.equal(deskPrev.touchLayout, 'floating');
  assert.equal(deskPrev.swapped, true);
  assert.equal(deskPrev.isTouchDevice, false, 'touchForced preview must not alter gameplay isTouchDevice');

  // Mobile compact landscape
  const mobL = T.resolvePlatformState({ isCoarse: true, orientation: 'landscape', viewportW: 844, viewportH: 390, showTouchDock: true, touchForced: false, touchLayout: 'docked', swapTouchSides: false });
  assert.equal(mobL.platform, 'mobile');
  assert.equal(mobL.compactLandscape, true);
  assert.equal(mobL.touchActive, true);
  assert.equal(mobL.isTouchDevice, true);

  // Mobile portrait with dock hidden
  const mobP = T.resolvePlatformState({ isCoarse: true, orientation: 'portrait', viewportW: 390, viewportH: 844, showTouchDock: false, touchForced: false });
  assert.equal(mobP.platform, 'mobile');
  assert.equal(mobP.touchActive, false);
  assert.equal(mobP.narrow, true);

  // Attribute & legacy class mirroring
  const mkNode = () => {
    const attrs = new Map();
    const cls = new Set();
    return {
      attrs, cls,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      classList: {
        toggle: (k, f) => (f ? cls.add(k) : cls.delete(k)),
        contains: (k) => cls.has(k)
      }
    };
  };
  const body = mkNode(), appEl = mkNode(), gameRoot = mkNode();
  T.applyPlatformAttributes({ body }, appEl, gameRoot, mobL);
  assert.equal(body.attrs.get('data-platform'), 'mobile');
  assert.equal(body.attrs.get('data-compact'), 'true');
  assert.equal(body.classList.contains('is-touch'), true);
  assert.equal(body.classList.contains('is-desktop'), false);
  assert.equal(gameRoot.attrs.get('data-touch-active'), 'true');
  assert.equal(gameRoot.classList.contains('layout-docked'), true);

  // D-pad center hysteresis prevents accidental flip on tiny thumb jitter
  const mkEl = (rect) => {
    const listeners = {};
    const cls = new Set();
    return {
      style: { transform: '' },
      classList: {
        add: (...a) => a.forEach((x) => cls.add(x)),
        remove: (...a) => a.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f ? cls.add(x) : cls.delete(x)),
        contains: (x) => cls.has(x)
      },
      setAttribute() {},
      getBoundingClientRect: () => rect,
      setPointerCapture: () => {},
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatch: (ev, e) => (listeners[ev] || []).forEach((fn) => fn({ preventDefault() {}, ...e }))
    };
  };
  const im = new T.InputManager({ keybinds: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', restart: 'KeyR', pause: 'Escape' } });
  const dpad = mkEl({ left: 0, top: 0, width: 160, height: 80 });
  const left = mkEl({ left: 0, top: 0, width: 76, height: 80, right: 76 });
  const right = mkEl({ left: 84, top: 0, width: 76, height: 80, right: 160 });
  im.bindDpad(dpad, left, right);
  dpad.dispatch('pointerdown', { pointerId: 5, clientX: 40 });
  assert.equal(im.touchState.left, true);
  dpad.dispatch('pointermove', { pointerId: 5, clientX: 83 }); // within ~5.6px deadband from mid=80
  assert.equal(im.touchState.left, true, 'Small jitter inside D-pad deadband should not flicker direction');
  dpad.dispatch('pointermove', { pointerId: 5, clientX: 110 });
  assert.equal(im.touchState.right, true, 'Intentional slide across midline must flip cleanly');

  // CSS architecture checks
  const css = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');
  assert.ok(css.includes('[data-touch-active="true"]'), 'styles.css must use unified data-touch-active rules');
  assert.ok(!css.includes('margin:-50px'), 'Negative margin modes-scope hack must be removed');
  assert.ok(!/,\s*@media/.test(css), 'styles.css must not contain stray comma before @media');
});

check('Skyway: five continuous quarter turns keep flat controls and retrace on reversal',()=>{
  let prev=T.skyRail(0);
  for(let x=1;x<8880;x++){
    const q=T.skyRail(x);
    assert.ok(Math.abs(Math.hypot(q.x-prev.x,q.z-prev.z)-1)<.00001);
    assert.ok(q.yaw>=prev.yaw&&q.yaw-prev.yaw<.009);
    prev=q;
  }
  for(const [i,x] of T.SKY_BENDS.entries()){
    assert.ok(Math.abs(T.skyRail(x).yaw-(i+.5)*Math.PI/2)<1e-8);
  }
  assert.ok(Math.abs(prev.yaw-2.5*Math.PI)<1e-8);
  const input=new T.InputManager(T.createDefaultSettings()),g=new T.GameEngine();
  g.loadLevel(T.skyStage(),false,[132]);
  const press=(code)=>input._handleKeyDown({code,preventDefault(){}});
  press('ArrowRight');
  for(let i=0;i<105;i++)g.step(input.sample());
  assert.ok(g.player.x>450&&g.player.onGround&&g.player.z===undefined);
  input.clearAll();press('KeyA');
  for(let i=0;i<78;i++)g.step(input.sample());
  assert.ok(g.player.x<260&&T.skyRail(g.player.x).yaw===0);
  input.clearAll();press('KeyW');g.step(input.sample());
  assert.ok(g.player.vy<0&&g.jumped);
  input.clearAll();g.step(input.sample());press('ArrowUp');g.step(input.sample());
  assert.ok(g.airUsed);assert.equal(g.ghostFrames.length,0);
});

check('Skyway sightlines: five corners in both directions hide remote faces, never the local deck',()=>{
  for(const bend of T.SKY_BENDS)for(const dir of [-1,1]){
    let shown=false;
    for(let step=-180;step<=180;step+=3){
      const at=bend+dir*step,view=T.skySight(at),target=bend+dir*210;
      assert.equal(view.layer(at),'front');
      assert.ok(view.visible(at)&&view.visible(at+dir*75));
      assert.ok(view.facing(bend,41)>0);
      if(step<=-90){
        assert.equal(view.visible(target),false);
        assert.notEqual(view.layer(target),'front');
      }
      if(step>=0)assert.ok(view.visible(target));
      if(shown)assert.ok(view.visible(target),'no flickering at the reveal');
      shown=view.visible(target);
    }
  }
  assert.equal(T.skySight(270).layer(750),'hidden');
  assert.equal(T.skySight(450).layer(750),'front');
  assert.equal(T.skySight(5990).layer(6420),'rear');
  assert.ok(T.skySight(3100).visible(3285),'spikes visible at their warning line');
  assert.ok(T.skySight(6315).visible(6510),'cover visible when the bridge cracks');
});

check('Skyway render: tower occludes far road, EXIT is attached to its face, Pipo stays on top',()=>{
  const g=new T.GameEngine();g.loadLevel(T.skyStage());
  function sample(at,quality,w,h){
    const calls=[];
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      fillText:t=>calls.push(t),fill(){calls.push(this.fillStyle);},
      fillRect(){calls.push(this.fillStyle);},
      transform(...v){assert.ok(v.every(Number.isFinite));}
    },{get:(obj,key)=>obj[key]??(()=>{})});
    g.player.x=at-10;g.player.y=T.skyFloor(at)-26;
    const before=JSON.stringify([g.player,g.sky,g.exitPos]);
    T.drawSkyway(ctx,g,w,h,{},quality);
    assert.equal(JSON.stringify([g.player,g.sky,g.exitPos]),before);
    return calls;
  }
  for(const [quality,w,h] of [['low',580,346],['high',1280,720]]){
    assert.ok(!sample(4370,quality,w,h).includes('EXIT'));
    assert.ok(sample(4470,quality,w,h).includes('EXIT'));
    const paint=sample(6120,quality,w,h);
    const tower=paint.indexOf('05'),dial=paint.indexOf('#ffedb0');
    assert.ok(paint.indexOf('#edac68')>=0&&paint.indexOf('#edac68')<tower);
    assert.ok(tower<dial&&dial<paint.lastIndexOf('#ef9c3d'));
    assert.ok(paint.lastIndexOf('#ef9c3d')<paint.lastIndexOf('#185486'));
  }
});

// No teleport, camera manipulation or trap overrides. Miss one gap after
// each beacon in the retry run and finish with the same sequence of inputs.
function bendRun(touch,lead=35,retry=false,blind=false,temptation=''){
  const g=new T.GameEngine({isTouchDevice:touch}),input=new T.InputManager(T.createDefaultSettings());
  g.loadLevel(T.skyStage());
  const missed=new Set(),respawns=[],turns=new Set();
  let warned=false,hold=0,passedDoor=false,covered=false;
  for(let i=0;i<3600&&!g.cleared;i++){
    const p=g.player,x=p.x+10,s=g.sky;
    if(!p.alive){
      if(!retry||p.deathCause!=='pit'||respawns.length>=3)
        return {x,cause:p.deathCause,stop:s.stop,warned,time:g.levelElapsed};
      input.clearAll();g.step({});
      if(g.player.alive){respawns.push(g.player.x+10);hold=0;}
      continue;
    }
    for(const turn of T.SKY_BENDS)if(Math.abs(x-turn)<4)turns.add(turn);
    if(x>8430&&x<8500&&g.exitLocked)passedDoor=true;
    if(s.events.bridge>0&&x<6400)covered=true;
    const skip=retry&&s.stop>0&&!missed.has(s.stop);
    if(skip&&!p.onGround)missed.add(s.stop);
    const jumps=[660-lead,1290-lead,2100-lead,2670-lead,3450-lead,4140-lead,4920-lead];
    jumps.push(5820-lead,7110-lead,7790,8160-lead);
    if(temptation!=='bridge')jumps.push(6510-lead);
    if(temptation==='arrow')jumps.push(6760);
    if(temptation==='sham')jumps.push(7660);
    if(!blind)jumps.push(840,1040,3210,5080,5290);
    if(!skip&&(p.onGround||p.coyoteTimer>0)&&jumps.some(t=>x>=t&&x<t+6))hold=29;
    const wait=(x>2350&&x<2430&&s.events.press<1.38)||(x>3860&&x<3960&&s.events.echo<1.38)||
      (temptation!=='gate'&&x>7330&&x<7440&&s.events.bell<1.65);
    const back=!!s.events.reverse&&temptation!=='decoy';
    if(touch){
      input.setTouch('left',back);input.setTouch('right',!back&&!wait);input.setTouch('jump',hold>0);input.touchAutoSprint=true;
    }else{
      input.keysDown.clear();
      if(!wait)input.keysDown.add(back?'KeyA':'KeyD');
      if(hold>0)input.keysDown.add('Space');
    }
    hold--;g.step(input.sample());
    if(T.skyHazards(s)[0].warn)warned=true;
  }
  return {clear:g.cleared,time:g.levelElapsed,respawns,turns:turns.size,stop:g.sky.stop,
    paint:g.sky.events.paint>0,passedDoor,covered,encore:!!g.sky.events.encore,
    reverse:!!g.sky.events.reverse,x:g.player.x,ghosts:g.ghostFrames.length};
}
check('Skyway: keyboard and touch traverse five bends, three beacons, decoys, gates and return exit',()=>{
  for(const touch of [false,true]){
    for(const lead of [26,36,46]){
      const run=bendRun(touch,lead);
      assert.ok(run.clear&&run.stop===3&&run.turns===5&&run.paint&&!run.ghosts,JSON.stringify(run));
      assert.ok(run.passedDoor&&run.covered&&run.encore&&run.reverse&&run.x<8430);
    }
    const retry=bendRun(touch,35,true);
    assert.ok(retry.clear,JSON.stringify(retry));
    assert.deepEqual(retry.respawns,[1860,3690,5610]);
    const bait=bendRun(touch,35,false,true);
    assert.ok(bait.cause==='spike'&&bait.warned,JSON.stringify(bait));
  }
});

check('Bell Tower: the painted bridge, arrow, first opening and decoy exit cannot be trusted',()=>{
  assert.equal(T.skyFloor(T.SKY_BELL.bridge+15),null);
  assert.equal(T.skyBellGate(.58).rise,0);
  assert.ok(T.skyBellGate(.58).warn&&T.skyBellGate(.97).rise===1&&!T.skyBellGate(1.6).warn);
  for(const [choice,cause,min,max] of [['bridge','pit',6510,6740],['arrow','crush',6800,6910],
      ['gate','crush',7440,7530],['sham','spike',7830,7920]]){
    const run=bendRun(false,35,false,false,choice);
    assert.ok(run.cause===cause&&run.x>=min&&run.x<=max,JSON.stringify({choice,run}));
  }
  const wrong=bendRun(false,35,false,false,'decoy');
  assert.ok(!wrong.clear&&wrong.x>8660&&wrong.reverse);
});

check('Bell Tower: retreat rearms both strokes, standing still does not, restart clears the exit latch',()=>{
  const g=new T.GameEngine();
  g.loadLevel(T.skyStage());
  // Isolate the sensor on its straight deck; the end-to-end runs above use only player inputs.
  g.sky.stop=3;g.resetLevel();
  assert.equal(g.player.x+10,T.SKY_SAVES[3]);assert.ok(g.exitLocked);
  Object.assign(g.player,{x:7240,y:334});
  const cross=()=>{
    for(let i=0;i<16;i++)g.step({right:true});
    for(let i=0;i<42;i++)g.step({});
    assert.ok(g.sky.events.encore&&g.sky.events.bell<1.1);
  };
  cross();
  for(let i=0;i<34;i++)g.step({left:true});
  assert.ok(!g.sky.events.bell&&!g.sky.events.encore);
  for(let i=0;i<40;i++)g.step({right:true});
  for(let i=0;i<45;i++)g.step({});
  assert.ok(g.sky.events.encore);
  const count=g.chainCount;
  for(let i=0;i<300;i++)g.step({});
  assert.equal(g.chainCount,count);assert.equal(T.skyBellGate(g.sky.events.bell).rise,0);
  g.player.x=T.SKY_BELL.switchAt;g.player.y=304;g.step({});
  assert.ok(!g.exitLocked&&g.sky.events.reverse);
  g.resetLevel();assert.ok(g.exitLocked&&!g.sky.events.reverse);
  assert.equal(g.player.x+10,T.SKY_SAVES[3]);
});

check('Skyway: independent records, preserved legacy PB, fresh start and solo guard',()=>{
  const g=new T.GameEngine();g.loadLevel(T.skyStage());
  assert.equal(g.sky.stop,0);assert.equal(g.player.x,80);
  assert.equal(T.skyHazards(g.sky)[0].h,0);
  g.loadLevel(T.ALL_LEVELS[0]);assert.equal(g.sky,null);
  const app=new T.TrustNothingApp(),menu={};
  app.root={querySelector:id=>id==='#btn-clear-menu'?menu:{classList:{remove(){},add(){}}}};
  const base=JSON.stringify(app.save.data.clearedLevels);
  app.save.data.trials.skyway=18;app.save.data.trials.skyBend=25;
  app.playMode='skyway';app.engine.level=T.skyStage();app._onLevelClear(29);app._onLevelClear(40);
  assert.equal(menu.hidden,true);
  assert.equal(T.sanitizeTrials(app.save.data.trials).skyBend,25);
  assert.equal(T.sanitizeTrials(app.save.data.trials).skyBell,29);
  assert.equal(T.sanitizeTrials({skyBell:-3}).skyBell,undefined);
  assert.equal(T.sanitizeTrials(app.save.data.trials).skyway,18);
  assert.equal(T.sanitizeTrials({skyBend:-3}).skyBend,undefined);
  assert.equal(JSON.stringify(app.save.data.clearedLevels),base);
  app.mp.isConnected=()=>true;app.playMode='normal';app.startLevel(0,'skyway');
  assert.equal(app.playMode,'normal');
});

check('Kiln: 40 full single-jump runs through moving masonry, gravity and the escaping door',()=>{
  const edges=[1380,1500,1620,1740,1940,2780,3570,3690,3810,4360,4730];
  for(const touch of [false,true])for(const hold of [11,13,17,22])for(const lead of [45,55,65,75,85]){
    const g=new T.GameEngine({isTouchDevice:touch});
    g.loadLevel(T.kilnStage());
    let last=-100,j=0,flips=0;
    for(let f=0;f<2200&&!g.cleared;f++){
      const p=g.player,x=p.x+10,k=g.kiln;
      const wait=(x>=445&&x<530&&k.flip<1.3)||(x>=734&&x<815&&k.press<1.55)||
        (x>=2910&&x<3030&&k.ceiling<1.4)||(x>=3452&&x<3540&&k.blade<1.56);
      if(!wait&&p.onGround&&x>=edges[j]-([0,1,2,3,6,7,8].includes(j)?30:lead)){
        last=f;j++;
      }
      const prev=g.gravityDir;
      g.step({right:!wait,autoSprint:touch,jumpHeld:f-last<hold,jumpPressed:f===last,jumpReleased:f-last===hold});
      if(g.gravityDir!==prev)flips++;
      assert.ok(g.player.alive&&g.player.airJumpsLeft===1,[touch,hold,lead,x].join('/'));
    }
    assert.ok(g.cleared&&g.exitPos.x===5040);
    assert.equal(j,11);assert.equal(flips,2);assert.equal(g.kiln.stop,4);
  }
});

check('Kiln: bait catches blind sprint, four local respawns, clean campaign handoff',()=>{
  const g=new T.GameEngine();
  g.loadLevel(T.kilnStage());
  for(let i=0;i<130&&g.player.alive;i++)g.step({right:true});
  assert.ok(!g.player.alive);
  g.resetLevel();
  for(let i=1;i<T.KILN_STOPS.length;i++){
    const [x,y]=T.KILN_STOPS[i];
    Object.assign(g.player,{x:x-10,y:y-26});
    g.step({});
    assert.equal(g.kiln.stop,i);
    g.killPlayer('spike');
    for(let f=0;f<60;f++)g.step({});
    assert.ok(g.player.alive && Math.abs(g.player.x+10-x)<1);
    assert.equal(g.gravityDir,1);
  }
  g.loadLevel(T.ALL_LEVELS[0]);assert.equal(g.kiln,null);
  assert.equal(T.sanitizeTrials({kiln:32.5}).kiln,32.5);
  assert.equal(T.sanitizeTrials({kiln:-1}).kiln,undefined);
  const data=T.createDefaultSave();data.settings.brickStyle=true;
  assert.ok(T.validateAndMigrateSave(data).settings.brickStyle);
});

check('Arcade: legacy saves opt in, display and safety settings remain independent, art fits at native scale',()=>{
  const data=T.createDefaultSave();
  assert.equal(data.settings.arcadeStyle,true);
  delete data.settings.arcadeStyle;
  assert.equal(T.validateAndMigrateSave(data).settings.arcadeStyle,true);
  data.settings.arcadeStyle=false;data.settings.antiFlash=true;
  const after=T.validateAndMigrateSave(JSON.parse(JSON.stringify(data))).settings;
  assert.ok(!after.arcadeStyle&&after.antiFlash&&after.brickStyle);
  const stamps={};
  T.drawArcadeDecals({querySelector(id){
    const [w,h]=id==='#arcade-clear'?[99,10]:[18,18];
    stamps[id]=0;
    return {getContext:()=>({fillRect(x,y,b,d){
      assert.ok(x>=0&&y>=0&&x+b<=w&&y+d<=h,id);
      stamps[id]++;
    }})};
  }});
  assert.equal(Object.keys(stamps).length,3);
  assert.ok(Object.values(stamps).every(n=>n>80));
  for(const rows of Object.values(T.ARCADE_DECALS))
    assert.ok(rows.length===18&&rows.every(row=>row.length===18));
});

check('Arcade: jingles replace the original cues, preserve the fake exit and respect mute',()=>{
  function notes(id,settings={}){
    const audio=new T.SoundEngine({...T.createDefaultSettings(),...settings});
    const result=[];
    audio.ctx={state:'running'};audio._tone=(...args)=>result.push(args);audio._noise=()=>{};
    audio.play(id);return result;
  }
  const real=notes('clear'),fake=notes('fake_clear');
  assert.equal(real.length,9);
  assert.deepEqual(fake.slice(0,real.length),real);
  assert.equal(fake.length,real.length+1);
  assert.equal(notes('secret').length,5);
  assert.equal(notes('secret',{arcadeStyle:false}).length,3);
  assert.equal(notes('clear',{arcadeStyle:false}).length,4);
  assert.deepEqual(notes('clear',{muted:true}),[]);
  assert.deepEqual(notes('secret',{sfxVol:0}),[]);
  assert.deepEqual(notes('relay'),notes('relay',{arcadeStyle:false}));
});

check('Cartridge: six distinct pixel landscapes and matching gates, no gameplay state needed',()=>{
  const scenes=new Set();
  const colors=new Set();
  const c={fillRect(x,y,w,h){
    assert.ok([x,y,w,h].every(Number.isFinite));colors.add(this.fillStyle);
  },save(){},restore(){},scale(){}};
  for(let ch=1;ch<=6;ch++){
    colors.clear();T.cartridgeSky(c,ch,133,960,540,false);
    assert.ok(colors.size>=7);scenes.add([...colors].join(','));
    assert.equal(T.CART_TILES[ch-1].faces.length,4);
  }
  assert.equal(scenes.size,6);
  colors.clear();T.cartridgeExit(c,5,5,36,48,true);
  assert.ok(colors.has('#ffd275'));
  colors.clear();T.cartridgeExit(c,5,5,36,48,false);
  assert.ok(colors.has('#4cebb8'));
  for(const name of ['menu','modes','multiplayer','chapters','settings','trophy','lock','time'])
    assert.ok(T.cabinetIcon(name).includes('shape-rendering="crispEdges"'));
});

check('Cartridge: all six chapter scores schedule pulse, triangle and noise on the music bus',()=>{
  const audio=new T.SoundEngine(T.createDefaultSettings()),bus={};
  for(let ch=1;ch<=6;ch++){
    const waves=new Set(),score=T.CHAPTER_THEMES[ch];
    audio.currentChapter=ch;
    audio._toneAt=(at,freq,dur,wave,gain,slide,dest)=>{
      assert.equal(dest,bus);assert.ok(freq>0&&dur>0&&gain>0&&at>=audio.nextNoteTime);
      waves.add(wave);
    };
    audio._noiseAt=(at,dur,gain,dest)=>{assert.equal(dest,bus);waves.add('noise');};
    for(let n=0;n<64;n++){
      audio.stepIdx=n;audio.nextNoteTime=n*.2;
      audio._chipStep(score,n%score.melody.length,.2,1,bus);
    }
    assert.deepEqual([...waves].sort(),['noise','square','triangle']);
  }
});

check('3.11 defaults: opt out of brick art once, keep it across reload and import',()=>{
  const d=T.createDefaultSave();
  assert.ok(d.settings.brickStyle&&d.settings.chatter&&d.settings.scares);
  d.settings.brickStyle=false;d.settings.scares=false;d.settings.chatter=false;
  const current=T.validateAndMigrateSave(JSON.parse(JSON.stringify(d)));
  assert.ok(!current.settings.brickStyle&&!current.settings.scares&&!current.settings.chatter);
  delete d.settings.brickDefaultV2;
  assert.equal(T.validateAndMigrateSave(d).settings.brickStyle,true);
});

check('All three scares are terminal and match no-trap movement on every tick, including malformed flags',()=>{
  for(const variant of [0,1,2])for(const touch of [false,true]){
    const src=T.ALL_LEVELS.find(l=>l.id==='1-4');
    const scare={type:'scare_pop',x:78,y:360,w:42,h:42,id:'boo',chainTo:'bad',props:{variant,lethal:true,solid:true}};
    const spike={type:'chain_spike',id:'bad',x:90,y:420,w:30,h:30};
    const base=new T.GameEngine({isTouchDevice:touch}),g=new T.GameEngine({isTouchDevice:touch,onTrapTrigger:()=>assert.fail('network')});
    base.loadLevel({...src,traps:[]});g.loadLevel({...src,traps:[scare,spike]});
    for(let f=0;f<145;f++){
      const input={right:f>22,autoSprint:touch,jumpHeld:f>=27&&f<45,jumpPressed:f===27,jumpReleased:f===45};
      base.step(input);g.step(input);
      for(const k of ['x','y','vx','vy','onGround','alive','airJumpsLeft'])assert.equal(g.player[k],base.player[k],k);
      assert.ok(!g.traps[0].lethal&&!g.traps[0].solid&&!g.traps[1].triggered);
    }
    assert.equal(g.scareCount,1);
  }
});

check('Relay forks, timed domino propagation and cycles resolve once without recursion',()=>{
  for(const jump of [false,true]){
    const g=new T.GameEngine();
    g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='2-5'));
    g.fireTarget('relay');
    for(let i=0;i<35;i++)T.updateTraps(g,1/60,{jumpPressed:jump&&i===6});
    assert.equal(g.traps.find(t=>t.id==='thorn').triggered,jump);
    assert.equal(g.traps.find(t=>t.id==='boo').triggered,!jump);
  }
  const g=new T.GameEngine();
  g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='6-7'));
  g.fireTarget('ch1');
  for(let f=0;f<7;f++)T.updateTraps(g,1/60);
  assert.ok(!g.traps.find(t=>t.id==='ch2').triggered);
  for(let f=0;f<90;f++)T.updateTraps(g,1/60);
  for(const id of ['ch2','ch3','ch4','boo'])assert.ok(g.traps.find(t=>t.id===id).triggered,id);
  assert.equal(g.chainCount,4);
  g.loadLevel({...g.level,traps:['a','b'].map((id,i)=>({type:'trick_relay',id,x:200,y:90,w:60,h:24,props:{linkOnly:true},chainTo:i?'a':'b'}))});
  g.fireTarget('a');
  for(let f=0;f<240;f++)T.updateTraps(g,1/60);
  assert.equal(g.chainCount,2);
});

check('Domino: absolute delays, stable ties, cloned queues, legacy fallback and reset boundaries',()=>{
  const g=new T.GameEngine(),lv=T.midStage(10),r=lv[T.MIDWAY].rooms.find(o=>o.kind==='=');
  g.loadLevel(lv);
  const t=g.traps[r.act],ids=t.chain.map(e=>e.target);
  t.chain=[{target:ids[0],delay:.3},{target:ids[1],delay:.1},{target:ids[2],delay:.1}];
  const seen=[],fire=g.fireTarget.bind(g);
  g.fireTarget=id=>{seen.push(id);fire(id);};
  fire(t.id);
  T.updateTraps(g,1/60);
  assert.equal(g.dominoQueue.length,3);
  const copy=g.cloneState();assert.notEqual(copy.dominoQueue[0],g.dominoQueue[0]);
  for(let i=0;i<6;i++)T.updateTraps(g,1/60);
  assert.deepEqual(seen,[ids[1],ids[2]]);
  assert.equal(copy.dominoQueue.length,3);
  for(let i=0;i<12;i++)T.updateTraps(g,1/60);
  assert.deepEqual(seen,[ids[1],ids[2],ids[0]]);
  copy.killPlayer('pit');assert.equal(copy.dominoQueue.length,0);
  copy.resetLevel();assert.equal(copy.dominoTime,0);
  copy.fireTarget(t.id);T.updateTraps(copy,1/60);copy.loadLevel(T.ALL_LEVELS[0]);
  assert.equal(copy.dominoQueue.length,0);
});
check('Double bluff: two harmless lessons, then two masks and a visible strike exactly 18 ticks later',()=>{
  for(const enabled of [true,false])for(const idx of [1,2,7,11]){
    const g=new T.GameEngine(),lv=T.midStage(idx);g.loadLevel(lv);
    g.narrator={settings:{scares:enabled},emit(){},update(){}};
    const r=g.mid.rooms.find(q=>['~','*'].includes(q.kind)),pad=g.traps[r.act];
    const targets=pad.chain.map(e=>g.traps.find(t=>t.id===e.target));
    g.fireTarget(pad.id);
    let second=-1,last=-1;
    for(let f=0;f<=42;f++){
      T.updateTraps(g,1/60);
      assert.ok(!targets[0].lethal&&!targets[1].lethal);
      if(second<0&&targets[1].triggered)second=f;
      if(last<0&&targets[2]?.lethal){last=f;assert.ok(targets[2].visible);}
    }
    assert.equal(g.scareCount,enabled?2:0);
    assert.ok(second>0);
    if(idx<4)assert.equal(last,-1);
    else assert.equal(last-second,18);
  }
});
check('Reaction router: 32 device/response trials, first response wins and only one safe instinct per plate',()=>{
  for(const i of [4,5,8,9])for(const touch of [false,true]){
    const lv=T.midStage(i),r=lv[T.MIDWAY].rooms.find(q=>q.safeReaction);
    let safe=0;
    for(const key of ['onJump','onRetreat','onStop','onRush']){
      const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(lv);
      Object.assign(g.player,{x:r.x+54,y:r.y-26,onGround:true});
      const pad=g.traps[r.act];
      for(let f=0;f<67&&g.player.alive;f++){
        g.step({autoSprint:touch,left:key==='onRetreat'&&f<7,
          right:key==='onRush'||key==='onJump'||key==='onRetreat'&&f>=7||f>35,
          jumpPressed:key==='onJump'&&!f,jumpHeld:key==='onJump'&&f<20});
        if(key==='onStop'&&f<21)assert.ok(!pad.reaction);
      }
      assert.equal(pad.reaction,key);
      assert.equal(g.player.alive,key===r.safeReaction,lv.id+' '+key);
      if(g.player.alive)safe++;
    }
    assert.equal(safe,1);
  }
});
check('Bait: outer ring, inner commit, retreat into pincer, finite opening and rearm across three weapons',()=>{
  const types=new Set();
  for(const lv of [T.midStage(6),T.midStage(10),T.longStage(1),T.longStage(4),T.longStage(5)]){
    const r=lv[T.MIDWAY].rooms.find(q=>q.kind==='!');
    for(const mode of ['dash','freeze','over','bait']){
      const g=new T.GameEngine();g.loadLevel(lv);
      const t=g.traps[r.act],s=g.pincers.find(z=>z.front===r.n);
      types.add(t.type);
      Object.assign(g.player,{x:r.x,y:r.y-26,onGround:true});
      let window=false;
      for(let f=0;f<244&&g.player.alive&&g.player.x<r.end-40;f++){
        const d=g.player.x+10-r.x,wait=t.phase===1||t.phase===2;
        g.step({left:mode==='over'&&!!t.phase&&d>48||mode==='bait'&&wait&&d>113,
          right:mode==='dash'||mode==='freeze'&&d<142||mode==='over'&&!t.phase||mode==='bait'&&!wait});
        if(t.phase===3&&t.baited){window=true;assert.ok(!t.lethal&&!t.solid);}
      }
      assert.equal(g.player.alive,mode==='bait',lv.id+' '+mode);
      if(mode==='over')assert.ok(s.fired);
      if(mode==='bait'){
        assert.ok(window&&g.player.x>=r.end-40);
        for(let f=0;f<120;f++)T.updateTraps(g,1/60);
        assert.equal(t.phase,0);
      }
    }
  }
  assert.equal(types.size,3);
});
check('Grudge: local previous death plus a new jump, no change to first-life collision, ghosts or manual restarts',()=>{
  const lv=T.midStage(0),r=lv[T.MIDWAY].rooms.find(q=>q.grudge!=null);
  const tiles=JSON.stringify(lv.tiles);
  for(const mode of ['first','near','far','walk','manual','team','ghost']){
    const g=new T.GameEngine();g.loadLevel(lv);
    if(mode!=='first'){
      Object.assign(g.player,{x:r.x+(mode==='far'?480:123),y:r.y-26});
      g.killPlayer(mode==='team'?'team_wipe':'spike');
      if(mode==='ghost')g._isGhost=true;
      g.resetLevel();
      if(mode==='manual')g.resetLevel();
    }
    const counter=g.traps[r.grudge];
    assert.ok(!counter.lethal&&!counter.solid&&!counter.visible);
    Object.assign(g.player,{x:r.x+77,y:r.y-26,onGround:true});
    for(let f=0;f<15&&g.player.alive;f++)g.step({jumpPressed:!f&&mode!=='walk',jumpHeld:mode!=='walk'});
    assert.equal(counter.triggered,mode==='near',mode);
    assert.equal(g.player.alive,mode!=='near',mode);
    if(mode==='near'){g.resetLevel();assert.ok(!g.traps[r.grudge].counterReady);}
    assert.equal(JSON.stringify(lv.tiles),tiles);
  }
});
check('Grudge M1-1: actual death, retry jump caught, or survive the armed retry on foot on either device',()=>{
  for(const touch of [false,true])for(const counterJump of [true,false]){
    const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(T.midStage(0));
    for(let life=0;life<2;life++){
      const [gap,teeth]=g.mid.rooms,head=g.traps[teeth.grudge];
      assert.equal(!!head.counterReady,life===1);
      let hold=0,overGap=false,second=false,paused=0;
      for(let f=0;f<550&&g.player.alive&&g.player.x<teeth.end;f++){
        const d=g.player.x+10-teeth.x;
        const jump=g.player.onGround&&(!overGap&&g.player.x+10>=gap.x+111||
          life===1&&counterJump&&!second&&d>=101);
        if(jump){hold=24;second=overGap;overGap=true;}
        const wait=d>=40&&d<78&&teeth.signal||life===1&&!counterJump&&d>=113&&paused++<95;
        g.step({right:!wait,autoSprint:touch,jumpPressed:jump,jumpHeld:hold>0,jumpReleased:hold===0});
        hold--;assert.equal(g.player.airJumpsLeft,1);
      }
      if(life===0){
        assert.ok(!g.player.alive&&!head.triggered);g.resetLevel();
      }else if(counterJump)assert.ok(!g.player.alive&&head.triggered);
      else assert.ok(g.player.alive&&g.player.x>=teeth.end&&!head.triggered);
    }
  }
});
check('Editor: timing, branch links and copied groups survive JSON and remap locally',()=>{
  const ed=Object.create(T.LevelEditor.prototype);
  Object.assign(ed,{level:T.editorStarter('blank'),undoStack:[],redoStack:[],selectedObjs:[],render(){},onChange(){}});
  ed.placePreset('double_bluff',90,390);ed.updateSelectedProp('beat2Delay',.77);
  ed.copySelected();ed.pasteSelected();
  const copy=ed.selectedObjs,plate=copy[0];
  assert.equal(plate.chain[2].delay,.77);assert.equal(plate.chain[2].target,copy[3].id);
  ed.placePreset('four_ways',120,390);ed.copySelected();ed.pasteSelected();
  for(const k of ['onJump','onRetreat','onStop','onRush'])
    assert.ok(ed.selectedObjs.some(t=>t.id===ed.selectedObj.props[k]));
  const imported=JSON.parse(JSON.stringify(ed.level));
  assert.ok(T.validateLevel(imported).valid);
  imported.traps[0].chain[1].delay=-1;
  assert.ok(!T.validateLevel(imported).valid);
});
check('Narrator: events, not elapsed seconds, select silence, chuckle, hint and recovery',()=>{
  const heard=[],sound={speak:x=>heard.push(x),laugh:()=>heard.push('ha')};
  const n=new T.NarratorSystem(T.createDefaultSettings(),sound);
  n.emit('level_enter',{chapter:1,levelId:'1-1'});
  const fall=()=>n.emit('death_at_spot',{cause:'pit',x:325,y:400,levelId:'1-1'});
  fall();assert.equal(heard.length,1);fall();assert.equal(heard.at(-1),'ha');
  fall();assert.equal(n.memory.totalSessionDeaths,3);
  assert.ok(T.EVENT_LINES.same_pit.some(l=>l.zh===n.currentText));
  for(let i=0;i<10;i++){fall();n.update(120);n.emit('idle_long');}
  assert.equal(heard.length,3);
  n.observe({elapsed:2,gravityDir:1,player:{x:380,vx:180},level:{id:'1-1',spawn:{x:60}},traps:[]},1/60);
  assert.ok(T.EVENT_LINES.past_spot.some(l=>l.zh===n.currentText));
  sound.talking=true;n.emit('boo_jump');sound.talking=false;n.update(30);
  assert.equal(heard.length,4);
  n.emit('boo_jump');assert.equal(heard.at(-1),'ha');
  n.settings.narratorOn=false;n.update(.01);n.emit('domino');
  assert.equal(n.timer,0);
  assert.equal(heard.length,5);
});

check('New feats cover existing records and actual run conditions without duplicate unlocks',()=>{
  const s=new T.SaveManager();s.data=T.createDefaultSave();
  const before=s.data.achievements.length;
  s.checkFeats();assert.equal(s.data.achievements.length,before);
  s.data.trials.endless=48;s.data.trials.kiln=20;
  s.checkFeats({mode:'kiln',deaths:0,scared:true,links:2});
  s.checkFeats({story:true,jumped:true,airUsed:false,deaths:5});
  for(const id of ['kiln_win','kiln_clean','rift_first','rift_loop','rift_triple','comeback','no_air','boo_clean','chain_win'])
    assert.equal(s.data.achievements.filter(a=>a===id).length,1,id);
  const a=new T.TrustNothingApp();
  for(const lang of ['en','zh-TW']){
    a.save.data.settings.lang=lang;
    for(const lv of T.ALL_LEVELS)assert.equal(a._chapterLabel(lv),T.TRANSLATIONS[lang].chaptersList[lv.chapter-1].name);
  }
});

check('5-2 prism: no timer flip on either door, exit and re-entry rearm, reset and clones preserve state',()=>{
  for(const touch of [false,true]){
    const g=new T.GameEngine({isTouchDevice:touch});
    g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='5-2'));
    let flips=0;
    g.emitSfx=name=>{if(name==='glitch')flips++;};
    for(const [x,expected,count] of [[314,true,1],[854,false,2],[854,true,3],[314,false,4]]){
      g.player.x=x;g.player.y=480;
      for(let i=0;i<600;i++){
        g.step({});
        assert.equal(g.cameraFlipped,expected);
        assert.equal(g.gravityDir,1);assert.ok(g.player.alive);
      }
      assert.equal(flips,count);
      const copy=g.cloneState();copy.step({});assert.equal(copy.cameraFlipped,expected);
      g.player.y=335;g.step({});g.player.y=480;g.step({});
      assert.equal(flips,count,'jumping above the same door must not rearm it');
      g.player.x=x+65;g.step({});
    }
    g.player.x=314;g.step({});assert.ok(g.cameraFlipped);
    g.resetLevel();assert.ok(!g.cameraFlipped);
    g.player.x=314;g.player.y=480;g.step({});assert.ok(g.cameraFlipped);
  }
});

check('5-2: both grounded devices and the jumping campaign replay leave the view upright',()=>{
  for(const [route,touch] of [['grounded',false],['grounded',true],['campaign',false]]){
    const g=new T.GameEngine({isTouchDevice:touch});
    g.loadLevel(T.ALL_LEVELS.find(l=>l.id==='5-2'));
    let prev=false,flips=0;
    const inputs=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts',route+'-routes.json'),'utf8'));
    for(const m of T.decodeRLEInputs(inputs['5-2'])){
      const down=!!(m&4),before=g.cameraFlipped;
      g.step({left:!!(m&1),right:!!(m&2),jumpHeld:down,jumpPressed:down&&!prev,jumpReleased:!down&&prev});
      if(g.cameraFlipped!==before)flips++;
      prev=down;
      assert.ok(g.player.alive);
      if(g.cleared)break;
    }
    assert.ok(g.cleared&&!g.cameraFlipped);assert.equal(flips,2);
  }
});

check('4.0.1: every bilingual authored line maps to recorded audio without system speech',()=>{
  const lines=[...Object.values(T.CHAPTER_ARCS),...Object.values(T.EVENT_LINES)].flat().map(x=>[x.zh,x.en]);
  for(let i=0;i<50;i+=10){
    const lv=T.archiveStage(i);
    lines.push([lv.hintZh,lv.hintEn]);
  }
  for(const m of js.matchAll(/\.sayCustom\('([^']+)',\s*'([^']+)'/g))lines.push([m[1],m[2]]);
  assert.equal(T.DUB_CLIPS.size,lines.length*2);
  for(const [zh,en] of lines){
    const id=T.DUB_CLIPS.get(zh);
    assert.ok(id,zh);assert.equal(T.DUB_CLIPS.get(en),'en'+id.slice(1),en);
    for(const line of [zh,en]){
      const clipId = T.DUB_CLIPS.get(line);
      const mp3Path = path.join(ROOT, 'src/audio/bank', clipId + '.mp3');
      assert.ok(fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 3500, line);
    }
  }
  assert.equal(T.AUDIO_VOICE_IDS.zh.length, 161, 'Expected 161 zh voice IDs');
  assert.equal(T.AUDIO_VOICE_IDS.en.length, 161, 'Expected 161 en voice IDs');
  assert.doesNotMatch(js,/speechSynthesis|SpeechSynthesisUtterance/);
  for(const key of [...T.TRAP_AUDIO.flatMap(k=>[k+1,k+2]),'wind','rain'])assert.ok(T.AUDIO_BANK[key].length>500,key);
  const spoken=[],n=new T.NarratorSystem(T.createDefaultSettings(),{speak:t=>spoken.push(t)});
  for(let chapter=1;chapter<=6;chapter++){
    n.emit('level_enter',{chapter});
    assert.ok(T.CHAPTER_ARCS[chapter].some(x=>x.zh===spoken.at(-1)));
  }
  n.settings.narratorOn=false;n.sayCustom('不應發音','muted');assert.equal(spoken.length,6);
});

check('4.0 voice and ambience settings migrate independently; mute cancels pending speech',()=>{
  const d=T.createDefaultSave();
  delete d.settings.voiceOn;delete d.settings.ambienceVol;
  assert.equal(T.validateAndMigrateSave(d).settings.voiceOn,true);
  Object.assign(d.settings,{voiceOn:false,voiceVol:4,ambienceVol:-1,masterVol:.5});
  const s=T.validateAndMigrateSave(d).settings;
  const a=new T.SoundEngine(s);
  assert.equal(s.voiceOn,false);assert.equal(a._vol('voice'),.5);assert.equal(a._vol('ambience'),0);
  s.muted=true;
  for(const k of ['music','sfx','voice','ambience'])assert.equal(a._vol(k),0);
  const token=a.voiceId;a.stopVoice();assert.ok(a.voiceId>token&&!a.talking);
});

// The runner only uses movement and ground jumps. No teleporting over hazards.
function midRun(i,touch,spam=0,checkpoint=false,long=false,legacy=false,upper=false){
  const g=new T.GameEngine({isTouchDevice:touch}),lv=long?T.longStage(i):T.midStage(i);
  g.loadLevel(lv);
  let prev=false,jumps=0,hold=0,reset=false;
  const done=new Set();
  if(upper)runUpper(g,touch);
  for(let f=0;f<(long?10800:5400)&&g.player.alive&&!g.cleared;f++){
    if(checkpoint&&g.mid.stop>Number(reset)){reset=g.mid.stop;g.resetLevel();hold=0;prev=false;}
    const p=g.player,room=g.mid.rooms.find(r=>p.x+10>=r.x&&p.x+10<r.end);
    let right=true,pressed=false,left=false;
    if(spam){
      pressed=spam>1&&f%spam===0;
    }else if(legacy&&room){
      // Replay the pre-4.7 controller, even giving it the new room boundaries.
      const d=p.x+10-room.x,k=room.kind;
      if(d>33&&(room.signal||('PWRBC'.includes(k)&&room.time<2.08)))right=false;
      const at={F:111,I:55,U:83,N:130,K:101,S:103,D:127,E:130,H:108}[k];
      if(p.onGround&&d>=at&&!done.has(room.n)){pressed=true;done.add(room.n);}
    }else if(room){
      const d=p.x+10-room.x,k=room.kind;
      const wait=room.canopy||(room.echo?room.echo+1.36:
        {P:1.89,W:2.09,R:1.96,B:2.18,C:2.29,Q:room.late?2.74:2,G:2.47}[k]);
      if(d>room.trip+4&&room.time<wait)right=false;
      if(k==='X'&&d>49&&!g.traps[room.deck].solid)right=false;
      if(k==='A'&&d>145&&g.traps[room.deck].y>room.y-120)right=false;
      if(k==='<'&&room.armed&&!room.opened){left=true;right=false;}
      if(k==='!'){
        const trap=g.traps[room.act];
        if(trap.phase===1||trap.phase===2){right=false;left=d>113;}
      }
      if(k==='h'&&d>=62&&g.traps[room.act].phase!==2)right=false;
      if(k==='t'&&d>=66&&g.traps[room.act].phase!==2){right=false;left=true;}
      if(k==='j'&&d>=70&&g.traps[room.act].phase!==2)pressed=true;
      if(k==='*'&&d>=175&&d<195&&p.onGround)pressed=true;
      if(k==='='&&[85,266,468].some(x=>d>=x&&d<x+17)&&p.onGround)pressed=true;
      const jumpAt={F:111,V:111,I:55,L:56,U:83,N:130,K:101,S:103,D:136,E:130,H:108,Y:552}[k];
      if(k==='L'&&p.onGround&&d>246&&d<270)pressed=true;
      if(p.onGround&&d>=jumpAt&&!done.has(room.n)){
        pressed=true;done.add(room.n);
      }
    }
    if(!spam&&g.mid.rooms.some(r=>r.signal&&r.wire===0&&p.x+10>=r.x+40&&p.x<r.x+78))right=false;
    if(pressed){hold=spam?15:25;jumps++;}
    const down=hold-->0,air=p.airJumpsLeft;
    g.step({right,left,autoSprint:touch,jumpPressed:pressed,jumpHeld:down,jumpReleased:!down&&prev});
    if(!spam&&!legacy)assert.ok(p.airJumpsLeft>=air,'unexpected air jump '+lv.id);
    prev=down;
  }
  return {id:lv.id,clear:g.cleared,save:g.mid.saved,resets:Number(reset),stops:g.mid.stop,jumps,links:g.chainCount,time:Math.round(g.levelElapsed*10)/10,
    x:Math.round(g.player.x),cause:g.player.deathCause};
}
check('Offbeat: stable authored layouts, independent cues, varied widths and six exclusive set pieces',()=>{
  const effects=new Set(),anchors=new Set(),signatures=['V','Y','Q','A','X','Z'];
  for(const long of [false,true])for(const [i,route] of (long?T.LONG_ROUTES:T.MID_ROUTES).entries()){
    const build=()=>long?T.longStage(i):T.midStage(i);
    const lv=build(),plan=lv[T.MIDWAY],rooms=plan.rooms;
    assert.deepEqual(plan,build()[T.MIDWAY]);
    assert.ok(new Set(rooms.map(r=>r.end-r.start)).size>=4,lv.id);
    assert.equal(rooms.filter(r=>r.cue).length,route[3].split(' ').length,lv.id);
    if(long)assert.deepEqual(signatures.filter(k=>rooms.some(r=>r.kind===k)),[signatures[i]]);
    for(const r of rooms){
      if(r.cue){
        effects.add(r.cue);anchors.add(r.kind);
        assert.equal(lv.traps[r.prop].type,'scare_pop');
        assert.equal(lv.traps[r.prop].props.linkOnly,true);
      }
      if(r.sends)assert.notEqual(route[2][r.n+1],'|');
      for(const cp of plan.stops)assert.ok(cp.x<r.start||cp.x>=r.end);
    }
  }
  assert.equal(effects.size,8);assert.ok(anchors.size>12);
});
check('Offbeat: lower bridge stays clear of the bottom HUD at maximum touch zoom',()=>{
  const g=new T.GameEngine({isTouchDevice:true});g.loadLevel(T.longStage(1));
  g.cameraZoom=2;g.setViewport(844,390);
  for(const r of g.mid.rooms.filter(r=>r.kind==='Y')){
    g.player.x=r.x+280;g.player.y=r.y+60-26;
    const {cy,effZoom}=g._computeDesiredCamera();
    assert.ok((r.y+60-cy)*effZoom<g.viewH-46);
  }
});
check('Offbeat: the old 2.08s wait and jump table no longer clears any of the 36 device/course pairs',()=>{
  for(const long of [false,true])for(let i=0;i<(long?6:12);i++)for(const touch of [false,true]){
    const old=midRun(i,touch,0,false,long,true);
    assert.ok(!old.clear,old.id+' touch='+touch);
  }
});
check('Offbeat: hesitation and turn cues are harmless, optional and independent of the danger state',()=>{
  const lv=T.midStage(1);
  const run=(enabled,turn)=>{
    const g=new T.GameEngine();g.loadLevel(lv);
    g.narrator={settings:{scares:enabled},update(){},emit(){}};
    const r=g.mid.rooms.find(r=>r.cue==='h');
    g.player.x=r.x+24;g.player.y=r.y-26;g.player.onGround=true;
    const path=[];
    for(let j=0;j<21;j++){
      g.step({left:turn&&j===0});
      path.push([g.player.x,g.player.y,r.time,r.signal,g.player.alive]);
      if(j===1)assert.equal(g.scareCount,Number(enabled&&turn));
    }
    assert.equal(g.scareCount,Number(enabled));
    const t=g.traps[r.prop];assert.ok(!t.lethal&&!t.solid&&!t.chainTo);
    return path;
  };
  for(const turn of [false,true])assert.deepEqual(run(true,turn),run(false,turn));
});
check('Midway: all routes finish on grounded jumps, including touch sprint and checkpoint retry',()=>{
  for(let i=0;i<T.MID_ROUTES.length;i++){
    for(const touch of [false,true]){
      const a=midRun(i,touch),b=midRun(i,touch,0,true);
      if(process.argv.includes('--mid'))console.log(a.id,touch,a.clear,a.x,a.cause,a.time,b.clear);
      assert.ok(a.clear&&a.save&&b.clear&&a.links>=4,JSON.stringify({a,b}));
      assert.ok(a.time<=T.stageGoals(a.id).plus,a.id);
    }
  }
});

check('Midway: 12 extended courses resist 240 fixed rush patterns',()=>{
  const longest=Math.max(...T.ALL_LEVELS.map(l=>l.width));
  assert.equal(new Set(T.MID_ROUTES.map(r=>r[2])).size,12);
  for(let i=0;i<12;i++){
    assert.ok(T.midStage(i).width>longest);
    for(const touch of [false,true])for(const n of [1,16,20,24,28,32,36,40,44,48])
      assert.ok(!midRun(i,touch,n).clear,'rush '+i+' '+n);
  }
});
check('Pincer: sprint, idle and pacing fail differently, both devices have a safe line',()=>{
  const lv=T.midStage(3);
  for(const touch of [false,true]){
    for(const mode of ['sprint','stop','pace']){
      const g=new T.GameEngine({isTouchDevice:touch});g.loadLevel(lv);
      const z=g.pincers[0],front=g.mid.rooms[0];
      let prev=0;
      for(let f=0;f<420&&g.player.alive;f++){
        const d=g.player.x+10-z.x;
        const right=mode==='sprint'||d<5||mode==='pace'&&f%28<14;
        g.step({right,left:!right&&mode==='pace',autoSprint:touch});
        if(d<front.trip&&!front.time)assert.equal(T.midShapes(front).length,0);
        assert.ok(z.age>=prev);prev=z.age;
        if(z.age<z.delay)assert.equal(T.pincerShape(z),null);
      }
      assert.ok(!g.player.alive,mode);
      assert.equal(g.player.deathCause,mode==='sprint'?'crush':'spike');
      assert.equal(z.fired,mode!=='sprint');
      if(mode==='stop')assert.equal(front.time,0);
      g.resetLevel();
      assert.ok(g.pincers.every(p=>!p.age&&!p.fired));
    }
    assert.ok(midRun(3,touch).clear);
  }
});
check('Pincer: each visit is local, cannot be reset at the seam and never loops on a timer',()=>{
  for(const long of [true,false])for(let i=0;i<(long?6:12);i++){
    const lv=long?T.longStage(i):T.midStage(i);
    assert.ok(lv[T.PINCERS].length>0);
    for(const z of lv[T.PINCERS]){
      assert.ok(z.delay>2&&z.delay<6);
      for(const cp of lv[T.MIDWAY].stops)assert.ok(cp.x<z.x-54||cp.x>z.end);
    }
  }
  const g=new T.GameEngine();g.loadLevel(T.ALL_LEVELS[0]);
  const z=g.pincers[0];
  g.player.y=z.floor-160;
  for(let n=0;n<180;n++){
    g.player.x=z.x-10+(n%2?3:-3);T.stepPincers(g,1/60);
  }
  assert.ok(z.age>2.9&&!z.fired);
  const clone=g.cloneState();assert.notEqual(clone.pincers[0],z);
  for(let n=0;n<30;n++)T.stepPincers(clone,1/60);
  assert.ok(clone.pincers[0].fired&&!z.fired);
  const count=g.chainCount;
  for(let n=0;n<900;n++)T.stepPincers(g,1/60);
  assert.ok(z.fired&&!T.pincerShape(z)&&g.chainCount===count+1);
  g.player.x=z.end+6;T.stepPincers(g,1/60);
  assert.ok(!z.age&&!z.fired);
});
check('Ambush: no predictive spike, idle saw or remote relay reveal',()=>{
  const g=new T.GameEngine(),lv=T.ALL_LEVELS[0];
  g.loadLevel(lv);
  const t=g.traps.find(t=>t.type==='hidden_spike');
  assert.ok(!t.visible);
  Object.assign(g.player,{x:t.x-47,y:t.y,vx:245});
  T.updateTraps(g,1/60,{});assert.ok(!t.visible&&!t.lethal);
  g.player.x=t.x-19;T.updateTraps(g,1/60,{});assert.ok(t.lethal&&t.visible);
  for(const room of T.midStage(1)[T.MIDWAY].rooms.filter(r=>'HR'.includes(r.kind)))
    assert.equal(T.midShapes({...room,time:0}).length,0);
});
check('Midway: landing primes a silent circuit; only approaching the receiver releases it',()=>{
  const g=new T.GameEngine(),lv=T.midStage(0);
  g.loadLevel(lv);
  const [sender,receiver]=g.mid.rooms;
  g.player.x=sender.x+260;g.player.y=sender.y-26;g.player.onGround=true;
  g.step({});assert.ok(sender.sent&&receiver.primed&&!receiver.signal);
  for(let n=0;n<100;n++)g.step({});
  assert.ok(!receiver.signal&&!T.midShapes(receiver).length);
  g.player.x=receiver.x+31;g.step({});
  assert.ok(receiver.signal&&!receiver.primed);
  for(let n=0;n<21;n++)g.step({});
  assert.ok(T.midShapes(receiver).some(b=>b.x===receiver.x+108&&b.h>30));
  const cp=g.mid.save;g.player.x=cp.x;g.player.y=cp.y-26;g.step({});
  assert.ok(g.mid.saved);
  g.killPlayer('pit');g.resetLevel();
  assert.equal(g.player.x,cp.x-10);assert.ok(g.mid.rooms.every(r=>!r.signal&&!r.time&&!r.primed));
  assert.ok(g.pincers.every(p=>!p.age&&!p.fired));
  g.loadLevel(T.ALL_LEVELS[0]);assert.equal(g.mid,null);
});

check('Expedition: six courses, both devices, two safe respawns, independent records and no fixed sprint clears',()=>{
  const app=new T.TrustNothingApp();
  app.root={querySelector:()=>({classList:{remove(){},add(){}}})};
  const base=JSON.stringify(app.save.data.clearedLevels);
  for(let i=0;i<6;i++){
    const lv=T.longStage(i);
    assert.ok(lv.width>240);
    for(const touch of [false,true]){
      const a=midRun(i,touch,0,false,true),b=midRun(i,touch,0,true,true);
      if(process.argv.includes('--mid'))console.log(a,b);
      assert.ok(a.clear&&a.stops===2&&b.clear&&b.resets===2,JSON.stringify({a,b}));
      assert.ok(a.time<=T.stageGoals(a.id).plus,a.id);
      for(const rhythm of [1,16,24,30,36,42])assert.ok(!midRun(i,touch,rhythm,false,true).clear);
    }
    app.playMode='longhaul';app.currentLevelIdx=i;app.engine.level=lv;app._onLevelClear(95);
    assert.equal(T.sanitizeTrials(app.save.data.trials).longhaul[lv.id],95);
    assert.equal(JSON.stringify(app.save.data.clearedLevels),base);
  }
});

check('Trip strips: silent until the jump lane, independent branch, no duplicate shots on re-entry',()=>{
  for(const id of ['2-7','3-8','5-4','6-9'])for(const jump of [false,true]){
    const g=new T.GameEngine(),lv=T.ALL_LEVELS.find(l=>l.id===id);
    g.loadLevel({...lv,traps:lv.traps.filter(t=>['overhead','echoSwitch','echoDrop','echoMask'].includes(t.id))});
    const [wire,relay,mask,drop]=g.traps;
    g.player.x=wire.x-110;
    for(let i=0;i<120;i++)T.updateTraps(g,1/60,{});
    assert.ok(!wire.triggered&&!wire.lethal&&!relay.triggered);
    g.player.x=wire.x-11;g.player.y=wire.y+15;
    T.updateTraps(g,1/60,{});
    assert.ok(!wire.lethal&&relay.triggered);
    g.player.y=wire.y-8;
    for(let i=0;i<44;i++)T.updateTraps(g,1/60,{jumpPressed:jump&&i===14});
    assert.ok(wire.lethal&&relay.triggered);
    assert.equal(mask.triggered,!jump);assert.equal(drop.triggered,jump);
    const links=g.chainCount;
    g.player.x=wire.x-270;T.updateTraps(g,1/60,{});
    assert.ok(!wire.lethal);
    g.player.x=wire.x-11;
    for(let i=0;i<72;i++)T.updateTraps(g,1/60,{});
    assert.ok(wire.lethal);assert.equal(g.chainCount,links);
  }
});

check('V4.1.2: SoundEngine bus/limiter graph, on-demand voice fetch retry, chapter brick themes, Midway feats & SW', () => {
  // 1. Sub-mix bus & limiter graph + live mix()
  const makeGain = () => ({ gain: { value: 1, last: null, setTargetAtTime(v) { this.last = v; } }, connections: [], connect(n) { this.connections.push(n); } });
  const prevAC = sandbox.window.AudioContext;
  const prevFetch = sandbox.fetch;
  const destNode = { name: 'dest' };
  const fakeLimiter = { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connections: [], connect(n) { this.connections.push(n); } };
  sandbox.window.AudioContext = function MockAC() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = destNode;
    this.createGain = makeGain;
    this.createDynamicsCompressor = () => fakeLimiter;
    this.createBiquadFilter = () => ({ type: 'lowpass', frequency: { value: 18000, setTargetAtTime() {} }, Q: { value: 0.7, setTargetAtTime() {} }, connections: [], connect(n) { this.connections.push(n); } });
    this.decodeAudioData = (ab, ok) => ok({ duration: 1 });
    this.resume = () => Promise.resolve();
  };
  let fetchedUrls = [];
  sandbox.fetch = (url) => {
    fetchedUrls.push(url);
    return Promise.reject(new Error('offline'));
  };
  try {
    const s = T.createDefaultSettings();
    Object.assign(s, { masterVol: 0.6, musicVol: 0.4, sfxVol: 0.7, voiceVol: 0.9, ambienceVol: 0.5, muted: false });
    const se = new T.SoundEngine(s);
    se.unlock();
    assert.ok(se.masterGain && se.limiter && se.sfxBus && se.voiceBus && se.ambienceBus && se.musicBus);
    assert.ok(se.masterGain.connections.includes(fakeLimiter) && fakeLimiter.connections.includes(destNode));
    assert.ok(Math.abs(se.masterGain.gain.last - 0.6) < 0.001);
    assert.ok(Math.abs(se.musicBus.gain.last - 0.4) < 0.001);
    assert.ok(Math.abs(se.sfxBus.gain.last - 0.7) < 0.001);
    assert.ok(Math.abs(se.voiceBus.gain.last - 0.9) < 0.001);
    assert.ok(Math.abs(se._vol('voice') - 0.54) < 0.001);
    se.settings.muted = true;
    se.mix();
    assert.equal(se.masterGain.gain.last, 0);
    // On-demand fetch should try AUDIO_BASE + id + '.mp3' and evict on failure
    assert.equal(T.AUDIO_BASE, './src/audio/bank/');
    se._buffer('v7');
    assert.ok(fetchedUrls[0] === './src/audio/bank/v7.mp3', `Unexpected fetch URL: ${fetchedUrls[0]}`);
  } finally {
    sandbox.window.AudioContext = prevAC;
    sandbox.fetch = prevFetch;
  }

  // 2. Chapter brick themes distinct across chapters 1..6
  const faceSig = new Set();
  for (let ch = 1; ch <= 6; ch++) {
    const th = T.CHAPTER_BRICK_THEMES[ch];
    assert.ok(th && th.faces.length === 4 && th.bgTop && th.bgBot && th.sil, `Missing theme for ch${ch}`);
    faceSig.add(th.faces[0]);
  }
  assert.equal(faceSig.size, 6, 'All 6 chapters should have distinct brick colors');

  // 3. Midway achievements unlock properly
  const sm = new T.SaveManager();
  sm.data.trials.midway = { 'M1-1': 12.3 };
  sm.checkFeats();
  assert.ok(sm.data.achievements.includes('midway_first'), 'midway_first should unlock on 1 clear');
  assert.ok(!sm.data.achievements.includes('midway_all'), 'midway_all should not unlock on 1 clear');
  for (let i = 0; i < 12; i++) sm.data.trials.midway[`M${Math.floor(i / 4) + 1}-${(i % 4) + 1}`] = 10;
  sm.checkFeats();
  assert.ok(sm.data.achievements.includes('midway_all'), 'midway_all should unlock on 12 clears');

  // 4. Manifest & Service Worker metadata
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.description.includes('82'), 'manifest description should mention 82 traps');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("trust-nothing-v5-4-0"), 'sw.js should bump cache to trust-nothing-v5-4-0');
  assert.ok(sw.includes('.mp3'), 'sw.js should cache .mp3 audio bank clips');
});

check('Weather: 68 courses, safe checkpoint bays, every expedition encounters all six conditions',()=>{
  const sections=[T.ALL_LEVELS,T.MID_ROUTES.map((_,i)=>T.midStage(i)),T.LONG_ROUTES.map((_,i)=>T.longStage(i))];
  for(const [group,levels] of sections.entries())for(const lv of levels){
    const fronts=lv[T.FRONTS];
    assert.equal(fronts.length,[1,2,6][group]);
    assert.equal(new Set(fronts.map(z=>z.kind)).size,fronts.length);
    for(const [idx,z] of fronts.entries()){
      assert.ok(T.SKY_TYPES[z.kind]&&z.until-z.from>180,lv.id);
      assert.ok(!idx||fronts[idx-1].until<z.from);
      const g=new T.GameEngine();g.loadLevel(lv);
      assert.ok(!g.front);
      g.player.x=(z.from+z.until)/2-10;
      T.tickFront(g,.3);assert.equal(g.front.phase,'warn');assert.equal(g.front.strength,0);
      T.tickFront(g,1);assert.equal(g.front.phase,'active');assert.ok(g.front.strength>0);
      const clone=g.cloneState();T.tickFront(clone,3);
      assert.equal(clone.front.phase,'lull');assert.equal(g.front.phase,'active');
      T.tickFront(clone,2.7);assert.equal(clone.front.phase,'active');
      for(const cp of lv[T.MIDWAY]?.stops||[]){
        g.player.x=cp.x-10;T.tickFront(g,.1);assert.equal(g.front,null);
      }
      g.resetLevel();assert.equal(g.front,null);
    }
  }
  const save=T.createDefaultSave();save.settings.clearWeather=true;
  assert.ok(T.validateAndMigrateSave(save).settings.clearWeather);
});

check('Weather: measurable headwind, slip, slow turns and starts; no idle shove, aerial force or cliff penalty',()=>{
  const run=(kind,vx,input,setup=()=>{})=>{
    const g=new T.GameEngine();
    const zone={kind,from:50,until:830,force:1};
    g.loadLevel({...T.ALL_LEVELS[0],tiles:T.buildArena(36,18,15),spawn:{x:380,y:424},traps:[],[T.FRONTS]:[zone]});
    g.player.onGround=true;g.player.vx=vx;
    T.tickFront(g,1.3);setup(g);g.step(input);
    return [g.player.x,g.player.y,g.player.vx,g.player.vy];
  };
  assert.ok(run('wind',235,{right:true})[2]<190);
  assert.ok(run('rain',185,{})[2]>run('fog',185,{})[2]);
  assert.ok(run('frost',185,{left:true})[2]>run('rain',185,{left:true})[2]);
  assert.ok(run('dust',0,{right:true})[2]<run('fog',0,{right:true})[2]);
  for(const kind of Object.keys(T.SKY_TYPES)){
    assert.equal(run(kind,0,{})[0],380);
    const jump={jumpPressed:true,jumpHeld:true,right:true};
    assert.deepEqual(run(kind,235,jump),run('fog',235,jump));
    for(const setup of [g=>{g.player.y=351;g.player.onGround=false;},g=>{g.level.tiles[15][14]=0;}]){
      for(const input of [{right:true},{},{left:true}])assert.deepEqual(run(kind,235,input,setup),run('fog',235,input,setup));
    }
  }
});

// Diagnostic, not a difficulty metric. Passive zones need not set triggered.
if (process.argv.includes('--traps')) {
  const routes = JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/campaign-routes.json'),'utf8'));
  const rows = new Map(T.TRAP_REGISTRY.map(t=>[t.type,{placed:0,route:0,walk:0,jump:0,contact:0}]));
  for (const lv of T.ALL_LEVELS) {
    for(const t of lv.traps) rows.get(t.type).placed++;
    const touched = new Set();
    for(const mode of ['route','walk','jump']) {
      const g = new T.GameEngine();
      g.loadLevel(lv);
      const seen = new Set();
      const route = T.decodeRLEInputs(routes[lv.id]);
      let prev=false;
      for(let i=0;i<(mode==='route'?route.length:600)&&g.player.alive&&!g.cleared;i++) {
        const m=mode==='route'?route[i]:mode==='jump'&&i%36<15?6:2;
        const down=!!(m&4);
        g.step({left:!!(m&1),right:!!(m&2),jumpHeld:down,jumpPressed:down&&!prev,jumpReleased:!down&&prev});
        prev=down;
        const h=g.getPlayerHitbox();
        for(const t of g.traps) {
          if(t.triggered) seen.add(t);
          if (h.x<t.x+t.w && h.x+h.w>t.x && h.y<t.y+t.h && h.y+h.h>t.y && !touched.has(t.id)) {
            touched.add(t.id);
            rows.get(t.type).contact++;
          }
        }
      }
      for(const t of seen) rows.get(t.type)[mode]++;
    }
  }
  console.log('type,placed,route,walk,jump,contact');
  for(const [type,v] of rows) console.log([type,v.placed,v.route,v.walk,v.jump,v.contact].join(','));
}
console.log(`\nALL ${passed} VERIFICATION CHECKS PASSED!`);
