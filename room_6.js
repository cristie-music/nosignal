/**
 * Модуль комнаты [6]: "Крипта / Зал с гробом"
 * - Каменная кладка стен из массивных блоков.
 * - Чёрный ступенчатый деревянный гроб в центре на постаменте.
 * - Подвесные готические фонари под потолком.
 * - Зловещие анимированные тени с когтистыми руками на стенах.
 * - Интерактивность [E]:
 *    Активация гроба -> «Гроб? Неужели я решилась? Нет, не может быть! Я думаю это знак..» + ban.wav
 * - Звук играет строго у гроба и плавно затухает до нуля при отдалении (даже в коридоре).
 */
window.Room6 = (function () {
  const roomCenter = { x: 8.0, z: 6.375 };
  const shadowMeshes = [];
  let lanternLight = null;

  const COFFIN_INTERACT = {
    id: 'coffin',
    title: 'ДРЕВНИЙ ГРОБ',
    promptText: '[ E ] ОСМОТРЕТЬ ГРОБ',
    phrase: 'Гроб? Неужели я решилась? Нет, не может быть! Я думаю это знак..',
    audio: 'ban.wav',
    pos: new THREE.Vector3(8.0, 1.0, 6.375),
    radius: 2.5
  };

  let coffinAudio = null;
  let activeSpeechTimer = null;
  let isHovered = false;

  let uiPrompt = null;
  let uiSubBox = null;
  let uiSubTitle = null;
  let uiSubText = null;

  function ensureUI() {
    if (uiPrompt && uiSubBox) return;

    let p = document.getElementById('room6-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'room6-prompt-tag';
      p.style.cssText = `
        display: none;
        position: fixed;
        top: 55%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(10, 12, 18, 0.95);
        border: 2px solid #ffd166;
        box-shadow: 0 0 20px rgba(255, 209, 102, 0.7);
        color: #ffea9f;
        padding: 9px 22px;
        font-size: 14px;
        letter-spacing: 2px;
        text-transform: uppercase;
        pointer-events: none;
        z-index: 10000;
        font-family: monospace;
        font-weight: bold;
      `;
      document.body.appendChild(p);
    }
    uiPrompt = p;

    let s = document.getElementById('room6-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'room6-subtitles-tag';
      s.style.cssText = `
        display: none;
        position: fixed;
        bottom: 75px;
        left: 50%;
        transform: translateX(-50%);
        max-width: 820px;
        width: 88%;
        background: rgba(12, 8, 10, 0.96);
        color: #f0f4f8;
        border-left: 4px solid #b5121e;
        border-right: 4px solid #b5121e;
        padding: 16px 24px;
        font-size: 16px;
        line-height: 1.5;
        text-align: center;
        letter-spacing: 0.8px;
        box-shadow: 0 0 30px rgba(0, 0, 0, 0.95);
        pointer-events: none;
        z-index: 10000;
        font-family: monospace;
        box-sizing: border-box;
      `;

      const t = document.createElement('div');
      t.id = 'room6-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'room6-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('room6-sub-title-tag');
    uiSubText = document.getElementById('room6-sub-text-tag');
  }

  function createStoneBlocksTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#222329';
    ctx.fillRect(0, 0, 512, 512);

    const blockH = 64;
    const blockW = 128;

    for (let y = 0; y < 512; y += blockH) {
      const isShift = (y / blockH) % 2 === 1;
      const offsetX = isShift ? blockW / 2 : 0;

      for (let x = -blockW / 2; x < 512 + blockW; x += blockW) {
        const bx = x + offsetX;
        const shade = Math.floor(Math.random() * 20 - 10);
        ctx.fillStyle = `rgb(${40 + shade}, ${42 + shade}, ${46 + shade})`;
        ctx.fillRect(bx + 2, y + 2, blockW - 4, blockH - 4);

        for (let i = 0; i < 400; i++) {
          ctx.fillStyle = `rgba(0, 0, 0, 0.15)`;
          ctx.fillRect(bx + 4 + Math.random() * (blockW - 8), y + 4 + Math.random() * (blockH - 8), 2, 2);
        }

        ctx.fillStyle = '#0f1014';
        ctx.fillRect(bx, y, blockW, 2);
        ctx.fillRect(bx, y, 2, blockH);
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function createShadowSilhouetteTexture(flip = false) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 512, 1024);

    if (flip) {
      ctx.translate(512, 0);
      ctx.scale(-1, 1);
    }

    ctx.fillStyle = 'rgba(5, 5, 8, 0.88)';
    ctx.filter = 'blur(6px)';

    ctx.beginPath();
    ctx.ellipse(256, 580, 85, 230, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(256, 260, 55, 75, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 42;
    ctx.strokeStyle = 'rgba(5, 5, 8, 0.88)';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(210, 420);
    ctx.quadraticCurveTo(110, 360, 95, 220);
    ctx.stroke();

    for (let angle of [-0.4, -0.2, 0, 0.2, 0.4]) {
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(95, 220);
      ctx.lineTo(95 + Math.sin(angle) * 75, 220 - Math.cos(angle) * 75);
      ctx.stroke();
    }

    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.moveTo(300, 420);
    ctx.quadraticCurveTo(400, 350, 415, 210);
    ctx.stroke();

    for (let angle of [-0.4, -0.2, 0, 0.2, 0.4]) {
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(415, 210);
      ctx.lineTo(415 + Math.sin(angle) * 75, 210 - Math.cos(angle) * 75);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    const stoneTex = createStoneBlocksTexture();
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.9,
      metalness: 0.05
    });

    const stoneFloorMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.85
    });

    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 6.5), stoneFloorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, 0.055, cz);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const addStoneWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), stoneWallMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      scene.add(m);
    };

    addStoneWall(5.8, H, cx, H / 2, cz - 3.25 + 0.05, 0);
    addStoneWall(6.5, H, cx - 2.9 + 0.05, H / 2, cz, Math.PI / 2);
    addStoneWall(6.5, H, cx + 2.9 - 0.05, H / 2, cz, -Math.PI / 2);

    // Гроб
    const coffinGroup = new THREE.Group();
    const coffinWoodMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0d,
      roughness: 0.25,
      metalness: 0.2
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0x736340,
      metalness: 0.85,
      roughness: 0.35
    });

    const DU = window.DetailUtils;
    const standMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.9 });
    const ironMat = DU.mat('r6_iron', { color: 0x1a1b1f, metalness: 0.75, roughness: 0.45 });
    const satinMat = DU.mat('r6_satin', { color: 0x5a0a12, roughness: 0.4, metalness: 0.1 });

    // Кованые козлы под гробом
    [-1.0, 1.0].forEach((sz) => {
      DU.box(coffinGroup, 1.1, 0.08, 0.3, standMat, 0, 0.33, sz);
      [-0.45, 0.45].forEach((lx) => {
        const leg = DU.box(coffinGroup, 0.06, 0.42, 0.06, ironMat, lx, 0.17, sz);
        leg.rotation.z = lx > 0 ? -0.2 : 0.2;
        DU.sphere(coffinGroup, 0.04, ironMat, lx * 1.1, 0.02, sz, 1, 0.6, 1, 8);
      });
      DU.box(coffinGroup, 0.9, 0.03, 0.03, ironMat, 0, 0.12, sz);
    });

    // Шестигранный гроб: корпус по контуру «плечи → ноги»
    const outline = (sc) => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.38 * sc, -1.6 * sc);
      sh.lineTo(0.38 * sc, -1.6 * sc);
      sh.lineTo(0.62 * sc, 0.75 * sc);
      sh.lineTo(0.42 * sc, 1.6 * sc);
      sh.lineTo(-0.42 * sc, 1.6 * sc);
      sh.lineTo(-0.62 * sc, 0.75 * sc);
      sh.closePath();
      return sh;
    };
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1), { depth: 0.55, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), coffinWoodMat);
    body.rotation.x = -Math.PI / 2;
    body.position.y = 0.4;
    body.castShadow = true;
    coffinGroup.add(body);
    // Цоколь и молдинг по низу
    const plinth = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1.04), { depth: 0.06, bevelEnabled: false }), coffinWoodMat);
    plinth.rotation.x = -Math.PI / 2;
    plinth.position.y = 0.38;
    coffinGroup.add(plinth);
    // Крышка: два уровня + приподнятая филёнка
    const lid1 = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1.02), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }), coffinWoodMat);
    lid1.rotation.x = -Math.PI / 2;
    lid1.position.y = 0.98;
    lid1.castShadow = true;
    coffinGroup.add(lid1);
    const lid2 = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0.82), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), coffinWoodMat);
    lid2.rotation.x = -Math.PI / 2;
    lid2.position.y = 1.1;
    lid2.castShadow = true;
    coffinGroup.add(lid2);
    // Латунные ручки на кронштейнах (сам гроб — просто чёрный, без креста и накладок)
    for (let z of [-0.9, 0.0, 0.9]) {
      const w = z < -0.5 ? 0.585 : (z > 0.5 ? 0.45 : 0.545);
      [-1, 1].forEach((sd) => {
        DU.box(coffinGroup, 0.03, 0.06, 0.06, brassMat, sd * (w + 0.03), 0.68, z - 0.2);
        DU.box(coffinGroup, 0.03, 0.06, 0.06, brassMat, sd * (w + 0.03), 0.68, z + 0.2);
        DU.cyl(coffinGroup, 0.018, 0.018, 0.44, brassMat, sd * (w + 0.08), 0.64, z, Math.PI / 2, 0, 0, 8);
      });
    }
    // Увядшие розы на крышке
    const roseMat = DU.mat('r6_rose', { color: 0x4a0610, roughness: 0.7 });
    const stemMat = DU.mat('r6_stem', { color: 0x1c2410, roughness: 0.8 });
    for (let k = 0; k < 5; k++) {
      const rx = -0.12 + k * 0.06, rz = -0.75 + (k % 2) * 0.08;
      DU.cyl(coffinGroup, 0.005, 0.005, 0.4, stemMat, rx + 0.1, 1.25, rz + 0.2, Math.PI / 2, 0.3 - k * 0.15, 0, 4);
      DU.sphere(coffinGroup, 0.035, roseMat, rx, 1.26, rz, 1, 0.8, 1, 8);
    }
    DU.box(coffinGroup, 0.2, 0.01, 0.04, satinMat, 0.05, 1.25, -0.55);
    DU.merge(coffinGroup);
    coffinGroup.position.set(cx, 0.05, cz);
    scene.add(coffinGroup);

    // Угловые полуколонны из камня и напольные подсвечники со свечами
    const crypt = new THREE.Group();
    const stoneCol = DU.mat('r6_stoneCol', { color: 0x2a2d33, roughness: 0.95 });
    [[-1, -1], [1, -1]].forEach(([sx, sz]) => {
      const x = cx + sx * 2.7, z = cz + sz * 3.05;
      DU.box(crypt, 0.5, 0.3, 0.5, stoneCol, x, 0.15, z);
      DU.cyl(crypt, 0.18, 0.2, H - 0.9, stoneCol, x, 0.3 + (H - 0.9) / 2, z, 0, 0, 0, 12);
      DU.box(crypt, 0.5, 0.3, 0.5, stoneCol, x, H - 0.45, z);
    });
    [[-1.7, -2.2], [1.7, -2.2], [-1.7, 2.2], [1.7, 2.2]].forEach(([dx, dz]) => {
      const stand = DU.lathe([[0, 0], [0.18, 0], [0.16, 0.04], [0.05, 0.1], [0.025, 0.2], [0.02, 1.1], [0.04, 1.15], [0.1, 1.2], [0.1, 1.22], [0, 1.22]], ironMat, 10);
      stand.position.set(cx + dx, 0.05, cz + dz);
      crypt.add(stand);
      DU.candle(crypt, cx + dx, 1.27, cz + dz, 0.26, 0.035);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        DU.box(crypt, 0.02, 0.02, 0.22, ironMat, cx + dx + Math.cos(a) * 0.1, 0.12, cz + dz + Math.sin(a) * 0.1, 0.35, -a + Math.PI / 2, 0);
      }
    });
    DU.merge(crypt);
    scene.add(crypt);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - 0.75, 0, cz - 1.8),
        new THREE.Vector3(cx + 0.75, 1.8, cz + 1.8)
      ));
    }

    // Подвесные фонари
    const metalCageMat = new THREE.MeshStandardMaterial({ color: 0x121418, metalness: 0.85, roughness: 0.4 });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xedf7ff,
      emissive: 0xd6eeff,
      emissiveIntensity: 0.9,
      roughness: 0.1
    });

    function createCeilingLantern(x, y, z) {
      const group = new THREE.Group();
      const DUl = window.DetailUtils;
      // Цепь из звеньев
      const links = Math.floor((H - y) / 0.07);
      for (let k = 0; k < links; k++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 4, 10), metalCageMat);
        link.position.y = 0.2 + k * 0.07;
        link.rotation.y = k % 2 ? Math.PI / 2 : 0;
        link.scale.set(1, 1.4, 1);
        group.add(link);
      }
      // Шестигранный фонарь: стекло, рёбра каркаса, крыша-шатёр, шпиль, кольцо и днище с капелью
      const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.55, 6, 1, true), lanternGlassMat);
      lanternBody.position.y = -0.28;
      lanternBody.userData.keep = true;
      group.add(lanternBody);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const rib = DUl.box(group, 0.025, 0.58, 0.025, metalCageMat, Math.cos(a) * 0.18, -0.28, Math.sin(a) * 0.18);
        rib.lookAt(new THREE.Vector3(Math.cos(a) * 0.12, -0.6, Math.sin(a) * 0.12));
        rib.rotateX(Math.PI / 2);
      }
      DUl.cyl(group, 0.235, 0.235, 0.04, metalCageMat, 0, -0.01, 0, 0, 0, 0, 6);
      DUl.cyl(group, 0.15, 0.15, 0.04, metalCageMat, 0, -0.56, 0, 0, 0, 0, 6);
      const lid = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 6), metalCageMat);
      lid.position.y = 0.11;
      group.add(lid);
      DUl.cyl(group, 0.012, 0.02, 0.18, metalCageMat, 0, 0.3, 0, 0, 0, 0, 6);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 12), metalCageMat);
      ring.position.y = 0.42;
      group.add(ring);
      const drip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), metalCageMat);
      drip.rotation.x = Math.PI;
      drip.position.y = -0.65;
      group.add(drip);
      DUl.merge(group);
      group.position.set(x, y, z);
      scene.add(group);
    }

    createCeilingLantern(cx, 3.4, cz - 0.8);
    createCeilingLantern(cx, 3.1, cz + 1.1);

    lanternLight = new THREE.PointLight(0xbad7f5, 1.8, 11);
    lanternLight.position.set(cx, 3.0, cz);
    lanternLight.castShadow = true;
    scene.add(lanternLight);

    // Тени на стенах
    const shadowMat1 = new THREE.MeshBasicMaterial({
      map: createShadowSilhouetteTexture(false),
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });
    const shadowMat2 = new THREE.MeshBasicMaterial({
      map: createShadowSilhouetteTexture(true),
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });

    function addWallShadow(w, h, x, y, z, rotY, mat) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      scene.add(m);
      shadowMeshes.push({
        mesh: m,
        baseY: y,
        phase: Math.random() * Math.PI * 2
      });
    }

    addWallShadow(2.4, 4.0, cx - 2.88, 2.1, cz - 1.2, Math.PI / 2, shadowMat1);
    addWallShadow(2.1, 3.6, cx - 2.88, 2.0, cz + 1.6, Math.PI / 2, shadowMat2);
    addWallShadow(2.4, 4.0, cx + 2.88, 2.1, cz - 0.5, -Math.PI / 2, shadowMat2);
    addWallShadow(2.1, 3.6, cx + 2.88, 2.0, cz + 1.8, -Math.PI / 2, shadowMat1);
    addWallShadow(2.5, 4.2, cx, 2.2, cz - 3.22, 0, shadowMat1);

    coffinAudio = new Audio(COFFIN_INTERACT.audio);
    coffinAudio.preload = 'auto';

    ensureUI();
  }

  function startAudioOnUserGesture() {
    if (coffinAudio) {
      coffinAudio.play().then(() => {
        coffinAudio.pause();
        coffinAudio.currentTime = 0;
      }).catch(() => {});
    }
  }

  function onInteract() {
    if (!isHovered) return false;
    if (window.MemoryManager) window.MemoryManager.recall('room6:coffin');

    if (coffinAudio) {
      coffinAudio.currentTime = 0;
      coffinAudio.volume = 1.0;
      coffinAudio.play().catch(() => {});
    }

    ensureUI();
    if (uiSubBox && uiSubTitle && uiSubText) {
      uiSubTitle.textContent = COFFIN_INTERACT.title;
      uiSubText.textContent = `«${COFFIN_INTERACT.phrase}»`;
      uiSubBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  function update(delta, time, camera) {
    if (lanternLight) {
      lanternLight.intensity = 1.7 + Math.sin(time * 0.005) * 0.15;
    }

    shadowMeshes.forEach((s) => {
      s.mesh.position.y = s.baseY + Math.sin(time * 0.002 + s.phase) * 0.04;
      s.mesh.scale.x = 1.0 + Math.sin(time * 0.0025 + s.phase) * 0.03;
    });

    if (camera) {
      ensureUI();

      const cp = camera.position;
      const dx = cp.x - COFFIN_INTERACT.pos.x;
      const dz = cp.z - COFFIN_INTERACT.pos.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);

      // =========================================================================
      // 1. ПОЗИЦИОННОЕ ЗАТУХАНИЕ ЗВУКА ГРОБА (РАБОТАЕТ ВСЕГДА И ВЕЗДЕ)
      // =========================================================================
      if (coffinAudio && !coffinAudio.paused) {
        const minDist = 1.8; // В радиусе 1.8м максимальная громкость
        const maxDist = 6.0; // Дальше 6 метров звук полностью затихает до 0

        if (distXZ <= minDist) {
          coffinAudio.volume = 1.0;
        } else if (distXZ > minDist && distXZ < maxDist) {
          const factor = 1.0 - (distXZ - minDist) / (maxDist - minDist);
          coffinAudio.volume = Math.max(0, Math.min(1, factor));
        } else {
          coffinAudio.volume = 0;
        }
      }

      // =========================================================================
      // 2. ПРОВЕРКА ПОДХОДА К ГРОБУ (ТОЛЬКО ВНУТРИ САМОЙ КОМНАТЫ 6)
      // =========================================================================
      if (cp.x < 5.1 || cp.x > 11.0 || cp.z > 9.75 || cp.z < 3.0) {
        isHovered = false;
        if (uiPrompt) uiPrompt.style.display = 'none';
        return;
      }

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      const toObj = new THREE.Vector3(COFFIN_INTERACT.pos.x - cp.x, 0, COFFIN_INTERACT.pos.z - cp.z).normalize();
      const dot = camDir.dot(toObj);

      if (distXZ <= COFFIN_INTERACT.radius && (dot > 0.45 || distXZ < 1.6)) {
        isHovered = true;
        if (uiPrompt) {
          uiPrompt.textContent = COFFIN_INTERACT.promptText;
          uiPrompt.style.display = 'block';
        }
      } else {
        isHovered = false;
        if (uiPrompt) {
          uiPrompt.style.display = 'none';
        }
      }
    }
  }

  if (window.MemoryManager) window.MemoryManager.register('room6:coffin');

  return { init, update, onInteract, startAudioOnUserGesture };
})();