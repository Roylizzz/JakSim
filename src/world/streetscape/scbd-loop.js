import { pacificNetworkIds, preparePacificNetwork } from './pacific-network.js';
// Dated Street View / source nodes and coverage in docs/research/scbd-loop.md.
// These are at-grade, one-way pairs. Coordinates check the local half-metre
// extract, not arbitrary streets with similar names. Do not move road nodes.
const west='w551619695', park='w650411424', north='w18565468', south='w18565473';
const owners=new Set([...pacificNetworkIds,west,park,north,south,'w650564063','w650411429','w651984538','w28197697','w28191691','w650411432','w651990904',
  'w652553883','w652553884','w18057975','w652355153','w22094234','w749330604','w650428282','w745183844','w28191657']);
const same=(p,x,z)=>p[0]===x && p[1]===z;
const near=(line,x,z,q)=>{
  for(let k=2;k<line.length;k+=2) {
    const ax=q*line[k-2], az=q*line[k-1], dx=q*line[k]-ax, dz=q*line[k+1]-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    if ((x-ax-dx*t)**2+(z-az-dz*t)**2<64) return true;
  }
  return false;
};

export function prepareScbdLoop(DX,q,roads) {
  let eastway;
  const ways=new Map(), cuts=new Map(), added=new Map(), mute=new Map();
  const loop={ ways, cuts, added, mute };
  if (q!==0.5) return loop;
  for (const rd of roads) {
    const r=rd.r;
    if (r.id==='w28197468') eastway=rd;
    if (owners.has(r.id) && r.o===1 && !r.y && !r.ly && !r.tn && !r.underpass &&
        (r.c==='secondary' || r.c==='secondary_link')) ways.set(r.id,rd);
  }
  function add(id,line,carriers,sourceNode) {
    const rows=DX.xw?.d||[];
    for(const [rd,s] of carriers) {
      const [x,z]=rd.pl.at(s);
      if(rows.some(a=>near(a,x,z,q))) return; // mapped ways, either direction, win
    }
    const md={i:rows.length,id:'scbd_loop_'+id,...(sourceNode?{sourceNode}:{})};
    DX.xw={k:'xw',...DX.xw,d:[...rows,line]};
    if(DX.xwMeta?.d) DX.xwMeta={...DX.xwMeta,d:[...DX.xwMeta.d,md]};
    const paintY=Math.max(...carriers.map(([rd])=>rd.y0))+0.018;
    added.set(line,{id,paintY,carriers});
    for(const [rd,s] of carriers) cuts.set(rd.r.id,s);
  }
  // Signal nodes survive only in the canonical metadata. Legacy still has
  // the exact inbound/outbound seam. Never invent signal controllers.
  for(const [id,way,approach,node,x,z,s] of [
    ['west',west,'w650564063','n4539201775',-2038,4497,4.5],
    ['lot17',park,'w650411429','n6101614450',-2044.5,5004.5,3.2],
  ]) {
    const rd=ways.get(way),before=ways.get(approach);
    if(!rd || !before || rd.r.w!==8 || before.r.w!==8 || !same(rd.pl.p[0],x,z) ||
       !same(before.pl.p.at(-1),x,z) || rd.pl.L<s+6) continue;
    if(DX.sigMeta?.d?.length && !DX.sigMeta.d.some(v=>
      v.id===node && v.cross && v.qx*q===x && v.qz*q===z)) continue;
    const [px,pz,tx,tz]=rd.pl.at(s);
    if(tz>-.93) continue;
    const line=[-5.25,5.25].flatMap(u=>[Math.round((px-tz*u)/q),Math.round((pz+tx*u)/q)]);
    add(id,line,[[rd,s]],node);
  }
  // One path across both carriageways. Native clipping must produce two
  // stripes and leave the 2.3m refuge free, never paint a band across it.
  const a=ways.get(north), b=ways.get(south);
  if(a && b && a.r.w===6.7 && b.r.w===6.7 && same(a.pl.p[0],-1967.5,5224) &&
    same(b.pl.p.at(-1),-1958,5214) && a.pl.L>30 && b.pl.L>30) {
    const sa=13.5, sb=b.pl.L-3.5;
    const [x,z,,tz]=a.pl.at(sa), [u,v,,tv]=b.pl.at(sb);
    if(Math.abs(z-v)<0.10 && tz<-.99 && tv>.99 && u-x>8.8 && u-x<9.4)
      add('tulodong',[-1971.5,5210.5,-1953.5,5210.5].map(t=>t/q),[[a,sa],[b,sb]]);
  }

  // Suppress only the two side-by-side procedural stripes at the Senopati
  // merge, and those painted across the two sides of the northbound fork.
  // 16/32: ground.js skipZebS/E. Preserve the remote end of every way.
  const suppress=(id,start,x,z)=>{
    const rd=ways.get(id);
    if(rd && same(rd.pl.p.at(start?0:-1),x,z)) mute.set(id,start?16:32);
  };
  // Ciawi I splits the same one-way main. The endpoint shader and
  // pedestrian binder each proposed two zebras 9 m apart at this seam,
  // despite no matching crossing in either xw table. Preserve Wolter.
  if (ways.has('w745183844') && ways.has('w28191657')) {
    suppress('w745183844',false,-2247.5,6088.5);
    suppress('w28191657',true,-2247.5,6088.5);
  }
  suppress('w28197697',true,-1964,5298.5);
  suppress('w651984538',false,-1964,5298.5);
  suppress(north,false,-1980.5,5114.5);
  suppress('w28191691',true,-1980.5,5114.5);
  suppress('w650411432',true,-1980.5,5114.5);
  // Westway / Gatot: two explicit crossing:markings=zebra nodes.
  // Keep independent anchors: a single midpoint on the refuge falls
  // outside the traffic binder's reach on both carriageways.
  const out=ways.get('w652553883'), inbound=ways.get('w652553884');
  if (out && inbound && out.r.w===7 && inbound.r.w===8 &&
      same(out.pl.p.at(-1),-1405.5,4402) && same(inbound.pl.p[0],-1394.5,4417) &&
      same(out.pl.p[1],-1411.5,4406) && same(inbound.pl.p[1],-1401,4421.5)) {
    add('gatot-out',[-1414.5,4402.5,-1409.5,4410].map(t=>t/q),
      [[out,out.pl.c[1]]], 'n13630389486');
    add('gatot-in',[-1404,4417.5,-1398.5,4426].map(t=>t/q),
      [[inbound,inbound.pl.c[1]]], 'n13630389487');
  }

  // Curb cuts only where a mapped path actually intersects the approach.
  // Unmarked nodes are NOT zebras. Suppress shader and NPC impostors at
  // the same mouth, without affecting the opposite end of the way.
  const access=loop.accessCuts=new Map(), extraCuts=loop.extraCuts=new Map();
  const connect=(id,x,z,mask=0)=>{
    const rd=ways.get(id);
    if(!rd) return;
    let dist=.25,at;
    for(let i=1;i<rd.pl.p.length;i++) {
      const [a,b]=rd.pl.p[i-1], [u,v]=rd.pl.p[i], dx=u-a,dz=v-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(x-a-dx*t,z-b-dz*t);
      if(d<dist) {dist=d;at=rd.pl.c[i-1]+t*(rd.pl.c[i]-rd.pl.c[i-1]);}
    }
    if(at===undefined) return;
    if(access.has(id)) extraCuts.set(id,at);
    else access.set(id,at);
    if(mask) mute.set(id,(mute.get(id)||0)|mask);
  };
  if (ways.has('w18057975') && ways.has('w652355153')) {
    connect('w18057975',-2528.5,4558.5,16);
    connect('w18057975',-2536,4548.5);
    connect('w652355153',-2521,4553,32);
    connect('w652355153',-2528,4543.5);
  }
  if (ways.has('w749330604') && ways.has('w22094234')) {
    connect('w749330604',-2028,4279);
    connect('w22094234',-2066.5,4310.5,32);
    connect('w22094234',-2085,4307);
  }
  connect('w650428282',-2146,5212.5);
  if(ways.has('w650428282')) connect('w28197697',-1889.5,5343);
  preparePacificNetwork(loop,eastway,(x,z)=>(DX.xw?.d||[]).some(a=>near(a,x,z,q)));
  return loop;
}

// Split the actual 3D kerb sampled at 4.2m, including segments that leap
// across the crossing. Never rejoin an existing driveway gap.
export function openLoopKerb(points,s) {
  if(!Number.isFinite(s)) return points;
  const a=s-2,b=s+2,out=[];
  let prev=null;
  for(const p of points) {
    if(prev && p && prev[4]<b && p[4]>a) {
      const at=t=>prev.map((u,i)=>u+(p[i]-u)*(t-prev[4])/(p[4]-prev[4]));
      if(prev[4]<a) out.push(at(a));
      out.push(null);
      if(p[4]>b) out.push(at(b));
    }
    if(!p || p[4]<=a || p[4]>=b) out.push(p);
    prev=p;
  }
  return out;
}
