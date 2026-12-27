/**
 * Модуль комнаты 4: "Твин Пикс комната с диваном и статуями"
 * - Красный бархатный занавес на стенах.
 * - Шевронный зигзагообразный пол Twin Peaks.
 * - Красный бархатный диван, кресла и столик.
 * - Расколотая тарелка, чашка черного кофе и таинственный светящийся конверт на столе.
 * - Белые мраморные пьедесталы и статуи.
 * - Камин с анимированным живым огнем.
 * - Размытые полупрозрачные темные силуэты-призраки в углах.
 * - Интерактивность [E]: Чтение письма на столе (без звука).
 */
window.Room4 = (function () {
  const roomCenter = { x: 0, z: 28 };
  const roomSize = 14;
  let fireLight = null;
  const ghosts = [];
  let letterGlowRing = null;

  // Координаты журнального столика в мировом пространстве:
  // tableGroup находится в cx = 0, cz - 1.2 = 28 - 1.2 = 26.8
  const ENVELOPE_INTERACT = {
    id: 'envelope',
    title: 'ПИСЬМО В КОНВЕРТЕ',
    promptText: '[ E ] ПРОЧЕСТЬ ПИСЬМО',
    phrase: 'Все еще есть другой путь.. Окунись, подумай, здесь все связано с тобой..',
    audio: null,
    pos: new THREE.Vector3(0.0, 0.65, 26.8),
    radius: 2.8
  };

  let activeSpeechTimer = null;
  let isHovered = false;

  let uiPrompt = null;
  let uiSubBox = null;
  let uiSubTitle = null;
  let uiSubText = null;

  function ensureUI() {
    if (uiPrompt && uiSubBox) return;

    let p = document.getElementById('room4-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'room4-prompt-tag';
      p.style.cssText = `
        display: none;
        position: fixed;
        top: 55%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(12, 14, 20, 0.95);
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

    let s = document.getElementById('room4-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'room4-subtitles-tag';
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
      t.id = 'room4-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'room4-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('room4-sub-title-tag');
    uiSubText = document.getElementById('room4-sub-text-tag');
  }

  // 1. Процедурная текстура шеврона Твин Пикс
  function createChevronTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#1c130d';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#bda080';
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
    tex.repeat.set(4, 4);
    return tex;
  }

  // 2. Нормали для складок штор
  function createCurtainNormalMap() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgb(128, 128, 255)';
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x++) {
      const angle = (x / 20) * Math.PI * 2;
      const nx = Math.floor(128 + Math.sin(angle) * 75);
      ctx.fillStyle = `rgb(${nx}, 128, 240)`;
      ctx.fillRect(x, 0, 1, 256);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 1);
    return tex;
  }

  // 3. Текстура треснувшей тарелки
  function createBrokenPlateTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    ctx.fillStyle = '#eaeaea';
    ctx.beginPath();
    ctx.arc(128, 128, 115, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 75, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#221510';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 15);
    ctx.lineTo(138, 65);
    ctx.lineTo(122, 125);
    ctx.lineTo(142, 185);
    ctx.lineTo(128, 240);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  // 4. Высококонтрастная текстура конверта с видимым текстом и сургучом
  function createEnvelopeTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 360;
    const ctx = cv.getContext('2d');

    // Чистый светлый пергамент
    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(0, 0, 512, 360);

    // Пятна старины
    for (let i = 0; i < 4000; i++) {
      const v = Math.random() * 20 - 10;
      ctx.fillStyle = `rgba(${180 + v}, ${160 + v}, ${120 + v}, 0.15)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 360, 2, 2);
    }

    // Линии створок конверта
    ctx.strokeStyle = '#8a6e4b';
    ctx.lineWidth = 5;

    // Нижние диагонали
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(256, 185);
    ctx.lineTo(512, 360);
    ctx.stroke();

    // Верхний клапан
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 185);
    ctx.lineTo(512, 0);
    ctx.stroke();

    // Контурная рамка
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 352);

    // Сургучная печать
    ctx.fillStyle = '#b8141b';
    ctx.beginPath();
    ctx.arc(256, 185, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7a070c';
    ctx.beginPath();
    ctx.arc(256, 185, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TOP SECRET', 256, 320);

    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    // --- ПОЛ ТВИН ПИКС ---
    const chevronMat = new THREE.MeshStandardMaterial({
      map: createChevronTexture(),
      roughness: 0.7
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 13.8), chevronMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, 0.055, cz);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // --- КРАСНЫЕ БАРХАТНЫЕ ЗАВЕСЫ НА СТЕНАХ ---
    const redVelvetMat = new THREE.MeshStandardMaterial({
      color: 0x820c15,
      normalMap: createCurtainNormalMap(),
      roughness: 0.9,
      metalness: 0.02
    });

    const DU = window.DetailUtils;
    const drapes = new THREE.Group();
    const addDrape = (w, h, x, y, z, rotY) => {
      const mesh = DU.pleatedCloth(w, h, Math.round(w * 4), 0.07, redVelvetMat, null, 0);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      drapes.add(mesh);
    };
    addDrape(4.8, H, cx - 4.5, H / 2, cz - 6.7, 0);
    addDrape(4.8, H, cx + 4.5, H / 2, cz - 6.7, 0);
    addDrape(4.8, H, cx - 4.5, H / 2, cz + 6.7, Math.PI);
    addDrape(4.8, H, cx + 4.5, H / 2, cz + 6.7, Math.PI);
    addDrape(5.0, H, cx - 6.7, H / 2, cz - 4.3, Math.PI / 2);
    addDrape(5.0, H, cx - 6.7, H / 2, cz + 4.3, Math.PI / 2);
    addDrape(5.0, H, cx + 6.7, H / 2, cz - 4.3, -Math.PI / 2);
    addDrape(5.0, H, cx + 6.7, H / 2, cz + 4.3, -Math.PI / 2);
    DU.merge(drapes);
    scene.add(drapes);

    // --- КРАСНЫЙ БАРХАТНЫЙ ДИВАН ---
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x9e111a, roughness: 0.85 });
    const sofaDarkMat = new THREE.MeshStandardMaterial({ color: 0x5a070c, roughness: 0.9 });

    const sofaGroup = new THREE.Group();
    const buttonMat = DU.mat('r4_button', { color: 0x4a050a, roughness: 0.6 });
    const legWood = DU.mat('r4_legWood', { color: 0x1a0c06, roughness: 0.45 });
    const brassMat = DU.mat('r4_brass', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 });
    const turnedLeg = [[0, 0], [0.035, 0], [0.03, 0.03], [0.045, 0.06], [0.04, 0.12], [0.05, 0.14], [0, 0.14]];

    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 1.1), sofaDarkMat);
    baseMesh.position.y = 0.3;
    baseMesh.castShadow = true;
    sofaGroup.add(baseMesh);
    DU.cyl(sofaGroup, 0.018, 0.018, 3.62, sofaMat, 0, 0.48, 0.55, 0, 0, Math.PI / 2, 8);   // кант
    DU.cyl(sofaGroup, 0.018, 0.018, 3.62, sofaMat, 0, 0.12, 0.55, 0, 0, Math.PI / 2, 8);
    // Подушки сиденья со скруглённым передом и кантом
    for (let i = 0; i < 3; i++) {
      const x = -1.18 + i * 1.18;
      DU.box(sofaGroup, 1.12, 0.18, 0.88, sofaMat, x, 0.57, 0.02);
      DU.cyl(sofaGroup, 0.09, 0.09, 1.12, sofaMat, x, 0.57, 0.46, 0, 0, Math.PI / 2, 12);
      DU.cyl(sofaGroup, 0.012, 0.012, 1.12, sofaDarkMat, x, 0.66, 0.48, 0, 0, Math.PI / 2, 6);
    }
    // Спинка с каретной стяжкой и валиком
    const back = new THREE.Group();
    DU.box(back, 3.2, 0.9, 0.3, sofaMat, 0, 0, 0);
    DU.cyl(back, 0.16, 0.16, 3.2, sofaMat, 0, 0.45, 0.02, 0, 0, Math.PI / 2, 14);
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 9; k++) {
        const bx = -1.4 + k * 0.35 + (row % 2 ? 0.175 : 0);
        if (bx > 1.45) continue;
        DU.sphere(back, 0.022, buttonMat, bx, -0.25 + row * 0.25, 0.155, 1, 1, 0.6, 8);
      }
    }
    back.position.set(0, 1.0, -0.4);
    back.rotation.x = 0.08;
    sofaGroup.add(back);
    // Подлокотники-валики
    [-1, 1].forEach((side) => {
      DU.box(sofaGroup, 0.3, 0.55, 1.1, sofaMat, side * 1.7, 0.6, 0);
      DU.cyl(sofaGroup, 0.2, 0.2, 1.14, sofaMat, side * 1.72, 0.88, 0, Math.PI / 2, 0, 0, 16);
      const scroll = DU.cyl(sofaGroup, 0.2, 0.2, 0.04, sofaDarkMat, side * 1.72, 0.88, 0.57, Math.PI / 2, 0, 0, 16);
      scroll.castShadow = false;
      DU.sphere(sofaGroup, 0.05, buttonMat, side * 1.72, 0.88, 0.6, 1, 1, 0.5, 10);
    });
    // Точёные ножки с латунными колёсиками и декоративные подушки
    [[-1.7, -0.45], [-1.7, 0.45], [1.7, -0.45], [1.7, 0.45], [0, 0.45], [0, -0.45]].forEach(([lx, lz]) => {
      const leg = DU.lathe(turnedLeg, legWood, 10);
      leg.position.set(lx, -0.02, lz);
      sofaGroup.add(leg);
      DU.sphere(sofaGroup, 0.025, brassMat, lx, 0.0, lz, 1, 0.8, 1, 8);
    });
    const pillowMat = DU.mat('r4_pillow', { color: 0x1c1c1c, roughness: 0.9 });
    [-1.25, 1.25].forEach((px, i) => {
      const pil = DU.sphere(sofaGroup, 0.3, i ? pillowMat : sofaDarkMat, px, 0.8, -0.15, 1, 0.9, 0.35, 14);
      pil.rotation.set(-0.3, 0, i ? 0.2 : -0.2);
    });
    DU.merge(sofaGroup);
    sofaGroup.position.set(cx, 0.05, cz - 2.8);
    scene.add(sofaGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - 2.1, 0, cz - 3.5),
        new THREE.Vector3(cx + 2.1, 1.6, cz - 2.1)
      ));
    }

    // --- КРЕСЛА ---
    function createArmchair(x, z, rotY) {
      const chair = new THREE.Group();
      DU.box(chair, 1.0, 0.3, 0.95, sofaDarkMat, 0, 0.27, 0);
      DU.box(chair, 0.62, 0.16, 0.78, sofaMat, 0, 0.5, 0.06);
      DU.cyl(chair, 0.08, 0.08, 0.62, sofaMat, 0, 0.5, 0.44, 0, 0, Math.PI / 2, 12);
      // Высокая спинка с «ушами», стяжкой и валиком
      const back = new THREE.Group();
      DU.box(back, 0.86, 0.95, 0.22, sofaMat, 0, 0, 0);
      DU.cyl(back, 0.12, 0.12, 0.86, sofaMat, 0, 0.47, 0.0, 0, 0, Math.PI / 2, 12);
      [-1, 1].forEach((sd) => {
        const wing = DU.box(back, 0.12, 0.6, 0.35, sofaMat, sd * 0.45, 0.15, 0.16);
        wing.rotation.y = sd * 0.35;
      });
      for (let r2 = 0; r2 < 2; r2++) for (let k = 0; k < 3; k++) DU.sphere(back, 0.02, buttonMat, -0.22 + k * 0.22, -0.12 + r2 * 0.3, 0.115, 1, 1, 0.6, 8);
      back.position.set(0, 0.92, -0.38);
      back.rotation.x = -0.06;
      chair.add(back);
      [-1, 1].forEach((sd) => {
        DU.box(chair, 0.2, 0.42, 0.9, sofaMat, sd * 0.42, 0.55, 0.02);
        DU.cyl(chair, 0.13, 0.13, 0.94, sofaMat, sd * 0.44, 0.75, 0.02, Math.PI / 2, 0, 0, 14);
        DU.sphere(chair, 0.04, buttonMat, sd * 0.44, 0.75, 0.5, 1, 1, 0.5, 8);
        [-0.38, 0.38].forEach((lz) => {
          const leg = DU.lathe(turnedLeg, legWood, 10);
          leg.position.set(sd * 0.42, -0.02, lz);
          chair.add(leg);
        });
      });
      DU.merge(chair);
      chair.position.set(x, 0.05, z);
      chair.rotation.y = rotY;
      scene.add(chair);

      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(
          new THREE.Vector3(x - 0.7, 0, z - 0.7),
          new THREE.Vector3(x + 0.7, 1.5, z + 0.7)
        ));
      }
    }
    createArmchair(cx - 3.2, cz - 1.2, Math.PI / 3);
    createArmchair(cx + 3.2, cz - 1.2, -Math.PI / 3);

    // --- ЖУРНАЛЬНЫЙ СТОЛИК ---
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x241208, roughness: 0.6 });
    const tableGroup = new THREE.Group();

    // Верхняя грань столешницы находится на Y = 0.58 + 0.04 = 0.62м
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 1.1), tableMat);
    top.position.y = 0.59;
    top.castShadow = true;
    tableGroup.add(top);
    const tableTrim = DU.mat('r4_tableTrim', { color: 0x3a1d0c, roughness: 0.45 });
    DU.box(tableGroup, 2.06, 0.03, 1.16, tableTrim, 0, 0.56, 0);
    DU.box(tableGroup, 1.84, 0.1, 0.06, tableMat, 0, 0.5, 0.48);
    DU.box(tableGroup, 1.84, 0.1, 0.06, tableMat, 0, 0.5, -0.48);
    DU.box(tableGroup, 0.06, 0.1, 0.9, tableMat, 0.9, 0.5, 0);
    DU.box(tableGroup, 0.06, 0.1, 0.9, tableMat, -0.9, 0.5, 0);
    DU.box(tableGroup, 1.7, 0.03, 0.8, tableMat, 0, 0.13, 0);               // нижняя полка
    DU.box(tableGroup, 0.32, 0.05, 0.24, DU.mat('r4_book', { color: 0x2b3a1e, roughness: 0.8 }), -0.4, 0.17, 0.1, 0, 0.2, 0);
    DU.box(tableGroup, 0.3, 0.04, 0.22, DU.mat('r4_book2', { color: 0x5a1a12, roughness: 0.8 }), -0.42, 0.215, 0.08, 0, 0.5, 0);
    for (let lx of [-0.9, 0.9]) {
      for (let lz of [-0.45, 0.45]) {
        const leg = DU.lathe([[0, 0], [0.035, 0], [0.028, 0.06], [0.045, 0.1], [0.03, 0.2], [0.04, 0.33], [0.028, 0.42], [0.042, 0.47], [0.042, 0.56], [0, 0.56]], tableMat, 10);
        leg.position.set(lx, 0, lz);
        leg.castShadow = true;
        tableGroup.add(leg);
      }
    }

    // 1. Расколотая белая тарелка (слева)
    const plateMat = new THREE.MeshStandardMaterial({
      map: createBrokenPlateTexture(),
      roughness: 0.2,
      metalness: 0.1
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), plateMat);
    plate.rotation.x = -Math.PI / 2;
    plate.rotation.z = 0.35;
    plate.position.set(-0.55, 0.625, 0.0);
    tableGroup.add(plate);

    // 2. Чашка кофе с ложечкой (справа)
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.3 });
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x0c0604, roughness: 0.2 });

    const cup = DU.lathe([[0, 0], [0.05, 0], [0.065, 0.01], [0.085, 0.07], [0.09, 0.14], [0.084, 0.14], [0.078, 0.07], [0.0, 0.07]], cupMat, 20);
    cup.position.set(0.55, 0.625, -0.05);
    tableGroup.add(cup);
    const saucer = DU.lathe([[0, 0], [0.07, 0], [0.13, 0.012], [0.14, 0.02], [0.13, 0.016], [0.07, 0.008], [0, 0.008]], cupMat, 20);
    saucer.position.set(0.55, 0.62, -0.05);
    tableGroup.add(saucer);

    const coffeeSurface = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), coffeeMat);
    coffeeSurface.rotation.x = -Math.PI / 2;
    coffeeSurface.position.set(0.55, 0.75, -0.05);
    tableGroup.add(coffeeSurface);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 8, 12, Math.PI), cupMat);
    handle.position.set(0.64, 0.69, -0.05);
    handle.rotation.y = Math.PI / 2;
    tableGroup.add(handle);

    const spoonMat = new THREE.MeshStandardMaterial({ color: 0xb5b5b5, metalness: 0.9, roughness: 0.2 });
    const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), spoonMat);
    spoon.position.set(0.57, 0.77, -0.02);
    spoon.rotation.x = 0.4;
    spoon.rotation.z = -0.3;
    tableGroup.add(spoon);

    // =========================================================================
    // 3. ТАИНСТВЕННОЕ ПИСЬМО-КОНВЕРТ В ЦЕНТРЕ СТОЛА (100% ВИДИМОСТЬ)
    // =========================================================================
    const envelopeGroup = new THREE.Group();

    // Лист/конверт с легким свечением (emissive), чтобы не темнел в красной комнате
    const envMat = new THREE.MeshStandardMaterial({
      map: createEnvelopeTexture(),
      roughness: 0.5,
      metalness: 0.05,
      emissive: 0xffeedd,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide
    });

    // Объемное тело письма (высота Y = 0.635 над крышкой 0.62)
    const envelopeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.28), envMat);
    envelopeMesh.position.y = 0.009;
    envelopeMesh.castShadow = true;
    envelopeGroup.add(envelopeMesh);

    // Золотистый мерцающий ореол под письмом
    const glowGeo = new THREE.PlaneGeometry(0.52, 0.38);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    letterGlowRing = new THREE.Mesh(glowGeo, glowMat);
    letterGlowRing.rotation.x = -Math.PI / 2;
    letterGlowRing.position.y = 0.002;
    envelopeGroup.add(letterGlowRing);

    // Мягкий локальный источник света над письмом
    const letterPointLight = new THREE.PointLight(0xfff3d1, 1.8, 2.2);
    letterPointLight.position.set(0, 0.4, 0);
    envelopeGroup.add(letterPointLight);

    // Устанавливаем ровно в центр столешницы со свободным пространством
    envelopeGroup.position.set(0.0, 0.625, 0.0);
    envelopeGroup.rotation.y = -0.15;
    tableGroup.add(envelopeGroup);

    tableGroup.position.set(cx, 0.05, cz - 1.2);
    scene.add(tableGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - 1.1, 0, cz - 1.8),
        new THREE.Vector3(cx + 1.1, 0.8, cz - 0.6)
      ));
    }

    // --- ПЬЕДЕСТАЛЫ И СТАТУИ ---
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe6e7ea, roughness: 0.4, metalness: 0.05 });
    const darkStatueMat = new THREE.MeshStandardMaterial({ color: 0x1f232b, roughness: 0.5, metalness: 0.2 });

    function createPedestalAndStatue(x, z, isDark = false) {
      const group = new THREE.Group();

      DU.box(group, 0.85, 0.12, 0.85, marbleMat, 0, 0.06, 0);
      DU.box(group, 0.75, 0.08, 0.75, marbleMat, 0, 0.16, 0);
      const shaft = DU.lathe([[0, 0], [0.34, 0], [0.34, 0.04], [0.3, 0.08], [0.27, 0.12], [0.25, 1.18], [0.28, 1.22], [0.32, 1.26], [0.32, 1.3], [0, 1.3]], marbleMat, 24);
      shaft.position.y = 0.2;
      group.add(shaft);
      for (let f = 0; f < 16; f++) {
        const a = (f / 16) * Math.PI * 2;
        DU.box(group, 0.025, 1.02, 0.025, DU.mat('r4_flute', { color: 0xc9cace, roughness: 0.5 }), Math.cos(a) * 0.255, 0.85, Math.sin(a) * 0.255, 0, -a, 0);
      }
      DU.box(group, 0.8, 0.1, 0.8, marbleMat, 0, 1.55, 0);
      DU.box(group, 0.86, 0.05, 0.86, marbleMat, 0, 1.63, 0);
      const plaque = DU.box(group, 0.3, 0.1, 0.01, DU.mat('r4_plaque', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 }), 0, 1.38, 0.29);
      plaque.castShadow = false;

      const stMat = isDark ? darkStatueMat : marbleMat;
      const statueTorso = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.08, 64, 12, 2, 3), stMat);
      statueTorso.position.y = 2.05;
      statueTorso.castShadow = true;
      group.add(statueTorso);

      statueTorso.position.y = 2.08;
      statueTorso.userData.keep = true;
      DU.merge(group);
      group.position.set(x, 0.05, z);
      scene.add(group);

      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(
          new THREE.Vector3(x - 0.45, 0, z - 0.45),
          new THREE.Vector3(x + 0.45, 2.4, z + 0.45)
        ));
      }
    }

    createPedestalAndStatue(cx - 4.5, cz - 4.8, false);
    createPedestalAndStatue(cx + 4.5, cz - 4.8, true);
    createPedestalAndStatue(cx + 4.8, cz + 4.2, false);

    // --- КАМИН ---
    const fireplaceMat = new THREE.MeshStandardMaterial({ color: 0xd2c8b8, roughness: 0.6 });
    const fireGroup = new THREE.Group();

    const brickTex = DU.canvasTex(256, 256, (c) => {
      c.fillStyle = '#2a1410'; c.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        for (let x = (y / 32) % 2 ? -32 : 0; x < 256; x += 64) {
          const v = 70 + Math.random() * 40;
          c.fillStyle = `rgb(${v}, ${v * 0.4}, ${v * 0.3})`;
          c.fillRect(x + 2, y + 2, 60, 28);
        }
      }
      const g = c.createRadialGradient(128, 200, 10, 128, 200, 160);
      g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0.1)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    });
    const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.95 });
    const ironMat = DU.mat('r4_iron', { color: 0x141414, metalness: 0.7, roughness: 0.5 });
    const logMat = DU.mat('r4_log', { color: 0x2a1a10, roughness: 0.95 });
    const emberMat = DU.basic('r4_ember', { color: 0xff3a08, toneMapped: false });

    // Очаг-подиум, пилястры с консолями, полка с карнизом
    DU.box(fireGroup, 2.9, 0.12, 1.1, fireplaceMat, 0, 0.06, 0.15);
    DU.box(fireGroup, 2.6, 0.08, 0.8, fireplaceMat, 0, 0.16, 0);
    [-1, 1].forEach((sd) => {
      DU.box(fireGroup, 0.42, 1.5, 0.72, fireplaceMat, sd * 1.0, 0.95, 0);
      DU.box(fireGroup, 0.3, 1.3, 0.04, DU.mat('r4_fpInset', { color: 0xc4b9a6, roughness: 0.6 }), sd * 1.0, 0.95, 0.37);
      const corbel = DU.box(fireGroup, 0.38, 0.24, 0.3, fireplaceMat, sd * 1.0, 1.62, 0.42);
      corbel.rotation.x = 0.4;
      DU.box(fireGroup, 0.5, 0.1, 0.78, fireplaceMat, sd * 1.0, 0.24, 0);
    });
    DU.box(fireGroup, 2.0, 0.3, 0.7, fireplaceMat, 0, 1.6, 0);             // фриз
    DU.box(fireGroup, 3.0, 0.08, 1.0, fireplaceMat, 0, 1.79, 0.05);         // полка
    DU.box(fireGroup, 2.9, 0.06, 0.96, fireplaceMat, 0, 1.86, 0.05);
    DU.box(fireGroup, 3.05, 0.05, 1.04, fireplaceMat, 0, 1.92, 0.05);
    // Топка из кирпича
    const fireBox = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.3, 0.6), brickMat);
    fireBox.position.set(0, 0.85, -0.12);
    fireGroup.add(fireBox);
    DU.box(fireGroup, 1.56, 0.02, 0.56, DU.mat('r4_ash', { color: 0x1a1816, roughness: 1 }), 0, 0.21, -0.08);
    // Подставки для дров и поленья с тлеющими краями
    [-0.42, 0.42].forEach((ax) => {
      DU.box(fireGroup, 0.04, 0.04, 0.45, ironMat, ax, 0.26, -0.05);
      DU.cyl(fireGroup, 0.015, 0.015, 0.3, ironMat, ax, 0.38, 0.17, 0, 0, 0, 6);
      DU.sphere(fireGroup, 0.035, ironMat, ax, 0.55, 0.17, 1, 1, 1, 8);
    });
    [[0, 0.33, -0.05, 0.08, 0.1], [-0.12, 0.42, -0.12, 0.07, -0.25], [0.15, 0.43, 0.0, 0.065, 0.3]].forEach(([lx, ly, lz, r, rot]) => {
      DU.cyl(fireGroup, r, r, 1.0, logMat, lx, ly, lz, 0, rot, Math.PI / 2, 10);
      DU.cyl(fireGroup, r * 0.7, r * 0.7, 0.02, emberMat, lx + Math.cos(rot) * 0.5, ly, lz - Math.sin(rot) * 0.5, 0, rot, Math.PI / 2, 10);
    });
    // Языки пламени (самосвечение)
    const flameGeo = new THREE.ConeGeometry(0.35, 0.65, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6611 });
    const flameMesh = new THREE.Mesh(flameGeo, flameMat);
    flameMesh.position.set(0, 0.62, -0.05);
    flameMesh.userData.keep = true;
    fireGroup.add(flameMesh);
    [[-0.25, 0.2, 0xffa020], [0.22, 0.18, 0xff8a10], [0.05, 0.25, 0xffd040]].forEach(([fx, s2, col]) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(s2, s2 * 2.4, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }));
      f.position.set(fx, 0.5 + s2, -0.02);
      f.userData.keep = true;
      fireGroup.add(f);
    });
    // Каминный экран из кованых прутьев
    for (let k = 0; k < 11; k++) DU.cyl(fireGroup, 0.008, 0.008, 0.62, ironMat, -0.75 + k * 0.15, 0.5, 0.55, 0, 0, 0, 5);
    DU.box(fireGroup, 1.6, 0.03, 0.03, ironMat, 0, 0.8, 0.55);
    DU.box(fireGroup, 1.6, 0.03, 0.03, ironMat, 0, 0.22, 0.55);

    fireLight = new THREE.PointLight(0xff6a14, 2.2, 8.5);
    fireLight.position.set(0, 0.65, 0.25);
    fireLight.castShadow = true;
    fireGroup.add(fireLight);

    // Предметы на каминной полке: часы и подсвечники
    const clock = new THREE.Group();
    DU.box(clock, 0.36, 0.42, 0.16, DU.mat('r4_clockWood', { color: 0x2a140a, roughness: 0.4 }), 0, 0.21, 0);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), DU.mat('r4_dial', { color: 0xf0e6cc, roughness: 0.5 }));
    dial.position.set(0, 0.25, 0.081);
    clock.add(dial);
    DU.box(clock, 0.006, 0.09, 0.004, ironMat, 0, 0.28, 0.085);
    DU.box(clock, 0.06, 0.006, 0.004, ironMat, 0.025, 0.25, 0.085);
    DU.cyl(clock, 0.14, 0.14, 0.16, DU.mat('r4_clockWood', { color: 0x2a140a, roughness: 0.4 }), 0, 0.42, 0, Math.PI / 2, 0, 0, 16);
    clock.position.set(0, 1.95, 0.1);
    fireGroup.add(clock);
    [-1.1, 1.1].forEach((cx2) => {
      const holder = DU.lathe([[0, 0], [0.07, 0], [0.04, 0.03], [0.02, 0.2], [0.04, 0.22], [0, 0.23]], DU.mat('r4_brass', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 }), 12);
      holder.position.set(cx2, 1.95, 0.1);
      fireGroup.add(holder);
      DU.candle(fireGroup, cx2, 2.18, 0.1, 0.2, 0.02);
    });

    // Картина над камином в резной раме
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x22130c, roughness: 0.5 });
    const frameGold = DU.mat('r4_frameGold', { color: 0x8f7234, metalness: 0.8, roughness: 0.35 });
    DU.box(fireGroup, 2.0, 1.5, 0.08, frameMat, 0, 2.95, -0.2);
    DU.box(fireGroup, 1.9, 1.4, 0.1, frameGold, 0, 2.95, -0.19);
    DU.box(fireGroup, 1.84, 1.34, 0.11, frameMat, 0, 2.95, -0.185);
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0x36161c, roughness: 0.8 });
    const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), canvasMat);
    artCanvas.position.set(0, 2.95, -0.12);
    fireGroup.add(artCanvas);

    DU.merge(fireGroup);
    fireGroup.position.set(cx + 2.5, 0.05, cz + 4.5);
    fireGroup.rotation.y = -Math.PI / 4;
    scene.add(fireGroup);

    // Торшеры в углах (самосвечение абажура, без новых источников света)
    [[cx - 5.6, cz + 5.6], [cx + 5.6, cz - 5.6]].forEach(([lx, lz]) => {
      const lamp = new THREE.Group();
      const brass = DU.mat('r4_brass', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 });
      lamp.add(DU.lathe([[0, 0], [0.2, 0], [0.22, 0.03], [0.08, 0.06], [0.03, 0.1], [0.025, 1.45], [0.04, 1.5], [0, 1.52]], brass, 14));
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.4, 20, 1, true),
        DU.mat('r4_shade', { color: 0xf2dcb0, emissive: 0xffb050, emissiveIntensity: 0.65, side: THREE.DoubleSide, roughness: 0.8 }));
      shade.position.y = 1.62;
      lamp.add(shade);
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        DU.cyl(lamp, 0.006, 0.006, 0.07, DU.mat('r4_fringe', { color: 0x6a0a10, roughness: 0.9 }), Math.cos(a) * 0.32, 1.39, Math.sin(a) * 0.32, 0, 0, 0, 4);
      }
      DU.merge(lamp);
      lamp.position.set(lx, 0.05, lz);
      scene.add(lamp);
      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(lx - 0.25, 0, lz - 0.25), new THREE.Vector3(lx + 0.25, 1.9, lz + 0.25)));
      }
    });

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx + 1.2, 0, cz + 3.2),
        new THREE.Vector3(cx + 3.8, 2.2, cz + 5.8)
      ));
    }

    // --- ПРИЗРАЧНЫЕ СИЛУЭТЫ ---
    function createGhostShadow(x, z) {
      const gGroup = new THREE.Group();
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x020104,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      });

      const fogBody = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 1.85, 12, 1, true), ghostMat);
      fogBody.position.y = 1.05;
      gGroup.add(fogBody);

      const fogHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), ghostMat);
      fogHead.position.y = 1.88;
      gGroup.add(fogHead);

      gGroup.position.set(x, 0.05, z);
      scene.add(gGroup);

      ghosts.push({
        group: gGroup,
        baseY: 0.05,
        phase: Math.random() * Math.PI * 2
      });
    }

    createGhostShadow(cx - 5.2, cz - 3.5);
    createGhostShadow(cx + 5.2, cz - 3.2);
    createGhostShadow(cx - 4.5, cz + 3.8);

    const redAmbient = new THREE.PointLight(0xa8111e, 1.6, 16);
    redAmbient.position.set(cx, 3.8, cz);
    scene.add(redAmbient);

    ensureUI();
  }

  function onInteract() {
    if (!isHovered) return false;
    if (window.MemoryManager) window.MemoryManager.recall('room4:envelope');

    ensureUI();
    if (uiSubBox && uiSubTitle && uiSubText) {
      uiSubTitle.textContent = ENVELOPE_INTERACT.title;
      uiSubText.textContent = `«${ENVELOPE_INTERACT.phrase}»`;
      uiSubBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  function update(delta, time, camera) {
    if (fireLight) {
      fireLight.intensity = 1.8 + Math.sin(time * 0.015) * 0.4 + Math.sin(time * 0.033) * 0.25;
    }

    if (letterGlowRing) {
      letterGlowRing.material.opacity = 0.35 + Math.sin(time * 0.005) * 0.2;
    }

    ghosts.forEach((gh) => {
      gh.group.position.y = gh.baseY + Math.sin(time * 0.002 + gh.phase) * 0.06;
      gh.group.rotation.y = Math.sin(time * 0.001 + gh.phase) * 0.15;
    });

    if (camera) {
      ensureUI();

      const cp = camera.position;

      // Строгая зона: комната 4 лежит в пределах X от -7.0 до 7.0 и Z от 21.0 до 35.0
      if (Math.abs(cp.x - roomCenter.x) > 6.8 || cp.z < 21.0 || cp.z > 35.0) {
        isHovered = false;
        if (uiPrompt) uiPrompt.style.display = 'none';
        return;
      }

      const dx = cp.x - ENVELOPE_INTERACT.pos.x;
      const dz = cp.z - ENVELOPE_INTERACT.pos.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      const toObj = new THREE.Vector3(ENVELOPE_INTERACT.pos.x - cp.x, 0, ENVELOPE_INTERACT.pos.z - cp.z).normalize();
      const dot = camDir.dot(toObj);

      if (distXZ <= ENVELOPE_INTERACT.radius && (dot > 0.35 || distXZ < 1.7)) {
        isHovered = true;
        if (uiPrompt) {
          uiPrompt.textContent = ENVELOPE_INTERACT.promptText;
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

  if (window.MemoryManager) window.MemoryManager.register('room4:envelope');

  return { init, update, onInteract };
})();