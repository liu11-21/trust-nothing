// V3 Redesigned Chapter 3: 機關城堡 (Clockwork Castle) — 8 fresh spatial layouts
function buildChapter3() {
  const levels = [];

  // 3-1: Sunken Gear Corridor (38x18) — stepped trench with closing walls & zombie spike
  {
    const g = buildArena(38, 18, 15);
    fillRect(g, 1, 13, 6, 2, 1);
    fillRect(g, 8, 15, 4, 1, 0); // recessed pocket for disguised conveyor_betray
    fillRect(g, 14, 1, 1, 9, 1);
    fillRect(g, 24, 1, 1, 9, 1);
    fillRect(g, 31, 13, 6, 2, 1);
    levels.push(makeLevel({
      id: '3-1', chapter: 3, index: 1,
      nameZh: '鐵壁長廊', nameEn: 'Iron Corridor',
      hintZh: '地板會翻開變成高速傳送帶推你衝進夾牆！通過後別鬆懈，後方詐死尖刺會復活。',
      hintEn: 'The floor snaps into a speeding conveyor pushing you into the closing walls—dodge it and the zombie spike!',
      intentZh: '城堡入口下沉式石廊，以暴走滑帶地、夾牆壓迫與詐死尖刺建立機關感。',
      width: 38, height: 18,
      tiles: g,
      spawn: { x: 60, y: 11 * 30 },
      exit: { x: 33 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 'cb_31', type: 'conveyor_betray', x: 8 * 30, y: 15 * 30, w: 120, h: 30, props: { pushSpeed: 195 } },
        { id: 'cw1', type: 'closing_walls', x: 13 * 30, y: 10 * 30, w: 30, h: 90, props: { range: 145, moveX: 60, speed: 145 } },
        { id: 'cw2', type: 'closing_walls', x: 23 * 30, y: 10 * 30, w: 30, h: 90, props: { range: 145, moveX: -60, speed: 145 } },
        { id: 'zt1', type: 'zombie_trap', x: 28 * 30, y: 14 * 30, w: 30, h: 30 },
        { id: 'fs_31', type: 'falling_spike', x: 18 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  // 3-2: Dungeon Alcoves (40x20) — Staggered ceiling smashers + floor alcoves
  {
    const g = buildArena(40, 20, 16);
    fillRect(g, 14, 16, 2, 1, 0);
    fillRect(g, 24, 16, 2, 1, 0);
    fillRect(g, 18, 12, 4, 1, 1); // optional upper rafter
    levels.push(makeLevel({
      id: '3-2', chapter: 3, index: 2,
      nameZh: '重壓石廳', nameEn: 'Crusher Hall',
      hintZh: '躲進地板凹槽或先引誘天花板砸落後再輕鬆越過。',
      hintEn: 'Duck into the floor pockets or bait each drop ceiling before crossing!',
      intentZh: '多段重壓石板廳，兼顧地面閃避凹槽與高空橫樑路線。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 14 * 30 },
      exit: { x: 35 * 30, y: 14 * 30 + 12 },
      traps: [
        { id: 'dc1', type: 'drop_ceiling', x: 10 * 30, y: 6 * 30, w: 120, h: 30, props: { range: 85, dropDist: 260, speed: 320 } },
        { id: 'dc2', type: 'drop_ceiling', x: 20 * 30, y: 6 * 30, w: 120, h: 30, props: { range: 85, dropDist: 260, speed: 320 } }
        ,{ id: 'hs_32', type: 'hidden_spike', x: 30 * 30, y: 15 * 30, w: 30, h: 30, props: { range: 50 } },
        { id: 'om_32', type: 'offscreen_missile', x: 39 * 30, y: 15 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 380, telegraph: 0.35, vx: -420 } }
      ]
    }));
  }

  // 3-3: Laser Clocktower (42x18) — Rotating mechanical bridges + twin charge lasers
  {
    const g = buildArena(42, 18, 15);
    carvePit(g, 8, 25, 15);
    fillRect(g, 15, 13, 6, 1, 1);
    fillRect(g, 26, 13, 6, 1, 1);
    levels.push(makeLevel({
      id: '3-3', chapter: 3, index: 3,
      nameZh: '雷射鐘樓', nameEn: 'Laser Clocktower',
      hintZh: '配合旋轉齒輪板平放與雷射熄滅的拍點穩定前進。',
      hintEn: 'Sync your jumps with the rotating bridges and laser cooldown windows.',
      intentZh: '跨谷機械齒輪橋與雙充能雷射的節奏考驗。',
      width: 42, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 37 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'rs1', type: 'rotating_section', x: 10 * 30, y: 14 * 30, w: 90, h: 24 },
        { id: 'lb1', type: 'laser_beam', x: 18 * 30, y: 6 * 30, w: 30, h: 210, props: { period: 2.4 } },
        { id: 'rs2', type: 'rotating_section', x: 22 * 30, y: 13 * 30, w: 90, h: 24 },
        { id: 'lb2', type: 'laser_beam', x: 28 * 30, y: 6 * 30, w: 30, h: 210, props: { period: 2.6 } }
      ]
    }));
  }

  // 3-4: Twin Vaults (38x22) — Lower decoy vault vs upper battlement true key!
  {
    const g = buildArena(38, 22, 19);
    // No overhanging ceiling on the key route. The tempting ground key still bites.
    fillRect(g, 1, 18, 4, 1, 1); // Walk off to take the bait; jump to reach the battlements.
    fillRect(g, 7, 17, 4, 1, 1);
    fillRect(g, 11, 16, 4, 1, 1);
    fillRect(g, 15, 15, 4, 1, 1);
    fillRect(g, 19, 14, 5, 1, 1);
    fillRect(g, 24, 16, 5, 1, 1); // Bait the overhead spike before the final drop.
    levels.push(makeLevel({
      id: '3-4', chapter: 3, index: 4,
      nameZh: '雙層寶庫', nameEn: 'Twin Vaults',
      hintZh: '底層顯眼的金鑰匙是會啟動補刀刺的贗品！爬上城垛高台拿真鑰匙。',
      hintEn: 'The ground key is a trap—climb the battlements to grab the real key up high!',
      intentZh: '垂直多層城堡寶庫，對比地面誘餌假鑰匙與高塔真鑰匙。',
      width: 38, height: 22,
      tiles: g,
      spawn: { x: 64, y: 17 * 30 },
      exit: { x: 35 * 30, y: 17 * 30 + 12 },
      traps: [
        { id: 'fk1', type: 'fake_key', x: 12 * 30, y: 17 * 30 + 20, w: 26, h: 26, chainTo: 'cs1' },
        { id: 'cs1', type: 'chain_spike', x: 16 * 30, y: 18 * 30, w: 30, h: 30 },
        { id: 'tk1', type: 'true_key', x: 23 * 30, y: 13 * 30 + 4, w: 26, h: 26 }
        ,{ id: 'fs_34', type: 'falling_spike', x: 26 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 110 } },
        { id: 'hs_34', type: 'hidden_spike', x: 31 * 30, y: 18 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  // 3-5: Vertical Lift Shaft (36x22) — Ride runaway elevator UP to upper-left balcony exit!
  {
    const g = buildArena(36, 22, 19);
    carvePit(g, 8, 20, 19);
    fillRect(g, 11, 3, 5, 1, 4); // ceiling spikes above shaft!
    fillRect(g, 19, 10, 12, 1, 1); // high upper balcony!
    levels.push(makeLevel({
      id: '3-5', chapter: 3, index: 5,
      nameZh: '失控豎井', nameEn: 'Runaway Shaft',
      hintZh: '搭乘失控電梯上升，在撞上頂部尖刺前果斷往右側高台跳離！',
      hintEn: 'Ride the runaway lift up and bail onto the right balcony before the ceiling spikes!',
      intentZh: '高聳垂直電梯井，強化動態起跳離梯時機。',
      width: 36, height: 22,
      tiles: g,
      spawn: { x: 64, y: 17 * 30 },
      exit: { x: 28 * 30, y: 8 * 30 + 12 },
      traps: [
        { id: 'el1', type: 'elevator_trap', x: 11 * 30, y: 18 * 30, w: 110, h: 20, props: { moveY: -330, speed: 175 } },
        { id: 'hs1', type: 'hidden_spike', x: 23 * 30, y: 9 * 30, w: 30, h: 30, props: { range: 44 } }
      ]
    }));
  }

  // 3-6: Weaponized Armory (40x20) — Bait hazard to smash gate OR press bait switch + secret vault!
  {
    const g = buildArena(40, 20, 17);
    fillRect(g, 24, 1, 1, 13, 1);
    fillRect(g, 9, 15, 5, 1, 1);
    fillRect(g, 16, 13, 5, 1, 1);
    // Secret room top-left
    fillRect(g, 2, 11, 5, 1, 1);
    fillRect(g, 7, 13, 2, 1, 1);
    levels.push(makeLevel({
      id: '3-6', chapter: 3, index: 6,
      nameZh: '反殺軍械庫', nameEn: 'Weaponized Armory',
      hintZh: '靠近橘球，等箭頭出現再往左退，引球撞門。也可以站穩在上方的紅色開關上。',
      hintEn: 'Approach the orb, then back away when the arrow appears. Or stand on the upper switch.',
      intentZh: '反殺機關球與誘餌開關雙解法軍械庫，把敵人陷阱變為通關工具。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 35 * 30, y: 15 * 30 + 12 },
      secretRoom: { x: 68, y: 9 * 30, w: 68, h: 60, reward: 'ch3_secret' },
      traps: [
        { id: 's1', type: 'lying_sign', x: 13 * 30, y: 15 * 30 + 24, w: 34, h: 36, props: { textZh: '絕對別碰按鈕！', textEn: 'DON\'T PRESS!' } },
        { id: 'bs1', type: 'bait_switch', x: 18 * 30, y: 12 * 30 + 12, w: 30, h: 18, props: { hold:0.32, removeId: 'gate1', unlockExit: true } },
        { id: 'gate1', type: 'extend_wall', x: 24 * 30, y: 14 * 30, w: 30, h: 90, props: { range: 0, moveY: 0 } },
        { id: 'wt1', type: 'weaponized_trap', x: 17 * 30, y: 15 * 30, w: 28, h: 28, props: { bait:true, range: 115, vx: 215, breakId: 'gate1', unlockExit: true } }
      ]
    }));
  }

  // 3-7: Hall of False Glory (40x18) — Fake invincibility star + stepped sawblades
  {
    const g = buildArena(40, 18, 15);
    fillRect(g, 13, 13, 4, 2, 1);
    fillRect(g, 24, 13, 4, 2, 1);
    levels.push(makeLevel({
      id: '3-7', chapter: 3, index: 7,
      nameZh: '虛假無敵殿', nameEn: 'Hall of False Glory',
      hintZh: '閃亮的無敵星只是假光環！仍須確實跳過巡邏圓鋸與彈刺。',
      hintEn: 'The rainbow star is a lie—still dodge every sawblade and spike!',
      intentZh: '打破無敵道具預期，在寬幅石殿中考驗冷靜走位。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 60, y: 13 * 30 },
      exit: { x: 35 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'fi1', type: 'fake_invincible', x: 8 * 30, y: 13 * 30, w: 26, h: 26 },
        { id: 'sb1', type: 'sawblade_track', x: 18 * 30, y: 14 * 30 - 6, w: 36, h: 36, props: { moveX: 140, speed: 115 } },
        { id: 'hs1', type: 'hidden_spike', x: 31 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 48 } },
        { id: 'jt_37', type: 'jump_triggered_spike', x: 15 * 30, y: 12 * 30, w: 30, h: 30, props: { retract: 0.55, range: 70 } },
        { id: 'fs_37', type: 'falling_spike', x: 26 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } },
        { id: 'rsz_37', type: 'radar_spike_zone', x: 12 * 30, y: 11 * 30, w: 240, h: 120, props: { lockTime: 0.46, spikeH: 44 } }
      ]
    }));
  }

  // 3-8: Ch.3 Finale (46x20) — Multi-stage Clockwork Chain Bridge!
  {
    const g = buildArena(46, 20, 17);
    carvePit(g, 10, 3, 17);
    carvePit(g, 20, 3, 17);
    carvePit(g, 30, 3, 17);
    fillRect(g, 15, 14, 4, 1, 1);
    fillRect(g, 25, 14, 4, 1, 1);
    levels.push(makeLevel({
      id: '3-8', chapter: 3, index: 8,
      nameZh: '第三章試煉：連鎖機堡', nameEn: 'Ch.3 Finale: Clockwork Chain',
      hintZh: '三座裂橋連鎖觸發補刀刺，抵達門前別急著衝進去——等最後一道落刺掉下！',
      hintEn: 'Crumbling bridges chain into follow-up spikes, and pause a beat at the exit for the final drop!',
      intentZh: '第三章代表性長橋：串聯多段因果連鎖陷阱與終點最後一擊。',
      width: 46, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 41 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'cr1', type: 'crumble_floor', x: 10 * 30, y: 17 * 30, w: 90, h: 30, chainTo: 'cs1' },
        { id: 'cs1', type: 'chain_spike', x: 14 * 30, y: 16 * 30, w: 30, h: 30, delay: 0.2 },
        { id: 'cr2', type: 'crumble_floor', x: 20 * 30, y: 17 * 30, w: 90, h: 30 },
        { id: 'cr3', type: 'crumble_floor', x: 30 * 30, y: 17 * 30, w: 90, h: 30 },
        { id: 'ls1', type: 'last_second_trap', x: 40 * 30, y: 15 * 30 + 12, w: 36, h: 48, chainTo: 'amb1', props: { range: 85 } },
        { id: 'amb1', type: 'falling_spike', x: 41 * 30 + 4, y: 3 * 30, w: 26, h: 34, props: { range: 1 } }
        ,{ id: 'om_38', type: 'offscreen_missile', x: 45 * 30, y: 16 * 30 + 6, w: 32, h: 16, props: { reload: 1.1, triggerX: 520, telegraph: 0.35, vx: -430 } }
      ]
    }));
  }

  return levels;
}
