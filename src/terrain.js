import * as THREE from 'three';
import { WORLD } from './config.js';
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
  for (const [cx, cz, hx, hz, a] of FIELDS) { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz, u = dx * c + dz * s, v = -dx * s + dz * c; if (Math.abs(u) < hx && Math.abs(v) < hz) return v + 1000; }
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
    this.mat = this.material(U);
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
    const T = 256, grass = this.grassTex(), paint = (f, n = T) => { const c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = f(x / n, y / n), i = (y * n + x) * 4; d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return tex(c); };
    const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
    const dirt = paint((x, y) => { const a = fbm(x * 8, y * 8, 5, 8), p = noise(x * 48, y * 48, 48); return mix(mix([92, 74, 53], [140, 118, 88], a), [164, 150, 126], p > .86 ? .7 : 0); });
    const rock = paint((x, y) => { const a = fbm(x * 6, y * 6, 5, 6), c = Math.abs(fbm(x * 5 + 3, y * 5, 4, 5) - .5) * 9; return mix([64, 62, 57], [136, 131, 121], clamp(a * .7 + Math.min(c, 1) * .35, 0, 1)); });
    const nor = normalTex(T, (x, y) => fbm(x * 12, y * 12, 5, 12) * 6 + (noise(x * 48, y * 48, 48) > .84 ? .5 : 0), 1.1);
    // boya haritası: R yol, G tarla, B çamur/kıyı, A çimen tonu
    const n = 1024, D = new Uint8Array(n * n * 4), S = this.S;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + .5) / n * S - S / 2, z = (j + .5) / n * S - S / 2, k = (j * n + i) * 4, h = this.h(x, z), f = fieldAt(x, z), rd = roadDist(x, z), jt = noise(x / 3, z / 3) * 1.6;
      let pad = 0; for (const [px, pz, r] of PADS.slice(0, 3)) pad = Math.max(pad, (1 - sstep(r * .3, r * .62, Math.hypot(x - px, z - pz) + jt * 6)) * .75);
      D[k] = 255 * Math.max(1 - sstep(2.6, 4.8, rd + jt - .8), pad); D[k + 1] = f ? 255 : 0; D[k + 2] = 255 * (1 - sstep(.2, 2.2, h + jt * .5)); D[k + 3] = 255 * fbm(x / 55, z / 55, 4);
    }
    const splat = new THREE.DataTexture(D, n, n); splat.magFilter = splat.minFilter = THREE.LinearFilter; splat.needsUpdate = true; this.splat = splat;
    const mat = new THREE.MeshStandardMaterial({ roughness: .96, metalness: 0, normalMap: nor });
    mat.defines = { USE_UV: '' };
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tG: { value: grass }, tD: { value: dirt }, tR: { value: rock }, tS: { value: splat }, uWet: U.wet });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=position; vN2=normal;\n#ifdef USE_NORMALMAP\nvNormalMapUv=position.xz/5.;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2; uniform sampler2D tG,tD,tR,tS; uniform float uWet; float gW,gS;')
        .replace('#include <map_fragment>', `
          vec2 p=vW.xz; float dist=length(vViewPosition); float far=smoothstep(30.,220.,dist);
          vec4 S=texture2D(tS,p/1024.+.5); bool ou=max(abs(p.x),abs(p.y))>510.; float wd=0.; if(ou){vec2 cl=floor((p+vec2(texture2D(tD,p/2100.).r*260.))/vec2(330.,240.));float hh=fract(sin(dot(cl,vec2(12.7,78.2)))*437.5);S=vec4(0.,step(.68,hh)*smoothstep(150.,60.,vW.y),0.,.25+hh*.5);wd=smoothstep(.47,.56,texture2D(tD,p/1500.+.3).r)*(1.-S.g);}
          vec3 g=mix(texture2D(tG,p/4.3).rgb,texture2D(tG,p/31.).rgb,far*.75);
          float tone=S.a; g*=mix(vec3(.74,.84,.62),vec3(1.32,1.16,.80),tone); g*=.78+.5*texture2D(tD,p/67.).r*1.6;
          vec3 d=mix(texture2D(tD,p/5.1).rgb,texture2D(tD,p/23.).rgb,.4);
          float rut=smoothstep(.0,.6,texture2D(tD,p/9.).g*1.7);
          vec3 fld=d*mix(vec3(.72,.62,.5),vec3(1.25,1.1,.72),smoothstep(.35,.65,tone)); fld*=.72+.36*sin((p.x*.25+p.y)*3.4*(1.-far*.0))*(1.-far)+.18*far;
          float lum=dot(texture2D(tG,p/4.3).rgb,vec3(.33));
          float r=smoothstep(.25,.72,S.r+(lum-.2)*-.5*(1.-S.r)*S.r*4.);
          vec3 c=mix(g,fld,S.g); c=mix(c,d*1.06*(.86+.2*rut),r); c=mix(c,d*vec3(.44,.40,.34),S.b*.9); c=mix(c,vec3(.045,.065,.03)*(.6+texture2D(tG,p/19.).g*2.6),wd*.92);
          float sl=1.-normalize(vN2).y; float rk=smoothstep(.16,.32,sl+ (tone-.5)*.08);
          vec3 rr=texture2D(tR,vec2(p.x+p.y,vW.y*1.4)/9.).rgb; rr=mix(rr,texture2D(tR,p/37.).rgb,.4); c=mix(c,rr*.95,rk);
          gW=clamp(S.b*.75+uWet*(.35+.5*r),0.,1.); c*=1.-.38*uWet*(1.-S.b); gS=r;
          diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.32,gW*gW);')
        .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\n vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mapN.xy*=.9*(1.-smoothstep(20.,160.,length(vViewPosition))); normal=normalize(tbn*mapN);\n#endif');
    };
    return mat;
  }
  grassTex() {
    const n = 512, c = canvas(n), g = c.getContext('2d'), r = rng(5); g.fillStyle = '#3c4322'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { const x = r() * n, y = r() * n, l = 7 + r() * 17, a = r() * 6.28, h = 58 + r() * 26, L = 17 + r() * 19 + (i / 9000) * 7; g.strokeStyle = `hsl(${h},${26 + r() * 16}%,${L}%)`; g.lineWidth = .8 + r() * 1.3; for (const ox of [0, x > n - 30 ? -n : 0]) for (const oy of [0, y > n - 30 ? -n : 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); if (!oy) break; } }
    return tex(c);
  }
  waterMesh(scene, U) {
    const nx = 200, P = [], I = []; for (let i = 0; i <= nx; i++) { const x = i / nx * 1300 - 650; for (const o of [-52, 52]) P.push(x, 0, riverZ(x) + o); if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0x2b3a35, roughness: .08, metalness: 0, transparent: true, opacity: .84, normalMap: normalTex(256, (x, y) => fbm(x * 7, y * 7, 4, 7) * 5, 1) });
    m.onBeforeCompile = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_NORMALMAP\nvNormalMapUv=position.xz/9.;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\nvec3 mapN=texture2D(normalMap,vNormalMapUv+vec2(uT*.05,uT*.012)).xyz+texture2D(normalMap,vNormalMapUv*1.7+vec2(uT*.03,-uT*.02)).xyz-1.; mapN.xy*=.32; normal=normalize(tbn*normalize(mapN));\n#endif'); };
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; scene.add(w); this.water = w;
  }
}
