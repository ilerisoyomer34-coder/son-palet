import { loadGLB } from './models.js';
// Uçak ayarları (oyun dengesi için, gerçek teknik veri değildir). v: m/s, g: azami dönüş yükü, roll: derece/sn
export const PLANES = {
  f16: { name: 'F-16D Block 60', nation: 'ABD', cls: 'Çok rollü savaş uçağı', cost: 0, vmax: 345, acc: 17, g: 9, roll: 230, hp: 1, mis: 4, flare: 12, len: 15, nose: 8.5 },
  f14: { name: 'F-14 Tomcat', nation: 'ABD', cls: 'Önleme uçağı', cost: 3000, vmax: 375, acc: 16, g: 7.6, roll: 160, hp: 1.35, mis: 6, flare: 12, len: 19, nose: 10.5 },
  su35: { name: 'Su-35', nation: 'Rusya', cls: 'Hava üstünlük uçağı', cost: 5000, vmax: 365, acc: 19, g: 9.8, roll: 215, hp: 1.2, mis: 6, flare: 14, len: 22, nose: 11.5 },
  awacs: { name: 'E-7 erken ihbar uçağı', heavy: true, vmax: 150, acc: 4, g: 1.6, roll: 25, hp: 9, mis: 0, flare: 0, len: 34 },
  c141: { name: 'C-141 nakliye uçağı', heavy: true, vmax: 145, acc: 4, g: 1.5, roll: 22, hp: 11, mis: 0, flare: 0, len: 51 },
  p3: { name: 'P-3 Orion', heavy: true, vmax: 135, acc: 4, g: 1.7, roll: 28, hp: 8, mis: 0, flare: 0, len: 36 },
};
export const FIGHTERS = ['f16', 'f14', 'su35'];
export const AMETA = {"f16":{"min":[-5.22,-1.61,-5.92],"max":[5.22,3.52,9.08],"gy":2.9},"f14":{"min":[-9.9,-1.81,-7.98],"max":[9.9,2.79,11.12],"gy":2.3},"su35":{"min":[-7.29,-2.09,-9.73],"max":[7.29,3.65,12.17],"gy":2.4},"c141":{"min":[-26.3,-3.41,-27.64],"max":[26.3,10.38,23.66],"gy":4.2},"p3":{"min":[-17.27,-2.28,-22.85],"max":[17.27,6.58,12.75],"gy":3.2},"awacs":{"min":[-17.78,-2.85,-17.83],"max":[17.78,9.25,15.77],"gy":3.8}};
export const AGLB = {}; let job = null;
export function loadPlanes(step) { let n = 0; return job ||= Promise.all(Object.keys(AMETA).map(async id => { const s = await loadGLB('assets/models/air/' + id + '.glb'); s.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); AGLB[id] = s; step?.(++n / 6); })).catch(e => { job = null; throw e; }); }
export function buildPlane(id, gear = false) { const g = AGLB[id].clone(); const G = g.getObjectByName('gear'); if (G) G.visible = gear; return g; }
