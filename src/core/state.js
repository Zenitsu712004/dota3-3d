import { WORLD, CAM_PAD, FOUNTAINS } from './config.js';

export const DEFAULT_HOTKEYS = {
  skill_q: 'KeyQ',
  skill_w: 'KeyW',
  skill_e: 'KeyE',
  skill_d: 'KeyD',
  skill_r: 'KeyR',
  item_0: 'KeyZ',
  item_1: 'KeyX',
  item_2: 'KeyC',
  item_3: 'KeyV',
  item_4: 'KeyB',
  item_5: 'KeyN',
  shop: 'F4',
  quick_buy: 'KeyG',
  fullscreen: 'KeyF',
  center_cam: 'Space'
};

function loadHotkeys() {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_HOTKEYS };
  try {
    const saved = JSON.parse(localStorage.getItem('dota3_hotkeys'));
    return { ...DEFAULT_HOTKEYS, ...(saved || {}) };
  } catch {
    return { ...DEFAULT_HOTKEYS };
  }
}

export function createInitialBuildings() {
  return [
    { team: 'radiant', type: 'ancient', x: 320, y: 2680, z: 2, r: 44, hp: 3500, maxHp: 3500, dmg: 115, range: 230, cd: 0 },
    { team: 'dire', type: 'ancient', x: 2680, y: 320, z: 2, r: 44, hp: 3500, maxHp: 3500, dmg: 115, range: 230, cd: 0 },

    { team: 'radiant', type: 'barracks', lane: 'top', x: 270, y: 2230, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'top', x: 330, y: 2230, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'mid', x: 730, y: 2220, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'mid', x: 780, y: 2270, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'bot', x: 770, y: 2670, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'bot', x: 770, y: 2730, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },

    { team: 'dire', type: 'barracks', lane: 'top', x: 2230, y: 270, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'top', x: 2230, y: 330, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'mid', x: 2220, y: 730, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'mid', x: 2270, y: 780, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'bot', x: 2670, y: 2230, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'bot', x: 2730, y: 2230, z: 2, r: 20, hp: 1800, maxHp: 1800, dmg: 0, range: 0, cd: 0 },

    { team: 'radiant', type: 'tower', x: 300, y: 2140, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 },
    { team: 'radiant', type: 'tower', x: 300, y: 1500, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'radiant', type: 'tower', x: 300, y: 800, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },

    { team: 'radiant', type: 'tower', x: 820, y: 2180, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 },
    { team: 'radiant', type: 'tower', x: 1120, y: 1880, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'radiant', type: 'tower', x: 1360, y: 1640, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },

    { team: 'radiant', type: 'tower', x: 860, y: 2700, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 },
    { team: 'radiant', type: 'tower', x: 1500, y: 2700, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'radiant', type: 'tower', x: 2200, y: 2700, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },

    { team: 'dire', type: 'tower', x: 800, y: 300, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 1500, y: 300, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 2140, y: 300, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 },

    { team: 'dire', type: 'tower', x: 1640, y: 1360, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 1880, y: 1120, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 2180, y: 820, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 },

    { team: 'dire', type: 'tower', x: 2700, y: 800, z: 1, r: 22, hp: 1000, maxHp: 1000, dmg: 65, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 2700, y: 1500, z: 1, r: 22, hp: 1200, maxHp: 1200, dmg: 70, range: 190, cd: 0 },
    { team: 'dire', type: 'tower', x: 2700, y: 2140, z: 2, r: 22, hp: 1500, maxHp: 1500, dmg: 80, range: 200, cd: 0 }
  ];
}

const winHeight = typeof window !== 'undefined' ? window.innerHeight : 900;

export const state = {
  networkMode: 'offline', // 'offline' | 'online'
  myHeroId: 'local',
  heroes: [],
  radiantScore: 0,
  direScore: 0,
  started: false,
  over: false,
  radiantWin: null,
  time: 0,
  gold: 700,
  passiveGoldAccum: 0,
  kills: 0,
  deaths: 0,
  enemyStreak: 0,
  waveTimer: 2,
  campRespawnTimer: 55,
  camSpeed: 650,
  sfxVolume: 0.7,
  particles: [],
  effects: [],
  hooks: [],
  misses: [],
  // 6 слотов: null или { id: string, count: number, cd: number }
  inventory: [null, null, null, null, null, null],
  shopTab: 'consumables',
  hotkeys: loadHotkeys(),
  rebindingAction: null,
  camX: -CAM_PAD,
  camY: WORLD - winHeight + CAM_PAD,
  selectedHero: 'pelmen',
  chatShown: false,
  chatMessages: [],
  chatTyping: false,
  pingMs: 0
};

export const hero = {
  id: 'local',
  team: 'radiant',
  heroId: 'pelmen',
  name: 'Качок-Пельмень',
  icon: '🥟',
  x: FOUNTAINS.radiant.x,
  y: FOUNTAINS.radiant.y,
  tx: FOUNTAINS.radiant.x,
  ty: FOUNTAINS.radiant.y,
  z: 2,
  r: 18,
  hp: 700,
  maxHp: 700,
  mp: 280,
  maxMp: 280,
  hpRegen: 6,
  mpRegen: 8,
  dmg: 62,
  armor: 5,
  speed: 165,
  range: 80,
  atkCd: 0,
  atkSpeed: 0,
  lvl: 1,
  xp: 0,
  deadTimer: 0,
  statPoints: 0,
  bonusStatsLvl: 0,
  cd: { q: 0, w: 0, r: 0 },
  extraCd: { e: 0, d: 0 },
  rotTimer: 0,
  castAnimTimer: 0,
  faceAngle: 0,
  speedBoost: 0,
  speedBoostTimer: 0,
  armletActive: false,
  reflectPct: 0,
  buffs: []
};

export const enemyHero = {
  id: 'bot-1',
  team: 'dire',
  heroId: 'slingshot',
  name: 'Охотник с Рогаткой',
  x: FOUNTAINS.dire.x,
  y: FOUNTAINS.dire.y,
  z: 2,
  r: 18,
  hp: 460,
  maxHp: 460,
  mp: 240,
  maxMp: 240,
  dmg: 42,
  speed: 145,
  range: 205,
  atkCd: 0,
  atkSpeed: 0,
  lvl: 1,
  xp: 0,
  deadTimer: 0,
  ultCd: 0,
  ultTarget: null,
  ultCastTimer: 0
};

export const buildings = createInitialBuildings();

export const entities = {
  creeps: [],
  neutrals: []
};

export function resetClientMatchState() {
  state.over = false;
  state.radiantWin = null;
  state.time = 0;
  state.gold = 700;
  state.passiveGoldAccum = 0;
  state.kills = 0;
  state.deaths = 0;
  state.radiantScore = 0;
  state.direScore = 0;
  state.particles = [];
  state.effects = [];
  state.hooks = [];
  state.misses = [];
  state.inventory = [null, null, null, null, null, null];
  state.heroes = [];
  state._lateGameApplied = false;

  const freshBuildings = createInitialBuildings();
  buildings.length = 0;
  freshBuildings.forEach(b => buildings.push(b));
  entities.creeps = [];
  entities.neutrals = [];
}
