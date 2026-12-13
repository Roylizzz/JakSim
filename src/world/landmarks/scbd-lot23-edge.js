// The July 2018 panorama shows an open conblock apron through the east fence.
// The aerial confirms the parcel and clear interior, not a 320-car stripe grid.
// x/z endpoints follow the atlas ring. Keep an 8 m gap around the observed
// drive center; the exact opening width is a model approximation.
const GAP_LOW=4629.5, GAP_HIGH=4637.5;
export function splitLot23Fence(a,b,hitsDrive) {
  const dz=b[1]-a[1], dx=b[0]-a[0];
  if(Math.hypot(dx,dz)<2)return [];
  if(Math.min(a[0],b[0]) < -1643 || Math.abs(dz)<1)
    return hitsDrive((a[0]+b[0])/2,(a[1]+b[1])/2) ? [] : [[a,b]];
  const p=t=>[a[0]+dx*t,a[1]+dz*t];
  const t0=(GAP_LOW-a[1])/dz,t1=(GAP_HIGH-a[1])/dz;
  const lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
  const intervals=hi<=lo?[[0,1]]:[[0,lo],[hi,1]];
  return intervals.filter(([h,k])=>((k-h)*Math.hypot(dx,dz))>1.8)
    .map(([h,k])=>[p(h),p(k)])
    .filter(([g,r])=>!hitsDrive((g[0]+r[0])/2,(g[1]+r[1])/2));
}
