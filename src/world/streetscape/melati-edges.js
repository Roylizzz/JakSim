// Two separate one-way carriageways. The atlas assigns the total width
// to EACH one, including the tiny links at the far end. Keep the lane
// centres, junctions and turns. 5.2 m is a visual fit, not a survey.
const avenue = new Map([
  ['w1526725990',[-1269.5,1452,-1269,1423]],
  ['w158408710',[-1273.5,1574.5,-1273.5,1566.5,-1273.5,1556,-1269.5,1452]],
  ['w897337626',[-1274,1582,-1273.5,1574.5]],
  ['w1063583039',[-1260,1424,-1260.5,1450.5]],
  ['w1526725991',[-1260.5,1450.5,-1264,1558,-1264.5,1567,-1265,1575.5]],
  ['w1063583038',[-1265,1575.5,-1265.5,1583]],
]);
export function prepareMelatiSections(roads,q) {
  if(q!==.5)return;
  const pair=roads.filter(r=>avenue.has(r.id));
  if(new Set(pair.map(r=>r.id)).size!==avenue.size||pair.length!==avenue.size)return;
  for(const r of pair) {
    const ref=avenue.get(r.id);
    if(r.y||r.ly||r.tn||r.bk||r.underpass||r.c!=='residential'||r.o!==1||r.ln!==1||
      r.w!==10||r.p?.length!==ref.length||!ref.every((v,i)=>v===r.p[i]*q))return;
  }
  for(const r of pair){r.w=5.2;r._melatiPair=true;}
}
export const melatiAvenue=r=>r._melatiPair && r.w===5.2&&avenue.has(r.id)&&r.o===1&&r.ln===1&&!r.y&&!r.underpass;
export const melatiCourt=r=>r.id==='w985470923'&&r.o===1&&r.ln===1&&!r.y&&!r.underpass&&
  (r.w===2.6||r.w===4.5)&&r.p?.[0]===-2199&&r.p[1]===3170&&r.p.at(-2)===-2194&&r.p.at(-1)===2889;
export const RUKO_BAYS=[[1439.5,1454.5],[1465,1490.5],[1505,1530.5],[1540.5,1556]];
export const COURT_CUTS=[[1499.5,1506.5],[1513,1516],[1522.5,1529.5]];

// The right-hand normal of each carriageway points *into* the median on -1.
// Only the outer directional walk gets a pedestrian anchor. No invisible
// pedestrian path or rail of concrete kerbs through the planted islands.
export function melatiKerbCuts({r,pl},side) {
  let cuts;
  if(side===1 && melatiAvenue(r) && (r.id==='w1063583039'||r.id==='w1526725991')) cuts=RUKO_BAYS;
  else if(side===1&&melatiCourt(r)) cuts=COURT_CUTS;
  if(!cuts)return;
  const spans=[];
  for(const [lo,hi] of cuts) {
    for(let i=1;i<pl.p.length;i++) {
      const az=pl.p[i-1][1],bz=pl.p[i][1],dz=bz-az;
      if(!dz || Math.max(az,bz)<lo-.14 || Math.min(az,bz)>hi+.14)continue;
      const along=z=>pl.c[i-1]+(z-az)*(pl.c[i]-pl.c[i-1])/dz;
      const a=along(lo-.14), b=along(hi+.14);
      const start=Math.max(pl.c[i-1],Math.min(a,b)),end=Math.min(pl.c[i],Math.max(a,b));
      if(start<=end)spans.push([start-.002,end+.002]);
    }
  }
  return spans;
}
