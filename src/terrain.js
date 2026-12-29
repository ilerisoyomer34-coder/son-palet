import * as THREE from 'three';
import { WORLD } from './config.js';
import { TX } from './assets.js';
import { clamp, lerp, sstep, noise, fbm, canvas, tex, normalTex, rng } from './util.js';

export const ZONES = [
  { id: 'A', name: 'Değirmen', x: -255, z: -45 },
  { id: 'B', name: 'Köprü', x: 6, z: 0 },
  { id: 'C', name: 'Çiftlik', x: 250, z: 28 },
];
export const BASES = [{ x: 0, z: -400, yaw: 0 }, { x: 0, z: 400, yaw: Math.PI }];
export const riverZ = x => -.11 * x + 9 * Math.sin(x / 52);
export const BRIDGE = { x: 8, w: 7.4, half: 19, y: 3.1 };
BRIDGE.z = riverZ(BRIDGE.x);
const FORDS = [-228, -168, 172];
// Yollar: kırık çizgiler
export const ROADS = [
  [[0, -480], [4, -400], [22, -310], [10, -210], [-10, -130], [8, -70], [8, 20], [8, 60], [-6, 130], [14, 220], [-12, 310], [0, 400], [0, 480]],
  [[8, 58], [70, 66], [140, 48], [205, 26], [250, 24], [330, 40], [400, 90]],
  [[8, 58], [-60, 74], [-130, 60], [-168, 20], [-168, -40], [-255, -48], [-340, -70], [-410, -40]],
  [[250, 24], [172, 0], [172, -70], [120, -150], [22, -310]],
  [[-255, -48], [-220, -150], [-120, -240], [22, -310]],
  [[-255, -48], [-200, 90], [-150, 200], [-12, 310]],
  [[250, 24], [230, 130], [130, 230], [-12, 310]],
];
const segs = []; for (const r of ROADS) for (let i = 1; i < r.length; i++) segs.push([...r[i - 1], ...r[i]]);
export function roadDist(x, z) {
  x += 3 * Math.sin(z / 23) * (Math.abs(z - BRIDGE.z) > 40 ? 1 : 0); let m = 1e9;
  for (const [ax, az, bx, bz] of segs) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = x - ax - dx * t, pz = z - az - dz * t, d = px * px + pz * pz;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
const PADS = [[...[8, 62], 58, 5.2], [-262, -52, 40, 6.5], [252, 30, 48, 5.8], [-4, -66, 46, 5.2], [0, -400, 45, 9], [0, 400, 45, 9]];
const FIELDS = [[300, -120, 70, 46, .2], [180, 110, 62, 40, -.15], [-90, 150, 60, 42, .3], [90, -230, 66, 44, .1], [-330, 115, 60, 38, -.25], [-60, -330, 44, 36, 0]];
export function fieldAt(x, z) {
  let id = 0; for (const [cx, cz, hx, hz, a] of FIELDS) { id++; const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz, u = dx * c + dz * s, v = -dx * s + dz * c; if (Math.abs(u) < hx && Math.abs(v) < hz) return id; }
  return 0;
}
// 180 derece dönme simetrisi: iki takımın arazisi eşit yükseklikte
const lw = (x, z) => fbm(x / 210 + 40, z / 210 + 17, 2) - .5;
function low(x, z) { return 8 + (lw(x, z) + lw(-x, -z)) * 25; }
function rawHeight(x, z) {
  let h = low(x, z) + (fbm(x / 62 + 9, z / 62 + 3, 3) - .5) * 9 + (fbm(x / 14, z / 14, 2) - .5) * .9;
  h = Math.max(h, 2.6 + (h - 2.6) * .25);
  const e = Math.max(Math.abs(x), Math.abs(z)); // harita kenarında yükselen tepeler
  if (e > 430) h += sstep(430, 760, e) * (46 + 90 * fbm(x / 260 + 5, z / 260, 4)) * (.35 + .65 * fbm(x / 120, z / 120 + 9, 3));
  return h;
}
function height(x, z) {
  let h = rawHeight(x, z);
  const rd = Math.abs(x) < 520 && Math.abs(z) < 520 ? roadDist(x, z) : 1e9;
  if (rd < 30) h = lerp(Math.max(2.6, low(x, z) + (h - low(x, z)) * .25), h, sstep(3.5, 30, rd));
  for (const [px, pz, r, y] of PADS) { const d = Math.hypot(x - px, z - pz); if (d < r + 34) h = lerp(y, h, sstep(r * .75, r + 34, d)); }
  const dz = Math.abs(z - riverZ(x)); // nehir yatağı, sığ geçitlerde daha geniş kıyı
  if (dz < 95) {
    let f = 0; for (const q of FORDS) f = Math.max(f, 1 - sstep(8, 40, Math.abs(x - q)));
    const bank = lerp(34, 62, f), bed = lerp(-1.25, -.5, f) + .25 * noise(x / 6, z / 6);
    h = lerp(bed, Math.max(h, .8), sstep(8, bank, dz)); if (dz < 60) h = lerp(h, Math.max(h, 1.1), sstep(14, 26, dz) * (1 - f));
  }
  const bx = Math.abs(x - BRIDGE.x); // köprü rampaları
  const bz = Math.abs(z - BRIDGE.z);
  if (bx < 14 && bz > BRIDGE.half - 3 && bz < BRIDGE.half + 34) h = lerp(h, Math.max(BRIDGE.y - .05, h), (1 - sstep(5.5, 14, bx)) * (1 - sstep(BRIDGE.half + 4, BRIDGE.half + 34, bz)));
  return h;
}

export class Terrain {
  constructor() {
    const N = this.N = WORLD.grid, S = this.S = WORLD.size, H = this.H = new Float32Array(N * N); this.step = S / (N - 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = height(i * this.step - S / 2, j * this.step - S / 2);
    this.trackMud = new Float32Array(0);
  }
  h(x, z) {
    const N = this.N, u = (x + this.S / 2) / this.step, v = (z + this.S / 2) / this.step;
    if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return height(x, z);
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, H = this.H, k = j * N + i, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1];
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz); // mesh üçgenleriyle birebir aynı
  }
  onBridge(x, z, y) { return Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(z - BRIDGE.z) < BRIDGE.half && y > BRIDGE.y - 1.3; }
  ground(x, z, y = 1e9) { return this.onBridge(x, z, y) ? Math.max(BRIDGE.y, this.h(x, z)) : this.h(x, z); }
  normal(x, z, out, y = -1e9) {
    if (this.onBridge(x, z, y)) return out.set(0, 1, 0);
    const e = 1.2; return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize();
  }
  surface(x, z, y) {
    if (this.onBridge(x, z, y)) return 'bridge';
    const h = this.h(x, z); if (h < WORLD.water - .05) return 'water';
    if (roadDist(x, z) < 3.6) return 'road'; if (h < 1.1) return 'mud'; if (fieldAt(x, z)) return 'field';
    const e = 1.5, s = Math.hypot(this.h(x + e, z) - this.h(x - e, z), this.h(x, z + e) - this.h(x, z - e)) / (2 * e); return s > .75 ? 'rock' : 'grass';
  }
  // Işın-arazi kesişimi; mesafe ya da -1
  ray(o, d, far, step = 2.5) {
    let t = 0, pt = 0; const f = q => o.y + d.y * q - this.h(o.x + d.x * q, o.z + d.z * q);
    if (f(0) < 0) return 0;
    while (t < far) { pt = t; t = Math.min(far, t + step + t * .01); if (f(t) < 0) { let a = pt, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; f(m) < 0 ? b = m : a = m; } return b; } if (o.y + d.y * t > 160 && d.y > 0) return -1; }
    return -1;
  }

  build(scene, U) {
    const N = this.N, S = this.S, H = this.H, cs = 64, cn = (N - 1) / cs; this.chunks = [];
    const nrm = new Float32Array(N * N * 3), v = new THREE.Vector3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { this.normal(i * this.step - S / 2, j * this.step - S / 2, v); v.toArray(nrm, (j * N + i) * 3); }
    const idx = [1, 2, 4].map(s => { // LOD indeksleri + kenar etekleri
      const a = [], n = cs / s, w = cs + 1, at = (i, j) => j * s * w + i * s;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = at(i, j), q = at(i + 1, j), r = at(i, j + 1), t = at(i + 1, j + 1); a.push(p, r, q, q, r, t); }
      const base = w * w, sk = (e, k) => base + e * w + k * s;
      for (let k = 0; k < n; k++) { let t = at(k, 0), u = at(k + 1, 0); a.push(t, u, sk(0, k), u, sk(0, k + 1), sk(0, k)); t = at(k, n); u = at(k + 1, n); a.push(t, sk(1, k), u, u, sk(1, k), sk(1, k + 1)); t = at(0, k); u = at(0, k + 1); a.push(t, sk(2, k), u, u, sk(2, k), sk(2, k + 1)); t = at(n, k); u = at(n, k + 1); a.push(t, u, sk(3, k), u, sk(3, k + 1), sk(3, k)); }
      return new THREE.BufferAttribute(new Uint16Array(a), 1);
    });
    this.ht = new THREE.DataTexture(this.H, N, N, THREE.RedFormat, THREE.FloatType); this.ht.needsUpdate = true; this.sc = canvas(1024); this.shade = new THREE.CanvasTexture(this.sc); this.shade.flipY = false; this.shade.anisotropy = 4; this.tr = new Uint8Array(512 * 512); this.trample = new THREE.DataTexture(this.tr, 512, 512, THREE.RedFormat); this.trample.magFilter = this.trample.minFilter = THREE.LinearFilter; this.trample.unpackAlignment = 1; this.trample.needsUpdate = true; this.mat = this.material(U);
    for (let cj = 0; cj < cn; cj++) for (let ci = 0; ci < cn; ci++) {
      const w = cs + 1, P = new Float32Array((w * w + 4 * w) * 3), Q = new Float32Array((w * w + 4 * w) * 3), put = (k, i, j, dy) => { const g = (cj * cs + j) * N + ci * cs + i; P[k * 3] = (ci * cs + i) * this.step - S / 2; P[k * 3 + 1] = H[g] - dy; P[k * 3 + 2] = (cj * cs + j) * this.step - S / 2; Q[k * 3] = nrm[g * 3]; Q[k * 3 + 1] = nrm[g * 3 + 1]; Q[k * 3 + 2] = nrm[g * 3 + 2]; };
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) put(j * w + i, i, j, 0);
      for (let k = 0; k < w; k++) { put(w * w + k, k, 0, 3); put(w * w + w + k, k, cs, 3); put(w * w + 2 * w + k, 0, k, 3); put(w * w + 3 * w + k, cs, k, 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(idx[0]); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); this.chunks.push({ m, c: g.boundingSphere.center, l: 0 });
    }
    this.idx = idx; this.backdrop(scene, U); this.waterMesh(scene, U);
  }
  lod(cam, k = 1) { for (const c of this.chunks) { const d = Math.hypot(cam.x - c.c.x, cam.z - c.c.z), l = d < 170 * k ? 0 : d < 380 * k ? 1 : 2; if (l !== c.l) { c.l = l; c.m.geometry.setIndex(this.idx[l]); } } }
  backdrop(scene, U) { // oynanış alanı dışındaki uzak tepeler
    const P = [], I = [], R = [506, 540, 590, 660, 760, 900, 1080, 1320, 1650, 2100, 2700], n = 200;
    R.forEach((r, k) => { for (let i = 0; i <= n; i++) { const a = i / n * 8, s = a | 0, f = a - s; const [x, z] = [[f, 1], [1, 1 - f], [1, -f], [1 - f, -1], [-f, -1], [-1, f - 1], [-1, f], [f - 1, 1]][s % 8]; P.push(x * r, height(x * r, z * r) - (k ? 0 : 5), z * r); } });
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    // sarım yönünü yukarı bakacak şekilde düzelt
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    if (g.attributes.normal.getY(n * 3) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); g.computeVertexNormals(); }
    const m = this.back = new THREE.Mesh(g, this.mat); m.frustumCulled = false; scene.add(m);
  }
  material(U) {
    // boya haritası: R yola uzaklık (8 m), G ekin türü, B çamur/kıyı, A ton
    const n = 1024, D = new Uint8Array(n * n * 4), S = this.S;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + .5) / n * S - S / 2, z = (j + .5) / n * S - S / 2, k = (j * n + i) * 4, h = this.h(x, z), f = fieldAt(x, z); let rd = roadDist(x, z);
      for (const [px, pz, r] of PADS.slice(0, 4)) { const d = Math.hypot(x - px, z - pz); if (d < r) rd = Math.min(rd, lerp(2.4, 8, sstep(r * .22, r * .6, d + noise(x / 5, z / 5) * 9))); }
      D[k] = 255 * clamp(1 - rd / 8, 0, 1); D[k + 1] = f ? (f % 2 ? 255 : 128) : 0; D[k + 2] = 255 * (1 - sstep(.15, 1.9, h + noise(x / 3, z / 3) * .8)); D[k + 3] = 255 * fbm(x / 55, z / 55, 4);
    }
    const splat = new THREE.DataTexture(D, n, n); splat.magFilter = splat.minFilter = THREE.LinearFilter; splat.needsUpdate = true; this.splat = splat;
    const mat = new THREE.MeshStandardMaterial({ roughness: .96, metalness: 0, normalMap: TX.grass_n });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tG: { value: TX.grass }, tD: { value: TX.dirt }, tDn: { value: TX.dirt_n }, tV: { value: TX.gravel }, tL: { value: TX.litter }, tR: { value: TX.rock }, tRn: { value: TX.rock_n }, tS: { value: splat }, tB: { value: this.shade }, tT: { value: this.trample }, uWet: U.wet });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=position; vN2=normal;\n#ifdef USE_NORMALMAP\nvNormalMapUv=position.xz/3.4;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2; uniform sampler2D tG,tD,tDn,tV,tL,tR,tRn,tS,tB,tT; uniform float uWet; float gW,wR,wK,wF,wO; float lm(vec3 c){return dot(c,vec3(.33));}')
        .replace('#include <map_fragment>', `
          vec2 p=vW.xz; float dist=length(vViewPosition); float far=smoothstep(25.,190.,dist),ff=smoothstep(120.,500.,dist);
          vec4 S=texture2D(tS,p/1024.+.5); vec2 B=texture2D(tB,p/1024.+.5).rg; float tq=texture2D(tT,p/1024.+.5).r; bool ou=max(abs(p.x),abs(p.y))>510.; if(ou){S=vec4(0.,0.,0.,.5);B=vec2(0.);tq=0.;}
          vec3 g0=texture2D(tG,p/3.4).rgb; vec3 g=mix(g0,texture2D(tG,p/23.+.3).rgb,far*.7); float n1=texture2D(tD,p/71.).g,n2=texture2D(tD,p/19.+.4).g,n3=texture2D(tD,p/7.3).g; float tone=S.a;
          g*=mix(vec3(.82,.95,.70),vec3(1.62,1.32,.80),smoothstep(.25,.75,tone))*(.62+1.05*n1)*(.8+.6*n2);
          vec3 lit=texture2D(tL,p/2.6).rgb; float lw=smoothstep(.18,.62,B.r+(lm(lit)-.12)*.9); g=mix(g,mix(lit,g*.55,.3),lw*.85);
          vec3 d0=texture2D(tD,p/3.1).rgb; vec3 d=mix(d0,texture2D(tD,p/17.).rgb,.35); vec3 v=texture2D(tV,p/2.3).rgb;
          float rd=(1.-S.r)*8.; float ed=2.75+(n3-.35)*2.6; float r=1.-smoothstep(ed-.45,ed+.75,rd-(lm(g0)-.12)*1.4); float rut=exp(-pow((rd-1.18+(n2-.35)*.5)/.36,2.)); float strip=smoothstep(.62,.25,rd)*smoothstep(.28,.5,n2+n3*.3);
          vec3 road=mix(d*1.12,v*1.05,smoothstep(.25,.55,n3)*.55); road*=1.-.42*rut; road=mix(road,g*.85,strip*.75);
          float fw=step(.8,S.g),fp=smoothstep(.2,.45,S.g)*(1.-fw); float row=sin((p.x*.2+p.y)*6.2)*.5+.5; vec3 so=d*vec3(.74,.62,.50)*mix(.62+.6*row,.9,far); so=mix(so,vec3(.09,.16,.045)*(.6+n3*1.6),smoothstep(.45,.95,row)*(1.-far*.45)*.72); vec3 wh=mix(vec3(.30,.225,.095),vec3(.41,.315,.14),n2*1.5)*mix(.62,1.05,far); wh=mix(wh,d*vec3(.9,.8,.62),tq*.6);
          vec3 c=mix(g,mix(d,g,.35),tq*.62); c=mix(c,so,fp); c=mix(c,wh,fw); c=mix(c,road,r);
          vec3 mud=d*vec3(.42,.37,.31); mud=mix(mud,v*vec3(.62,.6,.55),smoothstep(.3,.5,n3)*.7); c=mix(c,mud,smoothstep(.12,.6,S.b+(n3-.35)*.35));
          if(ou){vec2 cl=floor((p+vec2(texture2D(tD,p/2100.).r*260.))/vec2(330.,240.));float hh=fract(sin(dot(cl,vec2(12.7,78.2)))*437.5);float fl=step(.7,hh)*smoothstep(150.,60.,vW.y);c=mix(c,mix(vec3(.25,.2,.09),d*.8,step(.85,hh)),fl*.8);float wd=smoothstep(.44,.54,texture2D(tD,p/1500.+.3).r)*(1.-fl);c=mix(c,vec3(.035,.052,.024)*(.5+texture2D(tG,p/19.).g*3.),wd*.93);}
          float sl=1.-normalize(vN2).y; wK=smoothstep(.17,.33,sl+(n3-.35)*.22); vec3 tw=abs(normalize(vN2)); vec2 kuv=tw.x>tw.z?p.yx*vec2(1.,0.)+vec2(0.,vW.y):vec2(p.x,vW.y); vec3 rr=mix(texture2D(tR,kuv/5.5).rgb,texture2D(tR,p/27.).rgb,.4); c=mix(c,rr*1.02,wK);
          float sh=B.g*smoothstep(38.,75.,dist)*.62; c*=1.-sh; c*=1.-B.r*.22;
          wR=max(max(r,fp),smoothstep(.2,.6,S.b)); gW=clamp(smoothstep(.3,.9,S.b)*.85+uWet*(.3+.45*r+.35*rut*r),0.,1.); c*=1.-.36*uWet*(1.-S.b);
          diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.2,gW*gW);')
        .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\n vec3 nG=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; vec3 nD=texture2D(tDn,vW.xz/3.1).xyz*2.-1.; vec3 nK=texture2D(tRn,kuv/5.5).xyz*2.-1.; vec3 mapN=mix(mix(nG,nD,wR),nK,wK); mapN.xy*=1.15*(1.-smoothstep(35.,240.,length(vViewPosition)))*(1.-gW*.6); normal=normalize(tbn*mapN);\n#endif');
    };
    return mat;
  }
  // Ağaç ve bina gölgeleri: uzakta gölge haritasının yerini alır; R orman zemini, G güneş gölgesi
  bakeShade(props, sun) { const n = 1024, g = this.sc.getContext('2d'), k = n / this.S, X = v => (v + this.S / 2) * k; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter'; const l = Math.hypot(sun.x, sun.z) || 1, L = Math.min(3.2, l / Math.max(.12, sun.y)), ux = -sun.x / l, uz = -sun.z / l, an = Math.atan2(uz, ux); const blob = (x, z, a, b, ang, col) => { g.save(); g.translate(X(x), X(z)); g.rotate(ang); g.scale(a * k, b * k); const q = g.createRadialGradient(0, 0, .1, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    for (const t of props.tr) { if (t.gone || t.fall) continue; const h = t.kd.h * t.s; blob(t.x, t.z, 4.2 * t.s, 4.2 * t.s, 0, 'rgba(150,0,0,.75)'); blob(t.x + ux * h * L * .5, t.z + uz * h * L * .5, h * L * .55 + 1.5, 2.3 * t.s, an, 'rgba(0,205,0,.85)'); } for (const c of props.cols) if (c.kind === 'house' && c.hp !== undefined) { const h = c.h; g.fillStyle = 'rgba(0,190,0,.8)'; g.save(); g.translate(X(c.x), X(c.z)); for (let i = 0; i <= 5; i++) { g.save(); g.translate(ux * h * L * i / 5 * k, uz * h * L * i / 5 * k); g.rotate(-(c.ry || 0)); const a = (c.hx || c.r) * k, b = (c.hz || c.r) * k; g.globalAlpha = .3; g.fillRect(-a, -b, a * 2, b * 2); g.restore(); } g.restore(); g.globalAlpha = 1; } this.shade.needsUpdate = true; }
  // Paletlerin ezdiği bitkiler
  crush(x, z, r = 1.1, v = 255) { const n = 512, k = n / this.S, cx = (x + this.S / 2) * k, cz = (z + this.S / 2) * k, R = Math.max(.8, r * k); for (let j = Math.floor(cz - R); j <= cz + R; j++) for (let i = Math.floor(cx - R); i <= cx + R; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const d = Math.hypot(i + .5 - cx, j + .5 - cz) / R; if (d < 1.2) { const q = j * n + i, w = v * Math.min(1, 1.35 - d); if (this.tr[q] < w) { this.tr[q] = w; this.trD = true; } } } }
  crushSync(t) { if (this.trD && t - (this.trT || 0) > .28) { this.trT = t; this.trD = false; this.trample.needsUpdate = true; } } crushReset() { this.tr.fill(0); this.trT = 0; this.trample.needsUpdate = true; }
  waterMesh(scene, U) {
    const nx = 200, P = [], I = []; for (let i = 0; i <= nx; i++) { const x = i / nx * 1300 - 650; for (const o of [-52, 52]) P.push(x, 0, riverZ(x) + o); if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .06, metalness: 0, transparent: true, envMapIntensity: 1.25, normalMap: normalTex(256, (x, y) => fbm(x * 7, y * 7, 4, 7) * 5, 1) });
    m.onBeforeCompile = s => { s.uniforms.uT = U.time; s.uniforms.tH = { value: this.ht }; s.uniforms.tF = { value: TX.dirt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvQ=position.xz;\n#ifdef USE_NORMALMAP\nvNormalMapUv=position.xz/7.;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;uniform float uT;uniform sampler2D tH,tF;float fH(vec2 p){vec2 u=(p+512.)/2.;ivec2 i=ivec2(floor(u));vec2 f=fract(u);if(i.x<0||i.y<0||i.x>511||i.y>511)return -1.2;return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y);}')
        .replace('#include <map_fragment>', 'float dp=-fH(vQ);if(dp<0.)discard;float q1=texture2D(tF,vQ/5.+vec2(uT*.03,uT*.012)).g,q2=texture2D(tF,vQ/2.7-vec2(uT*.05,-uT*.02)).r;float wv=sin(dp*34.-uT*1.5+q1*7.)*.5+.5;float fo=smoothstep(.26,.02,dp)*smoothstep(.38,.66,wv*.55+q2*.75)+smoothstep(.06,.0,dp)*.12;vec3 wc=mix(vec3(.105,.105,.062),vec3(.012,.030,.026),smoothstep(.05,1.05,dp));diffuseColor.rgb=mix(wc,vec3(.62,.64,.60),clamp(fo,0.,1.)*.75);diffuseColor.a=smoothstep(0.,.05,dp)*clamp(mix(.38,.95,smoothstep(.0,.75,dp))+fo*.4,0.,1.);')
        .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\nvec3 mapN=texture2D(normalMap,vNormalMapUv+vec2(uT*.05,uT*.012)).xyz+texture2D(normalMap,vNormalMapUv*2.3+vec2(uT*.06,-uT*.04)).xyz-1.; mapN.xy*=.36; normal=normalize(tbn*normalize(mapN));\n#endif'); };
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; scene.add(w); this.water = w;
  }
}
