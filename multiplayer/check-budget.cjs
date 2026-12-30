const {Miniflare} = require('miniflare');
const assert = require('node:assert/strict');
process.chdir(__dirname);
const mf = new Miniflare({
  modules:true,modulesRules:[{type:'ESModule',include:['**/*.js']}],scriptPath:'src/index.js',compatibilityDate:'2026-01-01',
  durableObjects:{ROOMS:{className:'TrustRoom',useSQLite:true}},
  bindings:{ALLOWED_ORIGINS:'https://liu11-21.github.io'}
});
const start=async (code)=>{
  const res=await mf.dispatchFetch('http://local.test/room/'+code+'?name=Tester&mode=director&level=NET-D1',{headers:{Origin:'https://liu11-21.github.io',Upgrade:'websocket'}});
  const ws=res.webSocket;
  if(!ws) throw new Error(res.status+' '+(await res.text()).slice(0,200));
  const log=[];
  ws.addEventListener('message',e=>log.push(JSON.parse(e.data)));
  ws.addEventListener('close',e=>log.push({t:'close',code:e.code}));
  ws.accept();
  const wait=async t=>{
    for(let i=0;i<150;i++){
      const found=log.find(v=>v.t===t);if(found)return found;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw new Error(t+' timeout '+log.map(x=>x.t).join(','));
  };
  return {ws,wait,send:o=>ws.send(JSON.stringify(o))};
};
(async()=>{
 const a=await start('AA'),b=await start('AA'),c=await start('BB');
 const pre=await Promise.all([a,b,c].map(async s=>(await s.wait('welcome')).budget.spent));
 assert.deepEqual(pre,[35,70,105]);
 a.send({t:'race_start',levelId:'NET-D2'});
 assert.equal((await b.wait('race_start')).levelId,'NET-D2');
 b.send({t:'pos',x:44,y:55,levelId:'NET-D2',progress:4});
 assert.equal((await a.wait('pos')).x,44);
 b.send({t:'clear',time:9.9,deaths:0,levelId:'NET-D2'});
 await a.wait('clear');
 c.ws.close(1000);
 const d=await start('BB');
 assert.equal((await d.wait('welcome')).budget.spent,140);
 const ns=await mf.getDurableObjectNamespace('ROOMS');
 const ledger=ns.get(ns.idFromName('internal:daily-v1'));
 let last;
 for(let i=0;i<700;i++){
   const res=await ledger.fetch('https://quota.internal/renew');
   if(res.status===429)break;
   last=await res.json();
   if(last.slow) break;
 }
 assert(last.slow);
 const e=await start('CC');
 assert((await e.wait('welcome')).budget.slow);
 for(let i=0;i<150;i++){
   const res=await ledger.fetch('https://quota.internal/renew');
   if(res.status===429)break;
   last=await res.json();
 }
 for(let i=0;i<4;i++) if((await ledger.fetch('https://quota.internal/join')).status===429)break;
 const denied=await start('DD');
 assert.equal((await denied.wait('close')).code,4008);
 for(let i=0;i<4;i++) a.send({t:'mode',mode:'director'});
 assert.equal((await a.wait('close')).code,4008);
 console.log('PASS shared budget, reconnect, race, position, clear, slow mode, denied join and refill',pre,last.spent);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>mf.dispose());
