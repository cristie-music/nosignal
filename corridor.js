/**
 * Модуль детализации коридоров:
 * - Винтажные бордовые обои с дамасским узором и деревянные молдинги.
 * - Красная ковровая дорожка с каймой.
 * - Настенные светильники-бра с мягким самосвечением (emissive).
 * - Двери с деревянными наличниками и табличками номеров.
 * - Кровавая надпись: "THE MIND GAME ISN'T OVER YET, THE NIGHTMARE LIES AHEAD."
 * - Кресло-каталка с полупрозрачной проекцией девушки (фото «бездна») в начале коридора.
 */
window.CorridorDetails = (function () {
  let wheelchairGhost = null;
  function createDamaskWallTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#421419';
    ctx.fillRect(0, 0, 1024, 1024);

    const panelH = 340;
    ctx.fillStyle = '#22080a';
    ctx.fillRect(0, 1024 - panelH, 1024, panelH);

    ctx.fillStyle = '#110405';
    ctx.fillRect(0, 1024 - panelH - 12, 1024, 16);
    ctx.fillStyle = '#5c1b1f';
    ctx.fillRect(0, 1024 - panelH - 8, 1024, 6);

    ctx.fillStyle = '#0d0304';
    ctx.fillRect(0, 1024 - 35, 1024, 35);

    ctx.fillStyle = 'rgba(25, 4, 6, 0.45)';
    const stepX = 128;
    const stepY = 140;
    for (let y = 30; y < 1024 - panelH - 40; y += stepY) {
      for (let x = 30; x < 1024; x += stepX) {
        ctx.beginPath();
        ctx.ellipse(x, y, 22, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x, y, 34, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(90, 20, 26, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(25, 4, 6, 0.45)';
      }
    }

    for (let i = 0; i < 30000; i++) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.08 + Math.random()*0.08})`;
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createCarpetTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#1c120c';
    ctx.fillRect(0, 0, 512, 512);

    const pad = 64;
    ctx.fillStyle = '#5c161d';
    ctx.fillRect(pad, 0, 512 - pad * 2, 512);

    ctx.fillStyle = '#caa56a';
    ctx.fillRect(pad + 6, 0, 10, 512);
    ctx.fillRect(512 - pad - 16, 0, 10, 512);

    ctx.fillStyle = '#22080a';
    for (let y = 0; y < 512; y += 16) {
      ctx.fillRect(pad + 8, y, 6, 8);
      ctx.fillRect(512 - pad - 14, y, 6, 8);
    }

    for (let i = 0; i < 35000; i++) {
      ctx.fillStyle = `rgba(${Math.random()*40}, 0, 0, 0.15)`;
      ctx.fillRect(pad + Math.random() * (512 - pad * 2), Math.random() * 512, 2, 2);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createBloodyTextTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.clearRect(0, 0, 1024, 512);

    ctx.font = 'bold 54px monospace';
    ctx.textAlign = 'left';

    const lines = [
      "THE MIND GAME",
      "ISN'T OVER YET,",
      "THE NIGHTMARE",
      "LIES AHEAD."
    ];

    lines.forEach((line, idx) => {
      const y = 110 + idx * 85;
      ctx.fillStyle = '#300306';
      ctx.fillText(line, 62, y + 3);

      ctx.fillStyle = '#8b0f19';
      ctx.fillText(line, 60, y);

      for (let x = 70; x < 850; x += 45 + Math.random() * 30) {
        if (Math.random() > 0.3) {
          const dripLen = 20 + Math.random() * 65;
          ctx.strokeStyle = '#5a060d';
          ctx.lineWidth = 3 + Math.random() * 2;
          ctx.beginPath();
          ctx.moveTo(x, y + 5);
          ctx.lineTo(x + (Math.random() * 4 - 2), y + dripLen);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x, y + dripLen, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function createDoorTexture(doorNumber = "") {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#1c100b';
    ctx.fillRect(0, 0, 256, 512);

    const drawPanel = (x, y, w, h) => {
      ctx.fillStyle = '#0a0503';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
    };

    drawPanel(28, 40, 92, 180);
    drawPanel(136, 40, 92, 180);
    drawPanel(28, 260, 92, 210);
    drawPanel(136, 260, 92, 210);

    ctx.fillStyle = '#c59f51';
    ctx.beginPath();
    ctx.arc(38, 255, 8, 0, Math.PI * 2);
    ctx.fill();

    if (doorNumber) {
      ctx.fillStyle = '#9e7b36';
      ctx.fillRect(100, 22, 56, 22);
      ctx.fillStyle = '#110a04';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(doorNumber, 128, 38);
    }

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    // Видео скримера создаём сразу (на iPhone его звук «разблокируется» первым касанием), а грузим только после пробуждения
    if (window.MemoryManager && window.MemoryManager.makeSceneVideo) {
      scareVideo = window.MemoryManager.makeSceneVideo(SCARE_VIDEO);
      scareVideo.preload = 'metadata';
    }
    const H = 4.5;
    const wallTex = createDamaskWallTexture();
    const wallDamaskMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.85
    });

    const carpetTex = createCarpetTexture();
    carpetTex.repeat.set(1, 16);
    const carpetMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.9
    });

    // 1. Ковры
    const carpet1Geo = new THREE.PlaneGeometry(3.2, 82);
    const carpet1 = new THREE.Mesh(carpet1Geo, carpetMat);
    carpet1.rotation.x = -Math.PI / 2;
    carpet1.position.set(-26, 0.055, 18.5);
    carpet1.receiveShadow = true;
    scene.add(carpet1);

    const carpet2Tex = createCarpetTexture();
    carpet2Tex.repeat.set(1, 10);
    const carpet2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 48), new THREE.MeshStandardMaterial({ map: carpet2Tex, roughness: 0.9 }));
    carpet2.rotation.x = -Math.PI / 2;
    carpet2.rotation.z = Math.PI / 2;
    carpet2.position.set(1.5, 0.055, 12);
    carpet2.receiveShadow = true;
    scene.add(carpet2);

    // 2. Обои на стенах
    // Западная стена: обои разрезаны под проём открытой двери 101 (Z = -10.0 ± 0.75),
    // UV пересчитаны так, чтобы узор остался в том же масштабе, что и на цельной полосе 83 м.
    function westDecoPiece(zFrom, zTo, yFrom, yTo) {
      const len = zTo - zFrom;
      const geo = new THREE.PlaneGeometry(len, yTo - yFrom);
      const uv = geo.attributes.uv;
      const u0 = (59.5 - zTo) / 83;
      const v0 = yFrom / H;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * len / 83, v0 + uv.getY(i) * (yTo - yFrom) / H);
      }
      const mesh = new THREE.Mesh(geo, wallDamaskMat);
      mesh.position.set(-28.5 + 0.31, (yFrom + yTo) / 2, (zFrom + zTo) / 2);
      mesh.rotation.y = Math.PI / 2;
      scene.add(mesh);
    }
    westDecoPiece(-23.5, -10.75, 0, H);
    westDecoPiece(-9.25, 59.5, 0, H);
    westDecoPiece(-10.75, -9.25, 2.75, H);

    const eastWallDeco1 = new THREE.Mesh(new THREE.PlaneGeometry(22, H), wallDamaskMat);
    eastWallDeco1.position.set(-23.5 - 0.31, H / 2, -1.5);
    eastWallDeco1.rotation.y = -Math.PI / 2;
    scene.add(eastWallDeco1);

    const eastWallDeco2 = new THREE.Mesh(new THREE.PlaneGeometry(45, H), wallDamaskMat);
    eastWallDeco2.position.set(-23.5 - 0.31, H / 2, 37.0);
    eastWallDeco2.rotation.y = -Math.PI / 2;
    scene.add(eastWallDeco2);

    // 3. Кровавая надпись (кадр 3)
    const bloodMat = new THREE.MeshBasicMaterial({
      map: createBloodyTextTexture(),
      transparent: true,
      opacity: 0.94,
      depthTest: true,
      depthWrite: false
    });
    const bloodMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.25), bloodMat);
    bloodMesh.position.set(-23.5 - 0.32, 2.3, 22.0);
    bloodMesh.rotation.y = -Math.PI / 2;
    scene.add(bloodMesh);

    // 4. Светильники-бра (с оптимизированным освещением)
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x9c7a38, metalness: 0.8, roughness: 0.3 });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfffaea,
      roughness: 0.2,
      emissive: 0xffd99a,
      emissiveIntensity: 0.85
    });

    function createWallSconce(x, y, z, rotY) {
      const sconceGroup = new THREE.Group();

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), brassMat);
      base.rotation.x = Math.PI / 2;
      sconceGroup.add(base);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 6), brassMat);
      arm.position.set(0, -0.05, 0.12);
      arm.rotation.x = Math.PI / 4;
      sconceGroup.add(arm);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 10, 1, true), shadeMat);
      shade.position.set(0, 0.08, 0.2);
      shade.rotation.x = Math.PI;
      sconceGroup.add(shade);

      const DU = window.DetailUtils;
      // Розетка, завиток рожка, хрустальные подвески
      DU.cyl(sconceGroup, 0.15, 0.15, 0.015, brassMat, 0, 0, 0.0, Math.PI / 2, 0, 0, 16);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        DU.sphere(sconceGroup, 0.018, brassMat, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.01, 1, 1, 0.5, 6);
      }
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI * 1.2), brassMat);
      curl.position.set(0, -0.13, 0.08);
      curl.rotation.y = Math.PI / 2;
      sconceGroup.add(curl);
      DU.cyl(sconceGroup, 0.035, 0.02, 0.05, brassMat, 0, -0.01, 0.2, 0, 0, 0, 10);
      const crystal = DU.mat('cor_crystal', { color: 0xfff4e0, emissive: 0xffc070, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2 });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), crystal);
        drop.scale.set(1, 1.8, 1);
        drop.position.set(Math.cos(a) * 0.15, -0.04, 0.2 + Math.sin(a) * 0.15);
        sconceGroup.add(drop);
      }
      DU.merge(sconceGroup);
      sconceGroup.position.set(x, y, z);
      sconceGroup.rotation.y = rotY;
      scene.add(sconceGroup);
    }

    // Размещаем бра вдоль коридора
    const sconceZPositions = [-16, -4, 8, 22.0, 36, 50];
    sconceZPositions.forEach((z) => {
      createWallSconce(-28.5 + 0.31, 2.5, z, Math.PI / 2);
      createWallSconce(-23.5 - 0.31, 2.5, z, -Math.PI / 2);
    });

    // 4 мягких точечных источника света в пролётах (не перегружают WebGL)
    [-10, 12, 22, 45].forEach((lightZ) => {
      const pLight = new THREE.PointLight(0xffdfa8, 1.25, 14);
      pLight.position.set(-26.0, 2.7, lightZ);
      scene.add(pLight);
    });

    // 5. Двери в номера
    function createDoor(x, y, z, rotY, number, isOpen = false) {
      const doorGroup = new THREE.Group();

      const doorMat = new THREE.MeshStandardMaterial({
        map: createDoorTexture(number),
        roughness: 0.7,
        side: isOpen ? THREE.DoubleSide : THREE.FrontSide
      });
      const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), doorMat);
      if (isOpen) {
        // Открытая дверь: полотно распахнуто внутрь комнаты на петле у дальнего края проёма,
        // откосы проёма в стене обшиты деревом.
        const hinge = new THREE.Group();
        hinge.position.set(0.65, 0, -0.9);
        hinge.rotation.y = -1.75;
        doorMesh.position.set(-0.65, 1.3, 0);
        hinge.add(doorMesh);
        doorGroup.add(hinge);

        const jambMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.7 });
        [-0.725, 0.725].forEach((jx) => {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.7, 0.92), jambMat);
          jamb.position.set(jx, 1.35, -0.46);
          doorGroup.add(jamb);
        });
        const jambTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.92), jambMat);
        jambTop.position.set(0, 2.675, -0.46);
        doorGroup.add(jambTop);
      } else {
        doorMesh.position.y = 1.3;
        doorGroup.add(doorMesh);
      }

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x180d08, roughness: 0.6 });
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), frameMat);
      topFrame.position.set(0, 2.65, 0.02);
      doorGroup.add(topFrame);

      const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.65, 0.08), frameMat);
      leftFrame.position.set(-0.7, 1.32, 0.02);
      doorGroup.add(leftFrame);

      const rightFrame = leftFrame.clone();
      rightFrame.position.x = 0.7;
      doorGroup.add(rightFrame);

      const DU = window.DetailUtils;
      const brass = DU.mat('cor_doorBrass', { color: 0xc59f51, metalness: 0.85, roughness: 0.3 });
      DU.box(doorGroup, 1.62, 0.12, 0.12, frameMat, 0, 2.76, 0.04);          // карниз над наличником
      DU.box(doorGroup, 1.7, 0.04, 0.15, frameMat, 0, 2.84, 0.05);
      if (!isOpen) {
        DU.box(doorGroup, 0.06, 0.22, 0.012, brass, -0.53, 1.0, 0.01);       // накладка
        DU.sphere(doorGroup, 0.035, brass, -0.53, 1.04, 0.05, 1, 1, 1, 12);  // ручка
        DU.cyl(doorGroup, 0.008, 0.008, 0.035, brass, -0.53, 1.04, 0.025, Math.PI / 2, 0, 0, 6);
        DU.box(doorGroup, 0.012, 0.025, 0.006, DU.mat('cor_keyhole', { color: 0x050505 }), -0.53, 0.95, 0.018);
        [0.4, 2.2].forEach((hy) => DU.cyl(doorGroup, 0.014, 0.014, 0.12, brass, 0.64, hy, 0.01, 0, 0, 0, 8));
        DU.box(doorGroup, 1.1, 0.2, 0.01, brass, 0, 0.12, 0.008);           // латунная накладка внизу
      }
      DU.box(doorGroup, 0.3, 0.1, 0.012, brass, 0, 2.48, 0.01);              // объёмная номерная табличка
      DU.merge(doorGroup);
      doorGroup.position.set(x, y, z);
      doorGroup.rotation.y = rotY;
      scene.add(doorGroup);
    }

    const doorNumbers = ["101", "102", "103", "104", "105", "106"];
    const doorZ = [-10, 4, 18, 30, 40, 50];
    doorZ.forEach((z, idx) => {
      // Дверь 101 (Z = -10) открыта — за ней комната [17] «Плюшевый АД»
      createDoor(-28.5 + 0.32, 0.05, z, Math.PI / 2, doorNumbers[idx % doorNumbers.length], z === -10);
      if (z > 25) {
        createDoor(-23.5 - 0.32, 0.05, z, -Math.PI / 2, doorNumbers[(idx + 2) % doorNumbers.length]);
      }
    });

    // 5б. Поручень-молдинг, плинтус и потолочный карниз вдоль обеих стен (с разрывами на двери и проходы)
    {
      const DU = window.DetailUtils;
      const mold = new THREE.Group();
      const railMat = DU.mat('cor_rail', { color: 0x2a0d10, roughness: 0.55 });
      const darkMat = DU.mat('cor_base', { color: 0x120506, roughness: 0.6 });
      const runs = (xWall, dir, gaps) => {
        const z0 = -23.4, z1 = 59.4;
        const cuts = gaps.slice().sort((a, b) => a[0] - b[0]);
        let start = z0;
        const segs = [];
        cuts.forEach(([a, b]) => { if (a > start) segs.push([start, a]); start = Math.max(start, b); });
        if (start < z1) segs.push([start, z1]);
        segs.forEach(([a, b]) => {
          const len = b - a, zc = (a + b) / 2;
          DU.box(mold, 0.05, 0.07, len, railMat, xWall + dir * 0.025, 1.5, zc);
          DU.box(mold, 0.03, 0.03, len, railMat, xWall + dir * 0.04, 1.46, zc);
          DU.box(mold, 0.04, 0.16, len, darkMat, xWall + dir * 0.02, 0.13, zc);
        });
        DU.box(mold, 0.12, 0.14, z1 - z0, railMat, xWall + dir * 0.06, H - 0.08, (z0 + z1) / 2);
        DU.box(mold, 0.06, 0.06, z1 - z0, railMat, xWall + dir * 0.1, H - 0.18, (z0 + z1) / 2);
      };
      const doorGap = (z) => [z - 0.8, z + 0.8];
      runs(-28.5 + 0.31, 1, [-10, 4, 18, 30, 40, 50].map(doorGap));
      runs(-23.5 - 0.31, -1, [[-16.6, -12.4], [9.7, 14.3], [19.6, 24.4]].concat([30, 40, 50].map(doorGap)));
      DU.merge(mold);
      scene.add(mold);
    }

    // 6. Кресло-каталка в коридоре, в котором «сидит» полупрозрачная девушка (проекция фото)
    function createWheelchairGirl(x, z, rotY) {
      const DU = window.DetailUtils;
      const group = new THREE.Group();
      const chair = new THREE.Group();
      const chrome = DU.mat('cor_wcChrome', { color: 0x9aa0a6, metalness: 0.85, roughness: 0.35 });
      const rust = DU.mat('cor_wcRust', { color: 0x4a2e1c, metalness: 0.5, roughness: 0.7 });
      const leather = DU.mat('cor_wcLeather', { color: 0x1a1214, roughness: 0.75, side: THREE.DoubleSide });
      const rubber = DU.mat('cor_wcRubber', { color: 0x0a0a0b, roughness: 0.9 });

      // Большие задние колёса: шина, обод для рук, спицы, ступица
      [-1, 1].forEach((sd) => {
        const wx = sd * 0.33;
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 28), rubber);
        tire.position.set(wx, 0.3, -0.12);
        tire.rotation.y = Math.PI / 2;
        chair.add(tire);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.01, 6, 28), chrome);
        rim.position.set(wx + sd * 0.04, 0.3, -0.12);
        rim.rotation.y = Math.PI / 2;
        chair.add(rim);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI;
          DU.cyl(chair, 0.003, 0.003, 0.56, k % 4 ? chrome : rust, wx, 0.3, -0.12, a, 0, 0, 4);
        }
        DU.cyl(chair, 0.03, 0.03, 0.06, chrome, wx, 0.3, -0.12, 0, 0, Math.PI / 2, 10);
        // Рама: боковая труба, подлокотник, ручка для толкания
        DU.cyl(chair, 0.012, 0.012, 0.5, chrome, sd * 0.24, 0.48, 0.0, Math.PI / 2, 0, 0, 8);
        DU.cyl(chair, 0.012, 0.012, 0.5, chrome, sd * 0.24, 0.24, 0.05, 1.3, 0, 0, 8);
        DU.cyl(chair, 0.012, 0.012, 0.95, chrome, sd * 0.24, 0.58, -0.24, 0.12, 0, 0, 8);
        DU.box(chair, 0.05, 0.03, 0.34, leather, sd * 0.24, 0.68, -0.02);
        DU.cyl(chair, 0.012, 0.012, 0.22, chrome, sd * 0.24, 0.57, 0.13, 0, 0, 0, 6);
        DU.cyl(chair, 0.016, 0.016, 0.12, rubber, sd * 0.24, 1.05, -0.33, Math.PI / 2, 0, 0, 8);
        // Передняя самоориентирующаяся колёсико и подножка
        DU.cyl(chair, 0.01, 0.01, 0.16, chrome, sd * 0.22, 0.12, 0.26, 0, 0, 0, 6);
        DU.cyl(chair, 0.06, 0.06, 0.03, rubber, sd * 0.22, 0.06, 0.29, 0, 0, Math.PI / 2, 12);
        DU.cyl(chair, 0.01, 0.01, 0.3, chrome, sd * 0.16, 0.24, 0.32, 0.5, 0, 0, 6);
        DU.box(chair, 0.13, 0.012, 0.1, rust, sd * 0.13, 0.1, 0.42, 0.2, 0, 0);
      });
      // Провисшее сиденье и спинка
      const seat = DU.pleatedCloth(0.46, 0.44, 2, 0.008, leather, 12, 0.03);
      seat.rotation.x = -Math.PI / 2;
      seat.position.set(0, 0.47, 0.0);
      chair.add(seat);
      const back = DU.pleatedCloth(0.46, 0.42, 2, 0.008, leather, 12, 0.02);
      back.position.set(0, 0.78, -0.24);
      back.rotation.x = -0.12;
      chair.add(back);
      DU.cyl(chair, 0.01, 0.01, 0.48, chrome, 0, 0.47, 0.22, 0, 0, Math.PI / 2, 6);
      DU.merge(chair);
      group.add(chair);

      // Призрак-голограмма: обесцвеченная фигура девушки из снимка, холодное свечение, полосы развёртки,
      // растворяющиеся края; рядом розоватое «эхо» со сдвигом и поднимающиеся частицы
      const ghostCv = document.createElement('canvas');
      ghostCv.width = 256; ghostCv.height = 264;
      const ghostTex = new THREE.CanvasTexture(ghostCv);
      const ghostMat = new THREE.MeshBasicMaterial({
        map: ghostTex, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false
      });
      ghostMat.color.setRGB(1.5, 1.9, 2.4);
      const echoMat = ghostMat.clone();
      echoMat.color.setRGB(1.0, 0.35, 0.55);
      const img = new Image();
      img.onload = () => {
        const c = ghostCv.getContext('2d');
        // Кадр 1920x1080: девушка примерно x 300..1100, y 260..1080
        c.drawImage(img, 300, 260, 800, 820, 0, 0, 256, 264);
        const d = c.getImageData(0, 0, 256, 264);
        const px = d.data;
        for (let y = 0; y < 264; y++) {
          for (let x = 0; x < 256; x++) {
            const k = (y * 256 + x) * 4;
            let v = (px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11) / 255;
            v = Math.pow(Math.max(0, (v - 0.12) / 0.88), 1.3);                    // контраст, фон уходит в чёрное
            // маска-силуэт: голова и плечи, края растворяются
            const hx = (x - 128) / 70, hy = (y - 105) / 95;
            const sx = (x - 128) / 125, sy = (y - 250) / 120;
            const m = Math.max(0, 1 - Math.sqrt(hx * hx + hy * hy)) * 1.6 + Math.max(0, 1 - Math.sqrt(sx * sx + sy * sy)) * 1.2;
            const mask = Math.min(1, m) * (y % 3 === 0 ? 0.45 : 1);              // полосы развёртки
            const out = Math.min(255, v * mask * 255);
            px[k] = px[k + 1] = px[k + 2] = out;
            px[k + 3] = 255;
          }
        }
        c.putImageData(d, 0, 0);
        ghostTex.needsUpdate = true;
        ghostMat.opacity = 0.9;
        echoMat.opacity = 0.25;
        shadeMat.opacity = 0.65;
      };
      img.src = 'bezdna_ghost.png';   // копия «бездна2-4.mp4_snapshot_00.20.754.png» с латинским именем — для GitHub Pages
      // Тёмная подложка по силуэту — призрак светится и на ярко освещённом ковре
      const shadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: ghostTex, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.87), shadeMat);
      shade.position.set(0, 0.9, -0.12);
      group.add(shade);
      const ghost = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.83), ghostMat);
      ghost.position.set(0, 0.9, -0.08);
      group.add(ghost);
      const echo = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.83), echoMat);
      echo.position.set(0.025, 0.9, -0.1);
      group.add(echo);
      // Призрачные частицы, медленно поднимающиеся от кресла
      const pc = 36, pp = new Float32Array(pc * 3);
      for (let k = 0; k < pc; k++) { pp[k * 3] = (Math.random() - 0.5) * 0.7; pp[k * 3 + 1] = 0.3 + Math.random() * 1.2; pp[k * 3 + 2] = (Math.random() - 0.5) * 0.4; }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      const motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xa8d8ff, size: 0.014, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
      group.add(motes);
      wheelchairGhost = { ghost, echo, ghostMat, echoMat, motes };

      group.position.set(x, 0.05, z);
      group.rotation.y = rotY;
      scene.add(group);
      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(x - 0.45, 0, z - 0.5), new THREE.Vector3(x + 0.45, 1.2, z + 0.5)));
      }
      return group;
    }

    // Стоит лицом к тем, кто идёт по коридору с севера
    createWheelchairGirl(-26.0, -6.0, 0);
  }

  // ------------------------------------------------------------------------------------------
  // СКРИМЕР: после пробуждения (порог 80% воспоминаний) у поворота из красного коридора [1]
  // в тёмный коридор [2] гаснет свет и идёт видео vid/scary-moment.mp4 (мы оборачиваемся — на нас смотрит она).
  // Срабатывает ровно один раз: отметка сохраняется вместе с прогрессом воспоминаний.
  // ------------------------------------------------------------------------------------------
  const SCARE_VIDEO = 'vid/scary-moment.mp4';
  const SCARE_FLAG = 'corridor_scare';
  const SCARE_ZONE = { minX: -28.5, maxX: -23.5, minZ: 10.0, maxZ: 14.0 };   // проём в коридор [2] — стена x=-23.5, z 9.75..14.25
  let scareVideo = null;

  function updateScare() {
    const mm = window.MemoryManager;
    if (!mm || !mm.playVideoScene || !mm.isAwakened() || mm.getFlag(SCARE_FLAG) || mm.isCutscene()) return;
    const g = window.__game;
    if (!g || !g.controls.isLocked) return;
    if (window.MetroStation && window.MetroStation.isActive && window.MetroStation.isActive()) return;
    const p = g.camera.position;
    if (!scareVideo) return;
    if (scareVideo.preload !== 'auto') { scareVideo.preload = 'auto'; scareVideo.load(); }   // догружаем, как только порог достигнут
    if (p.y > 3 || p.x < SCARE_ZONE.minX || p.x > SCARE_ZONE.maxX || p.z < SCARE_ZONE.minZ || p.z > SCARE_ZONE.maxZ) return;
    if (scareVideo.readyState < 3 && !scareVideo.__waited) {            // дадим видео догрузиться, но не дольше 4 с
      scareVideo.__waited = performance.now();
    }
    if (scareVideo.readyState < 3 && performance.now() - scareVideo.__waited < 4000) return;
    if (mm.playVideoScene({ video: scareVideo, dimMs: 1100, relightMs: 2600, flicker: true })) mm.setFlag(SCARE_FLAG);
  }

  function update(delta, time) {
    updateScare();
    const w = wheelchairGhost;
    if (!w || !w.ghostMat.opacity) return;
    // Мерцание и «срывы» сигнала: короткий сдвиг кадра, провал яркости, лёгкое парение
    const glitch = Math.random() > 0.97;
    w.ghostMat.opacity = glitch ? 0.35 : 0.8 + Math.sin(time * 0.003) * 0.1;
    w.echoMat.opacity = glitch ? 0.5 : 0.2;
    w.ghost.position.x = glitch ? (Math.random() - 0.5) * 0.06 : 0;
    w.echo.position.x = 0.025 + (glitch ? 0.05 : Math.sin(time * 0.002) * 0.01);
    w.ghost.position.y = 0.9 + Math.sin(time * 0.0011) * 0.012;
    w.ghost.scale.y = glitch ? 1.0 + (Math.random() - 0.5) * 0.08 : 1.0;
    const p = w.motes.geometry.attributes.position.array;
    for (let k = 0; k < p.length; k += 3) {
      p[k + 1] += delta * 0.12;
      p[k] += Math.sin(time * 0.001 + k) * 0.0008;
      if (p[k + 1] > 1.6) p[k + 1] = 0.3;
    }
    w.motes.geometry.attributes.position.needsUpdate = true;
  }

  return { init, update };
})();