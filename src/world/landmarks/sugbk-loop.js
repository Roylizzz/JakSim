// Public Ring Road, NOT the competition track or w555817842 (outer cycleway).
// The same two live, filleted OSM ways drive the walk graph and the car filter.
// Dimensions + references: docs/research/sugbk-ring.md.
export const SUGBK_LAP = Object.freeze(['w496569523', 'w1109614893']);
export const SUGBK_ASPHALT_Y = .358;
const restricted = new Set([
  ...SUGBK_LAP, 'w403721034', 'w403721036', 'w802367423', 'w802367424', 'w555901296',
  'w1115170420', 'w1115170421', 'w1115170422', 'w1115170423', 'w1115170424', 'w1115170425'
]);

export const sugbkNoThroughTraffic = id => restricted.has(id);

// Exclude only random scatter from paving; keep native garden plantings,
// the outer cycling circuit, south pavilions and the entire adjacent forest.
export function onSugbkPaving(x, z) {
  const dx = x + 2757.55, dz = z - 3865.07;
  if (Math.abs(dx) > 161 || Math.abs(dz) > 192) return false;
  const u = (.038057 * dx - .999276 * dz) / 158, v = (.999276 * dx + .038057 * dz) / 132;
  const k2 = u*u + v*v;
  return k2 > 1 && k2 < 1.207 ** 2;
}

// Split into short, spatially indexed walk sections. Never snap a missing
// half-lap shut, or let the midpoint of a 500 m way proxy its entire arc.
export function sugbkLapSections(roads) {
  const halves = SUGBK_LAP.map(id => roads.find(rd => rd.r.id === id)?.pl?.p);
  if (halves.some(pts => !pts || pts.length < 3)) return [];
  const runs = [];
  for (const [i, pts] of halves.entries()) {
    const end = pts[pts.length - 1], next = halves[1-i][0];
    if (Math.hypot(end[0]-next[0], end[1]-next[1]) > .05) return [];
    let start = 0, length = 0;
    for (let j = 1; j < pts.length; j++) {
      length += Math.hypot(pts[j][0]-pts[j-1][0], pts[j][1]-pts[j-1][1]);
      if (length < 18 && j !== pts.length - 1) continue;
      if (length < 5 && !start) return []; // degenerate half, no valid seam
      if (length < 5) runs.at(-1).push(...pts.slice(start + 1));
      else runs.push(pts.slice(start, j + 1));
      start = j;
      length = 0;
    }
  }
  return runs;
}

// Laps keep direction, lane and the unused part of a stride over each seam.
// All other walkers (and displaced joggers off the route) use normal routing.
export function crossSugbkSeam(p) {
  if (p.role !== 'gbk_jog' || !p.seg.lapOut) return false;
  const forward = p.s > p.seg.pl.L;
  if (forward) p.s -= p.seg.pl.L;
  p.prevSeg = p.seg;
  p.seg = p.seg.lapOut[forward ? 1 : 0];
  if (!forward) p.s += p.seg.pl.L;
  return true;
}
