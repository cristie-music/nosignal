/**
 * Модуль предметов и интерактивных объектов комплекса.
 * Отвечает за спавн предметов в 3D, определение расстояния до игрока
 * и показ интерфейса чтения/взаимодействия.
 */
window.ItemsManager = (function () {
  // База данных предметов
  const ITEMS_DATA = [
    {
      id: 'stage_letter_1',
      title: 'Старая записка на сцене',
      room: '5',
      // Координаты на сцене зала 5: помост на X ~ 17, Z ~ -14.5, высота пола сцены 1.35м
      position: { x: 16.5, y: 1.37, z: -14.5 },
      interactionDist: 2.8,
      type: 'note',
      content: 'я не помню что привело меня сюда.. темнота, я не помню, что произошло? возможно я виновата сама..',
      date: '??.??.????',
      read: false
    }
  ];

  let activeItem = null;
  let isInspectOpen = false;
  const itemMeshes = [];

  // Создание процедурной текстуры старой бумаги
  function createParchmentTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#dfcfb2';
    ctx.fillRect(0, 0, 256, 256);
    // Пятна и потертости
    for (let i = 0; i < 2000; i++) {
      const v = Math.random() * 30 - 15;
      ctx.fillStyle = `rgba(${160 + v}, ${140 + v}, ${100 + v}, 0.2)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    // Имитация рукописных строк
    ctx.fillStyle = 'rgba(40, 30, 25, 0.4)';
    for (let y = 50; y < 220; y += 18) {
      ctx.fillRect(30, y, 196, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    return tex;
  }

  function init(scene) {
    const letterGeo = new THREE.PlaneGeometry(0.45, 0.6);
    const letterMat = new THREE.MeshStandardMaterial({
      map: createParchmentTexture(),
      roughness: 0.9,
      side: THREE.DoubleSide
    });

    ITEMS_DATA.forEach((item) => {
      const group = new THREE.Group();

      // Сам лист бумаги
      const sheet = new THREE.Mesh(letterGeo, letterMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.rotation.z = 0.25; // чуть небрежно повернут на досках сцены
      sheet.receiveShadow = true;
      group.add(sheet);

      // Слабое мерцающее свечение вокруг предмета (хоррор-глиф)
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.25,
        wireframe: true
      });
      const glowRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 16), glowMat);
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.005;
      group.add(glowRing);

      group.position.set(item.position.x, item.position.y, item.position.z);
      scene.add(group);

      itemMeshes.push({
        data: item,
        group: group,
        glow: glowRing
      });
    });
  }

  // Проверка дистанции и угла взгляда игрока
  function update(camera, time) {
    if (isInspectOpen) return;

    const interactPrompt = document.getElementById('interact-prompt');
    let nearest = null;
    let minDist = Infinity;

    itemMeshes.forEach((itemObj) => {
      // Анимация пульсации метки предмета
      itemObj.glow.scale.setScalar(1.0 + Math.sin(time * 0.004) * 0.08);

      const d = camera.position.distanceTo(itemObj.group.position);
      if (d < itemObj.data.interactionDist && d < minDist) {
        // Проверка: смотрит ли камера примерно в сторону предмета
        const dirToItem = new THREE.Vector3().subVectors(itemObj.group.position, camera.position).normalize();
        const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        const dot = camDir.dot(dirToItem);

        if (dot > 0.65) { // угол обзора ~50 градусов
          minDist = d;
          nearest = itemObj.data;
        }
      }
    });

    activeItem = nearest;

    if (activeItem) {
      interactPrompt.style.display = 'block';
      interactPrompt.innerHTML = `[ E ] ДЕЙСТВИЕ &mdash; ${activeItem.title}`;
    } else {
      interactPrompt.style.display = 'none';
    }
  }

  // Открытие интерфейса чтения
  function interact(controls) {
    if (!activeItem || isInspectOpen) return false;

    isInspectOpen = true;
    activeItem.read = true;
    if (window.MemoryManager) window.MemoryManager.recall('items:' + activeItem.id);

    if (controls) controls.unlock();

    const modal = document.getElementById('item-modal');
    const contentEl = document.getElementById('item-modal-text');
    const titleEl = document.getElementById('item-modal-title');

    titleEl.textContent = activeItem.title;
    contentEl.textContent = `«${activeItem.content}»`;
    modal.style.display = 'flex';

    const prompt = document.getElementById('interact-prompt');
    if (prompt) prompt.style.display = 'none';

    return true;
  }

  // Закрытие интерфейса чтения
  function closeInspect(controls) {
    if (!isInspectOpen) return;
    isInspectOpen = false;
    const modal = document.getElementById('item-modal');
    modal.style.display = 'none';
    if (controls) controls.lock();
  }

  function isOpen() {
    return isInspectOpen;
  }

  if (window.MemoryManager) ITEMS_DATA.forEach((it) => window.MemoryManager.register('items:' + it.id));

  return { init, update, interact, closeInspect, isOpen };
})();