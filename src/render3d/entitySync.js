import { WORLD } from '../core/config.js';
import { state, hero, enemyHero, boss, buildings, entities } from '../core/state.js';
import { getHeroById } from '../data/heroes.js';
import { dist, getElevation, isVisibleToRadiant } from '../systems/movement.js';
import {
  scene,
  camera,
  menuScene,
  menuCamera,
  renderer,
  fogPlane,
  updateFogOfWar,
  to3D
} from './sceneManager.js';
import { waterTex } from './mapBuilder.js';
import {
  buildingTemplates,
  unitTemplates,
  mixers,
  menuHeroHolder,
  create3DHpBar,
  createHeroFallbackMesh,
  playAnim,
  applyHeroModel3D,
  updateMenuHeroModel,
  loadAllAssets
} from './assetLoader.js';

export const meshes = {
  hero: null,
  enemyHero: null,
  boss: null,
  rotAura: null,
  buildings: new Map(),
  creeps: new Map(),
  neutrals: new Map(),
  runes: new Map(),
  hooks: [],
  effects: [],
  particles: [],
  targetRing: null
};

let last3DTime = performance.now();

function update3DHpBar(bar, hp, maxHp) {
  const ratio = Math.max(0.01, hp / maxHp);
  bar.userData.fill.scale.x = ratio;
  bar.quaternion.copy(camera.quaternion);
}

export function refreshPlayerHeroModel() {
  if (meshes.hero) {
    applyHeroModel3D(getHeroById(state.selectedHero), meshes.hero);
  }
}

export function draw3DScene() {
  const now = performance.now();
  const dt3D = Math.min(0.05, (now - last3DTime) / 1000);
  last3DTime = now;
  waterTex.offset.y -= dt3D * 0.25;

  if (!state.started) {
    if (menuHeroHolder.children.length === 0) {
      updateMenuHeroModel(getHeroById(state.selectedHero));
    }
    if (mixers.menuHero) mixers.menuHero.update(dt3D);

    const sway = Math.sin(now * 0.0006) * 18;
    menuCamera.position.set(sway, 56, 138);
    menuCamera.lookAt(0, 38, -20);
    renderer.render(menuScene, menuCamera);
    return;
  }

  if (!meshes.hero) {
    meshes.hero = createHeroFallbackMesh(0x0284c7, 0xfacc15);
    meshes.enemyHero = createHeroFallbackMesh(0xdc2626, 0x94a3b8);

    meshes.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(8, 13, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    meshes.targetRing.rotation.x = -Math.PI / 2;
    scene.add(meshes.targetRing);

    const auraGroup = new THREE.Group();
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(98, 105, 40),
      new THREE.MeshBasicMaterial({ color: 0x84cc16, side: THREE.DoubleSide })
    );
    const auraFill = new THREE.Mesh(
      new THREE.CircleGeometry(105, 40),
      new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    auraGroup.add(auraFill, auraRing);
    auraGroup.rotation.x = -Math.PI / 2;
    auraGroup.visible = false;
    scene.add(auraGroup);
    meshes.rotAura = auraGroup;

    loadAllAssets(meshes);
  }

  syncPlayerHeroMesh(now, dt3D);
  syncEnemyHeroMesh();
  syncBossMesh(now);
  if (mixers.hero) mixers.hero.update(dt3D);
  if (mixers.enemyHero) mixers.enemyHero.update(dt3D);

  syncBuildingsMeshes();
  syncUnitGroup(entities.creeps, meshes.creeps, c => (c.team === 'radiant' ? 0x4ade80 : 0xf87171), 11);
  syncUnitGroup(entities.neutrals, meshes.neutrals, n => n.color, 13);
  syncRunesMeshes(now);
  syncProjectilesAndEffects();

  fogPlane.visible = true;
  updateFogOfWar();

  const camTargetX = state.camX + window.innerWidth / 2 - WORLD / 2;
  const camTargetZ = state.camY + window.innerHeight / 2 - WORLD / 2;
  camera.position.set(camTargetX, 620, camTargetZ + 520);
  camera.lookAt(camTargetX, 0, camTargetZ);
  renderer.render(scene, camera);
}

function syncPlayerHeroMesh(now, dt3D) {
  meshes.hero.visible = hero.deadTimer <= 0;
  if (meshes.hero.visible) {
    const pos = to3D(hero.x, hero.y, hero.z);
    meshes.hero.position.lerp(pos, 0.45);

    const dx = hero.tx - hero.x;
    const dy = hero.ty - hero.y;
    const moving = Math.hypot(dx, dy) > 8;

    if (hero.castAnimTimer > 0 && typeof hero.faceAngle === 'number') {
      meshes.hero.rotation.y = hero.faceAngle;
    } else if (moving) {
      meshes.hero.rotation.y = Math.atan2(dx, dy);
    }

    const hData = getHeroById(state.selectedHero);
    const atkAnim = hData.stats.range > 150 ? 'shoot' : 'attack';
    if (hero.atkCd > 0.45 || hero.castAnimTimer > 0) playAnim('hero', atkAnim);
    else if (moving) playAnim('hero', 'run');
    else playAnim('hero', 'idle');

    update3DHpBar(meshes.hero.userData.hpBar, hero.hp, hero.maxHp);
  }

  if (meshes.rotAura) {
    meshes.rotAura.visible = hero.deadTimer <= 0 && hero.rotTimer > 0;
    if (meshes.rotAura.visible) {
      meshes.rotAura.position.set(meshes.hero.position.x, meshes.hero.position.y + 4, meshes.hero.position.z);
      const pulse = 1 + Math.sin(now * 0.01) * 0.05;
      meshes.rotAura.scale.set(pulse, pulse, 1);
      meshes.rotAura.rotation.z += dt3D * 1.5;
    }
  }

  meshes.targetRing.visible = hero.deadTimer <= 0 && dist(hero, { x: hero.tx, y: hero.ty }) > 10;
  if (meshes.targetRing.visible) {
    const tPos = to3D(hero.tx, hero.ty, getElevation(hero.tx, hero.ty));
    meshes.targetRing.position.set(tPos.x, tPos.y + 2, tPos.z);
  }
}

function syncEnemyHeroMesh() {
  if (!meshes.enemyHero) return;
  const canSeeEnemy = enemyHero.deadTimer <= 0 && isVisibleToRadiant(enemyHero.x, enemyHero.y);
  meshes.enemyHero.visible = canSeeEnemy;

  if (canSeeEnemy) {
    const oldPos = meshes.enemyHero.position.clone();
    const ePos = to3D(enemyHero.x, enemyHero.y, enemyHero.z);
    meshes.enemyHero.position.lerp(ePos, 0.45);
    const moveVec = ePos.clone().sub(oldPos);

    if (moveVec.length() > 0.2) {
      meshes.enemyHero.rotation.y = Math.atan2(moveVec.x, moveVec.z);
    }

    if (enemyHero.atkCd > 0.8 || enemyHero.ultCastTimer > 0) playAnim('enemyHero', 'shoot');
    else if (moveVec.length() > 0.2) playAnim('enemyHero', 'run');
    else playAnim('enemyHero', 'idle');

    update3DHpBar(meshes.enemyHero.userData.hpBar, enemyHero.hp, enemyHero.maxHp);
  }
}

function syncBuildingsMeshes() {
  buildings.forEach((b, idx) => {
    let mesh = meshes.buildings.get(idx);
    if (!mesh) {
      const group = new THREE.Group();
      const isAncient = b.type === 'ancient';
      const isBarracks = b.type === 'barracks';
      const tpl = buildingTemplates[b.type];

      if (tpl) {
        const model = tpl.clone();
        const s = isAncient ? 72 : (isBarracks ? 40 : 34);
        model.scale.set(s, s, s);
        if (b.lane === 'mid') model.rotation.y = b.team === 'radiant' ? Math.PI / 4 : -Math.PI / 4;
        else if (b.lane === 'top') model.rotation.y = Math.PI / 2;
        else if (b.lane === 'bot') model.rotation.y = 0;

        model.traverse(n => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
            if (n.material && n.material.map) n.material.map.encoding = THREE.sRGBEncoding;
            if (isAncient) {
              n.material = n.material.clone();
              n.material.color.setHex(0x334155);
              n.material.emissive = new THREE.Color(b.team === 'radiant' ? 0x064e3b : 0x450a0a);
            }
          }
        });

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(isAncient ? 56 : (isBarracks ? 32 : 22), isAncient ? 66 : (isBarracks ? 40 : 28), 32),
          new THREE.MeshBasicMaterial({ color: b.team === 'radiant' ? 0x22c55e : 0xef4444, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        group.add(model, ring);
      } else {
        let geo;
        if (isAncient) geo = new THREE.OctahedronGeometry(38, 0);
        else if (isBarracks) geo = new THREE.BoxGeometry(36, 30, 36);
        else geo = new THREE.CylinderGeometry(14, 22, 75, 8);

        const buildingMesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: b.team === 'radiant' ? 0x16a34a : 0xdc2626,
            emissive: isAncient ? (b.team === 'radiant' ? 0x14532d : 0x7f1d1d) : 0x000000
          })
        );
        buildingMesh.position.y = isAncient ? 42 : (isBarracks ? 15 : 37);
        buildingMesh.castShadow = true;
        group.add(buildingMesh);
      }

      const bar = create3DHpBar(isAncient ? 90 : (isBarracks ? 58 : 95));
      bar.position.y = isAncient ? 145 : (isBarracks ? 58 : 95);
      group.add(bar);
      group.userData.hpBar = bar;
      group.position.copy(to3D(b.x, b.y, b.z));
      scene.add(group);
      meshes.buildings.set(idx, group);
      mesh = group;
    }

    mesh.visible = b.hp > 0;
    if (mesh.visible) update3DHpBar(mesh.userData.hpBar, b.hp, b.maxHp);
  });
}

function syncUnitGroup(units, meshMap, colorFn, size) {
  const aliveSet = new Set(units);
  for (const [unit, mesh] of meshMap.entries()) {
    if (!aliveSet.has(unit) || unit.hp <= 0) {
      scene.remove(mesh);
      meshMap.delete(unit);
    }
  }

  units.forEach(u => {
    if (u.hp <= 0) return;
    let mesh = meshMap.get(u);
    if (!mesh) {
      const group = new THREE.Group();
      const tpl = u.isNeutral ? unitTemplates.neutral : unitTemplates.creep;

      if (tpl) {
        const model = tpl.clone();
        const s = (u.isNeutral ? 18 : 15) * (u.mega ? 1.35 : 1);
        model.scale.set(s, s, s);
        if (u.isNeutral) {
          model.rotation.y = Math.random() * Math.PI * 2;
          u.idleAngle = model.rotation.y;
        }
        model.traverse(n => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
            if (n.material && n.material.map) n.material.map.encoding = THREE.sRGBEncoding;
          }
        });

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(9, 13, 24),
          new THREE.MeshBasicMaterial({ color: colorFn(u), side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        group.add(model, ring);
      } else {
        const body = new THREE.Mesh(
new THREE.ConeGeometry(size, size * 2.4, 8),
new THREE.MeshStandardMaterial({ color: colorFn(u) })
);
body.position.y = size * 1.2;
body.castShadow = true;
group.add(body);
}
const bar = create3DHpBar(24);
bar.position.y = 34;
group.add(bar);
group.userData.hpBar = bar;
scene.add(group);
meshMap.set(u, group);
mesh = group;
}
mesh.visible = (u.team === 'dire' || u.isNeutral) ? isVisibleToRadiant(u.x, u.y) : true;
const oldPos = mesh.position.clone();
const pos = to3D(u.x, u.y, u.z ?? getElevation(u.x, u.y));
mesh.position.copy(pos);
const moveVec = pos.clone().sub(oldPos);
if (moveVec.length() > 0.05) {
mesh.rotation.y = Math.atan2(moveVec.x, moveVec.z);
}
update3DHpBar(mesh.userData.hpBar, u.hp, u.maxHp);
});
}
function syncProjectilesAndEffects() {
meshes.hooks.forEach(m => scene.remove(m));
meshes.hooks = [];
state.hooks.forEach(h => {
const p1 = to3D(hero.x, hero.y, hero.z);
const p2 = to3D(h.x, h.y, hero.z);
const geo = new THREE.BufferGeometry().setFromPoints([
new THREE.Vector3(p1.x, p1.y + 20, p1.z),
new THREE.Vector3(p2.x, p2.y + 20, p2.z)
]);
const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
const tip = new THREE.Mesh(
new THREE.SphereGeometry(8, 10, 10),
new THREE.MeshBasicMaterial({ color: 0xfacc15 })
);
tip.position.set(p2.x, p2.y + 20, p2.z);
scene.add(line, tip);
meshes.hooks.push(line, tip);
});
meshes.effects.forEach(m => scene.remove(m));
meshes.effects = [];
state.effects.forEach(ef => {
const p1 = to3D(ef.x, ef.y, getElevation(ef.x, ef.y));
if (ef.type === 'snipe' || ef.type === 'projectile') {
const p2 = to3D(ef.tx ?? ef.x, ef.ty ?? ef.y, getElevation(ef.tx ?? ef.x, ef.ty ?? ef.y));
const geo = new THREE.BufferGeometry().setFromPoints([
new THREE.Vector3(p1.x, p1.y + 26, p1.z),
new THREE.Vector3(p2.x, p2.y + 26, p2.z)
]);
const beam = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: ef.color || 0xef4444 }));
scene.add(beam);
meshes.effects.push(beam);
} else {
const rad = ef.radius || 100;
const group = new THREE.Group();
const ring = new THREE.Mesh(
new THREE.RingGeometry(Math.max(4, rad - 7), rad, 40),
new THREE.MeshBasicMaterial({ color: ef.color || 0xfacc15, side: THREE.DoubleSide })
);
const disc = new THREE.Mesh(
new THREE.CircleGeometry(rad, 40),
new THREE.MeshBasicMaterial({ color: ef.color || 0xfacc15, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
);
group.add(disc, ring);
group.rotation.x = -Math.PI / 2;
group.position.set(p1.x, p1.y + 4, p1.z);
scene.add(group);
meshes.effects.push(group);
}
});
meshes.particles.forEach(m => scene.remove(m));
meshes.particles = [];
state.particles.forEach(pt => {
const p = to3D(pt.x, pt.y, getElevation(pt.x, pt.y));
const dot = new THREE.Mesh(
new THREE.SphereGeometry(3.5, 6, 6),
new THREE.MeshBasicMaterial({ color: pt.color || 0xfacc15 })
);
dot.position.set(p.x, p.y + 18, p.z);
scene.add(dot);
meshes.particles.push(dot);
});
}
function syncBossMesh(now) {
if (!meshes.boss) {
const group = new THREE.Group();
const body = new THREE.Mesh(
new THREE.SphereGeometry(32, 20, 16),
new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
);
body.scale.set(1.2, 0.85, 1.0);
body.position.y = 28;
body.castShadow = true;
const crown = new THREE.Mesh(
new THREE.ConeGeometry(14, 18, 6),
new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5 })
);
crown.position.y = 58;
const bar = create3DHpBar(75);
bar.position.y = 82;
group.add(body, crown, bar);
group.userData.hpBar = bar;
scene.add(group);
meshes.boss = group;
}
const visible = boss.alive && isVisibleToRadiant(boss.x, boss.y);
meshes.boss.visible = visible;
if (visible) {
const pos = to3D(boss.x, boss.y, boss.z);
meshes.boss.position.lerp(pos, 0.35);
meshes.boss.rotation.y = Math.sin(now * 0.002) * 0.3;
update3DHpBar(meshes.boss.userData.hpBar, boss.hp, boss.maxHp);
}
}
function syncRunesMeshes(now) {
const activeSet = new Set(entities.runes);
for (const [rune, mesh] of meshes.runes.entries()) {
if (!activeSet.has(rune)) {
scene.remove(mesh);
meshes.runes.delete(rune);
}
}
entities.runes.forEach(r => {
let mesh = meshes.runes.get(r);
if (!mesh) {
mesh = new THREE.Mesh(
new THREE.OctahedronGeometry(14, 0),
new THREE.MeshStandardMaterial({
color: r.color,
emissive: r.color,
emissiveIntensity: 0.7
})
);
scene.add(mesh);
meshes.runes.set(r, mesh);
}
mesh.visible = isVisibleToRadiant(r.x, r.y);
const p = to3D(r.x, r.y, getElevation(r.x, r.y));
mesh.position.set(p.x, p.y + 18 + Math.sin(now * 0.005) * 4, p.z);
mesh.rotation.y += 0.04;
});
}