/**
 * Модуль комнаты 5: "Сцена и театральный зал"
 * - Проекция scene1.mp4 на сцене (AdditiveBlending).
 * - Настенный экран wall1.mp4 на южной стене зала.
 * - Стилизованная надпись CRISTIE на стене.
 * - Интегрирован VideoOptimizer: аппаратное отсечение и синхронизация по requestVideoFrameCallback
 *   с fallback по currentTime (обход rVFC throttling в Chromium).
 */
window.VideoOptimizer = window.VideoOptimizer || (function () {
  function registerTexture(videoEl, videoTexture) {
    if (!videoEl || !videoTexture) return { update: () => {} };

    videoTexture.generateMipmaps = false;
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;

    let hasNewFrame = false;
    let rVFCActive = false;

    // ДВОЙНАЯ СТРАХОВКА (Chromium rVFC throttling fix):
    // 1) rVFC — основной путь, идеально синхронизирован с декодером.
    // 2) Счётчик декодированных кадров (getVideoPlaybackQuality) — если rVFC "молчит"
    //    (в Chromium rVFC часто приходит реже реальной частоты видео), но декодер выдал
    //    новый кадр — обновляемся.
    //    ВАЖНО: раньше здесь сравнивался currentTime, но в Chrome он интерполируется и
    //    меняется на КАЖДОМ кадре rAF (60–144 Гц), из-за чего видео заново загружалось в GPU
    //    каждый кадр (синхронная и дорогая операция в Chrome), хотя новых кадров нет (~30 Гц).
    //    В Firefox currentTime меняется только с новым кадром — отсюда и разница в скорости.
    const hasQuality = typeof videoEl.getVideoPlaybackQuality === 'function';
    let lastDecodedFrames = -1;
    let lastUpdateTime = -1; // currentTime, для которого текстура уже обновлена

    function decodedFrames() {
      const q = videoEl.getVideoPlaybackQuality();
      return q ? q.totalVideoFrames : -1;
    }

    function frameCallback() {
      hasNewFrame = true;
      if (!videoEl.paused && !videoEl.ended) {
        videoEl.requestVideoFrameCallback(frameCallback);
      } else {
        rVFCActive = false;
      }
    }

    function ensureRVFC() {
      if ('requestVideoFrameCallback' in videoEl && !rVFCActive && !videoEl.paused) {
        rVFCActive = true;
        videoEl.requestVideoFrameCallback(frameCallback);
      }
    }

    if ('requestVideoFrameCallback' in videoEl) {
      videoEl.addEventListener('play', ensureRVFC);
      ensureRVFC();
    }

    let lastTime = -1;

    return {
      update() {
        if (videoEl.paused || videoEl.ended || videoEl.readyState < 2) return;

        if ('requestVideoFrameCallback' in videoEl) {
          ensureRVFC();

          const frames = hasQuality ? decodedFrames() : -1;
          const t = videoEl.currentTime;
          let fresh = false;

          if (hasNewFrame) {
            // Основной путь: rVFC сообщил о новом кадре.
            fresh = true;
          } else if (frames > 0) {
            // Fallback: rVFC "молчит", но декодер выдал новый кадр.
            fresh = frames !== lastDecodedFrames ||
              // страховка, если счётчик кадров вдруг не обновляется: не реже ~12 раз/сек
              t < lastUpdateTime || t - lastUpdateTime > 0.08;
          } else {
            // Счётчика кадров нет — старое поведение по currentTime.
            fresh = t !== lastUpdateTime;
          }

          if (fresh) {
            videoTexture.needsUpdate = true;
            hasNewFrame = false;
            lastDecodedFrames = frames;
            lastUpdateTime = t;
          }
        } else {
          if (videoEl.currentTime !== lastTime) {
            lastTime = videoEl.currentTime;
            videoTexture.needsUpdate = true;
          }
        }
      }
    };
  }

  // Камера видит экран? Кадры видео, которых не видно, в GPU не загружаем — в Chrome каждая
  // загрузка texImage2D(video) синхронная и дорогая (см. OPTIMIZATION_NOTES.md).
  const _vf = new THREE.Frustum();
  const _vm = new THREE.Matrix4();
  const _vs = new THREE.Sphere();
  function inView(camera, worldPos, radius) {
    _vm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _vf.setFromProjectionMatrix(_vm);
    _vs.center.copy(worldPos);
    _vs.radius = radius;
    return _vf.intersectsSphere(_vs);
  }

  // Возвращает true, если кадр нужно обновить (видео играет, рядом и экран в кадре)
  function managePlayback(videoEl, worldPos, camera, maxDist = 26.0, condition = true, radius = 5.0) {
    if (!videoEl || !camera || !worldPos) return false;
    const d = camera.position.distanceTo(worldPos);
    const inRange = d <= maxDist;

    if (inRange && condition) {
      if (videoEl.paused && videoEl.readyState >= 2) {
        videoEl.play().catch(() => {});
      }
    } else {
      if (!videoEl.paused) {
        videoEl.pause();
      }
    }
    return inRange && condition && inView(camera, worldPos, radius);
  }

  return { registerTexture, managePlayback };
})();

window.Room5 = (function () {
  let smokeGeo = null;
  let smokeDrift = [];
  const smokeCount = 180;
  const roomH = 9.5;
  const stageH = 1.35;

  const roomW = 45;
  const roomD = 19;
  const roomCenterX = -1;
  const roomCenterZ = -14.5;

  let stageVideoEl = null;
  let stageVideoTexture = null;
  let stageFigureMesh = null;
  const stagePos = new THREE.Vector3(16.5, stageH, roomCenterZ);

  let wallVideoEl = null;
  let wallVideoTexture = null;
  let wallScreenMesh = null;
  let wallScreenMat = null;
  const wallScreenPos = new THREE.Vector3(-4.0, 3.4, -5.35);

  let stageVideoSync = null;
  let wallVideoSync = null;

  function createWoodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#3a2517'; ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 24) {
      ctx.fillStyle = `rgb(${45 + Math.random()*20}, ${28 + Math.random()*15}, 18)`;
      ctx.fillRect(0, y, 512, 22);
      ctx.fillStyle = '#100a06';
      ctx.fillRect(0, y + 22, 512, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createCurtainNormalMap() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgb(128, 128, 255)'; ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x++) {
      const angle = (x / 24) * Math.PI * 2;
      const nx = Math.floor(128 + Math.sin(angle) * 70);
      ctx.fillStyle = `rgb(${nx}, 128, 240)`;
      ctx.fillRect(x, 0, 1, 256);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 1);
    return tex;
  }

  function createSmokeTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.3, 'rgba(230, 230, 240, 0.25)');
    grad.addColorStop(0.7, 'rgba(180, 180, 200, 0.05)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  }

  function createCristieWallTextTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 1024, 1024);

    const lines = [
      "C - Catastrophic",
      "R - Redemptive",
      "I - Infatuated",
      "S - Sacrificial",
      "T - Tender",
      "I - Immortal",
      "E - Enchanting"
    ];

    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const startY = 120;
    const stepY = 115;

    lines.forEach((line, idx) => {
      const y = startY + idx * stepY;
      ctx.fillStyle = 'rgba(10, 0, 2, 0.85)';
      ctx.fillText(line, 54, y + 4);
      ctx.fillStyle = '#6e0f17';
      ctx.fillText(line, 52, y + 2);
      ctx.fillStyle = '#f7ede2';
      ctx.fillText(line, 50, y);
      ctx.fillStyle = '#e63946';
      ctx.fillText(line.charAt(0), 50, y);
    });

    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function init(scene) {
    const stageW = 10, stageD = 15;
    const stageX = roomCenterX + roomW / 2 - stageW / 2 - 1.5;
    const stageZ = roomCenterZ;

    const stageMat = new THREE.MeshStandardMaterial({ map: createWoodTexture(), roughness: 0.65 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.95 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x17181e, roughness: 0.9 });
    const curtainMat = new THREE.MeshStandardMaterial({
      color: 0x3d171c,
      normalMap: createCurtainNormalMap(),
      roughness: 0.9
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x181418, roughness: 0.85 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4, metalness: 0.6 });

    const floorGeo = new THREE.PlaneGeometry(roomW, roomD);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(roomCenterX, 0.02, roomCenterZ);
    floor.receiveShadow = true;
    scene.add(floor);

    const ceil = new THREE.Mesh(floorGeo, wallMat);
    ceil.position.set(roomCenterX, roomH, roomCenterZ);
    ceil.rotation.x = Math.PI / 2;
    scene.add(ceil);

    const addWall = (w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      scene.add(mesh);
    };

    addWall(4.5, roomH, 0.6, -21.25, roomH / 2, roomCenterZ - roomD / 2);
    addWall(36.5, roomH, 0.6, 3.25, roomH / 2, roomCenterZ - roomD / 2);
    addWall(4.0, roomH - 3.2, 0.6, -17.0, 3.2 + (roomH - 3.2) / 2, roomCenterZ - roomD / 2);

    addWall(0.6, roomH, roomD, roomCenterX + roomW / 2, roomH / 2, roomCenterZ);
    addWall(roomW, roomH, 0.6, roomCenterX, roomH / 2, roomCenterZ + roomD / 2);

    const doorW = 3.2, doorH = 3.2;
    const sideD = (roomD - doorW) / 2;
    addWall(0.6, roomH, sideD, roomCenterX - roomW / 2, roomH / 2, roomCenterZ - roomD / 2 + sideD / 2);
    addWall(0.6, roomH, sideD, roomCenterX - roomW / 2, roomH / 2, roomCenterZ + roomD / 2 - sideD / 2);
    addWall(0.6, roomH - doorH, doorW, roomCenterX - roomW / 2, doorH + (roomH - doorH) / 2, roomCenterZ);

    const stage = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, stageD), stageMat);
    stage.position.set(stageX, stageH / 2, stageZ);
    stage.receiveShadow = true;
    stage.castShadow = true;
    scene.add(stage);

    const DU = window.DetailUtils;
    const goldMat = DU.mat('r5_gold', { color: 0xc9a13b, metalness: 0.85, roughness: 0.3 });
    const darkWood = DU.mat('r5_darkWood', { color: 0x1e120b, roughness: 0.55 });
    const blackMetal = DU.mat('r5_blackMetal', { color: 0x0c0c0f, roughness: 0.45, metalness: 0.7 });

    // ЗАДНИК-ШТОРА: от стены до стены и от пола до потолка, со складками,
    // ламбрекеном с фестонами и золотой бахромой
    const innerD = roomD - 0.6;                       // между внутренними гранями боковых стен
    const curtainX = stageX + stageW / 2 - 0.3;
    const curtainGroup = new THREE.Group();
    const backdrop = DU.pleatedCloth(innerD, roomH, 34, 0.11, curtainMat, 240);
    backdrop.receiveShadow = true;
    curtainGroup.add(backdrop);
    // Ламбрекен: три фестона с провисом
    const valanceMat = DU.mat('r5_valance', { color: 0x5a1520, roughness: 0.85, side: THREE.DoubleSide });
    for (let k = 0; k < 3; k++) {
      const sw = innerD / 3;
      const swag = DU.pleatedCloth(sw + 0.4, 1.3, 6, 0.06, valanceMat, 48, 0.45);
      swag.position.set(-innerD / 2 + sw * (k + 0.5), roomH / 2 - 0.55, 0.22);
      curtainGroup.add(swag);
      // Кисти с золотыми шнурами между фестонами
      if (k < 2) {
        const tx = -innerD / 2 + sw * (k + 1);
        DU.cyl(curtainGroup, 0.012, 0.012, 1.1, goldMat, tx, roomH / 2 - 0.9, 0.32, 0, 0, 0, 6);
        const tassel = DU.lathe([[0, 0], [0.07, 0.02], [0.09, 0.2], [0.04, 0.26], [0.05, 0.3], [0, 0.34]], goldMat, 10);
        tassel.position.set(tx, roomH / 2 - 1.8, 0.32);
        curtainGroup.add(tassel);
      }
    }
    // Бахрома по низу ламбрекена
    for (let fz = -innerD / 2; fz <= innerD / 2; fz += 0.09) {
      const sag = Math.sin(((fz + innerD / 2) % (innerD / 3)) / (innerD / 3) * Math.PI) * 0.45;
      DU.cyl(curtainGroup, 0.012, 0.006, 0.16, goldMat, fz, roomH / 2 - 1.28 - sag, 0.26, 0, 0, 0, 5);
    }
    DU.box(curtainGroup, innerD, 0.25, 0.3, darkWood, 0, roomH / 2 - 0.12, 0.2);   // карниз
    DU.box(curtainGroup, innerD, 0.04, 0.32, goldMat, 0, roomH / 2 - 0.26, 0.21);
    DU.merge(curtainGroup);
    curtainGroup.rotation.y = -Math.PI / 2;            // лицом к залу (-X)
    curtainGroup.position.set(curtainX, roomH / 2, stageZ);
    scene.add(curtainGroup);

    // ПОРТАЛ СЦЕНЫ (просцениум), КРОМКА, РАМПА, СТУПЕНИ
    const stageDetails = new THREE.Group();
    const frontX = stageX - stageW / 2;
    // Кромка сцены с молдингом и филёнками
    DU.box(stageDetails, 0.08, 0.1, stageD + 0.1, goldMat, frontX - 0.02, stageH - 0.05, stageZ);
    DU.box(stageDetails, 0.06, 0.06, stageD, darkWood, frontX - 0.03, 0.05, stageZ);
    for (let pz = -stageD / 2 + 0.8; pz < stageD / 2 - 0.5; pz += 1.5) {
      DU.box(stageDetails, 0.03, stageH - 0.4, 1.2, darkWood, frontX - 0.02, stageH / 2, stageZ + pz + 0.6);
      DU.box(stageDetails, 0.02, stageH - 0.55, 1.05, DU.mat('r5_panelInset', { color: 0x2c1a10, roughness: 0.5 }), frontX - 0.035, stageH / 2, stageZ + pz + 0.6);
    }
    // Рампа: огоньки под металлическими козырьками (без источников света)
    const footBulb = DU.basic('r5_footBulb', { color: 0xffe2a8, toneMapped: false });
    for (let pz = -stageD / 2 + 0.6; pz <= stageD / 2 - 0.6; pz += 0.9) {
      DU.box(stageDetails, 0.18, 0.06, 0.32, blackMetal, frontX + 0.15, stageH + 0.03, stageZ + pz, 0, 0, -0.35);
      DU.sphere(stageDetails, 0.035, footBulb, frontX + 0.2, stageH + 0.04, stageZ + pz, 1, 0.6, 1, 8);
    }
    // Колонны портала с базами и капителями, балка с картушем
    [-1, 1].forEach((side) => {
      const pz = stageZ + side * (stageD / 2 - 0.2);
      DU.box(stageDetails, 0.8, 0.5, 0.7, darkWood, frontX + 0.2, stageH + 0.25, pz);
      DU.cyl(stageDetails, 0.26, 0.28, roomH - stageH - 1.7, darkWood, frontX + 0.2, stageH + 0.5 + (roomH - stageH - 1.7) / 2, pz, 0, 0, 0, 16);
      for (let f = 0; f < 8; f++) {
        const a = (f / 8) * Math.PI * 2;
        DU.box(stageDetails, 0.03, roomH - stageH - 1.8, 0.03, goldMat, frontX + 0.2 + Math.cos(a) * 0.265, stageH + 0.5 + (roomH - stageH - 1.7) / 2, pz + Math.sin(a) * 0.265);
      }
      DU.box(stageDetails, 0.8, 0.25, 0.7, goldMat, frontX + 0.2, roomH - 1.08, pz);
    });
    DU.box(stageDetails, 0.7, 0.95, stageD, darkWood, frontX + 0.2, roomH - 0.48, stageZ);
    DU.box(stageDetails, 0.74, 0.08, stageD + 0.04, goldMat, frontX + 0.2, roomH - 0.98, stageZ);
    const cartouche = new THREE.Shape();
    cartouche.moveTo(-1.2, 0); cartouche.bezierCurveTo(-1.2, 0.5, -0.4, 0.4, 0, 0.7);
    cartouche.bezierCurveTo(0.4, 0.4, 1.2, 0.5, 1.2, 0); cartouche.closePath();
    const cartMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(cartouche, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), goldMat);
    cartMesh.rotation.y = -Math.PI / 2;
    cartMesh.position.set(frontX - 0.15, roomH - 0.85, stageZ);
    stageDetails.add(cartMesh);
    // Ступени на сцену у ближнего края
    for (let st = 0; st < 4; st++) {
      const h = stageH * (st + 1) / 4;
      DU.box(stageDetails, 0.35, h, 1.4, stageMat, frontX - 1.4 + st * 0.35, h / 2, stageZ + stageD / 2 - 1.1);
      DU.box(stageDetails, 0.37, 0.03, 1.42, goldMat, frontX - 1.4 + st * 0.35, h + 0.005, stageZ + stageD / 2 - 1.1);
    }
    DU.merge(stageDetails);
    scene.add(stageDetails);

    // ТЕАТРАЛЬНЫЕ КРЕСЛА: чугунные боковины, мягкое сиденье и спинка в деревянной раковине,
    // подлокотники с деревянной накладкой, таблички рядов
    const rows = 8, cols = 8;
    const seatW = 0.52, seatD = 0.48, backH = 0.65;
    const chairsGroup = new THREE.Group();
    const velvet = DU.mat('r5_seatVelvet', { color: 0x4a0e16, roughness: 0.95 });
    const shellWood = DU.mat('r5_shellWood', { color: 0x2a170c, roughness: 0.5 });
    const standardShape = new THREE.Shape();
    standardShape.moveTo(-0.26, 0); standardShape.lineTo(0.2, 0); standardShape.lineTo(0.16, 0.12);
    standardShape.bezierCurveTo(0.12, 0.35, 0.22, 0.55, 0.24, 0.66);
    standardShape.lineTo(-0.2, 0.66); standardShape.bezierCurveTo(-0.16, 0.4, -0.24, 0.2, -0.22, 0.1);
    standardShape.closePath();
    const standardGeo = new THREE.ExtrudeGeometry(standardShape, { depth: 0.05, bevelEnabled: false });
    const plateCanvas = (txt) => DU.canvasTex(64, 32, (c) => {
      c.fillStyle = '#c9a13b'; c.fillRect(0, 0, 64, 32);
      c.fillStyle = '#2a1a05'; c.font = 'bold 20px Georgia'; c.textAlign = 'center'; c.fillText(txt, 32, 23);
    });

    function addStandard(chair, z) {
      const st = new THREE.Mesh(standardGeo, armMat);
      st.position.set(0, 0, z - 0.025);
      chair.add(st);
      DU.box(chair, seatD * 1.0, 0.04, 0.09, shellWood, 0.0, 0.68, z);          // деревянная накладка
    }

    for (let r = 0; r < rows; r++) {
      const rowX = stageX - 2.5 - r * 1.35;
      if (rowX > frontX - 0.35) continue;   // первые ряды всё равно скрыты внутри сцены
      for (let c = 0; c < cols; c++) {
        if (c === 3 || c === 4) continue;
        const posZ = roomCenterZ + (c - cols / 2 + 0.5) * 0.85;
        const chair = new THREE.Group();
        // Сиденье: основание + мягкая подушка с валиком спереди
        DU.box(chair, seatD, 0.06, seatW, seatMat, 0, 0.42, 0);
        DU.box(chair, seatD - 0.04, 0.08, seatW - 0.04, velvet, 0.0, 0.49, 0);
        DU.cyl(chair, 0.045, 0.045, seatW - 0.04, velvet, seatD / 2 - 0.04, 0.49, 0, Math.PI / 2, 0, 0, 10);
        // Спинка: деревянная раковина + мягкая вставка + валик сверху
        const back = new THREE.Group();
        DU.box(back, 0.05, backH, seatW, shellWood, -0.03, 0, 0);
        DU.box(back, 0.06, backH - 0.1, seatW - 0.08, velvet, 0.03, 0.0, 0);
        DU.cyl(back, 0.04, 0.04, seatW, velvet, 0.01, backH / 2, 0, Math.PI / 2, 0, 0, 10);
        back.position.set(-seatD / 2 + 0.05, 0.45 + backH / 2 + 0.02, 0);
        back.rotation.z = 0.12;
        chair.add(back);
        // Боковины-подлокотники (общие у соседних кресел)
        addStandard(chair, -seatW / 2 - 0.03);
        if (c === cols - 1 || c === 2) addStandard(chair, seatW / 2 + 0.03);
        // Табличка с номером ряда на крайних креслах у прохода
        if (c === 2 || c === 5) {
          const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ map: plateCanvas(String(r + 1)) }));
          plate.position.set(0.05, 0.55, c === 2 ? seatW / 2 + 0.06 : -seatW / 2 - 0.06);
          plate.rotation.y = c === 2 ? 0 : Math.PI;
          chair.add(plate);
        }
        chair.position.set(rowX, 0, posZ);
        chairsGroup.add(chair);
      }
    }
    DU.merge(chairsGroup);
    scene.add(chairsGroup);

    const spot = new THREE.SpotLight(0xfff4e2, 8.5);
    spot.position.set(stageX - 2, roomH - 0.3, stageZ);
    spot.target.position.set(stageX, stageH, stageZ);
    spot.angle = Math.PI / 4.8;
    spot.penumbra = 0.55;
    spot.distance = 25;
    spot.decay = 1.3;
    spot.castShadow = true;
    scene.add(spot);
    scene.add(spot.target);
    {
      const DUx = window.DetailUtils;
      const fixture = new THREE.Group();
      const body = DUx.mat('r5_spotBody', { color: 0x15161a, metalness: 0.7, roughness: 0.4 });
      DUx.cyl(fixture, 0.22, 0.28, 0.7, body, 0, 0, 0, 0, 0, 0, 16);
      DUx.cyl(fixture, 0.3, 0.3, 0.06, body, 0, -0.36, 0, 0, 0, 0, 16);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), DUx.basic('r5_spotLens', { color: 0xfff4d8, toneMapped: false }));
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -0.4;
      fixture.add(lens);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const door = DUx.box(fixture, 0.34, 0.02, 0.2, body, Math.cos(a) * 0.36, -0.45, Math.sin(a) * 0.36);
        door.rotation.set(0, -a, 0);
        door.rotateZ(0.6);
      }
      for (let k = 0; k < 6; k++) DUx.box(fixture, 0.46, 0.02, 0.02, body, 0, 0.1 - k * 0.08, 0.27);   // рёбра охлаждения
      DUx.box(fixture, 0.04, 0.9, 0.04, body, 0.34, 0.15, 0);
      DUx.box(fixture, 0.04, 0.9, 0.04, body, -0.34, 0.15, 0);
      DUx.box(fixture, 0.72, 0.04, 0.04, body, 0, 0.6, 0);
      DUx.cyl(fixture, 0.02, 0.02, 0.4, body, 0, 0.8, 0, 0, 0, 0, 8);
      DUx.merge(fixture);
      fixture.position.copy(spot.position);
      fixture.lookAt(spot.target.position);
      fixture.rotateX(-Math.PI / 2);
      scene.add(fixture);
    }

    // Стеновые панели (дубовая обшивка с поручнем) и бра без источников света
    {
      const DUw = window.DetailUtils;
      const panels = new THREE.Group();
      const oak = DUw.mat('r5_wallOak', { color: 0x1c120c, roughness: 0.6 });
      const oakInset = DUw.mat('r5_wallOakInset', { color: 0x24170e, roughness: 0.55 });
      const rail = DUw.mat('r5_rail', { color: 0x3a2414, roughness: 0.45 });
      const sconceGlow = DUw.basic('r5_sconceGlow', { color: 0xffcf8a, toneMapped: false });
      const brass = DUw.mat('r5_brass', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 });
      const zN = roomCenterZ - roomD / 2 + 0.31, zS = roomCenterZ + roomD / 2 - 0.31;
      [[zN, 1], [zS, -1]].forEach(([wz, dir]) => {
        const x0 = roomCenterX - roomW / 2 + 0.6, x1 = stageX - stageW / 2 - 0.5;
        // Сплошные полосы обшивки — с разрывом на проход в библиотеку (северная стена, X от -19 до -15)
        const runs = wz === zN ? [[x0, -19.05], [-14.95, x1]] : [[x0, x1]];
        runs.forEach(([a0, a1]) => {
          DUw.box(panels, a1 - a0, 1.2, 0.04, oak, (a0 + a1) / 2, 0.6, wz + dir * 0.02);
          DUw.box(panels, a1 - a0, 0.08, 0.08, rail, (a0 + a1) / 2, 1.24, wz + dir * 0.04);
          DUw.box(panels, a1 - a0, 0.12, 0.06, rail, (a0 + a1) / 2, 0.06, wz + dir * 0.03);
        });
        for (let px = x0 + 0.6; px < x1 - 0.5; px += 1.3) {
          if (wz === zN && px + 1.0 > -19.05 && px < -14.95) continue;   // проход в библиотеку
          DUw.box(panels, 1.0, 0.8, 0.02, oakInset, px + 0.5, 0.62, wz + dir * 0.045);
        }
        for (let px = x0 + 2.5; px < x1 - 1.0; px += 6.0) {
          if (wz === zN && px > -20 && px < -14) continue;   // проход в библиотеку
          if (wz === zS && px > -7.5 && px < 6.0) continue;   // экран и надпись CRISTIE
          const sc = new THREE.Group();
          DUw.box(sc, 0.18, 0.3, 0.04, brass, 0, 0, 0);
          DUw.cyl(sc, 0.012, 0.012, 0.25, brass, 0, 0.05, 0.12, Math.PI / 2.6, 0, 0, 6);
          const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12, 1, true), DUw.mat('r5_shade', { color: 0xe8d4b0, emissive: 0xffb860, emissiveIntensity: 0.7, side: THREE.DoubleSide }));
          shade.position.set(0, 0.18, 0.22);
          sc.add(shade);
          DUw.sphere(sc, 0.035, sconceGlow, 0, 0.13, 0.22, 1, 1, 1, 8);
          sc.position.set(px, 3.0, wz + dir * 0.03);
          sc.rotation.y = dir > 0 ? 0 : Math.PI;
          panels.add(sc);
        }
      });
      DUw.merge(panels);
      scene.add(panels);
    }

    smokeGeo = new THREE.BufferGeometry();
    const smokePos = new Float32Array(smokeCount * 3);
    for (let i = 0; i < smokeCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.random() * 4.0;
      smokePos[i * 3 + 0] = stageX + Math.cos(angle) * rad * 0.8;
      smokePos[i * 3 + 1] = stageH + 0.3 + Math.random() * (roomH - stageH - 1.5);
      smokePos[i * 3 + 2] = stageZ + Math.sin(angle) * rad;
      smokeDrift.push({ speedY: 0.15 + Math.random() * 0.25, phase: Math.random() * Math.PI * 2 });
    }
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));

    const smokeMat = new THREE.PointsMaterial({
      size: 5.5,
      map: createSmokeTexture(),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xecd5bb
    });
    scene.add(new THREE.Points(smokeGeo, smokeMat));

    // Видео девушки на сцене (scene1.mp4)
    stageVideoEl = document.createElement('video');
    stageVideoEl.src = 'scene1.mp4';
    stageVideoEl.crossOrigin = 'anonymous';
    stageVideoEl.loop = true;
    stageVideoEl.muted = true;
    stageVideoEl.playsInline = true;
    stageVideoEl.setAttribute('playsinline', '');
    stageVideoEl.setAttribute('webkit-playsinline', '');
    stageVideoEl.preload = 'auto';
    stageVideoEl.style.display = 'none';
    document.body.appendChild(stageVideoEl);

    stageVideoTexture = new THREE.VideoTexture(stageVideoEl);
    if ('colorSpace' in stageVideoTexture) {
      stageVideoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      stageVideoTexture.encoding = THREE.sRGBEncoding;
    }
    stageVideoSync = window.VideoOptimizer.registerTexture(stageVideoEl, stageVideoTexture);

    const stageFigureMat = new THREE.MeshBasicMaterial({
      map: stageVideoTexture,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      depthWrite: false
    });

    const stageFigureGeo = new THREE.PlaneGeometry(6.4, 4.8);
    stageFigureMesh = new THREE.Mesh(stageFigureGeo, stageFigureMat);
    stageFigureMesh.position.set(stageX, stageH + 2.4, stageZ);
    stageFigureMesh.rotation.y = -Math.PI / 2;
    scene.add(stageFigureMesh);

    // Экран настенного видео (wall1.mp4)
    wallVideoEl = document.createElement('video');
    wallVideoEl.src = 'wall1.mp4';
    wallVideoEl.crossOrigin = 'anonymous';
    wallVideoEl.loop = true;
    wallVideoEl.muted = true;
    wallVideoEl.playsInline = true;
    wallVideoEl.setAttribute('playsinline', '');
    wallVideoEl.setAttribute('webkit-playsinline', '');
    wallVideoEl.preload = 'auto';
    wallVideoEl.style.display = 'none';
    document.body.appendChild(wallVideoEl);

    wallVideoTexture = new THREE.VideoTexture(wallVideoEl);
    if ('colorSpace' in wallVideoTexture) {
      wallVideoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      wallVideoTexture.encoding = THREE.sRGBEncoding;
    }
    wallVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    wallVideoTexture.wrapT = THREE.ClampToEdgeWrapping;
    wallVideoSync = window.VideoOptimizer.registerTexture(wallVideoEl, wallVideoTexture);

    wallScreenMat = new THREE.MeshBasicMaterial({
      map: wallVideoTexture,
      color: new THREE.Color(1.25, 1.25, 1.25),
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: true
    });

    const wallScreenBack = new THREE.Mesh(
      new THREE.BoxGeometry(4.88, 3.68, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x08090d, roughness: 0.9 })
    );
    wallScreenBack.position.set(wallScreenPos.x, wallScreenPos.y, -5.32);
    wallScreenBack.rotation.y = Math.PI;
    scene.add(wallScreenBack);

    {
      const DUf = window.DetailUtils;
      const frame = new THREE.Group();
      const fm = DUf.mat('r5_screenFrame', { color: 0x0e0e12, roughness: 0.35, metalness: 0.4 });
      const fmEdge = DUf.mat('r5_screenEdge', { color: 0x2a2a30, roughness: 0.3, metalness: 0.6 });
      [[0, 1.9, 5.2, 0.2], [0, -1.9, 5.2, 0.2], [2.5, 0, 0.2, 3.6], [-2.5, 0, 0.2, 3.6]].forEach(([fx, fy, fw, fh]) => {
        DUf.box(frame, fw, fh, 0.12, fm, fx, fy, 0);
        DUf.box(frame, fw - 0.06, fh - 0.06, 0.02, fmEdge, fx, fy, 0.07);
      });
      DUf.box(frame, 1.2, 0.12, 0.3, fm, 0, -2.1, 0.1);           // полка-саундбар
      for (let k = 0; k < 12; k++) DUf.box(frame, 0.06, 0.06, 0.01, fmEdge, -0.5 + k * 0.09, -2.1, 0.255);
      DUf.merge(frame);
      frame.position.set(wallScreenPos.x, wallScreenPos.y, -5.3);
      frame.rotation.y = Math.PI;
      scene.add(frame);
    }
    const wallScreenGeo = new THREE.PlaneGeometry(4.8, 3.6);
    wallScreenMesh = new THREE.Mesh(wallScreenGeo, wallScreenMat);
    wallScreenMesh.position.set(wallScreenPos.x, wallScreenPos.y, -5.35);
    wallScreenMesh.rotation.y = Math.PI;
    scene.add(wallScreenMesh);

    // Надпись CRISTIE
    const textMat = new THREE.MeshBasicMaterial({
      map: createCristieWallTextTexture(),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1.0,
      polygonOffsetUnits: -1.0
    });

    const textMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), textMat);
    textMesh.position.set(3.0, 3.4, -5.35);
    textMesh.rotation.y = Math.PI;
    scene.add(textMesh);

    window.addEventListener('click', startVideoOnUserGesture, { once: false });
    window.addEventListener('keydown', startVideoOnUserGesture, { once: false });
  }

  function startVideoOnUserGesture() {
    if (stageVideoEl && stageVideoEl.muted) stageVideoEl.muted = false;
    if (wallVideoEl && wallVideoEl.muted) wallVideoEl.muted = false;
  }

  function update(delta, time, camera) {
    if (smokeGeo) {
      const pos = smokeGeo.attributes.position.array;
      for (let i = 0; i < smokeCount; i++) {
        const d = smokeDrift[i];
        pos[i * 3 + 1] += d.speedY * delta;
        pos[i * 3 + 0] += Math.sin(time * 0.001 + d.phase) * 0.006;
        if (pos[i * 3 + 1] > roomH - 1) pos[i * 3 + 1] = stageH + 0.2;
      }
      smokeGeo.attributes.position.needsUpdate = true;
    }

    if (camera) {
      const cp = camera.position;

      // Дистанционное управление воспроизведением (Culling)
      const isNearStage = window.VideoOptimizer.managePlayback(stageVideoEl, stagePos, camera, 28.0);
      const isNearWall = window.VideoOptimizer.managePlayback(wallVideoEl, wallScreenPos, camera, 24.0);

      if (isNearStage && stageVideoSync) stageVideoSync.update();
      if (isNearWall && wallVideoSync) wallVideoSync.update();

      // Позиционный звук
      if (stageVideoEl && !stageVideoEl.muted) {
        const dStage = cp.distanceTo(stagePos);
        const minStage = 4.0;
        const maxStage = 24.0;

        let volStage = 0;
        if (dStage <= minStage) volStage = 1.0;
        else if (dStage < maxStage) volStage = 1.0 - (dStage - minStage) / (maxStage - minStage);
        stageVideoEl.volume = Math.max(0, Math.min(1, volStage));
      }

      if (wallVideoEl && !wallVideoEl.muted) {
        const dWall = cp.distanceTo(wallScreenPos);
        const minWall = 3.5;
        const maxWall = 18.0;

        let volWall = 0;
        if (dWall <= minWall) volWall = 1.0;
        else if (dWall < maxWall) volWall = 1.0 - (dWall - minWall) / (maxWall - minWall);
        wallVideoEl.volume = Math.max(0, Math.min(1, volWall));
      }
    }
  }

  return { init, update, startVideoOnUserGesture };
})();