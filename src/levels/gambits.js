// Only official stages receive the symbol. A shared level cannot opt in by copying its ID.
// Scripts are executable scene directions, not a random skin attached to a universal trap.
const GAMBIT=Symbol('stage direction'), GAMBITS=Object.create(null);
function scoreGambit(lv){lv[GAMBIT]=GAMBITS[lv.id];return lv;}
function scene(id,title,play,pressure=[]){
  if(GAMBITS[id])throw Error('Duplicate scene '+id);
  GAMBITS[id]={title,play,pressure};
}
class Gambit{
  constructor(script){
    this.script=script;this.t=0;this.seen={};this.props=[];this.idle=0;this.run=0;
    this.jumps=0;this.turns=0;this.dir=0;this.landings=0;this.lastGround=false;
  }
  clone(){
    return Object.assign(new Gambit(this.script),this,{seen:{...this.seen},props:this.props.map(p=>({...p}))});
  }
  once(key,condition){
    if(!condition||this.seen[key])return false;
    this.seen[key]=this.t;return true;
  }
  since(key){return this.seen[key]?this.t-this.seen[key]:-1;}
  at(lo,hi){return this.x>=lo&&this.x<hi;}
  // x is the centre, y the baseline. Velocities are fixed at release, no following the player.
  put(kind,x,y=450,life=1,vx=0,vy=0,wait=0){
    this.props.push({kind,x,y,life,vx,vy,age:-wait});
  }
  remove(kind){this.props=this.props.filter(p=>p.kind!==kind);}
  tick(g,dt,input){
    const p=g.player;
    this.t+=dt;this.x=p.x+10;this.y=p.y+p.h;
    this.v=p.vx;this.ground=p.onGround;this.up=p.vy< -15;this.fall=p.vy>20;
    this.jump=!!input.jumpPressed;this.air=this.jump&&!this.ground;
    this.land=this.ground&&!this.lastGround&&this.t>.15;
    const dir=(input.right?1:0)-(input.left?1:0);
    this.turn=!!dir&&!!this.dir&&dir!==this.dir;
    if(dir)this.dir=dir;
    if(this.turn)this.turns++;
    if(this.jump)this.jumps++;
    if(this.land)this.landings++;
    this.idle=this.ground&&!dir&&Math.abs(this.v)<15?this.idle+dt:0;
    this.run=dir&&Math.abs(this.v)>135&&!this.turn?this.run+dt:0;
    this.lastGround=this.ground;
    this.script.play(this,g);
    for(let i=this.props.length-1;i>=0;i--){
      const o=this.props[i];
      o.age+=dt;
      if(o.age>=o.life){this.props.splice(i,1);continue;}
      if(o.age<0)continue;
      o.x+=o.vx*dt;o.y+=o.vy*dt;
      if(!['saw','fang','bolt'].includes(o.kind))continue;
      if(o.age<dt+.000001)g.emitSfx('spike');
      const w=o.kind==='fang'?30:18,h=o.kind==='bolt'?9:18;
      if(rectsOverlap(g.getPlayerHitbox(),{x:o.x-w/2,y:o.y-12-h/2,w,h})){
        g.killPlayer('spike');return;
      }
    }
  }
}
function paintGambit(c,b,quiet,g,settings){
  for(const o of b.props){
    if(o.age<0)continue;
    if(g?.pace>1&&(o.kind==='chalk'||o.kind==='wheel')){
      if(settings.scares!==false)jammedTool(c,o.x,o.y-14,.48*o.age/o.life,o.kind==='chalk'?0:2,quiet||settings.antiFlash,g.player);
      continue;
    }
    c.save();c.translate(Math.round(o.x),Math.round(o.y));
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const ink='#211935',light='#fff3cd',gold='#ffc647',red='#fd5860',aqua='#51f5c4';
    const poly=(points,fill)=>{
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
      c.closePath();c.fillStyle=fill;c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();
    };
    const k=o.kind;
    if(k==='coin'||k==='key'){
      box(-9,-24,18,22,ink);box(-6,-22,12,18,gold);box(-3,-19,4,11,light);
      if(k==='key'){box(3,-14,20,6,gold);box(16,-10,5,7,gold);}
    }else if(k==='flag'||k==='cross'){
      box(-3,-53,6,53,ink);box(-2,-52,3,50,light);
      box(0,-52,30,20,ink);box(2,-50,26,16,k==='flag'?aqua:red);
      if(k==='cross'){box(12,-48,5,12,light);box(8,-44,13,4,light);}
      else{box(6,-43,5,5,ink);box(11,-40,5,4,ink);box(16,-46,5,7,ink);}
    }else if(k==='left'||k==='right'||k==='up'){
      if(k==='left')c.scale(-1,1);
      if(k==='up')c.rotate(-Math.PI/2);
      poly([[-21,-7],[1,-7],[1,-15],[21,0],[1,15],[1,7],[-21,7]],gold);
    }else if(k==='echo'||k==='shade'){
      c.globalAlpha=k==='echo'?.72:.92;
      const col=k==='echo'?aqua:'#4c385f';
      box(-11,-28,22,25,ink);box(-8,-25,16,17,col);box(-13,-21,26,4,gold);
      box(1,-17,5,5,light);box(-10,-6,7,6,col);box(3,-6,7,6,col);
    }else if(k==='door'||k==='shut'){
      box(-21,-54,42,54,ink);box(-17,-50,34,50,k==='shut'?red:aqua);
      box(-13,-46,26,45,'#343257');box(4,-24,6,6,gold);
      if(k==='shut')for(let j=-12;j<14;j+=8)box(j,-47,4,47,red);
    }else if(k==='brick'||k==='crack'){
      for(const dx of [-30,0]){box(dx,0,30,22,ink);box(dx+2,2,26,17,'#af5832');box(dx+2,2,26,4,'#ffb265');}
      if(k==='crack'){box(-11,0,8,9,ink);box(-6,8,8,9,ink);}
    }else if(k==='curtain'){
      c.globalAlpha=.78;
      for(let i=-36;i<36;i+=12){box(i,-128,12,128,ink);box(i,-128,8,126,'#493254');}
      box(-36,-125,72,6,gold);
    }else if(k==='eyes'){
      box(-20,-20,38,21,ink);box(-15,-16,9,10,light);box(4,-16,9,10,light);
      box(-12,-13,4,6,red);box(7,-13,4,6,red);
    }else if(k==='bolt'){
      if(o.vx<0)c.scale(-1,1);
      poly([[-16,-17],[4,-17],[4,-22],[17,-12],[4,-2],[4,-7],[-16,-7]],red);
      box(-13,-14,20,4,light);
    }else if(k==='fang'||k==='chalk'){
      for(let j=-18;j<18;j+=12)poly([[j,0],[j+6,-25],[j+12,0]],k==='fang'?red:'#d6ceff');
    }else if(k==='saw'||k==='wheel'){
      c.translate(0,-12);if(!quiet)c.rotate(o.age*8);
      for(let i=0;i<4;i++){c.rotate(Math.PI/2);box(-6,-16,12,20,ink);box(-4,-14,8,12,k==='saw'?red:light);}
      box(-5,-5,10,10,gold);
    }
    c.restore();
  }
}

// Paradise: establish conventions, then cash in a different habit in each room.
scene('1-1','落差保險',b=>{
  if(b.once('step',b.at(143,224)))b.put('brick',268,360,1.2);
  if(b.once('fall',b.x>222)){b.remove('brick');b.put('crack',268,360,.48,0,230);}
  if(b.once('chase',b.at(232,344)&&b.turn&&b.fall))b.put('saw',204,450,.73,136);
});
scene('1-2','跟錯示範者',b=>{
  if(b.once('pace',b.x>154))b.put('echo',231,450,1.32,175,-66);
  if(b.once('copy',b.at(314,440)&&b.air)){b.put('shade',469,360,.7,0,95);b.put('bolt',572,297,.7,-245);}
  if(b.once('under',b.ground&&b.at(450,515)))b.put('up',488,367,.48,0,-64);
});
scene('1-3','撿回掉落的果實',b=>{
  if(b.once('fruit',b.x<824))b.put('coin',800,317,1.8,42,66);
  if(b.once('return',b.x<748))b.put('coin',797,450,3);
  if(b.once('greed',b.seen.return&&b.dir>0&&b.at(721,806))){b.remove('coin');b.put('saw',855,450,.85,-170);}
});
scene('1-4','樓梯多一級',b=>{
  if(b.once('ledge',b.x>196)){b.put('brick',435,302,2);b.put('up',420,269,1.5);}
  if(b.once('miss',b.at(370,496)&&b.fall)){b.remove('brick');b.put('left',429,278,.64,-94);}
  if(b.once('correct',b.seen.miss&&b.air&&b.x<505))b.put('bolt',320,224,.9,225);
});
scene('1-5','落點競標',b=>{
  if(b.once('bid',b.at(276,411))){b.put('flag',636,420,1.5);b.put('coin',672,389,2,-24);}
  if(b.once('sell',b.x>531)){b.remove('flag');b.put('flag',765,450,.85,80);}
  if(b.once('wait',b.at(610,735)&&b.idle>.29))b.put('fang',699,420,.55);
});
scene('1-6','等完才催',b=>{
  if(b.once('hold',b.at(380,578)&&b.idle>.34))b.put('right',537,361,.6,60);
  if(b.once('quit',b.since('hold')>.12&&b.since('hold')<.6&&b.v<0))b.put('bolt',316,450,.8,232);
  if(b.once('release',b.x>584))b.put('eyes',682,410,.7,-83);
});
scene('1-7','存檔複寫',b=>{
  if(b.once('ink',b.x>332))b.put('flag',513,390,2.4);
  if(b.once('copy',b.x>512)){b.remove('flag');b.put('flag',600,390,.65);b.put('cross',514,390,1);}
  if(b.once('recheck',b.x>565&&b.x<720&&b.turn&&b.v>0))b.put('fang',534,390,.47);
});
scene('1-8','門跑了誰留守',(b,g)=>{
  if(b.once('home',g.exitPos.x<1000)){b.put('door',1156,450,2.4);b.put('echo',1060,450,1.28,-203);}
  if(b.once('knock',b.since('home')>.32&&b.x>1140&&b.idle>.24)){b.remove('door');b.put('saw',1224,450,.9,-210);}
});
// Forest: objects have motives of their own.
scene('2-1','雲的影子',b=>{
  if(b.once('shade',b.at(228,407)))b.put('shade',408,390,1.9,142);
  if(b.once('sky',b.at(411,582)&&b.up))b.put('brick',590,271,.64,70,-72);
  if(b.once('down',b.seen.sky&&b.land&&b.x<570))b.put('saw',418,390,.92,155);
});
scene('2-2','穿牆的嚮導',b=>{
  if(b.once('tunnel',b.x>307))b.put('echo',430,510,1.2,190);
  if(b.once('blind',b.x>486))b.put('curtain',547,510,.45,0,-250);
  if(b.once('climb',b.at(492,604)&&b.air))b.put('bolt',684,367,.61,-306);
});
scene('2-3','死巷才是入口',b=>{
  if(b.once('sign',b.t>.08))b.put('right',486,360,4);
  if(b.once('secret',b.x<186)){b.remove('right');b.put('flag',385,450,1.7,0,-82);}
  if(b.once('loop',b.seen.secret&&b.turns>2&&b.at(241,429)&&b.dir<0))b.put('fang',207,450,.68);
});
scene('2-4','有價的警告',b=>{
  if(b.once('chime',b.at(236,340)))b.put('coin',397,415,1.2,62);
  if(b.once('price',b.x>475)){b.remove('coin');b.put('key',576,409,1.4);}
  if(b.once('gaze',b.at(502,630)&&b.idle>.18)){b.remove('key');b.put('saw',685,450,.85,-213);}
});
scene('2-5','偷走第四拍',b=>{
  if(b.once('beat',b.x>400))for(let i=0;i<3;i++)b.put('brick',660+60*i,390,.35,0,0,i*.246);
  if(b.once('sync',b.at(801,887)&&b.air))b.put('bolt',1004,267,.84,-280);
  if(b.once('off',b.x>892))b.put('crack',822,390,.51,0,220);
});
scene('2-6','樓下的招牌',b=>{
  if(b.once('fork',b.at(490,756))){b.put('door',692,540,4);b.put('right',650,499,3);}
  if(b.once('roof',b.at(702,864)&&b.y<390))b.put('echo',759,360,.84,35,206);
  if(b.once('bottom',b.at(794,920)&&b.y>520&&b.dir<0))b.put('bolt',681,555,.93,234);
});
scene('2-7','倒數消失的半秒',b=>{
  if(b.once('clock',b.x>150))for(let i=0;i<3;i++)b.put('eyes',295+i*62,342,.45,0,0,i*.45);
  if(b.once('hide',b.since('clock')>.97&&b.x<390&&b.idle>.4))b.put('saw',146,450,1.25,201);
  if(b.once('run',b.at(550,717)&&b.run>.95))b.put('shade',711,450,.69,-275);
});
scene('2-8','被鑰匙追', (b,g)=>{
  if(b.once('lure',b.at(182,323)))b.put('key',318,390,1.4,111,-8);
  if(b.once('unlock',!g.exitLocked)){b.remove('key');b.put('key',b.x+122,b.y-4,1,-202);}
  if(b.once('turn',b.since('unlock')>.1&&b.since('unlock')<.87&&b.turn))b.put('saw',b.x-95,b.y,.7,172);
});
// Clockworks.
scene('3-1','傳送帶上的逆行',b=>{
  if(b.once('belt',b.x>196))b.put('left',323,395,1.4,-113);
  if(b.once('jam',b.at(286,420)&&b.dir<0&&b.v>12))b.put('bolt',176,450,.65,264);
  if(b.once('shut',b.x>510))b.put('shut',435,450,1.1);
});
scene('3-2','回彈測重',b=>{
  if(b.once('test',b.x>170))b.put('wheel',344,265,.58,0,267);
  if(b.once('press',b.x>348))b.put('wheel',630,443,.72,0,-257);
  if(b.once('bounce',b.at(495,655)&&b.air&&b.up))b.put('fang',626,311,.62);
});
scene('3-3','轉子留白',b=>{
  if(b.once('spin',b.x>210)){b.put('wheel',305,349,1.45,129);b.put('wheel',517,349,1.45,-129);}
  if(b.once('middle',b.at(373,451)&&b.idle>.16))b.put('fang',414,450,.47,0,0,.24);
  if(b.once('out',b.x>598&&b.fall))b.put('crack',746,435,.75);
});
scene('3-4','真鑰匙的收據',(b,g)=>{
  if(b.once('dup',b.x>196))b.put('key',312,570,2.5);
  if(b.once('get',!g.exitLocked)){b.remove('key');b.put('key',535,472,2,-26,34);b.put('door',310,570,2);}
  if(b.once('refund',b.seen.get&&b.x<597&&b.dir<0))b.put('saw',435,570,1,174);
});
scene('3-5','電梯空層',b=>{
  if(b.once('lift',b.at(295,492)))b.put('brick',481,495,1.3,0,-163);
  if(b.once('skip',b.at(319,504)&&b.y<396)){b.put('left',347,299,1);b.put('door',217,300,1.5);}
  if(b.once('floor',b.seen.skip&&b.x<317&&b.fall))b.put('bolt',196,378,1,144);
});
scene('3-6','背對刀架',b=>{
  if(b.once('bait',b.at(282,486)))b.put('key',542,456,1.64,0,-33);
  if(b.once('draw',b.x>520)){b.remove('key');b.put('shade',658,459,.67,-219);}
  if(b.once('parry',b.seen.draw&&b.at(513,696)&&b.turns>=2&&b.turn))b.put('fang',494,510,.5);
});
scene('3-7','護盾只護影子',b=>{
  if(b.once('buff',b.x>208)){b.put('cross',267,401,.48);b.put('echo',315,450,1.6,178);}
  if(b.once('test',b.at(392,531)&&b.run>1.4))b.put('saw',333,450,.75,283);
  if(b.once('proof',b.x>625))b.put('shade',644,430,.57,5,153);
});
scene('3-8','第三座橋的欠款',b=>{
  if(b.once('one',b.at(282,383)&&b.land))b.put('crack',623,510,1.6);
  if(b.once('two',b.at(528,738)&&b.jump))b.put('brick',932,510,1.3);
  if(b.once('debt',b.seen.one&&b.seen.two&&b.x>807&&b.idle>.18))b.put('saw',780,510,1.02,220);
  if(b.once('toll',b.x>973))b.put('shut',1191,510,.45,0,-256);
});
// Heat and cold.
scene('4-1','冰面煞車痕',b=>{
  if(b.once('skid',b.at(161,354)&&b.v>101&&b.dir<0))b.put('crack',b.x+72,450,1.4);
  if(b.once('echo',b.at(531,705)))b.put('shade',673,450,.86,-137);
  if(b.once('brake',b.seen.skid&&b.seen.echo&&b.turn&&b.dir<0))b.put('saw',b.x-109,450,.92,195);
});
scene('4-2','泥地浮標',b=>{
  if(b.once('mud',b.x>211)){b.put('flag',342,504,1.22,0,45);b.put('brick',391,425,.82,0,94);}
  if(b.once('sink',b.at(514,633)&&b.y>473&&b.idle>.2))b.put('bolt',754,505,.94,-194);
  if(b.once('dry',b.x>739))b.put('up',772,431,.5,0,140);
});
scene('4-3','天花板的倒影',(b,g)=>{
  if(b.once('flip',g.gravityDir<0)){b.put('echo',397,510,2,128);b.put('crack',540,180,1.5);}
  if(b.once('hang',b.at(380,509)&&g.gravityDir<0&&b.idle>.26))b.put('bolt',614,181,1,-170);
  if(b.once('back',b.seen.flip&&g.gravityDir>0))b.put('shade',b.x,192,.8,-21,244);
});
scene('4-4','假救生梯',b=>{
  if(b.once('lava',b.x>237))for(let i=0;i<3;i++)b.put('brick',343,565-i*49,.74,0,-38,i*.18);
  if(b.once('stall',b.at(311,471)&&b.idle>.28))b.put('saw',244,561,.77,234,-67);
  if(b.once('high',b.x>760&&b.up))b.put('left',893,317,.7);
});
scene('4-5','砲口換邊',b=>{
  if(b.once('shot',b.at(218,420)))b.put('wheel',541,274,1.1,-270,40);
  if(b.once('duck',b.at(480,610)&&b.ground&&b.dir<0))b.put('bolt',351,b.y,.88,244);
  if(b.once('cliff',b.x>748)){b.put('eyes',967,271,.3);b.put('eyes',803,271,.36,0,0,.33);}
});
scene('4-6','神殿的換位',(b,g)=>{
  if(b.once('mirage',b.x>248)){b.put('cross',378,430,1.6);b.put('door',632,198,1.9);}
  if(b.once('shift',g.gravityDir<0)){b.remove('door');b.put('cross',675,189,1.3,115);}
  if(b.once('stop',b.seen.shift&&b.at(625,776)&&b.idle>.38))b.put('bolt',529,180,1,202);
});
scene('4-7','矮洞的高額報酬',b=>{
  if(b.once('low',b.x>290))for(let j=0;j<3;j++)b.put('coin',483+35*j,339-18*j,1.8);
  if(b.once('reach',b.at(436,587)&&b.y<348&&b.air)){b.remove('coin');b.put('bolt',669,261,.83,-273);}
  if(b.once('safe',b.x>680&&b.ground))b.put('chalk',845,450,.64,0,79);
});
scene('4-8','返程單行道',(b,g)=>{
  if(b.once('out',b.x>384))b.put('right',591,351,2.1);
  if(b.once('return',g.exitPos.x<180)){b.put('right',944,392,4);b.put('door',1164,450,2.1);}
  if(b.once('argue',b.seen.return&&b.at(807,999)&&b.turn&&b.dir>0)){b.remove('right');b.put('saw',1082,450,1.12,-176);}
});
// Distortion never consumes a real pause or remaps the actual touch UI.
scene('5-1','反方向的救援',b=>{
  if(b.once('pull',b.x>238))b.put('left',405,333,1.6,52);
  if(b.once('double',b.at(329,510)&&b.turns>1&&b.turn))b.put('echo',501,390,.78,-214);
  if(b.once('third',b.seen.double&&b.turns>3&&b.at(343,508)))b.put('fang',476,390,.55);
});
scene('5-2','稜鏡的錯讀',b=>{
  if(b.once('pair',b.x>262)){b.put('up',444,379,1.2);b.put('shade',488,449,1.6,0,-98);}
  if(b.once('rub',b.since('pair')>.6&&b.at(300,450)&&b.idle>.32))b.put('bolt',534,450,.83,-253);
  if(b.once('clear',b.x>852))b.put('brick',935,402,.69,0,-105);
});
scene('5-3','借走的秒針',b=>{
  if(b.once('lag',b.x>222))for(let i=0;i<3;i++)b.put('wheel',413,430,1.42-i*.37,57+i*80,-60,i*.3);
  if(b.once('wait',b.since('lag')>1.9&&b.at(318,513)&&b.idle>.28))b.put('left',348,362,.6,-105);
  if(b.once('chase',b.seen.wait&&b.at(298,389)&&b.v< -47))b.put('saw',207,450,.88,190);
  if(b.once('fast',b.x>679))b.put('coin',767,342,.42,327);
});
scene('5-4','身高刻痕',(b,g)=>{
  if(b.once('measure',b.x>172))b.put('up',268,388,.64,0,75);
  if(b.once('scale',g.playerScale<.9)){b.put('brick',500,413,1.8);b.put('eyes',500,397,1.8);}
  if(b.once('test',b.seen.scale&&b.at(411,512)&&b.air)){b.remove('brick');b.put('bolt',633,345,.7,-309);}
  if(b.once('restore',b.seen.scale&&g.playerScale>=1))b.put('shade',927,450,.64,0,-135);
});
scene('5-5','影子超車',b=>{
  if(b.once('shadow',b.x>225))b.put('shade',95,510,2,330);
  if(b.once('stop',b.at(414,666)&&b.turn&&b.dir<0))b.put('echo',684,510,.96,-240,-39);
  if(b.once('follow',b.seen.stop&&b.v< -120&&b.x<437))b.put('saw',305,510,.91,187);
});
scene('5-6','延遲的證人',b=>{
  if(b.once('first',b.x>303&&b.jump)){b.mx=b.x;b.my=b.y;}
  if(b.once('repeat',b.since('first')>.36))b.put('echo',b.mx,b.my,.64,158,-132);
  if(b.once('panic',b.since('repeat')>0&&b.since('repeat')<.33&&b.air))b.put('bolt',b.mx+238,b.my-142,.99,-215);
});
scene('5-7','跑出框的磚頭',b=>{
  if(b.once('window',b.x>273)){b.put('brick',483,352,1.7,17,81);b.put('crack',540,352,1.7,17,81);}
  if(b.once('look',b.at(542,741)&&b.idle>.23))b.put('curtain',684,510,.56,-123);
  if(b.once('fall',b.seen.look&&b.turn&&b.x<753))b.put('saw',480,510,1,237);
});
scene('5-8','錯位讀檔',b=>{
  if(b.once('mark',b.at(207,365)&&b.ground)){b.sx=b.x;b.sy=b.y;b.put('flag',b.x,b.y,1.32);}
  if(b.once('load',b.seen.mark&&b.x>628)){b.put('echo',b.x+119,b.sy,1,-216);b.put('flag',b.x+114,b.sy,1.41);}
  if(b.once('rollback',b.seen.load&&b.x<b.sx+233))b.put('bolt',b.sx,b.sy,1.1,299);
});
// Finale: the apparent reward is a new decision.
scene('6-1','頒獎台後門',b=>{
  if(b.once('win',b.x>421)){b.put('door',573,450,1.6);b.put('flag',555,389,1.4);}
  if(b.once('wait',b.at(501,609)&&b.idle>.4)){b.remove('door');b.put('fang',560,450,.52,0,0,.26);}
  if(b.once('escape',b.x>639))b.put('shut',577,450,.75);
});
scene('6-2','假死後的第二具屍體',b=>{
  if(b.once('death',b.x>337))b.put('shade',390,369,1.54,-39,94);
  if(b.once('corpse',b.x>557&&b.land))b.put('echo',b.x+126,b.y,.82,0,167);
  if(b.once('rescue',b.seen.corpse&&b.turn&&b.at(597,793)))b.put('saw',813,450,.97,-222);
});
scene('6-3','開場字幕的退路',b=>{
  if(b.once('intro',b.t>.17))b.put('door',100,450,2);
  if(b.once('leave',b.x>221)){b.remove('door');b.put('left',330,365,1.4);}
  if(b.once('menu',b.seen.leave&&b.x<172&&b.dir<0))b.put('bolt',63,450,.7,240);
});
scene('6-4','第二次折返收費',(b,g)=>{
  if(b.once('mark',b.x>392))b.put('brick',717,510,1.9);
  if(b.once('cut',g.exitPos.x<910)){b.put('flag',847,510,2);b.put('crack',722,510,3);}
  if(b.once('again',b.seen.cut&&b.at(691,822)&&b.turn&&b.dir>0))b.put('saw',899,510,.97,-178);
});
scene('6-5','滑行的替身',b=>{
  if(b.once('slide',b.at(184,331)&&b.v>177))b.put('echo',255,450,2,241);
  if(b.once('split',b.at(391,580)&&b.dir*b.v< -58)){b.put('shade',574,450,1.3,-213);b.put('right',527,369,.72);}
  if(b.once('brake',b.seen.split&&b.turns>=4&&b.x<654&&b.ground))b.put('fang',516,450,.54);
});
scene('6-6','火線的倒影',(b,g)=>{
  if(b.once('shot',g.gravityDir<0&&b.x>310))b.put('wheel',681,488,1.3,-273,-131);
  if(b.once('cover',b.at(492,681)&&g.gravityDir<0&&b.dir<0))b.put('curtain',527,263,.6,99);
  if(b.once('hide',b.seen.cover&&b.idle>.21&&b.x<716))b.put('bolt',398,182,.88,308);
});
scene('6-7','少一塊的連鎖',b=>{
  if(b.once('line',b.x>241))for(let i of [0,1,3])b.put('crack',358+96*i,450,.59,0,146,i*.17);
  if(b.once('gap',b.at(487,576)&&b.land))b.put('coin',548,397,.8,0,-125);
  if(b.once('lift',b.seen.gap&&b.x<665&&b.air))b.put('bolt',729,302,.73,-284);
});
scene('6-8','靜室點名',b=>{
  if(b.once('hush',b.at(357,553)))b.put('eyes',538,465,.61,-108);
  if(b.once('mirror',b.at(633,804)&&b.idle>.27)){b.put('left',703,401,.55);b.put('shade',683,510,1,-164);}
  if(b.once('answer',b.seen.mirror&&b.turn&&b.dir<0&&b.x<806))b.put('saw',552,510,.91,219);
});
scene('6-9','錯算半格',b=>{
  if(b.once('pins',b.x>304))for(let i=0;i<4;i++)b.put('coin',484+60*i,388,1.5,0,0,i*.11);
  if(b.once('odd',b.x>623)){b.remove('coin');b.put('key',732,402,.97,-119);}
  if(b.once('greed',b.at(645,768)&&b.seen.odd&&b.turn&&b.v>36))b.put('bolt',508,423,1,251);
  if(b.once('extra',b.x>1037))b.put('brick',1194,469,.42,0,-115);
});
scene('6-10','錯誤的謝幕順序',(b,g)=>{
  if(b.once('prologue',b.x>242)){b.put('flag',502,510,1.7);b.put('door',659,510,2);}
  if(b.once('accept',b.x>524&&g.exitLocked&&b.idle>.32)){b.remove('door');b.put('saw',699,510,1.1,-195);}
  if(b.once('reward',!g.exitLocked)){b.put('shut',1134,510,1.4);b.put('echo',1045,510,1.55,-232);}
  if(b.once('epilogue',b.seen.reward&&b.x>1209)){b.remove('shut');b.put('door',1210,510,2.2,-121);b.put('left',1335,411,1.25);}
  if(b.once('vote',b.seen.epilogue&&b.x<1156&&b.turns>3))b.put('bolt',997,497,.78,275);
});
