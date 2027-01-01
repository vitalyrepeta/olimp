// Встановлення гри на пристрій (PWA) і офлайн-режим.
const PWA = (() => {
  let ev = null; const ua = navigator.userAgent, P = { onChange: null };
  let framed = true; try { framed = window.top !== window.self; } catch (_) { }
  P.ios = /iPad|iPhone|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  P.installed = ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode:${m})`).matches) && !document.fullscreenElement || navigator.standalone === true;
  P.offer = !framed && !P.installed && /^http/.test(location.protocol); // у вбудованій сторінці чи з диска встановити гру неможливо
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; P.onChange && P.onChange(); });
  addEventListener('appinstalled', () => { ev = null; P.done = true; P.onChange && P.onChange(); });
  if (!framed && 'serviceWorker' in navigator && window.isSecureContext && !/[?&]dev/.test(location.search)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  P.install = async () => { // '' — показано системне вікно, інакше підказка для гравця
    if (ev) { const e = ev; ev = null; e.prompt(); const r = await e.userChoice; return r.outcome === 'accepted' ? 'Встановлюю. За мить гра з’явиться серед ваших застосунків.' : 'Гаразд, можна грати й так. Встановити вийде через меню браузера.'; }
    if (!window.isSecureContext) return 'Ця адреса без захищеного з’єднання (https), тому браузер не дозволяє встановлення. Грати можна й так.';
    if (P.ios) return 'Натисніть «Поділитися» внизу або вгорі Safari, а тоді виберіть «На початковий екран».';
    return 'Відкрийте меню браузера й виберіть «Встановити застосунок» або «Додати на головний екран».';
  };
  return P;
})();
