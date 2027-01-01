// Поверхня Марса біля Олімпу: рельєф, небо, вода, виверження, цунамі. Одна сцена для катастрофи і для фіналу.
const VC = { x: 250, z: -3600, R: 2700, H: 1150 };
function terrainH(x, z) {
  const r = Math.hypot(x, z), d = Math.hypot(x - VC.x, z - VC.z) * (1 + fbm(x * .0012, 3, z * .0012, 3) * .16);
  let h = (fbm(x * .0035, 0, z * .0035, 4) * 34 + fbm(x * .03, 7, z * .03, 3) * 2.2) * sm(15, 240, r) + 3.4 * Math.exp(-r * r / 5200);
  h -= 17 * Math.exp(-(((z + 330) / 210) ** 2) - ((x / 620) ** 2)) * sm(20, 110, r);
  h += sm(430, 760, Math.abs(x + 60 * Math.sin(z * .004))) * (150 + fbm(x * .004, 9, z * .004, 4) * 190) * sm(-2200, -1000, z) * sm(1500, 500, z);
  const s = 1 - d / VC.R; if (s > 0) { h += VC.H * (Math.pow(s, 1.35) + .09 * sm(0, .05, s)); h += Math.abs(fbm(x * .004, 1, z * .004, 4)) * 70 * sm(0, .3, s); if (d < 300) h -= 150 * sm(300, 190, d); }
  return h;
}
const SKY = `uniform vec3 uTop,uHor,uSunD,uSunC;uniform float uCl,uClD,uT,uFl;uniform sampler2D uN;
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uTop,pow(y,.48));float s=max(0.,dot(d,uSunD));c+=uSunC*(pow(s,900.)*14.+pow(s,24.)*.35+pow(s,5.)*.12);
if(uCl>.01&&d.y>.0){vec2 p=d.xz/(d.y+.12);float a=texture2D(uN,p*.07+uT*.0011).a,b=texture2D(uN,p*.19-uT*.0016).r,f=a*.62+b*.38;float k=smoothstep(.78-uCl*.55,.98-uCl*.5,f)*smoothstep(.0,.16,d.y);
vec3 cc=mix(vec3(1.05),vec3(.07,.055,.055),uClD)*(.45+b*.9);cc+=uSunC*.28*pow(s,4.)*(1.-uClD);cc+=vec3(.8,.9,1.3)*uFl*(.3+b*1.3);c=mix(c,cc,k);}
return c+vec3(.35,.4,.6)*uFl*.25;}`;
const Surf = lazy(() => {
  const scene = new THREE.Scene(), cam = mkCam(52, .15, 26000), S = { scene, cam, t: 0 };
  const sun = new V3(.55, .42, -.5).normalize();
  const U = S.u = { uN: { value: noiseTex() }, uTop: { value: new V3(.3, .16, .1) }, uHor: { value: new V3(.75, .42, .24) }, uSunD: { value: sun }, uSunC: { value: new V3(1, .85, .7) }, uCl: { value: 0 }, uClD: { value: 0 }, uT: { value: 0 }, uFl: { value: 0 }, uFog: { value: 1 / 5200 }, uGreen: { value: 0 }, uLava: { value: 0 }, uLvl: { value: -60 }, uBurn: { value: 0 }, uAmb: { value: new V3(.3, .2, .16) }, uWave: { value: -99999 }, uWH: { value: 0 }, uMud: { value: 0 }, uGl: { value: new V3() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;gl_Position.z*=.99999;}', fragmentShader: `precision highp float;varying vec3 d;${SKY}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}` }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  // рельєф у полярній сітці: густо біля глядача, рідко вдалині
  const nr = 190, na = 300, pos = [], idx = []; for (let i = 0; i <= nr; i++) { const r = i ? 1.2 * Math.pow(7000 / 1.2, i / nr) : 0; for (let j = 0; j <= na; j++) { const a = j / na * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, terrainH(x, z), z); } }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const ter = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `precision highp float;varying vec3 p,n;${SKY}uniform float uFog,uGreen,uLava,uLvl,uBurn;uniform vec3 uAmb,uGl;
    void main(){float D=distance(cameraPosition,p);vec4 a=texture2D(uN,p.xz*.0021),b=texture2D(uN,p.xz*.023+a.a*.3),c=texture2D(uN,p.xz*.21),f=texture2D(uN,p.zx*1.7);float nr=exp(-D*.02),md=exp(-D*.0022);
    vec3 N=normalize(n);float sl=1.-N.y;N=normalize(N-vec3(a.y-.502,0.,a.z-.502)*.8-vec3(b.y-.502,0.,b.z-.502)*.9*md-vec3(c.y-.502,0.,c.z-.502)*.9*nr-vec3(f.z-.502,0.,f.y-.502)*.5*exp(-D*.12));
    vec3 col=mix(vec3(.3,.105,.042),vec3(.56,.29,.14),smoothstep(.3,.7,a.r*.45+b.r*.55));col*=.68+.45*c.r+.25*f.r;float lay=texture2D(uN,vec2(p.x*.0007,p.y*.028+a.r*.25)).r;col=mix(col,vec3(.2,.085,.05)*(.45+1.25*lay),smoothstep(.12,.4,sl));
    float al=p.y/320.+(b.r-.5)*1.1+(a.a-.5)*1.4;float gr=min(1.,uGreen*2.2)*smoothstep(.66-uGreen*.5,.74-uGreen*.5,b.a*.45+a.r*.3+c.a*.25)*smoothstep(.95,.1,al)*smoothstep(.55,.25,sl)*smoothstep(uLvl+.15,uLvl+1.2,p.y+(c.r-.5));
    vec3 veg=mix(vec3(.04,.062,.018),vec3(.115,.125,.036),smoothstep(.3,.7,b.a*.55+c.a*.45))*(.55+.6*c.r+.35*f.r);col=mix(col,veg,gr*.95);
    col*=mix(1.,.45,smoothstep(uLvl+1.6,uLvl,p.y));col=mix(col,vec3(.03,.024,.022)*(.6+c.r),uBurn);
    float d=max(0.,dot(N,uSunD));vec3 o=col*(d*uSunC*2.4*(1.-uCl*uClD*.85)+uAmb*(.55+.45*N.y)+vec3(.5,.6,.9)*uFl);
    vec2 q=p.xz-vec2(${VC.x}.,${VC.z}.);float r=length(q);if(uLava>.001){float an=atan(q.y,q.x);float w=texture2D(uN,vec2(an*.95+.03*sin(r*.011),r*.00032)).a,w2=texture2D(uN,vec2(an*2.7+.3,r*.0006-uT*.004)).r;
    float st=pow(1.-abs(2.*w-1.),30.)*smoothstep(300.+uLava*3000.,uLava*2100.,r)*smoothstep(0.,80.,2750.-r);float pool=smoothstep(215.,170.,r);float L=(st*(.55+1.3*w2)+pool*1.1)*min(1.,uLava*2.);o+=vec3(5.5,1.05,.1)*L+vec3(2.5,1.8,.5)*L*L;o+=vec3(1.5,.28,.04)*uLava*.5*exp(-r*.0011)*(.4+b.r)*col*5.;}
    o+=uGl*col*3.*max(0.,dot(N,normalize(vec3(${VC.x}.,900.,${VC.z}.)-p)));
    vec3 vd=normalize(p-cameraPosition);o=mix(o,sky(normalize(vec3(vd.x,abs(vd.y)*.25+.015,vd.z)))*.92,1.-exp(-pow(D*uFog,1.35)));gl_FragColor=vec4(o,1.);}` })); ter.frustumCulled = false; scene.add(ter);
  // вода: рівень + фронт цунамі, що йде з −z на камеру
  const wg = g.clone(); wg.deleteAttribute('normal'); const water = S.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, vertexShader: `varying vec3 p;varying float cr;uniform float uLvl,uWave,uWH,uT;
    void main(){p=vec3(position.x,uLvl,position.z);float zz=p.z+sin(p.x*.012)*26.+sin(p.x*.031+2.)*9.,k=zz-uWave;cr=0.;if(uWH>.01){float f=k>0.?exp(-k*k/260.):exp(-k*k/22000.);cr=f;p.y+=uWH*f+step(k,0.)*(1.-f)*uWH*.12;p.y-=step(0.,k)*(1.-f)*uWH*.6;p.y+=(sin(p.x*.09+uT*3.)*.05+sin(p.x*.23-uT*4.)*.03)*uWH*f;}
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;varying vec3 p;varying float cr;${SKY}uniform float uFog,uMud,uWH;uniform vec3 uAmb;
    void main(){float D=distance(cameraPosition,p),md=exp(-D*.0025);vec2 q=p.xz+vec2(0.,p.y*1.4);vec4 a=texture2D(uN,q*.011+uT*.006),b=texture2D(uN,q.yx*.043-uT*.011),c=texture2D(uN,q*.19+vec2(uT*.03,0.));
    float rf=1.+uMud*3.;vec3 gn=normalize(cross(dFdx(p),dFdy(p)));if(gn.y<0.)gn=-gn;vec3 N=normalize(mix(vec3(0.,1.,0.),gn,clamp(uWH*.1,0.,.85))-vec3(a.y-.502,0.,a.z-.502)*.25*rf-vec3(b.z-.502,0.,b.y-.502)*.2*rf*md-vec3(c.y-.502,0.,c.z-.502)*.18*md);
    vec3 V=normalize(cameraPosition-p),R=reflect(-V,N);R.y=abs(R.y);float F=.03+.97*pow(1.-max(0.,dot(N,V)),5.);vec3 deep=mix(vec3(.012,.085,.1),vec3(.13,.072,.04)*(.6+.8*b.a),uMud)*(uAmb*1.8+uSunC*.5*(1.-uClD*.7));deep+=mix(vec3(.02,.16,.13),vec3(.16,.08,.03),uMud)*cr*.5;
    vec3 o=mix(deep,sky(normalize(R)),clamp(F,0.,.8));o+=uSunC*pow(max(0.,dot(R,uSunD)),260.)*6.*(1.-uCl*uClD);
    float fo=smoothstep(.45,.95,cr+(b.r-.5)*.9+(c.r-.5)*.5)*step(.01,uWH)+uMud*smoothstep(.62,.75,b.r*.5+c.r*.5)*.5;o=mix(o,vec3(.85,.78,.7)*(uAmb*1.6+uSunC*.5),clamp(fo,0.,.92));
    vec3 vd=-V;o=mix(o,sky(normalize(vec3(vd.x,abs(vd.y)*.25+.015,vd.z)))*.92,1.-exp(-pow(D*uFog,1.35)));gl_FragColor=vec4(o,mix(.93,1.,F));}` })); water.frustumCulled = false; water.renderOrder = 1; water.visible = false; scene.add(water);
  // вогняні фонтани
  const fx = (n, f, fs, vs, blend) => { const G2 = new THREE.BufferGeometry(), a = [], r = rng(21); for (let i = 0; i < n; i++) a.push(r(), r(), r(), r()); G2.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); G2.setAttribute('a', new THREE.Float32BufferAttribute(a, 4)); const u = { ...U, uK: { value: 0 }, uH: { value: 500 }, tx: { value: softTex() }, ...f }; const m = new THREE.Points(G2, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec4 a;varying vec4 c;varying float s;uniform float uT,uK,uH;' + vs, fragmentShader: 'uniform sampler2D tx,uN;varying vec4 c;varying float s;' + fs, transparent: true, depthWrite: false, blending: blend })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; m.u = u; scene.add(m); return m; };
  const sz = 'vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(900.,S*uH/max(.1,-q.z));';
  const vy = terrainH(VC.x, VC.z);
  S.fire = fx(2600, {}, 'void main(){float a=texture2D(tx,gl_PointCoord).a;gl_FragColor=vec4(c.rgb*a,a);}', `void main(){float T=9.+a.w*5.,t=mod(uT*1.15+a.x*T,T),an=a.y*6.283,sp=a.z*a.z*95.+8.;vec3 p=vec3(${VC.x}.+cos(an)*(sp*t+a.w*90.),${vy.toFixed(1)}+(110.+a.w*200.)*t*uK-24.*t*t,${VC.z}.+sin(an)*(sp*t+a.w*90.));float k=t/T;c=vec4(mix(vec3(7.,3.2,.8),vec3(2.6,.35,.03),smoothstep(0.,.7,k))*(1.-k*k)*uK,1.);s=0.;float S=(6.+a.w*13.)*(1.+k*.5);${sz}}`, THREE.AdditiveBlending);
  const smoke = 'void main(){vec2 v=gl_PointCoord-.5;float r=length(v);float cs=cos(s*6.),sn=sin(s*6.);vec2 w=mat2(cs,sn,-sn,cs)*v;vec4 n=texture2D(uN,w*.42+s);float a=smoothstep(.5,.12,r+(n.r-.5)*.5);float l=.55+.9*n.r+(.5-gl_PointCoord.y)*.9+(n.z-.5)*1.2;gl_FragColor=vec4(c.rgb*l,a*c.a);}';
  S.ash = fx(300, {}, smoke, `void main(){float T=34.,t=mod(uT*1.0+a.x*T,T)*min(1.,uK*1.2+.05),k=t/T,an=a.y*6.283;float hh=pow(k,.62)*3600.;float w=(150.+a.z*160.)*(1.+k*2.2)+smoothstep(.5,1.,k)*2300.*a.z;vec3 p=vec3(${VC.x}.+cos(an+k)*w+k*k*900.,${(vy + 40).toFixed(1)}+hh*(1.-.1*a.z),${VC.z}.+sin(an+k)*w*.7);c=vec4(mix(vec3(2.2,.42,.05),vec3(.05,.039,.037),smoothstep(0.,.045+a.w*.05,k)),smoothstep(0.,.04,k)*smoothstep(1.,.75,k)*.92*min(1.,uK*2.));s=a.w*3.;float S=430.+k*1700.;${sz}}`, THREE.NormalBlending);
  // стіна пилу (ударна хвиля) та водяний пил над цунамі: uF — відстань фронту
  S.wall = fx(260, { uF: { value: 3000 }, uC: { value: new V3(.5, .2, .08) }, uSz: { value: 420 } }, smoke, `uniform float uF,uSz;uniform vec3 uC;void main(){float x=(a.x-.5)*uF*3.4+(a.x-.5)*900.;vec3 p=vec3(x,(a.y*a.y)*uSz*.85+sin(uT*2.+a.z*9.)*uSz*.04,-uF-a.z*uSz*1.1-abs(x)*.12);c=vec4(mix(uC*1.7,uC*.75,a.y)*(.6+.7*a.w),uK);s=a.w*3.+uT*.06*(a.z-.5);float S=uSz*(.6+a.w*.7);${sz}}`, THREE.NormalBlending);
  S.rain = (() => { const n = 1500, r = rng(8), p = [], k = []; for (let i = 0; i < n; i++) { const x = (r() - .5) * 90, y = r(), z = (r() - .5) * 90; p.push(x, y, z, x, y, z); k.push(0, 1); } const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g2.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.LineSegments(g2, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute float k;uniform float uT;varying float a;void main(){vec3 p=position;p.y=mod(p.y*40.-uT*46.,40.)-14.-k*1.5;p.x+=k*.35;p.xz+=cameraPosition.xz;p.y+=cameraPosition.y;a=k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.5,.48,.5),.28*(1.-a));}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); return m; })();
  // блискавка — рвана стрічка
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), Glow(9, 10, 16, { side: THREE.DoubleSide, transparent: true })); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt); let bt = 0;
  S.strike = (x, y, z, sc = 1) => { const p = []; const br = (x, y, w, dx, n) => { for (let i = 0; i < n; i++) { const nx = x + (Math.random() - .5) * 120 * sc + dx, ny = y - 85 * sc * (.5 + Math.random()); const w2 = w * .93; p.push(x - w, y, z, x + w, y, z, nx - w2, ny, z, nx - w2, ny, z, x + w, y, z, nx + w2, ny, z); if (w > 2 * sc && Math.random() < .25) br(nx, ny, w * .5, dx + (Math.random() - .5) * 90 * sc, n * .5 | 0); x = nx; y = ny; w = w2; } }; br(x, y, 5 * sc, 0, 16); bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bt = .28; U.uFl.value = 1; Snd.thunder(); };
  S.li = lights(scene, sun, 2.4, .7);
  const ceres = S.ceres = makeCeres(1300); ceres.visible = false; ceres.u.uSun.value.copy(sun); scene.add(ceres); const cg = S.cg = glow([1, .45, .15], 6000, 1.5); cg.visible = false; scene.add(cg);
  S.set = o => { for (const k in o) { const v = o[k]; Array.isArray(v) ? U[k].value.set(...v) : U[k].value = v; } };
  S.show = (...names) => { for (const n of ['fire', 'ash', 'wall', 'rain', 'water', 'ceres', 'cg']) S[n].visible = names.includes(n); };
  scene.userData.tick = (c, dt) => { U.uT.value += dt; bolt.visible = (bt -= dt) > 0 && Math.random() > .25; U.uFl.value *= Math.exp(-dt * 7); const h = G.H * G.pr; for (const m of [S.fire, S.ash, S.wall]) m.u.uH.value = h / Math.tan(c.fov * Math.PI / 360) / 2; };
  S.view = { scene, camera: cam }; return S;
});
