import { clearance } from './grogol-campus-plan.js';

// Ground work only: no operating entrances, security modelling, or
// new NPC shortcuts. These installations fit the visible architecture
// and leave the surveyed carriageways, bus stop and open gardens alone.
const coords=(i,n,r)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)];
const bbox=(P,x0,z0,x1,z1)=>P.some(([x,z])=>x>x0&&x<x1&&z>z0&&z<z1);

export function visibleFrontGuard(ctx,x0,z0,x1,z1) {
  const roads=(ctx.ROADS||[]).filter(({r,pl})=>pl?.p && !r.underpass && (r.y||0)<2.2 &&
    bbox(pl.p,x0-25,z0-25,x1+25,z1+25)).map(({r,pl})=>({w:r.w||3,l:pl.p}));
  const shells=[];
  for (const b of (ctx.REC?.b||[])) {
    if(!b.r?.[0])continue;
    const q=ctx.Qd||.5;
    if(!b.r[0].some((v,i)=>i%2===0&&v*q>x0-20&&v*q<x1+20&&b.r[0][i+1]*q>z0-20&&b.r[0][i+1]*q<z1+20))continue;
    shells.push(ctx.pts2(b.r[0]));
  }
  const k=clearance(roads,shells,{x:[x0,x1],z:[z0,z1]});
  const ok=(x,z,margin=.12)=>k.road(x,z)>margin && k.bld(x,z)>margin;
  function surface(poly,margin=.12) {
    if(poly.length<3)return false;
    const mid=poly.reduce(([x,z],[u,v])=>[x+u/poly.length,z+v/poly.length],[0,0]);
    if(!ok(...mid,margin))return false;
    return poly.every(([x,z],i)=>{
      const [u,v]=poly[(i+1)%poly.length], d=Math.hypot(u-x,v-z),n=Math.max(2,Math.ceil(d/1.12));
      for(let j=0;j<=n;j++)if(!ok(x+(u-x)*j/n,z+(v-z)*j/n,margin))return false;
      return true;
    });
  }
  return {ok,surface};
}

const rect=(f,a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]].map(([u,v])=>f.P(u,v));
const disc=(x,z,r,n=18)=>Array.from({length:n},(_,i)=>coords(i,n,r)).map(([u,v])=>[x+u,z+v]);

export function planBiThreshold(ctx,edge) {
  const f=ctx.LK.frame(edge.mx,edge.mz,Math.atan2(-edge.ox,edge.oz));
  const K=visibleFrontGuard(ctx,-583,-260,-512,-171);
  // Shallow striped granite terrace beneath the real porte-cochere,
  // widening into the two landscaped pockets visible in the overhead view.
  const paving=[
    [-11.5,11.5,1.1,3.31],[-10.9,10.9,12.72,20.85],
    [-4.4,4.4,20.85,22.6],
  ].map(d=>rect(f,...d)).filter(p=>K.surface(p,.20));
  const pockets=[[-6.1,17.35],[6.21,17.51]].flatMap(([u,v])=>{
    const [x,z]=f.P(u,v),r=2.3;
    return K.surface(disc(x,z,r),.4) ? [[x,z,r]] : [];
  });
  const palms=[...pockets.map(([x,z])=>[x,z]),...[[-11.44,14.5],[12.17,15.1],[-9.58,21.02],[10.6,21.64]]
    .map(([u,v])=>f.P(u,v)).filter(p=>K.ok(...p,1.16))];
  const strips=[];
  for(const u of [-16,-14.05,-12.1,11.99,13.94,15.89]) {
    const p=rect(f,u,u+1.78,21.55,22.28);
    if(K.surface(p,.42))strips.push(p);
  }
  return {f,K,paving,pockets,palms,strips};
}

export function planHospitalCourt(ctx) {
  const f=ctx.LK.frame(-1013.4,-345.0,.302);
  const K=visibleFrontGuard(ctx,-1062,-389,-966,-307);
  // The operator's aerial shows green squares within a paved court,
  // not a generic empty ambulance slab. Curb coping is low and stepped.
  const paving=rect(f,-10.35,10.35,-9.75,9.75);
  const cells=[];
  if(K.surface(paving,.22)){
    for(const v of [-6.6,0,6.6])for(const u of [-4.9,4.9]){
      const p=rect(f,u-3.14,u+3.14,v-2.28,v+2.28);
      if(K.surface(p,.54))cells.push({p,ctr:f.P(u,v),u,v});
    }
  }
  return {K,f,paving:cells.length?paving:null,cells};
}

export function planSaranaEastArrival(ctx) {
  const K=visibleFrontGuard(ctx,-853,-471,-788,-409);
  // Keep the road in its own layer. Only the raised planter edge /
  // pedestrian approach next to the existing loop shown by the owner.
  const options=[[-829,-440,-1.32],[-827.35,-439.30,-1.32],[-827.82,-439.0,-1.28],
    [-828.55,-438.0,-1.20],[-830.2,-437.8,-1.19]];
  for(const [x,z,a] of options){
    const f=ctx.LK.frame(x,z,a),terrace=rect(f,-4.5,4.5,-2.28,2.67);
    const approach=rect(f,-7.65,-4.5,-1.07,.61), bed=rect(f,-3.9,4.0,-2.04,2.36);
    if(K.surface(terrace,.52)&&K.surface(approach,.28))
      return {f,K,terrace,approach,bed};
  }
  return null;
}

function local(ctx) {
  const {ext,box,frame}=ctx.LK;
  return {ext,box,frame,put:(m,g)=>ctx.LMK.put(m,g,-1,{keepMacro:true})};
}
function enqueueShrubs(ctx,name,rows) {
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(name,rows);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...rows);
}
const leaf=(x,y,z,i,s)=>[x,y,z,i*.42,s,.63+(i%3)*.09,s,
  i%7===3?.48:.17,i%7===3?.34:.40,.15,i%7===3?'shrubBloom':'shrub'];

export function buildBiThreshold(ctx,edge,m) {
  const plan=planBiThreshold(ctx,edge);
  const {ext,put}=local(ctx), shrubs=[];
  for(let i=0;i<plan.paving.length;i++)put(i===1?m.dark:m.pave,ext([plan.paving[i]],.055,.212));
  for(const [x,z,r] of plan.pockets){
    put(m.edge,ext([disc(x,z,r)],.145,.325));
    put(m.soil,ext([disc(x,z,r-.218)],.306,.35));
    for(let i=0;i<14;i++){const [u,v]=coords(i,14,r-.46);shrubs.push(leaf(x+u,.346,z+v,i,.72));}
  }
  for(const p of plan.strips) {
    put(m.soil,ext([p],.095,.182));
    shrubs.push(leaf(p.reduce((s,a)=>s+a[0],0)/4,.181,p.reduce((s,a)=>s+a[1],0)/4,0,.68));
  }
  if(plan.paving.length>0)for(const u of [-6,-3,0,3,6]){
    const p=rect(plan.f,u-.062,u+.062,1.21,3.25);
    if(plan.K.surface(p,.2))put(m.edge,ext([p],.183,.227));
  }
  for(const [x,z] of plan.palms)ctx.state.EXTRA_TREES.push([x,z,'palem',.88,1.02,2]);
  enqueueShrubs(ctx,'bi-thamrin-threshold',shrubs);
  return plan;
}

export function buildHospitalCourt(ctx,m) {
  const plan=planHospitalCourt(ctx);
  if(!plan.paving)return plan;
  const {ext,put,box}=local(ctx),shrubs=[];
  put(m.pave,ext([plan.paving],.043,.205));
  for(const {p,ctr:[x,z],u,v} of plan.cells){
    put(m.stone,ext([p],.198,.318));
    put(m.green,ext([rect(plan.f,u-2.89,u+2.89,v-2.05,v+2.05)],.30,.336));
    for(let j=0;j<5;j++){
      const q=plan.f.P(u-2.17+j*1.11,v+.82);
      shrubs.push(leaf(q[0],.335,q[1],j+(v>0?1:0),.95));
    }
    if(v!==0)ctx.state.EXTRA_TREES.push([x,z,v<0?'ketapang_tier':'palem',.66,.92,2]);
  }
  // Paired bands between beds, rather than props parked in their path.
  for(const u of [-1.43,1.43])put(m.cream,box(plan.f,u,0,.209,.27,.026,19.25));
  enqueueShrubs(ctx,'budi-hospital-front-court',shrubs);
  return plan;
}

export function buildSaranaArrival(ctx,plan,m) {
  if(!plan)return;
  const {ext,put,box}=local(ctx),sh=[];
  const {f,K}=plan;
  // The stair terminates at a stone coping around a recessed planted bed.
  // Cut out its footprint instead of stacking thin, nearly coplanar caps.
  const soilY=.872;
  put(m.stone,ext([plan.terrace,[...plan.bed].reverse()],.10,.958));
  const {tris,quad}=ctx.LK;
  put(m.soil,tris(quad(...plan.bed.map(([x,z])=>[x,soilY,z]))));
  for(let j=0;j<6;j++)put(m.pave,box(f,-7.36+j*.52,-.23,.092,.506,.151+(j+1)*.128,1.56));
  for(const u of [-3,-1,1,3])for(const v of [-1.33,1.29]){
    const [x,z]=f.P(u,v);
    if(K.ok(x,z,.55))sh.push(leaf(x,soilY,z,u+5,.99));
  }
  enqueueShrubs(ctx,'sarana-east-arrival',sh);
}
