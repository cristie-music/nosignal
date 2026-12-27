/**
 * Модуль открытого мира: Сюрреалистичная Дорога за Шторой, Удлиненный Мост над Морем и Пляж
 * - Мост продлен далеко вперед в акваторию моря (длина 64м, до Z = 136.2).
 * - Анатомическое тело девушки на песке, полицейские с фонарями и патрульный седан.
 * - Интерактивность [E] (по аналогии с Галереей и Room4, без звука):
 *    1) Начало моста
 *    2) Тело девушки на песке
 *    3) Полицейская машина
 *    4) Гражданский автомобиль у шторы Твин Пикс
 */
window.StreetRealm = (function () {
  const streetZ = 67.0;
  let policeLightRed = null;
  let policeLightBlue = null;
  let seaMesh = null;
  let headlightSpot = null;
  const lanternGlows = [];

  // Список интерактивных точек локации
  const STREET_INTERACTIONS = [
    {
      id: 'bridge_start',
      title: 'СТАРЫЙ МОСТ',
      promptText: '[ E ] ОСМОТРЕТЬ МОСТ',
      phrase: 'Помню этот мост.. В реальности он выглядит иначе.. Странно, море? Другая геометрия? Кажется горизонт бесконечен..',
      pos: new THREE.Vector3(-5.0, 2.0, 74.0),
      radius: 3.5
    },
    {
      id: 'lying_body',
      title: 'НЕПОДВИЖНОЕ ТЕЛО',
      promptText: '[ E ] ОСМОТРЕТЬ ТЕЛО',
      phrase: 'Тело? Это я? Получается поздно? или нет? Я ничего не чувствую.. (Со смертью этого персонажа нить вашей судьбы обрывается. Загрузите сохранённую игру, дабы восстановить течение судьбы, или живите дальше в проклятом мире, который сами и создали)',
      pos: new THREE.Vector3(30.0, 0.1, 98.0),
      radius: 3.2
    },
    {
      id: 'police_car',
      title: 'ПОЛИЦЕЙСКИЙ КРУЗЕР',
      promptText: '[ E ] ПАТРУЛЬНАЯ МАШИНА',
      phrase: 'Мило, такая квадратная.. Люблю старую графику..',
      pos: new THREE.Vector3(16.0, 0.8, 91.0),
      radius: 4.0
    },
    {
      id: 'curtain_car',
      title: 'АВТОМОБИЛЬ У ШТОРЫ',
      promptText: '[ E ] ОСМОТРЕТЬ АВТОМОБИЛЬ',
      phrase: 'Дорога, совсем другая.. А эта штора.. Она кажется бесконечной.. Помню как ходила по этой дороге каждый день..',
      pos: new THREE.Vector3(35.0, 0.8, streetZ + 1.2),
      radius: 4.0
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

    let p = document.getElementById('street-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'street-prompt-tag';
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

    let s = document.getElementById('street-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'street-subtitles-tag';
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
      t.id = 'street-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'street-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('street-sub-title-tag');
    uiSubText = document.getElementById('street-sub-text-tag');
  }

  // 1. Асфальт с разметкой
  function createRoadTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#101216';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 30000; i++) {
      const v = Math.random() * 20 - 10;
      const c = Math.max(10, Math.min(35, 18 + v));
      ctx.fillStyle = `rgb(${c}, ${c+2}, ${c+4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    ctx.fillStyle = '#e5ebf2';
    ctx.fillRect(246, 60, 20, 160);
    ctx.fillRect(246, 320, 20, 160);

    ctx.fillRect(24, 0, 14, 512);
    ctx.fillRect(474, 0, 14, 512);

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 1);
    return tex;
  }

  // 2. Красная бархатная штора Вигвама
  function createRedCurtainTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#4a080e');
    grad.addColorStop(0.5, '#85121c');
    grad.addColorStop(1, '#4a080e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = 'rgba(15, 1, 3, 0.55)';
      ctx.fillRect(x, 0, 14, 512);
      ctx.fillStyle = 'rgba(255, 90, 110, 0.16)';
      ctx.fillRect(x + 18, 0, 8, 512);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 1);
    return tex;
  }

  // 3. Замшелый бетон моста
  function createBridgeStoneTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#2b3036';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 40000; i++) {
      const isMoss = Math.random() > 0.85;
      const c = Math.floor(Math.random() * 40 + 30);
      ctx.fillStyle = isMoss 
        ? `rgba(28, 48, 32, ${Math.random() * 0.4})` 
        : `rgba(${c}, ${c}, ${c}, 0.25)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  // 4. Текстура морских волн с пеной
  function createSeaWaterTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#0a1017';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(180, 220, 255, 0.35)';
    ctx.lineWidth = 3;
    for (let y = 20; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.quadraticCurveTo(x + 32, y + (Math.random() - 0.5) * 16, x + 64, y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < 15000; i++) {
      const y = Math.random() * 90;
      const alpha = (1.0 - y / 90) * 0.7;
      ctx.fillStyle = `rgba(215, 235, 255, ${alpha})`;
      ctx.fillRect(Math.random() * 512, y, 2.5, 2.5);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 4);
    return tex;
  }

  // 5. Текстура песка
  function createSandTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1c1712';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 35000; i++) {
      const c = Math.floor(Math.random() * 35 + 18);
      ctx.fillStyle = `rgb(${c + 4}, ${c + 1}, ${c - 2})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    return tex;
  }

  // 6. Текстура лица девушки
  function createProceduralGirlFaceTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#100c08';
    ctx.fillRect(0, 0, 256, 256);

    const skinGrad = ctx.createRadialGradient(128, 128, 20, 128, 128, 85);
    skinGrad.addColorStop(0, '#ebd2be');
    skinGrad.addColorStop(0.7, '#d9b69b');
    skinGrad.addColorStop(1, '#a67d60');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(128, 128, 62, 82, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#221510';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(98, 115, 14, 6, 0, 0, Math.PI);
    ctx.ellipse(158, 115, 14, 6, 0, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#261810';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(82, 100); ctx.quadraticCurveTo(98, 92, 114, 102);
    ctx.moveTo(142, 102); ctx.quadraticCurveTo(158, 92, 174, 100);
    ctx.stroke();

    ctx.strokeStyle = '#b89076';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(128, 110); ctx.lineTo(125, 142); ctx.quadraticCurveTo(128, 148, 134, 144);
    ctx.stroke();

    ctx.fillStyle = '#9c4349';
    ctx.beginPath();
    ctx.ellipse(128, 175, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  // 7. Детализированный автомобиль
  function buildDetailedCar(isPolice = false) {
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isPolice ? 0x08090d : 0x12141a,
      roughness: 0.25,
      metalness: 0.8
    });
    const whiteDoorMat = new THREE.MeshStandardMaterial({ color: 0xdde4ec, roughness: 0.3 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x223040,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.75
    });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, metalness: 0.9, roughness: 0.2 });

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 2.0), bodyMat);
    lowerBody.position.y = 0.55;
    lowerBody.castShadow = true;
    car.add(lowerBody);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 1.95), bodyMat);
    hood.position.set(-1.45, 0.92, 0);
    car.add(hood);

    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 1.95), bodyMat);
    trunk.position.set(1.65, 0.92, 0);
    car.add(trunk);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.68, 1.82), bodyMat);
    cabin.position.set(0.1, 1.2, 0);
    car.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.74), glassMat);
    windshield.rotation.z = -0.38;
    windshield.position.set(-0.95, 1.2, 0);
    car.add(windshield);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 1.74), glassMat);
    rearGlass.rotation.z = 0.35;
    rearGlass.position.set(1.15, 1.2, 0);
    car.add(rearGlass);

    for (let sz of [-0.92, 0.92]) {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 0.05), glassMat);
      sideGlass.position.set(0.1, 1.22, sz);
      car.add(sideGlass);
    }

    if (isPolice) {
      for (let sz of [-1.01, 1.01]) {
        const doorDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.55), whiteDoorMat);
        doorDecal.position.set(0.1, 0.55, sz);
        if (sz < 0) doorDecal.rotation.y = Math.PI;
        car.add(doorDecal);
      }

      const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 1.4), new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.9 }));
      barBase.position.set(0.1, 1.6, 0);
      car.add(barBase);

      const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.6), new THREE.MeshBasicMaterial({ color: 0xff1122 }));
      redBeacon.position.set(0.1, 1.62, 0.35);
      car.add(redBeacon);

      const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.6), new THREE.MeshBasicMaterial({ color: 0x1166ff }));
      blueBeacon.position.set(0.1, 1.62, -0.35);
      car.add(blueBeacon);
    }

    const wheelPositions = [
      [-1.3, 0.36, -0.98], [-1.3, 0.36, 0.98],
      [1.3, 0.36, -0.98],  [1.3, 0.36, 0.98]
    ];
    wheelPositions.forEach(([wx, wy, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16), rubberMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(wx, wy, wz);
      car.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 12), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, wy, wz);
      car.add(rim);
    });

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfffae8 });
    for (let hz of [-0.65, 0.65]) {
      const hLight = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), headMat);
      hLight.rotation.y = -Math.PI / 2;
      hLight.position.set(-2.21, 0.65, hz);
      car.add(hLight);
    }

    const tailMat = new THREE.MeshBasicMaterial({ color: 0xdd1111 });
    for (let tz of [-0.7, 0.7]) {
      const tLight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.32), tailMat);
      tLight.position.set(2.21, 0.65, tz);
      car.add(tLight);
    }

    // Детализация: бамперы, решётка, зеркала, ручки, швы дверей, арки, колпаки, номера, дворники, антенна, выхлоп
    const DU = window.DetailUtils;
    const chrome = DU.mat('st_chrome', { color: 0xd8dde3, metalness: 0.95, roughness: 0.15 });
    const seam = DU.mat('st_seam', { color: 0x050506, roughness: 0.9 });
    [-2.24, 2.24].forEach((bx) => {
      DU.box(car, 0.12, 0.14, 2.06, chrome, bx, 0.38, 0);
      DU.box(car, 0.08, 0.1, 0.3, rubberMat, bx * 1.01, 0.38, -0.7);
      DU.box(car, 0.08, 0.1, 0.3, rubberMat, bx * 1.01, 0.38, 0.7);
    });
    DU.box(car, 0.04, 0.26, 0.9, chrome, -2.215, 0.68, 0);
    for (let k = 0; k < 6; k++) DU.box(car, 0.02, 0.22, 0.012, seam, -2.235, 0.68, -0.38 + k * 0.152);
    for (let hz of [-0.65, 0.65]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 16), chrome);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-2.215, 0.65, hz);
      car.add(ring);
    }
    const plateTex = DU.canvasTex(128, 32, (c) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, 128, 32); c.strokeStyle = '#222'; c.strokeRect(2, 2, 124, 28); c.fillStyle = '#1a1a1a'; c.font = 'bold 20px Arial'; c.textAlign = 'center'; c.fillText(isPolice ? 'TP 1990' : 'BOB 666', 64, 23); });
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 });
    [[-2.3, -Math.PI / 2], [2.3, Math.PI / 2]].forEach(([px, ry]) => {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), plateMat);
      pl.position.set(px, 0.42, 0);
      pl.rotation.y = ry;
      car.add(pl);
    });
    [-1, 1].forEach((sd) => {
      const z = sd * 1.0;
      DU.box(car, 0.012, 0.5, 0.005, seam, -0.52, 0.66, z * 1.002);
      DU.box(car, 0.012, 0.5, 0.005, seam, 0.6, 0.66, z * 1.002);
      DU.box(car, 0.14, 0.03, 0.03, chrome, -0.35, 0.8, z * 1.012);
      DU.box(car, 0.14, 0.03, 0.03, chrome, 0.78, 0.8, z * 1.012);
      DU.box(car, 4.3, 0.035, 0.02, chrome, 0, 0.56, z * 1.008);
      DU.box(car, 0.04, 0.03, 0.18, chrome, -0.86, 1.08, z * 1.05);
      DU.box(car, 0.14, 0.1, 0.04, bodyMat, -0.86, 1.1, z * 1.13);
      [-1.3, 1.3].forEach((wx) => {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16, Math.PI), bodyMat);
        arch.position.set(wx, 0.42, z * 0.98);
        car.add(arch);
        const cap = DU.cyl(car, 0.16, 0.18, 0.04, chrome, wx, 0.36, z * 1.11, Math.PI / 2, 0, 0, 16);
        void cap;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          DU.box(car, 0.03, 0.12, 0.01, seam, wx + Math.cos(a) * 0.1, 0.36 + Math.sin(a) * 0.1, z * 1.135, 0, 0, a);
        }
      });
    });
    [-0.35, 0.35].forEach((wz) => DU.box(car, 0.02, 0.012, 0.55, seam, -1.12, 0.98, wz, 0, 0.1, 0));
    DU.cyl(car, 0.006, 0.006, 0.7, chrome, -1.6, 1.3, 0.85, 0, 0, -0.2, 5);
    DU.cyl(car, 0.04, 0.045, 0.25, chrome, 2.25, 0.27, -0.6, 0, 0, Math.PI / 2, 10);
    DU.merge(car);

    return car;
  }

  // 8. Анатомическое тело девушки на песке
  function createDetailedLyingGirl() {
    const group = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xebd2be, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 0.9 });
    const clothDarkMat = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.85 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.8 });

    const headGeo = new THREE.SphereGeometry(0.14, 16, 16);
    headGeo.scale(1.0, 1.15, 0.9);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 0.14, -0.75);
    group.add(head);

    const faceTex = createProceduralGirlFaceTexture();
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), faceMat);
    facePlane.rotation.x = -Math.PI / 2;
    facePlane.position.set(0, 0.26, -0.75);
    group.add(facePlane);

    const hairFan = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), hairMat);
    hairFan.rotation.x = -Math.PI / 2;
    hairFan.position.set(0, 0.04, -0.78);
    group.add(hairFan);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 8), skinMat);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 0.11, -0.58);
    group.add(neck);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.38), clothDarkMat);
    chest.position.set(0, 0.12, -0.32);
    group.add(chest);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.25), clothDarkMat);
    waist.position.set(0, 0.11, -0.02);
    group.add(waist);

    for (let side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.62, 8), skinMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(side * 0.25, 0.07, -0.25);
      group.add(arm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.12), skinMat);
      hand.position.set(side * 0.25, 0.05, 0.12);
      group.add(hand);
    }

    for (let side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.88, 8), jeansMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(side * 0.11, 0.09, 0.52);
      group.add(leg);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.16), skinMat);
      foot.position.set(side * 0.11, 0.06, 1.0);
      group.add(foot);
    }

    // Мятый полупрозрачный полиэтилен, в который завёрнуто тело (лицо открыто)
    const DU = window.DetailUtils;
    const plastic = new THREE.MeshStandardMaterial({
      color: 0xdfe8ee, transparent: true, opacity: 0.35, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false
    });
    const wrap = DU.pleatedCloth(0.75, 1.75, 9, 0.025, plastic, 54, 0);
    const pos = wrap.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const bulge = Math.cos((x / 0.75) * Math.PI) * 0.16;                 // обхват тела
      pos.setZ(i, pos.getZ(i) + bulge + Math.sin(y * 9 + x * 13) * 0.012);
    }
    wrap.geometry.computeVertexNormals();
    wrap.rotation.x = -Math.PI / 2;
    wrap.position.set(0, 0.06, 0.22);
    group.add(wrap);
    [-0.45, 0.95].forEach((zz) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 4, 14), plastic);
      tie.scale.set(1.15, 0.6, 1);
      tie.position.set(0, 0.1, zz);
      group.add(tie);
    });

    return group;
  }

  function init(scene) {
    // =========================================================================
    // 1. ШОССЕ И ШТОРА ВИГВАМА
    // =========================================================================
    const roadGroup = new THREE.Group();

    const roadMat = new THREE.MeshStandardMaterial({
      map: createRoadTexture(),
      roughness: 0.25,
      metalness: 0.35
    });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 10.5), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0.06, streetZ);
    roadMesh.receiveShadow = true;
    roadGroup.add(roadMesh);

    const curtainMat = new THREE.MeshStandardMaterial({
      map: createRedCurtainTexture(),
      roughness: 0.85,
      side: THREE.DoubleSide
    });
    const curtainWall = new THREE.Mesh(new THREE.PlaneGeometry(105, 6.8), curtainMat);
    curtainWall.position.set(30.0, 3.4, streetZ - 5.3);
    curtainWall.receiveShadow = true;
    roadGroup.add(curtainWall);

    const curtainLight = new THREE.PointLight(0xb5121e, 2.5, 35);
    curtainLight.position.set(10, 2.2, streetZ - 3.8);
    roadGroup.add(curtainLight);

    // Автомобиль у красной шторы
    const civilianCar = buildDetailedCar(false);
    civilianCar.position.set(35.0, 0.06, streetZ + 1.2);
    civilianCar.rotation.y = 0;
    roadGroup.add(civilianCar);

    headlightSpot = new THREE.SpotLight(0xfffae6, 4.5);
    headlightSpot.position.set(33.0, 0.8, streetZ + 1.2);
    headlightSpot.target.position.set(-25, 0.2, streetZ + 1.2);
    headlightSpot.angle = Math.PI / 5.5;
    headlightSpot.penumbra = 0.5;
    headlightSpot.distance = 65;
    scene.add(headlightSpot);
    scene.add(headlightSpot.target);

    scene.add(roadGroup);

    // =========================================================================
    // 2. УДЛИНЕННЫЙ МОСТ НАД МОРЕМ (ДЛИНА 64м, ДО Z = 136.2)
    // =========================================================================
    const bridgeGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: createBridgeStoneTexture(),
      roughness: 0.8,
      metalness: 0.15
    });

    const bridgeLength = 64.0; // Значительно удлинен вперед над морем
    const bridgeWidth = 8.5;
    const bridgeCenterZ = streetZ + 5.2 + bridgeLength / 2; // Z = 104.2

    const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeWidth, 0.8, bridgeLength), stoneMat);
    deck.position.set(-5.0, 1.6, bridgeCenterZ);
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    // Каменные ступени с шоссе на мост
    const stepCount = 8;
    const stepH = 2.0 / stepCount;
    for (let st = 0; st < stepCount; st++) {
      const stepY = st * stepH + stepH / 2;
      const stepZ = streetZ + 5.2 - (stepCount - 1 - st) * 0.45;
      const step = new THREE.Mesh(new THREE.BoxGeometry(bridgeWidth - 0.4, stepH, 0.5), stoneMat);
      step.position.set(-5.0, stepY, stepZ);
      step.receiveShadow = true;
      bridgeGroup.add(step);
    }

    // Перила моста вдоль всей длины
    const createBalustrade = (sideX) => {
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, bridgeLength), stoneMat);
      railTop.position.set(sideX, 3.0, bridgeCenterZ);
      bridgeGroup.add(railTop);

      const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, bridgeLength), stoneMat);
      railBase.position.set(sideX, 2.15, bridgeCenterZ);
      bridgeGroup.add(railBase);

      const DU = window.DetailUtils;
      const baluster = [[0, 0], [0.11, 0], [0.07, 0.08], [0.12, 0.33], [0.05, 0.56], [0.09, 0.64], [0.09, 0.7], [0, 0.7]];
      for (let z = -bridgeLength / 2 + 0.5; z < bridgeLength / 2; z += 0.6) {
        const b = DU.lathe(baluster, stoneMat, 6);
        b.position.set(sideX, 2.23, bridgeCenterZ + z);
        bridgeGroup.add(b);
      }
      for (let z = -bridgeLength / 2 + 3.0; z < bridgeLength / 2; z += 9.0) {
        DU.box(bridgeGroup, 0.5, 1.15, 0.5, stoneMat, sideX, 2.55, bridgeCenterZ + z);
        DU.box(bridgeGroup, 0.6, 0.12, 0.6, stoneMat, sideX, 3.16, bridgeCenterZ + z);
      }
    };
    createBalustrade(-5.0 - bridgeWidth / 2 + 0.2);
    createBalustrade(-5.0 + bridgeWidth / 2 - 0.2);

    // Массивные быки-опоры моста, уходящие в воду
    for (let pz of [-24, -10, 6, 22]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 10, 14), stoneMat);
      pier.position.set(-5.0, -3.25, bridgeCenterZ + pz); // верх опоры под настилом (раньше торчал на 0.5 м)
      bridgeGroup.add(pier);
    }

    // Фонарные столбы вдоль всего моста
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.85 });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xecf6ff });

    for (let lz = -bridgeLength / 2 + 3.0; lz <= bridgeLength / 2 - 2.0; lz += 9.0) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 8), lanternMat);
      pole.position.set(-5.0 + bridgeWidth / 2 - 0.35, 4.2, bridgeCenterZ + lz);
      bridgeGroup.add(pole);

      const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), lampGlowMat);
      lampHead.position.set(-5.0 + bridgeWidth / 2 - 0.35, 6.4, bridgeCenterZ + lz);
      bridgeGroup.add(lampHead);
      {
        // Классический фонарь: основание столба, кольца, клетка с рёбрами, колпак, шпиль
        const DU = window.DetailUtils;
        const lx = -5.0 + bridgeWidth / 2 - 0.35, lzz = bridgeCenterZ + lz;
        const base = DU.lathe([[0, 0], [0.26, 0], [0.24, 0.1], [0.16, 0.18], [0.14, 0.5], [0.1, 0.56], [0, 0.56]], lanternMat, 12);
        base.position.set(lx, 1.95, lzz);
        bridgeGroup.add(base);
        [3.2, 5.0, 6.05].forEach((ry) => DU.cyl(bridgeGroup, 0.13, 0.13, 0.06, lanternMat, lx, ry, lzz, 0, 0, 0, 10));
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          DU.box(bridgeGroup, 0.025, 0.5, 0.025, lanternMat, lx + Math.cos(a) * 0.2, 6.38, lzz + Math.sin(a) * 0.2);
        }
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 4), lanternMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(lx, 6.78, lzz);
        bridgeGroup.add(roof);
        DU.cyl(bridgeGroup, 0.012, 0.03, 0.22, lanternMat, lx, 7.02, lzz, 0, 0, 0, 6);
        DU.cyl(bridgeGroup, 0.24, 0.24, 0.04, lanternMat, lx, 6.12, lzz, 0, 0, 0, 4);
      }

      const lampLight = new THREE.PointLight(0xaed7ff, 1.8, 14);
      lampLight.position.set(-5.0 + bridgeWidth / 2 - 0.35, 6.0, bridgeCenterZ + lz);
      bridgeGroup.add(lampLight);
      lanternGlows.push(lampLight);
    }

    window.DetailUtils.merge(bridgeGroup);
    scene.add(bridgeGroup);

    // Коллизии перил моста
    if (window.WallBoxes) {
      window.WallBoxes.push(
        new THREE.Box3(
          new THREE.Vector3(-5.0 - bridgeWidth / 2 - 0.2, 1.5, bridgeCenterZ - bridgeLength / 2),
          new THREE.Vector3(-5.0 - bridgeWidth / 2 + 0.4, 4.0, bridgeCenterZ + bridgeLength / 2)
        ),
        new THREE.Box3(
          new THREE.Vector3(-5.0 + bridgeWidth / 2 - 0.4, 1.5, bridgeCenterZ - bridgeLength / 2),
          new THREE.Vector3(-5.0 + bridgeWidth / 2 + 0.2, 4.0, bridgeCenterZ + bridgeLength / 2)
        ),
        // Тупиковое ограждение в конце моста над морем
        new THREE.Box3(
          new THREE.Vector3(-5.0 - bridgeWidth / 2, 1.5, bridgeCenterZ + bridgeLength / 2 - 0.5),
          new THREE.Vector3(-5.0 + bridgeWidth / 2, 4.0, bridgeCenterZ + bridgeLength / 2 + 0.5)
        )
      );
    }

    // Торцевое ограждение в конце моста
    const endRail = new THREE.Mesh(new THREE.BoxGeometry(bridgeWidth, 1.1, 0.3), stoneMat);
    endRail.position.set(-5.0, 2.65, bridgeCenterZ + bridgeLength / 2 - 0.15);
    bridgeGroup.add(endRail);

    // =========================================================================
    // 3. МОРЕ С ПЕННЫМ ПРИБОЕМ
    // =========================================================================
    const seaMat = new THREE.MeshStandardMaterial({
      map: createSeaWaterTexture(),
      roughness: 0.15,
      metalness: 0.85
    });
    seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(320.0, 110.0), seaMat);
    seaMesh.rotation.x = -Math.PI / 2;
    seaMesh.position.set(0, 0.04, 125.0);
    scene.add(seaMesh);

    // =========================================================================
    // 4. ПЛЯЖ, ДЕТЕКТИВЫ, ПОЛИЦЕЙСКАЯ МАШИНА И ТЕЛО
    // =========================================================================
    const beachGroup = new THREE.Group();

    const sandMat = new THREE.MeshStandardMaterial({
      map: createSandTexture(),
      roughness: 0.95
    });
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(75.0, 34.0), sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(26.0, 0.07, 95.0);
    sand.receiveShadow = true;
    beachGroup.add(sand);

    // Полицейский седан
    const policeCar = buildDetailedCar(true);
    policeCar.position.set(16.0, 0.07, 91.0);
    policeCar.rotation.y = -Math.PI / 5.5;
    beachGroup.add(policeCar);

    policeLightRed = new THREE.PointLight(0xff1122, 3.2, 25);
    policeLightRed.position.set(16.0, 1.8, 91.4);
    beachGroup.add(policeLightRed);

    policeLightBlue = new THREE.PointLight(0x1166ff, 3.2, 25);
    policeLightBlue.position.set(16.0, 1.8, 90.6);
    beachGroup.add(policeLightBlue);

    const cruiserSpot = new THREE.SpotLight(0xedf5ff, 4.5);
    cruiserSpot.position.set(14.5, 0.9, 90.5);
    cruiserSpot.target.position.set(30.0, 0.1, 98.0);
    cruiserSpot.angle = Math.PI / 4.5;
    cruiserSpot.penumbra = 0.45;
    cruiserSpot.distance = 35;
    scene.add(cruiserSpot);
    scene.add(cruiserSpot.target);

    // Тело девушки на песке
    const lyingGirl = createDetailedLyingGirl();
    lyingGirl.position.set(30.0, 0.08, 98.0);
    lyingGirl.rotation.y = Math.PI / 4;
    beachGroup.add(lyingGirl);

    // Детективы с фонарями
    const copMat = new THREE.MeshStandardMaterial({ color: 0x080a0f, roughness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.5 });

    function createOfficer(ox, oz, isCrouch = false, rotY = 0) {
      const cop = new THREE.Group();
      const bodyH = isCrouch ? 1.05 : 1.75;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, bodyH, 8), copMat);
      body.position.y = bodyH / 2;
      cop.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd4b69c }));
      head.position.y = bodyH + 0.08;
      cop.add(head);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), capMat);
      cap.position.y = bodyH + 0.22;
      cop.add(cap);
      const DU = window.DetailUtils;
      DU.cyl(cop, 0.26, 0.26, 0.015, capMat, 0, bodyH + 0.16, 0, 0, 0, 0, 16);         // поля шляпы
      DU.cyl(cop, 0.155, 0.155, 0.03, DU.mat('st_band', { color: 0x1a1410, roughness: 0.6 }), 0, bodyH + 0.18, 0, 0, 0, 0, 12);
      const coat = DU.lathe([[0, bodyH * 0.25], [0.33, bodyH * 0.25], [0.3, bodyH * 0.5], [0.27, bodyH * 0.8], [0.24, bodyH * 0.95], [0, bodyH * 0.95]], DU.mat('st_coat', { color: 0x1a1612, roughness: 0.9 }), 12);
      cop.add(coat);
      DU.box(cop, 0.2, 0.25, 0.04, DU.mat('st_coat', { color: 0x1a1612, roughness: 0.9 }), 0, bodyH * 0.9, 0.2, -0.3, 0, 0);
      [-1, 1].forEach((sd) => {
        if (!isCrouch) DU.cyl(cop, 0.075, 0.065, bodyH * 0.45, copMat, sd * 0.1, bodyH * 0.22, 0, 0, 0, 0, 8);
        DU.box(cop, 0.1, 0.06, 0.22, DU.mat('st_shoe', { color: 0x0a0807, roughness: 0.4 }), sd * 0.1, 0.03, 0.04);
        DU.cyl(cop, 0.06, 0.05, bodyH * 0.38, DU.mat('st_coat', { color: 0x1a1612, roughness: 0.9 }), sd * 0.3, bodyH * 0.7, 0.08, -0.5, 0, sd * 0.15, 8);
      });
      DU.cyl(cop, 0.03, 0.035, 0.22, DU.mat('st_torch', { color: 0x2a2c30, metalness: 0.8, roughness: 0.3 }), 0.33, isCrouch ? 0.7 : 1.2, 0.25, Math.PI / 2, 0, 0, 10);
      DU.merge(cop);

      const torch = new THREE.SpotLight(0xdaf2ff, 3.2);
      torch.position.set(0, isCrouch ? 0.7 : 1.2, 0);
      torch.target.position.set(30.0 - ox, 0.05, 98.0 - oz);
      torch.angle = Math.PI / 5.5;
      torch.penumbra = 0.4;
      torch.distance = 15;
      cop.add(torch);
      cop.add(torch.target);

      cop.position.set(ox, 0.07, oz);
      cop.rotation.y = rotY;
      beachGroup.add(cop);
    }

    createOfficer(27.0, 96.0, false, 0.8);
    createOfficer(28.5, 100.5, false, -0.6);
    createOfficer(31.2, 97.2, true, -1.8);

    scene.add(beachGroup);

    ensureUI();
  }

  // Обработка клавиши [E]
  function onInteract() {
    if (!hoveredObject) return false;

    const obj = hoveredObject;
    if (window.MemoryManager) window.MemoryManager.recall('street:' + obj.id);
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

    if (policeLightRed && policeLightBlue) {
      const strobe = Math.sin(t * 14.0);
      policeLightRed.intensity = strobe > 0.1 ? 3.8 : 0.1;
      policeLightBlue.intensity = strobe < -0.1 ? 3.8 : 0.1;
    }

    if (seaMesh && seaMesh.material.map) {
      seaMesh.material.map.offset.y = Math.sin(t * 0.8) * 0.035;
      seaMesh.material.map.offset.x = t * 0.015;
    }

    lanternGlows.forEach((l, idx) => {
      l.intensity = 1.7 + Math.sin(t * 4.0 + idx * 1.5) * 0.25;
    });

    if (headlightSpot) {
      headlightSpot.intensity = 4.2 + Math.sin(t * 6.0) * 0.25;
    }

    // Проверка наведения на интерактивные объекты улицы
    if (camera) {
      ensureUI();

      const cp = camera.position;

      // Локация улицы лежит при Z > 60.0
      if (cp.z < 60.0) {
        hoveredObject = null;
        if (uiPrompt) uiPrompt.style.display = 'none';
        return;
      }

      let closestDist = Infinity;
      let closestObj = null;

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      for (let i = 0; i < STREET_INTERACTIONS.length; i++) {
        const item = STREET_INTERACTIONS[i];
        const dx = item.pos.x - cp.x;
        const dz = item.pos.z - cp.z;
        const distXZ = Math.sqrt(dx * dx + dz * dz);

        if (distXZ <= item.radius) {
          const toObj = new THREE.Vector3(dx, 0, dz).normalize();
          const dot = camDir.dot(toObj);

          if ((dot > 0.35 || distXZ < 1.8) && distXZ < closestDist) {
            closestDist = distXZ;
            closestObj = item;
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

  // Расчет высоты моста под ногами игрока
  function getBridgeHeightAt(x, z) {
    // Каменные ступени подъема
    if (x >= -9.5 && x <= -0.5 && z >= 67.5 && z < 72.2) {
      const progress = (z - 67.5) / (72.2 - 67.5);
      return Math.max(0.0, Math.min(2.0, progress * 2.0));
    }
    // Вся поверхность удлиненного моста до самого края над морем (до Z = 136.2)
    if (x >= -9.5 && x <= -0.5 && z >= 72.2 && z <= 136.2) {
      return 2.0;
    }
    return null;
  }

  if (window.MemoryManager) STREET_INTERACTIONS.forEach((o) => window.MemoryManager.register('street:' + o.id));

  return { init, update, onInteract, getBridgeHeightAt };
})();