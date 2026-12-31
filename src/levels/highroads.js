// Launch, last lip, altitude, upper ledge interval, local score.
// Lower-case letters are on the third storey. J = jam, K = live twin,
// T = hinged panel, V = open shaft. Other letters use the exposed teeth.
const TOWER_ROADS=[
  [159,1140,213,555,900,'J392 F572 u745 T978'],
  [1460,1890,190,0,0,'L1755'],
  [2820,3555,168,3140,3410,'K3160 d3350'],
  [4305,5610,180,4875,5240,'L4630 J4740 U4920 k5105 V5390'],
  [5980,6645,159,6300,6530,'J6180 R6345 c6480']
];
// Eight paired skylines. Alternate lips and shelves rotate on later laps.
const RIFT_ROADS=[
  ['J320 F508 r735 K1100 T1260','L462 J610 U746 c940 F1180'],
  ['F421 D620 K830 V1060','J288 U480 l701 T984 R1210'],
  ['R430 K670 d825 V1120','U448 J590 F760 k955 T1230'],
  ['J351 L520 f740 K990','R423 D651 T858 U1125'],
  ['F390 J580 U918 K1170','K390 J711 F1130'],
  ['U336 V562 K795 F1088','J330 R530 T760 C990'],
  ['K450 J577 L747 f946 R1190','F425 U655 k851 V1130'],
  ['J351 K564 J750 R1120','L372 K585 F1140']
];
function highRoads(g){
  const l=g.level,r=l.rift;
  if(!l[SKYWAY]&&!l[RIFT_NATIVE])return null;
  const roads=[],pads=[],dir=r?.mirror?-1:1;
  const at=x=>dir<0?2940-x:x;
  function span(a,b,y,z=2){
    roads.push({a:Math.min(at(a),at(b)),b:Math.max(at(a),at(b)),y,z});
  }
  const boxes=[];
  function score(s,off,yAt){
    for(const t of s.split(' ')){
      const k=t[0].toUpperCase(),u=off+Number(t.slice(1)),x=at(u),y=yAt(u)-(k!==t[0]?60:0);
      if('JKTV'.includes(k))boxes.push({x,y,k,age:-1});
      else{
        let kind=dir<0&&'LR'.includes(k)?(k==='L'?'R':'L'):k;
        if(r?.cycle&&((r.n+u+Math.floor(r.cycle/2))%3===0)){
          if(kind==='U')kind='F';
          else if(kind==='F'&&!r.sky)kind='U';
        }
        const a=parseTeeth(kind+x+':'+y)[0];a.road=true;g.teeth.push(a);
      }
    }
  }
  function spring(x,floor,y){pads.push({x:at(x),floor,y});}
  if(!r){
    for(const [x,end,y,a,b,s] of TOWER_ROADS){
      spring(x,skyFloor(x),y);span(x-48,end,y);
      if(a)span(a,b,y-60,3);
      score(s,0,()=>y);
    }
    g.teeth.push(...parseTeeth('D537:390 C1580:360 D4440:390 S6210:330 C8010:360'));
  }else for(let i=0;i<2;i++){
    const off=i*1500,b=r.biome;
    const base=l.tiles.findIndex((row,j)=>j>5&&row[Math.floor(at(off+110)/30)]===1)*30;
    const up=[0,2,6].includes(b),drop=b===5?120:[1,3].includes(b)?60:0;
    const y=base-(r.sky?130:up?290:b===5?146:176);
    const key=(i+r.cycle)%2,scoreline=RIFT_ROADS[b][key];
    const high=scoreline.split(' ').find(t=>t[0]===t[0].toLowerCase());
    const split=[710,865,665,825,700,660,692,710][b]+key*18;
    const change=up?-24:drop;
    const lip=off+split;
    if(!r.sky){
      const floor=base+(up?-120:2*drop);
      const trap=['CD','SC','DS','DC','','CS','SD'][b][key];
      g.teeth.push(...parseTeeth(trap+at(off+1040)+':'+floor));
    }
    spring(off+88,base,y);
    if(high){
      const mid=off+Number(high.slice(1));
      span(off+55,off+(i?1400:1340),y);
      span(mid-197-(r.cycle%3)*12,mid+119,y-60,3);
      score(scoreline,off,()=>y);
    }else{
      span(off+55,lip,y);
      span(lip,off+(i?1400:1335),y+change);
      score(scoreline,off,u=>y+(u>=lip?change:0));
    }
  }
  const exit=r?{x:at(2868)-32,y:roads.find(s=>s.a<=at(2868)&&s.b>=at(2868)).y-48,w:64,h:48}:null;
  return {roads,pads,boxes,exit,active:false,rising:false,dir};
}
function rollRoad(g,input,dt){
  const m=g.road,p=g.player,x=p.x+10,f=p.y+p.h;
  if(p.vy>=0)m.rising=false;
  if(input.jumpPressed&&(p.onGround||g.level.rift&&p.vy===0)){
    const pad=m.pads.find(a=>Math.abs(x-a.x)<43&&Math.abs(f-a.floor)<5);
    if(pad){
      m.active=m.rising=true;p.vy=-Math.sqrt(2640*(f-pad.y+30));
      p.onGround=false;p.coyoteTimer=p.jumpBufferTimer=0;g.emitSfx('spring');
    }
  }
  if(m.active&&p.onGround&&!m.roads.some(a=>a.a<=x&&x<=a.b&&Math.abs(a.y-f)<4))m.active=false;
  for(const b of m.boxes){
    const d=Math.abs(x-b.x);
    if(b.k==='V')continue;
    if(b.age<0){
      if(!m.active||Math.abs(f-b.y)>100||d>(b.k==='T'?31:106))continue;
      if(b.k==='T'&&(!p.onGround||Math.abs(f-b.y)>4))continue;
      b.age=0;g.emitSfx('switch');
      if(b.k==='J'){
        const twin=m.boxes.find(q=>q.k==='K'&&(q.x-b.x)*m.dir>0&&Math.abs(q.x-b.x)<810);
        if(twin)twin.linked=true;
      }
    }
    b.age+=dt;
    if(b.k==='K'&&!b.trip&&(d<(b.linked?64:55)||b.age>.58)){
      b.trip=b.age;g.chainCount++;g.emitSfx('spike');
    }
    const t=b.age-b.trip;
    b.live=!!b.trip&&(t<.74||b.linked&&t>.94&&t<1.42);
    if(b.live&&d<23&&f>b.y-22&&p.y<b.y-3){g.killPlayer('spike');return;}
    if(d>212&&b.age>1.7){b.age=-1;b.trip=0;b.linked=false;}
  }
}
function openRoad(m,x,y){
  return m.boxes.some(b=>b.y===y&&Math.abs(x-b.x)<30&&(b.k==='V'||b.k==='T'&&b.age>.155&&b.age<1.5));
}
function roadLand(g,old){
  const m=g.road,p=g.player,x=p.x+10;
  if(!m.active||p.vy<0||g.gravityDir<0)return;
  for(const {a,b,y} of m.roads){
    if(x<a||x>b||old>y+.01||p.y+p.h<y||openRoad(m,x,y))continue;
    if(p.vy>130)g.emitSfx('land');
    p.y=y-p.h;p.vy=0;p.onGround=true;return;
  }
}
function paintRoad(c,g,settings,project){
  const m=g.road;
  const draw=project||((x,y,fn)=>{c.save();c.translate(x,y);fn();c.restore();});
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  const ink='#201831',mint='#50ffd6',gold='#ffbe53';
  for(const {a,b,y,z} of m.roads){
    if(!project&&(b<g.cameraX-80||a>g.cameraX+g.viewW/g.getEffectiveZoom()+80))continue;
    for(let x=a;x<b;x+=15){
      const w=Math.min(15,b-x),u=x+w/2;
      if(openRoad(m,u,y))continue;
      draw(u,y,()=>{
        const l=-w/2;
        box(l,0,w+.4,15,ink);box(l,0,w+.4,3,z===3?gold:mint);
        box(l+1,4,w-1,8,z===3?'#b85d30':'#27647d');
        box(l+1,5,w-2,2,z===3?'#ff9351':'#45b6b2');
        if((x-a)%60===0){box(-5,12,10,7,ink);box(-2,13,4,4,gold);}
      },w,z);
    }
    if(z===3)draw(a+28,y,()=>{box(-18,16,36,16,ink);c.fillStyle=gold;c.font='bold 12px monospace';c.textAlign='center';c.fillText('3F',0,28);});
  }
  for(const a of m.pads)draw(a.x,a.floor,()=>{
    box(-43,-8,86,11,ink);box(-41,-8,82,4,mint);
    for(let j=-27;j<=27;j+=27){
      box(j-7,-14,14,3,mint);box(j-4,-17,8,3,mint);box(j-1,-20,3,3,mint);
    }
    box(-25,-61,50,20,ink);c.fillStyle=mint;c.font='bold 13px monospace';c.textAlign='center';c.fillText('↑ 2F',0,-46);
  });
  for(const b of m.boxes)draw(b.x,b.y,()=>{
    if(b.k==='T'||b.k==='V'){
      if(!openRoad(m,b.x,b.y)){box(-28,0,56,3,gold);box(-4,3,8,7,ink);}
    }else{
      brassMotor(c,0,0,b.age,b.live,settings.reduceMotion||settings.antiFlash);
      if(b.live){box(-17,-24,34,24,ink);box(-15,-21,30,16,'#db3345');for(let j=-14;j<15;j+=11)box(j,-23,6,10,'#fff4ba');}
    }
  });
}
