/**
 * ЛЕДЯНОЕ СЕРДЦЕ — ядро: настройки качества, математика, ввод (клавиатура/мышь/тач), синтезированный звук.
 * Всё лежит в window.B, остальные модули дописывают туда свои части.
 */
window.B = (function () {
  const B = {};

  // ------------------------------------------------------------------ устройство и качество
  let parentMobile = false;
  try { parentMobile = !!(window.parent && window.parent !== window && window.parent.__isMobile); } catch (e) {}
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const forced = /[?&]mobile=(\d)/.exec(location.search);
  B.mobile = forced ? forced[1] === '1' : (parentMobile || (coarse && 'ontouchstart' in window));
  B.Q = B.mobile
    ? { maxDpr: 1.0, minDpr: 0.55, particles: 700, decor: 0.5, fogPlanes: 3, antialias: false, trailSeg: 18 }
    : { maxDpr: Math.min(window.devicePixelRatio || 1, 1.5), minDpr: 0.7, particles: 1800, decor: 1, fogPlanes: 6, antialias: (window.devicePixelRatio || 1) < 1.5, trailSeg: 28 };
  document.body.classList.add(B.mobile ? 'mobile' : 'desktop');

  // ------------------------------------------------------------------ математика
  B.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  B.lerp = (a, b, t) => a + (b - a) * t;
  B.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  B.smooth = (t) => t * t * (3 - 2 * t);
  B.easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
  B.easeIn = (t) => t * t * t;
  B.rand = (a, b) => a + Math.random() * (b - a);
  B.angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  B.dampAngle = (a, b, k, dt) => a + B.angDiff(a, b) * (1 - Math.exp(-k * dt));
  // детерминированный ГСЧ для декораций уровней
  B.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };
  // расстояние от точки до отрезка (для хитбоксов клинка)
  const _ab = new THREE.Vector3(), _ap = new THREE.Vector3();
  B.distPointSeg = function (p, a, b) {
    _ab.subVectors(b, a); _ap.subVectors(p, a);
    const t = B.clamp(_ap.dot(_ab) / Math.max(1e-6, _ab.lengthSq()), 0, 1);
    _ab.multiplyScalar(t).add(a);
    return _ab.distanceTo(p);
  };

  // ------------------------------------------------------------------ общие материалы: «рисованная» ступенчатая заливка
  function makeGradient(steps) {
    const data = new Uint8Array(steps.length * 4);
    steps.forEach((v, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
    const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  B.toonGrad = makeGradient([70, 150, 255]);
  B.toon = (color, extra) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: B.toonGrad }, extra || {}));
  B.ink = (color) => new THREE.MeshBasicMaterial({ color: color === undefined ? 0x050304 : color });

  // ------------------------------------------------------------------ ввод
  const I = {
    mx: 0, my: 0,            // движение (x — вправо, y — вперёд), -1..1
    lookX: 0, lookY: 0,      // накопленный поворот камеры (пиксели)
    held: {},                // удерживаемые действия
    pressed: {},             // нажатия за кадр
    locked: false,
    enabled: false
  };
  B.input = I;
  const keys = {};
  const KEYMAP = {
    Space: 'jmp', ShiftLeft: 'dsh', ShiftRight: 'dsh', KeyL: 'dsh', KeyJ: 'atk', KeyK: 'spc',
    Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', Tab: 'lock', KeyR: 'lock', KeyQ: 'beer', KeyF: 'wpn', Escape: 'pause', KeyP: 'pause'
  };
  function press(act) {
    if (!I.held[act]) I.pressed[act] = true;
    I.held[act] = true;
  }
  function release(act) { I.held[act] = false; }
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    const a = KEYMAP[e.code];
    if (a) { press(a); e.preventDefault(); }
    if (B.audio) B.audio.resume();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    const a = KEYMAP[e.code];
    if (a) release(a);
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in I.held) I.held[k] = false; });

  const view = document.getElementById('view');
  view.addEventListener('mousedown', (e) => {
    if (B.mobile) return;
    if (!I.locked && I.enabled) { B.requestLock(); return; }
    if (e.button === 0) press('atk');
    else if (e.button === 2) press('spc');
    else if (e.button === 1) { press('lock'); e.preventDefault(); }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) release('atk');
    else if (e.button === 2) release('spc');
    else if (e.button === 1) release('lock');
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => {
    if (!I.locked) return;
    I.pressed[e.deltaY > 0 ? 'wnext' : 'wprev'] = true;
  }, { passive: true });
  document.addEventListener('mousemove', (e) => {
    if (!I.locked) return;
    // защита от скачков, которые иногда даёт pointer lock в Chrome
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
    I.lookX += e.movementX; I.lookY += e.movementY;
  });
  B.requestLock = function () {
    if (B.mobile) return;
    try {
      const p = view.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  };
  document.addEventListener('pointerlockchange', () => {
    I.locked = document.pointerLockElement === view;
    if (B.onLockChange) B.onLockChange(I.locked);
  });

  // --- тач: левый стик, камера — свободная часть экрана, кнопки
  const stick = document.getElementById('stick');
  const knob = stick.querySelector('i');
  let stickId = null, stickCx = 0, stickCy = 0;
  const looks = new Map();
  stick.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    stickId = t.identifier;
    const r = stick.getBoundingClientRect();
    stickCx = r.left + r.width / 2; stickCy = r.top + r.height / 2;
    moveStick(t);
  }, { passive: false });
  function moveStick(t) {
    let dx = t.clientX - stickCx, dy = t.clientY - stickCy;
    const R = 56, d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    I.tmx = dx / R; I.tmy = -dy / R;
  }
  function endStick() { stickId = null; I.tmx = I.tmy = 0; knob.style.transform = ''; }
  document.querySelectorAll('#touch .tb').forEach((el) => {
    const act = el.dataset.act;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); el.classList.add('down'); press(act); if (B.audio) B.audio.resume(); }, { passive: false });
    const up = (e) => { e.preventDefault(); el.classList.remove('down'); release(act); };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
  });
  view.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) looks.set(t.identifier, { x: t.clientX, y: t.clientY });
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { moveStick(t); continue; }
      const l = looks.get(t.identifier);
      if (l) {
        I.lookX += (t.clientX - l.x) * 2.2; I.lookY += (t.clientY - l.y) * 2.2;
        l.x = t.clientX; l.y = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  function touchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) endStick();
      looks.delete(t.identifier);
    }
  }
  document.addEventListener('touchend', touchEnd);
  document.addEventListener('touchcancel', touchEnd);

  I.tmx = 0; I.tmy = 0;
  I.poll = function () {
    let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    if (I.tmx || I.tmy) { x = I.tmx; y = I.tmy; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    I.mx = x; I.my = y;
  };
  I.endFrame = function () {
    I.pressed = {};
    I.lookX = I.lookY = 0;
  };
  I.reset = function () {
    for (const k in keys) keys[k] = false;
    I.held = {}; I.pressed = {}; endStick();
  };

  // ------------------------------------------------------------------ звук (всё синтезируется — без файлов)
  const A = { ctx: null, master: null, sfx: null, music: null, noise: null, muted: false };
  B.audio = A;
  A.init = function () {
    if (A.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = A.ctx = new AC();
    A.master = ctx.createGain(); A.master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    A.master.connect(comp); comp.connect(ctx.destination);
    A.sfx = ctx.createGain(); A.sfx.gain.value = 0.9; A.sfx.connect(A.master);
    A.music = ctx.createGain(); A.music.gain.value = 0.42; A.music.connect(A.master);
    const len = ctx.sampleRate * 1.5;
    A.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // кривая перегруза
    A.dist = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; A.dist[i] = Math.tanh(x * 4); }
  };
  A.resume = function () { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); };

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function noiseSrc(t, dur, rate) {
    const s = A.ctx.createBufferSource();
    s.buffer = A.noise; s.playbackRate.value = rate || 1;
    s.start(t, Math.random() * 0.5, dur + 0.05);
    return s;
  }
  // свист клинка: шум через полосовой фильтр с ползущей частотой
  A.slash = function (pitch, heavy) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime, dur = heavy ? 0.32 : 0.2;
    const s = noiseSrc(t, dur), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(900 * pitch, t);
    f.frequency.exponentialRampToValueAtTime(3800 * pitch, t + dur * 0.4);
    f.frequency.exponentialRampToValueAtTime(600 * pitch, t + dur);
    env(g, t, 0.02, heavy ? 0.9 : 0.6, dur);
    s.connect(f); f.connect(g); g.connect(A.sfx);
    // металлический «звон» Ледяного сердца
    const o = A.ctx.createOscillator(), og = A.ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 2200 * pitch + Math.random() * 300;
    env(og, t + 0.03, 0.005, 0.05, 0.25);
    o.connect(og); og.connect(A.sfx); o.start(t); o.stop(t + 0.4);
  };
  A.hit = function (heavy) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const s = noiseSrc(t, 0.18, 0.6), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = heavy ? 1400 : 2400;
    env(g, t, 0.004, heavy ? 1.2 : 0.8, heavy ? 0.22 : 0.12);
    s.connect(f); f.connect(g); g.connect(A.sfx);
    const o = A.ctx.createOscillator(), og = A.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(heavy ? 140 : 200, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    env(og, t, 0.004, heavy ? 1.0 : 0.6, 0.16);
    o.connect(og); og.connect(A.sfx); o.start(t); o.stop(t + 0.25);
  };
  A.gun = function (shotgun) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const s = noiseSrc(t, shotgun ? 0.5 : 0.12, shotgun ? 0.5 : 1), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(shotgun ? 3000 : 5000, t); f.frequency.exponentialRampToValueAtTime(300, t + (shotgun ? 0.4 : 0.1));
    env(g, t, 0.002, shotgun ? 1.6 : 0.55, shotgun ? 0.45 : 0.09);
    s.connect(f); f.connect(g); g.connect(A.sfx);
    const o = A.ctx.createOscillator(), og = A.ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(shotgun ? 90 : 320, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    env(og, t, 0.002, shotgun ? 0.7 : 0.18, 0.12);
    o.connect(og); og.connect(A.sfx); o.start(t); o.stop(t + 0.2);
  };
  A.reload = function (rack) {   // металлический щелчок магазина / лязг затворов
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    for (let i = 0; i < (rack ? 2 : 1); i++) {
      const tt = t + i * 0.07;
      const s = noiseSrc(tt, 0.06, 2), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 6; f.frequency.value = rack ? 2600 + i * 900 : 1800;
      env(g, tt, 0.001, rack ? 0.7 : 0.5, 0.05);
      s.connect(f); f.connect(g); g.connect(A.sfx);
      const o = A.ctx.createOscillator(), og = A.ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(rack ? 1400 : 900, tt); o.frequency.exponentialRampToValueAtTime(300, tt + 0.04);
      env(og, tt, 0.001, 0.08, 0.04);
      o.connect(og); og.connect(A.sfx); o.start(tt); o.stop(tt + 0.08);
    }
  };
  A.whoosh = function (low) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const s = noiseSrc(t, 0.35), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(low ? 300 : 600, t); f.frequency.exponentialRampToValueAtTime(low ? 1200 : 2400, t + 0.15);
    env(g, t, 0.05, 0.45, 0.28);
    s.connect(f); f.connect(g); g.connect(A.sfx);
  };
  A.scream = function (pitch, dur) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime; dur = dur || 0.6;
    const o = A.ctx.createOscillator(), o2 = A.ctx.createOscillator(), ws = A.ctx.createWaveShaper(), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    const p = 180 * pitch;
    o.frequency.setValueAtTime(p * 1.6, t); o.frequency.exponentialRampToValueAtTime(p * 0.5, t + dur);
    o2.frequency.setValueAtTime(p * 1.63, t); o2.frequency.exponentialRampToValueAtTime(p * 0.47, t + dur);
    ws.curve = A.dist; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
    env(g, t, 0.03, 0.22, dur);
    o.connect(ws); o2.connect(ws); ws.connect(f); f.connect(g); g.connect(A.sfx);
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  };
  A.boom = function (big) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(big ? 90 : 120, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.6);
    env(g, t, 0.005, big ? 1.6 : 1.0, big ? 0.9 : 0.5);
    o.connect(g); g.connect(A.sfx); o.start(t); o.stop(t + 1);
    const s = noiseSrc(t, 0.8, 0.3), f = A.ctx.createBiquadFilter(), g2 = A.ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 700;
    env(g2, t, 0.005, big ? 1.0 : 0.6, 0.7);
    s.connect(f); f.connect(g2); g2.connect(A.sfx);
  };
  A.can = function () {        // «пшш» и три глотка
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    const s = noiseSrc(t, 0.4, 1.4), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 3000;
    env(g, t, 0.005, 0.5, 0.35);
    s.connect(f); f.connect(g); g.connect(A.sfx);
    for (let i = 0; i < 3; i++) {
      const o = A.ctx.createOscillator(), og = A.ctx.createGain(), tt = t + 0.45 + i * 0.22;
      o.type = 'sine'; o.frequency.setValueAtTime(260, tt); o.frequency.exponentialRampToValueAtTime(120, tt + 0.12);
      env(og, tt, 0.01, 0.35, 0.12);
      o.connect(og); og.connect(A.sfx); o.start(tt); o.stop(tt + 0.2);
    }
  };
  A.roar = function () {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    A.boom(true);
    for (let i = 0; i < 3; i++) {
      const o = A.ctx.createOscillator(), ws = A.ctx.createWaveShaper(), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + i * 23, t); o.frequency.linearRampToValueAtTime(48 + i * 9, t + 1.4);
      ws.curve = A.dist; f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1600, t + 0.3); f.frequency.linearRampToValueAtTime(200, t + 1.5);
      env(g, t, 0.08, 0.35, 1.5);
      o.connect(ws); ws.connect(f); f.connect(g); g.connect(A.sfx); o.start(t); o.stop(t + 1.7);
    }
  };
  A.chime = function (up) {     // порталы, смена уровня, подбор
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    [0, 3, 7, 12].forEach((n, i) => {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 220 * Math.pow(2, (up ? n : -n) / 12) * 2;
      env(g, t + i * 0.07, 0.01, 0.15, 0.6);
      o.connect(g); g.connect(A.sfx); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.8);
    });
  };

  return B;
})();
