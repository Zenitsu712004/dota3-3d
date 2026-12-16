import { WORLD, FOUNTAINS, LANES, JUNGLE_CAMPS, SECRET_SHOPS, BOSS_PIT, RUNE_SPOTS } from '../core/config.js';
import { createInitialBuildings, createInitialBoss } from '../core/state.js';
import { getHeroById } from '../data/heroes.js';
import { ITEMS } from '../data/items.js';
import { clamp, dist, getElevation, moveWithHeight } from './movement.js';
import { findPath, stepUnitAlongPath } from './pathfinding.js';
import { updateSmartBotAI } from './botAI.js';

const RUNE_TYPES = {
  bounty:  { type: 'bounty',  name: 'Руна Богатства',    color: '#f59e0b' },
  dd:      { type: 'dd',      name: 'Двойной Урон (DD)', color: '#3b82f6', duration: 30, dmgMult: 2.0 },
  haste:   { type: 'haste',   name: 'Ускорение (Haste)', color: '#ef4444', duration: 25, speed: 220 },
  arcane:  { type: 'arcane',  name: 'Волшебство',        color: '#a855f7', duration: 30, cdRed: 0.35, mpRegen: 15 },
  regen:   { type: 'regen',   name: 'Регенерация',       color: '#22c55e', duration: 20, hpRegen: 65, mpRegen: 45 },
  shield:  { type: 'shield',  name: 'Руна Щита',         color: '#eab308', duration: 40, shieldPct: 0.5 },
  frenzy:  { type: 'frenzy',  name: 'Ярость Берсерка',   color: '#f97316', duration: 25, atkSpeed: 85, lifesteal: 0.25 },
  phantom: { type: 'phantom', name: 'Призрачный Шаг',    color: '#06b6d4', duration: 25, speed: 95, armor: 10 }
};
const POWER_RUNE_POOL = ['dd', 'haste', 'arcane', 'regen', 'shield', 'frenzy', 'phantom'];

export class MatchSimulation {
  constructor(playersConfig = []) {
    this.time = 0;
    this.over = false;
    this.radiantWin = null;
    this.radiantScore = 0;
    this.direScore = 0;
    this.waveTimer = 2;
    this.campRespawnTimer = 55;
    this.bountyRuneTimer = 2;
    this.powerRuneTimer = 120;
    this._lateGameApplied = false;
    this._nextUnitId = 1;
    this._nextHookId = 1;

    this.boss = createInitialBoss();
    this.buildings = createInitialBuildings();
    this.creeps = [];
    this.neutrals = [];
    this.runes = [];
    this.hooks = [];
    this.effects = [];
    this.particles = [];
    this.misses = [];
    this.events = [];

    this.heroes = [];
    let radIdx = 0;
    let direIdx = 0;
    playersConfig.forEach(cfg => {
      const slotIndex = cfg.team === 'dire' ? direIdx++ : radIdx++;
      this.heroes.push(this.createHeroState({ ...cfg, slotIndex }));
    });

    this.spawnNeutralCamps();
  }

  createHeroState({ id, playerName, heroId, team = 'radiant', isBot = false, slotIndex = 0 }) {
    const hData = getHeroById(heroId);
    const base = hData.stats;
    const fountain = FOUNTAINS[team] || FOUNTAINS.radiant;
    const offsetAngle = (slotIndex * Math.PI) / 3;
    const sx = clamp(fountain.x + Math.cos(offsetAngle) * (slotIndex === 0 ? 0 : 38), 60, WORLD - 60);
    const sy = clamp(fountain.y + Math.sin(offsetAngle) * (slotIndex === 0 ? 0 : 38), 60, WORLD - 60);

    return {
      id: String(id),
      playerName: playerName || hData.name,
      heroId: hData.id,
      name: hData.name,
      icon: hData.icon,
      team,
      isBot: Boolean(isBot),
      connected: true,
      x: sx,
      y: sy,
      tx: sx,
      ty: sy,
      z: 2,
      r: 18,
      hp: base.hp,
      maxHp: base.hp,
      mp: base.mp,
      maxMp: base.mp,
      hpRegen: 6,
      mpRegen: 8,
      dmg: base.dmg,
      armor: base.armor ?? 4,
      speed: base.speed,
      range: base.range || 85,
      atkCd: 0,
      atkSpeed: 0,
      lvl: 1,
      xp: 0,
      deadTimer: 0,
      statPoints: 0,
      bonusStatsLvl: 0,
      cd: { q: 0, w: 0, r: 0 },
      extraCd: { e: 0, d: 0 },
      rotTimer: 0,
      castAnimTimer: 0,
      faceAngle: 0,
      speedBoost: 0,
      speedBoostTimer: 0,
      dmgBuff: 0,
      dmgBuffTimer: 0,
      armletActive: false,
      reflectPct: 0,
      shieldHp: 0,
      lifestealPct: 0,
      cdReductionPct: 0,
      dmgMult: 1,
      chiliConsumed: 0,
      buffs: [],
      gold: 700,
      passiveGoldAccum: 0,
      inventory: [null, null, null, null, null, null],
      kills: 0,
      deaths: 0,
      streak: 0,
      lastHitByHeroId: null,
      lastHitTime: -999,
      path: [],
      targetId: null,
      targetBuildingIdx: -1,
      botThinkTimer: 0,
      botLane: ['mid', 'top', 'bot'][slotIndex % 3]
    };
  }

  getHero(heroId) {
    return this.heroes.find(h => h.id === String(heroId));
  }

  emitEvent(evt) {
    this.events.push(evt);
  }

  drainEvents() {
    if (this.events.length === 0) return [];
    const copy = this.events.slice();
    this.events.length = 0;
    return copy;
  }

  spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 35 + Math.random() * 80;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, color });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  showFloatingAlert(x, y, text) {
    this.misses.push({ x, y, life: 0.8, text });
    if (this.misses.length > 60) {
      this.misses.splice(0, this.misses.length - 60);
    }
  }

  spawn3DEffect(type, x, y, color, radius = 100, duration = 0.6, tx = x, ty = y) {
    this.effects.push({ type, x, y, color, radius, duration, life: duration, tx, ty });
  }

  spawnNeutralCamps() {
    JUNGLE_CAMPS.forEach(camp => {
      const occupied = this.neutrals.some(n => n.hp > 0 && n.campId === camp.id);
      if (occupied) return;

      const cfg = {
        small:   { count: 3, hp: 220, dmg: 18, r: 10, bounty: 32, xp: 30, color: '#eab308' },
        medium:  { count: 3, hp: 360, dmg: 28, r: 12, bounty: 52, xp: 50, color: '#f97316' },
        hard:    { count: 3, hp: 520, dmg: 38, r: 14, bounty: 78, xp: 75, color: '#ef4444' },
        ancient: { count: 2, hp: 680, dmg: 48, r: 16, bounty: 110, xp: 95, color: '#a855f7' }
      }[camp.tier];
      if (!cfg) return;

      for (let i = 0; i < cfg.count; i++) {
        const ang = (i / cfg.count) * Math.PI * 2;
        const sx = camp.x + Math.cos(ang) * 28;
        const sy = camp.y + Math.sin(ang) * 28;
        this.neutrals.push({
          id: this._nextUnitId++,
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
          speed: 105,
          range: 45,
          cd: 0,
          bounty: cfg.bounty,
          xp: cfg.xp,
          color: cfg.color
        });
      }
    });
  }

  spawnWave() {
    ['top', 'mid', 'bot'].forEach(lane => {
      let radX, radY, direX, direY;
      if (lane === 'top') { radX = 450; radY = 3300; direX = 3300; direY = 450; }
      else if (lane === 'mid') { radX = 1140; radY = 3315; direX = 3315; direY = 1140; }
      else { radX = 1200; radY = 4050; direX = 4050; direY = 3300; }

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

        this.creeps.push({
          id: this._nextUnitId++,
          team: 'radiant', lane, wp: 1, z: 2,
          x: radCreepX, y: radCreepY,
          r: 11, hp: 260, maxHp: 260, dmg: 26, speed: 100, range: 45, cd: 0, bounty: 40, xp: 40
        });
        this.creeps.push({
          id: this._nextUnitId++,
          team: 'dire', lane, wp: 1, z: 2,
          x: direCreepX, y: direCreepY,
          r: 11, hp: 260, maxHp: 260, dmg: 26, speed: 100, range: 45, cd: 0, bounty: 40, xp: 40
        });
      }
    });
  }

  getEnemyUnitsFor(team) {
    const res = [];
    this.heroes.forEach(h => {
      if (h.team !== team && h.deadTimer <= 0 && h.hp > 0) res.push(h);
    });
    if (this.boss && this.boss.alive && this.boss.hp > 0) res.push(this.boss);
    this.creeps.forEach(c => {
      if (c.team !== team && c.hp > 0) res.push(c);
    });
    this.neutrals.forEach(n => {
      if (n.hp > 0) res.push(n);
    });
    return res;
  }

  isHeroEntity(unit) {
    return Boolean(unit && unit.heroId);
  }

  grantXp(h, amount) {
    if (!h || h.deadTimer > 0) return;
    h.xp += amount;
    while (h.xp >= h.lvl * 100) {
      h.xp -= h.lvl * 100;
      h.lvl++;
      h.statPoints = (h.statPoints || 0) + 1;
      this.recalcHeroStats(h);
      h.hp = h.maxHp;
      h.mp = h.maxMp;
      this.emitEvent({ type: 'HERO_LEVEL_UP', heroId: h.id, lvl: h.lvl });
    }
  }

  handleUnitDeath(victim, killerHero = null) {
    if (!victim) return;

    if (this.isHeroEntity(victim)) {
      if (victim.deadTimer > 0) return;

      // Проверка Эгиды Сметаны (мгновенное воскрешение на месте!)
      const aegisIdx = victim.inventory.findIndex(s => s && s.id === 'aegis_smetana');
      if (aegisIdx !== -1) {
        victim.inventory[aegisIdx] = null;
        this.recalcHeroStats(victim);
        victim.hp = victim.maxHp;
        victim.mp = victim.maxMp;
        victim.deadTimer = 0;
        this.spawnParticles(victim.x, victim.y, '#facc15', 26);
        this.spawn3DEffect('shield', victim.x, victim.y, 0xfacc15, 140, 0.9);
        this.showFloatingAlert(victim.x, victim.y - 30, 'ЭГИДА СМЕТАНЫ: БЕССМЕРТИЕ!');
        return;
      }

      victim.deadTimer = 6 + Math.min(18, victim.lvl);
      victim.hp = 0;
      victim.rotTimer = 0;
      victim.deaths++;

      if (victim.team === 'dire') this.radiantScore++;
      else this.direScore++;

      let credited = killerHero && this.isHeroEntity(killerHero) && killerHero.team !== victim.team
        ? killerHero
        : null;

      if (!credited && victim.lastHitByHeroId && (this.time - victim.lastHitTime) <= 8) {
        const recent = this.getHero(victim.lastHitByHeroId);
        if (recent && recent.team !== victim.team) credited = recent;
      }

      if (credited) {
        const streakBonus = (victim.streak || 0) * 90;
        const killGold = 320 + victim.lvl * 45 + streakBonus;
        victim.streak = 0;
        credited.gold += killGold;
        credited.kills++;
        credited.streak = (credited.streak || 0) + 1;
        this.showFloatingAlert(victim.x, victim.y - 25, `УБИЙСТВО! +${killGold} 💰`);
        this.grantXp(credited, 120 + victim.lvl * 30);
        this.emitEvent({
          type: 'KILL_FEED',
          text: `${credited.icon} ${credited.playerName} (${credited.name}) сразил ${victim.icon} ${victim.playerName} (+${killGold}💰)`,
          killerTeam: credited.team,
          victimTeam: victim.team
        });
      } else {
        this.emitEvent({
          type: 'KILL_FEED',
          text: `${victim.icon} ${victim.playerName} (${victim.name}) пал в бою!`,
          killerTeam: victim.team === 'radiant' ? 'dire' : 'radiant',
          victimTeam: victim.team
        });
      }
      return;
    }

    if (victim === this.boss) {
      this.handleBossDeath(killerHero);
      return;
    }

    if (victim.dead) return;
    victim.dead = true;

    if (victim.type === 'tower' || victim.type === 'barracks') {
      const bonus = victim.type === 'tower' ? 400 : 600;
      const winTeam = victim.team === 'radiant' ? 'dire' : 'radiant';
      this.heroes.forEach(h => {
        if (h.team === winTeam) {
          h.gold += h === killerHero ? bonus : 175;
        }
      });
      if (killerHero) this.showFloatingAlert(victim.x, victim.y - 20, `+${bonus} 💰`);
      const label = victim.type === 'tower' ? 'Башня' : 'Казарма';
      const sideLabel = victim.team === 'radiant' ? 'Света' : 'Тьмы';
      this.emitEvent({
        type: 'KILL_FEED',
        text: `🏰 ${label} ${sideLabel} разрушена!`,
        killerTeam: winTeam,
        victimTeam: victim.team
      });
      return;
    }

    if (killerHero && this.isHeroEntity(killerHero)) {
      let goldGain = 20;
      if (victim.isNeutral) goldGain = Math.round((victim.bounty || 30) * 0.7);
      else goldGain = Math.round((victim.bounty || 36) * 0.55);

      killerHero.gold += goldGain;
      this.showFloatingAlert(victim.x, victim.y - 20, `+${goldGain} 💰`);
      this.grantXp(killerHero, victim.xp || 40);
    }
  }

  dealAttack(attacker, target, dmg) {
    if (!target || target.hp <= 0) return false;
    const attZ = attacker.z ?? getElevation(attacker.x, attacker.y);
    const tgtZ = target.z ?? getElevation(target.x, target.y);

    if (attZ < tgtZ && Math.random() < 0.25) {
      this.misses.push({ x: target.x, y: target.y - 20, life: 0.7, text: 'ПРОМАХ' });
      return false;
    }

    const armor = target.armor || 0;
    const reduction = Math.max(0.25, 1 - armor * 0.03);
    let finalDmg = dmg * reduction;

    // Поглощение урона Руной Щита
    if (this.isHeroEntity(target) && target.shieldHp > 0) {
      const absorbed = Math.min(target.shieldHp, finalDmg);
      target.shieldHp -= absorbed;
      finalDmg -= absorbed;
    }

    target.hp -= finalDmg;

    const attackerHero = this.isHeroEntity(attacker) ? attacker : null;
    if (attackerHero && attackerHero.lifestealPct > 0 && finalDmg > 0) {
      attackerHero.hp = Math.min(attackerHero.maxHp, attackerHero.hp + finalDmg * attackerHero.lifestealPct);
    }
    if (this.isHeroEntity(target) && attackerHero && attackerHero.team !== target.team) {
      target.lastHitByHeroId = attackerHero.id;
      target.lastHitTime = this.time;
    }

    if (this.isHeroEntity(target) && target.reflectPct > 0 && attacker && attacker.hp > 0) {
      const refl = finalDmg * target.reflectPct;
      attacker.hp -= refl;
      if (this.isHeroEntity(attacker)) {
        attacker.lastHitByHeroId = target.id;
        attacker.lastHitTime = this.time;
      }
      this.spawnParticles(attacker.x, attacker.y, '#ef4444', 5);
      if (attacker.hp <= 0) {
        this.handleUnitDeath(attacker, target);
      }
    }

    if (target.hp <= 0) {
      this.handleUnitDeath(target, attackerHero);
    }

    return true;
  }

  applySkillDamage(caster, target, dmg, color) {
    if (!target || target.hp <= 0) return;
    target.hp -= dmg;
    if (this.isHeroEntity(target) && caster && caster.team !== target.team) {
      target.lastHitByHeroId = caster.id;
      target.lastHitTime = this.time;
    }
    this.spawnParticles(target.x, target.y, color, 10);
    if (target.hp <= 0) {
      this.handleUnitDeath(target, caster);
    }
  }

  recalcHeroStats(h) {
    const heroData = getHeroById(h.heroId);
    const base = heroData.stats;
    const bonusLvl = h.bonusStatsLvl || 0;
    const isLateGame = this.time >= 1500;

    const baseDmg = base.dmg + (h.lvl - 1) * 12 + bonusLvl * 4;
    const baseMaxHp = base.hp + (h.lvl - 1) * 90 + bonusLvl * 45;
    const baseMaxMp = base.mp + (h.lvl - 1) * 40 + bonusLvl * 30;
    const baseArmor = (base.armor ?? 4) + bonusLvl * 1;
    const baseSpeed = base.speed + bonusLvl * 3;

    const hpRatio = h.hp / Math.max(1, h.maxHp);
    const mpRatio = h.mp / Math.max(1, h.maxMp);

    h.dmg = baseDmg;
    h.speed = baseSpeed;
    h.armor = baseArmor;
    h.maxHp = baseMaxHp;
    h.maxMp = baseMaxMp;
    h.hpRegen = 6;
    h.mpRegen = 8;
    h.atkSpeed = 0;
    h.reflectPct = 0;

    h.dmgBuffTimer = h.dmgBuffTimer || 0;
    h.lifestealPct = 0;
    h.cdReductionPct = 0;

    let hasArmlet = false;
    h.inventory.forEach(slot => {
      if (!slot) return;
      const item = ITEMS[slot.id];
      if (!item) return;
      if (slot.id === 'armlet') hasArmlet = true;

      const s = item.stats || {};
      const mult = (item.doubleAfter25 && isLateGame) ? 2 : 1;
      if (s.dmg) h.dmg += s.dmg * mult;
      if (s.speed) h.speed += s.speed * mult;
      if (s.armor) h.armor += s.armor * mult;
      if (s.maxHp) h.maxHp += s.maxHp * mult;
      if (s.maxMp) h.maxMp += s.maxMp * mult;
      if (s.hpRegen) h.hpRegen += s.hpRegen * mult;
      if (s.mpRegen) h.mpRegen += s.mpRegen * mult;
      if (s.atkSpeed) h.atkSpeed += s.atkSpeed * mult;
    });

    if (!hasArmlet) h.armletActive = false;
    if (h.armletActive) {
      h.dmg += 25;
      h.armor += 5;
      h.maxHp += 250;
      h.hpRegen -= 25;
    }

    let dmgMult = 1;
    h.buffs.forEach(b => {
      if (b.hpRegen) h.hpRegen += b.hpRegen;
      if (b.mpRegen) h.mpRegen += b.mpRegen;
      if (b.speed) h.speed += b.speed;
      if (b.armor) h.armor += b.armor;
      if (b.atkSpeed) h.atkSpeed += b.atkSpeed;
      if (b.reflectPct) h.reflectPct = Math.max(h.reflectPct, b.reflectPct);
      if (b.dmgMult) dmgMult = Math.max(dmgMult, b.dmgMult);
      if (b.lifesteal) h.lifestealPct = Math.max(h.lifestealPct, b.lifesteal);
      if (b.cdRed) h.cdReductionPct = Math.max(h.cdReductionPct, b.cdRed);
    });

    if (h.chiliConsumed) {
      h.dmg += 35 * h.chiliConsumed;
      h.maxHp += 300 * h.chiliConsumed;
      h.atkSpeed += 20 * h.chiliConsumed;
    }

    if (h.speedBoostTimer > 0 && h.speedBoost) h.speed += h.speedBoost;
    if (h.dmgBuffTimer > 0 && h.dmgBuff) h.dmg += h.dmgBuff;
    h.dmg = Math.round(h.dmg * dmgMult);

    if (h.deadTimer <= 0) {
      h.hp = Math.min(h.maxHp, Math.max(1, h.maxHp * hpRatio));
      h.mp = Math.min(h.maxMp, Math.max(0, h.maxMp * mpRatio));
    }
    this.emitEvent({ type: 'STATS_UPDATED', heroId: h.id });
  }

  nearSecretShop(h) {
    return dist(h, SECRET_SHOPS.radiant) <= 220 || dist(h, SECRET_SHOPS.dire) <= 220;
  }

  itemRequiresSecretShop(item) {
    if (!item) return false;
    if (item.secretOnly) return true;
    if (item.recipe && item.recipe.some(rid => ITEMS[rid] && ITEMS[rid].secretOnly)) return true;
    return false;
  }

  findEnemyTargetAtPoint(team, px, py) {
    const pt = { x: px, y: py };
    let best = null;
    let bestD = Infinity;

    this.getEnemyUnitsFor(team).forEach(u => {
      const d = dist(pt, u);
      if (d <= Math.max(36, (u.r || 16) + 18) && d < bestD) {
        bestD = d;
        best = { kind: 'unit', id: u.id, unit: u };
      }
    });

    if (!best) {
      this.buildings.forEach((b, idx) => {
        if (b.team !== team && b.hp > 0) {
          const d = dist(pt, b);
          if (d <= Math.max(46, b.r + 18) && d < bestD) {
            bestD = d;
            best = { kind: 'building', idx, unit: b };
          }
        }
      });
    }
    return best;
  }

  issueMove(heroId, tx, ty, opts = {}) {
    const h = this.getHero(heroId);
    if (!h || this.over || h.deadTimer > 0) return;
    const gx = clamp(Number(tx) || h.x, 40, WORLD - 40);
    const gy = clamp(Number(ty) || h.y, 40, WORLD - 40);

    if (opts.append && h.path && h.path.length > 0) {
      const tail = h.path[h.path.length - 1];
      const seg = findPath(tail, { x: gx, y: gy }, this.buildings);
      h.path = h.path.concat(seg).slice(0, 24);
      h.targetId = null;
      h.targetBuildingIdx = -1;
      return;
    }

    const clickedEnemy = this.findEnemyTargetAtPoint(h.team, gx, gy);
    if (clickedEnemy) {
      if (clickedEnemy.kind === 'unit') {
        h.targetId = clickedEnemy.id;
        h.targetBuildingIdx = -1;
      } else {
        h.targetId = null;
        h.targetBuildingIdx = clickedEnemy.idx;
      }
      const target = clickedEnemy.unit;
      if (dist(h, target) <= h.range + target.r - 4) {
        h.path = [];
        h.tx = h.x;
        h.ty = h.y;
      } else {
        h.path = findPath(h, { x: target.x, y: target.y }, this.buildings);
        if (h.path.length > 0) {
          h.tx = h.path[0].x;
          h.ty = h.path[0].y;
        }
      }
      return;
    }

    h.targetId = null;
    h.targetBuildingIdx = -1;
    h.path = findPath(h, { x: gx, y: gy }, this.buildings);
    if (h.path.length > 0) {
      h.tx = h.path[0].x;
      h.ty = h.path[0].y;
    }
  }

  upgradeAttributes(heroId) {
    const h = this.getHero(heroId);
    if (!h || this.over || !h.statPoints || h.statPoints <= 0) return;
    h.statPoints--;
    h.bonusStatsLvl = (h.bonusStatsLvl || 0) + 1;
    this.recalcHeroStats(h);
    h.hp = Math.min(h.maxHp, h.hp + 45);
    h.mp = Math.min(h.maxMp, h.mp + 30);
    this.showFloatingAlert(h.x, h.y - 25, '+2 ко всем характеристикам!');
  }

  buyItem(heroId, id) {
    const h = this.getHero(heroId);
    const item = ITEMS[id];
    if (!h || !item || this.over) return;

    if (this.itemRequiresSecretShop(item) && !this.nearSecretShop(h)) {
      this.emitEvent({ type: 'SHOP_NOTIFY', heroId: h.id, message: 'Нужен Секретный торговец в лесу!' });
      return;
    }

    if (item.isConsumable && item.maxStack > 1) {
      const existingSlot = h.inventory.find(s => s && s.id === id && s.count < item.maxStack);
      if (existingSlot) {
        if (h.gold < item.cost) return;
        h.gold -= item.cost;
        existingSlot.count = Math.min(item.maxStack, existingSlot.count + (item.initialCharges || 1));
        this.recalcHeroStats(h);
        return;
      }
    }

    const ownedIndices = [];
    let discount = 0;
    if (item.recipe && item.recipe.length > 0) {
      const tempIds = h.inventory.map(slot => (slot ? slot.id : null));
      item.recipe.forEach(reqId => {
        const idx = tempIds.indexOf(reqId);
        if (idx !== -1 && ITEMS[reqId]) {
          ownedIndices.push(idx);
          discount += ITEMS[reqId].cost;
          tempIds[idx] = null;
        }
      });
    }

    const finalCost = Math.max(0, item.cost - discount);
    if (h.gold < finalCost) return;

    const targetSlotIdx = ownedIndices.length > 0
      ? Math.min(...ownedIndices)
      : h.inventory.findIndex(s => s === null);

    if (targetSlotIdx === -1) {
      this.emitEvent({ type: 'SHOP_NOTIFY', heroId: h.id, message: 'Инвентарь полон (6 слотов)!' });
      return;
    }

    h.gold -= finalCost;
    ownedIndices.forEach(idx => { h.inventory[idx] = null; });
    h.inventory[targetSlotIdx] = { id, count: item.initialCharges || 1, cd: 0 };
    this.recalcHeroStats(h);
  }

  sellItem(heroId, slotIndex) {
    const h = this.getHero(heroId);
    if (!h || this.over) return;
    const slot = h.inventory[slotIndex];
    if (!slot || !ITEMS[slot.id]) return;

    const item = ITEMS[slot.id];
    const ratio = item.isConsumable ? (slot.count / (item.initialCharges || 1)) : 1;
    h.gold += Math.floor(item.cost * 0.5 * ratio);
    h.inventory[slotIndex] = null;
    this.recalcHeroStats(h);
  }

  useItem(heroId, slotIndex, cursorPt = null) {
    const h = this.getHero(heroId);
    if (!h || this.over || h.deadTimer > 0) return;
    const slot = h.inventory[slotIndex];
    if (!slot) return;

    const item = ITEMS[slot.id];
    if (!item || !item.active || slot.cd > 0) return;
    const act = item.active;

    if (act.type === 'buff') {
      h.buffs = h.buffs.filter(b => b.id !== item.id);
      h.buffs.push({
        id: item.id,
        hpRegen: act.hpRegen || 0,
        mpRegen: act.mpRegen || 0,
        speed: act.speed || 0,
        reflectPct: act.reflectPct || 0,
        timer: act.duration
      });
      this.spawnParticles(h.x, h.y, act.color || '#4ade80', 12);
      this.showFloatingAlert(h.x, h.y - 25, act.label || item.name);
    } else if (act.type === 'instant_mp') {
      h.mp = Math.min(h.maxMp, h.mp + act.amount);
      this.spawnParticles(h.x, h.y, act.color || '#38bdf8', 12);
      this.showFloatingAlert(h.x, h.y - 25, act.label);
    } else if (act.type === 'instant_both') {
      h.hp = Math.min(h.maxHp, h.hp + act.hp);
      h.mp = Math.min(h.maxMp, h.mp + act.mp);
      this.spawnParticles(h.x, h.y, act.color || '#f43f5e', 14);
      this.showFloatingAlert(h.x, h.y - 25, act.label);
    } else if (act.type === 'toggle_armlet') {
      h.armletActive = !h.armletActive;
      this.showFloatingAlert(h.x, h.y - 25, h.armletActive ? 'АРМЛЕТ ВКЛ!' : 'АРМЛЕТ ВЫКЛ');
    } else if (act.type === 'teleport') {
      const teamFountain = FOUNTAINS[h.team] || FOUNTAINS.radiant;
      let dest = { x: teamFountain.x, y: teamFountain.y };
      if (cursorPt) {
        let bestDist = 450;
        this.buildings.forEach(b => {
          if (b.team === h.team && b.hp > 0) {
            const d = dist(cursorPt, b);
            if (d < bestDist) {
              bestDist = d;
              dest = { x: b.x, y: clamp(b.y + (h.team === 'radiant' ? 45 : -45), 50, WORLD - 50) };
            }
          }
        });
      }
      this.spawnParticles(h.x, h.y, '#38bdf8', 16);
      h.x = dest.x;
      h.y = dest.y;
      h.tx = dest.x;
      h.ty = dest.y;
      h.z = getElevation(h.x, h.y);
      this.spawnParticles(h.x, h.y, '#38bdf8', 16);
      this.showFloatingAlert(h.x, h.y - 25, 'ТЕЛЕПОРТ!');
    } else if (act.type === 'consume_perm_buff') {
      h.chiliConsumed = (h.chiliConsumed || 0) + 1;
      h.hp += 300;
      this.spawnParticles(h.x, h.y, '#ef4444', 18);
      this.showFloatingAlert(h.x, h.y - 28, 'ПЕРЧИК ПОГЛОЩЁН: +35 УРОН, +300 HP!');
    } else if (act.type === 'refresh_skills') {
      h.cd = { q: 0, w: 0, r: 0 };
      h.extraCd = { e: 0, d: 0 };
      this.spawnParticles(h.x, h.y, '#a855f7', 20);
      this.showFloatingAlert(h.x, h.y - 28, 'СКИЛЛЫ ПЕРЕЗАРЯЖЕНЫ!');
    }

    slot.cd = item.cd || 0;
    if (item.isConsumable) {
      slot.count--;
      if (slot.count <= 0) h.inventory[slotIndex] = null;
    }
    this.recalcHeroStats(h);
  }

  findTargetNearCursor(caster, maxRange, cursorWorldPt) {
    const targets = this.getEnemyUnitsFor(caster.team).filter(u => u.hp > 0);
    if (cursorWorldPt) {
      let nearestCursor = null;
      let bestCursorDist = Infinity;
      targets.forEach(u => {
        const dc = dist(cursorWorldPt, u);
        if (dc <= 115 && dc < bestCursorDist && dist(caster, u) <= maxRange) {
          bestCursorDist = dc;
          nearestCursor = u;
        }
      });
      if (nearestCursor) return nearestCursor;
    }

    let nearestHero = null;
    let bestHeroDist = Infinity;
    targets.forEach(u => {
      const d = dist(caster, u);
      if (d < bestHeroDist && d <= maxRange) {
        bestHeroDist = d;
        nearestHero = u;
      }
    });
    return nearestHero;
  }

  castSkill(heroId, slot, cursorWorldPt = null) {
    const h = this.getHero(heroId);
    if (!h || this.over || h.deadTimer > 0) return;

    const hData = getHeroById(h.heroId);
    const s = String(slot || '').toLowerCase();
    const cdMult = 1 - (h.cdReductionPct || 0);

    if (s === 'q') {
      if (h.cd.q > 0 || h.mp < 50) return;
      h.mp -= 50;
      h.cd.q = 5 * cdMult;
      const type = hData.archetypes.q;

      if (type === 'hook') {
        const pt = cursorWorldPt || { x: h.tx, y: h.ty };
        const dx = pt.x - h.x;
        const dy = pt.y - h.y;
        const angle = (Math.hypot(dx, dy) > 4) ? Math.atan2(dy, dx) : Math.atan2(h.ty - h.y, h.tx - h.x);
        this.hooks.push({
          id: this._nextHookId++,
          ownerId: h.id,
          heroId: h.heroId,
          team: h.team,
          x: h.x,
          y: h.y,
          vx: Math.cos(angle) * 560,
          vy: Math.sin(angle) * 560,
          life: 0.85
        });
        h.faceAngle = Math.atan2(Math.cos(angle), Math.sin(angle));
        h.castAnimTimer = 0.4;
      } else if (type === 'blink') {
        const oldX = h.x;
        const oldY = h.y;
        const pt = cursorWorldPt || { x: h.tx, y: h.ty };
        const dx = pt.x - h.x;
        const dy = pt.y - h.y;
        const d = Math.hypot(dx, dy);
        h.faceAngle = Math.atan2(dx, dy);
        h.castAnimTimer = 0.35;
        if (d > 320) moveWithHeight(h, h.x + (dx / d) * 320, h.y + (dy / d) * 320);
        else moveWithHeight(h, pt.x, pt.y);
        h.tx = h.x;
        h.ty = h.y;
        h.path = [];
        this.spawn3DEffect('blink', oldX, oldY, 0x38bdf8, 55, 0.55);
        this.spawn3DEffect('blink', h.x, h.y, 0xa855f7, 65, 0.55);
      } else {
        const pt = cursorWorldPt || { x: h.tx, y: h.ty };
        h.faceAngle = Math.atan2(pt.x - h.x, pt.y - h.y);
        h.castAnimTimer = 0.45;
        this.spawnParticles(pt.x, pt.y, '#fbbf24', 18);
        this.spawn3DEffect('shrapnel', pt.x, pt.y, 0xf97316, 180, 1.1, h.x, h.y);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(u, pt) < 180) this.applySkillDamage(h, u, 150, '#ef4444');
        });
      }
      return;
    }

    if (s === 'w') {
      if (h.cd.w > 0 || h.mp < 45) return;
      h.mp -= 45;
      h.cd.w = 7 * cdMult;
      const type = hData.archetypes.w;

      if (type === 'rot') {
        h.rotTimer = 4;
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('rot', h.x, h.y, 0x84cc16, 105, 4.0);
      } else if (type === 'dash') {
        h.speedBoost = 95;
        h.speedBoostTimer = 3.5;
        h.castAnimTimer = 0.25;
        this.recalcHeroStats(h);
        this.spawn3DEffect('dash', h.x, h.y, 0x38bdf8, 65, 0.65);
      } else {
        h.hp = Math.min(h.maxHp, h.hp + 140);
        h.castAnimTimer = 0.35;
        this.spawn3DEffect('shield', h.x, h.y, 0xc084fc, 140, 0.8);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(h, u) < 140) this.applySkillDamage(h, u, 115, '#22d3ee');
        });
      }
      return;
    }

    if (s === 'e') {
      if (h.extraCd.e > 0 || h.mp < 50) return;
      h.mp -= 50;
      h.extraCd.e = 8 * cdMult;
      const type = hData.archetypes.e;

      if (type === 'heal') {
        h.hp = Math.min(h.maxHp, h.hp + 150);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('heal', h.x, h.y, 0x10b981, 100, 0.75);
        this.showFloatingAlert(h.x, h.y - 20, '+150 HP');
      } else if (type === 'heal_mp') {
        h.hp = Math.min(h.maxHp, h.hp + 110);
        h.mp = Math.min(h.maxMp, h.mp + 110);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('heal', h.x, h.y, 0x38bdf8, 100, 0.75);
        this.showFloatingAlert(h.x, h.y - 20, '+110 HP / +110 MP');
      } else if (type === 'shield_buff') {
        h.hp = Math.min(h.maxHp, h.hp + 180);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('shield', h.x, h.y, 0xfacc15, 110, 0.8);
        this.showFloatingAlert(h.x, h.y - 20, 'Щит +180 HP');
      } else if (type === 'dmg_buff') {
        h.dmgBuff = 25;
        h.dmgBuffTimer = 5.0;
        h.castAnimTimer = 0.35;
        this.recalcHeroStats(h);
        this.spawn3DEffect('dmg_buff', h.x, h.y, 0xf97316, 95, 0.85);
        this.showFloatingAlert(h.x, h.y - 20, '+25 Урон!');
      } else if (type === 'gold_bonus') {
        h.gold += 85;
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('gold_bonus', h.x, h.y, 0xfacc15, 90, 0.8);
        this.showFloatingAlert(h.x, h.y - 20, '+85 💰 Чаевые!');
      } else if (type === 'dash') {
        h.speedBoost = 80;
        h.speedBoostTimer = 3.0;
        h.castAnimTimer = 0.25;
        this.recalcHeroStats(h);
        this.spawn3DEffect('dash', h.x, h.y, 0x4ade80, 70, 0.6);
        this.showFloatingAlert(h.x, h.y - 20, 'Ускорение!');
      } else {
        h.castAnimTimer = 0.35;
        this.spawn3DEffect('pulse', h.x, h.y, 0x3b82f6, 150, 0.65);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(h, u) <= 150) this.applySkillDamage(h, u, 125, '#3b82f6');
        });
      }
      return;
    }

    if (s === 'd') {
      if (h.extraCd.d > 0 || h.mp < 50) return;
      h.mp -= 50;
      h.extraCd.d = 10 * cdMult;
      const type = hData.archetypes.d;

      if (type === 'knockback') {
        h.castAnimTimer = 0.4;
        this.spawn3DEffect('knockback', h.x, h.y, 0xf59e0b, 170, 0.65);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(h, u) <= 170) {
            const a = Math.atan2(u.y - h.y, u.x - h.x);
            u.x = clamp(u.x + Math.cos(a) * 90, 40, WORLD - 40);
            u.y = clamp(u.y + Math.sin(a) * 90, 40, WORLD - 40);
            u.z = getElevation(u.x, u.y);
            this.applySkillDamage(h, u, 130, '#f59e0b');
          }
        });
        this.showFloatingAlert(h.x, h.y - 20, 'Отталкивание!');
      } else if (type === 'mana_restore' || type === 'heal_mp') {
        h.mp = Math.min(h.maxMp, h.mp + 160);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('heal', h.x, h.y, 0x38bdf8, 100, 0.75);
        this.showFloatingAlert(h.x, h.y - 20, '+160 MP');
      } else if (type === 'cleanse') {
        h.hp = Math.min(h.maxHp, h.hp + 100);
        h.speedBoost = 60;
        h.speedBoostTimer = 2.5;
        h.castAnimTimer = 0.3;
        this.recalcHeroStats(h);
        this.spawn3DEffect('cleanse', h.x, h.y, 0x67e8f9, 100, 0.7);
        this.showFloatingAlert(h.x, h.y - 20, 'Снятие эффектов!');
      } else if (type === 'blink') {
        const oldX = h.x;
        const oldY = h.y;
        const pt = cursorWorldPt || { x: h.tx, y: h.ty };
        const dx = pt.x - h.x;
        const dy = pt.y - h.y;
        const d = Math.hypot(dx, dy);
        h.faceAngle = Math.atan2(dx, dy);
        h.castAnimTimer = 0.35;
        if (d > 240) moveWithHeight(h, h.x + (dx / d) * 240, h.y + (dy / d) * 240);
        else moveWithHeight(h, pt.x, pt.y);
        h.tx = h.x;
        h.ty = h.y;
        h.path = [];
        this.spawn3DEffect('blink', oldX, oldY, 0x22d3ee, 50, 0.5);
        this.spawn3DEffect('blink', h.x, h.y, 0x22d3ee, 60, 0.5);
      } else if (type === 'hook') {
        const pt = cursorWorldPt || { x: h.tx, y: h.ty };
        const dx = pt.x - h.x;
        const dy = pt.y - h.y;
        const angle = (Math.hypot(dx, dy) > 4) ? Math.atan2(dy, dx) : Math.atan2(h.ty - h.y, h.tx - h.x);
        h.faceAngle = Math.atan2(Math.cos(angle), Math.sin(angle));
        h.castAnimTimer = 0.4;
        this.hooks.push({
          id: this._nextHookId++,
          ownerId: h.id,
          heroId: h.heroId,
          team: h.team,
          x: h.x,
          y: h.y,
          vx: Math.cos(angle) * 520,
          vy: Math.sin(angle) * 520,
          life: 0.75
        });
      } else if (type === 'burn_mp') {
        h.castAnimTimer = 0.4;
        this.spawn3DEffect('burn_mp', h.x, h.y, 0x38bdf8, 170, 0.7);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(h, u) <= 170) {
            if (typeof u.mp === 'number') u.mp = Math.max(0, u.mp - 140);
            this.applySkillDamage(h, u, 110, '#38bdf8');
          }
        });
        this.showFloatingAlert(h.x, h.y - 20, 'Выжигание маны!');
      } else if (type === 'dash') {
        h.speedBoost = 80;
        h.speedBoostTimer = 3.0;
        h.castAnimTimer = 0.25;
        this.recalcHeroStats(h);
        this.spawn3DEffect('dash', h.x, h.y, 0x4ade80, 70, 0.6);
      } else if (type === 'dmg_buff') {
        h.dmgBuff = 25;
        h.dmgBuffTimer = 5.0;
        h.castAnimTimer = 0.35;
        this.recalcHeroStats(h);
        this.spawn3DEffect('dmg_buff', h.x, h.y, 0xf97316, 95, 0.85);
        this.showFloatingAlert(h.x, h.y - 20, '+25 Урон!');
      } else if (type === 'heal') {
        h.hp = Math.min(h.maxHp, h.hp + 150);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('heal', h.x, h.y, 0x10b981, 100, 0.75);
        this.showFloatingAlert(h.x, h.y - 20, '+150 HP');
      } else if (type === 'shield_buff') {
        h.hp = Math.min(h.maxHp, h.hp + 180);
        h.castAnimTimer = 0.3;
        this.spawn3DEffect('shield', h.x, h.y, 0xfacc15, 110, 0.8);
        this.showFloatingAlert(h.x, h.y - 20, 'Щит +180 HP');
      } else {
        h.castAnimTimer = 0.35;
        this.spawn3DEffect('pulse', h.x, h.y, 0x3b82f6, 160, 0.65);
        let damaged = 0;
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (dist(h, u) <= 160) {
            this.applySkillDamage(h, u, 145, '#3b82f6');
            damaged++;
          }
        });
        this.showFloatingAlert(h.x, h.y - 20, damaged > 0 ? `145 урон (${damaged})` : 'Нет врагов рядом');
      }
      return;
    }

    if (s === 'r') {
      if (h.cd.r > 0 || h.mp < 100) return;
      const type = hData.archetypes.r;
      const maxRange = type === 'snipe' ? 460 : 280;
      const target = this.findTargetNearCursor(h, maxRange, cursorWorldPt);
      if (!target) {
        this.showFloatingAlert(h.x, h.y - 25, 'НЕТ ЦЕЛИ!');
        this.spawn3DEffect('range_warn', h.x, h.y, 0xef4444, maxRange, 0.45);
        return;
      }

      h.mp -= 100;
      h.cd.r = 14 * cdMult;
      h.faceAngle = Math.atan2(target.x - h.x, target.y - h.y);
      h.castAnimTimer = 0.5;

      if (type === 'bite') {
        this.applySkillDamage(h, target, 280, '#ef4444');
        h.hp = Math.min(h.maxHp, h.hp + 260);
        this.spawnParticles(target.x, target.y, '#ef4444', 20);
        this.spawn3DEffect('bite', target.x, target.y, 0xef4444, 75, 0.75, h.x, h.y);
      } else if (type === 'snipe') {
        this.applySkillDamage(h, target, 450, '#ef4444');
        this.spawn3DEffect('snipe', h.x, h.y, 0xef4444, 28, 0.7, target.x, target.y);
      } else {
        this.applySkillDamage(h, target, 360, '#ef4444');
        this.spawn3DEffect('aoe_ult', target.x, target.y, 0xa855f7, 170, 0.9, h.x, h.y);
        this.getEnemyUnitsFor(h.team).forEach(u => {
          if (u !== target && dist(target, u) < 170) this.applySkillDamage(h, u, 260, '#ef4444');
        });
      }
    }
  }

  step(dt) {
    if (this.over) return;

    this.time += dt;
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.spawnWave();
      this.waveTimer = 25;
    }

    this.campRespawnTimer -= dt;
    if (this.campRespawnTimer <= 0) {
      this.spawnNeutralCamps();
      this.campRespawnTimer = 60;
    }

    if (!this._lateGameApplied && this.time >= 1500) {
      this._lateGameApplied = true;
      this.heroes.forEach(h => {
        this.recalcHeroStats(h);
        this.showFloatingAlert(h.x, h.y - 30, '25:00 — СТАТЫ АРТЕФАКТОВ x2!');
      });
    }

    const goldPerSec = 6 + Math.floor(this.time / 600);
    this.heroes.forEach(h => this.updateHero(h, dt, goldPerSec));
    this.updateRunes(dt);
    this.updateBoss(dt);
    this.updateHooks(dt);
    this.updateNeutrals(dt);
    this.updateCreeps(dt);
    this.updateBuildings(dt);
    this.checkVictoryCondition();
    this.updateParticlesAndEffects(dt);
  }

  spawnRunesByKind(kind) {
    RUNE_SPOTS.filter(s => s.kind === kind).forEach(spot => {
      this.runes = this.runes.filter(r => r.spotId !== spot.id);
      const def = kind === 'bounty'
        ? RUNE_TYPES.bounty
        : RUNE_TYPES[POWER_RUNE_POOL[Math.floor(Math.random() * POWER_RUNE_POOL.length)]];

      this.runes.push({
        spotId: spot.id,
        type: def.type,
        name: def.name,
        color: def.color,
        x: spot.x,
        y: spot.y
      });
    });
  }

  updateRunes(dt) {
    this.bountyRuneTimer -= dt;
    if (this.bountyRuneTimer <= 0) {
      this.spawnRunesByKind('bounty');
      this.bountyRuneTimer = 180;
    }

    this.powerRuneTimer -= dt;
    if (this.powerRuneTimer <= 0) {
      this.spawnRunesByKind('power');
      this.powerRuneTimer = 120;
    }

    for (let i = this.runes.length - 1; i >= 0; i--) {
      const r = this.runes[i];
      const picker = this.heroes.find(h => h.deadTimer <= 0 && h.hp > 0 && dist(h, r) <= 58);
      if (picker) {
        this.activateRuneForHero(picker, r);
        this.runes.splice(i, 1);
      }
    }
  }

  activateRuneForHero(h, rune) {
    const def = RUNE_TYPES[rune.type];
    if (!def) return;
    this.spawnParticles(rune.x, rune.y, rune.color, 18);
    this.spawn3DEffect('pulse', h.x, h.y, rune.color, 95, 0.7);

    if (rune.type === 'bounty') {
      const goldBonus = 120 + Math.floor(this.time / 60) * 18;
      h.gold += goldBonus;
      this.showFloatingAlert(h.x, h.y - 28, `РУНА БОГАТСТВА: +${goldBonus} 💰`);
      return;
    }

    h.buffs = h.buffs.filter(b => b.id !== `rune_${rune.type}`);
    h.buffs.push({
      id: `rune_${rune.type}`,
      hpRegen: def.hpRegen || 0,
      mpRegen: def.mpRegen || 0,
      speed: def.speed || 0,
      armor: def.armor || 0,
      atkSpeed: def.atkSpeed || 0,
      dmgMult: def.dmgMult || 1,
      lifesteal: def.lifesteal || 0,
      cdRed: def.cdRed || 0,
      timer: def.duration
    });

    if (def.shieldPct) {
      h.shieldHp = Math.round(h.maxHp * def.shieldPct);
    }

    this.recalcHeroStats(h);
    this.showFloatingAlert(h.x, h.y - 28, `РУНА: ${rune.name.toUpperCase()}!`);
  }

  grantBossDrops(h) {
    if (!h) return;
    const dropList = ['aegis_smetana', 'butter_cheese'];
    if (this.boss.deaths === 2) dropList.push('chili_shard');
    if (this.boss.deaths >= 3) dropList.push('glutton_orb');

    let placed = 0;
    dropList.forEach(itemId => {
      const freeIdx = h.inventory.findIndex(s => s === null);
      if (freeIdx !== -1) {
        h.inventory[freeIdx] = {
          id: itemId,
          count: 1,
          cd: 0,
          expiresAt: itemId === 'aegis_smetana' ? this.time + 300 : null
        };
        placed++;
      }
    });

    this.recalcHeroStats(h);
    if (placed < dropList.length) {
      this.emitEvent({ type: 'SHOP_NOTIFY', heroId: h.id, message: 'Освободите слот для трофеев Царя-Пельменя!' });
    }
  }

  handleBossDeath(killerHero) {
    const b = this.boss;
    if (!b.alive) return;
    b.alive = false;
    b.deaths++;
    b.respawnTimer = 480;
    const bounty = 550 + b.deaths * 150;

    if (killerHero && this.isHeroEntity(killerHero)) {
      killerHero.gold += bounty;
      this.grantXp(killerHero, 450);
      this.grantBossDrops(killerHero);
      this.emitEvent({
        type: 'KILL_FEED',
        text: `👑 ${killerHero.icon} ${killerHero.playerName} сразил Царя-Пельменя (+${bounty}💰)!`,
        killerTeam: killerHero.team,
        victimTeam: killerHero.team === 'radiant' ? 'dire' : 'radiant'
      });
    } else {
      this.emitEvent({
        type: 'KILL_FEED',
        text: `👑 Царь-Пельмень повержен!`,
        killerTeam: 'radiant',
        victimTeam: 'dire'
      });
    }

    this.spawnParticles(b.x, b.y, '#facc15', 30);
    this.spawn3DEffect('aoe_ult', b.x, b.y, 0xfacc15, 220, 1.0);
    this.showFloatingAlert(b.x, b.y - 30, `ЦАРЬ-ПЕЛЬМЕНЬ ПОВЕРЖЕН! +${bounty} 💰`);
  }

  updateBoss(dt) {
    // Проверка истечения Эгиды Сметаны у всех героев
    this.heroes.forEach(h => {
      const aegisIdx = h.inventory.findIndex(s => s && s.id === 'aegis_smetana' && s.expiresAt && this.time >= s.expiresAt);
      if (aegisIdx !== -1) {
        h.inventory[aegisIdx] = null;
        h.hp = h.maxHp;
        h.mp = h.maxMp;
        this.recalcHeroStats(h);
        this.showFloatingAlert(h.x, h.y - 28, 'Эгида Сметаны истекла (HP/MP восстановлены)');
      }
    });

    const b = this.boss;
    if (!b.alive) {
      b.respawnTimer -= dt;
      if (b.respawnTimer <= 0) {
        b.alive = true;
        b.maxHp = 4200 + b.deaths * 1400;
        b.hp = b.maxHp;
        b.dmg = 95 + b.deaths * 28;
        b.armor = 14 + b.deaths * 3;
        b.x = b.homeX;
        b.y = b.homeY;
        this.emitEvent({ type: 'KILL_FEED', text: '🥟 Царь-Пельмень возродился в пещере!', killerTeam: 'dire', victimTeam: 'radiant' });
      }
      return;
    }

    const minuteScale = Math.floor(this.time / 60);
    const targetMaxHp = 4200 + b.deaths * 1400 + minuteScale * 110;
    if (targetMaxHp > b.maxHp) {
      const diff = targetMaxHp - b.maxHp;
      b.maxHp = targetMaxHp;
      b.hp += diff;
    }

    if (b.atkCd > 0) b.atkCd -= dt;
    if (b.slamCd > 0) b.slamCd -= dt;

    if (b.hp <= 0) {
      this.handleBossDeath(null);
      return;
    }

    const distFromHome = Math.hypot(b.x - b.homeX, b.y - b.homeY);
    const heroesInPit = this.heroes.filter(h => h.deadTimer <= 0 && h.hp > 0 && dist(h, BOSS_PIT) <= BOSS_PIT.r + 30);
    heroesInPit.sort((a, c) => dist(b, a) - dist(b, c));
    const targetHero = heroesInPit[0] || null;

    if (targetHero && distFromHome <= BOSS_PIT.leashRadius) {
      const dHero = dist(b, targetHero);
      if (b.slamCd <= 0 && dHero <= 155) {
        b.slamCd = 7;
        heroesInPit.forEach(h => {
          if (dist(b, h) <= 165) this.dealAttack(b, h, b.dmg * 1.45);
        });
        this.spawn3DEffect('knockback', b.x, b.y, 0xf97316, 165, 0.6);
        this.showFloatingAlert(b.x, b.y - 25, 'ПЕЛЬМЕННЫЙ СЛЭМ!');
      } else if (dHero <= b.range + targetHero.r) {
        if (b.atkCd <= 0) {
          b.atkCd = 1.15;
          this.dealAttack(b, targetHero, b.dmg);
          this.spawnParticles(targetHero.x, targetHero.y, '#ef4444', 8);
        }
      } else {
        const a = Math.atan2(targetHero.y - b.y, targetHero.x - b.x);
        b.x += Math.cos(a) * b.speed * dt;
        b.y += Math.sin(a) * b.speed * dt;
      }
    } else {
      if (distFromHome > 8) {
        const a = Math.atan2(b.homeY - b.y, b.homeX - b.x);
        b.x += Math.cos(a) * (b.speed * 1.4) * dt;
        b.y += Math.sin(a) * (b.speed * 1.4) * dt;
      }
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.12 * dt);
    }
  }

  updateHero(h, dt, goldPerSec) {
    // Пассивное золото
    h.passiveGoldAccum += goldPerSec * dt;
    if (h.passiveGoldAccum >= 1) {
      const whole = Math.floor(h.passiveGoldAccum);
      h.gold += whole;
      h.passiveGoldAccum -= whole;
    }

    // Кулдауны предметов и баффы
    h.inventory.forEach(slot => {
      if (slot && slot.cd > 0) slot.cd = Math.max(0, slot.cd - dt);
    });
    if (h.buffs.length > 0) {
      const before = h.buffs.length;
      h.buffs.forEach(b => { b.timer -= dt; });
      h.buffs = h.buffs.filter(b => b.timer > 0);
      if (h.buffs.length !== before) this.recalcHeroStats(h);
    }

    if (h.deadTimer > 0) {
      h.deadTimer -= dt;
      if (h.deadTimer <= 0) {
        const f = FOUNTAINS[h.team] || FOUNTAINS.radiant;
        h.x = f.x;
        h.y = f.y;
        h.tx = f.x;
        h.ty = f.y;
        h.z = 2;
        this.recalcHeroStats(h);
        h.hp = h.maxHp;
        h.mp = h.maxMp;
      }
      return;
    }

    h.hp = Math.min(h.maxHp, h.hp + dt * h.hpRegen);
    h.mp = Math.min(h.maxMp, h.mp + dt * h.mpRegen);
    if (h.hp <= 0) {
      this.handleUnitDeath(h, null);
      return;
    }

    const teamFountain = FOUNTAINS[h.team] || FOUNTAINS.radiant;
    if (dist(h, teamFountain) <= teamFountain.r) {
      h.hp = Math.min(h.maxHp, h.hp + dt * 140);
      h.mp = Math.min(h.maxMp, h.mp + dt * 95);
    }

    ['q', 'w', 'r'].forEach(k => { if (h.cd[k] > 0) h.cd[k] = Math.max(0, h.cd[k] - dt); });
    h.extraCd.e = Math.max(0, h.extraCd.e - dt);
    h.extraCd.d = Math.max(0, h.extraCd.d - dt);
    if (h.atkCd > 0) h.atkCd = Math.max(0, h.atkCd - dt);
    if (h.castAnimTimer > 0) h.castAnimTimer = Math.max(0, h.castAnimTimer - dt);

    if (h.speedBoostTimer > 0) {
      h.speedBoostTimer -= dt;
      if (h.speedBoostTimer <= 0) {
        h.speedBoost = 0;
        this.recalcHeroStats(h);
      }
    }
    if (h.dmgBuffTimer > 0) {
      h.dmgBuffTimer -= dt;
      if (h.dmgBuffTimer <= 0) {
        h.dmgBuff = 0;
        this.recalcHeroStats(h);
      }
    }

    if (h.rotTimer > 0) {
      h.rotTimer -= dt;
      this.getEnemyUnitsFor(h.team).forEach(u => {
        if (u.hp > 0 && dist(h, u) < 105) {
          u.hp -= 65 * dt;
          if (this.isHeroEntity(u)) {
            u.lastHitByHeroId = h.id;
            u.lastHitTime = this.time;
          }
          if (u.hp <= 0) this.handleUnitDeath(u, h);
        }
      });
    }

    if (h.isBot) {
      updateSmartBotAI(this, h, dt);
    } else if (h.targetId || h.targetBuildingIdx >= 0) {
      // Преследование выбранной игроком цели до дистанции атаки
      let focused = null;
      if (h.targetId) {
        focused = this.getEnemyUnitsFor(h.team).find(u => u.id === h.targetId && u.hp > 0);
      } else if (h.targetBuildingIdx >= 0) {
        const b = this.buildings[h.targetBuildingIdx];
        if (b && b.team !== h.team && b.hp > 0) focused = b;
      }

      if (!focused) {
        h.targetId = null;
        h.targetBuildingIdx = -1;
      } else if (dist(h, focused) > h.range + focused.r - 4) {
        const tail = h.path && h.path.length > 0 ? h.path[h.path.length - 1] : null;
        if (!tail || Math.hypot(tail.x - focused.x, tail.y - focused.y) > 28) {
          h.path = findPath(h, { x: focused.x, y: focused.y }, this.buildings);
        }
      } else {
        h.path = [];
        h.tx = h.x;
        h.ty = h.y;
      }
    }

    stepUnitAlongPath(h, dt, this.buildings, this.heroes);

    if (h.atkCd <= 0) {
      const atkTargets = this.getEnemyUnitsFor(h.team).concat(
        this.buildings.filter(b => b.team !== h.team && b.hp > 0)
      );

      let target = null;
      if (h.targetId) {
        const t = atkTargets.find(e => e.id === h.targetId && e.hp > 0);
        if (t && dist(h, t) <= h.range + t.r) target = t;
      } else if (h.targetBuildingIdx >= 0) {
        const b = this.buildings[h.targetBuildingIdx];
        if (b && b.hp > 0 && dist(h, b) <= h.range + b.r) target = b;
      }

      if (!target) {
        target = atkTargets.find(e => {
          if (e.hp <= 0) return false;
          const ez = e.z ?? getElevation(e.x, e.y);
          if (ez > h.z && dist(h, e) > 120) return false;
          return dist(h, e) <= h.range + e.r;
        });
      }

      if (target) {
        h.atkCd = 0.9 / (1 + (h.atkSpeed || 0) / 100);
        h.faceAngle = Math.atan2(target.x - h.x, target.y - h.y);
        if (this.dealAttack(h, target, h.dmg)) {
          this.spawnParticles(target.x, target.y, h.team === 'radiant' ? '#facc15' : '#f87171', 5);
        }
      }
    }
  }

  updateHooks(dt) {
    this.hooks.forEach(hk => {
      hk.x += hk.vx * dt;
      hk.y += hk.vy * dt;
      hk.life -= dt;
      const owner = this.getHero(hk.ownerId);
      const hit = this.getEnemyUnitsFor(hk.team).find(c => c.hp > 0 && dist(hk, c) < 28);
      if (hit) {
        if (owner) {
          hit.x = clamp(owner.x + (owner.team === 'radiant' ? 28 : -28), 40, WORLD - 40);
          hit.y = clamp(owner.y + (owner.team === 'radiant' ? -28 : 28), 40, WORLD - 40);
          hit.z = owner.z;
          if (this.isHeroEntity(hit)) {
            hit.tx = hit.x;
            hit.ty = hit.y;
            hit.path = [];
          }
        }
        hk.life = 0;
        this.spawnParticles(hit.x, hit.y, '#38bdf8', 12);
        this.applySkillDamage(owner, hit, 180, '#38bdf8');
      }
    });
    this.hooks = this.hooks.filter(hk => hk.life > 0);
  }

  updateNeutrals(dt) {
    this.neutrals.forEach(n => {
      if (n.hp <= 0) return;
      if (n.cd > 0) n.cd -= dt;
      const distHome = Math.hypot(n.x - n.homeX, n.y - n.homeY);

      let nearestHero = null;
      let bestDist = 160;
      this.heroes.forEach(h => {
        if (h.deadTimer <= 0 && h.hp > 0) {
          const d = dist(n, h);
          if (d < bestDist) {
            bestDist = d;
            nearestHero = h;
          }
        }
      });

      if (nearestHero && distHome < 320) {
        if (bestDist <= n.range + nearestHero.r) {
          if (n.cd <= 0) {
            n.cd = 1.2;
            this.dealAttack(n, nearestHero, n.dmg);
          }
        } else {
          const a = Math.atan2(nearestHero.y - n.y, nearestHero.x - n.x);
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
    this.neutrals = this.neutrals.filter(n => n.hp > 0);
  }

  updateCreeps(dt) {
    this.creeps.forEach(c => {
      if (c.hp <= 0) return;
      if (c.cd > 0) c.cd -= dt;
      c.z = getElevation(c.x, c.y);

      const enemyTeam = c.team === 'radiant' ? 'dire' : 'radiant';
      const enemyBarracks = this.buildings.filter(b => b.type === 'barracks' && b.team === enemyTeam && b.lane === c.lane && b.hp <= 0);
      if (enemyBarracks.length > 0 && !c.mega) {
        c.mega = true;
        c.maxHp += 120;
        c.hp += 120;
        c.dmg += 14;
      }

      const enemies = this.creeps.filter(o => o.team !== c.team && o.hp > 0)
        .concat(this.buildings.filter(b => b.team !== c.team && b.hp > 0));
      this.heroes.forEach(h => {
        if (h.team !== c.team && h.deadTimer <= 0 && h.hp > 0) enemies.push(h);
      });

      const target = enemies.find(e => {
        const ez = e.z ?? getElevation(e.x, e.y);
        if (ez > c.z && dist(c, e) > 130) return false;
        return dist(c, e) <= c.range + e.r + 50;
      });

      if (target) {
        if (dist(c, target) <= c.range + target.r) {
          if (c.cd <= 0) {
            c.cd = 1.1;
            this.dealAttack(c, target, c.dmg);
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
    this.creeps = this.creeps.filter(c => c.hp > 0);
  }

  updateBuildings(dt) {
    this.buildings.forEach(b => {
      if (b.hp <= 0) return;
      if (b.cd > 0) b.cd -= dt;

      const enemies = this.creeps.filter(c => c.team !== b.team && c.hp > 0);
      this.heroes.forEach(h => {
        if (h.team !== b.team && h.deadTimer <= 0 && h.hp > 0) enemies.push(h);
      });

      const target = enemies.find(e => dist(b, e) <= b.range);
      if (target && b.cd <= 0) {
        b.cd = 1.2;
        this.dealAttack(b, target, b.dmg);
        this.spawnParticles(target.x, target.y, b.team === 'radiant' ? '#4ade80' : '#f87171', 6);
      }
    });
  }

  checkVictoryCondition() {
    const radAncient = this.buildings.find(b => b.team === 'radiant' && b.type === 'ancient');
    const direAncient = this.buildings.find(b => b.team === 'dire' && b.type === 'ancient');
    if (radAncient && direAncient && (radAncient.hp <= 0 || direAncient.hp <= 0)) {
      this.over = true;
      this.radiantWin = direAncient.hp <= 0;
      this.emitEvent({ type: 'GAME_OVER', radiantWin: this.radiantWin });
    }
  }

  updateParticlesAndEffects(dt) {
    this.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    this.particles = this.particles.filter(p => p.life > 0);
    this.effects.forEach(e => { e.life -= dt; });
    this.effects = this.effects.filter(e => e.life > 0);
    this.misses.forEach(m => { m.y -= 28 * dt; m.life -= dt; });
    this.misses = this.misses.filter(m => m.life > 0);
  }

  getSnapshot() {
    return {
      time: Number(this.time.toFixed(2)),
      over: this.over,
      radiantWin: this.radiantWin,
      radiantScore: this.radiantScore,
      direScore: this.direScore,
      heroes: this.heroes.map(h => ({
        id: h.id,
        playerName: h.playerName,
        heroId: h.heroId,
        name: h.name,
        icon: h.icon,
        team: h.team,
        isBot: h.isBot,
        connected: h.connected,
        x: Math.round(h.x * 10) / 10,
        y: Math.round(h.y * 10) / 10,
        tx: Math.round(h.tx * 10) / 10,
        ty: Math.round(h.ty * 10) / 10,
        z: h.z,
        r: h.r,
        hp: Math.round(h.hp * 10) / 10,
        maxHp: Math.round(h.maxHp),
        mp: Math.round(h.mp * 10) / 10,
        maxMp: Math.round(h.maxMp),
        hpRegen: Math.round(h.hpRegen * 10) / 10,
        mpRegen: Math.round(h.mpRegen * 10) / 10,
        dmg: Math.round(h.dmg),
        armor: Math.round(h.armor),
        speed: Math.round(h.speed),
        range: h.range,
        atkCd: Math.round(h.atkCd * 100) / 100,
        atkSpeed: Math.round(h.atkSpeed),
        lvl: h.lvl,
        xp: Math.round(h.xp),
        deadTimer: Math.round(h.deadTimer * 10) / 10,
        statPoints: h.statPoints,
        bonusStatsLvl: h.bonusStatsLvl,
        cd: {
          q: Math.round(h.cd.q * 10) / 10,
          w: Math.round(h.cd.w * 10) / 10,
          r: Math.round(h.cd.r * 10) / 10
        },
        extraCd: {
          e: Math.round(h.extraCd.e * 10) / 10,
          d: Math.round(h.extraCd.d * 10) / 10
        },
        rotTimer: Math.round(h.rotTimer * 10) / 10,
        castAnimTimer: Math.round(h.castAnimTimer * 100) / 100,
        faceAngle: Math.round(h.faceAngle * 100) / 100,
        armletActive: h.armletActive,
        reflectPct: h.reflectPct,
        gold: Math.floor(h.gold),
        inventory: h.inventory.map(s => (s ? { id: s.id, count: s.count, cd: Math.round(s.cd * 10) / 10 } : null)),
        kills: h.kills,
        deaths: h.deaths,
        path: (h.path || []).slice(0, 6).map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }))
      })),
      buildings: this.buildings.map(b => Math.max(0, Math.round(b.hp))),
      creeps: this.creeps.map(c => ({
        id: c.id,
        team: c.team,
        lane: c.lane,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        z: c.z,
        r: c.r,
        hp: Math.round(c.hp),
        maxHp: c.maxHp,
        mega: Boolean(c.mega)
      })),
      neutrals: this.neutrals.map(n => ({
        id: n.id,
        isNeutral: true,
        campId: n.campId,
        x: Math.round(n.x * 10) / 10,
        y: Math.round(n.y * 10) / 10,
        z: n.z,
        r: n.r,
        hp: Math.round(n.hp),
        maxHp: n.maxHp,
        color: n.color
      })),
      runes: this.runes.map(r => ({
        spotId: r.spotId,
        type: r.type,
        name: r.name,
        color: r.color,
        x: r.x,
        y: r.y
      })),
      boss: {
        alive: this.boss.alive,
        deaths: this.boss.deaths,
        respawnTimer: Math.round(this.boss.respawnTimer),
        x: Math.round(this.boss.x * 10) / 10,
        y: Math.round(this.boss.y * 10) / 10,
        z: this.boss.z,
        r: this.boss.r,
        hp: Math.round(this.boss.hp),
        maxHp: Math.round(this.boss.maxHp)
      },
      hooks: this.hooks.map(hk => ({
        id: hk.id,
        ownerId: hk.ownerId,
        heroId: hk.heroId,
        x: Math.round(hk.x * 10) / 10,
        y: Math.round(hk.y * 10) / 10
      })),
      effects: this.effects.map(ef => ({
        type: ef.type,
        x: Math.round(ef.x),
        y: Math.round(ef.y),
        color: ef.color,
        radius: ef.radius,
        duration: ef.duration,
        life: Math.round(ef.life * 100) / 100,
        tx: ef.tx != null ? Math.round(ef.tx) : undefined,
        ty: ef.ty != null ? Math.round(ef.ty) : undefined
      })),
      particles: this.particles.map(p => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        color: p.color
      })),
      misses: this.misses.map(m => ({
        x: Math.round(m.x),
        y: Math.round(m.y),
        text: m.text
      }))
    };
  }
}
