import { WORLD, FOUNTAINS, HG_ZONES, JUNGLE_HILLS, RAMPS, LANES, JUNGLE_PATHS, JUNGLE_CAMPS, TREES, SECRET_SHOPS, BOSS_PIT, RUNE_SPOTS } from '../core/config.js';
import { scene, menuScene, to3D } from './sceneManager.js';
import { mapTemplates, loadMapAssets, onMapAssetsUpdated } from './assetLoader.js';
import { getElevation } from '../systems/movement.js';

function makeProceduralTexture(drawFn, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  drawFn(ctx, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

export const grassTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#1b3826';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 280; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#274f35' : (i % 3 === 1 ? '#14291c' : '#2e5d3e');
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
}, 36);

export const roadTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#4e453a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#62574a' : '#3a3229';
    ctx.fillRect(Math.random() * w, Math.random() * h, 5, 4);
  }
}, 18);

export const baseStoneTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 32) {
    for (let x = 0; x < w; x += 32) {
      const ox = (y / 32) % 2 === 0 ? 0 : 16;
      ctx.strokeRect((x + ox) % w, y, 32, 32);
    }
  }
}, 16);

export const waterTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)';
  ctx.lineWidth = 2.5;
  for (let y = 8; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y - 5, w * 0.7, y + 5, w, y);
    ctx.stroke();
  }
}, 22);

const animatedSpinners = [];
const battlePropsGroup = new THREE.Group();
const menuPropsGroup = new THREE.Group();

function cloneGLBWithShadows(tpl, tintHex = null) {
  const obj = tpl.clone();
  obj.traverse(n => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      if (n.material && n.material.map) n.material.map.encoding = THREE.sRGBEncoding;
      if (tintHex !== null && n.material) {
        n.material = n.material.clone();
        n.material.color.lerp(new THREE.Color(tintHex), 0.42);
      }
    }
  });
  return obj;
}

export function animateMapObjects(nowSec) {
  animatedSpinners.forEach(item => {
    if (item.kind === 'crystal') {
      item.mesh.rotation.y = nowSec * 1.4;
      item.mesh.position.y = item.baseY + Math.sin(nowSec * 2.5) * 3.5;
    } else if (item.kind === 'halo') {
      item.mesh.rotation.z = nowSec * 1.8;
    } else if (item.kind === 'coin') {
      item.mesh.rotation.y = nowSec * 2.2;
      item.mesh.position.y = item.baseY + Math.sin(nowSec * 3.0) * 2.5;
    }
  });
}

export function build3DMap() {
  scene.add(battlePropsGroup);

  const land = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD, 20, WORLD),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
  );
  land.position.set(0, -10, 0);
  land.receiveShadow = true;
  scene.add(land);

  // Река от (675, 0) до (3825, 4500) для карты 4500x4500
  const rStart = to3D(675, 0, 1);
  const rEnd = to3D(3825, 4500, 1);
  const riverLen = rStart.distanceTo(rEnd) + 300;

  const riverBed = new THREE.Mesh(
    new THREE.BoxGeometry(230, 0.6, riverLen),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
  );
  riverBed.position.copy(rStart).lerp(rEnd, 0.5);
  riverBed.position.y = 0.3;
  riverBed.lookAt(rEnd.x, 0.3, rEnd.z);
  scene.add(riverBed);

  const river = new THREE.Mesh(
    new THREE.BoxGeometry(205, 0.6, riverLen),
    new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.88 })
  );
  river.position.copy(rStart).lerp(rEnd, 0.5);
  river.position.y = 1.0;
  river.lookAt(rEnd.x, 1.0, rEnd.z);
  scene.add(river);

  // Дороги линий с каменной кромкой
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  Object.values(LANES).forEach(pts => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = to3D(pts[i].x, pts[i].y, 1);
      const p2 = to3D(pts[i + 1].x, pts[i + 1].y, 1);
      const len = p1.distanceTo(p2);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(102, 2, len + 52), curbMat);
      curb.position.copy(p1).lerp(p2, 0.5);
      curb.position.y = 1.0;
      curb.lookAt(p2.x, 1.0, p2.z);
      curb.receiveShadow = true;
      scene.add(curb);

      const road = new THREE.Mesh(new THREE.BoxGeometry(92, 3, len + 46), roadMat);
      road.position.copy(p1).lerp(p2, 0.5);
      road.position.y = 1.6;
      road.lookAt(p2.x, 1.6, p2.z);
      road.receiveShadow = true;
      scene.add(road);
    }
  });

  // Лесные тропинки с учётом высоты хайграундов
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x5c4938, roughness: 0.95 });
  JUNGLE_PATHS.forEach(pts => {
    for (let i = 0; i < pts.length - 1; i++) {
      const z1 = getElevation(pts[i].x, pts[i].y);
      const z2 = getElevation(pts[i + 1].x, pts[i + 1].y);
      const p1 = to3D(pts[i].x, pts[i].y, z1);
      const p2 = to3D(pts[i + 1].x, pts[i + 1].y, z2);
      const len = p1.distanceTo(p2);
      const path = new THREE.Mesh(new THREE.BoxGeometry(40, 2, len + 20), pathMat);
      path.position.copy(p1).lerp(p2, 0.5);
      path.position.y += 1.1;
      path.lookAt(p2.x, p2.y + 1.1, p2.z);
      path.receiveShadow = true;
      scene.add(path);
    }
  });

    // Хайграунды баз
  [
    { zone: HG_ZONES.radiant, color: 0x22543d },
    { zone: HG_ZONES.dire, color: 0x581c24 }
  ].forEach(item => {
    const w = item.zone.x2 - item.zone.x1;
    const d = item.zone.y2 - item.zone.y1;
    const cx = (item.zone.x1 + item.zone.x2) / 2 - WORLD / 2;
    const cz = (item.zone.y1 + item.zone.y2) / 2 - WORLD / 2;
    const hgMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 38, d),
      new THREE.MeshStandardMaterial({ map: baseStoneTex, color: item.color, roughness: 0.85 })
    );
    hgMesh.position.set(cx, 19, cz);
    hgMesh.receiveShadow = true;
    hgMesh.castShadow = true;
    scene.add(hgMesh);
  });

  // Округлые лесные возвышенности (террасированные холмы Света и Тьмы)
  const cliffMat = new THREE.MeshStandardMaterial({ map: baseStoneTex, color: 0x3b4856, roughness: 0.92 });
  const hillTopMat = new THREE.MeshStandardMaterial({ map: grassTex, color: 0x2d6a4f, roughness: 0.88 });

  JUNGLE_HILLS.forEach(h => {
    const cx = h.cx - WORLD / 2;
    const cz = h.cy - WORLD / 2;
    const tiers = [
      { scale: 1.07, height: 12, y: 6,  mat: cliffMat },
      { scale: 1.03, height: 14, y: 19, mat: cliffMat },
      { scale: 1.00, height: 12, y: 32, mat: hillTopMat }
    ];
    tiers.forEach(t => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, t.height, 40), t.mat);
      cyl.scale.set(h.rx * t.scale, 1, h.ry * t.scale);
      cyl.position.set(cx, t.y, cz);
      cyl.receiveShadow = true;
      cyl.castShadow = true;
      scene.add(cyl);
    });
  });

  // Ступенчатые каменные рампы с факелами (включая выход на воду)
  const rampMat = new THREE.MeshStandardMaterial({ map: baseStoneTex, color: 0x94a3b8, roughness: 0.8 });
  RAMPS.forEach(r => {
    const rw = r.x2 - r.x1;
    const rd = r.y2 - r.y1;
    const rcx = (r.x1 + r.x2) / 2 - WORLD / 2;
    const rcz = (r.y1 + r.y2) / 2 - WORLD / 2;
    const rxMid = (r.x1 + r.x2) / 2;
    const ryMid = (r.y1 + r.y2) / 2;

    // Определяем, в какую сторону поднимается рампа (к ближайшему центру ХГ или лесного холма)
    const centers = [
      { x: 700, y: 3800 },
      { x: 3800, y: 700 },
      ...JUNGLE_HILLS.map(h => ({ x: h.cx, y: h.cy }))
    ];
    let nearest = centers[0];
    let bestD = Infinity;
    for (const c of centers) {
      const d = Math.hypot(rxMid - c.x, ryMid - c.y);
      if (d < bestD) { bestD = d; nearest = c; }
    }

    const dxToTop = nearest.x - rxMid;
    const dyToTop = nearest.y - ryMid;
    const isHorizRamp = Math.abs(dxToTop) > Math.abs(dyToTop);
    const isRad = rxMid + ryMid > WORLD || rxMid < 2000;
    const steps = 5;

    for (let s = 0; s < steps; s++) {
      const frac = (s + 1) / steps;
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(
          isHorizRamp ? rw / steps + 8 : rw,
          38 * frac,
          isHorizRamp ? rd : rd / steps + 8
        ),
        rampMat
      );
      const stepOffset = ((s / (steps - 1)) - 0.5) * (isHorizRamp ? rw : rd) * 0.78;
      if (isHorizRamp) {
        const dir = dxToTop >= 0 ? 1 : -1;
        stepMesh.position.set(rcx + stepOffset * dir, (38 * frac) / 2, rcz);
      } else {
        const dir = dyToTop >= 0 ? 1 : -1;
        stepMesh.position.set(rcx, (38 * frac) / 2, rcz + stepOffset * dir);
      }
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      scene.add(stepMesh);
    }

    const torchColor = isRad ? 0x4ade80 : 0xf87171;
    const torchOffsets = isHorizRamp ? [[0, -rd / 2], [0, rd / 2]] : [[-rw / 2, 0], [rw / 2, 0]];
    torchOffsets.forEach(([ox, oz]) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(3.5, 5, 24, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155 })
      );
      post.position.set(rcx + ox, 38 + 12, rcz + oz);
      post.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(5.5, 0),
        new THREE.MeshStandardMaterial({ color: torchColor, emissive: torchColor, emissiveIntensity: 1.2 })
      );
      flame.position.set(rcx + ox, 38 + 27, rcz + oz);
      scene.add(post, flame);
    });
  });


  buildCampMarkers();
  buildFountains();
  buildSecretShops();
  buildRuneSpots();
  rebuildBattleGLBProps();

  onMapAssetsUpdated(() => {
    rebuildBattleGLBProps();
    rebuildMenuGLBProps();
  });
  loadMapAssets();
}

function rebuildBattleGLBProps() {
  while (battlePropsGroup.children.length > 0) {
    battlePropsGroup.remove(battlePropsGroup.children[0]);
  }

  buildBaseWallsGLB(battlePropsGroup);
  buildForestTreesGLB(battlePropsGroup);
  buildMidBridgeAndRiverRocksGLB(battlePropsGroup);
  buildBossPitGLB(battlePropsGroup);
  buildSecretShopMerchantsGLB(battlePropsGroup);
}

function buildBaseWallsGLB(parent) {
  const isBlockedByOpening = (wx, wy) => {
    const nearRamp = RAMPS.some(r => wx >= r.x1 - 36 && wx <= r.x2 + 36 && wy >= r.y1 - 36 && wy <= r.y2 + 36);
    const nearMid = Math.hypot(wx - 1425, wy - 3075) < 170 || Math.hypot(wx - 3075, wy - 1425) < 170;
    return nearRamp || nearMid;
  };

  const fallbackWallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const fallbackPillarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });

  const buildFenceLine = (x1, y1, x2, y2, team) => {
    const isHoriz = Math.abs(y2 - y1) < 1;
const len = Math.hypot(x2 - x1, y2 - y1);
const step = 52;
const count = Math.floor(len / step);
const orbColor = team === 'radiant' ? 0x22c55e : 0xef4444;
for (let i = 0; i <= count; i++) {
const wx = x1 + (x2 - x1) * (i / count);
const wy = y1 + (y2 - y1) * (i / count);
if (isBlockedByOpening(wx, wy)) continue;
const pos = to3D(wx, wy, 2);
if (i % 2 === 0) {
if (mapTemplates.wallPillar) {
const p = cloneGLBWithShadows(mapTemplates.wallPillar);
p.scale.set(22, 26, 22);
p.position.set(pos.x, pos.y, pos.z);
parent.add(p);
} else {
const p = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), fallbackPillarMat);
p.position.set(pos.x, pos.y + 11, pos.z);
p.castShadow = true;
parent.add(p);
}
if (i % 4 === 0) {
const orb = new THREE.Mesh(
new THREE.OctahedronGeometry(4.5, 0),
new THREE.MeshStandardMaterial({ color: orbColor, emissive: orbColor, emissiveIntensity: 1.0 })
);
orb.position.set(pos.x, pos.y + 38, pos.z);
parent.add(orb);
}
}
if (i < count) {
const nwx = x1 + (x2 - x1) * ((i + 1) / count);
const nwy = y1 + (y2 - y1) * ((i + 1) / count);
if (!isBlockedByOpening(nwx, nwy)) {
const mx = pos.x + (isHoriz ? step / 2 : 0);
const mz = pos.z + (isHoriz ? 0 : step / 2);
if (mapTemplates.wall) {
const wMesh = cloneGLBWithShadows(mapTemplates.wall);
wMesh.scale.set(52, 22, 16);
wMesh.position.set(mx, pos.y, mz);
if (!isHoriz) wMesh.rotation.y = Math.PI / 2;
parent.add(wMesh);
} else {
const rail = new THREE.Mesh(
new THREE.BoxGeometry(isHoriz ? step : 8, 12, isHoriz ? 8 : step),
fallbackWallMat
);
rail.position.set(mx, pos.y + 6, mz);
parent.add(rail);
}
}
}
}
};
buildFenceLine(30, 3085, 1415, 3085, 'radiant');
buildFenceLine(1415, 3085, 1415, 4470, 'radiant');
buildFenceLine(3085, 30, 3085, 1415, 'dire');
buildFenceLine(3085, 1415, 4470, 1415, 'dire');
if (mapTemplates.flag) {
[
{ x: 1345, y: 3015, tint: 0x22c55e, rot: Math.PI / 4 },
{ x: 1495, y: 3165, tint: 0x22c55e, rot: Math.PI / 4 },
{ x: 3005, y: 1345, tint: 0xef4444, rot: -Math.PI * 0.75 },
{ x: 3155, y: 1495, tint: 0xef4444, rot: -Math.PI * 0.75 }
].forEach(fl => {
const f = cloneGLBWithShadows(mapTemplates.flag, fl.tint);
f.scale.set(28, 28, 28);
const p = to3D(fl.x, fl.y, 2);
f.position.set(p.x, p.y, p.z);
f.rotation.y = fl.rot;
parent.add(f);
});
}
}
function buildForestTreesGLB(parent) {
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
const leavesMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
TREES.forEach((t, idx) => {
const pos = to3D(t.x, t.y, getElevation(t.x, t.y));
const tpl = idx % 3 === 0 ? mapTemplates.treeSmall : mapTemplates.treeLarge;
if (tpl) {
const tree = cloneGLBWithShadows(tpl);
const s = (idx % 3 === 0 ? 46 : 54) + (idx % 4) * 3;
tree.scale.set(s, s, s);
tree.rotation.y = (idx * 1.7) % (Math.PI * 2);
tree.position.copy(pos);
parent.add(tree);
if (mapTemplates.rocksSmall && idx % 2 === 0) {
const rock = cloneGLBWithShadows(mapTemplates.rocksSmall);
rock.scale.set(18, 18, 18);
rock.position.set(pos.x + 16, pos.y, pos.z - 12);
rock.rotation.y = idx;
parent.add(rock);
}
} else {
const group = new THREE.Group();
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 30, 7), trunkMat);
trunk.position.y = 15;
const crown1 = new THREE.Mesh(new THREE.ConeGeometry(26, 48, 8), leavesMat);
crown1.position.y = 42;
crown1.castShadow = true;
const crown2 = new THREE.Mesh(new THREE.ConeGeometry(19, 38, 8), leavesMat);
crown2.position.y = 64;
crown2.castShadow = true;
group.add(trunk, crown1, crown2);
group.position.copy(pos);
parent.add(group);
}
});
}
function buildMidBridgeAndRiverRocksGLB(parent) {
// Мост по центру мида (2250, 2250 -> 0, 0)
if (mapTemplates.bridge) {
const bridge = cloneGLBWithShadows(mapTemplates.bridge);
bridge.scale.set(135, 28, 220);
bridge.position.set(0, -4, 0);
bridge.rotation.y = -Math.PI / 4;
parent.add(bridge);
} else {
const deck = new THREE.Mesh(
new THREE.BoxGeometry(118, 8, 210),
new THREE.MeshStandardMaterial({ map: baseStoneTex, color: 0x64748b })
);
deck.position.set(0, 3, 0);
deck.rotation.y = -Math.PI / 4;
deck.receiveShadow = true;
parent.add(deck);
}
const rockSpots = [
{ x: 920, y: 580 }, { x: 1180, y: 920 }, { x: 1850, y: 1820 },
{ x: 2620, y: 2720 }, { x: 2980, y: 3180 }, { x: 3320, y: 3680 }, { x: 3680, y: 4080 }
];
rockSpots.forEach((pt, idx) => {
const tpl = idx % 2 === 0 ? mapTemplates.rocksLarge : mapTemplates.rocksSmall;
if (!tpl) return;
const p = to3D(pt.x, pt.y, 1);
const side = idx % 2 === 0 ? 115 : -115;
const r = cloneGLBWithShadows(tpl);
const s = idx % 2 === 0 ? 30 : 25;
r.scale.set(s, s, s);
r.position.set(p.x + side, 0, p.z - side * 0.5);
r.rotation.y = idx * 1.1;
parent.add(r);
});
}
function buildBossPitGLB(parent) {
const pitPos = to3D(BOSS_PIT.x, BOSS_PIT.y, 0);
const pitFloor = new THREE.Mesh(
new THREE.CircleGeometry(BOSS_PIT.r, 36),
new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.95 })
);
pitFloor.rotation.x = -Math.PI / 2;
pitFloor.position.set(pitPos.x, 1.5, pitPos.z);
pitFloor.receiveShadow = true;
parent.add(pitFloor);
const emblemRing = new THREE.Mesh(
new THREE.RingGeometry(BOSS_PIT.r - 16, BOSS_PIT.r - 8, 36),
new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
);
emblemRing.rotation.x = -Math.PI / 2;
emblemRing.position.set(pitPos.x, 2.0, pitPos.z);
parent.add(emblemRing);
const wallMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.9 });
const segments = 24;
for (let i = 0; i < segments; i++) {
const ang = (i / segments) * Math.PI * 2;
const wx = BOSS_PIT.x + Math.cos(ang) * BOSS_PIT.r;
const wy = BOSS_PIT.y + Math.sin(ang) * BOSS_PIT.r;
if (Math.hypot(wx - BOSS_PIT.entranceX, wy - BOSS_PIT.entranceY) < 75) continue;
const p = to3D(wx, wy, 0);
if (mapTemplates.rocksLarge) {
const rock = cloneGLBWithShadows(mapTemplates.rocksLarge);
rock.scale.set(42, 65, 42);
rock.position.set(p.x, 0, p.z);
rock.rotation.y = ang;
parent.add(rock);
} else {
const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(34, 0), wallMat);
rock.position.set(p.x, 22, p.z);
rock.castShadow = true;
parent.add(rock);
}
}
// Факелы на входе в пещеру Царя-Пельменя
const doorPos = to3D(BOSS_PIT.entranceX, BOSS_PIT.entranceY, 0);
[-45, 45].forEach(off => {
const flame = new THREE.Mesh(
new THREE.OctahedronGeometry(7, 0),
new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf97316, emissiveIntensity: 1.2 })
);
flame.position.set(doorPos.x + off, 38, doorPos.z - off * 0.5);
parent.add(flame);
});
}
function buildRuneSpots() {
RUNE_SPOTS.forEach(spot => {
const zLevel = spot.kind === 'power' ? 0 : getElevation(spot.x, spot.y);
const p = to3D(spot.x, spot.y, zLevel);
const col = spot.kind === 'power' ? 0x38bdf8 : 0xf59e0b;
const ring = new THREE.Mesh(
new THREE.RingGeometry(22, 29, 24),
new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
);
ring.rotation.x = -Math.PI / 2;
ring.position.set(p.x, p.y + 1.8, p.z);
const pad = new THREE.Mesh(
new THREE.CylinderGeometry(18, 22, 4, 12),
new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
);
pad.position.set(p.x, p.y + 2, p.z);
scene.add(ring, pad);
});
}
function buildCampMarkers() {
const tierColors = { small: 0xeab308, medium: 0xf97316, hard: 0xef4444, ancient: 0xa855f7 };
JUNGLE_CAMPS.forEach(camp => {
const pos = to3D(camp.x, camp.y, getElevation(camp.x, camp.y));
const color = tierColors[camp.tier] || 0xfacc15;
const ring = new THREE.Mesh(
new THREE.RingGeometry(36, 42, 24),
new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
);
ring.rotation.x = -Math.PI / 2;
ring.position.set(pos.x, pos.y + 1.2, pos.z);
scene.add(ring);
const totem = new THREE.Mesh(
new THREE.CylinderGeometry(4, 7, 18, 6),
new THREE.MeshStandardMaterial({ color: 0x334155 })
);
totem.position.set(pos.x - 42, pos.y + 9, pos.z - 28);
totem.castShadow = true;
const gem = new THREE.Mesh(
new THREE.OctahedronGeometry(6, 0),
new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 })
);
gem.position.set(pos.x - 42, pos.y + 23, pos.z - 28);
scene.add(totem, gem);
});
}
function buildFountains() {
[
{ f: FOUNTAINS.radiant, color: 0x22c55e, waterColor: 0x10b981 },
{ f: FOUNTAINS.dire, color: 0xef4444, waterColor: 0xdc2626 }
].forEach(item => {
const pos = to3D(item.f.x, item.f.y, 2);
const group = new THREE.Group();
const outerRing = new THREE.Mesh(
new THREE.RingGeometry(item.f.r - 10, item.f.r, 40),
new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
);
outerRing.rotation.x = -Math.PI / 2;
outerRing.position.y = 1.2;
const baseStep = new THREE.Mesh(
new THREE.CylinderGeometry(74, 82, 8, 16),
new THREE.MeshStandardMaterial({ map: baseStoneTex, color: 0x475569, roughness: 0.8 })
);
baseStep.position.y = 4;
baseStep.receiveShadow = true;
const bowlRim = new THREE.Mesh(
new THREE.CylinderGeometry(62, 68, 14, 20, 1, true),
new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7, side: THREE.DoubleSide })
);
bowlRim.position.y = 12;
bowlRim.castShadow = true;
const waterSurface = new THREE.Mesh(
new THREE.CircleGeometry(61, 24),
new THREE.MeshBasicMaterial({ color: item.waterColor, transparent: true, opacity: 0.85 })
);
waterSurface.rotation.x = -Math.PI / 2;
waterSurface.position.y = 16;
const pedestal = new THREE.Mesh(
new THREE.CylinderGeometry(12, 18, 40, 8),
new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
);
pedestal.position.y = 22;
const crystal = new THREE.Mesh(
new THREE.OctahedronGeometry(16, 0),
new THREE.MeshStandardMaterial({ color: item.color, emissive: item.color, emissiveIntensity: 0.85 })
);
crystal.position.y = 58;
const halo = new THREE.Mesh(
new THREE.TorusGeometry(24, 2.2, 8, 24),
new THREE.MeshBasicMaterial({ color: item.color })
);
halo.position.y = 58;
halo.rotation.x = Math.PI / 3;
[0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(ang => {
const ob = new THREE.Mesh(
new THREE.BoxGeometry(10, 32, 10),
new THREE.MeshStandardMaterial({ color: 0x475569 })
);
ob.position.set(Math.cos(ang) * 78, 16, Math.sin(ang) * 78);
ob.castShadow = true;
const tip = new THREE.Mesh(
new THREE.OctahedronGeometry(5, 0),
new THREE.MeshStandardMaterial({ color: item.color, emissive: item.color, emissiveIntensity: 1.0 })
);
tip.position.set(Math.cos(ang) * 78, 36, Math.sin(ang) * 78);
group.add(ob, tip);
});
animatedSpinners.push({ kind: 'crystal', mesh: crystal, baseY: 58 });
animatedSpinners.push({ kind: 'halo', mesh: halo });
group.add(outerRing, baseStep, bowlRim, waterSurface, pedestal, crystal, halo);
group.position.copy(pos);
scene.add(group);
});
}
function buildSecretShops() {
Object.values(SECRET_SHOPS).forEach(shopPos => {
const pos = to3D(shopPos.x, shopPos.y, getElevation(shopPos.x, shopPos.y));
const group = new THREE.Group();
const ring = new THREE.Mesh(
new THREE.RingGeometry(48, 56, 32),
new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 1.5;
const platform = new THREE.Mesh(
new THREE.BoxGeometry(58, 4, 42),
new THREE.MeshStandardMaterial({ color: 0x451a03 })
);
platform.position.set(0, 2, -22);
platform.receiveShadow = true;
const counter = new THREE.Mesh(
new THREE.BoxGeometry(46, 16, 14),
new THREE.MeshStandardMaterial({ color: 0x78350f })
);
counter.position.set(0, 10, -8);
counter.castShadow = true;
[[-23, -38], [23, -38], [-23, -6], [23, -6]].forEach(([px, pz]) => {
const pole = new THREE.Mesh(
new THREE.CylinderGeometry(2.2, 2.5, 42, 8),
new THREE.MeshStandardMaterial({ color: 0x5c3a1e })
);
pole.position.set(px, 21, pz);
pole.castShadow = true;
group.add(pole);
});
const roof = new THREE.Mesh(
new THREE.ConeGeometry(42, 20, 4),
new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
);
roof.position.set(0, 50, -22);
roof.rotation.y = Math.PI / 4;
roof.castShadow = true;
const trim = new THREE.Mesh(
new THREE.BoxGeometry(56, 5, 40),
new THREE.MeshStandardMaterial({ color: 0xfacc15 })
);
trim.position.set(0, 41, -22);
const barrel = new THREE.Mesh(
new THREE.CylinderGeometry(7, 7, 14, 10),
new THREE.MeshStandardMaterial({ color: 0x92400e })
);
barrel.position.set(-34, 7, -14);
barrel.castShadow = true;
const lantern = new THREE.Mesh(
new THREE.SphereGeometry(4.5, 8, 8),
new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 })
);
lantern.position.set(22, 30, -4);
const coin = new THREE.Mesh(
new THREE.CylinderGeometry(9, 9, 3, 16),
new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5, metalness: 0.85 })
);
coin.rotation.x = Math.PI / 2;
coin.position.set(0, 68, -22);
animatedSpinners.push({ kind: 'coin', mesh: coin, baseY: 68 });
group.add(ring, platform, counter, roof, trim, barrel, lantern, coin);
group.position.copy(pos);
scene.add(group);
});
}
function buildSecretShopMerchantsGLB(parent) {
if (!mapTemplates.merchant) return;
Object.values(SECRET_SHOPS).forEach(shopPos => {
const pos = to3D(shopPos.x, shopPos.y, getElevation(shopPos.x, shopPos.y));
const npc = cloneGLBWithShadows(mapTemplates.merchant);
npc.scale.set(19, 19, 19);
npc.position.set(pos.x, pos.y + 8, pos.z - 22);
parent.add(npc);
});
}
export function buildMenuShowcaseScene() {
menuScene.add(menuPropsGroup);
const menuGround = new THREE.Mesh(
new THREE.CircleGeometry(650, 48),
new THREE.MeshStandardMaterial({ map: grassTex, color: 0x1e3f2b, roughness: 0.95 })
);
menuGround.rotation.x = -Math.PI / 2;
menuGround.receiveShadow = true;
menuScene.add(menuGround);
const podium = new THREE.Mesh(
new THREE.CylinderGeometry(38, 48, 8, 24),
new THREE.MeshStandardMaterial({ map: baseStoneTex, color: 0x334155, roughness: 0.7 })
);
podium.position.y = 4;
podium.receiveShadow = true;
menuScene.add(podium);
const podiumRing = new THREE.Mesh(
new THREE.RingGeometry(37, 40.5, 32),
new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
);
podiumRing.rotation.x = -Math.PI / 2;
podiumRing.position.y = 8.2;
menuScene.add(podiumRing);
rebuildMenuGLBProps();
}
function rebuildMenuGLBProps() {
while (menuPropsGroup.children.length > 0) {
menuPropsGroup.remove(menuPropsGroup.children[0]);
}
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f1d0b });
const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 });
const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
for (let i = 0; i < 42; i++) {
const angle = (i / 42) * Math.PI * 2 + (i % 3) * 0.12;
const radius = 125 + (i % 5) * 48 + Math.sin(i * 3) * 18;
const tx = Math.sin(angle) * radius;
const tz = Math.cos(angle) * radius;
if (tz > 75 && Math.abs(tx) < 85) continue;
const tpl = i % 2 === 0 ? mapTemplates.treeLarge : mapTemplates.treeSmall;
if (tpl) {
const tree = cloneGLBWithShadows(tpl);
const s = (i % 2 === 0 ? 46 : 42) + (i % 4) * 6;
tree.scale.set(s, s, s);
tree.rotation.y = angle;
tree.position.set(tx, 0, tz);
menuPropsGroup.add(tree);
} else {
const scale = 0.85 + (i % 4) * 0.25;
const tree = new THREE.Group();
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4 * scale, 6.5 * scale, 28 * scale, 7), trunkMat);
trunk.position.y = 14 * scale;
const c1 = new THREE.Mesh(new THREE.ConeGeometry(24 * scale, 48 * scale, 8), i % 2 === 0 ? leafMat1 : leafMat2);
c1.position.y = 40 * scale;
const c2 = new THREE.Mesh(new THREE.ConeGeometry(17 * scale, 36 * scale, 8), leafMat2);
c2.position.y = 62 * scale;
tree.add(trunk, c1, c2);
tree.position.set(tx, 0, tz);
menuPropsGroup.add(tree);
}
}
for (let j = 0; j < 14; j++) {
const a = (j / 14) * Math.PI * 2;
const r = 78 + (j % 3) * 28;
if (Math.cos(a) > 0.5) continue;
const tpl = j % 2 === 0 ? mapTemplates.rocksLarge : mapTemplates.rocksSmall;
if (tpl) {
const rock = cloneGLBWithShadows(tpl);
const s = 18 + (j % 3) * 5;
rock.scale.set(s, s, s);
rock.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
rock.rotation.y = j * 0.8;
menuPropsGroup.add(rock);
} else {
const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + (j % 4) * 3, 0), rockMat);
rock.position.set(Math.sin(a) * r, 3, Math.cos(a) * r);
rock.rotation.set(j, j * 0.5, 0);
menuPropsGroup.add(rock);
}
}
if (mapTemplates.wallPillar && mapTemplates.flag) {
[-68, 68].forEach((px, idx) => {
const pillar = cloneGLBWithShadows(mapTemplates.wallPillar);
pillar.scale.set(22, 26, 22);
pillar.position.set(px, 0, -45);
menuPropsGroup.add(pillar);
const orbColor = idx === 0 ? 0x22c55e : 0xef4444;
const orb = new THREE.Mesh(
new THREE.OctahedronGeometry(5, 0),
new THREE.MeshStandardMaterial({ color: orbColor, emissive: orbColor, emissiveIntensity: 1.1 })
);
orb.position.set(px, 40, -45);
menuPropsGroup.add(orb);
const banner = cloneGLBWithShadows(mapTemplates.flag, orbColor);
banner.scale.set(26, 26, 26);
banner.position.set(px * 0.78, 0, -35);
menuPropsGroup.add(banner);
});
}
}