// One journey, one resident region. Only the last beacon number is persisted.
// A region is a pure function of its ordinal; a death never rerolls its tells.
const RIFT_WORLDS = [
  ['春・櫻雨坡','Petal Rise',1,'#609be6','#ffd4dd','#ffa9ce',1],
  ['夏・雷暴海','Storm Coast',1,'#03658f','#7dd9e5','#fef08a',-1],
  ['秋・暮葉林','Ember Grove',2,'#482844','#f59e60','#ff9d43',1],
  ['冬・冰河谷','Glacial Drift',4,'#193c76','#c8f4ff','#dffaff',-1],
  ['天穹・逆重力','Sky Inversion',1,'#4443aa','#a7f3ff','#e0e7ff',0],
  ['地底・熔岩井','Magma Shaft',4,'#1d132e','#9c341b','#ff7037',-2],
  ['鏡界・逆行','Mirror Realm',5,'#071532','#11637b','#2df6dd',1],
  ['裂隙・時空折返','Time Fracture',6,'#180f36','#68145d','#e879f9',0]
];
const RIFT_NATIVE=Symbol('endless');
function riftRegion(anchor) {
  const n=Math.floor(anchor/2), biome=n%8, cycle=Math.floor(n/8), world=RIFT_WORLDS[biome];
  const [zh,en,chapter,skyTop,skyBot,accent,slope]=world;
  const mirror=biome===6, width=98, height=34, span=width*30;
  const at=x=>mirror?span-x:x;
  const base=slope>0?24:slope===-2?8:16;
  const floor=col=>base-slope*[16,20,24,28,66,70,74,78].filter(x=>col>=x).length;
  const tiles=buildArena(width,height,height-1),traps=[];
  for(let col=1;col<width-1;col++){
    const row=floor(col);
    fillRect(tiles,mirror?width-1-col:col,row,1,height-row,1);
  }
  const sky=slope===0;
  if(sky){
    fillRect(tiles,1,4,width-2,1,1);
    for(const col of [16,66])fillRect(tiles,col+3,base-1,9,1,4);
  }
  if(biome===3)for(const col of [15,65])for(let x=col;x<col+16;x++)
    traps.push({id:'ice'+x,type:'ice_friction',x:x*30,y:floor(x)*30,w:30,h:8});
  if(biome===7)for(const col of [17,67])
    traps.push({id:'clock'+col,type:'time_warp',x:col*30,y:90,w:270,h:420,props:{timeScale:0.7}});
  // Disjoint encounter lanes, separated from steps and both spawn pads.
  const sensors=[];
  const add=(col,kind,up=false)=>{
    const x=at(col*30),i=sensors.length;
    sensors.push({x,y:up?150:floor(col)*30,up,kind,lie:(n+i+cycle)%3!==1});
  };
  const choices=['jump','brake','duck','lock'];
  let seed=(Math.imul(n+1,2654435761)>>>0);
  const pick=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>30; };
  const order=choices.slice();
  for(let i=3;i>0;i--){const j=pick()%(i+1);[order[i],order[j]]=[order[j],order[i]];}
  if(!n)order.splice(0,4,'jump','duck','brake','lock');
  [10,42,60,92].forEach((col,i)=>add(sky&&i%2?col+1:col+(cycle?pick()%3-1:0),order[i]));
  if(sky){add(25,'duck',true);add(75,'jump',true);}
  const spawnAt=col=>({x:at(col*30)-10,y:floor(col)*30-26});
  const mid=spawnAt(49),end=spawnAt(95);
  const lv=makeLevel({id:'∞',chapter,index:1,nameZh:zh,nameEn:en,width,height,tiles,traps,
    spawn:anchor%2?mid:spawnAt(2),exit:{x:end.x-8,y:end.y-22,w:36,h:48},
    hintZh:'看完整底座的黃框，裂開的是假象。底刺跳、懸線走、直牆等、準星鎖定後變速。久站或連按跳會引來追獵眼。',
    hintEn:'Only intact sensors fire. Jump low bars, walk under high ones, wait for walls and change pace after lock. Camping and spam alert the eye.'});
  lv.rift={n,biome,cycle,sky,mirror,mid,sensors,skyTop,skyBot,accent,checked:!!(anchor%2),
    warning:Math.max(.44,.64-cycle*.035)};
  lv[RIFT_NATIVE]=true;
  return lv;
}
function resetRift(g){
  g.scanners=g.level.rift.sensors.map(s=>({...s,phase:0,time:0,aim:s.x}));
  g.sentry={hold:0,x:g.player.x+10,warning:0,cool:0,presses:0,window:0};
}
function stepRift(g,dt,input){
  const r=g.level.rift,p=g.player,x=p.x+10,u=r.mirror?2940-x:x;
  if(r.sky){
    const dir=(u>=450&&u<870)||(u>=1950&&u<2370)?-1:1;
    if(dir!==g.gravityDir){
      g.gravityDir=dir;p.onGround=false;p.vy=0;g.emitSfx('gravity');
    }
  }
  if(!r.checked&&u>=1470){
    r.checked=true;g.level.spawn={...r.mid};
    g.emitSfx('secret');
    g.onBeacon?.(2*r.n+1);
  }
  const box=g.getPlayerHitbox();
  // The sentry notices camping or repeated jump taps. Both spawn pads are refuges.
  const eye=g.sentry,safe=u<108||Math.abs(u-1470)<86||u>2820;
  if(safe){
    eye.hold=eye.warning=eye.presses=0;eye.x=x;
  }else if(eye.warning>0){
    eye.warning=Math.max(0,eye.warning-dt);
    if(!eye.warning){
      g.emitSfx('spike');
      g.spawnParticles(eye.target,p.y,'#fb7185',12);
      eye.cool=1.2;eye.hold=0;eye.x=x;
      if(Math.abs(x-eye.target)<38){g.killPlayer('spike');return;}
    }
  }else{
    eye.cool=Math.max(0,eye.cool-dt);
    eye.window-=dt;
    if(eye.window<=0)eye.presses=0;
    if(input.jumpPressed){eye.presses++;eye.window=.52;}
    if(Math.abs(x-eye.x)>34){eye.hold=0;eye.x=x;}
    eye.hold+=dt;
    if(!eye.cool&&(eye.hold>Math.max(1.55,2.1-r.cycle*.07)||eye.presses>=3)){
      eye.target=x+(eye.presses>=3?p.vx*.5:0);
      eye.warning=.58;eye.presses=0;
      g.emitSfx('countdown');
    }
  }
  for(const s of g.scanners){
    const dx=x-s.x,near=Math.abs(dx)<184,tracking=s.kind==='lock';
    if(!near){s.phase=0;s.time=0;continue;}
    if(!s.phase){
      if(dx*(r.mirror?-1:1)>30)continue;
      // Respond to the approach once, before telegraphing, never mid-warning.
      s.original??=s.kind;
      s.kind=!p.onGround&&!s.up&&s.original==='jump'?'duck':s.original;
      s.phase=1;s.time=0;s.aim=x;
      g.emitSfx('countdown');
    }
    s.time+=dt;
    if(s.phase===1){
      // Lock before firing, never home during the strike.
      if(tracking && s.time<r.warning*.42)s.aim=Math.max(s.x-135,Math.min(s.x+135,x+p.vx*.29));
      if(s.time>=r.warning){
        s.phase=2;s.time=0;g.emitSfx('laser');
      }
    }else if(s.phase===2){
      if(s.time>=(s.kind==='brake'?.74:.56)){s.phase=3;s.time=0;}
    }else if(s.time>Math.max(1.05,1.32-r.cycle*.045)){s.phase=0;s.time=0;}
    if(s.phase===2&&rectsOverlap(box,riftHit(s))) {g.killPlayer('spike');return;}
  }
}
function riftHit(s){
  const [w,h,offset]=({jump:[44,29,0],duck:[130,150,36],brake:[26,240,0],lock:[52,210,0]})[s.kind];
  return {x:(s.kind==='lock'?s.aim:s.x)-w/2,y:s.up?s.y+offset:s.y-h-offset,w,h};
}
function drawRiftSky(ctx,r,time,w,h){
  ctx.save();
  // Silhouettes stay behind the playable layer and never obscure warnings.
  if(r.biome===5||r.biome===3){
    ctx.fillStyle=r.biome===3?'#bce6ff91':'#281329a8';
    for(let i=0;i<w/42;i++){
      const x=i*42,len=30+(i*83%91);
      for(let k=0;k<5;k++)ctx.fillRect(x+k*4,0,42-k*8,len*(k+1)/5);
    }
  }else if(r.biome===4||r.biome>=6){
    ctx.strokeStyle=r.accent;ctx.globalAlpha=.32;ctx.lineWidth=3;
    for(let i=0;i<5;i++){
      ctx.beginPath();ctx.ellipse(w*.68,h*.33,42+i*21,17+i*13,time*.08+.4,0,2*Math.PI);ctx.stroke();
    }
  }else{
    for(let i=0;i<6;i++){
      const x=(i*253+time*8)%(w+240)-120,y=42+i*67%126;
      ctx.fillStyle=['#f9cee3','#29466f','#ee803d'][r.biome];ctx.globalAlpha=.66;
      for(let j=0;j<4;j++)ctx.fillRect(x+j*12,y-j*10,145-j*27,18);
    }
  }
  for(let i=0;i<42;i++){
    const x=((i*137+time*(10+i%5*4))%w),y=(i*73+time*(r.biome===5?-32:24)+h*10000)%h;
    ctx.fillStyle=r.accent;ctx.globalAlpha=.36+(i%3)*.15;
    if(r.biome===1)ctx.fillRect(x,y,2,13);
    else if(r.biome===3){ctx.fillRect(x-3,y,7,2);ctx.fillRect(x,y-3,2,7);}
    else if(r.biome>=6)ctx.fillRect(x,y,i%2?22:3,2);
    else {ctx.fillRect(x,y,5,3);ctx.fillRect(x+2,y-2,3,3);}
  }
  ctx.restore();
}
function drawRift(ctx,g){
  const r=g.level.rift,zh=g.lang==='zh-TW';
  ctx.save();ctx.textAlign='center';ctx.font='bold 13px monospace';
  const eye=g.sentry;
  if(eye.warning>0){
    const y=g.player.y-70;
    ctx.fillStyle='#fb718538';ctx.fillRect(eye.target-38,0,76,1020);
    ctx.strokeStyle='#fb7185';ctx.lineWidth=2;ctx.strokeRect(eye.target-38,0,76,1020);
    ctx.beginPath();ctx.arc(eye.target,y,9+eye.warning*32,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#fff';ctx.fillRect(eye.target-3,y-6,6,12);
  }
  const marker=(x,y,c,label)=>{
    ctx.fillStyle=c;ctx.fillRect(x-2,y-80,4,80);
    ctx.fillStyle='#091727';ctx.fillRect(x-52,y-88,104,26);
    ctx.strokeStyle=c;ctx.strokeRect(x-52,y-88,104,26);
    ctx.fillStyle=c;ctx.fillText(label,x,y-70);
  };
  marker(r.mid.x+10,r.mid.y+26,'#5cfbd4',r.checked?(zh?'已啟動':'ACTIVE'):(zh?'存檔點':'SAVE'));
  if(r.sky)for(const x of [450,870,1950,2370]){
    const up=x===450||x===1950;
    ctx.fillStyle='#54def545';ctx.fillRect(x-18,150,36,330);
    ctx.fillStyle='#ccfbff';ctx.font='bold 24px monospace';
    for(let i=0;i<5;i++)ctx.fillText(up?'↑':'↓',x,196+60*i);
  }
  ctx.font='bold 13px monospace';
  for(const s of g.scanners){
    const b=riftHit(s),dir=s.up?1:-1,signX=s.x+(r.mirror?112:-112);
    const words={jump:['跳','JUMP'],duck:['走','WALK'],brake:['停','WAIT'],lock:['移動','MOVE']};
    const advice=s.lie?({jump:'duck',duck:'jump',brake:'lock',lock:'brake'})[s.kind]:s.kind;
    ctx.fillStyle='#162034';ctx.fillRect(signX-31,s.y+dir*54-13,62,25);
    ctx.fillStyle='#ffe599';ctx.fillText(words[advice][zh?0:1],signX,s.y+dir*54+4);
    if(r.biome===2||r.biome===6||r.cycle>0){
      // A cracked plate projects a harmless copy. Solid plates alone can fire.
      const fakeX=signX+(r.mirror?70:-70);
      ctx.strokeStyle='#fdba74';ctx.setLineDash([3,7]);
      ctx.strokeRect(fakeX-12,s.y+(dir<0?-94:0),24,94);ctx.setLineDash([]);
      ctx.fillStyle='#111827';ctx.fillRect(fakeX-17,s.y+dir*9-8,14,16);ctx.fillRect(fakeX+3,s.y+dir*9-8,14,16);
    }
    const c=s.phase===2?'#ff435d':s.phase===1?'#ffca4b':s.phase===3?'#44edbe':'#b1c8e0';
    ctx.fillStyle='#101b32';ctx.fillRect(s.x-17,s.y+dir*9-8,34,16);
    ctx.fillStyle=c;ctx.fillRect(s.x-10,s.y+dir*9-3,20,6);
    if(s.phase===1||s.phase===2){
      ctx.globalAlpha=s.phase===1?.22:.82;ctx.fillRect(b.x,b.y,b.w,b.h);ctx.globalAlpha=1;
      ctx.strokeStyle=c;ctx.lineWidth=2;
      if(s.phase===1)ctx.setLineDash([5,4]);
      ctx.strokeRect(b.x,b.y,b.w,b.h);ctx.setLineDash([]);
      if(s.phase===1)ctx.fillRect(s.x-22,s.y+dir*28,44*s.time/r.warning,4);
    }
  }
  ctx.restore();
}
