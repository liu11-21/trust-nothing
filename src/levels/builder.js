// Helper utilities for constructing clean, readable handcrafted tilemaps
function createGrid(w = 32, h = 18) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill(0));
  return g;
}
function fillRect(g, x, y, w, h, val = 1) {
  for (let yy = y; yy < y + h; yy++) {
    if (yy < 0 || yy >= g.length) continue;
    for (let xx = x; xx < x + w; xx++) {
      if (xx < 0 || xx >= g[0].length) continue;
      g[yy][xx] = val;
    }
  }
  return g;
}
function buildArena(w = 32, h = 18, floorY = 14) {
  const g = createGrid(w, h);
  // Ceiling & side walls
  fillRect(g, 0, 0, w, 1, 1);
  fillRect(g, 0, 0, 1, h, 1);
  fillRect(g, w - 1, 0, 1, h, 1);
  // Base floor
  if (floorY < h) fillRect(g, 0, floorY, w, h - floorY, 1);
  return g;
}
function carvePit(g, x, w, fromY = 14) {
  fillRect(g, x, fromY, w, g.length - fromY, 0);
  return g;
}
// Horizontal tripwire above a walkable lane; use the same clearance upside down.
function jumpWire(x, floor, w, inverted=false) {
  return {id:'wire'+x,type:'laser_beam',x,y:floor+(inverted?34:-42),w,h:8,props:{highWire:true}};
}
function pulseGate(x, floor) {
  return {id:'pulse'+x,type:'laser_beam',x,y:floor-300,w:30,h:300,props:{trip:165}};
}
function scareAt(id,x,y,variant=0,linkOnly=false){
  return {id,type:'scare_pop',x,y,w:42,h:42,props:{variant,linkOnly,range:86}};
}
function relayAt(id,x,y,chainTo,fuse=.55,linkOnly=false){
  return {id,type:'trick_relay',x,y,w:60,h:24,chainTo,props:{fuse,linkOnly}};
}
function makeLevel(cfg) {
  const w = cfg.width || 32;
  const h = cfg.height || 18;
  return {
    id: cfg.id,
    chapter: cfg.chapter,
    index: cfg.index,
    nameZh: cfg.nameZh,
    nameEn: cfg.nameEn,
    hintZh: cfg.hintZh,
    hintEn: cfg.hintEn,
    intentZh: cfg.intentZh,
    width: w,
    height: h,
    spawn: cfg.spawn || { x: 60, y: 12 * 30 },
    exit: cfg.exit || { x: (w - 4) * 30, y: 12 * 30 + 12, w: 36, h: 48 },
    tiles: cfg.tiles,
    traps: cfg.traps || [],
    triggers: cfg.triggers || [],
    secretRoom: cfg.secretRoom || null
  };
}
