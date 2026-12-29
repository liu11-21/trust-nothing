// Tiny original cabinet decals. Draw once at native pixel size, not on every frame.
const ARCADE_DECALS={
  miner:[
    '........#####.....',
    '.......#ccccb#..w.',
    '......#cbbbbby#wYw',
    '......#bbbbbyw#.w.',
    '.....#nnnnnnnyy#..',
    '......#ff#ff#f#...',
    '......#ff#ff#f#...',
    '.rr...#fffffff#...',
    '..orrr#rrrrrr#....',
    '....r#bbccbbb#....',
    '.....#b#cbbb#f#...',
    '......#bbbbbn#....',
    '......#nn##nn#....',
    '.....####..####...',
    '..................',
    '..yyyyyyyyyyyyyy..',
    '..ooosoooosoooos..',
    '..ssssssssssssss..'
  ],
  mimic:[
    '.....w............',
    '....wYw......w....',
    '.....w......wYw...',
    '....########.w....',
    '...#yyyyyyyyyy#...',
    '..#yosoooooosoy#..',
    '..#yo#yyyyyy#oy#..',
    '..#yyyyyyyyyyyy#..',
    '...#ww#ww#ww#w#...',
    '...#nw#nwn#wnn#...',
    '...#nnrrrnwnnn#...',
    '..#yyyyywwyyyyy#..',
    '..#yosoo##oosoy#..',
    '..#ysssyyysssyy#..',
    '...############...',
    '..yyyyyyyyyyyyyy..',
    '..ooosoooosoooos..',
    '..ssssssssssssss..'
  ]
};
function drawArcadeDecals(root){
  const ink={'#':'#070e25',n:'#31315a',c:'#6cffff',b:'#2189d4',f:'#ffdfa7',
    r:'#ff4258',o:'#ed793a',s:'#943a43',y:'#ffbe4a',Y:'#fff09e',w:'#fffbe0'};
  for(const [id,rows] of Object.entries(ARCADE_DECALS)){
    const c=root.querySelector('#arcade-'+id)?.getContext('2d');
    if(!c)continue;
    rows.forEach((row,y)=>[...row].forEach((ch,x)=>{
      if(ink[ch]){c.fillStyle=ink[ch];c.fillRect(x,y,1,1);}
    }));
  }
  const c=root.querySelector('#arcade-clear')?.getContext('2d');
  if(!c)return;
  const font={
    S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],A:[14,17,17,31,17,17,17],
    G:[15,16,16,23,17,17,14],E:[31,16,16,30,16,16,31],C:[15,16,16,16,16,16,15],
    L:[16,16,16,16,16,16,31],R:[30,17,17,30,20,18,17]
  };
  for(const shadow of [true,false]){
    [...'STAGE CLEAR'].forEach((ch,i)=>font[ch]?.forEach((row,y)=>{
      c.fillStyle=shadow?'#922851':y<2?'#fff5bc':y<5?'#ffd45a':'#ff954b';
      for(let x=0;x<5;x++)if(row&(16>>x))c.fillRect(17+6*i+x,y+1+(shadow?1:0),1,1);
    }));
  }
  for(let i=0;i<3;i++){
    c.fillStyle=['#2dd6de','#6094de','#e86285'][i];
    c.fillRect(1+i*3,2+i*2,12-i*3,1);
    c.fillRect(86,2+i*2,12-i*3,1);
  }
}
