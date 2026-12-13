// Existing Sudirman footway & one-way cycle track, IDX to Sequis Centre.
// Source nodes in docs/research/scbd-sudirman-frontage.md. No new zebras,
// road edges, entrances, or traffic graph nodes inferred from proximity.
const WALK='w998288836', BIKE='w1263520690';
const gates=[
  // intersecting vehicle way, sidewalk node XZ, cycle node XZ
  ['w749330604',-2028,4279],
  ['w22094234',-2066.5,4310.5,-2085,4307],
  ['w454806860',-2186.5,4379.5,-2189.5,4375],
  ['w458016259',-2224.5,4407.5,-2230,4399.5],
  ['w1109105146',-2289,4447,-2293.5,4440],
  ['w1109105151',-2309.5,4461,-2314,4453.5],
  ['w755874317',-2337.5,4479,-2342,4472],
  ['w1109105149',-2347.5,4486,-2352,4479],
  ['w1109105148',-2367.5,4500.5,-2372,4493],
  ['w1109105145',-2383,4509,-2386.5,4503.5],
];
const main=['w651934657','w1249938297'];
const ways=new Set([WALK,BIKE,'w1481292144',...main,...gates.map(g=>g[0]),'w1263520676','w1263520677','w1263520678']);
const has=(p,x,z)=>p.findIndex(([u,v])=>x===u && z===v);

// Project the mapped crossing onto the final filleted vehicle ribbon.
function project(pl,x,z) {
  let best=Infinity, s=0;
  for(let i=1;i<pl.p.length;i++){
    const [a,b]=pl.p[i-1], [u,v]=pl.p[i], dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    const d=(a+t*dx-x)**2+(b+t*dz-z)**2;
    if(d<best){best=d;s=pl.c[i-1]+(pl.c[i]-pl.c[i-1])*t;}
  }
  return {s,d:Math.sqrt(best)};
}

export function prepareSudirmanFrontage(q,roads) {
  if(q!==.5)return;
  const local=new Map();
  for(const rd of roads) {
    const {r}=rd;
    if(ways.has(r.id) && !r.ly && !r.y && !r.tn && !r.bk && !r.underpass && !rd.yfn)
      local.set(r.id,rd);
  }
  const walk=local.get(WALK),bike=local.get(BIKE);
  if(walk?.r.c!=='footway'||walk.r.w!==2||bike?.r.c!=='cycleway'||bike.r.w!==2.2||bike.r.o!==1)return;
  const cuts=new Map();
  // At the Southway bend, one kerb meets the path 3 m beyond the
  // crossing node. Intersect BOTH edges; stopping at the centreline
  // leaves part of the inside kerb standing through the pedestrian way.
  function open(rd,path,s){
    const radius=rd.r.w/2+.16;
    let lo=Infinity,hi=-Infinity;
    for(let k=Math.max(0,s-radius-4);k<=Math.min(rd.pl.L,s+radius+4);k+=.2){
      const [px,pz,dx,dz]=rd.pl.at(k);
      for(const dir of [-1,1]) {
        if(project(path.pl,px+dir*dz*radius,pz-dir*dx*radius).d>=path.r.w/2+.32) continue;
        lo=Math.min(lo,k-.2);
        hi=Math.max(hi,k+.2);
      }
    }
    if(lo>=hi)return;
    if(!cuts.has(rd.r.id))cuts.set(rd.r.id,[]);
    cuts.get(rd.r.id).push([lo,hi,true]);
  }
  for(const [id,x,z,a,b] of gates) {
    const rd=local.get(id);
    const north=id==='w749330604'||id==='w22094234';
    if(!rd || rd.r.c!==(north?'secondary':'service') || rd.r.w!==(north?6.7:3.5))continue;
    for(const [path,u,v] of [[walk,x,z],[bike,a,b]]) {
      if(u===undefined || has(path.pl.p,u,v)<0 ||
          !rd.r.p.some((n,i)=>i%2===0&&n*q===u&&rd.r.p[i+1]*q===v)) continue;
      const {s,d}=project(rd.pl,u,v);
      if(d>.25||s<1||s>rd.pl.L-1) continue;
      open(rd,path,s);
    }
  }
  // The later private egress crosses both public ribbons geometrically
  // but carries NO highway=crossing node. Only recess its kerb; do not
  // connect the traffic graph, paint a zebra or add a pedestrian signal.
  const exit=local.get('w1481292144');
  if(exit?.r.c==='service'&&exit.r.o===1&&exit.r.w===3.5&&exit.pl.p.length===2&&
    has(exit.pl.p,-2326,4476.5)===0&&has(exit.pl.p,-2337,4459.5)===1) {
    open(exit,walk,4.1);
    open(exit,bike,12.9);
  }
  if(!cuts.size)return;
  const owned=new Set();
  for(const id of main){
    const rd=local.get(id);
    if(rd?.r.c==='primary'&&rd.r.w===13.4&&rd.r.o===1 &&
      rd.pl.p.every(([x,z])=>x>=-2391&&x<=-2052&&z>=4273&&z<=4498))owned.add(id);
  }
  const paths=[...local.values()].filter(rd=>rd.r.c==='footway'||rd.r.c==='cycleway');
  // Only the surveyed stretches between the known access mouths.
  // Stations relative to C. Positive v points towards the bike lane.
  const beds=[];
  const reserved=(x,z,pad=0)=>{
    if(x< -2394||x> -1989||z<4243||z>4519||Math.abs(z-4395+(x+2200)*.65)>54)return false;
    if(paths.some(p=>project(p.pl,x,z).d<p.r.w/2+pad))return true;
    for(const b of beds){
      const dx=x-b.x,dz=z-b.z;
      if(Math.abs(dx*b.tx+dz*b.tz)>b.l+.55+pad)continue;
      const v=dz*b.tx-dx*b.tz;
      if(v>.99-pad && v<b.v+b.w+pad)return true;
    }
    return false;
  };
  // Retain the profile only when the actual local alignment is present.
  const complete=owned.size===2&&gates.every(g=>cuts.get(g[0])?.length===(g.length===5?2:1)) &&
    has(walk.pl.p,-2156,4359.5)!==-1 && has(walk.pl.p,-2102,4325)!==-1;
  if(complete){
    const c=walk.pl.c[has(walk.pl.p,-2156,4359.5)];
    // Keep the folded corner at the Sequis bridge, the two exchange
    // plaza returns and the bank's digital frontage clear of trunks.
    for(const [u,l,v,w,tree] of [
      [-44,3.95,2.54,.73],[-25,4.55,2.29,.65],[-12,3.6,2.19,.63],
      [11,4.35,2.17,.62],[24,3.85,2.32,.68],[44,3.05,2.92,.75],
      [63,5.14,3.94,.87],[92,3.75,4.08,.88,'glodokan'],
      [111,6.70,4.42,1.05,'ketapang_tier'],[131,5.05,4.08,.96,'glodokan'],
      [144,4.5,3.86,.96],[172,5.15,4.0,.94,'ketapang_tier'],
      [195.5,5.8,4.1,.98,'glodokan'],[242,4.4,4.04,.89,'ketapang_tier'],
    ]){
      const [x,z,tx,tz]=walk.pl.at(c+u);
      if(x< -2365||x> -2102||z<4325||z>4500||tx>-.58||tz<.36)continue;
      beds.push({x,z,tx,tz,l,v,w,tree});
    }
  }
  return {cuts,walk,bike,beds,owned:complete?owned:new Set(),reserved};
}
