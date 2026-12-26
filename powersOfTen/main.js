// Powers of Ten Explorer #2.
// All positions are metres in double precision, measured from ONE GOLD ATOM (the deepest place you can go).
// Doubles keep 16 digits, so precision is finest exactly where the zoom ends. Every frame the whole world is
// shifted to the focus and divided by the camera distance D, so the GPU always sees a scene about 1 unit across.
// Axes: x east, y up, z south.
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const V = (x, y, z) => [x, y, z];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len = a => Math.hypot(a[0], a[1], a[2]);
const nrm = a => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rad = Math.PI / 180;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* ---------- the world, in metres ---------- */
const R = 6.371e6, AU = 1.495979e11, GY = -1.1;            // GY: ground is 1.1 m below the atom
const EARTH = V(0, GY - R, 0);
const dirOf = (az, el) => V(Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), -Math.cos(az * rad) * Math.cos(el * rad));
const SUND = dirOf(118, 34), SUN = add(EARTH, SUND, AU);
const MOON = add([0, 0, 0], dirOf(274, 5.2), 3.844e8), RM = 1.7374e6;
const ARCH = V(-140, GY, 0);
const TOWER = { x: -640, z: 150, h: 168, w: 38 };
const CHAIR = V(-0.75, GY, 0.1);
const PIT = { x: -3.5, z: 0.5, r: 0.8, depth: 7.5 };
const HOLE = { x: 222e-6, r: 210e-6 };                      // perforation, centred on the 3 mm disc
const DISC = 1.5e-3;
const PLATE = V(-4.6e-6, 0, 2.4e-6), PLATE_W = 5.2e-6;
const NN = 0.2884e-9, D111 = 0.2355e-9, RAU = 0.1442e-9;    // gold: neighbour spacing, layer spacing, atom radius
const NL = 19, YS = -(NL - 1) * D111 - RAU;                 // specimen's top surface
const VIRUS = V(130e-9, YS + 50e-9, -90e-9);
const holeR = a => HOLE.r * (1 + 0.012 * Math.sin(3 * a + 1) + 0.006 * Math.sin(11 * a) + 0.003 * Math.sin(37 * a));

/* ---------- stops ---------- */
const STOPS = [
  ['Solar system', 1.25e13, 60, 48, 'Neptune’s orbit just fits. Every planet is here at its true size, which is why you can’t see one.', 'Orbit sizes are real, drawn as circles; where each planet sits along its orbit is invented.'],
  ['Inner planets', 6e11, 60, 48, 'Sunlight takes a little over eight minutes to reach the third circle.', 'Sizes and distances are real; positions along the orbits are invented.'],
  ['Earth and Moon', 5.4e8, 8, 32, 'About thirty Earths would fit in the gap between these two.', 'Sizes and distance are real averages.'],
  ['Earth', 2.3e7, 8, 66, 'North America faces you. Turn on Log tiling to see the mesh crowd toward St. Louis.', 'The surface comes from satellite images. The stars are invented.'],
  ['River city', 1.4e4, 78, 38, 'The Mississippi passes downtown St. Louis. One mesh covers both this and the whole planet.', 'The river’s bends, the streets and the buildings are a sketch, not a map.'],
  ['The Arch', 430, 84, 3, 'The Gateway Arch is as wide as it is tall. Something white is setting behind it.', 'The Arch follows its published equation. The skyscrapers are invented.'],
  ['A chair', 3.4, 38, 17, 'Someone left tweezers on the seat. The speck floating beside it is the way down.', 'All invented, at everyday sizes.'],
  ['Specimen', 5.2e-3, 40, 48, 'A 3 mm disc, the size that fits an electron microscope’s holder. The hole in the middle was milled through it.', 'A typical shape, modelled.'],
  ['Hole’s edge', 1.1e-4, 120, 40, 'Beside the hole the disc is thin enough for electrons to pass. A few blood cells have landed here.', 'Modelled from typical sizes. One of them deserves a second look.'],
  ['Platelets', 1.6e-5, 150, 42, 'The dimpled disc is a red blood cell. The small lumps are platelets.', 'Modelled. The colours are close to life, though single cells are much paler.'],
  ['Virus', 5e-7, 60, 28, 'Smaller than a wave of visible light, so an ordinary light microscope couldn’t show this view sharply.', 'A generic spiked virus, modelled. From here down, colours are invented.'],
  ['Gold particle', 1.15e-8, 50, 30, 'A few thousand gold atoms on a film of carbon. Its flat top is one sheet of atoms.', 'Atom spacing is the measured value for gold; the particle’s shape and the carbon are modelled.'],
  ['Atoms', 1.25e-9, 35, 52, 'Each atom has six neighbours in its own sheet, packed like oranges.', 'Spheres mark where the atoms are. Real atoms have no hard surface or colour.'],
].map(([n, w, yaw, pit, t, r]) => ({ n, w, L: Math.log10(w), yaw, pit, t, r }));
const LMAX = 13.3, LMIN = -9.62;

/* Focus along the guided zoom. Linear in width, so one point stays fixed on screen between keys. */
const PATH = [[3e13, SUN], [1e13, SUN], [4e11, EARTH], [5.4e8, add(EARTH, sub(MOON, EARTH), 0.5)], [2.3e7, EARTH], [2e6, V(-140, 80, 0)], [430, V(-140, 84, 0)],
  [40, V(-1.2, -0.5, 0.1)], [3.4, V(-0.55, -0.55, 0.1)], [0.05, V(HOLE.x, 0, 0)], [2e-3, V(HOLE.x, 0, 0)], [1.1e-4, V(3e-6, 0, 0)],
  [1.6e-5, V(-3.4e-6, 0, -1.2e-6)], [2e-6, V(0, 0, 0)], [5e-7, V(5.5e-8, 2e-8, -3.5e-8)], [6e-8, V(0, -2e-9, 0)], [1.15e-8, V(0, -2e-9, 0)], [1.25e-9, V(0, 0, 0)], [1e-11, V(0, 0, 0)]];
function path(w) {
  for (let i = 1; i < PATH.length; i++) if (w >= PATH[i][0]) {
    const [a, A] = PATH[i - 1], [b, B] = PATH[i], k = cl((w - b) / (a - b), 0, 1);
    return add(B, sub(A, B), k);
  }
  return V(0, 0, 0);
}

/* ---------- renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, logarithmicDepthBuffer: true }); }
catch (e) { $('msg').textContent = 'This page needs WebGL, which this browser has turned off.'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), FOV = 40;
const camera = new THREE.PerspectiveCamera(FOV, 1, 1e-3, 1e12);
const sunL = new THREE.DirectionalLight(0xfff4e6, 3.2), hemi = new THREE.HemisphereLight(0xcfe2ff, 0x8a8372, 1);
sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.normalBias = 0.004; sunL.shadow.bias = -0.0006;
Object.assign(sunL.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 24 });
scene.add(sunL, sunL.target, hemi);
const fog = scene.fog = new THREE.Fog(0xb9cfe0, 1, 2);

// Uniforms shared by the ground and the specimen: noise whose octaves slide with the zoom, so there is always fresh detail.
const U = { uFoc: { value: new THREE.Vector3() }, uD: { value: 1 }, uF0: { value: 2 }, uK0: { value: 0 }, uL: { value: 0 }, uTile: { value: 0 }, uMap: { value: null } };
// Electron view. uEl: 0 colour, 1 scanning-electron grey. uT: 0 surfaces, 1 see-through. uBg: the empty background.
const E = { uEl: { value: 0 }, uT: { value: 0 }, uBg: { value: new THREE.Color(0) }, uGain: { value: 1 }, uCue: { value: 0.8 }, uPx: { value: 0.001 }, uPar: { value: 0 } };
const EPARS = '\nuniform float uEl,uT; uniform vec3 uBg;\n';
const eFrag = bg => `if(uEl>0.){float c=abs(dot(normalize(normal),normalize(vViewPosition)));
 vec3 sem=vec3((.07+.12/(c+.14))*(.4+1.3*dot(diffuseColor.rgb,vec3(.33)))*(.55+.95*max(dot(normalize(normal),vec3(-.52,.62,.59)),0.)));
 outgoingLight=mix(mix(outgoingLight,sem,uEl),${bg},uT);}
#include <opaque_fragment>`;

const NOISE = `
uniform vec3 uFoc; uniform float uD,uF0,uL,uTile; uniform int uK0; varying vec3 vW; varying vec2 vG;
float h2(ivec2 c,int k){uint n=uint(c.x)*374761393u+uint(c.y)*668265263u+uint(k)*2246822519u;n=(n^(n>>13))*1274126177u;n^=n>>16;return float(n&65535u)/65535.;}
float vn(vec2 p,int k){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 c=ivec2(i);
 return mix(mix(h2(c,k),h2(c+ivec2(1,0),k),f.x),mix(h2(c+ivec2(0,1),k),h2(c+ivec2(1,1),k),f.x),f.y)-.5;}
float mn(vec2 p){float t=log2(uF0)-1.,s=0.,f=uF0;vec2 fw=fwidth(p);float w=max(fw.x,fw.y);
 for(int i=0;i<7;i++){float a=i==0?t:i==6?1.-t:1.;a*=1.-smoothstep(.25,.9,f*w);if(a>.001)s+=a*vn(p*f,uK0+i);f*=2.;}return s;}
float grid(){vec2 g=abs(fract(vG-.5)-.5)/max(fwidth(vG),vec2(1e-6));return (1.-smoothstep(.6,1.6,min(g.x,g.y)))*step(fwidth(vG.x),.6);}
`;
function patch(mat, body, extraPars = '', vert = '', vpars = '', film = 'uBg') {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, E);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uFoc; attribute vec2 grd; varying vec3 vW; varying vec2 vG;' + vpars)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz+uFoc; vG=grd;' + vert);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + EPARS + NOISE + extraPars)
      .replace('#include <opaque_fragment>', eFrag(film))
      .replace('#include <map_fragment>', body);
  };
  mat.customProgramCacheKey = () => body;   // otherwise three.js would share one program between the two
  return mat;
}

/* ---------- objects ---------- */
const objs = [];   // {o, p: metres, s: metres per local unit, r: radius (m), lo/hi: log10 width range, far}
function put(o, p, s, opt = {}) { scene.add(o); const e = { o, p, s, r: 1, lo: -99, hi: 99, ...opt }; o.userData.e = e; objs.push(e); return e; }
const std = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o }); m.onBeforeCompile = s => { Object.assign(s.uniforms, E); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + EPARS).replace('#include <opaque_fragment>', eFrag('uBg')); }; return m; };
const picks = [];
const shade = m => { m.castShadow = m.receiveShadow = true; return m; };

// Log-polar mesh: rings spaced by equal ratios about the centre.
function logPolar(radii, seg, fn) {
  const pos = [], grd = [], nor = [], idx = [];
  radii.forEach((r, i) => { for (let j = 0; j <= seg; j++) { const [p, n] = fn(r, j / seg * 2 * Math.PI, i); pos.push(...p); nor.push(...n); grd.push(i, j); } });
  for (let i = 0; i + 1 < radii.length; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('grd', new THREE.Float32BufferAttribute(grd, 2)); g.setIndex(idx); return g;
}
/* the planet */
const gR = []; for (let r = 0.01; r < 0.12 * R; r *= 1.19) gR.push(r);
for (let k = 1, t0 = gR.at(-1) / R; k <= 44; k++) gR.push((t0 + (Math.PI - t0) * k / 44) * R);
const SEG = 160;
const gGeo = logPolar(gR, SEG, (r, a) => { const t = r / R, s = Math.sin(t), h = Math.sin(t / 2); return [[R * s * Math.sin(a), -2 * R * h * h, -R * s * Math.cos(a)], [s * Math.sin(a), Math.cos(t), -s * Math.cos(a)]]; });
{ // direction of each vertex in Earth's own frame, for the map
  const la = 38.6247 * rad, lo = -90.1848 * rad, up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], ea = [-Math.sin(lo), Math.cos(lo), 0], no = crs(up, ea);
  const n = gGeo.attributes.normal, d = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) d[i * 3 + k] = n.getX(i) * ea[k] + n.getY(i) * up[k] - n.getZ(i) * no[k];
  gGeo.setAttribute('ecf', new THREE.BufferAttribute(d, 3));
}
const ground = new THREE.Mesh(gGeo, patch(std(0xffffff, { roughness: 1 }), `
 vec2 m=vW.xz*uD; float r=length(m);
 vec2 pc=m-vec2(${PIT.x.toFixed(2)},${PIT.z.toFixed(2)}); if(uL<2.5&&length(pc)<${PIT.r.toFixed(2)})discard;
 vec3 e=normalize(vE); vec2 uv=vec2(atan(e.y,e.x)/6.2831853+.5,asin(clamp(e.z,-1.,1.))/3.14159265+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5);
 vec3 far=textureGrad(uMap,uv,dx,dy).rgb;
 float near=(1.-smoothstep(3e4,1.6e5,r))*(1.-smoothstep(5.6,6.5,uL));
 vec3 col=far;
 if(near>0.){
  float n=mn(vW.xz);
  vec3 grass=mix(vec3(.10,.17,.045),vec3(.20,.25,.08),clamp(.5+n*.7,0.,1.));
  vec3 fields=mix(grass,vec3(.27,.25,.13),smoothstep(-.1,.5,vn(m/2300.,91)+vn(m/700.,92)*.6));
  float cx=390.+2200.*sin(m.y/12000.)*sin(m.y/5000.), dr=abs(m.x-cx)-300., aw=max(fwidth(m.x),.5);
  float town=(1.-smoothstep(6e3,1.4e4,r+4e3*vn(m/1500.,93)))*(m.x<cx?smoothstep(-310.,-330.,m.x):.55*smoothstep(1200.,1400.,m.x-cx));
  vec2 st=abs(fract(m/vec2(110.,90.)+.5)-.5)*vec2(110.,90.); float fs=max(fwidth(m.x),fwidth(m.y));
  float road=1.-smoothstep(7.-fs*.5,7.+fs,min(st.x,st.y)); road=mix(road,.14,smoothstep(12.,60.,fs));
  vec3 block=mix(vec3(.23,.21,.185),vec3(.30,.25,.20),clamp(.5+vn(floor(m/vec2(110.,90.)+.5),94),0.,1.))*(1.+.25*n);
  vec3 nearc=mix(r<3e3?mix(grass,fields,smoothstep(1500.,3000.,r)):fields,mix(block,vec3(.11,.11,.115),road),town);
  nearc=mix(nearc,mix(vec3(.13,.145,.12),vec3(.17,.17,.135),.5+n*.4),1.-smoothstep(-aw,aw,dr));
  nearc=mix(nearc,vec3(.34,.32,.28)*(1.+.12*n),(1.-smoothstep(1.4,1.6,length(pc)*.9))*step(uL,4.));
  col=mix(far,nearc,near);
 }
 if(uTile>0.)col=mix(col,vec3(1.,.9,.3),grid()*uTile);
 diffuseColor.rgb=col;`, 'uniform sampler2D uMap; varying vec3 vE;\n', 'vE=ecf;', 'attribute vec3 ecf; varying vec3 vE;'));
ground.receiveShadow = true; ground.frustumCulled = false;
put(ground, V(0, GY, 0), 1, { lo: -3.2, surround: true }); picks.push(ground);
const atm = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { s: { value: new THREE.Vector3(...SUND) }, a: { value: 1 } },
  vertexShader: `#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 n,v;void main(){n=normalize(position);vec4 w=modelMatrix*vec4(position,1.);v=normalize(w.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}`,
  fragmentShader: `#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 s;uniform float a;varying vec3 n,v;void main(){\n#include <logdepthbuf_fragment>\nfloat k=clamp(dot(normalize(n),normalize(v))/.26,0.,1.);gl_FragColor=vec4(vec3(.25,.5,1.)*k*k*a*smoothstep(-.25,.4,dot(normalize(n),s)),1.);}`
}));
const atmE = put(atm, EARTH, R * 1.028, { r: R, lo: 6.2, hi: 9.4 });

/* pit behind the chair */
{
  const g = new THREE.CylinderGeometry(PIT.r, PIT.r, PIT.depth, 64, 30, true), c = [], q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const d = PIT.depth / 2 - q.getY(i), k = (d < 0.4 ? 0.10 : 0.30 - 0.07 * Math.floor(d / 0.9 % 3)) * Math.exp(-d * 0.24); c.push(k, k * 0.8, k * 0.58); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const w = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  put(w, V(PIT.x, GY - PIT.depth / 2, PIT.z), 1, { r: 8, lo: -3, hi: 2.5 });
  const b = new THREE.Mesh(new THREE.CircleGeometry(PIT.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a3420 }));
  put(b, V(PIT.x, GY - PIT.depth, PIT.z), 1, { r: 8, lo: -3, hi: 2.5 }); picks.push(w, b);
}
/* the Arch: the published weighted catenary for the centroid of a triangular section (feet) */
{
  const N = 120, ring = [];
  for (let i = 0; i <= N; i++) {
    const x = -299.2239 + 598.4478 * i / N, y = 693.8597 - 68.7672 * Math.cosh(0.0100333 * x), dy = -68.7672 * 0.0100333 * Math.sinh(0.0100333 * x), l = Math.hypot(1, dy);
    const nz = -dy / l, ny = 1 / l, s = 2 * Math.sqrt((125.1406 + (625.0925 - y) * 1.81977) / Math.sqrt(3)), a = s / Math.sqrt(3);
    const P = (u, b) => [b * 0.3048, (y + ny * u) * 0.3048, (x + nz * u) * 0.3048];
    ring.push([P(-a, 0), P(a / 2, s / 2), P(a / 2, -s / 2)]);
  }
  const pos = []; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const A = ring[i][k], B = ring[i][(k + 1) % 3], C = ring[i + 1][k], D = ring[i + 1][(k + 1) % 3]; pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = shade(new THREE.Mesh(g, std(0xdfe5ea, { roughness: 0.32, metalness: 0.35, side: THREE.DoubleSide })));
  put(m, ARCH, 1, { r: 200, lo: -3, hi: 5.6 }); picks.push(m);
}
/* downtown */
{
  const L = [];
  for (let i = -16; i <= -4; i++) for (let j = -9; j <= 9; j++) for (let k = 0; k < 2; k++) {
    const x = i * 110 + 55 - 330 + 330, z = j * 90 + 45, d = Math.hypot((x + 750) / 420, z / 420);
    if (x > -350 || Math.hypot(x - TOWER.x, z - TOWER.z) < 95 || (x > TOWER.x && Math.abs(z - TOWER.z) < 80) || rnd() < 0.18) continue;
    const h = 10 + 105 * Math.exp(-d * d) * (0.25 + 0.75 * rnd()) + 14 * rnd(); L.push([x + (k ? 21 : -21), z + (rnd() - 0.5) * 8, 30 + rnd() * 8, 48 + rnd() * 18, h]);
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), std(0xffffff), L.length), M = new THREE.Matrix4(), C = new THREE.Color();
  const pal = [0xa8988a, 0xc9c0b2, 0x8f5f4c, 0xb9bdc2, 0x7d8890, 0xd6cfc4];
  L.forEach(([x, z, w, d, h], i) => { M.makeScale(w, h, d).setPosition(x, 0, z); m.setMatrixAt(i, M); m.setColorAt(i, C.set(pal[Math.floor(rnd() * 6)])); });
  shade(m); m.computeBoundingSphere(); m.frustumCulled = false; put(m, V(0, GY - 0.05, 0), 1, { r: 1500, lo: -3, hi: 5.4 }); picks.push(m);
  const t = new THREE.Group(), body = shade(new THREE.Mesh(new THREE.BoxGeometry(TOWER.w, TOWER.h, TOWER.w), std(0x3f5f78, { roughness: 0.3, metalness: 0.3 }))); body.position.y = TOWER.h / 2; t.add(body);
  for (let y = 6; y < TOWER.h - 2; y += 8) { const b = new THREE.Mesh(new THREE.BoxGeometry(TOWER.w + 0.8, 1.6, TOWER.w + 0.8), std(0xd9dde0)); b.position.y = y; t.add(b); }
  put(t, V(TOWER.x, GY, TOWER.z), 1, { r: 170, lo: -3, hi: 5.4 }); picks.push(t);
}
/* chair and tweezers */
{
  const g = new THREE.Group(), wood = std(0x9a5a2c, { roughness: 0.55 }), steel = std(0xc8ced4, { roughness: 0.3, metalness: 0.5 });
  const box = (w, h, d, x, y, z, m = wood, rx = 0) => { const b = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); b.position.set(x, y, z); b.rotation.z = rx; g.add(b); return b; };
  box(0.44, 0.035, 0.44, 0, 0.45, 0);
  for (const [x, z] of [[0.19, 0.19], [0.19, -0.19]]) box(0.04, 0.44, 0.04, x, 0.22, z);
  for (const z of [0.19, -0.19]) box(0.04, 0.92, 0.04, -0.2, 0.46, z);
  for (const y of [0.62, 0.73, 0.84]) box(0.02, 0.06, 0.36, -0.2, y, 0);
  for (const z of [0.19, -0.19]) box(0.36, 0.025, 0.025, 0, 0.2, z);
  for (const s of [1, -1]) { const t = box(0.12, 0.003, 0.006, 0.05, 0.471, 0.02 + s * 0.005, steel); t.rotation.y = s * 0.07 + 0.5; }
  put(g, CHAIR, 1, { r: 0.6, lo: -3.2, hi: 4.2 }); picks.push(g);
}
/* specimen: top face is a log-polar mesh about the atom, sides and underside are plain; local unit = micrometre */
{
  const rr = []; for (let r = 1e-4; r < 1; r *= 1.35) rr.push(r); const K = 60; for (let k = 0; k <= K; k++) rr.push(k);
  const n0 = rr.length - K - 1, S = 192;
  const g = logPolar(rr, S, (r, a, i) => {
    const cx = HOLE.x, ux = Math.sin(a), rim = (ux * cx + Math.sqrt(DISC * DISC - cx * cx * (1 - ux * ux))) * 1e6;
    const q = i < n0 ? r : Math.pow(rim, r / K); return [[q * ux, 0, -q * Math.cos(a)], [0, 1, 0]];
  });
  const mat = patch(std(0xffffff, { roughness: 0.45, metalness: 0.15 }), `
 vec2 h=vW.xz*uD*1e6-vec2(${(HOLE.x * 1e6).toFixed(1)},0.); float a=atan(h.y,h.x);
 if(length(h)<${(HOLE.r * 1e6).toFixed(1)}*(1.+.012*sin(3.*a+1.)+.006*sin(11.*a)+.003*sin(37.*a)))discard;
 float n=mn(vW.xz),edge=exp(-max(length(h)-210.,0.)/140.);
 diffuseColor.rgb=mix(vec3(.40,.43,.47),vec3(.30,.36,.46),edge)*(1.+.42*n);
 if(uTile>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.3),grid()*uTile);`, '', '', '', '(uBg*(1.+.1*n)+vec3(.011*(1.+1.2*n))*(1.-uBg.r))');
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; m.userData.spec = 1;
  put(m, V(0, YS, 0), 1e-6, { r: DISC, hi: 1.7 }); picks.push(m);
  // profile from the thin edge of the hole, along the dished underside, to the rim
  const prof = [[0, 0], [0, -0.3], [40, -3], [120, -12], [330, -45], [600, -60], [1290, -60], [1290, 0]], pos = [], N = 384;
  const P = (k, a) => { const [d, y] = prof[k], b = holeR(a) * 1e6, r = d >= 1290 ? 1500 : b + d; return [r * Math.cos(a), y, r * Math.sin(a)]; };
  for (let k = 0; k + 1 < prof.length; k++) for (let j = 0; j < N; j++) { const a = j / N * 2 * Math.PI, b = (j + 1) / N * 2 * Math.PI; pos.push(...P(k, a), ...P(k + 1, a), ...P(k, b), ...P(k, b), ...P(k + 1, a), ...P(k + 1, b)); }
  const u = new THREE.BufferGeometry(); u.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); u.computeVertexNormals();
  const um = new THREE.Mesh(u, std(0x7d858f, { roughness: 0.5, side: THREE.DoubleSide })); um.castShadow = true;
  put(um, V(HOLE.x, YS, 0), 1e-6, { r: DISC, lo: -5.6, hi: 1.7 }); picks.push(um);
}
/* blood: platelets and a red cell; local unit = micrometre */
{
  const lump = s => { const g = new THREE.IcosahedronGeometry(0.5, 24), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), e = Math.hypot(x, z) * 2, k = 1 + 0.05 * (Math.sin(5 * a + s) + 0.6 * Math.sin(9 * a + 2 * s)) * e * e * (Math.abs(Math.sin(a)) + 0.0), b = 1 + 0.16 * Math.sin(14 * x + s) * Math.sin(13 * z + s); q.setXYZ(i, x * k, y * 0.3 * b, z * k); } g.computeVertexNormals(); return g; };
  const mat = std(0xd9b6c4, { roughness: 0.6 });
  const pl = [[PLATE[0] * 1e6, PLATE[2] * 1e6, PLATE_W * 1e6], [-9.5, -1.5, 2.5], [3.2, 5.6, 2.2], [-3.6, 8.4, 2.8], [4.2, -6.2, 2.4], [-16, 6, 2.6], [-13, 13, 2.3], [1.5, -14, 2.7]];
  pl.forEach(([x, z, w], i) => { const m = shade(new THREE.Mesh(lump(i), mat)); m.userData.plate = !i; put(m, V(x * 1e-6, YS + w * 0.13e-6, z * 1e-6), w * 1e-6, { r: w * 0.5e-6, lo: -6.6, hi: -2.4, solid: 1 }); picks.push(m); });
  const pr = []; for (let i = 0; i <= 40; i++) { const r = i / 40, t = Math.sqrt(1 - r * r) * (0.207 + 2.003 * r * r - 1.123 * r ** 4) * 0.5 * 0.9; pr.push(new THREE.Vector2(r * 3.75, t * 2.6)); }
  for (let i = 39; i >= 0; i--) pr.push(new THREE.Vector2(pr[i].x, -pr[i].y));
  const rg = new THREE.LatheGeometry(pr.reverse(), 72);
  for (const [x, z] of [[-6.5, -8.4], [-22, -4], [-19, 19]]) { const m = shade(new THREE.Mesh(rg, std(0xb3261c, { roughness: 0.42, side: THREE.DoubleSide }))); put(m, V(x * 1e-6, YS + 1.25e-6, z * 1e-6), 1e-6, { r: 4e-6, lo: -6.6, hi: -2.4, solid: 1 }); picks.push(m); }
}
/* virus; local unit = nanometre */
{
  const g = new THREE.Group(), c = shade(new THREE.Mesh(new THREE.SphereGeometry(38, 48, 32), std(0x6f7fb0))); g.add(c);
  const N = 74, sp = shade(new THREE.InstancedMesh(new THREE.CylinderGeometry(3.2, 1.3, 12, 10).translate(0, 6, 0), std(0xe07a4f), N)), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); M.compose(d.clone().multiplyScalar(38), q.setFromUnitVectors(up, d), new THREE.Vector3(1, 1, 1)); sp.setMatrixAt(i, M); }
  g.add(sp); put(g, VIRUS, 1e-9, { r: 5e-8, lo: -8.6, hi: -4.6, solid: 1 }); picks.push(g);
}
/* gold particle: (111) layers stacked ABC; only atoms with a missing neighbour are drawn. local unit = nanometre */
let nGold = 0, gold = [], carbon = [];
{
  const a = NN * 1e9, d = D111 * 1e9, all = [];
  for (let j = 0; j < NL; j++) for (let u = -14; u <= 14; u++) for (let v = -14; v <= 14; v++) { const o = j % 3, x = (u + v / 2) * a + o * a / 2, z = v * a * Math.sqrt(3) / 2 + o * a / (2 * Math.sqrt(3)), y = -j * d; if (x * x + z * z + (y + 2.1) ** 2 < 2.72 ** 2) all.push([x, y, z]); }
  nGold = all.length; gold = all;
  const surf = all.filter(p => { let n = 0; for (const q of all) { const s = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (s > 0.001 && s < 0.1) n++; } return n < 12; });
  const inst = (pts, r, mat) => { const m = shade(new THREE.InstancedMesh(new THREE.SphereGeometry(r, 28, 20), mat, pts.length)), M = new THREE.Matrix4(); pts.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(...p))); m.computeBoundingSphere(); m.frustumCulled = false; return m; };
  const au = inst(surf, RAU * 1e9, std(0xe0a526, { roughness: 0.35, metalness: 0.2 })); au.userData.atom = surf; put(au, V(0, 0, 0), 1e-9, { r: 3e-9, hi: -6.6, solid: 1 }); picks.push(au);
  const c = [], ys = YS * 1e9; for (let i = 0; i < 5200; i++) { const r = 17 * Math.sqrt(rnd()), t = rnd() * 6.2832; if (rnd() > (r - 9) / 9) c.push([r * Math.cos(t), ys - 0.02 - 0.05 * rnd(), r * Math.sin(t)]); }
  carbon = c; const cm = inst(c, 0.085, std(0x59626d)); cm.castShadow = false; put(cm, V(0, 0, 0), 1e-9, { r: 2e-8, hi: -7.2, solid: 1 });
}
/* ---------- see-through electron objects ----------
   Each adds "optical depth" t along the ray and the blend gives 1-exp(-t) (bright on dark) or exp(-t) (dark on light).
   Both are independent of drawing order, so each eye gets a true projection from where it is. */
const glow = [];
const blendOf = (m, bf) => { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = bf ? THREE.ZeroFactor : THREE.OneMinusDstColorFactor; m.blendDst = bf ? THREE.OneMinusSrcColorFactor : THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; };
const CUE = 'uniform float uCue,uPar;float cue(float z){float d0=-viewMatrix[3].z;return clamp(1.+uCue*3.*(d0+z),.3,2.);}';
function glowMat(vs, fs, un = {}) { const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uT: E.uT, uGain: E.uGain, uCue: E.uCue, uPx: E.uPx, uPar: E.uPar, k: { value: 1 }, ...un }, vertexShader: CUE + vs, fragmentShader: 'uniform float uT,uGain,k;' + fs }); blendOf(m, false); glow.push(m); return m; }
// soft blobs: [x, y, z, radius, t at the centre]; never thinner than a pixel, with the total kept
function blobs(list, opt) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => b.slice(0, 3))), 3)); g.setAttribute('rw', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => b.slice(3))), 2)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, glowMat(`attribute vec3 c;attribute vec2 rw;uniform float uPx;varying vec2 q;varying float t;void main(){vec4 m=modelViewMatrix*vec4(c,1.);float r=rw.x*length(modelMatrix[0].xyz),p=uPx*mix(-m.z,1.,uPar),R=sqrt(r*r+.6*p*p);t=rw.y*r*r/(R*R)*cue(m.z)*max(smoothstep(.12,.4,-m.z),uPar);q=position.xy*2.3;m.xy+=q*R;gl_Position=projectionMatrix*m;}`,
    'varying vec2 q;varying float t;void main(){float e=exp(-dot(q,q))-.005;if(e<0.)discard;gl_FragColor=vec4(vec3(1.-exp(-t*e*uGain*uT*k)),1.);}'));
  m.frustumCulled = false; m.renderOrder = 5; opt.glow = 1; return put(m, opt.p, 1e-9, opt);
}
// spheres and shells: the path length through a sphere entered at normal n is 2 R (n.v)
function chord(R, Ri, per, opt) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), glowMat('varying vec3 n,v;varying float w;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=mix(-m.xyz,vec3(0.,0.,1.),uPar);w=cue(m.z);gl_Position=projectionMatrix*m;}',
    `varying vec3 n,v;varying float w;void main(){float c=max(dot(normalize(n),normalize(v)),0.),b=${(R * R).toFixed(3)}*(1.-c*c);float l=2.*${R.toFixed(3)}*c-2.*sqrt(max(${(Ri * Ri).toFixed(3)}-b,0.));gl_FragColor=vec4(vec3(1.-exp(-l*${per.toFixed(4)}*w*uGain*uT*k)),1.);}`));
  m.frustumCulled = false; m.renderOrder = 4; opt.glow = 1; return put(m, opt.p, 1e-9, opt);
}
{
  blobs(gold.map(a => [...a, 0.058, 0.19]), { p: V(0, 0, 0), r: 3e-9, hi: -7.05, fade: [-7.1, -7.45] });
  chord(2.72, 0, 0.3, { p: V(0, -2.1e-9, 0), r: 3e-9, lo: -7.5, hi: -5.2, fade: [-7.5, -7.15] });
  blobs(carbon.map(a => [...a, 0.07, 0.035]), { p: V(0, 0, 0), r: 2e-8, hi: -7.05, fade: [-7.1, -7.45] });
  const b = [], ball = R => { for (;;) { const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; if (len(v) < 1) return v.map(x => x * R); } };
  for (let i = 0; i < 420; i++) b.push([...ball(30), 2.4, 0.11]);
  for (let i = 0; i < 74; i++) { const y = 1 - 2 * (i + 0.5) / 74, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = [q * Math.cos(a), y, q * Math.sin(a)]; for (const [k, w, t] of [[41, 1.3, 0.16], [44, 1.6, 0.2], [48, 2.7, 0.36]]) b.push([...d.map(x => x * k), w, t]); }
  blobs(b, { p: VIRUS, r: 5e-8, lo: -8.6, hi: -5.2 }); chord(38, 33.5, 0.022, { p: VIRUS, r: 5e-8, lo: -8.6, hi: -5.2 });
}
/* Sun, Moon, planets, orbits */
const sunM = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false, toneMapped: false })); put(sunM, SUN, 6.957e8, { r: 6.957e8, far: 1, lo: -1.5, body: 'Sun' }); picks.push(sunM);
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,248,225,1)'); g.addColorStop(0.12, 'rgba(255,240,200,.55)'); g.addColorStop(0.4, 'rgba(255,225,170,.12)'); g.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: false })); s.scale.setScalar(0.14); put(s, SUN, 0, { r: 6.957e8, far: 1, lo: -1.5, spr: 1 }); }
const moonMat = std(0xffffff, { roughness: 1, fog: false }), moon = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), moonMat); put(moon, MOON, RM, { r: RM, far: 1, lo: -1.5, body: 'Moon' }); picks.push(moon);
const e1 = nrm(sub(EARTH, SUN)), nO = nrm(sub(V(0, 1, 0), [SUND[0] * SUND[1], SUND[1] ** 2, SUND[2] * SUND[1]])), e2 = crs(nO, e1);
const bodies = [['Sun', SUN, 6.957e8], ['Moon', MOON, RM], ['Earth', EARTH, R]];
for (const [n, a, rp, ph, c] of [['Mercury', 0.387, 2.44e6, 130, 0xa09890], ['Venus', 0.723, 6.05e6, 215, 0xe8d8b0], ['Earth', 1, 0, 0, 0x7fb2ff], ['Mars', 1.524, 3.39e6, 70, 0xd0704a], ['Jupiter', 5.203, 6.99e7, 320, 0xd9b48c], ['Saturn', 9.537, 5.82e7, 265, 0xe0cfa0], ['Uranus', 19.19, 2.54e7, 35, 0xa8dde0], ['Neptune', 30.07, 2.46e7, 200, 0x6f90f0]]) {
  const pts = []; for (let i = 0; i < 512; i++) { const t = i / 512 * 2 * Math.PI, k = [0, 1, 2].map(j => e1[j] * Math.cos(t) + e2[j] * Math.sin(t)); pts.push(new THREE.Vector3(...k)); }
  const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true, fog: false })); l.frustumCulled = false; put(l, SUN, a * AU, { r: a * AU, lo: 9.6, orbit: 1 });
  if (rp) { const p = add(SUN, add(e1.map(x => x * Math.cos(ph * rad)), e2, Math.sin(ph * rad)), a * AU), m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), std(c, { fog: false })); put(m, p, rp, { r: rp, far: 1, lo: 8 }); picks.push(m); bodies.push([n, p, rp]); }
}
/* sky */
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { day: { value: 0 }, mic: { value: 0 }, mA: { value: new THREE.Color() }, mB: { value: new THREE.Color() }, s: { value: new THREE.Vector3(...SUND) }, hz: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*1e3,1.);}',
  fragmentShader: `varying vec3 d;uniform float day,mic;uniform vec3 s,hz,mA,mB;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 r=normalize(d);float b=dot(r,normalize(vec3(.35,.72,.6)));float w=n(r*5.)*.6+n(r*13.)*.3+n(r*31.)*.18;
vec3 sp=vec3(.0016,.0018,.003)+exp(-b*b*22.)*w*w*vec3(.17,.145,.15)-exp(-b*b*160.)*smoothstep(.45,.75,n(r*7.+3.))*vec3(.09,.08,.08);
vec3 dy=mix(hz,vec3(.16,.34,.66),pow(clamp(r.y,0.,1.),.45))+pow(max(dot(r,s),0.),60.)*.35;
vec3 mc=mix(mA,mB,smoothstep(-1.,1.,r.y));
gl_FragColor=vec4(mix(mix(max(sp,0.),dy,day),mc,mic),1.);\n#include <colorspace_fragment>\n}`
})); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
const starM = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false });
const stars = (() => {
  const p = [], c = [], ax = nrm([0.35, 0.72, 0.6]);
  while (p.length < 9000) { const v = nrm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]), b = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; if (rnd() > 0.35 + Math.exp(-b * b * 14)) continue; p.push(...v.map(x => x * 1e5)); const k = 0.15 + 0.85 * rnd() ** 4, t = rnd(); c.push(k * (0.85 + 0.15 * t), k * 0.92, k * (1 - 0.15 * t)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const s = new THREE.Points(g, starM); s.frustumCulled = false; s.renderOrder = -9; scene.add(s); return s;
})();

/* ---------- state ---------- */
const S = { L: STOPS[5].L, yaw: STOPS[5].yaw, pit: STOPS[5].pit, f: null, follow: true, fly: null, ride: false, meas: false, names: true, A: null, B: null, dirty: true, el: 0, eon: false, bf: false, cue: true, bright: 0, st: 'flat', vh: 0, asp: 1.5, W: 1, D: 1 };
S.f = path(10 ** S.L);
const TH = Math.tan(FOV / 2 * rad);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rig = new THREE.Group(); scene.add(rig); rig.add(camera);   // in VR the headset moves the camera inside this rig
const VRF = [0, 1.2, -1.15];                                      // where the focus sits, metres from the viewer's feet
const inVR = () => renderer.xr.isPresenting || self.__fakeVR;
const v3 = new THREE.Vector3();
const cam = [0, 0, 0];       // camera in scaled units
const tmpC = new THREE.Color(), HZ = new THREE.Color(0xb4cbdd), MC = new THREE.Color(0x0d0f12);

function layout() {
  const W = S.W = 10 ** S.L, vr = inVR(), D = S.D = vr ? W / 1.5 : W / (2 * TH * S.asp);
  if (S.follow) S.f = path(W);
  const f = S.f, hAbove = f[1] - GY;
  // keep the eye above the ground near the surface
  let pit = S.pit; if (S.L < 6.3 && S.L > -2.7 && len(f) < 1e6) { const need = (Math.min(1.5, 0.02 * D + 0.03) - hAbove) / D; if (Math.sin(pit * rad) < need) pit = Math.asin(cl(need, -1, 1)) / rad; }
  S.pv = pit;
  const y = S.yaw * rad, p = pit * rad; cam[0] = Math.sin(y) * Math.cos(p); cam[1] = Math.sin(p); cam[2] = Math.cos(y) * Math.cos(p);
  if (vr) {   // turn and tilt the whole world about the focus; no tilt outdoors, so the horizon stays level
    const tilt = cl(S.pit - 17, -12, 90) * Math.max(ss(-1.6, -2.6, S.L), ss(5.8, 6.8, S.L)); if (!S.vh && camera.position.y > 0.3) S.vh = cl(camera.position.y - 0.36, 0.6, 1.5);
    rig.rotation.set(-tilt * rad, y, 0, 'YXZ'); rig.position.set(-VRF[0], -(S.vh || VRF[1]), -VRF[2]).applyEuler(rig.rotation); rig.updateMatrixWorld();
    v3.copy(camera.position).applyMatrix4(rig.matrixWorld); cam[0] = v3.x; cam[1] = v3.y; cam[2] = v3.z; if (len(cam) < 0.05) cam[2] += 0.05;
  } else { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(...cam); camera.lookAt(0, 0, 0); if (pit > 89.5) camera.up.set(-Math.sin(y), 0, -Math.cos(y)); else camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); }
  camera.updateMatrixWorld();
  const camM = add(f, cam, D), alt = len(sub(camM, EARTH)) - R;
  const day = Math.exp(-Math.max(alt, 0) / 2.2e4), el = S.el * ss(-1.5, -2.1, S.L), T = el * ss(-5.7, -6.15, S.L), mic = Math.max(ss(-2.0, -3.3, S.L), el);
  E.uEl.value = el; E.uT.value = T; E.uCue.value = S.cue ? 0.8 : 0; E.uGain.value = 10 ** S.bright * (1 + 0.9 * ss(-7.9, -9, S.L)); E.uPx.value = vr ? 0.0009 : 2 * TH / vh / Math.min(devicePixelRatio, 2);
  { const a = S.bf ? 0.62 * T : 0, k = 1 - el; sky.material.uniforms.mA.value.setRGB(0.035 * k + a + 0.004 * el, 0.04 * k + a + 0.004 * el, 0.05 * k + a + 0.004 * el); sky.material.uniforms.mB.value.setRGB(0.10 * k + a + 0.004 * el, 0.115 * k + a + 0.004 * el, 0.135 * k + a + 0.004 * el); MC.set(0x0d0f12).multiplyScalar(k).addScalar(a + 0.004 * el); E.uBg.value.setScalar(a * 1.9); }
  sky.material.uniforms.day.value = day; sky.material.uniforms.mic.value = mic; sky.material.uniforms.hz.value.copy(HZ);
  starM.opacity = (1 - day) * (1 - mic); stars.visible = starM.opacity > 0.01; stars.position.set(...cam);
  // haze outdoors, darkness beyond the specimen at small scales
  const hzFar = (5e4 + 12 * Math.max(alt, 0)) / Math.max(day * day, 1e-9) / D, mf = 14 + 1e4 * (1 - mic);
  fog.color.copy(HZ).lerp(MC, mic); fog.near = mic > 0 ? Math.min(hzFar * 0.1, mf * 0.25) : hzFar * 0.1; fog.far = mic > 0 ? Math.min(hzFar, mf) : hzFar;
  hemi.intensity = 0.06 + 1.3 * Math.max(day, 0) * (1 - mic) + 1.5 * mic;
  moonMat.emissive.copy(HZ).multiplyScalar(0.75 * day); moonMat.color.setScalar(1 + 0.6 * day);
  sunL.position.set(SUND[0] * 12, SUND[1] * 12, SUND[2] * 12); sunL.castShadow = S.L < 5;
  const b = 2.2 * TH * S.asp + 0.4, sc = sunL.shadow.camera; if (Math.abs(sc.right - b) > 1e-6) { sc.left = sc.bottom = -b; sc.right = sc.top = b; sc.updateProjectionMatrix(); }
  U.uFoc.value.set(f[0] / D, f[1] / D, f[2] / D); U.uD.value = D; U.uL.value = S.L;
  const k = Math.ceil(Math.log2(2 / D)); U.uK0.value = k; U.uF0.value = 2 ** k * D;
  // A microscope's beam is parallel, so on a screen the perspective flattens out once everything is see-through.
  const par = E.uPar.value = vr ? 0 : el * ss(-6.15, -6.8, S.L); if (!vr && (par > 0 || S.par)) { camera.updateProjectionMatrix(); if (par > 0) { const m = camera.projectionMatrix.elements; m[10] = m[14] = 0; m[11] = par - 1; m[15] = par; } S.par = par; }
  for (const e of objs) {
    const o = e.o; e.show = o.visible = S.L >= e.lo && S.L <= e.hi; if (!o.visible) continue;
    if (e.solid && T > 0.995) o.visible = false; if (e.glow) { if (T <= 0) { o.visible = e.show = false; continue; } if (e.fade) o.material.uniforms.k.value = ss(e.fade[0], e.fade[1], S.L); }
    let r = sub(e.p, f).map(x => x / D), s = e.s / D; e.k = 1;
    if (e.far) { const c = sub(r, cam), l = len(c); if (l > 1e5) { e.k = l / 1e5; r = add(cam, c, 1 / e.k); s /= e.k; } }
    o.position.set(...r); if (!e.spr) o.scale.setScalar(s);
    if (e.orbit) o.material.opacity = 0.75 * ss(9.6, 10.6, S.L);
    if (e.o === sunM && !e.far) o.visible = false;
  }
  atm.material.uniforms.a.value = 1 - day;
  { let i = 0; const cut = D * 1e-4; while (i < gR.length - 2 && gR[i + 1] < cut && S.follow) i++; ground.geometry.setDrawRange(i * SEG * 6, Infinity); }
}
/* metres -> screen pixels (null if behind) */
function proj(p) {
  let r = sub(p, S.f).map(x => x / S.D), c = sub(r, cam), l = len(c); if (l > 1e5) r = add(cam, c, 1e5 / l);
  v3.set(...r).applyMatrix4(camera.matrixWorldInverse); if (v3.z > -1e-3) return null; const z = -v3.z; v3.applyMatrix4(camera.projectionMatrix);
  return [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh, z];
}
/* ---------- numbers ---------- */
const UNITS = [['nm', 1e-9], ['µm', 1e-6], ['mm', 1e-3], ['m', 1], ['km', 1e3], ['million km', 1e9], ['billion km', 1e12]];
const sup = n => String(n).replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? '⁻');
const sig = (x, n = 3) => { const y = +x.toPrecision(n); return y >= 1e4 ? y.toLocaleString('en-US') : String(y); };
function fmt(m, n = 3) { let u = UNITS[0]; for (const q of UNITS) if (m >= q[1] * 0.9995) u = q; return sig(m / u[1], n) + ' ' + u[0]; }
const sci = m => { let e = Math.floor(Math.log10(m)), a = m / 10 ** e; if (a >= 9.95) { a = 1; e++; } return `${a.toFixed(1)} × 10${sup(e)} m`; };
function dur(t) { if (t < 1e-15) return sig(t * 1e18, 2) + ' attoseconds'; if (t < 1e-12) return sig(t * 1e15, 2) + ' femtoseconds'; if (t < 1e-9) return sig(t * 1e12, 2) + ' picoseconds'; if (t < 1e-6) return sig(t * 1e9, 2) + ' nanoseconds'; if (t < 1e-3) return sig(t * 1e6, 2) + ' microseconds'; if (t < 1) return sig(t * 1e3, 2) + ' milliseconds'; if (t < 90) return sig(t, 2) + ' seconds'; if (t < 5400) return sig(t / 60, 2) + ' minutes'; return sig(t / 3600, 2) + ' hours'; }

/* ---------- labels ---------- */
const LABELS = [...bodies.map(([n, p]) => n === 'Moon' ? [n, p, 8, 9.7] : n === 'Sun' ? [n, p, 9.8, 12.7] : n === 'Earth' ? [n, p, 7.6, 12.2] : ['Mercury', 'Venus', 'Mars'].includes(n) ? [n, p, 10.6, 12.3] : [n, p, 11.8, 99]),
  ['St. Louis', V(0, 0, 0), 5, 7.5], ['Gateway Arch', V(-140, 200, 0), 1.9, 4.4], ['Mississippi River', V(390, GY, 200), 2.9, 5], ['Skyscraper', V(TOWER.x, TOWER.h + 6, TOWER.z), 2, 3.9], ['Specimen', V(HOLE.x, 0.003, 0), -1.7, 1.6], ['Chair', V(-0.95, -0.1, 0.1), 0.1, 3.5], ['Hole', V(PIT.x, GY, PIT.z), 0.1, 1.7], ['Tweezers', V(-0.7, -0.62, 0.12), -0.9, 0.75],
  ['Perforation', V(HOLE.x, 0, 0), -3.7, -1.9], ['Red blood cell', V(-6.5e-6, 2e-6, -8.4e-6), -5.4, -3.9], ['Platelet', V(PLATE[0], 1e-6, PLATE[2]), -5.6, -4.1], ['Virus', V(VIRUS[0], VIRUS[1] + 5e-8, VIRUS[2]), -7.4, -5.6], ['Gold particle', V(0, 6e-10, 0), -8.3, -6.2], ['Carbon film', V(5.2e-9, YS, 3.2e-9), -8.4, -7.6]];
const lab = LABELS.map(([n]) => { const s = document.createElement('span'); s.textContent = n; s.hidden = true; $('lab').append(s); return s; });
function overlay() {
  LABELS.forEach(([, p, lo, hi], i) => { const q = S.names && S.L > lo && S.L < hi && proj(p), s = lab[i], on = q && q[0] > 0 && q[0] < vw - 40 && q[1] > 86 && q[1] < vh - 14; s.hidden = !on; if (on) s.style.transform = `translate(${q[0] + 9}px,${q[1] - 24}px)`; });
  const a = S.A && proj(S.A), b = S.B && proj(S.B), set = (e, q) => { e.setAttribute('visibility', q ? 'visible' : 'hidden'); if (q) { e.setAttribute('cx', cl(q[0], -1e5, 1e5)); e.setAttribute('cy', cl(q[1], -1e5, 1e5)); } };
  set($('pa'), a); set($('pb'), b); const l = $('ln'); l.setAttribute('visibility', a && b ? 'visible' : 'hidden'); if (a && b) ['x1', 'y1', 'x2', 'y2'].forEach((k, i) => l.setAttribute(k, cl([...a.slice(0, 2), ...b.slice(0, 2)][i], -1e5, 1e5)));
  const W = S.W; $('w').textContent = fmt(W) + ' across';
  $('w2').textContent = S.meas ? (S.A && S.B ? `Measured: ${fmt(len(sub(S.A, S.B)))} (${sci(len(sub(S.A, S.B)))})` : S.A ? 'Now click the second point. You can zoom first.' : 'Click the first point.') : `${sci(W)} · light crosses in ${dur(W / 2.998e8)}`;
  const t = W * 0.28, e = 10 ** Math.floor(Math.log10(t)), n = [5, 2, 1].find(k => k * e <= t) * e; $('bl').style.width = n / W * vw + 'px'; $('bt').textContent = fmt(n, 2);
  $('hand').style.top = pos(S.L) + '%';
}
const pos = L => (LMAX - L) / (LMAX - LMIN) * 100;
/* ruler */
{ const t = $('track'); let h = ''; for (let n = 13; n >= -9; n--) h += `<i style="top:${pos(n)}%"></i><b style="top:${pos(n)}%">${n}</b>`; t.insertAdjacentHTML('beforeend', h);
  STOPS.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.n; b.style.top = pos(s.L) + '%'; b.onclick = () => goStop(i); t.append(b); s.b = b; }); }
let curStop = -1;
const ELTXT = ['', 'Electron look: slopes and edges glow, as in a scanning electron microscope. Electrons carry no colour.', 'Electron look: brightness adds up the atoms along your line of sight. Interference is left out because it would differ between your two eyes. Carbon is drawn about 20 times too strong.'];
function caption() { let k = 0; STOPS.forEach((s, i) => { if (Math.abs(s.L - S.L) < Math.abs(STOPS[k].L - S.L)) k = i; }); const m = S.eon && E.uEl.value > 0.5 ? (E.uT.value > 0.5 ? 2 : 1) : 0, key = k * 6 + m + (inVR() ? 3 : 0); if (key === curStop) return; curStop = key; STOPS.forEach((s, i) => { s.b.classList.toggle('on', i === k); }); const s = STOPS[k], c = $('cap'); c.textContent = ''; const b = document.createElement('b'), e = document.createElement('em'); b.textContent = s.n + '. '; e.textContent = ' ' + (m ? ELTXT[m] : s.r); S.capt = [s.n, s.t, e.textContent]; const t = m === 2 && k > 10 && inVR() ? 'You are looking along rows of gold atoms. Your eyes are points, not a parallel beam, so the rows line up only where you look straight down them and fan out around it. Move your head to shift the star.' : m === 2 && k === 12 ? 'Lined up like this, each dot is a whole column of gold atoms seen end on.' : m === 2 && k === 11 ? 'A few thousand gold atoms, viewed along rows so they stack into columns. Tilt it and the columns blur.' : s.t; S.capt[1] = t; c.append(b, t, e); }

/* ---------- moving ---------- */
const near180 = (a, b) => a + ((b - a + 540) % 360 + 360) % 360 - 180;
function goStop(i) { S.i = i = cl(i, 0, STOPS.length - 1); setRide(false); const [y, p] = viewOf(i); flyTo(STOPS[i].L, y, p); }
// in the electron view the last two stops look along [110], where atoms stack up in columns
const viewOf = i => { const s = STOPS[i]; return S.eon && i > 10 ? aim('110', s.yaw, s.pit) : [s.yaw, s.pit]; };
function flyTo(L, yaw, pit, to) {   // to: optional point to centre on at the end
  const w = 10 ** S.L; let off = sub(S.f, path(w)).map(x => x / w); if (len(off) > 30) off = [0, 0, 0];
  const T = calm ? 0.001 : cl(1 + 0.42 * Math.abs(L - S.L), 1, 6.5); S.follow = true;
  S.fly = { t: 0, T, L0: S.L, L1: L, y0: S.yaw, y1: near180(S.yaw, yaw), p0: S.pit, p1: pit, off, to }; S.dirty = true;
}
function setRide(on) { S.ride = on; $('ride').setAttribute('aria-pressed', on); if (on) { S.fly = null; S.follow = true; if (S.L < LMIN + 0.3) S.L = LMAX; } S.dirty = true; }
function zoom(d) { S.fly = null; setRide(false); const lim = S.follow ? LMIN : Math.max(LMIN, Math.log10(len(S.f) * 3e-13 + 1e-12)); S.L = cl(S.L + d, lim, LMAX); if (!S.follow) { const w = 10 ** S.L, p = path(w); if (len(sub(S.f, p)) < 0.03 * w) S.follow = true; } S.dirty = true; }
function turn(dx, dy) { S.fly = null; S.yaw -= dx; S.pit = cl(S.pit + dy, S.L < -2.7 ? 4 : -60, 90); S.dirty = true; }

/* ---------- picking ---------- */
const ray = new THREE.Raycaster();
const inHole = p => { const x = p[0] - HOLE.x, z = p[2]; return Math.hypot(x, z) < holeR(Math.atan2(z, x)); };
function pick(x, y) {
  // small bright bodies: snap to their centre
  for (const [, p, r] of bodies) { const q = proj(p); if (!q) continue; const d = len(sub(p, add(S.f, cam, S.D))), px = r / d / TH * vh / 2; if (px < 5 && Math.hypot(q[0] - x, q[1] - y) < 14 && S.L > -1.5) { if (S.L > 9.6 || p === SUN || p === MOON) return p.slice(); } }
  ray.setFromCamera(new THREE.Vector2(x / vw * 2 - 1, 1 - y / vh * 2), camera); if (S.par > 0) { const n = new THREE.Vector3(...cam), P = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar((x / vw * 2 - 1) * TH * S.asp).addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), (1 - y / vh * 2) * TH), o = n.clone().addScaledVector(P, S.par); ray.set(o, P.sub(o).normalize()); } ray.near = 0; ray.far = 1e12;
  for (const h of ray.intersectObjects(picks.filter(o => o.userData.e.show), true)) {
    let o = h.object, e; while (o && !(e = o.userData.e)) o = o.parent;
    const c = h.point.toArray(), p = add(add(S.f, cam, S.D), sub(c, cam), S.D * e.k);
    if (h.object === ground && S.L < 2.5 && Math.hypot(p[0] - PIT.x, p[2] - PIT.z) < PIT.r) continue;
    if (h.object.userData.spec && inHole(p)) continue;
    if (h.object.userData.atom && S.W < 2e-8) { const a = h.object.userData.atom[h.instanceId]; return a.map(v => v * 1e-9); }  // atoms: snap to the centre
    return p;
  }
  // the ground mesh has a pinhole at its centre: there, meet the flat ground directly
  const d = ray.ray.direction, o = add(S.f, cam, S.D), t = (GY - o[1]) / d.y, g = V(o[0] + d.x * t, GY, o[2] + d.z * t);
  return t > 0 && Math.hypot(g[0], g[2]) < 2 ? g : null;
}
/* ---------- input ---------- */
const cv = $('c'), ptr = new Map(); let moved = 0, pinch = 0, lastTap = 0;
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} ptr.set(e.pointerId, at(e)); if (ptr.size === 1) moved = 0; pinch = 0; });
cv.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) return; const a = ptr.get(e.pointerId), b = at(e), dx = b[0] - a[0], dy = b[1] - a[1]; ptr.set(e.pointerId, b); moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [p, q] = [...ptr.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoom(-Math.log10(d / pinch) * 1.6); pinch = d; return; }
  if (moved < 5) return; if (e.shiftKey) zoom(-dy * 0.008); else turn(dx * 0.3, dy * 0.3);
});
const up = e => {
  if (!ptr.delete(e.pointerId) || e.type !== 'pointerup' || moved >= 5 || ptr.size || pinch) return; const [x, y] = at(e);
  if (S.meas) { const p = pick(x, y); if (p) { if (!S.A || S.B) { S.A = p; S.B = null; S.spot = null; } else S.B = p; S.dirty = true; } return; }
  const t = performance.now(); if (t - lastTap < 380) { const p = pick(x, y); if (p) { S.fly = null; setRide(false); S.follow = false; S.slide = { a: S.f, b: p, t: calm ? 1 : 0 }; S.dirty = true; } lastTap = 0; } else lastTap = t;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(cl(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.008 : 0.0011)); }, { passive: false });
{ const t = $('track'); let on = false; const f = e => { const r = t.getBoundingClientRect(), L = LMAX - (e.clientY - r.top) / r.height * (LMAX - LMIN); S.fly = null; S.follow = true; setRide(false); S.L = cl(L, LMIN, LMAX); S.dirty = true; };
  t.addEventListener('pointerdown', e => { if (e.target.tagName === 'BUTTON') return; on = true; t.setPointerCapture(e.pointerId); f(e); }); t.addEventListener('pointermove', e => on && f(e)); t.addEventListener('pointerup', () => on = false); t.addEventListener('pointercancel', () => on = false); }
const step = d => { const k = d > 0 ? STOPS.findIndex(s => s.L < (S.fly ? S.fly.L1 : S.L) - 0.02) : STOPS.findLastIndex(s => s.L > (S.fly ? S.fly.L1 : S.L) + 0.02); if (k >= 0) goStop(k); };
$('next').onclick = () => step(1); $('prev').onclick = () => step(-1); $('ride').onclick = () => setRide(!S.ride);
const tog = (id, fn) => $(id).onclick = () => { const v = $(id).getAttribute('aria-pressed') !== 'true'; $(id).setAttribute('aria-pressed', v); fn(v); S.dirty = true; };
tog('meas', v => { S.meas = v; $('view').classList.toggle('m', v); if (!v) S.A = S.B = null; }); tog('tile', v => U.uTile.value = v ? 0.55 : 0); tog('names', v => S.names = v);
const side = v => { $('side').hidden = !v; $('puz').setAttribute('aria-pressed', v); }; tog('puz', v => { if (v) openDif(false); side(v); }); side(innerWidth > 1040); $('shut').onclick = () => side(false);
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
  const m = { '+': () => zoom(-0.05), '=': () => zoom(-0.05), '-': () => zoom(0.05), ArrowLeft: () => turn(-3, 0), ArrowRight: () => turn(3, 0), ArrowUp: () => turn(0, 3), ArrowDown: () => turn(0, -3), n: () => step(1), p: () => step(-1), m: () => $('meas').click(), t: () => $('tile').click(), d: () => $('dif').click(), e: () => $('el').click(), Home: () => goStop(0), End: () => goStop(12), Escape: () => { if (innerWidth <= 1040) { side(false); openDif(false); } } }[k];
  if (m) { e.preventDefault(); m(); }
});

/* ---------- puzzlers ---------- */
const towerD = Math.hypot(TOWER.x, TOWER.z) - TOWER.w / 2;
const PITF = V(PIT.x, GY, PIT.z);
const SPOT = { 0: [3.2, 20, 42], 1: [2.75, 62, 8, V(TOWER.x, GY + 80, TOWER.z)], 2: [0.62, 200, 83, PITF], 7: [-4.9, 150, 60, PLATE] };   // width, yaw, pitch, centre
const PZ = [
  ['How far is the chair from the skyscraper?', 'Turn on Measure. Click the ground by the chair, zoom out, then click the foot of the blue tower.', towerD, 'm', 6, 'The nearest wall of the tower is that far from the specimen beside the chair.'],
  ['How tall is the skyscraper?', 'Click its roof edge, then the ground straight below.', TOWER.h, 'm', 5, 'That is a little shorter than the Arch, which stands 192 m.'],
  ['How deep is the hole behind the chair?', 'Look straight down. Click the rim, then the bottom edge right below it.', PIT.depth, 'm', 6, 'Deep enough to swallow a two-storey house.'],
  ['What is the white thing behind the Arch, and how wide is it?', 'Centre on it with a double-click, then zoom in until you can click both edges.', 2 * RM, 'km', 5, 'It is the Moon, setting in the west in mid-morning, a day or two after full.'],
  ['How far away is that white thing?', 'Click something here on the ground, then the white thing.', len(MOON) - RM, 'km', 5, 'The Moon. This is its average distance; it varies by about 6% either way.'],
  ['How far away is the Sun?', 'The Inner planets stop shows both ends of this one.', AU, 'million km', 1, 'One astronomical unit.'],
  ['How wide is the perforation in the specimen?', 'Measure straight across. It isn’t perfectly round, so try two directions.', 2 * HOLE.r, 'mm', 7, 'About the thickness of four sheets of paper.'],
  ['Is the labelled platelet a normal size? How wide is it?', 'Healthy platelets are mostly 2 to 3 µm across.', PLATE_W, 'µm', 9, 'About twice the usual width. A lab would report it as a large platelet.'],
  ['How far apart are neighbouring gold atoms?', 'Clicks snap to the centre of an atom. For a better answer, measure across several and divide.', NN, 'nm', 12, 'X-ray crystallography gives the same number: 0.288 nm.'],
  ['How far apart are the stacked sheets of gold atoms?', '“Take me there” opens the diffraction view, lined up. Click one of the four bright spots nearest the centre, reopen Puzzlers, then use your measurement.', D111, 'nm', 11, 'These are the (111) planes, the most widely spaced in gold.'],
];
UNITS.forEach(([n]) => $('unit').add(new Option(n, n)));
let pz = { i: 0, got: {}, val: '', unc: '', unit: 'm' };
try { const s = JSON.parse(localStorage.getItem('p10-got')); if (s && typeof s === 'object') pz.got = s; } catch {}
const num = s => { s = String(s).replace(/[\s,]/g, '').replace(/[×x]10\^?/i, 'e'); return s === '' ? NaN : Number(s); };
PZ.forEach((_, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', 'Puzzler ' + (i + 1)); b.onclick = () => showP(i, true); $('dots').append(b); });
function showP(i, fresh) {
  pz.i = i; const [q, h, , u] = PZ[i]; $('q').textContent = q; $('hint').textContent = h; if (fresh) { pz.val = pz.unc = ''; pz.unit = u; } $('val').value = pz.val; $('unc').value = pz.unc; $('unit').value = pz.unit; $('res').textContent = ''; tally();
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Take me there'; b.id = 'there'; b.onclick = () => { S.A = S.B = null; setRide(false); S.spot = null; if (i === 9) return openDif(true, '110'); SPOT[i] ? flyTo(...SPOT[i]) : goStop(PZ[i][4]); if (innerWidth <= 1040) side(false); }; $('there')?.remove(); $('use').after(b);
}
function tally() { [...$('dots').children].forEach((b, i) => { b.classList.toggle('done', i in pz.got); b.setAttribute('aria-current', i === pz.i); }); const v = Object.values(pz.got); $('tot').textContent = v.length ? `${v.length} of ${PZ.length} answered. Your typical miss is ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} powers of ten.` : ''; }
for (const k of ['val', 'unc', 'unit']) $(k).addEventListener('input', () => pz[k] = $(k).value);
$('form').onsubmit = e => {
  e.preventDefault(); const [, , T, , , note] = PZ[pz.i], u = UNITS.find(x => x[0] === $('unit').value)[1], x = num($('val').value) * u, d = num($('unc').value) * u, r = $('res'); r.textContent = '';
  const say = (tag, t) => { const n = document.createElement(tag); n.textContent = t; r.append(n); };
  if (!(x > 0)) return say('p', 'Enter a number greater than zero.');
  const o = Math.abs(Math.log10(x / T)); pz.got[pz.i] = +o.toFixed(3); try { localStorage.setItem('p10-got', JSON.stringify(pz.got)); } catch {}
  say('strong', o < 0.005 ? 'Spot on' : `Off by ${o.toFixed(2)}`); say('p', (o < 0.005 ? 'Within about 1%. ' : `That is ${o.toFixed(2)} powers of ten, ${o < 0.05 ? 'which is excellent' : o < 0.3 ? 'within a factor of two' : o < 1 ? 'the right neighbourhood' : 'so check the unit and the scale bar'}. `) + `Actual value: ${fmt(T)}.`);
  if (d > 0) say('p', Math.abs(x - T) <= d ? 'Your give or take covers it.' : 'The actual value falls outside your give or take, so you were surer than you should have been.');
  say('p', note); tally();
};
$('use').onclick = () => { if (!S.spot && (!S.A || !S.B)) { $('res').textContent = 'Nothing measured yet. Turn on Measure and click two points.'; return; } const d = S.spot || len(sub(S.A, S.B)), u = UNITS.find(x => x[0] === $('unit').value)[1]; pz.val = $('val').value = String(+(d / u).toPrecision(3)); };

/* ---------- diffraction ----------
   Kinematic (single-scattering) sum over every atom in the particle: A(g) = sum exp(-2 pi i g.r).
   The beam runs along the line of sight. On the Ewald sphere g has a component lambda g^2/2 toward the viewer, and
   because that is quadratic it splits into x and y parts, so A is a product of two tables and quick to sum.
   The lattice image is the inverse transform of the beams that the lens opening lets through. */
const DF = { on: false, job: null, last: '', done: '', A: null, N: 0, q: null, GM: 10 };       // GM: edge of the pattern, 1/nm
const A0 = NN * Math.SQRT2 * 1e9, CUBE = [30, 150, 270].map(f => [Math.sqrt(2 / 3) * Math.cos(f * rad), 1 / Math.sqrt(3), Math.sqrt(2 / 3) * Math.sin(f * rad)]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cubic = (h, k, l) => nrm([0, 1, 2].map(i => h * CUBE[0][i] + k * CUBE[1][i] + l * CUBE[2][i]));
const ZONES = { 111: [1, 1, 1], 100: [1, 0, 0], 110: [1, 1, 0], 112: [1, 1, 2] };
const perms = ([a, b, c]) => { const o = new Set(); for (const p of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) for (let m = 0; m < 8; m++) o.add(p.map((x, i) => (m >> i & 1 ? -x : x) || 0).join()); return [...o].map(t => t.split(',').map(Number)); };
const DIRS = Object.fromEntries(Object.entries(ZONES).map(([k, v]) => [k, perms(v).map(p => cubic(...p))]));
const LAMBDA = { 80: 4.176e-3, 200: 2.508e-3, 300: 1.969e-3 };                                  // electron wavelength, nm
// electron scattering factor of gold (four-Gaussian fit of Doyle and Turner) with room-temperature blur; g in 1/nm
const fAu = g => { const s2 = (g / 20) ** 2, a = [2.388, 4.226, 2.689, 1.255], b = [42.866, 9.743, 2.264, 0.307]; let f = 0; for (let i = 0; i < 4; i++) f += a[i] * Math.exp(-b[i] * s2); return f * Math.exp(-0.62 * s2) / 10.558; };
function beam() { if (inVR()) { const n = nrm(cam), u = new THREE.Vector3(0, 1, 0).applyEuler(rig.rotation).toArray(), x = nrm(crs(u, n)); return { n, x, y: crs(n, x) }; } const y = S.yaw * rad, p = (S.pv ?? S.pit) * rad, sy = Math.sin(y), cy = Math.cos(y), sp = Math.sin(p), cp = Math.cos(p); return { n: [sy * cp, sp, cy * cp], x: [cy, 0, -sy], y: [-sy * sp, cp, -cy * sp] }; }
function newJob(N) {
  const q = beam(), M = gold.length, lam = LAMBDA[$('kv').value], G = DF.GM, X = new Float32Array(N * 2 * M), Y = new Float32Array(N * 2 * M);
  for (let a = 0; a < M; a++) { const p = [gold[a][0], gold[a][1] + 2.1, gold[a][2]], x = dot(p, q.x), y = dot(p, q.y), z = dot(p, q.n);
    for (let i = 0; i < N; i++) { const g = (i - N / 2) * 2 * G / N, c = lam * g * g / 2 * z, u = -2 * Math.PI * (g * x + c), v = -2 * Math.PI * (g * y + c), k = 2 * (a * N + i); X[k] = Math.cos(u); X[k + 1] = Math.sin(u); Y[k] = Math.cos(v); Y[k + 1] = Math.sin(v); } }
  return { N, q, M, X, Y, A: new Float32Array(2 * N * N), row: 0, key: DF.last };
}
function runJob(j, ms) {
  const { N, M, X, Y, A } = j, t0 = performance.now(), W = 2 * N;
  while (j.row < N) {
    const o = j.row * W;
    for (let a = 0; a < M; a++) { const k = a * W, cr = Y[k + 2 * j.row], ci = Y[k + 2 * j.row + 1]; for (let i = 0; i < W; i += 2) { const xr = X[k + i], xi = X[k + i + 1]; A[o + i] += cr * xr - ci * xi; A[o + i + 1] += cr * xi + ci * xr; } }
    j.row++; if (performance.now() - t0 > ms) break;
  }
  return j.row >= N;
}
function fft(re, im, n, off, st) {
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = off + i * st, c = off + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const w = 2 * Math.PI / l, h = l >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), s = Math.sin(w * k); for (let i = k; i < n; i += l) { const a = off + i * st, b = a + h * st, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
}
const pc = $('pat').getContext('2d'), ic = $('img').getContext('2d'), tc = document.createElement('canvas');
function blit(ctx, n, f) { tc.width = tc.height = n; const t = tc.getContext('2d'), d = t.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = f(i % n, i / n | 0); d.data[4 * i] = d.data[4 * i + 1] = d.data[4 * i + 2] = v; d.data[4 * i + 3] = 255; } t.putImageData(d, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(tc, 0, 0, ctx.canvas.width, ctx.canvas.height); }
function paintPat() {
  const { A, N, GM } = DF; if (!A) return; const e = 10 ** +$('expo').value / gold.length ** 2, C = pc.canvas.width, px = C / (2 * GM);
  blit(pc, N, (i, j) => { const k = 2 * (Math.min(N - 1, N - j) * N + i), g = Math.hypot(i - N / 2, j - N / 2) * 2 * GM / N, f = fAu(g); return 255 * (1 - Math.exp(-(A[k] ** 2 + A[k + 1] ** 2) * f * f * e)); });
  pc.lineWidth = 3; pc.strokeStyle = '#ff5a48'; pc.setLineDash([10, 8]); pc.beginPath(); pc.arc(C / 2, C / 2, $('ap').value * px, 0, 7); pc.stroke(); pc.setLineDash([]);
  if (DF.sp) { const [x, y] = DF.sp, X = C / 2 + x * px, Y = C / 2 - y * px; pc.beginPath(); pc.moveTo(C / 2, C / 2); pc.lineTo(X, Y); pc.stroke(); pc.beginPath(); pc.arc(X, Y, 13, 0, 7); pc.stroke(); }
}
function paintImg() {
  const { A, N, GM } = DF; if (!A) return; const M = 2 * N, re = new Float32Array(M * M), im = new Float32Array(M * M), ap = +$('ap').value;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const gx = (i - N / 2) * 2 * GM / N, gy = (j - N / 2) * 2 * GM / N, g = Math.hypot(gx, gy); if (g > ap) continue; const k = 2 * (j * N + i), f = fAu(g), a = (i - N / 2 + M) % M + M * ((j - N / 2 + M) % M); re[a] = A[k] * f; im[a] = A[k + 1] * f; }
  for (let y = 0; y < M; y++) if (y <= N / 2 || y >= M - N / 2) fft(re, im, M, y * M, 1); for (let x = 0; x < M; x++) fft(re, im, M, x, M);
  let hi = 0; const n = 256, at = (i, j) => re[(i - n / 2 + M) % M + M * ((n / 2 - j + M) % M)]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) hi = Math.max(hi, at(i, j));
  blit(ic, n, (i, j) => cl(214 - 200 * at(i, j) / hi, 0, 255));
}
function beamText() {
  const { n } = beam(); let best = ['', 99]; for (const k in DIRS) for (const d of DIRS[k]) { const a = Math.acos(cl(dot(n, d), -1, 1)) / rad; if (a < best[1]) best = [k, a]; }
  $('bm').textContent = best[1] < 0.15 ? `Beam lined up on [${best[0]}].` : `Beam ${best[1].toFixed(1)}° off [${best[0]}].`;
}
const spotHint = 'Click a spot to read the spacing behind it. Drag to tilt.';
function difTick() {
  if (!DF.on) return; const key = inVR() ? nrm(cam).map(v => v.toFixed(2)).join() + $('kv').value : [S.yaw.toFixed(3), (S.pv ?? S.pit).toFixed(3), $('kv').value].join();
  if (key !== DF.last) { DF.last = key; beamText(); if (DF.sp) { DF.sp = null; $('spt').textContent = spotHint; } if (DF.job?.N === 256) DF.job = null; }
  if (!DF.job) { if (DF.done === key + 256) return; DF.job = newJob(DF.done === key + 128 ? 256 : 128); }
  if (runJob(DF.job, inVR() ? 4 : 14)) { const j = DF.job; DF.job = null; DF.A = j.A; DF.N = j.N; DF.q = j.q; DF.done = j.key + j.N; paintPat(); paintImg(); if (inVR()) pPat.material.map.needsUpdate = pImg.material.map.needsUpdate = true; }
}
function pickSpot(x, y) {   // x, y in 1/nm; climb to the brightest sample nearby
  const { A, N, GM, q } = DF; if (!A) return; const st = 2 * GM / N, R0 = Math.ceil(0.55 / st), ci = Math.round(x / st) + N / 2, cj = Math.round(y / st) + N / 2, I = (i, j) => { if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return 0; const k = 2 * (j * N + i); return A[k] ** 2 + A[k + 1] ** 2; };
  let b = [0, 0, 0]; for (let j = cj - R0; j <= cj + R0; j++) for (let i = ci - R0; i <= ci + R0; i++) if (I(i, j) > b[0] && Math.hypot((i - N / 2) * st, (j - N / 2) * st) > 1.2) b = [I(i, j), i, j];
  if (b[0] < gold.length ** 2 * 2e-5) { DF.sp = null; S.spot = null; $('spt').textContent = 'No spot there. ' + spotHint; return paintPat(); }
  let sx = 0, sy = 0, w = 0; for (let j = b[2] - 1; j <= b[2] + 1; j++) for (let i = b[1] - 1; i <= b[1] + 1; i++) { const v = I(i, j); sx += v * (i - N / 2) * st; sy += v * (j - N / 2) * st; w += v; }
  DF.sp = [sx / w, sy / w]; const g = Math.hypot(...DF.sp), G = add(q.x.map(v => v * DF.sp[0]), q.y, DF.sp[1]), h = CUBE.map(e => A0 * dot(G, e)), r = h.map(Math.round), near = len(sub(h, r)) < 0.3, odd = r.map(v => Math.abs(v) % 2), ok = near && odd[0] === odd[1] && odd[1] === odd[2];
  S.spot = 1e-9 / g; const nm = r.map(Math.abs).sort((a, b) => b - a).join('');
  $('spt').textContent = `${g.toFixed(2)} per nm from the centre, so planes ${(1 / g).toFixed(3)} nm apart. ` + (ok ? `That matches gold’s (${nm}) planes.` : 'Weak extra: a large, perfect crystal wouldn’t show it here. It comes from this particle being so small.');
  paintPat();
}
function openDif(on, zone) {
  DF.on = on; $('dfp').hidden = !on; $('dif').setAttribute('aria-pressed', on); if (!on) return;
  side(false); DF.last = ''; if (zone) lineUp(zone); else if (S.L < -9.7 || S.L > -7.6) lineUp('110');   // arrive on a crystal direction, where the spots are
}
function aim(k, yaw, pit) {
  let best = null; for (const d of DIRS[k]) { const p = Math.asin(cl(d[1], -1, 1)) / rad; if (p < 8) continue; const y = p > 89.9 ? yaw : near180(yaw, Math.atan2(d[0], d[2]) / rad), c = Math.abs(y - yaw) + Math.abs(p - pit); if (!best || c < best[2]) best = [y, p, c]; }
  return best;
}
function lineUp(k) {
  const best = aim(k, S.yaw, S.pit);
  setRide(false); flyTo(S.L < -9.7 || S.L > -7.6 ? STOPS[11].L : S.L, best[0], best[1]);
}
$('dif').onclick = () => openDif(!DF.on); $('shutd').onclick = () => openDif(false);
$('zn').addEventListener('click', e => { const b = e.target.closest('button'); if (b) lineUp(b.value); });
$('expo').oninput = paintPat; $('ap').oninput = () => { paintPat(); paintImg(); };
for (const c of [$('pat'), $('img')]) {
  let p = null, mv = 0; c.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; mv = 0; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; mv += Math.abs(dx) + Math.abs(dy); if (mv > 4) { p = [e.clientX, e.clientY]; turn(dx * 0.12, dy * 0.12); } });
  c.addEventListener('pointerup', e => { if (p && mv <= 4 && c.id === 'pat') { const b = c.getBoundingClientRect(), k = 2 * DF.GM; pickSpot(((e.clientX - b.left) / b.width - 0.5) * k, (0.5 - (e.clientY - b.top) / b.height) * k); } p = null; }); c.addEventListener('pointercancel', () => p = null);
}

/* ---------- loop ---------- */
let vw = 1, vh = 1; const resize = () => { if (renderer.xr.isPresenting) return; const b = $('view').getBoundingClientRect(); vw = Math.max(1, b.width); vh = Math.max(1, b.height); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(vw, vh, false); camera.aspect = 0; S.dirty = true; }; const ro = new ResizeObserver(resize); ro.observe($('view'));
/* stereo on an ordinary screen: two views turned 5 degrees apart about the focus, as microscopists tilt a specimen */
const eyeT = [0, 1].map(() => new THREE.FramebufferTexture(1, 1)), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D a,b;varying vec2 u;void main(){vec3 l=texture2D(a,u).rgb,r=texture2D(b,u).rgb;gl_FragColor=vec4(dot(l,vec3(.3,.59,.11)),r.gb,1.);}' })), quadS = new THREE.Scene(), quadC = new THREE.Camera(); quad.frustumCulled = false; quadS.add(quad);
function eye(sgn) { const u = camera.up.clone(), c = new THREE.Vector3(...cam), rt = new THREE.Vector3().crossVectors(u, c).normalize(), up = new THREE.Vector3().crossVectors(c, rt).normalize(); camera.position.copy(c).applyAxisAngle(up, sgn * 2.5 * rad); camera.up.copy(up); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.up.copy(u); }
function stereo() {
  if (S.st === 'side') { renderer.setScissorTest(true); [1, -1].forEach((e, i) => { eye(e); renderer.setViewport(i * vw / 2, 0, vw / 2, vh); renderer.setScissor(i * vw / 2, 0, vw / 2 - (i ? 0 : 1), vh); renderer.render(scene, camera); }); renderer.setScissorTest(false); renderer.setViewport(0, 0, vw, vh); }
  else { const z = renderer.getDrawingBufferSize(new THREE.Vector2()); [-1, 1].forEach((e, i) => { eye(e); renderer.render(scene, camera); const t = eyeT[i]; if (t.image.width !== z.x || t.image.height !== z.y) { t.dispose(); t.image.width = z.x; t.image.height = z.y; t.needsUpdate = true; } renderer.copyFramebufferToTexture(t); quad.material.uniforms[i ? 'b' : 'a'].value = t; }); renderer.render(quadS, quadC); }
  camera.position.set(...cam); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
}
function draw() { const flat = S.st === 'flat' || inVR(); if (!inVR()) { const a = vw / vh / (S.st === 'side' ? 2 : 1); if (camera.aspect !== a || camera.fov !== FOV) { S.asp = camera.aspect = a; camera.fov = FOV; camera.updateProjectionMatrix(); } } layout(); caption(); if (inVR()) hudVR(); flat ? renderer.render(scene, camera) : stereo(); if (!renderer.xr.isPresenting) overlay(); }

/* ---------- VR ---------- */
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
const HUD = new THREE.Group(); rig.add(HUD); HUD.visible = false;
const panel = (w, h, cv, x, y, z, ry) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 50; HUD.add(m); return m; };
const inf = document.createElement('canvas'); inf.width = 900; inf.height = 760; const infC = inf.getContext('2d');
const pInf = panel(0.63, 0.532, inf, -0.98, 0.12, -0.95, 0.72), pPat = panel(0.4, 0.4, $('pat'), 0.95, 0.24, -0.95, -0.72), pImg = panel(0.4, 0.4, $('img'), 0.95, -0.2, -0.95, -0.72);
let infKey = ''; const tags = LABELS.map(([n]) => { const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '600 44px Arial'; c.width = x.measureText(n).width + 36; c.height = 64; x.font = '600 44px Arial'; x.fillStyle = '#0b0d10d0'; x.fillRect(0, 0, c.width, 64); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(n, 18, 34); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 40; s.userData.a = c.width / 64; s.center.set(0, -0.35); s.visible = false; scene.add(s); return s; });
function hudVR() {
  HUD.position.y = (S.vh || VRF[1]) + 0.12; pPat.visible = pImg.visible = DF.on;
  LABELS.forEach(([, p, lo, hi], i) => { const s = tags[i]; if (!(s.visible = S.names && S.L > lo && S.L < hi)) return; let q = sub(p, S.f).map(x => x / S.D), c = sub(q, cam), l = len(c); if (l > 50) { q = add(cam, c, 50 / l); l = 50; } s.position.set(...q); s.scale.set(0.026 * l * s.userData.a, 0.026 * l, 1); });
  const k = [fmt(S.W, 2), curStop, DF.on && $('bm').textContent, S.eon].join('|'); if (k === infKey) return; infKey = k; const x = infC; x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 760); x.fillStyle = '#15181c'; x.font = '700 76px Archivo,Arial'; x.fillText(fmt(S.W, 2) + ' across', 34, 92);
  let y = 150; const wrap = (t, f, c, h) => { x.font = f; x.fillStyle = c; let l = ''; for (const w of t.trim().split(' ')) { if (x.measureText(l + w).width > 830) { x.fillText(l, 34, y); y += h; l = ''; } l += w + ' '; } x.fillText(l, 34, y); y += h + 8; };
  const [n, t, e] = S.capt || ['', '', '']; wrap(n + '. ' + t, '600 32px Archivo,Arial', '#15181c', 40); wrap(e, '28px Archivo,Arial', '#59616b', 35); if (DF.on) wrap($('bm').textContent, '600 32px Archivo,Arial', '#c8281c', 40);
  y = Math.max(y, 520); for (const q of ['Triggers: right goes in a stop, left goes out', 'Right stick: zoom and turn. Left stick: tilt and turn', 'Grip: drag to turn. Both grips: stretch to zoom', 'A electron view · B names · X diffraction · Y ride', 'Press a stick: line up the crystal']) wrap(q, '28px Archivo,Arial', '#15181c', 34); pInf.material.map.needsUpdate = true;
}
const hands = [0, 1].map(i => { const h = renderer.xr.getController(i), m = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8281c, fog: false, toneMapped: false, depthTest: false })); m.renderOrder = 60; h.add(m); rig.add(h); h.visible = false; return h; });
let was = {}, grab = null, zi = 0;
function pads(dt) {
  const ses = renderer.xr.getSession(); if (!ses) return; const grips = [];
  [...ses.inputSources].forEach((q, i) => {
    const g = q.gamepad, h = q.handedness, R = h !== 'left'; if (!g) return; const b = g.buttons, o = was[h] || [], hit = k => b[k]?.pressed && !o[k], ax = g.axes.length > 2 ? [g.axes[2], g.axes[3]] : [g.axes[0] || 0, g.axes[1] || 0], [x, y] = ax.map(v => Math.abs(v) < 0.18 ? 0 : v);
    if (y && R) zoom(y * 0.7 * dt); if (x || (y && !R)) turn(-x * 70 * dt, R ? 0 : -y * 50 * dt);
    if (hit(0)) step(R ? 1 : -1); if (hit(3)) lineUp(Object.keys(ZONES)[zi++ % 4]);
    if (hit(4)) R ? setEl(!S.eon) : openDif(!DF.on); if (hit(5)) R ? $('names').click() : setRide(!S.ride);
    was[h] = [...b].map(k => k.pressed); if (b[1]?.pressed && hands[i]) grips.push(hands[i].position.clone());
  });
  if (grips.length === 2) { const d = grips[0].distanceTo(grips[1]); if (grab?.d) zoom(-Math.log10(d / grab.d) * 1.6); grab = { d }; }
  else if (grips.length === 1) { const p = grips[0]; if (grab?.p) turn((p.x - grab.p.x) * 140, (p.y - grab.p.y) * -140); grab = { p }; } else grab = null;
}
async function enterVR() {
  try {
    const ses = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); S.vh = 0; infKey = ''; HUD.visible = true; hands.forEach(h => h.visible = true); camera.near = 0.01;
    ses.addEventListener('end', () => { HUD.visible = false; hands.forEach(h => h.visible = false); tags.forEach(t => t.visible = false); camera.near = 1e-3; camera.aspect = 0; $('vr').textContent = 'Enter VR'; setTimeout(resize, 50); });
    await renderer.xr.setSession(ses); $('vr').textContent = 'Leave VR';
  } catch (e) { $('vrn').hidden = false; $('vrn').textContent = 'VR didn’t start: ' + (e.message || e.name); }
}
$('vr').onclick = () => { const q = renderer.xr.getSession(); q ? q.end() : enterVR(); };
const canVR = () => navigator.xr?.isSessionSupported?.('immersive-vr').then(ok => { $('vr').hidden = !ok; $('vrn').textContent = ok ? '' : 'For VR, open this page in a headset’s browser.'; }).catch(() => {});
if (navigator.xr) { canVR(); navigator.xr.addEventListener?.('devicechange', canVR); }

/* ---------- electron view controls ---------- */
function setEl(v) { S.eon = v; $('el').setAttribute('aria-pressed', v); document.querySelectorAll('.elo').forEach(q => q.hidden = !v); if (v && S.L > -2.1) goStop(7); S.dirty = true; }
$('el').onclick = () => setEl(!S.eon);
$('tone').onchange = () => { S.bf = $('tone').value === 'bf'; glow.forEach(m => blendOf(m, S.bf)); S.dirty = true; };
$('ster').onchange = () => { S.st = $('ster').value; $('view').classList.toggle('sbs', S.st === 'side'); $('vrn').hidden = S.st === 'flat'; S.dirty = true; };
$('bri').oninput = () => { S.bright = +$('bri').value; S.dirty = true; };
$('cue').onchange = () => { S.cue = $('cue').checked; S.dirty = true; };
let last = 0, stopLoop = false;
function tick(now) {
  if (stopLoop) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (renderer.xr.isPresenting) { pads(dt); S.dirty = true; }
  { const g = S.eon ? 1 : 0; if (S.el !== g) { S.el = calm ? g : g > S.el ? Math.min(g, S.el + dt / 0.6) : Math.max(g, S.el - dt / 0.6); S.dirty = true; } }
  if (S.fly) { const F = S.fly; F.t = Math.min(1, F.t + dt / F.T); const k = ss(0, 1, F.t); S.L = F.L0 + (F.L1 - F.L0) * k; S.yaw = F.y0 + (F.y1 - F.y0) * k; S.pit = F.p0 + (F.p1 - F.p0) * k; const w = 10 ** S.L, d = Math.max(0, 1 - F.t * F.T / 0.8) ** 3; S.follow = !(d > 0 && len(F.off) > 1e-6); if (!S.follow) S.f = add(path(w), F.off, w * d); if (F.t >= 1) { S.fly = null; S.follow = true; if (F.to) { S.follow = false; S.slide = { a: S.f, b: F.to, t: calm ? 0.99 : 0 }; } } S.dirty = true; }
  if (S.slide) { const q = S.slide; q.t = Math.min(1, q.t + dt / 0.7); S.f = add(q.a, sub(q.b, q.a), ss(0, 1, q.t)); if (q.t >= 1) S.slide = null; if (S.follow) S.slide = null; S.dirty = true; }
  if (S.ride) { S.L -= 0.42 * dt; const i = STOPS.findIndex(s => s.L < S.L), a = STOPS[Math.max(0, i - 1)], b = STOPS[i < 0 ? 12 : i], k = a === b ? 0 : ss(0, 1, (a.L - S.L) / (a.L - b.L)), e = 1 - Math.exp(-2 * dt), va = viewOf(STOPS.indexOf(a)), vb = viewOf(STOPS.indexOf(b)); S.yaw += (near180(S.yaw, va[0] + (near180(va[0], vb[0]) - va[0]) * k) - S.yaw) * e; S.pit += (va[1] + (vb[1] - va[1]) * k - S.pit) * e; if (S.L <= STOPS[12].L) setRide(false); S.dirty = true; }
  if (S.dirty) { S.dirty = false; draw(); }
  difTick();
}
const tl = new THREE.TextureLoader(), tex = u => tl.loadAsync(u).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
function start(saved) {
  if (saved && Number.isFinite(saved.L)) { S.L = cl(saved.L, LMIN, LMAX); S.yaw = +saved.yaw || 0; S.pit = +saved.pit || 0; if (saved.pz) pz = { ...pz, ...saved.pz, got: pz.got }; showP(cl(pz.i | 0, 0, PZ.length - 1), false); } else showP(0, true);
  if (saved?.dif) openDif(true); if (saved?.eon) setEl(true);
  renderer.setAnimationLoop(tick);
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ L: S.L, yaw: S.yaw, pit: S.pit, dif: DF.on, eon: S.eon, pz: { i: pz.i, val: pz.val, unc: pz.unc, unit: pz.unit } }));
Promise.all([tex('earth.jpg'), tex('moon.jpg')]).then(([a, b]) => { U.uMap.value = a; moonMat.map = b; moonMat.needsUpdate = true; $('msg').hidden = true; }, () => { $('msg').textContent = 'The planet’s surface image didn’t load. Reload the page to try again.'; const d = new THREE.DataTexture(new Uint8Array([60, 90, 120, 255]), 1, 1); d.needsUpdate = true; U.uMap.value = d; })
  .then(() => hot?.ready ? hot.ready(start) : start(hot?.data));
self.SIM = { E, setEl, enterVR, cam, rig, camera, scene, DF, gold, CUBE, newJob, runJob, difTick, lineUp, openDif, S, STOPS, U, path, pick, proj, draw, goStop, flyTo, PZ, nGold, renderer, set: (i, o = {}) => { S.fly = null; S.follow = true; Object.assign(S, { L: STOPS[i].L, yaw: STOPS[i].yaw, pit: STOPS[i].pit }, o); draw(); }, halt: () => { stopLoop = true; } };
