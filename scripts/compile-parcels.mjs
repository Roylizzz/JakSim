import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fuseRecords } from '../src/data/osm-loader.js';
import {
  CIVIC_KIND,
  CIVIC_KIND_NAME,
  GROUP_KIND,
  FENCE_STYLE,
  COMPOUND_ROLE,
  DISTRICT_CODE,
  DISTRICT_ID_LIST,
  FRONT_ACCESS,
  SIDEWALK_ROAD_CLASSES,
  SIDEWALK_STRIP_M,
  INFERRED_TYP,
  INFERRED_TYP_NAME,
  INFERRED_LU,
  INFERRED_LU_NAME,
  INFER_SOURCE,
  RES_TIER_CODE,
  FRONT_CONFIDENCE_MIN_STREET,
  isInstitutionalCivic,
  classifyCivicKind,
  classifyOvertureCategory,
  classifyRoadAccess,
  classifyStreetNameCue,
  isComplexRoadName,
  isModernClusterName,
} from '../src/world/buildings/civic-taxonomy.js';
import { buildOwnershipIndex } from './lib/ownership-index.mjs';
import { applySiteRoles, buildSiteIndex, resolveSiteOwnership, roadBetween } from './world-compiler/site-ownership.mjs';
import { compileRetail, retailInputs } from './world-compiler/site-retail.mjs';
import { PLACE_PINS } from '../src/data/place-pins.js';
import {
  resolveJakartaDistrict,
  resolveResidentialTier,
  isEliteResidentialDistrict,
} from '../src/world/buildings/regional-grammars/jakarta-districts.js';
import { RDTR_CODE_PJ, rdtrCodeIndex, resolveRdtrResidentialTier } from '../src/world/buildings/rdtr-zoning.js';
import {
  RES_REASON, FIDELITY_TIER_NAME, NAMED_PLACE_MIN_CONF, EVIDENCE_MAGIC, EVIDENCE_VERSION,
  EVIDENCE_HEADER_BYTES, EVIDENCE_STRIDE, fidelityTier, packEvidence,
} from '../src/world/buildings/evidence-codes.js';

/**
 * Build-Time Jakarta Urban Graph, Parcel Metadata & Site Surface Trim-Sheet Compiler (JKP5).
 * Outputs isolated artifacts under public/compiled/ so it never collides with compile-world.mjs:
 *  - public/compiled/parcels.bin.gz    : JKP5 header (16B) + 40 bytes/building (64-bit hash + frontage edge
 *      run, public sidewalk strip vs private setback, access kind, frontage confidence, side/rear clearances,
 *      road class, real OSM street name index, ruko strip & civic compound graph, Indonesian civic taxonomy +
 *      POI/area binding, full-slab district code, junction proximity, ownership, plus graph-propagated
 *      inferredTyp, inferredLu, block-coherent clusterStyle, provenance, resTier, & street-context flags)
 *      + compact UTF-8 street-name string table.
 *  - public/compiled/site-trim.bin.gz  : 1024x512 RGBA8 albedo + PBR 8-tile site trim sheet
 *  - public/compiled/parcels-meta.json : manifest, urban-graph stats & SHA256 cache guard
 */

const EXPANDED = process.argv.includes('--expanded');
const CANONICAL = process.argv.includes('--canonical');
const DATA_PATH = CANONICAL ? 'public/data/jakpus-canonical.json.gz' : EXPANDED ? 'public/data/jakpus-expanded.json.gz' : 'public/data/jakpus.json.gz';
const ENRICH_PATH = 'public/data/overture-enrichment.json.gz';
const GAPFILL_PATH = 'public/data/overture-gapfill.json.gz';
const RDTR_PATH = 'data/rdtr/rdtr-zoning.json.gz';
const OWNERSHIP_LIB_PATH = 'scripts/lib/ownership-index.mjs';
const SCRIPT_PATH = 'scripts/compile-parcels.mjs';
const OUT_DIR = 'public/compiled';
const VARIANT = CANONICAL ? 'canonical' : EXPANDED ? 'expanded' : 'core';
const variantFile = (base, ext) => VARIANT === 'core' ? `${base}.${ext}` : `${base}-${VARIANT}.${ext}`;
const META_PATH = path.join(OUT_DIR, variantFile('parcels-meta', 'json'));
const PARCELS_PATH = path.join(OUT_DIR, variantFile('parcels', 'bin.gz'));
const EVIDENCE_PATH = path.join(OUT_DIR, variantFile('parcels-evidence', 'bin.gz'));
const TRIM_PATH = path.join(OUT_DIR, variantFile('site-trim', 'bin.gz'));
const WORLD_PATH = path.join(OUT_DIR, variantFile('world', 'json.gz'));
const AUDIT_PATH = path.join(OUT_DIR, variantFile('site-audit', 'json.gz'));
const COVERAGE_PATH = path.join(OUT_DIR, variantFile('coverage', 'json.gz'));
const PARCEL_MAGIC = 0x37504b4a; // 'JKP7' little-endian
const VERSION = 7;
const HEADER_BYTES = 16;
const RECORD_STRIDE = 48;

const hasEnrichFile = fs.existsSync(ENRICH_PATH);
const hasGapfillFile = fs.existsSync(GAPFILL_PATH);
const hasRdtrFile = fs.existsSync(RDTR_PATH);
// RDTR is a tracked input: compiling without it yields a different world, which surfaces later as stale site cohorts.
if (!hasRdtrFile) throw new Error(`compile-parcels: missing ${RDTR_PATH}; check .vercelignore or the checkout`);
const ifStale = process.argv.includes('--if-stale');
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// Output artifacts are recompressed on every build machine; gzip bytes vary across Node/zlib versions, so artifact identity must hash the decompressed payload.
const digestData = file => crypto.createHash('sha256').update(zlib.gunzipSync(fs.readFileSync(file))).digest('hex');

const jakpusGz = fs.readFileSync(DATA_PATH);
const hash = crypto.createHash('sha256').update(jakpusGz);
hash.update(fs.readFileSync(SCRIPT_PATH));
// Dependency-aware parcel input hash: hash the deterministic ownership index output + actual compiler/taxonomy modules
// instead of hashing every unrelated `.js` file in `src/` (kills deployment-wide cache-bust cascades on UI/sim/audio edits!).
const _ownershipForHash = buildOwnershipIndex(process.cwd());
const _ownEntries = [..._ownershipForHash.own.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([id, v]) => [id, Boolean(v)]);
const _idEntries = [];
for (const [id, refs] of [..._ownershipForHash.byId.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const idRefs = refs
    .filter(r => r.role === 'identity')
    .map(r => [r.name ?? '', r.type ?? '', Boolean(r.ownFlag)]);
  if (idRefs.length) _idEntries.push([id, idRefs]);
}
hash.update(JSON.stringify({ own: _ownEntries, identity: _idEntries }));
for (const depFile of [
  'src/data/osm-loader.js',
  'src/data/place-pins.js',
  'src/world/buildings/civic-taxonomy.js',
  'src/world/buildings/rdtr-zoning.js',
  'src/world/buildings/evidence-codes.js',
  'src/world/buildings/regional-grammars/jakarta-districts.js',
  OWNERSHIP_LIB_PATH,
  'scripts/world-compiler/site-ownership.mjs',
  'scripts/world-compiler/site-retail.mjs',
  ...retailInputs,
]) {
  if (fs.existsSync(depFile)) hash.update(depFile).update(digest(depFile));
}
if (hasEnrichFile) hash.update(fs.readFileSync(ENRICH_PATH));
if (hasGapfillFile) hash.update(fs.readFileSync(GAPFILL_PATH));
if (hasRdtrFile) hash.update(fs.readFileSync(RDTR_PATH));
const sha256 = hash.digest('hex');

if (ifStale && fs.existsSync(META_PATH)) {
  try {
    const prev = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
    if (
      prev.version === VERSION &&
      prev.sha256 === sha256 &&
      prev.parcels?.collisions === 0 &&
      prev.parcels?.stride === RECORD_STRIDE &&
      [PARCELS_PATH, EVIDENCE_PATH, TRIM_PATH, WORLD_PATH, COVERAGE_PATH, AUDIT_PATH].every(f => fs.existsSync(f) && prev.outputs?.[f] === digestData(f))
    ) {
      console.log('[compile-parcels] Up-to-date (sha256 match), skipping.');
      process.exit(0);
    }
  } catch (_) {}
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const tStart = performance.now();

function fnv1a32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function murmur3_32(str, seed = 0x9e3779b1) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    let k = str.charCodeAt(i);
    k = Math.imul(k, 0xcc9e2d51) >>> 0;
    k = ((k << 15) | (k >>> 17)) >>> 0;
    k = Math.imul(k, 0x1b873593) >>> 0;
    h ^= k;
    h = ((h << 13) | (h >>> 19)) >>> 0;
    h = (Math.imul(h, 5) + 0xe6546b64) >>> 0;
  }
  h ^= str.length;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function areaR(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function orientOuterCCW(ring) {
  // Matches src/core/math.js orient() convention: outer ring has signed area > 0 so outward normal is [dz/l, -dx/l]
  if (areaR(ring) < 0) return ring.slice().reverse();
  return ring;
}

function roadClassCode(c) {
  if (!c) return 1;
  if (/^(motorway|trunk|primary)/.test(c)) return 5;
  if (/^secondary/.test(c)) return 4;
  if (/^tertiary/.test(c)) return 3;
  if (/^(residential|unclassified)/.test(c)) return 2;
  return 1; // living_street, service, pedestrian, footway
}

function overtureHeightEvidence(ovEnr) {
  const exact = Number.isFinite(ovEnr?.h) && ovEnr.h >= 2.5 && ovEnr.h <= 500 ? +ovEnr.h : 0;
  const floors = !exact && Number.isFinite(ovEnr?.fl) && ovEnr.fl >= 1 && ovEnr.fl <= 100 ? ovEnr.fl * 3.3 : 0;
  return { exact, floors, height: exact || floors };
}

function canBindOvertureHeight(r, evidence) {
  if (!evidence.height) return false;
  const src = r.heightSource;
  if (src) {
    if (src === 'exact_osm_height' || src === 'verified_overture_height' || src === 'curated_bespoke_override') return false;
    if (src === 'inferred_osm_levels' || src === 'inferred_osm_levels_minlevel_conflict_repaired' || src === 'inferred_overture_floors') return evidence.exact > 0;
    if (src === 'heuristic_type_area_estimate' || src === 'missing_procedural_estimate' || src === 'legacy_compact_height_unprovenanced') return evidence.exact > 0;
    return false;
  }
  return r.hs !== 0;
}

function compileParcels(RAW) {
  const t0 = performance.now();
  const META = RAW[0];
  const Qd = META.q;

  // RDTR zoning prior (planning intent). Rings are projected once into world XZ and bucketed on a 64 m grid.
  const RDTR_CS = 64;
  const RDTR_G = new Map();
  let rdtrMeta = null;
  if (hasRdtrFile) {
    const snap = JSON.parse(zlib.gunzipSync(fs.readFileSync(RDTR_PATH)).toString('utf8'));
    rdtrMeta = snap.meta;
    const [LON0, LAT0, KX, KZ] = META.o;
    for (const f of snap.features) {
      const code = rdtrCodeIndex(f.z);
      if (!code) continue;
      const rings = f.r.map(ring => ring.map(([lon, lat]) => [(lon - LON0) * KX, -(lat - LAT0) * KZ]));
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of rings[0]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const poly = { id: f.id, code, kb: f.kb, kdb: f.kdb, rings, x0, x1, z0, z1 };
      for (let gx = Math.floor(x0 / RDTR_CS); gx <= Math.floor(x1 / RDTR_CS); gx++) {
        for (let gz = Math.floor(z0 / RDTR_CS); gz <= Math.floor(z1 / RDTR_CS); gz++) {
          const k = gx + ',' + gz;
          let arr = RDTR_G.get(k);
          if (!arr) { arr = []; RDTR_G.set(k, arr); }
          arr.push(poly);
        }
      }
    }
  }

  // Load optional Overture Maps 2026 enrichment sidecar + live ownership-index bespoke/curated registries
  let overtureById = {};
  let overtureLuRaw = [];
  if (hasEnrichFile) {
    try {
      const enrObj = JSON.parse(zlib.gunzipSync(fs.readFileSync(ENRICH_PATH)).toString('utf8'));
      if (enrObj && typeof enrObj.byId === 'object') overtureById = enrObj.byId;
      if (enrObj && Array.isArray(enrObj.lu)) overtureLuRaw = enrObj.lu;
    } catch (e) {
      throw new Error('Invalid enrichment sidecar', { cause: e });
    }
  }
  // These compound shells are built from REC.p by katedral-istiqlal-hi,
  // not registered through the single-building `own: true` tables.
  const bespokeOwnedIds = new Set(['w974882100','w538319726']);
  const curatedIdentityById = new Map();
  try {
    const ownIdx = buildOwnershipIndex(process.cwd(), {acceptedRecords:RAW});
    for (const id of ownIdx.own.keys()) bespokeOwnedIds.add(id);
    for (const [id, refs] of ownIdx.byId.entries()) {
      let bestName = '', bestType = '', isOwn = ownIdx.own.has(id);
      for (let ri = 0; ri < refs.length; ri++) {
        const rf = refs[ri];
        if (rf.role === 'identity') {
          if (rf.name) bestName = rf.name;
          if (rf.type) bestType = rf.type;
          if (rf.ownFlag) isOwn = true;
        }
      }
      if (bestName || bestType || isOwn) {
        curatedIdentityById.set(id, { n: bestName, t: bestType, own: isOwn });
      }
    }
  } catch (e) {
    throw new Error('Ownership index failed', { cause: e });
  }

  const bldgs = [];
  const roads = [];
  const civicAreas = [];
  const luPolys = [];
  const partCivicByPid = new Map();
  for (let i = 1; i < RAW.length; i++) {
    const r = RAW[i];
    if (r.k === 'b' && r.r && r.r[0] && r.r[0].length >= 6) bldgs.push(r);
    else if (r.k === 'r' && r.p && r.p.length >= 4) roads.push(r);
    else if (r.k === 'p' && r.pid && r.n) {
      const ck = classifyCivicKind(r);
      if (ck > 0 && !partCivicByPid.has(r.pid)) partCivicByPid.set(r.pid, ck);
    } else if (r.k === 'a' && r.n && r.r && r.r[0] && r.r[0].length >= 6) {
      const ck = classifyCivicKind(r);
      if (ck > 0) {
        const flat = r.r[0], nPts = flat.length >> 1;
        const rg = new Array(nPts);
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < nPts; k++) {
          const px = flat[k * 2] * Qd, pz = flat[k * 2 + 1] * Qd;
          rg[k] = [px, pz];
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        civicAreas.push({ rg: orientOuterCCW(rg), x0, x1, z0, z1, ck });
      }
    } else if (r.k === 'lu' && Array.isArray(r.d)) {
      for (let li = 0; li < r.d.length; li++) {
        const item = r.d[li];
        if (!item || !Array.isArray(item.r) || item.r.length < 6) continue;
        const flat = item.r, nPts = flat.length >> 1;
        const rg = new Array(nPts);
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < nPts; k++) {
          const px = flat[k * 2] * Qd, pz = flat[k * 2 + 1] * Qd;
          rg[k] = [px, pz];
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        const ccw = orientOuterCCW(rg);
        const luA = Math.abs(areaR(ccw));
        if (item.t >= 1 && item.t <= 9 && luA >= 40) {
          luPolys.push({ rg: ccw, x0, x1, z0, z1, t: item.t | 0, area: luA, n: item.n || '', isOverture: false });
        }
        if (item.n) {
          const ck = classifyCivicKind({ n: item.n });
          if (ck > 0) civicAreas.push({ rg: ccw, x0, x1, z0, z1, ck });
        }
      }
    }
  }
  // Merge Overture base/land_use polygons (OSM polygons take priority on equal/smaller area!)
  for (let oi = 0; oi < overtureLuRaw.length; oi++) {
    const item = overtureLuRaw[oi];
    if (!item || !Array.isArray(item.r) || item.r.length < 6) continue;
    const flat = item.r, nPts = flat.length >> 1;
    const rg = new Array(nPts);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < nPts; k++) {
      const px = flat[k * 2] * Qd, pz = flat[k * 2 + 1] * Qd;
      rg[k] = [px, pz];
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    const ccw = orientOuterCCW(rg);
    const luA = Math.abs(areaR(ccw));
    if (item.t >= 1 && item.t <= 9 && luA >= 60) {
      luPolys.push({ rg: ccw, x0, x1, z0, z1, t: item.t | 0, area: luA, n: item.n || '', isOverture: true });
    }
    if (item.n) {
      const ck = classifyCivicKind({ n: item.n });
      if (ck > 0) civicAreas.push({ rg: ccw, x0, x1, z0, z1, ck });
    }
  }
  // Explicit OSM landuse wins over Overture at equal scale; smallest enclosing polygon wins!
  luPolys.sort((a, b) => (a.isOverture !== b.isOverture ? (a.isOverture ? 1 : -1) : a.area - b.area));
  const LU_CS = 96;
  const LU_G = new Map();
  for (let i = 0; i < luPolys.length; i++) {
    const lp = luPolys[i];
    const gx0 = Math.floor(lp.x0 / LU_CS), gx1 = Math.floor(lp.x1 / LU_CS);
    const gz0 = Math.floor(lp.z0 / LU_CS), gz1 = Math.floor(lp.z1 / LU_CS);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = gx + ',' + gz;
        let arr = LU_G.get(k);
        if (!arr) { arr = []; LU_G.set(k, arr); }
        arr.push(lp);
      }
    }
  }

  // 0) Deduplicated UTF-8 street-name interning table (index 0 = '')
  const roadNames = [''];
  const roadNameMap = new Map([['', 0]]);
  const internRoadName = (rawName) => {
    const s = String(rawName || '').trim();
    if (!s) return 0;
    let idx = roadNameMap.get(s);
    if (idx === undefined) {
      if (roadNames.length >= 65534) return 0;
      idx = roadNames.length;
      roadNames.push(s);
      roadNameMap.set(s, idx);
    }
    return idx;
  };

  // 1) Spatial road grid (20m cells) storing [ax, az, bx, bz, halfW, roadClassCode, dx, dz, invL2, tx, tz, roadNameIdx, accessKind, sidewalkDm, isDeadEnd]
  //    AND road-endpoint junction detector (deg >= 3 ground road intersections + 0.5m dead-end cul-de-sac detector!)
  const RCS = 20;
  const SIDEWALK_SET = new Set(SIDEWALK_ROAD_CLASSES);
  const RG = new Map();
  const nodeDeg = new Map();
  const nodePos = new Map();
  const fineEndDeg = new Map();
  const addEnd = (px, pz, rc) => {
    if (rc < 1) return;
    const k = `${Math.round(px / 3)},${Math.round(pz / 3)}`;
    const prev = nodeDeg.get(k) || 0;
    nodeDeg.set(k, prev + 1);
    if (!nodePos.has(k)) nodePos.set(k, [px, pz]);
  };
  const fineKey = (px, pz) => `${Math.round(px * 2)},${Math.round(pz * 2)}`;
  const LOCAL_DEADEND_RE = /^(residential|living_street|unclassified|service)$/;
  for (let ri = 0; ri < roads.length; ri++) {
    const rd = roads[ri];
    if (rd.y || rd.underpass) continue;
    const rc = roadClassCode(rd.c);
    if (rc < 1) continue;
    const pts = rd.p;
    const nV = pts.length >> 1;
    if (nV >= 2) {
      const k0 = fineKey(pts[0] * Qd, pts[1] * Qd);
      const k1 = fineKey(pts[(nV - 1) * 2] * Qd, pts[(nV - 1) * 2 + 1] * Qd);
      fineEndDeg.set(k0, (fineEndDeg.get(k0) || 0) + 1);
      fineEndDeg.set(k1, (fineEndDeg.get(k1) || 0) + 1);
    }
  }
  for (let ri = 0; ri < roads.length; ri++) {
    const rd = roads[ri];
    if (rd.y || rd.underpass) continue; // elevated tollways/flyovers/underpasses do not act as street-level parcel frontage!
    const rc = roadClassCode(rd.c);
    const hw = (rd.w || 4) * 0.5;
    const rnIdx = internRoadName(rd.n);
    const access = classifyRoadAccess(rd.c, rd.w || 4);
    const swDm = SIDEWALK_SET.has(rd.c) ? Math.round(SIDEWALK_STRIP_M * 10) : 0;
    const pts = rd.p;
    const nV = pts.length >> 1;
    let isDeadEnd = 0;
    if (nV >= 2) {
      const xA = pts[0] * Qd, zA = pts[1] * Qd;
      const xB = pts[(nV - 1) * 2] * Qd, zB = pts[(nV - 1) * 2 + 1] * Qd;
      addEnd(xA, zA, rc);
      addEnd(xB, zB, rc);
      if (LOCAL_DEADEND_RE.test(rd.c || '')) {
        const dA = fineEndDeg.get(fineKey(xA, zA)) || 0;
        const dB = fineEndDeg.get(fineKey(xB, zB)) || 0;
        if (dA === 1 || dB === 1) isDeadEnd = 1;
      }
    }
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i] * Qd, az = pts[i + 1] * Qd;
      const bx = pts[i + 2] * Qd, bz = pts[i + 3] * Qd;
      const dx = bx - ax, dz = bz - az;
      const l2 = dx * dx + dz * dz;
      if (l2 < 0.04) continue;
      const l = Math.sqrt(l2);
      const seg = [ax, az, bx, bz, hw, rc, dx, dz, 1 / l2, dx / l, dz / l, rnIdx, access, swDm, isDeadEnd];
      const gx0 = Math.floor((Math.min(ax, bx) - hw) / RCS);
      const gx1 = Math.floor((Math.max(ax, bx) + hw) / RCS);
      const gz0 = Math.floor((Math.min(az, bz) - hw) / RCS);
      const gz1 = Math.floor((Math.max(az, bz) + hw) / RCS);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const k = gx + ',' + gz;
          let arr = RG.get(k);
          if (!arr) { arr = []; RG.set(k, arr); }
          arr.push(seg);
        }
      }
    }
  }

  // Spatial grid (32m cells) for true deg >= 3 intersections
  const JCS = 32;
  const JG = new Map();
  let nJunctions = 0;
  for (const [k, deg] of nodeDeg) {
    if (deg < 3) continue;
    const [jx, jz] = nodePos.get(k);
    nJunctions++;
    const gk = `${Math.floor(jx / JCS)},${Math.floor(jz / JCS)}`;
    let arr = JG.get(gk);
    if (!arr) { arr = []; JG.set(gk, arr); }
    arr.push([jx, jz]);
  }
  function queryNearestJunction(px, pz, maxDist = 96) {
    const rCell = Math.ceil(maxDist / JCS);
    const gx0 = Math.floor(px / JCS), gz0 = Math.floor(pz / JCS);
    let best = 255;
    for (let ox = -rCell; ox <= rCell; ox++) {
      for (let oz = -rCell; oz <= rCell; oz++) {
        const arr = JG.get(`${gx0 + ox},${gz0 + oz}`);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const d = Math.hypot(arr[i][0] - px, arr[i][1] - pz);
          if (d < best) best = d;
        }
      }
    }
    return Math.min(255, Math.round(best));
  }

  function queryRoad(px, pz, maxDist = 28) {
    const gx0 = Math.floor((px - maxDist) / RCS), gx1 = Math.floor((px + maxDist) / RCS);
    const gz0 = Math.floor((pz - maxDist) / RCS), gz1 = Math.floor((pz + maxDist) / RCS);
    let bestD = 999, bestCls = 0, bestTx = 1, bestTz = 0, bestRn = 0, bestAcc = FRONT_ACCESS.NONE, bestSw = 0, bestDeadEnd = 0;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = RG.get(gx + ',' + gz);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          let u = ((px - s[0]) * s[6] + (pz - s[1]) * s[7]) * s[8];
          if (u < 0) u = 0; else if (u > 1) u = 1;
          const d = Math.hypot(s[0] + s[6] * u - px, s[1] + s[7] * u - pz) - s[4];
          if (d < bestD) { bestD = d; bestCls = s[5]; bestTx = s[9]; bestTz = s[10]; bestRn = s[11]; bestAcc = s[12]; bestSw = s[13]; bestDeadEnd = s[14]; }
        }
      }
    }
    return [bestD, bestCls, bestTx, bestTz, bestRn, bestAcc, bestSw, bestDeadEnd];
  }

  function pip(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
    }
    return inside;
  }

  // Even-odd over every ring, so RDTR courtyard holes stay outside.
  function rdtrAt(x, z) {
    const arr = RDTR_G.get(`${Math.floor(x / RDTR_CS)},${Math.floor(z / RDTR_CS)}`);
    if (!arr) return null;
    let road = null;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      let inside = false;
      for (let ri = 0; ri < p.rings.length; ri++) if (pip(x, z, p.rings[ri])) inside = !inside;
      if (!inside) continue;
      if (p.code !== RDTR_CODE_PJ) return p;
      road = road || p;
    }
    return road;
  }

  // Centroid first; a centroid on a road polygon or a plan gap retries interior points toward each vertex.
  function rdtrForBuilding(cx, cz, ring) {
    const c = rdtrAt(cx, cz);
    if (c && c.code !== RDTR_CODE_PJ) return [c, 1];
    const step = Math.max(1, Math.floor(ring.length / 8));
    for (let k = 0; k < ring.length; k += step) {
      const p = rdtrAt(cx + (ring[k][0] - cx) * 0.6, cz + (ring[k][1] - cz) * 0.6);
      if (p && p.code !== RDTR_CODE_PJ) return [p, 2];
    }
    return c ? [c, 1] : [null, 0];
  }

  // 2) Spatial building grid (24m cells) for fast neighbor clearance & compound/strip adjacency
  const BCS = 24;
  const BG = new Map();
  const parsed = new Array(bldgs.length);
  let nAreaBound = 0;
  for (let i = 0; i < bldgs.length; i++) {
    const r = bldgs[i];
    const flat = r.r[0];
    const nPts = flat.length >> 1;
    const rawRing = new Array(nPts);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < nPts; k++) {
      const px = flat[k * 2] * Qd, pz = flat[k * 2 + 1] * Qd;
      rawRing[k] = [px, pz];
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    const ring = orientOuterCCW(rawRing);
    const A = Math.abs(areaR(ring));
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    let civicKind = classifyCivicKind(r);
    if (civicKind === CIVIC_KIND.NONE && partCivicByPid.has(r.id)) {
      civicKind = partCivicByPid.get(r.id);
      nAreaBound++;
    }
    if (civicKind === CIVIC_KIND.NONE && civicAreas.length) {
      for (let ai = 0; ai < civicAreas.length; ai++) {
        const ca = civicAreas[ai];
        if (cx >= ca.x0 && cx <= ca.x1 && cz >= ca.z0 && cz <= ca.z1 && pip(cx, cz, ca.rg)) {
          civicKind = ca.ck;
          nAreaBound++;
          break;
        }
      }
    }
    let osmLuType = 0;
    let osmLuName = '';
    let ovLuCode = 0;
    const luArr = LU_G.get(`${Math.floor(cx / LU_CS)},${Math.floor(cz / LU_CS)}`);
    if (luArr) {
      for (let li = 0; li < luArr.length; li++) {
        const lp = luArr[li];
        if (cx >= lp.x0 && cx <= lp.x1 && cz >= lp.z0 && cz <= lp.z1 && pip(cx, cz, lp.rg)) {
          if (lp.isOverture) {
            if (!ovLuCode) ovLuCode = lp.t;
            if (!osmLuName && lp.n) osmLuName = lp.n;
          } else if (!osmLuType) {
            osmLuType = lp.t;
            osmLuName = lp.n || '';
            break;
          }
        }
      }
    }
    const curId = curatedIdentityById.get(String(r.id)) || null;
    const isBespokeOwned = bespokeOwnedIds.has(String(r.id)) || !!(curId && curId.own);
    const isCuratedIdentity = !!curId;
    const ovEnr = overtureById[String(r.id)] || null;
    const ovCatRes = ovEnr ? classifyOvertureCategory(ovEnr.cat || '', ovEnr.cls || '', ovEnr.n || '', ovEnr.br || '') : null;

    if (curId && civicKind === CIVIC_KIND.NONE) {
      civicKind = classifyCivicKind({ n: curId.n || '', t: curId.t || '' });
    }
    if (ovCatRes && civicKind === CIVIC_KIND.NONE && ovCatRes.civicKind > 0) {
      civicKind = ovCatRes.civicKind;
    }

    let enrichedHeightDm = 0;
    let hasOvertureHeight = false;
    let effH = +r.h || 4;
    const ovHeight = overtureHeightEvidence(ovEnr);
    if (ovEnr && canBindOvertureHeight(r, ovHeight)) {
      effH = ovHeight.height;
      enrichedHeightDm = Math.max(1, Math.min(255, Math.round(ovHeight.height * 2)));
      hasOvertureHeight = true;
    }

    const placeNameRaw = (curId && curId.n) ? curId.n : PLACE_PINS[r.id] ? PLACE_PINS[r.id][0] : (ovEnr ? (ovEnr.n || ovEnr.br || '') : '');
    const placeConf = curId ? 1.5 : (ovEnr ? (ovEnr.cf || 0.5) : 0);
    const hasOverturePlace = !!(ovEnr && (ovEnr.n || ovEnr.br || ovEnr.cat));
    const placeDensityTier = ovEnr ? Math.min(7, (ovEnr.pc | 0)) : 0;
    const [rdtrPoly, rdtrJoin] = RDTR_G.size ? rdtrForBuilding(cx, cz, ring) : [null, 0];

    const entry = {
      idx: i, r, ring, A, x0, x1, z0, z1, cx, cz, civicKind, osmLuType, osmLuName, ovLuCode,
      curId, ovEnr, ovCatRes, effH, enrichedHeightDm,
      isBespokeOwned, isCuratedIdentity, hasOverturePlace, hasOvertureHeight,
      hasOvertureLu: ovLuCode > 0 && !osmLuType,
      placeDensityTier, placeNameRaw, placeConf, placeNameIdx: 0,
      rdtrIdx: rdtrPoly ? rdtrPoly.code : 0, rdtrJoin,
      rdtrKb: rdtrPoly && Number.isFinite(rdtrPoly.kb) ? rdtrPoly.kb : -1,
      rdtrKdb: rdtrPoly && Number.isFinite(rdtrPoly.kdb) ? rdtrPoly.kdb : -1,
      resReason: 0,
      districtId: DISTRICT_CODE[resolveJakartaDistrict(cx, cz, 'mixed', { isHighRise: effH >= 28 })] ?? 0,
      frontEdge: 255, secEdge: 255, frontCm: 0, secClr: 65000,
      sideLDm: 250, sideRDm: 250, rearClearDm: 250, roadClass: 0,
      roadNameIdx: 0, frontLenDm: 0, junctionDistM: 255,
      frontRun: 0, frontAccess: FRONT_ACCESS.NONE, publicStripDm: 0, frontConf: 0,
      bestN: [0, 0], bestT: [1, 0], fmx: cx, fmz: cz,
      groupId: 0, groupKind: GROUP_KIND.SINGLE, groupSize: 1, groupSlot: 0,
      compoundRole: COMPOUND_ROLE.SOLO,
      inferredTyp: INFERRED_TYP.UNKNOWN,
      inferredLu: INFERRED_LU.UNKNOWN,
      typSource: INFER_SOURCE.MORPHOLOGY,
      luSource: INFER_SOURCE.MORPHOLOGY,
      resTierCode: RES_TIER_CODE.NONE,
      clusterStyle: 0,
      isCommercialStreet: false,
      isResidentialBlock: false,
      partyWallMask: 0,
      fenceStyle: FENCE_STYLE.NONE,
      hasBackyardPool: false,
      isDeadEndStreet: false,
      isNamedKomplek: false,
      clusterTemplate: 0,
      rearFacesRoad: false,
    };
    parsed[i] = entry;
    const gx0 = Math.floor((x0 - 2) / BCS), gx1 = Math.floor((x1 + 2) / BCS);
    const gz0 = Math.floor((z0 - 2) / BCS), gz1 = Math.floor((z1 + 2) / BCS);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = gx + ',' + gz;
        let arr = BG.get(k);
        if (!arr) { arr = []; BG.set(k, arr); }
        arr.push(entry);
      }
    }
  }

  const nPoiBound = nAreaBound;
  // Clipping only shrinks the bounds already indexed in BG. Recompute
  // frontage and party-wall indices on the final polygon, never the source.
  const siteIndex = buildSiteIndex(RAW, parsed);
  const spatial = resolveSiteOwnership(parsed, siteIndex);

  // 2b) 100m verticality cell pass so cbd_core district resolves real Thamrin/Sudirman/SCBD/Rasuna Said clusters at build time
  {
    const ZCS = 100;
    const zCells = new Map();
    for (let i = 0; i < parsed.length; i++) {
      const b = parsed[i], h = +b.r.h || 4;
      const k = `${Math.floor(b.cx / ZCS)},${Math.floor(b.cz / ZCS)}`;
      let c = zCells.get(k);
      if (!c) { c = { A: 0, hA: 0, tallA: 0 }; zCells.set(k, c); }
      c.A += b.A;
      c.hA += h * b.A;
      if (h >= 28) c.tallA += b.A;
    }
    for (let i = 0; i < parsed.length; i++) {
      const b = parsed[i];
      const gx = Math.floor(b.cx / ZCS), gz = Math.floor(b.cz / ZCS);
      let sA = 0, shA = 0, sTall = 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const c = zCells.get(`${gx + ox},${gz + oz}`);
          if (!c) continue;
          const w = (ox || oz) ? 0.5 : 1.0;
          sA += c.A * w; shA += c.hA * w; sTall += c.tallA * w;
        }
      }
      const isCbdZone = sA > 0 && ((sTall / sA) > 0.30 || (shA / sA) > 28);
      const distName = resolveJakartaDistrict(b.cx, b.cz, isCbdZone ? 'cbd' : 'mixed', { isHighRise: (+b.r.h || 4) >= 28 });
      b.districtId = DISTRICT_CODE[distName] ?? 0;
    }
  }

  function distPointToRing(px, pz, rg) {
    let best = 1e9;
    for (let k = 0, n = rg.length; k < n; k++) {
      const a = rg[k], b = rg[(k + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const d = Math.hypot(a[0] + dx * t - px, a[1] + dz * t - pz);
      if (d < best) best = d;
    }
    return best;
  }

  // Distance along ray (ox, oz) + s*(dx, dz) to nearest OTHER building footprint (capped at maxS)
  function neighborClearAlong(selfIdx, ox, oz, dx, dz, maxS = 20) {
    const sx0 = Math.min(ox, ox + dx * maxS) - 2, sx1 = Math.max(ox, ox + dx * maxS) + 2;
    const sz0 = Math.min(oz, oz + dz * maxS) - 2, sz1 = Math.max(oz, oz + dz * maxS) + 2;
    const gx0 = Math.floor(sx0 / BCS), gx1 = Math.floor(sx1 / BCS);
    const gz0 = Math.floor(sz0 / BCS), gz1 = Math.floor(sz1 / BCS);
    let best = maxS;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = BG.get(gx + ',' + gz);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const o = arr[i];
          if (o.idx === selfIdx) continue;
          if (o.x1 < sx0 || o.x0 > sx1 || o.z1 < sz0 || o.z0 > sz1) continue;
          // Sample 4 stepped distances along ray to bound neighbor clearance cheaply
          const d0 = distPointToRing(ox + dx * 0.5, oz + dz * 0.5, o.ring);
          if (d0 < 1.0) return Math.min(best, 0.5);
          // Project neighbor bbox center onto ray
          const cx = (o.x0 + o.x1) * 0.5 - ox, cz = (o.z0 + o.z1) * 0.5 - oz;
          const proj = cx * dx + cz * dz;
          const perp = Math.abs(cx * (-dz) + cz * dx);
          const oRad = Math.hypot(o.x1 - o.x0, o.z1 - o.z0) * 0.55;
          if (proj < -oRad || proj > best + oRad || perp > oRad + 2.4) continue;
          // Exact ray-edge intersection against neighbor polygon edges
          const rg = o.ring;
          for (let k = 0, n = rg.length; k < n; k++) {
            const a = rg[k], b = rg[(k + 1) % n];
            const ex = b[0] - a[0], ez = b[1] - a[1];
            const denom = dx * ez - dz * ex;
            if (Math.abs(denom) < 1e-6) continue;
            const qx = a[0] - ox, qz = a[1] - oz;
            const tRay = (qx * ez - qz * ex) / denom;
            const uSeg = (qx * dz - qz * dx) / denom;
            if (tRay >= 0 && tRay < best && uSeg >= -0.05 && uSeg <= 1.05) {
              best = tRay;
            }
          }
        }
      }
    }
    return best;
  }

  // 3) Per-building frontage, side/rear clearances, street address & intersection distance
  for (let i = 0; i < parsed.length; i++) {
    const b = parsed[i];
    const rg = b.ring;
    const n = rg.length;

    // Score each edge for TRUE road-facing candidacy: normal approaches road, edge aligns with road tangent,
    // the road is one a parcel can be entered from, and no neighbor building stands between wall and road.
    let bestK = 255, bestClr = 999, bestCls = 0, bestLen = 0, bestRn = 0, bestAcc = FRONT_ACCESS.NONE, bestSwDm = 0, bestConf = 0;
    let bestN = [0, 0], bestT = [1, 0], bestA = null, bestRT = [1, 0];
    const cands = [];
    for (let k = 0; k < n && k < 254; k++) {
      const a = rg[k], p2 = rg[(k + 1) % n];
      const dx = p2[0] - a[0], dz = p2[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 2.1) continue;
      const tx = dx / l, tz = dz / l, nx = tz, nz = -tx;
      const mx = (a[0] + p2[0]) * 0.5, mz = (a[1] + p2[1]) * 0.5;
      const [dMid, clsMid, _rtxM, _rtzM, rnM] = queryRoad(mx, mz, 24);
      const stepOut = Math.min(3.2, Math.max(1.0, dMid * 0.65));
      const [dOut, clsOut, rtxO, rtzO, rnO, accO, swO] = queryRoad(mx + nx * stepOut, mz + nz * stepOut, 24);
      const [dIn] = queryRoad(mx - nx * 1.8, mz - nz * 1.8, 24);
      const align = Math.abs(tx * rtxO + tz * rtzO);
      const approachesRoad = (dMid < 1.8 && dOut < dIn) || (dOut < dMid - stepOut * 0.42);
      const roadFacing = dMid < 22 && approachesRoad && align > 0.58 && accO !== FRONT_ACCESS.NONE;
      if (!roadFacing) continue;
      const edgeCls = clsMid || clsOut;
      const obstructed = dMid > 0.9 && neighborClearAlong(i, mx + nx * 0.15, mz + nz * 0.15, nx, nz, Math.min(22, dMid + 0.5)) < dMid - 0.3;
      const sc = dMid - edgeCls * 1.15 - align * 1.2 - Math.min(5.0, l * 0.16)
        + (obstructed ? 14 : 0) + (accO === FRONT_ACCESS.PED_ONLY ? 2.5 : 0);
      cands.push({ k, sc, dMid, cls: edgeCls, l, nx, nz, tx, tz, a, rtx: rtxO, rtz: rtzO, rn: rnO || rnM, acc: accO, sw: swO, align, obstructed });
    }
    if (cands.length) {
      let c0 = cands[0], sc1 = 1e9;
      for (let ci = 1; ci < cands.length; ci++) if (cands[ci].sc < c0.sc) c0 = cands[ci];
      // A through-lot: Enclek IX is closer to the rear, but the public address and
      // entrance are on Melintang (https://realta.co.id/site/contact-us.html).
      // Choose an existing unobstructed frontage, never a fixed winding/index.
      if (b.r.id === 'w501940769') {
        const front = cands.find(e => roadNames[e.rn] === 'Jalan Petojo Melintang' && e.nx < -0.9 && !e.obstructed);
        if (front) c0 = front;
      }
      for (let ci = 0; ci < cands.length; ci++) {
        const cd = cands[ci];
        // A rival only counts against confidence when it faces a different way (collinear split edges are one front).
        if (cd !== c0 && cd.sc < sc1 && cd.nx * c0.nx + cd.nz * c0.nz < 0.9) sc1 = cd.sc;
      }
      bestK = c0.k; bestClr = c0.dMid; bestCls = c0.cls; bestLen = c0.l; bestRn = c0.rn; bestAcc = c0.acc; bestSwDm = c0.sw;
      bestN = [c0.nx, c0.nz]; bestT = [c0.tx, c0.tz]; bestA = c0.a; bestRT = [c0.rtx, c0.rtz];
      const margin = Math.max(0, Math.min(1, (sc1 - c0.sc) / 4));
      bestConf = (c0.obstructed ? 0 : 0.5) + 0.3 * Math.max(0, Math.min(1, (c0.align - 0.58) / 0.42)) + 0.2 * margin;
    }

    // Extended setback pass (22m..44m) for large plaza towers, hospitals, schools & deep-setback villas
    if (!cands.length && (b.A >= 150 || (+b.r.h || 4) >= 12 || b.civicKind > 0)) {
      for (let k = 0; k < n && k < 254; k++) {
        const a = rg[k], p2 = rg[(k + 1) % n];
        const dx = p2[0] - a[0], dz = p2[1] - a[1], l = Math.hypot(dx, dz);
        if (l < 3.5) continue;
        const tx = dx / l, tz = dz / l, nx = tz, nz = -tx;
        const mx = (a[0] + p2[0]) * 0.5, mz = (a[1] + p2[1]) * 0.5;
        const [dMid, clsMid, _rtxM, _rtzM, rnM] = queryRoad(mx, mz, 44);
        if (dMid >= 42 || clsMid < 2) continue;
        const stepOut = Math.min(5.0, Math.max(2.0, dMid * 0.35));
        const [dOut, clsOut, rtxO, rtzO, rnO, accO, swO] = queryRoad(mx + nx * stepOut, mz + nz * stepOut, 44);
        const align = Math.abs(tx * rtxO + tz * rtzO);
        if (dOut >= dMid - stepOut * 0.40 || align <= 0.50 || accO === FRONT_ACCESS.NONE) continue;
        const obstructed = neighborClearAlong(i, mx + nx * 0.15, mz + nz * 0.15, nx, nz, Math.min(36, dMid + 0.5)) < dMid - 0.5;
        if (obstructed) continue;
        const edgeCls = clsMid || clsOut;
        const sc = dMid - edgeCls * 1.4 - align * 1.4 - Math.min(5.0, l * 0.14) + (accO === FRONT_ACCESS.PED_ONLY ? 4.0 : 0);
        cands.push({ k, sc, dMid, cls: edgeCls, l, nx, nz, tx, tz, a, rtx: rtxO, rtz: rtzO, rn: rnO || rnM, acc: accO, sw: swO, align, obstructed: false });
      }
      if (cands.length) {
        let c0 = cands[0], sc1 = 1e9;
        for (let ci = 1; ci < cands.length; ci++) if (cands[ci].sc < c0.sc) c0 = cands[ci];
        for (let ci = 0; ci < cands.length; ci++) {
          const cd = cands[ci];
          if (cd !== c0 && cd.sc < sc1 && cd.nx * c0.nx + cd.nz * c0.nz < 0.9) sc1 = cd.sc;
        }
        bestK = c0.k; bestClr = c0.dMid; bestCls = c0.cls; bestLen = c0.l; bestRn = c0.rn; bestAcc = c0.acc; bestSwDm = c0.sw;
        bestN = [c0.nx, c0.nz]; bestT = [c0.tx, c0.tz]; bestA = c0.a; bestRT = [c0.rtx, c0.rtz];
        const margin = Math.max(0, Math.min(1, (sc1 - c0.sc) / 4));
        const distDecay = Math.max(0.55, 1 - Math.max(0, c0.dMid - 22) / 40);
        bestConf = (0.48 + 0.28 * Math.max(0, Math.min(1, (c0.align - 0.50) / 0.50)) + 0.16 * margin) * distDecay;
      }
    }

    // Fallback: longest edge if interior building has no road within frontage range
    if (bestK === 255) {
      let maxL = 0;
      for (let k = 0; k < n && k < 254; k++) {
        const a = rg[k], p2 = rg[(k + 1) % n];
        const dx = p2[0] - a[0], dz = p2[1] - a[1], l = Math.hypot(dx, dz);
        if (l > maxL) {
          maxL = l; bestK = k; bestLen = l;
          bestT = [dx / l, dz / l]; bestN = [dz / l, -dx / l]; bestA = a;
        }
      }
      bestClr = 24.0;
      bestCls = 0;
      const [, , , , nearRn] = queryRoad(b.cx, b.cz, 56);
      bestRn = nearRn;
    }

    // If the closest segment was an unnamed service spur/gang, inherit the nearest named street within 38m for address context
    if (bestRn === 0) {
      const gx0 = Math.floor((b.cx - 38) / RCS), gx1 = Math.floor((b.cx + 38) / RCS);
      const gz0 = Math.floor((b.cz - 38) / RCS), gz1 = Math.floor((b.cz + 38) / RCS);
      let bestNamedD = 38;
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const arr = RG.get(gx + ',' + gz);
          if (!arr) continue;
          for (let si = 0; si < arr.length; si++) {
            const s = arr[si];
            if (!s[11]) continue;
            let u = ((b.cx - s[0]) * s[6] + (b.cz - s[1]) * s[7]) * s[8];
            if (u < 0) u = 0; else if (u > 1) u = 1;
            const d = Math.hypot(s[0] + s[6] * u - b.cx, s[1] + s[7] * u - b.cz) - s[4];
            if (d < bestNamedD) { bestNamedD = d; bestRn = s[11]; }
          }
        }
      }
    }

    // Frontage run: OSM splits one street wall into several collinear edges; extend the canonical edge over
    // contiguous neighbors that face the same way and sit on the same street so the whole wall is "front".
    let runPrev = 0, runNext = 0;
    if (bestCls > 0) {
      const sameFront = (k) => {
        const ea = rg[k], eb = rg[(k + 1) % n];
        const ex = eb[0] - ea[0], ez = eb[1] - ea[1], el = Math.hypot(ex, ez);
        if (el < 0.4) return false;
        if ((ez / el) * bestN[0] + (-ex / el) * bestN[1] < 0.94) return false;
        const [dE] = queryRoad((ea[0] + eb[0]) * 0.5, (ea[1] + eb[1]) * 0.5, 24);
        // A stepped-out wall has less forecourt than the canonical edge; letting it inherit that depth would pave the road.
        return dE <= bestClr + 2.5 && dE >= bestClr - 0.4;
      };
      while (runNext < 15 && runPrev + runNext + 1 < n && sameFront((bestK + runNext + 1) % n)) runNext++;
      while (runPrev < 15 && runPrev + runNext + 1 < n && sameFront((bestK - runPrev - 1 + n) % n)) runPrev++;
    }

    // Exact 3-point minimum road clearance AND neighbor building obstruction along front edge
    let finalFrontClr = bestClr;
    let fmx = b.cx, fmz = b.cz;
    if (bestA && bestLen > 0) {
      const pL = [bestA[0] + bestT[0] * (bestLen * 0.22), bestA[1] + bestT[1] * (bestLen * 0.22)];
      const pM = [bestA[0] + bestT[0] * (bestLen * 0.50), bestA[1] + bestT[1] * (bestLen * 0.50)];
      const pR = [bestA[0] + bestT[0] * (bestLen * 0.78), bestA[1] + bestT[1] * (bestLen * 0.78)];
      fmx = pM[0]; fmz = pM[1];
      const [cL] = queryRoad(pL[0], pL[1], 24);
      const [cM] = queryRoad(pM[0], pM[1], 24);
      const [cR] = queryRoad(pR[0], pR[1], 24);
      const rMin = Math.max(0, Math.min(cL, cM, cR));
      const maxCheck = Math.min(18, Math.max(2.0, rMin));
      const nFront = Math.min(
        neighborClearAlong(i, pM[0] + bestN[0] * 0.15, pM[1] + bestN[1] * 0.15, bestN[0], bestN[1], maxCheck),
        neighborClearAlong(i, pL[0] + bestN[0] * 0.15, pL[1] + bestN[1] * 0.15, bestN[0], bestN[1], maxCheck),
        neighborClearAlong(i, pR[0] + bestN[0] * 0.15, pR[1] + bestN[1] * 0.15, bestN[0], bestN[1], maxCheck),
      );
      finalFrontClr = Math.min(rMin, Math.max(0, nFront - 0.35));
    }

    // Detect TRUE corner road edge
    let secK = 255, secClr = 65000;
    for (let ci = 0; ci < cands.length; ci++) {
      const cd = cands[ci];
      if (cd.k === bestK) continue;
      const normDot = Math.abs(cd.nx * bestN[0] + cd.nz * bestN[1]);
      const roadDot = Math.abs(cd.rtx * bestRT[0] + cd.rtz * bestRT[1]);
      if (normDot < 0.62 && roadDot < 0.68 && cd.dMid < 12.0 && cd.l >= 3.2) {
        const smx = cd.a[0] + cd.tx * (cd.l * 0.5), smz = cd.a[1] + cd.tz * (cd.l * 0.5);
        const nSide = neighborClearAlong(i, smx + cd.nx * 0.15, smz + cd.nz * 0.15, cd.nx, cd.nz, Math.min(12, Math.max(2, cd.dMid)));
        const effClr = Math.min(cd.dMid, Math.max(0, nSide - 0.35));
        if (effClr >= 0.4) {
          const cm = Math.max(0, Math.round(effClr * 100));
          if (cm < secClr) { secClr = cm; secK = cd.k; }
        }
      }
    }

    // Left, right, AND rear neighbor clearances (360° parcel envelope!)
    let sideL = 25.0, sideR = 25.0, rearClr = 25.0;
    if (bestA && bestLen > 0) {
      const sideOff = Math.min(3.5, Math.max(1.2, Math.sqrt(b.A) * 0.35));
      const lx = bestA[0] - bestN[0] * sideOff, lz = bestA[1] - bestN[1] * sideOff;
      const rx = bestA[0] + bestT[0] * bestLen - bestN[0] * sideOff, rz = bestA[1] + bestT[1] * bestLen - bestN[1] * sideOff;
      sideL = neighborClearAlong(i, lx - bestT[0] * 0.15, lz - bestT[1] * 0.15, -bestT[0], -bestT[1], 18);
      sideR = neighborClearAlong(i, rx + bestT[0] * 0.15, rz + bestT[1] * 0.15, bestT[0], bestT[1], 18);
      // Find longest edge facing opposite front normal (-bestN)
      let bestRL = 0, rmx = b.cx, rmz = b.cz, rnx = -bestN[0], rnz = -bestN[1];
      for (let k = 0; k < n; k++) {
        if (k === bestK) continue;
        const ra = rg[k], rb = rg[(k + 1) % n];
        const rdx = rb[0] - ra[0], rdz = rb[1] - ra[1], rl = Math.hypot(rdx, rdz);
        if (rl < 2.2) continue;
        const enx = rdz / rl, enz = -rdx / rl;
        if (enx * bestN[0] + enz * bestN[1] < -0.55 && rl > bestRL) {
          bestRL = rl; rmx = (ra[0] + rb[0]) * 0.5; rmz = (ra[1] + rb[1]) * 0.5; rnx = enx; rnz = enz;
        }
      }
      if (bestRL > 0) {
        rearClr = neighborClearAlong(i, rmx + rnx * 0.15, rmz + rnz * 0.15, rnx, rnz, 22);
        const [rearRdDist] = queryRoad(rmx + rnx * 2.0, rmz + rnz * 2.0, 12);
        b.rearFacesRoad = rearRdDist < 4.0;
      }
    }

    // Per-edge blind party-wall bitmask (bits 0..15): touching neighbor < 0.85m, NEVER on front/corner/gang street edges
    let pwMask = 0;
    const maxEdgeMask = Math.min(16, n);
    for (let k = 0; k < maxEdgeMask; k++) {
      if (k === bestK || k === secK) continue;
      const ea = rg[k], eb = rg[(k + 1) % n];
      const edx = eb[0] - ea[0], edz = eb[1] - ea[1], el = Math.hypot(edx, edz);
      if (el < 1.0) continue;
      const enx = edz / el, enz = -edx / el;
      const p28x = ea[0] + edx * 0.28, p28z = ea[1] + edz * 0.28;
      const p50x = ea[0] + edx * 0.50, p50z = ea[1] + edz * 0.50;
      const p72x = ea[0] + edx * 0.72, p72z = ea[1] + edz * 0.72;
      const nMin = Math.min(
        neighborClearAlong(i, p28x + enx * 0.12, p28z + enz * 0.12, enx, enz, 1.4),
        neighborClearAlong(i, p50x + enx * 0.12, p50z + enz * 0.12, enx, enz, 1.4),
        neighborClearAlong(i, p72x + enx * 0.12, p72z + enz * 0.12, enx, enz, 1.4),
      );
      if (nMin < 0.85) {
        const [dRoadMid] = queryRoad(p50x, p50z, 3.0);
        if (!(dRoadMid < 1.2 && dRoadMid < nMin)) {
          pwMask |= (1 << k);
        }
      }
    }
    const [, , , , , , , fDeadEnd] = queryRoad(fmx, fmz, 24);
    b.isDeadEndStreet = fDeadEnd === 1;
    b.partyWallMask = pwMask;

    b.frontEdge = bestK;
    b.secEdge = secK;
    b.frontCm = Math.max(0, Math.min(65535, Math.round(finalFrontClr * 100)));
    b.secClr = Math.min(65535, secClr);
    b.sideLDm = Math.max(0, Math.min(255, Math.round(sideL * 10)));
    b.sideRDm = Math.max(0, Math.min(255, Math.round(sideR * 10)));
    b.rearClearDm = Math.max(0, Math.min(255, Math.round(rearClr * 10)));
    b.roadClass = bestCls;
    b.roadNameIdx = bestRn;
    b.frontLenDm = Math.max(0, Math.min(255, Math.round(bestLen * 10)));
    b.junctionDistM = queryNearestJunction(fmx, fmz, 96);
    b.frontRun = (runPrev << 4) | runNext;
    b.frontAccess = bestAcc;
    b.publicStripDm = Math.min(bestSwDm, Math.max(0, Math.round(finalFrontClr * 10)));
    b.frontConf = Math.max(0, Math.min(255, Math.round(bestConf * 255)));
    b.bestN = bestN;
    b.bestT = bestT;
    b.fmx = fmx;
    b.fmz = fmz;
  }

  // Resolve identities before grouping. A standalone outlet must not join
  // a house row or lend its frontage to an adjoining strip.
  const retail = compileRetail(RAW, parsed, siteIndex, pip);
  const independent = b => b.r.siteRole || b.mall || b.r.retail?.format === 'standalone' ||
    b.r.retail?.format === 'street-lot';

  // 4) Urban Block, Ruko Strip & Civic Compound Connected-Component Graph (O(N) Union-Find!)
  const N = parsed.length;
  const ufParent = new Int32Array(N);
  const ufKind = new Uint8Array(N); // group kind priority: CIVIC_COMPOUND > RUKO_STRIP > KAMPUNG_ROW
  for (let i = 0; i < N; i++) ufParent[i] = i;
  const ufFind = (x) => {
    let r = x;
    while (ufParent[r] !== r) r = ufParent[r];
    while (ufParent[x] !== r) { const p = ufParent[x]; ufParent[x] = r; x = p; }
    return r;
  };
  const ufUnion = (a, b, kind) => {
    const ra = ufFind(a), rb = ufFind(b);
    if (ra === rb) { if (kind > ufKind[ra]) ufKind[ra] = kind; return; }
    const root = ra < rb ? ra : rb;
    const child = ra < rb ? rb : ra;
    ufParent[child] = root;
    ufKind[root] = Math.max(ufKind[ra], ufKind[rb], kind);
  };

  // Exact polygon-to-polygon minimum gap (fast bbox reject first)
  const polyGap = (a, b, maxGap) => {
    if (a.x1 + maxGap < b.x0 || b.x1 + maxGap < a.x0 || a.z1 + maxGap < b.z0 || b.z1 + maxGap < a.z0) return 999;
    let d = 999;
    const rA = a.ring, rB = b.ring;
    for (let i = 0; i < rA.length; i++) {
      const dd = distPointToRing(rA[i][0], rA[i][1], rB);
      if (dd < d) d = dd;
      if (d <= 0.15) return d;
    }
    for (let i = 0; i < rB.length; i++) {
      const dd = distPointToRing(rB[i][0], rB[i][1], rA);
      if (dd < d) d = dd;
      if (d <= 0.15) return d;
    }
    return d;
  };

  // Pass 4A: Civic Compounds (group same-civic buildings <= 16m apart, OR unnamed annex wings <= 10m inside same block without a road between!)
  for (let i = 0; i < N; i++) {
    const a = parsed[i];
    if (!isInstitutionalCivic(a.civicKind) || independent(a)) continue;
    const gx0 = Math.floor((a.x0 - 16) / BCS), gx1 = Math.floor((a.x1 + 16) / BCS);
    const gz0 = Math.floor((a.z0 - 16) / BCS), gz1 = Math.floor((a.z1 + 16) / BCS);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = BG.get(gx + ',' + gz);
        if (!arr) continue;
        for (let j = 0; j < arr.length; j++) {
          const b = arr[j];
          if (b.idx === i || independent(b)) continue;
          const sameCivic = b.civicKind === a.civicKind;
          if (sameCivic && b.idx < i) continue;
          const unnamedAnnex = b.civicKind === CIVIC_KIND.NONE && !b.r.n && !b.placeNameRaw && !b.r.retail &&
            !b.envelope && (!b.r.t || b.r.t === 'yes') && b.A >= 35 && b.A <= Math.max(900, a.A * 1.4) &&
            (+b.r.h || 4) <= Math.max(18, (+a.r.h || 8) + 4);
          if (!sameCivic && !unnamedAnnex) continue;
          const maxD = sameCivic ? 16.0 : 9.5;
          const gap = polyGap(a, b, maxD);
          if (gap > maxD) continue;
          if (roadBetween(siteIndex.roads,a,b)) continue;
          ufUnion(i, b.idx, GROUP_KIND.CIVIC_COMPOUND);
        }
      }
    }
  }

  // Pass 4B: Contiguous Ruko Strips & Kampung/Residential Rows (touching side-by-side facing same street!)
  const isRukoEligible = (b) => {
    const h = +b.r.h || 4;
    if (h < 4.5 || h > 22 || b.A < 24 || b.A > 420 || isInstitutionalCivic(b.civicKind)) return false;
    if (b.frontAccess === FRONT_ACCESS.PED_ONLY || b.frontConf < 105) return false;
    const t = String(b.r.t || '').toLowerCase();
    if (/house|residential|detached|semidetached/.test(t)) return false;
    if (/commercial|retail/.test(t) || b.r.st === 7 || b.osmLuType === 2 || b.osmLuType === 5) return b.roadClass >= 2;
    if (b.roadClass >= 3) {
      // Collector/arterial street: exclude pitched residential villas inside explicit residential OSM landuse
      if (b.osmLuType === 1 && b.r.rf === 1) return false;
      return true;
    }
    // Local roadClass === 2: ONLY qualify as ruko strip on named commercial corridors or dense wholesale zones with flat roof
    if (b.roadClass === 2 && b.r.rf === 0 && b.osmLuType !== 1) {
      const cue = classifyStreetNameCue(roadNames[b.roadNameIdx] || '');
      if (cue === 'commercial_corridor') return true;
      const distName = DISTRICT_ID_LIST[b.districtId] || '';
      if ((distName === 'pasar_baru_senen' || distName === 'tanah_abang_kampung') && h >= 6.5 && b.A >= 35) return true;
    }
    return false;
  };

  for (let i = 0; i < N; i++) {
    const a = parsed[i];
    if (independent(a) || ufKind[ufFind(i)] === GROUP_KIND.CIVIC_COMPOUND) continue;
    if (a.roadClass < 1 || a.frontCm > 1600) continue;
    const hA = +a.r.h || 4;
    if (hA > 24) continue;
    const isRukoCand = isRukoEligible(a);
    const isKampCand = !isRukoCand && a.A <= 280 && hA <= 14.0 && a.civicKind === CIVIC_KIND.NONE;
    if (!isRukoCand && !isKampCand) continue;
    const maxD = isRukoCand ? 1.25 : (a.A > 110 ? 1.25 : 0.95);
    const gx0 = Math.floor((a.x0 - 2) / BCS), gx1 = Math.floor((a.x1 + 2) / BCS);
    const gz0 = Math.floor((a.z0 - 2) / BCS), gz1 = Math.floor((a.z1 + 2) / BCS);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const arr = BG.get(gx + ',' + gz);
        if (!arr) continue;
        for (let j = 0; j < arr.length; j++) {
          const b = arr[j];
          if (b.idx <= i) continue;
          if (independent(b) || ufKind[ufFind(b.idx)] === GROUP_KIND.CIVIC_COMPOUND) continue;
          if (b.roadClass < 1 || b.frontCm > 1600) continue;
          const hB = +b.r.h || 4;
          if (Math.abs(hA - hB) > (isRukoCand ? 9.0 : 5.0)) continue;
          // Frontage normals must face the same side of the same road
          const nDot = a.bestN[0] * b.bestN[0] + a.bestN[1] * b.bestN[1];
          if (nDot < 0.82) continue;
          if (a.roadNameIdx && b.roadNameIdx && a.roadNameIdx !== b.roadNameIdx) continue;
          const bRuko = isRukoEligible(b);
          const bKamp = !bRuko && b.A <= 280 && hB <= 14.0 && b.civicKind === CIVIC_KIND.NONE;
          if ((isRukoCand && !bRuko) || (isKampCand && !bKamp)) continue;
          if (polyGap(a, b, maxD) <= maxD) {
            ufUnion(i, b.idx, isRukoCand ? GROUP_KIND.RUKO_STRIP : GROUP_KIND.KAMPUNG_ROW);
          }
        }
      }
    }
  }

  // Gather multi-building groups, propagate civic identity inside compounds, & assign roles/slots!
  const groups = new Map();
  for (let i = 0; i < N; i++) {
    const root = ufFind(i);
    if (ufKind[root] === GROUP_KIND.SINGLE) continue;
    let g = groups.get(root);
    if (!g) { g = { kind: ufKind[root], members: [] }; groups.set(root, g); }
    g.members.push(parsed[i]);
  }

  let nextGroupId = 1;
  let nRukoStrips = 0, nCivicCompounds = 0, nKampungRows = 0, nAnnexPropagated = 0;
  for (const g of groups.values()) {
    if (g.members.length < 2) continue;
    const gid = nextGroupId <= 65535 ? nextGroupId++ : 65535;
    const sz = Math.min(255, g.members.length);
    if (g.kind === GROUP_KIND.CIVIC_COMPOUND) {
      nCivicCompounds++;
      // Dominant institutional civicKind of the compound
      const counts = new Map();
      for (const m of g.members) {
        if (isInstitutionalCivic(m.civicKind)) counts.set(m.civicKind, (counts.get(m.civicKind) || 0) + 1);
      }
      let domCivic = CIVIC_KIND.NONE, domCnt = 0;
      for (const [ck, cnt] of counts) if (cnt > domCnt) { domCnt = cnt; domCivic = ck; }
      // Elect PRIMARY_FRONT = highest road-access + area score among civic members
      g.members.sort((u, v) => {
        if (!u.civicKind !== !v.civicKind) return u.civicKind ? -1 : 1;
        const sU = (u.r.n ? 40 : 0) + u.roadClass * 14 - Math.min(25, u.frontCm * 0.01) * 1.4 + Math.min(40, Math.sqrt(u.A));
        const sV = (v.r.n ? 40 : 0) + v.roadClass * 14 - Math.min(25, v.frontCm * 0.01) * 1.4 + Math.min(40, Math.sqrt(v.A));
        return sV - sU;
      });
      for (let si = 0; si < g.members.length; si++) {
        const m = g.members[si];
        if (m.civicKind === CIVIC_KIND.NONE && domCivic !== CIVIC_KIND.NONE) {
          m.civicKind = domCivic;
          nAnnexPropagated++;
        }
        m.groupId = gid;
        m.groupKind = GROUP_KIND.CIVIC_COMPOUND;
        m.groupSize = sz;
        m.groupSlot = Math.min(254, si);
        m.compoundRole = si === 0 ? COMPOUND_ROLE.PRIMARY_FRONT : COMPOUND_ROLE.SECONDARY_WING;
      }
    } else {
      if (g.kind === GROUP_KIND.RUKO_STRIP) nRukoStrips++;
      else if (g.kind === GROUP_KIND.KAMPUNG_ROW) nKampungRows++;
      // Sort strip/row members monotonically along shared street tangent!
      const t0x = g.members[0].bestT[0], t0z = g.members[0].bestT[1];
      g.members.sort((u, v) => (u.cx * t0x + u.cz * t0z) - (v.cx * t0x + v.cz * t0z));
      for (let si = 0; si < g.members.length; si++) {
        const m = g.members[si];
        m.groupId = gid;
        m.groupKind = g.kind;
        m.groupSize = sz;
        m.groupSlot = Math.min(254, si);
        m.compoundRole = (si === 0 || si === g.members.length - 1) ? COMPOUND_ROLE.STRIP_ENDCAP : COMPOUND_ROLE.STRIP_MID;
      }
    }
  }

  // 4C) Urban-Graph Building Typology & Landuse Inference + 2-Pass Spatial Label Propagation
  // Eliminates 94% untagged buildings & 69% missing OSM landuse deterministically at build time!
  const mapResLuForDistrict = (distName, A, h, frontAccess, streetCue) => {
    if (isEliteResidentialDistrict(distName) && A >= 95 && streetCue !== 'gang') return INFERRED_LU.RES_ELITE;
    if (distName === 'tanah_abang_kampung' && (A < 90 || streetCue === 'gang' || frontAccess === FRONT_ACCESS.PED_ONLY)) {
      return INFERRED_LU.RES_KAMPUNG;
    }
    if ((A < 72 && h < 9.5) || streetCue === 'gang' || frontAccess === FRONT_ACCESS.PED_ONLY) {
      return INFERRED_LU.RES_KAMPUNG;
    }
    return INFERRED_LU.RES_SUBURBAN;
  };

  for (let i = 0; i < N; i++) {
    const b = parsed[i];
    const r = b.r;
    const t = String((b.curId && b.curId.t) || r.t || '').toLowerCase();
    const n = String((b.curId && b.curId.n) || r.n || '');
    const h = b.effH || (+r.h || 4);
    const distName = DISTRICT_ID_LIST[b.districtId] || 'general_urban';
    const isElite = isEliteResidentialDistrict(distName);
    const roadStr = roadNames[b.roadNameIdx] || '';
    const streetCue = classifyStreetNameCue(roadStr);
    const idHash01 = ((fnv1a32(String(r.id)) % 997) / 997);

    // 4C-1: Seed building typology + provenance (Curated > OSM explicit > Overture > Group/LU > Morphology)
    let typ = INFERRED_TYP.UNKNOWN;
    let tSrc = INFER_SOURCE.MORPHOLOGY;

    if (r.rf === 2 || t === 'roof') {
      typ = INFERRED_TYP.KANOPI; tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (r.retail?.name || b.mall) {
      typ = INFERRED_TYP.KOMERSIAL;
      tSrc = r.retail?.source === 'footprint' || t === 'mall' ? INFER_SOURCE.OSM_EXPLICIT : INFER_SOURCE.OSM_CONTEXT;
    } else if (t === 'train_station' || (t === 'transportation' && /^(halte|shelter|terminal|damri)\b/i.test(n)) || /\bstasiun\b/i.test(n)) {
      typ = INFERRED_TYP.STASIUN; tSrc = t ? INFER_SOURCE.OSM_EXPLICIT : INFER_SOURCE.OSM_CONTEXT;
    } else if (t === 'hotel' || (/\bhotel\b|\binn\b|\bwisma\b/i.test(n) && h >= 8)) {
      typ = INFERRED_TYP.HOTEL; tSrc = t ? INFER_SOURCE.OSM_EXPLICIT : INFER_SOURCE.OSM_CONTEXT;
    } else if (/school|kindergarten|university|college|hospital|government|townhall|embassy|governor|village_office|community|military|church|mosque|public|civic|police|fire_station/.test(t)) {
      typ = h >= 32 ? INFERRED_TYP.KANTOR : INFERRED_TYP.INSTITUSI;
      tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (/apartments|dormitory/.test(t) || /\b(apartemen|apartment|residence|suites|rusun|rumah susun|condominium)\b/i.test(n)) {
      typ = h >= 11 ? INFERRED_TYP.APARTEMEN : INFERRED_TYP.RUMAH;
      tSrc = t ? INFER_SOURCE.OSM_EXPLICIT : INFER_SOURCE.OSM_CONTEXT;
    } else if (/clinic|pharmacy|bank/.test(t)) {
      typ = h >= 26 ? INFERRED_TYP.KANTOR : INFERRED_TYP.KOMERSIAL;
      tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (/office/.test(t)) {
      typ = INFERRED_TYP.KANTOR; tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (/retail|commercial|supermarket|marketplace|parking/.test(t)) {
      typ = (b.groupKind === GROUP_KIND.RUKO_STRIP || r.st === 7) ? INFERRED_TYP.RUKO : (h >= 40 ? INFERRED_TYP.KANTOR : INFERRED_TYP.KOMERSIAL);
      tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (/house|residential|detached|semidetached/.test(t)) {
      if (h >= 14 && b.A >= 220) typ = INFERRED_TYP.APARTEMEN;
      else if (isElite && b.A >= 135) typ = INFERRED_TYP.VILLA;
      else if (!isElite && b.A < 68 && h < 9.2 && (streetCue === 'gang' || b.frontAccess === FRONT_ACCESS.PED_ONLY || distName === 'tanah_abang_kampung')) typ = INFERRED_TYP.KAMPUNG;
      else typ = INFERRED_TYP.RUMAH;
      tSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (isInstitutionalCivic(b.civicKind)) {
      typ = h >= 34 ? INFERRED_TYP.KANTOR : INFERRED_TYP.INSTITUSI;
      tSrc = INFER_SOURCE.OSM_CONTEXT;
    } else if (b.civicKind === CIVIC_KIND.BANK || b.civicKind === CIVIC_KIND.MINIMARKET || b.civicKind === CIVIC_KIND.SPBU) {
      typ = h >= 26 ? INFERRED_TYP.KANTOR : INFERRED_TYP.KOMERSIAL;
      tSrc = INFER_SOURCE.OSM_CONTEXT;
    } else if (b.ovCatRes && b.ovCatRes.typ !== INFERRED_TYP.UNKNOWN && (b.placeConf >= 0.55 || b.ovEnr?.cls)) {
      typ = b.ovCatRes.typ;
      if (typ === INFERRED_TYP.KOMERSIAL && (b.groupKind === GROUP_KIND.RUKO_STRIP || (b.roadClass >= 3 && b.A <= 260 && r.rf === 0 && h >= 5.5))) {
        typ = INFERRED_TYP.RUKO;
      } else if (typ === INFERRED_TYP.KOMERSIAL && h >= 34) {
        typ = INFERRED_TYP.KANTOR;
      }
      tSrc = INFER_SOURCE.OSM_CONTEXT;
    } else if (b.groupKind === GROUP_KIND.CIVIC_COMPOUND) {
      typ = INFERRED_TYP.INSTITUSI; tSrc = INFER_SOURCE.GRAPH_PROPAGATED;
    } else if (b.groupKind === GROUP_KIND.RUKO_STRIP) {
      typ = INFERRED_TYP.RUKO; tSrc = INFER_SOURCE.GRAPH_PROPAGATED;
    } else if (b.osmLuType === 1) {
      // Explicit OSM residential landuse polygon!
      tSrc = INFER_SOURCE.OSM_CONTEXT;
      if (h >= 24) typ = INFERRED_TYP.APARTEMEN;
      else if (isElite && b.A >= 135) typ = INFERRED_TYP.VILLA;
      else if (!isElite && b.A < 74 && h < 9.5 && (b.frontAccess === FRONT_ACCESS.PED_ONLY || streetCue === 'gang' || distName === 'tanah_abang_kampung')) typ = INFERRED_TYP.KAMPUNG;
      else typ = INFERRED_TYP.RUMAH;
    } else if (b.osmLuType === 2 || b.osmLuType === 5) {
      tSrc = INFER_SOURCE.OSM_CONTEXT;
      if (h >= 34) typ = distName === 'cbd_core' ? INFERRED_TYP.KANTOR : (idHash01 < 0.35 ? INFERRED_TYP.APARTEMEN : INFERRED_TYP.KANTOR);
      else if (h >= 16) typ = INFERRED_TYP.KANTOR;
      else if (b.roadClass >= 3 && b.A <= 360 && r.rf === 0) typ = INFERRED_TYP.RUKO;
      else typ = INFERRED_TYP.KOMERSIAL;
    } else if (b.osmLuType === 3 || b.osmLuType === 4 || b.osmLuType === 9) {
      tSrc = INFER_SOURCE.OSM_CONTEXT;
      typ = h >= 32 ? INFERRED_TYP.KANTOR : INFERRED_TYP.INSTITUSI;
    } else {
      // Morphology + street-context prior (refined in 2-pass spatial propagation below)
      tSrc = INFER_SOURCE.MORPHOLOGY;
      if (h >= 40) {
        typ = distName === 'cbd_core'
          ? (idHash01 < 0.72 ? INFERRED_TYP.KANTOR : idHash01 < 0.88 ? INFERRED_TYP.HOTEL : INFERRED_TYP.APARTEMEN)
          : (idHash01 < 0.48 ? INFERRED_TYP.APARTEMEN : idHash01 < 0.62 ? INFERRED_TYP.HOTEL : INFERRED_TYP.KANTOR);
      } else if (h >= 18) {
        typ = (distName === 'cbd_core' || b.roadClass >= 4) ? INFERRED_TYP.KANTOR : (idHash01 < 0.52 ? INFERRED_TYP.APARTEMEN : INFERRED_TYP.KANTOR);
      } else if (b.A >= 1400) {
        typ = (b.roadClass >= 3 || distName === 'cbd_core') ? INFERRED_TYP.KOMERSIAL : INFERRED_TYP.INSTITUSI;
      } else if (b.roadClass >= 3 && b.frontConf >= 120 && r.rf === 0 && h >= 5.5 && b.A >= 30 && b.A <= 420 && streetCue !== 'residential' && streetCue !== 'gang') {
        typ = INFERRED_TYP.RUKO;
      } else if (b.roadClass >= 4 && b.frontConf >= 130 && streetCue === 'commercial_corridor' && b.A >= 90 && h >= 5.0) {
        typ = INFERRED_TYP.KOMERSIAL;
      } else if (isElite && b.A >= 135 && h <= 13.5 && streetCue !== 'gang') {
        typ = INFERRED_TYP.VILLA;
      } else if ((streetCue === 'gang' || b.frontAccess === FRONT_ACCESS.PED_ONLY) && b.A < 105 && h < 10.0) {
        typ = INFERRED_TYP.KAMPUNG;
      } else if (!isElite && b.A < 74 && h < 9.2) {
        typ = INFERRED_TYP.KAMPUNG;
      } else if (b.A <= 420 && h <= 13.5) {
        typ = (distName === 'tanah_abang_kampung' && b.A < 96 && h < 9.5) ? INFERRED_TYP.KAMPUNG : INFERRED_TYP.RUMAH;
      } else {
        typ = b.roadClass >= 3 ? INFERRED_TYP.KOMERSIAL : INFERRED_TYP.INSTITUSI;
      }
    }
    b.inferredTyp = typ;
    b.typSource = tSrc;

    // 4C-2: Seed parcel landuse + provenance
    let lu = INFERRED_LU.UNKNOWN;
    let lSrc = INFER_SOURCE.MORPHOLOGY;
    if (b.osmLuType === 1) {
      lu = mapResLuForDistrict(distName, b.A, h, b.frontAccess, streetCue);
      lSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (b.osmLuType === 2 || b.osmLuType === 5) {
      lu = distName === 'cbd_core' ? INFERRED_LU.COM_CBD : INFERRED_LU.COM_STRIP;
      lSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (b.osmLuType === 3 || b.osmLuType === 4 || b.osmLuType === 9) {
      lu = INFERRED_LU.CIVIC_INST;
      lSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (b.osmLuType === 7) {
      lu = INFERRED_LU.PARK_GREEN;
      lSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (b.osmLuType === 6 || b.osmLuType === 8) {
      lu = INFERRED_LU.TRANSIT_IND;
      lSrc = INFER_SOURCE.OSM_EXPLICIT;
    } else if (b.mall) {
      lu = distName === 'cbd_core' ? INFERRED_LU.COM_CBD : INFERRED_LU.COM_STRIP;
      lSrc = INFER_SOURCE.OSM_CONTEXT;
    } else if (b.ovLuCode > 0) {
      lu = b.ovLuCode === INFERRED_LU.RES_SUBURBAN
        ? mapResLuForDistrict(distName, b.A, h, b.frontAccess, streetCue)
        : (b.ovLuCode === INFERRED_LU.COM_STRIP && distName === 'cbd_core' ? INFERRED_LU.COM_CBD : b.ovLuCode);
      lSrc = INFER_SOURCE.OSM_CONTEXT;
    } else if (b.ovCatRes && b.ovCatRes.lu > 0 && b.placeConf >= 0.65) {
      lu = b.ovCatRes.lu;
      lSrc = INFER_SOURCE.OSM_CONTEXT;
    } else {
      // Seed from strong street/building anchors outside OSM landuse polygons
      if (typ === INFERRED_TYP.STASIUN) { lu = INFERRED_LU.TRANSIT_IND; lSrc = INFER_SOURCE.OSM_CONTEXT; }
      else if (typ === INFERRED_TYP.INSTITUSI || b.groupKind === GROUP_KIND.CIVIC_COMPOUND) { lu = INFERRED_LU.CIVIC_INST; lSrc = tSrc <= INFER_SOURCE.OSM_CONTEXT ? INFER_SOURCE.OSM_CONTEXT : INFER_SOURCE.GRAPH_PROPAGATED; }
      else if (distName === 'cbd_core' && (h >= 18 || b.roadClass >= 4)) { lu = INFERRED_LU.COM_CBD; lSrc = INFER_SOURCE.GRAPH_PROPAGATED; }
      else if (typ === INFERRED_TYP.RUKO || (typ === INFERRED_TYP.KOMERSIAL && b.roadClass >= 3 && b.frontConf >= 120) || (streetCue === 'commercial_corridor' && b.roadClass >= 3 && b.frontConf >= 120)) {
        lu = INFERRED_LU.COM_STRIP; lSrc = INFER_SOURCE.GRAPH_PROPAGATED;
      } else if (typ === INFERRED_TYP.VILLA) { lu = INFERRED_LU.RES_ELITE; lSrc = INFER_SOURCE.GRAPH_PROPAGATED; }
      else if (typ === INFERRED_TYP.KAMPUNG) { lu = INFERRED_LU.RES_KAMPUNG; lSrc = INFER_SOURCE.GRAPH_PROPAGATED; }
      else if (typ === INFERRED_TYP.RUMAH) {
        lu = isElite ? (b.A >= 115 ? INFERRED_LU.RES_ELITE : INFERRED_LU.RES_SUBURBAN) : INFERRED_LU.RES_SUBURBAN;
        lSrc = (tSrc <= INFER_SOURCE.OSM_CONTEXT || streetCue === 'residential') ? INFER_SOURCE.OSM_CONTEXT : INFER_SOURCE.GRAPH_PROPAGATED;
      } else if (typ === INFERRED_TYP.APARTEMEN) {
        lu = distName === 'cbd_core' ? INFERRED_LU.COM_CBD : INFERRED_LU.MIXED_URBAN;
        lSrc = INFER_SOURCE.GRAPH_PROPAGATED;
      } else if (typ === INFERRED_TYP.KANTOR || typ === INFERRED_TYP.HOTEL) {
        lu = distName === 'cbd_core' ? INFERRED_LU.COM_CBD : INFERRED_LU.COM_STRIP;
        lSrc = INFER_SOURCE.GRAPH_PROPAGATED;
      } else {
        lu = mapResLuForDistrict(distName, b.A, h, b.frontAccess, streetCue);
        lSrc = INFER_SOURCE.MORPHOLOGY;
      }
    }
    b.inferredLu = lu;
    b.luSource = lSrc;
  }

  // 4C-3: 2-Pass Spatial Graph Label Propagation (neighborhood consensus within 30m, never leaking across arterials!)
  const luVote = new Float32Array(10);
  const nextLu = new Uint8Array(N);
  const nextTyp = new Uint8Array(N);
  const nextTypSrc = new Uint8Array(N);
  const nextLuSrc = new Uint8Array(N);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < N; i++) {
      const b = parsed[i];
      nextLu[i] = b.inferredLu;
      nextTyp[i] = b.inferredTyp;
      nextTypSrc[i] = b.typSource;
      nextLuSrc[i] = b.luSource;

      // Keep explicit OSM landuse & explicit OSM building tags immutable
      const lockLu = b.mall || b.luSource === INFER_SOURCE.OSM_EXPLICIT;
      const lockTyp = b.typSource <= INFER_SOURCE.OSM_CONTEXT || b.groupKind === GROUP_KIND.CIVIC_COMPOUND || b.groupKind === GROUP_KIND.RUKO_STRIP;
      if (lockLu && lockTyp) continue;

      luVote.fill(0);
      const selfW = b.luSource === INFER_SOURCE.OSM_CONTEXT ? 2.4 : b.luSource === INFER_SOURCE.GRAPH_PROPAGATED ? 1.3 : 0.8;
      if (b.inferredLu > 0) luVote[b.inferredLu] += selfW;

      let resNb = 0, kampNb = 0, rukoNb = 0, comNb = 0, totalNb = 0;
      const gx0 = Math.floor((b.cx - 28) / BCS), gx1 = Math.floor((b.cx + 28) / BCS);
      const gz0 = Math.floor((b.cz - 28) / BCS), gz1 = Math.floor((b.cz + 28) / BCS);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const arr = BG.get(gx + ',' + gz);
          if (!arr) continue;
          for (let j = 0; j < arr.length; j++) {
            const o = arr[j];
            if (o.idx === i) continue;
            const d2 = (o.cx - b.cx) * (o.cx - b.cx) + (o.cz - b.cz) * (o.cz - b.cz);
            if (d2 > 28 * 28) continue;
            // Don't cross major arterial roads into a different neighborhood side
            if (b.roadClass >= 4 && o.roadClass >= 4 && (b.bestN[0] * o.bestN[0] + b.bestN[1] * o.bestN[1] < -0.35)) continue;
            let w = 1.0 / (1.0 + Math.sqrt(d2) * 0.08);
            if (o.luSource === INFER_SOURCE.OSM_EXPLICIT) w *= 2.4;
            else if (o.luSource === INFER_SOURCE.OSM_CONTEXT) w *= 1.6;
            if (b.roadNameIdx > 0 && o.roadNameIdx === b.roadNameIdx) w *= 1.55;
            if (b.groupId > 0 && o.groupId === b.groupId) w *= 2.2;
            if (o.inferredLu > 0) luVote[o.inferredLu] += w;
            totalNb += w;
            if (o.inferredTyp === INFERRED_TYP.RUMAH || o.inferredTyp === INFERRED_TYP.VILLA) resNb += w;
            else if (o.inferredTyp === INFERRED_TYP.KAMPUNG) kampNb += w;
            else if (o.inferredTyp === INFERRED_TYP.RUKO) rukoNb += w;
            else if (o.inferredTyp === INFERRED_TYP.KOMERSIAL || o.inferredTyp === INFERRED_TYP.KANTOR) comNb += w;
          }
        }
      }

      if (!lockLu && totalNb > 0.5) {
        let bestL = b.inferredLu, bestV = -1;
        for (let k = 1; k <= 9; k++) {
          if (luVote[k] > bestV) { bestV = luVote[k]; bestL = k; }
        }
        // Keep street-facing ruko/commercial corridor frontages from being overwritten by backyard residential blocks
        const keepFrontStrip = (b.inferredLu === INFERRED_LU.COM_STRIP || b.inferredLu === INFERRED_LU.COM_CBD) && b.roadClass >= 3 && b.frontConf >= 140;
        if (!keepFrontStrip && bestL > 0 && bestL !== b.inferredLu) {
          nextLu[i] = bestL;
          nextLuSrc[i] = INFER_SOURCE.GRAPH_PROPAGATED;
        }
      }

      if (!lockTyp && totalNb > 1.2) {
        const h = +b.r.h || 4;
        const resolvedLu = nextLu[i];
        const distName = DISTRICT_ID_LIST[b.districtId] || 'general_urban';
        const isElite = isEliteResidentialDistrict(distName);
        if (h <= 13.5 && b.A <= 480) {
          if ((resolvedLu === INFERRED_LU.RES_SUBURBAN || resolvedLu === INFERRED_LU.RES_ELITE) && (resNb / totalNb) > 0.48) {
            if (b.inferredTyp === INFERRED_TYP.INSTITUSI || b.inferredTyp === INFERRED_TYP.KOMERSIAL || (b.inferredTyp === INFERRED_TYP.RUKO && b.roadClass <= 2)) {
              nextTyp[i] = (isElite && b.A >= 135) ? INFERRED_TYP.VILLA : INFERRED_TYP.RUMAH;
              nextTypSrc[i] = INFER_SOURCE.GRAPH_PROPAGATED;
            }
          } else if (resolvedLu === INFERRED_LU.RES_KAMPUNG && (kampNb / totalNb) > 0.52 && b.A < 130 && h < 9.8) {
            if (b.inferredTyp === INFERRED_TYP.RUMAH || b.inferredTyp === INFERRED_TYP.INSTITUSI) {
              nextTyp[i] = INFERRED_TYP.KAMPUNG;
              nextTypSrc[i] = INFER_SOURCE.GRAPH_PROPAGATED;
            }
          } else if (resolvedLu === INFERRED_LU.COM_STRIP && b.roadClass >= 3 && b.frontConf >= 130 && (rukoNb / totalNb) > 0.45 && b.r.rf === 0 && h >= 5.5 && b.A <= 360) {
            if (b.inferredTyp === INFERRED_TYP.RUMAH || b.inferredTyp === INFERRED_TYP.KAMPUNG) {
              nextTyp[i] = INFERRED_TYP.RUKO;
              nextTypSrc[i] = INFER_SOURCE.GRAPH_PROPAGATED;
            }
          }
        }
      }
    }
    for (let i = 0; i < N; i++) {
      parsed[i].inferredLu = nextLu[i];
      parsed[i].inferredTyp = nextTyp[i];
      parsed[i].typSource = nextTypSrc[i];
      parsed[i].luSource = nextLuSrc[i];
    }
  }

  applySiteRoles(parsed, spatial);
  writePack(AUDIT_PATH, { spatial, retail });
  console.log('[retail]', retail.formats);
  console.log('[site-ownership]', spatial.counts);

  // 4C-4: Finalize resTier, block-coherent clusterStyle, and street-context eligibility flags
  const inferredTypCounts = {};
  const inferredLuCounts = {};
  let nCommercialStreet = 0, nResidentialBlock = 0, nGraphPropagated = 0, nRdtrTier = 0;
  for (let i = 0; i < N; i++) {
    const b = parsed[i];
    const h = +b.r.h || 4;
    const distName = DISTRICT_ID_LIST[b.districtId] || 'general_urban';
    const typName = INFERRED_TYP_NAME[b.inferredTyp] || 'rumah';
    const roadStr = roadNames[b.roadNameIdx] || '';
    const streetCue = classifyStreetNameCue(roadStr);

    if (b.inferredTyp === INFERRED_TYP.KAMPUNG || b.inferredTyp === INFERRED_TYP.RUMAH || b.inferredTyp === INFERRED_TYP.VILLA) {
      const zHint = b.inferredLu === INFERRED_LU.RES_ELITE ? 'villa' : b.inferredLu === INFERRED_LU.RES_KAMPUNG ? 'kampung' : 'mixed';
      const gang = b.frontAccess === FRONT_ACCESS.PED_ONLY || b.inferredTyp === INFERRED_TYP.KAMPUNG;
      const rdtrTier = resolveRdtrResidentialTier(b.rdtrIdx, b.A, h, zHint, gang);
      const tierStr = rdtrTier ? rdtrTier.tier : resolveResidentialTier(distName, zHint, typName, b.A, h);
      b.resReason = rdtrTier ? RES_REASON[rdtrTier.reason] : RES_REASON['district-heuristic'];
      if (rdtrTier) nRdtrTier++;
      b.resTierCode = tierStr === 'elite_villa' ? RES_TIER_CODE.ELITE_VILLA
        : tierStr === 'middle_class' ? RES_TIER_CODE.MIDDLE_CLASS
        : RES_TIER_CODE.KAMPUNG_GANG;
    } else {
      b.resTierCode = RES_TIER_CODE.NONE;
    }

    // Block/street-coherent architectural cluster style (0..255): shared by same strip/compound or same 65m street block
    const blockKey = b.groupId > 0
      ? `g:${b.groupId}`
      : `s:${b.roadNameIdx}:${Math.floor(b.cx / 65)}:${Math.floor(b.cz / 65)}:${b.districtId}`;
    b.clusterStyle = fnv1a32(blockKey) & 255;

    const isResLu = b.inferredLu === INFERRED_LU.RES_KAMPUNG || b.inferredLu === INFERRED_LU.RES_SUBURBAN || b.inferredLu === INFERRED_LU.RES_ELITE;
    b.isResidentialBlock = isResLu;
    const trustedVehFront = b.roadClass >= 1 && b.frontAccess === FRONT_ACCESS.VEHICLE && (b.frontConf / 255) >= FRONT_CONFIDENCE_MIN_STREET;
    b.isCommercialStreet = trustedVehFront && (
      b.roadClass >= 3
      || streetCue === 'commercial_corridor'
      || b.inferredLu === INFERRED_LU.COM_STRIP
      || b.inferredLu === INFERRED_LU.COM_CBD
      || b.groupKind === GROUP_KIND.RUKO_STRIP
      || b.civicKind === CIVIC_KIND.MINIMARKET
      || b.civicKind === CIVIC_KIND.BANK
      || b.civicKind === CIVIC_KIND.SPBU
    );

    if (b.isCommercialStreet) nCommercialStreet++;
    if (b.isResidentialBlock) nResidentialBlock++;
    if (b.typSource === INFER_SOURCE.GRAPH_PROPAGATED || b.luSource === INFER_SOURCE.GRAPH_PROPAGATED) nGraphPropagated++;
    const tn = INFERRED_TYP_NAME[b.inferredTyp] || 'unknown';
    const ln = INFERRED_LU_NAME[b.inferredLu] || 'unknown';
    inferredTypCounts[tn] = (inferredTypCounts[tn] || 0) + 1;
    inferredLuCounts[ln] = (inferredLuCounts[ln] || 0) + 1;
  }

  // 4D) Post-Inference Residential Cluster & Komplek Classification (JKP6)
  //     Reclassifies uniform middle/elite row groups into TOWNHOUSE_CLUSTER (5), groups named
  //     kompleks / cul-de-sac pockets into ESTATE_KOMPLEK (6), and assigns fenceStyle & pools.
  let nTownhouseClusters = 0, nTownhouseUnits = 0, nEstateKompleks = 0, nEstateUnits = 0;
  let nPartyWallBldgs = 0, nOpenClusterHouses = 0, nFencedKomplekHouses = 0, nEliteWalledHouses = 0, nBackyardPoolVillas = 0;
  {
    const rowByGid = new Map();
    for (let i = 0; i < N; i++) {
      const b = parsed[i];
      if (b.groupKind === GROUP_KIND.KAMPUNG_ROW && b.groupId > 0) {
        let arr = rowByGid.get(b.groupId);
        if (!arr) { arr = []; rowByGid.set(b.groupId, arr); }
        arr.push(b);
      }
    }
    for (const [gid, members] of rowByGid) {
      if (members.length < 3) continue;
      let nonKamp = 0;
      let hasModernName = false;
      const areas = new Array(members.length);
      for (let m = 0; m < members.length; m++) {
        const u = members[m];
        if (u.resTierCode >= RES_TIER_CODE.MIDDLE_CLASS) nonKamp++;
        const rn = roadNames[u.roadNameIdx] || '';
        if (isModernClusterName(rn) || isComplexRoadName(rn)) hasModernName = true;
        areas[m] = u.A;
      }
      if (nonKamp / members.length < 0.60) continue;
      areas.sort((a, b) => a - b);
      const p10 = areas[Math.floor(areas.length * 0.1)];
      const p90 = areas[Math.min(areas.length - 1, Math.floor(areas.length * 0.9))];
      if (p90 / Math.max(1, p10) <= 2.6 || hasModernName) {
        const tmpl = (gid * 73 + members[0].districtId * 19) & 255;
        nTownhouseClusters++;
        if (nKampungRows > 0) nKampungRows--;
        for (let m = 0; m < members.length; m++) {
          members[m].groupKind = GROUP_KIND.TOWNHOUSE_CLUSTER;
          members[m].clusterTemplate = tmpl;
          members[m].clusterStyle = fnv1a32(`tc:${gid}`) & 255;
          nTownhouseUnits++;
        }
      }
    }

    // Group remaining SINGLE residential buildings into ESTATE_KOMPLEK by named complex road, named LU compound, or dead-end cul-de-sac pocket
    const komplekBuckets = new Map();
    for (let i = 0; i < N; i++) {
      const b = parsed[i];
      if (b.groupKind !== GROUP_KIND.SINGLE) continue;
      if (b.civicKind !== CIVIC_KIND.NONE) continue;
      if (b.inferredTyp !== INFERRED_TYP.RUMAH && b.inferredTyp !== INFERRED_TYP.VILLA) continue;
      if (b.resTierCode < RES_TIER_CODE.MIDDLE_CLASS) continue;
      const rn = roadNames[b.roadNameIdx] || '';
      let bKey = '';
      if (b.roadNameIdx > 0 && isComplexRoadName(rn)) {
        bKey = `rn:${b.roadNameIdx}`;
      } else if (b.osmLuName && isComplexRoadName(b.osmLuName)) {
        bKey = `lu:${b.osmLuName.toLowerCase()}`;
      } else if (b.isDeadEndStreet && b.roadClass <= 2) {
        bKey = `de:${Math.floor(b.cx / 120)}:${Math.floor(b.cz / 120)}:${b.districtId}`;
      }
      if (!bKey) continue;
      let arr = komplekBuckets.get(bKey);
      if (!arr) { arr = []; komplekBuckets.set(bKey, arr); }
      arr.push(b);
    }
    for (const [bKey, members] of komplekBuckets) {
      const minCount = bKey.startsWith('lu:') ? 3 : 4;
      if (members.length < minCount) continue;
      const gid = nextGroupId <= 65535 ? nextGroupId++ : 65535;
      const sz = Math.min(255, members.length);
      const tmpl = fnv1a32(`ek:${bKey}`) & 255;
      const t0x = members[0].bestT[0], t0z = members[0].bestT[1];
      members.sort((u, v) => (u.cx * t0x + u.cz * t0z) - (v.cx * t0x + v.cz * t0z));
      nEstateKompleks++;
      for (let si = 0; si < members.length; si++) {
        const m = members[si];
        m.groupId = gid;
        m.groupKind = GROUP_KIND.ESTATE_KOMPLEK;
        m.groupSize = sz;
        m.groupSlot = Math.min(254, si);
        m.compoundRole = (si === 0 || si === members.length - 1) ? COMPOUND_ROLE.STRIP_ENDCAP : COMPOUND_ROLE.STRIP_MID;
        m.clusterTemplate = tmpl;
        m.clusterStyle = fnv1a32(`ek:${gid}`) & 255;
        nEstateUnits++;
      }
    }

    // Assign per-building fenceStyle, isNamedKomplek, and elite backyard pools
    for (let i = 0; i < N; i++) {
      const b = parsed[i];
      const rn = roadNames[b.roadNameIdx] || '';
      b.isNamedKomplek = isComplexRoadName(rn) || (b.osmLuName ? isComplexRoadName(b.osmLuName) : false) || b.groupKind === GROUP_KIND.ESTATE_KOMPLEK;
      if (!b.clusterTemplate) b.clusterTemplate = b.clusterStyle & 255;
      const trustedFront = b.roadClass >= 1 && b.frontAccess !== FRONT_ACCESS.NONE && (b.frontConf / 255) >= FRONT_CONFIDENCE_MIN_STREET;
      if (b.resTierCode <= RES_TIER_CODE.KAMPUNG_GANG || !trustedFront) {
        b.fenceStyle = FENCE_STYLE.NONE;
      } else if (
        b.groupKind === GROUP_KIND.TOWNHOUSE_CLUSTER &&
        (isModernClusterName(rn) || (b.frontCm >= 260 && (b.clusterTemplate % 10) < 5 && b.resTierCode === RES_TIER_CODE.MIDDLE_CLASS))
      ) {
        b.fenceStyle = FENCE_STYLE.OPEN_CLUSTER;
      } else if (b.resTierCode === RES_TIER_CODE.ELITE_VILLA) {
        b.fenceStyle = FENCE_STYLE.ELITE_WALLED;
      } else {
        b.fenceStyle = FENCE_STYLE.FENCED_KOMPLEK;
      }
      if (b.partyWallMask !== 0) nPartyWallBldgs++;
      if (b.fenceStyle === FENCE_STYLE.OPEN_CLUSTER) nOpenClusterHouses++;
      else if (b.fenceStyle === FENCE_STYLE.FENCED_KOMPLEK) nFencedKomplekHouses++;
      else if (b.fenceStyle === FENCE_STYLE.ELITE_WALLED) nEliteWalledHouses++;
    }
  }

  // 5) Intern curated & Overture place names into unified UTF-8 string table (roads first -> curated -> Overture by confidence desc, cap 65534)
  const placeInternList = [];
  for (let i = 0; i < N; i++) {
    if (parsed[i].placeNameRaw) placeInternList.push(parsed[i]);
  }
  placeInternList.sort((a, b) => (b.placeConf - a.placeConf) || (a.idx - b.idx));
  for (let i = 0; i < placeInternList.length; i++) {
    placeInternList[i].placeNameIdx = internRoadName(placeInternList[i].placeNameRaw);
  }

  // Encode unified UTF-8 Road & Place Name String Table
  const enc = new TextEncoder();
  const encodedNames = roadNames.map(s => enc.encode(s));
  let nameTableBytes = 2; // uint16 count
  for (let k = 0; k < encodedNames.length; k++) nameTableBytes += 2 + encodedNames[k].byteLength;

  // 6) Pack 16-byte JKP7 header + N * 48-byte records + unified UTF-8 String Table
  const stride = RECORD_STRIDE;
  const roadTableOffset = HEADER_BYTES + N * stride;
  const buf = new ArrayBuffer(roadTableOffset + nameTableBytes);
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  dv.setUint32(0, PARCEL_MAGIC, true);
  dv.setUint16(4, VERSION, true);
  dv.setUint16(6, stride, true);
  dv.setUint32(8, N, true);
  dv.setUint32(12, roadTableOffset, true);

  const idSeenCount = new Map();
  const hashSeen = new Set();
  const civicCounts = {};
  let collisions = 0, dupIds = 0, nCorner = 0, nTouchRow = 0, nForecourt = 0, nStandalone = 0, nNamedStreet = 0, nOwnsApron = 0, nFrontRuns = 0, nPedOnly = 0;
  let nBespokeOwned = 0, nCuratedId = 0, nOvPlacesBound = 0, nOvHeightsBound = 0, nOvLuBound = 0, nPlaceNamesBound = 0;

  for (let i = 0; i < N; i++) {
    const b = parsed[i];
    const r = b.r;
    const baseId = String(r.id);
    const seenN = idSeenCount.get(baseId) || 0;
    idSeenCount.set(baseId, seenN + 1);
    const idStr = seenN === 0 ? baseId : `${baseId}#${seenN}`;
    if (seenN > 0) dupIds++;
    const idLo = fnv1a32(idStr);
    const idHi = murmur3_32(idStr);
    const key64 = (BigInt(idHi) << 32n) | BigInt(idLo);
    if (hashSeen.has(key64)) collisions++;
    else hashSeen.add(key64);

    const isCorner = b.secEdge !== 255;
    const touchRow = b.sideLDm <= 13 || b.sideRDm <= 13;
    const nearArterial = b.roadClass >= 3 && b.frontCm < 1600;
    const trustedFront = b.roadClass >= 1 && b.frontAccess !== FRONT_ACCESS.NONE && (b.frontConf / 255) >= FRONT_CONFIDENCE_MIN_STREET;
    const hasForecourt = trustedFront && b.frontCm >= 300 && b.frontCm <= 1850;
    const isStandalone = b.sideLDm >= 24 && b.sideRDm >= 24;
    const isJunctionCorner = b.junctionDistM <= 18 && b.roadClass >= 1;
    const hasCompoundYard = b.groupKind === GROUP_KIND.CIVIC_COMPOUND || (isInstitutionalCivic(b.civicKind) && b.frontCm >= 350);
    const ownsFullApron =
      b.frontEdge < 255 && trustedFront && (b.frontAccess === FRONT_ACCESS.VEHICLE || b.civicKind > 0) &&
      b.frontCm >= 165 && b.frontCm <= 2200 &&
      (b.civicKind > 0 || b.groupKind === GROUP_KIND.RUKO_STRIP || b.roadClass >= 2 || (+r.h || 4) >= 7.5 || b.A >= 95);

    if (isCorner) nCorner++;
    if (touchRow) nTouchRow++;
    if (hasForecourt) nForecourt++;
    if (isStandalone) nStandalone++;
    if (b.roadNameIdx > 0) nNamedStreet++;
    if (ownsFullApron) nOwnsApron++;
    if (b.frontRun) nFrontRuns++;
    if (b.frontAccess === FRONT_ACCESS.PED_ONLY) nPedOnly++;
    if (b.civicKind > 0) {
      const cname = CIVIC_KIND_NAME[b.civicKind] || String(b.civicKind);
      civicCounts[cname] = (civicCounts[cname] || 0) + 1;
    }

    const flags =
      (isCorner ? 1 : 0) |
      (touchRow ? 2 : 0) |
      (nearArterial ? 4 : 0) |
      (hasForecourt ? 8 : 0) |
      (isStandalone ? 16 : 0) |
      (isJunctionCorner ? 32 : 0) |
      (hasCompoundYard ? 64 : 0) |
      (ownsFullApron ? 128 : 0);

    const rawH = (((idLo ^ idHi) * 2654435761) >>> 0) / 4294967296;
    const h = +r.h || 4;
    let ageBias = 0.42;
    if (h >= 36) ageBias = 0.22;
    else if (r.rf === 1 && b.A < 75 && b.roadClass <= 1) ageBias = 0.68;
    else if (b.roadClass >= 4) ageBias = 0.34;
    const ageVal = Math.max(0, Math.min(255, Math.round((rawH * 0.65 + ageBias * 0.35) * 255)));

    const off = HEADER_BYTES + i * stride;
    dv.setUint32(off, idLo, true);
    dv.setUint32(off + 4, idHi, true);
    dv.setUint8(off + 8, b.frontEdge);
    dv.setUint8(off + 9, b.secEdge);
    dv.setUint16(off + 10, b.frontCm, true);
    dv.setUint8(off + 12, b.sideLDm);
    dv.setUint8(off + 13, b.sideRDm);
    dv.setUint8(off + 14, b.roadClass);
    dv.setUint8(off + 15, flags);
    dv.setUint8(off + 16, ageVal);
    dv.setUint8(off + 17, b.frontLenDm);
    dv.setUint16(off + 18, b.secClr, true);
    dv.setUint16(off + 20, b.roadNameIdx, true);
    dv.setUint16(off + 22, b.groupId, true);
    dv.setUint8(off + 24, b.groupKind);
    dv.setUint8(off + 25, b.groupSize);
    dv.setUint8(off + 26, b.groupSlot);
    dv.setUint8(off + 27, b.civicKind);
    dv.setUint8(off + 28, b.districtId);
    dv.setUint8(off + 29, b.junctionDistM);
    dv.setUint8(off + 30, b.rearClearDm);
    dv.setUint8(off + 31, b.compoundRole);
    dv.setUint8(off + 32, b.frontRun);
    dv.setUint8(off + 33, b.publicStripDm);
    dv.setUint8(off + 34, b.frontAccess);
    dv.setUint8(off + 35, b.frontConf);
    dv.setUint8(off + 36, b.inferredTyp);
    dv.setUint8(off + 37, b.inferredLu);
    dv.setUint8(off + 38, b.clusterStyle);
    const inferMeta =
      (b.typSource & 3) |
      ((b.luSource & 3) << 2) |
      ((b.resTierCode & 3) << 4) |
      (b.isCommercialStreet ? 64 : 0) |
      (b.isResidentialBlock ? 128 : 0);
    dv.setUint8(off + 39, inferMeta);
    // Reserve the bit for an observed pool attached to the parcel.
    const hasBackyardPool = b.hasBackyardPool;
    if (hasBackyardPool) nBackyardPoolVillas++;
    const clusterMeta =
      (b.fenceStyle & 3) |
      (b.groupKind === GROUP_KIND.TOWNHOUSE_CLUSTER ? 4 : 0) |
      (hasBackyardPool ? 8 : 0) |
      (b.isDeadEndStreet ? 16 : 0) |
      (b.isNamedKomplek ? 32 : 0);
    dv.setUint16(off + 40, b.partyWallMask & 0xffff, true);
    dv.setUint8(off + 42, clusterMeta);
    dv.setUint8(off + 43, b.clusterTemplate & 0xff);
    dv.setUint16(off + 44, b.placeNameIdx & 0xffff, true);
    dv.setUint8(off + 46, b.enrichedHeightDm & 0xff);
    const enrichFlags =
      (b.isBespokeOwned ? 1 : 0) |
      (b.isCuratedIdentity ? 2 : 0) |
      (b.hasOverturePlace ? 4 : 0) |
      (b.hasOvertureHeight ? 8 : 0) |
      (b.hasOvertureLu ? 16 : 0) |
      ((b.placeDensityTier & 7) << 5);
    dv.setUint8(off + 47, enrichFlags);
    if (b.isBespokeOwned) nBespokeOwned++;
    if (b.isCuratedIdentity) nCuratedId++;
    if (b.hasOverturePlace) nOvPlacesBound++;
    if (b.hasOvertureHeight) nOvHeightsBound++;
    if (b.hasOvertureLu) nOvLuBound++;
    if (b.placeNameIdx > 0) nPlaceNamesBound++;
  }

  // Write road name string table at roadTableOffset
  let cur = roadTableOffset;
  dv.setUint16(cur, encodedNames.length, true); cur += 2;
  for (let k = 0; k < encodedNames.length; k++) {
    const bytes = encodedNames[k];
    dv.setUint16(cur, bytes.byteLength, true); cur += 2;
    u8.set(bytes, cur); cur += bytes.byteLength;
  }

  if (collisions > 0) {
    throw new Error(`[compile-parcels] Unexpected 64-bit hash collision count: ${collisions}`);
  }

  const gz = zlib.gzipSync(Buffer.from(buf), { level: 9 });
  fs.writeFileSync(PARCELS_PATH, gz);

  // Evidence sidecar: one 4-byte row per JKP7 record, same order, so JKP7 consumers stay untouched.
  const evBuf = new ArrayBuffer(EVIDENCE_HEADER_BYTES + N * EVIDENCE_STRIDE);
  const evDv = new DataView(evBuf);
  evDv.setUint32(0, EVIDENCE_MAGIC, true);
  evDv.setUint16(4, EVIDENCE_VERSION, true);
  evDv.setUint16(6, EVIDENCE_STRIDE, true);
  evDv.setUint32(8, N, true);
  const tierCounts = { A: 0, B: 0, C: 0, D: 0 };
  const rdtrJoinCounts = [0, 0, 0];
  const resReasonCounts = {};
  for (let i = 0; i < N; i++) {
    const b = parsed[i];
    const trustedFront = b.frontAccess !== FRONT_ACCESS.NONE && (b.frontConf / 255) >= FRONT_CONFIDENCE_MIN_STREET;
    const tier = fidelityTier({
      bespoke: b.isBespokeOwned,
      named: !!b.placeNameRaw && b.placeConf >= NAMED_PLACE_MIN_CONF,
      context: trustedFront || b.rdtrIdx > 0,
    });
    tierCounts[FIDELITY_TIER_NAME[tier]]++;
    rdtrJoinCounts[b.rdtrJoin]++;
    if (b.resReason) resReasonCounts[b.resReason] = (resReasonCounts[b.resReason] || 0) + 1;
    packEvidence(evDv, EVIDENCE_HEADER_BYTES + i * EVIDENCE_STRIDE, {
      rdtrIdx: b.rdtrIdx, kb: b.rdtrKb, tier, join: b.rdtrJoin, reason: b.resReason,
    });
  }
  const evGz = zlib.gzipSync(Buffer.from(evBuf), { level: 9 });
  fs.writeFileSync(EVIDENCE_PATH, evGz);
  console.log(
    `[compile-parcels] ${path.basename(EVIDENCE_PATH)} (JKE1): tiers=${JSON.stringify(tierCounts)} ` +
    `rdtrJoin(none/centroid/interior)=${rdtrJoinCounts.join('/')} rdtrTier=${nRdtrTier} reasons=${JSON.stringify(resReasonCounts)} ` +
    `${(evGz.length / 1024).toFixed(1)} KB`
  );
  console.log(
    `[compile-parcels] ${path.basename(PARCELS_PATH)} (JKP7, 64-bit hash): ${N} bldgs, ${(gz.length / 1024).toFixed(1)} KB ` +
    `(strings=${roadNames.length - 1}, namedAddr=${nNamedStreet}, bespoke=${nBespokeOwned}, ovPlaces=${nOvPlacesBound}, ovHeights=${nOvHeightsBound}, ovLu=${nOvLuBound}, ` +
    `rukoStrips=${nRukoStrips}, civicCompounds=${nCivicCompounds}, kampungRows=${nKampungRows}, townhouseClusters=${nTownhouseClusters}/${nTownhouseUnits}, estateKompleks=${nEstateKompleks}/${nEstateUnits}, ` +
    `partyWalls=${nPartyWallBldgs}, openCluster=${nOpenClusterHouses}, fencedKomplek=${nFencedKomplekHouses}, eliteWalled=${nEliteWalledHouses}, pools=${nBackyardPoolVillas}, ` +
    `annexProp=${nAnnexPropagated}, poiBound=${nPoiBound}, ownsApron=${nOwnsApron}, junctions=${nJunctions}, ` +
    `resBlocks=${nResidentialBlock}, comStreets=${nCommercialStreet}, graphProp=${nGraphPropagated}, hashColl=${collisions}) in ${Math.round(performance.now() - t0)} ms`
  );
  return {
    count: N, stride, hashBits: 64, dupOsmParts: dupIds, collisions, bytesGz: gz.length,
    evidence: {
      stride: EVIDENCE_STRIDE, version: EVIDENCE_VERSION, bytesGz: evGz.length, tiers: tierCounts,
      rdtrJoin: { none: rdtrJoinCounts[0], centroid: rdtrJoinCounts[1], interior: rdtrJoinCounts[2] },
      rdtrResidentialTier: nRdtrTier, resReasons: resReasonCounts,
      rdtrSource: rdtrMeta ? { service: rdtrMeta.service, fetchedAt: rdtrMeta.fetchedAt, count: rdtrMeta.count, sha256: rdtrMeta.sha256 } : null,
    },
    roadNames: roadNames.length - 1, stringTableEntries: roadNames.length - 1, namedStreetBindings: nNamedStreet,
    bespokeOwned: nBespokeOwned, curatedIdentities: nCuratedId,
    overturePlacesBound: nOvPlacesBound, overtureHeightsBound: nOvHeightsBound,
    overtureLuBound: nOvLuBound, placeNamesBound: nPlaceNamesBound,
    rukoStrips: nRukoStrips, civicCompounds: nCivicCompounds, kampungRows: nKampungRows,
    townhouseClusters: nTownhouseClusters, townhouseUnits: nTownhouseUnits,
    estateKompleks: nEstateKompleks, estateUnits: nEstateUnits,
    partyWallBuildings: nPartyWallBldgs,
    openClusterHouses: nOpenClusterHouses,
    fencedKomplekHouses: nFencedKomplekHouses,
    eliteWalledHouses: nEliteWalledHouses,
    backyardPoolVillas: nBackyardPoolVillas,
    annexPropagated: nAnnexPropagated, poiBound: nPoiBound, ownsFullApron: nOwnsApron,
    junctions: nJunctions, frontRuns: nFrontRuns, pedOnlyFronts: nPedOnly, civicCounts,
    commercialStreets: nCommercialStreet, residentialBlocks: nResidentialBlock,
    graphPropagated: nGraphPropagated, inferredTypCounts, inferredLuCounts,
  };
}

/**
 * Bake 512x512 2x2 Tileable Jakarta Site Surface Trim Sheet (256x256 per tile; Albedo RGBA8 + PBR [bump, rough, metal, ao] RGBA8):
 *   Tile (0,0) = Interlocking Grey Conblock Paving (herringbone/running bond 20x10cm + sand joints + subtle moss/dust)
 *   Tile (1,0) = Brushed Concrete Apron + 1.5m Expansion Joints + Hairline Cracks + Oil/Grease Weathering
 *   Tile (0,1) = Weathered Commercial Parking Asphalt + Aggregate Patches + Subtle Tire Wear
 *   Tile (1,1) = Jakarta Precast Drain Slab (Got) + Cast-Iron Slotted Grate + Stamped Drop-Off Granite Cobble
 */
function compileSiteTrimSheet() {
  const t0 = performance.now();
  const W = 1024;
  const H = 512;
  const T = 256;
  const alb = new Uint8Array(W * H * 4);
  const pbr = new Uint8Array(W * H * 4);

  const ph = (ix, iy, p) => {
    const x = ((ix % p) + p) % p;
    const y = ((iy % p) + p) % p;
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const pvn = (u, v, p) => {
    const fx = u * p, fy = v * p;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy;
    const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const a = ph(ix, iy, p), b = ph(ix + 1, iy, p);
    const c = ph(ix, iy + 1, p), d = ph(ix + 1, iy + 1, p);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (u, v, p0) =>
    pvn(u, v, p0) * 0.52 + pvn(u, v, p0 * 2) * 0.28 + pvn(u, v, p0 * 4) * 0.13 + pvn(u, v, p0 * 8) * 0.07;

  const setPx = (x, y, r, g, b, a, bump, rough, metal, ao) => {
    const o = (y * W + x) * 4;
    alb[o] = Math.max(0, Math.min(255, Math.round(r * 255)));
    alb[o + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    alb[o + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    alb[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    pbr[o] = Math.max(0, Math.min(255, Math.round(bump * 255)));
    pbr[o + 1] = Math.max(0, Math.min(255, Math.round(rough * 255)));
    pbr[o + 2] = Math.max(0, Math.min(255, Math.round(metal * 255)));
    pbr[o + 3] = Math.max(0, Math.min(255, Math.round(ao * 255)));
  };

  for (let ty = 0; ty < T; ty++) {
    const v = ty / T;
    for (let tx = 0; tx < T; tx++) {
      const u = tx / T;
      const grit = pvn(u, v, 64) * 0.6 + pvn(u, v, 128) * 0.4;
      const macro = fbm(u, v, 4);

      // TILE (0, 0) [idx 0]: Jakarta Interlocking Conblock Paving
      {
        const rows = 32, cols = 16;
        const ry = Math.floor(v * rows);
        const shift = (ry & 1) * 0.5;
        const fu = (u * cols + shift) % 1;
        const fv = (v * rows) % 1;
        const cx = Math.floor(u * cols + shift) % cols;
        const edgeU = Math.min(fu, 1 - fu) * (1 / cols) * 4.0;
        const edgeV = Math.min(fv, 1 - fv) * (1 / rows) * 4.0;
        const joint = Math.min(edgeU, edgeV);
        const isJoint = joint < 0.011 ? 1 - joint / 0.011 : 0;
        const bevel = Math.min(1, joint / 0.022);
        const bVar = ph(cx, ry, 32);
        const warm = bVar < 0.06 ? 1 : 0;
        const dirt = Math.max(0, (macro - 0.45) * 1.4);
        const moss = Math.max(0, (fbm(u + 0.3, v + 0.7, 6) - 0.62) * 2.2) * isJoint;
        let r = (warm ? 0.54 : 0.51) + (bVar - 0.5) * 0.08 + (grit - 0.5) * 0.06 - dirt * 0.08;
        let g = (warm ? 0.51 : 0.52) + (bVar - 0.5) * 0.08 + (grit - 0.5) * 0.06 - dirt * 0.08;
        let b = (warm ? 0.49 : 0.54) + (bVar - 0.5) * 0.07 + (grit - 0.5) * 0.05 - dirt * 0.07;
        r = r * (1 - isJoint * 0.48) + 0.24 * isJoint * 0.48 - moss * 0.12;
        g = g * (1 - isJoint * 0.48) + 0.25 * isJoint * 0.48 + moss * 0.05;
        b = b * (1 - isJoint * 0.48) + 0.23 * isJoint * 0.48 - moss * 0.12;
        const bump = Math.max(0, (0.68 + 0.22 * bevel + (grit - 0.5) * 0.18) * (1 - isJoint * 0.78));
        const rough = Math.min(0.96, 0.78 + isJoint * 0.16 + (grit - 0.5) * 0.12);
        const ao = Math.max(0.45, (0.90 + 0.10 * bevel) * (1 - isJoint * 0.44));
        setPx(tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      // TILE (1, 0) [idx 1]: Brushed Concrete Apron + Expansion Joints + Cracks + Oil Stains
      {
        const expU = Math.min(Math.abs(((u * 2) % 1) - 0.5), 0.5);
        const expV = Math.min(Math.abs(((v * 2) % 1) - 0.5), 0.5);
        const seam = (expU > 0.488 || expV > 0.488) ? 1 : 0;
        const crackN = Math.abs(fbm(u * 2.1 + 0.17, v * 2.1 + 0.41, 6) - 0.5);
        const crack = crackN < 0.011 ? (1 - crackN / 0.011) * Math.max(0, macro - 0.38) * 1.6 : 0;
        const brush = pvn(u, v * 8, 48) * 0.5 + grit * 0.5;
        const oil = Math.max(0, (fbm(u + 0.6, v + 0.2, 4) - 0.66) * 2.8);
        let r = 0.58 + (macro - 0.5) * 0.10 + (brush - 0.5) * 0.06;
        let g = 0.59 + (macro - 0.5) * 0.10 + (brush - 0.5) * 0.06;
        let b = 0.60 + (macro - 0.5) * 0.09 + (brush - 0.5) * 0.05;
        const darkM = Math.min(0.75, seam * 0.42 + crack * 0.38 + oil * 0.38);
        r *= 1 - darkM; g *= 1 - darkM * 1.02; b *= 1 - darkM * 1.04;
        const bump = Math.max(0, 0.62 + (brush - 0.5) * 0.20 - seam * 0.46 - crack * 0.35);
        const rough = Math.max(0.32, Math.min(0.95, 0.80 + (brush - 0.5) * 0.12 - oil * 0.32 + seam * 0.12));
        const ao = Math.max(0.45, 0.92 - seam * 0.36 - crack * 0.28 - oil * 0.12);
        setPx(T + tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      // TILE (2, 0) [idx 2]: Weathered Commercial Parking Asphalt + Aggregate Patches + Tire Wear
      {
        const patch = fbm(u + 0.25, v + 0.55, 3);
        const isPatch = patch > 0.63 ? Math.min(1, (patch - 0.63) * 8.0) : 0;
        const agg = pvn(u, v, 96) * 0.65 + pvn(u, v, 192) * 0.35;
        const wear = Math.exp(-Math.pow((u - 0.28) * 6, 2)) + Math.exp(-Math.pow((u - 0.72) * 6, 2));
        let base = 0.23 + (macro - 0.5) * 0.06 + (agg - 0.5) * 0.08 - isPatch * 0.06 - wear * 0.03;
        const r = base * 0.99, g = base * 1.01, b = base * 1.06;
        const bump = Math.max(0, 0.52 + (agg - 0.5) * 0.34 - isPatch * 0.08);
        const rough = Math.max(0.42, Math.min(0.94, 0.78 - isPatch * 0.12 - wear * 0.14 + (agg - 0.5) * 0.12));
        const ao = Math.max(0.55, 0.88 - (0.5 - agg) * 0.16);
        setPx(T * 2 + tx, ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      // TILE (3, 0) [idx 3]: Stamped Granite Drop-Off Cobble + Cast-Iron Slotted Grate Strip (v > 0.76)
      {
        if (v > 0.76) {
          const lv = (v - 0.76) / 0.24;
          const border = lv < 0.12 || lv > 0.88 ? 1 : 0;
          const slotU = (u * 24) % 1;
          const isBar = border || slotU < 0.36 || (lv > 0.44 && lv < 0.56);
          const rust = Math.max(0, (fbm(u, v, 10) - 0.52) * 1.8);
          const r = isBar ? (0.28 + rust * 0.18 + (grit - 0.5) * 0.05) : 0.05;
          const g = isBar ? (0.29 + rust * 0.07 + (grit - 0.5) * 0.05) : 0.05;
          const b = isBar ? (0.31 - rust * 0.04 + (grit - 0.5) * 0.05) : 0.06;
          setPx(T * 3 + tx, ty, r, g, b, 1, isBar ? 0.78 : 0.08, isBar ? 0.44 + rust * 0.28 : 0.92, isBar ? 0.62 - rust * 0.25 : 0.0, isBar ? 0.88 : 0.25);
        } else {
          const rows = 20, cols = 20;
          const ry = Math.floor((v / 0.76) * rows);
          const shift = (ry & 1) * 0.5;
          const fu = (u * cols + shift) % 1;
          const fv = ((v / 0.76) * rows) % 1;
          const cx = Math.floor(u * cols + shift) % cols;
          const j = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv));
          const isJ = j < 0.07 ? 1 - j / 0.07 : 0;
          const cv = ph(cx, ry, 24);
          let val = 0.36 + (cv - 0.5) * 0.10 + (grit - 0.5) * 0.05;
          val *= 1 - isJ * 0.46;
          const r = val * 0.97, g = val * 1.00, b = val * 1.04;
          const bump = Math.max(0, 0.72 * (1 - isJ * 0.70) + (grit - 0.5) * 0.14);
          const rough = Math.min(0.92, 0.58 + isJ * 0.28 + (grit - 0.5) * 0.10);
          const ao = Math.max(0.45, 0.92 - isJ * 0.42);
          setPx(T * 3 + tx, ty, r, g, b, 1, bump, rough, 0.04, ao);
        }
      }

      // TILE (0, 1) [idx 4]: Lush Tropical Lawn Turf (multi-tone blades, organic clumping, matte)
      {
        const clump = fbm(u + 0.13, v + 0.41, 6);
        const blades = pvn(u, v, 72) * 0.55 + pvn(u * 1.7, v * 1.7, 128) * 0.45;
        const drySpot = Math.max(0, (macro - 0.72) * 1.6);
        const r = 0.20 + clump * 0.13 + (blades - 0.5) * 0.08 + drySpot * 0.10;
        const g = 0.40 + clump * 0.17 + (blades - 0.5) * 0.11 + drySpot * 0.03;
        const b = 0.16 + clump * 0.07 + (blades - 0.5) * 0.05;
        const bump = Math.max(0.15, Math.min(0.98, 0.45 + blades * 0.48));
        const rough = Math.max(0.84, Math.min(0.96, 0.88 + (1 - blades) * 0.06));
        const ao = Math.max(0.55, 0.76 + blades * 0.24);
        setPx(tx, T + ty, r, g, b, 1, bump, rough, 0.0, ao);
      }

      // TILE (1, 1) [idx 5]: Rich Tropical Garden Soil & Bark Mulch
      {
        const humus = fbm(u + 0.71, v + 0.19, 8);
        const chip = pvn(u * 2.2, v * 0.9, 44);
        const speck = pvn(u, v, 112);
        const dark = Math.max(0, 0.5 - humus) * 0.35;
        const r = 0.33 + (humus - 0.5) * 0.11 + (chip - 0.5) * 0.09 - dark * 0.12;
        const g = 0.27 + (humus - 0.5) * 0.09 + (chip - 0.5) * 0.07 - dark * 0.10;
        const b = 0.19 + (humus - 0.5) * 0.07 + (chip - 0.5) * 0.05 - dark * 0.08;
        const bump = Math.max(0.10, Math.min(0.96, 0.38 + chip * 0.42 + (speck - 0.5) * 0.24));
        const rough = Math.max(0.86, Math.min(0.97, 0.90 + (1 - speck) * 0.06));
        const ao = Math.max(0.45, 0.70 + humus * 0.28);
        setPx(T + tx, T + ty, r, g, b, 1, bump, rough, 0.0, ao);
      }

      // TILE (2, 1) [idx 6]: Crushed Drainage Gravel (Batu Koral)
      {
        const gx = u * 24, gy = v * 24;
        const ix = Math.floor(gx), iy = Math.floor(gy);
        let dMin = 9, stoneH = 0.5;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = ix + dx, cy = iy + dy;
            const jx = cx + 0.2 + 0.6 * ph(cx, cy, 24);
            const jy = cy + 0.2 + 0.6 * ph(cy + 7, cx + 13, 24);
            const d = Math.hypot(gx - jx, gy - jy);
            if (d < dMin) { dMin = d; stoneH = ph(cx + 3, cy + 19, 24); }
          }
        }
        const facet = Math.max(0, 1 - dMin * 1.35);
        const shade = 0.41 + (stoneH - 0.5) * 0.18 + (grit - 0.5) * 0.06;
        const r = shade * (0.96 + 0.04 * stoneH) * (0.72 + 0.28 * facet);
        const g = shade * 0.98 * (0.72 + 0.28 * facet);
        const b = shade * (1.01 - 0.02 * stoneH) * (0.72 + 0.28 * facet);
        const bump = Math.max(0.12, 0.22 + facet * 0.72);
        const rough = Math.max(0.80, Math.min(0.94, 0.84 + (1 - facet) * 0.08));
        const ao = Math.max(0.42, 0.58 + facet * 0.40);
        setPx(T * 2 + tx, T + ty, r, g, b, 1, bump, rough, 0.02, ao);
      }

      // TILE (3, 1) [idx 7]: Perforated Grass-Block / Stepping Paver (Grassblock)
      {
        const cells = 8;
        const fu = (u * cells) % 1, fv = (v * cells) % 1;
        const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
        const holeU = Math.abs(fu - 0.5), holeV = Math.abs(fv - 0.5);
        const inGrass = holeU < 0.26 && holeV < 0.26;
        if (inGrass) {
          const blades = pvn(u, v, 84);
          const r = 0.25 + (blades - 0.5) * 0.09;
          const g = 0.45 + (blades - 0.5) * 0.12;
          const b = 0.18 + (blades - 0.5) * 0.05;
          setPx(T * 3 + tx, T + ty, r, g, b, 1, 0.35 + blades * 0.25, 0.90, 0.0, 0.72);
        } else {
          const seam = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) < 0.045 ? 1 : 0;
          const tone = 0.58 + (ph(cx, cy, 8) - 0.5) * 0.08 + (grit - 0.5) * 0.06;
          const cVal = tone * (1 - seam * 0.35);
          setPx(T * 3 + tx, T + ty, cVal * 1.01, cVal, cVal * 0.96, 1, seam ? 0.35 : 0.78, seam ? 0.92 : 0.80, 0.02, seam ? 0.55 : 0.92);
        }
      }
    }
  }

  const combined = new Uint8Array(alb.length + pbr.length);
  combined.set(alb, 0);
  combined.set(pbr, alb.length);
  const gz = zlib.gzipSync(combined, { level: 9 });
  fs.writeFileSync(TRIM_PATH, gz);
  console.log(`[compile-parcels] site-trim.bin.gz (${W}x${H} 8-tile alb+pbr): ${(gz.length / 1024).toFixed(1)} KB in ${Math.round(performance.now() - t0)} ms`);
  return { w: W, h: H, cols: 4, rows: 2, size: H, tiles: 8, bytesGz: gz.length };
}

const input = JSON.parse(zlib.gunzipSync(jakpusGz));
const gf = hasGapfillFile ? JSON.parse(zlib.gunzipSync(fs.readFileSync(GAPFILL_PATH))) : { buildings: [] };
if (!Array.isArray(gf.buildings)) throw new Error('Invalid gapfill sidecar');
const rejected = [];
const RAW = fuseRecords(input, gf, (r, reason, evidence) => rejected.push({ id: r?.id, k: r?.k, reason, evidence }));
const sourceCount = input.filter(r => r.k === 'b').length + gf.buildings.length;
const accepted = RAW.filter(r => r.k === 'b').length;
if (accepted + rejected.filter(r => r.k === 'b').length !== sourceCount) throw new Error('Unaccounted buildings');
const ACCOUNTED_KINDS = ['b', 'p', 'r', 'l', 'w', 'a'];
const entityAccounting = {};
for (const k of ACCOUNTED_KINDS) {
  const sourceRows = input.filter(r => r.k === k).concat(k === 'b' ? gf.buildings : []);
  const sourceIds = new Set(sourceRows.map(r => r.id));
  const outRows = RAW.filter(r => r.k === k);
  const generatedRows = outRows.filter(r => !sourceIds.has(r.id));
  const retained = outRows.length - generatedRows.length;
  const rej = rejected.filter(r => r.k === k).length;
  entityAccounting[k] = {
    source: sourceRows.length, accepted: outRows.length, retained, generated: generatedRows.length,
    generatedIds: generatedRows.map(r => r.id), rejected: rej,
  };
  if (retained + rej !== sourceRows.length) throw new Error(`Unaccounted ${k}: source=${sourceRows.length} retained=${retained} rejected=${rej} generated=${generatedRows.length}`);
}
const writePack = (file, data) => fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(data)));
writePack(COVERAGE_PATH, { sourceCount, accepted, rejected, entityAccounting });
console.log('[fusion]', { sourceCount, accepted, dropped: RAW[0].gapfill?.dropped });
const parcelMeta = compileParcels(RAW);
// Keep a single footprint for all world consumers. The source snapshot
// remains immutable; only the derived world uses fractional grid units.
for (const r of RAW) if (r.siteClip) {
  r.r = r.siteClip.map(ring => ring.flatMap(([x,z]) => [x/RAW[0].q,z/RAW[0].q]));
  r.siteClip = true;
}
writePack(WORLD_PATH, RAW);
if (parcelMeta.count !== accepted) throw new Error('Parcel count diverged from world');
const trimMeta = compileSiteTrimSheet();

fs.writeFileSync(META_PATH, JSON.stringify({
  version: VERSION,
  sha256,
  outputs: Object.fromEntries([PARCELS_PATH, EVIDENCE_PATH, TRIM_PATH, WORLD_PATH, COVERAGE_PATH, AUDIT_PATH].map(f => [f, digestData(f)])),
  ts: RAW[0]?.ts || null,
  parcels: parcelMeta,
  siteTrim: trimMeta,
}, null, 2));
console.log(`[compile-parcels] Done in ${Math.round(performance.now() - tStart)} ms.`);
