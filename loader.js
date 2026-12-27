/**
 * Экран загрузки: последовательно подключает модули игры, ждёт текстуры, метаданные видео и
 * компиляцию шейдеров, показывает прогресс. После 100% появляется кнопка «НАЧАТЬ ИГРУ».
 * Нажатие кнопки запускает вступление: видео start.mp4 и титры из start.txt (по одной строке по очереди),
 * затем экран «Войти в локацию» — клик по нему = вход в игру (звук, видео, захват мыши).
 */
(function () {
  const VERSION = '20261119b';
  const INTRO_VIDEO = 'start.mp4';
  const INTRO_TEXT = 'start.txt';
  const MODULES = [
    'detail_utils.js', 'memory.js', 'room_5.js', 'floor_plan.js', 'corridor.js', 'room_4.js', 'dark_corridor_2.js',
    'room_6.js', 'room_11.js', 'room_8.js', 'room_9.js', 'room_10.js', 'room_14.js', 'room_13.js', 'room_7.js',
    'staircase_cliff.js', 'street_realm.js', 'room_15.js', 'room_library.js', 'room_17.js', 'items.js',
    'audio_manager.js', 'mannequins.js', 'metro.js', 'main.js', 'mobile.js'
  ];

  // Телефон / планшет: экранное управление и полноэкранный режим (mobile.js).
  // Для проверки на ПК: index.html?mobile=1, принудительно выключить: ?mobile=0
  const forced = /[?&]mobile=([01])/.exec(location.search);
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const mobileUA = (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile|Silk/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);          // iPadOS выдаёт себя за Mac
  window.__isMobile = forced ? forced[1] === '1' : (touch && mobileUA);

  const bar = document.getElementById('loading-fill');
  const pct = document.getElementById('loading-pct');
  const status = document.getElementById('loading-status');
  const startBtn = document.getElementById('loading-start');
  const screen = document.getElementById('loading-screen');
  const blocker = document.getElementById('blocker');
  window.__loading = true;
  if (blocker) blocker.style.display = 'none';

  let shown = 0;
  function setProgress(p, text) {
    shown = Math.max(shown, Math.min(100, p));
    bar.style.width = shown.toFixed(1) + '%';
    pct.textContent = Math.floor(shown) + '%';
    if (text) status.textContent = text;
  }
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Текстуры, которые модули грузят через THREE.TextureLoader
  const tex = { loaded: 0, total: 0, done: false };
  THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => { tex.loaded = loaded; tex.total = total; };
  THREE.DefaultLoadingManager.onLoad = () => { tex.done = true; };
  THREE.DefaultLoadingManager.onError = () => {};

  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src + '?v=' + VERSION;
      s.onload = resolve;
      s.onerror = () => { console.error('Не удалось загрузить ' + src); resolve(); };
      document.body.appendChild(s);
    });
  }

  async function run() {
    // 1. Модули (0–35%)
    for (let i = 0; i < MODULES.length; i++) {
      const name = MODULES[i];
      setProgress((i / MODULES.length) * 35, name === 'main.js' ? 'Собираю воспоминания в единое целое...' : 'Загрузка: ' + name);
      await frame();
      await loadScript(name);
    }
    // 2. Текстуры (35–75%)
    const t0 = performance.now();
    while (performance.now() - t0 < 60000) {
      const f = tex.total ? tex.loaded / tex.total : 1;
      setProgress(35 + f * 40, `Текстуры: ${tex.loaded} / ${tex.total}`);
      if (tex.done || (tex.total && tex.loaded >= tex.total) || !tex.total) break;
      await sleep(120);
    }
    // 3. Видео и звук — хотя бы метаданные (75–88%)
    const media = [...document.querySelectorAll('video')];
    const t1 = performance.now();
    while (performance.now() - t1 < 15000) {
      const ready = media.filter((v) => v.readyState >= 1 || v.error || v.networkState === 3).length;
      setProgress(75 + (media.length ? ready / media.length : 1) * 13, `Видео: ${ready} / ${media.length}`);
      if (ready >= media.length) break;
      await sleep(150);
    }
    // 4. Шейдеры (88–100%) — компилируем заранее, чтобы в игре не было подвисаний при первом взгляде
    setProgress(88, 'Подготовка шейдеров...');
    await frame();
    try {
      const g = window.__game;
      if (g && g.compile) g.compile();
    } catch (e) { console.warn('Предкомпиляция шейдеров:', e); }
    setProgress(100, 'Готово');
    await sleep(250);
    window.__loading = false;
    startBtn.classList.add('ready');
    startBtn.disabled = false;
    startBtn.focus();
  }

  // ---------------------------------------------------------------- вступление: start.mp4 + титры start.txt
  const intro = document.createElement('div');
  intro.id = 'intro';
  intro.innerHTML = '<video id="intro-video" playsinline preload="auto"></video>' +
    '<div id="intro-line"></div><button id="intro-skip">пропустить [пробел]</button>';
  document.body.appendChild(intro);
  const introVideo = document.getElementById('intro-video');
  const introLine = document.getElementById('intro-line');
  const introSkip = document.getElementById('intro-skip');
  introVideo.src = INTRO_VIDEO;            // грузится вместе с остальными видео на экране загрузки
  introVideo.setAttribute('webkit-playsinline', '');

  let introLines = [];
  fetch(INTRO_TEXT + '?v=' + VERSION)
    .then((r) => (r.ok ? r.text() : ''))
    .then((t) => { introLines = t.split(/\r?\n/).map((s) => s.trim()).filter(Boolean); })
    .catch(() => {});

  let introDone = false;
  const introTimers = [];

  // Титры: время каждой строки считается по её длине (чтобы успеть спокойно прочитать) и растягивается
  // на всю длину видео. Если видео короче, чем нужно на чтение, оно немного замедляется (не медленнее
  // MIN_RATE), а оставшиеся строки дочитываются на последнем кадре — вступление кончается после титров.
  const READ_BASE = 1.0;      // с на любую строку (заметить, начать читать)
  const READ_CPS = 15;        // символов в секунду — спокойный темп чтения (норма субтитров)
  const READ_MIN = 2.4;       // строка на экране не меньше, с
  const LINE_GAP = 0.45;      // пустая пауза между строками, с
  const LEAD_IN = 0.6;        // первая строка — не сразу с первым кадром
  const TAIL = 0.8;           // после последней строки
  const MIN_RATE = 0.6;       // насколько можно замедлить видео
  let linesEnd = 0;           // момент (мс, performance.now) когда спрячется последняя строка

  const readTime = (line) => Math.max(READ_MIN, READ_BASE + line.length / READ_CPS);

  // Возвращает { rate, total }: скорость видео и общая длительность вступления (с)
  function planIntro(videoSec) {
    const reads = introLines.map(readTime);
    const need = LEAD_IN + reads.reduce((a, b) => a + b, 0) + LINE_GAP * Math.max(0, reads.length - 1) + TAIL;
    if (!videoSec) return { rate: 1, total: need, reads, need };
    const rate = videoSec >= need ? 1 : Math.max(MIN_RATE, videoSec / need);
    const shown = videoSec / rate;                       // сколько длится видео с учётом замедления
    return { rate, total: Math.max(shown, need), reads, need };
  }

  // Строки по очереди: показали первую, скрыли, показали вторую... длительности пропорциональны длине строк
  function scheduleLines(total, reads, need) {
    if (!introLines.length) return 0;
    const k = total / need;                              // >1 — видео длиннее: растягиваем всё равномерно
    let t = LEAD_IN * k;
    introLines.forEach((line, i) => {
      const dur = reads[i] * k;
      const fade = Math.min(0.9, dur * 0.18);
      const on = t, off = t + dur - fade;
      introTimers.push(setTimeout(() => { introLine.textContent = line; introLine.classList.add('show'); }, on * 1000));
      introTimers.push(setTimeout(() => { introLine.classList.remove('show'); }, off * 1000));
      t += dur + LINE_GAP * k;
    });
    linesEnd = performance.now() + (t - LINE_GAP * k + 0.2) * 1000;
    return total;
  }

  function finishIntro() {
    if (introDone) return;
    introDone = true;
    introTimers.forEach(clearTimeout);
    document.removeEventListener('keydown', onIntroKey, true);
    introVideo.pause();
    intro.classList.add('hide');
    setTimeout(() => { intro.remove(); }, 900);
    // Захват мыши браузер разрешает только по клику — показываем привычный экран «Войти в локацию»
    if (blocker) blocker.style.display = 'flex';
  }

  function onIntroKey(e) {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finishIntro();
    }
  }

  function playIntro() {
    intro.classList.add('show');
    document.addEventListener('keydown', onIntroKey, true);
    introSkip.addEventListener('click', (e) => { e.stopPropagation(); finishIntro(); });
    let started = false;
    const startLines = (withVideo) => {
      if (started || introDone) return;
      started = true;
      const d = isFinite(introVideo.duration) && introVideo.duration > 0 ? introVideo.duration : 0;
      if (withVideo && d) {
        const plan = planIntro(d);
        if (plan.rate < 1) {
          introVideo.playbackRate = plan.rate;                       // видео короче титров: чуть медленнее
          if ('preservesPitch' in introVideo) introVideo.preservesPitch = true;
        }
        scheduleLines(plan.total, plan.reads, plan.need);
        introTimers.push(setTimeout(finishIntro, (plan.total + 3) * 1000));   // страховка, если видео зависнет
      } else {             // видео не играет: титры на чёрном фоне
        introVideo.pause();
        introVideo.style.visibility = 'hidden';
        const plan = planIntro(0);
        scheduleLines(plan.total, plan.reads, plan.need);
        introTimers.push(setTimeout(finishIntro, (plan.total + 0.3) * 1000));
      }
    };
    introVideo.addEventListener('playing', () => startLines(true));
    // Видео кончилось: остаёмся на последнем кадре, пока не дочитаются титры
    introVideo.addEventListener('ended', () => {
      const left = linesEnd - performance.now();
      if (left > 50) introTimers.push(setTimeout(finishIntro, left));
      else finishIntro();
    });
    introVideo.addEventListener('error', () => startLines(false));
    const p = introVideo.play();   // кнопка «Начать игру» = жест пользователя, звук разрешён
    if (p && p.catch) {
      p.catch(() => {
        introVideo.muted = true;
        introVideo.play().catch(() => startLines(false));
      });
    }
    introTimers.push(setTimeout(() => { if (introVideo.readyState < 2) startLines(false); }, 5000));
  }

  startBtn.addEventListener('click', () => {
    if (startBtn.disabled) return;
    screen.classList.add('hide');
    setTimeout(() => { screen.style.display = 'none'; }, 900);
    playIntro();
  });

  run();
})();
