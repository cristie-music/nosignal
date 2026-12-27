/**
 * Главный игровой движок: управление, физика коллизий, фонарик, предметы и карта [M]
 * Включает полную поддержку вертикального перемещения по лестницам и балконам,
 * а также подключение Новой Готической Библиотеки.
 */
(function () {
  // --- ОПТИМИЗАЦИЯ ОСВЕЩЕНИЯ (шейдер) ---
  // В сцене ~75 точечных/прожекторных источников, и стандартный шейдер three.js r128
  // для КАЖДОГО пикселя считает полный PBR-BRDF (RE_Direct) от КАЖДОГО источника,
  // даже если пиксель вне радиуса (distance) или вне конуса прожектора — там цвет
  // света ровно 0 и вклад ровно 0. Пропускаем RE_Direct для таких источников:
  // картинка идентична, а GPU-нагрузка падает в разы (особенно заметно в Chrome/ANGLE).
  // Тени этих же источников тоже считаются только там, где свет реально попадает.
  (function patchLightLoop() {
    let chunk = THREE.ShaderChunk.lights_fragment_begin;
    const call = 'RE_Direct( directLight, geometry, material, reflectedLight );';
    const pointIrr = 'getPointDirectLightIrradiance( pointLight, geometry, directLight );';
    const spotIrr = 'getSpotDirectLightIrradiance( spotLight, geometry, directLight );';
    // "cond ? shadow : 1.0" компилятор D3D обычно разворачивает в безусловный расчёт тени,
    // поэтому превращаем его в обычный if (математика та же).
    const shadowTernary = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? (get(?:Point)?Shadow\( (?:point|spot)ShadowMap\[ i \][^;]*\)) : 1\.0;/g;
    const parts = chunk.split(call);
    // Ожидаем ровно 3 вызова (point, spot, directional) и известный текст r128 — иначе не трогаем.
    if (parts.length !== 4 || chunk.indexOf(pointIrr) < 0 || chunk.indexOf(spotIrr) < 0 ||
        (chunk.match(shadowTernary) || []).length !== 2) return;

    const open = ' if ( directLight.color != vec3( 0.0 ) ) {';
    chunk = parts[0] + call + ' }' + parts[1] + call + ' }' + parts[2] + call + parts[3];
    chunk = chunk.replace(pointIrr, pointIrr + open).replace(spotIrr, spotIrr + open);
    chunk = chunk.replace(shadowTernary, 'if ( receiveShadow ) directLight.color *= $1;');
    THREE.ShaderChunk.lights_fragment_begin = chunk;
  })();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040406);
  scene.fog = new THREE.Fog(0x040406, 8, 75);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(-8, 1.65, -14.5);
  camera.rotation.y = -Math.PI / 2;

  // powerPreference: на ноутбуках с двумя GPU Chrome по умолчанию часто отдаёт WebGL встроенной видеокарте.
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // 1.5 вместо 2: на HiDPI-экранах в 1.8 раза меньше пикселей, визуально почти незаметно.
  // На телефоне — 1.0: экран маленький, а GPU слабее (window.__isMobile задаёт loader.js)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.__isMobile ? 1.0 : 1.5));
  // На телефоне тени выключены: каждая карта теней — лишний проход рендера и лишние uniform'ы в шейдере
  renderer.shadowMap.enabled = !window.__isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  // На телефоне чуть больше рассеянного света: дальние источники там отключены (см. cullLightsForMobile)
  const ambientLight = new THREE.AmbientLight(0x08090f, window.__isMobile ? 0.6 : 0.35);
  scene.add(ambientLight);

  // --- ФОНАРИК ---
  const flashlight = new THREE.SpotLight(0xfffaed, 0.0);
  flashlight.angle = Math.PI / 6.5;
  flashlight.penumbra = 0.45;
  flashlight.distance = 28;
  flashlight.decay = 1.3;
  flashlight.castShadow = true;

  const flashlightTarget = new THREE.Object3D();
  scene.add(flashlightTarget);
  flashlight.target = flashlightTarget;
  scene.add(flashlight);

  let isFlashlightOn = false;   // в начале игры фонарик выключен — [F] включить
  const flashStatusEl = document.getElementById('flashlight-status');

  function toggleFlashlight() {
    isFlashlightOn = !isFlashlightOn;
    flashlight.intensity = isFlashlightOn ? 5.0 : 0.0;
    if (flashStatusEl) {
      flashStatusEl.textContent = isFlashlightOn ? '[F] ФОНАРЬ: ВКЛ' : '[F] ФОНАРЬ: ВЫКЛ';
      flashStatusEl.style.color = isFlashlightOn ? '#ffd166' : '#666';
    }
  }

  // --- ИНИЦИАЛИЗАЦИЯ МОДУЛЕЙ ---
  if (window.Room5) window.Room5.init(scene);
  if (window.RoomLibrary) window.RoomLibrary.init(scene); // Новая комната
  if (window.FloorPlan) window.FloorPlan.init(scene);
  if (window.CorridorDetails) window.CorridorDetails.init(scene);
  if (window.Room4) window.Room4.init(scene);
  if (window.DarkCorridor2) window.DarkCorridor2.init(scene);
  if (window.Room6) window.Room6.init(scene);
  if (window.Room11) window.Room11.init(scene);
  if (window.Room8) window.Room8.init(scene);
  if (window.Room9) window.Room9.init(scene);
  if (window.Room10) window.Room10.init(scene);
  if (window.Room14) window.Room14.init(scene);
  if (window.StaircaseCliff) window.StaircaseCliff.init(scene);
  if (window.Room7) window.Room7.init(scene);
  if (window.Room13) window.Room13.init(scene);
  if (window.Room15) window.Room15.init(scene);
  if (window.StreetRealm) window.StreetRealm.init(scene);
  if (window.Room17) window.Room17.init(scene); // «Плюшевый АД» — после FloorPlan (он сбрасывает WallBoxes)
  if (window.MetroStation) window.MetroStation.init(scene, camera, [flashlight, flashlightTarget, ambientLight]);
  if (window.Mannequins) window.Mannequins.init(scene);
  if (window.ItemsManager) window.ItemsManager.init(scene);
  if (window.AudioManager) window.AudioManager.init();

  // Воспоминания: все модули уже зарегистрировали свои предметы
  if (window.MemoryManager) window.MemoryManager.start();
  const restartLink = document.getElementById('restart-memories');
  if (restartLink) {
    restartLink.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (window.MemoryManager) window.MemoryManager.reset();
      location.reload();
    });
  }

  // Источники света для мигания электричества (кроме фонарика)
  let worldLights = [];
  function collectLights() {
    worldLights = [];
    scene.traverse((o) => { if (o.isLight && o !== flashlight && !o.isAmbientLight && o.visible) worldLights.push(o); });
  }
  collectLights();

  // Тени: каждый источник с тенью перерисовывает сцену в карту теней каждый кадр (у точечных — 6 раз).
  // Карты теней статичных источников обновляем только когда игрок рядом — вблизи картинка та же.
  const shadowLights = [];
  scene.traverse((o) => {
    if (o.isLight && o.castShadow && o !== flashlight) {
      o.shadow.autoUpdate = false;
      o.shadow.needsUpdate = true;
      shadowLights.push(o);
    }
  });
  const _slp = new THREE.Vector3();
  function updateShadowBudget() {
    const cp = camera.position;
    for (let i = 0; i < shadowLights.length; i++) {
      const l = shadowLights[i];
      if (l.isDirectionalLight) { l.shadow.needsUpdate = cp.z > 55; continue; }
      l.getWorldPosition(_slp);
      l.shadow.needsUpdate = _slp.distanceTo(cp) < (l.distance || 30) + 4;
    }
  }

  // --- УПРАВЛЕНИЕ POINTER LOCK ---
  const controls = new THREE.PointerLockControls(camera, document.body);
  const blocker = document.getElementById('blocker');

  blocker.addEventListener('click', () => {
    if (window.AudioManager) window.AudioManager.startPlayback();
    if (window.Room15 && window.Room15.startVideoOnUserGesture) window.Room15.startVideoOnUserGesture();
    if (window.Room9 && window.Room9.startVideoOnUserGesture) window.Room9.startVideoOnUserGesture();
    if (window.Room10 && window.Room10.startVideoOnUserGesture) window.Room10.startVideoOnUserGesture();
    if (window.DarkCorridor2 && window.DarkCorridor2.startAudioOnUserGesture) window.DarkCorridor2.startAudioOnUserGesture();
    if (window.Room5 && window.Room5.startVideoOnUserGesture) window.Room5.startVideoOnUserGesture();
    if (window.Room6 && window.Room6.startAudioOnUserGesture) window.Room6.startAudioOnUserGesture();
    if (window.Room13 && window.Room13.startAudioOnUserGesture) window.Room13.startAudioOnUserGesture();
    if (window.RoomLibrary && window.RoomLibrary.startVideoOnUserGesture) {
      window.RoomLibrary.startVideoOnUserGesture();
    }

    const isLibNote = window.RoomLibrary && window.RoomLibrary.isNoteActive && window.RoomLibrary.isNoteActive();
    const isRoom17UI = (window.Room17 && window.Room17.isUIActive && window.Room17.isUIActive()) ||
      (window.MetroStation && window.MetroStation.isUIActive());
    const isBlade = window.RoomLibrary && window.RoomLibrary.isBladeActive && window.RoomLibrary.isBladeActive();
    if (!isMapOpen && (!window.ItemsManager || !window.ItemsManager.isOpen()) && !isLibNote && !isRoom17UI && !isBlade) {
      controls.lock();
    }
  });

  controls.addEventListener('lock', () => {
    if (blocker) blocker.style.display = 'none';
  });

  controls.addEventListener('unlock', () => {
    const isLibNote = window.RoomLibrary && window.RoomLibrary.isNoteActive && window.RoomLibrary.isNoteActive();
    const isRoom17UI = (window.Room17 && window.Room17.isUIActive && window.Room17.isUIActive()) ||
      (window.MetroStation && window.MetroStation.isUIActive());
    const isBlade = window.RoomLibrary && window.RoomLibrary.isBladeActive && window.RoomLibrary.isBladeActive();
    if (window.RoomLibrary && window.RoomLibrary.closeKatanaMenu) window.RoomLibrary.closeKatanaMenu();
    if (!isMapOpen && (!window.ItemsManager || !window.ItemsManager.isOpen()) && !isLibNote && !isRoom17UI && !isBlade) {
      if (blocker) blocker.style.display = 'flex';
    }
  });

  let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false, isSprint = false;
  const velocity = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let prevTime = performance.now();
  let baseFloorY = 0.0;

  // Когда фокус уходит в iframe (компьютер, автомат) или из окна, keyup не доходит — сбрасываем движение
  window.addEventListener('blur', () => {
    moveForward = moveBackward = moveLeft = moveRight = isSprint = false;
  });

  // --- КАРТА ПЛАНА (КЛАВИША M) ---
  let isMapOpen = false;
  const mapModal = document.getElementById('map-modal');
  const mapCanvas = document.getElementById('mapCanvas');
  const mapCtx = mapCanvas.getContext('2d');
  const mapCloseBtn = document.getElementById('map-close-btn');

  // Холст карты рисуется в 2x (чёткие подписи и на HiDPI, и при уменьшении на телефоне); координаты — логические 620x620
  const MAP_W = 620, MAP_H = 620, MAP_RES = 2;
  mapCanvas.width = MAP_W * MAP_RES;
  mapCanvas.height = MAP_H * MAP_RES;
  mapCtx.setTransform(MAP_RES, 0, 0, MAP_RES, 0, 0);

  const staticMapCanvas = document.createElement('canvas');
  staticMapCanvas.width = MAP_W * MAP_RES;
  staticMapCanvas.height = MAP_H * MAP_RES;
  const staticMapCtx = staticMapCanvas.getContext('2d');
  staticMapCtx.setTransform(MAP_RES, 0, 0, MAP_RES, 0, 0);
  let isStaticMapReady = false;

  // Масштаб подобран так, чтобы весь план (от библиотеки до воды) помещался в холст
  const MAP_SCALE = 3.6;
  function worldToMap(wx, wz) {
    return { x: 274 + wx * MAP_SCALE, y: 201 + wz * MAP_SCALE };
  }

  // --- Подписи на карте: внутри помещения, если влезают; иначе — снаружи с выноской, не закрывая другие помещения ---
  function wrapText(ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function overlapArea(a, b) {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }

  function placeMapLabels(ctx, rooms) {
    const placed = [];

    // Строки подписи: [номер] отдельной строкой, название переносится по словам
    function buildBlock(room, fs, maxW, oneLine) {
      ctx.font = `${fs}px monospace`;
      const lines = [];
      if (oneLine) {                          // «[1] Коридор с дверьми» одной строкой — для подписи вдоль коридора
        const pre = room.num ? `[${room.num}] ` : '';
        const t = pre + (room.label || '');
        const w = ctx.measureText(t).width;
        return { lines: [{ t, c: '#c4c8d2', pre }], fs, lh: fs + 2, w, h: fs + 2 };
      }
      if (room.num) lines.push({ t: `[${room.num}]`, c: '#ff6b6b' });
      if (room.label) wrapText(ctx, room.label, maxW).forEach((t) => lines.push({ t, c: room.num ? '#c4c8d2' : '#a9adb8' }));
      let w = 0;
      lines.forEach((l) => { w = Math.max(w, ctx.measureText(l.t).width); });
      return { lines, fs, lh: fs + 2, w, h: lines.length * (fs + 2) };
    }

    function cost(box, room, inside) {
      if (box.x < 2 || box.y < 2 || box.x + box.w > MAP_W - 2 || box.y + box.h > MAP_H - 2) return 1e9;
      let c = 0;
      for (const r of rooms) {
        const o = overlapArea(box, r.rect);
        if (!o) continue;
        if (r === room) { if (!inside) c += 5000 + o * 50; continue; }
        c += r.isLabeled ? 3000 + o * 20 : 300 + o * 3;   // на помещения — нельзя, на коридоры — нежелательно
      }
      for (const l of placed) { const o = overlapArea(box, l); if (o) c += 5000 + o * 20; }
      return c;
    }

    // Сначала маленькие помещения — у них меньше вариантов
    const order = rooms.filter((r) => r.isLabeled).sort((a, b) => a.fit.w * a.fit.h - b.fit.w * b.fit.h);
    for (const room of order) {
      const R = room.fit;                     // область, куда можно вписать подпись
      let best = null;
      const consider = (cand) => { if (!best || cand.cost < best.cost) best = cand; };

      // 1) внутри, горизонтально (крупный шрифт — предпочтительнее)
      for (const fs of [10, 9, 8]) {
        const blk = buildBlock(room, fs, R.w - 6);
        if (blk.w > R.w - 3 || blk.h > R.h - 2) continue;
        const sx = (R.w - blk.w) / 2, sy = (R.h - blk.h) / 2;
        for (const fy of [0, -0.8, 0.8, -0.4, 0.4]) {
          for (const fx of [0, -0.8, 0.8]) {
            const box = { x: R.x + sx + fx * sx, y: R.y + sy + fy * sy, w: blk.w, h: blk.h };
            // 8px читается плохо — только если снаружи места нет
            consider({ box, blk, inside: true, cost: cost(box, room, true) + (fs < 9 ? 120 : (10 - fs) * 4) + (Math.abs(fx) + Math.abs(fy)) * 3 });
          }
        }
      }
      // 2) внутри, повёрнуто вертикально (узкие длинные коридоры), одной строкой; ищем место вдоль коридора
      if (R.h > R.w * 1.8) {
        for (const fs of [10, 9]) {
          const blk = buildBlock(room, fs, 0, true);
          if (blk.w > R.h - 6 || blk.h > R.w - 2) continue;
          const slack = (R.h - blk.w) / 2;
          for (const fy of [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75, -0.95, 0.95]) {
            const box = { x: R.x + (R.w - blk.h) / 2, y: R.y + slack + fy * slack, w: blk.h, h: blk.w };
            consider({ box, blk, inside: true, rotated: true, cost: cost(box, room, true) + (10 - fs) * 4 + 10 + Math.abs(fy) * 6 });
          }
        }
      }
      // 3) снаружи с выноской
      if (!best || best.cost > 100) for (const oneLine of [false, true]) {
        const blk = buildBlock(room, 9, 110, oneLine);
        const pad = 3;
        const bw = blk.w + pad * 2, bh = blk.h + pad * 2;
        const r = room.rect;
        const mx = r.x + r.w / 2, my = r.y + r.h / 2;
        for (const gap of [4, 14, 26, 42]) {
          const cands = [
            [mx - bw / 2, r.y - gap - bh], [mx - bw / 2, r.y + r.h + gap],
            [r.x - gap - bw, my - bh / 2], [r.x + r.w + gap, my - bh / 2],
            [r.x - gap - bw, r.y - gap - bh], [r.x + r.w + gap, r.y - gap - bh],
            [r.x - gap - bw, r.y + r.h + gap], [r.x + r.w + gap, r.y + r.h + gap],
            [r.x, r.y - gap - bh], [r.x + r.w - bw, r.y - gap - bh],
            [r.x, r.y + r.h + gap], [r.x + r.w - bw, r.y + r.h + gap]
          ];
          for (const [x, y] of cands) {
            const box = { x, y, w: bw, h: bh };
            consider({ box, blk, inside: false, cost: 60 + gap * 2 + cost(box, room, false) });
          }
        }
      }
      if (!best) continue;
      placed.push(best.box);
      drawLabel(ctx, room, best);
    }
  }

  function drawLabel(ctx, room, p) {
    const { box, blk } = p;
    ctx.save();
    ctx.font = `${blk.fs}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!p.inside) {
      // выноска от подписи к ближайшей точке помещения
      const r = room.rect;
      const bx = box.x + box.w / 2, by = box.y + box.h / 2;
      const tx = Math.max(r.x, Math.min(bx, r.x + r.w)), ty = Math.max(r.y, Math.min(by, r.y + r.h));
      const sx = Math.max(box.x, Math.min(tx, box.x + box.w)), sy = Math.max(box.y, Math.min(ty, box.y + box.h));
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 107, 107, 0.85)';
      ctx.beginPath(); ctx.arc(tx, ty, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(9, 11, 16, 0.92)';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = 'rgba(69, 80, 101, 0.9)';
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    }
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
    if (p.rotated) ctx.rotate(-Math.PI / 2);
    const n = blk.lines.length;
    blk.lines.forEach((l, i) => {
      const y = (i - (n - 1) / 2) * blk.lh + 0.5;
      if (l.pre) {                            // номер помещения красным, название — серым
        const x0 = -ctx.measureText(l.t).width / 2;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ff6b6b';
        ctx.fillText(l.pre, x0, y);
        ctx.fillStyle = l.c;
        ctx.fillText(l.t.slice(l.pre.length), x0 + ctx.measureText(l.pre).width, y);
        ctx.textAlign = 'center';
        return;
      }
      ctx.fillStyle = l.c;
      ctx.fillText(l.t, 0, y);
    });
    ctx.restore();
  }

  function preRenderStaticMap() {
    staticMapCtx.clearRect(0, 0, MAP_W, MAP_H);

    staticMapCtx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    staticMapCtx.lineWidth = 1;
    for (let x = 0; x < MAP_W; x += 25) {
      staticMapCtx.beginPath(); staticMapCtx.moveTo(x, 0); staticMapCtx.lineTo(x, MAP_H); staticMapCtx.stroke();
    }
    for (let y = 0; y < MAP_H; y += 25) {
      staticMapCtx.beginPath(); staticMapCtx.moveTo(0, y); staticMapCtx.lineTo(MAP_W, y); staticMapCtx.stroke();
    }

    const scale = MAP_SCALE;
    const rooms = [];                         // прямоугольники помещений — подписи расставляются после отрисовки всего плана
    const clipRect = (r) => {                 // часть помещения в пределах холста
      const x = Math.max(0, r.x), y = Math.max(0, r.y);
      return { x, y, w: Math.min(MAP_W, r.x + r.w) - x, h: Math.min(MAP_H, r.y + r.h) - y };
    };
    const drawBox = (wx, wz, w, d, label, num, isHighlight = false, isCorridor = false, customColor = null) => {
      const p = worldToMap(wx - w / 2, wz - d / 2);
      const pw = w * scale;
      const pd = d * scale;

      staticMapCtx.fillStyle = customColor
        ? customColor
        : (isHighlight ? 'rgba(75, 22, 28, 0.65)' : (isCorridor ? 'rgba(28, 33, 44, 0.9)' : 'rgba(20, 24, 33, 0.85)'));
      staticMapCtx.fillRect(p.x, p.y, pw, pd);

      staticMapCtx.strokeStyle = isHighlight ? '#aa3838' : '#455065';
      staticMapCtx.lineWidth = 1.5;
      staticMapCtx.strokeRect(p.x, p.y, pw, pd);

      const rect = clipRect({ x: p.x, y: p.y, w: pw, h: pd });
      rooms.push({ rect, fit: rect, label, num, isLabeled: !!(label || num) });
    };

    drawBox(0, 17.5, 4, 7.5, '', '', false, true);
    drawBox(-9, 28, 4, 3.5, '', '', false, true);
    drawBox(-16, 35, 3.5, 4, '', '', false, true);
    drawBox(0, 37, 3.5, 4, '', '', false, true);
    drawBox(8.75, 28, 3.5, 3.5, '', '', false, true);
    drawBox(28, 12, 2, 4.5, '', '', false, true);
    drawBox(10.0, 45.0, 4.0, 3.2, '', '', false, true);

    drawBox(-17.0, -25.5, 4.0, 3.0, '', '', false, true, 'rgba(15, 60, 160, 0.85)');
    drawBox(7.5, -38.0, 65.0, 22.0, 'Большой зал / Библиотека', '16', true);

    drawBox(-1, -14.5, 45, 19, 'Сцена и театральный зал', '5', true);
    drawBox(1.75, 12, 51, 4.5, 'Темный коридор', '2', false, true);
    drawBox(-26, 25, 5, 96, 'Коридор с дверьми', '1', false, true);

    drawBox(0.5, 6.375, 5, 6.75, '', '13');
    drawBox(8, 6.375, 6, 6.75, '', '6');
    drawBox(8, 17.625, 6, 6.75, '', '7');

    drawBox(42, 23, 26, 26, 'Галерея в стиле твинпикс', '15', true);
    drawBox(0, 28, 14, 14, 'Твин Пикс комната с диваном', '4', true);
    drawBox(-16, 28, 10, 10, 'Шахматная', '8');
    drawBox(-16, 42, 10, 10, 'Сигнал / Радио', '9');
    drawBox(0, 47, 16, 16, 'Танцевальный зал', '10');

    drawBox(14, 28, 7, 7, 'ТВ', '11');
    drawBox(16, 45, 8, 8, 'Проектор', '14');
    drawBox(-26, -28, 6.5, 9.5, 'Лестница', '12');
    drawBox(-33.1, -10, 8, 11, 'Плюшевый АД', '17', true, false, 'rgba(120, 30, 70, 0.75)');

    const rockP = worldToMap(-44, -40);
    const rockR = 24;
    staticMapCtx.beginPath();
    staticMapCtx.arc(rockP.x, rockP.y, rockR, 0, Math.PI * 2);
    staticMapCtx.fillStyle = 'rgba(38, 42, 50, 0.95)';
    staticMapCtx.fill();
    staticMapCtx.strokeStyle = '#555';
    staticMapCtx.stroke();
    // подпись вписывается в квадрат внутри круга
    const rockIn = rockR * 1.42;
    rooms.push({
      rect: { x: rockP.x - rockR, y: rockP.y - rockR, w: rockR * 2, h: rockR * 2 },
      fit: { x: rockP.x - rockIn / 2, y: rockP.y - rockIn / 2, w: rockIn, h: rockIn },
      label: 'Скала', num: '3', isLabeled: true
    });

    const streetZ = 63;
    drawBox(6, streetZ + 4, 95, 9, 'Дорога автомобильная', '');
    drawBox(-5, streetZ + 19, 12, 20, 'Мост', '');
    drawBox(22, streetZ + 25, 48, 14, 'Пляж', '');
    drawBox(10, streetZ + 38, 130, 16, 'Вода', '');

    const exitP = worldToMap(-26.0, 60.0);
    staticMapCtx.fillStyle = '#ffaa33';
    staticMapCtx.fillRect(exitP.x - 6, exitP.y - 2, 12, 4);

    // Подписи — после всего плана, чтобы их не перекрывали соседние помещения и они не залезали на них
    placeMapLabels(staticMapCtx, rooms);

    isStaticMapReady = true;
  }

  function drawPlayerMarker() {
    const p = worldToMap(camera.position.x, camera.position.z);
    if (p.x < 0 || p.x > MAP_W || p.y < 0 || p.y > MAP_H) return;

    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const lineLen = 18;
    mapCtx.beginPath();
    mapCtx.moveTo(p.x, p.y);
    mapCtx.lineTo(p.x + lookDir.x * lineLen, p.y + lookDir.z * lineLen);
    mapCtx.strokeStyle = 'rgba(255, 220, 80, 0.9)';
    mapCtx.lineWidth = 2;
    mapCtx.stroke();

    const size = 6;
    mapCtx.save();
    mapCtx.strokeStyle = '#ff2233';
    mapCtx.lineWidth = 2.5;
    mapCtx.shadowColor = '#ff0033';
    mapCtx.shadowBlur = 8;

    mapCtx.beginPath();
    mapCtx.moveTo(p.x - size, p.y - size);
    mapCtx.lineTo(p.x + size, p.y + size);
    mapCtx.moveTo(p.x + size, p.y - size);
    mapCtx.lineTo(p.x - size, p.y + size);
    mapCtx.stroke();

    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.arc(p.x, p.y, 2, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.restore();

    mapCtx.save();
    mapCtx.fillStyle = '#ffd166';
    mapCtx.font = 'bold 9px monospace';
    mapCtx.textAlign = 'center';
    mapCtx.textBaseline = 'middle';
    mapCtx.shadowColor = '#000';
    mapCtx.shadowBlur = 4;
    mapCtx.fillText(`ВЫ ЗДЕСЬ`, p.x, p.y + 15);
    mapCtx.restore();
  }

  function drawMap() {
    if (!isStaticMapReady) preRenderStaticMap();
    mapCtx.clearRect(0, 0, MAP_W, MAP_H);
    mapCtx.drawImage(staticMapCanvas, 0, 0, MAP_W, MAP_H);
    drawPlayerMarker();
  }

  function toggleMap() {
    if (window.ItemsManager && window.ItemsManager.isOpen()) return;
    if (window.RoomLibrary && window.RoomLibrary.isNoteActive && window.RoomLibrary.isNoteActive()) return;
    if (window.Room17 && window.Room17.isUIActive && window.Room17.isUIActive()) return;
    isMapOpen = !isMapOpen;
    if (isMapOpen) {
      controls.unlock();
      if (mapModal) mapModal.style.display = 'flex';
      drawMap();
    } else {
      if (mapModal) mapModal.style.display = 'none';
      controls.lock();
    }
  }

  if (mapCloseBtn) mapCloseBtn.addEventListener('click', toggleMap);

  const itemCloseBtn = document.getElementById('item-close-btn');
  if (itemCloseBtn) {
    itemCloseBtn.addEventListener('click', () => {
      if (window.ItemsManager) window.ItemsManager.closeInspect(controls);
    });
  }

  // КЛАВИАТУРА
  document.addEventListener('keydown', (e) => {
    // Пока идёт видео пробуждения (change.mp4) — никаких взаимодействий и движения
    if (window.MemoryManager && window.MemoryManager.isCutscene()) return;

    // 0. Игра в игре «Ледяное сердце» (катана в библиотеке): клавиши принадлежат iframe с игрой
    if (window.RoomLibrary && window.RoomLibrary.isBladeActive && window.RoomLibrary.isBladeActive()) {
      window.RoomLibrary.focusBlade();
      return;
    }
    // 0.1 Меню катаны «Осмотреть / Окунуться в АД»
    if (window.RoomLibrary && window.RoomLibrary.isKatanaMenuActive && window.RoomLibrary.isKatanaMenuActive()) {
      window.RoomLibrary.handleKatanaKey(e);
      return;
    }

    // 1. Если открыта записка из ItemsManager (сцена)
    if (window.ItemsManager && window.ItemsManager.isOpen()) {
      if (e.code === 'KeyE' || e.code === 'Escape') {
        window.ItemsManager.closeInspect(controls);
      }
      return;
    }

    // 2. Если открыта записка библиотеки из RoomLibrary (сундуки 1..8)
    if (window.RoomLibrary && window.RoomLibrary.isNoteActive && window.RoomLibrary.isNoteActive()) {
      if (e.code === 'KeyE' || e.code === 'Escape') {
        e.preventDefault();
        window.RoomLibrary.closeNote(controls);
      }
      return;
    }

    // Финальная сцена метро (видео / экран «Конец»)
    if (window.MetroStation && window.MetroStation.isUIActive()) {
      window.MetroStation.handleKey(e);
      return;
    }

    // 3. Окна комнаты [17] «Плюшевый АД» (компьютер, iPod, записки)
    if (window.Room17 && window.Room17.isUIActive && window.Room17.isUIActive()) {
      window.Room17.handleKey(e);
      return;
    }

	// Обработка комикса библиотеки (com1 / com2)
	if (window.RoomLibrary && window.RoomLibrary.isComicActive && window.RoomLibrary.isComicActive()) {
	  if (e.code === 'KeyE' || e.code === 'Escape') {
		e.preventDefault();
		window.RoomLibrary.closeComic(controls);
	  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
		e.preventDefault();
		window.RoomLibrary.nextComicPage();
	  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
		e.preventDefault();
		window.RoomLibrary.prevComicPage();
	  }
	  return;
	}	

    if (e.code === 'KeyM') {
      toggleMap();
      return;
    }
    if (isMapOpen) return;

    // Если открыт игровой автомат в комнате 16
    if (window.RoomLibrary && window.RoomLibrary.isGameActive()) {
      if (e.code === 'Escape') {
        window.RoomLibrary.closeArcadeGame(controls);
        return;
      }

      const gameKeys = ['Space', 'KeyZ', 'KeyX', 'KeyR'];
      if (gameKeys.includes(e.code)) {
        e.preventDefault();
        const iframe = document.getElementById('arcade-iframe');
        if (iframe && iframe.contentWindow) {
          iframe.contentWindow.focus();
          const forwardedEvent = new KeyboardEvent('keydown', {
            code: e.code,
            key: e.key,
            keyCode: e.keyCode,
            which: e.which,
            bubbles: true,
            cancelable: true
          });
          iframe.contentWindow.dispatchEvent(forwardedEvent);
        }
      }
      return;
    }

    if (e.code === 'KeyE') {
      if (window.MetroStation && window.MetroStation.onInteract(controls)) return;
      if (window.Room17 && window.Room17.onInteract) {
        if (window.Room17.onInteract(controls)) return;
      }
      if (window.RoomLibrary && window.RoomLibrary.onInteract) {
        if (window.RoomLibrary.onInteract(controls)) return;
      }
      if (window.Room13 && window.Room13.onInteract) {
        if (window.Room13.onInteract()) return;
      }
      if (window.Room6 && window.Room6.onInteract) {
        if (window.Room6.onInteract()) return;
      }
      if (window.Room7 && window.Room7.onInteract) {
        if (window.Room7.onInteract()) return;
      }
      if (window.StreetRealm && window.StreetRealm.onInteract) {
        if (window.StreetRealm.onInteract()) return;
      }
      if (window.StaircaseCliff && window.StaircaseCliff.onInteract) {
        if (window.StaircaseCliff.onInteract()) return;
      }
      if (window.DarkCorridor2 && window.DarkCorridor2.onInteract) {
        if (window.DarkCorridor2.onInteract()) return;
      }
      if (window.Room10 && window.Room10.onInteract) {
        if (window.Room10.onInteract()) return;
      }
      if (window.ItemsManager && window.ItemsManager.interact) {
        if (window.ItemsManager.interact(controls)) return;
      }
      if (window.Room15 && window.Room15.onInteract) {
        if (window.Room15.onInteract()) return;
      }
      if (window.Room11 && window.Room11.onInteract) {
        if (window.Room11.onInteract()) return;
      }
      if (window.Room4 && window.Room4.onInteract) {
        if (window.Room4.onInteract()) return;
      }
      return;
    }

    switch (e.code) {
      case 'KeyW': moveForward = true; break;
      case 'KeyS': moveBackward = true; break;
      case 'KeyA': moveLeft = true; break;
      case 'KeyD': moveRight = true; break;
      case 'ShiftLeft': case 'ShiftRight': isSprint = true; break;
      case 'KeyF': toggleFlashlight(); break;
    }
  });

  document.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyW': moveForward = false; break;
      case 'KeyS': moveBackward = false; break;
      case 'KeyA': moveLeft = false; break;
      case 'KeyD': moveRight = false; break;
      case 'ShiftLeft': case 'ShiftRight': isSprint = false; break;
    }
  });

  // --- КОЛЛИЗИИ ---
  const playerRadius = 0.35;
  const playerBox = new THREE.Box3();

  function checkCollisionAt(newX, newZ, currentY) {
    if (!window.WallBoxes || window.WallBoxes.length === 0) return false;
    const footY = currentY - 1.5;
    playerBox.min.set(newX - playerRadius, footY + 0.2, newZ - playerRadius);
    playerBox.max.set(newX + playerRadius, footY + 1.85, newZ + playerRadius);

    for (let i = 0; i < window.WallBoxes.length; i++) {
      if (playerBox.intersectsBox(window.WallBoxes[i])) {
        return true;
      }
    }
    return false;
  }

  const zoneNameEl = document.getElementById('zone-name');
  function updateZoneHUD() {
    if (!zoneNameEl) return;
    const z = camera.position.z;
    const x = camera.position.x;
    const y = camera.position.y;

    if (window.MetroStation && window.MetroStation.isActive()) zoneNameEl.textContent = 'ЛОКАЦИЯ: СТАНЦИЯ МЕТРО «СИГНАЛА НЕТ»';
    else if (z <= -27.0 && z >= -49.0 && x >= -25.0 && x <= 40.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: ГОТИЧЕСКАЯ БИБЛИОТЕКА';
    else if (z <= -24.0 && z >= -27.0 && x >= -19.0 && x <= -15.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: ПЕРЕХОД В БИБЛИОТЕКУ';
    else if (z > 62 && z <= 74) zoneNameEl.textContent = 'ЛОКАЦИЯ: ШОССЕ ЗА КРАСНОЙ ШТОРОЙ ВИГВАМА';
    else if (z > 74 && Math.abs(x + 5.0) <= 5.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: СТАРЫЙ МОСТ В ТУМАНЕ';
    else if (z > 74 && x > 2.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: НОЧНОЙ ПЛЯЖ / МЕСТО ИССЛЕДОВАНИЯ';
    else if (y >= 4.0 && x <= -28.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: СМОТРОВОЙ БАЛКОН / ВИД НА СКАЛУ [3]';
    else if (x < -29.0 && x >= -37.5 && z >= -15.5 && z <= -4.5) zoneNameEl.textContent = 'ЛОКАЦИЯ: ПЛЮШЕВЫЙ АД [17]';
    else if (z <= -23.5 && x <= -23.0 && x >= -29.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: ВИНТОВАЯ ЛЕСТНИЦА [12]';
    else if (z <= -5 && z >= -24 && x > -23.5) zoneNameEl.textContent = 'ЛОКАЦИЯ: СЦЕНА И ТЕАТРАЛЬНЫЙ ЗАЛ [5]';
    else if (z >= 9.75 && z <= 14.25 && x > -23.5 && x < 27) zoneNameEl.textContent = 'ЛОКАЦИЯ: ТЕМНЫЙ КОРИДОР [2]';
    else if (x <= -23.5 && z <= 60) zoneNameEl.textContent = 'ЛОКАЦИЯ: КОРИДОР С ДВЕРЬМИ В КОМНАТЫ [1]';
    else if (x >= 28 && z <= 37) zoneNameEl.textContent = 'ЛОКАЦИЯ: ГАЛЕРЕЯ ТВИН ПИКС [15]';
    else if (z > 21 && z <= 35 && Math.abs(x) <= 7) zoneNameEl.textContent = 'ЛОКАЦИЯ: ТВИН ПИКС С ДИВАНОМ [4]';
    else if (x < -10 && z >= 23 && z <= 33) zoneNameEl.textContent = 'ЛОКАЦИЯ: ШАХМАТНАЯ КОМНАТА [8]';
    else if (x < -10 && z > 37 && z <= 47) zoneNameEl.textContent = 'ЛОКАЦИЯ: КОМНАТА С СИГНАЛОМ [9]';
    else if (z >= 39 && z <= 55 && Math.abs(x) <= 8) zoneNameEl.textContent = 'ЛОКАЦИЯ: ТАНЦЕВАЛЬНЫЙ ЗАЛ [10]';
    else if (x >= 10.5 && x <= 17.5 && z >= 24.5 && z <= 31.5) zoneNameEl.textContent = 'ЛОКАЦИЯ: ТВ КОМНАТА [11]';
    else if (x >= 12.0 && x <= 20.0 && z >= 41.0 && z <= 49.0) zoneNameEl.textContent = 'ЛОКАЦИЯ: МИНИ КОМНАТА С ПРОЕКТОРОМ [14]';
    else if (z > 60) zoneNameEl.textContent = 'ЛОКАЦИЯ: УЛИЦА / КРОВАВАЯ ЛУНА';
    else zoneNameEl.textContent = 'ЛОКАЦИЯ: ПЕРЕХОД';
  }

  // --- ЦИКЛ РЕНДЕРИНГА ---
  function animate() {
    requestAnimationFrame(animate);
    // Пока идёт экран загрузки — мир не рисуем и не обновляем (загрузка идёт быстрее)
    if (window.__loading) { prevTime = performance.now(); return; }
    // Пока открыта игра в игре «Ледяное сердце», дом полностью закрыт iframe — не обновляем и не рисуем его
    if (window.RoomLibrary && window.RoomLibrary.isFullscreenUI && window.RoomLibrary.isFullscreenUI()) { prevTime = performance.now(); return; }

    const time = performance.now();
    const delta = Math.min((time - prevTime) / 1000, 0.1);

    if (window.Room5 && window.Room5.update) window.Room5.update(delta, time, camera);
    if (window.RoomLibrary && window.RoomLibrary.update) window.RoomLibrary.update(delta, time, camera);
    if (window.Room4 && window.Room4.update) window.Room4.update(delta, time, camera);
    if (window.Room6 && window.Room6.update) window.Room6.update(delta, time, camera);
    if (window.Room11 && window.Room11.update) window.Room11.update(delta, time, camera);
    if (window.Room8 && window.Room8.update) window.Room8.update(delta, time);
    if (window.Room9 && window.Room9.update) window.Room9.update(delta, time, camera);
    if (window.Room14 && window.Room14.update) window.Room14.update(delta, time);
    if (window.StaircaseCliff && window.StaircaseCliff.update) {
      window.StaircaseCliff.update(delta, time, camera.position, camera);
    }
    if (window.StreetRealm && window.StreetRealm.update) {
      window.StreetRealm.update(delta, time, camera);
    }
    if (window.Room15 && window.Room15.update) {
      window.Room15.update(camera);
    }
    if (window.Room7 && window.Room7.update) window.Room7.update(delta, time, camera);
    if (window.Room13 && window.Room13.update) window.Room13.update(delta, time, camera);
    if (window.Room10 && window.Room10.update) window.Room10.update(delta, time, camera);
    if (window.DarkCorridor2 && window.DarkCorridor2.update) window.DarkCorridor2.update(delta, time, camera);
    if (window.FloorPlan && window.FloorPlan.update) window.FloorPlan.update(delta, time);
    if (window.Room17 && window.Room17.update) window.Room17.update(delta, time, camera);
    if (window.DetailUtils) window.DetailUtils.update(time, camera);
    if (window.MetroStation) window.MetroStation.update(delta, time);
    if (window.Mannequins) window.Mannequins.update(time, camera);
    if (window.CorridorDetails && window.CorridorDetails.update) window.CorridorDetails.update(delta, time);

    if (window.ItemsManager && window.ItemsManager.update) window.ItemsManager.update(camera, time);
    if (window.AudioManager && window.AudioManager.update) window.AudioManager.update(camera);

    flashlight.position.copy(camera.position);
    flashlight.position.add(new THREE.Vector3(0.2, -0.2, 0).applyQuaternion(camera.quaternion));
    const forwardVector = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    flashlightTarget.position.copy(camera.position).add(forwardVector.multiplyScalar(10));

    const isLibNote = window.RoomLibrary && window.RoomLibrary.isNoteActive && window.RoomLibrary.isNoteActive();
    const isArcade = window.RoomLibrary && window.RoomLibrary.isGameActive && window.RoomLibrary.isGameActive();
    const isItemsInspect = window.ItemsManager && window.ItemsManager.isOpen && window.ItemsManager.isOpen();

    const isComic = window.RoomLibrary && window.RoomLibrary.isComicActive && window.RoomLibrary.isComicActive();
    const isRoom17UI = (window.Room17 && window.Room17.isUIActive && window.Room17.isUIActive()) ||
      (window.MetroStation && window.MetroStation.isUIActive());
    const isCutscene = window.MemoryManager && window.MemoryManager.isCutscene();
    if (controls.isLocked && !isMapOpen && !isItemsInspect && !isArcade && !isLibNote && !isComic && !isRoom17UI && !isCutscene) {
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;

      direction.z = Number(moveForward) - Number(moveBackward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();

      const moveSpeed = isSprint ? 75.0 : 40.0;

      if (moveForward || moveBackward) velocity.z -= direction.z * moveSpeed * delta;
      if (moveLeft || moveRight) velocity.x -= direction.x * moveSpeed * delta;

      const deltaX = -velocity.x * delta;
      const deltaZ = -velocity.z * delta;

      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      forward.y = 0; forward.normalize();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      right.y = 0; right.normalize();

      const step = new THREE.Vector3()
        .addScaledVector(right, deltaX)
        .addScaledVector(forward, deltaZ);

      let targetFloorH = 0.0;
      if (window.StaircaseCliff && window.StaircaseCliff.getFloorHeightAt) {
        const h = window.StaircaseCliff.getFloorHeightAt(camera.position.x, camera.position.z);
        if (h !== null) targetFloorH = h;
      }
      if (window.StreetRealm && window.StreetRealm.getBridgeHeightAt) {
        const bh = window.StreetRealm.getBridgeHeightAt(camera.position.x, camera.position.z);
        if (bh !== null) targetFloorH = bh;
      }
      baseFloorY += (targetFloorH - baseFloorY) * 0.2;

      // При низком FPS (телефон) шаг за кадр большой — двигаемся подшагами не длиннее 0.2 м, чтобы не проскочить стену
      const subSteps = Math.max(1, Math.ceil(Math.hypot(step.x, step.z) / 0.2));
      for (let s = 0; s < subSteps; s++) {
        const targetX = camera.position.x + step.x / subSteps;
        if (!checkCollisionAt(targetX, camera.position.z, camera.position.y)) {
          camera.position.x = targetX;
        }

        const targetZ = camera.position.z + step.z / subSteps;
        if (!checkCollisionAt(camera.position.x, targetZ, camera.position.y)) {
          camera.position.z = targetZ;
        }
      }

      const isMoving = moveForward || moveBackward || moveLeft || moveRight;
      const bobbing = isMoving ? Math.sin(time * (isSprint ? 0.012 : 0.008)) * 0.035 : 0;
      camera.position.y = baseFloorY + 1.65 + bobbing;

      updateZoneHUD();
    }

    if (isMapOpen) {
      drawMap();
    }

    prevTime = time;
    // Пока игрок сидит за компьютером или играет в Денди, 3D-сцена закрыта непрозрачным окном — не тратим на неё GPU/CPU,
    // чтобы эмуляторы работали быстрее.
    updateShadowBudget();
    const fullscreenUI = (window.Room17 && window.Room17.isFullscreenUI && window.Room17.isFullscreenUI()) ||
      (window.MetroStation && window.MetroStation.isFullscreenUI());
    if (!fullscreenUI) {
      const culled = window.__isMobile ? cullLightsForMobile() : null;
      // После 80% воспоминаний электричество «моргает»: множитель на все источники только на время рендера
      const lf = window.MemoryManager ? window.MemoryManager.lightFactor(time) : 1;
      if (lf !== 1) {
        if (window.MetroStation && window.MetroStation.isActive() && worldLights.length && !worldLights.__metro) {
          collectLights();
          worldLights.__metro = true;
        }
        for (let i = 0; i < worldLights.length; i++) {
          const l = worldLights[i];
          l.userData.__i = l.intensity;
          l.intensity *= lf;
        }
        renderer.render(scene, camera);
        for (let i = 0; i < worldLights.length; i++) worldLights[i].intensity = worldLights[i].userData.__i;
      } else {
        renderer.render(scene, camera);
      }
      if (culled) for (let i = 0; i < culled.length; i++) culled[i].visible = true;
    }
  }

  // --- ТЕЛЕФОН: в кадре только ближайшие источники света ---
  // Со всеми ~80 источниками шейдеру освещения нужно ~500 uniform-векторов, а мобильные GPU дают 224–256:
  // шейдер не собирается, и всё освещаемое (стены, пол, мебель) просто не рисуется.
  // На время рендера оставляем включёнными только ближайшие к игроку источники каждого типа (фонарик — всегда).
  const MOBILE_LIGHTS = { point: 10, spot: 5 };
  let mobileLights = [];
  let mobileLightsAt = -1e9;
  const _mlp = new THREE.Vector3();
  function isShown(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }
  function cullLightsForMobile() {
    const now = performance.now();
    if (now - mobileLightsAt > 2000) {      // модули добавляют источники и позже (метро) — пересобираем список
      mobileLightsAt = now;
      mobileLights = [];
      scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && o !== flashlight) mobileLights.push(o); });
    }
    const cand = { point: [], spot: [] };
    for (let i = 0; i < mobileLights.length; i++) {
      const l = mobileLights[i];
      if (l.intensity <= 0 || !isShown(l)) continue;
      l.getWorldPosition(_mlp);
      l.userData.__d = _mlp.distanceToSquared(camera.position);
      cand[l.isPointLight ? 'point' : 'spot'].push(l);
    }
    const culled = [];
    for (const k in cand) {
      const arr = cand[k];
      if (arr.length <= MOBILE_LIGHTS[k]) continue;
      arr.sort((a, b) => a.userData.__d - b.userData.__d);
      for (let i = MOBILE_LIGHTS[k]; i < arr.length; i++) { arr[i].visible = false; culled.push(arr[i]); }
    }
    return culled;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // renderer/scene/camera — для предкомпиляции шейдеров на экране загрузки, controls — для экранного управления (mobile.js)
  window.__game = {
    renderer, scene, camera, controls,
    compile() {             // на телефоне — с тем же набором источников, что и в игре
      const culled = window.__isMobile ? cullLightsForMobile() : [];
      renderer.compile(scene, camera);
      for (let i = 0; i < culled.length; i++) culled[i].visible = true;
    }
  };
  animate();
})();