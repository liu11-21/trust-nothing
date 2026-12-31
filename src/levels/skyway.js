// Simulation is the campaign's flat tilemap. Only the view wraps its horizontal
// coordinate (distance along the walkway) around the sides of the sky district.
const SKYWAY=Symbol('skyway');
const SKY_BENDS=[360,1620,3060,4470,6210];
const SKY_SAVES=[90,1860,3690,5610];
const SKY_DECKS=[[0,22,13],[24,43,12],[46,70,13],[72,89,12],
  [92,115,11],[117,138,12],[141,164,13],[166,194,12],
  [196,217,11],[220,237,11],[239,272,12],[274,296,11]];
const SKY_BELL={breakAt:6315,bridge:6510,bait:6855,gate:7490,sham:7760,
  door:8390,switchAt:8540,decoy:8660};
function skyFloor(x){
  const deck=SKY_DECKS.find(([a,b])=>x>=30*a&&x<30*b);
  return deck?deck[2]*30:null;
}
function skyStage(){
  const width=SKY_DECKS[SKY_DECKS.length-1][1],tiles=createGrid(width,20);
  for(const [a,b,y] of SKY_DECKS)fillRect(tiles,a,y,b-a,20-y,1);
  const lv=makeLevel({id:'2.5D-1',chapter:1,index:1,nameZh:'雲頂騙局',nameEn:'Skyward Bluff',
    width,height:20,tiles,spawn:{x:80,y:364},exit:{x:SKY_BELL.door-20,y:268,w:40,h:62},
    hintZh:'青板上按跳升到二樓，金色步道可再跳上一層。吊閘要等，暮鐘塔的鬆磚不一定要跳。聽完兩聲鐘，最後別忘了回頭。',
    hintEn:'Jump on teal to climb, then jump up to gold. Wait for gates. Loose bricks can bluff. Listen for two chimes, then look back.'});
  lv[SKYWAY]=true;return lv;
}
function resetSky(g){
  const stop=g.sky?.stop||0,x=SKY_SAVES[stop];
  Object.assign(g.player,{x:x-10,y:skyFloor(x)-26,onGround:true});
  g.sky={stop,events:{}};
}
// Shared warning and collision volumes, measured in the unrolled plane.
const SKY_CIRCUITS=[
  ['pair',790,[[930,48,0],[1130,48,.78]]],
  ['press',2290,[[2460,58,0,true]]],
  ['blind',3100,[[3285,48,0]]],
  ['echo',3800,[[3980,52,0,true]]],
  ['last',5010,[[5160,54,0],[5370,48,.85]]],
  ['bell',7270,[]],
  ['shadow',7630,[[7875,54,.43]]]
];
// Two separate strokes. The first apparent opening is a feint; the
// lower lamp stays red until the second stroke has fully withdrawn.
function skyBellGate(age=0){
  const stroke=(a,b)=>Math.max(0,Math.min(1,(age-a)/.13,(b-age)/.13));
  return {rise:Math.max(stroke(.23,.56),stroke(.76,1.57)),
    warn:age>0&&age<1.57,second:age>=.61};
}
function skyHazards(s){
  const out=[];
  for(const [id,,parts] of SKY_CIRCUITS){
    for(const [x,w,delay,gate] of parts){
      const age=(s.events[id]||0)-delay;
      const floor=skyFloor(x),hold=gate?1.3:2.5;
      const rise=Math.max(0,Math.min(1,(age-.38)/.15,(hold-age)/.21));
      const h=gate?158:Math.round(26*rise);
      out.push({x:x-w/2,y:gate?floor-322+164*rise:floor-h,w,h,gate,floor,
        warn:age>0&&age<.38,live:gate||h>2});
    }
  }
  const bell=skyBellGate(s.events.bell);
  out.push({x:SKY_BELL.gate-30,w:60,y:38+164*bell.rise,h:158,gate:true,
    floor:360,warn:bell.warn,live:true,bell});
  for(const [key,x,lag] of [['press',2570,1.28],['echo',4050,1.44],['last',5550,1.61]]){
    const t=(s.events[key]||0)-lag;
    if(t<0||t>1.38)continue;
    const floor=skyFloor(x),h=64+25*Math.sin(Math.PI*t/1.38);
    out.push({x:x-24,w:48,y:floor-138,h,gate:true,floor,live:true});
  }
  // The clock's bronze clapper is real. The loose brick below it jams.
  out.push({x:SKY_BELL.bait-39,y:185,w:78,h:101,floor:330,clapper:true,live:true});
  return out;
}
function skyTick(g,dt,box){
  const p=g.player,s=g.sky,e=s.events,x=box.x+box.w/2;
  const tell=(zh,en)=>g.showBanner(g.lang==='zh-TW'?zh:en,1.4);
  for(const key in e)e[key]+=dt;
  for(let i=1;i<SKY_SAVES.length;i++){
    if(i>s.stop&&p.onGround&&x>=SKY_SAVES[i]){
      s.stop=i;g.emitSfx('secret');
      const count=i+' / '+(SKY_SAVES.length-1);
      if(i===3)tell('暮鐘塔 · 復活燈塔 '+count,'Dusk Belfry · Beacon '+count);
      else tell('復活燈塔 '+count,'Beacon '+count);
    }
  }
  for(const [id,at] of SKY_CIRCUITS){
    // The belfry sensors rearm on retreat, never on an idle timer.
    if(e[id]&&x<at-36&&(id==='bell'||id==='shadow'||e[id]>4)){
      delete e[id];
      if(id==='bell')delete e.encore;
    }
    if(!e[id]&&x>=at&&x<at+90){
      e[id]=dt;g.chainCount++;
    }
  }
  // A door painted on the far face of the corner peels off as you arrive.
  // The apparent beacon changes face only if the runner turns back to check.
  if(!e.lookBack&&x>2960&&x<3100&&p.vx< -48){e.lookBack=dt;g.emitSfx('switch');}
  if(!e.paint&&x>=4500){
    e.paint=dt;g.emitSfx('fake_clear');g.emitNarrator('boo_jump');
    tell('門呢？','Where did the door go?');
  }
  if(!e.fold&&x>=5480&&s.stop<3){e.fold=dt;g.emitSfx('spring');}
  if(!e.bridge&&x>=SKY_BELL.breakAt){
    e.bridge=dt;g.emitSfx('crumble');g.chainCount++;
  }
  if(x<SKY_BELL.breakAt-45)delete e.bridge;
  if(!e.encore&&skyBellGate(e.bell).second){
    e.encore=dt;g.emitSfx('switch');g.chainCount++;
  }
  // Walking past the real door is mandatory. The turn-back cue persists
  // even when the player misses the sound or overshoots the false exit.
  if(!e.reverse&&x>=SKY_BELL.switchAt){
    e.reverse=dt;g.emitSfx('fake_clear');tell('剛才，背後有扇門開了。','A door opened behind you.');
  }
  g.exitLocked=!e.reverse;
  const hurt={x:box.x+3,y:box.y+3,w:box.w-6,h:box.h-6};
  for(const b of skyHazards(s)){
    if(b.live&&rectsOverlap(hurt,b)){g.killPlayer(b.gate||b.clapper?'crush':'spike');return;}
  }
}
