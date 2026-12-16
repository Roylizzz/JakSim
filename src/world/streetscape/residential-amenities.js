/**
 * Pure ES Module: Road- & Landmark-Aware Residential Amenities Solver (Zero Three.js dependency).
 *
 * Dresses neighborhood sports pitches (`pi`) and local residential parks/gardens (`pk`, `gd`)
 * with courts (basketball hoops / badminton-tennis nets / ball-stop fences with road-facing
 * entry gaps), timber neighborhood gazebos (`saung`), playgrounds, benches, bins, and warm night lamps.
 *
 * Strictly skips curated hero parks/landmarks (Monas, Istana, MA, Banteng, Taman Suropati,
 * Taman Menteng, GBK, Senayan, DPR, Taman Literasi, TPU) and verifies EVERY emitted prop stays
 * strictly inside its OSM polygon and clear of carriageways, buildings, water, and sterile zones.
 */

// Both baked atlases have the same six corners, in opposite windings. Only
// release the generic amenity pass when the authored South play garden fits.
const BALITUNG = [[-2046.5,5348],[-2127.5,5347],[-2128,5297],[-2042.5,5336],[-2041.5,5340],[-2042,5345.5]];
export function ownsBalitungPark({id,t,ring}) {
  return id === 'w28207743' && t === 'pk' && ring?.length === BALITUNG.length &&
    BALITUNG.every(([x,z]) => ring.some(([u,v]) => Math.abs(x-u) < .6 && Math.abs(z-v) < .6));
}

export const CURATED_HERO_PARK_RE = /monas|merdeka|istana|mahkamah|banteng|suropati|menteng|gbk|bung karno|senayan|dpr|mpr|literasi|tpu|pemakaman|makam|golf|ragunan|ancol|gelora|stadion|lapangan panahan|lapangan softball|lapangan baseball|lapangan hoki|lapangan tembak|hutan kota/i;

function polyAreaAbs(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) * 0.5;
}

function polyCentroid(ring) {
  let sx = 0, sz = 0;
  for (let i = 0; i < ring.length; i++) {
    sx += ring[i][0];
    sz += ring[i][1];
  }
  const inv = 1 / Math.max(1, ring.length);
  return [sx * inv, sz * inv];
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}

function distToRingEdge(x, z, ring) {
  let best = Infinity;
  for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    let t = 0;
    if (l2 > 1e-9) {
      t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
    }
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (d < best) best = d;
  }
  return best;
}

function dominantAxis(ring) {
  let bestL = 0, tx = 1, tz = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l > bestL) { bestL = l; tx = dx / l; tz = dz / l; }
  }
  return [tx, tz];
}

function detHash(x, z, salt = 0) {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Pure solver returning verified amenity prop placements for residential pitches (`pi`) & parks (`pk`, `gd`).
 * Each input entry: `{ id, t, n, ring }` (where `ring` is an array of `[x, z]` meters).
 */
export function solveResidentialAmenities(areas, roadIntel, checks = {}, opts = {}) {
  const inBld = checks.inBld || (() => false);
  const onWater = checks.onWater || (() => false);
  const railNear = checks.railNear || (() => false);
  const inCustomSterile = checks.inCustomSterile || (() => false);
  const elevDeckAt = checks.elevDeckAt || (() => false);
  const ponds = opts.ponds || [];

  const props = []; // { unit, x, y, z, yaw, sx, sy, sz, col, areaId, kind }
  const bulbs = []; // [x, y, z]
  let nCourts = 0, nParks = 0;
  let sampleCourt = null, samplePark = null;

  const isPropPointSafe = (px, pz, ring, minEdgeInset, bldPad, rdPad) => {
    if (!pointInRing(px, pz, ring)) return false;
    if (minEdgeInset > 0 && distToRingEdge(px, pz, ring) < minEdgeInset) return false;
    if (inBld(px, pz, bldPad)) return false;
    if (roadIntel && roadIntel.isOnGroundCarriageway(px, pz, rdPad)) return false;
    if (inCustomSterile(px, pz, 1.0)) return false;
    for (const w of ponds) if (pointInRing(px, pz, w) || distToRingEdge(px, pz, w) < 2) return false;
    if (onWater(px, pz) || railNear(px, pz, 8.0) || elevDeckAt(px, pz, 6.0)) return false;
    return true;
  };

  for (let ai = 0; ai < areas.length; ai++) {
    const item = areas[ai];
    if (!item || !item.ring || item.ring.length < 3) continue;
    if (ownsBalitungPark(item)) continue; // balitung-green.js supplies the playground, seats and lamps.
    const t = item.t;
    if (t !== 'pi' && t !== 'pk' && t !== 'gd') continue;
    const name = String(item.n || '');
    if (name && CURATED_HERO_PARK_RE.test(name)) continue;

    const ring = item.ring;
    const A = polyAreaAbs(ring);
    if (A < 160 || A > 6800) continue;

    let [cx, cz] = polyCentroid(ring);
    if (!pointInRing(cx, cz, ring)) continue;
    if (inCustomSterile(cx, cz, 4.0) || onWater(cx, cz) || railNear(cx, cz, 8.0) || elevDeckAt(cx, cz, 8.0)) continue;

    const [tx, tz] = dominantAxis(ring);
    const nx = -tz, nz = tx;

    // Project ring onto dominant axis frame centered at (cx, cz)
    let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
    for (let k = 0; k < ring.length; k++) {
      const rx = ring[k][0] - cx, rz = ring[k][1] - cz;
      const u = rx * tx + rz * tz, v = rx * nx + rz * nz;
      if (u < uMin) uMin = u; if (u > uMax) uMax = u;
      if (v < vMin) vMin = v; if (v > vMax) vMax = v;
    }
    const spanU = uMax - uMin, spanV = vMax - vMin;
    const uMid = (uMin + uMax) * 0.5, vMid = (vMin + vMax) * 0.5;
    const bx0 = cx + tx * uMid + nx * vMid;
    const bz0 = cz + tz * uMid + nz * vMid;
    const toWorld = (u, v) => [bx0 + tx * u + nx * v, bz0 + tz * u + nz * v];
    const baseYaw = Math.atan2(-tz, tx);
    const areaId = String(item.id || `a_${ai}`);
    /* Skip curated Kemensetneg twin hard-court tennis courts (built 1:1 in monas-ring-outer-blocks.js!) */
    if (areaId === 'w1321788282' || areaId === 'w1321788283' || areaId === 'w131572402') continue;
    /* Lapangan Banteng courts are drawn by banteng-precinct.js */
    if (/^w1178759(818|82[1-8])$/.test(areaId)) continue;

    // Tennis, not a basketball court: net and fencing in fachrudin-sirih.js.
    if (areaId === 'w506860884') continue;
    // Daksa V: the old courts are part of the shaded Balitung courtyard.
    if (areaId === 'w538876317' || areaId === 'w711024343') continue;
    if (t === 'pi' && A <= 3200) {
      // Find largest inscribed safe court rectangle inside polygon & clear of buildings/roads
      let courtL = 0, courtW = 0;
      const maxL = Math.min(28, spanU - 1.6);
      const maxW = Math.min(16, spanV - 1.6);
      for (const sc of [0.88, 0.76, 0.64, 0.52]) {
        const candL = maxL * sc, candW = maxW * sc;
        if (candL < 8.5 || candW < 4.5) continue;
        const hL = candL * 0.5, hW = candW * 0.5;
        const pts = [
          toWorld(0, 0),
          toWorld(hL, hW), toWorld(hL, -hW),
          toWorld(-hL, hW), toWorld(-hL, -hW),
          toWorld(hL, 0), toWorld(-hL, 0),
          toWorld(0, hW), toWorld(0, -hW),
        ];
        if (pts.every(([px, pz]) => isPropPointSafe(px, pz, ring, 0.45, 1.2, 1.2))) {
          courtL = candL; courtW = candW;
          break;
        }
      }
      if (courtL < 8.5 || courtW < 4.5) continue;

      let emittedHere = 0;
      const hL = courtL * 0.5, hW = courtW * 0.5;

      // 1) Basketball hoops OR badminton/tennis net
      if (courtL >= 15.0 && courtW >= 8.5) {
        for (const sd of [-1, 1]) {
          const [hx, hz] = toWorld(sd * (hL - 1.05), 0);
          if (isPropPointSafe(hx, hz, ring, 0.55, 1.2, 1.2)) {
            props.push({
              unit: 'courtHoop', x: hx, y: 0.04, z: hz,
              yaw: baseYaw + (sd > 0 ? Math.PI : 0),
              sx: 1, sy: 1, sz: 1, col: [0.94, 0.94, 0.92], areaId, kind: 'pitch',
            });
            emittedHere++;
          }
        }
      } else {
        const [nx0, nz0] = toWorld(0, 0);
        if (isPropPointSafe(nx0, nz0, ring, 0.65, 1.2, 1.2)) {
          const netSpan = Math.max(4.0, Math.min(6.4, courtW * 0.68));
          props.push({
            unit: 'courtNet', x: nx0, y: 0.04, z: nz0,
            yaw: baseYaw,
            sx: 1, sy: 1, sz: netSpan / 5.4, col: [0.95, 0.95, 0.95], areaId, kind: 'pitch',
          });
          emittedHere++;
        }
      }

      // 2) Perimeter wire ball-stop fence with 3.0m open entry gap on road-facing long edge
      const nearRd = roadIntel ? roadIntel.queryGroundRoad(bx0, bz0, { maxDist: 28 }) : null;
      const rdDotN = nearRd ? ((nearRd.projX - bx0) * nx + (nearRd.projZ - bz0) * nz) : 1;
      const entrySide = rdDotN >= 0 ? 1 : -1;
      for (const sd of [-1, 1]) {
        const step = 3.2;
        const nSeg = Math.max(2, Math.floor(courtL / step));
        const segL = courtL / nSeg;
        for (let si = 0; si < nSeg; si++) {
          const u = -hL + (si + 0.5) * segL;
          // Leave 3.0m open entry gap at middle of road-facing side
          if (sd === entrySide && Math.abs(u) < 1.65) continue;
          const [fx, fz] = toWorld(u, sd * (hW + 0.12));
          if (isPropPointSafe(fx, fz, ring, 0.25, 1.0, 1.0)) {
            props.push({
              unit: 'fence', x: fx, y: 0.04, z: fz,
              yaw: baseYaw,
              sx: segL * 0.96, sy: 1.55, sz: 0.35, col: [0.24, 0.44, 0.30], areaId, kind: 'pitch',
            });
            emittedHere++;
          }
        }
      }

      // 3) Corner floodlight poles (+ night bulbs) & sideline bench
      const lampCorners = [[hL - 0.5, hW - 0.4], [-hL + 0.5, -hW + 0.4]];
      if (courtL >= 15) lampCorners.push([hL - 0.5, -hW + 0.4], [-hL + 0.5, hW - 0.4]);
      for (let li = 0; li < lampCorners.length; li++) {
        const [lx, lz] = toWorld(lampCorners[li][0], lampCorners[li][1]);
        if (isPropPointSafe(lx, lz, ring, 0.45, 1.1, 1.1)) {
          const lampYaw = Math.atan2(bx0 - lx, bz0 - lz);
          props.push({
            unit: 'clusterLamp', x: lx, y: 0.04, z: lz,
            yaw: lampYaw,
            sx: 1, sy: 1.18, sz: 1, col: [0.24, 0.26, 0.29], areaId, kind: 'pitch',
          });
          bulbs.push([lx + Math.sin(lampYaw) * 0.58, 4.68, lz + Math.cos(lampYaw) * 0.58]);
          emittedHere++;
        }
      }
      const [bnX, bnZ] = toWorld(0, -entrySide * (hW - 0.85));
      if (isPropPointSafe(bnX, bnZ, ring, 0.55, 1.1, 1.1)) {
        props.push({
          unit: 'bench', x: bnX, y: 0.04, z: bnZ,
          yaw: baseYaw + (entrySide > 0 ? 0 : Math.PI),
          sx: 1.05, sy: 1, sz: 1, col: [0.54, 0.38, 0.24], areaId, kind: 'pitch',
        });
        emittedHere++;
      }

      if (emittedHere > 0) {
        nCourts++;
        if (!sampleCourt) sampleCourt = [Math.round(bx0), Math.round(bz0), name];
      }
    } else if ((t === 'pk' || t === 'gd') && A >= 200 && A <= 6500) {
      const placed = [];
      const clearOfPlaced = (px, pz, minSep = 3.8) => {
        const d2 = minSep * minSep;
        for (let i = 0; i < placed.length; i++) {
          const dx = placed[i][0] - px, dz = placed[i][1] - pz;
          if (dx * dx + dz * dz < d2) return false;
        }
        return true;
      };
      let emittedHere = 0;

      // 1) Neighborhood timber saung / gazebo (A >= 380 m2)
      if (A >= 380) {
        const gCands = [[0, 0], [spanU * 0.14, 0], [-spanU * 0.14, 0], [0, spanV * 0.14]];
        for (let gi = 0; gi < gCands.length; gi++) {
          const [gx, gz] = toWorld(gCands[gi][0], gCands[gi][1]);
          if (isPropPointSafe(gx, gz, ring, 2.2, 1.8, 1.8) && clearOfPlaced(gx, gz, 4.2)) {
            props.push({
              unit: 'parkGazebo', x: gx, y: 0.04, z: gz,
              yaw: baseYaw + detHash(gx, gz, 1) * 0.5,
              sx: 1, sy: 1, sz: 1, col: [0.92, 0.88, 0.82], areaId, kind: 'park',
            });
            bulbs.push([gx, 2.55, gz]);
            placed.push([gx, gz]);
            emittedHere++;
            break;
          }
        }
      }

      // 2) Neighborhood kids playground frame (A >= 650 m2, >= 6m from gazebo)
      if (A >= 650) {
        const pCands = [[-spanU * 0.20, spanV * 0.12], [spanU * 0.20, -spanV * 0.12], [0, -spanV * 0.18], [0, spanV * 0.18]];
        for (let pi = 0; pi < pCands.length; pi++) {
          const [px, pz] = toWorld(pCands[pi][0], pCands[pi][1]);
          if (isPropPointSafe(px, pz, ring, 2.2, 1.8, 1.8) && clearOfPlaced(px, pz, 5.8)) {
            props.push({
              unit: 'parkPlay', x: px, y: 0.04, z: pz,
              yaw: baseYaw,
              sx: 1, sy: 1, sz: 1, col: [0.96, 0.96, 0.96], areaId, kind: 'park',
            });
            placed.push([px, pz]);
            emittedHere++;
            break;
          }
        }
      }

      // 3) Park benches, trash bin & warm garden lamps strictly inset inside polygon
      const nBenches = Math.min(5, Math.max(2, Math.floor(Math.sqrt(A) / 14)));
      const radU = Math.max(2.0, spanU * 0.28);
      const radV = Math.max(2.0, spanV * 0.28);
      for (let bi = 0; bi < nBenches; bi++) {
        const ang = (bi / nBenches) * Math.PI * 2 + detHash(bx0, bz0, 2) * 0.8;
        const [px, pz] = toWorld(Math.cos(ang) * radU, Math.sin(ang) * radV);
        if (isPropPointSafe(px, pz, ring, 1.8, 1.4, 1.5) && clearOfPlaced(px, pz, 3.6)) {
          const toCenterYaw = Math.atan2(-(bz0 - pz), bx0 - px) + Math.PI * 0.5;
          props.push({
            unit: 'bench', x: px, y: 0.04, z: pz,
            yaw: toCenterYaw,
            sx: 1, sy: 1, sz: 1, col: [0.52, 0.36, 0.22], areaId, kind: 'park',
          });
          placed.push([px, pz]);
          emittedHere++;
          if (bi === 0) {
            const [bx, bz] = [px + Math.cos(ang + 0.35) * 1.4, pz + Math.sin(ang + 0.35) * 1.4];
            if (isPropPointSafe(bx, bz, ring, 1.4, 1.2, 1.3)) {
              props.push({
                unit: 'bin', x: bx, y: 0.04, z: bz,
                yaw: toCenterYaw,
                sx: 1, sy: 1, sz: 1, col: [0.16, 0.54, 0.32], areaId, kind: 'park',
              });
            }
          }
        }
      }

      const nLamps = Math.min(4, Math.max(2, Math.floor(Math.sqrt(A) / 16)));
      for (let li = 0; li < nLamps; li++) {
        const ang = ((li + 0.5) / nLamps) * Math.PI * 2;
        const [lx, lz] = toWorld(Math.cos(ang) * radU * 0.88, Math.sin(ang) * radV * 0.88);
        if (isPropPointSafe(lx, lz, ring, 1.8, 1.4, 1.5) && clearOfPlaced(lx, lz, 3.4)) {
          const lampYaw = Math.atan2(bx0 - lx, bz0 - lz);
          props.push({
            unit: 'clusterLamp', x: lx, y: 0.04, z: lz,
            yaw: lampYaw,
            sx: 1, sy: 0.92, sz: 1, col: [0.22, 0.24, 0.27], areaId, kind: 'park',
          });
          bulbs.push([lx + Math.sin(lampYaw) * 0.58, 3.68, lz + Math.cos(lampYaw) * 0.58]);
          placed.push([lx, lz]);
          emittedHere++;
        }
      }

      if (emittedHere > 0) {
        nParks++;
        if (!samplePark || (!samplePark[2] && name)) samplePark = [Math.round(bx0), Math.round(bz0), name];
      }
    }
  }

  return { props, bulbs, nCourts, nParks, sampleCourt, samplePark };
}

/**
 * Runtime wrapper invoked from `street-furniture.js` before static chunk baking & PKL_BULBS InstancedMesh creation.
 */
export function emitResidentialAmenities(REC, pts2, orient, roadIntel, checks, add, pklBulbs) {
  if (!REC || !Array.isArray(REC.a)) return { nCourts: 0, nParks: 0, nProps: 0, sampleCourt: null, samplePark: null };
  const areas = [], ponds = REC.a.filter(r => r && r.t === 'wa' && r.r && r.r[0]).map(r => pts2(r.r[0])).filter(w => w.length > 2 && polyAreaAbs(w) < 9000);
  for (let i = 0; i < REC.a.length; i++) {
    const r = REC.a[i];
    if (!r || (r.t !== 'pi' && r.t !== 'pk' && r.t !== 'gd') || !r.r || !r.r[0]) continue;
    const rings = orient(r.r.map(pts2));
    if (!rings || !rings[0] || rings[0].length < 3) continue;
    areas.push({ id: r.id, t: r.t, n: r.n || '', ring: rings[0] });
  }
  const res = solveResidentialAmenities(areas, roadIntel, checks, { ponds });
  for (let i = 0; i < res.props.length; i++) {
    const p = res.props[i];
    add(p.unit, p.x, p.y, p.z, p.yaw, p.sx, p.sy, p.sz, p.col);
  }
  if (Array.isArray(pklBulbs)) {
    for (let i = 0; i < res.bulbs.length; i++) pklBulbs.push(res.bulbs[i]);
  }
  return { nCourts: res.nCourts, nParks: res.nParks, nProps: res.props.length, sampleCourt: res.sampleCourt, samplePark: res.samplePark };
}
