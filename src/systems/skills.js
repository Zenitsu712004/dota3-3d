import { state, hero } from '../core/state.js';
import { getHeroById } from '../data/heroes.js';
import { dist, moveWithHeight } from './movement.js';
import {
  getAllDireUnits,
  applySkillDamage,
  spawnParticles,
  spawn3DEffect,
  showFloatingAlert
} from './combat.js';
import { recalcHeroStats } from './shop.js';

function findTargetNearCursor(maxRange, cursorWorldPt) {
  const targets = getAllDireUnits().filter(u => u.hp > 0);
  if (cursorWorldPt) {
    let nearestCursor = null;
    let bestCursorDist = Infinity;
    targets.forEach(u => {
      const dc = dist(cursorWorldPt, u);
      if (dc <= 110 && dc < bestCursorDist && dist(hero, u) <= maxRange) {
        bestCursorDist = dc;
        nearestCursor = u;
      }
    });
    if (nearestCursor) return nearestCursor;
  }

  let nearestHero = null;
  let bestHeroDist = Infinity;
  targets.forEach(u => {
    const d = dist(hero, u);
    if (d < bestHeroDist && d <= maxRange) {
      bestHeroDist = d;
      nearestHero = u;
    }
  });
  return nearestHero;
}

export function castQ(cursorWorldPt) {
  if (state.started && hero.deadTimer > 0) return;
  const hData = getHeroById(state.selectedHero);
  if (hero.cd.q > 0 || hero.mp < 50) return;

  hero.mp -= 50;
  hero.cd.q = 5;
  const type = hData.archetypes.q;

  if (type === 'hook') {
    const angle = Math.atan2(hero.ty - hero.y, hero.tx - hero.x);
    state.hooks.push({ x: hero.x, y: hero.y, vx: Math.cos(angle) * 560, vy: Math.sin(angle) * 560, life: 0.85 });
  } else if (type === 'blink') {
    const oldX = hero.x;
    const oldY = hero.y;
    const pt = cursorWorldPt || { x: hero.tx, y: hero.ty };
    const dx = pt.x - hero.x;
    const dy = pt.y - hero.y;
    const d = Math.hypot(dx, dy);

    if (d > 320) moveWithHeight(hero, hero.x + (dx / d) * 320, hero.y + (dy / d) * 320);
    else moveWithHeight(hero, pt.x, pt.y);

    hero.tx = hero.x;
    hero.ty = hero.y;
    spawn3DEffect('blink', oldX, oldY, 0x38bdf8, 55, 0.5);
    spawn3DEffect('blink', hero.x, hero.y, 0xa855f7, 65, 0.5);
  } else {
    const pt = cursorWorldPt || { x: hero.tx, y: hero.ty };
    spawnParticles(pt.x, pt.y, '#fbbf24', 16);
    spawn3DEffect('shrapnel', pt.x, pt.y, 0xf97316, 180, 1.4);
    getAllDireUnits().forEach(u => {
      if (dist(u, pt) < 180) applySkillDamage(u, 150, '#ef4444');
    });
  }
}

export function castW() {
  if (state.started && hero.deadTimer > 0) return;
  const hData = getHeroById(state.selectedHero);
  if (hero.cd.w > 0 || hero.mp < 45) return;

  hero.mp -= 45;
  hero.cd.w = 7;
  const type = hData.archetypes.w;

  if (type === 'rot') {
    hero.rotTimer = 4;
    spawn3DEffect('rot', hero.x, hero.y, 0x84cc16, 105, 4.0);
  } else if (type === 'dash') {
    hero.speedBoost = 95;
    hero.speedBoostTimer = 3.5;
    recalcHeroStats();
    spawn3DEffect('dash', hero.x, hero.y, 0x38bdf8, 45, 0.4);
  } else {
    hero.hp = Math.min(hero.maxHp, hero.hp + 140);
    spawn3DEffect('shield', hero.x, hero.y, 0xc084fc, 140, 0.6);
    getAllDireUnits().forEach(u => {
      if (dist(hero, u) < 140) applySkillDamage(u, 115, '#22d3ee');
    });
  }
}

export function castE() {
  if (state.started && hero.deadTimer > 0) return;
  const hData = getHeroById(state.selectedHero);
  if (hero.extraCd.e > 0 || hero.mp < 50) return;

  hero.mp -= 50;
  hero.extraCd.e = 8;
  const type = hData.archetypes.e;

  if (type === 'heal') {
    hero.hp = Math.min(hero.maxHp, hero.hp + 150);
    spawn3DEffect('heal', hero.x, hero.y, 0x10b981, 120, 0.5);
    showFloatingAlert(hero.x, hero.y - 20, '+150 HP');
  } else if (type === 'heal_mp') {
    hero.hp = Math.min(hero.maxHp, hero.hp + 110);
    hero.mp = Math.min(hero.maxMp, hero.mp + 110);
    spawn3DEffect('heal', hero.x, hero.y, 0x38bdf8, 120, 0.5);
    showFloatingAlert(hero.x, hero.y - 20, '+110 HP / +110 MP');
  } else if (type === 'shield_buff') {
    hero.hp = Math.min(hero.maxHp, hero.hp + 180);
    spawn3DEffect('shield', hero.x, hero.y, 0xfacc15, 110, 0.6);
    showFloatingAlert(hero.x, hero.y - 20, 'Щит +180 HP');
  } else if (type === 'dmg_buff') {
    hero.dmg += 25;
    spawn3DEffect('pulse', hero.x, hero.y, 0xf97316, 90, 0.5);
    showFloatingAlert(hero.x, hero.y - 20, '+25 Урон!');
    setTimeout(() => { hero.dmg = Math.max(40, hero.dmg - 25); }, 5000);
  } else if (type === 'gold_bonus') {
    state.gold += 85;
    spawn3DEffect('heal', hero.x, hero.y, 0xfacc15, 90, 0.5);
    showFloatingAlert(hero.x, hero.y - 20, '+85 💰 Чаевые!');
  } else if (type === 'dash') {
    hero.speedBoost = 80;
    hero.speedBoostTimer = 3.0;
    recalcHeroStats();
    spawn3DEffect('dash', hero.x, hero.y, 0x4ade80, 60, 0.4);
    showFloatingAlert(hero.x, hero.y - 20, 'Ускорение!');
  } else {
    spawn3DEffect('pulse', hero.x, hero.y, 0x3b82f6, 150, 0.5);
    getAllDireUnits().forEach(u => {
      if (dist(hero, u) <= 150) applySkillDamage(u, 125, '#3b82f6');
    });
  }
}

export function castD(cursorWorldPt) {
  if (state.started && hero.deadTimer > 0) return;
  const hData = getHeroById(state.selectedHero);
  if (hero.extraCd.d > 0 || hero.mp < 50) return;

  hero.mp -= 50;
  hero.extraCd.d = 10;
  const type = hData.archetypes.d;

  if (type === 'knockback') {
    spawn3DEffect('pulse', hero.x, hero.y, 0xf59e0b, 170, 0.5);
    getAllDireUnits().forEach(u => {
      if (dist(hero, u) <= 170) {
        const a = Math.atan2(u.y - hero.y, u.x - hero.x);
        u.x += Math.cos(a) * 90;
        u.y += Math.sin(a) * 90;
        applySkillDamage(u, 130, '#f59e0b');
      }
    });
    showFloatingAlert(hero.x, hero.y - 20, 'Отталкивание!');
  } else if (type === 'mana_restore' || type === 'heal_mp') {
    hero.mp = Math.min(hero.maxMp, hero.mp + 160);
    spawn3DEffect('heal', hero.x, hero.y, 0x38bdf8, 100, 0.5);
    showFloatingAlert(hero.x, hero.y - 20, '+160 MP');
  } else if (type === 'cleanse') {
    hero.hp = Math.min(hero.maxHp, hero.hp + 100);
    hero.speedBoost = 60;
    hero.speedBoostTimer = 2.5;
    recalcHeroStats();
    showFloatingAlert(hero.x, hero.y - 20, 'Снятие эффектов!');
  } else if (type === 'blink') {
    const pt = cursorWorldPt || { x: hero.tx, y: hero.ty };
    const dx = pt.x - hero.x;
    const dy = pt.y - hero.y;
    const d = Math.hypot(dx, dy);
    if (d > 240) moveWithHeight(hero, hero.x + (dx / d) * 240, hero.y + (dy / d) * 240);
    else moveWithHeight(hero, pt.x, pt.y);
    hero.tx = hero.x;
    hero.ty = hero.y;
    spawn3DEffect('blink', hero.x, hero.y, 0x22d3ee, 60, 0.4);
  } else if (type === 'hook') {
    const angle = Math.atan2(hero.ty - hero.y, hero.tx - hero.x);
    state.hooks.push({ x: hero.x, y: hero.y, vx: Math.cos(angle) * 520, vy: Math.sin(angle) * 520, life: 0.75 });
  } else {
    spawn3DEffect('pulse', hero.x, hero.y, 0x3b82f6, 160, 0.5);
    let damaged = 0;
    getAllDireUnits().forEach(u => {
      if (dist(hero, u) <= 160) {
        applySkillDamage(u, 145, '#3b82f6');
        damaged++;
      }
    });
    showFloatingAlert(hero.x, hero.y - 20, damaged > 0 ? '145 урон (' + damaged + ')' : 'Нет врагов рядом');
  }
}

export function castR(cursorWorldPt) {
  if (state.started && hero.deadTimer > 0) return;
  const hData = getHeroById(state.selectedHero);
  if (hero.cd.r > 0 || hero.mp < 100) return;

  hero.mp -= 100;
  hero.cd.r = 14;
  const type = hData.archetypes.r;

  const maxRange = type === 'snipe' ? 460 : 280;
  const target = findTargetNearCursor(maxRange, cursorWorldPt);
  if (!target) {
    showFloatingAlert(hero.x, hero.y - 25, 'НЕТ ЦЕЛИ!');
    spawn3DEffect('range_warn', hero.x, hero.y, 0xef4444, maxRange, 0.45);
    return;
  }

  hero.faceAngle = Math.atan2(target.x - hero.x, target.y - hero.y);
  hero.castAnimTimer = 0.5;

  if (type === 'bite') {
    applySkillDamage(target, 280, '#ef4444');
    hero.hp = Math.min(hero.maxHp, hero.hp + 260);
    spawnParticles(hero.x, hero.y, '#ef4444', 18);
    spawn3DEffect('bite', hero.x, hero.y, 0xef4444, 70, 0.7);
  } else if (type === 'snipe') {
    applySkillDamage(target, 450, '#ef4444');
    spawn3DEffect('snipe', hero.x, hero.y, 0xef4444, 20, 0.55, target.x, target.y);
  } else {
    applySkillDamage(target, 360, '#ef4444');
    spawn3DEffect('pulse', target.x, target.y, 0xa855f7, 170, 0.6);
    getAllDireUnits().forEach(u => {
      if (u !== target && dist(target, u) < 170) applySkillDamage(u, 260, '#ef4444');
    });
  }
}
