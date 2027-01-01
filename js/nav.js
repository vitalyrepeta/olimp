// Справжня небесна механіка (площина екліптики, одиниці: а. о., рік, маси Сонця).
const Nav = (() => {
  const mu = 4 * Math.PI ** 2, KMS = 4.7405, AU = 149.6, YR = 365.25; // AU — млн км
  const rC = 2.767, rM = 1.524, rV = 2.361;
  const w = r => 2 * Math.PI / r ** 1.5, wC = w(rC), wM = w(rM), wV = w(rV);
  // Політ після гальмівного імпульсу dv (км/с), спрямованого під кутом ang (°) до зворотного напрямку; кут > 0 — ближче до Сонця
  function fly(day, dv, ang, phM, phV, full) {
    const T0 = day / YR, th = wC * T0, c = Math.cos(th), s = Math.sin(th), a = ang * Math.PI / 180, d = dv / KMS, vc = Math.sqrt(mu / rC);
    let x = rC * c, y = rC * s;
    const tx = -s, ty = c, bt = -Math.cos(a) * d, br = -Math.sin(a) * d;
    let vx = tx * (vc + bt) + c * br, vy = ty * (vc + bt) + s * br;
    const dt = .003, N = 760, pts = []; let best = 1e9, bi = 0, bt2 = 0, prev = 1e9, pv = null, rel = 0, vgap = 1e9, vAt = 1e9;
    for (let i = 0; i <= N; i++) {
      const t = i * dt, am = phM + wM * (T0 + t), av = phV + wV * (T0 + t), mx = rM * Math.cos(am), my = rM * Math.sin(am);
      const rx = x - mx, ry = y - my, vmx = -wM * my, vmy = wM * mx, ux = vx - vmx, uy = vy - vmy;
      // найменша відстань усередині кроку
      const tau = Math.max(-dt / 2, Math.min(dt / 2, -(rx * ux + ry * uy) / (ux * ux + uy * uy))), D = Math.hypot(rx + ux * tau, ry + uy * tau);
      const g = Math.hypot(x - rV * Math.cos(av), y - rV * Math.sin(av)); if (g < vgap) vgap = g;
      if (D < best) { best = D; bi = i; bt2 = t + tau; rel = Math.hypot(ux, uy) * KMS; vAt = vgap; }
      pts.push(x, y);
      let r3 = mu / Math.hypot(x, y) ** 3; vx -= x * r3 * dt / 2; vy -= y * r3 * dt / 2; x += vx * dt; y += vy * dt;
      r3 = mu / Math.hypot(x, y) ** 3; vx -= x * r3 * dt / 2; vy -= y * r3 * dt / 2;
    }
    const end = pts.slice(bi * 2, bi * 2 + 2), am = phM + wM * (T0 + bt2);
    // знак відставання Марса від точки зустрічі
    let lag = am - Math.atan2(end[1], end[0]); lag = Math.atan2(Math.sin(lag), Math.cos(lag));
    return { pts, dt, bi, miss: best * AU, time: bt2 * YR, vesta: vAt * AU, speed: Math.sqrt(rel * rel + 5.03 ** 2), lag, rEnd: Math.hypot(...end), day, dv, ang };
  }
  // День старту, за якого траєкторія (dv, ang) перетинає орбіту Марса разом із Марсом
  function dayFor(dv, ang, phM) {
    const f = fly(0, dv, ang, 0, 0), p = f.pts; let k = -1;
    for (let i = 1; i < p.length / 2; i++) if (Math.hypot(p[i * 2], p[i * 2 + 1]) <= rM) { k = i; break; }
    if (k < 0) return null;
    const r1 = Math.hypot(p[k * 2 - 2], p[k * 2 - 1]), r2 = Math.hypot(p[k * 2], p[k * 2 + 1]), q = (r1 - rM) / (r1 - r2), t = (k - 1 + q) * f.dt;
    const th = Math.atan2(lerp2(p[k * 2 - 1], p[k * 2 + 1], q), lerp2(p[k * 2 - 2], p[k * 2], q)), syn = 2 * Math.PI / (wM - wC);
    let d = (th - phM - wM * t) / (wM - wC) % syn; if (d < 0) d += syn; return d * YR;
  }
  const lerp2 = (a, b, k) => a + (b - a) * k;
  // Епоха: номінальне рішення (3,1 км/с, 0°) припадає на 300-й день — і саме там стоїть Веста
  const phM = (() => { const d = dayFor(3.1, 0, 0); return (d - 300) / YR * (wM - wC); })();
  const phV = (() => { const f = fly(300, 3.1, 0, phM, 0), i = Math.round(f.bi * .52); let bj = i, b = 9; for (let j = 0; j < f.bi; j++) { const q = Math.abs(Math.hypot(f.pts[j * 2], f.pts[j * 2 + 1]) - rV); if (q < b) { b = q; bj = j; } } return Math.atan2(f.pts[bj * 2 + 1], f.pts[bj * 2]) - wV * (300 / YR + bj * f.dt); })();
  const pos = (r, w, ph, day) => { const a = ph + w * day / YR; return [r * Math.cos(a), r * Math.sin(a)]; };
  const MISS = 4, GAP = 9; // млн км: допуск влучання і безпечна відстань до Вести
  function solve() { for (let a = 0; a <= 30; a += 3) for (const s of [1, -1]) for (let dv = 2.9; dv < 3.9; dv += .05) { const d = dayFor(dv, a * s, phM); if (d === null || d > 600) continue; const f = fly(Math.round(d), +dv.toFixed(2), a * s, phM, phV); if (f.miss < MISS * .7 && f.vesta > GAP * 1.1) return f; } }
  return { fly, dayFor, solve, phM, phV, rC, rM, rV, wC, wM, wV, pos, MISS, GAP };
})();
if (typeof module !== 'undefined') module.exports = Nav;
