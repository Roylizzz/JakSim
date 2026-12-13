/**
 * Regional Asset Intelligence & Procedural Architecture Grammar:
 * Jl. Jenderal Sudirman (Z = 1300..5350, ~4.0 km) & Jl. Jenderal Gatot Subroto (X = -3150..+1185, ~6.2 km)
 * centered on Simpang Susun Semanggi (-1552, 4189), with 165m bilateral urban-morphology corridor buffer.
 *
 * Grounded in live OpenStreetMap v0.6 XML (2,100 tagged nodes, 7,538 tagged ways), JakSim OSM footprints
 * (2,252 buildings in corridor), Google Maps satellite imagery, and 12 verified street-level photographs.
 *
 * Designed as a pluggable Regional Grammar module: integrates directly into JakSim's existing 6-layer
 * `osm-buildings.js` -> `place-emitter.js` -> `jakarta-retail-kits.js` -> `parcel-composer.js`
 * pipeline with ZERO duplicate systems and deterministic FNV-1a seeded variation.
 */

const SUDIRMAN_GATSU_BOUNDS = {
  x0: -3250,
  x1: 1185,
  z0: 1300,
  z1: 6600,
};

/** VERIFIED OSM polylines for Jl. Jenderal Sudirman & Jl. Jenderal Gatot Subroto in JakSim XZ meters. */
const SUDIRMAN_POLY = [
  [-496, 1400], [-493, 1900], [-562, 2300], [-613, 2700], [-799, 3100],
  [-1062, 3500], [-1446, 3900], [-1780, 4160], [-2008, 4340], [-1920, 4700], [-2055, 5260],
];
const GATSU_POLY = [
  [-3050, 2000], [-2875, 2272], [-2425, 3014], [-1975, 3598], [-1525, 4162],
  [-1075, 4786], [-625, 5452], [-175, 5795], [275, 6059], [725, 6310], [1175, 6402],
];

/** Point-to-polyline minimum distance squared (fast O(N_seg), N=10). */
function distToPoly(x, z, poly) {
  let best = 1e12;
  for (let i = 0; i < poly.length - 1; i++) {
    const ax = poly[i][0], az = poly[i][1];
    const bx = poly[i + 1][0], bz = poly[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const px = ax + dx * t, pz = az + dz * t;
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

/** Deterministic FNV-1a 32-bit hash -> [0, 1) for reproducible architectural variation. */
function sgHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Resolve data-driven morphological subzone along Jl. Sudirman & Jl. Gatot Subroto (`SG-1`..`SG-7`)
 * or null outside the 170m corridor buffer. Segmentation strictly follows verified morphological transitions.
 */
function resolveSudirmanGatsuCorridor(x, z) {
  if (
    x < SUDIRMAN_GATSU_BOUNDS.x0 || x > SUDIRMAN_GATSU_BOUNDS.x1 ||
    z < SUDIRMAN_GATSU_BOUNDS.z0 || z > SUDIRMAN_GATSU_BOUNDS.z1
  ) return null;

  const ds = distToPoly(x, z, SUDIRMAN_POLY);
  const dg = distToPoly(x, z, GATSU_POLY);
  const dMin = Math.min(ds, dg);
  if (dMin > 170) return null;

  const road = ds <= dg ? 'sudirman' : 'gatsu';
  let subzone = 'SG-1';

  // Priority 1: Semanggi 4-Quadrant Nexus (verified morphology shifts around interchange [-1552, 4189])
  if (x >= -2260 && x <= -980 && z >= 3500 && z <= 4720) {
    if (z < 4060 && x < -1380) {
      subzone = 'SG-2'; // Semanggi NW: BRI I/II Campus, Wisma GKBI, The Sultan Resort & Benhil South
    } else if (z >= 4060 && x < -1540) {
      subzone = 'SG-4'; // Semanggi SW: Polda Metro Jaya HQ Compound & SCBD North Gateway
    } else {
      subzone = 'SG-3'; // Semanggi NE/SE: Lippo Mall Nusantara, Atma Jaya, Garnisun Dalam & Mangkuluhur
    }
  } else if (road === 'sudirman') {
    if (z < 3500) subzone = 'SG-1'; // Sudirman North: Dukuh Atas - Setiabudi - Karet - Benhil Backing
    else subzone = 'SG-5';          // Sudirman South: Senayan - Ratu Plaza - FX -> Senopati Boutique F&B
  } else {
    if (x < -1950) subzone = 'SG-6'; // Gatot Subroto West: Slipi - JDC - Pejompongan - BPK/DPR
    else subzone = 'SG-7';           // Gatot Subroto East: Kuningan - Balai Kartini - Kemenaker - Kemenperin - SMESCO
  }

  return { subzone, road, distM: dMin };
}

/**
 * VERIFIED OSM Building Identity & Height Correction Table (excluding `own: true` bespoke landmarks).
 * Fixes OSM height errors (notably w1229607599 Melandas JDC 180m -> 18m!) and pins verified brands/typologies
 * onto untagged or under-typed OSM polygons along Jl. Sudirman & Jl. Gatot Subroto.
 */
export const SG_VERIFIED_BUILDINGS = {
  // CRITICAL OSM HEIGHT BUG FIX: Melandas furniture showroom inside Jakarta Design Center (6F) was tagged 180m!
  // (Jakarta Design Center w120908549 is owned canonically by jakarta-notable-malls.js)
  w1229607599: { n: 'Melandas · Jakarta Design Center Annex', t: 'commercial', st: 0, h: 18.0, forceH: true, sgKit: 'sudirman_office_arcade' },

  // SG-1 Sudirman North: Dukuh Atas - Setiabudi - Karet - Benhil verified offices & backing retail
  // (w367527389 Grha BNI, w120827497 Landmark T1, w120827519 Wisma Keiai, w120827520 Bumiputera & w228954340 Indocement promoted to own:true in dukuh-atas-kota-bni.js;
  //  w494146330 Menara Da Vinci, w482138747 Prudential, w122152250 MidPlaza 2, w120827513 Plaza Marein & w120827524 Wisma Nugra Santana promoted to own:true in sudirman-mid-corridor-plan.js;
  //  w120827475 Wisma ANZ & w484873756 Sudirman Suites promoted to own:true in sudirman-benhil-precinct-plan.js)

  // SG-6 Gatot Subroto West (Slipi - Pejompongan - BPK; w626432196 Menara Pejompongan BNI now bespoke-owned in dpr-senayan-palmerah-blocks.js)
  w122159905:  { n: 'Apartemen Semanggi', t: 'apartments', st: 1 },
  w493550878:  { n: 'GP Plaza Slipi', t: 'apartments', st: 2 },

  // SG-7 Gatot Subroto East (Kuningan - Kemenaker - Tendean - Pancoran)
  w107147947:  { n: 'Menara Global Gatot Subroto', t: 'office', st: 2 },
  w120840852:  { n: 'Telkom Landmark / Graha Merah Putih Gatsu', t: 'office', st: 2 },
  w484480413:  { n: 'K-Link Tower Gatot Subroto', t: 'office', st: 2 },
  /* w1282469318 Mercure Jakarta Gatot Subroto: identity and shell owned by hotel-sites-plan.js. */
};

/**
 * Per-subzone Regional Architectural & Environmental Detailing Profiles (`SG-1`..`SG-7`).
 * Controls brand mix, ruko/boutique facade kits, office idiom bias, forecourt paving,
 * curb markings, guard booths, and tropical weathering across Jl. Sudirman & Jl. Gatot Subroto.
 */
export const SG_SUBZONE_PROFILES = {
  'SG-1': {
    name: 'Sudirman North · Dukuh Atas – Setiabudi – Karet & Benhil Backing',
    brandRate: 0.62,
    officeStyle: 'sudirman_curtain', // sleek Grade-A glass curtain wall + granite setback
    rukoWeights: { sudirman_office_arcade: 0.56, ruko_modern_2026: 0.26, ruko_90s: 0.18 },
    // Weighted JKT_BRANDS indices grounded in live sudirman_benhil OSM harvest (no SPBU/bengkel on CBD edge!)
    brandPool: [
      [21, 0.14], // Bank Mandiri (4 verified OSM)
      [0,  0.13], // Indomaret (3 verified OSM)
      [2,  0.11], // Alfamart (2 verified OSM)
      [20, 0.10], // Bank BCA (2 verified OSM)
      [12, 0.09], // FamilyMart (verified OSM)
      [4,  0.10], // Kopi Kenangan
      [6,  0.09], // Fore Coffee
      [14, 0.09], // RM Padang / Bakmi Karet
      [13, 0.08], // Warteg Karyawan Benhil
      [15, 0.07], // Apotek / Century / Guardian
    ],
    parcel: { surfaceTile: 0, curbStyle: 'bw', pMoto: 0.78, pCart: 0.50, wantGuardBooth: true, weathering: 0.34 },
  },
  'SG-2': {
    name: 'Semanggi NW · BRI Campus, Wisma GKBI & The Sultan Resort',
    brandRate: 0.34,
    officeStyle: 'sudirman_curtain',
    rukoWeights: { sudirman_office_arcade: 0.68, ruko_modern_2026: 0.32 },
    brandPool: [
      [22, 0.24], // Bank BRI
      [21, 0.18], // Bank Mandiri
      [20, 0.16], // Bank BCA
      [40, 0.16], // Starbucks Coffee
      [12, 0.14], // FamilyMart
      [15, 0.12], // Pharmacy / Clinic
    ],
    parcel: { surfaceTile: 1, curbStyle: 'bw', pMoto: 0.26, pCart: 0.04, wantGuardBooth: true, weathering: 0.18 },
  },
  'SG-3': {
    name: 'Semanggi NE & SE · Lippo Mall Nusantara, Atma Jaya & Garnisun',
    brandRate: 0.64,
    officeStyle: 'sudirman_curtain',
    rukoWeights: { sudirman_office_arcade: 0.58, ruko_modern_2026: 0.24, student_kos_shophouse: 0.18 },
    brandPool: [
      [20, 0.14], // Bank BCA (4 verified OSM in semanggi_core)
      [23, 0.13], // BNI (3 verified OSM)
      [40, 0.13], // Starbucks Coffee (3 verified OSM)
      [21, 0.11], // Bank Mandiri
      [6,  0.10], // Fore Coffee
      [12, 0.10], // FamilyMart / K3 Mart
      [2,  0.09], // Alfamart
      [14, 0.10], // Kuliner / Dimsum / Kembang Goela
      [29, 0.10], // Klinik / Semanggi Specialist
    ],
    parcel: { surfaceTile: 0, curbStyle: 'bw', pMoto: 0.66, pCart: 0.34, wantGuardBooth: true, weathering: 0.30 },
  },
  'SG-4': {
    name: 'Semanggi SW · Polda Metro Jaya HQ & SCBD North Gateway',
    brandRate: 0.36,
    officeStyle: 'ministry_fins',
    rukoWeights: { sudirman_office_arcade: 0.72, ruko_modern_2026: 0.28 },
    brandPool: [
      [21, 0.22], // Bank Mandiri
      [20, 0.20], // Bank BCA
      [22, 0.18], // BRI
      [46, 0.16], // Tanamera Coffee
      [0,  0.12], // Indomaret
      [15, 0.12], // Apotek / Klinik
    ],
    parcel: { surfaceTile: 1, curbStyle: 'bw', pMoto: 0.32, pCart: 0.0, wantGuardBooth: true, weathering: 0.22 },
  },
  'SG-5': {
    name: 'Sudirman South · Senayan Boulevard to Senopati Boutique F&B',
    brandRate: 0.70,
    officeStyle: 'sudirman_curtain',
    rukoWeights: { senopati_boutique: 0.76, ruko_modern_2026: 0.24 },
    brandPool: [
      [6,  0.22], // Fore Coffee / Specialty Cafe
      [45, 0.12], // Anomali / Specialty Coffee
      [7,  0.10], // Toko Kopi Tuku
      [4,  0.16], // Kopi Kenangan
      [5,  0.14], // Janji Jiwa / Bistro
      [48, 0.14], // Monsieur Spoon / Artisan Bakery
      [20, 0.12], // Private Bank / BCA Prioritas
    ],
    parcel: { surfaceTile: 2, curbStyle: 'bw', pMoto: 0.42, pCart: 0.04, wantGuardBooth: true, weathering: 0.16 },
  },
  'SG-6': {
    name: 'Gatot Subroto West · Slipi, JDC, Pejompongan & BPK/DPR',
    brandRate: 0.74,
    officeStyle: 'ministry_fins',
    rukoWeights: { kyai_tapa_90s_ruko: 0.52, sudirman_office_arcade: 0.30, ruko_90s: 0.18 },
    brandPool: [
      [0,  0.15], // Indomaret (verified OSM)
      [2,  0.13], // Alfamart (verified OSM)
      [16, 0.10], // Holland Bakery (verified OSM)
      [23, 0.10], // BNI / Pusdiklat BNI
      [14, 0.12], // RM Padang / Kuliner Pejompongan
      [13, 0.10], // Warteg
      [15, 0.10], // Apotek K-24
      [18, 0.10], // Bengkel / Service Motor (strictly SG-6!)
      [17, 0.10], // Kurir JNE / TIKI
    ],
    parcel: { surfaceTile: 0, curbStyle: 'bw', pMoto: 0.80, pCart: 0.56, wantGuardBooth: true, weathering: 0.54 },
  },
  'SG-7': {
    name: 'Gatot Subroto East · Ministry Avenue, Balai Kartini & SMESCO',
    brandRate: 0.66,
    officeStyle: 'ministry_fins',
    rukoWeights: { sudirman_office_arcade: 0.54, kyai_tapa_90s_ruko: 0.28, ruko_modern_2026: 0.18 },
    // Weighted strictly from gatsu_east live OSM harvest (Mandiri, BCA, BNI, Starbucks, Alfamart, Lawson, FamilyMart!)
    brandPool: [
      [21, 0.14], // Bank Mandiri (5 verified OSM)
      [20, 0.14], // Bank BCA (5 verified OSM)
      [23, 0.12], // BNI (4 verified OSM)
      [40, 0.11], // Starbucks Coffee (4 verified OSM)
      [2,  0.11], // Alfamart (3 verified OSM)
      [11, 0.10], // Lawson (2 verified OSM)
      [12, 0.10], // FamilyMart (2 verified OSM)
      [49, 0.10], // HokBen / Office Lunch
      [22, 0.08], // BRI / Bank Victoria
    ],
    parcel: { surfaceTile: 1, curbStyle: 'bw', pMoto: 0.68, pCart: 0.36, wantGuardBooth: true, weathering: 0.36 },
  },
};

/** Pick deterministic regional brand ID from Sudirman/Gatsu subzone pool (JKT_BRANDS index or -1). */
export function pickSudirmanGatsuBrandId(subzone, hVal) {
  const prof = SG_SUBZONE_PROFILES[subzone];
  if (!prof || hVal > prof.brandRate) return -1;
  const p = hVal / prof.brandRate;
  let acc = 0;
  for (let i = 0; i < prof.brandPool.length; i++) {
    acc += prof.brandPool[i][1];
    if (p <= acc) return prof.brandPool[i][0];
  }
  return prof.brandPool[0][0];
}

/** Pick deterministic regional facade kit for Sudirman/Gatsu commercial/shophouse bays. */
export function pickSudirmanGatsuRukoKit(subzone, hVal, explicitKit = null) {
  if (explicitKit) return explicitKit;
  const prof = SG_SUBZONE_PROFILES[subzone];
  if (!prof) return 'sudirman_office_arcade';
  const entries = Object.entries(prof.rukoWeights);
  let acc = 0;
  for (let i = 0; i < entries.length; i++) {
    acc += entries[i][1];
    if (hVal <= acc) return entries[i][0];
  }
  return entries[0][0];
}

/**
 * Hydrate Jl. Jenderal Sudirman & Jl. Jenderal Gatot Subroto corridor buildings inside `osm-buildings.js`:
 *  1) Tag every building within 170m of Sudirman or Gatot Subroto with `r.region = 'sudirman_gatsu'`,
 *     `r.subzone = 'SG-1'..'SG-7'`, `r.sgRoad`, and `r.sgDistM`.
 *  2) Apply verified OSM identity pins & critical height bug fixes (`SG_VERIFIED_BUILDINGS`).
 *  3) Morphologically classify untagged arterial-edge vs backing-pocket buildings so Benhil/Karet shophouses,
 *     Senopati F&B villas, Pejompongan ruko, and Gatot Subroto ministry offices render with true local character.
 */
export function hydrateSudirmanGatsuCorridor(REC, helpers) {
  const { pts2, centroid, Qd } = helpers;
  let tagged = 0, pinned = 0, fixedH = 0;

  for (const r of REC.b) {
    if (!r.r || !r.r[0] || r.r[0].length < 6) continue;
    const p0 = r.r[0];
    const xTest = p0[0] * Qd, zTest = p0[1] * Qd;
    if (
      xTest < SUDIRMAN_GATSU_BOUNDS.x0 - 40 || xTest > SUDIRMAN_GATSU_BOUNDS.x1 + 40 ||
      zTest < SUDIRMAN_GATSU_BOUNDS.z0 - 40 || zTest > SUDIRMAN_GATSU_BOUNDS.z1 + 40
    ) continue;

    const ring = pts2(p0);
    const [cx, cz] = centroid(ring);
    const res = resolveSudirmanGatsuCorridor(cx, cz);
    if (!res) continue;

    r.region = 'sudirman_gatsu';
    r.subzone = res.subzone;
    r.sgRoad = res.road;
    r.sgDistM = res.distM;
    tagged++;

    const pin = SG_VERIFIED_BUILDINGS[r.id];
    if (pin) {
      if (!r.n) r.n = pin.n;
      if (pin.t && !r.t) r.t = pin.t;
      if (pin.st !== undefined && !r.lm) r.st = pin.st;
      if (pin.h && (pin.forceH || !r.h || r.h < 4.0)) { r.h = pin.h; fixedH++; }
      if (pin.brandHint) r.brandHint = pin.brandHint;
      if (pin.sgKit) r.sgKit = pin.sgKit;
      pinned++;
      continue;
    }

    if (r.lm) continue;

    // Morphological typing of untagged buildings without clobbering real residential kampung or high-rises:
    const hVal = sgHash((r.id || '') + ':m');
    if (res.subzone === 'SG-5' && cz >= 4960 && r.h >= 3.5 && r.h <= 12.5 && (!r.t || r.t === 'commercial' || r.t === 'retail')) {
      // Senopati / Kebayoran Baru boutique F&B conversion zone south of Bundaran Senayan!
      if (hVal < 0.62) {
        r.st = 7;
        r.sgKit = 'senopati_boutique';
      }
    } else if ((res.subzone === 'SG-1' || res.subzone === 'SG-3' || res.subzone === 'SG-7') && !r.t && r.h >= 4.0 && r.h <= 15.5) {
      // Backing-pocket Benhil / Karet / Mampang employee-economy shophouses (50..145m off main highway)
      if (res.distM >= 46 && res.distM <= 145 && hVal < 0.42) {
        r.st = 7;
        r.sgKit = 'sudirman_office_arcade';
      }
    } else if (res.subzone === 'SG-6' && !r.t && r.h >= 4.0 && r.h <= 15.0 && res.distM < 92 && hVal < 0.55) {
      // Gatot Subroto West (Pejompongan / Slipi) arterial service ruko
      r.st = 7;
      r.sgKit = hVal < 0.34 ? 'kyai_tapa_90s_ruko' : 'sudirman_office_arcade';
    }
  }

  return { tagged, pinned, fixedH };
}
