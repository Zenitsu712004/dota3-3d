import { scene, menuScene } from './sceneManager.js';
import { decorateHeroModel } from './heroModels.js';

export const buildingTemplates = {
  tower: null,
  gate: null,
  ancientBase: null,
  ancientMid: null,
  ancientRoof: null,
  pillar: null,
  flag: null,
  version: 0
};

export const unitTemplates = {
  creepRadiant: null,
  creepDire: null,
  megaRadiant: null,
  megaDire: null,
  neutralSmall: null,
  neutralMedium: null,
  neutralHard: null,
  neutralAncient: null,
  version: 0
};

export const mapTemplates = {
  treeLarge: null,
  treeSmall: null,
  rocksLarge: null,
  rocksSmall: null,
  wall: null,
  wallPillar: null,
  bridge: null,
  flag: null,
  merchant: null
};

export const loadedClips = {};
const animFiles = ['idle', 'run', 'attack', 'shoot', 'death'];
let sharedAssetsRequested = false;
let mapAssetsRequested = false;
const mapAssetCallbacks = [];

export const mixers = {
  menuHero: null,
  menuAnimalAnim: null
};

const activeHeroEntries = new Set();

export const menuHeroHolder = new THREE.Group();
menuHeroHolder.position.set(0, 8, 0);
menuScene.add(menuHeroHolder);

export function onMapAssetsUpdated(cb) {
  mapAssetCallbacks.push(cb);
}

export function loadMapAssets() {
  if (mapAssetsRequested || typeof THREE.GLTFLoader !== 'function') return;
  mapAssetsRequested = true;

  const gltfLoader = new THREE.GLTFLoader();
  const entries = [
    ['treeLarge', 'assets/Models/GLB format/tree-large.glb'],
    ['treeSmall', 'assets/Models/GLB format/tree-small.glb'],
    ['rocksLarge', 'assets/Models/GLB format/rocks-large.glb'],
    ['rocksSmall', 'assets/Models/GLB format/rocks-small.glb'],
    ['wall', 'assets/Models/GLB format/wall.glb'],
    ['wallPillar', 'assets/Models/GLB format/wall-pillar.glb'],
    ['bridge', 'assets/Models/GLB format/bridge-straight.glb'],
    ['flag', 'assets/Models/GLB format/flag-banner-long.glb'],
    ['merchant', 'assets/Models/GLB format/animal-monkey.glb']
  ];

  let pending = entries.length;
  const notify = () => {
    mapAssetCallbacks.forEach(cb => cb(mapTemplates));
  };

  entries.forEach(([key, path]) => {
    gltfLoader.load(path, gltf => {
      mapTemplates[key] = gltf.scene;
      pending--;
      if (pending === 0) notify();
    }, undefined, () => {
      pending--;
      if (pending === 0) notify();
    });
  });
}

export function create3DHpBar(width, fillColor = 0x4ade80) {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 5),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 2, 3.5),
    new THREE.MeshBasicMaterial({ color: fillColor, side: THREE.DoubleSide })
  );
  fill.position.z = 0.2;
  bg.add(fill);
  bg.userData.fill = fill;
  return bg;
}

export function createHeroFallbackMesh(bodyColor, cloakColor, hpColor = 0x4ade80, ringColor = 0x4ade80, isLocal = false) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 16, 36, 12),
    new THREE.MeshStandardMaterial({ color: bodyColor })
  );
  body.position.y = 18;
  body.castShadow = true;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(11, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 42;
  head.castShadow = true;

  const weapon = new THREE.Mesh(
    new THREE.BoxGeometry(6, 34, 6),
    new THREE.MeshStandardMaterial({ color: cloakColor, metalness: 0.6 })
  );
  weapon.position.set(17, 24, 6);
  weapon.rotation.x = 0.4;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(isLocal ? 19 : 17, isLocal ? 25 : 22, 28),
    new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 1.8;

  const hpBar = create3DHpBar(46, hpColor);
  hpBar.position.y = 66;

  group.add(body, head, weapon, ring, hpBar);
  group.userData.hpBar = hpBar;
  group.userData.teamRing = ring;
  scene.add(group);
  return group;
}

export function playHeroAnim(entry, animName) {
  if (!entry || !entry.actions) return;
  const actions = entry.actions;
  if (!actions[animName] || entry.curAnim === animName) return;

  if (actions[entry.curAnim]) actions[entry.curAnim].fadeOut(0.15);
  actions[animName].reset().fadeIn(0.15).play();
  entry.curAnim = animName;
}

export function updateAnimalAnim(animalAnim, nowSec, isMoving, isAttacking) {
  if (!animalAnim) return;

  if (animalAnim.type === 'pigeon') {
    const flapSpeed = isMoving || isAttacking ? 16 : 8;
    const amp = isMoving || isAttacking ? 0.75 : 0.45;
    const flap = Math.sin(nowSec * flapSpeed) * amp;
    if (animalAnim.wingLeft) animalAnim.wingLeft.rotation.z = flap;
    if (animalAnim.wingRight) animalAnim.wingRight.rotation.z = -flap;
    if (animalAnim.body) animalAnim.body.position.y = 0.35 + Math.sin(nowSec * 4) * 0.08;
    if (animalAnim.tail) animalAnim.tail.rotation.x = Math.sin(nowSec * 5) * 0.15;
  } else if (animalAnim.type === 'cat') {
    const speed = isMoving ? 14 : (isAttacking ? 18 : 3);
    const amp = isMoving ? 0.55 : (isAttacking ? 0.65 : 0.05);
    animalAnim.legs.forEach((leg, i) => {
      const phase = i % 2 === 0 ? 0 : Math.PI;
      leg.rotation.x = Math.sin(nowSec * speed + phase) * amp;
    });
    if (animalAnim.tail) {
      animalAnim.tail.rotation.y = Math.sin(nowSec * 4.5) * 0.35;
    }
  }
}

export function bindAnimationsToEntry(entry) {
  if (!entry || !entry.mixer) return;
  Object.entries(loadedClips).forEach(([name, clip]) => {
    if (!entry.actions[name]) {
      const action = entry.mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat);
      if (name === 'attack' || name === 'shoot') action.timeScale = 1.6;
      entry.actions[name] = action;
    }
  });
  if (!entry.curAnim && entry.actions.idle) playHeroAnim(entry, 'idle');
}

export function registerHeroEntry(entry) {
  activeHeroEntries.add(entry);
}

export function unregisterHeroEntry(entry) {
  activeHeroEntries.delete(entry);
  if (entry.mixer) entry.mixer.stopAllAction();
}

export function applyHeroModelToEntry(heroData, entry) {
  if (!heroData || !entry || !entry.group || typeof THREE.GLTFLoader !== 'function') return;

  const gltfLoader = new THREE.GLTFLoader();
  entry.loadingHeroId = heroData.id;

  gltfLoader.load('assets/Models/GLB format/' + heroData.visual.model, gltf => {
    if (entry.disposed || entry.loadingHeroId !== heroData.id) return;
    const model = gltf.scene;
    const animalAnim = decorateHeroModel(heroData, model);

    if (entry.mixer) entry.mixer.stopAllAction();

    const hpBar = entry.group.userData.hpBar || create3DHpBar(46);
    hpBar.position.y = heroData.visual?.isAnimal ? 62 : 80;
    const teamRing = entry.group.userData.teamRing;
    entry.group.clear();
    entry.group.add(model, hpBar);
    if (teamRing) entry.group.add(teamRing);

    entry.actions = {};
    entry.curAnim = '';
    entry.animalAnim = animalAnim;

    if (!animalAnim) {
      entry.mixer = new THREE.AnimationMixer(model);
      bindAnimationsToEntry(entry);
    } else {
      entry.mixer = null;
    }
  }, undefined, err => {
    console.error('Ошибка загрузки модели героя:', err);
  });
}

export function updateMenuHeroModel(heroData) {
  if (!heroData || typeof THREE.GLTFLoader !== 'function') return;

  const loader = new THREE.GLTFLoader();
  loader.load('assets/Models/GLB format/' + heroData.visual.model, gltf => {
    const model = gltf.scene;
    const animalAnim = decorateHeroModel(heroData, model);
    if (heroData.visual?.scale) {
      const s = heroData.visual.scale * 1.1;
      model.scale.set(s, s, s);
    }

    menuHeroHolder.clear();
    menuHeroHolder.add(model);
    mixers.menuAnimalAnim = animalAnim;

    if (animalAnim) {
      mixers.menuHero = null;
      return;
    }

    if (loadedClips.idle) {
      mixers.menuHero = new THREE.AnimationMixer(model);
      mixers.menuHero.clipAction(loadedClips.idle).play();
    } else {
      loader.load('assets/Animations/GLB format/idle.glb', animGltf => {
        if (animGltf.animations && animGltf.animations.length > 0) {
          const clip = animGltf.animations.find(c => !c.name.includes('Targeting') && c.tracks && c.tracks.length > 0) || animGltf.animations[0];
          loadedClips.idle = clip;
          mixers.menuHero = new THREE.AnimationMixer(model);
          mixers.menuHero.clipAction(clip).play();
        }
      });
    }
  });
}

export function ensureSharedAssetsLoaded(meshes) {
  if (sharedAssetsRequested || typeof THREE.GLTFLoader !== 'function') return;
  sharedAssetsRequested = true;

  const gltfLoader = new THREE.GLTFLoader();

  const loadTemplate = (path, onReady) => {
    gltfLoader.load(path, gltf => onReady(gltf.scene), undefined, () => {});
  };

  // Здания
  const rebuildBuildings = () => {
    buildingTemplates.version++;
    meshes.buildings.forEach(m => scene.remove(m));
    meshes.buildings.clear();
  };

  loadTemplate('assets/Models/GLB format/tower-square.glb', s => {
    buildingTemplates.tower = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/gate.glb', s => {
    buildingTemplates.gate = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/tower-hexagon-base.glb', s => {
    buildingTemplates.ancientBase = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/tower-hexagon-mid.glb', s => {
    buildingTemplates.ancientMid = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/tower-hexagon-roof.glb', s => {
    buildingTemplates.ancientRoof = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/wall-pillar.glb', s => {
    buildingTemplates.pillar = s;
    rebuildBuildings();
  });
  loadTemplate('assets/Models/GLB format/flag-banner-long.glb', s => {
    buildingTemplates.flag = s;
    rebuildBuildings();
  });

  // Крипы и нейтралы
  const rebuildCreeps = () => {
    unitTemplates.version++;
    meshes.creeps.forEach(m => scene.remove(m));
    meshes.creeps.clear();
  };
  const rebuildNeutrals = () => {
    unitTemplates.version++;
    meshes.neutrals.forEach(m => scene.remove(m));
    meshes.neutrals.clear();
  };

  loadTemplate('assets/Models/GLB format/animal-dog.glb', s => {
    unitTemplates.creepRadiant = s;
    rebuildCreeps();
  });
  loadTemplate('assets/Models/GLB format/animal-hog.glb', s => {
    unitTemplates.creepDire = s;
    rebuildCreeps();
  });
  loadTemplate('assets/Models/GLB format/siege-ram.glb', s => {
    unitTemplates.megaRadiant = s;
    rebuildCreeps();
  });
  loadTemplate('assets/Models/GLB format/siege-catapult.glb', s => {
    unitTemplates.megaDire = s;
    rebuildCreeps();
  });
  loadTemplate('assets/Models/GLB format/animal-fox.glb', s => {
    unitTemplates.neutralSmall = s;
    rebuildNeutrals();
  });
  loadTemplate('assets/Models/GLB format/animal-polar.glb', s => {
    unitTemplates.neutralMedium = s;
    rebuildNeutrals();
  });
  loadTemplate('assets/Models/GLB format/animal-lion.glb', s => {
    unitTemplates.neutralHard = s;
    rebuildNeutrals();
  });
  loadTemplate('assets/Models/GLB format/animal-elephant.glb', s => {
    unitTemplates.neutralAncient = s;
    rebuildNeutrals();
  });

  // Анимации героев
  animFiles.forEach(name => {
    gltfLoader.load('assets/Animations/GLB format/' + name + '.glb', gltf => {
      if (gltf.animations && gltf.animations.length > 0) {
        let foundClip = gltf.animations.find(c => !c.name.includes('Targeting') && c.tracks && c.tracks.length > 0);
        if (!foundClip && gltf.animations.length > 1) foundClip = gltf.animations[1];
        if (foundClip) {
          loadedClips[name] = foundClip;
          activeHeroEntries.forEach(entry => bindAnimationsToEntry(entry));
        }
      }
    }, undefined, () => {});
  });
}
