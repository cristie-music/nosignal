/**
 * ============================================================================
 * МОДУЛЬ ЗВУКА И ДИНАМИЧЕСКОГО САУНДТРЕКА (100/100)
 * ============================================================================
 * - Централизованное управление громкостью ambient_main.wav без дублирующих треков.
 * - В театральном зале [5] фоновая музыка звучит громко (0.65).
 * - В коридорах комплекса фоновая музыка играет на стандартном уровне (0.50).
 * - В библиотеке [16] фоновая музыка гарантированно и плавно затихает до 3% (0.03),
 *   освобождая звуковое пространство для граммофона monolog.wav и атмосферных звуков.
 * - В Твин Пикс [4], Галерее [15] и Радио [9] включаются их персональные зональные треки.
 */
window.AudioManager = (function () {
  let isStarted = false;

  const AUDIO_CONFIG = {
    // Главная фоновая тема комплекса (единственный инстанс ambient_main.wav)
    globalAmbience: {
      url: 'ambient_main.wav',
      normalVolume: 0.50, // В коридорах
      theatreVolume: 0.65, // В театральном зале [5]
      duckedVolume: 0.03  // В библиотеке [16] и тихих комнатах (3%)
    },
    // Зоны комплекса
    zones: [
      // 1. Театральный зал [5] - здесь эмбиент играет на повышенной громкости 65%
      {
        id: 'room_5_theatre',
        name: 'Сцена и театральный зал [5]',
        url: '', // Использует globalAmbience на повышенной громкости theatreVolume
        isTheatre: true,
        bounds: { minX: -23.5, maxX: 22.0, minZ: -24.0, maxZ: -5.0 }
      },
      // 2. Твин Пикс комната [4]
      {
        id: 'room_4_twinpeaks',
        name: 'Твин Пикс комната [4]',
        url: 'twin_peaks.wav',
        targetVolume: 0.70,
        bounds: { minX: -7.0, maxX: 7.0, minZ: 21.0, maxZ: 35.0 }
      },
      // 3. Комната с радиоволной [9]
      {
        id: 'room_9_radio',
        name: 'Комната с радиоволной [9]',
        url: 'radio_signal.wav',
        targetVolume: 0.60,
        bounds: { minX: -21.0, maxX: -11.0, minZ: 37.0, maxZ: 47.0 }
      },
      // 4. Галерея Твин Пикс [15]
      {
        id: 'room_15_gallery',
        name: 'Галерея Твин Пикс [15]',
        url: 'twin_peaks.wav',
        targetVolume: 0.70,
        bounds: { minX: 29.0, maxX: 55.0, minZ: 10.0, maxZ: 36.0 }
      },
      // 5. Проекторная с пианино [13] (тишина, эмбиент 3%)
      {
        id: 'room_13_projector',
        name: 'Проекторная с пианино [13]',
        url: '',
        targetVolume: 0,
        bounds: { minX: -2.6, maxX: 3.6, minZ: 2.8, maxZ: 9.75 }
      },
      // 6. Стеклянная будка [7] (тишина, эмбиент 3%)
      {
        id: 'room_7_tank',
        name: 'Стеклянная будка [7]',
        url: '',
        targetVolume: 0,
        bounds: { minX: 4.8, maxX: 11.5, minZ: 14.5, maxZ: 21.2 }
      },    
      // 7. Крипта [6] (тишина, эмбиент 3%)
      {
        id: 'room_6_crypt',
        name: 'Крипта [6]',
        url: '',
        targetVolume: 0,
        bounds: { minX: 4.8, maxX: 11.5, minZ: 2.8, maxZ: 9.75 }
      },
      // 8. ГОТИЧЕСКАЯ БИБЛИОТЕКА [16] (полное затихание эмбиента до 3%)
      {
        id: 'room_16_library',
        name: 'Готическая библиотека [16]',
        url: '', // Тишина для чистого звука граммофона monolog.wav
        targetVolume: 0,
        // Охватывает как основной зал 65х22м, так и соединительный проход
        bounds: { minX: -25.0, maxX: 40.0, minZ: -49.0, maxZ: -24.0 }
      },
      // 9. Комната «Плюшевый АД» [17] (эмбиент 3%, чтобы не мешать плееру iPod)
      {
        id: 'room_17_plush',
        name: 'Плюшевый АД [17]',
        url: '',
        targetVolume: 0,
        bounds: { minX: -37.1, maxX: -29.1, minZ: -15.5, maxZ: -4.5 }
      }
    ]
  };

  let globalAudio = null;
  const zoneTracks = [];
  let currentActiveZoneId = null;

  function init() {
    globalAudio = new Audio(AUDIO_CONFIG.globalAmbience.url);
    globalAudio.loop = true;
    globalAudio.volume = 0;

    AUDIO_CONFIG.zones.forEach((z) => {
      if (z.url) {
        const audioEl = new Audio(z.url);
        audioEl.loop = true;
        audioEl.volume = 0;
        audioEl.addEventListener('error', () => {
          console.warn(`[AudioManager] Файл трека ${z.url} для зоны ${z.name} не найден.`);
        });
        zoneTracks.push({ data: z, el: audioEl, targetVol: 0 });
      } else {
        zoneTracks.push({ data: z, el: null, targetVol: 0 });
      }
    });
  }

  function startPlayback() {
    if (isStarted) return;
    isStarted = true;

    if (globalAudio) {
      globalAudio.play().then(() => {
        fadeTo(globalAudio, AUDIO_CONFIG.globalAmbience.normalVolume, 2.0);
      }).catch((e) => {
        console.warn('Файл ambient_main.wav заблокирован или не найден:', e);
      });
    }

    zoneTracks.forEach((t) => {
      if (t.el) {
        t.el.play().then(() => {
          t.el.volume = 0;
        }).catch(() => {});
      }
    });
  }

  // Плавное интерполирование громкости без щелчков и наложений
  function fadeTo(audioEl, targetVol, durationSec = 1.5) {
    if (!audioEl) return;
    const startVol = audioEl.volume;
    const startTime = performance.now();
    const durationMs = durationSec * 1000;

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1.0);
      audioEl.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress));

      if (progress < 1.0) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  function setGalleryTrack(newUrl, newVolume = 0.65) {
    const galleryTrack = zoneTracks.find(t => t.data.id === 'room_15_gallery');
    if (galleryTrack && galleryTrack.el) {
      galleryTrack.el.pause();
      galleryTrack.el.src = newUrl;
      galleryTrack.data.url = newUrl;
      galleryTrack.data.targetVolume = newVolume;
      galleryTrack.el.load();

      if (isStarted) {
        galleryTrack.el.play().then(() => {
          if (currentActiveZoneId === 'room_15_gallery') {
            fadeTo(galleryTrack.el, newVolume, 1.5);
          } else {
            galleryTrack.el.volume = 0;
          }
        }).catch(() => {});
      }
    }
  }

  function update(camera) {
    if (!isStarted) return;

    const px = camera.position.x;
    const pz = camera.position.z;

    let activeZone = null;
    for (let i = 0; i < zoneTracks.length; i++) {
      const b = zoneTracks[i].data.bounds;
      // Если игрок находится внутри прямоугольника зоны
      if (px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ) {
        activeZone = zoneTracks[i];
        break;
      }
    }

    const newZoneId = activeZone ? activeZone.data.id : null;

    if (newZoneId !== currentActiveZoneId) {
      currentActiveZoneId = newZoneId;

      if (activeZone) {
        // 1. Поведение главного фонового трека:
        if (activeZone.data.isTheatre) {
          // В зале [5] делаем эмбиент громче (65%)
          fadeTo(globalAudio, AUDIO_CONFIG.globalAmbience.theatreVolume, 1.8);
        } else {
          // В библиотеке [16], Твин Пикс [4], Крипте [6] и др. — глушим до 3%!
          fadeTo(globalAudio, AUDIO_CONFIG.globalAmbience.duckedVolume, 1.5);
        }

        // 2. Поведение зональной музыки:
        zoneTracks.forEach((t) => {
          if (t === activeZone && t.el) {
            fadeTo(t.el, t.data.targetVolume, 2.0);
          } else if (t.el) {
            fadeTo(t.el, 0, 1.5);
          }
        });
      } else {
        // Вышли в нейтральный коридор: эмбиент возвращается на штатные 50%
        fadeTo(globalAudio, AUDIO_CONFIG.globalAmbience.normalVolume, 2.0);

        zoneTracks.forEach((t) => {
          if (t.el) fadeTo(t.el, 0, 1.5);
        });
      }
    }
  }

  // Элементы фоновой музыки (эмбиент + зональные треки) — их не глушат сюжетные видео без звука (танец)
  function getMusicElements() {
    const list = [];
    if (globalAudio) list.push(globalAudio);
    zoneTracks.forEach((t) => { if (t.el) list.push(t.el); });
    return list;
  }

  return { init, startPlayback, update, setGalleryTrack, getMusicElements };
})();