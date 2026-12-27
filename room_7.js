/**
 * Модуль комнаты [7]: "Стеклянная будка с черной жидкостью"
 * - Внутри колбы воспроизводится water.mp4 (без зацикливания, стоп на последнем кадре).
 * - Активация по клавише [E].
 * - Интегрирован VideoOptimizer: rVFC и отключение декодера вне комнаты.
 */
window.Room7 = (function () {
  const roomCenter = { x: 8.0, z: 17.625 };
  let liquidMesh = null;
  let topLight = null;

  let waterVideoEl = null;
  let waterVideoTexture = null;
  let videoScreenMesh = null;
  let videoScreenMat = null;
  let isVideoStarted = false;
  let videoSync = null;

  const TANK_INTERACT = {
    id: 'water_tank',
    title: 'СТОЙКА С ВОДОЙ',
    promptText: '[ E ] АКТИВИРОВАТЬ РЕЗЕРВУАР',
    phrase: 'Я ужасно боюсь утонуть.. Черная вода? Замкнутое пространство? Это пытка?',
    pos: new THREE.Vector3(8.0, 1.4, 17.625),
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

    let p = document.getElementById('room7-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'room7-prompt-tag';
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

    let s = document.getElementById('room7-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'room7-subtitles-tag';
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
      t.id = 'room7-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'room7-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('room7-sub-title-tag');
    uiSubText = document.getElementById('room7-sub-text-tag');
  }

  function createDarkConcreteTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#111317';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 25000; i++) {
      const v = Math.random() * 20 - 10;
      const c = Math.max(10, Math.min(35, 20 + v));
      ctx.fillStyle = `rgb(${c}, ${c+2}, ${c+4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createStaticGirlTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 384;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#06080b';
    ctx.fillRect(0, 0, 512, 384);

    ctx.fillStyle = '#120d09';
    ctx.beginPath();
    ctx.moveTo(150, 384);
    ctx.quadraticCurveTo(140, 140, 210, 80);
    ctx.quadraticCurveTo(256, 50, 302, 80);
    ctx.quadraticCurveTo(372, 140, 362, 384);
    ctx.fill();

    const skinGrad = ctx.createRadialGradient(256, 180, 20, 256, 180, 100);
    skinGrad.addColorStop(0, '#ebd2be');
    skinGrad.addColorStop(0.7, '#c9a58b');
    skinGrad.addColorStop(1, '#8f684e');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(256, 190, 68, 88, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c0806';
    ctx.beginPath();
    ctx.ellipse(225, 175, 14, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(287, 175, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8f3b43';
    ctx.beginPath();
    ctx.ellipse(256, 238, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(170, 310, 172, 74);

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function createBlackOilTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#040507';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(70, 90, 115, 0.4)';
    ctx.lineWidth = 3;
    for (let y = 30; y < 512; y += 45) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.quadraticCurveTo(x + 32, y + (Math.random() - 0.5) * 20, x + 64, y);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    const floorMat = new THREE.MeshStandardMaterial({
      map: createDarkConcreteTexture(),
      roughness: 0.6,
      metalness: 0.2
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 6.5), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallDarkMat = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.95 });
    const addWall = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallDarkMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      scene.add(m);
    };
    addWall(5.8, H, cx, H / 2, cz + 3.25 - 0.05, Math.PI);
    addWall(6.5, H, cx - 2.9 + 0.05, H / 2, cz, Math.PI / 2);
    addWall(6.5, H, cx + 2.9 - 0.05, H / 2, cz, -Math.PI / 2);

    waterVideoEl = document.createElement('video');
    waterVideoEl.src = 'water.mp4';
    waterVideoEl.crossOrigin = 'anonymous';
    waterVideoEl.loop = false;
    waterVideoEl.muted = true;
    waterVideoEl.playsInline = true;
    waterVideoEl.setAttribute('playsinline', '');
    waterVideoEl.setAttribute('webkit-playsinline', '');
    waterVideoEl.preload = 'auto';
    waterVideoEl.style.display = 'none';
    document.body.appendChild(waterVideoEl);

    waterVideoEl.addEventListener('ended', () => {
      waterVideoEl.pause();
      waterVideoEl.currentTime = waterVideoEl.duration;
    });

    waterVideoTexture = new THREE.VideoTexture(waterVideoEl);
    if ('colorSpace' in waterVideoTexture) {
      waterVideoTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      waterVideoTexture.encoding = THREE.sRGBEncoding;
    }
    waterVideoTexture.wrapS = THREE.ClampToEdgeWrapping;
    waterVideoTexture.wrapT = THREE.ClampToEdgeWrapping;
    videoSync = window.VideoOptimizer.registerTexture(waterVideoEl, waterVideoTexture);

    const tankGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, metalness: 0.85 });

    const TW = 2.2, TH = 2.6, TD = 2.2;

    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.1, 0.18, TD + 0.1), frameMat);
    basePlinth.position.y = 0.09;
    tankGroup.add(basePlinth);

    const topPlinth = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.1, 0.12, TD + 0.1), frameMat);
    topPlinth.position.y = TH;
    tankGroup.add(topPlinth);

    for (let sx of [-TW/2, TW/2]) {
      for (let sz of [-TD/2, TD/2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, TH, 0.08), frameMat);
        pillar.position.set(sx, TH / 2, sz);
        tankGroup.add(pillar);
      }
    }

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcfe6f8,
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.75,
      ior: 1.5,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), glassMat);
    glassFront.position.set(0, TH / 2, -TD / 2);
    tankGroup.add(glassFront);

    const glassBack = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), glassMat);
    glassBack.position.set(0, TH / 2, TD / 2);
    glassBack.rotation.y = Math.PI;
    tankGroup.add(glassBack);

    const glassLeft = new THREE.Mesh(new THREE.PlaneGeometry(TD, TH), glassMat);
    glassLeft.position.set(-TW / 2, TH / 2, 0);
    glassLeft.rotation.y = Math.PI / 2;
    tankGroup.add(glassLeft);

    const glassRight = new THREE.Mesh(new THREE.PlaneGeometry(TD, TH), glassMat);
    glassRight.position.set(TW / 2, TH / 2, 0);
    glassRight.rotation.y = -Math.PI / 2;
    tankGroup.add(glassRight);

    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x030406,
      map: createBlackOilTexture(),
      roughness: 0.1,
      metalness: 0.55
    });

    liquidMesh = new THREE.Mesh(new THREE.PlaneGeometry(TW - 0.05, TD - 0.05), liquidMat);
    liquidMesh.rotation.x = -Math.PI / 2;
    liquidMesh.position.set(0, 0.55, 0);
    tankGroup.add(liquidMesh);

    const liquidVolumeMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
    const liquidBlock = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.06, 0.45, TD - 0.06), liquidVolumeMat);
    liquidBlock.position.set(0, 0.32, 0);
    tankGroup.add(liquidBlock);

    videoScreenMat = new THREE.MeshBasicMaterial({
      map: createStaticGirlTexture(),
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: true
    });

    const screenGeo = new THREE.PlaneGeometry(2.05, 1.54);
    videoScreenMesh = new THREE.Mesh(screenGeo, videoScreenMat);
    videoScreenMesh.position.set(0, 1.42, 0.0);
    tankGroup.add(videoScreenMesh);

    tankGroup.position.set(cx, 0.05, cz);
    scene.add(tankGroup);

    // Детализация резервуара (отдельная склеенная группа — стекло, нефть и экран не трогаем)
    {
      const DU = window.DetailUtils;
      const det = new THREE.Group();
      const steel = DU.mat('r7_steel', { color: 0x2a2e35, metalness: 0.85, roughness: 0.35 });
      const bolt = DU.mat('r7_bolt', { color: 0x8a9099, metalness: 0.9, roughness: 0.3 });
      const brass = DU.mat('r7_brass', { color: 0xa88a3a, metalness: 0.85, roughness: 0.3 });
      const redMat = DU.mat('r7_red', { color: 0x8a1010, roughness: 0.4, metalness: 0.3 });
      const stripes = DU.canvasTex(256, 32, (c) => {
        c.fillStyle = '#111'; c.fillRect(0, 0, 256, 32);
        c.fillStyle = '#e8b80c';
        for (let x = -32; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 32); c.lineTo(x + 16, 32); c.lineTo(x + 32, 0); c.lineTo(x + 16, 0); c.fill(); }
      }, 3, 1);
      const stripeMat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 });

      // Ступенчатый цоколь с разметкой
      DU.box(det, TW + 0.5, 0.08, TD + 0.5, steel, 0, 0.04, 0);
      [[0, -(TD + 0.5) / 2, TW + 0.5, 0], [0, (TD + 0.5) / 2, TW + 0.5, Math.PI], [-(TW + 0.5) / 2, 0, TD + 0.5, Math.PI / 2], [(TW + 0.5) / 2, 0, TD + 0.5, -Math.PI / 2]].forEach(([x, z, w, r]) => {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.08), stripeMat);
        st.position.set(x, 0.04, z + (r === 0 ? -0.001 : r === Math.PI ? 0.001 : 0));
        if (r === Math.PI / 2) st.position.x -= 0.001;
        if (r === -Math.PI / 2) st.position.x += 0.001;
        st.rotation.y = r;
        det.add(st);
      });
      // Болты по периметру нижней и верхней обвязки, заклёпки на стойках, косынки
      const rimY = [0.18, TH];
      rimY.forEach((ry) => {
        for (let k = -5; k <= 5; k++) {
          const t = k / 5 * (TW / 2);
          [[t, -TD / 2 - 0.055], [t, TD / 2 + 0.055], [-TW / 2 - 0.055, t], [TW / 2 + 0.055, t]].forEach(([bx, bz]) => {
            DU.cyl(det, 0.016, 0.016, 0.02, bolt, bx, ry, bz, Math.abs(bz) > TD / 2 ? Math.PI / 2 : 0, 0, Math.abs(bx) > TW / 2 ? Math.PI / 2 : 0, 6);
          });
        }
      });
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
        const x = sx * TW / 2, z = sz * TD / 2;
        for (let y = 0.4; y < TH - 0.1; y += 0.3) DU.sphere(det, 0.014, bolt, x + sx * 0.042, y, z + sz * 0.042, 1, 1, 1, 6);
        [0.25, TH - 0.08].forEach((gy) => {
          const g1 = DU.box(det, 0.2, 0.2, 0.012, steel, x - sx * 0.08, gy, z + sz * 0.045, 0, 0, Math.PI / 4);
          g1.castShadow = false;
          DU.box(det, 0.012, 0.2, 0.2, steel, x + sx * 0.045, gy, z - sz * 0.08, Math.PI / 4, 0, 0);
        });
      });
      // Люк сверху со штурвалом
      DU.cyl(det, 0.42, 0.42, 0.06, steel, 0, TH + 0.09, 0, 0, 0, 0, 24);
      DU.cyl(det, 0.36, 0.38, 0.1, steel, 0, TH + 0.16, 0, 0, 0, 0, 24);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        DU.cyl(det, 0.015, 0.015, 0.03, bolt, Math.cos(a) * 0.39, TH + 0.13, Math.sin(a) * 0.39, 0, 0, 0, 6);
      }
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 24), redMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.y = TH + 0.32;
      det.add(wheel);
      for (let k = 0; k < 3; k++) DU.box(det, 0.44, 0.02, 0.025, redMat, 0, TH + 0.32, 0, 0, (k / 3) * Math.PI, 0);
      DU.cyl(det, 0.04, 0.04, 0.12, steel, 0, TH + 0.26, 0, 0, 0, 0, 10);
      // Трубы с вентилями от цоколя к задней стене
      [-0.6, 0.6].forEach((px) => {
        DU.cyl(det, 0.06, 0.06, 1.0, steel, px, 0.3, TD / 2 + 0.55, Math.PI / 2, 0, 0, 12);
        DU.cyl(det, 0.06, 0.06, 1.6, steel, px, 1.05, TD / 2 + 1.05, 0, 0, 0, 12);
        const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.06, 8, 12, Math.PI / 2), steel);
        elbow.position.set(px, 0.3 + 0.12, TD / 2 + 0.93);
        elbow.rotation.set(0, Math.PI / 2, Math.PI);
        det.add(elbow);
        DU.cyl(det, 0.09, 0.09, 0.05, steel, px, 0.3, TD / 2 + 0.12, Math.PI / 2, 0, 0, 12);
        const vw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16), redMat);
        vw.position.set(px, 0.3 + 0.18, TD / 2 + 0.5);
        vw.rotation.x = Math.PI / 2;
        det.add(vw);
        DU.cyl(det, 0.015, 0.015, 0.16, steel, px, 0.3 + 0.1, TD / 2 + 0.5, 0, 0, 0, 6);
      });
      // Пульт с манометрами и лампами (со стороны входа)
      const panel = new THREE.Group();
      DU.box(panel, 0.6, 1.1, 0.25, steel, 0, 0.55, 0);
      DU.box(panel, 0.62, 0.05, 0.4, steel, 0, 1.12, 0.06, -0.35, 0, 0);
      const gaugeTex = DU.canvasTex(128, 128, (c) => {
        c.fillStyle = '#f2ead6'; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#222'; c.lineWidth = 3;
        for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.75 + k * Math.PI * 0.15; c.beginPath(); c.moveTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); }
        c.strokeStyle = '#c00'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(100, 40); c.stroke();
      });
      const gaugeMat = new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.4 });
      [-0.15, 0.15].forEach((gx) => {
        DU.cyl(panel, 0.1, 0.1, 0.04, brass, gx, 0.85, 0.13, Math.PI / 2, 0, 0, 20);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), gaugeMat);
        face.position.set(gx, 0.85, 0.152);
        panel.add(face);
      });
      [[-0.18, 0xff2a2a], [0, 0x2aff4a], [0.18, 0xffc02a]].forEach(([lx, col]) => {
        DU.cyl(panel, 0.03, 0.03, 0.03, bolt, lx, 0.55, 0.13, Math.PI / 2, 0, 0, 12);
        DU.sphere(panel, 0.022, DU.basic('r7_lamp' + col, { color: col, toneMapped: false }), lx, 0.55, 0.15, 1, 1, 0.6, 8);
      });
      DU.box(panel, 0.1, 0.16, 0.05, redMat, 0, 0.3, 0.15);
      panel.position.set(TW / 2 + 0.45, 0, -TD / 2 - 0.1);
      panel.rotation.y = -0.5;
      det.add(panel);
      // Стремянка у резервуара
      [-0.18, 0.18].forEach((lx) => DU.box(det, 0.04, TH + 0.1, 0.04, steel, -TW / 2 - 0.2 + lx * 0, TH / 2, lx + 0.2));
      for (let r = 0.3; r < TH; r += 0.3) DU.cyl(det, 0.015, 0.015, 0.36, bolt, -TW / 2 - 0.2, r, 0.2, Math.PI / 2, 0, 0, 6);
      DU.merge(det);
      det.position.set(cx, 0.05, cz);
      scene.add(det);
    }

    if (window.WallBoxes) {
      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(cx - TW/2 - 0.2, 0, cz - TD/2 - 0.2),
        new THREE.Vector3(cx + TW/2 + 0.2, TH + 0.2, cz + TD/2 + 0.2)
      ));
    }

    topLight = new THREE.SpotLight(0xaad2ff, 3.2);
    topLight.position.set(cx, 4.3, cz);
    topLight.target.position.set(cx, 1.4, cz);
    topLight.angle = Math.PI / 4.2;
    topLight.penumbra = 0.5;
    scene.add(topLight);
    scene.add(topLight.target);
    {
      // Корпус потолочного прожектора с решёткой
      const DU = window.DetailUtils;
      const fx = new THREE.Group();
      const body = DU.mat('r7_lampBody', { color: 0x16181c, metalness: 0.75, roughness: 0.4 });
      DU.cyl(fx, 0.26, 0.2, 0.3, body, 0, 0, 0, 0, 0, 0, 16);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), DU.basic('r7_lens', { color: 0xcfe6ff, toneMapped: false }));
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -0.16;
      fx.add(lens);
      for (let k = -2; k <= 2; k++) DU.box(fx, 0.4, 0.012, 0.012, body, 0, -0.17, k * 0.07);
      DU.cyl(fx, 0.02, 0.02, 0.2, body, 0, 0.25, 0, 0, 0, 0, 8);
      DU.merge(fx);
      fx.position.set(cx, 4.3, cz);
      scene.add(fx);
    }

    const tankGlow = new THREE.PointLight(0x406085, 1.5, 4.5);
    tankGlow.position.set(cx, 2.0, cz);
    scene.add(tankGlow);

    ensureUI();
  }

  function onInteract() {
    if (!isHovered) return false;
    if (window.MemoryManager) window.MemoryManager.recall('room7:tank');

    if (waterVideoEl) {
      if (videoScreenMat) {
        videoScreenMat.map = waterVideoTexture;
        videoScreenMat.needsUpdate = true;
      }
      waterVideoEl.muted = false;
      waterVideoEl.volume = 1.0;
      waterVideoEl.currentTime = 0;
      waterVideoEl.play().then(() => {
        isVideoStarted = true;
      }).catch((e) => {
        console.warn('water.mp4 playback blocked:', e);
      });
    }

    ensureUI();
    if (uiSubBox && uiSubTitle && uiSubText) {
      uiSubTitle.textContent = TANK_INTERACT.title;
      uiSubText.textContent = `«${TANK_INTERACT.phrase}»`;
      uiSubBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  function startVideoOnUserGesture() {
    if (waterVideoEl && isVideoStarted && waterVideoEl.paused && !waterVideoEl.ended) {
      waterVideoEl.play().catch(() => {});
    }
  }

  function update(delta, time, camera) {
    const t = time * 0.001;

    if (isVideoStarted && videoSync) {
      videoSync.update();
    }

    if (liquidMesh) {
      liquidMesh.position.y = 0.55 + Math.sin(t * 2.2) * 0.008;
      if (liquidMesh.material.map) {
        liquidMesh.material.map.offset.x = t * 0.015;
        liquidMesh.material.map.offset.y = Math.sin(t * 0.5) * 0.01;
      }
    }

    if (topLight) {
      topLight.intensity = 3.0 + Math.sin(t * 7.0) * 0.25;
    }

    if (camera) {
      ensureUI();

      const cp = camera.position;

      if (cp.x < 5.0 || cp.x > 11.0 || cp.z < 14.5 || cp.z > 21.0) {
        isHovered = false;
        if (uiPrompt) uiPrompt.style.display = 'none';

        if (waterVideoEl && isVideoStarted && !waterVideoEl.paused) {
          const d = cp.distanceTo(TANK_INTERACT.pos);
          if (d > 7.0) {
            waterVideoEl.volume = 0;
            waterVideoEl.pause();
          } else {
            waterVideoEl.volume = Math.max(0, 1.0 - (d - 2.5) / 4.5);
          }
        }
        return;
      }

      if (isVideoStarted && waterVideoEl.paused && !waterVideoEl.ended) {
        waterVideoEl.play().catch(() => {});
      }

      const dx = cp.x - TANK_INTERACT.pos.x;
      const dz = cp.z - TANK_INTERACT.pos.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      const toObj = new THREE.Vector3(TANK_INTERACT.pos.x - cp.x, 0, TANK_INTERACT.pos.z - cp.z).normalize();
      const dot = camDir.dot(toObj);

      if (distXZ <= TANK_INTERACT.radius && (dot > 0.45 || distXZ < 1.7)) {
        isHovered = true;
        if (uiPrompt) {
          uiPrompt.textContent = TANK_INTERACT.promptText;
          uiPrompt.style.display = 'block';
        }
      } else {
        isHovered = false;
        if (uiPrompt) {
          uiPrompt.style.display = 'none';
        }
      }

      if (waterVideoEl && isVideoStarted && !waterVideoEl.paused) {
        const minDist = 2.0;
        const maxDist = 6.0;
        if (distXZ <= minDist) {
          waterVideoEl.volume = 1.0;
        } else if (distXZ < maxDist) {
          const factor = 1.0 - (distXZ - minDist) / (maxDist - minDist);
          waterVideoEl.volume = Math.max(0, Math.min(1, factor));
        } else {
          waterVideoEl.volume = 0;
        }
      }
    }
  }

  if (window.MemoryManager) window.MemoryManager.register('room7:tank');

  return { init, update, onInteract, startAudioOnUserGesture: startVideoOnUserGesture };
})();