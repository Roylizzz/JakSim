// Public edge of the Supreme Court, north side of Medan Merdeka Utara.
// The atlas can add or remove collinear vertices, so project joints onto
// the real road, never a fixed waypoint index. See docs/research/mahkamah-agung.md.
export const MA_HOST = 'w28703035';
export const MA_FRONTAGE = 'w382743656';

// Photos show an open ceremonial square; the annual tent isn't a building.
// Ignore just the unlabeled, estimated gapfill when its real host is loaded.
export function isCourtPlazaFill(r, buildings) {
  return r.id === 'ov_4dff9438b6' && !r.n && !r.t && r.hs === 2 &&
    (!r.heightSource || r.heightSource === 'missing_procedural_estimate') &&
    buildings.some(b => b.id === MA_HOST && b.n === 'Mahkamah Agung');
}

function stationAtX(pl, x) {
  for (let i = 1; i < pl.p.length; i++) {
    const a = pl.p[i - 1][0], b = pl.p[i][0];
    if (b > a && x >= a && x <= b) {
      return pl.c[i - 1] + (pl.c[i] - pl.c[i - 1]) * (x - a) / (b - a);
    }
  }
  return null;
}

export function courtStreetPlan(roads, boundary) {
  const rd = roads?.find(d => d.r.id === MA_FRONTAGE);
  if (!rd || !boundary) return null;
  const { pl, r } = rd;
  const [a, b] = boundary;
  const start = stationAtX(pl, a[0] + 3), end = stationAtX(pl, -71);
  if (start === null || end === null || end <= start) return null;
  const cuts = [];
  for (const id of ['w760195732', 'w674361320']) {
    const side = roads.find(d => d.r.id === id);
    if (!side) continue;
    const [p,q] = [side.pl.p[0], side.pl.p.at(-1)].sort((p,q) => q[1] - p[1]);
    const s = stationAtX(pl, p[0]);
    if (s === null || Math.abs(pl.at(s)[1] - p[1]) > 1.5) continue;
    const skew = Math.abs(q[0] - p[0]) / Math.max(1, p[1] - q[1]);
    const hw = side.r.w / 2 + .38 + skew * (r.w / 2 + 3);
    cuts.push([s - hw, s + hw]);
  }
  // Existing road renderer owns 2.10 m of sidewalk and its outer skirt.
  // Taper the remaining hardscape to the property line up to the next block.
  const section = s => {
    const [x,z,tx,tz] = pl.at(s), w = r.w / 2 + 2.06;
    const xx = x + tz*w, zz = z - tx*w;
    const inner = a[1] + (xx - a[0]) * (b[1] - a[1]) / (b[0] - a[0]) + .31;
    return [[xx,inner], [xx,zz]];
  };
  const panels = [];
  let from = start;
  for (const [lo,hi] of [...cuts, [end,end]]) {
    const to = Math.min(lo, end);
    if (to > from + .5) {
      const [p,q] = section(from), [t,u] = section(to);
      if (q[1] - p[1] > .3 && u[1] - t[1] > .3) panels.push([p,t,u,q]);
    }
    from = Math.max(from,hi);
  }
  return { cuts, panels };
}
