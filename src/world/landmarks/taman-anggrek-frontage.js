import { clearance } from './grogol-campus-plan.js';
import { MTA_DROP, MTA_PARK_MOUTHS } from '../streetscape/mta-access.js';
import { put3DText } from './text-3d.js';

const roundBed=(x,z,a,w,h)=>Array.from({length:16},(_,i)=>{
  const t=i*Math.PI/8,u=w*Math.cos(t),v=h*Math.sin(t);
  return [x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v];
});
const beds=[
  [-3830.8,-576.5,-1.31,8.2,1.78],[-3827.2,-549,-1.58,5.3,2.4],
  [-3826.6,-523,-1.31,6.6,2.0],[-3820.9,-510,-1.30,4.2,1.52]
];
const locations=[
  [-3784,-639],[-3792,-627],[-3807,-609],[-3819,-593],[-3831,-578],
  [-3827.5,-551],[-3826,-523],[-3819.7,-508],[-3816.4,-470],[-3816.1,-449]
];

// Ground only. Mulia developer photo: graphite textured pavers, curved
// hedge islands, fan palms and the real porte-cochere. No substitute BRT
// station, assumed outlet, kerbside parking, or pseudo-DKI gantry.
export function mtaGroundPlan(roads,ring,blds=[]) {
  const near=([x,z])=>x> -3980&&x< -3730&&z> -725&&z< -395;
  const K=clearance(roads.filter(({r,pl})=>!r.underpass&&!r.y&&pl?.p?.some(near))
    .map(({r,pl})=>({w:r.w||3,l:pl.p})),[ring,...blds],{x:[-4000,-3730],z:[-750,-395]});
  const free=(x,z,p)=>Math.min(K.road(x,z),K.bld(x,z))>p;
  const islands=[];
  for (const [x,z,a,w,h] of beds) {
    for (const fraction of [1,.78,.60]) {
      const poly=roundBed(x,z,a,w*fraction,h*fraction);
      if (!free(x,z,.50)||!poly.every(([u,v])=>free(u,v,.58))) continue;
      islands.push({x,z,a,w:w*fraction,h:h*fraction,poly});
      break;
    }
  }
  const palms=locations.filter(([x,z])=>free(x,z,1.2));
  const lights=[[-3832.4,-584],[-3828,-542],[-3825,-516],[-3819,-489]]
    .filter(([x,z])=>free(x,z,.72) && !palms.some(([u,v])=>Math.hypot(x-u,z-v)<2.4));
  return {islands,palms,lights,free};
}

export function buildMtaFrontage(ctx,ring,fid,m) {
  const { LMK,ROADS,box,cyl,ext }=ctx,{frame}=ctx.LK;
  const hosts=(ctx.REC?.b||[]).filter(r=>r.id!=='w156924651' && r._bb && 
    r._bb[2]>-3980 && r._bb[0]<-3730 && r._bb[3]>-725 && r._bb[1]<-395)
    .map(b=>ctx.pts2(b.r[0]));
  const plan=mtaGroundPlan(ROADS||[],ring,hosts);
  const surf=(mat,geo)=>LMK.put(mat,geo,-1);
  const trees=(ctx.state.EXTRA_TREES ||= []),plants=(window.__EXTRA_SHRUBS ||= []);
  for(const {x,z,a,w,h,poly} of plan.islands){
    surf(m.stone,ext([poly],.14,.31));
    surf(m.soil,ext([roundBed(x,z,a,w-.18,Math.max(.39,h-.18))],.265,.333));
    for(let d=-w+.48,i=0;d<w-.28;d+=.85,i++)for(const j of [-1,1]){
      const v=j*h*.44;
      const sx=x+Math.cos(a)*d-Math.sin(a)*v, sz=z+Math.sin(a)*d+Math.cos(a)*v;
      if(!plan.free(sx,sz,.46))continue;
      plants.push([sx,.32,sz,a+i*.1,.84,.58+i%3*.12,.93,
        i%5===1?.58:.19,i%5===1?.24:.51,.19,i%5===1?'shrubBloom':'shrub']);
    }
  }
  for(const [x,z] of plan.palms)trees.push([x,z,'palem',.87,1.05,2]);
  for(const [x,z] of plan.lights) {
    const f=frame(x,z,-.13);
    surf(m.metal,box(f,0,0,.145,.48,.35,.48));
    surf(m.metal,cyl(x,z,.47,5.25,.095,.12,8));
    for(const s of [-1,1]){
      surf(m.metal,box(f,s*.46,0,5.54,.90,.11,.13));
      surf(m.light,box(f,s*.94,0,5.52,.36,.095,.27));
    }
  }
  // Only render portal headers if the paired lanes were admitted. Nothing
  // occupies the roadways below them; the mesh cut and route use same plan.
  const parkOn=ROADS?.some(({r})=>r.id==='syn_mta_south_parking');
  if(parkOn) for(const {p:[x,z],from:[u,v],label} of MTA_PARK_MOUTHS) {
    const yaw=Math.atan2(z-v,x-u),f=frame(x,z,yaw);
    LMK.put(m.dark,box(f,.08,0,3.55,.38,.48,3.62),fid);
    const [sx,sz]=f.P(-.13,0);
    put3DText(LMK,m.text,label,sx,3.68,sz,-Math.cos(yaw),-Math.sin(yaw),.19,.055,fid,.085,.065);
    LMK.put(m.light,box(f,.42,0,3.49,.12,.04,1.75),fid);
    // Gate cabinets outside both lane envelopes, where the plan has room.
    for(const off of [2.20,-2.20]){
      const [kx,kz]=f.P(-2.08,off);
      if (!plan.free(kx,kz,.54))continue;
      surf(m.metal,box(f,-2.08,off,.15,.38,1.12,.44));
      surf(m.light,box(f,-2.08,off,1.22,.22,.055,.23));
    }
  }

  const drop=ROADS?.find(({r})=>r.id===MTA_DROP)?.pl;
  if(drop) {
    // Matte pavers are carried by the native road mesh: this is the
    // adjacent lobby threshold only, never a slab over the traffic loop.
    const [x,z]=[-3841,-541];
    if(plan.free(x,z,.34)){
      const f=frame(x,z,-1.20);
      surf(m.stone,box(f,0,0,.185,1.45,.08,.66));
    }
  }
  return plan;
}
