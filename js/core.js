// Ядро: розкладка екрана, рендер з bloom, ввід, інтерфейс, сцени-«кіно».
const TAU = Math.PI * 2, V3 = THREE.Vector3;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = k => k * k * (3 - 2 * k);
const $ = (s, r = document) => r.querySelector(s);
const nf = (x, d = 0) => x.toLocaleString('uk-UA', { minimumFractionDigits: d, maximumFractionDigits: d });
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const app = $('#app'), hud = $('#hud'), screenEl = $('#screen');
const G = {
  W: 800, H: 450, rot: false, time: 0, view: null, upd: null, tweens: [], shake: 0,
  input: { x: 0, y: 0, fire: false, alt: false }, stickOn: false, drag: null,
  res: { tries: 1, nav: 1, hull: 100, gates: 1, km: 120, angle: 52, cover: 70, dock: 1 }
};

/* ---------- рендер ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; // тінь кидає лише світло у фіналі
const coarse = matchMedia('(pointer:coarse)').matches;
G.pr = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);

const Post = (() => {
  const canFloat = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
  const type = canFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u, extra) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
  const down = mk(`uniform sampler2D t;uniform vec2 px;uniform float first;
    vec3 s(vec2 o){return min(texture2D(t,v+o*px).rgb,vec3(30.));}
    void main(){vec3 c=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25;
    if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.6,l);}gl_FragColor=vec4(c,1.);}`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = mk(`uniform sampler2D t;uniform vec2 px;
    void main(){vec3 c=texture2D(t,v).rgb*4.;
    c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*2.;
    c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb;
    gl_FragColor=vec4(c/16.,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } },
    { blending: THREE.AdditiveBlending, transparent: true });
  const fin = mk(`uniform sampler2D t,b;uniform float bloom,fade,white,expo,tm,ca;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
    void main(){vec2 d=v-.5;vec3 c;
    if(ca>.0005){c=vec3(texture2D(t,v+d*ca).r,texture2D(t,v).g,texture2D(t,v-d*ca).b);}else c=texture2D(t,v).rgb;
    c+=texture2D(b,v).rgb*bloom;c*=expo*(1.-dot(d,d)*.75);c+=white*vec3(1.,.93,.82)*6.;
    c=aces(c);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055,step(.0031308,c));
    c+=(h(v*900.+tm)-.5)*.022;gl_FragColor=vec4(c*(1.-fade),1.);}`,
    { t: { value: null }, b: { value: null }, bloom: { value: .42 }, fade: { value: 1 }, white: { value: 0 }, expo: { value: 1 }, tm: { value: 0 }, ca: { value: 0 } });
  let main, mips = [];
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
  return {
    u: fin.uniforms, canFloat,
    size() {
      const w = Math.max(2, Math.round(G.W * G.pr)), h = Math.max(2, Math.round(G.H * G.pr));
      main && main.dispose(); mips.forEach(m => m.dispose()); mips = [];
      main = new THREE.WebGLRenderTarget(w, h, { type, samples: G.pr > 1.6 ? 2 : 4 });
      for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && b > 4; i++, a >>= 1, b >>= 1)
        mips.push(new THREE.WebGLRenderTarget(a, b, { type, depthBuffer: false }));
    },
    render(view) {
      renderer.setRenderTarget(main); renderer.autoClear = true;
      main.scissorTest = false; main.viewport.set(0, 0, main.width, main.height);
      renderer.setRenderTarget(main); renderer.render(view.scene, view.camera);
      if (view.inset) { // дзеркало заднього виду: малюємо в той самий буфер
        const r = view.inset.rect, p = G.pr;
        main.viewport.set(r.x * p, (G.H - r.y - r.h) * p, r.w * p, r.h * p);
        main.scissor.copy(main.viewport); main.scissorTest = true;
        renderer.setRenderTarget(main); renderer.render(view.scene, view.inset.camera);
        main.scissorTest = false; main.viewport.set(0, 0, main.width, main.height);
      }
      renderer.autoClear = false;
      let src = main;
      mips.forEach((m, i) => {
        down.uniforms.t.value = src.texture; down.uniforms.px.value.set(.5 / m.width, .5 / m.height);
        down.uniforms.first.value = i ? 0 : 1; pass(down, m); src = m;
      });
      for (let i = mips.length - 1; i > 0; i--) {
        up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); pass(up, mips[i - 1]);
      }
      fin.uniforms.t.value = main.texture; fin.uniforms.b.value = mips[0].texture; fin.uniforms.tm.value = G.time % 10;
      pass(fin, null); renderer.autoClear = true;
    }
  };
})();

/* ---------- розкладка: екран завжди горизонтальний ---------- */
function layout() {
  const w = innerWidth, h = innerHeight, st = app.style;
  let W = w, H = h; G.rot = false; G.ox = G.oy = 0;
  if (h > w) {
    if (coarse || navigator.maxTouchPoints > 1 && w < 1100) { G.rot = true; W = h; H = w; }
    else H = Math.min(h, Math.round(w * .6));
  }
  if (G.rot) { st.left = st.top = '0'; st.transform = `translate(${w}px,0) rotate(90deg)`; }
  else { G.oy = Math.round((h - H) / 2); st.transform = ''; st.left = '0'; st.top = G.oy + 'px'; }
  st.width = W + 'px'; st.height = H + 'px'; G.W = W; G.H = H;
  st.setProperty('--f', clamp(Math.min(H * .037, W * .0185), 13, 21) + 'px');
  st.setProperty('--sx', G.rot ? 'max(14px,env(safe-area-inset-top),env(safe-area-inset-bottom))' : 'max(14px,env(safe-area-inset-left),env(safe-area-inset-right))');
  st.setProperty('--sy', G.rot ? 'max(10px,env(safe-area-inset-left),env(safe-area-inset-right))' : 'max(10px,env(safe-area-inset-bottom))');
  renderer.setPixelRatio(G.pr); renderer.setSize(W, H, false); Post.size();
  G.onResize && G.onResize();
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
const toLocal = e => G.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX - G.ox, y: e.clientY - G.oy };
function localBox(el) { // прямокутник елемента без урахування повороту
  let x = 0, y = 0, e = el;
  while (e && e !== app) { x += e.offsetLeft - e.scrollLeft; y += e.offsetTop - e.scrollTop; e = e.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/* ---------- ввід ---------- */
const keys = {}, stick = $('#stick'), knob = $('#stick i');
let sp = null;
const gl = $('#gl');
gl.addEventListener('pointerdown', e => {
  const p = toLocal(e); sp = { id: e.pointerId, x: p.x, y: p.y, lx: p.x, ly: p.y };
  try { gl.setPointerCapture(e.pointerId); } catch (_) { }
  if (G.stickOn) { stick.style.left = p.x + 'px'; stick.style.top = p.y + 'px'; knob.style.transform = ''; stick.classList.add('on'); }
});
gl.addEventListener('pointermove', e => {
  if (!sp || e.pointerId !== sp.id) return;
  const p = toLocal(e);
  if (G.stickOn) {
    let dx = (p.x - sp.x) / 52, dy = (p.y - sp.y) / 52; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    sp.jx = dx; sp.jy = -dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
  }
  if (G.drag) G.drag(p.x - sp.lx, p.y - sp.ly);
  sp.lx = p.x; sp.ly = p.y;
});
const endS = e => { if (sp && e.pointerId === sp.id) { sp = null; stick.classList.remove('on'); } };
gl.addEventListener('pointerup', endS); gl.addEventListener('pointercancel', endS);
addEventListener('keydown', e => {
  keys[e.code] = 1;
  if (/^(Space|Arrow)/.test(e.code) && !/BUTTON/.test(document.activeElement.tagName)) e.preventDefault();
  if (e.code === 'Escape' && !$('#bSkip').hidden) $('#bSkip').click();
});
addEventListener('keyup', e => keys[e.code] = 0);
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; btn.fire = btn.alt = false; });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
const btn = { fire: false, alt: false };
function readInput() {
  const I = G.input, k = (a, b) => (keys[a] || keys[b] ? 1 : 0);
  let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  if (sp && G.stickOn && sp.jx !== undefined) { x = sp.jx; y = sp.jy; }
  I.x = x; I.y = y; I.fire = btn.fire || !!keys.Space; I.alt = btn.alt || !!keys.ShiftLeft;
}

/* ---------- інтерфейс ---------- */
const UI = {
  el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; },
  hud(html) { hud.innerHTML = html; return hud; },
  holdBtn(el, key) {
    const set = v => e => { e.preventDefault(); btn[key] = v; el.classList.toggle('on', v); };
    el.addEventListener('pointerdown', set(true));
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, set(false));
  },
  say(who, text) { // субтитри; порожній текст ховає
    const c = $('#cap'); if (!text) return c.classList.remove('on');
    const b = $('b', c); b.textContent = who || ''; b.className = who === 'Мавка' ? '' : 'o';
    $('p', c).textContent = text; c.classList.add('on'); if (who) Snd.radio(who === 'Мавка');
  },
  tip(who, text, sec = 5) { UI.say(who, text); UI.tipT = sec; },
  toast(t, cls = '') { const e = $('#toast'); e.textContent = t; e.className = 'on ' + cls; UI.toastT = 1.5; },
  mode(m) { document.body.className = m; },
  clear() {
    hud.innerHTML = screenEl.innerHTML = ''; UI.say(); $('#toast').className = ''; $('#bSkip').hidden = true; UI.mode('');
    G.stickOn = false; G.drag = null; G.onResize = null; btn.fire = btn.alt = false; sp = null; stick.classList.remove('on'); UI.tipT = 0;
  },
  brief(title, text, items, go) { // картка завдання; чекає натискання
    return new Promise(res => {
      const e = UI.el(`<div class="brief"><h2>${title}</h2><p>${text}</p><ul>${items.map(i => `<li class="${i[0] === '*' ? '' : 'k'}">${i.replace('*', '')}</li>`).join('')}</ul><button class="go">${go}</button></div>`);
      screenEl.append(UI.scroll(e)); $('button', e).onclick = () => { Snd.ui(); e.remove(); res(); };
    });
  },
  choice(title, text, btns) {
    return new Promise(res => {
      const e = UI.el(`<div class="brief"><h2>${title}</h2><p>${text}</p><div class="row">${btns.map((b, i) => `<button class="${i ? '' : 'go'}">${b}</button>`).join('')}</div></div>`);
      screenEl.append(e); e.querySelectorAll('button').forEach((b, i) => b.onclick = () => { Snd.ui(); e.remove(); res(i); });
    });
  },
  scroll(el) { // власне гортання пальцем: працює і в повернутому на 90° екрані
    let y = null, v = 0; el.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { y = toLocal(e).y; v = 0; } });
    el.addEventListener('pointermove', e => { if (y === null || e.pointerType === 'mouse' && !e.buttons) return; const n = toLocal(e).y; v = y - n; el.scrollTop += v; y = n; });
    const up = () => { if (y === null) return; y = null; const go = () => { if (y !== null || Math.abs(v) < .4 || !el.isConnected) return; el.scrollTop += v; v *= .94; requestAnimationFrame(go); }; go(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); return el;
  },
  slider(o) { // {label,min,max,step,val,fmt,zone,on}
    const e = UI.el(`<div class="sl"><div class="h"><span>${o.label}</span><b></b></div><div class="c"><button aria-label="Менше">−</button><div class="tr">${o.zone ? '<u></u>' : ''}<i></i></div><button aria-label="Більше">+</button></div></div>`);
    const tr = $('.tr', e), pct = v => (v - o.min) / (o.max - o.min) * 100;
    if (o.zone) { const u = $('u', e); u.style.left = pct(o.zone[0]) + '%'; u.style.width = pct(o.zone[1]) - pct(o.zone[0]) + '%'; }
    e.set = (v, quiet) => {
      e.val = clamp(Math.round(v / o.step) * o.step, o.min, o.max);
      $('i', e).style.left = pct(e.val) + '%'; $('.h b', e).textContent = o.fmt(e.val); if (!quiet) o.on(e.val);
    };
    let id = null; const mv = ev => { const b = localBox(tr); e.set(o.min + (toLocal(ev).x - b.x) / b.w * (o.max - o.min)); };
    tr.onpointerdown = ev => { id = ev.pointerId; try { tr.setPointerCapture(id); } catch (_) { } mv(ev); Snd.tick(); };
    tr.onpointermove = ev => { if (ev.pointerId === id) mv(ev); };
    tr.onpointerup = tr.onpointercancel = () => id = null;
    e.querySelectorAll('button').forEach((b, i) => {
      let tm; const st = () => { e.set(e.val + (i ? 1 : -1) * o.step); Snd.tick(); }, stop = () => clearInterval(tm);
      b.onpointerdown = ev => { ev.preventDefault(); st(); let n = 0; stop(); tm = setInterval(() => { if (++n > 4) st(); if (!b.isConnected) stop(); }, 70); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
      b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') st(); };
    });
    e.set(o.val, true); return e;
  }
};

/* ---------- цикл ---------- */
function tween(sec, fn) { return new Promise(res => G.tweens.push({ t: 0, sec, fn, res })); }
const wait = s => tween(s, () => { });
const fade = (to, sec = .6) => { const a = Post.u.fade.value; return tween(sec, k => Post.u.fade.value = lerp(a, to, k)); };
function play(view, upd) { // грає сцену, доки upd не поверне true
  G.view = view; fitCam();
  return new Promise(res => { G.upd = dt => { if (upd(dt)) { G.upd = null; res(); } }; });
}
function fitCam() { const c = G.view && G.view.camera; if (c && c.isPerspectiveCamera) { c.aspect = G.W / G.H; c.updateProjectionMatrix(); } }

// Кінематографічна послідовність: shots = [{d, view, cap:[хто,текст], on, up(k,t,dt), cut}]
async function cine(shots) {
  UI.mode('cine'); let skip = false; const b = $('#bSkip'); b.hidden = false; b.onclick = () => { skip = true; };
  for (const s of shots) {
    if (skip) break;
    let t = 0; s.view && (G.view = s.view); s.on && s.on(); fitCam();
    UI.say(...(s.cap || [])); let c2 = s.cap2;
    if (Post.u.fade.value > 0) fade(0, .5);
    await play(G.view, dt => {
      t += dt; s.up && s.up(clamp(t / s.d), t, dt);
      if (c2 && t > s.d * .5) { UI.say(...c2); c2 = null; }
      if (s.fadeOut && t > s.d - .5) Post.u.fade.value = clamp((t - s.d + .5) / .5);
      return skip || t >= s.d;
    });
  }
  b.hidden = true; UI.say(); Post.u.white.value = 0; Post.u.expo.value = 1; G.shake = 0; UI.mode('');
  await fade(1, .35); return skip;
}

let slow = 0, cnt = 0;
function adapt(dt) { // знижуємо роздільність, якщо пристрій не встигає
  if (dt > .2 || document.hidden) return;
  slow += dt; if (++cnt < 80) return;
  const a = slow / cnt; slow = cnt = 0;
  if (a > .027 && G.pr > .8) { G.pr = Math.max(.75, G.pr * .82); layout(); }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
G.tick = dt => {
  G.time += dt; readInput();
  for (const w of G.tweens.slice()) {
    w.t += dt; const k = Math.min(1, w.t / w.sec); w.fn(ease(k));
    if (k >= 1) { const i = G.tweens.indexOf(w); if (i >= 0) G.tweens.splice(i, 1); w.res(); }
  }
  if (UI.tipT > 0 && (UI.tipT -= dt) <= 0) UI.say();
  if (UI.toastT > 0 && (UI.toastT -= dt) <= 0) $('#toast').className = '';
  G.upd && G.upd(dt);
  const v = G.view; if (!v) return;
  const c = v.camera, s = calm ? G.shake * .15 : G.shake; _q.copy(c.quaternion);
  if (s > .001) {
    const t = G.time * 31; _e.set(Math.sin(t * 1.3) * s * .02, Math.sin(t * 1.7 + 2) * s * .02, Math.sin(t) * s * .012);
    c.quaternion.multiply(new THREE.Quaternion().setFromEuler(_e)); G.shake *= Math.exp(-dt * 1.6);
  }
  Post.u.ca.value = calm ? 0 : Math.min(.012, s * .006);
  c.updateMatrixWorld(); v.scene.userData.tick && v.scene.userData.tick(c, dt);
  Post.render(v); c.quaternion.copy(_q);
};
let last = 0;
function frame(now) { requestAnimationFrame(frame); const dt = (now - last) / 1000; last = now; if (G.manual) return; adapt(dt); G.tick(clamp(dt, 0, .05)); }
const lazy = f => { let v; const g = () => { if (!v) { v = f(); g.made = true; } return v; }; return g; };
function mkCam(fov = 50, near = .1, far = 4000) { return new THREE.PerspectiveCamera(fov, G.W / G.H, near, far); }
