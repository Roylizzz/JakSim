import { civicKit } from './civic-kit.js';
import { planAcset } from './harmoni-majapahit-frame.js';
import { pointInRing, distToRingBoundary, tubeBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import * as THREE from 'three';

export const HARMONI_FRONTS=[
  {id:'w493626355', key:'acset', face:[1,-.213], focus:.5},
  {id:'w121986306', key:'wisma', face:[1,0], focus:.58},
  {id:'w493644141', key:'stie', face:[-.96,.27], focus:.52},
];
const ROW_FRONT_IDS=['w493626389','w1547120617','w493626388','w493626342'];
const Y_ACSET=.319,Y_WISMA=.315,Y_STIE=.396;
const PAD=.27;

export function fitHarmoniFront(ctx,rings,spec) {
  const {frame, safeInset, edges}=ctx.LK;
  const raw=rings[spec.id]; if(!raw)return null;
  const body=spec.key==='acset' ? planAcset(safeInset(raw,.18)).office :
    spec.key==='stie' ? safeInset(safeInset(raw,.3),1.55) : safeInset(raw,spec.key==='row'?.19:.46);
  const dot=([a,b])=>a*spec.face[0]+b*spec.face[1];
  const e=edges(body,3.1).sort((a,b)=>dot(b.n)-dot(a.n))[0];
  if(!e)return null;
  const origin=e.fr.P(e.l*spec.focus,0), f=frame(...origin,e.fr.a), at=(u,d)=>f.P(u,-d);
  const road=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:34});
  const other=Object.entries(rings).filter(([id])=>id!==spec.id).map(([,r])=>r);
  const clear=(u,d,pad=PAD)=>{
    const [x,z]=at(u,d);
    return road(x,z)>pad&&!pointInRing(x,z,body)&&
      other.every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>.11);
  };
  const fits=poly=>poly.every(([x,z],i)=>[0,.25,.5,.75].every(k=>{
    const [a,b]=poly[(i+1)%poly.length];return clear(x+(a-x)*k,z+(b-z)*k);
  }));
  return {f,e,at,clear,fits,spec};
}

function layerAt(ctx,m,plan,poly,y0,y1,role) {
  if(!plan.fits(poly))return false;
  ctx.LMK.put(m,ctx.LK.ext([poly.map(([u,d])=>plan.at(u,d))],y0,y1),-1,{role});
  return true;
}
const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
const bars=(plan,ctx)=> (m,u,d,y,w,h,D,role)=>{
  if(!plan.fits(rect(u-w/2,u+w/2,d-D/2,d+D/2)))return false;
  ctx.LMK.put(m,ctx.LK.box(plan.f,u,-d,y,w,h,D),-1,{role});return true;
};
function protect(ctx,plan,u,d,hx,hz,role){
  registerParcelExclusion(ctx,...plan.at(u,d),hx,hz,plan.f.a,role);
}
function pitch(ctx,material,plan,u0,u1,d0,d1,y0,y1,role){
  if(!plan.fits(rect(u0,u1,d0,d1)))return false;
  const {f}=plan, P=(u,d,y)=>f.P3(u,-d,y),{quad,tris}=ctx.LK;
  const a=P(u0,d0,y0),b=P(u1,d0,y0),c=P(u1,d1,y1),d=P(u0,d1,y1);
  const foot=([x,,z])=>[x,.018,z];
  const skin=[...quad(a,b,c,d),...quad(a,d,foot(d),foot(a)),...quad(d,c,foot(c),foot(d)),...quad(c,b,foot(b),foot(c))];
  ctx.LMK.put(material,tris(skin),-1,{role});return true;
}

function plantBed(ctx,m,plan,u,d,w,l,y,shrubs,role){
  const hull=(w,l)=>[[u-w/2+.21,d-l/2],[u+w/2-.21,d-l/2],[u+w/2,d-l/2+.21],[u+w/2,d+l/2-.21],
    [u+w/2-.21,d+l/2],[u-w/2+.21,d+l/2],[u-w/2,d+l/2-.21],[u-w/2,d-l/2+.21]];
  if(!layerAt(ctx,m.deck,plan,hull(w,l),y,y+.18,role+'-curb'))return;
  layerAt(ctx,m.soil,plan,hull(w-.22,l-.22),y+.18,y+.237,role+'-soil');
  const count=Math.max(2,Math.round(w/.56));
  for(let i=0;i<count;i++) {
    const [x,z]=plan.at(u+w*((i+.5)/count-.5),d+(i%2?.08:-.13));
    const h=.47+(i*11%7)*.063;
    shrubs.push([x,y+.239,z,plan.f.a+i*.71,.69,h,.71,.24,.51,.17,i%2?'shrubGrass':'shrubPalm']);
  }
}

function drains(bar,m,u,d,y,w,key){
  if(!bar(m.iron,u,d,y,w,.026,.239,key))return;
  // Narrow galvanized slots. Keep the walk level from the top of the grate.
  const n=Math.round(w/.182);
  for(let i=1;i<n;i++)bar(m.zinc,u+w*(i/n-.5),d,y+.026,.031,.012,.232,key+'-bar');
}

export function buildHarmoniFrontage(ctx,plan,m,shrubs) {
  const {f,e,spec}=plan, bar=bars(plan,ctx), lay=(mat,r,y0,y1,role)=>layerAt(ctx,mat,plan,r,y0,y1,role);
  if(spec.key==='acset') {
    // A photograph shows the low dark hood; the roughly 1.6 m atlas reserve
    // is a pedestrian landing, not a vehicle drop-off, and has no huge pots.
    const w=Math.min(e.l-.58,14.05);
    // Do not duplicate the original thin canopy threshold (.287).
    lay(m.pave,rect(-w/2,w/2,1.224,1.57),.035,Y_ACSET,'acset-curbside-landing');
    lay(m.pave,rect(-3.22,3.22,.237,1.221),.292,Y_ACSET,'acset-flush-threshold');
    for(const s of [-1,1]){
      const u=s*(3.29+w*.5)*.5, l=w/2-3.34;
      lay(m.deck,rect(u-l/2,u+l/2,.247,1.219),.289,Y_ACSET,'acset-flank-threshold');
      drains(bar,m,s*4.65,.935,Y_ACSET,1.23,'acset-front-drain');
    }
    protect(ctx,plan,0,.91,w/2,.74,'acset-pedestrian-only');
    return;
  }
  if(spec.key==='stie') {
    // Source lobby photo: steps on the central axis, shallow accessible
    // path to one side, pale paving and green islands on either side.
    lay(m.pave,rect(-7.64,7.64,.95,6.40),.345,Y_STIE,'stie-hardstanding');
    pitch(ctx,m.pave,plan,-2.45,2.45,6.406,8.59,Y_STIE,.24,'stie-aisle-ramp');
    const steps=[
      {near:.226,far:.737,ym:.596},
      {near:.742,far:1.008,ym:.532},
      {near:1.013,far:1.276,ym:.466},
    ];
    for(const [j,{near,far,ym}] of steps.entries())
      lay(j===0?m.deck:m.path,rect(j===0?-5.02:-3.09,3.09,near,far),.234,ym,'stie-central-step');
    const rampU0=-5.02,rampU1=-3.52,rampNear=.739,rampFar=3.14;
    if(pitch(ctx,m.deck,plan,rampU0,rampU1,rampNear,rampFar,.596,Y_STIE,'stie-access-ramp')) {
      for(const u of [rampU0+.076,rampU1-.076]){
        for(const [t,y] of [[.04,.596],[.48,.496],[.945,.407]])
          bar(m.iron,u,rampNear+(rampFar-rampNear)*t-.008,y,.052,.77,.052,'stie-rail-post');
        const at=(d,y)=>new THREE.Vector3(...f.P3(u,-d,y));
        ctx.LMK.put(m.iron,tubeBetween(at(rampNear,1.366),at(rampFar,Y_STIE+.77),.028,6),-1,{role:'stie-rail'});
      }
    }
    plantBed(ctx,m,plan,-6.30,3.35,2.18,1.48,Y_STIE,shrubs,'stie-entry-island');
    plantBed(ctx,m,plan,5.07,2.88,3.08,1.74,Y_STIE,shrubs,'stie-entry-island');
    drains(bar,m,-6.40,5.88,Y_STIE,1.37,'stie-outer-drain');
    protect(ctx,plan,0,4.10,7.78,3.79,'stie-clear-forecourt');
    return;
  }
  if(spec.key==='wisma'){
    // Continuation beyond the existing compact canopy step. Paved area and
    // vegetation from aerial; no added parking/gates/traffic operation.
    lay(m.pave,[[-3.18,1.42],[3.18,1.42],[3.18,4.36],[2.18,8.04],[-2.02,8.04],[-2.96,4.36]],.033,Y_WISMA,'wisma-paved-entry');
    pitch(ctx,m.pave,plan,-2.01,2.17,8.046,10.20,Y_WISMA,.221,'wisma-pedestrian-taper');
    lay(m.path,[[-1.43,10.205],[1.44,10.205],[1.50,17.78],[-.87,17.78]],.030,.222,'wisma-sidewalk-continuation');
    drains(bar,m,0,4.17,Y_WISMA,2.21,'wisma-sill-drain');
    plantBed(ctx,m,plan,-4.87,4.68,1.84,2.12,.125,shrubs,'wisma-verge');
    plantBed(ctx,m,plan,4.71,4.68,1.86,2.08,.125,shrubs,'wisma-verge');
    protect(ctx,plan,0,9.46,3.25,8.13,'wisma-clear-path');
    return;
  }
  // Small adjacent shoulders follow the row's public boundary but never
  // close the openings of the two mapped east-west alleys.
  const w=Math.min(e.l-.35,12.0);
  let built=0;
  for(let u=-w/2+.97;u<w*.5-.75;u+=1.91){
    const ext=[1.55,1.15,.79].find(d=>plan.fits(rect(u-.95,u+.95,.22,d)));
    if(ext&&lay(m.path,rect(u-.95,u+.95,.22,ext),.04,.243,'row-pedestrian-verge'))built++;
  }
  if(built) protect(ctx,plan,0,.74,w/2,.55,'majapahit-short-aprons');
}

export function initHarmoniMajapahitFrontage(ctx,mats=null) {
  if(!ctx.roadIntel||!ctx.REC?.b)return 0;
  if(ctx._harmoniFrontagePrepared)return 0;
  const {pts2,REC,Qd}=ctx, rawBox=(a)=>a?.some((x,i)=>i%2===0&&x*Qd>-929&&x*Qd<-681&&a[i+1]*Qd>-1728&&a[i+1]*Qd<-1430);
  const rings=Object.fromEntries(REC.b.filter(b=>!b._skipOverlap&&rawBox(b.r?.[0])).map(b=>[b.id,ctx.orient([pts2(b.r[0])])[0]]));
  const m=mats??{...civicKit(ctx),zinc:ctx.matCoolGrey};
  const shrubs=[];
  let n=0;
  const specs=[...HARMONI_FRONTS,...ROW_FRONT_IDS.map(id=>({id,key:'row',face:[1,-.13],focus:.50}))];
  for(const spec of specs) {
    const p=fitHarmoniFront(ctx,rings,spec);
    if(!p)continue;
    buildHarmoniFrontage(ctx,p,m,shrubs);n++;
  }
  if(!n)return 0;
  ctx._harmoniFrontagePrepared=true;
  if(shrubs.length&&ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('harmoni-majapahit-frontage',shrubs);
  else if(shrubs.length&&typeof window!=='undefined')(window.__EXTRA_SHRUBS??=[]).push(...shrubs);
  return n;
}
