// Процедурні текстури, планети (Марс, Земля, Церера), зорі, частинки.
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const P3 = (() => { const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } return new Uint8Array([...p, ...p]); })();
function noise3(x, y, z) { // градієнтний шум, приблизно −1..1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const a = X & 255, b = Y & 255, c = Z & 255, f = t => t * t * t * (t * (t * 6 - 15) + 10), u = f(x), v = f(y), w = f(z);
  const g = (h, x, y, z) => { h &= 15; const p = h < 8 ? x : y, q = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -p : p) + (h & 2 ? -q : q); };
  const A = P3[a] + b, AA = P3[A] + c, AB = P3[A + 1] + c, B = P3[a + 1] + b, BA = P3[B] + c, BB = P3[B + 1] + c;
  return lerp(lerp(lerp(g(P3[AA], x, y, z), g(P3[BA], x - 1, y, z), u), lerp(g(P3[AB], x, y - 1, z), g(P3[BB], x - 1, y - 1, z), u), v),
    lerp(lerp(g(P3[AA + 1], x, y, z - 1), g(P3[BA + 1], x - 1, y, z - 1), u), lerp(g(P3[AB + 1], x, y - 1, z - 1), g(P3[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
function fbm(x, y, z, o = 5) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s; }

// Плиткова текстура: R — рельєф, GB — його градієнт, A — інший шум
const noiseTex = lazy(() => {
  const N = 256, r = rng(3);
  const per = () => { // періодичний 2D-шум
    const L = {}; const lat = o => L[o] || (L[o] = Float32Array.from({ length: o * o }, () => r() * 2 - 1));
    const H = new Float32Array(N * N); let amp = .5;
    for (let o = 4; o <= 128; o *= 2, amp *= .52) {
      const l = lat(o); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * o, v = y / N * o, i = u | 0, j = v | 0, f = ease(u - i), g = ease(v - j), i1 = (i + 1) % o, j1 = (j + 1) % o;
        H[y * N + x] += amp * lerp(lerp(l[j * o + i], l[j * o + i1], f), lerp(l[j1 * o + i], l[j1 * o + i1], f), g);
      }
    } return H;
  };
  const A = per(), B = per(), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, gx = A[y * N + (x + 1) % N] - A[y * N + (x + N - 1) % N], gy = A[(y + 1) % N * N + x] - A[(y + N - 1) % N * N + x];
    d.set([clamp(.5 + A[i] * .62) * 255, clamp(.5 + gx * 2) * 255, clamp(.5 + gy * 2) * 255, clamp(.5 + B[i] * .62) * 255], i * 4);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
});

/* ---------- карта висот Марса з реальними орієнтирами ---------- */
const dirLL = (lat, lon, t = new V3()) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return t.set(-Math.cos(o) * Math.cos(a), Math.sin(a), Math.sin(o) * Math.cos(a)); };
const toLL = v => [Math.asin(clamp(v.y / v.length(), -1, 1)) * 180 / Math.PI, (Math.atan2(v.z, -v.x) * 180 / Math.PI + 360) % 360];
const OLY = dirLL(18.65, 226.2), ANTI = OLY.clone().negate();
const HW = 1024, HH = 512;
let marsH;
function buildHeight() {
  const H = marsH = new Float32Array(HW * HH), d = new V3();
  const bumps = [[0, 250, 42, .17, 1], [40, 250, 11, .07, 1], [-42.4, 70.5, 23, -.34, 2], [-49.7, 316, 10, -.2, 2], [12.9, 87, 11, -.17, 2], [46.7, 117, 30, -.08, 1], [18.65, 226.2, 6.2, .42, 3], [11.8, 255.5, 3.6, .3, 3], [1.5, 247, 3.4, .28, 3], [-8.3, 239.9, 4, .3, 3], [25, 147, 4.5, .26, 3]]
    .map(b => ({ c: dirLL(b[0], b[1]), r: b[2], h: b[3], k: b[4] }));
  const vm = [[-7, 266], [-9, 280], [-12, 294], [-13, 305], [-8, 318], [2, 326]].map(p => dirLL(...p)), e = new V3();
  for (let j = 0; j < HH; j++) {
    const lat = -90 + 180 * (j + .5) / HH;
    for (let i = 0; i < HW; i++) {
      dirLL(lat, 360 * (i + .5) / HW, d);
      const n = fbm(d.x * 2.1 + 5, d.y * 2.1, d.z * 2.1, 5), n2 = fbm(d.x * 7, d.y * 7 + 3, d.z * 7, 4);
      let h = lerp(.55, .34, sm(-8, 42, lat + n * 55)) + n * .13 + n2 * .05;
      for (const b of bumps) {
        const c = d.dot(b.c); if (c < .6 && b.r < 30) continue;
        const a = Math.acos(clamp(c, -1, 1)) * 57.296 * (1 + n2 * (b.k === 3 ? .12 : .35)) / b.r; if (a > 1.3) continue;
        if (b.k === 1) h += b.h * (1 - sm(0, 1.2, a));
        else if (b.k === 2) h += b.h * (1 - sm(.55, 1.02, a)) + .05 * Math.exp(-(((a - 1.08) / .09) ** 2));
        else { h += b.h * (Math.pow(clamp(1 - a), .8) * .85 + .15 * (1 - sm(.94, 1, a))); if (a < .16) h -= b.h * .16 * (1 - sm(.1, .16, a)); }
      }
      for (let k = 0; k < vm.length - 1; k++) { // долини Марінер
        e.subVectors(vm[k + 1], vm[k]); const t = clamp(((d.x - vm[k].x) * e.x + (d.y - vm[k].y) * e.y + (d.z - vm[k].z) * e.z) / e.lengthSq());
        const q = Math.hypot(d.x - vm[k].x - e.x * t, d.y - vm[k].y - e.y * t, d.z - vm[k].z - e.z * t) * 57.3 * (1 + n2 * .9);
        if (q < 4) { h = lerp(h, Math.min(h, .36), 1 - sm(1.4, 2.6, q)); break; }
      }
      H[j * HW + i] = h;
    }
  }
  const r = rng(42);
  for (let c = 0; c < 620; c++) { // кратери: штампуємо лише в межах їхньої рамки
    const lat = Math.asin(r() * 1.7 - 1) * 57.3, lon = r() * 360, R = .5 + 3 * r() ** 5, cd = dirLL(lat, lon); if (cd.dot(OLY) > .93) continue;
    const j0 = Math.max(0, (lat - R * 1.6 + 90) / 180 * HH | 0), j1 = Math.min(HH - 1, (lat + R * 1.6 + 90) / 180 * HH | 0), wd = Math.min(HW / 2, R * 1.7 / Math.max(.05, Math.cos(lat / 57.3)) / 360 * HW | 0), ic = lon / 360 * HW | 0;
    for (let j = j0; j <= j1; j++) for (let i = -wd; i <= wd; i++) {
      const ii = (ic + i + HW) % HW; dirLL(-90 + 180 * (j + .5) / HH, 360 * (ii + .5) / HW, d);
      const a = d.angleTo(cd) * 57.3 / R; if (a > 1.6) continue;
      H[j * HW + ii] += (a < 1 ? -.045 * (1 - a * a) + .022 * a ** 6 : .022 * Math.exp(-(a - 1) * 6)) * Math.min(1, .5 + R * .25);
    }
  }
}
function heightAt(v) { const [la, lo] = toLL(v), x = lo / 360 * HW, y = clamp((la + 90) / 180 * HH, 0, HH - 1); return marsH[(y | 0) * HW + (x | 0) % HW]; }
const heightTex = lazy(() => {
  const d = new Uint16Array(HW * HH); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(marsH[i]);
  const t = new THREE.DataTexture(d, HW, HH, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
});

/* ---------- маска водоростей: її малює гравець ---------- */
const Algae = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace;
  const o = { tex, used: false, clear() { x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); tex.needsUpdate = true; o.used = false; },
    dab(v, rad, a = .5) {
      const [la, lo] = toLL(v), px = lo / 360 * 1024, py = (90 - la) / 180 * 512, ry = rad * 57.3 / 180 * 512, rx = ry / Math.max(.12, Math.cos(la / 57.3)); o.used = true;
      for (const s of [-1024, 0, 1024]) { if (px + s + rx < 0 || px + s - rx > 1024) continue; x.save(); x.translate(px + s, py); x.scale(rx / 50, ry / 50); const g = x.createRadialGradient(0, 0, 5, 0, 0, 50); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-50, -50, 100, 100); x.restore(); }
      tex.needsUpdate = true;
    },
    auto() { if (o.used) return; const r = rng(5), v = new V3(); for (let i = 0; i < 160; i++) { v.set(r() - .5, r() - .5, r() - .5).normalize().addScaledVector(ANTI, .75).normalize(); o.dab(v, .16, .6); } } };
  o.clear(); return o;
})();

/* ---------- шейдери планет ---------- */
const TRI = `uniform sampler2D uN;
vec4 tri(vec3 p,vec3 w,out vec3 g){vec4 a=texture2D(uN,p.yz),b=texture2D(uN,p.zx),c=texture2D(uN,p.xy);
g=w.x*vec3(0.,a.yz-.502)+w.y*vec3(b.z-.502,0.,b.y-.502)+w.z*vec3(c.yz-.502,0.);return a*w.x+b*w.y+c*w.z;}
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}`;
const P_VS = `varying vec2 vUv;varying vec3 vP;uniform sampler2D uH;uniform float uDisp,uSea;
void main(){vUv=uv;vec3 p=normalize(position);vP=p;float h=texture2D(uH,uv).r;p*=1.+max(h,uSea)*uDisp;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const MARS_FS = `precision highp float;varying vec2 vUv;varying vec3 vP;uniform sampler2D uH,uAlg;${TRI}
uniform vec3 uSun,uCam,uImp;uniform float uT,uSea,uLava,uReach,uShock,uBurn,uGreen,uMud,uAlgK,uCity,uCrater,uAir,uBlue,uIce,uAur,uNear,uRing;
void main(){vec3 n=normalize(vP),w=triW(n),g1,g2,g3;
vec4 a=tri(n*1.3,w,g1),b=tri(n*5.3+.37+g1*1.5,w,g2),c=tri(n*27.+g1*2.,w,g3);
float e=1./1024.,h=texture2D(uH,vUv).r,cl=max(.08,sqrt(1.-n.y*n.y));
float du=(texture2D(uH,vUv+vec2(e,0.)).r-texture2D(uH,vUv-vec2(e,0.)).r)/(.01227*cl),dv=(texture2D(uH,vUv+vec2(0.,2.*e)).r-texture2D(uH,vUv-vec2(0.,2.*e)).r)/.02454;
vec3 T=normalize(vec3(n.z,0.,-n.x)),B=normalize(vec3(0.,1.,0.)-n*n.y);
vec3 N=normalize(n-(T*du+B*dv)*.085-(g2-n*dot(g2,n))*.34-(g3-n*dot(g3,n))*(.3+uNear*.35));
vec3 V=normalize(uCam-n);float sd=dot(n,uSun),day=smoothstep(-.12,.22,sd);
float di=acos(clamp(dot(n,uImp),-1.,1.));
// ґрунт
vec3 col=mix(vec3(.3,.088,.03),vec3(.42,.155,.058),smoothstep(.3,.75,a.r*.6+b.a*.4));
col=mix(col,vec3(.115,.062,.046),smoothstep(.53,.7,a.a+(b.r-.5)*.45)*.8);
col*=.72+.55*b.r;col*=.85+.3*c.r;
float ice=smoothstep(.9,.945,abs(n.y)+(b.r-.5)*.11)*uIce;col=mix(col,vec3(.78,.76,.74),ice);
// рослинність
float lowl=1.-smoothstep(uSea+.03,uSea+.2,h+(b.a-.5)*.13);
float gr=min(1.,uGreen*2.2)*smoothstep(1.02,.72,abs(n.y)+(b.r-.5)*.25)*clamp(lowl*1.25+(a.r-.52)*1.3,0.,1.)*smoothstep(.66-uGreen*.5,.74-uGreen*.5,b.a*.5+c.r*.2+a.a*.3);
vec3 veg=mix(vec3(.03,.07,.02),vec3(.095,.135,.035),smoothstep(.3,.7,b.a))*(.7+.7*c.r);col=mix(col,veg,gr);
col=mix(col,vec3(.022,.017,.016)*(1.+b.r),uBurn*smoothstep(uShock+.05,uShock-.25,di));
// вода
float hh=h+(b.r-.5)*.022+(c.r-.5)*.008,sea=step(.001,uSea)*smoothstep(uSea+.004,uSea-.004,hh),dep=clamp((uSea-hh)*6.,0.,1.);
vec3 wc=mix(mix(vec3(.045,.2,.2),vec3(.006,.035,.085),smoothstep(0.,.75,dep)),vec3(.13,.075,.04)*(.7+.6*b.a),uMud*(.45+.55*(1.-dep)));
vec3 sw;vec4 q=tri(n*5.+g1*.9+vec3(uT*.003),w,sw);
float al=texture2D(uAlg,vUv).r*uAlgK;al=smoothstep(.12,.75,al*(.55+.9*q.a));
wc=mix(wc,mix(vec3(.012,.17,.115),vec3(.1,.34,.1),q.r*q.r*1.4),al*.92);
vec3 Nw=normalize(n+(g3-n*dot(g3,n))*.05+sw*.025);
vec3 R=mix(N,Nw,sea);col=mix(col,wc,sea);
float dl=max(0.,dot(R,uSun));dl*=smoothstep(-.1,.12,sd);
vec3 lit=mix(vec3(1.),vec3(1.,.55,.3),smoothstep(.35,.0,sd)*.8);
vec3 o=col*(dl*2.35*lit+mix(vec3(.02,.022,.03),vec3(.1,.12,.15),uAir)*(.25+day));
vec3 Hv=normalize(uSun+V);o+=sea*lit*day*(pow(max(0.,dot(Nw,Hv)),220.)*1.5+pow(max(0.,dot(Nw,Hv)),24.)*.1);
// лава
if(uLava>.001||uCrater>.001){float v1=1.-abs(2.*a.a-1.),v2=1.-abs(2.*b.r-1.),pu=.75+.25*sin(uT*1.3+a.r*20.);
float vein=pow(v1,34.)*1.1+pow(v2,22.)*.5*smoothstep(.62,.9,v1);float fal=exp(-di*1.5/max(.05,uReach))*smoothstep(uShock+.02,uShock-.12,di);
float L=vein*uLava*fal*(1.-sea*.85);
float cr=smoothstep(uCrater+.035,uCrater-.03,di+(b.r-.5)*.11),crust=smoothstep(.42,.7,b.a*.55+c.a*.45+.12*sin(uT*.25+a.a*9.));
L+=cr*mix(1.25,.1,crust)*step(.001,uCrater)*max(.0,min(1.,uLava*1.6));
L*=pu;o=mix(o,o*.25,cr*min(1.,uLava*1.6));o+=vec3(5.5,1.15,.13)*L+vec3(3.,2.1,.7)*L*L*.9;}
// фронт ударної хвилі
float sh=exp(-pow((di-uShock+(b.r-.5)*.05)/.028,2.))*step(.001,uShock)*step(uShock,3.1);o+=uRing*vec3(3.4,1.35,.45)*sh*(1.25-uShock*.3)*(.55+b.r);
// міста вночі
if(uCity>.001){float k=smoothstep(.56,.68,b.a)*smoothstep(.5,.8,c.r)*step(.5,1.-sea)*smoothstep(uSea+.14,uSea+.01,h);o+=vec3(3.,1.9,.8)*k*uCity*smoothstep(.06,-.1,sd)*1.5;}
// полярне сяйво
if(uAur>.001){float r=abs(abs(n.y)-.86+(a.r-.5)*.1);o+=(vec3(.1,1.5,.75)+vec3(.7,.1,.9)*b.a)*exp(-r*r*900.)*uAur*(.5+.8*tri(n*3.+uT*.02,w,sw).a)*smoothstep(.3,-.2,sd)*1.4;}
// повітря на краю диска
float rim=pow(1.-max(0.,dot(V,n)),3.2);vec3 ac=mix(vec3(.85,.42,.2),vec3(.24,.52,1.05),uBlue);o=mix(o,ac*day*(.55+.5*day)*lit,clamp(rim*uAir*.85,0.,.85));
gl_FragColor=vec4(o,1.);}`;
const CLOUD_FS = `precision highp float;varying vec2 vUv;varying vec3 vP;${TRI}
uniform vec3 uSun,uCam,uImp;uniform float uT,uCov,uAsh,uGlow,uBolt;
void main(){vec3 n=normalize(vP),g,g2;float a=uT*.006;vec3 p=vec3(n.x*cos(a)-n.z*sin(a),n.y,n.x*sin(a)+n.z*cos(a));
vec3 w=triW(p);vec4 s=tri(p*.9+vec3(uT*.0008),w,g);vec4 t=tri(p*2.6+g*1.6+vec3(0.,uT*.0015,0.),w,g2);
float band=.06*sin(p.y*13.+s.a*7.),f=s.r*.5+t.a*.5+band,cv=smoothstep(.8-uCov*.62,.98-uCov*.5,f);
float di=acos(clamp(dot(n,uImp),-1.,1.));float ash=uAsh*clamp(1.15-di*.45,0.,1.);
float sd=dot(n,uSun),day=smoothstep(-.1,.3,sd+dot(g2,uSun)*.9);
vec3 c=mix(vec3(.84,.87,.92),vec3(.075,.055,.05),ash)*(day*1.5+.012);c*=mix(vec3(1.),vec3(1.,.6,.38),smoothstep(.32,0.,sd)*.8);
c+=vec3(2.2,.42,.05)*uGlow*ash*pow(t.r,3.)*exp(-di*1.1)*3.;
float tt=floor(uT*7.),cell=texture2D(uN,vec2(tt*.137,tt*.071)).a;vec3 bp=normalize(vec3(sin(tt*12.9),sin(tt*7.3),sin(tt*3.7)));
c+=vec3(1.6,1.9,3.2)*uBolt*exp(-pow(distance(n,bp)/.09,2.))*step(.47,cell)*(1.+2.*t.r)*2.;
float V=max(0.,dot(normalize(uCam-n),n));gl_FragColor=vec4(c,cv*(.94)*smoothstep(0.,.22,V));}`;
const ATM_FS = `precision highp float;varying vec3 vP;uniform vec3 uSun,uCam,uCol;uniform float uK,uR,uIn;
void main(){vec3 d=normalize(vP-uCam);float t=-dot(uCam,d);vec3 q=uCam+d*t;float b=length(q);vec3 m=b>1.?q/b:normalize(uCam+d*max(0.,t-sqrt(max(0.,1.-b*b))));
float sc=(uR-1.)*.22,hal=exp(-max(0.,b-1.)/sc)*smoothstep(uR,uR-(uR-1.)*.45,b);if(t<0.)hal=0.;
float sd=dot(normalize(m),uSun),l=smoothstep(-.28,.35,sd);vec3 c=mix(vec3(1.3,.5,.2),uCol,smoothstep(-.1,.3,sd));
gl_FragColor=vec4(c*hal*l*uK,1.);}`;
const EARTH_FS = `precision highp float;varying vec2 vUv;varying vec3 vP;uniform sampler2D uH;${TRI}uniform vec3 uSun,uCam;uniform float uT;
void main(){vec3 n=normalize(vP),w=triW(n),g1,g2,g3;vec4 a=tri(n*1.6,w,g1),b=tri(n*6.,w,g2),c=tri(n*24.,w,g3);
float l=smoothstep(.44,.56,texture2D(uH,vUv).r+(b.r-.5)*.3+(c.r-.5)*.14),la=abs(n.y);vec3 V=normalize(uCam-n);float sd=dot(n,uSun);
vec3 ld=mix(vec3(.035,.1,.022),vec3(.27,.17,.075),smoothstep(.16,.06,abs(la-.4)+(a.r-.5)*.3));ld=mix(ld,vec3(.1,.12,.05),smoothstep(.6,.75,la));ld*=.6+.8*b.r;
ld=mix(ld,vec3(.8),smoothstep(.86,.93,la+(b.a-.5)*.15));vec3 se=mix(vec3(.006,.028,.085),vec3(.012,.085,.14),b.a*.6);vec3 col=mix(se,ld,l);
vec3 N=normalize(n-(g2-n*dot(g2,n))*.25*l-(g3-n*dot(g3,n))*.15*l);float dl=max(0.,dot(N,uSun));
vec3 o=col*(dl*3.+.02);o+=(1.-l)*pow(max(0.,dot(n,normalize(uSun+V))),90.)*1.4*smoothstep(0.,.2,sd);
vec4 s=tri(n*1.1+vec3(uT*.0006),w,g1),t=tri(n*3.4+g1*2.,w,g3);float cl=smoothstep(.54,.78,s.a*.42+t.r*.55+.05*sin(n.y*16.+s.r*6.));
o=mix(o,vec3(.8,.83,.88)*(max(0.,sd+dot(g3,uSun)*.8)*1.15+.01),cl*.85);
float ci=smoothstep(.55,.7,b.a)*smoothstep(.5,.75,c.a)*l*(1.-cl)*smoothstep(.05,-.12,sd)*step(la,.85);o+=vec3(2.4,1.5,.6)*ci;
float rim=pow(1.-max(0.,dot(V,n)),3.);o=mix(o,vec3(.22,.5,1.1)*smoothstep(-.15,.35,sd),rim*.8);gl_FragColor=vec4(o,1.);}`;

const sphereHi = lazy(() => new THREE.SphereGeometry(1, 256, 128));
class Planet { // tick(camera) переводить сонце й камеру в локальні координати
  constructor(R, kind = 'mars') {
    this.g = new THREE.Group(); this.R = R; this.sun = new V3(1, .25, .5).normalize(); this.kind = kind; const mars = kind === 'mars';
    const U = this.u = { uN: { value: noiseTex() }, uSun: { value: new V3() }, uCam: { value: new V3() }, uImp: { value: OLY.clone() }, uT: { value: 0 }, uH: { value: mars ? heightTex() : earthMask() }, uDisp: { value: mars ? .02 : 0 }, uSea: { value: 0 } };
    const f = (o) => { for (const k in o) U[k] = { value: o[k] }; };
    if (mars) { f({ uLava: 0, uReach: 1, uShock: 0, uBurn: 0, uGreen: 0, uMud: 0, uAlgK: 0, uCity: 0, uCrater: 0, uAir: .25, uBlue: 0, uIce: 1, uAur: 0, uNear: 0, uRing: 1, uCov: 0, uAsh: 0, uGlow: 0, uBolt: 0 }); U.uAlg = { value: Algae.tex }; }
    U.uCol = { value: mars ? new V3(.9, .45, .22) : new V3(.25, .55, 1.2) }; U.uK = { value: mars ? .35 : 1.5 }; U.uR = { value: 1.09 };
    this.m = new THREE.Mesh(sphereHi(), new THREE.ShaderMaterial({ uniforms: U, vertexShader: P_VS, fragmentShader: mars ? MARS_FS : EARTH_FS })); this.g.add(this.m);
    const sv = 'varying vec2 vUv;varying vec3 vP;uniform float uSc;void main(){vUv=uv;vP=normalize(position)*uSc;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}';
    if (mars) { this.cl = new THREE.Mesh(sphereHi(), new THREE.ShaderMaterial({ uniforms: { ...U, uSc: { value: 1.022 } }, vertexShader: sv, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false })); this.cl.renderOrder = 2; this.g.add(this.cl); }
    this.at = new THREE.Mesh(sphereHi(), new THREE.ShaderMaterial({ uniforms: { ...U, uSc: { value: 1.09 } }, vertexShader: sv, fragmentShader: ATM_FS, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.at.renderOrder = 1; this.g.add(this.at);
    this.g.scale.setScalar(R); this._m = new THREE.Matrix4();
  }
  set(o) { for (const k in o) this.u[k].value = o[k]; return this; }
  air(kind) { // вигляд атмосфери: thin | ash | wet | blue
    const t = { thin: [.25, 0, .35, [.9, .45, .22]], ash: [.8, 0, 1, [1.1, .4, .14]], wet: [.9, .55, 1.1, [.5, .6, .9]], blue: [.95, 1, 1.5, [.28, .6, 1.2]] }[kind];
    this.u.uAir.value = t[0]; this.u.uBlue.value = t[1]; this.u.uK.value = t[2]; this.u.uCol.value.set(...t[3]); return this;
  }
  tick(cam, dt) {
    this.u.uT.value += dt; this.g.updateMatrixWorld(); this._m.copy(this.g.matrixWorld).invert();
    this.u.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this._m); this.u.uSun.value.copy(this.sun).transformDirection(this._m);
    if (this.cl) this.cl.visible = this.u.uCov.value > .01;
  }
}
// Земля: грубі контури материків, розмиті; дрібниці додає шейдер
const earthMask = lazy(() => {
  const P = ['-168,66 -125,70 -95,69 -82,73 -60,53 -66,44 -81,31 -81,25 -90,30 -97,26 -96,19 -88,21 -83,10 -78,8 -84,9 -95,16 -106,22 -114,30 -124,40 -125,49 -135,58 -152,59 -165,61', '-78,8 -62,11 -50,1 -35,-6 -39,-16 -48,-26 -58,-35 -65,-43 -69,-54 -75,-50 -72,-30 -70,-18 -81,-6', '-16,15 -17,21 -6,35 10,37 20,32 33,31 43,12 51,12 40,-3 40,-16 33,-26 27,-34 18,-34 12,-17 9,2 4,6 -8,4', '-9,37 -9,43 -1,44 -4,48 5,52 9,57 6,61 15,69 28,71 45,67 70,73 104,77 140,73 180,69 178,63 162,58 156,52 142,59 136,54 140,48 129,42 127,35 121,39 121,30 110,21 106,11 103,2 98,9 95,17 88,22 80,13 77,8 72,20 66,25 57,26 50,30 59,22 52,15 43,13 35,28 36,37 27,37 22,37 14,45 18,40 12,38 8,44 3,42', '114,-22 122,-17 131,-12 137,-15 142,-11 153,-26 150,-38 140,-38 131,-32 116,-35', '-52,60 -43,60 -22,70 -18,80 -40,83 -62,81 -56,70', '-180,-78 -120,-73 -60,-66 0,-70 60,-67 120,-66 180,-74 180,-90 -180,-90', '-5,50 1,52 -2,58 -6,57', '131,33 141,36 142,44 136,36', '44,-25 50,-15 47,-25', '109,1 118,6 117,-3', '96,5 105,-5 101,-1', '131,-1 150,-9 138,-8'];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.filter = 'blur(5px)'; x.fillStyle = '#fff';
  for (const p of P) { x.beginPath(); p.split(' ').forEach(q => { const [o, l] = q.split(','); x.lineTo((+o + 180) / 360 * 1024, (90 - l) / 180 * 512); }); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
});

/* ---------- зорі та Чумацький Шлях ---------- */
function addSky(scene, sunDir, o = {}) {
  const g = new THREE.Group(), r = rng(11), n = 2600, p = [], c = [], s = [];
  for (let i = 0; i < n; i++) {
    const v = new V3(r() - .5, r() - .5, r() - .5); if (i % 2) v.y *= .22; v.normalize().applyAxisAngle(new V3(.4, 0, .9).normalize(), .9); p.push(...v.toArray());
    const b = .25 + 3.2 * r() ** 9, t = r(); c.push(b * (.8 + .4 * t), b * .95, b * (1.25 - .4 * t)); s.push(1.2 + 2.2 * r() ** 7);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  const far = 'gl_Position=(projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.)).xyww;gl_Position.z*=.99999;';
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: `attribute float s;attribute vec3 color;varying vec3 c;uniform float pr;void main(){c=color;${far}gl_PointSize=s*pr;}`, fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.1,d),1.);}', uniforms: { pr: { value: 1.3 } }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uN: { value: noiseTex() }, sun: { value: sunDir.clone().normalize() }, sk: { value: o.sun ?? 1 } },
    vertexShader: `varying vec3 p;void main(){p=position;${far}}`,
    fragmentShader: `precision highp float;varying vec3 p;uniform vec3 sun;uniform float sk;${TRI}void main(){vec3 n=normalize(p),w=triW(n),g;vec3 ax=normalize(vec3(-.705,.622,.313));
    float b=dot(n,ax);vec4 a=tri(n*.8,w,g),c=tri(n*2.7+g,w,g);float m=exp(-b*b*16.)*smoothstep(.25,.75,a.r*.6+c.a*.5);float d=exp(-b*b*120.)*smoothstep(.45,.7,c.r);
    vec3 o=vec3(.055,.042,.05)*m*1.5+vec3(.05,.028,.018)*m*a.a-vec3(.05)*d*m;o=max(o,0.)+vec3(.0015,.0015,.0025);
    float s=dot(n,sun),q=acos(clamp(s,-1.,1.));o+=sk*(vec3(40.,34.,26.)*smoothstep(.022,.016,q)+vec3(1.4,1.,.65)*exp(-q*14.)+vec3(.2,.12,.07)*exp(-q*3.5));gl_FragColor=vec4(o,1.);}` }));
  pts.frustumCulled = dome.frustumCulled = false; dome.renderOrder = -10; pts.renderOrder = -9; g.add(dome, pts); scene.add(g); return g;
}

/* ---------- спрайти, частинки ---------- */
const softTex = lazy(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); });
function glow(color, size, k = 1) { const m = new THREE.SpriteMaterial({ map: softTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); m.color.setRGB(color[0] * k, color[1] * k, color[2] * k); const s = new THREE.Sprite(m); s.scale.setScalar(size); return s; }
function label(text, h = 1, col = '#f3e9dc') { const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '700 44px "Exo 2","Segoe UI",sans-serif'; c.width = x.measureText(text).width + 24; c.height = 60; x.font = '700 44px "Exo 2","Segoe UI",sans-serif'; x.fillStyle = col; x.shadowColor = '#000'; x.shadowBlur = 8; x.textBaseline = 'middle'; x.fillText(text, 12, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(h * c.width / c.height, h, 1); s.renderOrder = 20; return s; }

// Пул частинок на процесорі: іскри, уламки, пара
class Sparks {
  constructor(scene, n = 400, add = true) {
    this.n = n; this.i = 0; this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.base = new Float32Array(n * 4);
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3).fill(1e6); this.c = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { t: { value: softTex() }, h: { value: 500 } }, vertexShader: 'attribute vec4 col;varying vec3 c;uniform float h;void main(){c=col.rgb;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(160.,col.a*h/max(.1,-q.z));}', fragmentShader: 'uniform sampler2D t;varying vec3 c;void main(){float a=texture2D(t,gl_PointCoord).a;gl_FragColor=vec4(c*a,a);}', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.m.frustumCulled = false; scene.add(this.m);
  }
  emit(p, v, col, size, life, sp = 0) { const i = this.i = (this.i + 1) % this.n, r = () => (Math.random() - .5) * 2 * sp; this.p.set([p.x, p.y, p.z], i * 3); this.v.set([v.x + r(), v.y + r(), v.z + r()], i * 3); this.base.set([...col, size], i * 4); this.life[i] = this.max[i] = life; }
  burst(p, n, sp, col, size, life) { for (let i = 0; i < n; i++) { const d = new V3().randomDirection().multiplyScalar(sp * (.2 + Math.random())); this.emit(p, d, col, size * (.5 + Math.random()), life * (.5 + Math.random() * .7)); } }
  tick(dt, shift = 0) {
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.max[i]); for (let a = 0; a < 3; a++) this.p[i * 3 + a] += this.v[i * 3 + a] * dt; this.p[i * 3 + 2] += shift * dt; for (let a = 0; a < 3; a++) this.c[i * 4 + a] = this.base[i * 4 + a] * k * k; this.c[i * 4 + 3] = k > 0 ? this.base[i * 4 + 3] * (1.6 - k * .6) : 0; if (k <= 0) this.p[i * 3] = 1e6; }
    this.m.material.uniforms.h.value = G.H * G.pr; this.geo.attributes.position.needsUpdate = this.geo.attributes.col.needsUpdate = true;
  }
}

/* ---------- Церера та астероїди ---------- */
const mkRocks = det => [1, 2, 3, 4].map(k => {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new V3(), c = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = fbm(v.x * 1.2 + k * 9, v.y * 1.2, v.z * 1.2, 2), m = fbm(v.x * 3.4 + k, v.y * 3.4, v.z * 3.4, 4); const r = .85 + n * .8 + m * .25; v.multiplyScalar(r); v.y *= .75 + k * .05; p.setXYZ(i, v.x, v.y, v.z); const s = .5 + m * .9 + n * .4; c.push(s, s * .93, s * .86); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const nn = g.attributes.normal, acc = {}, key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; // згладжуємо нормалі спільних вершин
  for (let i = 0; i < p.count; i++) (acc[key(i)] || (acc[key(i)] = new V3())).add(v.fromBufferAttribute(nn, i));
  for (let i = 0; i < p.count; i++) { v.copy(acc[key(i)]).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } return g;
});
const rockGeos = lazy(() => mkRocks(7)), rockLow = lazy(() => mkRocks(3)), rockTiny = lazy(() => mkRocks(1));
const ceresGeo = lazy(() => {
  const g = new THREE.SphereGeometry(1, 160, 100), p = g.attributes.position, v = new V3(), r = rng(9), cr = [...Array(60)].map(() => ({ d: new V3(r() - .5, r() - .5, r() - .5).normalize(), r: .05 + .24 * r() ** 2.5 }));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let h = 1 + fbm(v.x * 3, v.y * 3, v.z * 3, 4) * .035; for (const c of cr) { const a = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.r; if (a < 1.5) h += c.r * .26 * (a < 1 ? a * a * a * 1.15 - .85 : .3 * Math.exp(-(a - 1) * 7)); } p.setXYZ(i, v.x * h, v.y * h, v.z * h); }
  g.computeVertexNormals(); return g;
});
function makeCeres(R) {
  const u = { uN: { value: noiseTex() }, uSun: { value: new V3(1, .3, .4).normalize() }, uHeat: { value: 0 }, uDir: { value: new V3(0, -1, 0) }, uT: { value: 0 } };
  const m = new THREE.Mesh(ceresGeo(), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 p,n,wn,wp;void main(){p=position;n=normal;wn=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `precision highp float;varying vec3 p,n,wn,wp;uniform vec3 uSun,uDir;uniform float uHeat,uT;${TRI}void main(){vec3 k=normalize(n),w=triW(k),g,g2;vec4 a=tri(p*.9,w,g),b=tri(p*5.,w,g2);
    vec3 N=normalize(wn-(g-k*dot(g,k))*.3-(g2-k*dot(g2,k))*.75);vec3 c=vec3(.088,.083,.08)*(.55+.9*a.r)*(.7+.6*b.r);
    float oc=smoothstep(.1,.03,distance(normalize(p),normalize(vec3(.5,.35,.8))))+.7*smoothstep(.05,.01,distance(normalize(p),normalize(vec3(.62,.3,.72))));c=mix(c,vec3(.9,.93,.95),clamp(oc*b.a*1.7,0.,1.));
    c=mix(c,vec3(.3,.34,.37),smoothstep(.66,.8,a.a)*.45);float d=max(0.,dot(N,uSun));vec3 o=c*(d*3.2+.025);
    float f=dot(normalize(wn),uDir),h=uHeat*smoothstep(-.35,1.,f);float cr=pow(1.-abs(2.*a.a-1.),14.)*uHeat;o+=vec3(5.,1.2,.18)*h*h*(.6+b.r)+vec3(4.,1.,.15)*cr+vec3(5.,4.,2.5)*pow(h,5.);gl_FragColor=vec4(o,1.);}` }));
  m.scale.setScalar(R); m.u = u; return m;
}
