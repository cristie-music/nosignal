/**
 * Модуль комнаты [2]: "Тёмный коридор"
 * - Интерактивность [E]: Пеннивайз, Приёмник, Зеркало
 * - Строгая изоляция UI: подсказки и интерактив работают ТОЛЬКО внутри коридора 2 (Z от 9.75 до 14.25)
 * - Позиционный звук: затухает непрерывно при отдалении даже при выходе за пределы коридора
 */
window.DarkCorridor2 = (function () {
  const lights = [];
  let noiseTex = null;
  let pennywiseGroup = null;
  let girlGroup = null;

  const INTERACT_OBJECTS = [
    {
      id: 'pennywise',
      title: 'ПЕННИВАЙЗ',
      promptText: '[ E ] ПЕННИВАЙЗ',
      phrase: 'Пеннивайз.. Хорошо что мы друзья.. В моей реальности..',
      audio: 'pen.wav',
      pos: new THREE.Vector3(4.25, 1.2, 12.0),
      radius: 3.0
    },
    {
      id: 'receiver',
      title: 'ПРИЁМНИК СИГНАЛА',
      promptText: '[ E ] ОСМОТРЕТЬ ПРИЁМНИК',
      phrase: 'Сигнала нет.. Похоже я здесь надолго, пока не пойму как я сюда попала..',
      audio: 'tel.wav',
      pos: new THREE.Vector3(-10.0, 1.5, 10.8),
      radius: 3.0
    },
    {
      id: 'mirror',
      title: 'РОСТОВОЕ ЗЕРКАЛО',
      promptText: '[ E ] ВЗГЛЯНУТЬ В ЗЕРКАЛО',
      phrase: 'Хм, нет отражения.. Ну с другой стороны, вампиры не отражаются.. Или меня просто нет?',
      audio: null,
      pos: new THREE.Vector3(14.0, 1.7, 13.0),
      radius: 3.0
    }
  ];

  let currentActiveAudio = null;
  let currentActiveObj = null;
  let activeSpeechTimer = null;
  let hoveredObject = null;

  let promptEl = null;
  let subBox = null;
  let subTitle = null;
  let subText = null;

  function ensureUI() {
    if (promptEl && subBox) return;

    let p = document.getElementById('corridor-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'corridor-prompt-tag';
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
    promptEl = p;

    let s = document.getElementById('corridor-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'corridor-subtitles-tag';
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
      t.id = 'corridor-sub-title-tag';
      t.style.cssText = 'color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'corridor-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    subBox = s;
    subTitle = document.getElementById('corridor-sub-title-tag');
    subText = document.getElementById('corridor-sub-text-tag');
  }

  function createRoughConcreteTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1c1e22';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 45000; i++) {
      const v = Math.floor(Math.random() * 28 - 14);
      const c = Math.max(10, Math.min(50, 32 + v));
      ctx.fillStyle = `rgb(${c}, ${c + 2}, ${c + 4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    for (let x = 0; x < 512; x += 32) {
      if (Math.random() > 0.4) {
        const grad = ctx.createLinearGradient(x, 0, x, 512);
        grad.addColorStop(0, 'rgba(10, 12, 14, 0.6)');
        grad.addColorStop(0.7, 'rgba(12, 14, 16, 0.2)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, 18, 512);
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createStaticNoiseTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');

    const imgData = ctx.createImageData(256, 256);
    for (let i = 0; i < imgData.data.length; i += 4) {
      const n = Math.floor(Math.random() * 190 + 30);
      imgData.data[i] = n * 0.85;
      imgData.data[i + 1] = n * 0.95;
      imgData.data[i + 2] = n;
      imgData.data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(10, 105, 236, 45);

    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = '#d4e6ff';
    ctx.textAlign = 'center';
    ctx.fillText('NO SIGNAL,', 128, 124);
    ctx.fillText('NO CONNECTION', 128, 142);

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function createPennywiseFaceTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#11151a';
    ctx.beginPath();
    ctx.ellipse(85, 110, 24, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(171, 110, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffaa11';
    ctx.beginPath();
    ctx.arc(85, 110, 8, 0, Math.PI * 2);
    ctx.arc(171, 110, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b8121a';
    ctx.beginPath();
    ctx.arc(128, 138, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#b8121a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 165, 45, 0.15 * Math.PI, 0.85 * Math.PI, false);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(80, 185); ctx.lineTo(85, 75);
    ctx.moveTo(176, 185); ctx.lineTo(171, 75);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const concreteTex = createRoughConcreteTexture();
    const wetConcreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.45,
      metalness: 0.15
    });

    const addWallSegment = (w, h, x, y, z, rotY = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wetConcreteMat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      scene.add(mesh);
    };

    addWallSegment(22.3, H, -12.35, H / 2, 9.75 + 0.31, 0);
    addWallSegment(3.0, 1.3, 0.3, 3.85, 9.75 + 0.31, 0);
    addWallSegment(4.7, H, 4.15, H / 2, 9.75 + 0.31, 0);
    addWallSegment(3.0, 1.3, 8.0, 3.85, 9.75 + 0.31, 0);
    addWallSegment(17.5, H, 18.25, H / 2, 9.75 + 0.31, 0);

    addWallSegment(21.5, H, -12.75, H / 2, 14.25 - 0.31, Math.PI);
    addWallSegment(4.0, 1.3, 0.0, 3.85, 14.25 - 0.31, Math.PI);
    addWallSegment(4.5, H, 4.25, H / 2, 14.25 - 0.31, Math.PI);
    addWallSegment(3.0, 1.3, 8.0, 3.85, 14.25 - 0.31, Math.PI);
    addWallSegment(17.5, H, 18.25, H / 2, 14.25 - 0.31, Math.PI);

    const wetFloorMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.25, metalness: 0.4 });
    const wetFloor = new THREE.Mesh(new THREE.PlaneGeometry(50.5, 4.2), wetFloorMat);
    wetFloor.rotation.x = -Math.PI / 2;
    wetFloor.position.set(1.75, 0.056, 12.0);
    wetFloor.receiveShadow = true;
    scene.add(wetFloor);

    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.7, metalness: 0.7 });
    const createPipe = (y, zOffset, r) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 50.5, 12), pipeMat);
      p.rotation.z = Math.PI / 2;
      p.position.set(1.75, y, 12.0 + zOffset);
      scene.add(p);
    };
    createPipe(H - 0.35, -1.8, 0.11);
    createPipe(H - 0.55, -1.8, 0.07);
    const DU = window.DetailUtils;
    {
      const det = new THREE.Group();
      const rust = DU.mat('dc2_rust', { color: 0x3a2214, roughness: 0.8, metalness: 0.6 });
      const steel = DU.mat('dc2_steel', { color: 0x1c2024, roughness: 0.6, metalness: 0.7 });
      for (let x = -23; x <= 26; x += 2.2) {
        DU.box(det, 0.05, 0.42, 0.05, steel, x, H - 0.3, 12.0 - 2.18);
        DU.box(det, 0.05, 0.05, 0.42, steel, x, H - 0.1, 12.0 - 2.0);
        [[H - 0.35, 0.13], [H - 0.55, 0.09]].forEach(([py, r]) => {
          const clamp = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 4, 14), steel);
          clamp.rotation.y = Math.PI / 2;
          clamp.position.set(x, py, 12.0 - 1.8);
          det.add(clamp);
        });
      }
      for (let x = -22; x <= 25; x += 5.5) DU.cyl(det, 0.15, 0.15, 0.06, rust, x + 1.1, H - 0.35, 12.0 - 1.8, 0, 0, Math.PI / 2, 14);
      const vw = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 6, 16), DU.mat('dc2_valve', { color: 0x6a1010, roughness: 0.5, metalness: 0.4 }));
      vw.position.set(9.0, H - 0.6, 12.0 - 1.62);
      det.add(vw);
      DU.cyl(det, 0.02, 0.02, 0.2, steel, 9.0, H - 0.5, 12.0 - 1.7, 0, 0, 0, 6);
      // Лужи и мусор
      const puddleMat = DU.mat('dc2_puddle', { color: 0x050608, roughness: 0.02, metalness: 0.9 });
      [[-18, 11.5, 1.1, 0.6], [-7, 12.6, 0.8, 0.5], [2, 11.3, 1.3, 0.7], [11, 12.4, 0.9, 0.45], [21, 11.8, 1.2, 0.6]].forEach(([x, z, rx, rz]) => {
        const pd = new THREE.Mesh(new THREE.CircleGeometry(1, 20), puddleMat);
        pd.rotation.x = -Math.PI / 2;
        pd.scale.set(rx, rz, 1);
        pd.position.set(x, 0.058, z);
        det.add(pd);
      });
      const debris = DU.mat('dc2_debris', { color: 0x2a2724, roughness: 0.95 });
      for (let k = 0; k < 40; k++) {
        const s = 0.03 + Math.random() * 0.07;
        const d = DU.box(det, s, s * 0.6, s * 1.2, debris, -23 + Math.random() * 49, 0.06 + s * 0.3, 10.2 + Math.random() * 3.6);
        d.rotation.set(Math.random(), Math.random() * 3, Math.random());
      }
      // Кабели вдоль стен с креплениями
      [10.12, 13.88].forEach((z, i) => {
        DU.cyl(det, 0.02, 0.02, 49, DU.mat('dc2_cable', { color: 0x0b0b0c, roughness: 0.8 }), 1.75, 3.0 - i * 0.2, z, 0, 0, Math.PI / 2, 6);
        for (let x = -23; x <= 26; x += 1.5) DU.box(det, 0.03, 0.06, 0.04, steel, x, 3.0 - i * 0.2, z);
      });
      // Табличка «ОПАСНО» и тусклый «ВЫХОД»
      const warn = DU.canvasTex(256, 128, (c) => {
        c.fillStyle = '#c9a20c'; c.fillRect(0, 0, 256, 128);
        c.fillStyle = '#111'; c.fillRect(6, 6, 244, 116);
        c.fillStyle = '#c9a20c'; c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.fillText('ОПАСНО', 128, 60);
        c.font = 'bold 18px Arial'; c.fillText('ВЫСОКОЕ НАПРЯЖЕНИЕ', 128, 98);
        c.fillStyle = 'rgba(60,40,20,0.5)'; for (let i = 0; i < 600; i++) c.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardMaterial({ map: warn, roughness: 0.8 }));
      sign.position.set(-1.5, 1.8, 10.08);
      det.add(sign);
      const exitTex = DU.canvasTex(128, 48, (c) => { c.fillStyle = '#1a0202'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#7a1010'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('ВЫХОД', 64, 35); });
      DU.box(det, 0.5, 0.2, 0.08, steel, 25.0, 3.6, 12.0);
      const ex = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false }));
      ex.position.set(24.958, 3.6, 12.0);
      ex.rotation.y = -Math.PI / 2;
      det.add(ex);
      DU.merge(det);
      scene.add(det);
    }

    const termGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.8, metalness: 0.6 });
    const woodCabinetMat = new THREE.MeshStandardMaterial({ color: 0x281810, roughness: 0.7 });

    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.9), metalMat);
    consoleBase.position.y = 0.55;
    termGroup.add(consoleBase);

    const tvBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.6), woodCabinetMat);
    tvBox.position.set(0, 1.7, -0.05);
    termGroup.add(tvBox);

    noiseTex = createStaticNoiseTexture();
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), new THREE.MeshBasicMaterial({ map: noiseTex }));
    screenMesh.position.set(0, 1.75, 0.26);
    termGroup.add(screenMesh);

    const screenLight = new THREE.PointLight(0x7fb2ff, 1.6, 5.5);
    screenLight.position.set(0, 1.75, 0.65);
    termGroup.add(screenLight);
    lights.push({ light: screenLight, base: 1.6, flickerSpeed: 0.04 });

    {
      const steel = DU.mat('dc2_steel', { color: 0x1c2024, roughness: 0.6, metalness: 0.7 });
      const black = DU.mat('dc2_black', { color: 0x08090b, roughness: 0.5 });
      // Скошенная панель управления с тумблерами и кнопками
      DU.box(termGroup, 1.9, 0.06, 0.5, steel, 0, 1.12, 0.22, -0.35, 0, 0);
      for (let k = 0; k < 10; k++) {
        DU.box(termGroup, 0.03, 0.02, 0.05, DU.mat('dc2_switch', { color: 0xc9ced4, metalness: 0.9, roughness: 0.3 }), -0.8 + k * 0.17, 1.15, 0.28, -0.35, 0, 0);
        DU.cyl(termGroup, 0.02, 0.02, 0.02, DU.mat(k % 3 ? 'dc2_btnR' : 'dc2_btnG', { color: k % 3 ? 0x6a1010 : 0x1a4a1a, roughness: 0.4 }), -0.8 + k * 0.17, 1.13, 0.4, -0.35 + Math.PI / 2, 0, 0, 10);
      }
      for (let k = 0; k < 8; k++) DU.box(termGroup, 1.6, 0.012, 0.005, black, 0, 0.25 + k * 0.08, 0.452);
      DU.box(termGroup, 0.4, 0.5, 0.02, steel, -0.6, 0.6, 0.46);
      DU.cyl(termGroup, 0.03, 0.03, 0.03, DU.mat('dc2_lock', { color: 0x8a7a40, metalness: 0.8, roughness: 0.3 }), -0.45, 0.6, 0.48, Math.PI / 2, 0, 0, 10);
      // Рамка кинескопа, ручки, решётка динамика
      DU.box(termGroup, 0.98, 0.07, 0.04, black, 0, 2.08, 0.26);
      DU.box(termGroup, 0.98, 0.07, 0.04, black, 0, 1.42, 0.26);
      DU.box(termGroup, 0.07, 0.6, 0.04, black, -0.46, 1.75, 0.26);
      DU.box(termGroup, 0.07, 0.6, 0.04, black, 0.46, 1.75, 0.26);
      [1.9, 1.7].forEach((ky) => DU.cyl(termGroup, 0.03, 0.03, 0.03, steel, 0.53, ky, 0.27, Math.PI / 2, 0, 0, 12));
      DU.box(termGroup, 0.9, 0.5, 0.5, woodCabinetMat, 0, 1.72, -0.4);
      DU.cyl(termGroup, 0.012, 0.012, 1.2, black, 0.6, 0.6, -0.3, 0.4, 0, 0, 5);
      screenMesh.userData.keep = true;
      DU.merge(termGroup);
    }
    termGroup.position.set(-10.0, 0.05, 10.35);
    scene.add(termGroup);

    const mirrorFrameMat = new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.4, metalness: 0.85 });
    const mirrorFrame = new THREE.Group();
    DU.box(mirrorFrame, 1.5, 2.7, 0.06, mirrorFrameMat, 0, 0, 0);
    [[0, 1.3, 1.6, 0.14], [0, -1.3, 1.6, 0.14], [-0.72, 0, 0.14, 2.6], [0.72, 0, 0.14, 2.6]].forEach(([x, y, w, h]) => DU.box(mirrorFrame, w, h, 0.1, mirrorFrameMat, x, y, 0.03));
    const arch = new THREE.Shape();
    arch.moveTo(-0.8, 0); arch.bezierCurveTo(-0.8, 0.35, -0.3, 0.45, 0, 0.75); arch.bezierCurveTo(0.3, 0.45, 0.8, 0.35, 0.8, 0); arch.closePath();
    const archMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }), mirrorFrameMat);
    archMesh.position.set(0, 1.35, -0.02);
    mirrorFrame.add(archMesh);
    DU.sphere(mirrorFrame, 0.06, mirrorFrameMat, 0, 2.15, 0.04, 1, 1, 1, 10);
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => DU.sphere(mirrorFrame, 0.05, mirrorFrameMat, sx * 0.72, sy * 1.3, 0.08, 1, 1, 0.6, 10));
    DU.merge(mirrorFrame);
    mirrorFrame.position.set(14.0, 1.7, 13.92);
    mirrorFrame.rotation.y = Math.PI;
    scene.add(mirrorFrame);

    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      roughness: 0.05,
      metalness: 0.95
    });
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.5), mirrorGlassMat);
    mirrorGlass.position.set(14.0, 1.7, 13.86);
    mirrorGlass.rotation.y = Math.PI;
    scene.add(mirrorGlass);

    const lampGlassMat = new THREE.MeshBasicMaterial({ color: 0xdaf2ff });
    function createBunkerLamp(x, z, rotY) {
      const lamp = new THREE.Group();
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampGlassMat);
      bulb.position.z = 0.12;
      lamp.add(bulb);
      const cage = DU.mat('dc2_cage', { color: 0x15171a, metalness: 0.7, roughness: 0.45 });
      DU.cyl(lamp, 0.2, 0.2, 0.06, cage, 0, 0, 0.02, Math.PI / 2, 0, 0, 16);
      for (let k = 0; k < 4; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 4, 16, Math.PI), cage);
        ring.rotation.set(0, Math.PI / 2, (k / 4) * Math.PI);
        ring.position.z = 0.06;
        ring.scale.set(1, 1, 1.2);
        lamp.add(ring);
      }
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 4, 20), cage);
      ring2.position.z = 0.12;
      lamp.add(ring2);
      bulb.userData.keep = true;
      DU.merge(lamp);

      const pLight = new THREE.PointLight(0xbadfff, 1.3, 10);
      pLight.position.z = 0.25;
      lamp.add(pLight);
      lights.push({ light: pLight, base: 1.3, flickerSpeed: 0.02 + Math.random() * 0.02 });

      lamp.position.set(x, 2.7, z);
      lamp.rotation.y = rotY;
      scene.add(lamp);
    }
    createBunkerLamp(-16.0, 9.75 + 0.32, 0);
    createBunkerLamp(-5.0, 14.25 - 0.32, Math.PI);
    createBunkerLamp(4.25, 9.75 + 0.32, 0);
    createBunkerLamp(19.0, 14.25 - 0.32, Math.PI);

    girlGroup = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdeb89a, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f140e, roughness: 0.9 });
    const blackClothMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.85 });

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.9, 8), blackClothMat);
    legL.position.set(-0.1, 0.45, 0);
    girlGroup.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.1;
    girlGroup.add(legR);

    const girlTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.6, 10), blackClothMat);
    girlTorso.position.y = 1.15;
    girlGroup.add(girlTorso);

    const girlShoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.12, 10), skinMat);
    girlShoulders.position.y = 1.48;
    girlGroup.add(girlShoulders);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.65, 8), skinMat);
    armL.position.set(-0.24, 1.15, 0);
    girlGroup.add(armL);
    const armR = armL.clone();
    armR.position.x = 0.24;
    girlGroup.add(armR);

    const girlHead = new THREE.Group();
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), skinMat);
    girlHead.add(headMesh);

    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), hairMat);
    hairTop.position.y = 0.02;
    girlHead.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.65, 8), hairMat);
    hairBack.position.set(0, -0.22, -0.06);
    girlHead.add(hairBack);

    girlHead.position.y = 1.62;
    girlHead.rotation.y = 0.7;
    girlGroup.add(girlHead);
    const skirt = DU.lathe([[0, 0.55], [0.26, 0.55], [0.22, 0.75], [0.17, 0.95], [0, 0.95]], blackClothMat, 18);
    girlGroup.add(skirt);
    [-1, 1].forEach((sd) => {
      DU.sphere(girlGroup, 0.045, skinMat, sd * 0.25, 0.8, 0.0, 0.8, 1.3, 0.6, 8);
      DU.box(girlGroup, 0.07, 0.05, 0.12, blackClothMat, sd * 0.1, 0.03, 0.03);
    });
    for (let k = 0; k < 7; k++) {
      const a = -0.9 + k * 0.3;
      DU.cyl(girlHead, 0.03, 0.015, 0.7, hairMat, Math.sin(a) * 0.13, -0.3, Math.cos(a) * 0.13 - 0.02, 0.05, 0, 0, 6);
    }
    DU.merge(girlGroup);

    girlGroup.position.set(-6.0, 0.05, 11.2);
    girlGroup.rotation.y = Math.PI / 2;
    scene.add(girlGroup);

    pennywiseGroup = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x6e6e66, roughness: 0.9 });
    const ruffleMat = new THREE.MeshStandardMaterial({ color: 0x8f8f84, roughness: 0.85 });

    const pLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.95, 8), suitMat);
    pLegL.position.set(-0.14, 0.48, 0);
    pennywiseGroup.add(pLegL);
    const pLegR = pLegL.clone();
    pLegR.position.x = 0.14;
    pennywiseGroup.add(pLegR);

    const pTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.7, 8), suitMat);
    pTorso.position.y = 1.25;
    pennywiseGroup.add(pTorso);

    const ruffCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 8, 16), ruffleMat);
    ruffCollar.rotation.x = Math.PI / 2;
    ruffCollar.position.y = 1.62;
    pennywiseGroup.add(ruffCollar);

    const pArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.7, 8), suitMat);
    pArmL.position.set(-0.35, 1.2, 0);
    pArmL.rotation.z = 0.15;
    pennywiseGroup.add(pArmL);

    const pArmR = pArmL.clone();
    pArmR.position.x = 0.35;
    pArmR.rotation.z = -0.15;
    pennywiseGroup.add(pArmR);

    const pHeadGroup = new THREE.Group();
    const pFaceMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      new THREE.MeshBasicMaterial({ map: createPennywiseFaceTexture() })
    );
    pFaceMesh.rotation.y = -Math.PI / 2;
    pHeadGroup.add(pFaceMesh);

    const pOrangeHairMat = new THREE.MeshStandardMaterial({ color: 0xb53e0e, roughness: 0.9 });
    const hairBallL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 1), pOrangeHairMat);
    hairBallL.position.set(-0.16, 0.06, 0);
    pHeadGroup.add(hairBallL);

    const hairBallR = hairBallL.clone();
    hairBallR.position.x = 0.16;
    pHeadGroup.add(hairBallR);

    const hairTopP = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 1), pOrangeHairMat);
    hairTopP.position.set(0, 0.16, 0);
    pHeadGroup.add(hairTopP);

    pHeadGroup.position.y = 1.82;
    pennywiseGroup.add(pHeadGroup);

    const puff = DU.lathe([[0, 0.9], [0.3, 0.92], [0.4, 1.1], [0.38, 1.35], [0.3, 1.52], [0, 1.55]], suitMat, 16);
    pennywiseGroup.add(puff);
    [1.4, 1.2, 1.0].forEach((py) => DU.sphere(pennywiseGroup, 0.05, DU.mat('dc2_pom', { color: 0xa83a10, roughness: 0.9 }), 0, py, 0.38 - (1.4 - py) * 0.05, 1, 1, 1, 8));
    [0.1, 0.16].forEach((dy) => {
      const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.26 + dy * 0.5, 0.07, 8, 18), ruffleMat);
      ruff.rotation.x = Math.PI / 2;
      ruff.position.y = 1.56 + dy;
      ruff.scale.set(1, 1, 0.6);
      pennywiseGroup.add(ruff);
    });
    [-1, 1].forEach((sd) => {
      DU.sphere(pennywiseGroup, 0.07, DU.mat('dc2_glove', { color: 0xe8e4da, roughness: 0.7 }), sd * 0.4, 0.82, 0.02, 1, 1.2, 0.8, 10);
      DU.sphere(pennywiseGroup, 0.09, DU.mat('dc2_shoe', { color: 0x4a1a0c, roughness: 0.6 }), sd * 0.14, 0.04, 0.08, 1, 0.5, 1.6, 10);
      DU.sphere(pennywiseGroup, 0.08, suitMat, sd * 0.14, 0.18, 0, 1.3, 0.6, 1.3, 10);
    });
    // Красный шарик на нитке в руке
    const balloon = DU.lathe([[0, 0], [0.04, 0.01], [0.16, 0.1], [0.2, 0.25], [0.17, 0.38], [0.08, 0.45], [0, 0.46]], new THREE.MeshStandardMaterial({ color: 0xb00a10, roughness: 0.25, metalness: 0.1 }), 18);
    balloon.position.set(0.42, 2.25, 0.05);
    pennywiseGroup.add(balloon);
    DU.cyl(pennywiseGroup, 0.003, 0.003, 1.45, DU.mat('dc2_string', { color: 0xdddddd }), 0.41, 1.55, 0.04, 0, 0, 0.01, 4);
    DU.merge(pennywiseGroup);
    const creepLight = new THREE.PointLight(0xcc2222, 1.1, 4.5);
    creepLight.position.set(0, 1.2, 0.6);
    pennywiseGroup.add(creepLight);

    pennywiseGroup.position.set(4.25, 0.05, 12.0);
    pennywiseGroup.rotation.y = -Math.PI / 2;
    scene.add(pennywiseGroup);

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
    if (window.MemoryManager) window.MemoryManager.recall('dark2:' + obj.id);

    if (currentActiveAudio && currentActiveAudio !== obj.audioEl) {
      currentActiveAudio.pause();
      currentActiveAudio.currentTime = 0;
    }

    if (obj.audioEl) {
      currentActiveAudio = obj.audioEl;
      currentActiveObj = obj;
      obj.audioEl.currentTime = 0;
      obj.audioEl.volume = 1.0;
      obj.audioEl.play().catch(() => {});
    } else {
      currentActiveAudio = null;
      currentActiveObj = null;
    }

    ensureUI();
    if (subBox && subTitle && subText) {
      subTitle.textContent = obj.title;
      subText.textContent = `«${obj.phrase}»`;
      subBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (subBox) subBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  function update(delta, time, camera) {
    lights.forEach((item) => {
      if (Math.random() > 0.94) {
        item.light.intensity = item.base * (0.2 + Math.random() * 0.4);
      } else {
        item.light.intensity = item.base + Math.sin(time * item.flickerSpeed) * 0.15;
      }
    });

    if (noiseTex) {
      noiseTex.offset.x = Math.random() * 0.1;
      noiseTex.offset.y = Math.random() * 0.1;
    }

    if (pennywiseGroup) {
      pennywiseGroup.position.y = 0.05 + Math.sin(time * 0.002) * 0.025;
      pennywiseGroup.rotation.z = Math.sin(time * 0.0015) * 0.04;
    }
    if (girlGroup) {
      girlGroup.position.y = 0.05 + Math.sin(time * 0.0025) * 0.015;
    }

    if (camera) {
      ensureUI();

      const cp = camera.position;

      // =========================================================================
      // 1. ПОЗИЦИОННОЕ ЗАТУХАНИЕ ЗВУКА
      // Работает непрерывно по всей карте, вне зависимости от Z-границ коридора!
      // =========================================================================
      if (currentActiveAudio && currentActiveObj) {
        const dx = cp.x - currentActiveObj.pos.x;
        const dz = cp.z - currentActiveObj.pos.z;
        const dXZ = Math.sqrt(dx * dx + dz * dz);

        const minDist = 2.0; // До 2 метров — 100% громкости
        const maxDist = 7.0; // Свыше 7 метров — полная тишина

        if (dXZ <= minDist) {
          currentActiveAudio.volume = 1.0;
        } else if (dXZ > minDist && dXZ < maxDist) {
          const factor = 1.0 - (dXZ - minDist) / (maxDist - minDist);
          currentActiveAudio.volume = Math.max(0, Math.min(1, factor));
        } else {
          currentActiveAudio.volume = 0;
        }
      }

      // =========================================================================
      // 2. СТРОГАЯ ПРОВЕРКА ЗОНЫ ДЛЯ UI И КЛАВИШИ [E]
      // Если игрок вышел в комнаты 13, 6, 7 или рукава — скрываем подсказку
      // =========================================================================
      if (cp.z < 9.75 || cp.z > 14.3) {
        hoveredObject = null;
        if (promptEl) promptEl.style.display = 'none';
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
          if ((dot > 0.55 || distXZ < 1.6) && distXZ < closestDist) {
            closestDist = distXZ;
            closestObj = obj;
          }
        }
      }

      if (closestObj) {
        hoveredObject = closestObj;
        if (promptEl) {
          promptEl.textContent = closestObj.promptText;
          promptEl.style.display = 'block';
        }
      } else {
        hoveredObject = null;
        if (promptEl) {
          promptEl.style.display = 'none';
        }
      }
    }
  }

  if (window.MemoryManager) INTERACT_OBJECTS.forEach((o) => window.MemoryManager.register('dark2:' + o.id));

  return { init, update, onInteract, startAudioOnUserGesture };
})();