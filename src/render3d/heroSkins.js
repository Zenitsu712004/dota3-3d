const skinCache = new Map();
const baseImageCache = new Map();

function loadBaseImage(skinFile) {
  if (baseImageCache.has(skinFile)) return baseImageCache.get(skinFile);
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = 'assets/Skins/' + skinFile;
  });
  baseImageCache.set(skinFile, promise);
  return promise;
}

function paintCustomSkin(ctx, baseImg, heroData) {
  const pal = heroData.visual.palette || {};
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.drawImage(baseImg, 0, 0, 1024, 1024);

  // Перекрашиваем торс (x: 160..483, y: 490..1024) и рукава (x: 639..1024, y: 524..764; x: 92..160, 483..550)
  if (pal.torso) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = pal.torso;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(92, 490, 458, 504);
    ctx.fillRect(639, 524, 385, 240);
    ctx.restore();
  }

  // Перекрашиваем штаны (x: 613..1024, y: 764..955)
  if (pal.pants) {
    ctx.save();
    ctx.fillStyle = pal.pants;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(613, 764, 411, 192);
    ctx.restore();
  }

  // Белый фартук (Пельмень, Зина)
  if (pal.apron) {
    ctx.fillStyle = pal.apron;
    ctx.fillRect(225, 560, 194, 390);
    ctx.strokeStyle = pal.accent || '#94a3b8';
    ctx.lineWidth = 8;
    ctx.strokeRect(225, 560, 194, 390);
  }

  // Комбинезон сантехника
  if (pal.overalls) {
    ctx.fillStyle = pal.overalls;
    ctx.fillRect(210, 620, 224, 380);
    ctx.fillRect(240, 510, 32, 130);
    ctx.fillRect(370, 510, 32, 130);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(256, 635, 14, 0, Math.PI * 2);
    ctx.arc(386, 635, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Фирменные полосы / акценты на груди
  if (pal.stripe) {
    ctx.fillStyle = pal.stripe;
    ctx.fillRect(160, 640, 323, 38);
    ctx.fillRect(160, 720, 323, 22);
  }

  if (pal.accent) {
    ctx.fillStyle = pal.accent;
    ctx.fillRect(260, 860, 124, 36); // Пояс / бляха
  }

  // Усы на лице (UV: центр лица ~322, 245)
  if (pal.mustache) {
    ctx.fillStyle = pal.mustache;
    ctx.beginPath();
    ctx.ellipse(302, 255, 24, 10, -0.15, 0, Math.PI * 2);
    ctx.ellipse(342, 255, 24, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Борода на лице
  if (pal.beard) {
    ctx.fillStyle = pal.beard;
    ctx.beginPath();
    ctx.ellipse(322, 282, 48, 36, 0, 0, Math.PI);
    ctx.fill();
  }

  // Маска ниндзя или енота
  if (pal.mask) {
    ctx.fillStyle = pal.mask;
    ctx.fillRect(250, 200, 144, 42);
    if (heroData.id === 'dj_raccoon') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(287, 220, 9, 0, Math.PI * 2);
      ctx.arc(356, 220, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Очки / кибер-визор
  if (pal.visor) {
    ctx.fillStyle = pal.visor;
    ctx.fillRect(265, 205, 114, 28);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(265, 205, 114, 28);
  } else if (pal.glasses) {
    ctx.strokeStyle = pal.glasses;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(287, 220, 16, 0, Math.PI * 2);
    ctx.arc(356, 220, 16, 0, Math.PI * 2);
    ctx.moveTo(303, 220);
    ctx.lineTo(340, 220);
    ctx.stroke();
  }
}

export function getHeroSkinTexture(heroData) {
  if (!heroData || !heroData.visual) return null;
  if (skinCache.has(heroData.id)) return skinCache.get(heroData.id);

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = heroData.visual.palette?.torso || '#64748b';
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.encoding = THREE.sRGBEncoding;
  skinCache.set(heroData.id, tex);

  loadBaseImage(heroData.visual.skin)
    .then(img => {
      paintCustomSkin(ctx, img, heroData);
      tex.needsUpdate = true;
    })
    .catch(() => {});

  return tex;
}
