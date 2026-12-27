/**
 * Мир: 10 арен «Кровавого дворца». Каждая — своё небо, туман, силуэты на горизонте, декорации и частицы.
 * Стиль — как в референсе: плоская ступенчатая заливка, чернильные силуэты, всё в красных тонах.
 * Оптимизация: декорации склеиваются в один меш на материал, частицы фона двигаются в вершинном шейдере.
 */
(function (B) {
  const W = {};
  B.world = W;
  W.R = 21;                     // радиус арены, по которому ходят все

  // ------------------------------------------------------------------ утилиты геометрии
  // Склейка геометрий (position + normal) в одну — меньше вызовов отрисовки
  function merge(list) {
    let n = 0;
    const parts = list.map((g) => { const ng = g.index ? g.toNonIndexed() : g; n += ng.attributes.position.count; return ng; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    parts.forEach((g) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.computeBoundingSphere();
    return out;
  }
  W.merge = merge;
  const _o = new THREE.Object3D();
  function place(g, x, y, z, rx, ry, rz, sx, sy, sz) {
    _o.position.set(x || 0, y || 0, z || 0);
    _o.rotation.set(rx || 0, ry || 0, rz || 0);
    _o.scale.set(sx || 1, sy === undefined ? (sx || 1) : sy, sz === undefined ? (sx || 1) : sz);
    _o.updateMatrix();
    g.applyMatrix4(_o.matrix);
    return g;
  }
  W.place = place;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s || 8);

  // Сборщик декораций: копит геометрии по «слотам» материалов и в конце делает по одному мешу на слот
  function Builder(group) { this.group = group; this.slots = {}; }
  Builder.prototype.add = function (slot, g) { (this.slots[slot] = this.slots[slot] || []).push(g); };
  Builder.prototype.finish = function (mats) {
    for (const k in this.slots) {
      const m = new THREE.Mesh(merge(this.slots[k]), mats[k]);
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
      this.slots[k].forEach((g) => g.dispose());
    }
    this.slots = {};
  };

  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    t.anisotropy = 2;
    return t;
  }

  // ------------------------------------------------------------------ общие текстуры (создаются один раз)
  let groundTex = null, tileTex = null, runeTex = null, fogTex = null;
  function getGroundTex() {
    if (groundTex) return groundTex;
    const r = B.rng(7);
    groundTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {                    // мазки кистью
        const v = 120 + r() * 90 | 0;
        c.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.3})`;
        c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 0.6 - 0.3);
        c.fillRect(-30 - r() * 50, -4 - r() * 6, 60 + r() * 100, 8 + r() * 12); c.restore();
      }
      c.strokeStyle = 'rgba(40,40,40,0.55)';               // трещины
      for (let i = 0; i < 26; i++) {
        let x = r() * w, y = r() * h; c.lineWidth = 1 + r() * 2.5; c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.lineTo(x, y); }
        c.stroke();
      }
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(30,30,30,${r() * 0.4})`; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 4, 0, 7); c.fill(); }
    }, 14);
    return groundTex;
  }
  function getTileTex() {
    if (tileTex) return tileTex;
    const r = B.rng(11);
    tileTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#777'; c.fillRect(0, 0, w, h);
      const s = 64;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        const v = 150 + r() * 60 | 0;
        c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + 3, y + 3, s - 6, s - 6);
        if (r() < 0.3) { c.strokeStyle = 'rgba(40,40,40,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + r() * s, y); c.lineTo(x + r() * s, y + s); c.stroke(); }
      }
    }, 18);
    return tileTex;
  }
  // шевронный пол «Твин Пикс» — как в комнате [4] дома
  let zigTex = null;
  function getZigzagTex() {
    if (zigTex) return zigTex;
    zigTex = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#e8ddd0'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#0c0808';
      const s = 32;
      for (let row = -1; row < h / s + 1; row += 2) {
        c.beginPath();
        for (let x = 0; x <= w; x += s) c.lineTo(x, row * s + ((x / s) % 2 ? s : 0));
        for (let x = w; x >= 0; x -= s) c.lineTo(x, (row + 1) * s + ((x / s) % 2 ? s : 0));
        c.fill();
      }
    }, 22);
    return zigTex;
  }
  function getRuneTex() {
    if (runeTex) return runeTex;
    const S = B.mobile ? 512 : 1024;
    runeTex = canvasTex(S, S, (c, w) => {
      const m = w / 2;
      c.translate(m, m);
      c.strokeStyle = '#fff'; c.fillStyle = '#fff';
      const ring = (r, lw) => { c.lineWidth = lw * w / 1024; c.beginPath(); c.arc(0, 0, r * m, 0, 7); c.stroke(); };
      ring(0.97, 6); ring(0.9, 3); ring(0.55, 4); ring(0.5, 2);
      c.font = `${Math.round(w * 0.035)}px serif`; c.textAlign = 'center';
      const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
      for (let i = 0; i < 48; i++) {
        c.save(); c.rotate(i / 48 * Math.PI * 2); c.fillText(glyphs[i % glyphs.length], 0, -0.925 * m); c.restore();
      }
      c.lineWidth = 3 * w / 1024; c.beginPath();                      // звезда
      for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.9 * m, Math.sin(a) * 0.9 * m); }
      c.stroke();
    });
    return runeTex;
  }
  function getFogTex() {
    if (fogTex) return fogTex;
    const r = B.rng(3);
    fogTex = canvasTex(256, 256, (c, w, h) => {
      for (let i = 0; i < 40; i++) {
        const x = 40 + r() * 176, y = 40 + r() * 176, rad = 20 + r() * 60;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
    });
    return fogTex;
  }

  // ------------------------------------------------------------------ небо (градиент + мазки облаков + луна/солнце в одном шейдере)
  const SKY_VS = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`;
  const SKY_FS = `
    uniform vec3 uTop, uMid, uBot, uSunCol, uSunDir, uCloud; uniform float uTime, uSunSize, uEclipse, uBands;
    varying vec3 vDir;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 d = normalize(vDir);
      float y = d.y;
      vec3 c = y > 0.0 ? mix(uMid, uTop, pow(clamp(y * 1.6, 0.0, 1.0), 0.7)) : mix(uMid, uBot, clamp(-y * 4.0, 0.0, 1.0));
      // плоские «рисованные» полосы облаков
      vec2 q = vec2(atan(d.x, d.z) * 3.0, y * 9.0);
      float cl = n(q * vec2(1.0, 2.5) + vec2(uTime * 0.01, 0.0)) * 0.6 + n(q * 3.1 - vec2(uTime * 0.02, 0.0)) * 0.4;
      cl = step(0.62, cl) * smoothstep(0.0, 0.15, y) * smoothstep(0.7, 0.2, y) * uBands;
      c = mix(c, uCloud, cl * 0.85);
      // солнце / луна
      float s = dot(d, normalize(uSunDir));
      float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.9, s);
      float glow = pow(max(s, 0.0), 40.0 / max(uSunSize * 30.0, 0.2)) * 0.6;
      vec3 sun = uSunCol * (disc * (1.0 - uEclipse * 0.97) + glow);
      float corona = uEclipse * smoothstep(1.0 - uSunSize * 1.35, 1.0 - uSunSize, s) * (1.0 - disc);
      c += sun + uSunCol * corona * 1.5;
      gl_FragColor = vec4(c, 1.0);
    }`;
  let sky = null;
  function buildSky(scene) {
    sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
        uSunCol: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 0.3, -1) }, uCloud: { value: new THREE.Color() },
        uTime: { value: 0 }, uSunSize: { value: 0.03 }, uEclipse: { value: 0 }, uBands: { value: 1 }
      },
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false
    }));
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    scene.add(sky);
  }

  // ------------------------------------------------------------------ силуэты на горизонте (рисуются на холсте)
  function silhouetteTex(kind, seed) {
    const r = B.rng(seed);
    return canvasTex(2048, 256, (c, w, h) => {
      c.fillStyle = '#fff';
      const base = h;
      if (kind === 'mountains') {
        c.beginPath(); c.moveTo(0, base);
        let y = h * 0.6;
        for (let x = 0; x <= w; x += 16) { y = B.clamp(y + (r() - 0.5) * 40, h * 0.15, h * 0.85); c.lineTo(x, y); }
        c.lineTo(w, base); c.fill();
        return;
      }
      let x = 0;
      while (x < w) {
        const t = r();
        if (kind === 'trees') {
          const hh = h * (0.4 + r() * 0.55), cx = x + 10;
          c.fillRect(cx - 3, base - hh, 6 + r() * 4, hh);
          for (let b = 0; b < 6; b++) {
            const by = base - hh * (0.4 + r() * 0.6), len = 15 + r() * 45, dir = r() < 0.5 ? -1 : 1;
            c.lineWidth = 2 + r() * 2; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(cx, by);
            c.quadraticCurveTo(cx + dir * len * 0.5, by - len * 0.6, cx + dir * len, by - len * (0.2 + r() * 0.6)); c.stroke();
          }
          x += 25 + r() * 60;
        } else if (kind === 'doors') {
          const hh = h * (0.3 + r() * 0.6), ww = hh * 0.45;
          c.fillRect(x, base - hh, ww, hh); c.clearRect(x + ww * 0.15, base - hh * 0.9, ww * 0.7, hh * 0.9 - 4);
          if (r() < 0.6) c.fillRect(x + ww * 0.15, base - hh * 0.9, ww * 0.25, hh * 0.9);
          x += ww + 10 + r() * 50;
        } else if (kind === 'bones') {
          const hh = h * (0.4 + r() * 0.5);
          c.lineWidth = 8 + r() * 10; c.strokeStyle = '#fff'; c.beginPath();
          c.arc(x + hh * 0.5, base, hh * 0.5, Math.PI, Math.PI * (1.5 + r() * 0.4)); c.stroke();
          x += 20 + r() * 70;
        } else {                                  // шпили, башни, руины, соборы
          const hh = h * (kind === 'ruins' ? 0.2 + r() * 0.45 : 0.3 + r() * 0.65), ww = 14 + r() * 50;
          c.fillRect(x, base - hh, ww, hh);
          if (kind !== 'ruins' || t < 0.4) {
            c.beginPath(); c.moveTo(x - 3, base - hh); c.lineTo(x + ww / 2, base - hh - (20 + r() * 70)); c.lineTo(x + ww + 3, base - hh); c.fill();
          }
          if (kind === 'cathedral' && t < 0.5) { c.beginPath(); c.arc(x + ww / 2, base - hh * 0.6, ww * 0.3, 0, 7); c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over'; }
          if (r() < 0.3) { c.fillRect(x + ww / 2 - 1, base - hh - 120, 2, 40); }
          x += ww + r() * 40;
        }
      }
    });
  }

  // ------------------------------------------------------------------ частицы фона (весь расчёт в шейдере, CPU не тратится)
  const AMB_VS = `
    attribute vec4 seed; uniform float uTime, uSpeed, uH, uR, uSway, uSize; uniform vec3 uCam;
    varying float vA;
    void main() {
      vec3 p;
      p.y = mod(seed.y + uTime * uSpeed, uH);
      p.x = uCam.x + mod(seed.x - uCam.x + uR, uR * 2.0) - uR + sin(uTime * 0.8 + seed.w * 6.28) * uSway;
      p.z = uCam.z + mod(seed.z - uCam.z + uR, uR * 2.0) - uR + cos(uTime * 0.6 + seed.w * 6.28) * uSway;
      vA = smoothstep(0.0, 2.0, p.y) * smoothstep(uH, uH - 3.0, p.y);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = uSize * (0.6 + seed.w) * 300.0 / max(0.5, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const AMB_FS = `uniform vec3 uColor; varying float vA;
    void main() { float d = length(gl_PointCoord - 0.5); float a = vA * smoothstep(0.5, 0.1, d); if (a < 0.02) discard; gl_FragColor = vec4(uColor * a, a); }`;
  function ambientParticles(type, color) {
    const n = Math.round((type === 'rain' ? 700 : 380) * (B.mobile ? 0.45 : 1));
    const seeds = new Float32Array(n * 4);
    const R = 30, H = 18;
    for (let i = 0; i < n; i++) seeds.set([B.rand(-R, R), Math.random() * H, B.rand(-R, R), Math.random()], i * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const cfg = {
      embers: { speed: 1.2, sway: 0.8, size: 0.06, add: true },
      ash: { speed: -0.9, sway: 1.2, size: 0.07, add: false },
      petals: { speed: -1.4, sway: 1.6, size: 0.09, add: false },
      rain: { speed: -14, sway: 0.0, size: 0.035, add: true },
      dust: { speed: 0.25, sway: 0.5, size: 0.04, add: true }
    }[type];
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSpeed: { value: cfg.speed }, uH: { value: H }, uR: { value: R }, uSway: { value: cfg.sway },
        uSize: { value: cfg.size }, uCam: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(color) } },
      vertexShader: AMB_VS, fragmentShader: AMB_FS, transparent: true, depthWrite: false,
      blending: cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    if (!cfg.add) m.fragmentShader = AMB_FS.replace('gl_FragColor = vec4(uColor * a, a);', 'gl_FragColor = vec4(uColor, a);');
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = 5;
    return p;
  }

  // ------------------------------------------------------------------ конструкторы декораций
  function column(bd, slot, x, z, h, r, broken, rng) {
    bd.add(slot, place(cyl(r, r * 1.08, h, 8), x, h / 2, z));
    bd.add(slot, place(box(r * 2.8, 0.5, r * 2.8), x, 0.25, z));
    if (!broken) bd.add(slot, place(box(r * 2.9, 0.45, r * 2.9), x, h + 0.2, z));
    else bd.add(slot, place(cyl(r * 0.95, r, 1.4, 8), x + 1.2, 0.5, z + 0.6, 0.3, rng() * 3, Math.PI / 2 - 0.1));
  }
  function deadTree(bd, slot, x, z, s, rng) {
    function branch(px, py, pz, len, rad, ax, az, depth) {
      const g = cyl(rad * 0.55, rad, len, 5);
      g.translate(0, len / 2, 0);
      _o.position.set(px, py, pz); _o.rotation.set(ax, 0, az, 'YXZ'); _o.scale.set(1, 1, 1); _o.updateMatrix();
      g.applyMatrix4(_o.matrix);
      bd.add(slot, g);
      if (depth <= 0) return;
      const tip = new THREE.Vector3(0, len, 0).applyEuler(new THREE.Euler(ax, 0, az, 'YXZ'));
      const k = 2 + (rng() < 0.5 ? 1 : 0);
      for (let i = 0; i < k; i++) branch(px + tip.x, py + tip.y, pz + tip.z, len * (0.55 + rng() * 0.2), rad * 0.6, ax + (rng() - 0.5) * 1.6, az + (rng() - 0.5) * 1.6, depth - 1);
    }
    branch(x, 0, z, 3.2 * s, 0.32 * s, (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3, 3);
  }
  function cage(bd, slot, x, y, z, s) {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      bd.add(slot, place(box(0.04, 1.4, 0.04), x + Math.cos(a) * 0.45 * s, y, z + Math.sin(a) * 0.45 * s, 0, 0, 0, s));
    }
    bd.add(slot, place(cyl(0.5, 0.5, 0.06, 10), x, y + 0.7 * s, z, 0, 0, 0, s));
    bd.add(slot, place(cyl(0.5, 0.5, 0.06, 10), x, y - 0.7 * s, z, 0, 0, 0, s));
    bd.add(slot, place(cyl(0.015, 0.015, 3, 3), x, y + 2.2 * s, z));
    bd.add(slot, place(new THREE.SphereGeometry(0.22, 6, 5), x, y - 0.35 * s, z, 0, 0, 0, s));      // «узник»
  }
  function grandPiano(bd, x, y, z, ry, rz, s) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(1.5, 0); shape.lineTo(1.5, 0.6);
    shape.bezierCurveTo(1.4, 1.4, 0.7, 1.2, 0.6, 2.2); shape.lineTo(0, 2.2); shape.lineTo(0, 0);
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false, curveSegments: 6 });
    body.rotateX(-Math.PI / 2); body.translate(-0.75, 0.7, 1.1);
    const parts = [body, place(box(1.5, 0.06, 2.0), 0.1, 1.5, 0.0, -0.5, 0, 0), place(box(0.12, 0.7, 0.12), -0.6, 0.35, 0.9), place(box(0.12, 0.7, 0.12), 0.6, 0.35, 0.9), place(box(0.12, 0.7, 0.12), -0.4, 0.35, -1.0)];
    const keys = place(box(1.4, 0.06, 0.25), 0, 0.98, 1.2);
    _o.position.set(x, y, z); _o.rotation.set(0, ry, rz); _o.scale.setScalar(s); _o.updateMatrix();
    parts.forEach((g) => { g.applyMatrix4(_o.matrix); bd.add('dark', g); });
    keys.applyMatrix4(_o.matrix); bd.add('bone', keys);
  }
  function chair(bd, slot, x, y, z, rx, ry, rz, s) {
    const parts = [box(0.5, 0.06, 0.5), place(box(0.05, 0.5, 0.05), -0.22, -0.27, -0.22), place(box(0.05, 0.5, 0.05), 0.22, -0.27, -0.22),
      place(box(0.05, 0.5, 0.05), -0.22, -0.27, 0.22), place(box(0.05, 0.5, 0.05), 0.22, -0.27, 0.22), place(box(0.5, 0.6, 0.05), 0, 0.33, -0.23)];
    _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.setScalar(s); _o.updateMatrix();
    parts.forEach((g) => { g.applyMatrix4(_o.matrix); bd.add(slot, g); });
  }
  function gothicArch(bd, slot, x, z, ry, h, w) {
    const parts = [place(box(0.7, h, 0.7), -w / 2, h / 2, 0), place(box(0.7, h, 0.7), w / 2, h / 2, 0)];
    const arc = new THREE.TorusGeometry(w / 2, 0.32, 5, 14, Math.PI);
    parts.push(place(arc, 0, h, 0));
    parts.push(place(cyl(0.05, 0.3, 2.2, 4), 0, h + w / 2 + 0.9, 0));
    _o.position.set(x, 0, z); _o.rotation.set(0, ry, 0); _o.scale.setScalar(1); _o.updateMatrix();
    parts.forEach((g) => { g.applyMatrix4(_o.matrix); bd.add(slot, g); });
  }
  function obelisk(bd, slot, x, z, h, w, tilt) {
    bd.add(slot, place(cyl(w * 0.55, w * 0.75, h, 4), x, h / 2, z, tilt, Math.PI / 4, tilt * 0.5));
    bd.add(slot, place(new THREE.ConeGeometry(w * 0.55, w, 4), x + Math.sin(tilt * 0.5) * -h, h + w / 2 - Math.abs(tilt) * h * 0.3, z + Math.sin(tilt) * h, tilt, Math.PI / 4, tilt * 0.5));
  }
  function doorFrame(bd, x, y, z, ry, s, open, rx) {
    const parts = { dark: [place(box(0.2, 2.4, 0.25), -0.6, 1.2, 0), place(box(0.2, 2.4, 0.25), 0.6, 1.2, 0), place(box(1.4, 0.2, 0.25), 0, 2.45, 0)],
      wood: [place(box(1.0, 2.3, 0.08), 0.5 * Math.cos(open) - 0.5, 1.17, 0.5 * Math.sin(open), 0, -open, 0)], glow: [place(box(1.0, 2.3, 0.02), 0, 1.17, -0.05)] };
    _o.position.set(x, y, z); _o.rotation.set(rx || 0, ry, 0); _o.scale.setScalar(s); _o.updateMatrix();
    for (const k in parts) parts[k].forEach((g) => { g.applyMatrix4(_o.matrix); bd.add(k, g); });
  }
  function ribArch(bd, slot, x, z, ry, r) {
    const t = new THREE.TorusGeometry(r, 0.35, 6, 16, Math.PI * 0.9);
    bd.add(slot, place(t, x, -0.5, z, 0, ry, 0.05 * Math.PI));
  }

  // ------------------------------------------------------------------ уровни
  // sky: [верх, горизонт, низ, облака], sun: [цвет, направление, размер, затмение], fog: [цвет, ближе, дальше]
  const LEVELS = [
    { name: 'ВРАТА ПАМЯТИ', sub: 'первый круг · игра разума не окончена', sky: [0x1a0004, 0xff4422, 0x3a0404, 0xff8a5a], sun: [0xffd0b0, [0.2, 0.18, -1], 0.06, 0],
      fog: [0xc23a24, 18, 110], ground: 0x7a2a20, tex: 'ground', sil: ['ruins', 0x5a0a08, 'mountains', 0x8a1a10], amb: ['embers', 0xff5020],
      hemi: [0xff9a80, 0x3a0808, 0.95], dir: [0xffd0b0, 0.9], rune: 0xff2a10, props: 'gates' },
    { name: 'САД ВИСЕЛЬНИКОВ', sub: 'второй круг', sky: [0x120004, 0xd01830, 0x2a0006, 0x500010], sun: [0xff9090, [-0.4, 0.3, -1], 0.04, 0],
      fog: [0x8a1020, 10, 80], ground: 0x5a1518, tex: 'ground', sil: ['trees', 0x30040a, 'trees', 0x5a0a14], amb: ['petals', 0x3a0006],
      hemi: [0xff7a8a, 0x200408, 0.9], dir: [0xffb0b0, 0.7], rune: 0xff1a40, props: 'garden' },
    { name: 'КЛАДБИЩЕ РОЯЛЕЙ', sub: 'третий круг', sky: [0x2a0610, 0xf08a70, 0x501010, 0xffe0c8], sun: [0xfff0e0, [0.6, 0.35, -0.8], 0.05, 0],
      fog: [0xd07060, 22, 130], ground: 0x8a4a3a, tex: 'ground', sil: ['spires', 0x6a1a18, 'ruins', 0xa04a3a], amb: ['ash', 0xf0e0e0],
      hemi: [0xffd0c0, 0x401010, 1.0], dir: [0xfff0e0, 0.9], rune: 0xff3a30, props: 'pianos' },
    { name: 'КРАСНАЯ КОМНАТА', sub: 'четвёртый круг · кофе остыл', sky: [0x0a0002, 0x901018, 0x1a0002, 0x400008], sun: [0xff6060, [0, 0.7, -0.6], 0.035, 0],
      fog: [0x5a0a10, 12, 85], ground: 0xffffff, tex: 'zigzag', sil: ['cathedral', 0x200204, 'cathedral', 0x3a060a], amb: ['embers', 0xff3010],
      hemi: [0xff8070, 0x180204, 0.85], dir: [0xff9a80, 0.6], rune: 0xff2020, props: 'redroom' },
    { name: 'МОРЕ ПОД МОСТОМ', sub: 'пятый круг · страж', sky: [0x14000a, 0xb0102a, 0x200008, 0x601030], sun: [0xffe8e0, [-0.3, 0.12, -1], 0.12, 0],
      fog: [0x7a0a1a, 16, 120], ground: 0x6a0a12, tex: 'water', sil: ['mountains', 0x1a0006, 'mountains', 0x3a0610], amb: ['rain', 0xff4050],
      hemi: [0xff8090, 0x200006, 0.9], dir: [0xffe0e0, 0.8], rune: 0xff4060, props: 'lake', boss: 'knight' },
    { name: 'ЗАЛ ЧАСОВ', sub: 'шестой круг', sky: [0x1a0606, 0xe06a3a, 0x3a0a06, 0xffc890], sun: [0xffe0a0, [0.5, 0.45, -0.7], 0.05, 0],
      fog: [0xb0482a, 18, 115], ground: 0x6a3020, tex: 'tile', sil: ['spires', 0x4a1006, 'cathedral', 0x7a2a14], amb: ['dust', 0xffc080],
      hemi: [0xffc0a0, 0x301008, 1.0], dir: [0xffe0b0, 0.8], rune: 0xffa040, props: 'clocks' },
    { name: 'ПЛЮШЕВЫЙ АД', sub: 'седьмой круг · сигнала нет', sky: [0x1a0802, 0xff6a1a, 0x401004, 0x2a0a04], sun: [0xff8a2a, [0.0, 0.25, -1], 0.07, 1],
      fog: [0xa0401a, 14, 100], ground: 0x3a2420, tex: 'ground', sil: ['mountains', 0x100402, 'ruins', 0x3a1406], amb: ['ash', 0xc8b8b0],
      hemi: [0xffa070, 0x1a0804, 0.9], dir: [0xffb070, 0.7], rune: 0xff6010, props: 'plush' },
    { name: 'ЛАБИРИНТ ДВЕРЕЙ', sub: 'восьмой круг', sky: [0x10020e, 0xc0205a, 0x200410, 0xff80b0], sun: [0xffd0f0, [-0.6, 0.4, -0.7], 0.04, 0],
      fog: [0x80143a, 14, 95], ground: 0x4a1028, tex: 'tile', sil: ['doors', 0x2a0418, 'doors', 0x5a0a30], amb: ['petals', 0x2a0010],
      hemi: [0xff90c0, 0x200414, 0.9], dir: [0xffd0e0, 0.7], rune: 0xff2a80, props: 'doors' },
    { name: 'КОСТЯНОЙ МОСТ', sub: 'девятый круг', sky: [0x080002, 0x700a10, 0x000000, 0x2a0004], sun: [0xff3030, [0.3, 0.6, -0.8], 0.03, 0],
      fog: [0x3a0408, 16, 90], ground: 0x6a5a50, tex: 'tile', sil: ['bones', 0x1a0204, 'bones', 0x300408], amb: ['embers', 0xff2a0a],
      hemi: [0xff7060, 0x100000, 0.85], dir: [0xffa090, 0.7], rune: 0xff1010, props: 'bones', abyss: true },
    { name: 'СЕРДЦЕ АДА', sub: 'последний круг', sky: [0x0a0000, 0xff1a0a, 0x1a0000, 0x000000], sun: [0xff2a0a, [0.0, 0.5, -1], 0.09, 1],
      fog: [0x6a0004, 10, 75], ground: 0x3a0606, tex: 'ground', sil: ['spires', 0x0a0000, 'mountains', 0x2a0002], amb: ['embers', 0xff1a00],
      hemi: [0xff5a40, 0x0a0000, 0.9], dir: [0xff6a4a, 0.8], rune: 0xff0000, props: 'heart', boss: 'heart' }
  ];
  W.LEVELS = LEVELS;

  let scene = null, hemi = null, dirL = null;
  let level = null;            // { group, update, colliders, data }
  let ambient = null, runeMesh = null, groundMesh = null, groundMat = null, fogPlanes = [];

  W.init = function (sc) {
    scene = sc;
    buildSky(scene);
    hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
    dirL = new THREE.DirectionalLight(0xffffff, 1);
    dirL.position.set(-8, 14, 6);
    scene.add(hemi); scene.add(dirL);
    scene.fog = new THREE.Fog(0x000000, 10, 100);
  };

  function disposeLevel() {
    if (!level) return;
    scene.remove(level.group);
    level.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { if (m.map && m.map !== groundTex && m.map !== tileTex && m.map !== runeTex && m.map !== fogTex && m.map !== zigTex) m.map.dispose(); m.dispose(); });
      }
    });
    level = null;
  }

  W.build = function (index) {
    disposeLevel();
    const L = LEVELS[index];
    const group = new THREE.Group();
    const upd = [];
    const colliders = [];
    const rng = B.rng(1000 + index * 77);

    // небо, туман, свет
    const u = sky.material.uniforms;
    u.uTop.value.set(L.sky[0]); u.uMid.value.set(L.sky[1]); u.uBot.value.set(L.sky[2]); u.uCloud.value.set(L.sky[3]);
    u.uSunCol.value.set(L.sun[0]); u.uSunDir.value.set(L.sun[1][0], L.sun[1][1], L.sun[1][2]).normalize(); u.uSunSize.value = L.sun[2]; u.uEclipse.value = L.sun[3];
    scene.fog.color.set(L.fog[0]);
    const fogK = B.mobile ? 0.8 : 1;
    scene.fog.near = L.fog[1] * fogK; scene.fog.far = L.fog[2] * fogK;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    dirL.color.set(L.dir[0]); dirL.intensity = L.dir[1];
    dirL.position.set(L.sun[1][0] * 20, 14, L.sun[1][2] * 20);

    // земля
    const tex = L.tex === 'tile' ? getTileTex() : L.tex === 'zigzag' ? getZigzagTex() : getGroundTex();
    getGroundTex().offset.set(0, 0);
    if (L.tex === 'water') {
      groundMat = new THREE.MeshPhongMaterial({ color: L.ground, specular: 0xff8080, shininess: 60, map: getGroundTex() });
      upd.push((dt, t) => { groundMat.map.offset.x = t * 0.004; });
    } else {
      groundMat = B.toon(L.ground, { map: tex });
    }
    const gR = L.abyss ? 25 : 170;
    groundMesh = new THREE.Mesh(new THREE.CircleGeometry(gR, 48), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    group.add(groundMesh);
    if (L.abyss) {
      // обрыв: край платформы и светящаяся бездна внизу
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(gR, gR * 0.7, 6, 40, 1, true), B.toon(0x2a1a18, { side: THREE.DoubleSide }));
      rim.position.y = -3; group.add(rim);
      const abyss = new THREE.Mesh(new THREE.CircleGeometry(400, 32), new THREE.MeshBasicMaterial({ color: 0x3a0002, fog: true }));
      abyss.rotation.x = -Math.PI / 2; abyss.position.y = -40; group.add(abyss);
    }

    // руны арены
    runeMesh = new THREE.Mesh(new THREE.PlaneGeometry(W.R * 2 + 2, W.R * 2 + 2), new THREE.MeshBasicMaterial({
      map: getRuneTex(), color: L.rune, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    runeMesh.rotation.x = -Math.PI / 2; runeMesh.position.y = 0.04; runeMesh.renderOrder = 1;
    group.add(runeMesh);
    upd.push((dt, t) => { runeMesh.material.opacity = 0.4 + Math.sin(t * 1.5) * 0.12; runeMesh.rotation.z = t * 0.02; });

    // силуэты на горизонте (два слоя — даёт глубину вместе с туманом)
    [[L.sil[0], L.sil[1], 75, 30, 0], [L.sil[2], L.sil[3], 140, 60, 1]].forEach(([kind, col, rad, h, i]) => {
      const t = silhouetteTex(kind, index * 13 + i);
      t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 48, 1, true), new THREE.MeshBasicMaterial({
        map: t, color: col, transparent: true, alphaTest: 0.4, side: THREE.BackSide, fog: true, depthWrite: false }));
      m.position.y = h / 2 - (L.abyss ? 12 : 1);
      m.renderOrder = -5 + i;
      group.add(m);
    });

    // стелющийся туман
    const fT = getFogTex();
    for (let i = 0; i < B.Q.fogPlanes; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: fT, color: L.fog[0], transparent: true,
        opacity: 0.32, depthWrite: false, fog: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(B.rand(-10, 10), 0.12 + i * 0.16, B.rand(-10, 10));
      m.renderOrder = 6;
      const sp = (i % 2 ? 1 : -1) * (0.01 + i * 0.004);
      upd.push((dt, t) => { m.rotation.z = t * sp; });
      group.add(m);
    }

    // частицы фона
    ambient = ambientParticles(L.amb[0], L.amb[1]);
    group.add(ambient);

    // декорации уровня
    const mats = {
      stone: B.toon(lighten(L.ground, 1.25)), dark: B.toon(0x1a0a0a), bone: B.toon(0xd8c8b0), wood: B.toon(0x3a1a12),
      glow: new THREE.MeshBasicMaterial({ color: L.rune }), metal: B.toon(0x2a2224)
    };
    const bd = new Builder(group);
    const R = W.R;
    const P = PROPS[L.props];
    if (P) P({ bd, group, upd, colliders, rng, R, mats, L, index });
    bd.finish(mats);

    // летающие обломки (одна сетка — повороты всей группы)
    const deb = new THREE.Group();
    const dbd = new Builder(deb);
    const nDeb = Math.round(26 * B.Q.decor);
    for (let i = 0; i < nDeb; i++) {
      const a = rng() * Math.PI * 2, r = 30 + rng() * 40, y = 8 + rng() * 26, s = 0.6 + rng() * 2.4;
      if (L.props === 'pianos' && i % 3 === 0) chair(dbd, 'dark', Math.cos(a) * r, y, Math.sin(a) * r, rng() * 3, rng() * 3, rng() * 3, s * 1.5);
      else dbd.add('dark', place(box(1, 1, 1), Math.cos(a) * r, y, Math.sin(a) * r, rng() * 3, rng() * 3, rng() * 3, s, s * (0.2 + rng()), s * (0.5 + rng())));
    }
    dbd.finish({ dark: B.toon(darken(L.fog[0], 0.35)) });
    group.add(deb);
    upd.push((dt, t) => { deb.rotation.y = t * 0.015; deb.position.y = Math.sin(t * 0.3) * 0.8; });

    scene.add(group);
    level = { group, upd, colliders, data: L, index };
    return level;
  };

  function lighten(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }
  function darken(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); }

  W.update = function (dt, t, camPos) {
    if (!level) return;
    sky.material.uniforms.uTime.value = t;
    sky.position.copy(camPos);
    if (ambient) { ambient.material.uniforms.uTime.value = t; ambient.material.uniforms.uCam.value.copy(camPos); }
    for (let i = 0; i < level.upd.length; i++) level.upd[i](dt, t);
  };
  W.colliders = () => (level ? level.colliders : []);
  W.current = () => level;

  // выталкивание из колонн и за пределы арены
  W.constrain = function (p, r) {
    const R = W.R - r;
    const d = Math.hypot(p.x, p.z);
    if (d > R) { p.x *= R / d; p.z *= R / d; }
    const cs = level ? level.colliders : [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      const dx = p.x - c.x, dz = p.z - c.z, dd = Math.hypot(dx, dz), m = c.r + r;
      if (dd < m && dd > 1e-4) { p.x = c.x + dx / dd * m; p.z = c.z + dz / dd * m; }
    }
  };

  // безликий манекен (из метро и комнат дома после «пробуждения»)
  function mannequin(bd, slot, x, z, ry, s, tilt) {
    const parts = [
      place(cyl(0.05, 0.04, 0.85, 6), -0.09, 0.43, 0), place(cyl(0.05, 0.04, 0.85, 6), 0.09, 0.43, 0),
      place(cyl(0.17, 0.13, 0.62, 8), 0, 1.15, 0, 0, 0, 0, 1, 1, 0.7),
      place(new THREE.SphereGeometry(0.11, 10, 8), 0, 1.62, 0, 0, 0, 0, 0.9, 1.15, 1),
      place(cyl(0.035, 0.03, 0.62, 6), -0.24, 1.12, 0.04, -0.15, 0, 0.12), place(cyl(0.035, 0.03, 0.62, 6), 0.24, 1.12, 0.04, -0.15, 0, -0.12)
    ];
    _o.position.set(x, 0, z); _o.rotation.set(tilt || 0, ry, 0); _o.scale.setScalar(s); _o.updateMatrix();
    parts.forEach((g) => { g.applyMatrix4(_o.matrix); bd.add(slot, g); });
  }
  // экран с помехами (ЭЛТ-телевизоры из комнаты [11]) — одна общая текстура, обновляется 8 раз в секунду
  function staticScreen(upd) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    const ctx = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    let next = 0;
    upd.push((dt, time) => {
      if (time < next) return;
      next = time + 0.12;
      const img = ctx.createImageData(64, 48);
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = v; img.data[i + 1] = v * 0.25; img.data[i + 2] = v * 0.2; img.data[i + 3] = 255; }
      ctx.putImageData(img, 0, 0);
      t.needsUpdate = true;
    });
    return new THREE.MeshBasicMaterial({ map: t, fog: false });
  }

  // ------------------------------------------------------------------ наборы декораций по уровням
  const PROPS = {
    // «Красная комната»: бархатные шторы по кругу, зигзаг-пол, белые статуи и кресла (комната [4] дома)
    redroom({ bd, group, colliders, rng, R, upd }) {
      const segs = B.mobile ? 90 : 160;
      const g = new THREE.CylinderGeometry(R + 4, R + 4, 14, segs, 1, true);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + Math.sin(a * 70) * 0.012;
        p.setX(i, x * f); p.setZ(i, z * f);
      }
      g.computeVertexNormals();
      const curtain = new THREE.Mesh(g, B.toon(0x8a0a0e, { side: THREE.BackSide }));
      curtain.position.y = 7;
      group.add(curtain);
      upd.push((dt, t) => { curtain.rotation.y = Math.sin(t * 0.3) * 0.004; });
      for (let i = 0; i < 6; i++) {                          // мраморные статуи на пьедесталах
        const a = i / 6 * 6.28 + 0.3, r = R + 1.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        bd.add('stone', place(box(1.0, 1.0, 1.0), x, 0.5, z));
        mannequin(bd, 'bone', x, z, -a - Math.PI / 2, 1.3, 0);
        bd.add('bone', place(cyl(0.05, 0.05, 0.6, 6), x + 0.25, 2.2, z, 0, 0, 1.2));
      }
      for (let i = 0; i < 3; i++) {                          // красные кресла внутри арены
        const a = i / 3 * 6.28 + 0.9, r = 11, x = Math.cos(a) * r, z = Math.sin(a) * r;
        chair(bd, 'wood', x, 0.55, z, 0, -a, 0, 2.2);
        colliders.push({ x, z, r: 0.8 });
      }
      bd.add('bone', place(cyl(0.6, 0.6, 0.06, 16), 0, 0.9, -15.5));          // столик с чашкой чёрного кофе
      bd.add('dark', place(cyl(0.08, 0.08, 0.9, 6), 0, 0.45, -15.5));
      bd.add('dark', place(cyl(0.08, 0.06, 0.1, 10), 0.1, 0.98, -15.5));
      colliders.push({ x: 0, z: -15.5, r: 0.7 });
    },
    // «Плюшевый ад»: огромные рваные игрушки и пирамиды телевизоров с помехами (комнаты [11] и [17])
    plush({ bd, group, colliders, rng, R, upd }) {
      const fur = B.toon(0x7a4a3a), fur2 = B.toon(0x9a2a3a), btn = B.ink(0x050000);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.28 + rng() * 0.4, r = R + 5 + rng() * 10, s = 3 + rng() * 3;
        const bear = new THREE.Group();
        const m = i % 2 ? fur : fur2;
        const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m); body.scale.set(1, 1.15, 0.9); body.position.y = 1; bear.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), m); head.position.y = 2.5; bear.add(head);
        [-1, 1].forEach((sx) => {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), m); ear.position.set(0.5 * sx, 3.05, 0); bear.add(ear);
          const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), btn); eye.rotation.x = Math.PI / 2; eye.position.set(0.25 * sx, 2.6, 0.66); bear.add(eye);
          const leg = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), m); leg.position.set(0.6 * sx, 0.3, 0.5); bear.add(leg);
          const arm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), m); arm.scale.y = 1.6; arm.position.set(1.0 * sx, 1.4, 0.1); arm.rotation.z = 0.6 * sx; bear.add(arm);
        });
        // распоротый живот, из которого лезет «набивка»-кровь
        const rip = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), B.ink(0x3a0004)); rip.scale.set(0.8, 1.2, 0.3); rip.position.set(0, 1.1, 0.85); bear.add(rip);
        bear.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        bear.lookAt(0, 0, 0); bear.rotation.z = (rng() - 0.5) * 0.5;
        bear.scale.setScalar(s);
        group.add(bear);
      }
      const scr = staticScreen(upd);
      const tvBody = B.toon(0x2a2224);
      function tvStack(x, z, rows) {
        for (let r = 0; r < rows; r++) for (let k = 0; k < rows - r; k++) {
          const ox = (k - (rows - r - 1) / 2) * 1.25;
          bd.add('metal', place(box(1.2, 0.95, 1.0), x + ox, 0.48 + r * 0.97, z));
          const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), scr);
          s.position.set(x + ox, 0.5 + r * 0.97, z + 0.51); group.add(s);
        }
      }
      tvStack(0, -R - 3, 4);
      tvStack(-14, -R + 2, 3);
      tvStack(14, -R + 2, 3);
      for (let i = 0; i < 3; i++) {                          // одиночные телевизоры внутри арены
        const a = i / 3 * 6.28 + 0.3, r = 10, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const tv = new THREE.Group();
        tv.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 1.0), tvBody));
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), scr); s.position.z = 0.51; tv.add(s);
        tv.position.set(x, 0.48, z); tv.lookAt(0, 0.48, 0);
        group.add(tv);
        colliders.push({ x, z, r: 0.75 });
      }
      for (let i = 0; i < 20; i++) {                         // разбросанные игрушки-кубики и пуговицы
        const a = rng() * 6.28, r = 4 + rng() * 30;
        bd.add(i % 2 ? 'wood' : 'stone', place(box(0.6, 0.6, 0.6), Math.cos(a) * r, 0.3, Math.sin(a) * r, 0, rng() * 3, 0));
      }
      void tvBody;
    },
    gates({ bd, colliders, rng, R }) {
      for (let i = 0; i < 14; i++) {                         // кольцо колонн вокруг арены
        const a = i / 14 * Math.PI * 2, r = R + 3;
        column(bd, 'stone', Math.cos(a) * r, Math.sin(a) * r, 6 + rng() * 5, 0.7, rng() < 0.4, rng);
      }
      gothicArch(bd, 'stone', 0, -R - 6, 0, 9, 7);           // главные врата
      gothicArch(bd, 'stone', 0, R + 6, Math.PI, 7, 6);
      for (let i = 0; i < 4; i++) {                          // колонны внутри арены
        const a = i / 4 * Math.PI * 2 + 0.4, r = 11;
        column(bd, 'stone', Math.cos(a) * r, Math.sin(a) * r, 4 + rng() * 3, 0.6, i % 2 === 0, rng);
        colliders.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: 0.75 });
      }
      for (let i = 0; i < 10; i++) {
        const a = rng() * 6.28, r = 30 + rng() * 25;
        deadTree(bd, 'dark', Math.cos(a) * r, Math.sin(a) * r, 1 + rng(), rng);
      }
    },
    garden({ bd, upd, group, rng, R, colliders }) {
      const cages = new Builder(new THREE.Group());
      for (let i = 0; i < Math.round(16 * B.Q.decor) + 6; i++) {
        const a = rng() * 6.28, r = R + 2 + rng() * 22;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, s = 1.4 + rng() * 1.6;
        deadTree(bd, 'dark', x, z, s, rng);
        if (i % 2 === 0) cage(cages, 'metal', x + 1.5, 3 + rng() * 2, z, 0.8 + rng() * 0.4);
      }
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * 6.28 + 0.6, r = 9 + rng() * 4, x = Math.cos(a) * r, z = Math.sin(a) * r;
        deadTree(bd, 'dark', x, z, 1.3, rng);
        colliders.push({ x, z, r: 0.5 });
      }
      const cg = cages.group;
      cages.finish({ metal: B.toon(0x2a1a1a) });
      group.add(cg);
      upd.push((dt, t) => { cg.rotation.y = Math.sin(t * 0.2) * 0.01; });
    },
    pianos({ bd, group, upd, rng, R, colliders }) {
      // рояли на земле и в воздухе, спиральная лестница из клавиш в небо (как в референсе)
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.28 + rng(), r = R + 3 + rng() * 6;
        grandPiano(bd, Math.cos(a) * r, 0, Math.sin(a) * r, rng() * 6.28, (rng() - 0.5) * 0.5, 1.4 + rng());
      }
      grandPiano(bd, 6, 0, -6, 0.8, 0, 1.2);
      colliders.push({ x: 6, z: -6, r: 1.5 });
      const fly = new THREE.Group(), fb = new Builder(fly);
      for (let i = 0; i < 6; i++) {
        const a = rng() * 6.28, r = 24 + rng() * 20;
        grandPiano(fb, Math.cos(a) * r, 9 + rng() * 14, Math.sin(a) * r, rng() * 6, rng() * 2 - 1, 1.5 + rng() * 2);
      }
      fb.finish({ dark: B.toon(0x140808), bone: B.toon(0xe8dcc8) });
      group.add(fly);
      upd.push((dt, t) => { fly.rotation.y = -t * 0.02; });
      const steps = Math.round(70 * B.Q.decor) + 20;
      for (let i = 0; i < steps; i++) {
        const a = i * 0.22, r = 9 + i * 0.05, y = i * 0.45;
        bd.add(i % 2 ? 'dark' : 'bone', place(box(2.4, 0.25, 0.8), -30 + Math.cos(a) * r, y, -30 + Math.sin(a) * r, 0, -a, 0));
      }
      for (let i = 0; i < 14; i++) chair(bd, 'wood', B.rand(-40, 40), 0.55, B.rand(-40, -25), 0, rng() * 6, rng() < 0.3 ? 1.5 : 0, 1.2);
    },
    cathedral({ bd, group, colliders, rng, R, L, upd }) {
      for (let i = 0; i < 8; i++) {                          // столбы нефа внутри арены
        const a = i / 8 * 6.28, r = 14;
        column(bd, 'stone', Math.cos(a) * r, Math.sin(a) * r, 16, 0.8, false, rng);
        colliders.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: 0.95 });
      }
      for (let i = 0; i < 12; i++) gothicArch(bd, 'stone', Math.cos(i / 12 * 6.28) * (R + 6), Math.sin(i / 12 * 6.28) * (R + 6), -i / 12 * 6.28 + Math.PI / 2, 10, 5);
      // витражи
      const gt = canvasTex(128, 256, (c, w, h) => {
        const cols = ['#ff2a1a', '#ff8a2a', '#a00010', '#ffd04a', '#600008'];
        for (let i = 0; i < 70; i++) { c.fillStyle = cols[i % 5]; c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.lineTo(Math.random() * w, Math.random() * h); c.lineTo(Math.random() * w, Math.random() * h); c.fill(); }
        c.strokeStyle = '#100'; c.lineWidth = 4;
        for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, i * 22); c.lineTo(w, i * 22 + 10); c.stroke(); c.beginPath(); c.moveTo(i * 12, 0); c.lineTo(i * 12, h); c.stroke(); }
      });
      const gm = new THREE.MeshBasicMaterial({ map: gt, fog: false });
      const gg = new THREE.PlaneGeometry(3, 7);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28 + 0.26, r = R + 9;
        const m = new THREE.Mesh(gg, gm);
        m.position.set(Math.cos(a) * r, 7, Math.sin(a) * r); m.lookAt(0, 7, 0);
        group.add(m);
      }
      // свечи
      const flame = new THREE.MeshBasicMaterial({ color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
      const flames = [];
      for (let i = 0; i < 20; i++) {
        const a = rng() * 6.28, r = R + 0.5 + rng() * 2, h = 0.4 + rng() * 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r;
        bd.add('bone', place(cyl(0.08, 0.09, h, 6), x, h / 2, z));
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), flame);
        f.position.set(x, h + 0.08, z); f.scale.y = 2; group.add(f); flames.push(f);
      }
      upd.push((dt, t) => { for (let i = 0; i < flames.length; i++) flames[i].scale.y = 1.8 + Math.sin(t * 9 + i) * 0.4; });
    },
    lake({ bd, rng, R }) {
      for (let i = 0; i < 18; i++) {                         // скалы-островки
        const a = rng() * 6.28, r = R + 4 + rng() * 30, s = 1.5 + rng() * 4;
        bd.add('dark', place(new THREE.DodecahedronGeometry(1, 0), Math.cos(a) * r, s * 0.2, Math.sin(a) * r, rng(), rng() * 3, rng(), s, s * (0.5 + rng()), s));
      }
      for (let i = 0; i < 6; i++) {                          // затонувшие мечи — «надгробия» павших
        const a = rng() * 6.28, r = R + 1 + rng() * 6;
        bd.add('metal', place(box(0.12, 3, 0.4), Math.cos(a) * r, 1.2, Math.sin(a) * r, rng() * 0.4 - 0.2, rng() * 3, rng() * 0.4 - 0.2));
        bd.add('metal', place(box(1.2, 0.15, 0.2), Math.cos(a) * r, 2.3, Math.sin(a) * r, 0, rng() * 3, 0));
      }
      // обрывающийся мост над морем — тот самый (улица за шторой в доме)
      for (let i = 0; i < 14; i++) {
        const z = -R - 4 - i * 3.2, y = 9 - i * 0.05;
        if (i === 9) continue;                                // пролом
        bd.add('dark', place(box(7, 0.5, 3.1), 0, y, z, (i > 9 ? 0.15 : 0), 0, i > 9 ? 0.1 : 0));
        bd.add('dark', place(box(0.2, 1.1, 3.1), -3.4, y + 0.8, z));
        bd.add('dark', place(box(0.2, 1.1, 3.1), 3.4, y + 0.8, z));
        if (i % 3 === 0) { bd.add('stone', place(cyl(0.9, 1.1, y, 8), -2.5, y / 2, z)); bd.add('stone', place(cyl(0.9, 1.1, y, 8), 2.5, y / 2, z)); }
      }
    },
    clocks({ bd, group, upd, rng, R, colliders }) {
      const faceTex = canvasTex(256, 256, (c, w) => {
        c.fillStyle = '#e8d8c0'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill();
        c.strokeStyle = '#2a0a06'; c.lineWidth = 8; c.stroke();
        c.fillStyle = '#2a0a06'; c.font = 'bold 26px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const rn = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 - Math.PI / 2; c.fillText(rn[i], 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); }
      });
      const faceMat = B.toon(0xffffff, { map: faceTex });
      const handMat = B.ink(0x150404);
      const clocks = [];
      for (let i = 0; i < Math.round(10 * B.Q.decor) + 4; i++) {
        const a = rng() * 6.28, r = R + 6 + rng() * 25, y = 3 + rng() * 18, s = 1.5 + rng() * 4;
        const g = new THREE.Group();
        const face = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.15, 24), [B.toon(0x3a1a10), faceMat, B.toon(0x3a1a10)]);
        face.rotation.x = Math.PI / 2; g.add(face);
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.04), handMat); h1.geometry.translate(0, 0.35, 0); h1.position.z = 0.1;
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.04), handMat); h2.geometry.translate(0, 0.25, 0); h2.position.z = 0.11;
        g.add(h1); g.add(h2);
        g.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.lookAt(0, y * 0.5, 0); g.scale.setScalar(s);
        g.rotation.z += (rng() - 0.5) * 0.8;
        group.add(g);
        clocks.push({ h1, h2, sp: (rng() * 2 + 0.3) * (rng() < 0.5 ? -1 : 1) });
      }
      // шестерни
      const gears = [];
      for (let i = 0; i < 6; i++) {
        const gb = [cyl(1, 1, 0.3, 16)];
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; gb.push(place(box(0.35, 0.3, 0.3), Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 0, -a, 0)); }
        const m = new THREE.Mesh(merge(gb), B.toon(0x5a2a14));
        const a = rng() * 6.28, r = R + 4 + rng() * 15;
        m.position.set(Math.cos(a) * r, 2 + rng() * 10, Math.sin(a) * r); m.rotation.x = Math.PI / 2 + (rng() - 0.5); m.rotation.y = rng() * 3;
        m.scale.setScalar(1.5 + rng() * 3);
        group.add(m); gears.push({ m, sp: (rng() - 0.5) * 0.8 });
      }
      upd.push((dt, t) => {
        for (const c of clocks) { c.h1.rotation.z = -t * c.sp; c.h2.rotation.z = -t * c.sp / 12; }
        for (const g of gears) g.m.rotation.y += g.sp * dt;
      });
      for (let i = 0; i < 3; i++) {                          // напольные маятниковые часы внутри арены
        const a = i / 3 * 6.28 + 1, r = 12, x = Math.cos(a) * r, z = Math.sin(a) * r;
        bd.add('wood', place(box(1.2, 4.5, 0.8), x, 2.25, z, 0, -a, 0));
        bd.add('wood', place(new THREE.ConeGeometry(0.9, 0.8, 4), x, 4.9, z, 0, -a + Math.PI / 4, 0));
        colliders.push({ x, z, r: 0.8 });
      }
    },
    wastes({ bd, rng, R, colliders }) {
      for (let i = 0; i < 16; i++) {
        const a = rng() * 6.28, r = R + 3 + rng() * 30;
        obelisk(bd, 'dark', Math.cos(a) * r, Math.sin(a) * r, 6 + rng() * 14, 1 + rng() * 1.5, (rng() - 0.5) * 0.3);
      }
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * 6.28 + 0.3, r = 10, x = Math.cos(a) * r, z = Math.sin(a) * r;
        obelisk(bd, 'dark', x, z, 5, 1.0, 0);
        colliders.push({ x, z, r: 0.8 });
      }
      for (let i = 0; i < 30; i++) {                          // кости и щебень
        const a = rng() * 6.28, r = 3 + rng() * 40;
        bd.add(i % 3 ? 'stone' : 'bone', place(box(0.6, 0.3, 0.4), Math.cos(a) * r, 0.1, Math.sin(a) * r, rng(), rng() * 3, rng(), 0.6 + rng() * 2));
      }
    },
    doors({ bd, group, upd, rng, R }) {
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * 6.28, r = R + 2.5;
        doorFrame(bd, Math.cos(a) * r, 0, Math.sin(a) * r, -a - Math.PI / 2, 1.4 + rng() * 0.4, rng() * 1.2);
      }
      const fly = new THREE.Group(), fb = new Builder(fly);
      for (let i = 0; i < Math.round(20 * B.Q.decor) + 6; i++) {
        const a = rng() * 6.28, r = R + 8 + rng() * 25;
        doorFrame(fb, Math.cos(a) * r, 4 + rng() * 20, Math.sin(a) * r, rng() * 6, 1.5 + rng() * 3, rng() * 1.5, (rng() - 0.5) * 1.5);
      }
      fb.finish({ dark: B.toon(0x1a0410), wood: B.toon(0x4a1a20), glow: new THREE.MeshBasicMaterial({ color: 0xffd0e0 }) });
      group.add(fly);
      upd.push((dt, t) => { fly.rotation.y = t * 0.03; });
    },
    bones({ bd, group, rng, R, upd }) {
      for (let i = 0; i < 10; i++) ribArch(bd, 'bone', 0, -30 + i * 6.5, Math.PI / 2, R + 5 + Math.sin(i / 9 * Math.PI) * 6);
      // огромный череп за ареной
      const skull = [place(new THREE.SphereGeometry(1, 12, 10), 0, 0, 0, 0, 0, 0, 1, 0.9, 1.1)];
      skull.push(place(box(1.2, 0.5, 0.9), 0, -0.85, 0.4));
      const sk = new THREE.Mesh(merge(skull), B.toon(0xd0c0a8));
      sk.scale.setScalar(9); sk.position.set(0, 4, -48); group.add(sk);
      const eyeM = new THREE.MeshBasicMaterial({ color: 0xff2010 });
      [-0.4, 0.4].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), eyeM); e.position.set(x * 9, 4.5, -48 + 9.5); group.add(e); });
      upd.push((dt, t) => { eyeM.color.setRGB(0.7 + Math.sin(t * 2) * 0.3, 0.05, 0.02); });
      // чёрный ступенчатый гроб из крипты [6] — на постаменте за ареной
      bd.add('stone', place(box(4, 1.2, 7), 0, 0.6, R + 7));
      bd.add('dark', place(cyl(1.3, 1.0, 5, 6), 0, 1.7, R + 7, Math.PI / 2, 0, 0, 1, 1, 0.45));
      bd.add('bone', place(box(0.15, 0.1, 2.2), 0, 2.32, R + 6.4));
      bd.add('bone', place(box(1.2, 0.1, 0.15), 0, 2.32, R + 6.0));
      for (let i = 0; i < 24; i++) {                          // перила-позвонки по краю
        const a = i / 24 * 6.28;
        bd.add('bone', place(new THREE.ConeGeometry(0.35, 1.6, 5), Math.cos(a) * (R + 1.5), 0.6, Math.sin(a) * (R + 1.5), 0, 0, (rng() - 0.5) * 0.4));
      }
    },
    heart({ group, upd, rng, R, bd }) {
      // гигантское бьющееся сердце в небе
      const g = new THREE.SphereGeometry(1, 28, 20);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const k = 1 + 0.12 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4) + (y < 0 ? -y * 0.35 * (1 - Math.abs(x)) : 0);
        p.setXYZ(i, x * k * (1 - Math.max(0, -y) * 0.4), y * k * 1.25, z * k);
      }
      g.computeVertexNormals();
      const heart = new THREE.Group();
      const hm = new THREE.Mesh(g, B.toon(0x8a0a10));
      heart.add(hm);
      const veinMat = B.toon(0x2a0004);
      for (let i = 0; i < 6; i++) {
        const pts = []; let a = rng() * 6.28, y = 1.1;
        for (let k = 0; k < 6; k++) { pts.push(new THREE.Vector3(Math.cos(a) * 1.0, y, Math.sin(a) * 1.0)); a += (rng() - 0.5) * 0.8; y -= 0.4; }
        heart.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.06, 4), veinMat));
      }
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 8), B.toon(0x6a0a10));
        t.position.set(-0.4 + i * 0.4, 1.4, -0.1 * i); t.rotation.z = (i - 1) * 0.4; heart.add(t);
      }
      heart.scale.setScalar(14); heart.position.set(0, 42, -70);
      group.add(heart);
      // щупальца вокруг арены
      const tents = [];
      for (let i = 0; i < Math.round(10 * B.Q.decor) + 4; i++) {
        const a = i / 14 * 6.28 + rng() * 0.3, r = R + 4 + rng() * 8;
        const pts = [];
        for (let k = 0; k < 6; k++) pts.push(new THREE.Vector3(Math.sin(k * 0.9) * 1.2 * k * 0.3, k * 2.2, Math.cos(k * 0.7) * 0.4 * k));
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.7, 6), B.toon(0x200206));
        const ps = m.geometry.attributes.position;
        for (let k = 0; k < ps.count; k++) { const y = ps.getY(k), s = 1 - y / 13; ps.setX(k, ps.getX(k) * (0.3 + s * 0.7)); ps.setZ(k, ps.getZ(k) * (0.3 + s * 0.7)); }
        m.position.set(Math.cos(a) * r, -1, Math.sin(a) * r); m.rotation.y = -a;
        group.add(m); tents.push({ m, ph: rng() * 6 });
      }
      upd.push((dt, t) => {
        const beat = Math.pow(Math.max(0, Math.sin(t * 3.4)), 8) + Math.pow(Math.max(0, Math.sin(t * 3.4 - 0.6)), 8) * 0.6;
        heart.scale.setScalar(14 * (1 + beat * 0.06));
        heart.rotation.y = Math.sin(t * 0.2) * 0.3;
        for (const tt of tents) { tt.m.rotation.z = Math.sin(t * 0.7 + tt.ph) * 0.25; tt.m.rotation.x = Math.cos(t * 0.5 + tt.ph) * 0.2; }
      });
      for (let i = 0; i < 12; i++) {
        const a = rng() * 6.28, r = R + 3 + rng() * 20;
        obelisk(bd, 'dark', Math.cos(a) * r, Math.sin(a) * r, 4 + rng() * 10, 0.8 + rng(), (rng() - 0.5) * 0.5);
      }
      // безликие манекены по краю — все смотрят на неё
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * 6.28, r = R + 1.5;
        mannequin(bd, 'bone', Math.cos(a) * r, Math.sin(a) * r, -a - Math.PI / 2, 1.1, (rng() - 0.5) * 0.15);
      }
    }
  };
})(window.B);
