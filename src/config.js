// Oyunun tüm ayarlanabilir değerleri burada. Sayılar oyun dengesi içindir, gerçek teknik veri değildir.
export const GAME = { name: 'SON PALET', version: '0.4.1', saveKey: 'sonpalet.v1' };
export const WORLD = { size: 1024, grid: 513, limit: 488, water: 0 };
export const PHYS = { dt: 1 / 60, sub: 2, g: 9.81, droop: 0.17, damp: 0.42, travel: 0.34 };

// Zemin türleri: tutunma, yuvarlanma direnci, toz rengi
export const SURFACE = {
  road:  { mu: 0.95, roll: 0.025, dust: [0.52, 0.45, 0.35], amt: 0.9, tr: 'Toprak yol' },
  grass: { mu: 0.78, roll: 0.055, dust: [0.40, 0.37, 0.27], amt: 0.35, tr: 'Çimen' },
  field: { mu: 0.66, roll: 0.085, dust: [0.42, 0.33, 0.24], amt: 0.7, tr: 'Tarla' },
  mud:   { mu: 0.48, roll: 0.13, dust: [0.23, 0.18, 0.13], amt: 0.25, tr: 'Çamur' },
  rock:  { mu: 0.85, roll: 0.04, dust: [0.45, 0.44, 0.42], amt: 0.4, tr: 'Kaya' },
  water: { mu: 0.50, roll: 0.16, dust: [0.75, 0.80, 0.82], amt: 1.0, tr: 'Sığ su' },
  bridge:{ mu: 0.92, roll: 0.02, dust: [0.5, 0.48, 0.45], amt: 0.1, tr: 'Köprü' },
};

// Mermi türleri. frag: parça sayısı, cone: dağılma açısı (derece)
export const SHELL = {
  AP:     { tr: 'Zırh delici', short: 'AP', frag: 12, cone: 24, ric: 68, drag: 0.10, trail: [1, .75, .4] },
  APHE:   { tr: 'Patlayıcılı zırh delici', short: 'APHE', frag: 22, cone: 60, ric: 66, drag: 0.10, trail: [1, .6, .3] },
  HE:     { tr: 'Yüksek patlayıcı', short: 'HE', frag: 16, cone: 85, ric: 89, drag: 0.13, trail: [1, .8, .5], blast: 7 },
  HEAT:   { tr: 'Çukur imlalı', short: 'HEAT', frag: 9, cone: 14, ric: 80, drag: 0.12, trail: [1, .5, .3], blast: 3, noFalloff: true },
  APFSDS: { tr: 'Kanatçıklı ok', short: 'APFSDS', frag: 9, cone: 13, ric: 82, drag: 0.03, trail: [.8, .9, 1] },
};
const sh = (type, v, pen, dmg, n) => ({ type, v, pen, dmg, n });

// armor: [kalınlık mm, eğim derece]; hf/hs/hr gövde ön/yan/arka, tf/ts/tr kule
export const TANKS = {
  t34: { name: 'T-34-85', nation: 'SSCB', era: 'ww2', tier: 1, cost: 0, cls: 'Orta tank',
    mass: 32, hp: 500, vmax: 53, vrev: 9, gears: 5, yaw: 38, neutral: false, turret: 25, gunRate: 12, elev: [-5, 22], reload: 7.4, stab: 0, crew: 5,
    armor: { hf: [45, 60], hs: [45, 40], hr: [45, 47], ht: 20, tf: [90, 18], ts: [75, 20], tr: [52, 15] },
    shells: [sh('APHE', 790, 140, 1, 34), sh('AP', 1030, 175, .75, 6), sh('HE', 780, 24, 1, 14)],
    spec: { L: 6.0, W: 3.0, hull: 1.62, tw: .5, n: 5, r: .41, roll: 0, sprocket: 'rear', style: 't34', gun: 4.3, gr: .062, muzzle: null, paint: ['#4b5636', '#5a6440', '#3b4429'] } },
  sherman: { name: 'M4A3 Sherman', nation: 'ABD', era: 'ww2', tier: 1, cost: 0, cls: 'Orta tank',
    mass: 31, hp: 500, vmax: 42, vrev: 6, gears: 5, yaw: 34, neutral: false, turret: 24, gunRate: 16, elev: [-10, 25], reload: 5.4, stab: .45, crew: 5,
    armor: { hf: [63, 47], hs: [38, 0], hr: [38, 10], ht: 19, tf: [89, 20], ts: [51, 5], tr: [51, 0] },
    shells: [sh('APHE', 790, 128, .95, 46), sh('AP', 1030, 170, .72, 8), sh('HE', 460, 20, 1, 16)],
    spec: { L: 5.9, W: 2.7, hull: 1.92, tw: .42, n: 6, r: .26, roll: 3, sprocket: 'front', style: 'sherman', gun: 3.4, gr: .055, muzzle: 'brake', paint: ['#55573a', '#666847', '#43452c'] } },
  tiger: { name: 'Tiger I', nation: 'Almanya', era: 'ww2', tier: 2, cost: 2600, cls: 'Ağır tank',
    mass: 57, hp: 700, vmax: 43, vrev: 8, gears: 8, yaw: 26, neutral: true, turret: 14, gunRate: 10, elev: [-8, 15], reload: 7.6, stab: 0, crew: 5,
    armor: { hf: [102, 10], hs: [80, 0], hr: [80, 9], ht: 25, tf: [120, 5], ts: [80, 0], tr: [80, 0] },
    shells: [sh('APHE', 775, 168, 1.15, 46), sh('AP', 930, 215, .85, 6), sh('HE', 820, 30, 1.15, 16)],
    spec: { L: 6.3, W: 3.6, hull: 1.78, tw: .72, n: 8, r: .4, roll: 0, sprocket: 'front', style: 'tiger', gun: 5.0, gr: .078, muzzle: 'brake', paint: ['#a08d62', '#6d6a3f', '#7a4f33'] } },
  kv2: { name: 'KV-2', nation: 'SSCB', era: 'ww2', tier: 2, cost: 2200, cls: 'Ağır tank',
    mass: 52, hp: 600, vmax: 34, vrev: 6, gears: 5, yaw: 22, neutral: false, turret: 9, gunRate: 6, elev: [-5, 15], reload: 19, stab: 0, crew: 6,
    armor: { hf: [75, 30], hs: [75, 0], hr: [70, 10], ht: 30, tf: [75, 15], ts: [75, 15], tr: [70, 10] },
    shells: [sh('HE', 510, 92, 1.9, 20), sh('AP', 510, 155, 1.9, 16)],
    spec: { L: 6.7, W: 3.3, hull: 1.75, tw: .7, n: 6, r: .3, roll: 3, sprocket: 'rear', style: 'kv2', gun: 2.6, gr: .13, muzzle: null, paint: ['#46523a', '#55624a', '#38422d'] } },
  t62: { name: 'T-62A', nation: 'SSCB', era: 'modern', fcs: false, tier: 3, cost: 3800, cls: 'Orta tank',
    mass: 37, hp: 580, vmax: 50, vrev: 7, gears: 5, yaw: 34, neutral: false, turret: 18, gunRate: 9, elev: [-6, 16], reload: 7.8, stab: .7, crew: 4,
    armor: { hf: [102, 60], hs: [80, 0], hr: [45, 10], ht: 30, tf: [214, 25], ts: [153, 20], tr: [65, 10] },
    shells: [sh('APFSDS', 1615, 270, 1, 20), sh('HEAT', 905, 400, 1.1, 10), sh('HE', 850, 36, 1.2, 10)],
    spec: { L: 6.6, W: 3.3, hull: 1.5, tw: .56, n: 5, r: .41, roll: 0, sprocket: 'rear', style: 't34', gun: 5.4, gr: .066, muzzle: 'evac', paint: ['#4b5636', '#5a6440', '#3b4429'] } },
  leo2a4: { name: 'Leopard 2A4', nation: 'Türkiye', era: 'modern', tier: 3, cost: 4600, cls: 'Ana muharebe tankı',
    mass: 55, hp: 1500, vmax: 68, vrev: 31, gears: 4, yaw: 42, neutral: true, turret: 40, gunRate: 25, elev: [-9, 20], reload: 6.3, stab: 1, crew: 4,
    armor: { hf: [420, 25], hs: [75, 0], hr: [35, 5], ht: 32, tf: [480, 15], ts: [170, 5], tr: [50, 0] },
    shells: [sh('APFSDS', 1650, 440, 1, 27), sh('HEAT', 1140, 480, 1.1, 14)],
    spec: { L: 7.7, W: 3.7, hull: 1.5, tw: .63, n: 7, r: .35, roll: 4, sprocket: 'rear', style: 'leopard', gun: 5.3, gr: .073, muzzle: 'evac', paint: ['#48553b', '#2b2d28', '#5e4634'] } },
  t90sm: { name: 'T-90SM', nation: 'Rusya', era: 'modern', tier: 5, cost: 9500, cls: 'Ana muharebe tankı',
    mass: 48, hp: 1130, vmax: 65, vrev: 8, gears: 7, yaw: 38, neutral: false, turret: 40, gunRate: 22, elev: [-6, 14], reload: 6.8, stab: 1, crew: 3,
    armor: { hf: [420, 62], hs: [100, 0], hr: [50, 20], ht: 40, tf: [760, 20], ts: [200, 10], tr: [80, 5] },
    shells: [sh('APFSDS', 1700, 640, 1, 22), sh('HEAT', 905, 600, 1.1, 10), sh('HE', 850, 45, 1.4, 10)],
    spec: { L: 6.9, W: 3.6, hull: 1.32, tw: .58, n: 6, r: .37, roll: 3, sprocket: 'rear', style: 't90', gun: 5.6, gr: .072, muzzle: 'evac', paint: ['#8b8468', '#a59d7d', '#55543f'] } },
  t90: { name: 'T-90A', nation: 'Rusya', era: 'modern', tier: 4, cost: 6800, cls: 'Ana muharebe tankı',
    mass: 46.5, hp: 1000, vmax: 60, vrev: 6, gears: 7, yaw: 36, neutral: false, turret: 40, gunRate: 20, elev: [-6, 14], reload: 7.1, stab: 1, crew: 3,
    armor: { hf: [330, 62], hs: [80, 0], hr: [45, 20], ht: 35, tf: [620, 20], ts: [160, 10], tr: [60, 5] },
    shells: [sh('APFSDS', 1660, 580, 1, 20), sh('HEAT', 905, 560, 1.1, 10), sh('HE', 850, 45, 1.4, 12)],
    spec: { L: 6.9, W: 3.6, hull: 1.32, tw: .58, n: 6, r: .37, roll: 3, sprocket: 'rear', style: 't90', gun: 5.6, gr: .072, muzzle: 'evac', paint: ['#4c5338', '#7b6f4d', '#2c2f27'] } },
  abrams: { name: 'M1A1 Abrams', nation: 'ABD', era: 'modern', tier: 4, cost: 7000, cls: 'Ana muharebe tankı',
    mass: 57, hp: 1500, vmax: 67, vrev: 40, gears: 4, yaw: 42, neutral: true, turret: 40, gunRate: 25, elev: [-10, 20], reload: 6.0, stab: 1, crew: 4,
    armor: { hf: [520, 30], hs: [70, 0], hr: [35, 10], ht: 30, tf: [650, 25], ts: [180, 10], tr: [50, 0] },
    shells: [sh('APFSDS', 1555, 590, 1, 26), sh('HEAT', 1130, 480, 1.1, 14)],
    spec: { L: 7.9, W: 3.65, hull: 1.45, tw: .63, n: 7, r: .32, roll: 2, sprocket: 'rear', style: 'abrams', gun: 5.3, gr: .075, muzzle: 'evac', paint: ['#a8946c', '#b7a37c', '#8f7d5a'] } },
  leopard: { name: 'Leopard 2A6', nation: 'Almanya', era: 'modern', tier: 5, cost: 10000, cls: 'Ana muharebe tankı',
    mass: 62, hp: 1500, vmax: 68, vrev: 31, gears: 4, yaw: 40, neutral: true, turret: 40, gunRate: 25, elev: [-9, 20], reload: 6.0, stab: 1, crew: 4,
    armor: { hf: [600, 25], hs: [80, 0], hr: [35, 5], ht: 35, tf: [780, 40], ts: [180, 5], tr: [50, 0] },
    shells: [sh('APFSDS', 1750, 660, 1, 28), sh('HEAT', 1140, 500, 1.1, 14)],
    spec: { L: 7.7, W: 3.75, hull: 1.5, tw: .63, n: 7, r: .35, roll: 4, sprocket: 'rear', style: 'leopard', gun: 6.4, gr: .073, muzzle: 'evac', paint: ['#48553b', '#2b2d28', '#5e4634'] } },
  altay: { name: 'Altay', nation: 'Türkiye', era: 'modern', tier: 5, cost: 10000, cls: 'Ana muharebe tankı',
    mass: 65, hp: 1500, vmax: 65, vrev: 30, gears: 5, yaw: 38, neutral: true, turret: 42, gunRate: 25, elev: [-9, 20], reload: 6.1, stab: 1, crew: 4,
    armor: { hf: [650, 28], hs: [90, 0], hr: [40, 5], ht: 35, tf: [800, 35], ts: [190, 8], tr: [55, 0] },
    shells: [sh('APFSDS', 1700, 650, 1, 28), sh('HEAT', 1140, 500, 1.1, 14)],
    spec: { L: 7.7, W: 3.9, hull: 1.52, tw: .63, n: 7, r: .35, roll: 4, sprocket: 'rear', style: 'altay', gun: 6.4, gr: .073, muzzle: 'evac', paint: ['#6f6a48', '#8d8059', '#4a4a35'] } },
};
export const TREE = [['t34', 'sherman'], ['tiger', 'kv2'], ['t62', 'leo2a4'], ['t90', 'abrams'], ['leopard', 'altay', 't90sm']];
export const TIER_TR = ['Kademe I · Savaş ortası', 'Kademe II · Ağır zırh', 'Kademe III · Soğuk Savaş', 'Kademe IV · Modern', 'Kademe V · Yeni nesil'];
export const CAMOS = {
  factory: { tr: 'Fabrika boyası', c: null, cost: 0 },
  forest: { tr: 'Orman', c: ['#3f4c30', '#23291d', '#5b4b33'], cost: 0 },
  desert: { tr: 'Bozkır', c: ['#a8946a', '#8a734b', '#c0ad83'], cost: 0 },
  winter: { tr: 'Kış', c: ['#c9ccca', '#9aa19f', '#dfe1df'], cost: 0 },
};
export const DIFF = {
  recruit: { tr: 'Acemi', react: 2.4, err: .021, hold: 1.4, view: 260 },
  regular: { tr: 'Normal', react: 1.5, err: .011, hold: .7, view: 330 },
  veteran: { tr: 'Usta', react: .95, err: .006, hold: .35, view: 400 },
  elite:   { tr: 'Elit', react: .6, err: .0032, hold: .15, view: 460 },
};
export const MODES = {
  arcade: { tr: 'Arcade', aimHelp: true, marks: true, drive: 1.35, reload: .8, repair: .55, gravity: .75 },
  realistic: { tr: 'Gerçekçi', aimHelp: false, marks: false, drive: 1, reload: 1, repair: 1, gravity: 1 },
};
export const MATCH = { time: 12 * 60, tickets: 1000, capTime: 9, drain: 1.6, killCost: 70, zoneR: 24, lineup: 3 };
export const QUALITY = {
  low:    { tr: 'Düşük', pr: .8, shadow: 0, grass: 0, treeNear: 38, parts: 260, post: false, view: 700, lite: true, sk: 1 },
  medium: { tr: 'Orta', pr: 1, shadow: 1024, grass: 3600, treeNear: 65, parts: 500, post: false, view: 1100, lite: true, sk: 3 },
  high:   { tr: 'Yüksek', pr: 1.25, shadow: 2048, grass: 13000, treeNear: 130, sk: 2, parts: 1300, post: true, view: 2200 },
  ultra:  { tr: 'Ultra', pr: 2, shadow: 4096, sk: 1, grass: 32000, treeNear: 260, parts: 1800, post: true, view: 3000, hdAll: true },
};
