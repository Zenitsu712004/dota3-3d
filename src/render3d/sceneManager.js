import { WORLD, JUNGLE_HILLS } from '../core/config.js';
import { state, hero, buildings, entities } from '../core/state.js';
import { clamp, isInForest, getUnitVisionRadius } from '../systems/movement.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1016);
scene.fog = new THREE.FogExp2(0x0b1016, 0.00045);

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 10, 8000);

export const menuScene = new THREE.Scene();
menuScene.background = new THREE.Color(0x0b1512);
menuScene.fog = new THREE.FogExp2(0x0b1512, 0.0022);

export const menuCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1, 2000);

const canvas = document.getElementById('game');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

// Освещение боевой сцены
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.1);
dirLight.position.set(1200, 1800, 1600);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.left = -2000;
dirLight.shadow.camera.right = 2000;
dirLight.shadow.camera.top = 2000;
dirLight.shadow.camera.bottom = -2000;
dirLight.shadow.camera.far = 5000;
scene.add(dirLight);

// Освещение сцены меню
const menuHemi = new THREE.HemisphereLight(0xa7f3d0, 0x064e3b, 0.9);
menuScene.add(menuHemi);

const menuSun = new THREE.DirectionalLight(0xfef08a, 1.35);
menuSun.position.set(140, 240, 180);
menuSun.castShadow = true;
menuScene.add(menuSun);

const menuRimLight = new THREE.PointLight(0x38bdf8, 1.4, 300);
menuRimLight.position.set(-70, 90, -80);
menuScene.add(menuRimLight);

// Туман войны (256x256 canvas-текстура с учётом препятствий)
const fogCanvas = document.createElement('canvas');
fogCanvas.width = 256;
fogCanvas.height = 256;
const fogCtx = fogCanvas.getContext('2d');

const fogTex = new THREE.CanvasTexture(fogCanvas);
fogTex.flipY = false;

export const fogPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD, WORLD),
  new THREE.MeshBasicMaterial({
    map: fogTex,
    transparent: true,
    depthWrite: false
  })
);
fogPlane.position.y = 2.5;
fogPlane.rotation.x = -Math.PI / 2;
fogPlane.renderOrder = 10;
scene.add(fogPlane);

function castVisionPolygon(ctx, wx, wy, maxR, scale, unitZ, unitInForest) {
  const rays = 64;
  const step = 28;
  const cx = wx * scale;
  const cy = wy * scale;
  const rScaled = maxR * scale;

  const grad = ctx.createRadialGradient(cx, cy, rScaled * (unitInForest ? 0.35 : 0.6), cx, cy, rScaled);
  grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    let distHit = maxR;

    for (let d = step; d <= maxR; d += step) {
      const px = wx + cos * d;
      const py = wy + sin * d;

      // Стена логова Рошана блокирует взгляд снаружи
      const dPit = Math.hypot(px - 1580, py - 1520);
      if (dPit < 175 && Math.hypot(wx - 1580, wy - 1520) > 175) {
        distHit = d;
        break;
      }

      // Хайграунд и лесные холмы блокируют взгляд снизу
      const inRadHG = px <= 1425 && py >= 3075;
      const inDireHG = px >= 3075 && py <= 1425;
      const inJungleHill = JUNGLE_HILLS.some(h => {
        const dx = (px - h.cx) / h.rx;
        const dy = (py - h.cy) / h.ry;
        return dx * dx + dy * dy <= 1;
      });
      if (unitZ < 2 && (inRadHG || inDireHG || inJungleHill) && d > 130) {
        distHit = d;
        break;
      }
    }

    const vx = (wx + cos * distHit) * scale;
    const vy = (wy + sin * distHit) * scale;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}


export function updateFogOfWar() {
  const size = fogCanvas.width;
  const scale = size / WORLD;
  const myTeam = hero && hero.team ? hero.team : 'radiant';
  const inForest = isInForest(hero.x, hero.y);

  fogCtx.globalCompositeOperation = 'source-over';
  fogCtx.clearRect(0, 0, size, size);
  fogCtx.fillStyle = inForest ? 'rgba(3, 5, 10, 0.86)' : 'rgba(5, 8, 15, 0.78)';
  fogCtx.fillRect(0, 0, size, size);

  fogCtx.globalCompositeOperation = 'destination-out';

  // Союзные герои
  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];
  heroesList.forEach(h => {
    if (h.team === myTeam && h.deadTimer <= 0) {
      castVisionPolygon(fogCtx, h.x, h.y, getUnitVisionRadius(h), scale, h.z ?? 1, isInForest(h.x, h.y));
    }
  });

  // Союзные здания (трон, башни, казармы)
  buildings.forEach(b => {
    if (b.team === myTeam && b.hp > 0) {
      const visionR = b.type === 'ancient' ? 950 : 620;
      castVisionPolygon(fogCtx, b.x, b.y, visionR, scale, b.z ?? 2, false);
    }
  });

  // Союзный фонтан
  const myFountain = myTeam === 'radiant' ? { x: 210, y: 4290 } : { x: 4290, y: 210 };
  castVisionPolygon(fogCtx, myFountain.x, myFountain.y, 750, scale, 2, false);

  // Союзные крипы
  entities.creeps.forEach(c => {
    if (c.team === myTeam && c.hp > 0) {
      castVisionPolygon(fogCtx, c.x, c.y, 380, scale, c.z ?? 1, false);
    }
  });

  // Логово Царя-Пельменя в темноте, если внутри нет союзного героя
  const allyInPit = heroesList.some(
    h => h.team === myTeam && h.deadTimer <= 0 && Math.hypot(h.x - 1580, h.y - 1520) <= 175
  );
  if (!allyInPit) {
    fogCtx.globalCompositeOperation = 'source-over';
    fogCtx.fillStyle = 'rgba(2, 4, 9, 0.92)';
    fogCtx.beginPath();
    fogCtx.arc(1580 * scale, 1520 * scale, 175 * scale, 0, Math.PI * 2);
    fogCtx.fill();
  }

  fogCtx.globalCompositeOperation = 'source-over';
  fogTex.needsUpdate = true;
}

export function to3D(x, y, zLevel = 1) {
  const heights = { 0: -14, 1: 0, 2: 38 };
  return new THREE.Vector3(x - WORLD / 2, heights[zLevel] ?? 0, y - WORLD / 2);
}

const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const ndcMouse = new THREE.Vector2();

export function screenToWorld3D(clientX, clientY) {
  ndcMouse.x = (clientX / window.innerWidth) * 2 - 1;
  ndcMouse.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndcMouse, camera);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(groundPlane, hit)) {
    return {
      x: clamp(hit.x + WORLD / 2, 40, WORLD - 40),
      y: clamp(hit.z + WORLD / 2, 40, WORLD - 40)
    };
  }
  return null;
}

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  menuCamera.aspect = aspect;
  menuCamera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
