export const ITEMS = {
  // ТИР 0: Расходники и стартовые дешёвые статы
  tango: {
    id: 'tango', tier: 0, tab: 'consumables', category: 'artifact', icon: '🌿', name: 'Пельменный Отвар (Tango)',
    cost: 90, desc: 'Актив: +12 Реген HP на 12 сек (3 заряда)', stats: {}, recipe: [],
    isConsumable: true, initialCharges: 3, maxStack: 6, cd: 1,
    active: { type: 'buff', hpRegen: 12, duration: 12, color: '#4ade80', label: '+12 HP/с' }
  },
  salve: {
    id: 'salve', tier: 0, tab: 'consumables', category: 'artifact', icon: '🧪', name: 'Целебный Рассол (Salve)',
    cost: 110, desc: 'Актив: +35 Реген HP на 8 сек (280 HP)', stats: {}, recipe: [],
    isConsumable: true, initialCharges: 1, maxStack: 5, cd: 2,
    active: { type: 'buff', hpRegen: 35, duration: 8, color: '#22c55e', label: '+35 HP/с' }
  },
  clarity: {
    id: 'clarity', tier: 0, tab: 'consumables', category: 'magic', icon: '💧', name: 'Энергетик (Clarity)',
    cost: 60, desc: 'Актив: +18 Реген MP на 12 сек (216 MP)', stats: {}, recipe: [],
    isConsumable: true, initialCharges: 1, maxStack: 5, cd: 2,
    active: { type: 'buff', mpRegen: 18, duration: 12, color: '#38bdf8', label: '+18 MP/с' }
  },
  mango: {
    id: 'mango', tier: 0, tab: 'consumables', category: 'magic', icon: '🥭', name: 'Сладкий Сыр (Mango)',
    cost: 75, desc: '+1.5 Реген HP. Актив: +110 MP мгновенно', stats: { hpRegen: 1.5 }, recipe: [],
    isConsumable: true, initialCharges: 1, maxStack: 4, cd: 1,
    active: { type: 'instant_mp', amount: 110, color: '#facc15', label: '+110 MP' }
  },
  tp_scroll: {
    id: 'tp_scroll', tier: 0, tab: 'consumables', category: 'artifact', icon: '📜', name: 'Свиток Телепорта (TP)',
    cost: 100, desc: 'Актив: Телепорт к фонтану или живой вышке (КД 45с)', stats: {}, recipe: [],
    isConsumable: true, initialCharges: 1, maxStack: 5, cd: 45,
    active: { type: 'teleport' }
  },
  branch: {
    id: 'branch', tier: 0, tab: 'consumables', category: 'artifact', icon: '🌱', name: 'Железная Ветка',
    cost: 50, desc: '+2 Урон, +25 HP, +25 MP', stats: { dmg: 2, maxHp: 25, maxMp: 25 },
    recipe: [], disassemblable: false, secretOnly: false
  },
  circlet: {
    id: 'circlet', tier: 0, tab: 'consumables', category: 'artifact', icon: '👑', name: 'Венец Статов (Circlet)',
    cost: 150, desc: '+4 Урон, +55 HP, +55 MP', stats: { dmg: 4, maxHp: 55, maxMp: 55 },
    recipe: [], disassemblable: false, secretOnly: false
  },
  bracer: {
    id: 'bracer', tier: 0, tab: 'consumables', category: 'armor', icon: '🦾', name: 'Наручи Бойца (Bracer)',
    cost: 420, desc: '+140 HP, +3 Реген HP, +6 Урон (x2 после 25 мин)',
    stats: { maxHp: 140, hpRegen: 3, dmg: 6 }, doubleAfter25: true,
    recipe: ['circlet', 'branch'], disassemblable: false, secretOnly: false
  },
  wraith_band: {
    id: 'wraith_band', tier: 0, tab: 'consumables', category: 'weapon', icon: '🎭', name: 'Маска Призрака (Wraith Band)',
    cost: 420, desc: '+3 Броня, +14 Скор. атаки, +7 Урон, +60 HP (x2 после 25 мин)',
    stats: { armor: 3, atkSpeed: 14, dmg: 7, maxHp: 60 }, doubleAfter25: true,
    recipe: ['circlet', 'branch'], disassemblable: false, secretOnly: false
  },
  null_talisman: {
    id: 'null_talisman', tier: 0, tab: 'consumables', category: 'magic', icon: '🧿', name: 'Нуль-Талисман',
    cost: 420, desc: '+140 MP, +3.5 Реген MP, +8 Урон (x2 после 25 мин)',
    stats: { maxMp: 140, mpRegen: 3.5, dmg: 8 }, doubleAfter25: true,
    recipe: ['circlet', 'branch'], disassemblable: false, secretOnly: false
  },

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

  // ТИР 2: Собираемые и АКТИВНЫЕ
  phase_boots: {
    id: 'phase_boots', tier: 2, tab: 'upgrade', category: 'armor', icon: '🥾', name: 'Фазовые Сапоги',
    cost: 1450, desc: '+60 Скорость, +18 Урон, +6 Броня. Актив: +110 Скорость на 3с',
    stats: { speed: 60, dmg: 18, armor: 6 }, cd: 8,
    active: { type: 'buff', speed: 110, duration: 3, color: '#a855f7', label: 'ФАЗА!' },
    recipe: ['boots', 'blades', 'chainmail'], disassemblable: true, secretOnly: false
  },
  pt_boots: {
    id: 'pt_boots', tier: 2, tab: 'upgrade', category: 'armor', icon: '👟', name: 'Костыли (Power Treads)',
    cost: 1400, desc: '+55 Скорость, +25 Скор. атаки, +180 HP', stats: { speed: 55, atkSpeed: 25, maxHp: 180 },
    recipe: ['boots', 'gloves', 'ring_hp'], disassemblable: true, secretOnly: false
  },
  arcane_boots: {
    id: 'arcane_boots', tier: 2, tab: 'upgrade', category: 'magic', icon: '🥿', name: 'Мана-Тапки',
    cost: 950, desc: '+55 Скорость, +280 MP, +6 Реген MP. Актив: +175 MP',
    stats: { speed: 55, maxMp: 280, mpRegen: 6 }, cd: 20,
    active: { type: 'instant_mp', amount: 175, color: '#38bdf8', label: '+175 MP' },
    recipe: ['boots', 'void_stone'], disassemblable: true, secretOnly: false
  },
  pers: {
    id: 'pers', tier: 2, tab: 'upgrade', category: 'magic', icon: '🧿', name: 'Сфера Персеверанса',
    cost: 1000, desc: '+220 HP, +220 MP, +8 Реген HP/MP', stats: { maxHp: 220, maxMp: 220, hpRegen: 8, mpRegen: 8 },
    recipe: ['ring_hp', 'void_stone'], disassemblable: true, secretOnly: false
  },
  blademail: {
    id: 'blademail', tier: 2, tab: 'upgrade', category: 'armor', icon: '🦔', name: 'Обратка (Blade Mail)',
    cost: 1000, desc: '+18 Урон, +7 Броня. Актив: Возврат 70% урона на 4.5с',
    stats: { dmg: 18, armor: 7 }, cd: 16,
    active: { type: 'buff', reflectPct: 0.7, duration: 4.5, color: '#ef4444', label: 'ОБРАТКА!' },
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
    cost: 1500, desc: '+28 Урон, +7 Броня, +25 Скор. атаки. Актив: Вкл/Выкл +25 Урон, +250 HP (-25 HP/с)',
    stats: { dmg: 28, armor: 7, atkSpeed: 25 }, cd: 1,
    active: { type: 'toggle_armlet' },
    recipe: ['blades', 'chainmail', 'gloves'], disassemblable: true, secretOnly: false
  },

  // ТИР 3: Конечные артефакты (Потайная лавка)
  bloodstone: {
    id: 'bloodstone', tier: 3, tab: 'secret', category: 'magic', icon: '🩸', name: 'Бладстоун (Финал)',
    cost: 2100, desc: '+450 HP, +500 MP, +15 Реген HP/MP. Актив: +350 HP/MP',
    stats: { maxHp: 450, maxMp: 500, hpRegen: 15, mpRegen: 15 }, cd: 25,
    active: { type: 'instant_both', hp: 350, mp: 350, color: '#f43f5e', label: '+350 HP/MP' },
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
    cost: 2450, desc: '+100 Скорость, +25 Урон, +250 HP/MP. Актив: Телепорт (КД 25с)',
    stats: { speed: 100, dmg: 25, maxHp: 250, maxMp: 250 }, cd: 25,
    active: { type: 'teleport' },
    recipe: ['phase_boots', 'pers'], disassemblable: false, secretOnly: true
  },
  octarine: {
    id: 'octarine', tier: 3, tab: 'secret', category: 'magic', icon: '🐙', name: 'Октарин (Финал)',
    cost: 2050, desc: '+45 Урон, +450 MP, +14 Реген MP', stats: { dmg: 45, maxMp: 450, mpRegen: 14 },
    recipe: ['arcane_boots', 'kaya'], disassemblable: false, secretOnly: true
  },
    // ТРОФЕИ ЦАРЯ-ПЕЛЬМЕНЯ (РОШАНА)
  aegis_smetana: {
    id: 'aegis_smetana', tier: 4, tab: 'boss', category: 'artifact', icon: '🥟✨', name: 'Эгида Сметаны',
    cost: 0, desc: 'Пассив: Мгновенно воскрешает на месте при смерти (исчезает через 5 мин)',
    stats: {}, recipe: [], isConsumable: false
  },
  butter_cheese: {
    id: 'butter_cheese', tier: 4, tab: 'boss', category: 'artifact', icon: '🧈', name: 'Кусок Сливочного Масла',
    cost: 500, desc: 'Актив: Мгновенно восстанавливает 1200 HP и 800 MP',
    stats: {}, recipe: [], isConsumable: true, initialCharges: 1, maxStack: 3, cd: 1,
    active: { type: 'instant_both', hp: 1200, mp: 800, color: '#fde047', label: '+1200 HP / +800 MP' }
  },
  chili_shard: {
    id: 'chili_shard', tier: 4, tab: 'boss', category: 'artifact', icon: '🌶️', name: 'Перчик Чили Аганима',
    cost: 700, desc: 'Актив: Поглощается героем навсегда (+35 Урон, +300 HP, +20 Скор. атаки)',
    stats: {}, recipe: [], isConsumable: true, initialCharges: 1, maxStack: 1, cd: 1,
    active: { type: 'consume_perm_buff' }
  },
  glutton_orb: {
    id: 'glutton_orb', tier: 4, tab: 'boss', category: 'artifact', icon: '🔮🔥', name: 'Сфера Обжоры (Refresher)',
    cost: 800, desc: 'Актив: Мгновенно сбрасывает перезарядку всех способностей Q, W, E, D, R',
    stats: {}, recipe: [], isConsumable: true, initialCharges: 1, maxStack: 1, cd: 1,
    active: { type: 'refresh_skills' }
  },

};