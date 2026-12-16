import { state } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { ITEMS } from '../data/items.js';
import {
  canAffordItem,
  nearSecretShop,
  itemRequiresSecretShop
} from '../systems/shop.js';
import { actionBuyItem, actionSellItem, actionUseItem } from '../core/actions.js';

let selectedShopItemId = null;
let quickBuyId = null;

function formatKeyLabel(code) {
  if (!code) return '';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPC';
  return code;
}

export function initShopUI() {
  document.getElementById('shop-toggle')?.addEventListener('click', toggleShop);
  document.getElementById('btn-close-shop')?.addEventListener('click', toggleShop);

  document.querySelectorAll('.tab-btn[data-shop-tab]').forEach(btn => {
    btn.addEventListener('click', () => setShopTab(btn.dataset.shopTab));
  });

  document.querySelectorAll('.inv-slot').forEach(slot => {
    const idx = Number(slot.dataset.slot);
    slot.addEventListener('click', () => {
      if (!Number.isNaN(idx)) actionUseItem(idx);
    });
    slot.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (!Number.isNaN(idx)) actionSellItem(idx);
    });
  });

  document.getElementById('quick-buy-btn')?.addEventListener('click', quickBuySelected);

  events.on('SHOP_UPDATED', () => {
    renderShop();
    renderInventory();
  });
  events.on('INVENTORY_UPDATED', renderInventory);
  events.on('HOTKEYS_UPDATED', renderInventory);
  events.on('SHOP_NOTIFY', showShopNotification);

  renderInventory();
}

export function toggleShop() {
  const modal = document.getElementById('shop-modal');
  if (!modal) return;
  const isOpen = modal.style.display === 'flex';
  modal.style.display = isOpen ? 'none' : 'flex';
  if (!isOpen) {
    selectedShopItemId = null;
    renderShop();
  }
}

export function setShopTab(tab) {
  state.shopTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${tab}`)?.classList.add('active');
  selectedShopItemId = null;
  renderShop();
}

function showShopNotification(msg) {
  const el = document.getElementById('shop-notification');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 3000);
}

export function renderShop() {
  const list = document.getElementById('shop-list');
  if (!list) return;
  list.innerHTML = '';

  const ownedIds = state.inventory.map(s => (s ? s.id : null));

  Object.values(ITEMS).filter(it => it.tab === state.shopTab).forEach(it => {
    const recipeText = (it.recipe && it.recipe.length > 0)
      ? `<div class="item-recipe">Сборка: ${it.recipe.map(id => ITEMS[id].icon + ' ' + ITEMS[id].name).join(' + ')}</div>`
      : '';

    const afford = canAffordItem(it);
    const near = nearSecretShop();
    const requiresSecret = itemRequiresSecretShop(it);
    const canBuy = afford.affordable && (!requiresSecret || near);

    const el = document.createElement('div');
    el.className = 'shop-item' + (canBuy ? ' affordable' : ' unaffordable');
    el.innerHTML = `
      <div class="item-info">
        <div class="item-name">${it.icon} ${it.name}</div>
        <div class="item-desc">${it.desc}</div>
        ${recipeText}
        ${it.recipe && it.recipe.some(rid => !ownedIds.includes(rid)) ? '<div class="item-missing">Не все компоненты в инвентаре</div>' : ''}
      </div>
      <span class="gold-price" style="color:${canBuy ? '#4ade80' : '#f87171'}">${afford.finalCost} 💰</span>
      ${requiresSecret && !near ? '<div style="color:#ff4444; font-size:10px; margin-top:2px;">Требуется Секретный торговец!</div>' : ''}
    `;

    el.addEventListener('click', () => {
      selectedShopItemId = it.id;
      setQuickBuy(it.id);
      renderShop();
    });

    list.appendChild(el);
  });

  const panel = document.getElementById('shop-selected-panel');
  if (panel) {
    if (selectedShopItemId && ITEMS[selectedShopItemId]) {
      renderSelectedShopItem(selectedShopItemId, panel);
      panel.style.display = 'block';
    } else {
      panel.style.display = 'none';
    }
  }
}

function renderSelectedShopItem(id, panel) {
  const item = ITEMS[id];
  const afford = canAffordItem(item);
  const near = nearSecretShop();
  const requiresSecret = itemRequiresSecretShop(item);
  const canBuy = afford.affordable && (!requiresSecret || near);
  const ownedIds = state.inventory.map(s => (s ? s.id : null));

  const s = item.stats || {};
  let statsHtml = '';
  if (s.dmg) statsHtml += `<div>⚔️ Урон: +${s.dmg}</div>`;
  if (s.speed) statsHtml += `<div>👟 Скорость: +${s.speed}</div>`;
  if (s.armor) statsHtml += `<div>🛡️ Броня: +${s.armor}</div>`;
  if (s.maxHp) statsHtml += `<div>❤️ Макс. HP: +${s.maxHp}</div>`;
  if (s.maxMp) statsHtml += `<div>🔵 Макс. MP: +${s.maxMp}</div>`;
  if (s.hpRegen) statsHtml += `<div>💚 Реген HP: +${s.hpRegen}/сек</div>`;
  if (s.mpRegen) statsHtml += `<div>💧 Реген MP: +${s.mpRegen}/сек</div>`;
  if (s.atkSpeed) statsHtml += `<div>⚡ Скорость атаки: +${s.atkSpeed}</div>`;

  let componentsHtml = '';
  if (item.recipe && item.recipe.length > 0) {
    componentsHtml = '<div style="margin-top:8px;"><strong style="font-size:11px; color:#facc15">Компоненты:</strong> ';
    item.recipe.forEach(reqId => {
      const req = ITEMS[reqId];
      const has = ownedIds.includes(reqId);
      componentsHtml += `<span class="recipe-icon ${has ? 'has' : 'missing'}" data-req-id="${reqId}" title="${req.name}">${req.icon}</span> `;
    });
    componentsHtml += '</div>';
  }

  panel.innerHTML = `
    <div style="display:flex; gap:10px; align-items:flex-start;">
      <div style="font-size:32px;">${item.icon}</div>
      <div style="flex:1;">
        <div style="font-weight:bold; font-size:14px; color:#facc15;">${item.name}</div>
        <div style="font-size:11px; color:#94a3b8; margin-bottom:6px;">${item.desc}</div>
        ${statsHtml}
        <div style="margin-top:8px; font-weight:bold; color:${canBuy ? '#4ade80' : '#f87171'};">
          Цена: ${afford.finalCost} 💰 (у вас ${Math.floor(state.gold)} 💰)
        </div>
        ${requiresSecret && !near ? '<div style="color:#ff4444; font-size:11px; margin-top:4px;">Требуется Секретный торговец в лесу!</div>' : ''}
        ${componentsHtml}
        <div style="margin-top:8px;">
          <button id="btn-buy-selected" style="width:100%; padding:6px; background:${canBuy ? '#3b2f10' : '#333'}; border:1px solid ${canBuy ? '#ca8a04' : '#444'}; color:${canBuy ? '#facc15' : '#888'}; border-radius:4px; cursor:${canBuy ? 'pointer' : 'not-allowed'}; font-weight:bold; font-size:12px; ${!canBuy ? 'opacity:0.6;' : ''}">Купить</button>
        </div>
      </div>
    </div>
  `;

  panel.querySelector('#btn-buy-selected')?.addEventListener('click', e => {
    e.stopPropagation();
    actionBuyItem(item.id);
  });

  panel.querySelectorAll('[data-req-id]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      selectedShopItemId = el.dataset.reqId;
      renderShop();
    });
  });
}

export function renderInventory() {
  for (let i = 0; i < 6; i++) {
    const slotEl = document.getElementById(`inv-${i}`);
    if (!slotEl) continue;

    const slot = state.inventory[i];
    const item = slot ? ITEMS[slot.id] : null;
    const keyLabel = formatKeyLabel(state.hotkeys[`item_${i}`]);

    slotEl.style.position = 'relative';

    if (item) {
      const countBadge = (item.isConsumable && slot.count > 1)
        ? `<span style="position:absolute; bottom:1px; right:3px; font-size:10px; font-weight:bold; color:#4ade80; text-shadow:1px 1px 1px #000;">${slot.count}</span>`
        : '';
      const cdOverlay = (slot.cd > 0)
        ? `<div style="position:absolute; inset:0; background:rgba(0,0,0,0.72); color:#facc15; font-size:11px; font-weight:bold; display:flex; align-items:center; justify-content:center; border-radius:4px;">${slot.cd.toFixed(1)}</div>`
        : '';

      slotEl.innerHTML = `
        <span style="position:absolute; top:1px; left:3px; font-size:9px; color:#94a3b8; font-weight:bold;">${keyLabel}</span>
        <span>${item.icon}</span>
        ${countBadge}
        ${cdOverlay}
      `;
      slotEl.title = `${item.name} [${keyLabel}] (${item.desc}) — ЛКМ использовать, ПКМ продать`;
    } else {
      slotEl.innerHTML = `<span style="position:absolute; top:1px; left:3px; font-size:9px; color:#64748b;">${keyLabel}</span>`;
      slotEl.title = `Пустой слот [${keyLabel}]`;
    }
  }
}

export function setQuickBuy(id) {
  quickBuyId = id;
  const btn = document.getElementById('quick-buy-btn');
  const item = ITEMS[id];
  if (!btn) return;
  if (!item) {
    btn.style.display = 'none';
    return;
  }
  btn.textContent = `Быстрая покупка: ${item.name} (${item.cost} 💰)`;
  btn.style.display = 'block';
}

export function quickBuySelected() {
  if (quickBuyId) actionBuyItem(quickBuyId);
}
