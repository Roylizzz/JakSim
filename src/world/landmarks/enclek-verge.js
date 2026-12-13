import { petojoOccupancy, petojoPlanting } from './petojo-planting.js';
import { GROUND } from './paspampres-site-plan.js';

// Southern Petojo Enclek XIV, June–July 2024: painted kerb, block course,
// repaired 25 cm channel, lids and ornamental planting. These are corridor
// references, NOT measurements of individual lids, pots or mural endpoints.
// https://www.antaranews.com/berita/4177950/penataan-kawasan-unggulan-di-petojo-selatan-rampung-pekan-ini
// https://m.beritajakarta.id/en/read/55357/next-week-sheet-pile-repairs-on-jalan-petojo-enclek-xiv-completed
const WAY = 'w28934604';
const WALL = 1.83, KERB = .27, WALK = 1.34, LID = WALK + .25;

// Both atlases end at the same turn into Kober V but split XIV differently.
// Interpolate the actual mitered ribbon, not the tangent at a nearby building.
// d measures metres from the asphalt; the fork and its return stay open.
export function enclekVergePlan(ctx) {
  const road = ctx.ROADS?.find(({ r }) => r.id === WAY && !r.y && !r.underpass && !r.tn);
  if (!road) return null;
  const { pl, r, y0 } = road;
  const end = pl.p.at(-1);
  if (Math.hypot(end[0]+1090,end[1]+1100.5)>2 || !(r.w>0) || pl.L<42) return null;
  const normals = pl.normals(), start = pl.L-39.5, stop = pl.L-6.5;
  const stations = [start, ...pl.c.filter(s => s>start && s<stop), stop];
  const at = s => {
    const i = pl.c.findIndex(c => c >= s);
    const t = (s-pl.c[i-1])/(pl.c[i]-pl.c[i-1]);
    const [x,z] = pl.at(s);
    const n = normals[i-1].map((a,j) => a + t*(normals[i][j]-a));
    return (d,y) => [x-(r.w/2+d)*n[0],y,z-(r.w/2+d)*n[1]];
  };
  const wall = stations.map(s => { const [x,,z]=at(s)(WALL,0); return [x,z]; });
  if (wall.some(([x],i) => i && x<=wall[i-1][0])) return null;
  return { at, stations, wall, y: y0 ?? .34 };
}

// Fill to the existing paved parcel, stepping back around the Overture
// footprint on its northern lip. No guessed service track through the bed.
function courtEdge(x) {
  for (let i=1; i<GROUND.length; i++) {
    const [a,b]=GROUND[i-1], [c,d]=GROUND[i];
    if (a<=x && x<c) return b+(x-a)*(d-b)/(c-a);
  }
  return -Infinity;
}

export function initEnclekVerge(ctx, fid, m) {
  const plan=enclekVergePlan(ctx);
  if (!plan) return [];
  const { at, stations, wall, y }=plan;
  const { quad, tris, cyl }=ctx.LK;
  const occupied=petojoOccupancy(ctx);
  const planting=petojoPlanting(ctx,'enclek-xiv-verge',occupied);
  const bins=new Map();
  function face(mat,...corners) {
    if (!bins.has(mat)) bins.set(mat,[]);
    bins.get(mat).push(...quad(...corners));
  }
  const first=stations[0], last=stations.at(-1);
  // Stay near the actual pedestrian anchor (.235), not the higher paint
  // surface. Tie down to the same seeded backing height as roads.js.
  const base=.222 + (28934604%37)/37*.024;
  const walkY=.265, soilY=.29;
  const section = s => {
    const P=at(s);
    const [x,,z]=P(WALL+1.24,soilY);
    let rear=courtEdge(x);
    while (rear>z && occupied(x,rear,.56)) rear-=.25;
    return { P, lip:[x,soilY,z], back:[x,.15,Math.max(z+.01,rear)] };
  };
  let k=0;
  for (let j=1; j<stations.length; j++) {
    const lo=stations[j-1], hi=stations[j], n=Math.ceil((hi-lo)/.56);
    let a=section(lo);
    for (let i=1; i<=n; i++,k++) {
      const b=section(lo+(hi-lo)*i/n), A=a.P, B=b.P;
      const strip=(mat,d,h,e,g) => face(mat,A(d,h),B(d,h),B(e,g),A(e,g));
      // Desktop owns a .22m kerb at +.05...+.27 in street-furniture.
      // Only lite omits it. Never stack a second kerb over the generic run.
      if (ctx.CFG?.mobileLite) {
        const color=k%2 ? m.white : m.black;
        strip(color,.05,y+.075,.05,.2);
        strip(color,.05,y+.075,KERB,y+.075);
        strip(color,KERB,walkY+.01,KERB,y+.075);
      }
      // A 60 cm course and sloped apron shed to the narrow slot.
      strip(m.paver,KERB,walkY+.01,KERB+.6,walkY+.004);
      strip(m.stone,KERB+.6,walkY+.004,WALK,walkY);
      strip(m.asphalt,WALK,walkY,WALK+.034,walkY);
      strip(k%3 ? m.stone : m.steel,WALK+.034,walkY,LID,walkY);
      strip(m.paver,LID,walkY,WALL,walkY);
      strip(m.rfBrown,WALL,.32,WALL+1.24,soilY);
      face(m.turf,a.lip,b.lip,b.back,a.back);
      face(m.turf,b.back,a.back,[a.back[0],.06,a.back[2]],[b.back[0],.06,b.back[2]]);
      a=b;
    }
  }
  // Tie the finished walk down to roads.js's native backing at each end.
  for (const [s,sign] of [[first,-1],[last,1]]) {
    const {P,lip,back}=section(s), Q=at(s+sign*1.65);
    const profile=[[KERB,walkY+.01],[KERB+.6,walkY+.004],[WALK,walkY],[WALL,walkY]];
    for (let i=1;i<profile.length;i++) {
      const [d,h]=profile[i-1], [e,g]=profile[i];
      face(m.paver,P(d,h),P(e,g),Q(e,base),Q(d,base));
    }
    if (ctx.CFG?.mobileLite) {
      const curb=[P(.05,.2),P(KERB,.2),P(KERB,y+.075),P(.05,y+.075)];
      face(m.stone,...(sign>0 ? curb.reverse() : curb));
    }
    const top=[P(WALL,.32),lip,back];
    if (sign<0) top.reverse();
    for(let j=1;j<top.length;j++){
      const a=top[j-1], b=top[j];
      face(m.turf,a,b,[b[0],.06,b[2]],[a[0],.06,a[2]]);
    }
  }
  for (const [mat,points] of bins) ctx.LMK.put(mat,tris(points),fid);

  // Keep the walking band continuous. Ornamental pots sit on the drain
  // covers; the wind-aware, denser lower planting belongs behind the wall.
  for (const u of [2.2,3,8.6,14.3,15.2,23.5,29]) {
    const [x,,z]=at(first+u)(WALK+.13,walkY);
    ctx.LMK.put(m.rfBrown,cyl(x,z,walkY,.27,.10,.145,9),fid);
    ctx.LMK.put(m.stone,cyl(x,z,walkY+.27,.04,.15,.15,9),fid);
    planting.shrub([x,z],walkY+.31,.16,.34,u<10?'shrubGrass':'shrubBloom');
  }
  for(let u=1; u<last-first-.8; u+=1.08) {
    const [x,,z]=at(first+u)(WALL+.77+.09*Math.sin(u),soilY);
    planting.shrub([x,z],soilY,.46,.58+.16*Math.cos(u),u%5<1.5?'shrubPucuk':'shrubGrass');
  }
  for(const u of [4.7,17.5,27.8]) {
    const {lip,back}=section(first+u);
    const x=lip[0], z=(lip[2]+back[2])/2;
    if (back[2]-lip[2]>3 && !occupied(x,z,1.9))
      planting.tree([x,z],(soilY+.15)/2,'glodokan',.72);
  }
  planting.flush();
  return wall;
}
