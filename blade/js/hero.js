/**
 * Героиня: модель (длинный плащ, чёрные брюки, длинные волосы, рожки), анимации и бой.
 * Руки всегда ведутся IK к оружию: катана летит по заданной дуге, рука её «догоняет» — удары получаются плавными
 * и зрелищными, а шлейф точно повторяет движение клинка.
 *
 * Оружие: 0 — катана «Ледяное сердце», 1 — пистолеты «Кристина» и «Алиса», 2 — дробовик «Дукалис».
 */
(function (B) {
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const UP = new V(0, 1, 0);
  const H = {};
  B.hero = H;

  // ------------------------------------------------------------------ временные объекты (без аллокаций в кадре)
  const _v1 = new V(), _v2 = new V(), _v3 = new V(), _v4 = new V(), _v5 = new V(), _v6 = new V();
  const _q1 = new Q(), _q2 = new Q(), _q3 = new Q();
  const _m1 = new THREE.Matrix4();
  const _x = new V(), _y = new V(), _z = new V();

  // ------------------------------------------------------------------ материалы
  const M = {
    skin: B.toon(0xf2d6cc), coat: B.toon(0x141317, { side: THREE.DoubleSide }), lapel: B.toon(0x24222a, { side: THREE.DoubleSide }),
    lining: B.toon(0x5a0a14), pants: B.toon(0x0d0b0f), boot: B.toon(0x060506),
    hair: B.toon(0x0d0607, { side: THREE.DoubleSide }), hairHi: B.toon(0x271310, { side: THREE.DoubleSide }),
    horn: B.toon(0x0b0708), hornHi: new THREE.MeshBasicMaterial({ color: 0x4a3c40 }), top: B.toon(0x0a0808),
    eye: new THREE.MeshBasicMaterial({ color: 0x1a0606 }), sclera: B.toon(0xe6d8d4), shadow: B.toon(0x3a1820),
    lash: new THREE.MeshBasicMaterial({ color: 0x050203 }), glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    brow: B.toon(0x120808), lips: B.toon(0x3a0812),
    blade: new THREE.MeshBasicMaterial({ color: 0xdff0ff }), bladeEdge: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    guard: B.toon(0x8a6a3a), grip: B.toon(0x101014), saya: B.toon(0x0a0607),
    silver: B.toon(0xd8d4d0), gunBlack: B.toon(0x161214), gunRed: new THREE.MeshBasicMaterial({ color: 0xb01020 }),
    wood: B.toon(0x3a1c10), steel: B.toon(0x3a3a40),
    wing: new THREE.MeshBasicMaterial({ color: 0x0a0002, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
    wingVein: new THREE.MeshBasicMaterial({ color: 0x8a0008 }),
    bandage: B.toon(0xe8e0d2, { side: THREE.DoubleSide }), bandageDark: B.toon(0xcfc4b2, { side: THREE.DoubleSide }),
    blood: new THREE.MeshBasicMaterial({ color: 0x5c0c12 }), plaster: B.toon(0xd9b89a)
  };
  H.materials = M;

  function mesh(g, m, parent, x, y, z) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(o);
    return o;
  }
  function joint(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  // конечность: цилиндр, подвешенный за верхний конец (растёт вниз по -Y)
  function limb(len, r1, r2, m, parent, seg) {
    const g = new THREE.CylinderGeometry(r1, r2, len, seg || 7);
    g.translate(0, -len / 2, 0);
    return mesh(g, m, parent);
  }
  // сужающаяся трубка вдоль кривой (рога, пальцы крыльев)
  function taperTube(points, r0, r1, segs, rad) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, segs, 1, rad || 6, false);
    const p = g.attributes.position;
    const per = (rad || 6) + 1;
    for (let i = 0; i <= segs; i++) {
      const c = curve.getPointAt(i / segs);
      const r = B.lerp(r0, r1, i / segs);
      for (let k = 0; k < per; k++) {
        const idx = i * per + k;
        p.setXYZ(idx, c.x + (p.getX(idx) - c.x) * r, c.y + (p.getY(idx) - c.y) * r, c.z + (p.getZ(idx) - c.z) * r);
      }
    }
    g.computeVertexNormals();
    return g;
  }
  // плоская сужающаяся лента вдоль кривой — прядь волос. nPref — куда «смотрит» плоскость пряди
  function ribbon(points, w0, w1, th, segs, nPref) {
    const curve = new THREE.CatmullRomCurve3(points);
    const K = 6, pos = [], idx = [];
    const T = new V(), Sd = new V(), N = new V();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, c = curve.getPointAt(t);
      curve.getTangentAt(t, T);
      Sd.crossVectors(T, nPref).normalize(); N.crossVectors(Sd, T).normalize();
      const w = B.lerp(w0, w1, Math.pow(t, 1.6)), h = th * (1 - 0.6 * t);
      for (let k = 0; k < K; k++) {
        const a = k / K * Math.PI * 2, ca = Math.cos(a) * w, sa = Math.sin(a) * h;
        pos.push(c.x + Sd.x * ca + N.x * sa, c.y + Sd.y * ca + N.y * sa, c.z + Sd.z * ca + N.z * sa);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let k = 0; k < K; k++) {
        const a = i * K + k, b = i * K + (k + 1) % K;
        idx.push(a, a + K, b, b, a + K, b + K);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // «полотно» волос на спине: ряды {y, R, zc, sz} по дуге ±phi0 вокруг затылка; нижний край — острые кончики прядей
  function hairSheet(rows, cols, phi0, tipLen, seed) {
    const pos = [], idx = [], rnd = B.rng(seed);
    const nr = rows.length;
    const tips = [];
    for (let c = 0; c <= cols; c++) tips.push(c % 2 ? tipLen * (0.15 + rnd() * 0.25) : tipLen * (0.6 + rnd() * 0.4));
    for (let r = 0; r < nr; r++) {
      const row = rows[r], low = r / (nr - 1);
      for (let c = 0; c <= cols; c++) {
        const f = -phi0 + 2 * phi0 * c / cols;
        const clump = Math.sin(c * 1.9 + seed) * 0.009 * low;             // пряди слегка «гуляют»
        const R = row.R + clump;
        let y = row.y;
        if (r === nr - 1) y -= tips[c];
        pos.push(Math.sin(f) * R, y, row.zc - Math.cos(f) * R * row.sz);
      }
    }
    for (let r = 0; r < nr - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // рог: толстое ребристое основание, изгиб наружу-вверх-внутрь полумесяцем
  function hornGeo(points, r0, r1, segs, rad, ridges) {
    const g = taperTube(points, 1, 1, segs, rad);
    const curve = new THREE.CatmullRomCurve3(points);
    const p = g.attributes.position, per = rad + 1;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, c = curve.getPointAt(t);
      let r = B.lerp(r0, r1, Math.pow(t, 0.85));
      if (ridges && t < 0.55) r *= 1 + 0.09 * Math.max(0, Math.sin(t * ridges * Math.PI * 2)) * (1 - t / 0.55);
      for (let k = 0; k < per; k++) {
        const id = i * per + k;
        p.setXYZ(id, c.x + (p.getX(id) - c.x) * r, c.y + (p.getY(id) - c.y) * r, c.z + (p.getZ(id) - c.z) * r);
      }
    }
    g.computeVertexNormals();
    return g;
  }
  // голова: эллипсоид с сужением к подбородку (овальное лицо, узкая челюсть)
  const HD = { cy: 0.1, cz: 0.01, R: 0.1, sx: 0.9, sy: 1.1, sz: 0.98 };
  function headGeo() {
    const g = new THREE.SphereGeometry(1, 28, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i), k = Math.max(0, -uy);
      const x = ux * (1 - 0.34 * Math.pow(k, 1.4)), z = uz * (1 - 0.12 * k) * (uz < 0 ? 0.94 : 1), y = uy * (uy < 0 ? 1.12 : 1);
      p.setXYZ(i, HD.R * HD.sx * x, HD.cy + HD.R * HD.sy * y, HD.cz + HD.R * HD.sz * z);
    }
    g.computeVertexNormals();
    return g;
  }
  // z передней поверхности лица в точке (x, y) — чтобы черты лица ложились точно на голову
  function faceZ(x, y) {
    let uy = (y - HD.cy) / (HD.R * HD.sy);
    if (uy < 0) uy /= 1.12;
    const k = Math.max(0, -uy);
    const ux = x / (HD.R * HD.sx) / (1 - 0.34 * Math.pow(k, 1.4));
    return HD.cz + HD.R * HD.sz * Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy)) * (1 - 0.12 * k);
  }

  // ------------------------------------------------------------------ сборка модели
  const J = {};          // суставы
  let root, spinner, swordObj, pistolR, pistolL, shotgun, canObj, sayaHandle, wings = [], horns = [], eyes = [], coatPanels = [], hairSegs = [];
  let shotgunBack, pistolHolsterL, pistolHolsterR;

  // ------------------------------------------------------------------ бинты (после поражения)
  // лента вокруг головы по наклонному кольцу: y(t) = c + a·cos(t − phi), t — угол вокруг вертикали (0 — лицо)
  function headRibbon(c, a, phi, w, grow) {
    const N = 72, pos = [], idx = [];
    const ring = (t, y) => {
      const f = Math.sqrt(Math.max(0.04, 1 - Math.pow((y - 0.1) / 0.124, 2)));
      const ct = Math.cos(t);
      return [Math.sin(t) * (0.106 + grow) * f, y, 0.005 + ct * ((ct > 0 ? 0.113 : 0.114) + grow) * f];
    };
    for (let i = 0; i <= N; i++) {
      const t = i / N * Math.PI * 2, y = c + a * Math.cos(t - phi);
      pos.push(...ring(t, y - w / 2), ...ring(t, y + w / 2));
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  let bandages = [];
  function buildBandages() {
    const bm = M.bandage, bd = M.bandageDark;
    const add = (o) => { bandages.push(o); o.visible = false; return o; };
    // повязка через левый глаз: низ кольца — на глазу, верх — за правым ухом
    // наклонное кольцо: низ — под левым ухом, верх — над правым; лента наискось через лоб, правый глаз открыт
    const PHI = -Math.PI / 2 - 0.3;
    add(mesh(headRibbon(0.129, 0.053, PHI, 0.03, 0), bm, J.head));
    add(mesh(headRibbon(0.135, 0.05, PHI + 0.15, 0.017, 0.003), bd, J.head));
    // подушечка марли на глазу и пятнышко крови
    const ex = 0.033, ey = 0.099, ez = faceZ(ex, ey);
    const pad = add(mesh(new THREE.SphereGeometry(1, 12, 8), bm, J.head, ex, ey, ez + 0.009));
    pad.scale.set(0.02, 0.017, 0.006); pad.rotation.y = 0.32;
    [[0.005, -0.003, 0.0042, 0.0032], [0.0015, -0.006, 0.0026, 0.0022], [0.008, 0.0005, 0.002, 0.0018]].forEach(([dx, dy, sx, sy]) => {
      const sp = add(mesh(new THREE.SphereGeometry(1, 8, 6), M.blood, J.head, ex + dx, ey + dy, ez + 0.0148));
      sp.scale.set(sx, sy, 0.0012); sp.rotation.y = 0.32;
    });
    // узел и свисающие концы на затылке справа
    const kt = PHI, ky = 0.129 + 0.053;
    const kf = Math.sqrt(1 - Math.pow((ky - 0.1) / 0.124, 2));
    const knot = new THREE.Group();
    knot.position.set(Math.sin(kt) * 0.112 * kf, ky - 0.004, 0.005 + Math.cos(kt) * 0.12 * kf);
    knot.rotation.y = kt;
    J.head.add(knot); add(knot);
    mesh(new THREE.SphereGeometry(0.012, 8, 6), bm, knot).scale.set(1, 0.8, 0.7);
    [[-0.35, 0.075], [0.25, 0.06]].forEach(([rz, len]) => {
      const tg = new THREE.BoxGeometry(0.014, len, 0.003); tg.translate(0, -len / 2, 0);
      const tail = mesh(tg, bm, knot, 0, -0.004, 0.006);
      tail.rotation.set(0.45, 0, rz);
    });
    // крестик пластыря на правой скуле
    const cx = -0.047, cy = 0.066, cz = faceZ(cx, cy) + 0.0015;
    [0.7, -0.7].forEach((r) => {
      const pl = add(mesh(new THREE.BoxGeometry(0.026, 0.007, 0.002), M.plaster, J.head, cx, cy, cz));
      pl.rotation.set(0, -0.5, r);
    });
    // кисти: напульсник из бинта и косые витки по ладони, пальцы с лаком остаются открытыми
    ['L', 'R'].forEach((s) => {
      const hand = J['ha' + s];
      const wr = add(mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.034, 10), bm, hand, 0, 0.004, 0));
      wr.scale.z = 0.8;
      [[-0.012, 0.32], [-0.03, -0.3], [-0.047, 0.25]].forEach(([y, r], i) => {
        const w = add(mesh(new THREE.BoxGeometry(0.05, 0.013, 0.036), i === 1 ? bd : bm, hand, 0, y, 0));
        w.rotation.z = r;
      });
    });
  }
  H.setInjured = function (on) { bandages.forEach((o) => { o.visible = !!on; }); H.injured = !!on; };

  function buildModel(scene) {
    root = new THREE.Group();
    spinner = joint(root, 0, 0, 0);
    J.hips = joint(spinner, 0, 0.98, 0);
    // таз и ноги
    mesh(new THREE.BoxGeometry(0.3, 0.2, 0.2), M.pants, J.hips, 0, -0.02, 0);
    [['L', 1], ['R', -1]].forEach(([s, side]) => {
      const th = J['th' + s] = joint(J.hips, 0.095 * side, -0.06, 0);
      limb(0.45, 0.085, 0.062, M.pants, th);
      const kn = J['kn' + s] = joint(th, 0, -0.45, 0);
      limb(0.44, 0.06, 0.045, M.pants, kn);
      limb(0.2, 0.058, 0.052, M.boot, kn).position.y = -0.26;            // голенище
      const ft = J['ft' + s] = joint(kn, 0, -0.44, 0);
      const fg = new THREE.BoxGeometry(0.09, 0.07, 0.24); fg.translate(0, -0.03, 0.06);
      mesh(fg, M.boot, ft);
    });
    // корпус
    J.spine = joint(J.hips, 0, 0.08, 0);
    const torso = new THREE.CylinderGeometry(0.15, 0.13, 0.3, 8); torso.scale(1, 1, 0.7); torso.translate(0, 0.15, 0);
    mesh(torso, M.top, J.spine);
    // плащ на талии (распахнут спереди) и хлястик-пояс сзади — отделяет волосы от полов плаща
    const waistG = new THREE.CylinderGeometry(0.19, 0.165, 0.36, 16, 1, true, 0.55, Math.PI * 2 - 1.1); waistG.scale(1, 1, 0.72); waistG.translate(0, 0.12, 0);
    mesh(waistG, M.coat, J.spine);
    const beltG = new THREE.CylinderGeometry(0.172, 0.17, 0.045, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8); beltG.scale(1, 1, 0.74);
    mesh(beltG, M.lapel, J.spine, 0, 0.0, 0);
    J.chest = joint(J.spine, 0, 0.26, 0);
    // чёрный топ под плащом + мягкий силуэт груди
    const innerG = new THREE.CylinderGeometry(0.165, 0.14, 0.34, 12); innerG.scale(1, 1, 0.62); innerG.translate(0, 0.14, 0);
    mesh(innerG, M.top, J.chest);
    [-1, 1].forEach((s) => {
      const bg = new THREE.SphereGeometry(0.05, 10, 8); bg.scale(1, 0.9, 0.8);
      mesh(bg, M.top, J.chest, 0.052 * s, 0.13, 0.07);
    });
    // открытая шея и ключицы — V-вырез между лацканами
    const vs = new THREE.Shape();
    vs.moveTo(-0.05, 0.315); vs.lineTo(0.05, 0.315); vs.lineTo(0.008, 0.175); vs.lineTo(-0.008, 0.175); vs.lineTo(-0.05, 0.315);
    const vg = new THREE.ShapeGeometry(vs); vg.rotateX(-0.08);
    mesh(vg, M.skin, J.chest, 0, 0.012, 0.106);
    // плащ: распахнутый спереди, оверсайз
    const coatG = new THREE.CylinderGeometry(0.215, 0.17, 0.36, 16, 1, true, 0.5, Math.PI * 2 - 1.0); coatG.scale(1, 1, 0.66); coatG.translate(0, 0.14, 0);
    mesh(coatG, M.coat, J.chest);
    const coatFront = (x, y) => {
      const r = B.lerp(0.17, 0.215, B.clamp((y + 0.04) / 0.36, 0, 1));
      const ri = B.lerp(0.14, 0.165, B.clamp((y + 0.03) / 0.34, 0, 1));
      const zc = Math.abs(x) < r ? Math.sqrt(r * r - x * x) * 0.66 : 0;
      const zi = Math.abs(x) < ri ? Math.sqrt(ri * ri - x * x) * 0.62 : 0;
      return Math.max(zc, zi + 0.02);
    };
    [-1, 1].forEach((s) => {
      // широкие лацканы с вырезом-«ступенькой», лежат на груди
      const pts = [[0.035, 0.33], [0.1, 0.345], [0.142, 0.285], [0.118, 0.262], [0.155, 0.225], [0.112, 0.06], [0.072, 0.012]];
      const ls = new THREE.Shape();
      pts.forEach(([x, y], i) => (i ? ls.lineTo(x * s, y) : ls.moveTo(x * s, y)));
      const lg = new THREE.ShapeGeometry(ls);
      const lp = lg.attributes.position;
      for (let i = 0; i < lp.count; i++) lp.setZ(i, coatFront(lp.getX(i), lp.getY(i)) + 0.012);
      lg.computeVertexNormals();
      mesh(lg, M.lapel, J.chest);
      // подбитые плечи
      const sh = new THREE.SphereGeometry(0.085, 12, 8); sh.scale(1.35, 0.72, 1.05);
      mesh(sh, M.coat, J.chest, 0.2 * s, 0.28, -0.005);
    });
    // стоячий воротник сзади
    const collar = new THREE.CylinderGeometry(0.075, 0.105, 0.1, 14, 1, true, 1.0, Math.PI * 2 - 2.0); collar.scale(1, 1, 0.85);
    mesh(collar, M.coat, J.chest, 0, 0.35, -0.012);
    // шея и голова
    J.neck = joint(J.chest, 0, 0.33, 0);
    limb(0.1, 0.037, 0.043, M.skin, J.neck).position.y = 0.1;
    J.head = joint(J.neck, 0, 0.1, 0);
    mesh(headGeo(), M.skin, J.head);
    // лицо: тёмный «смоки» макияж, белки, радужка с бликом, стрелки, брови, нос, тёмные губы
    [-1, 1].forEach((s) => {
      const ex = 0.033 * s, ey = 0.098, ez = faceZ(ex, ey);
      const sm = mesh(new THREE.SphereGeometry(1, 10, 8), M.shadow, J.head, ex + 0.002 * s, ey + 0.003, ez - 0.004);
      sm.scale.set(0.021, 0.0125, 0.004); sm.rotation.y = 0.38 * s; sm.rotation.z = 0.12 * s;
      const sc = mesh(new THREE.SphereGeometry(1, 10, 8), M.sclera, J.head, ex, ey, ez - 0.004);
      sc.scale.set(0.0145, 0.0072, 0.005); sc.rotation.y = 0.38 * s; sc.rotation.z = 0.07 * s;
      const ir = mesh(new THREE.SphereGeometry(1, 10, 8), M.eye, J.head, ex - 0.002 * s, ey, ez + 0.0008);
      ir.scale.set(0.0066, 0.0068, 0.0025); ir.rotation.y = 0.3 * s;
      ir.userData.base = ir.scale.clone(); eyes.push(ir);
      mesh(new THREE.SphereGeometry(0.0016, 5, 4), M.glint, J.head, ex - 0.0005 * s, ey + 0.0025, ez + 0.0032);
      // верхнее веко со стрелкой
      const lash = mesh(new THREE.BoxGeometry(0.03, 0.0035, 0.004), M.lash, J.head, ex + 0.002 * s, ey + 0.0062, ez + 0.0005);
      lash.rotation.set(0, 0.38 * s, 0.1 * s);
      const wing = mesh(new THREE.BoxGeometry(0.01, 0.0028, 0.003), M.lash, J.head, ex + 0.018 * s, ey + 0.0085, faceZ(ex + 0.017 * s, ey) - 0.0005);
      wing.rotation.set(0, 0.6 * s, 0.35 * s);
      // бровь — ровная, чуть опущенная к виску
      const bx = 0.036 * s, by = 0.125;
      const br = mesh(new THREE.BoxGeometry(0.034, 0.0042, 0.006), M.brow, J.head, bx, by, faceZ(bx, by) + 0.0005);
      br.rotation.set(-0.15, 0.38 * s, 0.05 * s);
    });
    // нос
    const nz = faceZ(0, 0.08);
    const nb = mesh(new THREE.BoxGeometry(0.012, 0.04, 0.014), M.skin, J.head, 0, 0.078, nz + 0.0);
    nb.rotation.x = -0.32;
    const nt = mesh(new THREE.SphereGeometry(1, 8, 6), M.skin, J.head, 0, 0.06, faceZ(0, 0.06) + 0.012);
    nt.scale.set(0.012, 0.008, 0.009);
    // губы: полная верхняя «галочка» и нижняя губа
    const lz = faceZ(0, 0.04);
    [-1, 1].forEach((s) => {
      const ul = mesh(new THREE.SphereGeometry(1, 10, 8), M.lips, J.head, 0.008 * s, 0.0425, lz + 0.001);
      ul.scale.set(0.011, 0.0045, 0.006); ul.rotation.z = 0.18 * s;
    });
    const ll = mesh(new THREE.SphereGeometry(1, 10, 8), M.lips, J.head, 0, 0.034, faceZ(0, 0.034) + 0.0005);
    ll.scale.set(0.0165, 0.0058, 0.0065);
    mesh(new THREE.BoxGeometry(0.03, 0.0015, 0.004), M.lash, J.head, 0, 0.0385, lz + 0.004);
    // волосы: «шапка» с окном для лица и прямым пробором
    const CAP = { cy: 0.1, cz: 0.005, rx: 0.0975, ry: 0.115, rz: 0.105 };
    const capG = new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.72);
    {
      const p = capG.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
        // окно лица: такие вершины утапливаются внутрь головы — край волос получается плавным
        const inner = uz > 0.1 && Math.abs(ux) < 0.7 && uy < 0.62 - 1.1 * ux * ux;
        // пряди у висков ложатся чуть пышнее
        const puff = (1 + 0.05 * Math.max(0, 1 - Math.abs(uy - 0.1) * 2) * Math.abs(ux)) * (inner ? 0.85 : 1);
        p.setXYZ(i, ux * CAP.rx * puff, CAP.cy + uy * CAP.ry * (inner ? 0.85 : 1), CAP.cz + uz * CAP.rz * (uz < 0 ? 1.03 : 1) * (inner ? 0.85 : 1));
      }
      capG.computeVertexNormals();
    }
    mesh(capG, M.hair, J.head);
    // пробор — тонкая светлая линия по макушке
    const partPts = [];
    for (let i = 0; i <= 6; i++) { const t = B.lerp(0.95, -0.25, i / 6); partPts.push(new V(0, CAP.cy + Math.cos(t) * CAP.ry + 0.0015, CAP.cz + Math.sin(t) * CAP.rz + 0.0015)); }
    mesh(taperTube(partPts, 0.0028, 0.0018, 12, 4), M.skin, J.head);
    // тяжёлые пряди от пробора по обе стороны макушки
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 3; i++) {
        const t0 = 0.85 - i * 0.35, x0 = 0.008 * s;
        const pts = [];
        for (let j = 0; j <= 4; j++) {
          const u = j / 4, ang = B.lerp(0.05, 1.45, u);                       // от пробора вниз к виску/уху
          const yy = CAP.cy + Math.cos(ang) * CAP.ry + 0.004, r = Math.sin(ang), az = t0 * (1 - u * 0.3);
          pts.push(new V(x0 + s * r * CAP.rx * Math.cos(az) * 1.04, yy, CAP.cz + r * CAP.rz * Math.sin(az) * 1.04));
        }
        mesh(ribbon(pts, 0.016, 0.01, 0.005, 10, new V(s, 1, 0.3)), i === 1 ? M.hairHi : M.hair, J.head);
      }
    });
    // длинные волосы на спине: два звена для покачивания
    const hb1 = joint(J.head, 0, 0.17, -0.06);
    const sheet1 = hairSheet([
      { y: 0.19, R: 0.066, zc: 0.006, sz: 1 }, { y: 0.14, R: 0.106, zc: 0.0, sz: 0.97 }, { y: 0.06, R: 0.12, zc: -0.01, sz: 0.92 },
      { y: -0.03, R: 0.142, zc: -0.03, sz: 0.8 }, { y: -0.1, R: 0.166, zc: -0.045, sz: 0.72 }, { y: -0.2, R: 0.186, zc: -0.05, sz: 0.68 }
    ], 18, Math.PI * 0.4, 0, 3);
    sheet1.translate(0, -0.17, 0.06);
    mesh(sheet1, M.hair, hb1);
    const hb2 = joint(hb1, 0, -0.37, -0.07);                                   // в осях головы: (0, -0.2, -0.13)
    const sheet2 = hairSheet([
      { y: -0.17, R: 0.182, zc: -0.05, sz: 0.68 }, { y: -0.3, R: 0.19, zc: -0.05, sz: 0.66 },
      { y: -0.45, R: 0.19, zc: -0.045, sz: 0.66 }, { y: -0.6, R: 0.184, zc: -0.04, sz: 0.66 }
    ], 18, Math.PI * 0.4, 0.11, 7);
    sheet2.translate(0, 0.2, 0.13);
    mesh(sheet2, M.hair, hb2);
    // отдельные пряди поверх полотна — блики и объём
    for (let i = 0; i < 7; i++) {
      const f = (i / 6 * 2 - 1) * Math.PI * 0.34, len = 0.6 + (i % 3) * 0.05;
      const pt = (y, R, zc, sz) => new V(Math.sin(f) * (R + 0.007), y, zc - Math.cos(f) * (R + 0.007) * sz);
      const g1 = ribbon([pt(0.12, 0.108, 0.0, 0.97), pt(0.0, 0.135, -0.025, 0.82), pt(-0.12, 0.172, -0.047, 0.7), pt(-0.21, 0.188, -0.05, 0.68)], 0.018, 0.016, 0.004, 10, new V(Math.sin(f), 0, -Math.cos(f)));
      g1.translate(0, -0.17, 0.06);
      mesh(g1, i % 2 ? M.hairHi : M.hair, hb1);
      const g2 = ribbon([pt(-0.18, 0.184, -0.05, 0.68), pt(-0.32, 0.192, -0.05, 0.66), pt(-0.48, 0.192, -0.045, 0.66), pt(-0.2 - len, 0.186, -0.04, 0.66)], 0.017, 0.002, 0.004, 10, new V(Math.sin(f), 0, -Math.cos(f)));
      g2.translate(0, 0.2, 0.13);
      mesh(g2, i % 2 ? M.hairHi : M.hair, hb2);
    }
    hairSegs.push(hb1, hb2);
    // передние пряди: от пробора вдоль лица, через плечи на грудь
    [-1, 1].forEach((s) => {
      const fl = joint(J.head, 0.07 * s, 0.15, 0.05);
      for (let i = 0; i < 3; i++) {
        const P = (x, y, z) => new V(x * s - 0.07 * s, y - 0.15, z - 0.05);
        const pts = [P(0.05 + 0.012 * i, 0.185 - 0.01 * i, 0.07 - 0.02 * i), P(0.086 + 0.008 * i, 0.1, 0.058 - 0.012 * i), P(0.094 + 0.008 * i, 0.0, 0.05 - 0.008 * i),
          P(0.108 + 0.01 * i, -0.12, 0.1 - 0.01 * i), P(0.116 + 0.008 * i, -0.3, 0.148 - 0.008 * i), P(0.108 + 0.014 * i, -0.47 - 0.03 * (i % 2), 0.152 - 0.006 * i)];
        mesh(ribbon(pts, 0.024 - 0.003 * i, 0.003, 0.007, 16, new V(s * 0.45, 0, 1)), i === 1 ? M.hairHi : M.hair, fl);
      }
      hairSegs.push(fl);
    });
    // рога — как на портрете: толстое ребристое основание, наружу-вверх и внутрь полумесяцем, с бликом
    [-1, 1].forEach((s) => {
      const pts = [new V(0, -0.01, 0), new V(0.028 * s, 0.03, -0.004), new V(0.052 * s, 0.08, -0.014), new V(0.056 * s, 0.135, -0.022),
        new V(0.038 * s, 0.18, -0.018), new V(0.01 * s, 0.205, -0.006)];
      const hg = new THREE.Group();
      hg.position.set(0.058 * s, 0.17, 0.012);
      J.head.add(hg);
      mesh(hornGeo(pts, 0.026, 0.0025, 24, 8, 4), M.horn, hg);
      const hp = pts.map((v, i) => v.clone().add(new V(-0.006 * s, 0, 0.026 * B.lerp(1, 0.15, Math.pow(i / (pts.length - 1), 0.85)) * 0.72)));
      mesh(hornGeo(hp, 0.006, 0.0008, 20, 4, 0), M.hornHi, hg);
      horns.push(hg);
    });
    // руки в широких рукавах плаща
    [['L', 1], ['R', -1]].forEach(([s, side]) => {
      const sh = J['sh' + s] = joint(J.chest, 0.2 * side, 0.27, 0);
      limb(0.28, 0.064, 0.054, M.coat, sh, 9);
      const el = J['el' + s] = joint(sh, 0, -0.28, 0);
      limb(0.24, 0.053, 0.06, M.coat, el, 9);
      limb(0.025, 0.061, 0.061, M.lapel, el, 9).position.y = -0.225;        // отворот рукава
      const hand = J['ha' + s] = joint(el, 0, -0.26, 0);
      const hg = new THREE.BoxGeometry(0.044, 0.07, 0.03); hg.translate(0, -0.03, 0);
      mesh(hg, M.skin, hand);
      const fg = new THREE.BoxGeometry(0.04, 0.035, 0.026); fg.translate(0, -0.078, 0.006);
      mesh(fg, M.skin, hand).rotation.x = 0.25;
      const th = new THREE.BoxGeometry(0.014, 0.04, 0.014); th.translate(0, -0.02, 0);
      const tm = mesh(th, M.skin, hand, -0.02 * side, -0.012, 0.014); tm.rotation.set(0.4, 0, -0.3 * side);
      // красный лак
      mesh(new THREE.BoxGeometry(0.041, 0.006, 0.02), M.lips, hand, 0, -0.098, 0.004);
    });
    buildBandages();
    // полы плаща — 6 панелей, раскрываются от скорости, вращения и прыжков
    const nP = 6;
    for (let i = 0; i < nP; i++) {
      const a = (i + 0.5) / nP * Math.PI * 2;        // 0 — спереди
      if (Math.abs(Math.sin(a / 2)) < 0.3) continue;  // спереди плащ распахнут
      const pv = joint(J.hips, Math.sin(a) * 0.15, 0.06, Math.cos(a) * 0.11);
      pv.rotation.y = a + Math.PI;                    // локальный -Z смотрит наружу
      // длинные полы — почти до пола
      const g = new THREE.BoxGeometry(0.24, 1.0, 0.018); g.translate(0, -0.5, 0);
      const outer = mesh(g, M.coat, pv);
      const inner = mesh(g, M.lining, pv); inner.position.z = 0.012; inner.scale.set(0.92, 0.98, 0.5);
      const hem = new THREE.BoxGeometry(0.242, 0.03, 0.022); hem.translate(0, -0.985, 0);
      mesh(hem, M.lapel, pv);
      coatPanels.push({ pv, a, ang: 0, vel: 0, side: 0, sv: 0 });
    }
    // крылья демона (скрыты до «Балтики»)
    [-1, 1].forEach((s) => {
      const w = joint(J.chest, 0.08 * s, 0.24, -0.1);
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.35, 0.45); sh.lineTo(0.9, 0.62); sh.lineTo(1.25, 0.35);
      sh.quadraticCurveTo(1.0, 0.15, 1.05, -0.15); sh.quadraticCurveTo(0.8, -0.05, 0.72, -0.4);
      sh.quadraticCurveTo(0.5, -0.2, 0.38, -0.55); sh.quadraticCurveTo(0.25, -0.2, 0, 0);
      const g = new THREE.ShapeGeometry(sh, 6);
      if (s < 0) g.scale(-1, 1, 1);
      const wm = mesh(g, M.wing, w);
      wm.rotation.y = 0.5 * s;
      [[0.9, 0.62], [1.05, -0.15], [0.72, -0.4], [0.38, -0.55]].forEach(([x, y]) => {
        const len = Math.hypot(x, y);
        const vg = new THREE.CylinderGeometry(0.008, 0.02, len, 4); vg.translate(0, len / 2, 0);
        const v = mesh(vg, M.wingVein, wm);
        v.rotation.z = -Math.atan2(x * s, y);
      });
      w.scale.setScalar(0.001);
      w.visible = false;
      wings.push(w);
    });

    // ------------------------------------------------------------------ оружие
    // катана «Ледяное сердце»: начало координат — середина рукояти, клинок вдоль +Z, лезвие смотрит в -Y
    swordObj = new THREE.Group();
    const bl = new THREE.BoxGeometry(0.012, 0.034, 0.98, 1, 1, 10);
    const bp = bl.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const z = bp.getZ(i) + 0.49;                      // 0..0.98
      let y = bp.getY(i);
      if (z > 0.9) y *= (0.98 - z) / 0.08 * 0.8 + 0.2; // кончик
      bp.setXYZ(i, bp.getX(i) * (1 - z * 0.3), y + z * z * 0.045, z + 0.13);
    }
    bl.computeVertexNormals();
    mesh(bl, M.blade, swordObj);
    const edge = new THREE.BoxGeometry(0.004, 0.006, 0.9); edge.translate(0, 0, 0.58);
    const ep = edge.attributes.position;
    for (let i = 0; i < ep.count; i++) { const z = ep.getZ(i) - 0.13; ep.setY(i, ep.getY(i) - 0.016 + z * z * 0.045); }
    mesh(edge, M.bladeEdge, swordObj);
    const tsuba = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 10); tsuba.rotateX(Math.PI / 2); tsuba.translate(0, 0, 0.12);
    mesh(tsuba, M.guard, swordObj);
    const gripG = new THREE.CylinderGeometry(0.017, 0.016, 0.24, 7); gripG.rotateX(Math.PI / 2); gripG.translate(0, 0, 0.0);
    mesh(gripG, M.grip, swordObj);
    root.add(swordObj);
    // ножны на левом бедре по-самурайски: устье спереди у бедра, конец (кодзири) уходит назад-вниз,
    // рукоять торчит вперёд-вверх, когда катана убрана
    const saya = new THREE.CylinderGeometry(0.02, 0.018, 0.95, 7); saya.translate(0, -0.47, 0);
    const sy = mesh(saya, M.saya, J.hips, 0.17, 0.02, 0.1);
    sy.rotation.set(1.15, 0, 0.12);
    sayaHandle = new THREE.Group();
    const sg = new THREE.CylinderGeometry(0.017, 0.016, 0.24, 7); sg.translate(0, 0.12, 0);
    mesh(sg, M.grip, sayaHandle);
    const st = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 10); mesh(st, M.guard, sayaHandle);
    sayaHandle.position.set(0, 0.0, 0); sayaHandle.rotation.x = 0;
    sy.add(sayaHandle);
    sayaHandle.visible = false;

    // пистолеты: «Кристина» — серебро, «Алиса» — воронёная сталь. Начало — рукоять, ствол вдоль +Z
    function pistol(bodyMat) {
      const g = new THREE.Group();
      const sl = new THREE.BoxGeometry(0.036, 0.05, 0.24); sl.translate(0, 0.05, 0.08); mesh(sl, bodyMat, g);
      const gr = new THREE.BoxGeometry(0.032, 0.11, 0.045); gr.rotateX(0.25); gr.translate(0, -0.01, -0.01); mesh(gr, M.gunBlack, g);
      const st = new THREE.BoxGeometry(0.038, 0.01, 0.18); st.translate(0, 0.072, 0.09); mesh(st, M.gunRed, g);
      return g;
    }
    pistolR = pistol(M.silver); pistolL = pistol(M.gunBlack);
    root.add(pistolR); root.add(pistolL);
    pistolHolsterR = pistol(M.silver); pistolHolsterL = pistol(M.gunBlack);
    J.thR.add(pistolHolsterR); J.thL.add(pistolHolsterL);
    pistolHolsterR.position.set(-0.08, -0.12, 0); pistolHolsterR.rotation.set(Math.PI / 2 + 0.1, 0, 0);
    pistolHolsterL.position.set(0.08, -0.12, 0); pistolHolsterL.rotation.set(Math.PI / 2 + 0.1, 0, 0);
    // дробовик «Дукалис»
    function shotgunModel() {
      const g = new THREE.Group();
      const br = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8); br.rotateX(Math.PI / 2); br.translate(0, 0.045, 0.32); mesh(br, M.steel, g);
      const br2 = new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8); br2.rotateX(Math.PI / 2); br2.translate(0, 0.005, 0.28); mesh(br2, M.steel, g);
      const rc = new THREE.BoxGeometry(0.05, 0.08, 0.2); rc.translate(0, 0.03, 0.02); mesh(rc, M.gunBlack, g);
      const pump = new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8); pump.rotateX(Math.PI / 2); pump.translate(0, 0.0, 0.36); mesh(pump, M.wood, g);
      const stock = new THREE.BoxGeometry(0.045, 0.09, 0.3); stock.rotateX(-0.2); stock.translate(0, -0.03, -0.2); mesh(stock, M.wood, g);
      const gr = new THREE.BoxGeometry(0.03, 0.1, 0.04); gr.rotateX(0.3); gr.translate(0, -0.04, -0.02); mesh(gr, M.gunBlack, g);
      return g;
    }
    shotgun = shotgunModel(); root.add(shotgun);
    shotgunBack = shotgunModel(); J.chest.add(shotgunBack);
    // за спиной по диагонали: ствол над левым плечом, приклад у правого бедра, верх ружья смотрит от спины
    // (раньше ствол был направлен вперёд и «протыкал» героиню насквозь)
    {
      const d = new V(0.5, 1, 0).normalize(), gy = new V(0, 0, -1), gx = new V().crossVectors(gy, d);
      shotgunBack.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gx, gy, d));
      shotgunBack.position.set(0.0, -0.02, -0.235);
    }
    // банка «Балтики 9»
    const lbl = document.createElement('canvas'); lbl.width = 128; lbl.height = 64;
    const c = lbl.getContext('2d');
    c.fillStyle = '#1a2c58'; c.fillRect(0, 0, 128, 64);
    c.fillStyle = '#c9a227'; c.fillRect(0, 6, 128, 4); c.fillRect(0, 54, 128, 4);
    c.fillStyle = '#f4d03f'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText('9', 32, 46); c.fillText('9', 96, 46);
    c.fillStyle = '#fff'; c.font = 'bold 9px Arial'; c.fillText('БАЛТИКА', 64, 22);
    const can = new THREE.CylinderGeometry(0.033, 0.033, 0.122, 12);
    canObj = new THREE.Mesh(can, [new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lbl) }), M.silver, M.silver]);
    root.add(canObj); canObj.visible = false;

    // тень
    H.shadow = B.fx.shadow(0.55);
    scene.add(H.shadow);
    scene.add(root);
    H.root = root;
  }

  // ------------------------------------------------------------------ IK руки
  const L1 = 0.28, L2 = 0.26;
  const DOWN = new V(0, -1, 0);
  function solveArm(s, target, pole, handQ) {
    const sh = J['sh' + s], el = J['el' + s], ha = J['ha' + s];
    const S = sh.getWorldPosition(_v1);
    _v2.subVectors(target, S);
    let d = _v2.length();
    const dir = _v2.normalize();
    d = B.clamp(d, 0.08, L1 + L2 - 0.002);
    const cosA = B.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const a = Math.acos(cosA);
    _v3.subVectors(pole, S);
    _v3.addScaledVector(dir, -_v3.dot(dir));
    if (_v3.lengthSq() < 1e-6) _v3.set(0, -1, 0);
    _v3.normalize();
    // направление плеча
    _v4.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(_v3, Math.sin(a)).normalize();
    // локоть и направление предплечья
    _v5.copy(S).addScaledVector(_v4, L1);
    _v6.copy(S).addScaledVector(dir, d).sub(_v5).normalize();
    // плечо: мировой поворот → локальный относительно груди
    _q1.setFromUnitVectors(DOWN, _v4);
    sh.parent.getWorldQuaternion(_q2).invert();
    sh.quaternion.copy(_q2).multiply(_q1);
    // предплечье
    _q3.setFromUnitVectors(DOWN, _v6);
    el.quaternion.copy(_q1).invert().multiply(_q3);
    // кисть
    if (handQ) ha.quaternion.copy(_q3).invert().multiply(handQ);
    else ha.quaternion.identity();
    // реальное положение кисти (если цель недостижима — оружие ставим сюда)
    return _v5.addScaledVector(_v6, L2);
  }

  // ------------------------------------------------------------------ дуги ударов
  function arc(s, m, e) {
    s = new V().fromArray(s).normalize(); m = new V().fromArray(m).normalize(); e = new V().fromArray(e).normalize();
    const n = new V().crossVectors(s, m).normalize();
    const ep = e.clone().addScaledVector(n, -e.dot(n)).normalize();
    let ang = Math.atan2(new V().crossVectors(s, ep).dot(n), s.dot(ep));
    const am = s.angleTo(m);
    while (ang < am) ang += Math.PI * 2;
    return { s, n, a1: ang };
  }
  // dur — длительность, w — конец замаха, h — конец активной фазы, c — с какого момента можно продолжить комбо
  const ATK = {
    k1: { arc: arc([-1, 0.25, -0.35], [0, 0.05, 1], [1, -0.25, -0.15]), c: [0.02, 1.2, 0.2], rg: 0.42, dur: 0.48, w: 0.09, h: 0.2, cw: 0.24, dmg: 14, kb: 3, lunge: 2.2, pitch: 1.0, next: 'k2', stance: 1, tw: 0.5 },
    k2: { arc: arc([0.9, -0.45, -0.1], [0, 0.15, 1], [-0.8, 0.75, -0.2]), c: [0.0, 1.2, 0.2], rg: 0.42, dur: 0.5, w: 0.08, h: 0.2, cw: 0.24, dmg: 15, kb: 3, lunge: 2.0, pitch: 1.12, next: 'k3', stance: 2, tw: 0.5 },
    k3: { arc: arc([-1, 0.05, 0.35], [0, 0.05, 1], [1, 0.05, 0.3]), spin: true, c: [0, 1.15, 0], rg: 0.5, dur: 0.62, w: 0.08, h: 0.36, cw: 0.38, dmg: 13, kb: 5, lunge: 1.0, pitch: 0.9, next: 'k4', multi: 2, stance: 1, tw: 0 },
    k4: { arc: arc([0, 1, -0.7], [0, 0.35, 1], [0, -0.85, 0.55]), c: [0, 1.3, 0.22], rg: 0.46, dur: 0.85, w: 0.2, h: 0.32, cw: 0.62, dmg: 30, kb: 11, lunge: 3.2, hop: 4, pitch: 0.75, heavy: true, finisher: true, stance: 3, tw: 0 },
    launch: { arc: arc([0.05, -0.9, 0.55], [0, 0.25, 1], [-0.05, 1, -0.25]), c: [-0.05, 1.15, 0.2], rg: 0.42, dur: 0.6, w: 0.13, h: 0.28, cw: 0.32, dmg: 16, kb: 1, launch: 12.5, lunge: 0.8, pitch: 0.85, heavy: true, stance: 3, tw: 0 },
    stinger: { thrust: true, c: [-0.08, 1.2, 0.1], rg: 0.3, dur: 0.62, w: 0.1, h: 0.42, cw: 0.5, dmg: 24, kb: 9, lunge: 9.5, pitch: 0.7, heavy: true, stance: 4, tw: 0 },
    a1: { arc: arc([-1, 0.35, 0], [0, 0, 1], [1, -0.35, 0]), c: [0, 1.15, 0.15], rg: 0.42, dur: 0.38, w: 0.06, h: 0.17, cw: 0.2, dmg: 12, kb: 1.5, air: true, pitch: 1.05, next: 'a2', stance: 5, tw: 0.6 },
    a2: { arc: arc([1, -0.3, 0], [0, 0, 1], [-1, 0.4, 0]), c: [0, 1.15, 0.15], rg: 0.42, dur: 0.38, w: 0.06, h: 0.17, cw: 0.2, dmg: 12, kb: 1.5, air: true, pitch: 1.15, next: 'a3', stance: 5, tw: 0.6 },
    a3: { arc: arc([0, 1, -0.3], [0, 0.2, 1], [0, -1, 0.4]), c: [0, 1.25, 0.2], rg: 0.45, dur: 0.5, w: 0.1, h: 0.24, cw: 0.4, dmg: 18, kb: 6, slam: -9, air: true, pitch: 0.8, heavy: true, stance: 5, tw: 0 },
    helm: { arc: arc([0, 1, -0.5], [0, 0.2, 1], [0, -0.9, 0.45]), c: [0, 1.3, 0.2], rg: 0.45, dur: 2.0, w: 0.16, h: 2.0, cw: 2.0, dmg: 26, kb: 4, air: true, plunge: true, pitch: 0.65, heavy: true, stance: 5, tw: 0 }
  };
  // вращение — полный оборот: корпус и клинок делают 360° и заканчивают лицом к врагу
  // (раньше дуга была ~146°, и следующий удар — финишер — начинался с развёрнутым назад корпусом)
  ATK.k3.arc.a1 = Math.PI * 2;
  H.ATK = ATK;

  // мировая трансформация клинка для фазы θ атаки (в пространстве корня героини)
  const _swP = new V(), _swQ = new Q(), _swD = new V();
  function arcLocal(atk, theta, outP, outQ, thrustK) {
    const c = atk.c;
    if (atk.thrust) {
      _swD.set(-0.04, 0.02, 1).normalize();
      outP.set(c[0], c[1], c[2] + B.lerp(-0.25, 0.32, thrustK)).addScaledVector(_swD, 0.05);
      _z.copy(_swD); _y.set(0, 1, 0); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x);
    } else {
      _q1.setFromAxisAngle(atk.arc.n, theta);
      _swD.copy(atk.arc.s).applyQuaternion(_q1);
      outP.set(c[0], c[1], c[2]).addScaledVector(_swD, atk.rg);
      _z.copy(_swD);
      _v1.crossVectors(atk.arc.n, _swD);          // направление движения → лезвие (−Y)
      _y.copy(_v1).negate().normalize();
      _x.crossVectors(_y, _z).normalize();
      _y.crossVectors(_z, _x);
    }
    _m1.makeBasis(_x, _y, _z);
    outQ.setFromRotationMatrix(_m1);
  }

  // ------------------------------------------------------------------ состояние
  H.pos = new V(); H.vel = new V();
  H.yaw = 0;
  const S = {
    state: 'move', t: 0, atk: null, atkName: '', theta: 0, prevTheta: 0, hitSet: new Set(), hits: 0, buffered: null, bufT: 0,
    grounded: true, jumps: 0, airDash: 0, dashDir: new V(), dashCd: 0, invuln: 0, hurtInv: 0, phase: 0, speedK: 0,
    weapon: 0, fireCd: 0, gunHand: 0, recoil: 0, shotSpin: 0, rainT: 0, hover: 0,
    demon: 0, demonK: 0, cans: 2, drinkT: 0, healed: false, swordW: 0, visYaw: 0, plungeLand: false, lastDash: -9, dead: false, deathT: 0,
    spcHeld: false, launchJump: false, charge: 0,
    ammo: 24, reload: 0, lastShot: 0
  };
  // обойма пистолетов: 12 патронов на ствол, потом перезарядка
  const MAG = 24, RELOAD_T = 1.15, RELOAD_T_DEMON = 0.75;
  H.S = S;
  H.maxHp = 100; H.hp = 100;

  const swordP = new V(), swordQ = new Q(), idleP = new V(), idleQ = new Q(), arcP = new V(), arcQ = new Q();
  const handTarget = new V(), poleV = new V(), lhTarget = new V(), lhPole = new V();
  const tipW = new V(), baseW = new V(), gripW = new V(), prevTip = new V(), prevBase = new V();
  const fwd = new V(), right = new V(), moveDir = new V();

  H.init = function (scene) { buildModel(scene); H.reset(); };
  H.reset = function () {
    H.pos.set(0, 0, 8); H.vel.set(0, 0, 0); H.yaw = Math.PI;
    H.hp = H.maxHp;
    S.state = 'move'; S.t = 0; S.atk = null; S.cans = 2; S.demon = 0; S.demonK = 0; S.weapon = 0; S.dead = false;
    S.invuln = 0; S.hurtInv = 0; S.jumps = 0; S.grounded = true; S.swordW = 0; S.visYaw = 0;
    S.ammo = MAG; S.reload = 0; S.reloadDur = RELOAD_T; S.lastShot = 0;
    setDemonLook(0);
    root.rotation.set(0, 0, 0); spinner.rotation.set(0, 0, 0); root.position.y = 0;
    applyWeaponVisibility();
  };
  H.center = new V();
  H.isInvuln = () => S.invuln > 0 || S.hurtInv > 0 || S.state === 'drink' || S.dead;
  H.alive = () => !S.dead;

  // ------------------------------------------------------------------ оружие
  function applyWeaponVisibility() {
    swordObj.visible = S.weapon === 0;
    sayaHandle.visible = S.weapon !== 0;
    pistolR.visible = pistolL.visible = S.weapon === 1;
    pistolHolsterL.visible = pistolHolsterR.visible = S.weapon !== 1;
    shotgun.visible = S.weapon === 2;
    shotgunBack.visible = S.weapon !== 2;
  }
  H.setWeapon = function (w) {
    if (w === S.weapon || S.dead) return;
    if (S.state === 'attack' || S.state === 'drink' || S.state === 'rain') return;
    S.weapon = w;
    applyWeaponVisibility();
    S.shotSpin = 1;             // эффектный разворот оружия при смене
    B.audio.whoosh();
    if (B.game) B.game.onWeapon(w);
  };

  function startReload() {
    if (S.reload > 0 || S.ammo >= MAG) return;
    S.reloadDur = S.demon > 0 ? RELOAD_T_DEMON : RELOAD_T;
    S.reload = S.reloadDur;
    B.audio.reload(false);
    // пустые магазины выпадают из рукоятей
    if (S.weapon === 1) {
      for (const g of [pistolR, pistolL]) {
        _v1.set(0, -0.06, 0).applyMatrix4(g.matrixWorld);
        B.fx.embers(_v1, 3, 0.25, [0.6, 0.55, 0.5], 0.4);
      }
    }
  }
  function updateReload(dt) {
    if (S.reload <= 0) return;
    const half = S.reloadDur * 0.48;
    if (S.reload > half && S.reload - dt <= half) B.audio.reload(false);   // магазины вставлены
    S.reload -= dt;
    if (S.reload <= 0) {
      S.reload = 0; S.ammo = MAG;
      B.audio.reload(true);
      if (S.weapon === 1) S.shotSpin = 1;     // щелчок затвора и прокрут пистолетов
    }
  }

  // ------------------------------------------------------------------ демон
  function setDemonLook(k) {
    S.demonK = k;
    M.skin.color.setRGB(B.lerp(0.95, 0.08, k), B.lerp(0.84, 0.03, k), B.lerp(0.8, 0.04, k));
    M.eye.color.setRGB(B.lerp(0.1, 1, k), B.lerp(0.02, 0.05, k), B.lerp(0.02, 0.03, k));
    M.sclera.color.setRGB(B.lerp(0.9, 0.05, k), B.lerp(0.85, 0.0, k), B.lerp(0.83, 0.0, k));
    M.coat.emissive.setRGB(0.25 * k, 0, 0.01 * k);
    M.hair.color.setRGB(B.lerp(0.05, 0.02, k), B.lerp(0.024, 0.0, k), B.lerp(0.027, 0.0, k));
    M.blade.color.setRGB(B.lerp(0.87, 1.0, k), B.lerp(0.94, 0.25, k), B.lerp(1.0, 0.25, k));
    const hs = 1 + k * 1.6;
    horns.forEach((h) => h.scale.setScalar(hs));
    eyes.forEach((e) => { const b = e.userData.base; e.scale.set(b.x * (1 + k * 0.5), b.y * (1 + k * 0.3), b.z); });
    wings.forEach((w) => { w.visible = k > 0.02; w.scale.setScalar(Math.max(0.001, k)); });
    B.fx.trail.setColors(k > 0.5 ? 0x3a0004 : 0x9a0a10, k > 0.5 ? 0xff2a1a : 0xeaf6ff);
  }
  H.isDemon = () => S.demon > 0;
  function startDrink() {
    if (S.cans <= 0 || S.state === 'drink' || S.dead) return false;
    S.cans--;
    S.state = 'drink'; S.t = 0; S.atk = null; S.healed = false;
    B.audio.can();
    if (B.game) B.game.onBeer(S.cans);
    return true;
  }

  // ------------------------------------------------------------------ урон по героине
  H.damage = function (amount, from, opts) {
    if (S.dead || H.isInvuln()) {
      // идеальное уклонение: удар пришёлся в самое начало рывка
      if (S.state === 'dash' && S.t < 0.22 && B.game && !S.perfect) { S.perfect = true; B.game.perfectDodge(); }
      return false;
    }
    const demon = S.demon > 0;
    H.hp -= amount * (demon ? 0.5 : 1);
    S.hurtInv = 0.6;
    if (B.game) B.game.onHeroHit(amount);
    _v1.subVectors(H.pos, from); _v1.y = 0;
    if (_v1.lengthSq() < 1e-4) _v1.set(Math.sin(H.yaw), 0, Math.cos(H.yaw)).negate();
    _v1.normalize();
    B.fx.ink(_v2.copy(H.pos).setY(1.2), _v1, 14, 4, true);
    B.fx.sparks(_v2, _v1, 10, 5, [1, 0.1, 0.05]);
    B.audio.hit(true);
    if (H.hp <= 0) {
      H.hp = 0; S.dead = true; S.state = 'dead'; S.t = 0; S.atk = null;
      H.vel.copy(_v1).multiplyScalar(6); H.vel.y = 5; S.grounded = false;
      if (B.game) B.game.onHeroDeath();
      return true;
    }
    if (!demon || (opts && opts.heavy)) {
      S.state = 'hurt'; S.t = 0; S.atk = null;
      H.vel.x = _v1.x * (opts && opts.heavy ? 9 : 5); H.vel.z = _v1.z * (opts && opts.heavy ? 9 : 5);
      if (opts && opts.heavy) H.vel.y = 4;
    }
    return true;
  };

  // ------------------------------------------------------------------ выбор цели для ударов/выстрелов
  function findTarget(range, coneCos, dirX, dirZ) {
    const g = B.game;
    if (!g) return null;
    if (g.lockTarget && g.lockTarget.alive) return g.lockTarget;
    let best = null, bestScore = 1e9;
    const list = g.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      const dx = e.pos.x - H.pos.x, dz = e.pos.z - H.pos.z, d = Math.hypot(dx, dz);
      if (d > range || d < 1e-3) continue;
      const c = (dx * dirX + dz * dirZ) / d;
      if (c < coneCos) continue;
      const sc = d * (1.6 - c);
      if (sc < bestScore) { bestScore = sc; best = e; }
    }
    return best;
  }
  H.findTarget = findTarget;

  // ------------------------------------------------------------------ атаки
  function startAttack(name) {
    const atk = ATK[name];
    S.state = 'attack'; S.atk = atk; S.atkName = name; S.t = 0; S.hitSet.clear(); S.hits = 0; S.multiHit = 0;
    S.theta = 0; S.prevTheta = 0; S.trailOn = false; S.plungeLand = false; S.launchJump = false;
    // остаточный поворот корпуса от прошлого удара приводим к (-π, π] — дальше он плавно гасится
    S.visYaw = B.angDiff(0, S.visYaw);
    // разворот к цели (мягкое наведение)
    const ix = moveDir.lengthSq() > 0.01 ? moveDir.x : Math.sin(H.yaw), iz = moveDir.lengthSq() > 0.01 ? moveDir.z : Math.cos(H.yaw);
    const tgt = findTarget(atk.thrust ? 14 : 7, 0.2, ix, iz);
    S.atkTarget = tgt;
    if (tgt) S.faceYaw = Math.atan2(tgt.pos.x - H.pos.x, tgt.pos.z - H.pos.z);
    else S.faceYaw = Math.atan2(ix, iz);
    if (atk.air) { H.vel.y = Math.max(H.vel.y, atk.plunge ? 6 : 2.2); }
    if (atk.hop) H.vel.y = atk.hop;
    if (name === 'launch') S.launchJump = true;
    // снимок текущего положения клинка — от него плавно уходим в замах
    S.fromP = (S.fromP || new V()).copy(swordP); S.fromQ = (S.fromQ || new Q()).copy(swordQ);
  }

  function updateAttack(dt, input) {
    const atk = S.atk;
    S.t += dt;
    const t = S.t;
    if (!atk) { S.state = 'move'; return; }
    // поворот к цели в замахе
    if (t < atk.w + 0.05) H.yaw = B.dampAngle(H.yaw, S.faceYaw, 26, dt);
    // фаза дуги
    let k;
    if (t < atk.w) k = -0.08 * B.smooth(t / atk.w);                     // небольшой обратный замах
    else if (t < atk.h) k = B.easeOut((t - atk.w) / (atk.h - atk.w));
    else k = 1 + 0.04 * Math.sin(Math.min(1, (t - atk.h) * 6) * Math.PI);
    S.prevTheta = S.theta;
    S.k = k;
    if (atk.plunge) {
      if (t < atk.w) k = 0; else k = Math.min(1, (t - atk.w) / 0.08) * 0.75;
      S.prevTheta = S.theta;
    }
    S.theta = atk.thrust ? 0 : atk.arc.a1 * B.clamp(k, -0.1, 1.05);
    if (atk.spin) S.visYaw = S.theta;               // при вращении тело крутится вместе с клинком
    else if (S.visYaw !== 0) {                      // обычный удар: корпус быстро доворачивается вперёд, к клинку
      S.visYaw = B.damp(S.visYaw, 0, 30, dt);
      if (Math.abs(S.visYaw) < 1e-3) S.visYaw = 0;
    }

    // движение тела
    const f = _v1.set(Math.sin(H.yaw), 0, Math.cos(H.yaw));
    const active = t >= atk.w && t < atk.h;
    if (atk.lunge && t >= atk.w * 0.6 && t < atk.h) {
      let sp = atk.lunge / (atk.h - atk.w * 0.6);
      // не пролетать сквозь цель
      if (S.atkTarget && S.atkTarget.alive && !atk.thrust) {
        const d = Math.hypot(S.atkTarget.pos.x - H.pos.x, S.atkTarget.pos.z - H.pos.z) - S.atkTarget.radius - 0.9;
        if (d < 0.2) sp = 0;
      }
      if (atk.thrust && S.atkTarget && S.atkTarget.alive) {
        const d = Math.hypot(S.atkTarget.pos.x - H.pos.x, S.atkTarget.pos.z - H.pos.z) - S.atkTarget.radius - 0.6;
        if (d < 0.1 && S.hits > 0) sp = 0;
      }
      H.vel.x = f.x * sp; H.vel.z = f.z * sp;
      if (atk.thrust) { B.fx.ink(_v2.copy(H.pos).setY(1.0 + Math.random() * 0.6), f, 2, -3); }
    } else {
      H.vel.x *= Math.max(0, 1 - 12 * dt); H.vel.z *= Math.max(0, 1 - 12 * dt);
    }
    if (atk.air && !atk.plunge) {
      // зависание в воздухе во время воздушных ударов
      if (H.vel.y < 0) H.vel.y = Math.max(H.vel.y, -1.5);
    }
    if (atk.plunge && t >= atk.w) {
      H.vel.y = -32; H.vel.x = f.x * 3; H.vel.z = f.z * 3;
      if (S.grounded && !S.plungeLand) {
        S.plungeLand = true;
        B.game.areaHit(H.pos, 4.2, atk.dmg * (S.demon > 0 ? 1.7 : 1), 8, 6, true);
        B.fx.ring(H.pos, 0.5, 6, 0.5, 0xff3a2a); B.fx.ring(H.pos, 0.3, 4, 0.35, 0xffffff);
        B.fx.ink(_v2.copy(H.pos).setY(0.3), null, 40, 8, true);
        B.fx.decal(H.pos, 4.5, 0x150002);
        B.audio.boom(true); B.game.shake(0.8); B.game.hitstop(0.09);
        S.t = atk.dur - 0.32;            // переходим к восстановлению
      }
    }

    // звук и начало шлейфа
    if (t >= atk.w && !S.sfxDone) { S.sfxDone = true; B.audio.slash(atk.pitch * (S.demon > 0 ? 0.85 : 1), atk.heavy); }
    if (t < atk.w) S.sfxDone = false;
    // многократные попадания (вращение)
    if (atk.multi && active) {
      const seg = Math.floor((t - atk.w) / ((atk.h - atk.w) / atk.multi));
      if (seg !== S.multiHit) { S.multiHit = seg; S.hitSet.clear(); }
    }
    // финишер: полумесяц и волна
    if ((atk.finisher || (S.demon > 0 && (S.atkName === 'k1' || S.atkName === 'k2' || S.atkName === 'launch' || S.atkName === 'a3'))) && t >= atk.h - 0.02 && !S.wave) {
      S.wave = true;
      const p = _v2.copy(H.pos).addScaledVector(f, 1.2); p.y = atk.finisher ? 0.6 : 1.1;
      const c = B.fx.crescent(p, f, atk.finisher ? 22 : 18, atk.dmg * (S.demon > 0 ? 1.2 : 0.7), atk.finisher ? 1.6 : 1.1, atk.finisher ? 0 : (S.atkName === 'k2' ? -0.6 : 0.5));
      if (atk.finisher) {
        B.fx.ring(H.pos, 0.6, 5.5, 0.45, 0xff2020);
        B.fx.decal(_v3.copy(H.pos).addScaledVector(f, 1.6), 3, 0x1a0002);
        B.game.shake(0.55);
      }
    }
    if (t < atk.h - 0.02) S.wave = false;
    // «Восход»: удержание ПКМ — героиня взлетает вслед за врагами
    if (S.atkName === 'launch' && t >= atk.h && S.launchJump) {
      S.launchJump = false;
      if (input.held.spc || input.held.jmp) { H.vel.y = 12; S.grounded = false; S.jumps = 1; B.fx.ring(H.pos, 0.3, 2.5, 0.3, 0xffffff); }
    }

    // продолжение комбо
    if (t >= atk.cw && S.buffered && !atk.plunge) {
      const b = S.buffered; S.buffered = null;
      if (b === 'atk' && S.weapon === 0) {
        const nx = !S.grounded ? (S.atkName.startsWith('a') && atk.next ? atk.next : (S.atkName.startsWith('a') ? null : 'a1')) : (atk.next && !atk.air ? atk.next : 'k1');
        if (nx) { startAttack(nx); return; }
      } else if (b === 'spc' && S.weapon === 0) { startSpecial(input); return; }
      else if (b === 'dsh') { startDash(input); return; }
      else if (b === 'jmp' && S.grounded) { S.state = 'move'; jump(); return; }
    }
    if (t >= atk.dur) { S.state = 'move'; S.atk = null; S.visYaw = 0; }
  }

  function startSpecial(input) {
    if (S.weapon === 0) {
      if (!S.grounded) { startAttack('helm'); return; }
      const fwdIn = input.my > 0.5 || (B.game.lockTarget && Math.hypot(input.mx, input.my) > 0.5 && input.my > 0.3);
      startAttack(fwdIn ? 'stinger' : 'launch');
    } else if (S.weapon === 1) {
      S.state = 'rain'; S.t = 0; S.rainNext = 0;
      if (!S.grounded) H.vel.y = 3;
      B.audio.whoosh(true);
    } else {
      S.state = 'charge'; S.t = 0;
    }
  }

  // ------------------------------------------------------------------ стрельба
  const muzzle = new V(), aimP = new V();
  function fireBullet(fromHand, target, dmg, spread) {
    const m = fromHand === 0 ? pistolR : pistolL;
    muzzle.set(0, 0.05, 0.22).applyMatrix4(m.matrixWorld);
    if (target) aimP.copy(target.center); else aimP.set(Math.sin(H.yaw), 0, Math.cos(H.yaw)).multiplyScalar(25).add(H.pos).setY(1.2);
    if (spread) aimP.x += B.rand(-spread, spread), aimP.y += B.rand(-spread * 0.4, spread * 0.4), aimP.z += B.rand(-spread, spread);
    B.fx.tracer(muzzle, aimP, 1, 0.75, 0.4);
    B.fx.muzzle(muzzle, 0.35);
    B.audio.gun(false);
    if (target) B.game.gunHit(target, dmg, aimP);
  }
  function fireShotgun(big) {
    muzzle.set(0, 0.045, 0.66).applyMatrix4(shotgun.matrixWorld);
    const f = _v1.set(Math.sin(H.yaw), 0, Math.cos(H.yaw));
    B.fx.muzzle(muzzle, big ? 2.2 : 1.3);
    B.audio.gun(true);
    if (big) B.audio.boom(false);
    for (let i = 0; i < (big ? 14 : 9); i++) {
      const a = B.rand(-1, 1) * (big ? 0.55 : 0.28);
      _v2.set(Math.sin(H.yaw + a), B.rand(-0.06, 0.08), Math.cos(H.yaw + a)).multiplyScalar(big ? 7 : 11).add(muzzle);
      B.fx.tracer(muzzle, _v2, 1, 0.6, 0.25);
    }
    B.fx.sparks(muzzle, f, big ? 30 : 16, big ? 12 : 9, [1, 0.6, 0.2]);
    B.game.coneHit(H.pos, f, big ? 7 : 10.5, big ? 0.5 : 0.82, big ? 52 : 32, big ? 16 : 11, big ? 9 : 2.5);
    B.game.shake(big ? 0.6 : 0.3);
    S.recoil = big ? 1.4 : 1;
    S.shotSpin = 1;
    // отдача толкает назад
    H.vel.x -= f.x * (big ? 9 : 3); H.vel.z -= f.z * (big ? 9 : 3);
  }

  // ------------------------------------------------------------------ передвижение
  function jump() {
    if (S.grounded) {
      H.vel.y = 10.5; S.grounded = false; S.jumps = 1;
      B.audio.whoosh(true);
      B.fx.ink(_v2.copy(H.pos).setY(0.1), null, 8, 2);
    } else if (S.jumps < 2) {
      H.vel.y = 9.5; S.jumps = 2; S.flip = 0.45;
      B.fx.ring(H.pos, 0.2, 1.8, 0.3, 0xffffff, H.pos.y);
      B.audio.whoosh();
    }
  }
  function startDash(input) {
    if (S.dashCd > 0) return;
    if (!S.grounded && S.airDash > 0) return;
    if (!S.grounded) S.airDash++;
    S.state = 'dash'; S.t = 0; S.perfect = false; S.atk = null; S.visYaw = 0;
    if (moveDir.lengthSq() > 0.01) S.dashDir.copy(moveDir).normalize();
    else S.dashDir.set(-Math.sin(H.yaw), 0, -Math.cos(H.yaw));     // без направления — отскок назад
    S.invuln = 0.3;
    S.lastDash = performance.now();
    if (!S.grounded) H.vel.y = 1.5;
    B.audio.whoosh();
  }

  // ------------------------------------------------------------------ главный апдейт
  H.update = function (dt, input, camYaw) {
    S.t += 0; // для читаемости
    if (S.invuln > 0) S.invuln -= dt;
    if (S.hurtInv > 0) S.hurtInv -= dt;
    if (S.dashCd > 0) S.dashCd -= dt;
    if (S.fireCd > 0) S.fireCd -= dt;
    updateReload(dt);
    if (S.recoil > 0) S.recoil = Math.max(0, S.recoil - dt * 5);
    if (S.shotSpin > 0) S.shotSpin = Math.max(0, S.shotSpin - dt * 3.2);
    if (S.flip > 0) S.flip -= dt;
    if (S.bufT > 0) { S.bufT -= dt; if (S.bufT <= 0) S.buffered = null; }

    // демон
    if (S.demon > 0) {
      S.demon -= dt;
      if (Math.random() < dt * 40) B.fx.embers(_v1.copy(H.pos).setY(1 + Math.random()), 1, 0.4, [1, 0.08, 0.02], 1.5);
      if (S.demon <= 0) { S.demon = 0; B.game.onDemonEnd(); }
    }
    const targetK = S.demon > 0 ? 1 : 0;
    if (Math.abs(S.demonK - targetK) > 0.001) setDemonLook(B.damp(S.demonK, targetK, 4, dt));

    // направление ввода относительно камеры
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    right.set(-fwd.z, 0, fwd.x);
    moveDir.set(0, 0, 0).addScaledVector(right, input.mx).addScaledVector(fwd, input.my);
    const inLen = Math.min(1, moveDir.length());

    if (!S.dead) {
      // смена оружия
      const P = input.pressed;
      if (P.w1) H.setWeapon(0);
      if (P.w2) H.setWeapon(1);
      if (P.w3) H.setWeapon(2);
      if (P.wpn || P.wnext) H.setWeapon((S.weapon + 1) % 3);
      if (P.wprev) H.setWeapon((S.weapon + 2) % 3);
      if (P.beer && S.state !== 'drink') {
        if (S.cans > 0 && (S.state === 'move' || S.state === 'hurt' || S.state === 'attack' || S.state === 'dash')) startDrink();
        else if (S.cans <= 0 && B.game) B.game.message('', 'Балтика кончилась', '', 1.2);
      }

      // буфер команд
      ['atk', 'spc', 'dsh', 'jmp'].forEach((a) => { if (P[a]) { S.buffered = a; S.bufT = 0.3; } });

      switch (S.state) {
        case 'move': {
          const speed = (S.demon > 0 ? 9 : 7.6) * (S.weapon === 1 && input.held.atk ? 0.7 : 1);
          const acc = S.grounded ? 14 : 5;
          H.vel.x = B.damp(H.vel.x, moveDir.x * speed, acc, dt);
          H.vel.z = B.damp(H.vel.z, moveDir.z * speed, acc, dt);
          // поворот: в захвате цели героиня смотрит на врага
          const lock = B.game && B.game.lockTarget && B.game.lockTarget.alive ? B.game.lockTarget : null;
          if (lock) H.yaw = B.dampAngle(H.yaw, Math.atan2(lock.pos.x - H.pos.x, lock.pos.z - H.pos.z), 12, dt);
          else if (S.weapon === 1 && input.held.atk) {
            const tg = findTarget(25, 0.3, Math.sin(H.yaw), Math.cos(H.yaw));
            if (tg) H.yaw = B.dampAngle(H.yaw, Math.atan2(tg.pos.x - H.pos.x, tg.pos.z - H.pos.z), 14, dt);
            else if (inLen > 0.1) H.yaw = B.dampAngle(H.yaw, Math.atan2(moveDir.x, moveDir.z), 10, dt);
          } else if (inLen > 0.1) H.yaw = B.dampAngle(H.yaw, Math.atan2(moveDir.x, moveDir.z), 14, dt);

          const b = S.buffered;
          if (b) {
            S.buffered = null;
            if (b === 'jmp') jump();
            else if (b === 'dsh') startDash(input);
            else if (b === 'atk') {
              if (S.weapon === 0) startAttack(S.grounded ? 'k1' : 'a1');
            } else if (b === 'spc') startSpecial(input);
          }
          // стрельба
          if (S.weapon === 1 && input.held.atk && S.fireCd <= 0 && S.reload <= 0 && S.ammo > 0) {
            const tg = findTarget(26, 0.55, Math.sin(H.yaw), Math.cos(H.yaw));
            fireBullet(S.gunHand, tg, S.demon > 0 ? 9 : 5.5, tg ? 0 : 0.6);
            S.gunHand ^= 1; S.fireCd = 0.085; S.recoil = 0.6;
            S.ammo--; S.lastShot = 0;
            if (S.ammo <= 0) startReload();
            if (!S.grounded) { S.hover += dt; if (S.hover < 1.6) H.vel.y = Math.max(H.vel.y, -0.6); }
          }
          // недострелянная обойма — перезарядка, если пауза в стрельбе
          if (S.weapon === 1) {
            S.lastShot += dt;
            if (!input.held.atk && S.ammo < MAG && S.reload <= 0 && S.lastShot > 0.9) startReload();
          }
          if (S.weapon === 2 && (input.held.atk || P.atk) && S.fireCd <= 0) {
            const tg = findTarget(12, 0.3, Math.sin(H.yaw), Math.cos(H.yaw));
            if (tg) H.yaw = Math.atan2(tg.pos.x - H.pos.x, tg.pos.z - H.pos.z);
            fireShotgun(false);
            S.fireCd = 0.72;
          }
          break;
        }
        case 'attack':
          if (input.pressed.dsh && S.t > S.atk.w * 0.5 && !S.atk.plunge) { startDash(input); break; }
          updateAttack(dt, input);
          break;
        case 'dash': {
          S.t += dt;
          const k = S.t / 0.3;
          const sp = B.lerp(24, 8, B.easeOut(Math.min(1, k)));
          H.vel.x = S.dashDir.x * sp; H.vel.z = S.dashDir.z * sp;
          if (!S.grounded) H.vel.y = Math.max(H.vel.y, 0);
          H.yaw = B.dampAngle(H.yaw, Math.atan2(S.dashDir.x, S.dashDir.z) + (moveDir.lengthSq() > 0.01 ? 0 : Math.PI), 20, dt);
          // чернильный след вместо тела — как в референсе
          B.fx.ink(_v1.copy(H.pos).setY(0.6 + Math.random() * 0.9), S.dashDir, 3, -2);
          if (S.t >= 0.3) { S.state = 'move'; S.dashCd = 0.12; }
          break;
        }
        case 'rain': {   // «Шквал» пистолетами
          S.t += dt;
          S.visYaw += dt * 16;
          H.vel.x *= 0.9; H.vel.z *= 0.9;
          if (!S.grounded) H.vel.y = Math.max(H.vel.y, -0.5);
          if (S.t >= S.rainNext) {
            S.rainNext += 0.045;
            const a = Math.random() * Math.PI * 2;
            muzzle.set(0, 0.05, 0.22).applyMatrix4(((S.gunHand ^= 1) ? pistolR : pistolL).matrixWorld);
            _v2.set(Math.sin(a) * 9, B.rand(-0.5, 0.3), Math.cos(a) * 9).add(muzzle);
            B.fx.tracer(muzzle, _v2, 1, 0.75, 0.4); B.fx.muzzle(muzzle, 0.3);
            if (Math.random() < 0.5) B.audio.gun(false);
          }
          if ((S.t % 0.15) < dt) B.game.areaHit(H.pos, 8.5, S.demon > 0 ? 6 : 3.5, 0.5, 0.6, false, true);
          if (S.t >= 1.2) { S.state = 'move'; S.visYaw = 0; }
          break;
        }
        case 'charge': { // «Залп Дукалиса»
          S.t += dt;
          H.vel.x *= 0.85; H.vel.z *= 0.85;
          const tg = findTarget(12, 0.2, Math.sin(H.yaw), Math.cos(H.yaw));
          if (tg) H.yaw = B.dampAngle(H.yaw, Math.atan2(tg.pos.x - H.pos.x, tg.pos.z - H.pos.z), 10, dt);
          muzzle.set(0, 0.045, 0.66).applyMatrix4(shotgun.matrixWorld);
          B.fx.embers(muzzle, 1, 0.15, [1, 0.4, 0.1], 0.5);
          if (S.t >= 0.45) { fireShotgun(true); S.state = 'move'; S.fireCd = 0.9; }
          break;
        }
        case 'drink': {
          S.t += dt;
          H.vel.x *= 0.85; H.vel.z *= 0.85;
          if (S.t > 0.75 && !S.healed) {
            S.healed = true;
            H.hp = Math.min(H.maxHp, H.hp + H.maxHp * 0.6);
            S.demon = 16;
            B.game.onDemon();
            B.audio.roar();
            B.fx.ring(H.pos, 0.5, 9, 0.7, 0xff1010); B.fx.ring(H.pos, 0.3, 6, 0.5, 0x000000);
            B.fx.ink(_v1.copy(H.pos).setY(1), null, 60, 9, true);
            B.game.areaHit(H.pos, 6, 20, 12, 6, true);
          }
          if (S.t >= 1.15) S.state = 'move';
          break;
        }
        case 'hurt':
          S.t += dt;
          H.vel.x *= Math.max(0, 1 - 6 * dt); H.vel.z *= Math.max(0, 1 - 6 * dt);
          if (S.t > 0.38) S.state = 'move';
          break;
      }
    } else {
      S.deathT += dt;
      H.vel.x *= 0.95; H.vel.z *= 0.95;
    }

    // гравитация и интеграция
    const grav = S.state === 'attack' && S.atk && S.atk.air && !S.atk.plunge ? 9 : 28;
    if (!S.grounded) H.vel.y -= grav * dt;
    H.pos.addScaledVector(H.vel, dt);
    if (H.pos.y <= 0) {
      if (!S.grounded) {
        S.grounded = true; S.jumps = 0; S.airDash = 0; S.hover = 0;
        if (H.vel.y < -12) { B.fx.ink(_v1.copy(H.pos).setY(0.1), null, 10, 3); }
        if (S.state === 'attack' && S.atk && S.atk.air && !S.atk.plunge) { S.state = 'move'; S.atk = null; }
      }
      H.pos.y = 0; H.vel.y = 0;
    } else if (S.grounded && H.pos.y > 0.01) S.grounded = false;
    B.world.constrain(H.pos, 0.4);

    animate(dt, input, inLen);
    H.center.set(H.pos.x, H.pos.y + 1.1, H.pos.z);
  };

  // ------------------------------------------------------------------ анимация
  const P = {};    // целевые углы суставов
  const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'thL', 'knL', 'ftL', 'thR', 'knR', 'ftR'];
  JOINTS.forEach((j) => { P[j] = [0, 0, 0]; });
  let hipsY = 0.98;
  function setP(j, x, y, z) { const a = P[j]; a[0] = x; a[1] = y || 0; a[2] = z || 0; }
  const STANCES = {
    1: { thL: [-0.55, 0, 0.12], knL: [0.65, 0, 0], thR: [0.45, 0, -0.18], knR: [0.4, 0, 0], hy: -0.1, sp: 0.15 },
    2: { thL: [0.4, 0, 0.15], knL: [0.45, 0, 0], thR: [-0.6, 0, -0.1], knR: [0.7, 0, 0], hy: -0.11, sp: 0.18 },
    3: { thL: [-0.85, 0, 0.1], knL: [1.0, 0, 0], thR: [0.6, 0, -0.15], knR: [0.3, 0, 0], hy: -0.2, sp: 0.35 },
    4: { thL: [-1.0, 0, 0.05], knL: [0.9, 0, 0], thR: [0.8, 0, -0.05], knR: [0.2, 0, 0], hy: -0.18, sp: 0.5 },
    5: { thL: [-1.1, 0, 0.1], knL: [1.6, 0, 0], thR: [-0.3, 0, -0.1], knR: [1.2, 0, 0], hy: 0, sp: 0.2 }
  };

  function animate(dt, input, inLen) {
    const hs = Math.hypot(H.vel.x, H.vel.z);
    S.speedK = B.damp(S.speedK, B.clamp(hs / 7.6, 0, 1.2), 10, dt);
    S.phase += dt * (5 + hs * 1.05);
    const ph = S.phase, a = S.speedK;
    const breathe = Math.sin(performance.now() * 0.002) * 0.02;

    // --- ноги и корпус
    hipsY = 0.98 - a * 0.04 + Math.abs(Math.sin(ph)) * 0.06 * a;
    setP('hips', 0, 0, Math.sin(ph) * 0.05 * a);
    setP('spine', 0.06 + a * 0.22 + breathe, 0, 0);
    setP('chest', 0.04 + breathe, -Math.sin(ph) * 0.18 * a, 0);
    setP('neck', -a * 0.12, 0, 0);
    setP('head', -a * 0.08, 0, 0);
    setP('thL', -Math.sin(ph) * 0.95 * a, 0, 0.03);
    setP('thR', Math.sin(ph) * 0.95 * a, 0, -0.03);
    setP('knL', 0.12 + Math.max(0, Math.cos(ph)) * 1.35 * a + 0.05, 0, 0);
    setP('knR', 0.12 + Math.max(0, -Math.cos(ph)) * 1.35 * a + 0.05, 0, 0);
    setP('ftL', -0.1 * a, 0, 0); setP('ftR', -0.1 * a, 0, 0);
    if (a < 0.15) {                      // боевая стойка на месте
      setP('thL', -0.2, 0, 0.1); setP('knL', 0.25, 0, 0); setP('thR', 0.15, 0, -0.12); setP('knR', 0.2, 0, 0);
      P.hips[1] = 0.25; P.chest[1] = -0.25; P.head[1] = 0.05;
      hipsY = 0.95 + breathe * 0.5;
    }
    if (!S.grounded && S.state !== 'attack') {
      const up = H.vel.y > 0;
      setP('thL', -0.9, 0, 0.1); setP('knL', 1.5, 0, 0); setP('thR', up ? 0.3 : -0.4, 0, -0.1); setP('knR', up ? 0.8 : 1.0, 0, 0);
      P.spine[0] = 0.2;
      hipsY = 0.98;
    }
    if (S.state === 'attack' && S.atk) {
      const st = STANCES[S.atk.stance] || STANCES[1];
      setP('thL', st.thL[0], st.thL[1], st.thL[2]); setP('knL', st.knL[0], 0, 0);
      setP('thR', st.thR[0], st.thR[1], st.thR[2]); setP('knR', st.knR[0], 0, 0);
      hipsY = 0.98 + st.hy; P.spine[0] = st.sp;
      if (S.atk.tw) {
        // скручивание корпуса за клинком
        const dyaw = Math.atan2(_swD.x, Math.max(0.2, _swD.z));
        P.chest[1] = B.clamp(dyaw * S.atk.tw, -0.9, 0.9);
        P.hips[1] = P.chest[1] * 0.4;
      }
      if (S.atk.plunge && S.t > S.atk.w) { P.spine[0] = 0.5; setP('thL', -1.3, 0, 0.1); setP('knL', 1.9, 0, 0); setP('thR', -0.4, 0, 0); setP('knR', 1.5, 0, 0); }
      if (S.atk.thrust) { P.spine[0] = 0.45; P.chest[1] = 0.35; }
    }
    if (S.state === 'dash') { P.spine[0] = 0.7; setP('thL', 0.4, 0, 0); setP('knL', 1.0, 0, 0); setP('thR', -0.3, 0, 0); setP('knR', 0.7, 0, 0); hipsY = 0.8; }
    if (S.state === 'hurt') { P.spine[0] = -0.4; P.head[0] = -0.4; hipsY = 0.9; }
    if (S.state === 'drink') { P.neck[0] = -0.35 * B.smooth(Math.min(1, S.t * 3)); P.head[0] = -0.45 * B.smooth(Math.min(1, S.t * 3)); P.spine[0] = -0.12; }
    if (S.state === 'charge') { setP('thL', -0.6, 0, 0.1); setP('knL', 0.6, 0, 0); setP('thR', 0.5, 0, -0.15); setP('knR', 0.3, 0, 0); hipsY = 0.88; P.chest[1] = 0.2; }
    if (S.weapon !== 0 && S.state === 'move') { P.chest[1] = 0; P.hips[1] = S.weapon === 2 ? 0.3 : 0; if (S.weapon === 2) P.chest[1] = -0.2; }
    if (S.recoil > 0 && S.weapon === 2) { P.spine[0] -= S.recoil * 0.25; P.chest[1] += S.recoil * 0.2; }
    if (S.dead) {
      const k = B.clamp(S.deathT / 0.8, 0, 1);
      setP('thL', -1.4 * k, 0, 0.2); setP('knL', 2.2 * k, 0, 0); setP('thR', -1.3 * k, 0, -0.2); setP('knR', 2.2 * k, 0, 0);
      P.spine[0] = 0.9 * k; P.head[0] = 0.5 * k;
      hipsY = B.lerp(0.98, 0.42, k);
    }

    const k = 1 - Math.exp(-22 * dt);
    for (let i = 0; i < JOINTS.length; i++) {
      const j = JOINTS[i], o = J[j].rotation, t = P[j];
      o.x += (t[0] - o.x) * k; o.y += (t[1] - o.y) * k; o.z += (t[2] - o.z) * k;
    }
    J.hips.position.y += (hipsY - J.hips.position.y) * k;

    // корень
    root.position.copy(H.pos);
    root.rotation.y = H.yaw;
    spinner.rotation.y = S.visYaw;
    if (S.flip > 0) spinner.rotation.x = (1 - S.flip / 0.45) * Math.PI * 2;
    else spinner.rotation.x = 0;
    if (S.dead) { const kk = B.clamp((S.deathT - 0.5) / 0.6, 0, 1); spinner.rotation.x = -kk * 1.3; }
    H.shadow.position.set(H.pos.x, 0.03, H.pos.z);
    H.shadow.scale.setScalar(0.55 / (1 + H.pos.y * 0.25));
    root.updateMatrixWorld(true);

    // --- оружие и руки
    poseWeapons(dt, input);
    secondary(dt);
  }

  const _idleBase = new V();
  function poseWeapons(dt, input) {
    const ph = S.phase, a = S.speedK;
    const swing = Math.sin(ph) * 0.18 * a;
    const att = S.state === 'attack' && S.atk;

    // ---------- катана
    if (S.weapon === 0) {
      // поза покоя: клинок опущен и смотрит назад-вниз (бег — клинок «тянется» за героиней)
      idleP.set(-0.26, 0.92 + (a < 0.15 ? 0.05 : 0), 0.12 + swing);
      _z.set(-0.15, a < 0.15 ? -0.15 : -0.55, a < 0.15 ? 1 : -1).normalize();
      if (S.state === 'dash') { idleP.set(-0.3, 1.0, -0.2); _z.set(-0.2, -0.3, -1).normalize(); }
      if (!S.grounded && !att) { idleP.set(-0.32, 1.25, 0.05); _z.set(-0.5, 0.2, -1).normalize(); }
      _y.set(0, 1, 0); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x);
      _m1.makeBasis(_x, _y, _z); idleQ.setFromRotationMatrix(_m1);
      // в мир (с учётом крутящегося корпуса)
      idleP.applyMatrix4(spinner.matrixWorld); idleQ.premultiply(spinner.getWorldQuaternion(_q2));

      if (att) {
        const atk = S.atk;
        const thrustK = atk.thrust ? B.easeOut(B.clamp((S.t - atk.w) / (atk.h - atk.w), 0, 1)) - (S.t < atk.w ? 0.1 * S.t / atk.w : 0) : 0;
        arcLocal(atk, S.theta, arcP, arcQ, thrustK);
        // дуга задаётся в пространстве корня (без визуального вращения — оно уже внутри theta для вращающихся ударов)
        arcP.applyMatrix4(root.matrixWorld); _q2.setFromRotationMatrix(root.matrixWorld); arcQ.premultiply(_q2);
        if (S.t < atk.w) {
          const w = B.smooth(S.t / atk.w);
          swordP.lerpVectors(S.fromP, arcP, w); swordQ.copy(S.fromQ).slerp(arcQ, w);
        } else { swordP.copy(arcP); swordQ.copy(arcQ); }
        S.swordW = 1;
      } else {
        // плавный возврат в покой после удара
        S.swordW = Math.max(0, S.swordW - dt * 6);
        const w = 1 - Math.exp(-(S.swordW > 0 ? 14 : 30) * dt);
        swordP.lerp(idleP, w); swordQ.slerp(idleQ, w);
        if (swordP.distanceToSquared(idleP) > 4) { swordP.copy(idleP); swordQ.copy(idleQ); }
      }
      // правая рука к рукояти (рукоять — чуть ниже середины)
      handTarget.set(0, 0, -0.06).applyQuaternion(swordQ).add(swordP);
      poleV.set(-0.6, -0.3, -0.6).applyMatrix4(spinner.matrixWorld);
      const real = solveArm('R', handTarget, poleV, _q3.copy(swordQ).multiply(_q1.setFromAxisAngle(_x.set(1, 0, 0), Math.PI / 2)));
      // если рука не дотянулась — клинок остаётся в руке
      swordObj.position.copy(real).add(_v1.set(0, 0, 0.06).applyQuaternion(swordQ));
      swordObj.quaternion.copy(swordQ);
      root.worldToLocal(swordObj.position);
      _q2.setFromRotationMatrix(root.matrixWorld).invert();
      swordObj.quaternion.premultiply(_q2);
      // левая рука — для равновесия
      if (att) lhTarget.set(0.42, 1.12, -0.1 + (S.atk.tw ? -P.chest[1] * 0.3 : 0));
      else if (S.state === 'dash') lhTarget.set(0.35, 1.0, -0.35);
      else if (!S.grounded) lhTarget.set(0.45, 1.35, 0);
      else lhTarget.set(0.24, 0.84 + a * 0.05, 0.05 - swing);
      lhTarget.applyMatrix4(spinner.matrixWorld);
      if (S.state === 'drink') drinkHand();
      else { lhPole.set(0.6, -0.3, -0.6).applyMatrix4(spinner.matrixWorld); canObj.visible = false; solveArm('L', lhTarget, lhPole, null); }

      // шлейф и хиты
      if (att) bladeHits(dt);
      else S.trailOn = false;
      return;
    }

    // ---------- пистолеты / дробовик
    const reloading = S.weapon === 1 && S.reload > 0 && S.state !== 'rain';
    const firing = S.weapon === 1 ? ((input.held.atk && !reloading) || S.state === 'rain') : (S.fireCd > 0.45 || S.state === 'charge');
    const aimUp = (S.recoil > 0 ? S.recoil * 0.12 : 0);
    if (S.weapon === 1) {
      if (firing && S.state !== 'drink') {
        const rk = S.gunHand === 1 ? S.recoil * 0.08 : 0, lk = S.gunHand === 0 ? S.recoil * 0.08 : 0;
        if (S.state === 'rain') {
          handTarget.set(-0.55, 1.35, 0.15); lhTarget.set(0.55, 1.35, 0.15);
        } else {
          handTarget.set(-0.16, 1.38 + rk, 0.55); lhTarget.set(0.16, 1.36 + lk, 0.55);
        }
      } else if (reloading && S.state !== 'drink') {
        // перезарядка: руки сводятся перед грудью, стволы задраны вверх, рукояти друг к другу
        const rk = 1 - S.reload / S.reloadDur;               // 0 → 1
        const bob = Math.sin(rk * Math.PI) * 0.08;
        handTarget.set(-0.11, 1.3 + bob, 0.32); lhTarget.set(0.11, 1.27 + bob * 0.6, 0.3);
      } else {
        handTarget.set(-0.27, 0.86, 0.1 + swing); lhTarget.set(0.27, 0.86, 0.1 - swing);
        if (!S.grounded) { handTarget.set(-0.4, 1.2, 0.2); lhTarget.set(0.4, 1.2, 0.2); }
      }
      handTarget.applyMatrix4(spinner.matrixWorld); lhTarget.applyMatrix4(spinner.matrixWorld);
      poleV.set(-0.7, -0.4, -0.3).applyMatrix4(spinner.matrixWorld);
      lhPole.set(0.7, -0.4, -0.3).applyMatrix4(spinner.matrixWorld);
      // пистолет: ствол вдоль направления руки при стрельбе, вниз-вперёд в покое
      gunPose(pistolR, solveArm('R', handTarget, poleV, null), firing, -1);
      if (S.state === 'drink') drinkHand();
      else { canObj.visible = false; gunPose(pistolL, solveArm('L', lhTarget, lhPole, null), firing, 1); }
    } else {
      // дробовик — одной правой рукой; после выстрела — эффектный прокрут
      if (firing) handTarget.set(-0.12, 1.36 + aimUp, 0.5);
      else handTarget.set(-0.28, 0.95, 0.15 + swing);
      handTarget.applyMatrix4(spinner.matrixWorld);
      poleV.set(-0.7, -0.4, -0.3).applyMatrix4(spinner.matrixWorld);
      const real = solveArm('R', handTarget, poleV, null);
      root.worldToLocal(_v4.copy(real));
      shotgun.position.copy(_v4);
      if (firing) shotgun.rotation.set(-aimUp * 2 - S.shotSpin * Math.PI * 2 * (S.state === 'charge' ? 0 : 1), S.visYaw, 0);
      else shotgun.rotation.set(0.9 - S.shotSpin * Math.PI * 2, S.visYaw, 0);
      shotgun.position.y -= 0.02;
      lhTarget.set(0.26, 0.86, 0.06 - swing);
      if (S.state === 'charge') lhTarget.set(-0.02, 1.32, 0.42);
      lhTarget.applyMatrix4(spinner.matrixWorld);
      if (S.state === 'drink') drinkHand();
      else { canObj.visible = false; lhPole.set(0.6, -0.3, -0.6).applyMatrix4(spinner.matrixWorld); solveArm('L', lhTarget, lhPole, null); }
    }
  }

  function gunPose(g, worldHand, firing, side) {
    root.worldToLocal(_v4.copy(worldHand));
    g.position.copy(_v4);
    if (S.state === 'rain') g.rotation.set(0, S.visYaw + side * -1.4, 0);
    else if (S.weapon === 1 && S.reload > 0 && !firing) {
      const rk = 1 - S.reload / S.reloadDur;
      // в середине — короткий «щелчок» вставки магазина, в конце — прокрут на пальце
      const slap = rk > 0.45 && rk < 0.6 ? Math.sin((rk - 0.45) / 0.15 * Math.PI) * 0.35 : 0;
      g.rotation.set(-0.85 + slap, S.visYaw - side * 0.45, side * 0.3);
    }
    else if (firing) g.rotation.set(-S.recoil * 0.3, S.visYaw, side * 0.15);
    else g.rotation.set(1.2 - S.shotSpin * Math.PI * 2, S.visYaw, 0);
  }

  function drinkHand() {
    // левая рука подносит «Балтику» ко рту
    const k = B.smooth(B.clamp(S.t / 0.35, 0, 1)) * (S.t > 1.0 ? Math.max(0, 1 - (S.t - 1.0) * 6) : 1);
    J.head.getWorldPosition(_v5);
    lhTarget.set(0.25, 0.9, 0.1).applyMatrix4(spinner.matrixWorld).lerp(_v6.set(0, 0.04, 0.16).applyMatrix4(J.head.matrixWorld), k);
    lhPole.set(0.8, -0.4, 0.1).applyMatrix4(spinner.matrixWorld);
    const real = solveArm('L', lhTarget, lhPole, null);
    canObj.visible = true;
    root.worldToLocal(canObj.position.copy(real));
    canObj.rotation.set(-k * 2.0, 0, 0);
  }

  // хиты катаны с подшагами по дуге — ни одна цель не «проскочит» между кадрами
  const _stP = new V(), _stQ = new Q();
  function bladeHits(dt) {
    const atk = S.atk;
    const active = S.t >= atk.w && S.t < atk.h + 0.02;
    if (!active) { S.trailOn = false; return; }
    const th0 = S.prevTheta, th1 = S.theta;
    const steps = atk.thrust ? 2 : B.clamp(Math.ceil(Math.abs(th1 - th0) / 0.12), 1, 10);
    _q2.setFromRotationMatrix(root.matrixWorld);
    for (let i = 1; i <= steps; i++) {
      const th = th0 + (th1 - th0) * (i / steps);
      if (atk.spin) { spinner.rotation.y = th; spinner.updateMatrixWorld(true); }
      const thrustK = atk.thrust ? B.easeOut(B.clamp((S.t - atk.w) / (atk.h - atk.w), 0, 1)) : 0;
      arcLocal(atk, th, _stP, _stQ, thrustK);
      _stP.applyMatrix4(root.matrixWorld); _stQ.premultiply(_q2);
      const len = S.demon > 0 ? 1.45 : 1.12;
      baseW.set(0, 0, 0.3).applyQuaternion(_stQ).add(_stP);
      tipW.set(0, 0, len + 0.15).applyQuaternion(_stQ).add(_stP);
      gripW.copy(_stP);
      B.fx.trail.push(baseW, tipW);
      // попадания
      const list = B.game.enemies;
      for (let k = 0; k < list.length; k++) {
        const e = list[k];
        if (!e.alive || S.hitSet.has(e)) continue;
        const r = e.radius + 0.18;
        if (B.distPointSeg(e.center, gripW, tipW) < r || (e.center2 && B.distPointSeg(e.center2, gripW, tipW) < r)) {
          S.hitSet.add(e); S.hits++;
          _v1.set(Math.sin(H.yaw), 0, Math.cos(H.yaw));
          _v2.subVectors(e.pos, H.pos).setY(0).normalize().lerp(_v1, 0.5).normalize();
          B.game.meleeHit(e, {
            dmg: atk.dmg * (S.demon > 0 ? 1.8 : 1), dir: _v2, kb: atk.kb, launch: atk.launch || 0, slam: atk.slam || 0,
            heavy: !!atk.heavy, finisher: !!atk.finisher, point: _v3.copy(e.center).lerp(tipW, 0.3), air: !S.grounded
          });
          if (atk.launch) e.vel.y = atk.launch;
          if (!S.grounded) H.vel.y = Math.max(H.vel.y, atk.slam ? 1 : 2.5);
        }
      }
    }
    if (atk.spin) spinner.rotation.y = S.visYaw;
    S.trailOn = true;
  }

  // ------------------------------------------------------------------ вторичная динамика: полы плаща, волосы, крылья
  let lastYaw = 0;
  const _lv = new V();
  function secondary(dt) {
    const yawRate = B.angDiff(lastYaw, H.yaw + S.visYaw) / Math.max(dt, 1e-3);
    lastYaw = H.yaw + S.visYaw;
    // скорость в локальных осях героини
    _lv.copy(H.vel).applyAxisAngle(UP, -(H.yaw + S.visYaw));
    const spin = Math.min(2.2, Math.abs(yawRate) * 0.12);
    const fall = B.clamp(-H.vel.y * 0.06, -0.3, 1.0);
    for (const p of coatPanels) {
      // наружная нормаль панели в локальных осях
      const ox = Math.sin(p.a), oz = Math.cos(p.a);
      const against = -(ox * _lv.x + oz * _lv.z) * 0.09;          // встречный поток раздувает полу
      const tgt = B.clamp(0.08 + Math.max(0, against) + spin + Math.max(0, fall) + (S.state === 'dash' ? 0.5 : 0) + S.demonK * 0.15, 0, 1.6);
      // пружина
      p.vel += ((tgt - p.ang) * 120 - p.vel * 12) * dt;
      p.ang += p.vel * dt;
      p.pv.rotation.x = p.ang;
    }
    const hk = 1 - Math.exp(-10 * dt);
    const hairT = B.clamp(0.06 + Math.max(0, _lv.z) * 0.08 + Math.max(0, fall) * 0.8 + spin * 0.4 + S.demonK * 0.2 * Math.sin(performance.now() * 0.008), 0, 1.4);
    hairSegs[0].rotation.x += (hairT * 0.55 - hairSegs[0].rotation.x) * hk;
    hairSegs[1].rotation.x += (hairT * 0.6 - hairSegs[1].rotation.x) * hk;
    // передние пряди лежат на груди: от ветра лишь слегка приподнимаются вперёд и расходятся в стороны
    const lift = Math.min(0.25, hairT * 0.15), flare = Math.min(0.3, spin * 0.12 + Math.max(0, fall) * 0.15);
    hairSegs[2].rotation.x += (-lift - hairSegs[2].rotation.x) * hk; hairSegs[2].rotation.z += (-flare - hairSegs[2].rotation.z) * hk;
    hairSegs[3].rotation.x += (-lift - hairSegs[3].rotation.x) * hk; hairSegs[3].rotation.z += (flare - hairSegs[3].rotation.z) * hk;
    if (S.demonK > 0.02) {
      const f = Math.sin(performance.now() * 0.006) * 0.35;
      wings[0].rotation.set(0.2, 0.3 + f, 0.15);
      wings[1].rotation.set(0.2, -0.3 - f, -0.15);
    }
  }

  H.getWeapon = () => S.weapon;
  H.getCans = () => S.cans;
  H.getAmmo = () => ({ ammo: S.ammo, max: MAG, reload: S.reload > 0 ? 1 - S.reload / S.reloadDur : -1 });
  H.demonLeft = () => S.demon;
  H.trailActive = () => S.trailOn;
})(window.B);
