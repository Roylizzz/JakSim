// MRT Jakarta underground portals beyond Istora (see istora-arrival-plan.js).
// Every row is an OSM point in public/data/osm-fusion.json.gz: railway=
// subway_entrance (ref letter) or highway=elevator (lift). The compiled
// atlases drop these POIs but keep the walking connector, so each portal
// opens at the mapped threshold and extends AWAY from a footway connector,
// or ALONG a mapped `steps` connector (the stair itself). Rows without a
// connector take the corridor tangent and descend toward the station box
// (INFERRED). Station codes follow the route numbering that gives Istora
// M 09 (docs/research/mrt-portals.md).
export const MRT_STATIONS = {
  senayan: { name: 'Senayan Mastercard', code: '08', at: [-2770, 4767] },
  benhil: { name: 'Bendungan Hilir', code: '10', at: [-1059, 3473] },
  setiabudi: { name: 'Setiabudi Astra', code: '11', at: [-645, 2814] },
  dukuhAtas: { name: 'Dukuh Atas BNI', code: '12', at: [-524, 1899] },
  bundaranHI: { name: 'Bundaran HI Bank Jakarta', code: '13', at: [-499, 912] },
};

// Small mapped shells that are the entrance or lift structures themselves
// (OSM `roof` canopies, Overture 4.2 m kiosks). The portal kit replaces
// them; the generic extruder must not stack a box on the stair well.
// Pure literal: vite's `?curation-only` split copies this declaration alone.
export const MRT_PORTAL_SHELL_CURATION = {
  w494142767: { n: 'MRT Dukuh Atas BNI · Pintu A', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142758: { n: 'MRT Dukuh Atas BNI · Pintu D', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142772: { n: 'MRT Dukuh Atas BNI · Pintu B', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142766: { n: 'MRT Dukuh Atas BNI · Pintu C', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142782: { n: 'MRT Dukuh Atas BNI · Pintu E', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142761: { n: 'MRT Dukuh Atas BNI · Lift', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w494142769: { n: 'MRT Dukuh Atas BNI · Lift', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  ov_b07b6d4608: { n: 'MRT Senayan Mastercard · Lift', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  ov_2dfa84a7d2: { n: 'MRT Setiabudi Astra · Lift', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  ov_73e2a3ef62: { n: 'MRT Setiabudi Astra · Lift', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
  w492893119: { n: 'MRT Bundaran HI Bank Jakarta · Pintu B', h: 4.1, st: 5, t: 'train_station', own: true, note: 'Akses B di sisi barat Thamrin. Posisi dari n11871166079; profil penutup ditafsirkan dari citra dan jejak w492893119.' },
  ov_542eedf58f: { n: 'MRT Bundaran HI Bank Jakarta · Pintu A', h: 4.2, st: 5, t: 'train_station', own: true, note: 'Struktur pintu/lift MRT Jakarta, dibangun ulang oleh kit portal MRT (mrt-portals.js) dari titik OSM.' },
};

// Each owned shell and the mapped threshold whose portal replaces it.
export const MRT_PORTAL_SHELL_HOSTS = [
  ['w494142767', 'n10121357647'], ['w494142772', 'n10121357645'], ['w494142766', 'n10121357644'],
  ['w494142758', 'n5909160193'], ['w494142782', 'n5909160192'],
  ['w494142761', 'n10121357643'], ['w494142769', 'n10121357646'],
  ['ov_b07b6d4608', 'n10121357640'], ['ov_2dfa84a7d2', 'n10121357649'], ['ov_73e2a3ef62', 'n10121357651'],
  ['ov_542eedf58f', 'n11871166078'], ['w492893119', 'n11871166079'],
];
export const MRT_OWNED_SHELLS = new Set(MRT_PORTAL_SHELL_HOSTS.map(([id]) => id));

// Point-in-footprint test over the unowned building records near any
// portal row (compiled `k:'b'` rows; `ringOf` turns r.r[0] into [[x,z]]).
// An unidentified building over a threshold is a reason to skip, not to
// claim the building as an entrance.
export function mrtBuildingBlocker(buildings, ringOf) {
  const rings = [];
  for (const b of buildings || []) {
    if (MRT_OWNED_SHELLS.has(b.id) || !(b.r?.[0]?.length >= 6)) continue;
    const ring = ringOf(b.r[0]);
    if (!ring.some(([x, z]) => ROWS.some(n => Math.abs(x - n[5]) < 40 && Math.abs(z - n[6]) < 40))) continue;
    rings.push(ring);
  }
  return (x, z) => rings.some(p => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, zi] = p[i], [xj, zj] = p[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  });
}

// station, ref ('' = lift), node, connector (null = none), class, threshold XZ, connector far XZ
const ROWS = [
  ['senayan', 'A', 'n10121357638', 'w1263553279', 'footway', -2821.87, 4769.80, -2838.5, 4783.0],
  ['senayan', 'B', 'n10121357641', 'w1263553278', 'footway', -2742.41, 4709.34, -2722.0, 4694.0],
  ['senayan', 'C', 'n4908434444', 'w1263520684', 'footway', -2773.03, 4804.26, -2785.5, 4814.0],
  ['senayan', 'D', 'n10121357642', 'w1263520683', 'footway', -2728.65, 4770.06, -2712.5, 4757.5],
  ['senayan', '', 'n10121357639', 'w1263553280', 'footway', -2784.86, 4741.65, -2793.0, 4748.0],
  ['senayan', '', 'n10121357640', 'w1263520685', 'footway', -2751.85, 4788.83, -2758.0, 4793.5],
  ['benhil', 'A', 'n10121357657', 'w1263553319', 'footway', -1114.98, 3480.44, -1125.5, 3489.0],
  ['benhil', 'B', 'n10121357653', 'w1263553317', 'footway', -1057.14, 3432.36, -1047.5, 3423.5],
  ['benhil', 'C', 'n10121357656', 'w1263520650', 'footway', -1075.90, 3522.70, -1086.5, 3532.0],
  ['benhil', '', 'n10121357654', 'w1263520659', 'footway', -1052.64, 3503.75, -1057.0, 3508.0],
  ['benhil', '', 'n10121357655', 'w1263553318', 'footway', -1090.14, 3460.59, -1097.5, 3466.5],
  ['setiabudi', 'A', 'n10121357652', 'w1263586457', 'footway', -696.15, 2865.30, -701.5, 2877.5],
  ['setiabudi', 'B', 'n9676624767', 'w1263586461', 'footway', -666.21, 2789.32, -662.5, 2778.5],
  ['setiabudi', 'C', 'n10121357650', 'w1263520663', 'footway', -654.46, 2911.69, -659.5, 2922.5],
  ['setiabudi', 'D', 'n10121357648', 'w1263520667', 'footway', -603.06, 2777.04, -606.0, 2787.5],
  ['setiabudi', '', 'n10121357649', 'w1263520664', 'footway', -639.61, 2878.90, -644.5, 2890.0],
  ['setiabudi', '', 'n10121357651', 'w1263586458', 'footway', -681.98, 2833.40, -685.0, 2842.0],
  ['dukuhAtas', 'A', 'n10121357647', 'w1232216965', 'footway', -574.57, 2020.43, -576.5, 2030.5],
  ['dukuhAtas', 'B', 'n10121357645', 'w1232216964', 'footway', -554.13, 1936.10, -552.0, 1926.5],
  ['dukuhAtas', 'C', 'n10121357644', 'w1232216963', 'footway', -538.89, 1858.84, -536.5, 1845.5],
  ['dukuhAtas', 'D', 'n5909160193', 'w1232216987', 'steps', -537.45, 2016.14, -540.5, 2029.5],
  ['dukuhAtas', 'E', 'n5909160192', 'w1232216972', 'steps', -511.01, 1864.83, -510.5, 1861.5],
  ['dukuhAtas', '', 'n10121357643', 'w1232216973', 'footway', -539.06, 1977.80, -540.0, 1982.0],
  ['dukuhAtas', '', 'n10121357646', 'w1232216971', 'steps', -547.52, 1898.32, -549.5, 1908.0],
  ['bundaranHI', 'A', 'n11871166078', null, null, -523.60, 1026.07],
  ['bundaranHI', 'B', 'n11871166079', null, null, -534.20, 838.68],
  ['bundaranHI', 'C', 'n13456511728', 'w1467114478', 'steps', -497.93, 1007.07, -497.5, 1019.5],
  ['bundaranHI', 'D', 'n13724394468', null, null, -481.01, 955.30],
  ['bundaranHI', 'E', 'n13456511730', null, null, -481.97, 872.77],
  ['bundaranHI', 'F', 'n11871166077', null, null, -483.08, 801.56],
  ['bundaranHI', '', 'n13736908074', null, null, -478.82, 906.18],
];

export const MRT_PORTAL_NODES = ROWS.map(([station, ref, node, id, cls, x, z, fx, fz]) =>
  ({ station, ref, node, id, cls, x, z, fx, fz, lift: !ref }));

const STAIR = [[12.5, 2.08], [11, 2.08], [9.5, 2.08], [9.5, 1.85], [8, 1.85]];
const LIFT = [[3.1, 1.32], [2.8, 1.2]];

function portal(n, angle, depth, hw, inferred) {
  const tx = Math.cos(angle), tz = Math.sin(angle), { x, z } = n;
  return {
    ...n, ref: n.ref || 'Lift', angle, tx, tz, depth, hw, inferred,
    at: (u, v) => [x + tx * u - tz * v, z + tz * u + tx * v],
  };
}

// Footway: continue the walking direction past the threshold. Steps: the
// mapped flight is the stair, so lie along it first, then the reverse (a
// short flight may be the approach step up to the head). No connector: the
// nearest drive corridor's tangent, signed toward the station centre.
function headings(n, roads) {
  // B has no mapped connector but does have an east-facing, elongated
  // station shell. A tangent to Thamrin would send the stair south instead.
  if (n.node==='n11871166079') return [Math.PI];
  if (n.id) {
    const pts = roads?.getRoad?.(n.id)?.pts;
    if (!pts || !pts.some(p => Math.hypot(p[0] - n.x, p[1] - n.z) < 0.6)) return [];
    const along = Math.atan2(n.fz - n.z, n.fx - n.x);
    return n.cls === 'steps' ? [along, along + Math.PI] : [along + Math.PI];
  }
  const g = roads?.queryGroundRoad?.(n.x, n.z, { driveOnly: true, maxDist: 40 });
  if (!g) return [];
  const [sx, sz] = MRT_STATIONS[n.station].at;
  const s = Math.sign((sx - n.x) * g.tx + (sz - n.z) * g.tz) || 1;
  return [Math.atan2(g.tz * s, g.tx * s)];
}

// Asphalt is never touched. The stair axis stays off every mapped walk;
// the side walls may sit over the soft edge of a parallel mapped footway
// line (<= SIDE_TOLERANCE_M), which leaves the paved walk open.
const SIDE_TOLERANCE_M = 0.6;
function fits(p, roads, n, blocked) {
  const ex = new Set(n.id ? [n.id] : []);
  const drive = { driveOnly: true, excludeIds: ex, maxDist: 5 };
  const walk = { driveOnly: false, excludeIds: ex, maxDist: 5 };
  for (let i = 0; i <= 8; i++) for (const v of [-p.hw, 0, p.hw]) {
    const [x, z] = p.at(i * p.depth / 8, v);
    if (roads.minGroundEdgeClearance(x, z, drive) < 0.3) return false;
    if (roads.minGroundEdgeClearance(x, z, walk) < (v ? -SIDE_TOLERANCE_M : 0.06)) return false;
    if (blocked?.(x, z)) return false;
  }
  return true;
}

// Portal footprints stay off every ground edge except their own connector,
// off building footprints and off each other. A portal that cannot fit is
// skipped and reported, never nudged off its mapped threshold.
export function mrtPortalPlan(roads, { blocked = null, stations = null } = {}) {
  const active = [], skipped = [];
  if (!blocked) throw new Error('mrtPortalPlan needs a building blocker');
  for (const n of MRT_PORTAL_NODES) {
    if (stations && !stations.includes(n.station)) continue;
    const dirs = headings(n, roads);
    if (!dirs.length) { skipped.push({ node: n.node, why: 'connector' }); continue; }
    let fit = null;
    for (const angle of dirs) {
      for (const [depth, hw] of n.node==='n11871166079' ? [[21.6,3.16], ...STAIR] : n.lift ? LIFT : STAIR) {
        const p = portal(n, angle, depth, hw, !n.id);
        if (fits(p, roads, n, blocked) && !active.some(q => overlaps(p, q))) { fit = p; break; }
      }
      if (fit) break;
    }
    if (fit) active.push(fit); else skipped.push({ node: n.node, why: 'clearance' });
  }
  return { active, skipped, reserved: (x, z, pad = 0) => active.some(p => inside(p, x, z, pad)) };
}

function inside(p, x, z, pad) {
  const dx = x - p.x, dz = z - p.z;
  const u = dx * p.tx + dz * p.tz, v = dz * p.tx - dx * p.tz;
  return u >= -pad && u <= p.depth + pad && Math.abs(v) <= p.hw + pad;
}

function overlaps(a, b) {
  for (let i = 0; i <= 6; i++) for (const v of [-a.hw, 0, a.hw]) {
    if (inside(b, ...a.at(i * a.depth / 6, v), 0.3)) return true;
  }
  return false;
}
