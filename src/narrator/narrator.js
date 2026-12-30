// V3 Deepened Narrator System: 6-Act Story Arc, Expanded Pools, Persistent Memory & 4th-Wall Pranks
const CHAPTER_ARCS = {
  1: [
    { id: 'a1_1', zh: '歡迎來到樂園！別緊張，這只是輕鬆的基礎教學關卡。', en: 'Welcome to Paradise! Relax, this is just a friendly tutorial.' },
    { id: 'a1_2', zh: '相信我，前面那條路平坦得很——嗯，大概有九成機率吧。', en: 'Trust me, the path ahead is totally flat—well, 90% of it.' },
    { id: 'a1_3', zh: '看到我立的木牌了嗎？乖乖照做就能拿滿分喔！', en: 'See the signpost I built for you? Follow it for an easy win!' },
    { id: 'a1_4', zh: '有種就閉著眼睛往前衝啊，反正地板應該不會消失……吧？', en: 'Go ahead, sprint blindly! Floors never vanish... right?' }
  ],
  2: [
    { id: 'a2_1', zh: '進入詭異森林囉。我說的話現在只有一半是真的，猜猜是哪一半？', en: 'Welcome to Eerie Forest. Only half of what I say is true now.' },
    { id: 'a2_2', zh: '森林裡有些牆壁只是幻覺，但也有些地板只是空氣。祝你好運！', en: 'Some walls here are illusions, and some floors are just air!' },
    { id: 'a2_3', zh: '看到發亮的路徑了嗎？有時候往後退才是真正的進步。', en: 'Sometimes stepping backward is the only real way forward.' }
  ],
  3: [
    { id: 'a3_1', zh: '機關城堡的發條都上緊了！快去踩那個發光的紅色按鈕吧，超安全的。', en: 'Clockwork Castle is wound up! Go press that shiny button—totally safe.' },
    { id: 'a3_2', zh: '這座城堡最講究因果關係：你躲開第一個機關，第二個才剛要開始呢。', en: 'This castle loves chain reactions: dodging trap one wakes up trap two.' },
    { id: 'a3_3', zh: '齒輪不會撒謊，但放在齒輪旁邊的我會。', en: 'Gears do not lie—only the narrator standing next to them does.' }
  ],
  4: [
    { id: 'a4_1', zh: '等等，你竟然開始預判我的陷阱了？那我就把地心引力也拆掉！', en: 'Wait, are you actually predicting my traps? Fine—goodbye gravity!' },
    { id: 'a4_2', zh: '又滑又燙還會顛倒，我就不信這次你還能冷靜通關。', en: 'Slippery ice, rising lava, flipped gravity—try staying calm now!' },
    { id: 'a4_3', zh: '溫馨提醒：天花板現在是地板，但尖刺還是尖刺。', en: 'Friendly reminder: the ceiling is floor now, spikes are still spikes.' }
  ],
  5: [
    { id: 'a5_1', zh: '既然地形困不住你，我只好直接動手改你的操作按鍵和視角了！', en: 'Terrain cannot stop you? Then I will rewrite your controls and camera!' },
    { id: 'a5_2', zh: '連標題欄和錯誤視窗都歸我管——歡迎來到規則崩壞的維度。', en: 'Even the title bar and error popups answer to me now!' },
    { id: 'a5_3', zh: '別一直盯著 HUD，它最近也開始聽我的話了。', en: 'Stop staring at the HUD—it works for me now.' }
  ],
  6: [
    { id: 'a6_1', zh: '住手！你已經闖進核心控制室了！為什麼你還在往前走？！', en: 'Stop! You breached the core! Why are you still moving forward?!' },
    { id: 'a6_2', zh: '警告：系統信任值已歸零！我會用盡所有假結局把你留在這裡！', en: 'WARNING: Trust Integrity 0%! I will throw every fake ending at you!' },
    { id: 'a6_3', zh: '如果我現在跪下求你別再破關，會有用嗎？不會？好吧接招！', en: 'If I beg you to stop right now, will it work? No? Fine—take this!' }
  ]
};

const EVENT_LINES = {
  death_spike: [
    { id: 'ds1', zh: '噗哧！那根尖刺出現的時機簡直是藝術品。', en: 'Pfft! The timing on that spike was pure art.' },
    { id: 'ds2', zh: '痛嗎？記住這個位置，下次我可能會換個地方藏喔。', en: 'Ouch! Memorize that spot—next time I might move it.' },
    { id: 'ds3', zh: '你跟地刺同時抵達。它先簽到了。', en: 'A photo finish. The spike checked in first.' },
    { id: 'ds4', zh: '剛才地板好像特別熱情地親了你的腳底一下。', en: 'That floor sure gave your boots an enthusiastic kiss.' },
    { id: 'ds5', zh: '統計顯示：大多數玩家在這裡會喊出同一個字。', en: 'Statistically, most players say the exact same word here.' }
  ],
  death_pit: [
    { id: 'dp1', zh: '地心引力永遠是你最誠實的朋友！', en: 'Gravity is the one thing here that never lies!' },
    { id: 'dp2', zh: '差一點就勾到邊緣了，真可惜（才怪）。', en: 'Missed the ledge by inches. What a tragedy (not).' },
    { id: 'dp3', zh: '空中二段跳不是拿來省的，是拿來救命的！', en: 'Your double jump is not a collectible—spend it!' },
    { id: 'dp4', zh: '下面沒有隱藏獎勵，只有我燦爛的笑聲。', en: 'No secret loot down there—only my laughter.' },
    { id: 'dp5', zh: '歡迎搭乘直達重生點特快車。', en: 'Welcome aboard the express elevator back to spawn.' }
  ],
  death_coin: [
    { id: 'dc1', zh: '我就知道你忍不住想吃金幣！這叫貪心稅。', en: 'Knew you could not resist shiny coins! That is the greed tax.' },
    { id: 'dc2', zh: '金幣會咬人，這是本遊戲的基本常識。', en: 'Coins bite back. Basic survival 101 here.' },
    { id: 'dc3', zh: '你不是在收集金幣，你是在給金幣送外賣。', en: 'You are not collecting gold—you are delivering lunch to it.' },
    { id: 'dc4', zh: '亮晶晶的東西不一定友好，比如我。', en: 'Not everything shiny is friendly. Present company included.' }
  ],
  death_lava: [
    { id: 'dl1', zh: '岩漿溫泉水溫 1200 度，還滿意嗎？', en: '1200-degree magma spa—how is the temperature?' },
    { id: 'dl2', zh: '全熟的 Pipo 出爐囉！', en: 'Order up! One well-done Pipo!' },
    { id: 'dl3', zh: '這比冰塊滑溜好多了吧？至少非常保暖。', en: 'Warmer than the ice tiles, at least!' },
    { id: 'dl4', zh: '提醒：熔岩並不會因為你跳起來就停止上漲。', en: 'Reminder: jumping in panic does not slow rising lava.' }
  ],
  death_crush: [
    { id: 'dcr1', zh: '恭喜解鎖新形態：二維像素貼紙！', en: 'New form unlocked: 2D pixel pancake!' },
    { id: 'dcr2', zh: '夾心餅乾剛做好，要吃一口嗎？', en: 'Freshly pressed pixel sandwich!' },
    { id: 'dcr3', zh: '牆壁只是想給你一個緊緊的擁抱。', en: 'Those walls just wanted a really tight hug.' },
    { id: 'dcr4', zh: '物理引擎認證：這裡真的沒有縫隙可以躲。', en: 'Physics certified: zero breathing room there.' }
  ],
  death_trap_exit: [
    { id: 'dte1', zh: '哈哈！那扇門等著咬你已經等了三十分鐘！', en: 'Haha! That mimic door waited all day for a bite!' },
    { id: 'dte2', zh: '終點就在眼前——然後它長出了牙齒。', en: 'The goal was right there—then it grew teeth.' },
    { id: 'dte3', zh: '這叫「最後一哩路的驚喜」。', en: 'Call that a last-mile surprise.' },
    { id: 'dte4', zh: '別相信看起來最像出口的門。', en: 'Never trust the door that looks the most like an exit.' }
  ],
  death_projectile: [
    { id: 'dpr1', zh: '咚！命中紅心，砲台今天加班加得很開心。', en: 'Boom! Bullseye—the turret is proud of that shot.' },
    { id: 'dpr2', zh: '有沒有看到那個紅色預警？沒有的話我也沒辦法囉。', en: 'Missed the telegraph? Well, it was moving fast.' },
    { id: 'dpr3', zh: '預判砲台說它算準了你每一幀的跳躍弧線。', en: 'The predictive turret sends its mathematical regards.' },
    { id: 'dpr4', zh: '躲不過子彈的話，試試看不要站在彈道上。', en: 'Pro tip: avoid the glowing fast-moving things.' }
  ],
  death_shadow: [
    { id: 'dsh1', zh: '被自己的過去追上了！多富有哲理的死法。', en: 'Caught by your own past! How poetic.' },
    { id: 'dsh2', zh: '原來你最大的敵人真的是你自己。', en: 'Turns out your worst enemy really is yourself.' },
    { id: 'dsh3', zh: '別回頭停下來跟影子敘舊，它不喜歡你。', en: 'Stop pausing to chat with your shadow—it bites.' },
    { id: 'dsh4', zh: '影子說：你 0.7 秒前的走位太好猜了！', en: 'Your shadow says your path 0.7s ago was way too predictable!' }
  ],
  death_generic: [
    { id: 'dg1', zh: '連我都沒看清你是怎麼沒的，但反正是我贏了！', en: 'Even I blinked and missed that—still counts as my win!' },
    { id: 'dg2', zh: '系統紀錄：一次充滿戲劇張力的失誤。', en: 'System log: one deeply dramatic mistake.' },
    { id: 'dg3', zh: '沒關係，重生只要 0.28 秒，再來演一次吧。', en: 'Relax—respawn takes 0.28s. Encore!' },
    { id: 'dg4', zh: '相信我，剛剛那次絕對不算數……才怪。', en: 'Do not worry, that one totally did not count. (It did.)' }
  ],
  death_fake_star: [
    { id: 'dfs1', zh: '哇哈哈！你真的以為撿了黃色星星就無敵了嗎？！', en: 'WAHAHA! You genuinely thought that yellow star made you invincible?!' },
    { id: 'dfs2', zh: '防禦力：0，信心值：100%，結果：秒殺！', en: 'Armor: 0. Confidence: 100%. Result: instant splat!' },
    { id: 'dfs3', zh: '恭喜獲得「相信光的人」榮譽頭銜！', en: 'You earned the badge of someone who believed the shiny star!' }
  ],
  death_falling_text: [
    { id: 'dft1', zh: '連頭頂的教學文字都背叛你了！被字砸扁的感覺如何？', en: 'Even the floating tip text betrayed you! Squashed by typography!' },
    { id: 'dft2', zh: '「前方安全」這四個字，物理重量大約兩公噸。', en: 'Turns out "SAFE AHEAD" weighs roughly two tons.' },
    { id: 'dft3', zh: '閱讀提示時記得戴安全帽！', en: 'Always wear a hard hat when reading floating hints!' }
  ],
  death_mimic_cloud: [
    { id: 'dmc1', zh: '笑死！連天上的微笑白雲都站在我這邊！', en: 'Haha! Even the cute sky clouds work for me!' },
    { id: 'dmc2', zh: '這叫「天氣預報沒說會砸人」。', en: 'Call that a surprise localized thunderstorm.' },
    { id: 'dmc3', zh: '別被可愛的腮紅騙了，它脾氣超差！', en: 'Do not trust the blush cheeks—that cloud has a temper!' }
  ],
  death_rebel_sign: [
    { id: 'drs1', zh: '木牌表示：我站了這麼久，也該換我追你了吧！', en: 'The signpost finally snapped and chased you down!' },
    { id: 'drs2', zh: '連指示牌都長腳跑起來了，這關沒救囉～', en: 'When the road sign sprouts legs, it is time to jump!' },
    { id: 'drs3', zh: '下次經過木牌記得打聲招呼，不然它會咬人。', en: 'Be polite to signposts next time—they hold grudges.' }
  ],
  repeated_death: [
    { id: 'rd1', zh: '連續栽在這裡這麼多次……好啦，提示你：別照直覺走。', en: 'Dying here again? Fine, hint: do the opposite of your instinct.' },
    { id: 'rd2', zh: '你該不會愛上這個重生音效了吧？', en: 'Are you just farming my comedic death sound effects?' },
    { id: 'rd3', zh: '我已經開始覺得有點不好意思了……只有一點點。', en: 'I am almost feeling guilty... almost.' },
    { id: 'rd4', zh: '需要打開提示嗎？放心，我不會記在心裡（我會）。', en: 'Need a hint? I promise I will not remember it (I will).' }
  ],
  trap_outsmarted: [
    { id: 'to1', zh: '喂！不准偷看劇本！你怎麼知道那裡會彈刺？！', en: 'Hey! No peeking at the script! How did you dodge that?!' },
    { id: 'to2', zh: '可惡，居然被你看穿了……我的面子往哪擺！', en: 'Darn it, you saw right through that! My pride!' },
    { id: 'to3', zh: '剛剛那個走位太可疑了，你是不是在錄攻略？', en: 'That dodge was suspiciously clean. Are you speedrunning?' },
    { id: 'to4', zh: '不講武德！居然真的停下來觀察機關！', en: 'Unfair! You actually stopped to observe the trap!' }
  ],
  idle_long: [
    { id: 'il1', zh: '怎麼突然當機不動了？是在懷疑我，還是在等靜止門？', en: 'Frozen? Doubting me, or waiting for a patience gate?' },
    { id: 'il2', zh: '放心，在你發呆的時候我不會偷襲……應該吧。', en: 'Relax, I will not ambush you while you AFK... probably.' }
  ],
  reverse_move: [
    { id: 'rm1', zh: '喂！出口在另一邊！別亂翻我藏在身後的秘密！', en: 'Hey! The exit is the other way! Stop snooping behind spawn!' },
    { id: 'rm2', zh: '反向探索的傢伙最難搞了……', en: 'Backtrackers are the worst kind of players...' }
  ],
  secret_found: [
    { id: 'sf1', zh: '不可能！那個隱藏房間明明藏得超隱密！', en: 'Impossible! How did you find my hidden room?!' },
    { id: 'sf2', zh: '你連牆壁的像素都一格一格撞嗎？！', en: 'Do you literally headbutt every single wall pixel?!' }
  ],
  fast_clear: [
    { id: 'fc1', zh: '太快了吧？！我連台詞都還沒唸完你就過關了！', en: 'Too fast! I did not even finish my monologue!' },
    { id: 'fc2', zh: '等等，這關明明設計來折磨你至少兩分鐘的！', en: 'Wait—that room was engineered to hold you for two minutes!' }
  ],
  true_exit: [
    { id: 'te1', zh: '切……算你過關。下一張地圖絕對讓你懷疑人生。', en: 'Tch... fine, you cleared it. Next room will break you.' },
    { id: 'te2', zh: '別得意，你只是剛好踩到唯一安全的那一條路。', en: 'Do not celebrate—you just stumbled onto the one safe path.' },
    { id: 'te3', zh: '下一關的地板可是我親自挑選的「特等品」。', en: 'The next floor is hand-picked from my finest lies.' }
  ],
  extra_enter: [
    { id: 'ex1', zh: '歡迎來到崩壞鏡像！速度變快、連介面都可能對你說謊！', en: 'Welcome to Glitch Mirror! Faster tempo, and even the UI lies!' },
    { id: 'ex2', zh: '你通關了主線卻還想回來受苦？真令人敬佩。', en: 'You beat the game and came back for more pain? Respect.' },
    { id: 'ex3', zh: '別相信右上角的數字，有時它只是我在嚇你。', en: 'Ignore sudden flashes and weird HUD labels—maybe!' }
  ],
  final_ending: [
    { id: 'fe_end', zh: '……系統權限已移交。你識破了全部 50 關的謊言。好吧，這次我真的服了你！', en: '...Admin control lost. You saw through all 50 lies. Fine—you truly beat me!' }
  ]
};

const PRANK_HUD_LABELS = {
  hint: [
    { zh: '💡 別按', en: '💡 NOPE' },
    { zh: '💡 假提示', en: '💡 LIE?' },
    { zh: '💡 放棄吧', en: '💡 GIVE UP' }
  ],
  restart: [
    { zh: '↻ 又來?', en: '↻ AGAIN?' },
    { zh: '↻ 救命', en: '↻ HELP' }
  ]
};

// Hand-authored reactions, chosen from actual local run events. No network calls.
const REACTIONS={
  mid_enter:[DUB_PAIRS[157],DUB_PAIRS[158]],
  boo_jump:[
    DUB_PAIRS[153],
    ['它沒碰你，你先跳了。這筆算誰的？','It never touched you. Who pressed jump?'],
    ['剛才那是道具。你的起跳倒是真的。','Fake monster. Very real jump.'],
    ['我只請它露個臉，你怎麼飛起來了？','I asked for a cameo. You took flight.']],
  boo_run:[
    ['你連看都沒回頭看。它有點受傷。','You kept running. Its feelings are hurt.'],
    ['跑得這麼直，剛剛那隻算白演了。','Our actor got no reaction at all.'],
    ['你走你的，牠嚇牠的。合作愉快。','You run, it screams. Great teamwork.']],
  boo_calm:[
    ['連跳都不跳一下？我得跟道具組談談。','Not even a hop? I need a word with props.'],
    ['你在等它謝幕嗎？','Waiting for the curtain call?'],
    ['這隻不咬人。別替下一隻下結論。','This one is harmless. No promises about the next.']],
  domino:[
    DUB_PAIRS[154],DUB_PAIRS[160],
    ['聽見第二聲了嗎？第一個開關只是負責叫醒它。','Hear that second click? The first was just a wake-up call.'],
    ['一個按鈕，一串後果。','One button. Quite a few consequences.'],
    ['有人按了門鈴，整棟樓都醒了。','Someone rang the bell. The whole building woke up.']],
  same_spot:[
    DUB_PAIRS[151],
    ['又是這一格。先換個起跳點試試。','Same spot. Try changing where you take off.'],
    ['我們又見面了。這次先讓機關走一步？','Back here again. Let the trap move first?'],
    ['這塊地我都會背了。換個節奏吧。','I know this tile by heart. Try another rhythm.']],
  same_pit:[
    DUB_PAIRS[152],
    ['又掉進同一個洞。試試從更遠處起跑。','Same pit. Try a longer run-up.'],
    ['這個坑見過你了。先看對岸的落腳處。','This pit knows you. Check the far edge first.']],
  past_spot:[
    ['過了！上次我們就是在這裡打住的。','Past it! This is where we stopped last time.'],
    ['剛剛那一格，上次還很囂張。','That tile was a lot cockier last time.'],
    ['這次換你騙過它了。','You got the better of it this time.']],
  close_exit:[
    ['門就在旁邊。我剛剛連賀詞都準備好了。','Right by the door. I had a speech ready.'],
    ['差一點就能讓我閉嘴了。','So close to shutting me up.']],
  last_jump:[
    ['你剛剛在空中又蹬了一腳。別再找第三下。','That was your midair jump. There is no third.'],
    ['第二跳交出去了，接下來找塊地。','Second jump spent. Find a landing.']],
  gravity_turn:[
    ['先找腳下。對，現在是上面。','Look under your feet. Yes, up there.'],
    ['天花板今天代班當地板。','The ceiling is filling in for the floor.']],
  scout:[
    DUB_PAIRS[155],
    ['你在等它先動？這倒是個好主意。','Waiting for it to move first? Smart.'],
    ['你盯著開關，開關也在盯著你。','You are watching the switch. It is watching you.']],
  turn_back:[
    ['折返了？剛剛走過的路還算數嗎？','Backtracking? Is the old route still safe?'],
    ['等等，你是不是發現我漏講了什麼？','Wait, did you spot something I left out?']],
  save_mark:[
    ['這裡是真的。我偶爾也會講實話。','This save is real. I do tell the truth sometimes.'],
    ['這一段不用重走了。下一段另當別論。','No need to repeat that stretch. The next one, though…']],
  clean_finish:[
    DUB_PAIRS[156],
    ['零死亡。連我的笑話都沒機會用。','No deaths. I wasted a perfectly good joke.'],
    ['你沒死，我得把剛才的劇本重寫了。','You survived. Time to rewrite the script.']],
  comeback_finish:[
    ['門開了。這次不用從頭再來。','Door open. No more restarts.'],
    ['我一直在數你重來幾次。你只需要成功一次。','I counted every retry. You only needed one win.']],
  finish:[
    ['好，這扇門是真的。下一扇我沒檢查。','This door is real. I have not checked the next.'],
    ['路牌說不行，你偏偏就過了。','The signs said no. You went anyway.']],
  kiln_enter:[
    ['你在看尖刺吧？我比較在意那些磚。','Watching the spikes? I am watching the bricks.'],
    ['這裡連牆都有自己的行程表。','Even the walls here have a schedule.']],
  quiet_run:[
    ['這麼久沒出事，反而有點可疑。','It has been quiet. Suspiciously quiet.'],
    ['別問我哪裡安全。上次我也猜錯。','Do not ask me what is safe. I guessed wrong too.']]
};
for(const [key,lines] of Object.entries(REACTIONS))
  EVENT_LINES[key]=lines.map(([zh,en],i)=>({id:key+'_'+i,zh,en}));
for(const [k,i] of [['death_pit',149],['death_spike',150],['death_trap_exit',159]]){
  const [zh,en]=DUB_PAIRS[i];
  EVENT_LINES[k].push({zh,en,id:'snicker'+i});
}

class NarratorSystem {
  constructor(settings, sound, persistentMemory = null) {
    this.settings = settings;
    this.sound = sound;
    this.usedIds = new Set();
    this.currentText = '';
    this.timer = 0;
    this.noticed=new Set();
    this.intros=new Set();
    this.outsmartCount = 0;
    this.lastLine='';
    this.lastFall=null;
    this.onOutsmartMilestone = null;
    // Persistent reference straight to SaveManager.data.narratorMemory when provided
    this.memory = persistentMemory || {
      coinDeaths: 0,
      trapExitDeaths: 0,
      fakeStarDeaths: 0,
      totalSessionDeaths: 0,
      levelsClearedSession: 0,
      totalHintsUsed: 0,
      totalResets: 0,
      saveImports: 0
    };
  }

  resetSession() {
    this.lastFall=null;
    this.noticed.clear();this.intros.clear();
    this.usedIds.clear();
    this.outsmartCount = 0;
    this.currentText = '';
    this.timer = 0;
  }

  update(dt) {
    // Display lifetime only. No deferred quips or speaking timer.
    if(!this.settings.narratorOn){this.timer=0;return;}
    if(this.sound?.talking)this.timer=Math.max(this.timer,.15);
    if (this.timer > 0) this.timer = Math.max(0, this.timer - dt);
  }

  busy(){return !!(this.sound?.talking||this.sound?.loadingVoice);}

  snicker(){
    if(this.busy()||!this.settings.narratorOn||!this.settings.chatter)return;
    this.currentText=this.settings.lang==='en'?'[chuckles]':'（偷笑）';
    this.timer=1.1;
    if(this.settings.voiceOn)this.sound?.laugh?.();
  }

  _pick(pool) {
    if (!pool || !pool.length) return null;
    const fresh = pool.filter((x) => !this.usedIds.has(x.id));
    const list = fresh.length ? fresh : pool.length>1?pool.filter(x=>x.id!==this.lastLine):pool;
    // A little mischief, not a laugh track on every retry.
    const jokes=fresh.filter(l=>this.settings.chatter&&DUB_PAIRS.slice(149).some(pair=>pair[0]===l.zh));
    const poolToUse=jokes.length&&!this.lastJoke?jokes:list;
    const chosen = poolToUse[Math.floor(Math.random() * poolToUse.length)];
    this.lastJoke=jokes.includes(chosen);
    this.lastLine=chosen.id;
    this.usedIds.add(chosen.id);
    if (this.usedIds.size > 64) this.usedIds.clear();
    return chosen;
  }

  sayCustom(zh, en, dur = 3.2) {
    if (!this.settings.narratorOn) return;
    this.currentText = this.settings.lang === 'en' ? en : zh;
    this.timer = dur;
    this.sound?.speak?.(this.currentText);
  }

  getPrankHudLabel(kind, lang) {
    const pool = PRANK_HUD_LABELS[kind];
    if (!pool || !pool.length) return null;
    const item = pool[Math.floor(Math.random() * pool.length)];
    return lang === 'en' ? item.en : item.zh;
  }

  line(key){
    const line=this._pick(EVENT_LINES[key]);
    return this.settings.lang==='en'?line.en:line.zh;
  }

  react(event){
    if(!this.settings.narratorOn||this.settings.chatter===false)return;
    if(this.busy()||this.noticed.has(event))return;
    if(!['boo_jump','boo_run','boo_calm','past_spot','same_spot','same_pit','close_exit','scout','domino','mid_enter','save_mark','gravity_turn','turn_back'].includes(event))return;
    if(['boo_run','boo_calm','gravity_turn','turn_back','scout'].includes(event)){
      if(this.noticed.has('aside')||this.timer>0)return;
      this.noticed.add('aside');
    }
    this.noticed.add(event);
    if(event==='boo_jump'||event==='domino')return this.snicker();
    const item=this._pick(EVENT_LINES[event]);
    if(item)this.sayCustom(item.zh,item.en,2.4);
  }

  observe(g,dt){
    if(!this.settings.narratorOn||this.settings.chatter===false||g._isGhost)return;
    const p=g.player,f=this.lastFall;
    if(f&&!f.passed&&f.id===g.level.id && Math.abs(f.x-g.level.spawn.x)>45 &&
       (p.x-f.x)*Math.sign(f.x-g.level.spawn.x)>34){
      f.passed=true;if(f.count>=2)this.react('past_spot');
    }
  }

  emit(eventType, ctx = {}) {
    if (!this.settings.narratorOn) return;
    if(eventType==='level_enter'){
      this.sound?.stopVoice?.();
      this.lastFall=null;this.timer=0;this.currentText='';this.noticed.clear();
      const online=NET_TRACKS && Object.values(NET_TRACKS).some(ids=>ids.includes(ctx.levelId));
      const group=online?ctx.levelId:String(ctx.levelId||'').split('-')[0]||String(ctx.chapter);
      if(this.intros.has(group))return;
      this.intros.add(group);
      if(online){
        // A race is not a story chapter. Reuse short recorded lines, never
        // chapter spoilers or prompts for a different map.
        const take=({C:[157,158,160],G:[158,157,160],F:[157,160,158],D:[160,157,158],T:[158,157,160]})[group[4]][Number(group[5])-1];
        return this.sayCustom(...DUB_PAIRS[take]);
      }
      if(ctx.levelId==='1-1'&&typeof navigator!=='undefined'&&navigator.onLine===false&&!AUDIO_BANK.v21)
        return this.sayCustom(...DUB_PAIRS[0]);
      if(ctx.levelId==='K')eventType='kiln_enter';
      if(/^[ML]\d-/.test(ctx.levelId)&&this.settings.chatter)eventType='mid_enter';
    }
    if(eventType==='true_exit')this.memory.levelsClearedSession++;
    if(eventType==='trap_outsmarted'){
      this.outsmartCount++;
      if(this.outsmartCount===10)this.onOutsmartMilestone?.();
      if(this.settings.chatter&&!this.busy()&&!this.timer&&!this.noticed.has('aside')&&!this.lastFall &&
          ['jump_triggered_spike','disappear_floor','offscreen_missile','falling_text','fake_checkpoint'].includes(ctx.trapType)){
        this.noticed.add('aside');
        const line=this._pick(EVENT_LINES.trap_outsmarted);
        this.sayCustom(line.zh,line.en);
      }
      return;
    }
    if(['idle_long','reverse_move','last_jump'].includes(eventType))return;
    if(['death_at_spot','repeated_death','death_fake_star'].includes(eventType)){
      this.memory.totalSessionDeaths++;
      const prev=this.lastFall;
      const same=prev && prev.id===ctx.levelId && Math.hypot(prev.x-ctx.x,prev.y-ctx.y)<52;
      const count=same?prev.count+1:1;
      this.lastFall={x:ctx.x,y:ctx.y,id:ctx.levelId,passed:false,count};
      if(this.busy()||!this.settings.chatter||ctx.cause==='team_wipe')return;
      if(count===2&&!this.noticed.has('retry_laugh')){
        this.noticed.add('retry_laugh');return this.snicker();
      }
      // If the third fall overlapped the opening clip, the next real fall
      // can earn the hint. Do not queue old speech or schedule a cooldown.
      if(count>=3&&!this.noticed.has('retry_hint')){
        this.noticed.add('retry_hint');
        if(ctx.cause==='generic')return this.sayCustom('你又回到同一格。暫停看看你留下的路線。','Same spot again. Pause and inspect your trail.');
        return this.react(ctx.cause==='pit'?'same_pit':'same_spot');
      }
      if(count>1)return;
      if(ctx.nearExit)return this.react('close_exit');
      if(!['trap_exit','coin','fake_star','rebel_sign'].includes(ctx.cause)){
        if(this.timer>0||this.noticed.has('ordinary_fall')||!EVENT_LINES['death_'+ctx.cause])return;
        this.noticed.add('ordinary_fall');
        eventType='death_at_spot';
      }
      if(this.noticed.has(ctx.cause))return;
      this.noticed.add(ctx.cause);
    }
    if(REACTIONS[eventType]&&eventType!=='kiln_enter'){this.react(eventType);return;}
    const highPriority =
      eventType === 'true_exit' ||
      eventType === 'fast_clear' ||
      eventType === 'secret_found' ||
      eventType === 'final_ending' ||
      eventType === 'death_fake_star';
    if(this.busy()&&!highPriority)return;

    // Persistent cross-session memory callbacks!
    if (eventType === 'level_enter') {
      if (ctx.extraMode && !this.usedIds.has('ex_intro')) {
        this.usedIds.add('ex_intro');
        const ex = this._pick(EVENT_LINES.extra_enter);
        if (ex) { this.sayCustom(ex.zh, ex.en, 3.6); return; }
      }
      if (this.memory.totalResets > 0 && !this.usedIds.has('mem_reset')) {
        this.usedIds.add('mem_reset');
        this.sayCustom('咦？你以為重置存檔我就會忘記你以前死幾次嗎？太天真了！', 'Oh, you thought resetting your save erased my memory? Cute!');
        return;
      }
      if (this.memory.saveImports > 0 && !this.usedIds.has('mem_import')) {
        this.usedIds.add('mem_import');
        this.sayCustom('偵測到存檔匯入！你該不會偷偷從別處搬救兵吧？', 'Save import detected! Importing someone else’s courage?');
        return;
      }
      if (this.memory.totalHintsUsed >= 5 && !this.usedIds.has('mem_hints')) {
        this.usedIds.add('mem_hints');
        this.sayCustom('你已經偷看這麼多次提示了，這次靠自己試試吧！', 'You have peeked at so many hints—try this one solo!');
        return;
      }
      if (this.memory.coinDeaths >= 2 && (ctx.chapter || 1) >= 2 && !this.usedIds.has('mem_coin')) {
        this.usedIds.add('mem_coin');
        this.sayCustom('順帶一提，我還記得你上次被金幣咬的事喔～', 'By the way, I still remember you getting bitten by that coin~');
        return;
      }
      if (this.memory.levelsClearedSession >= 5 && this.memory.totalSessionDeaths === 0 && !this.usedIds.has('mem_god')) {
        this.usedIds.add('mem_god');
        this.sayCustom('連過五關零死亡？！你該不會偷看過原始碼吧？！', 'Five stages in a row with ZERO deaths?! Did you read my source code?!');
        return;
      }
    }

    let item = null;
    if (eventType === 'level_enter') {
      item = ctx.extraMode
        ? this._pick(EVENT_LINES.extra_enter)
        : this._pick(CHAPTER_ARCS[ctx.chapter || 1] || CHAPTER_ARCS[1]);
    } else if (eventType === 'death_at_spot') {
      const key = `death_${ctx.cause}`;
      item = this._pick(EVENT_LINES[key] || EVENT_LINES.death_generic);
    } else if (eventType === 'repeated_death') {
      item = this._pick(EVENT_LINES.repeated_death);
    } else if (eventType === 'trap_outsmarted') {
      if (this.outsmartCount % 2 === 1) item = this._pick(EVENT_LINES.trap_outsmarted);
    } else if (eventType === 'true_exit') {
      const finish=ctx.deaths>=5?'comeback_finish':ctx.deaths?'finish':'clean_finish';
      item = ctx.isFinal ? EVENT_LINES.final_ending[0] : this._pick(
        this.settings.chatter ? [...EVENT_LINES[finish],...EVENT_LINES.true_exit] : EVENT_LINES.true_exit);
    } else if (EVENT_LINES[eventType]) {
      item = this._pick(EVENT_LINES[eventType]);
    }

    if (item) {
      this.currentText = this.settings.lang === 'en' ? item.en : item.zh;
      this.timer = eventType === 'true_exit' && ctx.isFinal ? 5.0 : 3.2;
      this.sound?.speak?.(this.currentText);
    }
  }
}
