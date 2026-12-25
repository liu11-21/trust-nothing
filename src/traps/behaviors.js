// V2 Deterministic runtime simulation for all 70 trap types, passive zone pre-pass, and event chaining
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function initTrapState(spec) {
  const def = TRAP_MAP[spec.type] || { solid: false, lethal: false };
  const p = spec.props || {};
  return {
    id: spec.id,
    type: spec.type,
    x: spec.x,
    y: spec.y,
    w: spec.w,
    h: spec.h,
    ox: spec.x,
    oy: spec.y,
    ow: spec.w,
    oh: spec.h,
    vx: 0,
    vy: 0,
    solid: p.solid !== undefined ? p.solid : !!def.solid,
    lethal: p.lethal !== undefined ? p.lethal : !!def.lethal,
    active: true,
    visible: spec.type !== 'invisible_platform' && spec.type !== 'chain_spike',
    triggered: false,
    outsmarted: false,
    phase: 0,
    timer: 0,
    delayTimer: -1,
    chained: false,
    angle: 0,
    pathIdx: 0,
    pathDir: 1,
    props: { ...p },
    triggerId: spec.triggerId || null,
    chainTo: spec.chainTo || null,
    delay: spec.delay || 0,
    path: spec.path ? spec.path.map((pt) => ({ ...pt })) : null
  };
}
function triggerTrap(trap, engine) {
  if (trap.delay > 0 && trap.delayTimer < 0 && !trap.triggered) {
    trap.delayTimer = trap.delay;
    return;
  }
  if (!trap.triggered) {
    trap.triggered = true;
    trap.phase = 1;
    trap.timer = 0;
    if (trap.type === 'chain_spike' || trap.type === 'hidden_spike' || trap.type === 'jump_triggered_spike') {
      trap.visible = true;
      trap.lethal = true;
      engine.emitSfx('spike');
    } else if (trap.type === 'crumble_floor') {
      engine.emitSfx('crumble');
    } else if (trap.type === 'rising_hazard') {
      engine.emitSfx('angry');
      if (engine.sound) engine.sound.setTension(true);
    }
  }
}
function fireChain(trap, engine) {
  if (trap.chainTo && !trap.chained) {
    trap.chained = true;
    engine.fireTarget(trap.chainTo);
  }
}

// V2 FIX: Evaluate passive zone modifiers BEFORE computing simDt so time_warp truly affects physics!
function evaluatePassiveZones(engine) {
  const pBox = engine.getPlayerHitbox();
  for (const t of engine.traps) {
    if (!t.active) continue;
    if (t.type === 'time_warp' && rectsOverlap(pBox, t)) {
      engine.frameTimeScale = t.props.timeScale ?? 0.5;
    } else if (t.type === 'reverse_controls' && rectsOverlap(pBox, t)) {
      engine.frameReverseControls = true;
    } else if (t.type === 'jump_mod' && rectsOverlap(pBox, t)) {
      engine.frameJumpScale = t.props.jumpScale ?? 1.45;
    } else if (t.type === 'input_delay_zone' && rectsOverlap(pBox, t)) {
      engine.frameInputDelay = true;
    }
  }
}
function updateTraps(engine, dt, rawInput = {}) {
  const player = engine.player;
  const pBox = engine.getPlayerHitbox();

  for (const t of engine.traps) {
    if (t.delayTimer > 0) {
      t.delayTimer -= dt;
      if (t.delayTimer <= 0) {
        t.delayTimer = -1;
        t.delay = 0;
        triggerTrap(t, engine);
      }
    }
  }

  for (const t of engine.traps) {
    if (!t.active) continue;
    const p = t.props;
    const px = pBox.x + pBox.w * 0.5;
    const py = pBox.y + pBox.h * 0.5;
    const tx = t.x + t.w * 0.5;
    const ty = t.y + t.h * 0.5;
    const dx = px - tx;
    const dy = py - ty;
    const dist = Math.hypot(dx, dy);
    const standingOn =
      pBox.x + pBox.w > t.x + 2 &&
      pBox.x < t.x + t.w - 2 &&
      (engine.gravityDir > 0
        ? Math.abs(pBox.y + pBox.h - t.y) <= 5
        : Math.abs(pBox.y - (t.y + t.h)) <= 5) &&
      player.vy * engine.gravityDir >= -5;

    t.vx = 0;
    t.vy = 0;

    // Narrator: detect outsmarting ANY triggered trap after clearing past it in either direction
    const outsmartPast = px > t.x + t.w + 48 || px < t.x - 48;
    const outsmartType = t.lethal || [
      'disappear_floor', 'crumble_floor', 'flip_platform', 'flee_platform',
      'decoy_danger', 'fake_checkpoint', 'fake_countdown', 'fake_victory',
      'fake_death_screen', 'jump_triggered_spike', 'offscreen_missile'
    ].includes(t.type);
    if (t.triggered && !t.outsmarted && outsmartPast && outsmartType) {
      t.outsmarted = true;
      engine.emitNarrator('trap_outsmarted', { trapType: t.type });
    }

    const wasTriggeredBeforeStep = t.triggered;
    switch (t.type) {
      // === TERRAIN ===
      case 'disappear_floor': {
        const range = p.range ?? 58;
        if (!t.triggered && (standingOn || (Math.abs(dx) < range && Math.abs(dy) < 55))) {
          t.triggered = true;
          t.timer = p.delay ?? 0.03;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.solid = false;
            t.visible = false;
            t.active = false;
          }
        }
        break;
      }

      case 'crumble_floor': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          t.timer = p.fallDelay ?? 0.22;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.vy = 320;
            t.y += t.vy * dt;
            t.solid = false;
            if (t.y > engine.level.height * 30 + 100) t.active = false;
          }
        }
        break;
      }

      case 'flip_platform': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          t.timer = p.flipDelay ?? 0.25;
          engine.emitSfx('switch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.angle = Math.min(Math.PI * 0.5, t.angle + dt * 9);
            if (t.angle > 0.6) t.solid = false;
          }
        }
        break;
      }

      case 'flee_platform': {
        const range = p.range ?? 85;
        if (!t.triggered && dist < range && player.x < t.x + t.w) {
          t.triggered = true;
          engine.emitSfx('spring');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 95);
          const speed = p.speed ?? 260;
          if (Math.abs(targetX - t.x) > 2) {
            t.vx = Math.sign(targetX - t.x) * speed;
            t.x += t.vx * dt;
          } else {
            t.x = targetX;
          }
        }
        break;
      }

      case 'extend_wall': {
        const range = p.range ?? 95;
        if (!t.triggered && range > 0 && Math.abs(dx) < range && Math.abs(dy) < 120) {
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 0);
          const targetY = t.oy + (p.moveY ?? -70);
          const spd = p.speed ?? 320;
          if (Math.abs(targetX - t.x) > 2) {
            t.vx = Math.sign(targetX - t.x) * spd;
            t.x += t.vx * dt;
          }
          if (Math.abs(targetY - t.y) > 2) {
            t.vy = Math.sign(targetY - t.y) * spd;
            t.y += t.vy * dt;
          }
        }
        break;
      }

      case 'closing_walls': {
        const range = p.range ?? 130;
        if (!t.triggered && Math.abs(dx) < range) {
          t.triggered = true;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 65);
          const spd = p.speed ?? 120;
          if (Math.abs(targetX - t.x) > 2) {
            t.vx = Math.sign(targetX - t.x) * spd;
            t.x += t.vx * dt;
          }
        }
        break;
      }

      case 'invisible_platform': {
        const near =
          pBox.x + pBox.w > t.x - 4 &&
          pBox.x < t.x + t.w + 4 &&
          pBox.y + pBox.h > t.y - 4 &&
          pBox.y < t.y + t.h + 4;
        if (near) {
          t.visible = true;
          t.triggered = true;
          fireChain(t, engine);
        }
        break;
      }

      case 'betray_floor': {
        if (standingOn && t.phase === 0) {
          t.phase = 1;
        } else if (!standingOn && t.phase === 1 && Math.abs(dx) > t.w * 0.7) {
          t.phase = 2;
          t.lethal = true;
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        break;
      }

      case 'rotating_section': {
        if (!t.triggered && (standingOn || dist < (p.range ?? 80))) {
          t.triggered = true;
          engine.emitSfx('switch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          t.angle = Math.sin(t.timer * 3.2) * (Math.PI * 0.5);
          t.solid = Math.abs(t.angle) < 0.7;
        }
        break;
      }

      case 'drop_ceiling': {
        const range = p.range ?? 85;
        if (!t.triggered && Math.abs(dx) < range && py > ty) {
          t.triggered = true;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const dropDist = p.dropDist ?? 130;
          if (t.y < t.oy + dropDist) {
            t.vy = p.speed ?? 380;
            t.y = Math.min(t.oy + dropDist, t.y + t.vy * dt);
          }
        }
        break;
      }

      case 'fake_solid': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        break;
      }

      case 'elevator_trap': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          engine.emitSfx('switch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetY = t.oy + (p.moveY ?? -150);
          const spd = p.speed ?? 240;
          if (Math.abs(targetY - t.y) > 2) {
            t.vy = Math.sign(targetY - t.y) * spd;
            t.y += t.vy * dt;
          } else {
            t.y = targetY;
          }
        }
        break;
      }

      case 'offscreen_shift': {
        // V2: Shifts into bridge position when player scrolls/looks away or reaches trigger zone
        const visW = 960 / (engine.cameraZoom || 1.55);
        const inView = t.x + t.w > engine.cameraX && t.x < engine.cameraX + visW;
        if (!inView && !t.triggered && player.x > (p.triggerX ?? 120)) {
          t.triggered = true;
          t.x = t.ox + (p.moveX ?? 0);
          t.y = t.oy + (p.moveY ?? -60);
          fireChain(t, engine);
        }
        break;
      }

      // === ATTACK ===
      case 'hidden_spike': {
        const range = p.range ?? 56;
        if (!t.triggered) {
          t.lethal = false;
          t.visible = false;
          if (Math.abs(dx) < range && Math.abs(dy) < 60) {
            t.triggered = true;
            t.visible = true;
            t.lethal = true;
            engine.emitSfx('spike');
            fireChain(t, engine);
          }
        }
        break;
      }

      case 'jump_triggered_spike': {
        // V2: Completely harmless while walking; snaps lethal when player presses Jump nearby!
        const range = p.range ?? 130;
        if (!t.triggered) {
          t.lethal = false;
          t.visible = true;
          if (rawInput.jumpPressed && Math.abs(dx) < range && Math.abs(dy) < 120) {
            t.triggered = true;
            t.lethal = true;
            engine.emitSfx('spike');
            fireChain(t, engine);
          }
        }
        break;
      }

      case 'weaponized_trap': {
        // V2: Hazard orb that chases horizontally when baited and smashes target barrier ID!
        const range = p.range ?? 140;
        if (!t.triggered && Math.abs(dx) < range && Math.abs(dy) < 90) {
          t.triggered = true;
          engine.emitSfx('angry');
        }
        if (t.triggered) {
          t.vx = p.vx ?? 220;
          t.x += t.vx * dt;
          if (p.breakId) {
            const wall = engine.traps.find((w) => w.id === p.breakId && w.active);
            if (wall && rectsOverlap(t, wall)) {
              wall.active = false;
              wall.solid = false;
              wall.visible = false;
              t.active = false;
              t.visible = false;
              engine.triggerHitstop(0.05);
              engine.shakeTimer = 0.25;
              engine.shakeMag = 8;
              engine.emitSfx('crumble');
              engine.spawnParticles(wall.x + wall.w / 2, wall.y + wall.h / 2, '#fb923c', 22);
              engine.showBanner(engine.lang === 'zh-TW' ? '反殺成功！障礙已被炸開！' : 'Barrier Smashed!');
              fireChain(t, engine);
            }
          }
          if (t.x < -80 || t.x > engine.level.width * 30 + 80) t.active = false;
        }
        break;
      }

      case 'homing_spike': {
        const range = p.range ?? 190;
        if (!t.triggered && dist < range) {
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          const spd = p.speed ?? 125;
          if (t.timer < (p.duration ?? 2.6)) {
            const len = Math.max(1, dist);
            t.vx = (dx / len) * spd;
            t.vy = (dy / len) * spd;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
          } else {
            t.active = false;
          }
        }
        break;
      }

      case 'offscreen_missile': {
        const trigX = p.triggerX ?? (t.ox - 240);
        if (!t.triggered && player.x > trigX) {
          t.triggered = true;
          t.timer = p.telegraph ?? 0.35;
          engine.emitSfx('laser');
          fireChain(t, engine);
        }
        if (t.triggered) {
          if (t.timer > 0) {
            t.timer -= dt;
          } else {
            t.vx = p.vx ?? -420;
            t.vy = p.vy ?? 0;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            if (t.x < -120 || t.x > engine.level.width * 30 + 120) t.active = false;
          }
        }
        break;
      }

      case 'predictive_turret': {
        t.timer += dt;
        const interval = p.interval ?? 1.6;
        if (t.timer >= interval && dist < 380) {
          t.timer = 0;
          const leadTime = 0.28;
          const aimX = px + player.vx * leadTime - tx;
          const aimY = py + player.vy * leadTime - ty;
          const len = Math.max(1, Math.hypot(aimX, aimY));
          const spd = p.projSpeed ?? 260;
          engine.spawnProjectile({
            x: tx - 6, y: ty - 6, w: 12, h: 12,
            vx: (aimX / len) * spd, vy: (aimY / len) * spd,
            color: '#ff5722', life: 2.5
          });
          engine.emitSfx('spike');
        }
        break;
      }

      case 'zombie_trap': {
        if (!t.triggered) {
          t.lethal = false;
          if (px > tx + 4 && Math.abs(dx) < 60 && Math.abs(dy) < 70) {
            t.triggered = true;
            t.lethal = true;
            engine.emitSfx('spike');
            fireChain(t, engine);
          }
        }
        break;
      }

      case 'chain_spike': {
        if (!t.triggered) {
          t.lethal = false;
          t.visible = false;
        } else {
          t.visible = true;
          t.lethal = true;
        }
        break;
      }

      case 'falling_spike': {
        const range = p.range ?? 56;
        if (!t.triggered && Math.abs(dx) < range && py > ty && py - ty < 260) {
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.vy = Math.min(620, (t.vy || 250) + 1650 * dt);
          t.y += t.vy * dt;
          if (t.y > engine.level.height * 30 + 60) t.active = false;
        }
        break;
      }

      case 'sawblade_track': {
        t.angle += dt * (t.triggered ? 14 : 7);
        const pts = t.path && t.path.length >= 2
          ? t.path
          : [{ x: t.ox, y: t.oy }, { x: t.ox + (p.moveX ?? 120), y: t.oy + (p.moveY ?? 0) }];
        const nextIdx = t.pathIdx + t.pathDir;
        const target = pts[Math.max(0, Math.min(pts.length - 1, nextIdx))];
        const spd = (p.speed ?? 145) * (t.triggered ? 1.9 : 1.15);
        const sdx = target.x - t.x;
        const sdy = target.y - t.y;
        const d = Math.hypot(sdx, sdy);
        if (d < 4) {
          t.pathIdx = nextIdx;
          if (t.pathIdx >= pts.length - 1) t.pathDir = -1;
          else if (t.pathIdx <= 0) t.pathDir = 1;
        } else {
          t.x += (sdx / d) * spd * dt;
          t.y += (sdy / d) * spd * dt;
        }
        break;
      }

      case 'laser_beam': {
        t.timer += dt;
        const period = p.period ?? 2.4;
        const phase = t.timer % period;
        t.phase = phase < 1.2 ? 0 : phase < 1.65 ? 1 : 2;
        t.lethal = t.phase === 2;
        break;
      }

      case 'spring_launch_trap': {
        if (rectsOverlap(pBox, t)) {
          player.vy = (p.launchVy ?? -580) * engine.gravityDir;
          player.vx += p.launchVx ?? 0;
          player.onGround = false;
          player.airJumpsLeft = 1;
          t.timer = 0.25;
          engine.emitSfx('spring');
          fireChain(t, engine);
        }
        if (t.timer > 0) t.timer -= dt;
        break;
      }

      case 'bouncing_orb': {
        if (!t.triggered) {
          t.triggered = true;
          t.props._vx = p.vx ?? 150;
          t.props._vy = p.vy ?? -150;
        }
        t.x += t.props._vx * dt;
        if (engine.isSolidAt(t.x, t.y, t.w, t.h)) {
          t.x -= t.props._vx * dt;
          t.props._vx *= -1;
        }
        t.y += t.props._vy * dt;
        if (engine.isSolidAt(t.x, t.y, t.w, t.h)) {
          t.y -= t.props._vy * dt;
          t.props._vy *= -1;
        }
        break;
      }

      case 'rising_hazard': {
        if (!t.triggered && player.x > (p.triggerX ?? 180)) {
          t.triggered = true;
          engine.emitSfx('angry');
          if (engine.sound) engine.sound.setTension(true);
        }
        if (t.triggered) {
          const minY = p.minY ?? 180;
          const spd = p.speed ?? 38;
          if (t.y > minY) t.y -= spd * dt;
        }
        break;
      }

      // === PSYCHOLOGICAL ===
      case 'lying_sign':
      case 'fake_spike':
      case 'secret_wall':
      case 'safe_looking_trap':
        break;

      case 'fake_countdown': {
        // V2: Psychological pressure timer — ticks down dramatically to 0 and does NOTHING!
        if (!t.triggered && player.x > (p.triggerX ?? 120)) {
          t.triggered = true;
          t.timer = p.seconds ?? 5.0;
          t.props._lastSec = Math.ceil(t.timer);
          if (engine.sound) engine.sound.setTension(true);
        }
        if (t.triggered && t.timer > 0) {
          t.timer = Math.max(0, t.timer - dt);
          engine.fakeCountdownVal = t.timer;
          const curSec = Math.ceil(t.timer);
          if (curSec < t.props._lastSec && curSec > 0) {
            t.props._lastSec = curSec;
            engine.emitSfx('countdown');
          }
          if (t.timer === 0) {
            if (engine.sound) engine.sound.setTension(false);
            engine.showBanner(engine.lang === 'zh-TW' ? '0.0s — 什麼也沒發生！你被騙了！' : '0.0s — Nothing happened! Pure bluff!');
          }
        }
        break;
      }

      case 'memory_corpse_trap': {
        // V2: Adapts based on player's previous death coordinates in this level!
        if (!t.triggered && engine.lastDeathPos) {
          t.triggered = true;
          t.x = Math.max(60, Math.min(engine.level.width * 30 - 120, engine.lastDeathPos.x - t.w * 0.5));
          t.y = Math.max(90, Math.min(engine.level.height * 30 - 90, engine.lastDeathPos.y + 18));
        }
        break;
      }

      case 'patience_gate': {
        const stillReq = p.waitSec ?? 1.8;
        if (Math.abs(player.vx) < 8 && Math.abs(player.vy) < 8 && player.onGround) {
          t.timer += dt;
          if (t.timer >= stillReq) {
            t.solid = false;
            t.visible = false;
            t.triggered = true;
            engine.emitSfx('switch');
            if (engine.onPatienceGate) engine.onPatienceGate();
            fireChain(t, engine);
          }
        } else if (!t.triggered) {
          t.timer = Math.max(0, t.timer - dt * 1.5);
        }
        break;
      }

      case 'reverse_progress': {
        if (rectsOverlap(pBox, t)) {
          player.x = p.destX ?? engine.level.exit.x - 40;
          player.y = p.destY ?? engine.level.exit.y;
          player.vx = 0;
          player.vy = 0;
          engine.emitSfx('secret');
          fireChain(t, engine);
        }
        break;
      }

      case 'bait_switch': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          engine.emitSfx('switch');
          fireChain(t, engine);
          if (p.unlockExit) engine.exitLocked = false;
          if (p.removeId) {
            const target = engine.traps.find((x) => x.id === p.removeId);
            if (target) {
              target.active = false;
              target.solid = false;
              target.visible = false;
            }
          }
        }
        break;
      }

      case 'pattern_breaker': {
        if (!t.triggered && (standingOn || dist < 60)) {
          t.triggered = true;
          if (p.breakMode === 'vanish') {
            t.solid = false;
            t.visible = false;
          } else {
            t.lethal = true;
          }
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_checkpoint': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          engine.emitSfx('angry');
          fireChain(t, engine);
          if (p.explode) {
            t.lethal = true;
            t.timer = 0.25;
          }
        }
        if (t.triggered && t.timer > 0) {
          t.timer -= dt;
          if (t.timer <= 0) t.lethal = false;
        }
        break;
      }

      case 'decoy_danger': {
        const range = p.range ?? 150;
        if (!t.triggered && Math.abs(dx) < range) {
          t.triggered = true;
          engine.emitSfx('spike');
        }
        if (t.triggered) {
          const stopX = t.ox + (p.moveX ?? -90);
          if (Math.abs(stopX - t.x) > 3) {
            t.x += Math.sign(stopX - t.x) * 340 * dt;
          }
        }
        break;
      }

      // === ITEMS ===
      case 'attack_coin': {
        if (!t.triggered && dist < (p.range ?? 110)) {
          t.triggered = true;
          engine.emitSfx('angry');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          if (t.timer < (p.duration ?? 1.5)) {
            const len = Math.max(1, dist);
            const spd = p.speed ?? 195;
            t.x += (dx / len) * spd * dt;
            t.y += (dy / len) * spd * dt;
          } else {
            t.active = false;
          }
        }
        break;
      }

      case 'trap_crate': {
        const hitFromBelow =
          pBox.x + pBox.w > t.x + 2 &&
          pBox.x < t.x + t.w - 2 &&
          (engine.gravityDir > 0
            ? Math.abs(pBox.y - (t.y + t.h)) < 6 && player.vy < 0
            : Math.abs(pBox.y + pBox.h - t.y) < 6 && player.vy > 0);
        if (!t.triggered && hitFromBelow) {
          t.triggered = true;
          engine.emitSfx('angry');
          engine.spawnProjectile({
            x: t.x + 5, y: t.y - 24, w: 20, h: 20,
            vx: 0, vy: 220, color: '#ef5350', life: 2.0
          });
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_key': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.emitSfx('crumble');
          engine.showBanner(engine.lang === 'zh-TW' ? '假鑰匙碎裂了！' : 'Fake Key Shattered!');
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_invincible': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.fakeInvincibleTimer = 2.2;
          engine.emitSfx('coin');
          engine.showBanner(engine.lang === 'zh-TW' ? '★ 假無敵模式啟動！' : '★ FAKE INVINCIBLE!');
          fireChain(t, engine);
        }
        break;
      }

      case 'flee_item': {
        if (rectsOverlap(pBox, t)) {
          t.active = false;
          t.visible = false;
          engine.exitLocked = false;
          engine.emitSfx('coin');
          fireChain(t, engine);
        } else if (dist < 75 && t.phase < (p.maxHops ?? 2)) {
          t.phase++;
          t.x += p.hopX ?? 80;
          engine.emitSfx('spring');
        }
        break;
      }

      case 'world_shift_item': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.emitSfx('gravity');
          if (p.flipGravity) engine.gravityDir *= -1;
          if (p.unlockExit) engine.exitLocked = false;
          fireChain(t, engine);
        }
        break;
      }

      case 'cursed_coin': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.jumpScale = p.jumpScale ?? 0.65;
          engine.emitSfx('angry');
          engine.showBanner(engine.lang === 'zh-TW' ? '詛咒：跳躍變沉重！' : 'Cursed: Heavy Jump!');
        }
        break;
      }

      case 'bomb_apple': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.timer = 0.7;
          engine.emitSfx('switch');
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            if (dist < 64) engine.killPlayer('projectile');
            t.active = false;
            t.visible = false;
            engine.emitSfx('crumble');
          }
        }
        break;
      }

      case 'magnet_coin': {
        if (dist < (p.range ?? 130)) {
          const len = Math.max(1, dist);
          player.vx -= (dx / len) * (p.pull ?? 380) * dt;
        }
        if (rectsOverlap(pBox, t)) {
          t.active = false;
          t.visible = false;
          engine.emitSfx('coin');
        }
        break;
      }

      case 'true_key': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.exitLocked = false;
          engine.emitSfx('coin');
          fireChain(t, engine);
        }
        break;
      }

      // === PHYSICS & CONTROL ===
      case 'reverse_controls':
      case 'jump_mod':
      case 'time_warp':
      case 'input_delay_zone':
        // Handled in evaluatePassiveZones() before simDt!
        break;

      case 'gravity_flip': {
        if (rectsOverlap(pBox, t)) {
          if (t.timer <= 0) {
            engine.gravityDir *= -1;
            player.vy = 0;
            t.timer = 0.6;
            engine.emitSfx('gravity');
            fireChain(t, engine);
          }
        }
        if (t.timer > 0) t.timer -= dt;
        break;
      }

      case 'ice_friction': {
        if (standingOn) engine.frameFrictionMode = 'ice';
        break;
      }

      case 'sticky_mud': {
        if (standingOn) engine.frameFrictionMode = 'mud';
        break;
      }

      case 'size_shift': {
        if (rectsOverlap(pBox, t) && t.timer <= 0) {
          engine.playerScale = p.scale ?? (engine.playerScale > 0.8 ? 0.6 : 1.0);
          t.timer = 0.7;
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        if (t.timer > 0) t.timer -= dt;
        break;
      }

      case 'camera_rotate': {
        if (rectsOverlap(pBox, t) && t.timer <= 0) {
          engine.cameraFlipped = !engine.cameraFlipped;
          t.timer = 0.8;
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        if (t.timer > 0) t.timer -= dt;
        break;
      }

      case 'shadow_split': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          engine.shadowActive = true;
          engine.shadowHistory = [];
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        break;
      }

      // === GOAL & 4TH-WALL / UI ===
      case 'flee_exit': {
        if (!t.triggered && dist < (p.range ?? 80)) {
          t.triggered = true;
          engine.exitPos.x = p.destX ?? engine.level.spawn.x + 120;
          engine.exitPos.y = p.destY ?? engine.level.exit.y;
          engine.emitSfx('spring');
          engine.showBanner(engine.lang === 'zh-TW' ? '出口長腳跑了！' : 'The Exit Ran Away!');
          fireChain(t, engine);
        }
        break;
      }

      case 'multi_fake_exit': {
        // V2: Relocates through multiple waypoints before settling!
        const stops = p.stops || [{ x: 18 * 30, y: engine.level.exit.y }, { x: 6 * 30, y: engine.level.exit.y }];
        if (t.phase < stops.length && Math.hypot(px - (engine.exitPos.x + 18), py - (engine.exitPos.y + 24)) < (p.range ?? 78)) {
          const next = stops[t.phase];
          t.phase++;
          engine.exitPos.x = next.x;
          engine.exitPos.y = next.y;
          engine.emitSfx('spring');
          engine.showBanner(
            engine.lang === 'zh-TW'
              ? `出口又逃跑了！(${t.phase}/${stops.length})`
              : `Exit fled again! (${t.phase}/${stops.length})`
          );
          if (t.phase === stops.length) fireChain(t, engine);
        }
        break;
      }

      case 'trap_exit':
        break;

      case 'fake_exit': {
        if (rectsOverlap(pBox, t)) {
          player.x = engine.level.spawn.x;
          player.y = engine.level.spawn.y;
          player.vx = 0;
          player.vy = 0;
          engine.emitSfx('fake_clear');
          engine.showBanner(engine.lang === 'zh-TW' ? '那是假出口！' : 'That Was a Fake Exit!');
          fireChain(t, engine);
        }
        break;
      }

      case 'last_second_trap': {
        if (!t.triggered && dist < (p.range ?? 95)) {
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        break;
      }

      case 'exit_to_start': {
        if (!t.triggered && dist < (p.range ?? 75)) {
          t.triggered = true;
          engine.exitPos.x = engine.level.spawn.x;
          engine.exitPos.y = engine.level.exit.y;
          engine.emitSfx('glitch');
          engine.showBanner(engine.lang === 'zh-TW' ? '出口瞬移回起點了！' : 'Exit Teleported to Start!');
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_victory': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          engine.fakeVictoryTotal = 2.6;
          engine.fakeVictoryTimer = 2.6;
          engine.emitSfx('fake_clear');
          fireChain(t, engine);
        }
        break;
      }

      case 'true_level_start': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          t.visible = false;
          t.active = false;
          engine.emitSfx('glitch');
          engine.showBanner(engine.lang === 'zh-TW' ? '這才是真正的關卡開始！' : 'NOW the Real Level Begins!');
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_death_screen': {
        if (!t.triggered && rectsOverlap(pBox, t)) {
          t.triggered = true;
          engine.fakeDeathTotal = 2.6;
          engine.fakeDeathTimer = 2.6;
          if (engine.sound) engine.sound.cutMusicBrief(1500);
          engine.emitSfx('death');
          fireChain(t, engine);
        }
        break;
      }

      case 'fake_error_ui': {
        if (!t.triggered && Math.abs(dx) < (p.range ?? 130)) {
          t.triggered = true;
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetY = t.oy + (p.dropY ?? 140);
          if (t.y < targetY) {
            t.vy = 280;
            t.y = Math.min(targetY, t.y + t.vy * dt);
          }
        }
        break;
      }

      case 'ui_platform': {
        if (!t.triggered && (player.x > (p.triggerX ?? 200) || dist < 160)) {
          t.triggered = true;
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetY = t.oy + (p.dropY ?? 220);
          if (t.y < targetY) {
            t.vy = 260;
            t.y = Math.min(targetY, t.y + t.vy * dt);
          }
        }
        break;
      }
    }

    if (!wasTriggeredBeforeStep && t.triggered && !engine._applyingRemoteTrap && engine.onTrapTrigger) {
      engine.onTrapTrigger(t.id, t.type);
    }
  }
}
