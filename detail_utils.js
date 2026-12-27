/**
 * Общие помощники детализации предметов для всех комнат.
 * - merge(group): склеивает статичные меши группы в один меш на материал — детализация растёт,
 *   а число draw call (главная нагрузка в Chrome/ANGLE) почти не меняется.
 *   Меши с userData.keep = true (и их потомки) не склеиваются: видео, анимация, интерактив.
 * - lathe / box / cyl / sphere: короткие конструкторы деталей.
 * - mat(key, params): кэш материалов (одинаковые материалы → одна склейка).
 * - candle(...): свеча с мерцающим огоньком без источника света.
 * - pleatedCloth(...): ткань со складками (шторы, занавесы) — настоящая геометрия, а не плоскость.
 * - update(time, camera): мерцание огоньков рядом с игроком (вызывается из main.js).
 */
window.DetailUtils = (function () {
  const materials = {};
  const flames = [];

  function mat(key, params) {
    if (!materials[key]) materials[key] = new THREE.MeshStandardMaterial(params);
    return materials[key];
  }

  function basic(key, params) {
    const k = 'basic:' + key;
    if (!materials[k]) materials[k] = new THREE.MeshBasicMaterial(params);
    return materials[k];
  }

  // Дистанционное отсечение склеенных деталей: three.js не отсекает то, что за стенами,
  // поэтому детали соседних комнат иначе рисуются из любой точки. Склеенные меши группы видны,
  // пока игрок ближе CULL_EXTRA метров от их границы. Саму группу не скрываем: в ней могут быть
  // источники света (их скрытие меняет число источников и перекомпилирует все шейдеры).
  const CULL_EXTRA = 25;          // +15% (было 22 м)
  const CULL_OUTDOOR = 75;        // на улице, мосту и пляже — до конца тумана, чтобы машины было видно издалека
  const tracked = [];
  function track(group, extra = CULL_EXTRA) {
    if (group.userData.noCull) return group;
    tracked.push({ group, extra, center: null, radius: 0, skip: false });
    return group;
  }

  function merge(group) {
    track(group);
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map();
    const victims = [];
    group.traverse((obj) => {
      if (!obj.isMesh || obj.userData.keep || Array.isArray(obj.material) || obj.isSkinnedMesh) return;
      let p = obj.parent;
      while (p && p !== group) { if (p.userData.keep) return; p = p.parent; }
      const src = obj.geometry;
      if (!src.attributes.position || !src.attributes.normal) return;
      const geo = src.clone();
      ['color', 'uv2', 'tangent'].forEach((a) => { if (geo.attributes[a]) geo.deleteAttribute(a); });
      if (!geo.attributes.uv) {
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      }
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld));
      if (!buckets.has(obj.material)) buckets.set(obj.material, { geos: [], cast: false, receive: false });
      const b = buckets.get(obj.material);
      b.geos.push(geo);
      b.cast = b.cast || obj.castShadow;
      b.receive = b.receive || obj.receiveShadow;
      victims.push(obj);
    });
    victims.forEach((m) => m.parent.remove(m));
    buckets.forEach((b, material) => {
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
      const mesh = new THREE.Mesh(merged, material);
      mesh.userData.merged = true;
      mesh.matrixAutoUpdate = false;   // статичная склейка: локальная матрица не меняется
      mesh.updateMatrix();
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
    return group;
  }

  function lathe(profile, material, segments = 14) {
    return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);
  }

  function box(parent, w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function cyl(parent, rt, rb, h, material, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function sphere(parent, r, material, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  // Полоса-«багет» между двумя точками в плоскости XY группы
  function strip(parent, x0, y0, x1, y1, width, depth, material, z = 0) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, width, depth), material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    parent.add(m);
    return m;
  }

  function candle(parent, x, y, z, h = 0.16, r = 0.018) {
    const wax = mat('du_wax', { color: 0xf1e6cc, roughness: 0.6 });
    cyl(parent, r, r * 1.05, h, wax, x, y + h / 2, z, 0, 0, 0, 10);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      cyl(parent, r * 0.22, r * 0.3, h * 0.35, wax, x + Math.cos(a) * r, y + h * 0.75, z + Math.sin(a) * r, 0, 0, 0, 6);
    }
    cyl(parent, 0.0015, 0.0015, 0.012, mat('du_wick', { color: 0x111111 }), x, y + h + 0.006, z, 0, 0, 0, 4);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 10, 8),
      basic('du_flame', { color: 0xffc35a, toneMapped: false, transparent: true, opacity: 0.92 }));
    flame.scale.set(1, 2.2, 1);
    flame.position.set(x, y + h + 0.022, z);
    flame.userData.keep = true;
    parent.add(flame);
    flames.push(flame);
    return flame;
  }

  // Ткань со складками: плоскость w×h в XY, складки вдоль X (амплитуда amp, folds — число складок),
  // низ слегка «гуляет». Лицевая сторона смотрит в +Z.
  function pleatedCloth(w, h, folds, amp, material, segX = null, sag = 0) {
    const sx = segX || Math.max(24, folds * 6);
    const geo = new THREE.PlaneGeometry(w, h, sx, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const t = (x / w + 0.5) * folds * Math.PI * 2;
      const lower = 0.5 - y / h;   // 0 вверху → 1 внизу
      pos.setZ(i, Math.sin(t) * amp * (0.75 + 0.25 * lower) + Math.cos(t * 0.5) * amp * 0.15);
      if (sag) pos.setY(i, y - Math.sin((x / w + 0.5) * Math.PI) * sag * lower * lower);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, material);
  }

  // Холст-текстура из функции рисования
  function canvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    if (repeatX !== 1 || repeatY !== 1) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
    }
    return t;
  }

  const _box = new THREE.Box3();
  const _sph = new THREE.Sphere();
  function update(time, camera) {
    if (!camera) return;
    const cp = camera.position;
    for (let i = 0; i < tracked.length; i++) {
      const t = tracked[i];
      if (t.skip) continue;
      if (!t.center) {
        // Первое обновление: группы уже стоят на своих местах — считаем границы один раз.
        // Прячем только склеенные меши (не саму группу): свет, огоньки и экраны внутри не трогаем.
        if (!t.group.parent) continue;
        t.meshes = t.group.children.filter((c) => c.isMesh && c.userData.merged);
        if (!t.meshes.length) { t.skip = true; continue; }
        _box.makeEmpty();
        t.meshes.forEach((m) => _box.expandByObject(m));
        _box.getBoundingSphere(_sph);
        t.center = _sph.center.clone();
        t.radius = _sph.radius;
        if (t.center.z > 58) t.extra = Math.max(t.extra, CULL_OUTDOOR);
      }
      const vis = cp.distanceTo(t.center) - t.radius < t.extra;
      if (t.meshes[0].visible !== vis) t.meshes.forEach((m) => { m.visible = vis; });
    }
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.getWorldPosition(_tmp);
      if (_tmp.distanceToSquared(cp) > 400) continue;   // дальше 20 м не трогаем
      f.scale.y = 2.0 + Math.sin(time * 0.02 + i * 1.7) * 0.25 + Math.random() * 0.15;
    }
  }
  const _tmp = new THREE.Vector3();

  return { mat, basic, merge, track, lathe, box, cyl, sphere, strip, candle, pleatedCloth, canvasTex, update };
})();
