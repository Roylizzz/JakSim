import { theresiaEdge, theresiaBendWalk } from '../streetscape/theresia-edge.js';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { resolveTreeBuildingClearance } from '../vegetation/tree-clearance.js';
import { civicKit } from './civic-kit.js';

// Public street only. OSM / JKP7 geometry, Aug 2024 view of the curved corner:
// https://id.wikipedia.org/wiki/Berkas:Nampak_Jauh_Gereja_Santa_Theresia_-_Paroki_Menteng.jpg
// The junction has grey paving, tactile returns and black/white kerbs. The
// latter, lane markings, PJU and outer channel lids have native owners.
// DKI: west Salim tactile upgrades; 2.83 m is a corridor MEAN, not an
// instruction to widen through houses. Stay within the atlas reservation.
// https://pusat.jakarta.go.id/index.php/berita/general/perekonomian-dan-pembangunan/pemkot-jakpus-tinjau-hasil-revitalisasi-tiga-trotoar-di-menteng
// https://pusat.jakarta.go.id/revamp/berita/general/perekonomian-dan-pembangunan/terapkan-standar-aksesibilitas-sudin-bina-marga-jakpus-revitalisasi-tiga-trotoar-di-menteng
// Esri imagery (2025-07-21, 19/271173..177/417718..722): near-continuous
// shade over Salim & Gereja, a cluster at the Lombok bend. Species, seams
// and offsets are inferred; no extrapolated zebra, sign, gate or driveway.

function wallDistance(ctx) {
  const walls = [];
  for (const b of ctx.REC.b) {
    const p = b.r?.[0];
    if (!p || p[0]*ctx.Qd < -439 || p[0]*ctx.Qd > 158 ||
        p[1]*ctx.Qd < 379 || p[1]*ctx.Qd > 945) continue;
    const ring = ctx.pts2(p);
    const xs = ring.map(v => v[0]), zs = ring.map(v => v[1]);
    walls.push({ring, x0:Math.min(...xs)-7, x1:Math.max(...xs)+7, z0:Math.min(...zs)-7, z1:Math.max(...zs)+7});
  }
  return (x,z) => {
    let d=Infinity;
    for (const w of walls) {
      if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue;
      if (pointInRing(x,z,w.ring)) return 0;
      d=Math.min(d,distToRingBoundary(x,z,w.ring));
    }
    return d;
  };
}

const all = {driveOnly:false,maxDist:6};

export function addTheresiaStreets(ctx) {
  const {LMK,LK,ROADS,roadIntel}=ctx;
  if (!roadIntel || !ROADS || !ctx.REC?.b?.length) return;
  const edges=ROADS.filter(({r,pl})=> !r.y && !r.underpass && !r._noSw && r.w &&
    (theresiaEdge(r.id,...pl.p[0]) || theresiaEdge(r.id,...pl.p.at(-1))));
  if (!edges.length) return;
  const wall=wallDistance(ctx);
  const {tones,deck,pave}=civicKit(ctx);
  const queued=(ctx.state ||= {}).EXTRA_TREES ||= [];
  const inArea=([x,z])=>x>=-340 && x<=68 && z>=510 && z<=810;
  const trunks=(ctx.TREES || []).filter(inArea).concat(queued.filter(inArea));
  const poles=(ctx.LAMPS || []).filter(inArea);
  const entries=ctx.theresiaSideEntrances || [];
  // Road dimensions are measured perpendicular to the final smoothed path,
  // independently on both sides. +1 = right when following the OSM way.
  for (const {r,pl} of edges) for (const side of [-1,1]) {
    const bend=theresiaBendWalk(r);
    const others={...all,excludeIds:new Set([r.id])};
    const at=(s,d)=>{
      const [x,z]=pl.at(s);
      const [ax,az]=pl.at(Math.max(0,s-1)), [bx,bz]=pl.at(Math.min(pl.L,s+1));
      const k=side*(r.w*.5+d)/(Math.hypot(bx-ax,bz-az)||1);
      return [x-k*(bz-az),z+k*(bx-ax)];
    };
    const batches=new Map();
    const face=(mat,a,b,c,d)=>{
      if (!batches.has(mat)) batches.set(mat,[]);
      batches.get(mat).push(...LK.quad(a,b,c,d));
    };
    const flush=()=>{
      for (const [mat,pts] of batches) LMK.put(mat,LK.tris(pts),-1);
      batches.clear();
    };
    // Start beyond the 27 cm curb; stop before the existing
    // outer drain. The bend has no separate lid pass; its base and
    // junction apron now use the same opt-in inside roads.js.
    const toe=.32, outer=bend ? 2.05 : 1.45;
    const steps=Math.ceil(pl.L/(bend ? .82 : 1.8));
    const station=i=>{
      const s=pl.L*i/steps, [x,z]=pl.at(s);
      const street=theresiaEdge(r.id,x,z);
      if (!street) return null;
      const [u,v]=at(s,(toe+outer)*.5), radius=(outer-toe)*.5;
      if (wall(u,v)<radius+.45 || roadIntel.minGroundEdgeClearance(u,v,others)<radius+1.5) return null;
      const [a,b]=at(s,toe);
      if (roadIntel.isOnGroundCarriageway(a,b,.21,all)) return null;
      return {street,s,x,z,point:(d,h=.269)=>{
        const [px,pz]=at(s,d);
        return [px,h,pz];
      }};
    };
    const foot=([x,,z])=>[x,-.15,z];
    const skirt=(a,b)=>side>0 ? face(deck,a,b,foot(b),foot(a)) : face(deck,b,a,foot(a),foot(b));
    const runs=Array.from({length:steps+1},(_,i)=>station(i));
    for (let i=1;i<=steps;i++) {
      const a=runs[i-1], b=runs[i];
      if (!a || !b) continue;
      const band=(mat,v,w,h=.269,k=.269)=>face(mat,a.point(v,h),b.point(v,h),b.point(w,k),a.point(w,k));
      // Neutral poured covers at Lombok. The photo supports yellow guides
      // at the public corner, NOT down every residential street.
      const guide=bend || (a.street==='gereja' && a.s<62 && side>0)
        || (a.street==='salim' && (side<0 || a.z<603));
      const stone=i%5===1 ? tones[2] : tones[0];
      if (guide) {
        const pad=(!runs[i-2] || !runs[i+1]) ? .23 : .14;
        band(stone,toe,.91-pad);
        band(ctx.spbuYel,.91-pad,.91,.269,.281);
        band(ctx.spbuYel,.91,.91+pad,.281,.269);
        band(stone,.91+pad,outer);
      } else {
        band(a.street==='lombok' ? pave : deck,toe,.56);
        band(stone,.56,outer);
      }
      const A=a.point(toe), B=b.point(toe), C=b.point(outer), D=a.point(outer);
      skirt(A,B); skirt(C,D);
      if (!runs[i-2]) skirt(D,A);
      if (!runs[i+1]) skirt(B,C);
      if (i%(a.street==='lombok' ? 14 : 32)===0) flush();
    }
    flush();

    // Plant only on the outer edge. Existing trees, lights, adjoining streets
    // and the public walking centre take precedence over canopy continuity.
    // No new poles/trees in the tight corner, which is already furnished.
    if (bend) continue;
    for (let s=side>0?13:17;s<pl.L-10;s+=8.8) {
      const [x,z]=at(s,1.91), street=theresiaEdge(r.id,x,z);
      if (!street || (street==='lombok' && (x< -253 || x> -151)) ||
          roadIntel.minGroundEdgeClearance(x,z,others)<5.5 ||
          roadIntel.minGroundEdgeClearance(x,z,all)<1.75 ||
          entries.some(e=>Math.hypot(e.x-x,e.z-z)<e.radius+.65) ||
          poles.some(([u,v])=>Math.hypot(u-x,v-z)<2.6) ||
          trunks.some(([u,v])=>Math.hypot(u-x,v-z)<6.8)) continue;
      const age=ctx.hj(x,z);
      const fit=resolveTreeBuildingClearance({
        sp:11, shr:.94, hAge:age, signedDist:wall(x,z), seed:x*.7+z*.3,
      });
      if (fit.action==='drop') continue;
      const tree=[x,z,fit.sp,fit.shr,.8,2,.19];
      trunks.push(tree); queued.push(tree);
    }
  }
}
