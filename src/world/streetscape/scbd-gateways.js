// Mapped OSM/PBF approaches, not a radial override. Evidence and limits in
// docs/research/scbd-gateways.md. Half-metre endpoints must still agree.
const semanggi = [
  ['syn_sem_gap1_e','w11669102','w28197102',['w551564891'],'w551564890'],
  ['syn_sem_gap2_s','w11669062','w760021880',['w551564892'],'w551564893'],
  ['syn_sem_gap3_w','w514053343','w28197106',['w369519940'],'w592542456'],
  ['syn_sem_gap4_n','w28138314','w760021881',['w369519946','w369519948'],'w1103319817'],
];
const junctions = [
  ['w28191657','w685390239',-2249,6065], // Gunawarman / Senjaya (entry)
  ['w28191657','w685390241',-2248.5,6047], // Senjaya return
  ['w202367176','w745183844',-2245.5,6138.5], // Wolter / Gunawarman, at grade
  ['w652298944','w28378113',-2147.5,5894], // Cipayung II / Ciawi IV
  ['w28197757','w761196190',-2296.5,5153.5], // Senopati / District 8 service exit
  ['w652015785','w28207717',-2004.5,5350.5], // Belitung I / III
  ['w567640858','w567641403',-2339,4767.5], // west roundabout exit
  ['w519500171','w731130820',-2221,5425.5], // Gunawarman / Daksa IV
  ['w981177509','w981177508',-1914,5159],   // Tulodong court
  ['w981177511','w981177510',-1945.5,5119.5],
  ['w557560286','w949918833',-1387,4641],   // Gatsu service fork
  ['w751715002','w1227930621',-1402,4266],
  ['w1526635909','w751715002',-1374,4251],
  ['w1526635912','w751715003',-1431,4169.5],
  ['w1526635913','w1227930621',-1449.5,4190.5],
  ['w458624517','w458624518',-1878,3989.5], // Istora / GBK flank
  ['w458624518','w1265051684',-1957.5,4115.5],
  ['w457836434','w457837829',-1902,4222.5], // Polda frontage
  ['w457837836','w457837838',-1825.5,4203.5],
  ['w457837835','w592542528',-1892.5,4296],
  ['w457837835','w457837857',-1859.5,4346.5],
  ['w457837835','w457838807',-1803,4307.5],
];
const idx=['w1244589751','w1244589750','w1244589749'];
const relevant=new Set([...semanggi.flat(2),...junctions.flatMap(a=>a.slice(0,2)),...idx]);
const start=(r,x,z)=>r.p[0]===x*2 && r.p[1]===z*2;
const join=(a,b)=>a.p.at(-2)===b.p[0] && a.p.at(-1)===b.p[1];
const shared=(r,x,z)=>r?.p && !r.y && !r.ly && !r.tn && !r.underpass &&
  r.p.some((a,i)=>!(i%2) && a===x*2 && r.p[i+1]===z*2);

export function idxPortal(roads,q) {
  if(q!==.5) return null;
  let a,b,c;
  for(const r of roads) {
    if (r.id===idx[0]) a=r;
    if (r.id===idx[1]) b=r;
    if (r.id===idx[2]) c=r;
  }
  if (![a,b,c].every(r=>r?.p && r.c==='footway' && r.w===2) ||
      b.p.length!==4 || c.p.length!==4 || a.y || a.ly || !start(a,-2045,4292) ||
      !start(b,-2008,4353) || !start(c,-1995.5,4373.5) || !join(a,b) || !join(b,c) ||
      c.p[2]!==-3932 || c.p[3]!==8824) return null;
  const L=Math.hypot(12.5,20.5);
  return {a,b,c,L,ux:12.5/L,uz:20.5/L,cx:-2001.75,cz:4363.25};
}

export function prepareScbdGateways(roads,stitches,q) {
  const replaced=new Set();
  if(q!==.5) return replaced;
  const byID=new Map();
  for(const r of roads) if(relevant.has(r.id)) byID.set(r.id,r);
  for(const [id,deck,inbound,links,outbound] of semanggi) {
    const fallback=stitches.find(sw=>sw.id===id);
    const upper=byID.get(deck);
    const chain=[inbound,...links,outbound].map(k=>byID.get(k));
    if(!fallback || upper?.bk!=='semanggi1961' || upper.y<6 ||
        !chain.every(r=>r?.p && r.c==='trunk_link' && r.o===1) ||
        !chain.slice(1).every((r,i)=>join(chain[i],r)) ||
        !join(chain[0],fallback) || !join(fallback,chain.at(-1))) continue;
    const lower=chain.slice(1,-1);
    if(!lower.every(r=>r.ly===-1 && r.tn && r.ln===1 && r.w>=6 && r.w<=7)) continue;
    // The existing deck already rises 6.4 m. Layer -1 indicates which
    // road passes below, not a second 3.2 m drop on a 15 m connector.
    for(const r of lower) {
      r.y=0;
      r._semCovered=true;
      r.n ||= fallback.n;
    }
    replaced.add(id);
  }
  for(const [id,peer,x,z] of junctions) {
    const r=byID.get(id);
    if(shared(r,x,z) && shared(byID.get(peer),x,z)) (r._scbdPins??=[]).push([x,z]);
  }
  const portal=idxPortal(byID.values(),q);
  if(portal) {
    // Keep negative pedestrian geometry out of the positive JPO solver.
    // The covered approach descends; the actual tunnel stays below ground.
    for(const r of [portal.b,portal.c]) {
      r._idxAccess=true; r.tn=1; r.y=-3.2;
    }
    portal.b._idxRamp=true;
  }
  return replaced;
}

export const idxY=(r,s,L)=>{
  if(!r._idxRamp) return -3.2;
  const t=Math.max(0,Math.min(1,s/L));
  const level=.262+(1244589751%13)/13*.005; // match roads.js footway seed at approach
  return level-(3.2+level)*t;
};

export function idxCheeks(builder,id,pl,yfn) {
  const [x,z,tx,tz]=pl.at(0), [u,v]=pl.at(pl.L);
  builder.meta=[id,0,-1,0];
  for(const side of [-1,1]) {
    const dx=tz*side*1.115, dz=-tx*side*1.115;
    builder.slopedWall([x+dx,z+dz],[u+dx,v+dz],yfn(0)-.14,.28,yfn(pl.L)-.14,.28,.25,[3,4,0,99],3);
  }
}

// lane_markings=no on named public roads. Suppress legacy lane striping,
// NOT the black/white kerb, NPC crossing anchors, or a verified zebra.
const unlined=new Set(['w28132442','w28132504','w28132517','w28197697','w650564077',
  'w652158009','w652189417','w652189418','w652193633','w652553884','w652553887',
  'w652554680','w652574883','w652574884','w652579485']);
export function scbdFinish(r,cls,loop) {
  if (r.y || r.underpass || cls>7) return cls;
  if (r.id==='w652553885' && r.c==='trunk' && r.o && loop.cuts.has('w652553883')) return cls+48;
  if(unlined.has(r.id) || r._semCovered) return cls+56;
  if(r.c==='footway' && r.w===2 && !r.ly && !r.tn &&
    (r.id==='w998288836'||r.id==='w1263520676'||r.id==='w1263520677'||r.id==='w1263520678'))
    return cls+72; // Istora Mandiri: main Sudirman walk, C, D and accessible lift spur
  if((r.id==='w1263520690'||r.id==='w1263553273') && r.c==='cycleway' && r.w===2.2) return cls+64;
  return cls;
}
