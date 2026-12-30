// Each pair uses the local encounter as its front jaw. The rear one has
// its own clock: baiting the front, braking or bouncing on the entry seam
// must not disarm it. No wall timers or aiming at the player's location.
const PINCERS=Symbol('pincers');
function pincer(x,end,floor,delay,style,front){
  return {x,end,floor,delay,style,front,dir:Math.sign(end-x)};
}
function storyPincers(lv){
  // Use an actual landing strip, not an arbitrary rectangle over a chasm.
  if(lv.id==='1-1')return [pincer(492,648,450,3.25,0,'t4')];
  const dir=lv.exit.x<lv.spawn.x?-1:1;
  const pairs=[];
  for(const t of lv.traps){
    if(!['hidden_spike','falling_spike','drop_ceiling','jump_triggered_spike','laser_beam'].includes(t.type))continue;
    if(t.props?.range===0||t.type==='laser_beam'&&!t.props?.highWire)continue;
    const center=t.x+t.w/2;
    if((center-lv.spawn.x)*dir<244||(lv.exit.x-center)*dir<68)continue;
    if(pairs.some(z=>Math.abs(center-z.end)<360))continue;
    const col=Math.floor((center-dir*61)/30);
    const row=lv.tiles.findIndex((line,j)=>j>2&&line[col]===1&&
      !lv.tiles[j-1][col]&&!lv.tiles[j-2][col]&&
      [-2,-1,1,2].every(o=>line[col+o]===1&&!lv.tiles[j-1][col+o]));
    if(row<0||Math.abs(t.y+t.h-row*30)>105&&t.type!=='falling_spike'&&t.type!=='drop_ceiling')continue;
    const style=(lv.chapter+lv.index+pairs.length)%3;
    pairs.push(pincer(center-dir*135,center+dir*47,row*30,2.7+style*.36,style,t.id));
  }
  return pairs;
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
