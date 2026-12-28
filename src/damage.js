import * as THREE from 'three';
import { SHELL } from './config.js';
import { clamp, lerp, DEG, rayBox, rand } from './util.js';
import { MOD_TR, CREW_TR } from './tank.js';
const UP = new THREE.Vector3(0, 1, 0), RAY = new THREE.Vector3();
// Mesafeye göre delme gücü ve eğime göre etkin kalınlık (oyun formülü)
export const penAt = (s, dist) => SHELL[s.type].noFalloff || s.type === 'HE' ? s.pen : s.pen * Math.exp(-dist * (s.type === 'APFSDS' ? .00012 : .00042));
export const effArmor = h => h.th / Math.pow(h.cos, h.tank.T.era === 'modern' ? 1 : 1.15);
export function outlook(s, h, dist) { const a = Math.acos(clamp(h.cos, 0, 1)) / DEG, K = SHELL[s.type]; if (a > K.ric && h.face !== 'top') return 0; const q = penAt(s, dist) / effArmor(h); return q > 1.15 ? 2 : q > .88 ? 1 : 0; }

// Vuruş çözümü: sek / delemedi / delindi. İçeride parça ışınları modül ve mürettebat kutularını tarar.
export function resolveHit(s, h, dist, from) {
  const K = SHELL[s.type], t = h.tank, ang = Math.acos(clamp(h.cos, 0, 1)) / DEG, eff = effArmor(h), pen = penAt(s, dist) * rand(.95, 1.05), R = { type: s.type, part: h.part, start: h.pt.clone(), dir: h.dir.clone(), rays: [], mods: [], crew: [], res: '', ang, eff, pen, tank: t, from, dist, killed: false }; if (!t.alive) { R.res = 'wreck'; return R; }
  const hurtTrack = v => { const k = h.track, b = t.hp[k]; t.hp[k] = Math.max(0, b - v); if (b > 0) R.mods.push([k, t.hp[k]]); if (b > 0 && t.hp[k] <= 0) t.breakTrack(k === 'trackL' ? 0 : 1, true); };
  if (h.track) hurtTrack(rand(.45, 1.1) * s.dmg);
  if (s.type !== 'HE' && ang > K.ric + rand(-3, 3) && h.face !== 'top' && pen < eff * 3) { R.res = 'ricochet'; return R; }
  if (s.type === 'HE' && pen < eff) { if (Math.random() < .5 * s.dmg && h.part === 'turret') dmgMod(t, 'optics', rand(.3, .9), R); if (Math.random() < .35 * s.dmg) dmgMod(t, h.part === 'turret' ? 'breech' : 'engine', rand(.1, .4), R); if (h.face === 'top' || eff < s.dmg * 34) { for (const c in t.crew) if (Math.random() < .3 * s.dmg) dmgCrew(t, c, rand(.4, 1), R); } R.res = R.crew.length ? 'pen' : 'nopen'; return finish(R); }
  if (pen < eff) { R.res = 'nopen'; return R; }
  R.res = 'pen'; const over = clamp((pen - eff) / pen, .06, .8), nF = Math.round(K.frag * lerp(.7, 1.5, over)), base = h.dir.clone(), pow = s.dmg * lerp(.75, 1.25, over), depth = lerp(2.2, 7, over);
  shootRay(t, h.part, h.pt, base, depth, pow * 1.5, R, true); for (let i = 0; i < nF; i++) { const a = K.cone * DEG * Math.sqrt(Math.random()), b = rand(6.283), p = RAY.set(0, 1, 0); if (Math.abs(base.y) > .9) p.set(1, 0, 0); const u = p.clone().cross(base).normalize(), w = u.clone().cross(base); shootRay(t, h.part, h.pt, base.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a) * Math.cos(b)).addScaledVector(w, Math.sin(a) * Math.sin(b)), rand(1.6, 4.4), pow * rand(.3, .62), R, false); }
  return finish(R);
}
function shootRay(t, part, pt, d, len, pow, R, main) {
  const T = t.lay, hit = []; const conv = p => { if (p === part) return [pt, d]; const o = pt.clone(), e = d.clone(), g = t.t.ring; if (part === 'hull') { o.x -= g[0]; o.y -= g[1]; o.z -= g[2]; o.applyAxisAngle(UP, -t.yaw); e.applyAxisAngle(UP, -t.yaw); } else { o.applyAxisAngle(UP, t.yaw); e.applyAxisAngle(UP, t.yaw); o.x += g[0]; o.y += g[1]; o.z += g[2]; } return [o, e]; }, fr = { hull: conv('hull'), turret: conv('turret') };
  for (const [set, kind] of [[T.mod, 'm'], [T.crew, 'c']]) for (const k in set) { const [p, c, h] = set[k], [o, e] = fr[p], q = rayBox(o, e, [c[0] - h[0], c[1] - h[1], c[2] - h[2]], [c[0] + h[0], c[1] + h[1], c[2] + h[2]], len); if (q) hit.push([q.t, kind, k]); }
  hit.sort((a, b) => a[0] - b[0]); let L = len; for (const [q, kind, k] of hit) { if (q > L || pow <= .05) break; if (kind === 'c') { dmgCrew(t, k, pow * rand(1, 1.7), R); pow *= .7; } else { dmgMod(t, k === 'ammo2' ? 'ammo' : k, pow * rand(.45, .95), R); pow *= main ? .72 : .4; } if (!main && pow < .12) L = q; } if (R.rays.length < 26) R.rays.push([d.clone(), pow <= .12 && hit.length ? Math.min(L, hit[0][0] + .3) : Math.min(L, main ? 5.5 : 3.6), main]);
}
function dmgMod(t, k, v, R) { const b = t.hp[k]; if (b === undefined || b <= 0) return; t.hp[k] = Math.max(0, b - v); const e = R.mods.find(m => m[0] === k); e ? e[1] = t.hp[k] : R.mods.push([k, t.hp[k]]); }
function dmgCrew(t, k, v, R) { const b = t.crew[k]; if (!(b > 0)) return; t.crew[k] = Math.max(0, b - v); const e = R.crew.find(m => m[0] === k); e ? e[1] = t.crew[k] : R.crew.push([k, t.crew[k]]); }
function finish(R) {
  const t = R.tank; if (R.mods.find(m => m[0] === 'ammo') && t.ammo.reduce((a, b) => a + b, 0) > 3) { const blow = t.t.style === 'abrams' || t.t.style === 'leopard' ? .3 : .62; if (t.hp.ammo <= 0 ? Math.random() < .8 - (.62 - blow) : Math.random() < (1 - t.hp.ammo) * blow * .7) { R.killed = 'ammo'; return R; } }
  if (R.mods.find(m => m[0] === 'fuel') && t.hp.fuel < .55 && Math.random() < .6) { t.fire ||= 1; R.fire = true; } if (R.mods.find(m => m[0] === 'engine') && t.hp.engine < .3 && Math.random() < .35) { t.fire ||= 1; R.fire = true; }
  if (Object.values(t.crew).filter(v => v > 0).length < 2) R.killed = 'crew'; return R;
}
export const describe = R => R.killed === 'ammo' ? 'Mühimmat patladı' : R.killed === 'crew' ? 'Mürettebat etkisiz' : R.res === 'ricochet' ? 'Sekti' : R.res === 'nopen' ? 'Delinemedi' : R.res === 'pen' ? 'Zırh delindi' : 'Enkaz';
export const partsText = R => [...R.mods.map(([k, v]) => [MOD_TR[k], v]), ...R.crew.map(([k, v]) => [CREW_TR[k], v])];
