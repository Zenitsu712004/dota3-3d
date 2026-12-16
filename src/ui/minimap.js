import { WORLD, CAM_PAD, HG_ZONES, LANES, JUNGLE_CAMPS, BOSS_PIT } from '../core/config.js';
import { state, hero, boss, buildings, entities } from '../core/state.js';
import { clamp, isVisibleToTeam, getUnitVisionRadius } from '../systems/movement.js';
import { actionMove } from '../core/actions.js';

const mini = document.getElementById('minimap');
const mctx = mini ? mini.getContext('2d') : null;
const miniFog = document.createElement('canvas');
miniFog.width = 128;
miniFog.height = 128;
const mfctx = miniFog.getContext('2d');
let isMinimapDragging = false;

export function initMinimap() {
  if (!mini) return;

  mini.addEventListener('contextmenu', e => e.preventDefault());

  mini.addEventListener('mousedown', e => {
    if (e.button === 0) {
      isMinimapDragging = true;
      moveCameraFromMinimap(e);
    } else if (e.button === 2 && !state.over && hero.deadTimer <= 0) {
      const rect = mini.getBoundingClientRect();
      const tx = clamp(((e.clientX - rect.left) / rect.width) * WORLD, 40, WORLD - 40);
      const ty = clamp(((e.clientY - rect.top) / rect.height) * WORLD, 40, WORLD - 40);
      actionMove(tx, ty, { append: e.shiftKey });
    }
  });

  window.addEventListener('mousemove', e => {
    if (isMinimapDragging) moveCameraFromMinimap(e);
  });

  window.addEventListener('mouseup', () => {
    isMinimapDragging = false;
  });
}

function moveCameraFromMinimap(e) {
  if (!mini) return;
  const rect = mini.getBoundingClientRect();
  const worldX = clamp(((e.clientX - rect.left) / rect.width) * WORLD, 0, WORLD);
  const worldY = clamp(((e.clientY - rect.top) / rect.height) * WORLD, 0, WORLD);
  state.camX = clamp(worldX - window.innerWidth / 2, -CAM_PAD, WORLD - window.innerWidth + CAM_PAD);
  state.camY = clamp(worldY - window.innerHeight / 2, -CAM_PAD, WORLD - window.innerHeight + CAM_PAD);
}

export function drawMinimap() {
  if (!mini || !mctx) return;

  const MW = mini.width;
  const MH = mini.height;
  const s = MW / WORLD;
  const myTeam = hero.team || 'radiant';
  mctx.clearRect(0, 0, MW, MH);

  mctx.fillStyle = '#1f3a29';
  mctx.fillRect(0, HG_ZONES.radiant.y1 * s, HG_ZONES.radiant.x2 * s, (WORLD - HG_ZONES.radiant.y1) * s);
  mctx.fillStyle = '#3a1f24';
  mctx.fillRect(HG_ZONES.dire.x1 * s, 0, (WORLD - HG_ZONES.dire.x1) * s, HG_ZONES.dire.y2 * s);

  mctx.strokeStyle = '#1d4ed8';
  mctx.lineWidth = 8;
  mctx.beginPath();
  mctx.moveTo(675 * s, 0);
  mctx.lineTo(3825 * s, MH);
  mctx.stroke();

  mctx.strokeStyle = '#57534e';
  mctx.lineWidth = 6;
  Object.values(LANES).forEach(pts => {
    mctx.beginPath();
    mctx.moveTo(pts[0].x * s, pts[0].y * s);
    pts.slice(1).forEach(p => mctx.lineTo(p.x * s, p.y * s));
    mctx.stroke();
  });

  JUNGLE_CAMPS.forEach(camp => {
    const alive = entities.neutrals.some(n => n.campId === camp.id && n.hp > 0);
    if (!alive) return;
    mctx.fillStyle = camp.tier === 'ancient' ? '#c084fc' : (camp.tier === 'hard' ? '#ef4444' : '#facc15');
    mctx.beginPath();
    mctx.arc(camp.x * s, camp.y * s, 2.5, 0, Math.PI * 2);
    mctx.fill();
  });

  // Логово Царя-Пельменя
  mctx.strokeStyle = '#f59e0b';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(BOSS_PIT.x * s, BOSS_PIT.y * s, BOSS_PIT.r * s, 0, Math.PI * 2);
  mctx.stroke();
  if (boss.alive) {
    mctx.fillStyle = '#fde047';
    mctx.beginPath();
    mctx.arc(BOSS_PIT.x * s, BOSS_PIT.y * s, 4, 0, Math.PI * 2);
    mctx.fill();
  }

  // Руны на карте
  entities.runes.forEach(r => {
    if (!isVisibleToTeam(myTeam, r.x, r.y)) return;
    mctx.fillStyle = r.color || '#38bdf8';
    mctx.beginPath();
    mctx.arc(r.x * s, r.y * s, 3, 0, Math.PI * 2);
    mctx.fill();
  });

  buildings.forEach(b => {
    if (b.hp <= 0) return;
    mctx.fillStyle = b.team === 'radiant' ? '#22c55e' : '#ef4444';
    mctx.beginPath();
    mctx.arc(b.x * s, b.y * s, b.type === 'ancient' ? 5 : 3.2, 0, Math.PI * 2);
    mctx.fill();
  });

  entities.creeps.forEach(c => {
    if (c.team !== myTeam && !isVisibleToTeam(myTeam, c.x, c.y)) return;
    mctx.fillStyle = c.team === 'radiant' ? '#86efac' : '#fca5a5';
    mctx.fillRect(c.x * s - 1, c.y * s - 1, 2, 2);
  });

  const heroesList = state.heroes && state.heroes.length > 0 ? state.heroes : [hero];
  heroesList.forEach(h => {
    if (h.deadTimer > 0) return;
    const isAlly = h.team === myTeam;
    if (!isAlly && !isVisibleToTeam(myTeam, h.x, h.y)) return;

    const isLocal = h.id === state.myHeroId;
    mctx.fillStyle = isLocal ? '#38bdf8' : (h.team === 'radiant' ? '#22c55e' : '#ef4444');
    mctx.beginPath();
    mctx.arc(h.x * s, h.y * s, isLocal ? 5 : 4.2, 0, Math.PI * 2);
    mctx.fill();
    if (isLocal) {
      mctx.strokeStyle = '#ffffff';
      mctx.lineWidth = 1.5;
      mctx.stroke();
    }
  });

  mctx.strokeStyle = '#facc15';
    // Отрисовка тумана войны на миникарте
  const fs = miniFog.width / WORLD;
  mfctx.globalCompositeOperation = 'source-over';
  mfctx.clearRect(0, 0, miniFog.width, miniFog.height);
  mfctx.fillStyle = 'rgba(2, 6, 14, 0.72)';
  mfctx.fillRect(0, 0, miniFog.width, miniFog.height);
  mfctx.globalCompositeOperation = 'destination-out';

  const punchMiniVision = (wx, wy, wr) => {
    mfctx.beginPath();
    mfctx.arc(wx * fs, wy * fs, wr * fs, 0, Math.PI * 2);
    mfctx.fill();
  };

  heroesList.forEach(h => {
    if (h.team === myTeam && h.deadTimer <= 0) punchMiniVision(h.x, h.y, getUnitVisionRadius(h));
  });
  buildings.forEach(b => {
    if (b.team === myTeam && b.hp > 0) punchMiniVision(b.x, b.y, 560);
  });
  entities.creeps.forEach(c => {
    if (c.team === myTeam && c.hp > 0) punchMiniVision(c.x, c.y, 380);
  });
  mfctx.globalCompositeOperation = 'source-over';
  mctx.drawImage(miniFog, 0, 0, MW, MH);

  mctx.lineWidth = 1.5;
  mctx.strokeRect(
    clamp(state.camX, 0, WORLD) * s,
    clamp(state.camY, 0, WORLD) * s,
    Math.min(WORLD, window.innerWidth) * s,
    Math.min(WORLD, window.innerHeight) * s
  );
}
