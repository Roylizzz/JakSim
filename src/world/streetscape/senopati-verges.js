// These approaches share one carriageway per OSM way. The shoulder is
// NOT a parallel routable road. See docs/research/senopati-verges.md.
const keys = new Map([
  ['w650564071','east'], ['w27989892','lane'],
  ['w28197757', 'west'], ['w650254719', 'east'], ['w650428282', 'east'], ['w651979441', 'east'],
  ['w651967814', 'fork'], ['w457855456', 'fork'],
  ['w28191706', 'lane'], ['w651972556', 'lane'], ['w521807779', 'lane'], ['w521807782', 'lane'],
]);

export function senopatiSection(r) {
  const k = keys.get(r.id);
  if (!k || r.y || r.ly || r.tn || r.underpass) return;
  if (k === 'lane') return r.c === 'residential' && r.w >= 2 && r.w <= 5.5 ? k : undefined;
  if (r.c !== 'secondary' || r.w !== (k === 'fork' ? 6 : 8) || !!r.o !== (k !== 'west')) return;
  return k;
}

// Project each entrance into the *actual smoothed road's* chainage. Side
// convention follows street-furniture.js: +1 = left of the oriented way.
// These openings are parcel approaches, not additional zebra crossings.
const mouths = new Map([
  // No. 32 and No. 34: individual driveways; negative half-width reserves
  // a pedestrian arrival without dropping the vehicle kerb.
  ['w28197757', [
    [-1,-2269.929,5164.074,2.16], [-1,-2264.354,5166.293,-1.20],
    [-1,-2256.782,5169.306,3.45], [-1,-2248.996,5172.405,-1.24],
  ]],
  ['w651967814', [[1, -2225.35, 5185.04, 2.53]]], // w318794661, west side of fork
]);

// These are stations along the *oriented* through-way, not world X.
// The endpoint guard fails closed on a reversed, split or moved carrier.
const southDrives = [94.8,120,147.21,177.6];
const southWalks = [27,55,67,79,89.25,105,115.8,130,142.75,160.5,173.75,185.75];
const northWalks = [20.4,34.8,46.7,59.7,73.2,87.1];
export function senopatiCuts({r,pl}, side, includeWalk=false) {
  if (r.id==='w650564071' && side===1 && includeWalk && senopatiSection(r)==='east' &&
      Math.abs(pl.L-10.595)<.05 && pl.p[0][0]===-2190.5 && pl.p[0][1]===5194)
    return [[2.1,4.3,true],[6.63,8.83,true]];
  if (r.id==='w27989892' && side===-1 && senopatiSection(r)==='lane' &&
      r.w===5 && !r.o && Math.abs(pl.L-176.35)<.10 && pl.p[0][0]===-2231 && pl.p[0][1]===5344.5)
    return [[108.92,113.26,true]]; // w538876319, short covered access on Daksa V
  if (r.id==='w650428282' && senopatiSection(r)==='east') {
    if (Math.abs(pl.L-189.6)>.2 || Math.hypot(pl.p[0][0]+2180.5,pl.p[0][1]-5197.5)>.2 ||
        Math.hypot(pl.p.at(-1)[0]+2007.5,pl.p.at(-1)[1]-5275)>.2) return;
    const slots=[];
    const add=(axes,w)=>{ for(const s of axes) slots.push([s-w,s+w,true]); };
    if (side===-1) {
      add(southDrives,1.55);
      if (includeWalk) {
        add(southWalks,.90);
        add([153.3],.85);
      }
    } else {
      // 43C: level walk, then the car bay immediately to its east.
      // North apron contacts (Anomali, Giora, F45 and adjacent court).
      // No cut into the 41–53 m transit stop or the unmarked crossing.
      slots.push([21.93,24.33,true],[61.17,63.77,true],[74.90,77.80,true],
                 [82.81,85.71,true],[181.3,184.1,true]);
      if (includeWalk) {
        add(northWalks,1.35);
        add([112.5,166.61],.90);
        slots.push([179.3,181.3,true]);
      }
    }
    return slots.length ? slots.sort((a,b)=>a[0]-b[0]) : undefined;
  }
  const points = mouths.get(r.id);
  if (!points || points[0][0] !== side || !senopatiSection(r)) return;
  const cuts = [];
  for (const [,x,z,width] of points) {
    if (width<0 && !includeWalk) continue;
    const half=Math.abs(width);
    for (let i = 1; i < pl.p.length; i++) {
      const [a,b,dx,dz] = pl.at(pl.c[i - 1]);
      const u = (x - a)*dx + (z - b)*dz;
      if (u < 0 || u > pl.c[i] - pl.c[i - 1] || Math.abs((x - a)*dz - (z - b)*dx) > .25) continue;
      const s = pl.c[i - 1] + u;
      cuts.push([s - half, s + half, true]);
      break;
    }
  }
  return cuts;
}

// Keep only the old automatic troughs / palms out of occupied yards.
// Do not remove a tree at source, replace the global planting system, or
// reseed the rest of planGarden: the filtered rows still consume their IDs.
export function senopatiForecourt(x,z) {
  if (x>=-2284 && x<=-2212 && z>=5166 && z<=5212) {
    const dx=x+2255.25, dz=z-5202.5;
    const u=.928477*dx+.371391*dz, v=.928477*dz-.371391*dx;
    if (u>=-33 && u<=38.4 && v>=-25.9 && v<=(u>9 ? -5.1 : u<-18 ? -8.55 : -9.5)) return true;
  }
  // Twin rows on either side of the one-way section, displaced
  // ~4 m into shops' private aprons. Keep the public mahogany verge.
  if (x>=-2193 && x<=-2008) {
    const setback=Math.abs(z-5197.5-.438*(x+2180.5))*.916;
    if (setback>=6.2 && setback<=11.9) return true;
  }
  return false;
}
