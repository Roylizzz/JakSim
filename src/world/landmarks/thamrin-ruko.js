import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';
import { THAMRIN_RUKO_CURATION } from './thamrin-ruko-plan.js';

// Office Park, west edge of Thamrin Residences. All distances in atlas metres.
// Kerb cuts match the four shared aprons of Avenue I; the spaces between
// are paved landings, NOT a second generic parking lot or a continuous lane.
const CUTS = [[1439.5, 1454.5], [1465, 1490.5], [1505, 1530.5], [1540.5, 1556]];
const WALK = .438, PARK = .408;
function sidewalkX(z) {
  // w1063583039 / w1526725991: 2.6 half-road + 2.1 pavement, small buried lap.
  return (z < 1450.5 ? -1260 - (z - 1424) / 53
    : z < 1558 ? -1260.5 - (z - 1450.5) * 3.5 / 107.5
    : -1264 - (z - 1558) / 18) + 4.635;
}
function rearLimit(z) {
  // w1064237922 runs into the last two outlines before bending into
  // w1581109523. Leave room for the 3 m carriageway, bend and jambs.
  if (z > 1560) return -1238.2;
  if (z > 1555) return -1235.3;
  return (z < 1454 ? -1229 : z < 1465 ? -1229 - (z - 1454) / 22
    : z < 1515 ? -1229.5 - (z - 1465) * .03
    : -1231 - (z - 1515) * 2 / 42.5) - 1.89;
}

export function buildThamrinRuko(ctx, m) {
  const { LK, LMK } = ctx, shrubs = [];
  const { matTcCream: cream, matTcWhite: white, matTcDark: dark, matTcAlu: alu,
    matTcTerra: clay, matTcAsphalt: asphalt, matTcGranite: granite, matTcRoofDeck: stone,
    matTcBrickRed: brick, matTcWood: wood, matTcGreyBelt: grey, matResWarmG: glass,
    matTcGreenG: tinted, mat3dWhite: letters, matCanalWall: concrete } = m;
  for (const id of Object.keys(THAMRIN_RUKO_CURATION)) ctx.addDet(id, ({ ring, fid }) => {
    const edges = LK.edges(ring, 3);
    const west = edges.find(e => e.n[0] < -.98);
    const north = edges.find(e => e.n[1] < -.98);
    const south = edges.find(e => e.n[1] > .98);
    const z0 = west.b[1], z1 = west.a[1], z = (z0 + z1) / 2, w = z1 - z0;
    const x = Math.max(west.a[0], west.b[0]);
    // Intersect the surveyed party walls at the recessed front and rear
    // planes. A rectangular extrusion overlaps the next tenant by up to .5 m.
    const at = (e, X) => e.a[1] + (X - e.a[0]) * e.t[1] / e.t[0];
    const back = Math.min(rearLimit(z1 + .5), north.b[0] - .06, south.a[0] - .06);
    const wall = (a, b, gap) => [[a, at(north, a) + gap], [b, at(north, b) + gap],
      [b, at(south, b) - gap], [a, at(south, a) - gap]];
    const put = (mat, geo, role) => LMK.put(mat, geo, fid, { owner: id, role });
    const slab = (mat, p, lo, hi, role) => put(mat, LK.ext([p], lo, hi), role);
    // u runs south; positive v faces the shops' public street, not the service road.
    const frame = LK.frame(x, z, Math.PI / 2);
    const box = (mat, role, u, v, y, width, h, depth) =>
      put(mat, LK.box(frame, u, v, y, width, h, depth), role);
    const end = id === 'w849812165' || id === 'w849812143';
    const court = id === 'w849812154' || id === 'w849812166';
    const address = id === 'w849812145';
    const accent = end || court || address;
    const side = z < 1498 ? -1 : 1;
    const roof = wall(x + .06, back, .045);
    slab(cream, wall(x + .64, back, .035), PLINTH_EMBED_Y, 13.46, 'party-wall');
    slab(dark, roof, 13.46, 13.62, 'roof');
    // Party upstands read as narrow shadow breaks in the long roof, not
    // freestanding houses with repeated pitched roofs or rooftop billboards.
    put(stone, LK.hollowParapet(roof, 13.59, 14, 0, .15), 'coping');
    if (accent) {
      box(grey, 'roof-access', -.55, x - back + 2, 13.6, 2.1, .72, 2.42);
      box(alu, 'roof-hatch', -.55, x - back + 2, 14.32, 2.23, .11, 2.55);
    }
    // Recess the ground-floor doors under the continuous canopy. The glass
    // sits behind white vertical blades, with red returns at the block ends.
    box(tinted, 'shopfront', 0, -.52, .46, w - .68, 2.79, .25);
    const door = -side * .57;
    for (const u of [door - .68, door + .68]) box(alu, 'jamb', u, -.35, .46, .10, 2.62, .13);
    box(alu, 'lintel', door, -.35, 3.06, 1.49, .105, .14);
    box(alu, 'pull', door + side * .48, -.33, 1.24, .075, .59, .17);
    box(dark, 'canopy', 0, .55, 3.23, w - .08, .17, 2.42);
    box(accent ? brick : grey, 'fascia', 0, 1.69, 3.22, w - .11, accent ? .63 : .3, .21);
    box(white, 'sill', 0, -.18, 3.38, w - .16, .69, 1.01);
    for (const s of [-1, 1]) {
      const rib = s * (w / 2 - .27);
      box(s === side && accent ? clay : white, 'pier', rib, -.23, .43, .36, 12.98, .87);
    }
    box(glass, 'upper-office', 0, -.47, 4, w - .79, 9.15, .36);
    for (const u of [-.7, .7]) box(alu, 'mullion', u, -.21, 4.02, .096, 9.19, .19);
    for (const y of [6.54, 9.65, 12.76]) box(accent ? clay : cream, 'spandrel', 0, -.17, y, w - .78, .6, .46);
    box(white, 'brow', 0, -.08, 13.36, w - .16, .37, .5);
    // Keep the rear utilities flush: no awnings, plants or parking in the lane.
    box(grey, 'service-door', -.54, x - back - .052, .18, 1.55, 2.47, .14);
    box(dark, 'vent', .91, x - back - .043, 1.68, .91, .64, .12);
    for (const y of [4.81, 7.92, 11.03]) box(glass, 'service-light', .37, x - back - .06, y, 2.45, 1.45, .15);
    if (accent) {
      const label = address ? 'A 01-05' : 'OFFICE PARK ' + (z < 1498 ? 'B' : 'A');
      put3DText({ put: (mat, geo) => put(mat, geo, 'address') },
        letters, label, x - 1.795, 3.37, z, -1, 0, .32, .064, fid, .105, .043);
    }

    const parking = CUTS.some(([start, stop]) => z0 >= start && z1 <= stop);
    const edge = sidewalkX(z), kerb = x - 2.55;
    registerParcelExclusion(ctx, (edge + x) / 2, z, (x - edge) / 2, w / 2, 0, 'thamrin-ruko');
    slab(parking ? asphalt : stone, [[sidewalkX(z0), z0], [kerb, z0], [kerb, z1], [sidewalkX(z1), z1]],
      PLINTH_EMBED_Y, parking ? PARK : WALK, parking ? 'forecourt' : 'landing');
    box(granite, 'arcade-walk', 0, .94, PLINTH_EMBED_Y, w, WALK - PLINTH_EMBED_Y, 3.22);
    box(grey, 'drain', 0, 2.44, WALK - .02, w - .08, .032, .118);
    if (parking) {
      // Front wheels face a stop before the drain; leave the sheltered
      // walk unobstructed across tenancies. Occupancy is illustrative.
      const run = x - edge - 2.55;
      for (const u of [-w / 2 + .06, 0, w / 2 - .06]) {
        box(white, 'stall-line', u, 2.55 + run / 2, PARK - .01, .065, .028, run - .38);
      }
      for (const s of [-1, 1]) {
        const u = s * w / 4;
        box(concrete, 'stop', u, 2.89, PARK - .02, 1.52, .165, .22);
        if ((Math.round(z * 4) + s) % 5 < 3) parkVehicle(ctx, x - 2.55 - run / 2, z + u,
          s === 1 ? 0 : Math.PI, PARK, 'car');
      }
    } else {
      // One planted seat wall per landing, tucked to a party line and
      // offset from the door. Use the city's streamed vegetation assets.
      const u = side * (w / 2 - .89), v = x - edge - 2.33;
      box(concrete, 'planter', u, v, WALK - .01, 1.19, .39, 3.72);
      box(wood, 'seat', u - side * .48, v, WALK + .38, .46, .105, 3.35);
      for (const offset of [-1.17, -.39, .39, 1.17]) {
        shrubs.push([x - v + offset, WALK + .38, z + u + side * .15, 0, .76, .7, .68, .19, .36, .14, 'shrubPucuk']);
      }
    }
    if (id === 'w849812154') {
      // Clear, shared 4 m slot. Its east end meets the podium's pedestrian
      // crossing over w1064237922; its west end joins the public sidewalk.
      slab(granite, [[sidewalkX(1496), 1496], [x, 1496], [-1232, 1496.5],
        [-1232, 1500], [sidewalkX(1500), 1500]], PLINTH_EMBED_Y, WALK, 'passage');
      registerParcelExclusion(ctx, -1244.85, 1498.25, 12.85, 1.75, 0, 'thamrin-ruko-link');
    }
  });
  if (shrubs.length) ctx.streetStreamer?.enqueueShrubs?.('thamrin-office-park', shrubs);
}
