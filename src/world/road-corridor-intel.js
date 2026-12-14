/**
 * Road Network Intelligence & Parallel-Corridor Geometry Engine (Pure ES Module).
 *
 * Single source of truth for:
 *   1. Grade-separated ground carriageway envelopes (at-grade y < 2.2 m vs elevated flyovers).
 *   2. Exact segment signed-distance queries & oriented footprint carriageway checks.
 *   3. Automatic OSM-derived parallel-corridor median / separator ribbon extraction
 *      (Tol Dalam Kota center median, toll-to-busway & toll-to-arterial separators).
 *   4. Automatic outer curbside / bike-lane / busway-MCB / verge ribbon extraction.
 *   5. Width-driven Jakarta highway typology & canopy-overhang constraints.
 *   6. Road-safe structural pier solver for JPOs & gantries.
 *
 * Zero Three.js dependency so Node unit tests verify all invariants directly against
 * real OpenStreetMap geometry (`public/data/jakpus.json.gz`).
 */

import { SIDEWALK_ROAD_CLASSES, SIDEWALK_STRIP_M } from './buildings/civic-taxonomy.js';

const DRIVE_ROAD_RE = /^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|living_street|service|busway)$/;
const HIGHWAY_CORRIDOR_RE = /^(motorway|motorway_link|busway)$/;
const ARTERIAL_CORRIDOR_RE = /^(motorway|motorway_link|trunk|trunk_link|busway)$/;

const CELL_SZ = 32;
const CELL_PAD = 2;
const packCell = (gx, gz) => ((gx + 8192) << 15) | (gz + 8192);
const _NO_OPTS = Object.freeze({});

function buildCumLen(pts) {
  const cum = new Float64Array(pts.length);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum[i] = acc;
  }
  return cum;
}

export function samplePolylineAt(pts, cumLen, s) {
  const n = pts.length;
  if (n < 2) return null;
  const total = cumLen[n - 1];
  const sc = s <= 0 ? 0 : s >= total ? total : s;
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cumLen[mid] <= sc) lo = mid;
    else hi = mid - 1;
  }
  const segLen = cumLen[lo + 1] - cumLen[lo];
  const u = segLen > 1e-9 ? (sc - cumLen[lo]) / segLen : 0;
  const a = pts[lo];
  const b = pts[lo + 1];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const inv = segLen > 1e-9 ? 1 / segLen : 1;
  return {
    x: a[0] + dx * u,
    z: a[1] + dz * u,
    tx: dx * inv,
    tz: dz * inv,
    s: sc,
  };
}

/**
 * Normalize either runtime `ctx.ROADS` entries (`{ r, pl, yfn }`) or raw decoded OSM
 * road records (`{ id, c, w, y, o, n, pts }`).
 */
function normalizeRoadInput(roads) {
  const out = [];
  if (!Array.isArray(roads)) return out;
  for (let i = 0; i < roads.length; i++) {
    const item = roads[i];
    if (!item) continue;
    const r = item.r || item;
    const pts = (item.pl && item.pl.p) || item.pts || null;
    if (!pts || pts.length < 2) continue;
    const cls = r.c || '';
    const w = Number.isFinite(r.w) && r.w > 0 ? r.w : 6.0;
    const cumLen = buildCumLen(pts);
    const totalLen = cumLen[pts.length - 1];
    if (totalLen < 0.25) continue;
    out.push({
      id: r.id || `r_${i}`,
      c: cls,
      w,
      widthKnown: Number.isFinite(r.w) && r.w > 0,
      underpass: !!r.underpass,
      hw: w * 0.5,
      y: r.y || 0,
      bk: r.bk || '',
      o: r.o || 0,
      n: r.n || '',
      pts,
      cumLen,
      totalLen,
      yfn: typeof item.yfn === 'function' ? item.yfn : null,
      isDrive: DRIVE_ROAD_RE.test(cls),
      isHighway: HIGHWAY_CORRIDOR_RE.test(cls),
      isArterial: ARTERIAL_CORRIDOR_RE.test(cls),
    });
  }
  return out;
}

/**
 * Classify a Jakarta road median/separator purely from its verified clear width `clearW`
 * and functional corridor role (`toll_center` | `toll_separator` | `arterial_divider`).
 *
 * Verified against 2025 Google Maps Street View of Tol Dalam Kota (Cawang–Pluit) /
 * Jl. Letjen S. Parman:
 *   - Center median (`toll_center`): NEVER plants tall trees; narrow strip uses black-yellow
 *     kanstin + twin galvanized W-beam + cylindrical concrete/terracotta flowerpots with
 *     trimmed flowering Bougainvillea + tall double-arm solar PJU poles.
 *   - Side toll separators (`toll_separator`): Jersey only (<1.15m), curbed shrub berm
 *     (1.15..3.0m), or columnar palm / Glodokan Tiang berm (>=3.0m, ZERO wide Trembesi!).
 */
export function classifyMedianProfile(clearW, role = 'toll_separator') {
  if (!Number.isFinite(clearW) || clearW < 0.55) return 'none';
  if (clearW < 1.15) return 'jersey_only';
  if (role === 'toll_center') return 'toll_potted_median';
  if (role === 'arterial_divider') {
    return clearW < 2.2 ? 'curbed_shrub_berm' : 'columnar_palm_berm';
  }
  if (clearW < 3.0) return 'curbed_shrub_berm';
  if (clearW < 5.8) return 'columnar_palm_berm';
  return 'landscaped_island';
}

/**
 * Build a spatial-hashed ground carriageway index from `ctx.ROADS` or decoded OSM roads.
 */
export function createRoadCorridorIndex(roads, opts = {}) {
  const groundElevThreshold = opts.groundElevThreshold ?? 2.2;
  const normalized = normalizeRoadInput(roads);
  const byId = new Map();
  const grid = new Map();
  const groundSegments = [];
  const jpoSegments = [];

  for (let ri = 0; ri < normalized.length; ri++) {
    const rd = normalized[ri];
    if (rd.id) byId.set(rd.id, rd);

    const isJpoWay = rd.bk === 'jpo' || (rd.y > 0.6 && /^(footway|steps|pedestrian)$/.test(rd.c));
    if (isJpoWay) {
      const ptsJ = rd.pts;
      for (let j = 0; j < ptsJ.length - 1; j++) {
        const a = ptsJ[j], b = ptsJ[j + 1];
        const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segL < 0.2) continue;
        jpoSegments.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], len: segL, hw: Math.max(1.4, rd.hw), id: rd.id });
      }
    }

    const staticElevated = (rd.y > 0.6 && !rd.yfn) || rd.bk === 'fly' || rd.bk === 'tol_merak';
    if (staticElevated) continue;

    const pts = rd.pts;
    const cum = rd.cumLen;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;

      if (rd.yfn) {
        const yA = rd.yfn(cum[j]);
        const yB = rd.yfn(cum[j + 1]);
        const yM = rd.yfn((cum[j] + cum[j + 1]) * 0.5);
        if (Math.min(yA, yB, yM) >= groundElevThreshold) continue;
      }

      const seg = {
        ax: a[0],
        az: a[1],
        bx: b[0],
        bz: b[1],
        hw: rd.hw,
        id: rd.id,
        cls: rd.c,
        isDrive: rd.isDrive,
        isHighway: rd.isHighway,
        isArterial: rd.isArterial,
      };
      groundSegments.push(seg);

      const pad = rd.hw + CELL_PAD;
      const gx0 = Math.floor((Math.min(a[0], b[0]) - pad) / CELL_SZ);
      const gx1 = Math.floor((Math.max(a[0], b[0]) + pad) / CELL_SZ);
      const gz0 = Math.floor((Math.min(a[1], b[1]) - pad) / CELL_SZ);
      const gz1 = Math.floor((Math.max(a[1], b[1]) + pad) / CELL_SZ);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const k = packCell(gx, gz);
          let arr = grid.get(k);
          if (!arr) {
            arr = [];
            grid.set(k, arr);
          }
          arr.push(seg);
        }
      }
    }
  }

  /* Hot path (millions of calls during street-furniture boot): no per-segment or per-candidate objects. Scratch
     fields below hold the best hit; the public object is built once. JavaScriptCore on iPhone reclaimed the old
     per-call garbage too slowly and the tab hit its 2 GB jetsam limit mid-boot. */
  let _hSeg = null, _hDist = 0, _hQx = 0, _hQz = 0, _hTx = 0, _hTz = 0;
  function _bestGroundClear(x, z, maxDist, driveOnly, highwayOnly, arterialOnly, excludeService, includeIds, excludeIds, wall, stopBelow) {
    // Segments already cover every cell within hw + CELL_PAD. A boolean
    // crater/kerb probe inside that margin needs neither adjacent cells nor a nearest hit.
    const range = stopBelow <= CELL_PAD ? 0 : Math.max(1, Math.ceil((maxDist + 10) / CELL_SZ));
    const gx0 = Math.floor(x / CELL_SZ);
    const gz0 = Math.floor(z / CELL_SZ);
    let bestClear = Infinity;
    _hSeg = null;
    for (let ox = -range; ox <= range; ox++) {
      for (let oz = -range; oz <= range; oz++) {
        const arr = grid.get(packCell(gx0 + ox, gz0 + oz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          if (driveOnly && !s.isDrive) continue;
          if (highwayOnly && !s.isHighway) continue;
          if (arterialOnly && !s.isArterial) continue;
          if (excludeService && s.cls === 'service') continue;
          if (includeIds && !includeIds.has(s.id)) continue;
          if (excludeIds && excludeIds.has(s.id)) continue;
          const ax = s.ax, az = s.az, dx = s.bx - ax, dz = s.bz - az;
          const l2 = dx * dx + dz * dz;
          let t = 0;
          if (l2 > 1e-9) {
            t = ((x - ax) * dx + (z - az) * dz) / l2;
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
          }
          const qx = ax + dx * t, qz = az + dz * t, rx = x - qx, rz = z - qz;
          // Only frontage queries reject projections behind the wall. Clearance
          // and collision tests must still see roads in every direction.
          if (wall && wall.tx * rz - wall.tz * rx < 0) continue;
          const dist = Math.sqrt(rx * rx + rz * rz);
          const edgeClearance = dist - s.hw;
          if (edgeClearance < stopBelow) return edgeClearance;
          if (edgeClearance < bestClear && edgeClearance <= maxDist) {
            bestClear = edgeClearance;
            const len = Math.sqrt(l2) || 1;
            _hSeg = s; _hDist = dist; _hQx = qx; _hQz = qz; _hTx = dx / len; _hTz = dz / len;
          }
        }
      }
    }
    return bestClear;
  }

  function queryGroundRoad(x, z, qOpts) {
    const o = qOpts || _NO_OPTS;
    const maxDist = o.maxDist ?? 24.0;
    const bestClear = _bestGroundClear(x, z, maxDist, o.driveOnly !== false, !!o.highwayOnly, !!o.arterialOnly,
      !!o.excludeService, o.includeIds || null, o.excludeIds || null, o.wall);
    const s = _hSeg;
    if (!s) return null;
    const dist = _hDist;
    return {
      dist,
      edgeClearance: bestClear,
      roadId: s.id,
      cls: s.cls,
      hw: s.hw,
      isDrive: s.isDrive,
      isHighway: s.isHighway,
      isArterial: s.isArterial,
      projX: _hQx,
      projZ: _hQz,
      tx: _hTx,
      tz: _hTz,
      nx: dist > 1e-6 ? (x - _hQx) / dist : -_hTz,
      nz: dist > 1e-6 ? (z - _hQz) / dist : _hTx,
    };
  }

  function minGroundEdgeClearance(x, z, qOpts) {
    const o = qOpts || _NO_OPTS;
    return _bestGroundClear(x, z, o.maxDist ?? 24.0, o.driveOnly !== false, !!o.highwayOnly, !!o.arterialOnly,
      !!o.excludeService, o.includeIds || null, o.excludeIds || null);
  }

  function isOnGroundCarriageway(x, z, pad = 0.0, qOpts) {
    const o = qOpts || _NO_OPTS;
    return _bestGroundClear(x, z, Math.max(pad + 2.0, o.maxDist ?? 16.0), o.driveOnly !== false, !!o.highwayOnly,
      !!o.arterialOnly, !!o.excludeService, o.includeIds || null, o.excludeIds || null, null, pad) < pad;
  }

  /**
   * Verify that an oriented rectangle (`2*halfLen` along `(tx,tz)`, `2*halfWid` across `(-tz,tx)`)
   * keeps EVERY corner, mid-edge, and center strictly outside ground carriageways by >= `pad`.
   */
  function checkSegmentSpanClear(x, z, tx, tz, halfLen, halfWid, pad = 0.0, qOpts = {}) {
    const nx = -tz;
    const nz = tx;
    const probes = [
      [0, 0],
      [halfLen, halfWid],
      [halfLen, -halfWid],
      [-halfLen, halfWid],
      [-halfLen, -halfWid],
      [0, halfWid],
      [0, -halfWid],
    ];
    for (let i = 0; i < probes.length; i++) {
      const u = probes[i][0];
      const v = probes[i][1];
      const px = x + tx * u + nx * v;
      const pz = z + tz * u + nz * v;
      if (isOnGroundCarriageway(px, pz, pad, qOpts)) return false;
    }
    return true;
  }

  // Static lot placement, including footways and service access. Unlike point probes,
  // test each whole segment against the lot expanded by its half-width. The square
  // clearance corners are conservative. tx,tz is the lot's unit tangent.
  function findGroundRoadAtFootprint(x, z, tx, tz, halfLen, halfWid, pad = 0, includeSidewalks = false) {
    const searchPad = includeSidewalks ? Math.max(pad, SIDEWALK_STRIP_M) : pad;
    const rx = Math.abs(tx) * halfLen + Math.abs(tz) * halfWid + searchPad;
    const rz = Math.abs(tz) * halfLen + Math.abs(tx) * halfWid + searchPad;
    const seen = new Set();
    for (let gx = Math.floor((x - rx) / CELL_SZ); gx <= Math.floor((x + rx) / CELL_SZ); gx++) {
      for (let gz = Math.floor((z - rz) / CELL_SZ); gz <= Math.floor((z + rz) / CELL_SZ); gz++) {
        for (const s of grid.get(packCell(gx, gz)) || []) {
          if (seen.has(s)) continue;
          seen.add(s);
          const ax = (s.ax - x) * tx + (s.az - z) * tz, az = -(s.ax - x) * tz + (s.az - z) * tx;
          const bx = (s.bx - x) * tx + (s.bz - z) * tz, bz = -(s.bx - x) * tz + (s.bz - z) * tx;
          // A side street can have a raised walk even when the front lane has none.
          const margin = includeSidewalks && SIDEWALK_ROAD_CLASSES.includes(s.cls) ? searchPad : pad;
          const w = halfLen + s.hw + margin, d = halfWid + s.hw + margin;
          if (Math.min(ax, bx) > w || Math.max(ax, bx) < -w || Math.min(az, bz) > d || Math.max(az, bz) < -d) continue;
          // The third separating axis is the normal of the segment in lot space.
          if (Math.abs(ax * bz - az * bx) <= w * Math.abs(bz - az) + d * Math.abs(bx - ax)) return s.id;
        }
      }
    }
    return null;
  }

  /**
   * Determine if a tree at `(x, z)` with canopy radius `crownRadius` is legal along ground
   * carriageways and high-speed toll/busway corridors (`motorway`, `motorway_link`, `busway`).
   */
  function classifyHighwayTreeAllowance(x, z, crownRadius = 3.0, tOpts = {}) {
    const minTrunkPad = tOpts.minTrunkPad ?? 0.72;
    const minHwTrunkPad = tOpts.minHwTrunkPad ?? 0.85;
    const crownMargin = tOpts.crownMargin ?? 0.35;

    const anyHit = queryGroundRoad(x, z, { driveOnly: true, maxDist: 10.0 });
    const trunkClear = anyHit ? anyHit.edgeClearance : Infinity;
    if (trunkClear < minTrunkPad) {
      return {
        allowed: false,
        reason: 'on_carriageway',
        trunkClear,
        hwClear: anyHit && anyHit.isHighway ? trunkClear : Infinity,
        maxCrownR: 0,
        forceColumnar: false,
      };
    }

    const hwHit = queryGroundRoad(x, z, { driveOnly: true, highwayOnly: true, maxDist: 11.0 });
    const artHit = !hwHit ? queryGroundRoad(x, z, { driveOnly: true, arterialOnly: true, maxDist: 4.5 }) : null;
    if (!hwHit && !artHit) {
      return {
        allowed: true,
        reason: 'clear',
        trunkClear,
        hwClear: Infinity,
        artClear: Infinity,
        maxCrownR: crownRadius,
        forceColumnar: false,
        forceCompactArterial: false,
      };
    }

    if (hwHit) {
      const hwClear = hwHit.edgeClearance;
      if (hwClear < minHwTrunkPad) {
        return {
          allowed: false,
          reason: 'too_close_to_highway',
          trunkClear,
          hwClear,
          artClear: hwClear,
          maxCrownR: 0,
          forceColumnar: true,
          forceCompactArterial: true,
        };
      }

      // Never allow wide park crowns to swallow toll/busway travel lanes or nearby JPO corners:
      const maxCrownR = Math.max(0.85, hwClear - crownMargin + 0.40);
      const forceColumnar = hwClear < 8.2 || crownRadius > maxCrownR;
      return {
        allowed: true,
        reason: forceColumnar ? 'clamp_for_highway' : 'clear',
        trunkClear,
        hwClear,
        artClear: hwClear,
        maxCrownR,
        forceColumnar,
        forceCompactArterial: forceColumnar,
      };
    }

    // Tight arterial (`trunk` / `trunk_link`) sidewalk: prevent giant 14m rainforest canopies from swallowing arterial lanes
    const artClear = artHit.edgeClearance;
    const maxArtCrownR = Math.max(1.8, artClear + 1.2);
    const forceCompactArterial = artClear < 3.4 && crownRadius > maxArtCrownR;
    return {
      allowed: true,
      reason: forceCompactArterial ? 'clamp_for_arterial' : 'clear',
      trunkClear,
      hwClear: Infinity,
      artClear,
      maxCrownR: maxArtCrownR,
      forceColumnar: false,
      forceCompactArterial,
    };
  }

  /**
   * Extract contiguous parallel median / separator ribbons strictly centered between
   * `leftIds` and `rightIds`, with dynamic clear width `clearW(s)` clamped against ALL
   * ground carriageways in the map (including crossing ramps, service roads & busways).
   */
  function extractParallelMedianStrips(spec) {
    const leftIds = Array.isArray(spec.leftIds) ? spec.leftIds : [];
    const rightSet = new Set(Array.isArray(spec.rightIds) ? spec.rightIds : []);
    const step = spec.step ?? 4.0;
    const maxPairGap = spec.maxPairGap ?? 14.0;
    const minClearW = spec.minClearW ?? 0.65;
    const edgeMargin = spec.edgeMargin ?? 0.22;
    const minHeadingCos = spec.minHeadingCos ?? 0.72;
    const maxJump = spec.maxJump ?? (step * 2.15);
    const role = spec.role || 'toll_separator';
    const skipFn = spec.skipFn || null;
    const minRunLength = spec.minRunLength ?? 6.0;

    const runs = [];

    for (let li = 0; li < leftIds.length; li++) {
      const lRoad = byId.get(leftIds[li]);
      if (!lRoad) continue;
      let current = [];

      const flushRun = () => {
        if (current.length >= 2) {
          let runLen = 0;
          for (let k = 1; k < current.length; k++) {
            runLen += Math.hypot(current[k].x - current[k - 1].x, current[k].z - current[k - 1].z);
          }
          if (runLen >= minRunLength) {
            runs.push({ role, leftId: lRoad.id, length: runLen, samples: current });
          }
        }
        current = [];
      };

      for (let s = step * 0.5; s <= lRoad.totalLen - step * 0.5; s += step) {
        const sp = samplePolylineAt(lRoad.pts, lRoad.cumLen, s);
        if (!sp) continue;

        const rHit = queryGroundRoad(sp.x, sp.z, {
          driveOnly: true,
          includeIds: rightSet,
          maxDist: lRoad.hw + maxPairGap + 12.0,
        });
        if (!rHit) {
          flushRun();
          continue;
        }

        // Heading alignment check so perpendicular cross-streets / ramps never pair.
        const headCos = Math.abs(sp.tx * rHit.tx + sp.tz * rHit.tz);
        if (headCos < minHeadingCos) {
          flushRun();
          continue;
        }

        const vx = rHit.projX - sp.x;
        const vz = rHit.projZ - sp.z;
        const centerDist = Math.hypot(vx, vz);
        if (centerDist < 1e-4) {
          flushRun();
          continue;
        }

        const rawGap = centerDist - lRoad.hw - rHit.hw;
        if (rawGap < minClearW + 2 * edgeMargin || rawGap > maxPairGap) {
          flushRun();
          continue;
        }

        const ux = vx / centerDist;
        const uz = vz / centerDist;
        // Exact midpoint between the two opposing asphalt edges (not centerlines, so unequal widths stay centered!).
        const eLeftX = sp.x + ux * lRoad.hw;
        const eLeftZ = sp.z + uz * lRoad.hw;
        const eRightX = rHit.projX - ux * rHit.hw;
        const eRightZ = rHit.projZ - uz * rHit.hw;
        const mx = (eLeftX + eRightX) * 0.5;
        const mz = (eLeftZ + eRightZ) * 0.5;

        if (skipFn && skipFn(mx, mz)) {
          flushRun();
          continue;
        }

        // Global ground carriageway check: catches crossing ramps, slip roads, and busway merges!
        const allHit = queryGroundRoad(mx, mz, { driveOnly: true, maxDist: maxPairGap + 4.0 });
        const trueHalfClear = (allHit ? allHit.edgeClearance : rawGap * 0.5) - edgeMargin;
        const clearW = Math.min(rawGap - 2 * edgeMargin, trueHalfClear * 2.0);
        if (clearW < minClearW) {
          flushRun();
          continue;
        }

        const profile = classifyMedianProfile(clearW, role);
        if (profile === 'none') {
          flushRun();
          continue;
        }

        // Break cleanly if midpoint jumped laterally/longitudinally across a ramp gore.
        if (current.length > 0) {
          const prev = current[current.length - 1];
          if (Math.hypot(mx - prev.x, mz - prev.z) > maxJump) {
            flushRun();
          }
        }

        // Tangent aligned with left way; normal (+v in frame) points left (-tz, tx).
        const ang = Math.atan2(sp.tz, sp.tx);
        // Side sign (+1 or -1) of the left way (toll edge) in local frame normal (-tz, tx):
        const leftNormalX = -sp.tz;
        const leftNormalZ = sp.tx;
        const leftSideSign = ((-ux) * leftNormalX + (-uz) * leftNormalZ) >= 0 ? 1 : -1;

        current.push({
          x: mx,
          z: mz,
          ang,
          tx: sp.tx,
          tz: sp.tz,
          nx: leftNormalX,
          nz: leftNormalZ,
          leftSideSign,
          clearW,
          rawGap,
          profile,
          s,
          rightId: rHit.roadId,
        });
      }
      flushRun();
    }

    return runs;
  }

  /**
   * Extract an exact outer roadside ribbon strictly offset from OSM carriageway edges along
   * a consistent world direction (`towardXZ`, e.g. `[-0.7, 0.7]` for SW Podomoro side or
   * `[0.7, -0.7]` for NE Telkom side), automatically yielding wherever another ground drive
   * road (ramp, driveway, side street, busway) comes within `minOtherRoadClear`.
   */
  function extractOuterRoadsideRibbon(spec) {
    const wayIds = Array.isArray(spec.wayIds) ? spec.wayIds : [];
    const toward = spec.towardXZ || [1, 0];
    const tLen = Math.hypot(toward[0], toward[1]) || 1;
    const twX = toward[0] / tLen;
    const twZ = toward[1] / tLen;
    const offsetFromEdge = spec.offsetFromEdge ?? 1.2;
    const step = spec.step ?? 4.0;
    const minOtherRoadClear = spec.minOtherRoadClear ?? 0.45;
    const minSelfClear = spec.minSelfClear ?? -Infinity;
    const skipFn = spec.skipFn || null;
    const minRunLength = spec.minRunLength ?? 6.0;
    const selfSet = new Set(wayIds);

    const runs = [];

    for (let wi = 0; wi < wayIds.length; wi++) {
      const rd = byId.get(wayIds[wi]);
      if (!rd) continue;
      let current = [];

      const flushRun = () => {
        if (current.length >= 2) {
          let runLen = 0;
          for (let k = 1; k < current.length; k++) {
            runLen += Math.hypot(current[k].x - current[k - 1].x, current[k].z - current[k - 1].z);
          }
          if (runLen >= minRunLength) {
            runs.push({ wayId: rd.id, length: runLen, samples: current });
          }
        }
        current = [];
      };

      for (let s = step * 0.5; s <= rd.totalLen - step * 0.5; s += step) {
        const sp = samplePolylineAt(rd.pts, rd.cumLen, s);
        if (!sp) continue;

        // Choose whichever normal of this segment aligns with `towardXZ`.
        let nx = -sp.tz;
        let nz = sp.tx;
        if (nx * twX + nz * twZ < 0) {
          nx = -nx;
          nz = -nz;
        }
        // Normalize tangent direction consistently along the corridor so left/right stays stable.
        const ox = sp.x + nx * (rd.hw + offsetFromEdge);
        const oz = sp.z + nz * (rd.hw + offsetFromEdge);

        if (skipFn && skipFn(ox, oz)) {
          flushRun();
          continue;
        }

        const otherHit = queryGroundRoad(ox, oz, {
          driveOnly: true,
          excludeIds: selfSet,
          maxDist: Math.max(minOtherRoadClear + 2.0, 6.0),
        });
        if (otherHit && otherHit.edgeClearance < minOtherRoadClear) {
          flushRun();
          continue;
        }

        if (minSelfClear > -1e6) {
          const selfHit = queryGroundRoad(ox, oz, {
            driveOnly: true,
            includeIds: selfSet,
            maxDist: Math.max(minSelfClear + 2.0, 6.0),
          });
          if (selfHit && selfHit.edgeClearance < minSelfClear) {
            flushRun();
            continue;
          }
        }

        // Tangent direction whose left normal (-tz, tx) points toward `towardXZ`.
        const tx = nz;
        const tz = -nx;
        current.push({
          x: ox,
          z: oz,
          ang: Math.atan2(tz, tx),
          tx,
          tz,
          nx,
          nz,
          s,
          wayId: rd.id,
        });
      }
      flushRun();
    }

    return runs;
  }

  /**
   * Solve ground-road-safe structural pier positions along a JPO / gantry span `A -> B`.
   * Searches small longitudinal offsets around candidate intervals so zero piers ever sit
   * inside a motorway, busway, trunk, or service carriageway!
   */
  function findSafePierPositions(ax, az, bx, bz, pOpts = {}) {
    const dx = bx - ax;
    const dz = bz - az;
    const spanLen = Math.hypot(dx, dz);
    if (spanLen < 4.0) return [];
    const tx = dx / spanLen;
    const tz = dz / spanLen;
    const minClear = pOpts.minClear ?? 0.65;
    const minSpacing = pOpts.minSpacing ?? 12.0;
    const edgeInset = pOpts.edgeInset ?? 2.5;
    const step = pOpts.step ?? 1.0;

    // Collect maximal clear intervals along the span.
    const intervals = [];
    let curStart = null;
    for (let s = edgeInset; s <= spanLen - edgeInset; s += step) {
      const px = ax + tx * s;
      const pz = az + tz * s;
      const clr = minGroundEdgeClearance(px, pz, { driveOnly: true, maxDist: minClear + 4.0 });
      if (clr >= minClear) {
        if (curStart === null) curStart = s;
      } else if (curStart !== null) {
        intervals.push([curStart, s - step]);
        curStart = null;
      }
    }
    if (curStart !== null) intervals.push([curStart, spanLen - edgeInset]);

    // Pick the best centered pier in each clear interval respecting `minSpacing`.
    const piers = [];
    for (let i = 0; i < intervals.length; i++) {
      const [s0, s1] = intervals[i];
      const sMid = (s0 + s1) * 0.5;
      if (piers.length > 0 && sMid - piers[piers.length - 1].s < minSpacing) continue;
      const px = ax + tx * sMid;
      const pz = az + tz * sMid;
      const clr = minGroundEdgeClearance(px, pz, { driveOnly: true, maxDist: 20.0 });
      piers.push({ x: px, z: pz, s: sMid, clearance: clr });
    }
    return piers;
  }

  /**
   * Check whether `(x, z)` lies within `pad` meters of ANY elevated JPO bridge deck
   * or stair landing (vertex-accurate, handles Z-shaped & multi-segment JPOs!).
   */
  /* 48 m grid over JPO segments, each inflated by its half-width plus the largest (pad + endExt) the grid serves.
     Callers probe tens of thousands of tree and furniture candidates; a wider probe than the grid covers scans all. */
  const JPO_CELL = 48, JPO_REACH = 16;
  let jpoGrid = null;
  function jpoCandidates(x, z) {
    if (!jpoGrid) {
      jpoGrid = new Map();
      for (let i = 0; i < jpoSegments.length; i++) {
        const s = jpoSegments[i], r = (s.hw || 0) + JPO_REACH;
        const gx1 = Math.floor((Math.max(s.ax, s.bx) + r) / JPO_CELL), gz1 = Math.floor((Math.max(s.az, s.bz) + r) / JPO_CELL);
        for (let gx = Math.floor((Math.min(s.ax, s.bx) - r) / JPO_CELL); gx <= gx1; gx++) for (let gz = Math.floor((Math.min(s.az, s.bz) - r) / JPO_CELL); gz <= gz1; gz++) {
          const k = gx * 8192 + gz; let arr = jpoGrid.get(k);
          if (!arr) jpoGrid.set(k, arr = []);
          arr.push(s);
        }
      }
    }
    return jpoGrid.get(Math.floor(x / JPO_CELL) * 8192 + Math.floor(z / JPO_CELL)) || null;
  }

  function isNearJpo(x, z, pad = 4.2, endExt = 2.8) {
    const list = pad + endExt <= JPO_REACH ? jpoCandidates(x, z) : jpoSegments;
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const l2 = dx * dx + dz * dz || 1;
      const extU = endExt / (s.len || 1);
      let u = ((x - s.ax) * dx + (z - s.az) * dz) / l2;
      if (u < -extU) u = -extU;
      else if (u > 1 + extU) u = 1 + extU;
      const rx = s.ax + dx * u - x;
      const rz = s.az + dz * u - z;
      const lim = s.hw + pad;
      if (rx * rx + rz * rz < lim * lim) return true;
    }
    return false;
  }

  /**
   * Flood the open ground around `(seedX, seedZ)` until ground carriageways (edge + `pad`) wall it in.
   * Returns a vertex-sampled clearance field (`f >= 0` inside) or `null` when the flood escapes `maxR`,
   * i.e. the seed is not a closed traffic island.
   */
  function traceRoadIsland(seedX, seedZ, opts = {}) {
    const cell = opts.cell ?? 1.0;
    const pad = opts.pad ?? 0.3;
    const maxR = opts.maxR ?? 140;
    const n = Math.round((maxR * 2) / cell) + 1;
    const half = (n - 1) >> 1;
    const x0 = seedX - half * cell, z0 = seedZ - half * cell;
    const fAt = (x, z) => _bestGroundClear(x, z, 24.0, true, false, false, false, null, null) - pad;
    const f = new Float32Array(n * n).fill(NaN);
    const field = (i, j) => { const k = j * n + i; if (Number.isNaN(f[k])) f[k] = fAt(x0 + i * cell, z0 + j * cell); return f[k]; };
    if (field(half, half) <= 0) return null;
    const mask = new Uint8Array(n * n);
    const stack = [half * n + half];
    mask[half * n + half] = 1;
    let count = 0, i0 = half, i1 = half, j0 = half, j1 = half;
    while (stack.length) {
      const k = stack.pop();
      const i = k % n, j = (k / n) | 0;
      count++;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
      const nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]];
      for (let q = 0; q < 4; q++) {
        const a = nb[q][0], b = nb[q][1];
        if (a <= 0 || b <= 0 || a >= n - 1 || b >= n - 1) return null;
        const kk = b * n + a;
        if (mask[kk]) continue;
        if (field(a, b) <= 0) { mask[kk] = 2; continue; }
        mask[kk] = 1;
        stack.push(kk);
      }
    }
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) field(i, j);
    return { x0, z0, cell, n, f, mask, i0: i0 - 1, i1: i1 + 1, j0: j0 - 1, j1: j1 + 1, area: count * cell * cell };
  }

  return {
    traceRoadIsland,
    roadCount: normalized.length,
    groundSegmentCount: groundSegments.length,
    forEachGroundSegment: visit => groundSegments.forEach(visit),
    jpoSegmentCount: jpoSegments.length,
    getRoad: (id) => byId.get(id) || null,
    queryGroundRoad,
    minGroundEdgeClearance,
    isOnGroundCarriageway,
    isNearJpo,
    checkSegmentSpanClear,
    findGroundRoadAtFootprint,
    classifyHighwayTreeAllowance,
    extractParallelMedianStrips,
    extractOuterRoadsideRibbon,
    findSafePierPositions,
  };
}

/**
 * Find the strips of open ground left between a surface busway and the general carriageway
 * running alongside it. Jakarta BRT lanes sit directly against the car lanes behind a low
 * separator, but OSM draws them as separate centerlines whose nominal widths rarely touch,
 * so the renderer used to show a sliver of grass and sidewalk between them.
 *
 * `busways`: `[{ id, pts: [[x,z],...] }]`. `carIdx`: a `createRoadCorridorIndex` built from
 * ground drive roads only (no busways, no elevated decks). Returns runs that stay strictly
 * inside the gap: `{ busId, roadId, side, mids, widths, sepPts }` (`side` -1 = left of travel, +1 = right) where `mids` is the gap
 * centerline, `widths` the edge-to-edge gap and `sepPts` the busway edge on that side.
 */
function distToPolyline(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

export function solveBuswayCarriagewayGaps(busways, carIdx, opts = {}) {
  const step = opts.step ?? 2.0;
  const gapMin = opts.gapMin ?? 0.12;
  const gapMax = opts.gapMax ?? 4.0;
  // Indonesia drives on the left: the road on a busway's left is its own carriageway, so that side may be paved wider.
  const gapMaxLeft = opts.gapMaxLeft ?? gapMax;
  const sides = opts.sides || null;
  const minCos = opts.minHeadingCos ?? 0.9;
  const minRun = opts.minRunLength ?? 6.0;
  const busHw = opts.busHalfWidth ?? 1.8;
  const runs = [];
  if (!carIdx || !Array.isArray(busways)) return runs;
  for (const bw of busways) {
    const pts = bw && bw.pts;
    if (!pts || pts.length < 2) continue;
    const hwB = Number.isFinite(bw.hw) ? bw.hw : busHw;
    const cum = buildCumLen(pts);
    const L = cum[pts.length - 1];
    if (L < minRun) continue;
    const open = new Map();
    const lastS = new Map();
    const flush = key => {
      const r = open.get(key);
      open.delete(key);
      lastS.delete(key);
      if (!r || r.mids.length < 2) return;
      let len = 0;
      for (let k = 1; k < r.mids.length; k++) len += Math.hypot(r.mids[k][0] - r.mids[k - 1][0], r.mids[k][1] - r.mids[k - 1][1]);
      if (len >= minRun) runs.push(r);
    };
    for (let s = Math.min(step * 0.5, L * 0.5); s <= L; s += step) {
      const sp = samplePolylineAt(pts, cum, Math.min(s, L));
      if (!sp) continue;
      const seen = new Set();
      const excl = new Set();
      // A split carriageway can put two ways on one side; keep looking until both sides have answered.
      for (let pass = 0; pass < 4 && seen.size < 2; pass++) {
        const h = carIdx.queryGroundRoad(sp.x, sp.z, { driveOnly: true, maxDist: hwB + Math.max(gapMax, gapMaxLeft), excludeIds: excl });
        if (!h) break;
        excl.add(h.roadId);
        const side = ((h.projX - sp.x) * -sp.tz + (h.projZ - sp.z) * sp.tx) >= 0 ? 1 : -1;
        const key = h.roadId + (side > 0 ? '+' : '-');
        const gap = h.edgeClearance - hwB;
        const aligned = Math.abs(sp.tx * h.tx + sp.tz * h.tz) >= minCos;
        if (!aligned || gap < gapMin || gap > (side < 0 ? gapMaxLeft : gapMax) || seen.has(side)) continue;
        if (sides && !sides.includes(side)) continue;
        seen.add(side);
        const ux = (h.projX - sp.x) / (h.dist || 1), uz = (h.projZ - sp.z) / (h.dist || 1);
        const ex = sp.x + ux * hwB, ez = sp.z + uz * hwB;
        const mx = ex + ux * gap * 0.5, mz = ez + uz * gap * 0.5;
        // The gap midpoint must not sit on some third carriageway (slip road, crossing arm).
        const other = carIdx.queryGroundRoad(mx, mz, { driveOnly: true, maxDist: gapMax, excludeIds: new Set([h.roadId]) });
        if (other && other.edgeClearance < gap * 0.5) continue;
        // At busway ends and sharp bends the car-lane normal no longer meets the busway square-on.
        if (Math.abs(distToPolyline(pts, mx, mz) - hwB - gap * 0.5) > 0.3) continue;
        let r = open.get(key);
        if (r) {
          const pm = r.mids[r.mids.length - 1];
          if (Math.hypot(mx - pm[0], mz - pm[1]) > step * 2.2) { flush(key); r = null; }
        }
        if (!r) { r = { busId: bw.id, roadId: h.roadId, side, mids: [], widths: [], sepPts: [] }; open.set(key, r); }
        r.mids.push([mx, mz]);
        r.widths.push(gap);
        r.sepPts.push([ex, ez]);
        lastS.set(key, s);
      }
      for (const key of [...open.keys()]) if (lastS.get(key) !== s) flush(key);
    }
    for (const key of [...open.keys()]) flush(key);
  }
  return runs;
}

/**
 * Cached context accessor (`ctx.roadIntel`) built once from `ctx.ROADS`.
 */
export function getRoadCorridorIntel(ctx) {
  if (!ctx) return null;
  if (!ctx.roadIntel && Array.isArray(ctx.ROADS) && ctx.ROADS.length) {
    ctx.roadIntel = createRoadCorridorIndex(ctx.ROADS);
  }
  return ctx.roadIntel || null;
}

/**
 * Endpoint-preserving G1 circular-tangent arc-fillet smoother for OSM road & busway polylines.
 *
 * Guarantees:
 *   1. `out[0]` and `out[last]` match `pts[0]` and `pts[last]` identically (`0.000 m` drift)
 *      so traffic graph nodes and intersection endpoints stay 100% locked.
 *   2. Straight segments (`theta < minAngle`) incur zero extra vertices or lateral drift.
 *   3. Every interior bend between `minAngle` and `maxAngle` is replaced with a G1 tangent-continuous
 *      quadratic Bezier arc trimmed strictly `<= 0.42 * min(prevLen, nextLen)` so adjacent corners
 *      never collide or fold back.
 */
export function filletRoadPolyline(pts, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 3) return pts;
  const roadW = Number.isFinite(opts.roadW) && opts.roadW > 0 ? opts.roadW : 6.0;
  const minAngle = opts.minAngle ?? 0.12;     // ~6.9 deg
  const maxAngle = opts.maxAngle ?? 2.62;     // ~150 deg (preserve true hairpins)
  const radiusMul = opts.radiusMul ?? 1.25;
  const minR = opts.minR ?? 2.4;
  const maxR = opts.maxR ?? 18.0;
  const maxTrimCap = opts.maxTrimCap ?? 14.0;
  const maxStepAngle = opts.maxStepAngle ?? 0.17; // ~9.7 deg max chord bend
  const maxSteps = opts.maxSteps ?? 6;

  // Deduplicate micro-jitter interior points while locking endpoints verbatim.
  const clean = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = clean[clean.length - 1];
    const cur = pts[i];
    if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) >= 0.20) clean.push(cur);
  }
  const last = pts[pts.length - 1];
  while (clean.length > 1 && Math.hypot(last[0] - clean[clean.length - 1][0], last[1] - clean[clean.length - 1][1]) < 0.20) {
    clean.pop();
  }
  clean.push(last);
  if (clean.length < 3) return pts;

  const n = clean.length;
  const segLen = new Float64Array(n - 1);
  const segUx = new Float64Array(n - 1);
  const segUz = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const dx = clean[i + 1][0] - clean[i][0];
    const dz = clean[i + 1][1] - clean[i][1];
    const L = Math.hypot(dx, dz);
    segLen[i] = L;
    segUx[i] = L > 1e-9 ? dx / L : 1;
    segUz[i] = L > 1e-9 ? dz / L : 0;
  }

  const targetR = Math.max(minR, Math.min(maxR, roadW * radiusMul));
  const out = [[clean[0][0], clean[0][1]]];

  for (let i = 1; i < n - 1; i++) {
    const p = clean[i];
    const lPrev = segLen[i - 1];
    const lNext = segLen[i];
    if (lPrev < 0.35 || lNext < 0.35) {
      out.push([p[0], p[1]]);
      continue;
    }
    const u0x = segUx[i - 1], u0z = segUz[i - 1];
    const u1x = segUx[i], u1z = segUz[i];
    const dot = Math.max(-1, Math.min(1, u0x * u1x + u0z * u1z));
    const theta = Math.acos(dot);

    if (theta < minAngle || theta > maxAngle) {
      out.push([p[0], p[1]]);
      continue;
    }

    const idealTrim = targetR * Math.tan(theta * 0.5);
    const dTrim = Math.min(maxTrimCap, idealTrim, lPrev * 0.42, lNext * 0.42);
    if (dTrim < 0.28) {
      out.push([p[0], p[1]]);
      continue;
    }

    const ax = p[0] - u0x * dTrim;
    const az = p[1] - u0z * dTrim;
    const bx = p[0] + u1x * dTrim;
    const bz = p[1] + u1z * dTrim;
    const steps = Math.max(2, Math.min(maxSteps, Math.ceil(theta / maxStepAngle)));

    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const omt = 1 - t;
      const qx = omt * omt * ax + 2 * omt * t * p[0] + t * t * bx;
      const qz = omt * omt * az + 2 * omt * t * p[1] + t * t * bz;
      const prev = out[out.length - 1];
      if (Math.hypot(qx - prev[0], qz - prev[1]) >= 0.14) {
        out.push([qx, qz]);
      }
    }
  }

  const endPrev = out[out.length - 1];
  if (Math.hypot(last[0] - endPrev[0], last[1] - endPrev[1]) < 0.10 && out.length > 1) {
    out[out.length - 1] = [last[0], last[1]];
  } else {
    out.push([last[0], last[1]]);
  }
  return out;
}

/**
 * Build a multi-arm tangent-filleted junction apron polygon around `center = [cx, cz]`
 * (replacing primitive circular disks with sculpted curb-return intersection aprons).
 *
 * `arms`: Array of `{ dx, dz, hw }` where `(dx, dz)` is outgoing unit direction from `center`
 * and `hw` is half-width (`w * 0.5` for asphalt, or `w * 0.5 + swExtra` for outer sidewalk apron).
 * Returns `{ points: [[x, z], ...], armCount }` or `null` when fewer than 3 distinct arms meet.
 */
export function buildJunctionApronPolygon(center, arms, opts = {}) {
  if (!center || !Array.isArray(arms) || arms.length < 3) return null;
  const cx = center[0], cz = center[1];
  const arcSteps = Math.max(2, Math.min(6, opts.arcSteps ?? 4));
  const filletScale = opts.filletScale ?? 0.85;
  const minFillet = opts.minFillet ?? 1.6;
  const maxFillet = opts.maxFillet ?? 6.2;
  const maxReachMul = opts.maxReachMul ?? 2.35;
  const maxReachCap = opts.maxReachCap ?? 16.5;

  // Normalize & sort arms by angle atan2(dz, dx), merging near-collinear duplicate stubs (< 8 deg).
  const norm = [];
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i];
    const len = Math.hypot(a.dx, a.dz);
    if (len < 1e-6) continue;
    const dx = a.dx / len, dz = a.dz / len;
    const hw = Math.max(1.2, a.hw || 3.0);
    norm.push({ dx, dz, hw, ang: Math.atan2(dz, dx) });
  }
  norm.sort((a, b) => a.ang - b.ang);

  const merged = [];
  for (let i = 0; i < norm.length; i++) {
    const cur = norm[i];
    if (!merged.length) {
      merged.push(cur);
      continue;
    }
    const prev = merged[merged.length - 1];
    if (cur.ang - prev.ang < 0.14) {
      if (cur.hw > prev.hw) merged[merged.length - 1] = cur;
    } else {
      merged.push(cur);
    }
  }
  if (merged.length >= 2 && (merged[0].ang + Math.PI * 2 - merged[merged.length - 1].ang) < 0.14) {
    if (merged[merged.length - 1].hw > merged[0].hw) merged[0] = merged[merged.length - 1];
    merged.pop();
  }
  if (merged.length < 3) return null;

  const m = merged.length;
  const points = [];
  const pushPt = (x, z) => {
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) >= 0.18) {
      points.push([x, z]);
    }
  };

  for (let i = 0; i < m; i++) {
    const A = merged[i];
    const B = merged[(i + 1) % m];
    let delta = B.ang - A.ang;
    if (delta <= 0) delta += Math.PI * 2;

    // In XZ coordinates (ang = atan2(dz, dx)):
    // +perp(A) = (-A.dz, A.dx) faces increasing angle (toward B)
    // -perp(B) = ( B.dz,-B.dx) faces decreasing angle (toward A)
    const nAx = -A.dz, nAz = A.dx;
    const nBx = B.dz, nBz = -B.dx;

    const eAx = cx + nAx * A.hw, eAz = cz + nAz * A.hw;
    const eBx = cx + nBx * B.hw, eBz = cz + nBz * B.hw;
    const maxHw = Math.max(A.hw, B.hw);
    const minHw = Math.min(A.hw, B.hw);

    if (delta >= Math.PI - 0.14) {
      // Flat or reflex side (e.g. straight back of a T-junction): trace clean tangent arc across shoulder.
      const baseExt = Math.min(1.6, minHw * 0.28);
      const sx = eAx + A.dx * baseExt, sz = eAz + A.dz * baseExt;
      const ex = eBx + B.dx * baseExt, ez = eBz + B.dz * baseExt;
      const a0 = Math.atan2(sz - cz, sx - cx);
      let a1 = Math.atan2(ez - cz, ex - cx);
      let sweep = a1 - a0;
      if (sweep <= 0) sweep += Math.PI * 2;
      const r0 = Math.hypot(sx - cx, sz - cz);
      const r1 = Math.hypot(ex - cx, ez - cz);
      const nBack = Math.max(2, Math.min(5, Math.ceil(sweep / 0.55)));
      for (let k = 0; k <= nBack; k++) {
        const t = k / nBack;
        const ang = a0 + sweep * t;
        const rad = r0 + (r1 - r0) * t;
        pushPt(cx + Math.cos(ang) * rad, cz + Math.sin(ang) * rad);
      }
      continue;
    }

    // Solve ray-ray intersection: eA + tA * A = eB + tB * B
    // det = A.dx * B.dz - A.dz * B.dx = sin(delta) > 0
    const sinD = A.dx * B.dz - A.dz * B.dx;
    const reachLim = Math.min(maxReachCap, maxHw * maxReachMul);
    const rdx = eBx - eAx, rdz = eBz - eAz;
    let tA = (rdx * B.dz - rdz * B.dx) / Math.max(0.08, sinD);
    let tB = (rdx * A.dz - rdz * A.dx) / Math.max(0.08, sinD);
    // Clamp negative or extreme acute intersections into safe structural envelope
    tA = Math.max(0.15, Math.min(reachLim, tA));
    tB = Math.max(0.15, Math.min(reachLim, tB));
    const qx = 0.5 * ((eAx + A.dx * tA) + (eBx + B.dx * tB));
    const qz = 0.5 * ((eAz + A.dz * tA) + (eBz + B.dz * tB));

    // Curved curb-return quadratic Bezier pulling back `fLen` from corner Q along A and B
    const fLen = Math.max(minFillet, Math.min(maxFillet, minHw * filletScale));
    const pAx = eAx + A.dx * Math.min(reachLim + fLen, tA + fLen);
    const pAz = eAz + A.dz * Math.min(reachLim + fLen, tA + fLen);
    const pBx = eBx + B.dx * Math.min(reachLim + fLen, tB + fLen);
    const pBz = eBz + B.dz * Math.min(reachLim + fLen, tB + fLen);

    for (let k = 0; k <= arcSteps; k++) {
      const t = k / arcSteps;
      const omt = 1 - t;
      const px = omt * omt * pAx + 2 * omt * t * qx + t * t * pBx;
      const pz = omt * omt * pAz + 2 * omt * t * qz + t * t * pBz;
      pushPt(px, pz);
    }
  }

  if (points.length >= 2 && Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) < 0.18) {
    points.pop();
  }
  if (points.length < 3) return null;

  return { points, armCount: m };
}

function projectOnPolyline(pts, x, z) {
  let best = null, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    const l2 = dx * dx + dz * dz, L = Math.sqrt(l2);
    const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { d, x: px, z: pz, s: acc + L * t, tx: L > 1e-9 ? dx / L : 1, tz: L > 1e-9 ? dz / L : 0 };
    acc += L;
  }
  return best;
}

/**
 * Painted diverge/merge gores ("chevron" or hatched areas): where a carriageway splits off another, OSM leaves the
 * wedge between their inner edges as bare ground. Walk the branch away from the split node while the edge-to-edge gap
 * grows from 0 to `gapMax`, and return the wedge as `{ aId, bId, left, right }`: two edge polylines (left = branch
 * edge, right = parent edge) sampled in step, both starting at the gore nose.
 * `roads`: [{ id, c, w, pts }] ground carriageways; `idx` should also hold busways so a busway inside the wedge ends it.
 */
export function solveDivergeGores(roads, idx, opts = {}) {
  const step = opts.step ?? 1.5, gapMax = opts.gapMax ?? 9.0, maxLen = opts.maxLen ?? 90, minLen = opts.minLen ?? 10;
  const CLS = opts.classes || /^(motorway|trunk|primary|secondary|tertiary)/;
  const main = roads.filter(r => CLS.test(r.c || '') && r.pts && r.pts.length > 1);
  const byId = new Map(main.map(r => [r.id, r]));
  const out = [];
  const seen = new Set();
  for (const A of main) {
    const hwA = (A.w || 6) * 0.5;
    for (const end of [0, 1]) {
      const pts = end ? A.pts.slice().reverse() : A.pts;
      const E = pts[0];
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      if (cum[cum.length - 1] < minLen) continue;
      const cands = idx.queryGroundRoad(E[0], E[1], { driveOnly: true, maxDist: 1.0, excludeIds: new Set([A.id]) });
      if (!cands) continue;
      const B = byId.get(cands.roadId);
      if (!B) continue;
      const key = [A.id, B.id, Math.round(E[0]), Math.round(E[1])].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const hwB = (B.w || 6) * 0.5;
      let lenB = 0;
      for (let i = 1; i < B.pts.length; i++) lenB += Math.hypot(B.pts[i][0] - B.pts[i - 1][0], B.pts[i][1] - B.pts[i - 1][1]);
      const left = [], right = [], gaps = [];
      let started = false;
      for (let s = step; s <= Math.min(maxLen, cum[cum.length - 1]); s += step) {
        const p = samplePolylineAt(pts, cum, s);
        const q = projectOnPolyline(B.pts, p.x, p.z);
        if (!q) break;
        // Projection pinned to B's end means B simply ends here (a continuation, not a split).
        if (q.s < 0.5 || q.s > lenB - 0.5) break;
        if (Math.abs(p.tx * q.tx + p.tz * q.tz) < 0.82) break;
        const gap = q.d - hwA - hwB;
        if (gap > gapMax) break;
        if (gap <= 0.15) { if (started) break; continue; }
        const ux = (q.x - p.x) / q.d, uz = (q.z - p.z) / q.d;
        const lx = p.x + ux * hwA, lz = p.z + uz * hwA, rx = q.x - ux * hwB, rz = q.z - uz * hwB;
        const mx = (lx + rx) * 0.5, mz = (lz + rz) * 0.5;
        const third = idx.queryGroundRoad(mx, mz, { driveOnly: true, maxDist: gap * 0.5, excludeIds: new Set([A.id, B.id]) });
        if (third && third.edgeClearance < gap * 0.5 - 0.2) break;
        if (!started) {
          started = true;
          // Nose: where the two inner edges meet, one step back toward the split.
          const p0 = samplePolylineAt(pts, cum, Math.max(0, s - step));
          const q0 = projectOnPolyline(B.pts, p0.x, p0.z);
          const nx = p0.x + (q0.x - p0.x) * (hwA / Math.max(q0.d, hwA + hwB)), nz = p0.z + (q0.z - p0.z) * (hwA / Math.max(q0.d, hwA + hwB));
          left.push([nx, nz]); right.push([nx, nz]); gaps.push(0);
        }
        left.push([lx, lz]); right.push([rx, rz]); gaps.push(gap);
      }
      if (left.length * step < minLen) continue;
      // The same wedge is found from either road of a split; keep the first.
      const n0 = left[0];
      if (out.some(o => ((o.aId === B.id && o.bId === A.id) || (o.aId === A.id && o.bId === B.id)) && Math.hypot(o.left[0][0] - n0[0], o.left[0][1] - n0[1]) < 6)) continue;
      out.push({ aId: A.id, bId: B.id, left, right, gaps });
    }
  }
  return out;
}
