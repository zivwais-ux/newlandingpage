// 35-second reel, one continuous 3D world. Every frame is a pure function of t.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 1080, H = 1920;
const NEON = new THREE.Color(0.055, 1.0, 0.27), G = '#3dff97', WHITE = '#ffffff', DIM = 'rgba(255,255,255,.55)';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const out = k => 1 - Math.pow(1 - k, 4);
const seg = (t, a, b, e = io) => e(clamp((t - a) / (b - a)));
const win = (t, a, b, f = .4) => seg(t, a, a + f, out) * (1 - seg(t, b - f, b));

/* ---------- clock ---------- */
// timing.json (written by voice.py): output time -> scene time, plus the moment each word is heard
const timing = await fetch('/timing.json').then(r => r.ok ? r.json() : null).catch(() => null);
const warp = (k, T) => { if (!timing) return T; const a = timing[k], x = clamp(T * 30, 0, a.length - 1), i = Math.min(a.length - 2, x | 0); return lerp(a[i], a[i + 1], x - i); };
const unwarp = t => { if (!timing || t <= 0) return t; const a = timing.fine, n = a.length - 1; if (t >= a[n]) return n / 30 + t - a[n]; let i = 0; while (a[i + 1] < t) i++; return (i + (t - a[i]) / Math.max(1e-6, a[i + 1] - a[i])) / 30; };
const bare = s => s.replace(/[*".:?,]/g, '');
let heard = -1; // nearest later occurrence of the word; words that are not spoken keep their written time
const spoken = (s, T) => { let best = -1, d = 1.3; timing?.words.forEach(([w, at], i) => { if (i > heard && w === bare(s) && Math.abs(at - T) < d) { d = Math.abs(at - T); best = i; } }); if (best < 0) return T; heard = best; return timing.words[best][1]; };

/* ---------- fonts ---------- */
for (const w of [500, 700, 900]) for (const [s, r] of [['hebrew', 'U+0590-05FF,U+20AA,U+FB1D-FB4F'], ['latin', 'U+0000-00FF,U+2013-2026']]) {
  const f = new FontFace('Heebo', `url(/node_modules/@fontsource/heebo/files/heebo-${s}-${w}-normal.woff2)`, { weight: w, unicodeRange: r });
  document.fonts.add(await f.load());
}
const font = (w, s) => `${w} ${s}px Heebo`;

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const BG = new THREE.Color(0x020705);
scene.background = BG;
scene.fog = new THREE.Fog(BG, 18, 34);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .16;
const camera = new THREE.PerspectiveCamera(38, W / H, .5, 60);

const key = new THREE.SpotLight(0xe6fff0, 420, 40, .55, 1, 2);
key.position.set(-5, 11, 11); key.target.position.set(0, 1.5, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0004; key.shadow.normalBias = .03;
key.shadow.camera.near = 5; key.shadow.camera.far = 26;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x39ff90, 1.1); rim.position.set(6, 6, -7); scene.add(rim);
const fill = new THREE.DirectionalLight(0x9fd8bd, .25); fill.position.set(5, 4, 9); scene.add(fill);

/* ---------- soft backdrop glow ---------- */
{
  const m = new THREE.ShaderMaterial({
    depthWrite: false, fog: false, transparent: true,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;void main(){vec2 p=(v-vec2(.5,.42))*vec2(1.6,2.2);float g=exp(-dot(p,p)*4.5);gl_FragColor=vec4(vec3(.004,.05,.026),1.)*g;}',
    blending: THREE.AdditiveBlending });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(50, 36), m); p.position.set(0, 5, -12); scene.add(p);
}

/* ---------- distant city: tiny lit windows that the lens turns into bokeh ---------- */
const city = (() => {
  const f = i => Math.abs(Math.sin(i * 91.7) * 43758.5453) % 1, wins = [], blocks = [];
  for (let b = 0, x = -13; x < 13; b++) { const w = 1.3 + f(b) * 1.7, h = 3 + f(b + 50) * 5.5, z = -8.5 - f(b + 90) * 3; blocks.push([x + w / 2, h, z, w]);
    for (let i = .3; i < w - .2; i += .42) for (let y = .8; y < h - .3; y += .55) { const k = f(i * 31 + y * 17 + b * 7); if (k > .66) wins.push([x + i, y, z + .06, k]); } x += w + .25 + f(b + 20) * .7; }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x030a07, fog: false }), blocks.length), q = new THREE.Matrix4();
  blocks.forEach(([x, h, z, w], i) => m.setMatrixAt(i, q.makeScale(w, h, .1).setPosition(x, h / 2, z)));
  const l = new THREE.InstancedMesh(new THREE.PlaneGeometry(.17, .24), new THREE.MeshBasicMaterial({ fog: false }), wins.length), c = new THREE.Color();
  wins.forEach(([x, y, z], i) => l.setMatrixAt(i, q.identity().setPosition(x, y, z))); m.frustumCulled = l.frustumCulled = false; scene.add(m, l);
  return t => { wins.forEach(([, , , k], i) => { const a = (.2 + .9 * (k - .66)) * (.75 + .25 * Math.sin(t * (.4 + k) + k * 90)); l.setColorAt(i, k > .93 ? c.setRGB(a, a * 1.25, a * 1.05) : c.setRGB(a * .1, a * 1.05, a * .45)); }); l.instanceColor.needsUpdate = true; };
})();
const halo = x0 => { const m = new THREE.ShaderMaterial({ depthWrite: false, transparent: true, fog: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 v;void main(){float d=length(v*vec2(2.,2.));gl_FragColor=vec4(vec3(.006,.13,.055)*k*pow(max(0.,1.-d),2.2),1.);}' }); const p = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), m); p.position.set(x0, 3, -2.2); scene.add(p); return m.uniforms.k; };

/* ---------- canvas textures ---------- */
function canvasTex(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.direction = 'rtl'; x.textBaseline = 'alphabetic';
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { c, x, tex, w, h };
}
function text(x, s, px, py, size, { w = 700, col = WHITE, al = 'right', a = 1, glow = 0 } = {}) {
  x.save(); x.globalAlpha *= a; x.font = font(w, size); x.fillStyle = col; x.textAlign = al; x.direction = 'rtl';
  if (glow) { x.shadowColor = col; x.shadowBlur = glow; }
  x.fillText(s, px, py); x.restore();
}
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };

/* ---------- buildings ---------- */
const BW = 2.4, BD = 2.2, BH = 4.5, GF = 1.75;
const starGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? .43 : 1, a = Math.PI / 2 + i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelThickness: .16, bevelSize: .12, bevelSegments: 5 });
  g.center(); g.scale(.15, .15, .15); return g;
})();

function makeStudio(x0) {
  const g = new THREE.Group(); g.position.x = x0; scene.add(g);
  const u = { uDis: { value: -1 }, uPl: { value: -9 } }, sleds = [];
  const patch = m => {
    m.onBeforeCompile = s => {
      s.uniforms.uDis = u.uDis; s.uniforms.uPl = u.uPl;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform float uDis,uPl;
        float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <opaque_fragment>', `
        float dz=1.; if(uDis>-.5){ float k=n3(vWP*7.)*.55+n3(vWP*19.)*.2+(1.-vWP.y/6.)*.7; dz=k-uDis*1.55; if(dz<0.)discard; outgoingLight+=vec3(.1,1.,.42)*smoothstep(.07,0.,dz)*1.6; }
        #ifdef PULSE
        float pz=vWP.y-uPl; outgoingLight*=1.+2.6*exp(-pz*pz*(pz>0.?9.:1.1));
        #endif
        #include <opaque_fragment>`);
    };
    return m;
  };
  const std = o => patch(new THREE.MeshStandardMaterial(o));
  const wall = std({ color: 0x1a2a22, roughness: .55, metalness: .1 });
  const dark = std({ color: 0x0c1411, roughness: .4, metalness: .35 });
  const inner = std({ color: 0x6f8a7c, roughness: .8 });
  const steel = std({ color: 0xa9b8b0, roughness: .3, metalness: .85 });
  const pad = std({ color: 0x1c2b24, roughness: .7 });
  const neon = patch(new THREE.MeshBasicMaterial({ color: NEON.clone() }));
  neon.defines = { PULSE: 1 };
  const lamp = patch(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const slit = patch(new THREE.MeshBasicMaterial({ color: 0x0f2a1c }));
  const box = (w, h, d, x, y, z, m, r = .03, cast = true) => {
    const b = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; g.add(b); return b;
  };
  const F = BD / 2;
  box(BW + .3, .12, BD + .5, 0, .06, .1, dark, .04);           // plinth
  box(.16, GF, BD, -BW / 2 + .08, .12 + GF / 2, 0, wall);
  box(.16, GF, BD, BW / 2 - .08, .12 + GF / 2, 0, wall);
  box(BW - .2, GF, .1, 0, .12 + GF / 2, -F + .3, inner, 0);
  box(BW - .2, .04, BD - .2, 0, .14, 0, std({ color: 0x51685b, roughness: .45 }), 0);
  const upY = .12 + GF, upH = BH - upY;
  box(BW, upH, BD, 0, upY + upH / 2, 0, wall, .05);            // upper volume
  box(BW + .1, .1, BD + .1, 0, BH + .03, 0, dark, .03);        // cornice
  box(.5, .24, .5, -.55, BH + .2, -.3, dark, .04); box(.3, .16, .6, .5, BH + .16, -.4, dark, .04);
  // upper windows with recessed frames and lit louvers
  for (let i = 0; i < 4; i++) {
    const x = -.81 + i * .54;
    box(.36, 1.2, .06, x, upY + 1.62, F, dark, .02); box(.28, 1.1, .03, x, upY + 1.62, F + .03, slit, .01, false);
    for (let j = 0; j < 6; j++) box(.3, .025, .06, x, upY + 1.16 + j * .185, F + .06, dark, 0, false);
  }
  // sign fascia + canopy
  box(BW - .12, .72, .12, 0, upY + .46, F + .07, dark, .04);
  box(BW + .06, .06, .55, 0, upY + .03, F + .2, dark, .02);
  const sign = canvasTex(1024, 320);
  const signMat = patch(new THREE.MeshBasicMaterial({ map: sign.tex, transparent: true, depthWrite: false }));
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .6875), signMat); sm.position.set(0, upY + .46, F + .137); g.add(sm);
  let signNow = '';
  const setSign = s => { if (s === signNow) return; signNow = s; sign.x.clearRect(0, 0, 1024, 320); text(sign.x, s, 512, 226, s.length > 6 ? 190 : 230, { w: 900, al: 'center' }); sign.tex.needsUpdate = true; };
  // shop front: mullions, door, glass
  for (const x of [-.36, .42]) box(.035, GF, .05, x, .12 + GF / 2, F - .06, dark, 0);
  box(.04, .5, .05, .52, .95, F, steel, .015);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(BW - .3, GF), new THREE.MeshStandardMaterial({ color: 0x0a1f15, roughness: .06, metalness: .9, transparent: true, opacity: .13, envMapIntensity: 4, depthWrite: false }));
  glass.position.set(0, .12 + GF / 2, F - .08); g.add(glass);
  // two reformer machines
  for (const [x, z, r] of [[-.62, .1, .16], [.12, -.15, .16]]) {
    const q = new THREE.Group(); q.position.set(x, .16, z); q.rotation.y = r; g.add(q);
    const p = (w, h, d, a, b, c, m) => { const k = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .3), m); k.position.set(a, b, c); k.castShadow = true; q.add(k); return k; };
    p(.04, .05, 1.25, -.19, .24, 0, steel); p(.04, .05, 1.25, .19, .24, 0, steel);
    for (const a of [-.19, .19]) for (const c of [-.58, .58]) p(.04, .24, .04, a, .12, c, steel);
    sleds.push([p(.36, .07, .62, 0, .3, -.1, pad), p(.34, .06, .16, 0, .36, -.42, pad), p(.05, .1, .05, -.12, .39, -.3, pad), p(.05, .1, .05, .12, .39, -.3, pad)].map(k => [k, k.position.z]));
    for (let i = 0; i < 4; i++) p(.012, .012, .34, -.09 + i * .06, .27, .36, steel);
    p(.42, .04, .04, 0, .56, .5, pad); p(.03, .32, .03, -.19, .4, .52, steel); p(.03, .32, .03, .19, .4, .52, steel);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 24), std({ color: 0x2f9c66, roughness: .45 })); ball.position.set(.8, .36, -.1); ball.castShadow = true; g.add(ball);
  box(BW - .5, .03, .05, 0, GF + .05, .35, lamp, 0, false); box(BW - .5, .03, .05, 0, GF + .05, -.35, lamp, 0, false);
  const pl = new THREE.PointLight(0xd8ffe8, 1, 5, 1.8); pl.position.set(0, 1.45, .2); g.add(pl);
  const spill = new THREE.PointLight(0x4dffa0, 1, 5, 1.8); spill.position.set(0, 1.1, F + .9); g.add(spill);
  // planters
  for (const x of [-1.08, 1.08]) {
    box(.24, .28, .24, x, .26, F + .22, dark, .03);
    const leaf = std({ color: 0x2c6b48, roughness: .7, side: THREE.DoubleSide });
    for (let i = 0; i < 16; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.022, .5 + .16 * Math.sin(i * 5), 5), leaf); const a = i * 2.4; l.position.set(x + Math.cos(a) * .06, .6, F + .22 + Math.sin(a) * .06); l.rotation.set(Math.sin(a) * .28, 0, -Math.cos(a) * .28); l.castShadow = true; g.add(l); }
  }
  // neon contour lines
  const T = .022, e = (w, h, d, x, y, z) => box(w, h, d, x, y, z, neon, 0, false);
  const hx = BW / 2 + .012, hz = F + .012;
  for (const s of [-1, 1]) { e(T, BH - .05, T, s * hx, BH / 2 + .05, hz); e(T, T, BD, s * (hx + .05), BH + .08, 0); e(T, BH - .05, T, s * hx, BH / 2 + .05, -hz); }
  e(BW + .12, T, T, 0, BH + .08, hz + .05); e(BW + .12, T, T, 0, BH + .08, -hz - .05); e(BW + .07, T, T, 0, upY + .03, F + .48); e(BW + .3, T, T, 0, .125, F + .355);
  // stars
  const stars = new THREE.Group(); g.add(stars);
  const sMat = patch(new THREE.MeshStandardMaterial({ color: 0x35f58c, emissive: 0x12d858, emissiveIntensity: .55, roughness: .42, metalness: .1 }));
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(starGeo, sMat); s.castShadow = true; stars.add(s); }
  const rate = canvasTex(512, 256); text(rate.x, '4.9', 256, 190, 190, { w: 900, al: 'center' });
  const rMat = patch(new THREE.MeshBasicMaterial({ map: rate.tex, transparent: true, alphaTest: .35 }));
  const rm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .55), rMat); g.add(rm);

  return {
    g, setSign,
    update(t, { lit = 1, neonK = 1, warm = 1, dis = 0, starK = 1, tw = 0, pulse = -9 }) {
      u.uPl.value = pulse; sleds.forEach((q, i) => { const d = .13 * (1 - Math.cos(t * 1.5 + i * 2.2)) * clamp(warm); q.forEach(([k, z]) => { k.position.z = z + d; }); });
      u.uDis.value = dis > .001 ? dis : -1;
      g.visible = dis < .999; const cs = dis < .4; if (g.userData.cs !== cs) { g.userData.cs = cs; g.traverse(o => { if (o.isMesh) { o.userData.c0 ??= o.castShadow; o.castShadow = cs && o.userData.c0; } }); }
      neon.color.copy(NEON).multiplyScalar(lerp(.10, 1.3, neonK));
      slit.color.setRGB(.02, .16, .08).multiplyScalar(.25 + 1.4 * neonK);
      lamp.color.setRGB(.85, 1.25, 1).multiplyScalar(.12 + 1.1 * warm);
      pl.intensity = .15 + 5.2 * warm; spill.intensity = 2.6 * neonK;
      pl.intensity *= 1 - dis; spill.intensity *= 1 - dis;
      signMat.color.setScalar(.22 + .62 * lit);
      sMat.emissiveIntensity = .08 + .6 * lit; sMat.color.setRGB(.03, .8, .2).multiplyScalar(.2 + .8 * lit);
      rMat.color.setScalar(.2 + .85 * lit); glass.material.opacity = .13 * (1 - dis);
      stars.children.forEach((s, i) => {
        const k = i - 2, p = out(clamp((starK * 1.6 - i * .15)));
        s.position.set(k * .44, BH + .78 - k * k * .035 + Math.sin(t * 1.5 + i * .7 + tw) * .025, .5);
        s.rotation.y = Math.sin(t * .9 + i * .5 + tw) * .38 + (1 - p) * 4; s.scale.setScalar(Math.max(.001, p));
      });
      rm.position.set(0, BH + 1.27, .5); rm.scale.setScalar(Math.max(.001, 1 - seg(t, 3.0, 3.5))); rm.visible = t < 3.5;
    },
  };
}
const XL = -1.52, XR = 1.52;
const L = makeStudio(XL), R = makeStudio(XR), hL = halo(XL), hR = halo(XR);

/* ---------- floor: blurred reflection + soft shadow ---------- */
const refl = new THREE.WebGLRenderTarget(270, 480, { type: THREE.HalfFloatType, samples: 4 });
const vcam = new THREE.PerspectiveCamera(); const texM = new THREE.Matrix4();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 60), new THREE.ShaderMaterial({
  uniforms: { r: { value: refl.texture }, m: { value: texM }, bg: { value: BG }, rg: { value: new THREE.Vector4(0, 0, 0, 0) } },
  vertexShader: 'uniform mat4 m;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=m*p;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `uniform sampler2D r;uniform vec3 bg;uniform vec4 rg;varying vec4 q;varying vec3 w;void main(){vec2 u=q.xy/q.w;vec3 c=vec3(0);float s=0.;
    for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){float k=exp(-float(i*i+j*j)*.16);c+=min(texture2D(r,u+vec2(float(i)*.0045,float(j)*.0045)).rgb,vec3(1.6))*k;s+=k;}
    c/=s;vec3 V=normalize(cameraPosition-w);float f=.13+.6*pow(1.-V.y,4.);float d=length(w.xz-vec2(0.,1.));
    vec3 base=vec3(.0045,.0135,.009)*exp(-d*d*.012);gl_FragColor=vec4(mix(base+c*f,bg*bg,smoothstep(9.,24.,d)),1.);float e=length(w.xz-rg.xy)-rg.z;gl_FragColor.rgb+=vec3(.03,.6,.2)*rg.w*(exp(-e*e*60.)+.35*exp(-e*e*(e>0.?30.:1.6)));}` }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const reflTmp = refl.clone();
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .55 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .004; shadow.receiveShadow = true; scene.add(shadow);
function renderReflection() {
  const p = camera.position, d = new THREE.Vector3(); camera.getWorldDirection(d);
  vcam.position.set(p.x, -p.y, p.z); vcam.up.set(0, -1, 0); vcam.lookAt(p.x + d.x, -(p.y + d.y), p.z + d.z);
  vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.updateMatrixWorld(); vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
  // up is flipped, so the image is a proper rotation of the mirrored view; clip below-floor geometry is not needed (nothing lives there)
  texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
  floor.visible = shadow.visible = false; renderer.setRenderTarget(refl); renderer.clear(); renderer.render(scene, vcam); floor.visible = shadow.visible = true; gauss(refl, reflTmp);
}

/* ---------- glass panels ---------- */
function makePanel(w, h, res, r = .13) {
  const g = new THREE.Group(); scene.add(g);
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 4, curveSegments: 20 });
  const mat = new THREE.MeshStandardMaterial({ color: 0x0b1712, roughness: .28, metalness: .5, transparent: true });
  const slab = new THREE.Mesh(geo, mat); slab.position.z = -.105; slab.castShadow = false; g.add(slab);
  const cv = canvasTex(Math.round(w * res), Math.round(h * res));
  const fm = new THREE.MeshBasicMaterial({ map: cv.tex, transparent: true, depthWrite: false, fog: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm); front.position.z = .004; g.add(front);
  return { g, ...cv, res, show(a) { g.visible = a > .004; mat.opacity = fm.opacity = a; mat.depthWrite = a > .5; },
    begin(border = .5) { const { x } = cv; x.clearRect(0, 0, cv.w, cv.h); rr(x, 4, 4, cv.w - 8, cv.h - 8, r * res); x.save(); const q = x.createLinearGradient(0, 0, 0, cv.h); q.addColorStop(0, 'rgba(18,42,31,.92)'); q.addColorStop(1, 'rgba(6,16,11,.92)'); x.fillStyle = q; x.fill(); x.lineWidth = 5; x.strokeStyle = `rgba(61,255,151,${border})`; x.stroke(); x.restore(); return x; }, end() { cv.tex.needsUpdate = true; } };
}
const chat = makePanel(2.9, 3.7, 410), siteL = makePanel(2.35, 2.75, 500), siteR = makePanel(2.35, 2.75, 500), cta = makePanel(2.5, .62, 480, .3);
const check = (x, cx, cy, s, k, col = G) => { x.save(); x.strokeStyle = col; x.lineWidth = s * .22; x.lineCap = x.lineJoin = 'round'; x.setLineDash([s * 3, s * 3]); x.lineDashOffset = s * 3 * (1 - k); x.beginPath(); x.moveTo(cx - s * .5, cy); x.lineTo(cx - s * .12, cy + s * .38); x.lineTo(cx + s * .55, cy - s * .42); if (k > .01) x.stroke(); x.restore(); };
const pill = (x, a, b, w, h, r, fillc, stroke, lw = 3) => { rr(x, a, b, w, h, r); if (fillc) { x.fillStyle = fillc; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };

// question: words typed in sync with the narration. [word, time, key]
const Q = [
  [['איפה', 3.95], ['יש', 4.25]],
  [['פילאטיס', 4.4, 1], ['מכשירים', 4.85, 1]],
  [['במודיעין', 5.35, 1], ['עם', 5.95]],
  [['שיעור', 6.05, 1], ['ניסיון', 6.35, 1]],
  [['בערב', 6.75, 1], ['וחניה?', 7.15, 1]]];
for (const ln of Q) for (const w of ln) w[1] = warp('fine', spoken(w[0], unwarp(w[1])));
heard = -1;
function drawChat(t) {
  const x = chat.begin(.55), w = chat.w, m = 56;
  x.fillStyle = G; x.beginPath(); x.arc(w - m - 14, 82, 14 + 2 * Math.sin(t * 4), 0, 7); x.fill();
  text(x, "צ'אט AI", w - m - 48, 100, 54, { w: 700 }); text(x, 'הדמיה', m, 98, 36, { w: 500, col: DIM, al: 'left' });
  x.fillStyle = 'rgba(61,255,151,.22)'; x.fillRect(m, 138, w - 2 * m, 3);
  // question bubble
  const bk = seg(t, 3.25, 3.7, out);
  x.save(); x.globalAlpha = bk; pill(x, m, 178, w - 2 * m, 690, 54, 'rgba(255,255,255,.075)', 'rgba(255,255,255,.16)');
  let cx = w - m - 48, cy = 300, last = [w - m - 48, 300];
  x.font = font(900, 112); x.textAlign = 'right'; x.direction = 'rtl';
  Q.forEach((ln, i) => {
    cx = w - m - 48; cy = 304 + i * 128;
    for (const [s, at, k] of ln) {
      const n = Math.floor(clamp((t - at) / (s.length * .055)) * s.length + .001);
      if (t >= at) { const part = s.slice(0, n); x.fillStyle = k && t > at + .3 ? G : WHITE; x.fillText(part, cx, cy); last = [cx - x.measureText(part).width - 14, cy]; }
      cx -= x.measureText(s + ' ').width;
    }
  });
  if (t < 7.75 && Math.floor(t * 3.4) % 2 === 0) { x.fillStyle = G; x.fillRect(last[0], last[1] - 86, 7, 104); }
  x.restore();
  // loading dots
  const dk = win(t, 7.7, 8.75, .2);
  if (dk > 0) for (let i = 0; i < 3; i++) { const p = Math.max(0, Math.sin(t * 9 - i * .9)); x.save(); x.globalAlpha = dk * (.35 + .65 * p); x.fillStyle = G; x.beginPath(); x.arc(w - m - 60 - i * 62, 1010 - p * 16, 19, 0, 7); x.fill(); x.restore(); }
  // two candidates, one survives
  const pick = seg(t, 9.25, 9.7, out);
  const c1 = seg(t, 8.65, 9.05, out), c2 = seg(t, 8.8, 9.2, out);
  const cw = w - 2 * m;
  if (c1 > 0) {
    x.save(); x.globalAlpha = c1; const gy = 930 + (1 - c1) * 40, hh = 236;
    if (pick > 0) { x.shadowColor = G; x.shadowBlur = 60 * pick; }
    pill(x, m, gy, cw, hh, 48, `rgba(${lerp(20, 24, pick)},${lerp(44, 116, pick)},${lerp(34, 70, pick)},1)`, `rgba(61,255,151,${.25 + .75 * pick})`, 3 + 4 * pick); x.shadowBlur = 0;
    text(x, 'סטודיו ימין', w - m - 46, gy + 118, 100, { w: 900 }); text(x, 'מתאים למה שביקשת', w - m - 48, gy + 188, 50, { w: 500, a: .3 + .7 * pick, col: pick > .5 ? '#c9ffe0' : WHITE });
    check(x, m + 105, gy + 118, 82, pick); x.restore();
  }
  const gone = seg(t, 10.0, 11.3);
  if (c2 > 0 && gone < 1) {
    x.save(); const gy = 1200 + (1 - c2) * 40, base = c2 * lerp(1, .5, pick);
    const slices = gone > 0 ? 26 : 1, sh = 236 / slices;
    x.filter = gone > 0 ? `blur(${gone * 14}px)` : 'none';
    for (let i = 0; i < slices; i++) {
      const r = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1; x.save(); x.globalAlpha = base * clamp(1 - gone * (1 + r * .8));
      const dx = gone * gone * (r - .5) * 420; x.beginPath(); x.rect(-600, gy + i * sh - (slices === 1 ? 5 : 0), w + 1200, sh + (slices === 1 ? 10 : .5)); x.clip(); x.translate(dx, 0);
      pill(x, m, gy, cw, 236, 48, 'rgba(20,44,34,1)', 'rgba(255,255,255,.18)'); text(x, 'סטודיו שמאל', w - m - 46, gy + 145, 100, { w: 900 }); x.restore();
    }
    x.restore();
  }
  chat.end();
}
function siteHead(x, p, title) {
  const m = 54; pill(x, m, 44, p.w - 2 * m, 84, 42, 'rgba(255,255,255,.07)'); text(x, title, p.w - m - 40, 103, 46, { w: 500, col: 'rgba(255,255,255,.72)' });
  for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(m + 44 + i * 36, 86, 10, 0, 7); x.fill(); }
}
function scan(x, p, k) { if (k <= 0 || k >= 1) return; const y = lerp(150, p.h - 20, k); const q = x.createLinearGradient(0, y - 150, 0, y); q.addColorStop(0, 'rgba(61,255,151,0)'); q.addColorStop(1, 'rgba(61,255,151,.26)'); x.fillStyle = q; x.fillRect(8, y - 150, p.w - 16, 150); x.fillStyle = G; x.fillRect(8, y, p.w - 16, 5); }
const phone = (x, cx, cy, k, col) => { x.save(); x.translate(cx, cy); x.rotate(-.5); x.scale(k, k); x.strokeStyle = col; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(-34, 0); x.quadraticCurveTo(0, 34, 34, 0); x.stroke(); x.fillStyle = col; for (const a of [-36, 36]) { rr(x, a - 15, -17, 30, 28, 9); x.fill(); } x.restore(); };
function drawSiteL(t) {
  const x = siteL.begin(.3), w = siteL.w, h = siteL.h, m = 54, flip = seg(t, 16.6, 16.95), no = 1 - flip;
  if (no > 0) { // the place where a website should be
    x.save(); x.globalAlpha = no; siteHead(x, siteL, 'חיפוש: סטודיו שמאל');
    x.setLineDash([22, 18]); pill(x, m, 190, w - 2 * m, h - 250, 44, 'rgba(255,255,255,.02)', 'rgba(255,255,255,.3)', 5); x.setLineDash([]);
    const k = seg(t, 15.95, 16.3, out); x.globalAlpha = no * k; x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 26; x.lineCap = 'round'; const c = 95 * (.7 + .3 * k); x.beginPath(); x.moveTo(w / 2 - c, 570 - c); x.lineTo(w / 2 + c, 570 + c); x.moveTo(w / 2 + c, 570 - c); x.lineTo(w / 2 - c, 570 + c); x.stroke();
    text(x, 'אין אתר', w / 2, 940, 190, { w: 900, al: 'center' }); x.restore();
  }
  if (flip > 0) {
    x.save(); x.globalAlpha = flip; siteHead(x, siteL, 'אינסטגרם');
    x.strokeStyle = 'rgba(61,255,151,.55)'; x.lineWidth = 7; x.beginPath(); x.arc(w - 160, 262, 88, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(w - 160, 262, 74, 0, 7); x.fill();
    text(x, 'ש', w - 160, 294, 92, { w: 900, al: 'center' }); text(x, 'סטודיו שמאל', w - 280, 250, 84, { w: 900 }); text(x, 'פעיל פה ושם', w - 280, 326, 58, { w: 500, col: DIM });
    const cw = (w - 2 * m - 40) / 3;
    for (let q = 0; q < 6; q++) { // two old posts, the rest never came
      const a = seg(t, 16.95 + q * .07, 17.3 + q * .07, out), cx = w - m - cw - (q % 3) * (cw + 20), cy = 396 + (q / 3 | 0) * 316, full = q === 0 || q === 4; x.save(); x.globalAlpha = flip * a;
      if (full) { pill(x, cx, cy, cw, 296, 26, 'rgba(34,82,58,1)', 'rgba(61,255,151,.4)', 4); x.fillStyle = 'rgba(200,255,225,.5)'; if (q) { x.beginPath(); x.arc(cx + cw / 2, cy + 148, 62, 0, 7); x.fill(); } else { rr(x, cx + 60, cy + 150, cw - 120, 26, 13); x.fill(); rr(x, cx + 90, cy + 112, cw - 210, 30, 13); x.fill(); rr(x, cx + 80, cy + 176, 16, 50, 6); x.fill(); rr(x, cx + cw - 96, cy + 176, 16, 50, 6); x.fill(); } }
      else { x.setLineDash([14, 14]); pill(x, cx, cy, cw, 296, 26, 'rgba(255,255,255,.02)', 'rgba(255,255,255,.2)', 4); x.setLineDash([]); }
      x.restore();
    }
    const p = seg(t, 18.1, 18.5, out); x.globalAlpha = flip * (.25 + .75 * p); pill(x, m, 1058, w - 2 * m, 236, 48, 'rgba(255,255,255,.09)', `rgba(255,255,255,${.2 + .5 * p})`, 5);
    text(x, 'לקביעת שיעור:', w - m - 50, 1156, 74, { w: 500, col: 'rgba(255,255,255,.75)' }); text(x, 'רק בטלפון', w - m - 50, 1254, 100, { w: 900 }); phone(x, 190, 1176, 1.7 * (1 + .06 * Math.sin(t * 24) * win(t, 18.2, 19)), WHITE); x.restore();
  }
  siteL.end();
}
/* what Ziv builds, 1: a site an AI can read */
const web = makePanel(2.35, 2.75, 500), book = makePanel(2.35, 2.75, 500);
function drawWeb(t) {
  const x = web.begin(.75), w = web.w; siteHead(x, web, 'האתר שלכם');
  ['שירותים', 'מחירים', 'שעות וחניה'].forEach((q, i) => { const at = 30.95 + i * .3, a = seg(t, at, at + .35, out), y = 176 + i * 390; x.save(); x.globalAlpha = .3 + .7 * a; if (a > 0) { x.shadowColor = G; x.shadowBlur = 36 * a * (1 - .6 * seg(t, at + .4, at + 1)); }
    pill(x, 54, y, w - 108, 350, 48, `rgba(${lerp(14, 20, a)},${lerp(34, 92, a)},${lerp(25, 56, a)},1)`, `rgba(61,255,151,${.15 + .85 * a})`, 5); x.shadowBlur = 0; text(x, q, w - 104, y + 220, 128, { w: 900, a: .4 + .6 * a }); check(x, 150, y + 178, 88, a); x.restore(); });
  scan(x, web, clamp((t - 30.75) / 1.1)); web.end();
}
/* 2: a booking system that answers and fills the diary by itself */
function drawBook(t) {
  const x = book.begin(.75), w = book.w, m = 54;
  x.fillStyle = G; x.beginPath(); x.arc(w - m - 22, 88, 15 + 3 * Math.sin(t * 5), 0, 7); x.fill(); text(x, 'מערכת תורים AI', w - m - 58, 108, 62, { w: 700 }); text(x, 'הדמיה', m, 106, 42, { w: 500, col: DIM, al: 'left' });
  const say = (s, at, y, mine) => { const a = seg(t, at, at + .35, out); if (a <= 0) return; x.save(); x.globalAlpha = a; x.font = font(700, 78); const bw = x.measureText(s).width + 96, bx = mine ? m : w - m - bw; pill(x, bx, y + (1 - a) * 40, bw, 142, 46, mine ? 'rgba(24,112,66,1)' : 'rgba(255,255,255,.1)', mine ? 'rgba(61,255,151,.9)' : 'rgba(255,255,255,.2)', 4); text(x, s, bx + bw - 48, y + 98 + (1 - a) * 40, 78, { w: 700 }); x.restore(); };
  say('יש שיעור מחר בערב?', 32.55, 170); say('יש מקום ב-19:00. לקבוע?', 33.1, 338, 1); say('כן', 33.65, 506);
  const ok = seg(t, 34.1, 34.5, out); x.fillStyle = 'rgba(61,255,151,.2)'; x.fillRect(m, 686, w - 2 * m, 3); text(x, 'היומן של מחר', w - m - 6, 768, 58, { w: 500, col: 'rgba(255,255,255,.7)' });
  const cw = (w - 2 * m - 60) / 4;
  ['17:00', '18:00', '19:00', '20:00'].forEach((q, i) => { const a = i === 2 ? ok : i === 1 ? 1 : 0, cx = w - m - cw - i * (cw + 20); x.save(); if (i === 2 && ok > 0) { x.shadowColor = G; x.shadowBlur = 60 * ok; }
    pill(x, cx, 806, cw, 170, 32, i === 2 ? `rgba(${lerp(14, 28, a)},${lerp(34, 132, a)},${lerp(25, 78, a)},1)` : `rgba(${lerp(14, 18, a)},${lerp(30, 58, a)},${lerp(22, 40, a)},1)`, i === 2 ? `rgba(61,255,151,${.3 + .7 * a})` : 'rgba(255,255,255,.18)', 4 + 3 * a * (i === 2)); x.shadowBlur = 0; text(x, q, cx + cw / 2, 916, 74, { w: 900, al: 'center', a: i === 2 ? .5 + .5 * a : .45 }); x.restore(); });
  if (ok > 0) { x.save(); x.globalAlpha = ok; x.shadowColor = G; x.shadowBlur = 50 * (1 - .5 * seg(t, 34.5, 35.2)); pill(x, m, 1030 + (1 - ok) * 50, w - 2 * m, 270, 54, 'rgba(24,116,70,1)', G, 7); x.shadowBlur = 0; text(x, 'התור נקבע', w - m - 52, 1150 + (1 - ok) * 50, 112, { w: 900 }); text(x, 'מחר ב-19:00', w - m - 52, 1250 + (1 - ok) * 50, 76, { w: 500, col: '#c9ffe0' }); check(x, 180, 1165 + (1 - ok) * 50, 104, seg(t, 34.2, 34.65)); x.restore(); }
  book.end();
}
const SH = 5;
const FACTS = [['שיעור ניסיון 50 ש"ח', 20.75], ['ערב ב-18:00 וב-19:00', 21.95], ['חניה חינם', 23.05]];
function drawSiteR(t) {
  const x = siteR.begin(.75), w = siteR.w; siteHead(x, siteR, 'האתר של סטודיו ימין');
  FACTS.forEach(([s, at], i) => {
    const a = seg(t, at - .12, at + .3, out), y = 176 + i * 390; x.save(); x.globalAlpha = .28 + .72 * a;
    if (a > 0) { x.shadowColor = G; x.shadowBlur = 40 * a * (1 - .6 * seg(t, at + .4, at + 1.2)); }
    pill(x, 54, y, w - 108, 350, 44, `rgba(${lerp(14, 20, a)},${lerp(34, 92, a)},${lerp(25, 56, a)},1)`, `rgba(61,255,151,${.15 + .85 * a})`, 5); x.shadowBlur = 0;
    if (a < 1) { x.save(); x.globalAlpha = .5 * (1 - a); pill(x, w - 96 - 480 + i * 60, y + 155, 480 - i * 60, 40, 20, 'rgba(255,255,255,.3)'); x.restore(); }
    if (a > 0) { x.font = font(900, 100); const fs = Math.min(112, 100 * (w - 108 - 215) / x.measureText(s).width); text(x, s, w - 96, y + 175 + fs * .36, fs, { w: 900, a }); check(x, 138, y + 178, 74, seg(t, at + .1, at + .5)); }
    x.restore();
  }); siteR.end();
}
function drawCta(t) {
  const sent = seg(t, 32.3, 32.6, out), x = cta.begin(.6 + .4 * sent), w = cta.w, h = cta.h, typed = Math.floor(clamp((t - 31.2) / .4) * 2 + .001);
  if (typed) text(x, 'AI'.slice(0, typed), w - 90, h / 2 + 48, 136, { w: 900, col: WHITE }); else text(x, 'כתבו תגובה', w - 90, h / 2 + 32, 88, { w: 500, col: DIM });
  if (typed && sent < .5 && Math.floor(t * 3.4) % 2 === 0) { x.fillStyle = G; x.fillRect(w - 90 - (typed === 1 ? 105 : 150), h / 2 - 62, 7, 120); }
  const press = win(t, 32.25, 32.6, .15), r = 98 * (1 - .14 * press); x.save(); x.shadowColor = G; x.shadowBlur = 20 + 40 * sent; x.fillStyle = typed ? G : 'rgba(61,255,151,.35)'; x.beginPath(); x.arc(150, h / 2, r, 0, 7); x.fill(); x.restore();
  if (sent > .3) check(x, 150, h / 2, 82, seg(t, 32.4, 32.8), '#04140b');
  else { x.strokeStyle = '#04140b'; x.lineWidth = 16; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(195, h / 2); x.lineTo(108, h / 2); x.moveTo(142, h / 2 - 36); x.lineTo(106, h / 2); x.lineTo(142, h / 2 + 36); x.stroke(); }
  cta.end();
}
/* floating fact chips for the "actually better" beat */
const chips = [['יותר שיעורי ערב', 13.9, 3.78, -.06], ['קבוצות קטנות', 14.75, 3.1, .06]].map(([s, at, y, dx]) => { const p = makePanel(2.35, .56, 430, .27); const x = p.begin(.95); text(x, s, p.w - 70, p.h / 2 + 34, 96, { w: 900 }); check(x, 112, p.h / 2, 70, 1); p.end(); p.g.position.set(XL + dx, y, 2.1); return { p, at, y }; });

/* ---------- dust ---------- */
const dust = (() => { const n = 130, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const f = s => Math.abs(Math.sin(i * s) * 43758.5453) % 1; a[i * 3] = (f(12.98) - .5) * 14; a[i * 3 + 1] = f(78.23) * 8 + .2; a[i * 3 + 2] = f(39.42) * 15 - 5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const c = canvasTex(64, 64), q = c.x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(160,255,205,1)'); q.addColorStop(1, 'rgba(60,255,150,0)'); c.x.fillStyle = q; c.x.fillRect(0, 0, 64, 64);
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: c.tex, size: .055, transparent: true, opacity: .38, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(p); return p; })();

/* ---------- camera: monotone cubic through keys = smooth, no overshoot, never fully still ---------- */
//      t     px     py    pz     tx     ty    tz    focus-z
const KEYS = [
  [0.0,  -0.9,  2.3,  18.0,  0,     4.0, 0,    1.1],
  [2.7,   0.1, 2.5,  17.0,  0,     3.95, 0,    1.1],
  [3.9,   0.35, 2.95, 16.0,  0,     3.12, 6.5,  6.5],
  [7.8,   0.0,  2.9,  15.45, 0,     3.02, 6.5,  6.5],
  [11.4, -0.2,  2.85, 15.2,  0,     2.98, 6.5,  6.5],
  [12.9, -2.4,  2.3,  13.4,  XL,    3.6,  0,    1.1],
  [15.4, -1.9,  2.5,  12.6,  XL,    3.6,  0,    1.6],
  [16.5, -1.75, 2.5,  11.5,  XL,    2.95, 2.8,  2.8],
  [18.8, -1.5,  2.5,  11.15, XL,    2.95, 2.8,  2.8],
  [20.2,  1.25, 2.5,  11.5,  XR,    2.95, 2.8,  2.8],
  [24.7,  1.6,  2.5,  11.05, XR,    2.95, 2.8,  2.8],
  [26.1,  0.3,  2.6,  18.6,  0,     4.75, 0,    1.1],
  [28.8, -0.1,  2.6,  17.9,  0,     4.75, 0,    1.1],
  [30.4, -1.3,  2.3,  13.7,  XL,    3.75, 0,    1.9],
  [31.2, -1.35, 2.3,  13.5,  XL,    3.75, 0,    2.8],
  [35.2, -1.6,  2.35, 13.1,  XL,    3.75, 0,    2.8],
  [36.4, -1.65, 2.4,  13.0,  XL,    3.75, 0,    1.9],
  [39.8, -1.75, 2.4,  12.7,  XL,    3.75, 0,    1.9]];
function hermite(c, t) {
  const n = KEYS.length, X = i => KEYS[i][0], Y = i => KEYS[i][c], d = i => (Y(i + 1) - Y(i)) / (X(i + 1) - X(i));
  const m = i => { if (i <= 0) return d(0); if (i >= n - 1) return d(n - 2); const a = d(i - 1), b = d(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  let i = 0; while (i < n - 2 && t > X(i + 1)) i++; const h = X(i + 1) - X(i), s = clamp((t - X(i)) / h), s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * Y(i) + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * Y(i + 1) + (s3 - s2) * h * m(i + 1);
}

/* ---------- post: bloom, depth of field, grade ---------- */
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const main = rt(W, H, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
const mips = [2, 4, 8].map(k => rt(W / k | 0, H / k | 0)), bl = [4, 8, 16, 32].map(k => rt(W / k | 0, H / k | 0)), bt = [4, 8, 16, 32].map(k => rt(W / k | 0, H / k | 0)), mt = [2, 4, 8].map(k => rt(W / k | 0, H / k | 0));
const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false; const fs = new THREE.Scene(); fs.add(fsq); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false });
const down = pass({ a: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, 'uniform sampler2D a;uniform vec2 px;uniform float th;varying vec2 v;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.);vec3 s=min(texture2D(a,v+o*px).rgb,vec3(4.));if(th>0.){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-th)/max(l,1e-4);}c+=s;}gl_FragColor=vec4(c*.25,1.);}');
const blur = pass({ a: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D a;uniform vec2 d;varying vec2 v;void main(){vec3 c=vec3(0);float s=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)*.09);c+=texture2D(a,v+d*float(i)).rgb*k;s+=k;}gl_FragColor=vec4(c/s,1.);}');
const comp = pass({ a: { value: main.texture }, dp: { value: main.depthTexture }, m0: { value: mips[0].texture }, m1: { value: mips[1].texture }, m2: { value: mips[2].texture }, b0: { value: bl[0].texture }, b1: { value: bl[1].texture }, b2: { value: bl[2].texture }, b3: { value: bl[3].texture }, f: { value: 10 }, ap: { value: 1 }, n: { value: .5 }, fr: { value: 60 }, t: { value: 0 }, ex: { value: 1 } },
  `uniform sampler2D a,dp,m0,m1,m2,b0,b1,b2,b3;uniform float f,ap,n,fr,t,ex;varying vec2 v;
  float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){float z=texture2D(dp,v).r;float d=n*fr/(fr-z*(fr-n));float c=clamp(abs(d-f)/f*ap-.18,0.,1.)*3.;
  vec3 s=texture2D(a,v).rgb;vec3 o=c<1.?mix(s,texture2D(m0,v).rgb,c):c<2.?mix(texture2D(m0,v).rgb,texture2D(m1,v).rgb,c-1.):mix(texture2D(m1,v).rgb,texture2D(m2,v).rgb,c-2.);
  o+=(texture2D(b0,v).rgb*.5+texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.5+texture2D(b3,v).rgb*.45)*.75;o*=ex;
  vec2 q=(v-.5)*vec2(.9,1.);o*=1.-.75*smoothstep(.28,.8,length(q));
  o=mix(o,.8+.2*(1.-exp(-(o-.8)/.2)),step(.8,o));o=pow(max(o,0.),vec3(1./2.2));
  o=mix(o,o*o*(3.-2.*o),.55);float g=hh(gl_FragCoord.xy+fract(t*7.13)*917.)-.5;o+=g*.016;gl_FragColor=vec4(o,1.);}`);
const run = (m, target) => { fsq.material = m; renderer.setRenderTarget(target); renderer.render(fs, oc); };
function gauss(r, tmp) { blur.uniforms.a.value = r.texture; blur.uniforms.d.value.set(1 / r.width, 0); run(blur, tmp); blur.uniforms.a.value = tmp.texture; blur.uniforms.d.value.set(0, 1 / r.height); run(blur, r); }
function post(t, focus, ap, ex) {
  let src = main; mips.forEach((m, i) => { down.uniforms.a.value = src.texture; down.uniforms.px.value.set(.5 / src.width, .5 / src.height); down.uniforms.th.value = 0; run(down, m); if (i) gauss(m, mt[i]); src = m; });
  src = mips[0]; bl.forEach((m, i) => { down.uniforms.a.value = src.texture; down.uniforms.px.value.set(.5 / src.width, .5 / src.height); down.uniforms.th.value = i ? 0 : .78; run(down, m); src = m; }); bl.forEach((m, i) => gauss(m, bt[i]));
  Object.assign(comp.uniforms.f, { value: focus }); comp.uniforms.ap.value = ap; comp.uniforms.t.value = t; comp.uniforms.ex.value = ex; run(comp, null);
}

/* ---------- on-screen captions, word by word ---------- */
const o2 = document.createElement('canvas'); o2.width = W; o2.height = H; document.body.append(o2);
const X = o2.getContext('2d', { alpha: false });
// * marks the green key word
const CAPS = [
  { a: 0, b: 1.72, y: 330, s: 142, l: [['שני סטודיואים.', -.8, -.35], ['*אותו *דירוג.', .85, 1.35]] },
  { a: 1.72, b: 3.3, y: 330, s: 142, l: [['ChatGPT ממליץ', 1.72, 2.2], ['רק על *אחד.', 2.3, 2.75]] },
  { a: 3.25, b: 7.95, y: 318, s: 124, l: [['לקוחה *שואלת:', 3.3, 3.6]] },
  { a: 8.45, b: 9.95, y: 318, s: 124, l: [['*תשובה *אחת.', 8.5, 8.8]] },
  { a: 9.95, b: 12.0, y: 318, s: 124, l: [['השני? *לא *קיים.', 10.0, 11.1]] },
  { a: 12.0, b: 15.5, y: 330, s: 142, l: [['הקטע? השני', 12.05, 12.6], ['דווקא *טוב *יותר.', 12.8, 13.4]] },
  { a: 15.55, b: 16.65, y: 318, s: 124, l: [['אבל *אין *לו *אתר.', 15.6, 16.1]] },
  { a: 16.65, b: 19.1, y: 318, s: 124, l: [['רק אינסטגרם וטלפון.', 16.7, 18.2]] },
  { a: 19.1, b: 24.95, y: 318, s: 124, l: [['לראשון יש *אתר עם *עובדות', 19.2, 20.2]] },
  { a: 25.0, b: 27.35, y: 370, s: 168, l: [['ה-AI *לא *מנחש.', 25.05, 25.7], ['הוא *מעתיק', 26.0, 26.3], ['את מה שכתבתם.', 26.55, 26.95]] },
  { a: 27.35, b: 29.15, y: 440, s: 196, l: [['מי שלא כתוב', 27.4, 27.8], ['*לא *קיים.', 28.1, 28.4]] },
  { a: 29.2, b: 30.45, y: 330, s: 142, l: [['אני בונה', 29.25, 29.5], ['*לעסקים', 29.9, 29.9]] },
  { a: 30.4, b: 32.35, y: 330, s: 142, l: [['*אתר שה-AI', 30.6, 30.9], ['יודע *לקרוא', 31.3, 31.6]] },
  { a: 32.3, b: 35.95, y: 330, s: 142, l: [['ומערכת *AI', 32.4, 32.9], ['שקובעת תורים *לבד.', 33.4, 34.4]] },
  { a: 30.95 + SH, b: 99, y: 330, s: 160, l: [['כתבו *"AI"', 31.0 + SH, 31.35 + SH], ['בתגובות', 31.7 + SH, 31.7 + SH]] },
];
// from here on captions run on output time, so entrances keep one speed and land on the voice
for (const c of CAPS) {
  c.l = c.l.map(([s, t0, t1]) => { const ws = s.split(' '); return [s, ws.map((q, i) => { const at = unwarp(lerp(t0, t1, ws.length > 1 ? i / (ws.length - 1) : 0)); return at < 0 ? at : spoken(q, at) - .05; })]; });
  c.a = Math.min(unwarp(c.a), c.l[0][1][0]); c.b = c.b > 90 ? 99 : unwarp(c.b);
}
CAPS.forEach((c, i) => { if (CAPS[i + 1]) c.b = Math.min(c.b, CAPS[i + 1].a + .06); });
const spring = k => k >= 1 ? 1 : 1 - Math.exp(-6.5 * k) * Math.cos(k * 7.5);
function captions(t, T) {
  const g = X.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, 'rgba(0,6,3,.72)'); g.addColorStop(.6, 'rgba(0,6,3,.42)'); g.addColorStop(1, 'rgba(0,6,3,0)'); X.fillStyle = g; X.fillRect(0, 0, W, 760);
  X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'alphabetic';
  for (const c of CAPS) {
    if (T < c.a || T > c.b) continue; const ex = c.b > 90 ? 0 : seg(T, c.b - .26, c.b);
    let y = c.y;
    for (const [s, at] of c.l) {
      const ws = s.split(' '); let sz = c.s; X.font = font(900, sz); const plain = s.replaceAll('*', ''); const mw = X.measureText(plain).width; if (mw > 930) { sz *= 930 / mw; X.font = font(900, sz); }
      let x = W / 2 + X.measureText(plain).width / 2;
      ws.forEach((q, i) => { const k = q[0] === '*', p = k ? q.slice(1) : q, d = T - at[i], e = out(clamp(d / .3)), sp = spring(clamp(d / .75)), hot = clamp(1 - d / .7) * e;
        const ww = X.measureText(p).width; if (e > 0) { X.save(); X.globalAlpha = e * (1 - ex); X.translate(x - ww / 2, y + (1 - sp) * 54 - ex * 34); X.scale(lerp(.78, 1, sp), lerp(.78, 1, sp)); X.shadowColor = k ? 'rgba(40,255,140,.5)' : 'rgba(0,0,0,.75)'; X.shadowBlur = k ? 34 + 60 * hot : 26; X.fillStyle = k ? G : WHITE; X.fillText(p, ww / 2, 0); if (k && hot > 0) { X.globalAlpha *= hot * .6; X.fillStyle = '#d6ffe6'; X.fillText(p, ww / 2, 0); } X.restore(); }
        x -= X.measureText(p + ' ').width; });
      y += c.s * 1.1;
    }
  }
  // CTA promise + signature
  const k = seg(t, 32.35 + SH, 32.8 + SH, out);
  if (k > 0) {
    X.save(); X.globalAlpha = k; X.textAlign = 'center'; X.shadowColor = 'rgba(0,0,0,.95)'; X.shadowBlur = 30; X.fillStyle = WHITE;
    const yy = 1435 + (1 - k) * 30; const q = X.createLinearGradient(0, 1310, 0, 1720); q.addColorStop(0, 'rgba(0,6,3,0)'); q.addColorStop(.35, 'rgba(0,6,3,.72)'); q.addColorStop(.8, 'rgba(0,6,3,.72)'); q.addColorStop(1, 'rgba(0,6,3,0)'); X.save(); X.shadowBlur = 0; X.fillStyle = q; X.fillRect(0, 1310, W, 410); X.restore();
    X.fillStyle = G; X.font = font(900, 84); X.fillText('ואשלח לכם בדיקה חינם', W / 2, yy); const k2 = seg(t, 33.05 + SH, 33.4 + SH, out); X.globalAlpha = k2; X.fillStyle = WHITE; X.font = font(700, 62); X.fillText('מה ה-AI יודע על העסק שלכם', W / 2, yy + 84 + (1 - k2) * 24);
    X.globalAlpha = seg(t, 33.7 + SH, 34.1 + SH) * .8; X.font = font(500, 44); X.fillText('זיו ויסמן, מודיעין', W / 2, yy + 168); X.restore();
  }
}

/* ---------- timeline ---------- */
const sweep = (t, l) => { const h = l.find(([a, d]) => t >= a && t < a + d); return h ? lerp(-1, 8, (t - h[0]) / h[1]) : -9; };
window.renderFrame = T => {
  const t = warp('fine', T), camT = warp('cam', T);
  const chosen = seg(t, 2.25, 2.7, out);                                    // "only one"
  // left studio: dims when not chosen, comes alive in the twist, dissolves on "does not exist", returns as "your business"
  const alive = seg(t, 12.3, 13.3) * (1 - seg(t, 25, 26));
  const back = seg(t, 29.15, 30.5, k => k);
  const litL = clamp(1 - chosen * .85 + alive * .85 + back), litR = lerp(1, .55, seg(t, 12, 13)) + .45 * seg(t, 19, 20);
  L.setSign(t > 28.95 ? 'העסק שלכם' : 'שמאל'); R.setSign('ימין');
  L.update(t, { lit: litL, neonK: clamp(.62 - .6 * chosen + .5 * alive + .75 * back), warm: clamp(1 - .92 * chosen + .95 * alive + back), dis: t < 29.2 ? seg(t, 27.95, 29.1, x => x) : 1 - back, starK: 1, pulse: sweep(t, [[12.3, 1.5], [15.0, 1.5], [29.4, 1.3], [34.1, 1.3], [32.35 + SH, 1.3]]) });
  R.update(t, { lit: litR, neonK: .62 + .38 * chosen - .5 * seg(t, 12, 13) + .5 * seg(t, 19, 20) - .6 * seg(t, 29, 30), warm: 1 - .6 * seg(t, 29, 30), starK: 1, tw: 0, pulse: sweep(t, [[.15, 1.4], [2.3, 1.1], [19.6, 1.2], [23.8, 1.3], [26.1, 1.4]]) });
  hL.value = litL * .9 * (t < 29.2 ? 1 - seg(t, 27.95, 29) : back); hR.value = litR * (1 - .6 * seg(t, 29, 30)); city(t);
  const rings = [[XR, 2.3], [XL, 12.7], [0, 26.0], [XL, 28.1], [XL, 30.3], [XL, 34.1], [XL, 32.35 + SH]], hit = rings.findLast(q => t >= q[1]), rk = hit ? clamp((t - hit[1]) / 1.5) : 1; floor.material.uniforms.rg.value.set(hit?.[0] ?? 0, .4, .6 + 7 * out(rk), .5 * (1 - rk) ** 2);

  const ca = seg(t, 3.0, 3.6, out) * (1 - seg(t, 11.65, 12.25)); chat.show(ca);
  if (ca > 0) { const i = seg(t, 3.0, 4.1, out), o = seg(t, 11.5, 12.4); chat.g.position.set(o * 1.6, lerp(1.7, 2.62, i) + Math.sin(t * .9) * .02 + o * .3, 6.5); chat.g.rotation.set(lerp(-.55, -.015, i), Math.sin(t * .45) * .055 + o * .9, 0); drawChat(t); }
  chips.forEach(({ p, at, y }, i) => { const a = win(t, at, 15.9 - i * .1, .4); p.show(a); p.g.position.y = y + (1 - seg(t, at, at + .5, out)) * -.35 + Math.sin(t * 1.3 + i) * .02; p.g.rotation.y = .1 - (1 - seg(t, at, at + .6, out)) * .9; });
  const card = (p, xc, a, b, dir, big = 1) => { const o = seg(t, b - .4, b), v = seg(t, a, a + .3, out) * (1 - seg(t, b - .2, b)); p.show(v); p.g.scale.setScalar(big * (1 - .35 * o)); const i = seg(t, a, a + .9, out) - o * .5; p.g.position.set(xc, lerp(1.2, 2.35, i) + Math.sin(t * .8 + dir) * .018, 2.8); p.g.rotation.set(lerp(-.5, -.02, i), dir * .09 + Math.sin(t * .5) * .035, 0); return v > 0; };
  if (card(siteL, XL, 15.5, 19.25, 1)) drawSiteL(t); if (card(siteR, XR, 19.45, 25.2, -1)) drawSiteR(t);
  if (card(web, XL, 30.35, 32.35, 1, 1.2)) drawWeb(t); if (card(book, XL, 32.25, 35.8, -1, 1.24)) drawBook(t);
  const ck = seg(t, 30.8 + SH, 31.2 + SH, out); cta.show(ck); if (ck > 0) { cta.g.position.set(XL, lerp(2.9, 3.42, ck) + Math.sin(t) * .012, 3.2); cta.g.rotation.set(lerp(-.7, 0, ck), Math.sin(t * .6) * .04, 0); drawCta(t - SH); }

  dust.position.set(Math.sin(t * .12) * .4, t * .035, 0);
  key.intensity = 420 * (1 - .35 * seg(t, 25, 26) + .3 * seg(t, 29, 30));
  const v = [1, 2, 3, 4, 5, 6, 7].map(c => hermite(c, camT));
  camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  renderReflection(); renderer.setRenderTarget(main); renderer.render(scene, camera);
  post(T, v[2] - v[6], 1.75, 1.12);
  X.globalAlpha = 1; X.drawImage(renderer.domElement, 0, 0); captions(t, T);
};
window.grab = (t, q = .96) => { window.renderFrame(t); return o2.toDataURL('image/jpeg', q); };
window.ready = true;
