import { WORLD, CAM_PAD, FOUNTAINS, LANES, JUNGLE_CAMPS } from '../core/config.js';
import { state, hero, enemyHero, buildings, entities } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { clamp, dist, getElevation, moveWithHeight } from './movement.js';
import { dealAttack, rewardKill, spawnParticles, getAllDireUnits } from './combat.js';
import { recalcHeroStats } from './shop.js';

export function spawnNeutralCamps() {
  JUNGLE_CAMPS.forEach(camp => {
    const occupied = entities.neutrals.some(n => n.hp > 0 && n.campId === camp.id);
    if (occupied) return;

    const cfg = {
      small:   { count: 3, hp: 220, dmg: 18, r: 10, bounty: 32, xp: 30, color: '#eab308' },
      medium:  { count: 3, hp: 360, dmg: 28, r: 12, bounty: 52, xp: 50, color: '#f97316' },
      ancient: { count: 2, hp: 680, dmg: 48, r: 16, bounty: 110, xp: 95, color: '#a855f7' }
    }[camp.tier];

    for (let i = 0; i < cfg.count; i++) {
      const ang = (i / cfg.count) * Math.PI * 2;
      const sx = camp.x + Math.cos(ang) * 26;
      const sy = camp.y + Math.sin(ang) * 26;
      entities.neutrals.push({
        isNeutral: true,
        campId: camp.id,
        homeX: sx,
        homeY: sy,
        x: sx,
        y: sy,
        z: 1,
        r: cfg.r,
        hp: cfg.hp,
        maxHp: cfg.hp,
        dmg: cfg.dmg,
        speed: 95,
        range: 42,
        cd: 0,
        bounty: cfg.bounty,
        xp: cfg.xp,
        color: cfg.color
      });
    }
  });
}

export function spawnWave() {
  ['top', 'mid', 'bot'].forEach(lane => {
    let radX, radY, direX, direY;
    if (lane === 'top') { radX = 300; radY = 2200; direX = 2200; direY = 300; }
    else if (lane === 'mid') { radX = 760; radY = 2210; direX = 2210; direY = 760; }
    else { radX = 800; radY = 2700; direX = 2700; direY = 2200; }

    for (let i = 0; i < 4; i++) {
      let radCreepX, radCreepY, direCreepX, direCreepY;
      if (lane === 'top') {
        radCreepX = radX + 28 * i; radCreepY = radY - 28 * i;
        direCreepX = direX + 28 * i; direCreepY = direY - 28 * i;
      } else if (lane === 'mid') {
        radCreepX = radX - 20 * i; radCreepY = radY + 20 * i;
        direCreepX = direX + 20 * i; direCreepY = direY - 20 * i;
      } else {
        radCreepX = radX - 28 * i; radCreepY = radY;
        direCreepX = direX; direCreepY = direY - 28 * i;
      }

      entities.creeps.push({
        team: 'radiant', lane, wp: 1, z: 2,
        x: radCreepX, y: radCreepY,
        r: 10, hp: 240, maxHp: 240, dmg: 24, speed: 78, range: 42, cd: 0
      });
      entities.creeps.push({
        team: 'dire', lane, wp: 1, z: 2,
        x: direCreepX, y: direCreepY,
        r: 10, hp: 240, maxHp: 240, dmg: 24, speed: 78, range: 42, cd: 0, bounty: 40
      });
    }
  });
}

export function updateGameLogic(dt, input) {
  if (state.over || !state.started) return;

  state.time += dt;
  state.gold += dt * 3;

  state.waveTimer -= dt;
  if (state.waveTimer <= 0) {
    spawnWave();
    state.waveTimer = 25;
  }

  state.campRespawnTimer -= dt;
  if (state.campRespawnTimer <= 0) {
    spawnNeutralCamps();
    state.campRespawnTimer = 60;
  }

  updatePlayerHero(dt);
  updateCamera(dt, input);
  updateHooks(dt);
  updateNeutrals(dt);
  updateEnemyHero(dt);
  updateCreeps(dt);
  updateBuildings(dt);
  checkVictoryCondition();
  updateParticlesAndEffects(dt);
}

function updatePlayerHero(dt) {
  if (hero.deadTimer > 0) {
    hero.deadTimer -= dt;
    if (hero.deadTimer <= 0) {
      hero.x = FOUNTAINS.radiant.x;
      hero.y = FOUNTAINS.radiant.y;
      hero.tx = hero.x;
      hero.ty = hero.y;
      hero.z = 2;
      hero.hp = hero.maxHp;
      hero.mp = hero.maxMp;
    }
    return;
  }

  hero.hp = Math.min(hero.maxHp, hero.hp + dt * hero.hpRegen);
  hero.mp = Math.min(hero.maxMp, hero.mp + dt * hero.mpRegen);

  if (dist(hero, FOUNTAINS.radiant) <= FOUNTAINS.radiant.r) {
    hero.hp = Math.min(hero.maxHp, hero.hp + dt * 140);
    hero.mp = Math.min(hero.maxMp, hero.mp + dt * 95);
  }

  ['q', 'w', 'r'].forEach(k => { if (hero.cd[k] > 0) hero.cd[k] = Math.max(0, hero.cd[k] - dt); });
  hero.extraCd.e = Math.max(0, hero.extraCd.e - dt);
  hero.extraCd.d = Math.max(0, hero.extraCd.d - dt);
  if (hero.atkCd > 0) hero.atkCd -= dt;

  if (hero.speedBoostTimer > 0) {
    hero.speedBoostTimer -= dt;
    if (hero.speedBoostTimer <= 0) {
      hero.speedBoost = 0;
      recalcHeroStats();
    }
  }

  if (hero.rotTimer > 0) {
    hero.rotTimer -= dt;
    getAllDireUnits().forEach(c => {
      if (c.hp > 0 && dist(hero, c) < 105) {
        c.hp -= 65 * dt;
        if (c === enemyHero && enemyHero.hp <= 0) {
          enemyHero.deadTimer = 8;
          state.gold += 220;
          state.kills++;
        } else if (c.hp <= 0 && !c.dead) {
          c.dead = true;
          rewardKill(c);
        }
      }
    });
  }

  const d = Math.hypot(hero.tx - hero.x, hero.ty - hero.y);
  if (d > 4) {
    const nx = hero.x + ((hero.tx - hero.x) / d) * hero.speed * dt;
    const ny = hero.y + ((hero.ty - hero.y) / d) * hero.speed * dt;
    moveWithHeight(hero, nx, ny);
  }

  if (hero.atkCd <= 0) {
    const atkTargets = getAllDireUnits().concat(buildings.filter(b => b.team === 'dire'));
    const target = atkTargets.find(e => {
      if (e.hp <= 0) return false;
      const ez = e.z ?? getElevation(e.x, e.y);
      if (ez > hero.z && dist(hero, e) > 120) return false;
      return dist(hero, e) <= hero.range + e.r;
    });

    if (target) {
      hero.atkCd = 0.9 / (1 + (hero.atkSpeed || 0) / 100);
      if (dealAttack(hero, target, hero.dmg)) {
        spawnParticles(target.x, target.y, '#facc15', 5);
        if (target === enemyHero && enemyHero.hp <= 0) {
          enemyHero.deadTimer = 8;
          state.gold += 220;
          state.kills++;
        } else if (target.hp <= 0 && target.bounty && !target.dead) {
          target.dead = true;
          rewardKill(target);
        }
      }
    }
  }
}

function updateCamera(dt, input) {
  const edge = 28;
  const camSpeed = state.camSpeed || 650;
  const W = window.innerWidth;
  const H = window.innerHeight;

  if (input.mouse.inside) {
    if (input.mouse.x < edge) state.camX -= camSpeed * dt;
    if (input.mouse.x > W - edge) state.camX += camSpeed * dt;
    if (input.mouse.y < edge) state.camY -= camSpeed * dt;
    if (input.mouse.y > H - edge) state.camY += camSpeed * dt;
  }

  if (!state.chatTyping) {
    if (input.keys['ArrowLeft']) state.camX -= camSpeed * dt;
    if (input.keys['ArrowRight']) state.camX += camSpeed * dt;
    if (input.keys['ArrowUp']) state.camY -= camSpeed * dt;
    if (input.keys['ArrowDown']) state.camY += camSpeed * dt;
  }

  state.camX = clamp(state.camX, -CAM_PAD, WORLD - W + CAM_PAD);
  state.camY = clamp(state.camY, -CAM_PAD, WORLD - H + CAM_PAD);
}

function updateHooks(dt) {
  state.hooks.forEach(h => {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.life -= dt;
    const hit = getAllDireUnits().find(c => c.hp > 0 && dist(h, c) < 28);
    if (hit) {
      hit.x = hero.x + 28;
      hit.y = hero.y - 28;
      hit.z = hero.z;
      hit.hp -= 180;
      h.life = 0;
      spawnParticles(hit.x, hit.y, '#38bdf8', 12);
      if (hit === enemyHero && enemyHero.hp <= 0) {
        enemyHero.deadTimer = 8;
        state.gold += 220;
        state.kills++;
      } else if (hit.hp <= 0 && !hit.dead) {
        hit.dead = true;
        rewardKill(hit);
      }
    }
  });
  state.hooks = state.hooks.filter(h => h.life > 0);
}

function updateNeutrals(dt) {
  entities.neutrals.forEach(n => {
    if (n.hp <= 0) return;
    if (n.cd > 0) n.cd -= dt;
    const distHome = Math.hypot(n.x - n.homeX, n.y - n.homeY);

    if (hero.deadTimer <= 0 && dist(n, hero) < 160 && distHome < 320) {
      if (dist(n, hero) <= n.range + hero.r) {
        if (n.cd <= 0) {
          n.cd = 1.2;
          dealAttack(n, hero, n.dmg);
          if (hero.hp <= 0) { hero.deadTimer = 5; state.deaths++; }
        }
      } else {
        const a = Math.atan2(hero.y - n.y, hero.x - n.x);
        n.x += Math.cos(a) * n.speed * dt;
        n.y += Math.sin(a) * n.speed * dt;
      }
    } else if (distHome > 6) {
      const a = Math.atan2(n.homeY - n.y, n.homeX - n.x);
      n.x += Math.cos(a) * n.speed * dt;
      n.y += Math.sin(a) * n.speed * dt;
      n.hp = Math.min(n.maxHp, n.hp + dt * 25);
    }
  });
  entities.neutrals = entities.neutrals.filter(n => n.hp > 0);
}

function updateEnemyHero(dt) {
  if (enemyHero.deadTimer > 0) {
    enemyHero.deadTimer -= dt;
    if (enemyHero.deadTimer <= 0) {
      enemyHero.x = FOUNTAINS.dire.x;
      enemyHero.y = FOUNTAINS.dire.y;
      enemyHero.z = 2;
      enemyHero.hp = enemyHero.maxHp;
      enemyHero.mp = enemyHero.maxMp;
    }
    return;
  }

  enemyHero.hp = Math.min(enemyHero.maxHp, enemyHero.hp + dt * 5);
  enemyHero.mp = Math.min(enemyHero.maxMp, enemyHero.mp + dt * 7);
  if (enemyHero.atkCd > 0) enemyHero.atkCd -= dt;
  if (enemyHero.ultCd > 0) enemyHero.ultCd -= dt;

  const lowHp = enemyHero.hp < enemyHero.maxHp * 0.28;
  const targetPoint = lowHp
    ? FOUNTAINS.dire
    : (hero.deadTimer <= 0 && dist(enemyHero, hero) < 420 ? hero : { x: 1500, y: 1500 });

  const distToGoal = dist(enemyHero, targetPoint);
  const stopDist = targetPoint === hero ? enemyHero.range - 20 : 15;

  if (distToGoal > stopDist) {
    const a = Math.atan2(targetPoint.y - enemyHero.y, targetPoint.x - enemyHero.x);
    moveWithHeight(
      enemyHero,
      enemyHero.x + Math.cos(a) * enemyHero.speed * dt,
      enemyHero.y + Math.sin(a) * enemyHero.speed * dt
    );
  }

  if (!lowHp && hero.deadTimer <= 0 && enemyHero.ultCd <= 0 && enemyHero.mp >= 100 && dist(enemyHero, hero) < 620) {
    enemyHero.mp -= 100;
    enemyHero.ultCd = 16;
    enemyHero.ultCastTimer = 2;
  }

  if (enemyHero.ultCastTimer > 0) {
    enemyHero.ultCastTimer -= dt;
    if (enemyHero.ultCastTimer <= 0 && hero.deadTimer <= 0) {
      hero.hp -= 130 + enemyHero.lvl * 15;
        spawnParticles(hero.x, hero.y, '#ef4444', 16);
        if (hero.hp <= 0) { hero.deadTimer = 5; state.deaths++; }
    }
    }
    if (!lowHp && enemyHero.atkCd <= 0) {
        const targets = entities.creeps.filter(c => c.team === 'radiant' && c.hp > 0)
        .concat(buildings.filter(b => b.team === 'radiant' && b.hp > 0));
        if (hero.deadTimer <= 0) targets.unshift(hero);
        const t = targets.find(e => dist(enemyHero, e) <= enemyHero.range + e.r);
        if (t) {
        enemyHero.atkCd = 1.45;
        if (dealAttack(enemyHero, t, enemyHero.dmg)) {
        spawnParticles(t.x, t.y, '#f87171', 5);
        if (t === hero && hero.hp <= 0) { hero.deadTimer = 5; state.deaths++; }
        }
        }
        }
        }
        function updateCreeps(dt) {
        entities.creeps.forEach(c => {
        if (c.hp <= 0) return;
        if (c.cd > 0) c.cd -= dt;
        c.z = getElevation(c.x, c.y);
        const enemyTeam = c.team === 'radiant' ? 'dire' : 'radiant';
        const enemyBarracks = buildings.filter(b => b.type === 'barracks' && b.team === enemyTeam && b.lane === c.lane && b.hp <= 0);
        if (enemyBarracks.length > 0 && !c.mega) {
        c.mega = true;
        c.maxHp += 120;
        c.hp += 120;
        c.dmg += 14;
        }
        const enemies = entities.creeps.filter(o => o.team !== c.team && o.hp > 0)
        .concat(buildings.filter(b => b.team !== c.team && b.hp > 0));
        if (c.team === 'dire' && hero.deadTimer <= 0) enemies.push(hero);
        const target = enemies.find(e => {
        const ez = e.z ?? getElevation(e.x, e.y);
        if (ez > c.z && dist(c, e) > 130) return false;
        return dist(c, e) <= c.range + e.r + 50;
        });
        if (target) {
        if (dist(c, target) <= c.range + target.r) {
        if (c.cd <= 0) {
        c.cd = 1.1;
        dealAttack(c, target, c.dmg);
        if (target === hero && hero.hp <= 0) { hero.deadTimer = 5; state.deaths++; }
        }
        } else {
        const a = Math.atan2(target.y - c.y, target.x - c.x);
        c.x += Math.cos(a) * c.speed * dt;
        c.y += Math.sin(a) * c.speed * dt;
        }
        } else {
        const path = c.team === 'radiant' ? LANES[c.lane] : LANES[c.lane].slice().reverse();
        const wp = path[c.wp] || path[path.length - 1];
        const dw = dist(c, wp);
        if (dw < 25 && c.wp < path.length - 1) c.wp++;
        else if (dw > 2) {
        c.x += ((wp.x - c.x) / dw) * c.speed * dt;
        c.y += ((wp.y - c.y) / dw) * c.speed * dt;
        }
        }
        });
        entities.creeps = entities.creeps.filter(c => c.hp > 0);
        }
        function updateBuildings(dt) {
        buildings.forEach(b => {
        if (b.hp <= 0) return;
        if (b.cd > 0) b.cd -= dt;
        const enemies = entities.creeps.filter(c => c.team !== b.team && c.hp > 0);
        if (b.team === 'dire' && hero.deadTimer <= 0) enemies.push(hero);
        const target = enemies.find(e => dist(b, e) <= b.range);
        if (target && b.cd <= 0) {
        b.cd = 1.2;
        dealAttack(b, target, b.dmg);
        spawnParticles(target.x, target.y, b.team === 'radiant' ? '#4ade80' : '#f87171', 6);
        if (target === hero && hero.hp <= 0) { hero.deadTimer = 5; state.deaths++; }
        }
        });
        }
        function checkVictoryCondition() {
        const radAncient = buildings.find(b => b.team === 'radiant' && b.type === 'ancient');
        const direAncient = buildings.find(b => b.team === 'dire' && b.type === 'ancient');
        if (radAncient.hp <= 0 || direAncient.hp <= 0) {
        state.over = true;
        events.emit('GAME_OVER', { radiantWin: direAncient.hp <= 0 });
        }
        }
        function updateParticlesAndEffects(dt) {
        state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        state.particles = state.particles.filter(p => p.life > 0);
        if (hero.castAnimTimer > 0) hero.castAnimTimer -= dt;
        state.effects.forEach(e => { e.life -= dt; });
        state.effects = state.effects.filter(e => e.life > 0);
        state.misses.forEach(m => { m.y -= 28 * dt; m.life -= dt; });
        state.misses = state.misses.filter(m => m.life > 0);
}