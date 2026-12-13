import { samplePolylineAt } from '../road-corridor-intel.js';
import { inPoly } from './grogol-campus-plan.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';

// SCBD Park Lots 6–8. Satellite: shaded perimeter ribbons, not a roof forest.
// The Nov 2022 street-level view at the west split shows low green + purple
// planting, not tall crowns in the sight triangle. The actual species and
// individual positions are inferred, using the shared Jakarta wind/leaf kits.
// https://www.google.com/maps/@-6.22794,106.80922,300m/data=!3m1!1e3
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.22844,106.80882&heading=71
// Keep off the central leaf-canopy seating spine (JIHD 2025, p 68), the east
// kiosk pads and the four mapped car parks. Coordinates are east/south metres.
export function parkVerge(x, z) {
  if (z < 4752 || z > 4971) return false;
  return (x > -2052 && x < -2023) || (x > -1902 && x < -1877);
}

const SPLIT = [-2049, -2037, 4923, 4942];

// Preserve gaps at the cross-aisle (4811/4818), west split and east entry.
// Each run is one band on the parcel side, beyond the public walking strip.
// [x0,z0,x1,z1,number of crowns]; physical clearance wins over count.
const RUNS = [
  [-2039.5,4763, -2041,4801, 5],
  [-2042.4,4820, -2043.3,4861, 5],
  [-2043.5,4872, -2044,4912, 5],
  [-2044,4951, -2043.6,4966, 2],
  [-1885.1,4765, -1886.8,4805, 5],
  [-1887,4827, -1887.5,4845, 3],
  [-1889.7,4868, -1890.4,4897, 4],
  [-1889.3,4907, -1890.5,4945, 5],
];

export function planParkVerge(K, lots) {
  const trees = [], shrubs = [];
  const open = (x,z,pad) => K.road(x,z) > pad && K.bld(x,z) > pad &&
    !lots.some(ring => inPoly(ring,x,z));
  function bush(x,z,kind,scale,h,tint,yaw) {
    if (!open(x,z,1.85)) return;
    shrubs.push([x,0.17,z,yaw,scale,h,scale,...tint,kind]);
  }
  for (const [j,[ax,az,bx,bz,count]] of RUNS.entries()) {
    const length = Math.hypot(bx-ax,bz-az);
    const tx = (bx-ax)/length, tz = (bz-az)/length;
    for (let i = 0; i < count; i++) {
      const t = length*i/(count-1), x = ax + t*tx, z = az + t*tz;
      const k = (i + j) % 4;
      if (open(x,z,3.55) && K.bld(x,z) > 6.5) {
        const species = k < 2 ? 'angsana' : k === 2 ? 'ketapang_tier' : 'mahoni';
        trees.push([x,z,species,[0.92,1.04,0.86,0.96][k]]);
      }
      if (i === count-1 || k !== 1) continue;
      // Short irregular understorey masses between trunks; no ribbon across gates.
      for (let s = 1.8; s < length/(count-1)-1.2; s += 1.16) {
        const q = 0.14*Math.cos(t+s);
        bush(x+s*tx+q*tz,z+s*tz-q*tx,'shrub',1.20,0.56+q*0.38,
          [0.21+q*0.26,0.52+q*0.32,0.20],t+s);
      }
    }
  }

  // West exit fan between w1108790902, w638932127 and w650564070.
  // Low purple edge, broad-leaf interior and a clipped outer edge.
  for (let i=0; i<10; i++) {
    const z = 4928.6 + i*1.05;
    for (let j=0; j<=1+Math.floor(0.66*i); j++) {
      const x = -2047.1 + j*1.09;
      if (i>=8 && j===0) continue; // Keep the sign at -2047,4939 readable.
      if (j===0) bush(x,z,'shrubBloom',0.97,0.37,[0.47,0.19,0.43],i);
      else if (i===9 || j===1+Math.floor(0.66*i))
        bush(x,z,'shrub',1.13,0.49,[0.26,0.60,0.18],j+i);
      else bush(x,z,'shrubPalm',1.10,0.69,[0.20,0.49,0.15],j*2.1+i);
    }
  }
  return {trees,shrubs};
}

// The street layout owns the walking strip +1.50..+3.15 m from the kerb.
// Aug 2024: https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.22822,106.80895&heading=1
// Follow the filleted road's park-facing normal. Keep a break at every
// approach, lamp/gantry footing and corner, even on a changed map.
const SIDES = [
  ['west',1,['w650411426','w650411427','w650411437','w650447889','w650564070']],
  ['east',-1,['w652556206','w652556207','w652556208','w652556209']],
];

function kerbPlanting(ctx) {
  const index = ctx.roadIntel, walk = ctx.scbdLoop?.parkEast;
  if (!index?.getRoad || !ctx.streetStreamer?.enqueueShrubs) return;
  for (const [side,sign,ids] of SIDES) {
    const rows = [];
    for (const id of ids) {
      const r = index.getRoad(id);
      if (!r || r.y) continue;
      const others = {driveOnly:false, maxDist:5, excludeIds:new Set([id])};
      for (let d=3; d<r.totalLen-3; d+=0.79) {
        const p = samplePolylineAt(r.pts,r.cumLen,d);
        if (!p || Math.abs(p.tz)<0.75) continue;
        const off = sign*Math.sign(p.tz)*(r.hw+0.875);
        const x = p.x+p.tz*off, z = p.z-p.tx*off;
        if (walk?.id===id && Math.abs(z-walk.z)<2.55) continue;
        if (!parkVerge(x,z) || Math.hypot(x+2050.5,z-4937.9)<1.75 ||
            (x<-2044 && z>=4788 && z<=4796) ||
            (x>-1887 && [4856,4872,4888].some(k => Math.abs(z-k)<3.7)) ||
            index.minGroundEdgeClearance(x,z,others)<2.25) continue;
        const q = 0.035*Math.sin(d*0.46);
        rows.push([x,0.17,z,d,0.75,0.78+q,0.75,0.23+q,0.52+q,0.16,'shrub']);
      }
    }
    ctx.streetStreamer.enqueueShrubs('scbd-park-kerb-'+side,rows);
  }
}

export function placeParkVerge(ctx, plan) {
  if (!plan) return;
  const exclusions = ctx.CUSTOM_NO_TREE_RECTS ||= [];
  if (!exclusions.includes(SPLIT)) exclusions.push(SPLIT);
  const all = ctx.state.EXTRA_TREES ||= [];
  const local = all.filter(t => t && t[0] > -2060 && t[0] < -1870 && t[1] > 4744 && t[1] < 4980);
  for (const [x,z,species,gpuScale] of plan.trees) {
    if (local.some(t => Math.hypot(x-t[0],z-t[1]) < 6)) continue;
    const unit = computeTreeInstanceScale(0,ctx.hj?.(x,z),1,false);
    // Constrain final size, retaining the stock clearance/streaming path.
    all.push([x,z,species,Math.min(1.15,gpuScale/unit),1.1,2]);
  }
  ctx.streetStreamer?.enqueueShrubs?.('scbd-park-verges',plan.shrubs);
  kerbPlanting(ctx);
}
