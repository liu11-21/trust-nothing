// Baseline input lengths from scripts/campaign-routes.json, not speedrun records.
const PAR_FRAMES = {"1-1":437,"1-2":285,"1-3":279,"1-4":306,"1-5":389,"1-6":325,"1-7":257,"1-8":680,"2-1":384,"2-2":257,"2-3":218,"2-4":365,"2-5":367,"2-6":576,"2-7":313,"2-8":384,"3-1":310,"3-2":465,"3-3":382,"3-4":294,"3-5":301,"3-6":329,"3-7":377,"3-8":313,"4-1":443,"4-2":365,"4-3":380,"4-4":488,"4-5":256,"4-6":346,"4-7":319,"4-8":728,"5-1":390,"5-2":456,"5-3":736,"5-4":253,"5-5":405,"5-6":464,"5-7":289,"5-8":454,"6-1":278,"6-2":272,"6-3":273,"6-4":618,"6-5":478,"6-6":377,"6-7":310,"6-8":477,"6-9":414,"6-10":475};
function stageGoals(id) {
  if(id==='2.5D-1')return {plus:45,s:65,a:115};
  if(/^L[1-3]-[1-2]$/.test(id)){
    // Variable corridors, lifts, shutters and train waits no longer scale
    // with character count. Both ground-only device runs must fit the par.
    const plus=[55,74,88,102,100,108][(+id[1]-1)*2+Number(id[3])-1];
    return {plus,s:plus+18,a:plus*2};
  }
  if(/^M[1-3]-[1-4]$/.test(id)){
    const plus=[31,30,30,36,34,33,34,35,43,43,50,60][(Number(id[1])-1)*4+Number(id[3])-1];
    return {plus,s:plus+10,a:plus*2};
  }
  const seconds = (PAR_FRAMES[id] || 480) / 60;
  const s = Math.ceil(seconds * 1.45 + 2);
  return { plus: Math.ceil(seconds * 1.12 + 1), s, a: Math.ceil(s * 2.25) };
}
function stageRank(id, time, deaths, clean) {
  const goal = stageGoals(id);
  if (!deaths && clean && time <= goal.plus) return 'S+';
  if (!deaths && clean && time <= goal.s) return 'S';
  if (deaths <= 2 && time <= goal.a) return 'A';
  return 'B';
}

function dailyRun(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  let seed = Math.imul(Math.floor(date.getTime() / 86400000), 2654435761) >>> 0;
  const pick = (lo, n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return lo + Math.floor(seed / 4294967296 * n);
  };
  return { day, order: [pick(0,16),pick(16,16),pick(32,18)], times: [], index: 0 };
}

function sanitizeTrials(raw) {
  const out = { daily: {}, echo: {}, deaths: {}, bosses: {}, archives: {} };
  out.midway={};
  out.longhaul={};
  if(Number.isFinite(raw?.skyway)&&raw.skyway>0)out.skyway=raw.skyway;
  if(Number.isFinite(raw?.skyBend)&&raw.skyBend>0)out.skyBend=raw.skyBend;
  if(Number.isFinite(raw?.skyBell)&&raw.skyBell>0)out.skyBell=raw.skyBell;
  const longIds=LONG_ROUTES.map((_,i)=>longId(i));
  for(const id of longIds){
    const time=raw?.longhaul?.[id];
    if(Number.isFinite(time)&&time>0)out.longhaul[id]=time;
  }
  const midIds=MID_ROUTES.map((_,i)=>midId(i));
  for(const id of midIds){
    const time=raw?.midway?.[id];
    if(Number.isFinite(time)&&time>0)out.midway[id]=time;
  }
  if(Number.isFinite(raw?.kiln)&&raw.kiln>0)out.kiln=raw.kiln;
  const anchor=raw?.endless;
  out.endless=Number.isSafeInteger(anchor)&&anchor>=0?anchor:0;
  const archiveIds=Array.from({length:50},(_,i)=>'X'+(Math.floor(i/10)+1)+'-'+(i%10+1));
  for (const id of archiveIds) {
    const t=raw?.archives?.[id];
    if (Number.isFinite(t) && t>0) out.archives[id]=t;
  }
  for (let i=1; i<=6; i++) {
    const t = raw?.bosses?.['B'+i];
    if (Number.isFinite(t) && t > 0) out.bosses['B'+i] = t;
  }
  const times = raw?.daily || {};
  for (const day of Object.keys(times).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-30)) {
    if (Number.isFinite(times[day]) && times[day] > 0) out.daily[day] = times[day];
  }
  for (const id of [...Object.keys(PAR_FRAMES),...archiveIds,...midIds,...longIds,...Array.from({length:6},(_,i)=>'B'+(i+1))]) {
    const t = raw?.echo?.[id];
    if (Number.isFinite(t) && t > 0) out.echo[id] = t;
    const points = raw?.deaths?.[id];
    if (Array.isArray(points)) out.deaths[id] = points.slice(-64).filter(p =>
      Array.isArray(p) && p.length === 2 && p.every(v => Number.isInteger(v) && v >= 0 && v < (longIds.includes(id)?16000:10000)));
  }
  return out;
}

function archivesOpen(records) {
  return [1,2,3,4].every(i=>records['X'+i+'-10']>0);
}

// Verify local author inputs against current geometry instead of trusting a flag.
function verifyAuthorRun(lv, rle) {
  if (!rle || typeof rle !== 'string' || rle.length > MAX_GHOST_BYTES) return false;
  const frames = decodeRLEInputs(rle);
  if (!frames.length || frames.length > MAX_GHOST_FRAMES || frames.some(m=>m<128||m>255)) return false;
  const g = new GameEngine();
  g.loadLevel(lv);
  for (const m of frames) {
    if (g.cleared || !g.player.alive) return false;
    while (g.hitstopTimer>0) g.step({});
    g.isTouchDevice=!!(m&8);
    g.step({left:!!(m&1),right:!!(m&2),jumpHeld:!!(m&4),autoSprint:!!(m&16),
      jumpPressed:!!(m&32),jumpReleased:!!(m&64)});
  }
  return g.player.alive && g.cleared;
}

// The eye remembers where the player stood. Lock first, warn, then strike.
// The pulse never follows the player after locking. Safe while waiting at gates.
function stepEcho(g) {
  if (!g.echoMode || !g.player.alive || g.cleared) return;
  const h = g.getPlayerHitbox();
  const x = h.x + h.w / 2, y = h.y + h.h / 2;
  const nearGate = g.traps.some(t => t.type === 'patience_gate' && !t.triggered &&
    Math.abs(x-t.x-t.w/2) < 110 && Math.abs(y-t.y-t.h/2) < 90);
  if (nearGate) { g.eye = null; g.nextEye = g.elapsed + 0.5; return; }
  if (!g.eye && g.elapsed >= g.nextEye) {
    g.eye = {x, y, fire: g.elapsed + 1.4, radius: 17 + g.level.chapter};
    // Allow a longer cast interval during chapter five's control reversals.
    g.nextEye = g.elapsed + (g.level.chapter === 5 ? 3.05 : 3.15 - g.level.chapter * 0.1);
  }
  if (!g.eye) return;
  const e = g.eye;
  if (g.elapsed > e.fire + 0.18) g.eye = null;
  else if (g.elapsed >= e.fire && Math.hypot(x-e.x,y-e.y) < e.radius) g.killPlayer('echo');
}

function drawEye(ctx, g, reduced) {
  const e = g.eye;
  if (!e) return;
  const left = Math.max(0, e.fire-g.elapsed);
  ctx.save();
  ctx.translate(e.x,e.y);
  ctx.fillStyle = left ? 'rgba(253,186,116,.16)' : 'rgba(244,63,94,.78)';
  ctx.strokeStyle = left ? '#fed7aa' : '#fff1f2';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0,0,e.radius,0,Math.PI*2); ctx.stroke(); ctx.fill();
  ctx.beginPath(); ctx.arc(0,0,e.radius+4+(reduced?0:left*12),-Math.PI/2,Math.PI*(1.5-left/0.7));ctx.stroke();
  ctx.fillStyle='#30152e'; ctx.fillRect(-10,-4,20,8);
  ctx.fillStyle='#fff7ed'; ctx.fillRect(-7,-3,14,6);
  ctx.fillStyle='#e11d48'; ctx.fillRect(-3,-4,6,8);
  ctx.restore();
}

class FrameBudget {
  constructor() { this.fps = 0; this.tier = 2; this.good = 0; this.frames = this.seconds = 0; }
  sample(dt) {
    if (!(dt > 0 && dt < 0.25)) return;
    this.seconds += dt;
    this.frames++;
    if (this.seconds < 1) return;
    this.fps = Math.round(this.frames / this.seconds);
    if (this.fps < 48) this.tier = Math.max(0, this.tier - 1);
    this.good = this.fps >= 57 ? this.good + 1 : 0;
    if (this.good >= 5) { this.tier = Math.min(2, this.tier + 1); this.good = 0; }
    this.frames = this.seconds = 0;
  }
  resolve(q) { return q === 'auto' ? ['low','medium','high'][this.tier] : q; }
}

// World-space death history and the final three seconds of the last attempt.
function drawRunMap(canvas, lv, points, trail, progress = 1) {
  const c = canvas.getContext('2d');
  const w = lv.width * TILE_SIZE, h = lv.height * TILE_SIZE;
  const scale = Math.min(canvas.width/w,canvas.height/h);
  c.fillStyle='#0b1020'; c.fillRect(0,0,canvas.width,canvas.height);
  c.save(); c.translate((canvas.width-w*scale)/2,(canvas.height-h*scale)/2); c.scale(scale,scale);
  lv.tiles.forEach((row,y)=>row.forEach((tile,x)=>{
    if (!tile) return;
    c.fillStyle=tile>3?'#dc654b':'#40516a';c.fillRect(x*30,y*30,30,30);
  }));
  for (const [x,y] of points) {
    c.fillStyle='rgba(251,67,90,.35)'; c.beginPath(); c.arc(x,Math.min(h-12,y),24,0,Math.PI*2); c.fill();
  }
  c.fillStyle='#34d399'; c.fillRect(lv.exit.x,lv.exit.y,36,48);
  if (trail.length) {
    const end = Math.round((trail.length-1)*progress);
    c.beginPath(); c.strokeStyle='#67e8f9'; c.lineWidth=5;
    for (let i=0;i<=end;i++) c.lineTo(trail[i][0],trail[i][1]);
    c.stroke(); c.fillStyle='#fff'; c.fillRect(trail[end][0]-7,Math.min(h-14,trail[end][1]-7),14,14);
  }
  c.restore();
}
