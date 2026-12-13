// Shared seams (metres in world XZ). These are construction anchors, not
// surveyed door locations. The three drives and Eastway belong to roads.
const X = -1955.4, Z = 4631;
export const PP_SOUTH_ENTRY = {
  origin: [X, Z], width: 6.2, threshold: .27, curb: [X, 4648.61], curbY: .276,
  shuttleX: -1976.5, shelter: [-1970.4, 4645.66, 0],
  arcade: [X - 37, X + 44.5, Z + 5.58, Z + 7.62],
};
export const PP_SIDE_LANDINGS = {
  westX: -2018.99, eastX: -1892.29, z: 4549, offset: 4.34, halfWidth: 1.91, y: .276,
};

const e = PP_SOUTH_ENTRY, s = PP_SIDE_LANDINGS;
const [left, right, back, front] = e.arcade;
const walkE = X + e.width/2, walkW = X - e.width/2;
// Landings include the last apron up to the one-way kerb. Do not mint
// another crossing or reserve the parallel Eastway carriageway.
export function pacificPedestrianClear(x,z,padding=0) {
  if (z >= Z-padding && z <= 4651.1+padding) {
    if (x >= walkW-padding && x <= walkE+padding) return true;
    if (x >= left-padding && x <= right+padding && z >= back-padding && z <= front+padding) return true;
    if (x >= e.shuttleX-padding && x < walkW && z >= e.shelter[1]+1.2-padding) return true;
  }
  // Preserve the mapped steps / east crossing (w760209976).
  if (Math.abs(z-4567) <= 1.85+padding && x >= -1900.5-padding && x <= -1859.65+padding) return true;
  const dz = Math.abs(z-s.z);
  if (dz > 9.44+padding) return false;
  const west = x >= s.westX-1.25-padding && x <= -2010.5+padding;
  const east = x >= -1900.78-padding && x <= s.eastX+1.25+padding;
  // The recess between the two railings is a bed, not a third door.
  return (west && x >= -2014.415-padding) || (east && x <= -1896.865+padding) ||
    ((west || east) && Math.abs(dz-s.offset) <= s.halfWidth+padding);
}

// Both planting passes and generic furniture share this ownership mask.
// Keep low planting, its seating, the sign blade and the shelter clear of
// random trunks; leave the unclaimed street flanks available for mature trees.
export function pacificArrivalReserve(x,z,padding=0) {
  return pacificPedestrianClear(x,z,padding) ||
    (x >= X-24.6-padding && x <= X+24.1+padding && z >= Z-padding && z <= e.curb[1]+padding) ||
    (z >= 4539.5-padding && z <= 4559+padding &&
      ((x >= -2020.1-padding && x <= -2010.5+padding) || (x >= -1900.78-padding && x <= -1891.25+padding)));
}
