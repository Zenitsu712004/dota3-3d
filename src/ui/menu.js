import { state, hero } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { HEROES, getHeroById } from '../data/heroes.js';
import { ITEMS } from '../data/items.js';
import { updateMenuHeroModel } from '../render3d/assetLoader.js';
import { refreshPlayerHeroModel } from '../render3d/entitySync.js';

let currentPreviewHero = 'pelmen';
let lobbyPlayers = 1;

export function initMenuUI() {
  // Переключение вкладок верхнего меню
  document.querySelectorAll('.dota-tab').forEach(tab => {
    tab.addEventListener('click', () => openMenuTab(tab.dataset.tab));
  });

  // Кнопки модального окна досье героя
  document.getElementById('btn-close-hero-detail')?.addEventListener('click', closeHeroDetail);
  document.getElementById('btn-back-hero-grid')?.addEventListener('click', closeHeroDetail);
  document.getElementById('btn-confirm-hero')?.addEventListener('click', confirmHeroChoice);

  const heroDetailModal = document.getElementById('hero-detail-modal');
  heroDetailModal?.addEventListener('click', e => {
    if (e.target === heroDetailModal) closeHeroDetail();
  });

  // Модальное окно настроек
  document.querySelectorAll('[data-action="settings"]').forEach(btn => {
    btn.addEventListener('click', toggleSettingsModal);
  });
  document.getElementById('btn-close-settings')?.addEventListener('click', toggleSettingsModal);

  const settingsModal = document.getElementById('settings-modal');
  settingsModal?.addEventListener('click', e => {
    if (e.target === settingsModal) toggleSettingsModal();
  });

  document.getElementById('opt-cam-speed')?.addEventListener('input', e => {
    state.camSpeed = Number(e.target.value) || 650;
  });

  document.getElementById('opt-volume')?.addEventListener('input', e => {
    state.sfxVolume = (Number(e.target.value) || 70) / 100;
  });

  // Лобби и старт матча
  document.getElementById('test-solo-mode')?.addEventListener('change', updateLobbyPlayState);
  document.getElementById('play-btn')?.addEventListener('click', tryStartMatch);

  renderHeroesMenu();
  renderArmoryShop();
  renderLobbySlots();
  updateLobbyPlayState();
}

export function toggleSettingsModal() {
  const modal = document.getElementById('settings-modal');
  if (!modal) return;
  modal.style.display = modal.style.display === 'flex' ? 'none' : 'flex';
}

export function openMenuTab(tabName) {
  document.querySelectorAll('.dota-tab').forEach(tab => tab.classList.remove('active'));
  document.querySelectorAll('.menu-tab-content').forEach(view => view.classList.remove('active'));

  document.getElementById('nav-' + tabName)?.classList.add('active');
  document.getElementById('tab-view-' + tabName)?.classList.add('active');
}

function toggleBotInLobby() {
  lobbyPlayers = lobbyPlayers >= 6 ? 1 : lobbyPlayers + 1;
  renderLobbySlots();
  updateLobbyPlayState();
}

function renderLobbySlots() {
  const row = document.getElementById('lobby-slots-row');
  const countEl = document.getElementById('lobby-player-count');
  if (!row) return;
  if (countEl) countEl.textContent = lobbyPlayers;

  const hData = getHeroById(currentPreviewHero);
  row.innerHTML = `<div class="party-slot active" id="party-my-icon" title="Вы">${hData.icon}</div>`;

  for (let i = 2; i <= 6; i++) {
    const slot = document.createElement('div');
    if (i <= lobbyPlayers) {
      slot.className = 'party-slot active';
      slot.title = `Игрок ${i} (нажмите, чтобы изменить)`;
      slot.textContent = '👤';
    } else {
      slot.className = 'party-slot empty';
      slot.title = 'Добавить игрока';
      slot.textContent = '+';
    }
    slot.addEventListener('click', toggleBotInLobby);
    row.appendChild(slot);
  }
}

function updateLobbyPlayState() {
  const testMode = document.getElementById('test-solo-mode')?.checked;
  const btn = document.getElementById('play-btn');
  const sub = document.getElementById('play-sub-label');
  const hint = document.getElementById('lobby-req-hint');
  const canStart = lobbyPlayers >= 2 || testMode;

  if (btn) {
    btn.style.opacity = canStart ? '1' : '0.45';
    btn.style.cursor = canStart ? 'pointer' : 'not-allowed';
  }
  if (sub) {
    sub.textContent = canStart
      ? `НАЙТИ МАТЧ • ${lobbyPlayers}/6 ИГРОКОВ`
      : `НУЖНО МИНИМУМ 2 ИГРОКА (${lobbyPlayers}/6)`;
  }
  if (hint) {
    hint.textContent = `Игроков в лобби: ${lobbyPlayers}/6 ${testMode ? '(Тест-режим активен)' : ''}`;
  }
}

function renderHeroesMenu() {
  const grids = {
    str: document.getElementById('grid-str'),
    agi: document.getElementById('grid-agi'),
    int: document.getElementById('grid-int')
  };
  if (!grids.str || !grids.agi || !grids.int) return;

  grids.str.innerHTML = '';
  grids.agi.innerHTML = '';
  grids.int.innerHTML = '';

  HEROES.forEach(hData => {
    const card = document.createElement('div');
    card.className = 'mini-hero-tile' + (hData.id === currentPreviewHero ? ' selected' : '');
    card.id = 'tile-' + hData.id;
    card.innerHTML = `
      <div class="tile-ico">${hData.icon}</div>
      <div class="tile-name">${hData.name}</div>
    `;
    card.addEventListener('click', () => openHeroDetail(hData.id));
    grids[hData.attr]?.appendChild(card);
  });
}

function openHeroDetail(heroId) {
  currentPreviewHero = heroId;
  document.querySelectorAll('.mini-hero-tile').forEach(t => t.classList.remove('selected'));
  document.getElementById('tile-' + heroId)?.classList.add('selected');

  const hData = getHeroById(heroId);
  const attrLabel = hData.attr === 'str' ? '🔴 СИЛА' : hData.attr === 'agi' ? '🟢 ЛОВКОСТЬ' : '🔵 ИНТЕЛЛЕКТ';

  document.getElementById('det-icon').textContent = hData.icon;
  document.getElementById('det-attr').textContent = `${attrLabel} • ${hData.role.toUpperCase()}`;
  document.getElementById('det-name').textContent = hData.name;
  document.getElementById('det-bio').textContent = hData.bio || '';
  document.getElementById('det-stats').innerHTML = `
    <span>❤️ Здоровье: <b>${hData.stats.hp}</b></span>
    <span>💧 Мана: <b>${hData.stats.mp}</b></span>
    <span>⚔️ Урон: <b>${hData.stats.dmg}</b></span>
    <span>🛡️ Броня: <b>${hData.stats.armor}</b></span>
    <span>👟 Скорость: <b>${hData.stats.speed}</b></span>
  `;
  document.getElementById('det-skills').innerHTML = hData.skills.map(s => `
    <div class="det-skill-card">
      <div style="font-size:20px;">${hData.icon}</div>
      <div style="font-size:12px; font-weight:bold; color:#f1f5f9;">${s}</div>
    </div>
  `).join('');

  document.getElementById('hero-detail-modal').style.display = 'flex';
}

function closeHeroDetail() {
  document.getElementById('hero-detail-modal').style.display = 'none';
}

export function applySelectedHeroToMatch(heroId) {
  state.selectedHero = heroId;
  const hData = getHeroById(heroId);

  hero.name = hData.name;
  hero.hp = hData.stats.hp;
  hero.maxHp = hData.stats.hp;
  hero.mp = hData.stats.mp;
  hero.maxMp = hData.stats.mp;
  hero.dmg = hData.stats.dmg;
  hero.armor = hData.stats.armor ?? 4;
  hero.speed = hData.stats.speed;
  hero.range = hData.stats.range || 85;

  document.querySelectorAll('#portrait, #hud-hero-avatar').forEach(el => {
    el.textContent = hData.icon;
  });

  const keysList = ['Q', 'W', 'E', 'D', 'R'];
  keysList.forEach((k, idx) => {
    const slot = document.querySelector(`.skill-slot[data-key="${k}"]`);
    if (slot && hData.skills[idx]) {
      const iconEl = slot.querySelector('.skill-icon');
      slot.title = hData.skills[idx];
      if (iconEl) iconEl.textContent = hData.icon;
    }
  });
}

function confirmHeroChoice() {
  const hData = getHeroById(currentPreviewHero);
  const attrLabel = hData.attr === 'str' ? '🔴 СИЛА' : hData.attr === 'agi' ? '🟢 ЛОВКОСТЬ' : '🔵 ИНТЕЛЛЕКТ';

  document.getElementById('showcase-name').textContent = hData.name.toUpperCase();
  document.getElementById('showcase-attr').textContent = `${attrLabel} • ${hData.role.toUpperCase()}`;
  document.getElementById('showcase-stats').innerHTML =
    `❤️ ${hData.stats.hp} &nbsp;|&nbsp; 💧 ${hData.stats.mp} &nbsp;|&nbsp; ⚔️ ${hData.stats.dmg} &nbsp;|&nbsp; 🛡️ ${hData.stats.armor} &nbsp;|&nbsp; 👟 ${hData.stats.speed}`;
  document.getElementById('menu-status-line').textContent = `[Система] Выбран герой: ${hData.name}. Готов к бою!`;

  renderLobbySlots();
  updateMenuHeroModel(hData);
  applySelectedHeroToMatch(hData.id);

  closeHeroDetail();
  openMenuTab('home');
}

function renderArmoryShop() {
  ['weapon', 'armor', 'magic', 'artifact'].forEach(cat => {
    const el = document.getElementById('cat-' + cat);
    if (el) el.innerHTML = '';
  });

  Object.values(ITEMS).forEach(item => {
    const container = document.getElementById('cat-' + (item.category || 'artifact'));
    if (!container) return;

    const tile = document.createElement('div');
    tile.className = 'dota-shop-tile tier-' + item.tier;
    tile.title = `${item.name} (${item.cost} 💰)`;
    tile.innerHTML = `
      <div class="shop-tile-ico">${item.icon}</div>
      <div class="shop-tile-price">${item.cost}</div>
    `;
    tile.addEventListener('click', () => showItemTree(item.id));
    container.appendChild(tile);
  });

  if (ITEMS.bloodstone) showItemTree('bloodstone');
}
function showItemTree(itemId) {
  const item = ITEMS[itemId];
  const box = document.getElementById('craft-details');
  if (!item || !box) return;

  let fromHtml = '<div class="tree-sub">Базовый предмет (покупается напрямую)</div>';
  if (item.recipe && item.recipe.length > 0) {
    const itemsHtml = item.recipe.map(compId => {
      const c = ITEMS[compId];
      return '<div class="tree-item-box" data-tree-id="' + c.id + '">' +
        '<span style="font-size:24px;">' + c.icon + '</span>' +
        '<div><b>' + c.name + '</b><br><small style="color:#facc15;">' + c.cost + ' 💰</small></div>' +
      '</div>';
    }).join('');
    fromHtml = '<div class="tree-visual-row">' + itemsHtml + '</div>';
  }

  const upgrades = Object.values(ITEMS).filter(o => o.recipe && o.recipe.includes(itemId));
  let intoHtml = '<div class="tree-sub">Конечный артефакт (финал ветки)</div>';
  if (upgrades.length > 0) {
    const upgHtml = upgrades.map(u => {
      return '<div class="tree-item-box upgrade" data-tree-id="' + u.id + '">' +
        '<span style="font-size:24px;">' + u.icon + '</span>' +
        '<div><b>' + u.name + '</b><br><small style="color:#c084fc;">' + u.cost + ' 💰</small></div>' +
      '</div>';
    }).join('');
    intoHtml = '<div class="tree-visual-row">' + upgHtml + '</div>';
  }

  const disStatus = item.tier === 1
    ? '<span style="color:#94a3b8;">Базовый компонент</span>'
    : (item.disassemblable
        ? '<span style="color:#4ade80;">♻️ Можно разобрать на части в инвентаре</span>'
        : '<span style="color:#f87171;">🔒 Конечная ветка (не разбирается)</span>');

  box.innerHTML =
    '<div class="tree-header">' +
      '<div style="font-size:48px; background:#0d1117; padding:8px 14px; border-radius:8px; border:1px solid #30363d;">' + item.icon + '</div>' +
      '<div>' +
        '<h3 style="color:#facc15; font-size:18px;">' + item.name + '</h3>' +
        '<div style="font-size:14px; color:#4ade80; font-weight:bold;">Цена: ' + item.cost + ' 💰</div>' +
        '<div style="margin-top:4px; font-size:11px;">' + disStatus + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="tree-stats">' + item.desc + '</div>' +
    '<div class="tree-section-title">⬅️ ИЗ ЧЕГО СОБИРАЕТСЯ:</div>' +
    fromHtml +
    '<div class="tree-section-title">➡️ ВО ЧТО СОБИРАЕТСЯ:</div>' +
    intoHtml;

  box.querySelectorAll('[data-tree-id]').forEach(el => {
    el.addEventListener('click', () => showItemTree(el.dataset.treeId));
  });
}

function tryStartMatch() {
const testMode = document.getElementById('test-solo-mode')?.checked;
if (lobbyPlayers < 2 && !testMode) {
const statusLine = document.getElementById('menu-status-line');
if (statusLine) statusLine.textContent = '[Ошибка] Для старта нужно от 2 до 6 игроков (или включите Тест-режим)!';
return;
}
state.started = true;
document.body.classList.add('in-match');
const menu = document.getElementById('main-menu');
if (menu) menu.style.display = 'none';
applySelectedHeroToMatch(state.selectedHero);
refreshPlayerHeroModel();
events.emit('MATCH_STARTED');
}