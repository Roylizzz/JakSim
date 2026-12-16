import { distToRingBoundary, pointInRing } from '../arch/tectonic-kernel.js';
import { distToPolyline } from './monas-park-plan.js';
import { civicKit } from './civic-kit.js';

const bounds=[-932,-751,-1710,-1433];
const isLocal=([x,z])=>x>bounds[0]&&x<bounds[1]&&z>bounds[2]&&z<bounds[3];
const waterIds=new Set(['w31295276','w562357832','w562357833']);
const roadEdges=[
  // Site lines keyed to mapped hardscape. Keep the intersection mouths
  // open; the shoulder is not a new drive lane or inferred gate.
  ['w594008569','east','stone',[-1570,-1464]],
  ['w759866878','south','paver',[-841,-752]],
  ['w556948840','south','stone',[-786,-753]],
  ['w556948842','south','paver',[-853,-754]],
  ['w594008610','east','stone',[-1584,-1560]],
];
// Root zones traced roughly from the July 2025 aerial, not species/positions
// in a field inventory. Where crowns overhang water, the trunk stays on land.
const rootClusters=[
  [-1580, -1,9.5,'ketapang_tier',.93],[-1573,1,12.9,'trembesi',1.00],
  [-1569,-1,9.6,'trembesi',.95],[-1562,-1,8.8,'trembesi',1.03],
  [-1553,1,10.1,'ketapang_tier',.94],[-1549,-1,8.7,'angsana',1.06],
  [-1540,1,12.3,'trembesi',1.08],[-1534,-1,8.9,'trembesi',1.13],
  [-1528,1,13.1,'beringin',.88],[-1521,-1,8.4,'trembesi',1.02],
  [-1514,1,12.1,'trembesi',1.10],[-1508,-1,8.9,'trembesi',1.12],
  [-1501,1,12.3,'trembesi',1.10],[-1494,-1,7.9,'angsana',.93],
  [-1485,1,11.5,'ketapang_tier',.91],[-1477,-1,9.65,'trembesi',1.05],
  [-1467,1,12.3,'trembesi',.97],[-1460,-1,8.6,'angsana',1.02],
  [-1581.5,1,13.5,'semak_tropis',.63],[-1556,-1,9.0,'semak_tropis',.68],
  [-1536,1,13.3,'semak_tropis',.64],[-1518,1,13.5,'semak_tropis',.73],
  [-1505,-1,8.7,'semak_tropis',.56],[-1478,1,13.5,'semak_tropis',.70],
];
const yardCandidates=[
  // Leave the dark open aprons between the separate building piles as
  // hardscape, not placeholder buildings, grass or presumed parking.
  ['yard',[[-836.63,-1515.42],[-833.50,-1516.15],[-832.25,-1510.5],[-835.37,-1509.86]]],
  ['yard',[[-828.5,-1483.2],[-826.8,-1483.55],[-826.25,-1480.85],[-828.0,-1480.45]]],
  ['yard',[[-891.9,-1490.15],[-888.9,-1490.86],[-886.75,-1481.75],[-889.85,-1481.0]]],
  ['yard',[[-905.5,-1520.2],[-903.11,-1520.84],[-901.85,-1514.6],[-904.03,-1514.05]]],
  ['yard',[[-777.01,-1612.49],[-772.2,-1613.5],[-771.95,-1612.18],[-776.64,-1611.1]]],
];
const northPockets=[
  [-868.8,-1598.5,'trembesi',1.15],[-861.2,-1599.3,'ketapang_tier',.96],
  [-851.5,-1605.4,'angsana',.9],[-839.6,-1616.7,'trembesi',1.07],
  [-818.7,-1662.5,'trembesi',1.04],[-810.1,-1659.2,'ketapang_tier',.93],
  [-809,-1652.0,'angsana',1.03],[-800.2,-1652.6,'trembesi',1.20],
  [-796.1,-1643.4,'ketapang_tier',.84],[-782.5,-1650,'ketapang_tier',.91],
];
const sides=(line,z)=>{
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i], t=(z-a[1])/(b[1]-a[1]);
    if(t>=0&&t<=1) return a[0]+(b[0]-a[0])*t;
  }
  return NaN;
};
function rectanglesAlong(fn0,from,to,width,pitch,accept,add) {
  const count=Math.ceil((to-from)/pitch);
  for(let i=0;i<count;i++){
    const a=from+(to-from)*i/count+.013,b=from+(to-from)*(i+1)/count-.013,c=(a+b)/2;
    for(let k=0;k<width.length;k++){
      const [lo,hi,material]=width[k];
      const ring=[fn0(a,lo),fn0(b,lo),fn0(b,hi),fn0(a,hi)];
      if(!accept([...ring,fn0(a,(lo+hi)/2),fn0(b,(lo+hi)/2),fn0(c,lo),fn0(c,hi),fn0(c,(lo+hi)/2)]))continue;
      add(material,ring);
    }
  }
}
const projections=(r,dx,dz)=>r.map(p=>p[0]*dx+p[1]*dz);
export const rearOverlaps=(a,b)=>[a,b].every(r=>r.every((p,i)=>{
  const q=r[(i+1)%r.length],dx=p[1]-q[1],dz=q[0]-p[0],eps=.0001;
  const A=projections(a,dx,dz),B=projections(b,dx,dz);
  return Math.max(...A)>Math.min(...B)+eps&&Math.max(...B)>Math.min(...A)+eps;
}));
const closest=(x,z,rings)=>{
  let d=Infinity;
  for(const r of rings)d=Math.min(d,pointInRing(x,z,r)?-1:distToRingBoundary(x,z,r));
  return d;
};
// Existing 2026 pass already adds green pieces east of channel; no future
// paving layer touches that envelope. Distinct narrow beds occupy the gaps.
const legacyX=z=>-867.5+(z+1583)*35.5/141;
const oldCover=(x,z)=>z>=-1578.26&&z<=-1470.75&&x>legacyX(z)+9.71&&x<legacyX(z)+12.57;

export function planHarmoniRearParcels({buildings,roads,waters,clearRoad,wet=()=>false,ground=()=>0,existingTrees=[]}){
  const footprints=buildings.filter(r=>r.some(isLocal));
  const quay=waters.find(r=>r.id==='w562357833')?.points;
  if(!quay)return {surfaces:[],trees:[]};
  const water=(x,z)=>Math.min(...waters.map(r=>distToPolyline(x,z,r.points)-r.width*.5));
  const clear=(p,m=.24)=>{
    const [x,z]=p,y=ground(x,z);
    return Number.isFinite(y)&&y>-.28 && !wet(x,z,m+.13)&&water(x,z)>m+.35&&
      !oldCover(x,z)&&clearRoad(x,z)>m&&closest(x,z,footprints)>m;
  };
  const surfaces=[];
  const add=(mat,r)=>{
    if(surfaces.some(o=>rearOverlaps(o.ring,r)))return false;
    surfaces.push({mat,ring:r});return true;
  };
  for(const [id,side,mat,range] of roadEdges){
    const road=roads.find(r=>r.id===id);
    if(!road)continue;
    const {points,width}=road;
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],e=points[i],dx=e[0]-x,dz=e[1]-z,l=Math.hypot(dx,dz);
      if(l<9)continue;
      const useX=Math.abs(dx)>Math.abs(dz),delta=useX?dx:dz,o=useX?x:z;
      const [lo,hi]=range.map(v=>(v-o)/delta*l).sort((a,b)=>a-b);
      const from=Math.max(2.4,lo),to=Math.min(l-2.4,hi);
      if(to<from+1.7)continue;
      const s=side==='east'?(dz>0?-1:1):(dx>0?1:-1);
      const axis=(u,n)=>[x+(u*dx-n*dz*s)/l,z+(u*dz+n*dx*s)/l];
      const n0=width*.5+.68;
      rectanglesAlong(axis,from,to,[[n0,n0+.17,'gutter'],[n0+.225,n0+1.46,mat]],3.9,
        P=>P.every(p=>clear(p,.24)),add);
    }
  }
  // Spare stretches are vegetated rather than making a continuous,
  // artificial promenade or crossing. Widths hug the rooted bank.
  for(const [s,a,b] of [[-1,-1573,-1466],[1,-1575,-1469]]){
    const axis=(z,v)=>[sides(quay,z)+v*s,z];
    for(const [lo,hi] of [[7.75,9.20],[12.87,14.85]]){
      if(s<0&&lo>9)continue;
      rectanglesAlong(axis,a,b,[[lo,hi,'understory']],5.2,P=>P.every(p=>clear(p,.40)),add);
    }
  }
  for(const [mat,ring] of yardCandidates)if([...ring,ring[0].map((v,i)=>(v+ring[2][i])*.5)].every(p=>clear(p,.33)))add(mat,ring);
  const anchors=rootClusters.map(([z,sign,gap,s,k])=>[sides(quay,z)+sign*gap,z,s,k]).concat(northPockets);
  const trees=[];
  for(const [x,z,original,scale] of anchors){
    if(!clear([x,z],original==='semak_tropis'?.94:1.14))continue;
    if([...existingTrees,...trees].some(t=>Math.hypot(x-t[0],z-t[1])<(original==='semak_tropis'?2.25:4.0)))continue;
    if(surfaces.some(({mat,ring})=>mat!=='understory'&&closest(x,z,[ring])<.24))continue;
    // Pre-fit broad crowns to the native water gate. Clusters on the narrow
    // embankment use tiered compact trees rather than failing all previews.
    const near=water(x,z)<4.4 || wet(x,z,4.4);
    const s=near&&['trembesi','angsana','beringin'].includes(original)?'ketapang_tier':original;
    const k=near&&s==='ketapang_tier'?Math.min(scale,.86):scale;
    trees.push([x,z,s,k]);
  }
  return {surfaces,trees};
}

export function dressHarmoniRearParcels(ctx){
  if(!ctx?.REC?.w||!ctx.roadIntel||!ctx.getGroundY||!ctx.state)return null;
  const {REC,pts2,LMK,LK,getGroundY}=ctx;
  const paths=(rec,keys,width)=>rec.filter(r=>keys.has(r.id)&&r.p?.length>=4)
    .map(r=>({id:r.id,width:width(r),points:pts2(r.p)}));
  const waters=paths(REC.w,waterIds,r=>r.wd??r.w??14);
  const roads=paths(REC.r??[],new Set(roadEdges.map(r=>r[0])),r=>r.w??3.2);
  const q=ctx.Qd??.5;
  const buildings=REC.b.filter(r=>!r._skipOverlap&&r.r?.[0]?.some((x,i,a)=>i%2===0&&isLocal([x*q,a[i+1]*q])))
    .map(r=>pts2(r.r[0]));
  const trees=ctx.state.EXTRA_TREES??=[];
  const plan=planHarmoniRearParcels({buildings,waters,roads,existingTrees:trees,
    clearRoad:(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:18}),
    wet:(x,z,pad)=>ctx.isInOpenWater?.(x,z,pad),ground:getGroundY});
  const {solid}=civicKit(ctx);
  const colors={
    gutter:[0x67665e,.91,.19],paver:[0x9b9286,.89,.196],stone:[0x8a8986,.93,.185],
    understory:[0x4f5338,.96,.11],yard:[0x777671,.91,.161],
  };
  // Batch by finish, with terrain-bound topfaces. Open joints between
  // separate pieces and no overdraw over the roadway or older verge.
  for(const [key,[color,rough,y]] of Object.entries(colors)){
    const geo=[];
    for(const {mat,ring} of plan.surfaces){
      if(mat!==key)continue;
      const pts=ring.map(([x,z])=>[x,getGroundY(x,z)+y,z]);
      if((pts[1][0]-pts[0][0])*(pts[2][2]-pts[0][2])-(pts[1][2]-pts[0][2])*(pts[2][0]-pts[0][0])>0)pts.reverse();
      geo.push(...LK.quad(...pts));
    }
    if(geo.length)LMK.put(solid(color,'hmpRear'+key,rough,.015),LK.tris(geo),-1,{role:'harmoni-rear-'+key});
  }
  for(const [x,z,s,k] of plan.trees)trees.push([x,z,s,k,1.12,4,getGroundY(x,z)+.105]);
  return plan;
}
