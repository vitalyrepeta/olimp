// Ігрові етапи: пролог, розрахунок, буксирування, наведення, посів, повернення.
const gauge = (id, name, cls = '') => `<div class="g ${cls}" id="${id}"><span>${name}</span><b></b><div><i></i></div></div>`;
const setG = (id, k, txt) => { const e = $('#' + id); if (!e) return; $('i', e).style.width = clamp(k) * 100 + '%'; $('b', e).textContent = txt; };
const SUN = new V3(.8, .32, .5).normalize();

/* ---------- орбіта Землі: пролог і фінальне стикування ---------- */
const Orbit = lazy(() => {
  const scene = new THREE.Scene(), cam = mkCam(48, .1, 3000), sun = new V3(.75, .35, .55).normalize(); addSky(scene, sun); lights(scene, sun, 3.2, .35);
  const earth = new Planet(300, 'earth'); earth.sun.copy(sun); earth.g.position.set(-130, -330, -260); earth.g.rotation.set(.35, 2.55, .1); scene.add(earth.g);
  const st = makeStation(); scene.add(st); const ship = makeShip(); scene.add(ship); const sp = new Sparks(scene, 150);
  const rings = new THREE.Group(); scene.add(rings);
  for (let i = 0; i < 7; i++) { const r = mesh(Tor(2.6 + i * .5, .05, 6, 48), Glow(.3, 1.6, 1.1, { transparent: true, opacity: .7 }), 0, 0, 12 + i * 13, rings); r.userData.i = i; }
  scene.userData.tick = (c, dt) => { st.ring.rotation.z += dt * .07; earth.g.rotation.y += dt * .004; earth.tick(c, dt); sp.tick(dt); };
  return { scene, cam, st, ship, sp, rings, view: { scene, camera: cam } };
});
async function stPrologue() {
  const o = Orbit(), { cam, ship } = o; o.rings.visible = false; Snd.music('space'); ship.rotation.set(0, 0, 0);
  const L = new V3();
  await cine([
    { d: 9, view: o.view, cap: ['', 'Рік 2094. Орбітальна база «Хортиця», три тисячі кілометрів над Землею.'], cap2: ['', 'Марс мертвий уже чотири мільярди років. Сьогодні його спробують розбудити.'], on() { ship.visible = true; ship.position.set(0, 0, 9); ship.rotation.y = Math.PI; ship.thrust(0); }, up(k, t) { cam.position.set(58 - k * 20, 14 + k * 4, 52 - k * 6); cam.lookAt(0, -2, 0); } },
    { d: 10, cap: ['Мавка', 'Капітане Вернигоро, реактор прогрітий. У баках 400 тонн ціанобактерій, і всі живі.'], cap2: ['Орест Вернигора', 'Ну що, Мавко. Мій предок гори вернув. А ми звернемо цілу карликову планету.'], up(k, t, dt) { ship.position.z = 9 + k * k * 26; ship.rotation.y = Math.PI + sm(.55, 1, k) * 1.2; ship.thrust(k); Snd.loop('engine', .05 + k * .12); cam.position.set(11 - k * 3, 3.4, 20 + k * 9); cam.lookAt(L.copy(ship.position)); } },
    { d: 8, cap: ['Мавка', 'План простий. Вивести Цереру з поясу. Скинути її на Олімп. Не влучити в нас самих.'], cap2: ['Орест Вернигора', '«Чумак» іде Чумацьким Шляхом. Поїхали.'], fadeOut: true, on() { ship.position.set(8, 2, 44); ship.rotation.y = 0; }, up(k, t, dt) { ship.rotation.y = -.5; ship.position.addScaledVector(L.set(.48, .12, -.88), dt * (6 + t * t * 2.2)); ship.thrust(1); Snd.loop('engine', .22); cam.position.set(4, 5, 57); cam.lookAt(ship.position); } }
  ]); Snd.quiet();
}

/* ---------- 1. Розрахунок траєкторії ---------- */
const SolarMap = lazy(() => {
  const scene = new THREE.Scene(), cam = mkCam(42, .1, 2000), K = 10, r = rng(4); addSky(scene, new V3(0, -1, 0), { sun: 0 });
  const sunG = glow([1, .75, .4], 9, 3); scene.add(sunG); mesh(Sph(.55), Glow(9, 7, 4.5), 0, 0, 0, scene);
  const pl = new THREE.PointLight(0xfff0dd, 900, 0, 1.6); scene.add(pl, new THREE.AmbientLight(0xffffff, .5));
  const orb = (R, c, o = .5) => { const p = []; for (let i = 0; i <= 256; i++) p.push(Math.cos(i / 128 * Math.PI) * R * K, 0, -Math.sin(i / 128 * Math.PI) * R * K); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scene.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o }))); };
  orb(1, 0x5f93d8, .35); orb(Nav.rM, 0xff7a48, .9); orb(Nav.rC, 0xbfe9ec, .55); orb(Nav.rV, 0xffc35a, .3);
  const bp = [], bc = []; for (let i = 0; i < 5200; i++) { const a = r() * TAU, R = (2.12 + 1.1 * (r() + r() + r()) / 3 + (r() - .5) * .25) * K; bp.push(Math.cos(a) * R, (r() - .5) * (r()) * 2.2, Math.sin(a) * R); const b = .2 + .8 * r() ** 3; bc.push(b, b * .82, b * .66); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); const belt = new THREE.Points(bg, new THREE.PointsMaterial({ size: .2, vertexColors: true, map: softTex(), alphaTest: .02, transparent: true, depthWrite: false })); scene.add(belt);
  const ball = (R, c, name, col) => { const g = new THREE.Group(); mesh(Sph(R), Mat(c, { roughness: .9 }), 0, 0, 0, g); const l = label(name, 2.5, col); l.position.y = R + 1.7; g.add(l); scene.add(g); return g; };
  const mars = ball(.5, 0xd2572a, 'Марс', '#ff9d73'), ceres = ball(.38, 0xb9c4c6, 'Церера', '#d5f5f7'), vesta = ball(.3, 0xd8b06a, 'Веста', '#ffd58a'), earth = ball(.42, 0x3f7fd6, 'Земля', '#9fc4ff');
  const haz = mesh(Sph(1), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: .16, depthWrite: false }), 0, 0, 0, vesta); haz.scale.setScalar(Nav.GAP / 149.6 * K);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(761 * 3), 3)); const path = new THREE.Line(tg, new THREE.LineBasicMaterial({ transparent: true })); const dots = new THREE.Points(tg, new THREE.PointsMaterial({ size: .24, map: softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); path.frustumCulled = dots.frustumCulled = false; scene.add(path, dots);
  const ghost = mesh(Tor(.85, .07, 8, 40), Glow(2.4, .7, .3), 0, 0, 0, scene); ghost.rotation.x = Math.PI / 2; const gl2 = label('Марс у день зустрічі', 2.1, '#ffb487'); gl2.position.z = 2.4; ghost.add(gl2);
  const meet = mesh(Tor(.5, .07, 8, 40), Glow(.5, 2.2, 2.6), 0, 0, 0, scene); meet.rotation.x = Math.PI / 2;
  const put = (o, p) => o.position.set(p[0] * K, 0, -p[1] * K);
  return { scene, cam, K, mars, ceres, vesta, earth, ghost, meet, tg, path, dots, put, belt, view: { scene, camera: cam }, places(day) { put(mars, Nav.pos(Nav.rM, Nav.wM, Nav.phM, day)); put(vesta, Nav.pos(Nav.rV, Nav.wV, Nav.phV, day)); put(earth, Nav.pos(1, TAU, 1, day)); belt.rotation.y = day / 365 * 1.35; } };
});
async function stNav() {
  const S = SolarMap(), { cam } = S; let az = -.5, el = 1.02, dist = 74; const P = { day: 120, dv: 3.4, ang: 0 }; let f, busy = false, done = false, tries = 0, hints = 0;
  const look = () => { cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist); cam.lookAt(0, 0, 0); if (G.panelOn) cam.setViewOffset(G.W, G.H, G.W * .22, 0, G.W, G.H); else cam.clearViewOffset(); };
  const calc = () => {
    f = Nav.fly(P.day, P.dv, P.ang, Nav.phM, Nav.phV); const a = S.tg.attributes.position; for (let i = 0; i < f.pts.length / 2; i++) a.setXYZ(i, f.pts[i * 2] * S.K, .02, -f.pts[i * 2 + 1] * S.K); a.needsUpdate = true; S.tg.setDrawRange(0, f.bi + 1);
    const ok = f.miss < Nav.MISS && f.vesta > Nav.GAP, c = ok ? [.3, 1.6, .7] : f.miss < 30 ? [1.5, 1.1, .3] : [1.5, .45, .2]; S.path.material.color.setRGB(...c); S.dots.material.color.setRGB(...c);
    S.places(P.day); S.put(S.ceres, f.pts.slice(0, 2)); S.put(S.ghost, Nav.pos(Nav.rM, Nav.wM, Nav.phM, P.day + f.time)); S.put(S.meet, f.pts.slice(f.bi * 2, f.bi * 2 + 2));
    const w = (id, t, g) => { const e = $('#' + id); if (e) { e.textContent = t; e.className = g ? 'good' : 'bad'; } };
    w('rM', nf(f.miss, f.miss < 10 ? 1 : 0) + ' млн км', f.miss < Nav.MISS); w('rV', nf(f.vesta, 0) + ' млн км', f.vesta > Nav.GAP); w('rT', nf(f.time) + ' діб', true); w('rS', f.miss < 30 ? nf(f.speed, 1) + ' км/с' : '—', true);
  };
  const advice = () => {
    if (f.miss < Nav.MISS && f.vesta <= Nav.GAP) return 'У Марс влучаємо, але на шляху Веста. Поверніть тягу або додайте імпульсу, тоді заново підберіть день.';
    if (f.rEnd > Nav.rM + .05) return 'Крива не дістає орбіти Марса. Більше гальмування, і Церера падатиме глибше до Сонця.';
    const h = (() => { const d = Nav.dayFor(P.dv, P.ang, Nav.phM); return d === null ? null : d; })(); if (h === null) return 'Крива лише торкається орбіти Марса. Додайте трохи гальмівного імпульсу.';
    if (h > 600) return 'Для такого імпульсу вікно старту вже закрите. Змініть гальмування або кут.'; const dd = Math.round(h - P.day);
    return Math.abs(dd) < 1 ? 'Ідеально. Запускайте перевірку.' : hints > 1 ? `За цих імпульсу й кута стартуйте на ${Math.round(h)}-й день.` : dd > 0 ? 'Марс ще не дійшов до точки зустрічі. Стартуйте пізніше.' : 'Марс уже проскочив точку зустрічі. Стартуйте раніше.';
  };
  G.panelOn = false; calc(); S.ghost.visible = S.meet.visible = false; Snd.music('calc'); let t0 = 0;
  play(S.view, dt => { t0 += dt; if (!sp) az += dt * .012; look(); return done; }); G.drag = (x, y) => { az -= x * .006; el = clamp(el + y * .005, .25, 1.45); }; fade(0, .6);
  await UI.brief('Етап 1. Розрахунок', 'Церера, 939 кілометрів льоду й каменю, обертається в поясі астероїдів. Одним гальмівним імпульсом треба зняти її з орбіти так, щоб через рік із гаком вона зустрілася з Марсом.', ['*Підведіть блакитне кільце (кінець кривої) до помаранчевого (Марс у день зустрічі)', '*Обійдіть Весту щонайменше за 9 млн км', 'Три повзунки: день старту, імпульс, кут тяги. Карту можна крутити пальцем'], 'До розрахунків');
  UI.mode('play pan'); G.panelOn = true; S.ghost.visible = S.meet.visible = true;
  hud.innerHTML = `<div class="goal"><h3>Розрахунок траєкторії</h3><p>Зведіть обидва кільця разом</p></div><div class="panel"><div class="sls"></div><div class="read"><div><span>Промах</span><b id="rM"></b></div><div><span>До Вести</span><b id="rV"></b></div><div><span>Політ</span><b id="rT"></b></div><div><span>Удар</span><b id="rS"></b></div></div><div class="row"><button id="nH">Підказка</button><button class="go" id="nGo">Перевірити</button></div></div>`;
  const box = $('.sls'), mk = (k, o) => { const s = UI.slider({ ...o, val: P[k], on: v => { P[k] = v; if (!busy) calc(); } }); box.append(s); return s; };
  const sl = { day: mk('day', { label: 'День старту', min: 0, max: 600, step: 1, fmt: v => nf(v) }), dv: mk('dv', { label: 'Гальмівний імпульс', min: 2, max: 3.9, step: .01, fmt: v => nf(v, 2) + ' км/с' }), ang: mk('ang', { label: 'Кут тяги до Сонця', min: -30, max: 30, step: 1, fmt: v => nf(v) + '°' }) };
  calc(); UI.tip('Мавка', 'Спершу імпульс: крива має перетнути орбіту Марса. Потім день старту.', 7);
  $('#nH').onclick = () => { hints++; Snd.ui(); UI.tip('Мавка', advice(), 7); };
  await new Promise(win => {
    $('#nGo').onclick = async () => {
      if (busy) return; busy = true; tries++; Snd.ui(); hud.querySelector('.panel').style.visibility = 'hidden'; G.panelOn = false; const F = f, ok = F.miss < Nav.MISS && F.vesta > Nav.GAP; UI.say('Мавка', 'Проганяю симуляцію…'); S.ghost.visible = false;
      await tween(5.5, k => { const i = k * F.bi, j = Math.min(F.bi, i | 0), n = Math.min(F.bi, j + 1), q = i - j; S.put(S.ceres, [lerp(F.pts[j * 2], F.pts[n * 2], q), lerp(F.pts[j * 2 + 1], F.pts[n * 2 + 1], q)]); S.places(F.day + i * F.dt * 365.25); });
      if (ok) { Snd.ok(); UI.toast('Зустріч підтверджено', 'ok'); UI.say('Мавка', `${nf(F.time)} діб польоту, швидкість удару ${nf(F.speed, 1)} км/с. Координати в пам’яті «Чумака».`); G.res.nav = clamp(1.1 - tries * .1 - hints * .05, .5, 1); G.res.speed = F.speed; G.res.days = F.time; await wait(4); win(); return; }
      Snd.bad(); UI.toast(F.vesta <= Nav.GAP && F.miss < Nav.MISS ? 'Зіткнення з Вестою' : `Промах ${nf(F.miss)} млн км`, 'bad'); await wait(1.8); hints++; hud.querySelector('.panel').style.visibility = ''; G.panelOn = true; S.ghost.visible = true; busy = false; calc(); UI.tip('Мавка', advice(), 8);
      if (tries >= 3) { const b = $('#nH'); b.textContent = 'Хай рахує Мавка'; b.onclick = () => { const s = Nav.solve(); Snd.ui(); sl.day.set(s.day); sl.dv.set(s.dv); sl.ang.set(s.ang); G.res.nav = .5; UI.tip('Мавка', 'Ось моє рішення. Вам лишається натиснути «Перевірити».', 6); }; }
    };
  });
  await fade(1); done = true; UI.clear();
}

/* ---------- 2. Буксирування крізь пояс ---------- */
const Belt = lazy(() => {
  const scene = new THREE.Scene(), cam = mkCam(58, .2, 5000), rear = new THREE.PerspectiveCamera(46, 1.6, .2, 3000); addSky(scene, new V3(.55, .3, -.78).normalize()); const sun = new V3(.55, .45, .35).normalize(); lights(scene, sun, 3, .5);
  const ship = makeShip(); scene.add(ship); const ceres = makeCeres(95); ceres.u.uSun.value.copy(sun); scene.add(ceres);
  const N = 42, rocks = rockGeos().map(g => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xa79482, roughness: 1 }), N); m.frustumCulled = false; scene.add(m); return m; });
  const far = new THREE.InstancedMesh(rockLow()[1], rocks[0].material, 260), M = new THREE.Object3D(), r = rng(6); for (let i = 0; i < 260; i++) { const a = r() * TAU, d = 130 + r() * 700; M.position.set(Math.cos(a) * d, Math.sin(a) * d * .35, -r() * 1500 + 250); M.rotation.set(r() * 6, r() * 6, 0); M.scale.setScalar(3 + 24 * r() ** 4); M.updateMatrix(); far.setMatrixAt(i, M.matrix); } far.frustumCulled = false; scene.add(far);
  const dg = new THREE.BufferGeometry(), dp = []; for (let i = 0; i < 700; i++) dp.push((r() - .5) * 180, (r() - .5) * 100, -r() * 400); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: .5, color: 0xd9b79a, map: softTex(), transparent: true, opacity: .6, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const gates = [...Array(4)].map(() => { const g = new THREE.Group(); g.r = mesh(Tor(9, .28, 8, 64), Glow(.3, 2, 2.4), 0, 0, 0, g); for (let i = 0; i < 4; i++) { const m = mesh(Box(.6, 2.2, .6), g.r.material, Math.cos(i * 1.571) * 9, Math.sin(i * 1.571) * 9, 0, g); m.rotation.z = i * 1.571 + 1.571; } g.r.material = g.r.material.clone(); g.children.forEach(c => c.material = g.r.material); scene.add(g); return g; });
  const tet = [...Array(6)].map((_, i) => { const m = mesh(Cyl(.035, .035, 1, 6, true), Glow(.4, 1.1, 1.4, { transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, scene); return m; });
  const eng = [...Array(12)].map((_, i) => { const g = glow([.5, .9, 1.8], 30, 1.1); ceres.add(g); const a = i / 12 * TAU, v = new V3(Math.cos(a) * .55, Math.sin(a) * .55, .82).normalize(); g.position.copy(v.multiplyScalar(1.04)); g.scale.setScalar(.25); return g; });
  const beam = mesh(Cyl(.16, .16, 1, 8, true), Glow(1, 5, 6, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, scene); beam.visible = false;
  const sp = new Sparks(scene, 600); const aim = mesh(Tor(1, .035, 6, 40), Glow(4, 1.2, .4, { transparent: true, depthTest: false }), 0, 0, 0, scene); aim.visible = false;
  return { scene, cam, rear, ship, ceres, rocks, far, dust, gates, tet, eng, beam, sp, aim, N, view: { scene, camera: cam } };
});
const _a = new V3(), _b = new V3(), _up = new V3(0, 1, 0);
function stretch(m, a, b) { m.position.copy(a).add(b).multiplyScalar(.5); _a.copy(b).sub(a); m.scale.y = _a.length(); m.quaternion.setFromUnitVectors(_up, _a.normalize()); }
async function stBelt() {
  const B = Belt(), { cam, ship, ceres } = B, CZ = 190; Snd.music('tense');
  const teth = (v = true) => B.tet.forEach((m, i) => { m.visible = v; const a = i / 6 * TAU; stretch(m, new V3(Math.cos(a) * .9, Math.sin(a) * .9, 2).add(ship.position), new V3(Math.cos(a) * 45, Math.sin(a) * 45, -83).add(ceres.position)); });
  const hide = v => { B.gates.forEach(g => g.visible = v); B.rocks.forEach(g => g.visible = v); B.aim.visible = B.beam.visible = false; };
  hide(false); ceres.position.set(0, 0, CZ); ship.position.set(0, 0, 0); ship.rotation.set(0, 0, 0); B.view.inset = null; B.eng.forEach(e => e.material.opacity = 0);
  await cine([
    { d: 9, view: B.view, cap: ['Мавка', 'Пояс астероїдів, 414 мільйонів кілометрів від Сонця. Дванадцять термоядерних штовхачів закріплено в кризі.'], on() { teth(false); ship.thrust(.1); }, up(k, t, dt) { ceres.rotation.y += dt * .03; cam.position.set(215 - k * 50, 44 - k * 10, 20 + k * 20); cam.lookAt(0, 0, 130); } },
    { d: 9, cap: ['Орест Вернигора', 'Запалюй. Рушаємо поволі, вона важить більше, ніж третина всього поясу.'], on() { Snd.boom(1.4); G.shake = .8; Snd.loop('rumble', .5); }, up(k, t) { teth(true); B.eng.forEach((e, i) => { const q = sm(i * .06, i * .06 + .1, k); e.material.opacity = q; e.scale.setScalar(.08 + q * (.2 + Math.random() * .05)); }); ship.thrust(k); cam.position.set(120 - k * 70, 24 + k * 10, CZ + 190 - k * 20); cam.lookAt(0, 0, CZ - 40 * k); } }
  ]);
  const inset = () => { const h = G.H * .23, w = h * 1.7; B.view.inset = { camera: B.rear, rect: { x: 16, y: G.H - h - 12, w, h } }; B.rear.aspect = w / h; B.rear.updateProjectionMatrix(); const e = $('.inset'); if (e) Object.assign(e.style, { left: '16px', top: G.H - h - 12 + 'px', width: w + 'px', height: h + 'px' }); };
  let first = true;
  for (; ;) {
    const NG = 16, SP = 250, LEN = NG * SP + 200, r = rng(77 + G.res.tries), gp = [...Array(NG)].map((_, i) => ({ x: i ? Math.sin(i * 1.15) * 19 * (.5 + .5 * r()) + (r() - .5) * 8 : 0, y: i ? Math.cos(i * 1.7) * 10 * (.4 + .6 * r()) : 0, z: -(i + 1) * SP, hit: 0 }));
    const R = []; for (let i = 0; i < 4 * B.N; i++) { const z = -160 - r() * (LEN - 160), s = r() < .2 ? 7 + r() * 6 : 2 + r() * 3.5; let x = (r() - .5) * 92, y = (r() - .5) * 56; if (i % 3 === 0 && s < 7) { const q = clamp(-z / SP - 1, 0, NG - 1.001), j = q | 0, a = gp[j], b = gp[j + 1]; x = lerp(a.x, b.x, q - j) + (r() - .5) * 9; y = lerp(a.y, b.y, q - j) + (r() - .5) * 8; } const gi = clamp(Math.round(-z / SP) - 1, 0, NG - 1), g = gp[gi]; if (Math.abs(z - g.z) < 45 && Math.hypot(x - g.x, y - g.y) < 12 + s) { x = g.x + 22 * Math.sign(x - g.x || 1); } R.push({ x, y, z, s, k: i % 4, i: i / 4 | 0, rx: r() * 6, ry: r() * 6, w: (r() - .5) * 1.2, vx: (r() - .5) * 2.4, hp: s > 7 ? 2 : 1, dead: 0 }); }
    let hull = 100, z = 0, vx = 0, vy = 0, px = 0, py = 0, cd = 0, got = 0, next = 0, inv = 0, end = 0, ovr = false, beamT = 0, t = 0; const M = new THREE.Object3D(), tv = new V3();
    hide(true); G.stickOn = true; UI.mode('play'); ceres.position.set(0, 0, CZ); let paused = true;
    hud.innerHTML = `<div class="goal"><h3>Вивід Церери з поясу</h3><p>Ведіть «Чумака» крізь кільця траєкторії</p></div><div class="gauges">${gauge('gH', 'Корпус', 'r')}${gauge('gT', 'Траєкторія')}${gauge('gD', 'Шлях', 'l')}</div><div class="inset">Церера, вид назад</div><button class="fire">Імпульс</button>`;
    UI.holdBtn($('.fire'), 'fire'); G.onResize = inset; inset();
    const loop = play(B.view, dt => {
      if (!paused) t += dt; const I = G.input, spd = paused ? 14 : end ? 60 : 62 + Math.min(1, z / LEN) * 26, d = spd * dt; if (!paused) z += d;
      vx += ((paused || end ? 0 : I.x) * 36 - vx) * Math.min(1, dt * 4); vy += ((paused || end ? 0 : I.y) * 27 - vy) * Math.min(1, dt * 4); px = clamp(px + vx * dt, -38, 38); py = clamp(py + vy * dt, -22, 22);
      ship.position.set(px, py, 0); ship.rotation.set(vy * .012, -vx * .008, -vx * .018); ship.thrust(.75 + .1 * Math.sin(t * 9)); Snd.loop('engine', .13 + Math.hypot(vx, vy) * .002); Snd.loop('rumble', .12);
      cam.position.lerp(tv.set(px * .82, py * .82 + 4.2, 17), Math.min(1, dt * 6)); cam.lookAt(px * .93, py * .93 + .8, -34);
      ceres.position.x += (px * .6 - ceres.position.x) * dt * .5; ceres.position.y += (py * .6 - ceres.position.y) * dt * .5; ceres.rotation.y += dt * .03; teth(); B.eng.forEach(e => e.scale.setScalar(.3 + Math.random() * .08)); B.rear.position.set(px * .5, py * .5 + 12, -30); B.rear.lookAt(ceres.position);
      const dp = B.dust.geometry.attributes.position; for (let i = 0; i < dp.count; i++) { let q = dp.getZ(i) + d * 1.3; if (q > 25) q -= 425; dp.setZ(i, q); } dp.needsUpdate = true; B.far.position.z = (z * .12) % 400;
      // кільця
      B.gates.forEach((g, i) => { const n = next + i, q = gp[n]; g.visible = !!q && !paused; if (q) { g.position.set(q.x, q.y, q.z + z); g.rotation.z += dt * (i ? .2 : .6); const c = g.r.material.color; i ? c.setRGB(.15, .6, .8) : c.setRGB(.7, 2.6, 2.2); } });
      if (next < NG && gp[next].z + z > 0) { const q = gp[next], ok = Math.hypot(px - q.x, py - q.y) < 9.6; if (ok) { got++; Snd.gate(got); B.sp.burst(new V3(q.x, q.y, -6), 30, 22, [.4, 2, 2.2], 1.3, .7); } else { Snd.bad(); UI.toast('Повз кільце', 'bad'); } next++; }
      // астероїди
      let best = null, bs = 1e9;
      for (const o of R) {
        if (!paused) { o.x += o.vx * dt; } o.rx += o.w * dt; const wz = o.z + z; if (o.dead || wz > 30 || wz < -900) { M.scale.setScalar(0); M.position.set(0, 0, 500); } else {
          M.position.set(o.x, o.y, wz); M.rotation.set(o.rx, o.ry, o.rx * .6); M.scale.setScalar(o.s);
          const dx = o.x - px, dy = o.y - py, l = Math.hypot(dx, dy); if (wz < -10 && wz > -260) { const s = l + -wz * .05 - o.s; if (l < 9 + o.s + -wz * .05 && s < bs) { bs = s; best = o; } }
          if (inv <= 0 && !end && !paused && Math.hypot(dx, dy, wz * .8) < o.s * .92 + 1.35) { o.dead = 1; inv = 1.1; const dm = Math.round(9 + o.s * 2.2); hull -= dm; G.shake = 1.5; Snd.hit(); Snd.boom(.7); UI.toast(`Удар! Корпус −${dm}%`, 'bad'); B.sp.burst(new V3(px, py, -2), 60, 26, [3, 1.1, .3], 1.6, 1); }
        } M.updateMatrix(); B.rocks[o.k].setMatrixAt(o.i, M.matrix);
      } B.rocks.forEach(m => m.instanceMatrix.needsUpdate = true); inv -= dt;
      B.aim.visible = !!best && !paused; if (best) { B.aim.position.set(best.x, best.y, best.z + z); B.aim.scale.setScalar(best.s * 1.45); B.aim.quaternion.copy(cam.quaternion); }
      // гравітаційний імпульс
      cd -= dt; beamT -= dt; if (I.fire && cd <= 0 && !paused && !end) { cd = .34; beamT = .09; Snd.laser(); const a = new V3(px, py, -3.6), b = best ? new V3(best.x, best.y, best.z + z) : new V3(px, py, -260); stretch(B.beam, a, b); if (best && --best.hp <= 0) { best.dead = 1; Snd.boom(.35 + best.s * .05); B.sp.burst(b, 46, 14 + best.s * 2, [2.6, 1.5, .8], 1.2 + best.s * .2, 1.1); } else if (best) B.sp.burst(b, 14, 10, [1, 2, 2.4], 1, .5); } B.beam.visible = beamT > 0;
      if (ship.position && Math.random() < .5) B.sp.emit(new V3(px, py, 4), new V3((Math.random() - .5) * 3, (Math.random() - .5) * 3, 24), [.15, .4, .9], 1.1, .5);
      setG('gH', hull / 100, Math.max(0, hull) + '%'); setG('gT', next ? got / next : 1, `${got} з ${next}`); setG('gD', z / LEN, nf(clamp(z / LEN) * 100) + '%'); B.sp.tick(dt, paused ? 0 : d / dt * .5);
      if (hull <= 0 && !end) { end = .01; ship.visible = false; Snd.boom(2); G.shake = 2.5; B.sp.burst(ship.position, 200, 34, [4, 1.7, .5], 2.6, 1.9); } if (z > LEN && !end) { end = .01; Snd.ok(); UI.toast(got >= NG * .5 ? 'Пояс пройдено' : 'Зійшли з траєкторії', got >= NG * .5 ? 'ok' : 'bad'); }
      if (end) { end += dt; if (end > 2.4) ovr = true; } return ovr;
    });
    fade(0, .5); if (first) { await UI.brief('Етап 2. Крізь пояс', 'Церера йде за «Чумаком» на тросах-променях. Кожне кільце — точка розрахованої траєкторії.', ['*Пройдіть щонайменше половину з 16 кілець і вбережіть корпус', 'Тягніть пальцем ліворуч, щоб керувати (або стрілки чи WASD)', 'Кнопка «Імпульс» (або пробіл) розбиває астероїд у прицілі'], 'Повний вперед'); first = false; } paused = false;
    await loop; ship.visible = true; await fade(1, .5); UI.clear(); hide(false);
    if (hull > 0 && got >= NG * .5) { G.res.hull = hull; G.res.gates = got / NG; break; }
    G.res.tries++; await fade(0, .3); await UI.choice(hull <= 0 ? '«Чумака» розбито' : 'Траєкторію втрачено', hull <= 0 ? 'Мавка відмотує симуляцію до входу в пояс. Бийте по великих каменях завчасно.' : 'Замало кілець, і Церера пройшла б повз Марс. Мавка повертає нас до входу в пояс.', ['Спробувати ще']); await fade(1, .3);
  }
  B.view.inset = null; Snd.quiet();
}

/* ---------- 3. Наведення на Олімп ---------- */
const marsSky = (scene, sun) => { addSky(scene, sun); };
const Far = lazy(() => { // спільна «орбітальна» сцена: наведення, катастрофа здалеку, фінал
  const scene = new THREE.Scene(), cam = mkCam(40, .05, 1500), sun = new V3(.9, .3, .38).normalize(); marsSky(scene, sun); lights(scene, sun, 3, .2);
  const mars = new Planet(10); mars.sun.copy(sun); scene.add(mars.g); const ceres = makeCeres(1.39); ceres.u.uSun.value.copy(sun); scene.add(ceres); const ship = makeShip(); ship.scale.setScalar(.07); scene.add(ship);
  const moon = mesh(rockGeos()[2], Mat(0x8a7466, { vertexColors: true, roughness: 1 }), 0, 0, 0, scene); moon.scale.setScalar(.22); let ph = 1;
  scene.userData.tick = (c, dt) => { ph += dt * .03; moon.position.set(Math.cos(ph) * 27, 2, Math.sin(ph) * 27); mars.tick(c, dt); ceres.u.uT.value += dt; };
  return { scene, cam, mars, ceres, ship, sun, moon, view: { scene, camera: cam } };
});
function resetMars(m) { m.set({ uSea: 0, uLava: 0, uReach: 1, uShock: 0, uBurn: 0, uGreen: 0, uMud: 0, uAlgK: 0, uCity: 0, uCrater: 0, uIce: 1, uAur: 0, uNear: 0, uRing: 1, uCov: 0, uAsh: 0, uGlow: 0, uBolt: 0 }).air('thin'); }
async function stAim() {
  const F = Far(), { cam, mars, ceres, ship } = F; resetMars(mars); Snd.music('calc'); F.hideFx && F.hideFx(); ceres.visible = ship.visible = true; ceres.scale.setScalar(1.39); ceres.u.uHeat.value = 0;
  const P = { lat: -12, ang: 30 }; let rot = 2.2, ok = false, paused = true, rel = 0, km = 0, lon0 = 74, orb = 1;
  const mk = new THREE.Group(), red = Glow(4, 1, .3, { depthTest: false, transparent: true }); mesh(Tor(.62, .035, 8, 48), red, 0, 0, 0, mk); mesh(Tor(.2, .03, 8, 32), red, 0, 0, 0, mk); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = mesh(Box(.34, .035, .035), red, Math.cos(a) * .76, Math.sin(a) * .76, 0, mk); b.rotation.z = a; } F.scene.add(mk);
  const oly = mesh(Tor(.95, .025, 8, 60), Glow(.5, 2.4, 1.6, { transparent: true }), 0, 0, 0, F.scene), ol = label('Олімп', .75, '#a8efbd'); F.scene.add(ol);
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(180), 3)); const arc = new THREE.Points(ag, new THREE.PointsMaterial({ size: .16, map: softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffa060 })); arc.frustumCulled = false; F.scene.add(arc);
  const D = new V3(), Lc = new V3(), O = new V3(), q = new THREE.Quaternion(), C0 = new V3(-10.5, 7.5, 13);
  const w = (id, t, g) => { const e = $('#' + id); if (e) { e.textContent = t; e.className = g ? 'good' : 'bad'; } };
  const run = play(F.view, dt => {
    dirLL(P.lat, lon0, D); mars.g.quaternion.identity(); mars.g.rotation.y = rot; mars.g.updateMatrixWorld(); q.copy(mars.g.quaternion); O.copy(OLY).applyQuaternion(q); Lc.copy(D).applyQuaternion(q.invert());
    km = Math.acos(clamp(Lc.dot(OLY), -1, 1)) * 3390; let dl = Math.atan2(Math.sin(lon0 - 226.2), 0); dl = ((toLL(Lc)[1] - 226.2 + 540) % 360) - 180;
    if (!rel) rot += dt * (Math.abs(dl) < 34 ? .075 : .55) * (paused ? .5 : 1); if (Math.abs(dl) < .6 && Math.abs(P.lat - 18.65) < 4) orb = 1;
    cam.position.set(4.5, 5.2, 29.5); cam.lookAt(0, .4, 0); if (G.panelOn) cam.setViewOffset(G.W, G.H, G.W * .2, 0, G.W, G.H); else cam.clearViewOffset();
    mk.position.copy(D).multiplyScalar(10.35); mk.quaternion.setFromUnitVectors(new V3(0, 0, 1), D); oly.position.copy(O).multiplyScalar(10.3); oly.quaternion.setFromUnitVectors(new V3(0, 0, 1), O); const vis = O.dot(_a.copy(cam.position).normalize()) > .25; oly.visible = ol.visible = vis && !rel; ol.position.copy(O).multiplyScalar(10.6).add(_b.set(0, 1.25, 0)); mk.visible = arc.visible = !rel && !paused;
    const good = km < 300 && P.ang >= 45 && P.ang <= 60; red.color.setRGB(...(km < 300 ? [.6, 4, 1.4] : [4, 1, .3]));
    const ca = ceres.position; if (!rel) ca.copy(C0); ceres.rotation.y += dt * .1; ship.position.copy(ca).add(_a.set(1.9, -.4, 1)); ship.rotation.set(0, .9, 0); ship.thrust(.25);
    const pa = ag.attributes.position, tilt = P.ang / 90, mid = new V3().copy(D).multiplyScalar(lerp(11, 21, tilt)).add(C0).multiplyScalar(.55); for (let i = 0; i < 60; i++) { const k = (i + (G.time * 3) % 1) / 60, a = (1 - k) ** 2, b = 2 * k * (1 - k), c = k * k; pa.setXYZ(i, C0.x * a + mid.x * b + D.x * 10.2 * c, C0.y * a + mid.y * b + D.y * 10.2 * c, C0.z * a + mid.z * b + D.z * 10.2 * c); } pa.needsUpdate = true;
    w('aK', nf(km) + ' км', km < 300); w('aA', P.ang >= 45 && P.ang <= 60 ? 'у нормі' : P.ang < 45 ? 'рикошет' : 'розкол кори', P.ang >= 45 && P.ang <= 60); w('aE', nf(.5 * 9.38e20 * ((G.res.speed || 7.3) * 1000) ** 2 / 1e28, 2) + '·10²⁸ Дж', true); const b = $('#aGo'); if (b) b.style.background = good ? 'var(--life)' : ''; return ok;
  }); fade(0, .6);
  await UI.brief('Етап 3. Ціль — Олімп', `${nf(G.res.days || 470)} діб позаду. Марс під нами, а його найбільший вулкан раз на оберт проходить під точкою удару. Скиньте Цереру саме тоді.`, ['*Виставте широту Олімпу: 18,65° пн. ш.', '*Кут входу 45–60°: удар має пробити кору над магмою, а не розколоти планету', 'Коли приціл накриє зелене коло, тисніть «Відчепити»'], 'Навести'); paused = false;
  UI.mode('play pan'); G.panelOn = true; hud.innerHTML = `<div class="goal"><h3>Наведення на Олімп</h3><p>Промах не більше 300 км</p></div><div class="panel"><div class="sls"></div><div class="read"><div><span>До кальдери</span><b id="aK"></b></div><div><span>Кут</span><b id="aA"></b></div></div><div class="read" style="grid-template-columns:1fr"><div><span>Енергія удару</span><b id="aE"></b></div></div><button class="go" id="aGo">Відчепити Цереру</button></div>`;
  $('.sls').append(UI.slider({ label: 'Широта точки удару', min: -40, max: 50, step: .5, val: P.lat, fmt: v => nf(Math.abs(v), 1) + (v < 0 ? '° пд.' : '° пн.'), on: v => P.lat = v }), UI.slider({ label: 'Кут входу', min: 10, max: 85, step: 1, val: P.ang, zone: [45, 60], fmt: v => v + '°', on: v => P.ang = v }));
  UI.tip('Мавка', 'Планета обертається. Виставте широту й кут, а потім чекайте на Олімп.', 7);
  await new Promise(res => { $('#aGo').onclick = () => { if (rel) return; if (P.ang < 45 || P.ang > 60) { Snd.bad(); return UI.tip('Мавка', P.ang < 45 ? 'Замало. Церера черкне поверхню й відлетить. Крутіше.' : 'Забагато. Кора трісне по всій планеті. Пологіше.', 5); } if (km > 300) { Snd.bad(); return UI.tip('Мавка', `Замок не відкрию: промах ${nf(km)} км. ${Math.abs(P.lat - 18.65) > 4 ? 'Спершу виправте широту.' : 'Чекаймо на Олімп.'}`, 5); } rel = 1; res(); }; });
  G.res.km = Math.round(km); G.res.angle = P.ang; Snd.clamp(); G.shake = .5; UI.toast(km < 120 ? 'Точно в кальдеру!' : 'Церера вільна!', 'ok'); UI.say('Орест Вернигора', 'Прощавай, крижана. Дай їм море.');
  hud.innerHTML = ''; G.panelOn = false; await tween(4, k => { ceres.position.copy(C0).lerp(_b.copy(D).multiplyScalar(13), k * k * .35); }); await fade(1, .7); ok = true; F.scene.remove(mk, oly, ol, arc); UI.clear();
}

/* ---------- 4. Посів ціанобактерій ---------- */
const Low = lazy(() => {
  const scene = new THREE.Scene(), cam = mkCam(56, .02, 800), sun = ANTI.clone().add(new V3(.35, .45, .2)).normalize(); addSky(scene, sun); lights(scene, sun, 3, .5);
  const mars = new Planet(50); mars.sun.copy(sun); scene.add(mars.g); const ship = makeShip(); ship.scale.setScalar(.2); scene.add(ship); const sp = new Sparks(scene, 500);
  const storms = [[-38, 62], [34, 62], [-48, 88], [48, 20], [22, 84]].map(([a, b]) => { const g = new THREE.Group(), d = dirLL(a, b); for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: 0x3a3437, transparent: true, depthWrite: false, opacity: .8 })), q = i * 2.4, r = Math.sqrt(i) * .9; m.position.set(Math.cos(q) * r, .3 + Math.random() * .9, Math.sin(q) * r); m.scale.setScalar(3.4); g.add(m); } const f = glow([.7, .9, 1.6], 7, 3); f.position.y = .8; g.add(f); g.fl = f; g.position.copy(d).multiplyScalar(51.6); g.quaternion.setFromUnitVectors(_up, d); g.d = d; scene.add(g); return g; });
  scene.userData.tick = (c, dt) => { mars.tick(c, dt); sp.tick(dt); for (const s of storms) s.fl.material.opacity = Math.random() < .06 ? 1 : s.fl.material.opacity * .8; };
  return { scene, cam, mars, ship, sp, storms, view: { scene, camera: cam } };
});
const SEA = .545;
const floodMars = (m, o = {}) => m.set({ uSea: SEA, uMud: .4, uCov: .3, uAsh: .8, uLava: .55, uReach: 1.1, uGlow: .6, uBurn: .9, uShock: 2.1, uRing: 0, uCrater: .17, uIce: .2, uAlgK: 1, uNear: 0, uBolt: .4, ...o }).air('wet');
async function stAlgae() {
  const L = Low(), { cam, mars, ship } = L; resetMars(mars); floodMars(mars, { uCov: .1, uNear: 1, uMud: .28, uBolt: 0 }); mars.u.uAir.value = .55; mars.u.uK.value = .7; Snd.music('hope'); Snd.loop('wind', .03);
  const pts = []; for (let i = 0; i < 2600; i++) { const y = 1 - 2 * (i + .5) / 2600, a = i * 2.39996, r = Math.sqrt(1 - y * y), v = new V3(Math.cos(a) * r, y, Math.sin(a) * r); if (v.dot(ANTI) > .12 && heightAt(v) < SEA - .005) pts.push({ v, on: false }); }
  const e1 = new V3().crossVectors(_up, ANTI).normalize(), e2 = new V3().crossVectors(ANTI, e1);
  let first = true;
  for (; ;) {
    Algae.clear(); pts.forEach(p => p.on = false); const p = ANTI.clone().addScaledVector(e2, -.85).normalize(), h = e2.clone().addScaledVector(p, -e2.dot(p)).normalize(), rt = new V3();
    let tank = 100, time = 90, got = 0, paused = true, over = false, t = 0, yaw = 0, hitT = 0, dab = 0, ended = 0; const need = .5;
    G.stickOn = true; UI.mode('play'); hud.innerHTML = `<div class="goal"><h3>Посів життя</h3><p>Засійте половину моря на східній півкулі</p></div><div class="gauges">${gauge('sC', 'Засіяно', 'l')}${gauge('sT', 'Бактерії')}${gauge('sQ', 'Час', 'r')}</div><canvas class="map" width="220" height="220"></canvas><button class="fire life">Сіяти</button>`; UI.holdBtn($('.fire'), 'fire');
    G.seed = { pts, p, h }; const map = $('.map'), mx = map.getContext('2d'), sz = () => { const s = Math.round(G.H * .33); map.style.width = map.style.height = s + 'px'; }; G.onResize = sz; sz(); let mt = 0;
    const drawMap = () => { mx.clearRect(0, 0, 220, 220); mx.fillStyle = '#7a3b20'; mx.beginPath(); mx.arc(110, 110, 108, 0, TAU); mx.fill(); for (const q of pts) { mx.fillStyle = q.on ? '#57d989' : '#17516b'; mx.fillRect(106 - q.v.dot(e1) * -108, 106 - q.v.dot(e2) * 108, 9, 9); } for (const s of L.storms) { mx.fillStyle = 'rgba(25,20,24,.85)'; mx.beginPath(); mx.arc(110 + s.d.dot(e1) * 108, 110 - s.d.dot(e2) * 108, 9, 0, TAU); mx.fill(); } const f = p.dot(ANTI) > 0, a = [110 + p.dot(e1) * 108, 110 - p.dot(e2) * 108], b = [h.dot(e1), -h.dot(e2)], l = Math.hypot(...b) || 1; mx.save(); mx.translate(...a); mx.rotate(Math.atan2(b[0] / l, -b[1] / l)); mx.fillStyle = f ? '#fff' : '#ff9670'; mx.beginPath(); mx.moveTo(0, -13); mx.lineTo(9, 9); mx.lineTo(-9, 9); mx.fill(); mx.restore(); };
    const loop = play(L.view, dt => {
      t += dt; const I = G.input, live = !paused && !ended; if (live) time -= dt; yaw += ((live ? I.x : 0) * 1.05 - yaw) * Math.min(1, dt * 4); rt.crossVectors(h, p).normalize(); h.applyAxisAngle(p, -yaw * dt); const sp = (paused ? .04 : .165 + I.y * .05) * dt; p.addScaledVector(h, sp).normalize(); h.addScaledVector(p, -h.dot(p)).normalize(); rt.crossVectors(h, p).normalize();
      const alt = 54.2; ship.position.copy(p).multiplyScalar(alt); ship.up.copy(p); ship.lookAt(_a.copy(ship.position).sub(h)); ship.rotateZ(-yaw * .5); ship.thrust(.5 + I.y * .3); Snd.loop('engine', .09 + I.y * .03);
      cam.up.copy(p); cam.position.copy(ship.position).addScaledVector(h, -4.6).addScaledVector(p, 2).addScaledVector(rt, -yaw * .5); cam.lookAt(_b.copy(ship.position).addScaledVector(h, 5).addScaledVector(p, -1.2));
      if (live && I.fire && tank > 0) { tank = Math.max(0, tank - dt * 1.5); dab -= dt; const water = heightAt(p) < SEA; for (let i = 0; i < 2; i++) { _a.copy(ship.position).addScaledVector(rt, (Math.random() - .5) * 1.4); L.sp.emit(_a, _b.copy(p).multiplyScalar(-4.5).addScaledVector(h, 5), water ? [.3, 2, .8] : [1, .7, .4], .28, 1, .7); } if (dab <= 0) { dab = .12; Algae.dab(p, .2, .34); Snd.drop(); for (const q of pts) if (!q.on && q.v.dot(p) > .985) { q.on = true; got++; } } }
      hitT -= dt; for (const s of L.storms) if (hitT < 0 && live && s.d.dot(p) > .9968) { hitT = 2.5; tank = Math.max(0, tank - 5); G.shake = 1.1; Snd.thunder(); UI.toast('Гроза! Бактерії −5%', 'bad'); }
      if (live && p.dot(ANTI) < -.1 && !(UI.tipT > 0)) UI.tip('Мавка', 'Ми над палаючим боком. Розвертайтеся до круглої карти.', 3); const c = got / pts.length; setG('sC', c / need, nf(c * 100) + '%'); setG('sT', tank / 100, nf(Math.abs(tank)) + '%'); setG('sQ', time / 90, nf(Math.max(0, time)) + ' с'); if ((mt -= dt) < 0) { mt = .12; drawMap(); }
      if (live && (time <= 0 || tank <= 0 || c > .9)) { ended = .01; c >= need ? (Snd.ok(), UI.toast('Море ожило', 'ok')) : Snd.bad(); } if (ended) { ended += dt; over = ended > 2; } return over;
    }); fade(0, .6);
    if (first) { await UI.brief('Етап 4. Посів', 'Половина Марса кипить лавою, а на протилежному боці вже плещеться тепле море. Ціанобактерії з баків «Чумака» почнуть робити з вуглекислоти кисень.', ['*Засійте половину моря за 90 секунд', 'Тримайте «Сіяти» (або пробіл) над водою. Над сушею бактерії марнуються', 'Кермуйте пальцем ліворуч. Кругла карта показує воду, темні плями — грози'], 'Сіяти життя'); first = false; } paused = false; await loop; const c = got / pts.length; await fade(1, .5); UI.clear(); cam.up.set(0, 1, 0);
    if (c >= need) { G.res.cover = Math.round(c * 100); break; } await fade(0, .3); await UI.choice('Замало життя', `Засіяно ${nf(c * 100)}% моря, а колонії потрібно щонайменше 50%. У резервних баках є ще одна порція.`, ['Засіяти ще раз']); await fade(1, .3);
  } Snd.quiet();
}

/* ---------- 5. Повернення ---------- */
async function stHome() {
  const F = Far(), fs = F.ship; resetMars(F.mars); floodMars(F.mars); Algae.auto(); F.hideFx && F.hideFx(); F.ceres.visible = false; fs.visible = true; Snd.music('space'); F.mars.g.rotation.y = -1.9; const C = F.cam;
  await cine([{ d: 9, view: F.view, cap: ['Орест Вернигора', 'Глянь, Мавко. Він уже не рудий.'], cap2: ['Мавка', 'Колонії діляться кожні вісім годин. Далі вони впораються без нас. Курс додому.'], up(k, t) { fs.position.set(2 - k * 1.4, .6 + k * .5, 20 + k * 5.2); fs.rotation.set(0, Math.PI - .25, 0); fs.thrust(.6); C.position.set(2.2, 1.6, 27); C.lookAt(-1, .4, 8); F.mars.g.rotation.y = -1.9 + k * .15; } }]);
  const o = Orbit(), { cam, ship, sp } = o; o.rings.visible = true; ship.visible = true; let first = true, bumps = 0; Snd.music('calc');
  for (; ;) {
    const p = new V3((Math.random() < .5 ? -1 : 1) * 11, 6, 104), v = new V3(0, 0, 0); let paused = true, res = 0, over = false, ended = 0; G.stickOn = true; UI.mode('play');
    hud.innerHTML = `<div class="goal"><h3>Стикування з «Хортицею»</h3><p>Торкнутися порту повільніше 3 м/с</p></div><div class="gauges">${gauge('dD', 'До порту')}${gauge('dV', 'Швидкість', 'r')}${gauge('dO', 'Відхилення', 'l')}</div><div class="ret"><i></i></div><button class="fire two">Вперед</button><button class="fire">Гальмо</button>`; const [fw, br] = hud.querySelectorAll('.fire'); UI.holdBtn(fw, 'alt'); UI.holdBtn(br, 'fire');
    const loop = play(o.view, dt => {
      const I = G.input; if (!paused && !ended) { v.x += I.x * 3.4 * dt; v.y += I.y * 3.4 * dt; if (!I.x) v.x *= Math.exp(-dt * .9); if (!I.y) v.y *= Math.exp(-dt * .9); if (I.alt) v.z -= 4.5 * dt; if (I.fire) v.z = Math.min(0, v.z + 5 * dt); v.z = Math.max(-14, v.z); p.addScaledVector(v, dt); p.x = clamp(p.x, -24, 24); p.y = clamp(p.y, -16, 16);
        for (const [c, x, y] of [[I.x > .2, -1, 0], [I.x < -.2, 1, 0], [I.y > .2, 0, -1], [I.y < -.2, 0, 1]]) if (c && Math.random() < .6) sp.emit(_a.set(p.x + x, p.y + y, p.z - 1), _b.set(x * 9, y * 9, 0), [.8, .9, 1], .5, .35, 1); }
      const dst = p.z - 9.9, off = Math.hypot(p.x, p.y), sv = -v.z; ship.position.copy(p); ship.rotation.set(v.y * .03, -v.x * .03, -v.x * .05); ship.thrust(I.alt && !ended ? .8 : .06); Snd.loop('engine', I.alt && !ended ? .14 : .03); Snd.loop('wind', I.fire || I.x || I.y ? .03 : 0);
      cam.position.lerp(_a.set(p.x * .9, p.y * .9 + 2.6, p.z + 12.5), Math.min(1, dt * 5)); cam.lookAt(p.x * .6, p.y * .6, p.z - 30); for (const r of o.rings.children) r.material.opacity = .25 + .6 * (Math.sin(G.time * 4 + r.userData.i) > 0);
      setG('dD', dst / 95, nf(Math.max(0, dst), 0) + ' м'); setG('dV', sv / 14, nf(sv, 1) + ' м/с'); setG('dO', 1 - off / 12, nf(off, 1) + ' м'); const rr = $('.ret'); if (rr) { rr.className = 'ret' + (off < 1.3 ? ' ok' : ''); $('i', rr).style.transform = `translate(${clamp(-p.x / 12, -1, 1) * 4}em,${clamp(p.y / 12, -1, 1) * 4}em)`; rr.style.opacity = dst > 25 ? .55 : .9; }
      if (!ended && dst <= 0) { if (off < 1.3 && sv <= 3.05) { res = 1; ended = .01; v.set(0, 0, 0); Snd.clamp(); Snd.ok(); UI.toast('Стикування!', 'ok'); } else { bumps++; G.shake = 1.4; Snd.hit(); sp.burst(_a.set(p.x, p.y, p.z - 3), 50, 12, [3, 1.5, .5], .7, .8); UI.toast(off >= 1.3 ? 'Повз порт' : 'Зашвидко!', 'bad'); p.z = 11; v.z = 7; if (bumps > 6) { res = 1; } } } if (v.z > 0) v.z *= Math.exp(-dt * .55), v.z < .3 && (v.z = 0);
      if (bumps > 6 && !ended) { ended = .01; UI.tip('Мавка', 'Дозвольте, капітане, далі я сама.', 3); } if (ended) { ended += dt; p.lerp(_a.set(0, 0, 9.9), dt * 2); over = ended > 2.6; } return over;
    }); cam.position.set(p.x, p.y + 3, p.z + 14); fade(0, .6);
    if (first) { await UI.brief('Етап 5. Додому', 'Земля. Після трьох років у темряві вона здається неправдоподібно блакитною. Лишилося м’яко причалити.', ['*Заведіть «Чумака» в порт «Хортиці» не швидше 3 м/с', 'Палець ліворуч (або стрілки) зсуває корабель. Зведіть точку в центр кола', '«Вперед» (Shift) розганяє, «Гальмо» (пробіл) спиняє'], 'Захід на стикування'); first = false; } paused = false; await loop; if (res) break;
  } G.res.dock = clamp(1 - bumps * .15, .2, 1); UI.say('Мавка', 'Ласкаво просимо додому, капітане. Місію завершено.'); await wait(3.4); await fade(1, .8); UI.clear(); Snd.quiet();
}
