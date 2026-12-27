/**
 * Модуль комнаты [13]: "Проекторная с пианино"
 * - Проекция сюжета из клипа на северной стене.
 * - Кинопроектор со световым конусом и мерцающим лучом.
 * - Полная геометрия фортепиано с горизонтальной клавиатурой, банкеткой и педалями.
 * - Интерактивность [E]:
 *    1) Проектор -> «Мост? Вода? Я боюсь высоты.. Я прыгнула? Если это так, то это значит я..» (БЕЗ звукового файла)
 *    2) Пианино -> «Я помню! Курт.. Как символично, интересно, эти треки идут один из другого, просто это новый круг?» + claw.wav (плавное затухание при удалении)
 */
window.Room13 = (function () {
  const roomCenter = { x: 0.3, z: 6.375 };
  let projectorSpot = null;
  let projectorCone = null;
  let projectionScreenMat = null;

  // Интерактивные объекты комнаты 13
  const INTERACT_OBJECTS = [
    {
      id: 'projector',
      title: 'КИНОПРОЕКТОР',
      promptText: '[ E ] КИНОПРОЕКТОР',
      phrase: 'Мост? Вода? Я боюсь высоты.. Я прыгнула? Если это так, то это значит я..',
      audio: null, // У проектора нет звукового файла
      pos: new THREE.Vector3(0.3, 1.4, 8.575),
      radius: 2.5
    },
    {
      id: 'piano',
      title: 'СТАРОЕ ПИАНИНО',
      promptText: '[ E ] СТАРОЕ ПИАНИНО',
      phrase: 'Я помню! Курт.. Как символично, интересно, эти треки идут один из другого, просто это новый круг?',
      audio: 'claw.wav',
      pos: new THREE.Vector3(2.05, 1.0, 6.175),
      radius: 2.5
    }
  ];

  let activeSpeechTimer = null;
  let hoveredObject = null;

  let uiPrompt = null;
  let uiSubBox = null;
  let uiSubTitle = null;
  let uiSubText = null;

  function ensureUI() {
    if (uiPrompt && uiSubBox) return;

    let p = document.getElementById('room13-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'room13-prompt-tag';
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

    let s = document.getElementById('room13-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'room13-subtitles-tag';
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
      t.id = 'room13-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'room13-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('room13-sub-title-tag');
    uiSubText = document.getElementById('room13-sub-text-tag');
  }

  // 1. Процедурная текстура проекции сюжета из клипа
  function createProjectionTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    const ctx = cv.getContext('2d');

    const bgGrad = ctx.createRadialGradient(512, 256, 80, 512, 256, 520);
    bgGrad.addColorStop(0, '#eaf2f8');
    bgGrad.addColorStop(0.7, '#c6d2dc');
    bgGrad.addColorStop(1, '#8fa0af');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 35000; i++) {
      const v = Math.random() * 40 - 20;
      const c = Math.max(120, Math.min(240, 190 + v));
      ctx.fillStyle = `rgba(${c}, ${c}, ${c}, 0.25)`;
      ctx.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
    }

    ctx.strokeStyle = 'rgba(40, 50, 60, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const sx = 100 + Math.random() * 824;
      ctx.beginPath();
      ctx.moveTo(sx, 0); ctx.lineTo(sx + (Math.random() - 0.5) * 4, 512);
      ctx.stroke();
    }

    ctx.fillStyle = '#14181c';

    // Холм
    ctx.beginPath();
    ctx.moveTo(220, 512);
    ctx.quadraticCurveTo(340, 360, 530, 300);
    ctx.quadraticCurveTo(680, 310, 780, 335);
    ctx.lineTo(780, 512);
    ctx.closePath();
    ctx.fill();

    // Левый обломок моста
    ctx.fillRect(205, 235, 45, 170);
    ctx.fillRect(170, 230, 120, 24);
    ctx.fillRect(170, 195, 110, 8);
    for (let bx = 175; bx < 280; bx += 14) {
      ctx.fillRect(bx, 203, 6, 27);
    }

    // Правый обломок моста
    ctx.fillRect(725, 245, 45, 125);
    ctx.fillRect(695, 235, 105, 22);
    ctx.fillRect(700, 205, 95, 8);
    for (let bx = 705; bx < 790; bx += 14) {
      ctx.fillRect(bx, 213, 6, 22);
    }

    // Тонущий человек в воде
    ctx.strokeStyle = '#14181c';
    ctx.lineWidth = 5;
    for (let r = 20; r <= 65; r += 12) {
      ctx.beginPath();
      ctx.ellipse(835, 345 + (r - 20) * 0.25, r, r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(822, 335); ctx.lineTo(808, 290);
    ctx.moveTo(838, 335); ctx.lineTo(824, 280);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(808, 290); ctx.lineTo(800, 286);
    ctx.moveTo(824, 280); ctx.lineTo(816, 276);
    ctx.stroke();

    // Разрушенный дом
    ctx.beginPath();
    ctx.moveTo(438, 305);
    ctx.lineTo(442, 195);
    ctx.lineTo(550, 105);
    ctx.lineTo(665, 190);
    ctx.lineTo(655, 305);
    ctx.closePath();
    ctx.fill();

    // Окно
    ctx.fillStyle = '#c8d4df';
    ctx.fillRect(465, 210, 26, 46);
    ctx.fillStyle = '#14181c';
    ctx.fillRect(476, 210, 4, 46);
    ctx.fillRect(465, 230, 26, 4);

    // Пролом
    ctx.fillStyle = '#d2dee8';
    ctx.beginPath();
    ctx.moveTo(505, 185);
    ctx.lineTo(625, 175);
    ctx.lineTo(640, 295);
    ctx.lineTo(500, 300);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#14181c';
    for (let d = 0; d < 18; d++) {
      const rx = 565 + (Math.random() - 0.5) * 55;
      const ry = 205 + Math.random() * 85;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(Math.random() * Math.PI);
      ctx.fillRect(-4, -8, 8, 16);
      ctx.restore();
    }

    // Фигура в доме
    ctx.beginPath();
    ctx.ellipse(542, 225, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(530, 255); ctx.lineTo(534, 222);
    ctx.moveTo(554, 255); ctx.lineTo(550, 222);
    ctx.stroke();
    ctx.fillRect(534, 238, 16, 40);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(537, 278); ctx.lineTo(534, 305);
    ctx.moveTo(547, 278); ctx.lineTo(552, 305);
    ctx.stroke();

    // Бегущая фигура
    ctx.beginPath();
    ctx.ellipse(368, 240, 10, 12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(365, 236); ctx.quadraticCurveTo(342, 238, 335, 248);
    ctx.lineTo(358, 248);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(364, 252); ctx.lineTo(396, 235);
    ctx.moveTo(358, 256); ctx.lineTo(315, 250);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(360, 248);
    ctx.lineTo(374, 252);
    ctx.lineTo(385, 305);
    ctx.lineTo(330, 300);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(350, 300); ctx.lineTo(348, 350);
    ctx.moveTo(368, 300); ctx.lineTo(378, 325); ctx.lineTo(365, 345);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  // 2. Четкая текстура клавиш пианино (раскладка по горизонтали)
  function createPianoKeyboardTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 256;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#f8f8fa';
    ctx.fillRect(0, 0, 1024, 256);

    const numKeys = 52;
    const keyW = 1024 / numKeys;

    ctx.strokeStyle = '#2b2d32';
    ctx.lineWidth = 2;
    for (let i = 0; i <= numKeys; i++) {
      ctx.beginPath();
      ctx.moveTo(i * keyW, 0); ctx.lineTo(i * keyW, 256);
      ctx.stroke();
    }

    ctx.fillStyle = '#14161a';
    const blackKeyMap = [1, 1, 0, 1, 1, 1, 0];
    for (let i = 0; i < numKeys - 1; i++) {
      if (blackKeyMap[i % 7]) {
        const bx = i * keyW + keyW * 0.65;
        const bw = keyW * 0.7;
        const bh = 158;
        ctx.fillRect(bx, 0, bw, bh);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(bx + 2, 2, bw - 4, 18);
        ctx.fillStyle = '#14161a';
      }
    }

    ctx.fillStyle = '#d0d4da';
    ctx.fillRect(0, 246, 1024, 10);

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    // --- ПОЛ ---
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x121418,
      roughness: 0.45,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 6.5), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // --- СТЕНЫ ---
    const wallDarkMat = new THREE.MeshStandardMaterial({ color: 0x08090c, roughness: 0.95 });
    const addWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallDarkMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      scene.add(m);
    };
    addWall(5.8, H, cx, H / 2, cz + 3.25 - 0.05, Math.PI);
    addWall(6.5, H, cx - 2.9 + 0.05, H / 2, cz, Math.PI / 2);
    addWall(6.5, H, cx + 2.9 - 0.05, H / 2, cz, -Math.PI / 2);

    // =========================================================================
    // 1. КИНОПРОЕКЦИЯ НА СЕВЕРНУЮ СТЕНУ (Z = 3.0)
    // =========================================================================
    const projTex = createProjectionTexture();
    projectionScreenMat = new THREE.MeshBasicMaterial({
      map: projTex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide
    });

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9), projectionScreenMat);
    screenMesh.position.set(cx, 2.2, 3.05);
    scene.add(screenMesh);

    // =========================================================================
    // 2. КИНОПРОЕКТОР НА СТОЛИКЕ
    // =========================================================================
    const projGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2b1810, roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.5, metalness: 0.8 });

    const DU = window.DetailUtils;
    const chromeMat = DU.mat('r13_chrome', { color: 0xc9ced4, metalness: 0.95, roughness: 0.2 });
    const blackMat = DU.mat('r13_black', { color: 0x0c0d10, roughness: 0.45, metalness: 0.4 });
    // Тележка-стойка: столешница, полка, ножки на колёсиках, коробки с плёнкой
    DU.box(projGroup, 0.8, 0.05, 0.7, woodMat, 0, 1.18, 0);
    DU.box(projGroup, 0.84, 0.03, 0.74, DU.mat('r13_woodTrim', { color: 0x3a2214, roughness: 0.6 }), 0, 1.145, 0);
    DU.box(projGroup, 0.72, 0.04, 0.62, woodMat, 0, 0.35, 0);
    [-0.36, 0.36].forEach((lx) => [-0.31, 0.31].forEach((lz) => {
      DU.cyl(projGroup, 0.025, 0.025, 1.12, chromeMat, lx, 0.62, lz, 0, 0, 0, 10);
      DU.sphere(projGroup, 0.04, blackMat, lx, 0.04, lz, 1, 1, 1, 10);
    }));
    [[0.0, 0.42, 0.05], [0.08, 0.47, -0.08], [-0.05, 0.52, 0.0]].forEach(([bx, by, bz], i) => {
      DU.cyl(projGroup, 0.17, 0.17, 0.045, DU.mat('r13_filmCan' + i, { color: [0x6a6e74, 0x2a3a5a, 0x5a2a2a][i], metalness: 0.7, roughness: 0.35 }), bx, by, bz, 0, 0, 0, 20);
    });
    // Корпус проектора с вентиляцией и лампой
    const projBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.42), metalMat);
    projBody.position.set(0, 1.38, 0);
    projGroup.add(projBody);
    for (let k = 0; k < 7; k++) DU.box(projGroup, 0.005, 0.2, 0.02, blackMat, 0.222, 1.38, -0.12 + k * 0.04);
    DU.cyl(projGroup, 0.09, 0.1, 0.22, metalMat, -0.05, 1.67, 0.12, 0, 0, 0, 14);
    DU.cyl(projGroup, 0.06, 0.06, 0.12, metalMat, -0.05, 1.83, 0.12, 0, 0, 0, 12);
    for (let k = 0; k < 4; k++) DU.cyl(projGroup, 0.105, 0.105, 0.012, blackMat, -0.05, 1.6 + k * 0.045, 0.12, 0, 0, 0, 14);
    // Объектив со ступенями и кольцами
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.15, 16), metalMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(0, 1.4, -0.26);
    projGroup.add(lens);
    DU.cyl(projGroup, 0.075, 0.075, 0.03, chromeMat, 0, 1.4, -0.24, Math.PI / 2, 0, 0, 18);
    DU.cyl(projGroup, 0.055, 0.06, 0.1, blackMat, 0, 1.4, -0.38, Math.PI / 2, 0, 0, 18);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.048, 18), DU.basic('r13_lensGlass', { color: 0xdaf0ff, toneMapped: false }));
    glass.position.set(0, 1.4, -0.431);
    glass.rotation.y = Math.PI;
    projGroup.add(glass);
    // Бобины на штангах: обод, спицы, втулка; петля плёнки
    const reelMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.8 });
    [[-0.16, 1.78, 0.1], [0.16, 1.78, -0.08]].forEach(([rx, ry, rz]) => {
      DU.box(projGroup, 0.03, ry - 1.56, 0.03, metalMat, rx * 0.6, (ry + 1.56) / 2, rz);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 28), reelMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(rx, ry, rz);
      projGroup.add(rim);
      DU.cyl(projGroup, 0.12, 0.12, 0.03, DU.mat('r13_film', { color: 0x2a1a10, roughness: 0.5 }), rx, ry, rz, 0, 0, Math.PI / 2, 24);
      for (let k = 0; k < 3; k++) DU.box(projGroup, 0.008, 0.38, 0.03, reelMat, rx, ry, rz, (k / 3) * Math.PI, 0, 0);
      DU.cyl(projGroup, 0.03, 0.03, 0.05, chromeMat, rx, ry, rz, 0, 0, Math.PI / 2, 12);
    });
    DU.box(projGroup, 0.005, 0.25, 0.02, DU.mat('r13_film', { color: 0x2a1a10, roughness: 0.5 }), -0.16, 1.6, -0.02, 0.5, 0, 0);
    DU.box(projGroup, 0.005, 0.25, 0.02, DU.mat('r13_film', { color: 0x2a1a10, roughness: 0.5 }), 0.16, 1.6, -0.12, -0.4, 0, 0);
    // Ручка привода
    DU.cyl(projGroup, 0.012, 0.012, 0.12, chromeMat, 0.26, 1.35, 0.05, 0, 0, Math.PI / 2, 8);
    DU.box(projGroup, 0.02, 0.1, 0.02, chromeMat, 0.32, 1.31, 0.05);
    DU.cyl(projGroup, 0.018, 0.018, 0.06, blackMat, 0.35, 1.27, 0.05, 0, 0, Math.PI / 2, 8);
    DU.merge(projGroup);
    projGroup.position.set(cx, 0.05, cz + 2.2);
    scene.add(projGroup);

    // Футляр рулона экрана сверху и утяжелитель снизу (вне области изображения)
    {
      const roll = new THREE.Group();
      DU.cyl(roll, 0.09, 0.09, 5.6, blackMat, 0, 0, 0, 0, 0, Math.PI / 2, 16);
      DU.box(roll, 5.66, 0.04, 0.2, blackMat, 0, 0.09, 0.0);
      [-2.83, 2.83].forEach((ex) => DU.cyl(roll, 0.1, 0.1, 0.04, chromeMat, ex, 0, 0, 0, 0, Math.PI / 2, 16));
      DU.box(roll, 5.6, 0.04, 0.04, blackMat, 0, -3.1, 0.02);
      DU.merge(roll);
      roll.position.set(cx, 3.75, 3.12);
      scene.add(roll);
    }

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - 0.5, 0, cz + 1.7),
        new THREE.Vector3(cx + 0.5, 1.9, cz + 2.7)
      ));
    }

    const beamLength = 5.2;
    const beamGeo = new THREE.ConeGeometry(1.6, beamLength, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xdaf0ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthTest: true
    });
    projectorCone = new THREE.Mesh(beamGeo, beamMat);
    projectorCone.rotation.x = Math.PI / 2;
    projectorCone.position.set(cx, 1.45, cz + 2.2 - beamLength / 2);
    scene.add(projectorCone);

    projectorSpot = new THREE.SpotLight(0xecf6ff, 3.8);
    projectorSpot.position.set(cx, 1.45, cz + 2.1);
    projectorSpot.target.position.set(cx, 2.2, 3.05);
    projectorSpot.angle = Math.PI / 5.2;
    projectorSpot.penumbra = 0.45;
    projectorSpot.distance = 6.2;
    scene.add(projectorSpot);
    scene.add(projectorSpot.target);

    // =========================================================================
    // 3. ПОЛНАЯ ГЕОМЕТРИЯ ПИАНИНО
    // =========================================================================
    const pianoGroup = new THREE.Group();
    const pianoWoodMat = new THREE.MeshStandardMaterial({
      color: 0x241610,
      roughness: 0.35,
      metalness: 0.15
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x9e8845, metalness: 0.85, roughness: 0.3 });

    // Нижняя часть корпуса
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 1.6), pianoWoodMat);
    lowerBody.position.set(0, 0.36, 0);
    lowerBody.castShadow = true;
    pianoGroup.add(lowerBody);

    // Верхняя часть корпуса
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 1.6), pianoWoodMat);
    upperBody.position.set(-0.1, 1.08, 0);
    upperBody.castShadow = true;
    pianoGroup.add(upperBody);

    // Верхняя крышка
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.64), pianoWoodMat);
    topCap.position.set(-0.1, 1.46, 0);
    pianoGroup.add(topCap);

    // Клавишная рама
    const keyBed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.6), pianoWoodMat);
    keyBed.position.set(0.24, 0.72, 0);
    pianoGroup.add(keyBed);

    // Боковые щечки
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), pianoWoodMat);
    cheekL.position.set(0.24, 0.81, -0.77);
    pianoGroup.add(cheekL);

    const cheekR = cheekL.clone();
    cheekR.position.z = 0.77;
    pianoGroup.add(cheekR);

    // Задний брусок над клавишами
    const keyStop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.48), pianoWoodMat);
    keyStop.position.set(0.1, 0.81, 0);
    pianoGroup.add(keyStop);

    // Горизонтальная клавиатура
    const keysTex = createPianoKeyboardTexture();
    const keysMat = new THREE.MeshBasicMaterial({ map: keysTex });
    const keysMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.24), keysMat);
    keysMesh.rotation.x = -Math.PI / 2;
    keysMesh.rotation.z = -Math.PI / 2;
    keysMesh.position.set(0.25, 0.765, 0);
    pianoGroup.add(keysMesh);

    // Пюпитр
    const musicStand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.65), pianoWoodMat);
    musicStand.rotation.z = 0.22;
    musicStand.position.set(0.08, 1.08, 0);
    pianoGroup.add(musicStand);

    // Педальный блок
    const pedalBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.26), pianoWoodMat);
    pedalBox.position.set(0.18, 0.03, 0);
    pianoGroup.add(pedalBox);

    for (let dz of [-0.07, 0, 0.07]) {
      const pedal = DU.box(pianoGroup, 0.14, 0.018, 0.035, brassMat, 0.26, 0.04, dz);
      pedal.rotation.z = -0.12;
      DU.sphere(pianoGroup, 0.02, brassMat, 0.32, 0.035, dz, 1.2, 0.6, 1, 8);
    }

    // Точёные ножки-кронштейны под клавиатурой
    const pLeg = [[0, 0], [0.05, 0], [0.04, 0.05], [0.03, 0.12], [0.045, 0.2], [0.03, 0.35], [0.04, 0.5], [0.055, 0.62], [0.055, 0.68], [0, 0.68]];
    for (let dz of [-0.72, 0.72]) {
      const leg = DU.lathe(pLeg, pianoWoodMat, 12);
      leg.position.set(0.35, 0.0, dz);
      pianoGroup.add(leg);
      DU.box(pianoGroup, 0.32, 0.1, 0.07, pianoWoodMat, 0.22, 0.66, dz, 0, 0, 0);
    }
    // Филёнки на нижней и верхней деке, наличник, крышка клавиатуры с логотипом
    const panelMat = DU.mat('r13_panel', { color: 0x2e1c12, roughness: 0.3, metalness: 0.15 });
    [-0.45, 0, 0.45].forEach((pz) => DU.box(pianoGroup, 0.02, 0.48, 0.38, panelMat, 0.3, 0.36, pz));
    [-0.48, 0.48].forEach((pz) => DU.box(pianoGroup, 0.02, 0.5, 0.56, panelMat, 0.1, 1.12, pz));
    DU.box(pianoGroup, 0.02, 0.12, 1.4, panelMat, 0.1, 0.86, 0);
    const nameCv = DU.canvasTex(256, 32, (c) => {
      c.fillStyle = '#1c0f08'; c.fillRect(0, 0, 256, 32);
      c.fillStyle = '#c9a13b'; c.font = 'italic bold 20px Georgia, serif'; c.textAlign = 'center'; c.fillText('Красный Октябрь', 128, 23);
    });
    const nameBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.05), new THREE.MeshBasicMaterial({ map: nameCv }));
    nameBoard.position.set(0.112, 0.86, 0);
    nameBoard.rotation.y = Math.PI / 2;
    pianoGroup.add(nameBoard);
    DU.box(pianoGroup, 0.46, 0.03, 1.68, panelMat, -0.1, 1.5, 0);
    // Кронштейны с подсвечниками и свечами
    [-0.62, 0.62].forEach((pz) => {
      DU.cyl(pianoGroup, 0.012, 0.012, 0.18, brassMat, 0.18, 1.18, pz, 0, 0, Math.PI / 2, 8);
      DU.cyl(pianoGroup, 0.04, 0.03, 0.03, brassMat, 0.27, 1.18, pz, 0, 0, 0, 12);
      DU.candle(pianoGroup, 0.27, 1.195, pz, 0.15, 0.016);
    });
    // Ноты на пюпитре
    const sheet = DU.canvasTex(128, 160, (c) => {
      c.fillStyle = '#efe6cf'; c.fillRect(0, 0, 128, 160);
      c.strokeStyle = '#2a2018'; c.lineWidth = 1;
      for (let st = 0; st < 5; st++) for (let l = 0; l < 5; l++) { c.beginPath(); c.moveTo(8, 20 + st * 28 + l * 4); c.lineTo(120, 20 + st * 28 + l * 4); c.stroke(); }
      c.fillStyle = '#2a2018';
      for (let n = 0; n < 40; n++) { c.beginPath(); c.ellipse(14 + (n % 10) * 11, 22 + Math.floor(n / 10) * 28 + (n * 7 % 5) * 2, 2.5, 2, -0.4, 0, Math.PI * 2); c.fill(); }
    });
    [-0.14, 0.14].forEach((sz, i) => {
      const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), new THREE.MeshBasicMaterial({ map: sheet, side: THREE.DoubleSide }));
      pg.position.set(0.1, 1.14, sz);
      pg.rotation.set(0, Math.PI / 2, 0.22);
      pg.rotateY(i ? -0.08 : 0.08);
      pianoGroup.add(pg);
    });

    // Банкетка
    const benchGroup = new THREE.Group();
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3d2018, roughness: 0.75 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.68), pianoWoodMat);
    seat.position.y = 0.46;
    benchGroup.add(seat);
    DU.box(benchGroup, 0.3, 0.06, 0.64, leatherMat, 0, 0.51, 0);
    for (let k = 0; k < 4; k++) DU.sphere(benchGroup, 0.012, DU.mat('r13_btn', { color: 0x1a0c08 }), 0, 0.54, -0.24 + k * 0.16, 1, 0.6, 1, 6);
    DU.box(benchGroup, 0.3, 0.08, 0.6, pianoWoodMat, 0, 0.38, 0);

    for (let bx of [-0.12, 0.12]) {
      for (let bz of [-0.27, 0.27]) {
        const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.45, 8), pianoWoodMat);
        bLeg.position.set(bx, 0.225, bz);
        benchGroup.add(bLeg);
      }
    }
    benchGroup.position.set(0.72, 0, 0);
    pianoGroup.add(benchGroup);

    DU.merge(pianoGroup);
    pianoGroup.position.set(cx + 2.05, 0.05, cz - 0.2);
    pianoGroup.rotation.y = -Math.PI / 2;
    scene.add(pianoGroup);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx + 1.1, 0, cz - 1.2),
        new THREE.Vector3(cx + 2.8, 1.8, cz + 1.2)
      ));
    }

    const pianoGlow = new THREE.PointLight(0xbcd9f2, 1.2, 5.0);
    pianoGlow.position.set(cx + 1.6, 1.5, cz - 0.2);
    scene.add(pianoGlow);

    // Подготовка аудиоканалов (только если указан audio)
    INTERACT_OBJECTS.forEach((obj) => {
      if (obj.audio) {
        const a = new Audio(obj.audio);
        a.preload = 'auto';
        obj.audioEl = a;
      }
    });

    ensureUI();
  }

  function startAudioOnUserGesture() {
    INTERACT_OBJECTS.forEach((obj) => {
      if (obj.audioEl) {
        obj.audioEl.play().then(() => {
          obj.audioEl.pause();
          obj.audioEl.currentTime = 0;
        }).catch(() => {});
      }
    });
  }

  function onInteract() {
    if (!hoveredObject) return false;

    const obj = hoveredObject;
    if (window.MemoryManager) window.MemoryManager.recall('room13:' + obj.id);

    // Воспроизводим аудио только если оно есть у объекта
    if (obj.audioEl) {
      obj.audioEl.currentTime = 0;
      obj.audioEl.volume = 1.0;
      obj.audioEl.play().catch(() => {});
    }

    ensureUI();
    if (uiSubBox && uiSubTitle && uiSubText) {
      uiSubTitle.textContent = obj.title;
      uiSubText.textContent = `«${obj.phrase}»`;
      uiSubBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  function update(delta, time, camera) {
    const t = time * 0.001;

    if (projectorSpot && projectorCone) {
      const flicker = 0.18 + Math.sin(t * 19.0) * 0.03 + (Math.random() > 0.91 ? 0.06 : 0);
      projectorCone.material.opacity = flicker;
      projectorSpot.intensity = 3.6 + Math.sin(t * 16.0) * 0.35 + (Math.random() > 0.94 ? 0.4 : 0);
    }

    if (projectionScreenMat && projectionScreenMat.map) {
      if (Math.random() > 0.88) {
        projectionScreenMat.map.offset.y = (Math.random() - 0.5) * 0.004;
      }
    }

    if (camera) {
      ensureUI();

      const cp = camera.position;

      // =========================================================================
      // 1. ПОЗИЦИОННОЕ ЗАТУХАНИЕ ЗВУКА ПИАНИНО (РАБОТАЕТ ВСЕГДА, ДАЖЕ ВНЕ КОМНАТЫ)
      // =========================================================================
      INTERACT_OBJECTS.forEach((obj) => {
        if (obj.audioEl && !obj.audioEl.paused) {
          const d = cp.distanceTo(obj.pos);
          const minDist = 2.0; // В радиусе 2 метров - максимальная громкость (1.0)
          const maxDist = 6.5; // На расстоянии 6.5 метров звук полностью сходит в ноль

          if (d <= minDist) {
            obj.audioEl.volume = 1.0;
          } else if (d > minDist && d < maxDist) {
            const factor = 1.0 - (d - minDist) / (maxDist - minDist);
            obj.audioEl.volume = Math.max(0, Math.min(1, factor));
          } else {
            obj.audioEl.volume = 0;
          }
        }
      });

      // =========================================================================
      // 2. ПРОВЕРКА ПОДХОДА К ПРЕДМЕТАМ (СТРОГО ВНУТРИ КОМНАТЫ 13)
      // =========================================================================
      if (cp.x > 3.8 || cp.x < -2.5 || cp.z > 9.75 || cp.z < 3.0) {
        hoveredObject = null;
        if (uiPrompt) uiPrompt.style.display = 'none';
        return;
      }

      let closestDist = Infinity;
      let closestObj = null;

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      for (let i = 0; i < INTERACT_OBJECTS.length; i++) {
        const obj = INTERACT_OBJECTS[i];
        const toObj = new THREE.Vector3(obj.pos.x - cp.x, 0, obj.pos.z - cp.z);
        const distXZ = toObj.length();

        if (distXZ <= obj.radius) {
          toObj.normalize();
          const dot = camDir.dot(toObj);
          if ((dot > 0.45 || distXZ < 1.4) && distXZ < closestDist) {
            closestDist = distXZ;
            closestObj = obj;
          }
        }
      }

      if (closestObj) {
        hoveredObject = closestObj;
        if (uiPrompt) {
          uiPrompt.textContent = closestObj.promptText;
          uiPrompt.style.display = 'block';
        }
      } else {
        hoveredObject = null;
        if (uiPrompt) {
          uiPrompt.style.display = 'none';
        }
      }
    }
  }

  if (window.MemoryManager) INTERACT_OBJECTS.forEach((o) => window.MemoryManager.register('room13:' + o.id));

  return { init, update, onInteract, startAudioOnUserGesture };
})();