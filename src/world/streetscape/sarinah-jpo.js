// DKI, 2 March 2026: Bawaslu span 19.54 m, Sarinah span 20.24 m, 2.1 m
// clear. The balance of the mapped walk is the transfer over the BRT stop.
// Keep the mapped endpoints: they are also the stair and lift solver's seats.
export const SARINAH_JPO = 'w1514023979';

// A canonical default for an untagged two-way road ended up on *each*
// directional busway. At the platform this consumes both the median ramp
// and the outer general-traffic lane. Preserve all geometry and splits.
// Include the two short continuations wrapping around the HI island.
export const HI_BUSWAYS = new Set(['w453631218','w721544619','w1249856041','w1252888131']);
const busways = new Set([...HI_BUSWAYS,'w1160529014','w1252888134','w453631212','w721777987','w1252899186']);
export function normalizeSarinahBusway(r) {
  if (r.c==='busway' && r.o===1 && r.ln===2 && r.w===7.4 && busways.has(r.id)) {
    r.ln=1;
    r.w=3.6;
  }
}
const WEST = 19.54, EAST = 20.24, BAYS=7;
const zinc = [0.74, 0.76, 0.76], pearl = [0.94, 0.93, 0.87], slate = [0.14, 0.18, 0.22];
const gold = [0.83, 0.63, 0.32], smoke = [0.29, 0.41, 0.48];

// One orthogonal frame for the platform, L2, approach and both JPO mouths.
// The narrower deck fits the two one-way bus lanes on both atlas variants.
// Keep the road graph (including its original snapped landing nodes) intact.
export const SARINAH_YAW = -Math.atan(.05);
export const SARINAH_CROSS = 30.24;
export const SARINAH_MOUTH = 3.10;
const ux = Math.cos(SARINAH_YAW), uz = -Math.sin(SARINAH_YAW);
export function sarinahPoint(across, south) {
  return [-494.93 + across*ux - south*uz, 438.75 + across*uz + south*ux];
}
export function sarinahSpanEnd(east) {
  return sarinahPoint(east ? SARINAH_MOUTH+EAST : -SARINAH_MOUTH-WEST,SARINAH_CROSS);
}

// Derive each planted bracket from the actual span instead of scattering
// vegetation in the carriageways underneath. Existing street foliage only.
export function sarinahPlanters(y) {
  const rows=[];
  for(const s of [-1,1])for(let j=0;j<BAYS;j++)for(const edge of [-1,1]){
    const x=s*(SARINAH_MOUTH+(j+.5)*(s>0?EAST:WEST)/BAYS);
    const [wx,wz]=sarinahPoint(x,SARINAH_CROSS+edge*1.45);
    rows.push([wx,y+2.385,wz,SARINAH_YAW,.58,.45,.45,.16,.4,.13,'shrubPalm']);
  }
  return rows;
}

export function sarinahBridge(_a, _b, y, box, glass, led) {
  const a = sarinahSpanEnd(false), angle = SARINAH_YAW;
  // Reuse the existing city-wide JPO solid/glass/light batches.
  function part(s, width, h, d, up, side, tint, target, rx = 0, rz = 0) {
    box(width, h, d, up, side, tint, angle, a[0]+s*ux, y, a[1]+s*uz, target, rx, rz);
  }
  for (const [start, span] of [[0, WEST], [WEST+2*SARINAH_MOUTH, EAST]]) {
    const mid = start+span/2, bays = BAYS, pitch = span/bays;
    part(mid,span,0.38,3.12,-0.205,0,slate);
    part(mid,span,0.028,0.27,-0.001,0,[.96,.73,.25]);
    // DKI 2 March 2026: ivory V trusses and a recessed woven gold skirt.
    for (const side of [-1,1]) {
      part(mid,span,0.12,1.815,2.81,side*0.89,zinc,undefined,side*0.19);
      part(mid,span,0.17,0.09,2.62,side*1.75,pearl);
      part(mid,span,0.69,0.08,0.12,side*1.565,pearl);
      part(mid,span,0.09,0.08,1.015,side*1.09,gold);
      part(mid,span,0.83,0.05,0.52,side*1.19,smoke,glass);
      part(mid,span,0.075,0.078,2.58,side*1.81,pearl,led);
      for (let i=0; i<bays; i++) {
        const s = start+(i+.5)*pitch;
        for (const k of [-1,1]) {
          part(s+k*pitch/4,Math.hypot(pitch/2,2.14),.195,.17,1.50,
            side*1.46,pearl,undefined,0,k*Math.atan2(2.14,pitch/2));
          part(s,Math.hypot(pitch,1.04),.096,.065,1.02,
            side*(1.33+k*.04),gold,undefined,0,k*Math.atan2(1.04,pitch));
        }
        part(s,.48,.21,.34,2.28,side*1.45,slate);
        part(s,.042,.32,.045,2.51,side*1.45,slate);
        part(s,.18,.105,1.81,2.915,side*.89,pearl,undefined,side*.19);
        part(s,pitch-.07,.15,.16,2.46,side*1.36,slate);
      }
    }
    part(mid,span,0.09,0.22,3.08,0,pearl);
  }

  // The through-floor, openings, tactile route and canopy belong to the
  // upper concourse. A glazed box here would seal off both approaches.
}

// The generic landing solver falls back to a compact shaft on this block:
// west has a service drive at z=469.5 and east ENDS over widened asphalt.
// Return to the mapped west elbow above the drive, retaining vehicle clearance
// below. On the east bank the last few metres span the pavement, *not* the
// plaza. Both stair flights descend north, leaving the lift doors on the south.
export function sarinahLanding(east, y) {
  const x=east?-469.62:-522.25, z=east?470.28:463.26;
  return {
    x,z,y,
    lift:[x,z+2.99],
    start:[x,z-1.42],foot:[x,east?459.74:453.34],
  };
}

export function buildSarinahLanding({east,x0,z0,yTop,jpoBox,solid,glass,led,buildFlight,anchors}) {
  const {x,z,lift:[lx,lz],start,foot}=sarinahLanding(east,yTop);
  const part=(w,h,d,x,y,z,color,arr=solid,yaw=0)=>jpoBox(arr,w,h,d,x,y,z,yaw,0,0,color);
  const [bx,bz]=sarinahSpanEnd(east);
  const d=Math.hypot(x-bx,z-bz), yaw=Math.atan2(bz-z,x-bx);
  // Uninterrupted dogleg, with the open cross-aisle towards the lift and stairs.
  const mx=(bx+x)/2,mz=(bz+z)/2;
  part(d+.13,.42,2.76,mx,yTop-.21,mz,pearl,solid,yaw);
  part(d+.25,.23,3.09,mx,yTop+2.85,mz,pearl,solid,yaw);
  for(const s of [-1,1]){
    const railX=mx+s*1.31*(z-bz)/d,railZ=mz-s*1.31*(x-bx)/d;
    part(d-1.4,1.01,.074,railX,yTop+.55,railZ,smoke,glass,yaw);
    part(d-1.4,.079,.11,railX,yTop+1.08,railZ,gold,solid,yaw);
  }
  part(2.93,.4,3.47,x,yTop-.187,z,pearl);
  part(3.03,.25,3.39,x,yTop+2.88,z,pearl);
  part(1.99,.064,.17,x,yTop+2.70,z,pearl,led);
  for(const s of [-1,1]){
    part(.29,yTop+2.57,.31,x+s*1.25,(yTop+2.95)/2,z,slate);
    part(.56,.24,.66,x+s*1.25,.19,z,pearl);
  }
  const h=yTop+3.24;
  part(2.52,.58,2.52,lx,.39,lz,slate);
  part(2.38,h-.55,2.38,lx,(h+.55)/2,lz,smoke,glass);
  for(const i of [-1,1]) for(const j of [-1,1])
    part(.139,h-.27,.139,lx+i*1.19,(h+.27)/2,lz+j*1.19,slate);
  for(const up of [2.6,yTop,yTop+2.6]) part(2.52,.13,2.52,lx,up,lz,slate);
  part(2.79,.77,2.78,lx,h+.34,lz,pearl);
  part(2.89,.11,2.88,lx,h+.78,lz,zinc);
  part(1.4,2.07,1.3,lx,1.67,lz,pearl,led);
  buildFlight(...start,yTop,...foot,.24,2.16);
  part(2.59,.16,1.47,foot[0],.189,foot[1]-.68,pearl);
  part(2.35,.032,.35,foot[0],.225,foot[1]-1.66,gold);
  if(anchors) (anchors.jpoStairs ||= []).push({
    gx:foot[0],gy:.24,gz:foot[1],tx:x0,ty:yTop,tz:z0,
    midX:start[0],midY:yTop,midZ:start[1],name:'JPO Sarinah',jpoId:SARINAH_JPO,
  });
}
