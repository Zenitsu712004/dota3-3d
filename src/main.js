import { events } from './core/eventBus.js';
import { build3DMap, buildMenuShowcaseScene } from './render3d/mapBuilder.js';
import { draw3DScene } from './render3d/entitySync.js';
import { spawnNeutralCamps, spawnWave, updateGameLogic } from './systems/ai.js';
import { updateItemsAndEconomy } from './systems/shop.js';
import { initMenuUI } from './ui/menu.js';
import { initShopUI } from './ui/shopModal.js';
import { initMinimap, drawMinimap } from './ui/minimap.js';
import { initHudUI, updateHud, inputState } from './ui/hud.js';

// 1. Строим 3D-мир и сцену главного меню
build3DMap();
buildMenuShowcaseScene();

// 2. Инициализируем пользовательский интерфейс и обработчики ввода
initMenuUI();
initShopUI();
initMinimap();
initHudUI();

// 3. Первичный спавн лесных лагерей и подписка на старт матча
spawnNeutralCamps();
events.on('MATCH_STARTED', () => {
  spawnWave();
});

// 4. Главный игровой цикл
let lastTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  updateGameLogic(dt, inputState);
  updateItemsAndEconomy(dt);
  draw3DScene();
  drawMinimap();
  updateHud();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
