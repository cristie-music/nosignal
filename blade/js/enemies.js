/**
 * Монстры её личного ада — чернильные силуэты с горящими глазами (стиль референса):
 *  wraith — дементор: рваный парящий балахон, костлявые руки-когти;
 *  knight — безголовый рыцарь: вместо головы клетка с горящим сердцем, двуручный меч (на 5-м круге — гигант-страж);
 *  reaper — крылатая смерть с косой, пикирует сверху;
 *  doll   — фарфоровая кукольная голова на четырёх паучьих ногах, прыгает;
 *  imp    — горбатый бес с огромной пастью, плюётся огнём;
 *  queen  — «Владычица» последнего круга: многорукая, с нимбом из клинков.
 * Атаки всегда с заметным замахом (глаза вспыхивают), одновременно атакуют не больше нескольких монстров.
 */
(function (B) {
  const V = THREE.Vector3;
  const E = {};
  B.enemies = E;
  const list = [];
  E.list = list;
  let scene = null;
  const _v1 = new V(), _v2 = new V(), _v3 = new V();

  // kind — архетип атаки: dash (рывок с когтями), heavy (тяжёлый удар сверху), dive (пике с неба), leap (прыжок), ranged (снаряды)
  const TYPES = {
    wraith: { name: 'Дементор', kind: 'dash', wind: 0.5, hp: 42, r: 0.55, h: 2.0, speed: 4.6, range: 2.2, dmg: 9, score: 100, fly: 0.35, poise: 0 },
    knight: { name: 'Безглавый рыцарь', kind: 'heavy', wind: 0.8, hp: 95, r: 0.7, h: 2.4, speed: 2.8, range: 2.8, dmg: 17, score: 220, fly: 0, poise: 30 },
    reaper: { name: 'Жнец', kind: 'dive', wind: 0.55, hp: 55, r: 0.6, h: 2.2, speed: 5.0, range: 2.6, dmg: 13, score: 180, fly: 3.2, poise: 0 },
    doll:   { name: 'Кукла', kind: 'leap', wind: 0.55, hp: 36, r: 0.6, h: 1.7, speed: 6.4, range: 3.6, dmg: 10, score: 140, fly: 0, poise: 0 },
    imp:    { name: 'Бес', kind: 'ranged', wind: 0.6, hp: 28, r: 0.45, h: 1.2, speed: 3.6, range: 13, dmg: 9, score: 120, fly: 0, poise: 0 },
    // её тёмный клон: быстрый, как она сама
    shade:  { name: 'Тень', kind: 'dash', wind: 0.36, hp: 60, r: 0.45, h: 1.75, speed: 7.2, range: 2.4, dmg: 12, score: 260, fly: 0, poise: 0, dashSp: 17 },
    // славянская нечисть
    likho:  { name: 'Лихо Одноглазое', kind: 'heavy', wind: 0.9, hp: 140, r: 0.8, h: 3.3, speed: 3.0, range: 3.2, dmg: 20, score: 320, fly: 0, poise: 45 },
    kikimora:{ name: 'Кикимора', kind: 'leap', wind: 0.45, hp: 40, r: 0.5, h: 1.3, speed: 7.0, range: 4.2, dmg: 11, score: 170, fly: 0, poise: 0 },
    rusalka:{ name: 'Русалка', kind: 'ranged', wind: 0.75, hp: 45, r: 0.5, h: 1.9, speed: 3.2, range: 13, dmg: 12, score: 200, fly: 0.5, poise: 0, shot: 'wail' },
    leshy:  { name: 'Леший', kind: 'heavy', wind: 1.0, hp: 170, r: 0.9, h: 3.6, speed: 2.4, range: 3.6, dmg: 22, score: 360, fly: 0, poise: 60 },
    gknight:{ name: 'Страж', kind: 'boss', wind: 1.0, hp: 900, r: 1.6, h: 5.2, speed: 3.0, range: 5.2, dmg: 24, score: 3000, fly: 0, poise: 9999, boss: 'СТРАЖ МОРЯ — БЕЗГЛАВЫЙ' },
    queen:  { name: 'Владычица', kind: 'boss', wind: 1.1, hp: 1700, r: 1.8, h: 6.5, speed: 2.2, range: 6, dmg: 22, score: 8000, fly: 0, poise: 9999, boss: 'ВЛАДЫЧИЦА — ТА, КЕМ ТЫ БЫЛА' }
  };
  E.TYPES = TYPES;

  // ------------------------------------------------------------------ материалы
  const boneMat = B.toon(0xd8c4b4);
  const porcelain = B.toon(0xf2e8e0);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2010 });
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const inkProto = new THREE.MeshBasicMaterial({ color: 0x080406 });

  function mesh(g, m, parent, x, y, z) { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); parent.add(o); return o; }
  function jnt(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  function limb(len, r1, r2, m, parent) { const g = new THREE.CylinderGeometry(r1, r2, len, 6); g.translate(0, -len / 2, 0); return mesh(g, m, parent); }
  // рваный край: случайно сдвигаем нижние вершины
  function ragged(g, amount, seed) {
    const r = B.rng(seed || 5), p = g.attributes.position;
    g.computeBoundingBox();
    const minY = g.boundingBox.min.y, h = g.boundingBox.max.y - minY;
    for (let i = 0; i < p.count; i++) {
      const k = 1 - (p.getY(i) - minY) / h;
      if (k > 0.6) { p.setY(i, p.getY(i) - r() * amount * k); p.setX(i, p.getX(i) * (1 + (r() - 0.3) * 0.4 * k)); p.setZ(i, p.getZ(i) * (1 + (r() - 0.3) * 0.4 * k)); }
    }
    g.computeVertexNormals();
    return g;
  }

  // ------------------------------------------------------------------ модели
  const BUILD = {
    wraith(e) {
      const g = e.body, m = e.mat;
      const cloak = ragged(new THREE.ConeGeometry(0.6, 1.9, 10, 5, true), 0.7, 3); cloak.translate(0, 0.95, 0);
      mesh(cloak, m, g).material.side = THREE.DoubleSide;
      const hood = new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62); hood.scale(1, 1.25, 1.1);
      mesh(hood, m, g, 0, 1.85, -0.03).material.side = THREE.DoubleSide;
      e.eyes = [mesh(new THREE.SphereGeometry(0.045, 6, 4), e.eyeMat, g, -0.09, 1.82, 0.22), mesh(new THREE.SphereGeometry(0.045, 6, 4), e.eyeMat, g, 0.09, 1.82, 0.22)];
      e.arms = [];
      [-1, 1].forEach((s) => {
        const sh = jnt(g, 0.32 * s, 1.55, 0.05);
        limb(0.7, 0.04, 0.025, boneMat, sh);
        const el = jnt(sh, 0, -0.7, 0); limb(0.65, 0.03, 0.02, boneMat, el);
        for (let k = 0; k < 3; k++) { const c = new THREE.ConeGeometry(0.018, 0.28, 4); c.translate(0, -0.14, 0); const f = mesh(c, boneMat, el, (k - 1) * 0.04, -0.65, 0); f.rotation.x = 0.3; f.rotation.z = (k - 1) * 0.3; }
        e.arms.push({ sh, el, s });
      });
      e.tatters = [];
      for (let k = 0; k < 4; k++) {
        const p = jnt(g, B.rand(-0.3, 0.3), 1.2, -0.3);
        const t = new THREE.PlaneGeometry(0.15, 1.1); t.translate(0, -0.55, 0);
        mesh(t, m, p).material.side = THREE.DoubleSide;
        e.tatters.push(p);
      }
    },
    knight(e, scale) {
      const g = e.body, m = e.mat;
      e.legs = [];
      [-1, 1].forEach((s) => {
        const th = jnt(g, 0.2 * s, 1.1, 0); limb(0.55, 0.13, 0.11, m, th);
        const kn = jnt(th, 0, -0.55, 0); limb(0.55, 0.11, 0.13, m, kn);
        e.legs.push({ th, kn });
      });
      const torso = new THREE.CylinderGeometry(0.42, 0.3, 0.9, 6); torso.translate(0, 1.55, 0); mesh(torso, m, g);
      const skirt = ragged(new THREE.CylinderGeometry(0.32, 0.55, 0.7, 8, 3, true), 0.3, 9); skirt.translate(0, 0.95, 0);
      mesh(skirt, m, g).material.side = THREE.DoubleSide;
      [-1, 1].forEach((s) => { const p = new THREE.SphereGeometry(0.26, 8, 6); p.scale(1.2, 0.8, 1); mesh(p, m, g, 0.48 * s, 1.98, 0); });
      // клетка вместо головы, внутри — горящее сердце
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; mesh(new THREE.BoxGeometry(0.025, 0.5, 0.025), m, g, Math.cos(a) * 0.18, 2.3, Math.sin(a) * 0.18); }
      mesh(new THREE.ConeGeometry(0.22, 0.2, 7), m, g, 0, 2.62, 0);
      e.heart = mesh(new THREE.SphereGeometry(0.11, 8, 6), fireMat, g, 0, 2.28, 0);
      e.eyes = [e.heart];
      // правая рука с огромным мечом
      const sh = jnt(g, -0.5, 1.9, 0);
      limb(0.55, 0.11, 0.09, m, sh);
      const el = jnt(sh, 0, -0.55, 0); limb(0.5, 0.09, 0.08, m, el);
      const sw = jnt(el, 0, -0.5, 0);
      const bl = new THREE.BoxGeometry(0.06, 0.24, 2.0); bl.translate(0, 0, 1.1); mesh(bl, m, sw);
      mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), m, sw, 0, 0, 0.1);
      e.armR = { sh, el, sw };
      const shL = jnt(g, 0.5, 1.9, 0); limb(0.55, 0.11, 0.09, m, shL); const elL = jnt(shL, 0, -0.55, 0); limb(0.5, 0.09, 0.08, m, elL);
      e.armL = { sh: shL, el: elL };
      // плащ
      e.cape = jnt(g, 0, 2.0, -0.3);
      const cp = ragged(new THREE.PlaneGeometry(0.9, 1.7, 1, 4), 0.5, 4); cp.translate(0, -0.85, 0);
      mesh(cp, m, e.cape).material.side = THREE.DoubleSide;
    },
    reaper(e) {
      const g = e.body, m = e.mat;
      const robe = ragged(new THREE.ConeGeometry(0.5, 1.6, 9, 4, true), 0.6, 7); robe.translate(0, 0.8, 0);
      mesh(robe, m, g).material.side = THREE.DoubleSide;
      const hood = new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6); hood.scale(1, 1.3, 1.15);
      mesh(hood, m, g, 0, 1.7, -0.03).material.side = THREE.DoubleSide;
      const skull = new THREE.SphereGeometry(0.17, 8, 6); skull.scale(0.9, 1.1, 1);
      mesh(skull, boneMat, g, 0, 1.66, 0.08);
      e.eyes = [mesh(new THREE.SphereGeometry(0.035, 6, 4), e.eyeMat, g, -0.06, 1.7, 0.23), mesh(new THREE.SphereGeometry(0.035, 6, 4), e.eyeMat, g, 0.06, 1.7, 0.23)];
      // крылья
      e.wings = [];
      [-1, 1].forEach((s) => {
        const w = jnt(g, 0.12 * s, 1.5, -0.25);
        const sh = new THREE.Shape();
        sh.moveTo(0, 0); sh.lineTo(0.6, 0.7); sh.lineTo(1.6, 0.9); sh.lineTo(2.1, 0.3);
        sh.quadraticCurveTo(1.6, 0.1, 1.7, -0.4); sh.quadraticCurveTo(1.3, -0.2, 1.1, -0.7); sh.quadraticCurveTo(0.7, -0.3, 0.5, -0.8); sh.lineTo(0, 0);
        const wg = new THREE.ShapeGeometry(sh, 4); if (s < 0) wg.scale(-1, 1, 1);
        const wm = mesh(wg, m, w); wm.material.side = THREE.DoubleSide;
        e.wings.push({ w, s });
      });
      // коса
      const sh = jnt(g, -0.35, 1.4, 0.1);
      limb(0.5, 0.04, 0.03, boneMat, sh);
      const el = jnt(sh, 0, -0.5, 0); limb(0.45, 0.03, 0.025, boneMat, el);
      const sc = jnt(el, 0, -0.45, 0);
      const pole = new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5); pole.translate(0, 0.5, 0); mesh(pole, m, sc);
      const blade = new THREE.TorusGeometry(0.7, 0.04, 3, 12, Math.PI * 0.7); blade.scale(1, 1, 0.3);
      const b = mesh(blade, boneMat, sc, 0.55, 1.65, 0); b.rotation.z = Math.PI * 0.15;
      sc.rotation.x = 1.2;
      e.scythe = { sh, el, sc };
    },
    doll(e) {
      const g = e.body, m = e.mat;
      const torso = new THREE.ConeGeometry(0.3, 0.6, 8, 1, true); torso.translate(0, 1.15, 0);
      mesh(torso, B.toon(0x5a0a14), g).material.side = THREE.DoubleSide;
      const neck = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5); neck.translate(0, 1.65, 0); mesh(neck, porcelain, g);
      e.head = jnt(g, 0, 1.95, 0);
      const hd = new THREE.SphereGeometry(0.3, 12, 10); hd.scale(0.95, 1.05, 1); mesh(hd, porcelain, e.head);
      const hair = new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); hair.translate(0, 0.02, -0.04); mesh(hair, m, e.head);
      [-1, 1].forEach((s) => {
        const ey = mesh(new THREE.SphereGeometry(0.07, 8, 6), m, e.head, 0.1 * s, 0.04, 0.24); ey.scale.z = 0.4;
        mesh(new THREE.SphereGeometry(0.02, 5, 4), e.eyeMat, e.head, 0.1 * s, 0.04, 0.27);
      });
      const mouth = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), e.eyeMat, e.head, 0, -0.14, 0.27);
      mouth.rotation.z = 0.08;
      mesh(new THREE.BoxGeometry(0.01, 0.2, 0.01), m, e.head, 0.06, 0.15, 0.27).rotation.z = 0.5;   // трещина
      e.eyes = [mouth];
      e.legs = [];
      for (let k = 0; k < 4; k++) {
        const a = (k + 0.5) / 4 * Math.PI * 2;
        const hip = jnt(g, Math.sin(a) * 0.2, 1.0, Math.cos(a) * 0.2);
        hip.rotation.y = a;
        const up = jnt(hip, 0, 0, 0); limb(1.0, 0.035, 0.03, m, up);
        const lo = jnt(up, 0, -1.0, 0); limb(1.15, 0.03, 0.01, m, lo);
        e.legs.push({ up, lo, a });
      }
    },
    imp(e) {
      const g = e.body, m = e.mat;
      const bd = new THREE.SphereGeometry(0.45, 10, 8); bd.scale(1, 0.9, 1.1); bd.translate(0, 0.7, 0); mesh(bd, m, g);
      e.jaw = jnt(g, 0, 0.75, 0.25);
      const mouth = new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); mouth.rotateX(Math.PI / 2);
      mesh(mouth, e.eyeMat, g, 0, 0.78, 0.32).scale.set(1, 1, 0.4);
      for (let k = 0; k < 6; k++) { const t = new THREE.ConeGeometry(0.03, 0.12, 4); const f = mesh(t, boneMat, g, (k - 2.5) * 0.08, 0.95, 0.4); f.rotation.x = Math.PI; }
      e.eyes = [mesh(new THREE.SphereGeometry(0.05, 6, 4), e.eyeMat, g, -0.14, 1.08, 0.33), mesh(new THREE.SphereGeometry(0.05, 6, 4), e.eyeMat, g, 0.14, 1.08, 0.33)];
      [-1, 1].forEach((s) => { const h = new THREE.ConeGeometry(0.06, 0.35, 5); const o = mesh(h, m, g, 0.22 * s, 1.18, 0); o.rotation.z = -0.5 * s; });
      e.legs = [];
      [-1, 1].forEach((s) => { const th = jnt(g, 0.22 * s, 0.4, 0); limb(0.4, 0.07, 0.04, m, th); e.legs.push({ th }); });
      const tail = new THREE.CylinderGeometry(0.01, 0.06, 1.0, 5); tail.rotateX(-1.1); tail.translate(0, 0.5, -0.6); mesh(tail, m, g);
    },
    // Тень — её тёмный клон: тот же силуэт (длинный плащ, волосы, рожки), чёрная катана, белые глаза
    shade(e) {
      const g = e.body, m = e.mat;
      e.legs = [];
      [-1, 1].forEach((s) => {
        const th = jnt(g, 0.1 * s, 0.95, 0); limb(0.45, 0.075, 0.06, m, th);
        const kn = jnt(th, 0, -0.45, 0); limb(0.46, 0.06, 0.045, m, kn);
        e.legs.push({ th, kn });
      });
      const torso = new THREE.CylinderGeometry(0.19, 0.14, 0.62, 8); torso.scale(1, 1, 0.65); torso.translate(0, 1.28, 0); mesh(torso, m, g);
      const coat = ragged(new THREE.CylinderGeometry(0.17, 0.36, 0.95, 10, 3, true, Math.PI * 0.15, Math.PI * 1.7), 0.35, 31); coat.translate(0, 0.55, 0);
      mesh(coat, m, g).material.side = THREE.DoubleSide;
      const head = new THREE.SphereGeometry(0.11, 10, 8); head.scale(0.9, 1.1, 1); mesh(head, m, g, 0, 1.72, 0);
      const hair = new THREE.CylinderGeometry(0.12, 0.17, 0.75, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8); hair.translate(0, 1.4, -0.05);
      mesh(hair, m, g).material.side = THREE.DoubleSide;
      [-1, 1].forEach((s) => { const h = new THREE.ConeGeometry(0.025, 0.18, 5); const o = mesh(h, m, g, 0.06 * s, 1.86, 0); o.rotation.z = -0.3 * s; });
      const em = e.eyeMat; em.color.set(0xffffff);
      e.eyes = [mesh(new THREE.SphereGeometry(0.018, 5, 4), em, g, -0.04, 1.74, 0.1), mesh(new THREE.SphereGeometry(0.018, 5, 4), em, g, 0.04, 1.74, 0.1)];
      const sh = jnt(g, -0.2, 1.55, 0); limb(0.28, 0.05, 0.04, m, sh);
      const el = jnt(sh, 0, -0.28, 0); limb(0.26, 0.04, 0.035, m, el);
      const sw = jnt(el, 0, -0.26, 0);
      const bl = new THREE.BoxGeometry(0.012, 0.035, 1.0); bl.translate(0, 0, 0.55); mesh(bl, e.eyeMat, sw);
      e.armR = { sh, el, sw };
      e.shadeTrail = 0;
    },
    // Лихо Одноглазое: тощий великан, единственный огромный глаз, руки до земли
    likho(e) {
      const g = e.body, m = e.mat;
      e.legs = [];
      [-1, 1].forEach((s) => {
        const th = jnt(g, 0.2 * s, 1.5, 0); limb(0.8, 0.09, 0.06, m, th);
        const kn = jnt(th, 0, -0.8, 0); limb(0.75, 0.06, 0.05, m, kn);
        e.legs.push({ th, kn });
      });
      const torso = new THREE.CylinderGeometry(0.32, 0.2, 1.1, 7); torso.translate(0, 2.05, 0); mesh(torso, m, g);
      for (let k = 0; k < 5; k++) mesh(new THREE.BoxGeometry(0.5, 0.025, 0.05), boneMat, g, 0, 1.75 + k * 0.12, 0.2);   // рёбра
      e.head = jnt(g, 0, 2.7, 0.15);
      const hd = new THREE.SphereGeometry(0.34, 10, 8); hd.scale(1, 1.2, 0.9); mesh(hd, m, e.head);
      const eye = mesh(new THREE.SphereGeometry(0.17, 12, 10), boneMat, e.head, 0, 0.06, 0.24);
      eye.scale.z = 0.6;
      e.eyes = [mesh(new THREE.SphereGeometry(0.075, 8, 6), e.eyeMat, e.head, 0, 0.06, 0.34)];
      const mouth = mesh(new THREE.BoxGeometry(0.3, 0.05, 0.04), e.eyeMat, e.head, 0, -0.22, 0.28); mouth.rotation.z = 0.1;
      e.arms = [];
      [-1, 1].forEach((s) => {
        const sh = jnt(g, 0.38 * s, 2.5, 0); limb(1.1, 0.07, 0.05, m, sh);
        const el = jnt(sh, 0, -1.1, 0); limb(1.0, 0.05, 0.04, m, el);
        const hand = new THREE.SphereGeometry(0.14, 6, 5); hand.scale(1, 1.6, 0.6); mesh(hand, m, el, 0, -1.08, 0);
        e.arms.push({ sh, el, s });
      });
    },
    // Кикимора: сгорбленная, на четвереньках, волосы закрывают лицо, видна только пасть
    kikimora(e) {
      const g = e.body, m = e.mat;
      const bd = new THREE.SphereGeometry(0.35, 10, 8); bd.scale(0.8, 0.7, 1.4); bd.translate(0, 0.75, 0); mesh(bd, m, g);
      e.head = jnt(g, 0, 0.85, 0.5);
      mesh(new THREE.SphereGeometry(0.18, 8, 6), m, e.head);
      const hair = ragged(new THREE.ConeGeometry(0.3, 1.0, 10, 4, true), 0.4, 13); hair.translate(0, -0.35, 0.05);
      const hm = mesh(hair, B.toon(0x1a2a1a), e.head); hm.material.side = THREE.DoubleSide; hm.rotation.x = 0.5;
      e.eyes = [mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), e.eyeMat, e.head, 0, -0.12, 0.2)];
      e.legs = [];
      [[0.22, 0.45], [-0.22, 0.45], [0.22, -0.4], [-0.22, -0.4]].forEach(([x, z], k) => {
        const up = jnt(g, x, 0.75, z); limb(0.55, 0.04, 0.03, m, up);
        const lo = jnt(up, 0, -0.55, 0); limb(0.6, 0.03, 0.015, boneMat, lo);
        up.rotation.z = x > 0 ? 0.8 : -0.8;
        e.legs.push({ up, lo, a: k });
      });
    },
    // Русалка: утопленница парит над землёй, волосы до земли, вопль летит волной
    rusalka(e) {
      const g = e.body, m = e.mat;
      const dress = ragged(new THREE.ConeGeometry(0.4, 1.4, 10, 4, true), 0.6, 17); dress.translate(0, 0.7, 0);
      mesh(dress, B.toon(0xd8d0c8, { transparent: true, opacity: 0.85 }), g).material.side = THREE.DoubleSide;
      const torso = new THREE.CylinderGeometry(0.13, 0.16, 0.45, 8); torso.translate(0, 1.55, 0); mesh(torso, porcelain, g);
      const hd = new THREE.SphereGeometry(0.12, 10, 8); hd.scale(0.9, 1.1, 1); mesh(hd, porcelain, g, 0, 1.92, 0);
      e.hair = jnt(g, 0, 2.02, -0.02);
      const hair = new THREE.CylinderGeometry(0.13, 0.32, 2.0, 12, 4, true, Math.PI * 0.3, Math.PI * 1.4); hair.translate(0, -1.0, 0);
      mesh(ragged(hair, 0.4, 19), m, e.hair).material.side = THREE.DoubleSide;
      e.eyes = [mesh(new THREE.SphereGeometry(0.02, 5, 4), e.eyeMat, g, -0.04, 1.94, 0.11), mesh(new THREE.SphereGeometry(0.02, 5, 4), e.eyeMat, g, 0.04, 1.94, 0.11)];
      e.mouth = mesh(new THREE.SphereGeometry(0.03, 6, 4), m, g, 0, 1.86, 0.11);
      e.arms = [];
      [-1, 1].forEach((s) => { const sh = jnt(g, 0.16 * s, 1.72, 0); limb(0.6, 0.03, 0.02, porcelain, sh); e.arms.push({ sh, s }); });
    },
    // Леший: человек-дерево с ветвистыми рогами и корнями вместо ног
    leshy(e) {
      const g = e.body, m = e.mat;
      const bark = B.toon(0x1a100a);
      const trunk = new THREE.CylinderGeometry(0.35, 0.6, 2.6, 7); trunk.translate(0, 1.3, 0); mesh(ragged(trunk, 0.3, 23), bark, g);
      e.legs = [];
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * 6.28, r = jnt(g, Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4);
        r.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
        limb(0.8, 0.12, 0.02, bark, r);
        e.legs.push({ th: r });
      }
      e.head = jnt(g, 0, 2.75, 0.1);
      const sk = new THREE.SphereGeometry(0.3, 8, 6); sk.scale(0.8, 1.2, 1); mesh(sk, boneMat, e.head);
      e.eyes = [mesh(new THREE.SphereGeometry(0.05, 6, 4), e.eyeMat, e.head, -0.1, 0.05, 0.24), mesh(new THREE.SphereGeometry(0.05, 6, 4), e.eyeMat, e.head, 0.1, 0.05, 0.24)];
      // рога-ветви
      [-1, 1].forEach((s) => {
        const a = jnt(e.head, 0.15 * s, 0.25, 0); a.rotation.z = -0.5 * s;
        limb(0.9, 0.05, 0.02, bark, a).rotation.x = Math.PI;
        for (let k = 0; k < 3; k++) { const b = jnt(a, 0, 0.3 + k * 0.2, 0); b.rotation.z = (k % 2 ? 1 : -1) * 0.9; limb(0.4, 0.03, 0.01, bark, b).rotation.x = Math.PI; }
      });
      e.arms = [];
      [-1, 1].forEach((s) => {
        const sh = jnt(g, 0.45 * s, 2.3, 0); limb(1.2, 0.12, 0.06, bark, sh);
        const el = jnt(sh, 0, -1.2, 0); limb(1.0, 0.06, 0.02, bark, el);
        for (let k = 0; k < 3; k++) { const c = new THREE.ConeGeometry(0.03, 0.4, 4); c.translate(0, -0.2, 0); const f = mesh(c, bark, el, 0, -1.0, 0); f.rotation.z = (k - 1) * 0.5; }
        e.arms.push({ sh, el, s });
      });
      // светящиеся грибы на коре
      for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.06, 6, 4), fireMat, g, B.rand(-0.3, 0.3), 0.6 + k * 0.5, 0.45);
    },
    gknight(e) { BUILD.knight(e); },
    queen(e) {
      const g = e.body, m = e.mat;
      const robe = ragged(new THREE.ConeGeometry(1.4, 4.6, 14, 5, true), 1.2, 21); robe.translate(0, 2.3, 0);
      mesh(robe, m, g).material.side = THREE.DoubleSide;
      const torso = new THREE.CylinderGeometry(0.45, 0.6, 1.4, 8); torso.translate(0, 4.9, 0); mesh(torso, m, g);
      const mask = new THREE.SphereGeometry(0.42, 12, 10); mask.scale(0.85, 1.15, 0.9); mesh(mask, porcelain, g, 0, 5.95, 0.05);
      e.eyes = [mesh(new THREE.SphereGeometry(0.07, 6, 4), e.eyeMat, g, -0.14, 6.0, 0.4), mesh(new THREE.SphereGeometry(0.07, 6, 4), e.eyeMat, g, 0.14, 6.0, 0.4)];
      const tear = new THREE.BoxGeometry(0.03, 0.5, 0.02); mesh(tear, e.eyeMat, g, -0.14, 5.72, 0.4); mesh(tear, e.eyeMat, g, 0.14, 5.72, 0.4);
      // нимб из клинков
      e.halo = jnt(g, 0, 6.2, -0.4);
      mesh(new THREE.TorusGeometry(1.2, 0.04, 4, 32), boneMat, e.halo);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28; const s = new THREE.ConeGeometry(0.06, 0.8, 4); s.translate(0, 0.4, 0); const o = mesh(s, boneMat, e.halo, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0); o.rotation.z = a - Math.PI / 2; }
      // много рук
      e.arms = [];
      for (let k = 0; k < 6; k++) {
        const s = k % 2 ? 1 : -1, row = Math.floor(k / 2);
        const sh = jnt(g, 0.5 * s, 5.4 - row * 0.45, -0.1);
        limb(1.5, 0.09, 0.06, m, sh);
        const el = jnt(sh, 0, -1.5, 0); limb(1.4, 0.06, 0.04, boneMat, el);
        e.arms.push({ sh, el, s, row });
      }
    }
  };

  // ------------------------------------------------------------------ предупреждающие круги (удары боссов)
  const warns = [];
  function warnPool() {
    const g = new THREE.CircleGeometry(1, 32); g.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff1010, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.visible = false; m.renderOrder = 3; scene.add(m);
      warns.push({ m, t: 0, max: 1 });
    }
  }
  function warn(x, z, r, time) {
    for (const w of warns) if (w.t <= 0) { w.t = w.max = time; w.m.position.set(x, 0.05, z); w.m.scale.setScalar(r); w.m.visible = true; return; }
  }

  // ------------------------------------------------------------------ снаряды (огонь бесов и Владычицы; катаной их можно отбить)
  const shots = [];
  function shotPool() {
    const g = new THREE.SphereGeometry(0.22, 8, 6);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m);
      shots.push({ m, vel: new V(), t: 0, dmg: 0, friendly: false });
    }
  }
  function shoot(from, dir, speed, dmg, wail) {
    for (const s of shots) if (s.t <= 0) {
      s.t = 4; s.dmg = dmg; s.friendly = false; s.m.position.copy(from); s.vel.copy(dir).normalize().multiplyScalar(speed);
      s.m.material.color.set(wail ? 0xffd0e0 : 0xff5a10); s.m.visible = true; s.big = wail ? 2.2 : 1;
      return;
    }
  }
  E.shoot = shoot;

  // ------------------------------------------------------------------ создание
  E.init = function (sc) { scene = sc; warnPool(); shotPool(); };

  E.spawn = function (type, x, z, lvl) {
    const T = TYPES[type];
    const mult = 1 + lvl * 0.16;
    const e = {
      type, T, alive: true, dying: 0, spawnT: 0.9, hp: T.hp * mult, maxHp: T.hp * mult, dmgMul: 1 + lvl * 0.1,
      pos: new V(x, 0, z), vel: new V(), yaw: 0, radius: T.r, center: new V(), center2: new V(), state: 'approach', t: 0, stagger: 0,
      atkCd: B.rand(0.8, 2.2), flash: 0, poise: T.poise, air: false, hasToken: false, phase: Math.random() * 6, id: Math.random(),
      boss: !!T.boss, speedMul: 1 + lvl * 0.03, strafe: Math.random() < 0.5 ? 1 : -1
    };
    e.group = new THREE.Group();
    e.body = new THREE.Group();
    e.group.add(e.body);
    e.mat = inkProto.clone();
    e.eyeMat = eyeMat.clone();
    BUILD[type](e);
    if (type === 'gknight') e.body.scale.setScalar(2.2);
    e.shadow = B.fx.shadow(T.r * 1.3);
    scene.add(e.shadow);
    e.group.position.copy(e.pos);
    e.yaw = Math.atan2(-x, -z);
    scene.add(e.group);
    list.push(e);
    // появление из чернильной лужи
    B.fx.ink(_v1.set(x, 0.2, z), null, 24, 5, true);
    B.fx.ring(_v1, 0.2, T.r * 3, 0.6, 0xff2020);
    B.fx.decal(_v1, T.r * 3.5, 0x0a0002);
    return e;
  };

  function removeEnemy(e) {
    scene.remove(e.group); scene.remove(e.shadow);
    e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    e.mat.dispose(); e.eyeMat.dispose();
  }
  E.clear = function () {
    list.forEach(removeEnemy);
    list.length = 0;
    shots.forEach((s) => { s.t = 0; s.m.visible = false; });
    warns.forEach((w) => { w.t = 0; w.m.visible = false; });
  };

  // ------------------------------------------------------------------ получение урона
  E.hit = function (e, dmg, dir, kb, launch, heavy, slam) {
    if (!e.alive || e.spawnT > 0) return false;
    e.hp -= dmg;
    e.flash = 0.12;
    e.poise -= dmg;
    const canStagger = e.poise <= 0 || !e.T.poise;
    if (canStagger) {
      e.stagger = heavy ? 0.7 : 0.45;
      if (e.state === 'windup' || e.state === 'strike') releaseToken(e);
      e.state = 'stagger';
      if (e.T.poise && e.T.poise < 999) e.poise = e.T.poise;
      if (dir) { e.vel.x = dir.x * kb * (e.boss ? 0.15 : 1); e.vel.z = dir.z * kb * (e.boss ? 0.15 : 1); }
      if (launch && !e.boss) { e.vel.y = launch; e.air = true; }
      if (slam && e.air) e.vel.y = slam;
      if (e.air && !launch && !slam) e.vel.y = Math.max(e.vel.y, 2.4);     // жонглирование в воздухе
    } else if (dir) { e.vel.x += dir.x * kb * 0.1; e.vel.z += dir.z * kb * 0.1; }
    if (e.hp <= 0) { kill(e); return true; }
    return false;
  };
  function kill(e) {
    e.alive = false; e.dying = 0.7; releaseToken(e);
    B.fx.ink(_v1.copy(e.center), null, e.boss ? 120 : 34, e.boss ? 14 : 7, true);
    B.fx.sparks(e.center, null, 20, 7, [1, 0.2, 0.05]);
    B.fx.decal(e.pos, e.radius * 4, 0x1a0003);
    B.fx.orbs(e.center, e.boss ? 30 : 4 + Math.floor(Math.random() * 3));
    B.audio.scream(e.type === 'imp' ? 1.6 : e.boss ? 0.5 : 1, e.boss ? 1.6 : 0.6);
    if (B.game) B.game.onKill(e);
  }

  // ------------------------------------------------------------------ жетоны атаки: нападают по очереди, как в DMC
  let tokens = 0;
  E.maxTokens = 2;
  function takeToken(e) { if (e.hasToken) return true; if (tokens >= E.maxTokens && !e.boss) return false; tokens++; e.hasToken = true; return true; }
  function releaseToken(e) { if (e.hasToken) { tokens--; e.hasToken = false; } }
  E.resetTokens = function () { tokens = 0; };

  // ------------------------------------------------------------------ ИИ и анимация
  E.update = function (dt, hero, time) {
    const hp = hero.pos;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e.alive) {
        e.dying -= dt;
        const k = Math.max(0, e.dying / 0.7);
        e.body.scale.setScalar((e.type === 'gknight' ? 2.2 : 1) * (0.3 + 0.7 * k));
        e.body.rotation.z += dt * 4; e.group.position.y += dt * (e.T.fly ? -2 : -1);
        e.mat.color.setRGB(0.4 * k, 0, 0);
        if (Math.random() < 0.5) B.fx.ink(e.center, null, 2, 3);
        if (e.dying <= 0) { removeEnemy(e); list.splice(i, 1); }
        continue;
      }
      const T = e.T;
      if (e.spawnT > 0) {
        e.spawnT -= dt;
        const k = 1 - Math.max(0, e.spawnT) / 0.9;
        e.body.scale.set(1, B.easeOut(k), 1).multiplyScalar(e.type === 'gknight' ? 2.2 : 1);
        updateCenter(e);
        place(e);
        continue;
      }
      e.t += dt;
      if (e.flash > 0) { e.flash -= dt; e.mat.color.setRGB(e.flash > 0 ? 1 : 0.03, e.flash > 0 ? 0.25 : 0.016, e.flash > 0 ? 0.2 : 0.024); }
      if (e.atkCd > 0) e.atkCd -= dt;

      const dx = hp.x - e.pos.x, dz = hp.z - e.pos.z, dist = Math.hypot(dx, dz);
      const toYaw = Math.atan2(dx, dz);
      const groundY = T.fly && !e.air ? T.fly + Math.sin(time * 2 + e.phase) * 0.25 : 0;

      switch (e.state) {
        case 'approach': {
          e.yaw = B.dampAngle(e.yaw, toYaw, 6, dt);
          let want = T.range * 0.85;
          if (T.kind === 'ranged') want = 9;
          const sp = T.speed * e.speedMul;
          let mx = 0, mz = 0;
          if (dist > want) { mx = dx / dist; mz = dz / dist; }
          else if (T.kind === 'ranged' && dist < 5) { mx = -dx / dist; mz = -dz / dist; }
          // кружат вокруг, пока ждут своей очереди
          if (!e.hasToken && dist < want + 3) { mx += -dz / dist * 0.6 * e.strafe; mz += dx / dist * 0.6 * e.strafe; }
          e.vel.x = B.damp(e.vel.x, mx * sp, 5, dt); e.vel.z = B.damp(e.vel.z, mz * sp, 5, dt);
          if (e.atkCd <= 0 && dist < T.range + (e.boss ? 3 : 0.3) && hero.alive() && takeToken(e)) { startWindup(e); }
          else if (e.atkCd <= 0 && dist < T.range + 0.3) e.atkCd = B.rand(0.3, 0.8);
          break;
        }
        case 'windup': {
          e.vel.x *= 0.85; e.vel.z *= 0.85;
          if (T.kind !== 'leap' || e.t < e.wind * 0.6) e.yaw = B.dampAngle(e.yaw, toYaw, e.boss ? 3 : 8, dt);
          const g = 0.5 + 0.5 * Math.sin(e.t * 40);
          e.eyeMat.color.setRGB(1, 0.3 + g * 0.7, 0.2 + g * 0.6);       // вспышка глаз — сигнал удара
          if (e.t >= e.wind) { e.state = 'strike'; e.t = 0; strike(e, hero, dist); }
          break;
        }
        case 'strike':
          strikeUpdate(e, hero, dt, dist);
          break;
        case 'recover':
          e.vel.x *= 0.9; e.vel.z *= 0.9;
          if (e.t >= (e.boss ? 0.9 : 0.6)) { e.state = 'approach'; e.t = 0; e.atkCd = B.rand(1.0, 2.6) / (1 + B.game.levelIndex * 0.08); releaseToken(e); }
          break;
        case 'stagger':
          e.stagger -= dt;
          e.vel.x *= Math.max(0, 1 - 4 * dt); e.vel.z *= Math.max(0, 1 - 4 * dt);
          if (e.stagger <= 0 && !e.air) { e.state = 'approach'; e.t = 0; e.atkCd = Math.max(e.atkCd, 0.6); }
          break;
      }
      e.eyeMat.color.lerp(_v3.set(1, 0.08, 0.04), e.state === 'windup' ? 0 : 0.1);

      // физика
      if (e.air) {
        e.vel.y -= (e.state === 'stagger' ? 16 : 26) * dt;
        e.pos.y += e.vel.y * dt;
        if (e.pos.y <= groundY && e.vel.y <= 0) {
          if (e.vel.y < -6) { B.fx.ink(_v1.copy(e.pos).setY(0.2), null, 10, 4); B.fx.ring(e.pos, 0.3, 2, 0.3, 0xff3020); B.audio.hit(true); }
          e.pos.y = groundY; e.vel.y = 0; e.air = false;
          if (e.state === 'stagger') e.stagger = Math.max(e.stagger, 0.35);
        }
      } else if (e.state !== 'strike' || !e.leaping) {
        e.pos.y = B.damp(e.pos.y, groundY, 4, dt);
      }
      e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
      // расталкивание
      for (let k = 0; k < list.length; k++) {
        const o = list[k];
        if (o === e || !o.alive) continue;
        const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, d = Math.hypot(ox, oz), m = e.radius + o.radius;
        if (d < m && d > 1e-3) { const push = (m - d) * 0.5; e.pos.x += ox / d * push; e.pos.z += oz / d * push; }
      }
      // не залезать в героиню
      if (dist < e.radius + 0.45 && dist > 1e-3 && !e.air) { const push = e.radius + 0.45 - dist; e.pos.x -= dx / dist * push; e.pos.z -= dz / dist * push; }
      B.world.constrain(e.pos, e.radius);
      updateCenter(e);
      animate(e, dt, time);
      place(e);
    }

    // снаряды
    for (const s of shots) {
      if (s.t <= 0) continue;
      s.t -= dt;
      s.m.position.addScaledVector(s.vel, dt);
      s.m.scale.setScalar(s.big * (1 + Math.sin(time * 30) * 0.15));
      if (Math.random() < 0.6) B.fx.embers(s.m.position, 1, 0.05, s.friendly ? [1, 0.9, 0.9] : [1, 0.3, 0.05], 0.3);
      if (s.friendly) {
        for (const e of list) if (e.alive && e.center.distanceTo(s.m.position) < e.radius + 0.4) { B.game.gunHit(e, s.dmg * 2, s.m.position); s.t = 0; }
      } else {
        const d = s.m.position.distanceTo(hero.center);
        // отбить катаной
        if (d < 1.7 && hero.trailActive()) {
          s.friendly = true; s.vel.negate().multiplyScalar(1.6); s.m.material.color.set(0xffffff); s.t = 2;
          B.audio.slash(1.6, false); B.fx.sparks(s.m.position, null, 12, 6, [1, 1, 1]); B.game.styleBonus(60, 'ОТРАЖЕНО');
        } else if (d < 0.5 + 0.2 * s.big) {
          hero.damage(s.dmg, s.m.position);
          s.t = 0;
          B.fx.sparks(s.m.position, null, 10, 4);
        }
      }
      if (s.m.position.y < 0 || s.t <= 0) { s.t = 0; s.m.visible = false; }
    }
    for (const w of warns) {
      if (w.t <= 0) continue;
      w.t -= dt;
      const k = 1 - w.t / w.max;
      w.m.material.opacity = 0.15 + k * 0.45 + Math.sin(time * 30) * 0.08 * k;
      if (w.t <= 0) w.m.visible = false;
    }
  };

  function updateCenter(e) {
    const s = e.type === 'gknight' ? 2.2 : 1;
    const h = e.T.h * (e.type === 'gknight' ? 1 : 1);
    e.center.set(e.pos.x, e.pos.y + h * 0.45 * (e.type === 'gknight' ? 1 : 1), e.pos.z);
    e.center2.set(e.pos.x, e.pos.y + h * 0.85, e.pos.z);
    if (e.type === 'gknight') { e.center.y = e.pos.y + 2.2; e.center2.y = e.pos.y + 4.4; }
    void s;
  }
  function place(e) {
    e.group.position.copy(e.pos);
    e.group.rotation.y = e.yaw;
    e.shadow.position.set(e.pos.x, 0.03, e.pos.z);
    e.shadow.scale.setScalar(e.radius * 1.4 / (1 + e.pos.y * 0.2));
  }

  // ------------------------------------------------------------------ атаки
  function startWindup(e) {
    e.state = 'windup'; e.t = 0;
    e.wind = e.T.wind / (1 + B.game.levelIndex * 0.03);
    if (e.boss) {
      const r = Math.random();
      e.move = e.type === 'gknight' ? (r < 0.5 ? 'slam' : r < 0.8 ? 'sweep' : 'charge') : (r < 0.35 ? 'slam' : r < 0.6 ? 'wave' : r < 0.85 ? 'volley' : 'summon');
      if (e.move === 'slam') { const h = B.hero.pos; e.slamAt = new V(h.x, 0, h.z); warn(h.x, h.z, e.type === 'queen' ? 3.6 : 3.2, e.wind); }
      if (e.move === 'sweep') warn(e.pos.x, e.pos.z, 6, e.wind);
    }
    if (e.T.kind === 'ranged') B.audio.scream(e.type === 'rusalka' ? 1.4 : 2.2, e.type === 'rusalka' ? 0.7 : 0.3);
    else if (Math.random() < 0.4) B.audio.scream(e.T.kind === 'heavy' ? 0.6 : 1.2, 0.4);
  }

  function strike(e, hero, dist) {
    const T = e.T, dmg = T.dmg * e.dmgMul;
    e.leaping = false;
    e.hitDone = false;
    if (T.kind === 'ranged') {
      _v1.set(e.pos.x, e.pos.y + (e.type === 'rusalka' ? 1.5 : 0.8), e.pos.z).addScaledVector(_v2.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)), 0.5);
      _v2.subVectors(hero.center, _v1);
      if (T.shot === 'wail') { shoot(_v1, _v2, 7, dmg, true); return; }
      shoot(_v1, _v2, 11, dmg);
      if (B.game.levelIndex >= 5) { _v2.applyAxisAngle(_v3.set(0, 1, 0), 0.25); shoot(_v1, _v2, 11, dmg); _v2.applyAxisAngle(_v3, -0.5); shoot(_v1, _v2, 11, dmg); }
      return;
    }
    if (T.kind === 'leap' || T.kind === 'dive' || T.kind === 'dash') {
      // рывок / прыжок / пике к героине
      const sp = T.dashSp || (T.kind === 'leap' ? 14 : T.kind === 'dive' ? 15 : 12);
      e.vel.x = Math.sin(e.yaw) * sp; e.vel.z = Math.cos(e.yaw) * sp;
      if (T.kind === 'leap') { e.vel.y = 7; e.air = true; e.leaping = true; }
      if (T.kind === 'dive') { e.dive = true; }
      if (e.type === 'shade') B.fx.ink(_v1.copy(e.pos).setY(1), null, 10, 3);
      B.audio.whoosh(T.kind !== 'dash');
    }
    if (e.boss) bossStrike(e, hero, dmg);
  }

  function strikeUpdate(e, hero, dt, dist) {
    const T = e.T, dmg = T.dmg * e.dmgMul;
    const dur = e.boss ? 0.5 : T.kind === 'heavy' ? 0.45 : 0.35;
    if (T.kind === 'dive' && e.dive) e.pos.y = B.lerp(T.fly, 1.0, Math.sin(Math.min(1, e.t / dur) * Math.PI));
    if (!e.hitDone && !e.boss && T.kind !== 'ranged' && e.t > dur * 0.3) {
      // проверка попадания: дистанция + сектор перед монстром
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      const dx = hero.pos.x - e.pos.x, dz = hero.pos.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      const front = (dx * fx + dz * fz) / Math.max(d, 1e-3);
      const yOk = Math.abs((hero.pos.y + 1) - (e.pos.y + T.h * 0.5)) < 2.2;
      if (d < T.range * 0.75 + 0.6 && front > 0.2 && yOk) {
        e.hitDone = true;
        hero.damage(dmg, e.pos, { heavy: T.kind === 'heavy' });
        if (T.kind === 'heavy') B.game.shake(0.35);
      }
    }
    if (T.kind === 'heavy' && e.t > dur * 0.4 && !e.slamFx) {
      e.slamFx = true;
      _v1.set(e.pos.x + Math.sin(e.yaw) * 2.2, 0, e.pos.z + Math.cos(e.yaw) * 2.2);
      B.fx.ring(_v1, 0.2, 2.2, 0.3, 0xff3010); B.fx.ink(_v1.setY(0.2), null, 10, 4); B.audio.hit(true);
    }
    if (e.t >= dur) {
      e.state = 'recover'; e.t = 0; e.dive = false; e.slamFx = false;
      if (e.leaping) e.leaping = false;
    }
  }

  // ------------------------------------------------------------------ боссы
  function bossStrike(e, hero, dmg) {
    const mv = e.move;
    if (mv === 'slam') {
      const p = e.slamAt;
      const r = e.type === 'queen' ? 3.6 : 3.2;
      B.fx.ring(p, 0.3, r + 1, 0.45, 0xff2010); B.fx.ring(p, 0.2, r, 0.3, 0xffffff);
      B.fx.ink(_v1.copy(p).setY(0.3), null, 30, 8, true); B.fx.decal(p, r * 1.6, 0x150002);
      B.audio.boom(true); B.game.shake(0.9);
      if (Math.hypot(hero.pos.x - p.x, hero.pos.z - p.z) < r && hero.pos.y < 1.5) hero.damage(dmg * 1.3, p, { heavy: true });
      if (e.type === 'gknight') e.pos.lerp(_v1.set(p.x, 0, p.z), 0.35);
    } else if (mv === 'sweep') {
      B.fx.ring(e.pos, 1, 6.5, 0.4, 0xff2010);
      B.audio.slash(0.5, true); B.game.shake(0.5);
      const d = Math.hypot(hero.pos.x - e.pos.x, hero.pos.z - e.pos.z);
      if (d < 6.2 && hero.pos.y < 2) hero.damage(dmg, e.pos, { heavy: true });
    } else if (mv === 'charge') {
      e.vel.x = Math.sin(e.yaw) * 20; e.vel.z = Math.cos(e.yaw) * 20; e.charging = 0.6;
      B.audio.roar();
    } else if (mv === 'wave') {
      // огненная волна по земле — перепрыгнуть
      e.waveR = 0.5; B.audio.boom(true);
    } else if (mv === 'volley') {
      for (let k = -4; k <= 4; k++) {
        _v1.set(e.pos.x, 4.5, e.pos.z);
        _v2.subVectors(hero.center, _v1).applyAxisAngle(_v3.set(0, 1, 0), k * 0.14);
        shoot(_v1, _v2, 10 + Math.abs(k), dmg * 0.6);
      }
      B.audio.scream(0.7, 0.8);
    } else if (mv === 'summon') {
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * 6.28;
        B.game.spawnExtra(Math.random() < 0.5 ? 'imp' : 'wraith', e.pos.x + Math.cos(a) * 4, e.pos.z + Math.sin(a) * 4);
      }
      B.audio.scream(0.4, 1.2);
    }
  }
  E.updateBossExtras = function (dt, hero) {
    for (const e of list) {
      if (!e.alive) continue;
      if (e.charging > 0) {
        e.charging -= dt;
        B.fx.ink(_v1.copy(e.pos).setY(0.5), null, 2, 3);
        if (!e.chHit && e.center.distanceTo(hero.center) < e.radius + 1) { e.chHit = true; hero.damage(e.T.dmg * e.dmgMul, e.pos, { heavy: true }); }
        if (e.charging <= 0) { e.vel.set(0, 0, 0); e.chHit = false; }
      }
      if (e.waveR > 0) {
        const prev = e.waveR;
        e.waveR += dt * 11;
        if (Math.random() < 0.9) for (let k = 0; k < 4; k++) {
          const a = Math.random() * 6.28;
          B.fx.embers(_v1.set(e.pos.x + Math.cos(a) * e.waveR, 0.2, e.pos.z + Math.sin(a) * e.waveR), 1, 0.2, [1, 0.25, 0.05], 2);
        }
        const d = Math.hypot(hero.pos.x - e.pos.x, hero.pos.z - e.pos.z);
        if (d >= prev && d < e.waveR && hero.pos.y < 0.6) hero.damage(e.T.dmg * e.dmgMul * 0.8, e.pos);
        if (Math.floor(prev / 1.5) !== Math.floor(e.waveR / 1.5)) B.fx.ring(e.pos, e.waveR, e.waveR + 1.5, 0.25, 0xff4010);
        if (e.waveR > 24) e.waveR = 0;
      }
    }
  };

  // ------------------------------------------------------------------ процедурная анимация
  function animate(e, dt, time) {
    const t = time + e.phase, sp = Math.hypot(e.vel.x, e.vel.z);
    const st = e.state, wk = st === 'windup' ? B.smooth(Math.min(1, e.t / e.wind)) : 0, sk = st === 'strike' ? 1 : 0;
    e.body.rotation.x = st === 'stagger' ? -0.35 : B.lerp(e.body.rotation.x, sp * 0.03, 0.1);
    switch (e.type) {
      case 'wraith':
        e.body.position.y = Math.sin(t * 2.2) * 0.12;
        e.arms.forEach((a) => {
          a.sh.rotation.x = st === 'windup' ? -2.6 * wk : st === 'strike' ? -0.6 : -0.6 + Math.sin(t * 3 + a.s) * 0.3;
          a.sh.rotation.z = a.s * (0.4 + wk * 0.5);
          a.el.rotation.x = -0.6 - wk * 0.5;
        });
        e.tatters.forEach((p, k) => { p.rotation.x = 0.3 + Math.sin(t * 4 + k) * 0.3 + sp * 0.06; });
        break;
      case 'knight': case 'gknight': {
        const ph = t * sp * 1.4;
        e.legs.forEach((l, k) => { l.th.rotation.x = Math.sin(ph + k * Math.PI) * 0.5 * Math.min(1, sp); l.kn.rotation.x = Math.max(0, Math.sin(ph + k * Math.PI + 1)) * 0.6; });
        // замах мечом над головой → удар вниз
        e.armR.sh.rotation.x = st === 'windup' ? -2.9 * wk : st === 'strike' ? B.lerp(-2.9, -0.6, Math.min(1, e.t * 6)) : -0.5;
        e.armR.el.rotation.x = st === 'windup' ? -0.6 * wk : -0.3;
        e.armR.sw.rotation.x = 1.4;
        if (e.boss && e.move === 'sweep' && st !== 'approach') { e.armR.sh.rotation.x = -1.5; e.body.rotation.y = st === 'strike' ? Math.min(1, e.t * 3) * 6.28 : -wk * 0.8; }
        else e.body.rotation.y = 0;
        e.armL.sh.rotation.x = -0.3 + Math.sin(ph) * 0.3;
        e.cape.rotation.x = 0.2 + sp * 0.08 + Math.sin(t * 3) * 0.05;
        e.heart.scale.setScalar(1 + Math.pow(Math.max(0, Math.sin(t * 5)), 6) * 0.5 + wk * 0.6);
        break;
      }
      case 'reaper':
        e.wings.forEach((w) => { w.w.rotation.y = w.s * (0.3 + Math.sin(t * 7) * 0.6); w.w.rotation.x = 0.2; });
        e.scythe.sh.rotation.x = st === 'windup' ? -2.4 * wk : st === 'strike' ? B.lerp(-2.4, 0.8, Math.min(1, e.t * 4)) : -0.3;
        e.scythe.sh.rotation.z = st === 'strike' ? -0.8 : -0.2;
        e.body.rotation.z = Math.sin(t * 1.3) * 0.08;
        break;
      case 'doll': {
        const ph = t * (3 + sp * 1.5);
        e.legs.forEach((l, k) => {
          const s = Math.sin(ph + k * Math.PI / 2);
          l.up.rotation.x = -0.9 - wk * 0.4 + (e.air ? -0.5 : s * 0.35);
          l.lo.rotation.x = 1.7 + wk * 0.3 + (e.air ? 0.4 : Math.max(0, s) * 0.4);
        });
        e.head.rotation.z = Math.sin(t * 7) * 0.15 + (st === 'windup' ? Math.sin(e.t * 50) * 0.3 : 0);      // дёрганая голова
        e.head.rotation.x = st === 'windup' ? -0.3 : 0;
        e.body.position.y = e.air ? 0 : -wk * 0.3;
        break;
      }
      case 'imp':
        e.legs.forEach((l, k) => { l.th.rotation.x = Math.sin(t * sp * 2 + k * 3) * 0.6; });
        e.body.rotation.x = st === 'windup' ? -0.5 * wk : st === 'strike' ? 0.4 : 0.2;
        e.body.position.y = Math.abs(Math.sin(t * sp * 2)) * 0.1;
        break;
      case 'shade': {
        const ph = t * (2 + sp * 1.3);
        e.legs.forEach((l, k) => { l.th.rotation.x = Math.sin(ph + k * Math.PI) * 0.8 * Math.min(1, sp / 5); l.kn.rotation.x = 0.2 + Math.max(0, Math.sin(ph + k * Math.PI + 1)) * 1.1 * Math.min(1, sp / 5); });
        e.armR.sh.rotation.x = st === 'windup' ? -0.4 : st === 'strike' ? B.lerp(-0.4, -1.6, Math.min(1, e.t * 6)) : -0.2;
        e.armR.sh.rotation.z = st === 'windup' ? -1.2 * wk : st === 'strike' ? B.lerp(-1.2, 1.2, Math.min(1, e.t * 6)) : -0.2;
        e.armR.sw.rotation.x = st === 'approach' && sp > 2 ? 2.5 : 1.4;
        e.body.rotation.x = st === 'approach' ? sp * 0.04 : 0.2;
        if (st === 'strike' || sp > 6) B.fx.ink(_v1.set(e.pos.x, e.pos.y + 0.6 + Math.random(), e.pos.z), null, 1, 1);
        break;
      }
      case 'likho': {
        const ph = t * sp * 1.1;
        e.legs.forEach((l, k) => { l.th.rotation.x = Math.sin(ph + k * Math.PI) * 0.45 * Math.min(1, sp); l.kn.rotation.x = 0.15 + Math.max(0, Math.sin(ph + k * Math.PI + 1)) * 0.5; });
        e.arms.forEach((a) => {
          a.sh.rotation.x = st === 'windup' ? -2.8 * wk : st === 'strike' ? B.lerp(-2.8, -0.4, Math.min(1, e.t * 6)) : Math.sin(ph + a.s) * 0.3;
          a.sh.rotation.z = a.s * 0.15; a.el.rotation.x = -0.3;
        });
        e.head.rotation.z = Math.sin(t * 0.9) * 0.25;
        e.eyes[0].scale.setScalar(1 + wk * 0.8);
        break;
      }
      case 'kikimora': {
        const ph = t * (4 + sp * 2);
        e.legs.forEach((l, k) => { l.up.rotation.x = Math.sin(ph + k * 1.6) * 0.5 - (e.air ? 0.6 : 0); l.lo.rotation.x = 0.9 + Math.max(0, Math.sin(ph + k * 1.6)) * 0.5; });
        e.head.rotation.y = Math.sin(t * 9) * 0.25; e.head.rotation.x = st === 'windup' ? -0.6 * wk : 0;
        e.body.position.y = -wk * 0.25;
        break;
      }
      case 'rusalka':
        e.body.position.y = Math.sin(t * 1.4) * 0.15;
        e.hair.rotation.x = 0.15 + Math.sin(t * 1.7) * 0.08 + sp * 0.05;
        e.arms.forEach((a) => { a.sh.rotation.x = st === 'windup' ? -1.4 * wk : -0.2 + Math.sin(t * 2 + a.s) * 0.15; a.sh.rotation.z = a.s * (0.2 + wk * 0.6); });
        e.mouth.scale.set(1, 1 + wk * 3 + sk * 3, 1);
        break;
      case 'leshy':
        e.legs.forEach((l, k) => { l.th.rotation.y = Math.sin(t * 2 + k) * 0.2; });
        e.body.rotation.z = Math.sin(t * 0.7) * 0.06;
        e.arms.forEach((a) => {
          a.sh.rotation.x = st === 'windup' ? -2.6 * wk : st === 'strike' ? B.lerp(-2.6, -0.2, Math.min(1, e.t * 5)) : Math.sin(t * 1.4 + a.s) * 0.25;
          a.sh.rotation.z = a.s * (0.35 + wk * 0.3); a.el.rotation.x = -0.5;
        });
        e.head.rotation.y = Math.sin(t * 0.5) * 0.4;
        break;
      case 'queen':
        e.halo.rotation.z = t * 0.6;
        e.body.position.y = 0.3 + Math.sin(t) * 0.25;
        e.arms.forEach((a, k) => {
          const slam = e.move === 'slam' && (st === 'windup' || st === 'strike');
          a.sh.rotation.z = a.s * (0.6 + a.row * 0.35 + Math.sin(t * 1.5 + k) * 0.2 + (slam ? wk * 0.8 : 0));
          a.sh.rotation.x = slam ? -2.0 * wk + sk * 2.2 : -0.3 + Math.sin(t * 2 + k) * 0.25;
          a.el.rotation.x = -0.4 - Math.sin(t * 2.5 + k) * 0.3;
        });
        break;
    }
  }
})(window.B);
