// Paired with the south-side civic approaches on Jalan Tanah Abang I.
// Entries projected onto the *runtime* fillet; widths and centres inferred,
// not survey data. Never cut a road where the mapped centreline has moved.
export const GAMBIR_FRONTAGE = 'w1109106083';
const GATES = [
  [-934.5, -1455.63, 5],    // Kecamatan
  [-905.44, -1444.18, 5.6], // Puskesmas
  [-882.1, -1434.95, 4.2],  // shared drive
  [-859, -1425.8, 4.2],     // east court
];

export function gambirGates({r,pl}) {
  if (r.id !== GAMBIR_FRONTAGE || r.y || r.underpass || r.c !== 'tertiary') return [];
  const gates = [];
  for (const [x,z,w] of GATES) {
    let best = 1, at;
    for (let i=1; i<pl.p.length; i++) {
      const [ax,az] = pl.p[i-1], [bx,bz] = pl.p[i];
      if (bx<=ax || x<ax-1 || x>bx+1) continue;
      const dx=bx-ax, dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      const d=Math.hypot(x-ax-t*dx,z-az-t*dz);
      if (d<best) { best=d; at=pl.c[i-1]+t*(pl.c[i]-pl.c[i-1]); }
    }
    if (at!==undefined) gates.push([at-w/2,at+w/2]);
  }
  return gates;
}

// Split only segments the global kerb pass would have emitted. Never bridge
// its nulls (junctions), nor alter swPts, road topology, paint or traffic.
export function cutGambirKerb(pts,rd,side) {
  if (side!==-1 || rd.r.id!==GAMBIR_FRONTAGE) return pts;
  let out=pts;
  for (const [lo,hi] of gambirGates(rd)) {
    const next=[];
    let prev=null;
    for (const p of out) {
      if (prev && p) {
        if (prev[4]===lo && p[4]===hi) next.push(null);
        for (const s of [lo,hi]) if (prev[4]<s && s<p[4]) {
          const t=(s-prev[4])/(p[4]-prev[4]);
          if (s===hi) next.push(null);
          next.push(prev.map((v,i)=>v+t*(p[i]-v)));
          if (s===lo) next.push(null);
        }
      }
      next.push(p && p[4]>lo && p[4]<hi ? null : p);
      prev=p;
    }
    out=next;
  }
  return out;
}
