import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { civicKit } from './civic-kit.js';
import * as SP from './merdeka-selatan-plan.js';

export function initMerdekaSelatanCivic(ctx) {
  const { LMK, LMSKIP, REC, addDet, box, cyl, edges, ext, goldM, lampLM, matAndesite, matSolar, orient, pts2, stoneLM, w1Pool } = ctx;
  const { frame, hollowParapet, polyLimasan, safeInset } = ctx.LK;
  const K = civicKit(ctx);
  const { asph, bandTower, brick, car, carMats, civicBlock, colonial, cream, deck, glass, hedge, iron, lantern, maroon, outFrame, outward, pave, porch, rectRing, solid, teal, text, turf, white } = K;
  const grey = solid(0x74777a, 'msGreyTile', 0.7), granite = solid(0x86888a, 'msGranite', 0.7), lattice = solid(0xd5d9da, 'msLattice', 0.4, 0.3), wallStone = solid(0x6f7068, 'msWall', 0.86), concrete = solid(0x9a968c, 'msConcrete', 0.86), red = carMats[3], gold = goldM;
  const site = (m, g) => LMK.put(m, g, -1);
  const slab = (m, x0, x1, z0, z1, y0, y1, fid = -1) => LMK.put(m, box(frame((x0 + x1) / 2, (z0 + z1) / 2, 0), 0, 0, y0, x1 - x0, y1 - y0, z1 - z0), fid);
  const north = (x, z) => outFrame(x, z, 0, -1);
  const bush = (x, z, y, r = 0.55) => site(hedge, new THREE.SphereGeometry(r, 9, 7).scale(1, 0.85, 1).translate(x, y + r * 0.7, z));
  const flag = (x, z, h, kind = 'id') => {
    const f = frame(x, z, 0.2);
    site(stoneLM, cyl(x, z, 0, 0.6, 0.9, 0.75, 8)); site(lattice, cyl(x, z, 0.6, h, 0.11, 0.06, 8)); site(gold, new THREE.SphereGeometry(0.16, 8, 6).translate(x, h + 0.72, z));
    if (kind === 'id') { site(red, box(f, 1.4, 0, h - 0.5, 2.7, 0.9, 0.06)); site(white, box(f, 1.4, 0, h - 1.4, 2.7, 0.9, 0.06)); return; }
    for (let i = 0; i < 7; i++) site(i % 2 ? white : red, box(f, 1.5, 0, h - 1.7 + i * 0.3, 2.9, 0.3, 0.05));
    site(solid(0x1d2b57, 'msFlagNavy', 0.6), box(f, 0.65, 0, h - 0.8, 1.2, 1.2, 0.09));
  };
  const fountain = ({ x, z, r, jets }) => {
    const y = SP.SLAB_Y;
    site(stoneLM, cyl(x, z, 0, y + 0.45, r, r, 40)); site(w1Pool, cyl(x, z, y + 0.4, 0.1, r - 0.45, r - 0.45, 40));
    site(stoneLM, cyl(x, z, y, 1.5, 0.5, 0.35, 12)); site(stoneLM, cyl(x, z, y + 1.5, 0.3, 0.4, 1.3, 20)); site(w1Pool, cyl(x, z, y + 1.8, 0.05, 1.15, 1.15, 20)); site(stoneLM, cyl(x, z, y + 1.8, 0.8, 0.2, 0.15, 10)); site(stoneLM, cyl(x, z, y + 2.6, 0.18, 0.2, 0.7, 16));
    for (let k = 0; jets > 1 && k < jets; k++) { const a = k * 2 * Math.PI / jets; site(white, cyl(x + Math.cos(a) * r * 0.62, z + Math.sin(a) * r * 0.62, y + 0.45, 2.1, 0.09, 0.02, 6)); }
    for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; bush(x + Math.cos(a) * (r + 0.7), z + Math.sin(a) * (r + 0.7), y, 0.42); }
  };

  /* 1) BALAI KOTA */
  addDet('w492898070', b => {
    const put = colonial(b, { H: 6.4, rise: 3.8 }), P = SP.PORCHES.pendopo, fr = north(P.x, P.z);
    porch(fr, { ...P, fid: b.fid });
    text(gold, 'BALAI KOTA', fr, 0, P.d + 0.02, P.h + 0.28, 0.5, b.fid);
    const f = frame(160.5, -268, 0);
    for (const [w, y, h, rise] of [[12, 7, 3.2, 2.2], [6.4, 11, 2.6, 2.4]]) { put(white, box(f, 0, 0, y, w, h, w * 0.8)); put(glass, box(f, 0, 0, y + 0.9, w + 0.05, h - 1.4, w * 0.8 + 0.05)); for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) put(white, box(f, i * w / 4.2, s * w * 0.4, y, 0.4, h, 0.3)); put(maroon, polyLimasan(rectRing(f, w / 2, w * 0.4), y + h, rise, 0.8, w * 0.35, 3)); }
    put(gold, cyl(160.5, -268, 15.6, 1.8, 0.09, 0.02, 6));
  });
  addDet('w483595350', b => colonial(b, { H: 9.5, rise: 4.2 }));
  addDet('w483595349', b => colonial(b, { H: 9.5, rise: 4.2, tile: brick }));
  addDet('w483595351', b => colonial(b, { H: 10, rise: 4.8, tile: grey }));
  addDet('w483595359', b => civicBlock(b, { H: 14, floors: 4, roof: 'hip', rise: 7, wall: granite, tile: grey, inset: 18 }));
  addDet('w483595353', b => civicBlock(b, { H: 11, floors: 3, roof: 'flat' }));
  addDet('w483595352', b => civicBlock(b, { H: 11, floors: 3, roof: 'flat' }));
  addDet('w598386571', b => civicBlock(b, { H: 15.5, floors: 4, roof: 'flat' }));
  addDet('w598386572', b => civicBlock(b, { H: 15.5, floors: 4, roof: 'flat' }));
  addDet('w481723475', b => {
    const H = 92, put = bandTower(b, { H, base: 10 }), f = north(94.6, -273.5), s = outFrame(100, -211.4, 0, 1);
    text(gold, 'BALAI KOTA', north(99, -274.1), 0, 0.12, H - 1.85, 1.5, b.fid, 0.3); text(gold, 'BALAI KOTA', s, 0, 0.35, H - 1.85, 1.5, b.fid, 0.3);
    const p = north(99, -273.9);
    put(white, box(p, 0, 3.4, 5.4, 20, 0.8, 7)); put(lampLM, box(p, 0, 3.4, 5.3, 10, 0.1, 1)); for (const u of [-8.6, -3, 3, 8.6]) put(matAndesite, cyl(...p.P(u, 6), 0, 5.4, 0.45, 0.45, 12));
    put(deck, cyl(b.cx, b.cz, H + 7.9, 0.25, 6, 6, 24)); mountLogoOnFrame(ctx, f, -5.6, 0.35, H - 6, 4.6, 4.6, 0, mkOfficialLogoMat(ctx, 'dki-jakarta', { mode: 'cutout', wPx: 512, hPx: 512, nightGain: 1.5 }), { mat: white, depth: 0.2, fid: b.fid });
  });

  /* 2) ISTANA WAKIL PRESIDEN */
  addDet('w229033902', b => {
    colonial(b, { H: 6.2, roofs: SP.WAPRES_ROOFS });
    const P = SP.PORCHES.wapres, fr = north(P.x, P.z);
    porch(fr, { ...P, fid: b.fid }); text(gold, 'ISTANA WAKIL PRESIDEN', fr, 0, P.d + 0.02, P.h + 0.32, 0.4, b.fid);
    mountLogoOnFrame(ctx, fr, 0, P.d + 0.1, P.h + 2, 1.1, 1.1, 0, mkOfficialLogoMat(ctx, 'garuda-pancasila', { mode: 'cutout', wPx: 512, hPx: 512, nightGain: 1.3 }));
  });
  addDet('w155110897', b => { colonial(b, { H: 7, rise: 4.2 }); const P = SP.PORCHES.wing; porch(north(P.x, P.z), { ...P, fid: b.fid }); });
  addDet('w492898074', b => colonial(b, { H: 6, rise: 3.6 }));
  addDet('w483595345', b => civicBlock(b, { H: 16, floors: 4, roof: 'flat' }));
  addDet('w598386576', b => civicBlock(b, { H: 16, floors: 4, roof: 'flat', wall: cream }));
  for (const id of ['w598386574', 'w483595356', 'w483595355', 'w483595346', 'w483595347']) addDet(id, b => colonial(b, { H: id === 'w598386574' ? 11 : 8, rise: 3.2, tile: id === 'w598386574' ? brick : maroon }));

  /* 3) US EMBASSY: glazed L wrapped in a white metal lattice */
  const embassyBase = (fid, ring) => {
    const put = (m, g) => LMK.put(m, g, fid), H = SP.EMB.h;
    put(matAndesite, ext([ring], -0.15, 0.8)); put(teal, ext([safeInset(ring, 0.9)], 0.8, H)); put(lattice, ext([ring], 0.8, 1.4)); put(deck, ext([safeInset(ring, 0.5)], H - 0.4, H));
    for (let y = 5; y < H; y += 4.1) put(white, ext([safeInset(ring, 0.35)], y, y + 0.4));
    for (const e of edges(ring, 4)) {
      const f = outward(e, ring);
      for (let y = 5.2; y < H + 2; y += 1.15) put(lattice, box(f, 0, 0.2, y, e.l, 0.09, 0.2));
      for (let u = -e.l / 2; u <= e.l / 2 + 0.01; u += e.l / Math.round(e.l / 2.1)) put(lattice, box(f, u, 0.25, 4.6, 0.12, H - 2.6, 0.3));
      for (const u of [-e.l / 2, e.l / 2]) put(white, box(f, u, 0, 0.8, 0.5, H + 1.2, 0.5));
    }
    for (const z of [-299.5, -284]) put(white, box(frame(361.6, z, 0), 0, 0, 0, 0.6, H + 4, 0.6));
    for (let y = 4; y < H + 4; y += 1.5) put(lattice, box(frame(361.6, -291.7, 0), 0, 0, y, 0.3, 0.14, 15.5));
    for (const z of [-296, -292, -288]) put(lattice, box(frame(361.6, z, 0), 0, 0, 3, 0.14, H, 0.14));
    put(white, box(north(336, -268.4), 0, 2.6, 4.4, 24, 0.5, 6)); for (const u of [-11, -3.6, 3.6, 11]) put(lattice, cyl(...north(336, -268.4).P(u, 5.2), 0, 4.4, 0.16, 0.16, 8));
    for (let x = 369; x < 400; x += 6) for (const z of [-289, -283]) { put(cream, box(frame(x, z, 0), 0, 0, H, 3.4, 1.8, 2.6)); put(iron, cyl(x, z, H + 1.8, 0.1, 0.8, 0.8, 14)); }
  };
  const embassyMid = (fid, ring) => {
    const put = (m, g) => LMK.put(m, g, fid), y = SP.EMB.h, r = safeInset(ring, 1.6);
    put(teal, ext([safeInset(r, 0.5)], y, SP.EMB.top)); put(lattice, ext([r], y + 1.6, y + 2)); put(white, ext([r], SP.EMB.top - 0.7, SP.EMB.top)); put(white, hollowParapet(r, SP.EMB.top, SP.EMB.top + 1.2, 0, 0.4));
  };
  const embassyPent = (fid, ring) => {
    const put = (m, g) => LMK.put(m, g, fid), y0 = SP.EMB.top, r = safeInset(ring, 4);
    put(deck, ext([safeInset(r, 0.3)], y0, SP.EMB.pent)); for (let y = y0 + 0.4; y < SP.EMB.pent; y += 0.6) put(lattice, ext([r], y, y + 0.2));
    for (let x = 326; x < 376; x += 7) { put(cream, box(frame(x, -254, 0), 0, 0, SP.EMB.pent, 4.2, 1.6, 4.2)); for (const d of [-1, 1]) put(iron, cyl(x + d, -254, SP.EMB.pent + 1.6, 0.1, 0.7, 0.7, 14)); }
  };
  const embassyPartRing = (id, fallback) => {
    const p = REC?.p?.find(r => r.id === id);
    if (!p?.r?.[0]) return fallback;
    LMSKIP?.add(id);
    return orient(p.r.map(pts2))[0];
  };
  addDet('w483595343', ({ fid }) => {
    embassyBase(fid, embassyPartRing('w1193274377', SP.EMB_PARTS.base));
    embassyMid(fid, embassyPartRing('w1193274378', SP.EMB_PARTS.mid));
    embassyPent(fid, embassyPartRing('w1193274379', SP.EMB_PARTS.pent));
    const put = (m, g) => LMK.put(m, g, fid), T = SP.EMB.tail, H = SP.EMB.tailH;
    put(matAndesite, ext([T], -0.15, 0.6)); put(teal, ext([safeInset(T, 0.7)], 0.6, H - 0.5)); for (let y = 3.6; y < H; y += 4) put(white, ext([T], y, y + 1.1)); put(deck, ext([safeInset(T, 0.3)], H - 0.2, H)); put(white, hollowParapet(T, H - 0.6, H + 1, 0, 0.45));
    const f = frame(371, -229.8, Math.atan2(-21.5, 66));
    put(matSolar, box(f, -18, -2, H + 0.5, 8, 0.12, 4));
  });

  /* 4) MENARA MULTIMEDIA and Graha Sarana Duta */
  addDet('w127341869', b => {
    const H = 72, put = bandTower(b, { H, base: 11, step: 3.5, band: 1.7 }), s = K.faceFrame(b.o, 0, 1).fr, n = K.faceFrame(b.o, 0, -1).fr, navy = solid(0x173f8f, 'msTelkomBlue', 0.5);
    put(navy, box(s, 0, 1, 9, 22, 1.9, 2.2)); text(white, 'MENARA MULTIMEDIA', s, 0, 2.1, 9.5, 0.9, b.fid); for (const u of [-9, -3, 3, 9]) put(white, cyl(...s.P(u, 1.6), 0, 9, 0.4, 0.4, 12));
    for (const f of [s, n]) text(solid(0xc2202a, 'msTelkomRed', 0.4), 'TELKOM', f, 0, 0.15, H - 1.9, 1.5, b.fid, 0.3);
  });
  addDet('w598383277', b => civicBlock(b, { H: 18, floors: 5, roof: 'flat' }));
  addDet('w483595337', b => civicBlock(b, { H: 14, floors: 4, roof: 'flat' }));

  /* 5) GROUNDS */
  for (const W of SP.COURTS) site(pave, ext([W], -0.15, SP.COURT_Y));
  for (const { x, z, m } of SP.PAVED) slab(m === 'asph' ? asph : pave, x[0], x[1], z[0], z[1], -0.15, SP.BASE_Y);
  for (const [x0, x1, z0, z1] of SP.LAWNS) {
    slab(stoneLM, x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, -0.1, SP.SLAB_Y); slab(turf, x0, x1, z0, z1, 0, SP.LAWN_Y);
    for (let x = x0 + 1; x < x1 - 0.5; x += 1.7) { bush(x, z0 + 0.8, 0.2, 0.45); if (z1 - z0 > 8) bush(x, z1 - 0.8, 0.2, 0.45); }
  }
  SP.FOUNTAINS.forEach(fountain);
  for (let i = 0; i < 7; i++) flag(150.5 + i * 3.2, -331.5, 9, 'id');
  flag(253.5, -311.8, 15); flag(160, -299.5, 14);
  for (const x of [151, 169]) for (let z = -327; z < -294; z += 7) { lantern(x, z, SP.BASE_Y); slab(stoneLM, x - 0.6, x + 0.6, z + 2, z + 4.6, 0, 0.6); slab(hedge, x - 0.45, x + 0.45, z + 2.2, z + 4.4, 0.5, 1.1); }
  for (const [a, b] of SP.STREET_FENCE.runs) {
    const z = SP.STREET_FENCE.z, l = b - a, n = Math.max(1, Math.round(l / 6));
    slab(white, a, b, z - 0.2, z + 0.2, -0.15, 0.55);
    for (let x = a + 0.4; x < b; x += 0.42) { slab(iron, x - 0.025, x + 0.025, z - 0.025, z + 0.025, 0.5, 2.2); site(gold, cyl(x, z, 2.2, 0.22, 0.05, 0.005, 4)); }
    for (const y of [0.85, 1.95]) slab(iron, a, b, z - 0.03, z + 0.03, y, y + 0.06);
    for (let i = 0; i <= n; i++) { const x = a + l * i / n; slab(white, x - 0.35, x + 0.35, z - 0.35, z + 0.35, -0.15, 2.5); slab(white, x - 0.46, x + 0.46, z - 0.46, z + 0.46, 2.5, 2.68); site(lampLM, new THREE.SphereGeometry(0.2, 8, 6).translate(x, 2.9, z)); }
    slab(hedge, a + 0.6, b - 0.6, z + 0.6, z + 1.4, 0.1, 1);
  }
  for (const [x, z] of SP.GATEHOUSES) { const f = frame(x, z, 0); slab(matAndesite, x - 2.2, x + 2.2, z - 2, z + 2, -0.15, 0.4); slab(white, x - 2, x + 2, z - 1.8, z + 1.8, 0.4, 3); slab(glass, x - 2.02, x + 2.02, z - 1.2, z + 1.2, 1.3, 2.4); site(maroon, polyLimasan(rectRing(f, 2, 1.8), 3, 1.5, 0.6, 1.7, 3)); }
  for (const x of [232, 237.6]) for (let z = -303; z < -240; z += 3.4) slab(hedge, x - 0.5, x + 0.5, z, z + 2.8, 0.1, 0.85);
  for (let z = -300; z < -245; z += 13) lantern(232, z - 0.3, SP.BASE_Y);
  { const P = SP.PORTE, f = frame(P.x, P.z, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) site(white, cyl(P.x + a * 2.6, P.z + b * 2.6, -0.1, 4.1, 0.28, 0.24, 10)); site(white, box(f, 0, 0, 4, P.w, 0.5, P.w)); site(maroon, polyLimasan(rectRing(f, P.w / 2, P.w / 2), 4.5, 2.2, 0.8, 3, 3)); site(turf, cyl(P.x, P.z - 8.5, 0, SP.LAWN_Y, 2.9, 2.9, 28)); for (let k = 0; k < 12; k++) bush(P.x + Math.cos(k * Math.PI / 6) * 2.4, P.z - 8.5 + Math.sin(k * Math.PI / 6) * 2.4, 0.2, 0.4); site(stoneLM, cyl(P.x, P.z - 8.5, 0.2, 1.2, 0.6, 0.35, 10)); }
  { const P = SP.PAVED[3]; for (let z = P.z[0] + 2, i = 0; z < P.z[1] - 1; z += 2.75, i++) for (const [x, yaw] of [[P.x[0] + 2.6, 0], [P.x[1] - 2.6, Math.PI]]) { slab(white, x - 2.2, x + 2.2, z + 1.32, z + 1.42, 0.1, SP.BASE_Y + 0.025); if ((i * 3 + (yaw ? 1 : 0)) % 5) car(x, z, yaw, SP.BASE_Y, i + (yaw ? 2 : 0)); } }
  for (let z = -300, i = 0; z < -252; z += 2.9, i++) if (i % 4 !== 2) car(194.6, z, 0, SP.COURT_Y, i);

  { const { x, z } = SP.BALAI_LOT; slab(asph, x[0], x[1], z[0], z[1], -0.15, SP.BASE_Y); for (let w = z[0] + 2, i = 0; w < z[1] - 1; w += 2.75, i++) for (const [u, yaw] of [[x[0] + 2.6, 0], [x[1] - 2.6, Math.PI]]) { slab(white, u - 2.2, u + 2.2, w + 1.32, w + 1.42, 0.1, SP.BASE_Y + 0.025); if ((i * 3 + (yaw ? 2 : 0)) % 5) car(u, w, yaw, SP.BASE_Y, i + (yaw ? 2 : 0)); } }
  site(concrete, ext([SP.EMB_PAVE], -0.15, SP.BASE_Y)); site(turf, ext([SP.EMB_LAWN], -0.15, SP.SLAB_Y));
  site(turf, ext([SP.COURT.map(([x, z]) => [297 + (x - 297) * 1.12, -231.25 + (z + 231.25) * 1.12])], -0.1, 0.2)); site(brick, ext([SP.COURT], 0, 0.235));
  { const W = SP.COURT, c = [297, -231.25], k = (r) => W.map(([x, z]) => [c[0] + (x - c[0]) * r, c[1] + (z - c[1]) * r]); site(white, ext([k(0.92), k(0.9).reverse()], 0.1, 0.26)); site(white, cyl(c[0], c[1], 0.1, 0.16, 1.8, 1.8, 24)); site(brick, cyl(c[0], c[1], 0.1, 0.185, 1.65, 1.65, 24)); }
  { const { x, z } = SP.STAFF_LOT; slab(concrete, x[0], x[1], z[0], z[1], -0.15, SP.BASE_Y); for (let u = x[0] + 2, i = 0; u < x[1] - 1; u += 2.8, i++) if (i % 4 !== 2) car(u, z[0] + 2.8, Math.PI / 2, SP.BASE_Y, i); }
  for (const [x, z, i] of SP.EMB_CARS) car(x, z, Math.PI / 2, SP.BASE_Y, i);
  { const W = SP.WALL; for (let i = 0; i + 1 < W.pts.length; i++) {
    const [a, b] = [W.pts[i], W.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]));
    if (i === 0) { for (const u of [-l / 2 + 4, l / 2 - 4]) site(wallStone, box(f, u, 0, -0.15, 8, W.h + 0.15, W.t)); site(iron, box(f, 0, 0, 0, l - 16, 2.4, 0.15)); continue; }
    site(wallStone, box(f, 0, 0, -0.15, l, W.h + 0.15, W.t)); site(granite, box(f, 0, -0.4, 1.5, l, 0.16, 0.35)); site(granite, box(f, 0, 0, W.h, l, 0.2, W.t + 0.25));
    for (let u = -l / 2 + 1; u < l / 2; u += 1.6) { const [x, z] = f.P(u, -1.3); bush(x, z, 0.1, 0.55); }
  } }
  flag(346, -329.5, 14, 'us');
  (ctx.state.EXTRA_TREES ||= []).push(...SP.TREES.map(t => [...t, 1.1, 2]));
  (ctx.CUSTOM_STERILE_RECTS ||= []).push([127, 173, -335, -283], [190, 281, -335, -306], [229, 246, -305, -172], [285, 405, -334, -200]);
}

