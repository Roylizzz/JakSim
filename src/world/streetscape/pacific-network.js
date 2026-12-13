// Only the matched public one-way links in the Dec 8 Jakarta extract.
// See docs/research/scbd-pacific-network.md. No widening, node movement,
// new road paint, invented turning permission or added signal controller.
const lanes = new Map([
  // id -> [start x, z, end x, z, width, marked/tagged lanes, class]
  ['w637686423',[-1879.5,4612,-1870.5,4668.5,5.5,1,'secondary_link']],
  ['w28197304',[-1867.5,4619.5,-1723.5,4666,5.5,1,'secondary_link']],
  ['w760239631',[-1723.5,4666,-1714.5,4674,10,2,'secondary_link']],
  ['w760239632',[-1714.5,4674,-1685,4711,5.5,1,'secondary_link']],
  ['w457858652',[-1700,4706,-1707,4757,5.5,1,'secondary_link']],
  ['w652238731',[-1863.5,4570.5,-1867.5,4619.5,10,2,'secondary']],
  ['w535867317',[-1698,4709,-1676.5,4736.5,10,1,'secondary']],
  ['w22093984',[-1723.5,4766.5,-1870,4835.5,8,1,'secondary']],
]);

// A procedural stripe on each side of a single split is not two
// independent pedestrian links. Remove the conflicting pair together.
// Verify both directional endpoints; never drop mapped crossings.
const pairs = [
  ['w650564060','w551619696',-1908,4440.5],
  ['w551619696','w650564059',-1884.5,4501],
  ['w650540794','w115331572',-2005.5,4663.5],
  ['w650411426','w650447889',-2050,4753.5],
  ['w759497242','w652556206',-1873.5,4750],
  ['w652238731','w28197304',-1867.5,4619.5],
  ['w637686423','w759497242',-1870.5,4668.5],
  ['w760213441','w22094392',-2229,4684.5],
  ['w760213441','w28197433',-2229,4684.5],
];

const exit = 'w1298951392';
export const pacificNetworkIds = new Set([...lanes.keys(),exit,...pairs.flatMap(p=>p.slice(0,2))]);
const same = (p,x,z)=>p[0]===x && p[1]===z;

export function preparePacificNetwork(loop, eastway, hasNativeCrossing) {
  const {ways,mute,accessCuts}=loop;
  const at=id=>{
    const rd=ways.get(id);
    if (rd && !rd.yfn && !rd.r.bk && !rd.r.y && !rd.r.ly && !rd.r.tn &&
        !rd.r.underpass && rd.r.o===1) return rd;
  };
  loop.laneCounts=new Map();
  for (const [id,[x,z,u,v,w,n,c]] of lanes) {
    const rd=at(id);
    if (rd && rd.r.w===w && rd.r.ln===n && rd.r.c===c &&
        same(rd.pl.p[0],x,z) && same(rd.pl.p.at(-1),u,v))
      loop.laneCounts.set(rd.r,n);
  }
  const skip=(id,mask)=>mute.set(id,(mute.get(id)||0)|mask);
  for (const [a,b,x,z] of pairs) {
    const from=at(a), to=at(b);
    if (from && to && from.pl.L>40 && to.pl.L>40 &&
        same(from.pl.p.at(-1),x,z) && same(to.pl.p[0],x,z)) {
      skip(a,32); skip(b,16);
    }
  }

  // A slip branches at grade from the *end* of the rising ramp. Both
  // generated paths terminated inside the fork/merge on the adjacent road.
  const slip=at(exit), merge=at('w760239632');
  if (slip && eastway?.r.underpass && eastway.r.o===1 && merge &&
      same(slip.pl.p[0],-1751.5,4665.5) && same(slip.pl.p.at(-1),-1707.5,4683) &&
      eastway.pl.p.some((p,i)=>same(p,-1751.5,4665.5) && Math.abs(eastway.yfn?.(eastway.pl.c[i])-slip.y0)<.06) &&
      merge.pl.p.some(p=>same(p,-1707.5,4683))) skip(exit,48);

  // The PBF contains highway=crossing + crossing=uncontrolled on Southway,
  // not a paint specification. Open the actual kerbs without adding paint.
  const id='w652556206', rd=at(id);
  if (!rd || rd.r.c!=='secondary' || rd.r.w!==8 || rd.r.ln!==3 ||
      !same(rd.pl.p[0],-1873.5,4750) || !same(rd.pl.p.at(-1),-1875.5,4819.5) ||
      hasNativeCrossing(-1875,4802.5)) return;
  const i=rd.pl.p.findIndex(p=>same(p,-1875,4802.5));
  if (i<1 || i>=rd.pl.p.length-1) return;
  const s=rd.pl.c[i], [x,z,tx,tz]=rd.pl.at(s);
  if (tz<.99) return;
  // Keep the unmarked approach free of a second zebra 12.5 m downstream.
  skip(id,32);
  accessCuts.set(id,s);
  loop.parkEast={x,z,tx,tz,y0:rd.y0,sourceNode:'n6684299819',id};
}

