/* Balai Kota, Istana Wakil Presiden, US Embassy and Menara Multimedia grounds: pure data.
   VERIFIED (Street View May 2025): white low pendopo with portico and fountain, white villa with pediment behind a black gold-tipped
   fence, glass embassy blocks in a white metal lattice behind a grey stone wall, white-banded towers.
   VERIFIED (Google satellite 2026): maroon hip roofs, grey pyramid roof, garden spine, Wapres fountain drive, car courts,
   embassy grove, red court, paved drive court. Single trees, cars and hedges are INFERRED arrangements.
   Rectangles are [x0, x1, z0, z1]; every top stays under the 0.222 road ribbon or clear of it. */
export const BASE_Y = 0.195, SLAB_Y = 0.215, LAWN_Y = 0.245;
export const STREET_FENCE = { z: -335.6, runs: [[148, 172], [178, 210.5], [217.5, 246.5], [254, 279]] };
export const COURT_Y = 0.172;
export const COURTS = [[[126, -291], [200, -291], [200, -110], [126, -110]], [[200, -306.4], [282, -306.4], [282, -160], [250, -108], [200, -108]]];
export const PAVED = [
  { k: 'balai', x: [147, 173], z: [-334.5, -291.5], m: 'pave' },
  { k: 'wapres', x: [190, 281], z: [-334.5, -306.5], m: 'pave' },
  { k: 'spine', x: [231.2, 238.4], z: [-305.5, -223], m: 'pave' },
  { k: 'kendaraan', x: [232.2, 244], z: [-200, -175], m: 'asph' },
];
/* The Wapres ring is too notched for one hip roof: two crossing hips cover it */
export const WAPRES_ROOFS = [{ ring: [[239, -305.6], [267.3, -305.6], [267.8, -277], [239.2, -277]], rise: 4.6, inset: 11 }, { ring: [[243.8, -290], [265.2, -290], [265.4, -260], [244.6, -259.7]], rise: 4, inset: 8.5 }];
export const BALAI_LOT = { x: [128, 140.5], z: [-332, -293] };
export const LAWNS = [[92, 127, -316, -279], [190, 208.5, -333.5, -310], [217, 247.8, -333.5, -327.5], [217.5, 256, -319.8, -313.6], [264.5, 280, -333.5, -310]];
export const FOUNTAINS = [{ x: 160, z: -311, r: 6.5, jets: 8 }, { x: 236.8, z: -316.7, r: 2.6, jets: 1 }];
export const PORCHES = {
  pendopo: { x: 160.3, z: -282.3, w: 22, d: 4.6, h: 4.7, rise: 2, cols: 8 },
  wapres: { x: 252.2, z: -305.5, w: 12.5, d: 4.2, h: 4.5, rise: 2.2, cols: 6 },
  wing: { x: 213, z: -303.4, w: 9.5, d: 2.6, h: 4.5, rise: 1.8, cols: 4 },
};
export const GATEHOUSES = [[204, -331.2], [260.5, -331.2]];
export const PORTE = { x: 234.8, z: -232, w: 6.4 };

/* US Embassy */
export const EMB = { h: 34, top: 38.5, pent: 42, tail: [[347, -239], [404, -240.5], [338, -219], [333, -231.5], [347, -236.5]], tailH: 13 };
/* Legacy quantized copies of OSM building:part rings w1193274377 / 378 / 379; canonical consumes the live rows and only legacy uses this fallback. */
export const EMB_PARTS = {
  base: [[308.5, -267.5], [309.5, -237.5], [404, -240.5], [402.5, -295.5], [362.5, -294], [363, -269]],
  mid: [[308.5, -267.5], [309.5, -237.5], [404, -240.5], [403, -270.5]],
  pent: [[392.5, -246], [392, -257.5], [378.5, -257], [378.5, -265.5], [316, -263.5], [316.5, -244]],
};
export const WALL = { h: 4.4, t: 0.9, pts: [[284.5, -331.5], [304, -332.5], [345, -335], [404, -338]] };
export const EMB_PAVE = [[316, -234], [333, -232], [338, -218.5], [405, -240], [405, -216], [392, -214], [366, -203.5], [342, -201], [318, -205], [310, -211]];
export const EMB_LAWN = [[285.5, -306], [308, -306], [352, -309], [352, -271], [308, -269.5], [307.5, -247], [304, -241.5], [284.6, -243]];
export const COURT = [[292.5, -222.5], [306, -227], [301.5, -240], [288, -235.5]];
export const STAFF_LOT = { x: [286, 305], z: [-200, -192.5] };
export const EMB_CARS = [];
for (let x = 345, i = 0; x < 367; x += 3, i++) if (i % 3) EMB_CARS.push([x, -208.5 - (x - 345) * 0.344, i]);

const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const inPoly = (W, x, z) => { let c = false; for (let i = 0, j = W.length - 1; i < W.length; j = i++) { const [xi, zi] = W[i], [xj, zj] = W[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const GROVE = [[307, -240], [330, -233], [326, -214], [309, -206], [296, -206], [304, -218], [308, -227]];
export const TREES = [];
for (const [W, step] of [[GROVE, 6.5], [EMB_LAWN, 9.5], [[[93, -317], [126, -317], [126, -280], [93, -280]], 10.5]]) for (let x = 85; x < 360; x += step) for (let z = -320; z < -200; z += step) {
  const h = hash(x, z), tx = x + (h - 0.5) * 3, tz = z + (hash(z, x) - 0.5) * 3;
  if (!inPoly(W, tx, tz) || (tx > 288.5 && tx < 315 && tz > -307.5 && tz < -288.5) || (W[0][0] === 93 && tx > 101 && tx < 118 && tz > -312)) continue;
  TREES.push([+tx.toFixed(2), +tz.toFixed(2), h < 0.4 ? 'mahoni' : h < 0.65 ? 'angsana' : h < 0.85 ? 'ketapang_tier' : 'tabebuya', 0.85]);
}
for (const x of [222, 230, 238, 244]) TREES.push([x, -330.5, 'palem', 0.85]);
for (const [x, z] of [[193, -330], [200, -318], [194, -312], [268, -330], [276, -322], [270, -313]]) TREES.push([x, z, x % 2 ? 'ketapang_tier' : 'palem', 0.8]);
for (let z = -297; z < -240; z += 9) TREES.push([191.6, z, 'tabebuya', 0.6]);
for (let x = 310; x < 402; x += 11) TREES.push([x, -330 - (x - 310) * 0.04, 'ketapang_tier', 0.6]);
for (let x = 290; x < 345; x += 6) TREES.push([x, -172.5 - (x - 290) * 0.29, 'palem', 0.7]);
