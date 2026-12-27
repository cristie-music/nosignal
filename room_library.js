/**
 * ============================================================================
 * МОДУЛЬ КОМНАТЫ [16]: "ГОТИЧЕСКАЯ БИБЛИОТЕКА / СТАРИННЫЙ ЗАЛ" (100/100)
 * ============================================================================
 * - Гарантированное возвращение управления после закрытия записок, комиксов и Jukebox по ESC/E.
 * - Полная синхронизация с PointerLockControls движка main.js.
 * - [1]  Видеоэкран scary-me.mp4 (640x640, без звука, toneMapped: false)
 * - [2]  Большой антикварный библиотечный шкаф (восточная стена) + заметка dnote9.txt
 * - [3]  Письменный стол: 3 заметки (dnote4.txt, dnote5.txt, dnote6.txt) + Чёрная шкатулка (box.txt)
 * - [4]  Стол с зеркалом: 3 заметки (dnote1.txt, dnote2.txt, dnote3.txt)
 * - [5]  Комплекс старинных комодов и кованых сундуков (notes/4..8.txt)
 * - [6]  Сводчатая арка в космическую бездну
 * - [7]  Большой антикварный шкаф (северо-запад) + заметки dnote7.txt, dnote8.txt
 * - [8]  Электрофон «Юность-301» с пластинкой (аудио monolog.wav по [E]) - НЕ ТРОНУТ
 * - [9]  Винтажный музыкальный автомат / Jukebox Sound Leisure:
 *        Интерактивный плеер треков playme1.wav, playme2.wav, playme3.wav с позиционным звуком
 * - [9B] Красный ретро-аркадный автомат с игрой "В АД и без меня" по [E]
 * - [10] Комплекс старинных комодов и сундуков у прохода (notes/1..3.txt)
 * - [11] ДВУХСТОРОННЯЯ КОМИКСНАЯ СТОЙКА (com1 / com2)
 * - [12] Стальная японская катана на полу
 * - [13] Электрогитара Les Paul в зале
 * - [22 КАРТИНЫ] Разреженная развеска без перекрытия шкафом (pics/1.png .. 22.png)
 * - [МОДАЛЬНОЕ ОКНО ЗАПИСОК] Полноэкранный пергамент со скроллом для всех текстовых файлов
 * ============================================================================
 */
window.RoomLibrary = (function () {
  const roomCenter = { x: 7.5, z: -38.0 };
  const roomH = 8.0;

  const candleLights = [];
  let hoveredObject = null;
  let activeSpeechTimer = null;
  let collidersRegistered = false;

  // [1] Видеопоток scary-me.mp4
  // [1] Видеопоток scary-me.mp4
  let videoEl = null;
  let videoTexture = null;
  let screenMat = null;
  let videoSync = null;       // ← ДОБАВЛЕНО: rVFC-синхронизатор
  let videoScreenPos = null;  // ← ДОБАВЛЕНО: мировая позиция экрана для culling

  // [6] Портал в космос
  let cosmicMat = null;

  // «Пробуждение» (80% воспоминаний): разрушенные шкафы, снег, видео в снегу, горящий портал
  let awakened = false;
  const intactCabinets = [];
  const ruinedCabinets = [];
  let snowPoints = null, snowVel = null;
  let snowVideo = null, snowSync = null, snowFloorVideo = null, snowFloorSync = null;
  let snowGroup = null;
  const snowScreenPos = new THREE.Vector3(29.0, 2.6, -41.5);
  const snowFloorPos = new THREE.Vector3(28.0, 0.06, -36.5);
  let portalFireGroup = null, portalFireMats = [], portalFireTex = null, portalLight = null;
  let libDim = 1.0;            // после пробуждения в галерее всегда полумрак
  let snowFloorGroup = null;
  let cosmicPoints = null;

  // [8] Аудио электрофона «Юность-301» monolog.wav (НЕ ТРОГАЕМ)
  let gramophoneAudio = null;
  let isGramophonePlaying = false;
  let vinylRecordMesh = null;
  let tonearmGroup = null;
  const gramophonePos = new THREE.Vector3(-24.2, 0.9, -35.0);

  // [10] Чёрный терменвокс: ter.mp3 звучит только рядом с ним (как электрофон)
  const thereminPos = new THREE.Vector3(36.0, 1.1, -31.0);
  let thereminAudio = null;
  let thereminGlowMats = [];
  let thereminLight = null;

  // [11] Преобразователь голоса — чёрный куб на ножках-штативе, окно с кнопкой «ИЗМЕНИТЬ ГОЛОС»
  const voiceBoxPos = new THREE.Vector3(36.0, 1.0, -45.5);
  const VOICE_FILES = ['voc1.wav', 'voc2.wav', 'voc3.wav', 'voc4.wav', 'voc5.wav', 'voc6.wav'];
  const voiceAudios = [];
  let voiceIndex = -1;
  let voiceAudio = null;      // текущий звучащий файл
  let isVoiceBoxOpen = false;
  let voiceLedMat = null, voiceSlotMat = null;

  // [9] Винтажный музыкальный автомат / Jukebox с позиционным звуком
  let jukeboxAudio = null;
  let isJukeboxPlaying = false;
  let currentJukeboxTrackIndex = -1;
  let isJukeboxOpen = false;
  const jukeboxPos = new THREE.Vector3(-24.2, 1.2, -41.5);
  let jukeGlowMat = null;
  let jukeArchMat = null;
  const jukeBubbles = [];

  const JUKEBOX_TRACKS = [
    { title: 'Спокойной ночи трупики!', file: 'playme1.wav' },
    { title: 'Балтика Play Квин', file: 'playme2.wav' },
    { title: 'Коллекционер', file: 'playme3.wav' }
  ];

  // [9B] Аркадный автомат и интеграция игры
  let isArcadeGameOpen = false;
  let arcadeIframeEl = null;
  let arcadeScreenMesh = null;

  // Огоньки свечей (мерцание) и картины галереи для взаимодействия [E]
  const candleFlames = [];
  const paintingHitMeshes = [];
  const paintingGroups = [];   // после 80% воспоминаний картины висят криво
  const paintingRaycaster = new THREE.Raycaster();
  paintingRaycaster.far = 11.0;
  const paintingCaptionCache = {};
  const paintingTargets = {};

  // Модальное окно чтения заметок и документов
  let isNoteOpen = false;
  let activeControlsRef = null;
  const noteCache = {};
  let noteOpenSeq = 0;               // номер последнего открытия: поздний ответ fetch не перепишет другую записку

  // Модальное окно чтения комиксов (com1, com2)
  let isComicOpen = false;
  let currentComicFolder = 'comics1';
  let currentComicPage = 1;

  const texLoader = new THREE.TextureLoader();

  // ==========================================================================
  // РЕЕСТР ИНТЕРАКТИВНЫХ ТОЧЕК [E]
  // ==========================================================================
  const INTERACT_OBJECTS = [
    // ------------------------------------------------------------------------
    // [СТОЛ С ЗЕРКАЛОМ]: 3 ЗАМЕТКИ (dnote1.txt, dnote2.txt, dnote3.txt)
    // ------------------------------------------------------------------------
    {
      id: 'mirror_dnote_1',
      title: 'ЗАМЕТКА У ЗЕРКАЛА #1',
      promptText: '[ E ] ЧИТАТЬ ЗАМЕТКУ #1',
      noteFile: 'dnote1.txt',
      noteTitle: 'ЗАМЕТКА У ЗЕРКАЛА (ЧАСТЬ I)',
      pos: new THREE.Vector3(8.2, 1.05, -27.8),
      radius: 2.2
    },
    {
      id: 'mirror_dnote_2',
      title: 'ЗАМЕТКА У ЗЕРКАЛА #2',
      promptText: '[ E ] ЧИТАТЬ ЗАМЕТКУ #2',
      noteFile: 'dnote2.txt',
      noteTitle: 'ЗАМЕТКА У ЗЕРКАЛА (ЧАСТЬ II)',
      pos: new THREE.Vector3(9.0, 1.05, -27.8),
      radius: 2.2
    },
    {
      id: 'mirror_dnote_3',
      title: 'ЗАМЕТКА У ЗЕРКАЛА #3',
      promptText: '[ E ] ЧИТАТЬ ЗАМЕТКУ #3',
      noteFile: 'dnote3.txt',
      noteTitle: 'ЗАМЕТКА У ЗЕРКАЛА (ЧАСТЬ III)',
      pos: new THREE.Vector3(9.8, 1.05, -27.8),
      radius: 2.2
    },

    // ------------------------------------------------------------------------
    // [ПИСЬМЕННЫЙ СТОЛ]: 3 ЗАМЕТКИ (dnote4, dnote5, dnote6) + ЧЁРНАЯ ШКАТУЛКА (box.txt)
    // ------------------------------------------------------------------------
    {
      id: 'desk_dnote_4',
      title: 'РУКОПИСЬ НА СТОЛЕ #1',
      promptText: '[ E ] ЧИТАТЬ РУКОПИСЬ #1',
      noteFile: 'dnote4.txt',
      noteTitle: 'РУКОПИСЬ С ПИСЬМЕННОГО СТОЛА (ЛИСТ I)',
      pos: new THREE.Vector3(17.3, 1.1, -39.2),
      radius: 2.2
    },
    {
      id: 'desk_dnote_5',
      title: 'РУКОПИСЬ НА СТОЛЕ #2',
      promptText: '[ E ] ЧИТАТЬ РУКОПИСЬ #2',
      noteFile: 'dnote5.txt',
      noteTitle: 'РУКОПИСЬ С ПИСЬМЕННОГО СТОЛА (ЛИСТ II)',
      pos: new THREE.Vector3(18.0, 1.1, -38.0),
      radius: 2.2
    },
    {
      id: 'desk_dnote_6',
      title: 'РУКОПИСЬ НА СТОЛЕ #3',
      promptText: '[ E ] ЧИТАТЬ РУКОПИСЬ #3',
      noteFile: 'dnote6.txt',
      noteTitle: 'РУКОПИСЬ С ПИСЬМЕННОГО СТОЛА (ЛИСТ III)',
      pos: new THREE.Vector3(18.7, 1.1, -36.8),
      radius: 2.2
    },
    {
      id: 'desk_black_box',
      title: 'ЧЁРНАЯ ШКАТУЛКА',
      promptText: '[ E ] ОТКРЫТЬ ШКАТУЛКУ',
      noteFile: 'box.txt',
      noteTitle: 'ТАЙНОЕ ПОСЛАНИЕ ИЗ ШКАТУЛКИ',
      pos: new THREE.Vector3(18.75, 1.1, -38.9),
      radius: 2.0
    },

    // ------------------------------------------------------------------------
    // [БИБЛИОТЕЧНЫЕ ШКАФЫ]: 3 ТОЧКИ С ЗАМЕТКАМИ (dnote7, dnote8, dnote9)
    // ------------------------------------------------------------------------
    {
      id: 'shelf_dnote_7',
      title: 'КНИЖНЫЙ ШКАФ: СЕКЦИЯ I',
      promptText: '[ E ] ДОСТАТЬ ЗАМЕТКУ ИЗ КНИГ',
      noteFile: 'dnote7.txt',
      noteTitle: 'ЗАМЕТКА, СПРЯТАННАЯ В КНИГЕ #7',
      pos: new THREE.Vector3(-19.0, 1.6, -48.0),
      radius: 2.4
    },
    {
      id: 'shelf_dnote_8',
      title: 'КНИЖНЫЙ ШКАФ: СЕКЦИЯ II',
      promptText: '[ E ] ДОСТАТЬ ЗАМЕТКУ ИЗ КНИГ',
      noteFile: 'dnote8.txt',
      noteTitle: 'ЗАМЕТКА, СПРЯТАННАЯ В КНИГЕ #8',
      pos: new THREE.Vector3(-12.0, 1.6, -48.0),
      radius: 2.4
    },
    {
      id: 'shelf_dnote_9',
      title: 'ВОСТОЧНЫЙ БИБЛИОТЕЧНЫЙ ШКАФ',
      promptText: '[ E ] ДОСТАТЬ ЗАМЕТКУ ИЗ КНИГ',
      noteFile: 'dnote9.txt',
      noteTitle: 'ЗАМЕТКА ИЗ ВОСТОЧНОГО ШКАФА #9',
      pos: new THREE.Vector3(39.0, 1.6, -38.0),
      radius: 2.5
    },

    // ------------------------------------------------------------------------
    // [КАТАНА НА ПОЛУ И ЭЛЕКТРОГИТАРА]
    // ------------------------------------------------------------------------
    {
      id: 'floor_katana',
      title: 'СТАЛЬНАЯ КАТАНА',
      promptText: '[ E ] КАТАНА «ЛЕДЯНОЕ СЕРДЦЕ»',
      isKatana: true,
      phrase: 'Острая, как бритва.. Черная оплётка рукояти и холодная дамасская сталь. Оружие самурая на полу готического зала.',
      pos: new THREE.Vector3(1.5, 0.35, -34.0),
      radius: 2.2
    },
    {
      id: 'floor_guitar',
      title: 'ЭЛЕКТРОГИТАРА LES PAUL',
      promptText: '[ E ] ОСМОТРЕТЬ ГИТАРУ',
      phrase: 'Мой верный Les Paul.. На лакированной деке царапины от медиатора, струны помнят каждый тяжелый рифф и ламповый перегруз.',
      pos: new THREE.Vector3(-18.5, 0.4, -32.5),
      radius: 2.4
    },

    // ------------------------------------------------------------------------
    // [МУЗЫКАЛЬНЫЙ АВТОМАТ JUKEBOX (playme1..3.wav)]
    // ------------------------------------------------------------------------
    {
      id: 'point_9_jukebox',
      title: 'МУЗЫКАЛЬНЫЙ АВТОМАТ WURLITZER',
      promptText: '[ E ] ВЫБРАТЬ ТРЕК',
      isJukebox: true,
      pos: jukeboxPos,
      radius: 3.0
    },

    // ------------------------------------------------------------------------
    // [ОСТАЛЬНЫЕ УНИКАЛЬНЫЕ ОБЪЕКТЫ КОМНАТЫ 16]
    // ------------------------------------------------------------------------
    {
      id: 'point_6_void',
      title: 'АРКА В ПУСТОТУ',
      promptText: '[ E ] ВЗГЛЯНУТЬ В БЕЗДНУ',
      phrase: 'Бесконечный холодный космос.. Туда нельзя шагнуть, эта дверь открыта только для взгляда. (пока дверь для тебя закрыта, пойми себя)',
      pos: new THREE.Vector3(-0.5, 2.0, -27.2),
      radius: 3.5
    },
    {
      id: 'point_8_gramophone',
      title: 'ЭЛЕКТРОФОН «ЮНОСТЬ-301»',
      promptText: '[ E ] ВКЛЮЧИТЬ ПЛАСТИНКУ',
      phrase: 'Игла опускается на дорожку.. Сквозь аналоговый треск динамика звучит голос..',
      pos: gramophonePos,
      radius: 3.0
    },
    {
      id: 'point_9b_arcade',
      title: 'ИГРОВОЙ АВТОМАТ',
      promptText: '[ E ] СЫГРАТЬ В АВТОМАТ',
      phrase: 'Багровый аркадный автомат.. «В АД И БЕЗ МЕНЯ». Словно игра была создана специально для меня.',
      pos: new THREE.Vector3(-24.2, 1.2, -44.5),
      radius: 3.0
    },
    {
      id: 'point_1_screen',
      title: 'ОЖИВШИЙ ПОРТРЕТ',
      promptText: '[ E ] ВСМОТРЕТЬСЯ В ЭКРАН',
      phrase: 'Она не сводит взгляда.. Движения цикличны, словно это пойманный в ловушку призрак.',
      pos: new THREE.Vector3(7.5, 4.2, -48.4),
      radius: 5.5
    },

    {
      id: 'point_10_theremin',
      title: 'ЧЁРНЫЙ ТЕРМЕНВОКС',
      promptText: '[ E ] ПРОВЕСТИ РУКОЙ У АНТЕННЫ',
      phrase: 'Призрачный терменвокс издаёт звук — уууууу...',
      pos: thereminPos,
      radius: 2.6
    },
    {
      id: 'point_11_voicebox',
      title: 'ПРЕОБРАЗОВАТЕЛЬ ГОЛОСА',
      promptText: '[ E ] ОТКРЫТЬ ПРЕОБРАЗОВАТЕЛЬ ГОЛОСА',
      isVoiceBox: true,
      pos: voiceBoxPos,
      radius: 2.6
    },

    // 8 ИНТЕРАКТИВНЫХ СУНДУКОВ И КОМОДОВ (notes/1..8.txt)
    { id: 'chest_note_1', title: 'СТАРИННЫЙ КОМОД', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 1, pos: new THREE.Vector3(-13.5, 1.0, -27.6), radius: 2.5 },
    { id: 'chest_note_2', title: 'КОВАНЫЙ СУНДУК', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 2, pos: new THREE.Vector3(-11.0, 0.8, -27.6), radius: 2.3 },
    { id: 'chest_note_3', title: 'СТАРЫЙ ДОРОЖНЫЙ СУНДУК', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 3, pos: new THREE.Vector3(-8.8, 0.8, -27.6), radius: 2.3 },
    { id: 'chest_note_4', title: 'РЕЗНОЙ КОМОД С ПОДСВЕЧНИКОМ', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 4, pos: new THREE.Vector3(21.0, 1.0, -27.6), radius: 2.5 },
    { id: 'chest_note_5', title: 'МАССИВНЫЙ КОВАНЫЙ ЛАРЬ', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 5, pos: new THREE.Vector3(23.5, 0.8, -27.6), radius: 2.3 },
    { id: 'chest_note_6', title: 'АНТИКВАРНЫЙ КОМОД', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 6, pos: new THREE.Vector3(26.2, 1.0, -27.6), radius: 2.5 },
    { id: 'chest_note_7', title: 'ОБИТЫЙ ЖЕЛЕЗОМ СУНДУК', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 7, pos: new THREE.Vector3(28.8, 0.8, -27.6), radius: 2.3 },
    { id: 'chest_note_8', title: 'СТАРИННЫЙ СУНДУЧОК С ЗАМКОМ', promptText: '[ E ] ПРОЧЕСТЬ И ВСПОМНИТЬ', noteIndex: 8, pos: new THREE.Vector3(31.0, 0.8, -27.6), radius: 2.3 },

    // ДВУХСТОРОННЯЯ КОМИКСНАЯ СТОЙКА
    { id: 'comic_stand_side1', title: 'КОМИКС: ВЫПУСК I', promptText: '[ E ] ПРОЧИТАТЬ КОМИКС', comicFolder: 'comics1', pos: new THREE.Vector3(-3.1, 1.2, -37.0), radius: 2.3 },
    { id: 'comic_stand_side2', title: 'КОМИКС: ВЫПУСК II', promptText: '[ E ] ПРОЧИТАТЬ КОМИКС', comicFolder: 'comics2', pos: new THREE.Vector3(-4.9, 1.2, -37.0), radius: 2.3 }
  ];

  let uiPrompt = null;
  let uiSubBox = null;
  let uiSubTitle = null;
  let uiSubText = null;

  function ensureUI() {
    if (uiPrompt && uiSubBox) return;

    let p = document.getElementById('library-prompt-tag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'library-prompt-tag';
      p.style.cssText = `
        display: none;
        position: fixed;
        top: 55%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(12, 14, 20, 0.95);
        border: 2px solid #d4af37;
        box-shadow: 0 0 20px rgba(212, 175, 55, 0.6);
        color: #ffeedd;
        padding: 9px 22px;
        font-size: 14px;
        letter-spacing: 2px;
        text-transform: uppercase;
        pointer-events: none;
        z-index: 10000;
        font-family: monospace;
        font-weight: bold;
      `;
      document.body.appendChild(p);
    }
    uiPrompt = p;

    let s = document.getElementById('library-subtitles-tag');
    if (!s) {
      s = document.createElement('div');
      s.id = 'library-subtitles-tag';
      s.style.cssText = `
        display: none;
        position: fixed;
        bottom: 75px;
        left: 50%;
        transform: translateX(-50%);
        max-width: 820px;
        width: 88%;
        background: rgba(10, 8, 12, 0.96);
        color: #f0f4f8;
        border-left: 4px solid #b5121e;
        border-right: 4px solid #b5121e;
        padding: 16px 24px;
        font-size: 16px;
        line-height: 1.5;
        text-align: center;
        letter-spacing: 0.8px;
        box-shadow: 0 0 30px rgba(0, 0, 0, 0.95);
        pointer-events: none;
        z-index: 10000;
        font-family: monospace;
        box-sizing: border-box;
      `;

      const t = document.createElement('div');
      t.id = 'library-sub-title-tag';
      t.style.cssText = 'color: #d4af37; font-size: 13px; margin-bottom: 6px; text-transform: uppercase; font-weight: bold;';
      s.appendChild(t);

      const tx = document.createElement('div');
      tx.id = 'library-sub-text-tag';
      s.appendChild(tx);

      document.body.appendChild(s);
    }
    uiSubBox = s;
    uiSubTitle = document.getElementById('library-sub-title-tag');
    uiSubText = document.getElementById('library-sub-text-tag');

    ensureArcadeContainer();
    ensureNoteModal();
    ensureComicModal();
    ensureJukeboxModal();
    ensureVoiceBoxModal();
  }

  // ==========================================================================
  // МОДАЛЬНОЕ ОКНО МУЗЫКАЛЬНОГО АВТОМАТА JUKEBOX
  // ==========================================================================
  function ensureJukeboxModal() {
    if (document.getElementById('library-jukebox-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'library-jukebox-modal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      top: 0; left: 0;
      width: 100%; height: 100%;
      background: radial-gradient(circle at center, rgba(35, 12, 16, 0.96) 0%, rgba(6, 4, 8, 0.99) 100%);
      z-index: 32000;
      justify-content: center;
      align-items: center;
      flex-direction: column;
      backdrop-filter: blur(8px);
      box-sizing: border-box;
      user-select: none;
    `;

    const frame = document.createElement('div');
    frame.style.cssText = `
      position: relative;
      width: 680px;
      max-width: 94vw;
      background: #12090c;
      border: 4px solid #d4af37;
      border-radius: 16px;
      box-shadow: 0 0 50px rgba(212, 175, 55, 0.5), inset 0 0 30px rgba(0, 0, 0, 0.9);
      padding: 28px 34px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      font-family: monospace;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #5a2818;
      padding-bottom: 14px;
      margin-bottom: 18px;
    `;

    const titleBox = document.createElement('div');
    titleBox.innerHTML = `
      <div style="color: #ffd166; font-size: 18px; font-weight: bold; letter-spacing: 2px;">★ WURLITZER SOUND LEISURE ★</div>
      <div style="color: #ff8b7b; font-size: 11px; letter-spacing: 1px; margin-top: 4px;">АНАЛОГОВЫЙ МУЗЫКАЛЬНЫЙ АВТОМАТ</div>
    `;
    header.appendChild(titleBox);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'ЗАКРЫТЬ [ ESC / E ]';
    closeBtn.style.cssText = `
      background: #8b1219;
      color: #fff;
      border: 1px solid #ff4d4d;
      padding: 6px 14px;
      font-family: monospace;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
      border-radius: 4px;
      box-shadow: 0 0 10px rgba(255, 77, 77, 0.4);
    `;
    closeBtn.onclick = () => closeJukebox(activeControlsRef);
    header.appendChild(closeBtn);
    frame.appendChild(header);

    // Индикатор текущего трека
    const nowPlayingBox = document.createElement('div');
    nowPlayingBox.id = 'jukebox-now-playing';
    nowPlayingBox.style.cssText = `
      background: #080406;
      border: 1px solid #8f3b24;
      padding: 12px 16px;
      color: #ffd54f;
      font-size: 13px;
      letter-spacing: 1.5px;
      margin-bottom: 20px;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    `;
    nowPlayingBox.innerHTML = `
      <span>СТАТУС: <span id="jukebox-status-text" style="color: #ff6b6b;">ВОСПРОИЗВЕДЕНИЕ ОСТАНОВЛЕНО</span></span>
      <span id="jukebox-visualizer" style="color: #4fc3f7; letter-spacing: 3px;">▪ ▪ ▪ ▪ ▪</span>
    `;
    frame.appendChild(nowPlayingBox);

    // Список треков
    const trackListContainer = document.createElement('div');
    trackListContainer.style.cssText = 'display: flex; flex-direction: column; gap: 12px; margin-bottom: 22px;';

    JUKEBOX_TRACKS.forEach((track, idx) => {
      const row = document.createElement('div');
      row.style.cssText = `
        background: #1c0e12;
        border: 1px solid #4a2216;
        border-radius: 8px;
        padding: 12px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        transition: all 0.2s;
      `;
      row.onmouseover = () => { row.style.borderColor = '#d4af37'; row.style.background = '#28141a'; };
      row.onmouseout = () => {
        row.style.borderColor = currentJukeboxTrackIndex === idx ? '#ffd166' : '#4a2216';
        row.style.background = currentJukeboxTrackIndex === idx ? '#321620' : '#1c0e12';
      };

      const trackInfo = document.createElement('div');
      trackInfo.innerHTML = `
        <div style="color: #ffeedd; font-size: 14px; font-weight: bold;">[ B-${idx + 1} ] ${track.title}</div>
        <div style="color: #888; font-size: 11px; margin-top: 3px;">ФАЙЛ: ${track.file} &bull; АНАЛОГОВАЯ ПЛЁНКА</div>
      `;
      row.appendChild(trackInfo);

      const btnGroup = document.createElement('div');
      btnGroup.style.cssText = 'display: flex; gap: 8px;';

      const playBtn = document.createElement('button');
      playBtn.id = `jukebox-btn-${idx}`;
      playBtn.textContent = 'ВКЛЮЧИТЬ ▶';
      playBtn.style.cssText = `
        background: #1d3b24;
        color: #81c784;
        border: 1px solid #4caf50;
        padding: 6px 14px;
        font-family: monospace;
        font-size: 12px;
        font-weight: bold;
        cursor: pointer;
        border-radius: 4px;
      `;
      playBtn.onclick = (e) => {
        e.stopPropagation();
        toggleJukeboxTrack(idx);
      };
      btnGroup.appendChild(playBtn);
      row.appendChild(btnGroup);

      trackListContainer.appendChild(row);
    });
    frame.appendChild(trackListContainer);

    // Нижняя панель с кнопкой общей остановки
    const footer = document.createElement('div');
    footer.style.cssText = 'display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #441a10; padding-top: 14px;';

    const stopAllBtn = document.createElement('button');
    stopAllBtn.textContent = '■ ОСТАНОВИТЬ МУЗЫКУ';
    stopAllBtn.style.cssText = `
      background: #331418;
      color: #ff8b7b;
      border: 1px solid #b5121e;
      padding: 8px 18px;
      font-family: monospace;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
      border-radius: 4px;
    `;
    stopAllBtn.onclick = () => stopJukeboxAudio();
    footer.appendChild(stopAllBtn);

    const hint = document.createElement('span');
    hint.style.cssText = 'color: #999; font-size: 11px;';
    hint.textContent = 'Музыка звучит только в радиусе автомата';
    footer.appendChild(hint);

    frame.appendChild(footer);
    modal.appendChild(frame);
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeJukebox(activeControlsRef);
    });
  }

  function updateJukeboxUIState() {
    const statusText = document.getElementById('jukebox-status-text');
    const visualizer = document.getElementById('jukebox-visualizer');

    JUKEBOX_TRACKS.forEach((_, idx) => {
      const btn = document.getElementById(`jukebox-btn-${idx}`);
      if (!btn) return;
      if (currentJukeboxTrackIndex === idx && isJukeboxPlaying) {
        btn.textContent = 'ПАУЗА ❚❚';
        btn.style.background = '#8b6b12';
        btn.style.color = '#fffde7';
        btn.style.borderColor = '#ffd54f';
      } else {
        btn.textContent = 'ВКЛЮЧИТЬ ▶';
        btn.style.background = '#1d3b24';
        btn.style.color = '#81c784';
        btn.style.borderColor = '#4caf50';
      }
    });

    if (statusText) {
      if (isJukeboxPlaying && currentJukeboxTrackIndex >= 0) {
        statusText.textContent = `ИГРАЕТ: ${JUKEBOX_TRACKS[currentJukeboxTrackIndex].file}`;
        statusText.style.color = '#69f0ae';
        if (visualizer) visualizer.textContent = '♫ ♬ ♩ ♪ ♫';
      } else {
        statusText.textContent = 'ВОСПРОИЗВЕДЕНИЕ ОСТАНОВЛЕНО';
        statusText.style.color = '#ff6b6b';
        if (visualizer) visualizer.textContent = '▪ ▪ ▪ ▪ ▪';
      }
    }
  }

  function toggleJukeboxTrack(idx) {
    if (!jukeboxAudio) {
      jukeboxAudio = new Audio();
      jukeboxAudio.loop = true;
    }

    if (currentJukeboxTrackIndex === idx && isJukeboxPlaying) {
      jukeboxAudio.pause();
      isJukeboxPlaying = false;
    } else {
      currentJukeboxTrackIndex = idx;
      jukeboxAudio.src = JUKEBOX_TRACKS[idx].file;
      jukeboxAudio.currentTime = 0;
      jukeboxAudio.volume = 1.0;
      jukeboxAudio.play().then(() => {
        isJukeboxPlaying = true;
      }).catch((e) => {
        console.warn('Jukebox track play error:', e);
      });
    }
    updateJukeboxUIState();
  }

  function stopJukeboxAudio() {
    if (jukeboxAudio) {
      jukeboxAudio.pause();
      jukeboxAudio.currentTime = 0;
    }
    isJukeboxPlaying = false;
    currentJukeboxTrackIndex = -1;
    updateJukeboxUIState();
  }

  function openJukebox(controls) {
    if (isJukeboxOpen) return;
    ensureUI();

    isJukeboxOpen = true;
    activeControlsRef = controls || null;

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    if (controls && controls.unlock) controls.unlock();
    if (document.exitPointerLock) document.exitPointerLock();

    setTimeout(() => {
      const b = document.getElementById('blocker');
      if (b && isJukeboxOpen) b.style.display = 'none';
    }, 15);

    const modal = document.getElementById('library-jukebox-modal');
    if (modal) {
      modal.style.display = 'flex';
      updateJukeboxUIState();
    }

    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeJukebox(controls) {
    if (!isJukeboxOpen) return;
    isJukeboxOpen = false;

    const modal = document.getElementById('library-jukebox-modal');
    if (modal) modal.style.display = 'none';

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    const c = controls || activeControlsRef;
    if (c && c.lock) {
      c.lock();
    }
  }

  function isJukeboxActive() {
    return isJukeboxOpen;
  }

  // ==========================================================================
  // ПРЕОБРАЗОВАТЕЛЬ ГОЛОСА: окно с кнопкой «ИЗМЕНИТЬ ГОЛОС» (voc1..voc6.wav по очереди)
  // ==========================================================================
  function ensureVoiceBoxModal() {
    if (document.getElementById('library-voicebox-modal')) return;

    const st = document.createElement('style');
    st.textContent = `
      #library-voicebox-modal { display: none; position: fixed; inset: 0; z-index: 32000; justify-content: center; align-items: center;
        background: radial-gradient(circle at center, rgba(14, 10, 22, 0.95) 0%, rgba(2, 2, 4, 0.99) 100%); backdrop-filter: blur(8px);
        font-family: monospace; user-select: none; }
      #voicebox-frame { width: 460px; max-width: 92vw; background: #0b0b0e; border: 3px solid #2a2a33; border-radius: 10px; padding: 22px 26px;
        box-shadow: 0 0 40px rgba(140, 90, 255, 0.25), inset 0 0 30px rgba(0, 0, 0, 0.9); box-sizing: border-box; }
      #voicebox-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #22222a; padding-bottom: 10px; margin-bottom: 16px; }
      #voicebox-title { color: #c9b8ff; font-size: 15px; letter-spacing: 3px; font-weight: bold; }
      #voicebox-close { background: #18181e; color: #aaa; border: 1px solid #444; padding: 5px 12px; font: bold 11px monospace; cursor: pointer; border-radius: 4px; }
      #voicebox-close:hover { background: #8b1219; color: #fff; }
      #voicebox-screen { background: #050806; border: 1px solid #1d3a24; border-radius: 6px; padding: 14px 16px; margin-bottom: 18px;
        color: #7dff9a; font-size: 13px; letter-spacing: 2px; box-shadow: inset 0 0 18px rgba(60, 255, 120, 0.12); }
      #voicebox-bars { display: flex; gap: 4px; height: 38px; align-items: flex-end; margin-top: 12px; }
      #voicebox-bars i { flex: 1; background: linear-gradient(0deg, #2a7a3a, #7dff9a); height: 8%; border-radius: 1px; transition: height 0.08s; }
      #voicebox-change { width: 100%; padding: 16px 0; font: bold 17px monospace; letter-spacing: 4px; color: #f0e8ff; cursor: pointer;
        background: linear-gradient(180deg, #3a2470, #1a0f36); border: 1px solid #8a6aff; border-radius: 6px; box-shadow: 0 0 18px rgba(138, 106, 255, 0.45); }
      #voicebox-change:hover, #voicebox-change:active { background: linear-gradient(180deg, #5a36a8, #24144a); color: #fff; }
      #voicebox-hint { margin-top: 12px; color: #666; font-size: 11px; text-align: center; letter-spacing: 1px; }
    `;
    document.head.appendChild(st);

    const modal = document.createElement('div');
    modal.id = 'library-voicebox-modal';
    modal.innerHTML = `
      <div id="voicebox-frame">
        <div id="voicebox-head"><span id="voicebox-title">ПРЕОБРАЗОВАТЕЛЬ ГОЛОСА</span><button id="voicebox-close">ЗАКРЫТЬ [E]</button></div>
        <div id="voicebox-screen">
          <div>РЕЖИМ: <span id="voicebox-mode">ОЖИДАНИЕ</span></div>
          <div id="voicebox-bars">${'<i></i>'.repeat(18)}</div>
        </div>
        <button id="voicebox-change">ИЗМЕНИТЬ ГОЛОС</button>
        <div id="voicebox-hint">[ ПРОБЕЛ ] — изменить голос &bull; голос слышен только рядом с прибором</div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById('voicebox-close').onclick = () => closeVoiceBox(activeControlsRef);
    document.getElementById('voicebox-change').onclick = (e) => { e.stopPropagation(); changeVoice(); };
    modal.addEventListener('click', (e) => { if (e.target === modal) closeVoiceBox(activeControlsRef); });
    document.addEventListener('keydown', (e) => {
      if (!isVoiceBoxOpen) return;
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); changeVoice(); }
      else if (e.code === 'Escape') closeVoiceBox(activeControlsRef);
    });
  }

  // Каждое нажатие — следующий файл: voc1 → voc2 → … → voc6 → voc1
  function changeVoice() {
    if (voiceAudio) { voiceAudio.pause(); voiceAudio.currentTime = 0; }
    voiceIndex = (voiceIndex + 1) % VOICE_FILES.length;
    if (!voiceAudios[voiceIndex]) voiceAudios[voiceIndex] = new Audio(VOICE_FILES[voiceIndex]);
    voiceAudio = voiceAudios[voiceIndex];
    voiceAudio.volume = 1.0;
    voiceAudio.currentTime = 0;
    const pr = voiceAudio.play();
    if (pr && pr.catch) pr.catch(() => {});
    const mode = document.getElementById('voicebox-mode');
    if (mode) mode.textContent = `ГОЛОС ${voiceIndex + 1} / ${VOICE_FILES.length}`;
  }

  function isVoicePlaying() {
    return !!(voiceAudio && !voiceAudio.paused && !voiceAudio.ended);
  }

  function openVoiceBox(controls) {
    if (isVoiceBoxOpen) return;
    ensureUI();
    isVoiceBoxOpen = true;
    activeControlsRef = controls || null;
    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';
    if (controls && controls.unlock) controls.unlock();
    if (document.exitPointerLock) document.exitPointerLock();
    setTimeout(() => {
      const b = document.getElementById('blocker');
      if (b && isVoiceBoxOpen) b.style.display = 'none';
    }, 15);
    const modal = document.getElementById('library-voicebox-modal');
    if (modal) modal.style.display = 'flex';
    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeVoiceBox(controls) {
    if (!isVoiceBoxOpen) return;
    isVoiceBoxOpen = false;
    const modal = document.getElementById('library-voicebox-modal');
    if (modal) modal.style.display = 'none';
    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';
    const c = controls || activeControlsRef;
    if (c && c.lock) c.lock();
  }

  function isVoiceBoxActive() {
    return isVoiceBoxOpen;
  }

  // ==========================================================================
  // МОДАЛЬНОЕ ОКНО ЧТЕНИЯ ЗАПИСОК (УНИВЕРСАЛЬНОЕ ДЛЯ dnote1..9, box.txt, 1..8)
  // ==========================================================================
  function ensureNoteModal() {
    if (document.getElementById('library-note-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'library-note-modal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      top: 0; left: 0;
      width: 100%; height: 100%;
      background: rgba(4, 3, 5, 0.92);
      z-index: 30000;
      justify-content: center;
      align-items: center;
      backdrop-filter: blur(6px);
      box-sizing: border-box;
      padding: 20px;
    `;

    const parchment = document.createElement('div');
    parchment.id = 'library-note-paper';
    parchment.style.cssText = `
      position: relative;
      width: 780px;
      max-width: 94vw;
      max-height: 84vh;
      background: radial-gradient(circle at center, #f4ebd8 0%, #e6d7bb 70%, #c9b48f 100%);
      color: #1f140c;
      border: 3px solid #6b4d2e;
      border-radius: 6px;
      box-shadow: 0 0 50px rgba(0, 0, 0, 0.95), inset 0 0 45px rgba(85, 55, 25, 0.35);
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      transform: rotate(-0.3deg);
      font-family: 'Georgia', serif;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      padding: 24px 32px 14px;
      border-bottom: 2px dashed #8c6d48;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;
    `;

    const titleBox = document.createElement('div');
    titleBox.style.cssText = 'display: flex; align-items: center; gap: 12px;';

    const waxSeal = document.createElement('div');
    waxSeal.style.cssText = `
      width: 32px; height: 32px;
      border-radius: 50%;
      background: #8b1219;
      box-shadow: inset 0 0 6px #3d0508, 0 0 6px rgba(139, 18, 25, 0.6);
      display: flex; justify-content: center; align-items: center;
      color: #ffd166; font-size: 14px; font-weight: bold; font-family: monospace;
    `;
    waxSeal.textContent = 'C';
    titleBox.appendChild(waxSeal);

    const titleText = document.createElement('div');
    titleText.id = 'library-note-title';
    titleText.style.cssText = `
      color: #5c351b;
      font-size: 18px;
      font-weight: bold;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      font-family: monospace;
    `;
    titleBox.appendChild(titleText);
    header.appendChild(titleBox);

    const closeBtn = document.createElement('button');
    closeBtn.id = 'library-note-close';
    closeBtn.textContent = 'ЗАКРЫТЬ [ ESC / E ]';
    closeBtn.style.cssText = `
      background: #2b180d;
      border: 1px solid #5a381f;
      color: #eedcc0;
      font-family: monospace;
      font-size: 12px;
      padding: 6px 14px;
      cursor: pointer;
      letter-spacing: 1px;
      border-radius: 3px;
      transition: all 0.2s;
    `;
    closeBtn.onmouseover = () => { closeBtn.style.background = '#8b1219'; closeBtn.style.color = '#fff'; };
    closeBtn.onmouseout = () => { closeBtn.style.background = '#2b180d'; closeBtn.style.color = '#eedcc0'; };
    closeBtn.onclick = () => closeNote(activeControlsRef);
    header.appendChild(closeBtn);

    const scrollContent = document.createElement('div');
    scrollContent.id = 'library-note-scroll';
    scrollContent.style.cssText = `
      padding: 24px 32px;
      overflow-y: auto;
      font-size: 18px;
      line-height: 1.85;
      color: #1a110a;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-style: italic;
      text-shadow: 0 0 1px rgba(0, 0, 0, 0.15);
      flex-grow: 1;
    `;

    const styleEl = document.createElement('style');
    styleEl.textContent = `
      #library-note-scroll::-webkit-scrollbar { width: 10px; }
      #library-note-scroll::-webkit-scrollbar-track { background: rgba(90, 60, 30, 0.12); border-radius: 5px; }
      #library-note-scroll::-webkit-scrollbar-thumb { background: #7a5430; border-radius: 5px; border: 2px solid #e6d7bb; }
      #library-note-scroll::-webkit-scrollbar-thumb:hover { background: #8b1219; }
    `;
    document.head.appendChild(styleEl);

    const footer = document.createElement('div');
    footer.style.cssText = `
      padding: 12px 32px 18px;
      border-top: 1px solid rgba(110, 80, 50, 0.25);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #6b4d2e;
      font-family: monospace;
      flex-shrink: 0;
    `;
    footer.innerHTML = `
      <span>[ Мышь / Колесико — Скролл текста ]</span>
      <span style="opacity: 0.8;">АРХИВ ПАМЯТИ CRISTIE</span>
    `;

    parchment.appendChild(header);
    parchment.appendChild(scrollContent);
    parchment.appendChild(footer);

    modal.appendChild(parchment);
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeNote(activeControlsRef);
    });
  }

  function openNote(noteTarget, controls, displayTitle = '') {
    if (isNoteOpen) return;
    ensureUI();

    isNoteOpen = true;
    activeControlsRef = controls || null;

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    if (controls && controls.unlock) controls.unlock();
    if (document.exitPointerLock) document.exitPointerLock();

    setTimeout(() => {
      const b = document.getElementById('blocker');
      if (b && isNoteOpen) b.style.display = 'none';
    }, 15);

    const modal = document.getElementById('library-note-modal');
    const titleEl = document.getElementById('library-note-title');
    const textEl = document.getElementById('library-note-scroll');

    const fileName = (typeof noteTarget === 'number')
      ? `${noteTarget}.txt`
      : (noteTarget.endsWith('.txt') ? noteTarget : `${noteTarget}.txt`);

    titleEl.textContent = displayTitle || (typeof noteTarget === 'number' ? `ЗАПИСКА ИЗ СУНДУКА #${noteTarget}` : `ДОКУМЕНТ: ${fileName.toUpperCase()}`);

    // Каждая записка открывается с начала. Пока окно скрыто (display: none), scrollTop не сбрасывается,
    // поэтому обнуляем прокрутку уже после показа окна и ещё раз на следующем кадре (после раскладки).
    const openId = ++noteOpenSeq;
    const resetScroll = () => {
      textEl.scrollTop = 0;
      requestAnimationFrame(() => { textEl.scrollTop = 0; });
    };

    if (noteCache[fileName]) {
      textEl.textContent = noteCache[fileName];
      modal.style.display = 'flex';
      resetScroll();
    } else {
      textEl.textContent = 'Расшифровываю полустертые чернила...';
      modal.style.display = 'flex';
      resetScroll();

      fetch(`notes/${fileName}`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        })
        .then((data) => {
          noteCache[fileName] = data;
          if (openId !== noteOpenSeq || !isNoteOpen) return;
          textEl.textContent = data;
          resetScroll();
        })
        .catch((err) => {
          console.warn(`[RoomLibrary] Не удалось загрузить notes/${fileName}:`, err);
          if (openId !== noteOpenSeq || !isNoteOpen) return;
          const fallback = `«...Страницы времени осыпаются прахом. Я помню только обрывки, но этот документ [${fileName}] оставляет след на стекле памяти. Если ты читаешь это — значит круг еще не замкнут, и эхо продолжается дальше...»`;
          textEl.textContent = fallback;
          resetScroll();
        });
    }

    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeNote(controls) {
    if (!isNoteOpen) return;
    isNoteOpen = false;

    const modal = document.getElementById('library-note-modal');
    const textEl = document.getElementById('library-note-scroll');
    if (textEl) textEl.scrollTop = 0;            // пока окно видно — сбрасываем прокрутку для следующей записки
    if (modal) modal.style.display = 'none';

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    const c = controls || activeControlsRef;
    if (c && c.lock) {
      c.lock();
    }
  }

  function isNoteActive() {
    return isNoteOpen;
  }

  // ==========================================================================
  // МОДАЛЬНОЕ ОКНО ЧТЕНИЯ КОМИКСОВ (com1 / com2)
  // ==========================================================================
  function ensureComicModal() {
    if (document.getElementById('library-comic-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'library-comic-modal';
    modal.style.cssText = `
      display: none;
      position: fixed;
      top: 0; left: 0;
      width: 100%; height: 100%;
      background: radial-gradient(circle at center, rgba(16, 6, 10, 0.96) 0%, rgba(3, 2, 4, 0.99) 100%);
      z-index: 31000;
      justify-content: center;
      align-items: center;
      flex-direction: column;
      backdrop-filter: blur(8px);
      box-sizing: border-box;
      user-select: none;
    `;

    const topBar = document.createElement('div');
    topBar.style.cssText = `
      width: 900px;
      max-width: 95vw;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      font-family: monospace;
      color: #ffeedd;
    `;

    const titleEl = document.createElement('div');
    titleEl.id = 'library-comic-title';
    titleEl.textContent = '★ КОМИКС ★';
    titleEl.style.cssText = 'color: #e53935; font-size: 16px; letter-spacing: 2px; font-weight: bold; text-shadow: 0 0 10px rgba(229,57,53,0.7);';
    topBar.appendChild(titleEl);

    const pageCounter = document.createElement('div');
    pageCounter.id = 'library-comic-counter';
    pageCounter.textContent = 'СТРАНИЦА 1';
    pageCounter.style.cssText = 'color: #ffd54f; font-size: 14px; letter-spacing: 1.5px; font-weight: bold;';
    topBar.appendChild(pageCounter);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'ВЫЙТИ [ ESC / E ]';
    closeBtn.style.cssText = `
      background: #8b1219;
      color: #ffffff;
      border: 2px solid #e53935;
      padding: 6px 16px;
      font-family: monospace;
      font-size: 12px;
      font-weight: bold;
      letter-spacing: 1px;
      cursor: pointer;
      box-shadow: 0 0 15px rgba(229,57,53, 0.5);
      border-radius: 4px;
    `;
    closeBtn.onclick = () => closeComic(activeControlsRef);
    topBar.appendChild(closeBtn);

    const centerWrap = document.createElement('div');
    centerWrap.style.cssText = `
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 18px;
      max-width: 96vw;
      max-height: 82vh;
    `;

    const prevBtn = document.createElement('button');
    prevBtn.id = 'library-comic-prev-btn';
    prevBtn.innerHTML = '&#9664;<br>Н<br>А<br>З<br>А<br>Д';
    prevBtn.style.cssText = `
      background: rgba(20, 10, 14, 0.85);
      border: 2px solid #e53935;
      color: #ffcdd2;
      font-family: monospace;
      font-size: 12px;
      font-weight: bold;
      padding: 18px 10px;
      cursor: pointer;
      border-radius: 6px;
      box-shadow: 0 0 20px rgba(0,0,0,0.8);
      transition: all 0.2s;
    `;
    prevBtn.onmouseover = () => { prevBtn.style.background = '#8b1219'; prevBtn.style.color = '#fff'; };
    prevBtn.onmouseout = () => { prevBtn.style.background = 'rgba(20, 10, 14, 0.85)'; prevBtn.style.color = '#ffcdd2'; };
    prevBtn.onclick = (e) => { e.stopPropagation(); prevComicPage(); };

    const imgFrame = document.createElement('div');
    imgFrame.style.cssText = `
      position: relative;
      max-width: 820px;
      max-height: 80vh;
      display: flex;
      justify-content: center;
      align-items: center;
      border: 4px solid #1a1622;
      border-radius: 8px;
      box-shadow: 0 0 50px rgba(0, 0, 0, 0.95), 0 0 25px rgba(229,57,53,0.3);
      background: #09090d;
      overflow: hidden;
    `;

    const comicImg = document.createElement('img');
    comicImg.id = 'library-comic-image';
    comicImg.alt = 'Страница комикса';
    comicImg.style.cssText = `
      display: block;
      max-width: 100%;
      max-height: 80vh;
      object-fit: contain;
      cursor: pointer;
    `;
    comicImg.onclick = (e) => {
      const rect = comicImg.getBoundingClientRect();
      if (e.clientX - rect.left > rect.width / 2) nextComicPage();
      else prevComicPage();
    };

    const nextBtn = document.createElement('button');
    nextBtn.id = 'library-comic-next-btn';
    nextBtn.innerHTML = '&#9654;<br>В<br>П<br>Е<br>Р<br>Е<br>Д';
    nextBtn.style.cssText = `
      background: rgba(20, 10, 14, 0.85);
      border: 2px solid #e53935;
      color: #ffcdd2;
      font-family: monospace;
      font-size: 12px;
      font-weight: bold;
      padding: 18px 10px;
      cursor: pointer;
      border-radius: 6px;
      box-shadow: 0 0 20px rgba(0,0,0,0.8);
      transition: all 0.2s;
    `;
    nextBtn.onmouseover = () => { nextBtn.style.background = '#8b1219'; nextBtn.style.color = '#fff'; };
    nextBtn.onmouseout = () => { nextBtn.style.background = 'rgba(20, 10, 14, 0.85)'; nextBtn.style.color = '#ffcdd2'; };
    nextBtn.onclick = (e) => { e.stopPropagation(); nextComicPage(); };

    imgFrame.appendChild(comicImg);
    centerWrap.appendChild(prevBtn);
    centerWrap.appendChild(imgFrame);
    centerWrap.appendChild(nextBtn);

    const bottomHint = document.createElement('div');
    bottomHint.style.cssText = 'margin-top: 12px; color: #ffb3b8; font-size: 12px; letter-spacing: 1.5px; font-family: monospace; text-align: center;';
    bottomHint.textContent = 'УПРАВЛЕНИЕ: [ ← / A ] Назад | [ → / D ] Вперед | [ ESC / E ] Закрыть | Колесико мыши';

    modal.appendChild(topBar);
    modal.appendChild(centerWrap);
    modal.appendChild(bottomHint);

    modal.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY > 0) nextComicPage();
      else if (e.deltaY < 0) prevComicPage();
    }, { passive: false });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeComic(activeControlsRef);
    });

    document.body.appendChild(modal);
  }

  function updateComicPageDisplay() {
    const imgEl = document.getElementById('library-comic-image');
    const counterEl = document.getElementById('library-comic-counter');
    const prevBtn = document.getElementById('library-comic-prev-btn');
    if (!imgEl) return;

    if (counterEl) counterEl.textContent = `СТРАНИЦА ${currentComicPage}`;
    if (prevBtn) prevBtn.style.opacity = currentComicPage <= 1 ? '0.35' : '1.0';

    const testImg = new Image();
    testImg.onload = () => { imgEl.src = testImg.src; };
    testImg.onerror = () => {
      const cv = document.createElement('canvas');
      cv.width = 600; cv.height = 900;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, 600, 900);
      ctx.strokeStyle = '#e53935';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, 560, 860);

      ctx.fillStyle = '#ff4d4d';
      ctx.font = 'bold 32px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(currentComicFolder.toUpperCase(), 300, 360);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(`СТРАНИЦА ${currentComicPage}`, 300, 420);

      ctx.fillStyle = '#888899';
      ctx.font = '16px monospace';
      ctx.fillText('КОНЕЦ ДОСТУПНОГО ВЫПУСКА', 300, 500);
      imgEl.src = cv.toDataURL();
    };
    testImg.src = `${currentComicFolder}/${currentComicPage}.png`;
  }

  function nextComicPage() {
    if (!isComicOpen) return;
    currentComicPage++;
    updateComicPageDisplay();
  }

  function prevComicPage() {
    if (!isComicOpen) return;
    if (currentComicPage > 1) {
      currentComicPage--;
      updateComicPageDisplay();
    }
  }

  function openComic(folder, controls) {
    if (isComicOpen) return;
    ensureUI();

    isComicOpen = true;
    currentComicFolder = folder;
    currentComicPage = 1;
    activeControlsRef = controls || null;

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    if (controls && controls.unlock) controls.unlock();
    if (document.exitPointerLock) document.exitPointerLock();

    setTimeout(() => {
      const b = document.getElementById('blocker');
      if (b && isComicOpen) b.style.display = 'none';
    }, 15);

    const modal = document.getElementById('library-comic-modal');
    const titleEl = document.getElementById('library-comic-title');
    if (titleEl) titleEl.textContent = `★ CRISTIE COMICS: ${folder.toUpperCase()} ★`;

    if (modal) {
      modal.style.display = 'flex';
      updateComicPageDisplay();
    }

    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeComic(controls) {
    if (!isComicOpen) return;
    isComicOpen = false;

    const modal = document.getElementById('library-comic-modal');
    if (modal) modal.style.display = 'none';

    const blockerEl = document.getElementById('blocker');
    if (blockerEl) blockerEl.style.display = 'none';

    const c = controls || activeControlsRef;
    if (c && c.lock) c.lock();
  }

  function isComicActive() {
    return isComicOpen;
  }

  // ==========================================================================
  // АРКАДНЫЙ АВТОМАТ И МИНИ-ИГРА
  // ==========================================================================
  function ensureArcadeContainer() {
    if (document.getElementById('arcade-game-container')) return;

    const cont = document.createElement('div');
    cont.id = 'arcade-game-container';
    cont.style.cssText = `
      display: none;
      position: fixed;
      top: 0; left: 0;
      width: 100%; height: 100%;
      background: radial-gradient(circle at center, rgba(32, 10, 14, 0.97) 0%, rgba(4, 2, 4, 0.99) 100%);
      z-index: 20000;
      justify-content: center;
      align-items: center;
      flex-direction: column;
      backdrop-filter: blur(8px);
    `;

    const frame = document.createElement('div');
    frame.style.cssText = `
      position: relative;
      width: 1020px;
      max-width: 95vw;
      height: 600px;
      max-height: 75vh;
      border: 8px solid #b5121e;
      border-radius: 18px;
      box-shadow: 0 0 50px rgba(181, 18, 30, 0.85), inset 0 0 30px rgba(0, 0, 0, 0.95);
      background: #000;
      overflow: hidden;
      display: flex;
      justify-content: center;
      align-items: center;
    `;

    arcadeIframeEl = document.createElement('iframe');
    arcadeIframeEl.id = 'arcade-iframe';
    arcadeIframeEl.style.cssText = 'width: 100%; height: 100%; border: none; display: block;';
    frame.appendChild(arcadeIframeEl);

    const crtOverlay = document.createElement('div');
    crtOverlay.style.cssText = `
      position: absolute;
      top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none;
      background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.22) 0px, rgba(0, 0, 0, 0.22) 2px, transparent 2px, transparent 4px);
      box-shadow: inset 0 0 50px rgba(0, 0, 0, 0.8);
    `;
    frame.appendChild(crtOverlay);

    const topBar = document.createElement('div');
    topBar.style.cssText = `
      width: 1020px;
      max-width: 95vw;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      font-family: monospace;
      color: #ffeedd;
    `;

    const titleEl = document.createElement('div');
    titleEl.textContent = '★ CRISTIE: В АД И БЕЗ МЕНЯ — ARCADE CABINET ★';
    titleEl.style.cssText = 'color: #ff4d4d; font-size: 15px; letter-spacing: 2px; font-weight: bold; text-shadow: 0 0 8px #b5121e;';
    topBar.appendChild(titleEl);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'ВЫЙТИ ИЗ АВТОМАТА [ ESC ]';
    closeBtn.style.cssText = `
      background: #8b1219;
      color: #ffffff;
      border: 2px solid #ff4d4d;
      padding: 8px 18px;
      font-family: monospace;
      font-size: 13px;
      font-weight: bold;
      letter-spacing: 1px;
      cursor: pointer;
      box-shadow: 0 0 15px rgba(255, 77, 77, 0.5);
    `;
    closeBtn.addEventListener('click', closeArcadeGame);
    topBar.appendChild(closeBtn);

    const hintBar = document.createElement('div');
    hintBar.style.cssText = 'margin-top: 10px; color: #ffb3b8; font-size: 13px; letter-spacing: 1.5px; font-family: monospace;';
    hintBar.innerHTML = 'УПРАВЛЕНИЕ: [ ПРОБЕЛ ] Прыжок | [ Z ] Катана | [ X ] Огонь | [ ESC ] Выход';

    cont.appendChild(topBar);
    cont.appendChild(frame);
    cont.appendChild(hintBar);
    document.body.appendChild(cont);
  }

  function openArcadeGame(controls) {
    if (isArcadeGameOpen) return;
    ensureUI();

    isArcadeGameOpen = true;
    if (controls && controls.unlock) controls.unlock();
    if (document.exitPointerLock) document.exitPointerLock();

    const cont = document.getElementById('arcade-game-container');
    if (cont && arcadeIframeEl) {
      arcadeIframeEl.onload = () => {
        try {
          if (arcadeIframeEl.contentWindow) arcadeIframeEl.contentWindow.focus();
        } catch (err) {}
      };

      arcadeIframeEl.src = 'game/index.html?t=' + Date.now();
      cont.style.display = 'flex';

      setTimeout(() => {
        arcadeIframeEl.focus();
        try {
          if (arcadeIframeEl.contentWindow) arcadeIframeEl.contentWindow.focus();
        } catch (e) {}
      }, 100);
    }

    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeArcadeGame(controls) {
    if (!isArcadeGameOpen) return;
    isArcadeGameOpen = false;
    const cont = document.getElementById('arcade-game-container');
    if (cont) cont.style.display = 'none';

    if (arcadeIframeEl) arcadeIframeEl.src = 'about:blank';
    if (controls && controls.lock) controls.lock();
  }

  function isGameActive() {
    return isArcadeGameOpen;
  }

  // ==========================================================================
  // [12] КАТАНА: МЕНЮ «ОСМОТРЕТЬ / ОКУНУТЬСЯ В АД» И ИГРА В ИГРЕ (blade/index.html)
  // ==========================================================================
  let katanaMenuOpen = false;
  let katanaMenuIndex = 0;
  let katanaObjRef = null;
  let bladeState = null;          // null | 'closing' | 'active' | 'returning'
  let bladeIframe = null;
  let bladeControls = null;
  const bladePaused = [];          // аудио дома, поставленное на паузу на время ада

  function ensureKatanaUI() {
    if (document.getElementById('katana-menu')) return;
    const st = document.createElement('style');
    st.textContent = `
      #katana-menu { display: none; position: fixed; left: 50%; top: 56%; transform: translateX(-50%); z-index: 22000;
        background: rgba(10, 4, 6, 0.94); border: 1px solid #8a1a24; box-shadow: 0 0 30px rgba(180, 20, 40, 0.45);
        padding: 14px 18px 12px; min-width: 300px; font-family: 'Courier New', monospace; text-align: center; }
      #katana-menu .km-title { color: #e8c8cc; font: bold 14px 'Times New Roman', serif; letter-spacing: 4px; margin-bottom: 10px; }
      #katana-menu .km-opt { display: block; width: 100%; margin: 6px 0; padding: 10px 14px; cursor: pointer; text-align: left;
        background: rgba(30, 8, 12, 0.9); border: 1px solid #3a1a20; color: #b89098; font: 14px 'Courier New', monospace; letter-spacing: 2px; }
      #katana-menu .km-opt.sel { border-color: #ff3b4b; color: #fff; background: rgba(110, 10, 24, 0.9); box-shadow: 0 0 14px rgba(255, 40, 60, 0.45); }
      #katana-menu .km-opt.hell.sel { text-shadow: 0 0 8px #f00; }
      #katana-menu .km-hint { margin-top: 8px; font-size: 10px; letter-spacing: 2px; color: #6a4a50; }
      .blade-lid { position: fixed; left: -10%; width: 120%; height: 52%; background: #000; z-index: 60000; pointer-events: none;
        transition: transform 1.1s cubic-bezier(.6,0,.3,1); }
      #blade-lid-top { top: 0; border-radius: 0 0 50% 50% / 0 0 30% 30%; transform: translateY(-105%); }
      #blade-lid-bot { bottom: 0; border-radius: 50% 50% 0 0 / 30% 30% 0 0; transform: translateY(105%); }
      body.blade-eyes-closed #blade-lid-top, body.blade-eyes-closed #blade-lid-bot { transform: translateY(0); }
      #blade-frame { display: none; position: fixed; inset: 0; width: 100%; height: 100%; border: none; z-index: 59000; background: #000; }
      @media (max-height: 500px) { #katana-menu { top: 40%; padding: 10px 14px 8px; } #katana-menu .km-opt { padding: 8px 12px; } }
    `;
    document.head.appendChild(st);
    const m = document.createElement('div');
    m.id = 'katana-menu';
    m.innerHTML = `<div class="km-title">КАТАНА «ЛЕДЯНОЕ СЕРДЦЕ»</div>
      <button class="km-opt" data-i="0">[1] ОСМОТРЕТЬ</button>
      <button class="km-opt hell" data-i="1">[2] ОКУНУТЬСЯ В АД</button>
      <div class="km-hint">W / S — выбор · E — выбрать · ESC — отмена</div>`;
    document.body.appendChild(m);
    m.querySelectorAll('.km-opt').forEach((b) => {
      const pick = (e) => { e.preventDefault(); e.stopPropagation(); katanaMenuIndex = +b.dataset.i; chooseKatana(); };
      b.addEventListener('click', pick);
      b.addEventListener('touchend', pick, { passive: false });
    });
    ['top', 'bot'].forEach((s) => {
      const l = document.createElement('div');
      l.id = 'blade-lid-' + s; l.className = 'blade-lid';
      document.body.appendChild(l);
    });
    window.addEventListener('message', onBladeMessage);
  }

  function renderKatanaMenu() {
    document.querySelectorAll('#katana-menu .km-opt').forEach((b, i) => b.classList.toggle('sel', i === katanaMenuIndex));
  }

  function openKatanaMenu(obj, controls) {
    ensureKatanaUI();
    katanaMenuOpen = true;
    katanaMenuIndex = 0;
    katanaObjRef = obj;
    bladeControls = controls || bladeControls;
    renderKatanaMenu();
    document.getElementById('katana-menu').style.display = 'block';
    if (uiPrompt) uiPrompt.style.display = 'none';
  }

  function closeKatanaMenu() {
    katanaMenuOpen = false;
    const m = document.getElementById('katana-menu');
    if (m) m.style.display = 'none';
  }

  function chooseKatana() {
    if (!katanaMenuOpen) return;
    const i = katanaMenuIndex;
    closeKatanaMenu();
    if (i === 0) {
      const obj = katanaObjRef;
      if (uiSubBox && uiSubTitle && uiSubText && obj && obj.phrase) {
        uiSubTitle.textContent = obj.title;
        uiSubText.textContent = `«${obj.phrase}»`;
        uiSubBox.style.display = 'block';
        if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
        activeSpeechTimer = setTimeout(() => { if (uiSubBox) uiSubBox.style.display = 'none'; }, 8500);
      }
    } else {
      enterBlade(bladeControls);
    }
  }

  // Клавиши, пока открыто меню катаны (main.js передаёт их сюда и не двигает героиню)
  function handleKatanaKey(e) {
    const c = e.code;
    if (c === 'KeyW' || c === 'ArrowUp') { katanaMenuIndex = 0; renderKatanaMenu(); }
    else if (c === 'KeyS' || c === 'ArrowDown') { katanaMenuIndex = 1; renderKatanaMenu(); }
    else if (c === 'Digit1' || c === 'Numpad1') { katanaMenuIndex = 0; chooseKatana(); }
    else if (c === 'Digit2' || c === 'Numpad2') { katanaMenuIndex = 1; chooseKatana(); }
    else if (c === 'KeyE' || c === 'Enter' || c === 'Space') chooseKatana();
    else if (c === 'Escape') closeKatanaMenu();
    e.preventDefault();
  }

  // --- музыка дома: на время ада — пауза, после — основной саундтрек с начала
  function pauseHouseAudio() {
    bladePaused.length = 0;
    const els = [];
    if (window.AudioManager && window.AudioManager.getMusicElements) els.push(...window.AudioManager.getMusicElements());
    [gramophoneAudio, thereminAudio, voiceAudio, videoEl].forEach((a) => { if (a) els.push(a); });
    els.forEach((a) => { if (!a.paused) { a.pause(); bladePaused.push(a); } });
    if (isJukeboxPlaying) stopJukeboxAudio();
    if (isGramophonePlaying) {
      isGramophonePlaying = false;
      if (tonearmGroup) tonearmGroup.rotation.y = 0.15;
    }
  }
  function restoreHouseAudio() {
    const music = window.AudioManager && window.AudioManager.getMusicElements ? window.AudioManager.getMusicElements() : [];
    const main = music[0];                     // ambient_main.wav — саундтрек, с которого начинается игра
    if (main) {
      try { main.currentTime = 0; } catch (err) {}
      main.play().catch(() => {});
    }
    // зональные треки и видео — продолжаются как были (громкостью по-прежнему управляет AudioManager)
    bladePaused.forEach((a) => {
      if (a === main || a === gramophoneAudio || a === thereminAudio || a === voiceAudio) return;
      a.play().catch(() => {});
    });
    bladePaused.length = 0;
  }

  // «Окунуться в АД»: героиня закрывает глаза → открывает их уже в другой игре
  function enterBlade(controls) {
    if (bladeState) return;
    ensureKatanaUI();
    bladeState = 'closing';
    bladeControls = controls || bladeControls;
    if (uiSubBox) uiSubBox.style.display = 'none';
    if (uiPrompt) uiPrompt.style.display = 'none';
    document.body.classList.add('blade-eyes-closed');
    pauseHouseAudio();
    setTimeout(() => {
      if (bladeControls && bladeControls.unlock) bladeControls.unlock();
      else if (document.exitPointerLock) document.exitPointerLock();
      const blockerEl = document.getElementById('blocker');
      if (blockerEl) blockerEl.style.display = 'none';
      bladeIframe = document.createElement('iframe');
      bladeIframe.id = 'blade-frame';
      bladeIframe.setAttribute('allow', 'autoplay; fullscreen');
      bladeIframe.src = 'blade/index.html' + (window.__isMobile ? '?mobile=1' : '');
      bladeIframe.addEventListener('load', () => {
        try { bladeIframe.contentWindow.focus(); } catch (err) {}
      });
      document.body.appendChild(bladeIframe);
      bladeIframe.style.display = 'block';
      bladeState = 'active';
      // веки дома открываются — под ними уже iframe, который сам «открывает глаза»
      setTimeout(() => document.body.classList.remove('blade-eyes-closed'), 80);
    }, 1150);
  }

  function onBladeMessage(ev) {
    const d = ev.data;
    if (!d || d.type !== 'blade-exit' || bladeState !== 'active') return;
    if (bladeIframe && ev.source !== bladeIframe.contentWindow) return;
    exitBlade(d);
  }

  // Возвращение: глаза закрыты (iframe уже затемнён) → убираем игру → глаза открываются в библиотеке
  function exitBlade(result) {
    bladeState = 'returning';
    document.body.classList.add('blade-eyes-closed');
    setTimeout(() => {
      if (bladeIframe) {
        bladeIframe.src = 'about:blank';
        bladeIframe.remove();
        bladeIframe = null;
      }
      restoreHouseAudio();
      setTimeout(() => {
        document.body.classList.remove('blade-eyes-closed');
        bladeState = null;
        showBladeResult(result || {});
        relockAfterBlade();
      }, 350);
    }, 1150);
  }

  function showBladeResult(r) {
    if (!uiSubBox || !uiSubTitle || !uiSubText) return;
    const score = (r.score || 0).toLocaleString('ru-RU');
    const text = r.reason === 'win'
      ? `Десять кругов… Я прошла их все. Лёд в сердце тает. (очки: ${score})`
      : r.reason === 'death'
        ? `Я упала на ${r.level || 1}-м круге… Открываю глаза — снова библиотека. (очки: ${score})`
        : `Хватит. Открываю глаза. Катана снова просто лежит на полу. (очки: ${score})`;
    uiSubTitle.textContent = 'ЛЕДЯНОЕ СЕРДЦЕ';
    uiSubText.textContent = `«${text}»`;
    uiSubBox.style.display = 'block';
    if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
    activeSpeechTimer = setTimeout(() => { if (uiSubBox) uiSubBox.style.display = 'none'; }, 9000);
  }

  function relockAfterBlade() {
    try { window.focus(); } catch (err) {}
    const blockerEl = document.getElementById('blocker');
    if (window.__isMobile) {
      if (bladeControls && bladeControls.lock) bladeControls.lock();
      return;
    }
    // Захват мыши без жеста пользователя браузер может не дать — тогда экран «кликните для входа»
    try {
      const p = document.body.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (err) {}
    setTimeout(() => {
      if (document.pointerLockElement !== document.body && blockerEl) blockerEl.style.display = 'flex';
    }, 400);
  }

  function isKatanaMenuActive() { return katanaMenuOpen; }
  function isBladeActive() { return bladeState !== null; }
  // пока идёт игра в игре, 3D-сцена дома полностью закрыта — main.js её не обновляет и не рисует
  function isFullscreenUI() { return bladeState === 'active' || bladeState === 'returning'; }
  function focusBlade() {
    try { if (bladeIframe) { bladeIframe.focus(); bladeIframe.contentWindow.focus(); } } catch (err) {}
  }

  // ==========================================================================
  // ГАРАНТИРОВАННАЯ РЕГИСТРАЦИЯ КОЛЛИЗИЙ
  // ==========================================================================
  function registerAllColliders() {
    window.WallBoxes = window.WallBoxes || [];

    const markerBox = new THREE.Box3(
      new THREE.Vector3(-26.0, 0, -50.0),
      new THREE.Vector3(-25.8, 8.0, -49.8)
    );
    markerBox._isLibraryMarker = true;

    const alreadyAdded = window.WallBoxes.some(b => b._isLibraryMarker);
    if (alreadyAdded) return;

    window.WallBoxes.push(markerBox);

    // 1. Северная стена с видеоэкраном (Z = -49.0)
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-26.0, 0, -50.0),
      new THREE.Vector3(41.0, roomH, -48.2)
    ));

    // 2. Западная капитальная стена (X = -25.0); с запада к ней примыкает шахта лестницы [12]
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-25.05, 0, -49.5),
      new THREE.Vector3(-24.2, roomH, -26.5)
    ));

    // 3. Восточная капитальная стена (X = +40.0)
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(39.2, 0, -49.5),
      new THREE.Vector3(41.0, roomH, -26.5)
    ));

    // 4. Южная стена западнее проема
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-25.05, 0, -27.8),
      new THREE.Vector3(-19.0, roomH, -26.2)
    ));

    // 5. Южная стена восточнее проема
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-15.0, 0, -27.8),
      new THREE.Vector3(41.0, roomH, -26.2)
    ));

    // 6. Щеки прохода в библиотеку
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-19.8, 0, -27.5),
      new THREE.Vector3(-18.4, roomH, -23.5)
    ));
    window.WallBoxes.push(new THREE.Box3(
      new THREE.Vector3(-15.6, 0, -27.5),
      new THREE.Vector3(-14.2, roomH, -23.5)
    ));

    // 7. Мебель и крупные препятствия
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(-22.6, 0, -49.2), new THREE.Vector3(-8.4, roomH, -47.8))); // Шкаф С-З
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(38.8, 0, -47.0), new THREE.Vector3(40.2, roomH, -29.0))); // Шкаф Восток
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(18.0 - 1.4, 0, -38.0 - 2.5), new THREE.Vector3(18.0 + 1.4, 2.2, -38.0 + 2.5))); // Письменный стол
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(9.0 - 2.0, 0, -29.5), new THREE.Vector3(9.0 + 2.0, 3.2, -26.5))); // Стол с зеркалом
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(-14.8, 0, -28.6), new THREE.Vector3(-7.8, 2.0, -26.4))); // Секция 10
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(19.8, 0, -28.6), new THREE.Vector3(32.2, 2.0, -26.4))); // Секция 5
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(gramophonePos.x - 0.7, 0, gramophonePos.z - 0.7), new THREE.Vector3(gramophonePos.x + 0.7, 1.8, gramophonePos.z + 0.7))); // Юность-301
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(-25.0, 0, -42.4), new THREE.Vector3(-23.4, 2.6, -40.6))); // Jukebox
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(-25.0, 0, -45.2), new THREE.Vector3(-23.4, 2.2, -43.8))); // Аркадный автомат
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(-4.0 - 0.85, 0, -37.0 - 1.4), new THREE.Vector3(-4.0 + 0.85, 2.2, -37.0 + 1.4))); // Стойка комиксов
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(thereminPos.x - 0.35, 0, thereminPos.z - 0.8), new THREE.Vector3(thereminPos.x + 0.35, 1.8, thereminPos.z + 0.8))); // Терменвокс
    window.WallBoxes.push(new THREE.Box3(new THREE.Vector3(voiceBoxPos.x - 0.42, 0, voiceBoxPos.z - 0.42), new THREE.Vector3(voiceBoxPos.x + 0.42, 1.6, voiceBoxPos.z + 0.42))); // Преобразователь голоса

    collidersRegistered = true;
  }

  // ==========================================================================
  // ГЕНЕРАЦИЯ ПРОЦЕДУРНЫХ ТЕКСТУР
  // ==========================================================================
  function createGreyStoneFloorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#22252c';
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const v = Math.floor(Math.random() * 22 - 11);
        const c = Math.max(18, Math.min(52, 34 + v));
        ctx.fillStyle = `rgb(${c - 3}, ${c}, ${c + 3})`;
        ctx.fillRect(x + 1, y + 1, 62, 62);
        for (let p = 0; p < 45; p++) {
          ctx.fillStyle = 'rgba(10, 12, 16, 0.3)';
          ctx.fillRect(x + Math.random() * 60, y + Math.random() * 60, 2, 2);
        }
        ctx.strokeStyle = '#101216';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 64, 64);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 8);
    return tex;
  }

  function createStoneWallTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 64) {
      const shift = ((y / 64) % 2) * 64;
      for (let x = -64; x < 512 + 64; x += 128) {
        const v = Math.floor(Math.random() * 18 - 9);
        ctx.fillStyle = `rgb(${28 + v}, ${32 + v}, ${38 + v})`;
        ctx.fillRect(x + shift + 2, y + 2, 124, 60);
        ctx.strokeStyle = '#0e1014';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + shift, y, 128, 64);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 3);
    return tex;
  }

  function createAntiqueBookshelfTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0f0a07';
    ctx.fillRect(0, 0, 512, 1024);

    const shelfCount = 10;
    const shelfH = 1024 / shelfCount;
    const antiqueColors = ['#280f11', '#142018', '#161924', '#342614', '#221715', '#33271e', '#121214'];

    for (let s = 0; s < shelfCount; s++) {
      const sy = s * shelfH;
      ctx.fillStyle = '#1d120d';
      ctx.fillRect(0, sy + shelfH - 14, 512, 14);

      let bx = 6;
      while (bx < 506) {
        const bw = 9 + Math.random() * 20;
        const bh = shelfH - 16 - Math.random() * 18;
        ctx.fillStyle = antiqueColors[Math.floor(Math.random() * antiqueColors.length)];
        ctx.fillRect(bx, sy + shelfH - 14 - bh, bw, bh);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(bx, sy + shelfH - 14 - bh, bw, 3);
        ctx.fillRect(bx, sy + shelfH - 17, bw, 3);

        if (Math.random() > 0.45) {
          ctx.fillStyle = 'rgba(180, 145, 55, 0.35)';
          ctx.fillRect(bx + 2, sy + shelfH - 14 - bh + 10, bw - 4, 2);
        }
        bx += bw + 1.5;
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createPictureFallbackTexture(index) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
    const hues = [0, 220, 140, 280, 30, 190, 340, 100, 45, 200, 320, 160];
    const baseH = hues[index % hues.length];
    grad.addColorStop(0, `hsl(${baseH}, 40%, 20%)`);
    grad.addColorStop(0.7, `hsl(${baseH}, 50%, 8%)`);
    grad.addColorStop(1, '#050507');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 472, 472);

    ctx.fillStyle = 'rgba(255, 235, 200, 0.85)';
    ctx.font = 'bold 38px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`PICS / ${index}.PNG`, 256, 230);

    ctx.font = '16px monospace';
    ctx.fillStyle = 'rgba(212, 175, 55, 0.7)';
    ctx.fillText('CRISTIE GALLERY', 256, 285);

    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function createComicCoverFallback(label) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 768;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#0f0507';
    ctx.fillRect(0, 0, 512, 768);

    const grad = ctx.createLinearGradient(0, 0, 512, 768);
    grad.addColorStop(0, '#78121a');
    grad.addColorStop(0.5, '#1b0c10');
    grad.addColorStop(1, '#080507');
    ctx.fillStyle = grad;
    ctx.fillRect(16, 16, 480, 736);

    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 472, 728);

    ctx.fillStyle = '#e53935';
    ctx.fillRect(30, 30, 452, 80);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CRISTIE COMICS', 256, 82);

    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(label.toUpperCase(), 256, 380);

    ctx.fillStyle = '#eeddcc';
    ctx.font = 'italic 20px serif';
    ctx.fillText('«НАЖМИТЕ [ E ] ДЛЯ ЧТЕНИЯ»', 256, 440);

    return new THREE.CanvasTexture(cv);
  }

  function createCosmosPortalTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 1024;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#010103';
    ctx.fillRect(0, 0, 512, 1024);

    const nebula = ctx.createRadialGradient(256, 512, 30, 256, 512, 380);
    nebula.addColorStop(0, 'rgba(40, 80, 140, 0.45)');
    nebula.addColorStop(0.4, 'rgba(60, 30, 90, 0.25)');
    nebula.addColorStop(0.8, 'rgba(10, 15, 30, 0.15)');
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, 512, 1024);

    for (let i = 0; i < 600; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 1024;
      const r = Math.random() * 1.8 + 0.4;
      const a = Math.random() * 0.8 + 0.2;
      ctx.fillStyle = `rgba(${Math.floor(200 + Math.random() * 55)}, ${Math.floor(220 + Math.random() * 35)}, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createCrackedMirrorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#141c26';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#e6f0fa';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(256, 256); ctx.lineTo(80, 40);
    ctx.moveTo(256, 256); ctx.lineTo(440, 90);
    ctx.moveTo(256, 256); ctx.lineTo(410, 430);
    ctx.moveTo(256, 256); ctx.lineTo(110, 460);
    ctx.moveTo(256, 256); ctx.lineTo(256, 20);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 40, 256 + Math.sin(a) * 40);
      ctx.lineTo(256 + Math.cos(a) * (120 + Math.random() * 100), 256 + Math.sin(a) * (120 + Math.random() * 100));
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function createManuscriptPageTexture(isLetter = false) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 360;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = isLetter ? '#e6dac2' : '#ebdcc0';
    ctx.fillRect(0, 0, 256, 360);

    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = 'rgba(140, 110, 70, 0.08)';
      ctx.fillRect(Math.random() * 256, Math.random() * 360, 3, 3);
    }

    ctx.fillStyle = 'rgba(35, 25, 18, 0.65)';
    for (let y = 35; y < 330; y += 14) {
      const lineLen = 170 + Math.random() * 50;
      ctx.fillRect(25, y, lineLen, 1.8);
      if (Math.random() > 0.6) ctx.fillRect(25 + Math.random() * 100, y - 3, 6, 4);
    }

    if (isLetter) {
      ctx.fillStyle = '#8b1219';
      ctx.beginPath();
      ctx.arc(128, 305, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    return new THREE.CanvasTexture(cv);
  }

  function createBrokenPlateTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    ctx.fillStyle = '#eae7e1';
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#221a14';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 16); ctx.lineTo(145, 90); ctx.lineTo(105, 150); ctx.lineTo(155, 200); ctx.lineTo(128, 240);
    ctx.stroke();
    return new THREE.CanvasTexture(cv);
  }

  function createVinylTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#0a0a0c';
    ctx.beginPath();
    ctx.arc(256, 256, 250, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1.2;
    for (let r = 85; r < 240; r += 5) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#c92027';
    ctx.beginPath();
    ctx.arc(256, 256, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('МЕЛОДИЯ', 256, 230);
    ctx.font = '11px sans-serif';
    ctx.fillText('33 ОБОРОТА', 256, 250);
    ctx.fillText('ГОСТ 5289-73', 256, 275);

    ctx.fillStyle = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(256, 256, 12, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createYunostDeckTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#18191c';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#101114';
    ctx.beginPath();
    ctx.arc(210, 256, 175, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d3038';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#22252a';
    ctx.fillRect(400, 40, 95, 432);

    ctx.fillStyle = '#0f1013';
    for (let y = 60; y < 220; y += 10) ctx.fillRect(415, y, 65, 4);

    ctx.fillStyle = '#e0e0e0';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('ГРОМК.', 420, 270);
    ctx.fillText('ТЕМБР', 420, 360);

    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath();
    ctx.arc(448, 305, 18, 0, Math.PI * 2);
    ctx.arc(448, 395, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d4af37';
    ctx.font = 'italic bold 15px serif';
    ctx.fillText('Юность-301', 120, 50);

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createYunostLidTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#80402a';
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#6e3522';
    ctx.fillRect(35, 35, 442, 442);
    ctx.strokeStyle = '#dfd3be';
    ctx.lineWidth = 6;
    ctx.strokeRect(35, 35, 442, 442);

    ctx.fillStyle = '#2b130b';
    for (let c = 0; c < 7; c++) {
      const x = 145 + c * 34;
      for (let r = 0; r < 24; r++) ctx.fillRect(x, 120 + r * 11, 14, 5);
    }

    ctx.fillStyle = '#f0d278';
    ctx.font = 'italic bold 26px serif';
    ctx.textAlign = 'center';
    ctx.fillText('Юность-301', 256, 90);

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createJukeboxWoodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#3e1d0f');
    grad.addColorStop(0.3, '#5c2d16');
    grad.addColorStop(0.5, '#6a361c');
    grad.addColorStop(0.8, '#4f2411');
    grad.addColorStop(1, '#34160a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < 512; y += 4) {
      ctx.fillRect(0, y + (Math.sin(y * 0.05) * 3), 512, 1.5);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    return tex;
  }

  function createJukeboxShieldGrilleTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const bgGrad = ctx.createRadialGradient(256, 256, 30, 256, 256, 280);
    bgGrad.addColorStop(0, '#d1944a');
    bgGrad.addColorStop(0.65, '#874f1c');
    bgGrad.addColorStop(1, '#2c1404');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 230, 150, 0.45)';
    ctx.lineWidth = 3.5;
    const step = 48;
    for (let i = -512; i <= 1024; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 512, 0); ctx.lineTo(i, 512);
      ctx.stroke();
    }

    const starY = 410;
    ctx.fillStyle = '#b31822';
    ctx.beginPath();
    ctx.arc(256, starY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e8edf5';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? 36 : 14;
      const sx = 256 + Math.cos(angle) * r;
      const sy = starY + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function createJukeboxArchGraphicTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 360;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 360, 0, 0);
    grad.addColorStop(0, '#5a1219');
    grad.addColorStop(0.5, '#7f1d28');
    grad.addColorStop(1, '#0e0b16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 360);

    for (let i = 0; i < 24; i++) {
      const px = 90 + i * 14;
      ctx.fillStyle = '#08080a';
      ctx.fillRect(px, 120, 7, 180);
      ctx.fillStyle = i % 2 === 0 ? '#d4af37' : '#e53935';
      ctx.fillRect(px + 1, 170, 5, 25);
    }

    ctx.fillStyle = '#222';
    ctx.fillRect(130, 305, 252, 36);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 3;
    ctx.strokeRect(130, 305, 252, 36);

    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SOUND LEISURE', 256, 330);

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createJukeboxTitleStripsTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#26140b';
    ctx.fillRect(0, 0, 512, 256);

    for (let c = 0; c < 2; c++) {
      for (let r = 0; r < 4; r++) {
        const x = 24 + c * 244;
        const y = 20 + r * 56;
        ctx.fillStyle = '#fffdf2';
        ctx.fillRect(x, y, 220, 48);

        ctx.strokeStyle = '#c91624';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 220, 48);

        ctx.fillStyle = '#9c1c24';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`B-${c * 4 + r + 1} - PLAY ME`, x + 10, y + 20);

        ctx.fillStyle = '#333';
        ctx.font = '10px monospace';
        ctx.fillText('CRISTIE MASTER AUDIO', x + 10, y + 38);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createArcadeScreenTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#d82828';
    ctx.fillRect(20, 210, 216, 12);
    ctx.fillRect(20, 160, 216, 12);
    ctx.fillRect(20, 110, 216, 12);
    ctx.fillRect(20, 60, 140, 12);

    ctx.fillStyle = '#28c0d8';
    for (let y = 172; y < 210; y += 8) ctx.fillRect(180, y, 16, 3);
    for (let y = 122; y < 160; y += 8) ctx.fillRect(60, y, 16, 3);
    for (let y = 72; y < 110; y += 8) ctx.fillRect(130, y, 16, 3);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('CRISTIE: В АД', 25, 25);
    ctx.fillStyle = '#f0a000';
    ctx.fillText('INSERT COIN', 140, 25);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, 185, 20, 24);

    return new THREE.CanvasTexture(cv);
  }

  function createMarqueeTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#160406';
    ctx.fillRect(0, 0, 256, 64);

    ctx.strokeStyle = '#ff3344';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 56);

    ctx.fillStyle = '#ff2b38';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('В АД И БЕЗ МЕНЯ', 128, 36);

    ctx.fillStyle = '#ffeedd';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('★ ARCADE EDITION ★', 128, 52);

    return new THREE.CanvasTexture(cv);
  }

  function createChestWoodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#2d180c');
    grad.addColorStop(0.35, '#4a2916');
    grad.addColorStop(0.65, '#3b1f11');
    grad.addColorStop(1, '#241209');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y + Math.sin(y * 0.08) * 3, 512, 2.2);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  function createCommodeFacadeTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#8f4f22';
    ctx.fillRect(0, 0, 512, 512);

    const grad = ctx.createRadialGradient(256, 256, 80, 256, 256, 320);
    grad.addColorStop(0, '#b86d34');
    grad.addColorStop(0.7, '#8f4f22');
    grad.addColorStop(1, '#4e250e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const topW = 230, topH = 88;
    for (let c = 0; c < 2; c++) {
      const tx = 18 + c * 246, ty = 20;
      ctx.fillStyle = '#a65d29';
      ctx.fillRect(tx, ty, topW, topH);
      ctx.strokeStyle = '#3e1a0a';
      ctx.lineWidth = 4;
      ctx.strokeRect(tx, ty, topW, topH);
      ctx.strokeRect(tx + 22, ty + 20, topW - 44, topH - 40);

      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(tx + topW / 2, ty + 18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(tx + topW / 2 - 2, ty + 18, 4, 8);
    }

    const botH = 92;
    for (let r = 0; r < 3; r++) {
      const by = 132 + r * 118;
      ctx.fillStyle = r % 2 === 0 ? '#ad652e' : '#9c5625';
      ctx.fillRect(18, by, 476, botH);
      ctx.strokeStyle = '#3e1a0a';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, by, 476, botH);

      ctx.strokeStyle = '#5c2810';
      ctx.lineWidth = 5;
      ctx.strokeRect(40, by + 18, 432, botH - 36);

      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(256, by + 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(254, by + 16, 4, 9);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.generateMipmaps = true;
    return tex;
  }

  // ==========================================================================
  // ПОМОЩНИКИ ДЕТАЛИЗАЦИИ
  // ==========================================================================
  // Склейка статичных деталей группы в один меш на материал: детализация растёт,
  // а число draw call почти не меняется (в сцене их и так ~1000).
  function mergeStaticGroup(group) {
    if (window.DetailUtils) window.DetailUtils.track(group);
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map();
    const victims = [];
    group.traverse((obj) => {
      if (!obj.isMesh || obj.userData.keep || Array.isArray(obj.material)) return;
      let p = obj.parent;
      while (p && p !== group) { if (p.userData.keep) return; p = p.parent; }
      if (!obj.geometry.attributes.normal) return;
      const geo = obj.geometry.clone();
      if (!geo.attributes.uv) {
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      }
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld));
      if (!buckets.has(obj.material)) buckets.set(obj.material, { geos: [], cast: false });
      const b = buckets.get(obj.material);
      b.geos.push(geo);
      b.cast = b.cast || obj.castShadow;
      victims.push(obj);
    });
    victims.forEach((m) => m.parent.remove(m));
    buckets.forEach((b, mat) => {
      // Склейка с сохранением индексов: вершин в 3–4 раза меньше, чем у неиндексированной геометрии
      let count = 0, icount = 0;
      b.geos.forEach((g) => { count += g.attributes.position.count; icount += g.index ? g.index.count : g.attributes.position.count; });
      const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
      const idx = count > 65535 ? new Uint32Array(icount) : new Uint16Array(icount);
      let o = 0, io = 0;
      b.geos.forEach((g) => {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3);
        nrm.set(g.attributes.normal.array, o * 3);
        uvs.set(g.attributes.uv.array, o * 2);
        if (g.index) {
          const ia = g.index.array;
          for (let k = 0; k < ia.length; k++) idx[io + k] = ia[k] + o;
          io += ia.length;
        } else {
          for (let k = 0; k < n; k++) idx[io + k] = k + o;
          io += n;
        }
        o += n;
        g.dispose();
      });
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      merged.setIndex(new THREE.BufferAttribute(idx, 1));
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.userData.merged = true;
      mesh.matrixAutoUpdate = false;   // статичная склейка: локальная матрица не меняется
      mesh.updateMatrix();
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
    return group;
  }

  // Точёная деталь (ножка, балясина, подсвечник) по профилю [радиус, высота]
  function lathe(profile, mat, segments = 14) {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.Mesh(new THREE.LatheGeometry(pts, segments), mat);
  }

  function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  const detailMats = {};
  function dmat(key, params) {
    if (!detailMats[key]) detailMats[key] = new THREE.MeshStandardMaterial(params);
    return detailMats[key];
  }

  // Свеча с огоньком (без источника света — свет уже есть в сцене)
  function addCandle(parent, x, y, z, h = 0.16, r = 0.018) {
    const wax = dmat('wax', { color: 0xf1e6cc, roughness: 0.6 });
    const candle = addCyl(parent, r, r * 1.05, h, wax, x, y + h / 2, z, 0, 0, 0, 10);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      addCyl(parent, r * 0.22, r * 0.3, h * 0.35, wax, x + Math.cos(a) * r, y + h * 0.75, z + Math.sin(a) * r, 0, 0, 0, 6);
    }
    addCyl(parent, 0.0015, 0.0015, 0.012, dmat('wick', { color: 0x111111 }), x, y + h + 0.006, z, 0, 0, 0, 4);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc35a, toneMapped: false, transparent: true, opacity: 0.92 }));
    flame.scale.set(1, 2.2, 1);
    flame.position.set(x, y + h + 0.022, z);
    flame.userData.keep = true;
    parent.add(flame);
    candleFlames.push(flame);
    return candle;
  }

  // Подсвечник-канделябр на несколько свечей
  function addCandelabra(parent, x, y, z, arms = 2, scale = 1.0) {
    const g = new THREE.Group();
    const brass = dmat('candelabraBrass', { color: 0xc49b45, metalness: 0.85, roughness: 0.25 });
    const stem = lathe([[0, 0], [0.07, 0], [0.075, 0.015], [0.04, 0.03], [0.02, 0.05], [0.015, 0.16], [0.03, 0.18],
      [0.012, 0.2], [0.012, 0.3], [0.028, 0.32], [0.012, 0.34], [0, 0.345]], brass);
    g.add(stem);
    if (arms <= 1) {
      addCyl(g, 0.026, 0.02, 0.02, brass, 0, 0.355, 0);
      addCandle(g, 0, 0.365, 0);
    } else {
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2;
        const ax = Math.cos(a) * 0.12, az = Math.sin(a) * 0.12;
        const arm = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.007, 6, 12, Math.PI), brass);
        arm.position.set(ax / 2, 0.29, az / 2);
        arm.rotation.set(0, -a, Math.PI);
        g.add(arm);
        addCyl(g, 0.024, 0.016, 0.03, brass, ax, 0.3, az);
        addCandle(g, ax, 0.315, az, 0.14);
      }
      addCyl(g, 0.024, 0.016, 0.03, brass, 0, 0.35, 0);
      addCandle(g, 0, 0.365, 0, 0.17);
    }
    g.scale.setScalar(scale);
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  // ==========================================================================
  // ЧЁРНЫЙ ТЕРМЕНВОКС (как Moog Etherwave): корпус на стойке-треноге, справа вертикальная
  // антенна высоты тона, слева горизонтальная петля громкости; антенны призрачно светятся
  // ==========================================================================
  function createTheremin(scene) {
    const g = new THREE.Group();
    const lacquer = dmat('thereminLacquer', { color: 0x0b0b0e, roughness: 0.22, metalness: 0.35 });
    const matte = dmat('thereminMatte', { color: 0x141418, roughness: 0.8 });
    const blackChrome = dmat('thereminChrome', { color: 0x2a2a30, roughness: 0.18, metalness: 0.95 });
    const knobMat = dmat('thereminKnob', { color: 0x050505, roughness: 0.4, metalness: 0.2 });
    const topY = 1.0;

    // Корпус: ящик со скошенной лицевой панелью и ручками
    addBox(g, 0.78, 0.17, 0.3, lacquer, 0, topY, 0);
    addBox(g, 0.8, 0.02, 0.32, matte, 0, topY - 0.095, 0);
    addBox(g, 0.74, 0.09, 0.012, matte, 0, topY + 0.02, 0.152, -0.35);
    for (let k = 0; k < 4; k++) {
      addCyl(g, 0.016, 0.018, 0.024, knobMat, -0.24 + k * 0.16, topY + 0.03, 0.17, Math.PI / 2 - 0.35, 0, 0, 14);
      addBox(g, 0.003, 0.012, 0.003, blackChrome, -0.24 + k * 0.16, topY + 0.045, 0.178, -0.35);
    }
    addBox(g, 0.1, 0.012, 0.004, blackChrome, 0.3, topY + 0.087, 0.0);   // шильдик
    // Стойка: труба, втулка и три ноги
    addCyl(g, 0.018, 0.018, topY - 0.15, matte, 0, (topY - 0.15) / 2 + 0.12, 0, 0, 0, 0, 10);
    addCyl(g, 0.04, 0.04, 0.05, blackChrome, 0, topY - 0.13, 0, 0, 0, 0, 12);
    addCyl(g, 0.03, 0.03, 0.06, blackChrome, 0, 0.2, 0, 0, 0, 0, 10);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3 + Math.PI / 6;
      const leg = addCyl(g, 0.012, 0.012, 0.42, matte, Math.cos(a) * 0.17, 0.1, Math.sin(a) * 0.17, 0, 0, 0, 8);
      leg.rotation.set(-Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95);
      addCyl(g, 0.02, 0.02, 0.02, knobMat, Math.cos(a) * 0.34, 0.01, Math.sin(a) * 0.34, 0, 0, 0, 8);
    }
    // Антенна высоты тона (справа, вертикальная)
    addCyl(g, 0.03, 0.035, 0.05, blackChrome, 0.36, topY + 0.11, 0, 0, 0, 0, 12);
    addCyl(g, 0.007, 0.009, 0.62, blackChrome, 0.36, topY + 0.44, 0, 0, 0, 0, 10);
    addCyl(g, 0.012, 0.012, 0.02, blackChrome, 0.36, topY + 0.755, 0, 0, 0, 0, 10);
    // Петля громкости (слева, горизонтальная)
    addCyl(g, 0.008, 0.008, 0.12, blackChrome, -0.45, topY, 0, 0, 0, Math.PI / 2, 8);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.007, 8, 32, Math.PI * 1.7), blackChrome);
    loop.rotation.set(Math.PI / 2, 0, Math.PI * 0.15);
    loop.position.set(-0.62, topY, 0);
    g.add(loop);

    // Призрачное свечение антенн (анимируется в update)
    const glowA = new THREE.MeshBasicMaterial({ color: 0x9a7bff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false });
    const glowB = glowA.clone();
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.66, 12, 1, true), glowA);
    aura.position.set(0.36, topY + 0.44, 0);
    aura.userData.keep = true;
    g.add(aura);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 32), glowB);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(-0.62, topY, 0);
    halo.userData.keep = true;
    g.add(halo);
    thereminGlowMats = [glowA, glowB];

    mergeStaticGroup(g);
    g.position.set(thereminPos.x, 0.05, thereminPos.z);
    g.rotation.y = -Math.PI / 2;      // лицом к залу (на запад)
    scene.add(g);

    thereminLight = new THREE.PointLight(0x8a6aff, 0, 3.5, 2);
    thereminLight.position.set(thereminPos.x - 0.3, topY + 0.5, thereminPos.z);
    scene.add(thereminLight);

    thereminAudio = new Audio('ter.mp3');
    thereminAudio.preload = 'auto';
    thereminAudio.volume = 0;
  }

  function playTheremin() {
    if (!thereminAudio) return;
    thereminAudio.currentTime = 0;
    const pr = thereminAudio.play();
    if (pr && pr.catch) pr.catch(() => {});
  }

  // ==========================================================================
  // ПРЕОБРАЗОВАТЕЛЬ ГОЛОСА: чёрный куб на ножках-штативе — динамик, щель-индикатор, лампочка
  // ==========================================================================
  function createVoiceBox(scene) {
    const g = new THREE.Group();
    const black = dmat('vboxBlack', { color: 0x08080a, roughness: 0.45, metalness: 0.25 });
    const matte = dmat('vboxMatte', { color: 0x121215, roughness: 0.85 });
    const chrome = dmat('vboxChrome', { color: 0x3a3a40, roughness: 0.2, metalness: 0.95 });
    const grill = dmat('vboxGrill', { color: 0x1a1a1e, roughness: 0.6, metalness: 0.6 });
    const s = 0.5, cy = 1.0;

    addBox(g, s, s, s, black, 0, cy, 0);
    // Рёбра-накладки по углам куба
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => addBox(g, 0.03, s + 0.02, 0.03, chrome, sx * s / 2, cy, sz * s / 2)));
    // Динамик-решётка на лицевой стороне
    addCyl(g, 0.15, 0.15, 0.012, grill, 0, cy + 0.02, s / 2 + 0.004, Math.PI / 2, 0, 0, 28);
    for (let r = 1; r <= 4; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.034, 0.004, 6, 28), chrome);
      ring.position.set(0, cy + 0.02, s / 2 + 0.012);
      g.add(ring);
    }
    // Ручки и антенна-усик сверху
    [-0.15, 0.15].forEach((x) => addCyl(g, 0.022, 0.024, 0.03, matte, x, cy - 0.19, s / 2 + 0.015, Math.PI / 2, 0, 0, 12));
    addCyl(g, 0.006, 0.006, 0.28, chrome, 0.17, cy + s / 2 + 0.14, -0.15, 0, 0, 0.25, 6);
    // Штатив: площадка, центральная труба и три раздвинутые ноги
    addCyl(g, 0.09, 0.07, 0.05, matte, 0, cy - s / 2 - 0.025, 0, 0, 0, 0, 12);
    addCyl(g, 0.02, 0.02, 0.35, chrome, 0, cy - s / 2 - 0.22, 0, 0, 0, 0, 8);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3;
      const leg = addCyl(g, 0.014, 0.01, 0.82, matte, Math.cos(a) * 0.2, 0.37, Math.sin(a) * 0.2, 0, 0, 0, 8);
      leg.rotation.set(-Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
      addCyl(g, 0.02, 0.016, 0.03, chrome, Math.cos(a) * 0.39, 0.015, Math.sin(a) * 0.39, 0, 0, 0, 8);
    }

    // Светящаяся щель-индикатор и лампочка (анимируются в update)
    voiceSlotMat = new THREE.MeshBasicMaterial({ color: 0x2a6a3a, toneMapped: false });
    const slot = addBox(g, 0.3, 0.02, 0.006, voiceSlotMat, 0, cy + 0.19, s / 2 + 0.004);
    slot.userData.keep = true;
    voiceLedMat = new THREE.MeshBasicMaterial({ color: 0x400808, toneMapped: false });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), voiceLedMat);
    led.position.set(0.19, cy - 0.19, s / 2 + 0.01);
    led.userData.keep = true;
    g.add(led);

    mergeStaticGroup(g);
    g.position.set(voiceBoxPos.x, 0.05, voiceBoxPos.z);
    g.rotation.y = -Math.PI / 2;      // динамиком к залу
    scene.add(g);
  }

  // ==========================================================================
  // КАТАНА НА ПОЛУ (изогнутый клинок с хамоном, цуба с прорезями, оплётка ромбами, сая с шнуром)
  // ==========================================================================
  function createFloorKatana(scene) {
    const katanaGroup = new THREE.Group();

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.55, roughness: 0.22 });
    const hamonMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, metalness: 0.7, roughness: 0.32 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.3 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2620, metalness: 0.8, roughness: 0.45 });
    const sayaMat = new THREE.MeshStandardMaterial({ color: 0x5a0c12, roughness: 0.18, metalness: 0.25 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x0e0c0b, roughness: 0.3 });
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x1f2a5c, roughness: 0.8 });

    // Оплётка рукояти: чёрный шнур ромбами поверх белой кожи ската
    const wrapCv = document.createElement('canvas');
    wrapCv.width = 64; wrapCv.height = 256;
    const wctx = wrapCv.getContext('2d');
    wctx.fillStyle = '#efeadf';
    wctx.fillRect(0, 0, 64, 256);
    wctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 300; i++) wctx.fillRect(Math.random() * 64, Math.random() * 256, 2, 2);
    wctx.fillStyle = '#131418';
    for (let y = 0; y < 256; y += 32) {
      wctx.beginPath();
      wctx.moveTo(0, y); wctx.lineTo(32, y + 12); wctx.lineTo(64, y); wctx.lineTo(64, y + 20);
      wctx.lineTo(32, y + 32); wctx.lineTo(0, y + 20); wctx.closePath();
      wctx.fill();
    }
    const tsukaMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(wrapCv), roughness: 0.75 });

    // Клинок: изогнутый профиль (сори), остриё кissaki — экструзия формы
    const L = 0.72;
    const blade = new THREE.Shape();
    blade.moveTo(0, 0);
    blade.quadraticCurveTo(L * 0.5, 0.012, L - 0.05, 0.03);   // обух
    blade.quadraticCurveTo(L, 0.035, L + 0.01, 0.02);        // кissaki
    blade.quadraticCurveTo(L - 0.02, -0.01, L - 0.07, -0.0); // режущая кромка у острия
    blade.quadraticCurveTo(L * 0.5, -0.018, 0, -0.03);
    blade.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
    const bladeMesh = new THREE.Mesh(bladeGeo, steelMat);
    bladeMesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    bladeMesh.position.set(0, 0.045, 0.0);
    bladeMesh.castShadow = true;
    katanaGroup.add(bladeMesh);
    // Линия закалки (хамон) вдоль кромки
    const hamon = new THREE.Shape();
    hamon.moveTo(0, -0.03);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      hamon.lineTo(L * t - 0.05 * t, -0.03 + 0.012 * t + (i % 2 ? 0.006 : 0));
    }
    hamon.lineTo(L - 0.07, -0.0);
    hamon.quadraticCurveTo(L * 0.5, -0.018, 0, -0.03);
    const hamonMesh = new THREE.Mesh(new THREE.ShapeGeometry(hamon), hamonMat);
    hamonMesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    hamonMesh.position.set(0, 0.0535, 0.0);
    katanaGroup.add(hamonMesh);

    // Хабаки, сэппа, цуба с прорезями, сэппа
    addBox(katanaGroup, 0.03, 0.022, 0.05, brassMat, 0, 0.045, 0.02);
    addCyl(katanaGroup, 0.03, 0.03, 0.004, brassMat, 0, 0.045, 0.047, Math.PI / 2);
    const tsubaShape = new THREE.Shape();
    tsubaShape.absarc(0, 0, 0.042, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absellipse(0, 0, 0.006, 0.015, 0, Math.PI * 2, true); tsubaShape.holes.push(hole);
    const h1 = new THREE.Path(); h1.absellipse(0.024, 0, 0.007, 0.012, 0, Math.PI * 2, true); tsubaShape.holes.push(h1);
    const h2 = new THREE.Path(); h2.absellipse(-0.024, 0, 0.005, 0.01, 0, Math.PI * 2, true); tsubaShape.holes.push(h2);
    const tsuba = new THREE.Mesh(new THREE.ExtrudeGeometry(tsubaShape, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 24 }), ironMat);
    tsuba.position.set(0, 0.045, 0.05);
    tsuba.rotation.z = Math.PI / 2;
    katanaGroup.add(tsuba);
    addCyl(katanaGroup, 0.031, 0.031, 0.004, brassMat, 0, 0.045, 0.062, Math.PI / 2);
    // Фути, цука, менуки, касира
    addCyl(katanaGroup, 0.019, 0.019, 0.02, brassMat, 0, 0.045, 0.074, Math.PI / 2, 0, 0, 14);
    const tsuka = addCyl(katanaGroup, 0.017, 0.018, 0.25, tsukaMat, 0, 0.045, 0.207, Math.PI / 2, 0, 0, 14);
    tsuka.scale.set(1, 1, 1.25);
    [[0.15, 1], [0.23, -1]].forEach(([z, s]) => addBox(katanaGroup, 0.01, 0.006, 0.03, brassMat, s * 0.008, 0.065, z));
    addCyl(katanaGroup, 0.019, 0.017, 0.022, hornMat, 0, 0.045, 0.343, Math.PI / 2, 0, 0, 14);

    // Ножны (сая): лакированные, со шнуром сагэо, курикатой и кодзири
    const saya = addCyl(katanaGroup, 0.016, 0.017, 0.74, sayaMat, 0.11, 0.035, -0.32, Math.PI / 2, 0, 0, 12);
    saya.scale.set(1, 1, 1.5);
    saya.rotation.y = 0.07;
    addCyl(katanaGroup, 0.018, 0.018, 0.022, hornMat, 0.11 + 0.005, 0.035, 0.05, Math.PI / 2, 0.07);
    addCyl(katanaGroup, 0.017, 0.012, 0.04, hornMat, 0.11 - 0.05, 0.035, -0.7, Math.PI / 2, 0.07);
    addBox(katanaGroup, 0.012, 0.02, 0.02, hornMat, 0.11 + 0.02, 0.05, -0.05);
    for (let i = 0; i < 6; i++) {
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 5, 10), cordMat);
      knot.position.set(0.11 + 0.012 * i, 0.04, -0.06 - i * 0.02);
      knot.rotation.y = Math.PI / 2;
      katanaGroup.add(knot);
    }
    const cord = addCyl(katanaGroup, 0.004, 0.004, 0.4, cordMat, 0.2, 0.01, -0.25, Math.PI / 2, 0.5);
    cord.castShadow = false;

    mergeStaticGroup(katanaGroup);
    katanaGroup.position.set(1.5, 0.06, -34.0);
    katanaGroup.rotation.y = 0.75;
    scene.add(katanaGroup);
  }

  // ==========================================================================
  // ОРАНЖЕВЫЙ LES PAUL НА ПОЛУ
  // ==========================================================================
  function createFloorElectricGuitar(scene) {
    const g = new THREE.Group();

    // Контур корпуса с одним вырезом (координаты в метрах; Y — вдоль гитары, 0 — нижний край корпуса)
    function bodyShape(s = 1) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(0.12 * s, 0, 0.168 * s, 0.05, 0.168 * s, 0.13);
      sh.bezierCurveTo(0.168 * s, 0.2, 0.122 * s, 0.215, 0.12 * s, 0.26);
      sh.bezierCurveTo(0.118 * s, 0.3, 0.135 * s, 0.33, 0.128 * s, 0.37);
      sh.bezierCurveTo(0.122 * s, 0.41, 0.1 * s, 0.435, 0.085 * s, 0.43);   // рожок
      sh.bezierCurveTo(0.065 * s, 0.425, 0.05 * s, 0.39, 0.045 * s, 0.37);  // вырез
      sh.bezierCurveTo(0.04 * s, 0.4, 0.034 * s, 0.43, 0.028 * s, 0.445);
      sh.lineTo(-0.028 * s, 0.445);
      sh.bezierCurveTo(-0.06 * s, 0.455, -0.095 * s, 0.452, -0.112 * s, 0.43);
      sh.bezierCurveTo(-0.135 * s, 0.4, -0.136 * s, 0.35, -0.13 * s, 0.32);
      sh.bezierCurveTo(-0.124 * s, 0.29, -0.12 * s, 0.275, -0.12 * s, 0.26);
      sh.bezierCurveTo(-0.122 * s, 0.215, -0.168 * s, 0.2, -0.168 * s, 0.13);
      sh.bezierCurveTo(-0.168 * s, 0.05, -0.12 * s, 0, 0, 0);
      return sh;
    }

    // Санбёрст: оранжевый центр, янтарно-коричневый край, лёгкий «огненный клён»
    const burstCv = document.createElement('canvas');
    burstCv.width = 256; burstCv.height = 320;
    const bctx = burstCv.getContext('2d');
    const rg = bctx.createRadialGradient(128, 190, 20, 128, 175, 190);
    rg.addColorStop(0, '#ffad3b');
    rg.addColorStop(0.45, '#f07a12');
    rg.addColorStop(0.78, '#c4500a');
    rg.addColorStop(1, '#5a2205');
    bctx.fillStyle = rg;
    bctx.fillRect(0, 0, 256, 320);
    for (let y = 0; y < 320; y += 3) {
      bctx.fillStyle = `rgba(255, 220, 160, ${0.05 + 0.06 * Math.abs(Math.sin(y * 0.21))})`;
      bctx.fillRect(0, y, 256, 1.5);
    }
    const burstTex = new THREE.CanvasTexture(burstCv);
    // UV экструзии = координаты контура в метрах → растягиваем на весь корпус
    burstTex.repeat.set(1 / 0.34, 1 / 0.46);
    burstTex.offset.set(0.5, 0);

    const topMat = new THREE.MeshStandardMaterial({ map: burstTex, roughness: 0.16, metalness: 0.08 });
    const mahoganyMat = new THREE.MeshStandardMaterial({ color: 0x4a1d0c, roughness: 0.3, metalness: 0.05 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2e8cf, roughness: 0.35 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xedf2f7, metalness: 0.95, roughness: 0.15 });
    const nickelMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.9, roughness: 0.25 });
    const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.65 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.25 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xd98a28, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.95 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.25 });
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.2, metalness: 0.2 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf5efdc, roughness: 0.4 });
    const stringMat = new THREE.MeshStandardMaterial({ color: 0xd9d9d9, metalness: 0.9, roughness: 0.3 });

    // Корпус: красное дерево снизу + кремовая окантовка + выпуклая кленовая дека
    const back = new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape(), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 }), mahoganyMat);
    const binding = new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape(1.012), { depth: 0.004, bevelEnabled: false, curveSegments: 20 }), creamMat);
    binding.position.z = 0.044;
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape(0.985), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 4, curveSegments: 20 }), topMat);
    top.position.z = 0.046;
    const body = new THREE.Group();
    body.add(back, binding, top);
    body.rotation.x = -Math.PI / 2;   // контур в XY → лёжа: Y контура уходит в -Z, толщина вверх
    body.position.y = 0.004;
    back.castShadow = true;
    g.add(body);

    // Всё дальнейшее — в координатах «вдоль гитары»: z = -Y контура, высота над декой ~0.062
    const TOP = 0.066;
    const P = (x, yAlong) => [x, -yAlong];

    // Звукосниматели: кремовые рамки + хромированные крышки с полюсами
    [[0.165, 0.009], [0.305, 0.006]].forEach(([yy, ringH]) => {
      const [x, z] = P(0, yy);
      addBox(g, 0.086, ringH, 0.05, creamMat, x, TOP + ringH / 2 - 0.002, z);
      addBox(g, 0.07, 0.014, 0.038, chromeMat, x, TOP + ringH + 0.004, z);
      for (let i = 0; i < 6; i++) {
        addCyl(g, 0.0028, 0.0028, 0.003, goldMat, -0.026 + i * 0.0104, TOP + ringH + 0.012, z - 0.009, 0, 0, 0, 6);
        addCyl(g, 0.0024, 0.0024, 0.003, nickelMat, -0.026 + i * 0.0104, TOP + ringH + 0.012, z + 0.009, 0, 0, 0, 6);
      }
    });

    // Приподнятая кремовая накладка у выреза
    const pg = new THREE.Shape();
    pg.moveTo(0.03, 0.42);
    pg.bezierCurveTo(0.075, 0.42, 0.1, 0.36, 0.1, 0.3);
    pg.bezierCurveTo(0.1, 0.25, 0.085, 0.22, 0.06, 0.22);
    pg.lineTo(0.045, 0.22);
    pg.lineTo(0.045, 0.335);
    pg.lineTo(0.03, 0.34);
    pg.closePath();
    const pgMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(pg, { depth: 0.002, bevelEnabled: false }), creamMat);
    pgMesh.rotation.x = -Math.PI / 2;
    pgMesh.position.y = TOP + 0.009;
    g.add(pgMesh);

    // Бридж tune-o-matic с сёдлами и стоп-бар
    {
      const [x, z] = P(0, 0.12);
      addBox(g, 0.082, 0.009, 0.011, chromeMat, x, TOP + 0.012, z);
      for (let i = 0; i < 6; i++) addBox(g, 0.008, 0.005, 0.009, nickelMat, -0.026 + i * 0.0104, TOP + 0.019, z + (i - 2.5) * 0.0008);
      [-0.042, 0.042].forEach((px) => {
        addCyl(g, 0.0045, 0.0045, 0.01, chromeMat, px, TOP + 0.006, z, 0, 0, 0, 10);
        addCyl(g, 0.007, 0.007, 0.0025, nickelMat, px, TOP + 0.004, z, 0, 0, 0, 12);
      });
      const [, zt] = P(0, 0.078);
      const stop = addCyl(g, 0.006, 0.006, 0.084, chromeMat, 0, TOP + 0.011, zt, 0, 0, Math.PI / 2, 12);
      stop.scale.set(1, 1, 1.3);
      [-0.041, 0.041].forEach((px) => addCyl(g, 0.0042, 0.0042, 0.012, chromeMat, px, TOP + 0.006, zt, 0, 0, 0, 10));
    }

    // 4 янтарные ручки «top hat» с золотыми юбками и переключатель
    [[0.07, 0.115], [0.115, 0.09], [0.06, 0.06], [0.105, 0.04]].forEach(([kx, ky]) => {
      const [x, z] = P(kx, ky);
      addCyl(g, 0.0125, 0.0135, 0.004, goldMat, x, TOP + 0.003, z, 0, 0, 0, 16);
      addCyl(g, 0.0095, 0.0108, 0.016, amberMat, x, TOP + 0.013, z, 0, 0, 0, 16);
      addCyl(g, 0.0105, 0.0105, 0.002, amberMat, x, TOP + 0.022, z, 0, 0, 0, 16);
    });
    {
      const [x, z] = P(-0.095, 0.4);
      addCyl(g, 0.014, 0.014, 0.0015, creamMat, x, TOP + 0.002, z, 0, 0, 0, 16);
      addCyl(g, 0.004, 0.004, 0.006, chromeMat, x, TOP + 0.005, z, 0, 0, 0, 8);
      addCyl(g, 0.0012, 0.0012, 0.026, chromeMat, x + 0.004, TOP + 0.017, z, 0, 0, -0.3, 6);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), creamMat);
      tip.scale.set(1, 1.4, 1);
      tip.position.set(x + 0.008, TOP + 0.03, z);
      g.add(tip);
    }
    // Гнездо на боковине и пуговицы ремня
    {
      const [x, z] = P(0.152, 0.075);
      addCyl(g, 0.012, 0.012, 0.004, creamMat, x + 0.016, 0.028, z, 0, 0, Math.PI / 2, 14);
      addCyl(g, 0.006, 0.006, 0.006, chromeMat, x + 0.019, 0.028, z, 0, 0, Math.PI / 2, 10);
      addCyl(g, 0.006, 0.004, 0.012, chromeMat, 0, 0.028, P(0, -0.003)[1], Math.PI / 2, 0, 0, 10);
    }

    // Гриф: шейка красного дерева, палисандровая накладка с окантовкой, 22 лада, трапеции-инлеи
    const SCALE = 0.628, NUT = 0.12 + SCALE, FB_END = 0.335;
    const fretPos = (n) => NUT - SCALE * (1 - Math.pow(2, -n / 12));
    const fbW = (yy) => 0.043 + (0.057 - 0.043) * (NUT - yy) / (NUT - FB_END);
    {
      const neckLen = NUT - 0.44 + 0.02;
      const [, zc] = P(0, (NUT + 0.42) / 2);
      const neck = addBox(g, 0.05, 0.024, neckLen, mahoganyMat, 0, 0.042, zc);
      neck.castShadow = true;
      const heel = addBox(g, 0.054, 0.03, 0.06, mahoganyMat, 0, 0.05, P(0, 0.43)[1]);
      heel.castShadow = true;
      const fb = new THREE.Shape();
      fb.moveTo(-fbW(FB_END) / 2, FB_END);
      fb.lineTo(fbW(FB_END) / 2, FB_END);
      fb.lineTo(fbW(NUT) / 2, NUT);
      fb.lineTo(-fbW(NUT) / 2, NUT);
      fb.closePath();
      const fbMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(fb, { depth: 0.006, bevelEnabled: false }), rosewoodMat);
      fbMesh.rotation.x = -Math.PI / 2;
      fbMesh.position.y = 0.06;
      g.add(fbMesh);
      const fbTop = 0.066;
      // Окантовка накладки
      [-1, 1].forEach((side) => {
        const x0 = side * fbW(FB_END) / 2, x1 = side * fbW(NUT) / 2;
        const len = Math.hypot(x1 - x0, NUT - FB_END);
        const strip = addBox(g, 0.0022, 0.0062, len, creamMat, (x0 + x1) / 2, 0.063, P(0, (NUT + FB_END) / 2)[1]);
        strip.rotation.y = Math.atan2(-(x1 - x0), NUT - FB_END);
      });
      for (let n = 1; n <= 22; n++) {
        const yy = fretPos(n);
        if (yy < FB_END) break;
        addBox(g, fbW(yy) - 0.002, 0.0016, 0.0022, nickelMat, 0, fbTop + 0.0008, P(0, yy)[1]);
      }
      [3, 5, 7, 9, 12, 15, 17, 19, 21].forEach((n) => {
        const yy = (fretPos(n) + fretPos(n - 1)) / 2;
        if (yy < FB_END) return;
        const w = fbW(yy) * 0.62;
        const inlay = new THREE.Shape();
        const hl = (fretPos(n - 1) - fretPos(n)) * 0.32;
        inlay.moveTo(-w / 2, -hl); inlay.lineTo(w / 2, -hl); inlay.lineTo(w / 2 * 0.82, hl); inlay.lineTo(-w / 2 * 0.82, hl); inlay.closePath();
        const im = new THREE.Mesh(new THREE.ShapeGeometry(inlay), pearlMat);
        im.rotation.x = -Math.PI / 2;
        im.position.set(0, fbTop + 0.0004, P(0, yy)[1]);
        g.add(im);
      });
      addBox(g, fbW(NUT) + 0.002, 0.006, 0.005, boneMat, 0, fbTop + 0.002, P(0, NUT + 0.002)[1]);
    }

    // Голова «open book» с наклоном, накладкой анкера, логотипом и колками 3+3
    {
      const head = new THREE.Group();
      const hs = new THREE.Shape();
      hs.moveTo(-0.024, 0);
      hs.lineTo(0.024, 0);
      hs.bezierCurveTo(0.04, 0.05, 0.05, 0.12, 0.046, 0.165);
      hs.bezierCurveTo(0.035, 0.18, 0.015, 0.18, 0.0, 0.17);    // «раскрытая книга»
      hs.bezierCurveTo(-0.015, 0.18, -0.035, 0.18, -0.046, 0.165);
      hs.bezierCurveTo(-0.05, 0.12, -0.04, 0.05, -0.024, 0);
      const headMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 }), blackMat);
      headMesh.rotation.x = -Math.PI / 2;
      head.add(headMesh);
      // Логотип и колокол анкера
      const logoCv = document.createElement('canvas');
      logoCv.width = 128; logoCv.height = 48;
      const lctx = logoCv.getContext('2d');
      lctx.fillStyle = '#efe4c8';
      lctx.font = 'italic bold 26px "Brush Script MT", "Segoe Script", cursive';
      lctx.textAlign = 'center';
      lctx.fillText('Les Paul', 64, 32);
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.026), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(logoCv), transparent: true }));
      logo.rotation.x = -Math.PI / 2;
      logo.position.set(0, 0.0185, -0.135);
      logo.userData.keep = true;
      head.add(logo);
      const bell = new THREE.Shape();
      bell.moveTo(-0.006, 0.0); bell.lineTo(0.006, 0.0);
      bell.bezierCurveTo(0.008, 0.012, 0.016, 0.022, 0.012, 0.03);
      bell.lineTo(-0.012, 0.03);
      bell.bezierCurveTo(-0.016, 0.022, -0.008, 0.012, -0.006, 0.0);
      const bellMesh = new THREE.Mesh(new THREE.ShapeGeometry(bell), creamMat);
      bellMesh.rotation.x = -Math.PI / 2;
      bellMesh.position.set(0, 0.0182, -0.012);
      head.add(bellMesh);
      for (let i = 0; i < 3; i++) {
        const zz = -0.05 - i * 0.04;
        const xx = 0.036 - i * 0.002;
        [-1, 1].forEach((side) => {
          addCyl(head, 0.004, 0.0045, 0.012, chromeMat, side * (xx - 0.01), 0.024, zz, 0, 0, 0, 10);   // втулка и стойка
          addBox(head, 0.014, 0.012, 0.016, chromeMat, side * (xx + 0.004), -0.006, zz);               // корпус механики (снизу)
          addCyl(head, 0.0018, 0.0018, 0.018, chromeMat, side * (xx + 0.016), -0.006, zz, 0, 0, Math.PI / 2, 6);
          const key = addCyl(head, 0.008, 0.008, 0.004, pearlMat, side * (xx + 0.027), -0.006, zz, 0, 0, Math.PI / 2, 10);
          key.scale.set(1, 1, 1.5);
        });
      }
      head.position.set(0, 0.064, P(0, NUT + 0.004)[1]);
      head.rotation.x = -0.24;  // наклон головы ~14° назад (к полу)
      g.add(head);
    }

    // Струны от стоп-бара через бридж к колкам
    {
      const zStart = P(0, 0.078)[1], zNut = P(0, NUT)[1];
      for (let i = 0; i < 6; i++) {
        const x0 = -0.022 + i * 0.0088, x1 = -0.0175 + i * 0.007;
        const len = Math.hypot(x1 - x0, zNut - zStart);
        const r = 0.00035 + (5 - i) * 0.00012;
        const s = addCyl(g, r, r, len, stringMat, (x0 + x1) / 2, TOP + 0.024 - (TOP + 0.024 - 0.0705) * 0.5, (zStart + zNut) / 2, Math.PI / 2, 0, 0, 4);
        s.rotation.z = -Math.atan2(x1 - x0, zNut - zStart);
        s.rotation.x = Math.PI / 2 + Math.atan2((TOP + 0.024) - 0.0705, zStart - zNut);
      }
    }

    mergeStaticGroup(g);
    g.rotation.x = -0.03;            // голова касается пола, корпус лежит на спине
    g.position.set(-18.5, 0.062, -32.2);
    g.rotation.y = 0.55;
    scene.add(g);
  }

  // ==========================================================================
  // ДВУХСТОРОННЯЯ СТОЙКА КОМИКСОВ (обшитые панели, стопки выпусков, вывеска, ценники, светильник)
  // ==========================================================================
  function createComicStand(scene) {
    const standGroup = new THREE.Group();

    const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.5, metalness: 0.1 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.6 });
    const redHeaderMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.35, metalness: 0.2 });
    const accentTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.8 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xece4cf, roughness: 0.85 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 });

    // 1. Цоколь с филёнками и резиновыми опорами
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 2.4), darkWoodMat);
    baseMesh.position.y = 0.13;
    baseMesh.castShadow = true;
    standGroup.add(baseMesh);
    addBox(standGroup, 1.44, 0.03, 2.44, accentTrimMat, 0, 0.255, 0);
    [-1, 1].forEach((s) => {
      for (let i = -1; i <= 1; i++) addBox(standGroup, 0.01, 0.12, 0.6, charcoalMat, s * 0.705, 0.13, i * 0.75);
      [-1.1, 1.1].forEach((z) => addCyl(standGroup, 0.04, 0.045, 0.02, rubberMat, s * 0.6, 0.01, z));
    });

    // 2. Скошенные боковины с накладной рамкой
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-0.6, 0);
    sideShape.lineTo(0.6, 0);
    sideShape.lineTo(0.24, 1.95);
    sideShape.lineTo(-0.24, 1.95);
    sideShape.closePath();
    const sideGeom = new THREE.ExtrudeGeometry(sideShape, { depth: 0.05, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.015, bevelThickness: 0.015 });
    const insetShape = new THREE.Shape();
    insetShape.moveTo(-0.45, 0.12);
    insetShape.lineTo(0.45, 0.12);
    insetShape.lineTo(0.17, 1.8);
    insetShape.lineTo(-0.17, 1.8);
    insetShape.closePath();
    const insetGeom = new THREE.ExtrudeGeometry(insetShape, { depth: 0.012, bevelEnabled: false });
    [[-1.2, -1], [1.15, 1]].forEach(([z, s]) => {
      const side = new THREE.Mesh(sideGeom, charcoalMat);
      side.position.set(0, 0.27, z);
      side.rotation.y = Math.PI / 2;
      standGroup.add(side);
      const inset = new THREE.Mesh(insetGeom, darkWoodMat);
      inset.position.set(0, 0.27, z + (s > 0 ? 0.065 : -0.015));
      inset.rotation.y = Math.PI / 2;
      standGroup.add(inset);
    });

    // 3. Центральная перегородка с перфорацией (крючки для журналов)
    const centerDivider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 2.35), darkWoodMat);
    centerDivider.position.set(0, 1.245, 0);
    standGroup.add(centerDivider);
    for (let s = -1; s <= 1; s += 2) {
      for (let y = 0; y < 3; y++) {
        for (let z = 0; z < 9; z++) {
          addCyl(standGroup, 0.004, 0.004, 0.003, charcoalMat, s * 0.031, 1.9 + y * 0.09, -1.0 + z * 0.25, 0, 0, Math.PI / 2, 5);
        }
      }
    }

    // 4. Топпер с вывеской и светильником
    const topper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 2.38), redHeaderMat);
    topper.position.set(0, 2.13, 0);
    standGroup.add(topper);
    addBox(standGroup, 0.52, 0.03, 2.4, accentTrimMat, 0, 2.27, 0);
    addBox(standGroup, 0.52, 0.03, 2.4, accentTrimMat, 0, 1.995, 0);
    const signCv = document.createElement('canvas');
    signCv.width = 512; signCv.height = 64;
    const sctx = signCv.getContext('2d');
    sctx.fillStyle = '#b71c1c'; sctx.fillRect(0, 0, 512, 64);
    sctx.fillStyle = '#ffd34d'; sctx.font = 'bold 44px Impact, "Arial Black", sans-serif'; sctx.textAlign = 'center';
    sctx.fillText('★ COMICS · КОМИКСЫ ★', 256, 48);
    const signMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCv), toneMapped: false });
    [-1, 1].forEach((s) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.2), signMat);
      sign.position.set(s * 0.252, 2.13, 0);
      sign.rotation.y = s * Math.PI / 2;
      sign.userData.keep = true;
      standGroup.add(sign);
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.7, roughness: 0.35 });
    addCyl(standGroup, 0.01, 0.01, 0.16, lampMat, 0, 2.36, 0);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 16, 1, true), lampMat);
    shade.position.set(0, 2.47, 0);
    shade.rotation.x = Math.PI;
    standGroup.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0d0, toneMapped: false }));
    bulb.position.set(0, 2.43, 0);
    bulb.userData.keep = true;
    standGroup.add(bulb);

    // 5. Обложки com1 и com2
    const cover1Mat = new THREE.MeshBasicMaterial({ map: createComicCoverFallback('com1'), toneMapped: false, side: THREE.DoubleSide });
    texLoader.load('com11.png', (t) => {
      if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
      else t.encoding = THREE.sRGBEncoding;
      cover1Mat.map = t;
      cover1Mat.needsUpdate = true;
    }, undefined, () => {});
    const cover2Mat = new THREE.MeshBasicMaterial({ map: createComicCoverFallback('com2'), toneMapped: false, side: THREE.DoubleSide });
    texLoader.load('com22.png', (t) => {
      if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
      else t.encoding = THREE.sRGBEncoding;
      cover2Mat.map = t;
      cover2Mat.needsUpdate = true;
    }, undefined, () => {});
    const tagCv = document.createElement('canvas');
    tagCv.width = 64; tagCv.height = 32;
    const tctx = tagCv.getContext('2d');
    tctx.fillStyle = '#fff6c8'; tctx.fillRect(0, 0, 64, 32);
    tctx.fillStyle = '#b71c1c'; tctx.font = 'bold 20px Arial'; tctx.textAlign = 'center'; tctx.fillText('$1.99', 32, 23);
    const tagMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tagCv) });

    // 6. Полки: на каждой — стопки выпусков (видны торцы страниц) и ценники на бортике
    const tiers = 3;
    for (let side = -1; side <= 1; side += 2) {
      const currentCoverMat = side === 1 ? cover1Mat : cover2Mat;
      for (let t = 0; t < tiers; t++) {
        const shelfGroup = new THREE.Group();
        const tierY = 0.5 + t * 0.48;
        const tierX = side * (0.42 - t * 0.08);

        addBox(shelfGroup, 0.18, 0.03, 2.3, charcoalMat, 0, 0, 0);
        addBox(shelfGroup, 0.02, 0.1, 2.3, accentTrimMat, side * 0.08, 0.04, 0);
        for (let c = -1; c <= 1; c++) {
          // Стопка из 4 выпусков: обложка спереди, за ней блоки страниц
          for (let k = 3; k >= 0; k--) {
            const issue = new THREE.Group();
            const block = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.62, 0.44), pageMat);
            block.position.set(-side * 0.006, 0.0, 0);
            issue.add(block);
            if (k === 0) {
              const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.62), currentCoverMat);
              cover.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
              cover.position.x = side * 0.0;
              cover.userData.keep = true;
              issue.add(cover);
            }
            issue.position.set(side * (0.02 - k * 0.012), 0.33 - k * 0.004, c * 0.72 + k * 0.006);
            issue.rotation.z = side * 0.16;
            shelfGroup.add(issue);
          }
          const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), tagMat);
          tag.position.set(side * 0.092, 0.05, c * 0.72);
          tag.rotation.y = side * Math.PI / 2;
          shelfGroup.add(tag);
        }
        shelfGroup.position.set(tierX, tierY, 0);
        standGroup.add(shelfGroup);
      }
    }

    mergeStaticGroup(standGroup);
    const standLight = new THREE.PointLight(0xfff0dd, 1.4, 6.0);
    standLight.position.set(0, 2.4, 0);
    standGroup.add(standLight);

    standGroup.position.set(-4.0, 0.05, -37.0);
    scene.add(standGroup);
  }

  // ==========================================================================
  // ИНИЦИАЛИЗАЦИЯ ПОМЕЩЕНИЯ И ОБЪЕКТОВ
  // ==========================================================================
  function init(scene) {
    const cx = roomCenter.x;
    const cz = roomCenter.z;

    // 1. СЕРЫЙ КАМЕННЫЙ ПОЛ
    const floorMat = new THREE.MeshStandardMaterial({
      map: createGreyStoneFloorTexture(),
      roughness: 0.65,
      metalness: 0.15
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(64.8, 21.8), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, 0.055, cz);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // 2. КАПИТАЛЬНЫЕ КАМЕННЫЕ СТЕНЫ
    const wallStoneMat = new THREE.MeshStandardMaterial({
      map: createStoneWallTexture(),
      roughness: 0.9
    });
    const addWallMesh = (w, h, x, y, z, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallStoneMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      scene.add(m);
    };

    addWallMesh(64.8, roomH, cx, roomH / 2, cz - 11.0 + 0.05, 0); // Север
    addWallMesh(21.8, roomH, cx + 32.5 - 0.05, roomH / 2, cz, -Math.PI / 2); // Восток
    addWallMesh(21.8, roomH, cx - 32.5 + 0.05, roomH / 2, cz, Math.PI / 2); // Запад
    addWallMesh(6.0, roomH, -22.0, roomH / 2, -27.0 + 0.05, Math.PI); // Юг западнее прохода
    addWallMesh(55.0, roomH, 12.5, roomH / 2, -27.0 + 0.05, Math.PI); // Юг восточнее прохода

    // ========================================================================
    // [ЗОНА 1: ВИДЕОЭКРАН SCARY-ME.MP4 ПО ЦЕНТРУ СЕВЕРНОЙ СТЕНЫ]
    // ========================================================================
    videoEl = document.createElement('video');
    videoEl.src = 'scary-me.mp4';
    videoEl.crossOrigin = 'anonymous';
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.preload = 'auto';
    videoEl.autoplay = true;
    videoEl.style.display = 'none';
    document.body.appendChild(videoEl);

    videoTexture = new THREE.VideoTexture(videoEl);
    if ('colorSpace' in videoTexture) videoTexture.colorSpace = THREE.SRGBColorSpace;
    else videoTexture.encoding = THREE.sRGBEncoding;
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.generateMipmaps = false;

    // ИНТЕГРАЦИЯ VideoOptimizer: подписываемся на rVFC-кадры вместо безусловного needsUpdate
    videoSync = window.VideoOptimizer.registerTexture(videoEl, videoTexture);

    screenMat = new THREE.MeshBasicMaterial({
      map: videoTexture,
      toneMapped: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4.0,
      polygonOffsetUnits: -4.0
    });

    const videoMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), screenMat);
    videoMesh.position.set(7.5, 4.3, cz - 11.0 + 0.15);
    scene.add(videoMesh);
    // ИНТЕГРАЦИЯ VideoOptimizer: запоминаем мировую позицию экрана для distance culling
    videoScreenPos = new THREE.Vector3(7.5, 4.3, cz - 11.0 + 0.15);	

    const frameGoldMat = new THREE.MeshStandardMaterial({ color: 0x8f7234, metalness: 0.85, roughness: 0.35 });
    const frameGoldDark = new THREE.MeshStandardMaterial({ color: 0x5e4a1f, metalness: 0.8, roughness: 0.45 });

    // Резная многоступенчатая рама (общая для экрана и картин): внешний багет, валик, внутренний штапик,
    // розетки по углам и картуш сверху
    function buildOrnateFrame(w, h, mat, darkMat, depth = 0.08, withCartouche = false) {
      const fg = new THREE.Group();
      const bars = (bw, off, d, m, zz) => {
        addBox(fg, w + off * 2, bw, d, m, 0, h / 2 + off - bw / 2, zz);
        addBox(fg, w + off * 2, bw, d, m, 0, -h / 2 - off + bw / 2, zz);
        addBox(fg, bw, h + off * 2, d, m, -w / 2 - off + bw / 2, 0, zz);
        addBox(fg, bw, h + off * 2, d, m, w / 2 + off - bw / 2, 0, zz);
      };
      bars(0.09, 0.17, depth, mat, 0);                 // внешний багет
      bars(0.05, 0.09, depth * 0.7, darkMat, depth * 0.35); // тёмная выборка
      bars(0.035, 0.045, depth * 0.9, mat, depth * 0.3);    // внутренний штапик
      // Валик-«жемчуг» по внешнему контуру
      const bead = (n, x0, y0, x1, y1) => {
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), mat);
          b.rotation.z = Math.PI / 4;
          b.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, depth * 0.55);
          fg.add(b);
        }
      };
      const bx = w / 2 + 0.125, by = h / 2 + 0.125;
      const nx = Math.max(4, Math.round(w / 0.2)), ny = Math.max(4, Math.round(h / 0.2));
      bead(nx, -bx, by, bx, by); bead(nx, -bx, -by, bx, -by);
      bead(ny, -bx, -by, -bx, by); bead(ny, bx, -by, bx, by);
      // Розетки по углам
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.04, 12), mat);
        r.rotation.x = Math.PI / 2;
        r.position.set(sx * (w / 2 + 0.125), sy * (h / 2 + 0.125), depth * 0.6);
        fg.add(r);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), mat);
          petal.scale.set(1, 0.5, 0.6);
          petal.position.set(sx * (w / 2 + 0.125) + Math.cos(a) * 0.05, sy * (h / 2 + 0.125) + Math.sin(a) * 0.05, depth * 0.85);
          petal.rotation.z = a;
          fg.add(petal);
        }
      });
      if (withCartouche) {
        const c = new THREE.Shape();
        c.moveTo(-0.55, 0);
        c.bezierCurveTo(-0.55, 0.12, -0.38, 0.16, -0.3, 0.08);
        c.bezierCurveTo(-0.22, 0.02, -0.12, 0.22, 0, 0.24);
        c.bezierCurveTo(0.12, 0.22, 0.22, 0.02, 0.3, 0.08);
        c.bezierCurveTo(0.38, 0.16, 0.55, 0.12, 0.55, 0);
        c.closePath();
        const cart = new THREE.Mesh(new THREE.ExtrudeGeometry(c, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 }), mat);
        cart.position.set(0, h / 2 + 0.2, 0.0);
        fg.add(cart);
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat);
        fin.position.set(0, h / 2 + 0.48, 0.03);
        fg.add(fin);
      }
      return fg;
    }

    const videoFrame = buildOrnateFrame(6.4, 6.4, frameGoldMat, frameGoldDark, 0.1, true);
    mergeStaticGroup(videoFrame);
    videoFrame.position.set(7.5, 4.3, cz - 11.0 + 0.1);
    scene.add(videoFrame);

    const onVideoReady = () => {
      videoTexture.needsUpdate = true;
      screenMat.needsUpdate = true;
    };
    videoEl.addEventListener('loadeddata', onVideoReady);
    videoEl.addEventListener('canplay', onVideoReady);
    videoEl.addEventListener('playing', onVideoReady);
    videoEl.play().catch(() => {});

    // ========================================================================
    // [ЗОНА 2 & 7: БОЛЬШИЕ АНТИКВАРНЫЕ ШКАФЫ ПО ПЛАНУ]
    // ========================================================================
    const shelfTex = createAntiqueBookshelfTexture();
    shelfTex.repeat.set(2, 1);
    const shelfMat = new THREE.MeshStandardMaterial({ map: shelfTex, roughness: 0.75 });
    const woodCabinetMat = new THREE.MeshStandardMaterial({ color: 0x160f0a, roughness: 0.7 });

    function createCabinetUnit(w, h, x, z, rotY = 0) {
      const g = new THREE.Group();
      const corniceMat = dmat('cabCornice', { color: 0x24160e, roughness: 0.6 });
      const carvedMat = dmat('cabCarved', { color: 0x2e1c10, roughness: 0.55 });
      const brass = dmat('cabBrass', { color: 0xb8913a, metalness: 0.85, roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.65), woodCabinetMat);
      body.position.y = h / 2;
      body.castShadow = true;
      g.add(body);

      const facade = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.15, h - 0.15), shelfMat);
      facade.position.set(0, h / 2, 0.33);
      facade.userData.keep = true;
      g.add(facade);

      // Цоколь и многоступенчатый карниз
      addBox(g, w + 0.2, 0.32, 0.78, corniceMat, 0, 0.16, 0.02);
      addBox(g, w + 0.26, 0.05, 0.82, carvedMat, 0, 0.34, 0.03);
      addBox(g, w + 0.3, 0.3, 0.8, corniceMat, 0, h - 0.15, 0.0);
      addBox(g, w + 0.38, 0.08, 0.88, carvedMat, 0, h - 0.34, 0.03);
      addBox(g, w + 0.44, 0.06, 0.94, corniceMat, 0, h + 0.03, 0.0);
      // Зубчики-дентикулы под карнизом
      for (let dx = -w / 2; dx <= w / 2; dx += 0.22) addBox(g, 0.1, 0.08, 0.06, carvedMat, dx, h - 0.45, 0.41);
      // Пилястры с капителями и базами каждые ~2 м
      const nP = Math.max(2, Math.round(w / 2.0));
      for (let i = 0; i <= nP; i++) {
        const px = -w / 2 + 0.08 + i * ((w - 0.16) / nP);
        addBox(g, 0.16, h - 0.75, 0.08, carvedMat, px, h / 2 - 0.05, 0.37);
        addBox(g, 0.24, 0.14, 0.12, corniceMat, px, h - 0.55, 0.37);
        addBox(g, 0.22, 0.18, 0.12, corniceMat, px, 0.45, 0.37);
        for (let fy = 1.0; fy < h - 0.9; fy += 0.9) addBox(g, 0.04, 0.6, 0.02, corniceMat, px, fy + 0.3, 0.42);
      }
      // Бортики полок и латунные таблички
      for (let sy = 0.95; sy < h - 0.7; sy += 0.95) {
        addBox(g, w - 0.16, 0.05, 0.05, carvedMat, 0, sy, 0.36);
        for (let tx = -w / 2 + 1.0; tx < w / 2 - 0.5; tx += 2.0) addBox(g, 0.14, 0.035, 0.01, brass, tx, sy + 0.002, 0.39);
      }
      // Несколько томов, выдвинутых из ряда
      const spineColors = [0x5a1414, 0x1f3a24, 0x2a2140, 0x6b4a1a, 0x3a1a0e];
      for (let k = 0; k < Math.round(w * 1.2); k++) {
        const bx = -w / 2 + 0.4 + Math.random() * (w - 0.8);
        const shelf = 1 + Math.floor(Math.random() * Math.floor((h - 1.6) / 0.95));
        const bh = 0.26 + Math.random() * 0.12;
        const spine = dmat('spine' + (k % spineColors.length), { color: spineColors[k % spineColors.length], roughness: 0.7 });
        const book = addBox(g, 0.05 + Math.random() * 0.03, bh, 0.24, spine, bx, shelf * 0.95 + 0.03 + bh / 2, 0.36, 0, 0, (Math.random() - 0.5) * 0.15);
        addBox(g, 0.052, 0.012, 0.005, brass, bx, book.position.y + bh * 0.3, 0.481);
        addBox(g, 0.052, 0.012, 0.005, brass, bx, book.position.y - bh * 0.3, 0.481);
      }

      mergeStaticGroup(g);
      g.position.set(x, 0.05, z);
      g.rotation.y = rotY;
      scene.add(g);
      intactCabinets.push(g);
      ruinedCabinets.push(buildRuinedCabinet(w, h, x, z, rotY));
    }

    // Разрушенный шкаф: обломки корпуса под углом, рухнувший карниз, сломанные полки и россыпи книг
    function buildRuinedCabinet(w, h, x, z, rotY) {
      const g = new THREE.Group();
      const wood = dmat('cabRuinWood', { color: 0x1a110b, roughness: 0.75 });
      const woodLight = dmat('cabRuinSplinter', { color: 0x5a3a22, roughness: 0.8 });
      const corniceMat = dmat('cabCornice', { color: 0x24160e, roughness: 0.6 });
      const pageMat = dmat('ruinPages', { color: 0xd9ccb0, roughness: 0.9 });
      const spineColors = [0x5a1414, 0x1f3a24, 0x2a2140, 0x6b4a1a, 0x3a1a0e, 0x14141a];
      // Остаток задней стенки и цоколь
      addBox(g, w, h * 0.35, 0.08, wood, 0, h * 0.175, -0.28);
      addBox(g, w + 0.2, 0.3, 0.78, corniceMat, 0, 0.15, 0.02);
      // Уцелевшие и наклонённые стойки с острыми сколами
      const nP = Math.max(2, Math.round(w / 2.0));
      for (let i = 0; i <= nP; i++) {
        const px = -w / 2 + 0.08 + i * ((w - 0.16) / nP);
        const hh = h * (0.25 + Math.random() * 0.5);
        const post = addBox(g, 0.16, hh, 0.5, wood, px, hh / 2, 0.05);
        post.rotation.z = (Math.random() - 0.5) * 0.35;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), woodLight);
        tip.position.set(px + Math.sin(-post.rotation.z) * hh / 2, hh + 0.1, 0.05);
        tip.rotation.z = post.rotation.z;
        g.add(tip);
      }
      // Обломки полок, упавшие наискосок
      for (let k = 0; k < Math.round(w * 0.9); k++) {
        const len = 0.8 + Math.random() * 1.4;
        const plank = addBox(g, len, 0.05, 0.4, k % 3 ? wood : woodLight, -w / 2 + Math.random() * w, 0.2 + Math.random() * 0.9, 0.3 + Math.random() * 0.8);
        plank.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * 0.8 - 0.4, (Math.random() - 0.5) * 1.4);
      }
      // Рухнувший карниз на полу
      const fallen = addBox(g, w * 0.55, 0.3, 0.8, corniceMat, -w * 0.15, 0.2, 1.1);
      fallen.rotation.set(0.15, 0.12, 0.08);
      // Груды книг: стопки, раскрытые тома, вырванные листы
      for (let k = 0; k < Math.round(w * 14); k++) {
        const bx = -w / 2 + Math.random() * w;
        const bz = 0.2 + Math.pow(Math.random(), 1.6) * 2.4;
        const sc = spineColors[k % spineColors.length];
        const bw = 0.16 + Math.random() * 0.12, bh = 0.04 + Math.random() * 0.04, bd = 0.22 + Math.random() * 0.1;
        const b = addBox(g, bw, bh, bd, dmat('ruinBook' + (k % spineColors.length), { color: sc, roughness: 0.75 }), bx, bh / 2 + Math.random() * 0.25 * (1 - bz / 2.6), bz);
        b.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI, (Math.random() - 0.5) * 0.5);
        if (k % 5 === 0) {
          const page = addBox(g, 0.14, 0.003, 0.2, pageMat, bx + (Math.random() - 0.5) * 0.8, 0.01, bz + Math.random() * 0.6);
          page.rotation.y = Math.random() * Math.PI;
        }
      }
      mergeStaticGroup(g);
      g.position.set(x, 0.05, z);
      g.rotation.y = rotY;
      g.visible = false;
      scene.add(g);
      return g;
    }

    createCabinetUnit(18.0, roomH, cx + 32.5 - 0.4, cz, -Math.PI / 2); // Восток
    createCabinetUnit(14.0, roomH, -15.5, cz - 11.0 + 0.4, 0); // Северо-запад

    // ========================================================================
    // [ЗОНА 3: ПИСЬМЕННЫЙ СТОЛ С 3 ЗАМЕТКАМИ (dnote4..6) И ЧЁРНОЙ ШКАТУЛКОЙ (box.txt)]
    // ========================================================================
    const deskGroup = new THREE.Group();
    const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x1d1109, roughness: 0.55 });
    const oakCarveMat = dmat('oakCarve', { color: 0x2a180c, roughness: 0.5 });
    const leatherGreen = dmat('deskLeather', { color: 0x1d3a26, roughness: 0.8 });
    const brassPull = dmat('brassPull', { color: 0xc89b3c, metalness: 0.9, roughness: 0.25 });
    const pageEdge = dmat('pageEdge', { color: 0xe9dfc4, roughness: 0.9 });

    // Столешница с профилированной кромкой и вставкой из зелёной кожи
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 4.6), darkOakMat);
    deskTop.position.y = 0.96;
    deskTop.castShadow = true;
    deskGroup.add(deskTop);
    addBox(deskGroup, 2.46, 0.04, 4.66, oakCarveMat, 0, 0.91, 0);
    addBox(deskGroup, 2.0, 0.006, 4.1, leatherGreen, 0, 1.0035, 0);
    addBox(deskGroup, 2.04, 0.008, 0.02, brassPull, 0, 1.004, 2.06);
    addBox(deskGroup, 2.04, 0.008, 0.02, brassPull, 0, 1.004, -2.06);
    addBox(deskGroup, 0.02, 0.008, 4.14, brassPull, 1.01, 1.004, 0);
    addBox(deskGroup, 0.02, 0.008, 4.14, brassPull, -1.01, 1.004, 0);
    // Царга с ящиками и латунными ручками
    [-1, 1].forEach((side) => {
      addBox(deskGroup, 0.04, 0.2, 4.2, darkOakMat, side * 1.08, 0.79, 0);
      for (let d = 0; d < 3; d++) {
        const dz = -1.4 + d * 1.4;
        addBox(deskGroup, 0.02, 0.15, 1.2, oakCarveMat, side * 1.105, 0.79, dz);
        addBox(deskGroup, 0.02, 0.02, 0.18, brassPull, side * 1.125, 0.8, dz);
        addCyl(deskGroup, 0.012, 0.012, 0.03, brassPull, side * 1.12, 0.8, dz - 0.09, 0, 0, Math.PI / 2, 8);
        addCyl(deskGroup, 0.012, 0.012, 0.03, brassPull, side * 1.12, 0.8, dz + 0.09, 0, 0, Math.PI / 2, 8);
      }
    });
    // Точёные ножки с кольцами и «лапами»
    const legProfile = [[0, 0], [0.07, 0], [0.08, 0.03], [0.05, 0.08], [0.045, 0.14], [0.065, 0.2], [0.05, 0.26],
      [0.04, 0.45], [0.055, 0.5], [0.04, 0.55], [0.035, 0.7], [0.06, 0.74], [0.06, 0.8], [0, 0.8]];
    for (let dx of [-1.0, 1.0]) {
      for (let dz of [-2.1, 2.1]) {
        const leg = lathe(legProfile, darkOakMat, 12);
        leg.position.set(dx, 0, dz);
        leg.castShadow = true;
        deskGroup.add(leg);
      }
    }
    addBox(deskGroup, 0.06, 0.06, 4.0, oakCarveMat, 0, 0.2, 0);
    addBox(deskGroup, 2.0, 0.05, 0.05, oakCarveMat, 0, 0.2, -2.1);
    addBox(deskGroup, 2.0, 0.05, 0.05, oakCarveMat, 0, 0.2, 2.1);

    // Стопка старых книг: переплёт, блок страниц, золотые бинты на корешке
    const bookColors = [0x3d1214, 0x1e2f1c, 0x2b1d3a, 0x4a2a10, 0x1a1a24, 0x5a1a12];
    for (let i = 0; i < 6; i++) {
      const book = new THREE.Group();
      const cover = dmat('book' + i, { color: bookColors[i], roughness: 0.75 });
      addBox(book, 0.34, 0.012, 0.48, cover, 0, 0.029, 0);
      addBox(book, 0.34, 0.012, 0.48, cover, 0, -0.029, 0);
      addBox(book, 0.32, 0.048, 0.46, pageEdge, 0.008, 0, 0);
      addBox(book, 0.02, 0.07, 0.48, cover, -0.165, 0, 0);
      [-0.16, -0.05, 0.06, 0.16].forEach((bz) => addBox(book, 0.022, 0.072, 0.012, brassPull, -0.167, 0, bz));
      book.position.set(-0.6, 1.04 + i * 0.072, -1.4);
      book.rotation.y = i * 0.15;
      deskGroup.add(book);
    }

    // Раскрытая старинная книга: обложка, толща страниц, изогнутые листы, закладка
    const openBookGroup = new THREE.Group();
    const bookCover = dmat('openBookCover', { color: 0x3a1410, roughness: 0.7 });
    addBox(openBookGroup, 0.78, 0.01, 0.5, bookCover, 0, -0.012, 0);
    [-1, 1].forEach((side) => {
      addBox(openBookGroup, 0.36, 0.022, 0.46, pageEdge, side * 0.185, 0.004, 0, 0, 0, -side * 0.06);
    });
    const pageMatL = new THREE.MeshBasicMaterial({ map: createManuscriptPageTexture(false) });
    const pageMatR = new THREE.MeshBasicMaterial({ map: createManuscriptPageTexture(false) });
    [[-1, pageMatL], [1, pageMatR]].forEach(([side, m]) => {
      const pg = new THREE.PlaneGeometry(0.36, 0.46, 8, 1);
      const pos = pg.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k);
        const t = (x + 0.18) / 0.36;
        const u = side < 0 ? 1 - t : t;               // 0 у корешка → 1 у края
        pos.setZ(k, Math.sin(Math.min(u * 2.2, 1) * Math.PI / 2) * 0.03 * (1 - u * 0.6));
      }
      pg.computeVertexNormals();
      const page = new THREE.Mesh(pg, m);
      page.rotation.x = -Math.PI / 2;
      page.position.set(side * 0.18, 0.018, 0);
      page.userData.keep = true;
      openBookGroup.add(page);
    });
    addBox(openBookGroup, 0.012, 0.002, 0.3, dmat('ribbon', { color: 0x8b0f19, roughness: 0.6 }), 0.02, 0.05, 0.3, 0, 0.1, 0);
    openBookGroup.position.set(0.1, 1.022, 0.2);
    deskGroup.add(openBookGroup);

    // 3 Интерактивные заметки на столе (dnote4, dnote5, dnote6)
    const deskNoteGeo = new THREE.PlaneGeometry(0.34, 0.44);
    const deskNoteMat1 = new THREE.MeshBasicMaterial({ map: createManuscriptPageTexture(true), side: THREE.DoubleSide });
    const deskNoteMat2 = new THREE.MeshBasicMaterial({ map: createManuscriptPageTexture(false), side: THREE.DoubleSide });
    const deskNoteMat3 = new THREE.MeshBasicMaterial({ map: createManuscriptPageTexture(true), side: THREE.DoubleSide });
    [[deskNoteMat1, 0.22, -0.55, -1.2], [deskNoteMat2, -0.15, 0.2, 0.0], [deskNoteMat3, 0.35, -0.35, 1.2]].forEach(([m, rz, x, z]) => {
      const sheet = new THREE.Mesh(deskNoteGeo, m);
      sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = rz;
      sheet.position.set(x, 1.009, z);
      sheet.userData.keep = true;
      deskGroup.add(sheet);
    });

    // Хрустальная чернильница с чернилами и пером
    const glassMat = dmat('inkGlass', { color: 0x9fb3c8, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45 });
    const inkpot = lathe([[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.05], [0.03, 0.075], [0.022, 0.09], [0.026, 0.1], [0, 0.1]], glassMat, 16);
    inkpot.position.set(0.65, 1.0, -0.2);
    inkpot.userData.keep = true;
    deskGroup.add(inkpot);
    const ink = lathe([[0, 0], [0.05, 0], [0.053, 0.02], [0.053, 0.045], [0, 0.045]], dmat('ink', { color: 0x070912, roughness: 0.1 }), 16);
    ink.position.set(0.65, 1.003, -0.2);
    deskGroup.add(ink);
    addCyl(deskGroup, 0.028, 0.028, 0.012, brassPull, 0.73, 1.006, -0.12, 0, 0, 0, 12);
    // Перо: стержень + опахало
    const quillGroup = new THREE.Group();
    addCyl(quillGroup, 0.002, 0.004, 0.36, dmat('quillShaft', { color: 0xf3eee2, roughness: 0.5 }), 0, 0.18, 0, 0, 0, 0, 6);
    const vane = new THREE.Shape();
    vane.moveTo(0, 0.08); vane.bezierCurveTo(0.035, 0.14, 0.035, 0.3, 0.004, 0.37);
    vane.lineTo(-0.004, 0.37); vane.bezierCurveTo(-0.025, 0.3, -0.025, 0.14, 0, 0.08);
    const vaneMesh = new THREE.Mesh(new THREE.ShapeGeometry(vane), dmat('quillVane', { color: 0xe8e2d2, roughness: 0.8, side: THREE.DoubleSide }));
    quillGroup.add(vaneMesh);
    quillGroup.position.set(0.65, 1.04, -0.2);
    quillGroup.rotation.set(0.25, 0.4, 0.35);
    deskGroup.add(quillGroup);

    // Чёрная шкатулка (box.txt): крышка с фаской, латунные уголки, петли, замок с скважиной
    const blackBoxGroup = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.25, metalness: 0.85 });
    const goldLockMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.25 });
    const bBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.24), boxMat);
    bBase.position.y = 0.08;
    bBase.castShadow = true;
    blackBoxGroup.add(bBase);
    addBox(blackBoxGroup, 0.36, 0.035, 0.26, boxMat, 0, 0.178, 0);
    addBox(blackBoxGroup, 0.32, 0.02, 0.22, boxMat, 0, 0.205, 0);
    addBox(blackBoxGroup, 0.35, 0.012, 0.25, goldLockMat, 0, 0.158, 0);
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      addBox(blackBoxGroup, 0.03, 0.17, 0.03, goldLockMat, sx * 0.165, 0.085, sz * 0.115);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), goldLockMat);
      ball.position.set(sx * 0.15, 0.006, sz * 0.1);
      blackBoxGroup.add(ball);
    });
    [-0.08, 0.08].forEach((hx) => addCyl(blackBoxGroup, 0.008, 0.008, 0.04, goldLockMat, hx, 0.16, -0.122, 0, 0, Math.PI / 2, 8));
    addBox(blackBoxGroup, 0.05, 0.065, 0.012, goldLockMat, 0, 0.125, 0.125);
    addCyl(blackBoxGroup, 0.006, 0.006, 0.004, dmat('keyhole', { color: 0x050505 }), 0, 0.13, 0.132, Math.PI / 2, 0, 0, 8);
    addBox(blackBoxGroup, 0.004, 0.012, 0.004, dmat('keyhole', { color: 0x050505 }), 0, 0.12, 0.132);
    blackBoxGroup.position.set(0.75, 1.0, -0.9);
    deskGroup.add(blackBoxGroup);

    // Канделябр со свечами
    const candelabraMat = new THREE.MeshStandardMaterial({ color: 0xc49b45, metalness: 0.85, roughness: 0.25 });
    addCandelabra(deskGroup, -0.7, 1.0, 0.9, 2, 1.25);

    const deskLight = new THREE.PointLight(0xffaa33, 2.2, 9.0);
    deskLight.position.set(18.0 - 0.7, 1.6, -38.0 + 0.9);
    scene.add(deskLight);
    candleLights.push(deskLight);

    mergeStaticGroup(deskGroup);
    deskGroup.position.set(18.0, 0.05, -38.0);
    scene.add(deskGroup);

    // ========================================================================
    // [ЗОНА 4: СТОЛ С ЗЕРКАЛОМ И 3 ЗАМЕТКАМИ (dnote1..3)]
    // ========================================================================
    const mirrorTableGroup = new THREE.Group();

    const mirrorMat = new THREE.MeshStandardMaterial({
      map: createCrackedMirrorTexture(),
      roughness: 0.1,
      metalness: 0.95,
      side: THREE.DoubleSide
    });
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.2), mirrorMat);
    mirrorGlass.position.set(0, 2.2, 0.06);
    mirrorGlass.userData.keep = true;
    mirrorTableGroup.add(mirrorGlass);
    // Резная рама зеркала (та же, что у картин) с картушем
    const mirrorFrame = buildOrnateFrame(2.8, 2.2, candelabraMat, frameGoldDark, 0.07, true);
    mirrorFrame.position.set(0, 2.2, 0.0);
    mirrorTableGroup.add(mirrorFrame);

    // Столешница с профилем, царга с двумя ящиками
    addBox(mirrorTableGroup, 3.6, 0.08, 1.3, darkOakMat, 0, 0.92, -0.85);
    addBox(mirrorTableGroup, 3.66, 0.035, 1.36, oakCarveMat, 0, 0.865, -0.85);
    addBox(mirrorTableGroup, 3.3, 0.18, 1.1, darkOakMat, 0, 0.76, -0.85);
    [-0.8, 0.8].forEach((dx) => {
      addBox(mirrorTableGroup, 1.2, 0.13, 0.02, oakCarveMat, dx, 0.76, -1.41);
      addCyl(mirrorTableGroup, 0.022, 0.022, 0.03, brassPull, dx, 0.76, -1.43, Math.PI / 2, 0, 0, 10);
      addCyl(mirrorTableGroup, 0.012, 0.012, 0.02, brassPull, dx, 0.76, -1.418, Math.PI / 2, 0, 0, 8);
    });
    // Гнутые ножки «кабриоль» из точёного профиля
    const cabriole = [[0, 0], [0.05, 0], [0.06, 0.02], [0.03, 0.06], [0.028, 0.2], [0.04, 0.4], [0.05, 0.55], [0.06, 0.66], [0.065, 0.68], [0, 0.68]];
    for (let mx of [-1.6, 1.6]) {
      for (let mz of [-1.4, -0.3]) {
        const mLeg = lathe(cabriole, darkOakMat, 10);
        mLeg.position.set(mx, 0, mz);
        mirrorTableGroup.add(mLeg);
      }
    }

    // 3 Заметки на столике у зеркала (dnote1, dnote2, dnote3)
    [[deskNoteMat1, -0.3, -0.8], [deskNoteMat2, 0.1, 0.0], [deskNoteMat3, 0.35, 0.8]].forEach(([m, rz, x]) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), m);
      sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = rz;
      sheet.position.set(x, 0.962, -0.85);
      sheet.userData.keep = true;
      mirrorTableGroup.add(sheet);
    });

    for (let sx of [-1.3, 1.3]) {
      addCandelabra(mirrorTableGroup, sx, 0.96, -0.5, 1, 1.15);
      const light = new THREE.PointLight(0xffa834, 1.7, 7.5);
      light.position.set(9.0 + sx, 1.6, -27.15 - 0.5);
      scene.add(light);
      candleLights.push(light);
    }

    // Стул: точёные ножки, мягкое сиденье, резная спинка с балясинами
    const chair = new THREE.Group();
    const velvetRed = dmat('chairVelvet', { color: 0x4a0d14, roughness: 0.95 });
    addBox(chair, 0.7, 0.06, 0.7, darkOakMat, 0, 0.46, 0);
    addBox(chair, 0.62, 0.07, 0.62, velvetRed, 0, 0.52, 0.01);
    const chairLeg = [[0, 0], [0.032, 0], [0.026, 0.1], [0.036, 0.2], [0.024, 0.3], [0.03, 0.43], [0, 0.43]];
    for (let cxp of [-0.3, 0.3]) {
      for (let czp of [-0.3, 0.3]) {
        const cl = lathe(chairLeg, darkOakMat, 8);
        cl.position.set(cxp, 0, czp);
        chair.add(cl);
      }
      addCyl(chair, 0.025, 0.025, 0.72, darkOakMat, cxp, 0.85, -0.32, 0, 0, 0, 8);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), darkOakMat);
      fin.position.set(cxp, 1.23, -0.32);
      chair.add(fin);
    }
    addBox(chair, 0.62, 0.12, 0.05, oakCarveMat, 0, 1.12, -0.32);
    for (let b = -2; b <= 2; b++) {
      const bal = lathe([[0, 0], [0.014, 0], [0.022, 0.12], [0.012, 0.25], [0.02, 0.38], [0.014, 0.5], [0, 0.5]], darkOakMat, 8);
      bal.position.set(b * 0.1, 0.56, -0.32);
      chair.add(bal);
    }
    chair.position.set(0, 0, -1.95);
    chair.rotation.y = Math.PI;
    mirrorTableGroup.add(chair);

    mergeStaticGroup(mirrorTableGroup);
    mirrorTableGroup.position.set(9.0, 0.05, -27.15);
    scene.add(mirrorTableGroup);

    // ========================================================================
    // [ЗОНА 6: СВОДЧАТАЯ АРКА-ПОРТАЛ В КОСМОС]
    // ========================================================================
    const portalW = 3.6, portalH = 5.2;
    const portalFrameMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.95 });

    // Стрельчатая арка из тёсаных блоков: базы, колонны с капителями, кольцо арки со швами и замковый камень
    const portalGroup = new THREE.Group();
    const stoneLight = dmat('archStone', { color: 0x262b35, roughness: 0.95 });
    const stoneDark = dmat('archStoneDark', { color: 0x121519, roughness: 0.95 });
    const archSpringY = 3.6;          // пята арки
    const archIn = portalW / 2 - 0.47; // внутренний край проёма (1.33)
    const archOut = archIn + 0.5;      // внешний край кладки
    const archOff = 0.5;               // смещение центров дуг — «стрельчатость»
    [-1, 1].forEach((side) => {
      const px = side * (archIn + 0.25);
      addBox(portalGroup, 0.62, 0.3, 0.36, stoneLight, px, 0.15, 0);
      addBox(portalGroup, 0.54, 0.08, 0.32, stoneDark, px, 0.34, 0);
      const nBlocks = 6, bh = (archSpringY - 0.62) / nBlocks;
      for (let b = 0; b < nBlocks; b++) {
        addBox(portalGroup, b % 2 ? 0.46 : 0.5, bh - 0.02, b % 2 ? 0.26 : 0.3, b % 2 ? stoneDark : stoneLight, px, 0.38 + bh * (b + 0.5), 0);
      }
      addCyl(portalGroup, 0.07, 0.07, archSpringY - 0.62, stoneDark, px - side * 0.27, 0.38 + (archSpringY - 0.62) / 2, 0.12, 0, 0, 0, 10);
      addBox(portalGroup, 0.68, 0.12, 0.4, stoneLight, px, archSpringY - 0.18, 0);
      addBox(portalGroup, 0.6, 0.1, 0.36, stoneDark, px, archSpringY - 0.07, 0);
    });
    // Кольцо арки: две дуги с центрами, смещёнными навстречу друг другу
    const rIn = archIn + archOff, rOut = archOut + archOff;
    const ring = new THREE.Shape();
    ring.absarc(archOff, archSpringY, rOut, Math.PI, Math.acos(-archOff / rOut), true);
    ring.absarc(-archOff, archSpringY, rOut, Math.acos(archOff / rOut), 0, true);
    ring.lineTo(archIn, archSpringY);
    ring.absarc(-archOff, archSpringY, rIn, 0, Math.acos(archOff / rIn), false);
    ring.absarc(archOff, archSpringY, rIn, Math.acos(-archOff / rIn), Math.PI, false);
    ring.closePath();
    const ringMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 24 }), stoneLight);
    ringMesh.position.z = -0.15;
    ringMesh.castShadow = true;
    portalGroup.add(ringMesh);
    // Швы между клинчатыми камнями (радиально от центров дуг)
    [-1, 1].forEach((side) => {
      const c = -side * archOff;
      const aStart = side < 0 ? Math.PI : 0;
      const aEnd = side < 0 ? Math.acos(-archOff / rIn) : Math.acos(archOff / rIn);
      for (let k = 1; k <= 5; k++) {
        const a = aStart + (aEnd - aStart) * (k / 6);
        const rm = (rIn + rOut) / 2;
        const joint = addBox(portalGroup, rOut - rIn + 0.02, 0.025, 0.36, stoneDark, c + Math.cos(a) * rm, archSpringY + Math.sin(a) * rm, 0);
        joint.rotation.z = a;
      }
    });
    const apexIn = archSpringY + Math.sqrt(rIn * rIn - archOff * archOff);
    const apexOut = archSpringY + Math.sqrt(rOut * rOut - archOff * archOff);
    const keystone = addBox(portalGroup, 0.36, apexOut - apexIn + 0.25, 0.4, stoneLight, 0, (apexIn + apexOut) / 2, 0.02);
    keystone.castShadow = true;
    addBox(portalGroup, 0.28, 0.06, 0.42, stoneDark, 0, apexOut + 0.1, 0.02);
    mergeStaticGroup(portalGroup);
    portalGroup.position.set(-0.5, 0, -27.1);
    scene.add(portalGroup);

    // Проём под стрельчатую арку (вместо прямоугольника)
    const portalOpening = new THREE.Shape();
    portalOpening.moveTo(-archIn, 0.3);
    portalOpening.lineTo(archIn, 0.3);
    portalOpening.lineTo(archIn, archSpringY);
    portalOpening.absarc(-archOff, archSpringY, rIn, 0, Math.acos(archOff / rIn), false);
    portalOpening.absarc(archOff, archSpringY, rIn, Math.acos(-archOff / rIn), Math.PI, false);
    portalOpening.closePath();

    cosmicMat = new THREE.MeshBasicMaterial({ map: createCosmosPortalTexture(), toneMapped: false, side: THREE.DoubleSide });
    const openingGeo = new THREE.ShapeGeometry(portalOpening, 24);
    {
      // UV 0..1 по габаритам проёма
      openingGeo.computeBoundingBox();
      const bb = openingGeo.boundingBox, uv = openingGeo.attributes.uv, pos = openingGeo.attributes.position;
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(k, (pos.getX(k) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(k) - bb.min.y) / (bb.max.y - bb.min.y));
      }
    }
    const portalPlane = new THREE.Mesh(openingGeo, cosmicMat);
    portalPlane.position.set(-0.5, 0, -27.02);
    scene.add(portalPlane);

    {
      // Пламя вокруг арки: вертикальные «языки» с прокруткой текстуры
      const fcv = document.createElement('canvas');
      fcv.width = 128; fcv.height = 256;
      const fctx = fcv.getContext('2d');
      for (let x = 0; x < 128; x += 2) {
        const edge = Math.sin(Math.PI * (x + 1) / 128);               // гаснет к бокам
        const hgt = (120 + Math.random() * 136) * (0.4 + 0.6 * edge);
        const gr = fctx.createLinearGradient(0, 256, 0, 256 - hgt);
        gr.addColorStop(0, `rgba(255,60,90,${0.9 * edge})`);
        gr.addColorStop(0.5, `rgba(255,40,120,${0.45 * edge})`);
        gr.addColorStop(1, 'rgba(255,0,80,0)');
        fctx.fillStyle = gr;
        fctx.fillRect(x, 256 - hgt, 2, hgt);
      }
      portalFireTex = new THREE.CanvasTexture(fcv);
      portalFireTex.wrapS = portalFireTex.wrapT = THREE.RepeatWrapping;
      const gcv = document.createElement('canvas');
      gcv.width = gcv.height = 128;
      const gctx = gcv.getContext('2d');
      const rg = gctx.createRadialGradient(64, 70, 10, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,90,140,0.9)');
      rg.addColorStop(0.5, 'rgba(255,30,80,0.35)');
      rg.addColorStop(1, 'rgba(255,0,60,0)');
      gctx.fillStyle = rg;
      gctx.fillRect(0, 0, 128, 128);
      portalFireGroup = new THREE.Group();
      const glowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gcv), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 7.5), glowMat);
      glow.position.set(0, 2.9, -0.15);
      portalFireGroup.add(glow);
      portalFireMats.push(glowMat);
      [[0, 1.0, 4.6, 0.0], [-1.6, 1.4, 1.4, 0.3], [1.6, 1.4, 1.4, 0.6]].forEach(([fx, fy, fw, phase]) => {
        const m = new THREE.MeshBasicMaterial({ map: portalFireTex, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
        m.userData.phase = phase;
        const fm = new THREE.Mesh(new THREE.PlaneGeometry(fw, 4.6), m);
        fm.position.set(fx, fy + 2.3, -0.25);
        portalFireGroup.add(fm);
        portalFireMats.push(m);
      });
      portalFireGroup.position.set(-0.5, 0, -27.0);
      portalFireGroup.visible = false;
      scene.add(portalFireGroup);
      portalLight = new THREE.PointLight(0xff3a6a, 0, 9.0);
      portalLight.position.set(-0.5, 2.6, -28.2);
      scene.add(portalLight);
    }

    // Снег и проекции «девушки в снегу» (создаются сразу, видимы после пробуждения)
    {
      const flakes = 1400;
      const sp = new Float32Array(flakes * 3);
      snowVel = new Float32Array(flakes);
      for (let i = 0; i < flakes; i++) {
        sp[i * 3] = -24.5 + Math.random() * 64;
        sp[i * 3 + 1] = Math.random() * roomH;
        sp[i * 3 + 2] = -48.8 + Math.random() * 21.6;
        snowVel[i] = 0.35 + Math.random() * 0.5;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const scv = document.createElement('canvas');
      scv.width = scv.height = 32;
      const sctx = scv.getContext('2d');
      const srg = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      srg.addColorStop(0, 'rgba(255,255,255,1)');
      srg.addColorStop(0.4, 'rgba(235,242,255,0.7)');
      srg.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.fillStyle = srg;
      sctx.fillRect(0, 0, 32, 32);
      snowPoints = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.09, map: new THREE.CanvasTexture(scv), transparent: true, depthWrite: false, opacity: 0.9, color: 0xf2f6ff }));
      snowPoints.visible = false;
      snowPoints.frustumCulled = false;
      scene.add(snowPoints);

      // Снег на полу: рваные пятна и несколько сугробов у стен и обломков шкафов
      snowFloorGroup = new THREE.Group();
      const patchCv = document.createElement('canvas');
      patchCv.width = patchCv.height = 128;
      const pctx = patchCv.getContext('2d');
      for (let k = 0; k < 14; k++) {
        const px = 64 + (Math.random() - 0.5) * 50, py = 64 + (Math.random() - 0.5) * 50, pr = 18 + Math.random() * 26;
        const pg = pctx.createRadialGradient(px, py, 0, px, py, pr);
        pg.addColorStop(0, 'rgba(240,245,255,0.7)');
        pg.addColorStop(0.6, 'rgba(225,235,250,0.35)');
        pg.addColorStop(1, 'rgba(220,230,250,0)');
        pctx.fillStyle = pg;
        pctx.fillRect(0, 0, 128, 128);
      }
      const patchMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(patchCv), transparent: true, depthWrite: false, roughness: 0.9, color: 0xeef3ff });
      const patchSpots = [[-20, -45, 3.5], [-12, -30, 2.4], [-6, -42, 3.0], [3, -31, 2.2], [12, -45, 3.4], [14, -31, 2.6],
        [24, -43, 3.2], [30, -34, 2.8], [36, -45, 3.6], [36, -30, 2.6], [-22, -36, 2.4], [5, -38, 2.0]];
      patchSpots.forEach(([x, z, r]) => {
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), patchMat);
        pm.rotation.x = -Math.PI / 2;
        pm.rotation.z = Math.random() * Math.PI;
        pm.position.set(x, 0.065 + Math.random() * 0.004, z);
        snowFloorGroup.add(pm);
      });
      // Сугробы: приплюснутые бугры с неровной поверхностью
      const driftMat = new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.95 });
      const drift = (x, z, w, d, h, ry) => {
        const geo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
          const n = 1 + Math.sin(vx * 5.1 + vz * 3.7) * 0.08 + Math.sin(vx * 11 - vz * 9) * 0.04;
          pos.setXYZ(i, vx * n, vy * n, vz * n);
        }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, driftMat);
        m.scale.set(w, h, d);
        m.position.set(x, 0.04, z);
        m.rotation.y = ry;
        m.receiveShadow = true;
        snowFloorGroup.add(m);
      };
      drift(38.6, -40.0, 1.0, 3.2, 0.45, 0.0);     // у разрушенного восточного шкафа
      drift(38.4, -33.5, 0.8, 2.0, 0.32, 0.2);
      drift(-15.0, -47.6, 3.0, 0.9, 0.4, 0.05);    // у северо-западного шкафа
      drift(-24.0, -48.0, 1.2, 1.2, 0.55, 0.6);    // в углу
      drift(39.0, -48.2, 1.3, 1.1, 0.5, 0.3);      // в углу
      drift(29.4, -42.4, 1.6, 0.7, 0.22, -0.45);   // под проекцией
      snowFloorGroup.visible = false;
      scene.add(snowFloorGroup);
    }

    const pStarGeo = new THREE.BufferGeometry();
    const pStarPositions = new Float32Array(150 * 3);
    for (let i = 0; i < 150; i++) {
      pStarPositions[i * 3 + 0] = -0.5 + (Math.random() - 0.5) * (portalW - 0.8);
      pStarPositions[i * 3 + 1] = Math.random() * (portalH - 0.8) + 0.4;
      pStarPositions[i * 3 + 2] = -27.1 + (Math.random() - 0.5) * 0.15;
    }
    pStarGeo.setAttribute('position', new THREE.BufferAttribute(pStarPositions, 3));
    cosmicPoints = new THREE.Points(pStarGeo, new THREE.PointsMaterial({
      color: 0xbedfff, size: 0.06, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending
    }));
    scene.add(cosmicPoints);

    // ========================================================================
    // [ЗОНА 8: СОВЕТСКИЙ ЭЛЕКТРОФОН «ЮНОСТЬ-301» НА СТОЛИКЕ (НЕ ТРОГАЕМ)]
    // ========================================================================
    const gramophoneGroup = new THREE.Group();
    const tableTopMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.9), darkOakMat);
    tableTopMesh.position.y = 0.72;
    tableTopMesh.castShadow = true;
    gramophoneGroup.add(tableTopMesh);

    for (let lx of [-0.52, 0.52]) {
      for (let lz of [-0.38, 0.38]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.72, 8), darkOakMat);
        leg.position.set(lx, 0.36, lz);
        gramophoneGroup.add(leg);
      }
    }

    const leatherBrownMat = new THREE.MeshStandardMaterial({ color: 0x7a3922, roughness: 0.7 });
    const whiteBezelMat = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.4 });
    const chromeHandleMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.2 });

    const caseBase = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.68), leatherBrownMat);
    caseBase.position.y = 0.75 + 0.07;
    gramophoneGroup.add(caseBase);

    const rimMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.015, 0.70), whiteBezelMat);
    rimMesh.position.y = 0.89;
    gramophoneGroup.add(rimMesh);

    const handleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.04), whiteBezelMat);
    handleMesh.position.set(0, 0.82, 0.36);
    gramophoneGroup.add(handleMesh);

    for (let hx of [-0.14, 0.14]) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.02), chromeHandleMat);
      clasp.position.set(hx, 0.82, 0.355);
      gramophoneGroup.add(clasp);
    }

    const deckMat = new THREE.MeshStandardMaterial({ map: createYunostDeckTexture(), roughness: 0.45, metalness: 0.2 });
    const deckMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.64), deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.position.set(0, 0.895, 0);
    gramophoneGroup.add(deckMesh);

    const platterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.018, 32), new THREE.MeshStandardMaterial({ color: 0x111215, metalness: 0.5, roughness: 0.3 }));
    platterMesh.position.set(-0.11, 0.905, 0);
    gramophoneGroup.add(platterMesh);

    const vinylMat = new THREE.MeshStandardMaterial({ map: createVinylTexture(), roughness: 0.22, metalness: 0.3 });
    vinylRecordMesh = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), vinylMat);
    vinylRecordMesh.rotation.x = -Math.PI / 2;
    vinylRecordMesh.position.set(-0.11, 0.916, 0);
    gramophoneGroup.add(vinylRecordMesh);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 12), chromeHandleMat);
    spindle.position.set(-0.11, 0.925, 0);
    gramophoneGroup.add(spindle);

    tonearmGroup = new THREE.Group();
    const tonearmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5 }));
    tonearmBase.position.set(0, 0.02, 0);
    tonearmGroup.add(tonearmBase);

    const armRod = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.28), new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.4 }));
    armRod.position.set(0, 0.035, 0.12);
    tonearmGroup.add(armRod);

    const headshell = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.06), new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.3 }));
    headshell.position.set(-0.01, 0.025, 0.26);
    tonearmGroup.add(headshell);

    tonearmGroup.position.set(0.18, 0.9, -0.16);
    tonearmGroup.rotation.y = -0.32;
    gramophoneGroup.add(tonearmGroup);

    const lidGroup = new THREE.Group();
    const lidOuter = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.68), leatherBrownMat);
    lidOuter.position.z = 0.34;
    lidGroup.add(lidOuter);

    const lidInnerMat = new THREE.MeshStandardMaterial({ map: createYunostLidTexture(), roughness: 0.55 });
    const lidInnerFace = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.64), lidInnerMat);
    lidInnerFace.rotation.x = Math.PI / 2;
    lidInnerFace.position.set(0, -0.061, 0.34);
    lidGroup.add(lidInnerFace);

    lidGroup.position.set(0, 0.9, -0.34);
    lidGroup.rotation.x = -Math.PI / 2 - 0.22;
    gramophoneGroup.add(lidGroup);

    gramophoneGroup.position.copy(gramophonePos);
    gramophoneGroup.position.y = 0.05;
    gramophoneGroup.rotation.y = Math.PI / 2;
    scene.add(gramophoneGroup);

    gramophoneAudio = new Audio('monolog.wav');
    gramophoneAudio.loop = true;
    gramophoneAudio.volume = 0;

    // ========================================================================
    // [ЗОНА 9: АУТЕНТИЧНЫЙ МУЗЫКАЛЬНЫЙ АВТОМАТ WURLITZER 1015]
    // ========================================================================
    const jukeboxGroup = new THREE.Group();
    const jukeWoodMat = new THREE.MeshStandardMaterial({ map: createJukeboxWoodTexture(), roughness: 0.45, metalness: 0.08 });
    const chromeSilverMat = new THREE.MeshStandardMaterial({ color: 0xf0f3f8, metalness: 0.95, roughness: 0.15 });
    const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.6 });

    jukeArchMat = new THREE.MeshBasicMaterial({ color: 0xff3824, toneMapped: false });
    jukeGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.92), darkBaseMat);
    plinth.position.y = 0.09;
    jukeboxGroup.add(plinth);

    for (let legX of [-0.62, 0.62]) {
      for (let legZ of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 12), darkBaseMat);
        leg.position.set(legX, 0.06, legZ);
        jukeboxGroup.add(leg);
      }
    }

    const bodyWidth = 1.44, bodyDepth = 0.88, lowerBodyH = 1.35;
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, lowerBodyH, bodyDepth), jukeWoodMat);
    lowerBody.position.y = 0.18 + lowerBodyH / 2;
    lowerBody.castShadow = true;
    jukeboxGroup.add(lowerBody);

    const domeRadius = bodyWidth / 2;
    const domeMesh = new THREE.Mesh(new THREE.CylinderGeometry(domeRadius, domeRadius, bodyDepth, 32, 1, false, 0, Math.PI), jukeWoodMat);
    domeMesh.rotation.z = Math.PI / 2;
    domeMesh.position.set(0, 0.18 + lowerBodyH, 0);
    domeMesh.castShadow = true;
    jukeboxGroup.add(domeMesh);

    for (let sideX of [-0.64, 0.64]) {
      const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.14, 16), chromeSilverMat);
      baseCap.position.set(sideX, 0.25, 0.44);
      jukeboxGroup.add(baseCap);

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.14, 16), chromeSilverMat);
      topCap.position.set(sideX, 1.48, 0.44);
      jukeboxGroup.add(topCap);

      const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.15, 16), jukeGlowMat);
      tubeMesh.position.set(sideX, 0.86, 0.44);
      jukeboxGroup.add(tubeMesh);

      for (let ringY of [0.55, 0.85, 1.15]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 16), chromeSilverMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(sideX, ringY, 0.44);
        jukeboxGroup.add(ring);
      }
    }

    const outerNeonArch = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.055, 12, 32, Math.PI), jukeArchMat);
    outerNeonArch.position.set(0, 0.18 + lowerBodyH, 0.44);
    jukeboxGroup.add(outerNeonArch);

    const innerChromeArch = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.02, 10, 32, Math.PI), chromeSilverMat);
    innerChromeArch.position.set(0, 0.18 + lowerBodyH, 0.45);
    jukeboxGroup.add(innerChromeArch);

    const archWindowMat = new THREE.MeshBasicMaterial({ map: createJukeboxArchGraphicTexture(), toneMapped: false });
    const archWindowPlane = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32, 0, Math.PI), archWindowMat);
    archWindowPlane.position.set(0, 0.18 + lowerBodyH, 0.452);
    jukeboxGroup.add(archWindowPlane);

    const crownGroup = new THREE.Group();
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.1), chromeSilverMat);
    crownGroup.add(crownBase);
    const crownGem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 12), jukeArchMat);
    crownGem.position.set(0, 0.04, 0.04);
    crownGroup.add(crownGem);
    crownGroup.position.set(0, 0.18 + lowerBodyH + 0.65, 0.42);
    jukeboxGroup.add(crownGroup);

    const titleStripsMat = new THREE.MeshStandardMaterial({ map: createJukeboxTitleStripsTexture(), roughness: 0.35, metalness: 0.1 });
    const titlePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.44), titleStripsMat);
    titlePanel.position.set(0, 1.25, 0.448);
    titlePanel.rotation.x = -0.16;
    jukeboxGroup.add(titlePanel);

    const titlePanelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.5, 0.04), chromeSilverMat);
    titlePanelFrame.position.set(0, 1.25, 0.435);
    titlePanelFrame.rotation.x = -0.16;
    jukeboxGroup.add(titlePanelFrame);

    for (let k = 0; k < 10; k++) {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.04), new THREE.MeshStandardMaterial({ color: k % 2 === 0 ? 0xd12229 : 0xffffff, roughness: 0.3 }));
      btn.position.set(-0.36 + k * 0.08, 0.98, 0.46);
      jukeboxGroup.add(btn);
    }

    const grilleMat = new THREE.MeshStandardMaterial({ map: createJukeboxShieldGrilleTexture(), roughness: 0.4, metalness: 0.2 });
    const shieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.68), grilleMat);
    shieldMesh.position.set(0, 0.6, 0.45);
    jukeboxGroup.add(shieldMesh);

    const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.74, 0.03), chromeSilverMat);
    shieldTrim.position.set(0, 0.6, 0.438);
    jukeboxGroup.add(shieldTrim);

    const coinEntry = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), chromeSilverMat);
    coinEntry.position.set(-0.5, 0.95, 0.455);
    jukeboxGroup.add(coinEntry);

    // Дополнительная детализация: хромированные канты корпуса, решётка, пузырьки, ролики, номер модели
    [-0.725, 0.725].forEach((ex) => {
      addBox(jukeboxGroup, 0.025, lowerBodyH, 0.025, chromeSilverMat, ex, 0.18 + lowerBodyH / 2, 0.44);
      addBox(jukeboxGroup, 0.025, lowerBodyH, 0.025, chromeSilverMat, ex, 0.18 + lowerBodyH / 2, -0.44);
    });
    addBox(jukeboxGroup, 1.46, 0.03, 0.9, chromeSilverMat, 0, 0.19, 0);
    for (let gx = -5; gx <= 5; gx++) addBox(jukeboxGroup, 0.012, 0.6, 0.012, chromeSilverMat, gx * 0.06, 0.6, 0.462);
    for (let gy = 0; gy < 5; gy++) addBox(jukeboxGroup, 0.7, 0.008, 0.01, chromeSilverMat, 0, 0.34 + gy * 0.13, 0.464);
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false, transparent: true, opacity: 0.85 });
    [-0.64, 0.64].forEach((bx) => {
      for (let k = 0; k < 7; k++) {
        const bub = new THREE.Mesh(new THREE.SphereGeometry(0.012 + (k % 3) * 0.004, 6, 4), bubbleMat);
        bub.position.set(bx + (k % 2 ? 0.02 : -0.02), 0.35 + k * 0.15, 0.5);
        bub.userData.baseY = bub.position.y;
        bub.userData.keep = true;
        jukeboxGroup.add(bub);
        jukeBubbles.push(bub);
      }
    });
    [-0.6, 0.6].forEach((wx) => [-0.35, 0.35].forEach((wz) => addCyl(jukeboxGroup, 0.045, 0.045, 0.03, darkBaseMat, wx, 0.015, wz, 0, 0, Math.PI / 2, 12)));
    const plateCv = document.createElement('canvas');
    plateCv.width = 128; plateCv.height = 32;
    const pctx = plateCv.getContext('2d');
    pctx.fillStyle = '#d9c27a'; pctx.fillRect(0, 0, 128, 32);
    pctx.fillStyle = '#3a2a08'; pctx.font = 'bold 18px Georgia, serif'; pctx.textAlign = 'center'; pctx.fillText('MODEL 1015', 64, 23);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plateCv), metalness: 0.6, roughness: 0.35 }));
    plate.position.set(0, 0.24, 0.462);
    jukeboxGroup.add(plate);

    const jukeLight = new THREE.PointLight(0xff981f, 2.2, 7.5);
    jukeLight.position.set(0, 1.3, 0.85);
    jukeboxGroup.add(jukeLight);
    mergeStaticGroup(jukeboxGroup);

    jukeboxGroup.position.set(-24.2, 0.05, -41.5);
    jukeboxGroup.rotation.y = Math.PI / 2;
    scene.add(jukeboxGroup);

    // ========================================================================
    // [ЗОНА 9B: КРАСНЫЙ АРКАДНЫЙ АВТОМАТ "В АД И БЕЗ МЕНЯ"]
    // ========================================================================
    const arcadeGroup = new THREE.Group();
    const arcadeRedMat = new THREE.MeshStandardMaterial({ color: 0xb5121e, roughness: 0.32, metalness: 0.08 });
    const tMoldingWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f7fb, roughness: 0.25 });
    const blackChassisMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.7 });

    // Боковина классического профиля (вид сбоку): Z — глубина, Y — высота
    const prof = new THREE.Shape();
    prof.moveTo(-0.42, 0);
    prof.lineTo(0.42, 0);
    prof.lineTo(0.42, 0.72);      // фасад до панели управления
    prof.lineTo(0.56, 0.8);       // панель управления
    prof.lineTo(0.5, 0.86);
    prof.lineTo(0.38, 0.92);
    prof.lineTo(0.42, 1.48);      // экран под наклоном
    prof.lineTo(0.5, 1.5);        // козырёк марки
    prof.lineTo(0.5, 1.78);
    prof.lineTo(-0.3, 1.78);
    prof.lineTo(-0.42, 1.6);
    prof.closePath();
    const sideGeo = new THREE.ExtrudeGeometry(prof, { depth: 0.03, bevelEnabled: false });
    const sideArtCv = document.createElement('canvas');
    sideArtCv.width = 128; sideArtCv.height = 256;
    const sactx = sideArtCv.getContext('2d');
    sactx.fillStyle = '#b5121e'; sactx.fillRect(0, 0, 128, 256);
    sactx.strokeStyle = '#ffcf2b'; sactx.lineWidth = 6;
    for (let k = 0; k < 6; k++) { sactx.beginPath(); sactx.moveTo(0, 60 + k * 30); sactx.lineTo(128, 20 + k * 30); sactx.stroke(); }
    const sideArtTex = new THREE.CanvasTexture(sideArtCv);
    sideArtTex.repeat.set(1 / 0.98, 1 / 1.78);
    sideArtTex.offset.set(0.43, 0);
    const sideArtMat = new THREE.MeshStandardMaterial({ map: sideArtTex, roughness: 0.32, metalness: 0.08 });
    [-1, 1].forEach((side) => {
      const panel = new THREE.Mesh(sideGeo, sideArtMat);
      panel.rotation.y = -Math.PI / 2;
      panel.position.set(side * 0.5 + (side > 0 ? 0.03 : 0), 0, 0);
      arcadeGroup.add(panel);
      // T-молдинг по контуру
      const pts = prof.getPoints();
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const strip = addBox(arcadeGroup, 0.045, len, 0.02, tMoldingWhiteMat, side * 0.515, (a.y + b.y) / 2, (a.x + b.x) / 2);
        strip.rotation.set(Math.atan2(b.x - a.x, b.y - a.y), 0, 0);
      }
    });
    // Корпус между боковинами
    addBox(arcadeGroup, 0.97, 0.72, 0.02, arcadeRedMat, 0, 0.36, 0.41);      // фасад
    addBox(arcadeGroup, 0.97, 1.6, 0.02, blackChassisMat, 0, 0.85, -0.41);   // задняя стенка
    addBox(arcadeGroup, 0.97, 0.02, 0.8, blackChassisMat, 0, 1.77, 0.1);     // крыша
    addBox(arcadeGroup, 0.97, 0.12, 0.02, blackChassisMat, 0, 0.06, 0.42);   // цоколь
    for (let v = 0; v < 6; v++) addBox(arcadeGroup, 0.5, 0.012, 0.012, chromeSilverMat, 0, 1.0 + v * 0.06, -0.425); // вентиляция
    // Динамики под маркой
    [-0.28, 0.28].forEach((sx) => {
      addCyl(arcadeGroup, 0.06, 0.06, 0.02, blackChassisMat, sx, 1.47, 0.45, Math.PI / 2 - 0.15, 0, 0, 16);
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02 + r * 0.015, 0.003, 4, 16), chromeSilverMat);
        ring.position.set(sx, 1.47, 0.462);
        ring.rotation.x = -0.15;
        arcadeGroup.add(ring);
      }
    });

    const marqueeMat = new THREE.MeshBasicMaterial({ map: createMarqueeTexture(), toneMapped: false });
    const marqueeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.28), marqueeMat);
    marqueeMesh.position.set(0, 1.62, 0.44);
    marqueeMesh.rotation.x = -0.15;
    arcadeGroup.add(marqueeMesh);

    const crtScreenMat = new THREE.MeshBasicMaterial({ map: createArcadeScreenTexture(), toneMapped: false });
    arcadeScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.64), crtScreenMat);
    arcadeScreenMesh.position.set(0, 1.15, 0.34);
    arcadeScreenMesh.rotation.x = -0.35;
    arcadeGroup.add(arcadeScreenMesh);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.15), blackChassisMat);
    bezel.position.set(0, 1.15, 0.28);
    bezel.rotation.x = -0.35;
    arcadeGroup.add(bezel);

    const controlPanel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.32), new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.3 }));
    controlPanel.position.set(0, 0.78, 0.48);
    controlPanel.rotation.x = 0.25;
    arcadeGroup.add(controlPanel);

    const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), chromeSilverMat);
    stickShaft.position.set(-0.2, 0.86, 0.48);
    arcadeGroup.add(stickShaft);

    const stickBall = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 }));
    stickBall.position.set(-0.2, 0.92, 0.48);
    arcadeGroup.add(stickBall);

    const buttonColors = [0xffffff, 0x111111, 0xd82020];
    for (let btnIdx = 0; btnIdx < 3; btnIdx++) {
      const btnMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 10), new THREE.MeshStandardMaterial({ color: buttonColors[btnIdx], roughness: 0.3 }));
      btnMesh.position.set(0.08 + btnIdx * 0.09, 0.83, 0.48);
      btnMesh.rotation.x = 0.25;
      arcadeGroup.add(btnMesh);
    }

    // Кнопки «1P / 2P START», шайба джойстика, светящиеся приёмники монет
    const startCv = document.createElement('canvas');
    startCv.width = 64; startCv.height = 32;
    const stc = startCv.getContext('2d');
    stc.fillStyle = '#1a1a1a'; stc.fillRect(0, 0, 64, 32);
    stc.fillStyle = '#ffcf2b'; stc.font = 'bold 13px Arial'; stc.textAlign = 'center'; stc.fillText('1P  2P', 32, 21);
    const startLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(startCv) }));
    startLabel.position.set(0.0, 0.83, 0.38);
    startLabel.rotation.x = -Math.PI / 2 + 0.25;
    arcadeGroup.add(startLabel);
    [-0.03, 0.03].forEach((bx) => {
      const sb = addCyl(arcadeGroup, 0.012, 0.012, 0.012, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bx, 0.83, 0.405, 0.25, 0, 0, 10);
      sb.userData.keep = true;
    });
    addCyl(arcadeGroup, 0.03, 0.03, 0.006, blackChassisMat, -0.2, 0.825, 0.48, 0.25, 0, 0, 14);
    for (let b = 0; b < 3; b++) addCyl(arcadeGroup, 0.032, 0.032, 0.008, chromeSilverMat, 0.08 + b * 0.09, 0.818, 0.48, 0.25, 0, 0, 14);
    const coinGlow = new THREE.MeshBasicMaterial({ color: 0xff3322, toneMapped: false });
    [-0.08, 0.08].forEach((cxp) => {
      const g2 = addBox(arcadeGroup, 0.03, 0.04, 0.005, coinGlow, cxp, 0.4, 0.455);
      g2.userData.keep = true;
    });
    addBox(arcadeGroup, 0.06, 0.012, 0.01, chromeSilverMat, 0, 0.26, 0.455);
    const coinDoor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.04), new THREE.MeshStandardMaterial({ color: 0x181a20, metalness: 0.8, roughness: 0.4 }));
    coinDoor.position.set(0, 0.36, 0.43);
    arcadeGroup.add(coinDoor);

    for (let slotX of [-0.08, 0.08]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.02), chromeSilverMat);
      slot.position.set(slotX, 0.48, 0.45);
      arcadeGroup.add(slot);
    }

    arcadeScreenMesh.userData.keep = true;
    mergeStaticGroup(arcadeGroup);
    const arcadeLight = new THREE.PointLight(0xff2a3a, 1.6, 5.5);
    arcadeLight.position.set(0, 1.2, 0.65);
    arcadeGroup.add(arcadeLight);

    arcadeGroup.position.set(-24.2, 0.05, -44.5);
    arcadeGroup.rotation.y = Math.PI / 2;
    scene.add(arcadeGroup);

    // ========================================================================
    // [ЗОНА 5 & 10: СТАРЫЕ СУНДУКИ И КОМОДЫ]
    // ========================================================================
    const chestWoodTexMat = new THREE.MeshStandardMaterial({ map: createChestWoodTexture(), roughness: 0.65, metalness: 0.1 });
    const ironBandMat = new THREE.MeshStandardMaterial({ color: 0x22242a, metalness: 0.85, roughness: 0.4 });
    const steelRivetMat = new THREE.MeshStandardMaterial({ color: 0xa8b0bd, metalness: 0.95, roughness: 0.2 });
    const antiqueWoodCommodeMat = new THREE.MeshStandardMaterial({ color: 0x5a2810, roughness: 0.55 });
    const brassHardwareMat = new THREE.MeshStandardMaterial({ color: 0xc89b3c, metalness: 0.9, roughness: 0.25 });

    function addTrunk(x, z, rotY = 0, scale = 1.0) {
      const g = new THREE.Group();
      const w = 1.5 * scale, d = 0.95 * scale, hBase = 0.65 * scale, rDome = d / 2;

      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, hBase, d), chestWoodTexMat);
      baseMesh.position.y = 0.08 * scale + hBase / 2;
      baseMesh.castShadow = true;
      g.add(baseMesh);

      for (let nx of [-w / 2 + 0.08 * scale, w / 2 - 0.08 * scale]) {
        for (let nz of [-d / 2 + 0.08 * scale, d / 2 - 0.08 * scale]) {
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.08 * scale, 0.14 * scale), chestWoodTexMat);
          foot.position.set(nx, 0.04 * scale, nz);
          g.add(foot);
        }
      }

      const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(rDome, rDome, w, 24, 1, false, 0, Math.PI), chestWoodTexMat);
      lidMesh.rotation.z = Math.PI / 2;
      lidMesh.position.set(0, 0.08 * scale + hBase, 0);
      lidMesh.castShadow = true;
      g.add(lidMesh);

      const middleRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03 * scale, 0.04 * scale, d + 0.03 * scale), ironBandMat);
      middleRim.position.y = 0.08 * scale + hBase;
      g.add(middleRim);

      const bottomRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03 * scale, 0.04 * scale, d + 0.03 * scale), ironBandMat);
      bottomRim.position.y = 0.08 * scale + 0.02 * scale;
      g.add(bottomRim);

      const bandPositions = [-w * 0.45, -w * 0.18, 0, w * 0.18, w * 0.45];
      bandPositions.forEach((bx) => {
        const archBand = new THREE.Mesh(new THREE.TorusGeometry(rDome + 0.01 * scale, 0.02 * scale, 8, 24, Math.PI), ironBandMat);
        archBand.position.set(bx, 0.08 * scale + hBase, 0);
        archBand.rotation.y = Math.PI / 2;
        g.add(archBand);

        const vBandF = new THREE.Mesh(new THREE.BoxGeometry(0.04 * scale, hBase, 0.02 * scale), ironBandMat);
        vBandF.position.set(bx, 0.08 * scale + hBase / 2, d / 2 + 0.01 * scale);
        g.add(vBandF);

        for (let ry of [0.15, 0.35, 0.55]) {
          const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.016 * scale, 8, 8), steelRivetMat);
          rivet.position.set(bx, 0.08 * scale + ry * scale, d / 2 + 0.022 * scale);
          g.add(rivet);
        }
      });

      const haspMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08 * scale, 0.22 * scale, 0.03 * scale), ironBandMat);
      haspMesh.position.set(0, 0.08 * scale + hBase - 0.05 * scale, d / 2 + 0.025 * scale);
      g.add(haspMesh);

      const padlockBody = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.08 * scale, 0.035 * scale), steelRivetMat);
      padlockBody.position.set(0, 0.08 * scale + hBase - 0.14 * scale, d / 2 + 0.04 * scale);
      g.add(padlockBody);

      const padlockShackle = new THREE.Mesh(new THREE.TorusGeometry(0.03 * scale, 0.009 * scale, 6, 12, Math.PI), ironBandMat);
      padlockShackle.position.set(0, 0.08 * scale + hBase - 0.09 * scale, d / 2 + 0.04 * scale);
      g.add(padlockShackle);

      const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.06 * scale, 0.02 * scale), ironBandMat);
      topHandle.position.set(0, 0.08 * scale + hBase + rDome + 0.03 * scale, 0);
      g.add(topHandle);

      // Кованые уголки, кольца-ручки по бокам, скважина замка, кожаные ремни на крышке
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
        addBox(g, 0.12 * scale, 0.12 * scale, 0.012 * scale, ironBandMat, sx * (w / 2 - 0.05 * scale), 0.08 * scale + hBase - 0.08 * scale, sz * (d / 2 + 0.006 * scale));
        addBox(g, 0.012 * scale, 0.12 * scale, 0.12 * scale, ironBandMat, sx * (w / 2 + 0.006 * scale), 0.08 * scale + hBase - 0.08 * scale, sz * (d / 2 - 0.05 * scale));
        addBox(g, 0.12 * scale, 0.1 * scale, 0.012 * scale, ironBandMat, sx * (w / 2 - 0.05 * scale), 0.08 * scale + 0.07 * scale, sz * (d / 2 + 0.006 * scale));
        const nail = new THREE.Mesh(new THREE.SphereGeometry(0.012 * scale, 6, 4), steelRivetMat);
        nail.position.set(sx * (w / 2 - 0.05 * scale), 0.08 * scale + hBase - 0.08 * scale, sz * (d / 2 + 0.014 * scale));
        g.add(nail);
      });
      [-1, 1].forEach((sx) => {
        addBox(g, 0.02 * scale, 0.08 * scale, 0.1 * scale, ironBandMat, sx * (w / 2 + 0.01 * scale), 0.08 * scale + hBase * 0.7, 0);
        const ringH = new THREE.Mesh(new THREE.TorusGeometry(0.05 * scale, 0.009 * scale, 6, 14), ironBandMat);
        ringH.position.set(sx * (w / 2 + 0.025 * scale), 0.08 * scale + hBase * 0.58, 0);
        ringH.rotation.y = Math.PI / 2;
        g.add(ringH);
      });
      addBox(g, 0.012 * scale, 0.03 * scale, 0.006 * scale, dmat('keyhole', { color: 0x050505 }), 0, 0.08 * scale + hBase - 0.15 * scale, d / 2 + 0.06 * scale);
      const leather = dmat('trunkLeather', { color: 0x3a2214, roughness: 0.85 });
      [-w * 0.32, w * 0.32].forEach((lx) => {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(rDome + 0.02 * scale, 0.012 * scale, 4, 20, Math.PI), leather);
        strap.scale.set(1, 1, 3.5);
        strap.position.set(lx, 0.08 * scale + hBase, 0);
        strap.rotation.y = Math.PI / 2;
        g.add(strap);
        addBox(g, 0.05 * scale, 0.04 * scale, 0.02 * scale, brassHardwareMat, lx, 0.08 * scale + hBase - 0.03 * scale, d / 2 + 0.03 * scale);
      });

      mergeStaticGroup(g);

      g.position.set(x, 0.05, z);
      g.rotation.y = rotY;
      scene.add(g);
    }

    function addDetailedCommode(x, z, rotY = 0) {
      const g = new THREE.Group();
      const w = 2.1, d = 0.95, h = 1.35;

      const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.16, d), antiqueWoodCommodeMat);
      bodyMesh.position.y = 0.1 + (h - 0.16) / 2;
      bodyMesh.castShadow = true;
      g.add(bodyMesh);

      const topSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.06, d + 0.1), antiqueWoodCommodeMat);
      topSlab.position.y = h;
      topSlab.castShadow = true;
      g.add(topSlab);

      const topBevel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.03, d + 0.06), antiqueWoodCommodeMat);
      topBevel.position.y = h - 0.045;
      g.add(topBevel);

      const plinthMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.04), antiqueWoodCommodeMat);
      plinthMesh.position.y = 0.07;
      g.add(plinthMesh);

      for (let nx of [-w / 2 + 0.09, w / 2 - 0.09]) {
        for (let nz of [-d / 2 + 0.09, d / 2 - 0.09]) {
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.16), antiqueWoodCommodeMat);
          foot.position.set(nx, 0.035, nz);
          g.add(foot);
        }
      }

      const facadeMat = new THREE.MeshStandardMaterial({ map: createCommodeFacadeTexture(), roughness: 0.45, metalness: 0.15 });
      const facadePlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.28), facadeMat);
      facadePlane.position.set(0, 0.1 + (h - 0.16) / 2 - 0.01, d / 2 + 0.005);
      g.add(facadePlane);

      for (let colX of [-w / 2 + 0.05, w / 2 - 0.05]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h - 0.32, 16), antiqueWoodCommodeMat);
        pillar.position.set(colX, 0.1 + (h - 0.16) / 2 - 0.02, d / 2 + 0.01);
        g.add(pillar);

        for (let py of [-0.3, 0, 0.3]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 16), antiqueWoodCommodeMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(colX, 0.1 + (h - 0.16) / 2 + py, d / 2 + 0.01);
          g.add(ring);
        }
      }

      for (let rx of [-0.48, 0.48]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 12), brassHardwareMat);
        knob.position.set(rx, h - 0.22, d / 2 + 0.025);
        g.add(knob);
      }

      for (let ry of [0.88, 0.62, 0.36]) {
        const pullBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.025), brassHardwareMat);
        pullBar.position.set(0, ry, d / 2 + 0.025);
        g.add(pullBar);
      }

      // Накладные филёнки ящиков с профилем, скважины, точёные ножки-«булочки», резной фартук
      for (let ry of [0.88, 0.62, 0.36]) {
        addBox(g, w - 0.34, 0.2, 0.02, antiqueWoodCommodeMat, 0, ry, d / 2 + 0.012);
        addBox(g, w - 0.4, 0.15, 0.012, dmat('commodeInset', { color: 0x4a200c, roughness: 0.5 }), 0, ry, d / 2 + 0.024);
        addBox(g, 0.04, 0.05, 0.006, brassHardwareMat, 0, ry + 0.045, d / 2 + 0.03);
        addCyl(g, 0.006, 0.006, 0.004, dmat('keyhole', { color: 0x050505 }), 0, ry + 0.05, d / 2 + 0.034, Math.PI / 2, 0, 0, 8);
        [-0.11, 0.11].forEach((bx) => addCyl(g, 0.014, 0.014, 0.03, brassHardwareMat, bx, ry, d / 2 + 0.035, Math.PI / 2, 0, 0, 10));
      }
      const apron = new THREE.Shape();
      apron.moveTo(-w / 2 + 0.1, 0);
      apron.lineTo(w / 2 - 0.1, 0);
      apron.bezierCurveTo(w / 2 - 0.3, -0.08, 0.3, -0.02, 0.15, -0.09);
      apron.bezierCurveTo(0.05, -0.12, -0.05, -0.12, -0.15, -0.09);
      apron.bezierCurveTo(-0.3, -0.02, -w / 2 + 0.3, -0.08, -w / 2 + 0.1, 0);
      const apronMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(apron, { depth: 0.03, bevelEnabled: false }), antiqueWoodCommodeMat);
      apronMesh.position.set(0, 0.18, d / 2 - 0.02);
      g.add(apronMesh);
      for (let nx of [-w / 2 + 0.09, w / 2 - 0.09]) {
        for (let nz of [-d / 2 + 0.09, d / 2 - 0.09]) {
          const bun = lathe([[0, 0], [0.05, 0], [0.085, 0.03], [0.07, 0.06], [0.05, 0.075], [0, 0.075]], antiqueWoodCommodeMat, 12);
          bun.position.set(nx, -0.005, nz);
          g.add(bun);
        }
      }
      addCandelabra(g, 0.6, h + 0.03, 0.1, 1, 1.0);

      mergeStaticGroup(g);

      const cLight = new THREE.PointLight(0xffaa33, 1.5, 6.5);
      cLight.position.set(x + 0.6, h + 0.45, z);
      scene.add(cLight);
      candleLights.push(cLight);

      g.position.set(x, 0.05, z);
      g.rotation.y = rotY;
      scene.add(g);
    }

    addDetailedCommode(-13.5, -27.6, Math.PI); // Item 1 -> notes/1.txt
    addTrunk(-11.0, -27.6, Math.PI, 1.05);     // Item 2 -> notes/2.txt
    addTrunk(-8.8, -27.6, Math.PI, 0.92);      // Item 3 -> notes/3.txt

    addDetailedCommode(21.0, -27.6, Math.PI); // Item 4 -> notes/4.txt
    addTrunk(23.5, -27.6, Math.PI, 1.1);       // Item 5 -> notes/5.txt
    addDetailedCommode(26.2, -27.6, Math.PI); // Item 6 -> notes/6.txt
    addTrunk(28.8, -27.6, Math.PI, 1.0);       // Item 7 -> notes/7.txt
    addTrunk(31.0, -27.6, Math.PI, 0.85);      // Item 8 -> notes/8.txt

    // Двухсторонняя стойка комиксов
    createComicStand(scene);

    // [НОВОЕ] Катана на полу и электрогитара
    createFloorKatana(scene);
    createFloorElectricGuitar(scene);

    // Чёрный терменвокс и преобразователь голоса у восточного шкафа
    createTheremin(scene);
    createVoiceBox(scene);

    // ========================================================================
    // [22 КАРТИНЫ ИЗ ПАПКИ PICS/ (1.png - 22.png)]
    // ========================================================================
    const frameDarkMat = new THREE.MeshStandardMaterial({ color: 0x16100b, roughness: 0.6 });
    const frameDarkInner = new THREE.MeshStandardMaterial({ color: 0x3a2a14, roughness: 0.5, metalness: 0.4 });

    function addGalleryPainting(picIndex, w, h, x, y, z, rotY, isGold = true) {
      const g = new THREE.Group();

      const frame = buildOrnateFrame(w - 0.12, h - 0.12, isGold ? frameGoldMat : frameDarkMat, isGold ? frameGoldDark : frameDarkInner, 0.06, false);
      frame.scale.setScalar(1.0);
      mergeStaticGroup(frame);
      frame.position.z = -0.01;
      g.add(frame);

      const pMat = new THREE.MeshBasicMaterial({
        map: createPictureFallbackTexture(picIndex),
        toneMapped: false,
        side: THREE.FrontSide
      });

      texLoader.load(
        `pics/${picIndex}.png`,
        function (loadedTex) {
          if ('colorSpace' in loadedTex) loadedTex.colorSpace = THREE.SRGBColorSpace;
          else loadedTex.encoding = THREE.sRGBEncoding;
          loadedTex.generateMipmaps = true;
          loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          loadedTex.wrapS = THREE.ClampToEdgeWrapping;
          loadedTex.wrapT = THREE.ClampToEdgeWrapping;
          loadedTex.needsUpdate = true;

          pMat.map = loadedTex;
          pMat.needsUpdate = true;
        },
        undefined,
        function (err) {
          console.warn(`[RoomLibrary] pics/${picIndex}.png не найден, активен плейсхолдер:`, err);
        }
      );

      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), pMat);
      pMesh.position.z = 0.04;
      pMesh.userData.picIndex = picIndex;
      g.add(pMesh);
      paintingHitMeshes.push(pMesh);

      g.position.set(x, y, z);
      g.rotation.y = rotY;
      scene.add(g);
      paintingGroups.push(g);
    }

    addGalleryPainting(1, 2.3, 2.9, -6.8, 4.3, cz - 11.0 + 0.08, 0, true);
    addGalleryPainting(2, 2.1, 2.7, -3.2, 4.3, cz - 11.0 + 0.08, 0, false);
    addGalleryPainting(3, 2.0, 2.5, 0.4, 4.3, cz - 11.0 + 0.08, 0, true);

    addGalleryPainting(4, 2.2, 2.8, 14.8, 4.3, cz - 11.0 + 0.08, 0, false);
    addGalleryPainting(5, 2.4, 3.0, 19.5, 4.3, cz - 11.0 + 0.08, 0, true);
    addGalleryPainting(6, 2.2, 2.8, 24.2, 4.3, cz - 11.0 + 0.08, 0, false);
    addGalleryPainting(7, 2.3, 2.9, 28.8, 4.3, cz - 11.0 + 0.08, 0, true);

    addGalleryPainting(8,  2.2, 2.0, 17.5, 4.6, -27.15, Math.PI, false);
    addGalleryPainting(9,  2.2, 2.0, 22.4, 4.6, -27.15, Math.PI, true);
    addGalleryPainting(10, 2.2, 2.0, 27.2, 4.6, -27.15, Math.PI, false);
    addGalleryPainting(11, 2.2, 2.0, 32.2, 4.6, -27.15, Math.PI, true);

    addGalleryPainting(12, 2.2, 2.8, 2.0, 4.2, -27.15, Math.PI, true);
    addGalleryPainting(13, 2.2, 2.8, 5.8, 4.2, -27.15, Math.PI, false);

    addGalleryPainting(14, 2.3, 2.5, -13.6, 4.6, -27.15, Math.PI, false);
    addGalleryPainting(15, 2.2, 2.4, -9.6,  4.6, -27.15, Math.PI, true);

    addGalleryPainting(16, 2.3, 3.0, -24.9, 4.8, -46.8, Math.PI / 2, true);
    addGalleryPainting(17, 2.1, 2.6, -24.9, 1.8, -46.8, Math.PI / 2, false);
    addGalleryPainting(18, 2.3, 3.0, -24.9, 4.9, -38.5, Math.PI / 2, true);
    addGalleryPainting(19, 2.3, 3.0, -24.9, 4.9, -31.5, Math.PI / 2, false);
    addGalleryPainting(20, 2.1, 2.6, -24.9, 1.8, -31.5, Math.PI / 2, true);

    addGalleryPainting(21, 2.4, 3.0, 33.5, 4.3, cz - 11.0 + 0.08, 0, true);
    addGalleryPainting(22, 2.3, 2.9, 37.6, 4.3, cz - 11.0 + 0.08, 0, false);

    // Осколки посуды
    const plateTex = createBrokenPlateTexture();
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, transparent: true, roughness: 0.25 });
    for (let i = 0; i < 30; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), plateMat);
      p.rotation.x = -Math.PI / 2;
      p.rotation.z = Math.random() * Math.PI * 2;
      p.position.set(cx + (Math.random() - 0.5) * 26.0, 0.062, cz + (Math.random() - 0.5) * 11.0);
      scene.add(p);
    }

    // Освещение зала
    const centerChandelier = new THREE.PointLight(0xffdfa8, 2.8, 35);
    centerChandelier.position.set(cx, 6.2, cz);
    scene.add(centerChandelier);

    const sideLight1 = new THREE.PointLight(0xffdfa8, 2.0, 26);
    sideLight1.position.set(cx - 18, 5.8, cz);
    scene.add(sideLight1);

    const sideLight2 = new THREE.PointLight(0xffdfa8, 2.0, 26);
    sideLight2.position.set(cx + 18, 5.8, cz);
    scene.add(sideLight2);

    // Кованые кольцевые люстры со свечами (свет — уже существующие источники выше)
    function addChandelier(x, z, ringR, candles) {
      const ch = new THREE.Group();
      const iron = dmat('chandelierIron', { color: 0x14151a, metalness: 0.75, roughness: 0.45 });
      const chainY0 = roomH - 0.05;
      for (let k = 0; k < 10; k++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 4, 10), iron);
        link.position.set(0, chainY0 - k * 0.06, 0);
        link.rotation.y = k % 2 ? Math.PI / 2 : 0;
        ch.add(link);
      }
      const hubY = chainY0 - 0.7;
      const hub = lathe([[0, 0], [0.09, 0.02], [0.06, 0.08], [0.04, 0.18], [0.07, 0.26], [0, 0.3]], iron, 12);
      hub.position.set(0, hubY - 0.3, 0);
      ch.add(hub);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.025, 6, 32), iron);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = hubY - 0.35;
      ch.add(ring);
      for (let k = 0; k < candles; k++) {
        const a = (k / candles) * Math.PI * 2;
        const rx = Math.cos(a) * ringR, rz = Math.sin(a) * ringR;
        const dir = new THREE.Vector3(rx, -0.35, rz);
        const arm = addCyl(ch, 0.01, 0.01, dir.length(), iron, rx / 2, hubY - 0.175, rz / 2);
        arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        addCyl(ch, 0.03, 0.02, 0.03, iron, rx, hubY - 0.33, rz);
        addCandle(ch, rx, hubY - 0.315, rz, 0.15, 0.02);
        const drip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 6), iron);
        drip.position.set(rx, hubY - 0.39, rz);
        drip.rotation.x = Math.PI;
        ch.add(drip);
      }
      mergeStaticGroup(ch);
      ch.position.set(x, 0, z);
      scene.add(ch);
    }
    addChandelier(cx, cz, 0.9, 10);
    addChandelier(cx - 18, cz, 0.6, 6);
    addChandelier(cx + 18, cz, 0.6, 6);

    ensureUI();
    registerAllColliders();
    sceneRef = scene;
    if (window.MemoryManager) window.MemoryManager.onAwaken(awaken);
  }

  // ==========================================================================
  // ВЗАИМОДЕЙСТВИЕ [E]
  // ==========================================================================
  function onInteract(controls) {
    if (isNoteOpen) {
      closeNote(controls);
      return true;
    }
    if (isComicOpen) {
      closeComic(controls);
      return true;
    }
    if (isJukeboxOpen) {
      closeJukebox(controls);
      return true;
    }
    if (isVoiceBoxOpen) {
      closeVoiceBox(controls);
      return true;
    }

    startVideoOnUserGesture();

    if (!hoveredObject) return false;
    ensureUI();

    const obj = hoveredObject;
    if (window.MemoryManager) {
      if (obj.id === 'painting') window.MemoryManager.recall('lib:painting' + obj.picIndex);
      else if (obj.id !== 'point_6_void') window.MemoryManager.recall('lib:' + obj.id);
    }

    // Арка-портал после пробуждения: шаг в другую локацию
    if (obj.id === 'point_6_void' && awakened && window.MetroStation) {
      if (uiPrompt) uiPrompt.style.display = 'none';
      window.MetroStation.enter(controls);
      return true;
    }

    // Картина галереи: надпись из notes2/<номер>.txt
    if (obj.id === 'painting') {
      showPaintingCaption(obj.picIndex);
      return true;
    }

    // Взаимодействие с музыкальным автоматом Wurlitzer
    if (obj.isJukebox) {
      openJukebox(controls);
      return true;
    }

    if (obj.isVoiceBox) {
      openVoiceBox(controls);
      return true;
    }

    // Терменвокс: каждый раз звук ter.mp3 с начала, надпись — ниже, как у остальных предметов
    if (obj.id === 'point_10_theremin') playTheremin();

    // Взаимодействие со стойкой комиксов (com1 или com2)
    if (obj.comicFolder !== undefined) {
      openComic(obj.comicFolder, controls);
      return true;
    }

    // Взаимодействие с новыми заметками по файлу (dnote1..9, box.txt)
    if (obj.noteFile !== undefined) {
      openNote(obj.noteFile, controls, obj.noteTitle || obj.title);
      return true;
    }

    // Взаимодействие со старыми сундуками и комодами (1..8)
    if (obj.noteIndex !== undefined) {
      openNote(obj.noteIndex, controls);
      return true;
    }

    if (obj.id === 'point_9b_arcade') {
      openArcadeGame(controls);
      return true;
    }

    // [12] Катана: выбор «Осмотреть» / «Окунуться в АД»
    if (obj.isKatana) {
      openKatanaMenu(obj, controls);
      return true;
    }

    // Включение / выключение электрофона «Юность-301» (НЕ ТРОГАЕМ)
    if (obj.id === 'point_8_gramophone') {
      if (!isGramophonePlaying) {
        if (gramophoneAudio) {
          gramophoneAudio.currentTime = 0;
          gramophoneAudio.play().then(() => {
            isGramophonePlaying = true;
            if (tonearmGroup) tonearmGroup.rotation.y = -0.32;
          }).catch(() => {});
        }
      } else {
        if (gramophoneAudio) {
          gramophoneAudio.pause();
          isGramophonePlaying = false;
          if (tonearmGroup) tonearmGroup.rotation.y = 0.15;
        }
      }
    }

    if (uiSubBox && uiSubTitle && uiSubText && obj.phrase) {
      uiSubTitle.textContent = obj.title;
      uiSubText.textContent = `«${obj.phrase}»`;
      uiSubBox.style.display = 'block';

      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, 8500);
    }
    return true;
  }

  // Надпись к картине — в том же окне субтитров, что и у ожившего портрета (видео)
  function showPaintingCaption(picIndex) {
    ensureUI();
    const show = (text) => {
      if (!uiSubBox || !uiSubTitle || !uiSubText) return;
      uiSubTitle.textContent = `КАРТИНА №${picIndex}`;
      uiSubText.textContent = `«${text}»`;
      uiSubBox.style.display = 'block';
      if (activeSpeechTimer) clearTimeout(activeSpeechTimer);
      // Длинным подписям — больше времени на чтение
      const ms = Math.min(25000, 8500 + text.length * 45);
      activeSpeechTimer = setTimeout(() => {
        if (uiSubBox) uiSubBox.style.display = 'none';
      }, ms);
    };
    if (paintingCaptionCache[picIndex] !== undefined) {
      show(paintingCaptionCache[picIndex]);
      return;
    }
    fetch(`notes2/${picIndex}.txt`)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then((txt) => {
        const clean = txt.trim();
        paintingCaptionCache[picIndex] = clean;
        show(clean);
      })
      .catch((err) => {
        console.warn(`[RoomLibrary] Нет подписи notes2/${picIndex}.txt:`, err);
        show('Подпись под картиной стёрлась...');
      });
  }

  // ==========================================================================
  // АПДЕЙТ КАДРА
  // ==========================================================================
  function update(delta, time, camera) {
    if (!collidersRegistered || !window.WallBoxes || !window.WallBoxes.some(b => b._isLibraryMarker)) {
      registerAllColliders();
    }

    // ИНТЕГРАЦИЯ VideoOptimizer:
    // 1) managePlayback приостанавливает декодер, если игрок дальше 30 м (снимает нагрузку с hardware decoder).
    // 2) videoSync.update() копирует кадр в VRAM ТОЛЬКО когда декодер выдал новый кадр (rVFC), а не 60–144 раза/сек.
    if (camera && videoEl && videoScreenPos) {
      const isNearVideo = window.VideoOptimizer.managePlayback(videoEl, videoScreenPos, camera, 30.0);
      if (isNearVideo && videoSync) {
        videoSync.update();
      }
    }

    // Вращение пластинки «Юность-301»
    if (isGramophonePlaying && vinylRecordMesh) {
      vinylRecordMesh.rotation.z += delta * 3.45;
    }

    if (cosmicMat && cosmicMat.map) {
      cosmicMat.map.offset.y += delta * (awakened ? 0.05 : 0.01);
    }
    if (awakened && camera) updateAwakened(delta, time, camera);

    // Призрачное свечение терменвокса сильнее, пока он звучит; индикаторы преобразователя голоса
    const thereminOn = thereminAudio && !thereminAudio.paused && !thereminAudio.ended;
    if (thereminGlowMats.length) {
      const wave = 0.5 + 0.5 * Math.sin(time * (thereminOn ? 0.012 : 0.002));
      const o = thereminOn ? 0.25 + wave * 0.35 : 0.06 + wave * 0.06;
      thereminGlowMats[0].opacity = o;
      thereminGlowMats[1].opacity = o * 0.8;
      if (thereminLight) thereminLight.intensity = thereminOn ? 0.6 + wave * 0.9 : 0;
    }
    if (voiceLedMat) {
      const on = isVoicePlaying();
      const flick = on ? 0.6 + Math.random() * 0.4 : 0.25 + 0.15 * Math.sin(time * 0.003);
      voiceLedMat.color.setRGB(on ? flick : flick * 0.6, on ? 0.08 : 0.02, on ? 0.05 : 0.02);
      voiceSlotMat.color.setRGB(0.1 * flick, (on ? 0.9 : 0.35) * flick, 0.25 * flick);
      if (isVoiceBoxOpen) {
        const bars = document.querySelectorAll('#voicebox-bars i');
        for (let i = 0; i < bars.length; i++) {
          bars[i].style.height = (on ? 15 + Math.random() * 85 : 6 + 4 * Math.sin(time * 0.004 + i)) + '%';
        }
        const mode = document.getElementById('voicebox-mode');
        if (mode && !on && voiceIndex >= 0 && mode.textContent.indexOf('ГОТОВ') < 0) {
          mode.textContent = `ГОЛОС ${voiceIndex + 1} / ${VOICE_FILES.length} — ГОТОВ`;
        }
      }
    }

    // Пульсация неона автомата Wurlitzer
    if (jukeGlowMat && jukeArchMat) {
      const pulseSpeed = isJukeboxPlaying ? 0.008 : 0.003;
      const pulse = 0.88 + Math.sin(time * pulseSpeed) * 0.12;
      jukeGlowMat.color.setRGB(1.0 * pulse, 0.72 * pulse, 0.3 * pulse);
      jukeArchMat.color.setRGB(1.0 * pulse, 0.22 * pulse, 0.15 * pulse);
    }

    candleLights.forEach((l) => {
      l.intensity = (1.6 + Math.sin(time * 0.015) * 0.22 + (Math.random() > 0.9 ? 0.35 : 0)) * libDim;
    });
    // Мерцание огоньков свечей и пузырьки в трубках джукбокса — только когда игрок рядом с залом
    if (camera && camera.position.z < -20.0) {
      for (let i = 0; i < candleFlames.length; i++) {
        const f = candleFlames[i];
        f.scale.y = 2.0 + Math.sin(time * 0.02 + i * 1.7) * 0.25 + Math.random() * 0.15;
      }
      for (let i = 0; i < jukeBubbles.length; i++) {
        const b = jukeBubbles[i];
        const speed = isJukeboxPlaying ? 0.00035 : 0.00012;
        b.position.y = 0.35 + ((b.userData.baseY - 0.35 + time * speed) % 1.05);
      }
    }

    if (camera && !isArcadeGameOpen && !isNoteOpen && !isComicOpen && !isJukeboxOpen && !isVoiceBoxOpen) {
      ensureUI();
      const cp = camera.position;

      // 1. Позиционное затухание электрофона «Юность-301»
      if (gramophoneAudio && isGramophonePlaying) {
        const d = cp.distanceTo(gramophonePos);
        const minDist = 2.5;
        const maxDist = 8.5;
        if (d <= minDist) gramophoneAudio.volume = 1.0;
        else if (d < maxDist) gramophoneAudio.volume = Math.max(0, 1.0 - (d - minDist) / (maxDist - minDist));
        else gramophoneAudio.volume = 0;
      }

      // 1б. Терменвокс и преобразователь голоса слышны только рядом с ними
      if (thereminOn) thereminAudio.volume = proximityVolume(cp.distanceTo(thereminPos), 2.5, 9.0);
      if (isVoicePlaying()) voiceAudio.volume = proximityVolume(cp.distanceTo(voiceBoxPos), 2.5, 9.0);

      // 2. Позиционное затухание автомата Wurlitzer Jukebox
      if (jukeboxAudio && isJukeboxPlaying && !jukeboxAudio.paused) {
        const dj = cp.distanceTo(jukeboxPos);
        const minDistJ = 2.5; // До 2.5 метров полная громкость 100%
        const maxDistJ = 11.0; // Дальше 11 метров плавно спадает до нуля
        if (dj <= minDistJ) {
          jukeboxAudio.volume = 1.0;
        } else if (dj < maxDistJ) {
          jukeboxAudio.volume = Math.max(0, 1.0 - (dj - minDistJ) / (maxDistJ - minDistJ));
        } else {
          jukeboxAudio.volume = 0;
        }
      }

      if (cp.x < -25.0 || cp.x > 40.0 || cp.z < -49.0 || cp.z > -27.0) {
        hoveredObject = null;
        if (uiPrompt) uiPrompt.style.display = 'none';
        return;
      }

      let closestDist = Infinity;
      let closestObj = null;

      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      camDir.y = 0;
      camDir.normalize();

      for (let i = 0; i < INTERACT_OBJECTS.length; i++) {
        const item = INTERACT_OBJECTS[i];
        const dx = item.pos.x - cp.x;
        const dz = item.pos.z - cp.z;
        const distXZ = Math.sqrt(dx * dx + dz * dz);

        if (distXZ <= item.radius) {
          const toObj = new THREE.Vector3(dx, 0, dz).normalize();
          const dot = camDir.dot(toObj);

          if ((dot > 0.35 || distXZ < 1.8) && distXZ < closestDist) {
            closestDist = distXZ;
            closestObj = item;
          }
        }
      }

      // Картины висят высоко и рядом друг с другом — выбираем лучом взгляда.
      // Если игрок смотрит вверх на картину, она важнее сундука/комода под ней.
      if (paintingHitMeshes.length) {
        paintingRaycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const hit = paintingRaycaster.intersectObjects(paintingHitMeshes, false)[0];
        if (hit) {
          const lookY = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).y;
          if (!closestObj || lookY > 0.12) {
            const idx = hit.object.userData.picIndex;
            closestObj = paintingTargets[idx] || (paintingTargets[idx] = {
              id: 'painting', picIndex: idx, title: `КАРТИНА №${idx}`, promptText: '[ E ] ВСМОТРЕТЬСЯ В КАРТИНУ'
            });
          }
        }
      }

      if (closestObj) {
        hoveredObject = closestObj;
        if (uiPrompt) {
          uiPrompt.textContent = closestObj.promptText;
          uiPrompt.style.display = 'block';
        }
      } else {
        hoveredObject = null;
        if (uiPrompt) uiPrompt.style.display = 'none';
      }
    }
  }

  function proximityVolume(d, minDist, maxDist) {
    if (d <= minDist) return 1.0;
    if (d >= maxDist) return 0;
    return 1.0 - (d - minDist) / (maxDist - minDist);
  }

  function makeVideo(src) {
    const v = document.createElement('video');
    v.src = src;
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.style.display = 'none';
    document.body.appendChild(v);
    return v;
  }

  // Маска с мягкими краями; v0..v1 — обрезка чёрных полос кадра 4:3
  function softMask(w, h, ellipse) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const g = ellipse
      ? ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.15, w / 2, h / 2, Math.min(w, h) * 0.5)
      : ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.55);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.7, ellipse ? '#bbb' : '#fff');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return new THREE.CanvasTexture(cv);
  }

  function buildSnowProjections(scene) {
    snowGroup = new THREE.Group();
    snowVideo = makeVideo('snow.mp4');
    const t1 = new THREE.VideoTexture(snowVideo);
    t1.encoding = THREE.sRGBEncoding;
    t1.repeat.set(1, 0.75);      // кадр 640x480 с чёрными полосами → видимая часть 16:9
    t1.offset.set(0, 0.125);
    snowSync = window.VideoOptimizer.registerTexture(snowVideo, t1);
    const screenMat = new THREE.MeshBasicMaterial({
      map: t1, alphaMap: softMask(256, 144, false), transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    screenMat.color.setRGB(1.3, 1.35, 1.5);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.15), screenMat);
    screen.position.copy(snowScreenPos);
    screen.rotation.y = -0.45;   // развёрнута к центру зала
    snowGroup.add(screen);

    snowFloorVideo = makeVideo('snow2.mp4');
    const t2 = new THREE.VideoTexture(snowFloorVideo);
    t2.encoding = THREE.sRGBEncoding;
    t2.repeat.set(1, 0.75);
    t2.offset.set(0, 0.125);
    snowFloorSync = window.VideoOptimizer.registerTexture(snowFloorVideo, t2);
    const floorMat = new THREE.MeshBasicMaterial({
      map: t2, alphaMap: softMask(256, 144, true), transparent: true, opacity: 0.92, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false
    });
    const floorGeo = new THREE.CircleGeometry(2.6, 40);
    floorGeo.scale(1.78, 1.0, 1.0);
    // UV круга → 0..1 по габаритам эллипса (для обрезки кадра через repeat/offset)
    const uv = floorGeo.attributes.uv, pos = floorGeo.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / (2.6 * 1.78 * 2) + 0.5, pos.getY(k) / (2.6 * 2) + 0.5);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.copy(snowFloorPos);
    snowGroup.add(floorMesh);
    scene.add(snowGroup);
  }

  let sceneRef = null;
  // Наклон в плоскости стены 3–10° и небольшой сдвиг — как после небольшого землетрясения.
  // Зависит только от номера картины, поэтому после перезагрузки картины висят так же.
  function tiltLikeAfterQuake(group, i) {
    const r1 = Math.abs(Math.sin(i * 12.9898 + 7.3) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233 + 2.9) * 12345.6789) % 1;
    const deg = (3 + r1 * 7) * (r2 > 0.5 ? 1 : -1);
    group.rotation.z = THREE.MathUtils.degToRad(deg);
    group.position.y -= 0.04 + r1 * 0.1;
    group.translateX((r2 - 0.5) * 0.16);
  }

  function awaken(live) {
    if (awakened) return;
    awakened = true;
    paintingGroups.forEach((g, i) => tiltLikeAfterQuake(g, i));
    intactCabinets.forEach((g) => { g.visible = false; });
    ruinedCabinets.forEach((g) => { g.visible = true; });
    if (snowPoints) snowPoints.visible = true;
    if (snowFloorGroup) snowFloorGroup.visible = true;
    if (sceneRef && !snowGroup) buildSnowProjections(sceneRef);
    // Полумрак: все источники света галереи (кроме горящего портала) навсегда приглушены
    libDim = 0.35;
    if (sceneRef) {
      const wp = new THREE.Vector3();
      sceneRef.traverse((o) => {
        if (!o.isLight || o === portalLight || o.isAmbientLight || o.isDirectionalLight) return;
        if (candleLights.includes(o)) return;          // свечи приглушаются в update
        o.getWorldPosition(wp);
        if (wp.x > -26 && wp.x < 41 && wp.z < -26.5 && wp.z > -50) o.intensity *= libDim;
      });
    }
    if (portalFireGroup) portalFireGroup.visible = true;
    const voidObj = INTERACT_OBJECTS.find((o) => o.id === 'point_6_void');
    if (voidObj) {
      voidObj.promptText = '[ E ] ШАГНУТЬ В ГОРЯЩИЙ ПОРТАЛ';
      voidObj.title = 'ГОРЯЩИЙ ПОРТАЛ';
    }
    void live;
  }

  function updateAwakened(delta, time, camera) {
    const cp = camera.position;
    const inLibrary = cp.x > -26 && cp.x < 41 && cp.z < -23 && cp.z > -50;
    // Портал «горит»: пульсация свечения, языки пламени, розово-красный оттенок космоса
    const flick = 0.75 + Math.sin(time * 0.006) * 0.15 + Math.sin(time * 0.017) * 0.08 + (Math.random() > 0.9 ? 0.1 : 0);
    portalFireMats.forEach((m, i) => { m.opacity = (i === 0 ? 0.55 : 0.7) * flick; });
    if (portalFireTex) portalFireTex.offset.y -= delta * 0.6;
    if (portalLight) portalLight.intensity = inLibrary ? 2.4 * flick : 0;
    if (cosmicMat) cosmicMat.color.setRGB(1.0 + 0.35 * flick, 0.45 + 0.1 * flick, 0.6 + 0.15 * flick);
    // Снег только когда игрок в зале
    if (snowPoints && inLibrary) {
      const p = snowPoints.geometry.attributes.position.array;
      const t = time * 0.001;
      for (let i = 0; i < snowVel.length; i++) {
        p[i * 3 + 1] -= snowVel[i] * delta;
        p[i * 3] += Math.sin(t * 0.8 + i) * 0.003;
        if (p[i * 3 + 1] < 0.08) p[i * 3 + 1] = roomH - 0.1;
      }
      snowPoints.geometry.attributes.position.needsUpdate = true;
    }
    if (snowVideo && window.VideoOptimizer.managePlayback(snowVideo, snowScreenPos, camera, 30.0) && snowSync) snowSync.update();
    if (snowFloorVideo && window.VideoOptimizer.managePlayback(snowFloorVideo, snowFloorPos, camera, 30.0) && snowFloorSync) snowFloorSync.update();
    // Chrome может отложить предзагрузку — при входе в зал запускаем сами
    [snowVideo, snowFloorVideo].forEach((v) => {
      if (v && inLibrary && v.paused && v.readyState < 2 && !v.__kick) {
        v.__kick = true;
        const pr = v.play();
        if (pr && pr.catch) pr.catch(() => {});
      }
    });
  }

  function startVideoOnUserGesture() {
    if (videoEl && videoEl.paused) {
      videoEl.play().then(() => {
        if (screenMat && videoTexture) {
          screenMat.map = videoTexture;
          screenMat.needsUpdate = true;
        }
      }).catch(() => {});
    }
  }

  // Воспоминания: все предметы галереи (кроме арки-портала — это цель) и 22 картины
  if (window.MemoryManager) {
    INTERACT_OBJECTS.forEach((o) => { if (o.id !== 'point_6_void') window.MemoryManager.register('lib:' + o.id); });
    for (let i = 1; i <= 22; i++) window.MemoryManager.register('lib:painting' + i);
  }

  return {
    init,
    update,
    onInteract,
    startVideoOnUserGesture,
    openArcadeGame,
    closeArcadeGame,
    isGameActive,
    isNoteActive,
    closeNote,
    isComicActive,
    closeComic,
    nextComicPage,
    prevComicPage,
    isJukeboxActive,
    closeJukebox,
    isVoiceBoxActive,
    closeVoiceBox,
    isKatanaMenuActive,
    handleKatanaKey,
    closeKatanaMenu,
    isBladeActive,
    isFullscreenUI,
    focusBlade
  };
})();