import { civicKit } from './civic-kit.js';
import { POLY, GATE_EDGE, insideBy, edgeDist } from './prasasti-plan.js';

// Surface references: Berita Jakarta 105850 & 115421 (covered drains on Tanah
// Abang I), DSDA Jakarta 05 Aug 2026 (Kebon Jahe Kober I). Chainages, covers,
// apron profile and the smaller gang treatments are inferred, not surveyed.
// Satellite: maps.google.com/maps/@-6.17266,106.81968,195m/data=!3m1!1e3
// Keep w556948833 unsigned: Google and the canonical atlas disagree on its name.
// Range in metres along compiled centreline, side, cover width; negative ranges
// measure back from a fork. No new lanes, crossing paint or traffic graph edits.
const strips = [
  ['w28934608', -44, -8, 1, 0.66],    // outer museum bend, stop before gate
  ['w386578298', 26, 66, -1, 0.59],   // north bank, past median footway
  ['w674374080', 10, 30, -1, 0.54],   // wall return above south junction
  ['w674374091', 5, 25, 1, 0.53],     // civic side opposite the gang mouths
  ['w556948833', 8, 151, -1, 0.48],   // narrow shoulder between lane and fence
  ['w496643307', 6, 42, -1, 0.32],
  ['w496643306', 6, 42, 1, 0.32],
];

export function initPrasastiStreets(ctx, kit = civicKit(ctx)) {
  const { roadIntel, ROADS, LMK, LK } = ctx;
  if (!roadIntel || !ROADS) return;
  const ids = new Set(strips.map(row => row[0]));
  const local = new Map();
  for (const rd of ROADS) if (ids.has(rd.r.id) && !rd.r.y) local.set(rd.r.id, rd);
  if (!local.size) return;

  // Stage 1 can precede the global inBld index. Decode only local outlines;
  // a half-diagonal disk also catches wall corners between vertex samples.
  const homes = [];
  for (const b of ctx.REC.b) {
    const raw = b.r?.[0];
    if (!raw?.length) continue;
    const x = raw[0]*ctx.Qd, z = raw[1]*ctx.Qd;
    if (x < -1060 || x > -735 || z < -1340 || z > -1090) continue;
    const ring = ctx.pts2(raw);
    const xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    homes.push({ring, x0:Math.min(...xs)-0.7, x1:Math.max(...xs)+0.7,
      z0:Math.min(...zs)-0.7, z1:Math.max(...zs)+0.7});
  }
  const blocked = ([x,z]) => homes.some(h=>x >= h.x0 && x<=h.x1 && z>=h.z0 && z<=h.z1 &&
    (insideBy(h.ring,x,z,0) || edgeDist(h.ring,x,z)<0.7));

  // Share geometry by finish, not one draw per lid. All emitted surfaces stay
  // behind the city's existing kerb (outer edge offset 0.27 m).
  const groups = new Map();
  function face(mat, ...corners) {
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(...LK.quad(...corners));
  }
  const clear = (x, z) => roadIntel.minGroundEdgeClearance(x, z, {driveOnly:false, maxDist:8});
  for (const [id, start, end, side, width] of strips) {
    const rd = local.get(id);
    if (!rd) continue;
    const { pl, r, y0 } = rd;
    const stop = Math.min(pl.L - 2, end < 0 ? pl.L + end : end);
    const others = {excludeIds:new Set([id]), driveOnly:false, maxDist:4};
    const half = r.w / 2, y = y0 + 0.018;
    for (let s = start < 0 ? pl.L + start : start, i = 0; s + 1.2 <= stop; s += 1.2, i++) {
      if (s < 0) continue;
      const [x,z,tx,tz] = pl.at(s + 0.6);
      const f = LK.frame(x,z,Math.atan2(tz,tx));
      const a = side * (half + 0.33), b = a + side * width;
      const mid = f.P(0,(a+b)/2);
      // Keep a full return before every cross lane, alley and mapped footway.
      if (roadIntel.minGroundEdgeClearance(...mid, others) < 1.45) continue;
      if (blocked(mid)) continue;
      const pts = [[-0.58,a],[0.58,a],[0.58,b],[-0.58,b]];
      if (pts.some(([u,v]) => {
        const p = f.P(u,v);
        return clear(...p) < 0.28 || insideBy(POLY,...p,0) || edgeDist(POLY,...p) < 0.25;
      })) continue;
      const top = pts.map(([u,v]) => f.P3(u,v,y));
      const grate = i % 10 === 3;
      face(grate ? kit.iron : i%4 === 0 ? kit.tones[0] : kit.deck, ...top);
      for (let k = 0; k < 4; k++) {
        const j = (k+1)%4;
        face(kit.pave,top[k],top[j],f.P3(...pts[j],0.16),f.P3(...pts[k],0.16));
      }
      if (grate) for (let k = -4; k <= 4; k++) {
        const u = k * 0.125, l = a + side*0.035, h = b - side*0.035;
        face(kit.deck, ...[[u-0.026,l],[u+0.026,l],[u+0.026,h],[u-0.026,h]].map(([du,dv])=>f.P3(du,dv,y+0.014)));
      }
    }
  }

  // Fan the museum threshold up to the curved street lip, never into traffic.
  // Sample every 32 cm rather than bridging across the inside of a curved lane.
  const rd = local.get('w28934608');
  if (rd) {
    const [a,b] = POLY.slice(GATE_EDGE,GATE_EDGE+2);
    const gate = LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
    const rows = [];
    for (let i = -6; i <= 6; i++) {
      const u = i * 0.32;
      let lo = 2.02, hi = 6.5;
      if (clear(...gate.P(u,-lo)) < 0.37 || clear(...gate.P(u,-hi)) > 0.37) break;
      for (let j=0;j<10;j++) {
        const v = (lo+hi)/2;
        if (clear(...gate.P(u,-v)) > 0.37) lo = v;
        else hi = v;
      }
      rows.push([gate.P3(u,-2.02,0.264),gate.P3(u,-lo,rd.y0+0.013)]);
    }
    if (rows.length === 13) for (let i=1;i<rows.length;i++) {
      const [a,b] = rows[i-1], [c,d] = rows[i];
      face(i === 1 || i === 12 ? kit.brick : kit.tones[2], a,c,d,b);
      const down = ([x,,z]) => [x,0.19,z];
      face(kit.pave,b,d,down(d),down(b));
      if (i === 1) face(kit.pave,a,b,down(b),down(a));
      if (i === 12) face(kit.pave,c,d,down(d),down(c));
    }
  }
  for (const [mat, pts] of groups) LMK.put(mat,LK.tris(pts),-1);
}
