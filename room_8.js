/**
 * Модуль комнаты [8]: "Шахматная комната"
 * - Крупная шахматная доска 8x8 из полированного белого и черного мрамора.
 * - Ростовые массивные шахматные фигуры: Король, Ферзь, Слон, Ладья, Конь.
 * - Драматический направленный холодный свет софитов и глубокие тени.
 */
window.Room8 = (function () {
  // Координаты комнаты 8 по плану: X = -16.0, Z = 28.0, размер 10х10м
  const roomCenter = { x: -16.0, z: 28.0 };
  let spotlight = null;

  // 1. Текстура шахматной клетки 8x8
  function createChessboardTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');

    const tileSize = 1024 / 8;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isWhite = (row + col) % 2 === 0;
        const x = col * tileSize;
        const y = row * tileSize;

        if (isWhite) {
          // Белый каррарский мрамор с серыми прожилками
          ctx.fillStyle = '#e4e6eb';
          ctx.fillRect(x, y, tileSize, tileSize);

          ctx.strokeStyle = 'rgba(160, 165, 175, 0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 10, y + 20);
          ctx.quadraticCurveTo(x + tileSize * 0.5, y + tileSize * 0.3, x + tileSize - 15, y + tileSize - 10);
          ctx.stroke();
        } else {
          // Глубокий черный гранит с легкой фактурой
          ctx.fillStyle = '#0b0c10';
          ctx.fillRect(x, y, tileSize, tileSize);

          ctx.fillStyle = 'rgba(25, 28, 35, 0.5)';
          ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);
        }

        // Шов между плитками
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, tileSize, tileSize);
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    // --- ПОЛ: ШАХМАТНАЯ ДОСКА ---
    const boardMat = new THREE.MeshStandardMaterial({
      map: createChessboardTexture(),
      roughness: 0.15, // полированный глянцевый мрамор с отражениями
      metalness: 0.25
    });
    const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), boardMat);
    boardMesh.rotation.x = -Math.PI / 2;
    boardMesh.position.set(cx, 0.055, cz);
    boardMesh.receiveShadow = true;
    scene.add(boardMesh);

    // --- МАТЕРИАЛЫ ДЛЯ ФИГУР (ТЕМНЫЙ МОНОХРОМНЫЙ КАМЕНЬ) ---
    const darkPieceMat = new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.55,
      metalness: 0.2
    });
    const whitePieceMat = new THREE.MeshStandardMaterial({
      color: 0xc8cdd6,
      roughness: 0.45,
      metalness: 0.1
    });

    // Регистрация твердой коллизии вокруг фигуры
    const registerCollider = (x, z, r = 0.45, h = 2.0) => {
      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(
          new THREE.Vector3(x - r, 0, z - r),
          new THREE.Vector3(x + r, h, z + r)
        ));
      }
    };

    // Фигуры в стиле Стаунтон: точёные профили (LatheGeometry), каждая склеена в 1–2 меша
    const DU = window.DetailUtils;
    const SEG = 16;
    const turned = (g, mat, profile) => {
      const m = DU.lathe(profile, mat, SEG);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    // Общее основание: войлочная подошва, ступени, валики
    const BASE = [[0, 0], [0.5, 0], [0.52, 0.03], [0.52, 0.09], [0.48, 0.12], [0.46, 0.16], [0.44, 0.2], [0.4, 0.23],
      [0.42, 0.27], [0.4, 0.31], [0.34, 0.34]];
    const feltMat = DU.mat('r8_felt', { color: 0x1d3a1d, roughness: 1.0 });
    const finish = (g, x, z, r, h) => {
      DU.cyl(g, 0.49, 0.49, 0.012, feltMat, 0, 0.006, 0, 0, 0, 0, SEG);
      DU.merge(g);
      g.position.set(x, 0.05, z);
      scene.add(g);
      registerCollider(x, z, r, h);
      return g;
    };

    // 1. КОРОЛЬ (~2.3 м) с крестом на державе
    function createKing(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.32, 0.4], [0.27, 0.6], [0.24, 0.9], [0.22, 1.2], [0.24, 1.36], [0.36, 1.42], [0.36, 1.47],
        [0.26, 1.5], [0.3, 1.56], [0.25, 1.6], [0.26, 1.7], [0.33, 1.84], [0.32, 1.92], [0.2, 1.98], [0.08, 2.02], [0, 2.03]]));
      DU.box(g, 0.08, 0.32, 0.08, mat, 0, 2.17, 0);
      DU.box(g, 0.24, 0.08, 0.08, mat, 0, 2.22, 0);
      [[0, 2.34], [0.12, 2.22], [-0.12, 2.22]].forEach(([cx2, cy]) => DU.sphere(g, 0.035, mat, cx2, cy, 0, 1, 1, 1, 8));
      return finish(g, x, z, 0.5, 2.3);
    }

    // 2. ФЕРЗЬ (~2.0 м) с зубчатой короной и шариками
    function createQueen(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.3, 0.4], [0.25, 0.6], [0.21, 0.9], [0.2, 1.15], [0.23, 1.3], [0.34, 1.36], [0.34, 1.41],
        [0.24, 1.44], [0.28, 1.5], [0.24, 1.54], [0.26, 1.6], [0.36, 1.78], [0.36, 1.8], [0.3, 1.8], [0.2, 1.72], [0, 1.72]]));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        DU.sphere(g, 0.045, mat, Math.cos(a) * 0.33, 1.84, Math.sin(a) * 0.33, 1, 1, 1, 8);
      }
      DU.sphere(g, 0.16, mat, 0, 1.82, 0, 1, 0.6, 1, 14);
      DU.sphere(g, 0.08, mat, 0, 1.98, 0, 1, 1, 1, 12);
      return finish(g, x, z, 0.45, 2.1);
    }

    // 3. СЛОН (~1.9 м): митра с прорезью
    function createBishop(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.28, 0.4], [0.22, 0.6], [0.18, 0.95], [0.2, 1.12], [0.3, 1.18], [0.3, 1.22], [0.2, 1.25],
        [0.24, 1.3], [0.2, 1.33], [0.2, 1.36], [0.24, 1.45], [0.25, 1.55], [0.22, 1.66], [0.15, 1.75], [0.07, 1.8], [0, 1.81]]));
      const slit = DU.box(g, 0.05, 0.22, 0.36, DU.mat('r8_slit', { color: 0x050506, roughness: 1 }), 0.0, 1.58, 0.0, 0, 0, 0.6);
      slit.position.x = 0.12;
      DU.sphere(g, 0.07, mat, 0, 1.87, 0, 1, 1, 1, 10);
      return finish(g, x, z, 0.4, 1.9);
    }

    // 4. КОНЬ: точёная подставка + вырезанный профиль головы с фаской, гривой и глазами
    function createKnight(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.32, 0.4], [0.3, 0.46], [0.34, 0.5], [0.2, 0.52], [0, 0.52]]));
      const head = new THREE.Shape();
      head.moveTo(-0.22, 0);
      head.lineTo(0.24, 0);
      head.bezierCurveTo(0.22, 0.25, 0.12, 0.45, 0.2, 0.62);     // грудь
      head.bezierCurveTo(0.3, 0.72, 0.42, 0.72, 0.44, 0.82);     // нижняя челюсть
      head.bezierCurveTo(0.46, 0.92, 0.38, 0.98, 0.3, 0.98);     // морда
      head.bezierCurveTo(0.2, 1.06, 0.14, 1.12, 0.06, 1.18);     // лоб
      head.lineTo(0.02, 1.3);                                     // ухо
      head.lineTo(-0.06, 1.15);
      head.bezierCurveTo(-0.2, 1.08, -0.28, 0.9, -0.26, 0.7);    // затылок/грива
      head.bezierCurveTo(-0.25, 0.45, -0.3, 0.25, -0.22, 0);
      const headMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(head, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 16 }), mat);
      headMesh.position.set(0, 0.5, -0.1);
      headMesh.rotation.y = -Math.PI / 2;
      headMesh.castShadow = true;
      g.add(headMesh);
      // Грива — ряд гребней, глаза и ноздри
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        DU.box(g, 0.24, 0.1, 0.06, mat, 0, 0.75 + t * 0.48, 0.27 - t * 0.06 + Math.sin(t * 3) * 0.02, -0.3 - t * 0.4, 0, 0);
      }
      [-1, 1].forEach((sd) => {
        DU.sphere(g, 0.035, DU.mat('r8_eye', { color: 0x050506, roughness: 0.2 }), sd * 0.16, 1.44, -0.22, 1, 1, 0.6, 8);
        DU.sphere(g, 0.02, DU.mat('r8_eye', { color: 0x050506, roughness: 0.2 }), sd * 0.07, 1.36, -0.46, 1, 1, 1, 6);
      });
      return finish(g, x, z, 0.45, 1.7);
    }

    // 5. ЛАДЬЯ: башня с зубцами и бойницами
    function createRook(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.32, 0.4], [0.28, 0.6], [0.26, 1.1], [0.3, 1.22], [0.36, 1.28], [0.36, 1.5], [0.24, 1.5], [0.24, 1.44], [0, 1.44]]));
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        DU.box(g, 0.16, 0.16, 0.12, mat, Math.cos(a) * 0.3, 1.58, Math.sin(a) * 0.3, 0, -a, 0);
      }
      [0.8, 1.0].forEach((by) => DU.box(g, 0.05, 0.12, 0.02, DU.mat('r8_slit', { color: 0x050506, roughness: 1 }), 0, by, -0.27));
      return finish(g, x, z, 0.45, 1.7);
    }

    // 6. ПЕШКА (~1.3 м)
    function createPawn(x, z, mat = darkPieceMat) {
      const g = new THREE.Group();
      turned(g, mat, BASE.concat([[0.26, 0.4], [0.2, 0.55], [0.15, 0.8], [0.24, 0.86], [0.24, 0.9], [0.13, 0.93], [0.16, 0.97],
        [0.2, 1.05], [0.21, 1.15], [0.18, 1.26], [0.1, 1.33], [0, 1.34]]));
      return finish(g, x, z, 0.35, 1.4);
    }

    // =========================================================================
    // ТОЧНАЯ РАССТАНОВКА ФИГУР ПО КАДРУ ИЗ КЛИПА
    // =========================================================================
    // Фигуры на переднем плане перед игроком (как на референсе)
    createKing(cx + 0.6, cz - 0.4, darkPieceMat);      // Король прямо по центру кадра
    createQueen(cx + 1.8, cz - 0.7, darkPieceMat);     // Ферзь справа чуть сзади
    createBishop(cx + 2.3, cz + 0.3, darkPieceMat);    // Офицер ближе к краю
    createRook(cx + 3.1, cz - 0.9, darkPieceMat);      // Ладья
    createKnight(cx + 3.4, cz - 0.1, darkPieceMat);    // Конь

    // Белые фигуры на противоположном конце доски
    createKing(cx - 0.6, cz + 3.2, whitePieceMat);
    createQueen(cx + 0.6, cz + 3.2, whitePieceMat);
    createBishop(cx - 1.8, cz + 3.2, whitePieceMat);
    createKnight(cx + 1.8, cz + 3.2, whitePieceMat);
    createRook(cx - 3.0, cz + 3.2, whitePieceMat);
    createRook(cx + 3.0, cz + 3.2, whitePieceMat);

    // Пешки на линиях
    for (let i = -3; i <= 3; i += 1.2) {
      createPawn(cx + i, cz + 1.9, whitePieceMat);
    }

    // --- ДРАМАТИЧЕСКИЙ ВЕРТИКАЛЬНЫЙ СВЕТ СОФИТОВ (МОНОХРОМ) ---
    spotlight = new THREE.SpotLight(0xf0f4ff, 4.5);
    spotlight.position.set(cx, 4.3, cz);
    spotlight.target.position.set(cx + 0.5, 0, cz);
    spotlight.angle = Math.PI / 3.2;
    spotlight.penumbra = 0.5;
    spotlight.distance = 12;
    spotlight.castShadow = true;
    scene.add(spotlight);
    scene.add(spotlight.target);

    // Мягкая подсветка контрастов
    const rimLight = new THREE.DirectionalLight(0x354050, 0.4);
    rimLight.position.set(cx - 4, 3, cz - 4);
    scene.add(rimLight);
  }

  function update(delta, time) {
    if (spotlight) {
      spotlight.intensity = 4.3 + Math.sin(time * 0.003) * 0.25;
    }
  }

  return { init, update };
})();