/**
 * Финальная локация: подземная станция метро «Сигнала нет» (архитектура в стиле «Маяковской»).
 * Попадаем сюда через горящий портал готической галереи (после 80% воспоминаний).
 * - Центральный зал со сводом и куполами-мозаиками, колонны в рифлёной стали и розовом мраморе, стальные арки.
 * - Мрачные бронзовые статуи на постаментах; жуткие манекены — когда игрок отворачивается, они подбираются ближе.
 * - На южном пути — синий ретро-поезд из трёх вагонов, у среднего вагона открыты двери.
 * - В вагоне [E] — двери закрываются, начинается финальная сцена (видео final.mp4), затем экран «Конец».
 * Станция строится при первом входе, далеко от основной карты; основной мир на это время скрывается.
 */
window.MetroStation = (function () {
  const O = new THREE.Vector3(0, 0, -400);   // начало координат станции
  const L = 64;                               // длина станции по X
  const HALL_W = 4;                           // полуширина центрального зала
  const PLAT_EDGE = 8.6;                      // край платформы (|z|)
  const TRACK_W = 12.4;                       // стена за путями (|z|)
  const HALL_H = 5.2;
  const SIDE_H = 4.3;
  const TRAIN_Z = 10.4;
  const CAR_LEN = 19, CAR_W = 2.7, CAR_H = 3.0;
  const DOOR_X = [-7.0, -2.4, 2.4, 7.0];      // двери вагона относительно его центра
  const DOOR_W = 1.3;

  let scene = null, camera = null, keepList = [];
  let root = null;
  let built = false, active = false;
  let uiState = null;            // null | 'final' | 'end'
  let hiddenWorld = [];
  const lights = [];
  let doorLeaves = [];           // { mesh, openX, closedX }
  let doorsClosing = false, doorsT = 1;
  let prompt = null, overlay = null, titleEl = null, finalBox = null, finalVideo = null;
  let inCar = false;
  let finalStarted = false;

  const DU = () => window.DetailUtils;
  const M = (grp) => { grp.userData.noCull = true; DU().merge(grp); return grp; };

  // ---------------------------------------------------------------------------
  // Текстуры
  // ---------------------------------------------------------------------------
  function tex(w, h, draw, rx = 1, ry = 1) { return DU().canvasTex(w, h, draw, rx, ry); }

  function marbleFloorTex() {
    return tex(512, 512, (c) => {
      c.fillStyle = '#2a2a2e'; c.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) {
        const v = 52 + Math.random() * 14;
        c.fillStyle = `rgb(${v},${v},${v + 4})`; c.fillRect(x + 2, y + 2, 124, 124);
      }
      // Розовые ромбы-вставки на стыках плит
      c.fillStyle = '#6a3440';
      for (let y = 0; y <= 512; y += 128) for (let x = 0; x <= 512; x += 128) {
        c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 18, y); c.lineTo(x, y + 18); c.lineTo(x - 18, y); c.fill();
      }
      c.strokeStyle = 'rgba(200,200,210,0.08)';
      for (let i = 0; i < 90; i++) { c.beginPath(); c.moveTo(Math.random() * 512, Math.random() * 512); c.bezierCurveTo(Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512, Math.random() * 512); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 2500; i++) c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }, 16, 4);
  }

  function wallMarbleTex() {
    return tex(256, 256, (c) => {
      c.fillStyle = '#4a4a4c'; c.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < 256; x += 128) {
        const v = 66 + Math.random() * 16;
        c.fillStyle = `rgb(${v},${v - 2},${v - 4})`; c.fillRect(x + 1, y + 1, 126, 62);
      }
      c.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(Math.random() * 256, Math.random() * 256); c.lineTo(Math.random() * 256, Math.random() * 256); c.stroke(); }
      const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(20,10,0,0.15)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    }, 24, 2);
  }

  function mosaicTex(seed) {
    return tex(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 10, 128, 128, 128);
      g.addColorStop(0, '#2a3550'); g.addColorStop(0.7, '#141a2a'); g.addColorStop(1, '#0a0c14');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
      // Смальта
      for (let i = 0; i < 1800; i++) {
        const v = Math.random();
        c.fillStyle = v > 0.97 ? 'rgba(255,220,160,0.7)' : `rgba(${30 + v * 40},${40 + v * 40},${70 + v * 50},0.5)`;
        c.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
      }
      // Силуэты: падающие лепестки / птицы / девушка в небе (мрачная «мозаика неба»)
      c.fillStyle = 'rgba(140,40,60,0.75)';
      for (let k = 0; k < 6; k++) {
        const a = (seed * 1.7 + k) * 1.1, r = 40 + (k * 13) % 60;
        c.beginPath(); c.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 9, 4, a, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = 'rgba(10,8,12,0.85)';
      c.beginPath(); c.arc(128, 104, 10, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(118, 112); c.lineTo(138, 112); c.lineTo(150, 170); c.lineTo(106, 170); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(200,170,110,0.6)'; c.lineWidth = 4;
      c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2); c.stroke();
    });
  }

  function trainSideTex() {
    // Бок вагона: тёмно-синий низ, голубая полоса окон, двери с резиновыми уплотнителями
    return tex(1024, 160, (c) => {
      c.fillStyle = '#1f3f7a'; c.fillRect(0, 0, 1024, 160);
      c.fillStyle = '#5b86c8'; c.fillRect(0, 44, 1024, 52);
      c.fillStyle = '#c9ced4'; c.fillRect(0, 40, 1024, 4); c.fillRect(0, 96, 1024, 4);
      const px = (lx) => (lx / CAR_LEN + 0.5) * 1024;
      // Окна между дверями
      [[-9.0, -7.9], [-6.1, -3.2], [-1.6, 1.6], [3.2, 6.1], [7.9, 9.0]].forEach(([a, b]) => {
        c.fillStyle = '#0b0f18'; c.fillRect(px(a) + 4, 48, px(b) - px(a) - 8, 44);
        c.fillStyle = 'rgba(160,190,230,0.15)'; c.fillRect(px(a) + 6, 50, (px(b) - px(a)) * 0.3, 40);
      });
      DOOR_X.forEach((dx) => {
        const a = px(dx - DOOR_W / 2), b = px(dx + DOOR_W / 2);
        c.fillStyle = '#1a3670'; c.fillRect(a, 10, b - a, 145);
        c.fillStyle = '#0b0f18'; c.fillRect(a + 6, 30, (b - a) / 2 - 9, 50); c.fillRect((a + b) / 2 + 3, 30, (b - a) / 2 - 9, 50);
        c.fillStyle = '#050505'; c.fillRect((a + b) / 2 - 1, 10, 2, 145); c.fillRect(a, 10, 2, 145); c.fillRect(b - 2, 10, 2, 145);
      });
      c.fillStyle = '#d93a3a'; c.font = 'bold 22px Arial'; c.fillText('М', px(-4.6), 130); c.fillText('М', px(4.6), 130);
      c.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 2000; i++) c.fillRect(Math.random() * 1024, Math.random() * 160, 2, 2);
    });
  }

  // ---------------------------------------------------------------------------
  // Постройка станции
  // ---------------------------------------------------------------------------
  function collider(minX, minZ, maxX, maxZ, h = 3.0, minY = 0) {
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(O.x + minX, minY, O.z + minZ), new THREE.Vector3(O.x + maxX, h, O.z + maxZ)));
  }

  function buildShell(g) {
    const D = DU();
    const floorMat = new THREE.MeshStandardMaterial({ map: marbleFloorTex(), roughness: 0.35, metalness: 0.1 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wallMarbleTex(), roughness: 0.6 });
    const darkMat = D.mat('mt_dark', { color: 0x0c0c0e, roughness: 0.9 });
    const ceilMat = D.mat('mt_ceil', { color: 0x2a2826, roughness: 0.85 });
    const steel = D.mat('mt_steel', { color: 0xb8bec6, metalness: 0.9, roughness: 0.28 });
    const rhodonite = D.mat('mt_rhodonite', { color: 0x8a4a58, roughness: 0.35, metalness: 0.05 });
    const ballast = D.mat('mt_ballast', { color: 0x1a1816, roughness: 1.0 });
    const rail = D.mat('mt_rail', { color: 0x6a6e74, metalness: 0.85, roughness: 0.35 });
    const sleeper = D.mat('mt_sleeper', { color: 0x2a1e16, roughness: 0.9 });
    const edgeMat = D.mat('mt_edge', { color: 0x8a8a7a, roughness: 0.6 });

    // Пол зала и платформ (единый уровень)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, PLAT_EDGE * 2), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.0, 0);
    g.add(floor);
    // Края платформ, торцы и путевые ямы
    [-1, 1].forEach((s) => {
      D.box(g, L, 0.06, 0.3, edgeMat, 0, -0.03, s * (PLAT_EDGE - 0.15));
      D.box(g, L, 1.25, 0.1, darkMat, 0, -0.62, s * PLAT_EDGE);
      D.box(g, L, 0.1, TRACK_W - PLAT_EDGE, ballast, 0, -1.25, s * (PLAT_EDGE + TRACK_W) / 2);
      // Рельсы, шпалы, контактный рельс
      [-0.76, 0.76].forEach((rz) => D.box(g, L, 0.14, 0.07, rail, 0, -1.12, s * TRAIN_Z + rz));
      for (let x = -L / 2 + 0.3; x < L / 2; x += 0.75) D.box(g, 0.22, 0.12, 2.3, sleeper, x, -1.18, s * TRAIN_Z);
      D.box(g, L, 0.1, 0.1, rail, 0, -0.9, s * (TRAIN_Z + 1.5));
      // Стена за путями — мрамор с цоколем и стальной полосой
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(L, 7.1), wallMat);
      wall.position.set(0, 2.25, s * TRACK_W);
      D.box(g, L, 1.0, 0.3, ceilMat, 0, 5.3, s * HALL_W);   // балка над колоннадой
      wall.rotation.y = s > 0 ? Math.PI : 0;
      g.add(wall);
      D.box(g, L, 0.08, 0.06, steel, 0, 2.6, s * (TRACK_W - 0.03));
      D.box(g, L, 0.5, 0.1, darkMat, 0, -1.05, s * (TRACK_W - 0.05));
      // Название станции на стене за путями (металлические буквы)
      for (let k = -1; k <= 1; k += 2) {
        const nameTex = tex(1024, 128, (c) => {
          c.clearRect(0, 0, 1024, 128);
          c.fillStyle = '#c9b48a'; c.font = 'bold 84px "Times New Roman", serif'; c.textAlign = 'center';
          c.fillText('СИГНАЛА НЕТ', 512, 96);
        });
        const name = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), new THREE.MeshStandardMaterial({ map: nameTex, transparent: true, metalness: 0.7, roughness: 0.35 }));
        name.position.set(k * 14, 1.9, s * (TRACK_W - 0.06));
        name.rotation.y = s > 0 ? Math.PI : 0;
        g.add(name);
      }
      // Своды над платформами
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, L, 18, 1, true, 0, Math.PI), ceilMat);
      vault.rotation.set(0, 0, Math.PI / 2);
      vault.scale.set(0.35, 1, 1);
      vault.material.side = THREE.DoubleSide;
      vault.position.set(0, SIDE_H, s * (HALL_W + TRACK_W) / 2);
      g.add(vault);
      D.box(g, L, 0.2, TRACK_W - HALL_W, ceilMat, 0, SIDE_H + 1.45, s * (HALL_W + TRACK_W) / 2);
    });
    // Свод центрального зала
    const hallVault = new THREE.Mesh(new THREE.CylinderGeometry(HALL_W, HALL_W, L, 24, 1, true, 0, Math.PI), ceilMat);
    hallVault.material.side = THREE.DoubleSide;
    hallVault.rotation.set(0, 0, Math.PI / 2);
    hallVault.scale.set(0.42, 1, 1);
    hallVault.position.set(0, HALL_H - 1.4, 0);
    g.add(hallVault);
    // Торцевые стены
    [-1, 1].forEach((s) => {
      const end = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W * 2, HALL_H + 2.5), wallMat);
      end.position.set(s * L / 2, (HALL_H - 2.5) / 2 + 0.6, 0);
      end.rotation.y = -s * Math.PI / 2;
      g.add(end);
    });
    // Западный торец: заложенный проход к эскалаторам (решётка) — выхода нет
    const exitArch = new THREE.Shape();
    exitArch.moveTo(-2, 0); exitArch.lineTo(2, 0); exitArch.lineTo(2, 2.8); exitArch.absarc(0, 2.8, 2, 0, Math.PI, false); exitArch.closePath();
    const archMesh = new THREE.Mesh(new THREE.ShapeGeometry(exitArch, 16), darkMat);
    archMesh.rotation.y = Math.PI / 2;
    archMesh.position.set(-L / 2 + 0.02, 0, 0);
    g.add(archMesh);
    for (let k = -9; k <= 9; k++) D.box(g, 0.04, 4.6, 0.04, D.mat('mt_grille', { color: 0x1a1a1c, metalness: 0.7, roughness: 0.5 }), -L / 2 + 0.12, 2.3, k * 0.22);
    for (let y = 0.5; y < 4.6; y += 0.6) D.box(g, 0.05, 0.04, 4, D.mat('mt_grille', { color: 0x1a1a1c, metalness: 0.7, roughness: 0.5 }), -L / 2 + 0.14, y, 0);
    const noExit = tex(512, 96, (c) => { c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, 512, 96); c.fillStyle = '#8a1a1a'; c.font = 'bold 56px Arial'; c.textAlign = 'center'; c.fillText('ВЫХОДА НЕТ', 256, 70); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: noExit, toneMapped: false }));
    sign.rotation.y = Math.PI / 2;
    sign.position.set(-L / 2 + 0.2, 5.1, 0);
    g.add(sign);

    // Колонны и арки (рифлёная сталь + розовый мрамор), купола-мозаики
    const ribGeoCount = 10;
    for (let k = 0; k < 10; k++) {
      const x = -27 + k * 6;
      [-1, 1].forEach((s) => {
        const z = s * HALL_W;
        D.box(g, 0.8, 0.3, 0.8, rhodonite, x, 0.15, z);
        D.box(g, 0.66, 0.12, 0.66, steel, x, 0.36, z);
        D.cyl(g, 0.22, 0.22, 3.0, rhodonite, x, 1.92, z, 0, 0, 0, 12);
        for (let r = 0; r < ribGeoCount; r++) {
          const a = (r / ribGeoCount) * Math.PI * 2;
          D.box(g, 0.05, 3.0, 0.05, steel, x + Math.cos(a) * 0.23, 1.92, z + Math.sin(a) * 0.23);
        }
        D.box(g, 0.7, 0.18, 0.7, steel, x, 3.5, z);
        D.box(g, 0.9, 0.12, 0.9, rhodonite, x, 3.65, z);
      });
      // Стальные арки вдоль колоннад и поперёк зала
      if (k < 9) {
        [-1, 1].forEach((s) => {
          const arc = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.12, 6, 20, Math.PI), steel);
          arc.position.set(x + 3, 3.7, s * HALL_W);
          arc.scale.set(1, 0.42, 1);
          g.add(arc);
        });
        // Купол с мозаикой и кольцом-светильником
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: mosaicTex(k), roughness: 0.5, side: THREE.BackSide, emissive: 0x1a1a2a, emissiveIntensity: 0.6 }));
        dome.position.set(x + 3, 4.62, 0);
        dome.scale.set(1, 0.45, 1);
        g.add(dome);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 6, 28), steel);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x + 3, 4.61, 0);
        g.add(ring);
        for (let b = 0; b < 12; b++) {
          const a = (b / 12) * Math.PI * 2;
          D.sphere(g, 0.05, D.basic('mt_bulb', { color: 0xffd9a0, toneMapped: false }), x + 3 + Math.cos(a) * 1.4, 4.55, Math.sin(a) * 1.4, 1, 1, 1, 6);
        }
      }
      collider(x - 0.45, -HALL_W - 0.45, x + 0.45, -HALL_W + 0.45);
      collider(x - 0.45, HALL_W - 0.45, x + 0.45, HALL_W + 0.45);
    }
    // Скамьи в центре зала (дерево + сталь)
    [-21, -9, 9, 21].forEach((bx) => {
      D.box(g, 2.4, 0.06, 0.5, D.mat('mt_benchWood', { color: 0x4a2c18, roughness: 0.55 }), bx, 0.46, 0);
      D.box(g, 2.4, 0.5, 0.05, D.mat('mt_benchWood', { color: 0x4a2c18, roughness: 0.55 }), bx, 0.78, -0.24);
      [-1.0, 1.0].forEach((lx) => D.box(g, 0.06, 0.46, 0.5, steel, bx + lx, 0.23, 0));
      collider(bx - 1.25, -0.3, bx + 1.25, 0.3, 0.8);
    });
    // Внешние коллайдеры: торцы, края платформ (у поезда — с проёмами под двери среднего вагона)
    collider(-L / 2 - 1, -TRACK_W, -L / 2 + 0.25, TRACK_W, 6);
    collider(L / 2 - 0.25, -TRACK_W, L / 2 + 1, TRACK_W, 6);
    collider(-L / 2, -PLAT_EDGE - 0.6, L / 2, -PLAT_EDGE + 0.05, 3);
    const gaps = DOOR_X.map((dx) => [dx - DOOR_W / 2 + 0.05, dx + DOOR_W / 2 - 0.05]);
    let x0 = -L / 2;
    gaps.forEach(([a, b]) => { collider(x0, PLAT_EDGE - 0.05, a, PLAT_EDGE + 0.6, 3); x0 = b; });
    collider(x0, PLAT_EDGE - 0.05, L / 2, PLAT_EDGE + 0.6, 3);
    M(g);
  }

  function buildStatue(g, x, z, rotY, pose) {
    const D = DU();
    const bronze = D.mat('mt_bronze', { color: 0x2a2018, metalness: 0.75, roughness: 0.45 });
    const granite = D.mat('mt_granite', { color: 0x161618, roughness: 0.55 });
    const st = new THREE.Group();
    D.box(st, 1.2, 0.3, 1.2, granite, 0, 0.15, 0);
    D.box(st, 1.0, 1.1, 1.0, granite, 0, 0.85, 0);
    D.box(st, 1.15, 0.12, 1.15, granite, 0, 1.46, 0);
    const plaque = tex(256, 64, (c) => { c.fillStyle = '#3a2a14'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#c9a86a'; c.font = 'bold 22px "Times New Roman"'; c.textAlign = 'center'; c.fillText(['ПАМЯТЬ', 'ВИНА', 'ТИШИНА', 'ПОТЕРЯ'][pose], 128, 42); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshStandardMaterial({ map: plaque, metalness: 0.6, roughness: 0.4 }));
    pl.position.set(0, 0.95, 0.505);
    st.add(pl);
    const top = 1.52;
    if (pose === 0 || pose === 2) {
      // Фигура в балахоне, склонившая голову; руки закрывают лицо (0) или скрещены (2)
      const robe = D.lathe([[0, 0], [0.42, 0], [0.38, 0.2], [0.3, 0.7], [0.24, 1.1], [0.22, 1.3], [0.12, 1.42], [0, 1.44]], bronze, 16);
      robe.position.y = top;
      st.add(robe);
      D.sphere(st, 0.15, bronze, 0, top + 1.5, 0.08, 1, 1.15, 1, 12);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), bronze);
      hood.position.set(0, top + 1.55, 0.03);
      hood.rotation.x = 0.5;
      st.add(hood);
      [-1, 1].forEach((sd) => {
        if (pose === 0) {
          D.cyl(st, 0.05, 0.045, 0.45, bronze, sd * 0.16, top + 1.2, 0.22, -1.0, 0, sd * 0.35, 8);
          D.sphere(st, 0.06, bronze, sd * 0.06, top + 1.45, 0.24, 1, 1.3, 0.6, 8);
        } else {
          D.cyl(st, 0.05, 0.045, 0.5, bronze, sd * 0.05, top + 1.05, 0.22, 0, 0, sd * 1.35, 8);
        }
      });
    } else {
      // Коленопреклонённая фигура (1) / сидящая, обхватив колени (3)
      const body = D.lathe([[0, 0], [0.3, 0], [0.32, 0.25], [0.22, 0.7], [0.16, 0.85], [0, 0.88]], bronze, 14);
      body.position.set(0, top + 0.35, pose === 1 ? 0 : -0.1);
      body.rotation.x = pose === 1 ? 0.35 : 0.15;
      st.add(body);
      D.sphere(st, 0.14, bronze, 0, top + 1.32, pose === 1 ? 0.32 : 0.05, 1, 1.15, 1, 12);
      [-1, 1].forEach((sd) => {
        D.cyl(st, 0.08, 0.07, 0.5, bronze, sd * 0.15, top + 0.2, 0.25, Math.PI / 2, 0, 0, 8);
        D.cyl(st, 0.07, 0.06, 0.45, bronze, sd * 0.15, top + 0.07, -0.05, 0, 0, 0, 8);
        D.cyl(st, 0.045, 0.04, 0.5, bronze, sd * 0.2, top + 0.75, 0.25, -0.8, 0, sd * 0.2, 8);
      });
    }
    M(st);
    st.position.set(x, 0, z);
    st.rotation.y = rotY;
    g.add(st);
    collider(x - 0.65, z - 0.65, x + 0.65, z + 0.65, 3);
  }

  // Манекены — общий модуль mannequins.js; у станции свои границы (платформы и зал)
  const metroMannequins = [];
  function buildMannequin(g, x, z, rotY, variant) {
    metroMannequins.push(window.Mannequins.spawn(g, x, z, rotY, variant, {
      ox: O.x, oz: O.z,
      bounds: { minX: -L / 2 + 1, maxX: L / 2 - 1, minZ: -(PLAT_EDGE - 0.45), maxZ: PLAT_EDGE - 0.45 },
      isActive: () => active && !finalStarted
    }));
  }

  function buildCar(g, cx, openDoors, cabSide) {
    const D = DU();
    const car = new THREE.Group();
    const blue = D.mat('mt_trainBlue', { color: 0x1f3f7a, roughness: 0.4, metalness: 0.3 });
    const roof = D.mat('mt_trainRoof', { color: 0x4a4e56, roughness: 0.6, metalness: 0.3 });
    const under = D.mat('mt_under', { color: 0x0e0e10, roughness: 0.8 });
    const chrome = D.mat('mt_chrome', { color: 0xd0d6dc, metalness: 0.95, roughness: 0.2 });
    const sideMat = new THREE.MeshStandardMaterial({ map: trainSideTex(), roughness: 0.4, metalness: 0.25 });
    const glass = D.mat('mt_glass', { color: 0x0b0f18, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55 });
    const hw = CAR_W / 2;

    // Ходовая часть: тележки, колёса, ящики оборудования
    [-6.5, 6.5].forEach((bx) => {
      D.box(car, 2.6, 0.5, 2.2, under, bx, -0.75, 0);
      [-0.9, 0.9].forEach((wx) => [-0.76, 0.76].forEach((wz) => D.cyl(car, 0.38, 0.38, 0.12, under, bx + wx, -0.82, wz, Math.PI / 2, 0, 0, 14)));
    });
    for (let k = -2; k <= 2; k++) D.box(car, 1.4, 0.5, 2.0, under, k * 2.2, -0.45, 0);
    // Крыша с плавными скатами и вентиляцией
    const roofMesh = new THREE.Mesh(new THREE.CylinderGeometry(hw + 0.05, hw + 0.05, CAR_LEN, 16, 1, false, 0, Math.PI), roof);
    roofMesh.rotation.set(0, 0, Math.PI / 2);
    roofMesh.scale.set(0.25, 1, 1);
    roofMesh.position.y = CAR_H;
    car.add(roofMesh);
    for (let k = -3; k <= 3; k++) D.box(car, 0.6, 0.12, 0.5, roof, k * 2.6, CAR_H + 0.3, 0);

    if (!openDoors) {
      // Закрытый вагон: корпус + текстура бортов
      D.box(car, CAR_LEN, CAR_H, CAR_W - 0.02, blue, 0, CAR_H / 2, 0);
      [-1, 1].forEach((s) => {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(CAR_LEN, CAR_H), sideMat);
        side.position.set(0, CAR_H / 2, s * hw);
        side.rotation.y = s > 0 ? 0 : Math.PI;
        car.add(side);
      });
    } else {
      // Средний вагон: полые стены с проёмами окон и открытыми дверями (со стороны платформы — -Z)
      const inner = D.mat('mt_interior', { color: 0xb8b29a, roughness: 0.7 });
      const floorMat = D.mat('mt_lino', { color: 0x4a3426, roughness: 0.8 });
      const seatMat = D.mat('mt_seat', { color: 0x6a2a1e, roughness: 0.65 });
      D.box(car, CAR_LEN, 0.08, CAR_W, floorMat, 0, -0.04, 0);
      D.box(car, CAR_LEN, 0.05, CAR_W, inner, 0, CAR_H - 0.05, 0);
      [-1, 1].forEach((s) => {
        const z = s * (hw - 0.04);
        // Сегменты стены между проёмами дверей
        const doorEdges = s < 0 ? DOOR_X.map((dx) => [dx - DOOR_W / 2, dx + DOOR_W / 2]) : DOOR_X.map((dx) => [dx - DOOR_W / 2, dx + DOOR_W / 2]);
        let x0 = -CAR_LEN / 2;
        const segs = [];
        doorEdges.forEach(([a, b]) => { segs.push([x0, a]); x0 = b; });
        segs.push([x0, CAR_LEN / 2]);
        segs.forEach(([a, b]) => {
          const len = b - a, mx = (a + b) / 2;
          D.box(car, len, 0.95, 0.08, blue, mx, 0.47, z);                 // низ
          D.box(car, len, 0.95, 0.08, blue, mx, CAR_H - 0.47, z);         // над окнами
          D.box(car, 0.12, 1.1, 0.08, blue, a + 0.06, 1.5, z);
          D.box(car, 0.12, 1.1, 0.08, blue, b - 0.06, 1.5, z);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.24, 1.1), glass);
          pane.position.set(mx, 1.5, z);
          pane.rotation.y = s > 0 ? 0 : Math.PI;
          car.add(pane);
          D.box(car, len, 0.04, 0.1, chrome, mx, 0.95, z + s * 0.01);
          D.box(car, len, 0.04, 0.1, chrome, mx, 2.05, z + s * 0.01);
          // Внутренняя обшивка
          D.box(car, len, 0.95, 0.02, inner, mx, 0.47, z - s * 0.05);
          D.box(car, len, 0.95, 0.02, inner, mx, CAR_H - 0.47, z - s * 0.05);
          // Диван вдоль стены между дверями
          if (len > 1.0) {
            D.box(car, len - 0.3, 0.12, 0.48, seatMat, mx, 0.46, z - s * 0.3);
            D.box(car, len - 0.3, 0.42, 0.08, seatMat, mx, 0.75, z - s * 0.06);
            D.box(car, len - 0.3, 0.3, 0.4, under, mx, 0.2, z - s * 0.3);
            for (let k = 0; k < Math.floor(len / 0.5); k++) D.box(car, 0.01, 0.13, 0.48, D.mat('mt_seatSeam', { color: 0x3a120c, roughness: 0.7 }), a + 0.15 + k * 0.5, 0.465, z - s * 0.3);
            // Вертикальные поручни у торцов дивана
            [a + 0.18, b - 0.18].forEach((px) => D.cyl(car, 0.018, 0.018, CAR_H - 0.5, chrome, px, (CAR_H - 0.5) / 2 + 0.5, z - s * 0.58, 0, 0, 0, 8));
          }
        });
        // Двери: с платформенной стороны — раздвинуты (анимируются при закрытии), с другой — закрыты
        DOOR_X.forEach((dx) => {
          [-1, 1].forEach((half) => {
            const leaf = new THREE.Group();
            D.box(leaf, DOOR_W / 2, CAR_H - 0.15, 0.06, blue, 0, (CAR_H - 0.15) / 2, 0);
            const win = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W / 2 - 0.16, 0.9), glass);
            win.position.set(0, 1.6, s * 0.035);
            win.rotation.y = s > 0 ? 0 : Math.PI;
            leaf.add(win);
            D.box(leaf, 0.03, CAR_H - 0.15, 0.08, D.mat('mt_rubber', { color: 0x050505, roughness: 0.9 }), -half * (DOOR_W / 4 - 0.015), (CAR_H - 0.15) / 2, 0);
            M(leaf);
            leaf.userData.keep = true;
            const closedX = dx + half * DOOR_W / 4;
            const openX = dx + half * (DOOR_W / 4 + DOOR_W / 2 - 0.05);
            const platformSide = s < 0;
            leaf.position.set(platformSide ? openX : closedX, 0, z + s * (platformSide ? 0.1 : 0));
            car.add(leaf);
            if (platformSide) doorLeaves.push({ mesh: leaf, openX, closedX });
          });
        });
      });
      // Торцевые стенки с дверью в соседний вагон
      [-1, 1].forEach((e) => {
        D.box(car, 0.08, CAR_H, CAR_W, inner, e * (CAR_LEN / 2 - 0.04), CAR_H / 2, 0);
        D.box(car, 0.04, 2.0, 0.8, D.mat('mt_endDoor', { color: 0x8a8a7a, roughness: 0.5 }), e * (CAR_LEN / 2 - 0.09), 1.0, 0);
        const ew = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), glass);
        ew.position.set(e * (CAR_LEN / 2 - 0.115), 1.5, 0);
        ew.rotation.y = -e * Math.PI / 2;
        car.add(ew);
      });
      // Потолочные поручни, плафоны, схема линий над окнами
      [-1, 1].forEach((s) => D.cyl(car, 0.016, 0.016, CAR_LEN - 0.4, chrome, 0, 2.3, s * 0.75, 0, 0, Math.PI / 2, 8));
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xf2efe0, emissive: 0xdfe8ff, emissiveIntensity: 0.55 });
      for (let k = -4; k <= 4; k++) [-0.45, 0.45].forEach((lz) => D.box(car, 1.4, 0.04, 0.2, lampMat, k * 2.0, CAR_H - 0.1, lz));
      const mapTex = tex(512, 64, (c) => {
        c.fillStyle = '#f0ece0'; c.fillRect(0, 0, 512, 64);
        c.strokeStyle = '#2a8a3a'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 32); c.lineTo(492, 32); c.stroke();
        c.fillStyle = '#fff'; c.strokeStyle = '#2a8a3a'; c.lineWidth = 3;
        for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(40 + i * 54, 32, 7, 0, Math.PI * 2); c.fill(); c.stroke(); }
        c.fillStyle = '#c0101a'; c.beginPath(); c.arc(40 + 4 * 54, 32, 9, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#222'; c.font = '10px Arial'; c.textAlign = 'center'; c.fillText('СИГНАЛА НЕТ', 40 + 4 * 54, 56);
      });
      [-1, 1].forEach((s) => {
        const mp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.2), new THREE.MeshBasicMaterial({ map: mapTex }));
        mp.position.set(-4.6, 2.2, s * (hw - 0.1));
        mp.rotation.y = s > 0 ? Math.PI : 0;
        car.add(mp);
      });
      const carLight = new THREE.PointLight(0xcfe0ff, 0.8, 9, 1.5);
      carLight.position.set(0, CAR_H - 0.4, 0);
      carLight.userData.base = 0.8;
      carLight.userData.flicker = 0.002;
      car.add(carLight);
      lights.push(carLight);
      // Коллайдеры вагона (мир): дальняя стена, торцы, стена со стороны платформы с проёмами, диваны
      const wx0 = O.x + cx, wz0 = O.z + TRAIN_Z;
      const C = (a, b, c2, d, h = 3) => window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(wx0 + a, 0, wz0 + b), new THREE.Vector3(wx0 + c2, h, wz0 + d)));
      C(-CAR_LEN / 2, hw - 0.12, CAR_LEN / 2, hw + 0.2);
      C(-CAR_LEN / 2 - 0.2, -hw, -CAR_LEN / 2 + 0.1, hw);
      C(CAR_LEN / 2 - 0.1, -hw, CAR_LEN / 2 + 0.2, hw);
      let x0 = -CAR_LEN / 2;
      DOOR_X.forEach((dx) => { C(x0, -hw - 0.2, dx - DOOR_W / 2 + 0.05, -hw + 0.12); x0 = dx + DOOR_W / 2 - 0.05; });
      C(x0, -hw - 0.2, CAR_LEN / 2, -hw + 0.12);
      // Диваны: по обеим сторонам между дверями (низкие — в них не провалиться, но и не пройти)
      let sx0 = -CAR_LEN / 2;
      DOOR_X.concat([CAR_LEN / 2 + DOOR_W / 2]).forEach((dx) => {
        const a = sx0, b = dx - DOOR_W / 2;
        if (b - a > 1.0) {
          C(a + 0.15, -hw, b - 0.15, -hw + 0.56, 0.6);
          C(a + 0.15, hw - 0.56, b - 0.15, hw, 0.6);
        }
        sx0 = dx + DOOR_W / 2;
      });
    }
    // Кабина машиниста на крайнем вагоне
    if (cabSide) {
      const front = new THREE.Group();
      D.box(front, 0.5, CAR_H - 0.2, CAR_W - 0.1, blue, 0, (CAR_H - 0.2) / 2, 0);
      [-0.6, 0.6].forEach((wz) => {
        const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), glass);
        ws.position.set(0.26, 2.05, wz);
        ws.rotation.y = Math.PI / 2;
        front.add(ws);
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), D.basic('mt_headlight', { color: 0xfff2c8, toneMapped: false }));
        hl.position.set(0.27, 0.75, wz * 1.25);
        hl.rotation.y = Math.PI / 2;
        hl.userData.keep = true;
        front.add(hl);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 16), chrome);
        rim.position.set(0.27, 0.75, wz * 1.25);
        rim.rotation.y = Math.PI / 2;
        front.add(rim);
      });
      D.box(front, 0.06, 0.2, 1.6, chrome, 0.27, 1.35, 0);
      const numTex = tex(128, 64, (c) => { c.fillStyle = '#0b0f18'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#ffd36a'; c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.fillText('Еж', 64, 46); });
      const num = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: numTex }));
      num.position.set(0.27, 2.7, 0);
      num.rotation.y = Math.PI / 2;
      front.add(num);
      M(front);
      front.position.x = cabSide * (CAR_LEN / 2 + 0.2);
      front.rotation.y = cabSide > 0 ? 0 : Math.PI;
      car.add(front);
    }
    M(car);
    car.position.set(cx, 0, TRAIN_Z);
    g.add(car);
  }

  function buildLights(g) {
    // Тусклое тёплое освещение зала: немного источников, остальное — самосвечение ламп
    [-21, -9, 3, 15].forEach((x, i) => {
      const l = new THREE.PointLight(0xffd2a0, 0.9, 13, 1.6);
      l.position.set(x, 3.9, 0);
      l.userData.base = 0.9;
      l.userData.flicker = 0.004 + i * 0.0015;
      g.add(l);
      lights.push(l);
    });
    [[-14, 1], [14, 1], [0, -1]].forEach(([x, s]) => {
      const l = new THREE.PointLight(0xc8d0e0, 0.55, 11, 1.6);
      l.position.set(x, SIDE_H - 0.4, s * 6.4);
      l.userData.base = 0.55;
      l.userData.flicker = 0.003;
      g.add(l);
      lights.push(l);
    });
    // Светильники-«чаши» над платформами (без источников)
    const D = DU();
    const lampG = new THREE.Group();
    for (let x = -28; x <= 28; x += 4) [-1, 1].forEach((s) => {
      D.cyl(lampG, 0.012, 0.012, 0.6, D.mat('mt_steel', { color: 0xb8bec6, metalness: 0.9, roughness: 0.28 }), x, SIDE_H + 0.75, s * 6.4, 0, 0, 0, 6);
      const bowl = D.lathe([[0, 0], [0.18, 0.02], [0.28, 0.12], [0.3, 0.18], [0, 0.18]], D.mat('mt_lampBowl', { color: 0xf0e2c0, emissive: 0xffc880, emissiveIntensity: 0.55, roughness: 0.6 }), 14);
      bowl.position.set(x, SIDE_H + 0.27, s * 6.4);
      lampG.add(bowl);
    });
    M(lampG);
    g.add(lampG);
  }

  function build() {
    if (built) return;
    built = true;
    root = new THREE.Group();
    root.position.copy(O);
    root.visible = false;
    scene.add(root);
    const shell = new THREE.Group();
    buildShell(shell);
    root.add(shell);
    const props = new THREE.Group();
    buildStatue(props, -15, 0, Math.PI / 2, 0);
    buildStatue(props, -3, 0, -Math.PI / 2, 1);
    buildStatue(props, 3, 0, Math.PI / 2, 2);
    buildStatue(props, 15, 0, -Math.PI / 2, 3);
    [[-24, 6.8, 2.6, 0], [-11, 7.6, 0.2, 1], [-5.5, 6.2, -0.4, 0], [12, 7.4, 0.1, 2], [24, 6.0, -2.9, 0],
      [-18, -6.6, 0.6, 0], [6, -7.0, 2.0, 2], [21, -6.2, -1.2, 0], [-26, -1.8, 1.4, 3], [9, 2.4, -2.2, 0]].forEach(([x, z, r, v]) => buildMannequin(props, x, z, r, v));
    root.add(props);
    const train = new THREE.Group();
    buildCar(train, -19.6, false, -1);
    buildCar(train, 0, true, 0);
    buildCar(train, 19.6, false, 1);
    root.add(train);
    buildLights(root);
    root.updateMatrixWorld(true);
  }

  // ---------------------------------------------------------------------------
  // UI: затемнение, название станции, подсказка, финальное видео, конец
  // ---------------------------------------------------------------------------
  function ensureUI() {
    if (overlay) return;
    const st = document.createElement('style');
    st.textContent = `
      #metro-fade { position: fixed; inset: 0; background: #000; opacity: 0; pointer-events: none; z-index: 25000; transition: opacity 1.2s ease; }
      #metro-title { position: fixed; top: 38%; left: 50%; transform: translate(-50%, -50%); z-index: 25001; pointer-events: none;
        font: bold 48px 'Times New Roman', serif; letter-spacing: 12px; color: #c9b48a; opacity: 0; transition: opacity 2s ease;
        text-shadow: 0 0 20px rgba(0,0,0,0.9); text-align: center; }
      #metro-title small { display: block; font: 14px 'Courier New', monospace; letter-spacing: 4px; color: #8a8a90; margin-top: 10px; }
      #metro-prompt { display: none; position: fixed; top: 55%; left: 50%; transform: translate(-50%, -50%); z-index: 10000; pointer-events: none;
        background: rgba(10, 14, 24, 0.95); border: 2px solid #5b86c8; color: #e0ecff; padding: 9px 22px; font: bold 14px monospace;
        letter-spacing: 2px; text-transform: uppercase; box-shadow: 0 0 20px rgba(91,134,200,0.5); }
      #metro-final { display: none; position: fixed; inset: 0; z-index: 26000; background: #000; justify-content: center; align-items: center; flex-direction: column; }
      #metro-final video { max-width: 100vw; max-height: 100vh; width: 100%; height: 100%; object-fit: contain; background: #000; }
      #metro-skip { position: fixed; bottom: 18px; right: 22px; color: #555; font: 12px monospace; letter-spacing: 2px; z-index: 26001; }
      #metro-credits { display: none; position: fixed; inset: 0; z-index: 26500; background: #000; overflow: hidden; cursor: default; }
      #metro-credits-roll { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); width: 640px; max-width: 86vw;
        text-align: center; color: #c9c0b8; font: 18px/1.9 'Times New Roman', Georgia, serif; letter-spacing: 1px; white-space: pre-wrap; }
      #metro-credits-roll .head { font-size: 34px; letter-spacing: 10px; color: #c9b48a; margin-bottom: 40px; display: block; }
      #metro-credits-skip { position: fixed; bottom: 18px; right: 22px; color: #555; font: 12px monospace; letter-spacing: 2px; }
      #metro-end { display: none; position: fixed; inset: 0; z-index: 27000; background: #000; color: #bbb; justify-content: center; align-items: center;
        flex-direction: column; font-family: 'Courier New', monospace; text-align: center; }
      #metro-end h1 { font: bold 56px 'Times New Roman', serif; letter-spacing: 16px; color: #c9b48a; margin: 0 0 18px; }
      #metro-end p { letter-spacing: 3px; color: #8a8a90; margin: 6px 0 28px; }
      #metro-end button { background: #1a1014; color: #ffd6e6; border: 1px solid #b04a9a; padding: 10px 22px; font: 13px monospace; letter-spacing: 2px; cursor: pointer; }
      #metro-end button:hover { background: #b04a9a; color: #fff; }
    `;
    document.head.appendChild(st);
    overlay = document.createElement('div');
    overlay.id = 'metro-fade';
    document.body.appendChild(overlay);
    titleEl = document.createElement('div');
    titleEl.id = 'metro-title';
    titleEl.innerHTML = 'СИГНАЛА НЕТ<small>последняя станция</small>';
    document.body.appendChild(titleEl);
    prompt = document.createElement('div');
    prompt.id = 'metro-prompt';
    prompt.textContent = '[ E ] ОТПРАВИТЬСЯ';
    document.body.appendChild(prompt);
    finalBox = document.createElement('div');
    finalBox.id = 'metro-final';
    finalBox.innerHTML = '<div id="metro-skip">[ ESC ] — ПРОПУСТИТЬ</div>';
    document.body.appendChild(finalBox);
    const end = document.createElement('div');
    end.id = 'metro-end';
    end.innerHTML = '<h1>КОНЕЦ</h1><p>воспоминания восстановлены</p><button id="metro-restart">НАЧАТЬ ЗАНОВО</button>';
    document.body.appendChild(end);
    const credits = document.createElement('div');
    credits.id = 'metro-credits';
    credits.innerHTML = '<div id="metro-credits-roll"></div><div id="metro-credits-skip">[ ESC / клик ] — ПРОПУСТИТЬ</div>';
    document.body.appendChild(credits);
    credits.addEventListener('click', () => finishCredits());
    document.getElementById('metro-restart').addEventListener('click', () => {
      if (window.MemoryManager) window.MemoryManager.reset();
      location.reload();
    });
  }

  // ---------------------------------------------------------------------------
  // Вход / выход из основного мира
  // ---------------------------------------------------------------------------
  function enter(controls) {
    if (active) return;
    ensureUI();
    active = true;
    overlay.style.opacity = '1';
    setTimeout(() => {
      build();
      // Прячем основной мир (его свет и предметы) — на станции рисуется только она сама
      hiddenWorld = [];
      scene.children.forEach((c) => {
        if (c === root || keepList.includes(c)) return;
        if (c.visible) { hiddenWorld.push(c); c.visible = false; }
      });
      root.visible = true;
      camera.position.set(O.x - 27.5, 1.65, O.z + 0.5);
      camera.lookAt(O.x + 10, 1.5, O.z + 1.5);
      setTimeout(() => {
        overlay.style.opacity = '0';
        titleEl.style.opacity = '1';
        setTimeout(() => { titleEl.style.opacity = '0'; }, 3500);
      }, 600);
    }, 1300);
    void controls;
  }

  function startFinal(controls) {
    if (finalStarted) return;
    finalStarted = true;
    prompt.style.display = 'none';
    doorsClosing = true;
    doorsT = 1;
    // Двери закрываются → затемнение → видео
    setTimeout(() => { overlay.style.opacity = '1'; }, 1400);
    setTimeout(() => {
      uiState = 'final';
      if (controls && controls.unlock) controls.unlock();
      else if (document.exitPointerLock) document.exitPointerLock();
      const blocker = document.getElementById('blocker');
      if (blocker) blocker.style.display = 'none';
      finalVideo = document.createElement('video');
      finalVideo.src = 'final.mp4';
      finalVideo.playsInline = true;
      finalVideo.setAttribute('playsinline', '');
      finalVideo.addEventListener('ended', showCredits);
      finalVideo.addEventListener('error', showCredits);
      finalBox.insertBefore(finalVideo, finalBox.firstChild);
      finalBox.style.display = 'flex';
      const p = finalVideo.play();
      if (p && p.catch) p.catch(() => {
        // Звук заблокирован — пробуем без звука, чтобы финал всё равно показался
        finalVideo.muted = true;
        finalVideo.play().catch(showCredits);
      });
    }, 2700);
  }

  // Титры из end.txt (если файла нет — короткий запасной текст), затем экран «Конец»
  let creditsAnim = null;
  function showCredits() {
    if (uiState === 'credits' || uiState === 'end') return;
    uiState = 'credits';
    if (finalVideo) finalVideo.pause();
    finalBox.style.display = 'none';
    const box = document.getElementById('metro-credits');
    const roll = document.getElementById('metro-credits-roll');
    box.style.display = 'block';
    startCreditsMusic();
    const start = (text) => {
      roll.innerHTML = '';
      const head = document.createElement('span');
      head.className = 'head';
      head.textContent = 'CRISTIE';
      roll.appendChild(head);
      roll.appendChild(document.createTextNode(text.trim()));
      const h = roll.offsetHeight + window.innerHeight;
      const duration = Math.max(20000, h * 28);          // ~36 пикс/с — спокойная прокрутка
      creditsAnim = roll.animate([{ transform: 'translate(-50%, 0)' }, { transform: `translate(-50%, ${-h}px)` }],
        { duration, easing: 'linear', fill: 'forwards' });
      creditsAnim.onfinish = finishCredits;
    };
    fetch('end.txt')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(start)
      .catch(() => start(['Спасибо, что прошли этот путь вместе с ней.', '', '(положите титры в файл end.txt рядом с index.html)'].join('\n')));
  }

  // Музыка титров: circles.mp3. Фоновая музыка игры останавливается, чтобы не смешиваться с ней.
  // После титров трек продолжает звучать на экране «Конец».
  let creditsMusic = null;
  function startCreditsMusic() {
    if (creditsMusic) return;
    if (window.AudioManager && window.AudioManager.getMusicElements) {
      window.AudioManager.getMusicElements().forEach((m) => { try { m.pause(); } catch (e) {} });
    }
    creditsMusic = new Audio('circles.mp3');
    creditsMusic.volume = 0.9;
    const p = creditsMusic.play();
    if (p && p.catch) p.catch((e) => console.warn('circles.mp3 не воспроизводится:', e));
  }

  function finishCredits() {
    if (uiState !== 'credits') return;
    if (creditsAnim) { creditsAnim.onfinish = null; creditsAnim.cancel(); }
    document.getElementById('metro-credits').style.display = 'none';
    showEnd();
  }

  function showEnd() {
    if (uiState === 'end') return;
    uiState = 'end';
    if (finalVideo) finalVideo.pause();
    finalBox.style.display = 'none';
    document.getElementById('metro-end').style.display = 'flex';
    const blocker = document.getElementById('blocker');
    if (blocker) blocker.style.display = 'none';
    if (document.exitPointerLock) document.exitPointerLock();
  }

  // ---------------------------------------------------------------------------
  // API
  // ---------------------------------------------------------------------------
  function init(sc, cam, keep) {
    scene = sc;
    camera = cam;
    keepList = keep || [];
  }

  function update(delta, time) {
    if (!active || !built) return;
    // Мерцание ламп станции
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      l.intensity = Math.random() > 0.985 ? l.userData.base * 0.2 : l.userData.base * (0.9 + Math.sin(time * l.userData.flicker) * 0.1);
    }
    // Двери вагона
    if (doorsClosing && doorsT > 0) {
      doorsT = Math.max(0, doorsT - delta * 1.1);
      const e = doorsT * doorsT * (3 - 2 * doorsT);
      doorLeaves.forEach((d) => { d.mesh.position.x = d.closedX + (d.openX - d.closedX) * e; });
    }
    // Игрок внутри среднего вагона?
    const p = camera.position;
    const lx = p.x - O.x, lz = p.z - O.z;
    inCar = Math.abs(lx) < CAR_LEN / 2 - 0.2 && lz > TRAIN_Z - CAR_W / 2 + 0.1 && lz < TRAIN_Z + CAR_W / 2;
    if (prompt) prompt.style.display = inCar && !finalStarted && !uiState ? 'block' : 'none';
  }

  function onInteract(controls) {
    if (!active) return false;
    if (inCar && !finalStarted) { startFinal(controls); return true; }
    return false;
  }

  function handleKey(e) {
    if (uiState === 'final' && e.code === 'Escape') { e.preventDefault(); showCredits(); }
    else if (uiState === 'credits' && e.code === 'Escape') { e.preventDefault(); finishCredits(); }
    return true;
  }

  return {
    init, update, enter, onInteract, handleKey,
    isActive: () => active,
    isUIActive: () => uiState !== null,
    isFullscreenUI: () => uiState !== null,
    debugMannequins: () => metroMannequins.map((m) => [+m.x.toFixed(2), +m.z.toFixed(2), m.moves])
  };
})();
