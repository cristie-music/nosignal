/**
 * Модуль комнаты [15]: "Галерея в стиле Твин Пикс"
 * - 13 интерактивных картин с рамами, субтитрами [E] и звуком.
 * - Видеопроектор на западной стене: воспроизведение vamp.mp4.
 * - Интегрирован VideoOptimizer: аппаратный culling и rVFC.
 */
window.Room15 = (function () {
  const roomCenter = { x: 42.0, z: 23.0 };

  const PAINTINGS_DATA = [
    { id: 'ad', title: 'В АД и без меня', phrase: 'Помню депрессию, как записывала его. Этот альбом показывает мое состояние и меня. Совершенно непонятный и разный.', file: 'ad.png', audio: 'ad.wav' },
    { id: 'glub', title: 'Глубина', phrase: 'Помню как спонтанно выпустила его, помню как делала ту самую кассету. Так здорово что она принесла тепло', file: 'glub.png', audio: 'glub.wav' },
    { id: 'ras', title: 'растворяюсь', phrase: 'Странно чувство, будто меня разорвало на куски. Может так оно и было? Или я растворяюсь? Почему?', file: 'ras.png', audio: 'ras.wav' },
    { id: 'lil', title: 'lil bo weep', phrase: 'Точно, Вайнона, мы с тобой пересеклись, но я совершенно не помню почему? И почему я думаю про кассету?', file: 'lil.png', audio: 'lil.wav' },
    { id: 'yours', title: 'я твоя', phrase: 'Я твоя, Take me whole, возьми меня. Без тебя я не дышу. 愛してる , а я тебя! Это Навсегда.', file: 'yours.png', audio: 'yours.wav' },
    { id: 'com', title: 'комикс', phrase: 'Да, иногда я люблю так поразвлекаться. Всегда любила комиксы..', file: 'com.png', audio: 'com.wav' },
    { id: 'skaz', title: 'сказки', phrase: 'Страшные сказки. Отличная была идея, наверное. В любом случае это одна из моих сторон, было странно ее игнорировать. Треш я люблю..', file: 'skaz.png', audio: 'skaz.wav' },
    { id: 'rep', title: 'рептилоид', phrase: 'Так, а ты еще не закончен. Я тебя еще делаю.. Интересно доделаю? Кто я вообще?', file: 'rep.png', audio: 'rep.wav' },
    { id: 'kus', title: 'кусанаги', phrase: 'Майор.. Эх, а мы похожи.. Надо будет пересмотреть, если вернусь.. Мой призрак.. Зовет меня во мрак..', file: 'kus.png', audio: 'kus.wav' },
    { id: 'frnd', title: 'друзья', phrase: 'Забытые, брошенные.. Я была нормальным ребенком? Почему я грустила? У меня всё было.. Я не знаю. Друзья? Забытые? Или меня забыли? Как-то сложно сложилось все..', file: 'frnd.png', audio: 'frnd.wav' },
    { id: 'me1', title: 'я', phrase: 'Странно. Правда. Всегда сложно ответить на вопрос кто я? Особенно если хочешь все. Кто я? Призрак? Альтерэго? Зачем? Я сама так захотела.', file: 'me1.png', audio: 'me1.wav' },
    { id: 'me2', title: 'снова я', phrase: 'Снова я, или нет? Странный кавер, не помню его.. Я хотела что-то такое? Может это в моей голове?', file: 'me2.png', audio: 'me2.wav' },
    { id: 'golos', title: 'Голос сердца', phrase: 'Интересно, мне нравится этот трек, но совершенно не помню чтобы я что-то делала? Интересно, я проснусь?', file: 'golos.png', audio: 'golos.wav' }
  ];

  const galleryPaintings = [];
  let currentActiveAudio = null;
  let currentActivePainting = null;
  let activeSpeechTimer = null;

  let videoEl = null;
  let videoTexture = null;
  let screenMat = null;
  let projectorPos = null;
  let videoSync = null;
  let videoScreenPos = null;
  let screenMesh = null;
  const SCREEN_W = 5.6, SCREEN_H = 3.15;

  const texLoader = new THREE.TextureLoader();

  function init(scene) {
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    const frameWoodMat = new THREE.MeshStandardMaterial({
      color: 0x321e12,
      roughness: 0.5,
      metalness: 0.2
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.25,
      metalness: 0.85
    });

    const positions = [
      { x: cx - 9.0, z: cz - 12.8, rotY: 0 },
      { x: cx - 4.5, z: cz - 12.8, rotY: 0 },
      { x: cx,       z: cz - 12.8, rotY: 0 },
      { x: cx + 4.5, z: cz - 12.8, rotY: 0 },
      { x: cx + 9.0, z: cz - 12.8, rotY: 0 },
      { x: cx + 12.8, z: cz - 8.0, rotY: -Math.PI / 2 },
      { x: cx + 12.8, z: cz - 3.0, rotY: -Math.PI / 2 },
      { x: cx + 12.8, z: cz + 3.0, rotY: -Math.PI / 2 },
      { x: cx + 12.8, z: cz + 8.0, rotY: -Math.PI / 2 },
      { x: cx + 9.0, z: cz + 12.8, rotY: Math.PI },
      { x: cx + 4.5, z: cz + 12.8, rotY: Math.PI },
      { x: cx,       z: cz + 12.8, rotY: Math.PI },
      { x: cx - 4.5, z: cz + 12.8, rotY: Math.PI }
    ];

    PAINTINGS_DATA.forEach((data, i) => {
      const pos = positions[i];
      const paintingGroup = new THREE.Group();

      const loadedTex = texLoader.load(data.file, function (tex) {
        if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
        else tex.encoding = THREE.sRGBEncoding;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        canvasMat.needsUpdate = true;
      });

      const canvasMat = new THREE.MeshBasicMaterial({
        map: loadedTex,
        color: 0xffffff,
        side: THREE.DoubleSide
      });

      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), canvasMat);
      pMesh.position.z = 0.055;
      paintingGroup.add(pMesh);

      // Резная рама: деревянный багет, золотой валик с «жемчугом», штапик, розетки; латунная подсветка сверху
      const DU = window.DetailUtils;
      const frame = new THREE.Group();
      const bars = (half, bw, d, m, zz) => {
        DU.box(frame, half * 2, bw, d, m, 0, half - bw / 2, zz);
        DU.box(frame, half * 2, bw, d, m, 0, -half + bw / 2, zz);
        DU.box(frame, bw, half * 2, d, m, -half + bw / 2, 0, zz);
        DU.box(frame, bw, half * 2, d, m, half - bw / 2, 0, zz);
      };
      bars(1.24, 0.14, 0.08, frameWoodMat, 0);
      bars(1.13, 0.05, 0.1, goldTrimMat, 0.01);
      bars(1.115, 0.03, 0.11, DU.mat('r15_inner', { color: 0x1a0f08, roughness: 0.5 }), 0.012);
      for (let k = 0; k <= 11; k++) {
        const t = -1.13 + k * (2.26 / 11);
        [[t, 1.18], [t, -1.18], [1.18, t], [-1.18, t]].forEach(([bx, by]) => DU.box(frame, 0.028, 0.028, 0.02, goldTrimMat, bx, by, 0.045, 0, 0, Math.PI / 4));
      }
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
        DU.cyl(frame, 0.08, 0.09, 0.05, goldTrimMat, sx * 1.17, sy * 1.17, 0.05, Math.PI / 2, 0, 0, 12);
        DU.sphere(frame, 0.035, goldTrimMat, sx * 1.17, sy * 1.17, 0.08, 1, 1, 1, 8);
      });
      DU.cyl(frame, 0.012, 0.012, 0.28, goldTrimMat, 0, 1.36, 0.14, Math.PI / 2, 0, 0, 8);
      DU.cyl(frame, 0.045, 0.045, 0.9, goldTrimMat, 0, 1.36, 0.28, 0, 0, Math.PI / 2, 14);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.01, 0.05), DU.basic('r15_lampGlow', { color: 0xfff2d0, toneMapped: false }));
      glow.position.set(0, 1.315, 0.28);
      frame.add(glow);
      DU.merge(frame);
      paintingGroup.add(frame);

      const spot = new THREE.SpotLight(0xfff7e8, 2.0);
      spot.position.set(0, 1.8, 1.2);
      spot.target.position.set(0, 0, 0);
      spot.angle = Math.PI / 3.8;
      spot.penumbra = 0.5;
      spot.distance = 4.0;
      paintingGroup.add(spot);
      paintingGroup.add(spot.target);

      paintingGroup.position.set(pos.x, 2.3, pos.z);
      paintingGroup.rotation.y = pos.rotY;
      scene.add(paintingGroup);

      const audioEl = new Audio(data.audio);
      audioEl.loop = false;
      audioEl.volume = 0;

      galleryPaintings.push({
        data: data,
        group: paintingGroup,
        audioEl: audioEl,
        worldPos: new THREE.Vector3(pos.x, 2.3, pos.z)
      });
    });

    videoEl = document.createElement('video');
    videoEl.src = 'vamp.mp4';
    videoEl.crossOrigin = 'anonymous';
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.volume = 0;               // громкость задаёт update() по расстоянию до проектора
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
    // vamp.mp4 — 1280x720, scaryvamp.mp4 — 544x544: экран подгоняется под пропорции кадра
    videoEl.addEventListener('loadedmetadata', fitScreenToVideo);

    screenMat = new THREE.MeshBasicMaterial({
      map: videoTexture,
      color: new THREE.Color(1.25, 1.25, 1.25),
      side: THREE.DoubleSide,
      fog: false,
      depthTest: true,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -3.0,
      polygonOffsetUnits: -3.0
    });

    const screenGeo = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H);
    screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(cx - 12.60, 2.35, cz + 4.5);
    screenMesh.rotation.y = -Math.PI / 2;
    scene.add(screenMesh);
	videoScreenPos = new THREE.Vector3(cx - 12.60, 2.35, cz + 4.5);

    const backplate = new THREE.Mesh(
      new THREE.PlaneGeometry(5.65, 3.20),
      new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.DoubleSide })
    );
    backplate.position.set(cx - 12.62, 2.35, cz + 4.5);
    backplate.rotation.y = -Math.PI / 2;
    scene.add(backplate);

    const screenBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 3.25, 5.75),
      new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.8 })
    );
    screenBorder.position.set(cx - 12.64, 2.35, cz + 4.5);
    scene.add(screenBorder);

    projectorPos = new THREE.Vector3(cx - 4.5, 1.4, cz + 4.5);
    const projGroup = new THREE.Group();
    const DUp = window.DetailUtils;
    const standMat = new THREE.MeshStandardMaterial({ color: 0x221a14, roughness: 0.7 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.1, 0.62), standMat);
    stand.position.y = 0.6;
    projGroup.add(stand);
    DUp.box(projGroup, 0.72, 0.06, 0.72, DUp.mat('r15_standTop', { color: 0x3a2618, roughness: 0.5 }), 0, 1.18, 0);
    DUp.box(projGroup, 0.7, 0.1, 0.7, standMat, 0, 0.05, 0);
    [-1, 1].forEach((sd) => DUp.box(projGroup, 0.5, 0.8, 0.02, DUp.mat('r15_standPanel', { color: 0x2c2018, roughness: 0.6 }), 0, 0.6, sd * 0.315));
    const chromeP = DUp.mat('r15_chrome', { color: 0xc9ced4, metalness: 0.95, roughness: 0.2 });
    for (let k = 0; k < 6; k++) DUp.box(projGroup, 0.005, 0.16, 0.3, DUp.mat('r15_vent', { color: 0x050505 }), 0.202, 1.34, 0);
    DUp.cyl(projGroup, 0.085, 0.085, 0.03, chromeP, -0.22, 1.34, 0, 0, 0, Math.PI / 2, 16);
    [-0.12, 0.12].forEach((rz) => {
      const reel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 24), chromeP);
      reel.position.set(0.05, 1.68, rz);
      projGroup.add(reel);
      DUp.cyl(projGroup, 0.1, 0.1, 0.025, DUp.mat('r15_film', { color: 0x2a1a10, roughness: 0.5 }), 0.05, 1.68, rz, Math.PI / 2, 0, 0, 20);
      DUp.box(projGroup, 0.025, 0.2, 0.025, chromeP, 0.05, 1.52, rz);
    });

    const projBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.28, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.8, roughness: 0.3 })
    );
    projBox.position.y = 1.34;
    projGroup.add(projBox);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: 0x0a0c10, metalness: 0.9 })
    );
    lens.rotation.z = Math.PI / 2;
    lens.position.set(-0.25, 1.34, 0);
    projGroup.add(lens);

    DUp.merge(projGroup);
    projGroup.position.copy(projectorPos);
    projGroup.position.y = 0.05;
    scene.add(projGroup);

    // Музейные скамьи, стойки с канатами перед экраном, мраморная статуя
    {
      const DU = window.DetailUtils;
      const det = new THREE.Group();
      const velvet = DU.mat('r15_velvet', { color: 0x6a0a14, roughness: 0.95 });
      const wood = DU.mat('r15_benchWood', { color: 0x1e120a, roughness: 0.45 });
      const brass = DU.mat('r15_brass', { color: 0xc9a13b, metalness: 0.85, roughness: 0.3 });
      const marble = DU.mat('r15_marble', { color: 0xe8e8ec, roughness: 0.35, metalness: 0.05 });
      const addBench = (x, z, rot) => {
        const b = new THREE.Group();
        DU.box(b, 2.0, 0.08, 0.6, wood, 0, 0.38, 0);
        DU.box(b, 1.9, 0.1, 0.52, velvet, 0, 0.47, 0);
        DU.cyl(b, 0.05, 0.05, 1.9, velvet, 0, 0.47, 0.26, 0, 0, Math.PI / 2, 10);
        DU.cyl(b, 0.05, 0.05, 1.9, velvet, 0, 0.47, -0.26, 0, 0, Math.PI / 2, 10);
        for (let k = 0; k < 6; k++) DU.sphere(b, 0.014, DU.mat('r15_btn', { color: 0x3a0508 }), -0.75 + k * 0.3, 0.525, 0, 1, 0.6, 1, 6);
        [-0.9, 0.9].forEach((lx) => [-0.24, 0.24].forEach((lz) => {
          const leg = DU.lathe([[0, 0], [0.04, 0], [0.03, 0.05], [0.045, 0.1], [0.03, 0.22], [0.045, 0.3], [0.045, 0.34], [0, 0.34]], wood, 10);
          leg.position.set(lx, 0, lz);
          b.add(leg);
          DU.sphere(b, 0.02, brass, lx, 0.0, lz, 1, 0.6, 1, 6);
        }));
        b.position.set(x, 0.05, z);
        b.rotation.y = rot;
        det.add(b);
        if (window.WallBoxes) {
          const hw = Math.abs(Math.cos(rot)) * 1.05 + Math.abs(Math.sin(rot)) * 0.35;
          const hd = Math.abs(Math.sin(rot)) * 1.05 + Math.abs(Math.cos(rot)) * 0.35;
          window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(x - hw, 0, z - hd), new THREE.Vector3(x + hw, 0.6, z + hd)));
        }
      };
      addBench(cx + 2.0, cz - 6.5, 0);
      addBench(cx + 6.5, cz - 1.0, Math.PI / 2);
      // Стойки с бархатными канатами перед экраном (по линии x = cx - 10.6)
      const ropeMat = DU.mat('r15_rope', { color: 0x8a0a14, roughness: 0.8 });
      const postZ = [cz + 1.0, cz + 3.3, cz + 5.7, cz + 8.0];
      postZ.forEach((pz) => {
        const post = DU.lathe([[0, 0], [0.16, 0], [0.16, 0.03], [0.06, 0.06], [0.025, 0.12], [0.025, 0.9], [0.04, 0.93], [0.05, 0.98], [0, 1.02]], brass, 14);
        post.position.set(cx - 10.6, 0.05, pz);
        det.add(post);
        DU.sphere(det, 0.045, brass, cx - 10.6, 1.09, pz, 1, 1, 1, 10);
      });
      for (let k = 0; k < postZ.length - 1; k++) {
        const z0 = postZ[k], z1 = postZ[k + 1];
        for (let s2 = 0; s2 < 10; s2++) {
          const t0 = s2 / 10, t1 = (s2 + 1) / 10;
          const y0 = 0.98 - Math.sin(t0 * Math.PI) * 0.18, y1 = 0.98 - Math.sin(t1 * Math.PI) * 0.18;
          const za = z0 + (z1 - z0) * t0, zb = z0 + (z1 - z0) * t1;
          const len = Math.hypot(zb - za, y1 - y0);
          DU.cyl(det, 0.018, 0.018, len, ropeMat, cx - 10.6, (y0 + y1) / 2, (za + zb) / 2, Math.atan2(zb - za, y1 - y0), 0, 0, 6);
        }
      }
      // Мраморная статуя (абстрактная фигура) на постаменте в углу
      const st = new THREE.Group();
      DU.box(st, 0.9, 0.12, 0.9, marble, 0, 0.06, 0);
      const plinth = DU.lathe([[0, 0], [0.36, 0], [0.32, 0.06], [0.28, 0.1], [0.27, 1.0], [0.33, 1.05], [0.36, 1.1], [0, 1.1]], marble, 20);
      plinth.position.y = 0.12;
      st.add(plinth);
      const torso = DU.lathe([[0, 0], [0.18, 0], [0.22, 0.1], [0.2, 0.3], [0.15, 0.45], [0.18, 0.6], [0.2, 0.72], [0.12, 0.8], [0.06, 0.84], [0, 0.85]], marble, 20);
      torso.position.y = 1.22;
      torso.scale.set(1, 1, 0.75);
      st.add(torso);
      DU.sphere(st, 0.1, marble, 0, 2.18, 0.02, 1, 1.15, 1, 14);
      DU.cyl(st, 0.045, 0.05, 0.12, marble, 0, 2.06, 0, 0, 0, 0, 10);
      [-1, 1].forEach((sd) => DU.cyl(st, 0.04, 0.035, 0.25, marble, sd * 0.2, 1.88, 0.02, 0, 0, sd * 0.5, 8));
      st.position.set(cx + 10.8, 0.05, cz - 10.8);
      st.rotation.y = -Math.PI * 0.75;
      det.add(st);
      if (window.WallBoxes) {
        window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(cx + 10.3, 0, cz - 11.3), new THREE.Vector3(cx + 11.3, 2.3, cz - 10.3)));
      }
      DU.merge(det);
      scene.add(det);
    }

    const projLight = new THREE.SpotLight(0xe8f4ff, 2.2);
    projLight.position.set(cx - 4.5, 1.4, cz + 4.5);
    projLight.target = screenMesh;
    projLight.angle = Math.PI / 5.0;
    projLight.penumbra = 0.4;
    projLight.distance = 10.0;
    scene.add(projLight);

    createGalleryUI();

    window.addEventListener('click', startVideoOnUserGesture, { once: false });
    window.addEventListener('keydown', startVideoOnUserGesture, { once: false });

    if (window.MemoryManager) window.MemoryManager.onAwaken(awaken);
  }

  // После 80% воспоминаний: на проекторе scaryvamp.mp4, картины висят криво — как после небольшого землетрясения
  let awakened = false;
  function awaken() {
    if (awakened) return;
    awakened = true;
    galleryPaintings.forEach((p, i) => {
      tiltLikeAfterQuake(p.group, i);
    });
    // scaryvamp.mp4 (большой файл) подставляется в update(), когда игрок подходит к галерее
  }

  // Кадр вписывается в экран 16:9 без растягивания; по краям остаётся чёрная подложка
  function fitScreenToVideo() {
    if (!screenMesh || !videoEl.videoWidth || !videoEl.videoHeight) return;
    const aspect = videoEl.videoWidth / videoEl.videoHeight;
    const screenAspect = SCREEN_W / SCREEN_H;
    if (aspect < screenAspect) screenMesh.scale.set(aspect / screenAspect, 1, 1);
    else screenMesh.scale.set(1, screenAspect / aspect, 1);
  }

  let scaryVideoSet = false;
  function swapToScaryVideo() {
    scaryVideoSet = true;
    const wasPlaying = !videoEl.paused;
    videoEl.src = 'scaryvamp.mp4';
    videoEl.load();
    if (wasPlaying) videoEl.play().catch(() => {});
  }

  // Наклон в плоскости стены 3–9° и небольшой сдвиг вниз/вбок; одинаковый при каждом запуске (по номеру картины)
  function tiltLikeAfterQuake(group, i) {
    const r1 = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 12345.6789) % 1;
    const deg = (3 + r1 * 6) * (i % 2 ? 1 : -1);
    group.rotation.z = THREE.MathUtils.degToRad(deg);
    group.position.y -= 0.03 + r2 * 0.09;
    group.translateX((r2 - 0.5) * 0.12);
  }

  function startVideoOnUserGesture() {
    if (!videoEl) return;
    // Экран загрузки / вступление: клики и клавиши там не должны включать звук проектора (vamp.mp4)
    const intro = document.getElementById('intro');
    if (window.__loading || (intro && !intro.classList.contains('hide'))) return;
    // Снимаем mute для звука
    if (videoEl.muted) videoEl.muted = false;
    // Гарантируем воспроизведение: если paused — пробуем запустить (нужен user gesture)
    if (videoEl.paused) {
      videoEl.play().catch(() => {});
    }
  }

  function createGalleryUI() {
    if (document.getElementById('gallery-hud')) return;

    const hud = document.createElement('div');
    hud.id = 'gallery-hud';
    hud.style.cssText = `
      position: absolute;
      top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none;
      z-index: 20;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: center;
      padding-bottom: 60px;
      font-family: monospace;
      box-sizing: border-box;
    `;

    hud.innerHTML = `
      <div id="gallery-prompt" style="
        display: none;
        background: rgba(10, 12, 16, 0.85);
        color: #ffd166;
        border: 1px solid #c9a86a;
        padding: 8px 18px;
        font-size: 15px;
        letter-spacing: 1.5px;
        margin-bottom: 20px;
        text-shadow: 0 0 8px rgba(255, 209, 102, 0.5);
      ">[E] ВЗГЛЯНУТЬ НА КАРТИНУ</div>

      <div id="gallery-subtitle" style="
        display: none;
        max-width: 820px;
        background: rgba(12, 8, 10, 0.92);
        color: #f0f4f8;
        border-left: 4px solid #b5121e;
        border-right: 4px solid #b5121e;
        padding: 16px 24px;
        font-size: 16px;
        line-height: 1.5;
        text-align: center;
        letter-spacing: 0.8px;
        box-shadow: 0 0 25px rgba(0, 0, 0, 0.85);
      ">
        <div id="gallery-sub-title" style="color: #ff6b6b; font-size: 13px; margin-bottom: 6px; text-transform: uppercase;"></div>
        <div id="gallery-sub-text"></div>
      </div>
    `;

    document.body.appendChild(hud);
  }

  let hoveredPainting = null;

  function onInteract() {
    startVideoOnUserGesture();

    if (!hoveredPainting) return;

    const p = hoveredPainting;
    if (window.MemoryManager) window.MemoryManager.recall('room15:' + p.data.id);

    if (currentActiveAudio && currentActiveAudio !== p.audioEl) {
      currentActiveAudio.pause();
      currentActiveAudio.currentTime = 0;
    }

    currentActiveAudio = p.audioEl;
    currentActivePainting = p;
    p.audioEl.currentTime = 0;
    p.audioEl.volume = 1.0;
    p.audioEl.play().catch(() => {});

    const subBox = document.getElementById('gallery-subtitle');
    const subTitle = document.getElementById('gallery-sub-title');
    const subText = document.getElementById('gallery-sub-text');

    if (subBox && subTitle && subText) {
      subTitle.textContent = p.data.title;
      subText.textContent = `«${p.data.phrase}»`;
      subBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        subBox.style.display = 'none';
      }, 9000);
    }
  }

  function update(camera) {
    const promptEl = document.getElementById('gallery-prompt');
    const cp = camera.position;
    hoveredPainting = null;

    if (camera) {
      // ИСПРАВЛЕНО: culling по позиции экрана, а не проектора.
      const cpg = camera.position;
      const inGallery = cpg.x > 26.5 && cpg.z > 8.0 && cpg.z < 38.0;
      if (awakened && !scaryVideoSet && videoEl && cpg.distanceTo(videoScreenPos) < 32.0) swapToScaryVideo();
      const isNear = window.VideoOptimizer.managePlayback(videoEl, videoScreenPos, camera, 24.0, inGallery);
      if (isNear && videoSync) {
        videoSync.update();
      }
    }

    let closestDist = Infinity;
    let closestP = null;

    galleryPaintings.forEach((p) => {
      const dist = cp.distanceTo(p.worldPos);
      if (dist < 3.2 && dist < closestDist) {
        closestDist = dist;
        closestP = p;
      }
    });

    if (closestP) {
      hoveredPainting = closestP;
      if (promptEl) {
        promptEl.textContent = `[E] ${closestP.data.title.toUpperCase()}`;
        promptEl.style.display = 'block';
      }
    } else {
      if (promptEl) promptEl.style.display = 'none';
    }

    if (currentActiveAudio && currentActivePainting) {
      const d = cp.distanceTo(currentActivePainting.worldPos);
      const maxDist = 9.0;
      const minDist = 2.8;

      if (d <= minDist) {
        currentActiveAudio.volume = 1.0;
      } else if (d > minDist && d < maxDist) {
        const factor = 1.0 - (d - minDist) / (maxDist - minDist);
        currentActiveAudio.volume = Math.max(0, Math.min(1, factor));
      } else {
        currentActiveAudio.volume = 0;
      }
    }

    if (videoEl && projectorPos) {
      const isPaintingSpeaking = currentActiveAudio && !currentActiveAudio.paused && currentActiveAudio.volume > 0.05;

      const dVideo = cp.distanceTo(projectorPos);
      const maxVideoDist = 14.0;
      const minVideoDist = 4.0;

      let targetVideoVol = 0;
      if (dVideo <= minVideoDist) {
        targetVideoVol = 1.0;
      } else if (dVideo < maxVideoDist) {
        targetVideoVol = 1.0 - (dVideo - minVideoDist) / (maxVideoDist - minVideoDist);
      }

      if (isPaintingSpeaking) {
        targetVideoVol *= 0.15;
      }

      if (!videoEl.muted) {
        videoEl.volume = Math.max(0, Math.min(1, targetVideoVol));
      }
    }
  }

  if (window.MemoryManager) PAINTINGS_DATA.forEach((d) => window.MemoryManager.register('room15:' + d.id));

  return { init, update, onInteract, startVideoOnUserGesture };
})();

