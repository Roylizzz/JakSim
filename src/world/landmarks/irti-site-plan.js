// Public visitor lot next to Lenggang Jakarta, not the separately fenced Monas lawn.
// OSM parking outline/aisles; row bands and perimeter planting from Esri World
// Imagery observed Dec 2026. Individual bays, tree species and poles are estimates.
import { distToPolyline, pointInPoly } from './monas-park-plan.js';

export const IRTI_PARKING = 'w1160194190';
const GATE = new Set(['w1160439477','w1160439478']);
export function irtiAccess(roads, pts2) {
  return (roads || []).filter(r=>GATE.has(r.id) && !r.y && !r.underpass)
    .map(r=>({p:pts2(r.p), hw:r.w/2}));
}

// The two one-way drives cross the ends of the same short break in the
// mapped fence. Trim the *ends*, not a whole park fence or a drive centreline.
export function irtiFence(p, access) {
  if (!p.length || !access.length) return p;
  const tip=q=>Math.abs(q[1]+369.5)<.6 && (Math.abs(q[0]+117)<.6 || Math.abs(q[0]+122)<.6);
  const reverse=tip(p[0]);
  if (!reverse && !tip(p.at(-1))) return p;
  const line=reverse ? p.slice().reverse() : p;
  const clear=q=>access.every(a=>distToPolyline(...q,a.p) >= a.hw+.6);
  let i=line.length-1;
  while (i>=0 && !clear(line[i])) i--;
  if (i===line.length-1) return p;
  if (i<0) return [];
  const a=line[i], b=line[i+1], at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  let lo=0,hi=1;
  for (let j=0;j<26;j++) { const m=(lo+hi)/2; if(clear(at(m))) lo=m; else hi=m; }
  const result=line.slice(0,i+1);
  if (lo>1e-5) result.push(at(lo));
  return reverse ? result.reverse() : result;
}

export function irtiLayout(parcel,roads,buildings=[]) {
  const bays=[], trees=[], lamps=[];
  if (!roads || !parcel?.length) return {bays,trees,lamps};
  const outline=[...parcel,parcel[0]];
  const clear=(x,z,w,d)=>{
    const radius=Math.hypot(w,d);
    return pointInPoly(x,z,parcel) && distToPolyline(x,z,outline)>radius
      && !roads.findGroundRoadAtFootprint(x,z,1,0,w,d,.45,true)
      && !buildings.some(p=>pointInPoly(x,z,p)||distToPolyline(x,z,p)<radius+.25);
  };
  // Keep the shaded west/south and access apron open. Rows sit between the
  // mapped aisles, rather than overwriting their actual angled alignment.
  for (const [x0,x1,z0,step,bus] of [[-199,-156,-484.5,5.2,true],
    [-178,-142,-452.2,3.4,false],[-187,-142,-434.6,3.4,false],
    [-199,-144,-417.1,3.4,false],[-153,-135,-409.1,3.4,false]]) {
    for(let x=x0;x<=x1;x+=step) {
      const z=z0-(x-x0)*.024, w=bus?1.7:1.45, d=bus?5.7:2.75;
      if(clear(x,z,w,d)) bays.push({x,z,w,d,bus});
    }
  }
  const occupied=(x,z,pad)=>bays.some(b=>Math.abs(b.x-x)<b.w+pad&&Math.abs(b.z-z)<b.d+pad);
  for(const [x,z] of [[-201,-470],[-181,-469],[-153,-470],[-130,-468],[-130,-455],
    [-201,-408],[-185,-408],[-166,-405],[-153,-405],[-132,-392],
    [-202,-391],[-185,-390],[-167,-389],[-148,-389],[-133,-382]]) {
    if(clear(x,z,.7,.7) && !occupied(x,z,2.3)) trees.push({x,z});
  }
  for(const [x,z] of [[-201,-459],[-141,-472],[-140,-415],[-201,-387]]) {
    if(clear(x,z,.32,.32) && !occupied(x,z,1.0) && !trees.some(t=>Math.hypot(t.x-x,t.z-z)<4)) lamps.push({x,z});
  }
  return {bays,trees,lamps};
}
