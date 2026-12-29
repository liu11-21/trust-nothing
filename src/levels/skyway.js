// Simulation is the campaign's flat tilemap. Only the view wraps its horizontal
// coordinate (distance along the walkway) around the sides of the sky district.
const SKYWAY=Symbol('skyway');
const SKY_BENDS=[360,1620,3060,4470];
const SKY_SAVES=[90,1860,3690];
const SKY_DECKS=[[0,22,13],[24,43,12],[46,70,13],[72,89,12],
  [92,115,11],[117,138,12],[141,164,13],[166,191,12]];
function skyFloor(x){
  const deck=SKY_DECKS.find(([a,b])=>x>=30*a&&x<30*b);
  return deck?deck[2]*30:null;
}
function skyStage(){
  const tiles=createGrid(191,20);
  for(const [a,b,y] of SKY_DECKS)fillRect(tiles,a,y,b-a,20-y,1);
  const lv=makeLevel({id:'2.5D-1',chapter:1,index:1,nameZh:'雲頂騙局',nameEn:'Skyward Bluff',
    width:191,height:20,tiles,spawn:{x:80,y:364},exit:{x:5580,y:298,w:40,h:62},
    hintZh:'沿磚道左右跑，彎道不用換鍵。紅燈亮時先看機關：地刺能跳，吊閘要等。畫在牆上的門不一定能開。',
    hintEn:'Keep moving sideways around the bends. Jump the spikes, wait for the hanging gates. A painted door may not open.'});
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
  ['last',5010,[[5160,54,0],[5370,48,.85]]]
];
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
  return out;
}
function skyTick(g,dt,box){
  const p=g.player,s=g.sky,e=s.events,x=box.x+box.w/2;
  const tell=(zh,en)=>g.showBanner(g.lang==='zh-TW'?zh:en,1.4);
  for(const key in e)e[key]+=dt;
  for(let i=1;i<SKY_SAVES.length;i++){
    if(i>s.stop&&p.onGround&&x>=SKY_SAVES[i]){
      s.stop=i;g.emitSfx('secret');tell('復活燈塔 '+i+' / 2','Beacon '+i+' / 2');
    }
  }
  for(const [id,at] of SKY_CIRCUITS){
    if(e[id]>4&&x<at-36)delete e[id];
    if(!e[id]&&x>=at&&x<at+90){
      e[id]=dt;g.emitSfx('relay');g.chainCount++;
    }
  }
  // A door painted on the far face of the corner peels off as you arrive.
  if(!e.paint&&x>=4500){
    e.paint=dt;g.emitSfx('fake_clear');g.emitNarrator('boo_jump');
    tell('門呢？','Where did the door go?');
  }
  if(!e.exit&&x>=5480){e.exit=dt;g.emitSfx('spring');}
  if(e.exit)g.exitPos.x=5580+78*Math.min(1,e.exit/.34);
  const hurt={x:box.x+3,y:box.y+3,w:box.w-6,h:box.h-6};
  for(const b of skyHazards(s)){
    if(b.live&&rectsOverlap(hurt,b)){g.killPlayer(b.gate?'crush':'spike');return;}
  }
}
