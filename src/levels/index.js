// Master index of all 50 handcrafted levels across 6 chapters
const CHAPTER_PALETTES = {
  1: { // False Paradise
    skyTop: '#38bdf8', skyBot: '#bae6fd',
    far: '#7dd3fc', mid: '#34d399', near: '#10b981',
    tileMain: '#4d7c0f', tileTop: '#84cc16', tileDark: '#365314', tileBorder: '#1a2e05',
    accent: '#fde047', particle: '#fef08a', particleType: 'pollen'
  },
  2: { // Eerie Forest
    skyTop: '#0f172a', skyBot: '#134e4a',
    far: '#115e59', mid: '#0f766e', near: '#064e3b',
    tileMain: '#1e3a2f', tileTop: '#2dd4bf', tileDark: '#0f241d', tileBorder: '#042f2e',
    accent: '#5eead4', particle: '#a7f3d0', particleType: 'firefly'
  },
  3: { // Clockwork Castle
    skyTop: '#1c1917', skyBot: '#44403c',
    far: '#292524', mid: '#57534e', near: '#3f3f46',
    tileMain: '#52525b', tileTop: '#a1a1aa', tileDark: '#27272a', tileBorder: '#18181b',
    accent: '#f59e0b', particle: '#fbbf24', particleType: 'dust'
  },
  4: { // Frost & Flame
    skyTop: '#0c4a6e', skyBot: '#7c2d12',
    far: '#1e3a8a', mid: '#9a3412', near: '#431407',
    tileMain: '#334155', tileTop: '#7dd3fc', tileDark: '#1e293b', tileBorder: '#0f172a',
    accent: '#fb923c', particle: '#e0f2fe', particleType: 'snow_ember'
  },
  5: { // Chaos Dimension
    skyTop: '#09090b', skyBot: '#3b0764',
    far: '#581c87', mid: '#7e22ce', near: '#1e1b4b',
    tileMain: '#312e81', tileTop: '#e879f9', tileDark: '#1e1b4b', tileBorder: '#09090b',
    accent: '#22d3ee', particle: '#f0abfc', particleType: 'glitch'
  },
  6: { // Collapse of Trust
    skyTop: '#0a0a0a', skyBot: '#450a0a',
    far: '#7f1d1d', mid: '#991b1b', near: '#27272a',
    tileMain: '#27272a', tileTop: '#f43f5e', tileDark: '#18181b', tileBorder: '#09090b',
    accent: '#fbbf24', particle: '#fda4af', particleType: 'shard'
  }
};
const ALL_LEVELS = [
  ...buildChapter1(),
  ...buildChapter2(),
  ...buildChapter3(),
  ...buildChapter4(),
  ...buildChapter5(),
  ...buildChapter6()
];
// Hand-placed feints. Never attach a damaging output to a scare.
// The short overhead trip strips leave the intended low route open. The
// second value is the beam height in world space, not a new jump target.
const TRIP_STRIPS={
  '1-4':[495,240,60], '1-7':[645,315,60], '2-4':[360,285,60],
  '2-7':[885,255,60], '3-1':[270,315,60], '3-8':[1110,420,60],
  '4-5':[945,330,90], '5-4':[285,375,60], '6-1':[870,315,60],
  '6-7':[900,420,90], '6-9':[855,450,60]
};
for(const lv of ALL_LEVELS){
  scoreGambit(lv);
  lv[FRONTS]=storyFront(lv);
  // Story ambushes read the current body, never predicted movement.
  for(const t of lv.traps){
    if(['hidden_spike','disappear_floor','falling_spike','drop_ceiling'].includes(t.type)){
      t.props={...t.props,ambush:true};
    }
  }
  const add=(...items)=>lv.traps.push(...items);
  if(TRIP_STRIPS[lv.id]){
    const [x,y,w]=TRIP_STRIPS[lv.id];
    const wire=jumpWire(x,y+42,w);
    wire.id='overhead';
    wire.props.contactStrip=true;
    wire.props.catchAt=[13,24,33,16,27][(lv.chapter+lv.index)%5];
    add(wire);
    if(['2-7','3-8','5-4','6-9'].includes(lv.id)){
      // The next jump edge, not the player's position, selects the branch.
      wire.chainTo='echoSwitch';
      const fork=relayAt('echoSwitch',x,y-31,'echoMask',.56,true);
      fork.props.jumpTo='echoDrop';
      add(fork,scareAt('echoMask',x+30,y-90,lv.chapter%3,true),
        {id:'echoDrop',type:'falling_spike',x:x-162,y:Math.max(48,y-195),w:26,h:34,props:{range:0}});
    }
  }
  const link=(from,to)=>{lv.traps.find(t=>t.id===from).chainTo=to;};
  switch(lv.id){
    case '1-1': add(scareAt('boo',326,346));break;
    case '1-5': add(scareAt('boo',185,415,1));break;
    case '1-7': link('cs1','boo');add(scareAt('boo',690,360,2,true));break;
    case '2-1': link('fp1','boo');add(scareAt('boo',285,330,1,true));break;
    case '2-5':
      link('pb1','relay');
      add(relayAt('relay',906,426,'boo',.45,true),scareAt('boo',945,345,2,true),
        {id:'thorn',type:'falling_spike',x:1090,y:95,w:26,h:34,props:{range:0}});
      lv.traps.find(t=>t.id==='relay').props.jumpTo='thorn';break;
    case '2-6': link('rest','boo');add(scareAt('boo',755,275,0,true));break;
    case '3-4': link('cs1','boo');add(scareAt('boo',420,470,1,true));break;
    case '3-6': link('bs1','boo');add(scareAt('boo',545,303,2,true));break;
    case '4-4':
      link('cr1','relay');
      add(relayAt('relay',624,486,'boo',.48,true),scareAt('boo',675,395,0,true),
        {id:'backstab',type:'falling_spike',x:528,y:150,w:26,h:34,props:{range:0}});
      lv.traps.find(t=>t.id==='relay').props.jumpTo='backstab';break;
    case '4-7': add(scareAt('boo',703,340,2));break;
    case '5-1': add(scareAt('boo',345,356,1));break;
    case '5-5': link('sh1','relay');add(relayAt('relay',273,486,'boo',.48,true),scareAt('boo',330,395,0,true));break;
    case '6-2': add(scareAt('boo',741,356,2));break;
    case '6-7': link('ch4','boo');add(scareAt('boo',685,348,1,true));break;
    case '6-9': add(scareAt('boo',993,398));break;
  }
  if(['1-1','1-7','2-4','3-4','4-1','5-6','6-1'].includes(lv.id)){
    const spike=lv.traps.find(t=>t.type==='hidden_spike');
    if(spike){
      const counter=grudgeSpike('retort',spike.x-126,spike.y+spike.h);
      counter.onRetryCounter.range=48;
      // Punish an early panic jump on the ice, not the necessary second
      // jump over the lava. Keep the memory anchored to the landing spike.
      if(lv.id==='4-1'){
        counter.onRetryCounter.range=19;
        counter.onRetryCounter.tripX=726;
        counter.x=739;counter.w=62;
      }
      add(counter);
    }
  }
  lv[PINCERS]=storyPincers(lv);
}
