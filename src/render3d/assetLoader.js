import { state } from '../core/state.js';
import { getHeroById } from '../data/heroes.js';
import { scene, menuScene } from './sceneManager.js';

export const buildingTemplates = { tower: null, barracks: null, ancient: null };
export const unitTemplates = { creep: null, neutral: null };

export const loadedClips = {};
const animFiles = ['idle', 'run', 'attack', 'shoot', 'death'];

export const mixers = {
  hero: null,
  enemyHero: null,
  menuHero: null,
  heroActions: {},
  enemyActions: {},
  curHeroAnim: '',
  curEnemyAnim: ''
};

export const menuHeroHolder = new THREE.Group();
menuHeroHolder.position.set(0, 8, 0);
menuScene.add(menuHeroHolder);

export function create3DHpBar(width) {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 5),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 2, 3.5),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
  );
  fill.position.z = 0.2;
  bg.add(fill);
  bg.userData.fill = fill;
  return bg;
}

export function createHeroFallbackMesh(bodyColor, cloakColor) {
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

  const hpBar = create3DHpBar(44);
  hpBar.position.y = 62;

  group.add(body, head, weapon, hpBar);
  group.userData.hpBar = hpBar;
  scene.add(group);
  return group;
}

export function playAnim(who, animName) {
  const actions = who === 'hero' ? mixers.heroActions : mixers.enemyActions;
  const curKey = who === 'hero' ? 'curHeroAnim' : 'curEnemyAnim';
  if (!actions[animName] || mixers[curKey] === animName) return;

  if (actions[mixers[curKey]]) actions[mixers[curKey]].fadeOut(0.15);
  actions[animName].reset().fadeIn(0.15).play();
  mixers[curKey] = animName;
}

export function bindAnimationsToMixers() {
  if (mixers.hero) {
    Object.entries(loadedClips).forEach(([name, clip]) => {
      if (!mixers.heroActions[name]) {
        const action = mixers.hero.clipAction(clip);
        action.setLoop(THREE.LoopRepeat);
        if (name === 'attack' || name === 'shoot') action.timeScale = 1.6;
        mixers.heroActions[name] = action;
      }
    });
    if (!mixers.curHeroAnim && mixers.heroActions.idle) playAnim('hero', 'idle');
  }

  if (mixers.enemyHero) {
    Object.entries(loadedClips).forEach(([name, clip]) => {
      if (!mixers.enemyActions[name]) {
        const action = mixers.enemyHero.clipAction(clip);
        action.setLoop(THREE.LoopRepeat);
        if (name === 'attack' || name === 'shoot') action.timeScale = 1.6;
        mixers.enemyActions[name] = action;
      }
    });
    if (!mixers.curEnemyAnim && mixers.enemyActions.idle) playAnim('enemyHero', 'idle');
  }
}

export function applyHeroModel3D(heroData, heroMeshGroup) {
  if (!heroData || !heroMeshGroup || typeof THREE.GLTFLoader !== 'function') return;

  const gltfLoader = new THREE.GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const skin = texLoader.load('assets/Skins/' + heroData.visual.skin);
  skin.flipY = false;
  skin.encoding = THREE.sRGBEncoding;

  gltfLoader.load('assets/Models/GLB format/' + heroData.visual.model, gltf => {
    const model = gltf.scene;
    model.scale.set(22, 22, 22);
    model.traverse(n => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        n.material = new THREE.MeshLambertMaterial({ map: skin, skinning: true });
        n.material.needsUpdate = true;
      }
    });

    if (mixers.hero) mixers.hero.stopAllAction();

    const hpBar = heroMeshGroup.userData.hpBar || create3DHpBar(44);
    hpBar.position.y = 72;
    heroMeshGroup.userData.hpBar = hpBar;
    heroMeshGroup.clear();
    heroMeshGroup.add(model, hpBar);

    mixers.heroActions = {};
    mixers.curHeroAnim = '';
    mixers.hero = new THREE.AnimationMixer(model);
    bindAnimationsToMixers();
  }, undefined, err => {
    console.error('Ошибка загрузки модели героя:', err);
  });
}

export function updateMenuHeroModel(heroData) {
  if (!heroData || typeof THREE.GLTFLoader !== 'function') return;

  const loader = new THREE.GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const skin = texLoader.load('assets/Skins/' + heroData.visual.skin);
  skin.flipY = false;
  skin.encoding = THREE.sRGBEncoding;

  loader.load('assets/Models/GLB format/' + heroData.visual.model, gltf => {
    const model = gltf.scene;
    model.scale.set(24, 24, 24);
    model.traverse(n => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        n.material = new THREE.MeshLambertMaterial({ map: skin, skinning: true });
      }
    });
    menuHeroHolder.clear();
    menuHeroHolder.add(model);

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

export function loadAllAssets(meshes) {
  if (typeof THREE.GLTFLoader !== 'function') return;

  const gltfLoader = new THREE.GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const loadTemplate = (path, onReady) => {
    gltfLoader.load(path, gltf => onReady(gltf.scene), undefined, () => {});
  };

  loadTemplate('assets/Models/GLB format/tower-square.glb', s => {
    meshes.buildings.forEach(m => scene.remove(m));
    meshes.buildings.clear();
    buildingTemplates.tower = s;
    buildingTemplates.ancient = s;
  });

  loadTemplate('assets/Models/GLB format/gate.glb', s => {
    meshes.buildings.forEach(m => scene.remove(m));
    meshes.buildings.clear();
    buildingTemplates.barracks = s;
  });

  loadTemplate('assets/Models/GLB format/animal-dog.glb', s => {
    meshes.creeps.forEach(m => scene.remove(m));
    meshes.creeps.clear();
    unitTemplates.creep = s;
  });

  loadTemplate('assets/Models/GLB format/animal-deer.glb', s => {
    meshes.neutrals.forEach(m => scene.remove(m));
    meshes.neutrals.clear();
    unitTemplates.neutral = s;
  });

  animFiles.forEach(name => {
    gltfLoader.load('assets/Animations/GLB format/' + name + '.glb', gltf => {
      if (gltf.animations && gltf.animations.length > 0) {
        let foundClip = gltf.animations.find(c => !c.name.includes('Targeting') && c.tracks && c.tracks.length > 0);
        if (!foundClip && gltf.animations.length > 1) foundClip = gltf.animations[1];
        if (foundClip) loadedClips[name] = foundClip;
        bindAnimationsToMixers();
      }
    }, undefined, () => {});
  });

  applyHeroModel3D(getHeroById(state.selectedHero), meshes.hero);

  const enemySkin = texLoader.load('assets/Skins/criminal-masculine.png');
  enemySkin.flipY = false;
  enemySkin.encoding = THREE.sRGBEncoding;

  gltfLoader.load('assets/Models/GLB format/character-small.glb', gltf => {
    const model = gltf.scene;
    model.scale.set(22, 22, 22);
    model.traverse(n => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        n.material = new THREE.MeshLambertMaterial({ map: enemySkin, skinning: true });
        n.material.needsUpdate = true;
      }
    });
    if (meshes.enemyHero) {
      const hpBar = meshes.enemyHero.userData.hpBar;
      hpBar.position.y = 66;
      meshes.enemyHero.clear();
      meshes.enemyHero.add(model, hpBar);
      mixers.enemyHero = new THREE.AnimationMixer(model);
      bindAnimationsToMixers();
    }
  }, undefined, () => {});
}
