// Увесь звук синтезується на льоту: музика, бандура, двигуни, вибухи, вода.
const Snd = (() => {
  let ac, master, rev, noise, mode = null, step = 0, next = 0, on = true;
  const loops = {}, plucks = {}, mtof = m => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) { ac.state !== 'running' && ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ac = new A(); } catch (_) { return; }
    const comp = ac.createDynamicsCompressor(); master = ac.createGain(); master.gain.value = on ? .8 : 0;
    master.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2.8, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 2.6; }
    const cv = ac.createConvolver(); cv.buffer = ir; rev = ac.createGain(); rev.gain.value = .5; rev.connect(cv); cv.connect(master);
    setInterval(sched, 90); ac.resume();
  }
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function out(g, wet = .4) { g.connect(master); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } }
  function tone(f, t, d, v, type = 'sine', f2, wet) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, .008, v, d); o.connect(g); out(g, wet); o.start(t); o.stop(t + d + .1);
  }
  function hiss(t, d, v, f1, f2, type = 'lowpass', q = .7, a = .01, wet = .5) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + d);
    env(g, t, a, v, d); s.connect(f); f.connect(g); out(g, wet); s.start(t, Math.random() * 2); s.stop(t + a + d + .1);
  }
  function pluck(m, t, v) { // струна Карплуса — Стронга: звучить як бандура
    if (!plucks[m]) {
      const sr = 22050, n = Math.round(sr / mtof(m)), L = sr * 2.4 | 0, b = ac.createBuffer(1, L, sr), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      for (let i = n; i < L; i++) d[i] = (d[i - n] + d[i - n + 1]) * .4985;
      plucks[m] = b;
    }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = plucks[m]; g.gain.value = v; s.connect(g); out(g, .5); s.start(t);
  }
  function pad(ch, t, d, v, cut) {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .6, t); f.frequency.linearRampToValueAtTime(cut, t + d * .5); f.frequency.linearRampToValueAtTime(cut * .6, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.3); f.connect(g); out(g, .7);
    for (const m of ch) for (const dt of [-7, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + d * 1.3 + .1); }
  }
  const R = Math.random;
  const mel = [69, 0, 72, 74, 76, 0, 74, 72, 71, 0, 69, 0, 67, 0, 69, 0, 72, 0, 74, 76, 79, 0, 76, 74, 76, 0, 0, 0, 72, 0, 71, 0, 69, 0, 72, 74, 76, 0, 77, 76, 74, 0, 72, 0, 71, 0, 67, 0, 69, 71, 72, 0, 71, 0, 68, 0, 69, 0, 0, 0, 0, 0, 0, 0];
  const M = { // step — шістнадцята/восьма; ch — акорди по 16 кроків
    space: { s: .5, ch: [[45, 57, 64, 71], [41, 57, 60, 67], [48, 55, 64, 67], [43, 55, 62, 69]], v: .035, c: 700, f: (i, c, t) => { if (R() < .22) pluck(c[1 + (R() * 3 | 0)] + 12, t, .12); } },
    calc: { s: .25, ch: [[38, 57, 62, 65], [46, 58, 62, 65], [41, 57, 60, 65], [43, 55, 62, 70]], v: .025, c: 900, f: (i, c, t) => { if (i % 2 === 0) tone(mtof(c[1 + (i / 2) % 3] + 12), t, .18, .022, 'triangle', 0, .6); if (i % 8 === 0) tone(mtof(c[0]), t, .5, .1, 'sine'); } },
    tense: { s: .2, ch: [[38, 50, 57, 65], [38, 50, 58, 65], [36, 48, 55, 64], [34, 46, 58, 62]], v: .03, c: 1100, f: (i, c, t) => { if (i % 2 === 0) tone(mtof(c[0]), t, .2, .16, 'triangle', 0, .1); if (i % 4 === 2) hiss(t, .05, .035, 7000, 5000, 'highpass'); if (i % 8 === 0) tone(110, t, .22, .3, 'sine', 42, .1); if ([0, 3, 6, 10, 12].includes(i % 16)) tone(mtof(c[1 + i % 3] + 12), t, .2, .03, 'sawtooth', 0, .7); } },
    doom: { s: .32, ch: [[26, 38, 41, 44], [25, 37, 41, 44], [24, 36, 43, 51], [26, 38, 45, 53]], v: .06, c: 600, f: (i, c, t) => { if (i % 8 === 0 || i % 16 === 11) { tone(85, t, 1.1, .5, 'sine', 30, .5); hiss(t, .5, .12, 400, 80); } if (i % 16 === 4) pad([c[1] + 24, c[2] + 24], t, 2.4, .02, 2000); } },
    hope: { s: .27, ch: [[41, 57, 60, 65], [43, 59, 62, 67], [45, 60, 64, 69], [36, 55, 60, 64]], v: .035, c: 1300, f: (i, c, t) => { if (i % 2 === 0) pluck(c[1 + (i / 2) % 3] + 12, t, .14); if (i % 16 === 0) tone(mtof(c[0]), t, 2, .12, 'sine'); if (i % 4 === 3 && R() < .4) pluck(c[1 + (R() * 3 | 0)] + 24, t, .07); } },
    fin: { s: .3, ch: [[45, 57, 64], [48, 55, 64], [41, 57, 60], [45, 57, 64], [45, 57, 64], [43, 55, 62], [40, 56, 64], [45, 57, 64]], len: 8, v: .025, c: 900, f: (i, c, t, n) => { const m = mel[n % 64]; if (m) { pluck(m, t, .24); pluck(m - 12, t + .012, .08); } if (i % 4 === 0) pluck(c[0], t, .2); else if (i % 2 === 0) pluck(c[1 + (i / 2) % 2], t, .09); } }
  };
  function sched() {
    const m = M[mode]; if (!m || !ac || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const L = m.len || 16, c = m.ch[Math.floor(step / L) % m.ch.length];
      if (step % L === 0) pad(c, next, L * m.s, m.v, m.c);
      m.f(step % 16, c, next, step); next += m.s; step++;
    }
  }
  // фонові петлі на шумі: name, рівень 0..1
  const LP = { engine: [140, 1, 'lowpass'], rumble: [70, 1, 'lowpass'], wind: [520, 1.6, 'bandpass'], water: [900, .6, 'bandpass'], rain: [5200, .5, 'highpass'] };
  function loop(name, v) {
    if (!ac) return; let l = loops[name];
    if (!l) {
      if (!v) return; const [f, q, ty] = LP[name], s = ac.createBufferSource(), bf = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; bf.type = ty; bf.frequency.value = f; bf.Q.value = q; g.gain.value = 0; s.connect(bf); bf.connect(g); g.connect(master); s.start(0, R() * 2); l = loops[name] = { g, bf, f };
    }
    l.g.gain.setTargetAtTime(v, ac.currentTime, .25); if (name === 'engine') l.bf.frequency.setTargetAtTime(90 + v * 260, ac.currentTime, .2);
  }
  const S = f => (...a) => { if (ac && ac.state === 'running') f(ac.currentTime + .005, ...a); };
  return {
    init, loop, music(m) { if (m !== mode) { mode = m; step = 0; if (ac) next = ac.currentTime + .1; } },
    quiet() { for (const k in loops) loop(k, 0); },
    toggle() { on = !on; if (ac) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); return on; },
    get on() { return on; },
    ui: S(t => { tone(520, t, .08, .12, 'triangle'); tone(780, t + .06, .12, .1, 'triangle'); }),
    tick: S(t => tone(1500, t, .025, .04, 'square', 0, 0)),
    radio: S((t, ai) => { if (ai) { tone(880, t, .09, .05); tone(1320, t + .08, .16, .045); } else { hiss(t, .09, .07, 2400, 1800, 'bandpass', 2); } }),
    ok: S(t => [64, 69, 73, 76].forEach((m, i) => pluck(m, t + i * .09, .3))),
    bad: S(t => { tone(190, t, .3, .15, 'sawtooth', 90, .2); tone(140, t + .16, .4, .15, 'sawtooth', 60, .2); }),
    gate: S((t, n = 0) => { const m = [69, 72, 74, 76, 79, 81][n % 6]; pluck(m, t, .35); tone(mtof(m + 12), t, .3, .05); }),
    laser: S(t => { tone(1500, t, .2, .1, 'sawtooth', 130, .3); hiss(t, .12, .08, 4000, 600); }),
    boom: S((t, s = 1) => { hiss(t, .5 + s * 1.1, .3 + .25 * s, 1400, 45, 'lowpass', .7, .004, .8); tone(120, t, .5 + s * .8, .35 * Math.min(1.4, s), 'sine', 26, .3); }),
    hit: S(t => { hiss(t, .35, .5, 900, 90); tone(210, t, .3, .2, 'square', 50, .2); }),
    alarm: S(t => { for (let i = 0; i < 3; i++) tone(620, t + i * .3, .2, .07, 'square', 480, .3); }),
    impact: S(t => { hiss(t, 7, .9, 2600, 30, 'lowpass', .5, .02, 1); hiss(t + .3, 9, .6, 300, 25, 'lowpass', 1, .5, 1); tone(75, t, 6, .8, 'sine', 15, .6); tone(46, t + .15, 8, .6, 'triangle', 18, .5); }),
    thunder: S(t => { hiss(t, .15, .25, 6000, 900, 'lowpass', .5, .002, .8); hiss(t + .08, 2.4, .4, 500, 45, 'lowpass', .8, .05, 1); }),
    hum: S(t => { [38, 45, 50, 57, 62, 69].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(mtof(m) * .5, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 5); g.gain.linearRampToValueAtTime(0, t + 12); o.connect(g); out(g, .8); o.start(t); o.stop(t + 12.2); }); }),
    drop: S(t => tone(900, t, .16, .05, 'sine', 300, .6)),
    clamp: S(t => { hiss(t, .12, .4, 700, 200); tone(95, t, .35, .4, 'square', 55, .3); tone(300, t + .2, .15, .12, 'square', 0, .4); }),
    bird: S(t => { const f = 2200 + R() * 1600; for (let i = 0; i < 2 + R() * 4; i++) tone(f * (1 + R() * .2), t + i * .11, .07, .018, 'sine', f * 1.4, .8); })
  };
})();
