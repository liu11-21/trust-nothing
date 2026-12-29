// Right-handed course coordinates: x across, y up, z toward the horizon.
// The symbol keeps imported editor JSON out of this independent simulation.
const SKYWAY=Symbol('skyway');
// centre x, near z, far z, width, top, special
const SKY_ISLES=[
  [0,-4,6,8,0,'start'],[0,7.7,14,6,.25,'needle'],
  [3.4,15.7,22,5.6,.6,'crack'],[3.4,23.7,33,7,.65,'relay'],
  [1,34.8,43,8,.95,'save'],[-2.1,44.7,51,5.6,1.25,'real'],
  [4.1,44.7,51,5.2,1.25,'false'],[-4,52.8,61,6,1.3,'sweep'],
  [-1.6,62.8,71,7,1.45,'mimic'],[1,72.8,81,8,1.1,'save'],
  [3.3,82.7,91,6,1.5,'fork'],[-1.5,92.7,99,5.2,1.8,'real'],
  [4.6,92.7,99,5.4,1.8,'false'],[-1.5,100.8,110,7,1.65,'pinch'],
  [1.8,111.8,121,8,1.95,'exit']
].map(([x,a,b,w,y,kind],i)=>({x,a,b,w,y,kind,i}));
const SKY_RESPAWN=[0,4,9];
function skyStage(){
  const lv=makeLevel({id:'3D-1',chapter:1,index:1,nameZh:'雲頂騙局',nameEn:'Skyward Bluff',
    width:40,height:18,tiles:buildArena(40,18,15),spawn:{x:0,y:0},exit:{x:0,y:118,w:2,h:2},
    hintZh:'朝遠處前進，對準腳下的影子再跳。金色箭頭會騙人，找有青色鉚釘的石台。看見紅燈就換邊，出口也會逃跑。',
    hintEn:'Move toward the horizon. Aim with your shadow. Gold arrows lie; look for turquoise rivets. Change sides at red lamps. Even the exit moves.'});
  lv[SKYWAY]=true;return lv;
}
function resetSky(g){
  const stop=g.sky?.stop||0,pad=SKY_ISLES[SKY_RESPAWN[stop]];
  const z=stop?pad.a+2.2:0;
  Object.assign(g.player,{x:pad.x,y:pad.y,z,vz:0,onGround:true,airJumpsLeft:0});
  g.sky={stop,pad:pad.i,cameraX:pad.x,cameraY:pad.y,stride:0,exitX:3.65,
    events:{},banner:'',bannerTime:0,groundY:pad.y};
}
function skyBroken(s,id){
  const k=SKY_ISLES[id].kind;
  return k==='false'&&(s.events['pad'+id]||0)>.32;
}
function skyAt(s,x,z,radius=0){
  return SKY_ISLES.find(t=>z>=t.a-radius&&z<=t.b+radius&&Math.abs(x-t.x)<=t.w/2+radius&&!skyBroken(s,t.i));
}
// Timed volumes are shared by collision and rendering. Lamps always precede damage.
function skyHazards(s){
  const out=[],e=s.events;
  const teeth=(id,x,z,w,d,delay,hold,h=.83)=>{
    const t=e[id]||0,age=t-delay;
    const rise=Math.max(0,Math.min(1,age/.18,(hold+.36-age)/.18));
    out.push({x,z,w,d,h:rise*h,warn:t>0&&age<0});
  };
  teeth('first',0,11.8,2,1.25,.37,1.8);
  teeth('crack',3.4,18.6,2.4,1.35,.48,1.75);
  teeth('relay',4.95,27.9,3.7,1.5,.46,1.6);
  teeth('relay',1.68,30.7,3.4,1.2,1.05,1.65);
  teeth('mimic',-3.3,67.6,3,1.6,.5,2.2);
  teeth('fork',3.3,88,2.35,1.35,.42,2.1);
  teeth('pinch',-3.95,105.4,2.1,2,.37,2.1);
  teeth('pinch',.95,105.4,2.1,2,.67,2.1);
  const sweep=e.sweep||0;
  const u=Math.max(0,Math.min(1,(sweep-.42)/1.8));
  out.push({x:-6.4+4.8*Math.sin(u*Math.PI),z:57.9,w:1.15,d:1.15,h:.76,blade:true,warn:false});
  return out;
}
function skyTick(g,input,dt){
  const p=g.player,s=g.sky,zh=g.lang==='zh-TW',e=s.events;
  const say=(a,b)=>{s.banner=zh?a:b;s.bannerTime=1.65;};
  s.bannerTime=Math.max(0,s.bannerTime-dt);
  for(const key in e)e[key]+=dt;
  const dx=input.axisX??(Number(!!input.right)-Number(!!input.left));
  const dz=input.axisZ??(Number(!!input.forward)-Number(!!input.back));
  const len=Math.max(1,Math.hypot(dx,dz)),speed=7.25;
  const accel=dt*(p.onGround?48:32);
  p.vx=moveToward(p.vx,dx*speed/len,accel);
  p.vz=moveToward(p.vz,dz*speed/len,accel);
  if(p.onGround)p.coyoteTimer=.11;else p.coyoteTimer=Math.max(0,p.coyoteTimer-dt);
  p.jumpBufferTimer=input.jumpPressed ? .13 : Math.max(0,p.jumpBufferTimer-dt);
  if(p.coyoteTimer>0&&p.jumpBufferTimer>0){
    p.vy=8.6;p.onGround=false;p.coyoteTimer=p.jumpBufferTimer=0;
    g.jumped=true;g.emitSfx('jump');g.onHaptic?.('jump');
  }
  const oldY=p.y,grounded=p.onGround;
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  p.vy-=22*dt;p.y+=p.vy*dt;p.onGround=false;
  const pad=skyAt(s,p.x,p.z,.14);
  if(pad&&p.vy<=0&&oldY>=pad.y-.001&&p.y<=pad.y){
    p.onGround=true;p.y=pad.y;p.vy=0;s.pad=pad.i;s.groundY=p.y;
    if(!grounded)g.emitSfx('land');
    const cp=SKY_RESPAWN.indexOf(pad.i);
    if(cp>s.stop){
      s.stop=cp;g.emitSfx('secret');say('復活燈塔 '+cp+' / 2','Beacon '+cp+' / 2');
    }
    if(pad.kind==='false'&&!e['pad'+pad.i]){
      e['pad'+pad.i]=dt;g.emitSfx('crumble');g.emitNarrator('boo_jump');
      say('這塊磚沒有地基！','No foundation!');
    }
    s.stride+=Math.hypot(p.vx,p.vz)*dt;
  }
  s.cameraX+=(p.x-s.cameraX)*.1;
  s.cameraY+=(s.groundY-s.cameraY)*.075;
  const trip=(id,at)=>{
    // Retreat past the sensor to rearm the sequence, never loop under a stationary player.
    if(id!=='exit'&&id!=='mimic'&&p.z<at-1&&e[id]>3){
      delete e[id];if(id==='relay')delete e.reply;
    }
    if(p.z<at||p.z>at+7||e[id])return false;
    e[id]=dt;g.emitSfx('relay');g.chainCount++;return true;
  };
  trip('first',7.25);trip('crack',15);
  if(trip('relay',23))say('聽見第二聲了嗎？','Wait for the second click.');
  if(e.relay>=.71&&!e.reply){e.reply=dt;g.emitSfx('switch');}
  trip('sweep',52);
  if(trip('mimic',63)){g.emitNarrator('domino');g.emitSfx('fake_clear');}
  trip('fork',82);trip('pinch',100);
  if(trip('exit',113.6)){g.emitSfx('spring');say('出口還有腿？','The exit has legs?');}
  if(e.exit)s.exitX=3.65-3.75*Math.min(1,e.exit/.62);
  if(p.y< s.groundY-3.8){g.killPlayer('pit');return;}
  if(pad){
    for(const b of skyHazards(s)){
      if(b.h>.1&&p.y<pad.y+b.h-.05&&p.y>=pad.y-.12&&
        Math.abs(p.z-b.z)<b.d/2+.18&&Math.abs(p.x-b.x)<b.w/2+.18){
        g.killPlayer('spike');return;
      }
    }
  }
  if(p.onGround&&s.pad===14&&Math.abs(p.z-118.8)<1.15&&Math.abs(p.x-s.exitX)<1.05){
    g.cleared=true;g.emitSfx('clear');g.onHaptic?.('clear');
    g.emitNarrator('true_exit',{deaths:g.levelDeathCount});g.onClear?.(g.levelElapsed,[]);
  }
}
