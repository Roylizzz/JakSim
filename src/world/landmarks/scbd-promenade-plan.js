// SCBD Park Lots 6–8. Local metres, as quantised by the JakSim atlas. Keep
// this small: the service-stall producer runs before the South landmark kit.
// Source centre lines, not replacement roads (z increases to the south).
const west = z => z <= 4813 ? -1969 - (z - 4753.5) * 2 / 59.5
  : -1971 - (z - 4813) * 1.5 / 89;
const east = z => z < 4757.5 ? -1962 + Math.max(0, z - 4756) / 3
  : z <= 4813.5 ? -1961.5 - (z - 4757.5) / 56 : -1962.5 - (z - 4813.5) * 1.5 / 89;
export const parkSpine = z => [west(z), east(z)];
const cross = x => 4813 + (x + 1971) * 2.5 / 61.5;

const paths = [];
// Approach from the outer tread/landing to the nearest edge of a real
// footway. For skewed fronts shear the toe (not the whole building).
function apron(host, way, axis, along, width, from, to, y, endY = .247, skew = 0) {
  const section = d => {
    const p = along + d;
    const at = from + d * skew;
    const point = (q, h) => axis === 'x' ? [q, h, p] : [p, h, q];
    return [point(at, y), point(to(p), endY)];
  };
  const [a,b] = section(-width/2), [d,c] = section(width/2);
  const xs = [a,b,c,d].map(p=>p[0]), zs = [a,b,c,d].map(p=>p[2]);
  paths.push({ host, way, corners:[a,b,c,d], bounds:[
    Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs),
  ] });
}

const left = z => west(z) - .92, right = z => east(z) + .92;
const alva = 'w228375703';
const lane = z => -2028 - (4797 - z) / 43.5 + 1.78;
apron(alva, 'w1244186474', 'x',4779.5,3.8,-2023.47,lane,.221,.286,-1/96);
apron(alva, 'w1244186474', 'x',4794.5,3.4,-2025.31,lane,.266,.286,-1/96);
apron(alva, 'w777631607', 'x',4783,4,-1976.75,left,.221,.247,-1/48);
apron(alva, 'w453679029', 'z',-1992,3.96,4807.59,x=>cross(x)-.92,.221,.247,1/90);

// The public faces of the eastern sheds have three and two actual door
// bays respectively. The two rows further south use the *short* ends.
for (const z of [4762+47/6,4785.5,4809-47/6])
  apron('w228375704','w777631605','x',z,3.96,-1957.75,right,.146);
// Lot 6C-01: the eastern bakery porch is distinct from those three
// west-facing doors. Continue the ramp to the edge of the service lane.
apron('w228375704','w1244186473','x',4796.75,4.36,-1898.574,
  z=>-1894-(z-4756)*1.5/56-1.78,.158,.247,.5/47.5);
for (const z of [4825.75,4836.25])
  apron('w1047093428','w557560308','x',z,3.96,-1958.75,right,.146);
for (const [id,x,z,skew] of [
  ['w498977780',-1974.5,4828.75,0], ['w557560305',-1980,4843.5,0],
  ['w557560306',-1980.5,4858.5,0], ['w557560303',-1980.25,4874.5,-.05],
  ['w528667328',-1980.5,4888.5,0],
]) apron(id,'w777631607','x',z,3.15,x+.75,left,.146,.247,skew);
for (const [id,x,z,skew] of [
  ['w498977778',-1960.5,4857.75,0], ['w528667329',-1961.25,4874.75,-.5/11.5],
  ['w528667396',-1961,4888.75,0],
]) {
  // At the tight skewed shop the path starts within 0.5 m of the stair.
  // Return flush at its upper step rather than compress a slope into that gap.
  const flush = id==='w528667329';
  apron(id,'w557560308','x',z,3.15,x-(flush ? .38:.75),right,flush ? .237:.146,.247,skew);
}
apron('w528667395','w557560308','x',4846.25,2.34,-1953.57,right,.239,.247,-.5/4.5);
apron('w498977779','w453679029','z',-2017.56,3.06,4821.40,x=>cross(x)+.92,.136,.247,1/19);
apron('w528667325','w453680652','z',-2015.08,6.78,4986.18,
  x=>4989.5+(x+2019)/96-1.78,.184,.286,1/60);
export const PARK_APPROACHES = paths;
export const PARK_WALK_BOUNDS = [
  ...paths.map(p=>p.bounds),
  [-1973.55,-1960.45,4755.6,4898.9], // two public walks + furnished centre
  [-1972.52,-1969.01,4991.8,5029.5], // w1244186466 only, no paved parcel
];

// Only those perpendicular 4.3 x 2.9 service bays that would block a link.
// The other side of the road and adjacent bays retain the old rules.
const mouths = {
  // Habitat: narrow one-way connector, not a parking aisle. Projected
  // stalls on either flank cover the Eastway sidewalk, tapered landings
  // or the planted returns. Keep the neighbouring parking area untouched.
  w1244186485: [[-1955,-1910,4660.5,4683]],
  // Protect the bakery landing and paired pots, only on its own side.
  w1244186473: [[-1900.8,-1896.6,4790.82,4802.66]],
  w1244186474: paths.filter(p=>p.way==='w1244186474').map(p=>p.bounds),
  w453680652: [paths.find(p=>p.host==='w528667325').bounds, PARK_WALK_BOUNDS.at(-1)],
  w453679030: [[-1970.15,-1969,4755.25,4759]],
  w453679032: [[-1969,-1960.4,4755.25,4759]],
  w1244186476: [[-1973.55,-1962.8,4897,4900.4]],
  w557560307: [[-2032.5,-2025,4809.4,4812]],
};
export function blocksParkApproach(way, x, z, tx, tz) {
  const gates = mouths[way];
  if (!gates) return false;
  const dx = Math.abs(tx)*1.45 + Math.abs(tz)*2.35;
  const dz = Math.abs(tz)*1.45 + Math.abs(tx)*2.35;
  return gates.some(([x0,x1,z0,z1])=>x+dx>x0 && x-dx<x1 && z+dz>z0 && z-dz<z1);
}
