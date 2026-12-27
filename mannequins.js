/**
 * Жуткие манекены (общий модуль для метро и для всех комнат после «пробуждения»).
 * Механика «не отворачивайся»: пока игрок не смотрит, манекен подкрадывается на шаг ближе
 * (не ближе 1.7 м, только в пределах своей комнаты/зоны, не сквозь стены и предметы).
 * После 80% воспоминаний манекены появляются во всех комнатах и коридорах, кроме готической галереи.
 */
window.Mannequins = (function () {
  const mannequins = [];
  const DU = () => window.DetailUtils;
  const M = (grp) => { grp.userData.noCull = true; DU().merge(grp); return grp; };
  const tex = (w, h, draw, rx = 1, ry = 1) => DU().canvasTex(w, h, draw, rx, ry);

  // ---------------------------------------------------------------------------
  // Манекены: потрескавшийся грязный пластик, шарнирные суставы, длинные пальцы,
  // пустые глазницы, неестественно склонённая голова; часть — в рваных платьях и вуали.
  // Механика: стоит отвернуться — манекен подбирается ближе (пока на него не смотрят).
  // ---------------------------------------------------------------------------
  let mannequinTex = null, faceTex = null;

  function mannequinSkin() {
    if (mannequinTex) return mannequinTex;
    mannequinTex = tex(256, 256, (c) => {
      c.fillStyle = '#cfc8bb'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3000; i++) { const v = Math.random() * 40; c.fillStyle = `rgba(${90 + v},${80 + v},${60 + v},0.12)`; c.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); }
      // Подтёки грязи
      for (let k = 0; k < 14; k++) {
        const x = Math.random() * 256, y = Math.random() * 120;
        const g = c.createLinearGradient(x, y, x, y + 60 + Math.random() * 80);
        g.addColorStop(0, 'rgba(60,45,30,0.35)'); g.addColorStop(1, 'rgba(60,45,30,0)');
        c.fillStyle = g; c.fillRect(x - 2, y, 4 + Math.random() * 4, 140);
      }
      // Трещины
      c.strokeStyle = 'rgba(30,20,15,0.7)'; c.lineWidth = 1;
      for (let k = 0; k < 12; k++) {
        let x = Math.random() * 256, y = Math.random() * 256;
        c.beginPath(); c.moveTo(x, y);
        for (let s = 0; s < 6; s++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.3) * 24; c.lineTo(x, y); }
        c.stroke();
      }
    }, 2, 2);
    return mannequinTex;
  }

  function mannequinFace() {
    if (faceTex) return faceTex;
    faceTex = tex(256, 256, (c) => {
      c.fillStyle = '#d6cfc2'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) { c.fillStyle = 'rgba(80,60,40,0.1)'; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
      // Пустые глазницы с потёками «слёз»
      [[92, 110], [164, 110]].forEach(([x, y]) => {
        const g = c.createRadialGradient(x, y, 2, x, y, 26);
        g.addColorStop(0, '#000'); g.addColorStop(0.55, '#140c08'); g.addColorStop(1, 'rgba(60,40,30,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 24, 18, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(20,10,8,0.75)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x, y + 14); c.bezierCurveTo(x + 4, y + 50, x - 6, y + 80, x + 2, y + 120); c.stroke();
      });
      // Шов-рот, скол на щеке, трещина через лоб
      c.strokeStyle = '#1a0e0a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(100, 182); c.quadraticCurveTo(128, 176, 156, 184); c.stroke();
      c.lineWidth = 2; for (let x = 104; x < 154; x += 8) { c.beginPath(); c.moveTo(x, 174); c.lineTo(x + 2, 190); c.stroke(); }
      c.fillStyle = '#3a2a20'; c.beginPath(); c.moveTo(176, 150); c.lineTo(206, 142); c.lineTo(210, 178); c.lineTo(186, 182); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(25,15,10,0.85)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(130, 20); c.lineTo(122, 50); c.lineTo(136, 72); c.lineTo(126, 96); c.stroke();
    });
    return faceTex;
  }

  function buildMannequin(g, x, z, rotY, variant, opts) {
    const D = DU();
    const skin = D.mat('mt_mskin', { map: mannequinSkin(), roughness: 0.6, color: 0xd8d0c4 });
    const jointMat = D.mat('mt_mjoint', { color: 0x6a645a, roughness: 0.45, metalness: 0.3 });
    const seam = D.mat('mt_mseam', { color: 0x1a120c, roughness: 0.8 });
    const steel = D.mat('mt_mstand', { color: 0x3a3c40, metalness: 0.8, roughness: 0.4 });
    const cloth = D.mat('mt_mcloth', { color: 0x141012, roughness: 0.95, side: THREE.DoubleSide });
    const m = new THREE.Group();
    const lying = variant === 3;
    const body = new THREE.Group();

    // Ноги: бедро, коленный шарнир, голень, щиколотка, стопа
    [-1, 1].forEach((sd) => {
      const thigh = D.lathe([[0, 0], [0.06, 0], [0.075, 0.2], [0.085, 0.38], [0, 0.4]], skin, 12);
      thigh.position.set(sd * 0.11, 0.5, 0);
      body.add(thigh);
      D.sphere(body, 0.058, jointMat, sd * 0.11, 0.49, 0.01, 1, 1, 1, 10);
      const calf = D.lathe([[0, 0], [0.035, 0], [0.05, 0.12], [0.06, 0.3], [0.05, 0.44], [0, 0.45]], skin, 12);
      calf.position.set(sd * 0.11, 0.05, 0);
      body.add(calf);
      D.sphere(body, 0.04, jointMat, sd * 0.11, 0.06, 0, 1, 1, 1, 8);
      D.box(body, 0.08, 0.05, 0.22, skin, sd * 0.11, 0.025, 0.06);
      D.box(body, 0.002, 0.3, 0.09, seam, sd * 0.11 + sd * 0.07, 0.68, 0);       // шов по бедру
    });
    // Корпус с талией, ключицами и швами
    const torso = D.lathe([[0, 0], [0.17, 0], [0.19, 0.08], [0.14, 0.3], [0.19, 0.48], [0.22, 0.58], [0.15, 0.66], [0.05, 0.69], [0, 0.69]], skin, 18);
    torso.position.y = 0.88;
    torso.scale.set(1, 1, 0.62);
    body.add(torso);
    const waistSeam = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.006, 4, 24), seam);
    waistSeam.rotation.x = Math.PI / 2;
    waistSeam.scale.set(1, 0.62, 1);
    waistSeam.position.y = 1.18;
    body.add(waistSeam);
    D.box(body, 0.003, 0.5, 0.004, seam, 0, 1.15, 0.13);                           // шов по груди
    for (let k = 0; k < 3; k++) D.box(body, 0.03, 0.002, 0.012, seam, 0, 1.0 + k * 0.12, 0.132); // «стежки»
    // Длинная шея с шарниром
    D.cyl(body, 0.035, 0.045, 0.16, skin, 0, 1.63, 0, 0, 0, 0, 10);
    D.sphere(body, 0.04, jointMat, 0, 1.56, 0, 1, 1, 1, 8);
    // Руки: плечевой шарнир, плечо, локоть, предплечье, кисть с длинными пальцами
    [-1, 1].forEach((sd) => {
      if (variant === 2 && sd > 0) {
        // Оторванная рука: торчит обломок с трещиной
        D.sphere(body, 0.055, jointMat, sd * 0.24, 1.48, 0, 1, 1, 1, 8);
        D.cyl(body, 0.045, 0.05, 0.12, skin, sd * 0.26, 1.4, 0, 0, 0, sd * 0.2, 8);
        return;
      }
      const reach = variant === 1 && sd < 0;   // тянет руку вперёд
      const arm = new THREE.Group();
      D.sphere(arm, 0.055, jointMat, 0, 0, 0, 1, 1, 1, 10);
      D.cyl(arm, 0.04, 0.045, 0.3, skin, 0, -0.17, 0, 0, 0, 0, 10);
      D.sphere(arm, 0.04, jointMat, 0, -0.33, 0, 1, 1, 1, 8);
      D.cyl(arm, 0.03, 0.038, 0.28, skin, 0, -0.48, 0, 0, 0, 0, 10);
      D.box(arm, 0.06, 0.08, 0.025, skin, 0, -0.66, 0);
      for (let f = 0; f < 4; f++) {
        const fing = D.cyl(arm, 0.006, 0.004, 0.14, skin, -0.022 + f * 0.015, -0.76, 0.006, 0.25 + f * 0.04, 0, 0, 5);
        fing.rotation.x = reach ? -0.3 : 0.35;
      }
      D.cyl(arm, 0.006, 0.005, 0.08, skin, 0.035, -0.68, 0.01, 0, 0, -0.6, 5);
      arm.position.set(sd * 0.24, 1.48, 0);
      arm.rotation.set(reach ? -1.35 : 0.05, 0, sd * (reach ? 0.05 : 0.1));
      body.add(arm);
    });
    // Рваное платье и вуаль у части манекенов
    if (variant === 0 || variant === 1) {
      const dress = D.lathe([[0.15, 1.5], [0.22, 1.4], [0.2, 1.2], [0.26, 0.95], [0.34, 0.7], [0.36, 0.62]], cloth, 18);
      dress.scale.set(1, 1, 0.75);
      const dp = dress.geometry.attributes.position;
      for (let i = 0; i < dp.count; i++) if (dp.getY(i) < 0.66) dp.setY(i, dp.getY(i) - Math.random() * 0.22); // рваный подол
      dress.geometry.computeVertexNormals();
      body.add(dress);
    }

    // Голова отдельно — её наклон меняется, пока игрок не смотрит
    const head = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), new THREE.MeshStandardMaterial({ map: mannequinFace(), roughness: 0.55 }));
    skull.scale.set(0.88, 1.22, 0.98);
    skull.rotation.y = -Math.PI / 2;   // «лицо» текстуры смотрит вперёд (+Z)
    head.add(skull);
    D.box(head, 0.02, 0.06, 0.03, skin, 0, -0.005, 0.115);                         // нос
    if (variant === 0) {
      const veil = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 18, 1, true), D.mat('mt_veil', { color: 0x0a0809, roughness: 0.9, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      veil.position.y = -0.18;
      head.add(veil);
    }
    head.position.y = 1.82;
    head.rotation.z = (variant % 2 ? -1 : 1) * 0.45;   // голова неестественно свёрнута набок
    head.userData.keep = true;
    body.add(head);

    // Подставка-штатив у стоящих
    if (!lying && variant !== 1) {
      D.cyl(body, 0.2, 0.22, 0.03, steel, 0, 0.015, -0.05, 0, 0, 0, 16);
      D.cyl(body, 0.012, 0.012, 0.42, steel, 0.11, 0.24, -0.05, 0, 0, 0, 6);
    }
    m.add(body);
    if (lying) {
      body.rotation.set(-Math.PI / 2 + 0.05, 0, 0.3);
      body.position.y = 0.14;
    }
    M(m);
    m.position.set(x, 0, z);
    m.rotation.y = rotY;
    g.add(m);
    let box = null;
    if (!lying) {
      box = new THREE.Box3(new THREE.Vector3(opts.ox + x - 0.3, 0, opts.oz + z - 0.3), new THREE.Vector3(opts.ox + x + 0.3, 2, opts.oz + z + 0.3));
      window.WallBoxes.push(box);
    }
    const mq = { group: m, head, box, lying, x, z, unseenSince: -1, armed: false, moves: 0,
      ox: opts.ox, oz: opts.oz, bounds: opts.bounds, isActive: opts.isActive || (() => true) };
    mannequins.push(mq);
    return mq;
  }

  // --- «Не отворачивайся»: манекены подбираются ближе, пока на них не смотрят ---
  const _frustum = new THREE.Frustum();
  const _pm = new THREE.Matrix4();
  const _pt = new THREE.Vector3();
  let creakCtx = null;
  function creak(vol) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!creakCtx) creakCtx = new AC();
      const ctx = creakCtx;
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2) * (0.5 + 0.5 * Math.sin(i * 0.02));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 3;
      const gn = ctx.createGain(); gn.gain.value = 0.25 * vol;
      src.connect(f).connect(gn).connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  function blockedAt(mq, wx, wz) {
    const b = new THREE.Box3(new THREE.Vector3(wx - 0.3, 0.3, wz - 0.3), new THREE.Vector3(wx + 0.3, 1.9, wz + 0.3));
    for (let i = 0; i < window.WallBoxes.length; i++) {
      const w = window.WallBoxes[i];
      if (w !== mq.box && b.intersectsBox(w)) return true;
    }
    return false;
  }

  function update(time, camera) {
    if (!mannequins.length) return;
    camera.updateMatrixWorld();
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_pm);
    const cp = camera.position;
    for (let i = 0; i < mannequins.length; i++) {
      const mq = mannequins[i];
      if (mq.lying || !mq.isActive()) continue;
      const wx = mq.ox + mq.x, wz = mq.oz + mq.z;
      _pt.set(wx, 1.2, wz);
      const seen = _frustum.containsPoint(_pt) || _frustum.containsPoint(_pt.set(wx, 1.8, wz));
      const dist = Math.hypot(cp.x - wx, cp.z - wz);
      if (seen) {
        mq.unseenSince = -1;
        mq.armed = true;          // увидели — значит, следующий раз можно подкрасться
        continue;
      }
      if (mq.unseenSince < 0) { mq.unseenSince = time; continue; }
      if (!mq.armed || time - mq.unseenSince < 600 || dist < 1.9 || dist > 22) continue;
      // Шаг к игроку (с обходом препятствий), не ближе 1.7 м, только по платформам и залу
      const step = Math.min(0.9, dist - 1.7);
      const base = Math.atan2(cp.z - wz, cp.x - wx);
      for (const off of [0, 0.5, -0.5, 1.0, -1.0]) {
        const a = base + off;
        const nx = mq.x + Math.cos(a) * step, nz = mq.z + Math.sin(a) * step;
        const bd = mq.bounds;
        if (nx < bd.minX || nx > bd.maxX || nz < bd.minZ || nz > bd.maxZ) continue;
        if (blockedAt(mq, mq.ox + nx, mq.oz + nz)) continue;
        mq.x = nx; mq.z = nz;
        mq.group.position.set(nx, 0, nz);
        // Повернуться к игроку и снова свернуть голову по-другому
        mq.group.rotation.y = Math.atan2(cp.x - (mq.ox + nx), cp.z - (mq.oz + nz));
        mq.head.rotation.set((Math.random() - 0.3) * 0.4, (Math.random() - 0.5) * 0.6, (Math.random() > 0.5 ? 1 : -1) * (0.3 + Math.random() * 0.4));
        if (mq.box) {
          mq.box.min.set(mq.ox + nx - 0.3, 0, mq.oz + nz - 0.3);
          mq.box.max.set(mq.ox + nx + 0.3, 2, mq.oz + nz + 0.3);
        }
        mq.moves++;
        mq.armed = false;
        creak(Math.max(0.15, 1 - dist / 14));
        break;
      }
    }
  }


  // Расстановка по основной карте: [x, z, поворот, вариант, границы комнаты]
  const R = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
  const WORLD_SPOTS = [
    // Красный коридор [1]
    [-27.7, 3.0, 1.2, 0, R(-28.0, -24.0, -22.5, 58.5)],
    [-24.3, 26.5, -1.4, 1, R(-28.0, -24.0, -22.5, 58.5)],
    [-27.6, 47.0, 2.2, 2, R(-28.0, -24.0, -22.5, 58.5)],
    // Театральный зал [5]
    [-18.5, -7.2, 2.6, 0, R(-22.8, 4.0, -23.3, -5.8)],
    [-10.5, -22.6, 0.4, 1, R(-22.8, 4.0, -23.3, -5.8)],
    // Тёмный коридор [2]
    [-17.5, 13.5, 3.0, 2, R(-22.5, 26.0, 10.3, 13.7)],
    [13.0, 10.5, -0.2, 0, R(-22.5, 26.0, 10.3, 13.7)],
    // Твин Пикс [4]
    [-5.6, 33.6, 2.6, 1, R(-6.5, 6.5, 21.6, 34.4)],
    [6.0, 22.4, -0.8, 0, R(-6.5, 6.5, 21.6, 34.4)],
    // Крипта [6], будка [7], проекторная [13]
    [6.0, 4.0, 0.6, 2, R(5.4, 10.6, 3.4, 9.3)],
    [10.2, 20.3, 2.8, 0, R(5.4, 10.6, 14.6, 20.6)],
    [-2.0, 3.8, 0.5, 1, R(-2.2, 2.8, 3.4, 9.3)],
    // Шахматная [8], радио [9], танцевальный зал [10]
    [-20.2, 32.2, 2.4, 0, R(-20.5, -11.5, 23.5, 32.5)],
    [-20.2, 46.2, 2.6, 2, R(-20.5, -11.5, 37.5, 46.5)],
    [-6.6, 53.6, 2.4, 0, R(-7.4, 7.4, 39.6, 54.4)],
    [6.6, 41.0, -0.7, 1, R(-7.4, 7.4, 39.6, 54.4)],
    // ТВ [11], проектор [14], галерея Твин Пикс [15]
    [11.2, 31.0, 2.4, 0, R(10.8, 17.0, 24.8, 31.2)],
    [4.8, 49.0, 2.2, 1, R(4.4, 11.6, 42.4, 49.6)],
    [31.0, 12.0, 0.7, 0, R(29.5, 54.5, 10.5, 35.5)],
    [52.5, 34.0, -2.4, 2, R(29.5, 54.5, 10.5, 35.5)],
    // Плюшевый АД [17]
    [-30.3, -5.2, -2.4, 0, R(-36.6, -29.6, -15.0, -5.0)]
  ];

  let spawnedWorld = false;
  function spawnWorld(scene) {
    if (spawnedWorld) return;
    spawnedWorld = true;
    const metroActive = () => !(window.MetroStation && window.MetroStation.isActive());
    WORLD_SPOTS.forEach(([x, z, r, v, bounds]) => {
      // Если место занято предметом — сдвигаемся внутрь комнаты
      let px = x, pz = z;
      const probe = { box: null };
      for (let k = 0; k < 8 && blockedAt(probe, px, pz); k++) {
        px += ((bounds.minX + bounds.maxX) / 2 - px) * 0.25;
        pz += ((bounds.minZ + bounds.maxZ) / 2 - pz) * 0.25;
      }
      buildMannequin(scene, px, pz, r, v, { ox: 0, oz: 0, bounds, isActive: metroActive });
    });
  }

  function init(scene) {
    if (window.MemoryManager) window.MemoryManager.onAwaken(() => spawnWorld(scene));
  }

  return {
    init,
    spawn: buildMannequin,
    update,
    debug: () => mannequins.map((m) => [+(m.ox + m.x).toFixed(2), +(m.oz + m.z).toFixed(2), m.moves])
  };
})();
