import { balitungGates, balitungLane, parkWalk } from './balitung-verges.js';

// Gunawarman streets, south of the fork. The fork belongs to Senopati.
// See docs/research/gunawarman-streets.md for the survey vs. inferred fit.
const main = new Set(['w652042791','w652042270','w652041060','w28191657','w745183844']);
const lanes = new Set([
  'w1231152148','w27989887','w1231152147','w652034896','w756599468','w1108782147','w756601262',
  'w760603601','w28207699','w744827229','w744827230','w652022510',
  'w519500171','w734804681','w652041061','w28207658','w759638791','w756599842',
  'w650557184','w650557159','w27989885','w650420719','w652022277','w28207662',
  'w28207660','w650557148','w650557151','w652282405','w652309888','w652298944',
  'w1111124544','w95226492',
  'w175204771','w28378113','w685390241','w685390239','w756946056','w28378007',
]);
export function gunawarmanSection(r) {
  if (r.y || r.ly || r.tn || r.underpass) return;
  if (main.has(r.id) && r.c==='secondary' && r.o===1 && r.w===6) return 'main';
  // Ciragil is a pair of narrow one-way lanes, not another collector.
  if ((r.id==='w28194742' || r.id==='w18565483') && r.c==='residential' && r.w===2.5 && r.o===1) return 'lane';
  if (balitungLane(r)) return 'lane';
  if (lanes.has(r.id) && (r.c==='residential' || r.c==='tertiary') && r.w>=3 && r.w<=6) return 'lane';
}

// Outer sidewalk thresholds, [east, south, half-width]. A negative width
// leaves a level pedestrian approach clear, NOT a vehicle kerb cut. Main
// travels north, so +1 is the west verge. Exact way ownership avoids an
// opening in the other side of the road at adjacent one-way pairs.
const edges = new Map([
  // Side streets use the centreline + signed side explicitly, since
  // the two rows often share a driveway axis. Never break the far kerb.
  // Existing north row: first four walking doors, then four carports.
  // Centerline + side for these older splayed parcel entrances.
  ['w652015785',[
    [-2190.24,5265.773,-2,1], // w124080236, westmost entry along Belitung I
    [-2174.98,5272.19,-.95,1],[-2162.81,5277.37,-.95,1],
    [-2150.32,5282.69,-.95,1],[-2137.29,5288.24,-.95,1],
    [-2127.26,5292.87,1.64,1],[-2110.50,5300.74,1.64,1],
    [-2105.15,5303.25,1.64,1],[-2089.47,5310.61,1.64,1],
  ]],
  ['w1231152148',[[-2244.5,5507,3.6,-1],[-2272,5507,2,-1]]],
  ['w27989885',[[-2229,5551,2,1]]],
  ['w27989887',[[-2272,5587.5,1.7,1],[-2252.5,5588,2,-1]]],
  ['w650420719',[[-2229,5625,2.8,1]]],
  ['w1231152147',[[-2270,5662,2,1],[-2295,5662,2,1]]],
  ['w652034896',[[-2166,5474,1.9,1],[-2166,5474,1.9,-1],[-2150,5474,1.9,-1],[-2136,5474,1.9,-1]]],
  ['w756599468',[[-2161,5540,2,1],[-2161,5540,2,-1],[-2149,5540,2,1],[-2136,5540,1.9,1]]],
  // One Erlangga II mouth spans the split between these two ways.
  ['w28207660',[[-2164,5606,2,1]]],
  ['w1108782147',[[-2163,5606,1,1],[-2146,5606,2,1]]],
  ['w756601262',[[-2149,5666,2,1],[-2165,5666,2,1]]],
  // Walking approaches only: keep the kerb and the opposite verge.
  ['w1111124544',[[-2069.5,5740.3,-1.3,-1],[-2055.48,5739.78,-1.3,-1]]],
  ['w28194742',[[-2049.3,6025.75,-1.15,1],[-2052.6,5925.25,-1.15,1]]],
  ['w652022277',[[-2177.34,5584.85,-1.15,-1]]],
  ['w95226492',[[-2064,5940.18,-1.15,-1]]],
  ['w18565483',[[-2035.7,5909,-1.15,1]]],
  ['w28378007',[[-2226,6087.18,-.95,-1]]],
  ['w652042270',[
    [-2203.9,5298.15,3.3], // The Gunawarman porte-cochère
    [-2202.5,5341,1.8],[-2202.46,5353,1.9],[-2202.4,5358.1,-.74],[-2201.94,5382,1.95],[-2201.64,5396,1.85],
    [-2212.59,5361,1.9],[-2212.34,5374,1.95],[-2211.9,5395,2.05],
  ]],
  ['w652041060',[[-2201.4,5436,2.25]]],
  ['w28191657',[
    [-2201.3,5455,2],[-2211.64,5456,2],[-2211.1,5481,2],[-2210.1,5682,2.5],
    [-2199.4,5761.6,2.1],[-2218,5942.2,2.2],[-2243.15,6077.30,2.3], // corner courts
    [-2199.4,5804,1.97], // parking service w731130822
    [-2200,5574.5,1.24], // east footway w731130823 through the park, not a zebra
    [-2200.1,5682.6,2.34], // Gunawarman 35 forecourt
    [-2209.68,5764.6,1.7],[-2209.68,5769.5,-1.2], // No. 16: inset court and separate footway
    [-2209.46,5704.44,2.15],[-2198.94,5715.14,-1.1],[-2199.4,5778.25,-1.1],
    [-2209.6,5791.75,2.15],[-2199.4,5791.25,-1.1],[-2209.63,5814.53,2.15],
    [-2199.66,5822.27,-1.1],[-2210.3,5837.26,2.15],[-2200.57,5851.63,2.15],
    [-2211.13,5859.62,-1.1],[-2201.2,5866.1,-1.1],[-2213.46,5881.22,2.15],
    [-2202.53,5877.7,-1.1],[-2204.95,5890.47,2.15],[-2218.66,5903.82,2.15],
    [-2209.11,5907.76,-1.1],[-2224.26,5925.15,2.15],[-2229.02,5942.47,-1.1],
    [-2236.2,5968.75,2.15],[-2222.3,5956.55,2.15],[-2226.52,5972,2.15],
    [-2241.52,5988.43,2.15],[-2230.74,5987.64,2.15],[-2247.65,6013.12,2.15],
    [-2235.32,6004.8,2.15],[-2239.73,6025.52,2.15],[-2243.61,6060.57,2.15],
    [-2253.27,6078.1,2.15],
  ]],
  ['w745183844',[[-2251.99,6100.12,-1.1],[-2240.4,6125.5,1.97]]], // w802380415
]);

for (const [x,z,w,id] of balitungGates) {
  if (!edges.has(id)) edges.set(id,[]);
  edges.get(id).push([x,z,w]);
}

// Both street passes use the same filtered intervals on the live filleted
// polyline. On the wrong atlas, a moved or missing carrier fails closed.
export function gunawarmanCuts({r,pl}, side, includeWalk = false) {
  // Rear lane behind the bakery. One existing longitudinal parking strip
  // on the south, separate motorcycle and walking landings to the north.
  if (r.id==='w1047091107' && balitungLane(r) && pl.p[0][0]===-2347 && pl.p[0][1]===5220.5 &&
      Math.abs(pl.L-134.95)<.1) {
    if (side===-1) return [[106.25,119.45,true]];
    return includeWalk ? [[70.02,74.38,true],[120.2,123.4,true],[123.7,126.54,true]]
                       : [[120.2,123.4,true]];
  }
  const hosts = edges.get(r.id);
  if (!hosts || !gunawarmanSection(r)) return;
  const cuts=[], local=balitungLane(r);
  for (const [x,z,w,sd] of hosts) {
    if (sd && sd!==side) continue;
    if (w<0 && !includeWalk) continue;
    let best = Infinity, at;
    for (let i=1;i<pl.c.length;i++) {
      const s = pl.c[i-1], [a,b,dx,dz] = pl.at(s);
      const t = Math.max(0,Math.min(pl.c[i]-s,(x-a)*dx+(z-b)*dz));
      const d = Math.hypot(x-a-t*dx,z-b-t*dz);
      if (d<best && (sd || ((x-a)*dz-(z-b)*dx)*side>0)) { best=d; at=s+t; }
    }
    const half=Math.abs(w);
    const lip=local ? (w>0 ? .77 : parkWalk(r.id,side,at)||.9) : 2.1;
    if (sd ? best<.75 : Math.abs(best-(r.w/2+lip))<(local ? .08 : .52) && at>half && at<pl.L-half)
      cuts.push([Math.max(0,at-half),Math.min(pl.L,at+half),true]);
  }
  return cuts.length ? cuts.sort((a,b)=>a[0]-b[0]) : undefined;
}
