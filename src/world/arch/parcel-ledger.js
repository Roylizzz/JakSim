/**
 * JakSim Unified Surface Ownership Index, Canonical Surface Contracts,
 * 2D Forecourt Reservation Ledger & Street-Furniture Exclusion Bridge.
 *
 * Single source of truth for spatial surface ownership across:
 *   - Procedural buildings & parcels (`parcel-composer.js`, `commercial-kits.js`, `place-emitter.js`)
 *   - Roads, sidewalks, junctions & Stage-1 corridors (`roads.js`, `corridor-ownership.js`)
 *   - Terrain, water, plazas, rooftops, planters, props, decals & bridges (`ground.js`, `toolkit.js`)
 *   - Geometry Integrity Gate (`geo-audit.js`, `face-dedup.js`, `ownership-index.mjs`)
 */

/** Reservations that only make sense where a car can physically reach the lot. */
export const VEHICLE_LEDGER_KINDS = Object.freeze(['car_bay', 'parking_gate', 'patwal', 'ambulance',
  'moto_bay', 'moto_shelter', 'moto_stripes', 'drive_thru', 'drive_thru_board', 'curb_cut']);

/**
 * Canonical semantic surface domains & monotonic stacking priority.
 * Higher `rank` wins coplanar deduplication; `minClearanceM` sets the physical vertical
 * separation required above lower layers when surfaces share XZ footprint without a decal contract.
 */
export const SURFACE_DOMAINS = Object.freeze({
  terrain:               Object.freeze({ rank: 10, minClearanceM: 0.00, kind: 'ground' }),
  water_bed:             Object.freeze({ rank: 12, minClearanceM: 0.04, kind: 'ground' }),
  water_surface:         Object.freeze({ rank: 15, minClearanceM: 0.05, kind: 'water' }),
  ground_area:           Object.freeze({ rank: 20, minClearanceM: 0.04, kind: 'ground' }),
  parcel_apron:          Object.freeze({ rank: 25, minClearanceM: 0.04, kind: 'ground' }),
  sidewalk:              Object.freeze({ rank: 30, minClearanceM: 0.04, kind: 'corridor' }),
  road_junction:         Object.freeze({ rank: 34, minClearanceM: 0.03, kind: 'corridor' }),
  road_carriageway:      Object.freeze({ rank: 38, minClearanceM: 0.04, kind: 'corridor' }),
  road_marking:          Object.freeze({ rank: 42, minClearanceM: 0.015, kind: 'decal' }),
  curb_median:           Object.freeze({ rank: 46, minClearanceM: 0.04, kind: 'corridor' }),
  building_plinth:       Object.freeze({ rank: 50, minClearanceM: 0.04, kind: 'structure' }),
  facade_glass:          Object.freeze({ rank: 52, minClearanceM: 0.45, kind: 'structure' }),
  building_shell:        Object.freeze({ rank: 56, minClearanceM: 0.04, kind: 'structure' }),
  facade_trim:           Object.freeze({ rank: 60, minClearanceM: 0.03, kind: 'structure' }),
  roof_membrane:         Object.freeze({ rank: 62, minClearanceM: 0.04, kind: 'roof' }),
  roof_deck:             Object.freeze({ rank: 66, minClearanceM: 0.04, kind: 'roof' }),
  roof_planter_body:     Object.freeze({ rank: 70, minClearanceM: 0.04, kind: 'roof' }),
  roof_planter_rim:      Object.freeze({ rank: 74, minClearanceM: 0.04, kind: 'roof' }),
  roof_planter_soil:     Object.freeze({ rank: 78, minClearanceM: 0.04, kind: 'roof' }),
  bridge_deck:           Object.freeze({ rank: 80, minClearanceM: 0.05, kind: 'structure' }),
  signage_3d:            Object.freeze({ rank: 86, minClearanceM: 0.03, kind: 'signage' }),
  transparent_overlay:   Object.freeze({ rank: 90, minClearanceM: 0.02, kind: 'overlay' }),
  lod_proxy:             Object.freeze({ rank: 95, minClearanceM: 0.00, kind: 'lod' }),
});

/**
 * Explicit semantic contracts that legally govern near-plane or touching geometry.
 * Blanket `allowCoplanar: true` without one of these contracts is banned by the Integrity Gate.
 */
export const COPLANAR_CONTRACTS = Object.freeze({
  FLUSH_BACK_TO_BACK:   'flush_back_to_back',   // opposite normals (dot < -0.985), legal load-bearing contact
  DECAL_ON_HOST:        'decal_on_host',        // explicit thin overlay/marking bound to a named host surface
  TRANSPARENT_OVERLAY:  'transparent_overlay',  // transparent && !depthWrite surface over opaque host
  LOD_EXCLUSIVE:        'lod_exclusive',        // mutually exclusive LOD representations (e.g. bldLod2 vs real)
  SHARED_BOUNDARY_SEAM: 'shared_boundary_seam', // abutting regional/parcel seam sharing boundary edge only
});

export const VALID_COPLANAR_CONTRACTS = new Set(Object.values(COPLANAR_CONTRACTS));

/**
 * Depth-precision-aware minimum safe physical separation (meters) between two same-facing
 * surfaces under JakSim's 24-bit Ortho / Reverse-Z Perspective depth buffer plus any asymmetric
 * shader depth bias (polygonOffsetUnits mismatch or `_rangkaMat` view-space bias).
 */
export function computeDepthSafeSeparationM(opts = {}) {
  const basePlaneEps = opts.basePlaneEps ?? 0.032;
  const maxViewDistM = opts.maxViewDistM ?? 650;
  // At 650m in diorama Ortho/Reverse-Z oblique view (~32 deg grazing), 1-2 ULPs + raster slope quantization ~ 1.2..2.8 cm
  const distTerm = Math.min(0.024, Math.max(0, (maxViewDistM - 120) * 0.000032));
  const poA = opts.polygonOffsetA || null;
  const poB = opts.polygonOffsetB || null;
  const unitsDiff = Math.abs((poA?.[1] ?? 0) - (poB?.[1] ?? 0));
  const factorMag = Math.max(Math.abs(poA?.[0] ?? 0), Math.abs(poB?.[0] ?? 0));
  // Asymmetric rangka view-space bias (`+0.014..0.036 m`) projects to ~1.7x vertical shift at 35 deg elevation!
  const rkShift = (opts.rangkaBucketA !== opts.rangkaBucketB && (opts.rangkaBucketA || opts.rangkaBucketB))
    ? (opts.rangkaViewBiasM ?? 0.036) * 1.75
    : 0;
  // Slope-scaled factor !== 0 introduces unpredictable grazing-angle depth inversion up to ~0.08m
  const factorPenalty = factorMag > 0 ? Math.min(0.12, factorMag * 0.04) : 0;
  const unitPenalty = unitsDiff > 0 ? Math.min(0.025, unitsDiff * 0.003) : 0;
  return +(basePlaneEps + distTerm + rkShift + factorPenalty + unitPenalty).toFixed(4);
}

/** Build a canonical surface identity string for provenance & cross-system ownership. */
export function makeCanonicalSurfaceId({ domain = 'building_shell', featureId = 'anon', role = 'surface', owner = 'world', regionId = '' } = {}) {
  const clean = (s) => String(s ?? '').replace(/[^a-zA-Z0-9_.-]+/g, '_').slice(0, 48) || 'anon';
  return regionId
    ? `${clean(domain)}:${clean(regionId)}:${clean(featureId)}:${clean(role)}@${clean(owner)}`
    : `${clean(domain)}:${clean(featureId)}:${clean(role)}@${clean(owner)}`;
}

/**
 * Spatial-hashed Unified World Surface Ownership Index.
 * Tracks canonical surface claims across roads, sidewalks, terrain areas, parcel aprons,
 * buildings, rooftops, planters, plazas, decals, and regional boundaries in O(1) cell lookups.
 */
export class WorldSurfaceOwnershipIndex {
  constructor(opts = {}) {
    this.cellSize = opts.cellSize ?? 32;
    this.claims = [];
    this.bySurfaceId = new Map();
    this.grid = new Map();
  }

  clear() {
    this.claims.length = 0;
    this.bySurfaceId.clear();
    this.grid.clear();
  }

  _cellKey(gx, gz) {
    return (gx << 16) ^ (gz & 0xffff);
  }

  /**
   * Register a canonical surface claim and detect cross-system ownership conflicts immediately.
   * Returns `{ claim, conflicts }`.
   */
  claim(spec) {
    const domain = SURFACE_DOMAINS[spec.domain] ? spec.domain : 'building_shell';
    const domainCfg = SURFACE_DOMAINS[domain];
    const x0 = Math.min(spec.x0, spec.x1), x1 = Math.max(spec.x0, spec.x1);
    const z0 = Math.min(spec.z0, spec.z1), z1 = Math.max(spec.z0, spec.z1);
    const yMin = Number.isFinite(spec.yMin) ? spec.yMin : 0;
    const yMax = Number.isFinite(spec.yMax) ? spec.yMax : yMin;
    const surfaceId = spec.surfaceId || makeCanonicalSurfaceId({
      domain,
      featureId: spec.featureId ?? (spec.fid >= 0 ? `fid_${spec.fid}` : `claim_${this.claims.length + 1}`),
      role: spec.role || domain,
      owner: spec.owner || spec.sourceFile || 'world',
      regionId: spec.regionId || '',
    });

    const entry = {
      index: this.claims.length,
      surfaceId,
      domain,
      rank: spec.rank ?? domainCfg.rank,
      minClearanceM: spec.minClearanceM ?? domainCfg.minClearanceM,
      featureId: spec.featureId ?? (spec.fid >= 0 ? String(spec.fid) : ''),
      fid: spec.fid ?? -1,
      owner: spec.owner || '',
      sourceFile: spec.sourceFile || '',
      matKey: spec.matKey || '',
      regionId: spec.regionId || '',
      coplanarContract: spec.coplanarContract || null,
      hostSurfaceId: spec.hostSurfaceId || null,
      x0, x1, z0, z1, yMin, yMax,
    };

    const conflicts = this.queryConflicts(entry);
    this.claims.push(entry);
    this.bySurfaceId.set(surfaceId, entry);

    const cs = this.cellSize;
    const gx0 = Math.floor(x0 / cs), gx1 = Math.floor(x1 / cs);
    const gz0 = Math.floor(z0 / cs), gz1 = Math.floor(z1 / cs);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = this._cellKey(gx, gz);
        let arr = this.grid.get(k);
        if (!arr) { arr = []; this.grid.set(k, arr); }
        arr.push(entry.index);
      }
    }
    return { claim: entry, conflicts };
  }

  /** Query all existing claims that spatially and vertically conflict with `cand`. */
  queryConflicts(cand, opts = {}) {
    const cs = this.cellSize;
    const gx0 = Math.floor(cand.x0 / cs), gx1 = Math.floor(cand.x1 / cs);
    const gz0 = Math.floor(cand.z0 / cs), gz1 = Math.floor(cand.z1 / cs);
    const seen = new Set();
    const out = [];
    const minOverlapXZ = opts.minOverlapXZ ?? 0.25;

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = this.grid.get(this._cellKey(gx, gz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const idx = arr[i];
          if (seen.has(idx)) continue;
          seen.add(idx);
          const other = this.claims[idx];
          if (!other || other.surfaceId === cand.surfaceId) continue;
          // Explicit LOD exclusivity or decal-on-host contract bypasses false conflict
          if (cand.coplanarContract === COPLANAR_CONTRACTS.LOD_EXCLUSIVE || other.coplanarContract === COPLANAR_CONTRACTS.LOD_EXCLUSIVE) continue;
          if (cand.coplanarContract === COPLANAR_CONTRACTS.DECAL_ON_HOST && cand.hostSurfaceId === other.surfaceId) continue;
          if (other.coplanarContract === COPLANAR_CONTRACTS.DECAL_ON_HOST && other.hostSurfaceId === cand.surfaceId) continue;

          const ox = Math.min(cand.x1, other.x1) - Math.max(cand.x0, other.x0);
          if (ox <= minOverlapXZ) continue;
          const oz = Math.min(cand.z1, other.z1) - Math.max(cand.z0, other.z0);
          if (oz <= minOverlapXZ) continue;

          // Check top-surface near-coplanarity (primary z-fighting signature on horizontal world surfaces)
          const topDiff = Math.abs(cand.yMax - other.yMax);
          const reqClear = Math.max(cand.minClearanceM ?? 0.03, other.minClearanceM ?? 0.03);
          if (topDiff < reqClear) {
            out.push({
              code: 'CROSS_SYSTEM_SURFACE_OVERLAP',
              surfaceId: cand.surfaceId,
              otherSurfaceId: other.surfaceId,
              domain: cand.domain,
              otherDomain: other.domain,
              owner: cand.owner,
              otherOwner: other.owner,
              sourceFile: cand.sourceFile,
              otherSourceFile: other.sourceFile,
              topDiffM: +topDiff.toFixed(4),
              requiredClearanceM: +reqClear.toFixed(4),
              overlapAreaM2: +(ox * oz).toFixed(3),
              pos: [
                (Math.max(cand.x0, other.x0) + Math.min(cand.x1, other.x1)) * 0.5,
                (cand.yMax + other.yMax) * 0.5,
                (Math.max(cand.z0, other.z0) + Math.min(cand.z1, other.z1)) * 0.5,
              ],
            });
          }
        }
      }
    }
    return out;
  }

  /** Query all claims overlapping a world XZ box. */
  queryBox(x0, x1, z0, z1) {
    const cs = this.cellSize;
    const gx0 = Math.floor(Math.min(x0, x1) / cs), gx1 = Math.floor(Math.max(x0, x1) / cs);
    const gz0 = Math.floor(Math.min(z0, z1) / cs), gz1 = Math.floor(Math.max(z0, z1) / cs);
    const seen = new Set();
    const out = [];
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = this.grid.get(this._cellKey(gx, gz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const idx = arr[i];
          if (seen.has(idx)) continue;
          seen.add(idx);
          const c = this.claims[idx];
          if (c.x1 >= x0 && c.x0 <= x1 && c.z1 >= z0 && c.z0 <= z1) out.push(c);
        }
      }
    }
    return out;
  }
}

export class ParcelOccupancyLedger {
  constructor(edgeLen = 0, frontClear = 8) {
    this.edgeLen = edgeLen;
    this.frontClear = frontClear;
    this.rects = []; // { u0, u1, o0, o1, kind }
    this.denied = null;
  }

  /** Make every later `tryReserve` of these kinds fail, so callers skip emitting them (context veto, not collision). */
  deny(kinds) {
    if (!this.denied) this.denied = new Set();
    for (const k of kinds) this.denied.add(k);
  }

  /** Check whether `(u0..u1, o0..o1)` overlaps any existing reservation (optionally allowing overlap with kinds in `ignoreKinds`). */
  isFree(u0, u1, o0, o1, pad = 0.15, ignoreKinds = null) {
    const a0 = Math.min(u0, u1) - pad, a1 = Math.max(u0, u1) + pad;
    const b0 = Math.min(o0, o1) - pad, b1 = Math.max(o0, o1) + pad;
    for (let i = 0; i < this.rects.length; i++) {
      const r = this.rects[i];
      if (ignoreKinds && ignoreKinds.has(r.kind)) continue;
      if (a1 <= r.u0 || a0 >= r.u1 || b1 <= r.o0 || b0 >= r.o1) continue;
      return false;
    }
    return true;
  }

  /** Reserve a rectangle if free; returns `true` if successfully reserved. */
  tryReserve(u0, u1, o0, o1, kind, pad = 0.12, ignoreKinds = null) {
    if (this.denied && this.denied.has(kind)) return false;
    if (this.accepts && !this.accepts(u0, u1, o0, o1, kind)) return false;
    if (!this.isFree(u0, u1, o0, o1, pad, ignoreKinds)) return false;
    this.rects.push({
      u0: Math.min(u0, u1),
      u1: Math.max(u0, u1),
      o0: Math.min(o0, o1),
      o1: Math.max(o0, o1),
      kind,
    });
    return true;
  }

  /** Force-reserve a priority architectural zone (e.g., main entrance clear corridor or curb cut). */
  reserveForce(u0, u1, o0, o1, kind) {
    this.rects.push({
      u0: Math.min(u0, u1),
      u1: Math.max(u0, u1),
      o0: Math.min(o0, o1),
      o1: Math.max(o0, o1),
      kind,
    });
  }

  /** Find a free slot along `u` within `[uMin, uMax]` for an item of width `w` at depth `[o0, o1]`. */
  findFreeSlotU(w, o0, o1, uMin, uMax, step = 0.75, pad = 0.18) {
    const hw = w * 0.5;
    for (let u = uMin + hw; u <= uMax - hw + 1e-4; u += step) {
      if (this.isFree(u - hw, u + hw, o0, o1, pad)) return u;
    }
    return null;
  }

  hasKind(kind) {
    for (let i = 0; i < this.rects.length; i++) {
      if (this.rects[i].kind === kind) return true;
    }
    return false;
  }
}

/**
 * Register a commercial parcel / parking gate forecourt into `ctx.CUSTOM_STERILE_RECTS`
 * (consumed by `street-furniture.js`) so generic street benches, lamps, and parked motorbikes
 * never clip into driveways, parking barriers, guardhouses, or minimarket aprons.
 */
export function registerParcelExclusion(ctx, cx, cz, hx, hz, ang = 0, tag = 'parcel') {
  if (!ctx) return;
  if (!ctx.CUSTOM_STERILE_RECTS) ctx.CUSTOM_STERILE_RECTS = [];
  // Re-registering the same site (streamed re-emit, jittered anchor) must not grow the list, but a
  // differently sized rect nearby is a separate claim and has to survive
  const arr = ctx.CUSTOM_STERILE_RECTS;
  for (let i = arr.length - 1; i >= Math.max(0, arr.length - 64); i--) {
    const r = arr[i];
    if (Math.hypot((r.cx ?? r.x ?? 0) - cx, (r.cz ?? r.z ?? 0) - cz) < 2.8 && Math.abs((r.hx ?? hx) - hx) < 1.0 && Math.abs((r.hz ?? hz) - hz) < 1.0) return;
  }
  const cos = Math.abs(Math.cos(ang)), sin = Math.abs(Math.sin(ang));
  const rx = hx * cos + hz * sin;
  const rz = hx * sin + hz * cos;
  arr.push({
    x0: cx - rx, x1: cx + rx,
    z0: cz - rz, z1: cz + rz,
    cx, cz, hx, hz, ang, tag,
  });
  if (ctx._surfaceOwnership?.claim) {
    ctx._surfaceOwnership.claim({
      domain: 'parcel_apron',
      featureId: `${tag}_${Math.round(cx)}_${Math.round(cz)}`,
      role: tag,
      owner: tag,
      x0: cx - rx, x1: cx + rx,
      z0: cz - rz, z1: cz + rz,
      yMin: -0.15, yMax: 0.22,
    });
  }
}
