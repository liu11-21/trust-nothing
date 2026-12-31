// Each score is in world coordinates, not screen pixels. Consecutive heads
// share a trip: dodging one cocks the next, even if the runner doubles back.
// r: rotating brick, s: scissor, h: hammer, f: spring, b: two-stroke blade.
// Capitals throw a breakaway prop before committing. Never place a fake hitbox.
const SNAP_BOOK={
  '2-1':'H510:435 r990:300',
  '2-2':'f435:495 S735:435',
  '2-3':'R525:375 b810:375',
  '2-4':'s270:435 f510:315 H855:345',
  '2-5':'F225:345 b630:405 r990:495',
  '2-6':'r465:555 S1305:180',
  '2-7':'B525:435 h720:240 s1035:270',
  '2-8':'r360:435 F705:375 b1095:495',
  '3-1':'S285:375 h765:405 r900:435',
  '3-2':'f570:345 R780:465 b945:465',
  '3-3':'b210:330 H615:435 s945:435',
  '3-4':'F645:555 r690:330 h880:340',
  '3-5':'s210:450 B330:542 h570:345 f735:285',
  '3-6':'H285:375 r675:315 b975:435',
  '3-7':'b495:300 S705:435 r975:435',
  '3-8':'R465:405 b780:405 F1005:495',
  '4-1':'H225:345 f510:435',
  '4-2':'b330:405 s630:375 R930:495',
  '4-3':'h420:105 R720:105 s885:495',
  '4-4':'S375:615 h1020:360',
  '4-5':'F270:435 r660:315 s915:435',
  '4-6':'B345:495 h645:135 r900:135',
  '4-7':'s285:375 R645:375 h990:375',
  '4-8':'f450:435 B615:435 h1035:375',
  '5-1':'b305:388 R645:375 f840:435 s990:330',
  '5-2':'b300:450 H660:435',
  '5-3':'S435:315 b855:435 h1020:390',
  '5-4':'h405:330 R765:330 s900:390',
  '5-5':'r345:495 F750:495 s1065:435',
  '5-6':'H210:330 r345:435 B705:330',
  '5-7':'b285:345 h630:330 F1035:495',
  '5-8':'f269:458 B675:495 r1050:495',
  '6-1':'R315:390 s585:435 F975:435',
  '6-2':'h315:375 B615:435 s915:375',
  '6-3':'S510:435 r765:435 b1035:390',
  '6-4':'H330:345 b645:435 R945:405',
  '6-5':'s285:375 R660:345 b900:330',
  '6-6':'B405:105 r690:105 S915:495',
  '6-7':'s450:330 F930:435 h1065:330',
  '6-8':'R285:345 h638:422 B915:450',
  '6-9':'b480:405 r750:495 S1185:435',
  '6-10':'F420:495 b825:495 R1170:390',
  // Zero Hour: low flywheels in the slow fields; high catches at their exits.
  'X1-1':'S315:330 h660:330',
  'X1-2':'f480:435 B735:435 r960:435',
  'X1-3':'h300:390 S660:330',
  'X1-4':'r240:435 f705:435 H1065:375',
  'X1-5':'B255:270 f510:435 s750:375 h924:300',
  'X1-6':'F315:435 r450:435 h765:360',
  'X1-7':'r285:435 B645:435 f825:435',
  'X1-8':'H210:330 s855:435 r1005:435',
  'X1-9':'b240:435 S615:270 h960:375',
  'X1-10':'f405:435 R600:345 b1095:435',
  'X2-1':'R285:375 f735:435 b990:435',
  'X2-2':'h420:270 S615:435 r750:435',
  'X2-3':'s225:435 r495:435 F765:435',
  'X2-4':'F405:435 h735:375 r1080:435',
  'X2-5':'b255:300 S405:330 h840:390',
  'X2-6':'r450:435 H645:330 f850:435',
  'X2-7':'S450:405 f735:435 r870:435',
  'X2-8':'b495:435 R645:435 h1005:330',
  'X2-9':'F285:435 s930:435',
  'X2-10':'h420:270 B855:330 s1080:375',
  'X3-1':'H210:330 s405:330 f645:435',
  'X3-2':'r315:390 B585:405 f735:435',
  'X3-3':'f285:435 b380:403 R735:345',
  'X3-4':'S270:435 h420:330 b765:435',
  'X3-5':'r210:330 F525:435 b900:435',
  'X3-6':'F285:435 h540:330 r840:435',
  'X3-7':'s210:330 R570:390 h735:270',
  'X3-8':'H300:390 b645:435 s1020:330',
  'X3-9':'r405:435 S570:435 f915:435',
  'X3-10':'B840:435 f975:435 s1125:375',
  'X4-1':'s285:375 B645:435 r930:435',
  'X4-2':'F405:435 r690:435',
  'X4-3':'b210:435 h360:270 R645:375',
  'X4-4':'H330:330 f480:435 s615:270',
  'X4-5':'b525:435 R720:435 s870:435',
  'X4-6':'S240:435 h750:330 b1170:375',
  'X4-7':'R300:330 s600:270',
  'X4-8':'r450:435 H645:330 b945:435',
  'X4-9':'F240:435 b675:435 s885:435',
  'X4-10':'s360:435 B585:330 f975:435',
  'X5-1':'H300:330 r585:405 f765:435',
  'X5-2':'b285:435 S885:435',
  'X5-3':'R555:270 f765:435',
  'X5-4':'s300:390 H570:375 b750:435',
  'X5-5':'F465:435 r645:330 b810:435',
  'X5-6':'b240:435 S405:435 h990:330',
  'X5-7':'h210:330 F630:435 s990:345',
  'X5-8':'R660:435 f885:435 b1080:435',
  'X5-9':'s390:330 r765:435 H1140:375',
  'X5-10':'F480:435 b1050:435 R1260:330',
  'NET-G1':'r480:405 H1020:315 f1980:375 b2760:375',
  'NET-G2':'B420:435 r1080:405 s1785:375 F2490:465 h3165:405',
  'NET-G3':'h360:285 s735:405 R1500:435 b2760:270 f3510:405',
  'NET-C1':'S315:330 h1095:300 b1965:435 r2955:360',
  'NET-C2':'f495:435 R1215:375 b2145:435 H3330:345',
  'NET-C3':'r555:405 s1290:330 B1860:405 h2775:375 s3525:345',
  'NET-F1':'F540:435 h990:375 s2100:345 b2580:435',
  'NET-F2':'b330:405 R1455:405 h1800:270 s3105:345',
  'NET-F3':'H540:375 s1245:345 r2190:465 F2865:435 b3390:405',
  'NET-T1':'s240:330 F615:405 b1650:405 r1980:405 S2520:375',
  'NET-T2':'R315:360 f1080:435 h1725:315 s2400:405 b3090:435',
  'NET-T3':'h540:375 B1305:435 r1710:405 S2715:375 f3600:375',
  'NET-D1':'f660:435 r1125:405 H1920:435 b2310:435 s2865:300',
  'NET-D2':'R525:360 b945:435 f2100:435 H2670:345 s3375:345',
  'NET-D3':'s570:345 H1350:345 r2070:435 B3105:435 f3900:405',
  'M1-1':'R900:465 h1590:405 b2595:300 f3675:465 s4365:405',
  'M1-2':'h660:405 b1575:345 S2475:345 r3330:465 f5190:465',
  'M1-3':'F495:465 s1605:345 r3660:405 B4320:465 h5040:465',
  'M1-4':'b690:405 R1860:465 f2310:465 h3810:465 s4725:525 b5160:525',
  'M2-1':'s630:405 h1470:345 R2325:345 f2820:405 b4035:465 S4950:465 h5745:375',
  'M2-2':'F555:435 r1590:525 b2595:465 H3555:465 s4515:405 r5610:465',
  'M2-3':'b480:465 S1530:330 h2370:345 f3390:405 R4110:345 b4710:465 s5850:465',
  'M2-4':'R660:405 f1260:465 b2400:525 s3180:525 H4275:405 r5130:465 b6075:405',
  'M3-1':'h735:405 b1770:405 F2700:405 s3915:465 r4860:405 B5565:435 f6930:465',
  'M3-2':'S480:465 h1575:405 r2490:345 b3405:345 H4320:345 r4950:405 s6180:465 f7140:465',
  'M3-3':'b720:405 H1710:405 f2520:405 r3720:405 S4815:405 f5580:405 b6765:465 r7635:465',
  'M3-4':'R450:465 f1350:465 b2640:345 h3900:405 S4350:405 r5535:345 b6510:465 F7470:465 s8400:465 h9405:465',
  'L1-1':'H630:405 f1680:405 s2340:345 b3060:465 R4335:405 s5775:345 f6390:465 B7110:465 h8340:345 r9000:405 f10050:465',
  'L1-2':'r825:525 S2400:465 h3090:405 b4140:465 f5700:525 H6540:435 s7710:525 b8655:585 r9570:525 F11025:525 h12180:465 b13365:585 r14160:525',
  'L2-1':'f450:525 b1545:465 R2190:525 s3300:525 h4230:525 r5130:465 B6030:465 h6915:465 s7890:435 H8715:405 f9360:465 r10500:525 b11400:465 S12285:405 r13230:465',
  'L2-2':'s690:405 H1650:285 f2310:405 r3570:315 b4530:405 S5475:285 r6795:405 h7395:345 B8040:465 s9330:525 h10260:465 r11220:345 F11940:465 b13185:465 r13830:525',
  'L3-1':'R750:405 b1500:465 s2745:345 h3870:345 F4920:405 r5955:465 s6720:465 b8025:405 H9120:465 r10110:405 f11085:465 S12075:345 b13245:465 h14235:405 r15270:465 B16350:465 s16890:465',
  'L3-2':'b450:465 r2040:405 F2520:405 s3975:465 h4800:405 B5835:465 r6825:405 f7800:465 h8865:345 S9990:405 b10995:465 r11910:405 H12870:465 s13890:465 f14955:405 b15750:465 R16995:405 h18060:465',
  K:'H660:375 r1005:375 S3285:450 b4545:375'
};

// Wall seconds per fixed step vary, the step size does not. Do not key this
// on chapter alone: several online tracks, sky and long haul borrow palette 1.
function stagePace(l){
  if(l[SKYWAY])return 1.26;
  if(!l[GAMBIT])return 1;
  if(l[CIRCUIT])return 1.26;
  if(l[MIDWAY])return l[MIDWAY].long?1.42:1.36;
  if(l[KILN])return 1.38;
  if(l[RIFT_NATIVE])return 1.31;
  if(l.id.startsWith('B'))return 1.24;
  if(l.id.startsWith('X'))return 1.32;
  return [1,1,1.24,1.32,1.28,1.35,1.38][l.chapter]||1;
}
function snapHeads(l){
  if(l[RIFT_NATIVE]){
    const {biome,mirror}=l.rift;
    // Inverted rooms need a clear corridor while gravity settles.
    return (l.rift.sky?[165,1665]:[1065,2535]).map((u,i)=>{
      const x=mirror?2940-u:u;
      const floor=l.tiles.findIndex((row,j)=>j>5&&row[Math.floor(x/30)]===1)*30;
      return {x,y:floor-80,kind:['rh','bs','sr','hb','sb','hr','br','rs'][biome][i],feint:i===biome%2,
        age:-1,armed:false,spent:false};
    }).sort((a,b)=>a.x-b.x);
  }
  if(!l[GAMBIT]||!Object.hasOwn(SNAP_BOOK,l.id))return [];
  return SNAP_BOOK[l.id].split(' ').map(code=>{
    const [x,y]=code.slice(1).split(':').map(Number),kind=code[0].toLowerCase();
    return {kind,x,y,feint:kind!==code[0],age:-1,armed:false,spent:false};
  });
}
// An escaped striker transfers its impulse to the next receiver. A rush
// shortens the fuse; an airborne escape gives it a second bite. No homing.
function tickHeads(g,dt,input){
  const p=g.player,x=p.x+10,y=p.y+13;
  for(let i=0;i<g.heads.length;i++){
    const a=g.heads[i],dx=a.x-x;
    if(g.road?.rising&&!a.armed)continue;
    if(a.spent){
      if(Math.abs(dx)>185){a.spent=false;a.armed=false;a.age=-1;a.link=null;}
      continue;
    }
    if(!a.armed){
      if(Math.abs(dx)>126||Math.abs(a.y-y)>160)continue;
      a.armed=true;a.dir=dx<0?-1:1;a.age=0;
      a.delay=({r:.23,s:.18,h:.31,f:.27,b:.16})[a.kind];
      if(a.link==='rush')a.delay*=.55;
      if(a.link==='back')a.delay+=.14;
      if(a.link==='stop')a.delay=.08;
      a.double=a.kind==='b'||a.link==='air';
      a.passed=false;a.response=null;a.live=false;
      a.brakeX=a.x-42*a.dir;
      if(a.feint&&g.narrator?.settings?.scares!==false)g.emitSfx('crumble');
    }
    a.age+=dt;
    const distance=dx*a.dir;
    if(!a.response){
      if(input.jumpPressed)a.response='air';
      else if(p.vx*a.dir< -55)a.response='back';
      else if(a.age>.19&&Math.abs(p.vx)<25)a.response='stop';
      else if(distance<50)a.response=p.onGround?'rush':'air';
    }
    // Inner trip releases instantly. An outer-ring bait expires on its own.
    if(distance<48&&a.age<a.delay)a.delay=a.age;
    const t=a.age-a.delay;
    const returnAt=a.response==='back'?.64:a.response==='stop'?.88:.72;
    const encore=a.double&&t>=returnAt;
    const u=encore?t-returnAt:t;
    const live=u>=0&&u<(a.double?.53:.81);
    if(live&&!a.live)g.emitSfx(a.kind==='h'?'crumble':'spike');
    a.live=live;
    if(live){
      const wave=Math.sin(13*u);
      // The second blow returns from the opposite side of the same socket.
      const swing=(encore?-1:1)*a.dir;
      a.cx=a.x+swing*(a.kind==='s'?10*Math.cos(16*u):a.kind==='r'?8*wave:encore?8:0);
      a.cy=a.y+(a.kind==='h'?-10*Math.max(0,1-u*12):a.kind==='b'?-6*Math.abs(wave):0);
      const h=g.getPlayerHitbox();
      if(rectsOverlap({x:h.x+3,y:h.y+3,w:h.w-6,h:h.h-6},{x:a.cx-11,y:a.cy-10,w:22,h:20})){
        g.killPlayer(a.kind==='h'?'crush':'spike');return;
      }
    }
    if(!a.passed&&(distance< -18||t>.5)){
      a.passed=true;
      const next=g.heads[i+a.dir];
      if(next&&!next.armed){
        next.link=a.response||'rush';
        if(next.link==='back'||next.link==='stop'){
          // The old pocket reopens behind a hesitation. It cannot travel
          // beyond this head's track, including during a checkpoint reset.
          a.double=true;
        }
        g.chainCount++;
      }
    }
    if(t>(a.double?returnAt+.54:.82)){a.live=false;a.spent=true;}
  }
}

// A seized ram, a folding vise or a fractured flywheel. Sockets share the
// same palette as real heads but break apart before entering the hitbox.
function jammedTool(c,x,y,age,variant,quiet,p,dir=x<p.x+10?-1:1){
  if(age<0||age>=.48)return;
  const t=Math.min(1,age/.18),k=Math.max(0,(age-.18)/.30);
  const reach=quiet?0:72*(1-t)**2+38*k;
  const ink='#271934',edge='#ffb64b',metal='#b44039';
  c.save();c.globalAlpha*=1-k;
  const part=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(a,b,w,h);};
  // Break rather than switching sides or following the runner.
  if(variant!==0&&(x-p.x-10)*dir+reach<34){c.restore();return;}
  if(variant===0){
    c.translate(x,Math.min(y,p.y-18)-reach);
    part(-9,-90,18,77,ink);part(-4,-88,7,72,'#81515a');
    part(-26,-24,52,24,ink);part(-23,-21,46,14,metal);
    for(let j=-18;j<23;j+=12)part(j,-19,6,10,edge);
    part(-20,-6,40,3,'#fff5c5');
  }else{
    c.translate(x,y);
    c.scale(dir,1);c.translate(reach,0);
    if(variant===1){
      for(const side of [-1,1]){
        c.save();c.scale(1,side);c.translate(0,3+reach*.48);
        part(-15,0,42,19,ink);part(-12,3,36,12,metal);
        part(-11,3,5,12,edge);part(-10,4,26,3,'#ffec9f');c.restore();
      }
    }else{
      if(!quiet)c.rotate(age*16);
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2);part(-7,-18-18*k,14,18,ink);part(-4,-15-18*k,8,13,metal);part(-4,-15-18*k,8,4,edge);
      }
      part(-5,-5,10,10,'#fff5c5');
    }
  }
  if(k>0)for(let j=-2;j<=2;j++)part(j*16*k,-8-(3-j%2)*12*k+40*k*k,5,4,j%2?edge:ink);
  c.restore();
}
function paintHeads(c,g,settings){
  const quiet=settings.reduceMotion||settings.antiFlash;
  for(const a of g.heads){
    if(!a.armed||a.spent)continue;
    if(a.feint&&settings.scares!==false){
      const v={s:0,r:1,h:2,f:0,b:1}[a.kind];
      jammedTool(c,a.brakeX,a.y+(a.kind==='h'?54:-12),a.age,v,quiet,g.player,a.dir);
    }
    if(!a.live)continue;
    c.save();c.translate(Math.round(a.cx),Math.round(a.cy));
    const ink='#261831',hot='#ff404f',light='#fff2bf',gold='#ffae40';
    const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    if(a.kind==='h'||a.kind==='s'){
      if(a.kind==='s')c.rotate(Math.PI/2);
      box(-15,-13,30,26,ink);box(-12,-10,24,17,'#bc3537');
      for(let j=-10;j<12;j+=8)box(j,-9,4,13,gold);
      box(-11,5,22,5,light);box(-11,10,22,2,hot);
    }else if(a.kind==='f'){
      box(-15,6,30,8,ink);box(-12,9,24,3,gold);
      for(let j=-12;j<=6;j+=9){
        box(j,-4,8,12,hot);box(j+2,-10,5,9,light);box(j+3,-13,3,4,hot);
      }
    }else{
      if(!quiet)c.rotate(a.age*(a.kind==='r'?14:-21));
      for(let j=0;j<4;j++){
        c.rotate(Math.PI/2);box(-7,-16,14,17,ink);box(-5,-14,10,14,hot);box(-5,-14,8,4,light);
      }
      box(-6,-6,12,12,ink);box(-3,-3,6,6,gold);
    }
    c.restore();
  }
}
