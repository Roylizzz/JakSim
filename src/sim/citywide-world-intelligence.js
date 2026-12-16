/**
 * Citywide Spatial Intelligence, Semantic Affordance Registry, Stitched Multi-Layer SemanticNavGraph
 * & Persistent Urban Citizen Kernel (JakSim).
 *
 * Pure ES module (zero Three.js dependency, zero Math.random()) — executes identically in live runtime
 * (`trains-peds-life.js`, `traffic.js`, `citizen-ledger.js`) and deterministic citywide Node tests.
 *
 * Structural guarantees:
 *   1. ZERO arbitrary global portal caps and ZERO dense-cell stride-subsampling skips.
 *      Indexes EVERY building in `MODB`, ALL ~150+ bespoke landmarks (`WORLD_B_EXTRA_BLDG` /
 *      `BESPOKE_DET_IDS`), and late-streamed West/South/future regions paired with JKP7 `PARCEL_STORE`
 *      into O(1) 256 m spatial cells + per-kind cell indices.
 *   2. Per-affordance runtime state (`destroyed`, `burning`, `contaminated`, true canopy `shelterRadius`
 *      clamped to `2.5..8.0 m`, and authoritative `occupants` Set) with `markDestroyed()` / `markBurning()` /
 *      `markContaminated()` / `resetDestruction()` returning displaced occupant IDs.
 *   3. Canonical `agent.arch ?? agent.archetype` resolution so all 9 Jakarta archetypes actually run
 *      distinct daily routines across every mosque, park, school, market, mall, office, and transit hub.
 *   4. Stitched Multi-Layer `SpatialNavGraph` (`buildSemanticWalkGraph`) unifying sidewalks, footways,
 *      service ways (9,389 komplek/apron roads), kampung alleys, multi-flight JPO stairs (preserving `midY`),
 *      TransJakarta `poly`+`obb`+`disc` halte decks, all underground+elevated+ground MRT/KRL/LRT station
 *      portals (excluding Tanah Abang depot, fixing Stasiun Juanda's 67-degree ramp!), underpasses,
 *      and crosswalks with live `blockedMask` & dynamic update/invalidate API.
 */

import {
  clamp,
  LAYER_UNDERPASS,
  LAYER_GROUND,
  LAYER_PLATFORM,
  LAYER_ELEVATED,
  ARCH_COMMUTER,
  ARCH_OFFICE,
  ARCH_STUDENT,
  ARCH_SHOPPER,
  ARCH_RESIDENT,
  ARCH_JOGGER,
  ARCH_NIGHTLIFE,
  ARCH_VENDOR,
  ARCH_STAFF,
  NAV_BLOCK_CRATER,
  NAV_BLOCK_COLLAPSE,
  NAV_BLOCK_ALL,
  SpatialNavGraph,
} from './unified-agent-kernel.js';

/* Semantic Affordance Categories covering every Jakarta urban function */
export const AFF_HOME       = 'home';
export const AFF_APARTMENT  = 'apartment';
export const AFF_RUKO       = 'ruko';
export const AFF_OFFICE     = 'office';
export const AFF_MALL       = 'mall';
export const AFF_MARKET     = 'market';
export const AFF_CAFE       = 'cafe';
export const AFF_MINIMARKET = 'minimarket';
export const AFF_SCHOOL     = 'school';
export const AFF_HOSPITAL   = 'hospital';
export const AFF_MOSQUE     = 'mosque';
export const AFF_CIVIC      = 'civic';
export const AFF_PARK       = 'park';
export const AFF_HALTE      = 'halte';
export const AFF_STATION    = 'station';
export const AFF_PKL        = 'pkl';
export const AFF_SPBU       = 'spbu';

export const MIN_SHELTER_RADIUS_M = 2.5;
export const MAX_SHELTER_RADIUS_M = 8.0;
export const MAX_STAIR_SLOPE = 0.62; // ~31.8 deg max pedestrian stair/escalator slope

/* Real Jakarta Opening Hours [openHour, closeHour] (24h WIB; close > 24 wraps past midnight) */
export const AFFORDANCE_HOURS = {
  [AFF_HOME]:       [0, 24],
  [AFF_APARTMENT]:  [0, 24],
  [AFF_RUKO]:       [7.5, 21.5],
  [AFF_OFFICE]:     [7.0, 19.5],
  [AFF_MALL]:       [10.0, 22.0],
  [AFF_MARKET]:     [5.0, 17.5],
  [AFF_CAFE]:       [7.0, 25.5],
  [AFF_MINIMARKET]: [0, 24],
  [AFF_SCHOOL]:     [6.2, 16.0],
  [AFF_HOSPITAL]:   [0, 24],
  [AFF_MOSQUE]:     [4.0, 21.5],
  [AFF_CIVIC]:      [7.5, 16.5],
  [AFF_PARK]:       [5.0, 22.0],
  [AFF_HALTE]:      [5.0, 24.0],
  [AFF_STATION]:    [4.5, 24.0],
  [AFF_PKL]:        [16.0, 26.0],
  [AFF_SPBU]:       [0, 24],
};

/**
 * Authoritative Jakarta passenger rail stations across Underground MRT (6), Elevated MRT (2),
 * Elevated LRT Jabodebek (4), Elevated KRL/KAI Viaduct (3), and At-Grade KRL/ARS (5).
 * Coordinates verified directly from `mrt-portals-plan.js`, `istora-arrival-plan.js`, and `station-commuter-sim.js`.
 * Explicitly excludes non-passenger Depo Lokomotif Tanah Abang.
 */
export const CANONICAL_RAIL_PORTALS = Object.freeze([
  /* 6 Underground MRT Jakarta Stations (street entrances -> concourse -5.5 m -> platform -11.5 m) */
  {
    id: 'mrt_bundaran_hi', name: 'Stasiun MRT Bundaran HI Bank Jakarta', mode: 'mrt', underground: true,
    x: -523.60, z: 1026.07, platX: -499.0, platZ: 912.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -523.60, z: 1026.07 },
      { ref: 'B', x: -534.20, z: 838.68 },
      { ref: 'C', x: -497.93, z: 1007.07 },
      { ref: 'D', x: -481.01, z: 955.30 },
      { ref: 'E', x: -481.97, z: 872.77 },
      { ref: 'F', x: -483.08, z: 801.56 },
    ],
  },
  {
    id: 'mrt_dukuh_atas', name: 'Stasiun MRT Dukuh Atas BNI', mode: 'mrt', underground: true,
    x: -574.57, z: 2020.43, platX: -524.0, platZ: 1899.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -574.57, z: 2020.43 },
      { ref: 'B', x: -554.13, z: 1936.10 },
      { ref: 'C', x: -538.89, z: 1858.84 },
      { ref: 'D', x: -537.45, z: 2016.14 },
      { ref: 'E', x: -511.01, z: 1864.83 },
    ],
  },
  {
    id: 'mrt_setiabudi', name: 'Stasiun MRT Setiabudi Astra', mode: 'mrt', underground: true,
    x: -696.15, z: 2865.30, platX: -645.0, platZ: 2814.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -696.15, z: 2865.30 },
      { ref: 'B', x: -666.21, z: 2789.32 },
      { ref: 'C', x: -654.46, z: 2911.69 },
      { ref: 'D', x: -603.06, z: 2777.04 },
    ],
  },
  {
    id: 'mrt_benhil', name: 'Stasiun MRT Bendungan Hilir', mode: 'mrt', underground: true,
    x: -1114.98, z: 3480.44, platX: -1059.0, platZ: 3473.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -1114.98, z: 3480.44 },
      { ref: 'B', x: -1057.14, z: 3432.36 },
      { ref: 'C', x: -1075.90, z: 3522.70 },
    ],
  },
  {
    id: 'mrt_istora', name: 'Stasiun MRT Istora Mandiri', mode: 'mrt', underground: true,
    x: -2172.44, z: 4307.39, platX: -2110.0, platZ: 4305.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -2172.44, z: 4307.39 },
      { ref: 'B', x: -2105.25, z: 4263.91 },
      { ref: 'C', x: -2141.19, z: 4354.79 },
      { ref: 'D', x: -2006.07, z: 4258.96 },
    ],
  },
  {
    id: 'mrt_senayan', name: 'Stasiun MRT Senayan Mastercard', mode: 'mrt', underground: true,
    x: -2821.87, z: 4769.80, platX: -2770.0, platZ: 4767.0, yGround: 0.24, yConcourse: -5.5, yPlat: -11.5,
    entrances: [
      { ref: 'A', x: -2821.87, z: 4769.80 },
      { ref: 'B', x: -2742.41, z: 4709.34 },
      { ref: 'C', x: -2773.03, z: 4804.26 },
      { ref: 'D', x: -2728.65, z: 4770.06 },
    ],
  },
  /* 2 Elevated MRT Stations */
  { id: 'mrt_asean',  name: 'Stasiun MRT ASEAN',        x: -3204,   z: 6079,   platX: -3218,   platZ: 6079,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  { id: 'mrt_blokm',  name: 'Stasiun MRT Blok M BCA',   x: -3242,   z: 6720,   platX: -3257,   platZ: 6720,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  /* 4 Elevated LRT Jabodebek Stations */
  { id: 'lrt_dukuh',  name: 'Stasiun LRT Dukuh Atas',   x: -209,    z: 2334,   platX: -209,    platZ: 2348,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_setia',  name: 'Stasiun LRT Setiabudi',    x: 282,     z: 2838,   platX: 297,     platZ: 2838,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_rasuna', name: 'Stasiun LRT Rasuna Said',  x: 510,     z: 4208,   platX: 525,     platZ: 4208,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_kuning', name: 'Stasiun LRT Kuningan',     x: 615,     z: 5002,   platX: 630,     platZ: 5002,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  /* 3 Elevated KRL / KAI Viaduct Stations (Juanda auto-switches to multi-flight mezzanine <= 32 deg!) */
  { id: 'juanda',     name: 'Stasiun Juanda',           x: 316.6,   z: -1842,  platX: 320.8,   platZ: -1842,  yGround: 0.24, yPlat: 10.15, mode: 'krl' },
  { id: 'gambir',     name: 'Stasiun Gambir',           x: 322.0,   z: -778,   platX: 341.9,   platZ: -778,   yGround: 0.24, yPlat: 10.15, mode: 'kai' },
  { id: 'gondangdia', name: 'Stasiun Gondangdia',       x: 554.0,   z: 271,    platX: 570.5,   platZ: 271,    yGround: 0.24, yPlat: 10.15, mode: 'krl' },
  /* 5 At-Grade KRL / ARS Stations */
  { id: 'tanah_abang', name: 'Stasiun Tanah Abang Baru', x: -1811.5, z: -25.5,  platX: -1856.0, platZ: -25.5,  yGround: 0.24, yPlat: 1.15, mode: 'krl' },
  { id: 'karet',       name: 'Stasiun Karet',            x: -1266,   z: 1894,   platX: -1266,   platZ: 1909,   yGround: 0.24, yPlat: 1.35, mode: 'krl' },
  { id: 'bni_city',    name: 'Stasiun BNI City',         x: -794,    z: 1986,   platX: -794,    platZ: 2002,   yGround: 0.24, yPlat: 1.35, mode: 'ars' },
  { id: 'sudirman',    name: 'Stasiun Sudirman',         x: -400,    z: 2070,   platX: -400,    platZ: 2087,   yGround: 0.24, yPlat: 1.35, mode: 'krl' },
  { id: 'palmerah',    name: 'Stasiun Palmerah',         x: -3324,   z: 2622,   platX: -3338,   platZ: 2634,   yGround: 0.24, yPlat: 1.35, mode: 'krl' },
]);

/**
 * Returns true if a rail record is a non-passenger locomotive/rolling-stock depot
 * (e.g. Depo Lokomotif Tanah Abang) and MUST be excluded from passenger portals.
 */
export function isDepotStation(st) {
  if (!st) return true;
  if (st.kind === 'depot' || st.mode === 'depot') return true;
  const n = String(st.name || st.id || '');
  return /\b(?:depo|depot|dipo)\b/i.test(n);
}

/**
 * Canonical archetype accessor fixing the `p.arch` vs `agent.archetype` mismatch across runtime PEDS
 * and deterministic tests.
 */
export function getAgentArchetype(agent) {
  if (!agent) return ARCH_COMMUTER;
  if (typeof agent.arch === 'number' && Number.isFinite(agent.arch)) return agent.arch;
  if (typeof agent.archetype === 'number' && Number.isFinite(agent.archetype)) return agent.archetype;
  return ARCH_COMMUTER;
}

function getDisasterSeverity(wCtx) {
  if (!wCtx) return 0;
  return Number.isFinite(wCtx.disasterSeverity) ? wCtx.disasterSeverity : (wCtx.disaster || 0);
}

function getRainIntensity(wCtx) {
  if (!wCtx) return 0;
  return Number.isFinite(wCtx.rainIntensity) ? wCtx.rainIntensity : (wCtx.rain || 0);
}

export function isAffordanceOpen(kindOrItem, hour, wCtx = null) {
  let kind = kindOrItem;
  if (kindOrItem && typeof kindOrItem === 'object') {
    if (kindOrItem.destroyed || kindOrItem.burning || kindOrItem.contaminated) return false;
    kind = kindOrItem.kind;
  }
  const dis = getDisasterSeverity(wCtx);
  if (dis > 0.65 && (kind === AFF_PARK || kind === AFF_PKL)) return false;
  const hrs = AFFORDANCE_HOURS[kind];
  if (!hrs) return true;
  const h = ((hour % 24) + 24) % 24;
  if (hrs[0] === 0 && hrs[1] === 24) return true;
  if (hrs[1] > 24) return h >= hrs[0] || h <= (hrs[1] - 24);
  return h >= hrs[0] && h <= hrs[1];
}

/**
 * True canopy / architectural overhang radius in meters (strictly clamped to 2.5..8.0 m).
 * Prevents the old 22 m open-rain freeze bug where pedestrians halted far out in open streets.
 */
export function computeTrueShelterRadius(kind, hasShelter, area = 80, requested = 0) {
  if (!hasShelter) return 0;
  if (Number.isFinite(requested) && requested > 0) {
    return clamp(requested, MIN_SHELTER_RADIUS_M, MAX_SHELTER_RADIUS_M);
  }
  const aSqrt = Math.sqrt(Math.max(16, area || 80));
  if (kind === AFF_MALL || kind === AFF_STATION) return clamp(5.5 + aSqrt * 0.04, 5.5, MAX_SHELTER_RADIUS_M);
  if (kind === AFF_SPBU) return clamp(6.0, 5.0, MAX_SHELTER_RADIUS_M);
  if (kind === AFF_HALTE) return clamp(5.2, 4.0, 6.8);
  if (kind === AFF_HOSPITAL || kind === AFF_OFFICE || kind === AFF_CIVIC) return clamp(3.8 + aSqrt * 0.03, 3.8, 6.5);
  if (kind === AFF_PKL) return MIN_SHELTER_RADIUS_M;
  return clamp(2.8 + aSqrt * 0.025, MIN_SHELTER_RADIUS_M, 5.0);
}

/**
 * Classify any Jakarta building into an exact semantic affordance kind using JKP7 `PARCEL_STORE`
 * metadata (`civicKind`, `inferredTyp`, `placeName`) + OSM name/type/height (zero hardcoded hotspot list!).
 */
export function classifyBuildingAffordance(rec, parcel = null) {
  const ck = parcel ? (parcel.civicKind || 0) : 0;
  const typ = parcel ? (parcel.inferredTyp || 0) : 0;
  const name = (parcel?.placeName || rec?.n || rec?.name || '').trim();
  const osmT = (rec?.t || '').toLowerCase();
  const h = rec?.h || parcel?.enrichedHeightM || 7;

  /* 1) Explicit JKP7 civicKind takes highest precedence */
  if (ck === 10) return AFF_MOSQUE;
  if (ck === 5 || ck === 3 || ck === 4) return AFF_HOSPITAL;
  if (ck === 8 || ck === 9) return AFF_SCHOOL;
  if (ck === 13) return AFF_MARKET;
  if (ck === 16) return AFF_MINIMARKET;
  if (ck === 14) return AFF_SPBU;
  if (ck === 1 || ck === 2 || ck === 6 || ck === 7 || ck === 11 || ck === 12 || ck === 15) return AFF_CIVIC;

  /* 1.5) Hard exclusions for non-passenger utility/pump/depot structures before name heuristics */
  if (osmT === 'pumping_station' || /\b(?:pompa|pumping|substation|gardu|depo|depot|dipo)\b/i.test(name)) {
    return AFF_CIVIC;
  }

  /* 2) Place / OSM name semantics (check specific F&B / QSR / minimarket brands BEFORE generic Mall/Sarinah
        so "Gedung Jaya · McDonald's Thamrin Jaya (Perempatan Sarinah)" classifies as AFF_CAFE, not AFF_MALL!) */
  if (name) {
    if (/Masjid|Musholla|Mushola|Istiqlal|Al-Azhar/i.test(name)) return AFF_MOSQUE;
    if (/Stasiun|MRT|LRT|Terminal/i.test(name)) return AFF_STATION;
    if (/Halte/i.test(name) || osmT === 'transportation') return AFF_HALTE;
    if (/Kopi|Coffee|Cafe|Kafe|Starbucks|Resto|Warung|Warteg|Bakery|McDonald|KFC|Solaria|Burger King|Pizza Hut|Subway|HokBen|Ramen|Sushi|Bistro/i.test(name)) return AFF_CAFE;
    if (/Alfamart|Indomaret|Lawson|FamilyMart|Circle K/i.test(name)) return AFF_MINIMARKET;
    if (/Pasar\b|PD Pasar|Pusat Grosir|Metro Tanah Abang|\bBlok [ABFG]\b/i.test(name)) return AFF_MARKET;
    if (/Mall|Mal |Plaza|^Sarinah\b|Gedung Sarinah|Mall Sarinah|Grand Indonesia|Central Park|Senayan City|Pacific Place|ASHTA|M Bloc|FX|Taman Anggrek|Blok M Square|ITC|Kuningan City|Kota Kasablanka|Lotte|fX/i.test(name)) return AFF_MALL;
    if (/RS |RSUD|RSAB|Hospital|Klinik|Puskesmas/i.test(name)) return AFF_HOSPITAL;
    if (/SDN|SMPN|SMAN|SMK|Sekolah|Universitas|Kampus|Institut|Trisakti|UNTAR|Binus|Atma Jaya|UI /i.test(name)) return AFF_SCHOOL;
    if (/Apartemen|Apartment|Residence|Condominium|Rusun|Sudirman Park|Cosmo|Green Bay/i.test(name)) return AFF_APARTMENT;
    if (/Tower|Menara|Wisma|Graha|Gedung|Office|Bank|Hotel/i.test(name)) return AFF_OFFICE;
    if (/SPBU|Pertamina|Shell|BP-AKR/i.test(name)) return AFF_SPBU;
  }

  /* 3) OSM building type hint (helps bespoke landmarks without JKP7 overrides) */
  if (osmT === 'mosque' || osmT === 'place_of_worship') return AFF_MOSQUE;
  if (osmT === 'hospital' || osmT === 'clinic') return AFF_HOSPITAL;
  if (osmT === 'school' || osmT === 'university' || osmT === 'college') return AFF_SCHOOL;
  if (osmT === 'marketplace') return AFF_MARKET;
  if (osmT === 'train_station' || osmT === 'transportation') return AFF_STATION;
  if (osmT === 'retail' || osmT === 'mall' || osmT === 'commercial') return h >= 18 ? AFF_MALL : AFF_RUKO;
  if (osmT === 'office' || osmT === 'hotel') return AFF_OFFICE;
  if (osmT === 'apartments' || osmT === 'residential_tower') return AFF_APARTMENT;
  if (osmT === 'civic' || osmT === 'government' || osmT === 'public') return AFF_CIVIC;

  /* 4) JKP7 inferred typology (covers all 107,397 Jakarta buildings systematically!) */
  if (typ === 10) return AFF_STATION;
  if (typ === 7) return AFF_APARTMENT;
  if (typ === 6 || typ === 8) return AFF_OFFICE;
  if (typ === 4) return AFF_RUKO;
  if (typ === 5) return h >= 18 ? AFF_MALL : AFF_RUKO;
  if (typ === 9) return AFF_CIVIC;
  if (typ === 1 || typ === 2 || typ === 3) return AFF_HOME;

  /* 5) Fallback from building height & footprint */
  if (h >= 34) return AFF_OFFICE;
  if (h >= 16) return AFF_RUKO;
  return AFF_HOME;
}

/**
 * Compute exact street-facing doorway entrance coordinates `(ex, ez, outX, outZ)` from a building's
 * polygon `ring` and canonical JKP7 `frontEdge` index (never blindly uses centroid!).
 */
export function computeBuildingEntrance(ring, frontEdgeIdx = 0, centroid = null) {
  if (!ring || ring.length < 3) {
    const cx = centroid ? centroid[0] : 0, cz = centroid ? centroid[1] : 0;
    return { x: cx, z: cz, outX: 0, outZ: 1, yaw: 0 };
  }
  let cx = 0, cz = 0;
  for (let i = 0; i < ring.length; i++) { cx += ring[i][0]; cz += ring[i][1]; }
  cx /= ring.length; cz /= ring.length;

  const idx = (frontEdgeIdx >= 0 && frontEdgeIdx < ring.length) ? frontEdgeIdx : 0;
  const a = ring[idx];
  const b = ring[(idx + 1) % ring.length];
  const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  let nx = -dz / len, nz = dx / len;
  /* Ensure normal points OUTWARD away from building centroid */
  if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
  /* Place doorway threshold 0.65 m outside facade face */
  return {
    x: mx + nx * 0.65,
    z: mz + nz * 0.65,
    outX: nx,
    outZ: nz,
    yaw: Math.atan2(-nz, nx),
  };
}

/**
 * Idempotent spatial-keyed anchor registration helpers shared by bespoke landmarks
 * (`thamrin-jaya.js`, `wahid-hasyim.js`, `sarinah-*.js`) and procedural `PlaceStreamer`
 * cells (`cafePatioCluster`, `bistro`, `wartegBenchTable`, `guardBooth`, `atmBooth`, etc.).
 * Safe across LRU cell evict+re-emit and streaming waves: zero duplicate anchors!
 */
export function registerWorldSeat(ctx, raw) {
  const wa = ctx?.WORLD_ANCHORS;
  if (!wa || !raw || !Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  const y = Number.isFinite(raw.y) ? raw.y : 0.24;
  if (!wa._seatKeys) wa._seatKeys = new Set();
  const key = `${Math.round(raw.x * 4)},${Math.round(y * 4)},${Math.round(raw.z * 4)}`;
  if (wa._seatKeys.has(key)) return false;
  wa._seatKeys.add(key);
  if (!wa.seats) wa.seats = [];
  wa.seats.push({
    x: raw.x,
    y,
    z: raw.z,
    yaw: Number.isFinite(raw.yaw) ? raw.yaw : (Number.isFinite(raw.dir) ? raw.dir : 0),
    kind: raw.kind || 'bench',
    tableId: raw.tableId || '',
    tableX: Number.isFinite(raw.tableX) ? raw.tableX : raw.x,
    tableZ: Number.isFinite(raw.tableZ) ? raw.tableZ : raw.z,
    venueOsmId: raw.venueOsmId || '',
    elevated: Boolean(raw.elevated || y > 1.25),
    occ: -1,
  });
  wa._anchorsVersion = (wa._anchorsVersion || 0) + 1;
  return true;
}

export function registerWorldInteraction(ctx, raw) {
  const wa = ctx?.WORLD_ANCHORS;
  if (!wa || !raw || !Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  const kind = raw.kind || 'poi';
  const y = Number.isFinite(raw.y) ? raw.y : 0.24;
  if (!wa._interKeys) wa._interKeys = new Set();
  const key = `${kind}:${Math.round(raw.x * 2)},${Math.round(y * 2)},${Math.round(raw.z * 2)}`;
  if (wa._interKeys.has(key)) return false;
  wa._interKeys.add(key);
  if (!wa.interactions) wa.interactions = [];
  wa.interactions.push({
    kind,
    x: raw.x,
    y,
    z: raw.z,
    yaw: Number.isFinite(raw.yaw) ? raw.yaw : 0,
    capacity: Math.max(1, (raw.capacity ?? 2) | 0),
    venueOsmId: raw.venueOsmId || '',
    label: raw.label || '',
    occ: -1,
    occCount: 0,
  });
  if (kind === 'pkl_cart') {
    if (!wa.pklSpots) wa.pklSpots = [];
    wa.pklSpots.push({ x: raw.x, y, z: raw.z, yaw: raw.yaw || 0 });
  }
  wa._anchorsVersion = (wa._anchorsVersion || 0) + 1;
  return true;
}

export function registerWorldVenue(ctx, raw) {
  const wa = ctx?.WORLD_ANCHORS;
  if (!wa || !raw || !Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  const osmId = raw.osmId || `venue_${Math.round(raw.x)}_${Math.round(raw.z)}`;
  if (!wa._venueKeys) wa._venueKeys = new Set();
  if (wa._venueKeys.has(osmId)) return false;
  wa._venueKeys.add(osmId);
  if (!wa.venues) wa.venues = [];
  wa.venues.push({
    osmId,
    parentOsmId: raw.parentOsmId || '',
    x: raw.x,
    y: Number.isFinite(raw.y) ? raw.y : 0.24,
    z: raw.z,
    outX: Number.isFinite(raw.outX) ? raw.outX : 0,
    outZ: Number.isFinite(raw.outZ) ? raw.outZ : 1,
    yaw: Number.isFinite(raw.yaw) ? raw.yaw : Math.atan2(-(raw.outZ ?? 1), raw.outX ?? 0),
    kind: raw.kind || AFF_CAFE,
    name: raw.name || '',
    capacity: Math.max(4, (raw.capacity ?? 48) | 0),
    openH: Number.isFinite(raw.openH) ? raw.openH : 7,
    closeH: Number.isFinite(raw.closeH) ? raw.closeH : 22,
    patioX: Number.isFinite(raw.patioX) ? raw.patioX : NaN,
    patioZ: Number.isFinite(raw.patioZ) ? raw.patioZ : NaN,
    hasShelter: raw.hasShelter !== false,
    shelterRadius: Number.isFinite(raw.shelterRadius) ? raw.shelterRadius : 4.5,
  });
  wa._anchorsVersion = (wa._anchorsVersion || 0) + 1;
  return true;
}

/**
 * Normalize ANY seat record from street-furniture or landmarks into canonical `{ x, y, z, yaw, kind, occ, ... }`.
 * Preserves dining/table/venue metadata (`tableId`, `tableX`, `tableZ`, `venueOsmId`, `elevated`) for social groups & waiters!
 */
export function normalizeSeatAnchor(raw) {
  if (!raw || !Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return null;
  const y = Number.isFinite(raw.y) ? raw.y : 0.24;
  const yaw = Number.isFinite(raw.yaw) ? raw.yaw : (Number.isFinite(raw.dir) ? raw.dir : 0);
  const kind = raw.kind || 'bench';
  const dining = Boolean(
    raw.dining
    || kind === 'cafe_chair'
    || kind === 'patio_chair'
    || kind === 'terrace_chair'
    || kind === 'warteg_bench'
    || kind === 'warung'
    || kind === 'pkl'
  );
  return {
    x: raw.x,
    y,
    z: raw.z,
    yaw,
    kind,
    tableId: raw.tableId || '',
    tableX: Number.isFinite(raw.tableX) ? raw.tableX : raw.x,
    tableZ: Number.isFinite(raw.tableZ) ? raw.tableZ : raw.z,
    venueOsmId: raw.venueOsmId || '',
    elevated: Boolean(raw.elevated || y > 1.25),
    dining,
    occ: typeof raw.occ === 'number' ? raw.occ : -1,
  };
}

/**
 * Monomorphic AffordanceRecord class (single V8 hidden class for 108k+ Jakarta buildings).
 * Lazily allocates the authoritative `occupants` Set on first entry/access so empty buildings
 * consume zero extra Set heap while preserving 1:1 identity with `registry.occupants`.
 */
export class AffordanceRecord {
  constructor(id, opts) {
    this.id = id;
    this.osmId = opts.osmId || `aff_${id}`;
    this.x = opts.x;
    this.y = Number.isFinite(opts.y) ? opts.y : 0.24;
    this.z = opts.z;
    this.outX = opts.outX ?? 0;
    this.outZ = opts.outZ ?? 1;
    this.yaw = opts.yaw ?? 0;
    this.kind = opts.kind || AFF_HOME;
    this.name = opts.name || '';
    this.capacity = Math.max(2, (opts.capacity ?? 12) | 0);
    this.districtId = opts.districtId || 0;
    this.rdtrIdx = opts.rdtrIdx || 0;
    this.area = opts.area || 80;
    this.floors = Math.max(1, (opts.floors ?? 1) | 0);
    this.isBespoke = !!opts.isBespoke;
    this.openH = Number.isFinite(opts.openH) ? opts.openH : -1;
    this.closeH = Number.isFinite(opts.closeH) ? opts.closeH : -1;
    this.patioX = Number.isFinite(opts.patioX) ? opts.patioX : NaN;
    this.patioZ = Number.isFinite(opts.patioZ) ? opts.patioZ : NaN;
    this.parentOsmId = opts.parentOsmId || '';
    this.hasShelter = !!opts.hasShelter;
    this.shelterRadius = computeTrueShelterRadius(
      this.kind,
      this.hasShelter,
      this.area,
      opts.shelterRadius ?? opts.shelterR ?? 0,
    );
    /* Live disaster / hazard runtime state */
    this.destroyed = false;
    this.burning = false;
    this.contaminated = false;
    this.damageState = 0;
    this._occ = null;
  }

  get shelterR() {
    return this.shelterRadius;
  }

  set shelterR(v) {
    this.shelterRadius = this.hasShelter ? clamp(v || 0, MIN_SHELTER_RADIUS_M, MAX_SHELTER_RADIUS_M) : 0;
  }

  get occupants() {
    if (!this._occ) this._occ = new Set();
    return this._occ;
  }

  get occCount() {
    return this._occ ? this._occ.size : 0;
  }

  set occCount(_v) {
    /* Derived strictly from authoritative `occupants` Set */
  }
}

/**
 * Zero-Cap Spatially Partitioned Citywide Semantic Affordance Registry + Authoritative Occupancy
 * & Destruction State Ledger.
 * Indexes EVERY building (`MODB` + `WORLD_B_EXTRA_BLDG` bespoke landmarks + late-streamed regions),
 * park, transit stop/halte, rail station, and PKL spot across the entire Jakarta slab with ZERO
 * dense-cell stride-subsampling skips.
 */
export class CitywideAffordanceRegistry {
  constructor(cellSize = 256) {
    this.cellSize = cellSize;
    this.invCell = 1 / cellSize;
    this.items = [];                // AffordanceRecord[]
    this.byCell = new Map();        // cellKey -> number[] (item indices)
    this.byCellAndKind = new Map(); // kind -> Map<cellKey, number[]> (eliminates dense-cell skips!)
    this.sheltersByCell = new Map();// cellKey -> number[] (only shelter-bearing affordances)
    this.byKind = new Map();        // kind -> number[] (item indices)
    this.byOsmId = new Map();       // osmId -> item index
    /* Authoritative Indoor Occupancy Ledger */
    this.occupants = new Map();     // affordanceId -> Set<agentId> (exact same Set as item.occupants)
    this.agentInside = new Map();   // agentId -> affordanceId
    /* Interactive Parcel Anchors (guard_post, atm, parking_gate, ojol_pickup, pkl_cart, venue_counter) */
    this.interactions = [];
    this.interactionsByCell = new Map(); // cellKey -> number[]
    this._interSeen = new Set();
    /* Damaged / Burning / Contaminated affordances for O(damaged) reset */
    this._damagedIds = new Set();
    this.stats = {
      buildingsIndexed: 0,
      bespokeIndexed: 0,
      venuesIndexed: 0,
      interactionsIndexed: 0,
      parksIndexed: 0,
      transitIndexed: 0,
      pklIndexed: 0,
      depotsSkipped: 0,
      cellsActive: 0,
      totalEntries: 0,
      totalExits: 0,
      destroyedCount: 0,
      burningCount: 0,
      contaminatedCount: 0,
    };
  }

  _cellKey(cx, cz) {
    return ((cx + 2048) << 12) | ((cz + 2048) & 0xfff);
  }

  addAffordance({
    osmId = '',
    x,
    y = 0.24,
    z,
    outX = 0,
    outZ = 1,
    yaw = 0,
    kind = AFF_HOME,
    name = '',
    capacity = 12,
    districtId = 0,
    rdtrIdx = 0,
    area = 80,
    floors = 1,
    isBespoke = false,
    openH = -1,
    closeH = -1,
    patioX = NaN,
    patioZ = NaN,
    parentOsmId = '',
    hasShelter = false,
    shelterRadius = 0,
    shelterR = 0,
  }) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return -1;
    if (osmId && this.byOsmId.has(osmId)) return this.byOsmId.get(osmId);
    const id = this.items.length;
    const item = new AffordanceRecord(id, {
      osmId,
      x,
      y,
      z,
      outX,
      outZ,
      yaw,
      kind,
      name,
      capacity,
      districtId,
      rdtrIdx,
      area,
      floors,
      isBespoke,
      openH,
      closeH,
      patioX,
      patioZ,
      parentOsmId,
      hasShelter,
      shelterRadius: shelterRadius || shelterR,
    });
    this.items.push(item);
    if (osmId) this.byOsmId.set(osmId, id);

    const k = this._cellKey(Math.floor(x * this.invCell), Math.floor(z * this.invCell));
    let cell = this.byCell.get(k);
    if (!cell) { cell = []; this.byCell.set(k, cell); this.stats.cellsActive = this.byCell.size; }
    cell.push(id);

    let kindCellMap = this.byCellAndKind.get(kind);
    if (!kindCellMap) { kindCellMap = new Map(); this.byCellAndKind.set(kind, kindCellMap); }
    let kindCell = kindCellMap.get(k);
    if (!kindCell) { kindCell = []; kindCellMap.set(k, kindCell); }
    kindCell.push(id);

    if (item.hasShelter && item.shelterRadius > 0) {
      let sc = this.sheltersByCell.get(k);
      if (!sc) { sc = []; this.sheltersByCell.set(k, sc); }
      sc.push(id);
    }

    let kList = this.byKind.get(kind);
    if (!kList) { kList = []; this.byKind.set(kind, kList); }
    kList.push(id);
    return id;
  }

  /**
   * Systemically index EVERY building in `MODB`, `WORLD_B_EXTRA_BLDG` (bespoke landmarks),
   * or late-streamed subzone building arrays paired with `PARCEL_STORE` (JKP7).
   * Zero arbitrary global portal caps!
   */
  ingestBuildings(modbList, parcelStore = null, opts = null) {
    if (!modbList || !modbList.length) return 0;
    const pBuf = {};
    const bespokeSet = opts?.bespokeIds || null;
    const forceBespoke = !!opts?.isBespoke;
    const outIds = opts?.outIds || null;
    let added = 0;
    let bespokeAdded = 0;

    for (let i = 0; i < modbList.length; i++) {
      const m = modbList[i];
      if (!m) continue;
      const r = m.r || m;
      const ring = m.ring || (r.r && Array.isArray(r.r[0]) ? r.r[0] : null);
      const hasCoord = Number.isFinite(m.x) && Number.isFinite(m.z);
      const hasCentroid = Array.isArray(m.c) && Number.isFinite(m.c[0]) && Number.isFinite(m.c[1]);
      if ((!ring || ring.length < 3) && !hasCoord && !hasCentroid) continue;

      const rawId = r.id || m.osmId || m.id || '';
      const osmId = rawId || `${forceBespoke ? 'bespoke' : 'b'}_${this.items.length}_${i}`;
      if (rawId && this.byOsmId.has(rawId)) continue;

      const p = (parcelStore && rawId) ? parcelStore.readInto(rawId, pBuf) : null;
      const kind = m.kind || classifyBuildingAffordance(r, p);
      const ent = (ring && ring.length >= 3)
        ? computeBuildingEntrance(ring, p ? p.frontEdge : 0, m.c || null)
        : {
            x: hasCoord ? m.x : m.c[0],
            z: hasCoord ? m.z : m.c[1],
            outX: m.outX ?? 0,
            outZ: m.outZ ?? 1,
            yaw: m.yaw ?? 0,
          };
      const h = r.h || m.top || m.h || (p ? p.enrichedHeightM : 7) || 7;
      const area = m.A || m.area || 80;
      const floors = Math.max(1, Math.round(h / 3.5));
      const cap = m.capacity || (
        kind === AFF_MALL || kind === AFF_STATION ? Math.min(450, Math.max(40, Math.round(area * 0.08)))
          : kind === AFF_OFFICE || kind === AFF_APARTMENT ? Math.min(280, Math.max(12, Math.round(floors * 6)))
          : kind === AFF_HOME ? Math.max(2, Math.min(10, Math.round(area / 32)))
          : Math.min(90, Math.max(6, Math.round(area * 0.06)))
      );
      const isBespoke = forceBespoke || !!m.isBespoke || !!r.bespoke || !!r.lm || !!(bespokeSet && rawId && bespokeSet.has(rawId));
      const hasShelter = kind === AFF_MALL || kind === AFF_STATION || kind === AFF_HALTE
        || kind === AFF_RUKO || kind === AFF_MINIMARKET || kind === AFF_CAFE
        || kind === AFF_HOSPITAL || kind === AFF_SPBU || (isBespoke && kind === AFF_OFFICE);
      const id = this.addAffordance({
        osmId,
        x: ent.x,
        y: Number.isFinite(m.y) ? m.y : 0.24,
        z: ent.z,
        outX: ent.outX,
        outZ: ent.outZ,
        yaw: ent.yaw,
        kind,
        name: p?.placeName || r.n || m.name || '',
        capacity: cap,
        districtId: p ? (p.districtId || 0) : (m.districtId || 0),
        rdtrIdx: p ? (p.rdtrIdx || 0) : (m.rdtrIdx || 0),
        area,
        floors,
        isBespoke,
        hasShelter,
        shelterRadius: computeTrueShelterRadius(kind, hasShelter, area, m.shelterRadius || m.shelterR || 0),
      });
      if (id >= 0) {
        added++;
        if (isBespoke) bespokeAdded++;
        if (outIds) outIds.push(id);
      }
    }
    this.stats.buildingsIndexed += added;
    this.stats.bespokeIndexed += bespokeAdded;
    return added;
  }

  /**
   * Ingest bespoke landmarks (`WORLD_B_EXTRA_BLDG` / `BESPOKE_DET_IDS` / curated regional anchors).
   */
  ingestBespokeBuildings(extraBldgList, parcelStore = null, opts = null) {
    return this.ingestBuildings(extraBldgList, parcelStore, { ...(opts || {}), isBespoke: true });
  }

  /**
   * Index ALL OSM parks/green spaces (`GREEN` polygons) citywide.
   */
  ingestParks(greenPolys, outIds = null) {
    if (!greenPolys || !greenPolys.length) return 0;
    let added = 0;
    for (let i = 0; i < greenPolys.length; i++) {
      const gp = greenPolys[i];
      let ring = null;
      if (Array.isArray(gp)) {
        ring = (Array.isArray(gp[0]) && Array.isArray(gp[0][0])) ? gp[0] : gp;
      } else {
        ring = gp?.ring || gp?.p || (Array.isArray(gp?.rings) ? gp.rings[0] : null);
      }
      if (!ring || ring.length < 3 || !Array.isArray(ring[0]) || typeof ring[0][0] !== 'number') continue;
      let cx = 0, cz = 0, area = 0;
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], b = ring[(k + 1) % ring.length];
        cx += a[0]; cz += a[1];
        area += a[0] * b[1] - b[0] * a[1];
      }
      area = Math.abs(area) * 0.5;
      if (area < 320) continue; // Ignore tiny median strips < 320 m^2
      cx /= ring.length; cz /= ring.length;
      const osmId = gp?.id || `park_${Math.round(cx)}_${Math.round(cz)}`;
      if (this.byOsmId.has(osmId)) continue;
      const id = this.addAffordance({
        osmId,
        x: cx,
        y: 0.24,
        z: cz,
        kind: AFF_PARK,
        name: gp?.n || gp?.name || 'Taman Kota',
        capacity: Math.min(300, Math.max(12, Math.round(area / 65))),
        area,
      });
      if (id >= 0) {
        added++;
        if (outIds) outIds.push(id);
      }
    }
    this.stats.parksIndexed += added;
    return added;
  }

  /**
   * Index ALL TransJakarta haltes (`obb`, `poly`, `disc`) & Passenger Rail Stations citywide.
   * Excludes locomotive depots (`Depo Lokomotif Tanah Abang`) and enforces true canopy `shelterRadius` (<= 8 m).
   */
  ingestTransit(halteDecks = [], railStations = [], stops = [], outIds = null) {
    let added = 0;
    for (let i = 0; i < halteDecks.length; i++) {
      const d = halteDecks[i];
      if (!d || d.deckRole === 'rail_platform' || d.deckRole === 'skybridge') continue;
      let x = d.cx ?? d.x, z = d.cz ?? d.z;
      if ((!Number.isFinite(x) || !Number.isFinite(z)) && Array.isArray(d.ring) && d.ring.length >= 3) {
        let sx = 0, sz = 0;
        for (let k = 0; k < d.ring.length; k++) { sx += d.ring[k][0]; sz += d.ring[k][1]; }
        x = sx / d.ring.length;
        z = sz / d.ring.length;
      }
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      const osmId = d.id || `halte_${Math.round(x)}_${Math.round(z)}`;
      if (this.byOsmId.has(osmId)) continue;
      const id = this.addAffordance({
        osmId,
        x,
        y: d.y ?? 1.15,
        z,
        kind: AFF_HALTE,
        name: d.name || 'Halte TJ',
        capacity: 80,
        hasShelter: true,
        shelterRadius: 5.5,
      });
      if (id >= 0) { added++; if (outIds) outIds.push(id); }
    }
    for (let i = 0; i < railStations.length; i++) {
      const st = railStations[i];
      if (!st || !Number.isFinite(st.x) || !Number.isFinite(st.z)) continue;
      if (isDepotStation(st)) {
        this.stats.depotsSkipped++;
        continue;
      }
      const osmId = st.id || `rail_${Math.round(st.x)}_${Math.round(st.z)}`;
      if (this.byOsmId.has(osmId)) continue;
      const sx = Number.isFinite(st.portalX) ? st.portalX : st.x;
      const sz = Number.isFinite(st.portalZ) ? st.portalZ : st.z;
      const id = this.addAffordance({
        osmId,
        x: sx,
        y: st.yGround ?? 0.24,
        z: sz,
        entX: sx,
        entZ: sz,
        kind: AFF_STATION,
        name: st.name || 'Stasiun',
        capacity: st.capacity || 280,
        area: st.area || 2400,
        hasShelter: true,
        shelterRadius: 7.5,
      });
      if (id >= 0) { added++; if (outIds) outIds.push(id); }
    }
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      const x = Array.isArray(s) ? s[0] : s?.x, z = Array.isArray(s) ? s[1] : s?.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      if (!this.findNearest(x, z, 42, AFF_HALTE)) {
        const osmId = (s && !Array.isArray(s) && s.id) ? s.id : `stop_${Math.round(x)}_${Math.round(z)}`;
        if (this.byOsmId.has(osmId)) continue;
        const id = this.addAffordance({
          osmId,
          x,
          y: 0.24,
          z,
          kind: AFF_HALTE,
          name: (Array.isArray(s) ? s[2] : (s.n || s.name)) || 'Halte',
          capacity: 24,
          hasShelter: true,
          shelterRadius: 4.0,
        });
        if (id >= 0) { added++; if (outIds) outIds.push(id); }
      }
    }
    this.stats.transitIndexed += added;
    return added;
  }

  ingestPklSpots(pklSpots = [], outIds = null) {
    let added = 0;
    for (let i = 0; i < pklSpots.length; i++) {
      const p = pklSpots[i];
      const x = Array.isArray(p) ? p[0] : p?.x;
      const y = Array.isArray(p) ? p[1] : (p?.y ?? 0.24);
      const z = Array.isArray(p) ? p[2] : p?.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      const osmId = `pkl_${Math.round(x)}_${Math.round(z)}`;
      if (this.byOsmId.has(osmId)) continue;
      const id = this.addAffordance({
        osmId,
        x,
        y,
        z,
        kind: AFF_PKL,
        name: 'PKL / Warung',
        capacity: 16,
        hasShelter: true,
        shelterRadius: 2.8,
      });
      if (id >= 0) { added++; if (outIds) outIds.push(id); }
    }
    this.stats.pklIndexed += added;
    return added;
  }

  /**
   * Ingest explicit bespoke landmark sub-venues (e.g. McDonald's Thamrin Jaya ground QSR + Gedung Jaya office,
   * Cakrawala Starbucks/BK/Pizza Hut, Sarinah West Podium) with real architectural doorway coordinates!
   */
  ingestWorldVenues(venuesList = [], outIds = null) {
    if (!venuesList || !venuesList.length) return 0;
    let added = 0;
    for (let i = 0; i < venuesList.length; i++) {
      const v = venuesList[i];
      if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.z)) continue;
      const osmId = v.osmId || `venue_${Math.round(v.x)}_${Math.round(v.z)}`;
      if (this.byOsmId.has(osmId)) continue;
      const id = this.addAffordance({
        osmId,
        parentOsmId: v.parentOsmId || '',
        x: v.x,
        y: Number.isFinite(v.y) ? v.y : 0.24,
        z: v.z,
        outX: v.outX ?? 0,
        outZ: v.outZ ?? 1,
        yaw: v.yaw ?? 0,
        kind: v.kind || AFF_CAFE,
        name: v.name || '',
        capacity: v.capacity || 48,
        openH: v.openH,
        closeH: v.closeH,
        patioX: v.patioX,
        patioZ: v.patioZ,
        isBespoke: true,
        hasShelter: v.hasShelter !== false,
        shelterRadius: v.shelterRadius || 4.8,
      });
      if (id >= 0) {
        added++;
        if (outIds) outIds.push(id);
      }
    }
    this.stats.venuesIndexed += added;
    return added;
  }

  /**
   * Incrementally index interactive parcel props (`guard_post`, `atm`, `parking_gate`, `ojol_pickup`,
   * `pkl_cart`, `venue_counter`) emitted by landmarks or streamed `PlaceStreamer` cells.
   */
  ingestInteractions(interList = []) {
    if (!interList || !interList.length) return 0;
    let added = 0;
    for (let i = 0; i < interList.length; i++) {
      const r = interList[i];
      if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.z)) continue;
      const key = `${r.kind}:${Math.round(r.x * 2)},${Math.round((r.y || 0) * 2)},${Math.round(r.z * 2)}`;
      if (this._interSeen.has(key)) continue;
      this._interSeen.add(key);
      const id = this.interactions.length;
      const rec = {
        id,
        kind: r.kind || 'poi',
        x: r.x,
        y: Number.isFinite(r.y) ? r.y : 0.24,
        z: r.z,
        yaw: Number.isFinite(r.yaw) ? r.yaw : 0,
        capacity: Math.max(1, (r.capacity ?? 2) | 0),
        venueOsmId: r.venueOsmId || '',
        label: r.label || '',
        occ: -1,
        occCount: 0,
      };
      this.interactions.push(rec);
      const ck = this._cellKey(Math.floor(rec.x * this.invCell), Math.floor(rec.z * this.invCell));
      let bucket = this.interactionsByCell.get(ck);
      if (!bucket) { bucket = []; this.interactionsByCell.set(ck, bucket); }
      bucket.push(id);
      added++;
    }
    this.stats.interactionsIndexed += added;
    return added;
  }

  /**
   * Query nearby interactive parcel spots of optional `kind` within `radius` (O(1) spatial hash).
   */
  queryInteractionsNear(x, z, radius = 140, kind = null, out = []) {
    out.length = 0;
    const r2 = radius * radius;
    const cx0 = Math.floor((x - radius) * this.invCell), cx1 = Math.floor((x + radius) * this.invCell);
    const cz0 = Math.floor((z - radius) * this.invCell), cz1 = Math.floor((z + radius) * this.invCell);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.interactionsByCell.get(this._cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const rec = this.interactions[bucket[i]];
          if (kind && rec.kind !== kind) continue;
          const dx = rec.x - x, dz = rec.z - z;
          if (dx * dx + dz * dz <= r2) out.push(rec);
        }
      }
    }
    return out;
  }

  /**
   * Incremental regional ingestion for late-streamed West/South & future expansion subzones.
   * Returns `{ addedCount, newAffordanceIds, bbox }` ready for `CitizenPopulationLedger.onRegionLoaded()`.
   */
  ingestRegion({
    buildings = [],
    bespokeBuildings = [],
    parks = [],
    halteDecks = [],
    railStations = [],
    stops = [],
    pklSpots = [],
    parcelStore = null,
    bespokeIds = null,
    bbox = null,
  } = {}) {
    const newAffordanceIds = [];
    if (buildings.length) {
      this.ingestBuildings(buildings, parcelStore, { bespokeIds, outIds: newAffordanceIds });
    }
    if (bespokeBuildings.length) {
      this.ingestBespokeBuildings(bespokeBuildings, parcelStore, { bespokeIds, outIds: newAffordanceIds });
    }
    if (parks.length) this.ingestParks(parks, newAffordanceIds);
    if (halteDecks.length || railStations.length || stops.length) {
      this.ingestTransit(halteDecks, railStations, stops, newAffordanceIds);
    }
    if (pklSpots.length) this.ingestPklSpots(pklSpots, newAffordanceIds);

    let resolvedBbox = bbox;
    if (!resolvedBbox && newAffordanceIds.length) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < newAffordanceIds.length; i++) {
        const it = this.items[newAffordanceIds[i]];
        if (it.x < minX) minX = it.x;
        if (it.x > maxX) maxX = it.x;
        if (it.z < minZ) minZ = it.z;
        if (it.z > maxZ) maxZ = it.z;
      }
      resolvedBbox = { minX, maxX, minZ, maxZ };
    }
    return {
      addedCount: newAffordanceIds.length,
      newAffordanceIds,
      bbox: resolvedBbox,
    };
  }

  isAffordanceUsable(item, openHour = -1, wCtx = null) {
    if (!item || item.destroyed || item.burning || item.contaminated) return false;
    if (openHour >= 0 && !isAffordanceOpen(item.kind, openHour, wCtx)) return false;
    return true;
  }

  /**
   * Exact O(1)-cell spatial query for nearest intact affordance within `maxR` meters.
   * ZERO dense-cell stride-subsampling skips — uses `byCellAndKind` when `kind` is given!
   */
  findNearest(x, z, maxR = 260, kind = null, openHour = -1, wCtx = null) {
    let best = null, bestD2 = maxR * maxR;
    if (kind) {
      const kList = this.byKind.get(kind);
      if (!kList || !kList.length) return null;
      if (kList.length <= 2400) {
        for (let i = 0; i < kList.length; i++) {
          const it = this.items[kList[i]];
          if (!this.isAffordanceUsable(it, openHour, wCtx)) continue;
          const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
          if (d2 < bestD2) { bestD2 = d2; best = it; }
        }
        return best;
      }
    }

    const cellMap = kind ? this.byCellAndKind.get(kind) : this.byCell;
    if (!cellMap || cellMap.size === 0) return null;

    const gx0 = Math.floor(x * this.invCell), gz0 = Math.floor(z * this.invCell);
    const maxRing = Math.min(16, Math.max(1, Math.ceil(maxR * this.invCell)));
    let foundRing = -1;
    for (let r = 0; r <= maxRing; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const list = cellMap.get(this._cellKey(gx0 + dx, gz0 + dz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const it = this.items[list[i]];
            if (!this.isAffordanceUsable(it, openHour, wCtx)) continue;
            const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
            if (d2 < bestD2) { bestD2 = d2; best = it; }
          }
        }
      }
      /* Check one extra ring after first hit to guarantee exact Euclidean nearest across cell borders */
      if (best) {
        if (foundRing < 0) foundRing = r;
        else return best;
      }
    }
    return best;
  }

  /**
   * Exact shelter query via dedicated `sheltersByCell` index (zero stride skips!).
   * Skips destroyed, burning, and contaminated structures automatically.
   */
  findNearestShelter(x, z, maxR = 28) {
    const gx0 = Math.floor(x * this.invCell), gz0 = Math.floor(z * this.invCell);
    const cr = Math.min(4, Math.max(1, Math.ceil(maxR * this.invCell)));
    let best = null, bestD2 = maxR * maxR;
    for (let dx = -cr; dx <= cr; dx++) {
      for (let dz = -cr; dz <= cr; dz++) {
        const list = this.sheltersByCell.get(this._cellKey(gx0 + dx, gz0 + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const it = this.items[list[i]];
          if (!it.hasShelter || it.shelterRadius <= 0 || it.destroyed || it.burning || it.contaminated) continue;
          const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
          if (d2 < bestD2) { bestD2 = d2; best = it; }
        }
      }
    }
    return best;
  }

  /**
   * True physical canopy coverage test: returns the intact shelter affordance ONLY if `(x, z)`
   * is physically under its real canopy/overhang (`dist <= shelterRadius`, strictly 2.5..8.0 m).
   */
  isPointUnderShelter(x, z, maxProbeR = MAX_SHELTER_RADIUS_M + 2.0) {
    const sh = this.findNearestShelter(x, z, maxProbeR);
    if (!sh) return null;
    const d2 = (sh.x - x) * (sh.x - x) + (sh.z - z) * (sh.z - z);
    return d2 <= sh.shelterRadius * sh.shelterRadius ? sh : null;
  }

  /**
   * Pick a contextually valid, intact, open destination affordance near `(x, z)` within `[minR, maxR]`.
   * Zero dense-cell stride skips, deterministic seeded (`rand01`), zero `Math.random()`.
   */
  pickDestination(x, z, preferredKinds, minR, maxR, hour, wCtx, rand01 = 0.5) {
    const minR2 = minR * minR, maxR2 = maxR * maxR;
    const kinds = Array.isArray(preferredKinds) ? preferredKinds : [preferredKinds];
    const rNorm = clamp(Number.isFinite(rand01) ? rand01 : 0.5, 0, 0.999999);

    /* Fast path: if all requested kinds are sparse citywide, scan their full kind lists starting at deterministic offset */
    let sparseTotal = 0;
    for (let ki = 0; ki < kinds.length; ki++) sparseTotal += (this.byKind.get(kinds[ki])?.length || 0);
    if (sparseTotal > 0 && sparseTotal <= 2400) {
      let picked = null, seen = 0;
      for (let ki = 0; ki < kinds.length; ki++) {
        const kList = this.byKind.get(kinds[ki]);
        if (!kList || !kList.length) continue;
        const n = kList.length;
        const start = Math.floor(rNorm * n);
        for (let t = 0; t < n; t++) {
          const it = this.items[kList[(start + t) % n]];
          if (!this.isAffordanceUsable(it, hour, wCtx)) continue;
          if (it.occCount >= it.capacity) continue;
          const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
          if (d2 < minR2 || d2 > maxR2) continue;
          seen++;
          if (seen === 1 || ((rNorm * 9973 + seen * 31) % seen) < 1) {
            picked = it;
            if (seen >= 16) return picked;
          }
        }
      }
      return picked;
    }

    const gx0 = Math.floor(x * this.invCell), gz0 = Math.floor(z * this.invCell);
    const maxRing = Math.min(8, Math.max(1, Math.ceil(maxR * this.invCell)));
    let picked = null, seen = 0;
    for (let r = 0; r <= maxRing; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const ck = this._cellKey(gx0 + dx, gz0 + dz);
          for (let ki = 0; ki < kinds.length; ki++) {
            const kMap = this.byCellAndKind.get(kinds[ki]);
            if (!kMap) continue;
            const list = kMap.get(ck);
            if (!list || !list.length) continue;
            const n = list.length;
            const start = Math.floor(((rNorm * 131 + ki * 17 + dx * 7 + dz * 13) % 1 + 1) % 1 * n);
            for (let t = 0; t < n; t++) {
              const it = this.items[list[(start + t) % n]];
              if (!this.isAffordanceUsable(it, hour, wCtx)) continue;
              if (it.occCount >= it.capacity) continue;
              const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
              if (d2 < minR2 || d2 > maxR2) continue;
              seen++;
              if (seen === 1 || ((rNorm * 9973 + seen * 31) % seen) < 1) {
                picked = it;
                if (seen >= 16) return picked;
              }
            }
          }
        }
      }
      if (picked) return picked;
    }
    return picked;
  }

  /* ---- Authoritative Indoor Occupancy Ledger (Preserves Persistent Agent Identity!) ---- */

  _resolveAffordance(osmIdOrAffId) {
    if (typeof osmIdOrAffId === 'number') return this.items[osmIdOrAffId] || null;
    if (typeof osmIdOrAffId === 'string') {
      const idx = this.byOsmId.get(osmIdOrAffId);
      return idx !== undefined ? this.items[idx] : null;
    }
    return null;
  }

  enterBuilding(agentId, affordanceId) {
    const it = this._resolveAffordance(affordanceId);
    if (!it || it.destroyed || it.burning || it.contaminated) return false;
    const affId = it.id;
    const prev = this.agentInside.get(agentId);
    if (prev !== undefined) {
      if (prev === affId) return true;
      this.exitBuilding(agentId);
    }
    const set = it.occupants;
    if (!this.occupants.has(affId)) this.occupants.set(affId, set);
    set.add(agentId);
    this.agentInside.set(agentId, affId);
    this.stats.totalEntries++;
    return true;
  }

  exitBuilding(agentId) {
    const affId = this.agentInside.get(agentId);
    if (affId === undefined) return null;
    const it = this.items[affId];
    const set = it ? it._occ : this.occupants.get(affId);
    if (set) {
      set.delete(agentId);
      if (set.size === 0) this.occupants.delete(affId);
    }
    this.agentInside.delete(agentId);
    this.stats.totalExits++;
    return it || null;
  }

  getAgentBuilding(agentId) {
    const affId = this.agentInside.get(agentId);
    return affId !== undefined ? this.items[affId] : null;
  }

  getOccupants(osmIdOrAffId) {
    const it = this._resolveAffordance(osmIdOrAffId);
    return it ? it.occupants : new Set();
  }

  /* ---- Authoritative Per-Affordance Destruction / Hazard State ---- */

  _evictOccupants(it) {
    const displaced = [];
    if (!it || !it._occ || it._occ.size === 0) return displaced;
    for (const agentId of it._occ) displaced.push(agentId);
    for (let i = 0; i < displaced.length; i++) {
      this.exitBuilding(displaced[i]);
    }
    return displaced;
  }

  /**
   * Mark a building/affordance destroyed (`state >= 4`), permanently closing its portal & shelter
   * until `resetDestruction()`, and return all displaced indoor occupant IDs.
   */
  markDestroyed(osmIdOrAffId, damageState = 4) {
    const it = this._resolveAffordance(osmIdOrAffId);
    if (!it) return [];
    if (!it.destroyed) {
      it.destroyed = true;
      this.stats.destroyedCount++;
    }
    it.damageState = Math.max(it.damageState, damageState);
    this._damagedIds.add(it.id);
    return this._evictOccupants(it);
  }

  /**
   * Mark a building/affordance burning (or extinguished when `burning = false`).
   * Evicts and returns all displaced indoor occupant IDs when ignited.
   */
  markBurning(osmIdOrAffId, burning = true) {
    const it = this._resolveAffordance(osmIdOrAffId);
    if (!it) return [];
    const next = !!burning;
    if (next && !it.burning) {
      it.burning = true;
      it.damageState = Math.max(it.damageState, 2);
      this.stats.burningCount++;
      this._damagedIds.add(it.id);
    } else if (!next && it.burning) {
      it.burning = false;
      this.stats.burningCount = Math.max(0, this.stats.burningCount - 1);
      if (!it.destroyed && !it.contaminated) this._damagedIds.delete(it.id);
    }
    return next ? this._evictOccupants(it) : [];
  }

  /**
   * Mark a building/affordance contaminated (nuclear fallout / toxic plume) and evict occupants.
   */
  markContaminated(osmIdOrAffId, contaminated = true) {
    const it = this._resolveAffordance(osmIdOrAffId);
    if (!it) return [];
    const next = !!contaminated;
    if (next && !it.contaminated) {
      it.contaminated = true;
      it.damageState = Math.max(it.damageState, 2);
      this.stats.contaminatedCount++;
      this._damagedIds.add(it.id);
    } else if (!next && it.contaminated) {
      it.contaminated = false;
      this.stats.contaminatedCount = Math.max(0, this.stats.contaminatedCount - 1);
      if (!it.destroyed && !it.burning) this._damagedIds.delete(it.id);
    }
    return next ? this._evictOccupants(it) : [];
  }

  /**
   * Mark all affordances within a blast/fire/fallout radius and return affected IDs & displaced occupants.
   */
  markDamagedRadius(x, z, radius, { destroyed = false, burning = false, contaminated = false, damageState = 2 } = {}) {
    const r = Math.max(0.1, radius);
    const r2 = r * r;
    const gx0 = Math.floor(x * this.invCell), gz0 = Math.floor(z * this.invCell);
    const cr = Math.min(16, Math.max(1, Math.ceil(r * this.invCell)));
    const affectedAffIds = [];
    const displacedOccupants = [];
    for (let dx = -cr; dx <= cr; dx++) {
      for (let dz = -cr; dz <= cr; dz++) {
        const list = this.byCell.get(this._cellKey(gx0 + dx, gz0 + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const it = this.items[list[i]];
          const d2 = (it.x - x) * (it.x - x) + (it.z - z) * (it.z - z);
          if (d2 > r2) continue;
          affectedAffIds.push(it.id);
          if (destroyed) {
            const d = this.markDestroyed(it.id, Math.max(4, damageState));
            for (let k = 0; k < d.length; k++) displacedOccupants.push(d[k]);
          }
          if (burning) {
            const d = this.markBurning(it.id, true);
            for (let k = 0; k < d.length; k++) displacedOccupants.push(d[k]);
          }
          if (contaminated) {
            const d = this.markContaminated(it.id, true);
            for (let k = 0; k < d.length; k++) displacedOccupants.push(d[k]);
          }
          if (!destroyed && !burning && !contaminated && damageState >= 2) {
            it.damageState = Math.max(it.damageState, damageState);
            this._damagedIds.add(it.id);
            const d = this._evictOccupants(it);
            for (let k = 0; k < d.length; k++) displacedOccupants.push(d[k]);
          }
        }
      }
    }
    return { affectedAffIds, displacedOccupants };
  }

  /**
   * Restore all destroyed/burning/contaminated affordances back to intact (called on `sim.reset()`).
   * Runs in O(damaged) rather than scanning all 108,000+ buildings.
   */
  resetDestruction() {
    let restored = 0;
    for (const affId of this._damagedIds) {
      const it = this.items[affId];
      if (!it) continue;
      it.destroyed = false;
      it.burning = false;
      it.contaminated = false;
      it.damageState = 0;
      restored++;
    }
    this._damagedIds.clear();
    this.stats.destroyedCount = 0;
    this.stats.burningCount = 0;
    this.stats.contaminatedCount = 0;
    return restored;
  }

  getCoverageAudit() {
    const byKindCounts = {};
    for (const [k, arr] of this.byKind) byKindCounts[k] = arr.length;
    return {
      totalAffordances: this.items.length,
      spatialCellsCovered: this.byCell.size,
      activeIndoorAgents: this.agentInside.size,
      occupiedBuildings: this.occupants.size,
      damagedAffordances: this._damagedIds.size,
      ...this.stats,
      byKind: byKindCounts,
    };
  }
}

/**
 * Assign persistent home, work/school, park, mosque, and transit affordances to a citizen agent
 * across all 9 Jakarta archetypes (`agent.arch ?? agent.archetype`).
 */
export function bindPersistentCitizenProfile(agent, registry, rand01Fn) {
  const x = agent.x, z = agent.z;
  const arch = getAgentArchetype(agent);
  const home = registry.findNearest(x, z, 420, AFF_HOME)
    || registry.findNearest(x, z, 650, AFF_APARTMENT)
    || registry.findNearest(x, z, 900, AFF_RUKO);

  const workKind = arch === ARCH_STUDENT ? [AFF_SCHOOL, AFF_CIVIC]
    : arch === ARCH_VENDOR ? [AFF_MARKET, AFF_PKL, AFF_RUKO]
    : arch === ARCH_SHOPPER ? [AFF_MALL, AFF_MARKET, AFF_CAFE, AFF_RUKO]
    : arch === ARCH_STAFF ? [AFF_HOSPITAL, AFF_CIVIC, AFF_STATION, AFF_HALTE, AFF_SPBU, AFF_OFFICE]
    : arch === ARCH_NIGHTLIFE ? [AFF_CAFE, AFF_MALL, AFF_PKL, AFF_OFFICE]
    : arch === ARCH_JOGGER ? [AFF_OFFICE, AFF_CAFE, AFF_RUKO, AFF_PARK]
    : arch === ARCH_RESIDENT ? [AFF_RUKO, AFF_MARKET, AFF_MINIMARKET, AFF_OFFICE]
    : [AFF_OFFICE, AFF_RUKO, AFF_CIVIC, AFF_MALL];

  const r1 = typeof rand01Fn === 'function' ? rand01Fn() : 0.5;
  const work = registry.pickDestination(x, z, workKind, 120, 1600, 10, null, r1)
    || registry.findNearest(x, z, 1100, workKind[0])
    || registry.findNearest(x, z, 1200, AFF_OFFICE)
    || registry.findNearest(x, z, 1200, AFF_RUKO);
  const park = registry.findNearest(x, z, 1400, AFF_PARK);
  const mosque = registry.findNearest(x, z, 1200, AFF_MOSQUE);
  const transit = registry.findNearest(x, z, 750, AFF_HALTE) || registry.findNearest(x, z, 1100, AFF_STATION);

  agent.arch = arch;
  agent.homeAffId = home ? home.id : -1;
  agent.workAffId = work ? work.id : -1;
  agent.parkAffId = park ? park.id : -1;
  agent.mosqueAffId = mosque ? mosque.id : -1;
  agent.transitAffId = transit ? transit.id : -1;
  agent.currentActivity = 'commute';
  agent.activityUntilH = -1;
  return agent;
}

/**
 * Evaluate a persistent citizen's next scheduled destination affordance & activity for the given
 * `WorldContext` (hour, weekday/Friday/CFD, rain, disaster) across all 9 Jakarta archetypes.
 */
export function planCitizenNextActivity(agent, registry, wCtx, rand01 = 0.5) {
  const h = wCtx.hour ?? 10;
  const arch = getAgentArchetype(agent);
  const dis = getDisasterSeverity(wCtx);
  const rain = getRainIntensity(wCtx);
  const jumatK = Number.isFinite(wCtx.jumatWindow) ? wCtx.jumatWindow : (wCtx.jumatK || 0);
  const cfdK = Number.isFinite(wCtx.cfdActive) ? wCtx.cfdActive : (wCtx.cfdK || 0);
  const schoolK = Number.isFinite(wCtx.schoolWindow) ? wCtx.schoolWindow : (wCtx.schoolMorning || 0);

  const usable = (affId) => {
    if (affId === undefined || affId < 0) return null;
    const it = registry.items[affId];
    return registry.isAffordanceUsable(it) ? it : null;
  };

  /* 1) Extreme storm/disaster -> immediately seek nearest intact shelter or return to intact home */
  if (dis > 0.55) {
    const sh = registry.findNearestShelter(agent.x, agent.z, 180) || usable(agent.homeAffId);
    if (sh) return { activity: 'shelter', target: sh, stayMinSec: 30, stayMaxSec: 90 };
  }

  /* 2) Friday prayer (Jumat 11:15-13:15) -> nearest intact mosque across ENTIRE city (not just Istiqlal!) */
  if (jumatK > 0.40 && rand01 < 0.44) {
    const mq = usable(agent.mosqueAffId) || registry.findNearest(agent.x, agent.z, 900, AFF_MOSQUE, h, wCtx);
    if (mq) return { activity: 'mosque', target: mq, stayMinSec: 25, stayMaxSec: 60 };
  }

  /* 3) Morning/Evening jogging or Weekend CFD -> nearest intact park across ALL 217+ Jakarta parks */
  if ((arch === ARCH_JOGGER || cfdK > 0.45) && rain < 0.35) {
    const pk = usable(agent.parkAffId) || registry.findNearest(agent.x, agent.z, 1200, AFF_PARK, h, wCtx);
    if (pk && isAffordanceOpen(pk, h, wCtx)) {
      return { activity: 'park_jog', target: pk, stayMinSec: 20, stayMaxSec: 50 };
    }
  }

  /* 4) Late night (22:30 - 04:45): nightlife stays out at cafes/PKL/malls; staff stays on duty; others rest home */
  if ((wCtx.lateNight || 0) > 0.55) {
    if (arch === ARCH_NIGHTLIFE) {
      const nl = registry.pickDestination(agent.x, agent.z, [AFF_CAFE, AFF_PKL, AFF_MINIMARKET, AFF_MALL], 25, 650, h, wCtx, rand01);
      if (nl) return { activity: 'nightlife', target: nl, stayMinSec: 25, stayMaxSec: 65 };
    }
    if (arch === ARCH_STAFF) {
      const duty = usable(agent.workAffId)
        || registry.pickDestination(agent.x, agent.z, [AFF_HOSPITAL, AFF_SPBU, AFF_STATION, AFF_MINIMARKET], 20, 750, h, wCtx, rand01);
      if (duty) return { activity: 'staff_duty', target: duty, stayMinSec: 40, stayMaxSec: 110 };
    }
    const hm = usable(agent.homeAffId) || registry.findNearest(agent.x, agent.z, 500, AFF_HOME, h, wCtx);
    if (hm) return { activity: 'home_rest', target: hm, stayMinSec: 45, stayMaxSec: 120 };
  }

  /* 5) Archetype-specific primary daytime schedules */
  if (arch === ARCH_STUDENT && schoolK > 0.35) {
    const sch = usable(agent.workAffId) || registry.findNearest(agent.x, agent.z, 1100, AFF_SCHOOL, h, wCtx);
    if (sch && isAffordanceOpen(sch, h, wCtx)) {
      const dist = Math.hypot(sch.x - agent.x, sch.z - agent.z);
      const tr = usable(agent.transitAffId);
      if (dist > 450 && tr && rand01 < 0.40) {
        return { activity: 'transit_commute', target: tr, finalTarget: sch, stayMinSec: 12, stayMaxSec: 28 };
      }
      return { activity: 'school', target: sch, stayMinSec: 40, stayMaxSec: 100 };
    }
  }

  if (arch === ARCH_VENDOR) {
    const vKinds = (wCtx.nightLeisure || 0) > 0.35 || (wCtx.eveningRush || 0) > 0.35
      ? [AFF_PKL, AFF_RUKO, AFF_MARKET]
      : [AFF_MARKET, AFF_RUKO, AFF_PKL];
    const spot = usable(agent.workAffId);
    if (spot && isAffordanceOpen(spot, h, wCtx) && rand01 < 0.55) {
      return { activity: 'vendor_stall', target: spot, stayMinSec: 35, stayMaxSec: 95 };
    }
    const alt = registry.pickDestination(agent.x, agent.z, vKinds, 25, 650, h, wCtx, rand01);
    if (alt) return { activity: 'vendor_stall', target: alt, stayMinSec: 30, stayMaxSec: 80 };
  }

  if (arch === ARCH_SHOPPER && ((wCtx.middayCommercial || 0) > 0.25 || (wCtx.eveningRush || 0) > 0.25 || (wCtx.nightLeisure || 0) > 0.25)) {
    const shop = registry.pickDestination(agent.x, agent.z, [AFF_MALL, AFF_MARKET, AFF_CAFE, AFF_RUKO], 30, 850, h, wCtx, rand01);
    if (shop) return { activity: 'shopping', target: shop, stayMinSec: 25, stayMaxSec: 70 };
  }

  if (arch === ARCH_STAFF) {
    const duty = usable(agent.workAffId);
    if (duty && isAffordanceOpen(duty, h, wCtx) && rand01 < 0.65) {
      return { activity: 'staff_duty', target: duty, stayMinSec: 40, stayMaxSec: 100 };
    }
  }

  /* 6) Morning commute (05:30 - 10:00) -> work/office (commuters strongly prefer transit when > 420 m!) */
  if ((wCtx.morningCommute || 0) > 0.35) {
    const wk = usable(agent.workAffId);
    if (wk && isAffordanceOpen(wk, h, wCtx)) {
      const dist = Math.hypot(wk.x - agent.x, wk.z - agent.z);
      const tr = usable(agent.transitAffId);
      const transitProb = arch === ARCH_COMMUTER ? 0.65 : arch === ARCH_OFFICE ? 0.45 : 0.35;
      if (dist > 420 && tr && rand01 < transitProb) {
        return { activity: 'transit_commute', target: tr, finalTarget: wk, stayMinSec: 12, stayMaxSec: 30 };
      }
      return { activity: 'work', target: wk, stayMinSec: 35, stayMaxSec: 90 };
    }
  }

  /* 7) Midday lunch / commerce (11:30 - 14:30) -> nearby cafe, ruko, mall, or market */
  if ((wCtx.middayCommercial || 0) > 0.35) {
    const lunch = registry.pickDestination(agent.x, agent.z, [AFF_CAFE, AFF_MALL, AFF_RUKO, AFF_MARKET, AFF_MINIMARKET], 25, 500, h, wCtx, rand01);
    if (lunch) return { activity: 'lunch_shop', target: lunch, stayMinSec: 18, stayMaxSec: 45 };
  }

  /* 8) Evening rush / shopping / leisure (16:00 - 22:00) */
  if ((wCtx.eveningRush || 0) > 0.35 || (wCtx.nightLeisure || 0) > 0.35) {
    const homeBias = arch === ARCH_RESIDENT ? 0.68 : arch === ARCH_NIGHTLIFE ? 0.12 : 0.45;
    const hm = usable(agent.homeAffId);
    if (hm && rand01 < homeBias) {
      const dist = Math.hypot(hm.x - agent.x, hm.z - agent.z);
      const tr = usable(agent.transitAffId);
      if (arch === ARCH_COMMUTER && dist > 450 && tr && rand01 < 0.30) {
        return { activity: 'transit_commute', target: tr, finalTarget: hm, stayMinSec: 12, stayMaxSec: 28 };
      }
      return { activity: 'return_home', target: hm, stayMinSec: 35, stayMaxSec: 80 };
    }
    const eveKinds = arch === ARCH_NIGHTLIFE
      ? [AFF_CAFE, AFF_MALL, AFF_PKL, AFF_PARK]
      : [AFF_MALL, AFF_CAFE, AFF_PKL, AFF_PARK, AFF_MINIMARKET];
    const eve = registry.pickDestination(agent.x, agent.z, eveKinds, 30, 560, h, wCtx, rand01);
    if (eve) return { activity: 'evening_leisure', target: eve, stayMinSec: 20, stayMaxSec: 55 };
  }

  /* 9) General open local errand */
  const errandKinds = arch === ARCH_RESIDENT
    ? [AFF_MINIMARKET, AFF_MARKET, AFF_RUKO, AFF_PARK, AFF_MOSQUE]
    : [AFF_MINIMARKET, AFF_RUKO, AFF_CAFE, AFF_MALL, AFF_PARK, AFF_OFFICE];
  const errand = registry.pickDestination(agent.x, agent.z, errandKinds, 30, 520, h, wCtx, rand01)
    || usable(agent.homeAffId);
  return errand ? { activity: 'errand', target: errand, stayMinSec: 15, stayMaxSec: 40 } : null;
}

/* ============================================================================
   MULTI-LAYER STITCHED SEMANTIC WALK GRAPH (Sidewalks + Service Ways + JPOs +
   TransJakarta poly/OBB/disc + All 13+ Underground/Elevated MRT/KRL/LRT + Crosswalks)
   ============================================================================ */

function _addPolylineChain(nav, pts, yStart, yEnd, yfn, layer, kind, name, meta, maxHopM = 48, exact = false) {
  if (!pts || pts.length < 2) return [];
  const addedIds = [];
  let totalL = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    totalL += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  const safeTotalL = Math.max(0.01, totalL);
  const sampleY = (s) => {
    if (typeof yfn === 'function') return yfn(s);
    return yStart + (yEnd - yStart) * clamp(s / safeTotalL, 0, 1);
  };

  let sAccum = 0;
  let prevId = nav.addNode(pts[0][0], sampleY(0), pts[0][1], layer, kind, name, meta);
  addedIds.push(prevId);
  let sinceLastNode = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen < 0.25) continue;
    const isLast = i === pts.length - 2;
    const steps = segLen > maxHopM ? Math.ceil(segLen / maxHopM) : 1;
    for (let st = 1; st <= steps; st++) {
      const u = st / steps;
      const px = a[0] + (b[0] - a[0]) * u;
      const pz = a[1] + (b[1] - a[1]) * u;
      const sHere = sAccum + segLen * u;
      sinceLastNode += segLen / steps;
      if (((exact || isLast) && st === steps) || sinceLastNode >= maxHopM || (steps === 1 && segLen >= 18)) {
        const nid = nav.addNode(px, sampleY(sHere), pz, layer, kind, name, meta);
        nav.addEdge(prevId, nid, kind, true, kind === 'crosswalk' ? 1.15 : 1.0, meta);
        addedIds.push(nid);
        prevId = nid;
        sinceLastNode = 0;
      }
    }
    sAccum += segLen;
  }
  return addedIds;
}

/**
 * Connect two vertical elevations `(nFrom -> nTo)` with guaranteed realistic architectural stair
 * slope (`<= MAX_STAIR_SLOPE ~ 31.8 deg`). Automatically inserts a mezzanine switchback landing
 * when direct slope exceeds `MAX_STAIR_SLOPE` (fixing Stasiun Juanda's 67-degree ramp and elevated K13 haltes!).
 */
function _connectVerticalStairWithSlopeCap(nav, nFromId, nToId, edgeKind, name, meta, stats) {
  const a = nav.nodes[nFromId], b = nav.nodes[nToId];
  if (!a || !b) return;
  const dx = b.x - a.x, dz = b.z - a.z;
  const horiz = Math.hypot(dx, dz);
  const dy = Math.abs(b.y - a.y);
  const rawSlope = dy / Math.max(0.5, horiz);

  if (rawSlope <= MAX_STAIR_SLOPE) {
    nav.addEdge(nFromId, nToId, edgeKind, true, 1.15, meta);
    const deg = Math.atan(rawSlope) * (180 / Math.PI);
    if (stats && deg > stats.maxStairSlopeDeg) stats.maxStairSlopeDeg = deg;
    return;
  }

  /* Synthesize multi-flight switchback landing(s) so EVERY flight has slope <= ~29 deg (0.55) */
  const targetSlope = 0.54;
  const reqTotalRun = dy / targetSlope;
  const flights = Math.max(2, Math.ceil(reqTotalRun / Math.max(12.0, horiz * 1.4 + 8.0)));
  const ux = horiz > 0.2 ? dx / horiz : 1;
  const uz = horiz > 0.2 ? dz / horiz : 0;
  /* Perpendicular switchback axis */
  const px = -uz, pz = ux;
  const perFlightDy = (b.y - a.y) / flights;
  const perFlightRun = Math.abs(perFlightDy) / targetSlope;
  const alongStep = horiz / flights;
  const latOff = Math.sqrt(Math.max(9.0, perFlightRun * perFlightRun - alongStep * alongStep));

  let prevId = nFromId;
  for (let f = 1; f < flights; f++) {
    const frac = f / flights;
    const side = (f & 1) === 1 ? 1 : -1;
    const mx = a.x + dx * frac + px * latOff * side;
    const mz = a.z + dz * frac + pz * latOff * side;
    const my = a.y + (b.y - a.y) * frac;
    const mLayer = my < -1.0 ? LAYER_UNDERPASS : my > 3.5 ? LAYER_ELEVATED : my > 0.9 ? LAYER_PLATFORM : LAYER_GROUND;
    const midId = nav.addNode(mx, my, mz, mLayer, `${edgeKind}_landing`, name, meta);
    const pn = nav.nodes[prevId];
    const fh = Math.hypot(mx - pn.x, mz - pn.z);
    const fDeg = Math.atan(Math.abs(my - pn.y) / Math.max(0.5, fh)) * (180 / Math.PI);
    if (stats && fDeg > stats.maxStairSlopeDeg) stats.maxStairSlopeDeg = fDeg;
    nav.addEdge(prevId, midId, edgeKind, true, 1.15, meta);
    prevId = midId;
  }
  const pn = nav.nodes[prevId];
  const fh = Math.hypot(b.x - pn.x, b.z - pn.z);
  const fDeg = Math.atan(Math.abs(b.y - pn.y) / Math.max(0.5, fh)) * (180 / Math.PI);
  if (stats && fDeg > stats.maxStairSlopeDeg) stats.maxStairSlopeDeg = fDeg;
  nav.addEdge(prevId, nToId, edgeKind, true, 1.15, meta);
}

function _hasEdgeBetween(a, bId) {
  const edges = a.edges;
  for (let i = 0; i < edges.length; i++) {
    if (edges[i].to === bId) return true;
  }
  return false;
}

/**
 * Spatial multi-layer stitching pass connecting sidewalks, service ways, alleys, crosswalks,
 * JPO stairs/decks, TransJakarta ramps/decks, underpasses, and rail station portals into ONE
 * connected navigable 3D graph (bounded degree per node to keep A* fast).
 */
function _stitchSemanticGraphNodes(nav, startNodeIdx = 0, roadNear = null) {
  const STITCH_CELL = 24;
  const grid = new Map();
  const keyOf = (gx, gz) => ((gx + 4096) << 13) | ((gz + 4096) & 0x1fff);
  const nLen = nav.nodes.length;

  for (let i = 0; i < nLen; i++) {
    const n = nav.nodes[i];
    const k = keyOf(Math.floor(n.x / STITCH_CELL), Math.floor(n.z / STITCH_CELL));
    let bucket = grid.get(k);
    if (!bucket) { bucket = []; grid.set(k, bucket); }
    bucket.push(n);
  }

  let stitchedLinks = 0;
  const isPortalFoot = (k) => k === 'jpo_foot' || k === 'halte_ramp_foot' || k === 'station_gate' || k === 'underpass';
  const isWalkSurface = (k) => k === 'walk' || k === 'footway' || k === 'service' || k === 'alley' || k === 'bridge';

  for (let i = startNodeIdx; i < nLen; i++) {
    const a = nav.nodes[i];
    const gx0 = Math.floor(a.x / STITCH_CELL), gz0 = Math.floor(a.z / STITCH_CELL);
    const aPortal = isPortalFoot(a.kind);
    const aXw = a.kind === 'crosswalk';
    const aElev = a.layer === LAYER_ELEVATED;
    const aUnder = a.layer === LAYER_UNDERPASS;

    const maxR = a.kind === 'jpo_foot' ? 14.5
      : a.kind === 'halte_ramp_foot' ? 12.0
      : (a.kind === 'station_gate' || a.kind === 'underpass') ? 14.0
      : aXw ? 12.5
      : aElev ? 10.0
      : aUnder ? 18.0
      : 5.2;
    const maxDy = aElev ? 2.0 : aUnder ? 2.6 : 1.35;
    const cr = Math.max(1, Math.ceil(maxR / STITCH_CELL));
    const maxR2 = maxR * maxR;

    /* Connect to best neighbor per quadrant (up to 4) or best single walk anchor for portals */
    const maxLinks = aPortal || aXw ? 2 : 3;
    let addedHere = 0;

    let best0 = null, bestD0 = maxR2;
    let best1 = null, bestD1 = maxR2;
    let best2 = null, bestD2 = maxR2;

    for (let dx = -cr; dx <= cr; dx++) {
      for (let dz = -cr; dz <= cr; dz++) {
        const bucket = grid.get(keyOf(gx0 + dx, gz0 + dz));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const b = bucket[j];
          if (b.id === a.id) continue;
          if (b.layer !== a.layer) continue;
          if (Math.abs(b.y - a.y) > maxDy) continue;
          if (_hasEdgeBetween(a, b.id)) continue;

          /* Portals & crosswalks prioritize stitching onto walkable surface nodes */
          if ((aPortal || aXw) && !isWalkSurface(b.kind) && b.kind !== 'crosswalk' && a.layer === LAYER_GROUND) {
            continue;
          }
          /* Elevated JPO tops stitch onto JPO decks / elevated transit decks */
          if (aElev && a.kind === 'jpo_top' && b.kind !== 'jpo' && b.kind !== 'halte_deck' && b.kind !== 'station_plat') {
            continue;
          }

          const d2 = (b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z);
          if (d2 >= bestD2) continue;
          /* Forbid ground stitch edges that illegally cut across a driveable carriageway (checked ONLY on top-3 candidates!) */
          if (roadNear && a.layer === LAYER_GROUND && !aXw && b.kind !== 'crosswalk' && d2 > 6.25) {
            const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
            if (roadNear(mx, mz, -1, 0.12)) continue;
            if (d2 > 49.0) {
              if (roadNear(a.x + (b.x - a.x) * 0.33, a.z + (b.z - a.z) * 0.33, -1, 0.12)
                || roadNear(a.x + (b.x - a.x) * 0.67, a.z + (b.z - a.z) * 0.67, -1, 0.12)) continue;
            }
          }

          if (d2 < bestD0) {
            best2 = best1; bestD2 = bestD1;
            best1 = best0; bestD1 = bestD0;
            best0 = b; bestD0 = d2;
          } else if (d2 < bestD1) {
            best2 = best1; bestD2 = bestD1;
            best1 = b; bestD1 = d2;
          } else if (d2 < bestD2) {
            best2 = b; bestD2 = d2;
          }
        }
      }
    }

    const picks = [best0, best1, best2];
    for (let p = 0; p < picks.length && addedHere < maxLinks; p++) {
      const b = picks[p];
      if (!b || _hasEdgeBetween(a, b.id)) continue;
      const edgeKind = aXw || b.kind === 'crosswalk' ? 'crosswalk'
        : aElev ? 'jpo'
        : aUnder ? 'underpass'
        : 'stitch';
      nav.addEdge(a.id, b.id, edgeKind, true, 1.0);
      stitchedLinks++;
      addedHere++;
    }
  }
  return stitchedLinks;
}

function _ingestGraphElements(nav, stats, {
  sidewalks = [],
  roads = [],
  crosswalks = [],
  jpoStairs = [],
  halteDecks = [],
  halteEvents = null,
  railStations = [],
  roadNear = null,
  includeCanonicalStations = false,
} = {}) {
  const startNodeIdx = nav.nodes.length;

  /* 1) Dedicated sidewalk polylines (`SIDEWALKS` / `WALK_SEGS`) */
  for (let i = 0; i < sidewalks.length; i++) {
    const sw = sidewalks[i];
    const pts = sw?.pl?.p || sw?.p || sw?.pts;
    if (!pts || pts.length < 2) continue;
    const y0 = sw.y0 ?? sw.y ?? 0.24;
    const y1 = sw.y1 ?? sw.y ?? 0.24;
    _addPolylineChain(nav, pts, y0, y1, sw.yfn || null, LAYER_GROUND, 'walk', sw.n || sw.name || '', { osmId: sw.id || '' }, 16);
    stats.sidewalks++;
  }

  /* 2) Roads: JPO decks, kali footbridges, underpasses, footways, service ways (9,389 komplek/apron roads), kampung alleys */
  for (let i = 0; i < roads.length; i++) {
    const rd = roads[i], r = rd?.r || rd;
    const pts = rd?.pl?.p || r?.pts;
    const L = rd?.pl?.L ?? (pts && pts.length >= 2 ? Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) : 0);
    if (!pts || pts.length < 2 || L < 1.5) continue;

    const isJpo = r.bk === 'jpo' || ((r.c === 'footway' || r.c === 'pedestrian') && (r.y || 0) > 2.5);
    const isKali = r.bk === 'kali' && (r.c === 'footway' || r.c === 'pedestrian' || r.c === 'path' || r.c === 'steps');
    const isUnder = !!r.underpass && (r.c === 'footway' || r.c === 'pedestrian' || r.c === 'steps' || r.c === 'path');
    const isService = r.c === 'service' && !r.y && !r.underpass;
    const isKampung = (r.c === 'living_street' || (r.c === 'residential' && (r.w || 5) <= 4.5)) && !r.y && !r.underpass;
    const isFootway = !isJpo && !isKali && !isUnder && (r.c === 'footway' || r.c === 'pedestrian' || r.c === 'path' || r.c === 'steps') && !r.y;
    if (!isJpo && !isKali && !isUnder && !isService && !isKampung && !isFootway) continue;

    const y0 = typeof rd.yfn === 'function' ? rd.yfn(0) : (isJpo ? (r.y || 5.4) : isUnder ? -3.8 : Math.max(0.24, rd.y0 || 0.24));
    const y1 = typeof rd.yfn === 'function' ? rd.yfn(L) : y0;
    const layer = isJpo ? LAYER_ELEVATED : isUnder ? LAYER_UNDERPASS : LAYER_GROUND;
    const kind = isJpo ? 'jpo' : isKali ? 'bridge' : isUnder ? 'underpass' : isService ? 'service' : isKampung ? 'alley' : 'footway';
    const meta = isJpo ? { jpoId: r.id || `jpo_${i}`, osmId: r.id || '' } : { osmId: r.id || '' };

    const ids = _addPolylineChain(nav, pts, y0, y1, rd.yfn || null, layer, kind, r.n || '', meta, isJpo ? 28 : 48, r._walkExact);
    /* Underpass ramp portals connect back up to ground sidewalks at both ends if near ground */
    if (isUnder && ids.length >= 2) {
      const p0 = pts[0], p1 = pts[pts.length - 1];
      const g0 = nav.addNode(p0[0], 0.24, p0[1], LAYER_GROUND, 'underpass', r.n || 'Akses Terowongan', meta);
      const g1 = nav.addNode(p1[0], 0.24, p1[1], LAYER_GROUND, 'underpass', r.n || 'Akses Terowongan', meta);
      _connectVerticalStairWithSlopeCap(nav, g0, ids[0], 'stair', r.n || 'Tangga Terowongan', meta, stats);
      _connectVerticalStairWithSlopeCap(nav, g1, ids[ids.length - 1], 'stair', r.n || 'Tangga Terowongan', meta, stats);
    }

    if (isJpo) stats.jpoDecks++;
    else if (isKali) stats.kaliBridges++;
    else if (isUnder) stats.underpasses++;
    else if (isService) stats.serviceWays++;
    else if (isKampung) stats.kampungAlleys++;
    else stats.footways++;
  }

  /* 3) Explicit 3D Multi-Flight JPO Stair & Lift Vertical Portals (PRESERVING exact `midY`!) */
  for (let i = 0; i < jpoStairs.length; i++) {
    const st = jpoStairs[i];
    if (!st || !Number.isFinite(st.gx) || !Number.isFinite(st.tx)) continue;
    const gy = st.gy ?? 0.24;
    const ty = st.ty ?? 5.4;
    const meta = { jpoId: st.jpoId || `jpo_st_${i}` };
    const nG = nav.addNode(st.gx, gy, st.gz, LAYER_GROUND, 'jpo_foot', st.name || 'Tangga JPO', meta);
    const nT = nav.addNode(st.tx, ty, st.tz, LAYER_ELEVATED, 'jpo_top', st.name || 'Dek JPO', meta);

    const hasMid = Number.isFinite(st.midX) && Number.isFinite(st.midZ)
      && (Math.hypot(st.midX - st.gx, st.midZ - st.gz) > 0.4 || Math.hypot(st.midX - st.tx, st.midZ - st.tz) > 0.4);
    if (hasMid) {
      const midY = Number.isFinite(st.midY) ? st.midY : ((gy + ty) * 0.5);
      const midLayer = midY > 3.5 ? LAYER_ELEVATED : (midY > 0.9 ? LAYER_PLATFORM : LAYER_GROUND);
      const nM = nav.addNode(st.midX, midY, st.midZ, midLayer, 'jpo_landing', st.name || 'Bordes JPO', meta);
      nav.addEdge(nG, nM, 'stair', true, 0.85, meta);
      nav.addEdge(nM, nT, 'stair', true, 0.85, meta);
      const s1 = Math.abs(midY - gy) / Math.max(0.5, Math.hypot(st.midX - st.gx, st.midZ - st.gz));
      const s2 = Math.abs(ty - midY) / Math.max(0.5, Math.hypot(st.tx - st.midX, st.tz - st.midZ));
      const deg = Math.atan(Math.max(s1, s2)) * (180 / Math.PI);
      if (deg > stats.maxStairSlopeDeg) stats.maxStairSlopeDeg = deg;
    } else {
      _connectVerticalStairWithSlopeCap(nav, nG, nT, 'stair', st.name || 'Tangga JPO', meta, stats);
    }
    stats.jpoStairs++;
  }

  /* 4) Crosswalks (`CROSSWALKS`) */
  for (let i = 0; i < crosswalks.length; i++) {
    const xw = crosswalks[i];
    if (!xw) continue;
    const pts = xw.pl?.p || (xw.p0 && xw.p1 ? [xw.p0, xw.p1] : null);
    if (!pts || pts.length < 2) continue;
    const p0 = pts[0], p1 = pts[pts.length - 1];
    if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1.5) continue;
    const meta = { xwId: xw.id ?? `xw_${i}` };
    const n0 = nav.addNode(p0[0], 0.24, p0[1], LAYER_GROUND, 'crosswalk', 'Zebra Cross', meta);
    const n1 = nav.addNode(p1[0], 0.24, p1[1], LAYER_GROUND, 'crosswalk', 'Zebra Cross', meta);
    nav.addEdge(n0, n1, 'crosswalk', true, 1.15, meta);
    stats.crosswalks++;
  }

  /* 5) TransJakarta Halte Decks (`obb`, `poly`, AND `disc` skydecks!) */
  const gatesByDeck = new Map();
  if (halteEvents?.gates?.length) {
    for (let i = 0; i < halteEvents.gates.length; i++) {
      const g = halteEvents.gates[i];
      if (g.deckId >= 0 && !gatesByDeck.has(g.deckId)) gatesByDeck.set(g.deckId, g);
    }
  }
  const deckNodeIds = new Map();
  for (let i = 0; i < halteDecks.length; i++) {
    const d = halteDecks[i];
    if (!d) continue;
    const deckY = d.y ?? 1.15;
    const layerP = deckY > 3.5 ? LAYER_ELEVATED : LAYER_PLATFORM;
    const meta = { deckId: i, osmId: d.id || `halte_${i}` };

    let cx = d.cx ?? d.x, cz = d.cz ?? d.z;
    let gx = NaN, gz = NaN;
    if (d.kind === 'obb' && Number.isFinite(cx) && Number.isFinite(cz)) {
      if (Array.isArray(d.access)) { gx = d.access[0]; gz = d.access[1]; }
      else if (d.access && Number.isFinite(d.access.x)) { gx = d.access.x; gz = d.access.z; }
      else {
        const tx = d.tx ?? 1, tz = d.tz ?? 0, hl = d.hl ?? 8;
        gx = cx - tx * (hl + 6.0);
        gz = cz - tz * (hl + 6.0);
      }
    } else if (d.kind === 'poly' && Array.isArray(d.ring) && d.ring.length >= 3) {
      let sx = 0, sz = 0;
      for (let k = 0; k < d.ring.length; k++) { sx += d.ring[k][0]; sz += d.ring[k][1]; }
      cx = sx / d.ring.length;
      cz = sz / d.ring.length;
      if (Array.isArray(d.access)) { gx = d.access[0]; gz = d.access[1]; }
      else if (d.access && Number.isFinite(d.access.x)) { gx = d.access.x; gz = d.access.z; }
      else {
        const g = gatesByDeck.get(i);
        if (g) {
          const dx = g.x - cx, dz = g.z - cz;
          const dl = Math.hypot(dx, dz) || 1;
          gx = g.x + (dx / dl) * 6.0;
          gz = g.z + (dz / dl) * 6.0;
        } else {
          /* Step outward from first ring vertex */
          const p0 = d.ring[0];
          const dx = p0[0] - cx, dz = p0[1] - cz;
          const dl = Math.hypot(dx, dz) || 1;
          gx = p0[0] + (dx / dl) * 5.5;
          gz = p0[1] + (dz / dl) * 5.5;
        }
      }
    } else if (d.kind === 'disc' && Number.isFinite(cx) && Number.isFinite(cz)) {
      const rDisc = d.r ?? 6.0;
      gx = cx + rDisc + 4.0;
      gz = cz;
    } else {
      continue;
    }

    if (!Number.isFinite(cx) || !Number.isFinite(cz) || !Number.isFinite(gx) || !Number.isFinite(gz)) continue;
    const nG = nav.addNode(gx, 0.24, gz, LAYER_GROUND, 'halte_ramp_foot', d.name || 'Akses Halte', meta);
    const nP = nav.addNode(cx, deckY, cz, layerP, 'halte_deck', d.name || 'Dek Halte', meta);
    deckNodeIds.set(i, nP);
    _connectVerticalStairWithSlopeCap(nav, nG, nP, deckY > 3.5 ? 'stair' : 'ramp', d.name || 'Ramp Halte', meta, stats);
    stats.transitRamps++;
    stats.halteRamps++;
  }

  /* 6) ALL Underground + Elevated + At-Grade MRT/KRL/LRT Rail Station Portals (excluding Tanah Abang depot!) */
  const mergedStations = [];
  const addMergedStation = (st) => {
    if (!st || !Number.isFinite(st.x) || !Number.isFinite(st.z)) return;
    if (isDepotStation(st)) {
      stats.depotsExcluded++;
      return;
    }
    const mode = st.mode || st.kind || 'krl';
    for (let k = 0; k < mergedStations.length; k++) {
      const ex = mergedStations[k];
      if ((ex.mode || ex.kind || 'krl') === mode && Math.hypot(ex.x - st.x, ex.z - st.z) < 65) return;
    }
    mergedStations.push(st);
  };
  for (let i = 0; i < railStations.length; i++) addMergedStation(railStations[i]);
  if (includeCanonicalStations) {
    for (let i = 0; i < CANONICAL_RAIL_PORTALS.length; i++) addMergedStation(CANONICAL_RAIL_PORTALS[i]);
  }

  for (let i = 0; i < mergedStations.length; i++) {
    const st = mergedStations[i];
    const meta = { stationId: st.id || `st_${i}`, mode: st.mode || st.kind || 'krl' };
    const yGround = st.yGround ?? 0.24;
    const yPlat = Number.isFinite(st.yPlat) ? st.yPlat : (Number.isFinite(st.y) ? st.y : 1.35);
    const platX = Number.isFinite(st.platX) ? st.platX : st.x;
    const platZ = Number.isFinite(st.platZ) ? st.platZ : st.z;

    if (st.underground || yPlat < -1.0) {
      /* Underground MRT station: Street portals (ground) -> Concourse (-5.5 m) -> Platform (-11.5 m) */
      const yConc = Number.isFinite(st.yConcourse) ? st.yConcourse : -5.5;
      const nConc = nav.addNode(platX, yConc, platZ, LAYER_UNDERPASS, 'station_concourse', st.name || 'Concourse MRT', meta);
      const nPlat = nav.addNode(platX, yPlat, platZ, LAYER_UNDERPASS, 'station_plat', st.name || 'Peron MRT', meta);
      _connectVerticalStairWithSlopeCap(nav, nConc, nPlat, 'stair', st.name || 'Eskalator MRT', meta, stats);

      const entrances = Array.isArray(st.entrances) && st.entrances.length
        ? st.entrances
        : [{ ref: 'A', x: st.x, z: st.z }];
      for (let ei = 0; ei < entrances.length; ei++) {
        const ent = entrances[ei];
        const nGate = nav.addNode(ent.x, yGround, ent.z, LAYER_GROUND, 'station_gate', `${st.name || 'MRT'} Pintu ${ent.ref || ei + 1}`, meta);
        _connectVerticalStairWithSlopeCap(nav, nGate, nConc, 'stair', `${st.name || 'MRT'} Eskalator`, meta, stats);
        stats.undergroundMrtPortals++;
      }
      stats.stationPortals++;
      stats.transitRamps++;
    } else {
      /* Elevated or At-Grade station: automatically inserts switchback landings if slope > MAX_STAIR_SLOPE (fixes Juanda 67 deg!) */
      const nGate = nav.addNode(st.x, yGround, st.z, LAYER_GROUND, 'station_gate', st.name || 'Pintu Stasiun', meta);
      const layerP = yPlat > 4.0 ? LAYER_ELEVATED : LAYER_PLATFORM;
      const nPlat = nav.addNode(platX, yPlat, platZ, layerP, 'station_plat', st.name || 'Peron Stasiun', meta);
      _connectVerticalStairWithSlopeCap(nav, nGate, nPlat, 'stair', st.name || 'Tangga Stasiun', meta, stats);
      stats.stationPortals++;
      stats.transitRamps++;
    }
  }

  /* 7) Stitch endpoints across all newly added & existing nodes cleanly by elevation layer */
  stats.stitchedLinks += _stitchSemanticGraphNodes(nav, startNodeIdx, roadNear);
}

/**
 * Unified Multi-Layer Semantic Walk Graph Builder & Dynamic Update Controller.
 * Stitches sidewalks, footways, service ways, kampung alleys, multi-flight JPO stairs (`midY`),
 * TransJakarta `poly`+`obb`+`disc` halte decks, all underground+elevated+ground MRT/KRL/LRT station
 * portals (excluding Tanah Abang depot, fixing Juanda's 67-deg ramp), underpasses, and crosswalks
 * into ONE connected `SpatialNavGraph` with live `blockedMask` & dynamic update/invalidate API.
 */
export function buildSemanticWalkGraph(opts = {}) {
  const nav = opts.nav instanceof SpatialNavGraph ? opts.nav : new SpatialNavGraph(8192);
  const stats = {
    sidewalks: 0,
    footways: 0,
    serviceWays: 0,
    jpoDecks: 0,
    jpoStairs: 0,
    kaliBridges: 0,
    underpasses: 0,
    kampungAlleys: 0,
    crosswalks: 0,
    transitRamps: 0,
    halteRamps: 0,
    stationPortals: 0,
    undergroundMrtPortals: 0,
    depotsExcluded: 0,
    stitchedLinks: 0,
    maxStairSlopeDeg: 0,
  };

  _ingestGraphElements(nav, stats, {
    ...opts,
    includeCanonicalStations: opts.includeCanonicalStations !== false,
  });

  /** Incrementally append & stitch newly streamed regional geometry into the live graph */
  const updateGraph = (delta = {}) => {
    const prevNodes = nav.nodes.length;
    _ingestGraphElements(nav, stats, { ...delta, includeCanonicalStations: false });
    return { addedNodes: nav.nodes.length - prevNodes, version: nav.version, stats };
  };

  /** Block a hazard zone (crater, rift, fire, flood, fallen tree, wreck) and invalidate cached routes */
  const invalidateZone = (x, z, radius, maskBits = NAV_BLOCK_CRATER, zoneOpts = null) => {
    const affected = nav.blockRadius(x, z, radius, maskBits, zoneOpts);
    return { affected, version: nav.version };
  };

  /** Restore a hazard zone mask */
  const restoreZone = (x, z, radius, maskBits = NAV_BLOCK_ALL, zoneOpts = null) => {
    const affected = nav.blockRadius(x, z, radius, maskBits, { ...(zoneOpts || {}), unblock: true });
    return { affected, version: nav.version };
  };

  /** Block an entire structure (collapsed JPO, closed station, destroyed building portal) by metadata ID */
  const blockStructure = (metaKey, metaValue, maskBits = NAV_BLOCK_COLLAPSE, blocked = true) => {
    const affected = nav.blockByMeta(metaKey, metaValue, maskBits, blocked);
    return { affected, version: nav.version };
  };

  /** Clear all dynamic disaster blocking masks (`sim.reset()`) */
  const resetBlocks = () => {
    nav.clearBlockedMask();
    return { version: nav.version };
  };

  return {
    nav,
    stats,
    updateGraph,
    invalidateZone,
    restoreZone,
    blockStructure,
    resetBlocks,
  };
}

/**
 * Backwards-compatible alias preserving `build3DWalkConnectors({ roads, jpoStairs, halteDecks, railStations })`.
 */
export function build3DWalkConnectors(opts = {}) {
  return buildSemanticWalkGraph(opts);
}
