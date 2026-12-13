// Istora Mandiri | OSM point records in public/data/osm-fusion.json.gz.
// Both compiled atlases omit subway-entrance POIs but retain the walking
// spurs. Use the actual point as the opening and extend AWAY from the
// footway: a stair roof centred on the point would close the walk.
// ref, node, connector, XZ of threshold, previous XZ, depth, half-width.
export const ISTORA_PORTALS = [
  ['A', 'n10121357663','w1263553288',-2172.44,4307.39,-2186.5,4316,12.5,2.08],
  ['B', 'n10121357658','w1263553286',-2105.25,4263.91,-2118,4272.5,12.5,2.08],
  ['C', 'n10121357662','w1263520678',-2141.19,4354.79,-2153.5,4363,12.5,2.08],
  ['D', 'n10121357661','w1263520676',-2006.07,4258.96,-1994.5,4249,10,2.08],
  ['AB','n10121357659','w1263553287',-2142.70,4287.66,-2131,4280.5,3.1,1.32],
  ['CD','n10121357660','w1263520677',-2110.25,4335.83,-2099,4329,3.1,1.58],
].map(([ref,node,id,x,z,ax,az,depth,hw])=>{
  const angle=Math.atan2(Math.round(z*2)/2-az,Math.round(x*2)/2-ax);
  const tx=Math.cos(angle),tz=Math.sin(angle);
  return {ref,node,id,x,z,angle,tx,tz,depth,hw,lift:ref.length===2,
    at:(u,v)=>[x+tx*u-tz*v,z+tz*u+tx*v]};
});

// A missing or realigned connection must not spawn a phantom canopy
// (nor erase unrelated trees). Leave both through walks and cycle lanes
// untouched, including the narrow northwest elbow by the accessible lift.
export function istoraApproach(roads) {
  const active=ISTORA_PORTALS.filter(p=>{
    const end=roads?.getRoad?.(p.id)?.pts?.at(-1);
    if (!end || Math.hypot(p.x-end[0],p.z-end[1])>.6) return false;
    const opts={driveOnly:false,excludeIds:new Set([p.id]),maxDist:5};
    for (let i=0;i<=8;i++) for (const v of [-p.hw,0,p.hw]) {
      if (roads.minGroundEdgeClearance(...p.at(i*p.depth/8,v),opts)<.06) return false;
    }
    return true;
  });
  function reserved(x,z,pad=0) {
    if(x< -2200 || x> -1980 || z<4230 || z>4380) return false;
    for(const p of active) {
      const dx=x-p.x, dz=z-p.z;
      const u=dx*p.tx+dz*p.tz, v=dz*p.tx-dx*p.tz;
      if(u>=-4-pad && u<=p.depth+pad && Math.abs(v)<p.hw+pad) return true;
      if(p.ref==='A' && u>=-11-pad && u<=10+pad && v>2-pad && v<5.6+pad) return true;
    }
    return false;
  }
  return {active,reserved};
}
