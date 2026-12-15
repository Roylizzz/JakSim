import { balitungLane } from './balitung-verges.js';
import { gunawarmanCuts, gunawarmanSection } from './gunawarman-verges.js';
import { senopatiSection, senopatiCuts } from './senopati-verges.js';
import { solveCurbPropPlacement } from './road-prop-solver.js';

// Allocate native street-furniture units, not another set of meshes. Work
// in actual filleted chainage, on the same signed edge as the kerb cuts.
export function gunawarmanFurniture(roads, intel, checks={}, bend=[]) {
  const plates=[], lamps=[];
  if (!intel) return {plates,lamps};
  const ways=roads.filter(({r})=>gunawarmanSection(r)).sort((a,b)=>Number(a.r.id.slice(1))-Number(b.r.id.slice(1)));
  const nodes=new Map(), ends=[], slots=[];
  const key=([x,z])=>x+','+z;
  const branches=bend.filter(({r})=>senopatiSection(r));
  for (const rd of ways.concat(branches)) {
    if (!rd.r.n) continue;
    for (const p of rd.pl.p) {
      let at=nodes.get(key(p));
      if (!at) nodes.set(key(p),at=[]);
      at.push(rd);
    }
  }
  for (const rd of ways) {
    const {r,pl}=rd;
    const main=gunawarmanSection(r)==='main';
    if (!Number.isFinite(rd.y0) || pl.L<10 || (main && r.id!=='w745183844')) continue;
    // Offset in the narrow equipment strip between the outer edge of
    // the kerb (.27) and private apron (.77); never on the tactile band.
    const offset=main ? .66 : .53;
    const cuts=[gunawarmanCuts(rd,-1,true)||[],gunawarmanCuts(rd,1,true)||[]];
    const clear=(s,sd,half)=>!cuts[sd===1?1:0].some(([a,b])=>s+half+.45>a && s-half-.45<b);
    if (!main) slots.push({rd,offset,clear});
    if (!r.n) continue;
    // Only at a real at-grade junction of two differently named ways.
    // A split feature, coincident bridge or a POI address is not enough.
    for(const dir of [1,-1]){
      if(main && dir===1) continue;
      const peers=nodes.get(key(dir===1 ? pl.p[0] : pl.p.at(-1))).filter(p=>p.r.n!==r.n);
      if(!peers.length)continue;
      const rank=peers.some(p=>gunawarmanSection(p.r)==='main') ? 0 : 1;
      ends.push({rd,dir,offset,clear,rank,main});
    }
  }
  // Orient two blades into their own legs of the fork. The placement
  // solver still vetoes shops, crossings, short links and duplicate plates.
  for (const rd of branches) {
    const {r,pl}=rd, east=r.id==='w650428282';
    if ((!east && r.id!=='w28191706') || !r.n || !Number.isFinite(rd.y0)) continue;
    const dir=east ? 1 : -1, offset=east ? .66 : .53;
    const peers=nodes.get(key(east ? pl.p[0] : pl.p.at(-1)));
    if (!peers.some(p=>p.r.n!==r.n)) continue;
    const clear=(s,sd,half)=>sd===1 && !(senopatiCuts(rd,sd,true)||[])
      .some(([a,b])=>s+half+.45>a && s-half-.45<b);
    ends.push({rd,dir,offset,clear,rank:2,main:false});
  }
  const busy=(x,z,r)=>plates.some(p=>Math.hypot(p.x-x,p.z-z)<r);
  const occupied=(x,z)=>checks.fastNearStop?.(x,z,9,11) || checks.crossing?.(x,z);
  const signed=new Set();
  for(const {rd,dir,offset,clear,main} of ends.sort((a,b)=>a.rank-b.rank)){
    const {r,pl}=rd;
    if(signed.has(r.n) || plates.length>=24) continue;
    search: for(const inset of main ? [7.5] : [6.8,8.6,10.4]) for(const side of [dir,-dir]){
      const s=dir===1 ? inset : pl.L-inset;
      // The blade projects 1.29 m past its pole INTO the named street.
      const c=s+.62*dir;
      if(c<4.2 || c>pl.L-4.2 || !clear(c,side,.82)) continue;
      const fit=solveCurbPropPlacement(rd,s,side,offset,.17,.16,intel,checks);
      if(!fit)continue;
      const {x,z,tx,tz}=fit, u=x+tx*.62*dir, v=z+tz*.62*dir;
      const [cx,cz,dx,dz]=pl.at(s+1.3*dir);
      if(Math.hypot(cx+dz*side*(r.w/2+offset)-x-1.3*tx*dir,cz-dx*side*(r.w/2+offset)-z-1.3*tz*dir)>.08 ||
         intel.findGroundRoadAtFootprint(u,v,tx,tz,.78,.16,.14) ||
         intel.minGroundEdgeClearance(u,v,{driveOnly:false,maxDist:5,excludeIds:new Set([r.id])})<2.55 ||
         checks.inBld?.(u,v,1.05) || checks.inCustomSterile?.(u,v,.8) ||
         occupied(u,v) || busy(x,z,12) || checks.nearPlate?.(x,z,10))continue;
      signed.add(r.n);
      plates.push({id:r.id,label:r.n,x,z,y:.205,ang:Math.atan2(-tz*dir,tx*dir),s,side,dir});
      break search;
    }
  }
  for(const {rd,offset,clear} of slots){
    const {r,pl}=rd;
    // Try the other side or shift along the same lane when a front door,
    // drain, shop approach or a crossing would be blocked.
    // Keep the compact park/residential pocket on a longer stagger;
    // it already shares the dedicated Gunawarman lanterns at its ends.
    const pitch=balitungLane(r) ? 34 : 26;
    for(let origin=12,i=0;origin<pl.L-8;origin+=pitch,i++){
      const sd=(Number(r.id.slice(1))+i)&1 ? 1:-1;
      search: for(const s of [origin,origin+3,origin-3]) for(const side of [sd,-sd]){
        if(s>pl.L-6 || !clear(s,side,.3)) continue;
        const fit=solveCurbPropPlacement(rd,s,side,offset,.22,.20,intel,checks);
        if(!fit)continue;
        const {x,z,yaw}=fit;
        if(occupied(x,z) || busy(x,z,2.6) ||
           intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:5,excludeIds:new Set([r.id])})<2.7 ||
           lamps.some(l=>Math.hypot(x-l.x,z-l.z)<18))continue;
        lamps.push({id:r.id,x,z,y:.205,ang:yaw,s,side});
        break search;
      }
    }
  }
  return {plates,lamps};
}
