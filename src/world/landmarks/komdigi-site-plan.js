/* Kemenkomdigi (w28717125, Jl. Medan Merdeka Barat No. 9) front parcel plan as plain data.
   Pure module (no three.js) so tests can check it against the OSM roads it is anchored to.

   OSM anchors (VERIFIED from public/data/jakpus.json.gz):
     east facade (-564.5,-980.5) -> (-566,-911.5), footprint z -981 .. -911.5   (w28717125)
     drop-off U-drive centreline, w = 3.2                             (w1040131008)
     inbound stub (-545,-909) -> (-528,-910)                          (w1108804117)
     exit stub (-527.5,-966.5) -> (-541.5,-967)                       (w1108804116)
     Medan Merdeka Barat carriageway centre x ≈ -528..-527, w = 8      (w764070766), 2.1 m sidewalk
   Everything else (fence line, lawn split, guard posts, videotron, flagpole, planting) is INFERRED. */

export const KOMDIGI_FACE_X = -564.5;
export const KOMDIGI_Z0 = -981.0;
export const KOMDIGI_Z1 = -911.5;
/* the east face is not axis-aligned: it leans 1.5 m west going north */
const FACE_A = [-564.5, -980.5], FACE_B = [-566.0, -911.5];
export const faceX = z => FACE_A[0] + (FACE_B[0] - FACE_A[0]) * ((z - FACE_A[1]) / (FACE_B[1] - FACE_A[1]));

export const DRIVE_HW = 1.6;
export const KERB_W = 0.22;
/* centre of the kerb stone, measured from the drive centreline */
export const KERB_OFF = DRIVE_HW + KERB_W * 0.5;
/* outer face of the kerb: surfaces beside the drive start here */
export const DRIVE_EDGE = DRIVE_HW + KERB_W + 0.03;

export const DRIVE_LOOP = [[-541.5, -967], [-553, -967.5], [-554, -965.5], [-557.5, -910], [-545, -909]];
export const DRIVE_IN_STUB = [[-545, -909], [-528, -910]];
export const DRIVE_OUT_STUB = [[-527.5, -966.5], [-541.5, -967]];

/* the long west leg the apron and east lawn are cut against */
const LEG_A = DRIVE_LOOP[2], LEG_B = DRIVE_LOOP[3];
export const driveCenterX = z => LEG_A[0] + (LEG_B[0] - LEG_A[0]) * ((z - LEG_A[1]) / (LEG_B[1] - LEG_A[1]));

/* Medan Merdeka Barat, so the fence line is set from the real sidewalk instead of a guess */
export const ROAD_POLY = [[-529, -907.5], [-528, -910], [-527, -996]];
export const ROAD_HW = 4.0;
export const SIDEWALK_W = 2.1;
export const roadCenterX = z => {
  for (let i = 0; i < ROAD_POLY.length - 1; i++) {
    const [ax, az] = ROAD_POLY[i], [bx, bz] = ROAD_POLY[i + 1];
    if ((z <= az && z >= bz) || (z >= az && z <= bz)) return ax + (bx - ax) * ((z - az) / (bz - az));
  }
  return ROAD_POLY[ROAD_POLY.length - 1][0];
};
/* most-westerly sidewalk back edge along the frontage (the road drifts ~1 m east going south) */
export const SIDEWALK_BACK_X = -528 - ROAD_HW - SIDEWALK_W; // -534.1

export const FENCE_X = -539.6;
export const VERGE_X0 = FENCE_X + 0.4;
export const VERGE_X1 = SIDEWALK_BACK_X - 0.1;

/* vehicle openings where the two stubs cross the fence line, plus the pedestrian gate on the entrance axis */
export const GATE_IN = { z0: -911.8, z1: -906.9 };
export const GATE_OUT = { z0: -969.4, z1: -964.6 };
export const AXIS_Z = -946.2;
export const PED_HW = 1.5;

/* surface ladder: land-use polygons sit at <= 0.15 and sidewalks at 0.222..0.246 (roads.js). Every top
   here keeps >= 3 cm from those bands and from each other, which is what kills the old 0.14 slab flicker. */
export const Y_LAWN = 0.185;
export const Y_PATH = 0.285;
export const Y_APRON = 0.34;
export const Y_TABLE = 0.37;
export const Y_KERB = 0.42;
export const Y_EDGE = 0.30;

/* Lapangan Olahraga Komdigi: two ochre hard courts on the grey paved court between the front block and the rear block.
   Positions read off Google Maps satellite (Airbus/Maxar 2026) against the OSM blocks: INFERRED to about 1.5 m.
   The paved court itself is a 44 x 58 m slab centred (-624, -945) with its top at 0.1455 m. */
export const Y_COURT = 0.19;
export const COURTS = [
  { x: -624.3, z: -949.3, lx: 11.4, lz: 8.6, hoop: -1 },
  { x: -618.3, z: -930.0, lx: 10.7, lz: 8.6, hoop: 1 },
];
/* Rear bus lot east of Kali Krukut, beside the OSM service lane w1040471292 (x ~ -701.5 .. -703 for z -936 .. -964.5, joined by the E-W lane w1040471290 at z -936).
   Satellite shows a row of parked buses here; bus count, pad edge and yaw are INFERRED. */
export const REAR_BUS_LOT = { x0: -710.5, x1: -705.0, z0: -961.5, z1: -938.0, buses: [[-708.2, -955.2], [-708.2, -943.6]] };
export const COURT_PAVING = { x0: -646, x1: -602, z0: -974, z1: -916 };

export const APRON = { z0: -964.5, z1: -912.4 };
export const EAST_LAWN = { z0: -964.9, z1: -912.2 };
export const SOUTH_POCKET = { z0: KOMDIGI_Z0, z1: -970.2 };
export const BEND_FILLER = { x1: -556.9, z0: -970.2, z1: -964.5 };

export const GUARD_POSTS = [
  { x: -542.9, z: -915.0, lx: 2.8, lz: 2.6 },
];
/* Google Open Buildings footprint ov_276fd1e17e (overture-gapfill.json.gz): a light-roofed ~7 x 7 m block beside the
   exit lane, read on Google satellite (Airbus/Maxar 2026) next to a flat grey roof spanning the exit drive. Footprint
   VERIFIED; use (pos pengamanan / tamu) and the exit canopy are INFERRED. osm-loader drops the generic gap-fill house. */
export const PAVILION_RING = [[-550.5, -961.5], [-543.5, -961], [-544, -954], [-551, -954.5]];
export const PAVILION_OVERHANG = 0.9;
export const EXIT_CANOPY = { x0: -550.5, x1: -543.5, z0: -970.5, z1: -963.0, y: 4.6, cols: [[-550.0, -970.0], [-544.0, -970.0], [-550.0, -963.5], [-544.0, -963.5]] };
export const VIDEOTRON = { x: -546.2, z: -924.0, width: 9.6, depth: 1.0, y0: 2.8, y1: 8.2 };
export const FLAGPOLE = { x: -548.0, z: -939.5, h: 15.5 };
export const NAME_WALL = { x: -542.2, z: -940.0, len: 8.0 };
export const LANTERN_X = [-552.0, -548.0, -544.5];
export const CANOPY = { z0: AXIS_Z - 7.8, z1: AXIS_Z + 7.8, colX: -552.4, y: 4.6 };

/* [x, z, species, scale]; tabebuya/glodokan are on the sidewalk-safe list in AGENTS.md */
export const PARCEL_TREES = [
  [-544.0, -933.5, 'tabebuya', 0.7],
  [-550.0, -932.5, 'tabebuya', 0.7],
  [-560.0, -975.6, 'glodokan', 1.0],
  [-554.5, -975.6, 'glodokan', 1.0],
  [-549.0, -975.6, 'glodokan', 1.0],
  [-543.5, -975.6, 'glodokan', 1.0],
];

export const SITE_RECT = [KOMDIGI_FACE_X - 0.3, SIDEWALK_BACK_X, KOMDIGI_Z0 - 0.5, GATE_IN.z1];

/* The stage-1 tree insert rejects anything inside a no-tree rect unless protMode is 3, and the later cull
   drops everything but protMode 2. So a curated tree only survives in a hole cut out of the rect set. */
export function rectsWithHoles(rect, holes, half = 1.2) {
  const [x0, x1, z0, z1] = rect;
  const bands = holes
    .map(([hx, hz]) => ({ z0: hz - half, z1: hz + half, xs: [[hx - half, hx + half]] }))
    .sort((a, b) => a.z0 - b.z0);
  const merged = [];
  for (const b of bands) {
    const last = merged[merged.length - 1];
    if (last && b.z0 <= last.z1) { last.z1 = Math.max(last.z1, b.z1); last.xs.push(...b.xs); } else merged.push({ ...b, xs: [...b.xs] });
  }
  const out = [];
  let zc = z0;
  for (const b of merged) {
    if (b.z0 > zc) out.push([x0, x1, zc, b.z0]);
    const xs = b.xs.sort((p, q) => p[0] - q[0]);
    let xc = x0;
    for (const [a, c] of xs) { if (a > xc) out.push([xc, a, b.z0, b.z1]); xc = Math.max(xc, c); }
    if (xc < x1) out.push([xc, x1, b.z0, b.z1]);
    zc = b.z1;
  }
  if (zc < z1) out.push([x0, x1, zc, z1]);
  return out;
}
