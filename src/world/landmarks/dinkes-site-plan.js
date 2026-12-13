/* Kompleks Dinas Kesehatan Provinsi DKI Jakarta (Jl. Kesehatan No. 10, Petojo Selatan) as plain data.
   Pure module (no three.js) so tests can check it.

   VERIFIED (OSM): main block w494063985, masjid w494063850, Jl. Kesehatan w31295290, service lanes
   w594008615/16 and w594449061/63 through the forecourt.
   VERIFIED (Google Maps, photos 2018-2026 + Street View Jan 2021 / Apr 2025): facade composition, entrance
   canopy, lettering, pylon, pond, fence, green/white annex with rooftop helipad.
   INFERRED: annex footprint (traced from satellite, not in OSM; about 2 m), heights, prop positions. */

/* local frame of the main facade: s runs along it (south positive), d points out toward Jl. Kesehatan */
export const ORIGIN = [-1401.5, -1297.75];
export const TANGENT = [0.305, 0.952];
export const NORMAL = [0.952, -0.305];
export const sd = (s, d) => [ORIGIN[0] + TANGENT[0] * s + NORMAL[0] * d, ORIGIN[1] + TANGENT[1] * s + NORMAL[1] * d];

export const WING = { s0: -28.7, s1: 30.1, d0: -30.1, d1: -8.3, top: 28 };
export const BAY = { s0: -6.6, s1: 6.6, d1: 0, top: 31 };
export const CANOPY = { backW: 13.6, frontW: 9.4, depth: 8.0, y: 4.5 };

export const MASJID_RING = [[-1463.5, -1294], [-1453.5, -1310.5], [-1445.5, -1306], [-1448.5, -1301], [-1439.5, -1296],
  [-1447.5, -1283], [-1457.5, -1289], [-1459, -1287], [-1462.5, -1289.5], [-1460.5, -1292.5]];
export const MAIN_RING = [[-1411.5, -1302], [-1405.5, -1303.5], [-1403.5, -1304], [-1399.5, -1291.5], [-1401.5, -1290.5],
  [-1407.5, -1289], [-1400.5, -1266.5], [-1421, -1260], [-1439, -1316], [-1418, -1322.5]];
/* Pusat Krisis / AGD block: absent from OSM */
export const ANNEX_RING = [[-1453, -1281], [-1434, -1285], [-1427, -1267], [-1422, -1258], [-1420, -1238], [-1444, -1234], [-1449, -1260]];
export const ANNEX_TOP = 29;
export const HELIPAD = { x: -1439, z: -1270, half: 7.5, y: 30.2 };

export const KESEHATAN = { a: [-1385.5, -1374.5], b: [-1352, -1248] };
export const roadX = z => KESEHATAN.a[0] + (KESEHATAN.b[0] - KESEHATAN.a[0]) * ((z - KESEHATAN.a[1]) / (KESEHATAN.b[1] - KESEHATAN.a[1]));
export const FENCE_OFF = 7.6;
export const fenceX = z => roadX(z) - FENCE_OFF;
export const FENCE_Z = [-1346, -1250];
export const GATE = { z0: -1315, z1: -1306.5 };
export const PYLON_Z = -1303.5;

/* west service yard wall along Jl. Kesehatan III */
export const WEST_WALL = [[-1470, -1282], [-1456.5, -1234]];
export const WEST_GATE_T = [0.55, 0.72];

/* [x, z, species, scale] */
export const TREES = [
  [...sd(-9.5, 7), 'tabebuya', 0.8], [...sd(-14, 16), 'ketapang_tier', 0.9], [...sd(-24, 16), 'ketapang_tier', 0.9],
  [...sd(12, 6), 'glodokan', 0.85], [...sd(27, 17.5), 'ketapang_tier', 0.9], [...sd(-31, 8), 'palem', 0.95],
  [...sd(31, 7), 'palem', 0.95], [...sd(-19, 25.5), 'ketapang_tier', 0.92], [...sd(20, 25.5), 'ketapang_tier', 0.92],
  [-1465.5, -1276, 'ketapang_tier', 0.9], [-1455, -1231, 'glodokan', 0.85],
];
