/**
 * Эффекты: частицы (свет и «чернила»), шлейф катаны, ударные волны, трассеры, вспышки, пятна на земле, тени.
 * Всё в пулах — в бою ничего не создаётся и не удаляется (никаких рывков сборщика мусора).
 */
(function (B) {
  const FX = {};
  B.fx = FX;
  let scene = null;

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    return t;
  }

  // ------------------------------------------------------------------ частицы
  const VS = `
    attribute float size; attribute float alpha; attribute vec3 color;
    varying float vA; varying vec3 vC; uniform float uScale;
    void main() {
      vA = alpha; vC = color;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = size * uScale / max(0.1, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const FS_SOFT = `
    varying float vA; varying vec3 vC;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = vA * smoothstep(0.5, 0.0, d);
      if (a < 0.01) discard;
      gl_FragColor = vec4(vC * a, a);
    }`;
  const FS_INK = `
    varying float vA; varying vec3 vC;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d = length(p) + 0.08 * sin(atan(p.y, p.x) * 5.0);
      float a = vA * step(d, 0.42);
      if (a < 0.01) discard;
      gl_FragColor = vec4(vC, a);
    }`;

  function ParticleSys(n, additive) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n);
    this.grav = new Float32Array(n); this.drag = new Float32Array(n);
    this.home = new Uint8Array(n);
    this.cursor = 0; this.active = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: VS, fragmentShader: additive ? FS_SOFT : FS_INK,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 20 : 10;
    this.geo = g;
  }
  ParticleSys.prototype.spawn = function (x, y, z, vx, vy, vz, life, s0, s1, r, g, b, grav, drag, home) {
    let i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b;
    this.life[i] = life; this.max[i] = life;
    this.s0[i] = s0; this.s1[i] = s1;
    this.grav[i] = grav || 0; this.drag[i] = drag || 0;
    this.home[i] = home ? 1 : 0;
    return i;
  };
  ParticleSys.prototype.update = function (dt, homeTarget, onHome) {
    const n = this.n;
    let any = 0;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; this.size[i] = 0; } continue; }
      any++;
      const i3 = i * 3;
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      if (this.home[i] && homeTarget) {
        // красные сферы летят к героине
        const dx = homeTarget.x - this.pos[i3], dy = homeTarget.y - this.pos[i3 + 1], dz = homeTarget.z - this.pos[i3 + 2];
        const d = Math.hypot(dx, dy, dz);
        const age = this.max[i] - this.life[i];
        if (age > 0.35) {
          const sp = 6 + age * 26;
          this.vel[i3] = B.lerp(this.vel[i3], dx / d * sp, 0.15);
          this.vel[i3 + 1] = B.lerp(this.vel[i3 + 1], dy / d * sp, 0.15);
          this.vel[i3 + 2] = B.lerp(this.vel[i3 + 2], dz / d * sp, 0.15);
        }
        if (d < 0.6 && age > 0.3) { this.life[i] = 0; this.alpha[i] = 0; this.size[i] = 0; if (onHome) onHome(); continue; }
        this.life[i] = Math.max(this.life[i], 0.2);
      } else {
        const dr = 1 - this.drag[i] * dt;
        this.vel[i3] *= dr; this.vel[i3 + 2] *= dr;
        this.vel[i3 + 1] = this.vel[i3 + 1] * dr - this.grav[i] * dt;
      }
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.02 && this.grav[i] > 0) { this.pos[i3 + 1] = 0.02; this.vel[i3 + 1] *= -0.25; this.vel[i3] *= 0.6; this.vel[i3 + 2] *= 0.6; }
      this.size[i] = this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      this.alpha[i] = this.home[i] ? 1 : Math.min(1, k * 1.6);
    }
    if (any || this.active) {
      const a = this.geo.attributes;
      a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true;
    }
    this.active = any;
  };
  ParticleSys.prototype.clear = function () { this.life.fill(0); };

  // ------------------------------------------------------------------ шлейф клинка
  const TRAIL_VS = `
    attribute float a; varying float vA; varying float vV;
    void main() { vA = a; vV = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const TRAIL_FS = `
    uniform vec3 uEdge; uniform vec3 uCore; uniform float uInk; varying float vA; varying float vV;
    void main() {
      float edge = pow(vV, 3.0);
      if (uInk > 0.5) { float a = vA * smoothstep(0.0, 0.6, vV) * 0.85; if (a < 0.02) discard; gl_FragColor = vec4(0.02, 0.0, 0.01, a); return; }
      vec3 c = mix(uCore, uEdge, edge);
      float a = vA * (0.35 + 0.65 * edge);
      if (a < 0.02) discard;
      gl_FragColor = vec4(c, a);
    }`;
  function Trail(segs) {
    this.segs = segs;
    this.life = 0.2;
    this.samples = [];       // { b: Vector3, t: Vector3, age }
    for (let i = 0; i < segs; i++) this.samples.push({ b: new THREE.Vector3(), t: new THREE.Vector3(), age: 99 });
    this.head = 0; this.count = 0;
    const n = segs * 2;
    this.pos = new Float32Array(n * 3);
    this.alpha = new Float32Array(n);
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < segs; i++) { uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1; uv[i * 4] = uv[i * 4 + 2] = i / (segs - 1); }
    const idx = [];
    for (let i = 0; i < segs - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('a', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.geo = g;
    this.uni = { uEdge: { value: new THREE.Color(1.0, 0.95, 1.0) }, uCore: { value: new THREE.Color(0.85, 0.02, 0.06) }, uInk: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS,
      transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.ink = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uEdge: this.uni.uEdge, uCore: this.uni.uCore, uInk: { value: 1 } },
      vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = this.ink.frustumCulled = false;
    this.mesh.renderOrder = 21; this.ink.renderOrder = 9;
  }
  Trail.prototype.push = function (b, t) {
    this.head = (this.head + 1) % this.segs;
    const s = this.samples[this.head];
    s.b.copy(b); s.t.copy(t); s.age = 0;
    this.count = Math.min(this.segs, this.count + 1);
  };
  Trail.prototype.setColors = function (core, edge) { this.uni.uCore.value.set(core); this.uni.uEdge.value.set(edge); };
  Trail.prototype.update = function (dt) {
    let visible = false;
    for (let k = 0; k < this.segs; k++) {
      const s = this.samples[(this.head - k + this.segs) % this.segs];
      s.age += dt;
      const a = k < this.count ? Math.max(0, 1 - s.age / this.life) * (1 - k / this.segs) : 0;
      if (a > 0) visible = true;
      const i = k * 2;
      this.pos[i * 3] = s.b.x; this.pos[i * 3 + 1] = s.b.y; this.pos[i * 3 + 2] = s.b.z;
      this.pos[i * 3 + 3] = s.t.x; this.pos[i * 3 + 4] = s.t.y; this.pos[i * 3 + 5] = s.t.z;
      this.alpha[i] = this.alpha[i + 1] = a;
    }
    this.mesh.visible = this.ink.visible = visible;
    if (visible) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.a.needsUpdate = true; }
  };
  Trail.prototype.cut = function () { this.count = 0; };

  // ------------------------------------------------------------------ кольца-волны, полумесяцы, трассеры, вспышки, пятна
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.82, 1, 48, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const crescents = [];
  const muzzles = [];
  let decals = null, decalIdx = 0, decalLife = null;
  const DECALS = 48;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

  const TRACERS = 48;
  let tracerGeo = null, tracerPos = null, tracerCol = null, tracerLife = null, tracerIdx = 0;

  FX.init = function (sc) {
    scene = sc;
    FX.light = new ParticleSys(B.Q.particles, true);
    FX.inkP = new ParticleSys(Math.round(B.Q.particles * 0.6), false);
    scene.add(FX.light.points); scene.add(FX.inkP.points);
    FX.trail = new Trail(B.Q.trailSeg);
    scene.add(FX.trail.ink); scene.add(FX.trail.mesh);

    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; m.renderOrder = 19; scene.add(m);
      rings.push({ m, life: 0, max: 1, r0: 1, r1: 5 });
    }
    // полумесяц — летящий разрез (финишер, форма демона)
    const crTex = canvasTex(256, 128, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h * 1.05, h * 0.55, w / 2, h * 1.05, h * 1.0);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(0.55, 'rgba(255,40,40,0.9)'); g.addColorStop(0.8, 'rgba(255,240,255,1)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-in';
      const m = c.createLinearGradient(0, 0, w, 0);
      m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.5, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = m; c.fillRect(0, 0, w, h);
    });
    const crGeo = new THREE.PlaneGeometry(4, 2);
    crGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(crGeo, new THREE.MeshBasicMaterial({ map: crTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; m.renderOrder = 22; scene.add(m);
      crescents.push({ m, life: 0, vel: new THREE.Vector3(), hit: new Set(), dmg: 0 });
    }
    const flTex = canvasTex(64, 64, (c, w, h) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,170,60,0.9)'); g.addColorStop(1, 'rgba(255,40,0,0)');
      c.fillStyle = g; c.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 10 : 32; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      c.fill();
    });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.visible = false; s.renderOrder = 23; scene.add(s);
      muzzles.push({ s, life: 0 });
    }
    // трассеры пуль — одна линия на все выстрелы
    tracerPos = new Float32Array(TRACERS * 6); tracerCol = new Float32Array(TRACERS * 6); tracerLife = new Float32Array(TRACERS);
    tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute('position', new THREE.BufferAttribute(tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    tracerGeo.setAttribute('color', new THREE.BufferAttribute(tracerCol, 3).setUsage(THREE.DynamicDrawUsage));
    tracerGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const tl = new THREE.LineSegments(tracerGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    tl.frustumCulled = false; tl.renderOrder = 22; scene.add(tl);

    // пятна крови/чернил на земле
    const spTex = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#fff';
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.28, r = Math.random() * 40;
        c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 6 + Math.random() * 20 * (1 - r / 50), 0, 7); c.fill();
      }
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * 6.28;
        c.lineWidth = 2 + Math.random() * 4; c.strokeStyle = '#fff';
        c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); c.stroke();
      }
    });
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    decals = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: spTex, transparent: true, depthWrite: false, color: 0xffffff, alphaTest: 0.3 }), DECALS);
    decals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    decalLife = new Float32Array(DECALS);
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < DECALS; i++) { decals.setMatrixAt(i, _m); decals.setColorAt(i, new THREE.Color(0x200004)); }
    decals.renderOrder = 1; decals.frustumCulled = false;
    scene.add(decals);

    // мягкая тень-«клякса» под персонажами
    FX.shadowGeo = new THREE.CircleGeometry(1, 20); FX.shadowGeo.rotateX(-Math.PI / 2);
    FX.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false,
      map: canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
  };

  FX.shadow = function (r) {
    const m = new THREE.Mesh(FX.shadowGeo, FX.shadowMat);
    m.scale.setScalar(r); m.renderOrder = 2; m.position.y = 0.03;
    return m;
  };

  FX.resize = function (h, dpr) {
    FX.light.mat.uniforms.uScale.value = h * dpr * 0.9;
    FX.inkP.mat.uniforms.uScale.value = h * dpr * 0.9;
  };

  // --- готовые «рецепты»
  FX.sparks = function (p, dir, n, power, color) {
    const c = color || [1, 0.35, 0.15];
    for (let i = 0; i < n; i++) {
      const sp = power * B.rand(0.4, 1.2);
      const vx = (dir ? dir.x * sp * 0.7 : 0) + B.rand(-1, 1) * sp * 0.6;
      const vy = B.rand(0.2, 1.2) * sp * 0.7;
      const vz = (dir ? dir.z * sp * 0.7 : 0) + B.rand(-1, 1) * sp * 0.6;
      FX.light.spawn(p.x, p.y, p.z, vx, vy, vz, B.rand(0.18, 0.5), B.rand(0.12, 0.25), 0.02, c[0], c[1], c[2], 18, 1.5);
    }
  };
  FX.ink = function (p, dir, n, power, red) {
    for (let i = 0; i < n; i++) {
      const sp = power * B.rand(0.3, 1.3);
      const r = red && Math.random() < 0.55;
      FX.inkP.spawn(p.x, p.y, p.z,
        (dir ? dir.x * sp : 0) + B.rand(-1, 1) * sp * 0.5, B.rand(0.3, 1.4) * sp * 0.6, (dir ? dir.z * sp : 0) + B.rand(-1, 1) * sp * 0.5,
        B.rand(0.35, 0.9), B.rand(0.18, 0.45), 0.05, r ? 0.45 : 0.02, 0.0, r ? 0.02 : 0.01, 16, 1);
    }
  };
  FX.embers = function (p, n, spread, color, up) {
    const c = color || [1, 0.15, 0.05];
    for (let i = 0; i < n; i++) {
      FX.light.spawn(p.x + B.rand(-spread, spread), p.y + B.rand(0, spread), p.z + B.rand(-spread, spread),
        B.rand(-0.5, 0.5), B.rand(0.5, 2.5) * (up || 1), B.rand(-0.5, 0.5), B.rand(0.5, 1.4), B.rand(0.1, 0.3), 0.0, c[0], c[1], c[2], -0.5, 0.5);
    }
  };
  FX.orbs = function (p, n) {
    for (let i = 0; i < n; i++) {
      FX.light.spawn(p.x, p.y + 0.5, p.z, B.rand(-4, 4), B.rand(3, 7), B.rand(-4, 4), 10, 0.45, 0.45, 1.0, 0.05, 0.08, 9, 2, true);
    }
  };
  FX.ring = function (p, r0, r1, life, color, y) {
    for (const r of rings) {
      if (r.life > 0) continue;
      r.life = r.max = life; r.r0 = r0; r.r1 = r1;
      r.m.position.set(p.x, (y === undefined ? 0.08 : y), p.z);
      r.m.material.color.set(color || 0xff2020);
      r.m.visible = true;
      return;
    }
  };
  FX.crescent = function (p, dir, speed, dmg, scale, roll) {
    for (const c of crescents) {
      if (c.life > 0) continue;
      c.life = 0.7; c.dmg = dmg; c.hit.clear();
      c.m.position.copy(p);
      c.vel.copy(dir).multiplyScalar(speed);
      c.m.rotation.set(0, Math.atan2(dir.x, dir.z), roll || 0);
      c.m.scale.setScalar(scale || 1);
      c.m.material.opacity = 1;
      c.m.visible = true;
      return c;
    }
    return null;
  };
  FX.crescents = crescents;
  FX.muzzle = function (p, size) {
    for (const m of muzzles) {
      if (m.life > 0) continue;
      m.life = 0.06; m.s.position.copy(p); m.s.scale.setScalar(size || 0.6); m.s.material.rotation = Math.random() * 6; m.s.visible = true;
      return;
    }
  };
  FX.tracer = function (a, b, r, g, bl) {
    const i = tracerIdx; tracerIdx = (tracerIdx + 1) % TRACERS;
    tracerPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    tracerLife[i] = 0.09;
    tracerCol.set([r * 0.3, g * 0.3, bl * 0.3, r, g, bl], i * 6);
  };
  FX.decal = function (p, size, color) {
    const i = decalIdx; decalIdx = (decalIdx + 1) % DECALS;
    _q.setFromAxisAngle(_up, Math.random() * 6.28);
    _s.set(size, 1, size);
    _v.set(p.x, 0.02 + i * 0.0004, p.z);
    _m.compose(_v, _q, _s);
    decals.setMatrixAt(i, _m);
    decals.setColorAt(i, new THREE.Color(color === undefined ? 0x200004 : color));
    decals.instanceMatrix.needsUpdate = true;
    if (decals.instanceColor) decals.instanceColor.needsUpdate = true;
    decalLife[i] = 25;
  };
  FX.clearDecals = function () {
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < DECALS; i++) { decals.setMatrixAt(i, _m); decalLife[i] = 0; }
    decals.instanceMatrix.needsUpdate = true;
  };

  FX.update = function (dt, heroPos, onOrb) {
    FX.light.update(dt, heroPos, onOrb);
    FX.inkP.update(dt);
    FX.trail.update(dt);
    for (const r of rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      const k = 1 - Math.max(0, r.life) / r.max;
      const s = B.lerp(r.r0, r.r1, B.easeOut(k));
      r.m.scale.set(s, 1, s);
      r.m.material.opacity = (1 - k) * 0.9;
      if (r.life <= 0) r.m.visible = false;
    }
    for (const c of crescents) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.m.position.addScaledVector(c.vel, dt);
      c.m.material.opacity = Math.min(1, c.life * 3);
      if (c.life <= 0) c.m.visible = false;
    }
    for (const m of muzzles) {
      if (m.life <= 0) continue;
      m.life -= dt;
      if (m.life <= 0) m.s.visible = false;
    }
    let tr = false;
    for (let i = 0; i < TRACERS; i++) {
      if (tracerLife[i] <= 0) continue;
      tracerLife[i] -= dt; tr = true;
      if (tracerLife[i] <= 0) tracerCol.fill(0, i * 6, i * 6 + 6);
    }
    if (tr) { tracerGeo.attributes.position.needsUpdate = true; tracerGeo.attributes.color.needsUpdate = true; }
  };

  FX.clear = function () {
    FX.light.clear(); FX.inkP.clear(); FX.trail.cut();
    rings.forEach((r) => { r.life = 0; r.m.visible = false; });
    crescents.forEach((c) => { c.life = 0; c.m.visible = false; });
    FX.clearDecals();
  };
})(window.B);
