/* Metres, +X east, +Z south. OSM w1567013670 is the tiled hall, NOT the court.
   VERIFIED 2026-12-13: Google Maps https://www.google.com/maps/search/?api=1&query=-6.173156,106.8156125
   places the temple west of that roof, below Jl Petojo Melintang. The pin is a place reference,
   not a surveyed gate. Ayu Indrayuri (Maps, Nov 2024): pebble path, lawn, Ganesha to viewer's
   right, Kori Agung. Components/date: https://www.flickr.com/photos/dagang_tuak_bali/albums/72157629209737586/
   INFERRED: exact dimensions, positions and viewing axis under the canopy. Local +x leads from
   the forecourt towards the hall, +z runs along Jl Kesehatan (w31295290), not due east.
   No gap-fill building or screen-relative shift defines this envelope. */
export const ORIGIN = { x: -1314.2, z: -1159.1 };
export const YAW = Math.atan2(-7, 29.5); // perpendicular to OSM segment (7,29.5)
const c = Math.cos(YAW), s = Math.sin(YAW);
export const FRONT = [-c, -s];
export const world = (x, z) => [ORIGIN.x + c * x - s * z, ORIGIN.z + s * x + c * z];
export const COURT = { x0: -4.25, x1: 4.9, z0: -5.35, z1: 5.35 };
// Inner path mouth, not a new entrance in the street fence.
export const GATE = { x: COURT.x0, z: 0, span: 1.8 };
export const KORI = { x: -0.1, z: 0, width: 4.4, depth: 2.1 };
export const PADMASANA = { x: 3.15, z: 0 };
export const PELIKSARI = { x: 2.65, z: -3.27, size: 2.4 };
export const PAWEDAN = { x: 2.72, z: 3.3, lenX: 2.8, lenZ: 2.5 };
export const GANESHA = { x: -2.5, z: 3.08 };
export const PRASASTI = { x: -2.45, z: -2.85 };
export const LAMPS = [[-3.6, -1.5], [-3.6, 1.5], [4.48, -4.85]];
export const STEPS = 5, TREAD = 0.27;
export const PATHS = [
  { x0: GATE.x, x1: KORI.x - KORI.depth / 2 - 0.1 - STEPS * TREAD, z0: -GATE.span / 2, z1: GATE.span / 2 },
  { x0: KORI.x + KORI.depth / 2 + 0.1, x1: PADMASANA.x - 1.36, z0: -0.9, z1: 0.9 },
];
export const PEBBLE_DISCS = [[-3.82, 0], [-3.01, 0], [1.42, 0]];
export const TREES = [[-3.24, -4.16, 'tabebuya', 0.67]];
export const TEXT = {
  line1: 'PURA AGUNG WIRA SATYA BHUANA',
  line2: 'Ngenteg Linggih, Purnama Kesanga, 18 Pebruari 1992',
};

export const inCourt = (x, z, m = 0) => x >= COURT.x0 + m && x <= COURT.x1 - m && z >= COURT.z0 + m && z <= COURT.z1 - m;
/* world-space bounding rect [minX, maxX, minZ, maxZ] of a local rect */
export const worldRect = (r, m = 0) => {
  const corners = [world(r.x0, r.z0), world(r.x0, r.z1), world(r.x1, r.z0), world(r.x1, r.z1)];
  const xs = corners.map(p => p[0]), zs = corners.map(p => p[1]);
  return [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m];
};
