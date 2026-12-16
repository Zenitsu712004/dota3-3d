import { getElevation } from '../systems/movement.js';
import { to3D } from './sceneManager.js';

function basicMat(color, opacity = 1, side = THREE.FrontSide) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    side,
    depthWrite: opacity >= 0.99
  });
}

export function buildHookMesh(hook, owner, nowSec) {
  const group = new THREE.Group();
  const p1 = to3D(owner.x, owner.y, owner.z);
  const p2 = to3D(hook.x, hook.y, owner.z);
  p1.y += 22;
  p2.y += 22;

  const dir = p2.clone().sub(p1);
  const totalLen = dir.length();
  const linkCount = Math.max(2, Math.min(18, Math.floor(totalLen / 22)));
  const isPelmen = hook.heroId === 'pelmen';
  const isPlumber = hook.heroId === 'plumber';

  // Звенья цепи или сосиски
  for (let i = 1; i < linkCount; i++) {
    const t = i / linkCount;
    const pos = p1.clone().lerp(p2, t);
    const link = new THREE.Mesh(
      isPelmen ? new THREE.SphereGeometry(4.5, 8, 6) : new THREE.TorusGeometry(4, 1.5, 6, 10),
      basicMat(isPelmen ? 0xef4444 : (isPlumber ? 0xfacc15 : 0xc084fc))
    );
    link.position.copy(pos);
    if (!isPelmen) link.rotation.y = nowSec * 6 + i;
    group.add(link);
  }

  // Наконечник крюка / вантуза / шара
  const head = new THREE.Group();
  head.position.copy(p2);
  head.lookAt(p2.clone().add(dir.lengthSq() > 0.1 ? dir : new THREE.Vector3(0, 0, 1)));

  if (isPlumber) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), basicMat(0xdc2626));
    cup.rotation.x = Math.PI / 2;
    head.add(cup);
  } else {
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), basicMat(0xfacc15));
    const claw = new THREE.Mesh(new THREE.TorusGeometry(10, 2.5, 6, 14, Math.PI * 1.3), basicMat(0xe2e8f0));
    claw.rotation.x = Math.PI / 2;
    claw.rotation.z = nowSec * 10;
    head.add(tip, claw);
  }

  group.add(head);
  return group;
}

export function buildEffectMesh(ef, nowSec) {
  const duration = Math.max(0.1, ef.duration || 0.6);
  const progress = Math.max(0, Math.min(1, 1 - ef.life / duration));
  const fade = Math.max(0.05, 1 - progress);
  const color = ef.color || 0xfacc15;
  const rad = ef.radius || 100;
  const p1 = to3D(ef.x, ef.y, getElevation(ef.x, ef.y));

  const group = new THREE.Group();

  if (ef.type === 'snipe') {
    const p2 = to3D(ef.tx ?? ef.x, ef.ty ?? ef.y, getElevation(ef.tx ?? ef.x, ef.ty ?? ef.y));
    const start = new THREE.Vector3(p1.x, p1.y + 28, p1.z);
    const end = new THREE.Vector3(p2.x, p2.y + 26, p2.z);
    const distVec = end.clone().sub(start);
    const len = Math.max(1, distVec.length());

    const beamRad = Math.max(1.5, (1 - progress) * 8);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(beamRad, beamRad, len, 8),
      basicMat(color, fade)
    );
    beam.position.copy(start).lerp(end, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), distVec.normalize());
    group.add(beam);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(beamRad * 0.45, beamRad * 0.45, len, 6),
      basicMat(0xffffff, fade)
    );
    core.position.copy(beam.position);
    core.quaternion.copy(beam.quaternion);
    group.add(core);

    const boom = new THREE.Mesh(
      new THREE.OctahedronGeometry(12 + progress * 38, 0),
      basicMat(0xfef08a, fade * 0.9)
    );
    boom.position.copy(end);
    boom.rotation.y = nowSec * 12;
    group.add(boom);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(10 + progress * 55, 18 + progress * 65, 24),
      basicMat(color, fade, THREE.DoubleSide)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p2.x, p2.y + 4, p2.z);
    group.add(ring);
    return group;
  }

  group.position.set(p1.x, p1.y + 2, p1.z);

  if (ef.type === 'blink') {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.55 * fade, rad * 0.7, 90 * (0.4 + progress), 16, 1, true),
      basicMat(color, fade * 0.65, THREE.DoubleSide)
    );
    tube.position.y = 45 * (0.4 + progress);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad * 0.65, rad * 0.95, 24),
      basicMat(0xffffff, fade, THREE.DoubleSide)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = nowSec * 5;
    ring.position.y = 3;
    group.add(tube, ring);
    return group;
  }

  if (ef.type === 'shrapnel') {
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(rad - 8, rad, 36),
      basicMat(color, fade * 0.9, THREE.DoubleSide)
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 2;
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(rad, 32),
      basicMat(color, fade * 0.22, THREE.DoubleSide)
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 1.5;
    group.add(outer, fill);

    // Падающие снаряды / осколки
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + nowSec * 2;
      const rr = rad * (0.3 + ((i * 37) % 60) / 100);
      const dropPhase = (progress * 2.2 + i * 0.17) % 1;
      const y = (1 - dropPhase) * 140;
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(7, 22, 6),
        basicMat(0xfde047, 0.9)
      );
      shard.rotation.x = Math.PI;
      shard.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      group.add(shard);
    }
    return group;
  }

  if (ef.type === 'rot') {
    for (let i = 0; i < 7; i++) {
      const t = (nowSec * 1.4 + i / 7) % 1;
      const a = i * 2.3 + nowSec * 1.8;
      const rr = rad * 0.65 * Math.sin(i * 1.7 + 0.8);
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(7 * (1 - t * 0.5), 8, 8),
        basicMat(0xa3e635, (1 - t) * 0.65)
      );
      bubble.position.set(Math.cos(a) * rr, 10 + t * 55, Math.sin(a) * rr);
      group.add(bubble);
    }
    return group;
  }

  if (ef.type === 'shield') {
    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(36 + Math.sin(progress * Math.PI) * 8, 1),
      new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: fade * 0.85 })
    );
    dome.position.y = 32;
    dome.rotation.y = nowSec * 3;
    const inner = new THREE.Mesh(
      new THREE.SphereGeometry(33, 14, 12),
      basicMat(color, fade * 0.25)
    );
    inner.position.y = 32;
    group.add(dome, inner);
    return group;
  }

  if (ef.type === 'heal' || ef.type === 'gold_bonus' || ef.type === 'cleanse') {
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(24, 34 + progress * 35, 24),
      basicMat(color, fade * 0.85, THREE.DoubleSide)
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 2;
    group.add(baseRing);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + progress * 5;
      const orb = new THREE.Mesh(
        ef.type === 'gold_bonus' ? new THREE.CylinderGeometry(5, 5, 2, 10) : new THREE.OctahedronGeometry(5, 0),
        basicMat(color, fade)
      );
      orb.position.set(Math.cos(a) * 28, 12 + progress * 75 + (i % 2) * 14, Math.sin(a) * 28);
      group.add(orb);
    }
    return group;
  }

  if (ef.type === 'dmg_buff' || ef.type === 'dash') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(18, 28 + progress * 45, 24),
      basicMat(color, fade * 0.9, THREE.DoubleSide)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 2;
    group.add(ring);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + progress * 4;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(2.5, 4, 55 * (1 - progress * 0.3), 6),
        basicMat(color, fade * 0.85)
      );
      beam.position.set(Math.cos(a) * 24, 28 + progress * 25, Math.sin(a) * 24);
      group.add(beam);
    }
    return group;
  }

  if (ef.type === 'bite') {
    const jawAngle = (1 - Math.sin(progress * Math.PI)) * 0.85;
    const upper = new THREE.Group();
    const lower = new THREE.Group();
    upper.position.y = 32;
    lower.position.y = 22;
    upper.rotation.x = -jawAngle;
    lower.rotation.x = jawAngle;

    for (let i = -2; i <= 2; i++) {
      const tTop = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 5), basicMat(0xffffff, fade));
      tTop.rotation.x = Math.PI;
      tTop.position.set(i * 11, 10, 14);
      upper.add(tTop);

      const tBot = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 5), basicMat(0xfef2f2, fade));
      tBot.position.set(i * 11, -10, 14);
      lower.add(tBot);
    }
    const splash = new THREE.Mesh(
      new THREE.RingGeometry(12, 22 + progress * 55, 24),
      basicMat(0xef4444, fade * 0.85, THREE.DoubleSide)
    );
    splash.rotation.x = -Math.PI / 2;
    splash.position.y = 2;
    group.add(upper, lower, splash);
    return group;
  }

  if (ef.type === 'aoe_ult') {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.25 * fade, rad * 0.35, 260, 16, 1, true),
      basicMat(color, fade * 0.65, THREE.DoubleSide)
    );
    pillar.position.y = 130;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.1 * fade, rad * 0.14, 260, 12),
      basicMat(0xffffff, fade * 0.85)
    );
    core.position.y = 130;

    const r1 = new THREE.Mesh(
      new THREE.RingGeometry(rad * 0.55, rad * 0.72, 32),
      basicMat(0xfef08a, fade, THREE.DoubleSide)
    );
    r1.rotation.x = -Math.PI / 2;
    r1.position.y = 3;

    const wave = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(4, rad * progress - 12), rad * progress, 36),
      basicMat(color, fade, THREE.DoubleSide)
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.y = 2;

    group.add(pillar, core, r1, wave);
    return group;
  }

  // knockback / pulse / burn_mp / default expanding shockwave
  const waveR = Math.max(12, rad * (0.25 + progress * 0.85));
  const wave = new THREE.Mesh(
    new THREE.TorusGeometry(waveR, 4.5, 8, 32),
    basicMat(color, fade)
  );
  wave.rotation.x = Math.PI / 2;
  wave.position.y = 14;

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(waveR, 32),
    basicMat(color, fade * 0.25, THREE.DoubleSide)
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 2;

  group.add(wave, disc);
  return group;
}
