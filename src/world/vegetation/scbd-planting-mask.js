// Data-only ownership shared by the boot tree pass, site kit and deferred
// garden planner. Do not import the South landmark bundle at boot.
const POCKETS = new Set([
  'w943460503','w943460504','w943460505','w943460506', // Bundaran approaches, NOT its fountain
  'w943460509','w943460510','w943460511',              // Equity, PCP and Lot 17 forks
  'w943464127','w943464128',                           // 18 Parc Place teardrop and splitter
]);

export function scbdPlantingMask(ctx) {
  const pockets = new Map();
  for (const a of ctx.REC.a || []) {
    if (!POCKETS.has(a.id) || a.t !== 'gd' || !a.r?.[0]?.length) continue;
    const ring = ctx.pts2(a.r[0]);
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    pockets.set(a.id,{ring, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)});
  }
  // The habitat podium has paths, roofs and a two-lobed pond missing from
  // OSM. Avoid auto-populating the whole parent park polygon as a lawn.
  const habitat = (x,z) => x >= -2027 && x <= -1895 && z >= 4677 && z <= 4745;
  const frontage = (x,z) => {
    if (z >= 5020 && z < 5095) {
      const eastEdge = -1891.1 - 0.596*(z-5020);
      return x > eastEdge-4.4 && x < eastEdge+2.5;
    }
    return z >= 5115 && z <= 5196 && x >= -1954.7 && x <= -1948.2;
  };
  function owns(x,z) {
    if (x < -2360 || x > -1885 || z < 4677 || z > 5196) return false;
    if (frontage(x,z) || habitat(x,z)) return true;
    // Motoplex w528667326: NE glass apron. Preserve the side trees.
    if (x > -2001 && x < -1985 && z > 5004 && z < 5023) {
      const dx=x+1995.5, dz=z-5015.25;
      const off=dx*0.852-dz*0.524, tangent=dx*0.524+dz*0.852;
      if (off>=0 && off<=6 && Math.abs(tangent)<8) return true;
    }
    for (const p of pockets.values()) {
      if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && ctx.inRing(x,z,p.ring)) return true;
    }
    return false;
  }
  return {pockets, habitat, frontage, owns};
}
