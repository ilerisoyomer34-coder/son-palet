import * as THREE from 'three';
import { TANKS, PHYS, SURFACE, MODES, WORLD } from './config.js';
import { clamp, lerp, approach, wrap, DEG, rayBox, rand } from './util.js';
import { buildTank, animateTracks, burnTank, disposeTank } from './tankmodel.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), F = V(), Tq = V(), f = V(), l = V(), n = V(), wp = V(), wv = V(), r = V(), q1 = new THREE.Quaternion(), iq = new THREE.Quaternion();
export const MOD_TR = { engine: 'Motor', trans: 'Şanzıman', trackL: 'Sol palet', trackR: 'Sağ palet', ring: 'Kule mekanizması', breech: 'Top kaması', optics: 'Optik', ammo: 'Mühimmat', fuel: 'Yakıt', cool: 'Radyatör' };
export const CREW_TR = { driver: 'Sürücü', gunner: 'Nişancı', commander: 'Komutan', loader: 'Doldurucu', radio: 'Telsizci', loader2: '2. doldurucu' };
export const stateOf = h => h <= 0 ? 'dead' : h < .4 ? 'heavy' : h < .8 ? 'light' : 'ok';

// Kurgusal, sadeleştirilmiş iç yerleşim: kutular {part, c:[x,y,z], h:[hx,hy,hz]}
export function layout(id) {
  const T = TANKS[id], t = T.spec, L = t.L, w = t.W / 2 - t.tw - .05, H = t.hull, rz = { t34: .42, sherman: .32, tiger: .05, kv2: .35, t90: .32, abrams: .2 }[t.style] ?? .25, front = t.sprocket === 'front', B = -L / 2, m = {}, c = {}, y = .45 + (H - .45) / 2;
  m.engine = ['hull', [0, y, B + 1.45], [w * .62, .34, .62]]; m.trans = ['hull', front ? [0, .85, L / 2 - .75] : [0, .85, B + .55], [w * .7, .24, .3]]; m.cool = ['hull', [0, H - .22, B + .9], [w * .7, .1, .4]];
  m.fuel = ['hull', T.era === 'modern' ? [-w * .7, .95, L / 2 - 1.7] : [w * .78, y, B + 1.75], [w * .22, .28, .5]]; m.ring = ['hull', [0, H - .08, rz], [w * .85, .06, w * .85]];
  m.breech = ['turret', [0, .36, .55], [.16, .17, .55]]; m.optics = ['turret', [-.42, t.style === 'kv2' ? 1.2 : .62, .75], [.13, .12, .16]];
  m.ammo = t.style === 'abrams' || t.style === 'leopard' || t.style === 'altay' ? ['turret', [t.style === 'abrams' ? 0 : .7, .42, -1.9], [t.style === 'abrams' ? 1 : .5, .26, .5]] : t.style === 't90' ? ['hull', [0, .68, rz], [.72, .17, .72]] : t.style === 'kv2' ? ['turret', [0, .5, -1.35], [.8, .3, .25]] : t.style === 'tiger' ? ['hull', [w * .8, 1.15, .4], [.2, .3, 1.0]] : ['hull', [-w * .72, 1.05, .1], [.24, .3, .8]];
  if (t.style === 'tiger') m.ammo2 = ['hull', [-w * .8, 1.15, .4], [.2, .3, 1.0]];
  const p = .2, ch = .38; c.driver = ['hull', [t.style === 't90' ? 0 : t.style === 'abrams' ? 0 : A(t, .5), 1.0, L / 2 - 1.5], [p, ch, p]]; if (T.crew >= 5) c.radio = ['hull', [-.5, 1.0, L / 2 - 1.55], [p, ch, p]];
  c.gunner = ['turret', [T.era === 'modern' ? -.55 : .5, .18, .35], [p, ch, p]]; c.commander = ['turret', [t.style === 't90' ? -.5 + 1 : T.era === 'modern' ? -.55 : .45, .32, -.45], [p, ch, p]]; if (T.crew >= 4) c.loader = ['turret', [T.era === 'modern' ? .55 : -.5, .2, -.15], [p, ch, p]]; if (T.crew >= 6) c.loader2 = ['turret', [-.5, .25, -.85], [p, ch, p]];
  return { mod: m, crew: c };
}
const A = (t, x) => t.style === 'leopard' || t.style === 'altay' ? -x : x;

export class Tank {
  constructor(id, game, { team, name, bot = false, camo = 'factory' }) {
    const T = this.T = TANKS[id], t = this.t = T.spec; Object.assign(this, { id, game, team, name, bot, camo }); this.m = buildTank(id, camo, !bot || game.q?.hdAll); game.scene.add(this.m.root); this.lay = layout(id);
    this.pos = V(); this.q = new THREE.Quaternion(); this.vel = V(); this.av = V(); this.com = Math.min(.95, t.hull * .52); this.ppos = V(); this.pq = new THREE.Quaternion(); this.rpos = V(); this.rq = new THREE.Quaternion();
    this.throttle = 0; this.steer = 0; this.brake = false; this.engineOn = true; this.comp = new Float32Array(t.n * 2); this.lastPen = new Float32Array(t.n * 2); this.dist = [0, 0]; this.tv = [0, 0]; this.gear = 1; this.rpm = .15; this.shift = 0; this.yaw = 0; this.pitch = 0; this.yr = 0; this.pr = 0; this.aim = V().set(0, 0, 1e3); this.recoil = 0;
    this.mass = T.mass * 1000; const L = t.L, W = t.W, H = t.hull + .5; this.I = [this.mass * (L * L + H * H) / 12, this.mass * (L * L + W * W) / 12 * .9, this.mass * (W * W + H * H) / 12 * 1.25]; this.wx = W / 2 - t.tw / 2; this.wz = this.m.wz;
    this.hp = {}; for (const k in this.lay.mod) this.hp[k] = 1; this.hp.trackL = this.hp.trackR = 1; delete this.hp.ammo2; this.crew = {}; for (const k in this.lay.crew) this.crew[k] = 1; this.alive = true; this.fire = 0; this.heat = 0; this.repairing = 0; this.ext = 2; this.ammo = T.shells.map(s => s.n); this.shell = 0; this.loaded = 0; this.reload = 0; this.smokeN = 2; this.stats = { kills: 0, hits: 0, shots: 0, pens: 0, caps: 0, assists: 0, dmg: 0 }; this.hitBy = new Map(); this.spotted = 0; this.surf = 'grass'; this.speed = 0; this.contacts = 0; this.lightsOn = false;
    this.Rb = Math.hypot(W, L) / 2; this.hullBox = [[-W / 2, .3, -L / 2], [W / 2, t.hull, L / 2]]; this.turBox = this.turretBox(); this.marks = null;
  }
  turretBox() { if (this.t.tur) { const t = this.t.tur; return [[t[0] * .94, 0, t[2] * .95], [t[3] * .94, Math.min(t[4], this.t.style === 'kv2' ? 1.45 : .88), Math.min(t[5], 2.3)]]; } const b = new THREE.Box3(), g = this.m.turret; for (const c of g.children) if (c.isMesh && c.material === this.m.paint) { c.geometry.computeBoundingBox(); b.union(c.geometry.boundingBox); } const top = { kv2: 1.52, t34: .76, sherman: .8, tiger: .84, t90: .64 }[this.t.style] ?? .82; return [[b.min.x * .92, 0, b.min.z * .95], [b.max.x * .92, top, Math.min(b.max.z, 1.95)]]; }
  place(x, z, yaw) { const T = this.game.terrain; this.pos.set(x, T.h(x, z) + this.com + .1, z); this.q.setFromAxisAngle(UP, yaw); const N = T.normal(x, z, V()); this.q.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, N)); this.ppos.copy(this.pos); this.pq.copy(this.q); this.vel.set(0, 0, 0); this.av.set(0, 0, 0); this.aim.copy(this.pos).add(t1.set(0, 0, 400).applyQuaternion(this.q)); }
  fwd(o = V()) { return o.set(0, 0, 1).applyQuaternion(this.q); }
  // ---- Paletli araç fiziği: her yol tekeri bir yay-amortisör, her palet bağımsız çekiş ----
  physics(dt) {
    const { T, t, m: M } = this, g = this.game, S = g.terrain, mode = g.mode, N = t.n * 2, mass = this.mass, arc = mode.drive; this.ppos.copy(this.pos); this.pq.copy(this.q);
    const thr = this.alive && this.crew.driver > 0 && this.engineOn && this.hp.engine > 0 && this.hp.trans > 0 && !this.repairing ? this.throttle : 0, st = this.alive && this.crew.driver > 0 && this.engineOn && this.hp.engine > 0 && this.hp.trans > 0 && !this.repairing ? this.steer : 0;
    const eng = lerp(.35, 1, this.hp.engine) * (this.heat > 1 ? .5 : 1) * (this.hp.cool <= 0 ? .85 : 1), hs = dt / PHYS.sub;
    for (let s = 0; s < PHYS.sub; s++) {
      F.set(0, -PHYS.g * mass, 0); Tq.set(0, 0, 0); this.fwd(f); l.set(1, 0, 0).applyQuaternion(this.q); const u = t3.set(0, 1, 0).applyQuaternion(this.q), vf = this.vel.dot(f), yawR = this.av.dot(u); this.speed = vf; const kmh = Math.abs(vf) * 3.6, rev = vf < -.3 || (thr < 0 && vf < .5), vm = (rev ? T.vrev * (mode.drive > 1 ? 1.25 : 1) : T.vmax) / 3.6;
      // Güç: P/v ile sınırlı, düşük hızda azami çekişle; vites geçişinde kısa kesinti
      const P = T.hp * 745.7 * .74 * eng * arc, braking = this.brake || (thr && Math.sign(thr) !== Math.sign(vf) && Math.abs(vf) > .8); let drive = 0; if (thr && !braking) drive = Math.min(P / Math.max(Math.abs(vf), .9), mass * 7.6) * thr * (this.shift > 0 ? .15 : 1) * clamp((vm - Math.abs(vf)) / (vm * .06), 0, 1);
      const slow = clamp(1.15 - Math.abs(vf) / (T.vmax / 3.6) * .62, .4, 1), pivot = !T.neutral && Math.abs(vf) < .6 && !thr, wt = -st * T.yaw * DEG * slow * (mode.drive > 1 ? 1.15 : 1) * (thr < 0 || (rev && !thr && vf < -1) ? -1 : 1) * (pivot ? .7 : 1); let diff = st ? clamp((wt - yawR) * mass * 9, -mass * 7, mass * 7) * (.5 + .5 * eng) : 0;
      const sideF = [drive / 2 - diff, drive / 2 + diff], brk = [this.hp.trackL <= 0, this.hp.trackR <= 0]; if (pivot && st) { sideF[st > 0 ? 1 : 0] *= .15; sideF[st > 0 ? 0 : 1] *= 1.5; } let cnt = 0, mu = 0, surf = 'grass';
      const k = PHYS.g * mass / (N * PHYS.droop), c = 2 * PHYS.damp * Math.sqrt(k * mass / N); let slip = 0;
      for (let i = 0; i < N; i++) {
        const sd = i < t.n ? 0 : 1; r.set(sd ? -this.wx : this.wx, -this.com, this.wz[i % t.n]).applyQuaternion(this.q); wp.copy(this.pos).add(r); const h = S.ground(wp.x, wp.z, wp.y + .6), pen = h - (wp.y - PHYS.droop); if (pen <= 0) { this.comp[i] = lerp(this.comp[i], -PHYS.droop * .8, .2); continue; }
        S.normal(wp.x, wp.z, n, wp.y + .6); wv.copy(this.av).cross(r).add(this.vel); const vn = -wv.dot(n); let Fn = k * pen + c * vn; if (pen > PHYS.travel) Fn += (pen - PHYS.travel) * k * 7 + c * 1.5 * Math.max(0, vn); if (Fn < 0) Fn = 0; Fn = Math.min(Fn, mass * 14); cnt++;
        const sf = SURFACE[i % 3 ? this.surf : (this.surf = S.surface(wp.x, wp.z, wp.y + .6))], ft = t1.copy(f).addScaledVector(n, -f.dot(n)).normalize(), lt = t2.copy(l).addScaledVector(n, -l.dot(n)).normalize(), vl = wv.dot(ft), vs = wv.dot(lt), mW = 1 - .22 * g.U.wet.value, cap = sf.mu * mW * Fn * 1.12;
        let fx = sideF[sd] * 2 / N; if (brk[sd]) fx = -clamp(vl * mass / N * 5, -cap * .5, cap * .5); else { const hold = braking || (!thr && !st), roll = sf.roll * (hold ? 1.6 : 1) * Fn; fx -= clamp(vl * mass / N * 3, -1, 1) * roll * (Math.abs(vl) > .1 ? 1 : Math.abs(vl) * 10); if (braking) fx -= clamp(vl * mass / N * 9, -cap, cap); else if (hold) fx -= clamp(vl * mass / N * (Math.abs(vl) < 1.2 ? 12 : .32), -cap * .8, cap * .8); else if (!thr && st) fx -= vl * mass / N * .12; }
        if (sf === SURFACE.water) fx -= vl * Math.abs(vl) * mass / N * .025; const fy = -clamp(vs * mass / N * 9, -cap * (st ? .4 : .72), cap * (st ? .4 : .72)), mag = Math.hypot(fx, fy); let sc = 1; if (mag > cap) { sc = cap / mag; slip += 1 - sc; } mu += sf.mu;
        const fr = wv.copy(n).multiplyScalar(Fn).addScaledVector(ft, fx * sc).addScaledVector(lt, fy * sc); F.add(fr); Tq.add(r.cross(fr)); this.lastPen[i] = pen; this.comp[i] = clamp(pen - PHYS.droop, -PHYS.droop, .17);
      }
      this.contacts = cnt; this.slip = slip / Math.max(cnt, 1); this.vel.addScaledVector(F, hs / mass); iq.copy(this.q).invert(); Tq.applyQuaternion(iq); t1.copy(this.av).applyQuaternion(iq); t1.x += Tq.x / this.I[0] * hs; t1.y += Tq.y / this.I[1] * hs; t1.z += Tq.z / this.I[2] * hs; t1.multiplyScalar(1 - hs * (cnt ? .5 : .1)); this.av.copy(t1).applyQuaternion(this.q); if (this.av.lengthSq() > 16) this.av.setLength(4);
      this.pos.addScaledVector(this.vel, hs); const w = this.av.length(); if (w > 1e-6) { q1.setFromAxisAngle(t1.copy(this.av).divideScalar(w), w * hs); this.q.premultiply(q1).normalize(); }
      // Gövde alt çarpması: kaçak düşüşlere karşı
      const gy = S.ground(this.pos.x, this.pos.z, this.pos.y) + this.com * .35; if (this.pos.y < gy) { this.pos.y = gy; if (this.vel.y < 0) this.vel.y *= -.1; }
      if (u.y < .25) { t1.copy(u).cross(UP); this.av.addScaledVector(t1, hs * 5); }
    }
    const lim = WORLD.limit; for (const a of ['x', 'z']) if (Math.abs(this.pos[a]) > lim) { this.pos[a] = Math.sign(this.pos[a]) * lim; this.vel[a] *= -.1; }
    // Vites ve devir
    const v = Math.abs(this.speed) * 3.6, G = T.gears, top = i => T.vmax * Math.pow(i / G, 1.25), idle = .16; if (this.shift > 0) this.shift -= dt; let gr = this.gear; if (this.speed < -.4) gr = -1; else if (gr < 1) gr = 1; else if (this.shift <= 0) { if (gr < G && v > top(gr) * .93) gr++; else if (gr > 1 && v < top(gr - 1) * .7) gr--; } if (gr !== this.gear) { if (gr > 0 && this.gear > 0) { this.shift = T.era === 'modern' ? .12 : .32; g.audio?.shift(this); } this.gear = gr; }
    const lo = gr > 1 ? top(gr - 1) * .6 : 0, hi = gr < 0 ? T.vrev * 1.25 : top(gr), rt = !this.engineOn || this.hp.engine <= 0 || !this.alive ? 0 : clamp(idle + (v - lo) / (hi - lo) * .72 + Math.abs(thr) * .16 + Math.abs(st) * .22, idle, 1); this.rpm = approach(this.rpm, rt, dt * (rt > this.rpm ? 1.5 : .9));
    this.heat = clamp(this.heat + dt * (this.hp.cool <= 0 ? .03 * this.rpm : -.05), 0, 1.3); const yv = this.av.dot(t1.set(0, 1, 0).applyQuaternion(this.q)); for (let s = 0; s < 2; s++) { this.tv[s] = this.speed - yv * this.wx * (s ? -1 : 1) * 1 + this.slip * Math.sign(thr || 0) * 3; this.dist[s] += this.tv[s] * dt; }
  }
  // Ağdan gelen tank: süspansiyonu araziye oturt, geri tepmeyi sönümle
  settle(dt) { const N = this.t.n * 2, S = this.game.terrain; let c = 0; for (let i = 0; i < N; i++) { const sd = i < this.t.n ? 0 : 1; r.set(sd ? -this.wx : this.wx, -this.com, this.wz[i % this.t.n]).applyQuaternion(this.q).add(this.pos); const p = S.ground(r.x, r.z, r.y + .6) - (r.y - PHYS.droop); if (p > 0) c++; this.comp[i] = clamp(p - PHYS.droop, -PHYS.droop, .17); } this.contacts = c; this.surf = S.surface(this.pos.x, this.pos.z, this.pos.y); this.recoil = Math.max(0, this.recoil - dt * (this.recoil > .5 ? 7 : 1.4)); }
  collide(props, tanks, dt, fx) { // sabit nesneler ve diğer tanklar (yatay düzlemde)
    const { t } = this, hx = t.W / 2, hz = t.L / 2, list = this._n ||= []; props.near(this.pos.x, this.pos.z, this.Rb, list); this.fwd(f); const yl = Math.hypot(f.x, f.z) || 1, cs = f.z / yl, sn = f.x / yl;
    for (const c of list) {
      if (c.y + c.h < this.pos.y - this.com + .25) continue; if (c.rail && this.pos.y - this.com < c.y - .9) continue; let nx, nz, d, px, pz; const dx = c.x - this.pos.x, dz = c.z - this.pos.z;
      if (c.r !== undefined && !c.hx) { const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, qx = clamp(lx, -hx, hx), qz = clamp(lz, -hz, hz); let ex = lx - qx, ez = lz - qz, D = Math.hypot(ex, ez); if (D > c.r) continue; if (D < 1e-4) { const ax = hx - Math.abs(lx), az = hz - Math.abs(lz); if (ax < az) { ex = Math.sign(lx); ez = 0; d = ax + c.r; } else { ex = 0; ez = Math.sign(lz); d = az + c.r; } } else { ex /= D; ez /= D; d = c.r - D; } nx = -(ex * cs + ez * sn); nz = -(-ex * sn + ez * cs); px = qx * cs + qz * sn; pz = -qx * sn + qz * cs; }
      else { const h = sat(this.pos.x, this.pos.z, hx, hz, cs, sn, c.x, c.z, c.hx, c.hz, c.cs, c.sn); if (!h) continue; [nx, nz, d, px, pz] = h; }
      const vn = this.vel.x * nx + this.vel.z * nz; if (c.brk) { const e = -vn * T_(this); if (e > c.brk * .55 || (c.brk < 8 && vn < -.3)) { const kind = props.hurt(c, 99, this.vel, fx); this.vel.multiplyScalar(1 - clamp(c.brk / T_(this) * .16, 0, .35)); this.game.audio?.crash(this.pos, kind); continue; } }
      this.pos.x += nx * d; this.pos.z += nz * d; if (vn < 0) { if (vn < -3) { this.game.audio?.thud(this.pos, -vn); this.shake = Math.min(1, -vn / 9); } this.vel.x -= nx * vn * 1.08; this.vel.z -= nz * vn * 1.08; this.av.y += (pz * nx - px * nz) * -vn * .035; }
    }
    for (const o of tanks) { if (o === this || o.gone || o.idx < this.idx) continue; const R = this.Rb + o.Rb; if ((o.pos.x - this.pos.x) ** 2 + (o.pos.z - this.pos.z) ** 2 > R * R || Math.abs(o.pos.y - this.pos.y) > 3) continue; o.fwd(l); const ol = Math.hypot(l.x, l.z) || 1, h = sat(this.pos.x, this.pos.z, hx, hz, cs, sn, o.pos.x, o.pos.z, o.t.W / 2, o.t.L / 2, l.z / ol, l.x / ol); if (!h) continue; const [nx, nz, d] = h, a = o.mass / (o.mass + this.mass); this.pos.x += nx * d * a; this.pos.z += nz * d * a; o.pos.x -= nx * d * (1 - a); o.pos.z -= nz * d * (1 - a); const vn = (this.vel.x - o.vel.x) * nx + (this.vel.z - o.vel.z) * nz; if (vn < 0) { const j = vn * 1.15; this.vel.x -= nx * j * a; this.vel.z -= nz * j * a; o.vel.x += nx * j * (1 - a); o.vel.z += nz * j * (1 - a); if (vn < -2) this.game.audio?.thud(this.pos, -vn); } }
  }
  // ---- Kule ve top: hedefe ani dönmez, hız ve ivme sınırlı ----
  turret(dt) {
    const { T, m } = this; if (this.alive && this.crew.gunner > 0) {
      iq.copy(this.q).invert(); t1.copy(this.aim).sub(this.gunPivot(t2)).applyQuaternion(iq); const ty = Math.atan2(t1.x, t1.z), tp = Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), k = this.hp.ring <= 0 ? .08 : lerp(.4, 1, this.hp.ring), boost = this.game.mode.drive > 1 ? 1.35 : 1, vm = T.turret * DEG * k * boost, dy = wrap(ty - this.yaw), want = clamp(dy * 7, -vm, vm); this.yr = approach(this.yr, want, vm * dt * 4.5); this.yaw = wrap(this.yaw + this.yr * dt);
      const gm = T.gunRate * DEG * (this.hp.breech <= 0 ? .1 : 1) * boost, dp = clamp(tp, T.elev[0] * DEG, T.elev[1] * DEG) - this.pitch; this.pr = approach(this.pr, clamp(dp * 9, -gm, gm), gm * dt * 6); this.pitch = clamp(this.pitch + this.pr * dt, T.elev[0] * DEG, T.elev[1] * DEG);
    } else this.yr = 0; this.recoil = Math.max(0, this.recoil - dt * (this.recoil > .5 ? 7 : 1.4));
    if (this.reload > 0 && this.alive) { const L = Object.entries(this.crew).filter(([k]) => k.startsWith('loader')).some(([, v]) => v > 0) || T.crew === 3; this.reload -= dt * (L ? 1 : .55); if (this.reload <= 0) { this.reload = 0; this.loaded = this.shell; this.game.onReload?.(this); } }
  }
  reloadTime() { return this.T.reload * this.game.mode.reload; }
  gunPivot(o) { o.set(...this.t.trun).applyAxisAngle(UP, this.yaw); o.x += this.t.ring[0]; o.y += this.t.ring[1] - this.com; o.z += this.t.ring[2]; return o.applyQuaternion(this.q).add(this.pos); }
  gunDir(o) { return o.set(0, Math.sin(this.pitch), Math.cos(this.pitch)).applyAxisAngle(UP, this.yaw).applyQuaternion(this.q); }
  muzzle(o) { const d = this.gunDir(V()); return this.gunPivot(o).addScaledVector(d, this.t.muzzleZ + .1); }
  sight(o) { o.set(-.4, this.t.style === 'kv2' ? 1.25 : .8, .8).applyAxisAngle(UP, this.yaw); o.y += this.t.ring[1] - this.com; o.z += this.t.ring[2]; return o.applyQuaternion(this.q).add(this.pos); }
  canFire() { return this.alive && !this.reload && this.ammo[this.loaded] > 0 && this.crew.gunner > 0 && this.hp.breech > 0 && !this.repairing; }
  fireGun() {
    if (!this.canFire()) return false; const s = this.T.shells[this.loaded], p = this.muzzle(V()), d = this.gunDir(V()), sp = (this.T.stab >= 1 ? .0012 : .0008 + Math.min(Math.abs(this.speed) / 8, 1.4) * .013 * (1 - this.T.stab)) * (this.hp.optics <= 0 ? 2 : 1) + .0005; d.x += rand(-sp, sp); d.y += rand(-sp, sp); d.z += rand(-sp, sp); d.normalize();
    this.ammo[this.loaded]--; this.stats.shots++; this.recoil = 1; if (!this.ammo[this.shell]) this.shell = Math.max(0, this.ammo.findIndex(a => a > 0)); this.reload = this.reloadTime(); this.reloadMax = this.reload; const J = this.t.gr * 9000 * 20; r.copy(p).sub(this.pos); t1.copy(d).multiplyScalar(-J * 1.6); this.vel.addScaledVector(t1, 1 / this.mass); Tq.copy(r).cross(t1).applyQuaternion(iq.copy(this.q).invert()); Tq.set(Tq.x / this.I[0], Tq.y / this.I[1] * .2, Tq.z / this.I[2]).multiplyScalar(1.5).applyQuaternion(this.q); this.av.add(Tq); this.game.shoot(this, s, p, d); return true;
  }
  selectShell(i) { if (i >= this.T.shells.length || !this.ammo[i] || i === this.shell) return; this.shell = i; if (this.loaded !== i) { this.reload = this.reloadTime(); this.reloadMax = this.reload; } }
  // ---- Zırh: ışınla ilk çarpılan yüz ----
  hitTest(o, d, far) {
    if (this.gone) return null; t1.copy(o).sub(this.pos); const b = t1.dot(d), R = this.Rb + 1.5; if (t1.lengthSq() - b * b > R * R || -b > far + R || b > R) return null; iq.copy(this.q).invert(); const lo = V().copy(o).sub(this.pos).applyQuaternion(iq), ld = V().copy(d).applyQuaternion(iq); lo.y += this.com; let best = null; const T = this.T, A = T.armor;
    const test = (part, O, D, bx) => { const h = rayBox(O, D, bx[0], bx[1], far); if (!h || (best && h.t >= best.t) || h.axis < 0) return; const pt = O.clone().addScaledVector(D, h.t), nm = V(); let th, ang = 0, face; const pre = part === 'hull' ? 'h' : 't'; if (h.axis === 2) { face = h.sign > 0 ? 'f' : 'r'; } else if (h.axis === 0) face = 's'; else face = 'top'; if (face === 'top') { th = T.armor.ht; nm.set(0, h.sign, 0); } else { [th, ang] = A[pre + face]; const c = Math.cos(ang * DEG), s = Math.sin(ang * DEG); h.axis === 2 ? nm.set(0, s, h.sign * c) : nm.set(h.sign * c, s, 0); } let track = null; if (part === 'hull' && pt.y < this.t.trackTop && (face === 's' || Math.abs(pt.x) > this.t.W / 2 - this.t.tw)) { track = pt.x > 0 ? 'trackL' : 'trackR'; if (face !== 's') th *= .5; } if (part === 'turret' && face === 'f' && Math.abs(pt.x) < .34 && T.era === 'modern') th *= .62; if (part === 'hull' && face === 'f' && pt.y < this.t.hull * .55 && T.era === 'modern') th *= .72;
      best = { t: h.t, tank: this, part, pt, dir: D.clone(), th, face, track, nm, cos: Math.max(.02, -nm.dot(D)) }; };
    test('hull', lo, ld, this.hullBox); const to = lo.clone(); to.x -= this.t.ring[0]; to.y -= this.t.ring[1]; to.z -= this.t.ring[2]; to.applyAxisAngle(UP, -this.yaw); test('turret', to, ld.clone().applyAxisAngle(UP, -this.yaw), this.turBox);
    if (best) { best.point = V().copy(d).multiplyScalar(best.t).add(o); best.normal = best.nm.clone(); if (best.part === 'turret') best.normal.applyAxisAngle(UP, this.yaw); best.normal.applyQuaternion(this.q); } return best;
  }
  sync(a, dt, near, visible) { if (this.csh !== near) { this.csh = near; this.m.root.traverse(o => { if (o.isMesh) o.castShadow = near; }); } // çizim durumu: fizik adımları arasında ara değerleme
    this.rpos.lerpVectors(this.ppos, this.pos, a); this.rq.slerpQuaternions(this.pq, this.q, a); const m = this.m; m.root.visible = visible; m.root.position.copy(this.rpos).sub(t1.set(0, this.com, 0).applyQuaternion(this.rq)); m.root.quaternion.copy(this.rq); if (!this.tossed) m.turret.rotation.y = this.yaw; m.gun.rotation.x = -this.pitch; const rc = this.recoil; m.barrel.position.z = -(rc > .5 ? (1 - rc) * 2 : rc * 2) * (m.glb ? .2 : .42); if (visible) animateTracks(m, this.comp, this.dist, near);
  }
  breakTrack(s, on) { this.m.broken[s] = on; this.m.tr0 = false; }
  dispose() { this.gone = true; disposeTank(this.m); }
  wreck() { burnTank(this.m); }
}
const T_ = t => t.T.mass;
// Döndürülmüş dikdörtgenler için ayırıcı eksen testi; [nx,nz,derinlik,px,pz] (n: b'den a'ya)
function sat(ax, az, ahx, ahz, ac, as, bx, bz, bhx, bhz, bc, bs) {
  const dx = ax - bx, dz = az - bz; let best = 1e9, N = null; for (const [ux, uz] of [[ac, -as], [as, ac], [bc, -bs], [bs, bc]]) { const p = dx * ux + dz * uz, ra = ahx * Math.abs(ux * ac - uz * as) + ahz * Math.abs(ux * as + uz * ac), rb = bhx * Math.abs(ux * bc - uz * bs) + bhz * Math.abs(ux * bs + uz * bc), d = ra + rb - Math.abs(p); if (d <= 0) return null; if (d < best) { best = d; const s = p < 0 ? -1 : 1; N = [ux * s, uz * s]; } }
  const sx = -Math.sign(N[0] * ac - N[1] * as) * ahx, sz = -Math.sign(N[0] * as + N[1] * ac) * ahz, cx = Math.abs(N[0] * ac - N[1] * as) < .2 ? 0 : sx, cz = Math.abs(N[0] * as + N[1] * ac) < .2 ? 0 : sz; return [...N, best, cx * ac + cz * as, -cx * as + cz * ac];
}
