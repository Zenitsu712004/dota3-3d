import { RUNE_SPOTS } from '../core/config.js';
import { state, hero, entities } from '../core/state.js';
import { dist } from './movement.js';
import { spawnParticles, spawn3DEffect, showFloatingAlert } from './combat.js';
import { recalcHeroStats } from './shop.js';

export const RUNE_TYPES = {
  bounty:  { type: 'bounty',  name: 'Руна Богатства',    color: '#f59e0b' },
  dd:      { type: 'dd',      name: 'Двойной Урон (DD)', color: '#3b82f6', duration: 30, dmgMult: 2.0 },
  haste:   { type: 'haste',   name: 'Ускорение (Haste)', color: '#ef4444', duration: 25, speed: 220 },
  arcane:  { type: 'arcane',  name: 'Волшебство',        color: '#a855f7', duration: 30, cdRed: 0.35, mpRegen: 15 },
  regen:   { type: 'regen',   name: 'Регенерация',       color: '#22c55e', duration: 20, hpRegen: 65, mpRegen: 45 },
  shield:  { type: 'shield',  name: 'Руна Щита',         color: '#eab308', duration: 40, shieldPct: 0.5 },
  frenzy:  { type: 'frenzy',  name: 'Ярость Берсерка',   color: '#f97316', duration: 25, atkSpeed: 85, lifesteal: 0.25 },
  phantom: { type: 'phantom', name: 'Призрачный Шаг',    color: '#06b6d4', duration: 25, speed: 95, armor: 10 }
};

const POWER_POOL = ['dd', 'haste', 'arcane', 'regen', 'shield', 'frenzy', 'phantom'];

export function spawnRunesByKind(kind) {
  RUNE_SPOTS.filter(s => s.kind === kind).forEach(spot => {
    entities.runes = entities.runes.filter(r => r.spotId !== spot.id);

    const def = kind === 'bounty'
      ? RUNE_TYPES.bounty
      : RUNE_TYPES[POWER_POOL[Math.floor(Math.random() * POWER_POOL.length)]];

    entities.runes.push({
      spotId: spot.id,
      type: def.type,
      name: def.name,
      color: def.color,
      x: spot.x,
      y: spot.y
    });
  });
}

export function updateRunes(dt) {
  state.bountyRuneTimer -= dt;
  if (state.bountyRuneTimer <= 0) {
    spawnRunesByKind('bounty');
    state.bountyRuneTimer = 180;
    if (state.time > 5) {
      showFloatingAlert(hero.x, hero.y - 35, 'На карте появились Руны Богатства!');
    }
  }

  state.powerRuneTimer -= dt;
  if (state.powerRuneTimer <= 0) {
    spawnRunesByKind('power');
    state.powerRuneTimer = 120;
    showFloatingAlert(hero.x, hero.y - 35, 'В реке появились Руны Усиления!');
  }

  if (hero.deadTimer > 0) return;

  for (let i = entities.runes.length - 1; i >= 0; i--) {
    const r = entities.runes[i];
    if (dist(hero, r) <= 58) {
      activateRune(r);
      entities.runes.splice(i, 1);
    }
  }
}

function activateRune(rune) {
  const def = RUNE_TYPES[rune.type];
  spawnParticles(rune.x, rune.y, rune.color, 18);
  spawn3DEffect('ring', hero.x, hero.y, rune.color, 95, 0.7);

  if (rune.type === 'bounty') {
    const goldBonus = 120 + Math.floor(state.time / 60) * 18;
    state.gold += goldBonus;
    showFloatingAlert(hero.x, hero.y - 28, `РУНА БОГАТСТВА: +${goldBonus} 💰`);
    return;
  }

  hero.buffs = hero.buffs.filter(b => b.id !== `rune_${rune.type}`);
  hero.buffs.push({
    id: `rune_${rune.type}`,
    hpRegen: def.hpRegen || 0,
    mpRegen: def.mpRegen || 0,
    speed: def.speed || 0,
    armor: def.armor || 0,
    atkSpeed: def.atkSpeed || 0,
    dmgMult: def.dmgMult || 1,
    lifesteal: def.lifesteal || 0,
    cdRed: def.cdRed || 0,
    timer: def.duration
  });

  if (def.shieldPct) {
    hero.shieldHp = Math.round(hero.maxHp * def.shieldPct);
  }

  recalcHeroStats();
  showFloatingAlert(hero.x, hero.y - 28, `РУНА: ${rune.name.toUpperCase()}!`);
}
