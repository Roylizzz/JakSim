/* Pura Agung Wira Satya Bhuana, Komplek Paspampres, Jl. Kesehatan (Petojo Selatan). Metres, +X east, +Z south.
   VERIFIED: the temple exists and was consecrated 18 Feb 1992 (prasasti photographed on Flickr, album dagang_tuak_bali; Google Maps pin
   at -1318,-1157); its components (Kori Agung, Apit Lawang, Bale Peliksari, Bale Pawedan, Padmasana, Ganesha statue) are named and
   photographed there and in a Google Maps photo of Nov 2024; the tile-roofed hall on OSM w1567013670 shows on 2026 satellite with PV
   panels on its north slope. INFERRED: the yard (tree canopy hides it from above), where each component stands, every height.
   The yard is a strip squeezed between Jl. Kesehatan and the Overture building ov_e180411a1e, so it is laid out in local metres:
   x runs from the street gate (-) to the back wall (+), z across the yard, origin at the Kori Agung. world() maps them. */
export const ORIGIN = { x: -1316.5, z: -1151.5 };
export const world = (xl, zl) => [ORIGIN.x + zl, ORIGIN.z - xl];
export const COURT = { x0: -10, x1: 11, z0: -3.9, z1: 3.9 };
export const GATE = { x: -10, z: 0, span: 2.4 };
export const KORI = { x: 0, z: 0, width: 4.4, depth: 2.6 };
export const PADMASANA = { x: 8.8, z: 0 };
export const PELIKSARI = { x: 4.2, z: -2.6, size: 2.4 };
export const PAWEDAN = { x: 4.4, z: 2.55, lenX: 3.4, lenZ: 2.6 };
export const GANESHA = { x: -6.2, z: -2.5 };
export const PRASASTI = { x: -4.6, z: 3.0 };
export const LAMPS = [[-8.2, -3.1], [-8.2, 3.1], [-3.4, -3.3], [10.2, -3.1]];
export const PATHS = [
  { x0: -10, x1: -3.1, z0: -0.9, z1: 0.9 },
  { x0: 1.4, x1: 7.4, z0: -0.9, z1: 0.9 },
];
export const PEBBLE_DISCS = [[-8.6, 0], [-6.9, 0], [-5.2, 0], [2.8, 0], [5.2, 0]];
export const TREES = [[-8.4, -3.0, 'palem', 0.8], [10.3, 2.9, 'tabebuya', 0.7]];
export const TEXT = {
  line1: 'PURA AGUNG WIRA SATYA BHUANA',
  line2: 'Ngenteg Linggih, Purnama Kesanga, 18 Pebruari 1992',
};
export const STEPS = 5;

export const inCourt = (x, z, m = 0) => x >= COURT.x0 + m && x <= COURT.x1 - m && z >= COURT.z0 + m && z <= COURT.z1 - m;
/* world-space bounding rect [minX, maxX, minZ, maxZ] of a local rect */
export const worldRect = (r, m = 0) => {
  const a = world(r.x0 - m, r.z0 - m), b = world(r.x1 + m, r.z1 + m);
  return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
};
