// Each pair uses the local encounter as its front jaw. The rear one has
// its own clock: baiting the front, braking or bouncing on the entry seam
// must not disarm it. No wall timers or aiming at the player's location.
const PINCERS=Symbol('pincers');
function pincer(x,end,floor,delay,style,front){
  return {x,end,floor,delay,style,front,dir:Math.sign(end-x)};
}
function storyPincers(lv){
  // Never infer a pursuit from a trap type. A solved door, a deliberate wait
  // and the second leg of a return route need different escape margins.
  switch(lv.id){
    case '1-1':return [pincer(492,648,450,3.25,0,'t4')];
    case '1-7':return [pincer(823,986,450,3.36,1,'hs1')];
    case '1-8':return [pincer(801,975,450,3.54,2,'fs_18')];
    case '2-2':return [pincer(510,692,510,3.19,1,'jt_22')];
    case '2-4':return [pincer(469,660,330,2.93,0,'fs_24')];
    case '2-6':return [pincer(1185,1367,270,3.71,2,'wire1230')];
    case '2-8':return [pincer(572,748,390,3.13,0,'fs_28')];
    case '3-1':return [pincer(428,613,450,2.82,1,'fs_31')];
    case '3-2':return [pincer(225,407,480,3.52,2,'dc1'),pincer(787,975,480,2.88,0,'hs_32')];
    case '3-5':return [pincer(587,746,300,3.28,1,'hs1')];
    case '3-8':return [pincer(1005,1187,510,2.75,2,'overhead')];
    case '4-1':return [pincer(208,390,450,3.11,1,'fs1')];
    case '4-2':return [pincer(538,720,510,3.87,0,'fs_42')];
    case '5-4':return [pincer(463,647,450,3.26,2,'hs1')];
    case '6-5':return [pincer(598,780,450,3.03,2,'fs_65')];
    case '6-7':return [pincer(810,992,450,2.67,1,'overhead')];
    case '6-9':return [pincer(750,932,510,3.16,0,'overhead')];
    default:return [];
  }
}
function passagePincers(rooms){
  return rooms.filter(r=>'KSPWRBCHDGEQOZ!'.includes(r.kind)).map(r=>{
    // Presses must leave a real opening before the back jaw arrives.
    const last=r.echo?r.echo+1.36:r.canopy||({P:1.89,W:2.09,R:1.96,B:2.18,C:2.29,Q:r.late?2.74:2,G:2.47}[r.kind]||0);
    const delay=r.kind==='!'?2.12+r.flare:Math.max(2.3+r.flare*4,last/r.rate+1.04+r.flare);
    return pincer(r.x,r.end-20,r.y,delay,(r.trick+r.mask+r.n)%3,r.n);
  });
}
function pincerShape(z){
  if(!z.fired)return null;
  // Saw rolls evenly, teeth travel in short waves, cinder accelerates.
  const u=z.style===0?z.flight*261:z.style===1?
    z.flight*213+11*Math.sin(z.flight*16):160*z.flight+113*z.flight*z.flight;
  if(u>Math.abs(z.end-z.x)+92)return null;
  const x=z.x+z.dir*(u-80);
  return {x:x-15,y:z.floor-30,w:30,h:30,style:z.style};
}
function stepPincers(g,dt){
  const cx=g.player.x+10;
  for(const z of g.pincers){
    const d=(cx-z.x)*z.dir;
    if(d< -54||d>Math.abs(z.end-z.x)){
      z.age=0;z.flight=0;z.fired=false;z.furthest=0;
      continue;
    }
    if(!z.age&&d<0)continue;
    z.age+=dt;z.furthest=Math.max(z.furthest,d);
    if(!z.fired){
      // The campaign includes mandatory reversals such as the runaway exit.
      const retreat=g.mid&&z.furthest>110&&z.furthest-d>72;
      if(!retreat&&z.age<z.delay)continue;
      z.fired=true;z.flight=0;g.emitSfx('spike');g.chainCount++;
    }
    z.flight+=dt;
    const b=pincerShape(z);
    if(!b)continue;
    const hb=g.getPlayerHitbox();
    if(rectsOverlap(hb,{x:b.x+4,y:b.y+5,w:22,h:25})){
      g.killPlayer('spike');return;
    }
  }
}
function drawPincers(ctx,g,quiet){
  for(const z of g.pincers){
    const b=pincerShape(z);
    if(!b)continue;
    const {x,y,style}=b;
    if(style===1){kilnSpike(ctx,{x,y:y+30,w:30,h:30});continue;}
    ctx.save();ctx.translate(x+15,y+15);
    if(style===0&&!quiet)ctx.rotate(z.flight*8*z.dir);
    ctx.fillStyle='#26192f';ctx.fillRect(-12,-12,24,24);
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI/2);
      ctx.fillStyle=style===2?'#e55233':'#fbead0';ctx.fillRect(-9,-15,15,7);
    }
    ctx.fillStyle=style===2?'#ffbf3a':'#db3340';ctx.fillRect(-6,-6,12,12);
    ctx.restore();
  }
}
