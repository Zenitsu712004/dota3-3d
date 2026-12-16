const iconCache = new Map();

const ARCHETYPE_INFO = {
  hook:         { cost: 50, cd: 5,  desc: 'Выпускает крюк/снаряд, притягивающий врага к герою и наносящий 180 урона.' },
  blink:        { cost: 50, cd: 5,  desc: 'Мгновенная телепортация в указанную точку (до 320 ед.).' },
  aoe:          { cost: 50, cd: 5,  desc: 'Обстрел/взрыв по области (радиус 180), наносящий 150 урона врагам.' },
  rot:          { cost: 45, cd: 7,  desc: 'Токсичная аура вокруг героя на 4 сек (65 урона/сек в радиусе 105).' },
  dash:         { cost: 45, cd: 7,  desc: 'Рывок: +80–95 к скорости передвижения на 3–3.5 сек.' },
  shield:       { cost: 45, cd: 7,  desc: 'Энергетический щит: +140 HP и 115 урона всем врагам в радиусе 140.' },
  heal:         { cost: 50, cd: 8,  desc: 'Мгновенно восстанавливает +150 здоровья.' },
  heal_mp:      { cost: 50, cd: 8,  desc: 'Восстанавливает +110 HP и +110 MP.' },
  shield_buff:  { cost: 50, cd: 8,  desc: 'Накладывает прочный щит (+180 HP).' },
  dmg_buff:     { cost: 50, cd: 8,  desc: 'Усиливает атаки героя (+25 к урону на 5 сек).' },
  gold_bonus:   { cost: 50, cd: 8,  desc: 'Бонус экономики: мгновенно приносит +85 золота.' },
  pulse:        { cost: 50, cd: 8,  desc: 'Мощная волна энергии (125–145 урона в радиусе 150–160).' },
  knockback:    { cost: 50, cd: 10, desc: 'Отталкивает врагов в радиусе 170 и наносит 130 урона.' },
  mana_restore: { cost: 50, cd: 10, desc: 'Мгновенно восстанавливает +160 маны.' },
  cleanse:      { cost: 50, cd: 10, desc: 'Очищение: +100 HP и +60 скорости на 2.5 сек.' },
  burn_mp:      { cost: 50, cd: 10, desc: 'Выжигает 140 маны и наносит 110 урона врагам в радиусе 170.' },
  bite:         { cost: 100, cd: 14, desc: 'УЛЬТИМЕЙТ: сокрушительный укус (280 урона и +260 HP герою).' },
  snipe:        { cost: 100, cd: 14, desc: 'УЛЬТИМЕЙТ: дальнобойный выстрел на 450 урона (дальность 460).' },
  aoe_ult:      { cost: 100, cd: 14, desc: 'УЛЬТИМЕЙТ: удар с небес (360 урона по цели и 260 по области).' }
};

function getBgPalette(heroData, slotKey) {
  const attrColors = {
    str: ['#450a0a', '#991b1b', '#f97316'],
    agi: ['#052e16', '#166534', '#22d3ee'],
    int: ['#1e1b4b', '#4338ca', '#c084fc']
  }[heroData.attr] || ['#0f172a', '#334155', '#facc15'];

  const shift = { q: 0, w: 1, e: 2, d: 3, r: 4 }[slotKey] || 0;
  const accent = heroData.visual?.palette?.accent || attrColors[2];
  return {
    dark: attrColors[0],
    mid: attrColors[1],
    glow: shift === 4 ? '#facc15' : accent
  };
}

function getSvgGlyph(archetype, heroId, glow) {
  switch (archetype) {
    case 'hook':
      if (heroId === 'plumber') {
        return `<path d="M18 46 L38 26" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/><path d="M32 18 Q44 12 48 24 Q52 34 38 34 Z" fill="#ef4444" stroke="#fff" stroke-width="2"/>`;
      }
      if (heroId === 'tarot') {
        return `<path d="M32 48 C18 38 14 26 22 19 C28 14 32 20 32 22 C32 20 36 14 42 19 C50 26 46 38 32 48 Z" fill="#c084fc" stroke="#fff" stroke-width="2"/><path d="M12 50 Q22 44 28 38" stroke="${glow}" stroke-width="3" fill="none" stroke-dasharray="4 3"/>`;
      }
      return `<path d="M16 48 Q24 38 34 30" stroke="#facc15" stroke-width="4" stroke-dasharray="6 3" fill="none"/><path d="M32 32 C38 16 50 18 48 30 C46 36 40 36 39 31" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round" fill="none"/><polygon points="40,16 48,14 45,22" fill="#f87171"/>`;
    case 'blink':
      return `<circle cx="32" cy="32" r="18" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="8 4"/><circle cx="32" cy="32" r="10" fill="none" stroke="#c084fc" stroke-width="3"/><path d="M22 42 L42 22 M34 22 H42 V30" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    case 'aoe':
      return `<circle cx="32" cy="36" r="16" fill="none" stroke="#f97316" stroke-width="3" stroke-dasharray="6 3"/><path d="M22 14 L28 28 M34 10 L34 26 M44 16 L38 30" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/><circle cx="28" cy="34" r="4" fill="#ef4444"/><circle cx="38" cy="38" r="4.5" fill="#fbbf24"/><circle cx="31" cy="43" r="3.5" fill="#ef4444"/>`;
    case 'rot':
      return `<circle cx="26" cy="34" r="11" fill="#84cc16" opacity="0.85"/><circle cx="38" cy="32" r="10" fill="#4ade80" opacity="0.85"/><circle cx="32" cy="24" r="9" fill="#bef264" opacity="0.9"/><circle cx="22" cy="18" r="3" fill="#d9f99d"/><circle cx="42" cy="16" r="2.5" fill="#d9f99d"/><path d="M24 34 Q32 42 40 34" stroke="#1a2e05" stroke-width="2.5" fill="none"/>`;
    case 'dash':
      return `<path d="M12 24 H34 M10 32 H38 M14 40 H32" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/><path d="M30 16 L50 32 L30 48 L36 32 Z" fill="${glow}" stroke="#fff" stroke-width="2"/>`;
    case 'shield':
      return `<path d="M32 12 L48 19 V33 C48 44 39 51 32 54 C25 51 16 44 16 33 V19 Z" fill="#a855f7" fill-opacity="0.75" stroke="#e9d5ff" stroke-width="3"/><path d="M32 18 V48 M22 29 H42" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'heal':
      return `<rect x="26" y="14" width="12" height="36" rx="3" fill="#4ade80" stroke="#fff" stroke-width="2"/><rect x="14" y="26" width="36" height="12" rx="3" fill="#4ade80" stroke="#fff" stroke-width="2"/><circle cx="18" cy="18" r="2.5" fill="#bbf7d0"/><circle cx="46" cy="46" r="2.5" fill="#bbf7d0"/>`;
    case 'heal_mp':
    case 'mana_restore':
      return `<path d="M26 14 H38 V22 L47 38 C49 43 45 49 39 49 H25 C19 49 15 43 17 38 L26 22 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="2.5"/><path d="M21 38 Q32 34 43 38 C44 43 41 46 38 46 H26 C23 46 20 43 21 38 Z" fill="#38bdf8"/><circle cx="32" cy="30" r="2.5" fill="#fff"/>`;
    case 'shield_buff':
      return `<path d="M32 12 L49 20 V33 C49 44 40 51 32 54 C24 51 15 44 15 33 V20 Z" fill="#ca8a04" stroke="#fef08a" stroke-width="3"/><circle cx="32" cy="32" r="7" fill="#fef08a"/>`;
    case 'dmg_buff':
      return `<path d="M18 46 L46 18 M40 16 L48 16 L48 24" stroke="#fb923c" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M46 46 L18 18 M24 16 L16 16 L16 24" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round" fill="none"/><polygon points="32,22 36,30 44,32 36,34 32,42 28,34 20,32 28,30" fill="#fde047"/>`;
    case 'gold_bonus':
      return `<circle cx="28" cy="36" r="12" fill="#eab308" stroke="#fef08a" stroke-width="2.5"/><circle cx="38" cy="28" r="11" fill="#facc15" stroke="#fff" stroke-width="2.5"/><text x="38" y="33" font-size="14" font-weight="bold" text-anchor="middle" fill="#713f12">$</text>`;
    case 'pulse':
      return `<circle cx="32" cy="32" r="20" fill="none" stroke="#60a5fa" stroke-width="3" stroke-dasharray="7 4"/><circle cx="32" cy="32" r="13" fill="none" stroke="#93c5fd" stroke-width="3"/><circle cx="32" cy="32" r="6" fill="#fff"/>`;
    case 'knockback':
      return `<circle cx="32" cy="32" r="9" fill="#f59e0b" stroke="#fff" stroke-width="2"/><path d="M32 10 V18 M32 46 V54 M10 32 H18 M46 32 H54 M16 16 L22 22 M48 48 L42 42 M48 16 L42 22 M16 48 L22 42" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'cleanse':
      return `<polygon points="32,10 37,25 52,25 40,34 45,49 32,40 19,49 24,34 12,25 27,25" fill="#67e8f9" stroke="#fff" stroke-width="2"/>`;
    case 'burn_mp':
      return `<polygon points="34,12 20,34 31,34 27,52 44,28 33,28" fill="#38bdf8" stroke="#fff" stroke-width="2"/><circle cx="46" cy="44" r="6" fill="none" stroke="#f87171" stroke-width="2.5"/><line x1="42" y1="40" x2="50" y2="48" stroke="#f87171" stroke-width="2.5"/>`;
    case 'bite':
      return `<path d="M14 26 Q32 14 50 26 L44 30 L39 22 L32 30 L25 22 L20 30 Z" fill="#fef2f2" stroke="#ef4444" stroke-width="2"/><path d="M14 40 Q32 52 50 40 L44 36 L39 44 L32 36 L25 44 L20 36 Z" fill="#fef2f2" stroke="#ef4444" stroke-width="2"/>`;
    case 'snipe':
      return `<circle cx="32" cy="32" r="18" fill="none" stroke="#ef4444" stroke-width="3"/><circle cx="32" cy="32" r="8" fill="none" stroke="#fca5a5" stroke-width="2"/><path d="M32 9 V22 M32 42 V55 M9 32 H22 M42 32 H55" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="32" r="3" fill="#ef4444"/>`;
    case 'aoe_ult':
    default:
      return `<polygon points="32,8 38,24 54,24 41,34 46,50 32,40 18,50 23,34 10,24 26,24" fill="#ef4444" stroke="#fde047" stroke-width="2.5"/><circle cx="32" cy="32" r="7" fill="#fff"/>`;
  }
}

export function getSkillIconUrl(heroData, slotKey) {
  const key = `${heroData.id}:${slotKey}`;
  if (iconCache.has(key)) return iconCache.get(key);

  const arch = heroData.archetypes?.[slotKey] || 'pulse';
  const pal = getBgPalette(heroData, slotKey);
  const glyph = getSvgGlyph(arch, heroData.id, pal.glow);
  const borderCol = slotKey === 'r' ? '#f59e0b' : pal.glow;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs>
      <radialGradient id="g" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stop-color="${pal.mid}"/>
        <stop offset="100%" stop-color="${pal.dark}"/>
      </radialGradient>
    </defs>
    <rect width="64" height="64" rx="10" fill="url(#g)"/>
    <circle cx="32" cy="32" r="24" fill="${pal.glow}" fill-opacity="0.14"/>
    ${glyph}
    <rect x="2" y="2" width="60" height="60" rx="8" fill="none" stroke="${borderCol}" stroke-opacity="0.7" stroke-width="2.5"/>
  </svg>`;

  const url = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  iconCache.set(key, url);
  return url;
}

export function getSkillMeta(heroData, slotKey) {
  const idx = { q: 0, w: 1, e: 2, d: 3, r: 4 }[slotKey] ?? 0;
  const arch = heroData.archetypes?.[slotKey] || 'pulse';
  const base = ARCHETYPE_INFO[arch] || ARCHETYPE_INFO.pulse;
  const rawName = heroData.skills?.[idx] || `${slotKey.toUpperCase()}: Способность`;
  return {
    name: rawName,
    archetype: arch,
    cost: base.cost,
    cd: base.cd,
    desc: base.desc,
    iconUrl: getSkillIconUrl(heroData, slotKey)
  };
}
