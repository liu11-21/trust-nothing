// Six short survival arenas. Red lanes are locked at telegraph time.
const WARDENS = [
  ['偽門衛','Gatekeeper','#fb7185',['mark','mark','floor','mark','row']],
  ['林中雙影','Twins','#34d399',['mirror','floor','mirror','mirror','mark','mirror']],
  ['鑄鐵法官','Foundry','#fbbf24',['floor','row','mark','row','floor','predict']],
  ['極光織者','Aurora','#67e8f9',['row','mirror','floor','row','floor','mirror','floor']],
  ['折光稜鏡','Prism','#c4b5fd',['mirror','row','predict','mirror','predict','row','floor']],
  ['最後的旁白','Last Voice','#f472b6',['mark','mirror','floor','row','predict','floor','mirror','predict','row']]
];
function bossStage(index) {
  const [nameZh,nameEn] = WARDENS[index];
  const lv = makeLevel({
    id: 'B'+(index+1), chapter: index+1, index: 1, nameZh, nameEn,
    hintZh:'紅區發亮前離開，整排亮起就跳。撐過所有攻擊再進右邊的門。',
    hintEn:'Leave red lanes before they fire. Jump the floor pulse, then exit right.',
    width: 24, height: 16, tiles: buildArena(24,16,13),
    spawn:{x:342,y:330},exit:{x:626,y:342,w:36,h:48}
  });
  lv.warden = index;
  return scoreGambit(lv);
}
function bossZones(type,x,vx,round) {
  const lane = (cx,w=84) => ({x:cx-w/2,y:30,w,h:360});
  if (type==='floor') return [{x:30,y:351,w:660,h:39}];
  if (type==='row') return [0,1,2,3].map(i=>lane(65+180*i+(round%2)*65,72));
  if (type==='mirror') return [lane(x),lane(720-x)];
  if (type==='predict') return [lane(x,64),lane(Math.max(60,Math.min(660,x+vx*0.68)),72)];
  return [lane(x,110)];
}
function tickBoss(g) {
  const b = g.boss;
  if (!b || !g.exitLocked) return;
  const moves = WARDENS[g.level.warden][3];
  if (g.elapsed < b.next) return;
  if (!b.zones.length) {
    const h = g.getPlayerHitbox();
    b.zones = bossZones(moves[b.round], h.x+h.w/2, g.player.vx, b.round);
    b.fire = g.elapsed + 1.1 - g.level.warden*0.06;
    g.emitSfx('countdown');
  }
  if (g.elapsed < b.fire) return;
  if (g.elapsed < b.fire + 0.14) {
    if (b.zones.some(z=>rectsOverlap(g.getPlayerHitbox(),z))) g.killPlayer('warden');
    return;
  }
  b.zones = [];
  b.next = g.elapsed + (moves[b.round]==='floor'?.46:.34);
  if (++b.round === moves.length) {
    g.exitLocked = false;
    g.emitSfx('switch');
    g.narrator?.sayCustom('好啦，右邊的門是真的。','Fine. The door on the right is real.');
  }
}
function drawWarden(ctx,g,reduced) {
  const b = g.boss, def=WARDENS[g.level.warden];
  if (!b || !g.exitLocked) return;
  const left = Math.max(0,b.fire-g.elapsed);
  ctx.save();
  for(const z of b.zones) {
    ctx.fillStyle = left ? 'rgba(127, 29, 29,.36)' : 'rgba(220,38,38,.85)';
    ctx.fillRect(z.x,z.y,z.w,z.h);
    ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth=2;ctx.strokeRect(z.x,z.y,z.w,z.h);
    const ratio = Math.min(1,left/(1.1-g.level.warden*0.06));
    ctx.fillStyle='#ffedd5';ctx.fillRect(z.x+z.w*(1-ratio)*0.5,z.y+z.h-6,z.w*ratio,5);
    ctx.font='bold 18px monospace';ctx.textAlign='center';ctx.fillText('!',z.x+z.w/2,z.y+z.h-13);
  }
  const x = Math.max(110,Math.min(610,g.player.x+10));
  ctx.translate(x,218+(reduced?0:Math.sin(g.elapsed*3)*5));
  ctx.fillStyle='#19152b';ctx.fillRect(-34,-20,68,40);ctx.fillRect(-26,-27,52,54);
  ctx.fillStyle=def[2];ctx.fillRect(-28,-14,56,28);
  for (let i=0;i<=g.level.warden;i++) ctx.fillRect(-g.level.warden*5+10*i-3,-33,6,9);
  ctx.fillStyle='#161528';ctx.fillRect(-19,-8,38,16);
  ctx.fillStyle='#fff';ctx.fillRect(-5,-6,10,12);
  for(let i=0;i<def[3].length;i++) {
    ctx.fillStyle=i<b.round?'#334155':def[2];ctx.fillRect(i*12-def[3].length*6,32,10,5);
  }
  ctx.restore();
}
