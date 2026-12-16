export const ITEMS = {
  // ТИР 1: Базовые компоненты
  boots: {
    id: 'boots', tier: 1, tab: 'basic', category: 'armor', icon: '👢', name: 'Сапоги-Скороходы',
    cost: 450, desc: '+45 Скорость', stats: { speed: 45 }, recipe: [], disassemblable: false, secretOnly: false
  },
  blades: {
    id: 'blades', tier: 1, tab: 'basic', category: 'weapon', icon: '⚔️', name: 'Когти Атаки',
    cost: 450, desc: '+12 Урон', stats: { dmg: 12 }, recipe: [], disassemblable: false, secretOnly: false
  },
  ring_hp: {
    id: 'ring_hp', tier: 1, tab: 'basic', category: 'armor', icon: '💍', name: 'Кольцо Здоровья',
    cost: 500, desc: '+150 HP, +4 Реген HP', stats: { maxHp: 150, hpRegen: 4 }, recipe: [], disassemblable: false, secretOnly: false
  },
  void_stone: {
    id: 'void_stone', tier: 1, tab: 'basic', category: 'magic', icon: '🔮', name: 'Камень Пустоты',
    cost: 500, desc: '+150 MP, +5 Реген MP', stats: { maxMp: 150, mpRegen: 5 }, recipe: [], disassemblable: false, secretOnly: false
  },
  chainmail: {
    id: 'chainmail', tier: 1, tab: 'basic', category: 'armor', icon: '🛡️', name: 'Кольчуга',
    cost: 550, desc: '+5 Броня', stats: { armor: 5 }, recipe: [], disassemblable: false, secretOnly: false
  },
  gloves: {
    id: 'gloves', tier: 1, tab: 'basic', category: 'weapon', icon: '🧤', name: 'Перчатки Скорости',
    cost: 450, desc: '+20 Скорость атаки', stats: { atkSpeed: 20 }, recipe: [], disassemblable: false, secretOnly: false
  },
  staff: {
    id: 'staff', tier: 1, tab: 'basic', category: 'magic', icon: '🪄', name: 'Посох Мага',
    cost: 600, desc: '+15 Урон, +120 MP', stats: { dmg: 15, maxMp: 120 }, recipe: [], disassemblable: false, secretOnly: false
  },
  mithril: {
    id: 'mithril', tier: 1, tab: 'basic', category: 'weapon', icon: '🔨', name: 'Мифриловый Молот',
    cost: 800, desc: '+24 Урон', stats: { dmg: 24 }, recipe: [], disassemblable: false, secretOnly: false
  },

  // ТИР 2: Собираемые и РАЗБИРАЕМЫЕ
  phase_boots: {
    id: 'phase_boots', tier: 2, tab: 'upgrade', category: 'armor', icon: '🥾', name: 'Фазовые Сапоги',
    cost: 1450, desc: '+60 Скорость, +18 Урон, +6 Броня', stats: { speed: 60, dmg: 18, armor: 6 },
    recipe: ['boots', 'blades', 'chainmail'], disassemblable: true, secretOnly: false
  },
  pt_boots: {
    id: 'pt_boots', tier: 2, tab: 'upgrade', category: 'armor', icon: '👟', name: 'Костыли (Power Treads)',
    cost: 1400, desc: '+55 Скорость, +25 Скор. атаки, +180 HP', stats: { speed: 55, atkSpeed: 25, maxHp: 180 },
    recipe: ['boots', 'gloves', 'ring_hp'], disassemblable: true, secretOnly: false
  },
  arcane_boots: {
    id: 'arcane_boots', tier: 2, tab: 'upgrade', category: 'magic', icon: '🥿', name: 'Мана-Тапки',
    cost: 950, desc: '+55 Скорость, +280 MP, +6 Реген MP', stats: { speed: 55, maxMp: 280, mpRegen: 6 },
    recipe: ['boots', 'void_stone'], disassemblable: true, secretOnly: false
  },
  pers: {
    id: 'pers', tier: 2, tab: 'upgrade', category: 'magic', icon: '🧿', name: 'Сфера Персеверанса',
    cost: 1000, desc: '+220 HP, +220 MP, +8 Реген HP/MP', stats: { maxHp: 220, maxMp: 220, hpRegen: 8, mpRegen: 8 },
    recipe: ['ring_hp', 'void_stone'], disassemblable: true, secretOnly: false
  },
  blademail: {
    id: 'blademail', tier: 2, tab: 'upgrade', category: 'armor', icon: '🦔', name: 'Обратка (Blade Mail)',
    cost: 1000, desc: '+18 Урон, +7 Броня', stats: { dmg: 18, armor: 7 },
    recipe: ['blades', 'chainmail'], disassemblable: true, secretOnly: false
  },
  kaya: {
    id: 'kaya', tier: 2, tab: 'upgrade', category: 'magic', icon: '💠', name: 'Кайя-Кристалл',
    cost: 1100, desc: '+28 Урон, +280 MP, +7 Реген MP', stats: { dmg: 28, maxMp: 280, mpRegen: 7 },
    recipe: ['staff', 'void_stone'], disassemblable: true, secretOnly: false
  },
  desolator: {
    id: 'desolator', tier: 2, tab: 'upgrade', category: 'weapon', icon: '🗡️', name: 'Дезолятор',
    cost: 1600, desc: '+52 Урон', stats: { dmg: 52 },
    recipe: ['mithril', 'mithril'], disassemblable: true, secretOnly: false
  },
  armlet: {
    id: 'armlet', tier: 2, tab: 'upgrade', category: 'weapon', icon: '🦾', name: 'Армлет Мордиггиана',
    cost: 1500, desc: '+28 Урон, +7 Броня, +25 Скор. атаки', stats: { dmg: 28, armor: 7, atkSpeed: 25 },
    recipe: ['blades', 'chainmail', 'gloves'], disassemblable: true, secretOnly: false
  },

  // ТИР 3: Конечные артефакты (Потайная лавка)
  bloodstone: {
    id: 'bloodstone', tier: 3, tab: 'secret', category: 'magic', icon: '🩸', name: 'Бладстоун (Финал)',
    cost: 2100, desc: '+450 HP, +500 MP, +15 Реген HP/MP', stats: { maxHp: 450, maxMp: 500, hpRegen: 15, mpRegen: 15 },
    recipe: ['pers', 'kaya'], disassemblable: false, secretOnly: true
  },
  daedalus: {
    id: 'daedalus', tier: 3, tab: 'secret', category: 'weapon', icon: '🔱', name: 'Даедалус (Финал)',
    cost: 2400, desc: '+90 Урон, +20 Скор. атаки', stats: { dmg: 90, atkSpeed: 20 },
    recipe: ['desolator', 'mithril'], disassemblable: false, secretOnly: true
  },
  heart: {
    id: 'heart', tier: 3, tab: 'secret', category: 'armor', icon: '❤️‍🔥', name: 'Тараска (Финал)',
    cost: 2500, desc: '+800 HP, +35 Реген HP/сек', stats: { maxHp: 800, hpRegen: 35 },
    recipe: ['pers', 'ring_hp', 'ring_hp'], disassemblable: false, secretOnly: true
  },
  cuirass: {
    id: 'cuirass', tier: 3, tab: 'secret', category: 'armor', icon: '🛡️', name: 'Кираса (Финал)',
    cost: 2450, desc: '+16 Броня, +45 Скор. атаки, +35 Урон', stats: { armor: 16, atkSpeed: 45, dmg: 35 },
    recipe: ['armlet', 'chainmail'], disassemblable: false, secretOnly: true
  },
  travels: {
    id: 'travels', tier: 3, tab: 'secret', category: 'artifact', icon: '🪽', name: 'Тревела (Финал)',
    cost: 2450, desc: '+100 Скорость, +25 Урон, +250 HP/MP', stats: { speed: 100, dmg: 25, maxHp: 250, maxMp: 250 },
    recipe: ['phase_boots', 'pers'], disassemblable: false, secretOnly: true
  },
  octarine: {
    id: 'octarine', tier: 3, tab: 'secret', category: 'magic', icon: '🐙', name: 'Октарин (Финал)',
    cost: 2050, desc: '+45 Урон, +450 MP, +14 Реген MP', stats: { dmg: 45, maxMp: 450, mpRegen: 14 },
    recipe: ['arcane_boots', 'kaya'], disassemblable: false, secretOnly: true
  }
};