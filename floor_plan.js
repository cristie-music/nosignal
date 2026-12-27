/**
 * Топология комплекса по плану:
 * - Сплошные непрозрачные стены и потолки.
 * - Свободный проход из северного конца Коридора 1 на Винтовую лестницу [12].
 * - Проход из зала [5] в Новую Готическую Библиотеку.
 * - Убран старый забор на юге для чистого бесшовного выхода на сюрреалистичное шоссе.
 * - Звездное небо экранируется стенами и крышей.
 * - Кровавая луна на горизонте улицы.
 */
window.FloorPlan = (function () {
  let starGeo = null;
  const starCount = 1600;

  function init(scene) {
    window.WallBoxes = [];

    const wallMat = new THREE.MeshStandardMaterial({ 
      color: 0x161820, 
      roughness: 0.95,
      transparent: false,
      opacity: 1.0
    });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0d0e13, roughness: 0.9 });
    const ceilingMat = new THREE.MeshStandardMaterial({ 
      color: 0x090a0d, 
      roughness: 0.98, 
      side: THREE.DoubleSide
    });
    const hallMat = new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.85 });
    const tpFloorMat = new THREE.MeshStandardMaterial({ color: 0x241115, roughness: 0.8 });

    function createDarkGrassTexture() {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0f1712';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 40000; i++) {
        const g = Math.floor(Math.random() * 25 + 15);
        ctx.fillStyle = `rgb(${Math.floor(g*0.6)}, ${g}, ${Math.floor(g*0.7)})`;
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(16, 16);
      return tex;
    }
    const darkGrassMat = new THREE.MeshStandardMaterial({ map: createDarkGrassTexture(), roughness: 0.95 });

    const createBlock = (w, h, d, x, y, z, mat = wallMat, isCollidable = true) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);

      if (isCollidable && y < 4.0) {
        mesh.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(mesh);
        window.WallBoxes.push(box);
      }
      return mesh;
    };

    const createFloor = (w, d, x, z, mat = floorMat) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, d + 0.5), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.05, z);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };

    const createCeiling = (w, d, x, z, h = 4.5) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.8, d + 0.8), ceilingMat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, h, z);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };

    const H = 4.5;
    const doorH = 3.2;
    const lintelH = H - doorH;
    const lintelY = doorH + lintelH / 2;
    const T = 0.6;

    // =========================================================================
    // 1. [1] ДЛИННЫЙ ВЕРТИКАЛЬНЫЙ КОРИДОР С ДВЕРЬМИ
    // =========================================================================
    createFloor(5, 83.5, -26, 18.25);
    createCeiling(5, 83.5, -26, 18.25, H);

    // Западная стена с проёмом открытой двери 101 (Z = -10.0) в комнату [17] «Плюшевый АД»
    createBlock(T, H, 13.05, -28.5 - T / 2, H / 2, -17.275);
    createBlock(T, H, 69.55, -28.5 - T / 2, H / 2, 25.525);
    createBlock(T, H - 2.75, 1.5, -28.5 - T / 2, 2.75 + (H - 2.75) / 2, -10.0, wallMat, false);

    createBlock(T, H, 7.0, -23.5 + T / 2, H / 2, -19.75);
    createBlock(T, lintelH, 4.0, -23.5 + T / 2, lintelY, -14.5, wallMat, false);
    createBlock(T, H, 22.25, -23.5 + T / 2, H / 2, -1.375);
    createBlock(T, lintelH, 4.5, -23.5 + T / 2, lintelY, 12.0, wallMat, false);
    createBlock(T, H, 45.75, -23.5 + T / 2, H / 2, 37.125);

    // Южный выход на шоссе (Z = 60.0)
    createBlock(1.0, H, T, -28.0, H / 2, 60.0);
    createBlock(1.0, H, T, -24.0, H / 2, 60.0);
    createBlock(3.0, lintelH, T, -26.0, lintelY, 60.0, wallMat, false);

    // =========================================================================
    // 2. [2] ТЕМНЫЙ КОРИДОР
    // =========================================================================
    createFloor(51, 4.5, 1.75, 12.0);
    createCeiling(51, 4.5, 1.75, 12.0, H);

    createBlock(22.3, H, T, -12.35, H / 2, 9.75 - T / 2);
    createBlock(3.0, lintelH, T, 0.3, lintelY, 9.75 - T / 2, wallMat, false);
    createBlock(4.7, H, T, 4.15, H / 2, 9.75 - T / 2);
    createBlock(3.0, lintelH, T, 8.0, lintelY, 9.75 - T / 2, wallMat, false);
    createBlock(17.5, H, T, 18.25, H / 2, 9.75 - T / 2);

    createBlock(21.5, H, T, -12.75, H / 2, 14.25 + T / 2);
    createBlock(4.0, lintelH, T, 0.0, lintelY, 14.25 + T / 2, wallMat, false);
    createBlock(4.5, H, T, 4.25, H / 2, 14.25 + T / 2);
    createBlock(3.0, lintelH, T, 8.0, lintelY, 14.25 + T / 2, wallMat, false);
    createBlock(17.5, H, T, 18.25, H / 2, 14.25 + T / 2);

    // =========================================================================
    // 3. РУКАВ МЕЖДУ [2] И ТВИН ПИКС [4]
    // =========================================================================
    createFloor(4.0, 6.75, 0.0, 17.625);
    createCeiling(4.0, 6.75, 0.0, 17.625, H);
    createBlock(T, H, 6.75 + T, -2.0 - T / 2, H / 2, 17.625);
    createBlock(T, H, 6.75 + T, 2.0 + T / 2, H / 2, 17.625);

    // =========================================================================
    // 4. [4] ТВИН ПИКС КОМНАТА С ДИВАНОМ
    // =========================================================================
    createFloor(14, 14, 0.0, 28.0, tpFloorMat);
    createCeiling(14, 14, 0.0, 28.0, H);

    createBlock(5.0, H, T, -4.5, H / 2, 21.0 - T / 2);
    createBlock(5.0, H, T, 4.5, H / 2, 21.0 - T / 2);
    createBlock(4.0, lintelH, T, 0.0, lintelY, 21.0 - T / 2, wallMat, false);

    createBlock(5.0, H, T, -4.5, H / 2, 35.0 + T / 2);
    createBlock(5.0, H, T, 4.5, H / 2, 35.0 + T / 2);
    createBlock(4.0, lintelH, T, 0.0, lintelY, 35.0 + T / 2, wallMat, false);

    createBlock(T, H, 5.25, -7.0 - T / 2, H / 2, 23.625);
    createBlock(T, H, 5.25, -7.0 - T / 2, H / 2, 32.375);
    createBlock(T, lintelH, 3.5, -7.0 - T / 2, lintelY, 28.0, wallMat, false);

    createBlock(T, H, 5.25, 7.0 + T / 2, H / 2, 23.625);
    createBlock(T, H, 5.25, 7.0 + T / 2, H / 2, 32.375);
    createBlock(T, lintelH, 3.5, 7.0 + T / 2, lintelY, 28.0, wallMat, false);

    const tpLight = new THREE.PointLight(0xcc1828, 1.4, 18);
    tpLight.position.set(0, 3.2, 28);
    scene.add(tpLight);

    // =========================================================================
    // 5. РУКАВ И [8] ШАХМАТНАЯ КОМНАТА
    // =========================================================================
    createFloor(4.0, 3.5, -9.0, 28.0);
    createCeiling(4.0, 3.5, -9.0, 28.0, H);
    createBlock(4.0 + T, H, T, -9.0, H / 2, 26.25 - T / 2);
    createBlock(4.0 + T, H, T, -9.0, H / 2, 29.75 + T / 2);

    createFloor(10.0, 10.0, -16.0, 28.0);
    createCeiling(10.0, 10.0, -16.0, 28.0, H);
    createBlock(10.0 + T * 2, H, T, -16.0, H / 2, 23.0 - T / 2);
    createBlock(T, H, 10.0 + T * 2, -21.0 - T / 2, H / 2, 28.0);
    createBlock(T, H, 3.25, -11.0 + T / 2, H / 2, 24.625);
    createBlock(T, H, 3.25, -11.0 + T / 2, H / 2, 31.375);
    createBlock(T, lintelH, 3.5, -11.0 + T / 2, lintelY, 28.0, wallMat, false);
    createBlock(3.4, H, T, -19.3, H / 2, 33.0 + T / 2);
    createBlock(3.4, H, T, -12.7, H / 2, 33.0 + T / 2);
    createBlock(3.2, lintelH, T, -16.0, lintelY, 33.0 + T / 2, wallMat, false);

    // =========================================================================
    // 6. РУКАВ И [9] КОМНАТА С СИГНАЛОМ
    // =========================================================================
    createFloor(3.2, 4.0, -16.0, 35.0);
    createCeiling(3.2, 4.0, -16.0, 35.0, H);
    createBlock(T, H, 4.0 + T, -17.6 - T / 2, H / 2, 35.0);
    createBlock(T, H, 4.0 + T, -14.4 + T / 2, H / 2, 35.0);

    createFloor(10.0, 10.0, -16.0, 42.0);
    createCeiling(10.0, 10.0, -16.0, 42.0, H);
    createBlock(3.4, H, T, -19.3, H / 2, 37.0 - T / 2);
    createBlock(3.4, H, T, -12.7, H / 2, 37.0 - T / 2);
    createBlock(3.2, lintelH, T, -16.0, lintelY, 37.0 - T / 2, wallMat, false);
    createBlock(10.0 + T * 2, H, T, -16.0, H / 2, 47.0 + T / 2);
    createBlock(T, H, 10.0 + T * 2, -21.0 - T / 2, H / 2, 42.0);
    createBlock(T, H, 10.0 + T * 2, -11.0 + T / 2, H / 2, 42.0);

    const radLight = new THREE.PointLight(0x22c55e, 0.9, 14);
    radLight.position.set(-16, 2.8, 42);
    scene.add(radLight);

    // =========================================================================
    // 7. РУКАВ И [11] КОМНАТА С ТВ
    // =========================================================================
    createFloor(3.5, 3.5, 8.75, 28.0);
    createCeiling(3.5, 3.5, 8.75, 28.0, H);
    createBlock(3.5 + T * 2, H, T, 8.75, H / 2, 26.25 - T / 2);
    createBlock(3.5 + T * 2, H, T, 8.75, H / 2, 29.75 + T / 2);

    createFloor(7.0, 7.0, 14.0, 28.0);
    createCeiling(7.0, 7.0, 14.0, 28.0, H);
    createBlock(7.0 + T * 2, H, T, 14.0, H / 2, 24.5 - T / 2);
    createBlock(7.0 + T * 2, H, T, 14.0, H / 2, 31.5 + T / 2);
    createBlock(T, H, 7.0 + T * 2, 17.5 + T / 2, H / 2, 28.0);
    createBlock(T, H, 1.75, 10.5 - T / 2, H / 2, 25.375);
    createBlock(T, H, 1.75, 10.5 - T / 2, H / 2, 30.625);
    createBlock(T, lintelH, 3.5, 10.5 - T / 2, lintelY, 28.0, wallMat, false);

    // =========================================================================
    // 8. РУКАВ И [10] ТАНЦЕВАЛЬНЫЙ ЗАЛ
    // =========================================================================
    createFloor(4.0, 4.0, 0.0, 37.0);
    createCeiling(4.0, 4.0, 0.0, 37.0, H);
    createBlock(T, H, 4.0 + T * 2, -2.0 - T / 2, H / 2, 37.0);
    createBlock(T, H, 4.0 + T * 2, 2.0 + T / 2, H / 2, 37.0);

    createFloor(16.0, 16.0, 0.0, 47.0);
    createCeiling(16.0, 16.0, 0.0, 47.0, H);
    createBlock(6.0, H, T, -5.0, H / 2, 39.0 - T / 2);
    createBlock(6.0, H, T, 5.0, H / 2, 39.0 - T / 2);
    createBlock(4.0, lintelH, T, 0.0, lintelY, 39.0 - T / 2, wallMat, false);

    createBlock(16.0 + T * 2, H, T, 0.0, H / 2, 55.0 + T / 2);
    createBlock(T, H, 16.0 + T * 2, -8.0 - T / 2, H / 2, 47.0);

    createBlock(T, H, 4.4, 8.0 + T / 2, H / 2, 41.2);
    createBlock(T, H, 8.4, 8.0 + T / 2, H / 2, 50.8);
    createBlock(T, lintelH, 3.2, 8.0 + T / 2, lintelY, 45.0, wallMat, false);

    // =========================================================================
    // 9. РУКАВ И [14] ПРОЕКТОР
    // =========================================================================
    createFloor(4.0, 3.2, 10.0, 45.0);
    createCeiling(4.0, 3.2, 10.0, 45.0, H);
    createBlock(4.0 + T * 2, H, T, 10.0, H / 2, 43.4 - T / 2);
    createBlock(4.0 + T * 2, H, T, 10.0, H / 2, 46.6 + T / 2);

    createFloor(8.0, 8.0, 16.0, 45.0);
    createCeiling(8.0, 8.0, 16.0, 45.0, H);
    createBlock(8.0 + T * 2, H, T, 16.0, H / 2, 41.0 - T / 2);
    createBlock(8.0 + T * 2, H, T, 16.0, H / 2, 49.0 + T / 2);
    createBlock(T, H, 8.0 + T * 2, 20.0 + T / 2, H / 2, 45.0);
    createBlock(T, H, 2.4, 12.0 - T / 2, H / 2, 42.2);
    createBlock(T, H, 2.4, 12.0 - T / 2, H / 2, 47.8);
    createBlock(T, lintelH, 3.2, 12.0 - T / 2, lintelY, 45.0, wallMat, false);

    // =========================================================================
    // 10. МАЛЫЕ КОМНАТЫ [13], [6], [7]
    // =========================================================================
    createFloor(5.0, 6.75, 0.5, 6.375);
    createCeiling(5.0, 6.75, 0.5, 6.375, H);
    createBlock(T, H, 6.75 + T, -2.0 - T / 2, H / 2, 6.375);
    createBlock(T, H, 6.75 + T, 3.0 + T / 2, H / 2, 6.375);
    createBlock(5.0 + T * 2, H, T, 0.5, H / 2, 3.0 - T / 2);

    createFloor(6.0, 6.75, 8.0, 6.375);
    createCeiling(6.0, 6.75, 8.0, 6.375, H);
    createBlock(T, H, 6.75 + T, 5.0 - T / 2, H / 2, 6.375);
    createBlock(T, H, 6.75 + T, 11.0 + T / 2, H / 2, 6.375);
    createBlock(6.0 + T * 2, H, T, 8.0, H / 2, 3.0 - T / 2);

    createFloor(6.0, 6.75, 8.0, 17.625);
    createCeiling(6.0, 6.75, 8.0, 17.625, H);
    createBlock(T, H, 6.75 + T, 5.0 - T / 2, H / 2, 17.625);
    createBlock(T, H, 6.75 + T, 11.0 + T / 2, H / 2, 17.625);
    createBlock(6.0 + T * 2, H, T, 8.0, H / 2, 21.0 + T / 2);

    // =========================================================================
    // 11. [15] ГАЛЕРЕЯ ТВИН ПИКС
    // =========================================================================
    createFloor(26.0, 26.0, 42.0, 23.0, hallMat);
    createCeiling(26.0, 26.0, 42.0, 23.0, H);
    createFloor(2.0, 4.5, 28.0, 12.0);
    createCeiling(2.0, 4.5, 28.0, 12.0, H);
    createBlock(2.0 + T, H, T, 28.0, H / 2, 9.75 - T / 2);
    createBlock(2.0 + T, H, T, 28.0, H / 2, 14.25 + T / 2);

    createBlock(26.0 + T * 2, H, T, 42.0, H / 2, 10.0 - T / 2);
    createBlock(26.0 + T * 2, H, T, 42.0, H / 2, 36.0 + T / 2);
    createBlock(T, H, 26.0 + T * 2, 55.0 + T / 2, H / 2, 23.0);
    createBlock(T, lintelH, 4.5, 29.0 - T / 2, lintelY, 12.0, wallMat, false);
    createBlock(T, H, 21.75, 29.0 - T / 2, H / 2, 25.125);

    const galLight = new THREE.PointLight(0xb02432, 1.2, 22);
    galLight.position.set(42, 3.5, 23);
    scene.add(galLight);

    // =========================================================================
    // 12. СЕВЕР: ШАХТА ЛЕСТНИЦЫ [12]
    // =========================================================================
    createBlock(0.75, H, T, -28.125, H / 2, -23.5 - T / 2);
    createBlock(0.75, H, T, -23.875, H / 2, -23.5 - T / 2);
    createBlock(3.5, lintelH, T, -26.0, lintelY, -23.5 - T / 2, wallMat, false);

    createFloor(6.5, 9.5, -26.0, -28.0);
    createCeiling(6.5, 9.5, -26.0, -28.0, 8.2);
    // Шахта не заходит в библиотеку (её западная стена — X = -25, южная — Z = -27):
    // лестница стоит в части X от -29 до -25.3, у входа из коридора — тамбур до X = -23.
    createBlock(4.6, 8.2, T, -27.3, 4.1, -32.75 - T / 2);                 // северная
    createBlock(0.32, 8.2, 6.71, -25.14, 4.1, -29.995);                   // восточная (вдоль стены библиотеки)
    createBlock(2.3, 8.2, T, -24.15, 4.1, -26.79);                        // тамбур со стороны библиотеки
    createBlock(T, 8.2, 4.1, -23.0 + T / 2, 4.1, -24.85);                 // восточная стена тамбура
    createBlock(T, 5.6, 9.5 + T * 2, -29.0 - T / 2, 2.8, -28.0);         // западная до уровня балкона
    createBlock(T, 2.6, 4.0, -29.0 - T / 2, 6.9, -24.5);                  // над входом, не перекрывает мостик
    // Высокие блоки (центр выше 4 м) createBlock в коллизии не добавляет — регистрируем вручную
    window.WallBoxes.push(
      new THREE.Box3(new THREE.Vector3(-29.6, 0, -33.35), new THREE.Vector3(-25.0, 8.2, -32.75)),
      new THREE.Box3(new THREE.Vector3(-25.3, 0, -33.35), new THREE.Vector3(-24.98, 8.2, -26.64)),
      new THREE.Box3(new THREE.Vector3(-25.3, 0, -26.94), new THREE.Vector3(-23.0, 8.2, -26.64)),
      new THREE.Box3(new THREE.Vector3(-23.0, 0, -26.9), new THREE.Vector3(-22.7, 8.2, -22.8))
    );

    // =========================================================================
    // 13. [НОВОЕ] ПРОХОД И БОЛЬШОЙ ГОТИЧЕСКИЙ ЗАЛ / БИБЛИОТЕКА
    // Проход из зала 5 расположен на X от -19.0 до -15.0 (ширина 4м)
    // =========================================================================
    const libH = 8.0;

    // Соединительный рукав от зала 5 к библиотеке (Z от -24.0 до -27.0)
    createFloor(4.0, 3.0, -17.0, -25.5);
    createCeiling(4.0, 3.0, -17.0, -25.5, H);
    createBlock(T, H, 3.0 + T, -19.0 - T / 2, H / 2, -25.5);
    createBlock(T, H, 3.0 + T, -15.0 + T / 2, H / 2, -25.5);

    // Пол и потолок Большого Зала (65м х 22м, центр X = 7.5, Z = -38.0)
    createFloor(65.0, 22.0, 7.5, -38.0);
    createCeiling(65.0, 22.0, 7.5, -38.0, libH);

    // Внешние капитальные стены библиотеки
    // Северная глухая стена (Z = -49.0)
    createBlock(65.0 + T * 2, libH, T, 7.5, libH / 2, -49.0 - T / 2);
    // Восточная стена (X = +40.0)
    createBlock(T, libH, 22.0 + T * 2, 40.0 + T / 2, libH / 2, -38.0);
    // Западная стена (X = -25.0)
    createBlock(T, libH, 22.0 + T * 2, -25.0 - T / 2, libH / 2, -38.0);

    // Южная стена с дверным проемом:
    // Западный сегмент (X от -25.0 до -19.0, длина 6.0м, центр X = -22.0):
    createBlock(6.0, libH, T, -22.0, libH / 2, -27.0 + T / 2);
    // Восточный сегмент (X от -15.0 до 40.0, длина 55.0м, центр X = 12.5):
    createBlock(55.0, libH, T, 12.5, libH / 2, -27.0 + T / 2);
    // Перемычка над проходом (X = -17.0, ширина 4.0м)
    createBlock(4.0, libH - doorH, T, -17.0, doorH + (libH - doorH) / 2, -27.0 + T / 2, wallMat, false);

    // =========================================================================
    // 14. ЮГ: УЛИЦА (ПОЛНОСТЬЮ БЕЗ ЗАБОРА)
    // =========================================================================
    const streetZ = 63.0;

    const grassMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 75), darkGrassMat);
    grassMesh.rotation.x = -Math.PI / 2;
    grassMesh.position.set(0, 0.0, 97.7);
    grassMesh.receiveShadow = true;
    scene.add(grassMesh);

    createBlock(4.0, 0.1, 1.0, -26.0, 0.05, 60.5, new THREE.MeshStandardMaterial({ color: 0x22242a }));

    // Деревья на улице
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.95 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x0a160f, roughness: 0.9 });

    function createTree(x, z, scale = 1.0) {
      const treeGroup = new THREE.Group();
      const trunkH = 4.0 * scale;
      const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * scale, 0.35 * scale, trunkH, 8), trunkMat);
      trunkMesh.position.y = trunkH / 2;
      trunkMesh.castShadow = true;
      treeGroup.add(trunkMesh);

      for (let i = 0; i < 3; i++) {
        const coneMesh = new THREE.Mesh(new THREE.ConeGeometry((2.2 - i * 0.45) * scale, 3.5 * scale, 7), foliageMat);
        coneMesh.position.y = (2.2 + i * 2.0) * scale;
        coneMesh.castShadow = true;
        coneMesh.receiveShadow = true;
        treeGroup.add(coneMesh);
      }

      treeGroup.position.set(x, 0, z);
      scene.add(treeGroup);

      window.WallBoxes.push(new THREE.Box3(
        new THREE.Vector3(x - 0.4, 0, z - 0.4),
        new THREE.Vector3(x + 0.4, 3, z + 0.4)
      ));
    }

    const treePositions = [
      [-36, streetZ + 1.0, 1.2], [-31, streetZ + 12.0, 1.0], [-18, streetZ + 1.0, 1.1],
      [22, streetZ + 11.0, 1.0], [34, streetZ + 1.0, 1.15], [42, streetZ + 12.0, 1.25],
      [-22, streetZ + 25.0, 1.0], [-12, streetZ + 30.0, 1.3], [45, streetZ + 28.0, 1.1]
    ];
    treePositions.forEach(([tx, tz, s]) => createTree(tx, tz, s));

    // =========================================================================
    // 15. ЗВЕЗДЫ И КРОВАВАЯ ЛУНА
    // =========================================================================
    function createStarTexture() {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      const ctx = cv.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.3, 'rgba(220, 235, 255, 0.8)');
      grad.addColorStop(0.7, 'rgba(140, 180, 240, 0.2)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(cv);
    }

    starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 240 + Math.random() * 40;

      starPositions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 15;
      starPositions[i * 3 + 2] = streetZ + 30 + Math.abs(r * Math.sin(phi) * Math.sin(theta)) * 0.7;

      const brightness = 0.8 + Math.random() * 0.2;
      starColors[i * 3 + 0] = brightness;
      starColors[i * 3 + 1] = brightness * 0.95;
      starColors[i * 3 + 2] = brightness * 1.0;
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 3.5,
      map: createStarTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthTest: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      fog: false
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    function createBloodMoonTexture() {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
      grad.addColorStop(0, '#ff4d4d');
      grad.addColorStop(0.5, '#c91624');
      grad.addColorStop(0.85, '#6a0a12');
      grad.addColorStop(1, '#3b0308');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      for (let i = 0; i < 90; i++) {
        const cx = Math.random() * 512;
        const cy = Math.random() * 512;
        const cr = 8 + Math.random() * 60;
        const cGrad = ctx.createRadialGradient(cx, cy, cr * 0.15, cx, cy, cr);
        cGrad.addColorStop(0, 'rgba(40, 4, 7, 0.55)');
        cGrad.addColorStop(0.7, 'rgba(255, 2, 4, 0.25)');
        cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
      return new THREE.CanvasTexture(cv);
    }

    const moonGeo = new THREE.SphereGeometry(18, 32, 32);
    const moonMat = new THREE.MeshBasicMaterial({
      map: createBloodMoonTexture(),
      depthTest: true,
      fog: false
    });
    const bloodMoon = new THREE.Mesh(moonGeo, moonMat);
    bloodMoon.position.set(-10, 55, streetZ + 110);
    scene.add(bloodMoon);

    function createGlowTexture() {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      const grad = ctx.createRadialGradient(128, 128, 15, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255, 30, 40, 0.85)');
      grad.addColorStop(0.35, 'rgba(200, 15, 25, 0.45)');
      grad.addColorStop(0.7, 'rgba(120, 10, 15, 0.15)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      return new THREE.CanvasTexture(cv);
    }

    const moonGlowMat = new THREE.SpriteMaterial({
      map: createGlowTexture(),
      color: 0xff3344,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      fog: false
    });
    const moonGlow = new THREE.Sprite(moonGlowMat);
    moonGlow.position.copy(bloodMoon.position);
    moonGlow.scale.set(85, 85, 1);
    scene.add(moonGlow);

    const bloodMoonLight = new THREE.DirectionalLight(0xd9383a, 0.9);
    bloodMoonLight.position.copy(bloodMoon.position);
    bloodMoonLight.target.position.set(-5, 0, streetZ + 20);
    bloodMoonLight.castShadow = true;
    scene.add(bloodMoonLight);
    scene.add(bloodMoonLight.target);
  }

  function update(delta, time) {
    if (!starGeo) return;
    const colors = starGeo.attributes.color.array;
    for (let i = 0; i < starCount; i += 5) {
      const flicker = 0.75 + Math.sin(time * 0.0035 + i) * 0.25;
      colors[i * 3 + 0] = flicker;
      colors[i * 3 + 1] = flicker * 0.95;
      colors[i * 3 + 2] = flicker;
    }
    starGeo.attributes.color.needsUpdate = true;
  }

  return { init, update };
})();