/**
 * Управление на телефоне / планшете (включается, если loader.js определил мобильное устройство).
 * - Полноэкранный режим браузера + горизонтальная ориентация (Android; на iPhone — через «На экран Домой»).
 * - Захват мыши (Pointer Lock) на телефоне не существует — эмулируем его, чтобы все модули работали как на ПК:
 *   controls.lock()/unlock(), document.pointerLockElement, document.body.requestPointerLock(), document.exitPointerLock().
 * - Левая половина экрана — джойстик ходьбы (появляется под пальцем, у края — бег).
 * - Правая половина — обзор пальцем.
 * - Кнопки: [E] действие (подсвечивается, когда рядом предмет), [F] фонарь, [M] карта, пауза, полный экран.
 *   Кнопки посылают те же клавиши, что и клавиатура, поэтому вся игровая логика остаётся общей.
 * - Когда открыто окно (записка, комикс, автомат...) — кнопка ✕ закрывает его.
 */
(function () {
  if (!window.__isMobile) return;
  const game = window.__game;
  if (!game || !game.controls) return;
  const controls = game.controls;
  const camera = game.camera;

  // ------------------------------------------------------------------ полный экран
  const docEl = document.documentElement;
  const fsSupported = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

  function enterFullscreen() {
    if (!fsSupported || isFullscreen()) return;
    try {
      const p = docEl.requestFullscreen ? docEl.requestFullscreen({ navigationUI: 'hide' }) : docEl.webkitRequestFullscreen();
      const lockLandscape = () => {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
      };
      if (p && p.then) p.then(lockLandscape).catch(() => {}); else lockLandscape();
    } catch (e) {}
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) try { exit.call(document); } catch (e) {}
    } else {
      enterFullscreen();
    }
  }

  // ------------------------------------------------------------------ эмуляция Pointer Lock
  controls.disconnect();          // мышиные события от касаний (compat mousemove) не должны крутить камеру
  controls.lock = function () {
    enterFullscreen();            // lock всегда вызывается по касанию — браузер разрешает полный экран
    if (controls.isLocked) return;
    controls.isLocked = true;
    controls.dispatchEvent({ type: 'lock' });
  };
  controls.unlock = function () {
    if (!controls.isLocked) return;
    controls.isLocked = false;
    resetInput();
    controls.dispatchEvent({ type: 'unlock' });
  };
  try {
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true, get: () => (controls.isLocked ? document.body : null)
    });
  } catch (e) {}
  document.body.requestPointerLock = function () { controls.lock(); return Promise.resolve(); };
  document.exitPointerLock = function () { controls.unlock(); };

  // ------------------------------------------------------------------ интерфейс
  const st = document.createElement('style');
  st.textContent = `
    html, body { touch-action: manipulation; overscroll-behavior: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
    #canvas-container canvas { touch-action: none; }
    #mobile-controls { position: fixed; inset: 0; z-index: 21000; pointer-events: none; display: none; touch-action: none;
      font-family: 'Courier New', monospace; }
    #mobile-controls.show { display: block; }
    .m-btn { position: absolute; pointer-events: auto; display: flex; flex-direction: column; align-items: center; justify-content: center;
      border-radius: 50%; background: rgba(10, 10, 16, 0.55); border: 1px solid rgba(255, 255, 255, 0.22); color: #ddd;
      font-weight: bold; letter-spacing: 1px; user-select: none; -webkit-user-select: none; touch-action: none; box-sizing: border-box;
      transition: transform 0.08s, background 0.15s, border-color 0.15s, box-shadow 0.15s; }
    .m-btn small { font-size: 8px; letter-spacing: 1px; font-weight: normal; opacity: 0.75; margin-top: 2px; }
    .m-btn.down { transform: scale(0.92); background: rgba(80, 60, 30, 0.75); }
    #m-act { width: 86px; height: 86px; font-size: 30px; right: calc(26px + env(safe-area-inset-right)); bottom: calc(30px + env(safe-area-inset-bottom));
      border: 2px solid rgba(255, 204, 102, 0.45); color: #ffea9f; }
    #m-act.ready { border-color: #ffcc66; background: rgba(60, 44, 14, 0.75); box-shadow: 0 0 22px rgba(255, 204, 102, 0.7);
      animation: mActPulse 1.2s ease-in-out infinite; }
    @keyframes mActPulse { 50% { box-shadow: 0 0 34px rgba(255, 204, 102, 0.95); } }
    #m-light { width: 58px; height: 58px; font-size: 18px; right: calc(128px + env(safe-area-inset-right)); bottom: calc(26px + env(safe-area-inset-bottom)); }
    #m-light.on { color: #ffd166; border-color: #ffd166; }
    #m-map { width: 58px; height: 58px; font-size: 18px; right: calc(30px + env(safe-area-inset-right)); bottom: calc(132px + env(safe-area-inset-bottom));
      color: #5bc0be; }
    #m-pause, #m-full { width: 42px; height: 42px; font-size: 16px; top: calc(10px + env(safe-area-inset-top)); border-radius: 8px; }
    #m-pause { left: calc(10px + env(safe-area-inset-left)); }
    #m-full { left: calc(60px + env(safe-area-inset-left)); }
    #m-joy { position: absolute; width: 124px; height: 124px; margin: -62px 0 0 -62px; border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.22); background: radial-gradient(circle, rgba(255,255,255,0.06), rgba(0,0,0,0.25));
      left: calc(100px + env(safe-area-inset-left)); top: calc(100% - 100px - env(safe-area-inset-bottom)); opacity: 0.55; transition: opacity 0.2s; }
    #m-joy.active { opacity: 1; transition: none; }
    #m-knob { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; margin: -27px 0 0 -27px; border-radius: 50%;
      background: rgba(230, 214, 255, 0.35); border: 1px solid rgba(255, 255, 255, 0.5); }
    #m-joy.run #m-knob { background: rgba(255, 107, 138, 0.55); }
    #m-joy-hint { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); margin-top: 4px; font-size: 9px; color: #888;
      letter-spacing: 1px; white-space: nowrap; }
    #m-close { position: fixed; z-index: 39000; display: none; width: 48px; height: 48px; border-radius: 50%;
      top: calc(10px + env(safe-area-inset-top)); left: calc(10px + env(safe-area-inset-left)); background: rgba(139, 18, 25, 0.9);
      border: 1px solid #ff6b6b; color: #fff; font: bold 22px monospace; touch-action: manipulation; }
    #m-rotate { position: fixed; inset: 0; z-index: 48000; display: none; background: #000; color: #d9c7c0; text-align: center;
      flex-direction: column; justify-content: center; align-items: center; font: 15px 'Courier New', monospace; letter-spacing: 2px; padding: 30px; }
    #m-rotate .ico { font-size: 54px; margin-bottom: 18px; animation: mRot 2s ease-in-out infinite; }
    @keyframes mRot { 50% { transform: rotate(90deg); } }
    #m-rotate button { margin-top: 26px; background: none; border: 1px solid #4a2a34; color: #8a6a78; font: 11px monospace; padding: 8px 14px; letter-spacing: 2px; }
    /* Подсказки ПК-управления — компактнее и не под джойстиком */
    #hud { top: calc(12px + env(safe-area-inset-top)); bottom: auto; left: calc(112px + env(safe-area-inset-left)); font-size: 10px; padding: 5px 10px; letter-spacing: 1px; }
    #map-hint { display: none; }
    #memory-hud { transform: scale(0.78); transform-origin: top right; top: calc(10px + env(safe-area-inset-top)) !important; }
    #memory-toast { top: calc(64px + env(safe-area-inset-top)) !important; }
    #mapCanvas { height: min(620px, calc(100vh - 90px)); width: auto; }
    #map-container { padding: 8px 10px 10px; }
    #instructions { padding: 22px 26px; max-width: 92vw; }
    #intro-skip { padding: 12px 16px; }

    /* Пульт телевизора [17]: на ПК он высокий и на телефоне обрезался сверху и снизу — делаем компактную сетку */
    body #r17-tv-overlay { padding: 8px calc(12px + env(safe-area-inset-right)) 8px 8px; overflow-y: auto; }
    body #r17-remote { width: min(380px, 58vw); display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 10px 12px;
      border-radius: 18px; max-height: calc(100% - 4px); overflow-y: auto; }
    body #r17-remote-brand, body #r17-remote-lcd { grid-column: 1 / -1; }
    body #r17-remote-lcd { padding: 4px 8px; font-size: 14px; min-height: 0; }
    body #r17-remote .r17-rbtn { padding: 10px 4px; font-size: 13px; }
    body #r17-r-nums { grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 6px; }
    body #r17-tv-hint { display: none; }

    /* Компьютер, Денди и аркадный автомат: экран на всю высоту, по бокам — экранные кнопки */
    body #r17-pc-overlay, body #r17-dendy-overlay { padding: 6px; justify-content: flex-start; }
    body #r17-pc-top, body #r17-dendy-top { width: 100%; max-width: none; margin-bottom: 4px; box-sizing: border-box;
      padding-left: calc(54px + env(safe-area-inset-left)); padding-right: env(safe-area-inset-right); }
    body #r17-pc-title, body #r17-dendy-title { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    body #r17-pc-top .r17-btn, body #r17-dendy-top .r17-btn { font-size: 10px; padding: 6px 9px; }
    body #r17-pc-frame, body #r17-dendy-frame { width: auto; max-height: none; height: calc(100vh - 46px); height: calc(100dvh - 46px);
      padding: 4px; border-radius: 8px; position: relative; }
    body #r17-pc-frame { aspect-ratio: 4 / 3; max-width: 62vw; }
    body #r17-dendy-frame { aspect-ratio: 256 / 240; max-width: 58vw; }
    body #r17-pc-hint, body #r17-dendy-overlay .r17-pc-hint { display: none; }
    /* Ноутбук с DAW: на весь экран, без экранного джойстика (управление касаниями) */
    body #r17-daw-overlay { padding: 4px; justify-content: flex-start; }
    body #r17-daw-top { width: 100%; max-width: none; margin-bottom: 4px; box-sizing: border-box;
      padding-left: calc(54px + env(safe-area-inset-left)); padding-right: env(safe-area-inset-right); }
    body #r17-daw-title { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    body #r17-daw-top .r17-btn { font-size: 10px; padding: 6px 9px; }
    body #r17-daw-frame { width: 100%; max-width: none; max-height: none; height: calc(100vh - 44px); height: calc(100dvh - 44px);
      padding: 3px; border-radius: 6px; }
    body #r17-daw-overlay .r17-pc-hint { display: none; }
    #arcade-game-container { justify-content: flex-start !important; padding: 6px; box-sizing: border-box; }
    #arcade-game-container > div:nth-child(1) { width: 100% !important; max-width: none !important; margin-bottom: 4px !important;
      box-sizing: border-box; padding-left: calc(54px + env(safe-area-inset-left)); padding-right: env(safe-area-inset-right); }
    #arcade-game-container > div:nth-child(1) > div { font-size: 11px !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #arcade-game-container > div:nth-child(1) > button { font-size: 10px !important; padding: 6px 10px !important; }
    #arcade-game-container > div:nth-child(2) { width: auto !important; max-width: 64vw !important; aspect-ratio: 16 / 9;
      height: calc(100vh - 46px) !important; height: calc(100dvh - 46px) !important; max-height: none !important; border-width: 4px !important; }
    #arcade-game-container > div:nth-child(3) { display: none !important; }

    #m-pad { position: fixed; inset: 0; z-index: 38000; pointer-events: none; display: none; touch-action: none;
      font-family: 'Courier New', monospace; }
    #m-pad .m-set { display: none; }
    #m-pad[data-mode="arcade"] .m-set[data-mode="arcade"], #m-pad[data-mode="dendy"] .m-set[data-mode="dendy"],
    #m-pad[data-mode="pc"] .m-set[data-mode="pc"] { display: block; }
    #m-pad .m-btn { width: 72px; height: 72px; font-size: 13px; }
    #m-pad .m-pill { width: 74px; height: 30px; border-radius: 15px; font-size: 10px; }
    .m-l { left: calc(14px + env(safe-area-inset-left)); }
    .m-r { right: calc(14px + env(safe-area-inset-right)); }
    #m-dpad { position: absolute; pointer-events: auto; width: 136px; height: 136px; bottom: calc(16px + env(safe-area-inset-bottom));
      left: calc(10px + env(safe-area-inset-left)); touch-action: none; }
    #m-dpad div { position: absolute; background: rgba(10, 10, 16, 0.6); border: 1px solid rgba(255, 255, 255, 0.25); color: #ccc;
      display: flex; align-items: center; justify-content: center; font-size: 15px; box-sizing: border-box; }
    #m-dpad .u { left: 46px; top: 0; width: 44px; height: 50px; border-radius: 8px 8px 0 0; }
    #m-dpad .d { left: 46px; bottom: 0; width: 44px; height: 50px; border-radius: 0 0 8px 8px; }
    #m-dpad .l { top: 46px; left: 0; width: 50px; height: 44px; border-radius: 8px 0 0 8px; }
    #m-dpad .r { top: 46px; right: 0; width: 50px; height: 44px; border-radius: 0 8px 8px 0; }
    #m-dpad .c { left: 46px; top: 46px; width: 44px; height: 44px; border-width: 0; }
    #m-dpad div.on { background: rgba(196, 22, 28, 0.75); color: #fff; }
    #m-pad .m-btn.ab { color: #ffcf2b; border-color: rgba(255, 207, 43, 0.6); font-size: 22px; }
    #m-pc-touch { position: absolute; inset: 0; z-index: 2; touch-action: none; }
    #m-pc-hint { position: absolute; width: 112px; font-size: 9px; line-height: 1.5; color: #ffe3a0; letter-spacing: 0.5px;
      bottom: calc(100px + env(safe-area-inset-bottom)); }
    #m-pc-kbd { position: fixed; left: 50%; bottom: 0; width: 2px; height: 2px; opacity: 0; border: 0; padding: 0; font-size: 16px; }
  `;
  document.head.appendChild(st);

  const root = document.createElement('div');
  root.id = 'mobile-controls';
  root.innerHTML = `
    <div id="m-joy"><div id="m-knob"></div><div id="m-joy-hint">ходьба &middot; до края — бег</div></div>
    <div class="m-btn" id="m-act">E<small>ДЕЙСТВИЕ</small></div>
    <div class="m-btn" id="m-light">F<small>ФОНАРЬ</small></div>
    <div class="m-btn" id="m-map">M<small>КАРТА</small></div>
    <div class="m-btn" id="m-pause">&#10073;&#10073;</div>
    <div class="m-btn" id="m-full">&#9974;</div>`;
  document.body.appendChild(root);
  if (!fsSupported) document.getElementById('m-full').style.display = 'none';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'm-close';
  closeBtn.textContent = '✕';
  document.body.appendChild(closeBtn);

  const rotate = document.createElement('div');
  rotate.id = 'm-rotate';
  rotate.innerHTML = '<div class="ico">&#128241;</div><div>ПОВЕРНИТЕ ТЕЛЕФОН ГОРИЗОНТАЛЬНО</div>' +
    '<button id="m-rotate-skip">ИГРАТЬ ВЕРТИКАЛЬНО</button>';
  document.body.appendChild(rotate);
  let rotateDismissed = false;
  document.getElementById('m-rotate-skip').addEventListener('click', () => { rotateDismissed = true; rotate.style.display = 'none'; });

  // Текст стартового экрана — про касания, а не про клавиатуру
  const instr = document.getElementById('instructions');
  if (instr) {
    const restart = document.getElementById('restart-memories');
    instr.innerHTML = '<h1>ВОЙТИ В ЛОКАЦИЮ</h1><p>[ Коснитесь экрана для входа ]</p>' +
      '<p>Левая половина экрана — ходьба (палец к краю — бег)</p><p>Правая половина — обзор</p>' +
      '<p style="color: #ffea9f; font-weight: bold; margin-top: 8px;">[ E ] — взаимодействие (кнопка светится рядом с предметом)</p>' +
      '<p style="color: #5bc0be; font-weight: bold; margin-top: 4px;">[ M ] — карта &nbsp; [ F ] — фонарь &nbsp; &#10073;&#10073; — пауза</p>' +
      '<p style="color: #c9a0d8; margin-top: 12px;">Взаимодействуй с предметами — так восстанавливаются её воспоминания</p>';
    if (restart) instr.appendChild(restart);
  }
  const introSkip = document.getElementById('intro-skip');
  if (introSkip) introSkip.textContent = 'пропустить';

  // «Начать игру» — первый жест пользователя: сразу просим полный экран
  const startBtn = document.getElementById('loading-start');
  if (startBtn) startBtn.addEventListener('click', enterFullscreen);

  // ------------------------------------------------------------------ клавиши (общая логика с ПК)
  const KEY_NAMES = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyE: 'e', KeyF: 'f', KeyM: 'm', ShiftLeft: 'Shift', Escape: 'Escape' };
  function sendKey(type, code) {
    document.dispatchEvent(new KeyboardEvent(type, { code, key: KEY_NAMES[code] || code, bubbles: true, cancelable: true }));
  }
  function tapKey(code) {
    sendKey('keydown', code);
    sendKey('keyup', code);
  }

  const held = { KeyW: false, KeyA: false, KeyS: false, KeyD: false, ShiftLeft: false };
  function setHeld(code, on) {
    if (held[code] === on) return;
    held[code] = on;
    sendKey(on ? 'keydown' : 'keyup', code);
  }

  // ------------------------------------------------------------------ джойстик и обзор
  const joy = document.getElementById('m-joy');
  const knob = document.getElementById('m-knob');
  const JOY_R = 56;
  let joyId = null, joyX = 0, joyY = 0;
  let lookId = null, lookX = 0, lookY = 0;
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const LOOK_SPEED = 0.0055;

  function joyHome() {
    joy.style.left = '';
    joy.style.top = '';
    knob.style.transform = '';
    joy.classList.remove('active', 'run');
  }

  function resetInput() {
    joyId = lookId = null;
    joyHome();
    Object.keys(held).forEach((c) => setHeld(c, false));
  }

  function moveJoy(x, y) {
    let dx = x - joyX, dy = y - joyY;
    const len = Math.hypot(dx, dy);
    if (len > JOY_R) { dx *= JOY_R / len; dy *= JOY_R / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / JOY_R, ny = dy / JOY_R;
    const mag = Math.min(1, len / JOY_R);
    const dead = 0.3;
    setHeld('KeyW', ny < -dead);
    setHeld('KeyS', ny > dead);
    setHeld('KeyA', nx < -dead);
    setHeld('KeyD', nx > dead);
    const run = mag > 0.93;
    setHeld('ShiftLeft', run);
    joy.classList.toggle('run', run);
  }

  function isControl(el) {
    return !!(el && el.closest && el.closest('.m-btn'));
  }

  function onTouchStart(e) {
    if (!controls.isLocked) return;
    for (const t of e.changedTouches) {
      if (isControl(t.target)) continue;
      if (t.clientX < window.innerWidth * 0.42 && joyId === null) {
        joyId = t.identifier;
        joyX = t.clientX; joyY = t.clientY;
        joy.style.left = joyX + 'px';
        joy.style.top = joyY + 'px';
        joy.classList.add('active');
        e.preventDefault();
      } else if (lookId === null) {
        lookId = t.identifier;
        lookX = t.clientX; lookY = t.clientY;
        e.preventDefault();
      }
    }
  }

  function onTouchMove(e) {
    if (!controls.isLocked) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        moveJoy(t.clientX, t.clientY);
        e.preventDefault();
      } else if (t.identifier === lookId) {
        const dx = t.clientX - lookX, dy = t.clientY - lookY;
        lookX = t.clientX; lookY = t.clientY;
        euler.setFromQuaternion(camera.quaternion);
        euler.y -= dx * LOOK_SPEED;
        euler.x -= dy * LOOK_SPEED;
        euler.x = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, euler.x));
        camera.quaternion.setFromEuler(euler);
        e.preventDefault();
      }
    }
  }

  function onTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        joyHome();
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].forEach((c) => setHeld(c, false));
      } else if (t.identifier === lookId) {
        lookId = null;
      }
    }
  }

  window.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);

  // ------------------------------------------------------------------ кнопки
  // Действие срабатывает на отпускание пальца (touchend) — только так браузер считает это жестом
  // пользователя и разрешает звук и видео предметов.
  function bindButton(id, action) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('down'); }, { passive: false });
    el.addEventListener('touchend', (e) => { e.preventDefault(); el.classList.remove('down'); action(); }, { passive: false });
    el.addEventListener('touchcancel', () => el.classList.remove('down'));
    el.addEventListener('click', action);       // на случай стилуса / мыши
  }
  bindButton('m-act', () => tapKey('KeyE'));
  bindButton('m-light', () => tapKey('KeyF'));
  bindButton('m-map', () => tapKey('KeyM'));
  bindButton('m-pause', () => controls.unlock());
  bindButton('m-full', toggleFullscreen);

  // ✕ — закрыть открытое окно (записку, комикс, автомат, компьютер, карту...)
  function closeOpenUI() {
    const lib = window.RoomLibrary;
    const mapModal = document.getElementById('map-modal');
    if (mapModal && mapModal.style.display === 'flex') { tapKey('KeyM'); return; }
    if (lib && lib.isGameActive && lib.isGameActive()) { lib.closeArcadeGame(controls); return; }
    if (lib && lib.isJukeboxActive && lib.isJukeboxActive()) { lib.closeJukebox(controls); return; }
    if (lib && lib.isVoiceBoxActive && lib.isVoiceBoxActive()) { lib.closeVoiceBox(controls); return; }
    sendKey('keydown', 'Escape');
    sendKey('keyup', 'Escape');
  }
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeOpenUI(); });

  // ------------------------------------------------------------------ экранные кнопки для мини-игр
  // Аркадный автомат («В АД и без меня»), Денди и компьютер с Windows 95 работают в iframe и ждут клавиатуру
  // и мышь. Кнопки посылают нажатия прямо в iframe, а для Windows 95 экран превращается в тачпад.
  const pad = document.createElement('div');
  pad.id = 'm-pad';
  pad.innerHTML = `
    <div class="m-set" data-mode="arcade">
      <div class="m-btn m-l" data-key="Space" style="bottom: calc(24px + env(safe-area-inset-bottom)); width: 84px; height: 84px;">ПРЫЖОК<small>SPACE</small></div>
      <div class="m-btn m-r" data-key="KeyX" style="bottom: calc(24px + env(safe-area-inset-bottom));">ОГОНЬ<small>X</small></div>
      <div class="m-btn m-r" data-key="KeyZ" style="bottom: calc(110px + env(safe-area-inset-bottom));">КАТАНА<small>Z</small></div>
    </div>
    <div class="m-set" data-mode="dendy">
      <div id="m-dpad"><div class="u">&#9650;</div><div class="d">&#9660;</div><div class="l">&#9664;</div><div class="r">&#9654;</div><div class="c"></div></div>
      <div class="m-btn m-pill m-l" data-key="ShiftLeft" style="bottom: calc(166px + env(safe-area-inset-bottom)); left: calc(42px + env(safe-area-inset-left));">SELECT</div>
      <div class="m-btn ab" data-key="KeyZ" style="width: 62px; height: 62px; bottom: calc(22px + env(safe-area-inset-bottom)); right: calc(84px + env(safe-area-inset-right));">B</div>
      <div class="m-btn ab" data-key="KeyX" style="width: 62px; height: 62px; bottom: calc(56px + env(safe-area-inset-bottom)); right: calc(14px + env(safe-area-inset-right));">A</div>
      <div class="m-btn m-pill m-r" data-key="Enter" style="bottom: calc(166px + env(safe-area-inset-bottom));">START</div>
    </div>
    <div class="m-set" data-mode="pc">
      <div id="m-pc-hint" class="m-l">палец по экрану — мышь<br>тап — клик<br>тап двумя пальцами — правый клик<br>держите ЛКМ и ведите — перетаскивание</div>
      <div class="m-btn m-l" id="m-pc-kb" style="bottom: calc(24px + env(safe-area-inset-bottom)); font-size: 26px;">&#9000;<small>КЛАВИАТУРА</small></div>
      <div class="m-btn m-r" id="m-pc-lmb" style="bottom: calc(24px + env(safe-area-inset-bottom)); width: 80px; height: 80px;">ЛКМ</div>
      <div class="m-btn m-r" id="m-pc-rmb" style="bottom: calc(116px + env(safe-area-inset-bottom)); width: 60px; height: 60px; right: calc(24px + env(safe-area-inset-right));">ПКМ</div>
    </div>`;
  document.body.appendChild(pad);

  let padMode = null;
  const padHeld = new Set();          // клавиши, нажатые в текущем iframe

  function padIframe() {
    const id = padMode === 'arcade' ? 'arcade-iframe' : padMode === 'dendy' ? 'r17-dendy-iframe' : padMode === 'pc' ? 'r17-pc-iframe' : null;
    return id ? document.getElementById(id) : null;
  }

  function padKey(type, code) {
    const f = padIframe();
    try {
      const w = f.contentWindow;
      w.document.dispatchEvent(new w.KeyboardEvent(type, { code, key: KEY_NAMES[code] || code, bubbles: true, cancelable: true }));
    } catch (e) {}
  }

  function padPress(code, on) {
    if (on === padHeld.has(code)) return;
    if (on) padHeld.add(code); else padHeld.delete(code);
    padKey(on ? 'keydown' : 'keyup', code);
  }

  function padReleaseAll() {
    padHeld.forEach((code) => padKey('keyup', code));
    padHeld.clear();
    pcSetButton(0, false);
    pcSetButton(2, false);
  }

  // Звук Денди: AudioContext внутри iframe можно разбудить только по жесту пользователя (отпускание пальца)
  function wakeDendyAudio() {
    if (padMode !== 'dendy') return;
    try { padIframe().contentWindow.dendy.resume(); } catch (e) {}
  }

  pad.querySelectorAll('[data-key]').forEach((el) => {
    const code = el.dataset.key;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('down'); padPress(code, true); }, { passive: false });
    const up = (e) => { e.preventDefault(); el.classList.remove('down'); padPress(code, false); wakeDendyAudio(); };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
  });

  // Крестовина Денди: палец можно вести, не отрывая — направление (и диагонали) меняется на ходу
  const dpad = document.getElementById('m-dpad');
  const DPAD_KEYS = { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' };
  let dpadId = null;
  function dpadSet(x, y) {
    const r = dpad.getBoundingClientRect();
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    const dead = 12;
    const on = x === null ? {} : {
      u: dy < -dead && Math.abs(dy) > Math.abs(dx) * 0.45,
      d: dy > dead && Math.abs(dy) > Math.abs(dx) * 0.45,
      l: dx < -dead && Math.abs(dx) > Math.abs(dy) * 0.45,
      r: dx > dead && Math.abs(dx) > Math.abs(dy) * 0.45
    };
    for (const k in DPAD_KEYS) {
      padPress(DPAD_KEYS[k], !!on[k]);
      dpad.querySelector('.' + k).classList.toggle('on', !!on[k]);
    }
  }
  dpad.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    dpadId = t.identifier;
    dpadSet(t.clientX, t.clientY);
  }, { passive: false });
  dpad.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === dpadId) dpadSet(t.clientX, t.clientY);
  }, { passive: false });
  const dpadEnd = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === dpadId) { dpadId = null; dpadSet(null, null); wakeDendyAudio(); }
    }
  };
  dpad.addEventListener('touchend', dpadEnd, { passive: false });
  dpad.addEventListener('touchcancel', dpadEnd, { passive: false });

  // --- Windows 95: экран — тачпад, мышь двигается относительными сдвигами (как у PS/2-мыши в эмуляторе)
  const PC_MOUSE_SPEED = 1.3;
  const pcButtons = [false, false, false];   // левая, средняя, правая — зажатые экранными кнопками
  let pcTapButtons = [false, false, false];  // короткие клики от тапов
  let pcTouch = null, pcTwoFinger = null, pcScale = 1;

  function pcEmu() {
    try { return document.getElementById('r17-pc-iframe').contentWindow.emulator || null; } catch (e) { return null; }
  }
  function pcSendButtons() {
    const emu = pcEmu();
    if (!emu || !emu.bus) return;
    emu.bus.send('mouse-click', [pcButtons[0] || pcTapButtons[0], false, pcButtons[2] || pcTapButtons[2]]);
  }
  function pcSetButton(i, on) {
    if (pcButtons[i] === on) return;
    pcButtons[i] = on;
    pcSendButtons();
  }
  function pcClick(i) {
    pcTapButtons[i] = true;
    pcSendButtons();
    setTimeout(() => { pcTapButtons[i] = false; pcSendButtons(); }, 60);
  }

  function bindHold(id, onDown, onUp) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('down'); onDown(); }, { passive: false });
    const up = (e) => { e.preventDefault(); el.classList.remove('down'); onUp(); };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
  }
  bindHold('m-pc-lmb', () => pcSetButton(0, true), () => pcSetButton(0, false));
  bindHold('m-pc-rmb', () => pcSetButton(2, true), () => pcSetButton(2, false));

  // Слой поверх экрана компьютера (создаётся, когда комната [17] построила окно компьютера)
  function ensurePcTouch() {
    const frame = document.getElementById('r17-pc-frame');
    if (!frame || document.getElementById('m-pc-touch')) return;
    const layer = document.createElement('div');
    layer.id = 'm-pc-touch';
    frame.appendChild(layer);
    layer.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length >= 2) {
        pcTouch = null;
        pcTwoFinger = { t0: performance.now(), moved: false };
        return;
      }
      const t = e.changedTouches[0];
      pcTouch = { id: t.identifier, x: t.clientX, y: t.clientY, t0: performance.now(), dist: 0 };
    }, { passive: false });
    layer.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (pcTwoFinger) { pcTwoFinger.moved = true; return; }
      if (!pcTouch) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== pcTouch.id) continue;
        const dx = t.clientX - pcTouch.x, dy = t.clientY - pcTouch.y;
        pcTouch.x = t.clientX; pcTouch.y = t.clientY;
        pcTouch.dist += Math.abs(dx) + Math.abs(dy);
        const emu = pcEmu();
        const k = PC_MOUSE_SPEED / pcScale;
        if (emu && emu.bus) emu.bus.send('mouse-delta', [dx * k, -dy * k]);
      }
    }, { passive: false });
    const end = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (pcTwoFinger) {
        if (e.touches.length === 0) {
          if (!pcTwoFinger.moved && now - pcTwoFinger.t0 < 400) pcClick(2);
          pcTwoFinger = null;
        }
        return;
      }
      if (!pcTouch) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== pcTouch.id) continue;
        if (e.type === 'touchend' && pcTouch.dist < 12 && now - pcTouch.t0 < 300) pcClick(0);
        pcTouch = null;
      }
    };
    layer.addEventListener('touchend', end, { passive: false });
    layer.addEventListener('touchcancel', end, { passive: false });
  }

  // Внутри iframe компьютера убираем рамку «монитора» и масштабируем экран 640×480 под размер окна
  function fitPcScreen() {
    const f = document.getElementById('r17-pc-iframe');
    let d;
    try { d = f && f.contentDocument; } catch (e) { return; }
    if (!d || !d.body) return;
    if (!d.getElementById('m-pc-style')) {
      const s = d.createElement('style');
      s.id = 'm-pc-style';
      s.textContent = 'html, body { background: #000 !important; } #window-header, #status-bar { display: none !important; }' +
        '#monitor-case { padding: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; flex-shrink: 0; transform-origin: center; }';
      d.head.appendChild(s);
    }
    const mc = d.getElementById('monitor-case');
    if (!mc || !f.clientWidth) return;
    const sc = Math.min(f.clientWidth / 640, f.clientHeight / 480);
    if (Math.abs(sc - pcScale) > 0.001 || !mc.style.transform) {
      pcScale = sc;
      mc.style.transform = `scale(${sc})`;
    }
  }

  // Клавиатура телефона для Windows 95: скрытое поле, набранный текст уходит в эмулятор
  const kbd = document.createElement('input');
  kbd.id = 'm-pc-kbd';
  kbd.type = 'text';
  kbd.setAttribute('autocomplete', 'off');
  kbd.setAttribute('autocorrect', 'off');
  kbd.setAttribute('autocapitalize', 'off');
  kbd.setAttribute('spellcheck', 'false');
  document.body.appendChild(kbd);
  const KBD_SENTINEL = '_';          // всегда держим символ в поле, чтобы «стереть» тоже давало событие
  kbd.value = KBD_SENTINEL;
  function pcScancodes(codes) {
    const emu = pcEmu();
    if (emu && emu.keyboard_send_scancodes) emu.keyboard_send_scancodes(codes);
  }
  kbd.addEventListener('keydown', (e) => {
    e.stopPropagation();             // иначе main.js / комната [17] вернут фокус в iframe и клавиатура закроется
    if (e.key === 'Enter') { e.preventDefault(); pcScancodes([0x1C, 0x9C]); }
  });
  kbd.addEventListener('keyup', (e) => e.stopPropagation());
  kbd.addEventListener('input', (e) => {
    if (e.isComposing) return;
    const v = kbd.value;
    if (v.length < KBD_SENTINEL.length) pcScancodes([0x0E, 0x8E]);       // Backspace
    else {
      const text = v.slice(KBD_SENTINEL.length);
      const emu = pcEmu();
      if (text && emu && emu.keyboard_send_text) emu.keyboard_send_text(text);
    }
    kbd.value = KBD_SENTINEL;
  });
  kbd.addEventListener('compositionend', () => kbd.dispatchEvent(new Event('input')));
  const kbBtn = document.getElementById('m-pc-kb');
  kbBtn.addEventListener('touchstart', (e) => { e.preventDefault(); kbBtn.classList.add('down'); }, { passive: false });
  kbBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    kbBtn.classList.remove('down');
    if (document.activeElement === kbd) kbd.blur();
    else { kbd.value = KBD_SENTINEL; kbd.focus(); }
  }, { passive: false });

  function isShown(id) {
    const el = document.getElementById(id);
    return !!el && el.style.display === 'flex';
  }

  function updatePad() {
    const lib = window.RoomLibrary;
    let mode = null;
    if (lib && lib.isGameActive && lib.isGameActive()) mode = 'arcade';
    else if (isShown('r17-dendy-overlay')) mode = 'dendy';
    else if (isShown('r17-pc-overlay')) mode = 'pc';
    if (mode !== padMode) {
      padReleaseAll();
      if (dpadId !== null) { dpadId = null; dpadSet(null, null); }
      pcTouch = pcTwoFinger = null;
      if (padMode === 'pc' && document.activeElement === kbd) kbd.blur();
      padMode = mode;
      pad.style.display = mode ? 'block' : 'none';
      pad.dataset.mode = mode || '';
    }
    if (mode === 'pc') { ensurePcTouch(); fitPcScreen(); }
    return mode;
  }

  // ------------------------------------------------------------------ состояние интерфейса
  const actBtn = document.getElementById('m-act');
  const lightBtn = document.getElementById('m-light');
  const blocker = document.getElementById('blocker');
  const flashStatus = document.getElementById('flashlight-status');
  const loadingScreen = document.getElementById('loading-screen');
  const PROMPTS = '#interact-prompt, [id$="-prompt"], [id$="prompt-tag"]';
  let promptEls = [], promptScanAt = 0;

  function anyPromptVisible(now) {
    if (now > promptScanAt) {                     // подсказки модули создают сами — список обновляем раз в 2 с
      promptEls = [...document.querySelectorAll(PROMPTS)];
      promptScanAt = now + 2000;
    }
    for (let i = 0; i < promptEls.length; i++) {
      const el = promptEls[i];
      const d = el.style.display;
      if (d && d !== 'none') return true;
    }
    return false;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const loading = window.__loading || (loadingScreen && loadingScreen.style.display !== 'none');
    const cutscene = window.MemoryManager && window.MemoryManager.isCutscene && window.MemoryManager.isCutscene();
    const playing = controls.isLocked && !cutscene;
    root.classList.toggle('show', playing);
    if (playing) {
      actBtn.classList.toggle('ready', anyPromptVisible(now));
      lightBtn.classList.toggle('on', !!(flashStatus && /ВКЛ$/.test(flashStatus.textContent)));
    } else if (joyId !== null || lookId !== null) {
      resetInput();
    }
    const padActive = updatePad();
    // Окно открыто (мышь «отпущена», но экран паузы скрыт) — показываем ✕.
    // Автомат открывается поверх экрана паузы, поэтому для мини-игр ✕ показываем всегда.
    const intro = document.getElementById('intro');
    // «Ледяное сердце» (игра в игре) — со своим сенсорным управлением и паузой, ✕ дома ей не нужен
    const libR = window.RoomLibrary;
    const blade = !!(libR && libR.isBladeActive && libR.isBladeActive());
    const uiOpen = !blade && (!!padActive || (!controls.isLocked && !loading && !cutscene && blocker && blocker.style.display === 'none' &&
      !(intro && intro.classList.contains('show') && !intro.classList.contains('hide'))));
    closeBtn.style.display = uiOpen ? 'block' : 'none';
    // Вертикальный экран
    const portrait = window.innerHeight > window.innerWidth;
    rotate.style.display = portrait && !rotateDismissed && !loading ? 'flex' : 'none';
  }
  requestAnimationFrame(tick);

  window.MobileControls = { enterFullscreen, toggleFullscreen };
})();
