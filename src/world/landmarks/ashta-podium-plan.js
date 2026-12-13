// Local ASHTA podium coordinates, metres. A record is not removed merely
// because its centroid falls inside a rectangle. Every vertex must belong
// to that named part, and the owner must be present at the expected location.
export const ASHTA_FRONT = Object.freeze({ cx: -2284, cz: 4992, ang: .20 });
const c=Math.cos(ASHTA_FRONT.ang), s=Math.sin(ASHTA_FRONT.ang);
// One basis for ground coverage, the actual slabs and sibling separation.
// Upper gallery cantilevers and the open plaza are not building footprints.
export const ASHTA_BASES = Object.freeze({
  syn_ashta_north: Object.freeze({width:45.6, v0:-15, v1:15}),
  syn_ashta_conn: Object.freeze({width:20.4, v0:13.32, v1:63.05}),
});
export function ashtaBaseRing({width,v0,v1}) {
  const {cx,cz}=ASHTA_FRONT, u=width/2;
  return [[-u,v0],[u,v0],[u,v1],[-u,v1]]
    .map(([x,z])=>[cx+c*x-s*z,cz+s*x+c*z]);
}
const host = 'w498714775';
const owns = Object.freeze({
  ov_141572984a: [-11.8,11.8,-30,12], // north entrance canopy / covered porch
  ov_93b169b7d1: [-21.3,21.3,-13.3,13.3], // north retail floor
  ov_62a76863b4: [-10.12,10.12,16,61], // shared lower retail arcade
});
function inside(record, pts2, [u0,u1,v0,v1]) {
  if (!record?.r?.[0] || record.r.length !== 1) return false;
  const wall=pts2(record.r[0]);
  return wall.length>=3 && wall.every(([x,z])=>{
    const dx=x-ASHTA_FRONT.cx,dz=z-ASHTA_FRONT.cz;
    const u=c*dx+s*dz,v=-s*dx+c*dz;
    return u>=u0 && u<=u1 && v>=v0 && v<=v1;
  });
}

export function ashtaOverlaps(buildings, pts2) {
  let loaded;
  return r => {
    if (!Object.hasOwn(owns,r.id) || r.lm || r.n || !inside(r,pts2,owns[r.id])) return false;
    // Lazy and local: no full atlas scan on maps without these three records.
    if (loaded===undefined) {
      const owner=buildings.find(b=>b.id===host);
      loaded=!owner?._skipOverlap && inside(owner,pts2,[-10,24,62,109]);
    }
    return loaded;
  };
}
