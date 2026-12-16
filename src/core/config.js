export const WORLD = 4500;
export const CAM_PAD = 450;

export const FOUNTAINS = {
  radiant: { x: 210, y: 4290, r: 165 },
  dire: { x: 4290, y: 210, r: 165 }
};

export const HG_ZONES = {
  radiant: { x1: 0, y1: 3075, x2: 1425, y2: 4500 },
  dire: { x1: 3075, y1: 0, x2: 4500, y2: 1425 }
};

// Округлые лесные возвышенности (отзеркалены для Света и Тьмы)
export const JUNGLE_HILLS = [
  { id: 'radiantJungle', team: 'radiant', cx: 1030, cy: 2240, rx: 430, ry: 500 },
  { id: 'direJungle',    team: 'dire',    cx: 3470, cy: 2260, rx: 430, ry: 500 }
];

export const RAMPS = [
  // База Света
  { x1: 340, y1: 2995, x2: 560, y2: 3155 },
  { x1: 1210, y1: 3075, x2: 1425, y2: 3290 },
  { x1: 1345, y1: 3940, x2: 1505, y2: 4160 },

  // Лесной холм Света: со стороны топа, со стороны базы и выход на воду
  { x1: 530,  y1: 2330, x2: 710,  y2: 2510 },
  { x1: 930,  y1: 2670, x2: 1130, y2: 2870 },
  { x1: 1370, y1: 1950, x2: 1590, y2: 2150 }, // выход на воду

  // База Тьмы
  { x1: 2995, y1: 340, x2: 3155, y2: 560 },
  { x1: 3075, y1: 1210, x2: 3290, y2: 1425 },
  { x1: 3940, y1: 1345, x2: 4160, y2: 1505 },

  // Лесной холм Тьмы (зеркально): со стороны бота, со стороны базы и выход на воду
  { x1: 3790, y1: 1990, x2: 3970, y2: 2170 },
  { x1: 3370, y1: 1630, x2: 3570, y2: 1830 },
  { x1: 2910, y1: 2350, x2: 3130, y2: 2550 }  // выход на воду
];

export const LANES = {
  top: [{ x: 450, y: 4050 }, { x: 450, y: 450 }, { x: 4050, y: 450 }],
  mid: [{ x: 450, y: 4050 }, { x: 2250, y: 2250 }, { x: 4050, y: 450 }],
  bot: [{ x: 450, y: 4050 }, { x: 4050, y: 4050 }, { x: 4050, y: 450 }]
};

export const JUNGLE_CAMPS = [
  // Лес Света
  { id: 1, x: 820,  y: 2550, tier: 'small',   name: 'Малый лагерь Света' },
  { id: 2, x: 1180, y: 2150, tier: 'medium',  name: 'Речной лагерь Света' },
  { id: 3, x: 1650, y: 3550, tier: 'small',   name: 'Лёгкий лагерь Света' },
  { id: 4, x: 2050, y: 3150, tier: 'medium',  name: 'Средний лагерь Света' },
  { id: 5, x: 2650, y: 3650, tier: 'hard',    name: 'Большой лагерь Света' },
  { id: 6, x: 3150, y: 3250, tier: 'ancient', name: 'Древние крипы Света' },

  // Лес Тьмы (зеркально)
  { id: 7,  x: 3680, y: 1950, tier: 'small',   name: 'Малый лагерь Тьмы' },
  { id: 8,  x: 3320, y: 2350, tier: 'medium',  name: 'Речной лагерь Тьмы' },
  { id: 9,  x: 2850, y: 950,  tier: 'small',   name: 'Лёгкий лагерь Тьмы' },
  { id: 10, x: 2450, y: 1350, tier: 'medium',  name: 'Средний лагерь Тьмы' },
  { id: 11, x: 1850, y: 850,  tier: 'hard',    name: 'Большой лагерь Тьмы' },
  { id: 12, x: 1350, y: 1250, tier: 'ancient', name: 'Древние крипы Тьмы' }
];

export const BOSS_PIT = {
  x: 1580,
  y: 1520,
  r: 175,
  leashRadius: 290,
  entranceX: 1690,
  entranceY: 1660
};

export const RUNE_SPOTS = [
  { id: 'river_top', kind: 'power',  x: 1880, y: 1880, name: 'Верхняя руна реки' },
  { id: 'river_bot', kind: 'power',  x: 2720, y: 2720, name: 'Нижняя руна реки' },
  { id: 'bounty_rad_main', x: 1750, y: 3350, kind: 'bounty', name: 'Руна богатства (Лес Света)' },
  { id: 'bounty_rad_tri',  x: 920,  y: 2250, kind: 'bounty', name: 'Руна богатства (Холм Света)' },
  { id: 'bounty_dire_main',x: 2750, y: 1150, kind: 'bounty', name: 'Руна богатства (Лес Тьмы)' },
  { id: 'bounty_dire_tri', x: 3580, y: 2250, kind: 'bounty', name: 'Руна богатства (Холм Тьмы)' }
];

export const SECRET_SHOPS = {
  radiant: { x: 1020, y: 1920 },
  dire: { x: 3480, y: 2580 }
};

const RADIANT_PATHS = [
  // Подъём с топа к потайной лавке
  [{ x: 450, y: 2420 }, { x: 680, y: 2420 }, { x: 960, y: 2200 }, { x: 1020, y: 1920 }],
  // От базы через лесной холм и выход на воду к реке/Рошану
  [{ x: 1030, y: 2980 }, { x: 1030, y: 2700 }, { x: 1180, y: 2200 }, { x: 1480, y: 2040 }, { x: 1760, y: 1860 }, { x: 1690, y: 1660 }],
  // Нижний лес Света
  [{ x: 1450, y: 4050 }, { x: 1650, y: 3550 }, { x: 2050, y: 3150 }],
  [{ x: 2050, y: 3150 }, { x: 2650, y: 3650 }, { x: 3150, y: 3250 }]
];

const DIRE_PATHS = RADIANT_PATHS.map(path =>
  path.map(p => ({ x: WORLD - p.x, y: WORLD - p.y }))
);

export const JUNGLE_PATHS = [...RADIANT_PATHS, ...DIRE_PATHS];

// Генерация густого отзеркаленного ельника во всех лесах (без перекрытия дорог, лавок и кемпов)
function buildMirroredForestTrees() {
  const distSeg = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  };

  const laneSegs = [
    [450, 4050, 450, 450], [450, 450, 4050, 450],
    [450, 4050, 4050, 450],
    [450, 4050, 4050, 4050], [4050, 4050, 4050, 450]
  ];

  const isValidSpot = (x, y) => {
    if (x < 550 || x > 3950 || y < 550 || y > 3950) return false;
    if (x <= 1520 && y >= 2980) return false;
    if (x >= 2980 && y <= 1520) return false;
    if (distSeg(x, y, 675, 0, 3825, 4500) < 175) return false;
    if (Math.hypot(x - BOSS_PIT.x, y - BOSS_PIT.y) < 245) return false;

    for (const h of JUNGLE_HILLS) {
      const dn = Math.hypot((x - h.cx) / h.rx, (y - h.cy) / h.ry);
      if (dn >= 0.86 && dn <= 1.14) return false; // чистый склон холма
    }
    for (const [x1, y1, x2, y2] of laneSegs) {
      if (distSeg(x, y, x1, y1, x2, y2) < 125) return false;
    }
    for (const path of JUNGLE_PATHS) {
      for (let i = 0; i < path.length - 1; i++) {
        if (distSeg(x, y, path[i].x, path[i].y, path[i + 1].x, path[i + 1].y) < 78) return false;
      }
    }
    for (const c of JUNGLE_CAMPS) {
      if (Math.hypot(x - c.x, y - c.y) < 108) return false;
    }
    for (const r of RUNE_SPOTS) {
      if (Math.hypot(x - r.x, y - r.y) < 88) return false;
    }
    for (const s of Object.values(SECRET_SHOPS)) {
      if (Math.hypot(x - s.x, y - s.y) < 112) return false;
    }
    return true;
  };

  const radTrees = [];
  for (let gx = 580; gx <= 3850; gx += 135) {
    for (let gy = 620; gy <= 3920; gy += 135) {
      if (4500 * (gx - 675) - 3150 * gy > -160000) continue;
      const ox = ((gx * 37 + gy * 13) % 48) - 24;
      const oy = ((gx * 19 + gy * 41) % 48) - 24;
      const tx = gx + ox;
      const ty = gy + oy;
      if (isValidSpot(tx, ty) && radTrees.every(t => Math.hypot(tx - t.x, ty - t.y) > 95)) {
        radTrees.push({ x: tx, y: ty });
      }
    }
  }

  const direTrees = radTrees.map(t => ({ x: WORLD - t.x, y: WORLD - t.y }));
  return [...radTrees, ...direTrees];
}

export const TREES = buildMirroredForestTrees();
