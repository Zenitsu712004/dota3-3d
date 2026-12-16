import { WORLD, CAM_PAD } from '../core/config.js';
import { state, hero } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { clamp } from '../systems/movement.js';
import { upgradeHeroAttributes } from '../systems/combat.js';
import { castQ, castW, castE, castD, castR } from '../systems/skills.js';
import { screenToWorld3D } from '../render3d/sceneManager.js';
import { toggleShop, quickBuySelected } from './shopModal.js';

export const inputState = {
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2, inside: false },
  keys: {}
};

export function initHudUI() {
  const canvas = document.getElementById('game');

  window.addEventListener('mousemove', e => {
    inputState.mouse.x = e.clientX;
    inputState.mouse.y = e.clientY;
    inputState.mouse.inside = true;
  });
  window.addEventListener('blur', () => { inputState.mouse.inside = false; });

  canvas?.addEventListener('contextmenu', e => e.preventDefault());
  canvas?.addEventListener('mousedown', e => {
    if (!state.started || state.over || hero.deadTimer > 0) return;
    const pt = screenToWorld3D(e.clientX, e.clientY);
    if (pt) {
      hero.tx = pt.x;
      hero.ty = pt.y;
    }
  });

  // Клики по иконкам скиллов в HUD
  document.querySelector('.skill-slot[data-key="Q"]')?.addEventListener('click', () => castQ(screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));
  document.querySelector('.skill-slot[data-key="W"]')?.addEventListener('click', () => castW());
  document.querySelector('.skill-slot[data-key="E"]')?.addEventListener('click', () => castE());
  document.querySelector('.skill-slot[data-key="D"]')?.addEventListener('click', () => castD(screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));
  document.querySelector('.skill-slot[data-key="R"]')?.addEventListener('click', () => castR(screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));

  // Прокачка характеристик, полноэкранный режим, рестарт
  document.getElementById('lvlup-stat-btn')?.addEventListener('click', upgradeHeroAttributes);
  document.getElementById('fullscreen-btn')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-modal-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-restart-game')?.addEventListener('click', () => location.reload());

  // Горячие клавиши и игровой чат
  window.addEventListener('keyup', e => { inputState.keys[e.code] = false; });
  window.addEventListener('keydown', handleKeyDown);

  events.on('HERO_LEVEL_UP', updateStatPointsBtn);
  events.on('STATS_UPDATED', updateStatPointsBtn);
  events.on('GAME_OVER', ({ radiantWin }) => {
    const ov = document.getElementById('overlay');
    const txt = document.getElementById('end-text');
    if (ov) ov.style.display = 'flex';
    if (txt) {
      txt.textContent = radiantWin ? 'ПОБЕДА СВЕТА! (+25 MMR)' : 'ТРОН УПАЛ! (-25 MMR)';
      txt.style.color = radiantWin ? '#4ade80' : '#f87171';
    }
  });
}

export function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen();
  }
}

function addChatMessage(text) {
  const container = document.getElementById('chat-messages');
  if (!container) return;
  const msgEl = document.createElement('div');
  msgEl.style.color = '#c9d1d9';
  msgEl.style.margin = '2px 0';
  msgEl.style.fontSize = '12px';
  msgEl.textContent = text;
  container.appendChild(msgEl);
  container.scrollTop = container.scrollHeight;
}

function handleKeyDown(e) {
  inputState.keys[e.code] = true;
  const chatInput = document.getElementById('chat-input');

  if (e.key === 'Enter' && chatInput) {
    e.preventDefault();
    if (chatInput.style.display === 'none' || chatInput.style.display === '') {
      chatInput.style.display = 'block';
      chatInput.focus();
      state.chatShown = true;
      state.chatTyping = true;
    } else {
      const msg = chatInput.value.trim();
      if (msg !== '') {
        const line = (hero.name || 'Игрок') + ': ' + msg;
        addChatMessage(line);
        state.chatMessages.push(line);
      }
      chatInput.value = '';
      chatInput.style.display = 'none';
      state.chatShown = false;
      state.chatTyping = false;
    }
    return;
  }

  if (state.chatTyping || document.activeElement === chatInput) return;

  const k = e.key.toLowerCase();
  const cursorPt = screenToWorld3D(inputState.mouse.x, inputState.mouse.y);

  if (k === 'q' || k === 'й') castQ(cursorPt);
  if (k === 'w' || k === 'ц') castW();
  if (k === 'e' || k === 'у') castE();
  if (k === 'd' || k === 'в') castD(cursorPt);
  if (k === 'r' || k === 'к') castR(cursorPt);
  if (k === 'b' || k === 'и') toggleShop();
  if (k === 'g' || k === 'д') { e.preventDefault(); quickBuySelected(); }
  if (k === 'f' || k === 'а') toggleFullscreen();

  if (e.code === 'Space') {
    state.camX = clamp(hero.x - window.innerWidth / 2, -CAM_PAD, WORLD - window.innerWidth + CAM_PAD);
    state.camY = clamp(hero.y - window.innerHeight / 2, -CAM_PAD, WORLD - window.innerHeight + CAM_PAD);
  }
}

function updateStatPointsBtn() {
  const btn = document.getElementById('lvlup-stat-btn');
  if (!btn) return;
  if (hero.statPoints > 0) {
    btn.style.display = 'block';
    btn.textContent = `+2 СТАТЫ (${hero.statPoints})`;
  } else {
    btn.style.display = 'none';
  }
}

function setTxt(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

export function updateHud() {
  const mins = String(Math.floor(state.time / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.time % 60)).padStart(2, '0');

  setTxt('game-clock', mins + ':' + secs);
  setTxt('score-rad', state.kills);
  setTxt('score-dire', state.deaths);
  setTxt('kda', state.kills + ' / ' + state.deaths);

  const zNames = { 0: 'Z=0 (РЕКА)', 1: 'Z=1 (ЛЕС / ЛИНИЯ)', 2: 'Z=2 (ХГ БАЗЫ)' };
  setTxt('z-indicator', zNames[hero.z] || 'Z=1');

  setTxt('lvl-badge', hero.lvl);
  setTxt('hud-hero-name', hero.name);
  setTxt('stat-dmg', Math.round(hero.dmg));
  setTxt('hud-armor', Math.round(hero.armor || 4));
  setTxt('stat-spd', Math.round(hero.speed));
  setTxt('gold-text', Math.floor(state.gold) + ' 💰');

  const hpPct = Math.max(0, (hero.hp / hero.maxHp) * 100) + '%';
  const mpPct = Math.max(0, (hero.mp / hero.maxMp) * 100) + '%';
  const hpBar = document.getElementById('hp-bar');
  const mpBar = document.getElementById('mp-bar');
  if (hpBar) hpBar.style.width = hpPct;
  if (mpBar) mpBar.style.width = mpPct;

  setTxt('hp-text', Math.max(0, Math.ceil(hero.hp)) + ' / ' + Math.ceil(hero.maxHp));
  setTxt('mp-text', Math.ceil(hero.mp) + ' / ' + Math.ceil(hero.maxMp));
  setTxt('hp-regen', '+' + hero.hpRegen.toFixed(1));
  setTxt('mp-regen', '+' + hero.mpRegen.toFixed(1));

  ['q', 'w', 'r'].forEach(k => {
    const el = document.getElementById('cd-' + k);
    if (!el) return;
    if (hero.cd[k] > 0) {
      el.style.display = 'flex';
      el.textContent = hero.cd[k].toFixed(1);
    } else {
      el.style.display = 'none';
    }
  });

  ['e', 'd'].forEach(k => {
    const el = document.getElementById('cd-' + k);
    if (!el) return;
    if (hero.extraCd[k] > 0) {
      el.style.display = 'flex';
      el.textContent = hero.extraCd[k].toFixed(1);
    } else {
      el.style.display = 'none';
    }
  });
}
