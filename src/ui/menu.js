import { state, hero } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { HEROES, getHeroById } from '../data/heroes.js';
import { getSkillMeta } from '../data/skillVisuals.js';
import { ITEMS } from '../data/items.js';
import { updateMenuHeroModel } from '../render3d/assetLoader.js';
import { refreshPlayerHeroModel, clearMatchMeshes } from '../render3d/entitySync.js';
import { net } from '../net/client.js';
import { startOfflineMatch } from '../core/actions.js';

let currentPreviewHero = 'pelmen';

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

  // Имя игрока и сетевое лобби
  const nameInput = document.getElementById('player-name-input');
  const savedName = net.getSavedName();
  if (nameInput) {
    nameInput.value = savedName;
    nameInput.addEventListener('change', () => {
      const clean = nameInput.value.trim().slice(0, 18) || 'Игрок';
      nameInput.value = clean;
      net.saveName(clean);
      const pillName = document.getElementById('profile-pill-name');
      if (pillName) pillName.textContent = clean;
      if (net.currentRoom) {
        net.send({ type: 'update_player', name: clean });
      }
    });
  }
  const pillName = document.getElementById('profile-pill-name');
  if (pillName) pillName.textContent = savedName;

  document.getElementById('btn-reconnect')?.addEventListener('click', () => net.connect());
  document.getElementById('btn-refresh-rooms')?.addEventListener('click', () => net.send({ type: 'list_rooms' }));

  document.getElementById('btn-create-room')?.addEventListener('click', () => {
    if (!net.connected) {
      showLobbyError('Сервер не подключён! Запустите npm start и откройте http://localhost:3000');
      return;
    }
    clearLobbyError();
    const name = getPlayerName();
    net.send({ type: 'create_room', name, heroId: state.selectedHero });
  });

  document.getElementById('btn-join-room')?.addEventListener('click', () => {
    if (!net.connected) {
      showLobbyError('Сервер не подключён!');
      return;
    }
    const code = (document.getElementById('join-code-input')?.value || '').trim().toUpperCase();
    if (!code) {
      showLobbyError('Введите код комнаты!');
      return;
    }
    clearLobbyError();
    net.send({ type: 'join_room', code, name: getPlayerName(), heroId: state.selectedHero });
  });

  document.getElementById('btn-leave-room')?.addEventListener('click', () => {
    net.send({ type: 'leave_room' });
  });

  document.getElementById('btn-copy-room-code')?.addEventListener('click', () => {
    if (!net.currentRoom) return;
    navigator.clipboard?.writeText(net.currentRoom.code).catch(() => {});
    setMenuStatus(`[Лобби] Код комнаты ${net.currentRoom.code} скопирован!`);
  });

  document.getElementById('btn-switch-team')?.addEventListener('click', () => {
    if (!net.currentRoom) return;
    const me = net.currentRoom.players.find(p => p.id === net.clientId);
    if (!me) return;
    const nextTeam = me.team === 'radiant' ? 'dire' : 'radiant';
    net.send({ type: 'update_player', team: nextTeam });
  });

  document.getElementById('btn-toggle-ready')?.addEventListener('click', () => {
    if (!net.currentRoom) return;
    const me = net.currentRoom.players.find(p => p.id === net.clientId);
    if (!me) return;
    net.send({ type: 'update_player', ready: !me.ready });
  });

  document.getElementById('room-bot-mode')?.addEventListener('change', e => {
    net.send({ type: 'set_bot_mode', botMode: e.target.value });
  });

  document.getElementById('lobby-room-chat-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const input = e.currentTarget;
      const text = input.value.trim();
      if (text && net.currentRoom) {
        net.send({ type: 'lobby_chat', text });
        input.value = '';
      }
    }
  });

  document.getElementById('btn-play-offline')?.addEventListener('click', launchOfflineFromMenu);
  document.getElementById('play-btn')?.addEventListener('click', handlePlayButton);

  // Сетевые события
  events.on('NET_STATUS', ({ connected }) => updateNetBadge(connected));
  events.on('NET_WELCOME', ({ rooms }) => {
    updateNetBadge(true);
    renderRoomsList(rooms);
  });
  events.on('NET_ROOMS_LIST', rooms => renderRoomsList(rooms));
  events.on('NET_ROOM_STATE', room => {
    clearLobbyError();
    renderRoomState(room);
  });
  events.on('NET_ROOM_LEFT', () => {
    renderRoomState(null);
    const log = document.getElementById('lobby-room-chat-log');
    if (log) log.innerHTML = '';
  });
  events.on('NET_ROOM_ERROR', msg => showLobbyError(msg));
  events.on('NET_LOBBY_CHAT', msg => appendLobbyChat(msg));
  events.on('NET_MATCH_STARTED', () => enterMatchScreen());
  events.on('MATCH_STARTED', () => enterMatchScreen());
  events.on('NET_RETURNED_TO_LOBBY', room => {
    returnToLobbyScreen(room);
  });

  renderHeroesMenu();
  renderArmoryShop();
  updateNetBadge(net.connected);
  renderRoomState(null);
}

function getPlayerName() {
  const input = document.getElementById('player-name-input');
  const val = (input?.value || net.getSavedName()).trim().slice(0, 18) || 'Игрок';
  net.saveName(val);
  return val;
}

function setMenuStatus(text) {
  const el = document.getElementById('menu-status-line');
  if (el) el.textContent = text;
}

function showLobbyError(msg) {
  const el = document.getElementById('lobby-error-msg');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

function clearLobbyError() {
  const el = document.getElementById('lobby-error-msg');
  if (el) el.style.display = 'none';
}

function updateNetBadge(connected) {
  const badge = document.getElementById('net-status-badge');
  const pill = document.getElementById('net-status-pill');
  if (badge) {
    badge.textContent = connected ? 'ОНЛАЙН' : 'ОФЛАЙН';
    badge.className = 'net-badge ' + (connected ? 'online' : 'offline');
  }
  if (pill) {
    pill.textContent = connected ? 'ОНЛАЙН' : 'ОФЛАЙН';
  }
  updatePlayButtonState();
}

function renderRoomsList(rooms = []) {
  const listEl = document.getElementById('rooms-list');
  if (!listEl) return;

  if (!rooms || rooms.length === 0) {
    listEl.innerHTML = '<div class="rooms-empty">Нет активных комнат — создайте свою!</div>';
    return;
  }

  listEl.innerHTML = '';
  rooms.forEach(r => {
    const row = document.createElement('div');
    row.className = 'room-list-item';
    const statusLabel = r.started ? '🎮 В бою' : `${r.playersCount}/${r.maxPlayers}`;
    row.innerHTML = `
      <div>
        <div style="font-weight:bold; color:#f1f5f9;">${r.name} <span style="color:#facc15;">[${r.code}]</span></div>
        <div style="font-size:10px; color:#94a3b8;">Хост: ${r.hostName} • ${statusLabel}</div>
      </div>
      <button ${r.started || r.playersCount >= r.maxPlayers ? 'disabled style="opacity:0.45; cursor:not-allowed;"' : ''}>Войти</button>
    `;
    const btn = row.querySelector('button');
    if (btn && !r.started && r.playersCount < r.maxPlayers) {
      btn.addEventListener('click', () => {
        net.send({ type: 'join_room', code: r.code, name: getPlayerName(), heroId: state.selectedHero });
      });
    }
    listEl.appendChild(row);
  });
}

function renderRoomState(room) {
  const browserView = document.getElementById('lobby-browser-view');
  const roomView = document.getElementById('lobby-room-view');
  if (!browserView || !roomView) return;

  if (!room) {
    browserView.style.display = 'block';
    roomView.style.display = 'none';
    updatePlayButtonState();
    return;
  }

  browserView.style.display = 'none';
  roomView.style.display = 'block';

  const codeEl = document.getElementById('room-code-display');
  if (codeEl) codeEl.textContent = room.code;

  const radBox = document.getElementById('room-team-radiant');
  const direBox = document.getElementById('room-team-dire');
  if (radBox && direBox) {
    const renderTeam = (container, teamName) => {
      container.innerHTML = '';
      const members = room.players.filter(p => p.team === teamName);
      for (let i = 0; i < 3; i++) {
        const p = members[i];
        const row = document.createElement('div');
        if (p) {
          const hData = getHeroById(p.heroId);
          const isMe = p.id === net.clientId;
          row.className = 'room-player-row' + (isMe ? ' me' : '');
          row.innerHTML = `
            <span style="font-size:15px;">${hData.icon}</span>
            <div style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <div style="font-weight:bold; color:${isMe ? '#38bdf8' : '#f1f5f9'};">${p.isHost ? '👑 ' : ''}${p.name}</div>
              <div style="font-size:9px; color:#94a3b8;">${hData.name}</div>
            </div>
            <span style="font-size:11px;">${p.ready ? '✅' : '⏳'}</span>
          `;
        } else {
          row.className = 'room-player-row empty';
          const botLabel = room.botMode === 'full_3v3'
            ? '🤖 Бот (3v3)'
            : (room.botMode === 'fill_enemy' && members.length === 0 && i === 0 ? '🤖 Бот-замена' : 'Пусто');
          row.textContent = botLabel;
        }
        container.appendChild(row);
      }
    };
    renderTeam(radBox, 'radiant');
    renderTeam(direBox, 'dire');
  }

  const me = room.players.find(p => p.id === net.clientId);
  const readyBtn = document.getElementById('btn-toggle-ready');
  if (readyBtn && me) {
    readyBtn.classList.toggle('is-ready', me.ready);
    readyBtn.textContent = me.ready ? '✅ Готов' : '✓ Готов?';
  }

  const botWrap = document.getElementById('room-bot-mode-wrap');
  const botSelect = document.getElementById('room-bot-mode');
  if (botWrap && botSelect) {
    const isHost = room.hostId === net.clientId;
    botSelect.value = room.botMode || 'fill_enemy';
    botSelect.disabled = !isHost;
    botWrap.style.opacity = isHost ? '1' : '0.65';
  }

  updatePlayButtonState();
}

function appendLobbyChat(msg) {
  const log = document.getElementById('lobby-room-chat-log');
  if (!log) return;
  const line = document.createElement('div');
  const color = msg.team === 'radiant' ? '#4ade80' : '#f87171';
  line.innerHTML = `<b style="color:${color}">${msg.senderName}:</b> <span></span>`;
  line.querySelector('span').textContent = msg.text;
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}

function updatePlayButtonState() {
  const btn = document.getElementById('play-btn');
  const mainTxt = btn?.querySelector('.play-main-text');
  const sub = document.getElementById('play-sub-label');
  const hint = document.getElementById('lobby-req-hint');

  if (net.currentRoom) {
    const room = net.currentRoom;
    const isHost = room.hostId === net.clientId;
    const me = room.players.find(p => p.id === net.clientId);
    if (mainTxt) mainTxt.textContent = isHost ? 'НАЧАТЬ ОНЛАЙН-МАТЧ' : (me?.ready ? 'ОЖИДАНИЕ ХОСТА...' : 'ПОДТВЕРДИТЬ ГОТОВНОСТЬ');
    if (sub) sub.textContent = `КОМНАТА ${room.code} • ${room.players.length}/6 ИГРОКОВ`;
    if (hint) hint.textContent = isHost
      ? `Вы хост комнаты ${room.code}. Можно начинать матч!`
      : `Вы в комнате ${room.code}. Хост запустит игру.`;
    if (btn) {
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
    }
  } else {
    if (mainTxt) mainTxt.textContent = 'ИГРАТЬ В ДОТУ 3';
    if (sub) sub.textContent = net.connected ? 'СОЛО-БОЙ ИЛИ СОЗДАЙТЕ КОМНАТУ' : 'ОФЛАЙН-БОЙ С БОТАМИ';
    if (hint) hint.textContent = net.connected
      ? 'Сервер подключён: создайте комнату, войдите по коду или играйте соло.'
      : 'Сервер не запущен — доступен локальный режим с ботами.';
  }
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
  document.getElementById('det-skills').innerHTML = ['q', 'w', 'e', 'd', 'r'].map(sk => {
    const meta = getSkillMeta(hData, sk);
    return `
      <div class="det-skill-card">
        <img src="${meta.iconUrl}" alt="${meta.name}" style="width:44px; height:44px; border-radius:6px; flex-shrink:0;" />
        <div style="min-width:0;">
          <div style="font-size:12px; font-weight:bold; color:#f1f5f9;">${meta.name}</div>
          <div style="font-size:10px; color:#38bdf8; margin:2px 0;">💧 ${meta.cost} MP &nbsp;•&nbsp; ⏱ ${meta.cd}с</div>
          <div style="font-size:11px; color:#94a3b8; line-height:1.3;">${meta.desc}</div>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('hero-detail-modal').style.display = 'flex';
}

function closeHeroDetail() {
  document.getElementById('hero-detail-modal').style.display = 'none';
}

export function applySelectedHeroToMatch(heroId) {
  state.selectedHero = heroId;
  const hData = getHeroById(heroId);

  hero.name = hData.name;
  hero.icon = hData.icon;

  document.querySelectorAll('#portrait, #hud-hero-avatar').forEach(el => {
    el.textContent = hData.icon;
  });

  const keysList = ['Q', 'W', 'E', 'D', 'R'];
  keysList.forEach(k => {
    const sk = k.toLowerCase();
    const meta = getSkillMeta(hData, sk);
    const slot = document.querySelector(`.skill-slot[data-key="${k}"]`);
    if (slot) {
      const iconEl = slot.querySelector('.skill-icon');
      const manaEl = slot.querySelector('.mana-cost');
      slot.title = `${meta.name} (💧 ${meta.cost} MP | ⏱ ${meta.cd}с)\n${meta.desc}`;
      if (iconEl) iconEl.innerHTML = `<img src="${meta.iconUrl}" alt="${meta.name}" />`;
      if (manaEl) manaEl.textContent = String(meta.cost);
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
  setMenuStatus(`[Система] Выбран герой: ${hData.name}. Готов к бою!`);

  state.selectedHero = hData.id;
  updateMenuHeroModel(hData);
  applySelectedHeroToMatch(hData.id);

  if (net.currentRoom) {
    net.send({ type: 'update_player', heroId: hData.id });
  }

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

function launchOfflineFromMenu() {
  const botCount = Number(document.getElementById('offline-bot-count')?.value || 1);
  startOfflineMatch(state.selectedHero, getPlayerName(), botCount);
}

function handlePlayButton() {
  if (net.currentRoom) {
    const room = net.currentRoom;
    if (room.hostId === net.clientId) {
      net.send({ type: 'start_match' });
    } else {
      const me = room.players.find(p => p.id === net.clientId);
      if (me) net.send({ type: 'update_player', ready: !me.ready });
    }
    return;
  }
  launchOfflineFromMenu();
}

function enterMatchScreen() {
  clearMatchMeshes();
  document.body.classList.add('in-match');
  const menu = document.getElementById('main-menu');
  if (menu) menu.style.display = 'none';
  const ov = document.getElementById('overlay');
  if (ov) ov.style.display = 'none';
  const chatLog = document.getElementById('chat-messages');
  if (chatLog) {
    const modeLabel = state.networkMode === 'online' ? 'Онлайн-матч начался!' : 'Офлайн-матч начался!';
    chatLog.innerHTML = `<div style="color: #facc15; font-size: 12px;">[Система] ${modeLabel} Нажмите Enter для чата, TAB для таблицы.</div>`;
  }
  applySelectedHeroToMatch(state.selectedHero);
  refreshPlayerHeroModel();
}

function returnToLobbyScreen(room) {
  clearMatchMeshes();
  document.body.classList.remove('in-match');
  const ov = document.getElementById('overlay');
  if (ov) ov.style.display = 'none';
  const sb = document.getElementById('scoreboard-modal');
  if (sb) sb.style.display = 'none';
  const shop = document.getElementById('shop-modal');
  if (shop) shop.style.display = 'none';
  const menu = document.getElementById('main-menu');
  if (menu) menu.style.display = 'flex';
  renderRoomState(room);
}
