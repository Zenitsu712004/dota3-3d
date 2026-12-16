export const HEROES = [
  // --- 🔴 СИЛА (7) ---
  {
    id: 'pelmen', attr: 'str', icon: '🥟', name: 'Качок-Пельмень', role: 'Танк / Инициатор',
    bio: 'Закалённый в кипятке столовой №4 богатырь. Притягивает врагов связкой сосисок и лечится домашней сметаной.',
    stats: { hp: 700, mp: 280, dmg: 62, armor: 5, speed: 165, range: 80 },
    visual: {
      model: 'character-large.glb', skin: 'adventurer.png', scale: 22,
      palette: { torso: '#f8fafc', pants: '#334155', accent: '#facc15', mustache: '#78350f', apron: '#ffffff' }
    },
    archetypes: { q: 'hook', w: 'rot', e: 'heal', d: 'knockback', r: 'bite' },
    skills: ['Q: Лассо из сосисок', 'W: Запах столовой', 'E: Добавка сметаны', 'D: Удар пузом', 'R: Большой перекус']
  },
  {
    id: 'welder', attr: 'str', icon: '👨‍🏭', name: 'Батя-Сварщик', role: 'Танк / Ослепитель',
    bio: 'Мастер дуговой сварки 6-го разряда. Ослепляет противников зайчиками без защитной маски.',
    stats: { hp: 720, mp: 240, dmg: 64, armor: 6, speed: 165, range: 80 },
    visual: {
      model: 'character-large.glb', skin: 'criminal-masculine.png', scale: 22,
      palette: { torso: '#1d4ed8', pants: '#1e293b', accent: '#38bdf8', stripe: '#facc15', mustache: '#451a03' }
    },
    archetypes: { q: 'aoe', w: 'rot', e: 'shield_buff', d: 'cleanse', r: 'bite' },
    skills: ['Q: Зайчики в глазах', 'W: Расплавленный шлак', 'E: Маска-хамелеон', 'D: Перекур', 'R: Приварить к земле']
  },
  {
    id: 'zina', attr: 'str', icon: '🧹', name: 'Тётя Зина с Шваброй', role: 'Фронтлейн / Контроль',
    bio: 'Гроза любого офиса и подъезда. Заходит на хайграунд с мокрой шваброй и наводит идеальный порядок.',
    stats: { hp: 690, mp: 270, dmg: 59, armor: 5, speed: 170, range: 85 },
    visual: {
      model: 'character-feminine.glb', skin: 'skater-feminine.png', scale: 22,
      palette: { torso: '#be185d', pants: '#312e81', accent: '#38bdf8', apron: '#e0f2fe' }
    },
    archetypes: { q: 'aoe', w: 'rot', e: 'pulse', d: 'dash', r: 'aoe_ult' },
    skills: ['Q: Мокрая тряпка', 'W: Куда по помытому?!', 'E: Хлорка', 'D: Ведро с водой', 'R: Генеральная уборка']
  },
  {
    id: 'fridge', attr: 'str', icon: '🧊', name: 'Холодильник «Саратов»', role: 'Непробиваемая стена',
    bio: 'Советский двухкамерный монолит 1984 года выпуска. Неуязвим в лобовой атаке и морозит врагов насмерть.',
    stats: { hp: 760, mp: 250, dmg: 56, armor: 7, speed: 155, range: 80 },
    visual: {
      model: 'character-large.glb', skin: 'cyborg-feminine.png', scale: 23,
      palette: { torso: '#e2e8f0', pants: '#94a3b8', accent: '#38bdf8' }
    },
    archetypes: { q: 'aoe', w: 'rot', e: 'shield_buff', d: 'heal_mp', r: 'bite' },
    skills: ['Q: Бросок пельменем', 'W: Разморозка', 'E: Толстый корпус', 'D: Ночной дожор', 'R: Глубокая заморозка']
  },
  {
    id: 'bogatyr', attr: 'str', icon: '🥖', name: 'Богатырь-Батон', role: 'Берсерк / Дуэлянт',
    bio: 'Вскормлен свежей выпечкой. Чем плотнее пообедал, тем сильнее бьёт скалкой по головам.',
    stats: { hp: 680, mp: 230, dmg: 66, armor: 4, speed: 165, range: 80 },
    visual: {
      model: 'character-large.glb', skin: 'adventurer.png', scale: 23,
      palette: { torso: '#b91c1c', pants: '#78350f', accent: '#facc15', beard: '#92400e', stripe: '#fde047' }
    },
    archetypes: { q: 'aoe', w: 'shield', e: 'dmg_buff', d: 'knockback', r: 'bite' },
    skills: ['Q: Удар скалкой', 'W: Сметанный щит', 'E: Сытый кураж', 'D: Топот богатыря', 'R: Медвежья хватка']
  },
  {
    id: 'plumber', attr: 'str', icon: '🪠', name: 'Дядя Вова-Сантехник', role: 'Инициатор / Трикстер',
    bio: 'Устраняет засоры в трубах и в манапуле вражеских магов при помощи боевого вантуза.',
    stats: { hp: 670, mp: 290, dmg: 60, armor: 5, speed: 165, range: 80 },
    visual: {
      model: 'character-large.glb', skin: 'adventurer.png', scale: 22,
      palette: { torso: '#dc2626', pants: '#1d4ed8', accent: '#facc15', mustache: '#3f1d0b', overalls: '#1e40af' }
    },
    archetypes: { q: 'hook', w: 'aoe', e: 'dmg_buff', d: 'burn_mp', r: 'aoe_ult' },
    skills: ['Q: Выстрел вантузом', 'W: Прорыв трубы', 'E: Разводной ключ', 'D: Засор маны', 'R: Аварийный сброс']
  },
  {
    id: 'tractor', attr: 'str', icon: '🚜', name: 'Трактор «Беларус»', role: 'Осадный танк',
    bio: 'Тяжёлая сельхозтехника. Не чувствует замедлений и сносит вражеские вышки ковшом.',
    stats: { hp: 740, mp: 220, dmg: 65, armor: 6, speed: 160, range: 85 },
    visual: {
      model: 'character-large.glb', skin: 'criminal-masculine.png', scale: 23,
      palette: { torso: '#0284c7', pants: '#1e293b', accent: '#facc15' }
    },
    archetypes: { q: 'blink', w: 'rot', e: 'dash', d: 'knockback', r: 'aoe_ult' },
    skills: ['Q: Ковш в землю', 'W: Чёрный дым', 'E: Полный привод', 'D: Клаксон', 'R: Вспахать линию']
  },

  // --- 🟢 ЛОВКОСТЬ (7) ---
  {
    id: 'slingshot', attr: 'agi', icon: '🪃', name: 'Охотник с Рогаткой', role: 'Дальний бой / Керри',
    bio: 'Ветеран двора с тугой рогаткой. Стреляет стальными подшипниками через полкарты.',
    stats: { hp: 520, mp: 260, dmg: 68, armor: 2, speed: 165, range: 225 },
    visual: {
      model: 'character-small.glb', skin: 'skater-masculine.png', scale: 20,
      palette: { torso: '#3f6212', pants: '#365314', accent: '#ef4444' }
    },
    archetypes: { q: 'aoe', w: 'dash', e: 'dmg_buff', d: 'knockback', r: 'snipe' },
    skills: ['Q: Горсть щебня', 'W: Каштан в лоб', 'E: Тугая резинка', 'D: Дымовуха', 'R: Стальной шарик']
  },
  {
    id: 'courier', attr: 'agi', icon: '🎒', name: 'Курьер Яндекс.Еды', role: 'Гипер-мобильный убийца',
    bio: 'Доставляет горячие заказы и смертельный урон за 15 минут в любую точку карты.',
    stats: { hp: 560, mp: 250, dmg: 63, armor: 3, speed: 190, range: 85 },
    visual: {
      model: 'character-medium.glb', skin: 'skater-masculine.png', scale: 20,
      palette: { torso: '#facc15', pants: '#18181b', accent: '#18181b', stripe: '#000000' }
    },
    archetypes: { q: 'blink', w: 'dash', e: 'gold_bonus', d: 'dmg_buff', r: 'aoe_ult' },
    skills: ['Q: Бросок термосумкой', 'W: Электровелосипед', 'E: Чаевые', 'D: Горячий заказ', 'R: Доставка за 15 мин']
  },
  {
    id: 'pigeon', attr: 'agi', icon: '🕊️', name: 'Голубь-Валера', role: 'Летающий стрелок',
    bio: 'Авторитет городской площади. Бомбардирует врагов сверху и вызывает стаю на подмогу.',
    stats: { hp: 510, mp: 270, dmg: 61, armor: 3, speed: 185, range: 210 },
    visual: {
      model: 'animal-parrot.glb', skin: 'adventurer.png', scale: 26, isAnimal: true
    },
    archetypes: { q: 'aoe', w: 'dash', e: 'dash', d: 'pulse', r: 'snipe' },
    skills: ['Q: Бомбардировка', 'W: Громкий курлык', 'E: Крылья ветра', 'D: Клевок в темя', 'R: Стая с площади']
  },
  {
    id: 'cat', attr: 'agi', icon: '🐈', name: 'Кот-Тыгыдык', role: 'Ночной хищник',
    bio: 'Просыпается ровно в 3 часа ночи, чтобы устроить тыгыдык по вражеским саппортам.',
    stats: { hp: 530, mp: 240, dmg: 64, armor: 3, speed: 185, range: 80 },
    visual: {
      model: 'animal-cat.glb', skin: 'criminal-masculine.png', scale: 26, isAnimal: true
    },
    archetypes: { q: 'blink', w: 'dash', e: 'heal', d: 'blink', r: 'bite' },
    skills: ['Q: Царапки', 'W: Ночной тыгыдык', 'E: 9 жизней', 'D: Прыжок на штору', 'R: Лазерная указка']
  },
  {
    id: 'scooter', attr: 'agi', icon: '🛴', name: 'Школьник на Самокате', role: 'Кайт-стрелок',
    bio: 'Бесшумный гонщик тротуаров. Накапливает урон от скорости и исчезает в дрифте.',
    stats: { hp: 500, mp: 260, dmg: 62, armor: 2, speed: 190, range: 200 },
    visual: {
      model: 'character-small.glb', skin: 'skater-masculine.png', scale: 19,
      palette: { torso: '#0ea5e9', pants: '#1e293b', accent: '#22d3ee', stripe: '#facc15' }
    },
    archetypes: { q: 'blink', w: 'dash', e: 'dmg_buff', d: 'blink', r: 'aoe_ult' },
    skills: ['Q: Трюк рулём', 'W: Дрифт', 'E: Без тормозов', 'D: Банни-хоп', 'R: Влететь в толпу']
  },
  {
    id: 'granny', attr: 'agi', icon: '🛒', name: 'Бабка с Тележкой', role: 'Пробивной керри',
    bio: 'Пробивает любую оборону железной тележкой, особенно во время утренней распродажи.',
    stats: { hp: 590, mp: 230, dmg: 65, armor: 4, speed: 170, range: 85 },
    visual: {
      model: 'character-feminine.glb', skin: 'skater-feminine.png', scale: 22,
      palette: { torso: '#7c2d12', pants: '#451a03', accent: '#fb923c', glasses: '#fef08a' }
    },
    archetypes: { q: 'blink', w: 'shield', e: 'shield_buff', d: 'pulse', r: 'aoe_ult' },
    skills: ['Q: Наезд на ногу', 'W: Распродажа', 'E: Железная тележка', 'D: Мешок картошки', 'R: Очередь в поликлинику']
  },
  {
    id: 'pigeon_ninja', attr: 'agi', icon: '🥷', name: 'Ниндзя-Дачник', role: 'Скрытный убийца',
    bio: 'Скрытный мастер грядок. Маскируется в кустах и наносит критический удар лопатой.',
    stats: { hp: 540, mp: 250, dmg: 66, armor: 3, speed: 180, range: 85 },
    visual: {
      model: 'character-small.glb', skin: 'criminal-masculine.png', scale: 20,
      palette: { torso: '#0f172a', pants: '#14532d', accent: '#4ade80', mask: '#090d16' }
    },
    archetypes: { q: 'blink', w: 'shield', e: 'dash', d: 'pulse', r: 'aoe_ult' },
    skills: ['Q: Бросок тяпкой', 'W: Прыжок через забор', 'E: Камуфляж в кустах', 'D: Отравленный кабачок', 'R: Удар лопатой']
  },

  // --- 🔵 ИНТЕЛЛЕКТ (7) ---
  {
    id: 'cyberded', attr: 'int', icon: '🕹️', name: 'Дед-Киберспортсмен', role: 'Антимаг / Прокастер',
    bio: 'Прошёл первую Доту ещё в компьютерном клубе 2005 года. Взламывает ману соперников DDoS-атаками.',
    stats: { hp: 540, mp: 360, dmg: 56, armor: 3, speed: 180, range: 190 },
    visual: {
      model: 'character-medium.glb', skin: 'cyborg-feminine.png', scale: 20,
      palette: { torso: '#1e1b4b', pants: '#0f172a', accent: '#22d3ee', mustache: '#e2e8f0', visor: '#38bdf8' }
    },
    archetypes: { q: 'blink', w: 'shield', e: 'shield_buff', d: 'dash', r: 'aoe_ult' },
    skills: ['Q: DDoS-атака', 'W: Телепорт по кабелю', 'E: Античит-бан', 'D: Разгон процессора', 'R: Синий экран']
  },
  {
    id: 'alchemist', attr: 'int', icon: '🧪', name: 'Профессор Кислых Щей', role: 'Алхимик / Зональный маг',
    bio: 'Варит секретный бульон в колбах, разъедающий броню и подрывающий врагов по таймеру.',
    stats: { hp: 510, mp: 390, dmg: 54, armor: 2, speed: 165, range: 215 },
    visual: {
      model: 'character-medium.glb', skin: 'adventurer.png', scale: 20,
      palette: { torso: '#f8fafc', pants: '#334155', accent: '#4ade80', beard: '#e2e8f0', glasses: '#4ade80' }
    },
    archetypes: { q: 'aoe', w: 'rot', e: 'dmg_buff', d: 'mana_restore', r: 'aoe_ult' },
    skills: ['Q: Колба со щами', 'W: Брожение', 'E: Секретный ингредиент', 'D: Глоток рассола', 'R: Химическая реакция']
  },
  {
    id: 'tarot', attr: 'int', icon: '🔮', name: 'Гадалка на Таро', role: 'Прорицатель / Дебаффер',
    bio: 'Видит поражение врага в картах ещё до начала драки и возвращает ему его же урон.',
    stats: { hp: 490, mp: 400, dmg: 53, armor: 2, speed: 165, range: 220 },
    visual: {
      model: 'character-feminine.glb', skin: 'skater-feminine.png', scale: 22,
      palette: { torso: '#581c87', pants: '#3b0764', accent: '#c084fc', stripe: '#facc15' }
    },
    archetypes: { q: 'aoe', w: 'shield', e: 'pulse', d: 'hook', r: 'snipe' },
    skills: ['Q: Порча на понос', 'W: Сглаз', 'E: Магический шар', 'D: Приворот', 'R: Карта Смерти']
  },
  {
    id: 'sysadmin', attr: 'int', icon: '🪘', name: 'Сисадмин с Бубном', role: 'Саппорт / Баффер',
    bio: 'Лечит союзников ударом в шаманский бубен и перезагружает роутер прямо в лицо врагу.',
    stats: { hp: 520, mp: 380, dmg: 52, armor: 3, speed: 170, range: 210 },
    visual: {
      model: 'character-medium.glb', skin: 'criminal-masculine.png', scale: 20,
      palette: { torso: '#991b1b', pants: '#1e3a8a', accent: '#22c55e', beard: '#451a03', glasses: '#e2e8f0' }
    },
    archetypes: { q: 'aoe', w: 'shield', e: 'shield_buff', d: 'heal_mp', r: 'aoe_ult' },
    skills: ['Q: Удар в бубен', 'W: Перезагрузка роутера', 'E: Антивирус', 'D: Откат системы', 'R: Сбой матрицы']
  },
  {
    id: 'microwave', attr: 'int', icon: '📻', name: 'Микроволновка-Мутант', role: 'Бёрст-маг',
    bio: 'Разогревает тарелку снаружи и взрывает врагов изнутри мощным микроволновым лучом.',
    stats: { hp: 500, mp: 370, dmg: 57, armor: 3, speed: 160, range: 215 },
    visual: {
      model: 'character-large.glb', skin: 'cyborg-feminine.png', scale: 22,
      palette: { torso: '#cbd5e1', pants: '#334155', accent: '#f97316' }
    },
    archetypes: { q: 'aoe', w: 'rot', e: 'pulse', d: 'dmg_buff', r: 'snipe' },
    skills: ['Q: Взрыв яйца', 'W: Режим разморозки', 'E: Фольга внутри', 'D: Таймер +30 сек', 'R: Дзинь! (Луч)']
  },
  {
    id: 'philosopher', attr: 'int', icon: '🍷', name: 'Бомж-Философ', role: 'Контроль / Иллюзии',
    bio: 'Постиг дзен у подъезда. Вводит врагов в ступор вопросами о смысле бытия.',
    stats: { hp: 530, mp: 360, dmg: 54, armor: 2, speed: 165, range: 205 },
    visual: {
      model: 'character-large.glb', skin: 'adventurer.png', scale: 22,
      palette: { torso: '#57534e', pants: '#292524', accent: '#a855f7', beard: '#78716c' }
    },
    archetypes: { q: 'aoe', w: 'shield', e: 'heal_mp', d: 'shield_buff', r: 'aoe_ult' },
    skills: ['Q: Кризис смысла', 'W: Эликсир смелости', 'E: Мудрость улиц', 'D: Картонная коробка', 'R: Спор у подъезда']
  },
  {
    id: 'dj_raccoon', attr: 'int', icon: '🦝', name: 'Диджей-Енот', role: 'Аура-маг / Контроль',
    bio: 'Задаёт ритм сражения басс-бустом и заставляет всю вражескую команду танцевать на рейве.',
    stats: { hp: 510, mp: 390, dmg: 55, armor: 2, speed: 175, range: 210 },
    visual: {
      model: 'character-small.glb', skin: 'skater-masculine.png', scale: 20,
      palette: { torso: '#312e81', pants: '#1e293b', accent: '#ec4899', mask: '#18181b' }
    },
    archetypes: { q: 'aoe', w: 'dash', e: 'dash', d: 'heal', r: 'aoe_ult' },
    skills: ['Q: Басс-буст', 'W: Скретч пластинки', 'E: Ритм ночи', 'D: Смена трека', 'R: Рейв-вечеринка']
  }
];

export function getHeroById(id) {
  return HEROES.find(h => h.id === id) || HEROES[0];
}
