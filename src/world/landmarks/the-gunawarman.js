/* The Gunawarman boutique hotel, Jl. Gunawarman No. 3, Selong, Kebayoran Baru.
   Evidence (2026-12-11):
     VERIFIED  Google Maps place pin -6.2316194, 106.8078386 -> XZ (-2178.3, 5307.5), east side of the street.
     VERIFIED  Google Maps owner photo (Aug 2016): 4 storeys, rusticated grey stone ground floor with round
               arches raised on a stepped plinth, red-brown brick upper floors with stone corner quoins and
               pilasters, stone stringcourses, black steel-and-glass hung entrance canopy carrying the name,
               warm pilaster uplights, large street trees on the sidewalk.
     VERIFIED  Tatler Indonesia (2018-05-16): 35 rooms, Sofia restaurant, Kitte patisserie, &Sons barber,
               Csaba private club in the basement, indoor gym.
     VERIFIED  Satellite z19: street bar ~37 x 15 m plus a lower rear block reaching x -2155; the five OSM
               footprints on this lot (w124080177/180/185/289/294) predate the hotel and are replaced here.
     INFERRED  Rear block storeys, courtyard paving, rooftop plant layout, street tree species (mahoni).
     UNKNOWN   Basement club entrance, side and rear elevations beyond the satellite outline. */
import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { put3DText } from './text-3d.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';

export const GUNAWARMAN_HOTEL = Object.freeze({
  cx: -2187.6, cz: 5306.6, ang: Math.atan2(77, 3),
  main: Object.freeze({ u0: -18.5, u1: 18.5, v0: -7.5, v1: 7.5 }),
  wing: Object.freeze({ u0: -16.5, u1: 16.5, v0: -30.0, v1: -7.5, armW: 8.0, backD: 7.0 }),
  yGF: 1.05, yUp: 5.8, floorH: 3.6, nUp: 3, wingFloors: 3,
  entryU: -9.0, canopyW: 7.6, canopyProj: 4.2,
  noTreeRect: Object.freeze([-2201.5, -2154.0, 5284.5, 5328.5]),
});

export function buildTheGunawarman(ctx, LMK, LK, M, fid) {
  const { frame, box, cyl, ext, hollowParapet, safeInset } = LK;
  const S = GUNAWARMAN_HOTEL, m = S.main, w = S.wing;
  const fr = frame(S.cx, S.cz, S.ang);
  const rectRing = (u0, u1, v0, v1) => [fr.P(u0, v0), fr.P(u1, v0), fr.P(u1, v1), fr.P(u0, v1)];
  const yTop = S.yUp + S.floorH * S.nUp;
  const CORE_INSET = 0.52, WALL_D = 0.55;

  const faceOf = (cu, cv, nu, nv, L) => {
    const nx = fr.u[0] * nu + fr.v[0] * nv, nz = fr.u[1] * nu + fr.v[1] * nv;
    const C = fr.P(cu, cv);
    return { L, nx, nz, F: frame(C[0], C[1], Math.atan2(-nx, nz)) };
  };
  const faceBasis = (F) => new THREE.Matrix4().makeBasis(
    new THREE.Vector3(F.u[0], 0, F.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(F.v[0], 0, F.v[1]));

  /* Round-arched rusticated bay: one extruded slab with the arch notched out, so reveals and soffit are real geometry. */
  const archPanel = (face, du, y0, bw, h, aw, spring, mat) => {
    const r = aw * 0.5, sh = new THREE.Shape();
    sh.moveTo(-bw * 0.5, 0); sh.lineTo(-r, 0); sh.lineTo(-r, spring);
    const N = 8;
    for (let i = 1; i < N; i++) { const th = Math.PI - Math.PI * i / N; sh.lineTo(r * Math.cos(th), spring + r * Math.sin(th)); }
    sh.lineTo(r, spring); sh.lineTo(r, 0); sh.lineTo(bw * 0.5, 0); sh.lineTo(bw * 0.5, h); sh.lineTo(-bw * 0.5, h); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: WALL_D, bevelEnabled: false, curveSegments: 1 });
    const [ox, oz] = face.F.P(du, -WALL_D);
    g.applyMatrix4(faceBasis(face.F).setPosition(ox, y0, oz));
    LMK.put(mat, g, fid);
    LMK.put(M.stone, box(face.F, du, 0.03, y0 + spring + r - 0.12, 0.46, 0.62, 0.12), fid);
    const pierW = (bw - aw) * 0.5;
    for (const sd of [-1, 1]) {
      for (let t = 0.55; t < spring - 0.1; t += 0.55) {
        LMK.put(M.stone, box(face.F, du + sd * (r + pierW * 0.5), 0.02, y0 + t, pierW - 0.04, 0.07, 0.06), fid);
      }
    }
  };

  /* ---------------- Street block (4 storeys, all four elevations) ---------------- */
  const Rm = rectRing(m.u0, m.u1, m.v0, m.v1);
  LMK.put(M.stoneDark, box(fr, 0, 0, PLINTH_EMBED_Y, m.u1 - m.u0 + 0.3, S.yGF - PLINTH_EMBED_Y, m.v1 - m.v0 + 0.3), fid);
  LMK.put(M.glass, box(fr, 0, 0, S.yGF, m.u1 - m.u0 - 2 * CORE_INSET, yTop - S.yGF, m.v1 - m.v0 - 2 * CORE_INSET), fid);

  const mainFaces = [
    { f: faceOf(0, m.v1, 0, 1, m.u1 - m.u0), street: true },
    { f: faceOf(m.u0, 0, -1, 0, m.v1 - m.v0) },
    { f: faceOf(m.u1, 0, 1, 0, m.v1 - m.v0) },
    { f: faceOf(0, m.v0, 0, -1, m.u1 - m.u0), rear: true },
  ];
  const CW = 2.4, PW = 1.2, SILL = 0.85, HEAD = 3.05;
  const entryBays = [];
  for (const { f, street, rear } of mainFaces) {
    const L = f.L, Li = L - 2 * CW, nB = Math.max(2, Math.round(Li / 3.6)), bw = Li / nB;
    for (const sd of [-1, 1]) {
      const cu = sd * (L * 0.5 - CW * 0.5);
      LMK.put(M.stone, box(f.F, cu, -WALL_D * 0.5 + 0.04, S.yGF, CW, yTop - S.yGF, WALL_D + 0.08), fid);
      for (let y = S.yUp, k = 0; y < yTop - 0.3; y += 0.6, k++) {
        const q = k % 2 ? 0.95 : 1.5;
        LMK.put(M.stone, box(f.F, sd * (L * 0.5 - q * 0.5), 0.14, y + 0.04, q, 0.52, 0.12), fid);
      }
    }
    /* Rear elevation is buried in the rear block except where it faces the light court. */
    const bayOpen = (du) => !rear || Math.abs(du) < (w.u1 - w.u0) * 0.5 - w.armW - 0.6;
    for (let k = 0; k < nB; k++) {
      const du = -Li * 0.5 + (k + 0.5) * bw;
      if (rear && !bayOpen(du)) continue;
      if (!rear) archPanel(f, du, S.yGF, bw, S.yUp - S.yGF, 2.3, 2.75, M.stone);
      if (street && Math.abs(du - S.entryU) < bw) entryBays.push(du);
    }
    if (!rear) {
      for (let k = 1; k < nB; k++) {
        const du = -Li * 0.5 + k * bw, pil = k % 2 === 0;
        LMK.put(pil ? M.stone : M.brick, box(f.F, du, pil ? -WALL_D * 0.5 + 0.05 : -WALL_D * 0.5, S.yUp, PW * (pil ? 0.95 : 1), yTop - S.yUp, WALL_D + (pil ? 0.1 : 0)), fid);
        if (pil) LMK.put(M.lamp, box(f.F, du, 0.16, S.yUp + 0.36, 0.34, 0.1, 0.12), fid);
      }
    }
    const spandrel = (y0, y1) => LMK.put(M.brick, box(f.F, 0, -WALL_D * 0.5 - 0.03, y0, Li + 0.02, y1 - y0, WALL_D - 0.06), fid);
    if (rear) {
      LMK.put(M.cream, box(f.F, 0, -WALL_D * 0.5, S.yGF, Li, S.yUp - S.yGF, WALL_D), fid);
    }
    spandrel(S.yUp, S.yUp + SILL);
    for (let fl = 0; fl < S.nUp; fl++) {
      const yF = S.yUp + fl * S.floorH;
      spandrel(yF + HEAD, fl === S.nUp - 1 ? yTop : yF + S.floorH + SILL);
      for (let k = 0; k < nB; k++) {
        const du = -Li * 0.5 + (k + 0.5) * bw, ww = bw - PW;
        if (rear && !bayOpen(du)) continue;
        LMK.put(M.stone, box(f.F, du, -0.04, yF + SILL - 0.12, ww + 0.3, 0.12, 0.2), fid);
        LMK.put(M.stone, box(f.F, du, -0.01, yF + HEAD, ww + 0.36, 0.22, 0.22), fid);
        LMK.put(M.steel, box(f.F, du, -CORE_INSET + 0.05, yF + SILL, 0.07, HEAD - SILL, 0.05), fid);
        LMK.put(M.steel, box(f.F, du, -CORE_INSET + 0.05, yF + 2.35, ww - 0.1, 0.06, 0.05), fid);
      }
    }
    if (rear) {
      for (let k = 0; k <= nB; k++) {
        const du = -Li * 0.5 + k * bw;
        if (!bayOpen(du - bw * 0.5) && !bayOpen(du + bw * 0.5)) continue;
        LMK.put(M.brick, box(f.F, du, -WALL_D * 0.5, S.yUp, PW, yTop - S.yUp, WALL_D), fid);
      }
    }
  }

  LMK.put(M.stone, hollowParapet(Rm, S.yUp - 0.12, S.yUp + 0.32, 0.30, 0.95), fid);
  for (let fl = 1; fl < S.nUp; fl++) LMK.put(M.stone, hollowParapet(Rm, S.yUp + fl * S.floorH, S.yUp + fl * S.floorH + 0.18, 0.12, 0.75), fid);
  LMK.put(M.stone, hollowParapet(Rm, yTop, yTop + 0.7, 0.08, 0.85), fid);
  LMK.put(M.stone, hollowParapet(Rm, yTop + 0.7, yTop + 1.0, 0.52, 1.3), fid);
  LMK.put(M.stone, hollowParapet(Rm, yTop + 1.0, yTop + 1.9, 0.0, 0.32), fid);
  LMK.put(M.stone, hollowParapet(Rm, yTop + 1.9, yTop + 2.02, 0.06, 0.44), fid);
  LMK.put(M.roof, ext([safeInset(Rm, 0.3)], yTop + 0.62, yTop + 0.92), fid);

  /* Utility roof: lift/stair overrun and screened condensers kept to the rear half, away from the street cornice. */
  const yR = yTop + 0.92;
  LMK.put(M.cream, box(fr, 9.5, -3.6, yR, 4.6, 2.9, 4.2), fid);
  LMK.put(M.stone, box(fr, 9.5, -3.6, yR + 2.9, 5.0, 0.22, 4.6), fid);
  LMK.put(M.steel, box(fr, 9.5, -1.46, yR, 1.0, 2.15, 0.08), fid);
  for (let i = 0; i < 4; i++) {
    LMK.put(M.metal, box(fr, -9.0 + i * 2.1, -4.4, yR, 1.6, 1.15, 1.1), fid);
    LMK.put(M.steel, cyl(...fr.P(-9.0 + i * 2.1, -4.4), yR + 1.15, 0.05, 0.42, 0.42, 10), fid);
  }
  for (let du = -11.0; du <= -2.2; du += 0.42) LMK.put(M.steel, box(fr, du, -2.9, yR, 0.08, 1.6, 0.05), fid);
  LMK.put(M.steel, box(fr, -6.6, -2.9, yR + 1.6, 8.9, 0.06, 0.08), fid);

  /* ---------------- Entrance: steps, landing, hung steel-and-glass canopy with name ---------------- */
  const street = mainFaces[0].f, sF = street.F, eu = S.entryU, cwid = S.canopyW, proj = S.canopyProj;
  LMK.put(M.stone, box(sF, eu, 0.875, PLINTH_EMBED_Y, cwid + 1.2, S.yGF - PLINTH_EMBED_Y, 1.45), fid);
  // Four equal rises from the verge. The previous steps descended to
  // y=.175, beneath the surface of the Gunawarman drop-off.
  const grade = .56, planting = [];
  for (let i = 1; i <= 4; i++) {
    const top = S.yGF - i * (S.yGF-grade)/4;
    LMK.put(M.stone, box(sF, eu, 1.6 + (i - .5) * .4, PLINTH_EMBED_Y, cwid + 1.2, top - PLINTH_EMBED_Y, .4), fid);
  }
  for (const sd of [-1, 1]) {
    const hu = eu + sd * (cwid * 0.5 + 0.45);
    const a = sF.P3(hu, 0.3, S.yGF + 0.9), b = sF.P3(hu, 3.2, grade + .9);
    LMK.put(M.steel, tubeBetween(a, b, 0.03, 6), fid);
    for (const t of [0, 0.5, 1]) {
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      LMK.put(M.steel, tubeBetween(p, [p[0], p[1] - 0.9, p[2]], 0.025, 6), fid);
    }
  }
  for (const du of entryBays) LMK.put(M.wood, box(sF, du, -0.46, S.yGF, 2.1, 2.7, 0.08), fid);
  const yC = S.yUp - 0.75;
  LMK.put(M.steel, box(sF, eu, 0.08, yC - 0.1, cwid + 0.4, 0.42, 0.16), fid);
  LMK.put(M.steel, box(sF, eu, proj - 0.09, yC - 0.06, cwid, 0.36, 0.18), fid);
  for (const sd of [-1, 1]) LMK.put(M.steel, box(sF, eu + sd * (cwid * 0.5 - 0.07), proj * 0.5, yC - 0.06, 0.14, 0.3, proj), fid);
  for (let k = 1; k < 5; k++) LMK.put(M.steel, box(sF, eu - cwid * 0.5 + k * cwid / 5, proj * 0.5, yC + 0.12, 0.06, 0.1, proj - 0.2), fid);
  LMK.put(M.glassRoof, box(sF, eu, proj * 0.5, yC + 0.22, cwid - 0.2, 0.04, proj - 0.2), fid);
  for (const sd of [-1, 1]) {
    for (const t of [0.35, 1.0]) {
      const at = sF.P3(eu + sd * (cwid * 0.5 - 0.07) * t, 0.02, S.yUp + 2.1);
      const ap = sF.P3(eu + sd * (cwid * 0.5 - 0.07) * t, proj - 0.12, yC + 0.2);
      LMK.put(M.steel, tubeBetween(at, ap, 0.028, 6), fid);
    }
  }
  for (const sd of [-1, 1]) {
    const [lx, lz] = sF.P(eu + sd * 2.0, 1.4);
    LMK.put(M.steel, cyl(lx, lz, yC - 0.62, 0.62, 0.012, 0.012, 4), fid);
    LMK.put(M.lamp, cyl(lx, lz, yC - 0.98, 0.36, 0.11, 0.14, 8), fid);
  }
  const [tx, tz] = sF.P(eu, proj + 0.02);
  put3DText(LMK, M.gold, 'THE GUNAWARMAN', tx, yC + 0.30, tz, street.nx, street.nz, 0.34, 0.06, fid, 0.12, 0.02);

  /* Potted topiary pairs at the plinth line, as in the 2016 frontage photo. */
  for (let k = 0; k < 8; k++) {
    const du = m.u0 + 3.6 + k * 4.4;
    if (Math.abs(du - eu) < cwid * 0.5 + 1.2) continue;
    const [px, pz] = sF.P(du, 0.55);
    LMK.put(M.steel, cyl(px, pz, PLINTH_EMBED_Y, 1.27, .29, .38, 10), fid);
    LMK.put(M.soil, cyl(px, pz, 1.11, .07, .34, .34, 10), fid);
    planting.push([px,1.18,pz,S.ang,.72,.94,.72,.16,.31,.11,'shrub']);
  }

  // Independent of the hotel shell: only connect to a loaded public road.
  // Its exact parallel tangent puts the inner edge of the 2.10 m public
  // path 8.663 m from the west wall. No speculative roundabout or parking.
  const carrier = ctx.ROADS?.find(rd=>rd.r?.id==='w652042270');
  if (carrier) {
    const edge = 8.663, width = 6.6;
    const piece = (mat,u,v,y,w,h,d,role) =>
      LMK.put(mat,box(sF,u,v,y,w,h,d),fid,{owner:'w124080185',role});
    const pave = (u,v0,v1,w) =>
      piece(M.stoneDark,u,(v0+v1)/2,PLINTH_EMBED_Y,w,grade-PLINTH_EMBED_Y,v1-v0,'forecourt');
    // Narrow gallery along the façade. The broad apron occurs ONLY in front
    // of the covered door, and narrows to the opening in gunawarman-verges.
    for (const side of [-1,1]) {
      const a = eu+side*4.4, b = side*18.3;
      pave((a+b)/2,.15,2.48,Math.abs(a-b));
      piece(M.stone,(a+b)/2,2.37,grade-.03,Math.abs(a-b),.08,.18,'edging');
      piece(M.paving,eu+side*2.89,5.93,grade-.04,.23,.095,5.45,'inlay');
    }
    pave(eu,3.2,edge,width);
    piece(M.steel,eu,edge-.52,grade-.025,width-.21,.078,.19,'drain');
    piece(M.paving,eu,proj-.1,yC+.3,cwid,.085,.2,'canopy-trim');
    // Kerbside waiting point beside the stairs, outside the 6.6 m throat.
    pave(eu+4.54,2.48,4.84,1.54);
    piece(M.wood,eu+4.56,3.81,grade,.67,1.07,.58,'valet');
    piece(M.metal,eu+4.56,3.81,grade+1.07,.77,.08,.65,'counter');
    piece(M.gold,eu+4.56,4.11,grade+.72,.37,.15,.035,'plate');
    registerParcelExclusion(ctx,...sF.P(eu,edge/2),4.4,edge/2,sF.a,'gunawarman-hotel-entry');

    // Satellite: a dark paved side court ending at a lower grey roof,
    // between the hotel and the next plot. Keep the service aisle open.
    const side = (mat,u,v,y,w,h,d,role) =>
      LMK.put(mat,box(fr,u,v,y,w,h,d),fid,{owner:'w124080185',role});
    side(M.stoneDark,20.85,-10,PLINTH_EMBED_Y,4.7,grade-PLINTH_EMBED_Y,25,'service');
    side(M.stoneDark,17.5,-15,PLINTH_EMBED_Y,2,grade-PLINTH_EMBED_Y,15,'service');
    side(M.stoneDark,20.85,5.52,PLINTH_EMBED_Y,4.7,grade-PLINTH_EMBED_Y,6.04,'passage');
    side(M.stoneDark,18.4,8.8,PLINTH_EMBED_Y,.2,grade-PLINTH_EMBED_Y,2.3,'passage');
    side(M.stone,23.12,-7,PLINTH_EMBED_Y,.19,1.16,31,'kerb');
    side(M.steel,22.42,-8,grade-.04,.14,.095,29,'drain');
    side(M.stone,19.94,-26.14,PLINTH_EMBED_Y,6.54,3.75,7.22,'annex');
    side(M.wood,19.94,-22.48,grade,3.9,2.45,.16,'annex-door');
    side(M.roof,19.94,-26.04,3.58,6.81,.29,7.73,'low-roof');
    for(let j=0;j<6;j++) side(M.metal,17.25+j*1.07,-26.04,3.85,.083,.092,7.69,'standing-seam');
  }

  /* ---------------- Rear block (3 storeys, U around a paved light court) ---------------- */
  const wingRings = [
    rectRing(w.u0, w.u0 + w.armW, w.v0, w.v1),
    rectRing(w.u1 - w.armW, w.u1, w.v0, w.v1),
    rectRing(w.u0 + w.armW, w.u1 - w.armW, w.v0, w.v0 + w.backD),
  ];
  const yWT = S.yGF + S.wingFloors * S.floorH;
  for (const rg of wingRings) {
    LMK.put(M.stoneDark, ext([rg], PLINTH_EMBED_Y, S.yGF), fid);
    LMK.put(M.glass, ext([safeInset(rg, CORE_INSET)], S.yGF, yWT), fid);
    for (let fl = 0; fl < S.wingFloors; fl++) {
      const yF = S.yGF + fl * S.floorH;
      LMK.put(M.cream, hollowParapet(rg, fl === 0 ? S.yGF : yF - S.floorH + HEAD, yF + SILL, 0, WALL_D), fid);
    }
    LMK.put(M.cream, hollowParapet(rg, S.yGF + (S.wingFloors - 1) * S.floorH + HEAD, yWT, 0, WALL_D), fid);
    for (const e of LK.edges(rg, 4.0)) {
      const n = Math.max(1, Math.round(e.l / 3.6)), sp = e.l / n;
      for (let k = 0; k <= n; k++) LMK.put(M.cream, box(e.fr, k * sp, 0, S.yGF, 0.9, yWT - S.yGF, 0.8), fid);
    }
    LMK.put(M.stone, hollowParapet(rg, yWT, yWT + 0.3, 0.3, 0.9), fid);
    LMK.put(M.cream, hollowParapet(rg, yWT + 0.3, yWT + 1.1, 0, 0.28), fid);
    LMK.put(M.roof, ext([safeInset(rg, 0.28)], yWT - 0.2, yWT + 0.42), fid);
  }
  const [hx, hz] = fr.P(0, w.v0 + 3.5);
  LMK.put(M.metal, box(frame(hx, hz, S.ang), -2.2, 0, yWT + 0.42, 1.8, 1.2, 1.2), fid);
  LMK.put(M.metal, box(frame(hx, hz, S.ang), 0.0, 0, yWT + 0.42, 1.8, 1.2, 1.2), fid);
  LMK.put(M.metal, box(frame(hx, hz, S.ang), 2.2, 0, yWT + 0.42, 1.8, 1.2, 1.2), fid);

  const cu0 = w.u0 + w.armW, cu1 = w.u1 - w.armW, cv0 = w.v0 + w.backD, cv1 = m.v0;
  const court = S.yGF - .3, mid = (cv0 + cv1) * .5;
  LMK.put(M.stoneDark, box(fr,0,mid,PLINTH_EMBED_Y,cu1-cu0,court-PLINTH_EMBED_Y,cv1-cv0), fid);
  LMK.put(M.stone, box(fr,0,mid,court-.06,10,.12,10.5), fid);
  for (const sd of [-1,1]) {
    LMK.put(M.steel,box(fr,sd*5.34,mid,court-.02,.12,.07,cv1-cv0-.6),fid);
    const pu = sd*7.05, pc = sd<0 ? -15.11 : -17.32, length = sd<0 ? 2.02 : 8.34;
    LMK.put(M.stone,box(fr,pu,pc,court,1.31,.47,length),fid);
    LMK.put(M.soil,box(fr,pu,pc,court+.45,1.11,.09,length-.22),fid);
    const count = Math.floor(length/.84);
    for (let j=0;j<count;j++) {
      const [x,z] = fr.P(pu,pc+length*((j+.5)/count-.5));
      planting.push([x,court+.54,z,S.ang,.81,.79,.8,.18,.36,.15,'shrubPucuk']);
    }
  }
  submitScbdPlanting(ctx,'gunawarman-hotel-court',planting);
}

/* Street trees and night light pools sit outside the lot; the lot itself is held free of yard trees. */
export function gunawarmanHotelSite(LK) {
  const S = GUNAWARMAN_HOTEL, fr = LK.frame(S.cx, S.cz, S.ang), vSt = S.main.v1;
  const trees = [S.entryU + S.canopyW * 0.5 + 2.2, 6.5, 16.0].map(du => [...fr.P(du, vSt + 8.6), 7, 0.86, 0.4, 2]);
  const lamps = [[...fr.P(S.entryU, vSt + 2.5), 22], [...fr.P(S.entryU + 12, vSt + 6.5), 16], [...fr.P(S.entryU - 8, vSt + 6.5), 14]];
  return { trees, lamps, noTreeRect: S.noTreeRect };
}
