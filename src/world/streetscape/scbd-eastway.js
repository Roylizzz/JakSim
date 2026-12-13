// One eastbound route under two separate surface junctions. OSM marks the
// *open* descent as tunnel too. That is not a second passage. Keep the native
// way IDs so turn/traffic references survive. See docs/scbd-eastway.md.
const IN = 'w1109088785', SHORT = 'w759491855', BORE = 'w28197464';
export const EASTWAY_EXIT = 'w28197468';
const FALLBACK = 'syn_scbd_up_tunnel';
const owners = new Set([IN, SHORT, BORE, EASTWAY_EXIT, FALLBACK]);
const join = (a, b) => a.p.at(-2) === b.p[0] && a.p.at(-1) === b.p[1];
const start = (r, x, z) => r.p[0] === x * 2 && r.p[1] === z * 2;

// Ground slab apertures in ground.js (metres). Split the road mesh precisely
// at the ends of each cut, not the nearest subdivision vertex.
const westOpen = [-2147, 4664.8], westFace = [-2071, 4664.8];
export const EASTWAY_FLOOR = -4.6;
export const eastwaySlipSide = new Map([
  // +normal=(tz,-tx), i.e. north on both west-to-east service pairs.
  ['w22094392', 1], ['w28197433', 2], ['w28197304', 1], ['w458015977', 2],
]);

export function prepareEastway(roads, q) {
  const plan = new Map();
  if (q !== 0.5) return plan;
  const rows = new Map();
  for (const r of roads) if (owners.has(r.id)) rows.set(r.id, r);
  const entry = rows.get(IN), short = rows.get(SHORT), bore = rows.get(BORE), exit = rows.get(EASTWAY_EXIT);
  const valid = r => r?.p?.length >= 4 && r.c === 'secondary' && r.o === 1 && r.ln === 2;
  if (!valid(entry) || !valid(exit) || !start(entry,-2229,4684.5) ||
      entry.p.at(-2) !== -4358 || entry.p.at(-1) !== 9342 || !start(exit,-1845.5,4664) ||
      exit.p[2] !== -3503 || exit.p[3] !== 9331) return plan;
  const approach = [-2167.5,4669];
  if (short || bore) {
    // Never bridge an incomplete/reversed/newer tunnel on top of live data.
    if (!valid(short) || !valid(bore) || !short.tn || !bore.tn ||
        !join(entry,short) || !join(short,bore) || !join(bore,exit) ||
        !start(bore,...approach)) return plan;
    plan.set(SHORT, { role: 'lead' });
  } else if (!rows.has(FALLBACK)) {
    // Legacy extract stripped tunnel-tagged ways. Restore only the absent
    // span, never the first 110m of the ramp a second time.
    roads.push({ id:FALLBACK, c:'secondary', n:'Jl. Underpass SCBD', w:6.8, ln:2,
      o:1, tn:1, ly:-1, y:EASTWAY_FLOOR,
      p:[-4358,9342,-4335,9338,-4300,9333,-4241,9330,-3926,9332,-3691,9328] });
  }
  const points = [approach, [-2152,4665.8], westOpen, westFace,
    [-2068,4664.8], [-1963,4666], [-1845.5,4664]];
  if (!bore) points.unshift([-2179,4671]);
  plan.set(IN, { role: 'entry' });
  plan.set(bore ? BORE : FALLBACK, { role:'west', points });
  plan.set(EASTWAY_EXIT, { role:'east' });
  return plan;
}

function ease(s,a,b) {
  const t = Math.max(0, Math.min(1,(s-a)/(b-a)));
  return t*t*(3-2*t);
}

export function eastwayProfile(role, pl, grade) {
  if (role === 'west') {
    const atX = x => pl.c[pl.p.findIndex(p => Math.abs(p[0]-x)<1e-5)];
    const from = atX(westOpen[0]), to = atX(westFace[0]);
    return { from, to, yfn:s => grade + (EASTWAY_FLOOR-grade)*ease(s,from,to-3) };
  }
  if (role === 'east') {
    return { from:0, to:84, yfn:s => EASTWAY_FLOOR + (grade-EASTWAY_FLOOR)*ease(s,4,84) };
  }
  return { yfn:() => grade };
}

