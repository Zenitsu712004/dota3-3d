import { WORLD, HG_ZONES, JUNGLE_HILLS, RAMPS, TREES, BOSS_PIT } from '../core/config.js';
import { state, hero, buildings, entities } from '../core/state.js';

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distToRiver(px, py) {
  const x1 = 675, y1 = 0, x2 = 3825, y2 = 4500;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function getElevation(x, y) {
  const inRad = x >= HG_ZONES.radiant.x1 && x <= HG_ZONES.radiant.x2 && y >= HG_ZONES.radiant.y1 && y <= HG_ZONES.radiant.y2;
  const inDire = x >= HG_ZONES.dire.x1 && x <= HG_ZONES.dire.x2 && y >= HG_ZONES.dire.y1 && y <= HG_ZONES.dire.y2;
  const inHill = JUNGLE_HILLS.some(h => {
    const dx = (x - h.cx) / h.rx;
    const dy = (y - h.cy) / h.ry;
    return dx * dx + dy * dy <= 1;
  });
  if (inRad || inDire || inHill) return 2;
  if (distToRiver(x, y) < 105 || Math.hypot(x - BOSS_PIT.x, y - BOSS_PIT.y) < BOSS_PIT.r) return 0;
  return 1;
}



export function isOnRamp(x, y) {
  return RAMPS.some(r => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2);
}

export function moveWithHeight(unit, nx, ny) {
  const canStep = (tx, ty) => {
    const curZ = getElevation(unit.x, unit.y);
    const nextZ = getElevation(tx, ty);
    const crossingBaseHG = (curZ === 2 && nextZ !== 2) || (curZ !== 2 && nextZ === 2);
    if (crossingBaseHG && !isOnRamp(unit.x, unit.y) && !isOnRamp(tx, ty)) return false;

    // Стенки пещеры Царя-Пельменя (вход со стороны реки у entranceX/entranceY)
    const dPitCur = Math.hypot(unit.x - BOSS_PIT.x, unit.y - BOSS_PIT.y);
    const dPitNext = Math.hypot(tx - BOSS_PIT.x, ty - BOSS_PIT.y);
    const crossingPitWall = (dPitCur > BOSS_PIT.r && dPitNext <= BOSS_PIT.r) || (dPitCur <= BOSS_PIT.r && dPitNext > BOSS_PIT.r);
    if (crossingPitWall) {
      const nearDoor = Math.hypot(tx - BOSS_PIT.entranceX, ty - BOSS_PIT.entranceY) < 75;
      if (!nearDoor) return false;
    }

    return true;
  };

  if (canStep(nx, ny)) {
    unit.x = clamp(nx, 50, WORLD - 50);
    unit.y = clamp(ny, 50, WORLD - 50);
  } else if (canStep(nx, unit.y)) {
    unit.x = clamp(nx, 50, WORLD - 50);
  } else if (canStep(unit.x, ny)) {
    unit.y = clamp(ny, 50, WORLD - 50);
  }
  unit.z = getElevation(unit.x, unit.y);
}

export function isInForest(x, y) {
  for (const t of TREES) {
    if (Math.hypot(t.x - x, t.y - y) < 250) {
      return true;
    }
  }
  return false;
}

function isLineBlockedByTrees(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return false;

  for (const t of TREES) {
    // Не блокируем видимость самого дерева, если стоим вплотную к нему
    if (Math.hypot(t.x - x2, t.y - y2) < 45) continue;
    const proj = ((t.x - x1) * dx + (t.y - y1) * dy) / lenSq;
    if (proj <= 0.08 || proj >= 0.92) continue;
    const closestX = x1 + proj * dx;
    const closestY = y1 + proj * dy;
    if (Math.hypot(t.x - closestX, t.y - closestY) < 52) {
      return true;
    }
  }
  return false;
}

export function getUnitVisionRadius(unit) {
  return isInForest(unit.x, unit.y) ? 290 : 620;
}

export function getHeroVisionRadius() {
  return getUnitVisionRadius(hero);
}

export function isVisibleToTeam(team, x, y, heroesList = state.heroes, buildingsList = buildings, creepsList = entities.creeps) {
  const list = heroesList && heroesList.length > 0 ? heroesList : [hero];
  const targetInPit = Math.hypot(x - BOSS_PIT.x, y - BOSS_PIT.y) <= BOSS_PIT.r;

  if (targetInPit) {
    return list.some(h => h.team === team && h.deadTimer <= 0 && Math.hypot(h.x - BOSS_PIT.x, h.y - BOSS_PIT.y) <= BOSS_PIT.r);
  }

  const targetZ = getElevation(x, y);

  for (const h of list) {
    if (h.team !== team || h.deadTimer > 0) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d > getUnitVisionRadius(h)) continue;
    // Снизу не видно хайграунд (кроме очень близкой дистанции у рампы)
    if (targetZ === 2 && getElevation(h.x, h.y) < 2 && d > 140) continue;
    if (!isLineBlockedByTrees(h.x, h.y, x, y)) return true;
  }

  for (const b of buildingsList) {
    if (b.team !== team || b.hp <= 0) continue;
    if (Math.hypot(b.x - x, b.y - y) <= 560) return true;
  }

  for (const c of creepsList) {
    if (c.team !== team || c.hp <= 0) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d > 380) continue;
    if (targetZ === 2 && getElevation(c.x, c.y) < 2 && d > 140) continue;
    if (!isLineBlockedByTrees(c.x, c.y, x, y)) return true;
  }

  return false;
}

export function isVisibleToRadiant(x, y) {
  return isVisibleToTeam(hero.team || 'radiant', x, y);
}
