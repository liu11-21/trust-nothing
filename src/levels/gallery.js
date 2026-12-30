// A real second deck in the same world, not a second scene. Each line gives
// the top, its right edge, and the order of the mechanisms on that deck.
// j = seized carriage; k = same false start, then a kick; c = overhead cut;
// t = hinged tile; g = real opening; d = false doorway; r = return ratchet;
// w = rolling wheel; p = pressure transfer down to the first floor.
const GALLERIES={
  '2-1':[219,933,'j230 k378 r606 g704 c887'],
  '2-4':[250,926,'c235 t377 j520 w713 p860'],
  '3-7':[235,929,'j223 r397 c540 k710 d872'],
  '3-8':[246,1080,'r247 g378 j559 c715 w908 p1030'],
  '4-1':[225,984,'j245 c455 k614 t805 d924'],
  '4-2':[204,915,'r245 k407 j600 g801'],
  '5-2':[268,851,'j231 j381 k543 c736 p817'],
  '5-5':[258,1034,'r244 t394 w589 j780 k911'],
  '5-6':[192,862,'c245 j411 g560 w764'],
  '6-1':[199,941,'d248 c425 p590 t713 k865'],
  '6-2':[190,863,'r207 w356 c546 j665 k762'],
  '6-3':[218,1020,'j237 k390 t567 d755 w897'],
  '6-7':[232,1031,'c242 k391 j525 p633 g802 d959'],
  'X1-1':[213,599,'j197 w340 r517'],
  'X1-3':[242,707,'r254 c357 k551'],
  'X3-1':[219,590,'j208 c321 k463'],
  'X3-2':[210,710,'c230 g365 r537 d633'],
  'X5-1':[220,820,'t218 j380 k542 c730'],
  'NET-G1':[195,990,'j256 w411 r580 k758 c932'],
  'NET-C1':[205,784,'c220 r352 j506 k659'],
  'NET-F1':[231,665,'j198 g355 c562'],
  'NET-T1':[210,848,'r201 c328 j476 w602 k766'],
  'NET-D1':[225,845,'c208 k362 t502 j648 d760'],
  'M1-1':[310,1095,'j227 k356 c547 r678 t778 w973'],
  'M2-4':[301,1330,'c229 j370 r498 w656 t803 d969 k1169'],
  'M3-4':[290,1340,'j198 w342 t531 c738 k906 g1134'],
  'L1-1':[264,1075,'r235 j425 g577 k825 c1010'],
  'L1-2':[285,1260,'j225 c380 r505 k663 d850 w992'],
  'L3-2':[284,1510,'j210 t393 w610 r770 c897 p1020 g1190 k1413']
};
const hasGallery=id=>Object.hasOwn(GALLERIES,id);
const galleryBadge=id=>hasGallery(id)?' · 2F':'';
function makeGallery(l){
  if(!l[GAMBIT]||!hasGallery(l.id))return null;
  const [y,end,score]=GALLERIES[l.id];
  const floor=l.tiles.findIndex((r,i)=>i*30>l.spawn.y&&r[1]===1)*30;
  const slots=score.split(' ').map(q=>({type:q[0],x:+q.slice(1),age:-1,live:false}));
  return {y,end,floor,slots,launched:false,rising:false,visited:false,up:false};
}
function deckAt(d,x){
  if(x<30||x>d.end)return false;
  for(const s of d.slots){
    if(s.type==='g'&&Math.abs(x-s.x)<33)return false;
    if(s.type==='t'&&s.age>.16&&s.age<1.72&&Math.abs(x-s.x)<29)return false;
  }
  return true;
}
function deckLand(g,oldFoot){
  const d=g.gallery,p=g.player;
  if(!d||g.gravityDir!==1||p.vy<0||oldFoot>d.y+.01||p.y+p.h<d.y||!deckAt(d,p.x+10))return;
  if(!d.up)g.emitSfx('land');
  p.y=d.y-p.h;p.vy=0;p.onGround=true;d.visited=d.up=true;
}
function stepGallery(g,dt,input){
  const d=g.gallery,p=g.player,cx=p.x+10;
  if(cx<=54&&input.left&&!input.right&&p.onGround&&Math.abs(p.y+p.h-d.floor)<6){
    d.launched=d.rising=true;
    p.vy=-Math.sqrt(2640*(d.floor-d.y+32));p.onGround=false;
    p.coyoteTimer=p.jumpBufferTimer=0;g.emitSfx('spring');
  }
  if(p.vy>=0)d.rising=false;
  if(p.y+p.h>d.y+4)d.up=false;
  for(const s of d.slots){
    const dist=s.x-cx,k=s.type;
    if(k==='g')continue;
    if(s.age<0){
      if(!d.visited||p.y+p.h>d.y+10||dist>132||dist< -53)continue;
      if(k==='t'&&(!p.onGround||Math.abs(dist)>32))continue;
      if(k==='p'&&(!p.onGround||Math.abs(dist)>27))continue;
      s.age=0;g.emitSfx(k==='t'?'crumble':'switch');
      if(k==='p'||k==='d'){
        // The upper footplate reloads the next lower trap, never a remote
        // player's instance. Falling off early exposes that landing.
        const head=g.heads.find(a=>a.x>=s.x-32&&a.x<d.end+160)||
          (k==='p'?g.heads.reduce((a,b)=>Math.abs(a.x-s.x)<Math.abs(b.x-s.x)?a:b):null);
        if(head){
          head.link=k==='p'?'air':'rush';head.armed=head.spent=head.live=false;head.age=-1;
          g.chainCount++;s.target=head.x;s.targetY=head.y;
        }
        if(k==='d')g.emitSfx('fake_clear');
      }
    }
    s.age+=dt;
    if(dist< -30)s.crossed=true;
    if(k==='r'&&s.crossed&&dist> -65&&p.vx< -20&&!s.returned)s.returned=s.age;
    if(k==='k'&&!s.latch&&(dist<62||s.age>.57))s.latch=s.age;
    const was=s.live;
    s.live=false;
    if(k==='c'&&Math.abs(dist)<91&&s.age<1.72){
      s.box={x:s.x-27,y:d.y-114,w:54,h:67};s.live=true;
    }else if(k==='w'&&s.age>.21&&s.age<.98){
      s.box={x:s.x+25-112*(s.age-.21),y:d.y-29,w:28,h:28};s.live=true;
    }else if(k==='k'&&s.latch&&s.age-s.latch<.68){
      s.box={x:s.x-17,y:d.y-29,w:34,h:29};s.live=true;
    }else if(k==='r'&&s.returned&&s.age-s.returned<.65){
      s.box={x:s.x-26,y:d.y-37,w:52,h:37};s.live=true;
    }
    if(s.live){
      if(!was){g.emitSfx('spike');g.chainCount++;}
      const h=g.getPlayerHitbox();
      if(rectsOverlap(s.box,{x:h.x+3,y:h.y+3,w:h.w-6,h:h.h-6})){g.killPlayer(k==='c'?'crush':'spike');return;}
    }
    if(Math.abs(dist)>208&&s.age>1.8){s.age=-1;s.crossed=s.returned=s.latch=false;}
  }
}

// The face a player sees first is the same brass motor on both versions.
// No teeth or cutting edge until the real hitbox exists.
function brassMotor(c,x,y,t,open,quiet){
  const q=quiet?0:Math.max(0,Math.min(1,t/.09,(.24-t)/.12));
  c.save();c.translate(Math.round(x),Math.round(y));
  const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h);};
  box(-19,-4,38,7,'#281b2a');box(-17,-3,34,3,'#faaf49');
  if(!open){
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.translate(17,0);c.rotate(q*1.06);
      box(-17,-6,18,6,'#341c30');box(-15,-5,14,3,'#fb9f41');c.restore();
    }
    if(q>.55){box(0,-18,3,5,'#ffbe5a');box(-6,-14,3,3,'#fff4b4');}
  }
  c.restore();
}
function drawGallery(c,g,settings){
  const d=g.gallery,p=g.player,y=d.y,ink='#221832',gold='#ffbe55',light='#fff1bc',teal='#70f2d2';
  const quiet=settings.reduceMotion||settings.antiFlash;
  const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(Math.round(x),Math.round(y),w,h);};
  const text=(s,x,b,color)=>{c.fillStyle=color;c.fillText(s,x,b);};
  c.save();c.textAlign='center';c.font='bold 13px monospace';
  // Slatted wood and riveted supports indicate a pass-through ledge.
  for(let a=30;a<d.end;a+=15){
    if(!deckAt(d,a+7))continue;
    const w=Math.min(15,d.end-a);
    box(a,y,w,15,ink);box(a,y,w,3,teal);
    box(a+1,y+4,w-1,7,'#96523e');box(a+1,y+4,w-1,2,'#f89251');
    if(a%60===30){
      box(a+2,y+10,10,10,ink);box(a+4,y+11,6,6,'#cc7740');box(a+5,y+11,3,3,gold);
    }
  }
  if(p.x<240){
    box(30,d.floor-9,36,9,ink);box(31,d.floor-9,34,4,gold);box(35,d.floor-5,25,3,'#ed5947');
    for(let i=0;i<3;i++){
      const h=d.floor-52-i*20;box(43,h,9,3,gold);box(39,h+3,5,3,gold);box(51,h+3,5,3,gold);
    }
    box(32,y+27,55,22,ink);text('↑ 2F',59,y+43,teal);
    if(!d.launched&&p.y>y+100){
      const zh=g.lang!=='en';
      box(63,d.floor-78,zh?129:171,24,ink);
      text(zh?'← 左踩彈板上樓':'← Spring to 2F',zh?127:148,d.floor-61,light);
    }
  }
  for(const s of d.slots){
    const k=s.type,x=s.x,b=s.box;
    if(k==='g')continue;
    if(s.target&&s.age>=0&&s.age<.48){
      const u=quiet?1:s.age/.48;
      box(x-2,y+16,4,Math.max(0,(s.targetY-y-16)*u),ink);
      if(u>.5)box(Math.min(x,s.target),s.targetY,Math.abs(s.target-x),3,gold);
      box(x-4,y+16+(s.targetY-y-16)*u,8,6,gold);
    }
    if(k==='d'){
      const fall=s.age<0?0:Math.min(1,s.age/.31);
      if(fall>=1||quiet&&fall>0)continue;
      const f=y-54-65*fall*fall;
      box(x-21,f,42,54,ink);box(x-17,f+4,34,49,teal);box(x-14,f+8,28,45,'#205158');
      box(x+5,f+30,5,6,light);box(x-22,f-18,44,17,ink);text('EXIT',x,f-5,light);continue;
    }
    if(k==='t'){
      if(deckAt(d,x)){box(x-29,y,58,3,gold);box(x-4,y+3,8,5,ink);}
      else if(!quiet&&s.age<.55)for(let j=-1;j<=1;j++)box(x+20*j-8,y+(s.age-.16)**2*520,16,10,'#cc6941');
      continue;
    }
    if(k==='p'){
      box(x-19,y-4,38,6,ink);box(x-16,y-4,32,3,s.age<0?gold:'#ff5160');
      box(x-3,y+4,6,14,ink);box(x-5,y+12,10,4,gold);continue;
    }
    brassMotor(c,x,y,s.age,s.live,quiet);
    if(!s.live)continue;
    if(k==='c'){
      box(b.x,b.y,b.w,b.h,ink);box(b.x+3,b.y+3,b.w-6,b.h-10,'#c34a38');
      for(let j=0;j<4;j++)box(b.x+5+12*j,b.y+b.h-20,7,14,gold);
      box(b.x+2,b.y+b.h-5,b.w-4,4,light);
    }else if(k==='w'){
      c.save();c.translate(b.x+14,b.y+14);if(!quiet)c.rotate(s.age*13);
      for(let i=0;i<4;i++){c.rotate(Math.PI/2);box(-6,-16,12,17,ink);box(-4,-14,8,12,'#ff4641');box(-4,-14,7,4,light);}
      box(-4,-4,8,8,gold);c.restore();
    }else{
      box(b.x,b.y+9,b.w,b.h-9,ink);box(b.x+2,b.y+12,b.w-4,b.h-14,'#c34139');
      for(let j=0;j<3;j++){
        const a=b.x+j*b.w/3;
        c.beginPath();c.moveTo(a,b.y+14);c.lineTo(a+b.w/6,b.y);c.lineTo(a+b.w/3,b.y+14);c.fillStyle=light;c.fill();
      }
    }
  }
  c.restore();
}

// A second socket shares the first one's drive belt. The casing collapses
// harmlessly on approach. Whether it really bites depends on the partner
// mechanism and the player's actions after the first pass.
function fitClutches(l,heads){
  if(!heads.length||l.rift||l[KILN])return [];
  const out=[];
  for(const [i,h] of heads.entries()){
    if(!h.feint&&i!==heads.length-1)continue;
    // Leave the forced reversal in 6-4 clear. Other tight landings and
    // mandatory turnarounds have an explicit offset from the driving head.
    if(l.id==='6-4'&&h.x===330)continue;
    const lead={'4-8:615':-30,'4-8:1035':45,'6-5:660':75,'6-10:1170':-165,
      'X1-7:825':51,'NET-C2:1215':92,'X5-9:1140':-155,
      'L2-2:13830':-170,'X4-2:405':61}[l.id+':'+h.x];
    for(const shift of [lead,-54,-82,-36,51,82,-112,-146,-185]){
      if(!shift)continue;
      const x=h.x+shift,j=Math.floor(x/30);
      if(x<145||Math.abs(x-l.exit.x)<64||out.some(s=>Math.abs(x-s.x)<130))continue;
      if(l[MIDWAY]?.stops.some(p=>Math.abs(x-p.x)<160))continue;
      const col=l.tiles.findIndex((r,k)=>k>2&&r[j]===1&&l.tiles[k-1][j]===0&&
        Math.abs(k*30-h.y)<149&&[x-14,x+14].every(px=>r[Math.floor(px/30)]===1));
      if(col<0)continue;
      const y=col*30;
      out.push({x,y,i,kind:h.kind,age:-1,travel:0,spent:false,live:false});
      break;
    }
  }
  return out;
}
function clutchStep(g,dt){
  const p=g.player,cx=p.x+10,foot=p.y+p.h;
  for(const s of g.clutches){
    const dx=cx-s.x,h=g.heads[s.i];
    if(s.spent){
      if(Math.abs(dx)>246)Object.assign(s,{age:-1,spent:false,live:false,travel:0,trip:0,stood:0,air:false});
      continue;
    }
    if(s.age<0){
      if(Math.abs(dx)>110||Math.abs(foot-s.y)>126)continue;
      s.dir=dx>0?-1:1;s.age=0;
      if(g.narrator?.settings?.scares!==false)g.emitSfx('switch');
    }
    s.age+=dt;
    const d=dx*s.dir;
    s.travel=Math.max(d,s.travel);
    const near=Math.abs(foot-s.y)<35;
    const returned=s.travel>64&&d<47&&p.vx*s.dir< -28;
    const landed=s.air&&p.onGround&&near&&Math.abs(dx)<30;
    s.air=!p.onGround;
    s.stood=near&&p.onGround&&Math.abs(dx)<24&&Math.abs(p.vx)<22?(s.stood||0)+dt:0;
    if(!s.trip&&s.age>.27){
      const fooled=h.passed||h.spent;
      const spring=s.kind==='f'&&s.stood>.69;
      const heel=s.kind==='h'&&landed&&s.travel>35;
      const turn=returned&&(s.kind!=='s'||fooled);
      const replay=s.kind==='b'&&fooled&&s.travel>40&&d<24&&near;
      const chase=s.kind==='r'&&fooled&&d>52&&d<115&&near;
      if(spring||heel||turn||replay||chase){
        s.trip=s.age;s.roll=chase;s.reason=spring?'pause':heel?'heel':turn?'turn':replay?'repeat':'roll';
        g.chainCount++;g.emitSfx('crumble');
      }
    }
    if(!s.trip)continue;
    const u=s.age-s.trip-(s.reason==='pause'?.18:.08);
    if(u<0)continue;
    if(u>.76){s.spent=true;s.live=false;continue;}
    if(!s.live)g.emitSfx('spike');
    s.live=true;
    s.cx=s.x+(s.roll?s.dir*146*u:0);
    const b=g.getPlayerHitbox();
    if(rectsOverlap({x:b.x+3,y:b.y+3,w:b.w-6,h:b.h-6},{x:s.cx-14,y:s.y-26,w:28,h:26})){
      g.killPlayer('spike');return;
    }
  }
}
function drawClutches(c,g,settings){
  const quiet=settings.reduceMotion||settings.antiFlash;
  for(const s of g.clutches){
    if(s.spent||Math.abs(g.player.x-s.x)>850)continue;
    const t=s.age<0||settings.scares===false?0:s.age;
    brassMotor(c,s.x,s.y,t,s.live,quiet);
    if(!s.live)continue;
    c.save();c.translate(Math.round(s.cx),s.y-13);
    if(!quiet)c.rotate((s.age-s.trip)*18);
    for(let i=0;i<4;i++){
      c.rotate(Math.PI*.5);c.fillStyle='#2e1524';c.fillRect(-7,-16,14,17);
      c.fillStyle='#f53d46';c.fillRect(-5,-14,10,12);c.fillStyle='#fff2c4';c.fillRect(-5,-14,9,4);
    }
    c.fillStyle='#ffc250';c.fillRect(-4,-4,8,8);c.restore();
  }
}
