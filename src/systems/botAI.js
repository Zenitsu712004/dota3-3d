import { WORLD, FOUNTAINS, LANES, JUNGLE_CAMPS, SECRET_SHOPS } from '../core/config.js';
import { getHeroById } from '../data/heroes.js';
import { ITEMS } from '../data/items.js';
import { clamp, dist } from './movement.js';
import { findPath, hasClearLine } from './pathfinding.js';

const BUILD_BY_ATTR = {
  str: ['tango', 'boots', 'bracer', 'phase_boots', 'blademail', 'pers', 'heart', 'cuirass'],
  agi: ['tango', 'boots', 'wraith_band', 'phase_boots', 'mithril', 'mithril', 'desolator', 'daedalus', 'cuirass'],
  int: ['clarity', 'boots', 'null_talisman', 'arcane_boots', 'kaya', 'pers', 'bloodstone', 'octarine']
};

function setBotGoal(sim, bot, goalPt) {
  const gx = clamp(goalPt.x, 50, WORLD - 50);
  const gy = clamp(goalPt.y, 50, WORLD - 50);
  if (!bot._botGoal || Math.hypot(bot._botGoal.x - gx, bot._botGoal.y - gy) > 45 || !bot.path || bot.path.length === 0) {
    bot._botGoal = { x: gx, y: gy };
    bot.path = findPath(bot, bot._botGoal, sim.buildings);
    if (bot.path.length > 0) {
      bot.tx = bot.path[0].x;
      bot.ty = bot.path[0].y;
    }
  }
}

function getDangerousEnemyTower(sim, bot) {
  const enemyTowers = sim.buildings.filter(b => b.team !== bot.team && b.hp > 0 && b.dmg > 0);
  for (const t of enemyTowers) {
    const d = dist(bot, t);
    if (d <= t.range + 28) {
      const tankCreeps = sim.creeps.filter(c => c.team === bot.team && c.hp > 0 && dist(c, t) <= t.range);
      // Если в радиусе башни меньше 2 союзных крипов или башня не почти разрушена — опасно
      if (tankCreeps.length === 0 || (tankCreeps.length === 1 && tankCreeps[0].hp < 70 && t.hp > 260)) {
        return t;
      }
    }
  }
  return null;
}

function isPointInsideEnemyTower(sim, team, pt) {
  return sim.buildings.some(b => {
    if (b.team === team || b.hp <= 0 || b.dmg <= 0) return false;
    if (dist(pt, b) > b.range + 15) return false;
    const tankCreeps = sim.creeps.filter(c => c.team === team && c.hp > 0 && dist(c, b) <= b.range);
    return tankCreeps.length < 2;
  });
}

function manageBotEconomy(sim, bot, hData) {
  if (bot.statPoints > 0) sim.upgradeAttributes(bot.id);

  const build = BUILD_BY_ATTR[hData.attr] || BUILD_BY_ATTR.str;
  for (const itemId of build) {
    const alreadyOwned = bot.inventory.some(s => s && s.id === itemId);
    const item = ITEMS[itemId];
    if (!item || alreadyOwned) continue;

    // Расходники покупаем только в начале или при нехватке ресурсов
    if (item.isConsumable && (sim.time > 450 || bot.inventory.filter(Boolean).length >= 5)) continue;

    if (sim.itemRequiresSecretShop(item)) {
      if (bot.gold >= item.cost && sim.nearSecretShop(bot)) {
        sim.buyItem(bot.id, itemId);
        return;
      }
      // Если есть достаточно золота на секретный артефакт, отметим цель похода в секретку
      if (bot.gold >= item.cost) {
        bot._wantSecretShop = true;
      }
      break;
    }

    if (bot.gold >= item.cost) {
      sim.buyItem(bot.id, itemId);
      return;
    }
    break;
  }

  // Если инвентарь полон, продаём старый расходник чтобы освободить место
  if (bot.inventory.every(Boolean)) {
    const consIdx = bot.inventory.findIndex(s => s && ITEMS[s.id]?.isConsumable);
    if (consIdx !== -1 && bot.gold > 800) {
      sim.sellItem(bot.id, consIdx);
    }
  }
}

function useBotItems(sim, bot, inCombat, retreating) {
  bot.inventory.forEach((slot, idx) => {
    if (!slot || slot.cd > 0) return;
    const item = ITEMS[slot.id];
    if (!item || !item.active) return;

    const act = item.active;
    if (act.type === 'buff' && act.hpRegen && bot.hp < bot.maxHp * 0.68) {
      if (!bot.buffs.some(b => b.id === item.id)) sim.useItem(bot.id, idx);
    } else if (act.type === 'buff' && act.mpRegen && bot.mp < bot.maxMp * 0.45) {
      if (!bot.buffs.some(b => b.id === item.id)) sim.useItem(bot.id, idx);
    } else if (act.type === 'instant_mp' && bot.mp < bot.maxMp * 0.45) {
      sim.useItem(bot.id, idx);
    } else if (act.type === 'instant_both' && (bot.hp < bot.maxHp * 0.55 || bot.mp < bot.maxMp * 0.4)) {
      sim.useItem(bot.id, idx);
    } else if (act.type === 'buff' && act.speed && (inCombat || retreating)) {
      sim.useItem(bot.id, idx);
    } else if (act.type === 'buff' && act.reflectPct && inCombat && bot.hp < bot.maxHp * 0.75) {
      sim.useItem(bot.id, idx);
    } else if (act.type === 'toggle_armlet') {
      const shouldOn = inCombat && bot.hp > bot.maxHp * 0.25 && !retreating;
      if (shouldOn !== bot.armletActive) sim.useItem(bot.id, idx);
    }
  });
}

function castSmartSkills(sim, bot, hData, targetHero, retreating, fountain) {
  const arch = hData.archetypes;

  // Отступление: эскейпы и лечение
  if (retreating) {
    if (bot.cd.q <= 0 && bot.mp >= 50 && arch.q === 'blink') {
      sim.castSkill(bot.id, 'q', fountain);
    }
    if (bot.cd.w <= 0 && bot.mp >= 45 && (arch.w === 'dash' || arch.w === 'shield')) {
      sim.castSkill(bot.id, 'w', fountain);
    }
    if (bot.extraCd.e <= 0 && bot.mp >= 50 && ['heal', 'heal_mp', 'shield_buff', 'dash'].includes(arch.e)) {
      sim.castSkill(bot.id, 'e', fountain);
    }
    if (bot.extraCd.d <= 0 && bot.mp >= 50 && ['cleanse', 'blink', 'dash', 'heal', 'shield_buff'].includes(arch.d)) {
      sim.castSkill(bot.id, 'd', fountain);
    }
    return;
  }

  // Баффы вне боя (золото / реген)
  if (bot.extraCd.e <= 0 && bot.mp >= 120) {
    if (arch.e === 'gold_bonus') sim.castSkill(bot.id, 'e');
    else if ((arch.e === 'heal' || arch.e === 'heal_mp') && bot.hp < bot.maxHp * 0.72) sim.castSkill(bot.id, 'e');
  }
  if (bot.extraCd.d <= 0 && (arch.d === 'mana_restore' || arch.d === 'heal_mp') && bot.mp < bot.maxMp * 0.5) {
    sim.castSkill(bot.id, 'd');
  }

  if (!targetHero) return;
  const d = dist(bot, targetHero);

  // Q
  if (bot.cd.q <= 0 && bot.mp >= 50) {
    if (arch.q === 'hook') {
      if (d <= 440 && hasClearLine(bot, targetHero, sim.buildings)) {
        sim.castSkill(bot.id, 'q', { x: targetHero.x, y: targetHero.y });
      }
    } else if (arch.q === 'blink') {
      if (d > 140 && d <= 420 && targetHero.hp < bot.hp * 1.1) {
        sim.castSkill(bot.id, 'q', { x: targetHero.x, y: targetHero.y });
      }
    } else if (d <= 340) {
      sim.castSkill(bot.id, 'q', { x: targetHero.x, y: targetHero.y });
    }
  }

  // W
  if (bot.cd.w <= 0 && bot.mp >= 45) {
    if (arch.w === 'rot' && d <= 115) sim.castSkill(bot.id, 'w');
    else if (arch.w === 'dash' && d > bot.range && d <= 450) sim.castSkill(bot.id, 'w');
    else if (arch.w === 'shield' && (d <= 150 || bot.hp < bot.maxHp * 0.7)) sim.castSkill(bot.id, 'w');
  }

  // E
  if (bot.extraCd.e <= 0 && bot.mp >= 50) {
    if (['dmg_buff', 'dash'].includes(arch.e) && d <= 340) sim.castSkill(bot.id, 'e');
    else if (['shield_buff', 'heal', 'heal_mp'].includes(arch.e) && bot.hp < bot.maxHp * 0.82) sim.castSkill(bot.id, 'e');
    else if (arch.e === 'pulse' && d <= 150) sim.castSkill(bot.id, 'e');
  }

  // D
  if (bot.extraCd.d <= 0 && bot.mp >= 50) {
    if (['knockback', 'burn_mp', 'pulse'].includes(arch.d) && d <= 165) sim.castSkill(bot.id, 'd');
    else if (arch.d === 'hook' && d <= 400 && hasClearLine(bot, targetHero, sim.buildings)) {
      sim.castSkill(bot.id, 'd', { x: targetHero.x, y: targetHero.y });
    } else if (arch.d === 'blink' && d > 150 && d <= 360 && targetHero.hp < targetHero.maxHp * 0.5) {
      sim.castSkill(bot.id, 'd', { x: targetHero.x, y: targetHero.y });
    } else if (['dmg_buff', 'dash'].includes(arch.d) && d <= 320) {
      sim.castSkill(bot.id, 'd');
    }
  }

  // R (ультимейт)
  if (bot.cd.r <= 0 && bot.mp >= 100) {
    const rMax = hData.archetypes.r === 'snipe' ? 450 : 270;
    if (d <= rMax && (targetHero.hp <= targetHero.maxHp * 0.72 || bot.hp < bot.maxHp * 0.55)) {
      sim.castSkill(bot.id, 'r', { x: targetHero.x, y: targetHero.y });
    }
  }
}

export function updateSmartBotAI(sim, bot, dt) {
  bot.botThinkTimer -= dt;
  if (bot.botThinkTimer > 0) return;
  bot.botThinkTimer = 0.25;

  const hData = getHeroById(bot.heroId);
  bot._wantSecretShop = false;
  manageBotEconomy(sim, bot, hData);

  const fountain = FOUNTAINS[bot.team] || FOUNTAINS.dire;
  const distToFountain = dist(bot, fountain);

  // 1. Ждём полного отхила на фонтане, если уже там
  if (distToFountain <= fountain.r + 35 && (bot.hp < bot.maxHp * 0.88 || bot.mp < bot.maxMp * 0.60)) {
    bot._botHealingAtFountain = true;
    setBotGoal(sim, bot, fountain);
    return;
  }
  bot._botHealingAtFountain = false;

  const enemyHeroes = sim.heroes.filter(o => o.team !== bot.team && o.deadTimer <= 0 && o.hp > 0);
  const allyHeroes = sim.heroes.filter(o => o.team === bot.team && o !== bot && o.deadTimer <= 0 && o.hp > 0);

  const nearbyEnemies = enemyHeroes.filter(e => dist(bot, e) <= 520);
  const nearbyAllies = allyHeroes.filter(a => dist(bot, a) <= 520);

  let nearestEnemy = null;
  let nearestEnemyDist = Infinity;
  enemyHeroes.forEach(eh => {
    const d = dist(bot, eh);
    if (d < nearestEnemyDist) {
      nearestEnemyDist = d;
      nearestEnemy = eh;
    }
  });

  // 2. Проверка опасности (мало HP, агр вражеской башни, сильный численный перевес)
  const towerDanger = getDangerousEnemyTower(sim, bot);
  const lowHp = bot.hp < bot.maxHp * 0.30;
  const outnumbered = nearbyEnemies.length >= nearbyAllies.length + 2 && bot.hp < bot.maxHp * 0.58;

  if (lowHp || towerDanger || outnumbered) {
    useBotItems(sim, bot, nearbyEnemies.length > 0, true);
    castSmartSkills(sim, bot, hData, nearestEnemy, true, fountain);

    if (towerDanger && !lowHp && !outnumbered) {
      // Отступаем на безопасную дистанцию от башни в сторону фонтана
      const a = Math.atan2(fountain.y - towerDanger.y, fountain.x - towerDanger.x);
      setBotGoal(sim, bot, {
        x: towerDanger.x + Math.cos(a) * (towerDanger.range + 90),
        y: towerDanger.y + Math.sin(a) * (towerDanger.range + 90)
      });
    } else {
      setBotGoal(sim, bot, fountain);
    }
    return;
  }

  // 3. Защита базы (Трон или Т3 под угрозой)
  const alliedBuildings = sim.buildings.filter(b => b.team === bot.team && b.hp > 0);
  let threatenedBld = null;
  for (const b of alliedBuildings) {
    const attackers = enemyHeroes.filter(e => dist(e, b) < 340).length +
      sim.creeps.filter(c => c.team !== bot.team && c.hp > 0 && dist(c, b) < 260).length;
    if (attackers > 0 && (b.type === 'ancient' || b.type === 'barracks' || attackers >= 2 || dist(bot, b) < 900)) {
      threatenedBld = b;
      if (b.type === 'ancient') break;
    }
  }

  if (threatenedBld && dist(bot, threatenedBld) > 360) {
    // Прыгаем свитком телепорта если далеко
    const tpIdx = bot.inventory.findIndex(s => s && s.id === 'tp_scroll' && s.cd <= 0);
    if (tpIdx !== -1 && dist(bot, threatenedBld) > 1100) {
      sim.useItem(bot.id, tpIdx, { x: threatenedBld.x, y: threatenedBld.y });
      return;
    }
    setBotGoal(sim, bot, threatenedBld);
    return;
  }

  // 4. Поход в Секретную лавку за финальным артефактом при избытке золота
  if (bot._wantSecretShop && (!nearestEnemy || nearestEnemyDist > 600)) {
    const shopPt = SECRET_SHOPS[bot.team] || SECRET_SHOPS.dire;
    if (dist(bot, shopPt) > 150) {
      setBotGoal(sim, bot, shopPt);
      return;
    }
  }

  // 5. Бой с вражеским героем (с кайтингом для ренджей и проверкой башни)
  if (nearestEnemy && nearestEnemyDist <= 540) {
    const canDive = !isPointInsideEnemyTower(sim, bot.team, nearestEnemy) ||
      (nearestEnemy.hp < nearestEnemy.maxHp * 0.25 && bot.hp > bot.maxHp * 0.55);

    if (canDive) {
      bot.targetId = nearestEnemy.id;
      useBotItems(sim, bot, true, false);
      castSmartSkills(sim, bot, hData, nearestEnemy, false, fountain);

      const isRanged = bot.range >= 150;
      if (isRanged && nearestEnemyDist < bot.range * 0.58 && bot.atkCd > 0.15) {
        // Кайтим назад в сторону своего фонтана
        const awayA = Math.atan2(bot.y - nearestEnemy.y, bot.x - nearestEnemy.x);
        const fA = Math.atan2(fountain.y - bot.y, fountain.x - bot.x);
        const mixX = Math.cos(awayA) * 0.65 + Math.cos(fA) * 0.35;
        const mixY = Math.sin(awayA) * 0.65 + Math.sin(fA) * 0.35;
        setBotGoal(sim, bot, { x: bot.x + mixX * 140, y: bot.y + mixY * 140 });
      } else if (nearestEnemyDist > bot.range * 0.85) {
        setBotGoal(sim, bot, nearestEnemy);
      } else {
        bot.path = [];
        bot.tx = bot.x;
        bot.ty = bot.y;
      }
      return;
    }
  }

  // 6. Фарм крипов на линии (приоритет ласт-хитов) и безопасный пуш
  const laneEnemyCreeps = sim.creeps.filter(c => c.team !== bot.team && c.hp > 0 && dist(bot, c) <= 520);
  if (laneEnemyCreeps.length > 0) {
    laneEnemyCreeps.sort((a, b) => {
      const aKill = a.hp <= bot.dmg * 1.5 ? 0 : 1;
      const bKill = b.hp <= bot.dmg * 1.5 ? 0 : 1;
      if (aKill !== bKill) return aKill - bKill;
      return dist(bot, a) - dist(bot, b);
    });
    const bestCreep = laneEnemyCreeps[0];
    bot.targetId = bestCreep.id;

    if (!isPointInsideEnemyTower(sim, bot.team, bestCreep)) {
      const d = dist(bot, bestCreep);
      if (d > bot.range * 0.85) {
        setBotGoal(sim, bot, bestCreep);
      } else {
        bot.path = [];
        bot.tx = bot.x;
        bot.ty = bot.y;
      }
      return;
    }
  }

  // 7. Подбор руны поблизости (в радиусе 280) или фарм нейтралов
  const nearbyRune = (sim.runes || []).find(r => dist(bot, r) <= 280);
  if (nearbyRune && !isPointInsideEnemyTower(sim, bot.team, nearbyRune)) {
    setBotGoal(sim, bot, nearbyRune);
    return;
  }

  if (bot.lvl >= 3) {
    const allowedTiers = bot.lvl >= 8
      ? ['small', 'medium', 'hard', 'ancient']
      : (bot.lvl >= 6 ? ['small', 'medium', 'hard'] : (bot.lvl >= 4 ? ['small', 'medium'] : ['small']));
    let bestCamp = null;
    let bestCampDist = 520;
    for (const camp of JUNGLE_CAMPS) {
      if (!allowedTiers.includes(camp.tier)) continue;
      const hasAlive = sim.neutrals.some(n => n.campId === camp.id && n.hp > 0);
      if (!hasAlive) continue;
      const d = dist(bot, camp);
      if (d < bestCampDist) {
        bestCampDist = d;
        bestCamp = camp;
      }
    }
    if (bestCamp) {
      const neutral = sim.neutrals.find(n => n.campId === bestCamp.id && n.hp > 0);
      if (neutral) {
        bot.targetId = neutral.id;
        if (dist(bot, neutral) > bot.range * 0.85) setBotGoal(sim, bot, neutral);
        else {
          bot.path = [];
          bot.tx = bot.x;
          bot.ty = bot.y;
        }
        return;
      }
    }
  }

  // 8. Продвижение по своей линии к передовой волне крипов или базе врага
  const lanePts = LANES[bot.botLane] || LANES.mid;
  const directedPts = bot.team === 'radiant' ? lanePts : lanePts.slice().reverse();

  // Ищем наших живых крипов на этой линии, чтобы идти с волной, а не вперёд неё
  const alliedLaneCreeps = sim.creeps.filter(c => c.team === bot.team && c.lane === bot.botLane && c.hp > 0);
  if (alliedLaneCreeps.length > 0) {
    // Выбираем самого переднего союзного крипа на линии (ближайшего к вражескому трону)
    const enemyAncient = sim.buildings.find(b => b.team !== bot.team && b.type === 'ancient');
    alliedLaneCreeps.sort((a, b) => dist(a, enemyAncient) - dist(b, enemyAncient));
    const leadCreep = alliedLaneCreeps[0];
    if (!isPointInsideEnemyTower(sim, bot.team, leadCreep)) {
      // Держимся чуть позади передового крипа
      const backA = Math.atan2(fountain.y - leadCreep.y, fountain.x - leadCreep.x);
      setBotGoal(sim, bot, {
        x: leadCreep.x + Math.cos(backA) * 65,
        y: leadCreep.y + Math.sin(backA) * 65
      });
      return;
    }
  }

  // Идём по контрольным точкам линии, не заходя под пустую вражескую башню
  const targetGoal = directedPts[directedPts.length - 1];
  const midGoal = directedPts[1];
  const goal = dist(bot, midGoal) > 180 && sim.time < 240 ? midGoal : targetGoal;
  if (!isPointInsideEnemyTower(sim, bot.team, goal)) {
    setBotGoal(sim, bot, goal);
  } else {
    // Ждём волну крипов перед вражеской башней
    const enemyTowers = sim.buildings.filter(b => b.team !== bot.team && b.hp > 0 && b.dmg > 0);
    enemyTowers.sort((a, b) => dist(bot, a) - dist(bot, b));
    const nearT = enemyTowers[0];
    if (nearT) {
      const a = Math.atan2(fountain.y - nearT.y, fountain.x - nearT.x);
      setBotGoal(sim, bot, {
        x: nearT.x + Math.cos(a) * (nearT.range + 110),
        y: nearT.y + Math.sin(a) * (nearT.range + 110)
      });
    }
  }
}
