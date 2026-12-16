import { WORLD, FOUNTAINS, HG_ZONES, RAMPS, LANES, JUNGLE_PATHS, TREES, SECRET_SHOPS, BOSS_PIT, RUNE_SPOTS } from '../core/config.js';
import { scene, menuScene, to3D } from './sceneManager.js';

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
  ctx.fillStyle = '#1e3a28';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#264b34' : '#14291c';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
}, 32);

export const roadTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#4b4237';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#5c5245' : '#3a332a';
    ctx.fillRect(Math.random() * w, Math.random() * h, 4, 4);
  }
}, 16);

export const waterTex = makeProceduralTexture((ctx, w, h) => {
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 8; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y - 5, w * 0.7, y + 5, w, y);
    ctx.stroke();
  }
}, 18);

export function build3DMap() {
  const land = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD, 20, WORLD),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 })
  );
  land.position.set(0, -10, 0);
  land.receiveShadow = true;
  scene.add(land);

  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(210, 4800),
    new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.2, metalness: 0.3 })
  );
  river.rotation.x = -Math.PI / 2;
  river.rotation.z = Math.PI / 4;
  river.position.set(0, 0.8, 0);
  scene.add(river);

  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 });
  Object.values(LANES).forEach(pts => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = to3D(pts[i].x, pts[i].y, 1);
      const p2 = to3D(pts[i + 1].x, pts[i + 1].y, 1);
      const len = p1.distanceTo(p2);
      const road = new THREE.Mesh(new THREE.BoxGeometry(95, 3, len + 45), roadMat);
      road.position.copy(p1).lerp(p2, 0.5);
      road.position.y = 1.5;
      road.lookAt(p2.x, 1.5, p2.z);
      road.receiveShadow = true;
      scene.add(road);
    }
  });

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x5c4938, roughness: 0.95 });
  JUNGLE_PATHS.forEach(pts => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = to3D(pts[i].x, pts[i].y, 1);
      const p2 = to3D(pts[i + 1].x, pts[i + 1].y, 1);
      const len = p1.distanceTo(p2);
      const path = new THREE.Mesh(new THREE.BoxGeometry(40, 2, len + 20), pathMat);
      path.position.copy(p1).lerp(p2, 0.5);
      path.position.y = 1.0;
      path.lookAt(p2.x, 1.0, p2.z);
      path.receiveShadow = true;
      scene.add(path);
    }
  });

  [
    { zone: HG_ZONES.radiant, color: 0x264b34 },
    { zone: HG_ZONES.dire, color: 0x47262b }
  ].forEach(item => {
    const w = item.zone.x2 - item.zone.x1;
    const d = item.zone.y2 - item.zone.y1;
    const cx = (item.zone.x1 + item.zone.x2) / 2 - WORLD / 2;
    const cz = (item.zone.y1 + item.zone.y2) / 2 - WORLD / 2;
    const hgMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 38, d),
      new THREE.MeshStandardMaterial({ map: grassTex, color: item.color, roughness: 0.85 })
    );
    hgMesh.position.set(cx, 19, cz);
    hgMesh.receiveShadow = true;
    hgMesh.castShadow = true;
    scene.add(hgMesh);
  });

  const rampMat = new THREE.MeshStandardMaterial({ map: roadTex, color: 0x94a3b8 });
  RAMPS.forEach(r => {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(r.x2 - r.x1, 38, r.y2 - r.y1), rampMat);
    ramp.position.set((r.x1 + r.x2) / 2 - WORLD / 2, 18, (r.y1 + r.y2) / 2 - WORLD / 2);
    ramp.receiveShadow = true;
    scene.add(ramp);
  });

  buildBaseFences();
  buildForestTrees();
  buildFountains();
  buildSecretShops();
  buildBossPitAndRunes();
}

function buildBaseFences() {
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });

  const isBlockedByOpening = (wx, wy) => {
    const nearRamp = RAMPS.some(r => wx >= r.x1 - 35 && wx <= r.x2 + 35 && wy >= r.y1 - 35 && wy <= r.y2 + 35);
    const nearMid = Math.hypot(wx - 1425, wy - 3075) < 170 || Math.hypot(wx - 3075, wy - 1425) < 170;
    return nearRamp || nearMid;
  };

  const buildFenceLine = (x1, y1, x2, y2) => {
    const isHoriz = Math.abs(y2 - y1) < 1;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const step = 45;
    const count = Math.floor(len / step);
    for (let i = 0; i <= count; i++) {
      const wx = x1 + (x2 - x1) * (i / count);
      const wy = y1 + (y2 - y1) * (i / count);
      if (isBlockedByOpening(wx, wy)) continue;

      const pos = to3D(wx, wy, 2);
      const post = new THREE.Mesh(new THREE.BoxGeometry(8, 16, 8), postMat);
      post.position.set(pos.x, pos.y + 8, pos.z);
      post.castShadow = true;
      scene.add(post);

      if (i < count) {
        const nwx = x1 + (x2 - x1) * ((i + 1) / count);
        const nwy = y1 + (y2 - y1) * ((i + 1) / count);
        if (!isBlockedByOpening(nwx, nwy)) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(isHoriz ? step : 5, 5, isHoriz ? 5 : step),
            railMat
          );
          rail.position.set(pos.x + (isHoriz ? step / 2 : 0), pos.y + 11, pos.z + (isHoriz ? 0 : step / 2));
          scene.add(rail);
        }
      }
    }
  };

  buildFenceLine(30, 3085, 1415, 3085);
  buildFenceLine(1415, 3085, 1415, 4470);
  buildFenceLine(3085, 30, 3085, 1415);
  buildFenceLine(3085, 1415, 4470, 1415);
}

function buildForestTrees() {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

  TREES.forEach(t => {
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
    group.position.copy(to3D(t.x, t.y, 1));
    scene.add(group);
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
      new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 1;

    const bowlRim = new THREE.Mesh(
      new THREE.CylinderGeometry(58, 64, 14, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8, side: THREE.DoubleSide })
    );
    bowlRim.position.y = 7;
    bowlRim.castShadow = true;

    const waterSurface = new THREE.Mesh(
      new THREE.CircleGeometry(57, 24),
      new THREE.MeshBasicMaterial({ color: item.waterColor, transparent: true, opacity: 0.8 })
    );
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.y = 11;

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(10, 16, 36, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
    );
    pedestal.position.y = 18;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(14, 0),
      new THREE.MeshStandardMaterial({ color: item.color, emissive: item.color, emissiveIntensity: 0.6 })
    );
    crystal.position.y = 50;

    group.add(outerRing, bowlRim, waterSurface, pedestal, crystal);
    group.position.copy(pos);
    scene.add(group);
  });
}

function buildSecretShops() {
  Object.values(SECRET_SHOPS).forEach(shopPos => {
    const pos = to3D(shopPos.x, shopPos.y, 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(48, 56, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 1.5, pos.z);
    scene.add(ring);

    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(34, 18, 20),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    stall.position.set(pos.x, pos.y + 9, pos.z - 22);
    stall.castShadow = true;
    scene.add(stall);
  });
}

function buildBossPitAndRunes() {
  const pitPos = to3D(BOSS_PIT.x, BOSS_PIT.y, 0);
  const pitFloor = new THREE.Mesh(
    new THREE.CircleGeometry(BOSS_PIT.r, 36),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.95 })
  );
  pitFloor.rotation.x = -Math.PI / 2;
  pitFloor.position.set(pitPos.x, 1.2, pitPos.z);
  scene.add(pitFloor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.9 });
  const segments = 24;
  for (let i = 0; i < segments; i++) {
    const ang = (i / segments) * Math.PI * 2;
    const wx = BOSS_PIT.x + Math.cos(ang) * BOSS_PIT.r;
    const wy = BOSS_PIT.y + Math.sin(ang) * BOSS_PIT.r;
    if (Math.hypot(wx - BOSS_PIT.entranceX, wy - BOSS_PIT.entranceY) < 75) continue;
const p = to3D(wx, wy, 0);
const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(34, 0), wallMat);
rock.position.set(p.x, 22, p.z);
rock.castShadow = true;
scene.add(rock);
}
RUNE_SPOTS.forEach(spot => {
const p = to3D(spot.x, spot.y, spot.kind === 'power' ? 0 : 1);
const ring = new THREE.Mesh(
new THREE.RingGeometry(22, 28, 24),
new THREE.MeshBasicMaterial({
color: spot.kind === 'power' ? 0x38bdf8 : 0xf59e0b,
side: THREE.DoubleSide
})
);
ring.rotation.x = -Math.PI / 2;
ring.position.set(p.x, p.y + 1.5, p.z);
scene.add(ring);
});
}
export function buildMenuShowcaseScene() {
const menuGround = new THREE.Mesh(
new THREE.CircleGeometry(650, 48),
new THREE.MeshStandardMaterial({ map: grassTex, color: 0x1e3f2b, roughness: 0.95 })
);
menuGround.rotation.x = -Math.PI / 2;
menuGround.receiveShadow = true;
menuScene.add(menuGround);
const podium = new THREE.Mesh(
new THREE.CylinderGeometry(36, 44, 8, 24),
new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
);
podium.position.y = 4;
podium.receiveShadow = true;
menuScene.add(podium);
const podiumRing = new THREE.Mesh(
new THREE.RingGeometry(36, 39, 32),
new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
);
podiumRing.rotation.x = -Math.PI / 2;
podiumRing.position.y = 8.2;
menuScene.add(podiumRing);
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
menuScene.add(tree);
}
for (let j = 0; j < 14; j++) {
const a = (j / 14) * Math.PI * 2;
const r = 75 + (j % 3) * 28;
if (Math.cos(a) > 0.5) continue;
const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + (j % 4) * 3, 0), rockMat);
rock.position.set(Math.sin(a) * r, 3, Math.cos(a) * r);
rock.rotation.set(j, j * 0.5, 0);
menuScene.add(rock);
}
}