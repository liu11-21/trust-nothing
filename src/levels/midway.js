// Each score is a continuous brick corridor. | is a safe landing, not a load.
const MIDWAY=Symbol('midway');
const MID_BOOK=[['磚縫之間','Hairline Cracks'],['盲區劇場','Blind Theatre'],['機關謝幕','Curtain Call']];
const MID_ROUTES=[
  ['磚縫會呼吸','Breathing Bricks','FKPTI|SFNKP'],
  ['回程車票','Return Ticket','TPUFR|DINKF'],
  ['屋頂的邀請','Roof Party','KIUTDP|FRNSK'],
  ['第二聲才算','Second Click','WFDISR|PKFTE'],
  ['布幕後面','Behind the Drapes','RFUPTD|INWKSF'],
  ['隧道視差','Tunnel Parallax','ISKTWF|PUFDNR'],
  ['被偷走的影子','Stolen Shadow','DFRUIST|WNKPEF'],
  ['門後還有門','Door after Door','UEKFNRP|SDTFWE'],
  ['倒帶工廠','Rewind Works','WRFDUKT|SNPIWRE'],
  ['左右為難','Between Teeth','DSIURWPF|KNTSDRE'],
  ['最後一個破綻','The Last Tell','PFWEUDRS|TIKNFWDE'],
  ['謝幕也別信','Never Trust the Bow','EDUWRFKST|PNDSRWKFE']
];
const midId=i=>'M'+(1+Math.floor(i/4))+'-'+(1+i%4);
const LONG_BOOK=[['風塔渡口','Windward Crossing'],['雨幕鐘樓','Bells in the Rain'],['極夜列車','Midnight Express']];
const LONG_ROUTES=[
  ['遠岸的信號','The Far Signal','FKBUTHIN|RJCWDSFE|BIFPKHNT'],
  ['借來的橋','Borrowed Bridge','IUTJCFKNS|DWRHEFPB|KSJUNCBFR'],
  ['雨落三次','Third Raindrop','BHUIWTFNCK|JRDSEBFHI|CTUFPNWKJE'],
  ['背面的鐘聲','After the Bell','WUFRCHDNTK|EJIBSKWTRH|FCPUDJENBR'],
  ['未停靠的月台','Passing Station','JDBRHUIEFNC|SBWCFTKHREP|CUJNBWKDSEH'],
  ['只剩一站','One Last Stop','EBUKIJWRNFCH|DCFSBUTHWNJR|IHKRCBEJWFDS']
];
const longId=i=>'L'+(1+Math.floor(i/2))+'-'+(1+i%2);
const longStage=i=>midStage(i,true);
function midStage(i,long=false){
  const [nameZh,nameEn,score]=(long?LONG_ROUTES:MID_ROUTES)[i],pack=Math.floor(i/(long?2:4));
  const width=12+12*score.length,height=24,tiles=buildArena(width,height,height-1);
  const rooms=[],traps=[];
  let floor=16;
  const stops=[];
  for(let n=-1;n<=score.length;n++){
    const col=6+n*12,kind=score[n]||'-',x=col*30,y=floor*30;
    const roof=floor-(kind==='T'?5:kind==='I'||kind==='U'?10:7+(i+n+4)%3);
    for(let j=0;j<12;j++){
      const c=col+j;if(c<1||c>=width-1)continue;
      const step=j>=5?(kind==='U'?-2:kind==='N'?2:0):0;
      fillRect(tiles,c,1,1,roof-1);
      fillRect(tiles,c,floor+step,1,height-floor-step);
    }
    if(kind==='-')continue;
    if(kind==='|'){stops.push({x:x+180,y});continue;}
    if(kind==='U')floor-=2;
    if(kind==='N')floor+=2;
    if(kind==='I')fillRect(tiles,col+4,floor-2,4,2);
    if(kind==='F')carvePit(tiles,col+5,3,floor);
    if(kind==='N')carvePit(tiles,col+6,2,floor);
    const veil=(long?(n+i)%4!==0:pack===2||((n+i)%3<=pack));
    const sends='FI'.includes(kind)||(pack>0&&kind==='U')||(pack===2&&kind==='N')||(long&&'BH'.includes(kind));
    rooms.push({kind,x,y,roof:roof*30,veil,n,long,pack,sends:sends&&!!score[n+1]&&score[n+1]!=='|'});
    if('FEI'.includes(kind))traps.push(scareAt('mask'+n,x+65,y-84,(n+i)%3));
  }
  const lv=makeLevel({id:long?longId(i):midId(i),chapter:(long?[1,2,6]:[3,5,6])[pack],index:i%(long?2:4)+1,nameZh,nameEn,
    hintZh:'聽接力鈕的第二聲。磚縫漏光的地板要跳，壓牆先引出再走。靠近前景可看穿它，綠燈可復活。',
    hintEn:'Wait for the second click. Jump split seams, bait the presses and move close to see through pillars. Green lamps save.',
    width,height,tiles,traps,spawn:{x:72,y:454},exit:{x:(width-4)*30,y:floor*30-48,w:36,h:48}});
  if(long){
    lv.hintZh='兩座綠燈塔可以復活。雙錘會回敲，掃地鋸要跳，頭頂成排的銅鈴下別跳。落地聽見接力聲，先看下一段。';
    lv.hintEn='Two beacons save. Wait for both hammers, jump the low blades and walk beneath bells. A relay click warns of teeth ahead.';
  }
  lv[MIDWAY]={rooms,save:stops[0],stops,pack,long};
  lv[FRONTS]=passageFronts(lv,stops,pack,long,i);
  return lv;
}
function resetMid(g){
  const {rooms,save,pack,stops,long}=g.level[MIDWAY],stop=g.mid?.stop||0;
  g.mid={saved:stop>0,stop,stops,save,pack,long,rooms:rooms.map(r=>({...r,time:0,stage:0,jumped:false,sent:false,signal:0}))};
  if(stop){const cp=stops[stop-1];g.player.x=cp.x-10;g.player.y=cp.y-26;}
}
// Drawing and damage consume the same moving geometry. Warning marks never collide.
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
    press(150,.31,.55);
    if(k==='W')press(228,r.pack===0 ? .78 : 1.02,.7);
    else teeth(246,y,2,false,35*pulse(.86,.65));
  }
  if(k==='K'||k==='S'){
    teeth(150,y,2,false,34*pulse(.32,1.3));
    if(k==='S')teeth(30,y,2,false,33*pulse(r.pack===0 ? .76 : .58,.5));
    else teeth(240,roof,2,true,46*pulse(.64,.7));
  }
  if(k==='D'){
    if(r.jumped)press(150,.39,.72);
    else teeth(180,y,2,false,35*pulse(.51,1.22));
  }
  if(k==='R'&&t>.34&&t<1.95){
    const q=Math.sin((t-.34)*Math.PI/1.61);
    shapes.push({kind:'blade',x:x+310-201*q,y:y-32,w:32,h:32});
  }
  if(k==='T')teeth(66,y-86,7,true,37);
  if(k==='B'){
    // A decoy hammer and its return stroke close different parts of the lane.
    press(209,.31,.32);press(128,.84,.64);
    teeth(257,y,2,false,36*pulse(1.17,.66));
  }
  if(k==='H'){
    const slide=Math.min(1,Math.max(0,(t-.23)/.54));
    shapes.push({kind:'blade',x:x+231-65*slide,y:y-33,w:32,h:32});
    teeth(201,y,1,false,27*pulse(.53,.75));
  }
  if(k==='J'){
    // Walking never triggers the upper comb; a jump closes the trap.
    if(r.jumped)teeth(60,y-113,8,true,64);
  }
  if(k==='C'){
    press(126,.24,.35);press(236,.73,.44);
    press(164,1.37,.53);
  }
  if(k==='E')teeth(180,y,2,false,36*pulse(.46,1.35));
  if(k==='U'||k==='I')teeth(30,roof,3,true);
  if(k==='N')teeth(238,y+60,1,false,26);
  if(r.signal){
    const lift=Math.max(0,Math.min(1,(r.signal-.4)/.14,(1.58-r.signal)/.16));
    teeth(88,y,1,false,38*lift);
    if(r.long&&r.pack>0)teeth(121,y,1,false,29*Math.max(0,Math.min(1,(r.signal-.82)/.14,(1.58-r.signal)/.16)));
  }
  return shapes;
}
function stepMid(g,dt,input){
  const m=g.mid,p=g.player,cx=p.x+10;
  if(m.stop<m.stops.length&&cx>=m.stops[m.stop].x&&p.onGround){
    m.stop++;m.saved=true;g.emitSfx('secret');g.emitNarrator('save_mark');
  }
  for(const [idx,r] of m.rooms.entries()){
    const d=cx-r.x;
    if(r.signal){
      const before=r.signal;r.signal+=dt;
      if(before<.4&&r.signal>=.4){g.emitSfx('spike');g.chainCount++;}
      if(r.signal>=1.58)r.signal=0;
    }
    // A landing, not the passage of time, closes the circuit to the next
    // chamber. Never transmit across a save bay. Backtracking can rearm it.
    if(r.sends&&!r.sent&&d>=241&&d<360&&p.onGround){
      r.sent=true;m.rooms[idx+1].signal=dt;g.chainCount++;g.emitSfx('relay');
    }
    if(!r.time&&d>=0&&d<350){
      r.time=dt;r.stage=1;
      if('PWKSRDEBCH'.includes(r.kind))g.emitSfx('switch');
      if(r.kind==='F')g.emitSfx('crumble');
    }else if(r.time)r.time+=dt;
    if(r.kind==='D'&&r.time>0&&r.time<.38&&input.jumpPressed)r.jumped=true;
    if(r.kind==='J'&&d>=0&&d<292&&!r.jumped&&(input.jumpPressed||p.y<r.y-42)){
      r.jumped=true;g.emitSfx('relay');
    }
    if(r.time>2.6&&(d< -16||d>380)){
      r.time=0;r.stage=0;r.jumped=false;r.sent=false;
    }
    if(d< -30||d>385)continue;
    if('PWKSRDEBCH'.includes(r.kind)&&r.stage===1&&r.time>=.3){
      r.stage=2;g.chainCount++;g.emitSfx('relay');
    }
    if(r.stage===2&&r.time>=.68){
      r.stage=3;g.chainCount++;g.emitSfx('spike');
      if(g.chainCount===2)g.emitNarrator('domino');
    }
    if(r.kind==='C'&&r.stage===3&&r.time>=1.25){r.stage=4;g.chainCount++;g.emitSfx('relay');}
    for(const b of midShapes(r)){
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
