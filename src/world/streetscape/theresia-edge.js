// The public corner continues around this one at-grade slip. Never opt
// other tertiary_link ramps into a pedestrian surface by class alone.
export const THERESIA_BEND = 'w18563769';
export const theresiaBendWalk = r => r.id===THERESIA_BEND && r.c==='tertiary_link' && !r.y && !r.underpass;

// Right of way adjacent to the Theresia block only. Sample the live
// centreline, not world-axis strips through the adjoining parcels.
export function theresiaEdge(id, x, z) {
  switch (id) {
    case THERESIA_BEND: return 'bend';
    case 'w749324782': return 'salim';
    case 'w18070225': return z <= 784 ? 'salim' : null;
    case 'w745178523': return z <= 790 ? 'gereja' : null;
    case 'w540373989': return z <= 798 ? 'lombok' : null;
    case 'w31602554': return x >= -327 ? 'lombok' : null;
    default: return null;
  }
}
