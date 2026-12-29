// Distant mountain silhouettes, glass towers and the elevated railway travel
// at separate rates. No geometry here is part of a playable surface.
function passageSky(ctx,g,w,h,time,quiet,arcade=false){
  const {long,pack,route}=g.mid;
  const [top,glow,far,near,lit]=[
    ['#80bfcb','#ffe2ad','#a9b6a7','#789896','#fff3bc'],
    ['#49597d','#afd7db','#809bb3','#546e89','#ffe0a3'],
    ['#343255','#d78ba2','#9d6e91','#654e76','#ffdc94']
  ][pack];
  const grad=ctx.createLinearGradient(0,0,0,h*.78);
  grad.addColorStop(0,top);grad.addColorStop(1,glow);
  ctx.fillStyle=grad;ctx.fillRect(-16,-16,w+32,h+32);
  if(arcade){
    const bands=[
      ['#2e74b6','#4bacc8','#8ddbd7','#ffecaa'],
      ['#30355c','#54568e','#7c96c5','#c5e7df'],
      ['#261d53','#603578','#aa4678','#ffb478']
    ][pack];
    if(long&&route%2)bands.splice(0,4,...[
      ['#334784','#427ca4','#56b8bd','#ffda9a'],
      ['#2e2452','#664f83','#b06e81','#ffe4ac'],
      ['#180f34','#3b2256','#8e2959','#dd654d']
    ][pack]);
    bands.forEach((color,j)=>{
      ctx.fillStyle=color;ctx.fillRect(-16,Math.floor(h*j*.16)-16,w+32,h+32);
    });
  }
  const rect=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(a),Math.ceil(b));};
  ctx.save();ctx.translate(0,h*.5);ctx.scale(h/400,h/400);
  const span=w*400/h,cx=quiet?0:g.cameraX;
  const orb=span*.71;
  for(let v=-27;v<=27;v+=3){
    const s=Math.round(Math.sqrt(28*28-v*v));
    rect(orb-s,-48+v,s*2,3,lit);
  }
  for(let j=0;j<2;j++){
    ctx.globalAlpha=long ? .68 : .34;
    const c=j?near:far,step=j?154:107;
    const shift=cx*(j ? .19 : .065);
    for(let n=Math.floor(shift/step)-1;n*step<shift+span;n++){
      const x=n*step-shift,y=20+((n*17+pack*31+80)%61)-45+j*58;
      for(let k=0;k<8;k++)rect(x+k*step/8,y+Math.abs(k-4)*9,step/8+1,195,c);
      if(!j)continue;
      rect(x+39,y-40,30,180,c);rect(x+35,y-43,38,7,c);
      rect(x+52,y-65,3,25,c);rect(x+51,y-68,5,4,lit);
      for(let q=0;q<3;q++)rect(x+44+8*q,y-30,4,12,lit);
      if(pack===0){
        ctx.save();ctx.translate(x+54,y-44);ctx.rotate(quiet ? .4 : time*.34+n);
        for(let a=0;a<4;a++){ctx.rotate(Math.PI/2);rect(0,-2,34,3,c);rect(12,-6,23,5,c);}
        ctx.restore();
      }else{
        rect(x,y+8,step,6,c);rect(x,y+18,step,2,c);
        for(let a=0;a<6;a++)rect(x+a*26,y+4,3,16,c);
      }
    }
  }
  if(long){
    ctx.globalAlpha=.66;
    const drift=cx*.24;
    for(let n=Math.floor(drift/340)-1;n*340<drift+span;n++){
      const a=n*340-drift;
      if(route===0){
        for(let k=0;k<5;k++)rect(a+k*12,-76+9*k,140-24*k,10,near);
        rect(a+78,-114,4,38,near);rect(a+82,-114,28,14,lit);
      }else if(route===1){
        rect(a,42,341,9,near);rect(a+28,-55,13,200,near);
        for(let k=0;k<20;k++)rect(a+34+k*17,-49+Math.sin(k*Math.PI/20)*70,18,5,near);
      }else if(route===2){
        for(let k=0;k<10;k++)rect(a+k*34,63+(k*23)%68,31,3,k%3?near:lit);
        rect(a+41,28,5,27,lit);rect(a+48,28,5,27,lit);
      }else if(route===3){
        rect(a+21,-102,84,255,near);
        for(let k=0;k<8;k++)rect(a+18+k*5,-102-k*7,90-k*10,8,near);
        rect(a+37,-87,52,52,lit);rect(a+60,-80,6,24,near);rect(a+61,-62,18,5,near);
      }else{
        const track=route===4?18:-42;
        rect(a,track+36,342,7,near);rect(a+9,track-48,6,188,near);
        for(let k=0;k<5;k++){
          rect(a+68*k,track,64,34,near);
          rect(a+68*k+6,track+5,21,11,lit);rect(a+68*k+32,track+5,21,11,lit);
        }
      }
    }
  }
  if(long&&!quiet){
    ctx.globalAlpha=.45;
    for(let a=0;a<38;a++){
      const x=((a*113+time*(pack===1?-16:12))%span+span)%span;
      const y=(a*47+time*(pack===1?147:12))%235-116;
      rect(x,y,pack===1?1:3,pack===1?10:2,lit);
    }
  }
  ctx.restore();
}
// All distances are world space. Foreground masks fade before the player reaches
// the hazard, and are painted before Pipo. They never enter the collision grid.
function drawMid(ctx,g,pattern,view,quiet){
  const m=g.mid,px=g.player.x+10;
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),w,h);};
  const ink='#29181b',gold='#ffcf62',accent=['#ffca65','#57deca','#fa8291'][m.pack];
  const lamp=(x,y,on)=>{
    box(x-9,y-1,18,23,ink);box(x-6,y+3,12,13,on?accent:'#904632');
    box(x-4,y+4,4,8,on?'#fff4c8':'#bf7856');box(x-4,y+22,8,3,ink);
  };
  ctx.save();
  for(const r of m.rooms){
    const {x,y,roof,kind:k,time:t}=r;
    if(r.end<g.cameraX||r.start>g.cameraX+view)continue;
    const d=px-x;
    if(!r.open&&k!=='.'&&r.mask!==1){
      box(x+16,roof,3,24,ink);lamp(x+17,roof+19,!!r.stage);
    }
    if(m.long)drawPassageSet(ctx,g,r,box,lamp,ink,gold,accent,quiet);
    if(r.canopy&&t<r.canopy){
      box(x+86,y-124,190,11,ink);
      box(x+92,y-121,178*(1-t/r.canopy),4,gold);
    }
    if(r.echo){
      const arm=t<r.echo+1.36;
      box(x+184,roof,4,42,ink);box(x+210,roof,4,42,ink);
      box(x+177,roof+34,44,14,ink);
      box(x+181,roof+38,36,6,arm?gold:'#604852');
      if(arm&&t>r.echo-.58)box(x+178,y,59,5,gold);
    }
    if(r.sends){
      const v=y+(k==='U'?-60:k==='N'?60:0);
      box(x+270,v+2,22,4,r.sent?accent:'#c58444');
      for(let i=0;i<3;i++)box(x+310+16*i,v+5,6,3,r.sent?accent:'#703326');
    }
    if(r.signal){
      box(x+84+r.wire*19,y+2,38,5,gold);
      for(let j=0;j<4;j++)box(x+5+j*20,y+5,9,3,accent);
      if(r.signal<r.flare)for(let j=0;j<3;j++)box(x+92+r.wire*19+10*j,y-6-j*3,3,3,ink);
    }
    if(k==='J'){
      for(let j=0;j<5;j++){
        const a=x+83+j*48;
        box(a,roof,2,y-122-roof,ink);box(a-6,y-125,14,12,ink);
        box(a-4,y-124,10,9,gold);box(a-8,y-115,18,3,ink);
      }
    }
    if('BCH'.includes(k)){
      const count=k==='C'?3:k==='B'?2:1;
      for(let j=0;j<count;j++)lamp(x+135+j*30,roof+4,r.stage>j);
      if(k==='H')box(x+165,y-18,90,3,ink);
    }
    if('WKSPDRBCHO'.includes(k)){
      // An inset brass contact and two rivets are the only tells before release.
      box(x+r.trip,y+2,24,4,r.stage?accent:'#aa6439');
      for(let j=0;j<2;j++)box(x+r.trip+5+12*j,y+3,3,2,ink);
      if(k==='O'&&r.bait&&t<.48)box(x+r.bait,y-3,60,5,gold);
      const top='WPBC'.includes(k)||r.jumped;
      box(x+156,top?roof-6:y+3,46,3,r.stage===1?gold:'#753620');
      if(t>0&&t<.32)for(let j=0;j<4;j++)box(x+158+12*j,top?roof+4+j*3:y-5-j*2,3,3,'#854125');
    }
    if(k==='F'||k==='M'){
      const u=k==='M'?0:quiet?(t>.34?1:0):Math.max(0,Math.min(1,(t-.23)*6));
      const w=Math.round(45*(1-u));
      for(const off of [150,240-w]){
        box(x+off,y,w,300,pattern);box(x+off,y,w,10,ink);box(x+off,y+2,w,6,'#783521');
        for(let j=0;j+6<w;j+=10)box(x+off+j,y+2,4,2,'#ae5832');
      }
      if(w>0)box(x+194,y,2,17,'#edac69');
      if(k==='M'){
        box(x+185,y+4,4,4,gold);box(x+202,y+4,4,4,gold);
        for(let j=0;j<7;j++)box(x+70+j*31,y-114,9,4,ink);
      }
    }
    if(k==='T'){
      box(x+63,roof,216,66,pattern);box(x+63,y-89,216,4,ink);
    }
    if(k==='L'){
      box(x+285,y-29,90,5,r.landed?gold:ink);
      for(let j=0;j<4;j++)box(x+303+15*j,y-30,6,3,'#ffc871');
    }
    if(k==='<'){
      const h=r.opened?20:y-roof;
      box(x+242,roof,40,h,ink);
      for(let j=0;j<h-12;j+=16)box(x+246,roof+j,32,10,'#805365');
      box(x+145,y-3,34,7,r.armed?gold:accent);
      box(x+59,y-3,35,7,r.opened?'#4bf195':gold);
      ctx.save();ctx.fillStyle=ink;ctx.fillRect(x+119,y-102,90,33);
      ctx.font='bold 20px monospace';ctx.fillStyle=r.opened?'#4bf195':gold;
      ctx.textAlign='center';ctx.fillText(r.armed&&!r.opened?'<<<':'>>>',x+164,y-79);ctx.restore();
    }
    if(k==='E'||k==='?'){
      const u=Math.max(0,Math.min(1,(t-.29)*4));
      const v=y-54-Math.round(u*(y-roof-57));
      box(x+189,v,42,54,ink);box(x+193,v+4,34,46,'#71352e');
      box(x+196,v+7,28,40,'#40212a');box(x+216,v+28,5,5,gold);
      box(x+198,v+8,23,11,accent);box(x+206,v+11,7,5,ink);
    }
    if(k==='R'){
      box(x+110,y-18,212,4,'#9d6340');
      for(let j=0;j<7;j++)box(x+112+j*34,y-21,5,10,'#713a2c');
    }
    for(const b of midShapes(r)){
      if(b.kind==='tooth')kilnSpike(ctx,b);
      else if(b.kind==='jet'){
        box(b.x,b.y,b.w,b.h,'#2499bf');
        box(b.x+6,b.y,6,b.h,'#95faff');box(b.x,b.y,b.w,5,'#e8ffff');
      }
      else if(b.kind==='press'){
        box(b.x,b.y,b.w,b.h,pattern);box(b.x,b.y+b.h-4,b.w,4,ink);
        box(b.x+6,b.y+b.h-10,b.w-12,5,'#784633');
      }else{
        ctx.save();ctx.translate(b.x+16,b.y+16);ctx.rotate(quiet?0:t*7);
        for(let j=0;j<8;j++){
          ctx.rotate(Math.PI/4);box(-4,-16,8,12,ink);box(-2,-14,5,8,'#dddadd');
        }
        box(-8,-8,16,16,ink);box(-4,-4,8,8,gold);ctx.restore();
      }
    }
    if(r.veil){
      const u=x+r.cover,w=[84,66,114][r.mask];
      const fade=Math.max(0,Math.min(1,(Math.abs(px-u-w/2)-94)/88));
      ctx.save();ctx.globalAlpha=quiet ? .12 : .1+.85*fade;
      if(r.mask===1){
        for(let j=0;j<5;j++){
          box(u+j*14,roof,13,y-roof+5,j%2?'#8e3256':'#b54859');
          box(u+j*14,y-6,13,6,gold);
        }
      }else if(r.mask===2){
        for(let j=0;j<6;j++)box(u+j*21,roof-10,10,y-roof+50,ink);
      }else{
        box(u,roof-36,w,y-roof+112,ink);box(u+4,roof-34,w-8,y-roof+106,pattern);
      }
      for(const v of [roof+8,y-25]){
        box(u-5,v,w+10,16,ink);box(u-2,v+3,w+4,9,'#694333');
        for(const h of [5,w-10])box(u+h,v+5,5,5,'#e1a957');
      }
      ctx.restore();
    }
  }
  m.stops.forEach(({x,y},i)=>{
    if(x<g.cameraX-52||x>g.cameraX+view+52)return;
    const on=m.stop>i;
    box(x-4,y-75,8,75,ink);box(x-37,y-83,74,28,ink);
    box(x-34,y-80,68,22,on?'#59e3ac':'#ffbc58');
    ctx.textAlign='center';ctx.font='bold 15px monospace';ctx.fillStyle=ink;ctx.fillText(m.long?'SAVE '+(i+1):'SAVE',x,y-64);
    lamp(x,y-36,on);
  });
  ctx.restore();
}

function drawPassageSet(ctx,g,r,box,lamp,ink,gold,accent,quiet){
  const {x,y,kind:k,time:t}=r;
  const label=(text,u,v,w)=>{
    box(u-3,v-3,w+6,32,ink);box(u,v,w,26,'#293554');
    ctx.save();ctx.textAlign='center';ctx.font='bold 16px monospace';
    ctx.fillStyle=gold;ctx.fillText(text,u+w/2,v+18);ctx.restore();
  };
  if(k==='V'){
    box(x+83,y-72,6,72,ink);
    label(r.late?'<<<':'>>>',x+50,y-83,74);
    for(const u of [14,253])for(let j=0;j<4;j++)
      box(x+u+j*11,y+60+j*8,88-j*22,8,j%2?ink:'#714048');
  }
  if(k==='Y'){
    for(let j=0;j<4;j++){
      const u=x+122+j*123;
      box(u,y-101,5,93,'#584253');box(u-4,y-105,13,11,ink);
      for(let n=0;n<10;n++)box(u+n*12,y-94+32*Math.sin(n*.314),13,4,ink);
    }
    ctx.save();ctx.globalAlpha=.57;
    box(x+120,y+44,510,16,'#3eb4d9');
    for(let q=0;q<12;q++)box(x+126+q*42,y+45+q%3,23,3,'#b1fafa');
    ctx.restore();
    const w=90*(1-Math.min(1,t/(quiet?.15:.38)));
    if(w>0){box(x+120,y,w,10,ink);box(x+120,y,w,4,gold);}
    box(x+610,y+24,15,4,gold);box(x+617,y+17,8,5,gold);
  }
  if(k==='Q'){
    box(x+107,y+5,190,48,'#174361');
    for(const [u,when] of [[143,.44],[231,1.28],[165,2.04]]){
      if(when===2.04&&!r.late)continue;
      const warn=t>0&&t>=when-.55&&t<when;
      box(x+u,y,35,6,ink);
      for(let j=0;j<4;j++)box(x+u+2+j*9,y+8,4,warn?34:10,warn?'#b6faff':'#4c85ac');
    }
  }
  if(k==='G'){
    box(x+124,y-168,134,7,ink);
    const gear=midShapes(r).find(s=>s.kind==='blade');
    if(gear)box(gear.x+13,y-166,6,gear.y-y+170,ink);
    lamp(x+193,y-179,t>.22&&t<1.5);
  }
  if(k==='A'){
    const cab=g.traps[r.deck];
    for(const off of [97,281]){
      box(x+off,r.roof,7,cab.y-r.roof,ink);
      for(let h=r.roof+7;h<cab.y;h+=17)box(x+off-1,h,9,4,gold);
    }
    label('LIFT',x+158,y-205,76);
    box(cab.x,cab.y,cab.w,24,ink);box(cab.x+3,cab.y+2,cab.w-6,8,gold);
    for(let j=0;j<9;j++)box(cab.x+8+j*23,cab.y+12,11,5,accent);
  }
  if(k==='X'){
    const train=g.traps[r.deck],arrive=train.solid?1:Math.min(.97,t/(r.late?1.46:.94));
    const w=quiet&&!train.solid?165:130+110*arrive;
    const u=x+150+(240-w)/2+(quiet?0:(1-arrive)*150),v=y+Math.round(56*(1-arrive));
    label(train.solid?'BOARD':'WAIT',x+40,y-96,76);
    ctx.save();ctx.globalAlpha=train.solid?1:.5;
    box(u,v,w,86,ink);box(u+3,v+4,w-6,76,'#683d66');
    box(u+3,v+3,w-6,6,train.solid?'#85ffd4':accent);
    for(let j=0;j<6;j++)box(u+8+j*(w-12)/6,v+18,w/6-10,26,train.solid?gold:ink);
    box(u+2,v+55,w-4,8,accent);ctx.restore();
  }
  if(k==='Z'){
    box(x+14,y-13,441,4,ink);
    for(let j=0;j<21;j++)box(x+21+j*21,y-17,4,10,ink);
    for(const u of [135,255])box(x+u,y-134,5,134,ink);
    label(t>.57?'RUN >>>':'FINISH',x+130,y-142,136);
    for(let j=0;j<12;j++)box(x+138+j*10,y-113,10,9,j%2?ink:'#fff6cc');
  }
}
