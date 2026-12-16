import { WORLD, CAM_PAD, FOUNTAINS } from '../core/config.js';
import { state, hero, boss, buildings, entities, resetClientMatchState } from '../core/state.js';
import { events } from '../core/eventBus.js';
import { clamp } from '../systems/movement.js';

class NetworkClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.clientId = null;
    this.rooms = [];
    this.currentRoom = null;
    this.pingInterval = null;
    this._lastInvHash = '';
    this._lastStatPoints = -1;
  }

  getSavedName() {
    try {
      return localStorage.getItem('dota3_player_name') || 'Игрок';
    } catch {
      return 'Игрок';
    }
  }

  saveName(name) {
    try {
      localStorage.setItem('dota3_player_name', name);
    } catch {}
  }

  connect() {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') {
      events.emit('NET_STATUS', { connected: false, reason: 'file_protocol' });
      return;
    }
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}`;

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.connected = false;
      events.emit('NET_STATUS', { connected: false, reason: 'ws_error' });
      return;
    }

    this.ws.addEventListener('open', () => {
      this.connected = true;
      events.emit('NET_STATUS', { connected: true });
      this.startPing();
      this.send({ type: 'list_rooms' });
    });

    this.ws.addEventListener('close', () => {
      this.connected = false;
      this.stopPing();
      this.currentRoom = null;
      events.emit('NET_STATUS', { connected: false, reason: 'closed' });
    });

    this.ws.addEventListener('error', () => {
      this.connected = false;
      events.emit('NET_STATUS', { connected: false, reason: 'error' });
    });

    this.ws.addEventListener('message', ev => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      this.handleMessage(msg);
    });
  }

  startPing() {
    this.stopPing();
    this.pingInterval = setInterval(() => {
      if (this.connected) {
        this.send({ type: 'ping', t: Date.now() });
      }
    }, 3000);
  }

  stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  handleMessage(msg) {
    switch (msg.type) {
      case 'pong': {
        state.pingMs = Math.max(1, Date.now() - Number(msg.t || Date.now()));
        break;
      }
      case 'welcome': {
        this.clientId = msg.clientId;
        this.rooms = msg.rooms || [];
        events.emit('NET_WELCOME', { clientId: this.clientId, rooms: this.rooms });
        break;
      }
      case 'rooms_list': {
        this.rooms = msg.rooms || [];
        events.emit('NET_ROOMS_LIST', this.rooms);
        break;
      }
      case 'room_state': {
        this.currentRoom = msg.room;
        events.emit('NET_ROOM_STATE', this.currentRoom);
        break;
      }
      case 'room_left': {
        this.currentRoom = null;
        events.emit('NET_ROOM_LEFT');
        break;
      }
      case 'room_error': {
        events.emit('NET_ROOM_ERROR', msg.message || 'Ошибка комнаты');
        break;
      }
      case 'lobby_chat': {
        events.emit('NET_LOBBY_CHAT', msg);
        break;
      }
      case 'match_started': {
        resetClientMatchState();
        state.networkMode = 'online';
        state.myHeroId = msg.myHeroId;
        state.started = true;
        this._lastInvHash = '';
        this._lastStatPoints = -1;
        applySnapshotToClientState(msg.snapshot, this);
        centerCameraOnMyHero();
        events.emit('NET_MATCH_STARTED', msg);
        events.emit('MATCH_STARTED');
        break;
      }
      case 'returned_to_lobby': {
        this.currentRoom = msg.room;
        state.started = false;
        state.over = false;
        events.emit('NET_RETURNED_TO_LOBBY', this.currentRoom);
        break;
      }
      case 'state_snapshot': {
        if (state.networkMode === 'online' && state.started) {
          applySnapshotToClientState(msg.snapshot, this);
        }
        break;
      }
      case 'match_chat': {
        events.emit('NET_MATCH_CHAT', msg);
        break;
      }
      case 'sim_event': {
        const ev = msg.event;
        if (!ev) return;
        if (ev.type === 'SHOP_NOTIFY') events.emit('SHOP_NOTIFY', ev.message);
        else if (ev.type === 'HERO_LEVEL_UP') events.emit('HERO_LEVEL_UP');
        else if (ev.type === 'KILL_FEED') events.emit('KILL_FEED', ev);
        else if (ev.type === 'GAME_OVER') {
          state.over = true;
          state.radiantWin = ev.radiantWin;
          events.emit('GAME_OVER', { radiantWin: ev.radiantWin });
        }
        break;
      }
    }
  }
}

export const net = new NetworkClient();

export function centerCameraOnMyHero() {
  const f = FOUNTAINS[hero.team] || FOUNTAINS.radiant;
  const x = hero.x || f.x;
  const y = hero.y || f.y;
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;
  state.camX = clamp(x - w / 2, -CAM_PAD, WORLD - w + CAM_PAD);
  state.camY = clamp(y - h / 2, -CAM_PAD, WORLD - h + CAM_PAD);
}

export function applySnapshotToClientState(snapshot, tracker = null) {
  if (!snapshot) return;

  state.time = snapshot.time;
  state.over = snapshot.over;
  state.radiantWin = snapshot.radiantWin;
  state.radiantScore = snapshot.radiantScore || 0;
  state.direScore = snapshot.direScore || 0;
  state.heroes = snapshot.heroes || [];

  if (Array.isArray(snapshot.buildings)) {
    snapshot.buildings.forEach((hp, idx) => {
      if (buildings[idx]) buildings[idx].hp = hp;
    });
  }

  entities.creeps = snapshot.creeps || [];
  entities.neutrals = snapshot.neutrals || [];
  entities.runes = snapshot.runes || [];
  if (snapshot.boss) {
    Object.assign(boss, snapshot.boss);
  }
  state.hooks = snapshot.hooks || [];
  state.effects = snapshot.effects || [];
  state.particles = snapshot.particles || [];
  state.misses = snapshot.misses || [];

  const myH = state.heroes.find(h => h.id === state.myHeroId) || state.heroes[0];
  if (myH) {
    Object.assign(hero, {
      id: myH.id,
      playerName: myH.playerName,
      team: myH.team,
      heroId: myH.heroId,
      name: myH.name,
      icon: myH.icon,
      x: myH.x,
      y: myH.y,
      tx: myH.tx,
      ty: myH.ty,
      z: myH.z,
      r: myH.r,
      hp: myH.hp,
      maxHp: myH.maxHp,
      mp: myH.mp,
      maxMp: myH.maxMp,
      hpRegen: myH.hpRegen,
      mpRegen: myH.mpRegen,
      dmg: myH.dmg,
      armor: myH.armor,
      speed: myH.speed,
      range: myH.range,
      atkCd: myH.atkCd,
      atkSpeed: myH.atkSpeed,
      lvl: myH.lvl,
      xp: myH.xp,
      deadTimer: myH.deadTimer,
      statPoints: myH.statPoints,
      bonusStatsLvl: myH.bonusStatsLvl,
      cd: myH.cd,
      extraCd: myH.extraCd,
      rotTimer: myH.rotTimer,
      castAnimTimer: myH.castAnimTimer,
      faceAngle: myH.faceAngle,
      armletActive: myH.armletActive,
      reflectPct: myH.reflectPct,
      path: myH.path || []
    });

    state.selectedHero = myH.heroId;
    state.gold = myH.gold;
    state.kills = myH.kills;
    state.deaths = myH.deaths;
    state.inventory = myH.inventory || [null, null, null, null, null, null];

    const invHash = JSON.stringify(state.inventory) + '|' + Math.floor(state.gold / 10);
    if (!tracker || tracker._lastInvHash !== invHash) {
      if (tracker) tracker._lastInvHash = invHash;
      events.emit('INVENTORY_UPDATED');
      const shopModal = typeof document !== 'undefined' ? document.getElementById('shop-modal') : null;
      if (shopModal && shopModal.style.display === 'flex') {
        events.emit('SHOP_UPDATED');
      }
    }
    if (!tracker || tracker._lastStatPoints !== myH.statPoints) {
      if (tracker) tracker._lastStatPoints = myH.statPoints;
      events.emit('STATS_UPDATED');
    }
  }
}
