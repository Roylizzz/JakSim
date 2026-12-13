import { parkVehicle } from '../../sim/parked-cars.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { SCBD_COURTS } from './scbd-court-ids.js';

// OSM owns boundaries and driveways. The north edge and open pockets follow the
// broader pattern visible at https://www.google.com/maps/@-6.228216,106.809034,278m/data=!3m1!1e3 .
// Lot 17 serves both cars and motorcycles (JRF parking list, detikHealth 8720906).
// Stripes, occupancy, ticket island and planting are inferred, not a capacity survey.
// Rows are centred between *specific* driveways, never the OBB of the whole lot.
// x, z, axis angle; side facing the aisle; x occupied, . empty; approach way; kind.
const ROWS = {
  // Two west banks divided by w975651128, then the long south run
  // between the bend at w697099034 and w457855936. Leave the two
  // approaches to the covered drive and the gate mouths unstriped.
  'lot12': [
    [-2487.1,4818.9,.10,-1,'xx.xx','w975651127'],
    [-2485.9,4824.7,.205,1,'x.xx','w697099034'],
    [-2464.8,4822.00,.20,-1,'x.xxx.','w975651127'],
    [-2465.8,4828.7,.17,1,'.xxx.x','w697099034'],
    [-2461.0,4840.3,.17,-1,'x.xx..xxx.x.','w697099034'],
    [-2483.2,4841.45,.234,1,'x.x','w457855936'],
    [-2453.1,4849.90,.28,1,'x.x.xx.xx.x','w457855936'],
    [-2429.9,4856.35,.28,1,'x.x','w457855936'],
  ],
  'park-west': [
    [-2018, 4849.25, .016, -1, 'xx..x.x', 'w1244186478'],
    [-2018, 4862.57, .016, -1, 'x..xx..', 'w1244186482'],
    [-2018, 4868.47, .016,  1, '..xx..x', 'w1244186480'],
    [-2018, 4882.98, .016,  1, 'x..x.x.', 'w1244186478'],
  ],
  'park-east': [
    [-1915.5, 4852.55, 0, -1, 'x.x..xx..x', 'w975651123'],
    [-1915.5, 4864.03, .013, -1, '.xx...x.x.', 'w1244186481'],
    [-1915.5, 4869.94, .013,  1, '..x.xx..xx', 'w1244186479'],
    [-1915.5, 4884.75, 0,     1, 'x..xx....x', 'w975651123'],
  ],
  'lot17-north': [
    [-2111, 4965.63, -.01, 1, 'xx.xx...x...xxx..x.x', 'w592542504'],
    [-2110, 5012.4, 0, -1, '....x......x..x..', 'w457856825'],
    [-2135, 4986.55, -.02, 1, 'xx.x.xxx..xxx', 'w1244186468', 'moto'],
    [-2118.55, 4987.6, 1.546, -1, '..x.x..', 'w1244186469'],
    [-2087, 4988.4, 1.531, 1, 'x...x..', 'w592542507'],
  ],
  'lot17-south': [
    [-2124, 5035.42, -.016, 1, 'xxx.x..xxx...xx.x..', 'w1034685723', 'moto'],
    [-2103, 5035.05, 0, 1, 'xxx.x...xx.x.', 'w1034685723', 'moto'],
    [-2123, 5060.74, .243, 1, '.....xx.....x.....', 'w558667991'],
    [-2124, 5072.36, .243, -1, '...x.....x.....', 'w558667991'],
    [-2066, 5064.96, .197, -1, 'x...x.x...x', 'w975651124'],
    [-2066, 5073.25, .18, 1, '..x....xx..', 'w1034685720'],
  ],
};

const DECK = .27; // above the OSM pa layer; 32mm below service asphalt
const PITCH = 2.85;
export function buildScbdCourt(ctx, id, ring, fid, inBld, m, shrubs) {
  const key = SCBD_COURTS[id], intel = getRoadCorridorIntel(ctx);
  if (!key || !intel || !ring?.length) return;
  const { frame, box, ext, quad, tris } = ctx.LK;
  const put = (mat, g) => ctx.LMK.put(mat, g, fid);
  const paint = new Map();
  const strip = (mat, f, u, v, w, d, y = DECK + .018) => {
    if (!paint.has(mat)) paint.set(mat, []);
    const a = u - w/2, b = u + w/2, c = v - d/2, e = v + d/2;
    paint.get(mat).push(...quad(f.P3(a,c,y),f.P3(a,e,y),f.P3(b,e,y),f.P3(b,c,y)));
  };
  const bar = (mat, f, u, v, y, w, h, d) => put(mat, box(f, u, v, y, w, h, d));
  const fits = (f, u, w, d) => {
    if (intel.findGroundRoadAtFootprint(...f.P(u,0), ...f.u, w/2, d/2, .38)) return false;
    for (const du of [-w/2, w/2]) for (const v of [-d/2, d/2]) {
      const [x,z] = f.P(u+du,v);
      if (!pointInRing(x,z,ring) || inBld(x,z,.75)) return false;
    }
    return true;
  };

  put(m.asphalt, ext([ring], PLINTH_EMBED_Y, DECK));
  // The two larger grounds already have a compound exclusion in scbd-site-kit.
  if (key.startsWith('park-')) {
    const xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs);
    registerParcelExclusion(ctx,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,0,'scbd-'+key);
  }
  for (const [x,z,a,side,occupancy,way,kind='car'] of ROWS[key]) {
    const f = frame(x,z,a), moto = kind==='moto';
    const pitch = moto ? 1.18 : PITCH, len = moto ? 2.38 : 5.34;
    const approach = { includeIds: new Set([way]), maxDist: 2.5 };
    let prev = false;
    for (let i=0; i<occupancy.length; i++) {
      const u = (i-(occupancy.length-1)/2)*pitch;
      const hit = intel.queryGroundRoad(...f.P(u,side*(moto?3.7:5.85)),approach);
      if (!hit || hit.dist > 1.6 || !fits(f,u,pitch+.09,len)) { prev=false; continue; }
      if (!prev) strip(m.paint,f,u-pitch/2,0,.078,len);
      strip(m.paint,f,u+pitch/2,0,.078,len);
      prev = true;
      if (!moto) {
        // Short T-heads rather than a continuous yellow divider across aisle mouths.
        if (key!=='lot12') strip(m.paving,f,u,-side*(len/2-.07),pitch-.11,.12);
        if (key.startsWith('park-') && (i === 0 || i === occupancy.length-1 || i%3 === 1)) {
          bar(m.paving,f,u,-side*2.18,DECK,1.54,.105,.15);
        }
      }
      if (occupancy[i]==='x') parkVehicle(ctx,...f.P(u,0),f.ry-side*Math.PI/2,DECK,kind);
    }
  }

  // Recessed bed with clipped noses and a narrow curb. Native shrub instances,
  // not the old duplicate trees inside the NO_TREE parking volumes.
  function bed(x,z,a,w,d) {
    const f=frame(x,z,a);
    if (!fits(f,0,w,d)) return;
    const edge=(l,b)=>[[-l+.29,-b],[l-.29,-b],[l,-b+.29],[l,b-.29],[l-.29,b],[-l+.29,b],[-l,b-.29],[-l,-b+.29]]
      .map(([u,v])=>f.P(u,v));
    if (key==='lot12') {
      // Straight landscape ribbons: one solid kerb with an inset, upward-only
      // surface. No buried end caps, double-walled boxes or subsoil sides.
      bar(m.paving,f,0,0,DECK-.02,w,.18,d);
      strip(m.soil,f,0,0,w-.22,d-.22,.45);
    } else {
      put(m.paving,ext([edge(w/2,d/2)],DECK-.02,.43));
      put(m.soil,ext([edge(w/2-.11,d/2-.11)],.42,.45));
    }
    for(let i=0,n=Math.floor((w-1)/.76);i<n;i++){
      const [px,pz]=f.P((i-(n-1)/2)*.76,0);
      shrubs.push([px,.45,pz,f.ry,.78,.59+(i%3)*.075,.69,.36,.48,.095,'shrubPucuk']);
    }
  }

  if (key.startsWith('park-')) {
    // Walking strip across the south end, slotted drains, dropped ends and
    // planted buffer facing Lot 8. Keep both ends open onto the loop.
    const west=key==='park-west';
    const f=west ? frame(-2018,4893.74,.016) : frame(-1915.5,4896.23,.01);
    const w=west ? 21.4 : 30.4;
    if (fits(f,0,w,3.95)) {
      const top=.385, half=w/2-1.44;
      bar(m.paving,f,0,-.8,DECK-.01,2*half,top-DECK+.01,2.15);
      strip(m.amber,f,0,-.5,2*half,.23,top+.018);
      for (const side of [-1,1]) {
        const u=side*(half-1), v=side*half, toe=side*w/2;
        const a=f.P3(v,-1.875,top), b=f.P3(v,.275,top);
        const c=f.P3(toe,.275,DECK), d=f.P3(toe,-1.875,DECK);
        put(m.paving,tris([...quad(a,b,c,d),a,d,f.P3(v,-1.875,DECK),b,f.P3(v,.275,DECK),c],true));
        strip(m.iron,f,u,-1.57,1.2,.29,top+.018);
        for(let i=-3;i<=3;i++) strip(m.paving,f,u+i*.146,-1.57,.043,.27,top+.036);
        bed(...f.P(side*w*.245,1.02),f.a,w*.37,1.32);
      }
    }
  } else if (key==='lot12') {
    bed(-2460,4844.025,.188,9.1,1.12);
    bed(-2445,4846.9,.249,8.95,1.45);
    for (const [x,z] of [[-2460,4844.025],[-2445,4846.9]]) {
      (ctx.state.EXTRA_TREES ||= []).push([x,z,'ketapang_tier',.85,.75,2,.45]);
    }
  } else if (key==='lot17-north') {
    bed(-2075.5,4988.2,1.53,23,1.9);
    bed(-2112,5016.04,-.02,32,1.18);
    // Ticket island beside (not on) the western connector syn_scbd_lot17_n2.
    const f=frame(-2140.85,4975.86,-.02);
    if(fits(f,0,6.15,2.36)){
      const outline=[[-3,-.52],[-2.45,-1.1],[2.46,-1.1],[3,-.52],[3,.52],[2.46,1.1],[-2.45,1.1],[-3,.52]];
      put(m.paving,ext([outline.map(p=>f.P(...p))],DECK-.02,.445));
      bar(m.paint,f,-.38,0,.44,2.64,.91,1.69);
      bar(m.glass,f,-.38,0,1.35,2.48,1.19,1.55);
      for(const u of [-1.65,.89]) for (const v of [-.818,.818]) bar(m.navy,f,u,v,1.34,.09,1.24,.09);
      bar(m.navy,f,-.36,0,2.54,3.52,.21,2.04);
      bar(m.paint,f,-.36,0,2.75,3.58,.075,2.09);
      bar(m.amber,f,1.95,-.63,.44,.39,.99,.42);
      bar(m.iron,f,1.95,-.84,1.09,.32,.25,.06);
    }
  } else {
    bed(-2125,5081.8,.16,25,1.78);
    bed(-2064,5086.5,.18,24,1.82);
  }
  for(const [mat,pts] of paint) put(mat,tris(pts));
}
