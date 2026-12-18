// w120691360: the short face, not one of the long elevations, faces Thamrin.
// Ground / bay rhythm: commons.wikimedia.org/wiki/File:Wisma_Nusantara_(2025).jpg
// Return: wismanusantara.com/wp-content/gallery/homepage-banner/banner-1.jpg
// Setback: setiapgedung.id/2022/03/wisma-nusantara-pullman-jakarta-thamrin.html
// JLL (2026) and atlas for floor count / envelope. Interior, roof service screen,
// canopy projection & planting offsets are interpretations, not surveyed data.
import { computeWallAlignedOBB, pointInRing, safeRoofBox } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { kit, planter } from './thamrin-hotel-passes.js';
import { put3DStandingSign } from './text-3d.js';

const DECK = 11.55;
const LOBBY = -440.5, NORTH = 1126, SOUTH = 1153, ENTRY = (NORTH + SOUTH) / 2;
const TOP = 117.5;

export function buildWismaNusantara(ctx, { fid, ring }, m) {
  const k = kit(ctx, fid);
  const o = computeWallAlignedOBB(ring);
  const f = k.frame(...o.P(o.u0, (o.v0 + o.v1) / 2), o.a);
  const box = (mat, ...args) => k.box(mat, f, ...args);
  const put = (mat, geo) => ctx.LMK.put(mat, geo, fid);
  const end = o.len - .55;
  const half = 7.6, wing = 13, west = 19.6, nose = 17.8;
  const pitch = (TOP - 1.6 - DECK) / 28;
  const ledge = DECK + pitch * 20; // two public floors, shoulders through 22, narrower 23–30
  const crown = TOP - 1.6;

  // Keep the plan's stepped rear returns. The walk under the entrance canopy
  // occupies the westernmost five metres, rather than another solid floor.
  const podium = ring.map(([x,z]) => [Math.max(x, LOBBY), z]);
  const glazing = ctx.LK.safeInset(podium, .55);
  put(m.stone, ctx.LK.ext([podium], 0, .18));
  put(m.glass, ctx.LK.ext([glazing], .18, 10.6));
  put(m.metal, ctx.LK.ext([ctx.LK.safeInset(podium, .38)], 5.08, 5.4));
  put(m.white, ctx.LK.ext([podium], 10.6, DECK));
  for (const e of ctx.LK.edges(podium, 4)) {
    const n = Math.ceil(e.l / 4.6);
    const off = pointInRing(...e.fr.P(e.l/2,.29), podium) ? .29 : -.29;
    for (let i = 0; i < n; i++) k.box(m.white, e.fr, (i+.5)*e.l/n, off, .18, .28, 10.42, .48);
  }

  // A single continuous shaft. The outer two bars terminate at different
  // depths in the OSM plan. No full-width slab behind the recesses.
  box(m.glass, (west+end)/2, 0, DECK, end-west-.4, crown-DECK, half*2-.4);
  box(m.white, end-.11, 0, DECK, .22, crown-DECK, half*2);
  for (let i = 0; i < 28; i++) {
    box(m.white, west+.15, 0, DECK+(i+.47)*pitch, .3, .53*pitch, half*2);
  }
  for (let i = 0; i <= 13; i++) {
    box(m.metal, west+.06, (i/13-.5)*(2*half-.12), DECK, .36, crown-DECK, .10);
  }

  function windows(side, v, from, to, lo, hi) {
    for (let i = lo; i < hi; i++) {
      box(m.white, (from+to)/2, side*(v-.15), DECK+(i+.47)*pitch, to-from, pitch*.53, .30);
    }
    const n = Math.round((to-from)/1.59);
    for (let i = 0; i <= n; i++) {
      box(m.metal, from+.07+(to-from-.14)*i/n, side*(v-.06), DECK+lo*pitch,
        i%3 ? .085 : .15, (hi-lo)*pitch, .38);
    }
  }

  function terrace(x0, x1, z0, z1, y) {
    const rect = [f.P(x0,z0), f.P(x1,z0), f.P(x1,z1), f.P(x0,z1)];
    box(m.roof, (x0+x1)/2, (z0+z1)/2, y, x1-x0, .14, z1-z0);
    put(m.white, ctx.LK.hollowParapet(rect, y+.14, y+.84, 0, .28));
    return rect;
  }

  for (const side of [-1,1]) {
    const tail = side < 0 ? 47.35 : 48.65;
    const v = side*(half+wing)/2;
    box(m.glass, (nose+tail)/2, side*(wing+half-.4)/2, DECK, tail-nose-.28, ledge-DECK, wing-half);
    // The solid cheeks flank only the street-facing inset, leaving the
    // longer north and south elevations glazed, including the aft section.
    box(m.white, nose+.78, v, DECK, 1.56, ledge-DECK, wing-half);
    box(m.white, tail-.18, v, DECK, .36, ledge-DECK, wing-half);
    for (let j = 1; j < 5; j++) {
      box(m.metal, nose, side*(half+j*(wing-half)/5), DECK, .075, ledge-DECK, .065);
    }
    for (let j = 1; j < 20; j++) {
      box(m.metal, nose-.015, v, DECK+j*pitch, .035, .055, wing-half);
    }
    windows(side, wing, nose+1.56, tail-.36, 0, 20);
    windows(side, half, tail, end-.22, 0, 20);
    windows(side, half, west+.30, end-.22, 20, 28);
    terrace(nose, tail, side<0 ? -wing : half, side<0 ? -half : wing, ledge);
  }
  const cap = terrace(west, end, -half, half, crown);
  const vent = safeRoofBox(cap, { maxW:17, maxD:5.8 });
  if (vent) {
    const rf = k.frame(vent.cx, vent.cz, vent.ang);
    k.box(m.metal, rf, 0, 0, crown+.14, vent.pw, 1.38, vent.pd);
    for (const u of [-.28,0,.28]) {
      k.box(m.dark, rf, vent.pw*u, 0, TOP-.16, vent.pw*.21, .11, vent.pd*.70);
      for (let i = -2; i <= 2; i++) k.box(m.metal, rf, vent.pw*(u+.034*i), 0, TOP-.05, .15, .05, vent.pd*.70);
    }
  }

  arrival(ctx, k, fid, m);
  if (ctx.FT?.[fid]) Object.assign(ctx.FT[fid], {
    top: TOP, hTxt: '±117,5 m · 30 plantas',
    hSrc: 'Wisma Nusantara, Thamrin 59. Tinggi mengikuti atlas; lantai 23–30 hanya di bagian tengah. Dimensi kanopi, penghubung ke hotel dan detail atap diperkirakan dari foto.',
  });
}

function arrival(ctx, k, fid, m) {
  const f = k.frame(0, 0, 0);
  const box = (mat, ...args) => k.box(mat, f, ...args);
  // Meet Pullman's south lobby on its upper level. Keep w203858767 clear
  // below the glazed span. Both ends carry columns; no piers in the lane.
  const joint = 1111.5, span = NORTH-joint, mid = (NORTH+joint)/2;
  box(m.white, -437, mid, 5.08, 7, .32, span);
  box(m.glass, -437, mid, 5.4, 5.9, 5.2, span);
  box(m.white, -437, mid, 10.6, 7, .95, span);
  for (const side of [-1,1]) {
    for (let i = 0; i < 7; i++) {
      box(m.metal, -437+side*2.97, joint+(i+.5)*span/7, 5.4, .16, 5.2, .12);
    }
    for (const z of [joint+1.2, NORTH-1.2]) k.cyl(m.white, f, -437+side*2.78, z, 0, 5.08, .21);
  }

  // Approach from the mapped north/south drive. Keep its inside edge clear
  // for the turn from the hotel cross-lane; separate paving from the beds.
  registerParcelExclusion(ctx,-447.9,ENTRY,7.4,13.5,0,'wisma-arrival');
  box(m.pave, -447.9, ENTRY, 0, 14.8, .13, SOUTH-NORTH);
  box(m.stone, -443.25, ENTRY, .13, 5.5, .05, 16);
  box(m.metal, -443, ENTRY, 5.01, 6.4, .1, 15.9);
  box(m.white, -443, ENTRY, 5.11, 6.5, .4, 16);
  box(m.roof, -443, ENTRY, 5.51, 5.3, .06, 14.8);
  for (const s of [-1,1]) {
    k.cyl(m.white, f, -445.15, ENTRY+6.55*s, .18, 4.83, .22);
    box(m.light, -443.12, ENTRY+s*4.2, 4.93, 4.9, .08, .16);
    box(m.dark, -440.08, ENTRY+s*1.48, .18, .22, 3.28, 2.9);
    box(m.metal, -440.24, ENTRY+s*1.48, .18, .13, 3.28, .12);
    planter(ctx,k,m.stone,null,f,-446.2,ENTRY+s*11.6,.13,9.3,1.83,.33);
    for (const v of [-2,0,2]) k.cyl(m.metal, f, -446.9, ENTRY+s*5.65+v, .13, .84, .088);
  }
  put3DStandingSign(ctx.LMK,m.letters,m.dark,'WISMA NUSANTARA',-446,5.51,ENTRY,-1,0,.87,.16,fid,{track:.11,railH:.17});

  // West sidewalk planted island with a cut-through north of the flag group.
  for (const [z,d] of [[1128.8,6.4],[1145.6,20.2]]) {
    planter(ctx,k,m.stone,null,f,-468.5,z,.03,1.18,d,.54);
    planter(ctx,k,m.stone,null,f,-463.2,z,.03,1.1,d,.38);
  }
  box(m.stone, -465.7, 1133.75, 0, 8.45, .14, 3.32);
  for (const [i,z] of [1126.8,1136.6,1145.9,1154.1].entries()) {
    (ctx.state.EXTRA_TREES ||= []).push([-465.4+(i%2)*.8, z, 3, .91+.055*(i%3), 1.45, 2]);
  }
  box(m.stone,-466.7,ENTRY,.02,.83,.41,5.45);
  for (const v of [-2.16,0,2.16]) k.cyl(m.metal,f,-466.7,ENTRY+v,.43,v ? 9.5 : 10.3,.066);
  for (const [i,mat] of [m.white,m.red].entries()) {
    box(mat,-466.7,ENTRY-.93,9.07+i*.77,.075,.77,1.86);
    k.box(mat,k.frame(-466.7,ENTRY-1.86,.30),0,-.36,9.07+i*.77,.075,.77,.73);
  }
  // A directory pylon in the hedge. Tenant panels rotate; no assumed brand.
  box(m.stone,-466.64,1129.95,.02,1.03,6.3,1.75);
  for (let i=0;i<5;i++) box(m.metal,-467.2,1129.95,.55+i*1.12,.12,1.04,1.68);
}
