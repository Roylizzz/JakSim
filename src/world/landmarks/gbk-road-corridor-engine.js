import { isGbkSouthParkingStrip } from '../streetscape/gbk-south-access.js';
import { istoraApproach } from '../streetscape/istora-arrival-plan.js';
import * as THREE from 'three';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import {
  GBK_GATES,
  isOutsideSugbkSibling,
} from './gbk-precinct-plan.js';

/**
 * WHOLE-GBK CURVE-FOLLOWING OSM ROAD CORRIDOR & STREETSCAPE ENGINE
 * -----------------------------------------------------------------
 * Replaces ALL coarse straight-chord boulevard/fence spines across Gelora Bung Karno
 * (`Jl. Pintu Satu Senayan`, `Jl. Asia Afrika`, `Jl. Gerbang Pemuda`, `Jl. Jenderal Sudirman`,
 * and internal GBK avenues) with continuous, Chaikin-smoothed, extruded 3D curved ribbons
 * driven directly by live `REC.r` OSM road polylines!
 *
 * Hard Guarantees:
 * - Every curb, bike lane, sidewalk, yellow tactile guide, iron picket fence, clipped hedge,
 *   bollard, storm grate, PJU lamp, bench, trash bin, Halte Bus shelter, and boulevard tree
 *   follows the exact curve of the real OSM road (`<= 2.2 m` chord resolution).
 * - Automatic spatial-grid road/driveway/gate/building clipping breaks every curved ribbon
 *   cleanly at junctions, driveways, and all 12 GBK gate mouths (ZERO road/driveway overlap!).
 * - Zero `Math.random()`, zero new literal `patch()` keys, strictly outside SUGBK sibling ellipse.
 */

const VEH_ROAD_RE = /^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|service|busway)$/;

const GBK_BOUNDS = Object.freeze({ x0: -3265, x1: -2025, z0: 3255, z1: 4585 });
const GBK_CENTER = Object.freeze({ x: -2700, z: 3900 });

const PERIMETER_ROAD_NAMES = new Set([
  'Jalan Pintu Satu Senayan',
  'Jalan Asia Afrika',
  'Jalan Gerbang Pemuda',
  'Jalan Jenderal Sudirman',
]);

const INTERNAL_AVENUE_NAMES = new Set([
  'Jalan Lingkar Stadion',
  'Jalan Plaza Barat',
  'Jalan Plaza Timur',
  'Jalan Plaza Selatan',
]);

function defaultRoadWidth(cls) {
  switch (cls) {
    case 'motorway': return 14.0;
    case 'trunk': return 12.0;
    case 'primary': return 9.0;
    case 'secondary': return 6.2;
    case 'tertiary': return 5.8;
    case 'busway': return 5.5;
    case 'unclassified': return 5.2;
    case 'residential': return 4.6;
    case 'service': return 3.8;
    default: return 4.5;
  }
}

/**
 * Chaikin corner-rounding subdivision (preserves endpoints, clamps trim to <= 28% of segment
 * so junctions remain anchored) followed by uniform arc-length resampling (`<= maxStep`).
 */
export function smoothAndResamplePolyline(rawPts, maxStep = 2.2) {
  if (!rawPts || rawPts.length < 2) return [];
  let pts = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    const prev = pts[pts.length - 1];
    if (Math.hypot(rawPts[i][0] - prev[0], rawPts[i][1] - prev[1]) > 0.25) {
      pts.push(rawPts[i]);
    }
  }
  if (pts.length < 2) return [];

  // 2 Chaikin passes on interior corners to turn polygonal OSM bends into smooth architectural curves
  for (let pass = 0; pass < 2; pass++) {
    if (pts.length < 3) break;
    const next = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
      const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const d1 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      if (d0 < 0.4 || d1 < 0.4) {
        next.push(p1);
        continue;
      }
      const trim0 = Math.min(d0 * 0.26, 3.6);
      const trim1 = Math.min(d1 * 0.26, 3.6);
      const qx = p1[0] - ((p1[0] - p0[0]) / d0) * trim0;
      const qz = p1[1] - ((p1[1] - p0[1]) / d0) * trim0;
      const rx = p1[0] + ((p2[0] - p1[0]) / d1) * trim1;
      const rz = p1[1] + ((p2[1] - p1[1]) / d1) * trim1;
      next.push([qx, qz], [rx, rz]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }

  // Uniform arc-length resampling
  const dense = [];
  let totalS = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (len < 0.05) continue;
    const n = Math.max(1, Math.ceil(len / maxStep));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      dense.push({ x: p0[0] + (p1[0] - p0[0]) * t, z: p0[1] + (p1[1] - p0[1]) * t, s: totalS + len * t });
    }
    totalS += len;
  }
  const last = pts[pts.length - 1];
  dense.push({ x: last[0], z: last[1], s: totalS });
  if (dense.length < 2) return [];

  // Compute smooth central-difference unit tangents & left normals `(-tz, tx)`
  for (let i = 0; i < dense.length; i++) {
    const a = dense[Math.max(0, i - 1)];
    const b = dense[Math.min(dense.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    dense[i].tx = dx;
    dense[i].tz = dz;
    dense[i].nx = -dz;
    dense[i].nz = dx;
  }
  return dense;
}

/**
 * Watertight continuous curved 3D solid ribbon BufferGeometry following `samples`
 * between lateral offsets `[offInner, offOuter]` along `(nx, nz)` and `[y0, y1]`.
 * Verified outward/upward CCW triangle winding + UVs compatible with LMK.flush().
 */
export function buildCurvedStripGeo(samples, offA, offB, y0, y1) {
  if (!samples || samples.length < 2) return null;
  const o0 = Math.min(offA, offB);
  const o1 = Math.max(offA, offB);
  if (o1 - o0 < 0.02 || y1 - y0 < 0.005) return null;

  const inner = [];
  const outer = [];
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const ix = p.x + p.nx * o0, iz = p.z + p.nz * o0;
    const ox = p.x + p.nx * o1, oz = p.z + p.nz * o1;
    // Guard against tight-radius self-intersection: only append if advancing along local tangent
    if (inner.length > 0) {
      const pi = inner[inner.length - 1], po = outer[outer.length - 1];
      const di = (ix - pi[0]) * p.tx + (iz - pi[1]) * p.tz;
      const do_ = (ox - po[0]) * p.tx + (oz - po[1]) * p.tz;
      if (di < 0.08 || do_ < 0.08) continue;
    }
    inner.push([ix, iz, p.s]);
    outer.push([ox, oz, p.s]);
  }
  if (inner.length < 2) return null;

  const pos = [];
  const uvs = [];
  const pushTri = (a, b, c, ua, ub, uc) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  const pushQuad = (a, b, c, d, u0, u1) => {
    pushTri(a, b, c, [u0, 0], [u1, 0], [u1, 1]);
    pushTri(a, c, d, [u0, 0], [u1, 1], [u0, 1]);
  };

  for (let i = 0; i < inner.length - 1; i++) {
    const a0 = inner[i], a1 = inner[i + 1];
    const b0 = outer[i], b1 = outer[i + 1];
    const u0 = a0[2] * 0.25, u1 = a1[2] * 0.25;

    const A0t = [a0[0], y1, a0[1]], A1t = [a1[0], y1, a1[1]];
    const B0t = [b0[0], y1, b0[1]], B1t = [b1[0], y1, b1[1]];
    const A0b = [a0[0], y0, a0[1]], A1b = [a1[0], y0, a1[1]];
    const B0b = [b0[0], y0, b0[1]], B1b = [b1[0], y0, b1[1]];

    // Top face (+Y)
    pushTri(A0t, B0t, A1t, [u0, 0], [u0, 1], [u1, 0]);
    pushTri(B0t, B1t, A1t, [u0, 1], [u1, 1], [u1, 0]);
    // Bottom face (-Y)
    pushTri(A0b, A1b, B0b, [u0, 0], [u1, 0], [u0, 1]);
    pushTri(B0b, A1b, B1b, [u0, 1], [u1, 0], [u1, 1]);
    // Outer side wall (+N)
    pushQuad(B0b, B1b, B1t, B0t, u0, u1);
    // Inner side wall (-N)
    pushQuad(A1b, A0b, A0t, A1t, u1, u0);
  }
  // Start cap (-T) & End cap (+T)
  const sA = inner[0], sB = outer[0];
  pushQuad([sA[0], y0, sA[1]], [sB[0], y0, sB[1]], [sB[0], y1, sB[1]], [sA[0], y1, sA[1]], 0, 1);
  const eA = inner[inner.length - 1], eB = outer[outer.length - 1];
  pushQuad([eB[0], y0, eB[1]], [eA[0], y0, eA[1]], [eA[0], y1, eA[1]], [eB[0], y1, eB[1]], 0, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-9) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function distToRingEdge(x, z, ring) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (d < best) best = d;
  }
  return best;
}

export function initGbkRoadCorridorEngine(ctx) {
  const { frame } = ctx.LK;
  const { LMK, REC, archSolidPBR, archGlassPBR, box, cyl, pts2 } = ctx;
  const DET = LMK;
  const EXTRA_TREES = (ctx.state ||= {}).EXTRA_TREES ||= [];
  const EXTRA_SHRUBS = typeof window !== 'undefined' ? (window.__EXTRA_SHRUBS ||= []) : [];

  if (!REC || !Array.isArray(REC.r) || typeof pts2 !== 'function') return;

  /* ---------- 1) Fast Spatial Grids for ALL Vehicular Roads & Buildings in GBK ---------- */
  const CELL = 32;
  const roadGrid = new Map();
  const roadKey = (gx, gz) => `${gx},${gz}`;
  const allGbkVehSegs = [];
  const targetWays = [];

  for (let i = 0; i < REC.r.length; i++) {
    const r = REC.r[i];
    if (!r || !r.p || !VEH_ROAD_RE.test(r.c || '')) continue;
    if ((r.y || 0) > 0.6 || (r.y || 0) < -0.5 || r.underpass) continue;
    const pts = pts2(r.p);
    if (pts.length < 2) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < pts.length; k++) {
      const px = pts[k][0], pz = pts[k][1];
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    if (x1 < GBK_BOUNDS.x0 - 30 || x0 > GBK_BOUNDS.x1 + 30 || z1 < GBK_BOUNDS.z0 - 30 || z0 > GBK_BOUNDS.z1 + 30) continue;

    const w = (Number.isFinite(r.w) && r.w > 0) ? r.w : defaultRoadWidth(r.c);
    const hw = w * 0.5;
    for (let k = 0; k + 1 < pts.length; k++) {
      const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
      const seg = { ax, az, bx, bz, hw, id: r.id, cls: r.c };
      allGbkVehSegs.push(seg);
      const gx0 = Math.floor((Math.min(ax, bx) - hw - 8) / CELL);
      const gx1 = Math.floor((Math.max(ax, bx) + hw + 8) / CELL);
      const gz0 = Math.floor((Math.min(az, bz) - hw - 8) / CELL);
      const gz1 = Math.floor((Math.max(az, bz) + hw + 8) / CELL);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = roadKey(gx, gz);
          let arr = roadGrid.get(key);
          if (!arr) { arr = []; roadGrid.set(key, arr); }
          arr.push(seg);
        }
      }
    }

    const nm = r.n || '';
    const isPerim = PERIMETER_ROAD_NAMES.has(nm);
    const isInternalNamed = INTERNAL_AVENUE_NAMES.has(nm);
    // Also include major unnamed GBK internal service avenues inside GBK perimeter (excluding tiny parking stub aisles < 38 m)
    let lenSum = 0;
    for (let k = 0; k + 1 < pts.length; k++) lenSum += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
    const inGbkCore = x0 > -3220 && x1 < -2070 && z0 > 3310 && z1 < 4440;
    const isInternalSpine = !isPerim && !isInternalNamed && r.c === 'service' && inGbkCore && lenSum >= 48.0;

    if (isPerim || isInternalNamed || isInternalSpine) {
      targetWays.push({
        id: r.id,
        name: nm,
        cls: r.c,
        hw,
        pts,
        kind: isPerim ? 'perimeter' : (isInternalNamed ? 'internal_avenue' : 'internal_spine'),
      });
    }
  }

  // Exact minimum clearance from (x, z) to ANY vehicular carriageway edge (`< 0` means INSIDE road asphalt!)
  const minRoadClearance = (x, z) => {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    const arr = roadGrid.get(roadKey(gx, gz));
    if (!arr) return 999;
    let best = 999;
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
      const d = Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) - s.hw;
      if (d < best) best = d;
    }
    return best;
  };

  // Building footprint spatial grid so ZERO curbs, fences, shelters, or trees ever intersect a building!
  const bldGrid = new Map();
  if (Array.isArray(REC.b)) {
    for (let i = 0; i < REC.b.length; i++) {
      const b = REC.b[i];
      if (!b || !b.r?.[0]) continue;
      const ring = pts2(b.r[0]);
      if (ring.length < 3) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < ring.length; k++) {
        const px = ring[k][0], pz = ring[k][1];
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
      }
      if (x1 < GBK_BOUNDS.x0 - 20 || x0 > GBK_BOUNDS.x1 + 20 || z1 < GBK_BOUNDS.z0 - 20 || z0 > GBK_BOUNDS.z1 + 20) continue;
      const rec = { ring, x0, x1, z0, z1 };
      const gx0 = Math.floor((x0 - 6) / CELL), gx1 = Math.floor((x1 + 6) / CELL);
      const gz0 = Math.floor((z0 - 6) / CELL), gz1 = Math.floor((z1 + 6) / CELL);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = roadKey(gx, gz);
          let arr = bldGrid.get(key);
          if (!arr) { arr = []; bldGrid.set(key, arr); }
          arr.push(rec);
        }
      }
    }
  }

  const istora = istoraApproach(ctx.roadIntel);
  const hitsAnyBuilding = (x, z, pad = 1.2) => {
    if (istora.reserved(x,z,pad) || isGbkSouthParkingStrip(x,z,pad)) return true;
    const arr = bldGrid.get(roadKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad) continue;
      if (pointInRing(x, z, b.ring) || distToRingEdge(x, z, b.ring) < pad) return true;
    }
    return false;
  };

  const nearGateMouth = (x, z, rad = 11.5) => {
    for (let i = 0; i < GBK_GATES.length; i++) {
      const g = GBK_GATES[i];
      if (Math.hypot(x - g.cx, z - g.cz) < rad) return true;
    }
    return false;
  };

  // Curated exclusion boxes where bespoke plazas/ramps already own the ground (e.g., Plaza Senayan / Senayan City west curb)
  const inSenayanMallCurbZone = (x, z) => (
    (x >= -3430 && x <= -3170 && z >= 4450 && z <= 4960) ||
    (x >= -2635 && x <= -2582 && z >= 4424 && z <= 4474) // CITIUS arch pier zone
  );

  /* ---------- 2) Shared PBR Materials (ZERO new literal patch() keys!) ---------- */
  const matGraniteLt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9cbc6, roughness: 0.64, metalness: 0.04 }), 'grcGrL', { scale: 0.44, wetK: 0.24 });
  const matGraniteDk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x565b62, roughness: 0.68, metalness: 0.05 }), 'grcGrD', { scale: 0.46, wetK: 0.26 });
  const matTerraWalk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xac634a, roughness: 0.72, metalness: 0.03 }), 'grcTrW', { scale: 0.44, wetK: 0.26 });
  const matBikeGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x267e4d, roughness: 0.72, metalness: 0.02 }), 'grcBkG', { scale: 0.42, wetK: 0.22 });
  const matTactileY  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2b724, roughness: 0.64, metalness: 0.04 }), 'grcTcY', { scale: 0.34, wetK: 0.18 });
  const matCharcoal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.42, metalness: 0.48 }), 'grcChr', { scale: 0.36, wetK: 0.18 });
  const matSteelSilv = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.36, metalness: 0.56 }), 'grcSlv', { scale: 0.34, wetK: 0.16 });
  const matPureWhite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.38, metalness: 0.04 }), 'grcWht', { scale: 0.32, wetK: 0.16 });
  const matHedge     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x235c28, roughness: 0.84, metalness: 0.01 }), 'grcHdg', { scale: 0.48, wetK: 0.24 });
  const matTeak      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7e5636, roughness: 0.62, metalness: 0.05 }), 'grcTek', { scale: 0.36, wetK: 0.24 });
  const matGbkRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc22b2f, roughness: 0.40, metalness: 0.12 }), 'grcRed', { scale: 0.36, wetK: 0.18 });
  const matWarmLed   = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xfff0c8, emissive: new THREE.Color(0xffbe54), emissiveIntensity: 1.18, roughness: 0.24, metalness: 0.06,
  }), 'grcWLd', { scale: 0.30, wetK: 0.08 });
  const matDarkGlass = archGlassPBR(new THREE.MeshStandardMaterial({
    color: 0x22333f, roughness: 0.10, metalness: 0.44,
  }), 'grcDGl', { tint: 0.18 });

  const fidCor = -1;

  /** Split a curved sample array into contiguous runs where EVERY point clears roads, buildings, gates & SUGBK. */
  const splitClearRuns = (samples, offA, offB, opts = {}) => {
    const { roadPad = 0.25, bldPad = 1.1, skipGates = true, gateRad = 11.5 } = opts;
    const oMid = (offA + offB) * 0.5;
    const runs = [];
    let cur = [];
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      const tests = [
        [p.x + p.nx * offA, p.z + p.nz * offA],
        [p.x + p.nx * oMid, p.z + p.nz * oMid],
        [p.x + p.nx * offB, p.z + p.nz * offB],
      ];
      let ok = true;
      for (let k = 0; k < tests.length; k++) {
        const [tx, tz] = tests[k];
        if (tx < GBK_BOUNDS.x0 || tx > GBK_BOUNDS.x1 || tz < GBK_BOUNDS.z0 || tz > GBK_BOUNDS.z1) { ok = false; break; }
        if (!isOutsideSugbkSibling(tx, tz, 4.0)) { ok = false; break; }
        if (inSenayanMallCurbZone(tx, tz)) { ok = false; break; }
        if (minRoadClearance(tx, tz) < roadPad) { ok = false; break; }
        if (hitsAnyBuilding(tx, tz, bldPad)) { ok = false; break; }
        if (skipGates && nearGateMouth(tx, tz, gateRad)) { ok = false; break; }
      }
      if (ok) {
        cur.push(p);
      } else {
        if (cur.length >= 2) runs.push(cur);
        cur = [];
      }
    }
    if (cur.length >= 2) runs.push(cur);
    return runs;
  };

  // Spatial deduplication for lamps, trees, bins & bus shelters across overlapping OSM ways
  const placedLamps = [];
  const placedHalte = [];
  const placedTrees = [];
  const tooClose = (list, x, z, minD) => {
    const m2 = minD * minD;
    for (let i = 0; i < list.length; i++) {
      const dx = list[i][0] - x, dz = list[i][1] - z;
      if (dx * dx + dz * dz < m2) return true;
    }
    return false;
  };

  const putPjuLamp = (x, z, yaw, armSign) => {
    if (tooClose(placedLamps, x, z, 18.0)) return;
    if (minRoadClearance(x, z) < 0.85 || hitsAnyBuilding(x, z, 1.4) || !isOutsideSugbkSibling(x, z, 4.0)) return;
    placedLamps.push([x, z]);
    DET.put(matCharcoal, cyl(x, z, PLINTH_EMBED_Y, 7.6 - PLINTH_EMBED_Y, 0.11, 0.068, 6), fidCor);
    const fl = frame(x, z, yaw);
    DET.put(matCharcoal, box(fl, 0, armSign * 0.72, 7.45, 0.14, 0.12, 1.55), fidCor);
    DET.put(matWarmLed,  box(fl, 0, armSign * 1.32, 7.36, 0.34, 0.10, 0.58), fidCor);
  };

  const putParkLamp = (x, z) => {
    if (tooClose(placedLamps, x, z, 15.0)) return;
    if (minRoadClearance(x, z) < 0.75 || hitsAnyBuilding(x, z, 1.4) || !isOutsideSugbkSibling(x, z, 4.0)) return;
    placedLamps.push([x, z]);
    DET.put(matCharcoal, cyl(x, z, PLINTH_EMBED_Y, 4.6 - PLINTH_EMBED_Y, 0.075, 0.055, 6), fidCor);
    DET.put(matCharcoal, cyl(x, z, 4.46, 0.18, 0.26, 0.16, 8), fidCor);
    DET.put(matWarmLed,  cyl(x, z, 4.38, 0.10, 0.22, 0.22, 8), fidCor);
  };

  const putBollard = (x, z) => {
    if (minRoadClearance(x, z) < 0.50 || hitsAnyBuilding(x, z, 0.9) || !isOutsideSugbkSibling(x, z, 3.5)) return;
    DET.put(matCharcoal,  cyl(x, z, 0.18, 0.92, 0.085, 0.085, 8), fidCor);
    DET.put(matPureWhite, cyl(x, z, 0.92, 0.10, 0.088, 0.088, 8), fidCor);
  };

  const putDrainGrate = (x, z, yaw) => {
    if (!isOutsideSugbkSibling(x, z, 3.5) || hitsAnyBuilding(x, z, 0.8)) return;
    const fg = frame(x, z, yaw);
    DET.put(matCharcoal, box(fg, 0, 0, 0.06, 0.92, 0.05, 0.42), fidCor);
  };

  const putCurvedHalteShelter = (x, z, yaw, faceSign) => {
    if (tooClose(placedHalte, x, z, 110.0)) return;
    const fh = frame(x, z, yaw);
    // Strict 9-point footprint clearance against EVERY vehicular & service road + building!
    for (const du of [-4.6, 0, 4.6]) for (const dv of [-1.8, 0, 1.8]) {
      const [cx, cz] = fh.P(du, dv);
      if (minRoadClearance(cx, cz) < 1.35 || hitsAnyBuilding(cx, cz, 2.0) || !isOutsideSugbkSibling(cx, cz, 5.0) || nearGateMouth(cx, cz, 14.0)) {
        return;
      }
    }
    placedHalte.push([x, z]);
    LMK.put(matGraniteLt, box(fh, 0, 0, PLINTH_EMBED_Y, 8.6, 0.26 - PLINTH_EMBED_Y, 2.9), fidCor);
    const backV = -faceSign * 0.95;
    for (const su of [-3.3, 0, 3.3]) {
      LMK.put(matCharcoal, box(fh, su, backV, 0.24, 0.16, 2.88, 0.16), fidCor);
    }
    LMK.put(matDarkGlass, box(fh, 0, backV, 0.56, 6.4, 2.15, 0.10), fidCor);
    // Sleek 3-segment curved cantilevered aluminum shelter roof
    for (let s = -1; s <= 1; s++) {
      const gRoof = new THREE.BoxGeometry(8.8, 0.14, 1.15);
      gRoof.rotateX(s * -0.14 * faceSign);
      gRoof.rotateY(fh.ry);
      const [rx, rz] = fh.P(0, s * 1.05);
      gRoof.translate(rx, 3.18 - Math.abs(s) * 0.08, rz);
      LMK.put(matSteelSilv, gRoof, fidCor);
    }
    DET.put(matWarmLed, box(fh, 0, 0, 3.06, 7.0, 0.08, 0.14), fidCor);
    DET.put(matTeak,    box(fh, 0, backV + faceSign * 0.52, 0.62, 4.4, 0.08, 0.52), fidCor);
    for (const su of [-1.7, 1.7]) {
      DET.put(matCharcoal, box(fh, su, backV + faceSign * 0.52, 0.24, 0.10, 0.38, 0.44), fidCor);
    }
    // Adjacent matte-black Jakarta wayfinding bus monolith
    const [mx, mz] = fh.P(5.2, 0);
    if (minRoadClearance(mx, mz) >= 1.1 && !hitsAnyBuilding(mx, mz, 1.5)) {
      DET.put(matCharcoal,  box(fh, 5.2, 0, PLINTH_EMBED_Y, 0.24, 2.65 - PLINTH_EMBED_Y, 0.92), fidCor);
      DET.put(matGbkRed,    box(fh, 5.2, 0, 2.25, 0.28, 0.38, 0.86), fidCor);
      DET.put(matPureWhite, box(fh, 5.2, 0, 1.45, 0.27, 0.72, 0.78), fidCor);
    }
  };

  const putStreetTree = (x, z, sp, sc = 0.90) => {
    if (tooClose(placedTrees, x, z, 11.5)) return;
    if (minRoadClearance(x, z) < 2.25 || hitsAnyBuilding(x, z, 3.2) || !isOutsideSugbkSibling(x, z, 5.0) || nearGateMouth(x, z, 13.0)) return;
    placedTrees.push([x, z]);
    LMK.put(matGraniteDk, cyl(x, z, 0.14, 0.18, 1.05, 1.05, 10), fidCor);
    EXTRA_TREES.push([x, z, sp, sc, 1.0, 2]);
    EXTRA_SHRUBS.push([x + 0.85, 0.22, z + 0.55, (x * 0.3 + z * 0.2) % 6.28, 0.62, 0.48, 0.62, 0.16, 0.48, 0.18]);
  };

  /* ---------- 3) Emit Continuous Curved Streetscape Along Every Target GBK Road ---------- */
  const speciesCycle = [11, 13, 3, 11, 8];

  for (let wIdx = 0; wIdx < targetWays.length; wIdx++) {
    const way = targetWays[wIdx];
    // The Pintu 5 walk owns lamp, tree, seating and drain offsets here.
    if (way.id === 'w1109613969') continue;
    const samples = smoothAndResamplePolyline(way.pts, 2.2);
    if (samples.length < 2) continue;

    // Determine which normal side points TOWARD GBK core (`(-2700, 3900)`)
    const mid = samples[Math.floor(samples.length * 0.5)];
    const toGbkX = GBK_CENTER.x - mid.x, toGbkZ = GBK_CENTER.z - mid.z;
    const gbkSideSign = (mid.nx * toGbkX + mid.nz * toGbkZ) >= 0 ? 1 : -1;

    if (way.kind === 'perimeter') {
      // Detect whether a given flank (`side`) is a narrow dual-carriageway center median (another carriageway within 13 m!)
      const isMedianFlank = (p, side, hw) => {
        for (const d of [hw + 2.5, hw + 5.0, hw + 8.0, hw + 11.0]) {
          if (minRoadClearance(p.x + p.nx * side * d, p.z + p.nz * side * d) < 0.0) return true;
        }
        return false;
      };

      // Dress BOTH flanks: narrow dual-carriageway center medians get curved green turf + clipped hedge;
      // true outer sidewalks get curved kanstin, green bike lane, granite/terracotta sidewalk, yellow tactile & iron fence!
      for (const side of [gbkSideSign, -gbkSideSign]) {
        const isGbkSide = side === gbkSideSign;
        const hw = way.hw;
        // Partition samples into outer-sidewalk samples vs narrow center-median samples
        const outerSamples = [];
        const medianSamples = [];
        for (let i = 0; i < samples.length; i++) {
          if (isMedianFlank(samples[i], side, hw)) medianSamples.push(samples[i]);
          else outerSamples.push(samples[i]);
        }

        // M) Narrow dual-carriageway center median: clean curved kanstin curb + green turf + clipped ornamental hedge + twin-arm PJU!
        if (medianSamples.length >= 2) {
          const medRuns = splitClearRuns(medianSamples, side * (hw + 0.16), side * (hw + 1.55), { roadPad: 0.14, bldPad: 0.8, skipGates: false });
          for (const run of medRuns) {
            const gMCurb = buildCurvedStripGeo(run, side * (hw + 0.16), side * (hw + 0.44), PLINTH_EMBED_Y, 0.28);
            if (gMCurb) LMK.put(matGraniteDk, gMCurb, fidCor);
            const gMHedge = buildCurvedStripGeo(run, side * (hw + 0.48), side * (hw + 1.48), 0.12, 0.62);
            if (gMHedge) LMK.put(matHedge, gMHedge, fidCor);
            for (let i = 0; i < run.length; i++) {
              const p = run[i];
              if (i % 10 === 4) {
                putPjuLamp(p.x + p.nx * side * (hw + 0.95), p.z + p.nz * side * (hw + 0.95), Math.atan2(p.tz, p.tx), -side);
              }
            }
          }
        }
        if (outerSamples.length < 2) continue;

        // A) Continuous curved kanstin curb (`hw + 0.16 .. hw + 0.46 m`) on true outer sidewalk flanks
        const curbRuns = splitClearRuns(outerSamples, side * (hw + 0.16), side * (hw + 0.46), { roadPad: 0.14, bldPad: 0.8, gateRad: 11.0 });
        for (const run of curbRuns) {
          const gCurb = buildCurvedStripGeo(run, side * (hw + 0.16), side * (hw + 0.46), PLINTH_EMBED_Y, 0.28);
          if (gCurb) LMK.put(matGraniteDk, gCurb, fidCor);
          // Alternating white kanstin accent cap blocks & flush storm grates + corner bollards!
          for (let i = 0; i < run.length; i++) {
            const p = run[i];
            const ang = Math.atan2(p.tz, p.tx);
            if (i % 3 === 1) {
              const cx = p.x + p.nx * side * (hw + 0.31), cz = p.z + p.nz * side * (hw + 0.31);
              DET.put(matPureWhite, box(frame(cx, cz, ang), 0, 0, 0.265, 1.45, 0.03, 0.26), fidCor);
            }
            if (i % 7 === 3) {
              putDrainGrate(p.x + p.nx * side * (hw - 0.18), p.z + p.nz * side * (hw - 0.18), ang);
            }
          }
          // Matte-black bollards with white reflective caps cleanly framing curved run ends / driveway corners!
          for (const endIdx of [0, run.length - 1]) {
            const p = run[endIdx];
            putBollard(p.x + p.nx * side * (hw + 0.82), p.z + p.nz * side * (hw + 0.82));
          }
        }

        // B) Continuous curved Jakarta green bike lane (GBK perimeter side, strictly clear of driveways!)
        if (isGbkSide) {
          const bikeRuns = splitClearRuns(outerSamples, side * (hw + 0.50), side * (hw + 1.65), { roadPad: 0.35, bldPad: 1.0, gateRad: 11.5 });
          for (const run of bikeRuns) {
            const gBike = buildCurvedStripGeo(run, side * (hw + 0.50), side * (hw + 1.65), 0.08, 0.165);
            if (gBike) LMK.put(matBikeGrn, gBike, fidCor);
          }
        }

        // C) Wide continuous curved granite + terracotta Jakarta sidewalk & yellow tactile guiding ribbon!
        const swOff0 = isGbkSide ? (hw + 1.72) : (hw + 0.52);
        const swOff1 = isGbkSide ? (hw + 4.85) : (hw + 3.45);
        const swRuns = splitClearRuns(outerSamples, side * swOff0, side * swOff1, { roadPad: 0.45, bldPad: 0.9, gateRad: 11.5 });
        for (const run of swRuns) {
          const gWalk = buildCurvedStripGeo(run, side * swOff0, side * swOff1, PLINTH_EMBED_Y, 0.24);
          if (gWalk) LMK.put(matGraniteLt, gWalk, fidCor);
          // Warm terracotta architectural accent band along outer sidewalk margin
          const gTrim = buildCurvedStripGeo(run, side * swOff0, side * (swOff0 + 0.52), 0.22, 0.252);
          if (gTrim) LMK.put(matTerraWalk, gTrim, fidCor);
          // Continuous curved yellow tactile guiding strip
          const tacOff = swOff0 + 0.85;
          const gTac = buildCurvedStripGeo(run, side * tacOff, side * (tacOff + 0.32), 0.242, 0.265);
          if (gTac) LMK.put(matTactileY, gTac, fidCor);

          // Twin-arm modern dark-grey PJU streetlamps, boulevard trees & Halte Bus shelters strictly along curved sidewalk!
          const runLen = run[run.length - 1].s - run[0].s;
          for (let i = 0; i < run.length; i++) {
            const p = run[i];
            const ang = Math.atan2(p.tz, p.tx);
            if (i % 10 === 4) {
              const lOff = side * (swOff0 + 0.35);
              putPjuLamp(p.x + p.nx * lOff, p.z + p.nz * lOff, ang, -side);
            }
            if (i % 9 === 2) {
              const tOff = side * (swOff1 + (isGbkSide ? 1.85 : -0.65));
              const sp = speciesCycle[(wIdx + i) % speciesCycle.length];
              putStreetTree(p.x + p.nx * tOff, p.z + p.nz * tOff, sp, 0.92);
            }
            // Stainless urban litter bin every ~45 m
            if (i % 20 === 10) {
              const bOff = side * (swOff0 + 1.45);
              const bx = p.x + p.nx * bOff, bz = p.z + p.nz * bOff;
              if (minRoadClearance(bx, bz) >= 1.1 && !hitsAnyBuilding(bx, bz, 1.4)) {
                DET.put(matSteelSilv, cyl(bx, bz, 0.24, 0.92, 0.22, 0.22, 8), fidCor);
                DET.put(matCharcoal,  cyl(bx, bz, 1.12, 0.14, 0.24, 0.18, 8), fidCor);
              }
            }
          }
          if (isGbkSide && runLen >= 22.0) {
            const pm = run[Math.floor(run.length * 0.5)];
            const hOff = side * (swOff0 + 1.65);
            putCurvedHalteShelter(pm.x + pm.nx * hOff, pm.z + pm.nz * hOff, Math.atan2(pm.tz, pm.tx), -side);
          }
        }

        // D) Continuous curved modernized GBK matte-black vertical iron picket perimeter fence + clipped tropical hedge!
        if (isGbkSide) {
          const fOff = hw + 4.95;
          const fenceRuns = splitClearRuns(outerSamples, side * (fOff - 0.22), side * (fOff + 1.25), { roadPad: 1.05, bldPad: 1.25, gateRad: 12.5 });
          for (const run of fenceRuns) {
            // Continuous curved light-grey granite plinth ribbon + upper/lower matte-black curved iron rails!
            const gPlinth = buildCurvedStripGeo(run, side * (fOff - 0.18), side * (fOff + 0.18), PLINTH_EMBED_Y, 0.54);
            if (gPlinth) LMK.put(matGraniteLt, gPlinth, fidCor);
            const gTopRail = buildCurvedStripGeo(run, side * (fOff - 0.05), side * (fOff + 0.05), 2.30, 2.39);
            if (gTopRail) DET.put(matCharcoal, gTopRail, fidCor);
            const gBotRail = buildCurvedStripGeo(run, side * (fOff - 0.05), side * (fOff + 0.05), 0.62, 0.70);
            if (gBotRail) DET.put(matCharcoal, gBotRail, fidCor);
            // Continuous curved clipped tropical shrub hedge hugging inside face of fence!
            const gHedge = buildCurvedStripGeo(run, side * (fOff + 0.42), side * (fOff + 1.18), 0.08, 0.88);
            if (gHedge) LMK.put(matHedge, gHedge, fidCor);

            // Vertical iron pickets & structural stone piers following exact curve!
            for (let i = 0; i < run.length; i++) {
              const p = run[i];
              const fx = p.x + p.nx * side * fOff, fz = p.z + p.nz * side * fOff;
              if (i % 3 === 0) {
                LMK.put(matGraniteDk, box(frame(fx, fz, Math.atan2(p.tz, p.tx)), 0, 0, PLINTH_EMBED_Y, 0.34, 2.50 - PLINTH_EMBED_Y, 0.40), fidCor);
              } else {
                DET.put(matCharcoal, box(frame(fx, fz, Math.atan2(p.tz, p.tx)), 0, 0, 0.54, 0.06, 1.82, 0.06), fidCor);
              }
              if (i + 1 < run.length) {
                const pN = run[i + 1];
                const mx = (p.x + pN.x) * 0.5 + ((p.nx + pN.nx) * 0.5) * side * fOff;
                const mz = (p.z + pN.z) * 0.5 + ((p.nz + pN.nz) * 0.5) * side * fOff;
                DET.put(matCharcoal, box(frame(mx, mz, Math.atan2(p.tz, p.tx)), 0, 0, 0.54, 0.055, 1.82, 0.055), fidCor);
              }
            }
          }
        }
      }
    } else {
      // Internal GBK avenues & main circulation spines: smooth curved granite curbs, warm park lamps, benches & shade trees!
      const hw = way.hw;
      for (const side of [-1, 1]) {
        const runs = splitClearRuns(samples, side * (hw + 0.16), side * (hw + 1.85), { roadPad: 0.22, bldPad: 1.2, skipGates: false });
        for (const run of runs) {
          const gCurb = buildCurvedStripGeo(run, side * (hw + 0.16), side * (hw + 0.44), PLINTH_EMBED_Y, 0.22);
          if (gCurb) LMK.put(matGraniteLt, gCurb, fidCor);
          if (way.kind === 'internal_avenue') {
            const gVerge = buildCurvedStripGeo(run, side * (hw + 0.44), side * (hw + 1.82), PLINTH_EMBED_Y, 0.18);
            if (gVerge) LMK.put(matGraniteDk, gVerge, fidCor);
          }
          for (let i = 0; i < run.length; i++) {
            const p = run[i];
            const ang = Math.atan2(p.tz, p.tx);
            if (i % 9 === 4) {
              putParkLamp(p.x + p.nx * side * (hw + 1.15), p.z + p.nz * side * (hw + 1.15));
            }
            if (way.kind === 'internal_avenue' && i % 14 === 7) {
              const bx = p.x + p.nx * side * (hw + 1.35), bz = p.z + p.nz * side * (hw + 1.35);
              if (minRoadClearance(bx, bz) >= 1.1 && !hitsAnyBuilding(bx, bz, 1.6)) {
                const fb = frame(bx, bz, ang);
                DET.put(matTeak,     box(fb, 0, 0, 0.56, 2.2, 0.08, 0.52), fidCor);
                DET.put(matCharcoal, box(fb, -0.78, 0, 0.18, 0.09, 0.38, 0.44), fidCor);
                DET.put(matCharcoal, box(fb,  0.78, 0, 0.18, 0.09, 0.38, 0.44), fidCor);
              }
            }
            if (i % 10 === 2) {
              const tOff = side * (hw + 3.4);
              putStreetTree(p.x + p.nx * tOff, p.z + p.nz * tOff, speciesCycle[(wIdx + i) % speciesCycle.length], 0.88);
            }
          }
        }
      }
    }
  }
}
