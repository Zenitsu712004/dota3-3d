import { state, hero, enemyHero, entities } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { dist, getElevation } from './movement.js';

export function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 35 + Math.random() * 80;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, color });
  }
}

export function showFloatingAlert(x, y, text) {
  state.misses.push({ x, y, life: 0.8, text });
}

export function spawn3DEffect(type, x, y, color, radius = 100, duration = 0.6, tx = x, ty = y) {
  state.effects.push({ type, x, y, color, radius, duration, life: duration, tx, ty });
}

export function getAllDireUnits() {
  const res = [];
  if (enemyHero.deadTimer <= 0) res.push(enemyHero);
  entities.creeps.forEach(c => { if (c.team === 'dire' && c.hp > 0) res.push(c); });
  entities.neutrals.forEach(n => { if (n.hp > 0) res.push(n); });
  return res;
}

export function rewardKill(unit) {
  state.gold += unit.bounty || 42;
  if (!unit.isNeutral) state.kills++;
  hero.xp += unit.xp || 35;

  if (hero.xp >= hero.lvl * 100) {
    hero.xp = 0;
    hero.lvl++;
    hero.statPoints = (hero.statPoints || 0) + 1;
    events.emit('HERO_LEVEL_UP');
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
  }
}

export function applySkillDamage(target, dmg, color) {
  target.hp -= dmg;
  spawnParticles(target.x, target.y, color, 10);

  if (target === enemyHero && enemyHero.hp <= 0) {
    enemyHero.deadTimer = 8;
    state.gold += 220;
    state.kills++;
  } else if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    rewardKill(target);
  }
}

export function dealAttack(attacker, target, dmg) {
  const attZ = attacker.z ?? getElevation(attacker.x, attacker.y);
  const tgtZ = target.z ?? getElevation(target.x, target.y);

  if (attZ < tgtZ && Math.random() < 0.25) {
    state.misses.push({ x: target.x, y: target.y - 20, life: 0.7, text: 'ПРОМАХ' });
    return false;
  }

  const armor = target.armor || 0;
  const reduction = Math.max(0.25, 1 - armor * 0.03);
  target.hp -= dmg * reduction;
  return true;
}

export function upgradeHeroAttributes() {
  if (!hero.statPoints || hero.statPoints <= 0) return;
  hero.statPoints--;
  hero.bonusStatsLvl = (hero.bonusStatsLvl || 0) + 1;
  hero.maxHp += 45;
  hero.hp += 45;
  hero.maxMp += 30;
  hero.mp += 30;
  hero.dmg += 4;
  hero.armor = (hero.armor || 4) + 1;
  hero.speed += 3;

  showFloatingAlert(hero.x, hero.y - 25, '+2 ко всем характеристикам!');
  events.emit('STATS_UPDATED');
}
