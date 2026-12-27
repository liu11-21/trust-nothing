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
    if(x+380<g.cameraX||x>g.cameraX+view)continue;
    const d=px-x;
    box(x+16,roof,3,24,ink);lamp(x+17,roof+19,!!r.stage);
    if(r.sends){
      const v=y+(k==='U'?-60:k==='N'?60:0);
      box(x+270,v+2,22,4,r.sent?accent:'#c58444');
      for(let i=0;i<3;i++)box(x+310+16*i,v+5,6,3,r.sent?accent:'#703326');
    }
    if(r.signal){
      box(x+84,y+2,38,5,gold);
      for(let j=0;j<4;j++)box(x+5+j*20,y+5,9,3,accent);
      if(r.signal<.4)for(let j=0;j<3;j++)box(x+92+10*j,y-6-j*3,3,3,ink);
    }
    if('WKSPDR'.includes(k)){
      // An inset brass contact and two rivets are the only tells before release.
      box(x,y+2,24,4,r.stage?accent:'#aa6439');
      for(let j=0;j<2;j++)box(x+5+12*j,y+3,3,2,ink);
      const top='WP'.includes(k)||r.jumped;
      box(x+156,top?roof-6:y+3,46,3,r.stage===1?gold:'#753620');
      if(t>0&&t<.32)for(let j=0;j<4;j++)box(x+158+12*j,top?roof+4+j*3:y-5-j*2,3,3,'#854125');
    }
    if(k==='F'){
      const u=quiet?(t>.34?1:0):Math.max(0,Math.min(1,(t-.23)*6));
      const w=Math.round(45*(1-u));
      for(const off of [150,240-w]){
        box(x+off,y,w,300,pattern);box(x+off,y,w,10,ink);box(x+off,y+2,w,6,'#783521');
        for(let j=0;j+6<w;j+=10)box(x+off+j,y+2,4,2,'#ae5832');
      }
      if(w>0)box(x+194,y,2,17,'#edac69');
    }
    if(k==='T'){
      box(x+63,roof,216,66,pattern);box(x+63,y-89,216,4,ink);
    }
    if(k==='E'){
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
      const u=x+120+(r.n%2)*30,w=84+(r.n%3)*12;
      const fade=Math.max(0,Math.min(1,(Math.abs(px-u-w/2)-94)/88));
      ctx.save();ctx.globalAlpha=quiet ? .12 : .1+.85*fade;
      box(u,roof-36,w,y-roof+112,ink);box(u+4,roof-34,w-8,y-roof+106,pattern);
      for(const v of [roof+8,y-25]){
        box(u-5,v,w+10,16,ink);box(u-2,v+3,w+4,9,'#694333');
        for(const h of [5,w-10])box(u+h,v+5,5,5,'#e1a957');
      }
      ctx.restore();
    }
  }
  const {x,y}=m.save;
  box(x-4,y-75,8,75,ink);box(x-28,y-83,56,28,ink);
  box(x-25,y-80,50,22,m.saved?'#59e3ac':'#ffbc58');
  ctx.textAlign='center';ctx.font='bold 15px monospace';ctx.fillStyle=ink;ctx.fillText('SAVE',x,y-64);
  lamp(x,y-36,m.saved);
  ctx.restore();
}
