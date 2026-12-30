// A single continuous stage. Terrain is static; moving hazards are independent
// of tiles so a retry never changes a wall, jump distance or collision seam.
const KILN=Symbol('kiln');
const KILN_STOPS=[[290,450],[1230,450],[2310,540],[3390,540],[4020,450]];
function kilnStage(){
  const w=178,h=26,tiles=buildArena(w,h,h-1);
  for(let col=1;col<w-1;col++){
    const floor=col<74?15-[46,50,54,58].filter(i=>col>=i).length:
      18-[119,123,127].filter(i=>col>=i).length;
    const roof=col<27?8:col<38?9:col<44?7:col<53?5:col<75?4:
      col<82?8:col<110?7:col<118?10:col<135?7:col<158?8:6;
    fillRect(tiles,col,1,1,roof-1,1);
    fillRect(tiles,col,floor,1,h-floor,1);
  }
  const lv=makeLevel({id:'K',chapter:3,index:1,nameZh:'磚窟機關道',nameEn:'The Crooked Kiln',
    hintZh:'裂縫會翻面，先引它出手。矮通道用走的。藍箭頭會把你送上天花板，紅鈕是存檔點。門跑掉了就追！',
    hintEn:'Bait the cracked bricks. Walk under low teeth. Blue arrows flip gravity, red switches save. Chase the runaway door!',
    width:w,height:h,tiles,traps:[scareAt('hatch',2175,252,1),scareAt('bite',4125,356,2)],spawn:{x:280,y:424},exit:{x:4330,y:402,w:38,h:48}});
  lv[KILN]=true;
  return scoreGambit(lv);
}
function resetKiln(g){
  const stop=g.kiln?.stop||0;
  g.kiln={stop,flip:0,press:0,blade:0,ceiling:0,door:0,bounce:0,callout:'',life:0};
  const [x,y]=KILN_STOPS[stop];
  g.player.x=x-10;g.player.y=y-26;
}
function kilnQuip(g,zh,en){
  g.kiln.callout=g.lang==='zh-TW'?zh:en;
  g.kiln.life=1.12;
}
// Sawteeth use a narrow tip and a broad base, not a lethal rectangular void.
function kilnTeeth(g){
  const k=g.kiln,rows=[];
  const strip=(x,y,n,down=false,w=38,h=39)=>{
    for(let i=0;i<n;i++)rows.push({x:x+w*i,y,w,h,down});
  };
  strip(68,450,3);strip(474,240,5,true);
  strip(933,270,4,true,37,42);
  strip(1540,150,2,true);strip(1940,330,1,false,40,35);
  strip(2110,120,3,true);strip(2460,210,1,true);
  strip(2630,540,13,false,39,41);
  strip(2780,210,2,true,30,30);
  strip(3410,300,3,true);
  strip(3800,210,2,true);
  strip(4210,240,3,true);
  strip(4730,450,1,false,40,35);
  if(k.bounce>0)strip(4360,450,1,false,40,34*Math.min(1,k.bounce*5));
  for(const b of kilnBlocks(k)){
    if(b.teeth)strip(b.x,b.up?b.y:b.y+b.h,b.teeth,!b.up,b.w/b.teeth,b.tip);
  }
  return rows;
}
function kilnBlocks(k){
  const blocks=[];
  const pulse=(t,delay,inTime,hold,outTime)=>{
    const u=t-delay;
    return Math.max(0,Math.min(1,u/inTime,(inTime+hold+outTime-u)/outTime));
  };
  // Floor plug springs up, sinks, then a separate roof press comes down.
  const rise=pulse(k.flip,.33,.15,.45,.26);
  blocks.push({x:540,y:450-65*rise,w:60,h:66,up:true,teeth:2,tip:29*rise});
  const drop=pulse(k.press,.31,.23,.56,.38);
  blocks.push({x:822,y:90+149*drop,w:90,h:180,teeth:3,tip:32});
  const shove=pulse(k.ceiling,.32,.22,.52,.27);
  blocks.push({x:3045,y:90+121*shove,w:78,h:120,teeth:2,tip:30*Math.min(1,shove*3)});
  return blocks;
}
function kilnBlade(k){
  const t=Math.max(0,Math.min(1,(k.blade-.25)/1.24));
  return {x:3750-268*t,y:585-104*Math.sin(t*Math.PI),angle:-t*Math.PI*3};
}
function stepKiln(g,dt){
  const k=g.kiln,p=g.player,x=p.x+10;
  k.life=Math.max(0,k.life-dt);
  const dir=x>=2540&&x<3210?-1:1;
  if(g.gravityDir!==dir){
    g.gravityDir=dir;p.vy=0;p.onGround=false;g.emitSfx('gravity');
    kilnQuip(g,dir<0?'地板在上面！':'還是下面好。',dir<0?'Floor upstairs!':'Back down.');
  }
  if(k.stop+1<KILN_STOPS.length && x>=KILN_STOPS[k.stop+1][0]){
    k.stop++;g.emitSfx('secret');g.emitNarrator('save_mark');kilnQuip(g,'記住這裡。','Saved here.');
  }
  for(const [key,start] of [['flip',405],['press',685],['ceiling',2875],['blade',3450]]){
    if(!k[key]&&x>=start&&x<start+80){g.emitSfx('crumble');k[key]=dt;}
    else if(k[key]>0)k[key]=Math.min(3,k[key]+dt);
  }
  if(k.flip>0&&k.flip<=dt)kilnQuip(g,'這塊磚會跳！','That brick jumps!');
  if(k.press>0&&k.press<=dt)kilnQuip(g,'別抬頭。','Don’t look up.');
  if(k.blade>0&&k.blade<=dt)kilnQuip(g,'誰踢的？','Who kicked that?');
  if(!k.door&&x>4200){
    g.emitSfx('fake_clear');kilnQuip(g,'門長腳了？！','It has legs?!');k.door=dt;
  }
  if(k.door){
    k.door+=dt;
    const t=Math.min(1,k.door/1.6);
    g.exitPos.x=4330+710*(1-(1-t)**2);
    g.exitPos.y=402-30*Math.abs(Math.sin(5*Math.PI*t));
    if(k.door>.51)k.bounce+=dt;
  }
  const h=g.getPlayerHitbox();
  const b={x:h.x+3,y:h.y+3,w:h.w-6,h:h.h-6};
  for(const t of kilnTeeth(g)){
    if(t.h<2)continue;
    const dx=Math.max(0,Math.abs(b.x+b.w/2-t.x-t.w/2)-b.w/2);
    const reach=t.h*(1-2*dx/t.w);
    if(reach>0 && (t.down? b.y<t.y+reach&&b.y+b.h>t.y : b.y+b.h>t.y-reach&&b.y<t.y)){
      g.killPlayer('spike');return;
    }
  }
  for(const block of kilnBlocks(k))if(rectsOverlap(b,block)){g.killPlayer('crush');return;}
  const blade=kilnBlade(k);
  if(Math.hypot(x-blade.x,p.y+13-blade.y)<38)g.killPlayer('spike');
}
