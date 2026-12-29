import * as THREE from 'three';
import { mergeGeometries } from './vendor-jsm.js';
import { WORLD } from './config.js';
import { clamp, lerp, rng, noise, fbm, canvas, tex, normalTex, sstep, rayBox } from './util.js';
import { ZONES, BASES, BRIDGE, ROADS, roadDist, riverZ, fieldAt } from './terrain.js';

const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0);

// ---- Dokular ----
function foliage(kind) {
  const n = 256, c = canvas(n), g = c.getContext('2d'), r = rng(kind === 'pine' ? 3 : 8);
  if (kind === 'pine') {
    for (let i = 0; i < 120; i++) { const t = i / 120, y = n * (.08 + t * .86), w = (n * .47) * (.15 + t * .85) * (.75 + r() * .3); for (const s of [-1, 1]) { g.strokeStyle = `hsl(${88 + r() * 22},${22 + r() * 14}%,${10 + r() * 14}%)`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(n / 2, y - 6); g.quadraticCurveTo(n / 2 + s * w * .5, y - 2, n / 2 + s * w, y + 10 + r() * 14); g.stroke(); for (let k = .25; k < 1; k += .11) { const px = n / 2 + s * w * k, py = y + k * k * 12; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * 5, py + 9 + r() * 7); g.stroke(); } } }
  } else for (let i = 0; i < 520; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * n * .43, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `hsl(${68 + r() * 28},${26 + r() * 20}%,${13 + r() * 19}%)`; g.beginPath(); g.ellipse(0, 0, 4 + r() * 6, 2.5 + r() * 3, 0, 0, 6.28); g.fill(); g.restore(); }
  return tex(c, { repeat: false });
}
function bark() { const c = canvas(64, 128), g = c.getContext('2d'), r = rng(2); g.fillStyle = '#4a3d30'; g.fillRect(0, 0, 64, 128); for (let i = 0; i < 260; i++) { g.fillStyle = r() > .5 ? 'rgba(20,14,10,.4)' : 'rgba(130,112,92,.28)'; g.fillRect(r() * 64, r() * 128, 1 + r() * 2, 6 + r() * 20); } return tex(c); }
// Bina atlası: 0 sıva+pencere, 1 tuğla+pencere, 2 ahşap, 3 kiremit, 4 düz sıva, 5 taş, 6 yanık/moloz, 7 koyu iç
function atlas() {
  const s = 256, c = canvas(s * 4, s * 2), g = c.getContext('2d'), r = rng(11), at = i => [(i % 4) * s, (i / 4 | 0) * s];
  const speck = (x, y, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = r() > .5 ? `rgba(255,245,225,${a * r()})` : `rgba(25,18,10,${a * r()})`; const w = 1 + r() * 4; g.fillRect(x + r() * (s - w), y + r() * (s - w), w, w); } };
  const stain = (x, y) => { for (let i = 0; i < 16; i++) { const px = x + r() * s, l = 30 + r() * 120, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(40,32,22,.28)'); gr.addColorStop(1, 'rgba(40,32,22,0)'); g.fillStyle = gr; g.fillRect(px, y, Math.min(4 + r() * 14, x + s - px), l); } };
  const brick = (x, y, h) => { g.fillStyle = '#8b8072'; g.fillRect(x, y, s, s); for (let j = 0; j < 20; j++) for (let i = -1; i < 9; i++) { const bx = x + i * 32 + (j % 2) * 16, x0 = Math.max(bx, x), x1 = Math.min(bx + 30, x + s); if (x1 > x0) { g.fillStyle = `hsl(${h + r() * 9},${26 + r() * 16}%,${27 + r() * 14}%)`; g.fillRect(x0, y + j * 12.8, x1 - x0, 11); } } };
  const win = (x, y) => { for (const [a, b] of [[44, 62], [156, 62]]) { g.fillStyle = '#6d6250'; g.fillRect(x + a - 9, y + b - 9, 74, 112); g.fillStyle = '#15181a'; g.fillRect(x + a, y + b, 56, 94); g.fillStyle = 'rgba(130,150,160,.25)'; g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + a + 40, y + b); g.lineTo(x + a, y + b + 60); g.fill(); g.fillStyle = '#a79a80'; g.fillRect(x + a + 26, y + b, 4, 94); g.fillRect(x + a, y + b + 34, 56, 4); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + a - 12, y + b + 103, 80, 5); } };
  let [x, y] = at(0); g.fillStyle = '#b5a88c'; g.fillRect(x, y, s, s); speck(x, y, 2600, .14); stain(x, y); win(x, y);
  [x, y] = at(1); brick(x, y, 12); speck(x, y, 900, .2); stain(x, y); win(x, y);
  [x, y] = at(2); for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${28 + r() * 8},${14 + r() * 12}%,${24 + r() * 13}%)`; g.fillRect(x + i * 16, y, 15, s); g.fillStyle = '#17120c'; g.fillRect(x + i * 16 + 15, y, 1, s); } speck(x, y, 1500, .2); stain(x, y);
  [x, y] = at(3); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${11 + r() * 12},${30 + r() * 18}%,${22 + r() * 14}%)`; g.fillRect(x + i * 16, y + j * 16, 16, 16); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + i * 16, y + j * 16 + 13, 16, 3); g.fillRect(x + i * 16 + 14, y + j * 16, 2, 16); } speck(x, y, 900, .22);
  [x, y] = at(4); g.fillStyle = '#ab9f86'; g.fillRect(x, y, s, s); speck(x, y, 2600, .16); stain(x, y);
  [x, y] = at(5); g.fillStyle = '#4b4840'; g.fillRect(x, y, s, s); for (let j = 0; j < 11; j++) { let i = 0; while (i < s) { const w = Math.min(18 + r() * 30, s - i); g.fillStyle = `hsl(${36 + r() * 14},${6 + r() * 9}%,${33 + r() * 19}%)`; g.fillRect(x + i + 1, y + j * 23.3 + 1, w - 2, 21); i += w; } } speck(x, y, 2200, .2);
  [x, y] = at(6); g.fillStyle = '#4a443c'; g.fillRect(x, y, s, s); for (let i = 0; i < 700; i++) { g.fillStyle = `hsl(${18 + r() * 24},${8 + r() * 16}%,${12 + r() * 36}%)`; const w = 4 + r() * 20, hh = 3 + r() * 12; g.fillRect(x + r() * (s - w), y + r() * (s - hh), w, hh); }
  [x, y] = at(7); g.fillStyle = '#1a1713'; g.fillRect(x, y, s, s); speck(x, y, 800, .12);
  return tex(c, { repeat: false });
}
// Yüz doğrultusuna göre atlas karesine UV
function uvTile(g, tile, scale = 0) {
  g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2), tx = tile % 4 / 4, ty = (tile / 4 | 0) / 2;
  for (let t = 0; t < p.count; t += 3) {
    const nx = Math.abs(n.getX(t)), ny = Math.abs(n.getY(t)), nz = Math.abs(n.getZ(t)), f = i => ny > nx && ny > nz ? [p.getX(i), p.getZ(i)] : nx > nz ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    const q = [f(t), f(t + 1), f(t + 2)], k = scale || 1 / 6, ox = Math.floor(Math.min(q[0][0], q[1][0], q[2][0]) * k + .001), oy = Math.floor(Math.min(q[0][1], q[1][1], q[2][1]) * k + .001);
    for (let i = 0; i < 3; i++) { u[(t + i) * 2] = tx + clamp(q[i][0] * k - ox, .006, .994) / 4; u[(t + i) * 2 + 1] = 1 - ty - .5 + clamp(q[i][1] * k - oy, .006, .994) / 2; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
const wall = (w, h, d, x, y, z, t, ry = 0) => { const a = []; const nx = Math.max(1, Math.round(w / 6)), nz = Math.max(1, Math.round(d / 6)), ny = Math.max(1, Math.round(h / 3.4)); // atlas karesi başına bir modül
  const q = (ax, len, off, rot, k) => { for (let j = 0; j < ny; j++) for (let i = 0; i < k; i++) { const W = len / k, H = h / ny, g = new THREE.PlaneGeometry(W, H), u = g.attributes.uv, tx = t % 4 / 4, ty = (t / 4 | 0) / 2; for (let m = 0; m < 4; m++) u.setXY(m, tx + (.004 + u.getX(m) * .992) / 4, 1 - ty - .5 + (.004 + u.getY(m) * .992) / 2); g.translate(-len / 2 + W * (i + .5), -h / 2 + H * (j + .5), off); g.rotateY(rot); a.push(g.toNonIndexed()); } };
  q('x', w, d / 2, 0, nx); q('x', w, d / 2, Math.PI, nx); q('z', d, w / 2, Math.PI / 2, nz); q('z', d, w / 2, -Math.PI / 2, nz); const g = mergeGeometries(a); g.rotateY(ry); g.translate(x, y, z); return g; };
function gable(w, h, d, over = .5) { // çatı üçgeni + kiremit
  const W = w / 2 + over, D = d / 2 + over, roof = [], L = Math.hypot(W, h * W / (w / 2)); const a = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) roof.push(box(L, .16, D * 2, s * (W / 2), h - (h * W / (w / 2)) / 2 + .06, 0, 0, 0, -s * a));
  const t = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), e = []; for (const s of [-1, 1]) { const q = new THREE.ShapeGeometry(t); if (s < 0) q.rotateY(Math.PI); q.translate(0, 0, s * d / 2); e.push(q); }
  return { roof: mergeGeometries(roof.map(g => g.toNonIndexed())), ends: mergeGeometries(e.map(g => g.toNonIndexed())) };
}
function ruin(w, h, d, tile, seed) { // yıkılmış hâl: kırık duvarlar + moloz + kirişler
  const r = rng(seed), a = []; const seg = (len, off, rot) => { const n = Math.round(len / 1.1), W = len / n; for (let i = 0; i < n; i++) { const e = Math.abs(i / (n - 1) - .5) * 2, hh = h * clamp((.12 + e * e * .75) * (.6 + r() * .7), .06, .95); if (r() < .1) continue; const g = box(W * 1.01, hh, .34); g.translate(-len / 2 + W * (i + .5), hh / 2, off); g.rotateY(rot); a.push(uvTile(g, tile === 2 ? 2 : r() < .3 ? 6 : tile === 0 ? 4 : tile === 1 ? 6 : tile)); } };
  seg(w, d / 2, 0); seg(w, d / 2, Math.PI); seg(d, w / 2, Math.PI / 2); seg(d, w / 2, -Math.PI / 2);
  for (let i = 0; i < 26; i++) { const s = .4 + r() * 1.3; a.push(uvTile(box(s * 1.5, s * .7, s, (r() - .5) * w * 1.15, s * .2, (r() - .5) * d * 1.15, r() * 6, r() * .8, r() * .8), r() < .2 ? 3 : 6)); }
  for (let i = 0; i < 6; i++) a.push(uvTile(box(.2, .2, 3 + r() * 3, (r() - .5) * w * .7, .8 + r() * .8, (r() - .5) * d * .7, r() * 6, (r() - .5) * .9), 7));
  return mergeGeometries(a);
}
const nx = g => g.index ? g.toNonIndexed() : g, join = a => mergeGeometries(a.map(g => { g = nx(g); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
function houseGeo(w, h, d, rh, t, chim = 1) { const g = gable(w, rh, d), a = [wall(w, h, d, 0, h / 2, 0, t)]; g.roof.translate(0, h, 0); g.ends.translate(0, h, 0); a.push(uvTile(g.roof, 3, 1 / 5), uvTile(g.ends, t === 2 ? 2 : t === 1 ? 5 : 4), uvTile(box(1.1, 2.1, .14, w * .12, 1.05, d / 2 + .04), 2), uvTile(box(1.5, .25, .8, w * .12, .12, d / 2 + .4), 5), uvTile(box(w + .24, .5, d + .24, 0, .2, 0), 5)); if (chim) a.push(uvTile(box(.7, 1.9, .7, w * .22, h + rh * .8, -d * .2), 5)); return join(a); }

export class Props {
  constructor(T, scene, U, q) {
    this.T = T; this.scene = scene; this.U = U; this.cols = []; this.grid = new Map(); this.r = rng(77); this.falling = [];
    this.mBuild = new THREE.MeshStandardMaterial({ map: atlas(), roughness: .92, side: THREE.DoubleSide, normalMap: null });
    this.buildings(); this.bridge(); this.fences(); this.rocks(); this.trees(); this.misc(); this.grass();
  }
  // ---- Çarpışma ----
  add(c) { c.id = this.cols.length; c.alive = true; this.cols.push(c); const R = c.r ?? Math.hypot(c.hx, c.hz); c.R = R; const a = Math.floor((c.x - R) / 16), b = Math.floor((c.x + R) / 16), e = Math.floor((c.z - R) / 16), f = Math.floor((c.z + R) / 16); for (let i = a; i <= b; i++) for (let j = e; j <= f; j++) { const k = i * 1000 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(c); } if (c.hx) { c.cs = Math.cos(c.ry); c.sn = Math.sin(c.ry); } return c; }
  near(x, z, R, out = []) { out.length = 0; const a = Math.floor((x - R) / 16), b = Math.floor((x + R) / 16), e = Math.floor((z - R) / 16), f = Math.floor((z + R) / 16); this.stamp = (this.stamp || 0) + 1; for (let i = a; i <= b; i++) for (let j = e; j <= f; j++) { const l = this.grid.get(i * 1000 + j); if (l) for (const c of l) if (c.alive && c.st !== this.stamp) { c.st = this.stamp; if ((c.x - x) ** 2 + (c.z - z) ** 2 < (R + c.R) ** 2) out.push(c); } } return out; }
  // Işın: duvar, kaya, ağaç gövdesi. solid=true ise sadece görüşü kapatanlar
  ray(o, d, far, solid = false) {
    let best = null, bt = far; const n = Math.ceil(far / 14), list = this._l ||= [], seen = new Set(), lo = V(), ld = V();
    for (let i = 0; i <= n; i++) { const t = Math.min(far, i * 14); if (t > bt + 14) break; this.near(o.x + d.x * t, o.z + d.z * t, 8, list); for (const c of list) { if (seen.has(c.id)) continue; seen.add(c.id); if (solid && !c.los) continue;
      if (c.hx) { const dx = o.x - c.x, dz = o.z - c.z; lo.set(dx * c.cs - dz * c.sn, o.y - c.y, dx * c.sn + dz * c.cs); ld.set(d.x * c.cs - d.z * c.sn, d.y, d.x * c.sn + d.z * c.cs); const h = rayBox(lo, ld, [-c.hx, -1, -c.hz], [c.hx, c.h, c.hz], bt); if (h && h.t < bt) { bt = h.t; best = c; } }
      else { const dx = o.x - c.x, dz = o.z - c.z, A = d.x * d.x + d.z * d.z, B = dx * d.x + dz * d.z, C = dx * dx + dz * dz - c.r * c.r, D = B * B - A * C; if (D < 0 || A < 1e-9) continue; const q = (-B - Math.sqrt(D)) / A; if (q < 0 || q > bt) continue; const y = o.y + d.y * q - c.y; if (y > -1 && y < c.h) { bt = q; best = c; } } } }
    return best ? { t: bt, c: best } : null;
  }
  inst(geo, mat, n, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.scene.add(m); return m; }
  put(m, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { const i = m.count++; E.set(rx, ry, rz); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.setScalar(s)); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; return i; }
  swap(a, i, b) { a.getMatrixAt(i, M); a.setMatrixAt(i, Z0); a.instanceMatrix.needsUpdate = true; if (b) { b.setMatrixAt(b.count++, M); b.instanceMatrix.needsUpdate = true; } }

  buildings() {
    const T = this.T, r = this.r, types = [[9, 5.6, 7.5, 3.4, 0], [8, 3.4, 7, 3, 1], [12, 6.4, 8.5, 3.8, 0], [13, 4.8, 9, 4.4, 2]];
    this.bt = types.map(([w, h, d, rh, t], i) => ({ w, h, d, rh, t, a: this.inst(houseGeo(w, h, d, rh, t, t !== 2), this.mBuild, 24), b: this.inst(ruin(w, h, d, t, 40 + i), this.mBuild, 24) }));
    const place = (k, x, z, ry, y0) => { const t = this.bt[k]; let y = 1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, T.h(x + a * t.w * .45, z + b * t.d * .45)); const i = this.put(t.a, x, y - .1, z, ry); this.add({ kind: 'house', tr: k === 3 ? 'Ahır' : 'Ev', x, y, z, hx: t.w / 2, hz: t.d / 2, h: t.h + t.rh * .5, ry, hp: k === 3 ? 2 : 3, los: true, mesh: t.a, i, ruin: t.b, size: t.w }); };
    // Köy (B): yol boyunca
    for (const [k, x, z, a] of [[0, -14, 34, 1.5], [2, -16, 86, 1.62], [1, 26, 34, -1.55], [0, 30, 84, -1.5], [1, 44, 48, 0], [0, 62, 86, 3.14], [2, 58, 42, .06], [1, -32, 56, .2], [0, -52, 94, 3.0], [1, -46, 46, .2], [2, 24, 108, -1.6], [1, -22, 112, 1.5], [0, 84, 46, -.1]]) place(k, x, z, a);
    for (const [k, x, z, a] of [[1, -18, -46, .1], [2, 32, -52, -1.5], [0, -26, -78, 1.5], [1, 30, -84, -1.6], [0, -48, -58, 0], [2, 54, -76, .2]]) place(k, x, z, a);
    for (const [k, x, z, a] of [[3, 238, 52, .1], [1, 268, 48, -.2], [3, 276, 6, 1.4], [0, 226, 6, .5]]) place(k, x, z, a); // çiftlik
    for (const [k, x, z, a] of [[1, -276, -66, .3], [3, -234, -70, 1.2], [0, -280, -26, -.4]]) place(k, x, z, a); // değirmen
    for (const [k, x, z, a] of [[3, -150, 196, .8], [1, 132, 212, -.7], [1, -118, -222, .5], [3, 118, -168, 1.1], [0, 34, 226, -1.5], [0, 26, -205, -1.5]]) place(k, x, z, a);
    // Yer işaretleri: kilise kulesi yerine nötr saat kulesi ve yel değirmeni
    const tw = join([wall(5.4, 17, 5.4, 0, 8.5, 0, 5), uvTile(box(6.2, .5, 6.2, 0, 17.2, 0), 5), uvTile(new THREE.ConeGeometry(4.1, 5.5, 4).rotateY(Math.PI / 4).translate(0, 20.2, 0), 3, 1 / 5), ...[0, 1, 2, 3].map(i => uvTile(new THREE.CylinderGeometry(1.25, 1.25, .2, 20).rotateX(Math.PI / 2).translate(0, 14.2, 2.75).rotateY(i * Math.PI / 2), 4)), ...[0, 1, 2, 3].map(i => uvTile(box(.12, .95, .1, 0, 14.6, 2.9).rotateY(i * Math.PI / 2), 7))]);
    const tm = this.inst(tw, this.mBuild, 1), tr2 = this.inst(ruin(5.4, 11, 5.4, 5, 91), this.mBuild, 1), ty = T.h(-12, 62); this.add({ kind: 'house', tr: 'Saat kulesi', x: -13, y: ty, z: 64, hx: 2.7, hz: 2.7, h: 20, ry: .1, hp: 6, los: true, mesh: tm, i: this.put(tm, -13, ty - .1, 64, .1), ruin: tr2, size: 8 });
    const mill = join([uvTile(new THREE.CylinderGeometry(2.5, 3.9, 11, 12).translate(0, 5.5, 0), 5), uvTile(new THREE.ConeGeometry(3, 2.8, 12).translate(0, 12.4, 0), 2), uvTile(box(1.2, 2.2, .3, 0, 1.1, 3.75), 2)]), mm = this.inst(mill, this.mBuild, 1), my = T.h(-258, -60);
    this.add({ kind: 'house', tr: 'Yel değirmeni', x: -258, y: my, z: -62, r: 3.7, h: 13, hp: 6, los: true, mesh: mm, i: this.put(mm, -258, my - .1, -62, .4), ruin: this.inst(ruin(6, 8, 6, 5, 92), this.mBuild, 1), size: 9, mill: true });
    this.sails = new THREE.Mesh(join([0, 1, 2, 3].flatMap(i => [uvTile(box(.16, 6.6, .16, 0, 3.3, 0).rotateZ(i * Math.PI / 2), 2), uvTile(box(1.15, 5.2, .05, .62, 3.9, 0).rotateZ(i * Math.PI / 2), 4)])), this.mBuild); this.sails.castShadow = true; const sp = new THREE.Group(); sp.position.set(-258 + Math.sin(.4) * 3.4, my + 11, -62 + Math.cos(.4) * 3.4); sp.rotation.y = .4; sp.add(this.sails); this.scene.add(sp); this.sailG = sp;
  }
  bridge() {
    const { x, z, w, half, y } = BRIDGE, a = [uvTile(box(w, .5, half * 2, 0, y - .25, 0), 5)]; for (const s of [-1, 1]) { a.push(uvTile(box(.38, .8, half * 2 + 3, s * (w / 2 + .1), y + .35, 0), 5)); for (let i = 0; i < 7; i++) a.push(uvTile(box(.6, 1.15, .6, s * (w / 2 + .1), y + .5, -half + i * half / 3), 5)); }
    for (const pz of [-half * .5, half * .02, half * .52]) a.push(uvTile(box(w + .6, 6, 2.2, 0, y - 3.4, pz), 5), uvTile(new THREE.CylinderGeometry(1.1, 1.1, 6, 8).translate(w / 2 + .3, y - 3.4, pz), 5), uvTile(new THREE.CylinderGeometry(1.1, 1.1, 6, 8).translate(-w / 2 - .3, y - 3.4, pz), 5));
    for (const s of [-1, 1]) a.push(uvTile(box(w + 1.4, 6, 4, 0, y - 3.1, s * (half - .5)), 5));
    const m = new THREE.Mesh(join(a), this.mBuild); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    for (const s of [-1, 1]) this.add({ kind: 'rail', x: x + s * (w / 2 + .1), y: y - .2, z, hx: .25, hz: half + 1.5, h: 1.1, ry: 0, rail: true });
  }
  fences() {
    const seg = join([0, 1].map(i => uvTile(box(.13, 1.25, .13, i * 2.9 - 1.45, .55, 0), 2)).concat([.38, .72, 1.04].map((h, i) => uvTile(box(2.98, .11, .05, 0, h, .06, 0, 0, (i - 1) * .012), 2)))), sw = join([uvTile(box(3, .95, .55, 0, .4, 0), 5), uvTile(box(3.04, .14, .7, 0, .92, 0), 5)]);
    const F = this.fence = this.inst(seg, this.mBuild, 460), W = this.sw = this.inst(sw, this.mBuild, 130), T = this.T;
    const line = (x0, z0, x1, z1, wallT) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 3), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), m = wallT ? W : F; if (roadDist(x, z) < 5.5 || this.near(x, z, .8).length || m.count >= m.instanceMatrix.count) continue; const y = T.h(x, z), e = 1.4, sl = Math.atan2(T.h(x + Math.cos(a) * e, z - Math.sin(a) * e) - T.h(x - Math.cos(a) * e, z + Math.sin(a) * e), 2 * e); E.set(0, a, sl, 'YZX'); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.setScalar(1)); const k = m.count++; m.setMatrixAt(k, M); this.add({ kind: wallT ? 'wall' : 'fence', x, y, z, hx: 1.5, hz: wallT ? .3 : .12, h: wallT ? 1 : 1.2, ry: a, hp: 1, brk: wallT ? 26 : 1, mesh: m, i: k }); } E.order = 'XYZ'; };
    for (const [cx, cz, hx, hz, a] of [[300, -120, 72, 48, .2], [180, 110, 64, 42, -.15], [-90, 150, 62, 44, .3], [90, -230, 68, 46, .1], [-330, 115, 62, 40, -.25]]) { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [cx + u * c - v * s, cz + u * s + v * c], k = [p(-hx, -hz), p(hx, -hz), p(hx, hz), p(-hx, hz)]; for (let i = 0; i < 4; i++) if (i !== (cx > 0 ? 3 : 1)) line(...k[i], ...k[(i + 1) % 4]); }
    for (const l of [[-28, 24, -28, 78], [-34, -34, 0, -34], [18, -34, 50, -36], [-62, -72, -62, -44], [-6, 104, -6, 128], [36, 26, 76, 26], [38, 62, 38, 100], [-62, 34, -34, 34], [212, -14, 212, 48], [214, 62, 288, 62], [-296, -14, -260, -12], [-216, -86, -262, -92]]) line(...l, true);
  }
  rocks() {
    const T = this.T, r = this.r, geo = s => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), n = .62 + .75 * fbm(v.x * 1.3 + s, v.y * 1.3 + v.z * 1.1 + s, 4); p.setXYZ(i, v.x * n * 1.15, v.y * n * .8, v.z * n); } g.computeVertexNormals(); const q = uvTile(g.clone(), 0); q.setAttribute('normal', g.attributes.normal); return q; };
    const n = 256, c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = fbm(x / 32, y / 32, 5, 8), m = sstep(.55, .75, fbm(x / 64, y / 64, 3, 4)), i = (y * n + x) * 4; d.data[i] = lerp(70 + a * 90, 74, m); d.data[i + 1] = lerp(68 + a * 86, 82, m); d.data[i + 2] = lerp(62 + a * 80, 46, m); d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
    this.mRock = new THREE.MeshStandardMaterial({ map: tex(c), roughness: .93, normalMap: normalTex(256, (x, y) => fbm(x * 8, y * 8, 5, 8) * 6, 1.4) });
    this.rk = [1, 7, 13].map(s => { const g = geo(s), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * .8 + p.getZ(i) * .4, p.getY(i) * .8 + p.getZ(i) * .5); return this.inst(g, this.mRock, 80); });
    for (let k = 0, t = 0; k < 190 && t < 4000; t++) { const x = (r() - .5) * 960, z = (r() - .5) * 960, h = T.h(x, z), w = Math.abs(z - riverZ(x)) < 40; if (roadDist(x, z) < 7 || fieldAt(x, z) || h < -.4 || (!w && noise(x / 45, z / 45) < .58) || BASES.some(b => Math.hypot(b.x - x, b.z - z) < 40) || ZONES.some(b => Math.hypot(b.x - x, b.z - z) < 20)) continue; const s = w ? .5 + r() * .8 : r() < .22 ? 2 + r() * 1.9 : .6 + r() * 1.1, m = this.rk[k % 3]; this.put(m, x, h + s * .12, z, r() * 6.28, s, r() * .4, r() * .4); if (s > 1.05) this.add({ kind: 'rock', x, y: h, z, r: s * .85, h: s * .85, los: s > 2.2 }); k++; }
  }
  trees() {
    const T = this.T, r = this.r, U = this.U; this.tb = bark(); const mT = new THREE.MeshStandardMaterial({ map: this.tb, roughness: 1 });
    const mk = k => { const m = new THREE.MeshStandardMaterial({ map: foliage(k), alphaTest: .42, side: THREE.DoubleSide, roughness: .95 }); const w = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.xz+=vec2(sin(uT*1.4+ph+position.y*.6),cos(uT*1.1+ph))*.012*position.y;transformed.y+=sin(uT*3.1+ph+position.x*2.)*.02;\n#endif'); }; m.onBeforeCompile = w; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .42 }); d.onBeforeCompile = w; m.userData.d = d; return m; };
    const mP = mk('pine'), mL = mk('leaf'), up = g => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), (p.getY(i) - 4.5) * .5 + 1.6, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
    const pine = near => { const a = [], n = near ? 9 : 3; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(4.6, 10.4); g.translate(0, 6.3, 0); g.rotateY(i * Math.PI / n); a.push(g); } if (near) for (let i = 0; i < 8; i++) { const y = 2.2 + i * 1.15, s = 4.7 * (1 - i / 9.4); const g = new THREE.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2 + .12); g.rotateY(i * 1.1); g.translate(0, y, 0); a.push(g); } return up(mergeGeometries(a)); };
    const leaf = near => { const a = [], q = rng(9), n = near ? 26 : 7; for (let i = 0; i < n; i++) { const s = near ? 2.6 + q() * 1.5 : 4.8, g = new THREE.PlaneGeometry(s, s), A = q() * 6.28, e = q() * 2 - 1, R = 2.05 * Math.cbrt(q()); g.rotateX(q() * 3); g.rotateY(q() * 6.28); g.translate(Math.cos(A) * R * Math.sqrt(1 - e * e), 5.6 + e * 2, Math.sin(A) * R * Math.sqrt(1 - e * e)); a.push(g); } return up(mergeGeometries(a)); };
    const trunk = (h, r0) => join([new THREE.CylinderGeometry(r0 * .3, r0, h, 7, 1).translate(0, h / 2, 0), new THREE.CylinderGeometry(r0 * .2, r0 * .45, 2.4, 5).rotateZ(.8).translate(-.9, h * .62, 0), new THREE.CylinderGeometry(r0 * .2, r0 * .45, 2.4, 5).rotateZ(-.8).rotateY(1).translate(.6, h * .7, -.6)]);
    this.tset = [[pine, mP, trunk(9.5, .26)], [leaf, mL, trunk(6, .3)]].map(([f, m, t]) => { const s = { near: this.inst(f(1), m, 1100), far: this.inst(f(0), m, 1700), trunk: this.inst(t, mT, 1700) }; s.near.customDepthMaterial = s.far.customDepthMaterial = m.userData.d; s.far.castShadow = false; return s; });
    this.tr = []; const ok = (x, z) => { const h = T.h(x, z); return h > 1 && roadDist(x, z) > 6.5 && !fieldAt(x, z) && !this.near(x, z, 3).length && !BASES.some(b => Math.hypot(b.x - x, b.z - z) < 34) && !ZONES.some(b => Math.hypot(b.x - x, b.z - z) < 24); };
    for (let t = 0; t < 16000 && this.tr.length < 1500; t++) { const x = (r() - .5) * 1010, z = (r() - .5) * 1010, d = fbm(x / 95 + 3, z / 95 + 8, 3), e = Math.max(Math.abs(x), Math.abs(z)) > 440; if (r() > (e ? .8 : sstep(.5, .6, d)) + .012 || !ok(x, z)) continue; const y = T.h(x, z), k = noise(x / 80 + 50, z / 80) > .46 ? 0 : 1, s = .72 + r() * .6, o = { x, y: y - .15, z, k, s, ry: r() * 6.28, fall: 0, dir: 0 }; o.c = this.add({ kind: 'tree', x, y, z, r: .32 * s, h: 9 * s, hp: 1, brk: k ? 34 : 24, tree: o }); this.tr.push(o); }
    this.tkey = '';
  }
  treeLod(cam, R, force) { // kameraya göre yakın/uzak ağaç listelerini kur
    const key = `${Math.round(cam.x / 12)},${Math.round(cam.z / 12)},${R}`; if (key === this.tkey && !force) return; this.tkey = key; for (const s of this.tset) s.near.count = s.far.count = s.trunk.count = 0;
    for (const t of this.tr) { const s = this.tset[t.k], d = Math.hypot(t.x - cam.x, t.z - cam.z); if (t.gone) continue; Q.setFromAxisAngle(P.set(0, 1, 0), t.ry); if (t.fall) { const q = new THREE.Quaternion().setFromAxisAngle(P.set(Math.cos(t.dir), 0, -Math.sin(t.dir)), t.fall); Q.premultiply(q); } M.compose(P.set(t.x, t.y, t.z), Q, S.setScalar(t.s)); const m = d < R ? s.near : s.far; if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, M); if (d < R * 2.2) s.trunk.setMatrixAt(s.trunk.count++, M); }
    for (const s of this.tset) { s.near.instanceMatrix.needsUpdate = s.far.instanceMatrix.needsUpdate = s.trunk.instanceMatrix.needsUpdate = true; }
  }
  misc() { // saman balyaları, kum torbaları, sandıklar, telgraf direkleri
    const T = this.T, r = this.r, c = canvas(128), g = c.getContext('2d'); g.fillStyle = '#a58b4c'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 1500; i++) { g.strokeStyle = `hsl(${40 + r() * 10},${34 + r() * 18}%,${26 + r() * 34}%)`; g.beginPath(); const x = r() * 128, y = r() * 128; g.moveTo(x, y); g.lineTo(x + r() * 16 - 8, y + r() * 6 - 3); g.stroke(); }
    const mH = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 1 }), B = this.inst(new THREE.CylinderGeometry(.8, .8, 1.3, 16).rotateZ(Math.PI / 2), mH, 70), mS = new THREE.MeshStandardMaterial({ color: 0x8b7d5e, roughness: 1 }), bag = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - (j % 2); i++) { const q = new THREE.SphereGeometry(.34, 8, 6); q.scale(1.05, .5, .72); q.translate((i - 2.5 + (j % 2) * .5) * .62, .16 + j * .27, (i % 2) * .04); bag.push(q); } const G = this.inst(join(bag), mS, 60);
    for (let k = 0, t = 0; k < 60 && t < 2000; t++) { const x = (r() - .5) * 800, z = (r() - .5) * 560; if (!fieldAt(x, z) || this.near(x, z, 5).length) continue; const y = T.h(x, z), a = r() * 6; this.add({ kind: 'hay', x, y, z, r: .85, h: 1.5, brk: 4, hp: 1, mesh: B, i: this.put(B, x, y + .7, z, a) }); k++; }
    for (const b of [...ZONES.map(z => [z.x, z.z, 21, 8]), [0, -378, 26, 7], [0, 378, 26, 7]]) for (let i = 0; i < b[3]; i++) { const a = i / b[3] * 6.28 + .3, x = b[0] + Math.cos(a) * b[2], z = b[1] + Math.sin(a) * b[2]; if (roadDist(x, z) < 6 || T.h(x, z) < .8 || this.near(x, z, 2.5).length) continue; const y = T.h(x, z), ry = Math.PI / 2 - a; this.add({ kind: 'bags', x, y, z, hx: 1.9, hz: .4, h: 1, ry, brk: 18, hp: 1, mesh: G, i: this.put(G, x, y, z, ry) }); }
    const pole = join([uvTile(new THREE.CylinderGeometry(.1, .15, 8, 7).translate(0, 4, 0), 2), uvTile(box(1.9, .13, .13, 0, 7.3, 0), 2), ...[-.8, -.3, .3, .8].map(x => uvTile(new THREE.CylinderGeometry(.05, .05, .2, 6).translate(x, 7.46, 0), 4))]), PL = this.inst(pole, this.mBuild, 60), rd = ROADS[0];
    for (let i = 1; i < rd.length; i++) { const [ax, az] = rd[i - 1], [bx, bz] = rd[i], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 34), a = Math.atan2(bx - ax, bz - az); for (let k = 0; k < n; k++) { const t = k / n, x = lerp(ax, bx, t) + Math.cos(a) * 7.5, z = lerp(az, bz, t) - Math.sin(a) * 7.5; if (Math.abs(z - BRIDGE.z) < 26 || this.near(x, z, 1.5).length) continue; const y = T.h(x, z); this.add({ kind: 'pole', x, y, z, r: .17, h: 8, brk: 6, hp: 1, mesh: PL, i: this.put(PL, x, y - .1, z, a) }); } }
  }
  grass() { // kamera etrafında sarmalanan çim; yükseklik haritası köşe gölgelendiricide okunur
    const n = 128, c = canvas(n), g = c.getContext('2d'), r = rng(21); for (let i = 0; i < 46; i++) { const x = 14 + r() * 100, b = (r() - .5) * 34, h = 60 + r() * 62; const gr = g.createLinearGradient(0, n, 0, n - h); gr.addColorStop(0, '#2c331a'); gr.addColorStop(1, `hsl(${56 + r() * 26},${28 + r() * 16}%,${32 + r() * 16}%)`); g.strokeStyle = gr; g.lineWidth = 2 + r() * 2.4; g.beginPath(); g.moveTo(x, n); g.quadraticCurveTo(x + b * .2, n - h * .6, x + b, n - h); g.stroke(); }
    const a = []; for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(.95, .62); p.translate(0, .29, 0); p.rotateY(i * Math.PI / 3); a.push(p); } const base = mergeGeometries(a), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; for (const k in base.attributes) geo.setAttribute(k, base.attributes[k]);
    const N = 32000, o = new Float32Array(N * 4); for (let i = 0; i < N; i++) { o[i * 4] = Math.random(); o[i * 4 + 1] = Math.random(); o[i * 4 + 2] = Math.random(); o[i * 4 + 3] = Math.random() * 6.28; } geo.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); geo.instanceCount = 0;
    const ht = new THREE.DataTexture(this.T.H, WORLD.grid, WORLD.grid, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: tex(c, { repeat: false }), alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }); this.gu = { uC: { value: new THREE.Vector2() }, uR: { value: 90 }, tH: { value: ht }, tSp: { value: this.T.splat }, uT: this.U.time };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.gu); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 off;uniform vec2 uC;uniform float uR,uT;uniform sampler2D tH,tSp;varying float vTone;float H(vec2 p){vec2 u=(p+512.)/2.;ivec2 i=ivec2(floor(u));vec2 f=fract(u);float a=texelFetch(tH,i,0).r,b=texelFetch(tH,i+ivec2(1,0),0).r,c=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,1),0).r;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', `vec2 w=(fract(off.xy-uC/(2.*uR))-.5)*2.*uR+uC;vec4 sp=texture2D(tSp,w/1024.+.5);float dd=length(w-uC)/uR;float sc=(.55+off.z*.95)*(1.-smoothstep(.7,1.,dd));if(sp.r>.3||sp.b>.35||max(abs(w.x),abs(w.y))>505.)sc=0.;if(sp.g>.5)sc*=.6;
      float cs=cos(off.w),sn=sin(off.w);vec3 transformed=vec3(position.x*cs-position.z*sn,position.y,position.x*sn+position.z*cs)*sc;transformed.xz+=vec2(sin(uT*1.7+w.x*.2+w.y*.13),cos(uT*1.3+w.y*.2))*.13*position.y*sc;transformed+=vec3(w.x,H(w),w.y);vTone=sp.a+sp.g*.35;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTone;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3(.66,.78,.55),vec3(1.25,1.08,.72),vTone);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    this.gm = new THREE.Mesh(geo, m); this.gm.frustumCulled = false; this.gm.receiveShadow = true; this.scene.add(this.gm);
  }
  // ---- Yıkım ----
  hurt(c, dmg, dir, fx) {
    if (!c.alive || c.hp === undefined) return; this.onHurt?.(c, dmg, dir); c.hp -= dmg; const s = { x: c.x, y: c.y, z: c.z };
    if (c.hp > 0) { if (c.kind === 'house') fx?.dust(V(c.x, c.y + c.h * .5, c.z), 8, 3); return; }
    if (c.kind === 'tree') { c.alive = false; c.tree.dir = Math.atan2(dir.x, dir.z); this.falling.push(c.tree); fx?.debris(V(c.x, c.y + 1, c.z), 6, 'wood'); return 'tree'; }
    if (c.kind === 'house') { this.swap(c.mesh, c.i, c.ruin); c.hp = undefined; c.h = 1.5; c.los = false; if (c.mill) this.sailG.visible = false; for (let i = 0; i < 5; i++) fx?.dust(V(c.x + (Math.random() - .5) * c.size, c.y + 1 + i, c.z + (Math.random() - .5) * c.size), 9, c.size * .7); fx?.debris(V(c.x, c.y + 3, c.z), 26, 'stone'); fx?.smolder(V(c.x, c.y + 1, c.z), 26); return 'house'; }
    c.alive = false; this.swap(c.mesh, c.i); fx?.debris(V(c.x, c.y + .5, c.z), c.kind === 'wall' || c.kind === 'bags' ? 9 : 6, c.kind === 'wall' ? 'stone' : c.kind === 'bags' || c.kind === 'hay' ? 'dirt' : 'wood'); fx?.dust(V(c.x, c.y + .5, c.z), 3, 1.5); return c.kind;
  }
  blast(p, R, dmg, fx) { for (const c of this.near(p.x, p.z, R).slice()) if (c.hp !== undefined && Math.abs(c.y - p.y) < R + 4) this.hurt(c, dmg, { x: c.x - p.x, z: c.z - p.z }, fx); }
  update(dt, cam, R) {
    if (this.sailG.visible) this.sails.rotation.z += dt * .45; let f = 0; for (const t of this.falling) { if (t.fall < 1.5) { t.v = (t.v || .15) + dt * (1.1 + t.fall * 2.4); t.fall = Math.min(1.5, t.fall + t.v * dt); f = 1; } } if (f) this.treeLod(cam, R, true); else { this.falling.length = 0; this.treeLod(cam, R); }
    this.gu.uC.value.set(cam.x, cam.z);
  }
}
