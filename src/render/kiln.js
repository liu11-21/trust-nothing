// All artwork generated locally. The texture is shared across visible tile runs.
const CHAPTER_BRICK_THEMES = {
  1: { ink:'#1e1a18', mortar:'#453429', faces:['#8f5d38','#a16b40','#845433','#96623a'], hi:'#c48a58', side:'#ba7f4f', shade:'#6e4426', chip:'#4c2e1c', capMain:'#5a7f46', capHi:'#80ab62', capDark:'#3b592c', bgTop:'#d7ead5', bgBot:'#f3e0b8', sil:'rgba(45,68,40,0.13)' },
  2: { ink:'#141920', mortar:'#2d3540', faces:['#4f5b6b','#5c697a','#485363','#556272'], hi:'#8190a3', side:'#748396', shade:'#3a4452', chip:'#29313d', capMain:'#3f6a61', capHi:'#5c9184', capDark:'#284740', bgTop:'#98b3c2', bgBot:'#cbd9cf', sil:'rgba(24,38,48,0.14)' },
  3: { ink:'#201416', mortar:'#50251e', faces:['#8f4127','#a34e2d','#883b24','#994629'], hi:'#bd6840', side:'#b05b36', shade:'#75301f', chip:'#52251c', capMain:'#783521', capHi:'#ae5832', capDark:'#54251d', bgTop:'#e8c6a5', bgBot:'#f5d8b2', sil:'rgba(60,28,22,0.13)' },
  4: { ink:'#141822', mortar:'#323244', faces:['#56516b','#645e7b','#4f4a64','#5d5773'], hi:'#8a83a6', side:'#7b7494', shade:'#3f3b52', chip:'#2d293b', capMain:'#7c5869', capHi:'#a87d8f', capDark:'#523845', bgTop:'#b8c8db', bgBot:'#e3c3b6', sil:'rgba(38,32,54,0.13)' },
  5: { ink:'#0f1b20', mortar:'#1e3740', faces:['#2d5963','#356873','#295059','#31606b'], hi:'#5696a3', side:'#488591', shade:'#1f4048', chip:'#173036', capMain:'#247380', capHi:'#45a6b5', capDark:'#174d57', bgTop:'#9dc5cc', bgBot:'#d5e4e2', sil:'rgba(14,48,56,0.13)' },
  6: { ink:'#1b121e', mortar:'#3d263b', faces:['#6e4361','#7f4e70','#643c58','#764868'], hi:'#a86e96', side:'#965e85', shade:'#502f46', chip:'#392032', capMain:'#8a4b5c', capHi:'#bc7386', capDark:'#5c2f3c', bgTop:'#c4adc7', bgBot:'#e8c5bd', sil:'rgba(48,22,50,0.14)' }
};
function kilnPattern(ctx, theme = null){
  const t=theme||{ink:'#201416',mortar:'#50251e',faces:['#8f4127','#a34e2d','#883b24','#994629'],hi:'#bd6840',side:'#b05b36',shade:'#75301f',chip:'#52251c'};
  const c=document.createElement('canvas');c.width=288;c.height=180;
  const a=c.getContext('2d'),ink=t.ink;
  let seed=421;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  const box=(x,y,w,h,color)=>{a.fillStyle=color;a.fillRect(x,y,w,h);};
  box(0,0,c.width,c.height,ink);
  for(let j=0;j<10;j++){
    const y=j*18;
    for(let i=0;i<8;i++){
      const x=i*36+(j%2?18:0),shade=rnd(4);
      const face=t.faces[shade];
      const chip=rnd(5),pore=rnd(21);
      for(const X of [x,x-288]){
        box(X+3,y+1,30,16,t.mortar);box(X+1,y+3,34,12,t.mortar);
        box(X+2,y+2,31,12,face);box(X+4,y+1,27,14,face);
        box(X+4,y+1,26,2,t.hi);box(X+2,y+3,2,7,t.side);
        box(X+29,y+4,4,10,t.shade);box(X+20,y+12,10,2,t.shade);
        box(X+6+pore,y+8,3,2,t.shade);
        if(!chip){box(X+25,y+1,5,3,t.chip);box(X+23,y+3,3,4,t.mortar);}
        if(chip===1){box(X+5,y+13,7,3,t.ink);box(X+8,y+11,4,2,t.mortar);}
      }
    }
  }
  return ctx.createPattern(c,'repeat');
}
function drawChapterBrickBackdrop(ctx, ch, theme, cameraX, vw, vh){
  const g=ctx.createLinearGradient(0,0,0,vh);
  g.addColorStop(0,theme.bgTop);g.addColorStop(1,theme.bgBot);
  ctx.fillStyle=g;ctx.fillRect(-16,-16,vw+32,vh+32);
  const off=((cameraX*0.12)%320+320)%320;
  ctx.save();ctx.fillStyle=theme.sil;
  for(let x=-off-160;x<vw+320;x+=160){
    const by=vh*0.72;
    if(ch===1){
      ctx.beginPath();ctx.arc(x+80,by+85,125,Math.PI,0);ctx.fill();
    }else if(ch===2){
      ctx.beginPath();ctx.moveTo(x+30,by+95);ctx.lineTo(x+60,by-35);ctx.lineTo(x+90,by+95);ctx.fill();
      ctx.beginPath();ctx.moveTo(x+95,by+95);ctx.lineTo(x+120,by-5);ctx.lineTo(x+145,by+95);ctx.fill();
    }else if(ch===3){
      ctx.fillRect(x+20,by-50,24,vh);ctx.fillRect(x+116,by-50,24,vh);
      ctx.beginPath();ctx.arc(x+80,by-50,60,Math.PI,0);ctx.fill();
    }else if(ch===4){
      ctx.beginPath();ctx.moveTo(x,by+120);ctx.lineTo(x+52,by-55);ctx.lineTo(x+100,by+20);ctx.lineTo(x+132,by-32);ctx.lineTo(x+160,by+120);ctx.fill();
    }else if(ch===5){
      ctx.fillRect(x+18,by-68,36,vh);ctx.fillRect(x+68,by-24,28,vh);ctx.fillRect(x+110,by-92,38,vh);
    }else{
      ctx.fillRect(x+26,by-78,28,96);ctx.fillRect(x+22,by+28,34,vh);
      ctx.fillRect(x+104,by-48,26,64);ctx.fillRect(x+108,by+32,26,vh);
    }
  }
  ctx.restore();
}
function kilnSpike(ctx,t){
  const steps=Math.ceil(t.h/2);
  if(steps<1)return;
  ctx.save();ctx.translate(Math.round(t.x+t.w/2),t.y);ctx.scale(1,t.down?1:-1);
  for(let i=0;i<steps;i++){
    const w=Math.ceil(t.w*.5*(steps-i)/steps),y=i*2;
    ctx.fillStyle='#241c20';ctx.fillRect(-w,y,w*2,2.65);
    if(w>2){
      ctx.fillStyle='#99999f';ctx.fillRect(-w+2,y,2*w-4,2.65);
      ctx.fillStyle='#edecec';ctx.fillRect(0,y,w-2,2.65);
      if(w>6){ctx.fillStyle='#fffdf6';ctx.fillRect(w-6,y,3,2.65);}
    }
  }
  ctx.fillStyle='#251c21';ctx.fillRect(-t.w/2,0,t.w,2);
  ctx.restore();
}
function kilnCap(ctx,px,v,theme=null){
  const edge=theme?theme.ink:'#281719',main=theme?theme.capMain:'#783521',dark=theme?theme.capDark:'#54251d',hi=theme?theme.capHi:'#ae5832';
  ctx.fillStyle=edge;ctx.fillRect(px,v,30,10);
  ctx.fillStyle=main;ctx.fillRect(px,v+2,30,6);
  for(let n=0;n<3;n++){
    ctx.fillStyle=dark;ctx.fillRect(px+10*n,v+2,2,3);ctx.fillRect(px+10*n+2,v+5,2,3);
    ctx.fillStyle=hi;ctx.fillRect(px+10*n+4,v+2,4,2);
  }
}
function kilnWalls(ctx,lv,engine,viewW,viewH,pattern,theme=null){
  const x0=Math.floor(engine.cameraX/30)-1,x1=Math.ceil((engine.cameraX+viewW)/30)+1;
  const y0=Math.floor(engine.cameraY/30)-1,y1=Math.ceil((engine.cameraY+viewH)/30)+1;
  const cell=(x,y)=>lv.tiles[y]?.[x]??(lv[KILN]||lv[MIDWAY]?1:0);
  const wall=(x,y)=>[1,2,3].includes(cell(x,y));
  const edge=theme?theme.ink:'#281719';
  for(let y=y0;y<=y1;y++){
    for(let x=x0;x<=x1;){
      const u=x*30,v=y*30;
      if(!wall(x,y)){
        if(cell(x,y)===4)kilnSpike(ctx,{x:u,y:v+30,w:30,h:30});
        if(cell(x,y)===5){ctx.fillStyle='#e64716';ctx.fillRect(u,v,30,30);ctx.fillStyle='#ffbb48';ctx.fillRect(u,v,30,5);}
        x++;continue;
      }
      const from=x;
      while(x<=x1&&wall(x,y))x++;
      const w=(x-from)*30;
      ctx.fillStyle=pattern;ctx.fillRect(u,v,w,30);
      ctx.fillStyle=edge;
      if(!wall(from-1,y))ctx.fillRect(u,v,3,30);
      if(!wall(x,y))ctx.fillRect(u+w-3,v,3,30);
      for(let i=from;i<x;i++){
        const px=i*30;
        if(!wall(i,y-1))kilnCap(ctx,px,v,theme);
        if(!wall(i,y+1)){ctx.fillStyle=edge;ctx.fillRect(px,v+27,30,3);}
      }
    }
  }
}
function kilnScene(ctx,g,pattern,quiet){
  const k=g.kiln;
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  for(let i=1;i<KILN_STOPS.length;i++){
    const [x,y]=KILN_STOPS[i],on=i<=k.stop;
    box(x-19,y-32,38,32,'#271b1d');box(x-16,y-29,32,26,'#ffce57');
    box(x-12,y-25,24,20,'#5f331f');box(x-10,y-23,20,16,on?'#34d399':'#db2927');
    box(x-8,y-21,10,4,on?'#a6ffee':'#ff9873');
    ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillStyle='#52251f';ctx.fillText('SAVE',x,y-38);
  }
  for(const x of [2540,3210]){
    const up=x===2540;
    ctx.save();ctx.translate(x,375);ctx.scale(1,up?1:-1);
    for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      box(-2-i*3,-36+j*26+i*3,5,5,'#156484');box(-2+i*3,-36+j*26+i*3,5,5,'#156484');
    }
    ctx.restore();
  }
  for(const block of kilnBlocks(k)){
    const {x,y,w,h}=block;
    ctx.save();ctx.translate(x,Math.round(y));
    box(0,0,w,h,pattern);ctx.strokeStyle='#351c1b';ctx.lineWidth=3;ctx.strokeRect(1,1,w-2,h-2);
    const base=block.up?7:h-11;
    for(const a of [6,w-10])box(a,base,4,4,'#e29b52');
    ctx.restore();
  }
  for(const t of kilnTeeth(g))kilnSpike(ctx,t);
  // Four-toothed loose brick tumbles out of the stairs, then drops below the floor.
  if(k.blade>.25&&k.blade<1.49){
    const b=kilnBlade(k);ctx.save();ctx.translate(b.x,b.y);ctx.rotate(quiet?0:b.angle);
    for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);kilnSpike(ctx,{x:-16,y:-16,w:32,h:24});}
    box(-16,-16,32,32,pattern);ctx.strokeStyle='#231517';ctx.lineWidth=3;ctx.strokeRect(-16,-16,32,32);
    box(-4,-4,8,8,'#d78836');ctx.restore();
  }
  const e=g.exitPos;
  if(k.door>0&&k.door<1.6){
    const step=Math.sin(k.door*34)*7;
    box(e.x+5+step,e.y+44,10,7,'#291820');box(e.x+24-step,e.y+44,10,7,'#291820');
  }
  // Small, outlined reactions instead of a full-width overlay.
  const p=g.player,dead=!p.alive;
  if(dead||k.life>0){
    const msg=dead?(g.lang==='zh-TW'?'哎呀！':'OUCH!'):k.callout;
    const y=p.y+(g.gravityDir>0?-18:52)-(dead?(1-p.deathTimer/.28)*22:0);
    ctx.save();ctx.textAlign='center';ctx.lineJoin='round';ctx.font='900 17px sans-serif';
    ctx.strokeStyle='#361e1c';ctx.lineWidth=4;ctx.strokeText(msg,p.x+10,y);
    ctx.fillStyle='#ffe95b';ctx.fillText(msg,p.x+10,y);ctx.restore();
  }
}
// Pipo's lantern hood and scarf, drawn on a 2 px grid.
function kilnRunner(ctx,g){
  const p=g.player,h=g.getPlayerHitbox(),tick=Math.floor(p.animTimer*12)%4;
  ctx.save();ctx.translate(Math.round(h.x+h.w*.5),Math.round(h.y+h.h*.5));
  ctx.scale(p.facing*g.playerScale,g.gravityDir*g.playerScale);
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x*2,y*2,w*2,h*2);};
  const ink='#211831',cloth='#185486',light='#55c6d9';
  const stride=p.onGround?(Math.abs(p.vx)>5?[2,0,-2,0][tick]:0):2;
  rect(-4-stride,4,3,2,ink);rect(1+stride,4,3,2,ink);
  rect(-4,0,8,5,ink);rect(-3,1,6,3,cloth);rect(-2,1,2,2,light);
  rect(-5,-4,10,5,ink);rect(-4,-6,8,3,ink);rect(-3,-7,6,2,ink);
  rect(-3,-5,6,2,cloth);rect(-2,-6,4,1,light);
  rect(-2,-3,6,3,'#ffe3ad');rect(0,-3,1,2,ink);rect(3,-3,1,2,ink);
  rect(1,-6,3,3,ink);rect(2,-6,2,2,'#ffca3c');rect(2,-6,1,1,'#fff4bb');
  rect(-5,0,8,1,'#f34321');rect(-7,-1,3,2,'#d7331c');rect(-9,tick%2?-2:-1,3,2,'#ff6226');
  rect(3,2,2,2,ink);rect(4,2,1,1,'#ffe3ad');ctx.restore();
}
