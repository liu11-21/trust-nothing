// V3 Redesigned Chapter 5: 混亂維度 (Chaos Dimension) — 8 fresh spatial layouts
function buildChapter5() {
  const levels = [];

  // 5-1: Mirror Grid (40x18) — stepped neon platforms in reverse-control zone
  {
    const g = buildArena(40, 18, 15);
    carvePit(g, 13, 3, 15);
    carvePit(g, 25, 3, 15);
    fillRect(g, 18, 13, 5, 2, 1);
    levels.push(makeLevel({
      id: '5-1', chapter: 5, index: 1,
      nameZh: '鏡像霓虹網', nameEn: 'Mirror Grid',
      hintZh: '紫色區域內左右方向互換，按左才是向右跳！',
      hintEn: 'Inside the purple field, Left and Right swap—steer opposite to clear the gaps!',
      intentZh: '寬幅霓虹階梯場，建立清晰的操作反轉適應曲線。',
      width: 40, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 35 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'rc1', type: 'reverse_controls', x: 10 * 30, y: 6 * 30, w: 580, h: 270 },
        { id: 'hs1', type: 'hidden_spike', x: 20 * 30, y: 12 * 30, w: 30, h: 30, props: { range: 45 } }
        ,{ id: 'fs_51', type: 'falling_spike', x: 30 * 30, y: 2 * 30, w: 26, h: 34, props: { reload: 1.45, range: 52 } }
      ]
    }));
  }

  // 5-2: Inverted Prism (38x20) — elevated prism bridge with camera flip & restore
  {
    const g = buildArena(38, 20, 17);
    carvePit(g, 15, 3, 17);
    fillRect(g, 21, 15, 5, 2, 1);
    levels.push(makeLevel({
      id: '5-2', chapter: 5, index: 2,
      nameZh: '顛倒稜鏡', nameEn: 'Inverted Prism',
      hintZh: '穿過旋轉門畫面將上下翻轉，高台上的偽裝牆壁是彈力整人板，別撞上去彈回坑裡！',
      hintEn: 'The prism flips your viewport upside down—jump cleanly over the disguised pinball bumper wall!',
      intentZh: '雙門進出的視界翻轉體驗，搭配彈射整人牆與視覺安全模式提示。',
      width: 38, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 33 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'cr1', type: 'camera_rotate', x: 10 * 30, y: 14 * 30, w: 60, h: 90, props:{sideExit:true} },
        { id: 'cr2', type: 'camera_rotate', x: 28 * 30, y: 14 * 30, w: 60, h: 90, props:{sideExit:true} },
        { id: 'bw_52', type: 'bumper_wall', x: 21 * 30, y: 13 * 30, w: 30, h: 60, props: { bounceVx: 300, bounceVy: -240 } },
        { id: 'hs_52', type: 'hidden_spike', x: 23 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 48 } }
      ]
    }));
  }

  // 5-3: Chronos Chamber (42x18) — REAL time_warp slow-mo zone weaving through laser & sawblade!
  {
    const g = buildArena(42, 18, 15);
    fillRect(g, 13, 13, 4, 2, 1);
    fillRect(g, 24, 13, 4, 2, 1);
    levels.push(makeLevel({
      id: '5-3', chapter: 5, index: 3,
      nameZh: '時緩聖殿', nameEn: 'Chronos Chamber',
      hintZh: '青色力場會真實放慢時間流速，趁慢動作輕鬆穿越雷射與圓鋸！',
      hintEn: 'The cyan field genuinely slows physics time—weave gracefully past the laser and sawblade!',
      intentZh: '善用真實物理減速的時間扭曲場突破高速機關陣。',
      width: 42, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 37 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'tw1', type: 'time_warp', x: 9 * 30, y: 6 * 30, w: 620, h: 270, props: { timeScale: 0.55 } },
        { id: 'lb1', type: 'laser_beam', x: 19 * 30, y: 6 * 30, w: 30, h: 270, props: { period: 2.2 } },
        { id: 'sb1', type: 'sawblade_track', x: 24 * 30, y: 12 * 30 - 6, w: 36, h: 36, props: { moveX: 160, speed: 120 } },
        { id: 'vt_53', type: 'vortex_tracker', x: 31 * 30, y: 9 * 30, w: 36, h: 36, props: { range: 135, pull: 205, speed: 36, lethalCore: true } }
      ]
    }));
  }

  // 5-4: Micro Duct (38x18) — shrink gate + tight neon ceiling tunnel + regrow gate
  {
    const g = buildArena(38, 18, 15);
    fillRect(g, 14, 1, 11, 12, 1); fillRect(g, 14, 13, 2, 1, 1); fillRect(g, 23, 13, 2, 1, 1); // tight 1-tile entry/exit duct with fair hop room inside!
    levels.push(makeLevel({
      id: '5-4', chapter: 5, index: 4,
      nameZh: '微縮導管', nameEn: 'Micro Duct',
      hintZh: '穿過粉色縮放門縮小身體即可鑽進低矮霓虹導管，記得跳過裡面的矮刺！',
      hintEn: 'Shrink at the pink gate to zip through the tight duct, hopping over the mini spike!',
      intentZh: '以角色體積縮放配合狹窄空間導管構造。',
      width: 38, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 33 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'ss1', type: 'size_shift', x: 9 * 30, y: 13 * 30, w: 36, h: 60, props: { scale: 0.58 } },
        { id: 'ss2', type: 'size_shift', x: 28 * 30, y: 13 * 30, w: 36, h: 60, props: { scale: 1.0 } },
        { id: 'hs1', type: 'hidden_spike', x: 19 * 30, y: 14 * 30 + 16, w: 30, h: 12, props: { range: 44 } }
      ]
    }));
  }

  // 5-5: Shadow Pursuit (44x20) — multi-tier sprint outrunning your own lagging shadow clone!
  {
    const g = buildArena(44, 20, 17);
    fillRect(g, 12, 15, 4, 2, 1);
    fillRect(g, 19, 16, 1, 1, 1);
    fillRect(g, 20, 14, 4, 3, 1);
    fillRect(g, 28, 15, 4, 2, 1);
    levels.push(makeLevel({
      id: '5-5', chapter: 5, index: 5,
      nameZh: '暗影追獵', nameEn: 'Shadow Pursuit',
      hintZh: '你的影子會沿著你剛剛走過的軌跡追殺過來——千萬別猶豫、別回頭！',
      hintEn: 'Your detached shadow replays your exact path—keep sprinting forward and never stop!',
      intentZh: '長距離多層衝刺，放大影子分離追擊的緊迫節奏。',
      width: 44, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 39 * 30, y: 15 * 30 + 12 },
      traps: [
        jumpWire(120,510,150),
        { id: 'sh1', type: 'shadow_split', x: 7 * 30, y: 15 * 30, w: 40, h: 60 },
        { id: 'cr1', type: 'crumble_floor', x: 16 * 30, y: 17 * 30, w: 90, h: 30 }
      ]
    }));
  }

  // 5-6: Echo Corridor (38x18) — clean 160ms input-delay corridor over rhythmic gaps
  {
    const g = buildArena(38, 18, 15);
    carvePit(g, 15, 3, 15);
    carvePit(g, 24, 2, 15);
    levels.push(makeLevel({
      id: '5-6', chapter: 5, index: 6,
      nameZh: '回聲走廊', nameEn: 'Echo Corridor',
      hintZh: '故障藍框內有固定 0.16 秒操作延遲，提前半步按跳就能穩穩飛過缺口！',
      hintEn: 'Press jump half a step early inside the 160ms glitch zone to clear each gap cleanly!',
      intentZh: '清晰預警的可預期輸入延遲教學與實戰走廊。',
      width: 38, height: 18,
      tiles: g,
      spawn: { x: 64, y: 13 * 30 },
      exit: { x: 33 * 30, y: 13 * 30 + 12 },
      traps: [
        { id: 'id1', type: 'input_delay_zone', x: 10 * 30, y: 7 * 30, w: 500, h: 240 }
        ,{ id: 'hs_56', type: 'hidden_spike', x: 20 * 30, y: 14 * 30, w: 30, h: 30, props: { range: 50 } }
      ]
    }));
  }

  // 5-7: Shattered HUD (42x20) — vast void bridged by detached HUD title bar & glitch popups + secret void!
  {
    const g = buildArena(42, 20, 17);
    carvePit(g, 9, 23, 17);
    fillRect(g, 20, 15, 4, 1, 1);
    // Secret high-left platform
    fillRect(g, 2, 9, 5, 1, 1);
    fillRect(g, 8, 12, 3, 1, 1);
    levels.push(makeLevel({
      id: '5-7', chapter: 5, index: 7,
      nameZh: '碎裂介面深淵', nameEn: 'Shattered HUD Void',
      hintZh: '遊戲內的標題欄與錯誤視窗會掉進關卡——當橋踩過去！快到終點時小心「恭喜」文字砸頭。',
      hintEn: 'Use the falling HUD title and glitch popup as bridges—and watch the falling "ALMOST THERE!" text!',
      intentZh: '第四面牆視覺盛宴：介面物件實體化成為過關橋樑與墜落文字驚喜，附帶左上隱藏房。',
      width: 42, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 37 * 30, y: 15 * 30 + 12 },
      secretRoom: { x: 66, y: 7 * 30, w: 68, h: 60, reward: 'ch5_secret' },
      traps: [
        { id: 'ui1', type: 'ui_platform', x: 11 * 30, y: 4 * 30, w: 160, h: 28, props: { triggerX: 120, dropY: 360 } },
        { id: 'fe1', type: 'fake_error_ui', x: 25 * 30, y: 4 * 30, w: 160, h: 48, props: { range: 280, dropY: 340 } },
        { id: 'ft_57', type: 'falling_text', x: 33 * 30, y: 8 * 30, w: 126, h: 28, props: { textZh: '恭喜快到了！', textEn: 'ALMOST THERE!', range: 64 } }
      ]
    }));
  }

  // 5-8: Ch.5 Finale (46x20) — Dimension Rift: reverse controls + falling UI + offscreen-shifting bridge!
  {
    const g = buildArena(46, 20, 17);
    carvePit(g, 11, 24, 17);
    fillRect(g, 18, 15, 5, 1, 1);
    levels.push(makeLevel({
      id: '5-8', chapter: 5, index: 8,
      nameZh: '第五章試煉：維度裂解', nameEn: 'Ch.5 Finale: Dimension Rift',
      hintZh: '結合反轉操作、掉落介面橋與視野外自動浮現的藍色變形塊直衝終點！',
      hintEn: 'Combine reversed steering, falling UI bridges, and the offscreen-shifting cyan block!',
      intentZh: '第五章代表性大關：融合操作反轉、介面實體化與視野外變形機制。',
      width: 46, height: 20,
      tiles: g,
      spawn: { x: 64, y: 15 * 30 },
      exit: { x: 41 * 30, y: 15 * 30 + 12 },
      traps: [
        { id: 'rc1', type: 'reverse_controls', x: 9 * 30, y: 7 * 30, w: 250, h: 270 },
        { id: 'ui1', type: 'ui_platform', x: 12 * 30, y: 4 * 30, w: 130, h: 28, props: { triggerX: 130, dropY: 360 } },
        { id: 'fe1', type: 'fake_error_ui', x: 24 * 30, y: 4 * 30, w: 130, h: 48, props: { range: 260, dropY: 340 } },
        { id: 'os1', type: 'offscreen_shift', x: 31 * 30, y: 18 * 30, w: 110, h: 26, props: { triggerX: 90, moveX: 0, moveY: -90 } }
      ]
    }));
  }

  return levels;
}
