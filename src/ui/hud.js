import { WORLD, CAM_PAD } from '../core/config.js';
import { state, hero, DEFAULT_HOTKEYS } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { clamp } from '../systems/movement.js';
import { ITEMS } from '../data/items.js';
import { screenToWorld3D } from '../render3d/sceneManager.js';
import { toggleShop, quickBuySelected } from './shopModal.js';
import { net } from '../net/client.js';
import {
  actionMove,
  actionCast,
  actionUseItem,
  actionUpgradeStats,
  actionSendChat
} from '../core/actions.js';

export const inputState = {
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2, inside: false },
  keys: {}
};

const ACTION_LABELS = {
  skill_q: 'Скилл 1 (Q)',
  skill_w: 'Скилл 2 (W)',
  skill_e: 'Скилл 3 (E)',
  skill_d: 'Скилл 4 (D)',
  skill_r: 'Ультимейт (R)',
  item_0: 'Предмет 1',
  item_1: 'Предмет 2',
  item_2: 'Предмет 3',
  item_3: 'Предмет 4',
  item_4: 'Предмет 5',
  item_5: 'Предмет 6',
  shop: 'Открыть лавку',
  quick_buy: 'Быстрая покупка',
  fullscreen: 'Полный экран',
  center_cam: 'Центрировать камеру'
};

export function formatCodeLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  return code;
}

function saveHotkeys() {
  try {
    localStorage.setItem('dota3_hotkeys', JSON.stringify(state.hotkeys));
  } catch {}
  syncHotkeyLabels();
  events.emit('HOTKEYS_UPDATED');
}

export function syncHotkeyLabels() {
  const map = {
    Q: state.hotkeys.skill_q,
    W: state.hotkeys.skill_w,
    E: state.hotkeys.skill_e,
    D: state.hotkeys.skill_d,
    R: state.hotkeys.skill_r
  };
  Object.entries(map).forEach(([slotKey, code]) => {
    const el = document.querySelector(`.skill-slot[data-key="${slotKey}"] .hotkey`);
    if (el) el.textContent = formatCodeLabel(code);
  });

  const shopLabel = document.getElementById('shop-hotkey-label');
  if (shopLabel) shopLabel.textContent = formatCodeLabel(state.hotkeys.shop);
}

export function renderHotkeysSettings() {
  const container = document.getElementById('hotkeys-list');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(ACTION_LABELS).forEach(([action, label]) => {
    const isWaiting = state.rebindingAction === action;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:4px 6px; background:#0d1117; border:1px solid #21262d; border-radius:4px;';
    row.innerHTML = `
      <span style="color:#cbd5e1; font-size:12px;">${label}</span>
      <button data-bind-action="${action}" style="min-width:74px; padding:3px 8px; background:${isWaiting ? '#ca8a04' : '#1e293b'}; color:${isWaiting ? '#000' : '#facc15'}; border:1px solid ${isWaiting ? '#facc15' : '#475569'}; border-radius:4px; font-weight:bold; font-size:11px; cursor:pointer;">
        ${isWaiting ? 'Жмите...' : formatCodeLabel(state.hotkeys[action])}
      </button>
    `;
    row.querySelector('button').addEventListener('click', () => {
      state.rebindingAction = isWaiting ? null : action;
      renderHotkeysSettings();
    });
    container.appendChild(row);
  });
}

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
    if (pt) actionMove(pt.x, pt.y, { append: e.shiftKey });
  });

  // Клики по иконкам скиллов в HUD
  document.querySelector('.skill-slot[data-key="Q"]')?.addEventListener('click', () => actionCast('q', screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));
  document.querySelector('.skill-slot[data-key="W"]')?.addEventListener('click', () => actionCast('w'));
  document.querySelector('.skill-slot[data-key="E"]')?.addEventListener('click', () => actionCast('e'));
  document.querySelector('.skill-slot[data-key="D"]')?.addEventListener('click', () => actionCast('d', screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));
  document.querySelector('.skill-slot[data-key="R"]')?.addEventListener('click', () => actionCast('r', screenToWorld3D(inputState.mouse.x, inputState.mouse.y)));

  // Прокачка характеристик, полноэкранный режим, рестарт, сброс клавиш
  document.getElementById('lvlup-stat-btn')?.addEventListener('click', actionUpgradeStats);
  document.getElementById('fullscreen-btn')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-modal-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('btn-restart-game')?.addEventListener('click', () => location.reload());
  document.getElementById('btn-return-lobby')?.addEventListener('click', () => {
    if (state.networkMode === 'online') {
      net.send({ type: 'return_to_lobby' });
    } else {
      location.reload();
    }
  });
  document.getElementById('btn-reset-hotkeys')?.addEventListener('click', () => {
    state.hotkeys = { ...DEFAULT_HOTKEYS };
    state.rebindingAction = null;
    saveHotkeys();
    renderHotkeysSettings();
  });

  // Горячие клавиши и игровой чат
  window.addEventListener('keyup', e => { inputState.keys[e.code] = false; });
  window.addEventListener('keydown', handleKeyDown);

  syncHotkeyLabels();
  renderHotkeysSettings();

  events.on('HERO_LEVEL_UP', updateStatPointsBtn);
  events.on('STATS_UPDATED', updateStatPointsBtn);
  events.on('NET_MATCH_CHAT', msg => {
    addChatMessage(msg);
  });
  events.on('KILL_FEED', ev => {
    addKillFeedItem(ev);
  });
  events.on('GAME_OVER', ({ radiantWin }) => {
    const ov = document.getElementById('overlay');
    const txt = document.getElementById('end-text');
    const sub = document.getElementById('end-subtext');
    const retBtn = document.getElementById('btn-return-lobby');
    const myWin = (hero.team === 'radiant' && radiantWin) || (hero.team === 'dire' && !radiantWin);

    if (ov) ov.style.display = 'flex';
    if (txt) {
      txt.textContent = radiantWin ? 'ПОБЕДА СВЕТА!' : 'ПОБЕДА ТЬМЫ!';
      txt.style.color = myWin ? '#4ade80' : '#f87171';
    }
    if (sub) {
      sub.textContent = myWin
        ? `Ваша команда победила! Ваш K/D: ${state.kills}/${state.deaths}`
        : `Трон вашей команды пал! Ваш K/D: ${state.kills}/${state.deaths}`;
    }
    if (retBtn) {
      retBtn.style.display = state.networkMode === 'online' ? 'inline-block' : 'none';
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

function addChatMessage(msg) {
  const container = document.getElementById('chat-messages');
  if (!container) return;
  const msgEl = document.createElement('div');
  msgEl.style.margin = '2px 0';
  msgEl.style.fontSize = '12px';

  if (typeof msg === 'string') {
    msgEl.style.color = '#c9d1d9';
    msgEl.textContent = msg;
  } else if (msg.system) {
    msgEl.style.color = '#facc15';
    msgEl.textContent = `[Система] ${msg.text}`;
  } else {
    const teamColor = msg.team === 'radiant' ? '#4ade80' : '#f87171';
    msgEl.innerHTML = `<span style="color:${teamColor}; font-weight:bold;">${msg.heroIcon || ''} ${msg.senderName}:</span> <span style="color:#f1f5f9;"></span>`;
    msgEl.querySelector('span:last-child').textContent = msg.text;
  }

  container.appendChild(msgEl);
  container.scrollTop = container.scrollHeight;
}

function addKillFeedItem(ev) {
  const box = document.getElementById('kill-feed');
  if (!box) return;
  const item = document.createElement('div');
  item.className = 'kill-feed-item';
  item.style.borderLeftColor = ev.killerTeam === 'radiant' ? '#4ade80' : '#ef4444';
  item.textContent = ev.text;
  box.appendChild(item);
  setTimeout(() => {
    item.remove();
  }, 5500);
}

function toggleScoreboard() {
  const modal = document.getElementById('scoreboard-modal');
  if (!modal) return;
  const open = modal.style.display === 'flex';
  modal.style.display = open ? 'none' : 'flex';
  if (!open) renderScoreboard();
}

function renderScoreboard() {
  const body = document.getElementById('scoreboard-body');
  if (!body) return;
  const mins = String(Math.floor(state.time / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.time % 60)).padStart(2, '0');
  setTxt('sb-clock', `${mins}:${secs}`);

  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];
  const renderTeam = (team, label) => {
    const list = heroesList.filter(h => h.team === team);
    const rows = list.map(h => {
      const isMe = h.id === state.myHeroId;
      const itemsHtml = (h.inventory || []).map(s => (s && ITEMS[s.id] ? ITEMS[s.id].icon : '·')).join(' ');
      return `
        <div class="sb-row ${isMe ? 'me' : ''}">
          <span style="font-size:18px;">${h.icon || '👤'}</span>
          <div>
            <div style="font-weight:bold; color:${isMe ? '#38bdf8' : '#f1f5f9'};">${h.playerName || h.name} ${h.isBot ? '<small style="color:#94a3b8;">[БОТ]</small>' : ''}</div>
            <div style="font-size:10px; color:#94a3b8;">${h.name}</div>
          </div>
          <div style="color:#facc15; font-weight:bold;">Ур. ${h.lvl}</div>
          <div style="font-weight:bold;">${h.kills} / ${h.deaths}</div>
          <div style="font-size:14px;">${itemsHtml}</div>
        </div>
      `;
    }).join('');
    return `<div class="sb-team-header ${team}">${label} (${team === 'radiant' ? state.radiantScore : state.direScore})</div>${rows || '<div style="font-size:11px; color:#64748b; padding:4px;">Нет героев</div>'}`;
  };

  body.innerHTML = renderTeam('radiant', '🌿 СВЕТ (RADIANT)') + renderTeam('dire', '🔥 ТЬМА (DIRE)');
}

function handleKeyDown(e) {
  // Режим переназначения клавиши в настройках
  if (state.rebindingAction) {
    e.preventDefault();
    if (e.code !== 'Escape') {
      state.hotkeys[state.rebindingAction] = e.code;
      saveHotkeys();
    }
    state.rebindingAction = null;
    renderHotkeysSettings();
    return;
  }

  // Не перехватываем клавиши, пока игрок в главном меню (ввод никнейма / кода комнаты)
  if (!state.started) return;

  inputState.keys[e.code] = true;
  const chatInput = document.getElementById('chat-input');

  if (e.key === 'Tab') {
    e.preventDefault();
    toggleScoreboard();
    return;
  }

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
        actionSendChat(msg);
      }
      chatInput.value = '';
      chatInput.style.display = 'none';
      state.chatShown = false;
      state.chatTyping = false;
    }
    return;
  }

  if (state.chatTyping || document.activeElement === chatInput) return;

  const code = e.code;
  const hk = state.hotkeys;
  const cursorPt = screenToWorld3D(inputState.mouse.x, inputState.mouse.y);

  if (code === hk.skill_q) actionCast('q', cursorPt);
  else if (code === hk.skill_w) actionCast('w');
  else if (code === hk.skill_e) actionCast('e');
  else if (code === hk.skill_d) actionCast('d', cursorPt);
  else if (code === hk.skill_r) actionCast('r', cursorPt);
  else if (code === hk.item_0) actionUseItem(0, cursorPt);
  else if (code === hk.item_1) actionUseItem(1, cursorPt);
  else if (code === hk.item_2) actionUseItem(2, cursorPt);
  else if (code === hk.item_3) actionUseItem(3, cursorPt);
  else if (code === hk.item_4) actionUseItem(4, cursorPt);
  else if (code === hk.item_5) actionUseItem(5, cursorPt);
  else if (code === hk.shop) { e.preventDefault(); toggleShop(); }
  else if (code === hk.quick_buy) { e.preventDefault(); quickBuySelected(); }
  else if (code === hk.fullscreen) toggleFullscreen();
  else if (code === hk.center_cam) {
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
  if (!state.started) return;

  const mins = String(Math.floor(state.time / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.time % 60)).padStart(2, '0');

  setTxt('game-clock', mins + ':' + secs);
  setTxt('score-rad', state.radiantScore);
  setTxt('score-dire', state.direScore);
  setTxt('kda', state.kills + ' / ' + state.deaths);

  const pingEl = document.getElementById('hud-ping');
  if (pingEl) {
    pingEl.textContent = state.networkMode === 'online' ? `${state.pingMs} ms` : 'ОФЛАЙН';
  }

  const deadBadge = document.getElementById('dead-timer-badge');
  if (deadBadge) {
    if (hero.deadTimer > 0) {
      deadBadge.style.display = 'flex';
      deadBadge.textContent = Math.ceil(hero.deadTimer);
    } else {
      deadBadge.style.display = 'none';
    }
  }

  const zNames = { 0: 'Z=0 (РЕКА)', 1: 'Z=1 (ЛЕС / ЛИНИЯ)', 2: 'Z=2 (ХГ БАЗЫ)' };
  setTxt('z-indicator', zNames[hero.z] || 'Z=1');

  setTxt('lvl-badge', hero.lvl);
  setTxt('hud-hero-name', hero.name);
  setTxt('stat-dmg', Math.round(hero.dmg));
  setTxt('hud-armor', Math.round(hero.armor || 4));
  setTxt('stat-spd', Math.round(hero.speed));
  setTxt('gold-text', Math.floor(state.gold) + ' 💰');

  const hpPct = Math.max(0, (hero.hp / Math.max(1, hero.maxHp)) * 100) + '%';
  const mpPct = Math.max(0, (hero.mp / Math.max(1, hero.maxMp)) * 100) + '%';
  const hpBar = document.getElementById('hp-bar');
  const mpBar = document.getElementById('mp-bar');
  if (hpBar) hpBar.style.width = hpPct;
  if (mpBar) mpBar.style.width = mpPct;
  setTxt('hp-text', Math.max(0, Math.ceil(hero.hp)) + ' / ' + Math.ceil(hero.maxHp));
  setTxt('mp-text', Math.ceil(hero.mp) + ' / ' + Math.ceil(hero.maxMp));
  setTxt('hp-regen', (hero.hpRegen >= 0 ? '+' : '') + hero.hpRegen.toFixed(1));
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

  const sbModal = document.getElementById('scoreboard-modal');
  if (sbModal && sbModal.style.display === 'flex') {
    renderScoreboard();
  }
}
