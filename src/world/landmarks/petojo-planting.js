import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';

// Stage-1 West can run after inBld()/roadNear() lost their boot caches. Read only
// local footprint rings and use the existing Tomang road grid for intersecting arms.
export function petojoOccupancy({ REC, Qd, pts2 }) {
  const rings = [];
  for (const b of REC?.b || []) {
    const a = b.r?.[0];
    if (!a || a.length < 6) continue;
    const x = a[0] * Qd, z = a[1] * Qd;
    if (x < -1600 || x > -965 || z < -1450 || z > -790) continue;
    const p = pts2(a), xs = p.map(v => v[0]), zs = p.map(v => v[1]);
    rings.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), p, b.id]);
  }
  return (x, z, pad, garden = false) => {
    for (const b of rings) {
      if (x < b[0]-pad || x > b[1]+pad || z < b[2]-pad || z > b[3]+pad) continue;
      // 795 is a mapped front apron. Permit only the owned planted strip;
      // keep the carport half, the rear house and every other ring solid.
      if (garden && b[5]==='w501940795' && pointInRing(x,z,b[4])) continue;
      if (pointInRing(x, z, b[4]) || distToRingBoundary(x, z, b[4]) < pad) return true;
    }
    return false;
  };
}

// West mounts after the boot planter queue is gone. Keep placement local;
// the shared wind/atlas renderers own geometry, visibility and final vetoes.
export function petojoPlanting(ctx, owner, occupied = petojoOccupancy(ctx)) {
  const rows = [];
  function shrub([x,z], y, width, height, kind, garden = false) {
    if (occupied(x,z,width,garden)) return;
    const phase = ctx.hj?.(z,x) ?? 0.5;
    const tint = kind === 'shrubBloom' ? [0.83,0.32,0.46] :
      [0.16+0.05*phase,0.46+0.10*phase,0.16+0.04*phase];
    rows.push([x,y,z,phase*Math.PI*2,width,height,width,...tint,kind]);
  }
  function tree([x,z], y, species, maxScale) {
    const trees = (ctx.state ||= {}).EXTRA_TREES ||= [];
    if (trees.some(t => t && Math.hypot(t[0]-x,t[1]-z)<1.5)) return;
    // Limit actual GPU scale at tight sites; do not defeat road/building
    // clearance by tagging a ground tree as elevated or protected.
    const unit = computeTreeInstanceScale(0,ctx.hj?.(x,z),1,false);
    trees.push([x,z,species,Math.min(1,maxScale/unit),0,2,y]);
  }
  return {tree, shrub, flush: () => ctx.streetStreamer?.enqueueShrubs?.(owner,rows) ?? 0};
}
