// Pedestrian landings on the service drives only. Anchors are inferred from
// the two footway endpoints east of the hall and the DAMRI concourse west.
const TRANSFERS = {
  w557219812:[[369.41,-777.65,386,-782.5],[386.45,-722.74,397,-720.5]],
  w201183557:[[315.24,-775.46,309.65,-773.75]],
  w201183598:[[297.52,-772.70,302.65,-772.5]],
};
export function gambirTransfers(rd) {
  const {r,pl}=rd;
  if (r.c!=='service'||r.y||r.underpass||!TRANSFERS[r.id]||r.w>4) return [];
  const list=[];
  for (const [x,z,X,Z] of TRANSFERS[r.id]) {
    let best=.65, at;
    for (let j=1;j<pl.p.length;j++) {
      const [a,b]=pl.p[j-1], [A,B]=pl.p[j], dx=A-a,dz=B-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
      const dist=Math.hypot(x-a-t*dx,z-b-t*dz);
      if(dist<best) { best=dist; at=pl.c[j-1]+t*(pl.c[j]-pl.c[j-1]); }
    }
    if(at>2 && at<pl.L-2) list.push({at,end:[X,Z]});
  }
  return list;
}
export function gambirStationKerbs(rd) {
  if(!TRANSFERS[rd.r.id])return;
  return gambirTransfers(rd).map(({at})=>[at-1.94,at+1.94,true]);
}

