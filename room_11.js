/**
 * Модуль комнаты [11]: "Твин Пикс комната с телевизорами"
 * - Психоделическое озерцо/пятно на полу с постоянным воспроизведением видео floor.mp4 (640x480, 4:3).
 * - Пирамида винтажных ЭЛТ-телевизоров с помехами и сканлайнами.
 * - Интерактивность [E]: включение/выключение воспроизведения видео tv.mp4 на ВСЕХ телевизорах.
 * - Позиционный объемный звук видео с затуханием по дистанции при отдалении от стены ТВ.
 */
window.Room11 = (function () {
  const roomCenter = { x: 14.0, z: 28.0 };
  const tvScreens = [];
  let beamMesh = null;
  let tvAmbientLight = null;

  // 1. Видеопоток tv.mp4 (для телевизоров по клавише E)
  let tvVideoEl = null;
  let tvVideoTexture = null;
  let isTvPlaying = false;
  let tvSync = null;  // ДОБАВЛЕНО: VideoOptimizer rVFC-синхронизатор для tv.mp4
  // ИСПРАВЛЕНО: shared-материалы и текстура вынесены в область модуля,
  // иначе onInteract() не имеет к ним доступа → ReferenceError → ТВ не включаются.
  let girlTexture = null;
  let sharedNormalDisplayMat = null;
  let sharedMainDisplayMat = null;  

  // 2. Видеопоток floor.mp4 (постоянно проигрывается на пятне в полу)
  let floorVideoEl = null;
  let floorVideoTexture = null;
  let floorPuddleMesh = null;
  let floorSync = null;                       // ДОБАВЛЕНО: VideoOptimizer rVFC-синхронизатор для floor.mp4
  let floorPuddlePos = null;                  // ДОБАВЛЕНО: мировая позиция пятна для distance-culling

  // Интерактивная зона стены телевизоров
  const TV_WALL_INTERACT = {
    id: 'tv_wall',
    title: 'СТЕНА ТЕЛЕВИЗОРОВ',
    promptText: '[ E ] ВКЛЮЧИТЬ ТЕЛЕВИЗОРЫ',
    pos: new THREE.Vector3(16.4, 1.35, 28.0),
    radius: 3.8
  };

  let isHovered = false;
  let promptEl = null;

  function ensurePromptUI() {
    if (promptEl) return;
    let p = document.getElementById('room11-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'room11-prompt-tag';
      p.style.cssText = `
        display: none;
        position: fixed;
        top: 55%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(12, 14, 20, 0.95);
        border: 2px solid #5bc0be;
        box-shadow: 0 0 20px rgba(91, 192, 190, 0.7);
        color: #d4f0ff;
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
    promptEl = p;
  }

  // Текстура черного мрамора
  function createBlackMarbleTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#0a0b0e';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(210, 230, 245, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      let x = Math.random() * 512;
      let y = Math.random() * 512;
      ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) {
        x += (Math.random() - 0.5) * 120;
        y += (Math.random() - 0.5) * 120;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  // Альфа-маска для мягких размытых краев пятна на полу
  function createPuddleAlphaMaskTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    const grad = ctx.createRadialGradient(256, 256, 120, 256, 256, 250);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.9, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(256, 256, 250, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  // Статичный портрет девушки
  function createProceduralGirlCanvasTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const bgGrad = ctx.createLinearGradient(0, 0, 512, 0);
    bgGrad.addColorStop(0, '#5a0a10');
    bgGrad.addColorStop(0.5, '#7e1018');
    bgGrad.addColorStop(1, '#5a0a10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 36) {
      ctx.fillStyle = 'rgba(20, 2, 4, 0.45)';
      ctx.fillRect(x, 0, 14, 512);
    }

    ctx.fillStyle = '#140d09';
    ctx.beginPath();
    ctx.moveTo(140, 512);
    ctx.quadraticCurveTo(120, 180, 200, 100);
    ctx.quadraticCurveTo(256, 70, 312, 100);
    ctx.quadraticCurveTo(392, 180, 372, 512);
    ctx.fill();

    const skinGrad = ctx.createRadialGradient(256, 260, 40, 256, 260, 150);
    skinGrad.addColorStop(0, '#ebd2be');
    skinGrad.addColorStop(0.65, '#d9b69b');
    skinGrad.addColorStop(1, '#a67d60');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(256, 275, 105, 135, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b120c';
    ctx.beginPath();
    ctx.moveTo(160, 120);
    ctx.quadraticCurveTo(185, 270, 175, 512);
    ctx.lineTo(130, 512);
    ctx.quadraticCurveTo(140, 200, 160, 120);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(352, 120);
    ctx.quadraticCurveTo(327, 270, 337, 512);
    ctx.lineTo(382, 512);
    ctx.quadraticCurveTo(372, 200, 352, 120);
    ctx.fill();

    const drawEye = (ex, ey) => {
      ctx.fillStyle = '#f0f3f6';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 25, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3a2014';
      ctx.beginPath();
      ctx.arc(ex, ey, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#080808';
      ctx.beginPath();
      ctx.arc(ex, ey, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 3, ey - 3, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1a0e08';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(ex, ey - 3, 27, 14, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    };

    drawEye(205, 245);
    drawEye(307, 245);

    ctx.strokeStyle = '#2b1c14';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(175, 222);
    ctx.quadraticCurveTo(205, 212, 235, 224);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(277, 224);
    ctx.quadraticCurveTo(307, 212, 337, 222);
    ctx.stroke();

    ctx.strokeStyle = '#b58b6e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(256, 235);
    ctx.lineTo(252, 298);
    ctx.quadraticCurveTo(256, 308, 264, 300);
    ctx.stroke();

    ctx.fillStyle = '#9c4349';
    ctx.beginPath();
    ctx.ellipse(256, 355, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7a2830';
    ctx.beginPath();
    ctx.ellipse(256, 357, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let y = 0; y < 512; y += 4) {
      ctx.fillRect(0, y, 512, 1.5);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Сканлайны для ЭЛТ-телевизоров: один высокий холст с полосами и «срывами» рисуется один раз,
  // каждый телевизор получает свою копию текстуры (одна загрузка в GPU) и показывает её четверть
  // со случайным сдвигом — помехи «прыгают», но перерисовки и повторных загрузок нет.
  let crtSharedTex = null;
  function createCRTScanlineCanvas() {
    if (!crtSharedTex) {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 1024;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      for (let y = 0; y < 1024; y += 4) ctx.fillRect(0, y, 128, 1.5);
      for (let i = 0; i < 26; i++) {
        const sy = Math.random() * 1024;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + Math.random() * 0.25})`;
        ctx.fillRect(0, sy, 128, 2 + Math.random() * 6);
      }
      crtSharedTex = new THREE.CanvasTexture(cv);
      crtSharedTex.wrapT = THREE.RepeatWrapping;
    }
    const tex = crtSharedTex.clone();
    tex.repeat.set(1, 0.25);
    tex.needsUpdate = true;
    return { tex, updateScanlines: () => { tex.offset.y = Math.random(); } };
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    girlTexture = createProceduralGirlCanvasTexture();

    // =========================================================================
    // 1. ВИДЕОПОТОК ДЛЯ ТЕЛЕВИЗОРОВ: TV.MP4 (АКТИВАЦИЯ ПО КЛАВИШЕ [E])
    // =========================================================================
    tvVideoEl = document.createElement('video');
    tvVideoEl.src = 'tv.mp4';
    tvVideoEl.crossOrigin = 'anonymous';
    tvVideoEl.loop = true;
    tvVideoEl.muted = true;
    tvVideoEl.playsInline = true;
    tvVideoEl.setAttribute('playsinline', '');
    tvVideoEl.setAttribute('webkit-playsinline', '');
    tvVideoEl.preload = 'auto';

    tvVideoTexture = new THREE.VideoTexture(tvVideoEl);
    if ('colorSpace' in tvVideoTexture) {
      tvVideoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      tvVideoTexture.encoding = THREE.sRGBEncoding;
    }
    tvVideoTexture.generateMipmaps = false;
    tvVideoTexture.minFilter = THREE.LinearFilter;
    tvVideoTexture.magFilter = THREE.LinearFilter;
    tvVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    tvVideoTexture.wrapT = THREE.ClampToEdgeWrapping;

    // ИНТЕГРАЦИЯ VideoOptimizer: rVFC вместо needsUpdate каждый rAF
    tvSync = window.VideoOptimizer.registerTexture(tvVideoEl, tvVideoTexture);

    // =========================================================================
    // 2. ВИДЕОПОТОК ДЛЯ ПЯТНА НА ПОЛУ: FLOOR.MP4 (ПОСТОЯННЫЙ АВТОПЛЕЙ)
    // =========================================================================
    floorVideoEl = document.createElement('video');
    floorVideoEl.src = 'floor.mp4';
    floorVideoEl.crossOrigin = 'anonymous';
    floorVideoEl.loop = true;
    floorVideoEl.muted = true; // Без звука для постоянного воспроизведения
    floorVideoEl.playsInline = true;
    floorVideoEl.setAttribute('playsinline', '');
    floorVideoEl.setAttribute('webkit-playsinline', '');
    floorVideoEl.preload = 'auto';
    floorVideoEl.autoplay = true;

    floorVideoTexture = new THREE.VideoTexture(floorVideoEl);
    if ('colorSpace' in floorVideoTexture) {
      floorVideoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      floorVideoTexture.encoding = THREE.sRGBEncoding;
    }
    floorVideoTexture.generateMipmaps = false;
    floorVideoTexture.minFilter = THREE.LinearFilter;
    floorVideoTexture.magFilter = THREE.LinearFilter;
    floorVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    floorVideoTexture.wrapT = THREE.ClampToEdgeWrapping;

    // ИНТЕГРАЦИЯ VideoOptimizer: rVFC вместо needsUpdate каждый rAF
    floorSync = window.VideoOptimizer.registerTexture(floorVideoEl, floorVideoTexture);

    // Автоматический старт видео на полу при готовности
    floorVideoEl.addEventListener('loadeddata', () => {
      floorVideoTexture.needsUpdate = true;
    });
    floorVideoEl.play().catch(() => {});

    // Пол из чёрного мрамора
    const marbleMat = new THREE.MeshStandardMaterial({
      map: createBlackMarbleTexture(),
      roughness: 0.18,
      metalness: 0.35
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), marbleMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Бордовые шторы на стенах
    const DU = window.DetailUtils;
    const drapeMat = new THREE.MeshStandardMaterial({ color: 0x4a0a10, roughness: 0.9 });
    const drapes = new THREE.Group();
    const addDrape = (w, h, x, y, z, rotY) => {
      const m = DU.pleatedCloth(w, h, Math.round(w * 4), 0.06, drapeMat);
      m.position.set(x, y, z + (rotY === 0 ? 0.07 : rotY === Math.PI ? -0.07 : 0));
      if (rotY === -Math.PI / 2) m.position.x -= 0.07;
      m.rotation.y = rotY;
      m.receiveShadow = true;
      drapes.add(m);
    };
    addDrape(6.8, H, cx, H / 2, cz - 3.4 + 0.05, 0);
    addDrape(6.8, H, cx, H / 2, cz + 3.4 - 0.05, Math.PI);
    addDrape(6.8, H, cx + 3.4 - 0.05, H / 2, cz, -Math.PI / 2);
    DU.merge(drapes);
    scene.add(drapes);

    // =========================================================================
    // 3. ПЯТНО НА ПОЛУ С ВИДЕОТЕКСТУРОЙ FLOOR.MP4
    // =========================================================================
    const alphaMask = createPuddleAlphaMaskTexture();

    // Материал видео-пятна с мягкими размытыми краями в форме эллипса
    const puddleVideoMat = new THREE.MeshBasicMaterial({
      map: floorVideoTexture,
      alphaMap: alphaMask,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2.0,
      polygonOffsetUnits: -2.0
    });

    // Геометрия эллиптического пятна 4.6 x 3.2 м (пропорции 4:3 соответствуют 640x480)
    const puddleGeo = new THREE.CircleGeometry(2.3, 32);
    puddleGeo.scale(1.0, 0.695, 1.0); // Сжатие в эллипс 4.6 x 3.2 м

    floorPuddleMesh = new THREE.Mesh(puddleGeo, puddleVideoMat);
    floorPuddleMesh.rotation.x = -Math.PI / 2;
    floorPuddleMesh.rotation.z = Math.PI / 12; // Легкий наклон овала лужи
    floorPuddleMesh.position.set(cx - 0.2, 0.058, cz);
    scene.add(floorPuddleMesh);
    // ИНТЕГРАЦИЯ VideoOptimizer: мировая позиция пятна для distance-culling
    floorPuddlePos = new THREE.Vector3(cx - 0.2, 0.058, cz);	

    // Подсветка озерца
    const puddleGlow = new THREE.PointLight(0x40e0d0, 1.4, 6.5);
    puddleGlow.position.set(cx - 0.2, 0.35, cz);
    scene.add(puddleGlow);

    // =========================================================================
    // 4. СТЕНА ТЕЛЕВИЗОРОВ С ПОДДЕРЖКОЙ TV.MP4
    // =========================================================================
    const tvGroup = new THREE.Group();
    const woodTvMat = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.6 });
    const plasticTvMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.5 });

    // ИНТЕГРАЦИЯ: shared-материалы вместо 8 разных инстансов.
    // В Chrome каждый материал с VideoTexture вызывает отдельную GPU-fence синхронизацию.
    // При 2 общих материалах (main + normal) переключение текстуры делается 1 раз, а не 8.
    // ИНТЕГРАЦИЯ: shared-материалы вместо 8 разных инстансов.
    sharedNormalDisplayMat = new THREE.MeshBasicMaterial({
      map: girlTexture,
      color: 0xbed8ff
    });
    sharedMainDisplayMat = new THREE.MeshBasicMaterial({
      map: girlTexture,
      color: 0xffffff
    });

    function createTVWithScreen(w, h, d, x, y, z, isWood = true, isMain = false) {
      const singleTv = new THREE.Group();
      const caseMat = isWood ? woodTvMat : plasticTvMat;
      const bezelMat = DU.mat('r11_bezel', { color: 0x0f1013, roughness: 0.35 });
      const trimMat = DU.mat('r11_trim', { color: 0xa8acb2, metalness: 0.8, roughness: 0.3 });
      const ventMat = DU.mat('r11_vent', { color: 0x050506, roughness: 1 });
      // Корпус: передняя часть + «горб» кинескопа сзади
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d * 0.6), caseMat);
      body.position.z = d * 0.2;
      body.castShadow = true;
      singleTv.add(body);
      DU.box(singleTv, w * 0.72, h * 0.75, d * 0.42, caseMat, 0, 0, -d * 0.29);
      DU.box(singleTv, w * 0.4, h * 0.4, d * 0.1, caseMat, 0, 0, -d * 0.53);
      // Бортик вокруг кинескопа (экран в нише)
      const sw = w * 0.78, sh = h * 0.78;
      DU.box(singleTv, sw + 0.06, 0.03, 0.03, bezelMat, 0, sh / 2 + 0.015, d / 2 + 0.005);
      DU.box(singleTv, sw + 0.06, 0.03, 0.03, bezelMat, 0, -sh / 2 - 0.015, d / 2 + 0.005);
      DU.box(singleTv, 0.03, sh, 0.03, bezelMat, -sw / 2 - 0.015, 0, d / 2 + 0.005);
      DU.box(singleTv, 0.03, sh, 0.03, bezelMat, sw / 2 + 0.015, 0, d / 2 + 0.005);
      DU.box(singleTv, w + 0.01, 0.015, d * 0.6 + 0.01, trimMat, 0, h / 2 - 0.02, d * 0.2);
      // Решётки вентиляции по бокам и сверху
      for (let k = 0; k < 6; k++) {
        DU.box(singleTv, 0.005, h * 0.5, 0.015, ventMat, -w / 2 - 0.001, 0, d * 0.05 + k * 0.04);
        DU.box(singleTv, 0.005, h * 0.5, 0.015, ventMat, w / 2 + 0.001, 0, d * 0.05 + k * 0.04);
        DU.box(singleTv, w * 0.5, 0.005, 0.015, ventMat, 0, h / 2 + 0.001, d * 0.05 + k * 0.04);
      }
      // Ножки и кабель сзади
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => DU.cyl(singleTv, 0.025, 0.03, 0.025, bezelMat, sx * (w / 2 - 0.08), -h / 2 - 0.012, d * 0.2 + sz * (d * 0.22), 0, 0, 0, 8)));
      DU.cyl(singleTv, 0.012, 0.012, 0.6, ventMat, 0.1, -h / 2 - 0.1, -d * 0.5, 0.6, 0, 0, 5);
      // «Рога» антенны на верхних телевизорах
      if (y > 2.0) {
        DU.sphere(singleTv, 0.05, bezelMat, 0, h / 2 + 0.03, -d * 0.2, 1, 0.6, 1, 10);
        [-1, 1].forEach((sd) => DU.cyl(singleTv, 0.005, 0.005, 0.7, trimMat, sd * 0.15, h / 2 + 0.34, -d * 0.2, 0, 0, -sd * 0.45, 5));
      }

      // Полотно экрана (пропорция 4:3 под 640x480)
      // Полотно экрана (пропорция 4:3 под 640x480)
      const screenGeo = new THREE.PlaneGeometry(w * 0.78, h * 0.78);
      const displayMat = isMain ? sharedMainDisplayMat : sharedNormalDisplayMat;
      const tvScreen = new THREE.Mesh(screenGeo, displayMat);
      tvScreen.position.set(0, 0, d / 2 + 0.01);
      tvScreen.userData.keep = true;
      singleTv.add(tvScreen);

      // Слой со сканлайнами и катодными помехами
      const crtObj = createCRTScanlineCanvas(256, 256);
      const overlayMat = new THREE.MeshBasicMaterial({
        map: crtObj.tex,
        transparent: true,
        opacity: isMain ? 0.32 : 0.55,
        blending: THREE.NormalBlending
      });
      const scanlineScreen = new THREE.Mesh(screenGeo, overlayMat);
      scanlineScreen.position.set(0, 0, d / 2 + 0.015);
      scanlineScreen.userData.keep = true;
      singleTv.add(scanlineScreen);

      // Ручки настройки с насечкой, полоса динамика
      const knobMat = DU.mat('r11_knob', { color: 0x888888, metalness: 0.8, roughness: 0.3 });
      [h * 0.18, -h * 0.18].forEach((ky) => {
        DU.cyl(singleTv, 0.032, 0.034, 0.035, knobMat, w * 0.445, ky, d / 2 + 0.02, Math.PI / 2, 0, 0, 16);
        DU.box(singleTv, 0.006, 0.03, 0.004, ventMat, w * 0.445, ky + 0.01, d / 2 + 0.039);
      });
      for (let k = 0; k < 4; k++) DU.box(singleTv, 0.04, 0.004, 0.004, ventMat, w * 0.445, -h * 0.36 + k * 0.012, d / 2 + 0.003);

      singleTv.position.set(x, y, z);
      tvGroup.add(singleTv);

      tvScreens.push({
        displayMat: displayMat,
        defaultTexture: girlTexture,
        crtObj: crtObj,
        isMain: isMain,
        mesh: tvScreen
      });
    }

    // Пирамида телевизоров
    createTVWithScreen(1.2, 0.85, 0.65, -1.2, 0.45, 0, true, false);
    createTVWithScreen(1.1, 0.85, 0.65, 0.0, 0.45, 0, false, false);
    createTVWithScreen(1.2, 0.85, 0.65, 1.2, 0.45, 0, true, false);

    createTVWithScreen(1.0, 0.75, 0.6, -1.1, 1.25, 0, false, false);
    // Центральный главный телевизор
    createTVWithScreen(1.4, 0.95, 0.7, 0.05, 1.35, 0.05, true, true);
    createTVWithScreen(1.0, 0.75, 0.6, 1.15, 1.25, 0, false, false);

    createTVWithScreen(1.1, 0.8, 0.6, 0.05, 2.22, 0, true, false);
    createTVWithScreen(1.1, 0.8, 0.6, -2.4, 0.42, 1.2, true, false);

    DU.merge(tvGroup);
    tvGroup.position.set(cx + 3.0, 0.05, cz);
    tvGroup.rotation.y = -Math.PI / 2;
    scene.add(tvGroup);

    tvAmbientLight = new THREE.PointLight(0xa5d5ff, 2.2, 8.5);
    tvAmbientLight.position.set(cx + 2.0, 1.5, cz);
    scene.add(tvAmbientLight);

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx + 2.4, 0, cz - 2.0),
        new THREE.Vector3(cx + 3.4, 2.6, cz + 2.0)
      ));
    }

    // Горизонтальный луч энергии
    const beamGeo = new THREE.CylinderGeometry(0.015, 0.015, 6.4, 8);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.rotation.z = Math.PI / 2;
    beamMesh.position.set(cx, 1.1, cz);
    scene.add(beamMesh);

    ensurePromptUI();
  }

  // Переключение воспроизведения tv.mp4 на телевизорах
  function onInteract() {
    if (!isHovered) return false;
    if (window.MemoryManager) window.MemoryManager.recall('room11:tvwall');

    if (!isTvPlaying) {
      if (tvVideoEl) {
        tvVideoEl.muted = false;
        tvVideoEl.volume = 1.0;
        tvVideoEl.currentTime = 0;
        // Устанавливаем isTvPlaying ДО play(), иначе managePlayback в update()
        // поставит видео на паузу в первом же кадре, play() promise упадёт с AbortError,
        // и текстуры не переключатся (возврат старого бага).
        isTvPlaying = true;
        tvVideoEl.play().then(() => {
          // ИНТЕГРАЦИЯ: 2 needsUpdate вместо 8
          sharedNormalDisplayMat.map = tvVideoTexture;
          sharedNormalDisplayMat.needsUpdate = true;
          sharedMainDisplayMat.map = tvVideoTexture;
          sharedMainDisplayMat.needsUpdate = true;
          if (promptEl) {
            promptEl.textContent = '[ E ] ВЫКЛЮЧИТЬ ТЕЛЕВИЗОРЫ';
          }
        }).catch((err) => {
          isTvPlaying = false;
          console.warn('tv.mp4 playback blocked/failed:', err);
        });
      }
    } else {
      if (tvVideoEl) {
        tvVideoEl.pause();
        isTvPlaying = false;
        // ИНТЕГРАЦИЯ: возврат на статичную текстуру через shared-материалы
        sharedNormalDisplayMat.map = girlTexture;
        sharedNormalDisplayMat.needsUpdate = true;
        sharedMainDisplayMat.map = girlTexture;
        sharedMainDisplayMat.needsUpdate = true;
        if (promptEl) {
          promptEl.textContent = '[ E ] ВКЛЮЧИТЬ ТЕЛЕВИЗОРЫ';
        }
      }
    }
    return true;
  }

  function startVideoOnUserGesture() {
    // Гарантированный запуск/продолжение видео на полу
    if (floorVideoEl && floorVideoEl.paused) {
      floorVideoEl.play().catch(() => {});
    }
    // Возобновление ТВ при необходимости
    if (tvVideoEl && tvVideoEl.paused && isTvPlaying) {
      tvVideoEl.play().catch(() => {});
    }
  }

  function update(delta, time, camera) {
    if (tvAmbientLight) {
      if (Math.random() > 0.92) {
        tvAmbientLight.intensity = (isTvPlaying ? 2.6 : 1.4) + Math.random() * 1.4;
      } else {
        tvAmbientLight.intensity = (isTvPlaying ? 2.8 : 2.1) + Math.sin(time * 0.012) * 0.25;
      }
    }

    // ИНТЕГРАЦИЯ VideoOptimizer:
    // 1) floor.mp4 — дистанционный culling (18 м от пятна) + rVFC-синхронизация
    // 2) tv.mp4 — culling + сохранение условия isTvPlaying (не играет без [E])
    if (camera) {
      const isNearFloor = window.VideoOptimizer.managePlayback(
        floorVideoEl,
        floorPuddlePos,
        camera,
        18.0
      );
      if (isNearFloor && floorSync) floorSync.update();

      const isNearTV = window.VideoOptimizer.managePlayback(
        tvVideoEl,
        TV_WALL_INTERACT.pos,
        camera,
        18.0,
        isTvPlaying  // условие: ТВ не запускается без нажатия [E]
      );
      if (isNearTV && isTvPlaying && tvSync) tvSync.update();
    }

    // ИНТЕГРАЦИЯ: CRT-обновления отсекаются по дистанции и реже выполняются.
    // Раньше: ~5 полных перерисовок canvas + texture upload в каждом кадре.
    // Сейчас: 1-2 в кадре вблизи ТВ; 0 вдали.
    const crtNear = camera && camera.position.distanceTo(TV_WALL_INTERACT.pos) < 15.0;
    if (crtNear) {
      tvScreens.forEach((tv) => {
        // было Math.random() > 0.4 — стало > 0.75 (в ~2.5 раза реже)
        if (Math.random() > 0.75) {
          tv.crtObj.updateScanlines();   // только сдвиг текстуры — без загрузки в GPU
        }
        if (Math.random() > 0.95) {
          tv.mesh.position.y = (Math.random() - 0.5) * 0.01;
        }
      });
    }

    // Легкое покачивание/дыхание пятна
    if (floorPuddleMesh) {
      floorPuddleMesh.material.opacity = 0.86 + Math.sin(time * 0.003) * 0.08;
    }

    if (beamMesh) {
      beamMesh.scale.x = 1.0 + (Math.random() - 0.5) * 0.3;
      beamMesh.position.y = 1.1 + Math.sin(time * 0.006) * 0.02;
    }

    // Проверка приближения игрока и позиционный звук
    if (camera) {
      ensurePromptUI();

      const cp = camera.position;

      // Комната 11 ограничена координатами X: 10.5..17.5, Z: 24.5..31.5
      if (cp.x < 10.5 || cp.x > 18.0 || cp.z < 24.0 || cp.z > 32.0) {
        isHovered = false;
        if (promptEl) promptEl.style.display = 'none';

        // Затухание звука ТВ при выходе из комнаты
        if (tvVideoEl && isTvPlaying && !tvVideoEl.paused) {
          const d = cp.distanceTo(TV_WALL_INTERACT.pos);
          if (d > 10.0) {
            tvVideoEl.volume = 0;
          } else {
            tvVideoEl.volume = Math.max(0, 1.0 - (d - 3.0) / 7.0);
          }
        }
        return;
      }

      const dx = TV_WALL_INTERACT.pos.x - cp.x;
      const dz = TV_WALL_INTERACT.pos.z - cp.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      const toObj = new THREE.Vector3(dx, 0, dz).normalize();
      const dot = camDir.dot(toObj);

      if (distXZ <= TV_WALL_INTERACT.radius && (dot > 0.35 || distXZ < 1.8)) {
        isHovered = true;
        if (promptEl) {
          promptEl.textContent = isTvPlaying ? '[ E ] ВЫКЛЮЧИТЬ ТЕЛЕВИЗОРЫ' : TV_WALL_INTERACT.promptText;
          promptEl.style.display = 'block';
        }
      } else {
        isHovered = false;
        if (promptEl) {
          promptEl.style.display = 'none';
        }
      }

      // Позиционный расчет громкости ТВ
      if (tvVideoEl && isTvPlaying && !tvVideoEl.paused) {
        const minDist = 2.5;
        const maxDist = 8.5;
        if (distXZ <= minDist) {
          tvVideoEl.volume = 1.0;
        } else if (distXZ < maxDist) {
          const factor = 1.0 - (distXZ - minDist) / (maxDist - minDist);
          tvVideoEl.volume = Math.max(0, Math.min(1, factor));
        } else {
          tvVideoEl.volume = 0;
        }
      }
    }
  }

  if (window.MemoryManager) window.MemoryManager.register('room11:tvwall');

  return { init, update, onInteract, startAudioOnUserGesture: startVideoOnUserGesture };
})();