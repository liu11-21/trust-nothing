// Seconds on the simulation clock, relative to a single release (not the
// preceding target). Ties preserve the order in the author's array.
const RELAY_ACTIONS=['onJump','onRetreat','onStop','onRush'];
function dominoEdges(value){
  if(typeof value==='string')return value?[{target:value,delay:0}]:[];
  if(!Array.isArray(value))return [];
  return value.slice(0,3).filter(e=>typeof e?.target==='string'&&e.target&&
    Number.isFinite(e.delay)&&e.delay>=0&&e.delay<=10).map(e=>({target:e.target,delay:e.delay}));
}
function dispatchDomino(engine,id){
  engine.chainCount++;
  if(engine.chainCount===2)engine.emitNarrator('domino');
  engine.fireTarget(id);
}
function tickDomino(engine,dt){
  engine.dominoTime+=dt;
  const queue=engine.dominoQueue;
  if(!queue.length)return;
  // Drain before updating any trap, including targets earlier in the array.
  while(queue.length&&queue[0].due<=engine.dominoTime+1e-8){
    dispatchDomino(engine,queue.shift().target);
  }
}
function relayDecision(t,g,input,dt){
  const p=t.props,b=g.player;
  if(!t.router)return;
  const dx=b.x-t.startX;
  const stopped=!input.left&&!input.right&&!input.jumpPressed&&b.onGround&&Math.abs(b.vx)<12;
  t.hesitation=stopped?t.hesitation+dt:0;
  // First committed response wins. A single frame of forward input when
  // crossing a sensor is not a rush; allow time to brake or change direction.
  if(input.jumpPressed)return 'onJump';
  if(input.left&&!input.right)return 'onRetreat';
  if(t.hesitation>.35+1e-8)return 'onStop';
  if(input.right&&!input.left&&dx>=(p.rushDistance||72)&&b.vx>135)return 'onRush';
}
function retryCounter(g,t,input){
  if(!t.counterReady||!input.jumpPressed)return;
  const cfg=t.onRetryCounter,px=g.player.x+10;
  if(Math.abs(px-(cfg.tripX??cfg.x??(t.ox+t.w/2)))>(cfg.range??80)||
      Math.abs(g.player.y+13-(cfg.y??t.oy))>115)return;
  t.counterReady=false;
  if(cfg.target)g.fireTarget(cfg.target);
  else if(t.type==='chain_spike')triggerTrap(t,g);
}
// The trap's x is the front edge of its strike. A fixed shot misses a player
// who backs away after crossing the outer ring. No tracking or teleporting.
function tickBait(t,g,dt){
  const p=t.props,b=p.baitWindow,px=g.player.x+10;
  const floor=b.floor??(t.oy+t.h),d=t.ox-px;
  const outer=b.outer??72,inner=b.inner??24;
  if(t.phase===3){
    t.timer=Math.max(0,t.timer-dt);
    if(!t.timer){
      t.phase=0;t.triggered=false;t.x=t.ox;t.y=t.oy;t.baited=false;
    }
    return;
  }
  if(!t.phase){
    if(d>outer||d< -t.w-12||Math.abs(g.player.y+26-floor)>135)return;
    t.phase=1;t.timer=0;t.triggered=true;t.baited=false;
    fireChain(t,g);
  }
  t.timer+=dt;
  if(t.phase===1){
    if(d>outer+12)t.baited=true;
    if(d>inner&&t.timer<(b.fuse??.32))return;
    t.phase=2;t.timer=0;t.visible=true;t.lethal=true;
    g.emitSfx(t.type==='offscreen_missile'?'laser':t.type==='drop_ceiling'?'crumble':'spike');
  }
  const missile=t.type==='offscreen_missile';
  const u=Math.min(1,t.timer/(missile?.42:.24));
  if(missile){
    t.x=t.ox+112-192*u;t.y=floor-t.h;
  }else{
    t.x=t.ox-80;
    t.y=t.oy+(floor-t.h-t.oy)*u;
  }
  if(t.timer+1e-8>=(missile?.48:.59)){
    t.phase=3;t.timer=Math.max(.5,p.reload??1.7);
    if(p.reload===0)t.active=false;
    t.lethal=false;t.visible=false;t.x=t.ox;t.y=t.oy;
  }
}
