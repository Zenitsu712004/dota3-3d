import { WORLD, TREES, BOSS_PIT } from '../core/config.js';
import { clamp, getElevation, isOnRamp, moveWithHeight } from './movement.js';

const CELL = 50;
const GRID = Math.floor(WORLD / CELL); // 90x90 для карты 4500x4500

function toGrid(v) {
  return clamp(Math.floor(v / CELL), 0, GRID - 1);
}

function cellCenter(gx, gy) {
  return { x: gx * CELL + CELL * 0.5, y: gy * CELL + CELL * 0.5 };
}

function isBlockedStatic(cx, cy, buildings) {
  for (let i = 0; i < TREES.length; i++) {
    const t = TREES[i];
    if (Math.hypot(cx - t.x, cy - t.y) < 24) return true;
  }
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.hp > 0 && Math.hypot(cx - b.x, cy - b.y) < b.r + 14) return true;
  }
  return false;
}

function canCrossPitBoundary(p1, p2) {
  const d1 = Math.hypot(p1.x - BOSS_PIT.x, p1.y - BOSS_PIT.y);
  const d2 = Math.hypot(p2.x - BOSS_PIT.x, p2.y - BOSS_PIT.y);
  const crossing = (d1 > BOSS_PIT.r && d2 <= BOSS_PIT.r) || (d1 <= BOSS_PIT.r && d2 > BOSS_PIT.r);
  if (!crossing) return true;
  return Math.hypot(p2.x - BOSS_PIT.entranceX, p2.y - BOSS_PIT.entranceY) < 75 ||
    Math.hypot(p1.x - BOSS_PIT.entranceX, p1.y - BOSS_PIT.entranceY) < 75;
}

function canCrossCells(gx1, gy1, gx2, gy2, buildings) {
  const p1 = cellCenter(gx1, gy1);
  const p2 = cellCenter(gx2, gy2);
  if (isBlockedStatic(p2.x, p2.y, buildings)) return false;

  const z1 = getElevation(p1.x, p1.y);
  const z2 = getElevation(p2.x, p2.y);
  if ((z1 === 2) !== (z2 === 2)) {
    if (!isOnRamp(p1.x, p1.y) && !isOnRamp(p2.x, p2.y)) return false;
  }
  if (!canCrossPitBoundary(p1, p2)) return false;

  // Запрещаем срезать углы по диагонали через стену ХГ, пещеры или здание
  if (gx1 !== gx2 && gy1 !== gy2) {
    const pa = cellCenter(gx2, gy1);
    const pb = cellCenter(gx1, gy2);
    const za = getElevation(pa.x, pa.y);
    const zb = getElevation(pb.x, pb.y);
    if ((z1 === 2) !== (za === 2) && !isOnRamp(p1.x, p1.y) && !isOnRamp(pa.x, pa.y)) return false;
    if ((z1 === 2) !== (zb === 2) && !isOnRamp(p1.x, p1.y) && !isOnRamp(pb.x, pb.y)) return false;
    if (!canCrossPitBoundary(p1, pa) || !canCrossPitBoundary(p1, pb)) return false;
    if (isBlockedStatic(pa.x, pa.y, buildings) || isBlockedStatic(pb.x, pb.y, buildings)) return false;
  }
  return true;
}

export function hasClearLine(a, b, buildings = []) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(2, Math.ceil(d / 20));
  let prev = a;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    const next = { x: px, y: py };
    const curZ = getElevation(prev.x, prev.y);
    const nextZ = getElevation(px, py);
    if ((curZ === 2) !== (nextZ === 2)) {
      if (!isOnRamp(prev.x, prev.y) && !isOnRamp(px, py)) return false;
    }
    if (!canCrossPitBoundary(prev, next)) return false;
    if (isBlockedStatic(px, py, buildings)) return false;
    prev = next;
  }
  return true;
}

function findNearestWalkableCell(gx, gy, buildings) {
  const c0 = cellCenter(gx, gy);
  if (!isBlockedStatic(c0.x, c0.y, buildings)) return { gx, gy };
  for (let rad = 1; rad <= 3; rad++) {
    let best = null;
    let bestD = Infinity;
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const nx = clamp(gx + dx, 0, GRID - 1);
        const ny = clamp(gy + dy, 0, GRID - 1);
        const p = cellCenter(nx, ny);
        if (!isBlockedStatic(p.x, p.y, buildings)) {
          const dd = dx * dx + dy * dy;
          if (dd < bestD) { bestD = dd; best = { gx: nx, gy: ny }; }
        }
      }
    }
    if (best) return best;
  }
  return { gx, gy };
}

class MinHeap {
  constructor() { this.data = []; }
  push(node) {
    this.data.push(node);
    let i = this.data.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.data[p].f <= this.data[i].f) break;
      const tmp = this.data[p]; this.data[p] = this.data[i]; this.data[i] = tmp;
      i = p;
    }
  }
  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      let i = 0;
      const n = this.data.length;
      while (true) {
        let best = i;
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        if (l < n && this.data[l].f < this.data[best].f) best = l;
        if (r < n && this.data[r].f < this.data[best].f) best = r;
        if (best === i) break;
        const tmp = this.data[i]; this.data[i] = this.data[best]; this.data[best] = tmp;
        i = best;
      }
    }
    return top;
  }
  get size() { return this.data.length; }
}

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
];

export function findPath(from, to, buildings = []) {
  const goalClamped = { x: clamp(to.x, 50, WORLD - 50), y: clamp(to.y, 50, WORLD - 50) };
  if (hasClearLine(from, goalClamped, buildings)) {
    return [goalClamped];
  }

  const startCell = findNearestWalkableCell(toGrid(from.x), toGrid(from.y), buildings);
  const goalCell = findNearestWalkableCell(toGrid(goalClamped.x), toGrid(goalClamped.y), buildings);

  const total = GRID * GRID;
  const gScore = new Float32Array(total).fill(Infinity);
  const parent = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);

  const startIdx = startCell.gy * GRID + startCell.gx;
  const goalIdx = goalCell.gy * GRID + goalCell.gx;
  gScore[startIdx] = 0;

  const heap = new MinHeap();
  const h0 = Math.hypot(goalCell.gx - startCell.gx, goalCell.gy - startCell.gy);
  heap.push({ idx: startIdx, gx: startCell.gx, gy: startCell.gy, f: h0 });

  let found = false;
  let iterations = 0;
  const MAX_ITER = 5500;

  while (heap.size > 0 && iterations++ < MAX_ITER) {
    const cur = heap.pop();
    if (cur.idx === goalIdx) {
      found = true;
      break;
    }
    if (closed[cur.idx]) continue;
    closed[cur.idx] = 1;

    for (let d = 0; d < DIRS.length; d++) {
      const nx = cur.gx + DIRS[d][0];
      const ny = cur.gy + DIRS[d][1];
      if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;

      const nIdx = ny * GRID + nx;
      if (closed[nIdx]) continue;
      if (!canCrossCells(cur.gx, cur.gy, nx, ny, buildings)) continue;

      const tentativeG = gScore[cur.idx] + DIRS[d][2];
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        parent[nIdx] = cur.idx;
        const h = Math.hypot(goalCell.gx - nx, goalCell.gy - ny);
        heap.push({ idx: nIdx, gx: nx, gy: ny, f: tentativeG + h });
      }
    }
  }

  if (!found) {
    return [goalClamped];
  }

  const raw = [];
  let trace = goalIdx;
  while (trace !== -1 && trace !== startIdx) {
    const gx = trace % GRID;
    const gy = Math.floor(trace / GRID);
    raw.push(cellCenter(gx, gy));
    trace = parent[trace];
  }
  raw.reverse();
  if (raw.length > 0) {
    raw[raw.length - 1] = goalClamped;
  } else {
    raw.push(goalClamped);
  }

  const smoothed = [];
  let anchor = { x: from.x, y: from.y };
  let i = 0;
  while (i < raw.length) {
    let farthest = i;
    for (let j = raw.length - 1; j > i; j--) {
      if (hasClearLine(anchor, raw[j], buildings)) {
        farthest = j;
        break;
      }
    }
    smoothed.push(raw[farthest]);
    anchor = raw[farthest];
    i = farthest + 1;
  }

  return smoothed.length > 0 ? smoothed : [goalClamped];
}

export function resolveObstacleCollisions(unit, buildings = [], allHeroes = []) {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.hp <= 0) continue;
    const minDist = (unit.r || 20) + b.r;
    const dx = unit.x - b.x;
    const dy = unit.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < minDist) {
      const push = minDist - d;
      moveWithHeight(unit, unit.x + (dx / d) * push, unit.y + (dy / d) * push);
    }
  }

  for (let i = 0; i < TREES.length; i++) {
    const t = TREES[i];
    const minDist = (unit.r || 20) + 12;
    const dx = unit.x - t.x;
    const dy = unit.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < minDist) {
      const push = minDist - d;
      moveWithHeight(unit, unit.x + (dx / d) * push, unit.y + (dy / d) * push);
    }
  }

  for (let i = 0; i < allHeroes.length; i++) {
    const other = allHeroes[i];
    if (other === unit || other.deadTimer > 0) continue;
    const minDist = (unit.r || 20) + (other.r || 20) - 4;
    const dx = unit.x - other.x;
    const dy = unit.y - other.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < minDist) {
      const push = (minDist - d) * 0.35;
      moveWithHeight(unit, unit.x + (dx / d) * push, unit.y + (dy / d) * push);
    }
  }
}

export function stepUnitAlongPath(unit, dt, buildings = [], allHeroes = []) {
  if (!unit.path || unit.path.length === 0) {
    const d = Math.hypot(unit.tx - unit.x, unit.ty - unit.y);
    if (d > 4) {
      const nx = unit.x + ((unit.tx - unit.x) / d) * unit.speed * dt;
      const ny = unit.y + ((unit.ty - unit.y) / d) * unit.speed * dt;
      moveWithHeight(unit, nx, ny);
      resolveObstacleCollisions(unit, buildings, allHeroes);
    }
    return;
  }

  let remainingDist = unit.speed * dt;
  while (remainingDist > 0.5 && unit.path.length > 0) {
    const wp = unit.path[0];
    const dx = wp.x - unit.x;
    const dy = wp.y - unit.y;
    const d = Math.hypot(dx, dy);
    const arrivalEps = unit.path.length > 1 ? 14 : 4;

    if (d <= arrivalEps) {
      unit.path.shift();
      continue;
    }

    const stepLen = Math.min(remainingDist, d);
    const nx = unit.x + (dx / d) * stepLen;
    const ny = unit.y + (dy / d) * stepLen;
    moveWithHeight(unit, nx, ny);
    remainingDist -= stepLen;
    break;
  }

  if (unit.path.length > 0) {
    unit.tx = unit.path[0].x;
    unit.ty = unit.path[0].y;
  } else {
    unit.tx = unit.x;
    unit.ty = unit.y;
  }

  resolveObstacleCollisions(unit, buildings, allHeroes);
}
