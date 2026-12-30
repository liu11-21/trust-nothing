// V3 Redesigned Chapter 4: 冰火世界 (Frost & Flame) — 8 fresh spatial layouts
function buildChapter4() {
  const levels = [];

  // 4-1: Glacial Bridge (42x18) — stepped frozen ledges over magma pools + falling icicles + jump-triggered frost spike
  {
    const g = buildArena(42, 18, 15);
    carvePit(g, 14, 3, 15);
    fillRect(g, 14, 17, 3, 1, 5);
    carvePit(g, 26, 3, 15);
    fillRect(g, 26, 17, 3, 1, 5);
    fillRect(g, 33, 13, 8, 2, 1);
    levels.push(makeLevel({
      id: '4-1', chapter: 4, index: 1,
      nameZh: '黑冰斷橋', nameEn: 'Black Ice Bridge',
      hintZh: '冰面別急跳。第二道熔岩從岸邊起跳，開始下落時再補跳，越過對岸的埋伏。',
      hintEn: 'Jump from the edge of the second lava gap. Jump again on the way down to clear the ambush.',
      intentZh: '寬幅冰火斷橋地形，結合黑冰慣性與冰柱墜落節奏。',
      width: 42, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 37 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 'ic1', type: 'ice_friction', x: 5 * 30, y: 15 * 30, w: 270, h: 30 },
        { id: 'ic2', type: 'ice_friction', x: 17 * 30, y: 15 * 30, w: 270, h: 30 },
        { id: 'fs1', type: 'falling_spike', x: 11 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 48 } },
        { id: 'fs2', type: 'falling_spike', x: 23 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 48 } }
        ,{ id: 'hs_41', type: 'hidden_spike', x: 31 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 52 } }
      ]
    }));
  }

  // 4-2: Obsidian Tar Pit (38x20) — sticky tar basins + raised basalt islands + bouncing magma orb
  {
    const g = buildArena(38, 20, 17);
    fillRect(g, 11, 14, 2, 1, 1);
    fillRect(g, 20, 13, 5, 1, 1);
    fillRect(g, 28, 15, 4, 1, 1);
    levels.push(makeLevel({
      id: '4-2', chapter: 4, index: 2,
      nameZh: '黑曜泥盆', nameEn: 'Obsidian Tar Pit',
      hintZh: '泥沼中跳躍受限，善用會突然起飛的玄武岩火箭地板躍過彈跳魔球！',
      hintEn: 'Tar slows you down—ride the rocket launch basalt island to vault past the ricocheting orb!',
      intentZh: '高低玄武岩島與泥沼盆地對比，搭配起飛地板鍛鍊空中落點控制。',
      width: 38, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 33 * 30, y: 15 * 30 + 12 },
      traps: [
        pulseGate(255,510),
        { id: 'sm1', type: 'sticky_mud', x: 8 * 30, y: 17 * 30, w: 210, h: 30 },
        { id: 'sm2', type: 'sticky_mud', x: 19 * 30, y: 17 * 30, w: 210, h: 30 },
        { id: 'lf_42', type: 'launch_floor', x: 13 * 30, y: 14 * 30, w: 90, h: 30, props: { moveY: -140, speed: 460 } },
        { id: 'bo1', type: 'bouncing_orb', x: 18 * 30, y: 9 * 30, w: 24, h: 24, props: { vx: 135, vy: -140 } },
        { id: 'fs_42', type: 'falling_spike', x: 22 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  // 4-3: Inverted Glacier (40x20) — gravity flip ceiling arch over spike valley
  {
    const g = buildArena(40, 20, 17);
    fillRect(g, 12, 16, 14, 1, 4); // spike valley floor
    fillRect(g, 11, 4, 16, 1, 1);  // icy ceiling bridge
    levels.push(makeLevel({
      id: '4-3', chapter: 4, index: 3,
      nameZh: '倒懸冰拱', nameEn: 'Inverted Glacier',
      hintZh: '踩藍色重力場貼上冰拱天花板越過尖刺谷，再到右側翻回地面！',
      hintEn: 'Flip gravity to walk across the icy ceiling arch, then flip back down past the spikes!',
      intentZh: '雙層顛倒拱橋地形，清晰展現重力反轉空間感。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 35 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'gf1', type: 'gravity_flip', x: 8 * 30, y: 16 * 30, w: 60, h: 30 },
        { id: 'gf2', type: 'gravity_flip', x: 28 * 30, y: 5 * 30, w: 60, h: 30 },
        { id: 'hs1', type: 'hidden_spike', x: 19 * 30, y: 5 * 30, w: 30, h: 30, props: { range: 44 } }
      ]
    }));
  }

  // 4-4: Tall Volcano Chimney (34x24) — 24-tile VERTICAL climb racing rising magma + fake countdown + secret ledge!
  {
    const g = buildArena(42, 24, 21);
    for (let i=0;i<6;i++) fillRect(g, 6+4*i, 20-i, i===5?15:4, 1, 1);
    // Give the collapsing lip its own collision, with solid rock beyond it.
    fillRect(g, 18, 17, 2, 1, 0);
    fillRect(g, 1, 18, 3, 1, 1);
    levels.push(makeLevel({
      id: '4-4', chapter: 4, index: 4,
      nameZh: '火山煙囪急攀', nameEn: 'Volcano Chimney',
      hintZh: '倒數歸零也別慌。最後一階先停下，等紅光熄滅再過。',
      hintEn: 'Ignore the countdown. Stop on the summit and cross after the beam fades.',
      intentZh: '假倒數催玩家犯錯，搭配真岩漿、碎裂岩台與左側隱藏彩蛋。',
      width: 42, height: 24,
      tiles: g,
      spawn: { x: 64, y: 19 * 30 },
      exit: { x: 38 * 30, y: 13 * 30 + 12 },
      secretRoom: { x: 36, y: 16 * 30, w: 68, h: 60, reward: 'ch4_secret' },
      traps: [
        pulseGate(34*30,450),
        { id: 'rh1', type: 'rising_hazard', x: 30, y: 23 * 30, w: 1200, h: 120, props: { triggerX: 160, minY: 260, speed: 30 } },
        { id: 'cr1', type: 'crumble_floor', x: 18 * 30, y: 17 * 30, w: 60, h: 30, props: { fallDelay: 0.85 } },
        { id: 'fcd4', type: 'fake_countdown', x: 4 * 30, y: 17 * 30, w: 36, h: 36, props: { triggerX: 140, seconds: 6 } }
      ]
    }));
  }

  // 4-5: Artillery Ridge (40x18) — moon-jump zone + basalt pillars dodging predictive turret
  {
    const g = buildArena(40, 18, 15);
    fillRect(g, 12, 12, 5, 1, 1);
    fillRect(g, 22, 11, 5, 1, 1);
    fillRect(g, 31, 13, 8, 2, 1);
    levels.push(makeLevel({
      id: '4-5', chapter: 4, index: 5,
      nameZh: '火砲山脊', nameEn: 'Artillery Ridge',
      hintZh: '預判砲台會瞄準你的移動方向，開火瞬間急停或反折就能騙過彈道。',
      hintEn: 'The turret leads its shots—pause or tap reverse when it fires to juke every projectile!',
      intentZh: '高地山脊地形與預判火砲心理走位博弈。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 35 * 30, y: 11 * 30 + 12 },
      traps: [
        { id: 'pt1', type: 'predictive_turret', x: 20 * 30, y: 5 * 30, w: 30, h: 30, props: { interval: 1.6, projSpeed: 225 } },
        { id: 'jm1', type: 'jump_mod', x: 6 * 30, y: 9 * 30, w: 140, h: 180, props: { jumpScale: 1.32 } }
        ,{ id: 'hs_45', type: 'hidden_spike', x: 24 * 30, y: 10 * 30, w: 30, h: 30, props: { range: 48 } },
        { id: 'tl_45', type: 'tracking_laser', x: 28 * 30, y: 4 * 30, w: 30, h: 30, props: { range: 250, chargeTime: 0.68, fireTime: 0.32 } }
      ]
    }));
  }

  // 4-6: Twin-Realm Sanctum (40x20) — World shift gem flips gravity & unlocks exit for icy ceiling sprint
  {
    const g = buildArena(40, 20, 17);
    fillRect(g, 8, 16, 3, 1, 1);
    fillRect(g, 11, 15, 5, 1, 1);
    fillRect(g, 11, 5, 21, 1, 1);
    levels.push(makeLevel({
      id: '4-6', chapter: 4, index: 6,
      nameZh: '霜炎聖殿', nameEn: 'Twin-Realm Sanctum',
      hintZh: '碰觸變界寶石會同時解鎖出口並反轉重力，順勢衝上冰頂再翻回地面！',
      hintEn: 'Grabbing the gem unlocks the door and flips gravity—dash along the icy ceiling!',
      intentZh: '以變界寶石串聯目標解鎖與上下空間翻轉。',
      width: 40, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 35 * 30, y: 15 * 30 + 12 },
      traps: [
        jumpWire(21*30,180,180,true),
        { id: 'ws1', type: 'world_shift_item', x: 13 * 30, y: 14 * 30, w: 26, h: 30, props: { flipGravity: true, unlockExit: true } },
        { id: 'gf1', type: 'gravity_flip', x: 29 * 30, y: 6 * 30, w: 60, h: 30 },
        { id: 'ic1', type: 'ice_friction', x: 19 * 30, y: 5 * 30, w: 300, h: 30 }
      ]
    }));
  }

  // 4-7: Crystal Low-Ceiling (42x18) — moon-jump zone under jagged ceiling spikes
  {
    const g = buildArena(42, 18, 15);
    fillRect(g, 10, 5, 22, 1, 4); // low crystal ceiling spikes!
    carvePit(g, 14, 3, 15);
    carvePit(g, 24, 3, 15);
    levels.push(makeLevel({
      id: '4-7', chapter: 4, index: 7,
      nameZh: '水晶低空洞', nameEn: 'Crystal Low-Ceiling',
      hintZh: '綠區大幅強化跳躍力，請輕點跳躍做低空小跳以免撞上頂部冰刺！',
      hintEn: 'Tap jump lightly inside the moon-jump cavern so you clear pits without hitting ceiling crystals!',
      intentZh: '寬幅低空洞窟，專門訓練輕點小跳的可變跳躍高度掌控。',
      width: 42, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 37 * 30, y: 13 * 30 + 12 },
      traps: [
        jumpWire(135,450,165),
        { id: 'jm1', type: 'jump_mod', x: 10 * 30, y: 7 * 30, w: 600, h: 240, props: { jumpScale: 1.52 } }
      ]
    }));
  }

  // 4-8: Ch.4 Finale (44x18) — Frostbite Loop: ice + laser + exit teleports to start!
  {
    const g = buildArena(44, 18, 15);
    carvePit(g, 13, 2, 15);
    carvePit(g, 26, 2, 15);
    levels.push(makeLevel({
      id: '4-8', chapter: 4, index: 8,
      nameZh: '第四章試煉：冰火折返', nameEn: 'Ch.4 Finale: Frostbite Loop',
      hintZh: '觸發最右側的瞬移門後，出口會直接回到起點！滑過冰面與雷射折返進門。',
      hintEn: 'The exit warps back to spawn—slide back past the laser across the ice to win!',
      intentZh: '第四章代表性長橋：冰面慣性、充能雷射與折返瞬移門綜合挑戰。',
      width: 44, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 39 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'ic1', type: 'ice_friction', x: 15 * 30, y: 15 * 30, w: 330, h: 30 },
        { id: 'lb1', type: 'laser_beam', x: 20 * 30, y: 6 * 30, w: 30, h: 270, props: { period: 2.3 } },
        { id: 'es1', type: 'exit_to_start', x: 39 * 30, y: 13 * 30 + 12, w: 36, h: 48, props: { range: 78 } }
        ,{ id: 'fs_48', type: 'falling_spike', x: 31 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  return levels;
}
