/**
 * Модуль комнаты [9]: "Сигнал / Радиоволна"
 * - Квадратный видеоэкран vid1.mp4 (3.4х3.4м) на ЮЖНОЙ стене (Z = 46.70).
 * - Интегрирован VideoOptimizer: аппаратный culling вне зоны и rVFC-синхронизация.
 */
window.Room9 = (function () {
  const roomCenter = { x: -16.0, z: 42.0 };
  const waveLines = [];
  let waveLight = null;
  let coreSparkSprite = null;

  let videoEl = null;
  let videoTexture = null;
  let screenMat = null;
  let screenMesh = null;
  let screenPos = null;
  let videoSync = null;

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
    tex.repeat.set(5, 5);
    return tex;
  }

  function createElectricSparkTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');

    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.2, 'rgba(220, 240, 255, 0.9)');
    grad.addColorStop(0.55, 'rgba(120, 190, 255, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      let sx = 128, sy = 128;
      ctx.moveTo(sx, sy);
      for (let j = 0; j < 6; j++) {
        sx += (Math.random() - 0.5) * 60;
        sy += (Math.random() - 0.5) * 60;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    return new THREE.CanvasTexture(cv);
  }

  function init(scene) {
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    const floorMat = new THREE.MeshStandardMaterial({
      map: createBWChevronTexture(),
      roughness: 0.15,
      metalness: 0.3
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 9.8), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    videoEl = document.createElement('video');
    videoEl.src = 'vid1.mp4';
    videoEl.crossOrigin = 'anonymous';
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.preload = 'auto';

    videoTexture = new THREE.VideoTexture(videoEl);
    if ('colorSpace' in videoTexture) {
      videoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      videoTexture.encoding = THREE.sRGBEncoding;
    }
    videoTexture.wrapS = THREE.ClampToEdgeWrapping;
    videoTexture.wrapT = THREE.ClampToEdgeWrapping;
    videoSync = window.VideoOptimizer.registerTexture(videoEl, videoTexture);

    screenMat = new THREE.MeshBasicMaterial({
      map: videoTexture,
      color: new THREE.Color(1.2, 1.2, 1.2),
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2.0,
      polygonOffsetUnits: -2.0
    });

    const frameBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.68, 3.68, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x080c14, roughness: 0.7, metalness: 0.5 })
    );
    frameBack.position.set(cx, 2.3, 46.85);
    scene.add(frameBack);

    const frameNeon = new THREE.Mesh(
      new THREE.BoxGeometry(3.54, 3.54, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    frameNeon.position.set(cx, 2.3, 46.82);
    scene.add(frameNeon);

    const screenGeo = new THREE.PlaneGeometry(3.4, 3.4);
    screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenPos = new THREE.Vector3(cx, 2.3, 46.70);
    screenMesh.position.copy(screenPos);
    screenMesh.rotation.y = Math.PI;
    scene.add(screenMesh);

    const wavePointsCount = 260;
    const waveWidth = 9.5;
    const startX = cx - waveWidth / 2;

    const lineColors = [
      0xffffff, 0xe0f4ff, 0xbedfff, 
      0xffffff, 0xcfe9ff, 0x9ed3ff, 
      0xffffff, 0xdcf2ff, 0xffffff
    ];

    for (let l = 0; l < 9; l++) {
      const positions = new Float32Array(wavePointsCount * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.LineBasicMaterial({
        color: lineColors[l],
        transparent: true,
        opacity: 0.85,
        linewidth: 2,
        blending: THREE.AdditiveBlending,
        depthTest: true
      });

      const line = new THREE.Line(geo, mat);
      scene.add(line);

      waveLines.push({
        line: line,
        geo: geo,
        offsetY: (l - 4) * 0.035,
        speed: 3.0 + l * 0.6,
        freq: 1.5 + l * 0.3,
        amp: 0.06 + l * 0.015
      });
    }

    coreSparkSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: createElectricSparkTexture(),
      color: 0xebf7ff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      opacity: 0.95
    }));
    coreSparkSprite.position.set(cx, 1.25, cz);
    coreSparkSprite.scale.set(1.5, 1.5, 1.0);
    scene.add(coreSparkSprite);

    waveLight = new THREE.PointLight(0xdcf2ff, 2.8, 9.0);
    waveLight.position.set(cx, 1.25, cz);
    scene.add(waveLight);

    const topSpot = new THREE.SpotLight(0xffffff, 2.0);
    topSpot.position.set(cx, 4.3, cz);
    topSpot.target.position.set(cx, 0, cz);
    topSpot.angle = Math.PI / 4;
    topSpot.penumbra = 0.5;
    scene.add(topSpot);
    scene.add(topSpot.target);

    const screenSpot = new THREE.SpotLight(0x70b5ff, 1.8);
    screenSpot.position.set(cx, 3.8, cz + 2.0);
    screenSpot.target.position.set(cx, 2.3, 46.70);
    screenSpot.angle = Math.PI / 4.5;
    screenSpot.penumbra = 0.5;
    scene.add(screenSpot);
    scene.add(screenSpot.target);

    // ---------- Детализация комнаты (статичные детали склеены) ----------
    const DU = window.DetailUtils;
    const det = new THREE.Group();
    const copper = DU.mat('r9_copper', { color: 0xb8692e, metalness: 0.85, roughness: 0.3 });
    const ceramic = DU.mat('r9_ceramic', { color: 0xe8e4dc, roughness: 0.35 });
    const blackMetal = DU.mat('r9_black', { color: 0x101216, metalness: 0.7, roughness: 0.4 });
    const bakelite = DU.mat('r9_bakelite', { color: 0x2a1a10, roughness: 0.35 });
    const walnut = DU.mat('r9_walnut', { color: 0x3a2214, roughness: 0.5 });
    const cableMat = DU.mat('r9_cable', { color: 0x0b0b0c, roughness: 0.8 });

    // Электроды-«теслы» на концах волны: основание, изоляторы, катушка, тор
    [-1, 1].forEach((side) => {
      const ex = cx + side * 4.65;
      const base = DU.lathe([[0, 0], [0.32, 0], [0.32, 0.08], [0.26, 0.1], [0.24, 0.2], [0, 0.2]], blackMetal, 20);
      base.position.set(ex, 0.05, cz);
      det.add(base);
      for (let k = 0; k < 5; k++) DU.cyl(det, 0.09 - (k % 2) * 0.02, 0.09 - (k % 2) * 0.02, 0.06, ceramic, ex, 0.3 + k * 0.06, cz, 0, 0, 0, 14);
      DU.cyl(det, 0.07, 0.07, 0.5, DU.mat('r9_coilCore', { color: 0x2a3a2a, roughness: 0.6 }), ex, 0.85, cz, 0, 0, 0, 14);
      for (let k = 0; k < 13; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.007, 4, 12), copper);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(ex, 0.62 + k * 0.036, cz);
        det.add(ring);
      }
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 10, 24), copper);
      tor.rotation.x = Math.PI / 2;
      tor.position.set(ex, 1.2, cz);
      det.add(tor);
      DU.sphere(det, 0.05, copper, ex - side * 0.12, 1.25, cz, 1, 1, 1, 10);
      // Кабель к стене
      DU.cyl(det, 0.02, 0.02, 1.2, cableMat, ex, 0.07, cz + 0.6, Math.PI / 2, 0, 0, 6);
      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(ex - 0.35, 0, cz - 0.35), new THREE.Vector3(ex + 0.35, 1.4, cz + 0.35)));
      }
    });

    // Рама экрана: внешний профиль, динамики по бокам, табличка
    [[-1.95, 0.25, 3.9], [1.95, 0.25, 3.9]].forEach(([dx, w, h]) => DU.box(det, w, h, 0.14, blackMetal, cx + dx, 2.3, 46.88));
    DU.box(det, 4.15, 0.25, 0.14, blackMetal, cx, 4.25, 46.88);
    DU.box(det, 4.15, 0.25, 0.14, blackMetal, cx, 0.35, 46.88);
    [-1, 1].forEach((sd) => {
      const spk = new THREE.Group();
      DU.box(spk, 0.5, 1.0, 0.4, walnut, 0, 0, 0);
      DU.box(spk, 0.42, 0.92, 0.02, DU.mat('r9_grille', { color: 0x1a1a1a, roughness: 0.95 }), 0, 0, -0.205);
      DU.cyl(spk, 0.14, 0.14, 0.03, blackMetal, 0, -0.18, -0.215, Math.PI / 2, 0, 0, 18);
      DU.cyl(spk, 0.06, 0.06, 0.03, blackMetal, 0, 0.25, -0.215, Math.PI / 2, 0, 0, 14);
      spk.position.set(cx + sd * 2.6, 0.55, 46.55);
      det.add(spk);
    });

    // Радиостол с ламповым приёмником, микрофоном и наушниками
    const desk = new THREE.Group();
    DU.box(desk, 1.4, 0.05, 0.7, walnut, 0, 0.76, 0);
    [-0.65, 0.65].forEach((lx) => [-0.3, 0.3].forEach((lz) => DU.box(desk, 0.05, 0.74, 0.05, walnut, lx, 0.37, lz)));
    DU.box(desk, 1.3, 0.05, 0.6, walnut, 0, 0.2, 0);
    const radio = new THREE.Group();
    DU.box(radio, 0.9, 0.45, 0.4, bakelite, 0, 0.225, 0);
    const scale = DU.canvasTex(256, 64, (c) => {
      c.fillStyle = '#e8d7a8'; c.fillRect(0, 0, 256, 64);
      c.fillStyle = '#3a2a10'; c.font = '10px monospace';
      ['ДВ', 'СВ', 'КВ', 'УКВ'].forEach((b, i) => c.fillText(b, 4, 14 + i * 14));
      for (let x = 30; x < 250; x += 10) { c.fillRect(x, 6, 1, x % 50 === 0 ? 14 : 7); }
      c.fillStyle = '#c00'; c.fillRect(140, 2, 2, 60);
    });
    const scalePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshBasicMaterial({ map: scale, toneMapped: false }));
    scalePlane.position.set(0, 0.32, 0.201);
    radio.add(scalePlane);
    DU.box(radio, 0.62, 0.17, 0.01, DU.mat('r9_brass', { color: 0xa88a3a, metalness: 0.85, roughness: 0.3 }), 0, 0.32, 0.198);
    [-0.3, -0.1, 0.1, 0.3].forEach((kx) => {
      DU.cyl(radio, 0.035, 0.04, 0.04, bakelite, kx, 0.12, 0.215, Math.PI / 2, 0, 0, 16);
      DU.box(radio, 0.006, 0.03, 0.005, ceramic, kx, 0.13, 0.237);
    });
    const vu = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), DU.basic('r9_vu', { color: 0x8dff7a, toneMapped: false }));
    vu.position.set(0.36, 0.33, 0.202);
    radio.add(vu);
    for (let k = 0; k < 8; k++) DU.box(radio, 0.8, 0.008, 0.01, DU.mat('r9_slot', { color: 0x0a0605 }), 0, 0.05 + k * 0.012, -0.2);
    radio.position.set(0, 0.785, -0.1);
    desk.add(radio);
    // Микрофон на подставке
    const micStand = DU.lathe([[0, 0], [0.08, 0], [0.07, 0.02], [0.012, 0.04], [0.012, 0.25], [0, 0.25]], blackMetal, 14);
    micStand.position.set(0.5, 0.785, 0.15);
    desk.add(micStand);
    const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16), blackMetal);
    micRing.position.set(0.5, 1.09, 0.15);
    desk.add(micRing);
    DU.cyl(desk, 0.035, 0.035, 0.11, DU.mat('r9_chrome', { color: 0xcfd3d8, metalness: 0.95, roughness: 0.2 }), 0.5, 1.09, 0.15, Math.PI / 2, 0, 0, 14);
    // Наушники
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), blackMetal);
    band.rotation.x = -Math.PI / 2 + 0.3;
    band.position.set(-0.45, 0.8, 0.15);
    desk.add(band);
    [-1, 1].forEach((sd) => DU.cyl(desk, 0.045, 0.045, 0.03, blackMetal, -0.45 + sd * 0.09, 0.8, 0.15, 0, 0, Math.PI / 2, 14));
    desk.position.set(cx + 4.2, 0.05, cz + 2.8);
    desk.rotation.y = -Math.PI / 2;
    det.add(desk);
    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(cx + 3.8, 0, cz + 2.0), new THREE.Vector3(cx + 4.6, 1.1, cz + 3.6)));
    }
    // Кабели вдоль пола
    [[cx - 3.0, cz + 4.2, 3.0, 0.1], [cx + 2.0, cz + 4.4, 3.2, -0.05], [cx + 3.5, cz + 3.6, 1.6, 1.3]].forEach(([x, z, len, r]) => {
      DU.cyl(det, 0.018, 0.018, len, cableMat, x, 0.07, z, 0, r, Math.PI / 2, 6);
    });

    DU.merge(det);
    scene.add(det);

    window.addEventListener('click', startVideoOnUserGesture);
    window.addEventListener('keydown', startVideoOnUserGesture);
  }

  function startVideoOnUserGesture() {
    if (videoEl && videoEl.muted) videoEl.muted = false;
  }

  function update(delta, time, camera) {
    const t = time * 0.001;
    const cx = roomCenter.x;
    const cz = roomCenter.z;
    const wavePointsCount = 260;
    const waveWidth = 9.5;
    const startX = cx - waveWidth / 2;

    if (camera) {
      const isNear = window.VideoOptimizer.managePlayback(videoEl, screenPos, camera, 20.0);
      if (isNear && videoSync) {
        videoSync.update();
      }
    }

    waveLines.forEach((wl) => {
      const pos = wl.geo.attributes.position.array;

      for (let i = 0; i < wavePointsCount; i++) {
        const u = i / (wavePointsCount - 1);
        const x = startX + u * waveWidth;
        const distToCenter = Math.abs(x - cx);

        const centerFactor = Math.exp(-distToCenter * 0.7) * 2.0 + 0.4;

        const waveY = 1.25 + wl.offsetY 
          + Math.sin(x * wl.freq + t * wl.speed) * wl.amp * centerFactor
          + Math.sin(t * 3.5 + x * 0.6) * 0.05;

        const waveZ = cz + Math.sin(x * 2.8 + t * 4.2) * 0.05 * centerFactor;

        pos[i * 3 + 0] = x;
        pos[i * 3 + 1] = waveY;
        pos[i * 3 + 2] = waveZ;
      }

      wl.geo.attributes.position.needsUpdate = true;
    });

    if (coreSparkSprite) {
      const sparkScale = 1.35 + Math.sin(t * 11.0) * 0.35 + (Math.random() > 0.85 ? 0.25 : 0);
      coreSparkSprite.scale.set(sparkScale, sparkScale, 1.0);
      coreSparkSprite.material.rotation += 0.04;
    }

    if (waveLight) {
      waveLight.intensity = 2.5 + Math.sin(t * 8.0) * 0.5;
    }

    if (videoEl && screenPos && camera) {
      const dVideo = camera.position.distanceTo(screenPos);
      const maxVideoDist = 14.0;
      const minVideoDist = 4.0;

      let targetVideoVol = 0;
      if (dVideo <= minVideoDist) {
        targetVideoVol = 1.0;
      } else if (dVideo < maxVideoDist) {
        targetVideoVol = 1.0 - (dVideo - minVideoDist) / (maxVideoDist - minVideoDist);
      }

      if (!videoEl.muted) {
        videoEl.volume = Math.max(0, Math.min(1, targetVideoVol));
      }
    }
  }

  return { init, update, startVideoOnUserGesture };
})();