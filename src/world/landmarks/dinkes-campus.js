import * as THREE from 'three';
import * as P from './dinkes-site-plan.js';
import { put3DText, measure3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { parkVehicle } from '../../sim/parked-cars.js';

/* Kompleks Dinas Kesehatan DKI: main office, masjid, Pusat Krisis/AGD annex and grounds (layout in dinkes-site-plan.js). */
export function createDinkesCampus(ctx) {
  const { LMK, box, cyl, ext, frame, lbGlow, archSolidPBR, archGlassPBR } = { ...ctx, frame: ctx.LK.frame };
  const solid = (color, key, roughness = 0.6, metalness = 0.05) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale: 0.42, wetK: 0.22, floodK: 0.6 });
  const stone = solid(0xe4e1da, 'dkStone'), white = solid(0xf1f1ec, 'dkWhite', 0.5), joint = solid(0xa9a8a2, 'dkJoint');
  const granite = solid(0x25282c, 'dkGranite', 0.22, 0.2), greyStone = solid(0x7d8082, 'dkGreyStone', 0.7), groove = solid(0x55585a, 'dkGroove');
  const green = solid(0x1f9a4a, 'dkGreen', 0.34, 0.12), letter = solid(0x1f5f4c, 'dkLetter', 0.35, 0.3), black = solid(0x14161a, 'dkBlack', 0.4, 0.3);
  const champ = solid(0xc8bda6, 'dkChamp', 0.38, 0.3), alu = solid(0x9ea4a8, 'dkAlu', 0.34, 0.5), roofMetal = solid(0xb6b9bd, 'dkRoof', 0.5, 0.3);
  const paving = solid(0x77726c, 'dkPaving', 0.85), paverRed = solid(0x9c5347, 'dkPaverRed', 0.82), paverPale = solid(0xc9c4ba, 'dkPaverPale', 0.82);
  const water = solid(0x2f5b41, 'dkWater', 0.06, 0.25), soil = solid(0x3d5a2a, 'dkSoil', 0.9), flagRed = solid(0xd1202c, 'dkFlagRed');
  const deck = solid(0x4b5366, 'dkDeck', 0.7), blue = solid(0x1d55a8, 'dkBlue', 0.4);
  const glassG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c6657, roughness: 0.07, metalness: 0.15 }), 'dkGlassG', { floorH: 3.5, bayW: 1.2, envBoost: 1.5, nightLit: 0.9 });
  const glassD = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x223640, roughness: 0.08, metalness: 0.12 }), 'dkGlassD', { floorH: 4.0, bayW: 1.8, envBoost: 1.4, nightLit: 1.0 });

  const [nx, nz] = P.NORMAL;
  const F = frame(P.ORIGIN[0], P.ORIGIN[1], Math.atan2(P.TANGENT[1], P.TANGENT[0]));
  /* box in facade coordinates: centred at (s, d), length along the facade, thickness along the normal */
  const B = (mat, fid, s, d, y, len, h, dep) => LMK.put(mat, box(F, s, -d, y, len, h, dep), fid);
  const BR = (mat, fid, s0, s1, d0, d1, y0, y1) => B(mat, fid, (s0 + s1) / 2, (d0 + d1) / 2, y0, s1 - s0, y1 - y0, d1 - d0);
  const text = (mat, fid, str, x, y, z, tx, tz, charH, maxW, depth = 0.08) => {
    const w = measure3DText(str, charH, 0.14);
    put3DText(LMK, mat, str, x, y, z, tx, tz, w > maxW ? charH * maxW / w : charH, depth, fid, 0.14, 0.06);
  };
  const faceText = (mat, fid, str, s, d, y, charH, maxW, depth) => { const [x, z] = P.sd(s, d); text(mat, fid, str, x, y, z, nx, nz, charH, maxW, depth); };
  const logo = mkOfficialLogoMat(ctx, 'dki-jakarta', { mode: 'fascia', bg: '#e4e1da', padX: 0.05, padY: 0.05, wPx: 384, hPx: 448, nightGain: 1.1 });
  const mountLogo = (fid, s, d, y, w, h) => { const [x, z] = P.sd(s, d); const fr = frame(x, z, F.a); mountLogoOnFrame(ctx, fr, 0, 0, y, w, h, Math.atan2(nx, nz) - fr.ry, logo); };
  const car = (s, d, yawOff = 0, kind = 'car') => parkVehicle(ctx, ...P.sd(s, d), F.ry - Math.PI / 2 + yawOff, 0.2, kind);

  function main(fid) {
    const W = P.WING, Y = P.BAY;
    /* glazed core set back 0.55 m so every window reads as a recess */
    BR(glassG, fid, W.s0 + 0.55, W.s1 - 0.55, W.d0 + 0.55, W.d1 - 0.55, 0, W.top);
    const ring = (mat, y, h, out) => {
      BR(mat, fid, W.s0 - out, W.s1 + out, W.d1 - 0.6, W.d1 + out, y, y + h);
      BR(mat, fid, W.s0 - out, W.s1 + out, W.d0 - out, W.d0 + 0.6, y, y + h);
      BR(mat, fid, W.s0 - out, W.s0 + 0.6, W.d0 + 0.6, W.d1 - 0.6, y, y + h);
      BR(mat, fid, W.s1 - 0.6, W.s1 + out, W.d0 + 0.6, W.d1 - 0.6, y, y + h);
    };
    ring(granite, -0.15, 1.05, 0.14); ring(granite, 3.9, 0.7, 0.1); ring(stone, 7.3, 1.2, 0.16);
    for (let k = 1; k <= 5; k++) { ring(stone, 7.3 + k * 3.5, 1.45, 0.08); ring(joint, 7.3 + k * 3.5 + 1.45, 0.08, 0.42); }
    ring(stone, W.top - 0.6, 1.5, 0.22); ring(joint, W.top + 0.9, 0.14, 0.34);
    /* granite piers on the two-storey base, slim mullions above, white end pilasters */
    for (const d of [W.d1 - 0.2, W.d0 + 0.2]) {
      for (let s = W.s0 + 0.4; s <= W.s1 - 0.4; s += 3.265) B(granite, fid, s, d, 0.9, 0.8, 6.4, 0.55);
      for (let s = W.s0 + 1.6; s <= W.s1 - 1.0; s += 1.633) B(alu, fid, s, d > -15 ? d - 0.1 : d + 0.1, 8.5, 0.09, W.top - 9.1, 0.14);
      for (const s of [W.s0 + 0.45, W.s1 - 0.45]) B(stone, fid, s, d, 0.9, 1.0, W.top - 0.9, 0.62);
    }
    for (let d = W.d0 + 3; d < W.d1 - 2; d += 3.6) for (const s of [W.s0 + 0.12, W.s1 - 0.12]) B(stone, fid, s, d, 0.9, 0.45, W.top - 1.5, 0.7);
    /* grey grooved stone piers flanking the frontispiece */
    for (const s of [-8.4, 8.4]) {
      BR(greyStone, fid, s - 1.8, s + 1.8, W.d1 - 0.4, W.d1 + 0.55, 0.9, W.top + 1.2);
      for (let y = 8.6; y < W.top + 0.8; y += 0.7) B(groove, fid, s, W.d1 + 0.57, y, 3.6, 0.09, 0.05);
    }
    /* frontispiece: dark base, lobby glass, white stone frame around a three-bay green curtain strip */
    BR(granite, fid, Y.s0 + 0.1, Y.s1 - 0.1, W.d1 - 0.5, -1.3, -0.15, 8);
    BR(glassD, fid, -5.0, 5.0, -1.34, -0.95, 0.5, 4.3);
    BR(glassG, fid, -3.4, 3.4, -1.34, -0.95, 4.8, 8);
    for (const s of [-5.9, -3.5, 3.5, 5.9]) B(granite, fid, s, -0.65, -0.15, 1.3, 8.15, 1.3);
    for (const s of [-1.15, 1.15]) B(black, fid, s, -0.9, 0.5, 0.14, 7.5, 0.14);
    BR(granite, fid, Y.s0, Y.s1, -1.3, 0.05, 7.6, 8.4);
    for (const s of [-1, 1]) BR(stone, fid, s < 0 ? Y.s0 : 3.4, s < 0 ? -3.4 : Y.s1, W.d1 - 0.5, Y.d1, 8.4, Y.top);
    BR(glassG, fid, -3.4, 3.4, W.d1 - 0.5, -0.65, 8.4, 22.4);
    for (const s of [-3.4, -1.15, 1.15, 3.4]) B(white, fid, s, -0.35, 8.4, 0.26, 14, 0.62);
    for (let y = 11.9; y < 22; y += 3.5) B(white, fid, 0, -0.52, y, 6.8, 0.16, 0.28);
    BR(stone, fid, -3.4, 3.4, W.d1 - 0.5, Y.d1, 22.4, Y.top);
    for (let y = 10.2; y < Y.top - 0.5; y += 1.75) for (const s of [-5.0, 5.0]) B(joint, fid, s, 0.015, y, 3.2, 0.05, 0.03);
    BR(stone, fid, -4.6, 4.6, -1.2, 0.12, Y.top, Y.top + 1.9);
    for (const s of [-1, 1]) BR(white, fid, s < 0 ? -4.9 : 3.6, s < 0 ? -3.6 : 4.9, -1.3, 0.22, Y.top + 1.9, Y.top + 2.2);
    BR(white, fid, Y.s0 - 0.12, Y.s1 + 0.12, -1.3, 0.14, Y.top - 0.3, Y.top);
    /* return walls of the projecting bay: one window per floor plus panel joints, never a blank slab */
    for (const s of [Y.s0 - 0.03, Y.s1 + 0.03]) for (let k = 0; k < 6; k++) {
      const y = 9.2 + k * 3.5;
      B(glassD, fid, s, -3.6, y, 0.08, 1.9, 3.4); B(joint, fid, s, -3.6, y - 0.12, 0.14, 0.12, 3.8); B(joint, fid, s, -4.1, y + 2.6, 0.1, 0.05, 8.2);
    }
    faceText(letter, fid, 'PEMERINTAH PROVINSI DKI JAKARTA', 0, 0.02, 26.2, 0.42, 11.4, 0.06);
    faceText(letter, fid, 'DINAS KESEHATAN', 0, 0.02, 23.6, 1.3, 12.2, 0.14);
    mountLogo(fid, 0, 0.22, 29.2, 2.7, 3.1);
    /* trapezoid entrance canopy, drive-side columns, soffit lights, steps */
    const C = P.CANOPY, hb = C.backW / 2, hf = C.frontW / 2;
    const trap = (k, y0, y1, mat) => LMK.put(mat, ext([[P.sd(-hb + k, 0), P.sd(hb - k, 0), P.sd(hf - k, C.depth - k), P.sd(-hf + k, C.depth - k)]], y0, y1), fid);
    trap(0, C.y + 0.35, C.y + 1.25, champ); trap(0.35, C.y + 0.1, C.y + 0.35, white); trap(0.25, C.y + 1.25, C.y + 1.36, alu);
    for (const s of [-2.6, 0, 2.6]) { B(glassD, fid, s, 4.0, C.y + 1.37, 1.9, 0.12, 4.6); for (const d of [2.6, 5.4]) B(lbGlow, fid, s, d, C.y + 0.04, 0.5, 0.06, 0.5); }
    for (const s of [-hf + 0.5, hf - 0.5]) { const [x, z] = P.sd(s, C.depth - 0.5); LMK.put(alu, cyl(x, z, 0.1, C.y + 0.25, 0.2, 0.2, 12), fid); }
    for (let i = 0; i < 3; i++) B(greyStone, fid, 0, 0.35 + i * 0.4, -0.1, 10 + i * 0.8, 0.62 - i * 0.18, 0.4);
    /* roofs: low metal hips on the two wings, open plant well between them */
    for (const [s0, s1] of [[W.s0 + 0.5, -9], [9, W.s1 - 0.5]]) {
      LMK.put(roofMetal, ctx.LK.polyLimasan([P.sd(s0, W.d0 + 0.5), P.sd(s1, W.d0 + 0.5), P.sd(s1, W.d1 - 0.5), P.sd(s0, W.d1 - 0.5)], W.top + 0.35, 1.9, 0, 8), fid);
    }
    BR(greyStone, fid, -9, 9, W.d0 + 0.5, W.d1 - 0.5, W.top - 0.1, W.top + 0.2);
    for (const s of [-6, -2.5, 1, 4.5]) for (const d of [-26, -21]) B(alu, fid, s, d, W.top + 0.2, 2.2, 1.1, 2.8);
    BR(stone, fid, -3, 3, -17, -12, W.top + 0.2, W.top + 3.2);
  }

  function grounds(fid) {
    const W = P.WING;
    BR(paving, fid, -38, 36, W.d1 + 0.05, 27.5, -0.12, 0.17);
    /* garden island with the free-standing DINAS KESEHATAN letters */
    BR(white, fid, -1.4, 12.2, 14.2, 18.4, 0.1, 0.45);
    BR(soil, fid, -1.15, 11.95, 14.45, 18.15, 0.44, 0.52);
    BR(black, fid, -0.7, 11.5, 16.9, 17.5, 0.5, 0.72);
    faceText(white, fid, 'DINAS KESEHATAN', 5.4, 17.2, 0.72, 0.95, 11.6, 0.16);
    /* pond with the stone bowl fountain */
    BR(water, fid, 14, 25, 14.6, 18, 0.1, 0.34);
    for (const [s0, s1, d0, d1] of [[13.6, 25.4, 14.2, 14.6], [13.6, 25.4, 18, 18.4], [13.6, 14, 14.6, 18], [25, 25.4, 14.6, 18]]) BR(greyStone, fid, s0, s1, d0, d1, 0.1, 0.56);
    { const [x, z] = P.sd(19.5, 16.3); LMK.put(greyStone, cyl(x, z, 0.3, 0.8, 0.28, 0.22, 12), fid); LMK.put(greyStone, cyl(x, z, 1.1, 0.75, 0.55, 1.45, 14), fid); LMK.put(water, cyl(x, z, 1.83, 0.05, 1.25, 1.25, 14), fid); }
    /* planted nameboard on a trellis in front of the south wing */
    BR(black, fid, 13.5, 22.5, -6.5, -6.3, 2.0, 3.6);
    for (const s of [13.7, 18, 22.3]) B(black, fid, s, -6.5, 0.1, 0.14, 4.5, 0.14);
    for (const y of [1.55, 3.6]) { BR(white, fid, 13.6, 22.4, -6.6, -6.1, y, y + 0.28); BR(soil, fid, 13.7, 22.3, -6.55, -6.15, y + 0.28, y + 0.66); }
    faceText(white, fid, 'PEMERINTAH PROVINSI DKI JAKARTA', 18.6, -6.29, 3.0, 0.26, 6.8, 0.04);
    faceText(white, fid, 'DINAS KESEHATAN', 18.6, -6.29, 2.3, 0.55, 6.8, 0.06);
    mountLogo(fid, 14.4, -6.24, 2.8, 0.9, 1.05);
    /* flagpole */
    { const [x, z] = P.sd(8.4, 7.4); LMK.put(granite, cyl(x, z, 0.1, 0.45, 0.9, 1.0, 10), fid); LMK.put(alu, cyl(x, z, 0.5, 14, 0.09, 0.05, 8), fid);
      B(flagRed, fid, 9.55, 7.4, 13.75, 2.2, 0.72, 0.06); B(white, fid, 9.55, 7.4, 13.03, 2.2, 0.72, 0.06); }
    /* parking bays, kerb-side cones */
    for (let s = -28; s <= -12; s += 3.1) { car(s, -4.6); car(s, 21.5); }
    for (const s of [15, 18.1, 24.3, 27.4]) car(s, -2.6);
    for (let s = 12; s <= 28; s += 3.1) car(s, 22.5);
    for (const s of [-30.5, -26.9, -23.3, -19.7, -16.1, -12.5]) B(white, fid, s, -4.6, 0.172, 0.1, 0.012, 4.8);
    for (const s of [-10, -8.4, 3, 5]) { const [x, z] = P.sd(s, 8.6); LMK.put(flagRed, cyl(x, z, 0.17, 0.75, 0.2, 0.04, 8), fid); }
  }

  function frontage(fid) {
    const along = (z, dx = 0) => [P.fenceX(z) + dx, z];
    const run = (z0, z1) => {
      const [ax, az] = along(z0), [bx, bz] = along(z1), len = Math.hypot(bx - ax, bz - az);
      const fr = frame(ax, az, Math.atan2(bz - az, bx - ax));
      LMK.put(white, box(fr, len / 2, 0, -0.1, len, 1.05, 0.28), fid);
      for (let u = 0; u <= len; u += 3.2) LMK.put(white, box(fr, Math.min(u, len - 0.22), 0, -0.1, 0.44, 2.15, 0.44), fid);
      for (const y of [1.15, 1.75]) LMK.put(black, box(fr, len / 2, 0, y, len, 0.07, 0.07), fid);
      for (let u = 0.35; u < len; u += 0.28) LMK.put(black, box(fr, u, 0, 0.95, 0.04, 1.05, 0.04), fid);
    };
    run(P.FENCE_Z[0], P.GATE.z0); run(P.GATE.z1, -1304.9); run(-1302.1, P.FENCE_Z[1]);
    /* gate piers, parked sliding leaf, guard post */
    for (const z of [P.GATE.z0, P.GATE.z1]) { const [x] = along(z); LMK.put(granite, box(frame(x, z, 0), 0, 0, -0.1, 0.7, 2.5, 0.7), fid); LMK.put(lbGlow, cyl(x, z, 2.4, 0.25, 0.18, 0.18, 8), fid); }
    for (let k = 0; k < 24; k++) { const z = P.GATE.z0 - 0.4 - k * 0.3; LMK.put(black, box(frame(P.fenceX(z) - 0.45, z, 0), 0, 0, 0.2, 0.05, 1.7, 0.05), fid); }
    { const fg = frame(P.fenceX(-1319.5) - 2.6, -1319.5, 0);
      LMK.put(white, box(fg, 0, 0, 0.1, 2.6, 2.6, 2.8), fid); LMK.put(glassD, box(fg, 0, 0, 1.15, 2.68, 1.05, 2.3), fid); LMK.put(green, box(fg, 0, 0, 2.7, 3.2, 0.24, 3.4), fid); }
    /* pylon: green cap, white title block, blue directory, MASUK arrow toward the gate */
    { const z = P.PYLON_Z, x = P.fenceX(z) + 0.35, fp = frame(x, z, 0);
      LMK.put(white, box(fp, 0, 0, 0.3, 0.34, 4.9, 1.9), fid); LMK.put(green, box(fp, 0, 0, 5.2, 0.36, 0.45, 1.92), fid);
      LMK.put(blue, box(fp, 0, 0, 1.35, 0.38, 2.5, 1.92), fid);
      const lines = [['KOMPLEKS GEDUNG', 4.82, 0.17, letter], ['DINAS KESEHATAN', 4.52, 0.17, letter], ['PROV. DKI JAKARTA', 4.22, 0.14, letter],
        ['DINAS KESEHATAN', 3.45, 0.13, white], ['PUSAT KRISIS KESEHATAN', 2.85, 0.11, white], ['PUSDATIN KESEHATAN', 2.25, 0.11, white], ['JAMKESDA', 1.65, 0.11, white], ['MASUK', 0.82, 0.34, blue]];
      for (const [str, y, h, mat] of lines) text(mat, fid, str, x + 0.2, y, z, 1, 0, h, 1.7, 0.03);
      LMK.put(blue, box(fp, 0.2, 0.1, 0.55, 0.04, 0.12, 1.1), fid);
      for (const [dz, dy] of [[-0.48, 0.14], [-0.48, -0.14]]) LMK.put(blue, box(fp, 0.2, dz, 0.55 + dy, 0.04, 0.12, 0.3), fid);
      LMK.put(soil, box(fp, 0, 0, 0, 0.9, 0.32, 2.5), fid); }
    /* red/pale paver chevrons over the frontage sidewalk, black bollards at the gate mouth */
    const yaw = Math.atan2(P.KESEHATAN.b[1] - P.KESEHATAN.a[1], P.KESEHATAN.b[0] - P.KESEHATAN.a[0]);
    for (let z = P.FENCE_Z[0], k = 0; z < P.FENCE_Z[1]; z += 0.95, k++) {
      if (z > P.GATE.z0 - 0.3 && z < P.GATE.z1 + 0.3) continue;
      LMK.put(k % 3 === 0 ? paverRed : paverPale, box(frame(P.roadX(z) - 5.1, z, yaw), 0, 0, 0.25, 0.62, 0.03, 2.9), fid);
    }
    for (const z of [P.GATE.z0 - 2.45, P.GATE.z0 - 1, P.GATE.z1 + 1, P.GATE.z1 + 2.45]) LMK.put(black, cyl(P.roadX(z) - 3.7, z, 0.2, 0.95, 0.12, 0.1, 8), fid);
    /* utility poles with the sagging cable bundle every Jakarta street carries */
    const poles = [-1340, -1326, -1290, -1262].map(z => [P.roadX(z) - 3.9, z]);
    for (const [x, z] of poles) { LMK.put(alu, cyl(x, z, 0, 9.2, 0.16, 0.1, 8), fid); LMK.put(black, box(frame(x, z, yaw), 0, 0, 8.3, 0.1, 0.12, 1.5), fid); }
    for (let i = 0; i < poles.length - 1; i++) {
      const [ax, az] = poles[i], [bx, bz] = poles[i + 1], m = [(ax + bx) / 2, (az + bz) / 2];
      for (const [off, y] of [[-0.5, 8.35], [0.15, 8.25], [0.55, 7.6], [0, 6.7]]) {
        const sag = new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax + off, y, az), new THREE.Vector3(m[0] + off, y - 1.0, m[1]), new THREE.Vector3(bx + off, y, bz));
        LMK.put(black, new THREE.TubeGeometry(sag, 8, 0.028, 3), fid);
      }
    }
  }

  function annex(fid) {
    const R = P.ANNEX_RING, TOP = P.ANNEX_TOP, cx = R.reduce((a, p) => a + p[0], 0) / R.length, cz = R.reduce((a, p) => a + p[1], 0) / R.length;
    LMK.put(white, ext([R], -0.15, TOP), fid);
    LMK.put(alu, ctx.LK.hollowParapet(R, TOP, TOP + 1.1, 0.12, 0.35), fid);
    R.forEach((a, i) => {
      const b = R[(i + 1) % R.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let ox = (b[1] - a[1]) / len, oz = -(b[0] - a[0]) / len;
      if (((a[0] + b[0]) / 2 - cx) * ox + ((a[1] + b[1]) / 2 - cz) * oz < 0) { ox = -ox; oz = -oz; }
      const fr = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
      const out = fr.v[0] * ox + fr.v[1] * oz >= 0 ? 1 : -1;
      const put = (mat, u, proud, y, w, h, t) => LMK.put(mat, box(fr, u, out * proud, y, w, h, t), fid);
      /* green ACP bands stepping floor by floor, perforated screens on the white gaps, top floor windows */
      for (let k = 0; k < 6; k++) {
        const y = 4.6 + k * 3.5, part = [1, 0.62, 0.8, 1, 0.55, 0.72][(k + i) % 6], w = (len - 0.3) * part, u = (k + i) % 2 ? len - 0.15 - w / 2 : 0.15 + w / 2;
        put(green, u, 0.09, y, w, 1.55, 0.18);
        for (let q = u - w / 2 + 1.2; q < u + w / 2 - 0.3; q += 1.2) put(white, q, 0.19, y, 0.05, 1.55, 0.03);
        if (len > 7) {
          const sw = len * 0.34, su = (k + i) % 2 ? len * 0.27 : len * 0.73;
          put(greyStone, su, 0.04, y + 1.75, sw, 1.45, 0.1);
          for (let q = su - sw / 2 + 0.25; q < su + sw / 2; q += 0.3) put(alu, q, 0.11, y + 1.78, 0.08, 1.4, 0.05);
        }
      }
      put(glassD, len / 2, 0.03, 25.6, len - 0.8, 2.3, 0.08);
      for (let q = 0.4; q < len - 0.3; q += 1.8) put(white, q, 0.09, 25.6, 0.12, 2.3, 0.14);
      put(green, len / 2, 0.11, 28.1, len - 0.2, 0.9, 0.2);
      put(greyStone, len / 2, 0.03, 0.9, len - 1.2, 2.2, 0.08);
      for (let y = 1.1; y < 3; y += 0.3) put(alu, len / 2, 0.09, y, len - 1.3, 0.07, 0.06);
      /* west face: service bay, glass canopy on steel arms, AGD lettering */
      if (ox < -0.8 && len > 15) {
        put(black, len * 0.35, 0.14, 0, 5.4, 3.5, 0.1);
        put(glassD, len * 0.42, 1.35, 4.15, len * 0.7, 0.1, 2.7);
        for (let q = len * 0.08; q <= len * 0.76; q += len * 0.17) put(alu, q, 1.35, 4.0, 0.12, 0.14, 2.7);
        const tx = a[0] + (b[0] - a[0]) * 0.62, tz = a[1] + (b[1] - a[1]) * 0.62;
        text(green, fid, 'AGD', tx + ox * 0.22, 3.15, tz + oz * 0.22, ox, oz, 0.8, 3, 0.1);
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        text(white, fid, 'AMBULANS GAWAT DARURAT', mx + ox * 0.24, 28.15, mz + oz * 0.24, ox, oz, 0.72, len - 2, 0.1);
      }
    });
    /* rooftop helipad with ring and H, stair core, condensers */
    const H = P.HELIPAD, fh = frame(H.x, H.z, Math.atan2(18, 6));
    for (const du of [-5, 5]) for (const dv of [-5, 5]) { const [x, z] = fh.P(du, dv); LMK.put(alu, cyl(x, z, TOP, H.y - TOP - 0.3, 0.22, 0.22, 8), fid); }
    LMK.put(deck, box(fh, 0, 0, H.y - 0.3, H.half * 2, 0.3, H.half * 2), fid);
    LMK.put(white, new THREE.RingGeometry(H.half * 0.66, H.half * 0.74, 40).rotateX(-Math.PI / 2).translate(H.x, H.y + 0.04, H.z), fid);
    for (const du of [-1.4, 1.4]) LMK.put(white, box(fh, du, 0, H.y, 0.55, 0.05, 4.6), fid);
    LMK.put(white, box(fh, 0, 0, H.y, 2.3, 0.05, 0.55), fid);
    for (const s of [-1, 1]) { LMK.put(black, box(fh, s * (H.half + 0.3), 0, H.y - 0.15, 0.6, 0.06, H.half * 2 + 1.2), fid); LMK.put(black, box(fh, 0, s * (H.half + 0.3), H.y - 0.15, H.half * 2, 0.06, 0.6), fid); }
    LMK.put(white, box(frame(-1428.5, -1258, fh.a), 0, 0, TOP, 4.5, 3.4, 5.5), fid);
    for (const z of [-1250, -1246, -1242]) for (const x of [-1436, -1431, -1426]) LMK.put(alu, box(frame(x, z, fh.a), 0, 0, TOP, 2.4, 1.1, 1.8), fid);
    /* service yard wall on Jl. Kesehatan III, ambulances */
    const [[ax, az], [bx, bz]] = P.WEST_WALL, len = Math.hypot(bx - ax, bz - az), fw = frame(ax, az, Math.atan2(bz - az, bx - ax));
    for (const [t0, t1] of [[0, P.WEST_GATE_T[0]], [P.WEST_GATE_T[1], 1]]) {
      LMK.put(white, box(fw, len * (t0 + t1) / 2, 0, -0.1, len * (t1 - t0), 1.5, 0.28), fid);
      for (let u = len * t0 + 0.2; u < len * t1; u += 0.3) LMK.put(black, box(fw, u, 0, 1.4, 0.05, 0.8, 0.05), fid);
    }
    LMK.put(paving, ext([[[ax + 0.3, az], [R[0][0], R[0][1]], [R[6][0], R[6][1]], [R[5][0], R[5][1]], [bx + 0.3, bz]]], -0.12, 0.17), fid);
    for (const [x, z] of [[-1456, -1266], [-1453, -1255]]) parkVehicle(ctx, x, z, Math.atan2(az - bz, bx - ax), 0.2, 'ambulance');
  }

  function masjid(fid) {
    const R = P.MASJID_RING, H = 11, cx = -1452.5, cz = -1297;
    LMK.put(granite, ext([R], -0.15, 1.1), fid);
    LMK.put(white, ext([R], 1.1, H), fid);
    const band = (mat, y, h, out) => LMK.put(mat, ctx.LK.hollowParapet(R, y, y + h, out, out + 0.2), fid);
    band(stone, 4.4, 0.35, 0.14); band(green, 7.9, 0.3, 0.16); band(green, H - 0.2, 0.55, 0.45); band(white, H + 0.35, 0.8, 0.1);
    const arch = (w, h, hole) => {
      const path = (W, Hh, y0, s) => { s.moveTo(-W / 2, y0); s.lineTo(W / 2, y0); s.lineTo(W / 2, y0 + Hh * 0.62); s.quadraticCurveTo(W / 2, y0 + Hh * 0.86, 0, y0 + Hh);
        s.quadraticCurveTo(-W / 2, y0 + Hh * 0.86, -W / 2, y0 + Hh * 0.62); s.lineTo(-W / 2, y0); return s; };
      const sh = path(w, h, 0, new THREE.Shape());
      if (hole) sh.holes.push(path(w - hole * 2, h - hole * 2, hole, new THREE.Path()));
      return sh;
    };
    R.forEach((a, i) => {
      const b = R[(i + 1) % R.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 6) return;
      let ox = (b[1] - a[1]) / len, oz = -(b[0] - a[0]) / len;
      if (((a[0] + b[0]) / 2 - cx) * ox + ((a[1] + b[1]) / 2 - cz) * oz < 0) { ox = -ox; oz = -oz; }
      const yaw = Math.atan2(ox, oz), n = Math.max(1, Math.floor(len / 3.6));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const panel = (mat, shape, depth, proud, y) => LMK.put(mat, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }).rotateY(yaw).translate(x + ox * proud, y, z + oz * proud), fid);
        for (const [y, h] of [[1.3, 3.0], [4.9, 5.6]]) {
          panel(green, arch(2.1, h), 0.06, 0.0, y);
          panel(stone, arch(2.5, h + 0.2, 0.22), 0.3, 0.0, y - 0.05);
          const fr = frame(x + ox * 0.1, z + oz * 0.1, Math.atan2(b[1] - a[1], b[0] - a[0]));
          for (const u of [-0.45, 0, 0.45]) LMK.put(white, box(fr, u, 0, y + 0.2, 0.06, h * 0.68, 0.06), fid);
          for (let q = y + 0.7; q < y + h * 0.66; q += 0.7) LMK.put(white, box(fr, 0, 0, q, 1.7, 0.05, 0.05), fid);
        }
      }
    });
    /* drum, green dome with finial, corner turret */
    LMK.put(white, cyl(cx, cz, H, 2.2, 3.6, 3.6, 8), fid);
    LMK.put(green, cyl(cx, cz, H + 2.0, 0.4, 3.95, 3.95, 16), fid);
    LMK.put(green, new THREE.SphereGeometry(3.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.12, 1).translate(cx, H + 2.4, cz), fid);
    LMK.put(champ, cyl(cx, cz, H + 6.0, 1.3, 0.14, 0.03, 8), fid);
    const tx = -1446.5, tz = -1288, ft = frame(tx, tz, -1.02);
    LMK.put(white, box(ft, 0, 0, 0, 2.6, H + 3.4, 2.6), fid);
    for (const du of [-1.32, 1.32]) LMK.put(glassG, box(ft, du, 0, H + 0.6, 0.08, 2.2, 1.0), fid);
    LMK.put(green, new THREE.ConeGeometry(2.1, 2.4, 4).rotateY(Math.PI / 4 + ft.ry).translate(tx, H + 4.6, tz), fid);
  }

  return {
    main({ fid }) {
      main(fid); grounds(fid); frontage(fid); annex(fid);
      const xs = P.ANNEX_RING.map(p => p[0]), zs = P.ANNEX_RING.map(p => p[1]);
      const rect = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1];
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(rect);
      (ctx.CUSTOM_STERILE_RECTS ||= []).push(rect);
      const trees = (ctx.state.EXTRA_TREES ||= []);
      for (const [x, z, sp, sc] of P.TREES) if (!ctx.roadNear?.(x, z, -1, 1.2)) trees.push([x, z, sp, sc, 0, 2]);
      const shrubs = (window.__EXTRA_SHRUBS ||= []);
      for (let s = -0.8; s < 12; s += 0.95) for (const d of [14.9, 15.9]) { const [x, z] = P.sd(s, d); shrubs.push([x, 0.55, z, (s * 1.7) % 6.28, 0.8, 0.55, 0.8, 0.2, d > 15 ? 0.46 : 0.34, 0.17]); }
      for (let s = 13.8; s < 25.4; s += 1.2) { const [x, z] = P.sd(s, 19); shrubs.push([x, 0.2, z, (s * 2.3) % 6.28, 0.9, 0.7, 0.9, 0.62, 0.22, 0.38]); }
    },
    masjid({ fid }) { masjid(fid); },
  };
}
