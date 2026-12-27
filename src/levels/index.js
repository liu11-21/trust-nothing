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
for(const lv of ALL_LEVELS){
  const add=(...items)=>lv.traps.push(...items);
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
}
