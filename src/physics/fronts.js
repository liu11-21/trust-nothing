// Forecasts are authored in level space. No dependence on render rate,
// screen width, audio, online clocks or random numbers.
const FRONTS=Symbol('fronts');
const SKY_TYPES={
  wind:['逆風 · 減速','Headwind · drag','#95efd6','ridge'],
  rain:['驟雨 · 濕滑','Rain · slick','#92d4ff','rain'],
  fog:['濃霧 · 遠處不清','Fog · short sight','#d5eeee','drip'],
  frost:['風雪 · 轉向打滑','Snow · slow turns','#c6daff','wind'],
  dust:['沙塵 · 起步慢','Dust · slow start','#ffd18a','ridge'],
  dusk:['夜幕 · 看近處','Night · low light','#e3b5ff','wind']
};
const STORY_SKIES=[
  'wind rain fog wind dust rain fog wind',
  'fog rain fog wind fog fog rain fog',
  'dust rain rain dusk wind fog dust rain',
  'frost wind frost rain frost fog rain wind',
  'fog dusk frost rain rain frost dusk dust',
  'wind dust rain frost fog dusk rain rain dust dusk'
].map(s=>s.split(' '));
const PASSAGE_SKIES=[
  ['wind','fog','dust','rain','dusk','frost'],
  ['rain','frost','fog','wind','dust','dusk'],
  ['dusk','dust','wind','fog','frost','rain']
];
function storyFront(lv){
  const kind=STORY_SKIES[lv.chapter-1][lv.index-1];
  const span=lv.width*30;
  const west=lv.exit.x<lv.spawn.x||lv.id==='2-3';
  return [{kind,from:west?55:Math.max(lv.spawn.x+55,Math.round(span*.14)),
    until:west?lv.spawn.x-30:span-130,force:lv.chapter<=2 ? .68 : .85}];
}
function passageWeather(pack,long,i,n){
  const types=PASSAGE_SKIES[pack];
  const offset=(long?i%2:i%4)+n;
  return !long&&i===5&&n===0?'rain':types[offset%types.length];
}
function forecastLabel(kinds,zh){
  const first=SKY_TYPES[kinds[0]];
  const names=kinds.map(k=>SKY_TYPES[k][zh?0:1].split(' · ')[0]);
  const text=names.length>2?names[0]+(zh?'起 · 六種天氣':' · 6 fronts'):names.join(' → ');
  return '<div class="tn-lv-meta" style="color:'+first[2]+'">'+text+'</div>';
}
function passageFronts(lv,stops,pack,long,i){
  const edges=[lv.spawn.x,...stops.map(s=>s.x),lv.exit.x],out=[];
  for(let j=1;j<edges.length;j++){
    const a=edges[j-1]+90,b=edges[j]-145;
    const count=long?2:1;
    const cut=a+(b-a)*(.32+.36*passageDice(i,j,61));
    for(let n=0;n<count;n++){
      const kind=passageWeather(pack,long,i,(j-1)*count+n);
      out.push({kind,from:n?cut:a,until:n<count-1?cut-125:b,force:long ? 1 : .88});
    }
  }
  return out;
}
function tickFront(g,dt){
  const p=g.player,x=p.x+10;
  const zone=g.level[FRONTS]?.find(f=>x>=f.from&&x<f.until);
  if(!zone){
    if(g.front)g.sound?.weatherMix?.(null,0);
    g.front=null;return;
  }
  if(g.front?.zone!==zone)g.front={zone,age:0,kind:zone.kind};
  const f=g.front;
  f.age+=dt;
  const phase=f.age%5.6;
  // An approach cue, a gust with soft edges, then a full lull to cross.
  f.phase=phase<.68?'warn':phase<3.56?'active':'lull';
  f.strength=zone.force*Math.max(0,Math.min(1,(phase-.68)/.45,(3.56-phase)/.68,
    (zone.until-x)/75,(x-zone.from)/75));
  f.bar=f.phase==='warn'?phase/.68:f.phase==='active'?(3.56-phase)/2.88:(5.6-phase)/2.04;
  if(!g._isGhost)g.sound?.weatherMix?.(zone.kind,f.strength);
}
function exposedGround(g,input){
  const f=g.front,p=g.player;
  if(!f?.strength||!p.onGround||g.gravityDir!==1||g.frameFrictionMode!=='normal'||
     input.jumpPressed||p.jumpBufferTimer>0)return 0;
  // Leave braking space before a lip, steps, lava, a disappearing floor or
  // the end of a platform. Keep authored ice/mud and airborne motion intact.
  const row=Math.round((p.y+p.h)/30),tiles=g.level.tiles;
  for(let col=Math.floor((p.x-62)/30);col<=Math.floor((p.x+p.w+62)/30);col++){
    if(tiles[row]?.[col]!==1||tiles[row-1]?.[col]!==0)return 0;
  }
  return f.strength;
}
