import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { pacificArrivalReserve } from './pacific-frontage-plan.js';

// The access roads pass *under* these roofs; the PJU poles cannot. Collect
// the original concave rings in the existing road scan, before landmarks
// stream in. The north porte-cochère is a part in the canonical atlas.
const NORTH = 'w1244589746';
export function createPacificLampGuard(pts2) {
  const canopies = [];
  function register(record) {
    if (record.id !== NORTH && record.id !== 'w1505405302' && record.id !== 'w1506002548') return;
    if (record.r?.[0]?.length >= 6) canopies.push({ ring:pts2(record.r[0]), north:record.id === NORTH });
  }
  function blocks(lamp) {
    const x = lamp[0], z = lamp[1];
    if (x < -2032 || x > -1882 || z < 4407 || z > 4652) return false;
    // The south cantilever, shelter and access strips are site-built.
    if (pacificArrivalReserve(x, z, .22)) return true;
    for (const { ring, north } of canopies) {
      if (pointInRing(x,z,ring)) return true;
      const gap = distToRingBoundary(x,z,ring);
      if (gap <= .22) return true; // base radius and exact boundary contacts
      // Only the low pedestrian fixture can strike a side fascia (6.45m).
      // At the north lobby the parapet rises to 9m. Sweep the full 1.76m
      // lamp arm only at those heights, in the actual instance direction.
      if (gap > 2 || (!north && lamp[4] <= .75)) continue;
      const dx = .22 * Math.cos(lamp[3]), dz = -.22 * Math.sin(lamp[3]);
      for (let i = 1; i <= 8; i++) {
        const px = x + i * dx, pz = z + i * dz;
        if (pointInRing(px,pz,ring) || distToRingBoundary(px,pz,ring) <= .20) return true;
      }
    }
    return false;
  }
  return { register, blocks };
}

// Ground scatter can enter the final pack through parking or occupancy-grid
// passes that never visit the roadside candidate filter. Keep authored beds,
// elevated planting, drainage and road geometry out of this check.
const RADII = {
  roadCar:2.50, car:2.50, roadMoto:1.08, moto:1.08, bench:1.04, planter:.70,
  bollard:.14, bin:.38, sign:.35, nameplate:.47, dirsign:.68, cabinet:.48,
  shrub:.60, shrubPucuk:.60, shrubPalm:.60, shrubBloom:.60, shrubGrass:.60,
};
export function clashesWithPacificArrival(unit, q) {
  const x=q[0], z=q[2];
  if (x < -2024 || x > -1887 || z < 4535 || z > 4655 || q[1] >= 1) return false;
  const radius = RADII[unit];
  return radius !== undefined && pacificArrivalReserve(x, z, radius * Math.max(q[4], q[6]));
}
