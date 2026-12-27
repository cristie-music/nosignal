/**
 * Модуль локаций [12] "Винтовая лестница" и [3] "Скала с бесконечным сиянием"
 * - Лестница идеально развернута и точно стыкуется с выходом на балкон на Y = 5.6м.
 * - Мостик образует монолитную площадку со ступенями без разрывов и щелей.
 * - Бесшовный подъем по спирали прямо на балкон.
 */
window.StaircaseCliff = (function () {
  // Центр лестницы в шахте
  const stairCenter = { x: -27.0, z: -28.0 }; // целиком в шахте, не заходит в стену библиотеки (X = -25)
  // Скала [3] на северо-западе в бездне
  const cliffCenter = { x: -44.0, z: -40.0 };

  const totalHeight = 5.6;
  const stepCount = 28;
  const stepHeight = totalHeight / stepCount;

  // Математический расчёт разворота:
  // При progress = 1.0 (верх) угол должен быть равен ровно Math.PI (строго на запад, X = -27.4, к двери)
  // При progress = 0.0 (низ) угол = Math.PI - 2.5 * Math.PI = -1.5 * Math.PI (направлен к входу)
  const totalRotation = Math.PI * 2.5; 
  const endAngle = Math.PI; 
  const startAngle = endAngle - totalRotation;

  let vortexParticles = null;
  let vortexGlowLight = null;
  let mistMeshes = [];

  function createRockTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#16181d';
    ctx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 512);
      const v = Math.random() * 25 - 12;
      grad.addColorStop(0, `rgb(${24 + v}, ${26 + v}, ${30 + v})`);
      grad.addColorStop(0.5, `rgb(${12 + v}, ${14 + v}, ${18 + v})`);
      grad.addColorStop(1, `rgb(${28 + v}, ${30 + v}, ${34 + v})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 512);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    return tex;
  }

  function createStairWoodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#261b14';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#120c08';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + (Math.random() - 0.5) * 6);
      ctx.stroke();
    }
    return new THREE.CanvasTexture(cv);
  }

  function createVortexSwirlTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 250);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.3, 'rgba(210, 235, 255, 0.6)');
    grad.addColorStop(0.65, 'rgba(120, 170, 215, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 4;
    for (let a = 0; a < 6; a++) {
      ctx.beginPath();
      let r = 20;
      let angle = a * (Math.PI / 3);
      for (let s = 0; s < 40; s++) {
        r += 5;
        angle += 0.12;
        const x = 256 + Math.cos(angle) * r;
        const y = 256 + Math.sin(angle) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return new THREE.CanvasTexture(cv);
  }

  function init(scene) {
    const cx = stairCenter.x;
    const cz = stairCenter.z;

    const woodMat = new THREE.MeshStandardMaterial({
      map: createStairWoodTexture(),
      roughness: 0.6,
      metalness: 0.15
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.4,
      metalness: 0.85
    });

    // =========================================================================
    // 1. ВИНТОВАЯ ЛЕСТНИЦА [12]
    // =========================================================================
    const stairGroup = new THREE.Group();

    // Центральный столб
    const centerPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 8.2, 16),
      ironMat
    );
    centerPillar.position.set(0, 4.1, 0);
    stairGroup.add(centerPillar);

    const railPoints = [];

    for (let i = 0; i < stepCount; i++) {
      const progress = i / (stepCount - 1);
      const angle = startAngle + progress * totalRotation;
      const y = i * stepHeight + stepHeight / 2;

      // Ступень
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, stepHeight * 1.05, 0.44), woodMat);
      stepMesh.position.set(Math.cos(angle) * 0.75, y, Math.sin(angle) * 0.75);
      stepMesh.rotation.y = -angle;
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      stairGroup.add(stepMesh);
      // Носик ступени и кованый кронштейн под ней
      const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.45, 8), woodMat);
      nose.rotation.set(0, -angle, Math.PI / 2);
      nose.position.set(Math.cos(angle) * 0.75 + Math.cos(angle + Math.PI / 2) * 0.22, y + stepHeight * 0.5, Math.sin(angle) * 0.75 + Math.sin(angle + Math.PI / 2) * 0.22);
      nose.rotation.order = 'YXZ';
      stairGroup.add(nose);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.04), ironMat);
      bracket.position.set(Math.cos(angle) * 0.8, y - stepHeight * 0.55, Math.sin(angle) * 0.8);
      bracket.rotation.y = -angle;
      stairGroup.add(bracket);

      // Стойки перил по внешнему контуру
      if (i < stepCount - 3) {   // последние ступени свободны: с них сходят на мостик
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8), ironMat);
        post.position.set(Math.cos(angle) * 1.45, y + 0.5, Math.sin(angle) * 1.45);
        stairGroup.add(post);
        if (i % 4 === 0) {
          const fin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), ironMat);
          fin.position.set(Math.cos(angle) * 1.45, y + 0.99, Math.sin(angle) * 1.45);
          stairGroup.add(fin);
          const curl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 10), ironMat);
          curl.position.set(Math.cos(angle) * 1.45, y + 0.35, Math.sin(angle) * 1.45);
          curl.rotation.y = -angle + Math.PI / 2;
          stairGroup.add(curl);
        }
        railPoints.push(new THREE.Vector3(Math.cos(angle) * 1.45, y + 0.95, Math.sin(angle) * 1.45));
      }
    }

    // Поручень перил
    // Поручень — настоящая труба по спирали
    const railCurve = new THREE.CatmullRomCurve3(railPoints);
    const handrail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, railPoints.length * 4, 0.03, 8, false), woodMat);
    handrail.castShadow = true;
    stairGroup.add(handrail);

    // =========================================================================
    // ПЛОЩАДКА-МОСТИК (ИДЕАЛЬНАЯ СТЫКОВКА К ВЕРХНЕЙ СТУПЕНИ И СТЕНЕ X = -29.0)
    // =========================================================================
    // Верхняя ступень заканчивается на angle = Math.PI (X = -0.75, Z = 0 относительно центра)
    // Мостик плотно соединяет эту точку со стеной (X от -0.75 до -3.0)
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: createStairWoodTexture(),
      roughness: 0.6,
      metalness: 0.15
    });
    const topBridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 1.6), bridgeMat);
    // Позиция: точно на высоте totalHeight, в створе двери
    topBridge.position.set(-1.8, totalHeight, 0.0);
    topBridge.receiveShadow = true;
    stairGroup.add(topBridge);

    // Перила по северному краю мостика (чтобы не упасть в пролёт)
    const DU = window.DetailUtils;
    [0.8, -0.8].forEach((rz) => {
      DU.box(stairGroup, 2.2, 0.06, 0.07, woodMat, -1.8, totalHeight + 1.0, rz);
      DU.box(stairGroup, 2.2, 0.04, 0.04, ironMat, -1.8, totalHeight + 0.14, rz);
      for (let k = 0; k <= 11; k++) {
        DU.cyl(stairGroup, 0.012, 0.012, 0.86, ironMat, -0.7 - k * 0.2, totalHeight + 0.57, rz, 0, 0, 0, 6);
        if (k % 3 === 1) {
          const curl = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 4, 12), ironMat);
          curl.position.set(-0.8 - k * 0.2, totalHeight + 0.55, rz);
          stairGroup.add(curl);
        }
      }
    });
    DU.merge(stairGroup);

    stairGroup.position.set(cx, 0.05, cz);
    scene.add(stairGroup);

    // =========================================================================
    // 2. ОТКРЫТЫЙ БАЛКОН (Y = 5.6м)
    // =========================================================================
    const balconyGroup = new THREE.Group();
    const balconyFloorMat = new THREE.MeshStandardMaterial({
      color: 0x14161a,
      roughness: 0.7,
      metalness: 0.25
    });

    const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.25, 6.5), balconyFloorMat);
    balconyFloor.position.set(0, 0, 0);
    balconyFloor.receiveShadow = true;
    balconyGroup.add(balconyFloor);

    const balustradeMat = new THREE.MeshStandardMaterial({ color: 0x121418, metalness: 0.85, roughness: 0.4 });
    const DUb = window.DetailUtils;
    const railWood = DUb.mat('sc_railWood', { color: 0x2a1a10, roughness: 0.5 });
    const ironRun = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ang = Math.atan2(z1 - z0, x1 - x0);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      DUb.box(balconyGroup, len, 0.08, 0.1, railWood, mx, 1.18, mz, 0, -ang, 0);
      DUb.box(balconyGroup, len, 0.04, 0.05, balustradeMat, mx, 0.2, mz, 0, -ang, 0);
      DUb.box(balconyGroup, len, 0.03, 0.04, balustradeMat, mx, 1.05, mz, 0, -ang, 0);
      const n = Math.round(len / 0.2);
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        DUb.cyl(balconyGroup, 0.012, 0.012, 0.85, balustradeMat, px, 0.62, pz, 0, 0, 0, 6);
        if (k % 4 === 2) {
          const c = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 12), balustradeMat);
          c.position.set(px, 0.85, pz);
          c.rotation.y = -ang;
          balconyGroup.add(c);
          DUb.sphere(balconyGroup, 0.02, balustradeMat, px, 0.42, pz, 1, 1, 1, 6);
        }
        if (k % 12 === 0) {
          DUb.box(balconyGroup, 0.1, 1.15, 0.1, balustradeMat, px, 0.65, pz);
          DUb.sphere(balconyGroup, 0.05, balustradeMat, px, 1.27, pz, 1, 1, 1, 8);
        }
      }
    };
    ironRun(-3.45, -3.2, 3.5, -3.2);
    ironRun(-3.45, -3.2, -3.45, 3.2);
    ironRun(-3.45, 3.2, 3.5, 3.2);
    DUb.box(balconyGroup, 7.1, 0.06, 6.6, railWood, 0, -0.15, 0);
    DUb.merge(balconyGroup);

    // Балкон плотно примыкает к проёму на X = -29.0
    balconyGroup.position.set(cx - 6.4, totalHeight, cz);
    scene.add(balconyGroup);

    // Коллизии балкона
    if (window.WallBoxes) {
      window.WallBoxes.push(
        new THREE.Box3(
          new THREE.Vector3(cx - 9.8, totalHeight - 0.3, cz - 3.4),
          new THREE.Vector3(cx - 2.8, totalHeight + 0.1, cz + 3.4)
        ),
        // Бортики ограждения
        new THREE.Box3(
          new THREE.Vector3(cx - 9.9, totalHeight, cz - 3.5),
          new THREE.Vector3(cx - 2.8, totalHeight + 1.8, cz - 3.1)
        ),
        new THREE.Box3(
          new THREE.Vector3(cx - 10.0, totalHeight, cz - 3.4),
          new THREE.Vector3(cx - 9.4, totalHeight + 1.8, cz + 3.4)
        ),
        new THREE.Box3(
          new THREE.Vector3(cx - 9.9, totalHeight, cz + 3.1),
          new THREE.Vector3(cx - 2.8, totalHeight + 1.8, cz + 3.5)
        )
      );
    }

    // =========================================================================
    // 3. СКАЛА [3]
    // =========================================================================
    const cliffGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      map: createRockTexture(),
      roughness: 0.9,
      metalness: 0.1
    });

    const cliffBody = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.5, 30, 10), rockMat);
    cliffBody.position.set(0, 0, 0);
    cliffBody.castShadow = true;
    cliffGroup.add(cliffBody);

    const ledgeMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.85 });
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.0, 6.2), ledgeMat);
    ledge.position.set(1.5, 14.5, 0);
    cliffGroup.add(ledge);

    const silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
    const figureBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.7, 8), silhouetteMat);
    figureBody.position.set(3.4, 16.35, 0);
    cliffGroup.add(figureBody);
    const figureHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), silhouetteMat);
    figureHead.position.set(3.4, 17.3, 0);
    cliffGroup.add(figureHead);

    cliffGroup.position.set(cliffCenter.x, 2.0, cliffCenter.z);
    scene.add(cliffGroup);

    // =========================================================================
    // 4. СИЯНИЕ
    // =========================================================================
    const swirlTex = createVortexSwirlTexture();
    for (let s = 0; s < 3; s++) {
      const mistMat = new THREE.MeshBasicMaterial({
        map: swirlTex,
        transparent: true,
        opacity: 0.40 - s * 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mistMesh = new THREE.Mesh(new THREE.PlaneGeometry(22 + s * 4, 22 + s * 4), mistMat);
      mistMesh.position.set(cliffCenter.x + 3.0, 14.0 + s * 1.5, cliffCenter.z - 2.0);
      mistMesh.rotation.x = -Math.PI / 2.3;
      scene.add(mistMesh);
      mistMeshes.push({ mesh: mistMesh, rotSpeed: 0.12 - s * 0.025 });
    }

    const pCount = 350;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pVels = new Float32Array(pCount * 3);

    for (let i = 0; i < pCount; i++) {
      const rad = 3.0 + Math.random() * 12.0;
      const ang = Math.random() * Math.PI * 2;
      pPos[i * 3 + 0] = cliffCenter.x + Math.cos(ang) * rad;
      pPos[i * 3 + 1] = 4.0 + Math.random() * 20.0;
      pPos[i * 3 + 2] = cliffCenter.z + Math.sin(ang) * rad;

      pVels[i * 3 + 0] = -Math.sin(ang) * (0.02 + Math.random() * 0.03);
      pVels[i * 3 + 1] = 0.01 + Math.random() * 0.02;
      pVels[i * 3 + 2] = Math.cos(ang) * (0.02 + Math.random() * 0.03);
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));

    const pMat = new THREE.PointsMaterial({
      color: 0xd6eeff,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    vortexParticles = new THREE.Points(pGeo, pMat);
    scene.add(vortexParticles);
    vortexParticles.userData = { pVels };

    vortexGlowLight = new THREE.SpotLight(0xbde4ff, 3.2);
    vortexGlowLight.position.set(cx - 9.0, 16.0, cz - 4.0);
    vortexGlowLight.target.position.set(cliffCenter.x, 14.0, cliffCenter.z);
    vortexGlowLight.angle = Math.PI / 3.2;
    vortexGlowLight.penumbra = 0.6;
    vortexGlowLight.distance = 36;
    scene.add(vortexGlowLight);
    scene.add(vortexGlowLight.target);
  }

  // Расчет уровня пола под ногами игрока
  // Высота пола под игроком. Спираль делает 2.5 оборота, поэтому одной точке (x, z) соответствуют
  // две-три ступени разных витков — выбираем ту, что ближе к текущей высоте игрока (память витка).
  let lastStairH = 0;
  function getFloorHeightAt(x, z) {
    const cx = stairCenter.x;
    const cz = stairCenter.z;

    // 1. Балкон (снаружи шахты, на высоте totalHeight)
    if (x >= cx - 9.9 && x <= cx - 2.85 && Math.abs(z - cz) <= 3.3) {
      lastStairH = totalHeight;
      return totalHeight;
    }
    // 2. Мостик от верхней ступени к балкону — только если игрок уже наверху (под ним — первый виток)
    if (x >= cx - 2.95 && x <= cx - 0.95 && Math.abs(z - cz) <= 0.85 && lastStairH > totalHeight - 0.8) {
      lastStairH = totalHeight;
      return totalHeight;
    }
    // 3. Винтовая спираль
    const dx = x - cx;
    const dz = z - cz;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist >= 0.15 && dist <= 1.85) {
      let base = Math.atan2(dz, dx) - startAngle;
      base = ((base % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let best = null;
      for (let k = 0; k <= 2; k++) {
        const a = base + k * Math.PI * 2;
        if (k > 0 && a > totalRotation + Math.PI * 2) break;
        const h = Math.max(0, Math.min(1, a / totalRotation)) * totalHeight;
        if (best === null || Math.abs(h - lastStairH) < Math.abs(best - lastStairH)) best = h;
      }
      // Ступень намного выше игрока — он проходит под лестницей, остаёмся на полу
      if (best - lastStairH > 0.6) {
        lastStairH = 0;
        return null;
      }
      lastStairH = best;
      return best;
    }
    lastStairH = 0;
    return null;
  }

  // ---------- Взаимодействие на балконе: взгляд на скалу + [E] ----------
  let cliffHovered = false;
  let cliffPrompt = null, cliffCaption = null, cliffCaptionTimer = null;
  function ensureCliffUI() {
    if (cliffPrompt) return;
    cliffPrompt = document.createElement('div');
    cliffPrompt.style.cssText = 'display:none; position:fixed; top:55%; left:50%; transform:translate(-50%,-50%); background:rgba(12,14,20,0.95); border:2px solid #8fb8ff; box-shadow:0 0 20px rgba(143,184,255,0.5); color:#e6f0ff; padding:9px 22px; font:bold 14px monospace; letter-spacing:2px; text-transform:uppercase; pointer-events:none; z-index:10000;';
    cliffPrompt.textContent = '[ E ] ПОЛЮБОВАТЬСЯ СКАЛОЙ';
    document.body.appendChild(cliffPrompt);
    cliffCaption = document.createElement('div');
    cliffCaption.style.cssText = 'display:none; position:fixed; bottom:75px; left:50%; transform:translateX(-50%); max-width:820px; width:88%; box-sizing:border-box; background:rgba(8,10,16,0.96); color:#f0f4f8; border-left:4px solid #6a8fd8; border-right:4px solid #6a8fd8; padding:16px 24px; font:16px/1.5 monospace; letter-spacing:0.8px; text-align:center; box-shadow:0 0 30px rgba(0,0,0,0.95); pointer-events:none; z-index:10000;';
    cliffCaption.innerHTML = '<div style="color:#8fb8ff; font-size:13px; margin-bottom:6px; font-weight:bold;">СМОТРОВОЙ БАЛКОН</div><div>«Ночь, бесконечность, звезды. Как красиво.. Нехватает бокала вина..»</div>';
    document.body.appendChild(cliffCaption);
  }

  function updateCliffInteraction(camera) {
    ensureCliffUI();
    cliffHovered = false;
    const p = camera.position;
    if (p.y > totalHeight + 0.8 && p.x <= stairCenter.x - 0.5) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      fwd.y = 0;
      fwd.normalize();
      const toCliff = new THREE.Vector3(cliffCenter.x - p.x, 0, cliffCenter.z - p.z).normalize();
      cliffHovered = fwd.dot(toCliff) > 0.86;
    }
    cliffPrompt.style.display = cliffHovered ? 'block' : 'none';
  }

  function onInteract() {
    if (!cliffHovered) return false;
    if (window.MemoryManager) window.MemoryManager.recall('balcony:cliff');
    ensureCliffUI();
    cliffCaption.style.display = 'block';
    if (cliffCaptionTimer) clearTimeout(cliffCaptionTimer);
    cliffCaptionTimer = setTimeout(() => { cliffCaption.style.display = 'none'; }, 8500);
    return true;
  }

  function update(delta, time, playerPos, camera) {
    if (camera) updateCliffInteraction(camera);
    const t = time * 0.001;

    mistMeshes.forEach((m) => {
      m.mesh.rotation.z += delta * m.rotSpeed;
    });

    if (vortexGlowLight) {
      vortexGlowLight.intensity = 3.0 + Math.sin(t * 2.5) * 0.4;
    }

    if (vortexParticles) {
      const pos = vortexParticles.geometry.attributes.position.array;
      const vels = vortexParticles.userData.pVels;
      const count = pos.length / 3;

      for (let i = 0; i < count; i++) {
        pos[i * 3 + 0] += vels[i * 3 + 0];
        pos[i * 3 + 1] += vels[i * 3 + 1];
        pos[i * 3 + 2] += vels[i * 3 + 2];

        if (pos[i * 3 + 1] > 24.0) {
          pos[i * 3 + 1] = 4.0;
        }
      }
      vortexParticles.geometry.attributes.position.needsUpdate = true;
    }

    if (playerPos) {
      const h = getFloorHeightAt(playerPos.x, playerPos.z);
      if (h !== null) {
        const eyeLevel = h + 1.65;
        if (playerPos.y < eyeLevel) {
          playerPos.y += (eyeLevel - playerPos.y) * 0.3;
        } else if (playerPos.y > eyeLevel && playerPos.y < eyeLevel + 0.8) {
          playerPos.y += (eyeLevel - playerPos.y) * 0.3;
        }
      }
    }
  }

  if (window.MemoryManager) window.MemoryManager.register('balcony:cliff');

  return { init, update, getFloorHeightAt, onInteract };
})();