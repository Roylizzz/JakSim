import { createRoadCorridorIndex, samplePolylineAt } from '../road-corridor-intel.js';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale, effectiveCrownRadius } from '../vegetation/tree-clearance.js';

// DKI RTH II-7 rows 5,7,9,10 and World Imagery, see research note.
// Host, tangent side (+ = left), start/end station, shoulder to low
// planting, shoulder to tree centre, tree pitch. No fill in the wetland,
// no parking on the islands, and no invented commercial boards.
const runs = [
  ['w28229376', 1,23,106, 2.2, 8,9],     // inner west loop
  ['w28229376', 1,27, 86, 5,  17,11],
  ['w18757363',-1,48,192, 2.2, 6,9],     // wedge between the two ramps
  ['w1486028779',1,5, 53, 1.3, 4,8],
  ['w307011101',-1,10,123, 4.2, 8,10],  // Tentara Pelajar median
  ['w320140045',-1,12, 62, 1.8, 5,9],
  ['w736934494',1,10,160, 2.7, 6,11],   // west tree belt
  ['w28229340',1,10,147, 3.5, 5,10],    // Dipo frontage
  ['w320137101',1,12,115, 2.3, 7,8],    // inner east loop
  ['w320137101',1,21, 78, 5.6,13,9],
  ['w698801856',1, 6, 46, 2.2, 5,9],
  ['w28229175',1,163,402, 3.35,4.1,11], // Pejompongan south verge
  ['w1486028776',1,12, 58, 1.4,2.8,9],
  ['w28875590',-1,32,206, 3.6,4.1,13],
  ['w28875668',-1, 7, 55, 3.4,4.5,11]
];

export function plantSlipiVerge(ctx) {
  const index=ctx.roadIntel;
  if(!index?.getRoad || !index.getRoad('w320137099') || !ctx.slipiWalks)return;
  // The ground index omits flyovers by design. Reserve the full envelope
  // of their decks and every foot crossing, including the unpainted ones.
  const reserve=[];
  for(const id of ['w28799344','w28799347','w723926368','w1288609441','w514077531','w518966610']){
    const rd=index.getRoad(id);
    if(!rd)return;
    reserve.push({id,pts:rd.pts,w:rd.w+1.25,c:'trunk'});
  }
  for(const {pl,w} of ctx.WORLD_ANCHORS?.crosswalks||[]){
    if(pl?.p.some(([x,z])=>x>-3150&&x< -2520&&z>1990&&z<2440))
      reserve.push({pts:pl.p,w:w+2.5,c:'footway'});
  }
  const clearance=createRoadCorridorIndex(reserve), all={driveOnly:false,maxDist:12};
  const trees=[],shrubs=[];
  const prior=(ctx.state.EXTRA_TREES ||= []).filter(([x,z])=>x> -3170&&x< -2500&&z>1970&&z<2460);
  // Early hydration can already have released the street-furniture grid.
  // Keep a temporary local footprint check for a late camera visit.
  const local=[];
  for(const ring of ctx.OCC||[]){
    if(!ring?.length || ring[0][0]< -3430 || ring[0][0]> -2200 ||
       ring[0][1]<1720 || ring[0][1]>2760)continue;
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const [x,z] of ring){
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
    }
    local.push({ring,x0,x1,z0,z1});
  }
  const occupied=(x,z,pad)=>ctx.inBld?.(x,z,pad)||local.some(b=>
    x>b.x0-pad&&x<b.x1+pad&&z>b.z0-pad&&z<b.z1+pad&&
    (pointInRing(x,z,b.ring)||distToRingBoundary(x,z,b.ring)<pad));
  const open=(x,z,pad)=>!index.isOnGroundCarriageway(x,z,pad,all)
      && !ctx.isInOpenWater?.(x,z,pad)&&!occupied(x,z,pad);
  for(const [id,side,from,to,rim,deep,pitch] of runs){
    const rd=index.getRoad(id);
    if(!rd||rd.y||rd.underpass)continue;
    let next=from+2;
    const n=Math.floor((Math.min(rd.totalLen-1,to)-from)/1.4);
    for(let i=0;i<n;i++){
      const s=from+1.4*i,{x,z,tx,tz}=samplePolylineAt(rd.pts,rd.cumLen,s);
      const f=Math.sin(i*.62+from),angle=Math.atan2(-tz,tx);
      const o=(rd.hw+rim+.23*f)*side;
      const sx=x+tz*o,sz=z-tx*o;
      if(i%14<11&&open(sx,sz,1.22) && index.minGroundEdgeClearance(sx,sz)>1.97 &&
         clearance.minGroundEdgeClearance(sx,sz,all)>1.4 &&
         !shrubs.some(([a,,b])=>(sx-a)**2+(sz-b)**2<1.24)){
        shrubs.push([sx,.16,sz,angle,1.38,.60+.12*f,1.18,.18+.02*f,.43+.045*f,.15,
          i%9<4?'shrubPucuk':'shrub']);
      }
      if(s<next)continue;
      const off=(rd.hw+deep+.56*f)*side, px=x+tz*off, pz=z-tx*off;
      if(!open(px,pz,1.9) || index.minGroundEdgeClearance(px,pz)<3.1 ||
        prior.some(([a,b])=>(px-a)**2+(pz-b)**2<36))continue;
      const sp=deep<5?i%3===0?2:11:[0,7,11,8][i%4];
      const age=(deep<5?.48:.78)+.12*f;
      const radius=effectiveCrownRadius(sp,computeTreeInstanceScale(0,ctx.hj?.(px,pz)??.5,age))+.6;
      if(clearance.minGroundEdgeClearance(px,pz,all)<radius||occupied(px,pz,radius))continue;
      // Native tuple: species, scale, trunk setback (metres), protection mode.
      const tree=[px,pz,sp,age,1.1,2];
      prior.push(tree);
      trees.push(tree);
      next=s+pitch+f;
    }
  }
  ctx.state.EXTRA_TREES.push(...trees);
  if(ctx.streetStreamer?.enqueueShrubs){
    for(let i=0;i<shrubs.length;i+=256)
      ctx.streetStreamer.enqueueShrubs('slipi-verges-'+i/256,shrubs.slice(i,i+256));
  }else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  return {trees,shrubs};
}
