import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';

// -6.16920,106.81878: Suryopranoto at the Harmoni Plaza loop. Use the
// actual filleted primary edges and drive mouths, not the visual busway spine.
// Public references: Jakarta Pusat's 2024 sidewalk revitalisation report
// (Revitalisasi Trotoar di Jalan Rawasari Selatan Capai 60 Persen, last
// paragraph) includes this road. https://halte.id/halte/sbr-duta-merlin/
// confirms non-BRT. Apr 2025 Street View shows tan/gray checks and yellow guide:
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.16950,106.81860&heading=357
// Exact dimensions, inlet slots, chainages and adjacent paving are inferred.
// Global systems retain all traffic, busway fences, kerbs, shelters and stops.
const RUNS = new Map([
  ['w497546914', [-1126,-900]], // Sekolah, Plaza service entries, Binatu II
  ['w497546913', [-875,-799]],  // Istana Harmoni toward Sbr. Duta Merlin
  ['w497546915', [-1040,-920]], // opposite carriageway, Tanah Abang approaches
  ['w754582367', [-918,-888]],
]);

export function initHarmoniPlazaStreets(ctx, kit = civicKit(ctx)) {
  const {LK, LMK, ROADS, roadIntel, Qd, REC, pts2} = ctx;
  if (!roadIntel || !ROADS) return;
  const roads = ROADS.filter(({r}) => RUNS.has(r.id) && !r.y && r.c==='primary');
  if (!roads.length) return;
  // Keep the two roadside stops physically clear. The median Petojo platform
  // w1239781909 lies further west and already has its own architectural kit.
  const stops = (ctx.DX?.stop?.d || []).filter(s => /^(Halte Sekolah|Sbr\. Duta Merlin)$/i.test(s[2]))
    .map(([x,z]) => [x*Qd,z*Qd]);
  const walls = [];
  for (const b of REC.b) {
    const raw = b.r?.[0];
    if (!raw?.length) continue;
    const x = raw[0]*Qd, z = raw[1]*Qd;
    if (x < -1190 || x > -710 || z < -1810 || z > -1440) continue;
    const ring = pts2(raw);
    const xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    walls.push({ring, left:Math.min(...xs)-2, right:Math.max(...xs)+2,
      top:Math.min(...zs)-2, bottom:Math.max(...zs)+2});
  }
  const busy = ([x,z]) => walls.some(w => x>=w.left && x<=w.right && z>=w.top && z<=w.bottom &&
      (pointInRing(x,z,w.ring) || distToRingBoundary(x,z,w.ring)<1.45));
  const finish = (color,key) => ctx.archSolidPBR(
    new THREE.MeshStandardMaterial({color,roughness:0.88}),key,{scale:0.3,wetK:0.18});
  const guide = finish(0xd9ad44,'harmoniTactile');
  const sand = finish(0xb89f80,'harmoniTan');
  const byFinish = new Map();
  const panel = (mat, ...quad) => {
    if (!byFinish.has(mat)) byFinish.set(mat,[]);
    byFinish.get(mat).push(...LK.quad(...quad));
  };
  const clearance = {driveOnly:false, maxDist:5};
  for (const {pl,r} of roads) {
    const [xmin,xmax] = RUNS.get(r.id);
    const others = {...clearance,excludeIds:new Set([r.id])};
    // Both ways run with the public frontage on the left (-normal in XZ).
    // Use a central difference to share joints around the bend.
    function at(s) {
      const [x,z] = pl.at(s), a = pl.at(s-0.7), b = pl.at(s+0.7);
      const f = LK.frame(x,z,Math.atan2(b[1]-a[1], b[0]-a[0]));
      const edge = (v,y) => f.P3(0,-r.w/2-v,y);
      const gap = roadIntel.minGroundEdgeClearance(...f.P(0,-r.w/2-1.06),others);
      const h = 0.287 + 0.071 * Math.max(0, Math.min(1,(gap-0.65)/2.3));
      return (v,dy=0) => edge(v,h+dy);
    }
    for (let s=1.5,i=0; s<pl.L-1.5; s+=1.56,i++) {
      const [x,z,tx,tz]=pl.at(s);
      if (x<xmin || x>xmax) continue;
      const f=LK.frame(x,z,Math.atan2(tz,tx));
      const mid=f.P(0,-r.w/2-1.08);
      const stopDist=Math.min(...stops.map(([sx,sz])=>Math.hypot(mid[0]-sx,mid[1]-sz)));
      if (stopDist<6.5 || busy(mid)) continue;
      const gap=roadIntel.minGroundEdgeClearance(...mid,others);
      if (gap<1.65) continue;
      const a=at(s-0.765), b=at(s+0.765);
      const sides=[a(0.36),a(1.88),b(0.36),b(1.88)];
      if(sides.some(([px,,pz])=>roadIntel.minGroundEdgeClearance(px,pz,clearance)<0.3)) continue;
      const strip=(m,v,w,h=0)=>panel(m,a(v,h),b(v,h),b(w,h),a(w,h));
      // Flush slotted covers alongside the kerb. Leave the outer public
      // drainage slab (y=.255) in place below the new walking surface.
      const grate = i%9===4 && gap>3;
      strip(grate ? kit.iron : kit.deck,0.36,0.73);
      // Two half-pitches share the same interpolated joint on the bend.
      const m = at(s);
      for (const [left,right,first,second] of [[a,m,sand,kit.tones[0]],[m,b,kit.tones[0],sand]]) {
        panel(first,left(0.73),right(0.73),right(1.31),left(1.31));
        panel(second,left(1.31),right(1.31),right(1.88),left(1.88));
      }
      const warn = gap<3.8 || stopDist<8.5;
      strip(guide,warn?1.04:1.19,warn?1.58:1.43,0.014);
      if (grate) for (let k=-3;k<=3;k++) {
        const l=at(s+0.186*k-0.034), h=at(s+0.186*k+0.034);
        panel(kit.deck,l(0.4,0.016),h(0.4,0.016),h(0.69,0.016),l(0.69,0.016));
      }
      const base=([x,,z])=>[x,0.19,z];
      for(const [p,q] of [[0,1],[1,3],[3,2],[2,0]]) {
        panel(kit.deck,sides[p],sides[q],base(sides[q]),base(sides[p]));
      }
    }
  }
  for (const [mat,verts] of byFinish) LMK.put(mat,LK.tris(verts),-1);
}
