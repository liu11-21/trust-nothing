// 9 x 9 cartridge stamps. Icons contain only fixed local geometry.
const CABINET_STAMPS={
  menu:[16,56,124,254,511,238,238,238,238],
  chapters:[508,388,500,398,500,384,384,384,448],
  multiplayer:[198,495,495,198,0,198,495,495,495],
  settings:[16,186,254,455,455,455,254,186,16],
  modes:[28,56,112,254,60,56,48,32,64],
  trophy:[124,511,365,365,254,56,16,56,124],
  skull:[124,254,511,313,313,495,254,108,108],
  key:[112,136,136,138,126,20,14,4,0],
  unknown:[124,198,198,12,24,16,0,16,16],
  lock:[56,68,68,68,254,238,238,254,254],
  gem:[0,254,341,511,254,124,56,16,0],
  extra:[32,48,52,118,254,495,455,238,124],
  archive:[511,511,257,511,257,313,257,257,511],
  boss:[257,387,455,511,511,313,511,238,68],
  daily:[68,511,325,511,257,313,297,313,511],
  echo:[0,124,198,273,313,273,198,124,0],
  endless:[0,0,198,297,273,297,198,0,0],
  time:[124,198,273,273,281,261,257,198,124],
  editor:[6,15,30,60,120,240,224,448,384]
};
function cabinetIcon(name){
  const rows=CABINET_STAMPS[name]||CABINET_STAMPS.gem;
  let path='';
  rows.forEach((row,y)=>{
    for(let x=0;x<9;x++)if(row&(256>>x))path+='M'+x+' '+y+'h1v1h-1Z';
  });
  return '<svg class="cabinet-icon" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';
}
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

// Distinct palettes for hills, forest, foundry, ice, circuitry and twilight.
// The same texture and cap are used for real and disguised platforms.
const CART_COLORS=[
  ['#2877c3','#56bce9','#a0e6ef','#ffebae','#76b6ab','#489887','#286f6c','#fffae2','#b95438','#f7924b','#6bcf54','#d5fa77'],
  ['#211d58','#394383','#5766a1','#ac9ac3','#425382','#284e69','#18324b','#fff0b9','#544478','#9778a0','#1d947b','#75edab'],
  ['#612651','#b34352','#f77d4b','#ffce74','#a84b49','#743851','#452342','#ffe385','#a83d35','#ff9952','#ce6a30','#ffdb78'],
  ['#404c9b','#6399d1','#99c6ec','#f8e2dc','#82a8cf','#5a78ae','#3a548b','#fffbf1','#475785','#869add','#70b7df','#e2ffff'],
  ['#161638','#26346d','#345d99','#548dbc','#2a467c','#243462','#171e46','#7ffff1','#235478','#46abb6','#1694ad','#82ffde'],
  ['#241444','#502864','#973d80','#ff9787','#71356f','#55255b','#351d49','#ffdb85','#753161','#cc6492','#c34473','#ffa483']
];
const CART_TILES=CART_COLORS.map(p=>({
  ink:'#18112c',mortar:'#35203e',faces:[p[8],p[8],p[8],p[9]],hi:p[9],side:p[9],
  shade:'#411d4166',chip:'#26152e',capMain:p[10],capDark:'#1c203c99',capHi:p[11]
}));
function cartridgeSky(c,ch,cam,w,h,quiet){
  const p=CART_COLORS[ch-1]||CART_COLORS[0];
  c.save();
  const unit=h/180,span=w/unit;
  c.scale(unit,unit);
  const rect=(x,y,b,d,col)=>{c.fillStyle=col;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(b),Math.ceil(d));};
  // Palette bands and stippled transitions instead of smoothed gradients.
  rect(-16,-16,span+32,212,p[0]);
  for(let j=1;j<4;j++){
    const y=18+28*j;
    rect(-16,y,span+32,190-y,p[j]);
    for(let x=-12;x<span+12;x+=4){rect(x,y-1,2,1,p[j]);rect(x+2,y+1,1,1,p[j-1]);}
  }
  const off=quiet?0:cam/unit;
  const sunX=span*.72;
  for(let j=-14;j<=14;j++){
    const v=Math.round(Math.sqrt(210-j*j));
    rect(sunX-v,43+j,2*v,1,p[7]);
    if(ch===2||ch===6)rect(sunX-v+6,43+j-4,2*v,1,p[0]);
  }
  for(let i=0;i<17;i++){
    const x=(i*79+16)%span,y=12+i*31%48;
    if(ch===1||ch===4){
      if(i>5)continue;
      rect(x-13,y+2,32,3,p[7]);rect(x-8,y-2,18,5,p[7]);rect(x-4,y-5,9,4,p[7]);
    }else{
      rect(x,y,1,1,p[7]);if(i%4===0){rect(x-1,y,3,1,p[7]);rect(x,y-1,1,3,p[7]);}
    }
  }
  for(let layer=0;layer<3;layer++){
    const shift=Math.floor(off*[.05,.12,.22][layer]),step=[52,44,36][layer];
    const color=p[layer+4];
    for(let n=Math.floor(shift/step)-1;n*step-shift<span+16;n++){
      const x=n*step-shift,y=76+layer*25+Math.abs(n*19+ch*11)%29-12;
      if(ch===1||ch===4){
        for(let j=0;j<10;j++){
          const edge=ch===4?j*3:Math.floor(22*Math.sqrt(j/10));
          rect(x-edge,y+3*j,2*edge+6,4,color);
          if(ch===4&&j<4)rect(x-edge,y+3*j,2*edge+6,3,p[7]);
        }
        rect(x-step/2,y+30,step+6,110,color);
        if(ch===1&&layer===1){
          rect(x+6,y-8,3,17,color);rect(x+3,y-10,9,8,color);rect(x+5,y-14,5,5,color);
        }
      }else if(ch===2){
        for(const u of [0,18,32]){
          const t=y+(u*3)%23;
          rect(x+u,t,3,95,color);
          for(let j=0;j<7;j++)rect(x+u-j*2,t+j*4,4+j*4,6,color);
        }
        rect(x,y+42,step,76,color);
      }else{
        rect(x,y,step-6,125,color);
        rect(x+6,y-6,step-18,8,color);
        if(ch===3){
          rect(x+8,y-21,7,22,color);rect(x+6,y-22,11,4,color);
          rect(x+21,y-15,5,16,color);rect(x+20,y-16,7,3,color);
        }else if(ch===5){
          rect(x+9,y-21,2,16,color);rect(x+8,y-22,4,3,p[7]);
          rect(x+step-6,y+13,7,3,color);
        }else{
          for(let j=0;j<4;j++)rect(x+3+j*7,y-11,4,13,color);
          rect(x-3,y,step,4,color);
        }
        for(let j=0;j<6;j++)if((n+j)%3!==0)rect(x+5+j%3*7,y+6+Math.floor(j/3)*7,3,4,layer===2?p[7]:p[3]);
      }
    }
  }
  c.restore();
}
function cartridgeExit(ctx,x,y,w,h,locked){
  const r=(a,b,u,v,col)=>{ctx.fillStyle=col;ctx.fillRect(Math.floor(x+a),Math.floor(y+b),u,v);};
  const ink='#150e2b',rim=locked?'#9186b1':'#4cebb8',light=locked?'#ffd275':'#c9ffb3';
  r(-2,3,w+4,h-3,ink);r(2,-2,w-4,6,ink);
  r(1,5,w-2,h-5,rim);r(4,1,w-8,6,rim);r(5,7,w-10,h-7,'#273054');
  r(3,3,w-6,2,light);r(2,8,2,h-9,light);
  for(let u=6;u<w-7;u+=6)r(u,7,3,3,light);
  const a=Math.floor(w/2),b=Math.floor(h*.55);
  if(locked){
    r(a-4,b-7,8,7,light);r(a-2,b-5,4,5,ink);r(a-6,b-1,12,8,light);r(a-1,b+1,2,4,ink);
  }else{
    r(a-7,b-2,12,4,light);
    for(let j=0;j<4;j++)r(a+j*2,b-7+j*2,2,14-j*4,light);
  }
  r(0,h-3,w,3,rim);
}

// Cosmetic cartridge labels, deliberately independent of trap locations.
function drawCartLabels(grid,selected){
  for(const canvas of grid.querySelectorAll('.cart-label')){
    const btn=canvas.parentElement;
    const index=Number(btn.dataset.mid??btn.dataset.idx);
    const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    canvas.width=Math.round(48*Math.max(2,Math.min(18,ratio)));
    const c=canvas.getContext('2d');
    c.imageSmoothingEnabled=false;
    if(selected<=0){
      const pack=Math.floor(index/(selected<0?2:4));
      passageSky(c,{mid:{pack,long:selected<0},cameraX:index*111},canvas.width,canvas.height,0,false,true);
    }else cartridgeSky(c,selected,index*37,canvas.width,canvas.height,false);
    const base=canvas.height-6;
    for(let j=0;j<Math.ceil(canvas.width/14);j++){
      const y=base-((j*13+index*3)%7);
      c.fillStyle='#14142a';c.fillRect(j*14,y,14,14);
      c.fillStyle='#3d3251';c.fillRect(j*14+1,y+2,12,3);
    }
    const x=12+Math.floor((.16+((index*37)%70)/100)*(canvas.width-32));
    c.fillStyle='#191731';c.fillRect(x,base-20,2,20);
    c.fillStyle='#ffde6e';c.fillRect(x-1,base-21,4,3);
    c.fillStyle='#ff4b64';c.fillRect(x+2,base-18,10,6);c.fillRect(x+12,base-17,3,4);
  }
}
