/**
 * Комната [17] «ПЛЮШЕВЫЙ АД»
 * Вход: открытая дверь 101 в западной стене красного коридора [1] (рядом с театральным залом [5]).
 * - Компьютерный стол с Pentium III, белым CRT-монитором, клавиатурой и мышью.
 *   [E] — сесть за компьютер: внутри iframe запускается Windows 95 (pc/index.html, эмулятор v86).
 *   Выход: [ESC] (если мышь захвачена Windows 95 — первый ESC освобождает мышь, второй — выход)
 *   или кнопка «ВСТАТЬ ИЗ-ЗА КОМПЬЮТЕРА». Эмулятор ставится на паузу и продолжает работу при возвращении.
 * - Шкаф: [E] открывает / закрывает дверцы, внутри стоит скелет.
 * - Кровать с розовым бельём, тумбочка с плеером iPod (pl/song.mp3, обложка pl/ep-cover-1.png)
 *   и запиской (pl/nt1.txt).
 * - Плакаты из папки pl: [E] — записка с текстом из одноимённого .txt.
 * - Обои с кошачьими лапками и кошками, надпись «Плюшевый АД».
 * - Телевизор 90-х: [E] включить, затем [E] — пульт (каналы = видео tv/1.mp4, tv/2.mp4, ... со звуком,
 *   громкость, выключение) и «ПОИГРАТЬ В ДЕНДИ» — NES-эмулятор (dendy/index.html) с выбором картриджа
 *   из папки nes. Выход из Денди — [ESC] или кнопка, игра ставится на паузу.
 * - Тумбочка с умной колонкой, из которой идёт голографическая проекция девушки (видео ad/girldance1.mp4).
 * - После 80% воспоминаний: тёмный красный свет, красная проекция alternategirl.mp4, красный экран телевизора,
 *   красная неоновая надпись, кровавые следы босых ног от двери к шкафу, лужа и отпечатки ладоней на стене.
 * - Пачка чипсов на кровати, банки «Балтики 9» на полу и на столе (E — надпись), хот-дог на тарелке.
 * - На полу плюшевый слоник Дамбо с распоротым брюхом, пух вокруг и кухонный нож.
 * - Колонка «Алиса»: [E] — меню вопросов (alice/*.wav, музыка alice/music-on.mp3 — слышно только рядом).
 *   После 80%: «Алиса?» (alice/music-on2.mp3) и «выключи музыку».
 * - Напольное зеркало в северо-западном углу: [E] — надпись и видео-«отражение» pl/shadow*.mp4 по очереди.
 * - После 80% также: мишка без головы у слоника, кровь на кровати, iPod — ep-cover-2.png / song2.mp3,
 *   тумбочка открывается (нож и записка pl/nt2.txt).
 * - Ноутбук на кровати: [E] — DAW «PL Studio» в духе FL Studio (daw/index.html): Channel rack, Piano roll,
 *   Playlist, Mixer, сохранение в браузере и экспорт WAV. Выход — [ESC]; запущенный трек продолжает играть
 *   в комнате и затихает с расстоянием. Экран ноутбука показывает текущий паттерн.
 */
window.Room17 = (function () {
  // Внутренние границы комнаты (восточная стена — западная стена коридора [1], X = -29.1)
  const ROOM = { minX: -37.1, maxX: -29.1, minZ: -15.5, maxZ: -4.5, h: 3.2 };
  const DOOR_Z = -10.0;
  const DOOR_HALF = 0.75;
  const TV_Z = -13.3;          // телевизор у восточной стены, южнее двери
  const CHAIR_Z = -7.3;        // тумбочка с умной колонкой и проекцией девушки у западной стены

  const POSTERS = [
    { file: 'morrowind', title: 'MORROWIND' },
    { file: 'wow', title: 'WORLD OF WARCRAFT' },
    { file: 'nirvana', title: 'NIRVANA' },
    { file: 'disturbed', title: 'DISTURBED' },
    { file: 'silenthill', title: 'SILENT HILL' },
    { file: 'mafia', title: 'MAFIA' },
    { file: 'dukalis', title: 'ДУКАЛИС' }
  ];

  const interactables = [];
  const hitMeshes = [];
  const raycaster = new THREE.Raycaster();
  raycaster.far = 2.8;
  const screenCenter = new THREE.Vector2(0, 0);
  let hovered = null;

  // Шкаф
  let wardrobeOpen = false;
  let wardrobeDoorL = null;
  let wardrobeDoorR = null;
  let wardrobeAngle = 0;

  // Компьютер
  let monitorCanvas = null;
  let monitorTex = null;
  let pcIframe = null;
  let pcLastUnlockTime = 0;

  // iPod
  const ipodPos = new THREE.Vector3(-36.85, 0.682, -11.8); // верх крышки тумбочки — Y 0.67
  let songAudio = null;
  let songError = false;
  let ipodScreenCanvas = null;
  let ipodScreenTex = null;
  let coverDrawnToWorld = false;

  // Текущее открытое окно: null | 'pc' | 'ipod' | 'note'
  let activeUI = null;
  let controlsRef = null;
  const textCache = {};

  let uiPrompt = null;
  let nightstandDrawer = null;
  let wardrobeDef = null;
  let nightstandShakeUntil = 0;

  // Телевизор
  const tvVideo = document.createElement('video');
  let tvVideoTex = null, tvScreen = null, tvOffMat = null, tvOnMat = null, tvNoiseMat = null, tvAvMat = null, tvLedMat = null;
  let tvSync = null;
  let tvOn = false;
  let tvMode = 'tv';            // 'tv' — каналы из папки tv, 'av' — картинка с Денди
  let tvChannels = null;        // ['1.mp4', '2.mp4', ...]
  let tvChannel = 0;
  let tvVolume = 0.8;
  let tvStaticUntil = 0;
  let noiseCanvas = null, noiseTex = null, noiseAudioCtx = null;
  let osdCanvas = null, osdTex = null, osdMesh = null, osdUntil = 0;
  let avCanvas = null, avTex = null;
  const tvScreenWorld = new THREE.Vector3();
  let dendyIframe = null;

  // Ноутбук с DAW на кровати
  const laptopPos = new THREE.Vector3(-35.62, 0.8, -10.95);
  let dawIframe = null, laptopCanvas = null, laptopTex = null, laptopDrawAt = 0, laptopLastKey = '';

  // Девушка в кресле
  let girlVideo = null, girlSync = null;
  let speakerRingMat = null, speakerBeamMat = null, girlMatRef = null;
  const girlWorldPos = new THREE.Vector3();

  // После 80% воспоминаний комната становится «красной» (см. awaken)
  let awakened = false;
  let roomMainLight = null, roomDeskLight = null, roomLampMat = null, tvRedLight = null;
  let roomCeilMat = null, roomWallpaperMat = null;
  const garlandMats = [];
  let signMatRef = null, sceneRef = null;

  // Умная колонка «Алиса»: меню вопросов, голос и музыка звучат только рядом с колонкой
  const alicePos = new THREE.Vector3(ROOM.minX + 0.32, 0.8, CHAIR_Z);
  let aliceVoice = null, aliceMusic = null;
  const ALICE_QUESTIONS = [
    { text: 'Алиса, как дела?', voice: 'kak-dela.wav' },
    { text: 'Алиса, я существую?', voice: 'ya.wav' },
    { text: 'Алиса, где я?', voice: 'gde.wav' },
    { text: 'Алиса, включи музыку!', music: 'music-on.mp3' },
    { text: 'Алиса, выключи музыку! Хватит!', voice: 'music-off.wav', stopMusic: true }
  ];
  const ALICE_QUESTIONS_AWAKE = [
    { text: 'Алиса?', music: 'music-on2.mp3' },
    { text: 'Алиса, выключи музыку! Хватит!', voice: 'music-off.wav', stopMusic: true }
  ];

  // Напольное зеркало: при взаимодействии в нём по очереди проигрываются pl/shadow*.mp4 (720×1280)
  const MIRROR_VIDEOS = ['shadow.mp4', 'shadow2.mp4', 'shadow3.mp4', 'shadow4.mp4'];
  const mirrorPos = new THREE.Vector3(-36.45, 1.0, -5.0);
  let mirrorVideo = null, mirrorTex = null, mirrorSync = null, mirrorScreen = null;
  let mirrorIndex = 0, mirrorPlaying = false;

  // Тумбочка у кровати: после 80% воспоминаний открывается (ящик с ножом и запиской nt2)
  let nightstandOpen = false, drawerAmount = 0;
  let drawerGroup = null, drawerContents = null, drawerCollider = null;
  let iPodSongFile = 'pl/song.mp3', iPodCoverFile = 'pl/ep-cover-1.png';
  let iPodSongTitle = null;   // если null — название берётся из имени файла

  // Появляются после 80% воспоминаний
  let brokenBear = null, bedGroup = null;

  // ==========================================================================
  // ТЕКСТУРЫ
  // ==========================================================================
  function drawPaw(ctx, x, y, s, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.42, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    const toes = [[-0.42, -0.12], [-0.15, -0.38], [0.15, -0.38], [0.42, -0.12]];
    toes.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.ellipse(tx * s, ty * s, s * 0.14, s * 0.18, tx * 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawCat(ctx, x, y, s, color, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = color;
    // Тело
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.42, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Голова
    ctx.beginPath();
    ctx.arc(0, -s * 0.32, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Уши
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.42); ctx.lineTo(-s * 0.22, -s * 0.78); ctx.lineTo(-s * 0.04, -s * 0.56);
    ctx.moveTo(s * 0.28, -s * 0.42); ctx.lineTo(s * 0.22, -s * 0.78); ctx.lineTo(s * 0.04, -s * 0.56);
    ctx.fill();
    // Хвост
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.35, s * 0.7);
    ctx.quadraticCurveTo(s * 0.95, s * 0.6, s * 0.75, s * 0.05);
    ctx.stroke();
    // Глаза
    ctx.fillStyle = '#fff4f8';
    ctx.beginPath(); ctx.arc(-s * 0.11, -s * 0.34, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.11, -s * 0.34, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function createWallpaperTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f6d3df';
    ctx.fillRect(0, 0, 512, 512);

    // Тонкие вертикальные полосы
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 20, 512);

    // Кошки (сетка с шагом 256 — бесшовно)
    drawCat(ctx, 70, 110, 70, '#d23c6c', false);
    drawCat(ctx, 330, 370, 70, '#c42a58', true);

    // Лапки — дорожки шагов
    const paws = [
      [180, 60, -0.5], [215, 100, -0.3], [200, 150, -0.6], [238, 190, -0.4],
      [420, 40, 0.4], [455, 80, 0.6], [440, 130, 0.3],
      [60, 290, 0.2], [95, 330, 0.5], [80, 385, 0.1], [118, 430, 0.4],
      [300, 230, -0.9], [345, 250, -1.1], [390, 240, -0.8],
      [470, 300, 0.1], [455, 470, -0.3], [230, 470, 0.7], [180, 330, -0.2]
    ];
    paws.forEach(([x, y, r], i) => {
      drawPaw(ctx, x, y, 22, r, i % 3 === 0 ? '#b8173f' : '#e0507e');
    });

    // Маленькие сердечки
    ctx.fillStyle = 'rgba(200, 30, 80, 0.55)';
    [[150, 230], [380, 160], [30, 470], [270, 30], [500, 220]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.moveTo(x, y + 5);
      ctx.bezierCurveTo(x - 10, y - 5, x - 5, y - 12, x, y - 5);
      ctx.bezierCurveTo(x + 5, y - 12, x + 10, y - 5, x, y + 5);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function createWoodFloorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    const boardH = 64;
    for (let y = 0; y < 512; y += boardH) {
      const offset = (y / boardH) % 2 === 0 ? 0 : 180;
      for (let x = -offset; x < 512; x += 360) {
        const l = 52 + Math.floor(Math.random() * 14);
        ctx.fillStyle = `rgb(${l + 70}, ${l + 30}, ${l})`;
        ctx.fillRect(x, y, 360, boardH);
        ctx.strokeStyle = 'rgba(40, 20, 10, 0.25)';
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          const gy = y + 8 + g * 9 + Math.random() * 4;
          ctx.moveTo(x, gy);
          ctx.bezierCurveTo(x + 120, gy + 3, x + 240, gy - 3, x + 360, gy);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(30, 15, 8, 0.6)';
        ctx.fillRect(x, y, 2, boardH);
      }
      ctx.fillStyle = 'rgba(30, 15, 8, 0.6)';
      ctx.fillRect(0, y, 512, 2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createRugTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f48fb1';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const l = Math.random();
      ctx.fillStyle = l > 0.5 ? 'rgba(255, 220, 235, 0.35)' : 'rgba(200, 60, 110, 0.25)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(128, 128, 100, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 128, 70, 0, Math.PI * 2); ctx.stroke();
    drawPaw(ctx, 128, 128, 60, 0, 'rgba(255, 255, 255, 0.55)');
    return new THREE.CanvasTexture(cv);
  }

  function createDuvetTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#e4568c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ffd3e4';
    for (let y = 16; y < 256; y += 42) {
      for (let x = ((y / 42) % 2) * 21 + 10; x < 256; x += 42) {
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.bezierCurveTo(-10, -3, -5, -11, 0, -4);
        ctx.bezierCurveTo(5, -11, 10, -3, 0, 6);
        ctx.fill();
        ctx.restore();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  // red = true — вариант после пробуждения: красный неон
  function createSignTexture(red) {
    const C = red
      ? { outer: '#ff2a12', inner: '#3a0000', top: '#ff6a50', bottom: '#c00000', drip: '#8a0000', heart: '#ff1a0a', heartSmall: '#ff5a40' }
      : { outer: '#ffffff', inner: '#7a0d2c', top: '#ff7eb3', bottom: '#d6155a', drip: '#b3123f', heart: '#ff5c93', heartSmall: '#ffb3cf' };
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 300;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 1024, 300);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 120px "Comic Sans MS", "Segoe Print", "Trebuchet MS", cursive';
    ctx.lineJoin = 'round';

    if (red) { ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 28; }   // неоновое свечение
    ctx.lineWidth = 22;
    ctx.strokeStyle = C.outer;
    ctx.strokeText('Плюшевый АД', 512, 140);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 9;
    ctx.strokeStyle = C.inner;
    ctx.strokeText('Плюшевый АД', 512, 140);
    const grad = ctx.createLinearGradient(0, 80, 0, 200);
    grad.addColorStop(0, C.top);
    grad.addColorStop(1, C.bottom);
    ctx.fillStyle = grad;
    ctx.fillText('Плюшевый АД', 512, 140);

    // Капли под «АД»
    ctx.fillStyle = C.drip;
    [[760, 190, 40], [812, 192, 64], [858, 188, 30], [905, 192, 52]].forEach(([x, y, len]) => {
      ctx.fillRect(x - 4, y, 8, len);
      ctx.beginPath(); ctx.arc(x, y + len, 7, 0, Math.PI * 2); ctx.fill();
    });

    // Сердечки по бокам
    const heart = (x, y, s, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y + s * 0.6);
      ctx.bezierCurveTo(x - s, y - s * 0.2, x - s * 0.5, y - s, x, y - s * 0.4);
      ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.2, x, y + s * 0.6);
      ctx.fill();
    };
    heart(60, 140, 40, C.heart);
    heart(964, 140, 40, C.heart);
    heart(120, 70, 18, C.heartSmall);
    heart(905, 60, 18, C.heartSmall);

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  function drawWin95Desktop(ctx, w, h) {
    ctx.fillStyle = '#008080';
    ctx.fillRect(0, 0, w, h);
    const icon = (x, y, label, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 14, y, 28, 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = '11px Tahoma, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 28, y + 38);
    };
    icon(14, 16, 'Мой компьютер', '#c0c0c0');
    icon(14, 76, 'Корзина', '#9ab0b0');
    icon(14, 136, 'Internet', '#3a7bd5');
    // Панель задач
    ctx.fillStyle = '#c0c0c0';
    ctx.fillRect(0, h - 28, w, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, h - 28, w, 2);
    ctx.fillStyle = '#c0c0c0';
    ctx.fillRect(3, h - 24, 64, 21);
    ctx.strokeStyle = '#000';
    ctx.strokeRect(3.5, h - 23.5, 64, 20);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 12px Tahoma, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Пуск', 26, h - 9);
    ctx.fillStyle = '#d33'; ctx.fillRect(9, h - 20, 6, 6);
    ctx.fillStyle = '#3c3'; ctx.fillRect(15, h - 20, 6, 6);
    ctx.fillStyle = '#33d'; ctx.fillRect(9, h - 14, 6, 6);
    ctx.fillStyle = '#dd3'; ctx.fillRect(15, h - 14, 6, 6);
    ctx.fillStyle = '#000';
    ctx.font = '12px Tahoma, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('23:47', w - 10, h - 9);
  }

  function applyCrtLook(ctx, w, h) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function createMonitorTexture() {
    monitorCanvas = document.createElement('canvas');
    monitorCanvas.width = 512; monitorCanvas.height = 384;
    const ctx = monitorCanvas.getContext('2d');
    drawWin95Desktop(ctx, 512, 384);
    applyCrtLook(ctx, 512, 384);
    monitorTex = new THREE.CanvasTexture(monitorCanvas);
    return monitorTex;
  }

  function createTowerFrontTexture() {
    const cv = document.createElement('canvas');
    cv.width = 192; cv.height = 432;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#e6e1d3';
    ctx.fillRect(0, 0, 192, 432);
    // CD-ROM
    ctx.fillStyle = '#d6d0c0'; ctx.fillRect(14, 30, 164, 40);
    ctx.strokeStyle = '#9d9786'; ctx.strokeRect(14.5, 30.5, 164, 40);
    ctx.fillStyle = '#5a5a5a'; ctx.fillRect(24, 48, 110, 3);
    ctx.fillStyle = '#9d9786'; ctx.fillRect(150, 56, 18, 7);
    // Пустой отсек 5.25"
    ctx.strokeRect(14.5, 80.5, 164, 40);
    // Дисковод 3.5"
    ctx.strokeRect(44.5, 140.5, 104, 26);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(56, 152, 80, 4);
    // Наклейка Pentium III
    ctx.fillStyle = '#1b2f8f'; ctx.fillRect(40, 220, 112, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('intel inside', 96, 240);
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('pentium', 96, 262);
    ctx.font = 'bold 22px "Times New Roman", serif';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText('III', 96, 284);
    // Кнопки и индикаторы
    ctx.fillStyle = '#cfc9b8';
    ctx.beginPath(); ctx.arc(96, 345, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a8474'; ctx.stroke();
    ctx.fillStyle = '#2cff6a'; ctx.fillRect(66, 380, 10, 5);
    ctx.fillStyle = '#ffb02c'; ctx.fillRect(116, 380, 10, 5);
    // Решётка внизу
    ctx.fillStyle = '#bdb7a6';
    for (let y = 400; y < 425; y += 5) ctx.fillRect(30, y, 132, 2);
    return new THREE.CanvasTexture(cv);
  }

  function createKeyboardTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 180;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#e9e5da';
    ctx.fillRect(0, 0, 512, 180);
    ctx.fillStyle = '#f8f6f0';
    ctx.strokeStyle = '#b5b0a2';
    const rows = [15, 14, 13, 12];
    for (let r = 0; r < 5; r++) {
      const count = r < 4 ? rows[r] : 1;
      for (let k = 0; k < count; k++) {
        const kw = r === 4 ? 200 : 24;
        const x = r === 4 ? 120 : 12 + k * 27 + r * 6;
        const y = 14 + r * 30;
        ctx.fillRect(x, y, kw, 24);
        ctx.strokeRect(x + 0.5, y + 0.5, kw, 24);
      }
    }
    // Цифровой блок
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k < 4; k++) {
        ctx.fillRect(420 + k * 22, 14 + r * 30, 18, 24);
        ctx.strokeRect(420.5 + k * 22, 14.5 + r * 30, 18, 24);
      }
    }
    return new THREE.CanvasTexture(cv);
  }

  function createIpodScreenTexture() {
    ipodScreenCanvas = document.createElement('canvas');
    ipodScreenCanvas.width = 128; ipodScreenCanvas.height = 256;
    const ctx = ipodScreenCanvas.getContext('2d');
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, 0, 128, 256);
    // Экран
    ctx.fillStyle = '#9fb7c9';
    ctx.fillRect(14, 14, 100, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('iPod', 64, 58);
    drawIpodWheel(ctx);
    ipodScreenTex = new THREE.CanvasTexture(ipodScreenCanvas);
    return ipodScreenTex;
  }

  function drawIpodWheel(ctx) {
    ctx.fillStyle = '#dcdcdc';
    ctx.beginPath(); ctx.arc(64, 170, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f7f7';
    ctx.beginPath(); ctx.arc(64, 170, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#888';
    ctx.font = 'bold 9px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('MENU', 64, 138);
    ctx.fillText('▶❚❚', 64, 208);
  }

  function createNoteTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff6fa';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#f2a7c3';
    for (let y = 24; y < 128; y += 14) {
      ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(120, y); ctx.stroke();
    }
    ctx.strokeStyle = '#6b4a8a';
    ctx.lineWidth = 2;
    for (let y = 22; y < 110; y += 14) {
      ctx.beginPath();
      ctx.moveTo(14, y);
      for (let x = 14; x < 100 + Math.random() * 14; x += 6) ctx.lineTo(x, y - Math.random() * 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8336d';
    ctx.beginPath();
    ctx.moveTo(108, 112);
    ctx.bezierCurveTo(98, 103, 103, 95, 108, 102);
    ctx.bezierCurveTo(113, 95, 118, 103, 108, 112);
    ctx.fill();
    return new THREE.CanvasTexture(cv);
  }

  // ==========================================================================
  // ГЕОМЕТРИЯ
  // ==========================================================================
  function addCollider(minX, minY, minZ, maxX, maxY, maxZ) {
    window.WallBoxes = window.WallBoxes || [];
    const box = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));
    box._isRoom17 = true;
    window.WallBoxes.push(box);
  }

  // Плоскость с UV, растянутыми под физический размер (плитка обоев = tile метров)
  function tiledPlane(w, h, tile) {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
    }
    return geo;
  }

  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function registerInteractable(root, def) {
    // noMemory — предметы, появляющиеся после 80%: не меняют общее число воспоминаний
    if (window.MemoryManager && !def.noMemory) window.MemoryManager.register('room17:' + def.id);
    root.userData.r17 = def;
    def.root = root;
    interactables.push(def);
    hitMeshes.push(root);
  }

  function buildShell(scene) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161820, roughness: 0.95 });
    const T = 0.3;
    const H = ROOM.h + 0.15;
    const w = ROOM.maxX - ROOM.minX;  // 8
    const d = ROOM.maxZ - ROOM.minZ;  // 11
    const cx = (ROOM.minX + ROOM.maxX) / 2;
    const cz = (ROOM.minZ + ROOM.maxZ) / 2;

    // Наружные стены (тёмные блоки, как в остальном комплексе)
    box(w + T, H, T, wallMat, cx - T / 2, H / 2, ROOM.maxZ + T / 2, scene);
    box(w + T, H, T, wallMat, cx - T / 2, H / 2, ROOM.minZ - T / 2, scene);
    box(T, H, d + T * 2, wallMat, ROOM.minX - T / 2, H / 2, cz, scene);
    box(w + T, 0.15, d + T * 2, wallMat, cx - T / 2, ROOM.h + 0.075, cz, scene);
    addCollider(ROOM.minX - T, 0, ROOM.maxZ, ROOM.maxX, H, ROOM.maxZ + T);
    addCollider(ROOM.minX - T, 0, ROOM.minZ - T, ROOM.maxX, H, ROOM.minZ);
    addCollider(ROOM.minX - T, 0, ROOM.minZ - T, ROOM.minX, H, ROOM.maxZ + T);
    // Распахнутое полотно двери 101 (создаётся в corridor.js)
    addCollider(-30.4, 0, -10.9, ROOM.maxX + 0.02, 2.6, -10.62);

    // Пол (заходит под дверной проём коридора)
    const floorTex = createWoodFloorTexture();
    floorTex.repeat.set(w / 3, d / 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.06, cz);
    floor.receiveShadow = true;
    scene.add(floor);
    const sill = new THREE.Mesh(new THREE.PlaneGeometry(0.75, DOOR_HALF * 2),
      new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.7 }));
    sill.rotation.x = -Math.PI / 2;
    sill.position.set(ROOM.maxX + 0.36, 0.058, DOOR_Z);
    scene.add(sill);

    // Потолок
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: 0xfbe9f0, roughness: 0.95, emissive: 0x4a2a36, emissiveIntensity: 1.0 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, ROOM.h - 0.01, cz);
    scene.add(ceil);
    roomCeilMat = ceil.material;

    // Обои
    const wpTex = createWallpaperTexture();
    const wpMat = new THREE.MeshStandardMaterial({ map: wpTex, roughness: 0.9 });
    roomWallpaperMat = wpMat;
    const tile = 1.15;
    const ins = 0.01;
    const north = new THREE.Mesh(tiledPlane(w, ROOM.h, tile), wpMat);
    north.position.set(cx, ROOM.h / 2, ROOM.maxZ - ins);
    north.rotation.y = Math.PI;
    scene.add(north);
    const south = new THREE.Mesh(tiledPlane(w, ROOM.h, tile), wpMat);
    south.position.set(cx, ROOM.h / 2, ROOM.minZ + ins);
    scene.add(south);
    const west = new THREE.Mesh(tiledPlane(d, ROOM.h, tile), wpMat);
    west.position.set(ROOM.minX + ins, ROOM.h / 2, cz);
    west.rotation.y = Math.PI / 2;
    scene.add(west);
    // Восточная стена — с проёмом двери
    const doorTop = 2.75;
    const eastA = ROOM.maxZ - (DOOR_Z + DOOR_HALF); // от проёма до севера
    const eastB = (DOOR_Z - DOOR_HALF) - ROOM.minZ; // от юга до проёма
    const eA = new THREE.Mesh(tiledPlane(eastA, ROOM.h, tile), wpMat);
    eA.position.set(ROOM.maxX - ins, ROOM.h / 2, DOOR_Z + DOOR_HALF + eastA / 2);
    eA.rotation.y = -Math.PI / 2;
    scene.add(eA);
    const eB = new THREE.Mesh(tiledPlane(eastB, ROOM.h, tile), wpMat);
    eB.position.set(ROOM.maxX - ins, ROOM.h / 2, ROOM.minZ + eastB / 2);
    eB.rotation.y = -Math.PI / 2;
    scene.add(eB);
    const eTop = new THREE.Mesh(tiledPlane(DOOR_HALF * 2, ROOM.h - doorTop, tile), wpMat);
    eTop.position.set(ROOM.maxX - ins, (ROOM.h + doorTop) / 2, DOOR_Z);
    eTop.rotation.y = -Math.PI / 2;
    scene.add(eTop);

    // Белые плинтусы
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0xfdf6f9, roughness: 0.6 });
    box(w, 0.12, 0.03, skirtMat, cx, 0.12, ROOM.maxZ - 0.025, scene);
    box(w, 0.12, 0.03, skirtMat, cx, 0.12, ROOM.minZ + 0.025, scene);
    box(0.03, 0.12, d, skirtMat, ROOM.minX + 0.025, 0.12, cz, scene);
    box(0.03, 0.12, eastA, skirtMat, ROOM.maxX - 0.025, 0.12, DOOR_Z + DOOR_HALF + eastA / 2, scene);
    box(0.03, 0.12, eastB, skirtMat, ROOM.maxX - 0.025, 0.12, ROOM.minZ + eastB / 2, scene);

    // Пушистый ковёр
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.35, 40),
      new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 1.0 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-33.2, 0.07, -10.0);
    scene.add(rug);

    // Люстра-таблетка и тёплый розовый свет
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0f5, emissive: 0xffd6e6, emissiveIntensity: 1.0 });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.1, 24), lampMat);
    lamp.position.set(-33.4, ROOM.h - 0.06, -10.0);
    scene.add(lamp);
    const mainLight = new THREE.PointLight(0xffc4d8, 1.6, 7.5, 1.2);
    mainLight.position.set(-33.4, ROOM.h - 0.35, -10.0);
    scene.add(mainLight);
    roomMainLight = mainLight;
    roomLampMat = lampMat;

    // Гирлянда-сердечки над кроватью (только самосвечение, без источников света)
    const bulbColors = [0xff6fa5, 0xffd1e1, 0xff3d7f, 0xfff0a8];
    for (let i = 0; i < 18; i++) {
      const z = ROOM.minZ + 1.2 + i * 0.5;
      const sag = Math.sin((i / 17) * Math.PI) * 0.18;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6),
        new THREE.MeshBasicMaterial({ color: bulbColors[i % bulbColors.length] }));
      garlandMats.push(bulb.material);
      bulb.position.set(ROOM.minX + 0.06, ROOM.h - 0.25 - sag, z);
      scene.add(bulb);
    }

    // Надпись «Плюшевый АД» над кроватью
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.85),
      new THREE.MeshBasicMaterial({ map: createSignTexture(), transparent: true, depthWrite: false }));
    sign.position.set(ROOM.minX + 0.03, 2.35, -10.5);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
    signMatRef = sign.material;
  }

  // ==========================================================================
  // КРОВАВЫЕ СЛЕДЫ (появляются после пробуждения)
  // ==========================================================================
  // Капля/брызги вокруг точки
  function bloodSplat(ctx, x, y, r, rnd) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    const n = 5 + Math.floor(rnd() * 7);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * (1.1 + rnd() * 1.8);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.08 + rnd() * 0.22), 0, Math.PI * 2); ctx.fill();
    }
  }

  // Детерминированный псевдослучайный генератор — следы одинаковые при каждом запуске
  function makeRnd(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // Пол: 128 px на метр, x канваса = x мира от ROOM.minX, y канваса = z мира от ROOM.minZ
  function createFloorBloodTexture() {
    const PPM = 128;
    const w = ROOM.maxX - ROOM.minX, d = ROOM.maxZ - ROOM.minZ;
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * PPM); cv.height = Math.round(d * PPM);
    const ctx = cv.getContext('2d');
    const rnd = makeRnd(1717);
    const P = (x, z) => [(x - ROOM.minX) * PPM, (z - ROOM.minZ) * PPM];

    // Отпечаток босой ступни: стопа, пятка и пальцы; angle — направление шага
    function foot(x, z, angle, left, alpha) {
      const [px, py] = P(x, z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle + Math.PI / 2);
      if (left) ctx.scale(-1, 1);
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.ellipse(0, -6, 7, 13, 0.08, 0, Math.PI * 2); ctx.fill();   // подушечка
      ctx.beginPath(); ctx.ellipse(1, 12, 6, 8, 0, 0, Math.PI * 2); ctx.fill();       // пятка
      ctx.beginPath(); ctx.ellipse(-2.5, 3, 3.5, 8, 0.1, 0, Math.PI * 2); ctx.fill();  // свод
      [[-5, -21, 3.2], [-0.5, -23, 2.6], [3.3, -22, 2.3], [6.4, -19.5, 2], [8.6, -16, 1.7]].forEach(([tx, ty, r]) => {
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    // Цепочка следов: от двери через комнату к шкафу со скелетом, кровь постепенно «заканчивается»
    const path = [[-29.3, -10.0], [-30.6, -10.3], [-31.6, -11.4], [-32.2, -12.6], [-32.9, -13.9], [-33.1, -14.6]];
    const pts = [];
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < len; t += 0.33) pts.push([ax + (bx - ax) * t / len, az + (bz - az) * t / len, Math.atan2(bz - az, bx - ax)]);
    }
    pts.forEach(([x, z, ang], i) => {
      const left = i % 2 === 0;
      const side = left ? -0.09 : 0.09;
      const fx = x + Math.cos(ang + Math.PI / 2) * side, fz = z + Math.sin(ang + Math.PI / 2) * side;
      ctx.fillStyle = i < 3 ? '#5c0303' : '#6e0606';
      foot(fx, fz, ang + (rnd() - 0.5) * 0.25, left, Math.max(0.25, 0.95 - i * 0.035));
    });

    // Лужа у двери, откуда начинаются следы, и мазок, будто что-то тащили
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#4a0202';
    let [px, py] = P(-29.75, -9.6);
    ctx.beginPath(); ctx.ellipse(px, py, 34, 22, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + 18, py - 14, 18, 12, -0.3, 0, Math.PI * 2); ctx.fill();
    bloodSplat(ctx, px - 30, py + 10, 9, rnd);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#5a0404';
    ctx.lineCap = 'round';
    [[16, 0], [7, 6], [4, -7]].forEach(([lw, off]) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      const a = P(-29.9, -9.5), b = P(-31.5, -8.6), c = P(-33.0, -8.1);
      ctx.moveTo(a[0], a[1] + off);
      ctx.quadraticCurveTo(b[0], b[1] + off, c[0], c[1] + off);
      ctx.stroke();
    });

    // Капли и брызги по комнате
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#5e0404';
    [[-31.0, -9.2, 6], [-33.4, -8.0, 10], [-34.6, -12.3, 7], [-32.4, -13.2, 5], [-30.2, -12.0, 8], [-35.6, -7.4, 6],
     [-33.0, -14.3, 12], [-31.8, -6.4, 5]].forEach(([x, z, r]) => {
      const [sx, sy] = P(x, z);
      bloodSplat(ctx, sx, sy, r, rnd);
    });
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  // Стена у двери: скользящие вниз отпечатки ладоней и потёки
  function createWallBloodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 640;
    const ctx = cv.getContext('2d');
    const rnd = makeRnd(666);

    function hand(x, y, s, rot, alpha) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.ellipse(0, 0, 30, 36, 0, 0, Math.PI * 2); ctx.fill();   // ладонь
      [[-22, -48, 7, 26, -0.25], [-7, -60, 7, 30, -0.06], [8, -58, 7, 29, 0.06], [22, -46, 6, 22, 0.25], [38, 4, 7, 22, 1.0]]
        .forEach(([fx, fy, rx, ry, a]) => { ctx.beginPath(); ctx.ellipse(fx, fy, rx, ry, a, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
      // смазанный след вниз от ладони
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillRect(x - 24 * s, y, 48 * s, 70 + rnd() * 80);
      ctx.globalAlpha = 1;
    }
    // потёк: тонкая струйка с каплей на конце
    function drip(x, y, len, wdt) {
      ctx.fillRect(x - wdt / 2, y, wdt, len);
      ctx.beginPath(); ctx.arc(x, y + len, wdt * 0.9, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#2e0000';   // темнее обоев, иначе на красной стене не видно
    hand(170, 210, 1.15, -0.2, 0.92);
    hand(320, 300, 1.05, 0.15, 0.85);
    hand(240, 470, 0.95, -0.05, 0.6);
    for (let i = 0; i < 16; i++) {
      const x = 90 + rnd() * 330, y = 160 + rnd() * 220;
      drip(x, y, 60 + rnd() * 200, 3 + rnd() * 5);
    }
    ctx.globalAlpha = 0.8;
    bloodSplat(ctx, 400, 140, 12, rnd);
    bloodSplat(ctx, 110, 420, 8, rnd);
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  function buildBlood(scene) {
    const mat = (map) => new THREE.MeshStandardMaterial({
      map, transparent: true, depthWrite: false, roughness: 0.3, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const w = ROOM.maxX - ROOM.minX, d = ROOM.maxZ - ROOM.minZ;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(createFloorBloodTexture()));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((ROOM.minX + ROOM.maxX) / 2, 0.076, (ROOM.minZ + ROOM.maxZ) / 2);   // над ковром
    floor.renderOrder = 1;
    scene.add(floor);

    // восточная стена между дверью и телевизором
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.75), mat(createWallBloodTexture()));
    wall.position.set(ROOM.maxX - 0.03, 1.15, -11.85);
    wall.rotation.y = -Math.PI / 2;
    wall.renderOrder = 1;
    scene.add(wall);
  }

  function buildDesk(scene) {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd9b993, roughness: 0.6 });
    const beigeMat = new THREE.MeshStandardMaterial({ color: 0xe8e3d5, roughness: 0.55 });
    const beigeDark = new THREE.MeshStandardMaterial({ color: 0xcfc9b8, roughness: 0.6 });

    // Стол (локально фасадом к +Z)
    box(1.5, 0.04, 0.75, woodMat, 0, 0.74, 0, g);
    box(0.04, 0.72, 0.7, woodMat, -0.72, 0.36, 0, g);
    box(0.45, 0.72, 0.7, woodMat, 0.5, 0.36, 0, g);       // тумба с ящиками
    box(1.44, 0.4, 0.02, woodMat, 0, 0.5, -0.34, g);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xff8fb8, roughness: 0.4 });
    [0.6, 0.38, 0.16].forEach((y) => {
      box(0.41, 0.2, 0.01, new THREE.MeshStandardMaterial({ color: 0xe6caa6, roughness: 0.6 }), 0.5, y, 0.355, g);
      box(0.1, 0.02, 0.02, handleMat, 0.5, y + 0.04, 0.37, g);
    });

    const pcGroup = new THREE.Group();
    // CRT-монитор
    const monitor = new THREE.Group();
    box(0.46, 0.42, 0.24, beigeMat, 0, 0.21, 0.08, monitor);   // передняя часть корпуса
    box(0.36, 0.32, 0.24, beigeMat, 0, 0.2, -0.14, monitor);   // кинескоп сзади
    box(0.24, 0.2, 0.1, beigeMat, 0, 0.2, -0.3, monitor);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27),
      new THREE.MeshBasicMaterial({ map: createMonitorTexture(), toneMapped: false }));
    screen.position.set(0, 0.23, 0.201);
    monitor.add(screen);
    box(0.4, 0.03, 0.005, beigeDark, 0, 0.065, 0.2, monitor);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.004), new THREE.MeshBasicMaterial({ color: 0x33ff66 }));
    led.position.set(0.18, 0.04, 0.202);
    monitor.add(led);
    box(0.2, 0.025, 0.2, beigeDark, 0, -0.012, 0.0, monitor); // подставка
    monitor.position.set(-0.15, 0.785, -0.08);
    pcGroup.add(monitor);

    // Системный блок Pentium III (мини-башня)
    const towerMats = [beigeMat, beigeMat, beigeMat, beigeMat,
      new THREE.MeshStandardMaterial({ map: createTowerFrontTexture(), roughness: 0.55 }), beigeMat];
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.43, 0.44), towerMats);
    tower.position.set(0.5, 0.76 + 0.215, -0.08);
    pcGroup.add(tower);

    // Клавиатура
    const kbMats = [beigeMat, beigeMat,
      new THREE.MeshStandardMaterial({ map: createKeyboardTexture(), roughness: 0.6 }), beigeMat, beigeMat, beigeMat];
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.17), kbMats);
    kb.position.set(-0.12, 0.775, 0.22);
    kb.rotation.x = 0.05;
    pcGroup.add(kb);

    // Коврик и мышь
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.19),
      new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.9 }));
    pad.position.set(0.24, 0.762, 0.22);
    pcGroup.add(pad);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), beigeMat);
    mouse.scale.set(1.0, 0.55, 1.5);
    mouse.position.set(0.24, 0.775, 0.22);
    pcGroup.add(mouse);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.3, 4),
      new THREE.MeshStandardMaterial({ color: 0xd8d2c2 }));
    cable.rotation.x = Math.PI / 2;
    cable.position.set(0.24, 0.765, 0.04);
    pcGroup.add(cable);

    g.add(pcGroup);

    // Офисное кресло
    const chair = new THREE.Group();
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf06292, roughness: 0.75 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5, metalness: 0.4 });
    box(0.48, 0.07, 0.46, pinkMat, 0, 0.48, 0, chair);
    box(0.46, 0.5, 0.06, pinkMat, 0, 0.8, 0.22, chair);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 8), darkMat);
    post.position.y = 0.26;
    chair.add(post);
    for (let i = 0; i < 5; i++) {
      const leg = box(0.3, 0.03, 0.04, darkMat, 0, 0.06, 0, chair);
      leg.rotation.y = (i / 5) * Math.PI * 2;
      leg.position.set(Math.cos(leg.rotation.y) * 0.15, 0.06, -Math.sin(leg.rotation.y) * 0.15);
    }
    chair.position.set(-0.1, 0, 0.75);
    chair.rotation.y = 0.25;
    g.add(chair);

    g.rotation.y = Math.PI;
    g.position.set(-33.1, 0.06, ROOM.maxZ - 0.375);
    scene.add(g);

    addCollider(-33.85, 0, ROOM.maxZ - 0.75, -32.35, 1.2, ROOM.maxZ);
    addCollider(-33.3, 0, ROOM.maxZ - 1.4, -32.7, 0.9, ROOM.maxZ - 0.9);

    registerInteractable(pcGroup, {
      id: 'pc',
      prompt: '[ E ] СЕСТЬ ЗА КОМПЬЮТЕР PENTIUM III'
    });
  }

  function buildSkeleton() {
    const s = new THREE.Group();
    const bone = new THREE.MeshStandardMaterial({ color: 0xe9e2cc, roughness: 0.65 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x0a0506 });
    const limb = (len, r, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 8), bone);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      s.add(m);
      const k1 = new THREE.Mesh(new THREE.SphereGeometry(r * 1.5, 8, 6), bone);
      const dir = new THREE.Vector3(0, len / 2, 0).applyEuler(m.rotation);
      k1.position.set(x + dir.x, y + dir.y, z + dir.z);
      s.add(k1);
      const k2 = k1.clone();
      k2.position.set(x - dir.x, y - dir.y, z - dir.z);
      s.add(k2);
    };

    // Череп
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), bone);
    skull.scale.set(0.9, 1.05, 1.0);
    skull.position.set(0, 1.6, 0);
    s.add(skull);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.09), bone);
    jaw.position.set(0, 1.49, 0.035);
    s.add(jaw);
    [-0.038, 0.038].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), dark);
      eye.position.set(x, 1.61, 0.088);
      s.add(eye);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.03, 3), dark);
    nose.position.set(0, 1.565, 0.1);
    nose.rotation.x = Math.PI;
    s.add(nose);
    // Розовый бантик — комната всё-таки плюшевая
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xff4f8b, roughness: 0.5 });
    [-1, 1].forEach((side) => {
      const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 6), bowMat);
      lobe.rotation.z = side * Math.PI / 2;
      lobe.position.set(0.05 + side * 0.035, 1.71, 0.02);
      s.add(lobe);
    });

    // Позвоночник
    for (let i = 0; i < 12; i++) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.028, 8), bone);
      v.position.set(0, 0.98 + i * 0.039, -0.04);
      s.add(v);
    }
    // Рёбра
    for (let i = 0; i < 6; i++) {
      const r = 0.13 - Math.abs(i - 2) * 0.012;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 6, 18, Math.PI * 1.55), bone);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.225 - Math.PI / 2;
      rib.position.set(0, 1.18 + i * 0.045, 0.0);
      s.add(rib);
    }
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 0.015), bone);
    sternum.position.set(0, 1.28, 0.125);
    s.add(sternum);
    // Ключицы и таз
    limb(0.3, 0.012, 0, 1.43, 0.02, 0, Math.PI / 2);
    const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 14), bone);
    pelvis.rotation.x = Math.PI / 2.4;
    pelvis.scale.set(1.3, 1, 0.8);
    pelvis.position.set(0, 0.94, 0);
    s.add(pelvis);
    // Руки
    [-1, 1].forEach((side) => {
      limb(0.3, 0.016, side * 0.19, 1.27, 0, 0, side * 0.12);
      limb(0.27, 0.013, side * 0.22, 0.98, 0.03, -0.15, side * 0.05);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.02), bone);
      hand.position.set(side * 0.225, 0.8, 0.05);
      s.add(hand);
    });
    // Ноги
    [-1, 1].forEach((side) => {
      limb(0.42, 0.02, side * 0.09, 0.68, 0, 0, side * 0.04);
      limb(0.4, 0.017, side * 0.1, 0.25, 0, 0, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.16), bone);
      foot.position.set(side * 0.1, 0.03, 0.04);
      s.add(foot);
    });
    return s;
  }

  function buildWardrobe(scene) {
    const W = 1.4, D = 0.62, H = 2.2;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe9a9c1, roughness: 0.55 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x3a2228, roughness: 0.9 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xeeb3c9, roughness: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const knobMat = new THREE.MeshStandardMaterial({ color: 0xe8336d, roughness: 0.3, metalness: 0.2 });

    box(W, H, 0.03, innerMat, 0, H / 2, -D / 2 + 0.015, g);
    box(0.03, H, D, bodyMat, -W / 2 + 0.015, H / 2, 0, g);
    box(0.03, H, D, bodyMat, W / 2 - 0.015, H / 2, 0, g);
    box(W + 0.06, 0.05, D + 0.04, trimMat, 0, H + 0.025, 0.01, g);
    box(W, 0.08, D, bodyMat, 0, 0.04, 0, g);
    // Штанга с вешалками
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, W - 0.06, 8),
      new THREE.MeshStandardMaterial({ color: 0xbfbfbf, metalness: 0.8, roughness: 0.3 }));
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, H - 0.18, 0);
    g.add(rod);
    [-0.52, -0.46].forEach((x) => {
      const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.006, 4, 12, Math.PI), trimMat);
      hanger.position.set(x, H - 0.3, 0);
      hanger.rotation.y = Math.PI / 2;
      g.add(hanger);
    });

    const skeleton = buildSkeleton();
    skeleton.position.set(-0.13, 0.08, -0.04);
    // Невидимая зона клика вокруг скелета: луч не должен проскакивать между рёбрами в стенку шкафа
    const skelProxy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.75, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
    skelProxy.position.set(0, 0.9, 0.02);
    skeleton.add(skelProxy);
    registerInteractable(skeleton, {
      id: 'skeleton', prompt: '[ E ] ПРИСМОТРЕТЬСЯ К СКЕЛЕТУ',
      captionTitle: 'СКЕЛЕТ В ШКАФУ', caption: 'Хочешь маленькое черное платье?'
    });

    // Маленькое чёрное платье на вешалке рядом со скелетом
    const dress = new THREE.Group();
    const satin = new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: 0.35, metalness: 0.15, side: THREE.DoubleSide });
    const hangerWood = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.55 });
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 4, 10, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.3 }));
    hook.position.set(0, 0.03, 0);
    dress.add(hook);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), hangerWood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = -0.04;
    dress.add(bar);
    [-1, 1].forEach((sd) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), hangerWood);
      arm.rotation.z = sd * 1.25;
      arm.position.set(sd * 0.09, -0.005, 0);
      dress.add(arm);
    });
    // Лиф на тонких бретелях, талия, расклёшенная юбка до колена
    const body = new THREE.Mesh(new THREE.LatheGeometry([
      [0.0, -0.06], [0.1, -0.06], [0.115, -0.12], [0.105, -0.2], [0.09, -0.3], [0.1, -0.34],
      [0.14, -0.45], [0.19, -0.6], [0.22, -0.72], [0.215, -0.74], [0.0, -0.74]
    ].map(([r, y]) => new THREE.Vector2(r, y)), 24), satin);
    body.scale.set(1, 1, 0.55);
    dress.add(body);
    [-1, 1].forEach((sd) => {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 4), satin);
      strap.position.set(sd * 0.06, -0.03, 0);
      strap.rotation.z = -sd * 0.25;
      dress.add(strap);
    });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.01, 6, 20), new THREE.MeshStandardMaterial({ color: 0x1a1a1f, roughness: 0.3, metalness: 0.4 }));
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.55, 1);
    belt.position.y = -0.32;
    dress.add(belt);
    dress.position.set(0.4, H - 0.2, 0.02);
    dress.rotation.y = -0.25;
    g.add(dress);
    skeleton.scale.setScalar(1.08);
    g.add(skeleton);

    function makeDoor(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * W / 2, 0, D / 2);
      const leafW = W / 2;
      const leaf = box(leafW, H - 0.1, 0.03, doorMat, -side * leafW / 2, H / 2 + 0.02, 0.015, pivot);
      // Филёнки и ручка-сердечко
      box(leafW - 0.16, 0.8, 0.01, trimMat, -side * leafW / 2, 1.55, 0.035, pivot);
      box(leafW - 0.16, 0.8, 0.01, trimMat, -side * leafW / 2, 0.6, 0.035, pivot);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), knobMat);
      knob.position.set(-side * (leafW - 0.07), 1.1, 0.055);
      pivot.add(knob);
      leaf.userData.isDoor = true;
      g.add(pivot);
      return pivot;
    }
    wardrobeDoorL = makeDoor(-1);
    wardrobeDoorR = makeDoor(1);

    g.position.set(-33.1, 0.06, ROOM.minZ + D / 2 + 0.01);
    scene.add(g);
    addCollider(-33.1 - W / 2, 0, ROOM.minZ, -33.1 + W / 2, H, ROOM.minZ + D + 0.05);

    wardrobeDef = { id: 'wardrobe', prompt: '[ E ] ОТКРЫТЬ ШКАФ' };
    registerInteractable(g, wardrobeDef);
  }

  function buildBed(scene) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xfdf7fa, roughness: 0.5 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf7a3c4, roughness: 0.95 });
    const duvetMat = new THREE.MeshStandardMaterial({ map: createDuvetTexture(), roughness: 0.95 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf47aa8, roughness: 0.95 });
    const L = 2.1, Wd = 1.6;

    // Локально: изголовье у -X (к западной стене), ширина по Z
    box(L, 0.28, Wd, frameMat, 0, 0.2, 0, g);
    box(L - 0.06, 0.2, Wd - 0.06, sheetMat, 0, 0.44, 0, g);
    // Изголовье с аркой
    box(0.07, 1.0, Wd + 0.06, frameMat, -L / 2 - 0.02, 0.5, 0, g);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(Wd / 2 + 0.03, Wd / 2 + 0.03, 0.07, 24, 1, false, 0, Math.PI), frameMat);
    arch.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    arch.scale.set(1, 1, 0.35);
    arch.position.set(-L / 2 - 0.02, 1.0, 0);
    g.add(arch);
    box(0.06, 0.55, Wd + 0.06, frameMat, L / 2 + 0.01, 0.3, 0, g);
    // Ножки
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      box(0.07, 0.08, 0.07, frameMat, sx * (L / 2 - 0.05), 0.04, sz * (Wd / 2 - 0.05), g);
    });
    // Одеяло
    const duvet = box(1.45, 0.1, Wd + 0.08, duvetMat, 0.33, 0.57, 0, g);
    duvet.castShadow = false;
    const fold = box(0.18, 0.12, Wd + 0.08, new THREE.MeshStandardMaterial({ color: 0xfbd2e2, roughness: 0.95 }), -0.36, 0.58, 0, g);
    fold.rotation.z = 0.08;
    // Подушки
    [-0.38, 0.38].forEach((z) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), pillowMat);
      p.scale.set(0.55, 0.28, 1.0);
      p.position.set(-0.78, 0.62, z);
      p.rotation.z = 0.25;
      g.add(p);
    });

    // Плюшевый мишка
    const bearMat = new THREE.MeshStandardMaterial({ color: 0xc98f6b, roughness: 1.0 });
    const bearLight = new THREE.MeshStandardMaterial({ color: 0xf2d0b8, roughness: 1.0 });
    const bear = new THREE.Group();
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bearMat);
    bb.scale.set(1, 1.15, 0.9);
    bear.add(bb);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bearLight);
    belly.position.set(0.06, -0.01, 0);
    belly.scale.set(0.6, 1.1, 1);
    bear.add(belly);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bearMat);
    bh.position.y = 0.2;
    bear.add(bh);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bearLight);
    snout.position.set(0.09, 0.18, 0);
    bear.add(snout);
    [-0.07, 0.07].forEach((z) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), bearMat);
      ear.position.set(0, 0.3, z);
      bear.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      eye.position.set(0.095, 0.23, z * 0.5);
      bear.add(eye);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), bearMat);
      arm.scale.set(1, 1.6, 1);
      arm.position.set(0.03, 0.02, z * 2.1);
      bear.add(arm);
      const leg = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bearMat);
      leg.position.set(0.1, -0.13, z * 1.3);
      bear.add(leg);
    });
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8336d }));
    heart.position.set(0.13, 0.0, -0.03);
    bear.add(heart);
    bear.position.set(-0.55, 0.78, 0.05);
    registerInteractable(bear, {
      id: 'bear', prompt: '[ E ] ОБНЯТЬ МИШКУ',
      captionTitle: 'ПЛЮШЕВЫЙ МИШКА', caption: 'Счастье не в игрушках, да?'
    });
    g.add(bear);

    g.position.set(ROOM.minX + L / 2 + 0.06, 0.06, -10.5);
    scene.add(g);
    bedGroup = g;
    addCollider(ROOM.minX, 0, -10.5 - Wd / 2 - 0.05, ROOM.minX + L + 0.1, 0.65, -10.5 + Wd / 2 + 0.05);
  }

  function buildNightstand(scene) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfdf7fa, roughness: 0.5 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf8a9c8, roughness: 0.6 });
    box(0.5, 0.56, 0.5, whiteMat, 0, 0.3, 0, g);
    box(0.54, 0.03, 0.54, whiteMat, 0, 0.595, 0, g);
    box(0.02, 0.2, 0.42, pinkMat, 0.255, 0.18, 0, g);

    // Верхний ящик (выдвигается по +X после 80% воспоминаний): фасад, ручка, короб и содержимое
    const drawer = new THREE.Group();
    box(0.02, 0.2, 0.42, pinkMat, 0.255, 0.42, 0, drawer);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8336d }));
    knob.position.set(0.27, 0.42, 0);
    drawer.add(knob);
    const trayMat = new THREE.MeshStandardMaterial({ color: 0xf3dbe5, roughness: 0.8 });
    box(0.39, 0.012, 0.4, trayMat, 0.05, 0.335, 0, drawer);           // дно
    box(0.39, 0.15, 0.012, trayMat, 0.05, 0.41, -0.194, drawer);      // боковины
    box(0.39, 0.15, 0.012, trayMat, 0.05, 0.41, 0.194, drawer);
    box(0.012, 0.15, 0.4, trayMat, -0.14, 0.41, 0, drawer);           // задняя стенка

    drawerContents = new THREE.Group();
    drawerContents.visible = false;
    // Кухонный нож вдоль ящика
    const dKnife = makeKnife();
    dKnife.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.06);
    dKnife.scale.setScalar(0.92);
    dKnife.position.set(0.205, 0.343, 0.06);
    drawerContents.add(dKnife);
    // Записка (pl/nt2.txt)
    const note2 = new THREE.Group();
    const paper2 = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13),
      new THREE.MeshStandardMaterial({ map: createNoteTexture(), roughness: 0.9, side: THREE.DoubleSide }));
    paper2.rotation.x = -Math.PI / 2;
    note2.add(paper2);
    const note2Proxy = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
    note2Proxy.position.y = 0.03;
    note2.add(note2Proxy);
    note2.position.set(0.1, 0.343, -0.03);
    note2.rotation.y = 0.2;
    drawerContents.add(note2);
    drawer.add(drawerContents);
    g.add(drawer);
    drawerGroup = drawer;

    g.position.set(ROOM.minX + 0.3, 0.06, -11.95);
    registerInteractable(g, {
      id: 'nightstand', prompt: '[ E ] ОТКРЫТЬ ТУМБОЧКУ',
      captionTitle: 'ТУМБОЧКА', caption: 'Ой, закрыто! Наверное что-то запретное..'
    });
    registerInteractable(note2, {
      id: 'note2', prompt: '[ E ] ПРОЧИТАТЬ ЗАПИСКУ', file: 'nt2', title: 'ЗАПИСКА ИЗ ТУМБОЧКИ', noMemory: true
    });
    nightstandDrawer = g;
    scene.add(g);
    addCollider(ROOM.minX, 0, -12.22, ROOM.minX + 0.57, 0.65, -11.68);
    // Выдвинутый ящик тоже препятствие (пока закрыт — коллайдер пустой)
    addCollider(0, -10, 0, 0, -10, 0);
    drawerCollider = window.WallBoxes[window.WallBoxes.length - 1];

    // iPod (лежит на тумбочке, экраном вверх)
    const ipod = new THREE.Group();
    const ipodBodyMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.25, metalness: 0.1 });
    const ipodTopMat = new THREE.MeshBasicMaterial({ map: createIpodScreenTexture() });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.012, 0.104),
      [ipodBodyMat, ipodBodyMat, ipodTopMat, ipodBodyMat, ipodBodyMat, ipodBodyMat]);
    ipod.add(body);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.102),
      new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 0.9, roughness: 0.25 }));
    back.position.y = -0.007;
    ipod.add(back);
    // Наушники-капельки
    const earMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    [[0.07, 0.04], [0.085, -0.01]].forEach(([x, z]) => {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), earMat);
      bud.position.set(x, -0.002, z);
      ipod.add(bud);
    });
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const ipodProxy = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.2), proxyMat);
    ipodProxy.position.set(0.02, 0.04, 0);
    ipod.add(ipodProxy);
    ipod.position.copy(ipodPos);
    ipod.rotation.y = Math.PI / 2 + 0.25;
    ipod.scale.setScalar(1.35);
    scene.add(ipod);
    registerInteractable(ipod, { id: 'ipod', prompt: '[ E ] ВЗЯТЬ ПЛЕЕР IPOD' });

    // Записка рядом с плеером
    const note = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17),
      new THREE.MeshStandardMaterial({ map: createNoteTexture(), roughness: 0.9, side: THREE.DoubleSide }));
    paper.rotation.x = -Math.PI / 2;
    note.add(paper);
    const noteProxy = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.2), proxyMat);
    noteProxy.position.y = 0.04;
    note.add(noteProxy);
    note.position.set(ROOM.minX + 0.37, 0.673, -12.1);
    note.rotation.y = -0.4;
    scene.add(note);
    registerInteractable(note, {
      id: 'note', prompt: '[ E ] ПРОЧИТАТЬ ЗАПИСКУ', file: 'nt1', title: 'ЗАПИСКА С ТУМБОЧКИ'
    });
  }

  function buildPosters(scene) {
    const y = 1.75;
    const off = 0.015;
    // [x, z, rotY] — центр плаката на стене
    const spots = [
      [-35.4, ROOM.maxZ - off, Math.PI],        // north: morrowind
      [-30.8, ROOM.maxZ - off, Math.PI],        // north: wow
      [ROOM.minX + off, -13.5, Math.PI / 2],    // west: nirvana
      [ROOM.maxX - off, TV_Z, -Math.PI / 2, 2.3], // east, над телевизором: disturbed
      [-35.4, ROOM.minZ + off, 0],              // south: silenthill
      [-30.8, ROOM.minZ + off, 0],              // south: mafia
      [ROOM.maxX - off, -6.9, -Math.PI / 2]     // east: dukalis
    ];
    const loader = new THREE.TextureLoader();
    const maxH = 0.95, maxW = 0.8;

    POSTERS.forEach((p, i) => {
      const [x, z, rotY, py] = spots[i];
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0.22
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      plane.scale.set(maxW * 0.75, maxH, 1);
      group.add(plane);
      // Розовый скотч по углам
      const tapeMat = new THREE.MeshStandardMaterial({ color: 0xff8fb8, roughness: 0.8, transparent: true, opacity: 0.85 });
      const tapes = [];
      for (let t = 0; t < 2; t++) {
        const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.04), tapeMat);
        tape.position.z = 0.003;
        tape.rotation.z = t === 0 ? 0.6 : -0.6;
        group.add(tape);
        tapes.push(tape);
      }
      const placeTapes = (w, h) => {
        tapes[0].position.set(-w / 2 + 0.02, h / 2 - 0.02, 0.003);
        tapes[1].position.set(w / 2 - 0.02, h / 2 - 0.02, 0.003);
      };
      placeTapes(maxW * 0.75, maxH);

      loader.load(`pl/${p.file}.png`, (tex) => {
        const iw = tex.image.width || 3, ih = tex.image.height || 4;
        let h = maxH, w = maxH * iw / ih;
        if (w > maxW) { w = maxW; h = maxW * ih / iw; }
        tex.anisotropy = 4;
        mat.map = tex;
        mat.emissiveMap = tex;
        mat.needsUpdate = true;
        plane.scale.set(w, h, 1);
        placeTapes(w, h);
      }, undefined, () => {
        console.warn(`[Room17] Не удалось загрузить плакат pl/${p.file}.png`);
        mat.color.set(0xff9ec4);
      });

      group.position.set(x, py || y, z);
      group.rotation.y = rotY;
      scene.add(group);
      registerInteractable(group, {
        id: 'poster_' + p.file, prompt: '[ E ] ПРОЧИТАТЬ ЗАПИСКУ НА ПЛАКАТЕ', file: p.file, title: p.title
      });
    });
  }

  function buildExtras(scene) {
    // Плюшевый котик на полу у кровати
    const catMat = new THREE.MeshStandardMaterial({ color: 0xf5b3cb, roughness: 1.0 });
    const cat = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), catMat);
    body.scale.set(1, 0.9, 1.3);
    body.position.y = 0.14;
    cat.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), catMat);
    head.position.set(0, 0.3, 0.14);
    cat.add(head);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), catMat);
      ear.position.set(s * 0.06, 0.41, 0.13);
      cat.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      eye.position.set(s * 0.04, 0.32, 0.24);
      cat.add(eye);
    });
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12, Math.PI), catMat);
    tail.position.set(0.08, 0.12, -0.2);
    tail.rotation.y = Math.PI / 2;
    cat.add(tail);
    cat.position.set(-30.6, 0.06, -5.5);
    cat.rotation.y = -2.4;
    scene.add(cat);

    // Настольная лампа на столе (самосвечение + слабый свет)
    const lampG = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xffc0d8, emissive: 0xff9fc2, emissiveIntensity: 0.9, side: THREE.DoubleSide });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 12), baseMat);
    lampG.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), baseMat);
    stem.position.y = 0.15;
    lampG.add(stem);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 16, 1, true), shadeMat);
    shade.position.y = 0.33;
    lampG.add(shade);
    lampG.position.set(-32.52, 0.82, ROOM.maxZ - 0.2);
    scene.add(lampG);
    const deskLight = new THREE.PointLight(0xffd2e2, 0.7, 3.2, 1.5);
    deskLight.position.set(-32.52, 1.05, ROOM.maxZ - 0.35);
    scene.add(deskLight);
    roomDeskLight = deskLight;
  }

  // ==========================================================================
  // ТЕЛЕВИЗОР 90-Х, ДЕНДИ, КРЕСЛО С ДЕВУШКОЙ, СЛОНИК ДАМБО
  // ==========================================================================
  function createNoiseTexture() {
    noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = 128; noiseCanvas.height = 96;
    noiseTex = new THREE.CanvasTexture(noiseCanvas);
    drawNoise();
    return noiseTex;
  }

  function drawNoise() {
    const ctx = noiseCanvas.getContext('2d');
    const img = ctx.createImageData(128, 96);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() * 255;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    noiseTex.needsUpdate = true;
  }

  function drawOsd(text) {
    const ctx = osdCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    ctx.font = 'bold 44px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#000';
    ctx.strokeText(text, 240, 52);
    ctx.fillStyle = '#4dff6a';
    ctx.fillText(text, 240, 52);
    osdTex.needsUpdate = true;
    osdMesh.visible = true;
    osdUntil = performance.now() + 2200;
  }

  function buildTV(scene) {
    tvVideo.loop = true;
    tvVideo.playsInline = true;
    tvVideo.setAttribute('playsinline', '');
    tvVideo.preload = 'auto';
    tvVideo.style.display = 'none';
    document.body.appendChild(tvVideo);
    tvVideoTex = new THREE.VideoTexture(tvVideo);
    if (window.VideoOptimizer) tvSync = window.VideoOptimizer.registerTexture(tvVideo, tvVideoTex);
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.7 });
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.45, metalness: 0.15 });
    const caseDark = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.5 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xb8b8bc, roughness: 0.3, metalness: 0.8 });

    // Тумба (локально фасадом к +Z) с полкой и видеокассетами
    box(1.0, 0.03, 0.5, woodMat, 0, 0.535, 0, g);
    box(1.0, 0.03, 0.5, woodMat, 0, 0.015, 0, g);
    box(0.03, 0.52, 0.5, woodMat, -0.485, 0.27, 0, g);
    box(0.03, 0.52, 0.5, woodMat, 0.485, 0.27, 0, g);
    box(0.94, 0.52, 0.02, woodMat, 0, 0.27, -0.24, g);
    box(0.94, 0.02, 0.46, woodMat, 0, 0.27, 0, g);
    const tapeColors = [0x111111, 0x1a1a1a, 0x0d0d0d, 0x202020, 0x151515];
    const labelColors = [0xf2e6c9, 0xff9ec4, 0xc9e6f2, 0xffffff, 0xf2d27a];
    for (let i = 0; i < 5; i++) {
      box(0.03, 0.19, 0.11, new THREE.MeshStandardMaterial({ color: tapeColors[i], roughness: 0.6 }), -0.4 + i * 0.045, 0.38, 0.16, g);
      box(0.031, 0.12, 0.06, new THREE.MeshStandardMaterial({ color: labelColors[i], roughness: 0.8 }), -0.4 + i * 0.045, 0.38, 0.16, g);
    }

    // Кинескопный телевизор
    const tv = new THREE.Group();
    box(0.68, 0.54, 0.3, caseMat, 0, 0.27, 0.05, tv);       // передняя часть корпуса
    box(0.52, 0.42, 0.28, caseMat, 0, 0.25, -0.22, tv);     // «горб» кинескопа
    box(0.36, 0.28, 0.08, caseDark, 0, 0.24, -0.34, tv);
    box(0.6, 0.06, 0.02, caseDark, 0, 0.045, 0.205, tv);     // панель кнопок
    for (let i = 0; i < 6; i++) box(0.035, 0.018, 0.012, silverMat, 0.04 + i * 0.045, 0.045, 0.218, tv);
    tvLedMat = new THREE.MeshBasicMaterial({ color: 0x330000 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.006), tvLedMat);
    led.position.set(-0.25, 0.045, 0.218);
    tv.add(led);
    // Название на корпусе
    const brandCv = document.createElement('canvas');
    brandCv.width = 128; brandCv.height = 24;
    const bctx = brandCv.getContext('2d');
    bctx.fillStyle = '#d8d8d8';
    bctx.font = 'bold 18px Arial, sans-serif';
    bctx.fillText('ЭЛЕКТРОН', 4, 19);
    const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.022),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(brandCv), transparent: true }));
    brand.position.set(-0.13, 0.045, 0.217);
    tv.add(brand);
    // Рамка вокруг кинескопа
    box(0.56, 0.035, 0.02, caseDark, 0, 0.495, 0.205, tv);
    box(0.56, 0.035, 0.02, caseDark, 0, 0.095, 0.205, tv);
    box(0.035, 0.43, 0.02, caseDark, -0.26, 0.295, 0.205, tv);
    box(0.035, 0.43, 0.02, caseDark, 0.26, 0.295, 0.205, tv);

    // Экран
    tvOffMat = new THREE.MeshStandardMaterial({ color: 0x1c2621, roughness: 0.18, metalness: 0.35 });
    tvVideoTex.minFilter = THREE.LinearFilter;
    tvVideoTex.magFilter = THREE.LinearFilter;
    tvOnMat = new THREE.MeshBasicMaterial({ map: tvVideoTex, toneMapped: false });
    tvNoiseMat = new THREE.MeshBasicMaterial({ map: createNoiseTexture(), toneMapped: false });
    avCanvas = document.createElement('canvas');
    avCanvas.width = 256; avCanvas.height = 240;
    const actx = avCanvas.getContext('2d');
    actx.fillStyle = '#10107a';
    actx.fillRect(0, 0, 256, 240);
    actx.fillStyle = '#fff';
    actx.font = 'bold 36px "Courier New", monospace';
    actx.fillText('AV', 20, 50);
    avTex = new THREE.CanvasTexture(avCanvas);
    tvAvMat = new THREE.MeshBasicMaterial({ map: avTex, toneMapped: false });
    tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.485, 0.365), tvOffMat);
    tvScreen.position.set(0, 0.295, 0.202);
    tv.add(tvScreen);

    // Экранное меню (номер канала)
    osdCanvas = document.createElement('canvas');
    osdCanvas.width = 256; osdCanvas.height = 128;
    osdTex = new THREE.CanvasTexture(osdCanvas);
    osdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1),
      new THREE.MeshBasicMaterial({ map: osdTex, transparent: true, toneMapped: false, depthWrite: false }));
    osdMesh.position.set(0.12, 0.42, 0.204);
    osdMesh.visible = false;
    tv.add(osdMesh);

    // Антенна «рога»
    const antBase = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), caseDark);
    antBase.position.set(0, 0.42, -0.2);
    tv.add(antBase);
    [-1, 1].forEach((side) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.45, 6), silverMat);
      rod.position.set(side * 0.1, 0.62, -0.2);
      rod.rotation.z = -side * 0.45;
      tv.add(rod);
    });

    tv.position.set(0, 0.55, -0.02);
    g.add(tv);

    g.rotation.y = -Math.PI / 2; // экраном на запад, в комнату
    g.position.set(ROOM.maxX - 0.4, 0.06, TV_Z);
    scene.add(g);
    tvScreenWorld.set(ROOM.maxX - 0.6, 0.95, TV_Z);
    addCollider(ROOM.maxX - 0.68, 0, TV_Z - 0.52, ROOM.maxX, 1.2, TV_Z + 0.52);

    registerInteractable(tv, { id: 'tv', prompt: '[ E ] ВКЛЮЧИТЬ ТЕЛЕВИЗОР' });
  }

  function buildDendy(scene) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.5 });
    const greyMat = new THREE.MeshStandardMaterial({ color: 0x8d8d93, roughness: 0.5 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc4161c, roughness: 0.4 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });

    // Приставка с вставленным картриджем
    box(0.24, 0.06, 0.17, bodyMat, 0, 0.03, 0, g);
    box(0.14, 0.012, 0.05, greyMat, 0.02, 0.065, -0.02, g);
    const cart = box(0.11, 0.075, 0.02, new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 }), 0.02, 0.1, -0.02, g);
    const cartLabelCv = document.createElement('canvas');
    cartLabelCv.width = 64; cartLabelCv.height = 48;
    const lc = cartLabelCv.getContext('2d');
    lc.fillStyle = '#c4161c'; lc.fillRect(0, 0, 64, 48);
    lc.fillStyle = '#fff'; lc.font = 'bold 13px Arial'; lc.fillText('9999', 14, 22); lc.fillText('in 1', 18, 40);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cartLabelCv) }));
    label.position.set(0.02, 0.105, -0.0095);
    g.add(label);
    box(0.03, 0.012, 0.014, redMat, -0.08, 0.062, 0.05, g);
    box(0.03, 0.012, 0.014, greyMat, -0.08, 0.062, 0.02, g);
    const dendyLabelCv = document.createElement('canvas');
    dendyLabelCv.width = 128; dendyLabelCv.height = 32;
    const dc = dendyLabelCv.getContext('2d');
    dc.fillStyle = '#ffcf2b'; dc.font = 'italic bold 24px Arial Black, Arial'; dc.fillText('Dendy', 8, 25);
    const dLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dendyLabelCv), transparent: true }));
    dLabel.position.set(-0.04, 0.035, 0.0851);
    g.add(dLabel);

    // Два джойстика с проводами
    function pad(x, z, rot) {
      const p = new THREE.Group();
      box(0.13, 0.022, 0.056, greyMat, 0, 0.011, 0, p);
      box(0.034, 0.006, 0.011, bodyMat, -0.035, 0.024, 0, p);
      box(0.011, 0.006, 0.034, bodyMat, -0.035, 0.024, 0, p);
      [0.03, 0.05].forEach((bx) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 10), redMat);
        b.position.set(bx, 0.024, 0.006);
        p.add(b);
      });
      box(0.012, 0.004, 0.006, bodyMat, 0.0, 0.023, 0.008, p);
      box(0.012, 0.004, 0.006, bodyMat, 0.014, 0.023, 0.008, p);
      p.position.set(x, 0, z);
      p.rotation.y = rot;
      g.add(p);
      // Провод до приставки
      const from = new THREE.Vector3(x, 0.006, z);
      const to = new THREE.Vector3(-0.12, 0.006, 0.0);
      const len = from.distanceTo(to);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 4), cableMat);
      cable.position.copy(from).add(to).multiplyScalar(0.5);
      cable.rotation.z = Math.PI / 2;
      cable.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
      g.add(cable);
    }
    pad(-0.45, 0.25, 0.4);
    pad(-0.4, -0.3, -0.5);

    g.position.set(ROOM.maxX - 1.05, 0.06, TV_Z + 0.1);
    g.rotation.y = -Math.PI / 2;
    scene.add(g);
    registerInteractable(g, { id: 'dendy', prompt: '[ E ] ПОИГРАТЬ В ДЕНДИ' });
  }

  // --- ноутбук с DAW «PL Studio» ---
  function dawState() {
    try {
      const st = dawIframe && dawIframe.contentWindow && dawIframe.contentWindow.plStudio;
      return st ? st.getState() : null;
    } catch (e) { return null; }
  }

  function savedDawProject() {
    try { return JSON.parse(localStorage.getItem('pl_studio_project_v1')); } catch (e) { return null; }
  }

  // Экран ноутбука: упрощённая картинка PL Studio с настоящими шагами текущего паттерна
  function drawLaptopScreen() {
    if (!laptopCanvas) return;
    const W = 512, H = 320;
    const c = laptopCanvas.getContext('2d');
    const st = dawState();
    const proj = st ? st.project : savedDawProject();
    const patIdx = st ? st.pattern : 0;
    const pat = proj && proj.patterns && proj.patterns[patIdx];
    const stepNow = st && st.playing && pat && st.mode === 'pat' ? st.step % pat.len : -1;
    c.fillStyle = '#262c30'; c.fillRect(0, 0, W, H);
    let g = c.createLinearGradient(0, 0, 0, 34);
    g.addColorStop(0, '#4b545a'); g.addColorStop(1, '#353c41');
    c.fillStyle = g; c.fillRect(0, 0, W, 34);
    c.fillStyle = '#f7941d'; c.beginPath(); c.arc(17, 17, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7cc142'; c.fillRect(17, 5, 6, 4);
    c.fillStyle = '#fff'; c.font = 'bold 13px Arial'; c.fillText('PL STUDIO', 31, 22);
    c.fillStyle = '#c9d1d6'; c.font = '9px Arial'; c.fillText('FILE  EDIT  ADD  PATTERNS  VIEW', 112, 21);
    c.fillStyle = st && st.playing ? '#84d136' : '#59636a'; c.fillRect(300, 8, 22, 18);
    c.fillStyle = '#111'; c.beginPath(); c.moveTo(307, 11); c.lineTo(317, 17); c.lineTo(307, 23); c.fill();
    c.fillStyle = '#161a1c'; c.fillRect(330, 6, 66, 22);
    c.fillStyle = '#ffb347'; c.font = 'bold 14px Consolas, monospace';
    c.fillText(((proj && proj.bpm) || 130).toFixed(1), 338, 22);
    c.fillStyle = '#161a1c'; c.fillRect(404, 6, 100, 22);
    c.fillStyle = '#fff'; c.font = '10px Arial'; c.fillText(pat ? String(pat.name).slice(0, 14) : 'Pattern 1', 412, 21);
    c.fillStyle = '#353d42'; c.fillRect(0, 34, W, H - 34);
    for (let x = 0; x < W; x += 16) { c.fillStyle = x % 64 ? '#2e3539' : '#4f5a60'; c.fillRect(x, 34, 1, H - 34); }
    for (let y = 34; y < H; y += 18) { c.fillStyle = '#2a3034'; c.fillRect(0, y, W, 1); }
    if (proj && proj.playlist) {
      proj.playlist.forEach((cl) => {
        const p = proj.patterns[cl.pat];
        if (!p || cl.track > 14) return;
        const bars = Math.max(1, Math.ceil(p.len / 16));
        c.fillStyle = p.color || '#e5734a';
        c.fillRect(cl.start * 16 + 1, 36 + cl.track * 18, bars * 16 - 2, 15);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(cl.start * 16 + 1, 36 + cl.track * 18, bars * 16 - 2, 4);
      });
    }
    const chs = (proj && proj.channels ? proj.channels : [{ name: 'Kick' }, { name: 'Clap' }, { name: 'Hat' }, { name: 'Snare' }]).slice(0, 8);
    const rx = 18, ry = 62, rw = 380, rh = 30 + chs.length * 25;
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(rx + 5, ry + 5, rw, rh);
    c.fillStyle = '#383f44'; c.fillRect(rx, ry, rw, rh);
    g = c.createLinearGradient(0, ry, 0, ry + 18);
    g.addColorStop(0, '#69757c'); g.addColorStop(1, '#4d575d');
    c.fillStyle = g; c.fillRect(rx, ry, rw, 18);
    c.fillStyle = '#eef3f5'; c.font = 'bold 10px Arial'; c.fillText('Channel rack', rx + 6, ry + 13);
    chs.forEach((ch, i) => {
      const y = ry + 24 + i * 25;
      c.fillStyle = ch.mute ? '#3a4a30' : '#7ee03a'; c.beginPath(); c.arc(rx + 10, y + 9, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5c666c'; c.fillRect(rx + 20, y, 70, 18);
      c.fillStyle = ch.color || '#888'; c.fillRect(rx + 20, y, 3, 18);
      c.fillStyle = '#f1f5f7'; c.font = '10px Arial'; c.fillText(String(ch.name).slice(0, 11), rx + 26, y + 13);
      const notes = pat && pat.notes && ch.id && pat.notes[ch.id];
      if (notes && notes.length) {
        c.fillStyle = '#23292d'; c.fillRect(rx + 96, y, 16 * 17 - 2, 18);
        c.fillStyle = ch.color || '#96dc6e';
        notes.forEach((n) => {
          if (n.s >= 16) return;
          c.fillRect(rx + 96 + n.s * 17, y + 14 - ((n.k % 12) * 1.1), Math.max(3, Math.min(16 - n.s, n.l) * 17 - 2), 3);
        });
        return;
      }
      const steps = pat && pat.steps && ch.id ? (pat.steps[ch.id] || []) : (i === 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] : []);
      for (let s = 0; s < 16; s++) {
        c.fillStyle = steps[s] ? '#e3e8eb' : (Math.floor(s / 4) % 2 ? '#5d4244' : '#4c5358');
        c.fillRect(rx + 96 + s * 17, y, 15, 18);
        if (s === stepNow) { c.strokeStyle = '#f7941d'; c.lineWidth = 2; c.strokeRect(rx + 97 + s * 17, y + 1, 13, 16); }
      }
    });
    if (st && st.playing) {
      c.fillStyle = '#f7941d'; c.font = 'bold 10px Arial'; c.fillText('\u25B6 PLAYING', 420, 312);
    }
    laptopTex.needsUpdate = true;
  }

  function buildLaptop(scene) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc3c6cc, roughness: 0.35, metalness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.6 });
    // основание с клавиатурой
    box(0.24, 0.016, 0.34, bodyMat, 0, 0.008, 0, g);
    const kbCv = document.createElement('canvas');
    kbCv.width = 128; kbCv.height = 192;
    const kc = kbCv.getContext('2d');
    kc.fillStyle = '#b9bcc2'; kc.fillRect(0, 0, 128, 192);
    kc.fillStyle = '#26272c';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 12; k++) kc.fillRect(8 + r * 15, 10 + k * 14.5, 12, 12);
    kc.fillRect(83, 60, 14, 72);                               // пробел
    kc.fillStyle = '#a9acb2'; kc.fillRect(100, 66, 22, 60);    // тачпад
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.32), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(kbCv), roughness: 0.6 }));
    // ряды клавиш параллельны экрану, пробел и тачпад — ближе к игроку (+X)
    kb.rotation.x = -Math.PI / 2;
    kb.position.y = 0.0165;
    g.add(kb);
    // крышка на шарнире у задней кромки (-X), экран смотрит в комнату (+X)
    const hinge = new THREE.Group();
    hinge.position.set(-0.115, 0.016, 0);
    hinge.rotation.z = 0.24;
    g.add(hinge);
    box(0.012, 0.225, 0.34, bodyMat, -0.006, 0.112, 0, hinge);
    box(0.002, 0.215, 0.33, darkMat, 0.001, 0.112, 0, hinge);
    laptopCanvas = document.createElement('canvas');
    laptopCanvas.width = 512; laptopCanvas.height = 320;
    laptopTex = new THREE.CanvasTexture(laptopCanvas);
    laptopTex.encoding = THREE.sRGBEncoding;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.194), new THREE.MeshBasicMaterial({ map: laptopTex, toneMapped: false }));
    screen.rotation.y = Math.PI / 2;
    screen.position.set(0.0025, 0.114, 0);
    hinge.add(screen);
    // наклейка-сердечко на крышке
    const stCv = document.createElement('canvas');
    stCv.width = 64; stCv.height = 64;
    const sc = stCv.getContext('2d');
    sc.fillStyle = '#ff6fa8';
    sc.beginPath(); sc.moveTo(32, 54); sc.bezierCurveTo(4, 34, 8, 8, 32, 22); sc.bezierCurveTo(56, 8, 60, 34, 32, 54); sc.fill();
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(stCv), transparent: true }));
    sticker.rotation.y = -Math.PI / 2;
    sticker.position.set(-0.0125, 0.13, 0.05);
    hinge.add(sticker);
    drawLaptopScreen();
    g.position.set(laptopPos.x, 0.68, laptopPos.z);
    g.rotation.y = 0.18;
    scene.add(g);
    registerInteractable(g, { id: 'laptop', prompt: '[ E ] ОТКРЫТЬ НОУТБУК — PL STUDIO' });
  }

  function hookDawIframe() {
    try {
      const w = dawIframe.contentWindow;
      if (!w || w.__room17Hooked) return;
      w.__room17Hooked = true;
      w.addEventListener('keydown', (e) => {
        if (activeUI !== 'daw' || e.code !== 'Escape') return;
        // Esc сначала закрывает открытое меню / окно DAW, следующий — сам ноутбук
        const d = w.document;
        const modal = d.getElementById('modal');
        if (modal && modal.style.display === 'flex') return;
        if (d.querySelector('.dropdown.show')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        closeUI();
      }, true);
      w.focus();
    } catch (e) {
      console.warn('[Room17] Нет доступа к iframe DAW (запустите игру через http-сервер):', e);
    }
  }

  function openDaw(controls) {
    openUI('daw', controls);
    if (!dawIframe) {
      dawIframe = document.createElement('iframe');
      dawIframe.id = 'r17-daw-iframe';
      dawIframe.setAttribute('allow', 'autoplay');
      dawIframe.addEventListener('load', hookDawIframe);
      dawIframe.src = 'daw/index.html';
      document.getElementById('r17-daw-frame').appendChild(dawIframe);
    } else {
      try {
        dawIframe.contentWindow.plStudio.setRoomVolume(1);
        dawIframe.contentWindow.plStudio.resume();
      } catch (e) {}
    }
    document.getElementById('r17-daw-overlay').style.display = 'flex';
    setTimeout(() => {
      if (activeUI !== 'daw') return;
      try { dawIframe.focus(); dawIframe.contentWindow.focus(); } catch (e) {}
    }, 60);
  }

  function buildSpeakerGirl(scene) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6eef2, roughness: 0.5 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe9a9c1, roughness: 0.6 });

    // Тумбочка у западной стены (пара к той, что у кровати)
    box(0.5, 0.56, 0.48, whiteMat, 0, 0.3, 0, g);
    box(0.54, 0.03, 0.52, whiteMat, 0, 0.595, 0, g);
    box(0.42, 0.2, 0.02, pinkMat, 0, 0.42, 0.245, g);
    box(0.42, 0.2, 0.02, pinkMat, 0, 0.18, 0.245, g);
    [0.42, 0.18].forEach((ky) => {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8336d }));
      k.position.set(0, ky, 0.26);
      g.add(k);
    });

    // Умная колонка: цилиндр в серой ткани, глянцевый верх, светящееся фиолетовое кольцо
    const fabricCv = document.createElement('canvas');
    fabricCv.width = 64; fabricCv.height = 64;
    const fctx = fabricCv.getContext('2d');
    fctx.fillStyle = '#4a4c52'; fctx.fillRect(0, 0, 64, 64);
    fctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y < 64; y += 2) fctx.fillRect(0, y, 64, 1);
    for (let x = 0; x < 64; x += 2) fctx.fillRect(x, 0, 1, 64);
    const fabricTex = new THREE.CanvasTexture(fabricCv);
    fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping;
    fabricTex.repeat.set(6, 3);
    const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.22, 28), new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.95 }));
    speaker.position.y = 0.61 + 0.11;
    g.add(speaker);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 28), new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.15, metalness: 0.3 }));
    top.position.y = 0.836;
    g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 32), new THREE.MeshBasicMaterial({ color: 0xa070ff, toneMapped: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.843;
    g.add(ring);
    speakerRingMat = ring.material;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.012, 28), new THREE.MeshStandardMaterial({ color: 0x1a1a1f, roughness: 0.6 }));
    base.position.y = 0.616;
    g.add(base);
    // Колонка «Алиса»: [E] — меню вопросов
    const speakerProxy = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
    speakerProxy.position.y = 0.73;
    g.add(speakerProxy);
    registerInteractable(speakerProxy, { id: 'alice', prompt: '[ E ] СПРОСИТЬ АЛИСУ' });

    // Луч проекции из колонки — расширяющийся конус
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x9a7cff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.06, 1.0, 24, 1, true), beamMat);
    beam.position.y = 0.85 + 0.5;
    g.add(beam);
    speakerBeamMat = beamMat;

    // Видео девушки — проекция над колонкой (как в театральном зале: чёрный фон исчезает)
    girlVideo = document.createElement('video');
    girlVideo.src = 'ad/girldance1.mp4';
    girlVideo.loop = true;
    girlVideo.muted = true;
    girlVideo.playsInline = true;
    girlVideo.setAttribute('playsinline', '');
    girlVideo.preload = 'auto';
    girlVideo.style.display = 'none';
    document.body.appendChild(girlVideo);
    const girlTex = new THREE.VideoTexture(girlVideo);
    girlTex.encoding = THREE.sRGBEncoding;
    if (window.VideoOptimizer) girlSync = window.VideoOptimizer.registerTexture(girlVideo, girlTex);
    const maskCv = document.createElement('canvas');
    maskCv.width = 128; maskCv.height = 256;
    const mctx = maskCv.getContext('2d');
    const grad = mctx.createRadialGradient(64, 105, 20, 64, 120, 120);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.65, '#fff');
    grad.addColorStop(1, '#000');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 256);
    const girlMat = new THREE.MeshBasicMaterial({
      map: girlTex,
      alphaMap: new THREE.CanvasTexture(maskCv),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    girlMat.color.setRGB(1.6, 1.5, 2.0); // лёгкий фиолетовый оттенок «голограммы»
    girlMatRef = girlMat;
    const girl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.42), girlMat);
    girl.position.set(0, 0.86 + 0.71, 0.0);
    g.add(girl);

    g.rotation.y = Math.PI / 2; // лицом на восток, в комнату
    g.position.set(ROOM.minX + 0.32, 0.06, CHAIR_Z);

    // Тёмная бархатная портьера за проекцией — фон, на котором видна «голограмма»
    const drapeCv = document.createElement('canvas');
    drapeCv.width = 256; drapeCv.height = 16;
    const dctx = drapeCv.getContext('2d');
    for (let x = 0; x < 256; x++) {
      const v = 10 + Math.round(9 * (0.5 + 0.5 * Math.sin(x / 256 * Math.PI * 2 * 7)));
      dctx.fillStyle = `rgb(${v + 6}, ${Math.round(v * 0.35)}, ${Math.round(v * 0.55)})`;
      dctx.fillRect(x, 0, 1, 16);
    }
    const drape = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.62),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(drapeCv), roughness: 1.0 }));
    drape.position.set(ROOM.minX + 0.03, 1.37, CHAIR_Z);
    drape.rotation.y = Math.PI / 2;
    scene.add(drape);
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.8, roughness: 0.35 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.8, 8), rodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(ROOM.minX + 0.06, 2.7, CHAIR_Z);
    scene.add(rod);
    [-0.9, 0.9].forEach((dz) => {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), rodMat);
      knob.position.set(ROOM.minX + 0.06, 2.7, CHAIR_Z + dz);
      scene.add(knob);
    });
    scene.add(g);
    girlWorldPos.set(ROOM.minX + 0.35, 1.4, CHAIR_Z);
    addCollider(ROOM.minX, 0, CHAIR_Z - 0.3, ROOM.minX + 0.6, 0.9, CHAIR_Z + 0.3);
  }

  // Чипсы на кровати, банки «Балтики 9» на полу и на столе, тарелка с хот-догом
  function buildSnacks(scene) {
    const BEER_CAPTION = 'Ммм, Балтика, девятка.. Живу в своей сети, с пивом и сосиской нет пути назад, прости..';
	const BEER_CAPTION2 = 'Балтика, чипсы.. Кайф!';
	const BEER_CAPTION3 = 'Девушки не пьют так много, старый бред и ЯД!';
    // Этикетка банки: тёмно-синяя с золотом, крупная «9»
    const canCv = document.createElement('canvas');
    canCv.width = 256; canCv.height = 128;
    const cctx = canCv.getContext('2d');
    const cg = cctx.createLinearGradient(0, 0, 0, 128);
    cg.addColorStop(0, '#0d1a3a'); cg.addColorStop(0.5, '#16285a'); cg.addColorStop(1, '#0a1430');
    cctx.fillStyle = cg; cctx.fillRect(0, 0, 256, 128);
    cctx.fillStyle = '#d9b450'; cctx.fillRect(0, 10, 256, 6); cctx.fillRect(0, 112, 256, 6);
    cctx.font = 'bold 22px Arial'; cctx.textAlign = 'center';
    cctx.fillText('БАЛТИКА', 64, 50); cctx.fillText('БАЛТИКА', 192, 50);
    cctx.font = 'bold 56px Georgia, serif';
    cctx.fillStyle = '#f2d27a';
    cctx.fillText('9', 64, 104); cctx.fillText('9', 192, 104);
    cctx.font = '12px Arial'; cctx.fillStyle = '#d9b450';
    cctx.fillText('КРЕПКОЕ', 128, 70);
    const canTex = new THREE.CanvasTexture(canCv);
    const canBody = new THREE.MeshStandardMaterial({ map: canTex, metalness: 0.6, roughness: 0.3 });
    const alu = new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.9, roughness: 0.25 });

    function makeCan(dented) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.13, 20), canBody);
      body.position.y = 0.075;
      if (dented) body.scale.set(1, 1, 0.82);
      c.add(body);
      const topRim = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.014, 20), alu);
      topRim.position.y = 0.147;
      c.add(topRim);
      const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.028, 0.012, 20), alu);
      bottom.position.y = 0.006;
      c.add(bottom);
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.002, 0.01), alu);
      tab.position.set(0.006, 0.155, 0);
      c.add(tab);
      // Невидимая зона клика — банка маленькая
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.y = 0.08;
      c.add(proxy);
      return c;
    }
    const canDef = (label) => ({ id: 'beer', prompt: label, captionTitle: 'БАЛТИКА 9', caption: BEER_CAPTION });
	const canDef2 = (label) => ({ id: 'beer', prompt: label, captionTitle: 'БАЛТИКА 9', caption: BEER_CAPTION3 });

    // Банки валяются на полу (лежат на боку) и одна стоит
    [[-34.2, -9.0, 0.6, true], [-33.75, -8.55, 2.1, false], [-34.75, -11.75, -0.8, true], [-32.4, -11.2, 1.3, false]].forEach(([x, z, ry, lying], i) => {
      const can = makeCan(i % 2 === 0);
      if (lying) {
        can.rotation.set(0, ry, Math.PI / 2);
        can.position.set(x, 0.06 + 0.033, z);
      } else {
        can.rotation.y = ry;
        can.position.set(x, 0.06, z);
      }
      scene.add(can);
      registerInteractable(can, canDef2('[ E ] ПОДНЯТЬ БАНКУ'));
    });
    // Банка на компьютерном столе
    const deskCan = makeCan(false);
    deskCan.position.set(-32.58, 0.82, ROOM.maxZ - 0.64);
    scene.add(deskCan);
    registerInteractable(deskCan, canDef('[ E ] ВЗЯТЬ БАНКУ'));

    // Пачка жёлтых чипсов на кровати
    const bagCv = document.createElement('canvas');
    bagCv.width = 128; bagCv.height = 192;
    const bctx = bagCv.getContext('2d');
    bctx.fillStyle = '#f7c81e'; bctx.fillRect(0, 0, 128, 192);
    bctx.fillStyle = '#e8b80c'; for (let y = 0; y < 192; y += 6) bctx.fillRect(0, y, 128, 2);
    bctx.fillStyle = '#d6121e';
    bctx.beginPath(); bctx.ellipse(64, 58, 50, 30, 0, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = '#f7c81e';
    bctx.beginPath(); bctx.ellipse(64, 58, 44, 24, 0, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = '#d6121e';
    bctx.beginPath(); bctx.ellipse(64, 58, 40, 20, 0, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = '#fff'; bctx.font = 'italic bold 30px Arial'; bctx.textAlign = 'center'; bctx.fillText("Lay's", 64, 69);
    bctx.fillStyle = '#e0a83a';
    [[40, 130], [70, 140], [95, 125], [55, 160], [85, 165]].forEach(([x, y]) => { bctx.beginPath(); bctx.ellipse(x, y, 18, 12, 0.4, 0, Math.PI * 2); bctx.fill(); });
    bctx.fillStyle = '#2a6a1a'; bctx.font = 'bold 13px Arial'; bctx.fillText('СМЕТАНА И ЛУК', 64, 105);
    const bag = new THREE.Group();
    const bagGeo = new THREE.BoxGeometry(0.2, 0.06, 0.28, 4, 2, 4);
    const bp = bagGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      const puff = (1 - Math.pow(Math.abs(x) / 0.1, 2)) * (1 - Math.pow(Math.abs(z) / 0.14, 4));
      bp.setY(i, y * (0.25 + 0.75 * Math.max(0, puff)));
    }
    bagGeo.computeVertexNormals();
    const bagMesh = new THREE.Mesh(bagGeo, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bagCv), metalness: 0.35, roughness: 0.35 }));
    bag.add(bagMesh);
    [-0.145, 0.145].forEach((sz) => {
      const crimp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.02), new THREE.MeshStandardMaterial({ color: 0xe8b80c, metalness: 0.4, roughness: 0.4 }));
      crimp.position.z = sz;
      bag.add(crimp);
    });
    // Несколько чипсов рядом с пачкой
    const chipMat = new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.7, side: THREE.DoubleSide });
    for (let k = 0; k < 5; k++) {
      const chip = new THREE.Mesh(new THREE.CircleGeometry(0.022, 8), chipMat);
      chip.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.6, 0, Math.random() * 3);
      chip.position.set(0.14 + Math.random() * 0.08, -0.02, -0.08 + k * 0.04);
      bag.add(chip);
    }
    bag.position.set(-35.35, 0.66, -10.15);
    bag.rotation.set(0, 0.7, 0.08);
    scene.add(bag);
    registerInteractable(bag, { id: 'chips', prompt: '[ E ] ВЗЯТЬ ЧИПСЫ', captionTitle: 'ЧИПСЫ', caption: BEER_CAPTION2 });

    // Тарелка с хот-догом на компьютерном столе
    const plate = new THREE.Group();
    const plateMesh = new THREE.Mesh(new THREE.LatheGeometry([
      [0, 0], [0.07, 0], [0.11, 0.012], [0.12, 0.02], [0.112, 0.018], [0.07, 0.008], [0, 0.008]
    ].map(([r, y]) => new THREE.Vector2(r, y)), 24), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.3 }));
    plate.add(plateMesh);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), new THREE.MeshStandardMaterial({ color: 0xc98a42, roughness: 0.7 }));
    bun.scale.set(2.9, 0.9, 0.85);   // вытянутая булочка
    bun.position.set(0, 0.035, 0);
    plate.add(bun);
    const sausage = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.19, 12), new THREE.MeshStandardMaterial({ color: 0x9a3a22, roughness: 0.4 }));
    sausage.rotation.z = Math.PI / 2;
    sausage.position.set(0, 0.058, 0);
    plate.add(sausage);
    [-0.095, 0.095].forEach((ex) => {
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), sausage.material);
      end.position.set(ex, 0.058, 0);
      plate.add(end);
    });
    const mustard = new THREE.MeshStandardMaterial({ color: 0xe8c21a, roughness: 0.5 });
    for (let k = 0; k < 7; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.03, 5), mustard);
      seg.rotation.set(0, k % 2 ? 0.9 : -0.9, Math.PI / 2);
      seg.position.set(-0.075 + k * 0.025, 0.073, 0);
      plate.add(seg);
    }
    plate.position.set(-33.7, 0.82, ROOM.maxZ - 0.62);
    plate.rotation.y = 0.4;
    scene.add(plate);
  }

  // Кухонный нож: лезвие вдоль +X (0…0.24), рукоять −0.11…0; плашмя — rotation.x = −π/2
  function makeKnife() {
    const knife = new THREE.Group();
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.lineTo(0.17, 0);
    bladeShape.quadraticCurveTo(0.22, 0.004, 0.24, 0.03);
    bladeShape.lineTo(0, 0.036);
    bladeShape.lineTo(0, 0);
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(bladeShape, { depth: 0.002, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: 0xd4d8dc, metalness: 0.9, roughness: 0.22 }));
    knife.add(blade);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.016), new THREE.MeshStandardMaterial({ color: 0x1b1210, roughness: 0.6 }));
    handle.position.set(-0.055, 0.017, 0.001);
    knife.add(handle);
    [-0.03, -0.075].forEach((x) => {
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.018, 8), new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.3 }));
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(x, 0.017, 0.001);
      knife.add(rivet);
    });
    return knife;
  }

  // Плюшевый мишка без головы рядом со слоником (виден после 80% воспоминаний):
  // лежит на спине, из шеи торчит синтепон, оторванная голова валяется рядом
  function buildBrokenBear(scene) {
    const g = new THREE.Group();
    const bearMat = new THREE.MeshStandardMaterial({ color: 0xc98f6b, roughness: 1.0 });
    const bearLight = new THREE.MeshStandardMaterial({ color: 0xf2d0b8, roughness: 1.0 });
    const fluffMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 1.0 });
    const woundMat = new THREE.MeshStandardMaterial({ color: 0x3a0a10, roughness: 0.9, side: THREE.DoubleSide });
    const stainMat = new THREE.MeshStandardMaterial({ color: 0x4a0b12, roughness: 0.4, transparent: true, opacity: 0.85 });

    // Туловище лежит на спине: «верх» (шея) смотрит по +X
    const torso = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bearMat);
    body.scale.set(1.15, 0.8, 0.95);
    torso.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), bearLight);
    belly.position.set(0, 0.06, 0);
    belly.scale.set(1.1, 0.5, 0.65);
    torso.add(belly);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), bearMat);
      arm.scale.set(1.6, 0.8, 1);
      arm.position.set(0.06, 0.0, s * 0.15);
      arm.rotation.y = s * 0.5;
      torso.add(arm);
      const leg = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bearMat);
      leg.scale.set(1.5, 0.9, 1);
      leg.position.set(-0.16, 0.0, s * 0.08);
      leg.rotation.y = -s * 0.35;
      torso.add(leg);
      const paw = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), bearLight);
      paw.position.set(-0.235, 0.0, s * 0.1);
      paw.rotation.y = -Math.PI / 2;
      torso.add(paw);
    });
    // Рваная шея: тёмный разрыв и торчащий синтепон
    const neck = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), woundMat);
    neck.position.set(0.158, 0.0, 0);
    neck.rotation.y = Math.PI / 2;
    torso.add(neck);
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.018 + Math.random() * 0.014, 8, 6), fluffMat);
      f.position.set(0.165 + Math.random() * 0.04, (Math.random() - 0.4) * 0.07, (Math.random() - 0.5) * 0.08);
      torso.add(f);
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8336d }));
    heart.position.set(0.04, 0.1, -0.03);
    torso.add(heart);
    torso.position.y = 0.11;
    g.add(torso);

    // Оторванная голова — откатилась в сторону и лежит на боку
    const head = new THREE.Group();
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bearMat);
    head.add(bh);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bearLight);
    snout.position.set(0.09, -0.02, 0);
    head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    nose.position.set(0.133, -0.012, 0);
    head.add(nose);
    [-0.07, 0.07].forEach((z) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), bearMat);
      ear.position.set(0, 0.1, z);
      head.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      eye.position.set(0.095, 0.03, z * 0.5);
      head.add(eye);
    });
    const headWound = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), woundMat);
    headWound.position.set(0, -0.104, 0);
    headWound.rotation.x = Math.PI / 2;
    head.add(headWound);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.016 + Math.random() * 0.01, 8, 6), fluffMat);
      f.position.set((Math.random() - 0.5) * 0.06, -0.11 - Math.random() * 0.02, (Math.random() - 0.5) * 0.06);
      head.add(f);
    }
    head.rotation.set(1.35, 0.6, 0.3);   // на боку, разрывом к туловищу
    head.position.set(0.56, 0.105, 0.2);
    g.add(head);

    // Клочья пуха между туловищем и головой и тёмные пятна
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.016 + Math.random() * 0.025, 8, 6), fluffMat);
      f.scale.y = 0.55;
      f.position.set(0.18 + Math.random() * 0.28, 0.012, (Math.random() - 0.4) * 0.3);
      g.add(f);
    }
    [[0.22, 0.02, 0.075], [0.38, 0.12, 0.04], [0.52, 0.19, 0.045]].forEach(([x, z, r]) => {
      const st = new THREE.Mesh(new THREE.CircleGeometry(r, 14), stainMat);
      st.rotation.x = -Math.PI / 2;
      st.position.set(x, 0.006, z);
      g.add(st);
    });

    g.position.set(-35.95, 0.06, -14.6);
    g.rotation.y = 2.5;
    g.visible = false;
    scene.add(g);
    brokenBear = g;
  }

  // Кровавые пятна на одеяле (появляются после 80% воспоминаний)
  function createBedBloodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 640;
    const ctx = cv.getContext('2d');
    const rnd = makeRnd(4242);
    // большое неровное пятно
    const blob = (cx, cy, r, alpha, color) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const n = 22;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * (0.7 + rnd() * 0.45);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.85;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };
    blob(250, 300, 120, 0.85, '#4a0408');
    blob(250, 300, 85, 0.9, '#6a070c');
    blob(270, 290, 45, 0.6, '#8a0c12');
    blob(120, 470, 55, 0.8, '#5a050a');
    blob(390, 140, 38, 0.8, '#5a050a');
    // подтёки к краю одеяла
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = '#5a050a';
    ctx.lineCap = 'round';
    [[300, 380, 330, 600, 14], [190, 360, 160, 630, 10], [330, 230, 470, 260, 9]].forEach(([x1, y1, x2, y2, w]) => {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + 20, (y1 + y2) / 2, x2, y2);
      ctx.stroke();
    });
    // смазанный след ладони
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#5a050a';
    ctx.beginPath(); ctx.ellipse(420, 470, 28, 34, 0.3, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.ellipse(395 + k * 17, 418 - Math.abs(k - 1.5) * 6, 7, 22, 0.25, 0, Math.PI * 2); ctx.fill();
    }
    // брызги
    ctx.fillStyle = '#5a050a';
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.6 + rnd() * 0.35;
      bloodSplat(ctx, 40 + rnd() * 440, 40 + rnd() * 560, 3 + rnd() * 9, rnd);
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  function buildBedBlood() {
    if (!bedGroup) return;
    const mat = new THREE.MeshStandardMaterial({
      map: createBedBloodTexture(), transparent: true, depthWrite: false, roughness: 0.35,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    // одеяло: локально X −0.395…1.055, верх Y = 0.62, ширина по Z 1.68
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.62), mat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0.38, 0.623, 0);
    decal.renderOrder = 1;
    bedGroup.add(decal);
  }

  // ==========================================================================
  // НАПОЛЬНОЕ ЗЕРКАЛО (в северо-западном углу)
  // ==========================================================================
  function buildMirror(scene) {
    const GW = 0.72, GH = 1.28;            // стекло 9:16 — как видео 720×1280
    const CY = 0.95;                        // центр стекла над полом
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf6dce6, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a6b8, roughness: 0.35, metalness: 0.4 });

    // Стойки с ножками и перекладиной
    [-1, 1].forEach((s) => {
      box(0.045, 1.78, 0.045, frameMat, s * 0.47, 0.89, -0.03, g);
      box(0.06, 0.035, 0.46, frameMat, s * 0.47, 0.018, -0.03, g);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), goldMat);
      finial.position.set(s * 0.47, 1.8, -0.03);
      g.add(finial);
    });
    box(0.94, 0.035, 0.035, frameMat, 0, 0.16, -0.03, g);

    // Рама на шарнирах, слегка отклонена назад
    const tilt = new THREE.Group();
    tilt.position.set(0, CY, -0.03);
    tilt.rotation.x = -0.07;
    g.add(tilt);
    const FW = 0.065;
    box(GW + FW * 2, FW, 0.04, frameMat, 0, GH / 2 + FW / 2, 0, tilt);
    box(GW + FW * 2, FW, 0.04, frameMat, 0, -GH / 2 - FW / 2, 0, tilt);
    box(FW, GH, 0.04, frameMat, -GW / 2 - FW / 2, 0, 0, tilt);
    box(FW, GH, 0.04, frameMat, GW / 2 + FW / 2, 0, 0, tilt);
    box(GW + FW * 2, GH + FW * 2, 0.012, new THREE.MeshStandardMaterial({ color: 0x3a2a30, roughness: 0.9 }), 0, 0, -0.022, tilt);
    // Сердечко-навершие
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), goldMat);
    heart.position.set(0, GH / 2 + FW + 0.02, 0.01);
    tilt.add(heart);
    [-1, 1].forEach((s) => {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), goldMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(s * (GW / 2 + FW + 0.02), 0, 0);
      tilt.add(pin);
    });

    // Чёрное стекло (без отражения, только блики от ламп)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH),
      new THREE.MeshStandardMaterial({ color: 0x040406, roughness: 0.06, metalness: 0.65 }));
    glass.position.z = 0.006;
    tilt.add(glass);

    // «Отражение» — видео поверх стекла, видно только во время воспроизведения
    mirrorVideo = document.createElement('video');
    mirrorVideo.playsInline = true;
    mirrorVideo.setAttribute('playsinline', '');
    mirrorVideo.preload = 'auto';
    mirrorVideo.style.display = 'none';
    document.body.appendChild(mirrorVideo);
    mirrorTex = new THREE.VideoTexture(mirrorVideo);
    mirrorTex.encoding = THREE.sRGBEncoding;
    mirrorTex.minFilter = THREE.LinearFilter;
    mirrorTex.magFilter = THREE.LinearFilter;
    if (window.VideoOptimizer) mirrorSync = window.VideoOptimizer.registerTexture(mirrorVideo, mirrorTex);
    mirrorScreen = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH),
      new THREE.MeshBasicMaterial({ map: mirrorTex, toneMapped: false }));
    mirrorScreen.position.z = 0.008;
    mirrorScreen.visible = false;
    tilt.add(mirrorScreen);
    mirrorVideo.addEventListener('playing', () => { if (mirrorPlaying && mirrorScreen) mirrorScreen.visible = true; });
    mirrorVideo.addEventListener('ended', () => { if (mirrorPlaying) stopMirror(); });
    mirrorVideo.addEventListener('error', () => {
      if (!mirrorPlaying) return;
      console.warn('[Room17] Не удалось воспроизвести видео зеркала', mirrorVideo.currentSrc);
      stopMirror();
    });

    // Невидимая зона клика
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(0, CY, 0.0);
    g.add(proxy);

    g.position.set(mirrorPos.x, 0.06, mirrorPos.z);
    // лицом к центру комнаты
    g.rotation.y = Math.atan2(-33.1 - mirrorPos.x, -10.0 - mirrorPos.z);
    scene.add(g);
    addCollider(mirrorPos.x - 0.38, 0, mirrorPos.z - 0.38, mirrorPos.x + 0.38, 1.9, mirrorPos.z + 0.38);
    registerInteractable(g, { id: 'mirror', prompt: '[ E ] ПОСМОТРЕТЬ В ЗЕРКАЛО' });
  }

  function playMirror() {
    showCaption('ЗЕРКАЛО', 'Зачем смотреть? Ты некрасивая и в зеркале.');
    if (!mirrorVideo || mirrorPlaying) return;
    mirrorPlaying = true;
    mirrorScreen.visible = false;          // покажем, когда пойдёт первый кадр
    mirrorVideo.src = 'pl/' + MIRROR_VIDEOS[mirrorIndex];
    mirrorIndex = (mirrorIndex + 1) % MIRROR_VIDEOS.length;
    mirrorVideo.currentTime = 0;
    mirrorVideo.volume = 1.0;
    const p = mirrorVideo.play();
    if (p && p.catch) p.catch((err) => { console.warn('[Room17] Зеркало: видео не запустилось', err); stopMirror(); });
  }

  function stopMirror() {
    mirrorPlaying = false;
    if (mirrorScreen) mirrorScreen.visible = false;   // зеркало снова тёмное
    if (mirrorVideo) {
      mirrorVideo.pause();
      mirrorVideo.removeAttribute('src');
      mirrorVideo.load();
    }
  }

  function buildDumbo(scene) {
    const g = new THREE.Group();
    const plush = new THREE.MeshStandardMaterial({ color: 0x9fb2c4, roughness: 1.0 });
    const plushDark = new THREE.MeshStandardMaterial({ color: 0x8396a8, roughness: 1.0 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf2a7bd, roughness: 1.0, side: THREE.DoubleSide });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.9 });
    const fluffMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 1.0 });
    const woundMat = new THREE.MeshStandardMaterial({ color: 0x3a0a10, roughness: 0.9, side: THREE.DoubleSide });

    const toy = new THREE.Group();
    // Тело и голова
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), plush);
    body.scale.set(1.0, 1.1, 0.92);
    body.position.y = 0.15;
    toy.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), plush);
    head.position.set(0, 0.36, 0.02);
    toy.add(head);
    // Огромные уши
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 18), plushDark);
      ear.rotation.set(Math.PI / 2, 0, side * 0.5);
      ear.position.set(side * 0.17, 0.36, -0.02);
      ear.scale.set(1, 1, 1.25);
      toy.add(ear);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18), pinkMat);
      inner.position.set(side * 0.17, 0.36, -0.01);
      inner.scale.set(1, 1.25, 1);
      inner.rotation.z = side * 0.5;
      toy.add(inner);
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      eyeW.position.set(side * 0.045, 0.39, 0.105);
      toy.add(eyeW);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111122 }));
      eye.position.set(side * 0.045, 0.39, 0.127);
      toy.add(eye);
      // Лапы
      const front = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 10), plush);
      front.rotation.x = Math.PI / 2.4;
      front.position.set(side * 0.08, 0.05, 0.13);
      toy.add(front);
      const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), plush);
      backLeg.position.set(side * 0.1, 0.05, -0.05);
      toy.add(backLeg);
    });
    // Хобот — изогнутая цепочка
    let tp = new THREE.Vector3(0, 0.34, 0.11);
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.035 - i * 0.004, 10, 8), plush);
      tp = tp.clone().add(new THREE.Vector3(0, -0.035 + i * 0.006, 0.03 - i * 0.002));
      seg.position.copy(tp);
      toy.add(seg);
    }
    // Шапочка и воротник
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 12), yellowMat);
    hat.position.set(0.03, 0.48, 0.0);
    hat.rotation.z = -0.3;
    toy.add(hat);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 16), yellowMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.27;
    toy.add(collar);

    // Распоротое брюхо и торчащий синтепон
    const wound = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), woundMat);
    wound.scale.set(0.7, 1.25, 1);
    wound.position.set(0, 0.16, 0.139);
    toy.add(wound);
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.022 + Math.random() * 0.018, 8, 6), fluffMat);
      f.position.set((Math.random() - 0.5) * 0.08, 0.1 + Math.random() * 0.12, 0.14 + Math.random() * 0.04);
      toy.add(f);
    }

    toy.rotation.x = -0.35; // завалился на спину
    toy.position.y = 0.03;
    g.add(toy);

    // Пух на полу вокруг игрушки
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.2 + Math.random() * 0.45;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.02 + Math.random() * 0.035, 8, 6), fluffMat);
      f.scale.y = 0.55;
      f.position.set(Math.cos(a) * r, 0.015, Math.sin(a) * r + 0.12);
      g.add(f);
    }

    // Кухонный нож
    const knife = makeKnife();
    knife.rotation.x = -Math.PI / 2; // лежит плашмя
    knife.rotation.z = 0.7;
    knife.position.set(0.38, 0.01, 0.3);
    g.add(knife);
    // Пара тёмных пятен рядом
    const stainMat = new THREE.MeshStandardMaterial({ color: 0x4a0b12, roughness: 0.4, transparent: true, opacity: 0.85 });
    [[0.3, 0.38, 0.05], [0.46, 0.2, 0.03]].forEach(([x, z, r]) => {
      const st = new THREE.Mesh(new THREE.CircleGeometry(r, 14), stainMat);
      st.rotation.x = -Math.PI / 2;
      st.position.set(x, 0.006, z);
      g.add(st);
    });

    g.position.set(-35.15, 0.06, -13.75);
    registerInteractable(g, {
      id: 'dumbo', prompt: '[ E ] ОСМОТРЕТЬ СЛОНИКА',
      captionTitle: 'СЛОНИК ДАМБО', caption: 'Голодаешь получается?'
    });
    g.rotation.y = 0.9;
    scene.add(g);
  }

  // ==========================================================================
  // UI: ПОДСКАЗКА, ЗАПИСКА, IPOD, КОМПЬЮТЕР, ПУЛЬТ ТЕЛЕВИЗОРА, ДЕНДИ
  // ==========================================================================
  function injectStyles() {
    if (document.getElementById('room17-styles')) return;
    const st = document.createElement('style');
    st.id = 'room17-styles';
    st.textContent = `
      #room17-caption {
        display: none; position: fixed; bottom: 75px; left: 50%; transform: translateX(-50%);
        max-width: 760px; width: 86%; box-sizing: border-box; padding: 16px 24px; text-align: center;
        background: rgba(30, 8, 20, 0.95); color: #ffe9f2; font: 17px/1.5 monospace; letter-spacing: 0.8px;
        border-left: 4px solid #ff4f8b; border-right: 4px solid #ff4f8b; box-shadow: 0 0 30px rgba(0,0,0,0.9);
        pointer-events: none; z-index: 10000;
      }
      #room17-caption-title { color: #ff8fb8; font-size: 13px; font-weight: bold; margin-bottom: 6px; text-transform: uppercase; }
      #room17-prompt {
        display: none; position: fixed; top: 55%; left: 50%; transform: translate(-50%, -50%);
        background: rgba(30, 10, 20, 0.92); border: 2px solid #ff7eb3; color: #ffe3ef;
        box-shadow: 0 0 18px rgba(255, 126, 179, 0.55);
        padding: 9px 22px; font: bold 14px monospace; letter-spacing: 2px; text-transform: uppercase;
        pointer-events: none; z-index: 10000; white-space: nowrap;
      }
      .r17-overlay {
        display: none; position: fixed; inset: 0; z-index: 20000;
        justify-content: center; align-items: center; flex-direction: column;
        font-family: monospace; box-sizing: border-box; padding: 12px;
      }
      #r17-note-modal { background: rgba(25, 6, 16, 0.86); backdrop-filter: blur(5px); z-index: 30000; }
      #r17-note-paper {
        position: relative; width: 640px; max-width: 92vw; max-height: 82vh; display: flex; flex-direction: column;
        background: repeating-linear-gradient(180deg, #fffafc 0px, #fffafc 31px, #f7c3d6 31px, #f7c3d6 32px);
        border-left: 6px double #ff8fb8; color: #3a1b2c; box-shadow: 0 0 45px rgba(0,0,0,0.9);
        transform: rotate(-0.6deg); box-sizing: border-box;
      }
      #r17-note-paper::before, #r17-note-paper::after {
        content: ""; position: absolute; top: -12px; width: 110px; height: 26px;
        background: rgba(255, 143, 184, 0.75); box-shadow: 0 1px 3px rgba(0,0,0,0.2);
      }
      #r17-note-paper::before { left: 30px; transform: rotate(-4deg); }
      #r17-note-paper::after { right: 30px; transform: rotate(5deg); }
      #r17-note-head {
        display: flex; justify-content: space-between; align-items: center; gap: 12px;
        padding: 26px 28px 10px; border-bottom: 2px dashed #f29ab9; flex-shrink: 0;
      }
      #r17-note-title { font: bold 17px monospace; letter-spacing: 2px; color: #b3124f; text-transform: uppercase; }
      .r17-btn {
        background: #3a1426; color: #ffe3ef; border: 1px solid #ff7eb3; font: 12px monospace;
        padding: 7px 14px; cursor: pointer; letter-spacing: 1px; white-space: nowrap;
      }
      .r17-btn:hover { background: #d6155a; color: #fff; }
      #r17-note-text {
        padding: 18px 28px 26px; overflow-y: auto; white-space: pre-wrap; word-wrap: break-word;
        font: italic 19px/32px "Segoe Print", "Comic Sans MS", Georgia, serif; color: #3a1b2c;
      }
      #r17-note-foot { padding: 8px 28px 14px; font-size: 12px; color: #b0607f; flex-shrink: 0; }

      #r17-ipod-overlay { background: radial-gradient(circle at center, rgba(70, 20, 45, 0.9), rgba(10, 3, 8, 0.96)); }
      #r17-ipod {
        width: 300px; height: 500px; border-radius: 36px; box-sizing: border-box; padding: 22px 22px 0;
        background: linear-gradient(160deg, #ffffff 0%, #eeeef1 55%, #d9d9de 100%);
        box-shadow: 0 0 0 2px #c9c9cf, 0 30px 60px rgba(0,0,0,0.75), inset 0 2px 3px #fff;
        display: flex; flex-direction: column; align-items: center; user-select: none;
      }
      #r17-ipod-screen {
        width: 100%; height: 200px; border-radius: 6px; box-sizing: border-box; overflow: hidden;
        background: linear-gradient(#f4f8fb, #dbe5ee); border: 3px solid #5c636b;
        box-shadow: inset 0 0 8px rgba(0,0,0,0.35); display: flex; flex-direction: column;
        font-family: "Chicago", "Lucida Grande", Tahoma, Arial, sans-serif; color: #1c2430;
      }
      #r17-ipod-bar {
        display: flex; justify-content: space-between; align-items: center; font-size: 11px; font-weight: bold;
        padding: 3px 7px; background: linear-gradient(#fdfdfd, #c9d3dc); border-bottom: 1px solid #8a97a3;
      }
      #r17-ipod-batt { width: 20px; height: 9px; border: 1px solid #333; position: relative; }
      #r17-ipod-batt::after { content: ""; position: absolute; inset: 1px 4px 1px 1px; background: #5bc236; }
      #r17-ipod-main { display: flex; gap: 9px; padding: 9px 9px 4px; flex: 1; min-height: 0; }
      #r17-ipod-cover {
        width: 104px; height: 104px; object-fit: cover; flex-shrink: 0; background: #b9c4ce;
        box-shadow: 0 2px 5px rgba(0,0,0,0.35);
      }
      #r17-ipod-info { display: flex; flex-direction: column; justify-content: center; min-width: 0; font-size: 12px; }
      #r17-ipod-title { font-weight: bold; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #r17-ipod-sub { color: #4d5866; margin-top: 3px; }
      #r17-ipod-state { margin-top: 8px; font-size: 11px; color: #b3124f; font-weight: bold; }
      #r17-ipod-prog { padding: 0 10px 9px; font-size: 10px; }
      #r17-ipod-track {
        height: 8px; border: 1px solid #5c636b; background: #fff; cursor: pointer; margin-bottom: 3px;
      }
      #r17-ipod-fill { height: 100%; width: 0%; background: linear-gradient(#7fb2e5, #2f6db5); }
      #r17-ipod-times { display: flex; justify-content: space-between; }
      #r17-ipod-wheel {
        position: relative; width: 210px; height: 210px; border-radius: 50%; margin-top: 34px;
        background: radial-gradient(circle at 50% 40%, #fbfbfc, #e3e3e7);
        box-shadow: inset 0 1px 4px rgba(0,0,0,0.25), 0 1px 0 #fff;
      }
      .r17-wbtn {
        position: absolute; border: none; background: transparent; color: #9a9aa2; cursor: pointer;
        font: bold 13px Arial, sans-serif; letter-spacing: 1px; padding: 8px;
      }
      .r17-wbtn:hover { color: #d6155a; }
      #r17-w-menu { top: 10px; left: 50%; transform: translateX(-50%); }
      #r17-w-prev { left: 8px; top: 50%; transform: translateY(-50%); }
      #r17-w-next { right: 8px; top: 50%; transform: translateY(-50%); }
      #r17-w-pp { bottom: 8px; left: 50%; transform: translateX(-50%); }
      #r17-w-center {
        position: absolute; left: 50%; top: 50%; width: 82px; height: 82px; transform: translate(-50%, -50%);
        border-radius: 50%; border: 1px solid #cfcfd5; cursor: pointer;
        background: linear-gradient(#f2f2f5, #ffffff); box-shadow: 0 1px 3px rgba(0,0,0,0.25);
        font: bold 14px Arial, sans-serif; color: #555; letter-spacing: 1px;
      }
      #r17-w-center:hover { color: #d6155a; }
      #r17-w-center:active { background: linear-gradient(#e6e6ea, #f5f5f7); }
      .r17-hint { margin-top: 18px; color: #ffb3cf; font-size: 12px; letter-spacing: 1.5px; text-align: center; }

      #r17-pc-overlay { background: radial-gradient(circle at center, #2a1420 0%, #080306 100%); }
      #r17-pc-top {
        width: 820px; max-width: 96vw; display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 10px; gap: 12px;
      }
      #r17-pc-buttons { display: flex; gap: 10px; }
      #r17-pc-title { color: #ffd34d; font-size: 14px; letter-spacing: 2px; font-weight: bold; }
      #r17-pc-frame {
        width: 820px; max-width: 96vw; height: 640px; max-height: calc(100vh - 120px);
        background: #d9d3c2; border-radius: 14px; padding: 14px; box-sizing: border-box;
        box-shadow: 0 0 0 3px #b9b2a0, 0 0 50px rgba(0,0,0,0.9), inset 0 0 18px rgba(0,0,0,0.25);
      }
      #r17-pc-iframe { width: 100%; height: 100%; border: none; display: block; background: #008080; border-radius: 6px; }
      #r17-pc-hint, .r17-pc-hint { margin-top: 10px; color: #ffe3a0; font-size: 12px; letter-spacing: 1px; text-align: center; }

      #r17-tv-overlay { background: linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 55%, rgba(10,4,8,0.75) 100%);
        align-items: flex-end; padding-right: 6vw; }
      #r17-remote {
        width: 210px; border-radius: 26px 26px 40px 40px; padding: 18px 16px 22px; box-sizing: border-box;
        background: linear-gradient(160deg, #2c2c31, #151518); box-shadow: 0 20px 50px rgba(0,0,0,0.85), inset 0 1px 2px #555;
        display: flex; flex-direction: column; gap: 10px; align-items: stretch; font-family: Arial, sans-serif;
      }
      #r17-remote-brand { text-align: center; color: #9a9aa2; font-size: 11px; letter-spacing: 3px; }
      #r17-remote-lcd {
        background: #9fb38c; color: #1d2a12; border-radius: 4px; padding: 6px 8px; text-align: center;
        font: bold 16px 'Courier New', monospace; box-shadow: inset 0 0 6px rgba(0,0,0,0.5); min-height: 22px;
      }
      .r17-rrow { display: flex; gap: 8px; }
      .r17-rbtn {
        flex: 1; border: none; border-radius: 14px; padding: 9px 4px; cursor: pointer;
        background: linear-gradient(#4a4a52, #2e2e34); color: #eee; font: bold 12px Arial, sans-serif;
        box-shadow: 0 2px 0 #0b0b0d, inset 0 1px 1px rgba(255,255,255,0.15);
      }
      .r17-rbtn:hover { background: linear-gradient(#5d5d67, #3a3a42); }
      .r17-rbtn:active { transform: translateY(1px); box-shadow: 0 1px 0 #0b0b0d; }
      .r17-rbtn.red { background: linear-gradient(#d23a3a, #9b1818); }
      .r17-rbtn.yellow { background: linear-gradient(#f2c230, #c4921a); color: #2a1a00; }
      .r17-rbtn.active { outline: 2px solid #4dff6a; }
      #r17-r-nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
      #r17-tv-hint { margin-top: 12px; color: #ffe3ef; font-size: 12px; letter-spacing: 1px; text-align: right; max-width: 320px; line-height: 1.5; }

      #r17-dendy-overlay { background: radial-gradient(circle at center, #1d1030 0%, #050208 100%); }
      #r17-dendy-top {
        width: 900px; max-width: 96vw; display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 10px; gap: 10px;
      }
      #r17-dendy-title { color: #ffcf2b; font-size: 15px; letter-spacing: 3px; font-weight: bold; font-style: italic; }
      #r17-dendy-frame {
        width: 900px; max-width: 96vw; height: 680px; max-height: calc(100vh - 120px);
        background: #2b2b30; border-radius: 18px; padding: 16px; box-sizing: border-box;
        box-shadow: 0 0 0 3px #111, 0 0 50px rgba(0,0,0,0.9);
      }
      #r17-dendy-iframe { width: 100%; height: 100%; border: none; display: block; background: #000; border-radius: 10px; }

      #r17-daw-overlay { background: radial-gradient(circle at center, #2a1630 0%, #07030a 100%); padding: 8px; }
      #r17-daw-top {
        width: 1320px; max-width: 98vw; display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 6px; gap: 10px;
      }
      #r17-daw-title { color: #ffb347; font-size: 14px; letter-spacing: 3px; font-weight: bold; }
      #r17-daw-frame {
        width: 1320px; max-width: 98vw; height: 820px; max-height: calc(100vh - 78px);
        background: linear-gradient(#2a2b30, #17181b); border-radius: 16px; padding: 12px; box-sizing: border-box;
        box-shadow: 0 0 0 2px #0b0b0d, 0 0 0 4px #c3c6cc, 0 0 60px rgba(0,0,0,0.9);
      }
      #r17-daw-iframe { width: 100%; height: 100%; border: none; display: block; background: #23292d; border-radius: 4px; }

      #r17-alice-overlay { background: radial-gradient(circle at center, rgba(40, 18, 70, 0.78), rgba(6, 3, 12, 0.9)); }
      #r17-alice-overlay.awake { background: radial-gradient(circle at center, rgba(80, 6, 6, 0.8), rgba(10, 0, 0, 0.93)); }
      #r17-alice {
        width: 440px; max-width: 92vw; max-height: 92vh; overflow-y: auto; box-sizing: border-box; padding: 22px 22px 18px;
        background: rgba(18, 12, 30, 0.95); border: 1px solid #a070ff; border-radius: 18px;
        box-shadow: 0 0 40px rgba(160, 112, 255, 0.45), inset 0 0 20px rgba(0,0,0,0.6);
        display: flex; flex-direction: column; gap: 10px; font-family: Arial, sans-serif;
      }
      #r17-alice-overlay.awake #r17-alice { border-color: #ff2a1a; box-shadow: 0 0 40px rgba(255, 30, 20, 0.5), inset 0 0 20px rgba(0,0,0,0.6); background: rgba(24, 4, 4, 0.95); }
      #r17-alice-head { display: flex; align-items: center; gap: 12px; margin-bottom: 6px; }
      #r17-alice-ring {
        width: 34px; height: 34px; border-radius: 50%; flex-shrink: 0; box-sizing: border-box;
        border: 4px solid #a070ff; box-shadow: 0 0 14px #a070ff; animation: r17AliceRing 1.6s ease-in-out infinite;
      }
      #r17-alice-overlay.awake #r17-alice-ring { border-color: #ff2a1a; box-shadow: 0 0 14px #ff2a1a; }
      @keyframes r17AliceRing { 50% { opacity: 0.45; transform: scale(0.92); } }
      #r17-alice-title { color: #e6d6ff; font: bold 15px monospace; letter-spacing: 3px; }
      #r17-alice-overlay.awake #r17-alice-title { color: #ffb3a8; }
      .r17-abtn {
        text-align: left; border: 1px solid #5a3e8a; border-radius: 10px; padding: 12px 14px; cursor: pointer;
        background: linear-gradient(#2a1d44, #1c1330); color: #f2eaff; font: 15px Arial, sans-serif;
      }
      .r17-abtn b { color: #a070ff; margin-right: 8px; font-family: monospace; }
      .r17-abtn:hover, .r17-abtn:focus { background: linear-gradient(#4a2f7a, #2e1d50); outline: none; }
      #r17-alice-overlay.awake .r17-abtn { border-color: #7a1a14; background: linear-gradient(#3a0a08, #220504); color: #ffe0dc; }
      #r17-alice-overlay.awake .r17-abtn b { color: #ff3a2a; }
      #r17-alice-overlay.awake .r17-abtn:hover { background: linear-gradient(#6a1210, #3a0606); }
    `;
    document.head.appendChild(st);
  }

  function ensureUI() {
    if (uiPrompt) return;
    injectStyles();

    uiPrompt = document.createElement('div');
    uiPrompt.id = 'room17-prompt';
    document.body.appendChild(uiPrompt);

    const cap = document.createElement('div');
    cap.id = 'room17-caption';
    cap.innerHTML = '<div id="room17-caption-title"></div><div id="room17-caption-text"></div>';
    document.body.appendChild(cap);

    // Записка
    const nm = document.createElement('div');
    nm.id = 'r17-note-modal';
    nm.className = 'r17-overlay';
    nm.innerHTML = `
      <div id="r17-note-paper">
        <div id="r17-note-head">
          <div id="r17-note-title"></div>
          <button class="r17-btn" id="r17-note-close">ЗАКРЫТЬ [ E / ESC ]</button>
        </div>
        <div id="r17-note-text"></div>
        <div id="r17-note-foot">♥ ПЛЮШЕВЫЙ АД ♥</div>
      </div>`;
    document.body.appendChild(nm);
    nm.addEventListener('click', (e) => { if (e.target === nm) closeUI(); });
    document.getElementById('r17-note-close').addEventListener('click', () => closeUI());

    // iPod
    const io = document.createElement('div');
    io.id = 'r17-ipod-overlay';
    io.className = 'r17-overlay';
    io.innerHTML = `
      <div id="r17-ipod">
        <div id="r17-ipod-screen">
          <div id="r17-ipod-bar"><span id="r17-ipod-icon">❚❚</span><span>Now Playing</span><span id="r17-ipod-batt"></span></div>
          <div id="r17-ipod-main">
            <img id="r17-ipod-cover" alt="">
            <div id="r17-ipod-info">
              <div id="r17-ipod-title">song</div>
              <div id="r17-ipod-sub">Плюшевый АД</div>
              <div id="r17-ipod-sub2" style="color:#4d5866;margin-top:2px;">1 of 1</div>
              <div id="r17-ipod-state">ПАУЗА</div>
            </div>
          </div>
          <div id="r17-ipod-prog">
            <div id="r17-ipod-track"><div id="r17-ipod-fill"></div></div>
            <div id="r17-ipod-times"><span id="r17-ipod-cur">0:00</span><span id="r17-ipod-left">-0:00</span></div>
          </div>
        </div>
        <div id="r17-ipod-wheel">
          <button class="r17-wbtn" id="r17-w-menu" title="Закрыть">MENU</button>
          <button class="r17-wbtn" id="r17-w-prev" title="В начало">⏮</button>
          <button class="r17-wbtn" id="r17-w-next" title="+10 сек">⏭</button>
          <button class="r17-wbtn" id="r17-w-pp" title="Play / Pause">▶❚❚</button>
          <button id="r17-w-center">PLAY</button>
        </div>
      </div>
      <div class="r17-hint">[ ПРОБЕЛ ] / кнопка PLAY — играть / пауза &nbsp;|&nbsp; [ ← ] в начало &nbsp;|&nbsp; MENU / [ E ] / [ ESC ] — положить плеер</div>`;
    document.body.appendChild(io);
    io.addEventListener('click', (e) => { if (e.target === io) closeUI(); });
    document.getElementById('r17-w-menu').addEventListener('click', () => closeUI());
    document.getElementById('r17-w-center').addEventListener('click', togglePlay);
    document.getElementById('r17-w-pp').addEventListener('click', togglePlay);
    document.getElementById('r17-w-prev').addEventListener('click', () => {
      if (songAudio) { songAudio.currentTime = 0; updateIpodUI(); }
    });
    document.getElementById('r17-w-next').addEventListener('click', () => {
      if (songAudio && isFinite(songAudio.duration)) {
        songAudio.currentTime = Math.min(songAudio.duration - 0.1, songAudio.currentTime + 10);
        updateIpodUI();
      }
    });
    document.getElementById('r17-ipod-track').addEventListener('click', (e) => {
      if (!songAudio || !isFinite(songAudio.duration)) return;
      const r = e.currentTarget.getBoundingClientRect();
      songAudio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * songAudio.duration;
      updateIpodUI();
    });

    // Компьютер
    const po = document.createElement('div');
    po.id = 'r17-pc-overlay';
    po.className = 'r17-overlay';
    po.innerHTML = `
      <div id="r17-pc-top">
        <div id="r17-pc-title">PENTIUM III · WINDOWS 95</div>
        <div id="r17-pc-buttons">
          <button class="r17-btn" id="r17-pc-reset" title="Перезапустить компьютер: образ диска загружается заново">RESET</button>
          <button class="r17-btn" id="r17-pc-exit">ВСТАТЬ ИЗ-ЗА КОМПЬЮТЕРА [ ESC ]</button>
        </div>
      </div>
      <div id="r17-pc-frame"></div>
      <div id="r17-pc-hint">Клик по экрану — захватить мышь в Windows 95 &nbsp;|&nbsp; [ ESC ] — освободить мышь &nbsp;|&nbsp; [ ESC ] ещё раз или кнопка вверху — вернуться в игру</div>`;
    document.body.appendChild(po);
    document.getElementById('r17-pc-exit').addEventListener('click', () => closeUI());
    document.getElementById('r17-pc-reset').addEventListener('click', (e) => { e.currentTarget.blur(); resetPC(); });

    // Пульт телевизора
    const tvo = document.createElement('div');
    tvo.id = 'r17-tv-overlay';
    tvo.className = 'r17-overlay';
    tvo.innerHTML = `
      <div id="r17-remote">
        <div id="r17-remote-brand">ЭЛЕКТРОН · ПДУ</div>
        <div id="r17-remote-lcd">CH 1</div>
        <div class="r17-rrow">
          <button class="r17-rbtn red" id="r17-r-power" title="Выключить [P]">ВЫКЛ</button>
          <button class="r17-rbtn" id="r17-r-av" title="Вход AV — Денди">AV</button>
        </div>
        <div class="r17-rrow">
          <button class="r17-rbtn" id="r17-r-prev" title="Предыдущий канал">&lt; CH</button>
          <button class="r17-rbtn" id="r17-r-next" title="Следующий канал">CH &gt;</button>
        </div>
        <div class="r17-rrow">
          <button class="r17-rbtn" id="r17-r-vdown" title="Тише">VOL -</button>
          <button class="r17-rbtn" id="r17-r-vup" title="Громче">VOL +</button>
        </div>
        <div id="r17-r-nums"></div>
        <button class="r17-rbtn yellow" id="r17-r-dendy" title="[D]">ПОИГРАТЬ В ДЕНДИ</button>
        <button class="r17-rbtn" id="r17-r-close">ПОЛОЖИТЬ ПУЛЬТ [ E ]</button>
      </div>
      <div id="r17-tv-hint">[ &larr; &rarr; ] каналы &middot; [ 1-9 ] номер канала &middot; [ &uarr; &darr; ] громкость<br>[ D ] Денди &middot; [ P ] выключить &middot; [ E / ESC ] положить пульт</div>`;
    document.body.appendChild(tvo);
    document.getElementById('r17-r-power').addEventListener('click', () => { tvTurnOff(); closeUI(); });
    document.getElementById('r17-r-av').addEventListener('click', () => switchToDendy());
    document.getElementById('r17-r-prev').addEventListener('click', () => stepChannel(-1));
    document.getElementById('r17-r-next').addEventListener('click', () => stepChannel(1));
    document.getElementById('r17-r-vdown').addEventListener('click', () => changeVolume(-0.1));
    document.getElementById('r17-r-vup').addEventListener('click', () => changeVolume(0.1));
    document.getElementById('r17-r-dendy').addEventListener('click', () => switchToDendy());
    document.getElementById('r17-r-close').addEventListener('click', () => closeUI());
    tvo.addEventListener('click', (e) => { if (e.target === tvo) closeUI(); });

    // Денди
    const dno = document.createElement('div');
    dno.id = 'r17-dendy-overlay';
    dno.className = 'r17-overlay';
    dno.innerHTML = `
      <div id="r17-dendy-top">
        <div id="r17-dendy-title">DENDY &middot; 8 BIT</div>
        <div style="display:flex; gap:10px;">
          <button class="r17-btn" id="r17-dendy-menu">ВЫБОР ИГРЫ</button>
          <button class="r17-btn" id="r17-dendy-exit">ВЫКЛЮЧИТЬ ДЕНДИ [ ESC ]</button>
        </div>
      </div>
      <div id="r17-dendy-frame"></div>
      <div class="r17-pc-hint">Стрелки — крестовина &middot; X — A &middot; Z — B &middot; ENTER — Start &middot; SHIFT — Select &middot; BACKSPACE — выбор игры &middot; [ ESC ] — вернуться в комнату</div>`;
    document.body.appendChild(dno);
    document.getElementById('r17-dendy-exit').addEventListener('click', () => closeUI());
    document.getElementById('r17-dendy-menu').addEventListener('click', () => {
      try { dendyIframe.contentWindow.dendy.showMenu(); dendyIframe.contentWindow.focus(); } catch (e) {}
    });

    // Ноутбук с DAW
    const dwo = document.createElement('div');
    dwo.id = 'r17-daw-overlay';
    dwo.className = 'r17-overlay';
    dwo.innerHTML = `
      <div id="r17-daw-top">
        <div id="r17-daw-title">НОУТБУК &middot; PL STUDIO</div>
        <div style="display:flex; gap:10px;">
          <button class="r17-btn" id="r17-daw-stop">ОСТАНОВИТЬ МУЗЫКУ</button>
          <button class="r17-btn" id="r17-daw-exit">ЗАКРЫТЬ НОУТБУК [ ESC ]</button>
        </div>
      </div>
      <div id="r17-daw-frame"></div>
      <div class="r17-pc-hint">ПРОБЕЛ — играть/стоп &middot; Z…M и Q…P — пианино &middot; F5–F9 — окна &middot; HELP — все клавиши &middot; включённый трек продолжит играть в комнате</div>`;
    document.body.appendChild(dwo);
    document.getElementById('r17-daw-exit').addEventListener('click', () => closeUI());
    document.getElementById('r17-daw-stop').addEventListener('click', () => {
      try { dawIframe.contentWindow.plStudio.stop(); dawIframe.contentWindow.focus(); } catch (e) {}
    });

    // Колонка «Алиса»
    const ao = document.createElement('div');
    ao.id = 'r17-alice-overlay';
    ao.className = 'r17-overlay';
    ao.innerHTML = `
      <div id="r17-alice">
        <div id="r17-alice-head"><div id="r17-alice-ring"></div><div id="r17-alice-title">АЛИСА · УМНАЯ КОЛОНКА</div></div>
        <div id="r17-alice-list" style="display:flex; flex-direction:column; gap:10px;"></div>
        <button class="r17-btn" id="r17-alice-close" style="margin-top:6px;">ОТОЙТИ ОТ КОЛОНКИ [ E / ESC ]</button>
      </div>
      <div class="r17-hint">[ 1-5 ] или клик — задать вопрос</div>`;
    document.body.appendChild(ao);
    ao.addEventListener('click', (e) => { if (e.target === ao) closeUI(); });
    document.getElementById('r17-alice-close').addEventListener('click', () => closeUI());
  }

  // --- колонка «Алиса» ---
  function aliceQuestions() {
    return awakened ? ALICE_QUESTIONS_AWAKE : ALICE_QUESTIONS;
  }

  function renderAliceMenu() {
    const list = document.getElementById('r17-alice-list');
    if (!list) return;
    document.getElementById('r17-alice-overlay').classList.toggle('awake', awakened);
    list.innerHTML = '';
    aliceQuestions().forEach((q, i) => {
      const b = document.createElement('button');
      b.className = 'r17-abtn';
      b.innerHTML = `<b>${i + 1}</b>`;
      b.appendChild(document.createTextNode(q.text));
      b.addEventListener('click', () => askAlice(i));
      list.appendChild(b);
    });
  }

  function openAlice(controls) {
    openUI('alice', controls);
    renderAliceMenu();
    document.getElementById('r17-alice-overlay').style.display = 'flex';
  }

  function makeAliceAudio(file) {
    const a = new Audio('alice/' + file);
    a.preload = 'auto';
    a.addEventListener('error', () => console.warn('[Room17] Алиса: не удалось загрузить alice/' + file));
    return a;
  }

  function stopAudio(a) {
    if (!a) return;
    try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) {}
  }

  function askAlice(i) {
    const q = aliceQuestions()[i];
    if (!q) return;
    if (q.stopMusic) { stopAudio(aliceMusic); aliceMusic = null; }
    if (q.voice) {
      stopAudio(aliceVoice);
      aliceVoice = makeAliceAudio(q.voice);
      aliceVoice.volume = 1.0;
      const p = aliceVoice.play();
      if (p && p.catch) p.catch((err) => console.warn('[Room17] Алиса: голос не запустился', err));
    }
    if (q.music) {
      stopAudio(aliceMusic);
      aliceMusic = makeAliceAudio(q.music);
      aliceMusic.volume = 1.0;
      const p = aliceMusic.play();
      if (p && p.catch) p.catch((err) => console.warn('[Room17] Алиса: музыка не запустилась', err));
    }
    // Ответ слушаем уже в комнате
    closeUI();
  }

  function aliceSpeaking() {
    return (aliceVoice && !aliceVoice.paused && !aliceVoice.ended) || (aliceMusic && !aliceMusic.paused && !aliceMusic.ended);
  }

  // Громкость по расстоянию до колонки: громко рядом, на выходе из комнаты уже не слышно
  function nearVolume(d, full, zero) {
    return d <= full ? 1.0 : Math.max(0, 1.0 - (d - full) / (zero - full));
  }

  // --- надпись-субтитр (без открытия окна и без освобождения мыши) ---
  let captionTimer = null;
  function showCaption(title, text) {
    ensureUI();
    const box = document.getElementById('room17-caption');
    document.getElementById('room17-caption-title').textContent = title || '';
    document.getElementById('room17-caption-text').textContent = `«${text}»`;
    box.style.display = 'block';
    if (captionTimer) clearTimeout(captionTimer);
    captionTimer = setTimeout(() => { box.style.display = 'none'; }, 6500);
  }

  // --- общие open/close ---
  function openUI(kind, controls) {
    ensureUI();
    activeUI = kind;
    controlsRef = controls || controlsRef;
    if (uiPrompt) uiPrompt.style.display = 'none';
    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';
    if (controls && controls.unlock) controls.unlock();
    else if (document.exitPointerLock) document.exitPointerLock();
  }

  function relock() {
    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';
    try { window.focus(); } catch (e) {}
    try {
      const p = document.body.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
    // Если браузер не вернул захват мыши (например, сразу после ESC) — показываем экран «кликните для входа»
    setTimeout(() => {
      if (!activeUI && document.pointerLockElement !== document.body && blockerEl) {
        blockerEl.style.display = 'flex';
      }
    }, 400);
  }

  function closeUI() {
    if (!activeUI) return;
    const kind = activeUI;
    activeUI = null;
    if (kind === 'note') {
      document.getElementById('r17-note-modal').style.display = 'none';
    } else if (kind === 'ipod') {
      document.getElementById('r17-ipod-overlay').style.display = 'none';
    } else if (kind === 'pc') {
      captureEmulatorScreen();
      pauseEmulator(true);
      try {
        const d = pcIframe && pcIframe.contentDocument;
        if (d && d.pointerLockElement && d.exitPointerLock) d.exitPointerLock();
      } catch (e) {}
      if (pcIframe) pcIframe.blur();
      document.getElementById('r17-pc-overlay').style.display = 'none';
    } else if (kind === 'tv') {
      document.getElementById('r17-tv-overlay').style.display = 'none';
    } else if (kind === 'alice') {
      document.getElementById('r17-alice-overlay').style.display = 'none';
    } else if (kind === 'daw') {
      if (dawIframe) dawIframe.blur();
      document.getElementById('r17-daw-overlay').style.display = 'none';
      laptopLastKey = '';
      drawLaptopScreen();
    } else if (kind === 'dendy') {
      captureDendyScreen();
      try { dendyIframe.contentWindow.dendy.pause(); } catch (e) {}
      if (dendyIframe) dendyIframe.blur();
      document.getElementById('r17-dendy-overlay').style.display = 'none';
    }
    relock();
  }

  // --- записка ---
  function openNote(file, title, controls) {
    openUI('note', controls);
    const modal = document.getElementById('r17-note-modal');
    const titleEl = document.getElementById('r17-note-title');
    const textEl = document.getElementById('r17-note-text');
    titleEl.textContent = title;
    textEl.scrollTop = 0;
    modal.style.display = 'flex';
    if (textCache[file] !== undefined) {
      textEl.textContent = textCache[file];
      return;
    }
    textEl.textContent = '...';
    fetch(`pl/${file}.txt`)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then((txt) => {
        if (!txt.trim()) txt = '...';
        textCache[file] = txt;
        if (activeUI === 'note') textEl.textContent = txt;
      })
      .catch((err) => {
        console.warn(`[Room17] Не удалось загрузить pl/${file}.txt:`, err);
        if (activeUI === 'note') textEl.textContent = `(Записка pl/${file}.txt не найдена)`;
      });
  }

  // --- iPod ---
  function fmtTime(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function ensureSong() {
    if (songAudio) return;
    songAudio = new Audio(iPodSongFile);
    songAudio.preload = 'auto';
    songAudio.addEventListener('error', () => {
      songError = true;
      console.warn('[Room17] Файл ' + iPodSongFile + ' не найден или не поддерживается.');
      updateIpodUI();
    });
    ['play', 'pause', 'ended', 'loadedmetadata', 'timeupdate'].forEach((ev) => {
      songAudio.addEventListener(ev, updateIpodUI);
    });
  }

  function togglePlay() {
    ensureSong();
    if (songError) { updateIpodUI(); return; }
    if (songAudio.paused) {
      songAudio.volume = 1.0;
      const p = songAudio.play();
      if (p && p.catch) p.catch((err) => {
        console.warn('[Room17] Не удалось воспроизвести ' + iPodSongFile + ':', err);
        updateIpodUI();
      });
    } else {
      songAudio.pause();
    }
    updateIpodUI();
  }

  function updateIpodUI() {
    if (activeUI !== 'ipod' || !songAudio) return;
    const playing = !songAudio.paused && !songAudio.ended;
    const center = document.getElementById('r17-w-center');
    const state = document.getElementById('r17-ipod-state');
    const icon = document.getElementById('r17-ipod-icon');
    center.textContent = playing ? 'PAUSE' : 'PLAY';
    icon.textContent = playing ? '▶' : '❚❚';
    if (songError) {
      state.textContent = iPodSongFile.replace('pl/', '') + ' НЕ НАЙДЕН';
    } else {
      state.textContent = playing ? '♪ ИГРАЕТ' : 'ПАУЗА';
    }
    const dur = songAudio.duration;
    const cur = songAudio.currentTime;
    document.getElementById('r17-ipod-fill').style.width = (isFinite(dur) && dur > 0 ? (cur / dur) * 100 : 0) + '%';
    document.getElementById('r17-ipod-cur').textContent = fmtTime(cur);
    document.getElementById('r17-ipod-left').textContent = '-' + fmtTime((isFinite(dur) ? dur : 0) - cur);
  }

  function drawCoverToWorldIpod(img) {
    if (coverDrawnToWorld || !ipodScreenCanvas) return;
    coverDrawnToWorld = true;
    const ctx = ipodScreenCanvas.getContext('2d');
    try {
      ctx.drawImage(img, 14, 14, 100, 78);
      ipodScreenTex.needsUpdate = true;
    } catch (e) {}
  }

  function openIpod(controls) {
    openUI('ipod', controls);
    ensureSong();
    const cover = document.getElementById('r17-ipod-cover');
    if (cover.getAttribute('src') !== iPodCoverFile) {
      cover.addEventListener('load', () => drawCoverToWorldIpod(cover), { once: true });
      cover.src = iPodCoverFile;
    }
    const title = document.getElementById('r17-ipod-title');
    if (title) title.textContent = iPodSongTitle || iPodSongFile.replace(/^pl\/|\.mp3$/g, '');
    document.getElementById('r17-ipod-overlay').style.display = 'flex';
    updateIpodUI();
  }

  // --- компьютер ---
  function getEmulator() {
    try {
      return pcIframe && pcIframe.contentWindow ? pcIframe.contentWindow.emulator : null;
    } catch (e) {
      return null;
    }
  }

  function pauseEmulator(pause) {
    const emu = getEmulator();
    if (!emu) return;
    try {
      if (pause && emu.is_running && emu.is_running()) emu.stop();
      else if (!pause && emu.is_running && !emu.is_running()) emu.run();
    } catch (e) {}
  }

  function captureEmulatorScreen() {
    if (!monitorCanvas) return;
    try {
      const d = pcIframe && pcIframe.contentDocument;
      const c = d && d.querySelector('#screen_container canvas');
      if (!c || c.style.display === 'none' || !c.width || !c.height) return;
      const ctx = monitorCanvas.getContext('2d');
      ctx.drawImage(c, 0, 0, monitorCanvas.width, monitorCanvas.height);
      applyCrtLook(ctx, monitorCanvas.width, monitorCanvas.height);
      monitorTex.needsUpdate = true;
    } catch (e) {}
  }

  // Клавиши внутри iframe: ESC — сначала освобождает мышь (это делает сам браузер), затем — выход
  function onIframeKeyDown(e) {
    if (activeUI !== 'pc') return;
    if (e.key !== 'Escape' && e.code !== 'Escape') return;
    let locked = false;
    try { locked = !!pcIframe.contentDocument.pointerLockElement; } catch (err) {}
    if (locked) return;
    if (performance.now() - pcLastUnlockTime < 500) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    closeUI();
  }

  function hookIframe() {
    try {
      const w = pcIframe.contentWindow;
      const d = pcIframe.contentDocument;
      if (!w || !d || w.__room17Hooked) return;
      w.__room17Hooked = true;
      w.addEventListener('keydown', onIframeKeyDown, true);
      d.addEventListener('pointerlockchange', () => {
        if (!d.pointerLockElement) pcLastUnlockTime = performance.now();
      });
    } catch (e) {
      console.warn('[Room17] Нет доступа к iframe компьютера (запустите игру через http-сервер):', e);
    }
  }

  // Остановить эмулятор и убрать iframe компьютера (освобождает память образа)
  function destroyPcIframe() {
    if (!pcIframe) return;
    try { const emu = getEmulator(); if (emu) { if (emu.destroy) emu.destroy(); else emu.stop(); } } catch (e) {}
    pcIframe.remove();
    pcIframe = null;
  }

  function createPcIframe(src) {
    pcIframe = document.createElement('iframe');
    pcIframe.id = 'r17-pc-iframe';
    pcIframe.setAttribute('allow', 'fullscreen');
    pcIframe.addEventListener('load', hookIframe);
    pcIframe.dataset.src = src;
    pcIframe.src = src;
    document.getElementById('r17-pc-frame').appendChild(pcIframe);
  }

  function focusPcSoon() {
    setTimeout(() => {
      if (activeUI !== 'pc' || !pcIframe) return;
      try { pcIframe.focus(); pcIframe.contentWindow.focus(); } catch (e) {}
    }, 60);
  }

  // Кнопка RESET: компьютер перезапускается с тем же образом, загруженным заново
  // (как выключить и включить питание; изменения внутри Windows не сохраняются)
  function resetPC() {
    if (activeUI !== 'pc' || !pcIframe) return;
    const src = pcIframe.dataset.src;
    destroyPcIframe();
    createPcIframe(src);
    focusPcSoon();
  }

  function openPC(controls) {
    openUI('pc', controls);
    const overlay = document.getElementById('r17-pc-overlay');
    // После 80% воспоминаний компьютер загружает другой образ диска — WIN952.img
    const pcSrc = awakened ? 'pc/index.html?img=WIN952.img' : 'pc/index.html';
    if (pcIframe && pcIframe.dataset.src !== pcSrc) {
      // эмулятор со старым образом уже запущен — останавливаем и пересоздаём iframe
      destroyPcIframe();
    }
    if (!pcIframe) {
      createPcIframe(pcSrc);
    } else {
      pauseEmulator(false);
    }
    overlay.style.display = 'flex';
    focusPcSoon();
  }

  // --- телевизор ---
  async function loadChannels() {
    if (tvChannels) return tvChannels;
    let files = [];
    // 1) список файлов папки tv (так отдаёт его python -m http.server)
    try {
      const res = await fetch('tv/');
      if (res.ok) {
        const html = await res.text();
        const re = /href="(?:[^"]*\/)?(\d+\.mp4)"/gi;
        let m;
        while ((m = re.exec(html))) files.push(m[1]);
      }
    } catch (e) {}
    // 2) если сервер не отдаёт список — перебираем 1.mp4, 2.mp4, ... до первого отсутствующего
    if (!files.length) {
      for (let i = 1; i <= 50; i++) {
        try {
          const res = await fetch(`tv/${i}.mp4`, { method: 'HEAD' });
          if (!res.ok) break;
          files.push(`${i}.mp4`);
        } catch (e) { break; }
      }
    }
    tvChannels = [...new Set(files)].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    renderChannelButtons();
    return tvChannels;
  }

  function renderChannelButtons() {
    const box = document.getElementById('r17-r-nums');
    if (!box || !tvChannels) return;
    box.innerHTML = '';
    tvChannels.forEach((f, i) => {
      const b = document.createElement('button');
      b.className = 'r17-rbtn' + (tvOn && tvMode === 'tv' && i === tvChannel ? ' active' : '');
      b.textContent = String(i + 1);
      b.addEventListener('click', () => setChannel(i));
      box.appendChild(b);
    });
  }

  function updateRemoteUI() {
    const lcd = document.getElementById('r17-remote-lcd');
    if (!lcd) return;
    if (!tvOn) lcd.textContent = 'ВЫКЛ';
    else if (tvMode === 'av') lcd.textContent = 'AV · ДЕНДИ';
    else if (!tvChannels || !tvChannels.length) lcd.textContent = 'НЕТ КАНАЛОВ';
    else lcd.textContent = `CH ${tvChannel + 1}/${tvChannels.length} · VOL ${Math.round(tvVolume * 10)}`;
    renderChannelButtons();
  }

  // Короткое шипение «белого шума» при переключении каналов
  function playStaticSound() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!noiseAudioCtx) noiseAudioCtx = new AC();
      const ctx = noiseAudioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const len = Math.floor(ctx.sampleRate * 0.35);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = 0.12 * tvVolume;
      src.connect(gain).connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  function showStatic(ms) {
    tvStaticUntil = performance.now() + ms;
    if (tvScreen) tvScreen.material = tvNoiseMat;
    playStaticSound();
  }

  function setChannel(i) {
    if (!tvChannels || !tvChannels.length) { updateRemoteUI(); return; }
    tvOn = true;
    tvMode = 'tv';
    tvChannel = (i + tvChannels.length) % tvChannels.length;
    if (tvLedMat) tvLedMat.color.set(0xff2a2a);
    showStatic(450);
    tvVideo.src = 'tv/' + tvChannels[tvChannel];
    tvVideo.volume = tvVolume;
    const p = tvVideo.play();
    if (p && p.catch) p.catch((err) => console.warn('[Room17] ТВ: не удалось запустить канал', err));
    drawOsd('CH ' + (tvChannel + 1));
    updateRemoteUI();
  }

  function stepChannel(dir) {
    if (!tvOn || tvMode !== 'tv') setChannel(tvChannel);
    else setChannel(tvChannel + dir);
  }

  function changeVolume(dv) {
    tvVolume = Math.max(0, Math.min(1, Math.round((tvVolume + dv) * 10) / 10));
    if (tvOn) drawOsd('VOL ' + Math.round(tvVolume * 10));
    updateRemoteUI();
  }

  function tvTurnOn() {
    tvOn = true;
    if (tvLedMat) tvLedMat.color.set(0xff2a2a);
    showStatic(700);
    loadChannels().then(() => {
      if (!tvOn) return;
      if (tvChannels.length) setChannel(tvChannel);
      else { drawOsd('NO SIGNAL'); updateRemoteUI(); }
    });
  }

  function tvTurnOff() {
    tvOn = false;
    tvMode = 'tv';
    tvVideo.pause();
    tvVideo.removeAttribute('src');
    tvVideo.load();
    tvStaticUntil = 0;
    if (tvScreen) tvScreen.material = tvOffMat;
    if (osdMesh) osdMesh.visible = false;
    if (tvLedMat) tvLedMat.color.set(0x330000);
    updateRemoteUI();
  }

  function openRemote(controls) {
    openUI('tv', controls);
    document.getElementById('r17-tv-overlay').style.display = 'flex';
    loadChannels().then(updateRemoteUI);
    updateRemoteUI();
  }

  // --- Денди ---
  function setAvMode() {
    tvOn = true;
    tvMode = 'av';
    tvVideo.pause();
    tvStaticUntil = 0;
    if (tvLedMat) tvLedMat.color.set(0xff2a2a);
    if (tvScreen) tvScreen.material = tvAvMat;
    if (osdMesh) osdMesh.visible = false;
  }

  function captureDendyScreen() {
    try {
      const c = dendyIframe.contentWindow.dendy.canvas;
      const ctx = avCanvas.getContext('2d');
      ctx.drawImage(c, 0, 0, avCanvas.width, avCanvas.height);
      if (dendyIframe.contentWindow.dendy.isInMenu()) {
        ctx.fillStyle = '#10107a';
        ctx.fillRect(0, 0, avCanvas.width, avCanvas.height);
        ctx.fillStyle = '#ffcf2b';
        ctx.font = 'italic bold 44px Arial Black, Arial';
        ctx.fillText('Dendy', 40, 130);
      }
      avTex.needsUpdate = true;
    } catch (e) {}
  }

  function hookDendyIframe() {
    try {
      const w = dendyIframe.contentWindow;
      if (!w || w.__room17Hooked) return;
      w.__room17Hooked = true;
      w.addEventListener('keydown', (e) => {
        if (activeUI !== 'dendy' || e.code !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        closeUI();
      }, true);
      w.focus();
    } catch (e) {
      console.warn('[Room17] Нет доступа к iframe Денди (запустите игру через http-сервер):', e);
    }
  }

  function openDendy(controls) {
    setAvMode();
    openUI('dendy', controls);
    const overlay = document.getElementById('r17-dendy-overlay');
    if (!dendyIframe) {
      dendyIframe = document.createElement('iframe');
      dendyIframe.id = 'r17-dendy-iframe';
      dendyIframe.setAttribute('allow', 'gamepad; autoplay');
      dendyIframe.addEventListener('load', hookDendyIframe);
      dendyIframe.src = 'dendy/index.html';
      document.getElementById('r17-dendy-frame').appendChild(dendyIframe);
    } else {
      try { dendyIframe.contentWindow.dendy.resume(); } catch (e) {}
    }
    overlay.style.display = 'flex';
    setTimeout(() => {
      if (activeUI !== 'dendy') return;
      try { dendyIframe.focus(); dendyIframe.contentWindow.focus(); } catch (e) {}
    }, 60);
  }

  // Из пульта сразу в Денди (без возврата захвата мыши в игру между окнами)
  function switchToDendy() {
    if (activeUI === 'tv') {
      document.getElementById('r17-tv-overlay').style.display = 'none';
      activeUI = null;
    }
    openDendy(controlsRef);
  }

  // ==========================================================================
  // ПУБЛИЧНОЕ API
  // ==========================================================================
  function init(scene) {
    sceneRef = scene;
    buildShell(scene);
    buildDesk(scene);
    buildWardrobe(scene);
    buildBed(scene);
    buildNightstand(scene);
    buildPosters(scene);
    buildExtras(scene);
    buildTV(scene);
    buildDendy(scene);
    buildLaptop(scene);
    buildSpeakerGirl(scene);
    buildSnacks(scene);
    buildDumbo(scene);
    buildBrokenBear(scene);
    buildMirror(scene);
    scene.updateMatrixWorld(true);

    // Захват мыши в iframe компьютера виден и в родительском документе
    document.addEventListener('pointerlockchange', () => {
      if (activeUI === 'pc' && !document.pointerLockElement) pcLastUnlockTime = performance.now();
    });

    if (window.MemoryManager) window.MemoryManager.onAwaken(awaken);
  }

  // После 80% воспоминаний: тёмный красный свет, из колонки красная проекция alternategirl.mp4,
  // экран телевизора светится страшным красным (и выключенный, и с каналами / Денди).
  // Новых источников света не добавляем (это пересобрало бы шейдеры всей сцены): настольная лампа гаснет
  // и становится красным отсветом экрана телевизора.
  let girlVideoSwapped = false;
  function awaken() {
    if (awakened) return;
    awakened = true;
    if (roomMainLight) { roomMainLight.color.set(0xff1208); roomMainLight.intensity = 0.85; }
    if (roomDeskLight) {
      roomDeskLight.color.set(0xff1a0a);
      roomDeskLight.distance = 3.5;
      roomDeskLight.position.set(tvScreenWorld.x - 0.5, tvScreenWorld.y + 0.1, tvScreenWorld.z);
      tvRedLight = roomDeskLight;
    }
    if (roomCeilMat) { roomCeilMat.color.set(0x3a0a0a); roomCeilMat.emissive.set(0x1c0202); }
    if (roomWallpaperMat) roomWallpaperMat.color.set(0x7a2a2a);   // обои темнеют, рисунок остаётся виден
    if (roomLampMat) { roomLampMat.color.set(0x5a0806); roomLampMat.emissive.set(0x9a0a06); roomLampMat.emissiveIntensity = 0.9; }
    garlandMats.forEach((m, i) => m.color.set(i % 3 ? 0x8a0606 : 0xff2a1a));
    // неоновая надпись становится красной, на полу и стене появляются кровавые следы
    if (signMatRef) {
      const old = signMatRef.map;
      signMatRef.map = createSignTexture(true);
      if (old) old.dispose();
    }
    if (sceneRef) buildBlood(sceneRef);

    // alternategirl.mp4 подставляется в update(), когда игрок подходит к комнате (не мешает переходу)
    if (girlMatRef) girlMatRef.color.setRGB(2.4, 0.25, 0.22);
    if (speakerBeamMat) speakerBeamMat.color.set(0xff1a10);

    // экран телевизора: все режимы окрашены в красный, выключенный экран тлеет красным
    if (tvOnMat) tvOnMat.color.setRGB(1.7, 0.18, 0.15);
    if (tvNoiseMat) tvNoiseMat.color.setRGB(1.5, 0.08, 0.06);
    if (tvAvMat) tvAvMat.color.setRGB(1.5, 0.1, 0.08);
    if (tvOffMat) { tvOffMat.color.set(0x2a0302); tvOffMat.emissive.set(0xc00a04); tvOffMat.emissiveIntensity = 0.8; }
    if (tvLedMat) tvLedMat.color.set(0xff0000);

    // мишка без головы у слоника, кровь на кровати, тумбочка больше не заперта
    if (brokenBear) brokenBear.visible = true;
    buildBedBlood();
    if (drawerContents) drawerContents.visible = true;

    // iPod: новая обложка и новая песня
    iPodSongFile = 'pl/song2.mp3';
    iPodSongTitle = 'Гуль';
    iPodCoverFile = 'pl/ep-cover-2.png';
    const ipodTitleEl = document.getElementById('r17-ipod-title');
    if (ipodTitleEl) ipodTitleEl.textContent = iPodSongTitle;
    if (songAudio) {
      songAudio.pause();
      songError = false;
      songAudio.src = iPodSongFile;
      songAudio.load();
    }
    coverDrawnToWorld = false;
    const img = new Image();
    img.onload = () => drawCoverToWorldIpod(img);
    img.src = iPodCoverFile;

    // у колонки другие вопросы
    if (activeUI === 'alice') renderAliceMenu();
  }

  function isInside(p) {
    return p.x >= ROOM.minX - 0.2 && p.x <= ROOM.maxX + 0.25 && p.z >= ROOM.minZ - 0.2 && p.z <= ROOM.maxZ + 0.2;
  }

  function findInteractable(obj) {
    while (obj) {
      if (obj.userData && obj.userData.r17) return obj.userData.r17;
      obj = obj.parent;
    }
    return null;
  }

  function update(delta, time, camera) {
    // Дверцы шкафа
    const target = wardrobeOpen ? 1 : 0;
    if (wardrobeAngle !== target) {
      const step = delta * 2.2;
      wardrobeAngle = target > wardrobeAngle ? Math.min(target, wardrobeAngle + step) : Math.max(target, wardrobeAngle - step);
      const eased = wardrobeAngle * wardrobeAngle * (3 - 2 * wardrobeAngle);
      if (wardrobeDoorL) wardrobeDoorL.rotation.y = -eased * 1.9;
      if (wardrobeDoorR) wardrobeDoorR.rotation.y = eased * 1.9;
    }

    // Ящик тумбочки выдвигается / задвигается
    const dTarget = nightstandOpen ? 1 : 0;
    if (drawerGroup && drawerAmount !== dTarget) {
      const step = delta * 2.5;
      drawerAmount = dTarget > drawerAmount ? Math.min(dTarget, drawerAmount + step) : Math.max(dTarget, drawerAmount - step);
      const eased = drawerAmount * drawerAmount * (3 - 2 * drawerAmount);
      drawerGroup.position.x = eased * 0.3;
      if (drawerCollider) {
        if (drawerAmount > 0.05) {
          drawerCollider.min.set(ROOM.minX + 0.55, 0, -12.17);
          drawerCollider.max.set(ROOM.minX + 0.6 + eased * 0.3, 0.6, -11.73);
        } else {
          drawerCollider.min.set(0, -10, 0); drawerCollider.max.set(0, -10, 0);
        }
      }
    }

    // Запертая тумбочка вздрагивает при попытке открыть
    if (nightstandDrawer) {
      const left = nightstandShakeUntil - performance.now();
      nightstandDrawer.rotation.y = left > 0 ? Math.sin(left * 0.09) * 0.015 : 0;
    }

    // Позиционная громкость плеера
    if (songAudio && !songAudio.paused) {
      if (activeUI === 'ipod') {
        songAudio.volume = 1.0;
      } else if (camera) {
        const d = camera.position.distanceTo(ipodPos);
        songAudio.volume = d <= 3.0 ? 1.0 : Math.max(0, 1.0 - (d - 3.0) / 9.0);
      }
    }
    if (activeUI === 'ipod') updateIpodUI();

    // Ноутбук: трек из DAW слышен в комнате и затихает с расстоянием; экран показывает текущий паттерн
    if (dawIframe && camera) {
      const st = dawState();
      if (st) {
        const dist = camera.position.distanceTo(laptopPos);
        const v = activeUI === 'daw' ? 1 : nearVolume(dist, 2.5, 10.0);
        try { dawIframe.contentWindow.plStudio.setRoomVolume(v); } catch (e) {}
        const now = performance.now();
        const key = st.playing + ':' + st.step + ':' + st.pattern;
        if (activeUI !== 'daw' && key !== laptopLastKey && now - laptopDrawAt > 120 && dist < 9) {
          laptopLastKey = key; laptopDrawAt = now;
          drawLaptopScreen();
        }
      }
    }

    // Колонка «Алиса»: музыка и голос слышны только рядом; во время ответа музыка приглушается
    if (camera && (aliceVoice || aliceMusic)) {
      const v = nearVolume(camera.position.distanceTo(alicePos), 2.5, 8.5);
      const talking = aliceVoice && !aliceVoice.paused && !aliceVoice.ended;
      if (aliceVoice) aliceVoice.volume = v;
      if (aliceMusic) aliceMusic.volume = v * (talking ? 0.35 : 1.0);
    }
    // Зеркало: видео-«отражение» со звуком рядом с зеркалом
    if (mirrorPlaying && camera) {
      mirrorVideo.volume = nearVolume(camera.position.distanceTo(mirrorPos), 2.5, 9.0);
      if (mirrorSync) mirrorSync.update();
    }

    // Телевизор
    const now = performance.now();
    if (tvOn && tvMode === 'tv' && tvScreen) {
      if (tvStaticUntil > now || tvVideo.readyState < 2) {
        drawNoise();
        if (tvScreen.material !== tvNoiseMat) tvScreen.material = tvNoiseMat;
      } else if (tvScreen.material !== tvOnMat) {
        tvScreen.material = tvOnMat;
      }
      if (camera) {
        const d = camera.position.distanceTo(tvScreenWorld);
        const near = window.VideoOptimizer
          ? window.VideoOptimizer.managePlayback(tvVideo, tvScreenWorld, camera, 16.0)
          : true;
        if (near && tvSync) tvSync.update();
        tvVideo.volume = tvVolume * (d <= 2.5 ? 1.0 : Math.max(0, 1.0 - (d - 2.5) / 10.5));
      }
    }
    if (osdMesh && osdMesh.visible && now > osdUntil) osdMesh.visible = false;

    // Колонка: кольцо «дышит», луч проекции мерцает
    if (speakerRingMat) {
      const pulse = aliceSpeaking() ? 0.75 + Math.sin(now * 0.016) * 0.25 + 0.2 : 0.7 + Math.sin(now * 0.004) * 0.3;
      if (awakened) speakerRingMat.color.setRGB(1.0 * pulse, 0.08 * pulse, 0.05 * pulse);
      else speakerRingMat.color.setRGB(0.63 * pulse, 0.44 * pulse, 1.0 * pulse);
      speakerBeamMat.opacity = 0.08 + Math.sin(now * 0.011) * 0.02 + (Math.random() > 0.96 ? 0.03 : 0);
    }
    // Красный экран телевизора «тлеет» неровно
    if (awakened && tvOffMat) {
      const glow = 0.65 + Math.sin(now * 0.0023) * 0.2 + Math.sin(now * 0.017) * 0.06 + (Math.random() > 0.97 ? 0.35 : 0);
      tvOffMat.emissiveIntensity = glow;
      if (tvRedLight) tvRedLight.intensity = 0.55 + glow * 0.5;
    }

    // Проекция девушки из колонки — видео играет, только когда игрок рядом (в комнате или в дверях)
    if (awakened && !girlVideoSwapped && camera && girlVideo && camera.position.distanceTo(girlWorldPos) < 20.0) {
      girlVideoSwapped = true;
      girlVideo.src = 'alternategirl.mp4';
      girlVideo.load();
      girlVideo.__kick = false;          // загрузку при подходе запускаем заново
    }
    if (camera && girlVideo && window.VideoOptimizer) {
      // Chrome откладывает предзагрузку, когда на странице много видео: при подходе запускаем загрузку сами
      if (girlVideo.paused && girlVideo.readyState < 2 && camera.position.distanceTo(girlWorldPos) < 14.0 && !girlVideo.__kick) {
        girlVideo.__kick = true;
        const pr = girlVideo.play();
        if (pr && pr.catch) pr.catch(() => {});
      }
      if (window.VideoOptimizer.managePlayback(girlVideo, girlWorldPos, camera, 14.0) && girlSync) girlSync.update();
    }

    if (!camera) return;
    ensureUI();
    // Экран «Войти в локацию» (мышь не захвачена) — подсказку не показываем поверх него
    const blockerEl = document.getElementById('blocker');
    const blockerShown = blockerEl && blockerEl.style.display !== 'none' &&
      (blockerEl.style.display === 'flex' || getComputedStyle(blockerEl).display !== 'none');
    const mapEl = document.getElementById('map-modal');
    const mapShown = mapEl && mapEl.style.display === 'flex';
    if (activeUI || blockerShown || mapShown || !isInside(camera.position)) {
      hovered = null;
      uiPrompt.style.display = 'none';
      return;
    }

    raycaster.setFromCamera(screenCenter, camera);
    const hits = raycaster.intersectObjects(hitMeshes, true);
    hovered = hits.length ? findInteractable(hits[0].object) : null;
    // Скелет доступен только при открытом шкафе (иначе луч может пройти в щель между дверцами)
    if (hovered && hovered.id === 'skeleton' && (!wardrobeOpen || wardrobeAngle < 0.6)) hovered = wardrobeDef;
    // Записка в ящике — только когда ящик выдвинут
    if (hovered && hovered.id === 'note2' && (!nightstandOpen || drawerAmount < 0.8)) hovered = nightstandDrawer.userData.r17;
    // Пока в зеркале идёт видео — подсказку не показываем
    if (hovered && hovered.id === 'mirror' && mirrorPlaying) hovered = null;
    if (hovered) {
      if (hovered.id === 'wardrobe') uiPrompt.textContent = wardrobeOpen ? '[ E ] ЗАКРЫТЬ ШКАФ' : '[ E ] ОТКРЫТЬ ШКАФ';
      else if (hovered.id === 'tv') uiPrompt.textContent = tvOn ? '[ E ] ВЗЯТЬ ПУЛЬТ: КАНАЛЫ / ДЕНДИ' : '[ E ] ВКЛЮЧИТЬ ТЕЛЕВИЗОР';
      else if (hovered.id === 'nightstand') uiPrompt.textContent = awakened && nightstandOpen ? '[ E ] ЗАКРЫТЬ ТУМБОЧКУ' : '[ E ] ОТКРЫТЬ ТУМБОЧКУ';
      else uiPrompt.textContent = hovered.prompt;
      uiPrompt.style.display = 'block';
    } else {
      uiPrompt.style.display = 'none';
    }
  }

  function onInteract(controls) {
    if (activeUI) { closeUI(); return true; }
    if (!hovered) return false;
    const h = hovered;
    if (window.MemoryManager) window.MemoryManager.recall('room17:' + h.id);
    if (h.id === 'pc') openPC(controls);
    else if (h.id === 'tv') { if (tvOn) openRemote(controls); else tvTurnOn(); }
    else if (h.id === 'dendy') openDendy(controls);
    else if (h.id === 'laptop') openDaw(controls);
    else if (h.id === 'wardrobe') wardrobeOpen = !wardrobeOpen;
    else if (h.id === 'ipod') openIpod(controls);
    else if (h.id === 'alice') openAlice(controls);
    else if (h.id === 'mirror') playMirror();
    else if (h.id === 'nightstand' && awakened) nightstandOpen = !nightstandOpen;
    else if (h.caption) {
      showCaption(h.captionTitle, h.caption);
      if (h.id === 'nightstand') nightstandShakeUntil = performance.now() + 450;
    }
    else if (h.file) openNote(h.file, h.title, controls);
    return true;
  }

  // Клавиши, пока открыто одно из окон комнаты (вызывается из main.js)
  function handleKey(e) {
    if (!activeUI) return false;
    const code = e.code;
    if (activeUI === 'pc') {
      if (code === 'Escape') {
        e.preventDefault();
        if (performance.now() - pcLastUnlockTime > 500) closeUI();
      } else {
        // Клавиатура снова уходит в Windows 95
        try { pcIframe.contentWindow.focus(); } catch (err) {}
      }
      return true;
    }
    if (activeUI === 'dendy') {
      if (code === 'Escape') { e.preventDefault(); closeUI(); }
      else { try { dendyIframe.contentWindow.focus(); } catch (err) {} }
      return true;
    }
    if (activeUI === 'daw') {
      if (code === 'Escape') { e.preventDefault(); closeUI(); }
      else { try { dawIframe.contentWindow.focus(); } catch (err) {} }
      return true;
    }
    if (code === 'KeyE' || code === 'Escape') {
      e.preventDefault();
      closeUI();
    } else if (activeUI === 'tv') {
      e.preventDefault();
      if (code === 'ArrowLeft') stepChannel(-1);
      else if (code === 'ArrowRight') stepChannel(1);
      else if (code === 'ArrowUp') changeVolume(0.1);
      else if (code === 'ArrowDown') changeVolume(-0.1);
      else if (code === 'KeyD') switchToDendy();
      else if (code === 'KeyP') { tvTurnOff(); closeUI(); }
      else if (/^(Digit|Numpad)[1-9]$/.test(code)) {
        const n = parseInt(code.slice(-1), 10) - 1;
        if (tvChannels && n < tvChannels.length) setChannel(n);
      }
    } else if (activeUI === 'alice') {
      if (/^(Digit|Numpad)[1-9]$/.test(code)) { e.preventDefault(); askAlice(parseInt(code.slice(-1), 10) - 1); }
    } else if (activeUI === 'ipod') {
      if (code === 'Space' || code === 'Enter') { e.preventDefault(); togglePlay(); }
      else if (code === 'ArrowLeft' && songAudio) { songAudio.currentTime = 0; updateIpodUI(); }
      else if (code === 'ArrowRight' && songAudio && isFinite(songAudio.duration)) {
        songAudio.currentTime = Math.min(songAudio.duration - 0.1, songAudio.currentTime + 10);
      }
    }
    return true;
  }

  function isUIActive() {
    return activeUI !== null;
  }

  // Компьютер и Денди закрывают сцену непрозрачным окном — main.js в это время не рендерит 3D
  function isFullscreenUI() {
    return activeUI === 'pc' || activeUI === 'dendy' || activeUI === 'daw';
  }

  return { init, update, onInteract, handleKey, isUIActive, isFullscreenUI, closeUI };
})();
