import * as THREE from 'three';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const DEG = Math.PI / 180;
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
// Değer gürültüsü; p verilirse p periyodunda kusursuz döşenir
export function noise(x, y, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const m = p ? a => ((a % p) + p) % p : a => a;
  const a = h2(m(xi), m(yi)), b = h2(m(xi + 1), m(yi)), c = h2(m(xi), m(yi + 1)), d = h2(m(xi + 1), m(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 4, p = 0) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, p); n += a; x *= 2; y *= 2; p *= 2; a *= .5; } return s / n; }
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
// Yükseklik fonksiyonundan normal haritası
export function normalTex(n, f, k = 2) {
  const c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = f(x / n, y / n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * k, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    d.data[i] = 127 - dx * l * 127; d.data[i + 1] = 127 + dy * l * 127; d.data[i + 2] = 127 + l * 127; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); return tex(c, { srgb: false });
}
export class Bus { constructor() { this.m = {}; } on(e, f) { (this.m[e] ||= []).push(f); } emit(e, ...a) { for (const f of this.m[e] || []) f(...a); } clear() { this.m = {}; } }
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
// Işın - kutu kesişimi (yerel uzay). Dönen: {t, axis, sign} ya da null
export function rayBox(o, d, min, max, far = 1e9) {
  let t0 = 0, t1 = far, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const oi = o.getComponent(i), di = d.getComponent(i), a = min[i], b = max[i];
    if (Math.abs(di) < 1e-9) { if (oi < a || oi > b) return null; continue; }
    let n = (a - oi) / di, f = (b - oi) / di, s = -1; if (n > f) { const q = n; n = f; f = q; s = 1; }
    if (n > t0) { t0 = n; ax = i; sg = s; } if (f < t1) t1 = f; if (t0 > t1) return null;
  }
  return { t: t0, axis: ax, sign: sg, out: t1 };
}
