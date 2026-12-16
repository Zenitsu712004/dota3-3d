import { WORLD, CAM_PAD } from './core/config.js';
import { state } from './core/state.js';
import { clamp } from './systems/movement.js';
import { build3DMap, buildMenuShowcaseScene } from './render3d/mapBuilder.js';
import { draw3DScene } from './render3d/entitySync.js';
import { stepOfflineSimulation } from './core/actions.js';
import { net } from './net/client.js';
import { initMenuUI } from './ui/menu.js';
import { initShopUI } from './ui/shopModal.js';
import { initMinimap, drawMinimap } from './ui/minimap.js';
import { initHudUI, updateHud, inputState } from './ui/hud.js';

// 1. Строим 3D-мир и сцену главного меню
build3DMap();
buildMenuShowcaseScene();

// 2. Инициализируем пользовательский интерфейс, обработчики ввода и сетевой клиент
initMenuUI();
initShopUI();
initMinimap();
initHudUI();
net.connect();

function updateLocalCamera(dt, input) {
  if (!state.started) return;
  const edge = 28;
  const camSpeed = state.camSpeed || 650;
  const W = window.innerWidth;
  const H = window.innerHeight;

  if (input.mouse.inside) {
    if (input.mouse.x < edge) state.camX -= camSpeed * dt;
    if (input.mouse.x > W - edge) state.camX += camSpeed * dt;
    if (input.mouse.y < edge) state.camY -= camSpeed * dt;
    if (input.mouse.y > H - edge) state.camY += camSpeed * dt;
  }

  if (!state.chatTyping) {
    if (input.keys['ArrowLeft']) state.camX -= camSpeed * dt;
    if (input.keys['ArrowRight']) state.camX += camSpeed * dt;
    if (input.keys['ArrowUp']) state.camY -= camSpeed * dt;
    if (input.keys['ArrowDown']) state.camY += camSpeed * dt;
  }

  state.camX = clamp(state.camX, -CAM_PAD, WORLD - W + CAM_PAD);
  state.camY = clamp(state.camY, -CAM_PAD, WORLD - H + CAM_PAD);
}

// 3. Главный игровой цикл
let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  stepOfflineSimulation(dt);
  updateLocalCamera(dt, inputState);
  draw3DScene();
  drawMinimap();
  updateHud();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
