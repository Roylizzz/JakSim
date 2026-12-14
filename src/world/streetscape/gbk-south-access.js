// Both Plaza Selatan parking polygons straddle narrow service loops. A lot OBB
// cannot distinguish the turning heads, the two live aisles or the walk to the
// monument. Endpoints are the bisectors of opposing aisle vertices, not POIs.
// w973974174 + w1471818358 + w652350324 (SW); w557560288 (NE).
const bays = {
  w403720884: [[-2579,4336.75], [-2498.75,4271.5]],
  w403720885: [[-2350.5,4167], [-2440,4227.25]],
};
export const isGbkSouthLot = id => Object.hasOwn(bays, id);

// One row, parked perpendicular to the aisle. Keep the bends and the plaza
// throat unoccupied. Occupancy is illustrative, not a claim about capacity.
export function gbkSouthBays(id, clear) {
  if (!isGbkSouthLot(id)) return [];
  const [[x,z],[ex,ez]] = bays[id];
  const len = Math.hypot(ex-x, ez-z), tx = (ex-x)/len, tz = (ez-z)/len;
  const yaw = Math.atan2(-tz,tx) + Math.PI/2, out = [];
  for (let s=7; s<len-8; s+=2.8) {
    const px=x+s*tx, pz=z+s*tz;
    // Reject the whole footprint (including the two end lines), not just
    // the center of a parked car. A nominal stalled bay is 2.8 x 5.0 m.
    let ok=true;
    for (const a of [-1.4,0,1.4]) for (const b of [-2.5,0,2.5]) {
      if (!clear(px+a*tx-b*tz,pz+a*tz+b*tx)) ok=false;
    }
    if (ok) out.push({x:px,z:pz,tx,tz,yaw});
  }
  return out;
}

// Atlas footways are single shared nodes on the service ways. Only clip on
// the correct road; project in world XZ after road smoothing. The first two
// IDs are parking noses; the last is the Sudirman ceremonial axis.
const mouths = {
  w973974174: [-2498.5,4269.5,2.3],
  w557560288: [-2442,4227,2.3],
  w674345095: [-2452.5,4271.5,3.25],
};
export function gbkSouthKerbCuts(rd) {
  const mouth = mouths[rd.r.id];
  if (!mouth) return;
  const [x,z,width]=mouth, pts=rd.pl.p;
  let best=Infinity, station=0, run=0;
  for (let i=1; i<pts.length; i++) {
    const [ax,az]=pts[i-1], dx=pts[i][0]-ax, dz=pts[i][1]-az, len=Math.hypot(dx,dz);
    if (!len) continue;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(len*len)));
    const d=Math.hypot(ax+t*dx-x,az+t*dz-z);
    if (d<best) { best=d; station=run+t*len; }
    run+=len;
  }
  if (best<1.5) return [[station-width,station+width,true]];
}

// Keep automatic street trees and lane furniture out of the two actual rows,
// not out of the entire parking polygon (retain the surrounding canopy).
const strips = Object.values(bays).map(([[x,z],[ex,ez]])=>{
  const len=Math.hypot(ex-x,ez-z);
  return {x,z,tx:(ex-x)/len,tz:(ez-z)/len,len};
});

export function isGbkSouthParkingStrip(x,z,pad=0) {
  if (x < -2590-pad || x > -2334+pad || z < 4150-pad || z > 4348+pad) return false;
  for (const row of strips) {
    const dx=x-row.x,dz=z-row.z,s=dx*row.tx+dz*row.tz;
    if (s>=3.6-pad && s<=row.len-4.6+pad && Math.abs(dx*row.tz-dz*row.tx)<=3.1+pad) return true;
  }
  return false;
}

// These short service ways are driveways, not proof of perpendicular stalls.
// In particular w1040478742 enters fX through the private planted gate while
// w1465243234 runs between the Dikti verge and the ministry building.
const noStalls = new Set(['w1040478742','w1465243234','w592542467','w1471818358']);
export const gbkSouthNoStalls = id => noStalls.has(id);
