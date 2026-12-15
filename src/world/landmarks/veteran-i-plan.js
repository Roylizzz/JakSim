// Shared by the early OCC pass and the later landmark pass. No scene
// dependencies: a clipped sidewalk must also stay walkable for street props.
// South to north, looking *from* Jl Veteran I. Weight is frontage, not a
// surveyed lot boundary. Public pins, photos and limits: docs/research/veteran-i.md.
export const VETERAN_SHOPS = {
  w492891278: [
    ['ambo', 1, 'white', 8.6, 'tile'],
  ],
  w493611559: [
    ['pondok', 10, 'cream', 8.1, 'tile'],
    [null, 8, 'grey', 8.5, 'flat'],
    [null, 8, 'white', 7.3, 'tile'],
    [null, 9, 'cream', 8.1, 'slate'],
    [null, 7, 'grey', 7.4, 'tile'],
    [null, 8, 'white', 8.8, 'flat'],
    ['factory', 11.5, 'white', 8.8, 'slate'],
  ],
  w493611541: [
    ['babah', 15, 'turq', 9.5, 'tile'],
    [null, 4.2, 'cream', 7.65, 'tile'],
    ['ragusa', 9.4, 'yellow', 8.4, 'flat'],
    ['kelinci', 7.4, 'cream', 8, 'tile'],
    [null, 8.1, 'white', 7.8, 'slate'],
    [null, 8.8, 'grey', 9.2, 'flat'],
  ],
  w493611549: [['kopi', 1, 'white', 8.5, 'flat']],
  w493611550: [
    [null, 10, 'cream', 7.4, 'tile'],
    [null, 10, 'white', 8.6, 'flat'],
    [null, 11, 'grey', 7.2, 'slate'],
    [null, 12, 'white', 7.8, 'tile'],
  ],
};


export function band(ring, normal, lo, hi) {
  const cut = (poly, sign, k) => {
    const output = [];
    const side = p => sign * (p[0] * normal[0] + p[1] * normal[1] - k);
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], a = side(p), b = side(q);
      if (a >= 0) output.push(p);
      if (a * b < 0) {
        const t = a / (a - b);
        output.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    return output;
  };
  return cut(Number.isFinite(lo) ? cut(ring, 1, lo) : ring, -1, hi);
}

// A positive-winding outer ring's most east-facing edge maximizes dz.
// Keep the road side of the whole facade clear for the public footway
// and the entry step, including at the tight bend at Ambo Jowo.
export function veteranStreetFootprint(ring, roads) {
  let a, b, span = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    if (q[1] - p[1] > span) {
      a = p; b = q; span = q[1] - p[1];
    }
  }
  if (!span) return { shell: ring };
  const dx = b[0] - a[0], length = Math.hypot(dx, span);
  const normal = [span / length, -dx / length];
  let gap = 12;
  for (let i = 0, n = Math.ceil(length); i <= n; i++) {
    const x = a[0] + dx * i/n, z = a[1] + span * i/n;
    gap = Math.min(gap, roads?.minGroundEdgeClearance(x, z) ?? 12);
  }
  const shift = Math.max(0, 3.15 - gap);
  const x = (a[0] + b[0])/2 - shift * normal[0], z = (a[1] + b[1])/2 - shift * normal[1];
  const shell = shift ? band(ring, normal, -Infinity, x * normal[0] + z * normal[1]) : ring;
  return { shell, gap, shift, x, z, angle: Math.atan2(-span, -dx) };
}

// Both neighbouring decorative street passes run before/independently of
// shop registration. Keep their generic hedge blocks off the western walk,
// never the opposite planted bank or the gardens by the hotel.
export function veteranWalkGuard(roads) {
  const segments = [];
  for(const {n,l,w} of roads) {
    if(n!=='Jalan Veteran I') continue;
    for(let i=1;i<l.length;i++) {
      let [ax,az]=l[i-1], [bx,bz]=l[i];
      if(az<bz) [ax,az,bx,bz]=[bx,bz,ax,az];
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      if(len) segments.push({ax,az,tx:dx/len,tz:dz/len,len,half:w/2});
    }
  }
  return (x,z)=>{
    if(z < -1621 || z > -1418 || x<210 || x>296) return false;
    return segments.some(({ax,az,tx,tz,len,half})=>{
      const along=(x-ax)*tx+(z-az)*tz, west=(x-ax)*tz-(z-az)*tx;
      return along>=-2.4 && along<=len+2.4 && west>half-.25 && west<half+6.1;
    });
  };
}
