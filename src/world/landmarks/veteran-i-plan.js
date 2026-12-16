// Shared by the early OCC pass and the later landmark pass. No scene
// dependencies: a clipped sidewalk must also stay walkable for street props.
// South to north, looking *from* Jl Veteran I. Weight is frontage, not a
// surveyed lot boundary. Public pins, photos and limits: docs/research/veteran-i.md.
export const VETERAN_SHOPS = {
  w492891278: [
    ['ambo', 1, 'white', 8.0],
  ],
  w493611559: [
    ['pondok', 10, 'cream', 7.5],
    [null, 8, 'grey', 7.5],
    [null, 8, 'white', 7.5],
    [null, 9, 'cream', 7.5],
    [null, 7, 'grey', 7.5],
    [null, 8, 'white', 7.5],
    ['factory', 11.5, 'white', 7.5],
  ],
  w493611541: [
    ['babah', 15, 'white', 7.8],
    [null, 4.2, 'white', 7.8],
    ['ragusa', 9.4, 'salmon', 7.8],
    ['kelinci', 7.4, 'ochre', 7.8],
    [null, 8.1, 'ochre', 7.8],
    [null, 8.8, 'ochre', 7.8],
  ],
  w493611549: [['kopi', 1, 'white', 7.6]],
  w493611550: [
    [null, 10, 'cream', 7.4],
    [null, 10, 'white', 7.4],
    [null, 11, 'grey', 7.4],
    [null, 12, 'white', 7.4],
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

// The shop leases are NOT roof boundaries. A long terracotta street pitch,
// transverse light service roofs and a turned north return are readable in
// the aerial even when adjacent shop fascias are different colours.
export function veteranRoofPlan(id, shell, face) {
  const proj = (p,n) => p[0]*n[0]+p[1]*n[1];
  const V = proj([face.cx,face.cz],face.v);
  const runs = [];
  function roof(poly, normal, rise, finish, role) {
    const coords = poly.map(p=>proj(p,normal));
    const lo = Math.min(...coords), hi = Math.max(...coords);
    if (poly.length<3 || hi-lo<.2) return;
    const ridge = (lo+hi)/2;
    runs.push({poly,normal,lo,hi,ridge,rise,finish,role});
  }
  const deep = id==='w493611541' || id==='w493611559';
  if (!deep) {
    roof(shell,id==='w493611549'?face.u:face.v,id==='w492891278'?1.92:1.68,'tile','street');
    return runs;
  }
  const ragusa = id==='w493611541', seam = V-(ragusa ? 10.9 : 8.75);
  roof(band(shell,face.v,seam,V+.01),face.v,ragusa?1.92:1.66,'tile','street');
  const back = band(shell,face.v,-Infinity,seam);
  const coords = back.map(p=>proj(p,face.u));
  const start = Math.min(...coords), length=Math.max(...coords)-start;
  // Cross ridges behind the street roof, not cloned roof plant on every unit.
  const cuts = ragusa ? [0,.13,.32,.47,.65,.81,1] : [0,.155,.32,.51,.72,.86,1];
  for(let i=1;i<cuts.length;i++) {
    const turn = ragusa && (i===1 || i===cuts.length-1);
    roof(band(back,face.u,i===1 ? -Infinity : start+length*cuts[i-1], i===cuts.length-1 ? start+length+.01 : start+length*cuts[i]),
      face.u,turn?1.39:.84,turn?'tile':i%2?'zinc':'silver',turn?'return':'shed');
  }
  return runs;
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
// and optionally protect the authored canal walk from the same scatter.
export function veteranWalkGuard(roads, includeCanal=false) {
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
    if(z < -1641 || z > -1418 || x<210 || x>310) return false;
    return segments.some(({ax,az,tx,tz,len,half})=>{
      const along=(x-ax)*tx+(z-az)*tz, west=(x-ax)*tz-(z-az)*tx;
      if (along < -2.4 || along > len+2.4) return false;
      if(includeCanal && z>=-1641 && z<=-1437 && -west>half-.32 && -west<half+9) return true;
      return z>=-1621 && west>half-.25 && west<half+6.1;
    });
  };
}
