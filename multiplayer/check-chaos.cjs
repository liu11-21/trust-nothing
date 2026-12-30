// Four actual WebSockets against the local Worker, with no production traffic.
const assert = require('node:assert/strict');
const { Miniflare } = require('miniflare');
process.chdir(__dirname);
const origin = 'https://liu11-21.github.io';
const mf = new Miniflare({
  modules:true, modulesRules:[{type:'ESModule',include:['**/*.js']}],
  scriptPath:'src/index.js', compatibilityDate:'2026-01-01',
  durableObjects:{ROOMS:{className:'TrustRoom',useSQLite:true}},
  bindings:{ALLOWED_ORIGINS:origin}
});

async function join(name, room='TEST') {
  const res = await mf.dispatchFetch('http://local.test/room/'+room+'?mode=chaos&name='+name,
    {headers:{Origin:origin,Upgrade:'websocket'}});
  const ws = res.webSocket;
  assert.ok(ws, 'failed join: '+res.status);
  const log = [];
  ws.addEventListener('message', e => log.push(JSON.parse(e.data)));
  ws.accept();
  async function wait(t, match = () => true) {
    for (let i=0; i<200; i++) {
      const event = log.find(m => m.t === t && match(m));
      if (event) return event;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    throw Error(name+' timed out waiting for '+t);
  }
  const {you} = await wait('welcome');
  const send = msg => ws.send(JSON.stringify(msg));
  const pos = (levelId, progress) => send({t:'pos',levelId,progress,alive:true});
  const fire = (seq,kind,targetMode='leader') => send({t:'prank',kind,seq,targetMode});
  const ack = seq => wait('prank_ack',m=>m.seq===seq);
  return {id:you.id,log,send,wait,pos,fire,ack};
}

(async () => {
  const a = await join('A'), b = await join('B'), c = await join('C'), d = await join('D');
  a.pos('1-1',10);
  a.fire(1,'missile');
  const empty = await a.ack(1);
  assert.equal(empty.reason,'target');
  assert.equal(empty.stock.missile,1);
  b.pos('1-1',51);
  c.pos('1-1',52);
  d.pos('1-2',90);
  for (const peer of [b,c,d]) await a.wait('pos',m=>m.id===peer.id);
  a.send({t:'trap',trapId:'t1',levelId:'1-1'});
  const kinds = ['missile','ice_feet','reverse_brief','hud_scramble','fake_death','fake_countdown'];
  kinds.forEach((kind,i)=>a.fire(i+2,kind,i?'all':'leader'));
  for (const i of kinds.keys()) {
    const result = await a.ack(i+2);
    assert.equal(result.reason,null);
    assert.equal(result.stock[kinds[i]],0);
  }
  for (const [peer,expected] of [[a,[]],[b,kinds.slice(1)],[c,kinds],[d,[]]]) {
    await peer.wait('prank_feed',m=>m.kind===kinds.at(-1));
    assert.deepEqual(peer.log.filter(m=>m.t==='prank').map(m=>m.kind),expected);
    assert.ok(!peer.log.some(m=>m.t==='trap'));
  }
  a.fire(8,'missile');
  assert.equal((await a.ack(8)).reason,'empty');
  a.send({t:'death',cause:'spike'});
  assert.equal((await a.wait('prank_stock')).stock.missile,1);
  a.pos('1-1',0);
  a.fire(9,'missile');
  const retry = await a.ack(9);
  assert.equal(retry.reason,'cooldown');
  assert.equal(retry.stock.missile,1);
  b.fire(1,'missile');
  assert.equal((await b.ack(1)).reason,null);
  a.send({t:'leave_play'});
  c.send({t:'leave_play'});
  await b.wait('roster',m=>m.players.length===4 && m.players.some(p=>p.id===d.id && p.playing) &&
    m.players.every(p=>p.id===d.id || p.id===b.id || !p.playing));
  b.fire(2,'ice_feet','all');
  assert.equal((await b.ack(2)).reason,'target');
  a.send({t:'mode',mode:'tournament'});
  a.send({t:'trap',trapId:'t2',levelId:'1-1'});
  assert.equal((await b.wait('trap')).trapId,'t2');
  console.log('PASS four sockets: six separate shots, leader/all, local traps, refill, cooldown, inactive peers, tournament');
  const players=[];
  for (const name of ['A','B','C','D']) players.push(await join(name,'CUP'));
  const [host,second,third,away]=players;
  const select=async mode=>{
    host.send({t:'mode',mode});
    await away.wait('mode',m=>m.mode===mode);
  };
  await select('coop_ghost');
  second.pos('1-4',25);
  await host.wait('pos',m=>m.id===second.id);
  second.fire(1,'ice_feet');
  assert.equal((await second.ack(1)).reason,'mode');
  await select('shared_fate');
  for (const p of [second,third,away]) {
    p.pos(p===away?'2-1':'1-4',51);
    await host.wait('pos',m=>m.id===p.id&&m.progress===51);
  }
  second.send({t:'death',cause:'spike'});
  const wipe=await third.wait('team_wipe');
  assert.deepEqual(wipe.affected,[third.id]);
  third.send({t:'death',cause:'team_wipe'});
  await host.wait('death',m=>m.id===third.id);
  assert.equal(host.log.filter(m=>m.t==='team_wipe').length,1);
  await select('director');
  host.send({t:'race_start',levelId:'1-7'});
  await second.wait('race_start');
  assert.ok(!host.log.some(m=>m.t==='race_start'));
  host.send({t:'direct',kind:'ice_feet',feedback:true});
  assert.equal((await host.wait('director_wait')).reason,'wait');
  await select('tournament');
  const stages=['1-4','1-7','1-6'];
  host.send({t:'tournament_start',stages});
  for(const [idx,levelId] of stages.entries()){
    for(const player of players)await player.wait('tournament_start',m=>m.idx===idx);
    for(const [place,p] of players.entries()){
      p.send({t:'clear',levelId,time:6+place,deaths:place===1?1:0});
      const result=await away.wait('clear',m=>m.id===p.id && m.levelId===levelId);
      assert.equal(result.points,[4,2,2,2][place]);
    }
    host.send({t:'tournament_next'});
  }
  for(const p of players){
    const end=await p.wait('tournament_end');
    assert.deepEqual(end.standings.map(s=>s.score),[12,6,6,6]);
    assert.equal(p.log.filter(m=>m.t==='clear').length,12);
  }
  console.log('PASS ghost, targeted wipe, director cooldown, three immediate rounds and four identical standings');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>mf.dispose());
