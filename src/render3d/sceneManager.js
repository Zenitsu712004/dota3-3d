import { WORLD } from '../core/config.js';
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

// Туман войны (256x256 canvas-текстура)
const fogCanvas = document.createElement('canvas');
fogCanvas.width = 256;
fogCanvas.height = 256;
const fogCtx = fogCanvas.getContext('2d');

const fogTex = new THREE.CanvasTexture(fogCanvas);
fogTex.flipY = false;

export const fogPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD, WORLD),
  new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, depthWrite: false })
);
fogPlane.position.y = 3;
fogPlane.rotation.x = -Math.PI / 2;
fogPlane.renderOrder = 10;
scene.add(fogPlane);

export function updateFogOfWar() {
  const size = fogCanvas.width;
  const scale = size / WORLD;
  const myTeam = hero.team || 'radiant';
  const inForest = isInForest(hero.x, hero.y);

  fogCtx.globalCompositeOperation = 'source-over';
  fogCtx.clearRect(0, 0, size, size);
  fogCtx.fillStyle = inForest ? 'rgba(3, 5, 10, 0.88)' : 'rgba(5, 8, 15, 0.78)';
  fogCtx.fillRect(0, 0, size, size);

  fogCtx.globalCompositeOperation = 'destination-out';

  const drawVisionCircle = (wx, wy, worldRadius, unitInForest = false) => {
    const cx = wx * scale;
    const cy = wy * scale;
    const r = worldRadius * scale;
    const innerR = unitInForest ? r * 0.45 : r * 0.65;
    const grad = fogCtx.createRadialGradient(cx, cy, innerR, cx, cy, r);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(cx, cy, r, 0, Math.PI * 2);
    fogCtx.fill();
  };

  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];
  heroesList.forEach(h => {
    if (h.team === myTeam && h.deadTimer <= 0) {
      drawVisionCircle(h.x, h.y, getUnitVisionRadius(h), isInForest(h.x, h.y));
    }
  });

  buildings.forEach(b => {
    if (b.team === myTeam && b.hp > 0) drawVisionCircle(b.x, b.y, 480);
  });
  entities.creeps.forEach(c => {
    if (c.team === myTeam && c.hp > 0) drawVisionCircle(c.x, c.y, 320);
  });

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
