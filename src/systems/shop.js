import { SECRET_SHOPS } from '../core/config.js';
import { state, hero } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { ITEMS } from '../data/items.js';
import { getHeroById } from '../data/heroes.js';
import { dist } from './movement.js';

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
    const tempInv = [...state.inventory];
    let discount = 0;
    item.recipe.forEach(reqId => {
      const idx = tempInv.indexOf(reqId);
      if (idx !== -1 && ITEMS[reqId]) {
        discount += ITEMS[reqId].cost;
        tempInv[idx] = null;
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

  state.inventory.forEach(id => {
    const item = ITEMS[id];
    if (!item || !item.stats) return;
    const s = item.stats;
    if (s.dmg) hero.dmg += s.dmg;
    if (s.speed) hero.speed += s.speed;
    if (s.armor) hero.armor += s.armor;
    if (s.maxHp) hero.maxHp += s.maxHp;
    if (s.maxMp) hero.maxMp += s.maxMp;
    if (s.hpRegen) hero.hpRegen += s.hpRegen;
    if (s.mpRegen) hero.mpRegen += s.mpRegen;
    if (s.atkSpeed) hero.atkSpeed += s.atkSpeed;
  });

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

  const ownedIndices = [];
  let discount = 0;

  if (item.recipe && item.recipe.length > 0) {
    const tempInv = [...state.inventory];
    item.recipe.forEach(reqId => {
      const idx = tempInv.indexOf(reqId);
      if (idx !== -1 && ITEMS[reqId]) {
        ownedIndices.push(idx);
        discount += ITEMS[reqId].cost;
        tempInv[idx] = null;
      }
    });
  }

  const finalCost = Math.max(0, item.cost - discount);
  if (state.gold < finalCost) return;
  if (ownedIndices.length === 0 && state.inventory.length >= 6) return;

  state.gold -= finalCost;
  ownedIndices.sort((a, b) => b - a).forEach(idx => state.inventory.splice(idx, 1));
  state.inventory.push(id);

  recalcHeroStats();
  events.emit('SHOP_UPDATED');
}

export function sellItem(slotIndex) {
  const id = state.inventory[slotIndex];
  if (!id || !ITEMS[id]) return;

  state.gold += Math.floor(ITEMS[id].cost * 0.5);
  state.inventory.splice(slotIndex, 1);

  recalcHeroStats();
  events.emit('SHOP_UPDATED');
}

events.on('HERO_LEVEL_UP', recalcHeroStats);
