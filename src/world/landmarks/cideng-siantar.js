import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { siantarBanks } from '../vegetation/cideng-siantar-plan.js';
import { clearance } from './grogol-campus-plan.js';
import { petojoPlanting } from './petojo-planting.js';

const ZONE = {x:[-2300,-1820],z:[-1325,-1110]};
const WALK = {driveOnly:false,maxDist:16};

function bankClearance({REC,Qd,pts2}) {
  // West can mount after the boot occupancy grids have gone away. Use
  // atlas footprints and raw bridge alignments as well as the live grid.
  const nearby = a => {
    if (!a?.length) return false;
    let west=Infinity, east=-Infinity, north=Infinity, south=-Infinity;
    for (let i=0;i<a.length;i+=2) {
      const x=a[i]*Qd, z=a[i+1]*Qd;
      west=Math.min(west,x); east=Math.max(east,x);
      north=Math.min(north,z); south=Math.max(south,z);
      if (x>=-2340 && x<=-1780 && z>=-1365 && z<=-1070) return true;
    }
    return west<=-1780 && east>=-2340 && north<=-1070 && south>=-1365;
  };
  const lines=[], walls=[];
  for (const r of REC.r) if (nearby(r.p)) lines.push({l:pts2(r.p),w:r.w||4});
  for (const r of REC.l||[]) if (nearby(r.p)) lines.push({l:pts2(r.p),w:10});
  // A 2.1 m walk buffer plus a 1.5 m wet-bank buffer equals the terrain
  // engine's 3.6 m outer carve. Do not put roots down the concrete slope.
  for (const w of REC.w) if (nearby(w.p)) lines.push({l:pts2(w.p),w:(w.w||6)+3});
  for (const b of REC.b) if (nearby(b.r?.[0])) walls.push(pts2(b.r[0]));
  for (const a of REC.a) if (/^(pa|pi|pv|wa)$/.test(a.t) && nearby(a.r?.[0])) walls.push(pts2(a.r[0]));
  return clearance(lines,walls,ZONE);
}

export function placeCidengSiantar(ctx,channel) {
  const intel=getRoadCorridorIntel(ctx);
  if (!intel || channel?.id!=='w497608690' || !channel.w || !channel.p || channel.p.length<2) return;
  const bank=new ctx.PL(channel.p);
  const K=bankClearance(ctx);
  const occupied=(x,z,pad)=>K.road(x,z)<2.1+pad || K.bld(x,z)<1.2+pad ||
    intel.minGroundEdgeClearance(x,z,WALK)<2.1+pad || ctx.isInOpenWater?.(x,z,pad);
  const kit=petojoPlanting(ctx,'cideng-siantar-banks',occupied);
  for (const {edge,start,runs} of siantarBanks(bank,channel.w)) {
    for (const [j,[a,b]] of runs.entries()) {
      for (let t=a;t<=b;t+=1.03) {
        const [x,z,tx,tz]=edge.at(start+t);
        const phase=ctx.hj(x,z);
        const px=x+tz*(phase-.5)*.55,pz=z-tx*(phase-.5)*.55;
        const y=ctx.terrainH?.(px,pz) ?? ctx.terrain?.getGroundY(px,pz) ?? 0;
        if (y<-.02 || y>.65) continue;
        const fringe=t-a<2 || b-t<2;
        kit.shrub([px,pz],y+.04,.86+.18*phase,(fringe ? .36 : .58)+.12*phase,
          fringe?'shrubGrass':j===1?'shrubPalm':'shrub');
      }
    }
  }
  return kit.flush();
}
