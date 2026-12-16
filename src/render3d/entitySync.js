import { WORLD, JUNGLE_CAMPS } from '../core/config.js';
import { state, hero, boss, buildings, entities } from '../core/state.js';
import { getHeroById } from '../data/heroes.js';
import { dist, getElevation, isVisibleToTeam } from '../systems/movement.js';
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
import { waterTex, animateMapObjects } from './mapBuilder.js';
import { buildHookMesh, buildEffectMesh } from './skillVfx.js';
import {
  buildingTemplates,
  unitTemplates,
  mixers,
  menuHeroHolder,
  create3DHpBar,
  createHeroFallbackMesh,
  playHeroAnim,
  updateAnimalAnim,
  registerHeroEntry,
  unregisterHeroEntry,
  applyHeroModelToEntry,
  updateMenuHeroModel,
  ensureSharedAssetsLoaded
} from './assetLoader.js';

export const meshes = {
  heroes: new Map(),
  boss: null,
  buildings: new Map(),
  creeps: new Map(),
  neutrals: new Map(),
  runes: new Map(),
  hooks: [],
  effects: [],
  particles: [],
  targetRing: null,
  pathLine: null
};

let last3DTime = performance.now();

function update3DHpBar(bar, hp, maxHp) {
  if (!bar || !bar.userData.fill) return;
  const ratio = Math.max(0.01, hp / Math.max(1, maxHp));
  bar.userData.fill.scale.x = ratio;
  bar.quaternion.copy(camera.quaternion);
}

export function clearMatchMeshes() {
  meshes.heroes.forEach(entry => {
    entry.disposed = true;
    unregisterHeroEntry(entry);
    scene.remove(entry.group);
    if (entry.rotAura) scene.remove(entry.rotAura);
  });
  meshes.heroes.clear();

  if (meshes.boss) {
    scene.remove(meshes.boss);
    meshes.boss = null;
  }

  meshes.buildings.forEach(m => scene.remove(m));
  meshes.buildings.clear();

  meshes.creeps.forEach(m => scene.remove(m));
  meshes.creeps.clear();

  meshes.neutrals.forEach(m => scene.remove(m));
  meshes.neutrals.clear();

  meshes.runes.forEach(m => scene.remove(m));
  meshes.runes.clear();

  meshes.hooks.forEach(m => scene.remove(m));
  meshes.hooks = [];
  meshes.effects.forEach(m => scene.remove(m));
  meshes.effects = [];
  meshes.particles.forEach(m => scene.remove(m));
  meshes.particles = [];

  if (meshes.targetRing) {
    scene.remove(meshes.targetRing);
    meshes.targetRing = null;
  }
  if (meshes.pathLine) {
    scene.remove(meshes.pathLine);
    meshes.pathLine = null;
  }
}

export function refreshPlayerHeroModel() {
  const entry = meshes.heroes.get(state.myHeroId);
  if (entry) {
    entry.heroModelId = state.selectedHero;
    applyHeroModelToEntry(getHeroById(state.selectedHero), entry);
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
    if (mixers.menuAnimalAnim) updateAnimalAnim(mixers.menuAnimalAnim, now / 1000, false, false);

    const sway = Math.sin(now * 0.0006) * 18;
    menuCamera.position.set(sway, 56, 138);
    menuCamera.lookAt(0, 38, -20);
    renderer.render(menuScene, menuCamera);
    return;
  }

  ensureSharedAssetsLoaded(meshes);

  if (!meshes.targetRing) {
    meshes.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(8, 13, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    meshes.targetRing.rotation.x = -Math.PI / 2;
    scene.add(meshes.targetRing);
  }

  syncHeroesMeshes(now, dt3D);
  syncBossMesh(now);
  syncBuildingsMeshes(now / 1000);
  syncUnitGroup(entities.creeps, meshes.creeps, c => (c.team === 'radiant' ? 0x4ade80 : 0xf87171), 11, false, now / 1000);
  syncUnitGroup(entities.neutrals, meshes.neutrals, n => n.color || '#eab308', 13, true, now / 1000);
  syncRunesMeshes(now);
  syncProjectilesAndEffects(now / 1000);
  animateMapObjects(now / 1000);

  fogPlane.visible = true;
  updateFogOfWar();

  const camTargetX = state.camX + window.innerWidth / 2 - WORLD / 2;
  const camTargetZ = state.camY + window.innerHeight / 2 - WORLD / 2;
  camera.position.set(camTargetX, 620, camTargetZ + 520);
  camera.lookAt(camTargetX, 0, camTargetZ);
  renderer.render(scene, camera);
}

function createRotAura() {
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
  return auraGroup;
}

function syncHeroesMeshes(now, dt3D) {
  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];
  const myTeam = hero.team || 'radiant';
  const activeIds = new Set(heroesList.map(h => h.id));

  for (const [id, entry] of meshes.heroes.entries()) {
    if (!activeIds.has(id)) {
      entry.disposed = true;
      unregisterHeroEntry(entry);
      scene.remove(entry.group);
      if (entry.rotAura) scene.remove(entry.rotAura);
      meshes.heroes.delete(id);
    }
  }

  heroesList.forEach(h => {
    let entry = meshes.heroes.get(h.id);
    const isLocal = h.id === state.myHeroId;
    const isAlly = h.team === myTeam;

    if (!entry) {
      const bodyColor = h.team === 'radiant' ? 0x0284c7 : 0xdc2626;
      const cloakColor = isLocal ? 0xfacc15 : (isAlly ? 0x4ade80 : 0x94a3b8);
      const hpColor = isLocal ? 0x38bdf8 : (isAlly ? 0x4ade80 : 0xef4444);
      const ringColor = isLocal ? 0x38bdf8 : (h.team === 'radiant' ? 0x22c55e : 0xef4444);

      const group = createHeroFallbackMesh(bodyColor, cloakColor, hpColor, ringColor, isLocal);
      const startPos = to3D(h.x, h.y, h.z);
      group.position.copy(startPos);

      entry = {
        group,
        mixer: null,
        actions: {},
        curAnim: '',
        heroModelId: h.heroId || state.selectedHero,
        rotAura: createRotAura(),
        disposed: false
      };
      registerHeroEntry(entry);
      meshes.heroes.set(h.id, entry);
      applyHeroModelToEntry(getHeroById(entry.heroModelId), entry);
    } else if (entry.heroModelId !== (h.heroId || state.selectedHero)) {
      entry.heroModelId = h.heroId || state.selectedHero;
      applyHeroModelToEntry(getHeroById(entry.heroModelId), entry);
    }

    const visible = h.deadTimer <= 0 && (isAlly || isVisibleToTeam(myTeam, h.x, h.y));
    entry.group.visible = visible;

    if (visible) {
      const oldPos = entry.group.position.clone();
      const targetPos = to3D(h.x, h.y, h.z);
      entry.group.position.lerp(targetPos, 0.45);
      const moveVec = entry.group.position.clone().sub(oldPos);

      const dx = (h.tx ?? h.x) - h.x;
      const dy = (h.ty ?? h.y) - h.y;
      const moving = Math.hypot(dx, dy) > 8 || moveVec.length() > 0.25;

      if (h.castAnimTimer > 0 && typeof h.faceAngle === 'number') {
        entry.group.rotation.y = h.faceAngle;
      } else if (Math.hypot(dx, dy) > 8) {
        entry.group.rotation.y = Math.atan2(dx, dy);
      } else if (moveVec.length() > 0.15) {
        entry.group.rotation.y = Math.atan2(moveVec.x, moveVec.z);
      }

      const hData = getHeroById(h.heroId || state.selectedHero);
      const atkAnim = hData.stats.range > 150 ? 'shoot' : 'attack';
      const isAttacking = h.atkCd > 0.45 || h.castAnimTimer > 0;
      if (entry.animalAnim) {
        updateAnimalAnim(entry.animalAnim, now / 1000, moving, isAttacking);
      } else {
        if (isAttacking) playHeroAnim(entry, atkAnim);
        else if (moving) playHeroAnim(entry, 'run');
        else playHeroAnim(entry, 'idle');
      }

      update3DHpBar(entry.group.userData.hpBar, h.hp, h.maxHp);
    }

    if (entry.mixer) entry.mixer.update(dt3D);

    if (entry.rotAura) {
      entry.rotAura.visible = visible && h.rotTimer > 0;
      if (entry.rotAura.visible) {
        entry.rotAura.position.set(entry.group.position.x, entry.group.position.y + 4, entry.group.position.z);
        const pulse = 1 + Math.sin(now * 0.01) * 0.05;
        entry.rotAura.scale.set(pulse, pulse, 1);
        entry.rotAura.rotation.z += dt3D * 1.5;
      }
    }
  });

  const finalDest = (hero.path && hero.path.length > 0)
    ? hero.path[hero.path.length - 1]
    : { x: hero.tx, y: hero.ty };

  if (meshes.targetRing) {
    meshes.targetRing.visible = hero.deadTimer <= 0 && dist(hero, finalDest) > 10;
    if (meshes.targetRing.visible) {
      const tPos = to3D(finalDest.x, finalDest.y, getElevation(finalDest.x, finalDest.y));
      meshes.targetRing.position.set(tPos.x, tPos.y + 2, tPos.z);
    }
  }

  if (meshes.pathLine) {
    scene.remove(meshes.pathLine);
    meshes.pathLine = null;
  }
  if (hero.deadTimer <= 0 && hero.path && hero.path.length > 0 && dist(hero, finalDest) > 16) {
    const pts = [to3D(hero.x, hero.y, hero.z)].concat(
      hero.path.map(p => to3D(p.x, p.y, getElevation(p.x, p.y)))
    );
    pts.forEach(pt => { pt.y += 4; });
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    meshes.pathLine = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55 })
    );
    scene.add(meshes.pathLine);
  }
}

function syncBossMesh(now) {
  if (!meshes.boss) {
    const group = new THREE.Group();
    // Тело гигантского Царя-Пельменя с защипами и золотой короной
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(34, 22, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
    );
    body.scale.set(1.22, 0.88, 1.0);
    body.position.y = 30;
    body.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(35, 6, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 34;

    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(16, 22, 6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.6, metalness: 0.7 })
    );
    crown.position.y = 64;

    // Светящиеся глаза босса
    [-11, 11].forEach(ex => {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(4, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      eye.position.set(ex, 38, 32);
      group.add(eye);
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(42, 49, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.5;

    const bar = create3DHpBar(84, 0xf97316);
    bar.position.y = 92;
    group.add(body, rim, crown, ring, bar);
    group.userData.hpBar = bar;
    scene.add(group);
    meshes.boss = group;
  }

  const myTeam = hero.team || 'radiant';
  const visible = boss.alive && isVisibleToTeam(myTeam, boss.x, boss.y);
  meshes.boss.visible = visible;
  if (visible) {
    const pos = to3D(boss.x, boss.y, boss.z ?? 0);
    meshes.boss.position.lerp(pos, 0.35);
    meshes.boss.rotation.y = Math.sin(now * 0.002) * 0.35;
    update3DHpBar(meshes.boss.userData.hpBar, boss.hp, boss.maxHp);
  }
}

function syncRunesMeshes(now) {
  const myTeam = hero.team || 'radiant';
  const activeSpots = new Set(entities.runes.map(r => r.spotId));

  for (const [spotId, mesh] of meshes.runes.entries()) {
    if (!activeSpots.has(spotId)) {
      scene.remove(mesh);
      meshes.runes.delete(spotId);
    }
  }

  entities.runes.forEach(r => {
    let mesh = meshes.runes.get(r.spotId);
    if (!mesh || mesh.userData.runeType !== r.type) {
      if (mesh) scene.remove(mesh);
      const group = new THREE.Group();
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(15, 0),
        new THREE.MeshStandardMaterial({
          color: r.color,
          emissive: r.color,
          emissiveIntensity: 0.85
        })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(20, 2, 6, 20),
        new THREE.MeshBasicMaterial({ color: r.color })
      );
      halo.rotation.x = Math.PI / 2;
      group.add(gem, halo);
      group.userData.runeType = r.type;
      scene.add(group);
      meshes.runes.set(r.spotId, group);
      mesh = group;
    }

    mesh.visible = isVisibleToTeam(myTeam, r.x, r.y);
    const p = to3D(r.x, r.y, getElevation(r.x, r.y));
    mesh.position.set(p.x, p.y + 20 + Math.sin(now * 0.005) * 4, p.z);
    mesh.rotation.y = now * 0.0025;
  });
}

function cloneBuildingPart(tpl, tintHex, tintAmt = 0.28) {
  const model = tpl.clone();
  model.traverse(n => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      if (n.material && n.material.map) n.material.map.encoding = THREE.sRGBEncoding;
      if (tintHex !== null && n.material) {
        n.material = n.material.clone();
        n.material.color.lerp(new THREE.Color(tintHex), tintAmt);
      }
    }
  });
  return model;
}

function syncBuildingsMeshes(nowSec) {
  buildings.forEach((b, idx) => {
    let mesh = meshes.buildings.get(idx);
    if (!mesh) {
      const group = new THREE.Group();
      const isAncient = b.type === 'ancient';
      const isBarracks = b.type === 'barracks';
      const teamColor = b.team === 'radiant' ? 0x22c55e : 0xef4444;
      const teamTint = b.team === 'radiant' ? 0x15803d : 0xb91c1c;

      if (isAncient && buildingTemplates.ancientBase && buildingTemplates.ancientMid && buildingTemplates.ancientRoof) {
        const base = cloneBuildingPart(buildingTemplates.ancientBase, teamTint, 0.35);
        base.scale.set(82, 58, 82);
        const mid = cloneBuildingPart(buildingTemplates.ancientMid, teamTint, 0.25);
        mid.scale.set(78, 56, 78);
        mid.position.y = 75;
        const roof = cloneBuildingPart(buildingTemplates.ancientRoof, teamColor, 0.4);
        roof.scale.set(74, 54, 74);
        roof.position.y = 98;

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(22, 0),
          new THREE.MeshStandardMaterial({ color: teamColor, emissive: teamColor, emissiveIntensity: 1.0 })
        );
        crystal.position.y = 158;
        group.userData.crystal = crystal;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(32, 2.5, 8, 28),
          new THREE.MeshBasicMaterial({ color: teamColor })
        );
        halo.position.y = 158;
        halo.rotation.x = Math.PI / 3;
        group.userData.halo = halo;

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(58, 70, 36),
          new THREE.MeshBasicMaterial({ color: teamColor, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;

        group.add(base, mid, roof, crystal, halo, ring);

        if (buildingTemplates.flag) {
          [-46, 46].forEach(fx => {
            const flag = cloneBuildingPart(buildingTemplates.flag, teamColor, 0.55);
            flag.scale.set(28, 28, 28);
            flag.position.set(fx, 0, fx * (b.team === 'radiant' ? -0.4 : 0.4));
            flag.rotation.y = b.team === 'radiant' ? Math.PI / 4 : -Math.PI * 0.75;
            group.add(flag);
          });
        }
      } else if (isBarracks && buildingTemplates.gate) {
        const model = cloneBuildingPart(buildingTemplates.gate, teamTint, 0.25);
        model.scale.set(50, 44, 48);
        if (b.lane === 'mid') model.rotation.y = b.team === 'radiant' ? Math.PI / 4 : -Math.PI * 0.75;
        else if (b.lane === 'top') model.rotation.y = Math.PI / 2;
        else if (b.lane === 'bot') model.rotation.y = 0;

        group.add(model);
        if (buildingTemplates.pillar) {
          [-24, 24].forEach(px => {
            const pil = cloneBuildingPart(buildingTemplates.pillar, teamTint, 0.25);
            pil.scale.set(17, 28, 17);
            pil.position.set(b.lane === 'top' ? 0 : px, 0, b.lane === 'top' ? px : 0);
            group.add(pil);
          });
        }

        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(7, 0),
          new THREE.MeshStandardMaterial({ color: teamColor, emissive: teamColor, emissiveIntensity: 0.9 })
        );
        gem.position.y = 46;
        group.userData.crystal = gem;

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(30, 38, 28),
          new THREE.MeshBasicMaterial({ color: teamColor, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        group.add(gem, ring);
      } else if (!isAncient && !isBarracks && buildingTemplates.tower) {
        const model = cloneBuildingPart(buildingTemplates.tower, teamTint, 0.28);
        model.scale.set(38, 46, 38);

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(9.5, 0),
          new THREE.MeshStandardMaterial({ color: teamColor, emissive: teamColor, emissiveIntensity: 1.1 })
        );
        crystal.position.y = 69;
        group.userData.crystal = crystal;

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(24, 31, 28),
          new THREE.MeshBasicMaterial({ color: teamColor, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        group.add(model, crystal, ring);

        if (buildingTemplates.flag) {
          const flag = cloneBuildingPart(buildingTemplates.flag, teamColor, 0.55);
          flag.scale.set(20, 20, 20);
          flag.position.set(22, 0, 0);
          group.add(flag);
        }
      } else {
        let geo;
        if (isAncient) geo = new THREE.OctahedronGeometry(42, 0);
        else if (isBarracks) geo = new THREE.BoxGeometry(38, 32, 38);
        else geo = new THREE.CylinderGeometry(16, 24, 78, 8);

        const buildingMesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: b.team === 'radiant' ? 0x16a34a : 0xdc2626,
            emissive: isAncient ? (b.team === 'radiant' ? 0x14532d : 0x7f1d1d) : 0x000000
          })
        );
        buildingMesh.position.y = isAncient ? 42 : (isBarracks ? 16 : 38);
        buildingMesh.castShadow = true;
        group.add(buildingMesh);
      }

      const bar = create3DHpBar(isAncient ? 100 : (isBarracks ? 60 : 84), b.team === 'radiant' ? 0x4ade80 : 0xef4444);
      bar.position.y = isAncient ? 188 : (isBarracks ? 62 : 95);
      group.add(bar);
      group.userData.hpBar = bar;
      group.position.copy(to3D(b.x, b.y, b.z));
      scene.add(group);
      meshes.buildings.set(idx, group);
      mesh = group;
    }

        const myTeam = hero.team || 'radiant';
    mesh.visible = b.hp > 0 && (b.team === myTeam || isVisibleToTeam(myTeam, b.x, b.y));
    if (mesh.visible) {
      update3DHpBar(mesh.userData.hpBar, b.hp, b.maxHp);
      if (mesh.userData.crystal) mesh.userData.crystal.rotation.y = nowSec * 1.8;
      if (mesh.userData.halo) mesh.userData.halo.rotation.z = nowSec * 2.0;
    }
  });
}

function getUnitModelSpec(u, isNeutral) {
  if (isNeutral) {
    const camp = JUNGLE_CAMPS.find(c => c.id === u.campId);
    const tier = camp?.tier || 'small';
    if (tier === 'ancient' && unitTemplates.neutralAncient) {
      return { tpl: unitTemplates.neutralAncient, scale: 21, yOffset: 9.8, tint: 0xa855f7, barY: 46, key: 'ancient' };
    }
    if (tier === 'hard' && unitTemplates.neutralHard) {
      return { tpl: unitTemplates.neutralHard, scale: 18, yOffset: 5.4, tint: 0xef4444, barY: 40, key: 'hard' };
    }
    if (tier === 'medium' && unitTemplates.neutralMedium) {
      return { tpl: unitTemplates.neutralMedium, scale: 17, yOffset: 5.1, tint: 0xf97316, barY: 38, key: 'medium' };
    }
    if (unitTemplates.neutralSmall) {
      return { tpl: unitTemplates.neutralSmall, scale: 15, yOffset: 4.6, tint: 0xeab308, barY: 34, key: 'small' };
    }
    return null;
  }

  if (u.mega) {
    if (u.team === 'radiant' && unitTemplates.megaRadiant) {
      return { tpl: unitTemplates.megaRadiant, scale: 19, yOffset: 0, tint: 0x22c55e, barY: 38, key: 'mega_rad' };
    }
    if (u.team === 'dire' && unitTemplates.megaDire) {
      return { tpl: unitTemplates.megaDire, scale: 19, yOffset: 3.8, tint: 0xef4444, barY: 38, key: 'mega_dire' };
    }
  }

  if (u.team === 'radiant' && unitTemplates.creepRadiant) {
    return { tpl: unitTemplates.creepRadiant, scale: 15, yOffset: 4.5, tint: 0x4ade80, barY: 34, key: 'rad' };
  }
  if (u.team === 'dire' && unitTemplates.creepDire) {
    return { tpl: unitTemplates.creepDire, scale: 15, yOffset: 4.5, tint: 0xf87171, barY: 34, key: 'dire' };
  }
  return null;
}

function syncUnitGroup(units, meshMap, colorFn, size, isNeutral, nowSec) {
  const myTeam = hero.team || 'radiant';
  const aliveIds = new Set();
  units.forEach(u => {
    if (u.hp > 0) aliveIds.add(u.id ?? u);
  });

  for (const [key, mesh] of meshMap.entries()) {
    if (!aliveIds.has(key)) {
      scene.remove(mesh);
      meshMap.delete(key);
    }
  }

  units.forEach(u => {
    if (u.hp <= 0) return;
    const key = u.id ?? u;
    const spec = getUnitModelSpec(u, isNeutral);
    let mesh = meshMap.get(key);

    if (mesh && spec && mesh.userData.unitKey !== spec.key) {
      scene.remove(mesh);
      meshMap.delete(key);
      mesh = null;
    }

    if (!mesh) {
      const group = new THREE.Group();

      if (spec && spec.tpl) {
        const model = cloneBuildingPart(spec.tpl, spec.tint, isNeutral ? 0.15 : 0.22);
        model.scale.set(spec.scale, spec.scale, spec.scale);
        model.position.y = spec.yOffset;
        if (isNeutral) model.rotation.y = ((key % 7) / 7) * Math.PI * 2;
        group.userData.model = model;

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(spec.key === 'ancient' ? 14 : 9, spec.key === 'ancient' ? 19 : 13, 24),
          new THREE.MeshBasicMaterial({ color: colorFn(u), side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        group.add(model, ring);
        group.userData.unitKey = spec.key;
      } else {
        const body = new THREE.Mesh(
          new THREE.ConeGeometry(size, size * 2.4, 8),
          new THREE.MeshStandardMaterial({ color: colorFn(u) })
        );
        body.position.y = size * 1.2;
        body.castShadow = true;
        group.add(body);
        group.userData.unitKey = 'fallback';
      }

      const barColor = isNeutral ? 0xfacc15 : (u.team === 'radiant' ? 0x4ade80 : 0xef4444);
      const bar = create3DHpBar(spec?.key === 'ancient' ? 34 : 24, barColor);
      bar.position.y = spec ? spec.barY : 34;
      group.add(bar);
      group.userData.hpBar = bar;
      group.userData.baseYOffset = spec ? spec.yOffset : 0;
      group.position.copy(to3D(u.x, u.y, u.z ?? getElevation(u.x, u.y)));
      scene.add(group);
      meshMap.set(key, group);
      mesh = group;
    }

    mesh.visible = (u.team !== myTeam || isNeutral) ? isVisibleToTeam(myTeam, u.x, u.y) : true;
    const oldPos = mesh.position.clone();
    const pos = to3D(u.x, u.y, u.z ?? getElevation(u.x, u.y));
    mesh.position.lerp(pos, 0.45);
    const moveVec = mesh.position.clone().sub(oldPos);
    if (moveVec.length() > 0.05) {
      mesh.rotation.y = Math.atan2(moveVec.x, moveVec.z);
      if (mesh.userData.model) {
        mesh.userData.model.position.y = (mesh.userData.baseYOffset || 0) + Math.abs(Math.sin(nowSec * 12 + (Number(key) || 0))) * 2.2;
      }
    } else if (mesh.userData.model) {
      mesh.userData.model.position.y = mesh.userData.baseYOffset || 0;
    }
    update3DHpBar(mesh.userData.hpBar, u.hp, u.maxHp);
  });
}

function syncProjectilesAndEffects(nowSec) {
  meshes.hooks.forEach(m => scene.remove(m));
  meshes.hooks = [];
  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];

  state.hooks.forEach(h => {
    const owner = heroesList.find(x => x.id === h.ownerId) || hero;
    const hookMesh = buildHookMesh(h, owner, nowSec);
    scene.add(hookMesh);
    meshes.hooks.push(hookMesh);
  });

  meshes.effects.forEach(m => scene.remove(m));
  meshes.effects = [];
  state.effects.forEach(ef => {
    const fxMesh = buildEffectMesh(ef, nowSec);
    scene.add(fxMesh);
    meshes.effects.push(fxMesh);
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
