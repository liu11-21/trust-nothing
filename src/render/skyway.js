// Distance -> position and tangent of a continuous 3D rail. Every quarter
// circle has the same arc length as the corresponding stretch of flat tiles.
// No turn timers: reversing, pausing or jumping always retraces the same view.
function skyRail(distance){
  let x=0,z=0,yaw=0,start=0;
  const radius=360/Math.PI;
  for(const bend of SKY_BENDS){
    const a=bend-90,b=bend+90;
    if(distance<=a)break;
    x+=(a-start)*Math.cos(yaw);z+=(a-start)*Math.sin(yaw);
    const end=yaw+(Math.min(distance,b)-a)/radius;
    x+=radius*(Math.sin(end)-Math.sin(yaw));
    z+=radius*(Math.cos(yaw)-Math.cos(end));
    start=Math.min(b,distance);yaw=end;
    if(distance<=b)break;
  }
  return {x:x+(distance-start)*Math.cos(yaw),z:z+(distance-start)*Math.sin(yaw),yaw};
}

function skyBackdrop(c,W,H,shift,time,face,dusk,arcade){
  const unit=H/360;
  c.save();c.scale(unit,unit);
  const width=W/unit,sky=c.createLinearGradient(0,0,0,360);
  sky.addColorStop(0,'#3667a3');sky.addColorStop(.38,'#72bfd3');
  sky.addColorStop(.66,'#ffe2ad');sky.addColorStop(1,'#e79079');
  c.fillStyle=sky;c.fillRect(0,0,width,360);
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  function disk(x,y,r,col){
    if(arcade){
      for(let a=-r;a<r;a+=2){
        const half=Math.round(Math.sqrt(Math.max(0,r*r-(a+1)**2)));
        rect(Math.floor(x-half),Math.floor(y+a),half*2,2,col);
      }
      return;
    }
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  if(arcade){
    ['#304b96','#416cbb','#5598ce','#7acadd','#b2e3db','#ffdeae'].forEach((col,i)=>rect(0,i*32,width,360-i*32,col));
  }
  const sun=width*(.24+.55*(.5+.5*Math.sin(face+1)));
  disk(sun,99,61,'#ffefb920');disk(sun,99,46,'#fff4c435');disk(sun,99,32,'#fff2c7');
  function repeat(step,speed,fn){
    const start=Math.floor(speed/step);
    for(let n=start-2;n<=start+width/step+2;n++)fn(n*step-speed,n);
  }
  if(dusk>0){
    c.save();c.globalAlpha=dusk;
    const twilight=c.createLinearGradient(0,0,0,338);
    twilight.addColorStop(0,'#162554');twilight.addColorStop(.49,'#694783');
    twilight.addColorStop(.8,'#fc8976');twilight.addColorStop(1,'#f7b270');
    if(arcade){
      ['#17163c','#29204f','#432968','#613675','#83437e','#be567a','#ec726b','#ffb276'].forEach((col,i)=>rect(0,i*45,width,45,col));
    }else rect(0,0,width,360,twilight);
    repeat(31,shift*.06,(x,n)=>{
      const y=12+Math.sin(19*n)**2*130;
      rect(x,y,1.8,1.8,'#fff2cd');
      if(n%4===0){rect(x-3,y,8,1,'#ffd88e');rect(x,y-3,1,8,'#ffefbc');}
    });
    disk(sun,85,46,'#ffd1aa21');disk(sun,85,34,'#ffdfa535');
    disk(sun,85,24,'#ffe7b6');disk(sun+7,79,20,'#44366d');
    c.restore();
  }
  function cloud(x,y,k){
    c.save();c.translate(x,y);c.scale(k,k);
    rect(-56,-3,126,7,'#fff2d5');rect(-39,-11,90,9,'#fff2d5');
    rect(-21,-19,51,10,'#fff2d5');rect(-8,-26,24,9,'#fff2d5');
    rect(-42,4,97,4,'#ffd8b2');rect(63,10,32,3,'#fff2d5');c.restore();
  }
  repeat(158,shift*.12-time*2,(x,n)=>cloud(x,77+Math.sin(n*13)*41,.45+.36*Math.cos(n*3)**2));
  // Distant rooflines and flying ferries pan as the camera rounds each tower.
  const blend=(day,night)=>'rgb('+day.map((v,i)=>Math.round(v+(night[i]-v)*dusk)).join(',')+')';
  const blocks=[blend([129,163,179],[88,71,118]),blend([104,125,157],[50,54,94])];
  const shades=[blend([108,145,169],[68,54,104]),blend([80,99,134],[34,38,67])];
  for(let row=0;row<2;row++)repeat(37+row*15,shift*(.20+.23*row),(x,n)=>{
    const w=34+row*15,y=174+row*64+Math.sin(n*31.9)*37+Math.sin(n*4)*13;
    const color=blocks[row],shadow=shades[row];
    rect(x,y,w,360-y,color);rect(x+w*.72,y,w*.28,360-y,shadow);
    rect(x-2,y-5,w+4,6,shadow);rect(x+w*.18,y-13,w*.64,9,color);
    if(n%3===0){
      rect(x+w*.34,y-32,w*.32,20,color);rect(x+w*.5,y-51,1.8,21,shadow);
      rect(x+w*.5,y-50,12,7,row?'#d5644b':'#fdad76');
    }
    for(let j=0;j<3;j++)for(let l=0;l<2;l++)
      rect(x+6+l*11,y+8+j*15,5,8,(j+l+n)%3===0?'#ffe0a3':shadow);
  });
  repeat(570,shift*.32-time*3,(x,n)=>{
    const y=104+Math.sin(n)*36;
    c.save();c.translate(x+90,y);
    for(const [r,col] of [[1,'#9a4846'],[.84,'#f6945b'],[.48,'#ffe5a4']]){
      c.beginPath();c.ellipse(0,0,37,r*14,0,0,Math.PI*2);c.fillStyle=col;c.fill();
    }
    for(const u of [-17,15]){rect(u,-12,3,24,'#923f42');rect(u,11,1.5,10,'#4d4358');}
    rect(-15,19,30,7,'#493951');rect(-10,19,13,3,'#efb25b');rect(-43,-7,8,14,'#e3674c');
    c.restore();
  });
  repeat(112,shift*.57-time*4,(x,n)=>cloud(x,342+Math.sin(n*6.8)*27,1.36));
  c.restore();
}

// Camera-space tangent tests use the *perspective* viewing ray. At a bend
// a distant wall can face away even though its world yaw is less than 90°.
function skySight(at){
  const focus=skyRail(at),lens=760,path=new Map();
  const angle=focus.yaw,cos=Math.cos(angle),sin=Math.sin(angle);
  function rail(d){
    let r=path.get(d);
    if(!r){
      const q=skyRail(d),dx=q.x-focus.x,dz=q.z-focus.z;
      r={side:dx*cos+dz*sin,depth:dz*cos-dx*sin,sin:Math.sin(q.yaw-angle),cos:Math.cos(q.yaw-angle)};
      path.set(d,r);
    }
    return r;
  }
  // Signed width of the projected tangent. Nonpositive means back-facing.
  function facing(d,z=0){
    const r=rail(d);
    return (r.cos*(lens+r.depth)-r.side*r.sin+z)/(lens+r.depth+z*r.cos);
  }
  function visible(d){return facing(d)>.035;}
  // Separate the remote approach from the curved lip, not the whole bend.
  // The tower then masks just the overlapping pixels of the remote deck.
  function farBend(d){
    if(rail(d).cos>.68)return null;
    return SKY_BENDS.find(b=>(d>=b+90&&at<b)||(d<=b-90&&at>b))??null;
  }
  // A second island beyond a pit must not project backwards into the
  // silhouette of the first. Keep the continuous return lip on the bend.
  function layer(d){
    const bend=farBend(d);
    if(bend===null)return 'front';
    if(!visible(d)&&!SKY_DECKS.some(([a,b])=>a*30<=Math.min(bend,d)&&Math.max(bend,d)<b*30))
      return 'hidden';
    return 'rear';
  }
  return {angle,lens,rail,facing,visible,layer};
}

function drawSkyway(c,g,W,H,settings,quality){
  const p=g.player,s=g.sky,at=p.x+10;
  const {angle,lens,rail,facing,visible,layer}=skySight(at);
  const scale=Math.min(H/322,W/487),center=W*.37;
  const time=settings.reduceMotion?0:g.elapsed,far=quality==='low'?490:630;
  const base=Math.min(H*.73,H-(g.safeBottomOffset||0)-45*scale);
  // Track changes in deck elevation, not the character's jump height.
  let floor=390;
  for(const [a,,y] of SKY_DECKS.slice(1)){
    const u=Math.max(0,Math.min(1,(at-a*30+120)/140));
    floor+=(y*30-floor)*u*u*(3-2*u);
  }
  if(g.road?.active)floor=Math.min(floor,p.y+147);
  const dusk=Math.max(0,Math.min(1,(at-5460)/540));
  skyBackdrop(c,W,H,(settings.reduceMotion?0:angle*250)+at*.34,time,angle,dusk,settings.arcadeStyle);
  function pt(d,y,offset=0){
    const r=rail(d);
    const depth=r.depth+offset*r.cos,k=scale*lens/(lens+depth);
    return [center+(r.side-offset*r.sin)*k,base+(y-floor-depth*.28)*k,k];
  }
  // Place text and dials in their supporting wall's plane. A screen-aligned
  // label used to be readable even when its door was an edge-on sliver.
  function plaque(d,y,z,paint){
    const width=facing(d,z);
    if(width<=.04)return;
    const [x,t,k]=pt(d,y,z),r=rail(d);
    const slope=-r.sin*(.28+(t-base)/(scale*lens));
    c.save();
    c.transform(k*width,k*slope,0,k,x,t);
    paint();
    c.restore();
  }
  function polygon(color,points,edge){
    c.beginPath();
    for(const q of points)c.lineTo(q[0],q[1]);
    c.closePath();c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=Math.max(.7,scale*.7);c.stroke();}
  }
  const wall=(a,b,y,h,z,col,edge)=>polygon(col,[pt(a,y,z),pt(b,y,z),pt(b,y+h,z),pt(a,y+h,z)],edge);
  const roof=(a,b,y,l,r,col,edge)=>polygon(col,[pt(a,y,l),pt(b,y,l),pt(b,y,r),pt(a,y,r)],edge);
  const ink='#402840',brass='#ffba49',cream='#fff0ae';
  const colors=['#ce5d38','#127e86','#674c9b','#af3b54','#244485'];
  const front=[],rear=[];
  for(const [a,b,y] of SKY_DECKS){
    const start=Math.max(a,Math.floor((at-far)/30)),end=Math.min(b,Math.ceil((at+far)/30));
    for(let i=start;i<end;i++){
      const d=i*30+15,pass=layer(d);
      if(pass==='hidden')continue;
      // Quarter turns leave tiny sin/cos residuals. Treat coplanar tiles
      // as ties so that internal side faces never flash across the walkway.
      const depth=Math.round(rail(d).depth*1e6);
      (pass==='rear'?rear:front).push({a:i*30,y:y*30,depth,dist:Math.abs(at-d)});
    }
  }
  function deck(list){
    list.sort((a,b)=>b.depth-a.depth||b.dist-a.dist);
    for(const section of list)drawSection(section.a,section.y);
  }
  deck(rear);
  // The false bridge belongs to the same layer as its neighbouring bricks.
  const bridgeLayer=layer(SKY_BELL.bridge+45);
  if(bridgeLayer==='rear')drawBridge();
  // The curved wall, windows and cap use the very same normals as the track.
  for(const [i,bend] of SKY_BENDS.entries()){
    if(Math.abs(at-bend)>far)continue;
    const y=skyFloor(bend),tint=colors[i],top=y-174;
    const bands=[];
    for(let a=bend-126;a<bend+126;a+=18)bands.push(a);
    bands.sort((a,b)=>Math.abs(b+9-at)-Math.abs(a+9-at));
    for(const a of bands){
      const b=a+18;
      if(facing(a+9,53)<=0)continue;
      wall(a,b,top,400,53,'#60384a','#52324a');
      wall(a,b,top+3,157,52,tint,'#572f42');
      wall(a,b,top+25,6,51,'#ffbd59');
      if(settings.arcadeStyle){
        wall(a,b,top+32,10,51,ink);
        wall(a,a+9,top+32,5,50,cream);
        wall(a+9,b,top+37,5,50,cream);
      }
      wall(a,b,top+108,7,50,'#542f45');
      wall(a,b,top+115,4,49,'#ef9260');
      wall(a,b,top-9,15,45,ink);
      wall(a,b,top-7,6,44,brass);
      if((a-bend)%36===0){
        wall(a,b,top+49,47,51,ink);wall(a+3,b-3,top+52,39,50,'#254060');
        wall(a+4,b-4,top+53,15,49,'#ffdd8d');wall(a+4,b-4,top+71,12,49,'#ec9356');
        wall(a-1,b+1,top+94,4,48,'#ffbd68');
        wall(a,b,top-23,15,54,ink);wall(a+1,b-1,top-22,10,53,tint);
      }
    }
    plaque(bend,top+54,41,()=>{
      c.fillStyle=ink;c.fillRect(-25,-23,50,44);c.fillStyle=brass;c.fillRect(-23,-21,46,40);
      c.fillStyle=ink;c.fillRect(-21,-19,42,36);
      c.fillStyle=cream;c.font='bold 22px monospace';c.textAlign='center';c.fillText('0'+(i+1),0,6);
      if(i===4){
        c.translate(0,59);
        const disc=(r,col)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=col;c.fill();};
        disc(36,ink);disc(33,brass);disc(30,'#16284d');disc(25,'#ffedb0');
        for(let j=0;j<12;j++){
          c.rotate(Math.PI/6);c.fillStyle=ink;c.fillRect(-1.2,-24,2.4,j%3?3:6);
        }
        for(const [a,length] of [[Math.PI*5/6,13],[time*1.25,21]]){
          c.save();c.rotate(a);c.fillStyle='#29315c';c.fillRect(-1.6,-length,3.2,length+2);c.restore();
        }
        disc(3,'#bb4229');
      }
    });
  }
  deck(front);
  function drawSection(a,y){
    const b=a+30,turn=SKY_BENDS.some(d=>Math.abs(a+15-d)<92);
    const detail=Math.abs(a-at)<380;
    const shade=(a/30)%2?'#a64b3c':'#954137';
    const cap=turn?'#ef9c3d':'#edac68';
    const side=at<a?a:b;
    if(skyFloor(side+(side===a?-1:1))!==y)
      polygon('#633246',[pt(side,y,-20),pt(side,y,20),pt(side,y+49,20),pt(side,y+49,-20)],ink);
    if(a%120===0){
      wall(a+2,b-2,y+40,190,3,'#493348',ink);
      wall(a+4,a+11,y+45,190,2,'#814248');
      wall(a-4,b+4,y+47,9,-6,'#ca714b',ink);
      wall(a,b,y+58,4,-5,brass);
    }
    wall(a,b,y,54,-20,'#562a39',ink);
    wall(a,b,y+47,4,-21,'#cb653f');
    if(detail){
      for(let r=0;r<3;r++){
        const t=y+9+12*r;
        if(r===1){
          wall(a+1,a+14,t,10,-21,shade);wall(a+15,b,t,10,-21,'#c95b3c');
        }else wall(a+1,b,t,10,-21,shade);
        wall(a+1,b,t,2,-22,'#d87947');
      }
    }else wall(a,b,y+9,34,-21,shade);
    wall(a,b,y,8,-21,turn?'#ffe582':'#f7994d',ink);
    // When looking down the returning leg we see the inside of the parapet,
    // not the painted brickwork on its outward face or the sky through it.
    if(facing(a+15,20)<0){
      wall(a,b,y,54,20,'#633246',ink);
      wall(a,b,y,6,20,'#bc6547');
    }
    roof(a,b,y,-21,21,cap,'#784344');
    roof(a,b,y,-21,-17,cream);roof(a,b,y,16,21,'#ffc16b');
    if(turn){
      polygon('#603341',[pt(a+8,y,-12),pt(a+21,y,0),pt(a+8,y,12),pt(a+15,y,12),pt(a+28,y,0),pt(a+15,y,-12)]);
    }
    if(detail&&a%90===0&&facing(a+15,-23)>0){
      wall(a+10,a+19,y+20,8,-23,ink);wall(a+12,a+17,y+21,4,-24,'#ea9554');
    }
  }
  // Painted over the void, never part of the collision map. The cover
  // drops in three pieces well before a full-speed runner reaches the lip.
  if(bridgeLayer==='front')drawBridge();
  function drawBridge(){
    if(Math.abs(at-SKY_BELL.bridge)>=far||s.events.bridge>.66)return;
    for(let j=0;j<3;j++){
      const a=SKY_BELL.bridge+j*30;
      const fall=Math.max(0,(s.events.bridge||0)-j*.045);
      const y=330+Math.min(390,fall*fall*1600);
      wall(a,a+30,y,42,-20,'#994137',ink);
      wall(a,a+30,y,8,-21,'#f7994d',ink);
      roof(a,a+30,y,-21,21,'#edac68','#784344');
      roof(a,a+30,y,-21,-17,cream);
      polygon(ink,[pt(a+13,y,-17),pt(a+18,y,3),pt(a+10,y,1),pt(a+15,y,17),pt(a+8,y,-3),pt(a+14,y,-1)]);
    }
  }
  function lamp(d,y,active){
    const z=13;
    wall(d-3,d+3,y-72,72,z,ink);
    wall(d-10,d+10,y-74,24,z,ink);
    wall(d-7,d+7,y-71,17,z-1,active?'#5effdf':cream);
    wall(d-13,d+13,y-78,5,z,brass,ink);
    polygon(active?'#09aa9d':'#ef5341',[pt(d+3,y-49,z),pt(d+36,y-46,z),pt(d+28,y-37,z),pt(d+36,y-29,z),pt(d+3,y-32,z)],ink);
    roof(d-15,d+15,y,-17,16,active?'#45eace':'#ffd453');
  }
  for(let i=1;i<SKY_SAVES.length;i++){
    const d=SKY_SAVES[i];
    if(i===3&&s.stop<3&&!(s.events.fold>.28))continue;
    if(Math.abs(d-at)<far&&visible(d))lamp(d,skyFloor(d),s.stop>=i);
  }
  // False door rides the backdrop, while the real one stands on the path.
  function door(d,y,fake,label='EXIT'){
    if(Math.abs(d-at)>far||!visible(d))return;
    const z=fake?19:5;
    wall(d-26,d+26,y-78,78,z,ink);
    wall(d-23,d+23,y-75,75,z-1,fake?brass:'#65f6d3');
    wall(d-19,d+19,y-71,71,z-2,'#27304d');
    wall(d+10,d+15,y-29,5,z-3,cream);
    plaque(d,y-52,z-4,()=>{
      c.font='bold 13px monospace';c.textAlign='center';c.fillStyle=cream;c.fillText(label,0,0);
    });
  }
  if(at>2470&&at<3240){
    if(!s.events.lookBack)door(2870,360,true,'SAVE');
    else if(s.events.lookBack<1.25)door(2870,360-s.events.lookBack*210,true,'?');
  }
  if(!s.events.paint||s.events.paint<.65)door(4650,390-(s.events.paint||0)**2*1300,true);
  if(s.stop<3&&!(s.events.fold>.28))door(5610,360-(s.events.fold||0)**2*1600,false);
  const bell=SKY_BELL;
  if(!s.events.reverse){
    if(Math.abs(at-bell.door)<far&&visible(bell.door)){
      wall(bell.door-26,bell.door+26,252,78,15,ink);
      for(let j=0;j<6;j++)wall(bell.door-23,bell.door+23,255+12*j,10,14,'#555372');
      wall(bell.door-11,bell.door+11,264,4,13,'#52cebe');
    }
    door(bell.decoy,330,true);
  }else{
    door(bell.door,330,false);
    door(bell.decoy,330,true,'?');
    for(let x=bell.door+60;x<8840;x+=70){
      if(Math.abs(at-x)>far||!visible(x))continue;
      polygon('#66ffe1',[pt(x+12,303),pt(x-9,303),pt(x-9,296),pt(x-22,308),
        pt(x-9,320),pt(x-9,313),pt(x+12,313)],ink);
    }
  }
  // Loose masonry kicks up, jams, then folds flush before contact.
  for(const d of [bell.bait,bell.sham]){
    if(Math.abs(at-d)>far||!visible(d))continue;
    const y=skyFloor(d);
    const gap=d-at,lift=Math.max(0,Math.min(1,(156-gap)/52,(gap-50)/54));
    if(lift&&settings.scares!==false){
      const h=(settings.reduceMotion?8:34)*lift;
      wall(d-29,d+29,y-h,h,0,'#873239',ink);
      wall(d-29,d+29,y-h,6,0,brass,ink);
      roof(d-29,d+29,y-h,-15,15,'#cf5438',ink);
    }
    const x=d-94;
    wall(x-2,x+2,y-47,47,15,ink);wall(x-16,x+16,y-64,32,14,brass,ink);
    polygon(ink,[[-10,0],[0,-11],[10,0],[4,0],[4,10],[-4,10],[-4,0]].map(([u,v])=>pt(x+u,y-48+v,13)));
  }
  for(const h of skyHazards(s)){
    const a=h.x,b=a+h.w,y=h.floor;
    if(Math.abs(a-at)>far||!visible((a+b)/2))continue;
    if(h.clapper){
      const mid=(a+b)/2,base=h.y+h.h;
      wall(mid-3,mid+3,h.y-260,280,8,ink);
      wall(mid-10,mid+10,h.y,15,7,brass,ink);
      polygon('#c37528',[pt(a+8,h.y+27),pt(mid-10,h.y+12),pt(mid+10,h.y+12),
        pt(b-8,h.y+27),pt(b-4,base-14),pt(a+4,base-14)],ink);
      wall(a+13,a+21,h.y+30,40,-1,cream);
      wall(a,b,base-16,10,-2,brass,ink);
      wall(a,b,base-6,6,-2,'#eb4934',ink);
      continue;
    }
    if(!h.live)continue;
    if(h.gate){
      wall(a+5,b-5,h.y,h.h,10,'#383451',ink);
      for(let n=0;n*30+23<h.h-26;n++)wall(a+10,b-10,h.y+n*30+5,18,9,'#554569');
      wall(a,b,h.y+h.h-26,26,4,'#b73b35',ink);
      for(let j=0;j<4;j++)wall(a+4+j*13,a+10+j*13,h.y+h.h-22,14,3,brass);
      wall(a,b,h.y+h.h-5,5,0,ink);
      if(h.bell){
        wall(a-3,b+3,y-142,23,14,ink);
        for(let j=0;j<2;j++){
          const lit=h.bell.rise>0&&(!j||h.bell.second);
          wall(a+7+27*j,a+24+27*j,y-137,13,12,lit?'#ff644b':'#4af0bf');
        }
      }
    }else{
      const n=Math.round(h.w/12),w=h.w/n;
      for(let j=0;j<n;j++){
        const u=a+j*w;
        polygon('#ff5841',[pt(u,y,-4),pt(u+w,y,-4),pt(u+w/2,h.y,-4)],ink);
        polygon('#ffebba',[pt(u+1,y-1,-5),pt(u+w/2,y-1,-5),pt(u+w/2,h.y+2,-5)]);
      }
    }
  }
  if(g.road){
    const project=(x,y,fn,w,z)=>{
      if(Math.abs(x-at)>=far||layer(x)!=='front'||!visible(x))return;
      if(w){
        const a=x-w/2,b=x+w/2;
        roof(a,b,y,-10,10,z===3?'#ec9954':'#29a4ad',ink);
        roof(a,b,y,-10,-7,z===3?cream:'#8cffec');
        plaque(x,y,-10,fn);
      }else plaque(x,y,0,fn);
    };
    paintRoad(c,g,settings,project);paintTeeth(c,g,project);
  }
  const [px,py]=pt(at,p.y+13);
  let under=skyFloor(at);
  if(g.road?.active)for(const r of g.road.roads){
    if(at>=r.a&&at<=r.b&&p.y+26<=r.y+2&&!openRoad(g.road,at,r.y))under=Math.min(under??Infinity,r.y);
  }
  if(under!==null&&p.y+26<=under+2){
    const [x,y]=pt(at,under);
    c.beginPath();c.ellipse(x,y,13*scale,3.7*scale,0,0,Math.PI*2);c.fillStyle='#4c172f88';c.fill();
  }
  if(p.alive){
    c.save();c.translate(px,py);c.scale(scale,scale);c.translate(-Math.round(at),-Math.round(p.y+13));
    kilnRunner(c,g);c.restore();
  }
  for(const part of g.particles){
    if(!visible(part.x))continue;
    const [x,y]=pt(part.x,part.y);
    c.fillStyle=part.color;c.fillRect(x,y,2*scale,2*scale);
  }
  const zh=g.lang==='zh-TW';
  const msg=g.bannerTimer>0?g.bannerText:at<220&&!g.road?.active?(zh?'青板上按跳上樓，直走繞塔':'Jump on teal to climb, or run past'):
    settings.narratorOn&&g.narrator?.timer>0?g.narrator.currentText:'';
  if(msg){
    const size=Math.min(24,Math.max(16,W*.027),H*.05);
    c.font='bold '+size+'px sans-serif';c.textAlign='center';
    const w=Math.min(W*.94,c.measureText(msg).width+34);
    c.fillStyle='#1b2545de';c.fillRect((W-w)/2,15,w,size+18);
    c.fillStyle='#fff1c0';c.fillText(msg,W/2,21+size,w-20);
  }
}
