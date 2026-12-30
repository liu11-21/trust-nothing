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
function grudgeSpike(id,x,floor){
  return {id,type:'chain_spike',x,y:floor-112,w:151,h:52,
    props:{down:true,retract:.42},onRetryCounter:{x:x+82,y:floor-15,radius:121,range:82}};
}
function baitTrap(id,x,floor,type){
  const missile=type==='offscreen_missile';
  return {id,type,x,y:floor-(missile?24:190),w:missile?56:142,h:missile?24:40,
    props:{reload:1.85,baitWindow:{floor,outer:76,inner:24,fuse:.34}}};
}
function reactionSet(tag,x,y,safe){
  const plate=relayAt(tag+'plate',x+60,y-150,null,.86);
  plate.h=150;plate.props.silent=true;
  const items=[plate,scareAt(tag+'pass',x+150,y-74,1,true)];
  const strikes={onJump:[34,116,190,58],onRetreat:[-4,32,74,32],
    onStop:[40,33,110,33],onRush:[155,38,80,38]};
  for(const key of RELAY_ACTIONS){
    const [offset,top,w,h]=strikes[key],id=tag+key;
    if(safe===key){plate.props[key]=tag+'pass';continue;}
    plate.props[key]=id;
    items.push({id,type:'chain_spike',x:x+offset,y:y-top,w,h,props:{down:key==='onJump',retract:.83}});
  }
  // Walking a few pixels repeatedly without committing isn't a fifth exit.
  plate.chainTo=tag+'stall';
  items.push({id:plate.chainTo,type:'chain_spike',x:x+8,y:y-34,w:200,h:34,props:{retract:.65}});
  return items;
}
function dominoSet(tag,x,y,bluff){
  const plate=relayAt(tag+'plate',x+39,y-158,null,.25);
  plate.h=158;plate.props.silent=true;plate.props.instant=true;
  const items=[plate];
  const times=bluff?[0,.36,.66]:[.27,.99,1.86];
  plate.chain=times.map((delay,i)=>{
    const target=tag+i;
    if(bluff&&i<2){
      const mask=scareAt(target,x+73+i*99,y-87,i,true);
      mask.props.doubleAct=true;items.push(mask);
    }else{
      const offset=bluff?237:[145,325,530][i];
      items.push({id:target,type:'chain_spike',x:x+offset,y:y-29,w:40,h:29,props:{retract:1.15}});
    }
    return {target,delay};
  });
  return items;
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
