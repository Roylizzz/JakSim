import * as THREE from 'three';
import { intersection } from 'martinez-polygon-clipping';
import { applyMonasParkPlan } from '../world/landmarks/monas-park-plan.js';
import { fetchCachedArrayBuffer } from '../core/asset-cache.js';

async function fetchOsmOffThread(url, skipWorkerClone = false, onMetric = null) {
  if (!skipWorkerClone && typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('../workers/osm.worker.js', import.meta.url), { type: 'module' });
      return await new Promise((resolve, reject) => {
        worker.onmessage = (ev) => {
          worker.terminate();
          if (ev.data?.ok) {
            if (onMetric && ev.data.metrics) {
              try { onMetric(url, ev.data.metrics); } catch (_) {}
            }
            resolve(ev.data.data);
          } else {
            reject(new Error(ev.data?.error || 'osm-worker failed'));
          }
        };
        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.onmessageerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.postMessage({ url });
      });
    } catch (_) {
      // Fall back cleanly to main-thread fetch + DecompressionStream
    }
  }
  const fetched = await fetchCachedArrayBuffer(url);
  const tDec0 = performance.now();
  let buf = fetched.buf;
  const u8 = new Uint8Array(buf);
  const isGz = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  let parsed;
  if (!isGz) {
    parsed = JSON.parse(new TextDecoder().decode(u8));
    buf = null;
  } else {
    const text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    buf = null;
    parsed = JSON.parse(text);
  }
  if (onMetric) {
    try {
      onMetric(url, {
        cacheHit: fetched.cacheHit,
        bytes: fetched.bytes,
        fetchMs: fetched.fetchMs,
        decompMs: Math.round(performance.now() - tDec0),
      });
    } catch (_) {}
  }
  return parsed;
}

function ptSegDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  if (l2 < 1e-9) return Math.hypot(px - ax, pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function ptInRingSimple(px, pz, ring, Qd) {
  let inside = false;
  const n = ring.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[i * 2] * Qd, zi = ring[i * 2 + 1] * Qd;
    const xj = ring[j * 2] * Qd, zj = ring[j * 2 + 1] * Qd;
    if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi || 1e-9) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}


function segsIntersect2D(ax, az, bx, bz, cx, cz, dx, dz) {
  const cross = (ox, oz, px, pz, qx, qz) => (px - ox) * (qz - oz) - (pz - oz) * (qx - ox);
  const d1 = cross(cx, cz, dx, dz, ax, az), d2 = cross(cx, cz, dx, dz, bx, bz);
  const d3 = cross(ax, az, bx, bz, cx, cz), d4 = cross(ax, az, bx, bz, dx, dz);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function polylineDistance(a, b) {
  let best = Infinity;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      const a0 = a[i], a1 = a[(i + 1) % a.length], b0 = b[j], b1 = b[(j + 1) % b.length];
      if (segsIntersect2D(a0[0], a0[1], a1[0], a1[1], b0[0], b0[1], b1[0], b1[1])) return 0;
    }
  }
  for (const p of a) {
    for (let j = 0; j < b.length; j++) {
      const q0 = b[j], q1 = b[(j + 1) % b.length];
      best = Math.min(best, ptSegDist(p[0], p[1], q0[0], q0[1], q1[0], q1[1]));
    }
  }
  for (const p of b) {
    for (let i = 0; i < a.length; i++) {
      const q0 = a[i], q1 = a[(i + 1) % a.length];
      best = Math.min(best, ptSegDist(p[0], p[1], q0[0], q0[1], q1[0], q1[1]));
    }
  }
  return best;
}

function ptInRingSetSimple(px, pz, rings, Qd) {
  if (!rings?.[0] || !ptInRingSimple(px, pz, rings[0], Qd)) return false;
  for (let i = 1; i < rings.length; i++) {
    if (rings[i]?.length >= 6 && ptInRingSimple(px, pz, rings[i], Qd)) return false;
  }
  return true;
}

/**
 * Filter ML-extracted Overture gap-fill buildings against real OSM rails, roads, open rivers,
 * existing OSM buildings, and razor-thin wall/platform sliver artifacts (e.g. ov_5ab667eafb).
 */
function polygon(rings) {
  return rings.map(flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]));
}

function surface(rings) {
  return rings.reduce((sum, ring, i) => sum + (i ? -1 : 1) * Math.abs(THREE.ShapeUtils.area(
    ring.map(([x, y]) => ({ x, y }))
  )), 0);
}

export function footprintMatch(a, b) {
  if ((a.mh ?? 0) >= (b.h ?? Infinity) || (b.mh ?? 0) >= (a.h ?? Infinity)) return null;
  const left = polygon(a.r), right = polygon(b.r);
  const shared = intersection([left], [right]).reduce((sum, poly) => sum + surface(poly), 0);
  if (!(shared > 0)) return null;
  const A = surface(left), B = surface(right);
  return { coverage: shared / A, containment: shared / Math.min(A, B), iou: shared / (A + B - shared) };
}

/* DPR public landscape: Overture's low-confidence, estimated-height roof detections
   on Taman Energi's solar galleries, the apron and the wooded verge. Match each
   detection AND its surveyed-in-game centre, never black out a park or a street.
   See docs/research/dpr-gelora-senayan-gate1.md for evidence and limits. */
const DPR_LANDSCAPE_OVERRIDES = new Map([
  ['ov_4a9072daaf', [-2826,   2680,    'w121243536']],
  ['ov_14810709df', [-2838.5, 2669.75, 'w121243536']],
  ['ov_e52dd8f74b', [-2702.25,2729,    'dpr_perimeter_fence_gate']],
  ['ov_336ba10ffb', [-2667,   2910.25, 'w367725570']],
  ['ov_3a730938e9', [-2673.75,2936.25, 'w367725570']],
  ['ov_7ea1b9c0a9', [-2680.625,2967.25,'w367725570']],
]);

export function filterOvertureGapfill(buildings, REC, Qd, reject = () => {}, meta = {}) {
  const CELL = 48;
  const addSeg = (grid, ax, az, bx, bz, pad, rec) => {
    const x0 = Math.floor((Math.min(ax, bx) - pad) / CELL), x1 = Math.floor((Math.max(ax, bx) + pad) / CELL);
    const z0 = Math.floor((Math.min(az, bz) - pad) / CELL), z1 = Math.floor((Math.max(az, bz) + pad) / CELL);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const k = gx + ',' + gz;
      let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); }
      arr.push(rec);
    }
  };
  const railGrid = new Map(), roadGrid = new Map(), waterGrid = new Map(), osmBGrid = new Map();
  const tunnelWaterIds = new Set(meta.waterwayTunnelIds || []);
  const canonicalPrefiltered = meta.prefiltered === 'canonical-quantized-v2';
  for (const rl of (REC.l || [])) {
    if (!rl.p || rl.p.length < 4 || (rl.y || 0) > 3.5) continue;
    for (let i = 0; i < rl.p.length - 2; i += 2) {
      const ax = rl.p[i] * Qd, az = rl.p[i + 1] * Qd, bx = rl.p[i + 2] * Qd, bz = rl.p[i + 3] * Qd;
      addSeg(railGrid, ax, az, bx, bz, 6.0, [ax, az, bx, bz, rl.id]);
    }
  }
  const CARRIAGEWAY_RE = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|busway)/;
  for (const rd of (REC.r || [])) {
    if (!rd.p || rd.p.length < 4 || rd.y || !CARRIAGEWAY_RE.test(rd.c || '')) continue;
    const hw = Math.max(2.0, (rd.w || 5) * 0.5);
    for (let i = 0; i < rd.p.length - 2; i += 2) {
      const ax = rd.p[i] * Qd, az = rd.p[i + 1] * Qd, bx = rd.p[i + 2] * Qd, bz = rd.p[i + 3] * Qd;
      addSeg(roadGrid, ax, az, bx, bz, hw + 5, [ax, az, bx, bz, hw, /^(motorway|trunk|primary|busway)/.test(rd.c), rd.id]);
    }
  }
  for (const w of (REC.w || [])) {
    if (!w.p || w.p.length < 4 || (w.w || 0) < 4.5 || tunnelWaterIds.has(w.id)) continue;
    const hw = w.w * 0.5 + 1.5;
    for (let i = 0; i < w.p.length - 2; i += 2) {
      const ax = w.p[i] * Qd, az = w.p[i + 1] * Qd, bx = w.p[i + 2] * Qd, bz = w.p[i + 3] * Qd;
      addSeg(waterGrid, ax, az, bx, bz, hw + 1.0, [ax, az, bx, bz, hw, w.id]);
    }
  }
  for (const b of [...(REC.b || []), ...(REC.p || [])]) {
    const rg = b.r?.[0];
    if (!rg || rg.length < 6) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < rg.length; i += 2) {
      const x = rg[i] * Qd, z = rg[i + 1] * Qd;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const rec = [x0, z0, x1, z1, b];
    const gx0 = Math.floor(x0 / CELL), gx1 = Math.floor(x1 / CELL);
    const gz0 = Math.floor(z0 / CELL), gz1 = Math.floor(z1 / CELL);
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const k = gx + ',' + gz;
      let arr = osmBGrid.get(k); if (!arr) { arr = []; osmBGrid.set(k, arr); }
      arr.push(rec);
    }
  }
  const outerPtsCache = new Map();
  const outerPts = row => {
    let pts = outerPtsCache.get(row);
    if (!pts) {
      pts = [];
      const flat = row.r?.[0] || [];
      for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i] * Qd, flat[i + 1] * Qd]);
      outerPtsCache.set(row, pts);
    }
    return pts;
  };
  const waterPolys = [];
  for (const a of (REC.a || [])) {
    if (a.t !== 'wa' || !a.r?.[0] || a.r[0].length < 6) continue;
    const rg = a.r[0];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < rg.length; i += 2) {
      const x = rg[i] * Qd, z = rg[i + 1] * Qd;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    waterPolys.push([x0, z0, x1, z1, a.r]);
  }

  const kept = [];
  const dropped = { sliver: 0, rail: 0, road: 0, water: 0, osmOverlap: 0, bespokeCompound: 0 };
  const BESPOKE_COMPOUND_EXCL = [
    [-4301, -4297, -1602, -1598], // UNTAR S. Parman gate post (generic house ov_1f943fc5b9)
    [-4310, -4306, -1662, -1659], // Trisakti S. Parman gate post (generic house ov_773325dea3)
    [-893, -883, -1214, -1204], // Museum Taman Prasasti south annex (rebuilt in prasasti-district.js)
    [-884, -876, -1271, -1262], // Museum Taman Prasasti hearse pavilion (generic house ov_b9610a8be7)
    [-1620, -1550, 1878, 1934], // PAM Jaya Pejompongan East clarifiers & settling basin
    [-2642, -2464, 1888, 1982], // PAM Jaya Pejompongan IPA I basins & clarifiers
    [-406,  -364,  -314, -293], // BSI Tower North arrival forecourt & porte-cochere drop-off (eliminates bogus kampung house ov_aea3703cf4)
    [-4275, -3930, -1040, -590], // Central Park / Podomoro City / Neo Soho / Tribeca Park superblock (eliminates bogus random houses ov_1385685801, ov_15dd25434b, ov_e6ccaf1e8f, etc.)
    [-640,  -245, -1775, -1385], // Kompleks Istana Kepresidenan RI & Kemensetneg / Setkab superblock (eliminates 22 phantom Overture houses ov_149f10e7ee, ov_3ecd1266f2, etc.)
    [ 310,   338, -1935, -1845], // Stasiun Juanda: ov_257f9a7bc9 is a solid 10.2 m block that buries the tracks and platforms (built in juanda-station.js)
    [-565,  -534,  -982,  -906], // Kemenkomdigi forecourt: ov_276fd1e17e is rebuilt as the bespoke security pavilion (komdigi-site-plan.js)
    [-1902, -1737,  -171,    72], // Stasiun Tanah Abang: tracks, hall, plaza and parking (10 phantom sheds, e.g. ov_364037a1b1, ov_9b61be7399, that rendered as houses)
    [-560,  -552, -1153, -1146], // RRI forecourt: ov_ef90e9043c is a phantom house on the parking row (absent on satellite)
    [-630,  -618,  -955,  -943], // Kemenkomdigi inner courtyard: ov_d3b72e2c3b is a generic gap-fill house standing on the paved court between the two ministry blocks
    [-646,  -634,  -927,  -915], // Kemenkomdigi south court: ov_dc786c752b is a phantom gap-fill house (satellite shows only the edge of the Inspektorat PV roof and a driveway)
    [-714,  -706,  -961,  -953], // Kemenkomdigi rear bus lot: ov_e52fbc7ee0 is an ML house standing on the open bus parking (satellite Airbus/Maxar 2026)
    [-1313, -1298, -1152, -1117], // Mako Paspampres north strip: ov_e180411a1e is a phantom 13x33 m block on the fenced fleet parking lane west of the twin halls (Street View Apr 2025, 22 Jl. Kesehatan: shade canopies, parked cars, mature trees, no building)
  ];
  for (let i = 0; i < buildings.length; i++) {
    const gb = buildings[i];
    const rg = gb?.r?.[0];
    if (!gb || !gb.id || !rg || rg.length < 6) { reject(gb, 'invalid'); continue; }
    let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity;
    const n = rg.length >> 1;
    let cx = 0, cz = 0, area = 0, perim = 0;
    for (let j = 0; j < n; j++) {
      const px = rg[j * 2] * Qd, pz = rg[j * 2 + 1] * Qd;
      const nx = rg[((j + 1) % n) * 2] * Qd, nz = rg[((j + 1) % n) * 2 + 1] * Qd;
      cx += px; cz += pz;
      xmin = Math.min(xmin, px); xmax = Math.max(xmax, px);
      zmin = Math.min(zmin, pz); zmax = Math.max(zmax, pz);
      area += px * nz - nx * pz;
      perim += Math.hypot(nx - px, nz - pz);
    }
    cx /= n; cz /= n; area = Math.abs(area) * 0.5;
    const rejectCandidate = (reason, evidence = {}) => reject(gb, reason, {
      cx, cz, area, bbox: [xmin, zmin, xmax, zmax], ring: rg.slice(), ...evidence,
    });
    const dpr = DPR_LANDSCAPE_OVERRIDES.get(gb.id);
    if (dpr && gb.ovSrc === 'gob' && gb.cf === 'low' && !gb.prov?.osmSourceId &&
        gb.heightSource === 'missing_procedural_estimate' &&
        Math.abs(cx - dpr[0]) <= 1 && Math.abs(cz - dpr[1]) <= 1) {
      dropped.bespokeCompound++;
      rejectCandidate('bespokeCompound', {
        zone: [dpr[0] - 1, dpr[0] + 1, dpr[1] - 1, dpr[1] + 1],
        landmark: dpr[2],
      });
      continue;
    }
    let compound = null;
    for (let c = 0; c < BESPOKE_COMPOUND_EXCL.length; c++) {
      const e = BESPOKE_COMPOUND_EXCL[c];
      if (cx >= e[0] && cx <= e[1] && cz >= e[2] && cz <= e[3]) { compound = e; break; }
    }
    if (compound) { dropped.bespokeCompound++; rejectCandidate('bespokeCompound', { zone: compound }); continue; }
    const effW = perim > 0 ? (2 * area) / perim : 0;
    const effL = Math.max(0, perim * 0.5 - effW);
    const narrowStrip = (effW < 2.5 && effL / Math.max(0.2, effW) > 4.5) || (effW < 1.9 && perim > 28);
    if (narrowStrip) {
      const candPts = [];
      for (let j = 0; j < n; j++) candPts.push([rg[j * 2] * Qd, rg[j * 2 + 1] * Qd]);
      let nearestBuildingDistance = Infinity, nearestBuildingId = null;
      for (let x = Math.floor((xmin - 3) / CELL); x <= Math.floor((xmax + 3) / CELL); x++) {
        for (let z = Math.floor((zmin - 3) / CELL); z <= Math.floor((zmax + 3) / CELL); z++) {
          for (const ob of osmBGrid.get(x + ',' + z) || []) {
            if (xmin - 3 >= ob[2] || xmax + 3 <= ob[0] || zmin - 3 >= ob[3] || zmax + 3 <= ob[1]) continue;
            const d = polylineDistance(candPts, outerPts(ob[4]));
            if (d < nearestBuildingDistance) { nearestBuildingDistance = d; nearestBuildingId = ob[4].id; }
          }
        }
      }
      const edgeFragment = effW < 2.5 && nearestBuildingDistance < 3.0;
      const physicallyImplausible = effW < 1.9;
      if (narrowStrip) {
        dropped.sliver++;
        rejectCandidate('sliver', {
          perimeter: perim, effectiveWidth: effW, effectiveLength: effL, sourceConfidence: gb.srcConf ?? null,
          nearestBuildingDistance, nearestBuildingId, isolated: !edgeFragment,
          sliverClass: physicallyImplausible ? 'subphysical_width' : 'narrow_strip_detection_artifact',
        });
        continue;
      }
    }

    const ck = Math.floor(cx / CELL) + ',' + Math.floor(cz / CELL);
    // 1. Ground rail clearance (centroid < 4.8m or any vertex < 3.4m)
    let bad = false, badEvidence = null;
    const rArr = railGrid.get(ck);
    if (rArr) {
      for (let k = 0; k < rArr.length && !bad; k++) {
        const s = rArr[k];
        const cd = ptSegDist(cx, cz, s[0], s[1], s[2], s[3]);
        if (cd < 4.8) { bad = true; badEvidence = { owner: s[4], centroidDistance: cd, threshold: 4.8 }; break; }
        for (let j = 0; j < n; j++) {
          const vd = ptSegDist(rg[j * 2] * Qd, rg[j * 2 + 1] * Qd, s[0], s[1], s[2], s[3]);
          if (vd < 3.4) { bad = true; badEvidence = { owner: s[4], vertexDistance: vd, threshold: 3.4, vertex: j }; break; }
        }
      }
    }
    if (!canonicalPrefiltered && bad) { dropped.rail++; rejectCandidate('rail', badEvidence); continue; }
    bad = false; badEvidence = null;

    // 2. Ground road carriageway overlap
    const rdArr = roadGrid.get(ck);
    if (rdArr) {
      for (let k = 0; k < rdArr.length && !bad; k++) {
        const s = rdArr[k];
        const cd = ptSegDist(cx, cz, s[0], s[1], s[2], s[3]);
        if (cd < s[4] + 0.5) { bad = true; badEvidence = { owner: s[6], centroidDistance: cd, halfWidth: s[4], threshold: s[4] + 0.5 }; break; }
        /* A wall on the carriageway, or a kiosk-sized blob on an arterial verge, is a detection error (halte roof, JPO, gantry), not a house */
        const verge = s[5] && area < 70 ? s[4] + 4.5 : s[4] - (s[5] ? 0.3 : 1.3);
        for (let j = 0; j < n; j++) {
          const vd = ptSegDist(rg[j * 2] * Qd, rg[j * 2 + 1] * Qd, s[0], s[1], s[2], s[3]);
          if (vd < verge) { bad = true; badEvidence = { owner: s[6], vertexDistance: vd, halfWidth: s[4], verge, vertex: j, major: !!s[5] }; break; }
        }
      }
    }
    if (!canonicalPrefiltered && bad) { dropped.road++; rejectCandidate('road', badEvidence); continue; }
    bad = false; badEvidence = null;

    // 3. Open river/canal or water polygon overlap
    const wArr = waterGrid.get(ck);
    if (wArr) {
      for (let k = 0; k < wArr.length && !bad; k++) {
        const s = wArr[k];
        const cd = ptSegDist(cx, cz, s[0], s[1], s[2], s[3]);
        if (cd < s[4]) { bad = true; badEvidence = { owner: s[5], centroidDistance: cd, clearance: s[4] }; break; }
      }
    }
    if (!bad) {
      for (let k = 0; k < waterPolys.length; k++) {
        const wp = waterPolys[k];
        if (cx >= wp[0] && cx <= wp[2] && cz >= wp[1] && cz <= wp[3] && ptInRingSetSimple(cx, cz, wp[4], Qd)) {
          bad = true; badEvidence = { waterPolygon: true, cx, cz }; break;
        }
      }
    }
    if (!canonicalPrefiltered && bad) { dropped.water++; rejectCandidate('water', badEvidence); continue; }
    bad = false; badEvidence = null;

    const seen = new Set();
    for (let x = Math.floor(xmin / CELL); !bad && x <= Math.floor(xmax / CELL); x++) {
      for (let z = Math.floor(zmin / CELL); !bad && z <= Math.floor(zmax / CELL); z++) {
        for (const ob of osmBGrid.get(x + ',' + z) || []) {
          if (xmin >= ob[2] || xmax <= ob[0] || zmin >= ob[3] || zmax <= ob[1] || seen.has(ob)) continue;
          seen.add(ob);
          const match = footprintMatch(gb, ob[4]);
          if (match && (match.coverage >= 0.5 || match.iou >= 0.4 || match.containment >= 0.9)) {
            rejectCandidate('osmOverlap', { owner: ob[4].id, ...match });
            bad = true;
            break;
          }
        }
      }
    }
    if (bad) { dropped.osmOverlap++; continue; }

    kept.push(gb);
  }
  return { kept, dropped };
}

export async function initOsmData(ctx) {
  const { $, CFG, LMAP, loaderSet, tick0 } = ctx;
  loaderSet('Memuat data OSM…', 0.05);
  await tick0();

  const worldParams = new URLSearchParams(window.location.search);
  const worldVariant = worldParams.get('fusion') === 'canonical' || worldParams.get('world') === 'canonical' ? 'canonical' : '';
  const worldFile = worldVariant === 'canonical' ? 'world-canonical.json.gz' : 'world.json.gz';
  const dataUrl = new URL('/compiled/' + worldFile + '?v=' + __WORLD_REVISION__, window.location.href).href;
  const recordAsset = (url, m) => ctx.loaderPipeline?.recordAsset?.(url, m);
  // On mobileLite, decode directly on main thread to avoid 2x structured-clone RAM spike (~380 MB -> ~190 MB)!
  let RAW = await fetchOsmOffThread(dataUrl + (location.search.includes('fusion=expanded') ? '&fusion=expanded' : ''), !!CFG.mobileLite, recordAsset);
  const META = RAW[0];
  const [LON0, LAT0, KX, KZ] = META.o, Qd = META.q;
  const toLL = (x, z) => [x / KX + LON0, -z / KZ + LAT0];
  const toXZ = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
  const [SX0, SZ0, SX1, SZ1] = META.slab, SW = SX1 - SX0, SD = SZ1 - SZ0;
  const pts2 = a => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([a[i] * Qd, a[i + 1] * Qd]);
    return o;
  };

  const REC = { b: [], r: [], a: [], l: [], w: [], p: [] };
  ctx.state.TREEDATA = [];
  ctx.state.ROOFD = [];
  ctx.state.HIREC = null;
  const DX = {};
  for (let i = 1; i < RAW.length; i++) {
    const r = RAW[i];
    if (r.siteRole === 'held' || r.siteRole === 'roof-child') continue;
    if (REC[r.k]) REC[r.k].push(r);
    else if (r.k === 'trees') ctx.state.TREEDATA = r.d;
    else if (r.k === 'roof') ctx.state.ROOFD = r.d;
    else if (r.k === 'hi') ctx.state.HIREC = r;
    else DX[r.k] = r;
  }
  RAW = null; // Release parsed root array reference immediately for GC

  // Loader road-network canvas projection
  {
    const cv = $('#lmap'), g2d = cv && cv.getContext('2d');
    if (g2d) {
      const dpr = Math.min(2, devicePixelRatio || 1), [mx, mz] = toXZ(...CFG.start), V = new THREE.Vector3(), oc = new THREE.OrthographicCamera();
      const RK = c => /^(motorway|trunk)/.test(c) ? 0 : /^primary/.test(c) ? 1 : /^secondary/.test(c) ? 2 : /^tertiary/.test(c) ? 3 : 4;
      const STY = [[2.0, 0.92], [1.5, 0.78], [1.1, 0.6], [0.8, 0.44], [0.55, 0.3]], L = [];
      for (const r of REC.r) {
        if (!r.p || r.p.length < 4 || r.y) continue;
        const p = pts2(r.p);
        let len = 0, cx = 0, cz = 0;
        for (let i = 0; i < p.length; i++) {
          cx += p[i][0]; cz += p[i][1];
          if (i) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        }
        const rk = RK(r.c || '');
        L.push({ p, rk, len, k: rk * 1e6 + Math.hypot(cx / p.length - mx, cz / p.length - mz) });
      }
      L.sort((a, b) => a.k - b.k);
      let tot = 0;
      for (const o of L) { o.c0 = tot; tot += o.len; }
      let W = 0, H = 0, done = 0, cam0 = null;
      const setup = cam => {
        W = innerWidth; H = innerHeight;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); done = 0;
        if (!cam) {
          const asp = W / H, FH = CFG.frustumH, P = CFG.pitch, yaw = Math.PI / 4, Dd = 6000;
          Object.assign(oc, { left: -FH * asp / 2, right: FH * asp / 2, top: FH / 2, bottom: -FH / 2, zoom: CFG.zoom.start, near: 1, far: 20000 });
          oc.position.set(mx + Math.cos(P) * Math.sin(yaw) * Dd, Math.sin(P) * Dd, mz + Math.cos(P) * Math.cos(yaw) * Dd);
          oc.lookAt(mx, 0, mz); oc.updateProjectionMatrix(); oc.updateMatrixWorld();
          cam = oc;
        }
        cam0 = cam; cam.updateMatrixWorld();
        for (const o of L) {
          const s = new Float32Array(o.p.length * 2);
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (let i = 0; i < o.p.length; i++) {
            V.set(o.p[i][0], 0, o.p[i][1]).project(cam);
            const x = (V.x + 1) * 0.5 * W, y = (1 - V.y) * 0.5 * H;
            s[i * 2] = x; s[i * 2 + 1] = y;
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
          o.s = s; o.vis = x1 > -20 && x0 < W + 20 && y1 > -20 && y0 < H + 20;
        }
        g2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        g2d.clearRect(0, 0, W, H);
        g2d.lineCap = 'round'; g2d.lineJoin = 'round';
      };
      const draw = () => {
        if (!W) setup(null);
        const f = LMAP.d * tot; let rk = -1;
        while (done < L.length && L[done].c0 + L[done].len <= f) {
          const o = L[done++]; if (!o.vis) continue;
          if (o.rk !== rk) {
            if (rk >= 0) g2d.stroke();
            rk = o.rk; g2d.beginPath(); g2d.lineWidth = STY[rk][0]; g2d.strokeStyle = `rgba(201,242,59,${STY[rk][1]})`;
          }
          const s = o.s; g2d.moveTo(s[0], s[1]);
          for (let i = 2; i < s.length; i += 2) g2d.lineTo(s[i], s[i + 1]);
        }
        if (rk >= 0) g2d.stroke();
      };
      // RIPPLE kinetik: gelombang cahaya memancar dari tengah, jalan menyala + bergeser tipis mengikuti gelombang (ekor panjang di belakang muka gelombang). Digambar di WORKER.
      const WSRC = `
let cv,g,dpr=1,W=0,H=0,C=[],on=1,paused=0;
const LW=[2.4,2,1.6,1.3,1.1],AL=[1,.92,.85,.78,.7],NB=6,SIG=16,TAIL=70,AMP=3.2,SPD=230;
onmessage=e=>{const m=e.data;
 if(m.t==='init'){cv=m.c;g=cv.getContext('2d');if(m.paused)paused=1;else loop();}
 else if(m.t==='size'){dpr=m.dpr;W=m.w;H=m.h;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);C=[];}
 else if(m.t==='roads'){let n=0;for(const o of m.a)n+=o.s.length/2-1;const P=new Float32Array(n*4),K=new Uint8Array(n);let q=0;
  for(const o of m.a){const s=o.s;for(let i=2;i<s.length;i+=2){P[q*4]=s[i-2];P[q*4+1]=s[i-1];P[q*4+2]=s[i];P[q*4+3]=s[i+1];K[q]=o.k;q++;}}C.push({P,K,n});}
 else if(m.t==='pause'){paused=1;}
 else if(m.t==='resume'){if(paused&&on){paused=0;loop();}}
 else if(m.t==='stop'){on=0;paused=1;self.close();}
};
function loop(){if(!on||paused)return;const t=performance.now()/1000;
 if(W){g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);g.lineCap='round';
  const cx=W/2,cy=H/2,mr=Math.hypot(cx,cy)+120,per=mr+TAIL*2,F=[0,1,2].map(j=>(t*SPD+j*per/3)%per);
  const Q=[];for(let k=0;k<5;k++){const r=[];for(let l=0;l<NB;l++)r.push(new Path2D());Q.push(r);}
  const prof=(d)=>{let m=0;for(let j=0;j<3;j++){const x=F[j]-d;const v=x<0?Math.exp(-(x*x)/(SIG*SIG)):Math.exp(-x/TAIL)*(x<SIG*2?1:Math.exp(-(x-SIG*2)/TAIL*.5));if(v>m)m=v;}return m;};
  for(const c of C){const P=c.P,K=c.K;for(let i=0;i<c.n;i++){const a=i*4;let x0=P[a],y0=P[a+1],x1=P[a+2],y1=P[a+3];
   const dx0=x0-cx,dy0=y0-cy,dx1=x1-cx,dy1=y1-cy,d0=Math.hypot(dx0,dy0)||1,d1=Math.hypot(dx1,dy1)||1;
   const I0=prof(d0),I1=prof(d1),I=(I0+I1)*.5;if(I<.06)continue;
   const o0=AMP*I0/d0,o1=AMP*I1/d1;x0+=dx0*o0;y0+=dy0*o0;x1+=dx1*o1;y1+=dy1*o1;
   const l=Math.min(NB-1,(I*NB)|0),q=Q[K[i]][l];q.moveTo(x0,y0);q.lineTo(x1,y1);}}
  for(let k=0;k<5;k++)for(let l=0;l<NB;l++){g.lineWidth=LW[k]*(.6+.4*l/(NB-1));g.strokeStyle='rgba(236,252,170,'+(AL[k]*(l+1)/NB*.9).toFixed(3)+')';g.stroke(Q[k][l]);}}
 (self.requestAnimationFrame||(f=>setTimeout(f,16)))(loop);}
`;
      let sw = null, wk = null, swDone = 0, swKey = '', swAt = 0;
      if (!CFG.mobileLite && !matchMedia('(prefers-reduced-motion:reduce)').matches && HTMLCanvasElement.prototype.transferControlToOffscreen) {
        try {
          sw = document.createElement('canvas'); sw.id = 'lsweep'; sw.setAttribute('aria-hidden', 'true'); cv.after(sw);
          const blobUrl = URL.createObjectURL(new Blob([WSRC], { type: 'text/javascript' }));
          try {
            wk = new Worker(blobUrl);
          } finally {
            URL.revokeObjectURL(blobUrl);
          }
          const oc2 = sw.transferControlToOffscreen();
          wk.postMessage({ t: 'init', c: oc2, paused: !!document.hidden }, [oc2]);
        } catch (e) { sw?.remove(); sw = wk = null; }
      }
      const sweep = now => {
        if (!wk || document.hidden || now - swAt < 100) return; swAt = now;
        const n = Math.min(done, L.length), key = W + 'x' + H;
        if (key !== swKey || n < swDone) { swKey = key; swDone = 0; wk.postMessage({ t: 'size', w: W, h: H, dpr }); }
        if (n > swDone) {
          const a = [];
          for (let i = swDone; i < n; i++) { const o = L[i]; if (o.vis) a.push({ k: o.rk, s: o.s.slice(), i }); }
          swDone = n; if (a.length) wk.postMessage({ t: 'roads', a });
        }
      };
      let _lmapRaf = 0;
      const loop = () => {
        _lmapRaf = 0;
        if (document.hidden || !document.getElementById('lmap')) return;
        const tgt = LMAP.p;
        if (LMAP.d < tgt) { LMAP.d = Math.min(tgt, LMAP.d + Math.max(0.004, (tgt - LMAP.d) * 0.14)); draw(); }
        if (W) sweep(performance.now());
        _lmapRaf = requestAnimationFrame(loop);
      };
      const onLmapVis = () => {
        if (document.hidden) {
          if (_lmapRaf) { cancelAnimationFrame(_lmapRaf); _lmapRaf = 0; }
          if (wk) wk.postMessage({ t: 'pause' });
        } else if (document.getElementById('lmap')) {
          if (wk) wk.postMessage({ t: 'resume' });
          if (W) draw();
          if (!_lmapRaf) _lmapRaf = requestAnimationFrame(loop);
        }
      };
      const onLmapResize = () => {
        if (!document.hidden && document.getElementById('lmap') && W) { setup(cam0 === oc ? null : cam0); draw(); }
      };
      LMAP.draw = () => { if (!document.hidden) draw(); };
      LMAP.redraw = cam => { setup(cam); LMAP.d = 1; draw(); };
      LMAP.dispose = () => {
        if (_lmapRaf) { cancelAnimationFrame(_lmapRaf); _lmapRaf = 0; }
        document.removeEventListener('visibilitychange', onLmapVis);
        window.removeEventListener('resize', onLmapResize);
        L.length = 0;
        cv.width = 0; cv.height = 0; if (wk) { wk.postMessage({ t: 'stop' }); wk = null; } sw?.remove();
        LMAP.draw = null; LMAP.redraw = null; LMAP.dispose = null;
      };
      document.addEventListener('visibilitychange', onLmapVis);
      window.addEventListener('resize', onLmapResize);
      if (!document.hidden) _lmapRaf = requestAnimationFrame(loop);
    }
  }

  window.__overtureGapfill = META.gapfill;
  if ($('#osmts')) {
    $('#osmts').textContent = 'data ' + new Date(META.ts).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB';
  }
  Object.assign(ctx, { DX, META, Qd, REC, SD, SW, SX0, SX1, SZ0, SZ1, pts2, toLL, toXZ });
}

export function fuseRecords(raw, gapfillData, reject = () => {}) {
  const Qd = raw[0].q;
  const REC = { b: [], p: [], r: [], l: [], a: [], w: [] };
  const other = [];
  for (const row of raw) {
    if (Object.hasOwn(REC, row.k)) REC[row.k].push(row);
    else other.push(row);
  }
  const retain = (r, ids, why) => {
    if (!ids.has(r.id)) return true;
    reject(r, 'curated:' + r.k, { suppression: why });
    return false;
  };
  {
    const DROP_B = new Set([
      'w1159366629', 'w201183545', 'w492910627', 'w1160482503',
      'w492512050', 'w493561612', 'w1567013670', 'w1502558099', 'w1502549287', 'w368051201',
      'w521474171', 'w662240401',
      'w654690185', 'w654690186', 'w654690187',
      'w1193274377', 'w1193274378', 'w1193274379',
    ]);
    const DROP_BWHY = {
      w1159366629: 'Monas park false-positive shed inside bespoke landscape cleanup',
      w201183545: 'Monas park false-positive shed inside bespoke landscape cleanup',
      w492910627: 'Monas park false-positive shed inside bespoke landscape cleanup',
      w1160482503: 'Monas park false-positive shed inside bespoke landscape cleanup',
      w492512050: 'bespoke Stasiun Pompa Cideng replacement in roxy-grogol.js',
      w493561612: 'Cideng pump-compound overlapping legacy anomaly near bespoke Stasiun Pompa Cideng',
      w1567013670: 'bespoke Pura Agung Wira Satya Bhuana replacement in pura-wira-satya-bhuana.js',
      w1502558099: 'Central Park/Taman Anggrek bespoke superblock overlapping legacy anomaly',
      w1502549287: 'Central Park/Taman Anggrek bespoke superblock orphan building-part anomaly',
      w368051201: 'Central Park/Taman Anggrek bespoke superblock overlapping legacy anomaly',
      w521474171: 'Central Park/Taman Anggrek bespoke superblock overlapping legacy anomaly',
      w662240401: 'SOHO Podomoro City bespoke tower replacement in central-park.js',
      w654690185: 'Central Park Residences bespoke tower replacement in podomoro-city.js',
      w654690186: 'Central Park Residences bespoke tower replacement in podomoro-city.js',
      w654690187: 'Central Park Residences bespoke tower replacement in podomoro-city.js',
      w1193274377: 'US Embassy chancery bespoke replacement uses merdeka-selatan-plan EMB_PARTS',
      w1193274378: 'US Embassy chancery bespoke replacement uses merdeka-selatan-plan EMB_PARTS',
      w1193274379: 'US Embassy chancery bespoke replacement uses merdeka-selatan-plan EMB_PARTS',
    };
    if (raw[0]?.schema === 'jaksim-compact-canonical-v2') {
      for (const id of ['w1193274377', 'w1193274378', 'w1193274379']) DROP_B.delete(id);
    }
    REC.b = REC.b.filter(r => retain(r, DROP_B, DROP_BWHY[r.id] || 'explicit OSM anomaly suppression list'));
    REC.p = REC.p.filter(r => retain(r, DROP_B, DROP_BWHY[r.id] || 'explicit OSM anomaly suppression list'));
  }
  {
    /* Waterways tagged tunnel=yes in OSM run underground; the compiler kept them as open river. Kali Krukut
       w1483987031 (tunnel=yes, layer=-1) passes under the Majapahit / Abdul Muis junction, paved over on satellite. */
    const TUNNEL_W = new Set(['w1483987031']);
    REC.w = REC.w.filter(w => {
      if (!w.tn && !TUNNEL_W.has(w.id)) return true;
      reject(w, 'curated:w', { suppression: 'tunnel=yes underground waterway must not render as open river', tunnel: !!w.tn });
      return false;
    });
    const DROP_R = new Set(['w31297173']);
    REC.r = REC.r.filter(r => retain(r, DROP_R, 'explicit road anomaly suppression'));
    /* Suppress OSM 2nd-floor over-track parking polygons tagged as ground 'pa' at Stasiun BNI City so neither ground.js nor street-furniture.js paints slabs/stripes across KRL tracks or grass! */
    const DROP_A = new Set(['w1554283719', 'w1554283720']);
    REC.a = REC.a.filter(a => retain(a, DROP_A, 'over-track parking polygon suppressed from ground surface'));
  }

  // Merge non-overlapping Overture Maps real-world building gap-fill sidecar (Google Open Buildings + Microsoft ML + newer OSM)
  if (Array.isArray(gapfillData?.buildings) && gapfillData.buildings.length) {
    const existingIds = new Set();
    for (let i = 0; i < REC.b.length; i++) existingIds.add(REC.b[i].id);
    const { kept, dropped } = filterOvertureGapfill(gapfillData.buildings, REC, Qd, reject, gapfillData.meta || {});
    let added = 0;
    for (let i = 0; i < kept.length; i++) {
      const gb = kept[i];
      if (existingIds.has(gb.id)) { reject(gb, 'duplicateId'); continue; }
      existingIds.add(gb.id);
      REC.b.push(gb);
      added++;
    }
    raw[0].gapfill = { count: added, dropped, meta: gapfillData.meta || null };
  }

  applyMonasParkPlan(REC, Qd);

  return other.concat(REC.b, REC.r, REC.l, REC.w, REC.a, REC.p);
}
