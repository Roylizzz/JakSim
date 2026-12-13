// DKI, 2 March 2026: Bawaslu span 19.54 m, Sarinah span 20.24 m, 2.1 m
// clear. The balance of the mapped walk is the transfer over the BRT stop.
// Keep the mapped endpoints: they are also the stair and lift solver's seats.
export const SARINAH_JPO = 'w1514023979';
const WEST = 19.54, EAST = 20.24;
const zinc = [0.74, 0.76, 0.76], pearl = [0.94, 0.93, 0.87], slate = [0.14, 0.18, 0.22];
const gold = [0.92, 0.68, 0.25], smoke = [0.29, 0.41, 0.48];

export function sarinahBridge(a, b, y, box, glass, led) {
  const dx = b[0]-a[0], dz = b[1]-a[1], len = Math.hypot(dx,dz);
  const angle = Math.atan2(-dz,dx), ux = dx/len, uz = dz/len;
  // Reuse the existing city-wide JPO solid/glass/light batches.
  function part(s, width, h, d, up, side, tint, target, rx = 0, rz = 0) {
    box(width, h, d, up, side, tint, angle, a[0]+s*ux, y, a[1]+s*uz, target, rx, rz);
  }
  for (const [start, span] of [[0, WEST], [len-EAST, EAST]]) {
    const mid = start+span/2, bays = 7, pitch = span/bays;
    part(mid,span,0.38,3.12,-0.205,0,slate);
    // Folded metal ridge, aluminium louvers and a second, low woven skirt.
    for (const side of [-1,1]) {
      part(mid,span,0.12,1.815,2.81,side*0.89,zinc,undefined,side*0.19);
      part(mid,span,0.17,0.09,2.62,side*1.75,pearl);
      part(mid,span,0.69,0.08,0.12,side*1.565,slate);
      part(mid,span,0.09,0.08,1.015,side*1.09,gold);
      part(mid,span,0.83,0.05,0.52,side*1.19,smoke,glass);
      part(mid,span,0.045,0.06,2.59,side*0.94,pearl,led);
      for (let i=0; i<bays*4; i++) {
        const s = start+(i+0.5)*pitch/4;
        part(s,0.088,2.40,0.18,1.44,side*1.39,pearl);
      }
      for (let i=0; i<bays; i++) {
        const s = start+(i+0.5)*pitch;
        // Alternating diagonal lacing, following the curb of each span.
        for (const k of [-1,1]) {
          part(s+k*pitch/4,Math.hypot(pitch/2,0.43),0.056,0.042,0.12,
            side*1.617,zinc,undefined,0,k*Math.atan2(0.43,pitch/2));
        }
      }
      for (let i=0;i<=bays;i++) {
        const s = start+0.1+i*(span-0.2)/bays;
        part(s,0.16,2.58,0.13,1.30,side*1.27,slate);
        part(s,0.18,0.105,1.81,2.915,side*0.89,pearl,undefined,side*0.19);
      }
    }
    part(mid,span,0.09,0.22,3.08,0,pearl);
  }

  // The existing halte owns the lower transfer core; cap that core here.
  // Open east/west mouths, smoke glass to north/south, no column in busway.
  const gap = len - WEST - EAST, center = WEST + gap/2;
  part(center,gap,0.38,5.24,-0.205,0,slate);
  part(center,gap+0.46,0.22,5.77,3.35,0,slate);
  part(center,gap+0.20,0.105,5.53,3.51,0,zinc);
  for (const sign of [-1,1]) {
    part(center,gap,3.17,0.08,1.63,sign*2.49,smoke,glass);
    part(center,gap,0.19,0.18,3.16,sign*2.52,pearl);
    for (const t of [-1,0,1])
      part(center+t*(gap/2-0.11),0.19,3.23,0.22,1.62,sign*2.49,slate);
  }
}
