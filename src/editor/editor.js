// V2 Production-Grade Local Level Editor: Multi-select, Copy/Paste, Property Inspector, Layers, Map Resize, Presets, Thumbnail & Full Validator
const newComboTag=()=> 'act_'+Math.random().toString(36).slice(2,9)+'_';
const EDITOR_PRESETS = [
  {id:'three_beat',nameZh:'三段落點刺',nameEn:'Three landing spikes',
    build:(x,y)=>dominoSet(newComboTag(),x,y+30,false)},
  {id:'double_bluff',nameZh:'兩假一真',nameEn:'Double bluff',
    build:(x,y)=>dominoSet(newComboTag(),x,y+30,true)},
  {id:'four_ways',nameZh:'四態分岔',nameEn:'Four reactions',
    build:(x,y)=>reactionSet(newComboTag(),x,y+30,'onRetreat')},
  {id:'bait_window',nameZh:'騙招壓牆',nameEn:'Bait the press',
    build:(x,y)=>[baitTrap(newComboTag()+'press',x+120,y+30,'drop_ceiling')]},
  {id:'counter_jump',nameZh:'跨命反跳刺',nameEn:'Retry counter',
    build:(x,y)=>[grudgeSpike(newComboTag()+'revenge',x,y+30)]},
  {id:'jump_fork',nameZh:'分岔：跳出落刺，不跳鬼臉',nameEn:'Jump: drop / stay: mask',
    build:(x,y)=>{
      const tag='fork_'+Math.random().toString(36).slice(2,9);
      const plate=relayAt(tag+'r',x,y,tag+'m',.6);
      plate.props.jumpTo=tag+'s';
      return [plate,scareAt(tag+'m',x+90,y-60,0,true),
        {id:tag+'s',type:'falling_spike',x:x+240,y:Math.max(30,y-180),w:26,h:34,props:{range:0}}];
    }},
  {id:'false_alarm',nameZh:'接力鈕＋無傷驚嚇',nameEn:'Relay + harmless scare',
    build:(x,y)=>{
      const tag='boo_'+Math.random().toString(36).slice(2,9);
      return [relayAt(tag+'r',x,y,tag,.48),scareAt(tag,x+90,y-64,1,true)];
    }},
  {id:'double_cross',nameZh:'真陷阱：雙鈕接力落刺',nameEn:'Danger: domino drop',
    build:(x,y)=>{
      const tag='dom_'+Math.random().toString(36).slice(2,9);
      return [relayAt(tag+'a',x,y,tag+'b',.35),relayAt(tag+'b',x+90,y,tag+'c',.35,true),
        {id:tag+'c',type:'falling_spike',x:x+240,y:Math.max(30,y-180),w:26,h:34,props:{range:0}}];
    }},
  {
    id: 'disappear_chain',
    nameZh: '消失橋 + 補刀刺',
    nameEn: 'Vanish + Chain Spike',
    build: (x, y) => {
      const id1 = 'p_' + Math.random().toString(36).slice(2, 6);
      const id2 = 'p_' + Math.random().toString(36).slice(2, 6);
      return [
        { id: id1, type: 'disappear_floor', x, y, w: 90, h: 30, chainTo: id2, props: { range: 52 } },
        { id: id2, type: 'chain_spike', x: x + 120, y: y - 30, w: 30, h: 30, delay: 0.15, props: {} }
      ];
    }
  },
  {
    id: 'fake_key_ambush',
    nameZh: '假鑰匙 + 落刺伏擊',
    nameEn: 'Fake Key + Ambush',
    build: (x, y) => {
      const id1 = 'p_' + Math.random().toString(36).slice(2, 6);
      const id2 = 'p_' + Math.random().toString(36).slice(2, 6);
      return [
        { id: id1, type: 'fake_key', x, y, w: 26, h: 26, chainTo: id2, props: {} },
        { id: id2, type: 'falling_spike', x: x + 30, y: Math.max(60, y - 180), w: 26, h: 34, props: { range: 45 } }
      ];
    }
  },
  {
    id: 'patience_decoy',
    nameZh: '靜止門 + 虛張聲勢',
    nameEn: 'Patience Gate + Decoy',
    build: (x, y) => [
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'decoy_danger', x: x - 60, y: y + 30, w: 48, h: 48, props: { range: 150, moveX: -60 } },
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'patience_gate', x, y, w: 30, h: 90, props: { waitSec: 1.6 } }
    ]
  },
  {
    id: 'flee_betray',
    nameZh: '背叛地 + 逃跑門',
    nameEn: 'Betray Floor + Flee Exit',
    build: (x, y) => [
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'betray_floor', x: x - 150, y: y + 48, w: 90, h: 30, props: {} },
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'flee_exit', x, y, w: 36, h: 48, props: { range: 80, destX: 120, destY: y } }
    ]
  },
  {
    id: 'tracker_gauntlet',
    nameZh: '追蹤無人機 + 感應地刺區',
    nameEn: 'Seeker + Radar Spikes',
    build: (x, y) => [
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'proximity_seeker', x, y: Math.max(60, y - 90), w: 26, h: 26, props: { range: 160, speed: 170, duration: 3.0 } },
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'radar_spike_zone', x: x - 60, y: y - 40, w: 180, h: 120, props: { lockTime: 0.44, spikeH: 48 } }
    ]
  },
  {
    id: 'surprise_trio',
    nameZh: '驚喜三連發',
    nameEn: 'Surprise Trio',
    build: (x, y) => [
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'falling_text', x: x - 30, y: Math.max(60, y - 160), w: 120, h: 28, props: { textZh: '前方安全 ↓', textEn: 'SAFE AHEAD ↓', range: 64 } },
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'launch_floor', x: x + 90, y: y + 30, w: 90, h: 30, props: { moveY: -140, speed: 450 } },
      { id: 'p_' + Math.random().toString(36).slice(2, 6), type: 'rebel_sign', x: x - 110, y: y - 6, w: 34, h: 36, props: { textZh: '別看我', textEn: 'JUST A SIGN', range: 100, speed: 205, duration: 2.0 } }
    ]
  }
];
function createBlankCustomLevel(w = 32, h = 18) {
  const g = buildArena(w, h, h - 4);
  return {
    id: 'custom_' + Date.now(),
    chapter: 1,
    index: 99,
    nameZh: '我的惡意關卡',
    nameEn: 'My Troll Level',
    hintZh: '作者自訂的秘密機關！',
    hintEn: 'A custom-crafted trap gauntlet!',
    intentZh: '玩家自訂關卡',
    width: w,
    height: h,
    spawn: { x: 60, y: (h - 6) * 30 },
    exit: { x: (w - 5) * 30, y: (h - 6) * 30 + 12, w: 36, h: 48 },
    tiles: g,
    traps: [],
    triggers: [],
    thumbnail: ''
  };
}
function quickSolvabilityCheck(level, maxNodes = 520) {
  try {
    const start = new GameEngine();
    start.loadLevel(level);
    for (let i = 0; i < 6; i++) start.step({});
    if (!start.player.alive) return false;
    const acts = [
      ...[true, false].flatMap(right => [10, 19, 29].map(frames => ({
        frames, inp: f => ({ right, left: !right, jumpHeld: f < frames - 1,
          jumpPressed: f === 0, jumpReleased: f === frames - 1 })
      }))),
      { frames: 16, inp: () => ({ right: true }) },
      { frames: 22, inp: (f) => ({ right: true, jumpPressed: f === 0, jumpHeld: f < 14, jumpReleased: f === 14 }) },
      { frames: 32, inp: (f) => ({ right: true, jumpPressed: f === 0 || f === 16, jumpHeld: f < 13 || (f >= 16 && f < 28), jumpReleased: f === 13 || f === 28 }) },
      { frames: 16, inp: () => ({ left: true }) },
      { frames: 22, inp: (f) => ({ left: true, jumpPressed: f === 0, jumpHeld: f < 14, jumpReleased: f === 14 }) },
      { frames: 112, inp: () => ({}) } // ~1.86s idle for patience_gate!
    ];
    const visited = new Set();
    const q = [{ eng: start, d: Math.hypot(start.player.x - start.exitPos.x, start.player.y - start.exitPos.y) }];
    let exp = 0;
    while (q.length && exp < maxNodes) {
      q.sort((a, b) => a.d - b.d);
      const cur = q.shift();
      exp++;
      for (const a of acts) {
        const next = cur.eng.cloneState();
        let dead = false;
        for (let f = 0; f < a.frames; f++) {
          next.step(a.inp(f), FIXED_DT);
          if (!next.player.alive) { dead = true; break; }
          if (next.cleared) return true;
        }
        if (dead) continue;
        const trigCount = next.traps.reduce((acc, t) => acc + (t.triggered ? 1 : 0) + (!t.solid && t.type === 'patience_gate' ? 10 : 0), 0);
        const k = `${Math.round(next.player.x / 20)},${Math.round(next.player.y / 20)},${next.exitLocked ? 1 : 0},${next.gravityDir > 0 ? 1 : 0},${trigCount}`;
        if (!visited.has(k)) {
          visited.add(k);
          const key = next.exitLocked && next.traps.find(t => t.active && (t.type === 'true_key' || t.type === 'flee_item'));
          const goal = key || next.exitPos;
          const pendingMove = next.traps.some(t => !t.triggered && (t.type === 'flee_exit' || t.type === 'exit_to_start'));
          const d = Math.hypot(next.player.x - goal.x, next.player.y - goal.y);
          q.push({ eng: next, d: d + (next.exitLocked ? 3000 : 0) + (pendingMove ? 3000 : 0) });
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}
function editorLinks(t){
  const refs=[t.chainTo,t.props?.jumpTo,t.onRetryCounter?.target];
  for(const key of RELAY_ACTIONS)refs.push(t[key]??t.props?.[key]);
  return [...dominoEdges(t.chain),...refs.flatMap(dominoEdges)];
}
function shiftCombo(t,dx,dy){
  t.x+=dx;t.y+=dy;
  if(t.props?.baitWindow?.floor!=null)t.props.baitWindow.floor+=dy;
  if(t.onRetryCounter?.x!=null)t.onRetryCounter.x+=dx;
  if(t.onRetryCounter?.y!=null)t.onRetryCounter.y+=dy;
}
function remapCombo(t,ids){
  const map=v=>ids.has(v)?ids.get(v):v;
  const change=v=>Array.isArray(v)?v.map(e=>({...e,target:map(e.target)})).filter(e=>e.target):map(v);
  if(t.chainTo)t.chainTo=map(t.chainTo);
  if(t.chain)t.chain=change(t.chain);
  if(t.onRetryCounter?.target)t.onRetryCounter.target=map(t.onRetryCounter.target);
  for(const key of [...RELAY_ACTIONS,'jumpTo']){
    if(t[key])t[key]=change(t[key]);
    if(t.props?.[key])t.props[key]=change(t.props[key]);
  }
}
function validateLevel(level, runSolvability = false) {
  const errors = [];
  const warnings = [];
  if (!level || !Array.isArray(level.tiles) || level.tiles.length < 12 || (level.tiles[0]?.length || 0) < 16) {
    errors.push('valOutOfBounds');
    return { valid: false, solvable: false, errors, warnings };
  }
  const wPx = level.width * TILE_SIZE;
  const hPx = level.height * TILE_SIZE;

  if (!level.spawn) errors.push('valNoSpawn');
  if (!level.exit) errors.push('valNoExit');

  if (level.spawn) {
    if (!Number.isFinite(level.spawn.x) || !Number.isFinite(level.spawn.y) || level.spawn.x < 0 || level.spawn.x > wPx - 20 || level.spawn.y < 0 || level.spawn.y > hPx - 26) {
      errors.push('valOutOfBounds');
    } else {
      const tx = Math.floor(level.spawn.x / TILE_SIZE);
      const ty = Math.floor(level.spawn.y / TILE_SIZE);
      const cell = level.tiles[ty]?.[tx];
      if (cell === 1 || cell === 4 || cell === 5) errors.push('valSpawnBlocked');
    }
  }

  if (level.exit) {
    if (!Number.isFinite(level.exit.x) || !Number.isFinite(level.exit.y) || level.exit.x < 0 || level.exit.x > wPx - 20 || level.exit.y < 0 || level.exit.y > hPx - 20) {
      errors.push('valOutOfBounds');
    } else {
      const ex = Math.floor((level.exit.x + 16) / TILE_SIZE);
      const ey = Math.floor((level.exit.y + 24) / TILE_SIZE);
      if (level.tiles[ey]?.[ex] === 1) warnings.push('valExitBlocked');
    }
  }

  const ids = new Set((level.traps || []).map((t) => t.id));
  for (const t of level.traps || []) {
    if(t.chain!=null&&(!Array.isArray(t.chain)||dominoEdges(t.chain).length!==t.chain.length||
      new Set(t.chain.map(e=>e.target)).size!==t.chain.length)){
      errors.push('valBadChain');continue;
    }
    if (editorLinks(t).some(e=>!ids.has(e.target)||e.target===t.id)) {
      warnings.push('valBadChain');
      break;
    }
  }

  let solvable = null;
  if (runSolvability && errors.length === 0) {
    solvable = quickSolvabilityCheck(level);
  }
  return { valid: errors.length === 0, solvable, errors, warnings };
}
function editorStarter(kind){
  const l=createBlankCustomLevel();
  if(kind==='bridge'){
    l.nameZh='斷橋與落刺';l.nameEn='Broken Bridge';
    carvePit(l.tiles,10,3,14);
    l.traps.push({id:'bridge',type:'crumble_floor',x:300,y:420,w:90,h:30,props:{fallDelay:.38}},
      {id:'drop',type:'falling_spike',x:570,y:60,w:26,h:34,props:{reload:1.5,range:64}});
  }else if(kind==='vault'){
    l.nameZh='真假寶庫';l.nameEn='Twin Keys';l.chapter=3;
    fillRect(l.tiles,7,13,4,1,1);fillRect(l.tiles,11,12,5,2,1);
    l.traps.push({id:'bait',type:'fake_key',x:140,y:394,w:26,h:26,chainTo:'fang',props:{}},
      {id:'fang',type:'chain_spike',x:180,y:390,w:30,h:30,props:{}},
      {id:'key',type:'true_key',x:405,y:334,w:26,h:26,props:{}});
  }else if(kind==='wire'){
    l.nameZh='別信路牌';l.nameEn='False Advice';l.chapter=5;
    l.traps.push({id:'lie',type:'lying_sign',x:150,y:384,w:34,h:36,props:{textZh:'快跳！',textEn:'JUMP!'}},
      jumpWire(270,420,180),pulseGate(660,420));
  }
  return l;
}
class LevelEditor {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.onChange = onChange || (() => {});
    this.level = createBlankCustomLevel();
    this.viewport = typeof Viewport2D !== 'undefined'
      ? new Viewport2D(canvas, {
          designWidth: this.level.width * TILE_SIZE,
          designHeight: this.level.height * TILE_SIZE,
          mode: 'letterbox',
          maxDpr: 2,
          onResize: () => this.render()
        })
      : null;
    this.ctx = this.viewport?.ctx || canvas.getContext('2d');
    this.activePointerId = null;
    this.zoom=1;this.panX=0;this.panY=0;
    this.tool = 'tile';
    this.tileVal = 1;
    this.selectedTrapType = 'hidden_spike';
    this.selectedObjs = [];
    this.selectedTrigger = null;
    this.clipboard = [];
    this.chainSource = null;
    this.dragging = false;
    this.painting = false;
    this.layers = { tiles: true, traps: true, triggers: true, chains: true };
    this.undoStack = [];
    this.redoStack = [];
    this._bindEvents();
  }

  _syncViewportSize() {
    this.zoom=1;this.panX=0;this.panY=0;this.panMode=false;
    if (!this.viewport) return;
    this.viewport.designWidth = this.level.width * TILE_SIZE;
    this.viewport.designHeight = this.level.height * TILE_SIZE;
    this.viewport.resize();
  }

  get selectedObj() {
    return this.selectedObjs[0] || null;
  }

  _snapshot() {
    this.undoStack.push(JSON.stringify(this.level));
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.stringify(this.level));
    this.level = JSON.parse(this.undoStack.pop());
    this.selectedTrigger=this.chainSource=null;
    if(this.viewport?.designWidth!==this.level.width*30||this.viewport?.designHeight!==this.level.height*30)this._syncViewportSize();
    this.selectedObjs = [];
    this.onChange();
    this.render();
  }

  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.stringify(this.level));
    this.level = JSON.parse(this.redoStack.pop());
    this.selectedTrigger=this.chainSource=null;
    if(this.viewport?.designWidth!==this.level.width*30||this.viewport?.designHeight!==this.level.height*30)this._syncViewportSize();
    this.selectedObjs = [];
    this.onChange();
    this.render();
  }

  copySelected() {
    if (!this.selectedObjs.length) return false;
    this.clipboard = this.selectedObjs.map((o) => JSON.parse(JSON.stringify(o)));
    return true;
  }

  pasteSelected() {
    if (!this.clipboard.length) return false;
    this._snapshot();
    const pasted = [];
    const mapping=new Map(this.clipboard.map(item=>[item.id,newComboTag()+'copy']));
    for (const item of this.clipboard) {
      const clone = JSON.parse(JSON.stringify(item));
      clone.id=mapping.get(item.id);
      remapCombo(clone,mapping);
      shiftCombo(clone,Math.min(TILE_SIZE,this.level.width*TILE_SIZE-clone.x-clone.w),0);
      this.level.traps.push(clone);
      pasted.push(clone);
    }
    this.selectedObjs = pasted;
    this.onChange();
    this.render();
    return true;
  }

  deleteSelected() {
    if (this.selectedTrigger) {
      this._snapshot();
      const id = this.selectedTrigger.id;
      this.level.triggers = (this.level.triggers || []).filter((tr) => tr.id !== id);
      this.selectedTrigger = null;
      this.onChange();
      this.render();
      return;
    }
    if (!this.selectedObjs.length) return;
    this._snapshot();
    const rem = new Set(this.selectedObjs.map((o) => o.id));
    this.level.traps = this.level.traps.filter((t) => !rem.has(t.id));
    const removed=new Map([...rem].map(id=>[id,null]));
    for(const t of this.level.traps)remapCombo(t,removed);
    this.selectedObjs = [];
    this.onChange();
    this.render();
  }

  placePreset(presetId,x=360,y=360) {
    const pr = EDITOR_PRESETS.find((x) => x.id === presetId);
    if (!pr) return;
    this._snapshot();
    const objs = pr.build(x,y);
    const minX=Math.min(...objs.map(o=>o.x)),maxX=Math.max(...objs.map(o=>o.x+o.w));
    const minY=Math.min(...objs.map(o=>o.y)),maxY=Math.max(...objs.map(o=>o.y+o.h));
    for(const o of objs){
      shiftCombo(o,Math.max(-minX,Math.min(0,this.level.width*30-maxX)),
        Math.max(-minY,Math.min(0,this.level.height*30-maxY)));
    }
    this.selectedTrigger=null;
    this.level.traps.push(...objs);
    this.selectedObjs = objs;
    this.onChange();
    this.render();
  }

  resizeMap(newW, newH) {
    this._snapshot();
    const g = buildArena(newW, newH, newH - 4);
    for (let y = 1; y < Math.min(newH - 1, this.level.height - 1); y++) {
      for (let x = 1; x < Math.min(newW - 1, this.level.width - 1); x++) {
        g[y][x] = this.level.tiles[y]?.[x] || 0;
      }
    }
    this.level.width = newW;
    this.level.height = newH;
    this.level.tiles = g;
    this.level.spawn.x = Math.min((newW - 3) * TILE_SIZE, this.level.spawn.x);
    this.level.spawn.y = Math.min((newH - 5) * TILE_SIZE, this.level.spawn.y);
    this.level.exit.x = Math.min((newW - 4) * TILE_SIZE, this.level.exit.x);
    this.level.exit.y = Math.min((newH - 5) * TILE_SIZE, this.level.exit.y);
    this._syncViewportSize();
    this.onChange();
    this.render();
  }

  updateSelectedProp(key, val) {
    const obj = this.selectedObj;
    if (!obj) return;
    if (typeof val === 'number' && !Number.isFinite(val)) return;
    this._snapshot();
    if(/^beat[0-2](Target|Delay)$/.test(key)){
      const idx=Number(key[4]),beats=dominoEdges(obj.chain);
      const edge=beats[idx]||{target:'',delay:Math.round(idx*30)/100};
      if(key.endsWith('Target'))edge.target=String(val);
      else edge.delay=Math.max(0,Math.min(10,Number(val)||0));
      beats[idx]=edge;
      obj.chain=beats.filter(e=>e?.target);
    }else if(RELAY_ACTIONS.includes(key)){
      obj.props||={};delete obj[key];obj.props[key]=String(val||'');
      if(key==='onJump')delete obj.props.jumpTo;
    }else if(key==='onRetryCounter'){
      if(val)obj.onRetryCounter={radius:115,range:78};
      else delete obj.onRetryCounter;
    }else if(key==='baitWindow'){
      obj.props||={};
      if(val)obj.props.baitWindow={floor:obj.y+obj.h+(obj.type==='offscreen_missile'?0:150),outer:76,inner:24,fuse:.34};
      else delete obj.props.baitWindow;
    }else if(key==='delay') {
      obj.delay = Number(val) || 0;
    } else if (key === 'w' || key === 'h') {
      obj[key] = Math.max(8, Number(val) || 30);
    } else if (key === 'chainTo') {
      obj.chainTo = String(val || '').trim() || null;
    } else {
      obj.props = obj.props || {};
      if (key === 'textZh' || key === 'textEn' || key === 'breakId' || key === 'removeId' || key==='jumpTo') {
        obj.props[key] = String(val ?? '');
      } else if (key === 'unlockExit' || key === 'flipGravity' || key === 'explode' || key==='linkOnly'||key==='instant') {
        obj.props[key] = !!val;
      } else {
        obj.props[key] = Number(val) || 0;
      }
    }
    this.onChange();
    this.render();
  }

  updateSelectedTriggerProp(key, val) {
    const tr = this.selectedTrigger;
    if (!tr) return;
    this._snapshot();
    if (key === 'w' || key === 'h') tr[key] = Math.max(12, Number(val) || 60);
    else if (key === 'once') tr.once = !!val;
    else if (key === 'targetId') tr.targetId = String(val ?? '');
    this.onChange();
    this.render();
  }

  generateThumbnail() {
    try {
      const mini = document.createElement('canvas');
      mini.width = 160;
      mini.height = 90;
      const mctx = mini.getContext('2d');
      mctx.drawImage(this.canvas, 0, 0, 160, 90);
      return mini.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  loadLevel(lvl) {
    this._snapshot();
    this.level = JSON.parse(JSON.stringify(lvl));
    this.selectedTrigger=this.chainSource=null;
    this.selectedObjs = [];
    this._syncViewportSize();
    this.onChange();
    this.render();
  }

  clearMap() {
    this._snapshot();
    this.selectedTrigger=this.chainSource=null;
    const ch = this.level.chapter;
    const nameZh = this.level.nameZh;
    this.level = createBlankCustomLevel(this.level.width, this.level.height);
    this.level.chapter = ch;
    this.level.nameZh = nameZh;
    this.selectedObjs = [];
    this._syncViewportSize();
    this.onChange();
    this.render();
  }

  setZoom(next){
    const z=Math.max(1,Math.min(3,next));
    this.panX+=this.level.width*15*(1/this.zoom-1/z);
    this.panY+=this.level.height*15*(1/this.zoom-1/z);
    this.zoom=z;if(z===1)this.panMode=false;
    this._clampPan();this.hover=null;this.render();
  }
  _clampPan(){
    this.panX=Math.min(this.level.width*30*(1-1/this.zoom),Math.max(0,this.panX));
    this.panY=Math.min(this.level.height*30*(1-1/this.zoom),Math.max(0,this.panY));
  }
  _getCanvasPos(e) {
    if (this.viewport){
      const p=this.viewport.screenToWorld(e.clientX,e.clientY);
      return {x:p.x/this.zoom+this.panX,y:p.y/this.zoom+this.panY};
    }
    const rect = this.canvas.getBoundingClientRect();
    const worldW = this.level.width * TILE_SIZE;
    const worldH = this.level.height * TILE_SIZE;
    return {
      x: ((e.clientX - rect.left) / rect.width) * worldW,
      y: ((e.clientY - rect.top) / rect.height) * worldH
    };
  }

  _bindEvents() {
    const endPointer = (e) => {
      if (e && e.pointerId !== undefined && this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      if(this.painting||this.dragging)this.onChange();
      this.lastCell=null;
      this.panStart=null;
      this.painting = false;
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch {}
      if(this.panMode){
        this.panStart={x:e.clientX,y:e.clientY,ox:this.panX,oy:this.panY};
        return;
      }
      const pos = this._getCanvasPos(e);
      const worldW = this.level.width * TILE_SIZE;
      const worldH = this.level.height * TILE_SIZE;
      if (pos.x < 0 || pos.y < 0 || pos.x >= worldW || pos.y >= worldH) return;
      this._handleDown(pos.x, pos.y, e.shiftKey);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if(this.panMode){
        const a=this.panStart;
        if(a&&this.activePointerId===e.pointerId){
          const scale=(this.viewport?.scale||1)*this.zoom;
          this.panX=a.ox+(a.x-e.clientX)/scale;this.panY=a.oy+(a.y-e.clientY)/scale;
          this._clampPan();this.render();
        }
        return;
      }
      if(this.activePointerId===null || e.pointerId===this.activePointerId){
        const pt=this._getCanvasPos(e);
        this.hover={x:Math.floor(pt.x/30)*30,y:Math.floor(pt.y/30)*30};
        if(!this.painting&&!this.dragging)this.render();
      }
      if (e.pointerId !== this.activePointerId || (!this.painting && !this.dragging)) return;
      e.preventDefault();
      const pos = this._getCanvasPos(e);
      this._handleMove(pos.x, pos.y);
    });
    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointerleave',()=>{this.hover=null;this.render();});
    this.canvas.addEventListener('pointercancel', endPointer);
    this.canvas.addEventListener('lostpointercapture', endPointer);
    if (typeof window !== 'undefined') window.addEventListener('blur', () => endPointer(null));
  }

  _findTrapAt(x, y) {
    for (let i = this.level.traps.length - 1; i >= 0; i--) {
      const t = this.level.traps[i];
      if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
    }
    return null;
  }

  _handleDown(x, y, shiftKey = false) {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const snapX = tx * TILE_SIZE;
    const snapY = ty * TILE_SIZE;

    if(this.tool==='preset'){
      this.tool='select';
      this.placePreset(this.pendingPreset,snapX,snapY);
      this.onToolChange?.();
      return;
    }
    if (this.tool === 'tile' || this.tool === 'erase') {
      this._snapshot();
      this.painting = true;
      this.lastCell={tx,ty};
      this._paintAt(tx, ty);
    } else if (this.tool === 'spawn') {
      this._snapshot();
      this.level.spawn = { x: snapX + 4, y: snapY };
    } else if (this.tool === 'exit') {
      this._snapshot();
      this.level.exit = { x: snapX, y: snapY - 18, w: 36, h: 48 };
    } else if (this.tool === 'secret') {
      this._snapshot();
      this.level.secretRoom = { x: snapX, y: snapY, w: 72, h: 60, reward: 'custom_secret' };
    } else if (this.tool === 'trap') {
      this._snapshot();
      this.selectedTrigger=null;
      const def = TRAP_MAP[this.selectedTrapType] || TRAP_REGISTRY[0];
      const obj = {
        id: 't_' + Math.random().toString(36).slice(2, 7),
        type: def.type,
        x: Math.min(snapX,this.level.width*30-def.defaultW),
        y: Math.min(snapY,this.level.height*30-def.defaultH),
        w: def.defaultW,
        h: def.defaultH,
        props: {}
      };
      this.level.traps.push(obj);
      this.selectedObjs = [obj];
    } else if (this.tool === 'trigger') {
      this._snapshot();
      this.level.triggers = this.level.triggers || [];
      const newTrig = {
        id: 'trig_' + Math.random().toString(36).slice(2, 6),
        x: snapX,
        y: snapY,
        w: 60,
        h: 90,
        once: true,
        targetId: this.selectedObj ? this.selectedObj.id : ''
      };
      this.level.triggers.push(newTrig);
      this.selectedObjs = [];
      this.selectedTrigger = newTrig;
    } else if (this.tool === 'select') {
      const hit = this._findTrapAt(x, y);
      if (hit) {
        this.selectedTrigger = null;
        if (shiftKey) {
          if (!this.selectedObjs.includes(hit)) this.selectedObjs.push(hit);
        } else {
          this.selectedObjs = [hit];
        }
        this.dragOrigin={tx,ty};
        this.moved=false;
        this.dragging = true;
      } else {
        const trig = (this.level.triggers || []).find((tr) => x >= tr.x && x <= tr.x + tr.w && y >= tr.y && y <= tr.y + tr.h);
        if (trig) {
          this.selectedObjs = [];
          this.selectedTrigger = trig;
        } else if (!shiftKey) {
          this.selectedObjs = [];
          this.selectedTrigger = null;
        }
      }
    } else if (this.tool === 'chain') {
      const hit = this._findTrapAt(x, y);
      if (hit) {
        if (!this.chainSource) {
          this.chainSource = hit.type==='scare_pop'?null:hit;
        } else if (this.chainSource !== hit) {
          this._snapshot();
          this.chainSource.chainTo = hit.id;
          this.chainSource = null;
        }
      } else {
        this.chainSource = null;
      }
    } else if (this.tool === 'path') {
      if (this.selectedObj) {
        this._snapshot();
        this.selectedObj.path = this.selectedObj.path || [{ x: this.selectedObj.x, y: this.selectedObj.y }];
        this.selectedObj.path.push({ x: snapX, y: snapY });
      }
    }
    this.onChange();
    this.render();
  }

  _handleMove(x, y) {
    const tx = Math.max(0,Math.min(this.level.width-1,Math.floor(x / TILE_SIZE)));
    const ty = Math.max(0,Math.min(this.level.height-1,Math.floor(y / TILE_SIZE)));
    if (this.painting) {
      const from=this.lastCell||{tx,ty},dx=tx-from.tx,dy=ty-from.ty;
      const steps=Math.max(Math.abs(dx),Math.abs(dy));
      for(let i=1;i<=steps;i++)this._paintAt(from.tx+Math.round(dx*i/steps),from.ty+Math.round(dy*i/steps));
      this.lastCell={tx,ty};
      this.render();
    } else if (this.dragging && this.selectedObj) {
      const dx=(tx-this.dragOrigin.tx)*30,dy=(ty-this.dragOrigin.ty)*30;
      if(!dx&&!dy)return;
      if(this.selectedObjs.some(o=>o.x+dx<0||o.y+dy<0||o.x+dx+o.w>this.level.width*30||o.y+dy+o.h>this.level.height*30))return;
      if(!this.moved)this._snapshot();
      this.moved=true;this.dragOrigin={tx,ty};
      for (const o of this.selectedObjs) {
        shiftCombo(o,dx,dy);
        for(const pt of o.path||[]){pt.x+=dx;pt.y+=dy;}
      }
      this.render();
    }
  }

  _paintAt(tx, ty) {
    if (tx < 0 || tx >= this.level.width || ty < 0 || ty >= this.level.height) return;
    if (this.tool === 'erase') {
      this.level.tiles[ty][tx] = 0;
      const px = tx * TILE_SIZE + 15;
      const py = ty * TILE_SIZE + 15;
      this.level.traps = this.level.traps.filter(
        (t) => !(px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h)
      );
      this.selectedObjs=this.selectedObjs.filter(t=>this.level.traps.includes(t));
      this.selectedTrigger=null;
      this.chainSource=null;
      this.level.triggers = (this.level.triggers || []).filter(
        (tr) => !(px >= tr.x && px <= tr.x + tr.w && py >= tr.y && py <= tr.y + tr.h)
      );
    } else {
      this.level.tiles[ty][tx] = this.tileVal;
    }
  }

  render() {
    const ctx = this.ctx;
    if (!ctx) return;
    const worldW = this.level.width * TILE_SIZE;
    const worldH = this.level.height * TILE_SIZE;
    if (this.viewport) this.viewport.beginFrame('#0b0f19');
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,worldW,worldH);ctx.clip();
    ctx.scale(this.zoom,this.zoom);
    ctx.translate(-this.panX,-this.panY);
    const cart=this.arcadeStyle?CART_TILES[this.level.chapter-1]||CART_TILES[0]:null;
    ctx.fillStyle = cart?'#161330':'#0f172a';
    ctx.fillRect(0, 0, worldW, worldH);

    // Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= worldW; x += TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, worldH); ctx.stroke();
    }
    for (let y = 0; y <= worldH; y += TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(worldW, y); ctx.stroke();
    }

    // Tiles layer
    if (this.layers.tiles) {
      for (let y = 0; y < this.level.height; y++) {
        for (let x = 0; x < this.level.width; x++) {
          const c = this.level.tiles[y]?.[x];
          if (!c) continue;
          ctx.fillStyle = c === 1 || c === 2 || c === 3 ? '#475569' : c === 4 ? '#ef4444' : '#f97316';
          ctx.fillRect(x * TILE_SIZE + 1, y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
          if(cart&&c<=3){
            const u=x*TILE_SIZE,v=y*TILE_SIZE;
            ctx.fillStyle=cart.faces[0];ctx.fillRect(u+1,v+1,28,28);
            ctx.fillStyle=cart.ink;ctx.fillRect(u+1,v+14,28,2);ctx.fillRect(u+14,v+16,2,13);
            ctx.fillStyle=cart.hi;ctx.fillRect(u+2,v+16,11,2);ctx.fillRect(u+17,v+16,10,2);
            if(!this.level.tiles[y-1]?.[x])kilnCap(ctx,u,v,cart);
          }
        }
      }
    }

    // Triggers layer
    if (this.layers.triggers) {
      for (const tr of this.level.triggers || []) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
        ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
        ctx.strokeStyle = '#facc15';
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(tr.x, tr.y, tr.w, tr.h);
        ctx.setLineDash([]);
      }
    }

    // Secret Room preview
    if (this.level.secretRoom) {
      const sr = this.level.secretRoom;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
      ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
      ctx.strokeStyle = '#fde047';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('★ SECRET', sr.x + 4, sr.y - 4);
    }

    // Spawn & Exit
    if (this.level.spawn) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(this.level.spawn.x, this.level.spawn.y, 20, 26);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('SPAWN', this.level.spawn.x - 4, this.level.spawn.y - 4);
    }
    if (this.level.exit) {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(this.level.exit.x, this.level.exit.y, 36, 48);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('EXIT', this.level.exit.x + 4, this.level.exit.y - 4);
    }

    // Traps layer
    if (this.layers.traps) {
      for (const [trapIndex,t] of this.level.traps.entries()) {
        const def = TRAP_MAP[t.type];
        ctx.fillStyle = def ? def.color : '#f43f5e';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.globalAlpha = 1;
        const isSel = this.selectedObjs.includes(t);
        if (isSel) {
          const x = t.x + t.w/2, y = t.y + t.h/2;
          const p = t.props || {};
          ctx.save();
          ctx.strokeStyle = '#67e8f9';
          ctx.setLineDash([5,4]);
          if(p.baitWindow){
            const b=p.baitWindow;
            for(const [dist,color] of [[b.outer,'#67e8f9'],[b.inner,'#ff715d']]){
              ctx.strokeStyle=color;
              ctx.strokeRect(t.x-dist,b.floor-128,dist,128);
            }
          }else if (p.range > 0 && ['homing_spike','flee_item','flee_exit','exit_to_start'].includes(t.type)) {
            ctx.beginPath(); ctx.arc(x,y,p.range,0,Math.PI*2);ctx.stroke();
          } else if (p.range > 0 && ['falling_spike','drop_ceiling'].includes(t.type)) {
            ctx.strokeRect(x-p.range,t.y,p.range*2,worldH-t.y);
          }
          if (p.moveX || p.moveY || t.path?.length) {
            ctx.beginPath(); ctx.moveTo(x,y);
            for (const point of t.path || []) ctx.lineTo(point.x+t.w/2,point.y+t.h/2);
            if (!t.path?.length) ctx.lineTo(x+(p.moveX||0),y+(p.moveY||0));
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.strokeStyle = isSel ? '#ffffff' : t === this.chainSource ? '#facc15' : '#0f172a';
        ctx.lineWidth = isSel ? 2.5 : 1;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.lineWidth = 1;
        ctx.fillStyle = '#fff';
        ctx.font = '9px monospace';
        ctx.fillText((trapIndex+1)+' '+t.type.slice(0, 8), t.x + 2, t.y + 11);

        if (this.layers.chains)for(const edge of editorLinks(t)) {
          const target = this.level.traps.find((x) => x.id === edge.target);
          if (target) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(t.x + t.w / 2, t.y + t.h / 2);
            ctx.lineTo(target.x + target.w / 2, target.y + target.h / 2);
            ctx.stroke();
            if(edge.delay){
              ctx.fillStyle='#ffe796';ctx.font='bold 11px monospace';
              ctx.fillText(edge.delay+'s',target.x,target.y-4);
            }
            ctx.lineWidth = 1;
          }
        }
        if (this.layers.chains && t.path && t.path.length > 1) {
          ctx.strokeStyle = '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(t.path[0].x + t.w / 2, t.path[0].y + t.h / 2);
          for (let i = 1; i < t.path.length; i++) {
            ctx.lineTo(t.path[i].x + t.w / 2, t.path[i].y + t.h / 2);
          }
          ctx.stroke();
        }
      }
    }
    if(this.hover && this.tool!=='select'&&!this.panMode){
      const {x,y}=this.hover,d=this.tool==='trap'?TRAP_MAP[this.selectedTrapType]:null;
      const boxes=this.tool==='preset'?EDITOR_PRESETS.find(p=>p.id===this.pendingPreset).build(x,y):
        [{x,y,w:d?.defaultW||30,h:d?.defaultH||30}];
      for(const b of boxes){
        ctx.fillStyle=this.tool==='erase'?'#f43f5e66':'#2dd4bf44';
        ctx.strokeStyle='#e0f2fe';ctx.lineWidth=2;
        ctx.fillRect(b.x,b.y,b.w,b.h);ctx.strokeRect(b.x,b.y,b.w,b.h);
      }
    }
    ctx.restore();
    if (this.viewport) this.viewport.endFrame();
  }
}
