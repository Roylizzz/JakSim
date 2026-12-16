// OSM 2026-12-08, both atlas versions. Public movements only. In the
// canonical atlas xwMeta carries IDs, in the legacy one match the exact
// directed polyline. Never replace reordered, moved or remapped crossings.
// The two walks across Pejompongan stop on the carriageway centrelines:
// connect them to the actual south footway and the north sidewalk instead.
const P='w28229175', N='w320137104';
const specs = [
  {
    id:'w760400329', raw:[-2867,2243.5,-2871,2234],
    path:[-2864.5,2251.5,-2867,2243.5,-2871,2234,-2873.5,2227.75],
    hosts:[[P,-2867,2243.5],[N,-2871,2234]], marked:true, signal:true
  },{
    id:'w760400330', raw:[-2693.5,2181.5,-2696.5,2171],
    path:[-2689.25,2191.03,-2693.5,2181.5,-2696.5,2171,-2698.4,2165.05],
    hosts:[[P,-2693.5,2181.5],[N,-2696.5,2171]], marked:true
  },{
    id:'w1486028767', raw:[-2864.5,2251.5,-2866.5,2253,-2869,2253],
    next:'w1486028769', tail:[-2869,2253,-2870,2253,-2873,2253,-2875,2253.5,-2879.5,2256,-2882.5,2257.5],
    hosts:[['w760401172',-2869,2253],['w320137101',-2879.5,2256]], marked:true
  },
  // crossing:markings=no. Retain the movement, including traffic priority,
  // but never infer painted stripes from the existence of a footway.
  {id:'w1486028775',raw:[-2688,2190.5,-2685,2190,-2675.5,2188],hosts:[['w1214928085',-2685,2190]]},
  {id:'w1486028777',raw:[-2856.5,2274,-2856.5,2279.5],
   path:[-2858.45,2271.45,-2856.5,2274,-2856.5,2279.5],hosts:[['w1107861992',-2856.5,2274],['w1486028771',-2856.5,2274]]},
  {id:'w1486028778',raw:[-3001.5,2306.5,-3008,2309.5,-3014.5,2311.5],hosts:[['w28229376',-3008,2309.5]]},
  {id:'w1486028780',raw:[-3083,2350.5,-3082.5,2356,-3082,2360],hosts:[['w18757363',-3082.5,2356]]},
  {id:'w1486028783',raw:[-3092,2362,-3104.5,2365,-3107,2366],hosts:[['w758911285',-3104.5,2365]]}
];

// OSM lane_markings=no. Never change lane counts, directions or speed
// classes to correct paint. These toggles affect the road shader only.
export const unlinedSlipi = new Set([
  'w28229340','w28799344','w28799347','w504950090','w557524216','w557524217',
  'w698801856','w736934494','w756150147','w760494170','w1220261326','w1265685673'
]);
// A slip road end, a merge and the foot of a bridge do not constitute a
// surface crossing. The mapped pedestrian movements above remain active.
export const slipiRamps = new Set([
  'w18757363','w28229362','w28229376','w320137101','w320140045',
  'w760401172','w320137099','w307011101','w1120512642',
  'w504950090','w557524217','w698801856','w736934494'
]);

// Only the approach end facing a split is suppressed.
export const slipiSplitMask = id =>
  id==='w757042427' ? 32 : id==='w1378249883'||id==='w28789245' ? 16 : 0;

function project(pl,x,z){
  let best=Infinity,point,s;
  for(let i=1;i<pl.p.length;i++){
    const [a,b]=pl.p[i-1],dx=pl.p[i][0]-a,dz=pl.p[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    const d=(a+t*dx-x)**2+(b+t*dz-z)**2;
    if(d<best){best=d;point=[a+t*dx,b+t*dz];s=pl.c[i-1]+t*(pl.c[i]-pl.c[i-1]);}
  }
  if(best<=.7**2)return {point,s};
}

export function prepareSlipiWalks(DX,q,roads,PL){
  if(q!==.5||!DX.xw?.d)return;
  const byId=new Map();
  for(const rd of roads)if(!rd.yfn && !rd.r.y && !rd.r.underpass &&
    rd.pl.p.some(([x,z])=>x> -3130&&x< -2590&&z>2100&&z<2440))byId.set(rd.r.id,rd);
  if(byId.get(P)?.r.w!==10.1||byId.get(N)?.r.w!==10.1)return;
  const match=(id,raw)=>{
    const i=DX.xw.d.findIndex(line=>line.length===raw.length && line.every((v,k)=>v*q===raw[k]));
    if(i<0||DX.xwMeta?.d&&!DX.xwMeta.d.some(r=>r.i===i&&r.id===id))return;
    return DX.xw.d[i];
  };
  const arms=new Map(),omit=new Set(),cuts=new Map(),walks=[];
  const cut=(id,s,w)=>{
    if(!cuts.has(id))cuts.set(id,[]);
    cuts.get(id).push([s-w,s+w,true]);
  };
  for(const {id,raw,path,next,tail,hosts,marked,signal} of specs){
    const a=match(id,raw),b=next&&match(next,tail);
    if(!a||(next&&!b))continue;
    const links=hosts.map(([key,x,z])=>{
      const rd=byId.get(key),hit=rd&&project(rd.pl,x,z);
      return hit && {id:key,...hit};
    });
    if(!links.every(Boolean))continue;
    const xy=path || (tail?[...raw,...tail.slice(2)]:raw);
    const line=xy.map(v=>v/q), points=[];
    for(let j=0;j<xy.length;j+=2)points.push([xy[j],xy[j+1]]);
    const pl=new PL(points);
    // The legacy extract drops the crossing signals but retains their
    // exact shared way. Restore the verified pair without replacing its
    // other signal nodes or changing the canonical DX.sigMeta ordering.
    if(signal && !DX.sigMeta?.d && DX.sig?.d){
      const d=DX.sig.d.slice();
      for(const [x,z] of [[-5734,4487],[-5742,4468]]){
        if(!d.some((v,i)=>!(i%2)&&v===x&&d[i+1]===z))d.push(x,z);
      }
      DX.sig={...DX.sig,d};
    }
    omit.add(a);
    if(b)omit.add(b);
    for(const hit of links)cut(hit.id,hit.s,2.6);
    if(signal)cut('w756150147',0,2.6);
    const info={crossingArm:id,trafficHits:links,...(!signal&&!next&&{uncontrolled:true})};
    if(marked)arms.set(line,info);
    else walks.push({...info,kind:'osm', unmarked:true, pl, p0:points[0],p1:points.at(-1),
      mid:pl.at(pl.L/2).slice(0,2), L:pl.L,w:2,y:.24,activePeds:0});
  }
  // On the Dipo side only an uncontrolled node is mapped. No basis to
  // paint stripes; preserve the pedestrian link at the actual road vertex,
  // not at the commercial driveway 4.5 metres farther along.
  const dipo = byId.get('w28229340');
  if(dipo?.r.w===8 && dipo.pl.p.some(([x,z])=>x===-2953&&z===2167)){
    const hit=project(dipo.pl,-2953,2167);
    const [x,z,tx,tz]=dipo.pl.at(hit.s);
    const [p0,p1]=[-5.1,5.1].map(u=>[x+tz*u,z-tx*u]);
    const pl=new PL([p0,p1]);
    walks.push({kind:'osm',crossingArm:'n13658928923',trafficHits:[{id:dipo.r.id,...hit}],
      uncontrolled:true, unmarked:true, pl,p0,p1,mid:[x,z],L:pl.L,w:2,y:.24,activePeds:0});
    cut(dipo.r.id,hit.s,1.75);
  }
  // Two mapped service drives intersect the public footway in front of
  // the podium. No raised road kerb across either return or walking line.
  for(const [id,x,z,span] of [
    ['w1107861991',-2823,2229,3.1],['w1214928085',-2674.5,2176.5,4],
  ]){
    const main=byId.get(P),link=byId.get(id);
    const hit=project(main.pl,x,z);
    if(hit&&link?.r.c==='service'&&project(link.pl,x,z))cut(P,hit.s,span);
  }
  return {arms,omit,walks,cuts};
}
