// V5 Circuit. Columns describe the signed course profile; zero means open air.
// All distances, events and traps below are authored for online play only.
const CIRCUIT=Symbol('net-course');
const CIRCUIT_BOOK=new Map();
function course(id,zh,en,chapter,tip,hint,profile,objects,play){
  const mode=Object.keys(NET_TRACKS).find(k=>NET_TRACKS[k].includes(id));
  if(!mode||CIRCUIT_BOOK.has(id))throw Error('Unknown course: '+id);
  const width=profile.at(-1)[0],tiles=buildArena(width,20,20),traps=[];
  const row=x=>profile.reduce((y,[col,h])=>col<=x?h:y,0);
  for(let x=1;x<width-1;x++){
    const y=row(x);if(y)fillRect(tiles,x,y,1,20-y);
  }
  for(const [type,col,w=1,extra] of objects){
    const x=col*30,y=(row(col)||row(col-1))*30,key='n'+traps.length;
    const add=(type,y,h,props={})=>traps.push({id:key,type,x,y,w:w*30,h,props});
    switch(type){
      case 'thorn':add('hidden_spike',y-26,26,{ambush:true,range:44});break;
      case 'trip':traps.push(jumpWire(x,y,w*30));break;
      case 'pulse':traps.push(pulseGate(x+15,y));break;
      case 'ice':add('ice_friction',y,30);break;
      case 'mask':traps.push(scareAt(key,x,y-83,extra||0));break;
      case 'fragile':add('crumble_floor',y,30,{fallDelay:.28,restore:true});break;
      case 'sham':add('disappear_floor',y,30,{ambush:true,range:50});break;
      case 'stone':add('falling_spike',y-193,32,{ambush:true,range:46,reload:1.9});break;
      case 'bait':traps.push(baitTrap(key,x,y,extra));break;
      case 'relay':traps.push(...reactionSet(key,x,y,extra));break;
      case 'double':traps.push(...dominoSet(key,x,y,true));break;
      case 'key':add('true_key',y-27,27);break;
      case 'lift':add('jump_mod',y-220,220,{jumpScale:1.25});break;
      case 'wait':add('patience_gate',y-124,124,{waitSec:extra});break;
      case 'dummy':add('trap_exit',y-48,48);break;
      default:throw Error('Unknown circuit prop: '+type);
    }
  }
  const lv=makeLevel({id,nameZh:zh,nameEn:en,chapter,index:+id.at(-1),width,height:20,tiles,traps,
    hintZh:tip,hintEn:hint,spawn:{x:66,y:row(2)*30-26},exit:{x:(width-5)*30,y:row(width-5)*30-48,w:36,h:48}});
  lv[CIRCUIT]={mode,profile};
  lv[GAMBIT]={title:zh,play};
  CIRCUIT_BOOK.set(id,lv);
}
const circuitLevel=id=>CIRCUIT_BOOK.get(id);
function drawCourseCard(canvas,lv,selected){
  const c=canvas.getContext('2d'),s=canvas.width/lv.width;
  const points=lv[CIRCUIT].profile;
  c.fillStyle='#100f26';c.fillRect(0,0,canvas.width,38);
  for(let i=0;i<points.length-1;i++){
    const [x,h]=points[i];if(!h)continue;
    const left=Math.floor(x*s),w=Math.floor(points[i+1][0]*s)-left,y=10+(h-13)*5;
    c.fillStyle=selected?'#246a6c':'#373557';c.fillRect(left,y,w,38-y);
    c.fillStyle=selected?'#72f4ce':'#a8a1d9';c.fillRect(left,y,w,3);
  }
  c.fillStyle='#ffd873';c.fillRect(canvas.width-15,1,2,16);c.fillRect(canvas.width-13,1,8,6);
}
// Ghost racing rewards route reading over copying a faster player's takeoff.
course('NET-G1','起跑線之後','After the Gun',1,
  '別照著前面的影子跳。黃線下方用走的。','Ignore the false pace runner. Walk under the low wire.',
  [[0,14],[14,0],[16,14],[24,13],[33,14],[44,0],[47,14],[58,13],[68,14],[77,0],[79,14],[91,13],[103,13]],
  [['mask',9],['trip',29,3],['fragile',44,3],['thorn',65],['stone',86]],
  b=>{if(b.once('gun',b.x>126))b.put('echo',222,420,1.45,270,-32);
    if(b.once('lead',b.x>639))b.put('up',877,318,1.4);
    if(b.once('false',b.at(1777,1970)&&b.air))b.put('bolt',2100,264,.87,-262);});
course('NET-G2','逆光隧道','Afterimage Tunnel',3,
  '先過光閘再加速。假終點要跳過。','Brake at the light gate. Leap over the false finish.',
  [[0,16],[12,15],[25,14],[34,0],[36,14],[44,15],[59,16],[68,0],[71,16],[88,15],[98,14],[115,14]],
  [['pulse',18],['sham',34,2],['trip',48,6],['mask',63,1,2],['dummy',82],['thorn',105]],
  b=>{if(b.once('dark',b.x>1053))b.put('curtain',1317,450,.88,-113);
    if(b.once('finish',b.x>2174)){b.put('flag',2460,424,1.44);b.put('echo',2380,480,.63,142);}
    if(b.once('lost',b.at(2530,2780)&&b.dir<0))b.put('saw',2437,480,.98,155);});
course('NET-G3','浮標爭先','Buoy Dash',4,
  '冰後有落差，最後一段別把浮標當落點。','Budget for ice drift. The last buoy floats over a gap.',
  [[0,13],[21,0],[24,14],[37,15],[47,0],[49,15],[62,14],[73,13],[87,0],[90,13],[104,14],[114,0],[117,14],[128,14]],
  [['ice',9,9],['thorn',31],['lift',42,4],['trip',68,2],['fragile',87,3],['mask',95],['ice',105,6]],
  b=>{if(b.once('foam',b.x>948))b.put('wheel',1241,449,.9,125,-89);
    if(b.once('drift',b.x>3041)){b.put('flag',3462,420,2,0,25);b.put('brick',3455,420,1.74);}
    if(b.once('plunge',b.x>3375))b.remove('brick');});
// Chaos: long clear approach lanes give a victim space to dodge a player shot.
course('NET-C1','快遞到府','Special Delivery',2,
  '真假包裹輪流來。留一跳給對手投出的地刺。','Save a jump for the other lane’s spike parcel.',
  [[0,15],[19,0],[21,15],[36,14],[49,15],[63,0],[65,15],[83,14],[96,15],[111,15]],
  [['thorn',12],['sham',19,2],['mask',27],['trip',42,5],['stone',56],['thorn',74],['mask',92,1,1]],
  b=>{if(b.once('gift',b.x>671)){b.put('coin',973,405,1.4,-86);b.put('eyes',954,410,.43,0,0,.69);}
    if(b.once('pickup',b.at(785,971)&&b.idle>.29))b.put('saw',695,450,1.18,182);
    if(b.once('track',b.x>2448))b.put('shade',2743,420,.8,-213);});
course('NET-C2','盲盒轉運站','Blind Cargo',3,
  '吊箱下先試探，等壓牆收回再過；藍色門不是出口。','Bait the press, then take the opening. Jump the decoy door.',
  [[0,16],[15,15],[29,0],[32,15],[49,14],[64,15],[80,0],[82,15],[96,14],[110,15],[124,15]],
  [['trip',7,5],['fragile',29,3],['bait',43,1,'drop_ceiling'],['mask',54],['dummy',71],['thorn',90],['trip',102,5]],
  b=>{if(b.once('stow',b.x>1050))b.put('crack',1230,450,.97,0,-121);
    if(b.once('back',b.at(1090,1160)&&b.dir<0))b.put('bolt',966,450,.78,175);
    if(b.once('code',b.x>1865))b.put('right',2070,391,1.53,81);
    if(b.once('glass',b.x>3034&&b.jump))b.put('curtain',3281,434,.51,-168);});
course('NET-C3','收件人不在','Return to Sender',5,
  '驚嚇後有真刺。紫色區反而不能猶豫。','Two bluffs precede a real strike. Commit through the last plate.',
  [[0,14],[22,15],[38,0],[41,15],[54,14],[66,15],[83,0],[86,15],[99,14],[118,15],[131,15]],
  [['double',9],['ice',25,8],['sham',38,3],['thorn',60],['trip',70,6],['relay',104,1,'onRush'],['mask',122]],
  b=>{if(b.once('deny',b.x>1440))b.put('left',1709,357,.95,-81);
    if(b.once('read',b.at(1520,1707)&&b.turn&&b.dir<0))b.put('saw',1405,450,1,230);
    if(b.once('post',b.x>2960))b.put('chalk',3250,420,.83,0,90);});
// Shared fate has regrouping pockets; a rushed solo attempt can reset the team.
course('NET-F1','一起等一下','Hold the Line',2,
  '在門前完全鬆開方向鍵，再過第二道斷橋。','Let go of movement near the lock, then cross the second bridge.',
  [[0,15],[16,0],[18,15],[38,14],[54,0],[57,14],[70,15],[89,14],[100,14]],
  [['fragile',16,2],['wait',29,1,.85],['mask',41],['sham',54,3],['trip',73,4],['thorn',84]],
  b=>{if(b.once('push',b.at(720,885)))b.put('right',832,349,1.2,91);
    if(b.once('turn',b.seen.push&&b.x<697))b.put('bolt',548,450,.8,248);
    if(b.once('gather',b.x>1350))b.put('flag',1640,420,.98,0,91);});
course('NET-F2','共犯證詞','Alibi',5,
  '鑰匙各自拿。先走低處，不要跟著上方的替身。','Take your own key on foot. Ignore the double overhead.',
  [[0,14],[13,15],[31,14],[46,0],[48,14],[60,13],[73,14],[84,0],[87,14],[106,15],[116,15]],
  [['thorn',9],['key',22],['trip',20,5],['mask',37,1,2],['stone',65],['fragile',84,3],['pulse',98]],
  (b,g)=>{if(b.once('liar',b.x>456))b.put('echo',552,339,1.31,161);
    if(b.once('witness',!g.exitLocked))b.put('key',936,303,1.28,-151);
    if(b.once('doubt',b.seen.witness&&b.x<570))b.put('saw',437,450,1,164);});
course('NET-F3','最後一個別急','Last One Out',6,
  '第一塊暗板要停，最後一段卻要保持速度。','Hesitate on the first plate. Keep moving through the last stretch.',
  [[0,15],[23,14],[34,0],[37,14],[47,15],[68,16],[82,15],[93,0],[95,15],[111,14],[127,14]],
  [['relay',10,1,'onStop'],['mask',27],['trip',52,4],['thorn',72],['sham',93,2],['stone',103]],
  b=>{if(b.once('lie',b.x>196))b.put('right',532,386,1,-39);
    if(b.once('rear',b.x>3016))b.put('saw',2898,450,1.8,204);
    if(b.once('last',b.x>3377))b.put('door',3488,420,.76,112);});
// Tournament avoids remotely moving terrain. Only combat props relay to peers.
course('NET-T1','換棒區','Baton Pass',1,
  '暗刺能被對手點燃；別在斷橋上等。','Rivals can spring spikes. Never wait on a bridge.',
  [[0,14],[18,0],[20,14],[30,15],[45,14],[63,0],[66,14],[82,13],[96,13]],
  [['thorn',10],['mask',26],['trip',35,4],['thorn',54],['fragile',63,3],['stone',76]],
  b=>{if(b.once('baton',b.x>865))b.put('key',1184,392,1.11,-165);
    if(b.once('accept',b.at(968,1196)&&b.turn))b.put('bolt',836,450,.87,204);});
course('NET-T2','折光決勝線','Split Finish',4,
  '滑道後要跳，拱頂下方用走的。','Leap after the slide, stay low under the arch.',
  [[0,15],[21,0],[24,15],[40,14],[52,13],[67,14],[78,0],[80,14],[95,15],[112,15]],
  [['ice',8,10],['thorn',34],['trip',58,4],['sham',78,2],['mask',87],['thorn',102]],
  b=>{if(b.once('glass',b.x>1519)){b.put('brick',1771,327,1.4);b.put('coin',1754,309,1);}
    if(b.once('curve',b.x>2656))b.put('door',2881,450,.68,226);});
course('NET-T3','頒獎台下','Podium Trap',6,
  '躲過兩次假動靜再跳。獎台不是終點。','Wait through two bluffs, then jump. The podium is not the finish.',
  [[0,16],[12,15],[26,0],[29,15],[46,14],[62,15],[81,0],[84,15],[95,14],[113,13],[128,13]],
  [['trip',18,4],['sham',26,3],['double',35],['thorn',55],['mask',72],['fragile',81,3],['dummy',104],['thorn',119]],
  b=>{if(b.once('medal',b.x>2847)){b.put('flag',3118,366,1.7);b.put('coin',3119,304,1.6);}
    if(b.once('victory',b.x>3243))b.put('shade',3530,390,1.21,-210);});
// Director courses alternate breathing space and deliberate attack windows.
course('NET-D1','塔台試射','Test Range',3,
  '看清落點，直道留一跳給管理員。','Reserve a jump for the director on the straight.',
  [[0,15],[20,0],[22,15],[36,14],[55,15],[74,0],[77,15],[92,14],[108,14]],
  [['mask',12],['trip',42,4],['thorn',63],['fragile',74,3],['stone',98]],
  b=>{if(b.once('radar',b.x>310))b.put('eyes',549,392,.58,-168);
    if(b.once('scope',b.x>1469))b.put('wheel',1855,442,1.18,-233,-107);
    if(b.once('hide',b.at(1620,1800)&&b.idle>.5))b.put('saw',1501,450,1.1,156);});
course('NET-D2','靜音機房','Dead Air',5,
  '閘門有空檔。別把布幕當牆。','Use the shutter opening and walk through the curtain.',
  [[0,14],[15,15],[29,0],[31,15],[48,16],[63,15],[76,14],[94,0],[97,14],[113,15],[126,15]],
  [['pulse',10],['sham',29,2],['mask',41],['trip',51,5],['thorn',69],['ice',80,9],['stone',106]],
  b=>{if(b.once('blind',b.x>990))b.put('curtain',1303,450,1.1,-76);
    if(b.once('redo',b.at(1155,1318)&&b.v< -101))b.put('bolt',1077,450,.9,247);
    if(b.once('mute',b.x>2710))b.put('brick',2865,420,.89);});
course('NET-D3','失控總控台','Override',6,
  '先騙出飛彈；末段先走再跳。','Bait the launcher. Walk, then jump at the end.',
  [[0,15],[14,14],[32,0],[35,14],[53,15],[72,16],[86,15],[101,0],[103,15],[121,14],[137,14]],
  [['bait',21,1,'offscreen_missile'],['fragile',32,3],['trip',43,5],['double',59],['thorn',79],['sham',101,2],['trip',111,5],['thorn',129]],
  b=>{if(b.once('pull',b.at(450,605)))b.put('right',642,363,.68,-101);
    if(b.once('light',b.x>2514))b.put('curtain',2772,450,.66,108);
    if(b.once('fake',b.x>3535))b.put('flag',3867,420,.86,0,-91);});

function paintCircuit(c,g){
  const lv=g.level,book=lv[CIRCUIT];
  if(!book)return;
  const colors={coop_ghost:'#7ceaff',chaos:'#ffab67',director:'#f489ad',tournament:'#ffdc71',shared_fate:'#85f7be'};
  c.save();
  for(const pct of [0,25,50,75,100]){
    const x=Math.round(lv.spawn.x+(lv.exit.x-lv.spawn.x)*pct/100);
    let col=Math.floor(x/30);
    while(col>1&&!lv.tiles.some((row,j)=>j>1&&row[col]===1))col--;
    const y=lv.tiles.findIndex((row,j)=>j>1&&row[col]===1)*30;
    const px=col*30+15;
    c.fillStyle='#26203b';c.fillRect(px-2,y-96,4,96);c.fillRect(px-34,y-117,68,25);
    c.fillStyle=colors[book.mode];c.fillRect(px-34,y-117,68,3);
    c.font='bold 14px monospace';c.textAlign='center';c.fillText(pct===0?lv.id:pct===100?'FIN':pct+'%',px,y-98);
  }
  c.restore();
}

// A parcel lands on an existing sprintable tile. It never tracks the
// victim, occupies a pit, or spawns on the exit. No new network tick.
function landParcel(g){
  if(g.level?.[CIRCUIT]?.mode!=='chaos'||!g.gambit)return;
  const {tiles,exit}=g.level,at=g.player.x+10;
  const first=Math.ceil((at+139)/30);
  for(let j=first;j<=first+6&&j*30<exit.x-55;j++){
    const row=tiles.findIndex((line,k)=>k>3&&line[j]===1&&line[j+1]===1);
    if(row<0||tiles[row-1][j]||tiles[row-1][j+1])continue;
    const x=j*30+22;
    if(g.traps.some(t=>x>t.ox-42&&x<t.ox+t.w+42&&['laser_beam','trick_relay','hidden_spike','trap_exit'].includes(t.type)))continue;
    g.gambit.put('fang',x,row*30,1.62,0,0,.25);
    return;
  }
  // A short run-out has no legal spot ahead. Close the retreat instead.
  for(let j=Math.floor((at-96)/30);j>1;j--){
    const row=tiles.findIndex((line,k)=>k>3&&line[j]===1&&line[j+1]===1);
    if(row>0){g.gambit.put('fang',j*30+15,row*30,1.24,0,0,.25);return;}
  }
}
