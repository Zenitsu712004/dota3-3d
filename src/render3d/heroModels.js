import { getHeroSkinTexture } from './heroSkins.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

function addPart(parent, geo, material, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function attachToBone(model, boneName, propGroup, offset = [0, 0, 0], modelEuler = null) {
  const bone = model.getObjectByName(boneName);
  if (!bone) {
    model.add(propGroup);
    return;
  }

  model.updateMatrixWorld(true);
  const modelQuat = new THREE.Quaternion();
  model.getWorldQuaternion(modelQuat);
  const boneQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(boneQuat);

  // Локальный поворот относительно модели: переводим желаемую ориентацию в пространство кости
  const boneInModel = modelQuat.clone().invert().multiply(boneQuat);
  const targetQuat = new THREE.Quaternion();
  if (modelEuler) {
    targetQuat.setFromEuler(new THREE.Euler(modelEuler[0], modelEuler[1], modelEuler[2]));
  }
  propGroup.quaternion.copy(boneInModel.invert().multiply(targetQuat));
  propGroup.position.set(offset[0], offset[1], offset[2]);
  bone.add(propGroup);
}

// ---------- Индивидуальные 3D-обвесы для всех 21 героев ----------

function buildPelmenProps(model) {
  // Поварской колпак на голове
  const hat = new THREE.Group();
  addPart(hat, new THREE.CylinderGeometry(0.28, 0.25, 0.28, 12), mat(0xffffff), [0, 0.45, 0]);
  addPart(hat, new THREE.SphereGeometry(0.34, 12, 10), mat(0xf8fafc), [0, 0.65, 0]);
  attachToBone(model, 'Head', hat);

  // Гигантская вилка с пельменем в правой руке
  const fork = new THREE.Group();
  addPart(fork, new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), mat(0x94a3b8, { metalness: 0.7 }), [0, 0.45, 0.12], [0.25, 0, 0]);
  addPart(fork, new THREE.BoxGeometry(0.24, 0.04, 0.04), mat(0xcbd5e1, { metalness: 0.8 }), [0, 1.0, 0.26], [0.25, 0, 0]);
  [-0.09, 0, 0.09].forEach(x => {
    addPart(fork, new THREE.CylinderGeometry(0.015, 0.018, 0.24, 6), mat(0xe2e8f0, { metalness: 0.8 }), [x, 1.12, 0.29], [0.25, 0, 0]);
  });
  // Пельмень на зубцах
  addPart(fork, new THREE.SphereGeometry(0.18, 12, 10), mat(0xfef3c7), [0, 1.22, 0.32]);
  addPart(fork, new THREE.TorusGeometry(0.16, 0.04, 6, 12, Math.PI), mat(0xfde68a), [0, 1.24, 0.32], [0, 0, 0]);
  attachToBone(model, 'RightHand', fork, [0, 0.06, 0]);

  // Связка сосисок в левой руке
  const sausages = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    addPart(sausages, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8),
      mat(0xdc2626), [0, -0.1 * i, 0.14 + (i % 2) * 0.05], [0.4, 0, 0.5]);
  }
  attachToBone(model, 'LeftHand', sausages, [0, 0.05, 0]);
}

function buildWelderProps(model) {
  // Сварочная маска с затемнённым стеклом и жёлтым козырьком
  const mask = new THREE.Group();
  addPart(mask, new THREE.BoxGeometry(0.64, 0.62, 0.56), mat(0x1e293b, { metalness: 0.45 }), [0, 0.22, 0.08]);
  addPart(mask, new THREE.BoxGeometry(0.50, 0.20, 0.08), mat(0x020617, { emissive: 0x0ea5e9, emissiveIntensity: 0.35 }), [0, 0.24, 0.36]);
  addPart(mask, new THREE.BoxGeometry(0.66, 0.12, 0.60), mat(0xfacc15), [0, 0.52, 0.10]);
  attachToBone(model, 'Head', mask);

  // Баллон с газом за спиной
  const tank = new THREE.Group();
  addPart(tank, new THREE.CylinderGeometry(0.20, 0.20, 0.85, 12), mat(0x16a34a, { metalness: 0.4 }), [0, -0.05, -0.36]);
  addPart(tank, new THREE.SphereGeometry(0.20, 10, 8), mat(0x16a34a, { metalness: 0.4 }), [0, 0.37, -0.36]);
  addPart(tank, new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), mat(0xfacc15, { metalness: 0.8 }), [0, 0.58, -0.36]);
  attachToBone(model, 'UpperChest', tank);

  // Сварочный держак с горящим синим электродом
  const torch = new THREE.Group();
  addPart(torch, new THREE.CylinderGeometry(0.045, 0.055, 0.42, 8), mat(0xf97316), [0, 0.15, 0.12], [0.9, 0, 0]);
  addPart(torch, new THREE.CylinderGeometry(0.018, 0.018, 0.45, 6), mat(0x94a3b8), [0, 0.38, 0.38], [0.7, 0, 0]);
  addPart(torch, new THREE.OctahedronGeometry(0.11, 0), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.4 }), [0, 0.54, 0.55]);
  attachToBone(model, 'RightHand', torch, [0, 0.05, 0]);
}

function buildZinaProps(model) {
  // Косынка с узлом
  const scarf = new THREE.Group();
  addPart(scarf, new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(0xe11d48), [0, 0.26, -0.02]);
  addPart(scarf, new THREE.SphereGeometry(0.10, 8, 8), mat(0xf43f5e), [0, 0.56, 0.06]);
  attachToBone(model, 'Head', scarf);

  // Длинная швабра с голубой тряпкой
  const mop = new THREE.Group();
  addPart(mop, new THREE.CylinderGeometry(0.032, 0.032, 1.75, 8), mat(0x92400e), [0, 0.55, 0.15], [0.35, 0, 0]);
  addPart(mop, new THREE.BoxGeometry(0.55, 0.08, 0.14), mat(0x1d4ed8), [0, 1.38, 0.45], [0.35, 0, 0]);
  addPart(mop, new THREE.BoxGeometry(0.62, 0.14, 0.22), mat(0x38bdf8), [0, 1.45, 0.48], [0.35, 0, 0]);
  attachToBone(model, 'RightHand', mop, [0, 0.05, 0]);

  // Синее ведро в левой руке
  const bucket = new THREE.Group();
  addPart(bucket, new THREE.CylinderGeometry(0.22, 0.16, 0.34, 12), mat(0x0284c7), [0, -0.18, 0.05]);
  addPart(bucket, new THREE.CylinderGeometry(0.20, 0.20, 0.02, 12), mat(0x7dd3fc), [0, -0.03, 0.05]);
  attachToBone(model, 'LeftHand', bucket, [0, 0.04, 0]);
}

function buildFridgeProps(model) {
  // Корпус советского холодильника «Саратов» на торсе
  const chassis = new THREE.Group();
  addPart(chassis, new THREE.BoxGeometry(0.92, 1.18, 0.72), mat(0xf1f5f9, { roughness: 0.25, metalness: 0.2 }), [0, -0.18, 0.06]);
  // Дверца и морозилка
  addPart(chassis, new THREE.BoxGeometry(0.84, 0.34, 0.06), mat(0xe2e8f0), [0, 0.18, 0.43]);
  addPart(chassis, new THREE.BoxGeometry(0.84, 0.68, 0.06), mat(0xf8fafc), [0, -0.38, 0.43]);
  // Хромированные ручки и шильдик
  addPart(chassis, new THREE.BoxGeometry(0.06, 0.26, 0.08), mat(0x94a3b8, { metalness: 0.85 }), [-0.28, -0.18, 0.48]);
  addPart(chassis, new THREE.BoxGeometry(0.32, 0.07, 0.04), mat(0x0284c7, { emissive: 0x0ea5e9, emissiveIntensity: 0.5 }), [0, 0.28, 0.46]);
  // Ледяные кристаллы на плечах
  addPart(chassis, new THREE.ConeGeometry(0.14, 0.42, 5), mat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.4 }), [-0.42, 0.50, 0], [0, 0, 0.35]);
  addPart(chassis, new THREE.ConeGeometry(0.14, 0.42, 5), mat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.4 }), [0.42, 0.50, 0], [0, 0, -0.35]);
  attachToBone(model, 'UpperChest', chassis);

  // Морозный шлем на голове
  const crown = new THREE.Group();
  addPart(crown, new THREE.BoxGeometry(0.58, 0.44, 0.56), mat(0xe0f2fe, { roughness: 0.2 }), [0, 0.26, 0]);
  addPart(crown, new THREE.BoxGeometry(0.42, 0.12, 0.08), mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.9 }), [0, 0.28, 0.28]);
  attachToBone(model, 'Head', crown);
}

function buildBogatyrProps(model) {
  // Золотой шлем-шишак
  const helm = new THREE.Group();
  addPart(helm, new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0xfacc15, { metalness: 0.75 }), [0, 0.24, 0]);
  addPart(helm, new THREE.ConeGeometry(0.14, 0.34, 8), mat(0xfde047, { metalness: 0.8 }), [0, 0.64, 0]);
  addPart(helm, new THREE.BoxGeometry(0.06, 0.24, 0.06), mat(0xfacc15, { metalness: 0.8 }), [0, 0.18, 0.33]);
  attachToBone(model, 'Head', helm);

  // Красный плащ
  const cape = new THREE.Group();
  addPart(cape, new THREE.BoxGeometry(0.76, 1.05, 0.05), mat(0xdc2626), [0, -0.32, -0.30], [0.18, 0, 0]);
  attachToBone(model, 'UpperChest', cape);

  // Гигантский батон-палица в правой руке
  const baton = new THREE.Group();
  addPart(baton, new THREE.CylinderGeometry(0.14, 0.11, 1.05, 10), mat(0xd97706), [0, 0.52, 0.16], [0.3, 0, 0]);
  addPart(baton, new THREE.SphereGeometry(0.14, 10, 8), mat(0xf59e0b), [0, 1.02, 0.31]);
  attachToBone(model, 'RightHand', baton, [0, 0.05, 0]);

  // Каравай-щит в левой руке
  const shield = new THREE.Group();
  addPart(shield, new THREE.CylinderGeometry(0.36, 0.36, 0.10, 16), mat(0xb45309), [0.10, 0, 0.16], [Math.PI / 2, 0, 0.4]);
  addPart(shield, new THREE.TorusGeometry(0.28, 0.05, 8, 16), mat(0xf59e0b), [0.10, 0, 0.20], [0, 0.4, 0]);
  attachToBone(model, 'LeftHand', shield, [0, 0.05, 0]);
}

function buildPlumberProps(model) {
  // Красная кепка с козырьком
  const cap = new THREE.Group();
  addPart(cap, new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0xdc2626), [0, 0.28, 0]);
  addPart(cap, new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12, 1, false, -0.8, 1.6), mat(0xb91c1c), [0, 0.28, 0.14]);
  addPart(cap, new THREE.CircleGeometry(0.10, 12), mat(0xffffff), [0, 0.40, 0.30]);
  attachToBone(model, 'Head', cap);

  // Боевой вантуз в правой руке
  const plunger = new THREE.Group();
  addPart(plunger, new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), mat(0x92400e), [0, 0.45, 0.12], [0.25, 0, 0]);
  addPart(plunger, new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0xdc2626), [0, 0.92, 0.25], [0.25, 0, 0]);
  attachToBone(model, 'RightHand', plunger, [0, 0.06, 0]);

  // Красный разводной ключ в левой руке
  const wrench = new THREE.Group();
  addPart(wrench, new THREE.BoxGeometry(0.08, 0.72, 0.05), mat(0xef4444, { metalness: 0.6 }), [0, 0.28, 0.10], [0.2, 0, 0]);
  addPart(wrench, new THREE.BoxGeometry(0.24, 0.16, 0.07), mat(0x94a3b8, { metalness: 0.8 }), [0, 0.64, 0.17], [0.2, 0, 0]);
  attachToBone(model, 'LeftHand', wrench, [0, 0.05, 0]);
}

function buildTractorProps(model) {
  // Кабина трактора «Беларус» на торсе
  const cab = new THREE.Group();
  addPart(cab, new THREE.BoxGeometry(0.95, 0.95, 0.82), mat(0x0284c7), [0, -0.10, 0]);
  addPart(cab, new THREE.BoxGeometry(1.02, 0.12, 0.92), mat(0xf8fafc), [0, 0.42, 0]);
  addPart(cab, new THREE.BoxGeometry(0.75, 0.36, 0.06), mat(0x38bdf8, { opacity: 0.65, transparent: true }), [0, 0.14, 0.42]);
  // Фары
  addPart(cab, new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.1 }), [-0.32, -0.25, 0.43], [Math.PI / 2, 0, 0]);
  addPart(cab, new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10), mat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.1 }), [0.32, -0.25, 0.43], [Math.PI / 2, 0, 0]);
  // Выхлопная труба
  addPart(cab, new THREE.CylinderGeometry(0.05, 0.06, 0.72, 8), mat(0x1e293b), [-0.36, 0.55, 0.24]);
  // Жёлтый ковш спереди
  addPart(cab, new THREE.BoxGeometry(1.15, 0.28, 0.42), mat(0xfacc15, { metalness: 0.4 }), [0, -0.52, 0.56], [0.3, 0, 0]);
  attachToBone(model, 'UpperChest', cab);

  // Большие задние колёса по бокам бёдер
  const wheels = new THREE.Group();
  addPart(wheels, new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16), mat(0x0f172a), [-0.62, -0.25, -0.08], [0, 0, Math.PI / 2]);
  addPart(wheels, new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), mat(0xdc2626), [-0.62, -0.25, -0.08], [0, 0, Math.PI / 2]);
  addPart(wheels, new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16), mat(0x0f172a), [0.62, -0.25, -0.08], [0, 0, Math.PI / 2]);
  addPart(wheels, new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), mat(0xdc2626), [0.62, -0.25, -0.08], [0, 0, Math.PI / 2]);
  attachToBone(model, 'Hips', wheels);
}

function buildSlingshotProps(model) {
  // Кепка задом наперёд
  const cap = new THREE.Group();
  addPart(cap, new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0x3f6212), [0, 0.24, 0]);
  addPart(cap, new THREE.CylinderGeometry(0.30, 0.30, 0.05, 12, 1, false, Math.PI - 0.8, 1.6), mat(0xef4444), [0, 0.24, -0.14]);
  attachToBone(model, 'Head', cap);

  // Большая рогатка в правой руке
  const sling = new THREE.Group();
  addPart(sling, new THREE.CylinderGeometry(0.04, 0.05, 0.42, 8), mat(0x78350f), [0, 0.18, 0.12], [0.25, 0, 0]);
  addPart(sling, new THREE.CylinderGeometry(0.03, 0.035, 0.36, 8), mat(0x92400e), [-0.12, 0.46, 0.20], [0.25, 0, 0.5]);
  addPart(sling, new THREE.CylinderGeometry(0.03, 0.035, 0.36, 8), mat(0x92400e), [0.12, 0.46, 0.20], [0.25, 0, -0.5]);
  addPart(sling, new THREE.BoxGeometry(0.40, 0.03, 0.03), mat(0xef4444), [0, 0.58, 0.24]);
  addPart(sling, new THREE.SphereGeometry(0.07, 8, 8), mat(0xcbd5e1, { metalness: 0.9 }), [0, 0.58, 0.26]);
  attachToBone(model, 'RightHand', sling, [0, 0.05, 0]);
}

function buildCourierProps(model) {
  // Жёлтая кепка курьера
  const cap = new THREE.Group();
  addPart(cap, new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), mat(0xfacc15), [0, 0.26, 0]);
  addPart(cap, new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12, 1, false, -0.8, 1.6), mat(0x18181b), [0, 0.26, 0.14]);
  attachToBone(model, 'Head', cap);

  // Огромный жёлтый терморюкзак Яндекс.Еды за спиной
  const bag = new THREE.Group();
  addPart(bag, new THREE.BoxGeometry(0.84, 0.92, 0.62), mat(0xfacc15), [0, 0.08, -0.44]);
  addPart(bag, new THREE.BoxGeometry(0.86, 0.18, 0.64), mat(0x18181b), [0, 0.22, -0.44]);
  addPart(bag, new THREE.BoxGeometry(0.60, 0.08, 0.05), mat(0xf8fafc, { emissive: 0xffffff, emissiveIntensity: 0.3 }), [0, -0.18, -0.75]);
  attachToBone(model, 'UpperChest', bag);

  // Термосумка/заказ в руке
  const pkg = new THREE.Group();
  addPart(pkg, new THREE.BoxGeometry(0.30, 0.34, 0.24), mat(0xf59e0b), [0, -0.14, 0.10]);
  attachToBone(model, 'RightHand', pkg, [0, 0.05, 0]);
}

function buildScooterProps(model) {
  // Шлем скейтбордиста + наушники
  const helmet = new THREE.Group();
  addPart(helmet, new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(0x0ea5e9), [0, 0.26, 0]);
  addPart(helmet, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), mat(0xfacc15), [-0.34, 0.18, 0], [0, 0, Math.PI / 2]);
  addPart(helmet, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), mat(0xfacc15), [0.34, 0.18, 0], [0, 0, Math.PI / 2]);
  attachToBone(model, 'Head', helmet);

  // Полноценный 3D-самокат под ногами
  const scooter = new THREE.Group();
  addPart(scooter, new THREE.BoxGeometry(0.32, 0.07, 1.35), mat(0x06b6d4), [0, 0.16, 0.12]);
  addPart(scooter, new THREE.CylinderGeometry(0.16, 0.16, 0.09, 12), mat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.7 }), [0, 0.16, 0.76], [0, 0, Math.PI / 2]);
  addPart(scooter, new THREE.CylinderGeometry(0.16, 0.16, 0.09, 12), mat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.7 }), [0, 0.16, -0.52], [0, 0, Math.PI / 2]);
  addPart(scooter, new THREE.CylinderGeometry(0.04, 0.04, 1.75, 8), mat(0xfacc15, { metalness: 0.7 }), [0, 1.02, 0.68], [-0.12, 0, 0]);
  addPart(scooter, new THREE.CylinderGeometry(0.04, 0.04, 0.84, 8), mat(0x1e293b), [0, 1.88, 0.56], [0, 0, Math.PI / 2]);
  model.add(scooter);
}

function buildGrannyProps(model) {
  // Платок и очки
  const headWrap = new THREE.Group();
  addPart(headWrap, new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.60), mat(0x9a3412), [0, 0.25, -0.02]);
  addPart(headWrap, new THREE.SphereGeometry(0.15, 10, 10), mat(0xe2e8f0), [0, 0.44, -0.24]); // Пучок
  attachToBone(model, 'Head', headWrap);

  // Клетчатая тележка с продуктами впереди
  const cart = new THREE.Group();
  addPart(cart, new THREE.BoxGeometry(0.68, 0.82, 0.56), mat(0xb91c1c), [0.18, 0.62, 0.72]);
  addPart(cart, new THREE.BoxGeometry(0.70, 0.10, 0.58), mat(0xfacc15), [0.18, 0.72, 0.72]);
  // Багеты торчат из сумки
  addPart(cart, new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8), mat(0xd97706), [0.05, 1.12, 0.72], [0, 0, 0.2]);
  addPart(cart, new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8), mat(0xf59e0b), [0.28, 1.10, 0.68], [0.2, 0, -0.2]);
  // Колёса и ручка
  addPart(cart, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), mat(0x0f172a), [-0.14, 0.16, 0.72], [0, 0, Math.PI / 2]);
  addPart(cart, new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), mat(0x0f172a), [0.50, 0.16, 0.72], [0, 0, Math.PI / 2]);
  addPart(cart, new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), mat(0x94a3b8, { metalness: 0.7 }), [0.18, 0.85, 0.44], [-0.45, 0, 0]);
  model.add(cart);

  // Клюка в левой руке
  const cane = new THREE.Group();
  addPart(cane, new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), mat(0x78350f), [0, -0.35, 0.12]);
  attachToBone(model, 'LeftHand', cane, [0, 0.05, 0]);
}

function buildNinjaProps(model) {
  // Широкая соломенная шляпа дачника-ниндзя
  const hat = new THREE.Group();
  addPart(hat, new THREE.ConeGeometry(0.68, 0.34, 16), mat(0xfde047), [0, 0.48, 0]);
  addPart(hat, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), mat(0xdc2626), [0, 0.32, 0]);
  attachToBone(model, 'Head', hat);

  // Боевая лопата / тяпка в правой руке
  const shovel = new THREE.Group();
  addPart(shovel, new THREE.CylinderGeometry(0.032, 0.035, 1.35, 8), mat(0x78350f), [0, 0.50, 0.14], [0.25, 0, 0]);
  addPart(shovel, new THREE.BoxGeometry(0.32, 0.38, 0.04), mat(0x94a3b8, { metalness: 0.8 }), [0, 1.25, 0.34], [0.25, 0, 0]);
  attachToBone(model, 'RightHand', shovel, [0, 0.05, 0]);

  // Зелёный кабачок в левой руке
  const marrow = new THREE.Group();
  addPart(marrow, new THREE.CylinderGeometry(0.08, 0.10, 0.52, 8), mat(0x22c55e), [0, 0.15, 0.12], [0.4, 0, 0]);
  attachToBone(model, 'LeftHand', marrow, [0, 0.05, 0]);
}

function buildCyberdedProps(model) {
  // RGB геймерские наушники с микрофоном
  const headset = new THREE.Group();
  addPart(headset, new THREE.TorusGeometry(0.34, 0.04, 8, 16, Math.PI), mat(0x1e293b), [0, 0.25, 0]);
  addPart(headset, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 12), mat(0x06b6d4, { emissive: 0x22d3ee, emissiveIntensity: 0.9 }), [-0.35, 0.22, 0], [0, 0, Math.PI / 2]);
  addPart(headset, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 12), mat(0xec4899, { emissive: 0xf472b6, emissiveIntensity: 0.9 }), [0.35, 0.22, 0], [0, 0, Math.PI / 2]);
  addPart(headset, new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), mat(0x0f172a), [-0.30, 0.14, 0.14], [1.2, 0, -0.4]);
  attachToBone(model, 'Head', headset);

  // Светящаяся RGB-клавиатура-клинок в правой руке
  const kb = new THREE.Group();
  addPart(kb, new THREE.BoxGeometry(0.28, 0.95, 0.07), mat(0x0f172a, { metalness: 0.6 }), [0, 0.45, 0.14], [0.25, 0, 0]);
  addPart(kb, new THREE.BoxGeometry(0.22, 0.85, 0.09), mat(0x22d3ee, { emissive: 0x38bdf8, emissiveIntensity: 0.9 }), [0, 0.45, 0.14], [0.25, 0, 0]);
  attachToBone(model, 'RightHand', kb, [0, 0.05, 0]);

  // Кибер-мышка в левой руке
  const mouse = new THREE.Group();
  addPart(mouse, new THREE.BoxGeometry(0.16, 0.10, 0.24), mat(0xec4899, { emissive: 0xdb2777, emissiveIntensity: 0.8 }), [0, 0.02, 0.12]);
  attachToBone(model, 'LeftHand', mouse, [0, 0.05, 0]);
}

function buildAlchemistProps(model) {
  // Безумная шевелюра и зелёные очки
  const head = new THREE.Group();
  addPart(head, new THREE.SphereGeometry(0.16, 8, 8), mat(0xf8fafc), [-0.28, 0.34, -0.05]);
  addPart(head, new THREE.SphereGeometry(0.16, 8, 8), mat(0xf8fafc), [0.28, 0.34, -0.05]);
  addPart(head, new THREE.CylinderGeometry(0.10, 0.10, 0.08, 10), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 0.8 }), [-0.13, 0.22, 0.28], [Math.PI / 2, 0, 0]);
  addPart(head, new THREE.CylinderGeometry(0.10, 0.10, 0.08, 10), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 0.8 }), [0.13, 0.22, 0.28], [Math.PI / 2, 0, 0]);
  attachToBone(model, 'Head', head);

  // Кипящий котёл со щами за спиной
  const pot = new THREE.Group();
  addPart(pot, new THREE.CylinderGeometry(0.32, 0.26, 0.62, 12), mat(0x78350f, { metalness: 0.6 }), [0, 0.04, -0.44]);
  addPart(pot, new THREE.CylinderGeometry(0.28, 0.28, 0.06, 12), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 0.9 }), [0, 0.36, -0.44]);
  attachToBone(model, 'UpperChest', pot);

  // Светящаяся колба в правой руке
  const flask = new THREE.Group();
  addPart(flask, new THREE.ConeGeometry(0.18, 0.32, 10), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 0.9 }), [0, 0.18, 0.12]);
  addPart(flask, new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8), mat(0xe2e8f0, { transparent: true, opacity: 0.7 }), [0, 0.38, 0.12]);
  attachToBone(model, 'RightHand', flask, [0, 0.05, 0]);

  // Половник в левой руке
  const ladle = new THREE.Group();
  addPart(ladle, new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), mat(0x94a3b8, { metalness: 0.8 }), [0, 0.35, 0.10], [0.2, 0, 0]);
  addPart(ladle, new THREE.SphereGeometry(0.11, 10, 8), mat(0xcbd5e1, { metalness: 0.8 }), [0, 0.76, 0.18]);
  attachToBone(model, 'LeftHand', ladle, [0, 0.05, 0]);
}

function buildTarotProps(model) {
  // Фиолетовый тюрбан с рубином
  const turban = new THREE.Group();
  addPart(turban, new THREE.SphereGeometry(0.35, 14, 10), mat(0x7e22ce), [0, 0.36, -0.02]);
  addPart(turban, new THREE.OctahedronGeometry(0.10, 0), mat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.9 }), [0, 0.42, 0.33]);
  attachToBone(model, 'Head', turban);

  // Парящий хрустальный шар в правой руке
  const orb = new THREE.Group();
  addPart(orb, new THREE.SphereGeometry(0.22, 14, 12), mat(0x38bdf8, { emissive: 0xa855f7, emissiveIntensity: 1.0, transparent: true, opacity: 0.88 }), [0, 0.24, 0.18]);
  attachToBone(model, 'RightHand', orb, [0, 0.05, 0]);

  // Веер карт Таро в левой руке
  const cards = new THREE.Group();
  [-0.35, 0, 0.35].forEach((ang, i) => {
    addPart(cards, new THREE.BoxGeometry(0.14, 0.24, 0.02), mat(0xfacc15, { emissive: 0x9333ea, emissiveIntensity: 0.4 }), [i * 0.06 - 0.06, 0.18, 0.12], [0, 0, ang]);
  });
  attachToBone(model, 'LeftHand', cards, [0, 0.05, 0]);
}

function buildSysadminProps(model) {
  // Шапка + очки
  const beanie = new THREE.Group();
  addPart(beanie, new THREE.SphereGeometry(0.33, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x166534), [0, 0.28, 0]);
  addPart(beanie, new THREE.SphereGeometry(0.09, 8, 8), mat(0x4ade80), [0, 0.62, 0]);
  attachToBone(model, 'Head', beanie);

  // Шаманский бубен в правой руке
  const drum = new THREE.Group();
  addPart(drum, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), mat(0x92400e), [0, 0.22, 0.16], [Math.PI / 2, 0, 0]);
  addPart(drum, new THREE.CylinderGeometry(0.28, 0.28, 0.09, 16), mat(0xfef3c7), [0, 0.22, 0.16], [Math.PI / 2, 0, 0]);
  addPart(drum, new THREE.TorusGeometry(0.32, 0.03, 6, 16), mat(0xfacc15), [0, 0.22, 0.16]);
  attachToBone(model, 'RightHand', drum, [0, 0.05, 0]);

  // Wi-Fi роутер с 3 антеннами и мигающим зелёным диодом в левой руке
  const router = new THREE.Group();
  addPart(router, new THREE.BoxGeometry(0.36, 0.09, 0.24), mat(0x0f172a), [0, 0.08, 0.14]);
  [-0.14, 0, 0.14].forEach(x => {
    addPart(router, new THREE.CylinderGeometry(0.015, 0.018, 0.34, 6), mat(0x334155), [x, 0.25, 0.06]);
  });
  addPart(router, new THREE.BoxGeometry(0.26, 0.03, 0.03), mat(0x22c55e, { emissive: 0x4ade80, emissiveIntensity: 1.3 }), [0, 0.10, 0.26]);
  attachToBone(model, 'LeftHand', router, [0, 0.05, 0]);
}

function buildMicrowaveProps(model) {
  // Корпус микроволновки вместо торса
  const box = new THREE.Group();
  addPart(box, new THREE.BoxGeometry(1.12, 0.88, 0.78), mat(0xe2e8f0, { metalness: 0.35 }), [0, -0.05, 0.06]);
  // Оранжевое светящееся окно с курицей внутри
  addPart(box, new THREE.BoxGeometry(0.68, 0.56, 0.06), mat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 1.0 }), [-0.12, -0.05, 0.44]);
  addPart(box, new THREE.BoxGeometry(0.22, 0.56, 0.06), mat(0x0f172a), [0.38, -0.05, 0.44]);
  addPart(box, new THREE.BoxGeometry(0.16, 0.12, 0.04), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 1.2 }), [0.38, 0.12, 0.47]);
  attachToBone(model, 'UpperChest', box);

  // Антенна-магнетрон на голове
  const dish = new THREE.Group();
  addPart(dish, new THREE.CylinderGeometry(0.24, 0.10, 0.22, 12), mat(0x94a3b8, { metalness: 0.8 }), [0, 0.45, 0]);
  addPart(dish, new THREE.SphereGeometry(0.11, 10, 10), mat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.2 }), [0, 0.62, 0]);
  attachToBone(model, 'Head', dish);
}

function buildPhilosopherProps(model) {
  // Шапка-ушанка
  const ushanka = new THREE.Group();
  addPart(ushanka, new THREE.BoxGeometry(0.66, 0.36, 0.62), mat(0x57534e), [0, 0.36, 0]);
  addPart(ushanka, new THREE.BoxGeometry(0.12, 0.38, 0.22), mat(0x44403c), [-0.34, 0.12, 0]);
  addPart(ushanka, new THREE.BoxGeometry(0.12, 0.38, 0.22), mat(0x44403c), [0.34, 0.12, 0]);
  attachToBone(model, 'Head', ushanka);

  // Картонная коробка-броня на груди
  const cardboard = new THREE.Group();
  addPart(cardboard, new THREE.BoxGeometry(0.92, 0.86, 0.66), mat(0xb45309), [0, -0.14, 0.02]);
  addPart(cardboard, new THREE.BoxGeometry(0.94, 0.12, 0.68), mat(0xd97706), [0, -0.10, 0.02]);
  attachToBone(model, 'UpperChest', cardboard);

  // Бутылка «Эликсир смелости» в правой руке
  const bottle = new THREE.Group();
  addPart(bottle, new THREE.CylinderGeometry(0.10, 0.11, 0.34, 10), mat(0x16a34a, { transparent: true, opacity: 0.85 }), [0, 0.16, 0.10]);
  addPart(bottle, new THREE.CylinderGeometry(0.04, 0.05, 0.18, 8), mat(0x22c55e), [0, 0.40, 0.10]);
  attachToBone(model, 'RightHand', bottle, [0, 0.05, 0]);

  // Толстый том философии в левой руке
  const book = new THREE.Group();
  addPart(book, new THREE.BoxGeometry(0.28, 0.36, 0.10), mat(0x7e22ce), [0, 0.05, 0.12]);
  attachToBone(model, 'LeftHand', book, [0, 0.05, 0]);
}

function buildDjRaccoonProps(model) {
  // Уши енота и неоновые DJ-наушники
  const head = new THREE.Group();
  addPart(head, new THREE.ConeGeometry(0.14, 0.28, 6), mat(0x475569), [-0.24, 0.48, 0], [0, 0, 0.25]);
  addPart(head, new THREE.ConeGeometry(0.14, 0.28, 6), mat(0x475569), [0.24, 0.48, 0], [0, 0, -0.25]);
  addPart(head, new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), mat(0xec4899, { emissive: 0xec4899, emissiveIntensity: 0.9 }), [-0.36, 0.22, 0], [0, 0, Math.PI / 2]);
  addPart(head, new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), mat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 0.9 }), [0.36, 0.22, 0], [0, 0, Math.PI / 2]);
  attachToBone(model, 'Head', head);

  // Полосатый хвост енота сзади
  const tail = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    addPart(tail, new THREE.SphereGeometry(0.16 - i * 0.02, 10, 8), mat(i % 2 === 0 ? 0x18181b : 0x94a3b8), [0, 0.05 + i * 0.12, -0.35 - i * 0.18]);
  }
  attachToBone(model, 'Hips', tail);

  // Светящийся DJ-пульт впереди на поясе
  const deck = new THREE.Group();
  addPart(deck, new THREE.BoxGeometry(0.95, 0.12, 0.48), mat(0x0f172a), [0, -0.18, 0.45]);
  addPart(deck, new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), mat(0xec4899, { emissive: 0xec4899, emissiveIntensity: 0.9 }), [-0.24, -0.10, 0.45]);
  addPart(deck, new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16), mat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 0.9 }), [0.24, -0.10, 0.45]);
  attachToBone(model, 'UpperChest', deck);
}

const PROP_BUILDERS = {
  pelmen: buildPelmenProps,
  welder: buildWelderProps,
  zina: buildZinaProps,
  fridge: buildFridgeProps,
  bogatyr: buildBogatyrProps,
  plumber: buildPlumberProps,
  tractor: buildTractorProps,
  slingshot: buildSlingshotProps,
  courier: buildCourierProps,
  scooter: buildScooterProps,
  granny: buildGrannyProps,
  pigeon_ninja: buildNinjaProps,
  cyberded: buildCyberdedProps,
  alchemist: buildAlchemistProps,
  tarot: buildTarotProps,
  sysadmin: buildSysadminProps,
  microwave: buildMicrowaveProps,
  philosopher: buildPhilosopherProps,
  dj_raccoon: buildDjRaccoonProps
};

function stylePigeonModel(model) {
  const body = model.getObjectByName('body');
  const crest = model.getObjectByName('Group');
  const tail = model.getObjectByName('tail');
  const wingLeft = model.getObjectByName('wing-left');
  const wingRight = model.getObjectByName('wing-right');
  const legL = model.getObjectByName('leg-front-left');
  const legR = model.getObjectByName('leg-front-right');

  const setColor = (obj, hex, opts = {}) => {
    if (!obj) return;
    obj.traverse(n => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        n.material = mat(hex, opts);
      }
    });
  };

  setColor(body, 0x94a3b8);
  setColor(crest, 0x10b981, { emissive: 0x047857, emissiveIntensity: 0.35 });
  setColor(tail, 0x475569);
  setColor(wingLeft, 0x64748b);
  setColor(wingRight, 0x64748b);
  setColor(legL, 0xf97316);
  setColor(legR, 0xf97316);

  if (body) {
    // Клюв, крутые очки и золотая цепь Голубя-Валеры
    addPart(body, new THREE.ConeGeometry(0.11, 0.28, 6), mat(0xf59e0b), [0, 0.92, 0.72], [Math.PI / 2, 0, 0]);
    addPart(body, new THREE.BoxGeometry(0.68, 0.16, 0.14), mat(0x090d16), [0, 1.02, 0.56]);
    addPart(body, new THREE.TorusGeometry(0.46, 0.06, 6, 16), mat(0xfacc15, { metalness: 0.85 }), [0, 0.66, 0.05], [Math.PI / 2, 0, 0]);
  }

  return { type: 'pigeon', wingLeft, wingRight, body, tail };
}

function styleCatModel(model) {
  const body = model.getObjectByName('body');
  const ears = model.getObjectByName('Group');
  const tail = model.getObjectByName('tail');
  const legs = [
    model.getObjectByName('leg-back-left'),
    model.getObjectByName('leg-back-right'),
    model.getObjectByName('leg-front-left'),
    model.getObjectByName('leg-front-right')
  ].filter(Boolean);

  const setColor = (obj, hex, opts = {}) => {
    if (!obj) return;
    obj.traverse(n => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        n.material = mat(hex, opts);
      }
    });
  };

  setColor(body, 0x1e293b);
  setColor(ears, 0x0f172a);
  setColor(tail, 0x334155);
  legs.forEach(l => setColor(l, 0xf8fafc));

  if (body) {
    // Светящиеся зелёные ночные глаза и красный ошейник с золотым колокольчиком
    addPart(body, new THREE.SphereGeometry(0.08, 8, 8), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 1.2 }), [-0.22, 1.02, 0.64]);
    addPart(body, new THREE.SphereGeometry(0.08, 8, 8), mat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 1.2 }), [0.22, 1.02, 0.64]);
    addPart(body, new THREE.TorusGeometry(0.44, 0.06, 6, 16), mat(0xdc2626), [0, 0.72, 0.08], [Math.PI / 2, 0, 0]);
    addPart(body, new THREE.SphereGeometry(0.11, 8, 8), mat(0xfacc15, { metalness: 0.8 }), [0, 0.65, 0.50]);
  }

  return { type: 'cat', legs, tail, body };
}

export function decorateHeroModel(heroData, model) {
  const s = heroData.visual?.scale || 22;
  model.scale.set(s, s, s);

  if (heroData.visual?.isAnimal) {
    if (heroData.id === 'pigeon') return stylePigeonModel(model);
    if (heroData.id === 'cat') return styleCatModel(model);
    return null;
  }

  const skinTex = getHeroSkinTexture(heroData);
  model.traverse(n => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      n.material = new THREE.MeshLambertMaterial({ map: skinTex, skinning: true });
      n.material.needsUpdate = true;
    }
  });

  const propFn = PROP_BUILDERS[heroData.id];
  if (propFn) propFn(model);
  return null;
}
