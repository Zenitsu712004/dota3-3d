import { WORLD, CAM_PAD, FOUNTAINS, BOSS_PIT } from './config.js';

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

export function createInitialBoss() {
  return {
    alive: true,
    deaths: 0,
    respawnTimer: 0,
    x: BOSS_PIT.x,
    y: BOSS_PIT.y,
    homeX: BOSS_PIT.x,
    homeY: BOSS_PIT.y,
    z: 0,
    r: 36,
    hp: 4200,
    maxHp: 4200,
    dmg: 95,
    armor: 14,
    speed: 135,
    range: 95,
    atkCd: 0,
    slamCd: 6
  };
}

export function createInitialBuildings() {
  return [
    { team: 'radiant', type: 'ancient', x: 480, y: 4020, z: 2, r: 52, hp: 3800, maxHp: 3800, dmg: 125, range: 260, cd: 0 },
    { team: 'dire', type: 'ancient', x: 4020, y: 480, z: 2, r: 52, hp: 3800, maxHp: 3800, dmg: 125, range: 260, cd: 0 },

    { team: 'radiant', type: 'barracks', lane: 'top', x: 405, y: 3345, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'top', x: 495, y: 3345, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'mid', x: 1095, y: 3330, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'mid', x: 1170, y: 3405, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'bot', x: 1155, y: 4005, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'radiant', type: 'barracks', lane: 'bot', x: 1155, y: 4095, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },

    { team: 'dire', type: 'barracks', lane: 'top', x: 3345, y: 405, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'top', x: 3345, y: 495, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'mid', x: 3330, y: 1095, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'mid', x: 3405, y: 1170, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'bot', x: 4005, y: 3345, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },
    { team: 'dire', type: 'barracks', lane: 'bot', x: 4095, y: 3345, z: 2, r: 24, hp: 1900, maxHp: 1900, dmg: 0, range: 0, cd: 0 },

    // Башни Света (T3 -> T2 -> T1)
    { team: 'radiant', type: 'tower', x: 450, y: 3210, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 },
    { team: 'radiant', type: 'tower', x: 450, y: 2250, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'radiant', type: 'tower', x: 450, y: 1200, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },

    { team: 'radiant', type: 'tower', x: 1230, y: 3270, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 },
    { team: 'radiant', type: 'tower', x: 1680, y: 2820, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'radiant', type: 'tower', x: 2040, y: 2460, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },

    { team: 'radiant', type: 'tower', x: 1290, y: 4050, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 },
    { team: 'radiant', type: 'tower', x: 2250, y: 4050, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'radiant', type: 'tower', x: 3300, y: 4050, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },

    // Башни Тьмы (T1 -> T2 -> T3)
    { team: 'dire', type: 'tower', x: 1200, y: 450, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 2250, y: 450, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 3210, y: 450, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 },

    { team: 'dire', type: 'tower', x: 2460, y: 2040, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 2820, y: 1680, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 3270, y: 1230, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 },

    { team: 'dire', type: 'tower', x: 4050, y: 1200, z: 1, r: 25, hp: 1100, maxHp: 1100, dmg: 70, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 4050, y: 2250, z: 1, r: 25, hp: 1300, maxHp: 1300, dmg: 75, range: 220, cd: 0 },
    { team: 'dire', type: 'tower', x: 4050, y: 3210, z: 2, r: 25, hp: 1600, maxHp: 1600, dmg: 85, range: 230, cd: 0 }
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
  bountyRuneTimer: 2,
  powerRuneTimer: 120,
  camSpeed: 820,
  sfxVolume: 0.7,
  particles: [],
  effects: [],
  hooks: [],
  misses: [],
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
  r: 20,
  hp: 700,
  maxHp: 700,
  mp: 280,
  maxMp: 280,
  hpRegen: 6,
  mpRegen: 8,
  dmg: 62,
  armor: 5,
  speed: 215,
  range: 85,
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
  shieldHp: 0,
  lifestealPct: 0,
  cdReductionPct: 0,
  dmgMult: 1,
  chiliConsumed: 0,
  buffs: [],
  path: []
};

export const enemyHero = {
  id: 'bot-1',
  team: 'dire',
  heroId: 'slingshot',
  name: 'Охотник с Рогаткой',
  x: FOUNTAINS.dire.x,
  y: FOUNTAINS.dire.y,
  z: 2,
  r: 20,
  hp: 520,
  maxHp: 520,
  mp: 240,
  maxMp: 240,
  dmg: 46,
  speed: 185,
  range: 230,
  atkCd: 0,
  atkSpeed: 0,
  lvl: 1,
  xp: 0,
  deadTimer: 0,
  ultCd: 0,
  ultTarget: null,
  ultCastTimer: 0
};

export const boss = createInitialBoss();

export const buildings = createInitialBuildings();

export const entities = {
  creeps: [],
  neutrals: [],
  runes: []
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
  state.bountyRuneTimer = 2;
  state.powerRuneTimer = 120;
  state.particles = [];
  state.effects = [];
  state.hooks = [];
  state.misses = [];
  state.inventory = [null, null, null, null, null, null];
  state.heroes = [];
  state._lateGameApplied = false;

  Object.assign(boss, createInitialBoss());

  const freshBuildings = createInitialBuildings();
  buildings.length = 0;
  freshBuildings.forEach(b => buildings.push(b));
  entities.creeps = [];
  entities.neutrals = [];
  entities.runes = [];
}
