import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { ZONES as SATRIO_ZONES } from './satrio-malls-plan.js';
import { MK, facadeStations, outwardEdges, planRingVerges } from './mega-kuningan-plan.js';

export { MEGA_KUNINGAN_CURATION } from './mega-kuningan-plan.js';

export function initMegaKuningan(ctx) {
  const { LMK, LK, REC, Qd, addDet, archSolidPBR, archGlassPBR, pts2 } = ctx;
  const { frame, box, cyl, ext, hollowParapet, safeInset } = LK;
  const w1PO = ctx.w1PO || { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 };
  const solid = (hex, key, rough = 0.6, metal = 0.05, scale = 0.4) => archSolidPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }), key, { scale, wetK: 0.22 });
  const glass = (hex, key, floorH, bayW, warm = false) => archGlassPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.07, metalness: 0.18, ...w1PO }), key, { floorH, bayW, envBoost: 1.4, nightLit: 1.0, warmTint: warm });

  const mCream = solid(0xe7dcc6, 'mkCream', 0.58), mTan = solid(0xb9a385, 'mkTan', 0.6), mStone = solid(0xc9c2b4, 'mkStone', 0.56);
  const mAlu = solid(0xa9adb1, 'mkAlu', 0.38, 0.55, 0.3), mGrey = solid(0x6f747a, 'mkGrey', 0.46, 0.4, 0.3), mDark = solid(0x2a2e34, 'mkDark', 0.42, 0.42, 0.3);
  const mLawn = solid(0x4f7d35, 'mkLawn', 0.86, 0.02, 0.7), mShrub = solid(0x355f26, 'mkShrub', 0.82, 0.02, 0.7);
  const gBronze = glass(0x3b3a33, 'mkGlBrz', 3.9, 1.6, true), gBlue = glass(0x2f5f86, 'mkGlBlu', 4.1, 1.5), gNoble = glass(0x8fa4ae, 'mkGlNob', 4.2, 1.2);
  const gGreen = glass(0x3f6e6a, 'mkGlGrn', 4.0, 1.5), gLobby = glass(0x2c3a44, 'mkGlLob', 5.0, 2.4, true);

  const partRing = id => {
    const p = (REC.p || []).find(r => r.id === id);
    if (!p?.r?.[0]) return null;
    const a = p.r[0], ring = [];
    for (let i = 0; i < a.length; i += 2) ring.push([a[i] * Qd, a[i + 1] * Qd]);
    return ring;
  };
  const fin = (x, z, ang, y0, h, w, d, mat, fid) => LMK.put(mat, box(frame(x, z, ang), 0, 0, y0, w, h, d), fid);
  const piers = (ring, y0, y1, step, w, d, mat, fid, off = 0) => {
    for (const s of facadeStations(ring, step, off)) fin(s.x, s.z, s.ang, y0, y1 - y0, w, d, mat, fid);
  };
  const bands = (ring, ys, h, mat, fid, out = 0.05, thick = 0.55) => { for (const y of ys) LMK.put(mat, hollowParapet(ring, y, y + h, out, thick), fid); };
  const range = (a, b, step) => { const o = []; for (let y = a; y <= b + 1e-6; y += step) o.push(y); return o; };
  /* Edge whose midpoint sits closest to a surveyed point (entrances face the service-road drop-off, not the boulevard). */
  const edgeNear = (ring, [px, pz]) => {
    let best = null, bd = Infinity;
    for (const e of outwardEdges(ring, 4)) { const d = Math.hypot((e.a[0] + e.b[0]) / 2 - px, (e.a[1] + e.b[1]) / 2 - pz); if (d < bd) { bd = d; best = e; } }
    return best;
  };

  /* Tower shaft: recessed glass core, full-height piers, a spandrel band every `bandEvery` metres. */
  const shaft = (ring, y0, y1, o, fid) => {
    LMK.put(o.glass, ext([safeInset(ring, o.recess ?? 0.55) || ring], y0, y1), fid);
    piers(ring, y0, y1, o.step, o.w, o.d, o.pier, fid);
    if (o.bandEvery) bands(ring, range(y0 + o.bandEvery, y1 - 1, o.bandEvery), o.bandH ?? 0.45, o.band || o.pier, fid, 0.02, 0.5);
  };

  /* The Ritz-Carlton Mega Kuningan: crescent podium + twin 212 m towers from the OSM parts. */
  addDet('w483409283', ({ fid, ring }) => {
    const H = MK.ritzPodiumH;
    LMK.put(mStone, ext([ring], -0.15, 0.6), fid);
    LMK.put(gLobby, ext([safeInset(ring, 0.6) || ring], 0.6, H - 1.2), fid);
    piers(ring, 0.6, H - 1.2, 4.2, 1.05, 0.9, mCream, fid);
    bands(ring, [5.6, 10.2, 14.8], 1.1, mCream, fid, 0.08, 0.9);
    LMK.put(mCream, hollowParapet(ring, H - 1.2, H + 0.9, 0.25, 1.1), fid);
    const roof = safeInset(ring, 1.4) || ring;
    LMK.put(mStone, ext([roof], H - 1.2, H - 0.7), fid);
    const garden = safeInset(ring, 3.2);
    if (garden) {
      LMK.put(mLawn, ext([garden], H - 0.7, H - 0.45), fid);
      for (const s of facadeStations(garden, 5.5, -1.2)) LMK.put(mShrub, box(frame(s.x, s.z, s.ang), 0, 0, H - 0.45, 2.6, 0.9, 1.3), fid);
    }
    for (const id of MK.ritzTowers) {
      const t = partRing(id);
      if (!t) continue;
      ctx.LMSKIP?.add(id);
      const top = MK.ritzTowerH, set1 = top - 34, set2 = top - 14;
      shaft(t, H - 0.7, set1, { glass: gBronze, pier: mTan, step: 2.4, w: 0.95, d: 0.75, bandEvery: 3.9 * 4, bandH: 0.6 }, fid);
      const t1 = safeInset(t, 1.6) || t, t2 = safeInset(t, 3.4) || t1;
      LMK.put(mTan, hollowParapet(t, set1, set1 + 1.2, 0.2, 1.4), fid);
      shaft(t1, set1 + 1.2, set2, { glass: gBronze, pier: mTan, step: 2.4, w: 0.9, d: 0.7 }, fid);
      LMK.put(mTan, hollowParapet(t1, set2, set2 + 1.0, 0.2, 1.2), fid);
      LMK.put(gBronze, ext([t2], set2 + 1.0, top - 2.2), fid);
      piers(t2, set2 + 1.0, top - 2.2, 3.2, 0.8, 0.6, mCream, fid);
      LMK.put(mCream, ext([t2], top - 2.2, top), fid);
    }
  });

  /* Noble House: pleated glass blades on a stone colonnade. */
  addDet('w228911938', ({ fid, ring }) => {
    const H = MK.nobleH, lobby = 13.5;
    LMK.put(mStone, ext([ring], -0.15, 0.5), fid);
    LMK.put(gLobby, ext([safeInset(ring, 2.4) || ring], 0.5, lobby), fid);
    for (const s of facadeStations(ring, 7.2, -0.7)) LMK.put(mStone, box(frame(s.x, s.z, s.ang), 0, 0, 0.5, 1.3, lobby - 0.5, 1.3), fid);
    LMK.put(mStone, hollowParapet(ring, lobby, lobby + 1.4, 0.15, 1.6), fid);
    LMK.put(gNoble, ext([safeInset(ring, 0.6) || ring], lobby + 1.4, H - 3), fid);
    for (const s of facadeStations(ring, 2.4, 0.2)) fin(s.x, s.z, s.ang + 0.55, lobby + 1.4, H - 4.4 - lobby, 0.14, 1.05, gNoble, fid);
    LMK.put(mAlu, hollowParapet(ring, H - 3, H, 0.25, 0.9), fid);
    LMK.put(mGrey, ext([safeInset(ring, 6) || ring], H - 3, H - 0.4), fid);
  });

  /* The East: grey metal podium, blue glass tower, dark ribbed spine on its longest face. */
  addDet('w657098277', ({ fid, ring }) => {
    const P = MK.eastPodiumH, H = MK.eastH;
    LMK.put(mDark, ext([ring], -0.15, 0.6), fid);
    LMK.put(mGrey, ext([safeInset(ring, 0.3) || ring], 0.6, P), fid);
    bands(ring, [8.6, 15.6], 3.2, gLobby, fid, 0.12, 0.4);
    LMK.put(mAlu, hollowParapet(ring, P, P + 1.1, 0.1, 0.8), fid);
    const tower = safeInset(ring, 9) || safeInset(ring, 6) || ring;
    shaft(tower, P + 1.1, H - 3, { glass: gBlue, pier: mAlu, step: 1.5, w: 0.16, d: 0.3, bandEvery: 4.1, bandH: 0.22 }, fid);
    const long = outwardEdges(tower, 4).sort((a, b) => b.l - a.l)[0];
    if (long) {
      const mx = (long.a[0] + long.b[0]) / 2, mz = (long.a[1] + long.b[1]) / 2;
      LMK.put(mDark, box(frame(mx + long.n[0] * 0.3, mz + long.n[1] * 0.3, long.ang), 0, 0, P + 1.1, 5.2, H - P - 1.1, 0.9), fid);
      for (const du of [-1.9, -0.65, 0.65, 1.9]) LMK.put(mGrey, box(frame(mx + long.n[0] * 0.85, mz + long.n[1] * 0.85, long.ang), du, 0, P + 1.1, 0.3, H - P - 1.1, 0.4), fid);
    }
    LMK.put(mAlu, hollowParapet(tower, H - 3, H, 0.2, 0.8), fid);
  });

  /* Menara Anugrah: aluminium grid over green-blue glass, curved canopy carrying the name. */
  addDet('w483587169', ({ fid, ring }) => {
    const H = MK.anugrahH;
    LMK.put(mStone, ext([ring], -0.15, 0.6), fid);
    LMK.put(mStone, ext([safeInset(ring, 0.4) || ring], 0.6, 6.2), fid);
    shaft(ring, 6.2, H - 3.5, { glass: gGreen, pier: mAlu, step: 1.6, w: 0.32, d: 0.4, bandEvery: 4.0, bandH: 0.7, band: mAlu }, fid);
    LMK.put(mAlu, hollowParapet(ring, H - 3.5, H, 0.2, 0.9), fid);
    const e = edgeNear(ring, MK.anugrahEntry);
    if (e) {
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, fr = frame(mx, mz, e.ang);
      const out = (k) => [mx + e.n[0] * k, mz + e.n[1] * k];
      for (let i = 0; i < 7; i++) {
        const k = 0.6 + i * 0.75, [x, z] = out(k), lift = 4.6 + Math.sin((i / 6) * Math.PI) * 0.55;
        LMK.put(mAlu, box(frame(x, z, e.ang), 0, 0, lift, Math.min(14, e.l * 0.6), 0.16, 0.8), fid);
      }
      for (const sd of [-1, 1]) { const [x, z] = out(5.0); const [px, pz] = frame(x, z, e.ang).P(sd * Math.min(6.2, e.l * 0.27), 0); LMK.put(mAlu, cyl(px, pz, 0.6, 4.2, 0.14, 0.14, 8), fid); }
      LMK.put(mStone, box(fr, 0, 0, 5.3, Math.min(15, e.l * 0.66), 1.1, 0.25 + 0.4), fid);
      const [tx, tz] = out(0.55);
      put3DText(LMK, mAlu, 'Menara Anugrah', tx, 5.45, tz, e.n[0], e.n[1], 0.72, 0.1, fid, 0.08, 0.04);
    }
  });

  /* Ring-road verges: granite walk both sides, clipped hedge and canopy row on the park side. */
  if (Array.isArray(REC.r) && REC.r.length && typeof pts2 === 'function') {
    const plan = planRingVerges(REC.r.filter(r => r.p).map(r => ({ id: r.id, w: r.w || 3, c: r.c, l: pts2(r.p) })), REC.b.map(b => pts2(b.r[0])).filter(l => l.length > 2), SATRIO_ZONES);
    const mWalk = solid(0xb3aea3, 'mkWalk', 0.7, 0.02, 0.5), mHedge = solid(0x3c6a2a, 'mkHedge', 0.84, 0.02, 0.6);
    for (const [x, z, a, L] of plan.walks) LMK.put(mWalk, box(frame(x, z, a), 0, 0, -0.15, L + 0.05, 0.3, 3.2), -1);
    for (const [x, z, a, i] of plan.hedges) {
      const f = frame(x, z, a);
      LMK.put(mStone, box(f, 0, 0, -0.15, 5.6, 0.5, 1.4), -1);
      LMK.put(mHedge, box(f, 0, 0, 0.35, 5.3, 0.75 + (i % 3) * 0.06, 1.05), -1);
    }
    (ctx.state.EXTRA_TREES ||= []).push(...plan.trees.map(([x, z, sp, sc]) => [x, z, sp, sc, 0.9, 2]));
  }
}
