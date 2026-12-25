// V3 Redesigned Chapter 2: 詭異森林 (Eerie Forest) — 8 fresh spatial layouts
function buildChapter2() {
  const levels = [];

  // 2-1: Treetop Canopy (40x18) — elevated forest branches with fleeing bridges & extending tree wall
  {
    const g = buildArena(40, 18, 16);
    fillRect(g, 1, 13, 6, 3, 1);
    carvePit(g, 7, 25, 16);
    fillRect(g, 17, 13, 4, 1, 1);
    fillRect(g, 32, 13, 7, 3, 1);
    levels.push(makeLevel({
      id: '2-1', chapter: 2, index: 1,
      nameZh: '樹梢逃橋', nameEn: 'Canopy Runners',
      hintZh: '先靠邊誘發樹橋滑動定位再跳，提防頭頂微笑白雲放電俯衝與伸出的樹幹牆！',
      hintEn: 'Bait each fleeing branch into place, watch the angry smiling cloud overhead, and dodge the extending trunk!',
      intentZh: '高空樹冠捲軸關，強化逃跑平台誘發節奏、微笑殺手雲與伸出機關牆互動。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 60, y: 11 * 30 },
      exit: { x: 35 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 'fp1', type: 'flee_platform', x: 9 * 30, y: 13 * 30, w: 90, h: 24, props: { range: 90, moveX: 75, speed: 235 } },
        { id: 'fp2', type: 'flee_platform', x: 22 * 30, y: 13 * 30, w: 90, h: 24, props: { range: 90, moveX: 70, speed: 225 } },
        { id: 'ew1', type: 'extend_wall', x: 32 * 30, y: 15 * 30, w: 30, h: 60, props: { range: 70, moveY: -50, speed: 250 } },
        { id: 'fs_21', type: 'falling_spike', x: 18 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } },
        { id: 'mc_21', type: 'mimic_cloud', x: 18 * 30, y: 7 * 30, w: 52, h: 30, props: { range: 92, dropDist: 165, speed: 450 } }
      ]
    }));
  }

  // 2-2: Hollow Tree Maze (36x20) — two-tier hollow trunk with homing thorns & illusion bark wall
  {
    const g = buildArena(36, 20, 17);
    fillRect(g, 17, 1, 2, 13, 1); // giant tree trunk divider
    fillRect(g, 9, 12, 4, 1, 1);
    fillRect(g, 22, 12, 4, 1, 1);
    fillRect(g, 27, 12, 4, 1, 1);
    levels.push(makeLevel({
      id: '2-2', chapter: 2, index: 2,
      nameZh: '空心巨木', nameEn: 'Hollow Trunk',
      hintZh: '引開追蹤荊棘後，直接穿過樹幹底部的幻影樹皮！',
      hintEn: 'Lure the homing thorn aside and walk right through the illusion bark at the base.',
      intentZh: '雙層樹屋結構，融合追蹤飛刺走位與幻影穿牆探索。',
      width: 36, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 31 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'hs1', type: 'homing_spike', x: 15 * 30, y: 16 * 30, w: 24, h: 24, props: { range: 180, telegraph: 0.28, speed: 200, duration: 1.9 } },
        { id: 'sw1', type: 'secret_wall', x: 17 * 30, y: 14 * 30, w: 60, h: 90 },
        { id: 'hs2', type: 'homing_spike', x: 25 * 30, y: 8 * 30, w: 24, h: 24, props: { range: 165, speed: 155, duration: 1.8 } }
        ,{ id: 'jt_22', type: 'jump_triggered_spike', x: 21 * 30, y: 16 * 30, w: 30, h: 30, props: { retract: 0.55, range: 75 } }
      ]
    }));
  }

  // 2-3: Dead-End Glade (34x18) — Center-right spawn blocked by cliff; walk LEFT to reverse portal!
  {
    const g = buildArena(34, 18, 15);
    fillRect(g, 20, 1, 2, 14, 1); // impenetrable cliff
    fillRect(g, 24, 11, 8, 1, 1); // high exit sanctuary
    levels.push(makeLevel({
      id: '2-3', chapter: 2, index: 3,
      nameZh: '林間死路', nameEn: 'Dead-End Glade',
      hintZh: '右邊峭壁絕對跳不過去！轉身往最左側陰影走，進入逆行傳送門。',
      hintEn: 'The right cliff is impassable! Turn around and walk all the way left to the hidden portal.',
      intentZh: '反常規中央出生點設計，用逆行傳送門獎勵反骨探索。',
      width: 34, height: 18,
      tiles: g,
      spawn: { x: 12 * 30, y: 13 * 30 },
      exit: { x: 29 * 30, y: 9 * 30 + 12 },
      traps: [
        { id: 's1', type: 'lying_sign', x: 16 * 30, y: 13 * 30 + 24, w: 34, h: 36, props: { textZh: '努力往上跳 →', textEn: 'KEEP JUMPING →' } },
        { id: 'rp1', type: 'reverse_progress', x: 2 * 30, y: 13 * 30 + 12, w: 34, h: 48, props: { destX: 25 * 30, destY: 9 * 30 } },
        { id: 'hs1', type: 'hidden_spike', x: 27 * 30, y: 10 * 30, w: 30, h: 30, props: { range: 44 } }
      ]
    }));
  }

  // 2-4: Cursed Grove (40x18) — Upper canopy route vs cursed lower orchard (bomb fruit, cursed coin, magnet coin)
  {
    const g = buildArena(40, 18, 15);
    carvePit(g, 13, 3, 15);
    carvePit(g, 25, 3, 15);
    fillRect(g, 6, 13, 3, 1, 1);
    fillRect(g, 9, 12, 5, 1, 1);
    fillRect(g, 16, 11, 8, 1, 1);
    fillRect(g, 26, 12, 7, 1, 1);
    levels.push(makeLevel({
      id: '2-4', chapter: 2, index: 4,
      nameZh: '詛咒林道', nameEn: 'Cursed Grove',
      hintZh: '地面路牌會叛變追人，道具也全是毒藥與詛咒！走上方樹枝高路就能優雅避開所有陷阱。',
      hintEn: 'Even the signpost attacks and every ground item is cursed—take the upper branch route!',
      intentZh: '上下雙路線選擇：地面叛變路牌與誘人道具欺騙，上方樹枝是安全捷徑。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 35 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'rs_24', type: 'rebel_sign', x: 6 * 30, y: 13 * 30 + 24, w: 34, h: 36, props: { textZh: '我只是路牌', textEn: 'JUST A SIGN', range: 105, speed: 210, duration: 2.0 } },
        { id: 'ba1', type: 'bomb_apple', x: 10 * 30, y: 13 * 30, w: 24, h: 24 },
        { id: 'cc1', type: 'cursed_coin', x: 19 * 30, y: 13 * 30, w: 24, h: 24, props: { jumpScale: 0.65 } },
        { id: 'mc1', type: 'magnet_coin', x: 26 * 30, y: 11 * 30, w: 26, h: 26, props: { range: 105, pull: 230 } },
        { id: 'fs_24', type: 'falling_spike', x: 20 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 50 } },
        { id: 'hs_24', type: 'hidden_spike', x: 32 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  // 2-5: Four-Beat Ravine (42x20) — 4 rhythmic pillars where #4 breaks rule + top-left secret nest!
  {
    const g = buildArena(42, 20, 17);
    carvePit(g, 7, 26, 17);
    fillRect(g, 8, 16, 5, 1, 1);
    fillRect(g, 15, 15, 4, 1, 1);
    fillRect(g, 21, 14, 5, 1, 1);
    // Top-left secret nest
    fillRect(g, 2, 10, 4, 1, 1);
    fillRect(g, 6, 12, 2, 1, 1);
    levels.push(makeLevel({
      id: '2-5', chapter: 2, index: 5,
      nameZh: '四拍斷崖', nameEn: 'Four-Beat Ravine',
      hintZh: '前三座樹樁是真的，第四座會消失。繼續往右落到稍低的隱形板！',
      hintEn: 'The fourth stump vanishes. Keep moving right to land on the hidden step below it!',
      intentZh: '長峽谷節奏破律關，第四次重複打破肌肉記憶，附帶左上隱藏鳥巢。',
      width: 42, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 37 * 30, y: 15 * 30 + 12 },
      secretRoom: { x: 66, y: 8 * 30, w: 66, h: 60, reward: 'ch2_secret' },
      traps: [
        { id: 'pb1', type: 'pattern_breaker', x: 28 * 30, y: 13 * 30, w: 90, h: 30, props: { breakMode: 'vanish' } },
        { id: 'inv1', type: 'invisible_platform', x: 28 * 30, y: 15 * 30, w: 135, h: 24 }
      ]
    }));
  }

  // 2-6: The upper canopy has continuous treads and open headroom.
  // The lower branch is accessed by dropping off the left of the stump.
  {
    const g = buildArena(51, 22, 19);
    fillRect(g, 4, 17, 4, 1, 1);
    for (let i = 0; i < 8; i++) {
      fillRect(g, 8 + i * 4, 16 - i, i === 7 ? 14 : 4, 1, 1);
    }
    fillRect(g, 22, 17, 6, 1, 1);
    // The "rest stop" drops onto the false door if the player actually rests.
    fillRect(g, 24, 12, 4, 1, 0);
    levels.push(makeLevel({
      id: '2-6', chapter: 2, index: 6,
      nameZh: '三層樹塔之門', nameEn: 'Tower of Three Doors',
      hintZh: '樹冠每階只需單跳。到了最高處，別再相信「繼續跳」的指示。',
      hintEn: 'One jump per step. At the top, ignore the sign and walk under the wire.',
      intentZh: '保留三道門的選擇，讓上層路線不用反跳或精準二段跳。',
      width: 51, height: 22,
      tiles: g,
      spawn: { x: 5 * 30, y: 15 * 30 },
      exit: { x: 48 * 30, y: 7 * 30 + 12 },
      traps: [
        jumpWire(41*30,270,180),
        {id:'last_sign',type:'lying_sign',x:1150,y:234,w:34,h:36,props:{textZh:'繼續跳！',textEn:'KEEP JUMPING!'}},
        { id: 'rest', type: 'crumble_floor', x: 720, y: 360, w: 120, h: 30, props: { fallDelay: 1.15, restore: true } },
        { id: 'rest_sign', type: 'lying_sign', x: 752, y: 324, w: 34, h: 36, props: { textZh: '在此休息', textEn: 'REST HERE' } },
        { id: 'te1', type: 'trap_exit', x: 33 * 30, y: 17 * 30 + 12, w: 36, h: 48 },
        { id: 'fe1', type: 'fake_exit', x: 25 * 30, y: 15 * 30 + 12, w: 36, h: 48 },
        { id: 'hs_26', type: 'hidden_spike', x: 29 * 30, y: 18 * 30, w: 30, h: 30, props: { range: 48 } },
        { id: 'ac_26', type: 'attack_coin', x: 20 * 30, y: 17 * 30, w: 24, h: 24, props: { range: 75, speed: 155, duration: 1.3 } }
      ]
    }));
  }

  // 2-7: Twilight Ambush (44x18) — Fake 5s countdown bluff + offscreen missile + falling canopy spikes
  {
    const g = buildArena(44, 18, 15);
    fillRect(g, 13, 13, 4, 2, 1);
    fillRect(g, 21, 14, 2, 1, 1);
    fillRect(g, 23, 12, 4, 3, 1);
    fillRect(g, 33, 13, 4, 2, 1);
    levels.push(makeLevel({
      id: '2-7', chapter: 2, index: 7,
      nameZh: '暮光倒數伏擊', nameEn: 'Twilight Countdown',
      hintZh: '右上角 5 秒炸彈倒數只是嚇人的！冷靜跳過畫外突襲彈與樹冠落刺即可。',
      hintEn: 'Ignore the fake 5s bomb countdown—focus on jumping the offscreen missile and falling spikes!',
      intentZh: '以心理倒數鐘製造時間恐慌，實際考驗冷靜應對畫外突襲彈。',
      width: 44, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 39 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'fcd1', type: 'fake_countdown', x: 6 * 30, y: 11 * 30, w: 36, h: 36, props: { triggerX: 130, seconds: 5 } },
        { id: 'om1', type: 'offscreen_missile', x: 43 * 30, y: 14 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 250, telegraph: 0.45, vx: -390 } },
        { id: 'fs1', type: 'falling_spike', x: 19 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 44 } },
        { id: 'fs2', type: 'falling_spike', x: 29 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 44 } },
        { id: 'ps_27', type: 'proximity_seeker', x: 24 * 30, y: 7 * 30, w: 26, h: 26, props: { range: 155, speed: 160, duration: 2.8 } }
      ]
    }));
  }

  // 2-8: Ch.2 Finale (46x20) — Two-tier forest key chase + patrolling sawblades!
  {
    const g = buildArena(46, 20, 17);
    fillRect(g, 9, 15, 7, 1, 1);
    fillRect(g, 19, 13, 8, 1, 1);
    fillRect(g, 30, 15, 7, 1, 1);
    fillRect(g, 37, 15, 2, 2, 1);
    fillRect(g, 39, 13, 6, 4, 1);
    levels.push(makeLevel({
      id: '2-8', chapter: 2, index: 8,
      nameZh: '第二章試煉：幽林追鑰', nameEn: 'Ch.2 Finale: Forest Chase',
      hintZh: '沿樹橋一路把逃跑鑰匙逼到右側角落拿到手，再躍上高台開啟出口！',
      hintEn: 'Chase the fleeing key across the treetop bridges while hopping over the patrolling sawblade!',
      intentZh: '第二章代表性大關：雙層捲軸林道追逐逃跑鑰匙與圓鋸走位。',
      width: 46, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 41 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 'fi1', type: 'flee_item', x: 12 * 30, y: 13 * 30 + 18, w: 26, h: 26, props: { maxHops: 2, hopX: 160 } },
        { id: 'sb1', type: 'sawblade_track', x: 12 * 30, y: 16 * 30 - 6, w: 36, h: 36, props: { moveX: 420, speed: 125 } }
        ,{ id: 'fs_28', type: 'falling_spike', x: 23 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } },
        { id: 'hs_28', type: 'hidden_spike', x: 34 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  return levels;
}
