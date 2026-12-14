import { pacificArrivalReserve } from '../streetscape/pacific-frontage-plan.js';
import { istoraApproach } from '../streetscape/istora-arrival-plan.js';
import { samplePolylineAt } from '../road-corridor-intel.js';

// Data-only ownership shared by the boot tree pass, site kit and deferred
// garden planner. Do not import the South landmark bundle at boot.
const POCKETS = new Set([
  'w943460503','w943460504','w943460505','w943460506', // Bundaran approaches, NOT its fountain
  'w943460509','w943460510','w943460511',              // Equity, PCP and Lot 17 forks
  'w943464127','w943464128',                           // 18 Parc Place teardrop and splitter
]);

// Signed offsets from the real, filleted road edge, in metres. The two
// runs along the gate walk have NO trunks: preserve the IDX/Ritz sightline.
// Keep the breaks at the Polda footbridge, access roads and PP arrival.
const STRIPS = [
  // id, start, end, side, offset, tract
  ['w998288836',  118,157, 1,3.8,'sudirman'],
  ['w998288836',  175,201, 1,3.8,'sudirman'],
  ['w1108790893',   8,116, 1,4.5,'lot1'],
  ['w1244589751',  14, 70,-1,4.7,'gate'],
  ['w1244589751',  14, 70, 1,4.7,'gate'],
  ['w1244589750',   0, 17,-1,4.7,'gate'],
  ['w1244589750',   0, 17, 1,4.7,'gate'],
  ['w457858652',    8, 46,-1,4.8,'east'],
  ['w697054048',   36,115,-1,4.8,'south'],
  // Outside the Porte Cochère. The cut at ~42 m is w1244589749.
  ['w551619690',   20, 35,-1,3.0,'ritz'],
  ['w551619690',   48, 85,-1,3.2,'ritz'],
  ['w457842370',   76,125, 1,4.4,'ritz'],
  // Across from Pacific Place, NOT on its paved threshold or west rank.
  ['w551619696',    9, 50, 1,4.4,'boulevard'],
  ['w650564059',   15, 51, 1,4.7,'boulevard'],
  // West margin of parking w711024345. Split at shuttle stop and cabinet.
  ['w759497242',   24, 48, 1,12.1,'parking'],
  ['w759497242',   74, 80, 1,12.1,'parking'],
  ['w652556206',   10, 23, 1,12.1,'parking'],
];

// Share the actual offsets between the early scatter exclusion and the
// late emitter. Missing ways must not leave an empty reservation.
function vergeRuns(roads) {
  const runs = [];
  for (const [id,start,end,side,offset,tract] of STRIPS) {
    const r = roads?.getRoad?.(id);
    if (!r || r.totalLen < end) continue;
    const points = [];
    for (let s=start; s<=end; s+=1.15) {
      const p = samplePolylineAt(r.pts,r.cumLen,s);
      const nx=p.tz*side, nz=-p.tx*side;
      points.push({x:p.x+nx*(r.hw+offset),z:p.z+nz*(r.hw+offset),nx,nz});
    }
    const xs=points.map(p=>p.x), zs=points.map(p=>p.z);
    runs.push({id,tract,points,x0:Math.min(...xs)-2.2,x1:Math.max(...xs)+2.2,
      z0:Math.min(...zs)-2.2,z1:Math.max(...zs)+2.2});
  }
  return runs;
}

export function scbdPlantingMask(ctx) {
  const verges = vergeRuns(ctx.roadIntel);
  const istora = istoraApproach(ctx.roadIntel);
  const publicVerge = (x,z) => {
    if (x < -2060 || x > -1680 || z < 4180 || z > 4805) return false;
    for (const r of verges) {
      if (x<r.x0 || x>r.x1 || z<r.z0 || z>r.z1) continue;
      if (r.points.some(p=>(x-p.x)**2+(z-p.z)**2<2.2**2)) return true;
    }
    return false;
  };
  const pockets = new Map();
  for (const a of ctx.REC.a || []) {
    if (!POCKETS.has(a.id) || a.t !== 'gd' || !a.r?.[0]?.length) continue;
    const ring = ctx.pts2(a.r[0]);
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    pockets.set(a.id,{ring, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs)});
  }
  // The habitat podium has paths, roofs and a two-lobed pond missing from
  // OSM. Avoid auto-populating the whole parent park polygon as a lawn.
  const habitat = (x,z) => x >= -2027 && x <= -1895 && z >= 4677 && z <= 4745;
  const frontage = (x,z) => {
    if (z >= 5020 && z < 5095) {
      const eastEdge = -1891.1 - 0.596*(z-5020);
      return x > eastEdge-4.4 && x < eastEdge+2.5;
    }
    return z >= 5115 && z <= 5196 && x >= -1954.7 && x <= -1948.2;
  };
  function owns(x,z) {
    // Protect the PP shelter roof, raised beds and all three arrival axes
    // in BOTH the boot tree pass and the late street garden pass.
    if (pacificArrivalReserve(x,z,1.85)) return true;
    if (istora.reserved(x,z,2.4)) return true;
    if (ctx.sudirmanFrontage?.reserved(x,z,1.25)) return true;
    // Lot 6: preserve the public walk, service spur and the outside gardens
    // beside Pacific Place. The authored palms do not use random scatter.
    if (x >= -2030 && x <= -1891 && z >= 4670 && z < 4680) return true;
    // SCBD Suites' private north water court: maintain clear coping and
    // block scatter crowns from growing out of the pool, not the outer lawn.
    if (x > -1729.3 && x < -1708.1 && z > 4597.8 && z < 4616) return true;
    if (publicVerge(x,z)) return true;
    // Residence 8: w513330874 owns the raised pool podium and the
    // landscaped core of w1034453798. Preserve the exterior verges and
    // the adjacent Senopati trees. Match district8-west.js site frame.
    if (x>-2401 && x<-2340 && z>4980 && z<5047) {
      const dx=x+2442, dz=z-5089;
      const u=.969404*dx+.245473*dz, v=.969404*dz-.245473*dx;
      if ((u>47 && u<77 && v>-107 && v<-66) ||
          (u>24 && u<42 && v>-95.5 && v<-77.5) ||
          (u>23 && u<43 && v>-106 && v<-96)) return true;
    }
    // Keep the shuttle shelter and its boarding apron out of scatter.
    if (x>-1866 && x<-1854 && z>4724 && z<4737) return true;
    // The garden planner can otherwise place a trunk in the middle of
    // Capital's checked west arrival, or through a Kusuma court or railing.
    if (x >= -1850.5 && x <= -1836.8 && z >= 4596.5 && z <= 4614) return true;
    if (x >= -1726 && x <= -1638 && z >= 4783 && z <= 4839) {
      const dx=x+1694.5, dz=z-4822.5;
      if (Math.abs(.951*dx-.31*dz)<12.2 && Math.abs(.31*dx+.951*dz)<10.9) return true;
      if ((x+1687)**2 + (z-4803.6)**2 <= 4.35**2) return true;
      if (z>=4797.6 && z<=4815 && Math.abs(x+1644.5-(z-4806.25)*9/16.5)<1.07) return true;
      const reach=-(x+1715.25)*.473-(z-4791)*.881;
      if (reach>=0 && reach<=3.28 && Math.abs((x+1715.25)*.881-(z-4791)*.473)<8.36) return true;
    }
    // Keep the three Kav. 59 approaches clear of auto-scattered trees,
    // lamps and hedge blocks. Match the actual entrance axes, not a bbox.
    if (x > -2516 && x < -2378 && z > 4570 && z < 4714) {
      const a=x+2482.75, b=z-4612.5, c=x+2438.25, d=z-4648.5;
      if (Math.abs(.7916*a-.6111*b)<17.6 && Math.abs(.6111*a+.7916*b+9.6)<10.3) return true;
      if (Math.abs(.6167*c+.7873*d)<18.1 && Math.abs(-.7873*c+.6167*d+3.72)<4.4) return true;
      const e=x+2401.75, f=z-4692.5;
      if (Math.abs(.5907*e+.8069*f+4)<13.3 && Math.abs(-.8069*e+.5907*f+5.5)<6.28) return true;
    }
    // Radjiman: two separate reservations, not a void across the
    // Sudirman sidewalk, the service drive or the Sequis garden.
    if (x>-2330 && x<-2284 && z>4451 && z<4492) {
      const dx=x+2303.75, dz=z-4481.25;
      const u=.84161*dx-.54011*dz, v=.54011*dx+.84161*dz;
      if (u>=-14 && u<=3.88 && v>=-18.96 && v<=-5.34) return true;
      if (u>=8 && u<=19.76 && v>=-18.96 && v<=0) return true;
    }
    // S. Widjojo / Sequis Center: only the parcel-side island between
    // the drives and the chamfer landing. Leave the Sudirman verge public.
    if (x > -2370 && x < -2325 && z > 4484 && z < 4533) {
      const dx=x+2316.993, dz=z-4541.327;
      const u=.85273*dx-.52236*dz, v=.52236*dx+.85273*dz;
      if (u>=-19 && u<=2.2 && v>=-61.58 && v<=-42.3) return true;
      if (u>=-17 && u<=-2 && v>=-37.6 && v<=-24) return true;
    }
    if (x < -2360 || x > -1885 || z < 4677 || z > 5196) return false;
    if (frontage(x,z) || habitat(x,z)) return true;
    // Motoplex w528667326: NE glass apron. Preserve the side trees.
    if (x > -2001 && x < -1985 && z > 5004 && z < 5023) {
      const dx=x+1995.5, dz=z-5015.25;
      const off=dx*0.852-dz*0.524, tangent=dx*0.524+dz*0.852;
      if (off>=0 && off<=6 && Math.abs(tangent)<8) return true;
    }
    for (const p of pockets.values()) {
      if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && ctx.inRing(x,z,p.ring)) return true;
    }
    return false;
  }
  return {pockets, habitat, frontage, verges, publicVerge, owns};
}
