// Small perspective rasterizer. Islands occupy disjoint depth ranges, so the
// back-to-front order also works on devices without WebGL or a depth buffer.
function drawSkyway(c,g,W,H,settings,quality){
  const s=g.sky,p=g.player,low=quality==='low',time=settings.reduceMotion?0:g.elapsed;
  const f=Math.min(H*.98,W*1.02),pitch=.29,cs=Math.cos(pitch),sn=Math.sin(pitch);
  const cx=s.cameraX,cy=s.cameraY+6.7,cz=p.z-8.5,mid=H*.77-f*.40;
  function project(x,y,z){
    const dy=cy-y,dz=z-cz,k=f/Math.max(1,cs*dz+sn*dy);
    return [W*.5+(x-cx)*k,mid+(cs*dy-sn*dz)*k,k];
  }
  function flat(color,pts,edge){
    c.fillStyle=color;c.beginPath();
    for(let j=0;j<pts.length;j++)c.lineTo(pts[j][0],pts[j][1]);
    c.closePath();c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=.85;c.stroke();}
  }
  function poly(color,pts,edge){flat(color,pts.map(v=>project(...v)),edge);}
  function top(color,x,a,r,b,y,edge){
    poly(color,[[x,y,a],[r,y,a],[r,y,b],[x,y,b]],edge);
  }
  const stone=['#ffe5ac','#b46c55','#81445a'],iron=['#8694b6','#394a71','#242f50'],
    gold=['#ffed98','#f6a42f','#a84d27'],aqua=['#ccfff5','#23dac8','#097b8b'],
    red=['#ffb08c','#eb4646','#912640'];
  function box(x,y,z,w,h,d,pal,edge){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h;
    if(b<cz+1)return;
    if(l>cx||r<cx){
      const u=l>cx?l:r;
      poly(pal[2],[[u,y,a],[u,y,b],[u,t,b],[u,t,a]],edge);
    }
    if(a>cz)poly(pal[1],[[l,y,a],[r,y,a],[r,t,a],[l,t,a]],edge);
    top(pal[0],l,a,r,b,t,edge);
  }
  const bg=c.createLinearGradient(0,0,0,H);
  for(const [k,v] of [[0,'#3989df'],[.31,'#94e4ff'],[.5,'#fff5d8'],[.8,'#96c7ed'],[1,'#7794ce']])bg.addColorStop(k,v);
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  const horizon=mid-sn/cs*f;
  function orb(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  for(const [r,col] of [[.129,'#fffbd52a'],[.095,'#fffbd553'],[.069,'#fff8bf']])
    orb(.78*W-cx*2,Math.max(H*.13,horizon-.035*H),H*r,col);
  // Stepped cloud banks and snow-capped ridges behind the floating foundry.
  for(let n=0;n<2;n++){
    for(let i=-2;i<Math.ceil(W/H*3)+4;i++){
      const x=(i*.4+.22*n)*H-cx*(2+3*n),y=horizon+H*(.06+.12*n+.07*Math.sin(7*i+n));
      const h=H*(.35+.14*n);
      flat(n?'#6a9fd0':'#99c6e4',[[x-h,y+h],[x,y],[x+h,y+h]]);
      flat(n?'#557fb2':'#80afd6',[[x,y],[x+h,y+h],[x+h*.22,y+h]]);
      flat('#e4faff',[[x,y],[x-h*.24,y+h*.24],[x-h*.09,y+h*.19],[x,y+h*.27],[x+h*.04,y+h*.16],[x+h*.2,y+h*.2]]);
    }
    for(let i=0;i<15;i++){
      const x=((i*.617*W+time*(3+2*n)-cx*5+W*2)%(W+H*.7))-H*.35;
      const y=horizon+H*(.24+n*.4+.16*Math.sin(32*i+n)),u=H*(.019+.015*(1+Math.cos(i*5)));
      c.fillStyle=n?'#c5e6ff':'#d3f3ff';c.fillRect(x-4*u,y,8*u,1.1*u);
      c.fillStyle=n?'#e2f5ff':'#fffdf3';
      c.fillRect(x-4*u,y-u,8*u,u);c.fillRect(x-2*u,y-2*u,4.5*u,u+.5);c.fillRect(x-u,y-2.6*u,2*u,u);
    }
  }
  // Detached towers give parallax without looking like reachable platforms.
  for(let i=15;i>=-1;i--){
    const z=i*10+8,side=i%2?1:-1,x=side*(11+Math.abs(i%3)*2);
    if(z<p.z-3||z>p.z+54)continue;
    const y=-2+Math.sin(i*7)*2;
    c.globalAlpha=Math.min(1,1.4-(z-p.z)/59);
    box(x,y-9,z,3.6,9,3.6,iron);
    box(x,y-.5,z,4,.5,4,gold);
    if(i%3===1){
      const pine=['#93e8a0','#2d9d80','#20606c'];
      box(x,y,z,4,.46,4,pine);
      for(const side of [-1,1]){
        const height=side===1?1.3:.85;
        box(x+side,y+.46,z, .45,.92,.45,stone);
        for(let j=0;j<3;j++)box(x+side,y+1.34+j*height,z,2-j*.55,height,2-j*.55,pine);
      }
      continue;
    }
    box(x,y,z,3,4.8,3,stone);
    box(x,y+4.8,z,3.6,.42,3.6,red);
    for(let j=0;j<3;j++)box(x,y+5.22+j*.56,z,2.9-j*.85,.56,2.9-j*.85,red);
    for(const u of [-.85,.85])box(x+u,y+.65,z-1.51,.44,1,.12,iron);
    const hub=[x,y+4,z-1.95];
    for(let j=0;j<4;j++){
      const th=j*Math.PI/2+time*.46+i,ux=Math.cos(th),uy=Math.sin(th);
      const vane=(a,b)=>[x+ux*a-uy*b,y+4+uy*a+ux*b,z-1.96];
      poly('#fff1bf',[hub,vane(1,.65),vane(3.3,.75),vane(3.55,0)],'#83574c');
      poly('#b96a43',[hub,vane(3.55,0),vane(3.55,-.13),vane(0,-.13)]);
    }
    box(x,y+3.68,z-2,.65,.65,.54,gold);
  }
  c.globalAlpha=1;
  function arrow(x,y,z,color){
    poly(color,[[-1,0],[0,1.24],[1,0],[.4,0],[.4,-.68],[-.4,-.68],[-.4,0]].map(([a,b])=>[x+a,y,z+b]));
  }
  function gate(x,y,z,fake){
    const rim=fake?gold:aqua;
    box(x,y,z,2.7,3.15,.42,iron);
    box(x,y,z-.23,2.12,2.85,.1,rim);
    box(x,y,z-.3,1.8,2.68,.1,iron);
    for(const u of [-1.35,1.35])box(x+u,y,z,.42,3.5,.72,stone);
    box(x,y+3.3,z,3.55,.38,.94,rim);
    const [a,b,k]=project(x,y+1.55,z-.41);
    c.fillStyle='#fffddd';c.font='900 '+k*.67+'px monospace';c.textAlign='center';c.fillText('EXIT',a,b);
  }
  const hazards=skyHazards(s);
  for(let i=SKY_ISLES.length-1;i>=0;i--){
    const t=SKY_ISLES[i],{x,a,b,w,kind}=t;
    if(b<p.z-5||a>p.z+46)continue;
    const fall=Math.max(0,(s.events['pad'+i]||0)-.32);
    if(fall>1)continue;
    const y=t.y-16*fall*fall,l=x-w/2,r=x+w/2,z=(a+b)/2,d=b-a;
    const near=a<p.z+(low?12:24),save=kind==='save',real=kind==='real';
    box(x,y-.64,z,w-.35,.26,d-.46,iron);
    box(x,y-.42,z,w,.25,d,stone);
    box(x,y-.19,z,w,.19,d,save?aqua:gold);
    top('#a46253',l+.23,a+.19,r-.23,b-.19,y+.01);
    const rows=near?Math.round(d):3,cols=near?Math.round(w/1.55):3;
    const dh=(d-.45)/rows,dw=(w-.52)/cols;
    for(let j=0;j<rows;j++)for(let k=0;k<cols+j%2;k++){
      const u=l+.26+(k-.5*(j%2))*dw,v=a+.24+j*dh;
      const tint=(i+j*7+k*3)%4;
      top((save?['#97e0d3','#ade6cf','#b6edda','#8cddcc']:['#e8ab77','#f1be85','#f6cc92','#efb680'])[tint],
        Math.max(l+.26,u)+.024,v,Math.min(r-.26,u+dw)-.024,v+dh-.05,y+.02);
    }
    if(near)for(const u of [l+.2,r-.2])for(const v of [a+.25,b-.25])
      box(u,y+.02,v,.32,.09,.31,real?aqua:iron);
    if(kind==='start'||kind==='false')arrow(x,y+.04,z+2,kind==='false'?'#fff68b':'#fff5d4');
    if(near&&kind!=='exit')for(let j=-1;j<=1;j++){
      const u=x+j*.56;
      poly('#643955',[[u-.22,y+.04,b-.57],[u,y+.04,b-.26],[u+.22,y+.04,b-.57]]);
    }
    if(kind==='false'&&s.events['pad'+i])top('#f64647',l,a,r,b,y+.05);
    if(save){
      for(const u of [l+.4,r-.4]){
        box(u,y,b-2,.48,2.2,.48,iron);
        box(u,y+2.2,b-2,.75,.78,.75,aqua);
        box(u,y+3,b-2,.92,.16,.92,gold);
      }
      top('#129994',l+.4,z-.23,r-.4,z+.23,y+.03);
    }
    if(kind==='mimic'&&!s.events.mimic)gate(x,y,b-2,true);
    if(kind==='exit')gate(s.exitX,y,118.8,false);
    for(const h of hazards){
      if(h.z<a||h.z>b)continue;
      const left=h.x-h.w/2,right=h.x+h.w/2,v=h.z-h.d/2;
      if(h.blade){
        top('#634453',l+.3,h.z-.1,r-.3,h.z+.1,y+.035);
        box(h.x,y+.04,h.z,h.w,h.h,h.d,red,'#612741');
        box(h.x,y+.22,h.z,h.w+.05,.26,h.d+.05,gold);
        continue;
      }
      top(h.warn?'#de3347':'#8a5850',left,v,right,v+h.d,y+.04);
      const count=Math.ceil(h.w/.52),step=h.w/count;
      for(let j=0;j<count;j++){
        const u=left+step*j;
        top(h.warn?'#ffcc5c':'#452e41',u+.05,v+.1,u+step-.05,v+h.d-.1,y+.045);
        if(h.h>.01){
          const tip=[u+step/2,y+h.h,h.z],base=[u+step*.68,y+.04,v];
          poly('#fff6dc',[[u,y+.04,v],base,tip],'#81343f');
          poly('#f35448',[base,[u+step,y+.04,v],[u+step,y+.04,v+h.d],tip]);
        }
      }
    }
  }
  // Landing shadow follows the actual pad below, not the previous floor.
  const pad=skyAt(s,p.x,p.z,.14);
  if(pad&&p.y>=pad.y-.05){
    const [x,y,k]=project(p.x,pad.y+.04,p.z);
    c.fillStyle='#36245385';c.beginPath();c.ellipse(x,y,k*.54,k*.26,0,0,Math.PI*2);c.fill();
  }
  // Pipo, seen from behind. Swing boots and scarf independently of the camera.
  const {x,z}=p,y=p.y+.04,walk=p.onGround?Math.sin(s.stride*2.6):1;
  const blue=['#68deff','#1880ce','#18488f'],navy=['#405278','#1c284c','#141538'];
  const block=(a,b,d,w,h,l,pal)=>box(x+a,y+b,z+d,w,h,l,pal,'#14284e');
  c.globalAlpha=p.alive?1:.54;
  for(const side of [-1,1]){
    block(side*.215,.08+Math.max(0,side*walk*.13),side*walk*.22,.33,.35,.48,navy);
    block(side*.425,.46,-side*walk*.13,.27,.4,.37,gold);
  }
  block(0,.32,0,.74,.64,.56,blue);
  block(0,.38,-.31,.52,.46,.22,navy);
  block(0,.54,-.44,.29,.09,.05,aqua);
  block(0,.86,0,.89,.21,.73,red);
  block(-.34,.81,-.43,.24,.18,.36,red);
  block(-.5,.71+walk*.08,-.67,.4,.16,.26,red);
  block(0,1.06,0,1.02,.57,.85,blue);
  block(0,1.32,-.43,.76,.2,.06,blue);
  block(0,1.63,0,.79,.13,.67,blue);
  block(0,1.12,-.02,1.09,.12,.9,navy);
  block(0,1.66,0,.19,.15,.7,gold);
  for(const side of [-1,1])block(side*.51,1.16,0,.17,.31,.38,gold);
  c.globalAlpha=1;
  const zh=g.lang==='zh-TW';
  const intro=p.z<3&&s.stop===0;
  const help=g.isTouchDevice?(zh?'推搖桿移動 · 按鍵跳躍':'Drag to move · Tap jump'):(zh?'WASD / 方向鍵移動 · 空白鍵跳躍':'WASD / Arrows to move · Space to jump');
  const msg=!p.alive?(zh?'差了一點。':'Nearly.') : s.bannerTime>0?s.banner:intro?help:
    (settings.narratorOn&&g.narrator?.timer>0?g.narrator.currentText:'');
  if(msg){
    const size=Math.max(17,Math.min(25,W/25,H*.047));
    c.textAlign='center';c.font='bold '+size+'px sans-serif';
    const w=Math.min(W*.94,c.measureText(msg).width+36);
    c.fillStyle='#142b50df';c.fillRect((W-w)/2,16,w,size+18);
    c.fillStyle='#fff8dc';c.fillText(msg,W/2,23+size,w-20);
  }
}
