/**
 * Механика восстановления воспоминаний.
 * Мы в голове девушки: каждый предмет, с которым игрок взаимодействует впервые, восстанавливает воспоминание.
 * - Модули регистрируют свои предметы: MemoryManager.register('room4:envelope').
 * - При взаимодействии вызывают MemoryManager.recall('room4:envelope') — повтор не засчитывается.
 * - Шкала в правом верхнем углу; при достижении AWAKEN_AT (80%) срабатывает «пробуждение»:
 *   экран гаснет, гремит гроза и идёт видео change.mp4, затем свет начинает мигать, в готической галерее
 *   открывается путь в метро, комнаты меняются (Твин Пикс, Плюшевый ад, картины висят криво).
 * - Прогресс сохраняется в localStorage (если доступен); «Начать заново» — на стартовом экране.
 */
window.MemoryManager = (function () {
  const AWAKEN_AT = 0.8;
  const STORAGE_KEY = 'house_memories_v1';

  const registered = new Set();
  const recalled = new Set();
  const flags = {};                         // одноразовые сюжетные события (например, скример в коридоре) — сохраняются вместе с прогрессом
  const awakenHandlers = [];
  let awakened = false;
  let started = false;
  let hud = null, fill = null, label = null, toast = null, toastTimer = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      (data.recalled || []).forEach((id) => recalled.add(id));
      Object.assign(flags, data.flags || {});
    } catch (e) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ recalled: [...recalled], flags })); } catch (e) {}
  }

  function getFlag(name) { return !!flags[name]; }
  function setFlag(name) { flags[name] = true; save(); }

  function register(id) {
    registered.add(id);
  }

  function count() {
    let n = 0;
    recalled.forEach((id) => { if (registered.has(id)) n++; });
    return n;
  }

  function progress() {
    return registered.size ? count() / registered.size : 0;
  }

  function ensureHud() {
    if (hud) return;
    const st = document.createElement('style');
    st.textContent = `
      #memory-hud { position: fixed; top: 18px; right: 22px; z-index: 12; width: 250px; font-family: 'Courier New', monospace;
        background: rgba(8, 8, 12, 0.82); border-right: 2px solid #a32a2a; padding: 8px 12px 10px; color: #bbb;
        letter-spacing: 2px; text-transform: uppercase; font-size: 11px; pointer-events: none; }
      #memory-hud-head { display: flex; justify-content: space-between; margin-bottom: 6px; }
      #memory-hud-pct { color: #e6d6ff; font-weight: bold; }
      #memory-hud-track { position: relative; height: 8px; background: #16161d; border: 1px solid #3a3346; }
      #memory-hud-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #4a2a7a, #b04a9a, #ff6b8a);
        box-shadow: 0 0 8px rgba(255, 107, 138, 0.5); transition: width 0.8s ease; }
      #memory-hud-mark { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #ffd166; left: 80%; }
      #memory-hud.awake { border-right-color: #ff4f8b; }
      #memory-hud.awake #memory-hud-fill { animation: memPulse 1.6s infinite; }
      @keyframes memPulse { 50% { box-shadow: 0 0 16px rgba(255, 79, 139, 0.95); } }
      #memory-toast { position: fixed; top: 82px; right: 22px; z-index: 12; font-family: 'Courier New', monospace; font-size: 12px;
        letter-spacing: 2px; color: #ffd6e6; background: rgba(30, 8, 22, 0.9); border: 1px solid #b04a9a; padding: 6px 12px;
        opacity: 0; transform: translateY(-6px); transition: opacity 0.4s, transform 0.4s; pointer-events: none; text-transform: uppercase; }
      #memory-toast.show { opacity: 1; transform: translateY(0); }
      /* переход поверх всех подсказок [E], субтитров и окон (у них z-index до 32000) */
      body.memory-cutscene #interact-prompt, body.memory-cutscene [id$="-prompt"], body.memory-cutscene [id$="prompt-tag"],
      body.memory-cutscene [id$="subtitles-tag"], body.memory-cutscene [id$="-subtitle"], body.memory-cutscene [id$="-caption"], body.memory-cutscene #gallery-hud,
      body.memory-cutscene #mobile-controls { visibility: hidden !important; }
      #memory-blackout { position: fixed; inset: 0; background: #000; z-index: 40000; opacity: 0; pointer-events: none; transition: opacity 0.08s; }
    `;
    document.head.appendChild(st);
    hud = document.createElement('div');
    hud.id = 'memory-hud';
    hud.innerHTML = '<div id="memory-hud-head"><span>Воспоминания</span><span id="memory-hud-pct">0%</span></div>' +
      '<div id="memory-hud-track"><div id="memory-hud-fill"></div><div id="memory-hud-mark"></div></div>';
    document.body.appendChild(hud);
    fill = document.getElementById('memory-hud-fill');
    label = document.getElementById('memory-hud-pct');
    document.getElementById('memory-hud-mark').style.left = (AWAKEN_AT * 100) + '%';
    toast = document.createElement('div');
    toast.id = 'memory-toast';
    document.body.appendChild(toast);
    const bo = document.createElement('div');
    bo.id = 'memory-blackout';
    document.body.appendChild(bo);
  }

  function renderHud() {
    ensureHud();
    const pct = Math.round(progress() * 100);
    fill.style.width = pct + '%';
    label.textContent = `${pct}%  ${count()}/${registered.size}`;
    hud.classList.toggle('awake', awakened);
  }

  function showToast(text) {
    ensureHud();
    toast.textContent = text;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function recall(id) {
    if (!registered.has(id) || recalled.has(id)) return false;
    recalled.add(id);
    save();
    if (started) {
      renderHud();
      showToast(`+ воспоминание восстановлено`);
      checkAwaken(true);
    }
    return true;
  }

  // Переход при пробуждении: экран гаснет, гремит гроза (groza.mp3) и идёт короткое видео change.mp4,
  // после него темнота уходит как обычно. Пока экран тёмный, комнаты успевают измениться.
  const CHANGE_VIDEO = 'change.mp4';
  const THUNDER = 'groza.mp3';
  let changeVideo = null, thunderAudio = null;

  // Видео и гром грузятся заранее (пока порог не достигнут), чтобы переход начался без задержки
  function prepareCutscene() {
    if (changeVideo) return;
    changeVideo = document.createElement('video');
    changeVideo.src = CHANGE_VIDEO;
    changeVideo.playsInline = true;
    changeVideo.setAttribute('playsinline', '');
    changeVideo.preload = 'auto';
    changeVideo.style.cssText = 'position:fixed; inset:0; width:100%; height:100%; object-fit:contain; background:#000;' +
      'z-index:40001; opacity:0; transition:opacity 0.5s; pointer-events:none; visibility:hidden;';
    document.body.appendChild(changeVideo);
    thunderAudio = new Audio(THUNDER);
    thunderAudio.preload = 'auto';
  }

  let cutsceneActive = false;
  function awakenCutscene() {
    ensureHud();
    prepareCutscene();
    cutsceneActive = true;
    document.body.classList.add('memory-cutscene');
    const el = document.getElementById('memory-blackout');
    const t0 = performance.now();
    blackoutUntil = Infinity;               // свет погашен, пока идёт переход
    el.style.opacity = '1';
    thunderAudio.volume = 1.0;
    const tp = thunderAudio.play();
    if (tp && tp.catch) tp.catch(() => {});

    const video = changeVideo;
    video.style.visibility = 'visible';

    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      video.style.opacity = '0';
      // минимум ~1.5 с темноты, даже если видео не загрузилось
      const wait = Math.max(500, 1500 - (performance.now() - t0));
      setTimeout(() => {
        video.pause();
        video.remove();
        el.style.opacity = '0';
        blackoutUntil = 0;
        cutsceneActive = false;
        document.body.classList.remove('memory-cutscene');
        setTimeout(() => showToast('что-то изменилось в галерее...'), 300);
      }, wait);
    }
    video.addEventListener('playing', () => { video.style.opacity = '1'; });
    video.addEventListener('ended', finish);
    video.addEventListener('error', finish);
    // страховка: если видео не стартовало или зависло
    const armSafety = () => { if (isFinite(video.duration)) setTimeout(finish, (video.duration + 3) * 1000); };
    if (video.readyState >= 1) armSafety(); else video.addEventListener('loadedmetadata', armSafety, { once: true });
    setTimeout(() => { if (video.readyState < 2 || video.paused) finish(); }, 12000);
    video.currentTime = 0;
    const vp = video.play();
    if (vp && vp.catch) vp.catch(() => { video.muted = true; video.play().catch(finish); });
  }

  function runAwakenHandlers(live) {
    awakenHandlers.forEach((fn) => { try { fn(live); } catch (e) { console.error(e); } });
  }

  function checkAwaken(live) {
    if (awakened || progress() < AWAKEN_AT) return;
    awakened = true;
    renderHud();
    if (live) {
      awakenCutscene();
      // комнаты меняются (это тяжело для браузера) только когда чёрный экран уже нарисован
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => runAwakenHandlers(true), 120)));
    } else {
      runAwakenHandlers(false);
    }
  }

  function onAwaken(fn) {
    awakenHandlers.push(fn);
    if (awakened) fn(false);
  }

  // Вызывается из main.js после инициализации всех модулей
  function start() {
    started = true;
    renderHud();
    checkAwaken(false);
    if (!awakened) prepareCutscene();
  }

  function reset() {
    recalled.clear();
    for (const k in flags) delete flags[k];
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  // --- Мигание электричества после пробуждения (множитель для всех источников света) ---
  let blackoutUntil = 0;
  let flickerUntil = 0, nextFlickerAt = 0;
  let sceneDim = 1;                         // множитель света сюжетных видео (playVideoScene): 1 — свет горит, 0 — погас
  function lightFactor(now) {
    return baseLightFactor(now) * sceneDim;
  }
  function baseLightFactor(now) {
    if (now < blackoutUntil) return 0;
    if (!awakened) return 1;
    if (now > nextFlickerAt && now > flickerUntil) {
      flickerUntil = now + 150 + Math.random() * 650;          // серия миганий
      nextFlickerAt = flickerUntil + 2500 + Math.random() * 6000;
    }
    if (now < flickerUntil) {
      const r = Math.random();
      return r < 0.35 ? 0.05 : (r < 0.6 ? 0.4 : 1.0);
    }
    return 1;
  }

  // ------------------------------------------------------------------------------------------
  // Сюжетные видео от первого лица (танец в зале [10], скример в коридоре [1]):
  // свет в мире постепенно гаснет -> в темноте идёт видео -> свет снова загорается, игрок стоит на том же месте.
  // Пока идёт сцена, isCutscene() = true: main.js не принимает клавиши и не двигает игрока,
  // подсказки и экранные кнопки телефона скрыты, остальные звуки и видео игры приглушены.
  // ------------------------------------------------------------------------------------------

  // Все медиа, которые когда-либо запускались (в т.ч. new Audio() вне DOM), — чтобы приглушить их на время сцены
  const trackedMedia = new Set();
  (function trackMedia() {
    const P = HTMLMediaElement.prototype;
    const origPlay = P.play;
    P.play = function () { trackedMedia.add(this); return origPlay.apply(this, arguments); };
  })();
  let hushed = null;                        // элемент -> его исходный muted
  function hushOthers(except, keep) {
    if (!hushed) hushed = new Map();
    const hush = (m) => {
      if (m === except || (keep && keep.indexOf(m) !== -1)) return;
      if (!hushed.has(m)) hushed.set(m, m.muted);
      if (!m.muted) m.muted = true;         // модули могут снять muted сами — повторяем каждый кадр
    };
    trackedMedia.forEach(hush);
    document.querySelectorAll('video, audio').forEach(hush);
  }
  function restoreOthers() {
    if (!hushed) return;
    hushed.forEach((wasMuted, m) => { m.muted = wasMuted; });
    hushed = null;
  }

  // Видео сцены создаётся заранее (preload), чтобы после затемнения оно началось без паузы
  const sceneVideos = [];
  function makeSceneVideo(src) {
    const v = document.createElement('video');
    v.src = src;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.preload = 'auto';
    // 720x1280 (вертикальное) — вписываем по высоте экрана, по бокам темнота
    v.style.cssText = 'position:fixed; inset:0; width:100%; height:100%; object-fit:contain; background:transparent;' +
      'z-index:40001; opacity:0; transition:opacity 0.7s ease; pointer-events:none; visibility:hidden;';
    document.body.appendChild(v);
    sceneVideos.push(v);
    return v;
  }

  // iPhone/iPad: видео со звуком можно запустить без касания, только если этот элемент уже запускался по касанию.
  // На первом касании/клике «разблокируем» все видео сцен (play + мгновенная пауза — звук не успевает прозвучать).
  function unlockSceneVideos() {
    document.removeEventListener('touchend', unlockSceneVideos, true);
    document.removeEventListener('click', unlockSceneVideos, true);
    if (!window.__isMobile) return;
    sceneVideos.forEach((v) => {
      try {
        const p = v.play();
        v.pause();
        if (p && p.catch) p.catch(() => {});
        v.currentTime = 0;
      } catch (e) {}
    });
  }
  document.addEventListener('touchend', unlockSceneVideos, true);
  document.addEventListener('click', unlockSceneVideos, true);

  const smooth = (k) => k * k * (3 - 2 * k);

  /**
   * opts: { video, dimMs, relightMs, flicker (мигание при отключении света), onStart, onEnd }
   * Возвращает false, если уже идёт другая сцена.
   */
  function playVideoScene(opts) {
    if (cutsceneActive) return false;
    ensureHud();
    const video = opts.video;
    const dimMs = opts.dimMs || 1800;
    const relightMs = opts.relightMs || 2200;
    const flicker = !!opts.flicker;
    const bo = document.getElementById('memory-blackout');
    const prevTransition = bo.style.transition;
    bo.style.transition = 'none';
    bo.style.opacity = '0';

    cutsceneActive = true;
    document.body.classList.add('memory-cutscene');
    // keepMusic: фоновая музыка игры не глушится (видео без своего звука, например танец)
    const keep = (opts.keepMusic && window.AudioManager && window.AudioManager.getMusicElements)
      ? window.AudioManager.getMusicElements() : null;
    hushOthers(video, keep);
    if (opts.onStart) { try { opts.onStart(); } catch (e) { console.error(e); } }

    let phase = 'dim';
    let tPhase = performance.now();
    let raf = 0, safety = 0, startGuard = 0;

    function setPhase(p) { phase = p; tPhase = performance.now(); }

    function startVideo() {
      video.style.visibility = 'visible';
      try { video.currentTime = 0; } catch (e) {}
      video.muted = false;
      video.volume = 1;
      const p = video.play();
      if (p && p.catch) p.catch(() => { video.muted = true; video.play().catch(videoDone); });
      // видео не стартовало (нет сети / формат) — не держим игрока в темноте
      startGuard = setTimeout(() => { if (video.paused || video.readyState < 2) videoDone(); }, 10000);
      const arm = () => { if (isFinite(video.duration)) safety = setTimeout(videoDone, (video.duration + 4) * 1000); };
      if (video.readyState >= 1) arm(); else video.addEventListener('loadedmetadata', arm, { once: true });
    }
    function onPlaying() { video.style.opacity = '1'; }
    function videoDone() {
      if (phase !== 'video') return;
      clearTimeout(safety); clearTimeout(startGuard);
      video.style.opacity = '0';             // видео гаснет в темноту
      setPhase('fade');
    }
    video.addEventListener('playing', onPlaying);
    video.addEventListener('ended', videoDone);
    video.addEventListener('error', videoDone);

    function finish() {
      cancelAnimationFrame(raf);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('ended', videoDone);
      video.removeEventListener('error', videoDone);
      video.pause();
      video.style.visibility = 'hidden';
      try { video.currentTime = 0; } catch (e) {}
      sceneDim = 1;
      bo.style.opacity = '0';
      bo.style.transition = prevTransition;
      restoreOthers();
      cutsceneActive = false;
      document.body.classList.remove('memory-cutscene');
      if (opts.onEnd) { try { opts.onEnd(); } catch (e) { console.error(e); } }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      hushOthers(video, keep);
      const t = now - tPhase;
      if (phase === 'dim') {
        // свет гаснет: лампы тускнеют, затем темнота накрывает всё (и светящиеся экраны)
        const k = Math.min(1, t / dimMs);
        let f = 1 - smooth(k);
        if (flicker && k < 0.8 && Math.random() < 0.3) f *= Math.random() < 0.5 ? 0.05 : 1.6;
        sceneDim = Math.max(0, f);
        bo.style.opacity = String(Math.min(1, Math.pow(k, 1.7)));
        if (k >= 1) {
          sceneDim = 0;
          bo.style.opacity = '1';
          setPhase('dark');
        }
      } else if (phase === 'dark') {
        if (t > 450) { setPhase('video'); startVideo(); }
      } else if (phase === 'fade') {
        if (t > 900) setPhase('relight');
      } else if (phase === 'relight') {
        // свет загорается: пара вспышек ламп, затем ровно разгорается
        const k = Math.min(1, t / relightMs);
        let f, o;
        if (k < 0.35) {
          const on = Math.sin(t * 0.045) > 0.55 && Math.random() < 0.8;
          f = on ? 0.7 : 0.02;
          o = on ? 0.45 : 0.97;
        } else {
          const q = smooth((k - 0.35) / 0.65);
          f = 0.55 + 0.45 * q;
          o = 0.5 * (1 - q);
        }
        sceneDim = f;
        bo.style.opacity = String(o);
        if (k >= 1) finish();
      }
    }
    raf = requestAnimationFrame(frame);
    return true;
  }

  // Отладка из консоли: MemoryManager.debugFill(0.8)
  function debugFill(frac) {
    const ids = [...registered];
    for (let i = 0; i < ids.length && progress() < frac; i++) recall(ids[i]);
    renderHud();
  }

  load();
  return { register, recall, progress, count, isAwakened: () => awakened, isCutscene: () => cutsceneActive, onAwaken, start, reset, lightFactor, debugFill, AWAKEN_AT,
    total: () => registered.size, playVideoScene, makeSceneVideo, getFlag, setFlag };
})();
