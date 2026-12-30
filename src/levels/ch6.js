// V3 Redesigned Chapter 6: 信任崩潰 (Collapse of Trust) — 10 fresh finale layouts culminating in 3-phase 6-10
function buildChapter6() {
  const levels = [];

  // 6-1: Premature Victory (40x18) — Fake Victory banner cuts music + fires missile!
  {
    const g = buildArena(40, 18, 15);
    fillRect(g, 14, 13, 5, 2, 1);
    fillRect(g, 25, 13, 4, 2, 1);
    levels.push(makeLevel({
      id: '6-1', chapter: 6, index: 1,
      nameZh: '提早慶功宴', nameEn: 'Premature Party',
      hintZh: '音樂驟停並跳出「通關成功」是騙局！立刻起跳躲避飛來的突襲彈與彈刺。',
      hintEn: 'The music cutout and "CLEAR!" banner are a trap—jump the incoming missile!',
      intentZh: '第六章震撼開場：以假通關與音樂驟停製造心理鬆懈再發動突襲。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 35 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'fv1', type: 'fake_victory', props: { revisit:true }, x: 16 * 30, y: 11 * 30, w: 48, h: 60, chainTo: 'om1' },
        { id: 'om1', type: 'offscreen_missile', x: 39 * 30, y: 14 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 9999, telegraph: 0.42, vx: -400 } },
        { id: 'hs1', type: 'hidden_spike', x: 31 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 48 } }
      ]
    }));
  }

  // 6-2: Not Actually Dead (38x18) — Fake YOU DIED overlay mid-jump!
  {
    const g = buildArena(38, 18, 15);
    carvePit(g, 17, 3, 15);
    carvePit(g, 26, 3, 15);
    levels.push(makeLevel({
      id: '6-2', chapter: 6, index: 2,
      nameZh: '死裡逃生幻覺', nameEn: 'Not Actually Dead',
      hintZh: '跳出紅色 YOU DIED 別停手！你其實還活著，繼續向右跨越裂磚進門。',
      hintEn: 'Walk under the wire. Ignore the fake death screen and jump the incoming missile!',
      intentZh: '假死亡畫面心理戰，考驗玩家對角色實際狀態的判斷。',
      width: 38, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 33 * 30, y: 13 * 30 + 12 },
      traps: [
        jumpWire(150,450,165),
        { id: 'fd1', type: 'fake_death_screen', props: { revisit:true }, x: 11 * 30, y: 12 * 30, w: 60, h: 90 },
        { id: 'cr1', type: 'crumble_floor', x: 26 * 30, y: 15 * 30, w: 90, h: 30 }
        ,{ id: 'om_62', type: 'offscreen_missile', x: 37 * 30, y: 14 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 420, telegraph: 0.35, vx: -430 } }
      ]
    }));
  }

  // 6-3: False Prologue (42x18) — Door right next to spawn activates real gauntlet!
  {
    const g = buildArena(42, 18, 15);
    carvePit(g, 14, 3, 15);
    carvePit(g, 26, 3, 15);
    levels.push(makeLevel({
      id: '6-3', chapter: 6, index: 3,
      nameZh: '虛假序幕', nameEn: 'False Prologue',
      hintZh: '起點旁那扇門只是開胃菜，木牌也會叛變追著你跳，連同逃跑平台與圓鋸一起閃過！',
      hintEn: 'The easy door wakes up the real gauntlet—even the signpost uproots and chases you!',
      intentZh: '「進入出口後才真正開始關卡」的反結構設計，搭配叛變指示牌。',
      width: 42, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 37 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'tl1', type: 'true_level_start', x: 5 * 30, y: 13 * 30 + 12, w: 36, h: 48, chainTo: 'sb1' },
        { id: 'rs_63', type: 'rebel_sign', x: 10 * 30, y: 13 * 30 + 24, w: 34, h: 36, props: { textZh: '別回頭！', textEn: 'DON\'T LOOK!', range: 105, speed: 220, duration: 2.0 } },
        { id: 'sb1', type: 'sawblade_track', x: 18 * 30, y: 14 * 30 - 6, w: 36, h: 36, props: { moveX: 180, speed: 120 } },
        { id: 'fp1', type: 'flee_platform', x: 14 * 30, y: 15 * 30, w: 90, h: 24, props: { range: 80, moveX: 35 } },
        { id: 'cr2', type: 'crumble_floor', x: 26 * 30, y: 15 * 30, w: 90, h: 30 }
      ]
    }));
  }

  // 6-4: Double Cross (42x20) — Two-story arena: low road scares exit left, upper rafters return safely!
  {
    const g = buildArena(42, 20, 17);
    fillRect(g, 11, 14, 6, 1, 1);
    fillRect(g, 19, 13, 7, 1, 1);
    fillRect(g, 28, 14, 5, 1, 1);
    fillRect(g, 33, 15, 3, 1, 1);
    levels.push(makeLevel({
      id: '6-4', chapter: 6, index: 4,
      nameZh: '上下背叛道', nameEn: 'Double Cross',
      hintZh: '走下層嚇跑出口後，改走上層高台避開已經長刺的背叛地板回到左側新出口！',
      hintEn: 'Take the low road to chase the exit left, then return via the upper rafters!',
      intentZh: '去程與回程路線完全分離的雙層背叛構造。',
      width: 42, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 37 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'bf1', type: 'betray_floor', x: 13 * 30, y: 17 * 30, w: 120, h: 30 },
        { id: 'bf2', type: 'betray_floor', x: 24 * 30, y: 17 * 30, w: 120, h: 30 },
        { id: 'fe1', type: 'flee_exit', x: 37 * 30, y: 15 * 30 + 12, w: 36, h: 48, props: { range: 85, destX: 5 * 30, destY: 15 * 30 + 12 } }
      ]
    }));
  }

  // 6-5: Slippery Inversion (40x18) — Ice friction + reversed controls over stepped pits
  {
    const g = buildArena(40, 18, 15);
    carvePit(g, 17, 3, 15);
    levels.push(makeLevel({
      id: '6-5', chapter: 6, index: 5,
      nameZh: '冰鏡逆滑', nameEn: 'Slippery Inversion',
      hintZh: '冰面滑行加上左右反轉，用輕點方向鍵微調速度最穩！',
      hintEn: 'Ice inertia plus reversed controls—use gentle taps instead of holding!',
      intentZh: '跨章節物理融合：第四章黑冰搭配第五章左右反轉。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 35 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'ic1', type: 'ice_friction', x: 6 * 30, y: 15 * 30, w: 330, h: 30 },
        { id: 'ic2', type: 'ice_friction', x: 20 * 30, y: 15 * 30, w: 330, h: 30 },
        { id: 'rc1', type: 'reverse_controls', x: 11 * 30, y: 7 * 30, w: 460, h: 240 }
        ,{ id: 'fs_65', type: 'falling_spike', x: 24 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  // 6-6: Inverted Artillery (42x20) — Gravity flip ceiling run dodging laser + predictive turret
  {
    const g = buildArena(42, 20, 17);
    fillRect(g, 11, 16, 17, 1, 4);
    fillRect(g, 10, 4, 19, 1, 1);
    levels.push(makeLevel({
      id: '6-6', chapter: 6, index: 6,
      nameZh: '顛倒砲火廊', nameEn: 'Inverted Artillery',
      hintZh: '倒掛天花板前進，抓準雷射熄滅空檔並騙過預判砲台！',
      hintEn: 'Walk the ceiling past the rhythmic laser while juking the predictive turret!',
      intentZh: '跨章節高壓融合：重力反轉、雷射與預判砲台立體協作。',
      width: 42, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 37 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'gf1', type: 'gravity_flip', x: 8 * 30, y: 16 * 30, w: 60, h: 30 },
        { id: 'gf2', type: 'gravity_flip', x: 30 * 30, y: 5 * 30, w: 60, h: 30 },
        { id: 'lb1', type: 'laser_beam', x: 18 * 30, y: 5 * 30, w: 30, h: 210, props: { period: 2.3 } },
        { id: 'pt1', type: 'predictive_turret', x: 24 * 30, y: 11 * 30, w: 30, h: 30, props: { interval: 1.75, projSpeed: 210 } }
      ]
    }));
  }

  // 6-7: Domino Collapse (44x18) — 4-stage cascading trap chain!
  {
    const g = buildArena(44, 18, 15);
    carvePit(g, 11, 3, 15);
    carvePit(g, 22, 3, 15);
    levels.push(makeLevel({
      id: '6-7', chapter: 6, index: 7,
      nameZh: '四重骨牌崩塌', nameEn: 'Domino Collapse',
      hintZh: '第一座裂橋會依序連鎖喚醒補刀刺、落刺與畫外飛彈，保持流暢前衝節奏！',
      hintEn: 'One bridge triggers a 4-stage chain—keep moving smoothly and hop the final missile!',
      intentZh: '四節點因果連鎖精華關，展現完整的延遲骨牌演出。',
      width: 44, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 39 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'ch1', type: 'crumble_floor', x: 11 * 30, y: 15 * 30, w: 90, h: 30, chainTo: 'ch2' },
        { id: 'ch2', type: 'chain_spike', x: 15 * 30, y: 14 * 30, w: 30, h: 30, delay: 0.25, chainTo: 'ch3' },
        { id: 'ch3', type: 'falling_spike', x: 24 * 30, y: 2 * 30, w: 26, h: 34, delay: 0.45, chainTo: 'ch4', props: { reload: 1.45, range: 45 } },
        { id: 'ch4', type: 'offscreen_missile', x: 43 * 30, y: 14 * 30 + 6, w: 32, h: 16, delay: 0.46, props: { triggerX: 9999, telegraph: 0.42, vx: -390 } },
        { id: 'cr2', type: 'crumble_floor', x: 22 * 30, y: 15 * 30, w: 90, h: 30 }
      ]
    }));
  }

  // 6-8: Illusion Sanctum (40x20) — illusion wall + decoy crusher + patience gate + hidden vault!
  {
    const g = buildArena(40, 20, 17);
    fillRect(g, 17, 1, 2, 13, 1);
    fillRect(g, 27, 1, 1, 13, 1);
    // Secret high-left vault
    fillRect(g, 2, 9, 5, 1, 1);
    fillRect(g, 8, 12, 3, 1, 1);
    levels.push(makeLevel({
      id: '6-8', chapter: 6, index: 8,
      nameZh: '幻影靜室', nameEn: 'Illusion Sanctum',
      hintZh: '穿過中間幻影牆後，無視衝來的假巨塊，在綠色靜止門前冷靜停下即可！',
      hintEn: 'Walk through the illusion monolith, ignore the decoy crusher, and wait at the green gate!',
      intentZh: '終盤前的冷靜心理戰：幻影穿牆、虛張聲勢刺與靜止之門，附帶隱藏彩蛋。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 35 * 30, y: 15 * 30 + 12 },
      secretRoom: { x: 66, y: 7 * 30, w: 68, h: 60, reward: 'ch6_secret' },
      traps: [
        { id: 'sw1', type: 'secret_wall', x: 17 * 30, y: 14 * 30, w: 60, h: 90 },
        { id: 'pg1', type: 'patience_gate', x: 27 * 30, y: 14 * 30, w: 30, h: 90, props: { waitSec: 1.5 } },
        { id: 'dc1', type: 'decoy_danger', x: 24 * 30, y: 15 * 30 + 12, w: 48, h: 48, props: { range: 150, moveX: -65 } }
      ]
    }));
  }

  // 6-9: 50-Tile Marathon Gauntlet (50x20) — Grand scrolling medley!
  {
    const g = buildArena(50, 20, 17);
    carvePit(g, 11, 3, 17);
    carvePit(g, 22, 3, 17);
    carvePit(g, 34, 3, 17);
    fillRect(g, 16, 14, 4, 1, 1);
    fillRect(g, 28, 12, 4, 1, 1);
    levels.push(makeLevel({
      id: '6-9', chapter: 6, index: 9,
      nameZh: '五十格大騙局', nameEn: 'The Grand Con',
      hintZh: '漫長的捲軸試煉：誘發逃跑平台、避開暴走金幣與圓鋸、踩隱形橋，門前留心最後一刺！',
      hintEn: 'A 50-tile medley: bait the fleeing bridge, dodge coin & saw, use the hidden block, pause at exit!',
      intentZh: '50 格寬幅長征關卡，檢驗玩家對前五章所有核心技巧的熟練度。',
      width: 50, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 45 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'fp1', type: 'flee_platform', x: 11 * 30, y: 16 * 30, w: 90, h: 24, props: { range: 85, moveX: 40 } },
        { id: 'ac1', type: 'attack_coin', x: 18 * 30, y: 11 * 30, w: 24, h: 24, props: { range: 105, speed: 155, duration: 1.4 } },
        { id: 'cr1', type: 'crumble_floor', x: 22 * 30, y: 17 * 30, w: 90, h: 30 },
        { id: 'sb1', type: 'sawblade_track', x: 27 * 30, y: 16 * 30 - 6, w: 36, h: 36, props: { moveX: 160, speed: 120 } },
        { id: 'inv1', type: 'invisible_platform', x: 34 * 30 + 15, y: 16 * 30, w: 65, h: 24 },
        { id: 'ls1', type: 'last_second_trap', x: 44 * 30, y: 15 * 30 + 12, w: 36, h: 48, chainTo: 'amb1', props: { range: 85 } },
        { id: 'amb1', type: 'falling_spike', x: 45 * 30 + 4, y: 3 * 30, w: 26, h: 34, props: { range: 1 } }
        ,{ id: 'om_69', type: 'offscreen_missile', x: 49 * 30, y: 16 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 780, telegraph: 0.35, vx: -440 } },
        { id: 'ps_69', type: 'proximity_seeker', x: 22 * 30, y: 7 * 30, w: 26, h: 26, props: { range: 165, speed: 170 } },
        { id: 'rsz_69', type: 'radar_spike_zone', x: 30 * 30, y: 13 * 30, w: 180, h: 120, props: { lockTime: 0.44 } }
      ]
    }));
  }

  // 6-10: Grand Finale (52x20) — 3-Phase Ultimate Lie: UI Bridge + Fake Countdown -> Key Vault + Fake Death -> Fake Victory + Multi-Fake Exit!
  {
    const g = buildArena(52, 20, 17);
    carvePit(g, 10, 4, 17);
    carvePit(g, 22, 4, 17);
    carvePit(g, 35, 4, 17);
    fillRect(g, 15, 14, 5, 1, 1);
    fillRect(g, 28, 15, 3, 1, 1);
    fillRect(g, 30, 13, 4, 1, 1);
    levels.push(makeLevel({
      id: '6-10', chapter: 6, index: 10,
      nameZh: '最終章：終極謊言', nameEn: 'Grand Finale: The Ultimate Lie',
      hintZh: '第一階段踩掉落介面橋無視倒數；第二階段跳上高台拿真鑰匙無視假死亡；第三階段無視假通關並追上逃跑兩次的終極出口！',
      hintEn: 'Phase 1: cross the falling UI bridges. Phase 2: climb for the real key. Phase 3: catch the fleeing final exit!',
      intentZh: '52 格三階段終極大結局：完整串聯介面、道具、心理與連環假終點，見證旁白徹底認輸。',
      width: 52, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 47 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'fcd6', type: 'fake_countdown', x: 5 * 30, y: 12 * 30, w: 36, h: 36, props: { triggerX: 110, seconds: 8 } },
        { id: 'ui1', type: 'ui_platform', x: 10 * 30, y: 4 * 30, w: 120, h: 28, props: { triggerX: 120, dropY: 360 } },
        { id: 'fk1', type: 'fake_key', x: 17 * 30, y: 15 * 30 + 20, w: 26, h: 26, chainTo: 'cs1' },
        { id: 'cs1', type: 'chain_spike', x: 20 * 30, y: 16 * 30, w: 30, h: 30 },
        { id: 'fe1', type: 'fake_error_ui', x: 22 * 30, y: 4 * 30, w: 120, h: 48, props: { range: 260, dropY: 340 } },
        { id: 'tk1', type: 'true_key', x: 31 * 30, y: 11 * 30 + 15, w: 26, h: 26 },
        { id: 'fd1', type: 'fake_death_screen', props: { revisit:true }, x: 32 * 30, y: 14 * 30, w: 60, h: 90 },
        { id: 'inv1', type: 'invisible_platform', x: 36 * 30, y: 16 * 30, w: 80, h: 24 },
        { id: 'fv1', type: 'fake_victory', props: { revisit:true }, x: 42 * 30, y: 14 * 30, w: 48, h: 60 },
        { id: 'mfe1', type: 'multi_fake_exit', x: 47 * 30, y: 15 * 30 + 12, w: 36, h: 48, props: { range: 72, stops: [{ x: 43 * 30, y: 15 * 30 + 12 }] } }
        ,{ id: 'om_610', type: 'offscreen_missile', x: 51 * 30, y: 16 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 980, telegraph: 0.35, vx: -440 } },
        { id: 'fs_610', type: 'falling_spike', x: 40 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  return levels;
}
