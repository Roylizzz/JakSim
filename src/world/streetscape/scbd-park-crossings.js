// Jl. Tulodong Atas 2 opposite Equity Tower. July 2018: dropped hedge gap,
// zebra and two blue pedestrian signs facing the northbound carriageway.
// https://www.google.com/maps/@?api=1&map_action=pano&pano=Qs-S_qSW3tlysKdal5v8Fw&heading=4
// n6101614451 has crossing=1 in the canonical signal atlas. Both extracts
// omit the crossing *way*. Both retain the same northbound signal split.
// Use the native paint, pedestrian, and APILL pipeline, not landmark stripes.
export const EQUITY_WAY = 'w650411426';
const NODE = 'n6101614451';

export const PARK_WEST = ['w650411437','w650564070','w650411427','w650411428','w650564068',EQUITY_WAY];
export const PARK_EAST = ['w652556206','w652556207','w652556208','w652556209'];
const inside = new Set([...PARK_WEST, ...PARK_EAST]);
export const hasParkWalk = id => inside.has(id);

export function registerParkCrossing(DX, q, {r, pl, y0}) {
  if (q !== 0.5 || r.id !== EQUITY_WAY || r.o !== 1 || r.w !== 8 || r.y || r.underpass ||
      r.c !== 'secondary' || pl.L < 12 || pl.p[0][0] !== -2051.5 || pl.p[0][1] !== 4794.5) return;
  // Legacy world.json lacks sigMeta; never fabricate a signal in that case.
  if (DX.sigMeta?.d?.length && !DX.sigMeta.d.some(v =>
    v.id === NODE && v.cross && v.qx === -4103 && v.qz === 9589)) return;
  // The sign/signal is just upstream of the stripes. Offsets and dimensions
  // are inferred. Register the line beyond the road edge on both sidewalks.
  const [x,z,tx,tz] = pl.at(2.1);
  if (tz > -0.99) return;
  const lines = DX.xw?.d || [];
  // Respect newer data even if a crossing is mapped in reverse or split.
  for (const a of lines) {
    for (let i=2; i<a.length; i+=2) {
      const ax=a[i-2]*q, az=a[i-1]*q, dx=a[i]*q-ax, dz=a[i+1]*q-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      if ((ax+t*dx-x)**2+(az+t*dz-z)**2<64) return;
    }
  }
  const line=[-5.25,5.25].flatMap(u=>[Math.round((x-tz*u)/q), Math.round((z+tx*u)/q)]);
  const meta={id:'scbd_park_equity_xw',i:lines.length,sourceNode:NODE};
  DX.xw = {k:'xw', ...DX.xw, d:[...lines,line]};
  if (DX.xwMeta?.d) DX.xwMeta = {...DX.xwMeta,d:[...DX.xwMeta.d,meta]};
  return {line,x,z,tx,tz,y0};
}

// The outer hedge carries signs, not the walk. roadNear already opens both
// raised kerbs on this 4.2 m sample at the split. Keep their mouths clear.
export function crossingPlates({x,z,tx,tz}) {
  return [-4.92,4.92].map(u=>({
    x:x-tz*u-2.54*tx, z:z+tx*u-2.54*tz, ang:Math.atan2(-tx,-tz)
  }));
}
