// V3.5 Deterministic runtime simulation for all 80 trap types, range-tracking helpers, passive zone pre-pass, and event chaining
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function moveToward(cur, target, maxStep) {
  const delta = target - cur;
  if (Math.abs(delta) <= maxStep) return target;
  return cur + Math.sign(delta) * maxStep;
}
function normalizeAngleDiff(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function raycastTiles(engine, x1, y1, dirX, dirY, maxDist) {
  const step = 8;
  const maxSteps = Math.ceil(maxDist / step);
  for (let i = 1; i <= maxSteps; i++) {
    const d = Math.min(maxDist, i * step);
    const rx = x1 + dirX * d;
    const ry = y1 + dirY * d;
    const tx = Math.floor(rx / TILE_SIZE);
    const ty = Math.floor(ry / TILE_SIZE);
    if (engine.isTileSolid(tx, ty)) {
      return { x: rx, y: ry, dist: d, hitSolid: true };
    }
  }
  return { x: x1 + dirX * maxDist, y: y1 + dirY * maxDist, dist: maxDist, hitSolid: false };
}
function segmentIntersectsRect(x1, y1, x2, y2, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const checks = [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1]
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}
function initTrapState(spec) {
  const def = TRAP_MAP[spec.type] || { solid: false, lethal: false };
  const p = spec.props || {};
  const propOnly=spec.type==='scare_pop'||spec.type==='trick_relay';
  const bait=!!p.baitWindow&&['drop_ceiling','falling_spike','offscreen_missile'].includes(spec.type);
  const router=spec.type==='trick_relay'&&RELAY_ACTIONS.some(k=>spec[k]||p[k]);
  const counter=spec.onRetryCounter||p.onRetryCounter;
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
    solid: !propOnly&&!bait && (p.solid !== undefined ? p.solid : !!def.solid),
    lethal: !propOnly&&!bait&&spec.type!=='chain_spike' && (p.lethal !== undefined ? p.lethal : !!def.lethal),
    active: true,
    visible: !bait&&!['invisible_platform','chain_spike','hidden_spike'].includes(spec.type),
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
    chainTo: spec.type==='scare_pop'?null:spec.chainTo || null,
    chain:spec.type==='scare_pop'?[]:dominoEdges(spec.chain),
    router,bait,
    routes:router?Object.fromEntries(RELAY_ACTIONS.map(k=>[k,spec[k]??p[k]])):null,
    onRetryCounter:spec.type!=='scare_pop'&&counter?(counter===true?{}:counter):null,
    delay: spec.delay || 0,
    path: spec.path ? spec.path.map((pt) => ({ ...pt })) : null
  };
}
// Only traps whose remote transition is complete are shared. Setting the
// "triggered" bit on a local puzzle can otherwise leave its solid gate shut.
const CUP_HAZARDS=new Set(['hidden_spike','jump_triggered_spike','chain_spike','falling_spike',
  'offscreen_missile','falling_text','fake_countdown','fake_victory','rebel_sign','mimic_cloud']);
function triggerTrap(trap, engine) {
  if(trap.delayTimer>0)return;
  if (trap.delay > 0 && trap.delayTimer < 0 && !trap.triggered) {
    trap.delayTimer = trap.delay;
    return;
  }
  if (!trap.triggered) {
    trap.triggered = true;
    trap.phase = 1;
    trap.timer = 0;
    if(trap.type==='scare_pop'){
      trap.timer=.74;
      trap.props._startX=engine.player.x;
      trap.props._side=trap.x+trap.w/2<engine.player.x+10?-1:1;
      trap.props._jump=false;
      if((engine.scareQuiet>0&&!trap.props.doubleAct)||engine.narrator?.settings?.scares===false){
        trap.phase=2;trap.timer=0;
      }else{
        engine.scareQuiet=1.6;
        engine.scareCount++;
        if(!engine.narrator?.settings?.reduceMotion && !engine.narrator?.settings?.antiFlash)engine.emitSfx('boo');
      }
    }else if(trap.type==='trick_relay'){
      trap.timer=trap.props.instant&&!trap.router?0:Math.max(.25,Math.min(4,Number(trap.props.fuse)||.55));
      trap.startX=engine.player.x;trap.hesitation=0;
      if(!trap.props.silent)engine.emitSfx('relay');
    }else if (trap.type === 'chain_spike' || trap.type === 'hidden_spike' || trap.type === 'jump_triggered_spike') {
      trap.visible = true;
      trap.lethal = true;
      trap.timer = trap.props.retract || 0;
      engine.emitSfx('spike');
    } else if (trap.type === 'offscreen_missile' && trap.props.reload) {
      trap.timer = trap.props.telegraph ?? 0.24;
      engine.emitSfx('laser');
    } else if (trap.type === 'crumble_floor') {
      trap.timer = trap.props.fallDelay ?? 0.16;
      engine.emitSfx('crumble');
    } else if (trap.type === 'flip_platform') {
      trap.timer = trap.props.flipDelay ?? 0.16;
      engine.emitSfx('switch');
    } else if (trap.type === 'rising_hazard') {
      engine.emitSfx('angry');
      if (engine.sound) engine.sound.setTension(true);
    } else if (trap.type === 'falling_text') {
      trap.timer = trap.props.rattleTime ?? 0.09;
      engine.emitSfx('crumble');
    } else if (trap.type === 'launch_floor') {
      trap.timer = trap.props.igniteDelay ?? 0.07;
      engine.emitSfx('switch');
    } else if (trap.type === 'mimic_cloud') {
      trap.timer = trap.props.telegraph ?? 0.11;
      engine.emitSfx('angry');
    } else if (trap.type === 'rebel_sign') {
      trap.timer = 0.11;
      trap.props._dir = (engine.player.x >= trap.x) ? 1 : -1;
      engine.emitSfx('angry');
    }
  }
}
function fireChain(trap,engine,override){
  if(trap.chained||trap.type==='scare_pop')return;
  const edges=override!==undefined?dominoEdges(override):
    trap.chain?.length?trap.chain:dominoEdges(trap.chainTo);
  if(!edges.length)return;
  trap.chained=true;
  for(const e of edges){
    if(e.target===trap.id)continue;
    if(!e.delay)dispatchDomino(engine,e.target);
    else engine.dominoQueue.push({target:e.target,due:engine.dominoTime+e.delay});
  }
  if(engine.dominoQueue.length>1)engine.dominoQueue.sort((a,b)=>a.due-b.due);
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
  tickDomino(engine,dt);
  engine.scareQuiet=Math.max(0,engine.scareQuiet-dt);
  const player = engine.player;
  const pBox = engine.getPlayerHitbox();

  for (const t of engine.traps) {
    if(t.counterReady)retryCounter(engine,t,rawInput);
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
    // Rearm the original instance, never append traps or use wall-clock timers.
    if (t.props._reload > 0) {
      if(t.props.ambush&&t.type==='falling_spike'&&Math.abs(player.x+10-t.ox-t.w/2)<62)continue;
      t.props._reload = Math.max(0,t.props._reload-dt);
      if (t.props._reload > 0) continue;
      Object.assign(t,{active:true,triggered:false,x:t.ox,y:t.oy,vx:0,vy:0,timer:0,phase:0});
      delete t.props._vy;
    }
    if (!t.active || t.delayTimer>0) continue;
    const p = t.props;
    const px = pBox.x + pBox.w * 0.5;
    const py = pBox.y + pBox.h * 0.5;
    const tx = t.x + t.w * 0.5;
    const ty = t.y + t.h * 0.5;
    const dx = px - tx;
    const dy = py - ty;
    const leadDx = (sec) => px + player.vx * sec - tx;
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
      'fake_death_screen', 'jump_triggered_spike', 'offscreen_missile', 'proximity_seeker', 'tracking_laser', 'radar_spike_zone', 'vortex_tracker',
      'falling_text', 'launch_floor', 'mimic_cloud', 'conveyor_betray', 'bumper_wall', 'rebel_sign'
    ].includes(t.type);
    if (t.triggered && !t.outsmarted && outsmartPast && outsmartType) {
      t.outsmarted = true;
      engine.emitNarrator('trap_outsmarted', { trapType: t.type });
    }

    const wasTriggeredBeforeStep = t.triggered;
    if(t.bait){tickBait(t,engine,dt);continue;}
    switch (t.type) {
      case 'scare_pop': {
        // A terminal effect. It cannot alter the player, terrain or another trap.
        if(!t.triggered&&!p.linkOnly&&Math.abs(dx)<(p.range??85)&&Math.abs(dy)<165)triggerTrap(t,engine);
        if(t.phase===1){
          t.timer=Math.max(0,t.timer-dt);
          if(rawInput.jumpPressed)p._jump=true;
          if(!t.timer){
            t.phase=2;
            engine.emitNarrator(p._jump?'boo_jump':Math.abs(player.x-p._startX)>65?'boo_run':'boo_calm');
          }
        }else if(t.phase===2&&!p.linkOnly&&Math.abs(dx)>(p.range??85)+90&&engine.scareQuiet<=0){
          t.triggered=false;t.phase=0;
        }
        break;
      }
      case 'trick_relay': {
        if(!t.triggered&&!p.linkOnly&&rectsOverlap(pBox,t))triggerTrap(t,engine);
        if(t.phase===1){
          const response=relayDecision(t,engine,rawInput,dt);
          if(response){
            t.reaction=response;t.phase=2;t.timer=0;
            fireChain(t,engine,t.routes[response]??(response==='onJump'?p.jumpTo:undefined));
            break;
          }
          if(p.jumpTo && rawInput.jumpPressed)p._jumped=true;
          t.timer-=dt;
          if(t.timer<=0){
            t.phase=2;t.timer=0;
            if(p._jumped)t.chainTo=p.jumpTo;
            fireChain(t,engine);
          }
        }
        break;
      }
      // === TERRAIN ===
      case 'disappear_floor': {
        const range = p.range ?? 58;
        if (!t.triggered && (standingOn || (!p.ambush&&(Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.08)) < range)) && Math.abs(dy) < 55))) {
          t.triggered = true;
          t.timer = p.delay ?? 0;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, '#cbd5e1', 10);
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
          t.timer = p.fallDelay ?? 0.16;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer > 0) {
            if (Math.random() < 0.35) {
              engine.spawnParticles(t.x + Math.random() * t.w, t.y + t.h - 2, '#a8a29e', 1);
            }
          } else {
            if (!p._dropped) {
              p._dropped = true;
              engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, '#d6d3d1', 10);
            }
            p._vy = Math.min(760, (p._vy || 380) + 2000 * dt);
            t.vy = p._vy;
            t.y += t.vy * dt;
            t.solid = false;
            if (t.y > engine.level.height * TILE_SIZE + 100) {
              if (p.restore) {
                Object.assign(t,{y:t.oy,vy:0,solid:true,triggered:false,timer:0});
                delete p._vy;
                delete p._dropped;
              } else t.active = false;
            }
          }
        }
        break;
      }

      case 'flip_platform': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          t.timer = p.flipDelay ?? 0.16;
          engine.emitSfx('switch');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.angle = Math.min(Math.PI * 0.5, t.angle + dt * 13);
            if (t.angle > 0.6) t.solid = false;
          }
        }
        break;
      }

      case 'flee_platform': {
        const range = p.range ?? 85;
        if (!t.triggered && (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.10)) < range)) && Math.abs(dy) < 75) {
          t.triggered = true;
          engine.emitSfx('spring');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 95);
          const speed = p.speed ?? 330;
          const nextX = moveToward(t.x, targetX, speed * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.x = nextX;
          if (Math.abs(t.vx) > 20 && Math.random() < 0.3) {
            engine.spawnParticles(t.vx > 0 ? t.x : t.x + t.w, t.y + t.h * 0.5, '#7dd3fc', 1);
          }
        }
        break;
      }

      case 'extend_wall': {
        const range = p.range ?? 95;
        if (!t.triggered && range > 0 && (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.10)) < range)) && Math.abs(dy) < 120) {
          t.triggered = true;
          engine.emitSfx('spike');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 0);
          const targetY = t.oy + (p.moveY ?? -70);
          const spd = p.speed ?? 440;
          const nextX = moveToward(t.x, targetX, spd * dt);
          const nextY = moveToward(t.y, targetY, spd * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.vy = dt > 0 ? (nextY - t.y) / dt : 0;
          t.x = nextX;
          t.y = nextY;
        }
        break;
      }

      case 'closing_walls': {
        const range = p.range ?? 130;
        t.lethal = false;
        if (!t.triggered && Math.abs(dx) < range) {
          t.triggered = true;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const targetX = t.ox + (p.moveX ?? 65);
          const spd = p.speed ?? 175;
          const nextX = moveToward(t.x, targetX, spd * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.x = nextX;
          if (Math.abs(t.vx) > 10 && Math.random() < 0.25) {
            engine.spawnParticles(t.vx > 0 ? t.x : t.x + t.w, t.y + t.h - 4, '#94a3b8', 1);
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
        if (!t.triggered && (p.ambush?Math.abs(dx)<Math.min(range,t.w*.26):(Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.12)) < range))) && py > ty) {
          t.triggered = true;
          engine.emitSfx('crumble');
          fireChain(t, engine);
        }
        if (t.triggered) {
          const dropDist = p.dropDist ?? 130;
          if (t.y < t.oy + dropDist) {
            t.lethal = true;
            t.vy = p.speed ?? 480;
            t.y = Math.min(t.oy + dropDist, t.y + t.vy * dt);
          } else {
            t.lethal = false;
            t.vy = 0;
            if (!p._slammed) {
              p._slammed = true;
              engine.addShake(0.15, 4);
              engine.emitSfx('crumble');
              engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#94a3b8', 12);
            }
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

      case 'launch_floor': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          t.phase = 1;
          t.timer = p.igniteDelay ?? 0.07;
          engine.emitSfx('switch');
          engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#f97316', 10);
          fireChain(t, engine);
        }
        if (t.phase === 1) {
          t.timer -= dt;
          if (Math.random() < 0.7) {
            engine.spawnParticles(t.x + 12 + Math.random() * Math.max(8, t.w - 24), t.y + t.h + 2, '#f97316', 2);
          }
          if (t.timer <= 0) {
            t.phase = 2;
            engine.emitSfx('spring');
            engine.addShake(0.12, 3);
          }
        } else if (t.phase === 2) {
          const targetY = t.oy + (p.moveY ?? -180);
          const spd = p.speed ?? 460;
          const nextY = moveToward(t.y, targetY, spd * dt);
          t.vy = dt > 0 ? (nextY - t.y) / dt : 0;
          t.y = nextY;
          engine.spawnParticles(t.x + 14 + Math.random() * Math.max(8, t.w - 28), t.y + t.h + 4, Math.random() < 0.5 ? '#fde047' : '#fb923c', 2);
          if (Math.abs(t.y - targetY) < 0.5) {
            t.y = targetY;
            t.vy = 0;
            t.phase = 3;
            const ejectVy = p.ejectVy ?? -160;
            const riding = standingOn || (
              pBox.x + pBox.w > t.x + 2 &&
              pBox.x < t.x + t.w - 2 &&
              Math.abs(engine.gravityDir > 0 ? pBox.y + pBox.h - t.y : pBox.y - (t.y + t.h)) <= 14
            );
            if (riding) {
              if (engine.gravityDir > 0) player.y = Math.min(player.y, t.y - player.h);
              else player.y = Math.max(player.y, t.y + t.h - (player.h - pBox.h));
              if (ejectVy !== 0) {
                player.vy = ejectVy * engine.gravityDir;
                player.onGround = false;
              }
            }
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#e2e8f0', 10);
          }
        }
        break;
      }

      case 'conveyor_betray': {
        if (!t.triggered && standingOn) {
          t.triggered = true;
          t.phase = 1;
          engine.emitSfx('switch');
          engine.spawnParticles(t.x + t.w * 0.5, t.y, '#facc15', 10);
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          if (standingOn) {
            const push = (p.pushSpeed ?? -185) * dt;
            const nextX = player.x + push;
            const hb = engine.getPlayerHitbox();
            if (!engine.isSolidAt(nextX, hb.y, hb.w, hb.h, t.id)) player.x = nextX;
          }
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
          const nextY = moveToward(t.y, targetY, spd * dt);
          t.vy = dt > 0 ? (nextY - t.y) / dt : 0;
          t.y = nextY;
        }
        break;
      }

      case 'offscreen_shift': {
        // V2: Shifts into bridge position when player scrolls/looks away or reaches trigger zone
        const visW = (engine.viewW || VIEW_W) / (engine.getEffectiveZoom ? engine.getEffectiveZoom() : (engine.cameraZoom || 1.55));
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
          const close=p.ambush?Math.abs(dx)<Math.min(range,t.w/2+14)&&Math.abs(dy)<39:
            (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.10)) < range))&&Math.abs(dy)<60;
          if (close) {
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
        if (t.triggered && p.retract && (t.timer-=dt)<=0) {
          t.triggered=false;
          t.lethal=false;
        }
        // V2: Completely harmless while walking; snaps lethal when player presses Jump nearby!
        const range = p.range ?? 130;
        if (!t.triggered) {
          t.lethal = false;
          t.visible = true;
          if (rawInput.jumpPressed && Math.abs(dx) < range && Math.abs(dy) < 120) {
            t.triggered = true;
            t.timer = p.retract || 0;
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
        if (p.bait && !t.triggered && !t.phase && Math.abs(dx)<range && Math.abs(dy)<90) {
          t.phase=1;
          engine.emitSfx('angry');
          engine.showBanner(engine.lang==='zh-TW'?'它在等你退後…':'It waits for you to back off…');
        }
        if (!t.triggered && (p.bait ? t.phase===1 && dx < -range-12 : Math.abs(dx) < range && Math.abs(dy) < 90)) {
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
              if (p.unlockExit) engine.exitLocked = false;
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
          if (t.x < -80 || t.x > engine.level.width * TILE_SIZE + 80) t.active = false;
        }
        break;
      }

      case 'proximity_seeker': {
        const range = p.range ?? 160;
        const leash = p.leashRange ?? range * 1.85;
        const speed = p.speed ?? 185;
        const lockTime = p.lockTime ?? 0.18;
        const chaseDur = p.duration ?? 3.4;
        const homeDist = Math.hypot(px - (t.ox + t.w * 0.5), py - (t.oy + t.h * 0.5));
        if (t.phase === 0) {
          t.y = t.oy + Math.sin(engine.elapsed * 3.2 + (t.ox * 0.02)) * 4;
          t.lethal = true;
          if (dist < range) {
            t.phase = 1;
            t.timer = 0;
            t.triggered = true;
            t.angle = Math.atan2(dy, dx);
            engine.emitSfx('countdown');
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer += dt;
          t.angle = Math.atan2(dy, dx);
          if (t.timer >= lockTime) {
            t.phase = 2;
            t.timer = 0;
            const len = Math.max(1, dist);
            p._vx = (dx / len) * speed * 0.85;
            p._vy = (dy / len) * speed * 0.85;
            engine.emitSfx('angry');
          }
        } else if (t.phase === 2) {
          t.timer += dt;
          const len = Math.max(1, dist);
          const steer = Math.min(1, dt * (p.turnSpeed ?? 7.2));
          p._vx = (p._vx ?? 0) + ((dx / len) * speed - (p._vx ?? 0)) * steer;
          p._vy = (p._vy ?? 0) + ((dy / len) * speed - (p._vy ?? 0)) * steer;
          t.vx = p._vx;
          t.vy = p._vy;
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.angle = Math.atan2(t.vy, t.vx);
          if (t.timer >= chaseDur || homeDist > leash) {
            t.phase = 3;
            t.timer = 0;
          }
        } else {
          const rdx = t.ox - t.x;
          const rdy = t.oy - t.y;
          const rd = Math.hypot(rdx, rdy);
          if (rd <= 3) {
            t.x = t.ox;
            t.y = t.oy;
            t.phase = 0;
            t.timer = 0;
            t.triggered = false;
            t.angle = 0;
          } else {
            const retSpd = speed * 0.85;
            t.vx = (rdx / rd) * retSpd;
            t.vy = (rdy / rd) * retSpd;
            t.x = moveToward(t.x, t.ox, Math.abs(t.vx) * dt);
            t.y = moveToward(t.y, t.oy, Math.abs(t.vy) * dt);
            t.angle = Math.atan2(t.vy, t.vx);
          }
        }
        break;
      }

      case 'tracking_laser': {
        const range = p.range ?? 240;
        const chargeTime = p.chargeTime ?? 0.62;
        const lockWindow = 0.18;
        const fireTime = p.fireTime ?? 0.35;
        const cooldown = p.cooldown ?? 0.82;
        const turnSpeed = p.turnSpeed ?? 3.8;
        if (t.phase === 0) {
          if (dist < range) {
            t.phase = 1;
            t.timer = 0;
            t.triggered = true;
            t.angle = Math.atan2(dy, dx);
            engine.emitSfx('switch');
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer += dt;
          if (t.timer < chargeTime - lockWindow) {
            const targetAng = Math.atan2(dy, dx);
            const diff = normalizeAngleDiff(targetAng - t.angle);
            t.angle += Math.max(-turnSpeed * dt, Math.min(turnSpeed * dt, diff));
          }
          const end = raycastTiles(engine, tx, ty, Math.cos(t.angle), Math.sin(t.angle), range * 1.25);
          p._endX = end.x;
          p._endY = end.y;
          p._locked = t.timer >= chargeTime - lockWindow;
          if (t.timer >= chargeTime) {
            t.phase = 2;
            t.timer = 0;
            engine.emitSfx('laser');
            engine.shakeTimer = Math.max(engine.shakeTimer, 0.14);
            engine.shakeMag = Math.max(engine.shakeMag, 4);
          }
        } else if (t.phase === 2) {
          t.timer += dt;
          const end = raycastTiles(engine, tx, ty, Math.cos(t.angle), Math.sin(t.angle), range * 1.25);
          p._endX = end.x;
          p._endY = end.y;
          const hurt = { x: pBox.x + 3, y: pBox.y + 3, w: Math.max(4, pBox.w - 6), h: Math.max(4, pBox.h - 6) };
          if (segmentIntersectsRect(tx, ty, end.x, end.y, hurt)) {
            engine.killPlayer('spike');
          }
          if (t.timer >= fireTime) {
            t.phase = 3;
            t.timer = 0;
            p._locked = false;
          }
        } else {
          t.timer += dt;
          if (t.timer >= cooldown) {
            t.phase = 0;
            t.timer = 0;
          }
        }
        break;
      }

      case 'radar_spike_zone': {
        const lockTime = p.lockTime ?? 0.40;
        const eruptTime = p.eruptTime ?? 0.34;
        const cooldown = p.cooldown ?? 0.52;
        const trackSpeed = p.trackSpeed ?? 245;
        const spikeW = p.spikeW ?? 30;
        const spikeH = p.spikeH ?? 48;
        const minX = t.x + spikeW * 0.5;
        const maxX = t.x + t.w - spikeW * 0.5;
        if (p._trackX === undefined) p._trackX = t.x + t.w * 0.5;
        if (t.phase === 0) {
          if (rectsOverlap(pBox, t)) {
            t.phase = 1;
            t.timer = 0;
            t.triggered = true;
            p._trackX = Math.max(minX, Math.min(maxX, px));
            engine.emitSfx('countdown');
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer += dt;
          if (t.timer < lockTime - 0.15) {
            const clampedPx = Math.max(minX, Math.min(maxX, px));
            p._trackX = moveToward(p._trackX, clampedPx, trackSpeed * dt);
          }
          if (t.timer >= lockTime) {
            t.phase = 2;
            t.timer = 0;
            engine.emitSfx('spike');
          }
        } else if (t.phase === 2) {
          t.timer += dt;
          const spBox = { x: p._trackX - spikeW * 0.5, y: t.y + t.h - spikeH, w: spikeW, h: spikeH };
          const hurt = { x: pBox.x + 3, y: pBox.y + 3, w: Math.max(4, pBox.w - 6), h: Math.max(4, pBox.h - 6) };
          if (rectsOverlap(hurt, spBox)) {
            engine.killPlayer('spike');
          }
          if (t.timer >= eruptTime) {
            t.phase = 3;
            t.timer = 0;
          }
        } else {
          t.timer += dt;
          if (t.timer >= cooldown) {
            t.phase = 0;
            t.timer = 0;
          }
        }
        break;
      }

      case 'vortex_tracker': {
        const range = p.range ?? 145;
        const pull = p.pull ?? 220;
        const speed = p.speed ?? 42;
        const maxDrift = p.maxDrift ?? 90;
        const coreRadius = p.coreRadius ?? 14;
        const lethalCore = p.lethalCore !== false;
        if (dist < range) {
          t.triggered = true;
          t.angle += dt * 6;
          const desiredX = Math.max(t.ox - maxDrift, Math.min(t.ox + maxDrift, px - t.w * 0.5));
          const desiredY = Math.max(t.oy - maxDrift, Math.min(t.oy + maxDrift, py - t.h * 0.5));
          const nextX = moveToward(t.x, desiredX, speed * dt);
          const nextY = moveToward(t.y, desiredY, speed * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.vy = dt > 0 ? (nextY - t.y) / dt : 0;
          t.x = nextX;
          t.y = nextY;
          const len = Math.max(1, dist);
          const pullFrac = 0.45 + 0.55 * (1 - dist / range);
          const strength = pull * pullFrac;
          const nx = dx / len;
          const ny = dy / len;
          // Collision-safe drift so idle ground/air friction cannot nullify the vortex pull
          const drag = strength * 0.28 * dt;
          const hb = engine.getPlayerHitbox();
          if (!engine.isSolidAt(hb.x - nx * drag, hb.y, hb.w, hb.h)) {
            player.x -= nx * drag;
          }
          if (!engine.isSolidAt(player.x, hb.y - ny * drag * 0.6, hb.w, hb.h)) {
            player.y -= ny * drag * 0.6;
          }
          player.vx -= nx * strength * dt;
          player.vy -= ny * strength * 0.65 * dt;
          if (lethalCore && dist < coreRadius) {
            engine.killPlayer('generic');
          }
        } else {
          t.angle += dt * 2;
          const nextX = moveToward(t.x, t.ox, speed * 0.8 * dt);
          const nextY = moveToward(t.y, t.oy, speed * 0.8 * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.vy = dt > 0 ? (nextY - t.y) / dt : 0;
          t.x = nextX;
          t.y = nextY;
        }
        break;
      }

      case 'homing_spike': {
        const range = p.range ?? 190;
        const telegraph = p.telegraph ?? 0.11;
        if (!t.triggered && dist < range) {
          t.triggered = true;
          t.phase = 1;
          t.timer = 0;
          t.lethal = false;
          engine.emitSfx('countdown');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          t.angle = Math.atan2(dy, dx);
          if (t.phase === 1) {
            if (t.timer >= telegraph) {
              t.phase = 2;
              t.timer = 0;
              t.lethal = true;
              const spd = p.speed ?? 175;
              const len = Math.max(1, dist);
              p._vx = (dx / len) * spd;
              p._vy = (dy / len) * spd;
              engine.emitSfx('spike');
            }
          } else {
            const spd = p.speed ?? 175;
            if (t.timer < (p.duration ?? 2.6)) {
              const len = Math.max(1, dist);
              const steer = Math.min(1, dt * (p.turnSpeed ?? 7.8));
              p._vx = (p._vx ?? 0) + ((dx / len) * spd - (p._vx ?? 0)) * steer;
              p._vy = (p._vy ?? 0) + ((dy / len) * spd - (p._vy ?? 0)) * steer;
              t.vx = p._vx;
              t.vy = p._vy;
              t.x += t.vx * dt;
              t.y += t.vy * dt;
              t.angle = Math.atan2(t.vy, t.vx);
            } else {
              t.active = false;
            }
          }
        }
        break;
      }

      case 'offscreen_missile': {
        const trigX = p.triggerX ?? (t.ox - 240);
        if (!t.triggered && player.x > trigX) {
          t.triggered = true;
          t.timer = p.telegraph ?? 0.24;
          engine.emitSfx('laser');
          fireChain(t, engine);
        }
        if (t.triggered) {
          if (t.timer > 0) {
            t.timer -= dt;
          } else {
            t.vx = p.vx ?? -500;
            t.vy = p.vy ?? 0;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            if (t.x < -120 || t.x > engine.level.width * TILE_SIZE + 120) {
              t.active = false;
              if (p.reload) p._reload=p.reload;
            }
          }
        }
        break;
      }

      case 'predictive_turret': {
        const range = p.range ?? 380;
        const interval = p.interval ?? 1.3;
        const spd = p.projSpeed ?? 310;
        const leadTime = Math.max(0.08, Math.min(0.45, dist / Math.max(60, spd)));
        const aimX = px + player.vx * leadTime - tx;
        const aimY = py + player.vy * leadTime - ty;
        if (dist < range) {
          t.angle = Math.atan2(aimY, aimX);
          t.timer += dt;
        } else {
          t.timer = Math.min(Math.max(0, interval - 0.35), t.timer + dt);
        }
        t.phase = (interval - t.timer < 0.3 && dist < range) ? 1 : 0;
        if (t.timer >= interval && dist < range) {
          t.timer = 0;
          t.phase = 0;
          const len = Math.max(1, Math.hypot(aimX, aimY));
          engine.spawnProjectile({
            x: tx - 6, y: ty - 6, w: 12, h: 12,
            vx: (aimX / len) * spd, vy: (aimY / len) * spd,
            color: '#ff5722', life: 2.5, ignoreTrapId: t.id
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
        if(t.triggered&&p.retract>0&&(t.timer-=dt)<=0){
          t.visible=false;t.lethal=false;t.active=false;break;
        }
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
        if (!t.triggered && (p.ambush?Math.abs(dx)<Math.min(range,t.w/2+7):(Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.26)) < range))) && py > ty && py - ty < 520) {
          t.triggered = true;
          engine.emitSfx('spike');
          engine.spawnParticles(tx, t.y + 4, '#bae6fd', 4);
          fireChain(t, engine);
        }
        if(p.ambush||range===0)t.lethal=!!t.triggered;
        if (t.triggered) {
          p._vy = Math.min(840, (p._vy || 380) + 2400 * dt);
          t.vy = p._vy;
          t.y += t.vy * dt;
          if (t.y > t.oy + 24 && engine.isSolidAt(t.x + 4, t.y + t.h, Math.max(4, t.w - 8), 4, t.id)) {
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#bae6fd', 10);
            engine.emitSfx('crumble');
            t.active = false;
          } else if (t.y > engine.level.height * TILE_SIZE + 60) {
            t.active = false;
          }
          if (!t.active && p.reload) p._reload=p.reload;
        }
        break;
      }

      case 'mimic_cloud': {
        if (t.phase === 0) {
          t.lethal = false;
          const range = p.range ?? 85;
          if (!t.triggered && (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.22)) < range)) && py > ty - 30 && py - ty < 280) {
            t.triggered = true;
            t.phase = 1;
            t.timer = p.telegraph ?? 0.11;
            engine.emitSfx('angry');
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.phase = 2;
            t.lethal = true;
            p._vy = p.speed ?? 450;
            engine.emitSfx('spike');
          }
        } else if (t.phase === 2) {
          const targetY = t.oy + (p.dropDist ?? 170);
          p._vy = Math.min(720, (p._vy || (p.speed ?? 450)) + 1600 * dt);
          const nextY = moveToward(t.y, targetY, p._vy * dt);
          const hitFloor = engine.isSolidAt(t.x + 8, nextY + t.h, Math.max(8, t.w - 16), 4, t.id);
          if (hitFloor || Math.abs(nextY - targetY) < 0.5) {
            t.y = hitFloor
              ? Math.min(targetY, Math.floor((nextY + t.h + 4) / TILE_SIZE) * TILE_SIZE - t.h)
              : nextY;
            p._vy = 0;
            t.phase = 3;
            t.timer = 0.42;
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#fde047', 10);
          } else {
            t.y = nextY;
          }
        } else if (t.phase === 3) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.phase = 4;
            t.lethal = false;
          }
        } else if (t.phase === 4) {
          t.y = moveToward(t.y, t.oy, 110 * dt);
          if (Math.abs(t.y - t.oy) < 0.5) {
            t.y = t.oy;
            t.phase = 0;
            t.triggered = false;
          }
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
        const prevPhase = t.phase;
        if (p.trip) {
          // Silent windup. Sound and artwork begin with the live beam.
          if (!t.triggered && Math.abs(dx)<p.trip) {
            t.triggered=true;
            t.timer=0;
          }
          if (!t.triggered) { t.lethal=false; break; }
          t.timer=(t.timer+dt)%(p.period||2.65);
          t.phase=t.timer<0.42?1:t.timer<1.22?2:0;
          t.lethal=t.phase===2;
          if (prevPhase!==t.phase && t.phase===2) engine.emitSfx('laser');
          break;
        }
        if (p.highWire) {
          // Grounded players pass underneath. A new approach arms it again.
          const margin=p.catchAt??30;
          t.triggered=px>t.x-margin&&px<t.x+t.w+margin;
          if(p.contactStrip){
            // Crossing arms the branch silently. Only reveal a live beam
            // inside the jump lane, not every time somebody walks underneath.
            if(t.triggered&&!p._crossed){p._crossed=true;fireChain(t,engine);}
            t.lethal=t.triggered&&Math.abs(dy)<20;
            t.phase=t.lethal?2:0;
            if(prevPhase!==2&&t.lethal)engine.emitSfx('laser');
            break;
          }
          t.lethal=t.triggered&&Math.abs(dy)<20;
          t.phase=t.lethal?2:0;
          if (prevPhase!==2 && t.lethal) engine.emitSfx('laser');
          break;
        }
        t.timer += dt;
        const period = p.period ?? 2.4;
        const phase = t.timer % period;
        t.phase = phase < 1.2 ? 0 : phase < 1.65 ? 1 : 2;
        t.lethal = t.phase === 2;
        if (prevPhase !== 2 && t.phase === 2) {
          engine.emitSfx('laser');
          engine.shakeTimer = Math.max(engine.shakeTimer, 0.1);
          engine.shakeMag = Math.max(engine.shakeMag, 3);
        }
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
        const spdStep = Math.max(Math.abs(t.props._vx * dt), Math.abs(t.props._vy * dt));
        const sub = spdStep > 4 ? 2 : 1;
        const sdt = dt / sub;
        for (let i = 0; i < sub; i++) {
          t.x += t.props._vx * sdt;
          if (engine.isSolidAt(t.x, t.y, t.w, t.h)) {
            t.x -= t.props._vx * sdt;
            t.props._vx *= -1;
          }
          t.y += t.props._vy * sdt;
          if (engine.isSolidAt(t.x, t.y, t.w, t.h)) {
            t.y -= t.props._vy * sdt;
            t.props._vy *= -1;
          }
        }
        t.vx = t.props._vx;
        t.vy = t.props._vy;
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
        // A campaign bridge must not follow a different death on each client.
        // Editor maps retain the original adaptive behavior unless opted out.
        if (p.fixed) break;
        // V2: Adapts based on player's previous death coordinates in this level!
        if (!t.triggered && engine.lastDeathPos) {
          t.triggered = true;
          t.x = Math.max(60, Math.min(engine.level.width * TILE_SIZE - 120, engine.lastDeathPos.x - t.w * 0.5));
          t.y = Math.max(90, Math.min(engine.level.height * TILE_SIZE - 90, engine.lastDeathPos.y + 18));
        }
        break;
      }

      case 'patience_gate': {
        if (t.triggered) break;
        const stillReq = p.waitSec ?? 1.8;
        const near = pBox.x + pBox.w >= t.x - 60 && pBox.x <= t.x + t.w + 60 &&
          pBox.y < t.y + t.h && pBox.y + pBox.h > t.y;
        if (near && !rawInput.left && !rawInput.right && !rawInput.jumpPressed &&
            Math.abs(player.vx) < 8 && Math.abs(player.vy) < 8 && player.onGround) {
          t.timer += dt;
          if (t.timer >= stillReq) {
            t.solid = false;
            t.visible = false;
            t.triggered = true;
            engine.emitSfx('switch');
            if (engine.onPatienceGate) engine.onPatienceGate();
            fireChain(t, engine);
          }
        } else {
          t.timer = 0;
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
        if (p.hold && !t.triggered) {
          t.timer=player.onGround && rectsOverlap(pBox,t) ? t.timer+dt : 0;
          if (t.timer<p.hold) break;
        }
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
            engine.addShake(0.16, 4);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.4, '#ef4444', 12);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.4, '#fde047', 8);
          }
        }
        if (t.triggered && t.timer > 0) {
          t.timer -= dt;
          if (t.timer <= 0) t.lethal = false;
        }
        break;
      }

      case 'rebel_sign': {
        if (t.phase === 0) {
          t.lethal = false;
          const range = p.range ?? 105;
          if (!t.triggered && (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.12)) < range)) && Math.abs(dy) < 75) {
            t.triggered = true;
            t.phase = 1;
            t.timer = 0.11;
            p._dir = dx >= 0 ? 1 : -1;
            engine.emitSfx('angry');
            engine.spawnParticles(tx, t.y + t.h, '#a16207', 8);
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.phase = 2;
            t.lethal = true;
            t.timer = p.duration ?? 2.2;
            p._vy = -190;
            engine.emitSfx('spring');
          }
        } else if (t.phase === 2) {
          t.timer -= dt;
          if (Math.abs(dx) > 16) p._dir = dx > 0 ? 1 : -1;
          const stepX = p._dir * (p.speed ?? 215) * dt;
          const nextX = t.x + stepX;
          if (engine.isSolidAt(nextX, t.y + 4, t.w, t.h - 10, t.id)) {
            p._dir *= -1;
          } else {
            t.x = nextX;
          }
          p._vy = (p._vy ?? 0) + 980 * dt;
          t.y += p._vy * dt;
          if (t.y >= t.oy) {
            t.y = t.oy;
            p._vy = -210;
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#d97706', 4);
          }
          if (t.timer <= 0) {
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, '#b45309', 12);
            t.active = false;
            t.visible = false;
          }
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
          if(engine.pace>1)p.jamAge=(p.jamAge||0)+dt;
          const stopX = t.ox + (p.moveX ?? -90);
          const nextX = moveToward(t.x, stopX, 340 * dt);
          t.vx = dt > 0 ? (nextX - t.x) / dt : 0;
          t.x = nextX;
        }
        break;
      }

      // === ITEMS ===
      case 'attack_coin': {
        if (!t.triggered && dist < (p.range ?? 110)) {
          t.triggered = true;
          t.phase = 1;
          t.timer = 0;
          engine.emitSfx('angry');
          fireChain(t, engine);
        }
        if (t.triggered) {
          t.timer += dt;
          if (t.phase === 1) {
            if (t.timer >= 0.07) {
              t.phase = 2;
              t.timer = 0;
              const len = Math.max(1, dist);
              const spd = p.speed ?? 235;
              p._vx = (dx / len) * spd;
              p._vy = (dy / len) * spd;
            }
          } else if (t.timer < (p.duration ?? 1.5)) {
            const len = Math.max(1, dist);
            const spd = p.speed ?? 235;
            const steer = Math.min(1, dt * 7.5);
            p._vx = (p._vx ?? 0) + ((dx / len) * spd - (p._vx ?? 0)) * steer;
            p._vy = (p._vy ?? 0) + ((dy / len) * spd - (p._vy ?? 0)) * steer;
            t.vx = p._vx;
            t.vy = p._vy;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
          } else {
            t.active = false;
          }
        }
        break;
      }

      case 'trap_crate': {
        if (p._bumpTimer > 0) p._bumpTimer = Math.max(0, p._bumpTimer - dt);
        const hitFromBelow =
          pBox.x + pBox.w > t.x + 2 &&
          pBox.x < t.x + t.w - 2 &&
          (engine.gravityDir > 0
            ? Math.abs(pBox.y - (t.y + t.h)) < 6 && player.vy < 0
            : Math.abs(pBox.y + pBox.h - t.y) < 6 && player.vy > 0);
        if (!t.triggered && hitFromBelow) {
          t.triggered = true;
          p._bumpTimer = 0.14;
          engine.emitSfx('angry');
          engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#f59e0b', 8);
          engine.spawnProjectile({
            x: t.x + 5, y: t.y + t.h + 2, w: 20, h: 18,
            vx: 0, vy: 300, gravity: 1500, color: '#ef5350', life: 2.2,
            ignoreTrapId: t.id, style: 'anvil'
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
          t.timer = 0.42;
          engine.emitSfx('switch');
        }
        if (t.triggered) {
          t.timer -= dt;
          if (t.timer <= 0) {
            engine.addShake(0.18, 5);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, '#f97316', 16);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h * 0.5, '#fde047', 10);
            if (dist < 72) engine.killPlayer('projectile');
            t.active = false;
            t.visible = false;
            engine.emitSfx('crumble');
          }
        }
        break;
      }

      case 'magnet_coin': {
        const range = p.range ?? 130;
        if (dist < range) {
          const len = Math.max(1, dist);
          const pull = p.pull ?? 380;
          const cap = 235 * 1.45;
          player.vx = Math.max(-cap, Math.min(cap, player.vx - (dx / len) * pull * dt));
          player.vy = Math.max(-520, Math.min(520, player.vy - (dy / len) * pull * 0.35 * dt));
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
        // A prism is a doorway, not a pulse oscillator. Each instance rearms
        // only when the player's hitbox leaves it, never on a timeout.
        const inside=rectsOverlap(pBox,t);
        if (inside && !t.prismInside) {
          engine.cameraFlipped = !engine.cameraFlipped;
          engine.emitSfx('glitch');
          fireChain(t, engine);
        }
        // Jumping above the lintel in 5-2 is still the same passage.
        const inColumn=pBox.x<t.x+t.w && pBox.x+pBox.w>t.x;
        t.prismInside=inside || !!(p.sideExit && t.prismInside && inColumn);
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

      case 'bumper_wall': {
        if (p._cd > 0) p._cd = Math.max(0, p._cd - dt);
        if (t.timer > 0) t.timer = Math.max(0, t.timer - dt);
        const padBox = { x: t.x - 4, y: t.y - 4, w: t.w + 8, h: t.h + 8 };
        if (rectsOverlap(pBox, padBox) && (p._cd || 0) <= 0) {
          t.triggered = true;
          t.phase = 1;
          t.timer = 0.28;
          p._cd = 0.18;
          const dir = px < tx ? -1 : 1;
          player.vx = dir * (p.bounceVx ?? 330);
          player.vy = (p.bounceVy ?? -250) * engine.gravityDir;
          player.onGround = false;
          engine.emitSfx('spring');
          engine.addShake(0.1, 3);
          engine.spawnParticles(px, py, '#f472b6', 12);
          fireChain(t, engine);
        }
        break;
      }

      // === GOAL & 4TH-WALL / UI ===
      case 'flee_exit': {
        if (!t.triggered && dist < (p.range ?? 80)) {
          t.triggered = true;
          engine.spawnParticles(engine.exitPos.x + 18, engine.exitPos.y + 24, '#cbd5e1', 12);
          engine.exitPos.x = p.destX ?? engine.level.spawn.x + 120;
          engine.exitPos.y = p.destY ?? engine.level.exit.y;
          engine.spawnParticles(engine.exitPos.x + 18, engine.exitPos.y + 24, '#34d399', 12);
          engine.emitSfx('spring');
          engine.showBanner(engine.lang === 'zh-TW' ? '出口長腳跑了！' : 'The Exit Ran Away!');
          fireChain(t, engine);
        }
        break;
      }

      case 'multi_fake_exit': {
        // V2: Relocates through multiple waypoints before settling!
        const stops = p.stops || [{ x: 18 * TILE_SIZE, y: engine.level.exit.y }, { x: 6 * TILE_SIZE, y: engine.level.exit.y }];
        if (t.phase < stops.length && Math.hypot(px - (engine.exitPos.x + 18), py - (engine.exitPos.y + 24)) < (p.range ?? 78)) {
          engine.spawnParticles(engine.exitPos.x + 18, engine.exitPos.y + 24, '#cbd5e1', 12);
          const next = stops[t.phase];
          t.phase++;
          engine.exitPos.x = next.x;
          engine.exitPos.y = next.y;
          engine.spawnParticles(engine.exitPos.x + 18, engine.exitPos.y + 24, '#34d399', 12);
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
        if (p.revisit && t.triggered && !engine.fakeVictoryTimer && Math.abs(dx)>t.w/2+90 &&
            (!t.chainTo || engine.traps.some(s=>s.id===t.chainTo && s.active && !s.triggered))) {
          t.triggered=false;
          t.chained=false;
        }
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
        if (p.revisit && t.triggered && !engine.fakeDeathTimer && Math.abs(dx)>t.w/2+90) t.triggered=false;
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
            t.vy = 440;
            t.y = Math.min(targetY, t.y + t.vy * dt);
          } else if (!p._landed) {
            p._landed = true;
            engine.addShake(0.1, 3);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#ec407a', 8);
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
            t.vy = 420;
            t.y = Math.min(targetY, t.y + t.vy * dt);
          } else if (!p._landed) {
            p._landed = true;
            engine.addShake(0.1, 3);
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#22d3ee', 8);
          }
        }
        break;
      }

      case 'falling_text': {
        if (t.phase === 0) {
          t.solid = false;
          t.lethal = false;
          const range = p.range ?? 68;
          if (!t.triggered && (Math.abs(dx) < range || (range > 10 && Math.abs(leadDx(0.22)) < range)) && py > ty && py - ty < 360) {
            t.triggered = true;
            t.phase = 1;
            t.timer = p.rattleTime ?? 0.09;
            engine.emitSfx('crumble');
            engine.spawnParticles(tx, ty, '#38bdf8', 6);
            fireChain(t, engine);
          }
        } else if (t.phase === 1) {
          t.timer -= dt;
          if (t.timer <= 0) {
            t.phase = 2;
            t.lethal = true;
            p._vy = p.speed ?? 400;
            t.vy = p._vy;
            engine.emitSfx('spike');
          }
        } else if (t.phase === 2) {
          p._vy = Math.min(840, (p._vy || (p.speed ?? 400)) + 2400 * dt);
          t.vy = p._vy;
          const nextY = t.y + t.vy * dt;
          const hitDropY = p.dropY !== undefined && nextY >= p.dropY;
          const hitFloor = nextY > t.oy + 12 && engine.isSolidAt(t.x + 6, nextY + t.h, Math.max(8, t.w - 12), 1, t.id);
          if (hitDropY || hitFloor) {
            const snapY = Math.floor((nextY + t.h + 1) / TILE_SIZE) * TILE_SIZE - t.h;
            t.y = hitDropY ? p.dropY : snapY;
            const hurt = { x: pBox.x + 3, y: pBox.y + 3, w: Math.max(4, pBox.w - 6), h: Math.max(4, pBox.h - 6) };
            if (rectsOverlap(hurt, t)) engine.killPlayer('falling_text');
            t.phase = 3;
            t.lethal = false;
            t.solid = true;
            t.vy = 0;
            p._vy = 0;
            engine.addShake(0.18, 5);
            engine.emitSfx('crumble');
            engine.spawnParticles(t.x + t.w * 0.5, t.y + t.h, '#e2e8f0', 14);
          } else if (nextY > engine.level.height * TILE_SIZE + 80) {
            t.active = false;
          } else {
            t.y = nextY;
          }
        }
        break;
      }
    }

    // Repeat cycles are local. Never amplify prank traffic or sync lane timing.
    if (!wasTriggeredBeforeStep && t.triggered && !t.sentThisLife && !p.highWire && !p.trip && !t.onRetryCounter &&
        t.type!=='scare_pop' && t.type!=='trick_relay' &&
        !engine._applyingRemoteTrap && engine.onTrapTrigger) {
      t.sentThisLife=true;
      engine.onTrapTrigger(t.id, t.type);
    }
  }
  // Propagate externally activated nodes without recursion. Each edge fires once.
  for(const t of engine.traps){
    if(t.triggered && (t.chainTo||t.chain?.length) && !t.chained && t.type!=='trick_relay' && !t.props.contactStrip)fireChain(t,engine);
  }
}
