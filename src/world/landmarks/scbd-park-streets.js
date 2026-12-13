import { PARK_WEST as west, PARK_EAST as east, hasParkWalk } from '../streetscape/scbd-park-crossings.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';

// Jl. Tulodong Atas 2, Aug 2024. Heading 359°: lattice portal and exact
// arrows; 61°: parking island, white curved shade and pay station.
// https://www.google.com/maps/@?api=1&map_action=pano&pano=bCArCySpbScNH1FkLE_lWA&heading=359
// East: Jul 2018, use durable verge / no-stopping cues only, not tenants.
// https://www.google.com/maps/@?api=1&map_action=pano&pano=BacM-9y2bz6K7dPg_jlHow&heading=219
// Dimensions/chainages inferred against the live street graph. Each route
// runs with traffic; the park is on the RIGHT of both one-way carriageways.
const inlet = 'w638932127';
const eastInlet = 'w1196702451';
export const onParkWalk = (roadId, side) => side === 1 && hasParkWalk(roadId);

const plates = [
  ['WIDYA CHANDRA', 'GATOT SUBROTO', '( VIA TUNNEL )'],
  ['DISTRICT 8', 'SUDIRMAN', 'BLOK M'],
  ['BURSA EFEK INDONESIA', 'SUDIRMAN', 'ARTHA GRAHA'],
];

function board(c,w,h,i) {
  c.fillStyle = i === 0 ? '#1e4590' : '#24675e';
  c.fillRect(0,0,w,h);
  c.strokeStyle = c.fillStyle = '#f4f6eb';
  c.lineWidth = 3;
  c.strokeRect(4,4,w-8,h-8);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 27px sans-serif';
  plates[i].forEach((line,j) => c.fillText(line,w/2,30+40*j,w-23));
  const arrow = i === 2
    ? [[0,-26],[28,-3],[9,-3],[9,19],[-9,19],[-9,-3],[-28,-3]]
    : [[-30,-7],[-7,-26],[-7,-15],[13,-15],[23,-5],[23,19],[8,19],[8,1],[-7,1],[-7,11]];
  c.beginPath();
  arrow.forEach(([x,y],k) => k ? c.lineTo(w/2+x,h-33+y) : c.moveTo(w/2+x,h-33+y));
  c.closePath();
  c.fill();
}

export function putParkStreetEdges(ctx, fid, inBld, mats) {
  const { LK, roadIntel, LMK, ROADS } = ctx;
  if (!roadIntel || !ROADS) return;
  const { frame, box, quad, tris, cyl } = LK;
  const { silver, dark, white, granite, yellow, teal } = mats;
  const roads = new Map();
  for (const rd of ROADS) {
    const r = rd.r;
    if ((hasParkWalk(r.id) || r.id === inlet || r.id === eastInlet) && !r.y && !r.underpass && r.o === 1) roads.set(r.id,rd);
  }
  const put = (mat,geo) => LMK.put(mat,geo,fid);
  const steel = (a,b,r=0.05,mat=silver,segments=6) => put(mat,tubeBetween(a,b,r,segments));
  const placeFree = (fr,u,v,hu,hv) => {
    const [x,z] = fr.P(u,v);
    return !inBld(x,z,Math.hypot(hu,hv)+0.18) &&
      !roadIntel.findGroundRoadAtFootprint(x,z,...fr.u,hu,hv,0.14);
  };

  // The engine owns asphalt, white lane paint, black/white kanstin and the
  // underlying sidewalk. Extend a pedestrian deck BEHIND the low hedge,
  // dropping the ends at the actual cuts, not at arbitrary OSM way splits.
  const stone = [], rim = [];
  function walk(run) {
    if (run.length < 2) return;
    const cuts = [];
    for (let i=0;i<run.length;i++) {
      const [x,z,hw] = run[i];
      const a=run[Math.max(0,i-1)], b=run[Math.min(i+1,run.length-1)];
      const f = frame(x,z,Math.atan2(b[1]-a[1],b[0]-a[0]));
      cuts.push([1.50,1.62,3.15].map(d => f.P(0,hw+d)));
    }
    const open = cuts.map((section,i) => {
      if (!i) return false;
      const a=cuts[i-1], b=section;
      const [x,z]=[0,1].map(k => (a[0][k]+a[2][k]+b[0][k]+b[2][k])/4);
      if (z > 4990 || inBld(x,z,1.25)) return false;
      return [a[0],a[2],b[0],b[2],[x,z]].every(([px,pz]) =>
        roadIntel.minGroundEdgeClearance(px,pz,{driveOnly:false,maxDist:5}) > 0.45);
    });
    const base=([x,z])=>[x,0.12,z];
    const deck=cuts.map((section,i)=>section.map(([x,z])=>[x,
      !open[i] || !open[i+1] ? 0.308 : !open[i-1] || !open[i+2] ? 0.38 : 0.452,z]));
    for (let i=1;i<cuts.length;i++) {
      if (!open[i]) continue;
      const a=deck[i-1], b=deck[i];
      rim.push(...quad(a[0],b[0],b[1],a[1]));
      stone.push(...quad(a[1],b[1],b[2],a[2]),
        ...quad(a[0],b[0],base(cuts[i][0]),base(cuts[i-1][0])),
        ...quad(b[2],a[2],base(cuts[i-1][2]),base(cuts[i][2])));
      if (!open[i-1]) stone.push(...quad(a[2],a[0],base(cuts[i-1][0]),base(cuts[i-1][2])));
      if (!open[i+1]) stone.push(...quad(b[0],b[2],base(cuts[i][2]),base(cuts[i][0])));
    }
  }
  for (const ids of [west,east]) {
    let run=[];
    for (const id of ids) {
      const rd=roads.get(id);
      if (!rd) { walk(run); run=[]; continue; }
      const { pl, r } = rd;
      const p=run.at(-1), q=pl.p[0];
      if (p && Math.hypot(p[0]-q[0],p[1]-q[1])>0.1) { walk(run); run=[]; }
      const n=Math.ceil(pl.L/1.45);
      for (let i=run.length?1:0; i<=n; i++) {
        const [x,z]=pl.at(pl.L*i/n);
        run.push([x,z,r.w/2]);
      }
    }
    walk(run);
  }
  // Both crossings meet the park-side raised walk across an actual hedge
  // break. The facing normal reverses for the southbound carriageway.
  for (const cross of [ctx.scbdParkCrossing,ctx.scbdLoop?.parkEast]) {
    if (!cross || !ctx.WORLD_ANCHORS?.crosswalks?.some(a =>
    a.kind === 'osm' && Math.hypot(a.mid[0]-cross.x,a.mid[1]-cross.z)<1)) continue;
    const f = frame(cross.x,cross.z,Math.atan2(cross.tx,-cross.tz));
    for (const side of [-1,1]) {
      const tip = side>0 ? 5.51 : 5.98;
      const z0 = cross.y0 + 0.006, z1 = side>0 ? 0.452 : 0.254;
      const ends = [[4.14,1.47,z0],[4.63,1.47,z0],[tip,1.67,z1]].map(
        ([u,d,y]) => [-d,d].map(v=>f.P3(u*side,v,y)));
      if (!ends.flat().every(([x,,z])=>!inBld(x,z,0.22) &&
        roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:5})>0.11)) continue;
      for (let i=1;i<ends.length;i++) {
        const a=ends[i-1],b=ends[i];
        stone.push(...quad(a[0],a[1],b[1],b[0]));
        for (const k of [0,1]) {
          const base=([x,,z])=>[x,0.21,z];
          stone.push(...quad(a[k],b[k],base(b[k]),base(a[k])));
        }
      }
    }
  }
  if (stone.length) { put(granite,tris(stone)); put(silver,tris(rim)); }

  const north=roads.get('w650564070');
  if (north && north.pl.L>18) {
    // Keep the west footing clear of the converging w943464126 slip road.
    const [x,z,tx,tz]=north.pl.at(4.6);
    const f=frame(x,z,Math.atan2(tx,-tz)), half=north.r.w/2+0.9;
    if (tz < -0.95 && half>4.4 && [-half,half].every(u=>placeFree(f,u,0,0.38,0.50))) {
      for (const u of [-half,half]) {
        put(dark,box(f,u,0,-0.05,0.72,0.65,0.98));
        for (const v of [-0.35,0.35]) steel(f.P3(u,v,0.58),f.P3(u,v,7.52),0.102);
        for (let j=0;j<6;j++) {
          const y=0.70+j*1.10, v=j%2?0.35:-0.35;
          steel(f.P3(u,v,y),f.P3(u,-v,y),0.06);
          steel(f.P3(u,v,y),f.P3(u,-v,y+1.10),0.055);
        }
      }
      for (const v of [-0.35,0.35]) {
        for (const y of [6.32,7.42]) steel(f.P3(-half,v,y),f.P3(half,v,y),0.078);
        for (let j=0;j<10;j++) {
          const u=half*(j/5-1);
          steel(f.P3(u,v,j%2?7.42:6.32), f.P3(u+half/5,v,j%2?6.32:7.42));
          if (v>0 && j%2) steel(f.P3(u,-v,6.32),f.P3(u,v,6.32));
        }
      }
      plates.forEach((_,i)=>{
        const u=(i-1)*north.r.w/3;
        put(silver,box(f,u,0.46,6.00,2.24,1.76,0.14));
        const art=ctx.mkArchSign(256,192,'parkWay'+i,(c,w,h)=>board(c,w,h,i),'vec3(1.0, 0.98, 0.92)',0.22);
        ctx.putArchSign(art,2.18,1.69,f,u,0.55,6.88);
      });
    }
  }

  // No-stopping roundel faces approaching drivers; its shaft stays in the
  // hedge strip. No generic painted bays through it, the kerb or a driveway.
  let roundel;
  for (const [id,station] of [['w652556209',9.1],['w650411427',16]]) {
    const rd=roads.get(id);
    if (!rd || rd.pl.L < station+2) continue;
    const [x,z,tx,tz]=rd.pl.at(station);
    const f=frame(x,z,Math.atan2(tx,-tz)), u=rd.r.w/2+0.85;
    if (!placeFree(f,u,0,0.39,0.14)) continue;
    const [px,pz]=f.P(u,0);
    put(silver,cyl(px,pz,0.12,2.48,0.047,0.04,6));
    steel(f.P3(u,0.02,2.54),f.P3(u,0.10,2.54),0.37,silver,24);
    roundel ||= ctx.mkArchSign(96,96,'parkStop',c=>{
      c.beginPath(); c.arc(48,48,47,0,Math.PI*2); c.fillStyle='#fff'; c.fill();
      c.fillStyle='#151b20'; c.font='bold 70px sans-serif'; c.textAlign='center'; c.fillText('S',48,73);
      c.beginPath(); c.arc(48,48,42,0,Math.PI*2); c.strokeStyle='#b82026'; c.lineWidth=10; c.stroke();
      c.beginPath(); c.moveTo(17,17); c.lineTo(79,79); c.stroke();
    },'vec3(1.0, 0.98, 0.92)',0.12,0.6);
    ctx.putArchSign(roundel,0.75,0.75,f,u,0.116,2.54);
  }

  // Driver's right of the one-way entry. A payment terminal and open boom
  // stand off-road. Only the high part of the curved shade reaches the lane.
  const gate=roads.get(inlet);
  if (gate && gate.pl.L>15) {
    const [x,z,tx,tz]=gate.pl.at(12.05), f=frame(x,z,Math.atan2(tz,tx));
    const v=gate.r.w/2+0.83;
    if (tx>0.9 && placeFree(f,0,v,2.47,0.49)) {
      put(granite,box(f,0,v,0.04,4.94,0.46,0.98));
      for (let j=0;j<8;j++) put(j%2?dark:yellow,box(f,(j-3.5)*0.60,v-0.46,0.24,0.60,0.27,0.12));
      const ribs=[[v+0.25,0.50],[v+0.19,1.80],[v+0.03,2.55],[v-0.36,3.03],
        [v-0.91,3.35],[v-1.62,3.51],[v-2.36,3.56]];
      const skin=[];
      for(let j=1;j<ribs.length;j++) {
        const a=ribs[j-1],b=ribs[j];
        for(const u of [-1.53,0,1.53]) steel(f.P3(u,...a),f.P3(u,...b),0.052,white);
        if (j>=3) skin.push(...quad(f.P3(-1.65,...a),f.P3(1.65,...a),f.P3(1.65,...b),f.P3(-1.65,...b)));
      }
      put(white,tris(skin,true));
      steel(f.P3(-1.65,...ribs.at(-1)),f.P3(1.65,...ribs.at(-1)),0.051,white);
      put(teal,box(f,-0.75,v-0.12,0.49,0.49,1.12,0.49));
      put(white,box(f,-0.75,v-0.19,1.58,0.54,0.60,0.56));
      put(dark,box(f,-0.75,v-0.48,1.64,0.45,0.48,0.05));
      put(teal,box(f,1.02,v-0.08,0.49,0.41,0.91,0.47));
      for (let j=0;j<5;j++) put(j%2?yellow:white,box(f,1.02,v-0.30,1.40+j*0.24,0.12,0.24,0.085));

      if (placeFree(f,-2.3,-v,0.2,0.54)) {
        const s=frame(...f.P(-2.3,-v),f.a+Math.PI/2);
        put(silver,cyl(s.cx,s.cz,0.08,1.85,0.047,0.047,6));
        put(silver,box(s,0,0,1.31,0.83,1.04,0.09));
        const park=ctx.mkArchSign(96,128,'parkInlet',(c,w,h)=>{
          c.fillStyle='#28604d'; c.fillRect(0,0,w,h);
          c.textAlign='center'; c.fillStyle='#fff'; c.font='bold 88px sans-serif'; c.fillText('P',w/2,88);
          c.font='bold 26px sans-serif'; c.fillText('IN',w/2,119);
        },'vec3(1.0, 0.98, 0.92)',0.15);
        ctx.putArchSign(park,0.79,1.0,s,0,0.059,1.83);
      }
    }
  }

  // Jul 2018 Southway: paired blue access machines and a white arrow
  // stencil at the inward diagonal, not traffic cones or event graphics.
  // https://www.google.com/maps/@?api=1&map_action=pano&pano=YiX_7GJIO5DaXDtbvW3BGw&heading=178
  // Shift behind the uninterrupted walk and clear of the 4856 kiosk.
  const eastGate = roads.get(eastInlet);
  if (eastGate && eastGate.pl.L > 17 && eastGate.r.w === 3.5) {
    const [x,z,tx,tz] = eastGate.pl.at(14.2);
    const f = frame(x,z,Math.atan2(tz,tx)), v = eastGate.r.w/2+0.80;
    if (tx < -0.65 && tz > 0.5 && Math.abs(x+1887)<2 && Math.abs(z-4854)<2 &&
        placeFree(f,0,v,1.51,0.47)) {
      put(granite,box(f,0,v,0.06,3,0.29,0.87));
      for (const u of [-0.42,0.42]) {
        put(dark,box(f,u,v,0.35,0.56,0.12,0.58));
        put(mats.blue || dark,box(f,u,v,0.47,0.50,1.48,0.53));
        put(dark,box(f,u,v-0.28,1.19,0.43,0.55,0.054));
        put(white,box(f,u,v-0.32,1.54,0.33,0.13,0.046));
        put(silver,box(f,u,v-0.34,1.24,0.25,0.06,0.09));
        put(silver,box(f,u,v,1.95,0.58,0.08,0.61));
      }
      const s = frame(...f.P(-1.24,v),f.a+Math.PI/2);
      put(silver,cyl(s.cx,s.cz,0.34,1.17,0.042,0.042,6));
      put(white,box(s,0,0,1.34,0.78,0.52,0.07));
      const split = ctx.mkArchSign(144,96,'parkEastSplit',(c,w,h)=>{
        c.fillStyle='#1d5289'; c.fillRect(0,0,w,h);
        c.fillStyle='#fff';
        for (const side of [-1,1]) {
          c.beginPath();
          [[8,-17],[17,-26],[48,3],[48,-15],[60,-15],[60,26],[18,26],[18,14],[36,14]].forEach(
            ([u,v],i)=>i ? c.lineTo(w/2+side*u,h/2+v) : c.moveTo(w/2+side*u,h/2+v));
          c.closePath(); c.fill();
        }
      },'vec3(1.0, 0.98, 0.92)',0.12);
      ctx.putArchSign(split,0.74,0.49,s,0,0.046,1.60);
    }
  }
}
