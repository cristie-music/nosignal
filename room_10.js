/**
 * Модуль комнаты [10]: "Танцевальный зал"
 * - Видеоэкран dance.mp4 на южной стене.
 * - Интегрирован VideoOptimizer: rVFC-синхронизация и Distance Culling.
 * - Центр зала: [E] «Танцевать» -> гаснет свет, видео vid/letsdance.mp4 от первого лица, свет загорается.
 */
window.Room10 = (function () {
  const roomCenter = { x: 0.0, z: 47.0 };
  let centerSpot = null;
  let projectorLight = null;
  let glitchParticles = null;

  let videoEl = null;
  let videoTexture = null;
  let screenMat = null;
  let screenMesh = null;
  let screenPos = null;
  let videoSync = null;

  // SAFETY NET: гарантированный rAF-polling currentTime. Срабатывает независимо от
  // rVFC-внутренностей VideoOptimizer. Если currentTime сдвинулся — обновляем текстуру.
  let floorGlowMat = null;
  let lastDanceTime = -1;
  let textureUpdateCount = 0; // для диагностики: window.__danceDebug()

  function init(scene) {
    const H = 4.5;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.35,
      metalness: 0.25
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.8, 15.8), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.055, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallDarkMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.95 });
    const addWallSegment = (w, h, x, y, z, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallDarkMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      scene.add(m);
    };

    addWallSegment(15.8, H, cx, H / 2, cz + 7.95, Math.PI);
    addWallSegment(15.8, H, cx - 7.95, H / 2, cz, Math.PI / 2);
    addWallSegment(4.4, H, cx + 7.95, H / 2, 41.2, -Math.PI / 2);
    addWallSegment(8.4, H, cx + 7.95, H / 2, 50.8, -Math.PI / 2);
    addWallSegment(3.2, 1.3, cx + 7.95, 3.2 + 1.3 / 2, 45.0, -Math.PI / 2);

    videoEl = document.createElement('video');
    videoEl.src = 'dance.mp4';
    videoEl.crossOrigin = 'anonymous';
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.preload = 'auto';
    // ИСПРАВЛЕНО: append в DOM обязателен для корректной работы requestVideoFrameCallback
    // в Chromium. Без этого видео вне DOM декодируется в headless-режиме и rVFC
    // приходит с частотой ~10-15 Гц вместо 30, что даёт эффект "тормозит в 2 раза".
    // КРИТИЧНО ДЛЯ CHROMIUM:
    // display: none блокирует compositor layer → rVFC throttle до 10-15 Гц → визуальный стопор.
    // Off-screen позиционирование сохраняет compositor pipeline, но делает элемент невидимым.
    videoEl.style.cssText = 'position:absolute; width:1px; height:1px; opacity:0; pointer-events:none; left:-9999px; top:-9999px;';
    document.body.appendChild(videoEl);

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
      new THREE.BoxGeometry(5.1, 3.9, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.7, metalness: 0.5 })
    );
    frameBack.position.set(cx, 2.25, cz + 7.82);
    scene.add(frameBack);

    const frameNeon = new THREE.Mesh(
      new THREE.BoxGeometry(4.96, 3.76, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa })
    );
    frameNeon.position.set(cx, 2.25, cz + 7.80);
    scene.add(frameNeon);

    const screenGeo = new THREE.PlaneGeometry(4.8, 3.6);
    screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenPos = new THREE.Vector3(cx, 2.25, cz + 7.74);
    screenMesh.position.copy(screenPos);
    screenMesh.rotation.y = Math.PI;
    scene.add(screenMesh);

    centerSpot = new THREE.SpotLight(0xf2f6ff, 3.8);
    centerSpot.position.set(cx, 4.3, cz);
    centerSpot.target.position.set(cx, 0, cz);
    centerSpot.angle = Math.PI / 3.8;
    centerSpot.penumbra = 0.45;
    centerSpot.distance = 15;
    // ОПТИМИЗАЦИЯ: castShadow=false снижает нагрузку на GPU-процесс Chromium.
    // Shadow map для SpotLight пересчитывается каждый кадр и конкурирует с MediaPlayer
    // за GPU-поток → rVFC throttle → видео "идёт медленнее". Тени в этом зале не критичны.
    centerSpot.castShadow = false;
    scene.add(centerSpot);
    scene.add(centerSpot.target);

    projectorLight = new THREE.SpotLight(0xdde8fa, 2.2);
    projectorLight.position.set(cx, 3.8, cz + 1.0);
    projectorLight.target.position.set(cx, 2.25, cz + 7.74);
    projectorLight.angle = Math.PI / 4.2;
    projectorLight.penumbra = 0.55;
    scene.add(projectorLight);
    scene.add(projectorLight.target);

    const particleCount = 450;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      const rad = 0.2 + Math.random() * 2.5;
      const ang = Math.random() * Math.PI * 2;
      positions[i * 3 + 0] = cx + Math.cos(ang) * rad;
      positions[i * 3 + 1] = 0.2 + Math.random() * 2.8;
      positions[i * 3 + 2] = cz + Math.sin(ang) * rad;

      velocities[i * 3 + 0] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 1] = 0.005 + Math.random() * 0.025;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMat = new THREE.PointsMaterial({
      color: 0xe6f0ff,
      size: 0.05,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthTest: true
    });

    glitchParticles = new THREE.Points(particleGeo, particleMat);
    scene.add(glitchParticles);
    glitchParticles.userData = { velocities };

    // Пустой мрачный зал: только пол едва заметно разгорается белым и снова тускнеет
    {
      const maskCv = document.createElement('canvas');
      maskCv.width = maskCv.height = 256;
      const mctx = maskCv.getContext('2d');
      const g = mctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, 256, 256);
      floorGlowMat = new THREE.MeshBasicMaterial({
        color: 0xe8eef8,
        map: new THREE.CanvasTexture(maskCv),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), floorGlowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(cx, 0.06, cz);
      scene.add(glow);
    }

    // Место для танца в центре зала: едва заметное кольцо на полу
    {
      danceRingMat = new THREE.MeshBasicMaterial({
        color: 0xf0d8ff, transparent: true, opacity: 0.12,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(DANCE_RADIUS - 0.08, DANCE_RADIUS, 64), danceRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, 0.065, cz);
      scene.add(ring);
    }
    initDanceUI();

    window.addEventListener('click', startVideoOnUserGesture);
    window.addEventListener('keydown', startVideoOnUserGesture);

    // Хук для диагностики из консоли: window.__danceDebug()
    window.__danceDebug = () => ({
      updates: textureUpdateCount,
      currentTime: videoEl ? videoEl.currentTime : null,
      paused: videoEl ? videoEl.paused : null,
      readyState: videoEl ? videoEl.readyState : null,
      hasRVFC: videoEl ? 'requestVideoFrameCallback' in videoEl : false
    });
  }

  function startVideoOnUserGesture() {
    // во время танца звук экрана приглушён (MemoryManager.playVideoScene)
    if (window.MemoryManager && window.MemoryManager.isCutscene()) return;
    if (videoEl && videoEl.muted) videoEl.muted = false;
  }

  // ------------------------------------------------------------------------------------------
  // ТАНЕЦ: в центре зала [E] «Танцевать» -> гаснет свет -> видео vid/letsdance.mp4 от первого лица
  // -> свет загорается, игрок стоит там же. Можно повторять.
  // ------------------------------------------------------------------------------------------
  const DANCE_VIDEO = 'vid/letsdance.mp4';
  const DANCE_RADIUS = 1.7;
  let danceRingMat = null;
  let danceVideo = null;
  let dancePrompt = null;
  let nearCenter = false;

  function initDanceUI() {
    const st = document.createElement('style');
    st.textContent = `
      #dance-prompt { display: none; position: absolute; top: 55%; left: 50%; transform: translateX(-50%);
        background: rgba(14, 10, 20, 0.9); border: 1px solid #d9a6ff; box-shadow: 0 0 15px rgba(217, 166, 255, 0.35);
        color: #f0dcff; padding: 8px 18px; font-size: 13px; letter-spacing: 2px; text-transform: uppercase;
        pointer-events: none; z-index: 15; white-space: nowrap; }
    `;
    document.head.appendChild(st);

    dancePrompt = document.createElement('div');
    dancePrompt.id = 'dance-prompt';
    dancePrompt.textContent = '[ E ] ТАНЦЕВАТЬ';
    document.body.appendChild(dancePrompt);

    if (window.MemoryManager && window.MemoryManager.makeSceneVideo) {
      danceVideo = window.MemoryManager.makeSceneVideo(DANCE_VIDEO);
    }
  }

  // [E] в центре зала — сразу начинается танец (на телефоне — кнопка E: это жест, видео идёт со звуком)
  function onInteract() {
    if (!nearCenter || !danceVideo || !window.MemoryManager) return false;
    window.MemoryManager.playVideoScene({ video: danceVideo, dimMs: 2200, relightMs: 2600, keepMusic: true });
    return true;
  }

  function updateDanceSpot(t, camera) {
    if (!camera || !dancePrompt) return;
    const dx = camera.position.x - roomCenter.x;
    const dz = camera.position.z - roomCenter.z;
    const cut = window.MemoryManager && window.MemoryManager.isCutscene();
    const metro = window.MetroStation && window.MetroStation.isActive && window.MetroStation.isActive();
    nearCenter = !cut && !metro && camera.position.y < 3 && dx * dx + dz * dz < DANCE_RADIUS * DANCE_RADIUS;
    const d = nearCenter ? 'block' : 'none';
    if (dancePrompt.style.display !== d) dancePrompt.style.display = d;
    if (danceRingMat) danceRingMat.opacity = (nearCenter ? 0.3 : 0.1) + Math.sin(t * 2.2) * 0.05;
  }

  function update(delta, time, camera) {
    const t = time * 0.001;
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    updateDanceSpot(t, camera);

    if (camera) {
      const isNear = window.VideoOptimizer.managePlayback(videoEl, screenPos, camera, 24.0);
      if (isNear) {
        // rVFC + счётчик декодированных кадров через VideoOptimizer.
        // (Прежний "safety net" по currentTime убран: в Chrome currentTime меняется
        // каждый кадр rAF и заставлял перезаливать видео в GPU на каждом кадре.)
        if (videoSync) videoSync.update();
        if (videoEl.currentTime !== lastDanceTime) {
          lastDanceTime = videoEl.currentTime;
          textureUpdateCount++;
        }
      }
    }

    // Медленное «дыхание» света пола: разгорается ~3 с, тускнеет ~7 с, пауза
    if (floorGlowMat) {
      const cycle = (t % 14.0);
      let k = 0;
      if (cycle < 3.0) k = cycle / 3.0;
      else if (cycle < 10.0) k = 1.0 - (cycle - 3.0) / 7.0;
      floorGlowMat.opacity = 0.16 * k * k;
    }

    if (centerSpot) {
      centerSpot.intensity = 3.6 + Math.sin(t * 8.0) * 0.25 + (Math.random() > 0.94 ? 0.35 : 0);
    }
    if (projectorLight) {
      projectorLight.intensity = 2.0 + Math.sin(t * 6.5) * 0.2;
    }

    if (glitchParticles) {
      const pos = glitchParticles.geometry.attributes.position.array;
      const vels = glitchParticles.userData.velocities;
      const count = pos.length / 3;

      for (let i = 0; i < count; i++) {
        pos[i * 3 + 0] += vels[i * 3 + 0] + Math.sin(t * 2.0 + i) * 0.005;
        pos[i * 3 + 1] += vels[i * 3 + 1];
        pos[i * 3 + 2] += vels[i * 3 + 2] + Math.cos(t * 2.0 + i) * 0.005;

        if (pos[i * 3 + 1] > 3.4) {
          pos[i * 3 + 1] = 0.2;
          const rad = 0.2 + Math.random() * 2.5;
          const ang = Math.random() * Math.PI * 2;
          pos[i * 3 + 0] = cx + Math.cos(ang) * rad;
          pos[i * 3 + 2] = cz + Math.sin(ang) * rad;
        }
      }
      glitchParticles.geometry.attributes.position.needsUpdate = true;
    }

    if (videoEl && screenPos && camera) {
      const dVideo = camera.position.distanceTo(screenPos);
      const maxVideoDist = 16.0;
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

  return { init, update, startVideoOnUserGesture, onInteract };
})();