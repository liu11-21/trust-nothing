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
// Each biome has its own deck. First lap is authored; later laps deal without
// replacement. Slots are on flat ground and never overlap an entry or a beacon.
const RIFT_DECKS=[
  ['bloom','duck','gate','bridge','jump','log'],
  ['log','bridge','jump','slam','bloom','gate'],
  ['bridge','bloom','mimic','duck','log','echo'],
  ['ice','duck','log','bridge','gate','jump'],
  ['gate','ice','duck','bloom','echo','slam'],
  ['vent','slam','bridge','log','gate','echo'],
  ['mimic','jump','bloom','gate','log','bridge'],
  ['echo','vent','slam','mimic','duck','jump']
];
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
    const y=up?150:floor(col)*30;
    sensors.push({x,y,up,kind,lie:(n+i+cycle)%3!==1,dir:mirror?-1:1});
    if(kind==='bridge'){
      carvePit(tiles,x/30-1,2,y/30);
      traps.push({id:'bridge'+i,type:'crumble_floor',x:x-30,y,w:60,h:30,props:{fallDelay:.64,restore:true}});
    }
  };
  let seed=(Math.imul(n+1,2654435761)>>>0);
  const pick=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>30; };
  const order=RIFT_DECKS[biome].slice();
  if(cycle)for(let i=order.length-1;i>0;i--){
    const j=(seed>>>8)%(i+1);pick();[order[i],order[j]]=[order[j],order[i]];
  }
  [10,41,60,90].forEach((col,i)=>add(sky&&i%2?col+2:col+(cycle?pick()%3-1:0),order[i]));
  if(sky){add(25,biome===4?'duck':'jump',true);add(75,biome===4?'jump':'duck',true);}
  if(!sky)traps.push(scareAt('rift_boo',at(25*30)-21,floor(25)*30-80,n%3));
  const spawnAt=col=>({x:at(col*30)-10,y:floor(col)*30-26});
  const mid=spawnAt(49),end=spawnAt(95);
  const lv=makeLevel({id:'∞',chapter,index:1,nameZh:zh,nameEn:en,width,height,tiles,traps,
    spawn:anchor%2?mid:spawnAt(2),exit:{x:end.x-8,y:end.y-22,w:36,h:48},
    hintZh:'攻擊沿固定路徑，不會追你。裂橋快走，低刺跳過，懸刺下用走的。紫門要跳過，雙錘等第二下。裂底座是假的。',
    hintEn:'No homing shots. Run across cracks, walk under teeth, jump purple doors and wait for both hammer blows. Broken plates are decoys.'});
  lv.rift={n,biome,cycle,sky,mirror,mid,sensors,skyTop,skyBot,accent,checked:!!(anchor%2),
    warning:Math.max(.72,.88-cycle*.025)};
  lv[RIFT_NATIVE]=true;
  return lv;
}
function resetRift(g){
  g.scanners=g.level.rift.sensors.map(s=>({...s,phase:0,time:0}));
}
function stepRift(g,dt){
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
  // A smaller hurt box buys a little grace at the edges of the artwork.
  const hurt={x:box.x+3,y:box.y+3,w:box.w-6,h:box.h-6};
  for(const s of g.scanners){
    const ahead=(s.x-x)*s.dir;
    if(s.kind==='bridge')continue; // Actual breakable support in the tile gap.
    if(s.kind==='mimic'){
      if(s.phase===3)continue;
      if(rectsOverlap(hurt,riftHit(s))){
        s.phase=3;
        Object.assign(p,g.level.spawn,{vx:0,vy:0,onGround:false});
        g.gravityDir=1;
        g.emitSfx('fake_clear');
        g.showBanner(g.lang==='zh-TW'?'紫門是假貨，從上面跳過去！':'Purple is a fake. Jump over it!');
        return;
      }
      continue;
    }
    if(Math.abs(ahead)>212){s.phase=0;s.time=0;continue;}
    if(!s.phase){
      if(ahead<0)continue;
      s.phase=1;s.time=0;
      g.emitSfx('countdown');
    }
    s.time+=dt;
    if(s.phase===1 && s.time>=r.warning){
      s.phase=2;s.time=0;g.emitSfx('spike');
    }else if(s.phase===2){
      if(s.kind==='echo' && s.time>=.78 && s.time-dt<.78)g.emitSfx('crumble');
      if(s.kind!=='jump'&&s.kind!=='duck'&&s.time>=riftDuration(s.kind)){s.phase=3;s.time=0;}
    }else if(s.phase===3 && s.time>1.75){
      // Do not restart a cycle beneath someone waiting on the far edge.
      if(ahead>140){s.phase=0;s.time=0;}
    }
    if(s.phase===2){
      const hit=riftHit(s);
      if(hit && rectsOverlap(hurt,hit)){
        g.killPlayer(s.kind==='vent'?'lava':['slam','gate','echo'].includes(s.kind)?'crush':'spike');
        return;
      }
    }
  }
}
function riftDuration(kind){
  return ({echo:1.32,gate:1.05,ice:.56,log:1.02,bloom:.94,slam:.72})[kind]||.84;
}
// Both drawing and collision use the same world-space path. No player coordinates.
function riftHit(s){
  const k=s.kind,t=s.phase===2?s.time:0;
  let w=46,h=30,offset=0,x=s.x;
  if(k==='mimic'){w=34;h=42;}
  if(k==='duck'){w=106;h=118;offset=42;}
  if(k==='jump'){h=26;}
  if(k==='gate'){w=36;h=176;offset=Math.max(0,106-t*730,(t-.74)*520);}
  if(k==='bridge')return null;
  if(k==='vent'){w=40;h=30+108*Math.sin(Math.PI*t/.84);}
  if(k==='log'){w=h=34;x+=s.dir*(44-144*t);}
  if(k==='bloom'){w=h=32;x-=s.dir*74*Math.sin(Math.PI*t/.94);offset=60*Math.sin(Math.PI*t/.94);}
  if(k==='ice'){w=32;h=56;offset=Math.max(0,145-530*t);}
  if(k==='slam'||k==='echo'){
    const beat=k==='echo'&&t>=.78?t-.78:t;
    if(k==='echo'&&beat>=.38)return null;
    w=64;h=110;offset=Math.max(0,94-650*beat);
  }
  return {x:x-w/2,y:s.up?s.y+offset:s.y-h-offset,w,h};
}
function drawRiftHazard(ctx,s,r,zh,g){
  const k=s.kind,dir=s.up?1:-1,signX=s.x-145*s.dir;
  const advice={jump:'jump',gate:'wait',duck:'walk',bloom:'wait',ice:'wait',vent:'wait',log:'jump',
    slam:'wait',echo:'twice',mimic:'jump',bridge:'run'}[k];
  const word=s.lie?({jump:'walk',walk:'jump',wait:'run',run:'wait',twice:'once'})[advice]:advice;
  const label={jump:['跳','JUMP'],walk:['走','WALK'],run:['衝','RUN'],wait:['停','WAIT'],once:['一下','ONCE'],twice:['兩下','TWICE']}[word];
  ctx.save();
  ctx.fillStyle='#162034';ctx.fillRect(signX-30,s.y+dir*60-12,60,24);
  ctx.fillStyle='#ffe599';ctx.fillText(label[zh?0:1],signX,s.y+dir*60+4);
  if(r.biome===2||r.biome===6||r.cycle>0){
    const fx=signX-38*s.dir;
    ctx.strokeStyle='#fdba74';ctx.setLineDash([3,7]);
    ctx.strokeRect(fx-12,s.y+(dir<0?-90:0),24,90);ctx.setLineDash([]);
    ctx.fillStyle='#111827';ctx.fillRect(fx-17,s.y+dir*9-8,14,16);ctx.fillRect(fx+3,s.y+dir*9-8,14,16);
  }
  if(k==='bridge'){
    const plank=g.traps.find(t=>t.x===s.x-30&&t.type==='crumble_floor');
    if(plank?.solid){
      ctx.strokeStyle=plank.triggered?'#ff542d':'#ffe4a5';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(s.x-12,s.y);ctx.lineTo(s.x+3,s.y+9);ctx.lineTo(s.x-4,s.y+18);ctx.lineTo(s.x+11,s.y+29);ctx.stroke();
    }
    ctx.restore();return;
  }
  ctx.translate(s.x,s.y);
  if(s.up)ctx.scale(1,-1);
  const active=s.phase===2,ready=s.phase===1,off=s.phase===3;
  const color=active?'#ff5264':ready?'#ffca4b':off?'#44edbe':'#b1c8e0';
  ctx.fillStyle='#101b32';ctx.fillRect(-19,-7,38,7);
  ctx.fillStyle=color;ctx.fillRect(-12,-5,24,3);
  if(k==='mimic'){
    if(!off){
      ctx.fillStyle='#4c1d95';ctx.fillRect(-17,-42,34,42);
      ctx.strokeStyle='#e9d5ff';ctx.lineWidth=3;ctx.strokeRect(-16,-41,32,40);
      ctx.fillStyle='#fff';ctx.fillText('?',0,-16);
    }
    ctx.restore();return;
  }
  if(ready){
    // Dashed brackets cover the complete path, not a prediction of the runner.
    let lo=-24,hi=24;
    if(k==='log'||k==='bloom'){lo=-123;hi=65;}
    if(k==='duck'){lo=-53;hi=53;}
    if(k==='slam'||k==='echo'){lo=-32;hi=32;}
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(lo*s.dir,-14);ctx.lineTo(lo*s.dir,-2);ctx.lineTo(hi*s.dir,-2);ctx.lineTo(hi*s.dir,-14);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#101b32';ctx.fillRect(-27,-72,54,9);ctx.fillStyle=color;ctx.fillRect(-25,-70,50*s.time/r.warning,5);
  }
  if(off){ctx.restore();return;}
  const b=riftHit(s);
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const dot=(x,y,rad,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();};
  if(k==='echo'){
    const beats=active&&s.time>=.38?1:2;
    for(let i=0;i<beats;i++)dot(i*14-7,-218,5,'#ffcd59');
    if(!b){rect(-32,-204,64,22,'#ffb340');ctx.fillStyle='#151b28';ctx.fillText('II',0,-188);ctx.restore();return;}
  }
  const x=b.x-s.x,y=s.up?s.y-b.y-b.h:b.y-s.y;
  if(k==='log'){
    const cx=x+17;
    dot(cx,-17,17,'#552f24');dot(cx,-17,13,'#f1a355');dot(cx,-17,8,'#92400e');
    dot(cx+6*Math.cos(s.time*12),-17+6*Math.sin(s.time*12),3,'#fde68a');
  }else if(k==='bloom'){
    const cx=x+16,cy=y+16;
    for(let i=0;i<6;i++)dot(cx+Math.cos(i*Math.PI/3)*11,cy+Math.sin(i*Math.PI/3)*11,6,active?'#fc3756':'#ff9ed5');
    dot(cx,cy,9,'#3b172d');rect(cx-5,cy-3,3,4,'#fff');rect(cx+2,cy-3,3,4,'#fff');
  }else if(k==='slam'||k==='echo'||k==='gate'){
    const top=y;
    rect(x,top,b.w,b.h,'#29374d');rect(x+5,top+5,b.w-10,b.h-10,'#52637b');
    for(let i=0;i<b.w-6;i+=12)rect(x+i,top+b.h-10,7,10,color);
    if(k==='gate'&&ready){ctx.strokeStyle=color;ctx.setLineDash([4,4]);ctx.strokeRect(x,-106,b.w,105);ctx.setLineDash([]);}
  }else if(k==='ice'){
    ctx.fillStyle=active?'#fff':'#87dffa';ctx.beginPath();ctx.moveTo(-16,y);ctx.lineTo(16,y);ctx.lineTo(0,y+56);ctx.fill();
    rect(-5,y+3,3,24,'#1474ab');
  }else if(k==='vent'){
    rect(-22,-9,44,9,'#481e27');rect(-18,-8,36,6,'#fd722b');
    if(active){rect(-20,y,40,b.h,'#f53e1a');rect(-12,y+3,24,b.h-3,'#ffbf32');}
    else for(let i=0;i<3;i++)dot(i*10-10,-15-i*9,4,'#ffd486');
  }else{
    const hanging=k==='duck',tip=hanging?-42:(active?-26:-10),base=hanging?-160:0;
    ctx.fillStyle=color;
    for(let i=0;i<5;i++){
      const left=x+i*b.w/5;
      ctx.beginPath();ctx.moveTo(left,base);ctx.lineTo(left+b.w/5,base);ctx.lineTo(left+b.w/10,tip);ctx.fill();
    }
  }
  ctx.restore();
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
  for(const s of g.scanners)drawRiftHazard(ctx,s,r,zh,g);
  ctx.restore();
}
