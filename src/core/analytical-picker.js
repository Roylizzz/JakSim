/**
 * Analytical 2D-Grid + 3D-Prism Spatial Feature Picker.
 *
 * Replaces Three.js CPU triangle raycasting (`keepForPicking` on 2M+ triangles / >2 GB CPU vertex buffers)
 * with exact ray-vs-AABB, ray-vs-extruded-polygon-prism, ray-vs-polyline, and ray-vs-polygon-area queries
 * over `FT` features via a lazy 64 m 2D integer-keyed spatial grid + Amanatides-Woo 2D DDA traversal.
 *
 * Zero DOM / WebGL dependency; deterministic; zero per-query allocations on the hot path.
 */

const _gridKey = (gx, gz) => ((gx + 8192) << 14) | (gz + 8192);

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInRings(x, z, rings, inRingFn) {
  if (!rings || !rings.length || !rings[0] || rings[0].length < 3) return false;
  if (!inRingFn(x, z, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) {
    if (rings[h] && rings[h].length >= 3 && inRingFn(x, z, rings[h])) return false;
  }
  return true;
}

function rayAABB(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let tmin = -1e18, tmax = 1e18;
  if (Math.abs(dx) > 1e-9) {
    const inv = 1 / dx;
    let t1 = (x0 - ox) * inv, t2 = (x1 - ox) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
  } else if (ox < x0 || ox > x1) return -1;

  if (Math.abs(dy) > 1e-9) {
    const inv = 1 / dy;
    let t1 = (y0 - oy) * inv, t2 = (y1 - oy) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
  } else if (oy < y0 || oy > y1) return -1;

  if (Math.abs(dz) > 1e-9) {
    const inv = 1 / dz;
    let t1 = (z0 - oz) * inv, t2 = (z1 - oz) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
  } else if (oz < z0 || oz > z1) return -1;

  if (tmax < 0 || tmin > tmax) return -1;
  return tmin >= 0 ? tmin : 0;
}

function rayExtrudedPrism(ox, oy, oz, dx, dy, dz, rings, y0, y1, inRingFn) {
  let bestT = Infinity;
  // 1) Top cap hit (y = y1)
  if (dy < -1e-7) {
    const tTop = (y1 - oy) / dy;
    if (tTop >= 0) {
      const hx = ox + dx * tTop, hz = oz + dz * tTop;
      if (pointInRings(hx, hz, rings, inRingFn)) bestT = tTop;
    }
  } else if (dy > 1e-7) {
    // Bottom cap (e.g. underside of elevated part)
    const tBot = (y0 - oy) / dy;
    if (tBot >= 0) {
      const hx = ox + dx * tBot, hz = oz + dz * tBot;
      if (pointInRings(hx, hz, rings, inRingFn)) bestT = tBot;
    }
  }
  // 2) Origin inside prism
  if (oy >= y0 && oy <= y1 && pointInRings(ox, oz, rings, inRingFn)) return 0;

  // 3) Side walls for outer ring (and courtyard holes)
  const rCount = Math.min(rings.length, 4);
  for (let ri = 0; ri < rCount; ri++) {
    const ring = rings[ri];
    const n = ring.length;
    if (n < 3) continue;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = ring[j][0], az = ring[j][1];
      const ex = ring[i][0] - ax, ez = ring[i][1] - az;
      // Solve: (ox, oz) + t*(dx, dz) = (ax, az) + u*(ex, ez)
      const det = dx * (-ez) - dz * (-ex); // = dz*ex - dx*ez
      if (Math.abs(det) < 1e-9) continue;
      const rx = ax - ox, rz = az - oz;
      const t = (rx * (-ez) - rz * (-ex)) / det;
      if (t < 0 || t >= bestT) continue;
      const u = (dx * rz - dz * rx) / det;
      if (u < -1e-5 || u > 1 + 1e-5) continue;
      const hy = oy + dy * t;
      if (hy >= y0 - 0.15 && hy <= y1 + 0.15) bestT = t;
    }
  }
  return bestT < Infinity ? bestT : -1;
}

function pointToPolylineDistSq(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const vx = pts[i + 1][0] - ax, vz = pts[i + 1][1] - az;
    const len2 = vx * vx + vz * vz;
    let u = len2 > 1e-8 ? ((x - ax) * vx + (z - az) * vz) / len2 : 0;
    if (u < 0) u = 0; else if (u > 1) u = 1;
    const dx = x - (ax + vx * u), dz = z - (az + vz * u);
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return best;
}

const KIND_PRI = { b: 3, m: 3, hi: 2, l: 2, w: 1, r: 1, a: 0 };

export function createAnalyticalPicker(opts = {}) {
  const FT = opts.FT || [];
  const pts2 = opts.pts2 || (flat => {
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
    return out;
  });
  const inRingFn = opts.inRing || pointInRing;
  const cell = opts.cellSize || 64;
  const invCell = 1 / cell;
  const maxHeight = opts.maxHeight || 380;
  const minHeight = opts.minHeight || -12;

  const grid = new Map(), partParents = new Set();
  const entries = [];
  let indexedLen = 0;
  let curStamp = 0;
  const hitsScratch = [];
  let supportedHeight = null;

  const insertBBox = (e, x0, z0, x1, z1) => {
    const gx0 = Math.floor(x0 * invCell), gx1 = Math.floor(x1 * invCell);
    const gz0 = Math.floor(z0 * invCell), gz1 = Math.floor(z1 * invCell);
    // Cap absurdly huge polygons so one malformed feature can't blow up grid memory
    if ((gx1 - gx0 + 1) * (gz1 - gz0 + 1) > 4096) return;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = _gridKey(gx, gz);
        let arr = grid.get(k);
        if (!arr) { arr = []; grid.set(k, arr); }
        arr.push(e);
      }
    }
  };

  const insertPolylineCells = (e, pts, pad) => {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    const localSeen = new Set();
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0], pz = pts[i][1];
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
    }
    e.x0 = minX - pad; e.x1 = maxX + pad; e.z0 = minZ - pad; e.z1 = maxZ + pad;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const gx0 = Math.floor((Math.min(ax, bx) - pad) * invCell);
      const gx1 = Math.floor((Math.max(ax, bx) + pad) * invCell);
      const gz0 = Math.floor((Math.min(az, bz) - pad) * invCell);
      const gz1 = Math.floor((Math.max(az, bz) + pad) * invCell);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const k = _gridKey(gx, gz);
          if (localSeen.has(k)) continue;
          localSeen.add(k);
          let arr = grid.get(k);
          if (!arr) { arr = []; grid.set(k, arr); }
          arr.push(e);
        }
      }
    }
  };

  function indexFeature(id) {
    const f = FT[id];
    if (!f) return;
    const kind = f.kind;
    const rec = f.rec || {};
    const c = f.c;

    if (kind === 'b' || kind === 'm' || kind === 'hi') {
      if (rec.pid != null) partParents.add(String(rec.pid));
      let x0, z0, x1, z1, hasPoly = false;
      if (rec._bb && rec._bb.length === 4) {
        [x0, z0, x1, z1] = rec._bb;
        hasPoly = !!(rec._rings || rec._ring || (rec.r && rec.r[0]));
      } else if (rec._rings && rec._rings[0] && rec._rings[0].length >= 3) {
        const rg = rec._rings[0];
        x0 = 1e9; x1 = -1e9; z0 = 1e9; z1 = -1e9;
        for (let i = 0; i < rg.length; i++) {
          const px = rg[i][0], pz = rg[i][1];
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        hasPoly = true;
      } else if (rec._ring && rec._ring.length >= 3) {
        const rg = rec._ring;
        x0 = 1e9; x1 = -1e9; z0 = 1e9; z1 = -1e9;
        for (let i = 0; i < rg.length; i++) {
          const px = rg[i][0], pz = rg[i][1];
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        hasPoly = true;
      } else if (rec.r && rec.r[0] && rec.r[0].length >= 6) {
        const rg = pts2(rec.r[0]);
        x0 = 1e9; x1 = -1e9; z0 = 1e9; z1 = -1e9;
        for (let i = 0; i < rg.length; i++) {
          const px = rg[i][0], pz = rg[i][1];
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
        }
        hasPoly = true;
      } else if (c && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
        const rad = Math.max(8, Math.min(40, (rec.h || f.top || 16) * 0.65));
        x0 = c[0] - rad; x1 = c[0] + rad; z0 = c[1] - rad; z1 = c[1] + rad;
      } else {
        return;
      }
      const y0 = Number.isFinite(rec.mh) ? rec.mh : 0;
      const y1 = Math.max(y0 + 1.5, rec.mon ? f.top : Number.isFinite(rec.h) ? rec.h : (Number.isFinite(f.top) ? f.top : 8));
      const e = {
        id, kind, rec, pri: KIND_PRI[kind] ?? 2,
        x0, x1, y0, y1, z0, z1,
        hasPoly, rings: null, pts: null, hw: 0, stamp: 0,
      };
      entries.push(e);
      insertBBox(e, x0, z0, x1, z1);
      return;
    }

    if (kind === 'r' || kind === 'l' || kind === 'w') {
      if (!rec.p || rec.p.length < 4) return;
      const pts = Array.isArray(rec.p[0]) ? rec.p : pts2(rec.p);
      if (pts.length < 2) return;
      const hw = (rec.w || (kind === 'l' ? 5 : 6)) * 0.5 + 1.8;
      const yMid = Number.isFinite(rec.y) ? rec.y : 0;
      const e = {
        id, kind, rec, pri: KIND_PRI[kind] ?? 1,
        x0: 0, x1: 0, y0: yMid - 0.8, y1: yMid + 1.2, z0: 0, z1: 0,
        hasPoly: false, rings: null, pts, hw, stamp: 0,
      };
      entries.push(e);
      insertPolylineCells(e, pts, hw);
      return;
    }

    if (kind === 'a') {
      if (!rec.r || !rec.r[0] || rec.r[0].length < 6) return;
      const rg = Array.isArray(rec.r[0][0]) ? rec.r[0] : pts2(rec.r[0]);
      if (rg.length < 3) return;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < rg.length; i++) {
        const px = rg[i][0], pz = rg[i][1];
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
      }
      const e = {
        id, kind, rec, pri: 0,
        x0, x1, y0: -0.6, y1: 1.2, z0, z1,
        hasPoly: true, rings: null, pts: null, hw: 0, stamp: 0,
      };
      entries.push(e);
      insertBBox(e, x0, z0, x1, z1);
    }
  }

  function sync() {
    if (indexedLen >= FT.length) return;
    for (let i = indexedLen; i < FT.length; i++) indexFeature(i);
    indexedLen = FT.length;
  }

  function resolveRings(e) {
    if (e.rings) return e.rings;
    const rec = e.rec;
    if (rec._rings && rec._rings.length) { e.rings = rec._rings; return e.rings; }
    if (rec._ring && rec._ring.length >= 3) { e.rings = [rec._ring]; return e.rings; }
    if (rec.r && rec.r.length) {
      e.rings = rec.r.map(r => (Array.isArray(r[0]) ? r : pts2(r)));
      return e.rings;
    }
    return null;
  }

  // Reuse the grid even when a district's render buffers are cold.
  // A monument mapped as an OSM node (statue, tugu) has only a pick box sized
  // for its silhouette. Give area queries a plinth-sized octagon instead.
  function pointRing(e) {
    if (e.kind === 'b' && e.rec._bb && e.x1 > e.x0 && e.z1 > e.z0) {
      // Use recorded bounds only, never the artificial picking radius.
      return [[[e.x0,e.z0], [e.x1,e.z0], [e.x1,e.z1], [e.x0,e.z1]]];
    }
    // Point-only custom features use a small support proxy for simulation.
    // Do not cache a proxy as the feature's actual picking polygon.
    if (e.kind !== 'm' && e.kind !== 'hi' && e.kind !== 'b') return null;
    const cx = (e.x0 + e.x1) * .5, cz = (e.z0 + e.z1) * .5;
    const r = Math.max(2.5, Math.min(8, (e.x1 - e.x0) * .18));
    const ring = [];
    for (let i = 0; i < 8; i++) ring.push([cx + r * Math.cos(i * Math.PI / 4), cz + r * Math.sin(i * Math.PI / 4)]);
    return e.kind === 'b' ? [ring] : (e.rings = [ring]);
  }

  // Generic part batches update FT.top with six metres of picking margin.
  function intactTop(e) {
    const top = FT[e.id]?.top;
    const built = FT[e.id]?.structureTop ?? e.y1;
    return Math.max(built, e.y1, e.rec.hp && Number.isFinite(top) ? top - 6 : e.y1);
  }

  // Shared by candidate queries and picking, including a stable synthetic
  // key for OSM node landmarks which have no source ID.
  const structureId = e => String(e.rec.id || `${e.kind}:${e.x0}:${e.z0}:${e.y1}`);

  function buildingsInBox(x0, z0, x1, z1, minY, visit) {
    sync();
    curStamp++;
    for (let gx = Math.floor(x0 * invCell); gx <= Math.floor(x1 * invCell); gx++) {
      for (let gz = Math.floor(z0 * invCell); gz <= Math.floor(z1 * invCell); gz++) {
        const cellEntries = grid.get(_gridKey(gx, gz));
        if (!cellEntries) continue;
        for (const e of cellEntries) {
          if (e.stamp === curStamp || (e.kind !== 'b' && e.kind !== 'm' && e.kind !== 'hi')) continue;
          e.stamp = curStamp;
          if (e.x1 < x0 || e.x0 > x1 || e.z1 < z0 || e.z0 > z1) continue;
          const top = intactTop(e);
          if (top < minY) continue;
          const rec = e.rec, rings = resolveRings(e) || pointRing(e);
          if (!rings?.[0]?.length) continue;
          const f = FT[e.id];

          // Node monuments carry an empty OSM id: never let them share one.
          visit({ id: structureId(e), fid: e.id, kind: e.kind, rec, rings,
            x: f.c?.[0] ?? (e.x0 + e.x1) * .5, z: f.c?.[1] ?? (e.z0 + e.z1) * .5,
            x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, y0: e.y0, y1: top });
        }
      }
    }
  }

  function testEntry(e, ox, oy, oz, dx, dy, dz, hits) {
    const structure = e.kind === 'b' || e.kind === 'm' || e.kind === 'hi';
    const top = (structure ? supportedHeight?.(e.id, structureId(e)) : undefined) ?? intactTop(e);
    if (top <= e.y0) return;
    const tBox = rayAABB(ox, oy, oz, dx, dy, dz, e.x0, e.y0, e.z0, e.x1, top, e.z1);
    if (tBox < 0) return;

    if (e.kind === 'b' || e.kind === 'm' || e.kind === 'hi') {
      // Opt-in detail for multi-level landmark silhouettes. Keep damage
      // clipping and broad-phase ownership unchanged, return one hit per id.
      const prisms = FT[e.id]?.pickPrisms;
      if (prisms?.length) {
        let nearest = Infinity;
        for (let i = 0; i < prisms.length; i++) {
          const part = prisms[i], ceiling = Math.min(part.top, top);
          if (ceiling <= part.bottom) continue;
          const d = rayExtrudedPrism(ox, oy, oz, dx, dy, dz, part.rings, part.bottom, ceiling, inRingFn);
          if (d >= 0 && d < nearest) nearest = d;
        }
        if (nearest < Infinity) hits.push({ id: e.id, d: nearest, pri: e.pri });
        return;
      }
      if (e.hasPoly) {
        const rings = resolveRings(e);
        if (rings && rings.length && rings[0].length >= 3) {
          const tP = rayExtrudedPrism(ox, oy, oz, dx, dy, dz, rings, e.y0, top, inRingFn);
          if (tP >= 0) hits.push({ id: e.id, d: tP, pri: e.pri });
          return;
        }
      }
      hits.push({ id: e.id, d: tBox, pri: e.pri });
      return;
    }

    if (e.kind === 'r' || e.kind === 'l' || e.kind === 'w') {
      if (!e.pts || Math.abs(dy) < 1e-7) return;
      const yMid = (e.y0 + e.y1) * 0.5;
      const t = (yMid - oy) / dy;
      if (t < 0) return;
      const hx = ox + dx * t, hz = oz + dz * t;
      if (hx < e.x0 || hx > e.x1 || hz < e.z0 || hz > e.z1) return;
      if (pointToPolylineDistSq(hx, hz, e.pts) <= e.hw * e.hw) {
        hits.push({ id: e.id, d: t, pri: e.pri });
      }
      return;
    }

    if (e.kind === 'a') {
      if (Math.abs(dy) < 1e-7) return;
      const t = (0.1 - oy) / dy;
      if (t < 0) return;
      const hx = ox + dx * t, hz = oz + dz * t;
      if (hx < e.x0 || hx > e.x1 || hz < e.z0 || hz > e.z1) return;
      const rings = resolveRings(e);
      if (rings && pointInRings(hx, hz, rings, inRingFn)) {
        hits.push({ id: e.id, d: t, pri: e.pri });
      }
    }
  }

  function visitCell(gx, gz, ox, oy, oz, dx, dy, dz) {
    const arr = grid.get(_gridKey(gx, gz));
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (e.stamp === curStamp) continue;
      e.stamp = curStamp;
      testEntry(e, ox, oy, oz, dx, dy, dz, hitsScratch);
    }
  }

  function pickRay(origin, dir, maxResults = 6) {
    sync();
    if (!entries.length) return [];
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = dir.x, dy = dir.y, dz = dir.z;

    let tStart = 0, tEnd = 12000;
    if (Math.abs(dy) > 1e-7) {
      const tHi = (maxHeight - oy) / dy;
      const tLo = (minHeight - oy) / dy;
      tStart = Math.max(0, Math.min(tHi, tLo));
      tEnd = Math.max(tStart, Math.max(tHi, tLo));
    }
    if (tEnd <= 0) return [];

    // Clamp huge shallow rays to reasonable 2D walk length (max 10 km)
    if (tEnd - tStart > 10000) tEnd = tStart + 10000;

    curStamp++;
    hitsScratch.length = 0;

    const sx = ox + dx * tStart, sz = oz + dz * tStart;
    const ex = ox + dx * tEnd, ez = oz + dz * tEnd;
    let gx = Math.floor(sx * invCell), gz = Math.floor(sz * invCell);
    const gxEnd = Math.floor(ex * invCell), gzEnd = Math.floor(ez * invCell);

    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? Math.abs(cell / dx) : 1e18;
    const tDeltaZ = stepZ !== 0 ? Math.abs(cell / dz) : 1e18;
    let tMaxX = stepX !== 0 ? (((stepX > 0 ? (gx + 1) : gx) * cell - sx) / dx) : 1e18;
    let tMaxZ = stepZ !== 0 ? (((stepZ > 0 ? (gz + 1) : gz) * cell - sz) / dz) : 1e18;
    if (tMaxX < 0) tMaxX = 0;
    if (tMaxZ < 0) tMaxZ = 0;

    const maxSteps = 220;
    for (let step = 0; step < maxSteps; step++) {
      visitCell(gx, gz, ox, oy, oz, dx, dy, dz);
      if (gx === gxEnd && gz === gzEnd) break;
      if (tMaxX < tMaxZ) {
        tMaxX += tDeltaX;
        gx += stepX;
      } else {
        tMaxZ += tDeltaZ;
        gz += stepZ;
      }
    }

    if (!hitsScratch.length) return [];
    hitsScratch.sort((a, b) => {
      const dd = a.d - b.d;
      if (Math.abs(dd) > 2.5) return dd;
      return (b.pri - a.pri) || dd;
    });

    const out = [];
    for (let i = 0; i < hitsScratch.length && out.length < maxResults; i++) {
      const h = hitsScratch[i];
      let dup = false;
      for (let j = 0; j < out.length; j++) if (out[j].id === h.id) { dup = true; break; }
      if (!dup) out.push({ id: h.id, d: h.d });
    }
    hitsScratch.length = 0;
    return out;
  }

  return {
    sync,
    pickRay,
    buildingsInBox,
    hasParts(id) { sync(); return partParents.has(id); },
    setSupportedHeight(fn) { supportedHeight = fn; },
    getStats() { return { indexed: indexedLen, entries: entries.length, cells: grid.size }; },
  };
}
