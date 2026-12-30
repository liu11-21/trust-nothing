// Replay real directional input. Numbers mark grounded takeoffs in world pixels;
// pairs specify a brake and hold. A triple allows a short retreat before waiting.
export const circuitMoves={
  G1:[375,657,1275,1675,1892,2267,2660],
  G2:[318,[450,72],706,969,1980,2406,2578,2884,3090],
  G3:[594,882,1362,1817,2146,2566,3380],
  C1:[301,525,1036,1849,2162,2445],
  C2:[402,831,[1208,62,12],1423,2064,2355,2641,2830],
  C3:[448,1101,1575,1740,2446,2913],
  F1:[432,[837,64],1087,1576,2460,2623],
  F2:[213,883,1340,1755,2476,[2844,80]],
  F3:[[346,36],642,979,2102,2414,2754,3285],
  T1:[244,495,1304,1561,1846,2417],
  T2:[587,964,1157,1512,2293,3003],
  T3:[313,744,1225,1332,1593,2384,2802,3063,3340,3515],
  D1:[555,1033,1830,2175,2717],
  D2:[[201,74],829,1840,2011,2232,2776],
  D3:[371,[549,65,12],913,1960,2310,2536,2991,3586,3812]
};
export function runCircuit(g,plan,touch=false,offset=0){
  let n=0,hold=0,brake=0,back=0,prev=false;
  for(let f=0;f<2000&&!g.cleared&&g.player.alive;f++){
    const m=plan[n],x=g.player.x;
    if(g.player.onGround&&!brake&&!hold&&m!==undefined&&x>=(Array.isArray(m)?m[0]:m+offset)){
      n++;
      if(Array.isArray(m)){brake=m[1];back=m[2]||0;}
      else hold=15;
    }
    const down=hold>0;
    g.step({right:!brake,left:back>0,autoSprint:touch,jumpPressed:down&&!prev,jumpHeld:down,jumpReleased:!down&&prev});
    prev=down;if(hold)hold--;if(brake)brake--;if(back)back--;
  }
  return {id:g.level.id,clear:g.cleared,x:Math.round(g.player.x),y:Math.round(g.player.y),cause:g.player.deathCause,n};
}
if(process.argv[1]?.endsWith('circuit-check.mjs')){
  const {assembleJS}=await import('./build.mjs');
  const {runInNewContext}=await import('node:vm');
  const {maps,G}=runInNewContext(assembleJS().replace(/\}\)\(\);$/,'return {maps:CIRCUIT_BOOK,G:GameEngine};})();'),
    {document:{getElementById(){return null;}}});
  for(const [id,lv] of maps){
    const results=[false,true].map(touch=>{
      const g=new G({isTouchDevice:touch});g.loadLevel(lv);
      const r=runCircuit(g,circuitMoves[id.slice(-2)],touch);
      return r.clear?'PASS '+g.levelElapsed.toFixed(2):[r.x,r.y,r.cause,r.n].join('/');
    });
    console.log(id,...results);
    if(results.some(r=>!r.startsWith('PASS')))process.exitCode=1;
  }
}
