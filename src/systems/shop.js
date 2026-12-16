import { SECRET_SHOPS, FOUNTAINS } from '../core/config.js';
import { state, hero, buildings } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { ITEMS } from '../data/items.js';
import { getHeroById } from '../data/heroes.js';
import { dist } from './movement.js';
import { spawnParticles, showFloatingAlert } from './combat.js';

export function nearSecretShop() {
  return dist(hero, SECRET_SHOPS.radiant) <= 220 || dist(hero, SECRET_SHOPS.dire) <= 220;
}

export function itemRequiresSecretShop(item) {
  if (!item) return false;
  if (item.secretOnly) return true;
  if (item.recipe && item.recipe.some(rid => ITEMS[rid] && ITEMS[rid].secretOnly)) return true;
  return false;
}

export function canAffordItem(item) {
  if (!item) return { affordable: false, finalCost: 0 };
  let finalCost = item.cost;

  if (item.recipe && item.recipe.length > 0) {
    const tempIds = state.inventory.map(slot => (slot ? slot.id : null));
    let discount = 0;
    item.recipe.forEach(reqId => {
      const idx = tempIds.indexOf(reqId);
      if (idx !== -1 && ITEMS[reqId]) {
        discount += ITEMS[reqId].cost;
        tempIds[idx] = null;
      }
    });
    finalCost = Math.max(0, item.cost - discount);
  }

  return { affordable: state.gold >= finalCost, finalCost };
}

export function recalcHeroStats() {
  const heroData = getHeroById(state.selectedHero);
  const base = heroData.stats;
  const bonusLvl = hero.bonusStatsLvl || 0;
  const isLateGame = state.time >= 1500; // После 25:00 стартовые стат-артефакты удваиваются

  const baseDmg = base.dmg + (hero.lvl - 1) * 12 + bonusLvl * 4;
  const baseMaxHp = base.hp + (hero.lvl - 1) * 90 + bonusLvl * 45;
  const baseMaxMp = base.mp + (hero.lvl - 1) * 40 + bonusLvl * 30;
  const baseArmor = (base.armor ?? 4) + bonusLvl * 1;
  const baseSpeed = base.speed + bonusLvl * 3;

  const hpRatio = hero.hp / Math.max(1, hero.maxHp);
  const mpRatio = hero.mp / Math.max(1, hero.maxMp);

  hero.dmg = baseDmg;
  hero.speed = baseSpeed;
  hero.armor = baseArmor;
  hero.maxHp = baseMaxHp;
  hero.maxMp = baseMaxMp;
  hero.hpRegen = 6;
  hero.mpRegen = 8;
  hero.atkSpeed = 0;
  hero.reflectPct = 0;

  let hasArmlet = false;

  state.inventory.forEach(slot => {
    if (!slot) return;
    const item = ITEMS[slot.id];
    if (!item) return;
    if (slot.id === 'armlet') hasArmlet = true;

    const s = item.stats || {};
    const mult = (item.doubleAfter25 && isLateGame) ? 2 : 1;

    if (s.dmg) hero.dmg += s.dmg * mult;
    if (s.speed) hero.speed += s.speed * mult;
    if (s.armor) hero.armor += s.armor * mult;
    if (s.maxHp) hero.maxHp += s.maxHp * mult;
    if (s.maxMp) hero.maxMp += s.maxMp * mult;
    if (s.hpRegen) hero.hpRegen += s.hpRegen * mult;
    if (s.mpRegen) hero.mpRegen += s.mpRegen * mult;
    if (s.atkSpeed) hero.atkSpeed += s.atkSpeed * mult;
  });

  if (!hasArmlet) hero.armletActive = false;
  if (hero.armletActive) {
    hero.dmg += 25;
    hero.armor += 5;
    hero.maxHp += 250;
    hero.hpRegen -= 25;
  }

  // Временные баффы от расходников и активных предметов
    let dmgMult = 1;
  hero.lifestealPct = 0;
  hero.cdReductionPct = 0;

  hero.buffs.forEach(b => {
    if (b.hpRegen) hero.hpRegen += b.hpRegen;
    if (b.mpRegen) hero.mpRegen += b.mpRegen;
    if (b.speed) hero.speed += b.speed;
    if (b.armor) hero.armor += b.armor;
    if (b.atkSpeed) hero.atkSpeed += b.atkSpeed;
    if (b.reflectPct) hero.reflectPct = Math.max(hero.reflectPct, b.reflectPct);
    if (b.dmgMult) dmgMult = Math.max(dmgMult, b.dmgMult);
    if (b.lifesteal) hero.lifestealPct = Math.max(hero.lifestealPct, b.lifesteal);
    if (b.cdRed) hero.cdReductionPct = Math.max(hero.cdReductionPct, b.cdRed);
  });

  if (hero.chiliConsumed) {
    hero.dmg += 35 * hero.chiliConsumed;
    hero.maxHp += 300 * hero.chiliConsumed;
    hero.atkSpeed += 20 * hero.chiliConsumed;
  }

  hero.dmg = Math.round(hero.dmg * dmgMult);


  if (hero.speedBoostTimer > 0 && hero.speedBoost) {
    hero.speed += hero.speedBoost;
  }

  hero.hp = Math.min(hero.maxHp, Math.max(1, hero.maxHp * hpRatio));
  hero.mp = Math.min(hero.maxMp, Math.max(1, hero.maxMp * mpRatio));
  events.emit('INVENTORY_UPDATED');
}

export function buyItem(id) {
  const item = ITEMS[id];
  if (!item) return;

  if (itemRequiresSecretShop(item) && !nearSecretShop()) {
    events.emit('SHOP_NOTIFY', 'Нужен Секретный торговец в лесу!');
    return;
  }

  // Попытка стакнуть расходник в существующий слот
  if (item.isConsumable && item.maxStack > 1) {
    const existingSlot = state.inventory.find(
      s => s && s.id === id && s.count < item.maxStack
    );
    if (existingSlot) {
      if (state.gold < item.cost) return;
      state.gold -= item.cost;
      existingSlot.count = Math.min(item.maxStack, existingSlot.count + (item.initialCharges || 1));
      recalcHeroStats();
      events.emit('SHOP_UPDATED');
      return;
    }
  }

  const ownedIndices = [];
  let discount = 0;

  if (item.recipe && item.recipe.length > 0) {
    const tempIds = state.inventory.map(slot => (slot ? slot.id : null));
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
  if (state.gold < finalCost) return;

  // Ищем свободный слот (или первый освободившийся после сборки)
  let targetSlotIdx = ownedIndices.length > 0
    ? Math.min(...ownedIndices)
    : state.inventory.findIndex(s => s === null);

  if (targetSlotIdx === -1) {
    events.emit('SHOP_NOTIFY', 'Инвентарь полон (6 слотов)!');
    return;
  }

  state.gold -= finalCost;
  ownedIndices.forEach(idx => { state.inventory[idx] = null; });

  state.inventory[targetSlotIdx] = {
    id,
    count: item.initialCharges || 1,
    cd: 0
  };

  recalcHeroStats();
  events.emit('SHOP_UPDATED');
}

export function sellItem(slotIndex) {
  const slot = state.inventory[slotIndex];
  if (!slot || !ITEMS[slot.id]) return;

  const item = ITEMS[slot.id];
  const ratio = item.isConsumable
    ? (slot.count / (item.initialCharges || 1))
    : 1;

  state.gold += Math.floor(item.cost * 0.5 * ratio);
  state.inventory[slotIndex] = null;

  recalcHeroStats();
  events.emit('SHOP_UPDATED');
}

export function useItem(slotIndex, cursorPt = null) {
  const slot = state.inventory[slotIndex];
  if (!slot || hero.deadTimer > 0) return;

  const item = ITEMS[slot.id];
  if (!item || !item.active) return;
  if (slot.cd > 0) return;

  const act = item.active;

  if (act.type === 'buff') {
    // Обновляем или добавляем бафф от этого предмета
    hero.buffs = hero.buffs.filter(b => b.id !== item.id);
    hero.buffs.push({
      id: item.id,
      hpRegen: act.hpRegen || 0,
      mpRegen: act.mpRegen || 0,
      speed: act.speed || 0,
      reflectPct: act.reflectPct || 0,
      timer: act.duration
    });
    spawnParticles(hero.x, hero.y, act.color || '#4ade80', 12);
    showFloatingAlert(hero.x, hero.y - 25, act.label || item.name);
  } else if (act.type === 'instant_mp') {
    hero.mp = Math.min(hero.maxMp, hero.mp + act.amount);
    spawnParticles(hero.x, hero.y, act.color || '#38bdf8', 12);
    showFloatingAlert(hero.x, hero.y - 25, act.label);
  } else if (act.type === 'instant_both') {
    hero.hp = Math.min(hero.maxHp, hero.hp + act.hp);
    hero.mp = Math.min(hero.maxMp, hero.mp + act.mp);
    spawnParticles(hero.x, hero.y, act.color || '#f43f5e', 14);
    showFloatingAlert(hero.x, hero.y - 25, act.label);
  } else if (act.type === 'toggle_armlet') {
    hero.armletActive = !hero.armletActive;
    showFloatingAlert(hero.x, hero.y - 25, hero.armletActive ? 'АРМЛЕТ ВКЛ!' : 'АРМЛЕТ ВЫКЛ');
  } else if (act.type === 'teleport') {
    let dest = { x: FOUNTAINS.radiant.x, y: FOUNTAINS.radiant.y };
    if (cursorPt) {
      let bestDist = 450;
      buildings.forEach(b => {
        if (b.team === 'radiant' && b.hp > 0) {
          const d = dist(cursorPt, b);
          if (d < bestDist) {
            bestDist = d;
            dest = { x: b.x, y: b.y + 45 };
          }
        }
      });
    }
    spawnParticles(hero.x, hero.y, '#38bdf8', 16);
    hero.x = dest.x;
    hero.y = dest.y;
    hero.tx = dest.x;
    hero.ty = dest.y;
    spawnParticles(hero.x, hero.y, '#38bdf8', 16);
    showFloatingAlert(hero.x, hero.y - 25, 'ТЕЛЕПОРТ!');
  } else if (act.type === 'consume_perm_buff') {
    hero.chiliConsumed = (hero.chiliConsumed || 0) + 1;
    hero.hp += 300;
    spawnParticles(hero.x, hero.y, '#ef4444', 18);
    showFloatingAlert(hero.x, hero.y - 28, 'ПЕРЧИК ПОГЛОЩЁН: +35 УРОН, +300 HP!');
  } else if (act.type === 'refresh_skills') {
    hero.cd = { q: 0, w: 0, r: 0 };
    hero.extraCd = { e: 0, d: 0 };
    spawnParticles(hero.x, hero.y, '#a855f7', 20);
    showFloatingAlert(hero.x, hero.y - 28, 'СКИЛЛЫ ПЕРЕЗАРЯЖЕНЫ!');
  }


  slot.cd = item.cd || 0;

  if (item.isConsumable) {
    slot.count--;
    if (slot.count <= 0) {
      state.inventory[slotIndex] = null;
    }
  }

  recalcHeroStats();
  events.emit('SHOP_UPDATED');
}

export function updateItemsAndEconomy(dt) {
  if (!state.started || state.over) return;

  // 1. Пассивный прирост золота: 6/сек + 1 за каждые 10 минут
  const goldPerSec = 6 + Math.floor(state.time / 600);
  state.passiveGoldAccum += goldPerSec * dt;
  if (state.passiveGoldAccum >= 1) {
    const whole = Math.floor(state.passiveGoldAccum);
    state.gold += whole;
    state.passiveGoldAccum -= whole;
  }

  // 2. Кулдауны предметов в слотах
  let cdChanged = false;
  state.inventory.forEach(slot => {
    if (slot && slot.cd > 0) {
      slot.cd = Math.max(0, slot.cd - dt);
      cdChanged = true;
    }
  });

  // 3. Таймеры активных баффов расходников и предметов
  if (hero.buffs.length > 0) {
    const before = hero.buffs.length;
    hero.buffs.forEach(b => { b.timer -= dt; });
    hero.buffs = hero.buffs.filter(b => b.timer > 0);
    if (hero.buffs.length !== before) {
      recalcHeroStats();
    }
  }

  // 4. Проверка порога 25:00 для удвоения стартовых стат-предметов
  if (!state._lateGameApplied && state.time >= 1500) {
    state._lateGameApplied = true;
    recalcHeroStats();
    showFloatingAlert(hero.x, hero.y - 30, '25:00 — СТАТЫ АРТЕФАКТОВ x2!');
  }

  if (cdChanged) events.emit('INVENTORY_UPDATED');
}

events.on('HERO_LEVEL_UP', recalcHeroStats);