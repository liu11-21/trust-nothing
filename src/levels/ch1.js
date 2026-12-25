// V3 Redesigned Chapter 1: 虛假的樂園 (False Paradise) — 8 fresh spatial layouts
function buildChapter1() {
  const levels = [];

  // 1-1: Hillside Meadow (36x18) — elevated start descending into valley, vanishing bridge + jump-triggered spike
  {
    const g = buildArena(36, 18, 15);
    fillRect(g, 1, 12, 7, 3, 1); // elevated starting hill
    carvePit(g, 13, 3, 15);
    carvePit(g, 22, 3, 15);
    fillRect(g, 29, 13, 6, 2, 1); // raised exit cottage terrace
    levels.push(makeLevel({
      id: '1-1', chapter: 1, index: 1,
      nameZh: '下坡的謊言', nameEn: 'Downhill Lie',
      hintZh: '從山丘跳下後第一座橋會消失，小心頭頂「前方安全」字樣砸落，靠近終點階梯前別亂跳。',
      hintEn: 'The valley bridge vanishes, the overhead "SAFE AHEAD" text drops, and watch the jump-sensor spike.',
      intentZh: '高低差山谷地形建立流暢手感，以消失橋、裂磚、墜落文字與隱藏彈刺打破最初信任。',
      width: 36, height: 18,
      tiles: g,
      spawn: { x: 70, y: 10 * 30 },
      exit: { x: 31 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 't1', type: 'disappear_floor', x: 13 * 30, y: 15 * 30, w: 90, h: 30, props: { range: 54 } },
        { id: 't2', type: 'crumble_floor', x: 22 * 30, y: 15 * 30, w: 90, h: 30, props: { fallDelay: 0.20 } },
        { id: 't3', type: 'hidden_spike', x: 27 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 48 } },
        { id: 't4', type: 'falling_spike', x: 20 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } },
        { id: 't5', type: 'jump_triggered_spike', x: 10 * 30, y: 14 * 30, w: 30, h: 30, props: { retract: 0.55, range: 65 } },
        { id: 'ft_11', type: 'falling_text', x: 16 * 30, y: 8 * 30, w: 120, h: 28, props: { textZh: '前方安全 ↓', textEn: 'SAFE AHEAD ↓', range: 64 } }
      ]
    }));
  }

  // 1-2: Two-Story Meadow (34x20) — climb mid-tier islands, launch floor + fake bridge + invisible sky-step
  {
    const g = buildArena(34, 20, 17);
    carvePit(g, 8, 18, 17);
    fillRect(g, 22, 13, 4, 1, 1);
    fillRect(g, 27, 15, 6, 2, 1);
    levels.push(makeLevel({
      id: '1-2', chapter: 1, index: 2,
      nameZh: '空中樓閣', nameEn: 'Castles in the Air',
      hintZh: '左側浮島會點火起飛！中間看似穩固的浮島是假的，踩上方的隱形踏板，別在紅點上亂跳。',
      hintEn: 'The left island rockets skyward! The middle island is fake—use the invisible block above it.',
      intentZh: '雙層高空地形，結合起飛地板、虛假地面、隱形踏板、跳躍感應刺與偽裝安全花。',
      width: 34, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 29 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 's1', type: 'lying_sign', x: 5 * 30, y: 15 * 30 + 24, w: 34, h: 36, props: { textZh: '中島最穩 →', textEn: 'MIDDLE IS SAFE →' } },
        { id: 'jt1', type: 'jump_triggered_spike', x: 6 * 30 + 15, y: 16 * 30, w: 30, h: 30, props: { retract: 0.55, range: 70 } },
        { id: 'lf_12', type: 'launch_floor', x: 9 * 30, y: 15 * 30, w: 90, h: 30, props: { moveY: -120, speed: 450 } },
        { id: 'f1', type: 'fake_solid', x: 15 * 30, y: 14 * 30, w: 90, h: 30 },
        { id: 'inv1', type: 'invisible_platform', x: 15 * 30 + 10, y: 12 * 30, w: 80, h: 24 },
        { id: 'fl1', type: 'safe_looking_trap', x: 27 * 30 + 15, y: 14 * 30 + 2, w: 28, h: 28 },
        { id: 'fs_12', type: 'falling_spike', x: 23 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 50 } }
      ]
    }));
  }

  // 1-3: Reversed Orchard (36x18) — RIGHT-TO-LEFT stage! Spawn right, exit left!
  {
    const g = buildArena(36, 18, 15);
    fillRect(g, 24, 13, 4, 2, 1);
    fillRect(g, 14, 13, 4, 2, 1);
    carvePit(g, 19, 3, 15);
    levels.push(makeLevel({
      id: '1-3', chapter: 1, index: 3,
      nameZh: '反向果園', nameEn: 'Backwards Orchard',
      hintZh: '這關出口在左邊！避開暴走金幣與問號箱，最後那排假尖刺可以直接踩過去。',
      hintEn: 'Head LEFT! Dodge the angry coin and trap crate—the spikes by the door are harmless.',
      intentZh: '打破右行慣性的從右到左關卡，搭配暴走金幣、問號箱與假尖刺反轉。',
      width: 36, height: 18,
      tiles: g,
      spawn: { x: 32 * 30, y: 13 * 30 },
      exit: { x: 3 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'c1', type: 'attack_coin', x: 25 * 30, y: 9 * 30, w: 24, h: 24, props: { range: 95, speed: 145, duration: 1.4 } },
        { id: 'cr1', type: 'trap_crate', x: 16 * 30, y: 10 * 30, w: 30, h: 30 },
        { id: 'fs1', type: 'fake_spike', x: 8 * 30, y: 14 * 30, w: 30, h: 30 },
        { id: 'fs2', type: 'fake_spike', x: 9 * 30, y: 14 * 30, w: 30, h: 30 },
        { id: 'fs3', type: 'fake_spike', x: 10 * 30, y: 14 * 30, w: 30, h: 30 }
        ,{ id: 'hs_13', type: 'hidden_spike', x: 21 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 52 } },
        { id: 'fs_13', type: 'falling_spike', x: 13 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 50 } }
      ]
    }));
  }

  // 1-4: The Honest Terrace (28x18) — Compact terraced hill with ZERO traps! Pure paranoia!
  {
    const g = buildArena(28, 18, 15);
    fillRect(g, 7, 13, 4, 2, 1);
    // No four-tile recovery wall if a player drops between the terraces.
    fillRect(g, 11, 13, 2, 2, 1);
    fillRect(g, 12, 12, 1, 1, 1);
    fillRect(g, 13, 11, 4, 4, 1);
    fillRect(g, 17, 14, 2, 1, 1);
    fillRect(g, 19, 13, 4, 2, 1);
    levels.push(makeLevel({
      id: '1-4', chapter: 1, index: 4,
      nameZh: '誠實的階梯', nameEn: 'Honest Steps',
      hintZh: '這一次真的完全沒有任何機關，大膽翻過階梯進門吧！',
      hintEn: 'Not a single trap exists in this room. Just climb the steps and walk out!',
      intentZh: '短節奏純心理戰：以緊湊階梯與警告牌讓玩家自我懷疑，重建安全感。',
      width: 28, height: 18,
      tiles: g,
      spawn: { x: 54, y: 13 * 30 },
      exit: { x: 24 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 's1', type: 'lying_sign', x: 4 * 30, y: 13 * 30 + 24, w: 34, h: 36, props: { textZh: '這關零陷阱！', textEn: 'ZERO TRAPS!' } }
      ]
    }));
  }

  // 1-5: Spring Canyon (38x20) — Deep ravine with flip-pads, spring boost to upper ledge & falling thorn
  {
    const g = buildArena(38, 20, 17);
    carvePit(g, 7, 23, 17);
    fillRect(g, 14, 15, 2, 1, 1);
    fillRect(g, 16, 14, 4, 1, 1);
    fillRect(g, 24, 13, 5, 1, 1);
    fillRect(g, 30, 14, 7, 3, 1);
    levels.push(makeLevel({
      id: '1-5', chapter: 1, index: 5,
      nameZh: '峽谷飛躍', nameEn: 'Canyon Leap',
      hintZh: '快速通過翻轉板，利用彈簧躍上高台並提防落刺。',
      hintEn: 'Cross the flip board quickly, spring up to the high ledge, and dodge the falling spike.',
      intentZh: '翻轉板與彈簧負責意外，錯過彈簧仍可從下方踏板回到主路。',
      width: 38, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 33 * 30, y: 12 * 30 + 12 },
      traps: [
        { id: 'fp1', type: 'flip_platform', x: 9 * 30, y: 16 * 30, w: 90, h: 18, props: { flipDelay: 0.35 } },
        { id: 'sp1', type: 'spring_launch_trap', x: 18 * 30, y: 13 * 30 + 12, w: 30, h: 18, props: { launchVy: -490, launchVx: 85 } },
        { id: 'fsp1', type: 'falling_spike', x: 26 * 30, y: 3 * 30, w: 26, h: 34, props: { reload: 1.45, range: 46 } },
        { id: 'fp2', type: 'flip_platform', x: 21 * 30, y: 14 * 30, w: 90, h: 18, props: { flipDelay: 0.55 } }
        ,{ id: 'hs_15', type: 'hidden_spike', x: 31 * 30, y: 13 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  // 1-6: Twin Chamber (32x18) — Lower tunnel + upper lookout, decoy crusher + patience gate
  {
    const g = buildArena(32, 18, 15);
    fillRect(g, 19, 1, 1, 11, 1);
    fillRect(g, 1, 9, 12, 1, 1); // upper roof
    levels.push(makeLevel({
      id: '1-6', chapter: 1, index: 6,
      nameZh: '冷靜密室', nameEn: 'Chamber of Calm',
      hintZh: '紅色巨塊會在碰你前急煞！在綠色門前原地站穩 1.6 秒即可開門。',
      hintEn: 'The giant block brakes inches away—stand still for 1.6s to unlock the green gate.',
      intentZh: '壓迫感雙室結構，以虛張聲勢刺配合靜止之門考驗心理素質。',
      width: 32, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 26 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 's1', type: 'lying_sign', x: 5 * 30, y: 13 * 30 + 24, w: 34, h: 36, props: { textZh: '停下來會死！', textEn: 'STOP = DEATH!' } },
        { id: 'dc1', type: 'decoy_danger', x: 16 * 30, y: 13 * 30 + 12, w: 48, h: 48, props: { range: 170, moveX: -75 } },
        { id: 'pg1', type: 'patience_gate', x: 19 * 30, y: 12 * 30, w: 30, h: 90, props: { waitSec: 1.6 } }
        ,{ id: 'hs_16', type: 'hidden_spike', x: 23 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  // 1-7: Hillside Attic (40x20) — Multi-tier climb, fake checkpoint chain + upper-right secret attic!
  {
    const g = buildArena(40, 20, 17);
    fillRect(g, 9, 15, 6, 2, 1);
    fillRect(g, 15, 15, 3, 2, 1);
    fillRect(g, 18, 13, 6, 4, 1);
    fillRect(g, 27, 15, 5, 2, 1);
    // Secret attic top-right
    fillRect(g, 31, 9, 7, 1, 1);
    fillRect(g, 25, 11, 4, 1, 1);
    levels.push(makeLevel({
      id: '1-7', chapter: 1, index: 7,
      nameZh: '閣樓存檔騙局', nameEn: 'Attic Checkpoint',
      hintZh: '別碰中間高台上的存檔旗！直接跳過去即可，右上角閣樓藏有隱藏房。',
      hintEn: 'Skip the checkpoint flag—touching it triggers a landing spike. Check the upper-right attic!',
      intentZh: '階梯式寬幅地形，利用假存檔旗連鎖陷阱與右上角高空彩蛋。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 35 * 30, y: 15 * 30 + 12 },
      secretRoom: { x: 33 * 30, y: 7 * 30, w: 72, h: 60, reward: 'ch1_secret' },
      traps: [
        { id: 'fc1', type: 'fake_checkpoint', x: 20 * 30, y: 11 * 30 + 18, w: 28, h: 42, chainTo: 'cs1', props: { explode: false } },
        { id: 'cs1', type: 'chain_spike', x: 24 * 30, y: 16 * 30, w: 30, h: 30 },
        { id: 'hs1', type: 'hidden_spike', x: 31 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 48 } }
      ]
    }));
  }

  // 1-8: Ch.1 Finale (44x18) — Scrolling Runaway Paradise: exit flees to raised mid-pedestal + betray floor + memory block
  {
    const g = buildArena(44, 18, 15);
    carvePit(g, 10, 3, 15);
    carvePit(g, 22, 3, 15);
    carvePit(g, 33, 3, 15);
    fillRect(g, 15, 12, 5, 1, 1); // raised mid-pedestal where exit flees!
    fillRect(g, 14, 14, 1, 1, 1);
    fillRect(g, 20, 14, 2, 1, 1); // approach from the moving exit
    levels.push(makeLevel({
      id: '1-8', chapter: 1, index: 8,
      nameZh: '第一章試煉：逃跑樂園', nameEn: 'Ch.1 Finale: Runaway Paradise',
      hintZh: '出口會逃回中央！折返跳過背叛草地，落到高台右側的小台階，再長按跳上去。紫色踏板不會移動。',
      hintEn: 'The exit flees to the center. On the way back, land on the right step and hold jump. The purple block stays put.',
      intentZh: '第一章代表性捲軸壓軸：整合逃跑出口、背叛地板與記憶遺骸踏板。',
      width: 44, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 39 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'bf1', type: 'betray_floor', x: 26 * 30, y: 15 * 30, w: 120, h: 30 },
        { id: 'mc1', type: 'memory_corpse_trap', x: 11 * 30, y: 13 * 30, w: 72, h: 22, props: { fixed: true } },
        { id: 'fe1', type: 'flee_exit', x: 39 * 30, y: 13 * 30 + 12, w: 36, h: 48, props: { range: 85, destX: 17 * 30, destY: 10 * 30 + 12 } }
        ,{ id: 'df_18', type: 'disappear_floor', x: 10 * 30, y: 15 * 30, w: 90, h: 30, props: { range: 60 } },
        { id: 'fs_18', type: 'falling_spike', x: 31 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 55 } },
        { id: 'hs_18', type: 'hidden_spike', x: 19 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 52 } }
      ]
    }));
  }

  return levels;
}
