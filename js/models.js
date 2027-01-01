// Моделі з примітивів: буксир «Чумак», станція «Хортиця», люди, роботи, поселення.
const Mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, metalness: .1, ...o });
const Glow = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
function mesh(geo, mat, x = 0, y = 0, z = 0, p) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p && p.add(m); return m; }
const Box = (a, b, c) => new THREE.BoxGeometry(a, b, c), Cyl = (a, b, h, s = 20, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o), Sph = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b), Cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14), Tor = (R, r, a = 12, b = 48) => new THREE.TorusGeometry(R, r, a, b);
function paint(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const hullTex = lazy(() => paint(512, 256, (x, w, h) => {
  x.fillStyle = '#d8d3c8'; x.fillRect(0, 0, w, h); const r = rng(2);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() < .5 ? '60,50,45' : '255,255,255'},${r() * .16})`; x.fillRect(r() * w | 0, r() * h | 0, 20 + r() * 90, 12 + r() * 40); }
  x.strokeStyle = 'rgba(50,40,36,.55)'; for (let i = 0; i <= 8; i++) { x.strokeRect(i * 64, -2, 64, h + 4); x.strokeRect(-2, i * 32, w + 4, 32); }
}, [1, 1]));
const solarTex = lazy(() => paint(256, 128, (x, w, h) => { x.fillStyle = '#14264f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8fa8cf'; x.lineWidth = 1.5; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); } for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } }));
function signTex(t, bg, fg) { return paint(512, 96, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = '900 66px "Exo 2","Segoe UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 4); }); }

function makeShip() { // ніс дивиться в −z, довжина ≈ 7
  const g = new THREE.Group(), hull = Mat(0xffffff, { map: hullTex(), metalness: .35, roughness: .5 }), dark = Mat(0x2b2724, { metalness: .6, roughness: .5 }), rust = Mat(0xb5451c, { roughness: .55 }), blue = Mat(0x1f5fc4), yel = Mat(0xf2c12e);
  const rz = (m) => { m.rotation.x = Math.PI / 2; return m; };
  rz(mesh(Cyl(.72, .95, 1.9, 28), hull, 0, 0, -2.2, g)); const nose = mesh(Sph(.72, 28, 18), hull, 0, 0, -3.15, g); nose.scale.z = 1.05;
  const win = mesh(Tor(.66, .1, 8, 30), Glow(.5, 1.5, 1.8), 0, .02, -3.3, g); win.scale.z = 1.8; const wm = mesh(Tor(.7, .07, 8, 30), dark, 0, 0, -3.12, g); wm.scale.z = 2;
  rz(mesh(Cyl(.955, .955, .16, 28), blue, 0, 0, -1.55, g)); rz(mesh(Cyl(.965, .965, .16, 28), yel, 0, 0, -1.38, g));
  const sg = mesh(new THREE.PlaneGeometry(1.5, .28), new THREE.MeshStandardMaterial({ map: signTex('ЧУМАК', '#b5451c', '#f6ead8') }), 0, .9, -2.25, g); sg.rotation.set(-Math.PI / 2 - .12, 0, Math.PI / 2);
  rz(mesh(Cyl(.24, .24, 3.6, 12), dark, 0, 0, .3, g));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; for (const z of [-.6, .55]) { rz(mesh(Cap(.4, .35), Mat(0x1d5a38, { emissive: 0x2fd46e, emissiveIntensity: .55, roughness: .25 }), Math.cos(a) * .72, Math.sin(a) * .72, z, g)); rz(mesh(Tor(.41, .035, 6, 20), hull, Math.cos(a) * .72, Math.sin(a) * .72, z, g)).rotation.x = 0; } mesh(Box(.07, .07, 3.4), dark, Math.cos(a + .78) * .5, Math.sin(a + .78) * .5, .3, g); }
  rz(mesh(Cyl(.95, .8, .9, 24), rust, 0, 0, 1.75, g)); rz(mesh(Cyl(1, 1, .18, 24), dark, 0, 0, 2.2, g));
  const pan = new THREE.MeshStandardMaterial({ map: solarTex(), metalness: .4, roughness: .35, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { mesh(Box(1.5, .06, .1), dark, s * 1.4, 0, 1.3, g); const p = mesh(Box(2.6, .04, 1.15), pan, s * 3, 0, 1.3, g); p.rotation.z = s * .12; mesh(Sph(.06), s < 0 ? Glow(4, .2, .1) : Glow(.2, 4, .6), s * 4.32, .17, 1.3, g); }
  const fl = g.flames = [], fm = Glow(.7, 1.7, 3.6, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8 });
  for (const [x, y] of [[-.45, .45], [.45, .45], [-.45, -.45], [.45, -.45]]) {
    const n = mesh(Cyl(.17, .36, .6, 18, true), Mat(0x3a332f, { metalness: .8, roughness: .35, side: THREE.DoubleSide }), x, y, 2.5, g); n.rotation.x = -Math.PI / 2;
    const gF = Cyl(.27, .01, 1, 14, true); gF.translate(0, -.5, 0); const f = mesh(gF, fm, x, y, 2.75, g); f.rotation.x = -Math.PI / 2; fl.push(f);
  }
  const gl = g.glow = glow([.5, 1, 2], 4, 1.2); gl.position.z = 3.1; g.add(gl);
  g.thrust = k => { for (const f of fl) f.scale.set(1, (.3 + k * 3.2) * (.85 + Math.random() * .3), 1); gl.material.opacity = .15 + k * .85; gl.scale.setScalar(2 + k * 3); };
  g.thrust(.3); return g;
}
function makeStation() { // «Хортиця»: стикувальний порт дивиться в +z
  const g = new THREE.Group(), hull = Mat(0xffffff, { map: hullTex(), metalness: .3 }), dark = Mat(0x36312e, { metalness: .6 }), gold = Mat(0xc98f35, { metalness: .7, roughness: .35 });
  const ring = g.ring = new THREE.Group(); g.add(ring); mesh(Tor(15, 1.6, 18, 90), hull, 0, 0, 0, ring); mesh(Tor(15, 1.64, 6, 90), dark, 0, 0, 0, ring).scale.z = .35;
  const wins = new THREE.InstancedMesh(Box(.5, .35, .1), Glow(2.4, 1.7, .8), 120), M = new THREE.Object3D();
  for (let i = 0; i < 120; i++) { const a = i / 60 * TAU, s = i < 60 ? 1 : -1; M.position.set(Math.cos(a) * 15.3, Math.sin(a) * 15.3, s * 1.58); M.rotation.z = a; M.updateMatrix(); wins.setMatrixAt(i, M.matrix); } ring.add(wins);
  for (let i = 0; i < 4; i++) { const s = mesh(Cyl(.5, .5, 13, 12), hull, 0, 0, 0, ring), a = i * Math.PI / 2; s.position.set(Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0); s.rotation.z = a + Math.PI / 2; }
  const core = mesh(Cyl(2.4, 2.4, 14, 32), hull, 0, 0, -3, g); core.rotation.x = Math.PI / 2; mesh(Cyl(2.9, 2.9, 1.6, 32), gold, 0, 0, 1, g).rotation.x = Math.PI / 2;
  const sg = mesh(Cyl(2.44, 2.44, 1.5, 48, true, 0), new THREE.MeshStandardMaterial({ map: (() => { const t = signTex('ХОРТИЦЯ', '#1f5fc4', '#f2c12e'); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return t; })() }), 0, 0, -6, g); sg.rotation.x = Math.PI / 2;
  const port = mesh(Cyl(1.5, 1.9, 2, 32, true), dark, 0, 0, 5, g); port.rotation.x = Math.PI / 2; port.material.side = THREE.DoubleSide; g.port = mesh(Tor(1.55, .12, 10, 40), Glow(.4, 3, 1), 0, 0, 6, g); mesh(new THREE.CircleGeometry(1.5, 32), Glow(.25, .5, .4), 0, 0, 4.4, g);
  const pan = new THREE.MeshStandardMaterial({ map: solarTex(), metalness: .4, roughness: .3, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { mesh(Cyl(.25, .25, 34, 8), dark, 0, s * 20, -8, g); for (const x of [-1, 1]) for (const k of [0, 1]) mesh(Box(9, 7, .12), pan, x * 5.2, s * (26 + k * 7.6), -8, g); }
  const dish = mesh(new THREE.SphereGeometry(2.2, 24, 10, 0, TAU, 0, 1), Mat(0xeeeeee, { side: THREE.DoubleSide }), 0, 0, -12, g); dish.rotation.x = Math.PI / 2; return g;
}
function lights(scene, sun, k = 3, amb = .25, col = 0xfff2e0) { const d = new THREE.DirectionalLight(col, k); d.position.copy(sun).multiplyScalar(100); scene.add(d, d.target); const h = new THREE.HemisphereLight(0x8fa0c0, 0x4a2a1c, amb); scene.add(h); return { d, h }; }

/* ---------- люди й роботи (зріст ≈ 1,75) ---------- */
function walk(f, ph, k = 1) { const s = Math.sin(ph); f.legs[0].rotation.x = s * .55 * k; f.legs[1].rotation.x = -s * .55 * k; f.legs[0].low.rotation.x = Math.max(0, Math.cos(ph)) * .8 * k; f.legs[1].low.rotation.x = Math.max(0, -Math.cos(ph)) * .8 * k; f.arms[0].rotation.x = -s * .45 * k; f.arms[1].rotation.x = s * .45 * k; f.arms.forEach(a => a.low.rotation.x = -.35); f.hip.position.y = (f.hy || (f.hy = f.hip.position.y)) + Math.abs(Math.cos(ph)) * .03 * k; }
function sit(f) { f.hip.position.y = .5; for (const l of f.legs) { l.rotation.x = -1.5; l.low.rotation.x = 1.45; } }
