// Hand-scored passages. A bar marks a safe bay. A dot is an intentional
// rest. Each cue is bound to a room index, never to its danger or its art.
// h: hesitation/turn, j: jump, l: landing, b: behind, s: sound,
// r: fast run, e: watching eyes, d: detached shadow.
const MIDWAY=Symbol('midway');
const MID_BOOK=[['磚縫之間','Hairline Cracks'],['盲區劇場','Blind Theatre'],['機關謝幕','Curtain Call']];
const MID_ROUTES=[
  ['磚縫會呼吸','Breathing Bricks','FK.MUF|PNTMLF','1b 3e 7h 11l'],
  ['回程車票','Return Ticket','TRU~F|RNDKHS','0s 1h 4j 7b 10r'],
  ['屋頂的邀請','Roof Party','IUTM~JF|SNIHU','0l 3r 5d 8b'],
  ['第二聲才算','Second Click','WOFDS|.IKCNEP','1r 2j 6s 8h 10e'],
  ['布幕後面','Behind the Drapes','RFUMCTD|INjKSF','0h 3e 5b 9l 12d'],
  ['隧道視差','Tunnel Parallax','LSNTF|PhUTMDNR','0j 3s 6e 9r 11b'],
  ['被偷走的影子','Stolen Shadow','DFRU!OSK|WNMFE','0d 2h 4e 6l 11b'],
  ['門後還有門','Door after Door','?MK.?N|SFUT*<W','0s 4b 7l 9r 13e'],
  ['倒帶工廠','Rewind Works','RUFDRK|tNPRLOWE','0h 3l 7d 9b 11r 13e'],
  ['左右為難','Between Teeth','DSIURrWPF|KJNDHE','0j 3b 5s 7h 11r 14d'],
  ['最後一個破綻','The Last Tell','PFM!UDR|STI=OBNWE','0e 2b 4l 8r 11s 14h'],
  ['謝幕也別信','Never Trust the Bow','EMDUWRF|KST<PNDS*WKFE','1d 4h 6j 10e 12b 15r 18l']
];
const midId=i=>'M'+(1+Math.floor(i/4))+'-'+(1+i%4);
const LONG_BOOK=[['風塔渡口','Windward Crossing'],['雨幕鐘樓','Bells in the Rain'],['極夜列車','Midnight Express']];
const LONG_ROUTES=[
  ['遠岸的信號','The Far Signal','VUFKrVNT|UKVIMVNFDU|.VKSNFV','0j 3b 4e 9l 11r 15s 20d 22b','浮島與逆向路標','Islands & false arrows'],
  ['借來的橋','Borrowed Bridge','YMTFYR|DN!YFMSKYUNT|YIMFYRKU','0b 2s 5h 8e 11l 15r 20d 23j','雙層斷橋','Split-level bridges'],
  ['雨落三次','Third Raindrop','NQIFDQ.SNQU|QTMRQFU|hSQNHFQUTQD','1h 4j 6e 10b 14s 20r 23l 25d','水鏡與逆流','Mirror drains'],
  ['背面的鐘聲','After the Bell','GATJNGCFN|AJGWN<TNGJNC|GAFNGWjNC','0h 1e 4b 7j 10s 15d 18r 23h 25l','升降鐘樓與齒輪','Clockwork lifts'],
  ['未停靠的月台','Passing Station','XTHUFXR!MKXN|SBXFTKHX|=UXRNBXTKSDHX','0h 3l 5s 7d 10r 13b 18e 22j 26h 31b','列車進站與車頂','Arriving trains'],
  ['只剩一站','One Last Stop','EZUKD*RNFZCE|ZFSBUZTHWNR|<DZK!CBEZWFDS','0e 3l 7s 9r 11b 14j 18d 21h 25e 28b 33r','假終點與追鋸','False exits & pursuit']
];
const LONG_TIPS=[
  ['風向標不一定指向落腳處，先看浮島的邊緣。','Trust the island edges, not the arrows.'],
  ['橋面可能縮回去。走下層水道也能從另一端跳出。','The deck can retract. Follow the canal and jump out at the far end.'],
  ['別把第一股水退去當成安全。過了第一個排水口也可能回噴。','A dry drain can erupt again, even behind you.'],
  ['站上銅板搭升降梯。別數鐘聲，看齒輪是否真的收回。','Ride the brass lift. Watch the gears, not the bells.'],
  ['等車窗亮起、車頂與月台齊平再走。','Wait for lit windows and a roof level with the platform.'],
  ['別停在假終點。遇到橫閘，踩亮開關再退回箭頭。','Run past false exits. Trip the shutter switch and back up to the arrow.']
];
const longId=i=>'L'+(1+Math.floor(i/2))+'-'+(1+i%2);
const longStage=i=>midStage(i,true);
// Stable local variation. No wall clock, retry counter or global random state.
function passageDice(route,n,salt){
  let v=Math.imul(route+13,15731)^Math.imul(n+31,789221)^Math.imul(salt+7,1376312589);
  v=Math.imul(v^(v>>>16),0x45d9f3b);
  return ((v^(v>>>16))>>>0)/4294967296;
}
function midStage(i,long=false){
  const [nameZh,nameEn,score,cues]=(long?LONG_ROUTES:MID_ROUTES)[i],pack=Math.floor(i/(long?2:4));
  const events=new Map(cues.split(' ').map(s=>[Number(s.slice(0,-1)),s.slice(-1)]));
  const rooms=[],traps=[],stops=[],sections=[],visits={};
  let floor=16,col=6;
  for(let n=0;n<score.length;n++){
    const kind=score[n],dice=s=>passageDice(i+(long?12:0),n,s);
    const lead=Math.floor(dice(1)*4),wide={Y:25,X:17,A:15,Z:17,L:16,'.':6,'~':7,'=':23,'!':15,'*':14}[kind];
    const span=kind==='|'?13:(wide||('UTNIMFV'.includes(kind)?10:12))+lead+Math.floor(dice(2)*5);
    const start=col*30,x=start+lead*30,y=floor*30,end=start+span*30;
    const rise=kind==='A'?-4:kind==='U'?-2:kind==='N'?2:0;
    const open=kind==='V'||kind==='X'||(long&&kind!=='T'&&dice(3)<[.72,.65,.28,.16,.58,.32][i]);
    const roof=Math.max(1,open?1:floor-(kind==='T'?5:kind==='A'?13:8+Math.floor(dice(4)*4)));
    const split=col+lead+(kind==='A'?10:5);
    sections.push({col,span,floor,rise,split,roof,kind});
    col+=span;
    if(kind==='|'){stops.push({x:start+180,y});continue;}
    floor+=rise;
    const veil=!open&&kind!=='A'&&dice(5)<[.24,.55,.41][pack];
    const sends=!!score[n+1]&&!'|.YAXZ!*=jhtr'.includes(score[n+1])&&
      ((i===0&&!long&&n===0)||('FIUNBH'.includes(kind)&&dice(6)<.73));
    // Deal distinct outcomes to successive copies of the same prop.
    // This is an occurrence within the map, never a count of player deaths.
    const turn=visits[kind]||0;
    visits[kind]=turn+1;
    const trick=(turn+(kind==='F'?0:i))%3;
    const trip=({F:144,M:144,Y:112,E:144,'?':144,Z:172,K:110,S:118,D:108,O:48,
      X:28,A:98,L:108,J:65}[kind]??(51+Math.floor(dice(8)*17)));
    const r={kind,x,y,start,end,roof:roof*30,rise:rise*30,veil,n,long,pack,sends,trick,turn,trip,
      rate:.84+dice(7)*.26,mask:Math.floor(dice(9)*3),
      wire:Math.floor(dice(10)*3),late:dice(11)>.48,open,
      cover:Math.floor(dice(12)*114)+65,flare:.09+dice(13)*.13};
    if(kind==='F'){
      r.panel=traps.length;
      traps.push({id:'plank'+n,type:'invisible_platform',x:x+150,y,w:90,h:30,props:{solid:true,passageDeck:true}});
    }
    // A barred saw needs headroom before the jump. A counterweighted
    // hammer can drop again after the apparent end of its ordinary stroke.
    if(kind==='H'&&(!long||r.late))r.canopy=1.09+dice(16)*.82;
    if(('BC'.includes(kind)&&!long)||(kind==='W'&&r.late&&pack===2))
      r.echo=1.84+dice(17)*.34;
    if(kind==='<'){
      r.gate=traps.length;
      traps.push({id:'gate'+n,type:'invisible_platform',x:x+242,y:r.roof,w:40,h:y-r.roof,props:{solid:true,passageDeck:true}});
    }
    if(kind==='X'||kind==='A'){
      r.deck=traps.length;
      traps.push({id:'ride'+n,type:'invisible_platform',x:x+(kind==='X'?150:90),y,
        w:kind==='X'?240:210,h:24,props:{solid:kind==='A',passageDeck:true}});
    }
    const tag='act'+n+'_';
    if('jhtr'.includes(kind)){
      r.safeReaction={j:'onJump',h:'onStop',t:'onRetreat',r:'onRush'}[kind];
      r.act=traps.length;
      traps.push(...reactionSet(tag,x,y,r.safeReaction));
    }
    if('*=~'.includes(kind)){
      r.act=traps.length;
      const set=dominoSet(tag,x,y,kind!=='=');
      if(kind==='~'){set[0].chain.pop();set.pop();}
      traps.push(...set);
    }
    if(kind==='!'){
      r.act=traps.length;
      const type=long?({1:'falling_spike',4:'offscreen_missile',5:'drop_ceiling'})[i]:
        i===6?'drop_ceiling':'falling_spike';
      traps.push(baitTrap(tag+'bait',x+212,y,type));
    }
    if((kind==='E'||kind==='K'||kind==='W')&&!rooms.some(o=>o.grudge!=null)){
      r.grudge=traps.length;
      traps.push(grudgeSpike(tag+'memory',x+40,y));
    }
    const cue=events.get(n);
    if(cue){
      r.cue=cue;r.prop=traps.length;
      r.mark=Math.min(end-x-42,Math.round(42+dice(14)*('be'.includes(cue)?112:210)));
      const t=scareAt('mask'+n,x+r.mark,y-84,Math.floor(dice(15)*3),true);
      t.props.effect=cue;traps.push(t);
    }
    rooms.push(r);
  }
  const width=col+7,height=Math.max(26,...sections.map(s=>s.floor+7)),tiles=buildArena(width,height,height-1);
  fillRect(tiles,1,16,5,height-16);
  fillRect(tiles,col,floor,6,height-floor);
  for(const s of sections){
    const {col,span,split,roof,rise,floor:f,kind:k}=s;
    fillRect(tiles,col,1,span,roof-1);
    for(let c=col;c<col+span;c++){
      const top=f+(c>=split?rise:0);
      fillRect(tiles,c,top,1,k==='V'?2:height-top);
    }
    const base=split-(k==='A'?10:5);
    if(k==='I')fillRect(tiles,base+4,f-2,4,2);
    if(k==='L')fillRect(tiles,base+4,f-1,9,1);
    if(k==='V')fillRect(tiles,col,height-1,span,1,0);
    if(k==='F'||k==='V')carvePit(tiles,base+5,3,f);
    if(k==='N')carvePit(tiles,base+6,2,f);
    if(k==='X')carvePit(tiles,base+5,8,f);
    if(k==='Y'){
      fillRect(tiles,base+4,f,17,2,0);
      fillRect(tiles,base+7,f,6,1);
    }
  }
  const hints=long?LONG_TIPS[i]:['同一塊磚，直接跑和跳過去可能是兩回事。碰到橫閘先踩開關再往回走。','Running and jumping can trip different traps. Back up after stepping on a shutter switch.'];
  const lv=makeLevel({id:long?longId(i):midId(i),chapter:(long?[1,2,6]:[3,5,6])[pack],index:i%(long?2:4)+1,nameZh,nameEn,
    hintZh:hints[0],hintEn:hints[1],width,height,tiles,traps,spawn:{x:72,y:454},exit:{x:(width-4)*30,y:floor*30-48,w:36,h:48}});
  lv[MIDWAY]={rooms,save:stops[0],stops,pack,long,route:i};
  const ambushes=GAMBITS[lv.id].pressure;
  lv[PINCERS]=passagePincers(rooms.filter(r=>r.kind==='!'||ambushes.includes(r.n)));
  lv[FRONTS]=passageFronts(lv,stops,pack,long,i);
  return scoreGambit(lv);
}
function resetMid(g){
  const plan=g.level[MIDWAY],stop=g.mid?.stop||0;
  g.mid={...plan,saved:stop>0,stop,rooms:plan.rooms.map(r=>({...r,time:0,stage:0,jumped:false,sent:false,signal:0,still:0,seen:false,ride:0}))};
  if(stop){const cp=plan.stops[stop-1];g.player.x=cp.x-10;g.player.y=cp.y-26;}
}
// Drawing, impact sounds and damage consume the same moving geometry.
function midShapes(r){
  const {kind:k,x,y,roof,time:t}=r,shapes=[];
  const teeth=(u,v,count,down=false,h=31)=>{
    if(h<1)return;
    for(let j=0;j<count;j++)shapes.push({x:x+u+j*30,y:v,w:30,h,down,kind:'tooth'});
  };
  const pulse=(start,hold)=>Math.max(0,Math.min(1,(t-start)/.16,(start+.32+hold-t)/.16));
  const press=(u,delay,hold)=>{
    const travel=pulse(delay,hold);
    if(travel<=0)return;
    const h=(y-roof-16)*travel;
    shapes.push({x:x+u,y:roof,w:60,h,kind:'press'});
    teeth(u,roof+h,2,true,16*travel);
  };
  if(k==='P'||k==='W'){
    const swap=k==='W'&&r.trick===2;
    press(swap?228:150,.19,.55);
    if(k==='W')press(swap?150:228,r.pack===0 ? .78 : 1.02,.7);
    else teeth(246,y,2,false,35*pulse(.86,.65));
  }
  if(k==='K'||k==='S'){
    teeth(r.trick===1?168:150,y,2,false,34*pulse(.035,1.3));
    if(k==='S')teeth(30,y,2,false,33*pulse(.15,.5));
    else teeth(240,roof,2,true,46*pulse(.64,.7));
  }
  if(k==='D'){
    if(r.jumped)press(150,.06,.72);
    else teeth(180,y,2,false,35*pulse(.12,1.22));
  }
  if(k==='R'&&t>.19&&t<1.95){
    const q=Math.sin((t-.19)*Math.PI/1.76);
    const sweep=r.trick===0?q:r.trick===1?1-q:Math.abs(Math.sin((t-.19)*Math.PI/.88));
    shapes.push({kind:'blade',x:x+310-185*sweep,y:y-32,w:32,h:32});
  }
  if(k==='T')teeth(66,y-86,7,true,37);
  if(k==='B'){
    // A decoy hammer and its return stroke close different parts of the lane.
    press(209,.31,.32);press(128,.84,.64);
    teeth(257,y,2,false,36*pulse(1.17,.66));
  }
  if(r.echo)press(177,r.echo,1.04);
  if(k==='H'&&t>0){
    if(r.canopy&&t<r.canopy){
      const h=51*Math.min(1,(r.canopy-t)/.22);
      teeth(91,y-113,6,true,h);
    }
    const slide=Math.min(1,Math.max(0,(t-.23)/.54));
    shapes.push({kind:'blade',x:x+231-65*slide,y:y-33,w:32,h:32});
    teeth(201,y,1,false,27*pulse(.53,.75));
  }
  if(k==='J'||k==='M'){
    // Walking never triggers the upper comb; a jump closes the trap.
    if(r.jumped)teeth(60,y-113,8,true,64);
  }
  if(k==='C'){
    press(r.trick===1?236:126,.19,.35);press(r.trick===1?126:236,.73,.44);
    press(164,1.37,.53);
  }
  if(k==='L'&&r.landed)teeth(300,y-30,2,false,Math.min(30,r.landed*135));
  if(k==='O'&&r.bait)teeth(r.bait,y,2,false,32*pulse(.47,.68));
  if(k==='G'&&t>.5&&t<2.44){
    const angle=(t-.5)*Math.PI/1.94,swing=Math.abs(Math.sin(angle*(r.trick===2?2:1)));
    shapes.push({kind:'blade',x:x+180+(r.trick===1?-61:61)*Math.cos(angle*2),y:y-152+119*swing,w:32,h:32});
  }
  if(k==='Q'){
    const jet=(u,start)=>{
      const h=112*pulse(start,.34);
      if(h>1)shapes.push({kind:'jet',x:x+u,y:y-h,w:34,h});
    };
    jet(r.trick===1?231:143,.23);jet(r.trick===1?143:231,r.trick===2?.58:1.28);
    if(r.late)jet(r.trick===2?232:165,2.04);
  }
  if(k==='Z'&&t>0&&t<2.3){
    const u=t*(r.trick===0?184:201);
    shapes.push({kind:'blade',x:x+20+(r.trick===1?Math.min(u,550-u):u),y:y-32,w:32,h:32});
    if(r.trick===2&&u>111)teeth(u-96,y,2,false,24);
  }
  if(k==='E')teeth(180,y,2,false,36*pulse(.015,1.35));
  if(k==='F'&&r.backbite)teeth(152,y,2,false,34*pulse(.02,.79));
  if(k==='U'||k==='I')teeth(30,roof,3,true);
  if(k==='N')teeth(238,y+60,1,false,26);
  if(r.signal){
    const age=r.signal-r.flare;
    const lift=Math.max(0,Math.min(1,age/.1,(.81-age)/.16));
    if(r.wire===0)teeth(108,y,2,false,38*lift);
    if(r.wire===1)teeth(11,y,1,false,32*lift);
    if(r.wire===2&&r.snap)teeth(90,y-117,4,true,64*lift);
  }
  return shapes;
}
// Cues only drive non-solid props. No cue can feed a signal or change
// collision, and no player behaviour is sampled outside this visit.
function passageScare(g,r,d,input){
  const p=g.player,t=g.traps[r.prop],k=r.cue;
  if(d< -90||p.x>r.end+90){
    if(t.phase===2){t.triggered=false;t.phase=0;r.seen=false;}
    r.air=false;return;
  }
  if(d<0||p.x+10>=r.end||r.seen)return;
  if(!p.onGround)r.air=true;
  const hit=k==='j'?input.jumpPressed:k==='l'?r.air&&p.onGround:
    k==='h'?r.still>.21||input.left&&d>24:k==='r'?p.vx>208&&d>r.mark:
    k==='b'?d>r.mark+113&&p.onGround:d>r.mark;
  if(!hit)return;
  r.seen=true;
  t.x=p.x+(k==='b'||k==='h'?-82:k==='d'?-44:48);
  t.y=p.y-(k==='e'?98:58);
  triggerTrap(t,g);
}
function stepDeck(g,r,d,dt){
  const p=g.player,t=g.traps[r.deck];
  if(r.kind==='X'){
    // A train comes into the foreground. Never close the gap through a fall.
    if(!t.solid&&r.time>=(r.late?1.46:.94)&&p.y+p.h<=t.y+1){
      t.solid=true;g.emitSfx('switch');
    }
    if(t.solid&&d< -120){t.solid=false;r.time=0;r.stage=0;}
    return;
  }
  // A lift is a one-way ride, not a jump check. Lower the empty cab as
  // scenery so it can never crush somebody who stepped or fell off.
  const riding=p.onGround&&Math.abs(p.y+p.h-t.y)<2&&d>100&&d<310;
  if(riding){
    r.ride+=dt;
    if(r.ride>=.22){
      const dy=Math.min(t.y-r.y+120,dt*139);
      if(dy>0){t.y-=dy;p.y-=dy;}
    }
  }else if(d<292){
    r.ride=0;
    if(d<92||p.y+p.h>t.y+2)t.y=Math.min(r.y,t.y+dt*177);
  }
  t.solid=t.y===r.y||p.y+p.h<=t.y+1;
}
function stepMid(g,dt,input){
  const m=g.mid,p=g.player,cx=p.x+10;
  if(m.stop<m.stops.length&&cx>=m.stops[m.stop].x&&p.onGround){
    m.stop++;m.saved=true;g.emitSfx('secret');g.emitNarrator('save_mark');
  }
  for(const [idx,r] of m.rooms.entries()){
    const d=cx-r.x,k=r.kind;
    const inside=d>=0&&cx<r.end;
    // The previous panel can latch a wire, not spend it off screen.
    if(r.primed&&inside&&d>=39){
      r.primed=false;r.signal=dt;r.snap=false;
      // Don't charge the unavoidable receiver hold against a closing press.
      const sweep=g.pincers.find(z=>z.front===r.n);
      if(sweep&&r.wire===0&&!sweep.credited){sweep.delay+=r.flare+.81;sweep.credited=true;}
    }
    if(r.signal){
      const before=r.signal;r.signal+=dt;
      if(d<78&&(input.jumpPressed||p.y<r.y-42))r.snap=true;
      if(before<r.flare&&r.signal>=r.flare)g.chainCount++;
      if(r.signal>=r.flare+.81)r.signal=0;
    }
    if(r.sends&&!r.sent&&cx>=Math.min(r.end-46,r.x+241+r.mask*24)&&cx<r.end&&p.onGround){
      r.sent=true;m.rooms[idx+1].primed=true;g.chainCount++;
    }
    r.still=inside&&p.onGround&&Math.abs(p.vx)<30?r.still+dt:0;
    if(r.cue)passageScare(g,r,d,input);
    // Identical flooring: one breaks underfoot, one grabs at your heels,
    // one holds for a runner but gives way on a landing or hesitation.
    if(k==='F'&&!r.time&&inside&&d>=r.trip){
      const panel=g.traps[r.panel];
      if(r.trick===1&&d>=227){
        r.time=dt;r.backbite=true;
      }else if(r.trick===0||r.trick===2&&(r.still>.14||!p.onGround&&d>178)){
        r.time=dt;panel.solid=false;g.emitSfx('crumble');
      }
    }
    if(k!=='F'&&!r.time&&inside&&d>=r.trip&&(k!=='O'||r.still>.19||input.left)){
      r.stage=1;r.time=dt;
      if(k==='Y')g.emitSfx('crumble');
      if(k==='Z')g.emitSfx('fake_clear');
      if(k==='O')r.bait=Math.max(32,Math.min(d-24,r.end-r.x-76));
    }else if(r.time)r.time+=dt*r.rate;
    if(r.deck!==undefined)stepDeck(g,r,d,dt);
    if(k==='<'&&inside&&!r.opened){
      if(d>=156&&!r.armed){r.armed=true;g.emitSfx('switch');}
      if(r.armed&&d<92){
        r.opened=true;g.traps[r.gate].solid=false;g.chainCount++;g.emitSfx('relay');
      }
    }
    if(k==='L'&&inside){
      if(!r.landed&&d>=113&&d<375&&p.onGround)r.landed=dt;
      else if(r.landed)r.landed+=dt;
    }
    if(k==='D'&&r.time>0&&d<(r.late?118:89)&&input.jumpPressed)r.jumped=true;
    if((k==='J'||k==='M')&&d>=0&&d<292&&!r.jumped&&(input.jumpPressed||p.y<r.y-42)){
      r.jumped=true;
    }
    if(r.time>(r.echo?r.echo+1.36:2.9)&&(d< -24||cx>r.end+32)&&k!=='X'){
      if(k==='F'){g.traps[r.panel].solid=true;r.backbite=false;}
      r.bait=0;r.activeShape=false;
      r.time=0;r.stage=0;r.jumped=false;r.sent=false;r.landed=0;
    }
    if(d< -30||cx>r.end+20)continue;
    const shapes=midShapes(r);
    if(shapes.length&&!r.activeShape&&!['T','U','I','N'].includes(k)){
      r.stage++;g.chainCount++;
      g.emitSfx(k==='Q'?'crumble':shapes[0].kind==='press'?'switch':'spike');
    }
    r.activeShape=shapes.length>0;
    for(const b of shapes){
      const dx=Math.max(0,Math.abs(cx-b.x-b.w/2)-6);
      if(dx>=b.w/2)continue;
      if(b.kind==='tooth'){
        const tip=b.h*(1-2*dx/b.w);
        if(b.down?p.y+4>=b.y+tip||p.y+22<b.y:p.y+22<=b.y-tip||p.y+4>b.y)continue;
      }else if(b.kind==='blade'){
        if(Math.hypot(dx,Math.max(0,Math.abs(p.y+13-b.y-16)-9))>14)continue;
      }else if(p.y+4>=b.y+b.h||p.y+22<b.y)continue;
      if(r.kind==='E')g.killPlayer('trap_exit');
      else g.killPlayer(b.kind==='press'?'crush':'spike');
      return;
    }
  }
}
