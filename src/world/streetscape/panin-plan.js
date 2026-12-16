// Two separate parking courts flank Panin Pusat. The east roof and Senayan
// portico are THROUGH routes, not extra rows. Keep the real OSM service graph.
export const isPaninLot=id=>id==='w119911970' || id==='w458019721';
const drives=new Set([
  'w458019722','w458019769','w458019892','w458019893','w458019894','w458020394',
  'w458034777','w458034778','w458034780','w458034781','w458034782','w458034783',
  'w659759470','w659759471','w659759474','w659759475','w659759477','w659759488',
  'w674853242','w674853243','w674860971','w674860972','w675242241','w675242242',
  'w675242243','w1053298789','w1053298790','w1053298791','w1053298792','w1053298793','w1053298794',
]);
export const paninLane=id=>drives.has(id);

// Axes are on the ROW centre, perpendicular to vehicle heading. u count and
// occupancy are illustrative, not the property manager's nominal capacity.
// [lot, originX, originZ, dx,dz, count, kind]. Every corner is checked again
// against the current map and adjoining roads at emit time.
export const PANIN_ROWS=[
  [0,-3039.49,4829.85,40.5,55.5,4,'ev'],
  [0,-3025.56,4848.33,19.5,25,17,'moto'],
  [0,-3038.63,4852.82,21,27,9],
  [0,-3048.03,4860.03,21,27,9],
  [0,-3057.51,4867.53,23.5,26.5,8],
  [0,-3102.40,4878.57,34.5,-9.5,5],
  [0,-3096.57,4882.65,25,-8.5,9],
  [0,-3082.5,4894.20,25,-8.5,9],
  [0,-3058.91,4831.32,19.5,-14.5,15,'moto'],
  [1,-3133.4,4953.11,20,-4,10],
  [1,-3145.31,4972.53,30,-5,12],
  [1,-3071.28,4938.78,35,-22,10],
];

export const paninRows=PANIN_ROWS.map(([lot,x,z,dx,dz,n,kind='car'])=>{
  const len=Math.hypot(dx,dz), step=kind==='moto'?1.2:2.72;
  return {lot,x,z,tx:dx/len,tz:dz/len,n,kind,step,depth:kind==='moto'?2.25:4.95};
});

export function paninStalls(x,z,pad=0){
  if(x< -3160 || x> -2985 || z<4800 || z>4980) return false;
  for(const r of paninRows){
    const a=x-r.x,b=z-r.z,u=a*r.tx+b*r.tz;
    if(u>=-r.step/2-pad && u<=(r.n-.5)*r.step+pad &&
       Math.abs(-a*r.tz+b*r.tx)<=r.depth/2+pad)return true;
  }
  return false;
}

