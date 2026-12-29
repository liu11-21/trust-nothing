// World-space layers stay below the runner and all HUD text. Weather uses
// simulation time so it freezes on pause. No particles enter the physics pool.
function drawFront(ctx,g,w,h,quality,soft){
  const f=g.front;if(!f||f.phase==='lull')return;
  const k=f.kind,sky=SKY_TYPES[k],px=g.player.x+10,py=g.player.y+13;
  const x=Math.floor(g.cameraX),y=Math.floor(g.cameraY),s=f.strength;
  const t=soft?0:f.age;
  const mod=(v,n)=>((v%n)+n)%n;
  const night=k==='dusk',fog=k==='fog',snow=k==='frost',dust=k==='dust',wind=k==='wind',rain=k==='rain';
  const tint=night?'#080e22':fog?'#d4e2eb':snow?'#d8ebff':dust?'#b57534':wind?'#30756e':'#122f59';
  const mist=night ? .94 : fog ? .87 : snow ? .55 : dust ? .68 : wind ? .24 : .42;
  ctx.save();
  if(s>.005){
    // Preserve the landing and a small forward cone; the distant route is obscured.
    const lead=g.player.facing*32,ox=px+lead;
    const shade=ctx.createRadialGradient(ox,py,102,ox,py,Math.max(240,Math.min(340,w*.47)));
    shade.addColorStop(0,tint+'00');shade.addColorStop(.52,tint+'b8');shade.addColorStop(1,tint);
    ctx.fillStyle=shade;ctx.globalAlpha=s*mist*(soft ? .33 : 1);ctx.fillRect(x-4,y-4,w+8,h+8);
    if(night){
      ctx.globalAlpha=.23*s;
      const glow=ctx.createRadialGradient(px,py,3,px,py,99);
      glow.addColorStop(0,'#ffdc8a');glow.addColorStop(1,'#ffdc8a00');
      ctx.fillStyle=glow;ctx.fillRect(px-100,py-100,200,200);
    }
  }
  const count=(quality==='low'||soft?19:rain?114:fog?24:65);
  for(let j=0;j<count;j++){
    const layer=1+(j%4)*.23;
    const dx=wind?-232:rain?-91:snow?-70:dust?-158:fog?-21:13;
    const dy=wind?12:rain?354:snow?105:dust?-18:fog?2:-18;
    const a=x+mod(71*j+j*j*17+t*dx*layer-x*.32,w+64)-32;
    const b=y+mod(43*j+j*j*29+t*dy*layer+Math.sin(t*2+j)*6-y*.14,h+36)-18;
    if(Math.abs(a-px)<82&&Math.abs(b-py)<68)continue;
    ctx.globalAlpha=(f.phase==='warn' ? .17 : .14+.55*s)*(soft ? .4 : 1);
    ctx.fillStyle=sky[2];
    if(rain){
      ctx.strokeStyle=j%3?'#bce0ff':'#678ea9';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a-4*layer,b+14*layer);ctx.stroke();
    }else if(fog){
      ctx.globalAlpha*=.29;ctx.fillStyle='#e8f6ff';
      ctx.fillRect(a-35,b,77,7);ctx.fillRect(a-19,b-5,46,6);
    }else if(wind){
      ctx.fillStyle=j%4?'#f5f5ca':'#598647';
      ctx.fillRect(a,b,j%4?23*layer:8,2);
      if(j%4===0)ctx.fillRect(a+3,b-2,4,6);
    }else if(snow){
      ctx.fillStyle='#fff';ctx.fillRect(a-2,b,6,2);ctx.fillRect(a,b-2,2,6);
    }else if(dust){
      ctx.fillStyle=j%2?'#f7d39b':'#70472f';ctx.fillRect(a,b,layer*6,2.5);
    }else{
      ctx.fillStyle='#ffe499';ctx.fillRect(a,b,2.5,2.5);
    }
  }
  ctx.restore();
}

function drawForecast(ctx,g,w,h,scale){
  const f=g.front;if(!f)return;
  const zh=g.lang==='zh-TW',sky=SKY_TYPES[f.kind];
  const warning=f.phase==='warn',lull=f.phase==='lull';
  const color=warning?'#ffd585':lull?'#a6dcba':sky[2];
  const label=sky[zh?0:1],prefix=warning?(zh?'將至  ':'Soon  '):lull?(zh?'緩和  ':'Lull  '):'';
  const text=prefix+(warning||lull?label.split(' · ')[0]:label);
  const z=Math.min(2.3,Math.max(.9,1/(scale||1)));
  ctx.save();ctx.translate(10*z,h-(g.mid?.long?49:36)*z);ctx.scale(z,z);
  ctx.font='bold 12px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  const width=ctx.measureText(text).width+37;
  ctx.globalAlpha=.91;ctx.fillStyle='#0c1828';ctx.fillRect(0,0,width,28);
  ctx.fillStyle=color;ctx.fillRect(0,0,3,28);ctx.fillText(text,28,13);
  ctx.fillRect(3,26,(width-3)*f.bar,2);
  const mark=(a,b,c,d)=>ctx.fillRect(a,b,c,d);
  if(f.kind==='wind'||f.kind==='dust'){
    mark(9,12,14,2);mark(11,10,3,6);mark(14,8,2,10);
  }else if(f.kind==='rain'||f.kind==='frost'){
    mark(9,8,14,4);mark(13,6,6,2);
    for(let i=0;i<3;i++)mark(10+i*5,14+i%2,2,5);
  }else if(f.kind==='fog'){
    mark(10,8,13,2);mark(8,12,13,2);mark(11,16,12,2);
  }else{
    mark(11,8,3,10);mark(13,6,5,3);mark(13,16,8,3);mark(19,14,3,3);
  }
  ctx.restore();
}
