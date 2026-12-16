import { WORLD, HG_ZONES, RAMPS, TREES } from '../core/config.js';
import { hero, buildings, entities } from '../core/state.js';

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distToRiver(px, py) {
  const x1 = 450, y1 = 0, x2 = 2550, y2 = 3000;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function getElevation(x, y) {
  const inRad = x >= HG_ZONES.radiant.x1 && x <= HG_ZONES.radiant.x2 && y >= HG_ZONES.radiant.y1 && y <= HG_ZONES.radiant.y2;
  const inDire = x >= HG_ZONES.dire.x1 && x <= HG_ZONES.dire.x2 && y >= HG_ZONES.dire.y1 && y <= HG_ZONES.dire.y2;
  if (inRad || inDire) return 2;
  if (distToRiver(x, y) < 70) return 0;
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
    return !crossingBaseHG || isOnRamp(unit.x, unit.y) || isOnRamp(tx, ty);
  };

  if (canStep(nx, ny)) {
    unit.x = clamp(nx, 40, WORLD - 40);
    unit.y = clamp(ny, 40, WORLD - 40);
  } else if (canStep(nx, unit.y)) {
    unit.x = clamp(nx, 40, WORLD - 40);
  } else if (canStep(unit.x, ny)) {
    unit.y = clamp(ny, 40, WORLD - 40);
  }
  unit.z = getElevation(unit.x, unit.y);
}

export function isInForest(x, y) {
  let count = 0;
  for (const t of TREES) {
    if (Math.hypot(t.x - x, t.y - y) < 160) {
      count++;
      if (count >= 2) return true;
    }
  }
  return false;
}

export function getHeroVisionRadius() {
  return isInForest(hero.x, hero.y) ? 250 : 520;
}

export function isVisibleToRadiant(x, y) {
  if (hero.deadTimer <= 0 && Math.hypot(hero.x - x, hero.y - y) <= getHeroVisionRadius()) {
    return true;
  }
  for (const b of buildings) {
    if (b.team === 'radiant' && b.hp > 0 && Math.hypot(b.x - x, b.y - y) <= 480) {
      return true;
    }
  }
  for (const c of entities.creeps) {
    if (c.team === 'radiant' && c.hp > 0 && Math.hypot(c.x - x, c.y - y) <= 320) {
      return true;
    }
  }
  return false;
}
