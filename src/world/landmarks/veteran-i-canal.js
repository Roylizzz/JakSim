import * as THREE from 'three';
import { parkVehicle } from '../../sim/parked-cars.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { civicKit } from './civic-kit.js';

// Veteran I, east side only. The raw scrub polygon starts inside the asphalt.
// Instead intersect *both* actual edges at every bend. z is monotone here;
// take the first water intersection from the street, not the KRL-side bank.
const SOUTH = -1439, NORTH = -1639, WALK_Y = .302;
const mix = (a,b,t) => a+(b-a)*t;
function eastEdgeAt(line,z,closed=false) {
  let x=Infinity;
  for(let i=closed ? 0 : 1;i<line.length;i++) {
    const a=line[(i+line.length-1)%line.length], b=line[i];
    if(a[1]===b[1] || (z-a[1])*(z-b[1])>0) continue;
    x=Math.min(x,mix(a[0],b[0],(z-a[1])/(b[1]-a[1])));
  }
  return x;
}

export function veteranCanalPlan(ctx) {
  const index=getRoadCorridorIntel(ctx), rd=index?.getRoad('w28719452');
  const source=ctx.REC.a?.find(q=>q.id==='w692557987');
  if(!rd || !source) return null;
  const river=ctx.pts2(source.r[0]), pl=new ctx.PL(rd.pts);
  const curb=pl.offset(-rd.hw).p;
  // Mitered shoulder and tactile strip stay parallel to the road, even when
  // the space left to the canal narrows. Taper back to the native path ends.
  const zs=[SOUTH,NORTH,SOUTH-10,NORTH+10,...[...curb,...river].map(p=>p[1])]
    .filter(z=>z>=NORTH && z<=SOUTH).sort((a,b)=>b-a);
  function cross(z) {
    const road=eastEdgeAt(curb,z), bank=eastEdgeAt(river,z,true);
    const dx=(eastEdgeAt(curb,z-.25)-eastEdgeAt(curb,z+.25))*2;
    const scale=Math.hypot(1,dx), width=(bank-road)/scale;
    const point=d=>[road+d*scale,z];
    const guide=1.08+Math.min(1,(SOUTH-z)/10,(z-NORTH)/10)*(Math.min(3.1,width-2.38)-1.08);
    return {z,road,bank,width,point,guide,angle:Math.atan2(-1,dx)};
  }
  const cuts=zs.filter((z,i)=>!i || zs[i-1]-z>.001).map(cross);
  if(cuts.some(q=>!Number.isFinite(q.width) || q.width<3.6)) return null;
  const trees=[], benches=[], motors=[];
  const centerline=ctx.REC.w?.find(r=>r.id==='w18082882');
  const channel=centerline && ctx.pts2(centerline.p);
  // The vegetation engine also protects a 12 m centreline that spills
  // west of the mapped canal. Leave its guard intact: when necessary
  // use the curbside tree-pit row, alternating with the motorcycle pockets.
  const safe=(x,z,pad)=>!channel || channel.every(([a,b],i)=>{
    if(!i) return true;
    const [c,d]=channel[i-1],u=c-a,v=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v || 1)));
    return Math.hypot(x-a-t*u,z-b-t*v)>centerline.w/2+pad;
  });
  // Furnish the landward margin, keeping the low wall, KRL and the tactile
  // route clear. Furniture positions are estimates, not surveyed locations.
  for(const [i,d] of [6,15,26,35,46,51,63,73,81,96,109,119,129,144,154,165,177,188,196].entries()) {
    const q=cross(SOUTH-d);
    let off=Math.min(q.width-1.5,q.guide+1.64);
    const near=!safe(...q.point(off),1.2);
    if(near) off=1.34;
    const [x,z]=q.point(off);
    if(Math.abs(off-q.guide)<1.12 || index.minGroundEdgeClearance(x,z)<1.17 ||
       !safe(x,z,1) || ctx.inBld?.(x,z,.7)) continue;
    const species=near || q.width-off<3.2
      ? ['ketapang_tier','bungur','ketapang_tier'][i%3]
      : i%2?'mahoni':'angsana';
    trees.push({x,z,angle:q.angle,species,scale:(near?.66:.81)+(i%4)*.036});
  }
  for(const d of [20,42,70,94,109,132,159,183]) {
    const q=cross(SOUTH-d), off=Math.min(q.width-.94,q.guide+1.52);
    if(off-q.guide<1.15) continue;
    const [x,z]=q.point(off);
    benches.push({x,z,angle:q.angle});
  }
  for(const d of [55,56.1,57.2,58.3,85,86.1,87.2,88.3,89.4,101,102.1,103.2,135,136.1,137.2]) {
    const q=cross(SOUTH-d);
    if(q.guide<3) continue;
    const [x,z]=q.point(1.135);
    if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.85)) continue;
    motors.push({x,z,angle:q.angle});
  }
  const sign=cross(-1531);
  return {cuts,trees,benches,motors,sign};
}

export function veteranCanal(ctx,materials) {
  const plan=veteranCanalPlan(ctx);
  if(!plan) return;
  const {paint}=materials, K=civicKit(ctx), {LMK,LK,box,ext}=ctx, y=WALK_Y;
  const {cuts,trees,benches,motors,sign}=plan;
  const put=(m,g)=>LMK.put(m,g,-1);
  const part=(m,f,...a)=>put(m,box(f,...a));
  const wrap=(m,a,b,inner,outer,lo,hi)=>put(m,ext([[a.point(inner(a)),b.point(inner(b)),b.point(outer(b)),a.point(outer(a))]],lo,hi));
  for(let i=1;i<cuts.length;i++) {
    const a=cuts[i-1], b=cuts[i];
    // Original road and channel surfaces are retained; the basal coping is
    // emitted by the water system on the wet side of the OSM boundary.
    wrap(K.tones[1],a,b,()=>.12,q=>q.width-.04,-.15,y);
    wrap(K.deck,a,b,q=>q.width-.39,q=>q.width-.035,y-.01,y+.66);
    wrap(K.tones[2],a,b,q=>q.width-.42,q=>q.width-.01,y+.655,y+.75);
    wrap(paint.yellow,a,b,q=>q.guide-.155,q=>q.guide+.155,y-.02,y+.035);
    wrap(K.path,a,b,q=>q.guide+.81,q=>q.guide+.95,y-.01,y+.018);
    const p=a.point(a.width/2),q=b.point(b.width/2);
    registerParcelExclusion(ctx,(p[0]+q[0])/2,(p[1]+q[1])/2,
      Math.hypot(q[0]-p[0],q[1]-p[1])/2+.15,Math.max(a.width,b.width)/2,Math.atan2(q[1]-p[1],q[0]-p[0]),'veteran-canal');
  }
  // The southern verge widens well beyond the walk. Keep this planted,
  // rather than replacing the entire wedge with a concrete forecourt.
  for(let i=1;i<cuts.length;i++) {
    const a=cuts[i-1], b=cuts[i];
    if(Math.min(a.width-a.guide,b.width-b.guide)<4.05) continue;
    wrap(K.turf,a,b,q=>q.guide+2.52,q=>q.width-.46,y-.01,y+.055);
  }
  for(const {x,z,angle,species,scale} of trees) {
    const f=LK.frame(x,z,angle);
    part(K.tones[2],f,0,0,y-.015,1.35,.08,1.27);
    part(K.soil,f,0,0,y+.05,1.13,.03,1.05);
    (ctx.state.EXTRA_TREES ||= []).push([x,z,species,scale,.9,4,y+.025]);
  }
  for(const {x,z,angle} of benches) {
    const f=LK.frame(x,z,angle);
    for(const s of [-1,1]) {
      part(K.iron,f,s*.72,0,y,.09,.41,.45);
      part(K.iron,f,s*.72,.245,y+.36,.075,.52,.08);
      put(K.iron,new THREE.TorusGeometry(.15,.024,4,8,Math.PI)
        .rotateY(Math.PI/2+f.ry).translate(...f.P3(s*.72,-.034,y+.44)));
    }
    for(const d of [-.18,0,.18]) part(K.path,f,0,d,y+.39,1.8,.065,.155);
    for(const h of [.62,.79]) part(K.path,f,0,.21,y+h,1.8,.135,.07);
  }
  const tints=[[.03,.035,.04],[.32,.036,.027],[.013,.038,.096],[.39,.39,.39]];
  motors.forEach(({x,z,angle},i)=>parkVehicle(ctx,x,z,-angle-Math.PI/2,y,'moto',tints[i%4]));
  if(sign.guide>2.55) {
    const f=LK.frame(...sign.point(1.43),sign.angle+Math.PI);
    part(K.deck,f,0,0,y,.084,2.78,.084);
    part(K.white,f,0,0,y+2.16,.76,.76,.12);
    part(paint.blue,f,0,.065,y+2.205,.67,.67,.045);
    part(K.white,f,0,0,y+1.85,.78,.26,.1);
    K.text(K.white,'P',f,0,.089,y+2.31,.46,-1,.024,.08);
    K.text(K.iron,'MOTOR',f,0,.053,y+1.92,.122,-1,.02,.075);
  }
  return plan;
}
