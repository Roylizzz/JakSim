// May 2025: low, broken vegetation behind the tiled refuge. See
// docs/research/scbd-westway-refuge.md. U follows the walking axis;
// V points INTO the long island, away from Gatot Subroto's traffic.
export function westwayRefuge(roads) {
  const a=roads?.getRoad?.('w652553883')?.pts?.find(([x,z])=>Math.hypot(x+1411.5,z-4406)<.6);
  const b=roads?.getRoad?.('w652553884')?.pts?.find(([x,z])=>Math.hypot(x+1401,z-4421.5)<.6);
  if (!a || !b || !roads.getRoad('w652553885')) return null;
  const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const tx=(b[0]-a[0])/span, tz=(b[1]-a[1])/span;
  return {
    at:(u,v)=>[a[0]+tx*u-tz*v,a[1]+tz*u+tx*v],
    blocksFurniture(x,z,pad=.5) {
      if (x< -1413 || x> -1398 || z<4406 || z>4423) return false;
      const dx=x-a[0],dz=z-a[1],u=dx*tx+dz*tz,v=dz*tx-dx*tz;
      return u>=3.8-pad && u<=14.42+pad && Math.abs(v)<1.9+pad;
    },
    clearOfTrees(x,z) {
      if (x< -1425 || x> -1397 || z<4405 || z>4435) return false;
      const dx=x-a[0],dz=z-a[1],u=dx*tx+dz*tz,v=dz*tx-dx*tz;
      // Retain the western mature centre; just protect the crossing
      // envelope and the low approach bed, including the tactile edges.
      return u>=3.6 && u<=span-4 && v>=-2.6 && v<=16.1;
    },
  };
}

export function placeWestwayBed(ctx) {
  const roads=ctx.roadIntel;
  const patch=westwayRefuge(roads);
  if (!patch || !ctx.streetStreamer?.enqueueShrubs) return 0;
  const opts={driveOnly:false,maxDist:10};
  const rows=[];
  // Preserve at least 4.20 m from the axis to the outside of any foliage.
  // Keep all heads low near the crossing and leave the centre for drainage.
  for(const [u,start,count] of [[7.5,5.2,6],[8.4,5.7,8],[9.3,6.1,4],[10.2,9.4,6],[11.1,10.1,5]]) {
    for(let i=0;i<count;i++){
      const v=start+i*.98, [x,z]=patch.at(u,v);
      if(roads.minGroundEdgeClearance(x,z,opts)<3 || ctx.isInOpenWater?.(x,z,1)) continue;
      const seed=ctx.hj(x,z);
      const edge=u===7.5||u===11.1;
      const color=edge?[.26,.47,.14]:[.135,.34,.11];
      const y=(ctx.terrainH?.(x,z)??0)+.09;
      rows.push([x,y,z,seed*6.28,.87,.31+seed*.1+(edge?0:.11),.86,...color,edge?'shrubGrass':'shrub']);
    }
  }
  return rows.length ? ctx.streetStreamer.enqueueShrubs('scbd-westway-refuge',rows) : 0;
}
