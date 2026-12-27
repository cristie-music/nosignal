/**
 * Модуль комнаты [14]: "Проекторная / Студия звукозаписи"
 * - Черно-белый шевронный пол и бордовые шторы Red Room (кадр 2).
 * - Винтажный плёночный кинопроектор на столе со светящимся лучом и вращающимися бобинами (кадр 2).
 * - Студийный катушечный магнитофон с вращающимися катушками ленты (кадр 1).
 * - Аналоговый синтезатор с клавиатурой на стойке (кадр 3).
 * - Лёгкий дым/пар от аппаратуры.
 */
window.Room14 = (function () {
  // Координаты комнаты 14 по плану: X = 8.0, Z = 46.0, размер 6х6.75м
  const roomCenter = { x: 8.0, z: 46.0 };
  const rotatingReels = [];
  let projectorSpot = null;
  let projectorBeamMesh = null;
  let smokeParticles = null;

  // 1. Черно-белый шевронный пол
  function createBWChevronTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#e8edf5';
    const zigW = 64;
    const zigH = 32;

    for (let y = -zigH; y < 512 + zigH; y += zigH * 2) {
      for (let x = 0; x < 512; x += zigW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + zigW / 2, y + zigH);
        ctx.lineTo(x + zigW, y);
        ctx.lineTo(x + zigW, y + zigH);
        ctx.lineTo(x + zigW / 2, y + zigH * 2);
        ctx.lineTo(x, y + zigH);
        ctx.closePath();
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  // 2. Бордовые складчатые шторы
  function createRedCurtainsTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#38060a');
    grad.addColorStop(0.5, '#6b0d14');
    grad.addColorStop(1, '#38060a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Вертикальные складки
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = 'rgba(10, 0, 2, 0.45)';
      ctx.fillRect(x, 0, 12, 512);
      ctx.fillStyle = 'rgba(255, 80, 100, 0.12)';
      ctx.fillRect(x + 16, 0, 8, 512);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  // 3. Текстура катушки с магнитной лентой (Reel)
  function createReelTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');

    ctx.clearRect(0, 0, 256, 256);

    // Внешний металлический обод
    ctx.strokeStyle = '#c8d0d8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Намотанная темная коричневая лента
    ctx.fillStyle = '#22140d';
    ctx.beginPath();
    ctx.arc(128, 128, 105, 0, Math.PI * 2);
    ctx.fill();

    // Три металлические спицы (классическая катушка студийного магнитофона)
    ctx.strokeStyle = '#dce2e8';
    ctx.lineWidth = 14;
    for (let a = 0; a < 3; a++) {
      const angle = a * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(angle) * 115, 128 + Math.sin(angle) * 115);
      ctx.stroke();
    }

    // Центральная ступица
    ctx.fillStyle = '#4a5058';
    ctx.beginPath();
    ctx.arc(128, 128, 32, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  // 4. Текстура клавиш синтезатора (кадр 3)
  function createSynthKeysTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#e8ecf0';
    ctx.fillRect(0, 0, 512, 128);

    // Белые клавиши
    const keyW = 512 / 24;
    ctx.strokeStyle = '#1a1c20';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      ctx.strokeRect(i * keyW, 0, keyW, 128);
    }

    // Черные клавиши
    ctx.fillStyle = '#111216';
    const blackKeyPattern = [1, 1, 0, 1, 1, 1, 0];
    for (let i = 0; i < 23; i++) {
      if (blackKeyPattern[i % 7]) {
        ctx.fillRect(i * keyW + keyW * 0.65, 0, keyW * 0.7, 78);
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    // --- ПОЛ ---
    const floorMat = new THREE.MeshStandardMaterial({
      map: createBWChevronTexture(),
      roughness: 0.2,
      metalness: 0.25
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 6.5), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // --- БОРДОВЫЕ ШТОРЫ НА СТЕНАХ (КАДР 2) ---
    const curtainMat = new THREE.MeshStandardMaterial({
      map: createRedCurtainsTexture(),
      roughness: 0.85
    });
    const DU = window.DetailUtils;
    const curtainGroup = new THREE.Group();
    const addCurtain = (w, h, x, y, z, rotY) => {
      const m = DU.pleatedCloth(w, h, Math.round(w * 3.5), 0.05, curtainMat);
      m.position.set(x, y, z);
      m.translateZ(0.06);
      m.rotation.y = rotY;
      m.position.set(x + Math.sin(rotY) * 0.06, y, z + Math.cos(rotY) * 0.06);
      curtainGroup.add(m);
    };
    addCurtain(5.8, H, cx, H / 2, cz - 3.25 + 0.05, 0);          // Северная
    addCurtain(5.8, H, cx, H / 2, cz + 3.25 - 0.05, Math.PI);    // Южная
    addCurtain(6.5, H, cx + 2.9 - 0.05, H / 2, cz, -Math.PI / 2);// Восточная
    DU.merge(curtainGroup);
    scene.add(curtainGroup);

    // =========================================================================
    // 1. ВИНТАЖНЫЙ КИНОПРОЕКТОР НА СТОЛЕ (КАДР 2)
    // Стоит у западной стены и светит на восточные шторы
    // =========================================================================
    const tableGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x331c12, roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.5, metalness: 0.8 });

    // Столик под проектор
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.9), woodMat);
    tableTop.position.y = 0.96;
    tableTop.castShadow = true;
    tableGroup.add(tableTop);

    const chrome = DU.mat('r14_chrome', { color: 0xc9ced4, metalness: 0.95, roughness: 0.2 });
    const black = DU.mat('r14_black', { color: 0x0c0d10, roughness: 0.45, metalness: 0.4 });
    for (let dx of [-0.5, 0.5]) {
      for (let dz of [-0.35, 0.35]) {
        const leg = DU.lathe([[0, 0], [0.04, 0], [0.032, 0.06], [0.045, 0.12], [0.03, 0.3], [0.04, 0.55], [0.028, 0.8], [0.045, 0.86], [0.045, 0.92], [0, 0.92]], woodMat, 10);
        leg.position.set(dx, 0, dz);
        tableGroup.add(leg);
      }
    }
    DU.box(tableGroup, 1.1, 0.08, 0.04, woodMat, 0, 0.87, 0.41);
    DU.box(tableGroup, 1.1, 0.08, 0.04, woodMat, 0, 0.87, -0.41);
    DU.box(tableGroup, 1.26, 0.025, 0.96, DU.mat('r14_trim', { color: 0x4a2a18, roughness: 0.55 }), 0, 0.93, 0);

    // Корпус кинопроектора
    const projBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.32), metalMat);
    projBody.position.set(0, 1.21, 0);
    tableGroup.add(projBody);

    // Объектив проектора
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 16), metalMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.28, 1.25, 0);
    tableGroup.add(lens);
    DU.cyl(tableGroup, 0.075, 0.075, 0.03, chrome, 0.24, 1.25, 0, 0, 0, Math.PI / 2, 16);
    DU.cyl(tableGroup, 0.05, 0.055, 0.08, black, 0.39, 1.25, 0, 0, 0, Math.PI / 2, 16);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), DU.basic('r14_glass', { color: 0xe8f4ff, toneMapped: false }));
    glass.position.set(0.432, 1.25, 0);
    glass.rotation.y = Math.PI / 2;
    tableGroup.add(glass);
    for (let k = 0; k < 6; k++) DU.box(tableGroup, 0.3, 0.012, 0.005, black, -0.02, 1.12 + k * 0.035, 0.162);
    DU.cyl(tableGroup, 0.08, 0.09, 0.16, metalMat, -0.12, 1.5, 0, 0, 0, 0, 14);
    for (let k = 0; k < 3; k++) DU.cyl(tableGroup, 0.095, 0.095, 0.012, black, -0.12, 1.45 + k * 0.04, 0, 0, 0, 0, 14);
    [-0.15, 0.15].forEach((rz) => DU.box(tableGroup, 0.03, 0.18, 0.03, metalMat, 0.05, 1.47, rz));
    DU.box(tableGroup, 0.02, 0.2, 0.05, black, 0.18, 1.22, 0.17);

    // Верхняя и задняя бобины проектора с плёнкой
    const reelMat = new THREE.MeshBasicMaterial({
      map: createReelTexture(),
      transparent: true,
      side: THREE.DoubleSide
    });

    const createProjReel = (x, y, z) => {
      const rMesh = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), reelMat);
      rMesh.position.set(x, y, z);
      rMesh.rotation.y = Math.PI / 2;
      tableGroup.add(rMesh);
      rotatingReels.push({ mesh: rMesh, speed: 2.2 });
    };

    createProjReel(0.05, 1.58, -0.15); // Верхняя подающая бобина
    createProjReel(0.05, 1.58, 0.15);  // Приёмная бобина

    tableGroup.children.forEach((c) => { if (rotatingReels.some((r) => r.mesh === c)) c.userData.keep = true; });
    DU.merge(tableGroup);
    tableGroup.position.set(cx - 1.8, 0.05, cz - 0.5);
    scene.add(tableGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - 2.5, 0, cz - 1.1),
        new THREE.Vector3(cx - 1.1, 1.8, cz + 0.1)
      ));
    }

    // Луч проектора (объемный конус света)
    const beamGeo = new THREE.ConeGeometry(1.6, 4.4, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe8f4ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthTest: true
    });
    projectorBeamMesh = new THREE.Mesh(beamGeo, beamMat);
    projectorBeamMesh.rotation.z = -Math.PI / 2;
    projectorBeamMesh.position.set(cx + 0.5, 1.3, cz - 0.5);
    scene.add(projectorBeamMesh);

    // Световой луч проектора
    projectorSpot = new THREE.SpotLight(0xf2f8ff, 3.6);
    projectorSpot.position.set(cx - 1.5, 1.3, cz - 0.5);
    projectorSpot.target.position.set(cx + 2.8, 1.3, cz - 0.5);
    projectorSpot.angle = Math.PI / 4.5;
    projectorSpot.penumbra = 0.5;
    projectorSpot.distance = 7;
    scene.add(projectorSpot);
    scene.add(projectorSpot.target);

    // =========================================================================
    // 2. СТУДИЙНЫЙ КАТУШЕЧНЫЙ МАГНИТОФОН (REEL-TO-REEL) (КАДР 1)
    // Установлен на консоли у северной стены
    // =========================================================================
    const r2rGroup = new THREE.Group();
    const r2rCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.45), woodMat);
    r2rCabinet.position.y = 1.1;
    r2rGroup.add(r2rCabinet);

    // Алюминиевая фронтальная панель магнитофона
    const frontPanelMat = new THREE.MeshStandardMaterial({ color: 0x9ea8b4, roughness: 0.35, metalness: 0.85 });
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.05), frontPanelMat);
    frontPanel.position.set(0, 1.1, 0.22);
    r2rGroup.add(frontPanel);

    // Две большие вращающиеся катушки
    const createTapeReel = (x, y) => {
      const rMesh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), reelMat);
      rMesh.position.set(x, y, 0.26);
      r2rGroup.add(rMesh);
      rotatingReels.push({ mesh: rMesh, speed: 1.6 });
    };

    createTapeReel(-0.32, 1.38); // Левая бобина
    createTapeReel(0.32, 1.38);  // Правая бобина
    // Детали магнитофона: деревянные боковины, ножки, блок головок, ролики, тракт ленты, ручки, клавиши
    [-0.68, 0.68].forEach((sx) => DU.box(r2rGroup, 0.06, 1.44, 0.5, DU.mat('r14_walnut', { color: 0x4a2a14, roughness: 0.45 }), sx, 1.1, 0));
    [-0.55, 0.55].forEach((lx) => [-0.15, 0.15].forEach((lz) => DU.cyl(r2rGroup, 0.03, 0.025, 0.4, black, lx, 0.2, lz, 0, 0, 0, 8)));
    DU.box(r2rGroup, 1.3, 0.05, 0.45, woodMat, 0, 0.38, 0);
    [-0.32, 0.32].forEach((rx) => {
      DU.cyl(r2rGroup, 0.03, 0.03, 0.04, chrome, rx, 1.38, 0.27, Math.PI / 2, 0, 0, 12);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        DU.box(r2rGroup, 0.015, 0.06, 0.01, chrome, rx + Math.cos(a) * 0.03, 1.38 + Math.sin(a) * 0.03, 0.29, 0, 0, a);
      }
    });
    DU.box(r2rGroup, 0.36, 0.12, 0.06, DU.mat('r14_headCover', { color: 0x2a2e35, metalness: 0.7, roughness: 0.35 }), 0, 1.0, 0.27);
    [-0.25, 0.25].forEach((gx) => DU.cyl(r2rGroup, 0.022, 0.022, 0.06, chrome, gx, 1.02, 0.28, Math.PI / 2, 0, 0, 12));
    const tapeMat = DU.mat('r14_tape', { color: 0x2a1a10, roughness: 0.5 });
    DU.box(r2rGroup, 0.5, 0.008, 0.005, tapeMat, 0, 1.08, 0.3);
    DU.box(r2rGroup, 0.008, 0.28, 0.005, tapeMat, -0.48, 1.24, 0.29, 0, 0, 0.5);
    DU.box(r2rGroup, 0.008, 0.28, 0.005, tapeMat, 0.48, 1.24, 0.29, 0, 0, -0.5);
    for (let k = 0; k < 5; k++) {
      DU.cyl(r2rGroup, 0.03, 0.032, 0.035, black, -0.4 + k * 0.2, 0.55, 0.265, Math.PI / 2, 0, 0, 14);
      DU.box(r2rGroup, 0.12, 0.05, 0.04, DU.mat('r14_key', { color: k === 4 ? 0x8a1010 : 0xd8d8d8, roughness: 0.4 }), -0.4 + k * 0.2, 0.86, 0.27);
    }
    DU.box(r2rGroup, 0.22, 0.14, 0.02, chrome, -0.2, 0.72, 0.255);
    DU.box(r2rGroup, 0.22, 0.14, 0.02, chrome, 0.2, 0.72, 0.255);

    // Блок головок и стрелочные индикаторы (VU-метры)
    const vuMat = new THREE.MeshBasicMaterial({ color: 0xffe6a3 });
    const vu1 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.1), vuMat);
    vu1.position.set(-0.2, 0.72, 0.26);
    r2rGroup.add(vu1);
    const vu2 = vu1.clone();
    vu2.position.x = 0.2;
    r2rGroup.add(vu2);

    r2rGroup.children.forEach((c) => { if (rotatingReels.some((r) => r.mesh === c) || c.material === vuMat) c.userData.keep = true; });
    DU.merge(r2rGroup);
    r2rGroup.position.set(cx + 0.8, 0.05, cz - 2.85);
    scene.add(r2rGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx + 0.1, 0, cz - 3.2),
        new THREE.Vector3(cx + 1.5, 2.0, cz - 2.5)
      ));
    }

    // =========================================================================
    // 3. АНАЛОГОВЫЙ КЛАВИШНЫЙ СИНТЕЗАТОР (КАДР 3)
    // Стоит на стойке у южной стены
    // =========================================================================
    const synthGroup = new THREE.Group();
    const synthBaseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.6 });

    // Подставка под синтезатор (X-стойка)
    const standMat = new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.8 });
    const standLeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), standMat);
    standLeg1.rotation.z = 0.35;
    standLeg1.position.set(-0.2, 0.48, 0);
    synthGroup.add(standLeg1);

    const standLeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), standMat);
    standLeg2.rotation.z = -0.35;
    standLeg2.position.set(0.2, 0.48, 0);
    synthGroup.add(standLeg2);

    // Корпус синтезатора
    const synthBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.55), synthBaseMat);
    synthBody.position.y = 0.96;
    synthGroup.add(synthBody);

    // Клавиатура (белые и чёрные клавиши)
    const keysMat = new THREE.MeshBasicMaterial({ map: createSynthKeysTexture() });
    const keysMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.26), keysMat);
    keysMesh.rotation.x = -Math.PI / 2;
    keysMesh.position.set(0, 1.03, 0.12);
    synthGroup.add(keysMesh);

    // Панель управления синтезатора (ручки, крутилки)
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x28201a, roughness: 0.7 });
    const synthPanel = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.08, 0.22), panelMat);
    synthPanel.position.set(0, 1.04, -0.12);
    synthPanel.rotation.x = 0.15;
    synthGroup.add(synthPanel);
    // Детали синтезатора: деревянные щёчки, ряды ручек и фейдеров, колёса, перекладина стойки, кабель
    [-0.73, 0.73].forEach((sx) => DU.box(synthGroup, 0.06, 0.18, 0.58, DU.mat('r14_walnut', { color: 0x4a2a14, roughness: 0.45 }), sx, 0.99, 0));
    const knobMat = DU.mat('r14_knob', { color: 0xe8e2d0, roughness: 0.4 });
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 12; k++) {
        DU.cyl(synthGroup, 0.018, 0.02, 0.025, knobMat, -0.55 + k * 0.1, 1.1 - row * 0.012, -0.16 + row * 0.07, 0.15, 0, 0, 10);
      }
    }
    for (let k = 0; k < 6; k++) {
      DU.box(synthGroup, 0.012, 0.005, 0.08, black, 0.2 + k * 0.07, 1.085, -0.1);
      DU.box(synthGroup, 0.03, 0.02, 0.02, DU.mat('r14_fader', { color: 0xf2c230, roughness: 0.4 }), 0.2 + k * 0.07, 1.095, -0.12 + (k % 3) * 0.02);
    }
    [-0.62, -0.56].forEach((wx) => {
      DU.cyl(synthGroup, 0.035, 0.035, 0.022, black, wx, 1.03, 0.12, 0, 0, Math.PI / 2, 14);
    });
    DU.cyl(synthGroup, 0.02, 0.02, 0.46, standMat, 0, 0.48, 0, 0, 0, Math.PI / 2, 8);
    DU.cyl(synthGroup, 0.008, 0.008, 1.0, black, 0.5, 0.5, -0.25, 0.3, 0, 0.1, 5);

    DU.merge(synthGroup);
    synthGroup.position.set(cx + 0.8, 0.05, cz + 2.4);
    synthGroup.rotation.y = Math.PI; // повернут клавишами внутрь зала
    scene.add(synthGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx + 0.1, 0, cz + 2.0),
        new THREE.Vector3(cx + 1.5, 1.4, cz + 2.8)
      ));
    }

    // =========================================================================
    // 4. ДЫМ / ТУМАН ОТ АППАРАТУРЫ (КАДР 1)
    // =========================================================================
    const smokeCount = 120;
    const smokeGeo = new THREE.BufferGeometry();
    const sPositions = new Float32Array(smokeCount * 3);
    const sVels = new Float32Array(smokeCount * 3);

    for (let i = 0; i < smokeCount; i++) {
      sPositions[i * 3 + 0] = cx + 0.8 + (Math.random() - 0.5) * 0.8;
      sPositions[i * 3 + 1] = 1.3 + Math.random() * 0.8;
      sPositions[i * 3 + 2] = cz - 2.8 + (Math.random() - 0.5) * 0.6;

      sVels[i * 3 + 0] = (Math.random() - 0.5) * 0.008;
      sVels[i * 3 + 1] = 0.004 + Math.random() * 0.008;
      sVels[i * 3 + 2] = (Math.random() - 0.5) * 0.008;
    }

    smokeGeo.setAttribute('position', new THREE.BufferAttribute(sPositions, 3));
    const smokeMat = new THREE.PointsMaterial({
      color: 0xc8d8e8,
      size: 0.18,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthTest: true
    });
    smokeParticles = new THREE.Points(smokeGeo, smokeMat);
    scene.add(smokeParticles);
    smokeParticles.userData = { sVels };
  }

  function update(delta, time) {
    const t = time * 0.001;

    // Вращение бобин проектора и катушек магнитофона
    rotatingReels.forEach((r) => {
      r.mesh.rotation.z += delta * r.speed;
    });

    // Мерцание луча кинопроектора
    if (projectorSpot && projectorBeamMesh) {
      const flicker = 0.24 + Math.sin(t * 18.0) * 0.04 + (Math.random() > 0.9 ? 0.06 : 0);
      projectorBeamMesh.material.opacity = flicker;
      projectorSpot.intensity = 3.4 + Math.sin(t * 15.0) * 0.3;
    }

    // Движение дыма
    if (smokeParticles) {
      const pos = smokeParticles.geometry.attributes.position.array;
      const vels = smokeParticles.userData.sVels;
      const count = pos.length / 3;

      for (let i = 0; i < count; i++) {
        pos[i * 3 + 0] += vels[i * 3 + 0];
        pos[i * 3 + 1] += vels[i * 3 + 1];
        pos[i * 3 + 2] += vels[i * 3 + 2];

        if (pos[i * 3 + 1] > 2.8) {
          pos[i * 3 + 1] = 1.3;
          pos[i * 3 + 0] = roomCenter.x + 0.8 + (Math.random() - 0.5) * 0.6;
          pos[i * 3 + 2] = roomCenter.z - 2.8 + (Math.random() - 0.5) * 0.5;
        }
      }
      smokeParticles.geometry.attributes.position.needsUpdate = true;
    }
  }

  return { init, update };
})();