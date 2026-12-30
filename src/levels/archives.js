// Each character is a four-tile room. Layouts are authored, never rolled on load.
// Palette/music are reused; IDs are independent from story progress.
const ARCHIVES = [
  ['零秒實驗室','Zero Hour',5,'時緩區會改變落地時機。先看鋸片，再決定何時起跳。','Watch the saw before jumping in slow time.',
    ['t-p^','hts-!-p','tjPhs','ptchf-!-','ht~pjs','tfsh-p','ctPhts','tjP^tsh','stchptf','tshpjtPs']],
  ['不存在的街道','Vanishing Streets',2,'灰牆可能是假象，地板也未必可靠。','Try walking through walls. Do not trust the bridges.',
    ['w--=phd','dwh^p','fwpch','whd-!-wp','hwp~df','cwfhwp','dw^wpd','fwphcwf','hwdp~wf','wphdcwpf']],
  ['遺忘資料庫','Lost Records',3,'影子沿舊路追來。離開原位，別被金幣引回去。','Your shadow remembers the route. Ignore the bait and keep moving.',
    ['mpoh','omc^p','hmpsf','m^odh','oPhmcs','hmdo^p','mpcohs','omphsdo','mshoPcf','hmco^psf']],
  ['系統核心','System Core',6,'真正的鑰匙才會開門。紅色假門與地面尖刺都要避開。','Find the real key and avoid the red decoy doors.',
    ['k-!-hpe','pkh^e','ehpkc','skphf','hdk^ep','pjehsk-=-','ekphsd','dhepkos','sfkcehp','ephskd^f']],
  ['封存試煉','Sealed Trials',4,'混合規則：冰面保留慣性，藍色區域提高跳躍。','Ice preserves speed. Use blue jump fields to cross broad gaps.',
    ['ijp^sh','ct~pfh','dwmhsp','ojPfst','hiskce','phdowsf','mjPstco','wdfkeshp','toP^hisd','mhsdkwpef']]
];
function archiveStage(index) {
  const pack = Math.floor(index/10), n = index%10;
  const [zh,en,chapter,hintZh,hintEn,layouts] = ARCHIVES[pack];
  const layout = layouts[n], width=layout.length*4+12;
  const tiles = buildArena(width,18,15), traps=[];
  for (let i=0;i<layout.length;i++) {
    const col=6+i*4, x=col*30;
    const put=(type,y,w,h,props={})=>traps.push({id:'a'+i,type,x,y,w,h,props});
    switch(layout[i]) {
      case 'h': fillRect(tiles,col,13,3,2); break;
      case '^': fillRect(tiles,col,14,2,1,4); break;
      case 'p': case 'P': carvePit(tiles,col,layout[i]==='P'?4:2,15);break;
      case '~': fillRect(tiles,col,15,3,3,5); break;
      case 't': put('time_warp',150,120,300,{timeScale:0.6}); break;
      case 'j': put('jump_mod',150,120,300,{jumpScale:1.28});break;
      case 'i': put('ice_friction',420,120,30);break;
      case 's': put('sawblade_track',414,36,36,{moveX:80,speed:100+4*n}); break;
      case '!': traps.push(pulseGate(x+45,450));break;
      case '=': traps.push(jumpWire(x-45,450,165));break;
      case 'f': put('falling_spike',90,26,34,{range:52,reload:1.45});break;
      case 'w': fillRect(tiles,col,1,2,11); put('secret_wall',360,60,90);break;
      case 'd': case 'c':
        carvePit(tiles,col,3,15);
        put(layout[i]==='d'?'disappear_floor':'crumble_floor',450,90,30,{range:54,fallDelay:0.28});
        break;
      case 'm': put('shadow_split',150,45,300);break;
      case 'o': put('attack_coin',372,24,24,{range:110,speed:145,duration:1.2});break;
      case 'k': put('true_key',422,26,26);break;
      case 'e': put('trap_exit',402,36,48);break;
    }
  }
  return scoreGambit(makeLevel({id:'X'+(pack+1)+'-'+(n+1),chapter,index:n+1,
    nameZh:zh+' '+(n+1), nameEn:en+' '+(n+1), hintZh,hintEn,
    width,height:18,tiles,traps,spawn:{x:64,y:390},exit:{x:(width-4)*30,y:402,w:36,h:48}}));
}
