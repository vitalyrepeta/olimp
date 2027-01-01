// Сценарій гри, титул, розділи, збереження поступу.
const CH = [['Пролог', stPrologue], ['Розрахунок траєкторії', stNav], ['Крізь пояс', stBelt], ['Ціль — Олімп', stAim], ['Катаклізм', stCataclysm], ['Посів', stAlgae], ['Додому', stHome], ['Через 50 років', stFinale]];
const Save = { k: 'rain-over-olympus', get() { try { return JSON.parse(localStorage.getItem(this.k)) || {}; } catch (_) { return {}; } }, set(o) { try { localStorage.setItem(this.k, JSON.stringify(o)); } catch (_) { } } };
let runId = 0, gated = false;
function goFull() { // повний екран і фіксація горизонталі, якщо браузер дозволяє
  if (!coarse) return; const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen; if (!f || document.fullscreenElement) return;
  try { Promise.resolve(f.call(d)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { }); } catch (_) { }
}
function reset() { runId++; G.upd = null; G.tweens.length = 0; G.shake = 0; G.panelOn = false; UI.clear(); Snd.quiet(); Post.u.white.value = 0; Post.u.expo.value = 1; Post.u.fade.value = 1; if (Town.made) { Town().g.visible = false; Surf().li.d.castShadow = false; } for (const s of [Far, SolarMap]) if (s.made) s().cam.clearViewOffset(); $('#bMenu').hidden = false; }
async function runFrom(i) {
  reset(); const id = runId, s = Save.get(); if (i > 0 && s.res) Object.assign(G.res, s.res);
  for (; i < CH.length; i++) { const c = Save.get(); Save.set({ at: i, max: Math.max(c.max || 0, i), res: { ...G.res } }); await CH[i][1](); if (id !== runId) return; }
  Save.set({ at: 0, max: CH.length - 1, res: { ...G.res } }); title();
}
function title() {
  reset(); $('#bMenu').hidden = true; const F = Far(), M = F.mars, C = F.cam; resetMars(M); F.hideFx && F.hideFx(); F.ship.visible = true; F.ceres.visible = true; F.ceres.scale.setScalar(1.39); F.ceres.u.uHeat.value = 0; M.sun.copy(F.sun); Snd.music('space'); const s = Save.get(); let t = 0;
  const menu = () => {
    const e = UI.el(`<div class="title"><h1>Дощ над Олімпом</h1><p>Візьміть на буксир карликову планету. Розбудіть нею вулкан. Подаруйте Марсу море, щит і перше життя.</p><div class="row"><button class="go">${s.at ? 'Продовжити' : 'Почати місію'}</button>${s.max ? '<button>Розділи</button>' : ''}</div></div>`); screenEl.append(e); const b = e.querySelectorAll('button');
    b[0].onclick = () => { Snd.init(); goFull(); Snd.ui(); runFrom(s.at || 0); };
    if (b[1]) b[1].onclick = () => { Snd.init(); Snd.ui(); const c = UI.el(`<div class="chap"><h2>Розділи</h2><div class="list">${CH.map((q, i) => `<button ${i > s.max ? 'disabled' : ''}>${q[0]}</button>`).join('')}</div><div class="row" style="margin-top:1em"><button class="x">Назад</button></div></div>`); screenEl.append(c); c.querySelectorAll('.list button').forEach((q, i) => q.onclick = () => { goFull(); Snd.ui(); runFrom(i); }); $('.x', c).onclick = () => c.remove(); };
  };
  const gate = () => { // найперший екран: встановити гру чи грати одразу
    const e = UI.el('<div class="title gate"><img src="icons/icon-192.png" alt=""><h1>Дощ над Олімпом</h1><p>Встановіть гру: вона відкриватиметься на весь екран і працюватиме без інтернету.</p><div class="row"><button class="go">Встановити гру</button><button>Грати в браузері</button></div><p class="pwah" role="status"></p></div>'); screenEl.append(e);
    const [ins, go] = e.querySelectorAll('button'), hint = $('.pwah', e); ins.onclick = async () => { Snd.init(); Snd.ui(); hint.textContent = await PWA.install(); };
    go.onclick = () => { Snd.init(); Snd.ui(); gated = true; PWA.onChange = null; e.remove(); menu(); }; PWA.onChange = () => { if (PWA.done) { hint.textContent = 'Гру встановлено. Відкрийте її з головного екрана.'; ins.hidden = true; } };
  };
  PWA.offer && !gated ? gate() : menu();
  play(F.view, dt => { t += dt; M.g.rotation.y = 2.3 + t * .02; C.position.set(-9.5, 1.5, 27); C.lookAt(-9.5 + .8, 1.2, 0); F.ceres.position.set(-4.6, 4.7 + Math.sin(t * .3) * .12, 11); F.ceres.rotation.y += dt * .06; F.ship.position.set(-1.6 + Math.sin(t * .2) * .15, 3.6, 13.5); F.ship.rotation.set(-.1, -1.1, .1); F.ship.thrust(.6); }); fade(0, 1.2);
}
$('#bSnd').onclick = () => { Snd.init(); $('#bSnd').textContent = Snd.toggle() ? 'Звук: так' : 'Звук: ні'; };
$('#bMenu').onclick = () => { Snd.ui(); title(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) last = performance.now(); });
(async () => {
  const P = (k, t) => { $('#loadI').style.width = k + '%'; $('#loadT').textContent = t; return new Promise(r => setTimeout(r, 30)); };
  try {
    layout(); await P(15, 'Знімаю рельєф Марса…'); if (document.fonts) await Promise.race([Promise.all([document.fonts.load('700 40px "Exo 2"', 'Чумак'), document.fonts.load('400 16px "Golos Text"', 'Чумак')]).catch(() => { }), new Promise(r => setTimeout(r, 2500))]);
    buildHeight(); await P(45, 'Морожу Цереру…'); ceresGeo(); rockGeos(); noiseTex(); await P(70, 'Вивожу корабель на орбіту…'); Far(); await P(85, 'Запалюю зорі…'); renderer.compile(Far().scene, Far().cam);
    title(); requestAnimationFrame(frame); await P(100, 'Готово'); $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 900);
  } catch (e) { console.error(e); $('#loadT').textContent = 'Не вдалося запустити 3D. Потрібен браузер із WebGL 2. (' + e.message + ')'; }
})();
