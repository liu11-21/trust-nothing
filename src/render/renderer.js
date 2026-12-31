// V3 High-Craft Modern Pixel Art Renderer:
// - 4-Neighbor Auto-Tiling with distinct chapter props (fences/flowers, hanging vines/mushrooms, flickering torches/chains, frost/magma veins, circuit traces, reality cracks)
// - Rich 6-Chapter Parallax Environments (rolling hills & trees, moonlit woods, gothic arches & gears, volcanic/glacial caverns, cyber-grid monoliths, shattered reality)
// - Expressive Pipo V3 (blink, run cycle, skid, squash/stretch, double-jump tuck-spin, surprised "!" reaction, 4 comedic death animations)


const PIPO_FRAMES = {
  idle: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CFEEFFEC..',
    '..CFFFFFFC..',
    '..SSSSSSSS..',
    '.SSCCCCCC...',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '...CC..CC...',
    '...BB..BB...'
  ],
  blink: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CF--FF-C..',
    '..CFFFFFFC..',
    '..SSSSSSSS..',
    '.SSCCCCCC...',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '...CC..CC...',
    '...BB..BB...'
  ],
  surprised: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CWOOWOOC..',
    '..CWWFFWWC..',
    '..SSSSSSSS..',
    '.SSCCCCCC...',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '..CC....CC..',
    '..BB....BB..'
  ],
  run1: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CFFEFEEF..',
    '..CFFFFFFC..',
    '.SSSSSSSS...',
    'SS.CCCCCC...',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '..CC....CC..',
    '.BB......BB.'
  ],
  run2: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CFFEFEEF..',
    '..CFFFFFFC..',
    '..SSSSSSSS..',
    '.SSCCCCCC...',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '....CCCC....',
    '....BB.BB...'
  ],
  jump: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CFEEFFEC..',
    '..CFFFFFFC..',
    '.SSSSSSSS...',
    '..CCCCCCCC..',
    '.CCCHHHCCCC.',
    '..CCCCCCCC..',
    '...DDDDDD...',
    '..BB....BB..',
    '............'
  ],
  fall: [
    '.SS.CCCC....',
    '..SCHHHCC...',
    '..CFFFFFFC..',
    '..CWOOWOOC..',
    '..CFFFFFFC..',
    '..SSSSSSSS..',
    '.CCCCCCCCCC.',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '...DD..DD...',
    '..BB....BB..',
    '............'
  ],
  turn: [
    '....CCCC....',
    '...CHHHCC...',
    '..CFFFFFFC..',
    '..CEEFFEC...',
    '..CFFFFFFC..',
    '..SSSSSSSS..',
    '...CCCCCCSS.',
    '..CCHHHCCC..',
    '..CCCCCCCC..',
    '..CDDDDDDC..',
    '..BB...BB...',
    '............'
  ]
};

const PIPO_COLORS = {
  C: '#38bdf8',
  H: '#bae6fd',
  D: '#0284c7',
  S: '#f43f5e',
  F: '#fef3c7',
  E: '#0f172a',
  W: '#ffffff',
  O: '#0f172a',
  '-': '#64748b',
  B: '#1e293b'
};
const PIPO_SPANS = {};
for (const [k, grid] of Object.entries(PIPO_FRAMES)) {
  const spans = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    let c = 0;
    while (c < row.length) {
      const ch = row[c];
      if (ch === '.') { c++; continue; }
      let len = 1;
      while (c + len < row.length && row[c + len] === ch) len++;
      spans.push({ r, c, len, ch });
      c += len;
    }
  }
  PIPO_SPANS[k] = spans;
}
function renderMenuBackground(canvas, t, arcade=false) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.imageSmoothingEnabled = false;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#090d1a');
  grad.addColorStop(0.6, arcade?'#252056':'#131d36');
  if(arcade)grad.addColorStop(.84,'#9f4766');
  grad.addColorStop(1, arcade?'#e77c54':'#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1;
  const off = (t * 28) % 48;
  for (let x = -48; x < w + 48; x += 48) {
    ctx.beginPath(); ctx.moveTo(x - off, 0); ctx.lineTo(x - off, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  if(arcade){
    // Stepped sunset and two strips of rooftops, all in the menu's pixel grid.
    for(let y=-34;y<=34;y+=2){
      if(y>0&&y%6===0)continue;
      const half=Math.floor(Math.sqrt(34*34-y*y)/2)*2;
      ctx.fillStyle=y<-6?'#ffda79':y<14?'#ff955c':'#fd5578';
      ctx.fillRect(72-half,Math.floor(h*.54)+y,2*half,2);
    }
    for(let row=0;row<2;row++)for(let i=0;i<31;i++){
      const x=(i*34-Math.floor(t*(row?6:3))%1054+1054)%1054-34;
      const y=h-64-(i*53%87)-(1-row)*34;
      ctx.fillStyle=row?'#272652':'#4b376e';
      ctx.fillRect(x,y,31,h-y);ctx.fillRect(x+6,y-7,20,8);
      if(i%3===0){ctx.fillRect(x+10,y-28,2,22);ctx.fillStyle='#ff697d';ctx.fillRect(x+9,y-30,4,4);}
      ctx.fillStyle=i%2?'#64c6cf':'#f8b561';
      for(let j=0;j<9;j++)if((i+j)%4!==0)ctx.fillRect(x+5+(j%3)*8,y+6+Math.floor(j/3)*11,4,5);
    }
  }
  ctx.fillStyle = arcade?'#111831':'rgba(30, 41, 59, 0.72)';
  for (let i = 0; i < 8; i++) {
    const bx = ((i * 165 - t * 18) % (w + 180) + (w + 180)) % (w + 180) - 90;
    const bh = 70 + (i % 3) * 35;
    ctx.fillRect(bx, h - bh - 40, 110, bh + 40);
  }

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, h - 42, w, 4);

  for (let i = 0; i < 24; i++) {
    const sx = ((i * 97 + t * (12 + (i % 4) * 6)) % w);
    const sy = 20 + ((i * 53) % (h - 90));
    ctx.fillStyle = i % 3 === 0 ? 'rgba(244,63,94,0.55)' : 'rgba(186,230,253,0.45)';
    ctx.fillRect(Math.floor(sx), Math.floor(sy), 3, 3);
  }
}
class GameRenderer {
  constructor(canvas, settings, viewport = null) {
    this.budget = new FrameBudget();
    this.tileCache = new Map();
    this.canvas = canvas;
    this.ctx = viewport?.ctx || canvas.getContext('2d');
    this.viewport = viewport;
    this.settings = settings;
    this.safeTopLogical = 0;
    this.time = 0;
    this.ambient = [];
    this.transitionAlpha = 0;
    this._visGrid = null;
    this._visGridW = 0;
    this._visGridH = 0;
    this._skyGradCache = null;
    this.masonryByChapter = {};
    this._activeMasonry = null;
    this._activeBrickTheme = null;
    this._initAmbient();
  }

  _initAmbient() {
    this.ambient = [];
    for (let i = 0; i < 42; i++) {
      this.ambient.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * VIEW_H,
        vx: (Math.random() - 0.5) * 28,
        vy: 14 + Math.random() * 26,
        size: 2 + Math.floor(Math.random() * 3),
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  triggerTransition() {
    this.transitionAlpha = 1.0;
  }

  render(engine, dt) {
    this.time += dt;
    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 3.5);
    }

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const lv = engine.level;
    if (!lv) return;

    const basePal = CHAPTER_PALETTES[lv.chapter] || CHAPTER_PALETTES[1];
    const pal = lv.rift?{...basePal,skyTop:lv.rift.skyTop,skyBot:lv.rift.skyBot,tileTop:lv.rift.accent,
      tileMain:['#3e714f','#206856','#713928','#4c6e99','#6d67a8','#69332e','#1c3953','#43204a'][lv.rift.biome]}:basePal;
    const quality = this.budget.resolve(this.settings.quality || 'high');
    const reduceMotion = !!this.settings.reduceMotion;
    const antiFlash = !!this.settings.antiFlash;
    const vw = this.viewport ? this.viewport.worldWidth : VIEW_W;
    const vh = this.viewport ? this.viewport.worldHeight : VIEW_H;
    const topY = Math.max(10, Math.round(this.safeTopLogical || 0) + 6);
    if(engine.sky){
      this.viewport?.beginFrame('#87dafa');
      ctx.save();
      drawSkyway(ctx,engine,vw,vh,this.settings,quality);
      ctx.restore();
      this.viewport?.endFrame();
      return;
    }

    if (this.viewport) this.viewport.beginFrame(pal.skyBot);
    ctx.save();

    if (engine.cameraFlipped && !reduceMotion) {
      ctx.translate(vw / 2, vh / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-vw / 2, -vh / 2);
    }

    if (this.settings.screenShake && !reduceMotion && engine.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * 2 * engine.shakeMag;
      const sy = (Math.random() - 0.5) * 2 * engine.shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Rich Chapter-Specific Parallax Architecture
    const brick=!!engine.kiln||!!engine.mid||!!this.settings.brickStyle;
    const isChapterBrick=brick&&!engine.kiln&&!engine.mid;
    let activeMasonry=null;
    let activeTheme=null;
    if(this.settings.arcadeStyle){
      const ch=Math.max(1,Math.min(6,lv.chapter||1));
      if(engine.mid)passageSky(ctx,engine,vw,vh,this.time,reduceMotion||quality==='low',true);
      else cartridgeSky(ctx,engine.kiln?3:ch,engine.cameraX,vw,vh,reduceMotion);
      if(brick){
        activeTheme=CART_TILES[ch-1];
        activeMasonry=this.masonryByChapter['cart'+ch] ||= kilnPattern(ctx,activeTheme);
      }
    }else if(isChapterBrick){
      const ch=Math.max(1,Math.min(6,lv.chapter||1));
      activeTheme=CHAPTER_BRICK_THEMES[ch]||CHAPTER_BRICK_THEMES[1];
      drawChapterBrickBackdrop(ctx,ch,activeTheme,engine.cameraX,vw,vh);
      if(!this.masonryByChapter[ch])this.masonryByChapter[ch]=kilnPattern(ctx,activeTheme);
      activeMasonry=this.masonryByChapter[ch];
    }else if(brick){
      if(engine.mid){
        passageSky(ctx,engine,vw,vh,this.time,reduceMotion||quality==='low');
        activeTheme=CHAPTER_BRICK_THEMES[lv.chapter];
        activeMasonry=this.masonryByChapter[lv.chapter] ||= kilnPattern(ctx,activeTheme);
      }else{
        ctx.fillStyle='#f7d3a2';ctx.fillRect(-16,-16,vw+32,vh+32);
        this.masonry ||= kilnPattern(ctx);
        activeMasonry=this.masonry;
      }
    }else this._drawParallax(ctx, lv.chapter, pal, engine.cameraX, quality, vw, vh, topY);
    this._activeMasonry=activeMasonry;
    this._activeBrickTheme=activeTheme;
    if(lv.rift)drawRiftSky(ctx,lv.rift,reduceMotion?0:this.time,vw,vh);

    // 2. Ambient particles
    if (quality !== 'low') {
      const count = isChapterBrick ? (quality === 'high' ? 18 : 10) : (!brick ? (quality === 'high' ? 38 : 16) : 0);
      if (count > 0) this._drawAmbient(ctx, pal, dt, count, vw, vh);
    }

    // 3. World space with dynamic 2D camera focus zoom
    const zoom = engine.getEffectiveZoom ? engine.getEffectiveZoom() : (engine.cameraZoom || 1.55);
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.floor(engine.cameraX), -Math.floor(engine.cameraY));

    this._drawZones(ctx, engine, antiFlash);

    if (lv.secretRoom) {
      const sr = lv.secretRoom;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('★', sr.x + sr.w / 2 - 5, sr.y + sr.h / 2 + 5);
    }

    // Subterranean bedrock fill below the level floor so expanded portrait views feel grounded
    ctx.fillStyle = pal.tileDark;
    ctx.fillRect(-vw, lv.height * TILE_SIZE, lv.width * TILE_SIZE + vw * 2, vh);
    ctx.fillStyle = pal.tileBorder;
    ctx.fillRect(-vw, lv.height * TILE_SIZE, lv.width * TILE_SIZE + vw * 2, 4);

    // 4-Neighbor Auto-Tiled Chapter Tilemap + Environmental Props
    const visWorldW = vw / zoom;
    this._buildVisualSolidGrid(lv, engine);
    if(brick)kilnWalls(ctx,lv,engine,visWorldW,vh/zoom,activeMasonry,activeTheme);
    else this._drawTiles(ctx, lv, pal, engine.cameraX, visWorldW, quality, engine);

    // Real Exit Portal
    if(lv[CIRCUIT])paintCircuit(ctx,engine);
    if(engine.kiln)kilnScene(ctx,engine,activeMasonry,reduceMotion);
    this._drawExit(ctx, engine.exitPos, engine.exitLocked, pal);
    if(engine.road?.exit)this._drawExit(ctx,engine.road.exit,engine.exitLocked,pal);

    // Traps (all 80 types!)
    this._drawTraps(ctx, engine, pal, antiFlash, visWorldW);
    if(lv.rift)drawRift(ctx,engine);
    if(engine.mid)drawMid(ctx,engine,activeMasonry,visWorldW,reduceMotion,activeTheme);
    if(engine.pincers?.length)drawPincers(ctx,engine,reduceMotion);
    if(engine.gambit)paintGambit(ctx,engine.gambit,reduceMotion,engine,this.settings);
    if(engine.heads?.length)paintHeads(ctx,engine,this.settings);
    if(engine.gallery)drawGallery(ctx,engine,this.settings);
    if(engine.road)paintRoad(ctx,engine,this.settings);
    if(engine.clutches?.length)drawClutches(ctx,engine,this.settings);
    if(engine.teeth?.length)paintTeeth(ctx,engine);
    if (engine.eye) drawEye(ctx, engine, reduceMotion || antiFlash);
    if (engine.boss) drawWarden(ctx, engine, reduceMotion || antiFlash);

    // Projectiles (with V3.5 prank missile lock-on laser, pointed rocket & sender tag, and anvil style)
    for (const pr of engine.projectiles) {
      if (pr.kind === 'prank_missile' && pr.telegraphTimer > 0) {
        const laneY = pr.y + pr.h * 0.5;
        const pulse = antiFlash ? 0.72 : (0.48 + 0.44 * Math.sin(this.time * 24));
        ctx.save();
        ctx.strokeStyle = pr.fromColor || '#f43f5e';
        ctx.globalAlpha = pulse * 0.42;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(engine.cameraX - 8, laneY);
        ctx.lineTo(engine.cameraX + visWorldW + 8, laneY);
        ctx.stroke();
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2;
        if (!antiFlash) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(engine.cameraX - 8, laneY);
        ctx.lineTo(engine.cameraX + visWorldW + 8, laneY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        continue;
      }
      if (pr.kind === 'prank_missile') {
        const dir = pr.vx < 0 ? -1 : 1;
        const cx = pr.x + pr.w * 0.5;
        const cy = pr.y + pr.h * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(dir, 1);
        ctx.fillStyle = pr.fromColor || '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(pr.w * 0.52, 0);
        ctx.lineTo(-pr.w * 0.35, -pr.h * 0.5);
        ctx.lineTo(-pr.w * 0.5, -pr.h * 0.32);
        ctx.lineTo(-pr.w * 0.5, pr.h * 0.32);
        ctx.lineTo(-pr.w * 0.35, pr.h * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(2, -2.5, 5, 3);
        if (!antiFlash) {
          ctx.fillStyle = Math.floor(this.time * 28) % 2 ? '#fde047' : '#fb923c';
          ctx.fillRect(-pr.w * 0.5 - 9, -3, 9, 6);
        }
        ctx.restore();
        if (pr.fromName) {
          ctx.save();
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          const tag = String(pr.fromName).slice(0, 10);
          const tw = ctx.measureText(tag).width + 8;
          ctx.fillStyle = 'rgba(11, 15, 25, 0.85)';
          ctx.fillRect(cx - tw * 0.5, pr.y - 14, tw, 12);
          ctx.fillStyle = pr.fromColor || '#fda4af';
          ctx.fillText(tag, cx, pr.y - 5);
          ctx.restore();
        }
      } else if (pr.style === 'anvil') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(pr.x + 2, pr.y, pr.w - 4, 6);
        ctx.fillRect(pr.x + 6, pr.y + 6, pr.w - 12, 5);
        ctx.fillRect(pr.x, pr.y + 11, pr.w, 7);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pr.x, pr.y + 11, pr.w, 7);
        ctx.lineWidth = 1;
      } else {
        ctx.fillStyle = pr.color || '#ff5252';
        ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
        ctx.fillStyle = '#fff';
        ctx.fillRect(pr.x + 3, pr.y + 3, pr.w - 6, pr.h - 6);
      }
    }

    // Shared-trap peer attribution floating tags (e.g. "⚡ Alice")
    if (engine.trapTags && engine.trapTags.length) {
      for (const tg of engine.trapTags) {
        const prog = 1 - Math.max(0, tg.timer / Math.max(0.1, tg.maxTimer));
        const ty = tg.y - prog * 18;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, tg.timer / 0.5));
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tg.text).width + 10;
        ctx.fillStyle = 'rgba(11, 15, 25, 0.86)';
        ctx.fillRect(tg.x - tw * 0.5, ty - 11, tw, 14);
        ctx.strokeStyle = tg.color || '#facc15';
        ctx.lineWidth = 1;
        ctx.strokeRect(tg.x - tw * 0.5, ty - 11, tw, 14);
        ctx.fillStyle = tg.color || '#fde047';
        ctx.fillText(tg.text, tg.x, ty - 1);
        ctx.restore();
      }
    }

    // Death Echo Markers (last 5 death positions in current level; clamp pit deaths above bedrock)
    if (this.settings.deathMarkers !== false && engine.deathMarkers && engine.deathMarkers.length) {
      const maxMarkerY = lv.height * TILE_SIZE - 26;
      ctx.save();
      for (let i = 0; i < engine.deathMarkers.length; i++) {
        const dm = engine.deathMarkers[i];
        const dmY = Math.min(dm.y, maxMarkerY);
        const alpha = 0.22 + (i / engine.deathMarkers.length) * 0.28;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(dm.x + 5, dmY + 8, 10, 9);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dm.x + 7, dmY + 11, 2, 2);
        ctx.fillRect(dm.x + 11, dmY + 11, 2, 2);
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(dm.x + 7, dmY + 17, 2, 2);
        ctx.fillRect(dm.x + 11, dmY + 17, 2, 2);
      }
      ctx.restore();
    }

    // Deterministic Best-Run Ghost Replay Silhouette
    if (this.settings.ghostReplay !== false && engine.ghostPos) {
      ctx.save();
      ctx.globalAlpha = 0.36;
      const gp = engine.ghostPos;
      this._drawPipo(ctx, gp.x - 2, gp.y - 2, gp.facing || 1, gp.gravDir || 1, 'run1', 1, 1, 1, 0, 'ghost');
      ctx.restore();
    }

    // Multiplayer Live Colored Friend Ghosts (proximity-faded + translucent pill nameplates so traps & Pipo stay crystal clear)
    if (engine.remotePeers && engine.remotePeers.length) {
      const isTouchPeers = !!engine.isTouchDevice;
      const npFontPx = isTouchPeers ? 11.5 : 10;
      const npH = isTouchPeers ? 14 : 13;
      const npInitOff = isTouchPeers ? 19 : 16;
      const npStep = isTouchPeers ? 16 : 14;
      const placedLabels = [];
      if (engine.player.alive) {
        placedLabels.push({ x: engine.player.x + 10, y: engine.player.y - 11 });
      }
      for (const peer of engine.remotePeers) {
        const peerDist = Math.hypot((peer.x || 0) - engine.player.x, (peer.y || 0) - engine.player.y);
        const nearFade = peerDist < 54 ? Math.max(0.4, peerDist / 54) : 1;
        ctx.save();
        ctx.globalAlpha = (peer.alive === false ? 0.24 : 0.56) * nearFade;
        const pFrame = peer.anim === 'run'
          ? (Math.floor(this.time * 10) % 2 === 0 ? 'run1' : 'run2')
          : (PIPO_FRAMES[peer.anim] ? peer.anim : 'idle');
        this._drawPipo(ctx, peer.x - 2, peer.y - 2, peer.facing || 1, peer.gravDir || 1, pFrame, 1, 1, 1, 0, peer.color || '#38bdf8');
        ctx.globalAlpha = peerDist < 54 ? 0.44 : 0.88;
        ctx.font = `bold ${npFontPx}px sans-serif`;
        ctx.textAlign = 'center';
        const label = peer.name || 'Friend';
        const textW = ctx.measureText(label).width;
        const lw = textW + 16;
        let slot = 0;
        let ly = peer.y - npInitOff;
        while (slot < 4 && placedLabels.some((p) => Math.abs(p.x - (peer.x + 10)) < 48 && Math.abs(p.y - ly) < npH + 3)) {
          slot++;
          ly -= npStep;
        }
        placedLabels.push({ x: peer.x + 10, y: ly });
        const px0 = peer.x + 10 - lw * 0.5;
        ctx.fillStyle = 'rgba(11, 15, 25, 0.68)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(px0, ly, lw, npH, npH * 0.5) : ctx.rect(px0, ly, lw, npH);
        ctx.fill();
        ctx.fillStyle = peer.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(px0 + 6, ly + npH * 0.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(label, peer.x + 13, ly + npH - 3.5);
        if (peer.bubble) {
          ctx.globalAlpha = 0.94;
          const bw = ctx.measureText(peer.bubble).width + 10;
          const bh = npH + 1;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.fillRect(peer.x + 10 - bw / 2, ly - bh - 3, bw, bh);
          ctx.fillStyle = '#0f172a';
          ctx.fillText(peer.bubble, peer.x + 10, ly - 6);
        }
        ctx.restore();
      }
    }

    // Shadow Clone
    if (engine.shadowActive && engine.shadowPos) {
      ctx.globalAlpha = 0.62;
      this._drawPipo(ctx, engine.shadowPos.x, engine.shadowPos.y, 1, 1, 'run1', 1, 1, 1, 0, true);
      ctx.globalAlpha = 1;
    }

    if(engine.front)drawFront(ctx,engine,visWorldW,vh/zoom,quality,reduceMotion||antiFlash||this.settings.clearWeather);
    // Protagonist "Pipo V3" OR Comedic Death Animation
    if (engine.player.alive) {
      const hb = engine.getPlayerHitbox();
      if (engine.fakeInvincibleTimer > 0 && !antiFlash) {
        ctx.save();
        ctx.strokeStyle = `hsl(${(this.time * 360) % 360}, 95%, 65%)`;
        ctx.lineWidth = 3;
        ctx.strokeRect(hb.x - 4, hb.y - 4, hb.w + 8, hb.h + 8);
        ctx.restore();
      }
      // Subtle MP ice boot sparkles
      if (engine.tempIceTimer > 0) {
        ctx.save();
        ctx.fillStyle = '#7dd3fc';
        for (let i = 0; i < 3; i++) {
          const sx = hb.x + ((this.time * 24 + i * 9) % Math.max(8, hb.w));
          const sy = hb.y + hb.h - 2 + Math.sin(this.time * 12 + i) * 2;
          ctx.fillRect(sx, sy, 3, 3);
        }
        ctx.restore();
      }
      const isBlinking = engine.player.animState === 'idle' && (Math.floor(this.time * 3) % 11 === 0);
      const frame =
        engine.player.emotion === 'surprised' ? 'surprised'
          : isBlinking ? 'blink'
            : engine.player.animState === 'run'
              ? (Math.floor(engine.player.animTimer * 10) % 2 === 0 ? 'run1' : 'run2')
              : engine.player.animState;
      const spin = engine.player.doubleJumpTimer > 0 ? (1 - engine.player.doubleJumpTimer / 0.2) * Math.PI * 2 * engine.player.facing : 0;
      if(brick)kilnRunner(ctx,engine);
      else this._drawPipo(
        ctx, hb.x - 2, hb.y - 2, engine.player.facing, engine.gravityDir,
        frame, engine.playerScale, engine.player.squashX, engine.player.squashY, spin, this.settings.skin || false
      );
      // Small golden marker above local Pipo in multiplayer so you never lose track
      let headY = hb.y - 11;
      if (engine.remotePeers && engine.remotePeers.length) {
        ctx.save();
        const mx = hb.x + hb.w * 0.5;
        const my = hb.y - 6 + Math.sin(this.time * 6) * 1.5;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(mx, my + 4);
        ctx.lineTo(mx - 4, my - 2);
        ctx.lineTo(mx + 4, my - 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        headY = hb.y - 18;
      }
      // On-character MP debuff countdown pills (eyes stay on Pipo!)
      const debuffPills = [];
      if (engine.tempReverseTimer > 0) {
        debuffPills.push({ txt: `⇄ ${engine.tempReverseTimer.toFixed(1)}s`, col: '#c084fc' });
      }
      if (engine.tempIceTimer > 0) {
        debuffPills.push({ txt: `🧊 ${engine.tempIceTimer.toFixed(1)}s`, col: '#38bdf8' });
      }
      if (debuffPills.length) {
        ctx.save();
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'center';
        for (const dp of debuffPills) {
          const dw = ctx.measureText(dp.txt).width + 10;
          const dx0 = hb.x + hb.w * 0.5 - dw * 0.5;
          ctx.fillStyle = 'rgba(11, 15, 25, 0.88)';
          ctx.fillRect(dx0, headY - 11, dw, 13);
          ctx.strokeStyle = dp.col;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(dx0, headY - 11, dw, 13);
          ctx.fillStyle = dp.col;
          ctx.fillText(dp.txt, hb.x + hb.w * 0.5, headY - 1.5);
          headY -= 15;
        }
        ctx.restore();
      }
      // Surprised "!" emote pop above head
      if (engine.player.emotion === 'surprised') {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('!', hb.x + hb.w * 0.5 - 3, headY);
      }
      // Local multiplayer emote speech bubble
      if (engine.localBubbleTimer > 0 && engine.localBubble) {
        ctx.save();
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        const bw = ctx.measureText(engine.localBubble).width + 10;
        const bx = hb.x + hb.w * 0.5;
        const by = headY - (engine.player.emotion === 'surprised' ? 14 : 6);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fillRect(bx - bw / 2, by - 10, bw, 13);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - bw / 2, by - 10, bw, 13);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(engine.localBubble, bx, by);
        ctx.restore();
      }
    } else {
      const prog = 1 - engine.player.deathTimer / 0.28;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - prog);
      if (!reduceMotion && ['echo','warden','laser'].includes(engine.player.deathCause)) {
        ctx.fillStyle = engine.player.deathCause === 'echo' ? '#fdba74' : '#fda4af';
        for(let row=0;row<6;row++) {
          ctx.fillRect(engine.player.x + (row%2?1:-1)*prog*26,engine.player.y+row*4,21,3);
        }
      } else if (!reduceMotion && engine.player.deathCause === 'spike') {
        ctx.fillStyle='#fef3c7';
        for(let i=0;i<8;i++) {
          const a=i*Math.PI/4;
          ctx.fillRect(engine.player.x+8+Math.cos(a)*prog*31,engine.player.y+10+Math.sin(a)*prog*31,5,5);
        }
      } else if (engine.player.deathCause === 'crush') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(engine.player.x - 6, engine.player.y + 20, 32, 6);
      } else if (engine.player.deathCause === 'lava') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(engine.player.x + 10, engine.player.y + 10 - prog * 24, 10 + prog * 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(engine.player.x + 10, engine.player.y + 8 - prog * 28, 9, Math.PI, 0);
        ctx.lineTo(engine.player.x + 19, engine.player.y + 18 - prog * 28);
        ctx.lineTo(engine.player.x + 1, engine.player.y + 18 - prog * 28);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(engine.player.x + 6, engine.player.y + 6 - prog * 28, 3, 3);
        ctx.fillRect(engine.player.x + 12, engine.player.y + 6 - prog * 28, 3, 3);
      }
      ctx.restore();
    }

    for (const pt of engine.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // End world space
    if(engine.front)drawForecast(ctx,engine,vw,vh,this.viewport?.scale);
    if(lv.rift){
      const r=lv.rift,px=engine.player.x+10,u=r.mirror?lv.width*30-px:px;
      const done=Math.max(0,Math.min(1,(u-60)/(2850-60)));
      const left=16,w=vw-32,frac=r.mirror?1-done:done;
      ctx.fillStyle='#0b1526';ctx.fillRect(left,3,w,6);
      ctx.fillStyle='#5eead4';ctx.fillRect(left+(r.mirror?w*frac:0),4,w*done,4);
      ctx.fillStyle=r.checked?'#5eead4':'#fff';
      ctx.fillRect(left+w*(r.mirror?1-1410/2790:1410/2790)-4,1,8,10);
      ctx.fillStyle='#fff';ctx.fillRect(left+w*frac-2,1,4,10);
    }

    // Psychological Fake Countdown HUD
    const isTouchHud = !!engine.isTouchDevice;
    if (engine.fakeCountdownVal > 0) {
      const cdW = isTouchHud ? 168 : 140;
      const cdH = isTouchHud ? 40 : 34;
      const cdX = vw - cdW - 14;
      ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
      ctx.fillRect(cdX, topY, cdW, cdH);
      ctx.strokeStyle = '#facc15';
      ctx.strokeRect(cdX, topY, cdW, cdH);
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold ${isTouchHud ? 22 : 18}px monospace`;
      ctx.fillText(`💣 ${engine.fakeCountdownVal.toFixed(1)}s`, cdX + 14, topY + (isTouchHud ? 27 : 23));
    }

    // Subtle colored screen-edge vignette frame for unmistakable active MP attacks/debuffs
    const hasLockedPrankMissile = engine.projectiles.some((pr) => pr.kind === 'prank_missile' && pr.telegraphTimer > 0);
    if (!antiFlash && !reduceMotion && (engine.tempReverseTimer > 0 || engine.tempIceTimer > 0 || hasLockedPrankMissile)) {
      const vigCol = hasLockedPrankMissile
        ? 'rgba(244, 63, 94, 0.55)'
        : engine.tempReverseTimer > 0
          ? 'rgba(192, 132, 252, 0.58)'
          : 'rgba(56, 189, 248, 0.58)';
      ctx.save();
      ctx.strokeStyle = vigCol;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, vw - 8, vh - 8);
      ctx.restore();
    }

    const hasNarrator = this.settings.narratorOn!==false && !!(engine.narrator && engine.narrator.timer > 0 && engine.narrator.currentText);
    const hasPeers = !!(engine.remotePeers && engine.remotePeers.length);
    const captionScale=Math.min(1.85,Math.max(1,.88/(this.viewport?.scale||1)));
    const narrH = Math.round((isTouchHud ? 34 : 32)*captionScale);
    const progressBarY = hasNarrator ? topY + narrH + 4 : topY + 2;
    const attackY = hasPeers ? progressBarY + 18 : (hasNarrator ? topY + narrH + 4 : topY + 2);
    const bannerY = engine.incomingAttack ? attackY + 34 : attackY;

    // Offscreen Friend Edge Indicators (compact with %)
    if (hasPeers) {
      for (const peer of engine.remotePeers) {
        const sx = (peer.x + 10 - engine.cameraX) * zoom;
        const sy = Math.max(topY + 42, Math.min(vh - 36, (peer.y + 12 - engine.cameraY) * zoom));
        if (sx < -10 || sx > vw + 10) {
          const onRight = sx > vw;
          const ax = onRight ? vw - 14 : 14;
          const pctTxt = `${String(peer.name || '?').slice(0, 1).toUpperCase()} ${Math.round(peer.progress || 0)}%`;
          ctx.save();
          ctx.fillStyle = peer.color || '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(onRight ? ax + 9 : ax - 9, sy);
          ctx.lineTo(onRight ? ax - 1 : ax + 1, sy - 7);
          ctx.lineTo(onRight ? ax - 1 : ax + 1, sy + 7);
          ctx.closePath();
          ctx.fill();
          ctx.font = 'bold 9.5px sans-serif';
          const pw = ctx.measureText(pctTxt).width + 8;
          const bx = onRight ? ax - 3 - pw : ax + 3;
          ctx.fillStyle = 'rgba(11, 15, 25, 0.84)';
          ctx.fillRect(bx, sy - 8, pw, 16);
          ctx.strokeStyle = peer.color || '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, sy - 8, pw, 16);
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.fillText(pctTxt, bx + pw * 0.5, sy + 3.5);
          ctx.restore();
        }
      }

      // Ultra-Slim Multiplayer Live Progress Bar
      const totalSpan = Math.max(30, Math.abs(lv.exit.x - lv.spawn.x));
      const localProg = Math.max(0, Math.min(1, 1 - Math.abs(lv.exit.x - engine.player.x) / totalSpan));
      const barW = Math.min(vw - 80, isTouchHud ? 210 : 240);
      const barX = (vw - barW) * 0.5;
      const barY = progressBarY;
      ctx.save();
      ctx.fillStyle = 'rgba(11, 15, 25, 0.72)';
      ctx.fillRect(barX - 7, barY, barW + 14, 11);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.44)';
      ctx.strokeRect(barX - 7, barY, barW + 14, 11);
      ctx.fillStyle = '#334155';
      ctx.fillRect(barX, barY + 4.5, barW, 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(barX + barW - 3, barY + 2, 3, 7);
      for (const peer of engine.remotePeers) {
        const pp = typeof peer.progress === 'number'
          ? Math.max(0, Math.min(1, peer.progress / 100))
          : Math.max(0, Math.min(1, 1 - Math.abs(lv.exit.x - peer.x) / totalSpan));
        ctx.fillStyle = peer.color || '#f43f5e';
        ctx.beginPath();
        ctx.arc(barX + pp * barW, barY + 5.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(barX + localProg * barW, barY + 5.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Sleek Incoming MP Attack Callout Pill (non-blocking, unmistakable attacker + attack type!)
    if (engine.incomingAttack) {
      const ia = engine.incomingAttack;
      const alpha = Math.max(0.25, Math.min(1, ia.timer / 0.35));
      const txt = `⚡ ${ia.fromName} → ${ia.icon} ${ia.label}`;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${isTouchHud ? 15 : 13.5}px sans-serif`;
      const cw = Math.min(vw - 24, ctx.measureText(txt).width + 26);
      const ch = isTouchHud ? 28 : 26;
      const cx = (vw - cw) * 0.5;
      const cy = attackY;
      ctx.fillStyle = 'rgba(11, 15, 25, 0.92)';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillStyle = ia.fromColor || '#f43f5e';
      ctx.fillRect(cx, cy, 5, ch);
      ctx.strokeStyle = ia.fromColor || '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, cy, cw, ch);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(txt, cx + 12, cy + ch * 0.5 + 5);
      ctx.restore();
    }

    // Status Badges
    const badges = [];
    if (engine.frameReverseControls) badges.push(engine.lang === 'zh-TW' ? '⇄ 操作反轉' : '⇄ REVERSED');
    if (engine.tempIceTimer > 0) badges.push(engine.lang === 'zh-TW' ? '🧊 冰面' : '🧊 ICE');
    if (engine.frameInputDelay) badges.push(engine.lang === 'zh-TW' ? '⌛ 訊號延遲' : '⌛ INPUT ECHO');
    if (engine.frameTimeScale < 0.9) badges.push(engine.lang === 'zh-TW' ? '⏱ 時間減速' : '⏱ SLOW-MO');
    if (engine.cameraFlipped && reduceMotion) badges.push(engine.lang === 'zh-TW' ? '↻ 顛倒視界(安全)' : '↻ INVERTED');
    if (engine.exitLocked && engine.boss) {
      const b=engine.boss;
      const countdown=b.zones.length ? ' · '+Math.max(0,b.fire-engine.elapsed).toFixed(1)+'s' : '';
      badges.push((engine.lang==='zh-TW'?'攻擊 ':'Wave ')+(b.round+1)+'/'+WARDENS[engine.level.warden][3].length+countdown);
    } else if (engine.exitLocked) badges.push(engine.lang === 'zh-TW' ? '🔒 出口已上鎖' : '🔒 LOCKED');
    if (badges.length) {
      const badgeH = isTouchHud ? 28 : 24;
      ctx.font = `bold ${isTouchHud ? 15 : 14}px monospace`;
      let bx = 14;
      for (const b of badges) {
        const bw = ctx.measureText(b).width + 18;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.fillRect(bx, topY, bw, badgeH);
        ctx.strokeStyle = '#38bdf8';
        ctx.strokeRect(bx, topY, bw, badgeH);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(b, bx + 9, topY + (isTouchHud ? 19 : 17));
        bx += bw + 8;
      }
    }

    if(engine.mid?.long){
      const w=vw*.48,x=(vw-w)/2,y=vh-20,span=Math.max(1,engine.exitPos.x-engine.level.spawn.x);
      const at=pos=>Math.min(1,Math.max(0,(pos-engine.level.spawn.x)/span));
      ctx.save();
      ctx.fillStyle='#14222e';ctx.fillRect(x-4,y-4,w+8,13);
      ctx.fillStyle='#5f6775';ctx.fillRect(x,y,w,5);
      ctx.fillStyle='#61efd3';ctx.fillRect(x,y,w*at(engine.player.x),5);
      engine.mid.stops.forEach((s,i)=>{
        ctx.fillStyle=i<engine.mid.stop?'#afffe1':'#ffc36e';ctx.fillRect(x+w*at(s.x)-4,y-5,8,15);
      });
      ctx.restore();
    }
    // Keep subtitles legible when side docks reduce the backing canvas.
    if (hasNarrator) {
      const msg = engine.narrator.currentText;
      let narrFontPx = (isTouchHud ? 16 : 14.5)*captionScale;
      const maxMsgW = Math.max(120, vw - 96);
      ctx.font = `bold ${narrFontPx}px sans-serif`;
      while (narrFontPx > 12.5 && ctx.measureText(msg).width > maxMsgW) {
        narrFontPx -= 1;
        ctx.font = `bold ${narrFontPx}px sans-serif`;
      }
      const mw = Math.min(vw - 24, ctx.measureText(msg).width + 52*captionScale);
      const mx = (vw - mw) * 0.5;
      if(this.settings.arcadeStyle){
        ctx.fillStyle='#09071e';ctx.fillRect(mx-2,topY-2,mw+4,narrH+5);
      }
      ctx.fillStyle = this.settings.arcadeStyle?'#211938':'rgba(11, 15, 25, 0.88)';
      ctx.fillRect(mx, topY, mw, narrH);
      ctx.strokeStyle = this.settings.arcadeStyle?'#ffc569':'rgba(244, 63, 94, 0.84)';
      ctx.strokeRect(mx, topY, mw, narrH);
      ctx.fillStyle = '#fda4af';
      if(this.settings.arcadeStyle){
        const x=Math.floor(mx+8*captionScale),y=Math.floor(topY+narrH*.5);
        ctx.fillStyle='#ff7083';ctx.fillRect(x,y-5,15,10);ctx.fillRect(x+3,y-7,9,14);
        ctx.fillStyle='#140d2f';ctx.fillRect(x+2,y-2,11,4);
        ctx.fillStyle='#fff4ae';ctx.fillRect(x+4,y-1,2,2);ctx.fillRect(x+9,y-1,2,2);
      }else ctx.fillText('🎭', mx + 10, topY + narrH * 0.5 + narrFontPx * 0.34);
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(msg, mx + 32*captionScale, topY + narrH * 0.5 + narrFontPx * 0.34,mw-42*captionScale);
    }

    if (engine.bannerTimer > 0) {
      const bannerH = isTouchHud ? 36 : 34;
      const bw = Math.min(vw - 24, isTouchHud ? 420 : 400);
      const bx = (vw - bw) * 0.5;
      const by = bannerY;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, bw, bannerH);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bannerH);
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold ${isTouchHud ? 18 : 16}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(engine.bannerText, vw * 0.5, by + (isTouchHud ? 24 : 23));
      ctx.textAlign = 'left';
    }

    // Prank Missile Edge Warning Pills ("🚀 ! [Sender]")
    for (const pr of engine.projectiles) {
      if (pr.kind !== 'prank_missile') continue;
      const sx = (pr.x - engine.cameraX) * zoom;
      const isLockingOrOff = pr.telegraphTimer > 0 || sx < -12 || sx > vw + 12;
      if (!isLockingOrOff) continue;
      const onRight = pr.telegraphTimer > 0 ? !!pr.fromRight : sx > vw;
      const sy = Math.max(topY + 34, Math.min(vh - 42, (pr.y + pr.h * 0.5 - engine.cameraY) * zoom));
      const label = `🚀 ! ${String(pr.fromName || 'P').slice(0, 8)}`;
      const pulse = antiFlash ? '#ef4444' : (Math.floor(this.time * 12) % 2 ? (pr.fromColor || '#f43f5e') : '#fde047');
      ctx.save();
      ctx.font = 'bold 12px sans-serif';
      const pw = ctx.measureText(label).width + 14;
      const ph = 22;
      const px = onRight ? vw - pw - 18 : 18;
      ctx.fillStyle = 'rgba(11, 15, 25, 0.92)';
      ctx.fillRect(px, sy - ph * 0.5, pw, ph);
      ctx.strokeStyle = pulse;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, sy - ph * 0.5, pw, ph);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(label, px + 7, sy + 4);
      ctx.fillStyle = pulse;
      ctx.beginPath();
      if (onRight) {
        ctx.moveTo(vw - 4, sy);
        ctx.lineTo(vw - 15, sy - 8);
        ctx.lineTo(vw - 15, sy + 8);
      } else {
        ctx.moveTo(4, sy);
        ctx.lineTo(15, sy - 8);
        ctx.lineTo(15, sy + 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Offscreen Missile / Homing Spike Edge Warnings (unified left/right telegraph + flight chevron)
    for (const t of engine.traps) {
      if (!t.active || !t.triggered || t.bait) continue;
      if (t.type !== 'offscreen_missile' && t.type !== 'homing_spike') continue;
      const sx = (t.x - engine.cameraX) * zoom;
      const isTelegraphing = t.type === 'offscreen_missile' && t.timer > 0;
      if (isTelegraphing || sx < -20 || sx > vw + 20) {
        const sy = Math.max(topY + 34, Math.min(vh - 46, (t.y - engine.cameraY) * zoom));
        const midX = engine.cameraX + (vw / zoom) * 0.5;
        const onRight = isTelegraphing
          ? (Math.abs(t.x - midX) > 8 ? t.x > midX : (t.props.vx ?? -500) < 0)
          : sx > vw;
        const ax = onRight ? vw - 28 : 28;
        ctx.save();
        ctx.fillStyle = antiFlash ? '#ef4444' : (Math.floor(this.time * 14) % 2 ? '#ef4444' : '#fde047');
        ctx.beginPath();
        ctx.moveTo(onRight ? ax + 14 : ax - 14, sy);
        ctx.lineTo(ax, sy - 10);
        ctx.lineTo(ax, sy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', ax + (onRight ? 4 : -4), sy + 4);
        ctx.restore();
      }
    }

    // Authentic Delayed-Reveal Fake Victory Modal (first 0.78s gives zero spoiler!)
    if (engine.fakeVictoryTimer > 0) {
      const elapsed = (engine.fakeVictoryTotal || 2.6) - engine.fakeVictoryTimer;
      const revealed = elapsed >= 0.78;
      const jx = revealed && !antiFlash && !reduceMotion && elapsed < 1.35 ? (Math.random() - 0.5) * 14 : 0;
      const jy = revealed && !antiFlash && !reduceMotion && elapsed < 1.35 ? (Math.random() - 0.5) * 6 : 0;
      const modalW = Math.min(vw - 32, 440);
      ctx.save();
      ctx.fillStyle = revealed ? 'rgba(127, 29, 29, 0.24)' : 'rgba(9, 13, 24, 0.55)';
      ctx.fillRect(0, 0, vw, vh);
      const bx = (vw - modalW) * 0.5 + jx;
      const by = vh / 2 - 74 + jy;
      ctx.fillStyle = revealed ? '#2b0d17' : '#131a2a';
      ctx.fillRect(bx, by, modalW, 148);
      ctx.strokeStyle = revealed ? '#f43f5e' : '#22c55e';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, modalW, 148);
      ctx.textAlign = 'center';
      if (!revealed) {
        ctx.fillStyle = '#69f0ae';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(engine.lang === 'zh-TW' ? '通關成功！' : 'Level Clear!', vw / 2 + jx, by + 56);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '15px monospace';
        ctx.fillText(`${engine.lang === 'zh-TW' ? '時間' : 'Time'}: ${engine.levelElapsed.toFixed(2)}s  •  ${engine.lang === 'zh-TW' ? '死亡' : 'Deaths'}: ${engine.levelDeathCount}`, vw / 2 + jx, by + 92);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(vw / 2 - 80, by + 106, 160, 28);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(engine.lang === 'zh-TW' ? '下一關' : 'Next Level', vw / 2, by + 125);
      } else {
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(engine.lang === 'zh-TW' ? '騙你的！還沒結束！' : 'SIKE! NOT CLEAR!', vw / 2 + jx, by + 64);
        ctx.fillStyle = '#fde047';
        ctx.font = '14px monospace';
        ctx.fillText(engine.lang === 'zh-TW' ? '快躲開暗箭，繼續往前！' : 'Dodge the ambush and keep moving!', vw / 2 + jx, by + 104);
      }
      ctx.restore();
    }

    // Authentic Delayed-Reveal Fake Death Screen (first 0.78s mimics genuine death overlay!)
    if (engine.fakeDeathTimer > 0) {
      const elapsed = (engine.fakeDeathTotal || 2.6) - engine.fakeDeathTimer;
      const revealed = elapsed >= 0.78;
      ctx.save();
      ctx.fillStyle = revealed ? 'rgba(15, 23, 42, 0.35)' : 'rgba(40, 6, 12, 0.78)';
      ctx.fillRect(0, 0, vw, vh);
      const jx = revealed && !antiFlash && !reduceMotion && elapsed < 1.25 ? (Math.random() - 0.5) * 16 : 0;
      ctx.fillStyle = revealed ? 'rgba(16, 185, 129, 0.22)' : 'rgba(127, 29, 29, 0.9)';
      ctx.fillRect(0, vh / 2 - 54, vw, 108);
      ctx.textAlign = 'center';
      if (!revealed) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = 'bold 42px serif';
        ctx.fillText('YOU DIED', vw / 2, vh / 2 + 12);
      } else {
        ctx.fillStyle = '#5eead4';
        ctx.font = 'bold 30px monospace';
        ctx.fillText(engine.lang === 'zh-TW' ? '還活著！繼續走！' : 'STILL ALIVE — RUN!', vw / 2 + jx, vh / 2 + 4);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '13px monospace';
        ctx.fillText(engine.lang === 'zh-TW' ? '剛才的死亡畫面是假的' : 'That death screen was a bluff', vw / 2 + jx, vh / 2 + 30);
      }
      ctx.restore();
    }

    // Synchronized 3-2-1 Race Countdown Overlay
    if (engine.raceCountdownTimer > 0) {
      const num = Math.ceil(engine.raceCountdownTimer);
      const frac = engine.raceCountdownTimer - Math.floor(engine.raceCountdownTimer);
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 24, 0.48)';
      ctx.fillRect(0, 0, vw, vh);
      ctx.translate(vw / 2, vh / 2);
      const sc = 0.85 + frac * 0.45;
      ctx.scale(sc, sc);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 108px sans-serif';
      ctx.fillStyle = num === 1 ? '#4ade80' : num === 2 ? '#facc15' : '#f43f5e';
      ctx.strokeStyle = '#0b0f19';
      ctx.lineWidth = 10;
      ctx.strokeText(String(num), 0, 0);
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    // Extra Glitch Mirror cosmetic scan-tear overlay
    if (engine.extraGlitchTimer > 0 && !antiFlash && !reduceMotion) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const y = Math.floor(Math.random() * vh);
        const h = 4 + Math.floor(Math.random() * 14);
        ctx.fillStyle = i % 2 ? 'rgba(34,211,238,0.22)' : 'rgba(244,63,94,0.22)';
        ctx.fillRect(0, y, vw, h);
      }
      ctx.restore();
    }

    ctx.restore();

    if (this.transitionAlpha > 0) {
      ctx.fillStyle = `rgba(9, 9, 11, ${this.transitionAlpha})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (this.viewport) this.viewport.endFrame();
  }

  _drawParallax(ctx, ch, pal, camX, quality, vw = VIEW_W, vh = VIEW_H, topY = 10) {
    let grad;
    if (
      this.ctx === ctx &&
      this._skyGradCache &&
      this._skyGradCache.skyTop === pal.skyTop &&
      this._skyGradCache.skyBot === pal.skyBot &&
      this._skyGradCache.vh === vh
    ) {
      grad = this._skyGradCache.grad;
    } else {
      grad = ctx.createLinearGradient(0, 0, 0, vh);
      grad.addColorStop(0, pal.skyTop);
      grad.addColorStop(1, pal.skyBot);
      if (this.ctx === ctx) this._skyGradCache = { skyTop: pal.skyTop, skyBot: pal.skyBot, vh, grad };
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);
    const baseH = vh > 700 ? Math.round(vh * 0.72) : vh;

    if (ch === 1) {
      // Sun + drifting pixel clouds + rolling rounded hills + pixel oak trees
      const sunX = Math.min(vw - 96, 760);
      const sunY = Math.max(48, topY + 14);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sunX, sunY, 52, 52);
      ctx.fillStyle = 'rgba(254,240,138,0.25)';
      ctx.fillRect(sunX - 10, sunY - 10, 72, 72);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      const cloudCount = Math.max(4, Math.ceil(vw / 270) + 1);
      for (let i = 0; i < cloudCount; i++) {
        const cx = ((i * 270 - camX * 0.08 + this.time * 8) % (vw + 140)) - 70;
        ctx.fillRect(cx, sunY + 10 + (i % 2) * 30, 96, 18);
        ctx.fillRect(cx + 18, sunY - 4 + (i % 2) * 30, 58, 16);
      }
      // Rolling emerald hills
      ctx.fillStyle = '#6ee7b7';
      const hillCount = Math.ceil(vw / 240) + 2;
      for (let i = -1; i < hillCount; i++) {
        const hx = i * 240 - ((camX * 0.14) % 240);
        ctx.beginPath();
        ctx.arc(hx + 120, baseH - 40, 150, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(0, baseH - 40, vw, Math.max(0, vh - baseH + 80));
      // Pixel trees in mid layer (trunks rooted into foreground meadow hills)
      const treeCount = Math.ceil(vw / 140) + 2;
      for (let i = -1; i < treeCount; i++) {
        const tx = i * 140 - ((camX * 0.28) % 140);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tx + 18, baseH - 120, 12, 98);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(tx, baseH - 160, 48, 44);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(tx + 6, baseH - 170, 36, 18);
      }
      // Rolling mid-ground meadow layer anchoring all oak tree bases down to bedrock
      ctx.fillStyle = '#52dca8';
      const meadowCount = Math.ceil(vw / 190) + 2;
      for (let i = -1; i < meadowCount; i++) {
        const mx = i * 190 - ((camX * 0.22) % 190);
        ctx.beginPath();
        ctx.arc(mx + 95, baseH - 28, 96, Math.PI, 0);
        ctx.fill();
      }
      ctx.fillRect(0, baseH - 28, vw, Math.max(0, vh - baseH + 60));
    } else if (ch === 2) {
      // Moonlit pine forest with pointed canopies & mist
      const moonX = Math.min(vw - 80, 790);
      const moonY = Math.max(76, topY + 34);
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.arc(moonX, moonY, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.12)';
      ctx.beginPath(); ctx.arc(moonX, moonY, 52, 0, Math.PI * 2); ctx.fill();
      const pineCount = Math.ceil(vw / 110) + 2;
      for (let i = -1; i < pineCount; i++) {
        const tx = i * 110 - ((camX * 0.2) % 110);
        const th = 140 + ((i * 41) % 70);
        ctx.fillStyle = '#0f3d3e';
        ctx.beginPath();
        ctx.moveTo(tx + 40, baseH - th - 50);
        ctx.lineTo(tx, baseH - 50);
        ctx.lineTo(tx + 80, baseH - 50);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(45, 212, 191, 0.1)';
      ctx.fillRect(0, baseH - 120, vw, vh - baseH + 120);
    } else if (ch === 3) {
      // Gothic castle arches, hanging chains & giant rotating brass gears
      ctx.fillStyle = '#292524';
      const archCount = Math.ceil(vw / 190) + 2;
      for (let i = -1; i < archCount; i++) {
        const ax = i * 190 - ((camX * 0.18) % 190);
        ctx.fillRect(ax, 80, 32, vh);
        ctx.fillRect(ax, 80, 190, 26);
        if (quality !== 'low') {
          const flick = 0.2 + 0.08 * Math.sin(this.time * 14 + i);
          ctx.fillStyle = `rgba(251, 146, 60, ${flick})`;
          ctx.beginPath(); ctx.arc(ax + 16, 175, 42, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.fillRect(ax + 12, 170, 8, 10);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(ax + 14, 172, 4, 5);
          ctx.fillStyle = '#292524';
        }
      }
      if (quality !== 'low') {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.lineWidth = 8;
        const gearCount = Math.max(3, Math.ceil(vw / 290) + 1);
        for (let i = 0; i < gearCount; i++) {
          const gx = 190 + i * 290 - (camX * 0.15) % 290;
          const gy = 170 + (i % 2) * 80;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(this.time * (i % 2 === 0 ? 0.35 : -0.25));
          ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 8; k++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
            ctx.fillRect(-6, -68, 12, 16);
          }
          ctx.restore();
        }
        ctx.restore();
      }
    } else if (ch === 4) {
      // Split Glacial Peaks & Glowing Magma Volcanoes
      const peakCount = Math.ceil(vw / 210) + 2;
      for (let i = -1; i < peakCount; i++) {
        const px = i * 210 - ((camX * 0.16) % 210);
        const ph = 180 + ((i * 47) % 80);
        ctx.fillStyle = i % 2 === 0 ? '#1e3a8a' : '#7c2d12';
        ctx.beginPath();
        ctx.moveTo(px + 100, baseH - ph);
        ctx.lineTo(px, baseH);
        ctx.lineTo(px + 200, baseH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? '#bae6fd' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(px + 100, baseH - ph);
        ctx.lineTo(px + 75, baseH - ph + 45);
        ctx.lineTo(px + 125, baseH - ph + 45);
        ctx.closePath();
        ctx.fill();
      }
    } else if (ch === 5) {
      // Cyber Neon Grid + Floating Wireframe Diamonds
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.2)';
      ctx.lineWidth = 1;
      for (let x = 0; x < vw + 48; x += 48) {
        ctx.beginPath(); ctx.moveTo(x - ((camX * 0.2) % 48), 0); ctx.lineTo(x - ((camX * 0.2) % 48), vh); ctx.stroke();
      }
      for (let y = 0; y < vh; y += 48) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(vw, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      const diaCount = Math.ceil(vw / 240) + 1;
      for (let i = 0; i < diaCount; i++) {
        const dx = 140 + i * 240 - ((camX * 0.15) % 240);
        const dy = 130 + Math.sin(this.time * 2 + i) * 18;
        ctx.beginPath();
        ctx.moveTo(dx, dy - 34); ctx.lineTo(dx + 28, dy); ctx.lineTo(dx, dy + 34); ctx.lineTo(dx - 28, dy);
        ctx.closePath(); ctx.stroke();
      }
    } else {
      // Ch.6 Collapse of Trust: Shattered Crimson Sky, Fractures & Floating Broken Clocks
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 2;
      const crackCount = Math.ceil(vw / 230) + 1;
      for (let i = 0; i < crackCount; i++) {
        const rx = 120 + i * 230 - ((camX * 0.12) % 230);
        ctx.beginPath();
        ctx.moveTo(rx, 0); ctx.lineTo(rx - 22, 95); ctx.lineTo(rx + 18, 175); ctx.lineTo(rx - 10, 260);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(39, 39, 42, 0.72)';
      const monoCount = Math.ceil(vw / 160) + 2;
      for (let i = -1; i < monoCount; i++) {
        const mx = i * 160 - ((camX * 0.24) % 160);
        const my = 180 + Math.sin(this.time + i) * 12;
        ctx.fillRect(mx, my, 46, 140);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(mx + 20, my + 12, 4, 100);
        ctx.fillStyle = 'rgba(39, 39, 42, 0.72)';
      }
    }
  }

  _drawAmbient(ctx, pal, dt, count, vw = VIEW_W, vh = VIEW_H) {
    for (let i = 0; i < count; i++) {
      const p = this.ambient[i];
      p.x += p.vx * dt;
      if (pal.particleType === 'firefly' || pal.particleType === 'pollen') {
        p.y += Math.sin(this.time * 2 + p.phase) * 14 * dt;
      } else if (pal.particleType === 'snow_ember') {
        p.y += (i % 2 === 0 ? p.vy : -p.vy) * dt;
      } else {
        p.y += p.vy * 0.6 * dt;
      }
      if (p.x < 0) p.x += vw;
      if (p.x > vw) p.x -= vw;
      if (p.y < 0) p.y += vh;
      if (p.y > vh) p.y -= vh;
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(this.time * 3 + p.phase);
      ctx.fillStyle = pal.particleType === 'snow_ember' && i % 2 === 1 ? '#fb923c' : pal.particle;
      ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  _drawZones(ctx, engine, antiFlash) {
    for (const t of engine.traps) {
      if (!t.active) continue;
      if (t.type === 'reverse_controls') {
        ctx.fillStyle = 'rgba(186, 104, 200, 0.16)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = '#d946ef';
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5d0fe';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('⇄', t.x + 8, t.y + 20);
      } else if (t.type === 'jump_mod') {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = '#4ade80';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.setLineDash([]);
        ctx.fillStyle = '#bbf7d0';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('↑↑', t.x + 8, t.y + 18);
      } else if (t.type === 'time_warp') {
        ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = '#2dd4bf';
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.fillStyle = '#99f6e4';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('⏱ SLOW', t.x + 8, t.y + 18);
      } else if (t.type === 'input_delay_zone') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = antiFlash ? '#06b6d4' : (Math.floor(this.time * 8) % 2 ? '#22d3ee' : '#f43f5e');
        ctx.lineWidth = 2;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.lineWidth = 1;
        ctx.fillStyle = '#a5f3fc';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('LAG 160ms', t.x + 8, t.y + 18);
      } else if (t.type === 'proximity_seeker') {
        const range = t.props.range ?? 160;
        const locked = t.phase === 1 || t.phase === 2;
        ctx.save();
        ctx.strokeStyle = locked ? 'rgba(244, 63, 94, 0.55)' : 'rgba(56, 189, 248, 0.34)';
        ctx.fillStyle = locked ? 'rgba(244, 63, 94, 0.08)' : 'rgba(56, 189, 248, 0.04)';
        ctx.lineWidth = locked ? 2 : 1;
        if (!locked) ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(t.ox + t.w * 0.5, t.oy + t.h * 0.5, range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (t.type === 'tracking_laser') {
        const range = t.props.range ?? 240;
        ctx.save();
        ctx.strokeStyle = t.phase === 1 || t.phase === 2 ? 'rgba(251, 113, 133, 0.42)' : 'rgba(148, 163, 184, 0.24)';
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(t.x + t.w * 0.5, t.y + t.h * 0.5, range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (t.type === 'radar_spike_zone') {
        ctx.save();
        ctx.fillStyle = t.phase === 1 || t.phase === 2 ? 'rgba(239, 68, 68, 0.14)' : 'rgba(239, 68, 68, 0.06)';
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = t.phase === 1 || t.phase === 2 ? 'rgba(248, 113, 113, 0.72)' : 'rgba(248, 113, 113, 0.35)';
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(t.x, t.y, t.w, t.h);
        ctx.setLineDash([]);
        if (!antiFlash) {
          const scanX = t.x + ((this.time * 90) % Math.max(10, t.w));
          ctx.fillStyle = 'rgba(248, 113, 113, 0.18)';
          ctx.fillRect(scanX, t.y, 6, t.h);
        }
        ctx.restore();
      } else if (t.type === 'vortex_tracker') {
        const range = t.props.range ?? 145;
        const cx = t.x + t.w * 0.5;
        const cy = t.y + t.h * 0.5;
        ctx.save();
        ctx.fillStyle = 'rgba(168, 85, 247, 0.08)';
        ctx.beginPath();
        ctx.arc(cx, cy, range, 0, Math.PI * 2);
        ctx.fill();
        for (let r = 0; r < 3; r++) {
          const frac = ((r / 3) + (1 - (this.time * 0.9) % 1)) % 1;
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.18 + (1 - frac) * 0.38})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(12, frac * range), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  _buildVisualSolidGrid(lv, engine) {
    if (!lv) return;
    // Passage decks have separate artwork; the masonry is immutable.
    if(engine?.mid && this._staticPassage===lv)return;
    this._staticPassage=engine?.mid?lv:null;
    const w = lv.width;
    const h = lv.height;
    const size = w * h;
    if (!this._visGrid || this._visGrid.length !== size) {
      this._visGrid = new Uint8Array(size);
    } else {
      this._visGrid.fill(0);
    }
    this._visGridW = w;
    this._visGridH = h;
    const grid = this._visGrid;
    for (let y = 0; y < h; y++) {
      const row = lv.tiles[y];
      if (!row) continue;
      const off = y * w;
      for (let x = 0; x < w; x++) {
        const c = row[x];
        if (c === 1 || c === 2 || c === 3) grid[off + x] = 1;
      }
    }
    if (!engine || !engine.traps) return;
    for (const t of engine.traps) {
      if (!t.active || !t.visible) continue;
      const isDisguised =
        t.type === 'disappear_floor' ||
        t.type === 'fake_solid' ||
        t.type === 'crumble_floor' ||
        t.type === 'pattern_breaker' ||
        t.type === 'secret_wall' ||
        (t.type === 'betray_floor' && t.phase < 2) ||
        (t.type === 'launch_floor' && !t.triggered) ||
        (t.type === 'conveyor_betray' && !t.triggered) ||
        (t.type === 'bumper_wall' && !t.triggered);
      if (!isDisguised) continue;
      const tx0 = Math.max(0, Math.ceil((t.x - 15) / TILE_SIZE));
      const tx1 = Math.min(w - 1, Math.ceil((t.x + t.w - 15) / TILE_SIZE) - 1);
      const ty0 = Math.max(0, Math.ceil((t.y - 15) / TILE_SIZE));
      const ty1 = Math.min(h - 1, Math.ceil((t.y + t.h - 15) / TILE_SIZE) - 1);
      for (let ty = ty0; ty <= ty1; ty++) {
        const off = ty * w;
        for (let tx = tx0; tx <= tx1; tx++) grid[off + tx] = 1;
      }
      if (
        (t.type === 'disappear_floor' || t.type === 'crumble_floor' || t.type === 'fake_solid' || t.type === 'launch_floor') &&
        !t.triggered
      ) {
        const topTy = Math.floor(t.y / TILE_SIZE);
        const leftCol = Math.floor(t.x / TILE_SIZE) - 1;
        const rightCol = Math.ceil((t.x + t.w) / TILE_SIZE);
        const hasSideGround =
          (leftCol >= 0 && lv.tiles[topTy]?.[leftCol] === 1) ||
          (rightCol < w && lv.tiles[topTy]?.[rightCol] === 1);
        if (hasSideGround) {
          const subTy0 = Math.max(0, Math.ceil((t.y + t.h - 15) / TILE_SIZE));
          for (let ty = subTy0; ty < h; ty++) {
            const off = ty * w;
            for (let tx = tx0; tx <= tx1; tx++) grid[off + tx] = 1;
          }
        }
      }
    }
  }

  _isVisualSolidAt(lv, tx, ty) {
    if (tx < 0 || tx >= lv.width || ty < 0 || ty >= lv.height) return true;
    if (this._visGrid && this._visGridW === lv.width && this._visGridH === lv.height) {
      return this._visGrid[ty * lv.width + tx] === 1;
    }
    const c = lv.tiles[ty]?.[tx];
    return c === 1 || c === 2 || c === 3;
  }

  _drawSingleTile(ctx, px, py, tx, ty, ch, pal, quality, up, down, left, right) {
    ctx.fillStyle = pal.tileMain;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

    if (ch === 1 || ch === 2) {
      ctx.fillStyle = pal.tileDark;
      ctx.fillRect(px + 4, py + 11, 6, 4);
      ctx.fillRect(px + 18, py + 19, 7, 4);
    } else if (ch === 3) {
      ctx.fillStyle = pal.tileDark;
      ctx.fillRect(px, py + 14, TILE_SIZE, 2);
      ctx.fillRect(px + (ty % 2 ? 8 : 18), py, 2, 14);
      ctx.fillRect(px + (ty % 2 ? 20 : 10), py + 16, 2, 14);
    } else if (ch === 4) {
      ctx.fillStyle = pal.tileDark;
      ctx.fillRect(px + 6, py + 12, 18, 2);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
      if ((tx + ty) % 4 === 0) ctx.fillRect(px + 10, py + 18, 12, 2);
    } else if (ch === 5) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.fillRect(px + 5, py + 14, 20, 2);
      ctx.fillRect(px + 14, py + 8, 2, 14);
    } else {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
      ctx.fillRect(px + 12, py + 6, 2, 18);
    }

    if (!up) {
      ctx.fillStyle = pal.tileTop;
      ctx.fillRect(px, py, TILE_SIZE, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(px + 2, py + 1, TILE_SIZE - 4, 2);
      if (quality !== 'low') {
        if (ch === 1 && (tx * 7 + ty) % 5 === 0) {
          ctx.fillStyle = '#4ade80'; ctx.fillRect(px + 8, py - 4, 2, 4);
          ctx.fillStyle = '#fde047'; ctx.fillRect(px + 7, py - 6, 4, 3);
        } else if (ch === 2 && (tx * 5 + ty) % 6 === 0) {
          ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px + 13, py - 4, 4, 4);
          ctx.fillStyle = '#2dd4bf'; ctx.fillRect(px + 10, py - 7, 10, 4);
        } else if (ch === 4 && (tx + ty) % 4 === 0) {
          ctx.fillStyle = '#e0f2fe'; ctx.fillRect(px + 12, py - 5, 4, 5);
        }
      }
    }
    if (!down && quality !== 'low' && (tx * 3 + ty) % 5 === 0 && ty > 0 && ty < 16) {
      ctx.fillStyle = ch === 2 ? '#14b8a6' : ch === 4 ? '#bae6fd' : ch === 3 ? '#71717a' : pal.tileDark;
      ctx.fillRect(px + 13, py + TILE_SIZE, 3, 9);
      ctx.fillRect(px + 14, py + TILE_SIZE + 9, 2, 5);
    }
    ctx.fillStyle = pal.tileBorder;
    if (!left) ctx.fillRect(px, py, 2, TILE_SIZE);
    if (!right) ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
    if (!down) ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
  }

  _drawDisguisedBlock(ctx, t, engine, pal, jitterX = 0, showCracks = false) {
    const lv = engine.level;
    const ch = lv.chapter;
    const quality = this.budget.resolve(this.settings.quality || 'high');
    const cols = Math.max(1, Math.round(t.w / TILE_SIZE));
    const rows = Math.max(1, Math.round(t.h / TILE_SIZE));
    const baseTx = Math.floor(t.x / TILE_SIZE);
    const baseTy = Math.floor(t.y / TILE_SIZE);

    // Check if this floor trap sits flush with surrounding ground so we seamlessly hide the pit underneath!
    const leftCol = baseTx - 1;
    const rightCol = baseTx + cols;
    const hidePitBelow =
      (t.type === 'disappear_floor' || t.type === 'crumble_floor' || t.type === 'fake_solid' || t.type === 'launch_floor') &&
      !t.triggered &&
      ((leftCol >= 0 && lv.tiles[baseTy]?.[leftCol] === 1) ||
        (rightCol < lv.width && lv.tiles[baseTy]?.[rightCol] === 1));

    const totalRows = hidePitBelow ? Math.max(rows, lv.height - baseTy) : rows;
    for (let r = 0; r < totalRows; r++) {
      for (let c = 0; c < cols; c++) {
        const tx = baseTx + c;
        const ty = baseTy + r;
        const px = t.x + c * TILE_SIZE + jitterX;
        const py = t.y + r * TILE_SIZE;
        const up = r > 0 || this._isVisualSolidAt(lv, tx, ty - 1, engine);
        const down = r < totalRows - 1 || this._isVisualSolidAt(lv, tx, ty + 1, engine);
        const left = c > 0 || this._isVisualSolidAt(lv, tx - 1, ty, engine);
        const right = c < cols - 1 || this._isVisualSolidAt(lv, tx + 1, ty, engine);
        if((this.settings.brickStyle || engine.kiln || engine.mid) && (this._activeMasonry || this.masonry)){
          const m = this._activeMasonry || this.masonry;
          const th = this._activeBrickTheme;
          ctx.fillStyle=m;
          ctx.fillRect(px,py,TILE_SIZE,TILE_SIZE);
          if(!up)kilnCap(ctx,px,py,th);
          if(!down){ctx.fillStyle=th?th.ink:'#281719';ctx.fillRect(px,py+27,30,3);}
        }else this._drawSingleTile(ctx, px, py, tx, ty, ch, pal, quality, up, down, left, right);
        if (showCracks && r === 0) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 9, py + 2);
          ctx.lineTo(px + 17, py + 14);
          ctx.lineTo(px + 12, py + 26);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
    }
  }

  _drawTiles(ctx, lv, pal, camX, visW = VIEW_W, quality = 'high', engine = null) {
    if (this.cacheLevel !== lv || this.cacheQuality !== quality) {
      this.tileCache.clear();
      this.cacheLevel = lv;
      this.cacheQuality = quality;
    }
    const startX = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endX = Math.min(lv.width - 1, Math.ceil((camX + visW) / TILE_SIZE) + 1);
    const ch = lv.chapter;

    const firstRow=lv.rift?Math.max(0,Math.floor(engine.cameraY/TILE_SIZE)-1):0;
    const lastRow=lv.rift?Math.min(lv.height,Math.ceil((engine.cameraY+(this.viewport?.worldHeight||VIEW_H)/engine.getEffectiveZoom())/TILE_SIZE)+1):lv.height;
    for (let y = firstRow; y < lastRow; y++) {
      for (let x = startX; x <= endX; x++) {
        const c = lv.tiles[y]?.[x];
        if (!c) continue;
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        if (c === 1 || c === 2 || c === 3) {
          const up = this._isVisualSolidAt(lv, x, y - 1, engine);
          const down = this._isVisualSolidAt(lv, x, y + 1, engine);
          const left = this._isVisualSolidAt(lv, x - 1, y, engine);
          const right = this._isVisualSolidAt(lv, x + 1, y, engine);
          // Include the live neighbour mask: disappearing blocks expose new edges.
          const key = ((y * lv.width + x) << 4) | (up?1:0) | (down?2:0) | (left?4:0) | (right?8:0);
          let tile = this.tileCache.get(key);
          if (!tile) {
            if (this.tileCache.size >= 512) this.tileCache.clear();
            tile = document.createElement('canvas');
            tile.width = TILE_SIZE;
            tile.height = TILE_SIZE + 22;
            this._drawSingleTile(tile.getContext('2d'), 0, 8, x, y, ch, pal, quality, up, down, left, right);
            this.tileCache.set(key, tile);
          }
          ctx.drawImage(tile, px, py - 8);
        } else if (c === 4) {
          this._drawSpikeSet(ctx, px, py, TILE_SIZE, TILE_SIZE, '#f1f5f9', '#94a3b8');
        } else if (c === 5) {
          const wave = Math.sin(this.time * 5 + x * 0.8) * 3;
          ctx.fillStyle = ch === 4 ? '#f97316' : '#ef4444';
          ctx.fillRect(px, py + 4 + wave, TILE_SIZE, TILE_SIZE - 4 - wave);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px, py + 4 + wave, TILE_SIZE, 4);
        }
      }
    }
  }

  _drawSpikeSet(ctx, x, y, w, h, light, dark) {
    const count = Math.max(1, Math.round(w / 15));
    const sw = w / count;
    if(this.settings.arcadeStyle&&h>=4){
      const rows=Math.min(10,Math.ceil(h/2));
      for(let i=0;i<count;i++){
        const cx=x+(i+.5)*sw;
        for(let j=0;j<rows;j++){
          const half=Math.max(1,Math.floor((j+1)*sw/(2*rows)));
          const top=y+Math.floor(j*h/rows),height=Math.ceil(h/rows);
          ctx.fillStyle='#291734';ctx.fillRect(cx-half,top,half*2,height);
          ctx.fillStyle=light;ctx.fillRect(cx-half+1,top,half,height);
          if(half>1){ctx.fillStyle=dark;ctx.fillRect(cx,top,half-1,height);}
        }
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      const sx = x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + sw * 0.5, y + 2);
      ctx.lineTo(sx + sw, y + h);
      ctx.closePath();
      ctx.fillStyle = light;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.5, y + 2);
      ctx.lineTo(sx + sw, y + h);
      ctx.lineTo(sx + sw * 0.5, y + h);
      ctx.closePath();
      ctx.fillStyle = dark;
      ctx.fill();
    }
  }

  _drawExit(ctx, pos, locked, pal) {
    const { x, y, w, h } = pos;
    if(this.settings.arcadeStyle&&w>=18&&h>=22)return cartridgeExit(ctx,x,y,w,h,locked);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 3);
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 6);
    ctx.fillStyle = locked ? '#64748b' : `rgba(52, 211, 153, ${pulse})`;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 2);
    ctx.fillStyle = locked ? '#334155' : '#a7f3d0';
    ctx.fillRect(x + 8, y + 8, w - 16, h - 10);
    ctx.fillStyle = locked ? '#fbbf24' : '#ffffff';
    ctx.fillRect(x + w / 2 - 4, y + h / 2 - 4, 8, 8);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, w + 4, h + 2);
    ctx.lineWidth = 1;
  }

  _drawTraps(ctx, engine, pal, antiFlash, visWorldW = VIEW_W) {
    const cullLeft = engine.cameraX - 180;
    const cullRight = engine.cameraX + visWorldW + 180;
    for (const t of engine.traps) {
      if(engine.mid&&t.props.passageDeck)continue;
      if (!t.active) continue;
      if (!t.visible && t.type !== 'invisible_platform') continue;
      if (
        (t.x + t.w < cullLeft || t.x > cullRight) &&
        t.type !== 'tracking_laser' &&
        t.type !== 'rising_hazard' &&
        t.type !== 'offscreen_missile' &&
        t.type !== 'homing_spike' &&
        t.type !== 'proximity_seeker' &&
        t.type !== 'vortex_tracker' &&
        t.type !== 'radar_spike_zone' &&
        t.type !== 'falling_text'
      ) continue;

      switch (t.type) {
        case 'scare_pop': {
          if(t.phase!==1||this.settings.scares===false||t.props.effect==='s')break;
          const calm=this.settings.reduceMotion||antiFlash;
          const age=1-t.timer/.74,variant=t.props.variant||0,p=engine.player;
          if(engine.pace>1){
            jammedTool(ctx,t.x+t.w/2,t.y+48,age*.48,variant,calm,p,t.props._side);
            break;
          }
          ctx.save();
          ctx.translate(t.x+t.w/2,engine.gravityDir>0?Math.min(t.y,p.y-52):Math.max(t.y,p.y+78));
          ctx.globalAlpha=Math.max(0,Math.min(1,t.timer*5))*(calm?.65:1);
          const size=calm?.65:Math.min(1,age*7)*(1+.14*Math.sin(age*6));
          ctx.scale(size,size);
          const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
          const ink='#271933',white='#fff4da',red='#ff4757';
          if(t.props.effect==='e'){
            rect(-34,-15,68,32,ink);
            for(const eye of [-17,17]){
              rect(eye-12,-5,24,11,white);
              rect(eye-4+Math.sign(p.x-t.x)*5,-5,8,11,red);
            }
          }else if(t.props.effect==='d'){
            rect(-9,-13,20,17,ink);rect(-7,4,16,12,ink);
            rect(-14,-8,8,5,ink);rect(-8,15,6,6,ink);rect(6,13,6,6,ink);
            rect(-6,-6,4,4,white);rect(3,-6,4,4,white);
          }else if(variant===1){
            for(let i=-1;i<=1;i++){
              ctx.save();ctx.translate(i*(calm?23:12+age*55),calm?0:-age*44+12*i*i);
              const lift=calm?0:Math.sin(age*24+i)*6;
              rect(-7,-6,14,14,ink);
              for(const side of [-1,1]){
                ctx.save();ctx.scale(side,1);
                rect(3,-11,4,6,ink);rect(6,-4+lift*.3,9,8,ink);rect(12,-8+lift,9,7,ink);
                rect(19,-11+lift,5,5,ink);rect(1,-2,4,3,'#ffcf3c');ctx.restore();
              }
              ctx.restore();
            }
          }else if(variant===2){
            const gap=calm?8:5+Math.abs(Math.cos(age*7))*14;
            for(const side of [-1,1]){
              ctx.save();ctx.scale(1,side);
              rect(-32,gap,64,10,ink);rect(-28,gap+3,56,4,red);
              for(let i=-3;i<=3;i++){
                rect(i*8-3,gap-6,6,8,white);rect(i*8-1,gap-10,2,5,white);
              }
              ctx.restore();
            }
          }else{
            rect(-22,-17,44,36,ink);rect(-16,-24,32,42,ink);
            rect(-17,-13,34,23,white);rect(-13,-19,26,29,white);
            for(const x of [-14,4]){rect(x,-10,10,12,ink);rect(x+3,-7,4,5,red);}
            rect(-6,4,12,8,ink);rect(-3,10,6,5,red);
            for(let i=-1;i<=1;i++)rect(i*16-5,15,10,9,ink);
          }
          ctx.restore();break;
        }
        case 'trick_relay': {
          if(t.props.silent)break;
          ctx.fillStyle='#221d2b';ctx.fillRect(t.x,t.y+t.h-10,t.w,10);
          ctx.fillStyle=t.phase===2?'#a8adb5':t.props._jumped?'#f43f5e':t.phase===1?'#ff7344':'#ffd75d';
          ctx.fillRect(t.x+3,t.y+t.h-8,t.w-6,4);
          if(t.phase!==2){
            ctx.fillRect(t.x+9,t.y+t.h-17,t.w-18,7);
            ctx.fillStyle='#fff2b4';
            ctx.fillRect(t.x+9,t.y+t.h-17,(t.w-18)*(t.phase?Math.min(1,t.timer/(t.props.fuse||.55)):1),3);
          }
          break;
        }
        case 'disappear_floor':
        case 'fake_solid':
        case 'pattern_breaker':
        case 'secret_wall': {
          this._drawDisguisedBlock(ctx, t, engine, pal, 0, false);
          // Subtle fair pixel tell for observant players (1px hue/dot cue)
          if (t.type === 'fake_solid') {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(t.x + 2, t.y + 5, t.w - 4, 1);
          } else if (t.type === 'secret_wall') {
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(t.x + t.w / 2 - 1, t.y + 8, 2, 4);
            ctx.fillRect(t.x + t.w / 2 - 1, t.y + t.h - 12, 2, 4);
          }
          break;
        }
        case 'offscreen_shift': {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(t.x, t.y, t.w, 5);
          break;
        }
        case 'memory_corpse_trap': {
          ctx.fillStyle = 'rgba(192, 132, 252, 0.72)';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#f3e8ff';
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          break;
        }
        case 'crumble_floor': {
          const jx = t.triggered ? (Math.random() - 0.5) * 4 : 0;
          this._drawDisguisedBlock(ctx, t, engine, pal, jx, t.triggered);
          break;
        }
        case 'flip_platform':
        case 'rotating_section': {
          ctx.save();
          ctx.translate(t.x + t.w / 2, t.y + t.h / 2);
          ctx.rotate(t.angle);
          ctx.fillStyle = t.type === 'flip_platform' ? '#d97706' : '#8b5cf6';
          ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(-t.w / 2, -t.h / 2, t.w, 4);
          ctx.restore();
          break;
        }
        case 'flee_platform':
        case 'elevator_trap': {
          ctx.fillStyle = t.type === 'flee_platform' ? '#38bdf8' : '#f59e0b';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#fff';
          ctx.fillRect(t.x + 4, t.y + 3, t.w - 8, 3);
          break;
        }
        case 'extend_wall':
        case 'closing_walls':
        case 'drop_ceiling': {
          ctx.fillStyle = '#475569';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#94a3b8';
          ctx.strokeRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4);
          if (t.type === 'drop_ceiling') {
            this._drawSpikeSet(ctx, t.x, t.y + t.h - 10, t.w, 10, '#f87171', '#b91c1c');
          }
          break;
        }
        case 'invisible_platform': {
          if (t.visible) {
            ctx.fillStyle = 'rgba(147, 197, 253, 0.38)';
            ctx.fillRect(t.x, t.y, t.w, t.h);
            ctx.strokeStyle = '#93c5fd';
            ctx.strokeRect(t.x, t.y, t.w, t.h);
          }
          break;
        }
        case 'betray_floor': {
          if (t.phase < 2) {
            this._drawDisguisedBlock(ctx, t, engine, pal, 0, false);
          } else {
            ctx.fillStyle = '#b91c1c';
            ctx.fillRect(t.x, t.y, t.w, t.h);
            ctx.fillStyle = '#fca5a5';
            ctx.fillRect(t.x, t.y, t.w, 6);
            this._drawSpikeSet(ctx, t.x, t.y - 12, t.w, 12, '#f87171', '#991b1b');
          }
          break;
        }
        case 'jump_triggered_spike': {
          if (t.triggered) {
            this._drawSpikeSet(ctx, t.x, t.y, t.w, t.h, '#fda4af', '#e11d48');
          }
          break;
        }
        case 'weaponized_trap': {
          if(t.props.bait && t.phase===1 && !t.triggered){
            ctx.fillStyle='#fde047';
            ctx.font='bold 22px monospace';
            ctx.fillText('←',t.x+6,t.y-8);
          }
          ctx.beginPath();
          ctx.arc(t.x + t.w / 2, t.y + t.h / 2, t.w / 2, 0, Math.PI * 2);
          ctx.fillStyle = '#f97316';
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.lineWidth = 1;
          break;
        }
        case 'fake_countdown': {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#facc15';
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 14px monospace';
          ctx.fillText('💣', t.x + 8, t.y + 23);
          break;
        }
        case 'hidden_spike':
        case 'chain_spike':
        case 'fake_spike':
        case 'zombie_trap': {
          if(t.props.down){
            ctx.save();ctx.translate(0,2*t.y+t.h);ctx.scale(1,-1);
            this._drawSpikeSet(ctx,t.x,t.y,t.w,t.h,'#fda4af','#be123c');
            ctx.restore();break;
          }
          const muted = t.type === 'zombie_trap' && !t.triggered;
          this._drawSpikeSet(
            ctx, t.x, t.y, t.w, t.h,
            muted ? '#64748b' : '#f1f5f9',
            muted ? '#334155' : '#94a3b8'
          );
          break;
        }
        case 'falling_spike': {
          if((t.props.ambush||t.props.range===0)&&!t.triggered)break;
          if(t.bait){
            ctx.fillStyle='#33243f';ctx.fillRect(t.x,t.y,t.w,9);
            ctx.save();ctx.translate(0,2*t.y+t.h+7);ctx.scale(1,-1);
            this._drawSpikeSet(ctx,t.x,t.y+7,t.w,t.h-7,'#d4f7ff','#246392');
            ctx.restore();break;
          }
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(t.x + t.w, t.y);
          ctx.lineTo(t.x + t.w / 2, t.y + t.h);
          ctx.closePath();
          ctx.fillStyle = '#bae6fd';
          ctx.fill();
          ctx.strokeStyle = '#0284c7';
          ctx.stroke();
          break;
        }
        case 'homing_spike':
        case 'offscreen_missile': {
          if (t.type === 'homing_spike' && t.phase === 1) {
            ctx.save();
            ctx.strokeStyle = antiFlash ? '#facc15' : (Math.floor(this.time * 20) % 2 ? '#f43f5e' : '#facc15');
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(t.x + t.w / 2, t.y + t.h / 2, t.w * 0.85, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          const angle = t.type === 'homing_spike'
            ? (t.angle || 0)
            : Math.atan2(t.vy || 0, t.vx || (t.props.vx ?? -500));
          const cx = t.x + t.w / 2;
          const cy = t.y + t.h / 2;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          if (Math.abs(angle) > Math.PI * 0.5) ctx.scale(1, -1);
          // Pointed missile / homing thorn body
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.moveTo(t.w / 2, 0);
          ctx.lineTo(-t.w / 2 + 4, -t.h / 2);
          ctx.lineTo(-t.w / 2, -t.h / 2 + 4);
          ctx.lineTo(-t.w / 2, t.h / 2 - 4);
          ctx.lineTo(-t.w / 2 + 4, t.h / 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillRect(2, -3, 5, 3);
          // Flickering thruster flame
          if (!antiFlash) {
            ctx.fillStyle = Math.floor(this.time * 24) % 2 ? '#fde047' : '#fb923c';
            ctx.fillRect(-t.w / 2 - 8, -3, 8, 6);
          }
          ctx.restore();
          break;
        }
        case 'predictive_turret': {
          const cx = t.x + t.w / 2;
          const cy = t.y + t.h / 2;
          ctx.fillStyle = '#334155';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#64748b';
          ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t.angle || 0);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, -4, 18, 8);
          ctx.fillStyle = t.phase === 1 ? '#fde047' : '#94a3b8';
          ctx.fillRect(14, -3, 5, 6);
          ctx.restore();
          ctx.fillStyle = t.phase === 1 ? '#fde047' : '#ef4444';
          ctx.beginPath();
          ctx.arc(cx, cy, t.phase === 1 ? 8 : 6, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'proximity_seeker': {
          const cx = t.x + t.w * 0.5;
          const cy = t.y + t.h * 0.5;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t.angle || 0);
          ctx.fillStyle = t.phase === 2 ? '#e11d48' : t.phase === 1 ? '#f59e0b' : '#1e293b';
          ctx.beginPath();
          ctx.moveTo(t.w * 0.56, 0);
          ctx.lineTo(-t.w * 0.42, -t.h * 0.48);
          ctx.lineTo(-t.w * 0.22, 0);
          ctx.lineTo(-t.w * 0.42, t.h * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = t.phase === 0 ? '#38bdf8' : '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = t.phase === 0 ? '#38bdf8' : '#fde047';
          ctx.beginPath();
          ctx.arc(3, 0, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (t.phase === 1 || t.phase === 2) {
            ctx.save();
            ctx.strokeStyle = t.phase === 1 ? '#facc15' : '#f43f5e';
            ctx.lineWidth = 1.5;
            const b = t.w * 0.7;
            ctx.strokeRect(cx - b, cy - b, 5, 1); ctx.strokeRect(cx - b, cy - b, 1, 5);
            ctx.strokeRect(cx + b - 5, cy - b, 5, 1); ctx.strokeRect(cx + b - 1, cy - b, 1, 5);
            ctx.strokeRect(cx - b, cy + b - 1, 5, 1); ctx.strokeRect(cx - b, cy + b - 5, 1, 5);
            ctx.strokeRect(cx + b - 5, cy + b - 1, 5, 1); ctx.strokeRect(cx + b - 1, cy + b - 5, 1, 5);
            ctx.restore();
          }
          break;
        }
        case 'tracking_laser': {
          const cx = t.x + t.w * 0.5;
          const cy = t.y + t.h * 0.5;
          const ex = t.props._endX ?? cx;
          const ey = t.props._endY ?? cy;
          if (t.phase === 1) {
            ctx.save();
            ctx.strokeStyle = t.props._locked ? '#facc15' : 'rgba(248, 113, 113, 0.75)';
            ctx.lineWidth = t.props._locked ? 2.5 : 1.5;
            if (!t.props._locked) ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          } else if (t.phase === 2) {
            ctx.save();
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = t.phase === 2 ? '#f87171' : '#64748b';
          ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t.angle || 0);
          ctx.fillStyle = '#475569';
          ctx.fillRect(-4, -5, 22, 10);
          ctx.fillStyle = t.phase === 2 ? '#ffffff' : t.props._locked ? '#facc15' : '#f43f5e';
          ctx.fillRect(14, -3, 5, 6);
          ctx.restore();
          break;
        }
        case 'radar_spike_zone': {
          const spikeW = t.props.spikeW ?? 30;
          const spikeH = t.props.spikeH ?? 48;
          const tx = t.props._trackX ?? (t.x + t.w * 0.5);
          if (t.phase === 1) {
            const pct = Math.min(1, t.timer / Math.max(0.1, t.props.lockTime ?? 0.40));
            ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
            ctx.fillRect(tx - spikeW * 0.5, t.y + t.h - 10, spikeW, 10);
            ctx.fillStyle = pct > 0.72 ? '#ef4444' : '#facc15';
            ctx.fillRect(tx - spikeW * 0.5, t.y + t.h - 6, spikeW * pct, 6);
            ctx.strokeStyle = pct > 0.72 ? '#f87171' : '#facc15';
            ctx.beginPath();
            ctx.moveTo(tx, t.y + t.h - spikeH);
            ctx.lineTo(tx, t.y + t.h - 6);
            ctx.stroke();
          } else if (t.phase === 2) {
            this._drawSpikeSet(ctx, tx - spikeW * 0.5, t.y + t.h - spikeH, spikeW, spikeH, '#fecdd3', '#e11d48');
          }
          break;
        }
        case 'vortex_tracker': {
          const cx = t.x + t.w * 0.5;
          const cy = t.y + t.h * 0.5;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t.angle || 0);
          ctx.fillStyle = '#3b0764';
          ctx.beginPath();
          ctx.arc(0, 0, t.w * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI * 0.5);
            ctx.beginPath();
            ctx.arc(t.w * 0.16, 0, t.w * 0.24, 0, Math.PI * 0.9);
            ctx.stroke();
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'sawblade_track': {
          ctx.save();
          ctx.translate(t.x + t.w / 2, t.y + t.h / 2);
          ctx.rotate(t.angle);
          ctx.fillStyle = '#cbd5e1';
          for (let i = 0; i < 8; i++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-4, -t.w / 2, 8, 8);
          }
          ctx.beginPath(); ctx.arc(0, 0, t.w * 0.36, 0, Math.PI * 2); ctx.fillStyle = '#94a3b8'; ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fillStyle = '#ef4444'; ctx.fill();
          ctx.restore();
          break;
        }
        case 'laser_beam': {
          if(t.props.highWire){
            if(!t.lethal)break;
            ctx.fillStyle='#334155';
            for(const x of [t.x-6,t.x+t.w]) ctx.fillRect(x,t.y-5,6,t.h+10);
            ctx.fillStyle=t.lethal?'#ef4444':'#fbbf24';
            ctx.fillRect(t.x,t.y+(t.lethal?0:3),t.w,t.lethal?t.h:2);
            if(t.lethal){
              ctx.fillStyle='#fff1f2';
              ctx.fillRect(t.x,t.y+3,t.w,2);
            }
            break;
          }
          ctx.fillStyle = '#334155';
          ctx.fillRect(t.x, t.y - 10, t.w, 12);
          if (t.phase === 1 && !t.props.trip) {
            ctx.fillStyle = antiFlash ? 'rgba(248,113,113,0.4)' : 'rgba(248,113,113,0.6)';
            ctx.fillRect(t.x + t.w / 2 - 2, t.y, 4, t.h);
          } else if (t.phase === 2) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
            ctx.fillRect(t.x + 4, t.y, t.w - 8, t.h);
            ctx.fillStyle = '#fff';
            ctx.fillRect(t.x + 11, t.y, t.w - 22, t.h);
          }
          break;
        }
        case 'spring_launch_trap': {
          const bounce = t.timer > 0 ? 6 : 0;
          ctx.fillStyle = '#eab308';
          ctx.fillRect(t.x, t.y - bounce, t.w, 8);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(t.x + 6, t.y + 8 - bounce, t.w - 12, t.h - 8 + bounce);
          break;
        }
        case 'bouncing_orb': {
          ctx.beginPath();
          ctx.arc(t.x + t.w / 2, t.y + t.h / 2, t.w / 2, 0, Math.PI * 2);
          ctx.fillStyle = '#c084fc';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          break;
        }
        case 'rising_hazard': {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.9)';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(t.x, t.y, t.w, 6);
          break;
        }
        case 'lying_sign': {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(t.x + 14, t.y + 18, 6, 18);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(t.x, t.y, t.w, 20);
          ctx.strokeStyle = '#fef3c7';
          ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, 18);
          const msg = engine.lang === 'zh-TW' ? (t.props.textZh || '安全 →') : (t.props.textEn || 'SAFE →');
          const signFontPx = engine.isTouchDevice ? 13.5 : 11.5;
          const signH = engine.isTouchDevice ? 22 : 18;
          ctx.font = `bold ${signFontPx}px sans-serif`;
          const tw = ctx.measureText(msg).width + 14;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(t.x + t.w / 2 - tw / 2, t.y - signH - 6, tw, signH);
          ctx.fillStyle = '#fef08a';
          ctx.textAlign = 'center';
          ctx.fillText(msg, t.x + t.w / 2, t.y - signH * 0.5 - 2);
          ctx.textAlign = 'left';
          break;
        }
        case 'safe_looking_trap': {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(t.x + 12, t.y + 14, 4, 14);
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(t.x + 6, t.y + 4, 16, 12);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(t.x + 11, t.y + 7, 6, 6);
          break;
        }
        case 'patience_gate': {
          ctx.fillStyle = '#0d9488';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          const pct = Math.min(1, t.timer / (t.props.waitSec ?? 1.8));
          ctx.fillStyle = '#5eead4';
          ctx.fillRect(t.x + 4, t.y + t.h * (1 - pct), t.w - 8, t.h * pct);
          break;
        }
        case 'reverse_progress': {
          ctx.fillStyle = '#7c3aed';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#ddd6fe';
          ctx.fillRect(t.x + 6, t.y + 6, t.w - 12, t.h - 12);
          break;
        }
        case 'bait_switch': {
          ctx.fillStyle = '#334155';
          ctx.fillRect(t.x, t.y + 8, t.w, 10);
          ctx.fillStyle = t.triggered ? '#22c55e' : '#ef4444';
          ctx.fillRect(t.x + 4, t.triggered ? t.y + 6 : t.y, t.w - 8, 8);
          if (t.props.hold && !t.triggered) {
            ctx.fillStyle='#334155';
            ctx.fillRect(t.x,t.y-10,t.w,4);
            ctx.fillStyle='#facc15';
            ctx.fillRect(t.x,t.y-10,t.w*Math.min(1,t.timer/t.props.hold),4);
          }
          break;
        }
        case 'fake_checkpoint': {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(t.x + 4, t.y, 4, t.h);
          ctx.fillStyle = t.triggered ? '#ef4444' : '#facc15';
          ctx.fillRect(t.x + 8, t.y + 2, 18, 14);
          break;
        }
        case 'decoy_danger': {
          if(engine.pace>1){
            if(t.triggered&&this.settings.scares!==false)
              jammedTool(ctx,t.ox,t.oy+18,t.props.jamAge||0,1,this.settings.reduceMotion||antiFlash,engine.player);
            break;
          }
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#fff';
          ctx.fillRect(t.x + 8, t.y + 12, 8, 8);
          ctx.fillRect(t.x + t.w - 16, t.y + 12, 8, 8);
          break;
        }
        case 'attack_coin':
        case 'cursed_coin':
        case 'magnet_coin': {
          ctx.beginPath();
          ctx.arc(t.x + t.w / 2, t.y + t.h / 2, t.w / 2, 0, Math.PI * 2);
          ctx.fillStyle = t.type === 'cursed_coin' ? '#a855f7' : t.type === 'magnet_coin' ? '#3b82f6' : '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#713f12';
          ctx.stroke();
          if (t.type === 'attack_coin' && t.triggered) {
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(t.x + 5, t.y + 7, 4, 4);
            ctx.fillRect(t.x + 15, t.y + 7, 4, 4);
          }
          break;
        }
        case 'trap_crate': {
          const bumpY = t.props._bumpTimer > 0 ? -Math.sin((t.props._bumpTimer / 0.14) * Math.PI) * 7 : 0;
          ctx.fillStyle = t.triggered ? '#78716c' : '#f59e0b';
          ctx.fillRect(t.x, t.y + bumpY, t.w, t.h);
          ctx.strokeStyle = '#451a03';
          ctx.strokeRect(t.x + 1, t.y + bumpY + 1, t.w - 2, t.h - 2);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 16px monospace';
          ctx.fillText('?', t.x + 10, t.y + bumpY + 21);
          break;
        }
        case 'fake_key':
        case 'true_key':
        case 'flee_item': {
          const isFake = t.type === 'fake_key';
          ctx.fillStyle = isFake ? '#eab308' : '#facc15';
          ctx.fillRect(t.x + 4, t.y + 4, 10, 10);
          ctx.fillRect(t.x + 14, t.y + 8, 10, 4);
          ctx.fillRect(t.x + (isFake ? 17 : 20), t.y + 12, 3, 5);
          if (!isFake) {
            ctx.fillStyle = '#fef9c3';
            ctx.fillRect(t.x + 6, t.y + 6, 3, 3);
          }
          break;
        }
        case 'fake_invincible':
        case 'world_shift_item':
        case 'bomb_apple': {
          const cx = t.x + t.w / 2;
          const cy = t.y + t.h / 2;
          if (t.type === 'bomb_apple' && t.triggered) {
            const pct = 1 - Math.max(0, t.timer / 0.42);
            ctx.save();
            ctx.strokeStyle = antiFlash ? '#ef4444' : (Math.floor(this.time * 18) % 2 ? '#facc15' : '#ef4444');
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(cx, cy, 72, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, t.w * 0.75, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx - 2, t.y - 7, 4, 6);
            ctx.restore();
          }
          ctx.fillStyle =
            t.type === 'fake_invincible' ? '#fde047'
              : t.type === 'world_shift_item' ? '#22d3ee'
                : (t.triggered ? '#ef4444' : '#ec4899');
          ctx.beginPath();
          ctx.arc(cx, cy, t.w / 2, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'gravity_flip': {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#38bdf8';
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#e0f2fe';
          ctx.font = 'bold 14px monospace';
          ctx.fillText('⇅', t.x + t.w / 2 - 5, t.y + 20);
          break;
        }
        case 'ice_friction': {
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(t.x, t.y, t.w, 6);
          break;
        }
        case 'sticky_mud': {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(t.x, t.y, t.w, 6);
          break;
        }
        case 'size_shift':
        case 'camera_rotate':
        case 'shadow_split': {
          ctx.fillStyle = t.type === 'size_shift' ? 'rgba(244,114,182,0.35)' : t.type === 'camera_rotate' ? 'rgba(167,139,250,0.35)' : 'rgba(71,85,105,0.5)';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#fff';
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 14px monospace';
          ctx.fillText(t.type === 'size_shift' ? '⤢' : t.type === 'camera_rotate' ? '↻' : '👤', t.x + 8, t.y + 26);
          break;
        }
        case 'trap_exit':
        case 'fake_exit':
        case 'true_level_start': {
          this._drawExit(ctx, t, false, pal);
          break;
        }
        case 'fake_error_ui': {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(t.x, t.y, t.w, 14);
          ctx.strokeStyle = '#f8fafc';
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 10px monospace';
          ctx.fillText('GAME_ERR 404', t.x + 6, t.y + 11);
          ctx.fillStyle = '#fda4af';
          ctx.fillText('TRUST_FAIL', t.x + 8, t.y + 32);
          break;
        }
        case 'ui_platform': {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(t.x, t.y, t.w, t.h);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.strokeRect(t.x, t.y, t.w, t.h);
          ctx.lineWidth = 1;
          ctx.fillStyle = '#67e8f9';
          ctx.font = 'bold 11px monospace';
          ctx.fillText('STAGE TITLE', t.x + 12, t.y + 18);
          break;
        }
        case 'launch_floor': {
          const jx = t.phase === 1 ? (Math.random() - 0.5) * 4 : 0;
          this._drawDisguisedBlock(ctx, t, engine, pal, jx, t.phase >= 1);
          if (t.phase >= 1) {
            const nozzleCount = Math.max(2, Math.floor(t.w / 32));
            for (let i = 0; i < nozzleCount; i++) {
              const nx = t.x + jx + ((i + 0.5) * t.w) / nozzleCount;
              ctx.fillStyle = '#334155';
              ctx.fillRect(nx - 6, t.y + t.h - 2, 12, 8);
              ctx.strokeStyle = '#94a3b8';
              ctx.strokeRect(nx - 6, t.y + t.h - 2, 12, 8);
              if (t.phase === 1 || t.phase === 2) {
                const flH = t.phase === 2 ? (antiFlash ? 22 : 18 + Math.random() * 16) : 10;
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.moveTo(nx - 6, t.y + t.h + 6);
                ctx.lineTo(nx + 6, t.y + t.h + 6);
                ctx.lineTo(nx, t.y + t.h + 6 + flH);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.moveTo(nx - 3, t.y + t.h + 6);
                ctx.lineTo(nx + 3, t.y + t.h + 6);
                ctx.lineTo(nx, t.y + t.h + 6 + flH * 0.55);
                ctx.closePath();
                ctx.fill();
              }
            }
          }
          break;
        }
        case 'conveyor_betray': {
          if (t.phase === 0) {
            this._drawDisguisedBlock(ctx, t, engine, pal, 0, false);
          } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(t.x, t.y, t.w, t.h);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(t.x, t.y, t.w, 5);
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
            const dir = Math.sign(t.props.pushSpeed ?? -185) || -1;
            const shift = ((t.timer * 70 * dir) % 24 + 24) % 24;
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 14px monospace';
            const glyph = dir > 0 ? '»' : '«';
            for (let ax = t.x + shift - 12; ax < t.x + t.w - 8; ax += 24) {
              if (ax >= t.x + 4) ctx.fillText(glyph, ax, t.y + 22);
            }
            ctx.lineWidth = 1;
          }
          break;
        }
        case 'bumper_wall': {
          if (t.phase === 0) {
            this._drawDisguisedBlock(ctx, t, engine, pal, 0, false);
          } else {
            const hit = t.timer > 0;
            const pad = hit ? 2 : 0;
            ctx.fillStyle = hit ? '#f472b6' : '#831843';
            ctx.fillRect(t.x - pad, t.y - pad, t.w + pad * 2, t.h + pad * 2);
            ctx.strokeStyle = hit ? '#22d3ee' : '#f472b6';
            ctx.lineWidth = hit ? 3 : 2;
            ctx.strokeRect(t.x - pad, t.y - pad, t.w + pad * 2, t.h + pad * 2);
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('⚡', t.x + t.w * 0.5, t.y + t.h * 0.5 + 5);
            ctx.textAlign = 'left';
            ctx.lineWidth = 1;
          }
          break;
        }
        case 'falling_text': {
          const isZh = engine.lang === 'zh-TW';
          const txt = isZh ? (t.props.textZh || '前方安全 ↓') : (t.props.textEn || 'SAFE AHEAD ↓');
          const bob = t.phase === 0 ? Math.sin(this.time * 3 + t.ox) * 2.5 : 0;
          const jx = t.phase === 1 ? (Math.random() - 0.5) * 6 : 0;
          const jy = t.phase === 1 ? (Math.random() - 0.5) * 2 : 0;
          const rx = t.x + jx;
          const ry = t.y + bob + jy;
          if (t.phase === 2) {
            ctx.save();
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(rx, ry - 18, t.w, t.h);
            ctx.restore();
          }
          ctx.fillStyle = t.phase === 3 ? '#334155' : t.phase === 2 ? '#881337' : 'rgba(11, 15, 25, 0.88)';
          ctx.fillRect(rx, ry, t.w, t.h);
          ctx.strokeStyle = t.phase === 0 ? '#38bdf8' : t.phase === 3 ? '#94a3b8' : '#f43f5e';
          ctx.lineWidth = t.phase === 1 || t.phase === 2 ? 2.5 : 1.5;
          ctx.strokeRect(rx, ry, t.w, t.h);
          if (t.phase === 3) {
            ctx.strokeStyle = '#0f172a';
            ctx.beginPath();
            ctx.moveTo(rx + 18, ry); ctx.lineTo(rx + 26, ry + 14); ctx.lineTo(rx + 22, ry + t.h);
            ctx.moveTo(rx + t.w - 22, ry); ctx.lineTo(rx + t.w - 28, ry + 16);
            ctx.stroke();
          }
          ctx.fillStyle = t.phase === 0 ? '#bae6fd' : t.phase === 3 ? '#e2e8f0' : '#fecdd3';
          ctx.font = `bold ${engine.isTouchDevice ? 13 : 12}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(t.phase === 2 ? '!!!' : txt, rx + t.w * 0.5, ry + t.h * 0.5 + 4.5);
          ctx.textAlign = 'left';
          ctx.lineWidth = 1;
          break;
        }
        case 'mimic_cloud': {
          const angry = t.phase === 1 || t.phase === 2 || t.phase === 3;
          const jx = t.phase === 1 ? (Math.random() - 0.5) * 4 : 0;
          const cx = t.x + t.w * 0.5 + jx;
          const cy = t.y + t.h * 0.5;
          if (t.phase === 1 || t.phase === 2) {
            ctx.save();
            ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
            ctx.fillRect(t.x + 8, t.y + t.h, t.w - 16, Math.max(20, (t.props.dropDist ?? 170) - (t.y - t.oy)));
            ctx.restore();
          }
          ctx.fillStyle = angry ? '#3b0764' : '#f8fafc';
          ctx.beginPath();
          ctx.arc(cx - 14, cy + 4, 11, 0, Math.PI * 2);
          ctx.arc(cx, cy - 3, 14, 0, Math.PI * 2);
          ctx.arc(cx + 14, cy + 4, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(cx - 15, cy + 2, 30, 12);
          if (!angry) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(cx - 8, cy + 1, 3, 3);
            ctx.fillRect(cx + 5, cy + 1, 3, 3);
            ctx.fillStyle = '#fda4af';
            ctx.fillRect(cx - 12, cy + 5, 4, 2);
            ctx.fillRect(cx + 8, cy + 5, 4, 2);
          } else {
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(cx - 9, cy, 5, 4);
            ctx.fillRect(cx + 4, cy, 5, 4);
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(cx + 2, t.y + t.h - 2);
            ctx.lineTo(cx - 5, t.y + t.h + 8);
            ctx.lineTo(cx + 1, t.y + t.h + 8);
            ctx.lineTo(cx - 3, t.y + t.h + 18);
            ctx.lineTo(cx + 6, t.y + t.h + 6);
            ctx.lineTo(cx, t.y + t.h + 6);
            ctx.closePath();
            ctx.fill();
          }
          break;
        }
        case 'rebel_sign': {
          const jx = t.phase === 1 ? (Math.random() - 0.5) * 4 : 0;
          const sx = t.x + jx;
          const angry = t.phase >= 1;
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx + 14, t.y + 18, 6, 16);
          if (angry) {
            const kick = Math.sin(this.time * 24) * 5;
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx + 14, t.y + 30); ctx.lineTo(sx + 8 + kick, t.y + 38);
            ctx.moveTo(sx + 20, t.y + 30); ctx.lineTo(sx + 26 - kick, t.y + 38);
            ctx.stroke();
            ctx.lineWidth = 1;
          }
          ctx.fillStyle = angry ? '#b91c1c' : '#b45309';
          ctx.fillRect(sx, t.y, t.w, 20);
          ctx.strokeStyle = angry ? '#fde047' : '#fef3c7';
          ctx.strokeRect(sx + 1, t.y + 1, t.w - 2, 18);
          if (angry) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(sx + 7, t.y + 7, 5, 4);
            ctx.fillRect(sx + 22, t.y + 7, 5, 4);
          }
          const msg = angry
            ? (engine.lang === 'zh-TW' ? '騙你的!!' : 'GOTCHA!!')
            : (engine.lang === 'zh-TW' ? (t.props.textZh || '我只是路牌') : (t.props.textEn || 'JUST A SIGN'));
          const signFontPx = engine.isTouchDevice ? 13 : 11;
          const signH = engine.isTouchDevice ? 21 : 18;
          ctx.font = `bold ${signFontPx}px sans-serif`;
          const tw = ctx.measureText(msg).width + 14;
          ctx.fillStyle = angry ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(sx + t.w / 2 - tw / 2, t.y - signH - 6, tw, signH);
          ctx.fillStyle = angry ? '#fde047' : '#fef08a';
          ctx.textAlign = 'center';
          ctx.fillText(msg, sx + t.w / 2, t.y - signH * 0.5 - 2);
          ctx.textAlign = 'left';
          break;
        }
        case 'reverse_controls':
        case 'jump_mod':
        case 'time_warp':
        case 'input_delay_zone':
          // Rendered in _drawZones() pre-pass with animated borders & icons
          break;
        case 'flee_exit':
        case 'exit_to_start':
        case 'multi_fake_exit': {
          if (!t.triggered && t.phase === 0) {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
            ctx.fillRect(t.x, t.y, t.w, t.h);
          }
          break;
        }
        case 'last_second_trap': {
          if (t.triggered) {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(t.x, t.y, t.w, t.h);
            ctx.setLineDash([]);
          }
          break;
        }
        case 'fake_victory':
        case 'fake_death_screen': {
          if (!t.triggered) {
            ctx.fillStyle = t.type === 'fake_victory' ? 'rgba(52, 211, 153, 0.10)' : 'rgba(239, 68, 68, 0.10)';
            ctx.fillRect(t.x, t.y, t.w, t.h);
          }
          break;
        }
      }
    }
  }

  _drawPipo(ctx, x, y, facing, gravDir, frameName, scale, sx, sy, spin, isShadow) {
    const spans = PIPO_SPANS[frameName] || PIPO_SPANS.idle;
    const pxSize = 2 * scale;
    const w = 12 * pxSize;
    const h = 12 * pxSize;
    const pxH = Math.ceil(pxSize);
    ctx.save();
    ctx.translate(Math.floor(x + w / 2), Math.floor(y + h / 2));
    if (spin) ctx.rotate(spin);
    ctx.scale(facing * sx, gravDir * sy);
    for (let i = 0; i < spans.length; i++) {
      const sp = spans[i];
      ctx.fillStyle =
        isShadow === 'ghost' ? '#22d3ee'
          : typeof isShadow === 'string' && isShadow.startsWith('#')
            ? (sp.ch === 'E' || sp.ch === 'D' ? (PIPO_COLORS[sp.ch] || '#0f172a') : isShadow)
            : isShadow ? '#0f172a' : (PIPO_COLORS[sp.ch] || '#fff');
      ctx.fillRect(-w / 2 + sp.c * pxSize, -h / 2 + sp.r * pxSize, Math.ceil(sp.len * pxSize), pxH);
    }
    ctx.restore();
  }
}
