import { concrete, paving_stones, unpaved, unmarked } from './cideng-surfaces.js';

// OpenStreetMap (ODbL), 2026-12-08 PBF; verification in docs/research/cideng-streets.md.
// A fillet may trim either side of these shared vertices, not the actual
// junction. The mate must still be present on the same grade, not merely
// close in XZ. Lite fillets also cut a few joints the desktop sample preserved.
const pins = [
  ['w28932692','w1485547357',-2279,-554],          // Delima / Tomang Pulo V
  ['w28934627','w496078558',-1137.5,-1800],        // Petojo Binatu III / V
  ['w497108774','w497108770',-2361,-930],           // Gang Pelita VI
  ['w497108770','w752900547',-2353.5,-935],
  ['w676197053','w950118411',-1040.5,-1586.5],
  ['w801641965','w880514791',-2470,-1047],          // Tomang local access
  ['w803242003','w803242002',-1948,-1350.5],        // RSUD Tarakan
  ['w1369613263','w1469067916',-1039.5,-1703.5],    // Binatu Gang VI
  ['w1486173571','w1486173570',-1827,-1643.5],      // Cideng Timur service
  ['w676164049','w950261028',-1017.5,-1648.5],
  ['w676197050','w1049270507',-968,-1604.5],
  ['w492512018','w28932323',-1939.5,-1036],
  ['w492512018','w492512036',-1828.5,-1065],
  ['w492512020','w1058437157',-1942,-1046.5],
  ['w492512020','w1420659998',-1831.5,-1076],
  ['w28932343','w1074741418',-2077.5,-1012],
  ['w950273640','w492482611',-2139.5,-1365.5],
  ['w497108683','w950249855',-2342.5,-281.5],
  ['w803242003','w674366437',-1935,-1353],
];
const relevant = new Set(pins.flatMap(([id,peer])=>[id,peer]));
const flat = r => !r.y && !r.ly && !r.tn && !r.underpass;
const vertex = (p,x,z) => {
  for (let i=0;i<p.length;i+=2) if(p[i]===2*x && p[i+1]===2*z) return true;
  return false;
};

// Some old survey records say 3 lanes on 4, 5 or 6 m total width. That
// would put vehicle centres only 1.33 to 2 m apart. Keep the mapped width,
// direction, layer, access and endpoints. Cap the *usable* lanes in the
// simulated cross section, not the source tags. Never widen into the BRT.
const narrow = new Set([
  'w28706686','w28926405','w452354253','w493578197','w493578201','w493578202',
  'w497546914','w497546915','w530465210','w556928952','w634486165','w690361041',
  'w719547460','w749310656','w749310656_w0','w497546914_w0','w754582367','w754810224',
  'w761800953','w761801757','w761853685','w762115406','w762308113','w765634130',
  'w765634131','w765634132','w766127667','w1116757145','w1116757146','w1239781898',
  'w1239781908','w1319726962','w1319726963','w1487759035','w1502540539',
  'w1502540540','w1502540541','w1502540544','w1502540545','w1502540546',
  'w1502544631','w1502544632','w1502544633',
]);
export function prepareCidengSections(roads,q) {
  if(q!==.5) return;
  const mapped=new Map();
  for(const r of roads) {
    if (narrow.has(r.id) && r.o===1 && r.ln===3 && (r.w===4 || r.w===5 || r.w===6) &&
      (r.c==='primary'||r.c==='secondary') && !r.tn && !r.underpass &&
      (flat(r) || r.id==='w1319726962' || r.id==='w493578202')) {
      r.ln=r.w===4 ? 1 : 2;
    }
    if(relevant.has(r.id) && r.p && flat(r)) {
      mapped.set(r.id,r);
      if(r._cidengJoin) r._cidengJoin = undefined;
    }
  }
  for(const [id,peer,x,z] of pins) {
    const r=mapped.get(id), mate=mapped.get(peer);
    if (r && mate && vertex(r.p,x,z) && vertex(mate.p,x,z)) (r._cidengJoin ??= []).push([x,z]);
  }
}

// aRoad2.y is the ROADCLS integer (0..6). Upper groups of eight mark
// surveyed finishes on the existing road. Keep sidewalks in their own
// channel, so no asphalt is added to the walk or to the river.
export function cidengSection(r,cls) {
  if (!flat(r)) return cls;
  if (r.c==='primary' && r.o===1 && r.w>=9.5) {
    if(r.id==='w28225256') return cls+32;  // Tarakan
    if(r.id==='w639939845') return cls+40; // Signora
  }
  if (cls!==2 && cls!==3) return cls;
  if (concrete.has(r.id)) return cls+8;
  if (paving_stones.has(r.id)) return cls+16;
  if (unpaved.has(r.id)) return cls+24;
  return cls;
}
export const cidengNoPaint = r => unmarked.has(r.id) ||
  ((r.c==='living_street'||r.c==='service') && r.ln===1 && r.w<=3.5 &&
   (concrete.has(r.id)||paving_stones.has(r.id)||unpaved.has(r.id)));

const walks = new Set(['w690361041','w639939845','w493578201','w765634131','w634486165']);
export const cidengWalk = r => r.o===1 && r.c==='primary' && flat(r) && walks.has(r.id) ? 1 : 0;

// These specific crossing nodes have crossing:markings=zebra but no
// corresponding footway in either compact extract. Use native clipping,
// pedestrian anchors and end suppression. No new APILL or private decals.
const crossings = new Map([
  ['w765634130',['n13623561694',-1703.5,-891,6]],
  ['w452354253',['n13623561693',-1699,-874.5,6]],
  ['w777913014',['n13635187340',-2659.5,-1028,10]],
]);
function near(line,x,z,q) {
  for(let i=2;i<line.length;i+=2) {
    const ax=q*line[i-2],az=q*line[i-1],dx=q*line[i]-ax,dz=q*line[i+1]-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    if ((x-ax-dx*t)**2+(z-az-dz*t)**2<64) return true;
  }
  return false;
}
// At Kyai Caringin the two RSUD driveways are oblique: the kerb cuts are
// several metres away from the centreline node. Intersect each driveway
// axis with the actual positive kerb, not the road centre or building face.
const gates = new Map([
  ['w28225256', [['w1486173080',-1919,-1369.5], ['w1486173081',-1964,-1361.5]]],
  ['w634486165',[['w674366437',-1840,-1323.5]]],
  ['w690361041',[['w1486173568',-1835.5,-1625.5], ['w1486173569',-1837,-1643.5], ['w1486173573',-1839,-1664]]],
]);
const edges = new Set([...gates.keys(), ...[...gates.values()].flat().map(z=>z[0]), ...crossings.keys()]);
export function prepareCidengEdges(DX,q,roads) {
  const cuts = new Map(), added = new Map(), ways = new Map();
  if(q!==.5) return {cuts,added};
  for (const rd of roads) if(edges.has(rd.r.id) && flat(rd.r)) ways.set(rd.r.id,rd);
  const gap=(id,s,d,both)=>{
    if(!cuts.has(id)) cuts.set(id,[]);
    cuts.get(id).push([s-d,s+d,both]);
  };
  for (const [id,joins] of gates) {
    const base=ways.get(id);
    if(!base || base.r.o!==1 || base.r.c!=='primary') continue;
    for (const [peer,x,z] of joins) {
      const side=ways.get(peer);
      if(!side || side.r.c!=='service') continue;
      const i=base.pl.p.findIndex(p=>p[0]===x && p[1]===z);
      const j=side.pl.p.findIndex(p=>p[0]===x && p[1]===z);
      if(i<1 || (j!==0 && j!==side.pl.p.length-1)) continue;
      const s=base.pl.c[i], [,,tx,tz]=base.pl.at(s);
      const [u,v]=side.pl.p[j===0 ? 1 : j-1];
      const run=(u-x)*tx+(v-z)*tz, across=(u-x)*tz-(v-z)*tx;
      const edge=base.r.w/2+.16;
      if(across<edge) continue;
      const t=run/across;
      gap(id,s+edge*t,Math.max(2.2,(side.r.w*.5+.45)*Math.hypot(1,t)),false);
    }
  }
  if (!Array.isArray(DX.xw?.d)) return {cuts,added};
  for (const {r,pl,y0} of ways.values()) {
    const info=crossings.get(r.id);
    if(!info || !flat(r) || r.w!==info[3])continue;
    const [node,x,z]=info;
    const i=pl.p.findIndex(p=>p[0]===x && p[1]===z);
    if(i<1 || i===pl.p.length-1 || DX.xw.d.some(a=>near(a,x,z,q))) continue;
    const [,,tx,tz]=pl.at(pl.c[i]);
    const line=[-1,1].flatMap(side=>{
      const d=(r.w/2+1.05)*side;
      return [Math.round((x+tz*d)/q),Math.round((z-tx*d)/q)];
    });
    const md={i:DX.xw.d.length,id:'cideng_'+node,sourceNode:node};
    DX.xw={...DX.xw,d:[...DX.xw.d,line]};
    if(DX.xwMeta?.d) DX.xwMeta={...DX.xwMeta,d:[...DX.xwMeta.d,md]};
    added.set(line,y0+.026);
    gap(r.id,pl.c[i],1.95,true);
  }
  return {cuts,added};
}

// Clip only surviving kerb spans. Never bridge an existing null opening
// or change swPts; the original pedestrian way stays passable.
export function openCidengKerb(points,intervals,side) {
  if(!intervals) return points;
  for(const [lo,hi,both] of intervals) {
    if(side!==1 && !both) continue;
    const out=[];
    let a=null;
    for(const b of points) {
      if(a && b && a[4]<hi && b[4]>lo) {
        const at=s=>a.map((v,i)=>v+(b[i]-v)*((s-a[4])/(b[4]-a[4])));
        if(a[4]<lo) out.push(at(lo));
        out.push(null);
        if(b[4]>hi) out.push(at(hi));
      }
      if(!b || b[4]<=lo || b[4]>=hi) out.push(b);
      a=b;
    }
    points=out;
  }
  return points;
}
