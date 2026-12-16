import { BOSS_PIT } from '../core/config.js';
import { state, hero, boss } from '../core/state.js';
import { dist } from './movement.js';
import { dealAttack, spawnParticles, spawn3DEffect, showFloatingAlert } from './combat.js';
import { recalcHeroStats } from './shop.js';

function grantBossDrops() {
  const dropList = ['aegis_smetana', 'butter_cheese'];
  if (boss.deaths === 2) dropList.push('chili_shard');
  if (boss.deaths >= 3) dropList.push('glutton_orb');

  let placed = 0;
  dropList.forEach(itemId => {
    const freeIdx = state.inventory.findIndex(s => s === null);
    if (freeIdx !== -1) {
      state.inventory[freeIdx] = {
        id: itemId,
        count: 1,
        cd: 0,
        expiresAt: itemId === 'aegis_smetana' ? state.time + 300 : null
      };
      placed++;
    }
  });

  recalcHeroStats();
  if (placed < dropList.length) {
    showFloatingAlert(hero.x, hero.y - 45, 'Освободите слот для трофеев Босса!');
  }
}

export function updateBoss(dt) {
  const aegisIdx = state.inventory.findIndex(
    s => s && s.id === 'aegis_smetana' && s.expiresAt && state.time >= s.expiresAt
  );
  if (aegisIdx !== -1) {
    state.inventory[aegisIdx] = null;
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
    recalcHeroStats();
    showFloatingAlert(hero.x, hero.y - 28, 'Эгида Сметаны истекла (HP/MP восстановлены)');
  }

  if (!boss.alive) {
    boss.respawnTimer -= dt;
    if (boss.respawnTimer <= 0) {
      boss.alive = true;
      boss.maxHp = 4200 + boss.deaths * 1400;
      boss.hp = boss.maxHp;
      boss.dmg = 95 + boss.deaths * 28;
      boss.armor = 14 + boss.deaths * 3;
      boss.x = boss.homeX;
      boss.y = boss.homeY;
      showFloatingAlert(hero.x, hero.y - 35, 'Царь-Пельмень возродился в пещере!');
    }
    return;
  }

  const minuteScale = Math.floor(state.time / 60);
  const targetMaxHp = 4200 + boss.deaths * 1400 + minuteScale * 110;
  if (targetMaxHp > boss.maxHp) {
    const diff = targetMaxHp - boss.maxHp;
    boss.maxHp = targetMaxHp;
    boss.hp += diff;
  }

  if (boss.atkCd > 0) boss.atkCd -= dt;
  if (boss.slamCd > 0) boss.slamCd -= dt;

  if (boss.hp <= 0) {
    boss.alive = false;
    boss.deaths++;
    boss.respawnTimer = 480;
    const bounty = 550 + boss.deaths * 150;
    state.gold += bounty;
    hero.xp += 450;
    spawnParticles(boss.x, boss.y, '#facc15', 30);
    spawn3DEffect('ring', boss.x, boss.y, '#facc15', 220, 1.0);
    showFloatingAlert(boss.x, boss.y - 30, `ЦАРЬ-ПЕЛЬМЕНЬ ПОВЕРЖЕН! +${bounty} 💰`);
    grantBossDrops();
    return;
  }

  const distFromHome = Math.hypot(boss.x - boss.homeX, boss.y - boss.homeY);
  const heroInPit = hero.deadTimer <= 0 && dist(hero, BOSS_PIT) <= BOSS_PIT.r + 30;

  if (heroInPit && distFromHome <= BOSS_PIT.leashRadius) {
    const dHero = dist(boss, hero);

    if (boss.slamCd <= 0 && dHero <= 155) {
      boss.slamCd = 7;
      dealAttack(boss, hero, boss.dmg * 1.45);
      spawn3DEffect('ring', boss.x, boss.y, '#f97316', 165, 0.6);
      showFloatingAlert(boss.x, boss.y - 25, 'ПЕЛЬМЕННЫЙ СЛЭМ!');
      if (hero.hp <= 0) handleHeroDeathWithAegis();
    } else if (dHero <= boss.range + hero.r) {
      if (boss.atkCd <= 0) {
        boss.atkCd = 1.15;
        dealAttack(boss, hero, boss.dmg);
        spawnParticles(hero.x, hero.y, '#ef4444', 8);
        if (hero.hp <= 0) handleHeroDeathWithAegis();
      }
    } else {
      const a = Math.atan2(hero.y - boss.y, hero.x - boss.x);
      boss.x += Math.cos(a) * boss.speed * dt;
      boss.y += Math.sin(a) * boss.speed * dt;
    }
  } else {
    if (distFromHome > 8) {
      const a = Math.atan2(boss.homeY - boss.y, boss.homeX - boss.x);
      boss.x += Math.cos(a) * (boss.speed * 1.4) * dt;
      boss.y += Math.sin(a) * (boss.speed * 1.4) * dt;
    }
    boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.12 * dt);
  }
}

export function handleHeroDeathWithAegis() {
  const aegisIdx = state.inventory.findIndex(s => s && s.id === 'aegis_smetana');
  if (aegisIdx !== -1) {
    state.inventory[aegisIdx] = null;
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
    hero.deadTimer = 0;
    recalcHeroStats();
    spawnParticles(hero.x, hero.y, '#facc15', 26);
    spawn3DEffect('ring', hero.x, hero.y, '#facc15', 140, 0.9);
    showFloatingAlert(hero.x, hero.y - 30, 'ЭГИДА СМЕТАНЫ: БЕССМЕРТИЕ!');
    return true;
  }
  hero.deadTimer = 6 + Math.min(18, hero.lvl);
  state.deaths++;
  return false;
}
