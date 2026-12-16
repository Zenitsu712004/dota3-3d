import { state, hero, resetClientMatchState } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { MatchSimulation } from '../systems/matchSimulation.js';
import { HEROES } from '../data/heroes.js';
import { net, applySnapshotToClientState, centerCameraOnMyHero } from '../net/client.js';

let localSim = null;
let _lastOfflineInv = '';
let _lastOfflineStats = -1;

export function startOfflineMatch(heroId, playerName = 'Игрок', botCount = 1) {
  resetClientMatchState();
  state.networkMode = 'offline';
  state.myHeroId = 'local';
  state.started = true;

  const botPool = HEROES.filter(h => h.id !== heroId);
  const participants = [
    { id: 'local', playerName, heroId, team: 'radiant', isBot: false }
  ];

  const totalBots = Math.max(1, Math.min(5, botCount));
  for (let i = 0; i < totalBots; i++) {
    const team = i % 2 === 0 ? 'dire' : 'radiant';
    const bHero = botPool[(i * 3) % botPool.length] || HEROES[0];
    participants.push({
      id: `bot-${i + 1}`,
      playerName: `Бот-${i + 1}`,
      heroId: bHero.id,
      team,
      isBot: true
    });
  }

  // Гарантируем хотя бы одного бота во врагах
  if (!participants.some(p => p.team === 'dire')) {
    participants.push({ id: 'bot-enemy', playerName: 'Бот-Тьмы', heroId: 'slingshot', team: 'dire', isBot: true });
  }

  localSim = new MatchSimulation(participants);
  localSim.spawnWave();
  _lastOfflineInv = '';
  _lastOfflineStats = -1;
  applySnapshotToClientState(localSim.getSnapshot());
  centerCameraOnMyHero();
  events.emit('MATCH_STARTED');
}

export function stepOfflineSimulation(dt) {
  if (state.networkMode !== 'offline' || !state.started || !localSim) return;
  localSim.step(dt);

  const evs = localSim.drainEvents();
  evs.forEach(ev => {
    if (ev.type === 'SHOP_NOTIFY' && ev.heroId === state.myHeroId) events.emit('SHOP_NOTIFY', ev.message);
    else if (ev.type === 'HERO_LEVEL_UP' && ev.heroId === state.myHeroId) events.emit('HERO_LEVEL_UP');
    else if (ev.type === 'KILL_FEED') events.emit('KILL_FEED', ev);
    else if (ev.type === 'GAME_OVER') {
      state.over = true;
      state.radiantWin = ev.radiantWin;
      events.emit('GAME_OVER', { radiantWin: ev.radiantWin });
    }
  });

  const snap = localSim.getSnapshot();
  applySnapshotToClientState(snap);

  const invHash = JSON.stringify(state.inventory) + '|' + Math.floor(state.gold / 10);
  if (invHash !== _lastOfflineInv) {
    _lastOfflineInv = invHash;
    events.emit('INVENTORY_UPDATED');
  }
  if (hero.statPoints !== _lastOfflineStats) {
    _lastOfflineStats = hero.statPoints;
    events.emit('STATS_UPDATED');
  }
}

export function actionMove(tx, ty, opts = {}) {
  if (!state.started || state.over || hero.deadTimer > 0) return;
  if (state.networkMode === 'online') {
    if (!opts.append) {
      hero.tx = tx;
      hero.ty = ty;
    }
    net.send({ type: 'move', tx, ty, append: Boolean(opts.append) });
  } else if (localSim) {
    localSim.issueMove(state.myHeroId, tx, ty, opts);
  }
}

export function actionCast(slot, pt = null) {
  if (!state.started || state.over || hero.deadTimer > 0) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'cast', slot, pt });
  } else if (localSim) {
    localSim.castSkill(state.myHeroId, slot, pt);
  }
}

export function actionBuyItem(id) {
  if (!state.started || state.over) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'buy_item', id });
  } else if (localSim) {
    localSim.buyItem(state.myHeroId, id);
    applySnapshotToClientState(localSim.getSnapshot());
    events.emit('SHOP_UPDATED');
  }
}

export function actionSellItem(slotIndex) {
  if (!state.started || state.over) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'sell_item', slotIndex });
  } else if (localSim) {
    localSim.sellItem(state.myHeroId, slotIndex);
    applySnapshotToClientState(localSim.getSnapshot());
    events.emit('SHOP_UPDATED');
  }
}

export function actionUseItem(slotIndex, pt = null) {
  if (!state.started || state.over || hero.deadTimer > 0) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'use_item', slotIndex, pt });
  } else if (localSim) {
    localSim.useItem(state.myHeroId, slotIndex, pt);
    applySnapshotToClientState(localSim.getSnapshot());
    events.emit('SHOP_UPDATED');
  }
}

export function actionUpgradeStats() {
  if (!state.started || state.over) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'upgrade_stats' });
  } else if (localSim) {
    localSim.upgradeAttributes(state.myHeroId);
    applySnapshotToClientState(localSim.getSnapshot());
    events.emit('STATS_UPDATED');
  }
}

export function actionSendChat(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  if (state.networkMode === 'online') {
    net.send({ type: 'match_chat', text: clean });
  } else {
    events.emit('NET_MATCH_CHAT', {
      senderId: state.myHeroId,
      senderName: hero.playerName || hero.name || 'Игрок',
      heroIcon: hero.icon || '👤',
      team: hero.team || 'radiant',
      text: clean
    });
  }
}
