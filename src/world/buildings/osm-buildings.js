import { sariPacificStaleFootprint } from '../landmarks/sari-pacific-26.js';
import { isKemendagriPlazaFill } from '../streetscape/kemendagri-square.js';
import { isCourtPlazaFill } from '../streetscape/mahkamah-frontage.js';
import { THAMRIN_RUKO_CURATION } from '../landmarks/thamrin-ruko-plan.js?curation-only';
import { DUKUH_PINGGIR_CURATION } from '../landmarks/dukuh-pinggir-plan.js?curation-only';
import { SENOPATI_KANO_CURATION } from '../landmarks/senopati-kano-plan.js?curation-only';
import { ashtaOverlaps } from '../landmarks/ashta-podium-plan.js';
import { petojoRoadTrimTarget } from '../arch/petojo-road-clearance.js';
import { STREET_LOTS } from '../../data/street-lots.js';
import { blockFinish, planMassing } from './massing-variants.js';
import { emitFlatCapTriangles } from './flat-cap-triangles.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachCpuDropOnUpload, quantizeMobileGeometry } from '../tile-stream-manager.js';
import { MONAS_PARK_CLEANUP_IDS, MONAS_RING_CURATION } from '../landmarks/monas-park-bi.js?curation-only';
import { MONAS_MERDEKA_CORRIDOR_CURATION } from '../landmarks/monas-merdeka-corridors.js?curation-only';
import { KARET_HOTELS_CURATION } from '../landmarks/karet-hotels.js?curation-only';
import { DUKUH_ATAS_KOTA_BNI_CURATION } from '../landmarks/dukuh-atas-kota-bni-plan.js?curation-only';
import { KOTA_BNI_EXTRA_CURATION } from '../landmarks/kota-bni-plan.js?curation-only';
import { GRAND_SAHID_CURATION } from '../landmarks/grand-sahid.js?curation-only';
import { MONAS_RING_OUTER_BLOCKS_CURATION } from '../landmarks/monas-ring-outer-blocks.js?curation-only';
import { CIDENG_NEIGHBOURHOOD_CURATION } from '../landmarks/cideng-neighbourhood.js?curation-only';
import { PETOJO_SCHOOL_CLUSTER_CURATION } from '../landmarks/petojo-school-cluster.js?curation-only';
import { PASAR_BARU_CURATION } from '../landmarks/pasar-baru-district.js?curation-only';
import { ENCLEK_FRONTAGES_CURATION } from '../landmarks/enclek-frontages.js?curation-only';
import { TANAH_ABANG_COMMERCE_CURATION } from '../landmarks/tanah-abang-commerce.js?curation-only';
import { GAMBIR_CIVIC_CURATION } from '../landmarks/gambir-civic-frontage.js?curation-only';
import { PRASASTI_CURATION } from '../landmarks/prasasti-district.js?curation-only';
import { PRASASTI_KAMPUNG_CURATION } from '../landmarks/prasasti-kampung.js?curation-only';
import { THAMRIN_NINE_HI_CURATION } from '../landmarks/thamrin-nine-hi.js?curation-only';
import { THAMRIN_CORRIDOR_CURATION } from '../landmarks/thamrin-corridor.js?curation-only';
import { THAMRIN_PRECINCT_CURATION } from '../landmarks/thamrin-precinct-detail.js?curation-only';
import { THAMRIN_CFD_SHOWCASE_CURATION } from '../landmarks/thamrin-cfd-showcase.js?curation-only';
import { KEBON_SIRIH_HOTELS_CURATION } from '../landmarks/kebon-sirih-hotels.js?curation-only';
import { SENAYAN_GBK_DPR_CURATION } from '../landmarks/senayan-gbk-dpr.js?curation-only';
import { SENAYAN_CITY_ZONE_CURATION } from '../landmarks/senayan-city-zone.js?curation-only';
import { SENAYAN_PRECINCT_CURATION } from '../landmarks/senayan-precinct-detail.js?curation-only';
import { GBK_SOFTBALL_SUPPORT_CURATION } from '../landmarks/gbk-softball-stands.js?curation-only';
import { SENAYAN_OUTER_RING_CURATION } from '../landmarks/senayan-outer-ring.js?curation-only';
import { GBK_PRECINCT_CURATION } from '../landmarks/gbk-precinct-detail.js?curation-only';
import { SENAYAN_SUDIRMAN_CURATION } from '../landmarks/senayan-sudirman-detail.js?curation-only';
import { DPR_SENAYAN_PALMERAH_CURATION } from '../landmarks/dpr-senayan-palmerah-blocks.js?curation-only';
import { SCBD_SEMANGGI_CURATION } from '../landmarks/scbd-semanggi.js?curation-only';
import { GUNAWARMAN_SOUTH_CURATION } from '../landmarks/gunawarman-south-plan.js?curation-only';
import { GUNAWARMAN_SIDE_CURATION } from '../landmarks/gunawarman-side-plan.js?curation-only';
import { GUNAWARMAN_CORNERS_CURATION } from '../landmarks/gunawarman-corners-plan.js?curation-only';
import { SENOPATI_SOUTH_CURATION } from '../landmarks/senopati-south-plan.js?curation-only';
import { BALITUNG_GROUND_CURATION } from '../landmarks/balitung-ground-plan.js?curation-only';
import { BALITUNG_IDENTITY_CURATION } from '../landmarks/balitung-identity-plan.js?curation-only';
import { BALITUNG_RETURN_CURATION } from '../landmarks/balitung-return-plan.js?curation-only';
import { isBalitungCourtGapfill } from '../landmarks/balitung-park-plan.js';
import { SCBD_OUTER_DISTRICT_CURATION } from '../landmarks/scbd-outer-district-plan.js?curation-only';
import { BLOKM_CSW_MBLOC_CURATION } from '../landmarks/blokm-csw-mbloc.js?curation-only';
import { SUDIRMAN_KUNINGAN_CURATION } from '../landmarks/sudirman-kuningan-gatsu.js?curation-only';
import { MEGA_KUNINGAN_CURATION } from '../landmarks/mega-kuningan-plan.js?curation-only';
import { SURYOPRANOTO_CURATION } from '../landmarks/suryopranoto-plan.js?curation-only';
import { HARMONI_CURATION } from '../landmarks/harmoni-block-plan.js?curation-only';
import { SUDIRMAN_MID_CORRIDOR_CURATION } from '../landmarks/sudirman-mid-corridor-plan.js?curation-only';
import { SUDIRMAN_BENHIL_PRECINCT_CURATION } from '../landmarks/sudirman-benhil-precinct-plan.js?curation-only';
import { SEMANGGI_QUADRANT_CURATION } from '../landmarks/semanggi-quadrant.js?curation-only';
import { PEJAMBON_RSPAD_KKP_CURATION } from '../landmarks/pejambon-rspad-kkp.js?curation-only';
import { JUANDA_CORRIDOR_CURATION } from '../landmarks/juanda-corridor-plan.js?curation-only';
import { JATIBARU_CURATION } from '../landmarks/jatibaru-plan.js?curation-only';
import { SABANG_CURATION } from '../landmarks/sabang-plan.js';
import { MABESAD_CURATION } from '../landmarks/mabesad-plan.js?curation-only';
import { veteranStreetFootprint, VETERAN_SHOPS } from '../landmarks/veteran-i-plan.js';
import { BANTENG_CURATION } from '../landmarks/banteng-plan.js?curation-only';
import { RASUNA_CURATION } from '../landmarks/rasuna-epicentrum-plan.js?curation-only';
import { SATRIO_MALLS_CURATION } from '../landmarks/satrio-malls-plan.js?curation-only';
import { JAKARTA_NOTABLE_MALLS_CURATION } from '../landmarks/jakarta-notable-malls.js?curation-only';
import { JAKSEL_LRT_STATIONS_CURATION } from '../streetscape/jaksel-env-details.js?curation-only';
import { hydrateKyaiTapaCorridor } from './regional-grammars/kyai-tapa-grammar.js';
import { hydrateSudirmanGatsuCorridor } from './regional-grammars/sudirman-gatsu-grammar.js';
import { hydrateKemanggisanTanjungDuren } from './regional-grammars/kemanggisan-tanjung-duren-grammar.js';
import { resolveJakartaDistrict, resolveResidentialTier } from './regional-grammars/jakarta-districts.js';
import {
  CIVIC_KIND,
  GROUP_KIND,
  DISTRICT_ID_LIST,
  INFERRED_TYP,
  INFERRED_LU,
  isInstitutionalCivic,
} from './civic-taxonomy.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { createArjunaSites } from './arjuna-sites.js';
import {
  PLINTH_EMBED_Y,
  dominantWallAngle,
  safeInset,
  safeRoofBox,
  emitCappedHollowParapetToGB,
  emitClosedHipRoofToGB,
} from '../arch/tectonic-kernel.js';

function _packRing(ring) {
  if (!ring) return null;
  if (ring instanceof Float32Array) return ring;
  const n = ring.length, out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { out[i * 2] = ring[i][0]; out[i * 2 + 1] = ring[i][1]; }
  return out;
}
function _packRings(rings) {
  if (!rings) return null;
  const out = new Array(rings.length);
  for (let i = 0; i < rings.length; i++) out[i] = _packRing(rings[i]);
  return out;
}
function _unpackRing(f) {
  if (!f || !(f instanceof Float32Array)) return f;
  const n = f.length >> 1, out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = [f[i * 2], f[i * 2 + 1]];
  return out;
}
function _unpackRings(arr) {
  if (!arr) return arr;
  const out = new Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = _unpackRing(arr[i]);
  return out;
}

function replayRange(ops, gb, kParapetGb, kHipGb, start, end) {
  for (let i = start; i < end; i++) {
    const op = ops[i];
    switch (op[0]) {
      case 0: gb.meta = [op[1], op[2], op[3], op[4]]; break;
      case 1: gb.prism(_unpackRings(op[1]), op[2], op[3], op[4], op[5], op[6], op[7] || 0); break;
      case 2: gb.walls(_unpackRing(op[1]), op[2], op[3], op[4], op[5], op[6] || 0); break;
      case 3: gb.cap(_unpackRings(op[1]), op[2], op[3], op[4]); break;
      case 4: gb.capDown(_unpackRings(op[1]), op[2], op[3], op[4]); break;
      case 5: gb.hipRoof(op[1], op[2], op[3], op[4], op[5], op[6], op[7], op[8], op[9], op[10], op[11], op[12]); break;
      case 6:
        kParapetGb.gb = gb; kParapetGb.yRoof = op[2]; kParapetGb.wallCall = 0; kParapetGb.skipDeckCap = true;
        emitCappedHollowParapetToGB(kParapetGb, _unpackRings(op[1]), op[2], op[3], op[4], op[5], op[6], op[2] + op[3], op[7], op[8], op[9], op[10], op[11]);
        break;
      case 7:
        kHipGb.gb = gb; kHipGb.yEave = op[2]; kHipGb.fasciaSt = 4; kHipGb.fasciaCol = op[11];
        emitClosedHipRoofToGB(kHipGb, _unpackRings(op[1]), op[2], op[3], op[4], op[5], op[6], op[2] + op[3], op[7], op[8], op[9], -1, op[10]);
        break;
    }
  }
  kParapetGb.gb = null; kHipGb.gb = null;
}

// Keep the builder private across yields; never expose partial
// geometry to picking, shadows or cold storage. Only publication remains atomic.
export function createBuildingReplay(ops, GB, parapet, hip, attach, release, retainOps = false) {
  let cursor = 0, gb, finalizer;
  return (deadline = Infinity) => {
    let yielded = false;
    try {
      gb ??= new GB();
      while (cursor < ops.length) {
        const end = Math.min(cursor + 8, ops.length);
        replayRange(ops, gb, parapet, hip, cursor, end);
        cursor = end;
        if (deadline !== Infinity && performance.now() >= deadline) {
          yielded = true;
          return false;
        }
      }
      if (gb._cnt > 0) {
        finalizer ??= gb.buildSteps();
        for (;;) {
          const step = finalizer.next();
          if (step.done) { attach(step.value); break; }
          if (deadline !== Infinity && performance.now() >= deadline) {
            yielded = true;
            return false;
          }
        }
      } else attach(null);
      return true;
    } finally {
      if (!yielded) {
        parapet.gb = hip.gb = gb = finalizer = null;
        if (!retainOps) ops.length = 0;
        release();
      }
    }
  };
}

class SkyGB {
  constructor(initCap = 2048) {
    this._cap = initCap;
    this._cnt = 0;
    this.p = new Float32Array(initCap * 3);
    this.n = new Int8Array(initCap * 3);
    this.c = new Uint8Array(initCap * 3);
    this.m = new Uint8Array(initCap * 4);
    this.owners = [];
  }
  _grow(need) {
    let nc = Math.max(this._cap + 1024, Math.ceil(this._cap * 1.5));
    while (nc < need) nc = Math.max(nc + 1024, Math.ceil(nc * 1.5));
    const p2 = new Float32Array(nc * 3); p2.set(this.p); this.p = p2;
    const n2 = new Int8Array(nc * 3); n2.set(this.n); this.n = n2;
    const c2 = new Uint8Array(nc * 3); c2.set(this.c); this.c = c2;
    const m2 = new Uint8Array(nc * 4); m2.set(this.m); this.m = m2;
    this._cap = nc;
  }
  v(x, y, z, nx, ny, nz, r8, g8, b8, m0, m1, m2, m3) {
    const idx = this._cnt++;
    if (idx >= this._cap) this._grow(idx + 1);
    const k = idx * 3, k4 = idx * 4;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z;
    this.n[k] = nx >= 1 ? 127 : nx <= -1 ? -127 : (nx * 127 + (nx >= 0 ? 0.5 : -0.5)) | 0;
    this.n[k + 1] = ny >= 1 ? 127 : ny <= -1 ? -127 : (ny * 127 + (ny >= 0 ? 0.5 : -0.5)) | 0;
    this.n[k + 2] = nz >= 1 ? 127 : nz <= -1 ? -127 : (nz * 127 + (nz >= 0 ? 0.5 : -0.5)) | 0;
    this.c[k] = r8; this.c[k + 1] = g8; this.c[k + 2] = b8;
    this.m[k4] = m0; this.m[k4 + 1] = m1; this.m[k4 + 2] = m2; this.m[k4 + 3] = m3;
  }
  triUp(a, b, c, r8, g8, b8, m0, m1, m2, m3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return;
    if (ny < 0) {
      nx = -nx; ny = -ny; nz = -nz;
      const tmp = b; b = c; c = tmp;
    }
    const inv = 1 / l;
    nx *= inv; ny *= inv; nz *= inv;
    this.v(a[0], a[1], a[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
    this.v(b[0], b[1], b[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
    this.v(c[0], c[1], c[2], nx, ny, nz, r8, g8, b8, m0, m1, m2, m3);
  }
  addWalls(ring, y0, y1, wR, wG, wB, m0, m1, m2, m3) {
    const len = ring.length;
    if (len < 3 || y1 <= y0 + 0.05) return;
    if (this._cnt + len * 6 > this._cap) this._grow(this._cnt + len * 6);
    for (let k = 0; k < len; k++) {
      const a = ring[k], b = ring[(k + 1) % len];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.1) continue;
      const nx = dz / l, nz = -dx / l;
      const ax = a[0], az = a[1], bx = b[0], bz = b[1];
      this.v(ax, y0, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(ax, y1, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y1, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(ax, y0, az, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y1, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
      this.v(bx, y0, bz, nx, 0, nz, wR, wG, wB, m0, m1, m2, m3);
    }
  }
  addFlatCap(rings, y1, rR, rG, rB, m0, m1, m2, m3) {
    emitFlatCapTriangles(rings, false, (a, b, c) => {
      this.v(a[0], y1, a[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
      this.v(b[0], y1, b[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
      this.v(c[0], y1, c[1], 0, 1, 0, rR, rG, rB, m0, m1, m2, m3);
    });
  }
  addPitchedRoof(obb, yEave, rise, rR, rG, rB, m1, m2, m3) {
    const ov = 0.06;
    const u0 = obb.u0 - ov, u1 = obb.u1 + ov, v0 = obb.v0 - ov, v1 = obb.v1 + ov;
    const L = u1 - u0, W = v1 - v0;
    if (L < 0.8 || W < 0.8 || rise < 0.25) return;
    const m0 = 6 * 32; // sty = 6 (pitched roof)
    const p00 = obb.P(u0, v0), p10 = obb.P(u1, v0), p11 = obb.P(u1, v1), p01 = obb.P(u0, v1);
    const A = [p00[0], yEave, p00[1]], B = [p10[0], yEave, p10[1]];
    const C = [p11[0], yEave, p11[1]], D = [p01[0], yEave, p01[1]];
    if (this._cnt + 18 > this._cap) this._grow(this._cnt + 18);
    if (L > W * 1.18) {
      const ins = Math.min(L * 0.42, W * 0.44);
      const q0p = obb.P(u0 + ins, (v0 + v1) * 0.5), q1p = obb.P(u1 - ins, (v0 + v1) * 0.5);
      const Q0 = [q0p[0], yEave + rise, q0p[1]], Q1 = [q1p[0], yEave + rise, q1p[1]];
      this.triUp(A, B, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(A, Q1, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, D, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, Q0, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, C, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(D, A, Q0, rR, rG, rB, m0, m1, m2, m3);
    } else if (W > L * 1.18) {
      const ins = Math.min(W * 0.42, L * 0.44);
      const q0p = obb.P((u0 + u1) * 0.5, v0 + ins), q1p = obb.P((u0 + u1) * 0.5, v1 - ins);
      const Q0 = [q0p[0], yEave + rise, q0p[1]], Q1 = [q1p[0], yEave + rise, q1p[1]];
      this.triUp(D, A, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(D, Q0, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, C, Q1, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, Q1, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(A, B, Q0, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, D, Q1, rR, rG, rB, m0, m1, m2, m3);
    } else {
      const qp = obb.P((u0 + u1) * 0.5, (v0 + v1) * 0.5);
      const Q = [qp[0], yEave + rise, qp[1]];
      this.triUp(A, B, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(B, C, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(C, D, Q, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(D, A, Q, rR, rG, rB, m0, m1, m2, m3);
    }
  }
  addPolygonHipRoof(ring, yEave, rise, minSpan, rR, rG, rB, m1, m2, m3) {
    /* Exact-footprint pitched roof for L/U/T/irregular buildings: strictly inset inside true walls, NEVER inflated into a fat OBB! */
    const m0 = 6 * 32;
    const len = ring ? ring.length : 0;
    if (len < 3) return;
    const targetIns = Math.min(minSpan * 0.34, Math.max(0.9, rise * 1.25));
    let inR = null;
    for (const frac of [1.0, 0.70, 0.46]) {
      const dTry = Math.max(0.65, targetIns * frac);
      const cand = safeInset(ring, dTry);
      if (cand && cand.length === len) { inR = cand; break; }
    }
    if (!inR) {
      this.addFlatCap([ring], yEave + rise * 0.25, rR, rG, rB, m0, m1, m2, m3);
      return;
    }
    if (this._cnt + len * 6 > this._cap) this._grow(this._cnt + len * 6);
    const yTop = yEave + rise;
    for (let k = 0; k < len; k++) {
      const k2 = (k + 1) % len;
      const a = [ring[k][0], yEave, ring[k][1]];
      const b = [ring[k2][0], yEave, ring[k2][1]];
      const ib = [inR[k2][0], yTop, inR[k2][1]];
      const ia = [inR[k][0], yTop, inR[k][1]];
      this.triUp(a, b, ib, rR, rG, rB, m0, m1, m2, m3);
      this.triUp(a, ib, ia, rR, rG, rB, m0, m1, m2, m3);
    }
    this.addFlatCap([inR], yTop, rR, rG, rB, m0, m1, m2, m3);
  }
  build() {
    const n = this._cnt;
    if (!n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(n === this._cap ? this.p : this.p.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(n === this._cap ? this.n : this.n.slice(0, n * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(n === this._cap ? this.c : this.c.slice(0, n * 3), 3, true));
    g.setAttribute('aSkyMeta', new THREE.BufferAttribute(n === this._cap ? this.m : this.m.slice(0, n * 4), 4, true));
    // Features arrive in FT order. Keep runs, not a second per-vertex builder buffer.
    const runs = this.owners;
    const ids = runs[runs.length - 1] <= 65535 ? new Uint16Array(n) : new Float32Array(n);
    for (let i = 0; i < runs.length; i += 2) ids.fill(runs[i + 1], runs[i], runs[i + 2] ?? n);
    g.setAttribute('aDamageId', new THREE.BufferAttribute(ids, 1));
    this.owners = null;
    this.p = this.n = this.c = this.m = null;
    this._cap = 0;
    g.computeBoundingSphere();
    return g;
  }
}

export function createMobileBldgStreamer({ ctx, chunks, baseLoadR, maxLoadR, maxResident, bm, scene, REAL_BLDG, GB, kParapetGb, kHipGb, cx0, cz0, totalOps, cellSize, originX, originZ }) {
  const rows = new Map(), mounted = new Set();
  for (const ch of chunks) {
    const x = Math.floor((ch.tx-originX)/cellSize), z = Math.floor((ch.tz-originZ)/cellSize);
    let row = rows.get(z);
    if (!row) rows.set(z, row = new Map());
    row.set(x, ch);
  }
  let evictedCount = 0, pending = null, advance = null, frame = 0, disposed = false;
  const publish = (ch, g) => {
    if (!g) { ch.ops.length = 0; return; }
    const m = new THREE.Mesh(g, bm);
    m.castShadow = m.receiveShadow = true;
    m.visible = (ctx.CEL?.cur || 0) <= 0.35 && !ctx.state._inLod2Overview;
    m.updateMatrixWorld(true);
    m.matrixAutoUpdate = false;
    scene.add(m);
    REAL_BLDG.push(m);
    ch.mesh = m;
    ch.lastFrame = frame;
    mounted.add(ch);
    ctx.state._staticVisDirty = true;
    ctx.state._rescanShadows = true;
    if (ctx.SH) ctx.SH.needStatic = true;
    return true;
  };
  const unmountChunk = (ch) => {
    const m = ch.mesh;
    if (!m) return;
    scene.remove(m);
    const idx = REAL_BLDG.indexOf(m);
    if (idx >= 0) { REAL_BLDG[idx] = REAL_BLDG[REAL_BLDG.length - 1]; REAL_BLDG.pop(); }
    m.geometry?.dispose?.();
    ch.mesh = null;
    mounted.delete(ch);
    evictedCount++;
    ctx.state._staticVisDirty = true;
    ctx.state._rescanShadows = true;
    if (ctx.SH) ctx.SH.needStatic = true;
  };
  const initCands = [];
  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i], d2 = (ch.tx - cx0) ** 2 + (ch.tz - cz0) ** 2;
    if (d2 <= baseLoadR * baseLoadR) initCands.push([d2, ch]);
  }
  initCands.sort((a, b) => a[0] - b[0]);
  function begin(ch) {
    pending = ch;
    advance = createBuildingReplay(ch.ops, GB, kParapetGb, kHipGb,
      g => publish(ch, g), () => { pending = advance = null; }, true);
  }
  for (let i = 0; i < Math.min(initCands.length, maxResident); i++) {
    begin(initCands[i][1]);
    advance(Infinity);
  }
  ctx.resources?.createScope?.('mobile-bldg-stream')?.trackCleanup?.(() => {
    disposed = true;
    pending = advance = null;
    for (const ch of mounted) unmountChunk(ch);
    rows.clear();
  });
  const victims = [];
  return {
    update(camX, camZ, camZoom, curFrame) {
      if (disposed || !Number.isFinite(camX) || !Number.isFinite(camZ)) return 0;
      const deadline = performance.now() + 3.2;
      frame = curFrame;
      const vh = (ctx.CFG?.frustumH || 900) / Math.max(0.18, camZoom || 1.5);
      const r = Math.min(maxLoadR, Math.max(baseLoadR, vh * 1.35 + 480));
      const keep2 = (r + 500) ** 2;
      if (pending && (pending.tx-camX)**2 + (pending.tz-camZ)**2 >= r*r) pending = advance = null;
      // Evict only outside the original hysteresis ring. Never discard an
      // in-view shell to meet the smaller opportunistic cache target.
      victims.length = 0;
      for (const ch of mounted) {
        ch.distance2 = (ch.tx-camX)**2 + (ch.tz-camZ)**2;
        if (ch.distance2 <= keep2) ch.lastFrame = frame;
        else victims.push(ch);
      }
      if (mounted.size >= maxResident && victims.length) {
        victims.sort((a,b) => b.lastFrame-a.lastFrame || a.distance2-b.distance2);
        while (mounted.size > maxResident && victims.length) unmountChunk(victims.pop());
      }
      const x0 = Math.floor((camX-r-originX)/cellSize), x1 = Math.floor((camX+r-originX)/cellSize);
      const z0 = Math.floor((camZ-r-originZ)/cellSize), z1 = Math.floor((camZ+r-originZ)/cellSize);
      if (!Number.isSafeInteger(x0) || !Number.isSafeInteger(x1) || !Number.isSafeInteger(z0) || !Number.isSafeInteger(z1)) return 0;
      let built = 0;
      for (let pass = 0; pass < 2 && performance.now() < deadline; pass++) {
        if (!pending) {
          let best = null, best2 = r*r;
          for (let z=z0; z<=z1; z++) {
            const row = rows.get(z);
            if (!row) continue;
            for (let x=x0; x<=x1; x++) {
              const ch = row.get(x);
              if (!ch || ch.mesh || !ch.ops.length) continue;
              const d2 = (ch.tx-camX)**2 + (ch.tz-camZ)**2;
              if (d2 < best2) { best = ch; best2 = d2; }
            }
          }
          if (!best) break;
          begin(best);
        }
        const ch = pending;
        if (mounted.size >= maxResident && victims.length) unmountChunk(victims.pop());
        if (!advance(deadline)) break;
        if (ch.mesh) built++;
      }
      return built;
    },
    getStats() { return { total: chunks.length, mounted: mounted.size, evicted: evictedCount, ops: totalOps, pending: !!pending }; },
  };
}

const NOTABLE_LANDMARK_CURATION = {
  ...MONAS_RING_CURATION,
  ...MONAS_MERDEKA_CORRIDOR_CURATION,
  ...MONAS_RING_OUTER_BLOCKS_CURATION,
  ...PASAR_BARU_CURATION,
  ...PRASASTI_CURATION,
  ...GAMBIR_CIVIC_CURATION,
  ...TANAH_ABANG_COMMERCE_CURATION,
  ...ENCLEK_FRONTAGES_CURATION,
  ...PRASASTI_KAMPUNG_CURATION,
  ...PEJAMBON_RSPAD_KKP_CURATION,
  ...THAMRIN_NINE_HI_CURATION,
  ...THAMRIN_CORRIDOR_CURATION,
  ...THAMRIN_PRECINCT_CURATION,
  ...THAMRIN_CFD_SHOWCASE_CURATION,
  ...THAMRIN_RUKO_CURATION,
  ...DUKUH_PINGGIR_CURATION,
  ...KEBON_SIRIH_HOTELS_CURATION,
  ...KARET_HOTELS_CURATION,
  ...DUKUH_ATAS_KOTA_BNI_CURATION,
  ...KOTA_BNI_EXTRA_CURATION,
  ...GRAND_SAHID_CURATION,
  ...SENAYAN_GBK_DPR_CURATION,
  ...SENAYAN_CITY_ZONE_CURATION,
  ...SENAYAN_PRECINCT_CURATION,
  ...SENAYAN_OUTER_RING_CURATION,
  ...GBK_SOFTBALL_SUPPORT_CURATION,
  ...GBK_PRECINCT_CURATION,
  ...SENAYAN_SUDIRMAN_CURATION,
  ...DPR_SENAYAN_PALMERAH_CURATION,
  ...SCBD_SEMANGGI_CURATION,
  ...SENOPATI_SOUTH_CURATION,
  ...BALITUNG_GROUND_CURATION,
  ...BALITUNG_IDENTITY_CURATION,
  ...SENOPATI_KANO_CURATION,
  ...BALITUNG_RETURN_CURATION,
  ...GUNAWARMAN_SOUTH_CURATION,
  ...GUNAWARMAN_SIDE_CURATION,
  ...GUNAWARMAN_CORNERS_CURATION,
  ...SCBD_OUTER_DISTRICT_CURATION,
  ...BLOKM_CSW_MBLOC_CURATION,
  ...SUDIRMAN_KUNINGAN_CURATION,
  ...MEGA_KUNINGAN_CURATION,
  ...SURYOPRANOTO_CURATION,
  ...HARMONI_CURATION,
  ...SUDIRMAN_MID_CORRIDOR_CURATION,
  ...SUDIRMAN_BENHIL_PRECINCT_CURATION,
  ...SEMANGGI_QUADRANT_CURATION,
  ...JAKARTA_NOTABLE_MALLS_CURATION,
  ...SATRIO_MALLS_CURATION,
  ...BANTENG_CURATION,
  ...MABESAD_CURATION,
  ...JATIBARU_CURATION,
  ...SABANG_CURATION,
  ...JUANDA_CORRIDOR_CURATION,
  ...RASUNA_CURATION,
  ...JAKSEL_LRT_STATIONS_CURATION,
};

export async function initOsmBuildings(ctx) {
  const {
    FT, GB, PICK, Qd, RAILPL, REC, ROADS, SX0, SX1, SZ0, SZ1, U, addFeat, areaR, buildingMat, centroid, chunkKey, hj, hoverable, inRing, loaderSet, orient, patch, pts2, rep, scene, setMeta, tick0
  } = ctx;
loaderSet('Mengekstrusi bangunan OSM…', 0.4); await tick0();
const marble = patch(new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.54 }), /* marmer/plester kolonial PBR dengan urat halus & micro-bump */ 'marble', sh => { hoverable(sh);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    vec2 mUv = vec2(vWPos.x + vWPos.z, vWPos.y);
    vec4 mp = texture2D(uWallPBR, mUv * 0.25);
    float mClose = smoothstep(1.8, 7.5, uZoom);
    float mVein = vnoise(vWPos.xz * 0.35 + vWPos.y * 0.25);
    float mBump = mp.r * 0.35 + mp.g * 0.35 * mClose;
    float _mW = wetAt(vWPos.xz);
    diffuseColor.rgb *= (0.93 + 0.1 * mp.b) * (0.96 + 0.06 * mVein) * mix(0.76, 1.0, 1.0 - exp(-max(vWPos.y, 0.0) / 3.2)) * (1.0 - 0.24 * _mW);`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float bk = 0.045 * (0.4 + 0.8 * mClose) * (1.0 - smoothstep(0.08, 0.38, fwidth(mUv.x)));
      normal = bumpN(-vViewPosition, normal, vec2(dFdx(mBump), dFdy(mBump)) * bk * 22.0, faceDirection); }`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = mix(0.42 + 0.24 * mp.a, 0.28, wetAt(vWPos.xz) * 0.72);`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);'); });
const goldM = patch(new THREE.MeshStandardMaterial({ color: 0xd8b454, roughness: 0.34, metalness: 0.62 }), 'gold', sh => { hoverable(sh);
  /* logam kuningan/emas arsitektural PBR murni (Garuda Istana, mastaka): 100% tunduk pada pencahayaan matahari & sorot malam tanpa self-emission palsu! */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    { vec4 gp = texture2D(uWallPBR, vec2(vWPos.x + vWPos.z, vWPos.y) * 0.9);
      diffuseColor.rgb *= (0.94 + 0.12 * gp.b); }`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);'); });
const monasFlameM = patch(new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.24, metalness: 0.62, emissive: 0xffa61a, emissiveIntensity: 0 }), 'monasFlame', sh => { hoverable(sh);
  /* khusus Lidah Api Emas 24K Monas: Fresnel highlight without double-stacking emissiveIntensity! */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 Nv = normalize(normal), Vv = normalize(vViewPosition);
      float fr = pow(1.0 - max(dot(Nv, Vv), 0.0), 2.4);
      totalEmissiveRadiance = vec3(1.45, 0.92, 0.22) * uNight * (0.55 + 0.65 * fr); }`); });
const monasMarble = patch(new THREE.MeshStandardMaterial({ color: 0xebe7de, roughness: 0.38, metalness: 0.04 }), 'monasMarble', sh => { hoverable(sh);
  /* panel marmer Italia Carrara pada obelisk & cawan Monas: kisi sambungan panel 2,2×1,6 m + variasi lempeng + urat marmer + sorot malam */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    vec2 mmUv = vec2(vWPos.x + vWPos.z, vWPos.y);
    vec2 mpGrid = vec2(mmUv.x / 2.2, mmUv.y / 1.6);
    vec2 mpF = abs(fract(mpGrid) - 0.5), mpW = fwidth(mpGrid) + 1e-4;
    float mpLine = max(smoothstep(0.47 - mpW.x * 1.4, 0.5, mpF.x), smoothstep(0.47 - mpW.y * 1.4, 0.5, mpF.y)) * (1.0 - smoothstep(0.28, 0.62, max(mpW.x, mpW.y)));
    float mpTile = hash12(floor(mpGrid));
    vec4 mmTex = texture2D(uWallPBR, mmUv * 0.32);
    float mmVein = vnoise(vWPos.xz * 0.28 + vWPos.y * 0.18);
    float mmBump = mmTex.r * 0.3 - mpLine * 0.55;
    diffuseColor.rgb *= (0.94 + 0.08 * mpTile) * (0.95 + 0.08 * mmVein) * (1.0 - 0.15 * mpLine) * (1.0 - 0.20 * wetAt(vWPos.xz));`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float mk = 0.05 * (1.0 - smoothstep(0.12, 0.45, fwidth(mmUv.x)));
      normal = bumpN(-vViewPosition, normal, vec2(dFdx(mmBump), dFdy(mmBump)) * mk * 24.0, faceDirection); }`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = mix(0.28 + 0.22 * mmTex.a + 0.18 * mpLine, 0.22, wetAt(vWPos.xz) * 0.72);`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb) * 1.15;'); });
const monasPlazaMat = patch(new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.64, metalness: 0.04 }), 'monasPlaza', sh => { hoverable(sh);
  /* pelataran granit Pelataran Merdeka & Silang Monas: kisi ubin granit 1,8 m + pita andesit gelap konsentris & aksial + PBR micro-bump */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    vec2 rel = vWPos.xz - vec2(-39.25, -908.0);
    vec2 gUv = rel / 1.8; vec2 gF = abs(fract(gUv) - 0.5), gW = fwidth(gUv) + 1e-4;
    float gLine = max(smoothstep(0.46 - gW.x * 1.3, 0.5, gF.x), smoothstep(0.46 - gW.y * 1.3, 0.5, gF.y)) * (1.0 - smoothstep(0.3, 0.65, max(gW.x, gW.y)));
    float cheby = max(abs(rel.x), abs(rel.y));
    float fwC = max(fwidth(cheby), 1e-4);
    float ringBand = smoothstep(0.46 - fwC / 14.0, 0.46 + fwC / 14.0, abs(fract(cheby / 14.0) - 0.5)) * (1.0 - smoothstep(0.18, 0.45, fwC / 14.0));
    float fwRx = max(fwidth(rel.x), 1e-4), fwRy = max(fwidth(rel.y), 1e-4);
    float axisBand = (1.0 - smoothstep(3.4 - fwRx, 3.4 + fwRx, abs(rel.x))) * smoothstep(2.6 - fwRx, 2.6 + fwRx, abs(rel.x))
                   + (1.0 - smoothstep(3.4 - fwRy, 3.4 + fwRy, abs(rel.y))) * smoothstep(2.6 - fwRy, 2.6 + fwRy, abs(rel.y));
    float darkBand = clamp(max(ringBand * 0.85, axisBand), 0.0, 1.0);
    vec4 gp = texture2D(uWallPBR, rel * 0.22);
    float tileVar = 0.93 + 0.11 * hash12(floor(gUv));
    vec3 granite = mix(diffuseColor.rgb * tileVar, vec3(0.24, 0.24, 0.25), darkBand * 0.72);
    diffuseColor.rgb = granite * (1.0 - 0.13 * gLine) * (0.93 + 0.12 * gp.b) * (1.0 - 0.26 * wetAt(vWPos.xz));`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = mix(0.52 + 0.24 * texture2D(uWallPBR, vWPos.xz * 0.22).a, mix(0.24, 0.30, rainAt(vWPos.xz)), wetAt(vWPos.xz) * 0.74);`); });
const domeM = patch(new THREE.MeshStandardMaterial({ color: 0xd6dadb, roughness: 0.32, metalness: 0.7 }), 'dome', sh => { hoverable(sh);
  /* kubah disorot dari cincin di kakinya: terang di bawah, meredup ke puncak */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float dl = pow(1.0 - clamp(Nw.y, 0.0, 1.0), 2.2), crw = smoothstep(0.93, 1.0, Nw.y); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.86, 0.93, 1.0) * uNight * (0.025 + 0.85 * dl + 0.22 * crw); }'); /* kubah: wash cool-white dari cincin lampu di tambur, meredup ke puncak, aksen tipis di puncak */ });
const domeG = new THREE.MeshStandardMaterial({ color: 0x3c7a62, roughness: 0.5, metalness: 0.2 }); patch(domeG, 'domeG', hoverable);
const domeW = patch(new THREE.MeshStandardMaterial({ color: 0xe0ddd4, roughness: 0.36, metalness: 0.04 }), 'domeW', sh => { hoverable(sh);
  /* kubah Istiqlal: tegel keramik putih (istiqlal.or.id), kisi konsentris + meridian + micro-glaze keramik */
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    { float r = vWPos.y / 0.85, a = atan(vWPos.z - uIsqC.y, vWPos.x - uIsqC.x) * 18.0 / 3.14159;
      float wr = fwidth(r) + 1e-4, wa = fwidth(a) + 1e-4;
      float gr = smoothstep(0.47 - wr, 0.5, abs(fract(r) - 0.5)) * (1.0 - smoothstep(0.3, 0.6, wr));
      float ga = smoothstep(0.48 - wa, 0.5, abs(fract(a) - 0.5)) * (1.0 - smoothstep(0.3, 0.6, wa));
      float tileB = max(gr, ga * 0.75);
      diffuseColor.rgb *= (1.0 - 0.09 * tileB) * (0.96 + 0.08 * texture2D(uWallPBR, vec2(a * 0.4, r * 0.4)).b); }`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float dl = pow(1.0 - clamp(Nw.y, 0.0, 1.0), 2.2), crw = smoothstep(0.93, 1.0, Nw.y); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.86, 0.93, 1.0) * uNight * (0.025 + 0.85 * dl + 0.22 * crw); }'); /* kubah: wash cool-white dari cincin lampu di tambur, meredup ke puncak, aksen tipis di puncak */ });
ctx.state.MONAS = null; ctx.state.ISTIQLAL = null; const OCC = [];
const BID = new Map();
/* OSM building:colour may be a ';' list ("green;white"): the first value is the dominant one. */
const parseHex = c => { if (!c) return -1; const c0 = String(c).split(';')[0].trim().toLowerCase(); const k = { white: '#ffffff', grey: '#9a9a9a', gray: '#9a9a9a', red: '#b5462f', brown: '#7a5a40', yellow: '#e2c46a', beige: '#d8cba8', blue: '#5a7fa8', green: '#5a8a5a', orange: '#d9823b' }[c0] || c0; const m = /^#?([0-9a-f]{6})$/i.exec(k); return m ? parseInt(m[1], 16) : -1; };
/* ---------- koreksi landmark: tinggi OSM untuk beberapa landmark jelas salah (Katedral 3,5 m, Immanuel 3,5 m, GI 10,5 m).
   Angka dengan sumber publik ditandai hs=3; sisanya tetap berlabel asumsi di tooltip. ---------- */
const LANDMARKS = [
  { re: /^Katedral Jakarta$/, h: 16, hs: 3, kind: 'own', note: 'Menara depan 60 m ×2, menara tengah 45 m, denah salib 60 m (Wikipedia, indonesia.travel). Tinggi atap nave: asumsi.' },
  { re: /^GPIB Immanuel$/, h: 13, hs: 2, kind: 'rotunda', note: 'Bangunan bundar klasisisme di atas fondasi ±3 m (merahputih.com). Tinggi badan & kubah: interpretasi.' },
  { re: /^Istana Merdeka$/, kind: 'own', face: [0, 1], note: 'Indies Empire, menghadap selatan ke Monas (setneg.go.id). 6 kolom Korintia, Garuda emas, karpet merah seremonial, veranda belakang, dan pelataran upacara.' },
  { re: /^Istana Negara$/, h: 14, hs: 2, kind: 'own', face: [0, -1], cols: 14, note: 'Indies Empire 1796, menghadap utara ke Jl. Veteran dengan 14 saka Korintia berkanelur & beranda selatan ke Halaman Tengah.' },
  { re: /^Masjid Baiturrahim$/, h: 9, hs: 2, kind: 'own', nodome: 1, note: 'Masjid Kepresidenan (R.M. Soedarsono, 1961): serambi lengkung putih, atap limasan terakota, tambur oktagonal, kubah hijau-toska beriga, mastaka emas & menara.' },
  { re: /^Wisma Negara$/, h: 21, hs: 2, kind: 'own', note: 'Wisma tamu negara modern tropis (R.M. Soedarsono, 1962): 6 lantai dengan pelat peneduh horizontal, sirip brise-soleil, kanopi porte-cochere & pergola atap.' },
  { re: /^Mahkamah Agung$/, h: 75.7, hs: 2, kind: 'own', note: 'Mahkamah Agung RI, Medan Merdeka Utara: empat pilar persegi, kaca gelap, menara berbilah vertikal, kubah putih landai. Tinggi termasuk mahkota diperkirakan.' },
  { re: /^Masjid Al Mahkamah$/, h: 8, hs: 2, kind: 'own', nodome: 1, note: 'Masjid Al Mahkamah di kompleks Mahkamah Agung RI: fasad lengkung putih, atap limasan terakota, tambur oktagonal & kubah hijau-toska beriga + menara.' },
  { re: /^Museum Nasional Indonesia$/, h: 24.5, hs: 3, kind: 'own', note: 'Museum Nasional Indonesia (Gedung Gajah 1862 & Gedung Arca 2007, Jl. Medan Merdeka Barat No. 12): fasad neoklasik putih berkolom 6 Doria & pediment ganda bertuliskan MUSEUM, atap slate gelap, Gedung Arca travertine 4 lantai, jembatan kaca & amfiteater setengah lingkaran, kolam air mancur salib + Patung Gajah Perunggu 1871 + 2 meriam kolonial + Taman Arca.' },
  { re: /^Grand Indonesia Shopping Town$/, h: 36, hs: 3, note: 'Mal 8 lantai (Wikipedia); tinggi per lantai asumsi 4,5 m.' },
  { re: /^Grand Hyatt Jakarta$/, h: 122, hs: 3, kind: 'own', note: 'Hotel di kompleks Plaza Indonesia, dengan teras kaca lantai 26 dan kolam laguna di taman podium barat lantai 5.' },
  { re: /^Wisma Nusantara$/, h: 117.5, hs: 3, kind: 'own', note: 'Pencakar langit rangka baja pertama Jakarta (30 lantai, 117,5 m, 1972): siluet 3 modul bertingkat di sudut timur-laut Bundaran HI.' },
  { re: /^Pullman$/, h: 45, hs: 3, kind: 'own', note: 'Hotel Pullman Jakarta Indonesia: sayap hotel mewah 14 lantai terintegrasi Wisma Nusantara di Jl. M.H. Thamrin.' },
  { re: /^Mandarin Oriental$/, h: 114, hs: 3, kind: 'own', note: 'Hotel Mandarin Oriental Jakarta (27 lantai, 114 m): podium lengkung menghadap Bundaran HI, dek kolam tropis Level 5 & menara kaca perunggu.' },
  { re: /^Pembebasan Irian Jaya$/, h: 35, hs: 3, kind: 'own', note: 'Monumen Pembebasan Irian Barat (1963, Edhi Sunarso / Henk Ngantung): pilar lengkung kembar 20 m + patung perunggu 11 m di Lapangan Banteng.' },
  { re: /^Gedung AA Maramis$/, h: 14.5, hs: 3, kind: 'own', note: 'Istana Daendels / Gedung A.A. Maramis (1809, Paleis van Weltevreden): istana neoklasik Empire megah menghadap Lapangan Banteng.' },
  { re: /^Sarinah$/, h: 74, hs: 3, note: 'Pencakar langit pertama Jakarta, 74 m, 15 lantai, 1966 (Wikipedia, Kompas). OSM: 14 m.' },
  { re: /^Masjid Sunda Kelapa$/, h: 9, hs: 2, kind: 'perahu', nodome: 1, note: 'Tanpa kubah, atap berbentuk perahu, karya Ir. Gustaf Abbas, 1971 (Kompas, Wikipedia). Lengkung & tinggi atap: interpretasi.' },
  { re: /^Masjid Cut Meutia$/, h: 12, hs: 2, kind: 'hiproof', nodome: 1, rise: 12, note: 'Eks kantor N.V. de Bouwploeg (P.A.J. Moojen, 1912); dua lantai, atap tinggi, total ±24 m (Tribun, detik). Tanpa kubah.' },
  { re: /^Gedung Kesenian Jakarta$/, h: 14, hs: 3, kind: 'own', note: 'Gedung Kesenian Jakarta / Schouwburg Weltevreden (J.C. Schultze, 1821): neoklasik putih murni dengan 3 busur porte-cochère Korintia berpasangan, balustrade berukir, atap limasan terakota cerah, & huruf fasad GEDUNG KESENIAN JAKARTA.' },
  { re: /^Gedung Joang 45$/, kind: 'portico', face: 'auto', cols: 6, note: 'Eks Hotel Schomper (kolonial). Serambi berkolom: interpretasi.' },
  { re: /^Kantor Pos Besar$/, h: 22.5, hs: 3, kind: 'own', note: 'Gedung Pos Ibukota / Kantor Pos Besar Jakarta 10000 (Jl. Lapangan Banteng Utara No. 1): gedung oktagonal modern-tropis 5 lantai bermahkota fasia aluminium perak kantilever, jendela busur segmental, kanopi GEDUNG POS IBUKOTA, pylon POS INDONESIA, & Patung Pak Pos bersepeda.' },
];
const curatedHeightSource = hs => hs === 3 ? 'curated_bespoke_override' : hs === 1 ? 'curated_levels_estimate' : 'curated_bespoke_estimate';
/* Honest evidence-based default for curation entries without explicit hs/heightSource: a floor count in the
   note matching h ≈ N × 3.5 m is a levels-derived estimate (hs=1); a meter citation backed by a source hint keeps
   override provenance (hs=3); anything else is an unprovenanced curatorial estimate (hs=2) and must not claim
   override certainty. Underclaiming is the honest failure mode; explicit per-entry provenance always wins. */
const FLOOR_COUNT_RE = /(\d{1,2})\s*(?:lantai|lt\b|floors?|storey?s?)/i;
const METER_CITE_RE = /(\d{2,3}(?:[.,]\d+)?)\s*m\b/;
const CURATED_SRC_RE = /wikipedia|emporis|skyscraper|ctbuh|kompas|detik|antara|tempo|setiapgedung|resmi|official|developer|press|tribun|cnnindonesia|agoda|verified|fix bug osm|fix osm/i;
const inferCuratedProvenance = cur => {
  if (cur.hs !== undefined || cur.heightSource) return { hs: cur.hs ?? 3, heightSource: cur.heightSource || curatedHeightSource(cur.hs) };
  const note = cur.note || '', h = cur.h;
  if (Number.isFinite(h) && h >= 12) {
    const fl = note.match(FLOOR_COUNT_RE);
    if (fl) {
      const n = parseInt(fl[1], 10);
      if (n >= 2 && Math.abs(n * 3.5 - h) <= 2.0) return { hs: 1, heightSource: 'curated_levels_estimate' };
    }
    const mCite = note.match(METER_CITE_RE);
    if (mCite && Math.abs(parseFloat(mCite[1].replace(',', '.')) - h) <= 1.5 && CURATED_SRC_RE.test(note)) {
      return { hs: 3, heightSource: 'curated_bespoke_override' };
    }
  }
  return { hs: 2, heightSource: 'curated_bespoke_estimate' };
};
const ISTANA_WING_NAMES = {
  w493600749: 'Kantor Presiden · Paviliun Barat', w493600750: 'Paviliun Penghubung Istana', w493600747: 'Paviliun Barat Istana Merdeka',
  w493602885: 'Sayap Selatan Wisma Negara', w493602901: 'Sayap Utara Wisma Negara', w493602881: 'Paviliun Barat Istana Negara',
  w493602877: 'Paviliun Timur Istana Negara', w493602893: 'Gedung Sayap Timur Istana', w493602895: 'Paviliun Tengah Timur Istana',
  w493602897: 'Gedung Protokol Timur Istana', w493626360: 'Posko Paspampres Istana', w28706580: 'Gedung Sekretariat Negara Sayap Timur',
  w493602888: 'Bina Graha & Gedung Helipad Kepresidenan RI', w493602904: 'Gedung Dewan Pertimbangan Presiden (Wantimpres)',
  w493602890: 'Paviliun Barat Laut Istana Negara', w493602891: 'Paviliun Timur Laut Istana Negara',
  w493600751: 'Pos Jaga Utara Istana Negara', w493602899: 'Koridor Servis Barat Istana',
  w493602887: 'Paviliun Protokol Bina Graha', w366423076: 'Rumah Pompa & Utilitas Istana Merdeka',
  w493600748: 'Pos Jaga Gerbang Jl. Veteran IV', w493626372: 'Pos Keamanan Sudut Harmoni Kemensetneg',
  w1452665139: 'Pos Jaga Utara Kemensetneg',
  w1047010629: 'Paviliun Penerimaan Pintu Majapahit Barat', w1452665155: 'Kanopi & Pos Pemeriksaan Pintu Majapahit',
  w1047010631: 'Paviliun Layanan & Keamanan Kemensetneg', w1047010630: 'Gedung Pendukung Barat Sekretariat Kabinet',
  w1047010632: 'Paviliun Olahraga & Utilitas Kemensetneg',
  w493608124: 'Gedung Paviliun Mahkamah Agung', w493608084: 'Sayap Timur Mahkamah Agung', w493608145: 'Sayap Barat Mahkamah Agung', w493608097: 'Gedung Kepaniteraan Mahkamah Agung',
};
const ISTANA_WING_IDS = new Set(Object.keys(ISTANA_WING_NAMES));
/* Kurasi bangunan terverifikasi GPS di koridor Jl. Petojo Melintang, Jl. Kesehatan, Tanah Abang I–II, Cideng, Tomang, & Central Park */
const PETOJO_CURATION = {
  w155110159: { n:'SDN Cideng 02 Pagi', h:10.65, st:2, t:'school', own:true, note:'Jl. Lematang No. 2, NPSN 20104498. Dua lantai, teras hijau, atap genteng dan halaman kegiatan. Tinggi perkiraan.' },
  ...PETOJO_SCHOOL_CLUSTER_CURATION,
  ...CIDENG_NEIGHBOURHOOD_CURATION,
  w484269173: { own: true, n: 'Kantor Kelurahan Petojo Selatan', h: 15, st: 3, t: 'village_office', note: 'Kantor Kelurahan Petojo Selatan No. 19, empat lantai (Pergub 31/2024). Serambi timur menghadap Enclek IX. Tinggi taksiran.' },
  w501940769: { own: true, n: 'PT Realta Chakradarma', h: 10.6, st: 3, t: 'office', note: 'Jl. Petojo Melintang No. 25A. Kisi perak dan dua pita panel R; tinggi di balik kisi merupakan taksiran.' },
  w501940768: { own: true, n: '', h: 3.48, st: 3, t: 'yes', note: 'Tetangga selatan No. 25A, atap genteng limasan di sudut Enclek IV. Tinggi taksiran.' },
  w501940771: { own: true, n: '', h: 10.1, st: 3, t: 'yes', note: 'Tetangga utara No. 25A, atap rendah abu-abu. Tinggi taksiran.' },
  w501940796: { own: true, n: '', h: 3.6, st: 3, t: 'yes', note: 'Rumah koral di barat Melintang. Identifikasi dan tinggi taksiran.' },
  w501940793: { own: true, n: '', h: 10.1, st: 3, t: 'yes', note: 'Massa belakang panel kuning. Identifikasi dan tinggi taksiran.' },
  w501940795: { own: true, n: '', h: 3.5, st: 3, t: 'yes', note: 'Muka barat Melintang, pelataran rumah koral. Identifikasi dan tinggi taksiran.' },
  w501940791: { own: true, n: '', h: 9.8, st: 3, t: 'yes', note: 'Muka barat Melintang, panel kuning di selatan rumah koral. Identifikasi dan tinggi taksiran.' },
  ov_404d2dfc55: { own: true, n: '', h: 3.22, st: 3, t: 'roof', note: 'Jejak tambahan Overture di sisi utara No. 25A, ditafsirkan sebagai kanopi terbuka.' },
  w501940766: { own: true, n: '', h: 3.55, st: 3, t: 'school', note: 'Sayap kelas rendah di selatan Enclek IV; dinding hijau dan genteng gelap terlihat di Street View Apr 2025. Jejak OSM tetap dan tinggi taksiran.' },
  w496643328: { n: 'SD Negeri Petojo Selatan 06', h: 7.5, st: 1, t: 'school', note: 'SDN Petojo Selatan 06 (Jl. Petojo Melintang): bangunan sekolah 2 lantai.' },
  /* Superblok Mako Paspampres (antara Jl. Kesehatan No. 33B & Jl. Tanah Abang II No. 6) & Pura Agung Wira Satya Bhuana */
  w496643327: { n: 'SD Negeri Petojo Selatan 05 · TK Negeri Gambir 01', h: 10.5, st: 1, t: 'school', own: true, note: 'Sekolah di seberang Jl. Petojo Enclek XIV: sayap-sayap beratap limasan marun (citra satelit).' },
  ov_288115ec5e: { n: 'Mako Paspampres · Rumah Beratap Limas Merah', h: 9.8, st: 1, t: 'government_office', own: true, note: 'Bangunan beratap limasan merah di utara Gedung Pelangi (citra satelit; tinggi perkiraan).' },
  ov_c2b01b5f71: { n: 'Mako Paspampres · Bangunan Memanjang', h: 5.1, st: 1, t: 'government_office', own: true, note: 'Bangunan memanjang beratap putih (citra satelit; tinggi perkiraan).' },
  ov_25d3beeb4c: { n: 'Mako Paspampres · Blok Dak Utara', h: 7.6, st: 1, t: 'government_office', own: true, note: 'Blok beratap dak abu di tepi Enclek XIV (citra satelit; tinggi perkiraan).' },
  w484269174: { n: 'Mako Paspampres · Aikido Tenchi Dojo & Gedung Utara', h: 13.5, st: 3, t: 'government_office', own: true, note: 'Aula dojo & gedung utara Mako Paspampres Jl. Kesehatan beratap pelana galvalume perak panjang.' },
  w484269175: { n: 'Mako Paspampres · Gedung Utama (Jl. Kesehatan)', h: 18, st: 3, t: 'government_office', own: true, note: 'Markas Komando Paspampres Grup B Jl. Kesehatan No. 33B: sayap kembar beratap perak mengapit sumur cahaya tengah & portiko lambang Paspampres.' },
  w122152228: { n: 'Apartemen Paspampres', h: 18, st: 3, t: 'government_office', own: true, note: 'Apartemen 5 lantai berbalkon dengan parkir kolong di Jl. Kesehatan.' },
  w501876728: { n: 'Mako Paspampres · Gedung Komando Timur', h: 15, st: 3, t: 'government_office', own: true, note: 'Blok panjang beratap datar di dalam Mako Paspampres.' },
  w313773153: { n: 'Mako Paspampres · Gedung Tengah', h: 14, st: 3, t: 'government_office', own: true, note: 'Gedung pembinaan & barak tengah Mako Paspampres beratap limasan hijau TNI.' },
  w501876618: { n: 'Graha Setia Waspada · Mako Paspampres', h: 34, st: 3, t: 'government_office', own: true, note: 'Menara 10 lantai putih-biru berhelipad di Jl. Tanah Abang II (Street View Apr 2025); badan menara di luar footprint OSM, ditelusuri dari satelit.' },
  w131572405: { n: 'Gedung Pelangi Paspampres', h: 7.6, st: 3, t: 'events_venue', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w131572404: { n: 'Masjid Kompleks Paspampres', h: 13, st: 3, t: 'mosque', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w313773152: { n: 'Mako Paspampres · Gedung Utara Lapangan', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  ov_58951b6978: { n: 'Mako Paspampres · Gedung Kolam Renang', h: 7.4, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876759: { n: 'Mako Paspampres · Pos Servis', h: 3.6, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876594: { n: 'Gereja Kompleks Paspampres', h: 8.8, st: 3, t: 'church', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876669: { n: 'Mako Paspampres · Bangsal Barat', h: 3.8, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876715: { n: 'Mako Paspampres · Bangsal Barat', h: 3.8, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876683: { n: 'Mako Paspampres · Aula Putih', h: 6.4, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876671: { n: 'Mako Paspampres · Gudang', h: 4.2, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876763: { n: 'Mako Paspampres · Pos Dalam', h: 4, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  ov_63f70dcd3f: { n: 'Mako Paspampres · Ruang Utilitas', h: 3.4, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828073: { n: 'Yonwalprotneg Paspampres', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828097: { n: 'Yonwalprotneg · Gedung Dalam', h: 7.4, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876627: { n: 'Mako Paspampres · Bangsal Parkir', h: 5.2, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  ov_61a73185a0: { n: 'ATM BRI & Mandiri Paspampres', h: 7.2, st: 3, t: 'bank', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828071: { n: 'Mako Paspampres · Gedung Tanah Abang II No. 19', h: 10.2, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w313773150: { n: 'Dronkavser Paspampres', h: 13.6, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828120: { n: 'Barak Siaga Paspampres', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828143: { n: 'Mako Paspampres · Barak Timur Laut', h: 6.6, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828182: { n: 'Mess Wan TNI Paspampres', h: 9.8, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828088: { n: 'Mess Wan TNI Paspampres', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828124: { n: 'Mako Paspampres · Barak Timur', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828159: { n: 'Mako Paspampres · Barak Timur', h: 10, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828153: { n: 'Mako Paspampres · Barak Timur', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828085: { n: 'Mako Paspampres · Barak Timur', h: 10, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828177: { n: 'Mako Paspampres · Gedung Timur', h: 10, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w496828072: { n: 'Mako Paspampres · Rumah Dinas', h: 7, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876692: { n: 'Graha Setia Waspada · Podium Barat', h: 17, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876681: { n: 'Graha Setia Waspada', h: 34, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876649: { n: 'Graha Setia Waspada', h: 34, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w501876757: { n: 'Graha Setia Waspada', h: 5, st: 3, t: 'government_office', own: true, note: 'Kompleks Mako Paspampres, Petojo Selatan; bentuk dari satelit dan Street View.' },
  w1567013670:{ n: 'Pura Agung Wira Satya Bhuana · Kompleks Paspampres', h: 11.5, st: 3, t: 'temple', own: true, note: 'Pura Hindu Bali Pura Agung Wira Satya Bhuana di sudut Jl. Kesehatan × Jl. Petojo Melintang: Candi Bentar, Bale Kulkul, atap Meru 3 tingkat, & Padmasana.' },
  w496643326: { n: 'RS THT Bedah Prof. Nizar', h: 11, st: 3, t: 'hospital', note: 'Rumah Sakit THT Bedah Prof. Nizar (Jl. Kesehatan, Petojo Selatan): fasilitas medis 3 lantai.' },
  w494110659: { n: 'Grha Infracomm', h: 30, st: 3, t: 'office', note: 'Grha Infracomm (8 lantai, Jl. Tanah Abang II, Petojo Selatan).' },
  w484269170: { n: 'Graha Adhicakra', h: 15, st: 3, t: 'office', note: 'Graha Adhicakra (Jl. Kesehatan / Petojo Melintang, Petojo Selatan).' },
  /* Koridor Jl. Suryopranoto (pintu keluar utara Jl. Petojo Melintang & Jl. Kesehatan + jalur TransJakarta Koridor 8) */
  w496864437: { n: 'BCA KCU Suryopranoto', h: 22, st: 3, t: 'bank', note: 'Bank Central Asia KCU Suryopranoto (Jl. Suryopranoto No. 40, tepat di pintu keluar Jl. Petojo Melintang & Halte Petojo): gedung bank 5–6 lantai berfasad kaca biru-perak.' },
  w497049980: { n: 'Grha GLS Suryopranoto', h: 24, st: 3, t: 'office', note: 'Grha GLS (Jl. Suryopranoto, Petojo Utara): gedung perkantoran & komersial 6 lantai.' },
  w496078573: { n: 'Gedung Bank RBC Suryopranoto', h: 14, st: 3, t: 'bank', note: 'Gedung perbankan di sudut keluar Jl. Kesehatan ke Jl. Suryopranoto.' },
  w496643302: { n: 'Bank Jago Petojo', h: 11, st: 3, t: 'bank', note: 'Kantor Bank Jago di pintu keluar utara Jl. Petojo Melintang.' },
  w494064073: { n: 'Permata Bank Jl. Kesehatan', h: 14, st: 3, t: 'bank', note: 'Permata Bank koridor Jl. Kesehatan / Cideng.' },
  w1239781909: { n: 'Halte TransJakarta Petojo', h: 5.5, st: 6, t: 'transportation', note: 'Halte BRT TransJakarta Petojo (Koridor 8 & 3, median Jl. Suryopranoto).' },
  w1239781894: { n: 'Halte TransJakarta RS Tarakan', h: 5.5, st: 6, t: 'transportation', note: 'Halte BRT TransJakarta RS Tarakan (Koridor 8, median Jl. Kyai Caringin).' },
  w1239767491: { n: 'Halte TransJakarta Tomang Raya', h: 5.5, st: 6, t: 'transportation', note: 'Halte BRT TransJakarta Tomang Raya (median Jl. Tomang Raya).' },
  w497064887: { n: 'Klinik Indrayana', h: 16, st: 3, t: 'clinic', note: 'Fasilitas medis Klinik Indrayana (-6.17624, 106.81694, Jl. Tanah Abang II / Petojo Selatan).' },
  w501876687: { n: 'PT PAL Indonesia (Persero)', h: 11, st: 3, t: 'office', note: 'Kantor Perwakilan Jakarta PT PAL Indonesia (-6.17571, 106.81698, Jl. Tanah Abang II): 3 lantai.' },
  /* Ekspansi Barat: Cideng, RSUD Tarakan, Wisma Abadi, Tomang Raya, Slipi, Mall Taman Anggrek, Podomoro City (Central Park / Neo Soho / APL Tower / SOHO Capital / Mediterania) */
  w497132082: { own:true, n:'Lynt Hotel Jakarta', h:31.28, st:3, t:'hotel', note:'Cideng Timur 35 / Semboja. Delapan lantai menurut Pulauintan; balkon menghadap Semboja dan teras atap. Tinggi taksiran.' },
  w156898979: { own:true, n:'Bank Victoria KCU Cideng', h:16.03, st:3, t:'bank', note:'Jl. Cideng Timur 33. KCU menurut direktori bank; tinggi dan muka gedung taksiran.' },
  w492499533: { own:true, n:'Kompleks Pendidikan Sangihe 26', h:13.37, st:3, t:'school', note:'SDN Cideng 07 dan SKB 23 terdaftar di alamat ini. Sayap jalan; pembagian ruang dan tinggi taksiran.' },
  w492499532: { own:true, n:'Kompleks Pendidikan Sangihe 26 · Sayap Dalam', h:12.58, st:3, t:'school', note:'Sayap halaman dalam, akses servis dari Talaud. Pembagian ruang dan tinggi taksiran.' },
  w492535915: { n: 'RSUD Tarakan (Sky Hospital)', h: 72, st: 3, t: 'hospital', own: true, note: 'RSUD Tarakan Jakarta Pusat — Rumah Sehat untuk Jakarta (Jl. Kyai Caringin No. 7, Cideng): Sky Hospital 18 lantai (72 m) berfasad kaca biru-abu & spandrel hijau mint-sage, kubah kaca sudut melengkung, papan nama resmi + logo salib DKI, helipad atap, skybridge, & IGD 24 Jam.' },
  w492507079: { n: 'RSUD Tarakan · Gedung B (Rawat Jalan & Parkir)', h: 20, st: 3, t: 'hospital', own: true, note: 'Gedung B / Rawat Jalan & Parkir Bertingkat RSUD Tarakan Jakarta Pusat, terhubung langsung via Skybridge tertutup ke Sky Hospital.' },
  w493578079: { n: 'Wisma Abadi', h: 16.5, st: 3, t: 'office', note: 'Wisma Abadi (Jl. Balikpapan Raya No. 29–31, seberang Kali Cideng & RSUD Tarakan): gedung perkantoran 4 lantai berfasad pita putih bersih & jendela kaca horizontal menerus.' },
  w277664694: { n: 'Central Park Mall', h: 35, st: 3, t: 'commercial', own: true, note: 'Central Park Mall Podomoro City (DP Architects): mal fasad kisi putih melengkung, Laguna Conical Rotunda miring berlogo bunga CP, Tribeca Park, & 3 menara Central Park Residences.' },
  w463407970: { n: 'Central Park 2 (ex-Neo Soho)', h: 34, st: 3, t: 'commercial', own: true, note: 'Central Park 2 Podomoro City (2026 rebrand dari Neo Soho, DP Architects): podium melengkung gelap berlayar perisai frosted 2026, logo [APL] | Central Park 2 & AZ·KO, Level 5 Sky-Park ber-pod organik, SOHO Residence, & Eco Skywalk.' },
  w1502558096: { n: 'Central Park · Gerbang Masuk Utama & Pos Security S. Parman', h: 5.2, st: 1, t: 'commercial', own: true, note: 'Kanopi gerbang masuk kendaraan utama Jl. Letjen S. Parman ke Central Park & Podomoro City: pulau beton, pos penjagaan kaca, dispenser karcis cashless mobil & jalur khusus motor, palang ANPR, & portal batas tinggi.' },
  w1510396955: { n: 'Central Park 2 · Kanopi Gerbang Parkir & Ticketing Barat', h: 5.5, st: 1, t: 'commercial', own: true, note: 'Kanopi portal ticketing parkir mobil & motor sisi barat Central Park 2 lengkap dengan pulau beton, pos satpam, mesin tap e-money, & jalur khusus motor berpagar.' },
  w1504736315: { n: 'Central Park · Gardu Utilitas & Pos Kontrol Keluar Parkir', h: 6.4, st: 2, t: 'commercial', own: true, note: 'Bangunan utilitas ruang genset-trafo ber-louver akustik & pos kontrol keluar parkir di sisi barat daya Pullman / Loading Dock A.' },
  w1049799429: { n: 'Podomoro City · Paviliun Komersial Sansure', h: 4.2, st: 1, t: 'commercial', own: true, note: 'Paviliun ritel 1 lantai ber-etalase kaca & kanopi fascia gelap di simpang Podomoro Avenue / Garden Shopping Arcade.' },
  w515415643: { n: 'Polsek Tanjung Duren', h: 11.0, st: 3, t: 'civic', own: true, note: 'Kantor Polsek Metro Tanjung Duren 3 lantai beratap limasan terakota dengan portiko masuk bertiang kembar, pagar keliling, pos jaga, halaman parkir patroli, & tiang bendera.' },
  w521136340: { n: 'Ruko Komersial Utara Central Park 2', h: 14.0, st: 4, t: 'commercial', own: true, note: 'Deretan ruko komersial 4 lantai ber-arkade & kanopi di sisi utara Central Park 2 / Jl. Tanjung Duren Raya.' },
  w156922063: { n: 'Suku Dinas Pemadam Kebakaran Jakarta Barat (Damkar Tanjung Duren)', h: 16.5, st: 3, t: 'civic', own: true, note: 'Markas Sudin Gulkarmat Jakarta Barat 4 lantai berfasad ACP putih & pilaster biru kobalt, 4 garasi terbuka truk pemadam merah, halaman latihan beton luas, pagar bata merah-biru, & menara radio.' },
  w156922054: { n: 'Kantor Lurah Tanjung Duren Utara', h: 10.5, st: 3, t: 'civic', own: true, note: 'Gedung Kelurahan Tanjung Duren Utara 2 lantai beratap limasan terakota bertingkat khas Betawi-Jawa, portiko berkolom, halaman upacara berbendera, & parkir.' },
  w156922060: { n: 'SPK SMPK 8 & SMAK 8 BPK PENABUR Jakarta', h: 14.0, st: 3, t: 'school', own: true, note: 'Gedung sekolah modern 4 lantai BPK PENABUR berfasad putih-biru kobalt & kisi peneduh menghadap lintasan lari atletik & lapangan bola.' },
  w377627613: { n: 'Yayasan BPK PENABUR Jakarta', h: 11.5, st: 3, t: 'school', own: true, note: 'Gedung Yayasan BPK PENABUR Jakarta berfasad modern putih-biru di koridor Jl. Tanjung Duren Raya / S. Parman.' },
  w623689320: { n: 'Gedung E UKRIDA / BPK PENABUR', h: 17.5, st: 3, t: 'university', own: true, note: 'Gedung E Kampus I UKRIDA 5 lantai berfasad putih-biru kobalt berbingkai kisi modern di timur lintasan atletik.' },
  w521136330: { n: 'Hotel Bulevar / Kompleks Mediterania Barat', h: 21.5, st: 3, t: 'commercial', own: true, note: 'Gedung 7 lantai berfasad abu-pucat & tulang tengah krem-kuning, porte-cochere, pos satpam klasik putih, pagar besi hijau, & palem raja Jl. Tanjung Duren Raya.' },
  w515218179: { n: 'Gedung Penunjang Komersial Tanjung Duren Utara A', h: 14.0, st: 3, t: 'commercial', own: true, note: 'Gedung komersial 4 lantai di sisi utara Markas Damkar Tanjung Duren.' },
  w515218183: { n: 'Gedung Penunjang Komersial Tanjung Duren Utara B', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial 3 lantai berbatasan dengan koridor masuk Kampus UKRIDA / BPK PENABUR.' },
  w277665612: { n: 'APL Tower', h: 182, st: 3, t: 'office', own: true, note: 'Agung Podomoro Land Tower (42 lantai, Podomoro City): menara kaca kristal cyan-biru bergaris horizontal perak, mahkota diagonal kisi gelap berlis LED hangat, & kanopi berlogo APL TOWER.' },
  w662240402: { n: 'SOHO Capital Podomoro City', h: 178, st: 3, t: 'office', own: true, note: 'SOHO Capital (43 lantai, DP Architects): berdiri dari tanah (y=0) di sebelah utara podium Neo Soho dengan kaki melengkung berteras hijau & bilah kaca biru-kobalt bertingkat.' },
  w277662900: { n: 'Pullman Jakarta Central Park', h: 95, mh: 35, st: 3, t: 'hotel', own: true, note: 'Pullman Hotel Jakarta Central Park (25 lantai): bilah kaca lengkung slate-teal ber-mullion perunggu-grafit gelap, teras atap zen & penthouse mekanikal, serta papan fascia pullman menyatu rapat di parapet (nol melayang).' },
  w563917064: { n: 'Central Park · Tribeca Terrace & Promenade Deck', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Dek teras promenad krem-travertine menerus (150 m) pemisah Garden Shopping Arcade & Tribeca Park lengkap dengan pagar kaca, skylight, tangga lengkung, & galeri ritel alfresco.' },
  w328302951: { n: 'Tribeca Park · Amphitheater Stage & Dragon & Cow', h: 7.0, st: 3, t: 'commercial', own: true, note: 'Paviliun panggung oval terakota-perunggu & alfresco Dragon & Cow yang menyatu dengan kanopi setengah-lingkaran Amfiteater Tribeca Park.' },
  w328302952: { n: 'Tribeca Park · Kitchenette & Pizza E Birra Pavilion', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Paviliun kuliner kaca-kayu hangat 2 lantai Kitchenette & Pizza E Birra di tepi utara kolam koi Tribeca Park.' },
  w565846191: { n: 'Tribeca Park · Union & Steak 21 Pavilion', h: 7.5, st: 3, t: 'commercial', own: true, note: 'Paviliun kafe alfresco kaca-perunggu Union & Steak 21 di sisi barat daya Tribeca Park.' },
  w521474163: { n: 'Mandiri Digital Tower', h: 150, st: 3, t: 'office', own: true, note: 'Mandiri Digital Tower (32 lantai, Alien Design Consultant, Jl. Letjen S. Parman): konsep Urban Tree berpinggang ramping, sirip aluminium emas vertikal, mahkota kaca zig-zag, panel surya atap, & logo besar 3D livin\' / kopra by mandiri.' },
  w1396568457: { n: 'Mandiri Digital Tower · Podium Selatan', h: 14, st: 3, t: 'office', own: true, note: 'Sayap podium kaca lengkung, atap taman teras, & lobi selatan Mandiri Digital Tower.' },
  w1396568460: { n: 'Mandiri Digital Tower · Sayap Barat', h: 12, st: 3, t: 'office', own: true, note: 'Podium teras hijau & plaza sisi barat Mandiri Digital Tower.' },
  w1396568459: { n: 'Mandiri Digital Tower · Gedung Parkir & Annex', h: 21, st: 3, t: 'office', own: true, note: 'Gedung parkir bertingkat 6 lantai, skybridge, & atap taman Mandiri Digital Tower.' },
  w521474172: { n: 'Paviliun Lapangan Tenis Mandiri', h: 7.5, st: 3, t: 'commercial', own: true, note: 'Paviliun clubhouse beratap limasan putih di samping 2 lapangan tenis biru Mandiri Digital Tower.' },
  w521466384: { n: 'Balai & Aula Korporat S. Parman', h: 12, st: 3, t: 'commercial', own: true, note: 'Gedung aula beratap limasan terakota-marun di antara kompleks Mandiri dan Graha Sucofindo.' },
  w1396568462: { n: 'Gedung Penunjang Operasional Tomang', h: 15, st: 3, t: 'office', own: true, note: 'Gedung perkantoran & operasional 4 lantai di sisi timur Plasa Telkom Jakarta Barat.' },
  w521466388: { n: 'Harlys Residence Tomang', h: 11.5, st: 3, t: 'apartments', own: true, note: 'Kost eksklusif & hunian tropis modern 3 lantai di Jl. Gelong Baru Utara / Gang XIX Buntu.' },
  w521474149: { n: 'Hunian & Kost Gelong Baru Utara A', h: 10.5, st: 3, t: 'apartments', own: true, note: 'Bangunan hunian & kost bertingkat 3 lantai kawasan Gelong Baru Utara, Tomang.' },
  w521474151: { n: 'Rumah Tinggal Gelong Baru Utara B', h: 7.5, st: 3, t: 'house', own: true, note: 'Rumah tinggal tropis beratap limasan genteng kawasan Gelong Baru Utara.' },
  w521466383: { n: 'Ruko & Niaga Gelong Baru Utara C', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Ruko komersial & hunian 3 lantai kawasan Gelong Baru Utara.' },
  w521466381: { n: 'Hunian Taman Gelong Baru D', h: 10.5, st: 3, t: 'apartments', own: true, note: 'Hunian & kost taman 3 lantai di sisi timur kompleks olahraga Gelong Baru.' },
  w521466379: { n: 'Kost Eksklusif Gelong Baru E', h: 10.5, st: 3, t: 'apartments', own: true, note: 'Kost modern 3 lantai berfasad balkon & atap limasan di Gelong Baru Utara.' },
  w521466366: { n: 'Kost Eksklusif Gelong Baru F', h: 10.5, st: 3, t: 'apartments', own: true, note: 'Kost & penginapan tropis 3 lantai di kawasan Gelong Baru Utara.' },
  w521466487: { n: 'Ruko Sudut Gelong Baru Barat G', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Ruko sudut 3 lantai beratap limasan di kawasan Gelong Baru Barat.' },
  w521466476: { n: 'Rumah Tinggal Gelong Baru Barat H', h: 10.5, st: 3, t: 'house', own: true, note: 'Hunian keluarga bertingkat beratap limasan kawasan Gelong Baru Barat.' },
  w521466475: { n: 'Rumah Tinggal Gelong Baru Barat I', h: 10.5, st: 3, t: 'house', own: true, note: 'Hunian keluarga bertingkat beratap limasan kawasan Gelong Baru Barat.' },
  w521466474: { n: 'Rumah Tinggal Gelong Baru Barat J', h: 10.5, st: 3, t: 'house', own: true, note: 'Hunian keluarga bertingkat beratap limasan kawasan Gelong Baru Barat.' },
  w156924651: { n: 'Mall Taman Anggrek', h: 28, st: 3, t: 'commercial', own: true, note: 'Mall Taman Anggrek (Jl. S. Parman): podium mal ikonik dengan fasad LED raksasa 354 m (Guinness World Record), huruf timbul 3D TAMAN ANGGREK & IKEA, Skyrink, oasis atap, + 8 menara kondominium.' },
  w368051202: { n: 'Taman Anggrek Condominium · Tower Vanda', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051203: { n: 'Taman Anggrek Condominium · Tower Kirchara', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051204: { n: 'Taman Anggrek Condominium · Tower Miltonia', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051205: { n: 'Taman Anggrek Condominium · Tower Potinara', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051206: { n: 'Taman Anggrek Condominium · Tower Laelia', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051207: { n: 'Taman Anggrek Condominium · Tower Disa', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051210: { n: 'Taman Anggrek Condominium · Tower Anselia', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w368051215: { n: 'Taman Anggrek Condominium · Tower Cattleya', h: 151, mh: 28, st: 3, t: 'apartments', own: true, note: 'Menara Kondominium Mall Taman Anggrek berfasad batu kapur krem-champagne & kaca hunian gelap.' },
  w1098147938: { n: 'Hublife Taman Anggrek', h: 15, st: 3, t: 'commercial', own: true, note: 'Hublife Taman Anggrek (Extension Mall Taman Anggrek): rotunda kaca beratap hijau ber-skylight oculus, skybridge kaca melengkung beratap taman, teras rumput bertingkat, & huruf timbul 3D HUBLIFE.' },
  w521157070: { n: 'Taman Anggrek Residences · Tower Fragrant', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w521157071: { n: 'Taman Anggrek Residences · Tower Azalea', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w521157072: { n: 'Taman Anggrek Residences · Tower Calypso', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w521157073: { n: 'Taman Anggrek Residences · Tower Beech', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w521157074: { n: 'Taman Anggrek Residences · Tower Daffodil', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w785807799: { n: 'Taman Anggrek Residences · Tower Espiritu', h: 140, mh: 14, st: 3, t: 'apartments', own: true, note: 'Menara hunian Taman Anggrek Residences bergaya modern minimalis putih-champagne di atas podium resor Hublife.' },
  w521154254:  { n: 'Taman Anggrek Residences · Courtyard Commercial Pavilion', h: 13.5, st: 3, t: 'commercial', own: true, note: 'Kompleks komersial & galeri berk halaman taman tengah di Jl. Tanjung Duren Timur I.' },
  w500590663:  { n: 'Kompleks Tepian Kali Grogol · Sayap Barat', h: 16.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial & pengembangan tepi barat Kali Grogol seberang Mall Taman Anggrek.' },
  w521160138:  { n: 'Kompleks Tepian Kali Grogol · Sayap Timur', h: 15.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial tepi timur Kali Grogol sejajar Tol Dalam Kota.' },
  w521160139:  { n: 'Paviliun Niaga Tepian Kali Grogol Selatan', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Kompleks layanan & niaga beratap genteng terakota di tepi Kali Grogol.' },
  w521160140:  { n: 'Ruko Komersial Jl. Tanjung Duren Timur 2', h: 12.5, st: 3, t: 'commercial', own: true, note: 'Gedung niaga rendah tepi Jl. Tanjung Duren Timur 2 di depan Taman Anggrek.' },
  w500590681:  { n: 'Kompleks Komersial Tanjung Duren Timur A', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Deretan ruko & showroom komersial selatan Westmark Apartment.' },
  w500590682:  { n: 'Kompleks Komersial Tanjung Duren Timur B', h: 11.0, st: 3, t: 'commercial', own: true, note: 'Deretan ruko & layanan komersial Tanjung Duren Timur.' },
  w500590683:  { n: 'Kompleks Komersial Tanjung Duren Timur C', h: 11.0, st: 3, t: 'commercial', own: true, note: 'Deretan ruko & gudang ritel dekat Gerbang Tol Tomang.' },
  w500590684:  { n: 'Kompleks Komersial Tanjung Duren Timur D', h: 11.0, st: 3, t: 'commercial', own: true, note: 'Deretan ruko & gudang ritel dekat Gerbang Tol Tomang.' },
  w500590685:  { n: 'Kompleks Komersial Tanjung Duren Timur E', h: 11.0, st: 3, t: 'commercial', own: true, note: 'Deretan ruko & showroom dekat Gerbang Tol Tomang.' },
  w1453115266: { n: 'Showroom & Layanan Tomang Barat', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Gedung showroom & servis komersial utara Gerbang Tol Tomang.' },
  w156926469:  { n: 'KPP Pratama Jakarta Grogol Petamburan', h: 16.5, st: 3, t: 'office', own: true, note: 'Kantor Pelayanan Pajak Pratama Jakarta Grogol Petamburan di sisi timur Tol Dalam Kota Tomang.' },
  w521149960: { n: 'Madison Park Apartment', h: 112, st: 3, t: 'apartments', own: true, note: 'Madison Park Apartment Podomoro City (32 lantai): fasad monokrom putih-grafit berjalur inti gelap tengah, 2 kotak sky-garden hijau kantilever 2 lantai, kolam renang podium, & podium ritel perunggu (Magnolia & Mahogany lobby).' },
  w521422984: { n: 'Madison Park West Commercial & Shophouse (Timur)', h: 14, st: 3, t: 'commercial', own: true, note: 'Kompleks Ruko & Podium Komersial Madison Park (Wendy Tour, Rotama Tour, Jl. Tanjung Duren Timur).' },
  w521422985: { n: 'Madison Park West Commercial & Shophouse (Barat)', h: 14, st: 3, t: 'commercial', own: true, note: 'Kompleks Ruko Komersial Barat Madison Park Podomoro City (4 lantai, Jl. Tanjung Duren Timur).' },
  w521136331: { n: 'Ruko Tanjung Duren Square (FamilyMart / Fore / Richeese)', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Deretan ruko 4 lantai Ruko Tanjung Duren Square (Jl. Tanjung Duren Raya): FamilyMart, Chatime, NOBU, Fore Coffee, Bank DKI, Tian La La, Ai-Cha, Bakso Rusuk Samanhudi, Richeese Factory, & ATM BCA/CIMB.' },
  w521422987: { n: 'Garden Shopping Arcade · Blok Barat Daya', h: 14.0, st: 3, t: 'commercial', own: true, note: 'Ruko Garden Shopping Arcade blok barat daya sebelah Madison Park (4 lantai neoklasik Eropa-tropis).' },
  w328302953: { n: 'Garden Shopping Arcade · Blok Timur (BNI 46 / BCA / Indomaret / Domino\'s)', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Garden Shopping Arcade Podomoro City sisi timur: deretan ruko 4 lantai neoklasik berkubah kupola sudut, arkade granit-batu kapur, promenad paving bata merah, & 14 tenant terverifikasi OSM.' },
  w521975218: { n: 'Garden Shopping Arcade · Blok Utara & Gerbang Royal Mediterania', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Garden Shopping Arcade blok utara (Indomaret, Alfamart, Bank Mandiri, Mayapada Clinic) & porte-cochere lengkung kaca + menara kupola kembar Royal Mediterania.' },
  w521136332: { n: 'Royal Mediterania · Podium Komersial Utara (Maybank / Victoria)', h: 11.2, st: 3, t: 'commercial', own: true, note: 'Sayap ruko & podium komersial sisi timur laut Royal Mediterania Garden Residences (Maybank, Bank Victoria).' },
  w521975219: { n: 'Garden Shopping Arcade · Ruko Podomoro (CIMB Niaga / Cititrans / Woori)', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Ruko Garden Shopping Arcade Podomoro City sisi barat (Woori Saudara, Cititrans, CIMB Niaga).' },
  w521975220: { n: 'Garden Shopping Arcade · Blok Barat Tengah (PHD)', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Ruko Garden Shopping Arcade Podomoro City sisi barat tengah (PHD Pizza Hut Delivery).' },
  w521422986: { n: 'Garden Shopping Arcade · Blok Selatan (Zen-O)', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Ruko Garden Shopping Arcade Podomoro City sisi selatan (Zen-O Family Reflexology).' },
  w156926468: { n: 'PT Telkom Indonesia (Witel Jakbar & Telkom Akses)', h: 26, st: 3, t: 'office', own: true, note: 'Gedung Telkom Jakarta Barat / PT Telkom Akses HQ & Plasa Telkom Group (Jl. Letjen S. Parman Kav. 8): menara kaca gelap bersirip aluminium merah, pilar krom kembar, kanopi merah Plasa Telkom, sayap STO putih-merah, & menara pemancar 68 m.' },
  w156926497: { n: 'Graha Sucofindo S. Parman', h: 21, st: 3, t: 'office', own: true, note: 'Gedung Graha Sucofindo (Jl. Letjen S. Parman Kav. 102): fasad putih modern berjendela slot vertikal reses, kanopi lobi, & huruf timbul 3D SUCOFINDO.' },
  w120908548: { n: 'Grand Slipi Tower', h: 145, st: 3, t: 'office', own: true, note: 'Grand Slipi Tower (37 lantai, Jl. Letjen S. Parman, Slipi).' },
  /* 12 Menara 3 Kompleks Apartemen Podomoro City (100% own:true & arsitektur berbeda 1:1 foto satelit Google Maps!) */
  w521136334: { n: 'Royal Mediterania · Tower Lavender (L)', h: 122.5, st: 3, t: 'apartments', own: true, note: 'Royal Mediterania Garden Residences Tower L (Lavender, Podomoro City): menara mewah L-shape batu gading & kaca champagne, atap datar mekanikal bertingkat, & kolam renang laguna tengah.' },
  w521136335: { n: 'Royal Mediterania · Tower Marigold (M)', h: 122.5, st: 3, t: 'apartments', own: true, note: 'Royal Mediterania Garden Residences Tower M (Marigold, Podomoro City): menara mewah batu gading & kaca champagne menghadap kolam renang laguna tengah.' },
  w521136339: { n: 'Mediterania Garden 1 · Tower Azalea (A)', h: 108.5, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 1 Tower A (Azalea, Podomoro City): sayap barat-selatan kuadran klasik Mediterania beratap limasan terakota merah mengelilingi kolam renang resor tengah.' },
  w521136336: { n: 'Mediterania Garden 1 · Tower Bougenville (B)', h: 105, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 1 Tower B (Bougenville, Podomoro City): sayap barat-utara beratap limasan terakota merah.' },
  w521136337: { n: 'Mediterania Garden 1 · Tower Catelya (C)', h: 105, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 1 Tower C (Catelya, Podomoro City): sayap timur-utara beratap limasan terakota merah.' },
  w521136338: { n: 'Mediterania Garden 1 · Tower Dahlia (D)', h: 108.5, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 1 Tower D (Dahlia, Podomoro City): sayap timur-selatan beratap limasan terakota merah.' },
  w463398985: { n: 'Mediterania Garden 2 · Tower Edelweiss (E)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower E (Edelweiss, Podomoro City): menara slab modern beratap metalik lengkung bergaris gelap & pita balkon krem-terakota.' },
  w463398986: { n: 'Mediterania Garden 2 · Tower Flamboyan (F)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower F (Flamboyan, Podomoro City): menara slab modern beratap metalik lengkung bergaris gelap menghadap kolam renang resor tengah.' },
  w463398987: { n: 'Mediterania Garden 2 · Tower Gardena (G)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower G (Gardena, Podomoro City): menara slab modern beratap metalik lengkung bergaris gelap.' },
  w463400997: { n: 'Mediterania Garden 2 · Tower Heliconia (H)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower H (Heliconia, Podomoro City): sayap selatan beratap metalik lengkung bergaris gelap.' },
  w463400996: { n: 'Mediterania Garden 2 · Tower Jasmine (J)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower J (Jasmine, Podomoro City): sayap timur beratap metalik lengkung bergaris gelap menghadap kolam renang resor tengah.' },
  w463400995: { n: 'Mediterania Garden 2 · Tower Kenanga (K)', h: 112, st: 3, t: 'apartments', own: true, note: 'Mediterania Garden Residences 2 Tower K (Kenanga, Podomoro City): sayap timur-utara beratap metalik lengkung bergaris gelap menghadap kolam renang resor tengah.' },
  /* Koridor Jl. Tomang Raya & Jembatan Banjir Kanal Barat (terverifikasi Google Street View Apr 2025 + Google Maps Satellite + OSM) */
  w521437828: { n: 'CTP Line Building (PT Pelayaran Caraka Tirta Perkasa)', h: 16.5, st: 3, t: 'office', own: true, note: 'Gedung CTP Line (Jl. Tomang Raya No. 57): kantor pelayaran 4 lantai berfasad curtain-wall kaca biru-teal 5 bay, pilar ACP perak, mahkota atap berundak + atap limasan metal gelap, kanopi datar kantilever, & pagar biru.' },
  w506372662: { n: 'Panorama Building · Panorama JTB (Head Office)', h: 22.0, st: 3, t: 'office', own: true, note: 'Gedung Panorama / Panorama JTB Head Office (Jl. Tomang Raya No. 63): arsitektur modernis-brutalis 5 lantai beton pracetak abu terang, podium lobi kaca gelap reses 2 lantai ber-4 sirip vertikal tebal, kanopi barrel-vault gelap, portal beton atap, dinding rambat ivy, & signage 3D oranye Panorama.' },
  w506372627: { n: 'Kompleks Kantor & Ruko Panorama Timur', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Blok ruko-kantor komersial 4 lantai di sisi timur Gedung Panorama (Jl. Tomang Raya No. 65).' },
  w506372656: { n: 'OTOPIA Car Wash & Detailing · ATM BRI', h: 5.5, st: 3, t: 'commercial', own: true, note: 'OTOPIA Car Wash & Detailing (Jl. Tomang Raya No. 69): paviliun cuci mobil berkanopi lengkung baja, fascia seng gelombang biru elektrik, lounge kaca gelap, & ATM Bank BRI.' },
  w506372644: { n: 'J Trust Bank · KCP Jakarta Tomang', h: 23.0, st: 3, t: 'bank', own: true, note: 'J Trust Bank KCP Jakarta Tomang (Jl. Tomang Raya No. 69-71): menara bank 6 lantai berpodium granit coklat gelap, kanopi lobi setengah lingkaran perak, pita kaca aqua-teal & spandrel krem, serta mahkota piramida kaca pirus.' },
  w506372641: { n: 'Pos Keamanan & Utilitas J Trust Bank Tomang', h: 3.5, st: 3, t: 'service', own: true, note: 'Bangunan utilitas & pos keamanan 1 lantai di sisi timur J Trust Bank berbatasan dengan halaman parkir komersial Jl. Tomang Raya No. 71.' },
  w156915162: { n: 'Polsubsektor Jati Pulo · Pos Taman Tomang (No. 74)', h: 4.5, st: 3, t: 'police', own: true, note: 'Polri Sektor Palmerah Polsubsektor Jati Pulo / bangunan pos taman dinding oranye terakota 1 lantai di sisi selatan kolong Jembatan Jl. Tomang Raya (74 Jl. Tomang Raya), bebas dek jembatan.' },
  w518301889: { n: 'Rumah Pompa Flyover Tomang (Dinas SDA DKI)', h: 3.6, st: 3, t: 'industrial', own: true, note: 'Rumah Pompa Flyover Tomang Dinas SDA DKI Jakarta di bawah kolong Jembatan Jl. Tomang Raya tepi barat Banjir Kanal Barat: bangunan pompa industri rendah (tinggi maks 3.65 m, bebas >= 0.90 m di bawah soffit jembatan).' },
  w521437829: { n: 'Wisma Lumbini Tomang', h: 15.2, st: 3, t: 'office', own: true, note: 'Wisma Lumbini (Jl. Tomang Raya): gedung perkantoran komersial 4 lantai berfasad batu krem, atap limasan gelap, & kaca perunggu.' },
  w521437836: { n: 'Business Hotel Tomang', h: 27.5, st: 3, t: 'hotel', own: true, note: 'Business Hotel Tomang (8 lantai, Jl. Tomang Raya): menara hotel putih-perak pascarenovasi dengan kanopi drop-off ganda & teras pergola atap.' },
  w497108813: { n: 'Trinity International School (SD & SMP)', h: 19, st: 3, t: 'school', own: true, note: 'Trinity International School / SD & SMP Trinity (Jl. Tomang Raya, 5 lantai): gedung sekolah modern putih terang dengan koridor teduh reses, sun-breaker beton, & menara tangga kaca.' },
  w497108756: { n: 'BCA KCP Tomang Raya', h: 14.0, st: 3, t: 'bank', own: true, note: 'Bank Central Asia KCP Tomang Raya (sebelah Trinity International School): gedung bank 3-4 lantai khas biru-putih BCA dengan portiko ATM & barisan panel surya miring di atap.' },
  w498173885: { n: 'Deret Ruko Komersial Tomang Raya No. 66-68', h: 14.0, st: 3, t: 'commercial', own: true, note: 'Deret ruko 4 lantai komersial di antara BCA KCP Tomang & KDK Indonesia.' },
  w121716547: { n: 'KDK Indonesia / PT Tarakusuma Indah (Cosa)', h: 16.0, st: 3, t: 'commercial', own: true, note: 'Gedung KDK Indonesia / PT Tarakusuma Indah / Cosa Building (Jl. Tomang Raya No. 70): showroom & kantor 4 lantai berfasad beton rapi reses, kanopi drop-off, & utilitas atap.' },
  w498182054: { n: 'SPX Express Tanah Abang 7 Hub · Gudang Logistik', h: 12.5, st: 3, t: 'industrial', own: true, note: 'SPX Express Tanah Abang 7 Hub (sisi selatan Jl. Tomang Raya dekat Banjir Kanal Barat): hub logistik berkanopi bongkar-muat oranye, atap monitor bentang lebar, & sayap kantor kaca.' },
  w121716556: { n: 'Gedung Batik Semar · Kembang Tandjoeng & Vilo Gelato', h: 10.6, st: 3, t: 'commercial', own: true, note: 'Gedung Batik Semar / Kembang Tandjoeng / Vilo Gelato (Jl. Tomang Raya No. 54): bangunan komersial 3 lantai beratap limasan Jawa dua tingkat & pagar besi tempa berlampu bola.' },
  w121716541: { n: 'Gedung Darmawan Tomang', h: 12.6, st: 3, t: 'office', own: true, note: 'Gedung Darmawan / PT Arianto Darmawan (Jl. Tomang Raya): perkantoran 3 lantai berfasad beton grid krem-tan & skylight atrium.' },
  w497108693: { n: 'BRI KCP Tomang Raya', h: 11, st: 3, t: 'bank', note: 'Bank Rakyat Indonesia (BRI) KCP Tomang Raya: gedung perbankan korporat biru-putih.' },
  w521437857: { n: 'SPBU bp Ultimate & Toko Kopi TUKU Tomang', h: 6.5, st: 3, t: 'fuel', note: 'SPBU bp Ultimate & Toko Kopi TUKU (Jl. Tomang Raya): kanopi modern hijau-kuning khas bp + gerai kopi.' },
  w492512050: { n: 'Stasiun Pompa Cideng (Banjir Kanal Barat)', h: 11, st: 3, t: 'industrial', own: true, note: 'Stasiun Pompa Cideng Dinas SDA DKI Jakarta (Jl. Bakti, tepi timur Banjir Kanal Barat, 4.587 m²): rumah pompa pengendali banjir besar dengan bak intake pintu air, rumah genset industri biru-putih, & gantry crane.' },
  w492512049: { n: 'STMIK Indonesia Cideng', h: 19, st: 3, t: 'college', note: 'Kampus STMIK Indonesia (Jl. Cideng / Tomang, 5 lantai).' },
  w493561770: { n: 'Badan Penghubung Sulawesi Tengah', h: 13, st: 3, t: 'government_office', note: 'Kantor Badan Penghubung Provinsi Sulawesi Tengah (Cideng / Tomang).' },
  /* Tomang - Grogol - Slipi: Kampus, Mal, RS, SPBU, & Minimarket */
  w518483250: { n: 'Universitas Trisakti · Gedung M (Dr. Sjarif Thajeb)', h: 46, st: 3, t: 'university', own: true, note: 'Gedung Rektorat Dr. Sjarif Thajeb (Gedung M, 12 lantai + Museum Tragedi 12 Mei 1998, Kampus A Universitas Trisakti, Jl. Kyai Tapa No. 1): podium kantilever berplafon waffle-coffered 3D, tangga granit, pita keramik putih melebar, & huruf timbul 3D.' },
  w518483260: { n: 'Universitas Trisakti · Gedung C (Elang Mulia Lesmana / FTSP)', h: 36, st: 3, t: 'university', own: true, note: 'Gedung C FTSP / FALTL (9 lantai, Kampus A Trisakti): fasad galeri brise-soleil putih dengan rangka seismik X-brace eksterior, trim mint-teal, & menara inti beton abu gelap.' },
  w518483259: { n: 'Universitas Trisakti · GEMA (Gelanggang Mahasiswa / Gedung T)', h: 17, st: 3, t: 'university', own: true, note: 'Gelanggang Mahasiswa (GEMA) Kampus A Universitas Trisakti: aula kegiatan mahasiswa & olahraga bentang lebar beratap limasan metal putih-sage dengan fascia biru.' },
  w518483249: { n: 'Universitas Trisakti · Gedung S (Hendriawan Sie / FEB)', h: 32, st: 3, t: 'university', own: true, note: 'Gedung S Fakultas Ekonomi dan Bisnis (8 lantai, Kampus A Trisakti): fasad abu-slate berspandrel terang, parapet mansard metal biru kobalt, & menara tengah berlogo Trisula.' },
  w518483246: { n: 'Universitas Trisakti · Masjid Asy-Syuhada (Gedung U)', h: 14, st: 3, t: 'mosque', own: true, note: 'Masjid Asy-Syuhada Kampus A Universitas Trisakti: balai kubus putih modernis 2 lantai bertangga lebar dengan kisi vertikal tinggi, atap limasan piramida perunggu gelap, & menara beton ramping.' },
  w518483255: { n: 'Universitas Trisakti · Gedung F & G (Hery Hartanto / FTI)', h: 30, st: 3, t: 'university', own: true, note: 'Gedung F & G (Hery Hartanto, 8 lantai, FTI & FTSP Kampus A Trisakti): sayap U berdinding geser putih, galeri kelas reses gelap, & pergola rangka baja atap.' },
  w518483254: { n: 'Universitas Trisakti · Gedung H, I, K (FH / FEB / FALTL)', h: 32, st: 3, t: 'university', own: true, note: 'Kompleks terpadu Gedung H (FH 9 lt), Gedung I (FEB 5 lt berteras), & Gedung K (FALTL 9 lt ber-rooftop garden) sepanjang 167 m di sisi selatan Kampus A Trisakti.' },
  w518483262: { n: 'Universitas Trisakti · Gedung D (FTKE / FSRD)', h: 30, st: 3, t: 'university', own: true, note: 'Gedung D Fakultas Teknologi Kebumian & Energi / FSRD (8 lantai, sisi timur Kampus A Trisakti): fasad sirip beton vertikal precast abu-putih & core tangga kaca.' },
  w518483261: { n: 'Universitas Trisakti · Gedung E (FTI)', h: 24, st: 3, t: 'university', own: true, note: 'Gedung E Fakultas Teknologi Industri (6 lantai, Kampus A Trisakti): koridor laboratorium ber-sun-breaker beton horizontal & halaman servis timur.' },
  w518483251: { n: 'Universitas Trisakti · Gedung N (Sayap Kuliah FEB)', h: 13.5, st: 3, t: 'university', own: true, note: 'Gedung N (3 lantai, Kampus A Trisakti): blok ruang kuliah putih-krem beratap pelana metal abu terang dengan selasar teduh.' },
  w518483252: { n: 'Universitas Trisakti · Gedung O (Sayap Kuliah FEB)', h: 13.5, st: 3, t: 'university', own: true, note: 'Gedung O (3 lantai, Kampus A Trisakti): blok ruang kuliah putih-krem beratap pelana metal abu terang dengan selasar teduh.' },
  w518483253: { n: 'Universitas Trisakti · Gedung P (Sayap Kuliah FEB)', h: 13.5, st: 3, t: 'university', own: true, note: 'Gedung P (3 lantai, Kampus A Trisakti): blok ruang kuliah putih-krem beratap pelana metal abu terang menghadap lapangan olahraga.' },
  w518483257: { n: 'Universitas Trisakti · Gedung A2', h: 12.5, st: 3, t: 'university', own: true, note: 'Gedung A2 (3 lantai, Kampus A Trisakti): paviliun perkuliahan putih-krem beratap pelana terakota & selasar kanopi.' },
  w518483258: { n: 'Universitas Trisakti · Gedung A1', h: 12.5, st: 3, t: 'university', own: true, note: 'Gedung A1 (3 lantai, Kampus A Trisakti): paviliun perkuliahan putih-krem beratap pelana terakota & selasar kanopi.' },
  w519523107: { n: 'Universitas Trisakti · Gedung R (Sekretariat & Kuliah)', h: 13.5, st: 3, t: 'university', own: true, note: 'Gedung R (3 lantai, sisi utara Kampus A Trisakti): gedung perkuliahan berkolonade yang menyambut koridor Gerbang Utama Jl. Kyai Tapa.' },
  w519523108: { n: 'Universitas Trisakti · Gedung L (Sayap Barat Daya)', h: 16, st: 3, t: 'university', own: true, note: 'Gedung L (4 lantai, sayap barat daya Kampus A Trisakti): blok studio & kuliah putih-biru menghadap boulevard perbatasan UNTAR & New Gate S. Parman.' },
  w518483244: { n: 'Universitas Trisakti · Paviliun J (Kantin & UKM)', h: 6.5, st: 3, t: 'university', own: true, note: 'Paviliun J Kampus A Trisakti: bangunan kantin mahasiswa & ruang kegiatan beratap limasan terakota.' },
  w518483245: { n: 'Universitas Trisakti · Paviliun X (Koperasi & UKM)', h: 6.5, st: 3, t: 'university', own: true, note: 'Paviliun X Kampus A Trisakti: ruang koperasi mahasiswa & sekretariat UKM beratap limasan.' },
  w518483247: { n: 'Universitas Trisakti · Paviliun W (Kantin Tengah)', h: 6.5, st: 3, t: 'university', own: true, note: 'Paviliun W Kampus A Trisakti: sentra kantin & selasar teduh di jantung kampus.' },
  w156926457: { n: 'Aston Kartika Grogol Hotel & Conference Center (Kartika Towers)', h: 82, st: 3, t: 'hotel', own: true, note: 'Aston Kartika Grogol Hotel & Conference Center / Kartika Towers (Jl. Kyai Tapa No. 101): menara 25 lantai berbingkai portal lengkung abu-arang & mullion kaca zigzag LED, podium 3 lantai melengkung (Grand Ballroom, Idachi Fitness Lt. 2, Kolam Renang & Rooftop Garden Lt. 3), serta huruf 3D ASTON KARTIKA & KARTIKA Towers.' },
  w162934216: { n: "Masjid Al-Mu'minn Tanjung Gedong", h: 11, st: 3, t: 'mosque', own: true, note: "Masjid Al-Mu'minn (Jl. Tanjung Gedong 1, timur Aston Kartika): masjid lingkungan 2 lantai berkubah hijau-emas, serambi kolom, & menara kecil." },
  w518483263: { n: 'Trisakti School of Management (TSM)', h: 36, st: 3, t: 'university', own: true, note: 'Trisakti School of Management (Jl. Kyai Tapa No. 20, Grogol): gedung kampus modern 10 lantai dengan brise-soleil beton miring & sirip menara trapesium berlogo Trisakti.' },
  w518483265: { n: 'Universitas Trisakti Kampus B · Fakultas Kedokteran & FKG', h: 28, st: 3, t: 'university', own: true, note: 'Kampus B Universitas Trisakti — Fakultas Kedokteran & Kedokteran Gigi (Gedung Ki Hajar Dewantara, Jl. Kyai Tapa No. 260): menara akademik 8 lantai + gerbang tangga marmer putih & dinding lengkung perunggu berlogo emas.' },
  w121716529: { n: 'ITC Roxy Mas', h: 54, st: 3, t: 'commercial', own: true, note: 'ITC Roxy Mas (Sinar Mas Land, Jl. K.H. Hasyim Ashari No. 125): pusat ponsel & elektronik legendaris Jakarta dengan menara apartemen L-wing 14 lantai kuning-krem & biru-periwinkle, twin rotunda sudut kaca biru bermahkota cincin merah-perak, kanopi lengkung barrel-vault baja-kaca berhuruf timbul 3D ITC ROXY MAS, kolam laguna + 2 gazebo, lapangan tenis atap, 3 menara pendingin silinder, & menara BTS.' },
  w494066797: { n: 'Roxy Square', h: 26, st: 3, t: 'commercial', own: true, note: 'Roxy Square (Jl. Kyai Tapa No. 1, Grogol): pusat perbelanjaan modern berfasad lengkung ACP krem, drum kaca biru sudut barat bermahkota pergola baja melingkar, atrium spider-glass tengah berkanopi lengkung & huruf timbul 3D merah ROXY SQUARE, menara sirip abu bertingkat, & teras lengkung atas.' },
  w122159980: { n: 'RSAB Harapan Kita · Gedung Utama & IGD', h: 22, st: 3, t: 'hospital', own: true, note: 'Rumah Sakit Anak dan Bunda Harapan Kita (Jl. Letjen S. Parman Kav. 87, Slipi — Street View Jan 2026): fasad batu krem berjendela vertikal berpasangan, atap gelombang ganda lengkung kaca hijau-toska Kemenkes RSAB Harapan Kita, & plaza parkir depan.' },
  w496038145: { n: 'RSJPD Harapan Kita · Pusat Jantung Nasional', h: 28, st: 3, t: 'hospital', own: true, note: 'Pusat Jantung Nasional Harapan Kita (RSJPD, Jl. Letjen S. Parman Kav. 87, Slipi — Street View Apr 2025): kompleks medis modern putih-toska dengan logo jantung merah Kemenkes, IGD kardiovaskular, & taman terapi atap.' },
  w496038045: { n: 'RSAB Harapan Kita · Gedung Administrasi & Pendidikan', h: 16, st: 3, t: 'hospital', own: true, note: 'Gedung Administrasi & Pendidikan RSAB Harapan Kita beratap limasan terakota.' },
  w496038037: { n: 'RSAB Harapan Kita · Sayap Rawat Inap Timur', h: 14, st: 3, t: 'hospital', own: true, note: 'Sayap rawat inap & rehabilitasi medik RSAB Harapan Kita beratap limasan terakota-coklat.' },
  w496038028: { n: 'RSAB Harapan Kita · Paviliun Perawatan A', h: 14, st: 3, t: 'hospital', own: true, note: 'Paviliun perawatan barat-timur RSAB Harapan Kita beratap limasan terakota.' },
  w496038029: { n: 'RSAB Harapan Kita · Paviliun Perawatan B', h: 14, st: 3, t: 'hospital', own: true, note: 'Paviliun perawatan tengah RSAB Harapan Kita beratap limasan terakota.' },
  w496038036: { n: 'RSAB Harapan Kita · Sayap Utara & Rumah Duka', h: 14, st: 3, t: 'hospital', own: true, note: 'Sayap utara & Rumah Duka Harapan Kita beratap limasan terakota.' },
  w496038103: { n: 'RSJPD Harapan Kita · Poliklinik Eksekutif Paviliun Sukaman', h: 18, st: 3, t: 'hospital', own: true, note: 'Poliklinik Eksekutif Paviliun Sukaman (RSJPD Harapan Kita, satelit 2026): gedung putih bermahkota 4 piramida kaca skylight geometris wafel & pelataran kafe MAXX Coffee.' },
  w496038108: { n: 'RSJPD Harapan Kita · Gedung Rawat Inap & Bedah', h: 28, st: 3, t: 'hospital', own: true, note: 'Gedung perawatan intensif & bedah jantung RSJPD Harapan Kita berfasad putih-toska.' },
  w496038099: { n: 'RSJPD Harapan Kita · Gedung Divisi Litbang', h: 24, st: 3, t: 'hospital', own: true, note: 'Gedung Divisi Penelitian & Pengembangan RSJPD Harapan Kita berfasad putih-toska.' },
  w495395319: { n: "Masjid Jami' Baitussalam · RS Kanker Dharmais", h: 12, st: 3, t: 'mosque', own: true, note: "Masjid Jami' Baitussalam di kompleks RS Kanker Dharmais (Jl. Kota Bambu Selatan): atap tajug limasan terakota bertingkat & menara kerucut putih ramping." },
  w495395058: { n: 'Rumah Duka Heaven · Kompleks Dharmais', h: 10, st: 3, t: 'public', own: true, note: 'Rumah Duka Heaven (eks Dharmais) di sisi selatan RS Kanker Dharmais: balai krem-putih berkolom klasik & taman cemara rapi.' },
  w122159891: { n: 'Panin Life Center · Slipi', h: 34, st: 3, t: 'office', own: true, note: 'Panin Life Center (Jl. Letjen S. Parman Kav. 91, Slipi — Street View Jan 2026): gedung perkantoran 8 lantai berbingkai grid batu perak-abu membungkus tirai kaca biru-toska.' },
  w494099379: { n: 'Bank BRI · Kantor Cabang Jakarta S. Parman', h: 11, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Bank BRI S. Parman (satelit 2026): gedung perbankan putih-biru BRI ber-3 baris panel surya atap, totem BRI, & pelataran parkir nasabah.' },
  w494099242: { n: 'Kimia Farma Apotek & Klinik S. Parman', h: 7.5, st: 3, t: 'commercial', own: true, note: 'Outlet komersial Kimia Farma Apotek & Klinik di tepi barat Jl. Letjen S. Parman berfasad kaca putih-biru-oranye & kanopi parkir.' },
  w120911812: { n: 'Komplek Bank Indonesia Kav. 15–16 Slipi', h: 11.5, st: 3, t: 'residential', own: true, note: 'Komplek Bank Indonesia Kav. 15–16 di barat Jl. Letjen S. Parman: deret hunian/dinas beratap limasan terakota panjang dengan selasar & taman depan.' },
  w120911811: { n: 'Plaza Slipi Jaya', h: 22, st: 3, t: 'commercial', own: true, note: 'Plaza Slipi Jaya (Jl. Letjen S. Parman Kav. 17–18, Slipi): pusat perbelanjaan 5 lantai berfasad panel perak-biru & papan nama PLAZA SLIPI JAYA.' },
  w121240655: { n: 'Wisma 77 Tower 1 Slipi', h: 68, st: 3, t: 'office', own: true, note: 'Wisma 77 Tower 1 (17 lantai, Jl. Letjen S. Parman Kav. 77, Slipi): sirip spandrel perak-putih horizontal bergantian dengan pita kaca biru-hijau gelap & kanopi kaca rangka ruang segitiga.' },
  w121243102: { n: 'Wisma Slipi', h: 58, st: 3, t: 'office', own: true, note: 'Wisma Slipi (15 lantai, Jl. Letjen S. Parman Kav. 12, Slipi — satelit 2026): menara granit krem-hangat berpita kaca gelap, helipad H di atap, & teras Smartfolks Coffee.' },
  w762105880: { n: 'SPBU Pertamina 31.114.04 Tomang', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Pertamina COCO Jl. Tomang Raya No. 42: kanopi terbuka merah-putih berkolom baja, pulau dispenser BBM, & totem harga.' },
  w757042422: { n: 'SPBU Pertamina S. Parman', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Pertamina Jl. Letjen S. Parman, Slipi: kanopi terbuka merah-putih berkolom baja & pulau dispenser BBM.' },
  w762013752: { n: 'SPBU Pertamina Kemanggisan', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Pertamina Kemanggisan: kanopi terbuka merah-putih berkolom baja & pulau dispenser BBM.' },
  w1319706058: { n: 'SPBU Shell Kyai Tapa', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Shell Jl. Kyai Tapa, Grogol: kanopi terbuka kuning-merah khas Shell berkolom baja & pulau dispenser.' },
  w1319706064: { n: 'SPBU Shell S. Parman', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Shell Jl. Letjen S. Parman, Slipi: kanopi terbuka kuning-merah khas Shell berkolom baja & pulau dispenser.' },
  w1319706062: { n: 'SPBU Shell Kemanggisan', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU Shell Kemanggisan: kanopi terbuka kuning-merah khas Shell berkolom baja & pulau dispenser.' },
  w1317971455: { n: 'SPBU VIVO Cideng', h: 6, st: 3, t: 'fuel', own: true, note: 'SPBU VIVO Jl. Cideng Timur: kanopi terbuka biru-putih khas VIVO berkolom baja & pulau dispenser.' },
  /* Gerbang Tol Tomang (PT Jasa Marga, Simpang Susun Tomang): tapak OSM way/500593024 (building=roof, layer=1) + way/500590679 (kantor kontrol lantai 2 melayang, min_level=1, layer=1) */
  w500593024: { n: 'Gerbang Tol Tomang (PT Jasa Marga)', h: 9.8, st: 3, t: 'roof', own: true, note: 'Gerbang Tol Tomang (PT Jasa Marga, Ruas Tol Dalam Kota / Simpang Susun Tomang): kanopi bentang lebar bentuk-L melayang berfasi kuning-biru Jasa Marga, 5 gardu GTO otomatis berpulau beton chevron & palang pintu, apron beton rigid, lampu LED bawah kanopi, & papan nama GERBANG TOL TOMANG.' },
  w500590679: { n: 'Gerbang Tol Tomang · Kantor Operasional & Ruang Kontrol', h: 11.4, mh: 6.2, st: 3, t: 'office', own: true, note: 'Kantor Operasional & Ruang Kontrol Gerbang Tol Tomang (PT Jasa Marga): bangunan kontrol lantai 2 melayang di atas kanopi gerbang tol (OSM building:min_level=1, layer=1) berjendela pita panoramik, kisi peneduh aluminium, panel surya, & menara komunikasi tol.' },
  /* Koridor Jl. Kesehatan – Suryopranoto – Cideng – Simpang Susun Tomang (Gedung Perkantoran, Instansi DKI, & Menara Ikonik) */
  w494063850: { n: 'Masjid Asy Syifa · Dinas Kesehatan DKI', h: 14, st: 3, t: 'mosque', own: true, note: 'Masjid kompleks Dinas Kesehatan DKI: lengkung runcing berkisi hijau, lis atap hijau, kubah, & menara sudut.' },
  w494063985: { n: 'Dinas Kesehatan Provinsi DKI Jakarta · AGD Dinkes', h: 31, st: 3, t: 'government_office', own: true, note: 'Kantor Dinas Kesehatan & AGD Provinsi DKI Jakarta (Jl. Kesehatan No. 10): menara tengah batu putih berlambang DKI, pita jendela kaca hijau, kanopi drop-off, & gedung Pusat Krisis putih-hijau berhelipad.' },
  w122159970: { n: 'Wisma Barito Pacific · Tower A', h: 86, st: 3, t: 'office', note: 'Wisma Barito Pacific Tower A (Jl. Letjen S. Parman Kav. 62–63, Simpang Tomang): menara perkantoran modern.' },
  w122160058: { n: 'Hotel Twin Plaza Tomang', h: 88, st: 3, t: 'hotel', own: true, note: 'Hotel Twin Plaza (Jl. Letjen S. Parman Kav. 93–94, Simpang Susun Tomang): hotel klasik era 90-an 22 lantai berfasad batu krem-hangat, menara kembar & kornis klasik.' },
  w156924639: { n: 'Westmark Apartment Tomang', h: 105, st: 3, t: 'apartments', own: true, note: 'Westmark Apartment (30 lantai, tepat di samping Mall Taman Anggrek): menara bertingkat putih-abu modern dengan pita kaca fasilitas lantai tengah & pergola baja terbuka di atap.' },
  w1331293709: { n: 'Jakarta International Tower', h: 84, st: 3, t: 'office', own: true, note: 'Jakarta International Tower (21 lantai, Jl. Letjen S. Parman, Simpang Tomang): menara kaca reflektif biru-baja & spandrel aluminium perak.' },
  w492512037: { n: 'Dinas Cipta Karya, Tata Ruang & Pertanahan (DCKTRP) DKI Jakarta', h: 62, st: 3, t: 'government_office', own: true, note: 'Gedung Dinas Teknis Jatibaru / DCKTRP Provinsi DKI Jakarta (16 lantai, Jl. Taman Jatibaru No. 1): menara instansi Pemprov DKI putih-abu berkisi horizontal & inti kaca biru.' },
  w492512057: { n: 'Dinas Perumahan Rakyat & Kawasan Permukiman DKI Jakarta', h: 34, st: 3, t: 'government_office', own: true, note: 'Gedung Dinas Perumahan Rakyat Provinsi DKI Jakarta (9 lantai, Jl. Taman Jatibaru).' },
  /* Millennium Hotel Sirih (w497105904) owned canonically by kebon-sirih-hotels.js */
  w497108859: { n: 'CIMB Niaga Tomang Raya', h: 28.0, st: 3, t: 'bank', own: true, note: 'Gedung Bank CIMB Niaga (8 lantai, Jl. Tomang Raya): menara ACP perak & kaca biru melengkung, kanopi merah marun, teras pergola atap, & halte Betawi kuning-hitam.' },
  w121716578: { n: 'Gedung Mandala Tomang', h: 38, st: 3, t: 'office', own: true, note: 'Gedung Mandala (10 lantai, Jl. Tomang Raya): menara perkantoran granit krem & kaca reflektif ikonik koridor Tomang.' },
  w121716544: { n: 'Gedung Komersial & Kuliner Tomang Raya 5A', h: 12, st: 3, t: 'commercial', own: true, note: 'Bangunan niaga beratap perisai coklat-gelap di sisi barat kompleks JNE Tomang Raya (PT Halim Sakti aktual berada di No. 4 sisi selatan).' },
  /* Kawasan Koridor Timur Jl. Letjen S. Parman, Tomang Utara & Jl. Tomang Raya (Foto 2 — Kurasi Arsitektural Lengkap) */
  w156926489: { n: 'Kejaksaan Negeri Jakarta Barat', h: 14, st: 3, t: 'government_office', own: true, note: 'Kantor Kejaksaan Negeri Jakarta Barat di koridor Jl. Letjen S. Parman, Tomang.' },
  w156926487: { n: 'Cluster Oase · Graha S. Parman', h: 21, st: 3, t: 'commercial', own: true, note: 'Kompleks perkantoran & hunian komersial Cluster Oase di sisi timur Jl. S. Parman.' },
  w156926494: { n: 'Gedung Perkantoran & Showroom S. Parman', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung komersial & showroom modern sisi timur Jl. Letjen S. Parman seberang Central Park.' },
  w521466489: { n: 'Graha Komersial Tomang S. Parman', h: 22, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran & komersial sisi timur Jl. Letjen S. Parman, Tomang.' },
  w521422055: { n: 'Total Building (PT Total Bangun Persada Tbk)', h: 44, st: 3, t: 'office', own: true, note: 'Total Building (12 lantai, Jl. Letjen S. Parman Kav. 106A, Tomang): menara kaca-aluminium modern kantor pusat Total Bangun Persada.' },
  w521422054: { n: 'Total Building Annex · S. Parman 106B', h: 22, st: 3, t: 'commercial', own: true, note: 'Sayap perkantoran & ritel modern di samping Total Building, Jl. S. Parman.' },
  w121716539: { n: 'Gedung Mayora · PT Mayora Indah Tbk Head Office', h: 32, st: 3, t: 'office', own: true, note: 'Gedung Kantor Pusat PT Mayora Indah Tbk & Bank Mayora (9 lantai, Jl. Tomang Raya No. 21–23, Jakarta Barat): pita horizontal ACP perak-antrasit & kaca biru langit.' },
  w156926485: { n: 'Kantor Pusat JNE Express (Tomang 11)', h: 26.5, st: 3, t: 'office', own: true, note: 'Gedung Kantor Pusat PT Tiki Jalur Nugraha Ekakurir / JNE Express (7 lantai, Jl. Tomang Raya No. 11): sirip fasad origami ACP perak, monumen Gunungan Wayang perak, & papan atap resmi JNE.' },
  w498169279: { n: 'Cermati.com Head Office', h: 16, st: 3, t: 'office', own: true, note: 'Kantor pusat fintech Cermati.com (Jl. Tomang Raya No. 38, Jatipulo, Palmerah).' },
  w156915063: { n: 'JAGAT Office Building (JOB)', h: 36, st: 3, t: 'office', own: true, note: 'JAGAT Office Building / JOB (10 lantai, Jl. Tomang Raya No. 28, rancangan Sindhu Hadiprana & Studio Sa_e): komposisi asimetris bertingkat kaca biru & kisi sirip vertikal beton dengan huruf tanah 3D JAGAT.' },
  w156915071: { n: 'Wisma Lampung (Badan Perwakilan Prov. Lampung)', h: 24.5, st: 3, t: 'government_office', own: true, note: 'Gedung Wisma Lampung di Jl. Tomang Raya, Jakarta Barat.' },
  w121716559: { n: 'Kredivo Operations Office (Gedung FinAccel)', h: 12.2, st: 3, t: 'office', own: true, note: 'Kantor operasional Kredivo / Gedung FinAccel (3 lantai, Jl. Tomang Raya No. 1): sudut terpancung ACP abu-perak, grafis kaca low-poly biru-oranye, & atap limasan metal.' },
  w518301830: { n: 'KPP Pratama Jakarta Grogol Petamburan', h: 15, st: 3, t: 'government_office', own: true, note: 'Kantor Pelayanan Pajak Pratama Grogol Petamburan (Direktorat Jenderal Pajak Kemenkeu RI).' },
  w156915176: { n: 'KPP Pratama Jakarta Palmerah', h: 15, st: 3, t: 'government_office', own: true, note: 'Kantor Pelayanan Pajak Pratama Jakarta Palmerah (Jl. Letjen S. Parman No. 99).' },
  w521178709: { n: 'Wisma 101 (PT Pupuk Indonesia Logistik) & Lapangan Tenis Tomang', h: 11.4, st: 3, t: 'office', own: true, note: 'Kompleks Wisma 101 / PT Pupuk Indonesia Logistik (sayap barat 3 lantai) & Lapangan Tenis outdoor hijau-ungu berpagar kawat hijau (sayap timur) di Simpang Tomang.' },
  w518301900: { n: 'Sekretariat RW 01 Tomang', h: 3.8, st: 3, t: 'civic', own: true, note: 'Balai & Sekretariat RW 01 Kelurahan Tomang beratap limasan terakota tepat di belakang Lapangan Tenis Tomang.' },
  /* Jl. Tomang Raya Zones B & C — Google Maps Verified Mid-Corridor Bespoke Architecture (`tomang-mid-corridor.js`) */
  w1572369586: { n: 'Griya Sinta Building', h: 23.0, st: 3, t: 'office', own: true, note: 'Griya Sinta Building (6 lantai, Jl. Tomang Raya): perkantoran beton precast krem-beige berpanel surya atap.' },
  w156926490:  { n: 'Indomaret Fresh Tomang 41', h: 11.2, st: 3, t: 'commercial', own: true, note: 'Gedung niaga & gerai Indomaret Fresh Jl. Tomang Raya No. 41.' },
  w521437861:  { n: 'Gedung Perkantoran Tomang 43', h: 19.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran 5 lantai Jl. Tomang Raya No. 43 berpanel surya atap.' },
  w521437854:  { n: 'Malaysia Airlines / PT Salvus · Prima Wijaya Tour', h: 15.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran kaca tirai biru-toska berkolom bilah arang gelap & skylight atrium (Jl. Tomang Raya).' },
  w521437849:  { n: 'Klinik Medika Prime Tomang', h: 13.8, st: 3, t: 'clinic', own: true, note: 'Klinik Medika Prime Jl. Tomang Raya berfasad batu hangat, pita biru medis, & taman atap.' },
  w521437843:  { n: 'Gedung Niaga & Kantor Tomang Tengah', h: 14.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran 4 lantai berfasad krem reses di sisi barat Bank Danamon Tomang.' },
  w521437842:  { n: 'Bank Danamon KCP Tomang Raya', h: 15.2, st: 3, t: 'bank', own: true, note: 'Bank Danamon KCP Tomang Raya: fasad ACP putih bersih beraksen pita oranye-amber Danamon & taman atap.' },
  w521437835:  { n: 'Radeva Law Office / Gerai TIKI Tomang', h: 17.8, st: 3, t: 'office', own: true, note: 'Radeva Law Office & Gerai TIKI (5 lantai, Jl. Tomang Raya): fasad arang gelap & kaca reflektif beraksen bilah oranye menyala.' },
  w498169320:  { n: 'HokBen & Gedung Sudut Halte Tomang Raya', h: 9.8, st: 3, t: 'commercial', own: true, note: 'Gedung kuliner sudut Jl. Tomang Raya di sisi selatan Halte TransJakarta Tomang Raya (bebas garis jalan).' },
  w498169285:  { n: 'Ruko Komersial Sudut Halte Tomang Timur', h: 9.2, st: 3, t: 'commercial', own: true, note: 'Ruko komersial 3 lantai beratap limasan tertutup di seberang Halte Tomang Raya (rapi sejajar trotoar).' },
  w498169340:  { n: 'Gedung Komersial Belakang Halte Tomang', h: 12.6, st: 3, t: 'commercial', own: true, note: 'Gedung komersial 3-4 lantai beratap limasan terakota di blok belakang Halte Tomang Raya.' },
  w498169303:  { n: 'Ruko Kantor Kemuning – Tomang', h: 10.2, st: 3, t: 'commercial', own: true, note: 'Gedung komersial 3 lantai berfasad krem-biru di sudut timur blok Halte Tomang Raya.' },
  w498169350:  { n: 'Halaman Parkir & Servis Blok Halte Tomang A', h: 0.4, st: 3, t: 'service', own: true, note: 'Area parkir & halaman servis belakang blok komersial Halte Tomang Raya (bersih tanpa bangunan liar).' },
  w498169348:  { n: 'Halaman Parkir & Servis Blok Halte Tomang B', h: 0.4, st: 3, t: 'service', own: true, note: 'Area taman & halaman servis rapi belakang blok Halte Tomang Raya.' },
  w498169349:  { n: 'Halaman Parkir & Servis Blok Halte Tomang C', h: 0.4, st: 3, t: 'service', own: true, note: 'Area halaman parkir & utilitas belakang blok Halte Tomang Raya.' },
  w498169351:  { n: 'Halaman Parkir & Servis Blok Halte Tomang D', h: 0.4, st: 3, t: 'service', own: true, note: 'Area akses servis & taman rapi belakang blok Halte Tomang Raya.' },
  w498169353:  { n: 'Halaman Parkir & Servis Blok Halte Tomang E', h: 0.4, st: 3, t: 'service', own: true, note: 'Area halaman hijau & akses belakang blok Halte Tomang Raya.' },
  w498213817:  { n: 'FTL Gym Tomang Raya', h: 12.2, st: 3, t: 'commercial', own: true, note: 'FTL Gym Jl. Tomang Raya: gedung kebugaran modern berfasad arang gelap, aksen hijau, & panel surya atap.' },
  w498213896:  { n: 'Bebek Kaleyo & Kuliner Tomang', h: 8.6, st: 3, t: 'commercial', own: true, note: 'Restoran Bebek Kaleyo & kuliner Jl. Tomang Raya beratap limasan coklat gelap.' },
  w498171287:  { n: 'Mie Gacoan Tomang Raya', h: 9.4, st: 3, t: 'commercial', own: true, note: 'Gerai Mie Gacoan Jl. Tomang Raya beratap limasan slate gelap & halaman parkir aspal.' },
  w498172537:  { n: 'Gedung Rabana Group Tomang', h: 14.2, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Rabana Group (4 lantai, Jl. Tomang Raya) berskylight atrium atap.' },
  w498171299:  { n: 'Gedung Komersial Tomang Raya 50', h: 13.5, st: 3, t: 'commercial', own: true, note: 'Gedung niaga 4 lantai sisi selatan Jl. Tomang Raya di antara Darmawan & Batik Semar.' },
  w498171300:  { n: 'Ruko Niaga Tomang Raya 52', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Ruko komersial 3 lantai bertaman atap di sisi selatan Jl. Tomang Raya.' },
  w498172406:  { n: 'Ruko Sudut Tomang Raya 56', h: 10.8, st: 3, t: 'commercial', own: true, note: 'Gedung ruko sudut sisi timur Batik Semar yang dirapikan sejajar garis trotoar Jl. Tomang Raya.' },
  w498172407:  { n: 'Gedung Komersial Tomang Raya 58', h: 11.4, st: 3, t: 'commercial', own: true, note: 'Gedung komersial 3 lantai berpanel surya atap menjelang koridor Trinity / Jembatan Tomang.' },
  w521178707: { n: 'PermataBank KCP Tomang Raya', h: 14, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Pembantu PermataBank (Jl. Tomang Raya No. 5 B–C).' },
  w521178708: { n: 'PermataBank Annex · Tomang Utara', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Sayap belakang gedung komersial Jl. Tomang Raya No. 5.' },
  w521178706: { n: 'XO Suki & Gedung Kuliner Tomang Raya 7', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Restoran XO & bangunan komersial beratap perisai Jl. Tomang Raya No. 7.' },
  w521178705: { n: 'JNE Express Operational & Sorting Hub (Tomang 9)', h: 11.5, st: 3, t: 'office', own: true, note: 'Hub operasional, sortir paket, & armada blind-van JNE Express Jl. Tomang Raya No. 9.' },
  w521178704: { n: 'JNE Learning Center (Tomang Raya 9B)', h: 15.5, st: 3, t: 'office', own: true, note: 'Gedung JNE Learning Center berportal trapesium ACP abu-gelap & kaca biru tepat di sisi barat Kantor Pusat JNE Tomang 11.' },
  w521162584: { n: 'Optik Melawai · Tomang Raya No. 15', h: 15.5, st: 3, t: 'commercial', own: true, note: 'Gerai flagship Optik Melawai Kacamata & Softlens (Jl. Tomang Raya No. 15).' },
  w521162583: { n: 'PT Karindo Alkestron (Tomang 17)', h: 15, st: 3, t: 'office', own: true, note: 'Kantor pusat PT Karindo Alkestron Jl. Tomang Raya No. 17.' },
  w156926484: { n: 'Gedung Komersial & Logistik Tomang 19', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Bangunan komersial modern putih berjendela pita horizontal tepat di sisi barat Gedung Mayora (Jl. Tomang Raya No. 19).' },
  w521162571: { n: 'Roemah Kopi & Gedung Niaga Tomang 25', h: 12.5, st: 3, t: 'commercial', own: true, note: 'Bangunan niaga & kedai kopi teras taman di sisi timur Gedung Mayora (Jl. Tomang Raya No. 25).' },
  w521162567: { n: 'Ruko Komersial Tomang Raya 25B', h: 11, st: 3, t: 'commercial', own: true, note: 'Ruko komersial Jl. Tomang Raya No. 25B.' },
  w156926467: { n: 'PT Mobilindo (Tomang Raya 27)', h: 14.5, st: 3, t: 'office', own: true, note: 'Gedung kantor PT Mobilindo Jl. Tomang Raya No. 27.' },
  w121716571: { n: 'Gedung Net Wave (Tomang Raya No. 2)', h: 14.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran modern putih bertingkat di sudut Jl. Tomang Raya No. 2.' },
  w500586582: { n: 'Gedung Utilitas & Komersial Tomang 2B', h: 11, st: 3, t: 'commercial', own: true, note: 'Bangunan pendukung & menara BTS telekomunikasi Tomang Raya No. 2.' },
  w500586567: { n: 'PT Halim Sakti Pratama (Tomang Raya No. 4)', h: 15.6, st: 3, t: 'office', own: true, note: 'Gedung kantor pusat PT Halim Sakti Pratama (4 lantai, Jl. Tomang Raya No. 4): fasad keramik putih berpilaster klasik, sudut kanan melengkung, & pagar tanaman hijau.' },
  w497108668: { n: 'JNE Tomang 6 (Flagship Counter 24 Jam)', h: 10.8, st: 3, t: 'commercial', own: true, note: 'Gerai & hub layanan pelanggan 24 jam JNE Tomang 6 (Jl. Tomang Raya No. 6) lengkap dengan kanopi drop-off, pilon JNE, kurir motor, & blind van.' },
  w497108763: { n: 'Bank Mandiri KCP Tomang Raya', h: 12, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Pembantu Bank Mandiri Jl. Tomang Raya No. 8.' },
  w497108826: { n: 'Bank DKI KCP Tomang Raya', h: 11.2, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Bank DKI Jl. Tomang Raya.' },
  w497108686: { n: 'Bank BTN KCP Tomang Raya 10', h: 12.2, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Bank BTN Jl. Tomang Raya No. 10.' },
  w498165293: { n: 'Ruko Niaga Tomang Raya 10B', h: 10.2, st: 3, t: 'commercial', own: true, note: 'Ruko komersial deret selatan Jl. Tomang Raya.' },
  w498165288: { n: 'Gedung Komersial Tomang Raya 12', h: 12.8, st: 3, t: 'commercial', own: true, note: 'Bangunan niaga Jl. Tomang Raya No. 12.' },
  w497108844: { n: 'Maybank KCP Tomang Raya 14', h: 12.5, st: 3, t: 'bank', own: true, note: 'Kantor Cabang Maybank Jl. Tomang Raya No. 14.' },
  w122160004: { n: 'Kanwil DJP Jakarta Barat (Gedung Utama)', h: 26.5, st: 3, t: 'government_office', own: true, note: 'Gedung utama Kanwil DJP Jakarta Barat Kemenkeu RI (7 lantai bermahkota bertingkat, Jl. Tomang Raya No. 16–18): pita ACP putih-perak, kaca pita hijau-toska, & monumen granit hitam berjajar palem.' },
  w122159896: { n: 'Kanwil DJP Jakarta Barat · Gedung Sayap Timur', h: 18.5, st: 3, t: 'government_office', own: true, note: 'Sayap timur Kanwil DJP Jakarta Barat Jl. Tomang Raya No. 18.' },
  w122159953: { n: 'Paviliun Diklat & Layanan Pajak Tomang 20', h: 12.5, st: 3, t: 'commercial', own: true, note: 'Gedung beratap limasan terakota berskylight tengah di sisi timur Kanwil DJP Jakarta Barat.' },
  w498169426: { n: 'Kompleks Taman & Paviliun Kemuning (Tomang 22)', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Kompleks bangunan beratap terakota & taman rindang koridor Tomang Raya – Jl. Kemuning.' },
  w497108672: { n: 'SMBC Indonesia / Bank BTPN Tomang Raya', h: 12.5, st: 3, t: 'bank', own: true, note: 'Kantor Cabang SMBC Indonesia (eks BTPN) Jl. Tomang Raya No. 24.' },
  w498169372: { n: 'Paviliun Taman Kemuning Barat (Tomang 26A)', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Sayap paviliun beratap terakota merah di kompleks taman sebelah barat JAGAT Office Building.' },
  w498169367: { n: 'Paviliun Taman Kemuning Timur (Tomang 26B)', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Sayap paviliun beratap terakota merah di samping barat JAGAT Office Building.' },
  w497108730: { n: 'Bank Mandiri Tomang Raya Timur (No. 30)', h: 13.5, st: 3, t: 'bank', own: true, note: 'Gedung cabang Bank Mandiri di sisi timur JAGAT Office Building.' },
  w156915040: { n: "Masjid Jami' Nurul Huda Kemuning", h: 10.5, st: 3, t: 'mosque', own: true, note: "Masjid Jami' Nurul Huda berkubah hijau di Jl. Kemuning, Jatipulo, selatan Jl. Tomang Raya." },
  w156926480: { n: 'Kampus STIE IBEK Tomang', h: 14, st: 3, t: 'college', own: true, note: 'Kampus STIE IBEK di kawasan pendidikan Tomang, Jakarta Barat.' },
  w518483274: { n: 'Kantor Kelurahan Tomang', h: 10.5, st: 3, t: 'village_office', own: true, note: 'Kantor Kelurahan Tomang (Kec. Grogol Petamburan, Jakarta Barat).' },
  w163102343: { n: 'Masjid Al-Muhtadin Tomang Raya', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid berkubah hijau di lingkungan Tomang.' },
  w518483301: { n: 'Masjid Jami Al Hidayah Tanjung Gedong', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid Jami Al Hidayah di dekat kawasan kampus UNTAR / Tanjung Gedong.' },
  /* Kawasan Simpang Harmoni (terverifikasi foto Wikimedia Menara BTN, Istana Harmoni, Halte Harmoni Temporer 2024–2026) */
  w501899081: { n: 'Menara Bank BTN (Kantor Pusat)', h: 99, st: 3, t: 'office', note: 'Menara Bank BTN (Jl. Gajah Mada No. 1, Harmoni): menara krem-batu & kaca biru reflektif dengan segitiga kaca puncak, logo BTN biru-merah, & menara antena telekomunikasi tinggi.' },
  w121986304: { n: 'Apartemen Istana Harmoni', h: 98, st: 3, t: 'apartments', note: 'Apartemen Istana Harmoni (Jl. Suryopranoto No. 2, Harmoni): menara residensial pita balkon krem-putih horizontal bermahkota oktagonal & galeri atap berkisi.' },
  w121986330: { n: 'Grha Baramulti · Harmoni Plaza A-8', h: 28, st: 3, t: 'office', own: true, note: 'Grha Baramulti, Harmoni Plaza A-8. Massa lengkung sesuai citra dan OSM 8 lantai. Detail fasad dan atap perkiraan.' },
  w121986292: { n: 'Harmoni Plaza · Sayap Barat', h: 42, st: 3, t: 'office', own: true, note: 'Jl. Suryopranoto, blok barat. OSM 12 lantai; tinggi dan detail menara perkiraan. Penyewa belum terkonfirmasi.' },
  w493644114: { n: 'Harmoni Plaza · Deret Timur', h: 10.5, st: 0, t: 'commercial', own: true, note: 'Blok komersial timur di belakang jalan akses. Pembagian unit dan tinggi perkiraan; tidak menetapkan penyewa per unit.' },
  w121986318: { n: 'Harmoni Plaza · Jl. Suryopranoto', h: 25.5, st: 3, t: 'commercial', own: true, note: 'Harmoni Plaza (Jl. Suryopranoto No. 2, Simpang Harmoni): kompleks komersial 6 lantai berujung lengkung, kaca pita reses, kanopi masuk timur, & 3 menara pendingin silinder khas di atap.' },
  w751814035: { n: 'Gedung Postspaarbank (Heritage Harmoni)', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Gedung bersejarah Postspaarbank di depan Menara BTN, Simpang Harmoni: fasad kolonial putih berkolom & atap perisai terakota.' },
  w493626345: { n: 'Nitour Indo · Sudut Barat Daya Simpang Harmoni', h: 11.2, st: 3, t: 'commercial', own: true, note: 'Gedung komersial sudut Jl. Suryopranoto – Jl. Majapahit (Nitour Indo / Harmoni SW): fasad krem-putih berpilaster, selasar toko bawah, & atap limasan terakota.' },
  w493626393: { n: 'Kompleks Komersial Jl. Suryopranoto – Harmoni', h: 11.2, st: 3, t: 'commercial', own: true, note: 'Deret komersial & perkantoran modern-klasik sisi selatan Jl. Suryopranoto ber-pilaster krem & atap terakota.' },
  w121986306: { n: 'Wisma Sarinah Harmoni', h: 24.5, st: 3, t: 'office', note: 'Wisma Sarinah di sisi barat Simpang Harmoni (Jl. Majapahit / Suryopranoto).' },
  w121986299: { n: 'Kompleks Ruko Gajah Mada / Harmoni Exchange', h: 14, st: 3, t: 'commercial', note: 'Kawasan komersial & kuliner Jl. Gajah Mada – Harmoni.' },
  /* Kawasan Transit Hub Tanah Abang 2025/2026 (Stasiun Tanah Abang Baru DJKA/KAI, Skybridge JPM Jl. Jatibaru, & Stasiun Karet):
     own:true mencegah ekstrusi balok beton masif 14-21 m yang sebelumnya mengubur 6 jalur rel KRL, Flyover Jatibaru, & Jl. Jatibaru Raya! */
  w507128671: { n: 'Stasiun Tanah Abang Baru (Revitalisasi 2025/2026)', h: 16, st: 3, t: 'train_station', own: true, note: 'Stasiun Tanah Abang Baru (diresmikan Nov 2025, DJKA/PT KAI): bangunan utama 3 lantai berfasad oval kisi vertikal metalik & aksen kuning, 6 jalur rel KRL/KAI, & 4 peron modern.' },
  w493626825: { n: 'Stasiun Tanah Abang · Selasar Kolong Flyover Jatibaru', h: 6, st: 3, t: 'train_station', own: true, note: 'Area peron & akses bebas hambatan di bawah Flyover Jatibaru (ruang bebas penuh untuk jalan layang 8.6 m & 6 rel KRL/KAI).' },
  w636067313: { n: 'Stasiun Tanah Abang · Concourse Selatan', h: 14, st: 3, t: 'train_station', own: true, note: 'Concourse selatan melayang di atas 6 jalur rel Tanah Abang, terhubung langsung ke Skybridge JPM Jl. Jatibaru.' },
  w636067321: { n: 'Skybridge Tanah Abang (JPM Jl. Jatibaru Raya)', h: 11, st: 3, t: 'roof', own: true, note: 'Jembatan Penyeberangan Multiguna (JPM) Tanah Abang sepanjang 386 m melayang di atas Jl. Jatibaru Raya menghubungkan Stasiun Tanah Abang dengan Pasar Tanah Abang Blok F & G.' },
  w1443046233: { n: 'Kanopi Drop-Off Stasiun Tanah Abang Baru', h: 8, st: 3, t: 'roof', own: true, note: 'Kanopi plaza & akses antarmoda TransJakarta/ojol sisi timur Stasiun Tanah Abang Baru.' },
  w493626823: { n: 'Plaza Timur Stasiun Tanah Abang Baru', h: 6, st: 3, t: 'roof', own: true, note: 'Pelataran & selasar masuk sisi timur laut Stasiun Tanah Abang Baru.' },
  w506313910: { n: 'Stasiun Pompa Air SDA DKI Jakarta · Banjir Kanal Barat', h: 6.2, st: 3, t: 'pumping_station', own: true, note: 'Stasiun Pompa Air pengendali banjir Dinas SDA DKI Jakarta di tepi barat Banjir Kanal Barat, dilengkapi pipa pembuangan baja biru & pintu air ganda.' },
  /* Koridor Istiqlal – Katedral – Lapangan Banteng – Pasar Baru – Jl. Veteran I (Redesain 4-Pilar Terverifikasi Foto 2025) */
  w121706052: { n: 'Hotel Borobudur Jakarta', h: 68, st: 3, t: 'hotel', own: true, note: 'Hotel Borobudur Jakarta (1974): arsitektur modernis-brutalis tropis putih berpelat peneduh horizontal rapat, mahkota eksekutif kantilever 3 lantai berkolom vertikal, penthouse kaca toska, taman tropis 23 acre & kolam renang Olimpiade.' },
  r2084969:   { n: 'Pos Bloc Jakarta (Gedung Filateli Jakarta)', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung Filateli Jakarta / Pos Bloc (1913, Jl. Pos No. 2): warisan Art Deco–Kolonial Belanda putih berbusur fasad setengah lingkaran agung, lis kayu jati, 4 pasang kolom Tuscan kembar, papan logo Pos Bloc hitam-emas, & ruang kreatif berpelataran.' },
  w493611541: { n: 'Ragusa Es Italia · Bakmi Kelinci Pasar Baru · Dapur Babah Élite', h: 8.5, st: 3, t: 'commercial', own: true, note: 'Ragusa Es Italia (1932, Jl. Veteran I No. 10): kedai es krim kolonial legendaris berkeramik dinding biru muda, pintu kayu biru tua, kanopi datar, papan nama merah-biru ikonik Ragusa ES ITALIA, & gerobak kuliner trotoar.' },
  w155112795: { n: 'Pastoran & Museum Katedral Jakarta', h: 10.5, st: 3, t: 'church', own: true, note: 'Gedung Pastoran & Museum Gereja Katedral Jakarta: bangunan kolonial putih beratap perisai gelap berpanel surya fotovoltai tepat di sisi utara-barat Katedral.' },
  w155112799: { n: 'Kompleks Santa Ursula · Gedung Kolonial Selatan', h: 11, st: 3, t: 'school', own: true, note: 'Kompleks Pendidikan Santa Ursula Jakarta (Yayasan Satya Bhakti, 1859): bangunan kolonial putih berkusen hijau mint & atap genteng terakota cerah.' },
  w501941727: { n: 'Kapel Santa Ursula Jakarta', h: 13.5, st: 3, t: 'church', own: true, note: 'Kapel Neo-Gotik Santa Ursula (Jl. Pos / Lapangan Banteng Utara): fasad putih berjendela lancet runcing & atap pelana terakota berdormer.' },
  w155242923: { n: 'Kompleks Santa Ursula · Sayap Timur', h: 11, st: 3, t: 'school', own: true, note: 'Gedung kolonial putih beratap terakota Kompleks Santa Ursula menghadap Jl. Lapangan Banteng Utara.' },
  w501941686: { n: 'SMP & SMA Santa Ursula Jakarta', h: 12, st: 3, t: 'school', own: true, note: 'Gedung utama SMP–SMA Santa Ursula Jakarta (1859): kompleks biara-sekolah kolonial putih beratap genteng terakota multi-sayap mengelilingi pelataran tengah terbuka, kusen hijau mint, & papan nama hijau tua ikonik.' },
  w155112796: { n: 'SD Santa Ursula · Sayap Barat', h: 10.5, st: 3, t: 'school', own: true, note: 'Sayap barat kompleks kolonial putih beratap terakota Santa Ursula Jakarta.' },
  w501941706: { n: 'Santa Ursula · Paviliun Tengah', h: 9.5, st: 3, t: 'school', own: true, note: 'Paviliun tengah beratap terakota Kompleks Santa Ursula Jakarta.' },
  w501941712: { n: 'TK Santa Ursula Jakarta', h: 8.5, st: 3, t: 'kindergarten', own: true, note: 'TK Santa Ursula Jakarta (sudut barat laut kompleks Yayasan Satya Bhakti).' },
  w501941687: { n: 'Santa Ursula · Paviliun Halaman Tengah', h: 9.0, st: 3, t: 'school', own: true, note: 'Paviliun kolonial di tengah pelataran dalam Kompleks Santa Ursula Jakarta.' },
  w501941731: { n: 'Santa Ursula · Sayap Kelas Barat-Tengah', h: 9.5, st: 3, t: 'school', own: true, note: 'Gedung kelas kolonial beratap terakota sisi barat pelataran Santa Ursula Jakarta.' },
  w501941700: { n: 'Santa Ursula · Paviliun L-Barat', h: 9.0, st: 3, t: 'school', own: true, note: 'Bangunan kelas kolonial bentuk-L beratap terakota Kompleks Santa Ursula Jakarta.' },
  w501941722: { n: 'Santa Ursula · Paviliun L-Selatan', h: 9.0, st: 3, t: 'school', own: true, note: 'Bangunan kelas kolonial bentuk-L dekat Kapel Santa Ursula Jakarta.' },
  w155242921: { n: 'Santa Ursula · Selasar & Sayap Barat Daya', h: 9.5, st: 3, t: 'school', own: true, note: 'Sayap penghubung kolonial putih beratap terakota Kompleks Santa Ursula Jakarta.' },
  w1502926933:{ n: 'Kanopi Plaza Al-Fattah Timur Istiqlal', h: 4.5, st: 3, t: 'roof', own: true, note: 'Selasar teduh & pergola modern hasil revitalisasi Plaza Al-Fattah tepi Kali Ciliwung.' },
  w485453685: { n: 'Gedung Dhanapala · Kementerian Keuangan RI', h: 18, st: 3, t: 'government_office', own: true, note: 'Gedung Dhanapala (Kementerian Keuangan RI, Jl. Senen Raya No. 1): aula serbaguna & balai sidang megah modern-klasik berportiko pilar batu & atap limasan bertingkat.' },
  /* Kompleks Kementerian Pertahanan Republik Indonesia (Jl. Medan Merdeka Barat No. 13–14, 1:1 Foto Referensi) */
  r7237601:   { n: 'Kementerian Pertahanan Republik Indonesia · Gedung Jenderal Soedirman', h: 15.5, st: 3, t: 'government_office', own: true, note: 'Kementerian Pertahanan RI — Gedung Jenderal Soedirman (Jl. Medan Merdeka Barat No. 13–14): arsitektur Art Deco Nieuwe Bouwen putih berplint hitam, garis kecepatan horizontal, papan hitam KEMENTERIAN PERTAHANAN REPUBLIK INDONESIA + Garuda Pancasila, kanopi JENDERAL SOEDIRMAN, helipad Lapangan Bela Negara, Patung Bung Karno Berkuda, & emblem merah-emas Kemhan RI.' },
  w28715651:  { n: 'Kementerian Pertahanan RI · Gedung Jenderal A. Yani', h: 70, st: 3, t: 'military', own: true, note: 'Gedung Jenderal A. Yani (Menara Utama 16 lantai Kementerian Pertahanan RI): menara grid beton putih modernis, kaca biru-perunggu, mahkota emblem Kemhan RI, & menara komunikasi.' },
  w292272609: { n: 'Kementerian Pertahanan RI · Gedung S. Parman', h: 14, st: 3, t: 'military', own: true, note: 'Gedung S. Parman (Kompleks Kementerian Pertahanan RI): sayap utara-selatan Art Deco putih berplint hitam & sirip peneduh horizontal.' },
  w492953280: { n: 'Kementerian Pertahanan RI · Gedung Urip Sumoharjo', h: 11.5, st: 3, t: 'military', own: true, note: 'Gedung Urip Sumoharjo (Aula & Gedung Protokol Kompleks Kementerian Pertahanan RI).' },
  w292272621: { n: 'Kementerian Pertahanan RI · Gedung Bhinneka Tunggal Ika', h: 18, st: 3, t: 'government_office', own: true, note: 'Gedung Bhinneka Tunggal Ika (sayap barat 4 lantai Kompleks Kementerian Pertahanan RI).' },
  /* ===== KORIDOR TANAH ABANG – KS TUBUN – PETAMBURAN – BHAYANGKARA – RS PELNI – PEJOMPONGAN – THREE DIAMOND – SLIPI (TERVERIFIKASI FOTO REFERENSI) ===== */
  w497048673: { n: 'Pasar Tanah Abang Blok A', h: 54, st: 3, t: 'commercial', own: true, note: 'Pasar Tanah Abang Blok A (lebih tinggi dari Blok B): mahkota kisi belah ketupat arabesk putih-hijau tua bertingkat, menara sudut beralur bermedali hijau kembar & lengkung Cordoba merah-putih, paviliun atap hip toska-perak miring 30° di sudut timur laut, & huruf timbul 3D BLOK A.' },
  w497048672: { n: 'Pasar Tanah Abang Blok B', h: 44, st: 3, t: 'commercial', own: true, note: 'Pasar Tanah Abang Blok B: fasad krem-mentega hangat dengan 2 portal busur kaca runcing Moorish, panel relief arabesk hijau cerah, huruf timbul 3D PUSAT GROSIR BLOK B, menara sudut berbusur Cordoba merah-putih, layar LED lengkung sudut tenggara, ram parkir spiral putih barat daya, & Masjid Fatahillah berkubah bawang emas-krem di atap.' },
  w1489566143:{ n: 'Jembatan Penghubung Blok B – Blok C Tanah Abang', h: 14.5, st: 3, t: 'bridge', own: true, note: 'Jembatan penyeberangan belanja tertutup 2 lantai berwarna hijau mint-krem melayang di atas Jl. H. Fachrudin menghubungkan Pasar Tanah Abang Blok B dan Blok C.' },
  w155106922: { n: 'Pusat Grosir Metro Tanah Abang (PGMTA)', h: 44, st: 3, t: 'commercial', own: true, note: 'Pusat Grosir Metro Tanah Abang (Jl. KH Wahid Hasyim / Fakhrudin): menara drum sudut barat daya ubin kuning-oker bermahkota sayap baja merah & huruf 3D METRO, garis vertikal koral di fasad putih, 6 lantai kisi parkir putih, & dek parkir atap beton beralur hijau-abu.' },
  w155111940: { n: 'Pasar Tanah Abang Blok F', h: 24, st: 3, t: 'commercial', own: true, note: 'Pasar Tanah Abang Blok F: pilaster vertikal abu-batu, panel terakota-koral berpita putih, kisi bintang Islami krem-emas, huruf 3D BLOK F, tangga baja oranye berpagar hijau, halaman terbuka oktagonal di atap utara, & paviliun atap hijau zamrud di barat daya.' },
  w155110267: { n: 'Pasar Tanah Abang Blok G', h: 19, st: 3, t: 'commercial', own: true, note: 'Pasar Tanah Abang Blok G (Jl. Kebon Jati / Jatibaru): gedung pasar ikonik penuh warna dengan pilar vertikal oranye-jeruk, spandrel biru kobalt, pita kuning cerah, & pagar perimeter hijau.' },
  w155110264: { n: 'Pasar Tanah Abang Blok C', h: 19, st: 3, t: 'commercial', own: true, note: 'Pasar Tanah Abang Blok C (sisi selatan Jl. H. Fachrudin): gedung pasar biru langit & putih dengan aksen biru tua, menara kaca biru penghubung jembatan Blok B-C, huruf timbul 3D BLOK C, & atap servis ber-HVAC.' },
  w492944998: { n: 'Masjid Jami\' Al-Ma\'mur Tanah Abang', h: 18, st: 3, t: 'mosque', own: true, note: 'Masjid Jami\' Al-Ma\'mur Tanah Abang (Cagar Budaya 1704/1917, Jl. KH Mas Mansyur): atap limasan genteng terakota 3 susun, kubah sisik hijau zamrud di tambur toska-putih, menara kembar oktagonal oker, 3 gerbang busur ablaq hitam-putih, & pelataran berpagar hijau.' },
  w495320681: { n: 'Pertokoan Teras Pasar Sabeni · Sudut Blok C', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Deretan ruko tekstil 2 lantai krem beratap genteng terakota & kanopi hijau di antara Pasar Blok C dan Masjid Jami\' Al-Ma\'mur.' },
  w497048674: { n: 'Pasar Tanah Abang Blok F1 · Sayap Barat Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Aula grosir tekstil Blok F1/F2 beratap pelana bergelombang bermonitor ventilasi.' },
  w497048675: { n: 'Pasar Tanah Abang Blok F1 · Sayap Tengah Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Aula grosir tekstil Blok F1 beratap pelana bergelombang bermonitor ventilasi.' },
  w497048676: { n: 'Pasar Tanah Abang Blok F1 · Koridor Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Deretan kios & gudang tekstil utara Blok F1 sepanjang Jl. Jatibaru.' },
  w497060228: { n: 'Pasar Tanah Abang Blok F2 · Parkir & Kios Barat', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung pasar & rangka parkir baja terakota 3 tingkat berpagar hijau cerah di sisi Gg. Pocir / Blok F2.' },
  w497060229: { n: 'Pasar Tanah Abang Blok F2 · Sayap Selatan', h: 14, st: 3, t: 'commercial', own: true, note: 'Aula grosir tekstil Blok F2 selatan berkanopi & atap monitor bergelombang.' },
  w497060231: { n: 'Pasar Tanah Abang Blok F2 · Hall Tengah Timur', h: 14, st: 3, t: 'commercial', own: true, note: 'Hall tekstil Blok F2 memanjang utara-selatan tepat di barat Blok F.' },
  w497060232: { n: 'Pasar Tanah Abang Blok F2 · Hall Tengah Barat', h: 14, st: 3, t: 'commercial', own: true, note: 'Hall tekstil Blok F2 barat dengan atap bergelombang & deretan ventilasi atap.' },
  w497048663: { n: 'Pasar Tanah Abang · Pertokoan Utara Fachrudin', h: 18, st: 3, t: 'commercial', own: true, note: 'Kompleks pertokoan grosir tekstil di sisi utara Jl. Fachrudin.' },
  w497048664: { n: 'Pasar Tanah Abang · Blok A Annex Timur Laut', h: 18, st: 3, t: 'commercial', own: true, note: 'Gedung grosir tekstil utara Blok A dengan atap pelana berusuk & deretan kios depan.' },
  w497048665: { n: 'Pasar Tanah Abang · Blok A Annex Tengah', h: 15, st: 3, t: 'commercial', own: true, note: 'Bangunan grosir tekstil 3 lantai di antara Blok A dan Jl. Jatibaru Bengkel.' },
  w497048666: { n: 'Kompleks Ruko & Restoran Kapitan Lim Tanah Abang', h: 15, st: 3, t: 'commercial', own: true, note: 'Deretan pertokoan utara Blok A dengan bangunan sudut heritage Peranakan merah-putih Restoran Kapitan Lim di ujung timur menghadap Underpass Tanah Abang.' },
  w497048667: { n: 'Pasar Tanah Abang · Grosir Jatibaru Barat', h: 18, st: 3, t: 'commercial', own: true, note: 'Kompleks pertokoan grosir memanjang di selatan Jl. Jatibaru Raya.' },
  w497048668: { n: 'Pasar Tanah Abang · Pertokoan Jatibaru Tengah', h: 17, st: 3, t: 'commercial', own: true, note: 'Gedung komersial tekstil di kawasan utara Pasar Tanah Abang.' },
  w497048669: { n: 'Pasar Tanah Abang · Blok A Annex Barat Laut', h: 18, st: 3, t: 'commercial', own: true, note: 'Hall komersial tekstil bertingkat dengan atap monitor & kanopi ritel.' },
  w497048670: { n: 'Pasar Tanah Abang · Pertokoan Pintu Utara', h: 15, st: 3, t: 'commercial', own: true, note: 'Kompleks kios tekstil beratap terakota & metal di gerbang utara Blok A.' },
  w497048671: { n: 'Pasar Tanah Abang · Hall Grosir Utara', h: 15, st: 3, t: 'commercial', own: true, note: 'Hall pertokoan tekstil di utara Blok A Tanah Abang.' },
  w155111939: { n: 'Pusat Grosir & Ramayana Tanah Abang', h: 22, st: 3, t: 'commercial', own: true, note: 'Pusat perbelanjaan & grosir Ramayana Kebon Kacang / Tanah Abang berfasad krem-kaca beraksen merah & skylight atap.' },
  w497093155: { n: 'Pertokoan Kebon Kacang Timur Ramayana', h: 10, st: 3, t: 'commercial', own: true, note: 'Sayap ruko komersial 2 lantai di sisi timur Ramayana Tanah Abang.' },
  w491571554: { n: 'Masjid Al-Munawwarah Kebon Kacang', h: 13, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Munawwarah Kebon Kacang berkubah hijau zamrud, atap limasan terakota, & menara ramping.' },
  w506860507: { n: 'Menara Tekno Tanah Abang', h: 34, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Menara Tekno Jl. Fachrudin: kaca tirai biru-toska dengan pita spandrel krem-tan & layar MEP atap.' },
  w491571682: { n: 'Gedung Bank Sinarmas Fachrudin', h: 38, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Bank Sinarmas Jl. Fachrudin: massa bertingkat kaca gelap ber-louver perak & aksen korporat merah.' },
  w497105903: { n: 'Apartemen The Boulevard Tanah Abang', h: 88, st: 3, t: 'apartments', own: true, note: 'Apartemen The Boulevard (25 lantai, Jl. KH Fachrudin No. 5): menara hunian krem-tan dengan podium lengkung klasik, balkon resesif berirama, mahkota bertingkat, & kolam renang atap.' },
  w505444563: { n: 'Rusunawa KS Tubun', h: 56, st: 3, t: 'apartments', own: true, note: 'Rusunawa KS Tubun (Kota Bambu Selatan, selesai April 2017): 3 tower 16 lantai berdenah I (2 bar + tulang tengah), 524 unit, lantai 1–3 pengelola dan ruang usaha. Cat biru-putih beraksen kuning dan dinding ujung putih per Street View April 2025; atap beton datar.' },
  w121706048: { n: 'Museum Tekstil Jakarta', h: 10, st: 3, t: 'museum', own: true, note: 'Museum Tekstil Jakarta (Jl. Aipda KS Tubun No. 2–4, bekas rumah bangsawan Prancis abad ke-19): vila kolonial Indies putih murni, atap limasan terakota cerah, beranda atap seng biru-abu berlisplang gigi balang Betawi putih, kolom Doria kembar, krepyak toska gelap, pediment MUSEUM TEKSTIL, Taman Pewarna Alam, & Pendopo Batik.' },
  w487378284: { n: 'RS Pelni · Merial Tower', h: 36, st: 3, t: 'hospital', own: true, note: 'RS Pelni Petamburan — Merial Tower (IHC, 9 lantai, Jl. KS Tubun No. 92–94): menara medis putih modern dengan kisi brise-soleil egg-crate aluminium penuh, kanopi kaca-aluminium kantilever, & menara lift putih bertuliskan IHC RUMAH SAKIT PELNI.' },
  w487378282: { n: 'RS Pelni · Paviliun Heritage 1918 (KPM Ziekenhuis)', h: 12, st: 3, t: 'hospital', own: true, note: 'Paviliun bersejarah RS Pelni (KPM Ziekenhuis 1918): bangunan kolonial Hindia Belanda putih bersih beratap perisai genteng terakota cerah & serambi teduh.' },
  w487378302: { n: 'RS Pelni · Gedung Rawat Inap', h: 16, st: 3, t: 'hospital', own: true, note: 'Gedung Rawat Inap Rumah Sakit Pelni Petamburan (4 lantai modern putih-toska).' },
  w582182388: { n: 'RS Pelni · Ruang Teratai', h: 15, st: 3, t: 'hospital', own: true, note: 'Gedung Ruang Teratai Rumah Sakit Pelni Petamburan.' },
  w497089940: { n: 'Kompleks Bhayangkara · Markas Kepolisian Negara RI Petamburan', h: 24, st: 3, t: 'government_office', own: true, note: 'Markas & Kompleks Bhayangkara Kepolisian Negara RI Petamburan (Jl. KS Tubun III): gedung dinas putih-biru dongker beraksen emas Tri Brata, gerbang komando, & Lapangan Apel Bhayangkara.' },
  w497090175: { n: 'Polda Metro Jaya · Dit Sabhara Unit Satwa K-9 Petamburan', h: 14, st: 3, t: 'government_office', own: true, note: 'Markas Direktorat Sabhara Unit Satwa K-9 Polda Metro Jaya (Kompleks Bhayangkara Petamburan): bangunan komando putih-navy lengkap dengan lapangan latihan K-9.' },
  w497090440: { n: 'Sat Brimob Polda Metro Jaya · Asrama Petamburan', h: 14, st: 3, t: 'government_office', own: true, note: 'Kompleks Satuan Brimob Polda Metro Jaya Asrama Petamburan (Jl. KS Tubun III).' },
  w504724988: { n: 'Gereja Katolik Kristus Salvator Slipi', h: 14, st: 3, t: 'church', own: true, note: 'Gereja Katolik Paroki Slipi — Kristus Salvator (Jl. KS Tubun No. 128): atap pelana tinggi terakota, menara salib putih, & fasad kaca patri.' },
  w315571713: { n: 'Kantor Sudin Pertamanan & Pemakaman TPU Petamburan', h: 21, st: 3, t: 'government_office', own: true, note: 'Kantor Suku Dinas Pertamanan dan Pemakaman di tepi utara TPU Petamburan (Jl. KS Tubun): gedung kantor Pemprov DKI krem berjendela pita gelap & fasia hijau.' },
  w496829720: { n: 'Pelayanan Mobil Jenazah · TPU Petamburan', h: 3.6, st: 3, t: 'government_office', own: true, note: 'Garasi layanan mobil jenazah DKI di gerbang barat TPU Petamburan (Jl. KS Tubun).' },
  w492962114: { n: 'PAM Jaya · Kantor Logistik & Procurement', h: 9, st: 3, t: 'industrial', own: true, note: 'Gudang & kantor logistik PAM Jaya (Jl. Penjernihan I, satelit 2026): gudang beratap metal dengan halaman truk layanan & stok pipa di tepi Kali Ciliwung/BKB; bukan instalasi pengolahan air.' },
  w496544405: { n: 'Gedung Operasional Jl. Penjernihan 1', h: 11, st: 3, t: 'office', note: 'Gedung perkantoran & ruko operasional di sebelah Instalasi Penjernihan PAM Jaya Pejompongan.' },
  w495395052: { n: 'RS Kanker Dharmais · Gedung Utama & Pusat Kanker Nasional', h: 28, st: 3, t: 'hospital', own: true, note: 'RS Kanker Dharmais Gedung Utama (Jl. Letjen S. Parman Kav. 84–86, Slipi — Street View & Satelit 2026): arsitektur modernis tropis bata terakota hangat & krem dengan topi-topi beton lebar tiap lantai, atap limasan genteng terakota bertingkat, selasar kolom, taman batu alam, & parkir conblock.' },
  w1331301711: { n: 'RS Kanker Dharmais · Tower C Pusat Kanker Wanita & Anak', h: 76, st: 3, t: 'hospital', own: true, note: 'Tower C Pusat Kanker Wanita dan Anak RS Kanker Dharmais (18 lantai, 76 m, diresmikan 2024 — Street View Apr 2025): fasad panel ACP oranye-terakota tegas dengan kisi miring, dinding geser putih murni, lobi kaca tinggi, & atap MEP berparapet rongga.' },
  w1050185304: { n: 'Hotel Menara Peninsula Slipi', h: 84, st: 3, t: 'hotel', own: true, note: 'Hotel Menara Peninsula (24 lantai, 84 m, Jl. Letjen S. Parman Kav. 78, Slipi — koreksi dari OSM 14 m!): menara sayap-Y krem-persik hangat, tulang kaca reflektif biru-toska tengah, mahkota kaca panorama 4 lantai melebar, & podium granit terakota.' },
  w501109540: { n: 'Wisma 77 Tower 2 Slipi', h: 84, st: 3, t: 'office', own: true, note: 'Wisma 77 Tower 2 (22 lantai, Jl. Letjen S. Parman Kav. 77, Slipi): rangka struktural putih bersih membungkus dinding tirai kaca biru-toska cerah.' },
  w121240654: { n: 'Wisma 76 Slipi', h: 76, st: 3, t: 'office', own: true, note: 'Wisma 76 (20 lantai, Jl. Letjen S. Parman Kav. 76, Slipi): menara kaca reflektif biru-sian bertulang vertikal putih bertingkat.' },
  w495395115: { n: 'Menara BCA · Wisma Asia Slipi', h: 68, st: 3, t: 'office', own: true, note: 'Menara BCA KCU Wisma Asia (18 lantai, Jl. Letjen S. Parman Kav. 79, Slipi): fasad kaca biru-perak korporat dengan aksen biru BCA & kanopi lobi lebar.' },
  w122160048: { n: 'Gedung Citicon Slipi', h: 82, st: 3, t: 'office', own: true, note: 'Gedung Citicon (21 lantai, Jl. Letjen S. Parman Kav. 72, Slipi): menara perkantoran kaca reflektif abu-biru dengan pita spandrel aluminium perak.' },
  w1331313604: { n: 'Wisma Barito Pacific II Slipi', h: 108, st: 3, t: 'office', own: true, note: 'Wisma Barito Pacific II (26 lantai, 108 m, Jl. Letjen S. Parman Kav. 60, Slipi): menara perkantoran ramah lingkungan modern berkisi aluminium ramping & sky-terrace hijau bertingkat.' },
  w120908550: { n: 'Kimaya Slipi Jakarta by Harris', h: 60, st: 3, t: 'hotel', own: true, note: 'Kimaya Slipi Jakarta by Harris (eks Hotel Ibis Slipi, 16 lantai, Jl. Letjen S. Parman Kav. 59): menara hotel putih-abu hangat beraksen jingga Harris & podium kolam renang.' },
  /* ===== NOTABLE LANDMARKS JATIPULO – KOTA BAMBU – SLIPI – KEMANGGISAN – PETAMBURAN – PEJOMPONGAN (REVISIT BERBASIS REAL OSM + FOTO REFERENSI) ===== */
  w505191630: { n: 'Wisma 81 · TOTO Tower Slipi', h: 92, st: 3, t: 'office', own: true, note: 'Wisma 81 / TOTO Headquarters (24 lantai, 92 m, PT Airmas Asri, GREENSHIP Platinum, Jl. Letjen S. Parman Kav. 81): dua bilah kaca biru tua reflektif terpisah core perak + podium sirip aluminium bergelombang tema tetesan air berlogo TOTO.' },
  w493636125: { n: 'Kapal Api Group Global HQ · Gedung B', h: 28, st: 3, t: 'office', own: true, note: 'Kantor Pusat Kapal Api Group Gedung B (8 lantai, Atelier Cosmas Gozali, Jl. Taman Jatibaru Barat): fasad beton ekspos panel geometris "biji kopi merekah", kisi kayu jati horizontal, kanopi kaca toska, & taman atap.' },
  w493636133: { n: 'Kapal Api Group Global HQ · Gedung A', h: 22, st: 3, t: 'office', own: true, note: 'Kantor Pusat Kapal Api Group Gedung A (6 lantai, Atelier Cosmas Gozali, Jl. Taman Jatibaru Barat): beton ekspos miring biji kopi merekah & mahkota atap modern terinspirasi Rumah Toraja.' },
  w492512013: { n: 'Gedung Parkir & Pelayanan Teknis Jatibaru', h: 36, st: 3, t: 'parking', own: true, note: 'Gedung Parkir Bertingkat & Pelayanan Teknis Pemprov DKI Jakarta (Jl. Taman Jatibaru No. 1).' },
  w492512041: { n: 'Masjid Al-Amanah Jatibaru', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Amanah Kompleks Dinas Teknis Jatibaru: masjid modern putih berkubah hijau zamrud beriga & menara ramping.' },
  w497089957: { n: 'Polres Metro Jakarta Barat', h: 38, st: 3, t: 'police', own: true, note: 'Markas Komando Polres Metro Jakarta Barat (Jl. Letjen S. Parman No. 31, Slipi): sayap depan Satreskrim 4 lantai krem-putih berfasi kuning + kanopi lengkung putih & menara utama Mako 10 lantai perak-biru.' },
  w122152161: { n: 'PT PLN (Persero) · Pusat Enjiniring Ketenagalistrikan (PUSENLIS)', h: 22, st: 3, t: 'office', own: true, note: 'Kantor Pusat Enjiniring Ketenagalistrikan PT PLN (Persero), Jl. KS Tubun I No. 2, Kota Bambu Selatan: 5 lantai (OSM; tender PLN 2018 menyebut Lantai 5 Sayap Barat), fasad putih berpita jendela horizontal, atap metal biru di sayap utara. Tinggi 22 m adalah perkiraan dari jumlah lantai.' },
  w495395080: { n: 'Pos Pemadam Kebakaran Kota Bambu Selatan', h: 7.6, st: 3, t: 'fire_station', own: true, note: 'Pos pemadam kebakaran 2 lantai (Jl. KS Tubun I No. 5): tiga bay truk terbuka menghadap timur berkolom merah, atap limasan terakota, tandon air di menara baja merah (Street View April 2025).' },
  w495395308: { n: 'Hall Futsal (tanpa nama di OSM)', h: 9.5, st: 3, t: 'sports_centre', own: true, note: 'Hall futsal terbuka rangka baja beratap metal di Jl. KS Tubun I (Street View April 2025), bersebelahan dengan Liga Futsal Sani. Tinggi bubungan 9,5 m adalah perkiraan.' },
  w121239712: { n: 'UPDL Jakarta · PLN Corporate University', h: 24, st: 3, t: 'college', own: true, note: 'Unit Pelaksana Pendidikan dan Pelatihan (UPDL) Jakarta — PLN Corporate University (Jl. Letjen S. Parman No. 27 / Jl. Anggrek Garuda, Slipi).' },
  w155112811: { n: 'Dinas Pertamanan & Hutan Kota Provinsi DKI Jakarta', h: 18, st: 3, t: 'government_office', own: true, note: 'Kantor Dinas Pertamanan dan Hutan Kota Provinsi DKI Jakarta (Jl. Aipda KS Tubun No. 1, Petamburan): fasad biofilik putih-kayu berbalkon tanaman rimbun & atap terakota.' },
  w120910680: { n: 'Pasar Slipi (Perumda Pasar Jaya)', h: 14, st: 3, t: 'commercial', own: true, note: 'Pasar Slipi Perumda Pasar Jaya (Jl. Brigjen Katamso / Anggrek Garuda): gedung pasar tradisional-modern beratap monitor ventilasi & fasad oranye-toska.' },
  w315562271: { n: 'Pasar Pintu Air Petamburan', h: 12, st: 3, t: 'commercial', own: true, note: 'Pasar Pintu Air Petamburan (sebelah Rusun Petamburan & Banjir Kanal Barat).' },
  w155110132: { n: 'Pasar Lontar Kebon Melati', h: 11, st: 3, t: 'commercial', own: true, note: 'Pasar Lontar Kebon Melati (Jl. Sabeni / Lontar Atas, Tanah Abang).' },
  w500037697: { n: 'Rumah Susun Petamburan · Blok A', h: 20, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta (koridor balkon terbuka & inti tangga warna pastel).' },
  w500037698: { n: 'Rumah Susun Petamburan · Blok B', h: 20, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta.' },
  w500037699: { n: 'Rumah Susun Petamburan · Blok C', h: 20, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta.' },
  w500037700: { n: 'Rumah Susun Petamburan · Blok D', h: 20, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta.' },
  w500037701: { n: 'Rumah Susun Petamburan · Blok E', h: 20, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta.' },
  w500037702: { n: 'Rumah Susun Petamburan · Blok F', h: 16, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Petamburan Pemprov DKI Jakarta.' },
  w496830040: { n: 'Lapangan Olahraga Rumah Susun Petamburan', h: 1, st: 3, t: 'pitch', own: true, note: 'Lapangan basket & futsal komunitas warga Rumah Susun Petamburan.' },
  w155115834: { n: 'Rumah Susun Bendungan Hilir II', h: 38, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Bendungan Hilir II (11 lantai, Pejompongan / Jl. Penjernihan).' },
  w122152099: { n: 'Politeknik STIA LAN Jakarta', h: 22, st: 3, t: 'college', own: true, note: 'Kampus Politeknik STIA LAN Jakarta (Lembaga Administrasi Negara RI, Jl. Administrasi II Pejompongan): gedung kampus klasik-modern putih-navy beratap limasan terakota.' },
  w155112815: { n: 'Graha Wisesa · LAN RI Pejompongan', h: 20, st: 3, t: 'government_office', own: true, note: 'Gedung Graha Wisesa Lembaga Administrasi Negara RI (Pejompongan, Jakarta Pusat).' },
  w496829943: { n: 'Balai Bahasa & Kompleks LAN Pejompongan', h: 14, st: 3, t: 'government_office', own: true, note: 'Balai Bahasa & perkantoran Lembaga Administrasi Negara Pejompongan.' },
  w496829676: { n: 'GBI Petamburan', h: 16, st: 3, t: 'church', own: true, note: 'Gereja Bethel Indonesia (GBI) Petamburan (Jl. KS Tubun / Jl. Petamburan IV).' },
  w496829688: { n: 'Sekolah Tinggi Teologi (STT) Bethel Indonesia', h: 18, st: 3, t: 'college', own: true, note: 'Kampus STT Bethel Indonesia Petamburan: gedung akademik krem-putih berjendela vertikal & atap terakota.' },
  w156918903: { n: 'Kompleks PT Saltek · Kota Bambu Selatan', h: 18, st: 3, t: 'commercial', own: true, note: 'Kompleks niaga & gudang modern PT Saltek di sisi utara Jl. Brigjen Katamso / Slipi I.' },
  w156919180: { n: 'RS Patria IKKT Slipi', h: 18, st: 3, t: 'hospital', own: true, note: 'Rumah Sakit Patria IKKT (Jl. Cendrawasih No. 1, Komplek Kemhan Slipi): fasilitas medis putih-hijau medis modern.' },
  w122159982: { n: 'Pusdiklat BNI Pejompongan', h: 22, st: 3, t: 'office', own: true, note: 'BNI Corporate University / Pusdiklat BNI Pejompongan: fasad korporat toska-oranye khas BNI.' },
  w487352808: { n: 'SMP & SMA Regina Pacis Jakarta', h: 16, st: 3, t: 'school', own: true, note: 'Kompleks Pendidikan Katolik SMP & SMA Regina Pacis Jakarta (Palmerah / Slipi): bangunan sekolah putih-krem 4 lantai beratap terakota.' },
  /* ===== KORIDOR BARAT LAUT: ITC ROXY MAS – KOMPLEKS NIAGA ROXY MAS – ROXY SQUARE – RS SUMBER WARAS – UNTAR KAMPUS 1 – HALTE GROGOL REFORMASI – GRAND TROPIC – TOMANG UTARA (TERVERIFIKASI FOTO REFERENSI) ===== */
  w498780229: { n: 'Kompleks Niaga Roxy Mas · Blok C1–C2', h: 14, st: 3, t: 'commercial', own: true, note: 'Deretan ruko niaga 4 lantai Kompleks ITC Roxy Mas: pusat grosir aksesoris ponsel, servis gadget, & gerai operator.' },
  w498780255: { n: 'Kompleks Niaga Roxy Mas · Blok D1–D2', h: 14, st: 3, t: 'commercial', own: true, note: 'Kompleks Ruko Niaga Roxy Mas Blok D: shophouse elektronik berkanopi biru & papan gerai telekomunikasi.' },
  w498780228: { n: 'Kompleks Niaga Roxy Mas · Blok B', h: 12, st: 3, t: 'commercial', own: true, note: 'Kompleks Ruko Niaga Roxy Mas Blok B di sisi selatan-timur ITC Roxy Mas.' },
  w498780358: { n: 'Kompleks Niaga Roxy Mas · Blok E Barat', h: 14, st: 3, t: 'commercial', own: true, note: 'Ruko perniagaan Jl. KH Hasyim Ashari sisi barat ITC Roxy Mas (dekat Flyover Roxy).' },
  w498780394: { n: 'Kompleks Niaga Roxy Mas · Blok E Depan', h: 16, st: 3, t: 'commercial', own: true, note: 'Ruko 4 lantai menghadap Flyover Roxy & Jl. KH Hasyim Ashari.' },
  w498735825: { n: 'Xiaomi Exclusive Service Center · Ruko Niaga Roxy Mas', h: 14, st: 3, t: 'commercial', own: true, note: 'Kompleks Ruko Niaga Blok A1 sisi timur ITC Roxy Mas (Xiaomi Exclusive Service Center & gerai aksesoris ponsel).' },
  w498735821: { n: 'Ruko Roxy Mas Timur · Blok A2', h: 14, st: 3, t: 'commercial', own: true, note: 'Ruko niaga elektronik Jl. KH Hasyim Ashari sisi timur.' },
  w498735818: { n: 'Ruko Roxy Mas Timur · Blok A3', h: 12, st: 3, t: 'commercial', own: true, note: 'Ruko komersial & kuliner dekat jembatan Banjir Kanal Barat Roxy.' },
  w498735793: { n: 'Bank BRI Jakarta Roxy Office Branch', h: 22, st: 3, t: 'office', own: true, note: 'Kantor Cabang Bank BRI Jakarta Roxy 6 lantai di Jl. KH Hasyim Ashari berfasad kaca biru korporat & huruf timbul 3D BRI.' },
  w492482608: { n: 'Masjid Jami Ar-Rahmat (Roxy Mas)', h: 12, st: 3, t: 'mosque', own: true, note: 'Masjid Jami Ar-Rahmat sisi timur Roxy Mas berkubah hijau zamrud, jendela lengkung Islami & halaman teduh.' },
  w121716531: { n: 'Rumah Sakit Sumber Waras · Gedung Utama', h: 24, st: 3, t: 'hospital', own: true, note: 'Rumah Sakit Sumber Waras (Jl. Kyai Tapa No. 1, Grogol, sejak 1962): gedung rumah sakit ikonik berkanopi kantilever putih lebar di atas pilar bundar krem-kuning, atap limasan terakota cerah, & papan atap hijau zamrud RUMAH SAKIT SUMBER WARAS HOSPITAL.' },
  w519523081: { n: 'RS Sumber Waras · Gedung Poliklinik & Drop-Off Utama', h: 16, st: 3, t: 'hospital', own: true, note: 'Gedung Poliklinik, Lobi Utama & IGD 24 Jam RS Sumber Waras berkanopi kantilever putih panjang, deretan pilar krem-kuning, & papan atap hijau zamrud.' },
  w519523080: { n: 'RS Sumber Waras · Sayap IGD & Diagnostik', h: 14, st: 3, t: 'hospital', own: true, note: 'Sayap Instalasi Gawat Darurat (IGD) & Radiologi RS Sumber Waras menghadap Jl. Kyai Tapa.' },
  w519523085: { n: 'RS Sumber Waras · Paviliun Rawat Inap Timur', h: 16, st: 3, t: 'hospital', own: true, note: 'Paviliun Rawat Inap sisi timur Kompleks RS Sumber Waras beratap perisai terakota & selasar penghubung teduh.' },
  w518483334: { n: 'RS Sumber Waras · Gedung Keperawatan & Farmasi', h: 12, st: 3, t: 'hospital', own: true, note: 'Gedung Farmasi & Keperawatan RS Sumber Waras.' },
  w519523090: { n: 'RS Sumber Waras · Sayap Medis Tengah', h: 12, st: 3, t: 'hospital', own: true, note: 'Sayap Medis & Laboratorium Kompleks RS Sumber Waras.' },
  w519523105: { n: 'RS Sumber Waras · Paviliun Selatan A', h: 12, st: 3, t: 'hospital', own: true, note: 'Paviliun Rawat Inap Selatan Kompleks RS Sumber Waras.' },
  w518483335: { n: 'RS Sumber Waras · Paviliun Selatan B', h: 12, st: 3, t: 'hospital', own: true, note: 'Paviliun Penunjang Medis & Akademi Keperawatan Sumber Waras.' },
  w518483242: { n: 'Universitas Tarumanagara (UNTAR) · Gedung Utama (Main Building)', h: 74, st: 3, t: 'university', own: true, note: 'Gedung Utama Universitas Tarumanagara Kampus 1 (21 lantai, sudut Jl. Letjen S. Parman No. 1): menara kaca biru kobalt dengan 4 sky-box reses 3-lantai berbingkai putih, menara tangga louver, sayap layar travertine putih miring berlogo resmi segilima UNTAR, & huruf timbul 3D UNTAR.' },
  w518483241: { n: 'Universitas Tarumanagara (UNTAR) · Gedung M & Graha Swara', h: 36, st: 3, t: 'university', own: true, note: 'Gedung M & Auditorium Graha Swara UNTAR Kampus 1 (8 lantai): kantor rektorat, admisi, & concert hall utama dengan pilaster vertikal putih-biru & drop-off utara.' },
  w518483240: { n: 'Universitas Tarumanagara (UNTAR) · Gedung P (Hall & Parkir Akademik)', h: 26, st: 3, t: 'university', own: true, note: 'Gedung P UNTAR Kampus 1 (6 lantai, menghadap Jl. Taman S. Parman): fasad sirip vertikal beton putih-abu beraksen biru dengan atap lengkung/pelana metal biru-slate ikonik.' },
  w518483239: { n: 'Universitas Tarumanagara (UNTAR) · Gedung J & L (FK & Teknik)', h: 34, st: 3, t: 'university', own: true, note: 'Gedung J & L UNTAR Kampus 1 (8 lantai, FK UNTAR & Teknik): kompleks U berhalaman tengah dengan kolonade putih modern-klasik & pediment segitiga berlogo resmi UNTAR.' },
  w518483236: { n: 'Universitas Tarumanagara (UNTAR) · Gedung K (Fakultas & Studio)', h: 32, st: 3, t: 'university', own: true, note: 'Gedung K UNTAR Kampus 1 (8 lantai): blok penghubung ber-brise-soleil putih-biru yang terhubung skybridge ke Gedung J/L & Gedung R.' },
  w518483234: { n: 'Universitas Tarumanagara (UNTAR) · Gedung R (Sayap Timur)', h: 38, st: 3, t: 'university', own: true, note: 'Gedung R UNTAR Kampus 1 (9 lantai, sayap timur melengkung): menara fakultas berkaca biru reses & sirip vertikal putih mengikuti kurva jalan akses timur.' },
  w121716554: { n: 'Grand Tropic Suites Hotel Jakarta', h: 88, st: 3, t: 'hotel', own: true, note: 'Grand Tropic Suites\' Hotel (Jl. Letjen S. Parman Kav. 3, Slipi–Grogol): menara kembar putih murni 24 lantai berprofil oktagonal bertingkat dengan teras sky-garden kantilever berlis merah marun penuh pohon palem tropis, pergola atap putih, kolam laguna resort, & papan neon emas GRAND TROPIC.' },
  w1284871161: { n: 'Halte TransJakarta Grogol Reformasi', h: 7.5, st: 3, t: 'transportation', own: true, note: 'Halte BRT TransJakarta Grogol Reformasi (eks Grogol 2, Koridor 3, 8, & 9): halte revitalisasi modern berfasad arang-hitam & panel ACP krem-sage, huruf timbul berpendar JakLingko · transjakarta · BRT · 9/20 · Grogol Reformasi, JPO tabung kaca panjang, & menara BTS.' },
  w156926483: { n: 'Apartemen Gloria (Menara Gloria)', h: 56, st: 3, t: 'apartments', own: true, note: 'Apartemen Gloria (16 lantai, Jl. Kyai Tapa, Grogol): menara hunian krem-putih berbalkon bertingkat & mahkota terakota.' },
  w156926456: { n: 'Plaza Toyota Kyai Tapa', h: 17, st: 3, t: 'commercial', own: true, note: 'Dealer Toyota dengan parkir atap (Street View Apr 2025, satelit 2026); OSM masih mencatat BNI 46.' },
  w518483324: { n: 'Bank Mandiri Kyai Tapa', h: 18, st: 3, t: 'bank', own: true, note: 'Kantor Bank Mandiri di Jl. Kyai Tapa, Grogol.' },
  w156926464: { n: 'PLN Kyai Tapa', h: 14, st: 3, t: 'office', own: true, note: 'Kantor PLN di Jl. Kyai Tapa, Grogol.' },
  w156926466: { n: 'Menara PPEI · Kementerian Perdagangan RI', h: 38, st: 3, t: 'government_office', own: true, note: 'Menara Balai Besar Pendidikan dan Pelatihan Ekspor Indonesia (PPEI, Kementerian Perdagangan RI, Jl. Letjen S. Parman No. 112): menara diklat 10 lantai berfasad kaca biru-abu & sirip beton putih.' },
  w156926462: { n: 'Balai Besar PPEI · Gedung Auditorium & Diklat Kemendag', h: 15, st: 3, t: 'government_office', own: true, note: 'Gedung Auditorium & Pelatihan Balai Besar PPEI Kementerian Perdagangan RI (Jl. Letjen S. Parman).' },
  w518483317: { n: 'Kantor Dinas Kependudukan & Pencatatan Sipil (Dukcapil) DKI Jakarta', h: 24, st: 3, t: 'government_office', own: true, note: 'Kantor Dinas Kependudukan dan Pencatatan Sipil Provinsi DKI Jakarta (Jl. Letjen S. Parman No. 7, Grogol): gedung pelayanan publik 6 lantai putih-abu berkisi horizontal & portiko pelayanan.' },
  w162934217: { n: 'Masjid Al-Muhtadin Tomang', h: 15, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Muhtadin Tomang (Jl. Tomang Tinggi / Taman S. Parman): masjid lingkungan besar berkubah hijau zamrud beriga, galeri lengkung putih, & menara azan ramping.' },
  w492106148: { n: 'SMA Negeri 25 Jakarta', h: 10.8, st: 3, t: 'school', own: true, note: 'SMA Negeri 25 Jakarta (Jl. A.M. Sangaji No. 22–24, Petojo Utara): sayap sekolah negeri L-shaped 3 lantai, fasad courtyard oranye-biru, koridor hijau, atap genteng terakota gelap, half-court basket sempit, garden pocket, kanopi motor, dan gerbang hijau-kuning.' },
  w518483332: { n: 'Gereja HKBP Petojo / Grogol', h: 12, st: 3, t: 'church', own: true, note: 'Huria Kristen Batak Protestan (HKBP) Resort Petojo (Jl. Kyai Tapa, Grogol): gereja beratap pelana tinggi terakota, menara lonceng salib putih, & kaca patri.' },
  /* Koridor Jl. Arjuna Utara & Jl. Arjuna Selatan (VERIFIED Google Maps 18z/19z & Street View Apr–Mei 2025) */
  w156918981: { n: 'Hotel Mega Anggrek · Sayap Barat', h: 21, st: 3, t: 'hotel', own: true, note: 'Hotel Mega Anggrek & Convention (Jl. Arjuna Selatan No. 4, Kemanggisan): sayap barat 6 lantai berplaster krem dengan courtyard dalam & atap limasan piramida.' },
  w156917674: { n: 'Hotel Mega Anggrek · Sayap Timur & Convention', h: 21, st: 3, t: 'hotel', own: true, note: 'Hotel Mega Anggrek & Convention (Jl. Arjuna Selatan No. 4, Kemanggisan): sayap timur 6 lantai berplaster krem, atap limasan piramida, pagar besi tempa & papan HOTEL MEGA ANGGREK.' },
  w156917691: { n: 'PT Pupuk Indonesia (Persero) · Gedung Pusri', h: 28, st: 3, t: 'office', own: true, note: 'PT Pupuk Indonesia (Persero) / Gedung Pusri (Jl. Taman Anggrek / Jl. Arjuna Selatan): menara 8 lantai modernis abu-abu arang ber-sirip vertikal rapat, pos jaga putih kantilever, & lapangan parkir timur.' },
  w1543953339: { n: 'PT Pupuk Indonesia · Podium & Annex Selatan', h: 11.5, st: 3, t: 'office', note: 'Sayap podium 3 lantai & gedung penunjang selatan PT Pupuk Indonesia (Persero).' },
  w500617446: { n: 'Annex Parkir Timur PT Pupuk Indonesia', h: 5.5, st: 2, t: 'commercial', note: 'Bangunan penunjang beratap datar rendah di sisi timur lapangan parkir PT Pupuk Indonesia.' },
  w156921639: { n: 'Komplek Bank Indonesia (BI) Kemanggisan · Blok Utara', h: 8.5, st: 1, rf: 1, t: 'residential', note: 'Deret rumah dinas 2 lantai beratap genteng terakota Komplek Bank Indonesia Kemanggisan (Jl. Arjuna Selatan).' },
  w500829925: { n: 'Komplek Bank Indonesia (BI) Kemanggisan · Blok Tengah', h: 8.5, st: 1, rf: 1, t: 'residential', note: 'Deret rumah dinas 2 lantai beratap genteng terakota Komplek Bank Indonesia Kemanggisan.' },
  w1037289800: { n: 'Komplek Bank Indonesia (BI) Kemanggisan · Blok Timur', h: 8.5, st: 1, rf: 1, t: 'residential', note: 'Deret rumah dinas 2 lantai beratap genteng terakota Komplek Bank Indonesia Kemanggisan.' },
  w514054339: { n: 'Xcite Padel Hall · Jl. Arjuna Utara', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Xcite Padel Hall (Jl. Arjuna Utara / Jl. Tg. Duren Raya Lama): hall olahraga indoor beratap pelana putih terang membentang utara-selatan.' },
  w1210306352: { n: 'Kompleks Pergudangan & Niaga 5-Bay Tanjung Duren Selatan', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Kompleks pergudangan/niaga 5-bay beratap logam perak-putih bergelombang (terverifikasi Google Maps z19 utara Jl. Arjuna Utara).' },
  w521154276: { n: 'Sayap Timur Kompleks 5-Bay Tanjung Duren Selatan', h: 8.5, st: 3, t: 'commercial', own: true, note: 'Sayap timur kompleks 5-bay beratap pelana perak-putih.' },
  w521154248: { n: 'PT Adimix RMC Indonesia · Plant Tomang', h: 9.0, st: 2, t: 'industrial', note: 'Gudang & fasilitas operasional PT Adimix RMC Indonesia Plant Tomang (Jl. Arjuna Utara).' },
  w521154252: { n: 'PT Adimix RMC Indonesia · Hanggar Utara', h: 10.5, st: 2, t: 'industrial', note: 'Bangunan operasional utara PT Adimix RMC Indonesia Plant Tomang.' },
  /* Landmark Terverifikasi Zona A (Tanjung Duren Selatan) & Zona B (Kemanggisan / Kompleks Setneg RI / DPP Golkar / Komplek BI / ERHA / Shell) — Google Maps z19/z20 + Street View Apr 2025 */
  w1319706063: { n: 'Shell Select · SPBU Shell Kemanggisan-1', h: 5.2, st: 3, t: 'commercial', own: true, note: 'Gerai Shell Select di sisi belakang utara SPBU Shell Kemanggisan-1 (dibangun terpadu dalam spbu-pertamina-sim.js).' },
  w494108449:  { n: 'ERHA Central Kemanggisan', h: 10.5, st: 3, t: 'clinic', own: true, note: 'ERHA Central (Jl. Kemanggisan Utama Raya, Street View Nov 2024): fasad matte abu-arang gelap, kanopi kaca, & huruf putih ERHA Central.' },
  w505188143:  { n: 'Kompleks Setneg RI Slipi · Paviliun Silang Selatan', h: 11.5, st: 3, t: 'government_office', own: true, note: 'Paviliun silang selatan Kompleks Kementerian Sekretariat Negara RI Slipi (Jl. Taman Anggrek): fasad krem institusional & atap perisai arang gelap.' },
  w505188142:  { n: 'Kompleks Setneg RI Slipi · Paviliun Silang Tengah', h: 11.5, st: 3, t: 'government_office', own: true, note: 'Paviliun silang tengah Kompleks Kementerian Sekretariat Negara RI Slipi di sepanjang taman hijau Jl. Taman Anggrek.' },
  w506376008:  { n: 'Kompleks Setneg RI Slipi · Balai Utara', h: 10.0, st: 3, t: 'government_office', own: true, note: 'Balai & paviliun utara Kompleks Setneg RI Slipi beratap genteng merah bertingkat & koloni putih.' },
  w156917702:  { n: 'Flat Wing Kompleks Setneg RI Slipi', h: 12.6, st: 3, t: 'residential', own: true, note: 'Flat Wing Kompleks Setneg Slipi (w156917702, Google Maps z20): rumah susun dinas 4 lantai berplaster krem, koridor balkon, & atap limasan perak-abu.' },
  w1331903094: { n: 'DPP Partai Golkar · Gedung Utama', h: 15.5, st: 3, t: 'government_office', own: true, note: 'Markas Besar DPP Partai Golkar (Jl. Anggrek Neli Murni, Street View Apr 2025): gedung utama 4 lantai bermahkota parapet kuning Golkar & pita kaca.' },
  w500599399:  { n: 'Graha Karya Bakti · DPP Partai Golkar', h: 11.5, st: 3, t: 'office', own: true, note: 'Graha Karya Bakti kompleks DPP Partai Golkar dekat gerbang selatan Jl. Anggrek Neli Murni.' },
  w500599448:  { n: 'Masjid Ainul Hikmah · DPP Partai Golkar', h: 10.5, st: 3, t: 'mosque', own: true, note: 'Masjid Ainul Hikmah (arsitek Her Pramtama, 2021): massa persegi modern dikelilingi pilar marmer krem-kuning bergaya akar beringin.' },
  w156921628:  { n: 'GOR Sasana Krida · Komplek BI Kemanggisan', h: 8.8, st: 3, t: 'sports_centre', own: true, note: 'Gedung Olahraga Sasana Krida (Komplek BI Kemanggisan): hall pelana perak-putih, lapangan tenis biru berbingkai hijau & lapangan basket.' },
  w514712502:  { n: 'Gedung Data Tomang · Pengairan Tennis Courts', h: 9.2, st: 3, t: 'government_office', own: true, note: 'Gedung Data Tomang (Tanjung Duren Selatan): aula pelana cokelat tua, pelataran parkir aspal & Pengairan Tennis Courts di selatannya.' },
  /* Full-District Tanah Abang Bespoke Revamp (Zones 1, 2, 3, 5, 6, 7 & 8 — tanah-abang-district.js) */
  w491571607:  { n: 'Bank Mandiri · KC Tanah Abang', h: 15, st: 3, t: 'bank', own: true, note: 'Bank Mandiri KC Tanah Abang (Jl. Fachrudin): gedung perbankan 4 lantai biru dongker & pita emas.' },
  w121706043:  { n: 'Plaza Djayanti', h: 19, st: 3, t: 'commercial', own: true, note: 'Plaza Djayanti pusat tekstil & konveksi Tanah Abang.' },
  w155111925:  { n: 'Expedisi Tekstil Tanah Abang', h: 18, st: 3, t: 'commercial', own: true, note: 'Hub logistik & ekspedisi kargo tekstil Tanah Abang (Jl. Fachrudin / Kampung Bali).' },
  w155111924:  { n: 'Pusat Otomotif Ex-Onderdil Tanah Abang', h: 11, st: 3, t: 'commercial', own: true, note: 'Paviliun niaga beratap pelana ganda berventilasi di utara Pasar Tanah Abang.' },
  w491571551:  { n: 'Kantor Kelurahan Kampung Bali', h: 12, st: 3, t: 'government_office', own: true, note: 'Kantor Kelurahan Kampung Bali, Kecamatan Tanah Abang, DKI Jakarta.' },
  w497538183:  { n: 'Blok Niaga Jatibaru Utara', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung grosir tekstil koridor Jatibaru–Tanah Abang.' },
  w497538199:  { n: 'Blok Niaga Jatibaru Tengah A', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung grosir tekstil koridor Jatibaru–Tanah Abang.' },
  w497538202:  { n: 'Blok Niaga Jatibaru Tengah B', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung grosir tekstil koridor Jatibaru–Tanah Abang.' },
  w497539338:  { n: 'Blok Niaga Jatibaru Selatan', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung grosir tekstil koridor Jatibaru–Tanah Abang.' },
  w495306396:  { n: 'Blok Niaga Blok G Timur', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung komersial timur Pasar Tanah Abang Blok G.' },
  w675978270:  { n: 'Blok Komersial KS Tubun Petamburan', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung komersial tepi Jl. KS Tubun, Tanah Abang.' },
  w492945012:  { n: 'RSUD Tanah Abang', h: 16, st: 3, t: 'hospital', own: true, note: 'Rumah Sakit Umum Daerah Kecamatan Tanah Abang (Jl. KH Mas Mansyur): fasad putih-toska & portiko IGD 24 Jam.' },
  w492945011:  { n: 'Kantor Kelurahan Kebon Kacang', h: 11, st: 3, t: 'government_office', own: true, note: 'Kantor Kelurahan Kebon Kacang, Kecamatan Tanah Abang.' },
  w492944987:  { n: 'Institut Agama Islam Jamiat Kheir', h: 11, st: 3, t: 'university', own: true, note: 'Perguruan Islam historis Jamiat Kheir (est. 1901, Jl. KH Mas Mansyur).' },
  w291628948:  { n: 'SMP Jamiat Kheir', h: 13, st: 3, t: 'school', own: true, note: 'SMP Jamiat Kheir Kebon Kacang, Tanah Abang.' },
  w497066159:  { n: 'Rusun Kebon Kacang · Blok A', h: 21, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Kebon Kacang / Tanah Abang Blok A (Jl. KH Mas Mansyur).' },
  w497066154:  { n: 'Rusun Kebon Kacang · Blok B', h: 21, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Kebon Kacang / Tanah Abang Blok B.' },
  w497066157:  { n: 'Rusun Kebon Kacang · Blok C', h: 16.5, st: 3, t: 'apartments', own: true, note: 'Rumah Susun Kebon Kacang / Tanah Abang Blok C.' },
  w155110269:  { n: 'Hotel Nusantara Tanah Abang', h: 15, st: 3, t: 'hotel', own: true, note: 'Hotel Nusantara Jl. KH Mas Mansyur, Tanah Abang.' },
  w494044848:  { n: 'Shalva Hotel Kebon Kacang', h: 16, st: 3, t: 'hotel', own: true, note: 'Shalva Hotel Jakarta, Kebon Kacang.' },
  w155106930:  { n: 'Bank Maluku Malut · Cabang Jakarta', h: 31.5, st: 3, t: 'bank', own: true, note: 'Gedung Bank Maluku Malut Cabang Jakarta, Kebon Kacang.' },
  w492945014:  { n: 'Masjid Said Naum', h: 16, st: 3, t: 'mosque', own: true, note: 'Masjid Said Naum Kebon Kacang (pemenang Aga Khan Award for Architecture): atap tajug/joglo 3 tingkat genteng terakota & menara bata.' },
  w492944990:  { n: 'TKIT Said Naum', h: 7.5, st: 3, t: 'school', own: true, note: 'TKIT Kompleks Pendidikan Islam Said Naum Kebon Kacang.' },
  w492944991:  { n: 'SMK Islam Said Naum', h: 9.5, st: 3, t: 'school', own: true, note: 'SMK Islam Kompleks Pendidikan Said Naum Kebon Kacang.' },
  w492944992:  { n: 'SMPIT Said Naum', h: 9.5, st: 3, t: 'school', own: true, note: 'SMPIT Kompleks Pendidikan Said Naum Kebon Kacang.' },
  w492944993:  { n: 'SDIT Said Naum', h: 9.5, st: 3, t: 'school', own: true, note: 'SDIT Kompleks Pendidikan Said Naum Kebon Kacang.' },
  w492944994:  { n: 'SMA Islam Said Naum', h: 9.5, st: 3, t: 'school', own: true, note: 'SMA Islam Kompleks Pendidikan Said Naum Kebon Kacang.' },
  w497066199:  { n: 'Wisma Raudhah', h: 12, st: 3, t: 'hotel', own: true, note: 'Wisma Raudhah Kebon Kacang, Tanah Abang.' },
  w497582366:  { n: 'Pasar Lontar Kebon Melati · Sayap Timur', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Sayap timur Pasar Lontar Kebon Melati beratap monitor ventilasi baja.' },
  w492962101:  { n: 'Kantor Kelurahan Kebon Melati', h: 11, st: 3, t: 'government_office', own: true, note: 'Kantor Kelurahan Kebon Melati, Kecamatan Tanah Abang.' },
  w155102297:  { n: 'SDN Kebon Melati 01, 02 & 03 Pagi', h: 11, st: 3, t: 'school', own: true, note: 'Kompleks SDN Kebon Melati 01/02/03 Pagi, Tanah Abang.' },
  w155110126:  { n: 'Hotel Caravan Tanah Abang', h: 14, st: 3, t: 'hotel', own: true, note: 'Hotel Caravan Kebon Melati, Tanah Abang.' },
  w155105679:  { n: 'Masjid Al-Barkah Kebon Melati', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan Al-Barkah Kebon Melati.' },
  w155105680:  { n: 'Masjid Al Ikhlash Wal Maghfiroh', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan Al Ikhlash Wal Maghfiroh Kebon Melati.' },
  w162539987:  { n: 'Masjid Jami\' An-Ni\'mah', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Jami\' An-Ni\'mah Kebon Kacang.' },
  w491571687:  { n: 'Masjid Al Mu\'awanah', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Al Mu\'awanah Jatibaru / Kampung Bali.' },
  w491571544:  { n: 'Masjid Al-Falah', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Falah Kampung Bali, Tanah Abang.' },
  w155111933:  { n: 'Masjid Jami\' Quba', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Jami\' Quba Kampung Bali.' },
  w492962189:  { n: 'Masjid Al Islamiyyah', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Al Islamiyyah Kebon Melati.' },
  w491034907:  { n: 'Pusat Mode Tanah Abang (PMTA)', h: 24, st: 3, t: 'commercial', own: true, note: 'Pusat Mode Tanah Abang di sudut timur laut Simpang KH Wahid Hasyim.' },
  w155110262:  { n: 'Bank Central Asia · KCU Tanah Abang', h: 19, st: 3, t: 'bank', own: true, note: 'Gedung Bank BCA KCU Tanah Abang (Jl. KH Wahid Hasyim).' },
  w491571552:  { n: 'Bank Danamon · Wahid Hasyim', h: 25, st: 3, t: 'bank', own: true, note: 'Menara Bank Danamon Jl. KH Wahid Hasyim, Tanah Abang.' },
  w155110265:  { n: 'Juno Hotel Tanah Abang', h: 14, st: 3, t: 'hotel', own: true, note: 'Juno Hotel Jl. KH Wahid Hasyim, Tanah Abang.' },
  w495320568:  { n: 'Hotel Focus Kebon Kacang', h: 16, st: 3, t: 'hotel', own: true, note: 'Hotel Focus Kebon Kacang / Wahid Hasyim, Tanah Abang.' },
  w497054909:  { n: 'Wisma Davinci Sabrina 1', h: 21, st: 3, t: 'hotel', own: true, note: 'Wisma Davinci Sabrina 1 Kebon Kacang.' },
  w497054910:  { n: 'Wisma Davinci Sabrina 2', h: 18, st: 3, t: 'hotel', own: true, note: 'Wisma Davinci Sabrina 2 Kebon Kacang.' },
  w491571531:  { n: 'Kompleks Sekolah Kampung Bali', h: 11, st: 3, t: 'school', own: true, note: 'Kompleks gedung sekolah Kampung Bali, Tanah Abang.' },
  w491571527:  { n: 'SDN Kampung Bali 03 Pagi', h: 9.5, st: 3, t: 'school', own: true, note: 'SDN Kampung Bali 03 Pagi, Kecamatan Tanah Abang.' },
  /* Tanah Abang I–III, RS Budi Kemuliaan, Kali Cideng & Fachrudin North (owned by tanah-abang-district.js) */
  w497570470:  { n: 'RS Budi Kemuliaan · Gedung Utama', h: 24.5, st: 3, t: 'hospital', own: true, note: 'RS Budi Kemuliaan (est. 1917, Jl. Budi Kemuliaan No. 25): gedung utama 7 lantai berfasad putih-toska, kanopi IGD 24 Jam, & helipad atap.' },
  w497570471:  { n: 'RS Budi Kemuliaan · Sayap Timur', h: 14, st: 3, t: 'hospital', own: true, note: 'Sayap rawat jalan & poliklinik RS Budi Kemuliaan.' },
  w497570472:  { n: 'RS Budi Kemuliaan · Sayap Utara', h: 14, st: 3, t: 'hospital', own: true, note: 'Sayap medis utara RS Budi Kemuliaan.' },
  w497570473:  { n: 'RS Budi Kemuliaan · Sayap Rawat Inap', h: 14, st: 3, t: 'hospital', own: true, note: 'Gedung rawat inap RS Budi Kemuliaan.' },
  w497570558:  { n: 'Gedung Lembaga & Balai Tanah Abang Timur', h: 14, st: 3, t: 'government_office', own: true, note: 'Kompleks gedung institusional beratap limasan terakota dua susun & monitor clerestory di Jl. Tanah Abang Timur.' },
  r9117637:    { n: 'Kompleks Halaman Dalam Tanah Abang Timur', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Gedung ber-courtyard terbuka tengah beratap genteng pelana mengelilingi taman dalam.' },
  w497570556:  { n: 'Sekolah Tanah Abang Timur', h: 9.5, st: 3, t: 'school', own: true, note: 'Gedung sekolah beratap perisai terakota di koridor Tanah Abang Timur.' },
  w155110863:  { n: 'SD Negeri Petojo Selatan 01', h: 10.5, st: 3, t: 'school', own: true, note: 'SD Negeri Petojo Selatan 01, Gambir / Tanah Abang I–III.' },
  w155110865:  { n: 'SMP Negeri 94 Jakarta', h: 10.5, st: 3, t: 'school', own: true, note: 'SMP Negeri 94 Jakarta, Petojo Selatan.' },
  w497048607:  { n: 'Gedung Sekolah Kampung Bali Timur', h: 9.5, st: 3, t: 'school', own: true, note: 'Sayap gedung sekolah di Kampung Bali Timur.' },
  w497570567:  { n: 'Gedung Perbankan Abdul Muis', h: 31.5, st: 3, t: 'bank', own: true, note: 'Menara perkantoran & perbankan di koridor Jl. Abdul Muis / Tanah Abang Timur.' },
  w655652497:  { n: 'Gedung Perkantoran Budi Kemuliaan', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Budi Kemuliaan.' },
  w497570559:  { n: 'Gedung Perkantoran Tanah Abang Timur A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Tanah Abang Timur.' },
  w497570560:  { n: 'Gedung Perkantoran Tanah Abang Timur B', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Tanah Abang Timur.' },
  w497570563:  { n: 'Gedung Perkantoran Tanah Abang Timur C', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Tanah Abang Timur.' },
  w497570483:  { n: 'Gedung Perkantoran Abdul Muis Selatan', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran sisi barat Jl. Abdul Muis.' },
  w155111946:  { n: 'Gedung Sakura Tanah Abang', h: 21, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Sakura Jl. Hati Suci, Tanah Abang.' },
  w155115578:  { n: 'Masjid Ar-Rahmah Tanah Abang Timur', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Ar-Rahmah tepi Kali Cideng, Tanah Abang Timur.' },
  w491544393:  { n: 'Menara Niaga Tanah Abang II', h: 31.5, st: 3, t: 'commercial', own: true, note: 'Menara perkantoran 9 lantai kaca-granit di koridor Jl. Tanah Abang II–III.' },
  w491544394:  { n: 'Gedung Niaga Tanah Abang II', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial beratap monitor di utara Bank Sinarmas.' },
  w121706065:  { n: 'Gedung Sinar Mas Group Tanah Abang', h: 14, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Sinar Mas Group Jl. Tanah Abang II–III.' },
  w497098768:  { n: 'Kompleks Niaga Fachrudin Utara A', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok niaga koridor Fachrudin / Tanah Abang III.' },
  w497098769:  { n: 'Kompleks Niaga Fachrudin Utara B', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok niaga koridor Fachrudin / Tanah Abang III.' },
  w497098770:  { n: 'Kompleks Niaga Fachrudin Utara C', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok niaga koridor Fachrudin / Tanah Abang III.' },
  w497098771:  { n: 'Kompleks Niaga Fachrudin Utara D', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok niaga koridor Fachrudin / Tanah Abang III.' },
  w121706056:  { n: 'Gedung Perkantoran Tanah Abang III', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Jl. Tanah Abang III.' },
  w506860885:  { n: 'Gedung Komersial Tanah Abang III Timur', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor Tanah Abang III.' },
  w491571549:  { n: 'Gereja Kristus Tuhan Tanah Abang', h: 14, st: 3, t: 'church', own: true, note: 'Gereja Kristus Tuhan Jl. Tanah Abang III beratap pelana curam, menara lonceng & salib emas.' },
  w491544399:  { n: 'Hotel Jati Tanah Abang', h: 14, st: 3, t: 'hotel', own: true, note: 'Hotel Jati koridor Jl. Tanah Abang III / Jatibaru.' },
  w491571542:  { n: 'Masjid Hasbiyallah Tanah Abang', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid Hasbiyallah kawasan Tanah Abang III.' },
  w491571528:  { n: 'SD Negeri Kampung Bali 01', h: 9.5, st: 3, t: 'school', own: true, note: 'SD Negeri Kampung Bali 01, Kecamatan Tanah Abang.' },
  w497105258:  { n: 'Gedung Komersial Fachrudin Barat', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung komersial sudut Jl. Fachrudin / Jl. Jatibaru Utara.' },
  w501956157:  { n: 'Gedung Niaga Cideng–Fachrudin', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor barat Jl. Fachrudin.' },
  w497048832:  { n: 'Gedung Niaga Tanah Rendah A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Rendah, Kampung Bali.' },
  w497048871:  { n: 'Gedung Layanan Warga Tanah Rendah', h: 7.5, st: 3, t: 'commercial', own: true, note: 'Bangunan beratap perisai terakota di Jl. Tanah Rendah.' },
  w491571765:  { n: 'Balai RW 05 Kampung Bali', h: 7, st: 3, t: 'community_group_office', own: true, note: 'Balai RW 05 Kelurahan Kampung Bali, Tanah Abang.' },
  /* Zone 11: Full Tanah Abang I–III, Gedung Sarana Jaya, Pompa Kali Cideng & Petojo Selatan (47 bespoke IDs, owned by tanah-abang-district.js) */
  w497547356:  { n: 'Gedung Sarana Jaya', h: 56, st: 3, t: 'commercial', own: true, note: 'Gedung Sarana Jaya (15 lantai, Jl. Budi Kemuliaan / Tanah Abang Timur): menara kaca tirai biru-perak ber-sirip vertikal, mahkota navy-emas & penthouse MEP.' },
  w499205079:  { n: 'Kantor Layanan Publik Jakarta Pusat', h: 24.5, st: 3, t: 'village_office', own: true, note: 'Gedung perkantoran layanan publik di Jl. Budi Kemuliaan.' },
  w497570479:  { n: 'Pompa Suku Dinas Tata Air Jakarta Pusat', h: 5.4, st: 3, t: 'pumping_station', own: true, note: 'Rumah Pompa pengendali banjir Dinas SDA DKI di tepi Kali Cideng / Kali Krukut.' },
  w313773340:  { n: 'Balai Niaga Tanah Abang Timur', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Paviliun niaga beratap perisai terakota di koridor Jl. Tanah Abang Timur.' },
  w497570463:  { n: 'Gedung Perkantoran Budi Kemuliaan Utara A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor utara RS Budi Kemuliaan.' },
  w497570464:  { n: 'Gedung Civic Budi Kemuliaan Utara B', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Bangunan institusional beratap limasan terakota utara RS Budi Kemuliaan.' },
  w497570465:  { n: 'Gedung Civic Budi Kemuliaan Utara C', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Bangunan institusional utara RS Budi Kemuliaan.' },
  w497570466:  { n: 'Gedung Perkantoran Budi Kemuliaan Utara D', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Budi Kemuliaan.' },
  w497570467:  { n: 'Gedung Civic Budi Kemuliaan Utara E', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Bangunan institusional utara RS Budi Kemuliaan.' },
  w497570468:  { n: 'Gedung Civic Budi Kemuliaan Utara F', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Bangunan institusional utara RS Budi Kemuliaan.' },
  w497570573:  { n: 'Gedung Niaga Tanah Abang Timur Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial tepi Jl. Tanah Abang Timur.' },
  w497547360:  { n: 'Kompleks Perkantoran Sarana Jaya Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Kompleks perkantoran utara Gedung Sarana Jaya.' },
  w497101087:  { n: 'Deretan Rukan Tanah Abang I', h: 14, st: 3, t: 'commercial', own: true, note: 'Deretan rukan koridor Jl. Tanah Abang I.' },
  w153748597:  { n: 'Sentra Kuliner & Rumah Makan Tanah Abang I', h: 14, st: 3, t: 'commercial', own: true, note: 'Sentra kuliner perkantoran Jl. Tanah Abang I.' },
  w497547367:  { n: 'Gedung Niaga Petojo Selatan A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Petojo Selatan.' },
  w497547377:  { n: 'Gedung Niaga Petojo Selatan B', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Petojo Selatan.' },
  w497547380:  { n: 'Gedung Niaga Petojo Selatan C', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Petojo Selatan.' },
  w497547387:  { n: 'Balai Warga Petojo Selatan A', h: 7.5, st: 3, t: 'government_office', own: true, note: 'Bangunan beratap perisai terakota Petojo Selatan.' },
  w497547392:  { n: 'Balai Warga Petojo Selatan B', h: 7.5, st: 3, t: 'government_office', own: true, note: 'Bangunan beratap perisai terakota Petojo Selatan.' },
  w497547399:  { n: 'Balai Warga Petojo Selatan C', h: 7.5, st: 3, t: 'government_office', own: true, note: 'Bangunan beratap perisai terakota Petojo Selatan.' },
  w155115587:  { n: 'Mushola Syuhada Petojo Selatan', h: 9.5, st: 3, t: 'mosque', own: true, note: 'Mushola Syuhada kawasan Tanah Abang I / Petojo Selatan.' },
  w155115577:  { n: 'Masjid An Nur Tanah Abang I', h: 10, st: 3, t: 'mosque', own: true, note: 'Masjid An Nur koridor Tanah Abang I / Cideng.' },
  w497101132:  { n: 'Gedung Koperasi Tanah Abang II', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial beratap limasan terakota Jl. Tanah Abang II.' },
  w497101121:  { n: 'Gedung Niaga Kembar Tanah Abang II', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial beratap limasan terakota Jl. Tanah Abang II.' },
  w491544396:  { n: 'Rukan Tanah Abang III Blok A', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok rukan komersial koridor Jl. Tanah Abang III.' },
  w491544402:  { n: 'Rukan Tanah Abang III Blok B', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok rukan komersial koridor Jl. Tanah Abang III.' },
  w491544384:  { n: 'Rukan Tanah Abang III Blok C', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok rukan komersial koridor Jl. Tanah Abang III.' },
  w491544385:  { n: 'Rukan Tanah Abang III Blok D', h: 14, st: 3, t: 'commercial', own: true, note: 'Blok rukan komersial koridor Jl. Tanah Abang III.' },
  w491544395:  { n: 'Gedung Komersial Tanah Abang III Barat', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor barat Jl. Tanah Abang III.' },
  w497098801:  { n: 'Gedung Yayasan Tanah Abang III', h: 8.5, st: 3, t: 'commercial', own: true, note: 'Bangunan beratap limasan koridor Jl. Tanah Abang III.' },
  w497105273:  { n: 'Gedung Niaga Jatibaru Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung niaga sudut Jl. Jatibaru / Tanah Abang III.' },
  w493653129:  { n: 'Gedung Komersial Tanah Abang II Barat A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang II Barat.' },
  w493653128:  { n: 'Gedung Komersial Tanah Abang II Barat B', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang II Barat.' },
  w493653127:  { n: 'Gedung Komersial Tanah Abang II Barat C', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang II Barat.' },
  w497101162:  { n: 'Gedung Perkantoran Tanah Abang II Timur A', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang II.' },
  w501879830:  { n: 'Gedung Perkantoran Tanah Abang II Timur B', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang II.' },
  w501879854:  { n: 'Gedung Perkantoran Tanah Abang II Timur C', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang II.' },
  w497101056:  { n: 'Gedung Perkantoran Tanah Abang II Timur D', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang II.' },
  w491544387:  { n: 'Gedung Niaga Tanah Abang III Tengah', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang III.' },
  w491544374:  { n: 'Balai Lingkungan Haji Hasbi A', h: 8.5, st: 3, t: 'commercial', own: true, note: 'Bangunan beratap perisai Jl. Haji Hasbi.' },
  w497105267:  { n: 'Balai Lingkungan Haji Hasbi B', h: 8.0, st: 3, t: 'commercial', own: true, note: 'Bangunan beratap perisai Jl. Haji Hasbi.' },
  w493653125:  { n: 'Gedung Perkantoran Cideng Timur', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Jl. Cideng Timur.' },
  w493653161:  { n: 'Gedung Niaga Cideng Timur Selatan', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung niaga Jl. Cideng Timur.' },
  w493652998:  { n: 'Gedung Niaga Cideng Timur Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung niaga Jl. Cideng Timur.' },
  w497101221:  { n: 'Gedung Komersial Tanah Abang I Tengah', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang I.' },
  w497101032:  { n: 'Gedung Komersial Petojo Selatan Utara', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Petojo Selatan.' },
  w497064960:  { n: 'Gedung Pendidikan & Layanan Tanah Abang I', h: 8.5, st: 3, t: 'school', own: true, note: 'Gedung layanan beratap perisai terakota di Tanah Abang I.' },
  /* Tanah Abang Extended Surroundings (Zones 12–15 — Verified via Google Maps Satellite & Street View!) */
  w28934538:   { n: 'Gedung Dinas Teknis Abdul Muis (BAPENDA DKI)', h: 52, st: 3, t: 'government', own: true, note: 'Jl. Abdul Muis No. 66: menara perkantoran Pemprov DKI berfasad ACP putih, pita kaca hijau-perunggu, porte-cochere travertine, monumen granit & pos jaga.' },
  w761841671:  { n: 'SPBU Pertamina COCO 31.102.02 Abdul Muis', h: 6.5, st: 3, t: 'fuel', own: true, note: 'Jl. Abdul Muis No. 59: SPBU Pertamina COCO lengkap kanopi merah-putih, Bright Store, SPKLU EV & docking NPC di spbu-pertamina-sim.js.' },
  w153748595:  { n: 'Bank Danamon Jakarta Abdul Muis', h: 22, st: 3, t: 'commercial', own: true, note: 'Jl. Abdul Muis No. 60: gedung kaca tirai biru-perak ber-mullion aluminium dengan aksen oranye-hijau Danamon.' },
  w496834882:  { n: 'Gedung Berca Hardayaperkasa', h: 20, st: 3, t: 'commercial', own: true, note: 'Jl. Abdul Muis No. 62: fasad batu krem 6 lantai, atrium kaca biru sentral, emblem bulat merah-putih BERCA di parapet.' },
  w153748598:  { n: 'BRI KC Jakarta Tanah Abang', h: 16.5, st: 3, t: 'commercial', own: true, note: 'Fasad ACP putih 4 lantai, atrium kaca biru tua sentral, fascia atap biru-oranye BANK BRI & pilar masuk granit merah-coklat.' },
  r7296736:    { n: 'Kompleks Sekolah Hati Suci (Cagar Budaya 1914)', h: 8.4, st: 3, t: 'school', own: true, note: 'Jl. Hati Suci No. 2: kompleks kolonial Indis cagar budaya 1929 berbentuk kuadrangel berhalaman dalam terbuka dengan lapangan olahraga & atap genteng terakota/abu.' },
  w497054895:  { n: 'Arthama Hotel Jakarta Wahid Hasyim', h: 34, st: 3, t: 'hotel', own: true, note: 'Jl. KH Wahid Hasyim No. 165–167: menara hotel 11 lantai berfasad ACP abu arang gelap, pita aksen oranye di atas podium 2 lantai & kanopi biru-emas.' },
  w492944996:  { n: 'Pasar Gandaria Kebon Kacang', h: 8.5, st: 3, t: 'commercial', own: true, note: 'Pasar Jaya tradisional berdenah persegi dengan atap clerestory abu terang dan kanopi keliling.' },
  w491571747:  { n: 'Pos Pemadam Kebakaran Tanah Abang 112', h: 8.2, st: 3, t: 'government', own: true, note: 'Pos Gulkarmat Jakarta Pusat berlapis putih-merah dengan 2 pintu garasi mobil pemadam & tiang bendera.' },
  w376203150:  { n: 'Green Apple Residence Kebon Sirih', h: 13.5, st: 3, t: 'apartments', own: true, note: 'Hunian residensial 4 lantai koridor Kebon Sirih.' },
  w494051916:  { n: 'Ana Hotel Jakarta', h: 15, st: 3, t: 'hotel', own: true, note: 'Hotel komersial koridor Kebon Kacang Raya.' },
  w494051917:  { n: 'Hotel Grand Picasso', h: 15, st: 3, t: 'hotel', own: true, note: 'Hotel butik Kebon Kacang / Thamrin.' },
  w494051900:  { n: 'Restoran Sederhana Kebon Kacang', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Rumah makan Padang beratap limasan koridor Kebon Kacang Raya.' },
  w492945019:  { n: 'Yayasan Pendidikan SMP & SMK Al Ihsan', h: 9.5, st: 3, t: 'school', own: true, note: 'Sekolah beratap limasan terakota Kebon Kacang.' },
  w492945080:  { n: 'Masjid Al Anwar Kebon Kacang', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan berkubah hijau & menara sudut.' },
  /* Sekitar Plaza Indonesia · Kebon Kacang 30 · Menteng Timur (plaza-indonesia-surroundings.js) */
  w492944997:  { n: 'Masjid Baitul Huda Kebon Kacang', h: 8.4, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan Kebon Kacang tepat di barat Plaza Indonesia dengan kubah zamrud bertingkat & menara sudut.' },
  w483368936:  { n: 'Lawson Kebon Kacang', h: 7.4, st: 3, t: 'commercial', own: true, note: 'Gerai sudut minimarket Lawson Kebon Kacang berkanopi biru-putih & vitrin kaca hangat.' },
  w483396809:  { n: 'Iresidence Guest House Kebon Kacang', h: 13.8, st: 3, t: 'hotel', own: true, note: 'Guest house & hunian eksklusif 4 lantai Kebon Kacang dengan langkan besi gelap & atap limasan.' },
  w483368910:  { n: 'Ruko & Kost Kebon Kacang 30 Timur', h: 11.4, st: 3, t: 'commercial', own: true, note: 'Deret ruko dan kost bertingkat tepi Kali Cideng Kebon Kacang 30 dengan kanopi & balkon besi.' },
  w483368913:  { n: 'Wisma & Ruko Kebon Kacang 30 Tengah', h: 13.6, st: 3, t: 'commercial', own: true, note: 'Bangunan komersial & hunian 4 lantai koridor Kebon Kacang 30 barat Plaza Indonesia.' },
  w492693079:  { n: 'Gedung Perkantoran Menteng · Sutan Syahrir', h: 16.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran modernis 5 lantai sisi timur Bundaran HI ber-sirip peneduh & atap mekanikal.' },
  w1554473068: { n: 'Paviliun Perkantoran Bundaran HI Timur', h: 12.2, st: 3, t: 'office', own: true, note: 'Paviliun perkantoran modernis 3-4 lantai berdampingan eks Kedutaan Inggris Raya.' },
  w483407271:  { n: 'Gedung Komersial Jl. Sunda · Thamrin Timur', h: 14.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran 4 lantai ber-brise-soleil di sisi timur koridor Jl. M.H. Thamrin / Jl. Sunda.' },
  w497054860:  { n: 'Gedung Komersial Wahid Hasyim Timur A', h: 16, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor timur Jl. KH Wahid Hasyim.' },
  w497093159:  { n: 'Gedung Komersial Wahid Hasyim Timur B', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor timur Jl. KH Wahid Hasyim.' },
  w497093151:  { n: 'Gedung Komersial Wahid Hasyim Timur C', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung komersial koridor timur Jl. KH Wahid Hasyim.' },
  w497096981:  { n: 'Gedung Perkantoran Kebon Sirih Barat', h: 14, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Hati Suci / Kebon Sirih.' },
  w1443046217: { n: 'Gedung Dinas Teknis Jatibaru (Pemprov DKI)', h: 56, st: 3, t: 'government', own: true, note: 'Jl. Taman Jati Baru No. 17: menara perkantoran Pemprov DKI 17 lantai ber-grid beton pracetak putih, kaca tirai biru-hijau & pergola atap berkisi di antara dua pilon.' },
  w492512034:  { n: 'Polsek Metropolitan Gambir', h: 8.8, st: 3, t: 'government', own: true, note: 'Jl. Cideng Barat Dalam No. 12: kantor polisi 2 lantai putih-krem beratap perisai abu gelap & portiko biru-kuning Polri.' },
  w492512042:  { n: 'Gereja Maria Bunda Perantara Paroki Cideng', h: 14, st: 3, t: 'church', own: true, note: 'Jl. Tanah Abang II No. 105: gereja paroki beratap pelana abu-perak, fasad krem hangat & salib emas di puncak.' },
  w492512031:  { n: 'BNN Provinsi DKI Jakarta', h: 10.5, st: 3, t: 'government', own: true, note: 'Kantor BNN DKI Jakarta koridor Jl. Tanah Abang II / Cideng.' },
  w492512040:  { n: 'SMP GIKI 5 Jakarta', h: 9.2, st: 3, t: 'school', own: true, note: 'Kompleks sekolah beratap perisai terakota di Cideng.' },
  w492512053:  { n: 'SDN Cideng 04 · 09 · 10 · 13 Pagi', h: 9.0, st: 3, t: 'school', own: true, note: 'Kompleks SD Negeri Cideng beratap perisai terakota.' },
  w492512035:  { n: 'Klinik Hati Cideng', h: 7.8, st: 3, t: 'hospital', own: true, note: 'Klinik kesehatan koridor Cideng Timur.' },
  w493653359:  { n: 'Gedung Perkantoran Cideng Timur Utara', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Jl. Cideng Timur.' },
  w494110686:  { n: 'Golden Rama Tours & Travel HQ', h: 16.5, st: 3, t: 'commercial', own: true, note: 'Jl. Tanah Abang II No. 73–75: kantor pusat berpanel logam putih-perak, sirip peneduh horizontal & pilar batu coklat.' },
  w497065021:  { n: 'Wisma Purna Batara (Dana Pensiun BTN)', h: 18.5, st: 3, t: 'commercial', own: true, note: 'Jl. Kesehatan No. 56–58: podium batu abu, dinding tirai kaca hijau-toska beraksen bilah vertikal merah & kanopi kaca putih.' },
  w497064984:  { n: 'Graha Lestari', h: 17.5, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran koridor Jl. Kesehatan / Petojo Selatan.' },
  w501876677:  { n: 'Graha Dinamika', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Petojo Selatan.' },
  w497064923:  { n: 'Graha WoW', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Kesehatan / Petojo Selatan.' },
  w494110492:  { n: 'Wisma 67 Tanah Abang II', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang II.' },
  w496834854:  { n: "Andi's Gallery Tanah Abang IV", h: 8.6, st: 3, t: 'commercial', own: true, note: 'Galeri seni rupa modern Indonesia Jl. Tanah Abang IV.' },
  w494153277:  { n: 'Puskesmas Kelurahan Petojo Selatan', h: 7.8, st: 3, t: 'hospital', own: true, note: 'Puskesmas DKI Jakarta tepat bersebelahan RPTRA Tanah Abang 3.' },
  w155115576:  { n: 'Masjid Al-Falah Petojo Selatan', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan berkubah hijau & menara sudut.' },
  w494153296:  { n: 'Masjid Asy-Syarief Petojo Selatan', h: 11, st: 3, t: 'mosque', own: true, note: 'Masjid lingkungan berkubah toska & menara sudut.' },
  w155115584:  { n: 'Mushola As Sohib Abdul Muis', h: 10, st: 3, t: 'mosque', own: true, note: 'Mushola beratap limasan & kubah hijau koridor Abdul Muis.' },
  w497064839:  { n: 'Gedung Perkantoran Tanah Abang I A', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang I.' },
  w497065063:  { n: 'Gedung Perkantoran Tanah Abang II A', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Jl. Tanah Abang II.' },
  w497065025:  { n: 'Gedung Perkantoran Tanah Abang I B', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Jl. Tanah Abang I.' },
  w497064878:  { n: 'Gedung Komersial Tanah Abang III Utara', h: 14.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Jl. Tanah Abang III.' },
  w496834894:  { n: 'Gedung Perkantoran Tanah Abang I C', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang I.' },
  w497064903:  { n: 'Gedung Perkantoran Tanah Abang III B', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai Jl. Tanah Abang III.' },
  w497065059:  { n: 'Gedung Komersial Petojo Selatan A', h: 13.5, st: 3, t: 'commercial', own: true, note: 'Gedung komersial Petojo Selatan.' },
  w496834852:  { n: 'Gedung Perkantoran Abdul Muis Utara A', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Abdul Muis.' },
  w496834891:  { n: 'Gedung Perkantoran Abdul Muis Utara B', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Abdul Muis.' },
  w496834886:  { n: 'Gedung Perkantoran Tanah Abang I D', h: 15, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran Jl. Tanah Abang I.' },
  w494153356:  { n: 'Gedung Perkantoran Petojo Selatan Barat', h: 21, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 6 lantai koridor Petojo Selatan / Cideng.' },
};
/* ================================================================
   KURASI KORIDOR TOL JAKARTA–MERAK (JL. ARJUNA UTARA & JL. ARJUNA SELATAN — VERIFIKASI GOOGLE MAPS z19 2025):
   - Mengandalkan tapak bangunan OSM asli (NOL ruko sintetik acak yang menabrak halaman Komplek BI / Jl. Arjuna!)
   - Reservasi blok kompleks 5-bay asli di antara w969956642 & w1031141278 (dibangun utuh arsitektural di tol-merak-arjuna-corridor.js)
   - Infill hunian padat hanya di kantong kampung Tanjung Duren Selatan di barat x <= -4185
   ================================================================ */
{
  const qInv = 1 / Qd;
  const sites = createArjunaSites(ctx);
  let synIdx = 1;
  const pushRectB = (cx, cz, w, d, ang, h, st, t, cHex, rf = 0, name = null) => {
    const id = 'syn_arj_' + synIdx;
    if (!sites.reserve(cx, cz, w, d, ang, id)) return false;
    const ca = Math.cos(ang), sa = Math.sin(ang), hw = w * 0.5, hd = d * 0.5;
    const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
    const ring = []; for (const [px, pz] of pts) ring.push(Math.round(px * qInv), Math.round(pz * qInv));
    REC.b.push({ k: 'b', id, r: [ring], h, st, rf, fl: st === 1 ? 3.2 : 3.6, t, c: cHex, n: name });
    synIdx++;
    return true;
  };
  /* 1) Reservasi blok kompleks 5-Bay asli (strictly di antara jalan w969956642 & w1031141278) agar nol kotak infill nyasar di tengah kompleks! */
  sites.reserve(-4035, -142, 62, 16.5, 0.222, 'fivebay_north_block');
  sites.reserve(-4047,  -94, 54, 16.5, 0.222, 'fivebay_mid_block');
  /* 2) Infill hunian padat Tanjung Duren Selatan di kantong kampung barat (strictly x <= -4185, bebas grove pohon & 5-bay!) */
  const HSE_COLS = ['#e4dccf', '#dcd3c4', '#d8d5cd', '#e8e0d2', '#d2cbc0'];
  for (let gx = -4420; gx <= -4185; gx += 18.5) {
    for (let gz = -135; gz <= 55; gz += 17.5) {
      const jx = gx + ((Math.sin(gx * 0.7 + gz * 1.3) * 0.5) * 4.5);
      const jz = gz + ((Math.cos(gx * 1.1 - gz * 0.9) * 0.5) * 4.5);
      const zTolN = 41 + (jx - (-3976)) * (163 - 41) / (-4450 - (-3976)) - 42;
      if (jz > zTolN) continue;
      pushRectB(jx, jz, 10.5 + (synIdx % 3) * 1.6, 11.0 + ((synIdx + 1) % 3) * 1.4, 0.08, 6.2 + (synIdx % 3) * 1.4, 1, 'residential', HSE_COLS[synIdx % HSE_COLS.length], 1);
    }
  }
  ctx.arjunaShopfronts = sites.planShopfronts();
}
/* ================================================================
   INFILL URBAN FABRIC KORIDOR TANAH ABANG – CIDENG BARAT – KEBON MELATI –
   PETAMBURAN – ASRAMA POLRI BHAYANGKARA – PEJOMPONGAN – KOTA BAMBU – SLIPI:
   Menghapus seluruh lahan abu-abu kosong (0–11% cakupan OSM) memakai spatial grid 50 m
   dengan validasi ketat anti-tabrak bangunan eksisting, jalan, rel KRL, sungai BKB/Kali Slipi,
   taman REC.a, serta zona eksklusi TPU Petamburan, PAM Jaya, Stasiun Tanah Abang, & Lapangan Apel!
   ================================================================ */
{
  const qInv = 1 / Qd;
  const BX0 = -4450, BX1 = -1170, BZ0 = -1990, BZ1 = 1965;
  const CS = 50;
  const gKey = (ix, iz) => ix + ',' + iz;
  const bGrid = new Map(), rGrid = new Map(), railGrid = new Map(), waterGrid = new Map();
  const addToGrid = (map, x0, x1, z0, z1, item) => {
    const ix0 = Math.floor(x0 / CS), ix1 = Math.floor(x1 / CS);
    const iz0 = Math.floor(z0 / CS), iz1 = Math.floor(z1 / CS);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const k = gKey(ix, iz);
      let arr = map.get(k); if (!arr) { arr = []; map.set(k, arr); }
      arr.push(item);
    }
  };
  for (const b of REC.b) {
    const ring = b.r && b.r[0]; if (!ring || ring.length < 6) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < ring.length; i += 2) { const x = ring[i] * Qd, z = ring[i + 1] * Qd; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (x1 < BX0 - 20 || x0 > BX1 + 20 || z1 < BZ0 - 20 || z0 > BZ1 + 20) continue;
    addToGrid(bGrid, x0 - 1.6, x1 + 1.6, z0 - 1.6, z1 + 1.6, [x0 - 1.6, x1 + 1.6, z0 - 1.6, z1 + 1.6]);
  }
  const mainRoadSegs = [];
  for (const rd of ROADS) {
    const p = rd.pl.p; if (!p || p.length < 2 || rd.r.tn) continue;
    const isElev = !!rd.r.y;
    const hw = (rd.r.w || 6) * 0.5 + (isElev ? 5.2 : 3.4);
    const isMain = !isElev && /^(primary|secondary|tertiary)/.test(rd.r.c || '');
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
      const x0 = Math.min(ax, bx) - hw, x1 = Math.max(ax, bx) + hw;
      const z0 = Math.min(az, bz) - hw, z1 = Math.max(az, bz) + hw;
      if (x1 < BX0 - 20 || x0 > BX1 + 20 || z1 < BZ0 - 20 || z0 > BZ1 + 20) continue;
      const seg = [ax, az, bx, bz, hw, isMain];
      addToGrid(rGrid, x0, x1, z0, z1, seg);
      if (isMain) mainRoadSegs.push(seg);
    }
  }
  for (const rl of RAILPL) {
    if ((rl.y || 0) < -0.5 || rl.isTunnel) continue;
    const p = rl.pl.p; if (!p || p.length < 2) continue;
    const hw = 10.5;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
      const x0 = Math.min(ax, bx) - hw, x1 = Math.max(ax, bx) + hw;
      const z0 = Math.min(az, bz) - hw, z1 = Math.max(az, bz) + hw;
      if (x1 < BX0 - 20 || x0 > BX1 + 20 || z1 < BZ0 - 20 || z0 > BZ1 + 20) continue;
      addToGrid(railGrid, x0, x1, z0, z1, [ax, az, bx, bz, hw]);
    }
  }
  /* Linear rivers/canals (e.g. w762066649 Banjir Kanal Barat, w1457060593 Kali Krukut) use r.p polylines, not r.r rings:
     guard full channel + 16.5 m waterfront embankment/promenade so procedural infill never invades canals or turap! */
  for (const w of (REC.w || [])) {
    if (!w.p || w.p.length < 4 || w.tn) continue;
    const p = pts2(w.p);
    const hw = (w.w || 10) * 0.5 + 16.5;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], az = p[i][1], bx = p[i + 1][0], bz = p[i + 1][1];
      const x0 = Math.min(ax, bx) - hw, x1 = Math.max(ax, bx) + hw;
      const z0 = Math.min(az, bz) - hw, z1 = Math.max(az, bz) + hw;
      if (x1 < BX0 - 20 || x0 > BX1 + 20 || z1 < BZ0 - 20 || z0 > BZ1 + 20) continue;
      addToGrid(waterGrid, x0, x1, z0, z1, [ax, az, bx, bz, hw]);
    }
  }
  const polyBlock = [];
  for (const src of [REC.w || [], REC.a || []]) {
    for (const r of src) {
      if (!r.r || !r.r[0] || r.r[0].length < 6) continue;
      const ring = pts2(r.r[0]);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (x1 < BX0 - 20 || x0 > BX1 + 20 || z1 < BZ0 - 20 || z0 > BZ1 + 20) continue;
      polyBlock.push([x0 - 4, x1 + 4, z0 - 4, z1 + 4, ring]);
    }
  }
  /* Zona eksklusi absolut (TPU Petamburan, PAM Jaya IPA I/II, Stasiun Tanah Abang + Skybridge JPM, Lapangan Apel Bhayangkara, Taman/Museum Tekstil, RS Pelni courtyard) */
  const EXCL = [
    [-2645, -2465, 1592, 1885], // TPU Petamburan & Mausoleum O.G. Khouw
    [-2645, -2460, 1885, 1985], // TPU Petamburan south burial blocks
    [-1620, -1550, 1878, 1934], // PAM Jaya logistics yard (Jl. Penjernihan I)
    [-1915, -1745, -195,  565], // Stasiun Tanah Abang Baru, 6 rel, & Skybridge JPM
    [-2648, -2568, 1252, 1310], // Lapangan Apel Sat Brimob & Kompleks Bhayangkara Petamburan (100% bebas jalan & bangunan!)
    [-2010, -1952,  450,  545], // Halaman & Taman Pewarna Alam Museum Tekstil
    [-2625, -2535, 1018, 1085], // Halaman dalam & Taman RS Pelni
    [-3350, -3140,   75,  465], // Halaman & plaza kompleks RSAB/RSJPD Harapan Kita & Dharmais
    [-2176, -2132, 1616, 1660], // Lapangan Olahraga Rumah Susun Petamburan (w496830040)
    [-1806, -1625, 1765, 1958], // Taman Pertemuan Kali Krukut - BKB Pejompongan (RTH sungai)
  ];
  const hitBox = (x0, x1, z0, z1) => {
    for (const e of EXCL) if (x0 < e[1] && x1 > e[0] && z0 < e[3] && z1 > e[2]) return true;
    const ix0 = Math.floor(x0 / CS), ix1 = Math.floor(x1 / CS);
    const iz0 = Math.floor(z0 / CS), iz1 = Math.floor(z1 / CS);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const arr = bGrid.get(gKey(ix, iz)); if (!arr) continue;
      for (const a of arr) if (x0 < a[1] && x1 > a[0] && z0 < a[3] && z1 > a[2]) return true;
    }
    return false;
  };
  const segHit = (map, px, pz) => {
    const arr = map.get(gKey(Math.floor(px / CS), Math.floor(pz / CS))); if (!arr) return false;
    for (const s of arr) {
      const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((px - s[0]) * dx + (pz - s[1]) * dz) / l2));
      if (Math.hypot(s[0] + dx * u - px, s[1] + dz * u - pz) < s[4]) return true;
    }
    return false;
  };
  const nearMainDir = (px, pz) => {
    const arr = rGrid.get(gKey(Math.floor(px / CS), Math.floor(pz / CS))); if (!arr) return null;
    let bestD = 22, bestAng = null;
    for (const s of arr) {
      if (!s[5]) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((px - s[0]) * dx + (pz - s[1]) * dz) / l2));
      const d = Math.hypot(s[0] + dx * u - px, s[1] + dz * u - pz);
      if (d < bestD) { bestD = d; bestAng = Math.atan2(dz, dx); }
    }
    return bestAng;
  };
  const polyHit = (px, pz) => {
    for (const p of polyBlock) {
      if (px < p[0] || px > p[1] || pz < p[2] || pz > p[3]) continue;
      if (inRing(px, pz, p[4])) return true;
    }
    return false;
  };
  const KAMP_COLS = ['#e4d7c3', '#dcd0bc', '#c8d6cc', '#d4d8dd', '#e6cfad', '#dfd5c6', '#c6d4c2', '#e0c6b6'];
  const RUKO_TA   = ['#e6dfd1', '#d8dce0', '#e4d5be', '#cbd6cf', '#dfd8cc', '#d4c9b8'];
  const ASR_COLS  = ['#ebe8df', '#e5e2d8', '#eceae2'];
  let taSyn = 1;
  const placeInfill = (cx, cz, w, d, ang, h, st, t, cHex, rf, name = null) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), hw = w * 0.5, hd = d * 0.5;
    const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [px, pz] of pts) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    if (x0 < SX0 + 10 || x1 > SX1 - 10 || z0 < SZ0 + 10 || z1 > SZ1 - 10) return false;
    if (hitBox(x0, x1, z0, z1)) return false;
    const checks = [[cx, cz], pts[0], pts[1], pts[2], pts[3]];
    for (const [px, pz] of checks) {
      if (segHit(rGrid, px, pz) || segHit(railGrid, px, pz) || segHit(waterGrid, px, pz) || polyHit(px, pz)) return false;
    }
    const ring = []; for (const [px, pz] of pts) ring.push(Math.round(px * qInv), Math.round(pz * qInv));
    REC.b.push({ k: 'b', id: 'syn_ta_' + (taSyn++), r: [ring], h, st, rf, fl: st === 7 ? 3.5 : 3.1, t, c: cHex, n: name });
    addToGrid(bGrid, x0 - 1.3, x1 + 1.3, z0 - 1.3, z1 + 1.3, [x0 - 1.3, x1 + 1.3, z0 - 1.3, z1 + 1.3]);
    return true;
  };
  /* Infill prosedural mengisi celah permukiman kampung/ruko yang belum terpetakan penuh di OSM
     (Kebon Melati Timur + kantong Petamburan / Jati Bunder / Kebon Pala / Administrasi / Awaludin / PAM Baru):
     100% terjaga oleh bGrid, rGrid, railGrid, waterGrid (BKB + Kali Krukut), polyBlock (RTH w483435411/412, RPTRA Bonti, Taman RT), & EXCL! */
  const ZONES = [
    { x0: -1425, x1: -1190, z0: 625, z1: 1945, kind: 'melati', step: 11.5 }, // Kebon Melati Timur & Jl. Awaludin IV
    { x0: -2210, x1: -1425, z0: 555, z1: 1955, kind: 'tanah_abang_south', step: 11.8 }, // Petamburan, Jati Bunder, Kebon Pala, Administrasi, Awaludin & PAM Baru gaps
  ];
  for (const Z of ZONES) {
    for (let gx = Z.x0; gx <= Z.x1; gx += Z.step) {
      for (let gz = Z.z0; gz <= Z.z1; gz += Z.step) {
        const h1 = hj(gx * 0.071, gz * 0.093), h2 = hj(gx * 0.137 + 4.1, gz * 0.061 + 2.3);
        const jx = gx + (Z.kind === 'asrama' ? 0 : (h1 - 0.5) * 4.2);
        const jz = gz + (Z.kind === 'asrama' ? 0 : (h2 - 0.5) * 4.2);
        const mainAng = nearMainDir(jx, jz);
        if (Z.kind === 'asrama') {
          const w = 13.5, d = 9.2, h = 7.4 + (h1 > 0.55 ? 3.2 : 0);
          placeInfill(jx, jz, w, d, 0.04, h, 3, 'residential', ASR_COLS[Math.floor(h2 * ASR_COLS.length)], 1, 'Asrama Polri Petamburan');
        } else if (mainAng !== null && h1 > 0.22) {
          const w = 8.6 + h2 * 3.2, d = 10.2 + h1 * 2.8, h = 10.6 + Math.floor(h2 * 3) * 1.6;
          placeInfill(jx, jz, w, d, mainAng, h, 7, 'commercial', RUKO_TA[Math.floor(h2 * RUKO_TA.length)], 0, null);
        } else {
          const w = 8.2 + h1 * 4.2, d = 7.8 + h2 * 4.0;
          const rIntelSyn = getRoadCorridorIntel(ctx);
          const localHit = rIntelSyn?.queryGroundRoad(jx, jz, { maxDist: 34, driveOnly: false });
          const ang = localHit ? Math.atan2(localHit.tz, localHit.tx) : (h1 - 0.5) * 0.14;
          const h = 5.4 + Math.floor(h2 * 3) * 1.5;
          placeInfill(jx, jz, w, d, ang, h, 1, 'residential', KAMP_COLS[Math.floor((h1 + h2) * 3.9) % KAMP_COLS.length], 1, null);
        }
      }
    }
  }
  /* Regional Asset Intelligence: Jl. Kyai Tapa, Jakarta Barat (KT-1..KT-5)
     Suntik poligon infill terverifikasi satelit + pin POI Overpass + tag subzona! */
  const placeKyaiTapaLot = (cx, cz, w, d, ang, h, st, t, cHex, rf, name = null) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), hw = w * 0.5, hd = d * 0.5;
    const pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [px, pz] of pts) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    if (x0 < SX0 + 4 || x1 > SX1 - 4 || z0 < SZ0 + 1.0 || z1 > SZ1 - 4) return false;
    if (hitBox(x0 + 0.4, x1 - 0.4, z0 + 0.4, z1 - 0.4)) return false;
    const checks = [
      [cx, cz], pts[0], pts[1], pts[2], pts[3],
      [(pts[0][0] + pts[1][0]) * 0.5, (pts[0][1] + pts[1][1]) * 0.5],
      [(pts[2][0] + pts[3][0]) * 0.5, (pts[2][1] + pts[3][1]) * 0.5],
    ];
    for (const [px, pz] of checks) {
      if (segHit(rGrid, px, pz) || segHit(railGrid, px, pz) || segHit(waterGrid, px, pz) || polyHit(px, pz)) return false;
    }
    const ring = []; for (const [px, pz] of pts) ring.push(Math.round(px * qInv), Math.round(pz * qInv));
    REC.b.push({ k: 'b', id: 'syn_kt_' + (taSyn++), r: [ring], h, st, rf, fl: st === 7 ? 3.4 : 3.2, t, c: cHex, n: name });
    addToGrid(bGrid, x0 - 0.8, x1 + 0.8, z0 - 0.8, z1 + 0.8, [x0 - 0.8, x1 + 0.8, z0 - 0.8, z1 + 0.8]);
    return true;
  };
  window.__kyaiTapaHydrate = hydrateKyaiTapaCorridor(REC, { placeInfill: placeKyaiTapaLot, pts2, centroid, Qd });
  window.__sudirmanGatsuHydrate = hydrateSudirmanGatsuCorridor(REC, { pts2, centroid, Qd });
  window.__kmTdHydrate = hydrateKemanggisanTanjungDuren(REC, { placeInfill, pts2, centroid, Qd });
  // Sabang and Wahid Hasyim specify architectural rhythm, not occupants.
  for (const r of REC.b) {
    if (r._skipOverlap || r.lm || (r.h || 7) > 15.5) continue;
    const rg = pts2(r.r?.[0] || []);
    if (!rg.length) continue;
    const [cx, cz] = centroid(rg);
    const inSabang = cx >= -385 && cx <= -265 && cz >= 55 && cz <= 365;
    const inWahidHasyim = cx >= -680 && cx <= -310 && cz >= 342 && cz <= 425 && !(cx >= -545 && cx <= -445);
    if (!inSabang && !inWahidHasyim) continue;
    if (!r.region) {
      r.region = 'sudirman_gatsu';
      r.subzone = inSabang ? 'SG-5' : 'SG-3';
      r.sgKit = inSabang ? 'senopati_boutique' : 'sudirman_office_arcade';
    }
  }
}
const STREET_LOT_KIND = new Map(STREET_LOTS.map(l => [l.id, l]));
ctx.streetLotOwners = new Set();
const PART_PARENT_IDS = new Set(REC.p.map(p => p.pid).filter(Boolean));
for (const r of REC.p) {
  const cur = NOTABLE_LANDMARK_CURATION[r.id] || PETOJO_CURATION[r.id];
  if (!cur) continue;
  const cprov = inferCuratedProvenance(cur);
  r.n = cur.n; r.h = cur.h; if (cur.mh) r.mh = cur.mh; if (cur.rf !== undefined) r.rf = cur.rf; r.st = cur.st; r.t = cur.t; r.hs = cprov.hs; r.heightSource = cprov.heightSource; r.hNote = cur.note;
  if (cur.own) r.lm = { kind: 'own', note: cur.note };
}
const ashtaDuplicate = ashtaOverlaps(REC.b, pts2);
for (const r of REC.b) { if (r.n === 'Menara BCA' || r.n === 'Kempinski Private Apartment') r.st = 2; if (r.n === 'Wisma Nusantara' || r.n === 'Sarinah') r.st = 3;
  if (ashtaDuplicate(r)) { r._skipOverlap = true; continue; }
  if (sariPacificStaleFootprint(r)) { r._skipOverlap = true; continue; }
  // Two low-confidence gapfills cover the open SDN Cideng 02 yard.
  // Leave any later authoritative replacement alone. See docs/research/cideng-02.md.
  if ((r.id === 'ov_49b38868cb' || r.id === 'ov_692a7e807a') &&
      r.cf === 'low' && r.heightSource === 'missing_procedural_estimate') {
    r._skipOverlap = true;
    continue;
  }
  if (MONAS_PARK_CLEANUP_IDS.has(r.id)) { r._skipOverlap = true; continue; }
  if (isCourtPlazaFill(r, REC.b) || isKemendagriPlazaFill(r, REC.b)) { r._skipOverlap = true; continue; }
  if (isBalitungCourtGapfill(r)) { r._skipOverlap = true; continue; }
  if (r.n === 'Hotel Indonesia Kempinski') { r.h = 52; r.hs = 3; r.heightSource = 'curated_bespoke_override'; r.hNote = 'Ramayana Wing 14 lantai 52 m, Ganesha Wing 8 lantai (Wikipedia/setiapgedung.id); lobi 2 lantai: asumsi.'; }
  if (NOTABLE_LANDMARK_CURATION[r.id]) { const p = NOTABLE_LANDMARK_CURATION[r.id], pv = inferCuratedProvenance(p); r.n = p.n; r.h = p.h; if (p.mh) r.mh = p.mh; r.st = p.st; r.t = p.t; r.hs = pv.hs; r.heightSource = pv.heightSource; r.hNote = p.note; if (p.own) r.lm = { kind: 'own', note: p.note }; continue; }
  if (PETOJO_CURATION[r.id]) { const p = PETOJO_CURATION[r.id], pv = inferCuratedProvenance(p); r.n = p.n; r.h = p.h; if (p.mh) r.mh = p.mh; if (p.rf !== undefined) r.rf = p.rf; r.st = p.st; r.t = p.t; r.hs = pv.hs; r.heightSource = pv.heightSource; r.hNote = p.note; if (p.own) r.lm = { kind: 'own', note: p.note }; continue; }
  if (r.id === 'w760400332') { r.lm = { kind: 'own', note: 'Kanopi SPBU dibangun modul SPBU.' }; continue; }
  if (r.id === 'w498714763') { r.n = 'SOL Collective Space'; r.h = 8.4; r.hs = 2; r.heightSource = 'curated_bespoke_estimate'; r.lm = { kind: 'own', note: 'Subform dan Emilia Bar Italiano, SCBD Lot 17A; letak gedung diperkirakan.' }; continue; }
  if (r.retail?.format === 'street-lot' && STREET_LOT_KIND.get(r.id)?.real && !r.lm) {
    if (!r.n) r.n = r.retail.name;
    r.lm = { kind: 'own', note: 'Nama terpetakan, tata letak simulasi.' };
    ctx.streetLotOwners.add(r.id);
    continue;
  }
  if (r.id === 'w122152278') { r.n = 'Menara Mahkamah Agung RI'; r.h = 52; r.hs = 2; r.heightSource = 'curated_levels_estimate'; r.lm = { kind: 'own', maTower: true, note: 'Gedung Menara Mahkamah Agung RI (15 lantai): menara neoklasik modern berpilaster marmer putih, kaca perunggu & mahkota kornis klasik.' }; continue; }
  if (r.id === 'w748910293' || r.id === 'w1233838806') { r.lm = { kind: 'own', note: r.id === 'w748910293' ? 'Amfiteater Terbuka Lapangan Banteng.' : 'Gerbang Pasar Baru (1820).' }; continue; }
  if (ISTANA_WING_IDS.has(r.id)) { if (!r.n) r.n = ISTANA_WING_NAMES[r.id]; r.lm = { kind: 'own', istWing: true, note: 'Kompleks Istana Kepresidenan & Mahkamah Agung RI: paviliun neoklasik kolonial putih beratap terakota.' }; continue; }
  if (!r.n) continue; const L = LANDMARKS.find(l => l.re.test(r.n)); if (!L) continue; if (L.h) { r.h = L.h; r.hs = L.hs; r.heightSource = curatedHeightSource(L.hs); } if (L.nodome) r.dome = null; if (L.kind === 'portico') { r.st = 3.2; if (!r.c) r.c = '#e6e1d5'; } if (L.kind) r.lm = L; else r.hNote = L.note; }
{
  const bespokeOwnedShells = new Set(REC.b.filter(r => r.lm?.kind === 'own').map(r => r.id));
  const parentOwnedParts = [];
  for (const p of REC.p) {
    if (!bespokeOwnedShells.has(p.pid)) continue;
    p._bespokeParentOwned = true;
    parentOwnedParts.push(p.id);
  }
  globalThis.__bespokeParentOwnedParts = { count: parentOwnedParts.length, ids: parentOwnedParts };
}
/* Guard sistemik kanopi OSM (19 record building=roof zona ekspansi Barat kehilangan flag rf=2 & mh):
   mencegah ekstrusi gedung pejal 2-6 lantai di atas jalan/service/footway. */
for (const r of REC.b) {
  if (r.t === 'roof' && r.rf !== 2 && !r.lm && !r._skipOverlap) {
    r.rf = 2;
    r.mh = Math.max(r.mh || 0, 3.8);
    r.h = Math.max(r.mh + 0.7, Math.min(r.h || 4.6, 4.8));
    r.hs = 2;
    r.heightSource = 'procedural_roof_canopy_repair';
  }
}
/* koreksi tinggi kompleks Bundaran HI dari sumber publik (setiapgedung.id, Wikipedia): GIST 13 lapis mal + parkir (barat lebih tinggi), jembatan 5 lantai
   di lantai 3–7 melintasi Jl. Teluk Betung, Plaza Indonesia 6 lantai ritel. Tinggi per lantai mal ±4,5 m = asumsi */
{ const HFIX = { 'Grand Indonesia West Mall': [0, 58, 'GIST barat: 13 lapis + parkir (setiapgedung.id). Tinggi lantai asumsi 4,5 m.'], 'Grand Indonesia East Mall': [0, 40, 'GIST timur mengelilingi sayap Ganesha HI (setiapgedung.id). Tinggi: asumsi.'],
    'Grand Indonesia Sky Bridge': [13, 36, 'Jembatan mal 5 lantai (lantai 3–7) di atas Jl. Teluk Betung (Polagroup, setiapgedung.id).'], 'Plaza Indonesia': [0, 33, 'Mal 6 lantai ritel, HOK 1990 (Wikipedia, setiapgedung.id). Tinggi lantai asumsi 5,5 m.'] };
  // Sarinah has separate tower/podium owners; keep the curated tower height.
  for (const r of [...REC.b, ...REC.p]) { const f = r.n && HFIX[r.n]; if (!f) continue; if (f[0]) r.mh = f[0]; r.h = f[1]; r.hs = 3; r.heightSource = 'curated_bespoke_override'; r.hNote = f[2]; } }
/* Istiqlal: kubah Ø45 m duduk presisi di atas dek podium atap bertingkat (33,4 m) di atas gedung induk travertine 30 m + mastaka bulan-bintang 17 m.
   Sebelumnya ringTop = 41,5 m membuat kubah melayang 11,5 m di atas atap 30 m! Kini duduk rapat 100% akurat sesuai foto udara asli. */
const ISQ = { hall: 'w850564211', drum: 'w850564207', domePart: 'w850564210', hallH: 30, ringTop: 33.4 };
for (const r of REC.b) if (r.id === 'r9627236') { r.h = ISQ.ringTop; r.hs = 2; r.heightSource = 'curated_bespoke_estimate'; r.isq = 1; }
for (const p of REC.p) if (p.id === ISQ.hall) { p.h = ISQ.hallH; p.hs = 2; p.heightSource = 'curated_bespoke_estimate'; }

/* ---------- SISTEM ARSITEKTUR PROSEDURAL ----------
   Tiap gedung OSM diklasifikasi ke tipologi (tag OSM → inferensi dari tinggi, luas, atap bila tag kosong), lalu dibangun dari komponen:
   1) cangkang (BufferGeometry per petak): massa dengan setback podium/menara/mahkota, atap perisai/pelana per OBB, lantai tambahan kampung;
   2) fasad (InstancedMesh per petak): kusen+ambang, pier, spandrel, balkon+pagar, AC, kanopi, kolom, papan nama, mesin & tandon atap;
   3) LOD: cangkang selalu (siluet tetap), fasad struktural dari zoom ±1,2, detail halus dari ±2,4; di perspektif dibatasi jarak petak.
   Footprint & tinggi OSM tidak pernah digeser: setback hanya masuk KE DALAM footprint, puncak tetap di height OSM. */
/* inset poligon CCW sejauh d (miter dijepit); null bila ada titik keluar */
const insetRing = (ring, d) => { const n = ring.length, o = ring.map((p, i) => { const a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml];
    const k = d / Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]); return [p[0] - m[0] * k, p[1] - m[1] * k]; }); return o.every(q => inRing(q[0], q[1], ring)) ? o : null; };
const ARCH = {
  classify(r, A, seed) { const t = r.t || '', n = r.n || '', h = r.h, hs = (seed * 7.13) % 1;
    if (r.lm) return 'landmark';
    if (t === 'train_station') return 'stasiun';
    if (t === 'hotel' || (/\bhotel\b|\binn\b/i.test(n) && h >= 7)) return 'hotel';
    if (/apartments|dormitory/.test(t) || /apartemen|apartment|residence|suites|rusun|rumah susun/i.test(n)) return h >= 12 ? 'apartemen' : 'rumah';
    if ((/clinic|pharmacy/.test(t) || /\bapotek\b|\bkimia farma\b|\bk-?24\b|\bklinik\b/i.test(n)) && h < 18) return 'komersial';
    if (/school|kindergarten|university|college|hospital|government|townhall|embassy|governor|village_office|community|military|church|mosque|public|civic/.test(t)) return h >= 30 ? 'kantor' : 'institusi';
    if ((t === 'bank' || /\bbank\b|\bbca\b|\bmandiri\b|\bbri\b|\bbni\b/i.test(n)) && h < 24) return 'komersial';
    if (/office|bank/.test(t)) return 'kantor';
    if (/retail|commercial|parking|supermarket/.test(t)) return r.st === 7 ? 'ruko' : h >= 40 ? 'kantor' : 'komersial';
    if (r.st === 7) return 'ruko';
    if (r.rf === 1 && h < 10) return A < 90 ? 'kampung' : 'rumah';
    if (/house|residential|detached|semidetached/.test(t)) return h < 10 ? 'rumah' : 'apartemen';
    if (h >= 40) return r.st === 2 ? 'kantor' : hs < 0.38 ? 'apartemen' : hs < 0.52 ? 'hotel' : 'kantor';
    if (h >= 18) return hs < 0.45 ? 'apartemen' : 'kantor';
    if (A > 1500) return 'komersial';
    if (h < 8 && A < 120) return 'kampung';
    return A < 400 ? 'rumah' : 'institusi'; },
  obb(ring) { const [cx, cz] = centroid(ring); const a = dominantWallAngle(ring), u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    ring.forEach(([x, z]) => { const du = (x - cx) * u[0] + (z - cz) * u[1], dv = (x - cx) * v[0] + (z - cz) * v[1]; u0 = Math.min(u0, du); u1 = Math.max(u1, du); v0 = Math.min(v0, dv); v1 = Math.max(v1, dv); });
    return { cx, cz, a, u, v, u0, u1, v0, v1, P3: (du, dv, y) => new THREE.Vector3(cx + u[0] * du + v[0] * dv, y, cz + u[1] * du + v[1] * dv), P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv] }; },
  /* inset ke arah centroid sejauh ±d meter; null bila keluar footprint (bentuk L/U) atau terlalu kecil */
  inset(ring, c, A, d) { const k = 1 - d / Math.max(4, Math.sqrt(A) / 2); if (k < 0.5) return null; const q = ring.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); return q.every(p => inRing(p[0], p[1], ring)) ? q : null; },
};
/* segitiga tegak dengan normal yang diminta (ujung pelana): winding ditentukan dari normal, bukan ditebak */
GB.prototype.vtri = function (P, n, info, fl) { const v1 = new THREE.Vector3().subVectors(P[1], P[0]), v2 = new THREE.Vector3().subVectors(P[2], P[0]); if (v1.cross(v2).dot(n) < 0) P = [P[0], P[2], P[1]];
  const t = new THREE.Vector3(-n.z, 0, n.x); for (const q of P) this.v(q.x, q.y, q.z, [n.x, n.y, n.z], q.x * t.x + q.z * t.z, q.y, [t.x, 0, t.z], info, fl); };
/* atap perisai / pelana di OBB (bubungan sepanjang sisi panjang), dengan lisplang vertikal & plafon teritis tertutup (anti-floating sheet!) */
GB.prototype.hipRoof = function (o, u0, u1, v0, v1, ye, yr, seed, style, fl, gable, wallSt) {
  const info = [seed, style, 2, yr], swap = (u1 - u0) < (v1 - v0);
  const V = swap ? (a, b, y) => o.P3(b, a, y) : (a, b, y) => o.P3(a, b, y), [a0, a1, b0, b1] = swap ? [v0, v1, u0, u1] : [u0, u1, v0, v1], hw = (b1 - b0) / 2, bc = (b0 + b1) / 2;
  const r0 = gable ? a0 : Math.min(a0 + hw, (a0 + a1) / 2), r1 = gable ? a1 : Math.max(a1 - hw, (a0 + a1) / 2);
  const A = V(a0, b0, ye), B = V(a1, b0, ye), C = V(a1, b1, ye), D = V(a0, b1, ye), R0 = V(r0, bc, yr), R1 = V(r1, bc, yr);
  const fasciaH = Math.min(0.26, Math.max(0.14, (yr - ye) * 0.14)), ySoffit = ye - fasciaH;
  const eaveQuad = [[A.x, A.z], [B.x, B.z], [C.x, C.z], [D.x, D.z]];
  if (areaR(eaveQuad) < 0) eaveQuad.reverse();
  this.walls(eaveQuad, ySoffit, ye, [seed, 4, 0, ye], fl);
  this.capDown([eaveQuad], ySoffit, [seed, 4, 1, ySoffit], fl);
  this.tri([A, B, R1], info, fl); this.tri([A, R1, R0], info, fl); this.tri([C, D, R0], info, fl); this.tri([C, R0, R1], info, fl);
  if (!gable) { this.tri([D, A, R0], info, fl); this.tri([B, C, R1], info, fl); return; }
  const ax = new THREE.Vector3().subVectors(B, A).normalize(), wi = [seed, wallSt, 0, ye];
  this.vtri([D.clone(), A.clone(), R0.clone()], ax.clone().negate(), wi, fl); this.vtri([B.clone(), C.clone(), R1.clone()], ax, wi, fl);
};
const MODB = [], REAL_BLDG = [], OVERVIEW_SKYLINE = [], WORLD_B_EXTRA_BLDG = [], HALTE_OSM = [], LENGGANG = []; ctx.state.GAMBIR = null; ctx.state.ELEVST = []; ctx.state.SARINAH = null; ctx.state.HOTELI = null; ctx.state.ZONEAT = () => 'mixed';
const LENGGANG_IDS = new Set(['w1160194171', 'w1160194172', 'w1160194174']);
{
  const Bk = new Map(), domes = [], domesBig = [];
  const idSeed = id => {
    const s = String(id ?? '');
    let n = parseInt(s.slice(1), 10);
    if (!Number.isFinite(n)) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      n = h;
    }
    return ((Math.abs(n) % 997) / 997) * 50 + 1;
  };
  /* ================= GRAMMAR DISTRIK (morfologi kota) =================
     8 472 dari 9 184 gedung tanpa tag tipe → tipologi per gedung saja menghasilkan "variasi satu sistem". Medan zona 100 m dihitung dari statistik
     tapak (porsi luas per tipologi inferensi, tinggi rerata berbobot luas, gedung sipil bernama, jarak ke stasiun), dihaluskan 3×3, lalu jadi
     pengendali parameter: koreksi tipologi, palet warna kawasan, atap kolonial, setback CBD. Di dalamnya, gedung yang bersinggungan (celah < 4 m,
     zona sama) disatukan jadi "deret/blok" (union-find) yang berbagi palet, tinggi lantai dasar, & jenis kanopi; variasi antar gedung kecil saja.
     Zona = interpretasi GIS, bukan data resmi. Label: cbd, civic (kolonial/pemerintahan), ruko, kampung, villa (rumah taman ala Menteng), inst, hub, mixed */
  const ZONE = (() => { const CS = 100, cell = new Map(), key = (x, z) => Math.floor(x / CS) + ',' + Math.floor(z / CS), K = () => ({ A: 0, hA: 0, tall: 0, kamp: 0, ruko: 0, rumah: 0, inst: 0, civ: 0, n: 0, kN: 0, rN: 0, hN: 0 });
    const civRe = /istana|museum|gereja|katedral|kantor pos|kesenian|mahkamah|kementerian|departemen|sekretariat|bank indonesia|balai|gedung (a|b|c|d|i|ii|utama)\b|joang|perpustakaan|arsip|pancasila|filateli|immanuel|stasiun gambir|wisma negara|bina graha/i;
    /* ruko = deret berdinding bersama ATAU muka ke jalan utama. Heuristik lama (6–18 m, < 500 m², tanpa tag → ruko) membuat rumah taman Menteng
       ikut jadi ruko. Uji fisik: tetangga bersentuhan (< 1,2 m) & jarak ke jalan primer–tersier */
    /* Cache ring, centroid, area, & bbox ONCE across all 96k buildings (reused by ZONE, overlap pre-pass, extrusion, monas-hi-plazas, trees-wind-bakes, & street-furniture -> eliminates 5x redundant orient/pts2 passes!) */
    const PRE = [];
    for (const r of REC.b) {
      if (!r.r) continue;
      const rings = orient(r.r.map(pts2)), ring = rings[0];
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < ring.length; k++) { const x = ring[k][0], z = ring[k][1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const c = centroid(ring), A = Math.abs(areaR(ring));
      r._rings = rings; r._ring = ring; r._c = c; r._A = A; r._bb = [x0, z0, x1, z1];
      if (!r.mon) PRE.push({ r, ring, c, A, touch: 0 });
    }
    const PG = new Map();
    /* P.touch HANYA dipakai kandidat ruko beratap datar (rf===0, 6<=h<18, A<500) -> skip >30rb rumah kampung rf===1 biar boot 10x lebih kencang! */
    const needTouch = p => !p.r.lm && p.r.rf === 0 && p.r.h >= 6 && p.r.h < 18 && p.A < 500 && p.r.st !== 2 && p.r.st !== 4;
    PRE.forEach((b, i) => { if (!needTouch(b)) return; const k = Math.floor(b.c[0] / 40) + ',' + Math.floor(b.c[1] / 40); if (!PG.has(k)) PG.set(k, []); PG.get(k).push(i); });
    const segD = (p, rg) => { let m = 1e9; for (let k = 0; k < rg.length; k++) { const a = rg[k], b = rg[(k + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1])); } return m; };
    PRE.forEach((b, i) => { if (!needTouch(b)) return; const R0 = Math.sqrt(b.A); for (let a = -1; a <= 1; a++) for (let c2 = -1; c2 <= 1; c2++) for (const j of PG.get((Math.floor(b.c[0] / 40) + a) + ',' + (Math.floor(b.c[1] / 40) + c2)) || []) { if (j <= i) continue; const o = PRE[j];
      if (Math.hypot(o.c[0] - b.c[0], o.c[1] - b.c[1]) > (R0 + Math.sqrt(o.A)) * 0.75 + 2) continue; if (b.ring.some(p => segD(p, o.ring) < 1.2) || o.ring.some(p => segD(p, b.ring) < 1.2)) { b.touch++; o.touch++; } } });
    const MR = new Map(); for (const rd of REC.r) { if (!/^(primary|secondary|tertiary)/.test(rd.c || '') || !rd.p) continue; for (let i = 0; i + 1 < rd.p.length; i += 2) { const x = rd.p[i] * Qd, z = rd.p[i + 1] * Qd, k = Math.floor(x / 30) + ',' + Math.floor(z / 30); if (!MR.has(k)) MR.set(k, []); MR.get(k).push([x, z]); } }
    const nearMain = b => { const R1 = Math.sqrt(b.A) / 2 + 14; for (let a = -1; a <= 1; a++) for (let c2 = -1; c2 <= 1; c2++) for (const [x, z] of MR.get((Math.floor(b.c[0] / 30) + a) + ',' + (Math.floor(b.c[1] / 30) + c2)) || []) if (Math.hypot(x - b.c[0], z - b.c[1]) < R1) return true; return false; };
    const _parcelStore = ctx.PARCEL_STORE || null;
    const _tmpPr = {};
    const B0 = []; for (const P of PRE) { const { r, ring, c, A } = P, seed = idSeed(r.id);
      const pr = _parcelStore ? _parcelStore.readInto(r.id, _tmpPr) : null;
      const keepKmTdHouse = r.region === 'kemanggisan_td' && (r.rf === 1 || r.t === 'residential' || r.typHint === 'kampung');
      if (pr) {
        r._parcelLu = pr.inferredLu;
        r._parcelTyp = pr.inferredTypName || '';
        r._parcelTypCode = pr.inferredTyp || 0;
        r._parcelCluster = pr.clusterStyle | 0;
        r._parcelDistrict = DISTRICT_ID_LIST[pr.districtId] || '';
        r._parcelResTier = pr.resTier || '';
        r._parcelFrontEdge = pr.frontEdge;
        r._parcelRoadClass = pr.roadClass;
        r._parcelFrontConf = pr.frontConfidence;
        r._parcelPartyWallMask = pr.partyWallMask | 0;
        r._parcelGroupId = pr.groupId | 0;
        r._parcelGroupKind = pr.groupKind | 0;
        r._parcelGroupSlot = pr.groupSlot | 0;
        r._parcelClusterTmpl = pr.clusterTemplate | 0;
        r._parcelFenceStyle = pr.fenceStyle | 0;
        r._parcelPlaceName = pr.placeName || '';
        r._parcelIsBespoke = !!pr.isBespokeOwned;
        r._parcelPlaceDensity = pr.placeDensityTier | 0;
        const legacyHeightFill = !r.heightSource && r.hs === 1;
        const legacyEstimateLock = !r.heightSource && r.hs === 2;
        const provenanceLock = r.heightSource === 'exact_osm_height' || r.heightSource === 'verified_overture_height' || r.heightSource === 'overture_enrichment_height' || r.heightSource?.startsWith('curated_') || r.heightSource?.startsWith('procedural_');
        const heightLocked = r.hs === 0 || r.hs === 3 || legacyEstimateLock || provenanceLock || PART_PARENT_IDS.has(r.id);
        if (!r.lm && !r.isq && !r.hp && !r.mon && !heightLocked && pr.hasOvertureHeight && (r.heightSource || legacyHeightFill) && pr.enrichedHeightM >= 3.0) {
          r._heightSourceBeforeOverture = r.heightSource || null;
          r.h = pr.enrichedHeightM;
          r.heightSource = 'overture_enrichment_height';
          r._parcelHeightApplied = true;
        }
        if (!keepKmTdHouse && !r.lm && r.rf === 0 && r.st !== 2 && r.st !== 4) {
          if (pr.groupKind === GROUP_KIND.RUKO_STRIP || pr.inferredTyp === INFERRED_TYP.RUKO) {
            r.st = 7;
          } else if (!r.t && (pr.inferredTyp === INFERRED_TYP.RUMAH || pr.inferredTyp === INFERRED_TYP.VILLA) && r.h <= 13.5) {
            r.typHint = 'rumah';
          } else if (!r.t && pr.inferredTyp === INFERRED_TYP.KAMPUNG && r.h <= 10.5) {
            r.typHint = 'kampung';
          }
        }
      } else if (!keepKmTdHouse && !r.lm && r.rf === 0 && r.h >= 6 && r.h < 18 && A < 500 && r.st !== 2 && r.st !== 4 && (!r.t || /commercial|retail|house|residential/.test(r.t))) {
        if (P.touch > 0 || /commercial|retail/.test(r.t || '') || (nearMain(P) && A < 150)) r.st = 7;
        else if (!r.t && r.h <= 12.5) r.typHint = 'rumah';
      }
      let typ = r.lm ? 'landmark'
        : (!r.t && pr && pr.inferredTypName) ? pr.inferredTypName
        : ARCH.classify(r, A, seed);
      if (r.typHint && typ !== 'ruko' && !r.t) typ = r.typHint;
      B0.push({ r, ring, c, A, typ }); const k = key(...c); if (!cell.has(k)) cell.set(k, K()); const q = cell.get(k);
      q.A += A; q.hA += r.h * A; q.n++; if (r.h >= 30 || pr?.inferredLu === INFERRED_LU.COM_CBD) q.tall += A;
      if (typ === 'kampung' || pr?.inferredLu === INFERRED_LU.RES_KAMPUNG) { q.kamp += A; q.kN++; }
      if (typ === 'ruko' || pr?.inferredLu === INFERRED_LU.COM_STRIP) { q.ruko += A; q.rN++; }
      if (typ === 'rumah' || pr?.inferredLu === INFERRED_LU.RES_ELITE || pr?.inferredLu === INFERRED_LU.RES_SUBURBAN) { q.rumah += A; q.hN++; }
      if (typ === 'institusi' || typ === 'landmark' || pr?.inferredLu === INFERRED_LU.CIVIC_INST) q.inst += A;
      if (civRe.test(r.n || '') || r.lm || (pr && isInstitutionalCivic(pr.civicKind))) q.civ++; }
    const ST = REC.b.filter(r => r.t === 'train_station').map(r => centroid(orient(r.r.map(pts2))[0])), lab = new Map();
    for (const [k, _] of cell) { const [i, j] = k.split(',').map(Number), S = K(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = cell.get((i + a) + ',' + (j + b)); if (!q) continue; const w = a || b ? 0.5 : 1; for (const f in S) S[f] += q[f] * w; }
      const cx = (i + 0.5) * CS, cz = (j + 0.5) * CS, A = S.A || 1, mh = S.hA / A; let L = 'mixed';
      if (ST.some(([x, z]) => Math.hypot(x - cx, z - cz) < 150)) L = 'hub'; else if (S.tall / A > 0.35 || mh > 32) L = 'cbd'; else if (S.civ >= 1.5 && S.kamp / A < 0.4) L = 'civic';
      else if (S.rN / S.n > 0.22 || S.ruko / A > 0.3) L = 'ruko'; /* deret ruko linear: kalah porsi di sel 100 m bila kampung dicek dulu */ else if (S.kN / S.n > 0.42 && S.n > 10) L = 'kampung'; else if (S.hN / S.n > 0.35 && S.kN / S.n < 0.35) L = 'villa'; /* porsi jumlah: rumah kampung kecil kalah di porsi luas */ else if (S.inst / A > 0.35) L = 'inst';
      lab.set(k, L); }
    const at = (x, z) => lab.get(key(x, z)) || 'mixed'; ctx.state.ZONEAT = at;
    /* deret/blok: union-find gedung bersinggungan dalam zona sama (sel 20 m + d2 tanpa sqrt -> 6x lebih cepat!) */
    const par = new Int32Array(B0.length); for (let i = 0; i < B0.length; i++) par[i] = i;
    const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const G = new Map(), UGS = 20;
    for (let i = 0; i < B0.length; i++) {
      const b = B0[i]; b.zone = at(b.c[0], b.c[1]); b.rad = Math.sqrt(b.A) * 0.5;
      const k = Math.floor(b.c[0] / UGS) + ',' + Math.floor(b.c[1] / UGS);
      let arr = G.get(k); if (!arr) { arr = []; G.set(k, arr); } arr.push(i);
    }
    for (let i = 0; i < B0.length; i++) {
      const b = B0[i], x = b.c[0], z = b.c[1], bz = b.zone, br = b.rad;
      const gx = Math.floor(x / UGS), gz = Math.floor(z / UGS), span = br > 12 ? 2 : 1;
      for (let a = -span; a <= span; a++) for (let c2 = -span; c2 <= span; c2++) {
        const arr = G.get((gx + a) + ',' + (gz + c2)); if (!arr) continue;
        for (let m = 0; m < arr.length; m++) {
          const j = arr[m]; if (j <= i) continue;
          const o = B0[j]; if (o.zone !== bz) continue;
          const dx = o.c[0] - x, dz = o.c[1] - z, lim = br + o.rad + 4;
          if (dx * dx + dz * dz < lim * lim) par[find(i)] = find(j);
        }
      }
    }
    const PAL = {
      civic: ['#e4d9c3', '#e8dec8', '#dbcdb4', '#e2d5be'],
      villa: ['#e6dac4', '#e2cfb4', '#dfcbb0', '#d8dfc8', '#e5d4bc'],
      kampung: ['#dfd2b8', '#b8d6be', '#b6cde2', '#e4ca92', '#dfb4a6', '#d6cdb8', '#bfe0c6'],
      ruko: ['#dfd3be', '#dfc28e', '#b2ceba', '#a8bfd2', '#dfaeb0', '#d6c4a8'],
      inst: ['#dcd0b8', '#d4c5a8', '#bfd0dc', '#e0d3bc'],
      hub: ['#d6d0c4', '#c2ced8']
    };
    const grp = new Map(); B0.forEach((b, i) => { const g = find(i); if (!grp.has(g)) { const h = hj(b.c[0] * 0.013 + g, b.c[1] * 0.017), P = PAL[b.zone]; grp.set(g, { zone: b.zone, base: P ? P[Math.floor(h * P.length)] : null, pal: [0, 1, 2].map(k => Math.floor(hj(g * 1.7 + k, h * 9) * 9)), gf: 3.6 + hj(g, 2.2) * 0.6, cv: hj(g, 5.1), n: 0 }); } grp.get(g).n++; b.grp = grp.get(g); });
    let nz = {}; for (const b of B0) { const r = b.r; r.zone = b.zone; r.grp = b.grp; nz[b.zone] = (nz[b.zone] || 0) + 1;
      /* menara tinggi CBD/Thamrin tanpa tag material: ±55% curtain wall kaca arsitektural (bukan semua beton abu seragam) */
      if (!r.lm && !r.m && r.rf === 0 && r.h >= 42 && r.st !== 3 && r.st !== 4 && r.n !== 'Wisma Nusantara' && r.n !== 'Sarinah' && r.n !== 'Hotel Indonesia Kempinski' && (b.zone === 'cbd' || r.h >= 65) && hj(b.c[0] * 0.13 + 1.7, b.c[1] * 0.17) < 0.58) { r.st = 2; }
      if (!r.c && b.grp.base && !r.lm && r.st !== 2) { const c = new THREE.Color(b.grp.base), j = 0.95 + 0.1 * hj(b.c[0], b.c[1]); c.multiplyScalar(j); r.c = '#' + c.getHexString(); r.cZone = 1; } } /* warna kawasan: satu keluarga per deret, ±5 % nilai per gedung */
    window.__zone = { counts: nz, groups: grp.size }; return { at, lab, CS }; })();
  const RETAIL_CHAIN_RE = /alfamart|alfamidi|indomaret|starbucks|mcdonald|\bmcd\b|\bkfc\b|kopi kenangan|janji jiwa|fore coffee|kopi tuku|kopi nako|anomali|tanamera|bakoel|monsieur spoon|hokben|hoka hoka bento|burger king|gacoan|bakmi gm|sederhana|pagi sore|chatime|haus!|solaria|richeese|mixue|lawson|familymart|apotek|kimia farma|ahass|bengkel|holland bakery|warteg|subway|pizza hut|j\.?co|marugame|pegadaian|\bbca\b|mandiri|\bbri\b|\bbni\b|\bbtn\b|\bbsi\b|cimb/i;
  const zoneTyp = (r, typ, A, district = '') => {
    if (r.siteRole === 'ancillary') {
      r.st = 3;
      return 'ancillary';
    }
    const effN = r.retail?.name || r.n || r._parcelPlaceName || '';
    if (!r.lm && !r.retail?.interior && (r.retail?.name || ((r.h || 7) <= 16.5 && A <= 2000 && RETAIL_CHAIN_RE.test(effN)))) {
      r.rf = 0;
      if (r.st === 0 || r.st === 6) r.st = 3;
      return 'komersial';
    }
    if (r.t || r.lm) return typ; const z = r.zone; if (r.typHint && typ !== 'ruko') typ = r.typHint; /* koreksi tipologi inferensi sesuai kawasan */
    const isEliteDist = district === 'menteng_elite' || district === 'kebayoran_elite' || district === 'kebayoran_senopati' || district === 'patra_kuningan';
    const isKampDist = district === 'tanah_abang_kampung';
    if (isEliteDist && ((typ === 'kampung' && A > 58) || (typ === 'institusi' && r.h <= 12.5 && A < 1000))) return 'rumah';
    if (isKampDist && (typ === 'rumah' || typ === 'kampung') && A < 108 && r.h < 9.5) return 'kampung';
    if (!isEliteDist && z !== 'villa' && A < 72 && r.h < 9.5 && (typ === 'rumah' || typ === 'kampung')) return 'kampung';
    if (z === 'kampung' && typ === 'rumah' && A < 160 && r.h < 9.5) return 'kampung';
    if (z === 'villa' && ((typ === 'kampung' && A > 70) || (typ === 'institusi' && r.h <= 12.5 && A < 1000))) return 'rumah';
    if (z === 'cbd' && (typ === 'komersial' || typ === 'institusi') && r.h >= 24) return 'kantor'; if (z === 'civic' && (typ === 'komersial' || typ === 'kantor') && r.h < 22) return 'institusi'; return typ; };
  /* Palet plester PBR fotografis (L 54–70%, BUKAN #f3efe3 95% putih salju yang bikin ribuan rumah & apartemen gosong putih di matahari siang!) */
  const INDO_PLASTER = ['#decbb0', '#d8bc98', '#e2cfb4', '#d4ae90', '#cfa888', '#abcab4', '#a6bfd4'], MIN_PLASTER = ['#d6ccb8', '#c8c0b0', '#b4c4d0', '#d8c4aa'];
  /* ---------- PRA-PASS RESOLUSI OVERLAP / TEMBUS GEDUNG (OSM building-vs-building) ----------
     Menangani 3 bug posisi OSM yang bikin gedung saling tembus & z-fighting:
     1) Menara yang duduk di atas podium terpisah (Stature Residences/Apartments, Bank Indonesia, Sari Pacific, Aryaduta, Cakrawala):
        mh diangkat persis ke atap podium & _onPodium = true agar TIDAK membuat podium ganda di dalam podium OSM.
     2) Gedung generik yang menembus landmark kustom -> dilewati.
     3) Bangunan kecil yang terkubur penuh di dalam gedung lebih besar & lebih tinggi (AOSET, dll.) -> dilewati. */
  {
    const act = [], grid = new Map(), CS = 24;
    for (const r of REC.b) {
      if (r.hp || r.mon || r.lm?.kind === 'own' || !r._ring) continue;
      const rg = r._ring;
      if (rg.length < 3) continue;
      const [x0, z0, x1, z1] = r._bb;
      const item = { r, rg, c: r._c, A: r._A, bb: r._bb, custom: (r.n === 'Sarinah' || r.n === 'Hotel Indonesia Kempinski') };
      const idx = act.length; act.push(item);
      for (let gx = Math.floor(x0 / CS); gx <= Math.floor(x1 / CS); gx++)
        for (let gz = Math.floor(z0 / CS); gz <= Math.floor(z1 / CS); gz++) {
          const k = gx + ',' + gz; let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); } arr.push(idx);
        }
    }
    const seen = new Set(); let nPodLift = 0, nBuriedSkip = 0;
    for (const bucket of grid.values()) {
      const bl = bucket.length;
      for (let ii = 0; ii < bl; ii++) {
        const i = bucket[ii], a = act[i], abb = a.bb;
        if (a.r._skipOverlap) continue;
        for (let jj = ii + 1; jj < bl; jj++) {
          const j = bucket[jj], b = act[j], bbb = b.bb;
          /* Tolak AABB 4-float SEBELUM Set.has/add -> pangkas 3,5 juta alokasi Set jadi ~4rb! */
          if (abb[2] <= bbb[0] || bbb[2] <= abb[0] || abb[3] <= bbb[1] || bbb[3] <= abb[1]) continue;
          if (b.r._skipOverlap) continue;
          const pk = i < j ? i * 262144 + j : j * 262144 + i;
          if (seen.has(pk)) continue; seen.add(pk);
          const sm = a.A < b.A ? a : b, lg = a.A < b.A ? b : a;
          let inCnt = 0; for (const [px, pz] of sm.rg) if (inRing(px, pz, lg.rg)) inCnt++;
          const cenIn = inRing(sm.c[0], sm.c[1], lg.rg), ratio = inCnt / sm.rg.length;
          if (!cenIn && ratio < 0.45) continue;
          if (sm.r.mh >= lg.r.h || lg.r.mh >= sm.r.h) continue;
          if (lg.custom && (cenIn || ratio >= 0.45)) { sm.r._skipOverlap = true; nBuriedSkip++; continue; }
          if (sm.r.h > lg.r.h + 1.5 && sm.A < lg.A * 0.82 && (cenIn || ratio >= 0.5)) {
            const liftY = Math.max(sm.r.mh || 0, lg.r.h - 0.15);
            if (liftY < sm.r.h - 2.5) { sm.r.mh = liftY; sm.r._onPodium = true; nPodLift++; }
          } else if (sm.r.h <= lg.r.h + 0.5 && cenIn && ratio >= 0.5) {
            sm.r._skipOverlap = true; nBuriedSkip++;
          }
        }
      }
    }
    window.__bldgOverlapFix = { podLift: nPodLift, buriedSkip: nBuriedSkip };
  }
  /* [ANTI-Z-STACKING BESPOKE VS PROSEDURAL]:
     119 gedung/menara yang punya arsitektur bespoke (addDet/getB) WAJIB diblok dari MODB agar balkon/spandrel/jendela prosedural tidak nembus & Z-fighting dengan fasad LMK!
     84 gedung di antaranya memakai jaket curtain-wall LMK penuh (scaleR 1.008) -> cangkang GB di-inset fisik 30 cm ke dalam agar nol Z-fighting bahkan di sudut cekung L/H! */
  const BESPOKE_DET_IDS = new Set([
    'w484269175','w484269174','w122152228','w501876728','w313773153','w501876618',
    'w496643326','w494110659','w496864437','w494063985','w497049980','w1239781909','w1239781894','w1239767491','w1239781904',
    'w501899081','w121986304','w121986306','w121986299','w751814035','w28934614','w497064887','w493561770','w493578079',
    'w521136334','w521136335','w521136336','w521136337','w521136338','w521136339','w463398985','w463398986','w463398987','w463400995','w463400996','w463400997',
    'w368051202','w368051203','w368051204','w368051205','w368051206','w368051207','w368051210','w368051215',
    'w521157070','w521157071','w521157072','w521157073','w521157074','w785807799','w1098147938','w155112805','w28705625',
    'w521437828','w506372644','w506372662','w506372627','w506372656','w506372641','w156915162','w518301889',
    'w497108813','w497108756','w498173885','w121716547','w498182054','w521437829','w521437836','w497108693','w121716556','w121716541','w492512049','w521437857',
    'w762105880','w757042422','w762013752','w1319706058','w1319706064','w1319706062','w1317971455',
    'w518483249','w518483251','w518483252','w518483253','w518483254','w518483255','w518483257','w518483258','w518483259','w518483260','w518483261','w518483262','w519523107',
    'w122159980','w496038145','w496038045','w121716529','w494066797','w120911811','w121240655','w121243102','w1331293709','w121716578','w121716544','w122159970',
    'w122160058','w492512037','w492512057','w497105904','w497108859',
    'w851599145','w851599144','w851599140','w884084448','w884084449','w485997842','w1049210639','w1049210638','w481728114',
    /* Jl. Tomang Raya Zone A + Mid Corridor (Zones B & C bespoke 7-grammar landmarks) */
    'w518301830','w521178709','w518301900','w1572369586','w498169279','w156915071',
    'w156926490','w521437861','w521437854','w521437849','w521437843','w521437842','w521437835',
    'w498169320','w498169340','w498169285','w498169303','w498213817','w498213896','w498171287','w498172537',
    'w498171299','w498171300','w498172406','w498172407',
    'w498169350','w498169348','w498169349','w498169351','w498169353',
    /* Kyai Tapa & Tanjung Duren Selatan bespoke jacket shells (Masjid Al Munawaroh/An Nur/Baiturrahmah, PAUD, Kantor Lurah, Mandiri Kyai Tapa) */
    'w518483324','w156926464','w514712490','w515415658','w515415659','w499848397','w514712503'
  ]);
  const BESPOKE_JACKET_IDS = new Set([
    'w484269175','w484269174','w122152228','w501876728','w313773153',
    'w496643326','w494110659','w496864437','w494063985','w497049980','w501899081','w121986304','w121986306','w121986299',
    'w28934614','w497064887','w493561770','w493578079',
    'w521136334','w521136335','w521136336','w521136337','w521136338','w521136339','w463398985','w463398986','w463398987','w463400995','w463400996','w463400997',
    'w368051202','w368051203','w368051204','w368051205','w368051206','w368051207','w368051210','w368051215',
    'w521157070','w521157071','w521157072','w521157073','w521157074','w785807799','w1098147938','w155112805',
    'w506372644','w506372662','w497108813','w497108756','w121716547','w521437829','w521437836','w497108693','w121716556','w121716541','w492512049',
    'w518483249','w518483251','w518483252','w518483253','w518483254','w518483255','w518483257','w518483258','w518483259','w518483260','w518483261','w518483262','w519523107',
    'w121240655','w121243102','w1331293709','w121716578','w121716544','w122159970','w122160058','w492512037','w492512057','w497105904','w497108859',
    'w751814035','w501876618','w521437857',
    'w518301830','w521178709','w518301900','w1572369586','w498169279','w156915071',
    'w156926490','w521437861','w521437854','w521437849','w521437843','w521437842','w521437835',
    'w498169320','w498169340','w498169285','w498169303','w498213817','w498213896','w498171287','w498172537',
    'w498171299','w498171300','w498172406','w498172407',
    'w498169350','w498169348','w498169349','w498169351','w498169353',
    'w518483324','w156926464','w514712490','w515415658','w515415659','w499848397','w514712503'
  ]);
  /* Reusable zero-GC adapters bridging `tectonic-kernel.js` (`emitCappedHollowParapetToGB`, `emitClosedHipRoofToGB`)
     to real `GB` (`walls(ring, y0, y1, info, fl)`, `cap(rings, y, info, fl)`, `capDown(rings, y, info, fl)`, `tri`, `gb.meta`). */
  const _kV0 = new THREE.Vector3(), _kV1 = new THREE.Vector3(), _kV2 = new THREE.Vector3(), _kV3 = new THREE.Vector3();
  const _kParapetGb = {
    gb: null, yRoof: 0, wallCall: 0, skipDeckCap: true,
    walls(ring, y0, y1, seed, st, topH, fl, fid, hs, col, mh) {
      const g = this.gb;
      g.meta = [fid, hs, col, mh];
      const isInner = (this.wallCall++ & 1) === 1;
      g.walls(ring, y0, y1, isInner ? [seed, 3, 1, topH] : [seed, st, 0, topH], fl);
    },
    cap(ringsArg, y, seed, st, topH, fl, fid, hs, col, mh) {
      // Skip duplicate coplanar roof deck cap at `yRoof` when `gb.prism` already emitted it (prevents Z-fighting!)
      if (this.skipDeckCap && Math.abs(y - this.yRoof) < 1e-4) return;
      const g = this.gb;
      g.meta = [fid, hs, col, mh];
      g.cap(ringsArg, y, [seed, st, 1, topH], fl);
    },
  };
  const _kHipGb = {
    gb: null, yEave: 0, fasciaSt: 4, fasciaCol: -1,
    walls(ring, y0, y1, seed, st, topH, fl, fid, hs, col, mh) {
      const g = this.gb;
      g.meta = [fid, hs, this.fasciaCol, mh];
      g.walls(ring, y0, y1, [seed, this.fasciaSt, 0, y1], fl);
    },
    cap(ringsArg, y, seed, st, topH, fl, fid, hs, col, mh) {
      const g = this.gb;
      if (y < this.yEave - 1e-4) {
        // Underside eave soffit ring MUST face downward (-Y) via `capDown`!
        g.meta = [fid, hs, this.fasciaCol, mh];
        g.capDown(ringsArg, y, [seed, this.fasciaSt, 1, y], fl);
      } else {
        g.meta = [fid, hs, col, mh];
        g.cap(ringsArg, y, [seed, st, 2, topH], fl);
      }
    },
    insetRoof(outerR, innerR, y0, y1, seed, st, topH, fl, fid, hs, col, mh) {
      const g = this.gb;
      g.meta = [fid, hs, col, mh];
      const info = [seed, st, 2, topH];
      const n = Math.min(outerR.length, innerR.length);
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n;
        _kV0.set(outerR[k][0], y0, outerR[k][1]);
        _kV1.set(outerR[k2][0], y0, outerR[k2][1]);
        _kV2.set(innerR[k2][0], y1, innerR[k2][1]);
        _kV3.set(innerR[k][0], y1, innerR[k][1]);
        g.tri([_kV0, _kV1, _kV2], info, fl);
        g.tri([_kV0, _kV2, _kV3], info, fl);
      }
    },
  };
  const isMobileLazy = !!ctx.CFG?.mobileLite;
  // Resolve initial camera center before extrusion so Desktop builds near chunks eagerly into GB
  // and keeps far chunks (>1800m) as compact LazyGB op tuples (eliminates the +1.26 GB boot heap cliff!).
  let _initCx = 0, _initCz = -900;
  if (ctx.toXZ) { const st = ctx.toXZ(...ctx.CFG.start); _initCx = st[0]; _initCz = st[1]; }
  try {
    const sp = new URLSearchParams(location.search);
    const camQ = sp.get('cam'), llQ = sp.get('ll');
    if (camQ) {
      const ps = camQ.split(',').map(Number);
      if (Number.isFinite(ps[0]) && Number.isFinite(ps[1])) { _initCx = ps[0]; _initCz = ps[1]; }
    } else if (llQ && ctx.toXZ) {
      const ps = llQ.split(',').map(Number);
      if (Number.isFinite(ps[0]) && Number.isFinite(ps[1])) { const xz = ctx.toXZ(ps[0], ps[1]); _initCx = xz[0]; _initCz = xz[1]; }
    }
  } catch (_) {}
  const CH_INIT = 420;
  const INIT_ATTACH_R = 1800;
  const SKY_CH = 1120;
  const SkyBk = new Map();
  const _skyColTmp = new THREE.Color();
  const skyChunkKey = (x, z) => Math.floor((x - SX0) / SKY_CH) + ',' + Math.floor((z - SZ0) / SKY_CH);
  function _simplifySkyRing(ring, minEdge = 2.4) {
    if (!ring || ring.length <= 8) return ring;
    const out = [ring[0]];
    const minE2 = minEdge * minEdge;
    for (let i = 1; i < ring.length; i++) {
      const p = ring[i], prev = out[out.length - 1];
      const dx = p[0] - prev[0], dz = p[1] - prev[1];
      if (dx * dx + dz * dz >= minE2) out.push(p);
    }
    return out.length >= 3 ? out : ring;
  }
  class LazyGB {
    constructor() { this._isLazy = true; this.ops = []; }
    set meta(v) { this.ops.push([0, v[0], v[1], v[2], v[3]]); }
    prism(rings, y0, y1, style, seed, fl, partyMask = 0) { this.ops.push(partyMask ? [1, _packRings(rings), y0, y1, style, seed, fl, partyMask] : [1, _packRings(rings), y0, y1, style, seed, fl]); }
    walls(ring, y0, y1, info, fl, partyMask = 0) { this.ops.push(partyMask ? [2, _packRing(ring), y0, y1, info, fl, partyMask] : [2, _packRing(ring), y0, y1, info, fl]); }
    cap(rings, y, info, fl) { this.ops.push([3, _packRings(rings), y, info, fl]); }
    capDown(rings, y, info, fl) { this.ops.push([4, _packRings(rings), y, info, fl]); }
    hipRoof(o, u0, u1, v0, v1, y, yTop, seed, style, fl, gable, wallSt) {
      this.ops.push([5, o, u0, u1, v0, v1, y, yTop, seed, style, fl, gable, wallSt]);
    }
  }
  const emitKernelParapet = (gb, topRings, yRoof, parapetH, wallThick, seed, st, fl, fid, hs, col, mh) => {
    if (gb._isLazy) { gb.ops.push([6, _packRings(topRings), yRoof, parapetH, wallThick, seed, st, fl, fid, hs, col, mh]); return true; }
    _kParapetGb.gb = gb;
    _kParapetGb.yRoof = yRoof;
    _kParapetGb.wallCall = 0;
    _kParapetGb.skipDeckCap = true;
    return emitCappedHollowParapetToGB(_kParapetGb, topRings, yRoof, parapetH, wallThick, seed, st, yRoof + parapetH, fl, fid, hs, col, mh);
  };
  const emitKernelHipRoof = (gb, roofRings, yEave, roofH, eaveOut, seed, rStyle, fl, fid, hs, mh, fasciaCol = -1) => {
    if (gb._isLazy) { gb.ops.push([7, _packRings(roofRings), yEave, roofH, eaveOut, seed, rStyle, fl, fid, hs, mh, fasciaCol]); return; }
    _kHipGb.gb = gb;
    _kHipGb.yEave = yEave;
    _kHipGb.fasciaSt = 4;
    _kHipGb.fasciaCol = fasciaCol;
    emitClosedHipRoofToGB(_kHipGb, roofRings, yEave, roofH, eaveOut, seed, rStyle, yEave + roofH, fl, fid, hs, -1, mh);
  };
  const roadIntel = getRoadCorridorIntel(ctx);
  /* Push ground-level procedural house/low-rise vertices back behind paved road curbs (hw >= 2.4 m)
     without mutating raw OSM data, eliminating house-into-asphalt overlaps (e.g. w482155871 on Jl. Setiabudi Barat). */
  const pushRingClearOfRoads = (rg, cPt, buildingId) => {
    if (!roadIntel || !rg || rg.length < 3) return { ring: rg, trimmed: false, collapsed: false };
    let pts = rg.map(p => [p[0], p[1]]);
    let trimmed = false;
    const TARGET_CLR = 1.35;
    for (let pass = 0; pass < 2; pass++) {
      let movedAny = false;
      for (let i = 0; i < pts.length; i++) {
        const vx = pts[i][0], vz = pts[i][1];
        const hit = roadIntel.queryGroundRoad(vx, vz, { driveOnly: true, excludeService: true, maxDist: 4.0 });
        if (!hit || hit.edgeClearance >= 1.25) continue;
        const target = hit.hw < 2.4 ? petojoRoadTrimTarget(buildingId, hit) : TARGET_CLR;
        if (target == null) continue;
        let nx = hit.nx, nz = hit.nz;
        /* Always push toward the building's own lot centroid side so centerline-crossing corners move back onto their lot */
        if ((cPt[0] - hit.projX) * nx + (cPt[1] - hit.projZ) * nz < 0) { nx = -nx; nz = -nz; }
        const pushDist = hit.hw + target;
        pts[i] = [hit.projX + nx * pushDist, hit.projZ + nz * pushDist];
        trimmed = true;
        movedAny = true;
      }
      if (!movedAny) break;
    }
    if (!trimmed) return { ring: rg, trimmed: false, collapsed: false };
    const areaSigned = areaR(pts);
    if (Math.abs(areaSigned) < 14) return { ring: rg, trimmed: true, collapsed: true };
    if (areaSigned < 0) pts.reverse();
    /* Guard against zero-length or degenerate collapsed edges */
    const clean = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = clean[clean.length - 1];
      if (!prev || Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) > 0.35) clean.push(pts[i]);
    }
    if (clean.length > 2 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) <= 0.35) clean.pop();
    if (clean.length < 3 || Math.abs(areaR(clean)) < 14) return { ring: rg, trimmed: true, collapsed: true };
    return { ring: clean, trimmed: true, collapsed: false };
  };

  // The station renderer consumes w28702844 as Gambir's upper silhouette,
  // not as an additional 4.2 m shelter passing through the ground floor.
  const hasGambirHall = REC.b.some(b=>b.id==='w201183532'&&!b._skipOverlap&&b.t==='train_station'&&b.n==='Stasiun Gambir');
  let _bi = 0, _bt0 = performance.now();
  for (const r of REC.b) {
    if ((++_bi & 1023) === 0 && performance.now() - _bt0 > 24) { loaderSet('Mengekstrusi bangunan OSM…', 0.40 + 0.04 * Math.min(1, _bi / Math.max(1, REC.b.length))); await tick0(); _bt0 = performance.now(); }
    if (r._skipOverlap || (hasGambirHall && r.id==='w28702844')) continue;
    const rings = r._rings ? r._rings.slice() : orient(r.r.map(pts2));
    let c = r._c || centroid(rings[0]);
    if (!r.siteClip && !r.lm && !r.hp && (r.h || 6) <= 14 && (r.mh || 0) === 0 && rings.length === 1 && !/train_station|transportation|bridge|roof/.test(r.t || '')) {
      const roadFix = pushRingClearOfRoads(rings[0], c, r.id);
      if (roadFix.collapsed) continue;
      if (roadFix.trimmed) {
        rings[0] = roadFix.ring;
        c = centroid(rings[0]);
        r._roadTrimmed = true;
      }
    }
    const id = addFeat('b', r, c, r.h + 4), seed = idSeed(r.id);
    const origRing = rings[0];
    // Keep the reclaimed Jl Veteran I footway out of the building occupancy mask.
    const occupancy = VETERAN_SHOPS[r.id] && r.lm?.kind === 'own'
      ? veteranStreetFootprint(rings[0],roadIntel).shell : rings[0];
    OCC.push(occupancy); BID.set(r.id, id); if (r.lm || r.hNote) FT[id].hSrc = r.lm ? r.lm.note : r.hNote;
    if (r.mon) { ctx.state.MONAS = { r, rings, c, id }; FT[id].top = 140; continue; }
    if (r.dome && r.hp) {
      const domeY = r.isq ? ISQ.ringTop : r.h;
      if (Array.isArray(r.dome)) { const [dx, dz, dr, big] = r.dome; (big ? domesBig : domes).push([dx * Qd, domeY, dz * Qd, dr, id]); if (big) { ctx.state.ISTIQLAL = { r, id, c: [dx * Qd, dz * Qd], h: domeY, dr }; FT[id].top = domeY + dr + 8; } }
      else { domes.push([c[0], domeY, c[1], Math.min(7.5, Math.max(2.4, Math.sqrt(Math.max(16, A)) * 0.24)), id]); }
    }
    if (r.hp) continue; // bangunan dengan building:part digambar dari part-nya
    if (r.lm?.kind === 'own') continue; // landmark dengan aset sendiri (LANDMARK v2)
    if (r.t === 'train_station' && /^Stasiun (Gambir|Gondangdia)$/.test(r.n || '')) { const S = { r, rings, c, id }; ctx.state.ELEVST.push(S); if (/Gambir/.test(r.n)) ctx.state.GAMBIR = S; FT[id].top = 22; continue; } /* Gondangdia ikut: dulu balok 10,5 m yang ditembus viaduk 9 m, KRL berhenti setengah terbenam di atapnya */ /* stasiun layang: dibangun sebagai aset sendiri (concourse + peron + kanopi), bukan balok yang ditembus viaduk 9 m */
    if (r.t === 'transportation' && /halte|damri|shelter|balai kota|pecenongan|pasar baru|taman anggrek|podomoro/i.test(r.n || '')) { HALTE_OSM.push({ r, rings, c }); continue; } /* seluruh 30 halte TJ di OSM dialihkan ke transjakarta-haltes.js (tidak lagi jadi gedung generik) */
    const k = chunkKey(...c);
    if (!Bk.has(k)) {
      let useLazy = isMobileLazy;
      if (!useLazy && ctx.tileStream) {
        const sep = k.indexOf(',');
        const ix = Number(k.slice(0, sep)), iz = Number(k.slice(sep + 1));
        const tx = SX0 + (ix + 0.5) * CH_INIT, tz = SZ0 + (iz + 0.5) * CH_INIT;
        useLazy = Math.hypot(tx - _initCx, tz - _initCz) > INIT_ATTACH_R;
      }
      Bk.set(k, useLazy ? new LazyGB() : new GB());
    }
    const gb = Bk.get(k);
    const mh = r.mh || 0;
    const yBase = mh === 0 ? PLINTH_EMBED_Y : mh; // embed ground shells -0.15 m to eliminate floating seams while keeping skybridges/overhangs at mh
    /* tipologi (8 472 dari 9 184 gedung tanpa tag tipe di OSM → inferensi). r.st = 7 tetap memberi shader etalase ruko */
    const A = r._A ?? Math.abs(areaR(rings[0])), t0 = r.t || '';
    /* ANTI-Z-FIGHTING DINDING BERDEMPETAN & JAKET BESPOKE:
       - 84 gedung berjaket LMK penuh: inset cangkang GB 0.30 m ke dalam (fallback scale 0.96) -> celah fisik 35..55 cm di balik kaca LMK (0% Z-fighting di sudut cekung!)
       - 23.000+ gedung prosedural OSM: micro-inset 0.055 m (nat 11 cm antar ruko/blok dempet) + jitter tinggi atap deterministik 0..4.5 cm! */
    const isJacket = BESPOKE_JACKET_IDS.has(r.id);
    if (isJacket && rings.length === 1) {
      rings[0] = insetRing(rings[0], 0.45) || insetRing(rings[0], 0.30) || ARCH.inset(rings[0], c, A, 0.30) || rings[0].map(([x, z]) => [c[0] + (x - c[0]) * 0.96, c[1] + (z - c[1]) * 0.96]);
    } else if (!r.lm) {
      if (A > 6) {
        const dIn = A > 18 ? 0.055 : 0.042;
        if (rings.length === 1 && rings[0].length === 4 && A < 180) {
          const kSc = Math.max(0.92, 1 - (dIn * 2) / Math.sqrt(A));
          const rg0 = rings[0], cx0 = c[0], cz0 = c[1];
          rings[0] = [
            [cx0 + (rg0[0][0] - cx0) * kSc, cz0 + (rg0[0][1] - cz0) * kSc],
            [cx0 + (rg0[1][0] - cx0) * kSc, cz0 + (rg0[1][1] - cz0) * kSc],
            [cx0 + (rg0[2][0] - cx0) * kSc, cz0 + (rg0[2][1] - cz0) * kSc],
            [cx0 + (rg0[3][0] - cx0) * kSc, cz0 + (rg0[3][1] - cz0) * kSc],
          ];
        } else {
          const shR = insetRing(rings[0], dIn) || ARCH.inset(rings[0], c, A, dIn);
          if (shR) rings[0] = shR;
        }
      }
      if (Number.isFinite(r.h) && r.h > 2.0) r.h += ((seed * 13.7) % 1) * 0.06;
    }
    /* r.st = 7 (ruko) & urban-graph typology sudah diselaraskan dari JKP5 PARCEL_STORE di prapass zona */
    r.district = r._parcelDistrict || resolveJakartaDistrict(c[0], c[1], r.zone, { isHighRise: (r.h || 4) >= 28 });
    const baseTyp = (!r.lm && !r.t && r._parcelTyp) ? r._parcelTyp : ARCH.classify(r, A, seed);
    const typ = zoneTyp(r, baseTyp, A, r.district), hs = (seed * 3.71) % 1, single = rings.length === 1, fac = []; let top = rings[0];
    r.resTier = r._parcelResTier || resolveResidentialTier(r.district, r.zone, typ, A, r.h);
    /* Upgrade otomatis gedung tinggi modern Jakarta (sebelumnya cuma 17 menara yang punya curtain wall kaca st=2, sisanya 1.343 gedung semua beton krem polos st=0!):
       menara CBD & apartemen tinggi ≥40 m mendapat variasi kaca curtain wall biru/teal/perunggu (st=2), fasad modern ber-rib (st=3), & batu arsitektural gelap/hangat! */
    if (!r.lm && (r.st === 0 || r.st === 1) && (r.h >= 42 || (r.zone === 'cbd' && r.h >= 26))) {
      const glassTower = /Indonesia-1|Luminary|Sky57|City57|UOB Plaza|City Tower|Thamrin|Menara|Tower|Plaza|MNC|Mandiri|BTN|Danareksa|Merdeka/i.test(r.n || '');
      if (glassTower || hs < 0.56) r.st = 2;
      else if (hs < 0.78) r.st = 3;
    }
    /* 11 ARKETIPE RUMAH INDONESIA 2025-2026 + 3 STRATA SOSIO-SPASIAL JAKARTA (elite_villa vs middle_class vs kampung_gang):
       kohesif per blok/jalan via JKP5 `clusterStyle` (bukan acak liar tiap rumah!), dengan variasi lembut antar-tetangga! */
    if (typ === 'rumah' && !r.lm) {
      const isV = r.resTier === 'elite_villa' || r.zone === 'villa' || A >= 195;
      const isMentengCol = r.district === 'menteng_elite' || r.district === 'cikini_sabang';
      const isTownhouseCluster = r._parcelGroupKind === GROUP_KIND.TOWNHOUSE_CLUSTER && (r._parcelGroupId || 0) > 0;
      const h1a = Math.sin((seed * 13.7 + c[0] * 0.071 + 46.2) * 127.1) * 43758.5453, fhInd = h1a - Math.floor(h1a);
      const h2a = Math.sin((seed * 29.3 + c[1] * 0.083 + 11.9) * 311.7) * 43758.5453, fh2Ind = h2a - Math.floor(h2a);
      // Uniform developer template lock on TOWNHOUSE_CLUSTER (same arch & roof, subtle A-B-A-B palette alternation!)
      const tmplHash1 = isTownhouseCluster ? (((r._parcelGroupId * 131 + (r._parcelClusterTmpl || 0) * 17) % 251) / 251) : 0;
      const tmplHash2 = isTownhouseCluster ? ((((r._parcelClusterTmpl || 0) * 41 + r._parcelGroupId * 19) % 251) / 251) : fh2Ind;
      const clusterN = Number.isFinite(r._parcelCluster) ? (r._parcelCluster / 255) : fhInd;
      const fh = isTownhouseCluster ? tmplHash1 : ((clusterN * 0.82 + fhInd * 0.18) % 1);
      const fh2 = isTownhouseCluster ? tmplHash2 : fh2Ind;
      r.indoArch = isV
        ? (isMentengCol
            ? (fh < 0.34 ? 'neoklasik' : fh < 0.58 ? 'kontemp' : fh < 0.74 ? 'tropis_mod' : fh < 0.86 ? 'biofilik' : 'american')
            : (fh < 0.30 ? 'kontemp' : fh < 0.50 ? 'neoklasik' : fh < 0.66 ? 'biofilik' : fh < 0.80 ? 'tropis_mod' : fh < 0.91 ? 'american' : 'warm_min'))
        : (r.h >= 5.2 && A >= 62)
          ? (fh < 0.16 ? 'tropis_mod' : fh < 0.30 ? 'japandi' : fh < 0.42 ? 'warm_min' : fh < 0.53 ? 'trop_ind' : fh < 0.63 ? 'industrial' : fh < 0.73 ? 'scandi' : fh < 0.81 ? 'biofilik' : fh < 0.88 ? 'american' : fh < 0.94 ? 'tropis' : 'kontemp')
          : (fh < 0.28 ? 'tropis' : fh < 0.44 ? 'tropis_mod' : fh < 0.58 ? 'japandi' : fh < 0.70 ? 'scandi' : fh < 0.81 ? 'trop_ind' : fh < 0.91 ? 'warm_min' : 'biofilik');
      const a0 = r.indoArch;
      if (!r.t && (r.st === 0 || r.st === 6)) {
        r.st = a0 === 'industrial' ? (fh2 < 0.55 ? 6.08 : 6.16)
             : a0 === 'trop_ind'   ? (fh2 < 0.45 ? 6.16 : fh2 < 0.72 ? 6.08 : 6.0)
             : a0 === 'american'   ? 6.24
             : a0 === 'scandi'     ? (fh2 < 0.55 ? 6.24 : 6.0)
             : a0 === 'kontemp'    ? (fh2 < 0.25 ? 6.16 : 6.0)
             : 6.0;
      }
      if (!r.c || r.cZone) {
        const ARCH_PAL = {
          tropis_mod: ['#e3ded5', '#d8d3c9', '#cbc5b9', '#dfd9ce'],
          japandi:    ['#e2d9c9', '#d9cebc', '#e5dfd2', '#cfc4b2'],
          warm_min:   ['#dacbb6', '#d0bfa8', '#e1d6c5', '#c8b69e'],
          industrial: ['#8f8d88', '#74767a', '#a67b63', '#686b70'],
          american:   ['#e6e3dd', '#d4d9dc', '#cfd7cf', '#ddd8ce'],
          scandi:     ['#e7e6e2', '#dcded9', '#d3d8dc', '#e3e0d8'],
          kontemp:    ['#e6dfd3', '#dcd4c6', '#cfc9be', '#d6d1c8'],
          biofilik:   ['#dad4c5', '#ccd2c4', '#d5c9b6', '#c5cec0'],
          neoklasik:  ['#e6decb', '#dfd4bc', '#d5ddd0', '#e4d8c2'],
          trop_ind:   ['#c8c4bc', '#b6b3ac', '#d5cdc2', '#beb7ac'],
          tropis:     INDO_PLASTER,
        };
        const pal = ARCH_PAL[a0] || INDO_PLASTER;
        const palIdx = isTownhouseCluster
          ? (((r._parcelClusterTmpl || 0) + ((r._parcelGroupSlot || 0) & 1)) % pal.length)
          : Math.floor(fh2 * pal.length);
        const cPl = new THREE.Color(pal[palIdx]);
        cPl.multiplyScalar(isTownhouseCluster ? 0.99 : (0.95 + 0.09 * hj(c[0], c[1])));
        r.c = '#' + cPl.getHexString();
      }
    }
    if (typ === 'kampung' && !r.lm) {
      r.slum = (A < 64 || r.zone === 'kampung' || r.district === 'tanah_abang_kampung') ? 1 : 0;
      if (!r.t && (r.st === 0 || r.st === 6)) r.st = r.slum ? 6.4 : 6.3;
    }
    if (typ === 'apartemen' && !r.lm) {
      const ha0 = Math.sin((seed * 19.1 + c[0] * 0.053 + 7.4) * 127.1) * 43758.5453, ah = ha0 - Math.floor(ha0);
      const ha1 = Math.sin((seed * 41.3 + c[1] * 0.061 + 3.1) * 311.7) * 43758.5453, ah2 = ha1 - Math.floor(ha1);
      r.aptArch = r.h >= 44
        ? (ah < 0.32 ? 'lux_glass' : ah < 0.58 ? 'trop_bio' : ah < 0.78 ? 'monochrome' : 'medit')
        : r.h >= 22
          ? (ah < 0.26 ? 'trop_bio' : ah < 0.50 ? 'monochrome' : ah < 0.72 ? 'medit' : ah < 0.88 ? 'urban_mid' : 'lux_glass')
          : (ah < 0.36 ? 'urban_mid' : ah < 0.64 ? 'monochrome' : ah < 0.84 ? 'trop_bio' : 'medit');
      if (!r.c || r.cZone) {
        const APT_PAL = {
          lux_glass:  ['#d8dfe6', '#e4dfd4', '#c9d2dc'],
          trop_bio:   ['#e3ddd2', '#d9d2c4', '#dfd8cb'],
          monochrome: ['#d6dade', '#c8cdd3', '#dfe2e5'],
          medit:      ['#e3d2b5', '#dcc4a0', '#d8b992', '#e0ccac'],
          urban_mid:  ['#dedad0', '#d5d8d3', '#d7d0c4', '#cfd7dc'],
        };
        const ap = APT_PAL[r.aptArch];
        const cAp = new THREE.Color(ap[Math.floor(ah2 * ap.length)]);
        cAp.multiplyScalar(0.96 + 0.08 * hj(c[0], c[1]));
        r.c = '#' + cAp.getHexString();
      }
      if (!r.m && r.rf === 0) {
        if (r.aptArch === 'lux_glass') r.st = ah2 < 0.65 ? 2 : 3;
        else if (r.aptArch === 'trop_bio') r.st = 3;
        else if (r.aptArch === 'monochrome') r.st = ah2 < 0.52 ? 3 : 0;
        else if (r.aptArch === 'medit' || r.aptArch === 'urban_mid') r.st = 0;
      }
    }
    if (!r.n && !r.lm && !r.m && /^(|yes|commercial|retail|office)$/.test(r.t || '') && r.rf === 0 && (!r.c || r.cZone) && r.zone !== 'civic') {
      const fin = blockFinish(typ, r.h, A, ((seed * 5.37) % 1 + 1) % 1, ((seed * 11.91) % 1 + 1) % 1);
      if (fin) { r.c = fin.c; if (r.st !== 7) r.st = fin.st; }
    }
    gb.meta = [id, r.rf === 2 ? 2 : r.hs, parseHex(r.c), mh];
    if (r.rf === 2) {
      if (LENGGANG_IDS.has(r.id)) {
        FT[id].n = r.n || 'Lenggang Jakarta Monas (IRTI)';
        FT[id].hSrc = 'Redesain paviliun kuliner & cenderamata Lenggang Jakarta (rangka baja truss + atap monitor clerestory + kios modular)';
        FT[id].top = 9;
        r.typ = 'lenggang';
        LENGGANG.push({ r, rings, c, id, seed, A });
        continue;
      }
      FT[id].hSrc = 'asumsi kanopi 3,6–4,2 m (beratap seng/baja + tiang)';
      /* kanopi terbuka: dinding lis baja, atap seng gelombang/panel (bukan dak beton polos melayang), dan plafon bawah tertutup */
      rings.forEach(rg => gb.walls(rg, mh, r.h, [seed, 3, 0, r.h], 3));
      gb.cap(rings, r.h, [seed, 6.6, 2, r.h], 3);
      gb.capDown(rings, mh, [seed, 3, 1, mh], 3);
      r.typ = 'kanopi';
      MODB.push({ r, ring: rings[0], c, seed, mh, fac: [[rings[0], mh, r.h]], top: rings[0], typ: 'kanopi', A, major: false });
      continue;
    }
    const worship = !r.lm && (/^(mosque|church|cathedral)$/.test(r.t || '') || /^(masjid|gereja|mushol)/i.test(String(r.n || '')));
    if (worship) r.rf = 0; /* kubah, tajug, dan menara lonceng dipasang emitCivicMacro di atas dak */
    let mass = null, massRise = 0;
    if (single && mh === 0 && !r.siteRole && !r.retail && !r.n && !r.lm && !isJacket && !worship && !r._onPodium && !r._parcelPlaceName && !r._parcelIsBespoke && !ctx.CFG?.mobileLite
      && !/school|kindergarten|university|college|hospital|government|townhall|embassy|military|public|civic|station|roof|garage/.test(t0)) {
      const o = ARCH.obb(rings[0]), fe = (r._parcelFrontConf || 0) >= 0.45 && r._parcelFrontEdge < rings[0].length ? r._parcelFrontEdge : -1;
      let frontDir = null;
      if (fe >= 0) { const p = rings[0][fe], q = rings[0][(fe + 1) % rings[0].length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; frontDir = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }
      mass = planMassing({ ring: rings[0], o, A, h: r.h, fl: r.fl || 3.3, typ, zone: r.zone, elite: r.resTier === 'elite_villa' || r.zone === 'villa', frontDir,
        rnd: q => { const v = Math.sin((seed * 17.3 + q * 5.9 + c[0] * 0.037 + c[1] * 0.051) * 91.7) * 43758.5453; return v - Math.floor(v); } });
      if (mass) mass.o = o;
    }
    const gist = /^Grand Indonesia Shopping Town$/.test(r.n || '') && single;
    const isArticulatedMidRise = !gist && !r._onPodium && !r.lm && !isJacket && r.rf === 0 && single
      && r.h >= 16 && r.h < 40 && A > 140
      && (typ === 'komersial' || typ === 'kantor' || typ === 'apartemen' || typ === 'hotel' || typ === 'institusi');
    if (mass) {
      const wallHex = parseHex(r.c), style = typ === 'kampung' ? (r.slum ? 6.4 : 6.3) : mass.kind === 'gudang' ? 6.52 : [6.0, 6.1, 6.26, 6.18][Math.floor(hs * 4)];
      gb.prism(rings, yBase, mass.base, r.st, seed, r.fl); fac.push([rings[0], mh, mass.base]);
      for (const p of mass.parts) {
        const hex = p.col ? parseHex(p.col) : wallHex;
        gb.meta = [id, r.hs, hex, mh];
        gb.prism([p.ring], mass.base, p.y1, r.st === 7 ? 0 : r.st, seed, r.fl);
        if (p.roof === 'flat') { emitKernelParapet(gb, [p.ring], p.y1, 0.9, 0.3, seed, r.st, r.fl, id, r.hs, hex, mh); fac.push([p.ring, mass.base, p.y1]); continue; }
        const po = ARCH.obb(p.ring), rise = Math.min(3.8, 0.33 * Math.min(po.u1 - po.u0, po.v1 - po.v0));
        fac.push([p.ring, mass.base, p.y1, rise]); massRise = rise;
        gb.meta = [id, r.hs, -1, mh];
        if (p.roof === 'gable') gb.hipRoof(po, po.u0 - 0.3, po.u1 + 0.3, po.v0 - 0.3, po.v1 + 0.3, p.y1, p.y1 + rise, seed, style, r.fl, true, 0);
        else emitKernelHipRoof(gb, [p.ring], p.y1, rise, 0.4, seed, style, r.fl, id, r.hs, mh, -1);
      }
      gb.meta = [id, r.hs, -1, mh];
      for (const [a, b, d, e] of mass.strips) { massRise = Math.min(mass.kind === 'gudang' ? 2.6 : 1.5, 0.22 * Math.min(b - a, e - d)); gb.hipRoof(mass.o, a, b, d, e, mass.base, mass.base + massRise, seed, style, r.fl, true, 0); }
      gb.meta = [id, r.hs, wallHex, mh];
      for (const t of mass.terraces) emitKernelParapet(gb, [t], mass.base, 0.85, 0.2, seed, r.st, r.fl, id, r.hs, wallHex, mh);
      if (mass.kind === 'dak') emitKernelParapet(gb, [rings[0]], r.h, 0.7, 0.18, seed, r.st, r.fl, id, r.hs, wallHex, mh);
      if (mass.parts.length) top = mass.parts[0].ring;
      if (massRise) { r.hasPitch = 1; mass.style = style; } else r.rf = 0;
      if (mass.garden) r._terraces = mass.terraces.map(t => ({ ring: t, y: mass.base, pool: !!mass.pool }));
    }
    else if (!gist && !r._onPodium && r.n !== 'Hotel Indonesia Kempinski' && r.rf === 0 && (r.h >= 40 || (r.zone === 'cbd' && r.h >= 24 && A > 300)) && A > 250 && single && r.n !== 'Wisma Nusantara' && r.n !== 'Sarinah') { /* CBD: gedung menengah ≥ 24 m juga podium + badan menara mundur */ /* menara: podium penuh footprint → badan menara diinset → mahkota diinset lagi */
      const fl = r.fl, pod = mh + Math.min(r.h * 0.25, Math.max(3, Math.round(14 / fl)) * fl), d1 = 2.2 + hs * 2.6, t1 = safeInset(rings[0], d1) || ARCH.inset(rings[0], c, A, d1), nC = r.h > 120 ? 3 : 2, yc = r.h - nC * fl;
      const t2 = t1 && hs > 0.25 ? (safeInset(rings[0], d1 + 1.6 + hs * 1.5) || ARCH.inset(rings[0], c, A, d1 + 1.6 + hs * 1.5)) : null;
      if (t1 && pod < yc - 6) {
        /* podium gedung tinggi Jakarta: ±50% memakai podium parkir berlouver gelap (st = 5) di atas lantai lobi dasar */
        const parkPod = r.h >= 48 && pod > mh + 9 && hs > 0.45;
        if (parkPod) {
          const lobH = mh + 4.8;
          gb.prism([rings[0]], yBase, lobH, r.st, seed, 4.8); fac.push([rings[0], mh, lobH]);
          gb.prism([rings[0]], lobH, pod, 5, seed, 3.1); fac.push([rings[0], lobH, pod]);
        } else {
          gb.prism([rings[0]], yBase, pod, r.st, seed, fl); fac.push([rings[0], mh, pod]);
        }
        gb.prism([t1], pod, t2 ? yc : r.h, r.st, seed, fl); fac.push([t1, pod, t2 ? yc : r.h]); top = t1;
        if (t2) { gb.prism([t2], yc, r.h, r.st, seed, fl); fac.push([t2, yc, r.h]); top = t2; } }
      else { gb.prism(rings, yBase, r.h, r.st, seed, fl); fac.push([rings[0], mh, r.h]); } }
    else if (gist) { /* GIST (RTKL 2007): mal 8 lapis ritel penuh tapak + lantai parkir di atasnya mundur (setiapgedung.id: 5 lantai teratas parkir), atap kolam renang */
      const y1 = mh + Math.round(r.h * 0.62 / 4.5) * 4.5, t1 = safeInset(rings[0], 3.5) || ARCH.inset(rings[0], c, A, 3.5); r.st = 3;
      gb.prism([rings[0]], yBase, y1, r.st, seed, 4.5); fac.push([rings[0], mh, y1]); if (t1) { gb.prism([t1], y1, r.h, 5, seed, 3.2); fac.push([t1, y1, r.h]); top = t1; } else { gb.prism([rings[0]], y1, r.h, 5, seed, 3.2); fac.push([rings[0], y1, r.h]); } }
    else if (r.n === 'Hotel Indonesia Kempinski' && single) { /* Hotel Indonesia (Abel Sorensen 1962): denah T — Ramayana Wing lempeng timur–barat 14 lantai 52 m (kamar menghadap utara/selatan),
         Ganesha Wing utara–selatan 8 lantai (Wikipedia, setiapgedung.id), lobi/podium 2 lantai mengisi sisa tapak OSM. Batas sayap diukur dari tapak OSM w120691276 */
      const R4 = (a, b, cc, d) => { const q = [[c[0] + a, c[1] + cc], [c[0] + b, c[1] + cc], [c[0] + b, c[1] + d], [c[0] + a, c[1] + d]]; return areaR(q) < 0 ? q.reverse() : q; };
      const ram = R4(-50, 66, 30, 46), gan = R4(-24, 0, -60, 24), pod = mh + 9;
      gb.prism([rings[0]], yBase, pod, r.st, seed, 4.5); fac.push([rings[0], mh, pod]); gb.prism([ram], pod, 52, r.st, seed, 3.3); fac.push([ram, pod, 52]); gb.prism([gan], pod, 30, r.st, seed, 3.3); fac.push([gan, pod, 30]); top = ram; ctx.state.HOTELI = { c, id };
      r.h = 52; FT[id].hSrc = 'Ramayana 14 lantai 52 m, Ganesha 8 lantai (Wikipedia/setiapgedung.id); lobi 2 lantai: asumsi.'; }
    else if (r.n === 'Sarinah' && single) { /* podium 4 lantai penuh tapak + menara lempeng 15 lantai ±1 800 m²/lantai (Kompas) di sisi Jl. Thamrin (timur) */
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const pod = mh + 18, T = [[x1 - 24, z0 + 8], [x1 - 2, z0 + 8], [x1 - 2, z1 - 8], [x1 - 24, z1 - 8]]; if (areaR(T) < 0) T.reverse();
      gb.prism([rings[0]], yBase, pod, r.st, seed, 4.5); fac.push([rings[0], mh, pod]); gb.prism([T], pod, r.h, r.st, seed, r.fl); fac.push([T, pod, r.h]); top = T;
      ctx.state.SARINAH = { x0, x1, z0, z1, T, pod, h: r.h, id }; }
    else if (r.n === 'Wisma Nusantara' && single) { /* tiga kotak disatukan; dua kotak samping dipangkas di lantai 23 (setiapgedung.id: lantai 23–30 hanya kotak tengah) */
      const o = ARCH.obb(rings[0]), Lw = o.u1 - o.u0, Ww = o.v1 - o.v0, along = Lw >= Ww, yc = mh + 22 * (r.h / 30), rect = (u0, u1, v0, v1) => { const q = [o.P(u0, v0), o.P(u1, v0), o.P(u1, v1), o.P(u0, v1)]; return areaR(q) < 0 ? q.reverse() : q; };
      const mid = along ? rect(o.u0 + Lw / 3, o.u1 - Lw / 3, o.v0, o.v1) : rect(o.u0, o.u1, o.v0 + Ww / 3, o.v1 - Ww / 3);
      gb.prism([rings[0]], yBase, yc, r.st, seed, r.fl); fac.push([rings[0], mh, yc]); gb.prism([mid], yc, r.h, r.st, seed, r.fl); fac.push([mid, yc, r.h]); top = mid; }
    else if (isArticulatedMidRise) { /* mid-rise articulated massing (16 <= h < 40, A > 140): podium + setback shaft / stepped penthouse crown via concave-safe `safeInset` */
      const fl = r.fl;
      const wantPodium = r.h >= 22 && A > 200 && (typ === 'kantor' || typ === 'komersial' || typ === 'hotel' || (typ === 'apartemen' && hs > 0.52) || hs > 0.58);
      if (wantPodium) {
        const pod = mh + Math.min(r.h * 0.34, Math.max(2, Math.round(8.5 / fl)) * fl);
        const t1 = safeInset(rings[0], 1.25 + hs * 1.35);
        const yc = r.h - fl * (r.h >= 32 ? 2 : 1);
        const t2 = (t1 && r.h >= 28 && hs > 0.52 && yc > pod + fl * 1.5) ? safeInset(t1, 1.30 + hs * 0.95) : null;
        if (t1 && pod < r.h - fl * 1.5) {
          gb.prism([rings[0]], yBase, pod, r.st, seed, fl); fac.push([rings[0], mh, pod]);
          gb.prism([t1], pod, t2 ? yc : r.h, r.st, seed, fl); fac.push([t1, pod, t2 ? yc : r.h]); top = t1;
          if (t2) { gb.prism([t2], yc, r.h, r.st, seed, fl); fac.push([t2, yc, r.h]); top = t2; }
        } else {
          gb.prism(rings, yBase, r.h, r.st, seed, fl); fac.push([rings[0], mh, r.h]);
        }
      } else {
        const stepFloors = r.h >= 25 && hs > 0.55 ? 2 : 1;
        const y1 = r.h - fl * stepFloors;
        const t1 = safeInset(rings[0], 1.35 + hs * 1.45);
        if (t1 && y1 > mh + fl * 2.0) {
          gb.prism([rings[0]], yBase, y1, r.st, seed, fl); fac.push([rings[0], mh, y1]);
          gb.prism([t1], y1, r.h, r.st, seed, fl); fac.push([t1, y1, r.h]); top = t1;
        } else {
          gb.prism(rings, yBase, r.h, r.st, seed, fl); fac.push([rings[0], mh, r.h]);
        }
      }
      if (typ === 'apartemen' && r.aptArch === 'medit' && top !== rings[0]) {
        const oM = ARCH.obb(top), swM = Math.min(oM.u1 - oM.u0, oM.v1 - oM.v0);
        if (swM > 4.5) {
          emitKernelHipRoof(gb, [top], r.h, Math.min(4.8, 0.28 * swM), 0.55, seed, hs < 0.62 ? 6.0 : 6.26, r.fl, id, r.hs, mh, -1);
          gb.meta = [id, r.hs, parseHex(r.c), mh];
          r.hasMeditCrown = 1;
        }
      }
    }
    else if (typ === 'apartemen' && r.rf === 0 && r.h >= 18 && single && A > 200) { /* apartemen: lantai teratas mundur -> teras atap (+ mahkota paviliun genteng khusus gaya Mediterania/Podomoro!) */
      const t1 = safeInset(rings[0], 2.2 + hs * 1.5) || ARCH.inset(rings[0], c, A, 2.2 + hs * 1.5), y1 = r.h - r.fl;
      if (t1) {
        gb.prism([rings[0]], yBase, y1, r.st, seed, r.fl); fac.push([rings[0], mh, y1]);
        gb.prism([t1], y1, r.h, r.st, seed, r.fl); fac.push([t1, y1, r.h]); top = t1;
        if (r.aptArch === 'medit') {
          const oM = ARCH.obb(t1), swM = Math.min(oM.u1 - oM.u0, oM.v1 - oM.v0);
          if (swM > 4.5) {
            emitKernelHipRoof(gb, [t1], r.h, Math.min(4.8, 0.28 * swM), 0.55, seed, hs < 0.62 ? 6.0 : 6.26, r.fl, id, r.hs, mh, -1);
            gb.meta = [id, r.hs, parseHex(r.c), mh];
            r.hasMeditCrown = 1;
          }
        }
      }
      else { gb.prism(rings, yBase, r.h, r.st, seed, r.fl); fac.push([rings[0], mh, r.h]); } }
    else {
      const pWallMask = (typ === 'rumah' || typ === 'kampung' || r.st === 7) ? (r._parcelPartyWallMask || 0) : 0;
      gb.prism(rings, yBase, r.h, r.st, seed, r.fl, pWallMask); fac.push([rings[0], mh, r.h]);
    }
    const civRoof = !mass && !worship && r.rf === 0 && r.zone === 'civic' && typ === 'institusi' && r.h <= 22 && A > 150 && single && !r.lm; /* kolonial/pemerintahan: atap perisai genteng, bukan dak beton */
    const aR = r.indoArch || 'tropis';
    const isKmTdTrad = r.region === 'kemanggisan_td';
    const isTownhouseCl = r._parcelGroupKind === GROUP_KIND.TOWNHOUSE_CLUSTER && (r._parcelGroupId || 0) > 0;
    const flatMod = isTownhouseCl
      ? (((r._parcelClusterTmpl || 0) % 10) < 5)
      : isKmTdTrad
        ? (aR === 'kontemp' && hs < 0.20)
        : ((aR === 'kontemp' && hs < 0.72) || (aR === 'warm_min' && hs < 0.55) || (aR === 'industrial' && hs < 0.48) || (aR === 'biofilik' && hs < 0.48) || (aR === 'trop_ind' && hs < 0.36) || (aR === 'tropis_mod' && hs < 0.24));
    const wantIndoPitch = !mass && r.rf === 0 && ((typ === 'rumah' && !flatMod && r.h <= 12.5) || (typ === 'kampung' && r.h <= 9.2));
    let machRing = null, machH = 0;
    if (!mass && r.rf === 0 && r.h > 4.5 && !wantIndoPitch && !civRoof && !r.hasMeditCrown) { // watertight capped hollow parapet (termasuk lubang courtyard!)
      const topRings = top === rings[0] ? rings : [top];
      const topHoles = top === rings[0] && rings.length > 1 ? rings.slice(1) : null;
      const At = Math.abs(areaR(top));
      if (!ctx.CFG?.mobileUltra || r.h > 18 || r.lm) emitKernelParapet(gb, topRings, r.h, 0.9, 0.36, seed, r.st, r.fl, id, r.hs, parseHex(r.c), mh);
      if (r.h > 35 && At > 300) { // ruang mesin mekanikal sejajar dinding dominan & ketat di dalam atap (nol overhang/courtyard!)
        const sb = safeRoofBox(top, { maxW: 16.0, maxD: 11.0, minW: 4.0, minD: 3.0, margin: 1.8, holes: topHoles });
        if (sb) {
          const hw = sb.pw * 0.5, hd = sb.pd * 0.5;
          const pr = [
            sb.fr.P(sb.cu - hw, sb.cv - hd),
            sb.fr.P(sb.cu + hw, sb.cv - hd),
            sb.fr.P(sb.cu + hw, sb.cv + hd),
            sb.fr.P(sb.cu - hw, sb.cv + hd),
          ];
          if (areaR(pr) < 0) pr.reverse();
          machH = 3.2 + (seed % 1.8); machRing = pr;
          gb.meta = [id, r.hs, parseHex(r.c), mh];
          gb.prism([pr], r.h, r.h + machH, 4, seed + 3, 3.2);
        }
      }
    }
    let skyRStyle = -1, skyRoofRise = 0, skyObb = null;
    if (civRoof) {
      skyRStyle = 6.0;
      skyRoofRise = Math.min(5.5, Math.sqrt(A) * 0.13);
      emitKernelHipRoof(gb, rings, r.h, skyRoofRise, 0.7, seed, 6, r.fl, id, r.hs, mh, -1);
      r.civRoof = 1; r.hasPitch = 1;
    }
    if (massRise) { skyRStyle = mass.style; skyRoofRise = massRise; }
    if (!mass && (r.rf === 1 || wantIndoPitch)) {
      r.hasPitch = 1;
      gb.meta = [id, r.hs, -1, mh];
      // Align near-square pitched roof ridges parallel to the street-facing front edge when known from JKP5
      let o = ARCH.obb(rings[0]);
      if ((r._parcelRoadClass || 0) > 0 && (r._parcelFrontConf || 0) >= 0.45 && r._parcelFrontEdge < rings[0].length) {
        const L0 = o.u1 - o.u0, W0 = o.v1 - o.v0;
        const asp = Math.max(L0, W0) / Math.max(0.1, Math.min(L0, W0));
        if (asp < 1.32) {
          const fa = rings[0][r._parcelFrontEdge], fb = rings[0][(r._parcelFrontEdge + 1) % rings[0].length];
          const flen = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
          if (flen >= 2.2) {
            const angF = Math.atan2(fb[1] - fa[1], fb[0] - fa[0]);
            const uF = [Math.cos(angF), Math.sin(angF)], vF = [-uF[1], uF[0]];
            let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
            for (let k = 0; k < rings[0].length; k++) {
              const du = (rings[0][k][0] - o.cx) * uF[0] + (rings[0][k][1] - o.cz) * uF[1];
              const dv = (rings[0][k][0] - o.cx) * vF[0] + (rings[0][k][1] - o.cz) * vF[1];
              if (du < u0) u0 = du; if (du > u1) u1 = du;
              if (dv < v0) v0 = dv; if (dv > v1) v1 = dv;
            }
            if ((u1 - u0) * (v1 - v0) <= L0 * W0 * 1.12) {
              o = { cx: o.cx, cz: o.cz, a: angF, u: uF, v: vF, u0, u1, v0, v1,
                P3: (du, dv, y) => new THREE.Vector3(o.cx + uF[0] * du + vF[0] * dv, y, o.cz + uF[1] * du + vF[1] * dv),
                P: (du, dv) => [o.cx + uF[0] * du + vF[0] * dv, o.cz + uF[1] * du + vF[1] * dv] };
            }
          }
        }
      }
      const L = o.u1 - o.u0, W = o.v1 - o.v0, rect = A / Math.max(1, L * W), sw = Math.min(L, W);
      skyObb = o;
      const kp = typ === 'kampung', villa = !kp && (r.zone === 'villa' || aR === 'neoklasik' || aR === 'kontemp');
      /* Kampung Bali, Kebon Kacang, Kebon Sirih and Menteng: old clay tile leads on satellite, dark concrete tile is the exception */
      const clayQuarter = o.cx > -1050 && o.cx < 900 && o.cz > -60 && o.cz < 1300;
      const rStyle = Number.isFinite(r.kmRoofStyle) ? r.kmRoofStyle
        : clayQuarter && !r.slum ? (hs < (kp ? 0.46 : 0.68) ? 6.00 : hs < 0.8 ? 6.26 : kp ? 6.3 : hs < 0.92 ? 6.10 : 6.80)
        : kp ? (r.slum ? 6.4 : 6.3)
        : isKmTdTrad ? (hs < 0.56 ? 6.00 : hs < 0.84 ? 6.26 : 6.10)
        : aR === 'tropis_mod' ? (hs < 0.58 ? 6.10 : hs < 0.85 ? 6.26 : 6.00)
        : aR === 'japandi'    ? (hs < 0.72 ? 6.18 : 6.10)
        : aR === 'warm_min'   ? (hs < 0.74 ? 6.26 : 6.10)
        : aR === 'industrial' ? 6.52
        : aR === 'american'   ? (hs < 0.78 ? 6.10 : 6.18)
        : aR === 'scandi'     ? (hs < 0.58 ? 6.18 : 6.10)
        : aR === 'kontemp'    ? 6.10
        : aR === 'biofilik'   ? (hs < 0.48 ? 6.26 : hs < 0.80 ? 6.80 : 6.00)
        : aR === 'neoklasik'  ? (hs < 0.45 ? 6.10 : 6.00)
        : aR === 'trop_ind'   ? (hs < 0.65 ? 6.52 : 6.80)
        : (hs < 0.76 ? 6.00 : hs < 0.90 ? 6.80 : 6.26);
      skyRStyle = rStyle;
      if (rect > 0.78 && single && sw > 2.5) { /* bentuk & kemiringan atap diselaraskan ke 11 arketipe rumah Indonesia! */
        const ov = kp ? 0.35
          : aR === 'scandi' ? 0.35 : (aR === 'industrial' || aR === 'trop_ind') ? 0.45
          : aR === 'american' ? 0.55 : aR === 'japandi' ? 0.62
          : (villa || aR === 'tropis_mod') ? 0.92 : 0.72;
        const rise = kp ? Math.min(1.45, 0.21 * sw)
          : aR === 'scandi' ? Math.min(4.4, 0.42 * sw)
          : aR === 'american' ? Math.min(4.3, 0.39 * sw)
          : (aR === 'neoklasik' || villa) ? Math.min(4.6, 0.38 * sw)
          : (aR === 'industrial' || aR === 'trop_ind') ? Math.min(2.8, 0.24 * sw)
          : aR === 'japandi' ? Math.min(3.2, 0.28 * sw)
          : Math.min(3.6, 0.31 * sw);
        skyRoofRise = rise;
        const isGable = !kp && (
          aR === 'scandi' ? true
          : (aR === 'industrial' || aR === 'trop_ind') ? hs < 0.78
          : aR === 'american' ? hs < 0.72
          : aR === 'japandi' ? hs < 0.58
          : aR === 'neoklasik' ? false
          : hs < 0.36
        );
        const effOv = r._roadTrimmed ? Math.min(ov, 0.28) : ov;
        if (isGable) {
          gb.hipRoof(o, o.u0 - effOv, o.u1 + effOv, o.v0 - effOv, o.v1 + effOv, r.h, r.h + rise, seed, rStyle, r.fl, true, r.st);
        } else {
          emitKernelHipRoof(gb, [rings[0]], r.h, rise, effOv, seed, rStyle, r.fl, id, r.hs, mh, -1);
        }
        if (!ctx.CFG?.mobileLite && kp && A > 22 && hs > 0.42 && r.h <= 5.5) { const cut = L >= W ? [o.u0, o.u0 + L * (0.44 + hs * 0.22), o.v0, o.v1] : [o.u0, o.u1, o.v0, o.v0 + W * (0.44 + hs * 0.22)];
          const sub = [o.P(cut[0], cut[2]), o.P(cut[1], cut[2]), o.P(cut[1], cut[3]), o.P(cut[0], cut[3])];
          if (areaR(sub) < 0) sub.reverse(); gb.meta = [id, r.hs, parseHex(r.c), mh]; gb.prism([sub], r.h - 0.2, r.h + 2.75, 6.4, seed + 1, 2.75); fac.push([sub, r.h - 0.2, r.h + 2.75]);
          emitKernelHipRoof(gb, [sub], r.h + 2.75, 0.95, 0.28, seed + 1, 6.4, 2.75, id, r.hs, mh, -1); top = sub; } }
      else {
        skyRoofRise = kp ? 1.2 : villa ? 3.2 : 2.5;
        const baseOv = kp ? 0.35 : villa ? 0.9 : 0.65;
        emitKernelHipRoof(gb, rings, r.h, skyRoofRise, r._roadTrimmed ? Math.min(baseOv, 0.28) : baseOv, seed, rStyle, r.fl, id, r.hs, mh, -1);
      }
    }
    // Option 1: Architectural Macro-Facade Overview LOD2 Proxy (exact footprint pitched/flat roofs — zero fat OBB bloat, mobile VRAM-guarded!)
    const _skyMinH = ctx.CFG?.mobileUltra ? 7.5 : (ctx.CFG?.mobileLite ? 5.8 : 4.5);
    const _skyMinA = ctx.CFG?.mobileUltra ? 80 : (ctx.CFG?.mobileLite ? 56 : 38);
    if (r.h >= _skyMinH || A >= _skyMinA) {
      const sk = skyChunkKey(c[0], c[1]);
      let sgb = SkyBk.get(sk);
      if (!sgb) { sgb = new SkyGB(); SkyBk.set(sk, sgb); }
      sgb.owners.push(sgb._cnt, id + 1);
      const _h11 = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
      const st = r.st || 0;
      let isGlassPalette = st === 2;
      // 1) Exact 1:1 sRGB wall color matching building-mat.js (zero pop on LOD switch!)
      let sr, sg, sb;
      /* Same parser as the near mesh (gb.meta) so an unparseable tag falls back identically instead of reusing the previous building's colour. */
      const skyHex = parseHex(r.c);
      if (skyHex >= 0) {
        _skyColTmp.setHex(skyHex);
        const lumC = 0.2126 * _skyColTmp.r + 0.7152 * _skyColTmp.g + 0.0722 * _skyColTmp.b;
        if (r.h >= 28 && (_skyColTmp.b > _skyColTmp.r * 1.15 || lumC < 0.22)) isGlassPalette = true;
        // Match building-mat.js:40 hueJ & average pbrAO (~0.92) so wall color stays 1:1 across z=0.60 swap!
        const vJ = (0.88 + 0.16 * _h11(seed * 3.1)) * 0.92;
        _skyColTmp.setRGB(
          Math.min(1, _skyColTmp.r * vJ * (1 + 0.04 * (_h11(seed * 5.7) - 0.5))),
          Math.min(1, _skyColTmp.g * vJ),
          Math.min(1, _skyColTmp.b * vJ * (1 + 0.04 * (_h11(seed * 9.3) - 0.5))),
          THREE.LinearSRGBColorSpace
        );
      } else {
        if (st > 6.5) {
          const hp = _h11(seed * 17.3);
          [sr, sg, sb] = hp < 0.35 ? [0.85, 0.80, 0.71] : hp < 0.60 ? [0.80, 0.69, 0.56] : hp < 0.78 ? [0.60, 0.72, 0.66] : hp < 0.90 ? [0.58, 0.68, 0.78] : [0.79, 0.56, 0.44];
        } else if (st > 5.5) {
          const hp = _h11(seed * 31.7);
          [sr, sg, sb] = hp < 0.36 ? [0.86, 0.80, 0.70] : hp < 0.58 ? [0.82, 0.72, 0.58] : hp < 0.74 ? [0.62, 0.74, 0.82] : hp < 0.88 ? [0.66, 0.76, 0.66] : [0.80, 0.58, 0.46];
        } else if (st === 2) {
          [sr, sg, sb] = [0.34, 0.48, 0.62];
        } else if (st === 1) {
          [sr, sg, sb] = [0.74, 0.47, 0.34];
        } else if (st === 4) {
          [sr, sg, sb] = [0.73, 0.68, 0.60];
        } else {
          const hp = _h11(seed * 23.9);
          if (r.h > 34) {
            if ((hp >= 0.44 && hp < 0.71) || hp >= 0.91) isGlassPalette = true;
            [sr, sg, sb] = hp < 0.16 ? [0.86, 0.83, 0.77] : hp < 0.30 ? [0.81, 0.75, 0.65] : hp < 0.44 ? [0.77, 0.81, 0.86]
              : hp < 0.58 ? [0.24, 0.38, 0.54] : hp < 0.71 ? [0.20, 0.40, 0.44] : hp < 0.82 ? [0.50, 0.46, 0.41] : hp < 0.91 ? [0.73, 0.58, 0.46] : [0.32, 0.36, 0.42];
          } else {
            [sr, sg, sb] = hp < 0.24 ? [0.87, 0.82, 0.73] : hp < 0.44 ? [0.81, 0.75, 0.65] : hp < 0.60 ? [0.74, 0.66, 0.56]
              : hp < 0.74 ? [0.68, 0.73, 0.78] : hp < 0.86 ? [0.54, 0.66, 0.74] : [0.76, 0.52, 0.39];
          }
        }
        const vJ = (0.88 + 0.16 * _h11(seed * 3.1)) * 0.93;
        _skyColTmp.setRGB(
          Math.min(1, sr * vJ * (1 + 0.04 * (_h11(seed * 5.7) - 0.5))),
          Math.min(1, sg * vJ),
          Math.min(1, sb * vJ * (1 + 0.04 * (_h11(seed * 9.3) - 0.5))),
          THREE.SRGBColorSpace
        );
      }
      const wR = Math.min(255, Math.max(0, (_skyColTmp.r * 255 + 0.5) | 0));
      const wG = Math.min(255, Math.max(0, (_skyColTmp.g * 255 + 0.5) | 0));
      const wB = Math.min(255, Math.max(0, (_skyColTmp.b * 255 + 0.5) | 0));

      // 2) Exact 1:1 roof color & finish matching building-mat.js (both pitched AND dark concrete/membrane flat roofs -> ZERO color jump at z=0.60!)
      let rR, rG, rB, roofFinish = 0;
      const hasPitchSky = skyRStyle >= 0;
      if (hasPitchSky) {
        let rrS = 0.64, rgS = 0.32, rbS = 0.19;
        if (skyRStyle > 6.72) {
          const sh = _h11(seed * 11.7);
          [rrS, rgS, rbS] = sh < 0.40 ? [0.28, 0.38, 0.33] : sh < 0.72 ? [0.24, 0.36, 0.42] : [0.37, 0.40, 0.44];
          roofFinish = 185;
        } else if (skyRStyle > 6.48) {
          [rrS, rgS, rbS] = [0.22, 0.24, 0.28];
          roofFinish = 215;
        } else if (skyRStyle > 6.29 && skyRStyle < 6.48) {
          const isSl = skyRStyle > 6.35, kh = _h11(seed * 13.3);
          const tarpCut = isSl ? 0.08 : 0.03, zincCut = isSl ? 0.85 : 0.66;
          if (kh < tarpCut) {
            [rrS, rgS, rbS] = kh < tarpCut * 0.58 ? [0.20, 0.36, 0.54] : [0.64, 0.37, 0.21];
            roofFinish = 80;
          } else if (kh < zincCut) {
            const sub = (kh - tarpCut) / Math.max(0.01, zincCut - tarpCut);
            [rrS, rgS, rbS] = sub < 0.48 ? [0.50, 0.39, 0.33] : sub < 0.82 ? [0.43, 0.43, 0.43] : [0.26, 0.39, 0.44];
            roofFinish = 220;
          } else {
            [rrS, rgS, rbS] = _h11(seed * 9.3) < 0.62 ? [0.46, 0.24, 0.16] : [0.35, 0.31, 0.28];
            roofFinish = 20;
          }
        } else if (skyRStyle > 6.23) {
          [rrS, rgS, rbS] = [0.34, 0.23, 0.17];
          roofFinish = 95;
        } else if (skyRStyle > 6.14) {
          [rrS, rgS, rbS] = [0.36, 0.38, 0.41];
          roofFinish = 95;
        } else if (skyRStyle > 6.05) {
          [rrS, rgS, rbS] = [0.22, 0.24, 0.27];
          roofFinish = 105;
        } else {
          const rtI = _h11(seed * 7.7), rt2 = _h11(seed * 3.9);
          if (rtI < 0.74) { rrS = 0.71 - 0.15 * rt2; rgS = 0.35 - 0.08 * rt2; rbS = 0.20 - 0.04 * rt2; }
          else if (rtI < 0.88) { rrS = 0.37; rgS = 0.25; rbS = 0.18; }
          else { rrS = 0.28; rgS = 0.29; rbS = 0.32; }
          roofFinish = 15;
        }
        // Match building-mat.js average rows * vnoise * pbrAO (~0.88 linear factor)
        _skyColTmp.setRGB(rrS * 0.92, rgS * 0.92, rbS * 0.92, THREE.SRGBColorSpace);
        rR = Math.min(255, Math.max(0, (_skyColTmp.r * 255 + 0.5) | 0));
        rG = Math.min(255, Math.max(0, (_skyColTmp.g * 255 + 0.5) | 0));
        rB = Math.min(255, Math.max(0, (_skyColTmp.b * 255 + 0.5) | 0));
      } else if (st === 2 || isGlassPalette) {
        // Exact match to building-mat.js:224 glass tower roof `srgb(vec3(0.19, 0.22, 0.27))`!
        _skyColTmp.setRGB(0.19, 0.22, 0.27, THREE.SRGBColorSpace);
        rR = Math.min(255, Math.max(0, (_skyColTmp.r * 255 + 0.5) | 0));
        rG = Math.min(255, Math.max(0, (_skyColTmp.g * 255 + 0.5) | 0));
        rB = Math.min(255, Math.max(0, (_skyColTmp.b * 255 + 0.5) | 0));
        roofFinish = 160;
      } else {
        // Exact 1:1 match to building-mat.js:218-223 architectural concrete/membrane flat roof (NEVER bright wall color!)
        const rtF = _h11(seed * 8.1);
        const frS = rtF < 0.45 ? [0.35, 0.35, 0.34]
                  : rtF < 0.72 ? [0.28, 0.31, 0.35]
                  : rtF < 0.88 ? [0.41, 0.38, 0.33]
                  : [0.25, 0.26, 0.28];
        // Include average membrane stain & pbrAO (~0.84) from building-mat.js:223
        _skyColTmp.setRGB(frS[0] * 0.88, frS[1] * 0.88, frS[2] * 0.88, THREE.SRGBColorSpace);
        rR = Math.min(255, Math.max(0, (_skyColTmp.r * 255 + 0.5) | 0));
        rG = Math.min(255, Math.max(0, (_skyColTmp.g * 255 + 0.5) | 0));
        rB = Math.min(255, Math.max(0, (_skyColTmp.b * 255 + 0.5) | 0));
        roofFinish = 20;
      }

      // 3) Exact architectural facade typology (0=house, 1=ruko, 2=glass curtain-wall, 3=stone/precast office, 4=apartment, 5=concrete/podium)
      //    Never let >=20m towers fall through to kampung plaster (styId=0)!
      const styId = (isGlassPalette || (r.h >= 44 && typ !== 'apartemen' && st !== 1 && st !== 4)) ? 2
        : ((typ === 'apartemen' && r.h >= 12) || (r.h >= 24 && typ === 'hunian')) ? 4
        : (st === 3 || typ === 'kantor' || typ === 'hotel' || typ === 'institusi' || r.h >= 20) ? 3
        : (typ === 'ruko' || typ === 'komersial' || st > 6.5) ? 1
        : (st === 4 || st === 5 || typ === 'mal' || typ === 'industri') ? 5
        : 0;
      const wallM0 = styId * 32;
      const flatRoofM0 = 7 * 32;
      const flByte = Math.max(0, Math.min(255, Math.round((((r.fl || 3.4) - 2.2) / 3.4) * 255)));
      const seedByte = Math.max(0, Math.min(255, Math.round(_h11(seed * 13.73) * 255)));

      // 4) Emit stepped podium/tower tiers from `fac`, preserving exact silhouettes (NEVER inflate L/U/T shapes into fat OBB boxes/roofs!)
      const keepCourtyard = rings.length > 1 && A >= 400;
      const tiers = fac.length ? fac : [[rings[0], yBase, r.h]];
      for (let ti = 0; ti < tiers.length; ti++) {
        const [rawTierRing, ty0Raw, ty1, tierRise = 0] = tiers[ti];
        const ty0 = ti === 0 ? yBase : ty0Raw;
        const isTopTier = ti === tiers.length - 1;
        const yTopByte = Math.max(1, Math.min(255, Math.round(ty1)));
        let tierRing = rawTierRing;
        let cachedObb = (ti === 0 && skyObb) ? skyObb : null;
        let rectTier = 0;
        let obbMinSpan = 4;
        const needObbCheck = !keepCourtyard && ((isTopTier && hasPitchSky) || (ty1 < 14 && A < 320 && tierRing.length > 5));
        if (needObbCheck) {
          if (!cachedObb) cachedObb = ARCH.obb(tierRing);
          const oL = cachedObb.u1 - cachedObb.u0, oW = cachedObb.v1 - cachedObb.v0;
          obbMinSpan = Math.min(oL, oW);
          const tA = Math.abs(areaR(tierRing));
          rectTier = tA / Math.max(1, oL * oW);
        }
        // Strictly rectangular check (rectTier >= 0.94 & <= 5 verts) guarantees ZERO bloated/wide roofs on zoom-out!
        const isRectTier = rectTier >= 0.94 && tierRing.length <= 5;
        if (!keepCourtyard && tierRing.length > 8) {
          tierRing = _simplifySkyRing(tierRing, ty1 < 18 ? 1.15 : 0.85);
        }
        sgb.addWalls(tierRing, ty0, ty1, wR, wG, wB, wallM0, flByte, seedByte, yTopByte);
        if (keepCourtyard && ti === 0) {
          for (let hi = 1; hi < rings.length; hi++) {
            sgb.addWalls(rings[hi], ty0, ty1, wR, wG, wB, wallM0, flByte, seedByte, yTopByte);
          }
        }
        if (((isTopTier && hasPitchSky) || tierRise) && !keepCourtyard) {
          if (isRectTier && cachedObb) {
            sgb.addPitchedRoof(cachedObb, ty1, Math.max(0.8, skyRoofRise), rR, rG, rB, flByte, seedByte, roofFinish);
          } else {
            sgb.addPolygonHipRoof(tierRing, ty1, Math.max(0.8, skyRoofRise), obbMinSpan, rR, rG, rB, flByte, seedByte, roofFinish);
          }
        } else {
          const capRings = (keepCourtyard && ti === 0) ? rings : [tierRing];
          sgb.addFlatCap(capRings, ty1, rR, rG, rB, flatRoofM0, flByte, seedByte, roofFinish);
        }
      }
      if (machRing && machH > 0.5) {
        const mTop = Math.min(255, Math.round(r.h + machH));
        sgb.addWalls(machRing, r.h, r.h + machH, rR, rG, rB, 5 * 32, flByte, seedByte, mTop);
        sgb.addFlatCap([machRing], r.h + machH, rR, rG, rB, flatRoofM0, flByte, seedByte, 20);
      }
    }
    r.typ = typ;
    // The disaster collapse draws bespoke shells falling as their own geometry.
    if (BESPOKE_DET_IDS.has(r.id)) r.bespoke = true;
    if (!r.lm && !BESPOKE_DET_IDS.has(r.id)) {
      MODB.push({ r, ring: rings[0], holes: rings.slice(1), machRing, machH, c, seed, mh, fac, top, typ, A, major: r.h >= 40 || (r.n && A > 1500) });
    } else if (!/Monas|Monumen Nasional/i.test(r.n || '')) {
      WORLD_B_EXTRA_BLDG.push({ r, ring: rings[0], holes: rings.slice(1), machRing, machH, c, seed, mh, fac, top, typ, A, major: r.h >= 40 });
    }
    r.topRing = isJacket ? (top === rings[0] ? origRing : (() => { const tc = centroid(top); return top.map(([x, z]) => [tc[0] + (x - tc[0]) * 1.028, tc[1] + (z - tc[1]) * 1.028]); })()) : top;
    if (r.dome) {
      if (Array.isArray(r.dome)) { const [dx, dz, dr, big] = r.dome; (big ? domesBig : domes).push([dx * Qd, r.h, dz * Qd, dr, id]); if (big) { ctx.state.ISTIQLAL = { r, id, c: [dx * Qd, dz * Qd], h: r.h, dr }; FT[id].top = r.h + dr + 8; } }
      else { domes.push([c[0], r.h, c[1], Math.min(7.5, Math.max(2.4, Math.sqrt(Math.max(16, A)) * 0.24)), id]); }
    }
  }
  { const bm = buildingMat(); if (ctx.state.ISTIQLAL) U.uIsqC.value.set(ctx.state.ISTIQLAL.c[0], ctx.state.ISTIQLAL.c[1]);
    // Option 1 Architectural Macro-Facade Overview LOD2 Skyline (49 DCs, Nyquist-safe glazing + real sky Fresnel + sloped roof PBR + matched night cascade!)
    if (SkyBk.size > 0) {
      const skyMatRaw = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.78, metalness: 0.06,
      });
      // Opt out of generic _uniArch/_isPlainLMK triplanar noise & far-roughness clamp (preserves crisp macro glass Fresnel + cuts fragment ALU!)
      skyMatRaw.userData.hasArchPBR = true;
      const skyMat = patch(skyMatRaw, 'bldLod2', sh => {
        sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
          attribute vec4 aSkyMeta;
          varying vec4 vSkyMeta;
          varying vec3 vSkyWN;`);
        sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          vSkyMeta = aSkyMeta;
          vec3 _skN0 = mat3(modelMatrix) * objectNormal;
          vSkyWN = dot(_skN0, _skN0) > 1e-8 ? normalize(_skN0) : vec3(0.0, 1.0, 0.0);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', `#include <common>
          varying vec4 vSkyMeta;
          varying vec3 vSkyWN;`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          float _sty = floor(vSkyMeta.x * 255.0 / 32.0 + 0.5);
          float _flH = 2.2 + vSkyMeta.y * 3.4;
          float _sd  = vSkyMeta.z;
          float _ext = vSkyMeta.w;
          float _winM = 0.0;
          float _glassK = 0.0;
          float _metalRoof = 0.0;
          float _hC = abs(vSkyWN.x) > abs(vSkyWN.z) ? vWPos.z : vWPos.x;
          float _fy = vWPos.y / _flH;
          float _fwY = max(fwidth(_fy), 1e-4);
          float _bayW = _sty > 1.5 && _sty < 2.5 ? 2.4 : (_sty > 2.5 && _sty < 4.5 ? 3.4 : 2.8);
          float _fx = _hC / _bayW;
          float _fwX = max(fwidth(_fx), 1e-4);
          float _fwR = max(max(fwidth(vWPos.x), fwidth(vWPos.z)), 1e-4);
          if (_sty >= 5.5) {
            if (_sty < 6.5) {
              /* Pitched roof: real slope highlight + strictly sub-Nyquist fwidth() tile modulation */
              _metalRoof = smoothstep(0.55, 0.85, _ext);
              float _rAA = 1.0 - smoothstep(0.22, 0.58, _fwR);
              float _rVar = 0.94 + 0.10 * sin((vWPos.x + vWPos.z) * 1.85 + _sd * 31.0) * _rAA;
              float _slopeK = 0.90 + 0.14 * clamp(vSkyWN.y, 0.0, 1.0);
              diffuseColor.rgb *= _slopeK * _rVar;
            } else {
              /* Flat roof deck: fwidth()-filtered mechanical/membrane patch variation (zero far shimmer!) */
              float _fAA = 1.0 - smoothstep(0.38, 1.15, _fwR);
              float _dPat = mix(0.96, 0.90 + 0.12 * hash12(floor(vWPos.xz * 0.11) + _sd * 17.0), _fAA);
              diffuseColor.rgb *= _dPat;
            }
          } else {
            /* Macro-Facade Wall Grammar (strictly sub-Nyquist fwidth() < 0.46 cycles/px -> zero aliasing/shimmer!) */
            float _aaY = 1.0 - smoothstep(0.18, 0.44, _fwY);
            float _aaY2 = 1.0 - smoothstep(0.18, 0.46, _fwY * 0.5);
            float _aaX = 1.0 - smoothstep(0.16, 0.42, _fwX);
            float _frY = fract(_fy);
            float _frY2 = fract(_fy * 0.5);
            float _frX = fract(_fx);
            float _gAo = mix(0.70, 1.0, 1.0 - exp(-max(vWPos.y, 0.0) / 7.5));
            float _yTopM = _ext * 255.0;
            float _topRim = 1.0 - 0.24 * (1.0 - smoothstep(0.0, 1.8, _yTopM - vWPos.y));
            float _grndBand = 1.0 - smoothstep(3.2, 4.6, vWPos.y);
            if (_sty > 1.5 && _sty < 2.5) {
              /* Curtain-wall glass tower: deep reflective glazing ribbons + bright metallic spandrels (2-floor octave fallback at far overview) */
              float _b1 = smoothstep(0.14, 0.26, _frY) * (1.0 - smoothstep(0.80, 0.92, _frY));
              float _b2 = smoothstep(0.16, 0.30, _frY2) * (1.0 - smoothstep(0.76, 0.90, _frY2));
              float _band = mix(mix(0.64, _b2, _aaY2 * 0.85), _b1, _aaY);
              float _bay = smoothstep(0.08, 0.18, _frX) * (1.0 - smoothstep(0.86, 0.96, _frX));
              _winM = _band * mix(0.88, _bay, _aaX * 0.58);
              _glassK = 1.0;
              vec3 _gTint = mix(diffuseColor.rgb * 0.24, vec3(0.025, 0.06, 0.105), 0.64);
              diffuseColor.rgb = mix(diffuseColor.rgb * 1.06, _gTint, _winM) * _gAo * _topRim;
            } else if (_sty > 2.5 && _sty < 3.5) {
              /* Precast / stone office & institutional: rhythmic horizontal window ribbons + solid piers */
              float _b1 = smoothstep(0.22, 0.34, _frY) * (1.0 - smoothstep(0.74, 0.86, _frY));
              float _b2 = smoothstep(0.22, 0.36, _frY2) * (1.0 - smoothstep(0.72, 0.86, _frY2));
              float _band = mix(mix(0.42, _b2, _aaY2 * 0.80), _b1, _aaY);
              float _bay = smoothstep(0.14, 0.26, _frX) * (1.0 - smoothstep(0.78, 0.90, _frX));
              _winM = _band * mix(0.76, _bay, _aaX * 0.68);
              _glassK = 0.82;
              vec3 _gTint = vec3(0.028, 0.055, 0.095);
              diffuseColor.rgb = mix(diffuseColor.rgb * 1.02, _gTint, _winM * 0.92) * _gAo * _topRim;
            } else if (_sty > 3.5 && _sty < 4.5) {
              /* Apartment tower: crisp bright balcony slab stripes + deep shadowed recessed loggias */
              float _b1 = smoothstep(0.24, 0.36, _frY) * (1.0 - smoothstep(0.76, 0.88, _frY));
              float _b2 = smoothstep(0.24, 0.38, _frY2) * (1.0 - smoothstep(0.74, 0.88, _frY2));
              float _band = mix(mix(0.44, _b2, _aaY2 * 0.82), _b1, _aaY);
              float _bay = smoothstep(0.10, 0.22, _frX) * (1.0 - smoothstep(0.82, 0.94, _frX));
              _winM = _band * mix(0.80, _bay, _aaX * 0.55);
              _glassK = 0.62;
              vec3 _gTint = vec3(0.04, 0.055, 0.08);
              diffuseColor.rgb = mix(diffuseColor.rgb * 1.06, _gTint, _winM * 0.86) * _gAo * _topRim;
            } else if (_sty > 0.5 && _sty < 1.5) {
              /* Ruko / shophouse: dark shaded retail ground arcade + punched upper bays */
              float _band = smoothstep(0.26, 0.40, _frY) * (1.0 - smoothstep(0.74, 0.88, _frY));
              float _bay = smoothstep(0.18, 0.32, _frX) * (1.0 - smoothstep(0.72, 0.86, _frX));
              _winM = mix(0.24, _band * mix(0.58, _bay, _aaX * 0.70), _aaY) * (1.0 - _grndBand * 0.6);
              _glassK = 0.48;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.055, 0.075), _winM * 0.82);
              diffuseColor.rgb *= mix(1.0, 0.56, _grndBand * 0.75) * _gAo * _topRim;
            } else if (_sty > 4.5) {
              /* Concrete / parking podium / mall: broad horizontal louver stripes */
              float _louv = smoothstep(0.32, 0.48, _frY) * (1.0 - smoothstep(0.72, 0.86, _frY));
              _winM = mix(0.20, _louv * 0.58, _aaY);
              _glassK = 0.24;
              diffuseColor.rgb *= (1.0 - _winM * 0.54) * _gAo * _topRim;
            } else {
              /* Kampung / residential plaster: warm eave shade + compact punched windows */
              float _band = smoothstep(0.30, 0.45, _frY) * (1.0 - smoothstep(0.72, 0.86, _frY));
              float _bay = smoothstep(0.22, 0.36, _frX) * (1.0 - smoothstep(0.68, 0.82, _frX));
              _winM = mix(0.14, _band * mix(0.45, _bay, _aaX * 0.70), _aaY);
              _glassK = 0.30;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.055, 0.065), _winM * 0.74) * _gAo * _topRim;
            }
          }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          /* Overview skyline roughness floor >= 0.36 kills subpixel specular fireflies & over-sharpened shimmer at zoom-out! */
          float _farSpecK = 1.0 - smoothstep(0.30, 0.75, uZoom);
          roughnessFactor = mix(mix(0.84, 0.54, _metalRoof), mix(0.42, 0.36, _glassK), _winM);
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.62), _farSpecK);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          metalnessFactor = mix(mix(0.04, 0.22, _metalRoof), mix(0.12, 0.26, _glassK), _winM);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
          if (_winM > 0.05 && uCel < 0.99) {
            vec3 _vL2 = normalize(vViewPosition);
            vec3 _nL2 = normalize(normal);
            float _1vL2 = 1.0 - clamp(dot(_nL2, _vL2), 0.0, 1.0);
            float _frL2 = 0.14 + 0.86 * (_1vL2 * _1vL2 * _1vL2);
            /* Ortho-accurate Sky-Ramp Glass + overcast & zoom-out specular AA damping */
            vec3 _nW2 = normalize((vec4(_nL2, 0.0) * viewMatrix).xyz);
            vec3 _vW2 = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
            float _skyRampL2 = clamp(reflect(-_vW2, _nW2).y * 0.5 + 0.35, 0.0, 1.0);
            float _ovL2 = (uRainOn < 0.005 && uOvercast < 0.02) ? 0.0 : max(sampleWeatherLUT(vWPos.xz).a, uOvercast * 0.90);
            float _zSpecL2 = smoothstep(0.28, 0.72, uZoom);
            vec3 _skyR = mix(uSkyHorCol, uSkyZenCol, _skyRampL2) * (1.0 - _ovL2 * 0.65) * _frL2 * _winM * (0.16 + 0.22 * _glassK) * (0.55 + 0.45 * _zSpecL2) * (1.0 - uNight * 0.82);
            reflectedLight.indirectSpecular += _skyR;
            if (uNight < 0.85 && _ovL2 < 0.85 && _zSpecL2 > 0.02) {
              vec3 _dNL2x = dFdx(_nL2), _dNL2y = dFdy(_nL2);
              float _svL2 = clamp(dot(_dNL2x, _dNL2x) + dot(_dNL2y, _dNL2y), 0.0, 0.5);
              float _vdL2 = 1.0 / (1.0 + _svL2 * 24.0);
              float _albL2 = max(dot(max(diffuseColor.rgb, vec3(0.03)), vec3(0.2126, 0.7152, 0.0722)), 0.03);
              float _litL2 = smoothstep(0.03, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albL2) * _stylSh * _sunTrans;
              vec3 _lL2 = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
              float _sfL2 = smoothstep(0.05, 0.50, dot(_nL2, _lL2)) * _litL2;
              float _ndH2 = max(dot(_nL2, normalize(_vL2 + _lL2)), 0.0);
              float _n2 = _ndH2 * _ndH2, _n4 = _n2 * _n2, _n8 = _n4 * _n4;
              float _glint = _n8 * _n8 * _n4 * _sfL2 * _winM * _glassK * 0.26 * _vdL2 * _zSpecL2 * (1.0 - uNight);
              reflectedLight.directSpecular += uSunCol * _glint;
            }
          }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float _darkL2 = max(max(uNight, uStormDark * 0.92), smoothstep(0.60, 0.92, uOvercast) * 0.55);
          if (_darkL2 > 0.01 && _sty < 5.5 && _winM > 0.06) {
            /* 1:1 Nyquist-safe macro night & storm windows synced with building-mat.js (consistent across z=0.60 swap!) */
            float _hhL2 = uHour < 12.0 ? uHour + 24.0 : uHour;
            float _isOff = (_sty > 1.5 && _sty < 3.5) ? 1.0 : 0.0;
            float _isApt = (_sty > 3.5 && _sty < 4.5) ? 1.0 : 0.0;
            float _mOn = _isOff > 0.5 ? 17.65 : 17.80;
            float _mOff = _isOff > 0.5 ? 20.6 : 23.2;
            vec2 _mStep = vec2(max(_bayW * 2.2, 5.8), max(_flH * 1.45, 4.6));
            vec2 _mCoord = vec2(_hC, vWPos.y) / _mStep;
            vec2 _mFw = max(vec2(fwidth(_mCoord.x), fwidth(_mCoord.y)), vec2(1e-4));
            vec2 _mCid = floor(_mCoord);
            vec2 _mFr = fract(_mCoord);
            float _mFB = smoothstep(0.16 - _mFw.y, 0.28 + _mFw.y, _mFr.y) * (1.0 - smoothstep(0.78 - _mFw.y, 0.90 + _mFw.y, _mFr.y));
            float _mCB = smoothstep(0.12 - _mFw.x, 0.24 + _mFw.x, _mFr.x) * (1.0 - smoothstep(0.80 - _mFw.x, 0.92 + _mFw.x, _mFr.x));
            float _nyqX = smoothstep(0.28, 0.72, _mFw.x);
            float _nyqY = smoothstep(0.28, 0.72, _mFw.y);
            float _nyqAll = max(_nyqX, _nyqY);
            float _fRnd = hash11(_mCid.y * 5.13 + _sd * 79.0);
            float _mRnd = hash12(_mCid * 3.71 + _sd * 113.0);
            float _bRnd = hash11(_sd * 47.3);
            float _stL2 = smoothstep(0.12 + _bRnd * 0.34 + _fRnd * 0.16, 0.34 + _bRnd * 0.34 + _fRnd * 0.16, uStormDark) * 0.90;
            float _stag = max(
              smoothstep(_mOn + _fRnd * 0.75, _mOn + _fRnd * 0.75 + 0.14, _hhL2)
              * (1.0 - smoothstep(_mOff + _fRnd * 3.2, _mOff + _fRnd * 3.2 + 0.25, _hhL2)),
              max(_stL2, smoothstep(0.60, 0.92, uOvercast) * 0.65 * _isOff)
            );
            float _flActive = _isOff > 0.5 ? step(0.38, _fRnd) : 1.0;
            float _occCut = _isOff > 0.5 ? 0.56 : (_isApt > 0.5 ? 0.64 : 0.72);
            float _cellLit = step(_occCut, _mRnd) * _flActive * mix(_mCB, 0.48, _nyqX) * _stag;
            float _rowAvg = (0.18 + 0.30 * _fRnd) * _flActive * mix(_mFB, 0.46, _nyqY) * _stag;
            float _mLit = mix(_cellLit * _mFB, _rowAvg, _nyqAll) * _winM * smoothstep(2.4, 9.5, vWPos.y);
            vec3 _wCol = _isOff > 0.5
              ? mix(vec3(1.0, 0.82, 0.52), vec3(0.84, 0.91, 1.0), step(0.68, _mRnd) * step(0.45, _bRnd))
              : (_mRnd > 0.86 ? vec3(0.86, 0.92, 1.0) : _mRnd > 0.65 ? vec3(1.0, 0.80, 0.48) : vec3(1.0, 0.66, 0.32));
            _wCol = mix(_wCol, vec3(0.98, 0.78, 0.46), _nyqAll * 0.65);
            float _farGain = mix(0.82, 0.58, _nyqAll) * (0.88 + 0.24 * _isOff);
            totalEmissiveRadiance += _wCol * _mLit * _darkL2 * _farGain;
          }`);
      }, { noRk: true });
      for (const sgb of SkyBk.values()) {
        const sg = sgb.build();
        if (!sg) continue;
        attachCpuDropOnUpload(sg, false);
        const sm = new THREE.Mesh(sg, skyMat);
        sm.castShadow = true;
        sm.receiveShadow = true;
        sm.visible = false;
        sm.matrixAutoUpdate = false;
        sm.updateMatrix();
        /* Hidden until zoom < 0.60, so it is never uploaded and attachCpuDropOnUpload never fires: on mobile let the
           cold store park the ~50 MB CPU copy and warm it on the first overview; desktop keeps it instant. */
        sm.userData.noCold = !ctx.CFG?.mobileLite;
        sm.userData.unit = 'bldLod2';
        scene.add(sm);
        OVERVIEW_SKYLINE.push(sm);
      }
      SkyBk.clear();
    }
    const cx0 = _initCx, cz0 = _initCz;
    const CH = CH_INIT;
    if (isMobileLazy) {
      // O(viewport) Lazy Building Chunk Streamer + LRU Eviction for Mobile Unified Memory (cuts bld RAM ~500+ MB!)
      const mUltra = !!ctx.CFG?.memLean;
      const baseLoadR = mUltra ? 1050 : 1450;
      const maxLoadR = mUltra ? 1750 : 2400;
      const maxResident = mUltra ? 15 : 26;
      const chunks = [];
      let totalOps = 0;
      for (const [ck, lazy] of Bk) {
        if (!lazy.ops.length) continue;
        const [ix, iz] = ck.split(',').map(Number);
        const tx = SX0 + (ix + 0.5) * CH, tz = SZ0 + (iz + 0.5) * CH;
        chunks.push({ ck, tx, tz, ops: lazy.ops, mesh: null, lastFrame: 0 });
        totalOps += lazy.ops.length;
      }
      Bk.clear();
      ctx.mobileBldgStreamer = createMobileBldgStreamer({
        cellSize: CH, originX: SX0, originZ: SZ0,
        ctx, chunks, baseLoadR, maxLoadR, maxResident, bm, scene, REAL_BLDG, GB,
        kParapetGb: _kParapetGb, kHipGb: _kHipGb, cx0, cz0, totalOps,
      });
    } else {
      // Desktop path: near chunks built immediately into GB, far chunks replayed lazily from compact LazyGB tuples in tileStream
      const keepCpuPick = false;
      const attachGeo = (g) => {
        if (!g) return;
        attachCpuDropOnUpload(g, keepCpuPick);
        const m = new THREE.Mesh(g, bm);
        m.castShadow = m.receiveShadow = true;
        m.visible = (ctx.CEL?.cur || 0) <= 0.35 && !ctx.state._inLod2Overview;
        m.updateMatrixWorld(true);
        m.matrixAutoUpdate = false;
        scene.add(m); PICK.push(m); REAL_BLDG.push(m);
        ctx.coldStore?.adoptMesh?.(m);
        ctx.state._staticVisDirty = true;
        // A desktop replay only appends a leaf. Don't invalidate a clean
        // registry for the same mesh that the delta sync just registered.
        if (!ctx.shadowRegistry?.appendRealBldg?.(m)) ctx.state._rescanShadows = true;
      };
      for (const [ck, item] of Bk) {
        const [ix, iz] = ck.split(',').map(Number);
        const tx = SX0 + (ix + 0.5) * CH, tz = SZ0 + (iz + 0.5) * CH;
        if (!item._isLazy) {
          attachGeo(item.build());
        } else if (item.ops.length) {
          const ops = item.ops;
          const halfC = CH * 0.5;
          ctx.buildField?.holdRegionBox?.(tx - halfC, tz - halfC, tx + halfC, tz + halfC);
          ctx.tileStream.enqueueTask(`bldg:${ck}`, tx, tz, CH * 0.72,
            createBuildingReplay(ops, GB, _kParapetGb, _kHipGb, attachGeo, () => {
              ctx.buildField?.releaseRegionBox?.(tx - halfC, tz - halfC, tx + halfC, tz + halfC);
            }));
        }
      }
      Bk.clear();
    }
  }
  const mkDomes = (arr, mat) => { if (!arr.length) return; const gs = arr.map(([x, y, z, rad, id]) => { const g = new THREE.SphereGeometry(rad, rad > 15 ? 40 : 10, rad > 15 ? 18 : 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(); g.scale(1, rad > 15 ? 0.82 : 1, 1); g.translate(x, y, z); g.deleteAttribute('uv'); return setMeta(g, id); });
    const dg = mergeGeometries(gs); quantizeMobileGeometry(dg, { dropMeta: true }); attachCpuDropOnUpload(dg, false); const m = new THREE.Mesh(dg, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); PICK.push(m); gs.forEach(x => x.dispose()); };
  mkDomes(domes, domeG); mkDomes(domesBig, domeW);
  ctx.ARCH = ARCH; ctx.MODB = MODB;
  /* buildModules(MODB) kini dipanggil SEKALI setelah building:part (MODB_P) digabung di initMonasHIPlazas -> nol rebuild RG/UG/material ganda!
     ROOFD offline lama (10.007 kotak & tabung biru acak) dipensiunkan total: dulu bikin duplikasi & benda melayang di atas setback/courtyard/landmark. */
  window.__roofDetail = []; window.__roofDrop = ctx.state.ROOFD.length / 5;
}

/* ---------- building:part OSM (Monas 3D, minaret Istiqlal, menara bertingkat) ---------- */
GB.prototype.frustum = function (ring, y0, y1, k, info, fl) { // dinding miring: ring atas diskala k ke centroid
  const [cx, cz] = centroid(ring), top = ring.map(p => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]); let per = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], a1 = top[i], b1 = top[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
    const A0 = new THREE.Vector3(a[0], y0, a[1]), B0 = new THREE.Vector3(b[0], y0, b[1]), A1 = new THREE.Vector3(a1[0], y1, a1[1]), B1 = new THREE.Vector3(b1[0], y1, b1[1]);
    const n = new THREE.Vector3().subVectors(B0, A0).cross(new THREE.Vector3().subVectors(A1, A0)).normalize().negate(), t = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l];
    for (const [P, u, v] of [[A0, per, y0], [A1, per, y1], [B1, per + l, y1], [A0, per, y0], [B1, per + l, y1], [B0, per + l, y0]]) this.v(P.x, P.y, P.z, [n.x, n.y, n.z], u, v, t, info, fl);
    per += l; }
  this.cap([top], y1, [info[0], info[1], 1, y1], fl);
};
const squareLathe = (cx, cz, prof, rot = Math.PI / 4) => { // profil [y, halfWidth] -> tubuh persegi
  const P = []; for (let i = 0; i < prof.length - 1; i++) { const [y0, w0] = prof[i], [y1, w1] = prof[i + 1];
    for (let k = 0; k < 4; k++) { const a0 = rot + k * Math.PI / 2, a1 = a0 + Math.PI / 2, c0 = [Math.cos(a0), Math.sin(a0)], c1 = [Math.cos(a1), Math.sin(a1)], s2 = Math.SQRT2;
      const v = [[cx + c0[0] * w0 * s2, y0, cz + c0[1] * w0 * s2], [cx + c1[0] * w0 * s2, y0, cz + c1[1] * w0 * s2], [cx + c1[0] * w1 * s2, y1, cz + c1[1] * w1 * s2], [cx + c0[0] * w1 * s2, y1, cz + c0[1] * w1 * s2]];
      P.push(...v[0], ...v[2], ...v[1], ...v[0], ...v[3], ...v[2]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
const LATTICE = []; // geometri rangka besi tembus pandang (brise-soleil, pagar baja)
const KAT_LATTICE = [];

  Object.assign(ctx, {
    ARCH, BID, HALTE_OSM, ISQ, KAT_LATTICE, LATTICE, LENGGANG, LENGGANG_IDS, MODB, OCC, OVERVIEW_SKYLINE, REAL_BLDG, WORLD_B_EXTRA_BLDG, domeM, domeW, goldM, insetRing, marble, monasFlameM, monasMarble, monasPlazaMat, parseHex, squareLathe
  });
}
