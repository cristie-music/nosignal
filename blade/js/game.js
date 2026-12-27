/**
 * Главный модуль: рендер, камера от третьего лица, 10 кругов «Кровавого дворца», волны, очки и стиль-ранг, HUD, музыка.
 * Выход: postMessage родителю { type: 'blade-exit', reason: 'win' | 'death' | 'quit', score, level }.
 */
(function (B) {
  const V = THREE.Vector3;
  const G = {};
  B.game = G;
  G.enemies = B.enemies.list;
  G.lockTarget = null;
  G.levelIndex = 0;

  // ------------------------------------------------------------------ рендер
  const view = document.getElementById('view');
  const renderer = new THREE.WebGLRenderer({ antialias: B.Q.antialias, powerPreference: 'high-performance' });
  let dpr = B.Q.maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  view.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);
  scene.add(camera);
  // вспышка выстрелов/ударов — одна точечная лампа (количество источников не меняется → шейдеры не пересобираются)
  const flashLight = new THREE.PointLight(0xff6a30, 0, 9, 2);
  scene.add(flashLight);

  B.fx.init(scene);
  B.world.init(scene);
  B.hero.init(scene);
  B.enemies.init(scene);
  function onResize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    B.fx.resize(window.innerHeight, renderer.getPixelRatio());
  }
  window.addEventListener('resize', onResize);
  onResize();

  // ------------------------------------------------------------------ DOM
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const hud = {
    hp: $('hp').querySelector('.val'), hpLag: $('hp').querySelector('.lag'), dt: $('dt').querySelector('.val'),
    cans: document.querySelectorAll('#beers .can'), score: $('score'), lvl: $('lvl'), left: $('left-enemies'),
    style: $('style'), rank: $('rank'), rankName: $('rank-name'), rankBar: $('rank-bar').querySelector('i'), combo: $('combo'),
    wpns: document.querySelectorAll('.wpn'), boss: $('boss'), bossName: $('boss-name'), bossVal: $('boss').querySelector('.val'), bossLag: $('boss').querySelector('.lag'),
    lock: $('lock'), cm: $('center-msg'), cmS: $('cm-small'), cmB: $('cm-big'), cmSub: $('cm-sub'), flash: $('flash'), cutin: $('cutin'),
    portrait: $('portrait'), beerBtn: $('t-beer'),
    ammo: $('ammo'), ammoTxt: $('ammo').querySelector('span'), ammoBar: $('ammo-bar').querySelector('i')
  };
  let shownAmmo = '';

  // ------------------------------------------------------------------ музыка: её саундтрек 1.mp3 → 2.mp3 → по кругу (потоком, без загрузки целиком)
  const TRACKS = ['1.mp3', '2.mp3'];
  let music = null, trackIdx = 0, musicVol = 0.75;
  function startMusic() {
    if (!music) {
      music = new Audio();
      music.preload = 'auto';
      music.addEventListener('ended', () => { trackIdx = (trackIdx + 1) % TRACKS.length; music.src = TRACKS[trackIdx]; music.play().catch(() => {}); });
      music.src = TRACKS[0];
    }
    music.volume = musicVol;
    music.play().catch(() => {});
  }
  function setMusicVol(v) { musicVol = v; if (music) music.volume = v; }

  // ------------------------------------------------------------------ состояние игры
  let mode = 'title';             // title | play | pause | end
  let phase = 'intro';            // intro | fight | clear | portal | transit
  let phaseT = 0;
  let score = 0, timeScale = 1, hitstopT = 0, slowT = 0, slowK = 1, shakeA = 0;
  let camYaw = Math.PI, camPitch = 0.22, camDist = 5.3, camFov = 60;
  let waves = [], waveIdx = 0, toSpawn = [], spawnT = 0, killedInLevel = 0, levelTotal = 0;
  let portal = null;
  const camTarget = new V(), camPos = new V(), _v = new V(), _v2 = new V();

  // стиль-ранг как в DMC
  const RANKS = [
    [0, 'D', 'DISMAL'], [120, 'C', 'CRAZY'], [280, 'B', 'BADASS'], [480, 'A', 'APOCALYPTIC'],
    [720, 'S', 'SAVAGE!'], [1000, 'SS', 'SICK SKILLS!!'], [1350, 'SSS', 'SMOKIN\' SEXY STYLE!!!']
  ];
  let style = 0, styleShown = -1, combo = 0, comboT = 0, lastMove = '', sameMove = 0;
  function rankIndex() { let r = 0; for (let i = 0; i < RANKS.length; i++) if (style >= RANKS[i][0]) r = i; return r; }
  function addStyle(pts, move) {
    if (move) { if (move === lastMove) sameMove++; else sameMove = 0; lastMove = move; }
    const k = Math.max(0.25, 1 - sameMove * 0.18);          // однообразие — меньше стиля
    style = Math.min(1800, style + pts * k);
    combo++; comboT = 3;
  }
  G.styleBonus = function (pts, label) { addStyle(pts); if (label) G.message('', '', label, 0.8); };

  // ------------------------------------------------------------------ уровни и волны
  // состав по кругам: ранние — простые, дальше смешиваем всё, на 5-м и 10-м — боссы
  const POOLS = [
    ['wraith', 'wraith', 'doll'],
    ['wraith', 'doll', 'kikimora', 'imp'],
    ['wraith', 'doll', 'imp', 'shade', 'kikimora'],
    ['knight', 'wraith', 'rusalka', 'shade', 'doll'],
    ['wraith', 'imp', 'kikimora', 'shade'],
    ['reaper', 'likho', 'imp', 'wraith', 'rusalka'],
    ['leshy', 'reaper', 'shade', 'kikimora', 'doll', 'imp'],
    ['knight', 'likho', 'reaper', 'rusalka', 'shade', 'doll'],
    ['leshy', 'likho', 'knight', 'reaper', 'shade', 'rusalka', 'kikimora'],
    ['shade', 'shade', 'reaper', 'likho', 'imp', 'rusalka']
  ];
  function planLevel(i) {
    const L = B.world.LEVELS[i];
    const total = Math.round(4 + i * 1.7);
    const nWaves = i < 2 ? 2 : 3;
    const pool = POOLS[i];
    waves = [];
    for (let w = 0; w < nWaves; w++) {
      const n = Math.round(total / nWaves) + (w === nWaves - 1 ? 1 : 0);
      const list = [];
      for (let k = 0; k < n; k++) list.push(pool[(k + w * 2 + Math.floor(Math.random() * pool.length)) % pool.length]);
      waves.push(list);
    }
    if (L.boss === 'knight') waves[waves.length - 1] = ['gknight', 'wraith', 'wraith'];
    if (L.boss === 'heart') waves[waves.length - 1] = ['queen', 'shade', 'shade'];
    levelTotal = waves.reduce((s, w) => s + w.length, 0);
    killedInLevel = 0;
    waveIdx = 0;
    B.enemies.maxTokens = 2 + Math.floor(i / 3);
  }
  function maxAlive() { return (B.mobile ? 5 : 7) + Math.floor(G.levelIndex / 3); }

  function startLevel(i) {
    G.levelIndex = i;
    B.enemies.clear(); B.enemies.resetTokens();
    B.fx.clear();
    G.lockTarget = null;
    B.world.build(i);
    planLevel(i);
    const h = B.hero;
    h.pos.set(0, 0, 9); h.vel.set(0, 0, 0); h.yaw = Math.PI;
    camYaw = 0; camPitch = 0.28;
    if (portal) portal.visible = false;
    phase = 'intro'; phaseT = 0;
    const L = B.world.LEVELS[i];
    G.message(`КРУГ ${toRoman(i + 1)} / X`, L.name, L.sub, 3.2);
    hud.lvl.textContent = `КРУГ ${toRoman(i + 1)} · ${L.name}`;
    hud.boss.style.display = 'none';
    try { renderer.compile(scene, camera); } catch (e) {}
    B.audio.chime(true);
  }
  function toRoman(n) { return ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] || n; }

  function queueWave() {
    toSpawn = waves[waveIdx].slice();
    spawnT = 0.3;
    if (waveIdx > 0) G.message('', '', `волна ${waveIdx + 1} из ${waves.length}`, 1.5);
  }
  function spawnOne(type) {
    const h = B.hero.pos;
    let x = 0, z = 0;
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2, r = type === 'gknight' || type === 'queen' ? 12 : B.rand(10, 18);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (Math.hypot(x - h.x, z - h.z) > 7) break;
    }
    const e = B.enemies.spawn(type, x, z, G.levelIndex);
    if (e.boss) {
      hud.boss.style.display = 'block'; hud.bossName.textContent = e.T.boss; G.boss = e; bossLag = 1;
      G.message('', e.T.boss, '', 2.5);
      B.audio.roar();
    }
    return e;
  }
  G.spawnExtra = function (type, x, z) {
    if (G.enemies.filter((e) => e.alive).length > maxAlive() + 2) return;
    B.enemies.spawn(type, B.clamp(x, -18, 18), B.clamp(z, -18, 18), G.levelIndex);
    levelTotal++;
  };

  // портал на следующий круг
  function makePortal() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    ring.position.y = 1.9; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), new THREE.MeshBasicMaterial({ color: 0x200000, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    disc.position.y = 1.9; g.add(disc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 15; g.add(beam);
    g.userData = { ring, disc, beam };
    g.visible = false;
    scene.add(g);
    return g;
  }
  portal = makePortal();

  // ------------------------------------------------------------------ сообщения, вспышки, тряска
  let msgT = 0;
  G.message = function (small, big, sub, dur) {
    hud.cmS.textContent = small || ''; hud.cmB.textContent = big || ''; hud.cmSub.textContent = sub || '';
    hud.cm.classList.add('on'); msgT = dur || 2;
  };
  let flashA = 0, flashColor = '#fff';
  function flash(a, color) { flashA = Math.max(flashA, a); if (color && color !== flashColor) { flashColor = color; hud.flash.style.background = color; } }
  G.shake = (a) => { shakeA = Math.max(shakeA, a); };
  G.hitstop = (t) => { hitstopT = Math.max(hitstopT, t); };
  function slowmo(t, k) { slowT = Math.max(slowT, t); slowK = k; }
  let lightT = 0;
  function lightFlash(p, i, color) { flashLight.position.copy(p); flashLight.intensity = i; flashLight.color.set(color || 0xff6a30); lightT = 0.07; }

  // ------------------------------------------------------------------ попадания по монстрам
  function scoreFor(base) { return Math.round(base * (1 + G.levelIndex * 0.12) * (1 + rankIndex() * 0.25)); }
  G.meleeHit = function (e, o) {
    const killed = B.enemies.hit(e, o.dmg, o.dir, o.kb, o.launch, o.heavy, o.slam);
    B.fx.sparks(o.point, o.dir, o.heavy ? 22 : 12, o.heavy ? 9 : 6, B.hero.isDemon() ? [1, 0.1, 0.05] : [1, 0.85, 0.9]);
    B.fx.ink(o.point, o.dir, o.heavy ? 18 : 9, o.heavy ? 6 : 4, true);
    if (Math.random() < 0.5) B.fx.decal(e.pos, B.rand(0.8, 1.6), 0x200004);
    B.audio.hit(o.heavy);
    G.hitstop(o.finisher ? 0.11 : o.heavy ? 0.07 : 0.045);
    G.shake(o.heavy ? 0.35 : 0.15);
    lightFlash(o.point, o.heavy ? 6 : 3, 0xffd0d0);
    addStyle(o.heavy ? 45 : 28, B.hero.S.atkName + (o.air ? 'air' : ''));
    if (o.air) addStyle(10);
    score += scoreFor(o.heavy ? 12 : 6);
    if (killed && o.finisher) { slowmo(0.5, 0.3); flash(0.25, '#fff'); }
  };
  G.gunHit = function (e, dmg, point) {
    if (!e.alive) return;
    const pistol = dmg < 12;
    B.enemies.hit(e, dmg, null, 0, 0, false);
    if (e.air && pistol) e.vel.y = Math.max(e.vel.y, 1.2);          // пистолеты держат врага в воздухе
    B.fx.sparks(point, null, 4, 4, [1, 0.7, 0.3]);
    if (Math.random() < 0.3) B.fx.ink(point, null, 3, 2, true);
    addStyle(pistol ? 6 : 20, pistol ? 'gun' : 'refl');
    score += scoreFor(2);
  };
  G.coneHit = function (pos, dir, range, cosMin, dmg, kb, launch) {
    for (const e of G.enemies) {
      if (!e.alive) continue;
      _v.subVectors(e.pos, pos); _v.y = 0;
      const d = _v.length();
      if (d > range + e.radius || d < 1e-3) continue;
      _v.multiplyScalar(1 / d);
      if (_v.dot(dir) < cosMin && d > 1.2) continue;
      const fall = 1 - Math.min(1, d / (range + 2)) * 0.6;
      const demon = B.hero.isDemon() ? 1.6 : 1;
      B.enemies.hit(e, dmg * fall * demon, _v, kb * fall, launch, true);
      B.fx.ink(e.center, _v, 14, 6, true);
      B.fx.sparks(e.center, _v, 10, 6);
      addStyle(40, launch > 5 ? 'gblast' : 'shot');
      score += scoreFor(10);
    }
    lightFlash(_v2.copy(pos).setY(1.3).addScaledVector(dir, 1), 8, 0xffa040);
    G.hitstop(0.05);
  };
  G.areaHit = function (pos, r, dmg, kb, launch, heavy, light) {
    for (const e of G.enemies) {
      if (!e.alive) continue;
      _v.subVectors(e.pos, pos); _v.y = 0;
      const d = _v.length();
      if (d > r + e.radius) continue;
      if (d > 1e-3) _v.multiplyScalar(1 / d); else _v.set(0, 0, 1);
      B.enemies.hit(e, dmg, _v, kb, light ? 0 : launch, heavy);
      if (light && e.air) e.vel.y = Math.max(e.vel.y, 1.5);
      B.fx.sparks(e.center, _v, light ? 3 : 12, 6);
      addStyle(light ? 5 : 35, light ? 'rain' : 'area');
      score += scoreFor(light ? 1 : 8);
    }
  };
  G.onKill = function (e) {
    killedInLevel++;
    combo++;
    score += scoreFor(e.T.score);
    addStyle(60);
    if (G.lockTarget === e) G.lockTarget = pickLock(false);
    if (e === G.boss) { G.boss = null; hud.boss.style.display = 'none'; slowmo(1.6, 0.2); flash(0.6, '#fff'); G.shake(1); G.message('', 'ПОВЕРЖЕН', e.T.boss, 2.5); }
  };
  G.onWeapon = function () { updateWeaponsHud(); };
  G.onBeer = function () { updateCans(); };
  G.onDemon = function () {
    body.classList.add('demon');
    hud.portrait.style.backgroundImage = 'url(img/demon.jpg)';
    hud.cutin.classList.remove('on'); void hud.cutin.offsetWidth; hud.cutin.classList.add('on');
    flash(0.7, '#ff0010'); G.shake(1); slowmo(0.7, 0.35);
    addStyle(150);
    setMusicVol(0.95);
  };
  G.onDemonEnd = function () {
    body.classList.remove('demon');
    hud.portrait.style.backgroundImage = 'url(img/hero.jpg)';
    setMusicVol(0.75);
  };
  G.perfectDodge = function () {
    slowmo(1.1, 0.3); flash(0.3, '#ff2040');
    G.message('', '', 'ИДЕАЛЬНОЕ УКЛОНЕНИЕ', 1);
    addStyle(90, 'dodge'); score += scoreFor(50);
    B.audio.chime(true);
  };
  G.onHeroHit = function (d) {
    style = Math.max(0, style - 220 - d * 4); combo = 0; sameMove = 0;
    flash(0.35, '#a00000'); G.shake(0.5); G.hitstop(0.06);
  };
  G.onHeroDeath = function () {
    slowmo(2.5, 0.25);
    setTimeout(() => endGame(false), 2600);
  };

  // ------------------------------------------------------------------ захват цели
  function pickLock(nearestToCamera) {
    let best = null, bs = 1e9;
    const h = B.hero.pos;
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - h.x, dz = e.pos.z - h.z, d = Math.hypot(dx, dz);
      if (d > 30) continue;
      const c = (dx * fx + dz * fz) / Math.max(d, 1e-3);
      const s = nearestToCamera ? d * (2 - c) : d;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  // ------------------------------------------------------------------ HUD
  let shownHp = -1, hpLag = 1, bossLag = 1, shownScore = -1, shownDemon = -1, shownLeft = -1;
  function updateCans() {
    const c = B.hero.getCans();
    hud.cans.forEach((el, i) => el.classList.toggle('empty', i >= c));
    hud.beerBtn.querySelector('small').textContent = '×' + c;
  }
  function updateWeaponsHud() {
    const w = B.hero.getWeapon();
    hud.wpns.forEach((el, i) => el.classList.toggle('on', i === w));
  }
  function updateHud(dt) {
    const h = B.hero;
    const hp = h.hp / h.maxHp;
    if (hp !== shownHp) { shownHp = hp; hud.hp.style.transform = `scaleX(${hp})`; }
    hpLag = hpLag > hp ? Math.max(hp, hpLag - dt * 0.5) : hp;
    hud.hpLag.style.transform = `scaleX(${hpLag})`;
    const dl = h.demonLeft() / 16;
    if (Math.abs(dl - shownDemon) > 0.005) { shownDemon = dl; hud.dt.style.transform = `scaleX(${dl})`; }
    // патроны пистолетов
    const am = h.getAmmo(), rl = am.reload >= 0;
    const ak = rl ? 'r' + Math.round(am.reload * 40) : 'a' + am.ammo;
    if (ak !== shownAmmo) {
      shownAmmo = ak;
      hud.ammoTxt.textContent = rl ? 'ПЕРЕЗАРЯДКА' : am.ammo + '/' + am.max;
      hud.ammoBar.style.transform = `scaleX(${rl ? am.reload : am.ammo / am.max})`;
      hud.ammo.classList.toggle('rl', rl);
      hud.ammo.classList.toggle('low', !rl && am.ammo <= 6);
    }
    // счёт плавно докручивается
    if (shownScore !== score) {
      shownScore = shownScore < 0 ? score : Math.min(score, shownScore + Math.max(1, Math.ceil((score - shownScore) * 0.2)));
      hud.score.textContent = shownScore.toLocaleString('ru-RU');
    }
    const left = levelTotal - killedInLevel;
    if (left !== shownLeft) { shownLeft = left; hud.left.textContent = phase === 'fight' || phase === 'intro' ? `осталось: ${Math.max(0, left)}` : ''; }
    // стиль
    const ri = rankIndex();
    if (ri !== styleShown) {
      styleShown = ri;
      hud.rank.textContent = RANKS[ri][1]; hud.rankName.textContent = RANKS[ri][2];
      hud.rank.style.color = ri >= 4 ? '#ffd040' : '#ffefe0';
    }
    hud.style.classList.toggle('on', style > 20);
    const next = RANKS[Math.min(ri + 1, RANKS.length - 1)][0], cur = RANKS[ri][0];
    hud.rankBar.style.transform = `scaleX(${ri === RANKS.length - 1 ? 1 : (style - cur) / (next - cur)})`;
    hud.combo.textContent = combo > 1 ? `${combo} УДАРОВ` : '';
    // босс
    if (G.boss && G.boss.alive) {
      const bk = Math.max(0, G.boss.hp / G.boss.maxHp);
      hud.bossVal.style.transform = `scaleX(${bk})`;
      bossLag = bossLag > bk ? Math.max(bk, bossLag - dt * 0.3) : bk;
      hud.bossLag.style.transform = `scaleX(${bossLag})`;
    }
    // прицел захвата
    if (G.lockTarget && G.lockTarget.alive) {
      _v.copy(G.lockTarget.center).project(camera);
      if (_v.z < 1) {
        hud.lock.style.display = 'block';
        hud.lock.style.transform = `translate(${(_v.x * 0.5 + 0.5) * window.innerWidth}px, ${(-_v.y * 0.5 + 0.5) * window.innerHeight}px) rotate(45deg)`;
      } else hud.lock.style.display = 'none';
    } else hud.lock.style.display = 'none';
  }

  // ------------------------------------------------------------------ камера
  function updateCamera(dt, rdt) {
    const I = B.input;
    const sens = B.mobile ? 0.0042 : 0.0026;
    camYaw -= I.lookX * sens;
    camPitch = B.clamp(camPitch + I.lookY * sens, -0.25, 1.05);
    const h = B.hero;
    const lock = G.lockTarget && G.lockTarget.alive ? G.lockTarget : null;
    if (lock) {
      // камера за спиной героини, враг — в кадре
      const want = Math.atan2(h.pos.x - lock.pos.x, h.pos.z - lock.pos.z);
      camYaw = B.dampAngle(camYaw, want, 4, rdt);
    }
    const bossNear = G.boss && G.boss.alive;
    camDist = B.damp(camDist, bossNear ? 8.0 : B.hero.isDemon() ? 6.0 : 5.3, 2, rdt);
    camTarget.set(h.pos.x, h.pos.y * 0.7 + 1.55, h.pos.z);
    if (lock) camTarget.lerp(_v.copy(lock.center), 0.18);
    const cp = Math.cos(camPitch);
    camPos.set(camTarget.x + Math.sin(camYaw) * cp * camDist, camTarget.y + Math.sin(camPitch) * camDist, camTarget.z + Math.cos(camYaw) * cp * camDist);
    if (camPos.y < 0.4) camPos.y = 0.4;
    camera.position.lerp(camPos, 1 - Math.exp(-18 * rdt));
    if (shakeA > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeA * 0.5;
      camera.position.y += (Math.random() - 0.5) * shakeA * 0.5;
      shakeA = Math.max(0, shakeA - rdt * 2.8);
    }
    camera.lookAt(camTarget);
    const fov = 60 + (slowT > 0 ? -6 : 0) + (B.hero.S.state === 'dash' ? 6 : 0);
    camFov = B.damp(camFov, fov, 8, rdt);
    if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
  }

  // ------------------------------------------------------------------ ход уровня
  function updateLevel(dt) {
    phaseT += dt;
    const alive = G.enemies.filter((e) => e.alive).length;
    if (phase === 'intro') {
      if (phaseT > 2.2) { phase = 'fight'; queueWave(); }
    } else if (phase === 'fight') {
      spawnT -= dt;
      if (toSpawn.length && spawnT <= 0 && alive < maxAlive()) { spawnOne(toSpawn.shift()); spawnT = B.rand(0.25, 0.6); }
      if (!toSpawn.length && alive === 0) {
        waveIdx++;
        if (waveIdx < waves.length) { queueWave(); }
        else levelCleared();
      }
    } else if (phase === 'clear') {
      if (phaseT > 1.6 && !portal.visible) {
        if (G.levelIndex >= 9) { endGame(true); return; }
        portal.visible = true; portal.position.set(0, 0, 0); portal.scale.setScalar(0.01);
        B.audio.chime(true);
        G.message('', '', 'шагни в портал — следующий круг', 3);
      }
      if (portal.visible) {
        portal.scale.setScalar(Math.min(1, portal.scale.x + dt * 2));
        const d = Math.hypot(B.hero.pos.x, B.hero.pos.z);
        if (d < 1.6 || phaseT > 14) { phase = 'transit'; phaseT = 0; flash(1, '#000'); B.audio.whoosh(true); }
      }
    } else if (phase === 'transit') {
      flash(1, '#000');
      if (phaseT > 0.5) startLevel(G.levelIndex + 1);
    }
    if (portal.visible) {
      const u = portal.userData;
      u.ring.rotation.z += dt * 2; portal.rotation.y += dt * 0.6;
      u.disc.material.opacity = 0.7 + Math.sin(phaseT * 6) * 0.15;
      if (Math.random() < 0.5) B.fx.embers(_v.set(0, 1.9, 0), 1, 1.4, [1, 0.1, 0.05], 2);
    }
  }
  function levelCleared() {
    phase = 'clear'; phaseT = 0;
    const h = B.hero;
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.35);
    const bonus = scoreFor(500 + G.levelIndex * 150);
    score += bonus;
    slowmo(0.9, 0.3); flash(0.3, '#fff');
    G.message('КРУГ ПРОЙДЕН', toRoman(G.levelIndex + 1), `+${bonus.toLocaleString('ru-RU')} · здоровье восстановлено`, 2.6);
    B.audio.chime(true);
  }

  // ------------------------------------------------------------------ экраны
  function show(id, on) { $(id).classList.toggle('on', on); }
  function setPlaying(on) { body.classList.toggle('playing', on); B.input.enabled = on; }

  function defeats() { try { return +localStorage.getItem('blade_defeats') || 0; } catch (e) { return 0; } }
  function startGame() {
    B.audio.init(); B.audio.resume();
    startMusic();
    score = 0; shownScore = -1; style = 0; combo = 0;
    B.hero.reset();
    B.hero.setInjured(defeats() > 0);           // после поражения героиня возвращается в бинтах
    updateCans(); updateWeaponsHud();
    G.onDemonEnd();
    show('title', false); show('end', false); show('pause', false);
    mode = 'play'; setPlaying(true);
    startLevel(0);
    B.requestLock();
  }
  function pauseGame() {
    if (mode !== 'play') return;
    mode = 'pause'; show('pause', true);
    if (music) music.volume = musicVol * 0.35;
    B.input.reset();
  }
  function resumeGame() {
    if (mode !== 'pause') return;
    mode = 'play'; show('pause', false);
    if (music) music.volume = musicVol;
    B.requestLock();
    last = performance.now();
  }
  function endGame(win) {
    if (mode === 'end') return;
    mode = 'end'; setPlaying(false);
    if (document.exitPointerLock) document.exitPointerLock();
    let best = 0;
    try { best = +localStorage.getItem('blade_best') || 0; if (score > best) localStorage.setItem('blade_best', String(score)); } catch (e) {}
    if (!win) { try { localStorage.setItem('blade_defeats', String(defeats() + 1)); } catch (e) {} }
    $('end-title').textContent = win ? 'АД ПОКОРЁН' : 'ТЫ ПАЛА';
    $('end-sub').textContent = win ? 'десять кругов позади. пора открыть глаза' : `круг ${toRoman(G.levelIndex + 1)} · ${B.world.LEVELS[G.levelIndex].name}`;
    $('final-score').textContent = score.toLocaleString('ru-RU');
    $('end-best').textContent = score > best ? 'новый рекорд' : `рекорд: ${best.toLocaleString('ru-RU')}`;
    G.endReason = win ? 'win' : 'death';
    show('end', true);
  }
  // выход: «закрываем глаза» и сообщаем родительской игре
  let leaving = false;
  function leave(reason) {
    if (leaving) return;
    leaving = true;
    if (document.exitPointerLock) document.exitPointerLock();
    body.classList.remove('eyes-open');
    let v = musicVol;
    const fade = setInterval(() => { v = Math.max(0, v - 0.08); if (music) music.volume = v; }, 60);
    setTimeout(() => {
      clearInterval(fade);
      if (music) music.pause();
      if (B.audio.ctx) B.audio.ctx.suspend();
      mode = 'title';
      const msg = { type: 'blade-exit', reason, score, level: G.levelIndex + 1 };
      if (window.parent && window.parent !== window) window.parent.postMessage(msg, location.origin === 'null' ? '*' : location.origin);
      else location.reload();
    }, 1100);
  }

  $('btn-start').addEventListener('click', startGame);
  $('btn-leave').addEventListener('click', () => leave('quit'));
  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-quit').addEventListener('click', () => leave(mode === 'end' ? G.endReason : 'quit'));
  $('btn-end').addEventListener('click', () => leave(G.endReason || 'death'));
  B.onLockChange = function (locked) { if (!locked && mode === 'play' && !B.mobile) pauseGame(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  window.addEventListener('keydown', (e) => {
    if (mode === 'pause' && (e.code === 'Escape' || e.code === 'Enter')) { e.preventDefault(); if (e.code === 'Enter') resumeGame(); }
    else if (mode === 'title' && e.code === 'Enter') startGame();
  });
  // «открыть глаза» при входе
  setTimeout(() => body.classList.add('eyes-open'), 250);
  try { const b = +localStorage.getItem('blade_best'); if (b) $('loading-txt').textContent = `рекорд: ${b.toLocaleString('ru-RU')}`; } catch (e) {}
  B.hero.setInjured(defeats() > 0);
  if (B.mobile) { $('ctl-desktop').style.display = 'none'; document.querySelector('#beers span').textContent = 'БАЛТИКА 9'; }

  // ------------------------------------------------------------------ главный цикл
  let last = performance.now();
  let fpsAcc = 0, fpsN = 0, fpsT = 0, timeAcc = 0;
  let renderedPause = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode !== 'play') {
      // в паузе и на экранах рисуем раз в несколько кадров — экономим батарею
      if (!renderedPause || mode === 'title') { renderer.render(scene, camera); renderedPause = true; }
      if (mode === 'title') titleCam(rdt);
      B.input.endFrame();
      return;
    }
    renderedPause = false;
    const I = B.input;
    I.poll();
    if (I.pressed.pause) { pauseGame(); I.endFrame(); return; }
    if (I.pressed.lock) {
      G.lockTarget = G.lockTarget ? null : pickLock(true);
    }
    if (G.lockTarget && !G.lockTarget.alive) G.lockTarget = pickLock(false);

    // время: хит-стоп и замедление
    if (hitstopT > 0) { hitstopT -= rdt; timeScale = 0.02; }
    else if (slowT > 0) { slowT -= rdt; timeScale = slowK; }
    else timeScale = 1;
    const dt = rdt * timeScale;
    timeAcc += dt;

    B.hero.update(dt, I, camYaw);
    B.enemies.update(dt, B.hero, timeAcc);
    B.enemies.updateBossExtras(dt, B.hero);
    // полумесяцы-разрезы ранят монстров
    for (const c of B.fx.crescents) {
      if (c.life <= 0) continue;
      for (const e of G.enemies) {
        if (!e.alive || c.hit.has(e)) continue;
        if (e.center.distanceTo(c.m.position) < e.radius + 1.6 * c.m.scale.x) {
          c.hit.add(e);
          _v.copy(c.vel).normalize();
          B.enemies.hit(e, c.dmg, _v, 5, 0, true);
          B.fx.sparks(e.center, _v, 10, 6, [1, 0.2, 0.1]);
          addStyle(25, 'wave'); score += scoreFor(6);
        }
      }
    }
    if (B.hero.alive()) updateLevel(dt);
    B.fx.update(dt, B.hero.center, () => { score += 10 * (1 + G.levelIndex); });
    B.world.update(dt, timeAcc, camera.position);
    updateCamera(dt, rdt);

    // стиль медленно тает
    if (comboT > 0) comboT -= dt; else combo = 0;
    style = Math.max(0, style - dt * (20 + rankIndex() * 14));
    if (msgT > 0) { msgT -= rdt; if (msgT <= 0) hud.cm.classList.remove('on'); }
    if (flashA > 0) { flashA = Math.max(0, flashA - rdt * 3); hud.flash.style.opacity = flashA; }
    if (lightT > 0) { lightT -= rdt; if (lightT <= 0) flashLight.intensity = 0; }
    updateHud(rdt);

    renderer.render(scene, camera);
    I.endFrame();

    // динамическое разрешение: держим плавность на слабых устройствах
    fpsAcc += rdt; fpsN++; fpsT += rdt;
    if (fpsT > 1.5) {
      const avg = fpsAcc / fpsN;
      let nd = dpr;
      if (avg > 1 / 40) nd = Math.max(B.Q.minDpr, dpr - 0.1);
      else if (avg < 1 / 57) nd = Math.min(B.Q.maxDpr, dpr + 0.05);
      if (Math.abs(nd - dpr) > 0.01) { dpr = nd; renderer.setPixelRatio(dpr); onResize(); }
      fpsAcc = 0; fpsN = 0; fpsT = 0;
    }
  }
  // заставка: медленный облёт первого круга
  let titleT = 0;
  function titleCam(dt) {
    titleT += dt;
    camera.position.set(Math.sin(titleT * 0.08) * 14, 4 + Math.sin(titleT * 0.2), Math.cos(titleT * 0.08) * 14);
    camera.lookAt(0, 2, 0);
    B.world.update(dt, titleT, camera.position);
    renderer.render(scene, camera);
  }

  // первый круг строим сразу — он же фон заставки
  B.world.build(0);
  B.hero.root.position.set(0, 0, 0);
  updateCans(); updateWeaponsHud();
  requestAnimationFrame(frame);

  // для отладки и автотестов
  G._debug = { startGame, startLevel, endGame, leave, get mode() { return mode; }, get score() { return score; }, renderer, scene, camera };
})(window.B);
