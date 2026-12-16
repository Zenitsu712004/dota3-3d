import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { MatchSimulation } from '../src/systems/matchSimulation.js';
import { HEROES } from '../src/data/heroes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.txt': 'text/plain; charset=utf-8'
};

function serveStaticFile(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  if (relPath.startsWith('/')) relPath = relPath.slice(1);

  const absPath = path.resolve(ROOT_DIR, relPath);
  if (!absPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Запрещаем отдачу серверного кода и node_modules
  if (relPath.startsWith('server/') || relPath.startsWith('node_modules/') || relPath.startsWith('.git')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  fs.stat(absPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(absPath).pipe(res);
  });
}

const server = http.createServer(serveStaticFile);
const wss = new WebSocketServer({ server });

let nextClientNum = 1;
const clients = new Map(); // clientId -> { id, ws, name, roomCode }
const rooms = new Map();   // code -> room

function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload) {
  const raw = JSON.stringify(payload);
  room.players.forEach(p => {
    if (p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  });
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-5);
}

function serializeRoomsList() {
  const list = [];
  rooms.forEach(room => {
    list.push({
      code: room.code,
      name: room.name,
      hostName: room.players.get(room.hostId)?.name || 'Хост',
      playersCount: room.players.size,
      maxPlayers: 6,
      started: room.started,
      botMode: room.botMode
    });
  });
  return list;
}

function broadcastRoomsList() {
  const payload = JSON.stringify({ type: 'rooms_list', rooms: serializeRoomsList() });
  clients.forEach(c => {
    if (!c.roomCode && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  });
}

function serializeRoomState(room) {
  const players = [];
  room.players.forEach(p => {
    players.push({
      id: p.id,
      name: p.name,
      heroId: p.heroId,
      team: p.team,
      ready: p.ready,
      isHost: p.id === room.hostId
    });
  });
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    botMode: room.botMode,
    started: room.started,
    players
  };
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.players.delete(client.id);

  // Если матч идёт — отмечаем героя отключённым и переводим под управление ИИ-бота
  if (room.started && room.sim) {
    const hero = room.sim.getHero(client.id);
    if (hero) {
      hero.connected = false;
      hero.isBot = true;
      broadcastRoom(room, {
        type: 'match_chat',
        system: true,
        text: `${hero.playerName} отключился — управление передано боту.`
      });
    }
  }

  if (room.players.size === 0) {
    if (room.tickInterval) clearInterval(room.tickInterval);
    rooms.delete(room.code);
  } else {
    if (room.hostId === client.id) {
      const nextHost = room.players.values().next().value;
      room.hostId = nextHost.id;
    }
    broadcastRoom(room, { type: 'room_state', room: serializeRoomState(room) });
  }
  broadcastRoomsList();
}

function buildParticipantsWithBots(room) {
  const list = [];
  let radCount = 0;
  let direCount = 0;
  const usedHeroes = new Set();

  room.players.forEach(p => {
    usedHeroes.add(p.heroId);
    if (p.team === 'dire') direCount++;
    else radCount++;
    list.push({
      id: p.id,
      playerName: p.name,
      heroId: p.heroId,
      team: p.team,
      isBot: false
    });
  });

  const pickBotHero = () => {
    const pool = HEROES.filter(h => !usedHeroes.has(h.id));
    const chosen = (pool.length > 0 ? pool : HEROES)[Math.floor(Math.random() * (pool.length > 0 ? pool.length : HEROES.length))];
    usedHeroes.add(chosen.id);
    return chosen.id;
  };

  let botNum = 1;
  const addBot = team => {
    const heroId = pickBotHero();
    list.push({
      id: `bot-${botNum++}`,
      playerName: `Бот-${botNum - 1}`,
      heroId,
      team,
      isBot: true
    });
  };

  if (room.botMode === 'fill_enemy') {
    if (direCount === 0) addBot('dire');
    if (radCount === 0) addBot('radiant');
  } else if (room.botMode === 'full_3v3') {
    while (radCount < 3) { addBot('radiant'); radCount++; }
    while (direCount < 3) { addBot('dire'); direCount++; }
  }

  return list;
}

function startRoomMatch(room) {
  if (room.started) return;
  const participants = buildParticipantsWithBots(room);

  const hasRad = participants.some(p => p.team === 'radiant');
  const hasDire = participants.some(p => p.team === 'dire');
  if (!hasRad || !hasDire) {
    broadcastRoom(room, {
      type: 'room_error',
      message: 'В каждой команде должен быть хотя бы 1 герой (или включите заполнение ботами).'
    });
    return;
  }

  room.started = true;
  room.sim = new MatchSimulation(participants);
  room.sim.spawnWave();

  room.players.forEach(p => {
    send(p.ws, {
      type: 'match_started',
      myHeroId: p.id,
      roomCode: room.code,
      snapshot: room.sim.getSnapshot()
    });
  });

  broadcastRoomsList();

  const TICK_MS = 50; // 20 Hz authoritative simulation
  room.tickInterval = setInterval(() => {
    if (!room.sim || !room.started) return;
    room.sim.step(TICK_MS / 1000);

    const events = room.sim.drainEvents();
    events.forEach(ev => {
      if (ev.type === 'SHOP_NOTIFY' || ev.type === 'HERO_LEVEL_UP') {
        const targetPlayer = room.players.get(ev.heroId);
        if (targetPlayer) send(targetPlayer.ws, { type: 'sim_event', event: ev });
      } else if (ev.type === 'KILL_FEED' || ev.type === 'GAME_OVER') {
        broadcastRoom(room, { type: 'sim_event', event: ev });
      }
    });

    broadcastRoom(room, {
      type: 'state_snapshot',
      snapshot: room.sim.getSnapshot()
    });

    if (room.sim.over && room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }, TICK_MS);
}

wss.on('connection', ws => {
  const clientId = `p${nextClientNum++}`;
  const client = {
    id: clientId,
    ws,
    name: `Игрок-${clientId.slice(1)}`,
    roomCode: null
  };
  clients.set(clientId, client);

  send(ws, {
    type: 'welcome',
    clientId,
    rooms: serializeRoomsList()
  });

  ws.on('message', raw => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      send(ws, { type: 'pong', t: msg.t });
      return;
    }

    if (msg.type === 'list_rooms') {
      send(ws, { type: 'rooms_list', rooms: serializeRoomsList() });
      return;
    }

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client);
      const cleanName = String(msg.name || client.name).trim().slice(0, 18) || client.name;
      client.name = cleanName;
      const code = generateRoomCode();
      const room = {
        code,
        name: String(msg.roomName || `Лобби ${cleanName}`).trim().slice(0, 28) || `Лобби ${code}`,
        hostId: client.id,
        botMode: 'fill_enemy',
        started: false,
        sim: null,
        tickInterval: null,
        players: new Map()
      };
      room.players.set(client.id, {
        id: client.id,
        ws,
        name: cleanName,
        heroId: String(msg.heroId || 'pelmen'),
        team: 'radiant',
        ready: true
      });
      rooms.set(code, room);
      client.roomCode = code;
      send(ws, { type: 'room_state', room: serializeRoomState(room) });
      broadcastRoomsList();
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: 'room_error', message: `Комната ${code} не найдена.` });
        return;
      }
      if (room.started) {
        send(ws, { type: 'room_error', message: 'Матч в этой комнате уже идёт.' });
        return;
      }
      if (room.players.size >= 6) {
        send(ws, { type: 'room_error', message: 'Комната заполнена (6/6).' });
        return;
      }

      leaveCurrentRoom(client);
      const cleanName = String(msg.name || client.name).trim().slice(0, 18) || client.name;
      client.name = cleanName;

      let radCount = 0;
      let direCount = 0;
      room.players.forEach(p => { if (p.team === 'dire') direCount++; else radCount++; });
      const team = direCount <= radCount && direCount < 3 ? 'dire' : (radCount < 3 ? 'radiant' : 'dire');

      room.players.set(client.id, {
        id: client.id,
        ws,
        name: cleanName,
        heroId: String(msg.heroId || 'pelmen'),
        team,
        ready: false
      });
      client.roomCode = code;
      broadcastRoom(room, { type: 'room_state', room: serializeRoomState(room) });
      broadcastRoomsList();
      return;
    }

    if (msg.type === 'leave_room') {
      leaveCurrentRoom(client);
      send(ws, { type: 'room_left' });
      send(ws, { type: 'rooms_list', rooms: serializeRoomsList() });
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;

    if (msg.type === 'update_player' && !room.started) {
      const p = room.players.get(client.id);
      if (!p) return;
      if (typeof msg.name === 'string') {
        const clean = msg.name.trim().slice(0, 18);
        if (clean) { p.name = clean; client.name = clean; }
      }
      if (typeof msg.heroId === 'string') p.heroId = msg.heroId;
      if (msg.team === 'radiant' || msg.team === 'dire') {
        let count = 0;
        room.players.forEach(other => {
          if (other.id !== p.id && other.team === msg.team) count++;
        });
        if (count < 3) p.team = msg.team;
        else send(ws, { type: 'room_error', message: 'В этой команде уже 3 игрока!' });
      }
      if (typeof msg.ready === 'boolean') p.ready = msg.ready;

      broadcastRoom(room, { type: 'room_state', room: serializeRoomState(room) });
      return;
    }

    if (msg.type === 'set_bot_mode' && !room.started && room.hostId === client.id) {
      if (['none', 'fill_enemy', 'full_3v3'].includes(msg.botMode)) {
        room.botMode = msg.botMode;
        broadcastRoom(room, { type: 'room_state', room: serializeRoomState(room) });
        broadcastRoomsList();
      }
      return;
    }

    if (msg.type === 'lobby_chat') {
      const p = room.players.get(client.id);
      const text = String(msg.text || '').trim().slice(0, 140);
      if (!p || !text) return;
      broadcastRoom(room, {
        type: 'lobby_chat',
        senderName: p.name,
        team: p.team,
        text
      });
      return;
    }

    if (msg.type === 'start_match' && room.hostId === client.id) {
      startRoomMatch(room);
      return;
    }

    if (msg.type === 'return_to_lobby' && room.started) {
      if (room.hostId === client.id || room.sim?.over) {
        if (room.tickInterval) clearInterval(room.tickInterval);
        room.tickInterval = null;
        room.sim = null;
        room.started = false;
        room.players.forEach(p => { p.ready = p.id === room.hostId; });
        broadcastRoom(room, { type: 'returned_to_lobby', room: serializeRoomState(room) });
        broadcastRoomsList();
      }
      return;
    }

    // Команды внутри активного матча
    if (!room.started || !room.sim) return;

    if (msg.type === 'move') {
      room.sim.issueMove(client.id, msg.tx, msg.ty, { append: Boolean(msg.append) });
    } else if (msg.type === 'cast') {
      room.sim.castSkill(client.id, msg.slot, msg.pt || null);
    } else if (msg.type === 'buy_item') {
      room.sim.buyItem(client.id, msg.id);
    } else if (msg.type === 'sell_item') {
      room.sim.sellItem(client.id, Number(msg.slotIndex));
    } else if (msg.type === 'use_item') {
      room.sim.useItem(client.id, Number(msg.slotIndex), msg.pt || null);
    } else if (msg.type === 'upgrade_stats') {
      room.sim.upgradeAttributes(client.id);
    } else if (msg.type === 'match_chat') {
      const h = room.sim.getHero(client.id);
      const text = String(msg.text || '').trim().slice(0, 140);
      if (h && text) {
        broadcastRoom(room, {
          type: 'match_chat',
          senderId: h.id,
          senderName: h.playerName,
          heroIcon: h.icon,
          team: h.team,
          text
        });
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
    clients.delete(clientId);
  });
});

server.listen(PORT, () => {
  console.log(`DOTA 3 Online Server running on http://localhost:${PORT}`);
});
