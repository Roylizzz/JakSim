import { clearance } from './grogol-campus-plan.js';
import { effectiveCrownRadius, WALL_CLEARANCE_M } from '../vegetation/tree-clearance.js';

// Open, irregular planted bank, not a mirrored formal park or a second
// access into the mall. Riparian cover follows the 2024-11-23 Vantor image,
// released by Esri; approximate tree positions, no claim to exact inventory.
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271160/417674
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271159/417674
const Z={x:[-3807,-3610],z:[-662,-446]};
const bankAnchors=[
  [-3763,-604,2,.78],[-3760,-580,14,.70],[-3750,-553,2,.76],
  [-3739,-541,11,.91],[-3777,-478,6,.83],[-3749,-461,2,.95],
  [-3722,-464,11,.71],[-3744,-645,14,.82],[-3727,-638,2,.91],
  [-3664,-605,11,.69],[-3651,-598,2,.84],[-3663,-576,6,.76],
  [-3661,-560,11,.93],[-3632,-539,2,.77],[-3643,-478,6,.83],
  [-3648,-468,11,.77],[-3642,-460,2,.74],[-3637,-620,2,.74],
];
export function planMtaBanks(roads, buildings, rivers){
  if(!rivers.length)return {trees:[],shrubs:[]};
  const K=clearance(roads,buildings,Z), W=clearance(rivers,[],Z);
  const trees=[],shrubs=[];
  for(const [x,z,sp,s] of bankAnchors){
    const r=effectiveCrownRadius(sp,s*1.22);
    if(K.road(x,z)<r*.72+1.15||K.bld(x,z)<r+WALL_CLEARANCE_M||W.road(x,z)<r*.7+1.25)continue;
    trees.push([x,z,sp,s,1.02,2]);
    for(const [dx,dz] of [[1.55,2.28],[-1.82,2.03],[.47,-2.18]]){
      if(K.road(x+dx,z+dz)<1.3||W.road(x+dx,z+dz)<1.18||K.bld(x+dx,z+dz)<1.35)continue;
      shrubs.push([x+dx,.17,z+dz,(z*.14+dx),1.04,.74,.85,.18,.44,.19]);
    }
  }
  return {trees,shrubs};
}
export function plantMtaBanks(ctx){
  const pts=ctx.pts2, rec=ctx.REC;
  const q=ctx.Q||.5;
  const local=p=>{
    if(!p)return false;
    for(let i=0;i<p.length;i+=2)if(p[i]*q>Z.x[0]-65&&p[i]*q<Z.x[1]+65&&p[i+1]*q>Z.z[0]-65&&p[i+1]*q<Z.z[1]+65)return true;
    return false;
  };
  const p=planMtaBanks(rec.r.filter(r=>local(r.p)).map(r=>({w:r.w||3,l:pts(r.p)})),
    rec.b.filter(r=>local(r.r[0])).map(r=>pts(r.r[0])),
    rec.w.filter(r=>r.id==='w28931504').map(r=>({w:r.w||18,l:pts(r.p)})));
  ctx.state.EXTRA_TREES.push(...p.trees);globalThis.__EXTRA_SHRUBS?.push(...p.shrubs);return p;
}
